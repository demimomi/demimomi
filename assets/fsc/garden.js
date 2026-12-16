import * as T from './three.module.js';

const meshURL=new URL('miroku.glb.gz',import.meta.url);
async function sculpture(){
  const response=await fetch(meshURL);
  if (!response.ok) throw new Error('Garden asset unavailable');
  let bytes=await response.arrayBuffer();
  if (new Uint8Array(bytes)[0]===31) {
    const gzip=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes=await new Response(gzip).arrayBuffer();
  }
  return (await new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder).parseAsync(bytes,'')).scene;
}

const metalVertex=`
  attribute vec4 color;
  varying vec4 pigment;
  varying vec3 n, point;
  void main() {
    point=1024.*position;
    n=normalMatrix*normal;
    pigment=color;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const metalFragment=`
  varying vec4 pigment;
  varying vec3 n, point;
  uniform vec3 sun;
  float hash(vec2 p) {
    vec3 a=fract(p.xyx*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
  }
  void main() {
    vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
    vec3 L=normalize(sun),H=normalize(L+vec3(0,0,1));
    float polish=pigment.w;
    vec2 uv=point.xy+point.z*vec2(.37,-.43);
    float fleck=.43*noise(uv*.11)+.32*noise(uv*.33)+.25*hash(floor(uv*1.7))-.5;
    float facing=clamp(N.z,0.,1.);
    float diffuse=dot(N,L);
    float soft=pow(max(0.,dot(N,H)),12.);
    float gloss=pow(max(0.,dot(N,H)),56.);
    float edge=pow(1.-facing,3.);
    float back=pow(max(0.,dot(N,normalize(vec3(.7,.33,-.23)))),3.);
    vec3 shadow=vec3(.43,.49,.52)+N.y*.075;
    vec3 color=pigment.rgb*(shadow+vec3(.77,.71,.56)*max(0.,diffuse+.05));
    color+=polish*(.28*soft+.58*gloss+.53*back)*vec3(1.,.83,.49);
    color+=vec3(.97,.79,.49)*(.22*edge+.17*back);
    color+=vec3(.025,.036,.034);
    color*=1.+fleck*.29;
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }
`;

async function assemble(context){
  const model=await sculpture();
  const renderer=new T.WebGLRenderer({canvas:context.canvas,context,alpha:true});
  const camera=new T.OrthographicCamera(-500,500,500,-500,10,4000);
  camera.position.z=1900;
  const scene=new T.Scene(), root=new T.Group(), wheel=new T.Group();
  const sun=new T.Vector3(-.77,.8,.83);
  const enamel=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{sun:{value:sun}},
    vertexShader:metalVertex,fragmentShader:metalFragment
  });
  const parts=Object.fromEntries(model.children.map(o=>[o.name,o]));
  for (const piece of Object.values(parts)) piece.material=enamel;
  const {Maitreya,Seat,Halo}=parts;
  wheel.add(Maitreya,Seat,Halo);
  root.add(wheel);
  scene.add(root);
  root.position.set(9,-400,0);
  const viewHeight=1000;
  const resize=(w,h)=>{
    renderer.setSize(w,h,false);
    camera.left=-viewHeight*.5*w/h;
    camera.right=-camera.left;
    camera.top=viewHeight*.5;
    camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
  };

  return {renderer,scene,camera,root,wheel,sun,parts,resize};
}

// The original canvas holds all 5,600 brush strokes, including the willows.
// Reflect the actual mesh into a small offscreen buffer, then break its edges
// into the same short horizontal marks with the C++ wave field.
const lakeVertex=`
  varying vec2 st;
  void main(){
    st=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const lakeFragment=`
  varying vec2 st;
  uniform sampler2D garden, water, bronze;
  uniform float time, span, drift;
  uniform vec2 aureole;
  uniform vec3 pads[6];

  float hash(vec2 p) {
    vec3 a=fract(p.xyx*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float wash(vec2 xy){
    return exp(-dot(xy,xy));
  }
  void main(){
    vec2 p=vec2(st.x,1.-st.y);
    vec2 world=(p-.5)*vec2(span,1000.);
    float depth=(p.y-.41)/.59;
    float pond=smoothstep(.0,.31,depth);
    float stroke=hash(floor(p*vec2(42.,334.)));
    float gleam=sin(world.y*.44+time*.82+sin(world.x*.027+time*.52))*.45+
                sin(world.y*.23+time*.54+world.x*.032)*.55;
    vec3 wave=texture2D(water,vec2(p.x,depth)).rgb-vec3(128./255.);
    vec2 bend=wave.xy*vec2(.036,.021);
    bend+=vec2(.003*gleam,.0017*sin(world.y*.16+world.x*.059+time));
    vec2 uv=st+pond*bend;
    uv.x+=drift*(1.-pond)*.007*sin(st.x*3.14159);
    vec3 col=texture2D(garden,uv).rgb;
    vec2 r=world-aureole;
    float ray=wash(r/vec2(172.,198.));
    float glow=wash(r/vec2(86.,110.));
    col=mix(col,vec3(1.,.928,.699),ray*.36+glow*.29);
    col+=vec3(.077,.065,.04)*ray*(.53+stroke*.47);
    if (pond>0.){
      vec2 foot=world-vec2(9.,401.);
      float shadow=wash(foot/vec2(149.,31.));
      col*=1.-.35*shadow;
      if (foot.y>-6.) {
        vec2 refl=vec2(.5+foot.x/496.,(foot.y+4.)/122.)+
                  2.1*bend+vec2(.012,.017)*gleam+vec2(.084,.08)*(stroke-.5);
        vec4 tint=texture2D(bronze,clamp(refl,.001,.999));
        float m=smoothstep(-6.,5.,foot.y)*(1.-smoothstep(80.,125.,foot.y));
        vec3 ink=sqrt(max(tint.rgb/max(.05,tint.a),vec3(0.)));
        col=mix(col,ink*vec3(.81,.87,.9),m*tint.a*(.32+stroke*.24));
      }
      // Gold hairlines at the meniscus, broken where the light falls away.
      float d=length(foot*vec2(1.,4.53)+bend*2200.);
      float crest=sin(.21*d-time*1.53);
      float line=smoothstep(.84,1.,crest)*smoothstep(93.,139.,d)*(1.-smoothstep(134.,265.,d));
      col=mix(col,vec3(1.,.917,.696),line*(.16+stroke*.27));
      for(int i=0;i<6;i++){
        vec2 h=(world-pads[i].xy-vec2(3.,6.))/pads[i].z;
        col*=1.-.32*wash(h*vec2(1.08,3.52));
      }
      float light=.19*pow(max(0.,gleam),6.)*stroke*stroke;
      light+=.082*wash((world-vec2(0.,217.))/vec2(200.,145.))*stroke;
      light+=.24*max(0.,wave.z)+.69*wave.y-.3*wave.x;
      col+=vec3(1.,.893,.63)*light*pond;
    }
    gl_FragColor=vec4(col,1.);
  }
`;
async function waves(){
  const res=await fetch(new URL('water.wasm',import.meta.url));
  if (!res.ok) throw new Error('Water unavailable');
  const {instance}=await WebAssembly.instantiate(await res.arrayBuffer());
  const sim=instance.exports, w=sim.width(),h=sim.height();
  const bytes=new Uint8Array(sim.memory.buffer,sim.init(),w*h*4);
  const map=new T.DataTexture(bytes,w,h,T.RGBAFormat);
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return {sim,map};
}

function pond(app,canvas,{sim,map}){
  const {renderer,camera,scene,root,wheel,parts,sun}=app;

  const mirror=new T.WebGLRenderTarget(276,144,{depthBuffer:true});
  const mirrorCamera=new T.OrthographicCamera(-239,257,-141,-408,10,4000);
  mirrorCamera.position.z=camera.position.z;
  const patches=new T.Group();
  const haloPos=new T.Vector3();
  const shadows=[];
  const plants=[
    [.126,.903,.91,-1.1,true], [.233,.96,.73,.89,false],
    [.855,.944,1.06,1.54,true], [.94,.864,.68,-.5,false],
    [.803,.72,.58,1.4,true], [.18,.649,.48,-1.7,true]
  ].map(([x,y,size,a,bloom],i)=>{
    const group=new T.Group(), pad=parts.Pad.clone();
    pad.rotation.y=a;
    group.add(pad);
    if (bloom) {
      const flower=parts.Lily.clone();
      flower.rotation.y=a*2;
      flower.scale.multiplyScalar(1.13);
      flower.position.set(i%2===0?-9:8,5,4);
      group.add(flower);
    }
    patches.add(group);
    shadows.push(new T.Vector3());
    return {x,y,size,group};
  });
  const u={garden:{value:null},water:{value:map},bronze:{value:mirror.texture},
    pads:{value:shadows},aureole:{value:new T.Vector2()},time:{value:0},drift:{value:0},span:{value:1}};
  const backdrop=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    vertexShader:lakeVertex,fragmentShader:lakeFragment,uniforms:u
  }));
  backdrop.position.z=-405;
  scene.add(backdrop,patches);
  let span, reflected=10, elapsed=0, drizzle=0, nextDrop=2.2;
  const drop=(x,y,force)=>sim.drop(x,Math.max(.04,Math.min(.97,(y-.41)/.59)),force);
  return {
    drop,
    dispose(){
      u.garden.value?.dispose();
      map.dispose();
      mirror.dispose();
      backdrop.geometry.dispose();
      backdrop.material.dispose();
      parts.Maitreya.material.dispose();
      for(const part of Object.values(parts)) part.geometry.dispose();
    },
    refresh(){
      span=camera.right*2;
      backdrop.scale.set(span,1000,1);
      u.span.value=span;
      // WebGL texture storage has immutable dimensions. Recreate the
      // texture after a canvas resize, including orientation changes.
      u.garden.value?.dispose();
      const background=new T.CanvasTexture(canvas);
      background.minFilter=T.LinearFilter;
      background.generateMipmaps=false;
      u.garden.value=background;
      reflected=10;
    },
    render(time,dt,yaw,pitch,lightX,lightY){
      u.time.value=time;
      u.drift.value=yaw;
      if (time>=nextDrop){
        const {x,y}=plants[[4,0,2,5][drizzle++%4]];
        drop(x+(x<.5 ? .069:-.067),y+.017,.39);
        nextDrop=time+4.1+.7*Math.cos(time);
      }
      elapsed+=dt*60;
      const steps=Math.floor(elapsed);
      if (steps){
        sim.advance(steps);
        map.needsUpdate=true;
        elapsed-=steps;
      }
      sun.set(-.75+.23*lightX+.12*Math.sin(time*.25),.81-.16*lightY,.83);
      wheel.rotation.set(pitch,yaw,0,'XYZ');
      haloPos.set(-16,597,-71).applyEuler(wheel.rotation).add(root.position);
      u.aureole.value.set(haloPos.x,-haloPos.y);
      // Only the lower part of the sculpture is visible in the water.
      // Cache its reflection between changes of viewing angle.
      if (Math.abs(yaw-reflected)>.052){
        patches.visible=backdrop.visible=false;
        renderer.setRenderTarget(mirror);
        renderer.render(scene,mirrorCamera);
        renderer.setRenderTarget(null);
        patches.visible=backdrop.visible=true;
        reflected=yaw;
      }
      plants.forEach(({x,y,size,group},i)=>{
        const b=size*Math.min(1.1,span/940);
        const phase=i*9.1+time*.67, v=(y-.41)/.59;
        const level=sim.sample(x,v);
        const dx=sim.sample(x+.018,v)-sim.sample(x-.018,v);
        const dz=sim.sample(x,v+.016)-sim.sample(x,v-.016);
        group.scale.setScalar(b);
        group.position.set((x-.5)*span+1.8*Math.cos(phase)-yaw*27*b,
          500-y*1000+b*(1.6*Math.sin(phase)+level*4),y*950-634);
        group.rotation.set(.28+.15*size+.032*Math.sin(phase)+.079*dz,
          .053*Math.cos(phase*.53),.027*Math.sin(phase*.88)+.079*dx);
        shadows[i].set(group.position.x,-group.position.y,66*b);
      });
      renderer.render(scene,camera);
    }
  };
}

