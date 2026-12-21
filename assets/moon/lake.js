import {WebGLRenderer,WebGLRenderTarget,GLTFLoader,Mesh,PlaneGeometry,Scene,Group,
  ShaderMaterial,DoubleSide,Vector2,Vector3,DataTexture,CanvasTexture,LinearFilter}
  from '../fsc/three.module.js';
import {panorama,moonlight,landscape} from './light.js?v=sumi1';

const V=(x,y,z)=>new Vector3(x,y,z);
const at=name=>new URL(name,import.meta.url);
async function loadMap(name){
  const image=new Image();
  image.src=at(name);
  await image.decode();
  return new CanvasTexture(image);
}
async function readModel(){
  const res=await fetch(at('garden.glb.gz'));
  if(!res.ok) throw Error('Garden unavailable');
  let raw=await res.arrayBuffer();
  if(new Uint8Array(raw)[0]===31){
    const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
    raw=await new Response(stream).arrayBuffer();
  }
  return new GLTFLoader().parseAsync(raw,at('.').href);
}
function noise(){
  const bits=new Uint8Array(256*256*4);
  let seed=369;
  for(let i=0;i<bits.length;i+=4){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    bits[i]=seed>>>24;
    bits[i+3]=255;
  }
  const tex=new DataTexture(bits,256,256);
  // Three.RepeatWrapping (the site bundle exports just a subset of constants).
  tex.wrapS=tex.wrapT=1000;
  tex.minFilter=tex.magFilter=LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

export async function build(canvas,fail){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power'});
  if(!gl) throw Error('Use still garden');
  const [model,hills,relief]=await Promise.all([readModel(),loadMap('ink-izumo.webp'),loadMap('relief.webp')]);
  const renderer=new WebGLRenderer({canvas,context:gl,alpha:false,antialias:true});
  canvas.addEventListener('webglcontextlost',fail,{once:true});
  renderer.debug.onShaderError=()=>{throw Error('Material unavailable')};
  const scene=new Scene(), water=new Scene(), reflected=new WebGLRenderTarget(1,1);
  const camera=model.cameras[0];
  const horizon=.684, focal=1.4;
  camera.fov=2*Math.atan(.5/focal)*180/Math.PI;
  camera.near=.1; camera.far=145;
  renderer.autoClear=false;
  const lights=Array.from({length:4},()=>V(0,0,0));
  let center=.655, lensRadius=0, tall=0, eyeY=0, gateScale=1, moonY=0;
  const drift=new Vector2(), lunar=new Vector2(), splash=new Vector2();
  const uniforms={};
  for(const [key,value] of Object.entries({hills,relief,mirror:reflected.texture,lights,
      drift,lunar,splash,noiseMap:noise(),radius:0,time:0,breath:0,wave:9,signal:0,
      gateY:0,ratio:1,skyWidth:1,phase:0}))
    uniforms[key]={value};
  const material=opts=>new ShaderMaterial({...opts,uniforms});
  const paint=material({...landscape,side:DoubleSide});
  const sky=new Mesh(new PlaneGeometry(2,2),material(panorama));
  sky.frustumCulled=false;
  sky.renderOrder=-10;
  scene.add(sky);
  const group=(parent,...pos)=>{
    const g=new Group();
    parent.add(g);
    if(pos.length) g.position.set(...pos);
    return g;
  };
  const piece=(name,parent,x,y,z)=>{
    const o=model.scene.getObjectByName(name).clone();
    o.material=paint;
    parent.add(o);
    if(x!==undefined) o.position.set(x,y,z);
    return o;
  };
  const moon=piece('Tsuki',scene);
  moon.material=material(moonlight);
  const gate=group(water,0,0,-15);
  gate.rotation.y=-.095;
  piece('Torii',gate);
  const lamps=[-1.41,1.41].map(x=>piece('Chochin',gate,x,2.01,.061));
  const bird=group(gate,-1.37,3.216,0);
  bird.rotation.y=-.14;
  piece('Feet',bird);
  const chest=piece('Breast',bird), head=piece('Head',bird);
  const banks=[-1,1].map((side,i)=>{
    const base=group(scene);
    const rock=piece('Bank',base,0,0,0);
    rock.rotation.y=side*.53;
    const lamp=piece('Toro',base,0,.117,0);
    lamp.rotation.y=-.39*side;
    lamp.scale.setScalar(i ? .89 :.68);
    return {base,lamp};
  });
  const cat=group(banks[1].base,-.46,.12,.12);
  cat.rotation.y=-1.3;
  piece('Neko',cat);
  const tail=piece('Tail',cat);
  const steps=Array.from({length:9},()=>piece('Step',scene));
  
  function resize({w,h,ratio,radius,mx,my,gx,gateY,small},scale){
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
    reflected.setSize(Math.ceil(w*scale*.43),Math.ceil(h*scale*.43));
    center=gx;
    tall=small?Math.max(0,Math.min(1,(.744-ratio)*3.5)):0;
    lensRadius=radius;
    camera.aspect=ratio;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=1-2*gx;
    camera.projectionMatrix.elements[9]=2*horizon-1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const eye=(gateY-horizon)*15/focal;
    camera.position.set(0,eye,0);
    const point=(u,v,d)=>V((u-gx)*ratio*d/focal,eye+(horizon-v)*d/focal,-d);
    eyeY=eye;
    moon.position.copy(point(mx,my,85));
    moonY=moon.position.y;

    uniforms.ratio.value=ratio;


    uniforms.gateY.value=gateY;
    gateScale=Math.min(1.05,ratio*(small ? .89 :.97));
    bird.scale.setScalar(small?1.43:1.19);
    banks.forEach(({base,lamp},i)=>{
      const sx=i?(small ? .94 :.912):(small ? .23 :Math.min(.51,gx-.257/ratio));
      const sy=i ? .96 :.925;
      const distance=focal*eye/(sy-horizon);
      base.position.copy(point(sx,sy,distance));
      base.scale.setScalar(small ? .58 :.93);
      lamp.localToWorld(lights[i+2].set(0,.65,0));
    });
    steps.forEach((step,i)=>{
      const t=i/(steps.length-1);
      const d=4.03+8.95*t;
      step.position.set(1.41-1.16*t+.22*Math.sin(i*.67),0,-d);
      step.rotation.y=.3*Math.cos(i*2.41);
      step.scale.set(.83+.13*Math.sin(i),.87,1.04);
    });
  }

  const origin=V(0,0,0), projected=V(0,0,0);
  function project(world,output){
    projected.copy(world).project(camera);
    output.x=.5+.5*projected.x;
    output.y=.5-.5*projected.y;
  }
  function draw(f){
    const {t,x,y,phase,signal,breath,wave,wx,wy,catShow,lampsXY}=f;
    const {sin,cos}=Math;
    // Shift the lens and dolly slowly down the approach in the quiet view.
    const walk=f.walk;
    const close=tall*walk;
    gate.scale.setScalar(gateScale*(1+.59*close));
    const r=lensRadius*(1+.39*close);
    f.disc=r;
    uniforms.radius.value=r;
    moon.scale.setScalar(r*85/focal*.963);
    moon.position.y=moonY-close*2.28;
    uniforms.skyWidth.value=Math.min(1,Math.max(.766,uniforms.ratio.value*.612))-.2*close;
    const centerX=center+(.543-center)*walk;
    camera.projectionMatrix.elements[8]=1-2*centerX;
    camera.position.z=-walk*1.12+.97*close;
    camera.position.x=(.21+.13*walk)*x;
    camera.position.y=eyeY+.08*y;
    camera.rotation.y=-.014*x;
    camera.rotation.x=.004*y;
    camera.updateMatrixWorld();
    drift.set(.0029*x+.003*walk,.0021*y);
    project(moon.position,lunar);
    f.xMoon=lunar.x;
    f.yMoon=lunar.y;
    uniforms.time.value=t;
    uniforms.breath.value=breath;
    uniforms.wave.value=wave;
    uniforms.signal.value=signal;
    uniforms.phase.value=phase;
    splash.set(wx,wy);
    // Head pivots at the neck. Keep both ankle and perch fixed during the bow.
    chest.rotation.z=.016*sin(t*2.2);
    head.position.copy(origin.set(.087,.239,0).applyQuaternion(chest.quaternion)).add(chest.position);
    head.rotation.z=.095*sin(.75*t)+.34*signal-.57*Math.pow(Math.max(0,cos(t*.49-2.6)),14);
    head.rotation.x=.19*sin(t*.89);
    head.rotation.y=.24*sin(.39*t)-.28*x;
    cat.visible=catShow>0;
    cat.position.y=.13-(1-catShow)*.59;
    tail.rotation.y=.46*sin(t*1.14);
    lamps.forEach((l,i)=>{
      l.rotation.z=sin(t*1.19+i)*.073+.04*sin(.68*t);
      l.localToWorld(lights[i].set(0,-.29,0));
    });
    lights.forEach((light,i)=>project(light,lampsXY[i]));
    // Reflect around y=0 at low resolution. Only the gate and its occupants
    // belong to this pass. The painted shrine already has its own reflection.
    water.scale.y=-1;
    renderer.setRenderTarget(reflected);
    renderer.setClearColor(0,0);
    renderer.clear();
    renderer.render(water,camera);
    water.scale.y=1;
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(scene,camera);
    renderer.render(water,camera);
  }
  return {draw,resize};
}

