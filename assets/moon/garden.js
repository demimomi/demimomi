// Coordinates shared by the 3D scene, the hit area for the moon and the
// light trails. Time advances only while the garden can be seen.
const {sin,cos,PI,min,max,exp}=Math;
const clamp=n=>min(1,max(0,n));
const ease=n=>{n=clamp(n);return n*n*(3-2*n)};
const mix=(a,b,u)=>a+(b-a)*u;
const asset=p=>new URL(p,import.meta.url);
const $=id=>document.getElementById(id);

async function highlights(){
  // Existing C++ projection kernel with JS fallback for browsers without Wasm.
  const res=await fetch(asset('depth-kernel.wasm'));
  const {instance}=await WebAssembly.instantiate(await res.arrayBuffer(),{env:{sin,cos}});
  const api=instance.exports, offset=Number(api.__heap_base.value);
  const count=86;
  if(offset+count*16>api.memory.buffer.byteLength) api.memory.grow(1);
  const line=new Float32Array(api.memory.buffer,offset,count*4);
  return (t,x,y)=>{
    api.lakeStreaks(offset,count,t,x,y,1);
    return line;
  };
}
function framing(w,h){
  const ratio=w/h,small=w<=700,portrait=ratio<1.14;
  const gx=small ? .709 :portrait ? .722 :.655;
  const gateY=small ? .76 :.772;
  const radius=small?min(.132,.182*ratio):min(.153,.177*ratio);
  return {w,h,ratio,small,radius,gx,gateY,mx:gx-(small ? .028 :.042),my:small ? .336 :.298};
}