const limit=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const rad=Math.PI/180;

// The original page owns the only animation clock. Even the water solver
// uses simulation time, so tabs, the pause control and reduced motion agree.
export async function mount(frame,onFailure,context){
  const photon=frame.querySelector('#photonCanvas');
  const canvas=frame.querySelector('#pondCanvas');
  const [waveset,app]=await Promise.all([waves(),assemble(context)]);
  const {renderer}=app;
  const view=renderer.domElement;
  view.className='pond-canvas fsc-garden';
  view.setAttribute('aria-hidden','true');
  const lake=pond(app,canvas,waveset);
  const ctl=new AbortController();
  const passive={signal:ctl.signal,passive:true};
  let glError=false,ready=false;
  renderer.debug.onShaderError=()=>{glError=true;};
  function destroy(){
    ctl.abort();
    view.remove();
    frame.classList.remove('garden-ready','turning');
    delete frame.dataset.reliefEngine;
    for(const key of ['role','aria-label','aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext','tabindex']){
      frame.removeAttribute(key);
    }
    frame.setAttribute('aria-hidden','true');
    lake.dispose();
    renderer.dispose();
  }
  view.addEventListener('webglcontextlost',onFailure,passive);
  let drag=null, manual=null, release=0, t=0, last=null, still=false;
  let yaw=0, pitch=.119, px=0, py=0, lastAngle=null;
  function describe(){
    const angle=Math.round(yaw/rad);
    if(angle===lastAngle) return;
    lastAngle=angle;
    frame.setAttribute('aria-valuenow',angle);
    frame.setAttribute('aria-valuetext',angle===0?'正面':(angle<0?'左':'右')+Math.abs(angle)+'度');
  }
  function resize(){
    const w=frame.clientWidth,h=frame.clientHeight;
    if(w<1 || h<1) return;
    const ratio=Math.min(1.8,Math.max(1.25,window.devicePixelRatio||1),900/Math.max(w,h));
    app.resize(Math.round(ratio*w),Math.round(ratio*h));
    lake.refresh();
  }
  function display(dt){
    lake.render(t,dt,yaw,pitch,px,py);
    if(glError || context.isContextLost()) throw new Error('WebGL unavailable');
    describe();
    if(!ready){
      ready=true;
      frame.dataset.reliefEngine='blender-three-cpp-wasm';
      frame.removeAttribute('aria-hidden');
      frame.setAttribute('role','slider');
      frame.setAttribute('aria-label','睡蓮の池の弥勒菩薩。左右のドラッグまたは矢印キーで回転、Enterで正面に戻す');
      frame.tabIndex=0;
      frame.setAttribute('aria-valuemin','-44');
      frame.setAttribute('aria-valuemax','44');
      frame.classList.add('garden-ready');
    }
  }
  function update(time,pointer,paused){
    t=time;
    const dt=last===null?0:Math.max(0,Math.min(.08,t-last));
    last=t;
    still=paused;
    if(!still){
      const ease=1-Math.exp(-dt*3.8);
      const active=pointer.active&&!drag;
      px+=((active?limit(pointer.x/400-1,-1,1):0)-px)*ease;
      py+=((active?limit(pointer.y/500-1,-1,1):0)-py)*ease;
      if(!drag && manual!==null && t>release) manual=null;
      const auto=.062+.116*Math.sin(t*.17)+px*.249;
      const target=manual??auto;
      yaw+=(target-yaw)*(1-Math.exp(-dt*(drag?19:manual!==null?6:1.32)));
      pitch+=(.122+py*.036+.008*Math.sin(t*.29)-pitch)*ease;
    }
    display(still?0:dt);
  }
  function aim(angle,until){
    manual=limit(angle,-44*rad,44*rad);
    release=until;
    if(still){
      yaw=manual;
      try { display(0); } catch { onFailure(); }
    }
  }
  function point(e){
    const bounds=frame.getBoundingClientRect();
    return [(e.clientX-bounds.left)/bounds.width,(e.clientY-bounds.top)/bounds.height];
  }
  frame.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || drag) return;
    const [x,y]=point(e);
    drag={id:e.pointerId,from:x,angle:yaw,previous:x};
    frame.setPointerCapture(e.pointerId);
    frame.classList.add('turning');
    if(!still) lake.drop(x,y<.455 ? .85:y,.91);
  },passive);
  frame.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId) return;
    const [x,y]=point(e);
    const delta=x-drag.from;
    if(Math.abs(delta)<.005 && drag.previous===drag.from) return;
    aim(drag.angle+delta*2.55,Infinity);
    if(!still && y>.52 && Math.abs(x-drag.previous)>.055){
      lake.drop(x,y,.31);
      drag.previous=x;
    }
  },passive);
  function end(e){
    if(drag?.id!==e.pointerId) return;
    drag=null;
    frame.classList.remove('turning');
    release=t+2.4;
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture']) frame.addEventListener(type,end,passive);
  frame.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey) return;
    const angle=manual??yaw;
    switch(e.key){
      case 'ArrowLeft':case 'ArrowDown': aim(angle-8*rad,Infinity);break;
      case 'ArrowRight':case 'ArrowUp': aim(angle+8*rad,Infinity);break;
      case 'Home':aim(-44*rad,Infinity);break;
      case 'End':aim(44*rad,Infinity);break;
      case 'Enter':case ' ':aim(0,t+2.4);break;
      default:return;
    }
    e.preventDefault();
  },{signal:ctl.signal});
  photon.before(view);
  resize();
  return {resize,update,destroy};
}
