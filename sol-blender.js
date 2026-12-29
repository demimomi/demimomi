// SOL / HUMAN. Orthographic projection, in units of one solar radius.
// The two 8 × 8 atlases are 64 distinct Cycles views each, not flat spins.
(() => {
  'use strict';
  const host = document.querySelector('#heroSystem');
  const core = host?.querySelector('.solar-core');
  const capsule = core?.querySelector('.sol-capsule');
  if (!capsule) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const {PI, cos, sin, hypot, atan2, sqrt} = Math;
  const TAU = 2 * PI;
  const canvas = document.createElement('canvas');
  const sky = document.createElement('canvas');
  const c = canvas.getContext('2d');
  const skyCtx = sky.getContext('2d');
  if (!c || !skyCtx) return;
  const assetRoot = new URL('assets/sol/', document.currentScript.src);
  const load = name => new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = new URL(name + '.webp', assetRoot);
  });
  const tracks = [
    // Radius, inclination, position angle, initial phase, signed period, track tint.
    [1.29, 65, 16, .52, 13.8, '164,207,186'],
    [1.58, -49, -31, 2.97, -21.6, '151,195,225'],
    [1.89, 68, -12, 3.88, 38, '244,201,130']
  ];
  const bodies = tracks.map(([r, tilt, angle, phase, period, tint]) => {
    const a = angle * PI / 180, b = tilt * PI / 180;
    return {
      phase, period, tint,
      u: [r*cos(a), r*sin(a), 0],
      v: [-r*sin(a)*cos(b), r*cos(a)*cos(b), r*sin(b)]
    };
  });
  let t = 0, ax = 0, ay = 0, wantX = 0, wantY = 0;
  let last, frame, visible = false, size, atlases;
  const dance = capsule.querySelector('.sol-dance-video');
  const capsuleSize = .247;
  if (dance) {
    dance.muted = true;
    dance.addEventListener('playing',()=>capsule.classList.add('sol-dance-playing'));
    dance.addEventListener('error',()=>capsule.classList.remove('sol-dance-playing'));
  }
  function syncDance(running) {
    if (!dance) return;
    if (!running) {dance.pause();return;}
    if (!dance.hasAttribute('src')) dance.src=dance.dataset.src;
    dance.play().catch(error=>{
      if (error.name!=='AbortError') capsule.classList.remove('sol-dance-playing');
    });
  }
  capsule.style.setProperty('--capsule-size', (100*capsuleSize)+'%');
  sky.className = 'sol-sky';
  canvas.className = 'sol-orbits';

  // The C++ renderer only supplies light outside the CSS disc. Its canvas
  // shares the orrery's clock, visibility, reduced-motion and resize handling.
  let paintCorona;
  async function loadCorona() {
    if (typeof WebAssembly === 'undefined') return;
    const res = await fetch(new URL('corona.wasm?v=19',assetRoot));
    if (!res.ok) return;
    const {instance} = await WebAssembly.instantiate(await res.arrayBuffer(), {env:{sin}});
    const fx = instance.exports;
    const layer = document.createElement('canvas');
    const ctx = layer.getContext('2d');
    if (!ctx) return;
    layer.className = 'sol-corona';
    const style = getComputedStyle(core);
    let image, prev=-1, captured=false, flash=-10, tap=-10;
    let px=0, py=0, tx=0, ty=0;
    function aim(e) {
      if (!visible || motion.matches || (e.type==='pointermove' && e.pointerType==='touch')) return;
      const rect = core.getBoundingClientRect(), r = rect.width/2;
      if (!r) return;
      const x = (e.clientX-rect.left)/r-1, y = (e.clientY-rect.top)/r-1;
      const d = hypot(x,y);
      if (e.type==='pointerdown' && e.button===0 && d<1.45) tap=t;
      if (e.pointerType==='touch') return;
      const gain = Math.min(1,Math.max(0,(1.8-d)*1.7))/Math.max(.5,d);
      tx=x*gain; ty=y*gain;
    }
    paintCorona = (force=false) => {
      const dt = t-prev;
      if (!force && dt<.032) return;
      prev=t;
      // Read the actual CSS capture switch, including when assets load late.
      const active = !motion.matches && style.getPropertyValue('--capture').trim()==='1';
      if (active && !captured) flash=t;
      captured=active;
      if (motion.matches) {
        px=py=tx=ty=0;
        tap=flash=-10;
      }
      const ease = 1-Math.exp(-6*Math.max(0,dt));
      px+=(tx-px)*ease; py+=(ty-py)*ease;
      // Four radii across. Keep the ImageData backed by the fixed Wasm
      // buffer and cap the work on high-density displays.
      const width = Math.min(600,4*Math.ceil(size/4));
      if (image?.width!==width) {
        const addr = fx.resize(width);
        if (!addr) throw new Error('Invalid corona size');
        layer.width=layer.height=width;
        image = new ImageData(new Uint8ClampedArray(fx.memory.buffer,addr,4*width*width),width,width);
      }
      const cool = active ? 1 : Math.min(1,Math.max(0,1-(t-flash-.24)/.68));
      fx.paint(t,px,py,t-Math.max(flash,tap),cool);
      ctx.putImageData(image,0,0);
    };
    paintCorona(true);
    core.prepend(layer);
    window.addEventListener('pointermove',aim,{passive:true});
    window.addEventListener('pointerdown',aim,{passive:true});
    document.documentElement.addEventListener('pointerleave',()=>{tx=ty=0;});
  }

  // The faintest stars and the dust are one Cycles exposure (scene.css).
  // The nearer stars retain their positions and physical radii from Blender.
  let stars, lastSky = -1;
  function starSprite(color, bright) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = bright ? 96 : 16;
    const g = tile.getContext('2d'), r = tile.width/2;
    const glow = g.createRadialGradient(r,r,0,r,r,r);
    glow.addColorStop(0,bright ? '#fffdf4' : color);
    glow.addColorStop(bright ? .058 : .36,color);
    glow.addColorStop(bright ? .14 : .7,color+'55');
    if (bright) glow.addColorStop(.38,color+'16');
    glow.addColorStop(1,color+'00');
    g.fillStyle=glow;
    g.fillRect(0,0,2*r,2*r);
    if (bright) {
      g.translate(r,r);
      for (let k=0;k<4;k++) {
        const beam=g.createLinearGradient(0,0,0,-r*.76);
        beam.addColorStop(0,'#fffef4');
        beam.addColorStop(1,color+'00');
        g.fillStyle=beam;
        g.beginPath();g.moveTo(-2.6,0);g.lineTo(0,-r*.76);g.lineTo(2.6,0);g.fill();
        g.rotate(PI/2);
      }
    }
    return tile;
  }

  async function loadStars() {
    const res = await fetch(new URL('stars.bin',assetRoot));
    if (!res.ok) return;
    const data = new Float32Array(await res.arrayBuffer());
    if (data.length%5) return;
    const sprites = ['#ffd69a','#bce3ff','#fff2d2'].map(color=>
      [starSprite(color,false),starSprite(color,true)]);
    const points = [];
    for (let i=0;i<data.length;i+=5) {
      const x=data[i], y=data[i+1], d=6-data[i+2], r=data[i+3];
      const radius = r*750/d;
      const bright = radius>1.43;
      points.push({x,y,d,r,bright, sprite:sprites[data[i+4]][+bright],
        light:Math.min(.96,.17+.47*radius+1.55/d), phase:i*.37});
    }
    stars=points;
    if (size) paintSky();
  }

  function paintSky() {
    if (!stars) return;
    lastSky=t;
    const g=skyCtx;
    g.clearRect(-500,-500,1000,1000);
    // Same 27 mm camera and 36 mm gate as art/sol-stars.py. The small
    // dolly and lateral drift continue on touch screens without gestures.
    const eyeX=2.8*ax+.05*sin(t*.46), eyeY=-2.1*ay, push=.48*sin(t*.21);
    for (const p of stars) {
      const lens=750/(p.d-push);
      const x=(p.x-eyeX)*lens, y=(eyeY-p.y)*lens;
      const radius=Math.max(.47,p.r*lens);
      const span=radius*(p.bright ? 8.4 : 1.65);
      g.globalAlpha=p.light*(p.bright ? .89+.11*cos(p.phase+t*.8) : 1);
      g.drawImage(p.sprite,x-span,y-span,2*span,2*span);
    }
    g.globalAlpha=1;
  }

  function resize() {
    const width = core.offsetWidth;
    if (!width) return;
    const next = Math.min(1440, Math.ceil(width*2*Math.max(1.5,devicePixelRatio)));
    if (next === size) return;
    canvas.width = canvas.height = size = next;
    sky.width = sky.height = Math.min(size*2, 1600);
    const k=sky.width/1000;
    skyCtx.setTransform(k,0,0,k,500*k,500*k);
    paintSky();
    c.setTransform(size/4,0,0,-size/4,size/2,size/2);
    c.imageSmoothingQuality = 'high';
    paintCorona?.(true);
    draw();
  }

  function project([x,y,z]) {
    const depth = z*cos(ax)-x*sin(ax);
    return [x*cos(ax)+z*sin(ax), y*cos(ay)-depth*sin(ay), y*sin(ay)+depth*cos(ay)];
  }
  function place(body,i) {
    const u = project(body.u), v = project(body.v);
    const at = f => {
      const p = cos(f), q = sin(f);
      return [u[0]*p+v[0]*q, u[1]*p+v[1]*q, u[2]*p+v[2]*q];
    };
    const mean = body.phase + TAU*t/body.period;
    const f = mean + (i===2 ? 0 : .096*sin(mean*2+i));
    return {i, at, f, pos:at(f), start:atan2(-u[2],v[2]), tint:body.tint, dir:Math.sign(body.period)};
  }

  // Split every orbit at the actual depth crossings. Truncate the brighter
  // wake there as well so it cannot shine through the back of the sphere.
  function path({at,f,start,tint,dir,i},front) {
    const a = start + (front ? 0 : PI);
    const arc = (begin,end,steps) => {
      c.beginPath();
      for (let j=0;j<=steps;j++) {
        const [x,y] = at(begin+(end-begin)*j/steps);
        c.lineTo(x,y);
      }
      c.stroke();
    };
    c.lineWidth = front ? .0054 : .0044;
    c.strokeStyle = 'rgba('+tint+','+(front ? .48 : .27)+')';
    arc(a,a+PI,96);
    const length = i===2 ? .28 : .48;
    const head = a+((f-a)%TAU+TAU)%TAU;
    for (const angle of [head-TAU,head,head+TAU]) {
      const tail = angle - dir*length;
      const lo = Math.max(a,Math.min(tail,angle)), hi = Math.min(a+PI,Math.max(tail,angle));
      if (hi-lo < .002) continue;
      const [x,y] = at(angle), [tx,ty] = at(tail);
      const g = c.createLinearGradient(tx,ty,x,y);
      const hue = i===2 ? '159,184,255' : tint;
      g.addColorStop(0,'rgba('+hue+',0)');
      g.addColorStop(1,'rgba('+hue+',.82)');
      c.strokeStyle = g;c.lineWidth = .008;
      arc(lo,hi,20);
    }
  }

  function flare(x,y,r,light) {
    c.save();
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#fffbe9'); g.addColorStop(.16,light); g.addColorStop(1,'rgba(255,200,121,0)');
    c.fillStyle = g;
    c.fillRect(x-r,y-r,2*r,2*r);
    c.restore();
  }

  function craft({i,pos:[x,y,z],f}) {
    const phase = (t/(i ? 8.7 : 6.8)+i*.39+.035*sin(f*2)+ax*.13+1)%1;
    const tile = Math.round(64*phase)%64;
    const sheet = atlases[i], cell = sheet.width/8;
    const scale = (i ? .31 : .335)*(1+.115*z);
    c.save();
    c.translate(x,y);
    c.rotate((i ? -.57 : .37)+.38*sin(f+i)+.19*sin(phase*TAU)+.35*ay);
    c.scale(scale,-scale);
    c.drawImage(sheet,(tile%8)*cell,(tile>>3)*cell,cell,cell,-.5,-.5,1,1);
    // A brief reflection from the receiver or array edge during each bank.
    const catchLight = Math.max(0,cos(TAU*(phase-(i ? .33 : .17))))**16;
    if (catchLight>.01) {
      c.globalAlpha = .92*catchLight;
      flare(i ? -.09 : -.32,i ? -.21 : -.06,.14,'#ffdaa1ae');
    }
    c.restore();
  }

  function shadow({pos:[x,y,z],i}) {
    // Project the key light onto the near hemisphere along a parallel ray.
    const dx=.38, dy=-.48, dz=-sqrt(1-dx*dx-dy*dy);
    const dot = x*dx+y*dy+z*dz;
    const disc = dot*dot-(x*x+y*y+z*z-1);
    if (disc<=0 || dot>=0) return;
    const d = -dot-sqrt(disc);
    if (z+dz*d<=0) return;
    c.save();
    c.translate(x+d*dx,y+d*dy);
    c.rotate(atan2(y+d*dy,x+d*dx));
    c.scale(Math.max(.1,z+d*dz),1);
    c.globalAlpha = Math.min(.42,disc*2)/(1+d*1.4);
    const r = (i===2 ? capsuleSize : .11)+.055*d;
    const g = c.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,'#2e1103');g.addColorStop(1,'rgba(53,20,2,0)');
    c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);
    c.restore();
  }

  function draw() {
    if (!size) return;
    const system = bodies.map(place);
    const [cx,cy,cz] = system[2].pos;
    capsule.style.transform = 'translate3d('+((cx/capsuleSize-1)*50)+'%,'+((-cy/capsuleSize-1)*50)+'%,0) scale('+(1+.075*cz)+')';
    capsule.style.zIndex = cz>=0 ? '1' : '-2';
    c.clearRect(-2,-2,4,4);
    for (const front of [false,true]) {
      if (front) {
        // Reveal the CSS disc, hiding the far tracks and craft exactly at its limb.
        c.save();
        c.globalCompositeOperation='destination-out';
        c.beginPath(); c.arc(0,0,1,0,TAU); c.fill();
        c.restore();
        system.forEach(shadow);
      }
      system.forEach(track=>path(track,front));
      system.slice(0,2).sort((a,b)=>a.pos[2]-b.pos[2]).forEach(body=>{
        if ((body.pos[2]>=0)===front) craft(body);
      });
    }
  }

  function tick(now) {
    const dt = last===undefined ? 0 : Math.min(.08,(now-last)/1000);
    const step = host.parentElement.classList.contains('dissolving') ? .039 : .015;
    if (dt>=step || last===undefined) {
      last=now; t+=dt;
      const damping = 1-Math.exp(-6*dt);
      ax += (wantX+.058*sin(t*.23)-ax)*damping;
      ay += (wantY+.086*sin(t*.16)-ay)*damping;
      paintCorona?.();
      if (t-lastSky>=.032) paintSky();
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last=undefined;
    const running=visible && !document.hidden && !motion.matches && !host.hasAttribute('data-sol-rest');
    host.classList.toggle('sol-active',running);
    syncDance(running);
    if (running) frame=requestAnimationFrame(tick);
    if (motion.matches) {ax=ay=t=wantX=wantY=0;paintCorona?.(true);paintSky();draw();}
  }
  function start(images) {
    atlases=images;
    resize();
    core.prepend(canvas);
    host.prepend(sky);
    core.classList.add('sol-ready');
    // Independent of the atlases. Keep the existing sky and orbits on failure.
    loadCorona().catch(()=>{paintCorona=undefined;});
    new ResizeObserver(resize).observe(core);
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;sync();
    },{rootMargin:'40px'}).observe(host);
    document.addEventListener('visibilitychange',sync);
    // Stop the original sky, corona and video while the intro replaces them.
    host.addEventListener('sol-visibility',sync);
    motion.addEventListener('change',sync);
    window.addEventListener('pointermove',e=>{
      if (!visible || motion.matches || e.pointerType==='touch') return;
      wantX=.38*(e.clientX/innerWidth-.5);
      wantY=.42*(e.clientY/innerHeight-.5);
    },{passive:true});
    document.documentElement.addEventListener('pointerleave',()=>{wantX=wantY=0;});
  }
  // The baked sky is still visible if the interactive catalogue is unavailable.
  loadStars().catch(()=>{});
  Promise.all(['relic-0','relic-1'].map(load)).then(start).catch(()=>{
    // Leave the original CSS solar system visible on failed image loads.
    core.classList.remove('sol-ready');
    canvas.remove(); sky.remove();
  });
})();
