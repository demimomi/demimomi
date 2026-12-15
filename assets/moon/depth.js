// Blender models and C++/Wasm lunar light and perspective lake. No runtime 3D library.
(() => {
  'use strict';
  const scene = document.querySelector('.scene');
  const hero = scene?.closest('.hero');
  if (!hero || !window.IntersectionObserver) return;
  const base = new URL('.', document.currentScript.src);
  const reduced = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  const {sin, cos, PI, min, max, floor, round, sqrt} = Math;
  const clamp = x => min(1,max(0,x));
  const lerp = (x,y,t) => x+(y-x)*t;
  const perch = [[50.253, 33.471], [50.657, 33.772], [51.165, 34.07], [51.776, 34.364], [52.49, 34.653], [53.303, 34.938], [54.215, 35.217], [55.223, 35.49], [56.325, 35.755]];
  const layer = document.createElement('div');
  layer.className = 'landscape depth-view';
  function surface(x,y,w,h,density,visible=true) {
    const cv = document.createElement('canvas');
    cv.width = round(w*density);
    cv.height = round(h*density);
    if (visible) {
      cv.style.cssText='position:absolute;left:'+x/8.4+'%;top:'+y/4.6+'%;width:'+w/8.4+'%;height:'+h/4.6+'%';
      layer.append(cv);
    }
    return cv.getContext('2d');
  }
  function load(name) {
    return new Promise((resolve,reject)=>{
      const img=new Image();
      img.decoding='async';
      img.onload=()=>resolve(img);
      img.onerror=reject;
      img.src=new URL(name+'.webp',base);
    });
  }

  async function loadKernel() {
    if (typeof WebAssembly !== 'object') return null;
    try {
      const res=await fetch(new URL('depth-kernel.wasm?v=lake1',base), {
        signal: typeof AbortSignal.timeout==='function' ? AbortSignal.timeout(2400) : undefined
      });
      if(!res.ok) return null;
      const {instance}=await WebAssembly.instantiate(await res.arrayBuffer(),{env:{sin,cos}});
      const api=instance.exports;
      if(!api.memory || typeof api.shadeMoon!=='function' || typeof api.lakeStreaks!=='function')return null;
      return api;
    } catch {return null;}
  }

  function makeLake(kernel,offset) {
    const ctx=surface(425,322,370,138,1.5);
    ctx.scale(1.5,1.5);
    const count=72;
    const points=new Float32Array(kernel.memory.buffer,offset,count*4);
    return (elapsed,view,pitch)=>{
      kernel.lakeStreaks(offset,count,elapsed%604800,view,pitch,clamp(elapsed/64));
      ctx.clearRect(0,0,370,138);
      ctx.fillStyle='#ded8a9';
      for(let j=0;j<points.length;j+=4) {
        const [x,y,w,a]=[points[j]-425,points[j+1]-322,points[j+2],points[j+3]];
        ctx.globalAlpha=a;
        ctx.beginPath();
        // Flattened highlights, with their sizes taken from world-space depth.
        ctx.ellipse(x,y,w,.43+w*.045,0,0,2*PI);
        ctx.fill();
      }
      ctx.globalAlpha=1;
    };
  }

  // The RGB channels encode the XYZ normal of the model in Blender, including
  // shallow basins. Blend relief toward a sphere at the limb to preserve the ink outline.
  function makeMoon(source,kernel,offset) {
    const n=source.width, half=n/2, ctx=surface(525,54,170,170,n/170);
    ctx.drawImage(source,0,0);
    const result=ctx.getImageData(0,0,n,n), buf=result.data;
    const nx=new Float32Array(n*n),ny=nx.slice(),nz=nx.slice(),edge=nx.slice();
    for (let j=0; j<n*n; j++) {
      const k=j*4;
      if (!buf[k+3]) continue;
      const x=(j%n+.5)/half-1,y=1-(floor(j/n)+.5)/half;
      const z=sqrt(max(0,1-x*x-y*y));
      const a=.56*clamp(z*3);
      nx[j]=lerp(x,buf[k]/127.5-1,a);
      ny[j]=lerp(y,buf[k+2]/127.5-1,a);
      nz[j]=lerp(z,1-buf[k+1]/127.5,a);
      edge[j]=(1-z)**4;
    }
    let pixels=0,rendered=null;
    if(kernel) {
      const count=n*n;
      pixels=offset+16*count;
      const needed=pixels+4*count+72*16;
      const extra=needed-kernel.memory.buffer.byteLength;
      if(extra>0)kernel.memory.grow(Math.ceil(extra/65536));
      const field=new Float32Array(kernel.memory.buffer,offset,count*4);
      for(let j=0,k=0;j<count;j++,k+=4) {
        field[k]=nx[j];field[k+1]=ny[j];field[k+2]=nz[j];field[k+3]=edge[j];
      }
      rendered=new Uint8Array(kernel.memory.buffer,pixels,count*4);
      rendered.set(buf);
    }
    let lastPhase=-1,lastView=0;
    return {end:pixels+buf.byteLength,draw:(elapsed,view)=>{
      const u=clamp(elapsed/64);
      if(Math.abs(view-lastView)<.035 && u>=lastPhase &&
         ((u<1 && u-lastPhase<1/960) || u===lastPhase))return;
      lastPhase=u;lastView=view;
      if(kernel) {
        kernel.shadeMoon(offset,pixels,n*n,u,view);
        buf.set(rendered);
        ctx.putImageData(result,0,0);
        return;
      }
      // From a slender crescent to the full disc. The dark portion keeps faint earthshine.
      const angle=2.51*(1-u*u*(3-2*u));
      const a=sin(angle), b=cos(angle);
      for(let j=0,k=0;j<nx.length;j++,k+=4) {
        if(!buf[k+3]) continue;
        const dot=nx[j]*a+ny[j]*(.18*a+.055)+nz[j]*b;
        const cut=clamp((dot+.066)*7.6);
        const lit=cut*cut*(3-2*cut)*(.54+.46*sqrt(max(0,dot)));
        const shade=8*(ny[j]-nx[j]) + 12*nz[j] + edge[j]*22;
        buf[k]=39+shade+197*lit;
        buf[k+1]=51+shade+164*lit;
        buf[k+2]=51+shade*.95+115*lit;
      }
      ctx.putImageData(result,0,0);
    }};
  }

  function makeIsland(sheet) {
    const ctx=surface(582,238,252,202,2);
    const deck=surface(0,0,192,120,2,false);
    ctx.scale(2,2);
    const frame=(index,weight)=>{
      deck.globalAlpha=weight;
      deck.drawImage(sheet,(index%3)*384,floor(index/3)*240,384,240,0,0,384,240);
    };
    let lastView=-10;
    return (time,view,tilt)=>{
      const index=4+3.985*view, i=floor(index), amount=index-i;
      if(Math.abs(lastView-index)>.008) {
        deck.clearRect(0,0,384,240);
        deck.globalCompositeOperation='source-over';
        frame(i,1-amount);
        deck.globalCompositeOperation='lighter';
        frame(i+1,amount);
        lastView=index;
      }
      const x=22+view*3.5, y=8+tilt*1.8;
      ctx.clearRect(0,0,252,202);
      // A rippled mirror in the lake. Draw it behind the irregular stone shore.
      for(let j=0;j<60;j++){
        const wave=(.68*sin(2.4*j+time*1.21)+.56*cos(j*.96-time*.72))*(.7+j*.084);
        ctx.globalAlpha=.32*(1-j/60)**1.6;
        ctx.drawImage(deck.canvas,0,round(199-j*2.7),384,3,x+wave,y+99+j,192,1.15);
      }
      ctx.globalAlpha=1;
      ctx.drawImage(deck.canvas,x,y,192,120);
      return [582+x+lerp(perch[i][0],perch[i+1][0],amount),
              238+y+lerp(perch[i][1],perch[i+1][1],amount)];
    };
  }

  function arc(t,p0,p1,p2,p3) {
    const r=1-t;
    return r*r*r*p0 + 3*r*r*t*p1 + 3*r*t*t*p2 + t*t*t*p3;
  }
  function makeCrow(sheet) {
    const ctx=surface(290,0,550,373,2);
    ctx.setTransform(2,0,0,2,-580,0);
    let previous=null;
    return (elapsed,foot,view)=>{
      const t=elapsed%52, size=110;
      const [lx,ly]=[foot[0],foot[1]-size*.114];
      let x=lx,y=ly,w=size,flip=1,alpha=1,bank=0;
      let pose=floor((elapsed*.94%1)*24);
      if(t<7 || t>=50) {
        // Turn and look down, without moving the three feet.
        pose=35+min(20,floor(((t+2)%52)/9*21));
      } else if(t<8.25) {
        const u=(t-7)/1.25;
        x-=15*u*u;y-=22*u*u;
        pose=35-round(u*11);
      } else if(t<19) {
        const u=(t-8.25)/10.75;
        x=arc(u,lx-15,602,553,332);
        y=arc(u,ly-22,154,117,112);
        bank=sin(u*PI)*.29;
        w=lerp(size,60,u);
        alpha=clamp((1-u)*3.8);
      } else if(t<34) {
        const u=(t-19)/15;
        x=arc(u,325,481,587,900);
        y=arc(u,170,59,211,93);
        w=56+36*sin(PI*u);
        bank=-.18*cos(u*2*PI);
        flip=-1;alpha=clamp(u*4);
      } else if(t<48.65) {
        const u=(t-34)/14.65;
        x=arc(u,898,761,707,lx+13);
        y=arc(u,158,128,161,ly-20);
        w=lerp(65,size,u);
        bank=-sin(PI*u)*.23;
      } else {
        const u=(50-t)/1.35;
        x+=13*u*u;y-=20*u*u;
        pose=35-round(11*u);
      }
      if(t>=8.25 && t<48.65) {
        const lift=sin(2*PI*pose/24)*1.23;
        y+=lift; x+=view*(size-w)*.12;
      }
      if (previous) ctx.clearRect(previous[0]-105,previous[1]-105,210,210);
      previous=[x,y];
      ctx.save();ctx.translate(x,y);ctx.rotate(bank);ctx.scale(flip,1);
      ctx.globalAlpha=alpha;
      ctx.drawImage(sheet,pose%8*160,floor(pose/8)*160,160,160,-w/2,-w/2,w,w);
      ctx.restore();
    };
  }
  function start([normals,gate,wings,kernel]) {
    const offset=kernel?Number(kernel.__heap_base.value):0;
    const moon=makeMoon(normals,kernel,offset);
    const veil=document.createElement('div');
    veil.className='high-mist';
    layer.append(veil);
    const lake=kernel?makeLake(kernel,moon.end):null;
    const island=makeIsland(gate),crow=makeCrow(wings);
    let elapsed=0,last=null,frame=0,visible=false,x=0,y=0,tx=0,ty=0;
    function draw() {
      const still=reduced.matches;
      const view=still?0:.58*x+.4*sin(.146*elapsed);
      const pitch=still?0:y;
      lake?.(elapsed,view,pitch);
      const foot=island(elapsed,view,pitch);
      moon.draw(elapsed,view);
      crow(elapsed,foot,view);
    }
    function tick(now) {
      if(last===null)last=now;
      if(now-last>=31){
        const dt=(now-last)*.001;
        elapsed+=dt;last=now;
        const lag=1-Math.exp(-dt*2.9);
        x+=(tx-x)*lag;y+=(ty-y)*lag;
        draw();
      }
      frame=requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last=null;
      if (reduced.matches) {elapsed=0;draw();return;}
      if (!document.hidden && visible && !hero.classList.contains('is-still'))
        frame=requestAnimationFrame(tick);
    }
    hero.addEventListener('pointermove',event=>{
      if(event.pointerType==='touch'||reduced.matches)return;
      const rect=hero.getBoundingClientRect();
      tx=clamp((event.clientX-rect.left)/rect.width)*2-1;
      ty=clamp((event.clientY-rect.top)/rect.height)*2-1;
    },{passive:true});
    hero.addEventListener('pointerleave',()=>{tx=ty=0;});
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(scene);
    new MutationObserver(sync).observe(hero,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);
    draw();
    scene.querySelector('svg').after(layer);
    scene.classList.add('has-depth');
    if(kernel)scene.dataset.depthEngine='cpp-wasm';
  }
  // Keep the original SVG scene fully operational if any asset is unavailable.
  Promise.all([...['relief','gate-atlas','crow-atlas'].map(load),loadKernel()]).then(start).catch(()=>{
    layer.remove();scene.classList.remove('has-depth');
  });
})();
