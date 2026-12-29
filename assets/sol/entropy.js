// 阿迦奢、44秒。 The page is the score. Time below is in seconds.
(() => {
  'use strict';
  const root = document.getElementById('top');
  const canvas = document.getElementById('entropy');
  const control = document.getElementById('entropy-control');
  const ctx = canvas?.getContext('2d');
  if (!ctx || !root || !control || !document.createRange) return;
  const host = root.querySelector('#heroSystem');
  const core = host.querySelector('.solar-core');
  const slot = control.parentElement;
  const ring = control.querySelector('.remaining');
  const header = document.getElementById('siteHeader');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const contrast = matchMedia('(forced-colors: active)');
  const base = document.currentScript.src;
  const duration = 44;
  const {sin,cos,PI,min,max,sqrt,atan2,hypot,exp} = Math;
  const tau = 2*PI;
  const mix = (a,b,p) => a+(b-a)*p;
  const clamp = v => min(1,max(0,v));
  function rise(a,b,t) {
    const k=clamp((t-a)/(b-a));
    return k*k*(3-2*k);
  }
  const gate = (t,a,b,c,d) => rise(a,b,t)*(1-rise(c,d,t));
  const sequence = (seed=44) => () => ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const sheet = (w,h) => {
    const target=document.createElement('canvas');
    target.width=Math.ceil(w); target.height=Math.ceil(h);
    return target;
  };
  const silk=new Image(), earth=new Image();
  silk.decoding=earth.decoding='async';
  function opacity(node,a) {
    const value=String(Math.round(100*a)/100);
    if (node && node.style.opacity!==value) node.style.opacity=value;
  }
  const parts = [
    ['.hero-lead', 1.35, 41.5], ['.hero-coordinate', 1.7, 41.3],
    ['.hero-note', 2.35, 41.6], ['.hero-copy .eyebrow', 3.0, 42.1],
    ['#hero-title', 4.2, 42.8], ['.earth-wordmark', 6.1, 42.2]
  ].map(([selector,start,back])=>({node:root.querySelector(selector),start,back}));

  // A single layout pass. Keep the live, accessible text intact and use its
  // actual line breaks, including the one-line mobile title, as launch sites.
  function measure() {
    const box=canvas.getBoundingClientRect();
    const sun=core.getBoundingClientRect(), globe=root.querySelector('.earth-glyph').getBoundingClientRect();
    function relative(r) {
      return {x:r.left+r.width/2-box.left,y:r.top+r.height/2-box.top,r:r.width/2};
    }
    const range=document.createRange();
    const groups=parts.map(({node,start,back})=>{
      const chars=[];
      const walk=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const text=walk.currentNode, parent=text.parentElement;
        const style=getComputedStyle(parent);
        const size=parseFloat(style.fontSize);
        const color=parent.matches('.hero-accent')?'#e8c17f':style.color;
        const font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
        const vertical=style.writingMode!=='horizontal-tb';
        let offset=0;
        for (const raw of text.data) {
          const at=offset;
          offset+=raw.length;
          if (!raw.trim()) continue;
          range.setStart(text,at); range.setEnd(text,offset);
          const r=range.getBoundingClientRect();
          if (r.width<.1 || r.height<.1) continue;
          const char=style.textTransform==='uppercase'?raw.toUpperCase():raw;
          chars.push({...relative(r),char,font,size,color,angle:vertical?-PI/2:0,
            w:vertical?r.height:r.width,h:vertical?r.width:r.height});
        }
      }
      return {node,start,back,chars};
    });
    const width=box.width, height=box.height;
    const view=min(height,innerHeight), head=header.offsetHeight;
    const ratio=min(devicePixelRatio||1,1.65,sqrt(1180000/(width*height)));
    const compact=width<761 || (navigator.hardwareConcurrency || 6)<5;
    return {width,height,view,head,ratio,compact,groups,sun:relative(sun),globe:relative(globe)};
  }

  // Pack only the glyphs on this page. No font rasterization in the frame loop.
  function typeset(groups,ratio) {
    const tokens=Array.from('☉☾☿♁♄⊕⊙⋆✧∞∇∴⟡Δφ∫⊗◌∂λ∑○阿迦奢');
    const stamps=tokens.map((char,i)=>({char,w:30,h:32,size:25,
      color:['#ffe1a4','#fcbbc2','#afdded','#fff3d9'][i%4],
      font:'400 25px "Noto Serif JP", "Segoe UI Symbol", serif'}));
    const k=min(1.6,max(1.15,ratio));
    let x=0,y=0,row=0;
    const letters=[...groups.flatMap(g=>g.chars),...stamps].sort((a,b)=>b.size-a.size);
    for (const l of letters) {
      const pad=2+Math.ceil(.12*l.size);
      l.sw=Math.ceil((l.w+2*pad)*k); l.sh=Math.ceil((max(l.h,l.size*1.25)+pad*2)*k);
      if(x+l.sw>1024){x=0;y+=row;row=0;}
      l.u=x;l.v=y;
      row=max(row,l.sh);x+=l.sw;
    }
    const atlas=sheet(1024,y+row);
    const g=atlas.getContext('2d');
    g.scale(k,k);
    g.textAlign='center';
    g.textBaseline='middle';
    for (const l of letters) {
      g.font=l.font;
      g.fillStyle=l.color;
      g.fillText(l.char,(l.u+l.sw/2)/k,(l.v+l.sh/2)/k);
    }
    return {atlas,stamps,k};
  }

  // Glow is a small cached radial tile. The larger spiral is baked by
  // art/sol-dust.cpp. Neither requires a blur filter or a pixel readback.
  function bloom(color,point) {
    const s=sheet(128,128),g=s.getContext('2d');
    const brush=g.createRadialGradient(64,64,0,64,64,64);
    brush.addColorStop(0,point?'#fffdf4':color);
    brush.addColorStop(point ? .077:.26,color+(point?'c0':'92'));
    brush.addColorStop(point ? .24:.57,color+'3b');
    brush.addColorStop(1,color+'00');
    g.fillStyle=brush;g.fillRect(0,0,128,128);
    if(point) {
      g.translate(64,64);
      for(let i=0;i<4;i++) {
        g.rotate(PI/2);
        g.fillStyle='#fff9e995';g.beginPath();
        g.moveTo(-1.7,0);g.lineTo(0,60);g.lineTo(1.7,0);g.fill();
      }
    }
    return s;
  }

  // A rotating copperplate for the iris. Its threads, scattered gold leaf
  // and the cloud texture can spin at different rates without redrawing them.
  function engrave(compact) {
    const size=compact?610:936;
    const plate=sheet(size,size), g=plate.getContext('2d'), rng=sequence(137);
    const r=size/2;
    g.translate(r,r);g.scale(r/256,r/256);
    g.globalCompositeOperation='lighter';
    for (let i=0;i<660;i++) {
      const a=rng()*tau, turn=.06+.5*rng(), d=54+rng()*32;
      const len=98+128*rng();
      g.beginPath();
      for(let j=0;j<=18;j++) {
        const u=j/18, b=a+turn*u*u+sin(u*11+a*13)*.05*u;
        const radius=d+u*(len-d)+.55*rng();
        g.lineTo(radius*cos(b),radius*sin(b));
      }
      g.globalAlpha=.045+.24*rng()**3;
      g.strokeStyle=['#ffd181','#ff7659','#a199f1','#ffd98c'][i%4];
      g.lineWidth=.19+rng()*.83;
      g.stroke();
    }
    for(let i=0;i<142;i++){
      const a=i*tau/142,b=a+.46;
      g.beginPath();
      g.moveTo(79*cos(a),79*sin(a));
      g.quadraticCurveTo(202*cos(a+.14),202*sin(a+.14),179*cos(b),179*sin(b));
      g.strokeStyle=i%2?'#ffce7e':'#f88da5';g.globalAlpha=.28;
      g.lineWidth=.68;g.stroke();
    }
    for(let i=0;i<8400;i++) {
      const a=rng()*tau,r=56+(rng()**1.6)*180;
      g.globalAlpha=.18+rng()*.7;
      g.fillStyle=i%3?'#ffeab9':'#f48684';
      g.fillRect(r*cos(a),r*sin(a),.28+rng()*.74,.34+rng());
    }
    return plate;
  }

  function scene({width:W,height:H,view,head,ratio:k,compact,groups,sun,globe}) {
    const random=sequence(44137);
    const c=ctx;
    const {atlas,stamps,k:fontScale}=typeset(groups,k);
    canvas.width=Math.ceil(W*k);canvas.height=Math.ceil(H*k);
    c.setTransform(k,0,0,k,0,0);
    const midX=W*.5, midY=(view+head)*.5;
    const unit=min(W*.465,(view-head)*.485);
    const far=hypot(W,view)*.6;
    const gold='#ffda93',pearl='#fff5df',rose='#ef88a3',ice='#98dce2';
    const lamps=[bloom('#ffb353',true),bloom('#a4daff',true),bloom('#ff7797',true),
      bloom('#f67934'),bloom('#8e346c'),bloom('#364680')];
    const stars=Array.from({length:compact?370:780},(_,i)=>({
      a:random()*tau, r:sqrt(random()), z:random(), phase:random()*tau,
      size:.45+random()**5*1.56, tint:i%9===0?1:i%4===0?2:0
    }));
    const grains=Array.from({length:compact?210:460},(_,i)=>({
      u:random(), a:random()*tau, z:random(),p:random(),family:i%3
    }));
    const runes=Array.from({length:compact?49:92},(_,i)=>({
      char:stamps[i%stamps.length], a:i*2.399963, d:random(), z:random(),
      offset:random(), spin:random()-.5
    }));
    const letters=[];
    for(const group of groups) {
      group.chars.forEach((l,i)=>{
        const order=i/max(1,group.chars.length-1);
        const at=group.start+.58+(1-order)*(l.size>29?2.7:2.1)+random()*.56;
        const phase=random()*tau, speed=random(), side=random()-.5;
        // Tall letters come apart along the strokes. Smaller type stays whole.
        const n=l.size>44 ? 5 : l.size>30 ? 3 : 1;
        for(let j=0;j<n;j++){
          const y=Math.round(j*l.sh/n), h=Math.round((j+1)*l.sh/n)-y;
          letters.push({l,group,y,h,at:at+.14*j,phase,speed,side,order,
            split:j-(n-1)/2, drift:random()-.5, last:group.back-(1-order)*1.6-.22*j});
        }
      });
    }
    const rings=[];
    for(let band=0;band<5;band++) {
      const n=[1,5,9,15,23][band];
      const step=tau/n;
      for(let i=0;i<n;i++){
        rings.push({lo:band/5,hi:(band+1)/5,angle:step*i+band*.71,
          step, spin:random()-.5, drift:random(), start:5.6+(4-band)*.69+random()*2.1,
          end:40.77+band*.4-random()*.65});
      }
    }
    const solar=c.createRadialGradient(-.34*sun.r,-.38*sun.r,0,-.34*sun.r,-.38*sun.r,1.91*sun.r);
    for(const [at,col] of [[0,'#f4e2b4'],[.07,'#f4e2b4'],[.2,'#d5ad6a'],[.48,'#98653e'],[.69,'#4d3227'],[.8,'#30181c']]) solar.addColorStop(at,col);
    const iris=engrave(compact);
    let t=0,x,y,R,heat,burst,fall,skyAlpha,hold=host.hasAttribute('data-sol-rest');
    const dot=(x,y,size)=>c.fillRect(x-size/2,y-size/2,size,size);
    function glow(i,x,y,r,a) {
      if(a<.003 || r<.1)return;
      c.globalAlpha=clamp(a);
      c.drawImage(lamps[i],x-r,y-r,r*2,r*2);
    }
    function line(color,a,width=1) {
      c.strokeStyle=color;c.globalAlpha=clamp(a);c.lineWidth=width;c.stroke();
    }
    function arc(r,a,b,color,opacity,width=1,dy=0) {
      if(r<.4||opacity<.004)return;
      c.beginPath();c.arc(0,dy,r,a,b);line(color,opacity,width);
    }
    function print(l,x,y,angle,scale,alpha,top=0,height=l.sh) {
      if(alpha<.012 || scale<.025 || x< -130 || x>W+130 || y< -120 || y>H+120)return;
      const w=l.sw/fontScale,h=height/fontScale;
      c.save();
      c.translate(x,y); c.rotate(angle);
      c.globalAlpha=clamp(alpha);
      c.drawImage(atlas,l.u,l.v+top,l.sw,height,-w*scale/2,-h*scale/2,w*scale,h*scale);
      c.restore();
    }
    function cloud(cx,cy,size,angle,opacity) {
      if(!silk.naturalWidth || opacity<.003)return;
      c.save();
      c.translate(cx,cy);c.rotate(angle);c.globalAlpha=clamp(opacity);
      c.drawImage(silk,-size,-size,size*2,size*2);
      c.restore();
    }

    function space() {
      const dusk=gate(t,.1,11,36.5,43.94);
      c.globalCompositeOperation='source-over';
      c.fillStyle='#06040e';c.globalAlpha=.94*gate(t,4.3,11,36.5,42.87);
      c.fillRect(0,0,W,H);
      c.globalCompositeOperation='lighter';
      const size=max(W*.65,view*.76);
      glow(4,x-.42*R,y-.17*R,size*.8,.35*dusk);
      glow(5,x+.44*R,y+.24*R,size*.8,.33*dusk);
      glow(3,x,y,R*1.9,.26*gate(t,0,2,5,12));
      const spin=.38-t*.054-heat*.47-burst*.9;
      const scale=1+burst*.49-fall*.49;
      const night=gate(t,13,20.4,25.3,31.4);
      cloud(x,y,size*1.15*scale,spin,(.83-.30*night)*gate(t,0,13,35.1,42.8));
      cloud(x,y,R*(1.65+heat*.32),spin*1.5+1.3,(.47-.27*night)*gate(t,5,18,29,37.2));
      if(dusk<.002)return;
      // Independent depth shells. A star crosses the lens only once.
      for(const star of stars){
        const dist=star.r*far*(1+star.z*.75*burst);
        const a=star.a-.015*t*star.z-heat*.34*(1-star.r);
        const sx=midX+dist*cos(a)+(x-midX)*star.z*.42;
        const sy=midY+dist*sin(a)+(y-midY)*star.z*.51;
        if(sx<-12||sx>W+12||sy<-12||sy>H+12)continue;
        const f=(.66+.28*sin(t*(.43+star.z)+star.phase))*dusk;
        if(star.size>1.85)glow(star.tint,sx,sy,star.size*6.7,f);
        c.globalAlpha=clamp(f*(.4+star.z*.57));c.fillStyle=star.tint===0?pearl:star.tint===1?ice:rose;
        dot(sx,sy,star.size);
      }
    }

    function words() {
      c.globalCompositeOperation='source-over';
      for(const group of groups){
        group.fade=gate(t,group.start,group.start+.58,group.back,group.back+.58);
        opacity(group.node,1-group.fade);
      }
      for (const p of letters) {
        if(p.group.fade<.01)continue;
        const {l,phase,speed,split,drift}=p;
        const away=rise(p.at,p.at+6.2+2*speed,t);
        const home=rise(p.last-3.35,p.last,t);
        const u=away*(1-home);
        const alpha=p.group.fade*(1-rise(p.at+5.3+speed*2,p.at+9.3+speed*2,t)) +
          p.group.fade*rise(p.last-3.65,p.last-1.55,t);
        if(alpha<.008)continue;
        const offset=(p.y+p.h*.5-l.sh*.5)/fontScale;
        const px=l.x-sin(l.angle)*offset, py=l.y+cos(l.angle)*offset;
        const origin=atan2(py-y,px-x);
        const d=hypot(px-x,py-y);
        const orbit=R*(.26+.93*speed+.13*cos(t*.72+phase)+.24*drift);
        const r=mix(d,orbit,u)+sin(PI*u)*p.side*.47*R;
        const a=origin-u*(.96+speed*1.5+.16*min(10,t-p.at)*(1-home)+drift*.35)+
          sin(PI*u)*(.15*split+.38*p.side);
        const sx=x+cos(a)*r, sy=y+sin(a)*r*(1-.28*u);
        const spin=l.angle-u*(.74+sin(t*.69+phase)+drift*3.3)-sin(PI*u)*.4*split;
        const scale=mix(1,min(1.1,(9+speed*12)/l.size),u);
        print(l,sx,sy,spin,scale,alpha,p.y,p.h);
        if(split===0 && u>.025) {
          const light=alpha*sin(PI*u);
          glow(p.order>.6?1:0,sx,sy,min(25,l.size*.36),light*.45);
        }
      }
      const travel=gate(t,6.65,16,38.2,42.1);
      const ga=gate(t,6.1,6.68,42.2,42.78)*gate(t,0,.05,14,17)+gate(t,38.1,39.8,42.2,42.78);
      if(ga>.01 && earth.naturalWidth) {
        const a=atan2(globe.y-y,globe.x-x)-travel*3.6;
        const r=mix(hypot(globe.x-x,globe.y-y),R*.69,travel);
        const s=globe.r*(1-.66*travel);
        const px=x+r*cos(a),py=y+r*sin(a);
        c.globalAlpha=ga;
        c.drawImage(earth,px-s,py-s,s*2,s*2);
        glow(1,px,py,2*s,ga*.27);
      }
    }

    // The old CSS sun is replaced in register with its radial gradient,
    // then separates into five independently precessing shells.
    function yolk() {
      const a=gate(t,4.3,5.85,42.25,43.75);
      if(a<.005 || (t>17.6 && t<36.3))return;
      c.globalCompositeOperation='source-over';
      const r=sun.r;
      for(const p of rings){
        const u=gate(t,p.start,p.start+7.2,p.end-4.15,p.end);
        const alpha=a*(1-rise(.43,1,u));
        if(alpha<.005)continue;
        const drift=p.angle+p.step*.5-1.88*u+p.spin*u;
        const dist=u*(R*(.61+.7*p.drift)+r*.31);
        const lo=p.lo*r,hi=p.hi*r+.35;
        const gap=.031*u;
        c.save();
        c.translate(x+dist*cos(drift),y+dist*sin(drift));
        c.rotate(u*(p.spin*2.8-2));
        c.scale(1-u*.33,1-u*.51);
        c.beginPath();
        c.arc(0,0,hi,p.angle+gap,p.angle+p.step-gap);
        if(lo)c.arc(0,0,lo,p.angle+p.step-gap,p.angle+gap,true);
        c.closePath();
        c.globalAlpha=alpha;c.fillStyle=solar;c.fill();
        if(u>.0001)line(gold,min(1,9*u)*.82*alpha,.84);
        c.restore();
      }
      const spark=a*(1-rise(5.6,7.7,t)+rise(40.55,42.05,t));
      glow(0,x-r*.31,y-r*.42,r*.22,spark);
    }

    // Small clocks repeat on the rim of their parents at successively
    // smaller scales. Their ordering drifts apart before the last expansion.
    function epicycles(cx,cy,r,a,level,amount) {
      if(r<2 || amount<.025)return;
      const n=level===2?7:4;
      c.save();c.translate(cx,cy);
      arc(r,a,a+tau*.89,level===1?ice:gold,.49*amount,.83);
      arc(.84*r,a+1.5,a+4.64,rose,.68*amount,1.05);
      c.beginPath();c.arc(0,0,r*.13,0,tau);
      c.fillStyle=level===1?pearl:gold;c.globalAlpha=amount*.79;c.fill();
      if(level) {
        for(let i=0;i<n;i++) {
          const b=i*tau/n+a;
          const v=level*.27+t*(.035+.01*i);
          const radius=r*(1+.62*burst*sin(b+t*.4));
          epicycles(radius*cos(b),radius*sin(b),r*.26,b-v,level-1,amount*(1-.46*burst));
        }
      }
      c.restore();
    }
    function orbits() {
      const strength=gate(t,0,1.8,34.8,39.7);
      if(strength<.003)return;
      const a=rise(0,5.9,t),open=gate(t,7,17,29,37);
      c.save();c.translate(x,y);
      c.globalCompositeOperation='lighter';
      for (let j=0;j<3;j++) {
        const q=.26*sin(t*.29+j*3.2);
        const theta=.52*j-.68+q-.23*heat-.95*burst;
        const span=R*(1.72+j*.26+q*.21+burst*(.41+j*.29));
        const h=span*(.15+.024*j+.063*sin(j+t*.24));
        const f=.48*t*(j===1?-1:1)/(j+.85)+j*2;
        c.save();c.rotate(theta);
        c.beginPath();c.ellipse(0,0,span,h,0,f-tau*min(1,a+.06),f);
        line([gold,rose,ice][j],(.46-.19*open)*strength,.78);
        c.beginPath(); c.ellipse(0,0,span,h,0,f-.24,f);
        line([pearl,gold,ice][j],.71*strength,1.25);
        glow(j%3,span*cos(f),h*sin(f),12+7*sin(t+j),strength);
        c.restore();
      }
      const orbit=R*(1.22+.25*open+.4*burst);
      const phase=.12*t-.85;
      for(let j=0;j<3;j++){
        const radius=orbit*(.88+j*.068);
        const start=phase*(j===1?1:-1)+j*2.27;
        const length=tau*(.65-.08*j)*a*(1-.79*burst);
        arc(radius,start,start+length,j===1?pearl:gold,strength*(j===1 ? .47:.3),j===2?1.3:.77);
        glow(j%2,radius*cos(start+length),radius*sin(start+length),11,strength*.74);
      }
      c.beginPath();
      const count=compact?108:180;
      for(let i=0;i<count;i++) {
        if(i/count>a)break;
        const theta=phase+tau*i/count+burst*.21*sin(i*12.6+t*.22);
        const r=orbit*(.955+.51*burst*cos(i*74.35+t*.65));
        const d=r+R*(i%9===0 ? .059:.018);
        c.moveTo(cos(theta)*r,sin(theta)*r);c.lineTo(cos(theta)*d,sin(theta)*d);
      }
      line(gold,.58*strength,.88);
      const nest=gate(t,5.6,14.7,30,36.8);
      if(nest>.002) {
        for(let i=0;i<8;i++){
          const b=tau*i/8-.084*t+.5+burst*sin(44*i+t*.14);
          const rad=orbit*(.99+burst*(.33+.48*sin(i*2.36)));
          const r=(i%2===0 ? .115:.052)*R*(1+.35*sin(t*.39+i)+.56*heat);
          epicycles(rad*cos(b),rad*sin(b),r,b+t*.26,compact?1:2,nest);
        }
      }
      c.restore();
    }

    function eye() {
      const born=gate(t,8.7,14.4,30.4,34.85);
      if(born<.002)return;
      const gaze=gate(t,14.1,21.4,26.3,32.5);
      const radius=R*(.30+.16*born+.33*gaze)*(1-.8*rise(27.8,34.5,t));
      c.save(); c.translate(x,y);
      c.globalCompositeOperation='lighter';
      glow(3,0,0,radius*1.9,.46*born);
      // Open an almond of fine, braided orbital paths around the observer.
      if(gaze>.001){
        const wing=min(W*.456,R*1.97)*(.67+.33*gaze);
        const H=radius*(.63+.54*gaze);
        const slope=.15*sin(t*.36);
        for(let side of [-1,1]) {
          for(let i=0;i<24;i++){
            const f=i/23,xi=wing*(.9+.1*cos(f*4+t*.2));
            const dy=H*(.91+.18*cos(5*f+t*.55));
            c.beginPath();
            c.moveTo(-xi,xi*slope*(1-f));
            c.bezierCurveTo(-xi*(.26+.29*f),side*dy*(1.14+.16*f),
              xi*(.18+.26*f),side*dy*(1.41-.22*f),xi,-xi*slope*(1-f));
            line(i%4===1?rose:gold,gaze*(i===0 ? .78:.152+.087*cos(7*f)),i===0?1.24:.76);
          }
          glow(side===1?1:0,side*wing*.96,-side*slope*wing*.7,R*.124,.88*gaze);
        }
      }
      // Eclipses nest inside the iris. A crescent of light rolls around the rim.
      c.rotate(.115*t);
      const ir=radius*1.36;
      c.globalCompositeOperation='source-over';
      c.fillStyle='#190d22';c.globalAlpha=gaze*.57;
      c.beginPath();c.arc(0,0,radius*.953,0,tau);c.fill();
      c.globalCompositeOperation='lighter';
      c.globalAlpha=born;
      c.drawImage(iris,-ir,-ir,2*ir,2*ir);
      arc(radius*.956,0,tau,pearl,born*.39,.86);
      arc(radius,1.4,5.38,gold,.84*born,1.12);
      arc(radius*1.045,-2.12,1.58,ice,.7*born,.86);
      const coreR=radius*(.54-.155*gaze+.065*cos(t*1.14));
      const tilt=t*.47;
      c.rotate(-tilt);
      c.globalCompositeOperation='source-over';
      c.globalAlpha=.97*born;c.fillStyle='#080613';c.beginPath();c.arc(0,0,coreR,0,tau);c.fill();
      c.globalCompositeOperation='lighter';
      for(let i=0;i<6;i++)arc(coreR*(1+i*.026),-.94+i*.29,4+i*.157,i%3?gold:rose,born*(.85-i*.14),i===0?1.8:.8);
      glow(0,coreR*cos(-.87),coreR*sin(-.87),R*.21,born);
      const self=gate(t,16.3,21.8,24.5,28.3);
      if(self>.001 && earth.naturalWidth) {
        c.save();
        const d=coreR*.49*self;
        c.rotate(tilt-.115*t);
        glow(1,0,0,coreR*1.12,self*.63);
        c.globalAlpha=self;
        c.drawImage(earth,-d,-d,d*2,d*2);
        c.rotate(-.4);
        c.beginPath();c.ellipse(0,0,d*1.57,d*.41,0,0,PI);
        line(gold,self*.9,1);
        c.restore();
      }
      glow(1,0,0,R*.095,born*(1-self));
      arc(coreR*(.34+.4*self),0,tau,ice,born*.63,.86);
      c.restore();
    }

    // A spiral of dust becomes increasingly ballistic. Nearer grains stretch
    // into trails while the distant points preserve the scale of the sky.
    function scatter() {
      const density=gate(t,1.3,17,36.5,42.3);
      if(density<.004)return;
      c.globalCompositeOperation='lighter';
      for(const grain of grains) {
        const {u,a,z,p,family}=grain;
        if(u>density)continue;
        const spread=rise(2+p*13,10+p*16,t);
        const drift=t*.115*(1.23-z*.55);
        const b=(a-drift)*.31+family*tau/3+.47*sin(4.4*u+t*.4);
        const theta=a*(1-spread)+b*spread-2.85*u+burst*(p-.5)*4;
        const radius=R*(mix(.55+u*.84,.61+u*1.63,spread)+.26*cos(a+drift)+
          burst*(z*3.06-.66)+.22*heat*sin(31*p+t*.7));
        const d=1/(1-.47*z*burst);
        const dx=cos(theta),dy=sin(theta);
        const px=x+radius*d*dx,py=y+radius*d*dy*(1-.15*spread);
        if(px<-8||px>W+8||py<-8||py>H+8)continue;
        const alpha=clamp((density-u)*12)*(.47+.29*cos(a+t*2.1)+.22*p);
        const size=(.4+1.42*z*z)*d;
        const col=family===0?gold:family===1?rose:ice;
        if(z>.88)glow(family===1?2:family===2?1:0,px,py,5*size,.82*alpha);
        const tail=(.55+heat)*size*5*(.6+.52*sin(p*44+t*.35));
        c.beginPath();c.moveTo(px,py);
        c.lineTo(px-tail*mix(dy,dx,burst),py+tail*mix(dx,-dy,burst));
        line(col,.48*alpha,.6*size);
        c.fillStyle=pearl;c.globalAlpha=clamp(alpha);
        dot(px,py,size);
      }
    }
    // The same iris recurs on a pair of spirals. Each new generation
    // leaves the previous one more slowly, at half its apparent diameter.
    function echoes(){
      if(t<=24 || t>=38.2)return;
      c.save();
      c.globalCompositeOperation='lighter';
      for(let i=0;i<(compact?10:18);i++){
        const age=t-24-i*.32;
        const energy=gate(age,0,2.7,6.2,8.56);
        if(energy<.007)continue;
        const phase=i*2.4-t*.22-.64*age;
        const d=R*(.5+age*.22+.043*age*age);
        const r=R*(.205+.11*sin(i*.9+1.7))*(1-.55*burst)*energy;
        c.save();
        c.translate(x+cos(phase)*d,y+sin(phase)*d*.67);
        c.rotate(phase);
        c.globalAlpha=energy*.78;c.drawImage(iris,-r,-r,r*2,r*2);
        arc(r*.92,.3,4.8,ice,.64*energy,.89);
        c.globalCompositeOperation='source-over';
        c.beginPath();c.arc(0,0,r*.39,0,tau);
        c.fillStyle='#090419';c.globalAlpha=.86*energy;c.fill();
        c.globalCompositeOperation='lighter';
        arc(r*.39,.8,6,gold,energy,.88);
        glow(0,0,0,r*.19,energy);
        if(!compact)epicycles(1.12*r,0,r*.24,age,1,energy);
        c.restore();
      }
      c.restore();
    }
    function language() {
      const active=gate(t,3.5,15.4,35,40.7);
      if(active<.001)return;
      c.globalCompositeOperation='lighter';
      for(const p of runes) {
        const {d,a,z,char,offset,spin}=p;
        const free=rise(17+d*10,34.2+d*3,t);
        const start=rise(3.5+offset*10,6.8+offset*10,t);
        const bank=d<.63?1:-1;
        const angle=a-.105*bank*t+(1-start)*1.7+free*(t*.23*spin+1.4*cos(a));
        const distance=R*(mix(.64+start*.32,bank===1?1.19:1.69,start)+
          free*(.55+cos(a+t*.23))+(1.82*z-.72)*burst);
        const fx=cos(angle)*distance,fy=sin(angle)*distance;
        const px=x+fx,py=y+fy;
        const near=1+z*z*free*1.36;
        const size=(compact ? .52:.7)*(.61+.42*z)*near;
        const alpha=active*start*(.62+.28*cos(a+t*.64));
        if(z>.76)glow(d<.5?0:1,px,py,21*size,alpha*.43);
        print(char,px,py,angle+PI/2+spin*free*t*.63,size,alpha);
      }
      // A single trace of the original wordmark remains after the break.
      const point=gate(t,31.7,36.3,37.4,40);
      if(point>.001) {
        glow(3,x,y,unit*.65,.3*point);
        glow(0,x,y,unit*.29,point);
        c.save();c.translate(x,y);c.scale(6.3,.32);
        glow(0,0,0,unit*.12,.86*point);
        c.restore();
      }
    }

    const foreground=[document.querySelector('.cat-walk-layer'),document.querySelector('.golden-butterflies')];
    return time=>{
      t=time;
      const centre=gate(t,4.5,17,37.0,42.75);
      heat=rise(4,26,t);burst=rise(25,37.5,t);fall=rise(36,43,t);
      x=mix(sun.x,midX,centre);y=mix(sun.y,midY,centre);
      R=mix(sun.r,unit*(.745+.036*sin(t*.57)),centre)*(1-.34*gate(t,32.6,37.1,37.2,40.8));
      skyAlpha=gate(t,4.55,8.21,40.2,43.75);
      opacity(host,1-skyAlpha);
      const dim=gate(t,2.6,9.4,39.2,43.75);
      for(const node of foreground)opacity(node,1-dim);
      const rest=skyAlpha>=.999;
      if(rest!==hold){
        hold=rest;
        restSky(rest);
      }
      c.clearRect(0,0,W,H);
      space();
      scatter();
      orbits();
      yolk();
      words();
      echoes();
      eye();
      language();
    };
  }

  function restSky(value) {
    if(host.hasAttribute('data-sol-rest')===value)return;
    host.toggleAttribute('data-sol-rest',value);
    host.dispatchEvent(new Event('sol-visibility'));
  }

  let frame=0,deadline=0,begin=0,last=0,interval,draw,below=false,resize=false,position=false;
  let observer;
  function button(active) {
    const label=active?'演出を停止してトップに戻る':'44秒の演出を再演';
    control.title=label;
    control.setAttribute('aria-label',label);
    control.hidden=false;
  }
  function placeControl() {
    const slotBox=slot.getBoundingClientRect();
    const outside=slotBox.bottom>innerHeight-12 || slotBox.top<header.offsetHeight+4;
    control.classList.toggle('at-edge',outside && !below);
    position=false;
  }
  function finish() {
    if(!deadline)return;
    clearTimeout(deadline);deadline=0;
    cancelAnimationFrame(frame);frame=0;
    draw=null;observer?.disconnect();
    canvas.hidden=true;
    canvas.width=canvas.height=1;
    for(const part of parts)part.node.style.removeProperty('opacity');
    host.style.removeProperty('opacity');
    for(const el of document.querySelectorAll('.cat-walk-layer,.golden-butterflies'))el.style.removeProperty('opacity');
    control.classList.remove('at-edge');
    root.classList.remove('dissolving');
    ring.style.removeProperty('stroke-dashoffset');
    restSky(false);
    button(false);
  }
  function schedule() {
    if(deadline && !frame && !document.hidden && !below)frame=requestAnimationFrame(tick);
  }
  function tick() {
    frame=0;
    if(!deadline)return;
    const now=performance.now(), time=(now-begin)/1000;
    if(time>=duration)return finish();
    if(below || document.hidden)return;
    try {
      if(position)placeControl();
      if(resize) {
        const layout=measure();
        if(layout.width<64 || layout.height<64 || !layout.sun.r)return finish();
        draw=scene(layout);
        interval=layout.compact?1000/24:1000/30;
        resize=false;last=-Infinity;
      }
      if(now-last>=interval-1.6) {
        draw(time);
        ring.style.strokeDashoffset=String(time/duration);
        last=now;
        // Back off on devices that cannot sustain the nominal cadence.
        if(performance.now()-now>interval*.76)interval=min(1000/16,interval+4);
      }
    } catch(error) {
      finish();
      console.warn('SOL',error);
      return;
    }
    schedule();
  }
  function start() {
    if(deadline)finish();
    if(!silk.src)silk.src=new URL('dust.webp',base);
    if(!earth.src)earth.src=new URL('terra.webp',base);
    below=false;
    resize=position=true;
    begin=performance.now();
    deadline=setTimeout(finish,duration*1000);
    button(true);
    root.classList.add('dissolving');
    canvas.hidden=false;
    observer?.observe(root);
    schedule();
  }
  if('IntersectionObserver' in window) {
    observer=new IntersectionObserver(([entry])=>{
      if(!deadline)return;
      below=!entry.isIntersecting;
      placeControl();
      schedule();
    });
  }
  function reflow(){if(deadline)resize=position=true;}
  window.addEventListener('resize',reflow,{passive:true});
  document.fonts?.ready.then(reflow);
  if('ResizeObserver' in window){
    const watcher=new ResizeObserver(reflow);
    watcher.observe(root);
    watcher.observe(core);
  }
  window.addEventListener('scroll',()=>{if(deadline)position=true;},{passive:true});
  window.addEventListener('pagehide',finish);
  document.addEventListener('visibilitychange',()=>{
    if(!deadline)return;
    if(document.hidden) {
      cancelAnimationFrame(frame);frame=0;
    } else if(performance.now()-begin>=duration*1000)finish();
    else schedule();
  });
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape' && !event.defaultPrevented)finish();
  });
  control.addEventListener('click',()=>deadline?finish():start());
  document.getElementById('entropy-replay')?.addEventListener('click',event=>{
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    start();
    control.focus({preventScroll:true});
  });
  reduced.addEventListener?.('change',finish);
  contrast.addEventListener?.('change',finish);
  if(!reduced.matches && !contrast.matches)start();
  else button(false);
})();
