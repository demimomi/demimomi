/* FSC: the drawing remains the front of the relief. The existing photon loop
   clocks two decorative layers, so the page's original pause still controls all motion. */
(() => {
  'use strict';
  const art=document.querySelector('#heroSystem .art-frame');
  const svg=art?.querySelector('.miroku-figure');
  const figure=svg?.querySelector('g[filter="url(#brush-edge)"]');
  if (!figure || typeof WebAssembly!=='object') return;

  const moduleURL=new URL('relief.wasm?v=miroku1',document.currentScript.src);
  const w=140,h=334,box=[270,208,280,668], tau=Math.PI*2;
  const layer=name=>{
    const el=document.createElement('canvas');
    el.className='fsc-depth '+name;
    el.setAttribute('aria-hidden','true');
    return el;
  };
  const halo=layer('fsc-depth-halo'), relief=layer('fsc-depth-relief');
  const hc=halo.getContext('2d'), rc=relief.getContext('2d');
  const raster=document.createElement('canvas'), mask=document.createElement('canvas');
  raster.width=mask.width=w; raster.height=mask.height=h;
  const scratch=raster.getContext('2d'), stencil=mask.getContext('2d');
  if (!hc||!rc||!scratch||!stencil) return;

  async function loadMask() {
    const isolated=svg.cloneNode(false);
    const copy=figure.cloneNode(true);
    isolated.setAttribute('width',w);
    isolated.setAttribute('height',h);
    isolated.setAttribute('viewBox',box.join(' '));
    [copy,...copy.querySelectorAll('*')].forEach(node=>{
      node.removeAttribute('filter');
      if (node.getAttribute('fill')?.startsWith('url(')) node.setAttribute('fill','#fff');
    });
    isolated.append(copy);
    const image=new Image();
    // The source is only the page's own existing vector paths. No other assets are read.
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(isolated));
    await image.decode();
    stencil.drawImage(image,0,0,w,h);
    // Never replace the original if serialization happened to produce an empty mask.
    if (!stencil.getImageData(74,113,1,1).data[3]) throw new Error('empty FSC relief mask');
  }

  let size=null, timeLast=-100, px=0, py=0, lastScene=[0,0,0,false], render=null;
  function resize(){
    const {width,height}=art.getBoundingClientRect();
    if (width<1||height<1) return;
    const dpr=Math.min(window.devicePixelRatio||1,1.65,850/Math.max(width,height));
    const W=Math.round(width*dpr), H=Math.round(height*dpr);
    if (size&&size.W===W&&size.H===H) return;
    halo.width=relief.width=W; halo.height=relief.height=H;
    const scale=Math.min(W/800,H/1000);
    size={W,H,scale,x:(W-800*scale)/2,y:(H-1000*scale)/2};
    timeLast=-100;
    if(render) render(...lastScene);
  }
  async function enable(){
    const result=await Promise.all([fetch(moduleURL).then(r=>{
      if (!r.ok) throw new Error('FSC relief unavailable');
      return r.arrayBuffer();
    }).then(b=>WebAssembly.instantiate(b)),loadMask()]);
    const m=result[0].instance.exports;
    m.prepare();
    const xyz=new Float32Array(m.memory.buffer,m.project(0,0,0,1,0,1,0),3);
    const shaded=new ImageData(new Uint8ClampedArray(m.memory.buffer,m.shade(-.62,-.52),w*h*4),w,h);
    let cy,sy,cp,sp;
    const orient=(yaw,pitch)=>{cy=Math.cos(yaw);sy=Math.sin(yaw);cp=Math.cos(pitch);sp=Math.sin(pitch);};
    const plot=(fn,count,cx,cz)=>{
      hc.beginPath();
      for(let i=0;i<=count;i++){
        const [x,y,z]=fn(tau*i/count);
        m.project(x,y,z,cy,sy,cp,sp);
        if(i)hc.lineTo(cx+xyz[0],cz+xyz[1]);else hc.moveTo(cx+xyz[0],cz+xyz[1]);
      }
    };
    const ink=(color,width)=>{hc.strokeStyle=color;hc.lineWidth=width;hc.stroke();};
    const circle=(r,depth,t)=>[r*Math.cos(t),r*Math.sin(t),depth];
    const water=(r,t)=>[r*Math.cos(t),0,r*Math.sin(t)];
    render=(t,x,y,active)=>{
      if (!size) return;
      const {W,H,scale,x:ox,y:oy}=size;
      hc.setTransform(1,0,0,1,0,0); hc.clearRect(0,0,W,H);
      hc.setTransform(scale,0,0,scale,ox,oy);
      const light=hc.createLinearGradient(250,170,520,446);
      light.addColorStop(0,'#fff0ba99');light.addColorStop(.37,'#d9b7719e');
      light.addColorStop(.70,'#9d845065');light.addColorStop(1,'#93845836');

      // Two distinct planes: brass halo upright, and the water horizontal.
      orient(.12+px*.16,.08+py*.09);
      plot(t=>circle(143,74,t),96,420,306);ink('#806f483a',3.8);
      plot(t=>circle(145,65,t),96,420,306);ink(light,2.6);
      plot(t=>circle(165,33,t),110,420,306);ink('#f7ecbb80',.85);
      plot(t=>circle(171,33,t),110,420,306);ink('#9e805050',1);
      // Twelve curved outlines on a slowly bowed circle, cut off by the original silhouette.
      for(let j=0;j<12;j++){
        const a=j*tau/12+.027*Math.sin(t/12), ca=Math.cos(a),sa=Math.sin(a);
        plot(u=>{
          const along=158-17*Math.cos(u), side=8*Math.sin(u)*(1-.32*Math.cos(u));
          return [along*ca-side*sa,along*sa+side*ca,30+10*Math.cos(u)];
        },28,420,306);
        ink(j%3===0?'#e8cf8b83':'#ddc08451',1.15);
      }
      orient(-.05+px*.15,-.25+py*.045);
      for(let j=0;j<3;j++){
        const r=123+j*32+3*Math.sin(t*.36+j);
        plot(a=>water(r,a),80,411,913+j*2);
        ink(['#f9e8b981','#ead5a35e','#f0e7c646'][j],1.18);
      }

      m.shade(-.68+px*.84,-.68+py*.65);
      scratch.globalCompositeOperation='source-over';
      scratch.putImageData(shaded,0,0);
      scratch.globalCompositeOperation='destination-in';
      scratch.drawImage(mask,0,0);
      rc.setTransform(1,0,0,1,0,0); rc.clearRect(0,0,W,H);
      rc.setTransform(scale,0,0,scale,ox,oy);
      rc.imageSmoothingQuality='high';
      rc.drawImage(raster,...box);
    };

    svg.before(halo);
    svg.after(relief);
    art.dataset.reliefEngine='cpp-wasm';
    window.fscReliefFrame=(t,x,y,active)=>{
      if (t<timeLast)timeLast=-100;
      if (t-timeLast<.082) return;
      timeLast=t;
      px+=( (active ? Math.max(-1,Math.min(1,(x-400)/350)) : 0) - px)*.24;
      py+=( (active ? Math.max(-1,Math.min(1,(y-480)/430)) : 0) - py)*.24;
      lastScene=[t,x,y,active];
      render(...lastScene);
    };
    resize();
    if (typeof ResizeObserver==='function') new ResizeObserver(resize).observe(art);
    else window.addEventListener('resize',resize,{passive:true});
  }
  enable().catch(()=>{/* The SVG and existing canvas always remain visible. */});
})();