export function start(garden){
  const scene=$('scene'), moon=$('moon'), gl=$('lake'), film=$('fireflies');
  const ctx=film.getContext('2d');
  const letter=$('letter');
  const pen=letter.getContext('2d');
  const compact=matchMedia('(max-width:700px)');
  const limited=navigator.hardwareConcurrency<=4 || navigator.deviceMemory<=4;
  const state={t:0,x:0,y:0,walk:0,xMoon:0,yMoon:0,phase:.27,wx:.617,wy:.83,
    lampsXY:Array.from({length:4},()=>({x:0,y:0}))};
  let onDemand=false, heavyFrames=0, lastPose='', framesSinceResize=0;
  let frame, renderer, crests, active=false, previous=0, raf=0, slow=0, quality=1;
  let tx=0,ty=0,phase=0,phaseAt=-50,catAt=-50,launchAt=-50,answerAt=-50,
      splashAt=-50,waiting=false,sourceX,sourceY,letterHeight;
  const phases=[.27,1.19,2.38,-1.68];
  let poster,atlas,cat;
  const photo=scene.querySelector('img');
  const paused=()=>garden.classList.contains('still')||garden.classList.contains('film-mode');
  const visible=()=>active&&!document.hidden;
  const updateMoon=()=>{
    const {w,h,radius}=frame;
    moon.style.left=state.xMoon*w+'px';
    moon.style.top=state.yMoon*h+'px';
    moon.style.width=moon.style.height=(state.disc||radius)*h*2+'px';
  };
  function setSize(){
    lastPose='';
    framesSinceResize=0;
    const {w,h,small}=frame;
    const scale=min(devicePixelRatio||1,small?2:1.45,Math.sqrt((limited?1280000:2200000)/(w*h)));
    film.width=Math.round(w*scale);
    film.height=Math.round(h*scale);
    ctx.setTransform(film.width/w,0,0,film.height/h,0,0);
    renderer?.resize(frame,scale*quality);
  }
  function resize(){
    if(!scene.clientHeight||!scene.clientWidth) return;
    frame=framing(scene.clientWidth,scene.clientHeight);
    state.xMoon=frame.mx;
    state.yMoon=frame.my;
    if(!renderer) placePoster();
    setSize();
    draw();
  }
  // Each row contains the three alternate phases rendered with the same
  // Blender geometry and camera as the corresponding poster. Coordinates
  // refer to original pixels before object-fit:cover crops the edges.
  function placePoster(){
    const {w,h}=frame;
    const source={
      1600:[0,981,271,139],780:[1,531,349,137],920:[2,626,280,144]
    }[photo.naturalWidth];
    if(!source) return;
    const [row,cx,cy,r]=source;
    const scale=max(w/photo.naturalWidth,h/photo.naturalHeight);
    const dx=(w-photo.naturalWidth*scale)*(document.body.classList.contains('viewing') ? .66 : .63);
    const dy=(h-photo.naturalHeight*scale)*.5;
    state.xMoon=(cx*scale+dx)/w;
    state.yMoon=(cy*scale+dy)/h;
    state.disc=r*scale/h;
    poster={row,scale,
      stepX:dx+photo.naturalWidth*scale*[.667,.717,.739][row],
      stepY:dy+photo.naturalHeight*scale*(row===1 ? .784 :.797)
    };
    updateMoon();
    moon.hidden=!atlas?.naturalWidth;
  }
  function fallback(error){
    renderer=null;
    scene.classList.remove('ready');
    console.info('Talk to moon • illustrated garden',error?.message||'WebGL context lost');
    placePoster();
    atlas=new Image();
    atlas.onload=()=>{placePoster();draw()};
    atlas.src=asset('ink-phases.webp');
    cat=new Image();
    cat.onload=()=>draw();
    cat.src=asset('../moon-cats/silver-rest.png');
    draw();
  }
  photo.addEventListener('load',()=>{if(!renderer){placePoster();draw()}});
  function paintPoster(mx,my){
    if(!poster)return;
    const {w,h}=frame;
    const {row,scale}=poster;
    if(phase && atlas?.naturalWidth){
      const size=332*scale;
      ctx.save();
      ctx.beginPath();
      ctx.arc(mx,my-3*scale,155*scale,0,2*PI);
      ctx.clip();
      ctx.drawImage(atlas,(phase-1)*332,row*332,332,332,mx-size/2,my-size/2,size,size);
      ctx.restore();
    }
    if(cat?.naturalWidth && state.catShow>0){
      const size=min(w*.107,h*.096);
      ctx.globalAlpha=.87*state.catShow;
      ctx.drawImage(cat,poster.stepX-size*.5,poster.stepY-size*.54,size,size*.54);
      ctx.globalAlpha=1;
    }
  }

  // Draw a luminous point without additive full-screen postprocessing.
  function glow(x,y,r,a,colour='95,77,61'){
    if(a<=0||r<.1) return;
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,'rgba('+colour+','+a+')');
    gradient.addColorStop(.24,'rgba('+colour+','+a*.45+')');
    gradient.addColorStop(1,'rgba('+colour+',0)');
    ctx.fillStyle=gradient;
    ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function spark(x,y,r,a){
    ctx.fillStyle='rgba(91,67,51,'+a+')';
    ctx.beginPath();
    ctx.arc(x,y,r,0,2*PI);
    ctx.fill();
  }
  // A few engraved arcs drift around the lunar disc.
  function dial(x,y,r,t,light){
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(.024*sin(t*.088));
    ctx.lineWidth=.72;
    ctx.strokeStyle='rgba(91,70,59,'+(.22+light*.22)+')';
    const arc=(rad,start,end)=>{
      ctx.beginPath();ctx.arc(0,0,rad*r,start*PI,end*PI);ctx.stroke();
    };
    arc(1.116,-.96,.38);
    arc(1.116,.53,.98);
    arc(1.158,1.03,1.37);
    arc(1.158,1.49,1.69);
    for(const a of [1.03,1.38,1.67,2.21,2.73]){
      const x=cos(PI*a)*r*1.116,y=sin(PI*a)*r*1.116;
      const size=a===1.38?4.4:1.72;
      ctx.save();ctx.translate(x,y);ctx.rotate(PI/4);
      ctx.fillStyle='#9a4033';
      ctx.fillRect(-size/2,-size/2,size,size);
      ctx.restore();
    }
    ctx.restore();
  }
  function glints(){
    if(!crests) return;
    const {w,h,small}=frame;
    const a=crests(state.t,state.x,state.y);
    for(let j=0;j<a.length;j+=4){
      const depth=(a[j+1]-338)/83;
      const u=state.xMoon*w+h*((a[j]-610)*.00155+.016*depth);
      const v=(.69+depth*.274)*h;
      if(v<.687*h||v>.986*h) continue;
      ctx.fillStyle='rgba(82,69,60,'+a[j+3]*(.44+state.breath*.48)+')';
      ctx.beginPath();
      ctx.ellipse(u,v,a[j+2]*(small ? .63 :1.1),.5+depth*.54,0,0,2*PI);
      ctx.fill();
    }
  }

  function lightPath(age,x,y){
    if(paused() || age<0 || age>3.12){
      if(letter.classList.contains('airborne')){
        letter.classList.remove('airborne');
        letter.width=letter.height=1;
      }
      return;
    }
    const {w,h,gx,gateY}=frame;
    const sx=sourceX*w, sy=sourceY*h;
    const p=clamp(age/2.68);
    pen.clearRect(0,0,w,letterHeight);
    // First sail through the gate, then climb towards the moon.
    const along=u=>{
      const a=clamp(u/.47), b=ease((u-.47)/.53);
      return [mix(mix(sx,gx*w,ease(a)),x,b)+h*(.044*sin(b*PI*2)-.021*sin(a*PI)),
        mix(mix(sy,(gateY-.084)*h,a)-.117*h*sin(a*PI),y,b)];
    };
    const fade=1-ease((age-2.22)/.64);
    for(let j=49;j>0;j--){
      const u=p-j*.0036;
      if(u<=0) continue;
      const [px,py]=along(u);
      pen.fillStyle='rgba(132,50,43,'+(1-j/50)*fade+')';
      pen.beginPath();
      pen.arc(px+sin(j*72)*j*.12,py+cos(j*17)*j*.16,2.1*(1-j/51),0,2*PI);
      pen.fill();
    }
    const [px,py]=along(p);
    const [ax,ay]=along(p+.002);
    pen.save();
    pen.translate(px,py);
    pen.rotate(Math.atan2(ay-py,ax-px));
    pen.globalAlpha=fade;
    const size=(1.05-.66*p)*(frame.small ? .82 :1);
    pen.scale(size,size);
    pen.shadowColor='#836257';pen.shadowBlur=5;
    const wing=(v,c)=>{
      pen.fillStyle=c;
      pen.beginPath();
      pen.moveTo(17,0);pen.lineTo(-12,v);pen.lineTo(-6,0);pen.fill();
    };
    wing(10,'#9a4134');wing(-10,'#c28a71');
    pen.restore();
  }
  function effects(){
    const {w,h,radius,small}=frame;
    const {xMoon,yMoon,t,signal,breath}=state;
    const mx=xMoon*w,my=yMoon*h;
    ctx.clearRect(0,0,w,h);
    if(!renderer) paintPoster(mx,my);
    ctx.globalCompositeOperation='source-over';
    if(renderer){
      for(const [i,pos] of state.lampsXY.entries()){
        glow(pos.x*w,pos.y*h,(i<2 ? .054 :.089)*h*(small ? .82 :1),
          (.11+.022*sin(t*2.7+i)+breath*.10+signal*.12),'143,70,52');
      }
    }
    if(renderer||poster) dial(mx,my,(state.disc||radius)*h,t,signal);
    if(onDemand||!renderer){
      const power=breath+signal;
      if(power>0) glow(mx,my,radius*h*1.58,power*.31);
      if(state.wave>=0 && state.wave<2.7){
        ctx.lineWidth=1.3;
        for(let j=0;j<3;j++){
          const u=(state.wave-.17*j)/2.65;
          if(u<0) continue;
          ctx.strokeStyle='rgba(91,74,65,'+(.40*(1-u)*ease(u*12))+')';
          ctx.beginPath();
          ctx.ellipse(w*state.wx,h*state.wy,h*u*.26,h*u*.047,0,0,2*PI);
          ctx.stroke();
        }
      }
    }
    glints();
    const count=small||limited?23:57;
    for(let i=0;i<count;i++){
      const u=.51+.47*sin(4.7+i*17.83)+.022*cos(t*.18+i*131);
      const v=.73+.181*sin(i*39.45)+.029*cos(t*.41+i*38.3);
      const a=.12+.72*Math.pow(.5+.5*cos(i*8.314+t*.89),2);
      const size=.66+.83*sin(i*83)**2;
      glow(u*w,v*h,6.7*size,a*.48);
      spark(u*w,v*h,size,a*.44);
    }
    lightPath(t-launchAt,mx,my);
    ctx.globalCompositeOperation='source-over';
  }
  function draw(){
    const t=state.t;
    const age=t-launchAt,back=t-answerAt;
    state.wave=t-splashAt;
    state.signal=paused()?0:exp(-((age-2.48)**2)*2.6)+(waiting ? .13 *(1+sin(t*2)):0);
    state.breath=paused()?0:ease(back/.64)*(1-ease((back-.64)/2.2));
    const catTime=max(t-catAt<12?t-catAt:-1,t%73-23);
    state.catShow=paused()&&phase ? 1 : ease(catTime/.93)*(1-ease((catTime-9.8)/1.32));
    if(renderer){
      // Some WebGL implementations rasterize on the CPU. For them, re-render
      // only on meaningful changes, keeping the moving lights on a 2D layer.
      const view=document.body.classList.contains('viewing');
      const pose=[phase,view,state.catShow>.5].join('/');
      if(!onDemand || pose!==lastPose){
        if(onDemand){
          state.walk=view?1:0;
          state.phase=phases[phase];
          state.catShow=state.catShow>.5?1:0;
        }
        try {
          renderer.draw(state);
          lastPose=pose;
          updateMoon();
        } catch(error){console.warn('Lake paused',error);fallback()}
      }
    }
    effects();
    garden.classList.toggle('reveal',t-phaseAt<3.6&&!paused());
  }
  function tick(now){
    if(!previous) previous=now;
    const interval=now-previous;
    if(interval>=(limited||frame.small?39:31)){
      const dt=min(.45,interval*.001);
      previous=now;
      state.t+=dt;
      const viewing=document.body.classList.contains('viewing');
      state.walk+=((viewing?1:0)-state.walk)*(1-exp(-dt*(viewing ? .87 :3.5)));
      const lag=1-exp(-dt*2.8);
      state.x+=lag*(tx+.13*sin(state.t*.16)-state.x);
      state.y+=lag*(ty+.12*sin(state.t*.23)-state.y);
      state.phase+=(phases[phase]-state.phase)*(1-exp(-dt*2.15));
      if(renderer && !onDemand && ++framesSinceResize>2){
        heavyFrames=max(0,heavyFrames+(interval>105?1:-1));
        slow=max(0,slow+(interval>62?1:-1));
        if(heavyFrames>=4){
          onDemand=true;
          quality=1;
          setSize();
        } else if(slow>=10 && quality>.64){
          quality*=.79;
          slow=0;
          setSize();
        }
      }
      draw();
    }
    raf=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(raf);previous=0;
    if(!visible()) return;
    if(paused()) draw();
    else raf=requestAnimationFrame(tick);
  }
  garden.addEventListener('motion',sync);
  garden.addEventListener('vista',()=>{
    if(!renderer) placePoster();
    if (paused()) {
      state.walk=document.body.classList.contains('viewing')?1:0;
      draw();
    }
  });
  document.addEventListener('visibilitychange',sync);
  garden.addEventListener('pointermove',e=>{
    if(paused()||e.pointerType==='touch')return;
    const rect=scene.getBoundingClientRect();
    tx=1.52*clamp((e.clientX-rect.left)/rect.width)-.76;
    ty=2*clamp((e.clientY-rect.top)/rect.height)-1;
  },{passive:true});
  garden.addEventListener('pointerleave',()=>{tx=ty=0});
  function ripple(x,y){
    if(paused()) return;
    state.wx=x;state.wy=y;splashAt=state.t;
  }
  garden.addEventListener('click',e=>{
    if(e.target!==garden||paused()) return;
    const rect=scene.getBoundingClientRect();
    const x=(e.clientX-rect.left)/frame.w, y=(e.clientY-rect.top)/frame.h;
    if(y>.692 && y<1) ripple(x,y);
    if(compact.matches){tx=x*2-1;ty=y*2-1}
  });
  moon.onclick=()=>{
    phase=(phase+1)%phases.length;
    moon.dataset.phase=String(phase);
    moon.setAttribute('aria-label',['満月','十三夜','三日月','半月'][phase]+'。月の満ち欠けを変える');
    phaseAt=catAt=state.t;
    ripple(state.xMoon,.79);
    if(paused()){
      state.phase=phases[phase];
      draw();
    }
  };
  garden.addEventListener('lunar-message',e=>{
    waiting=e.detail==='launch';
    if(paused()) return;
    if(waiting){
      const from=$('sendButton').querySelector('svg').getBoundingClientRect();
      const rect=scene.getBoundingClientRect();
      letterHeight=Math.max(from.bottom-rect.top+25,rect.height);
      letter.width=rect.width;
      letter.height=letterHeight;
      letter.style.height=letterHeight+'px';
      letter.classList.add('airborne');
      sourceX=(from.left+from.width/2-rect.left)/rect.width;
      sourceY=(from.top+from.height/2-rect.top)/rect.height;
      launchAt=state.t;
    } else if(e.detail==='reply'){
      answerAt=state.t;ripple(state.xMoon,.831);
    }
  });

  resize();
  new ResizeObserver(resize).observe(scene);
  new IntersectionObserver(([entry])=>{active=entry.isIntersecting;sync()}).observe(scene);
  $('motion').hidden=false;
  highlights().then(fn=>{crests=fn;draw()}).catch(()=>{});
  import('./lake.js?v=sumi1').then(m=>m.build(gl,fallback)).then(gpu=>{
    renderer=gpu;
    resize();
    if(renderer){
      scene.classList.add('ready');
      moon.hidden=false;
    }
  }).catch(fallback);
}

