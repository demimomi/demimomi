// 花鳥風月  •  Forty-four seconds on a single sheet of paper.
(() => {
  'use strict';
  const top = document.getElementById('top');
  const control = document.getElementById('kacho-toggle');
  const stage = document.getElementById('kacho-stage');
  const backdrop = document.getElementById('kacho-painting');
  const canvas = document.getElementById('kacho-ink');
  const garden = document.getElementById('heroSystem');
  const frame = garden.querySelector('.art-frame');
  const ctx = canvas.getContext('2d');
  if (!ctx || !document.createRange) return;
  const duration = 44;
  const base = document.currentScript.src;
  const ring = control.querySelector('.time');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const forced = matchMedia('(forced-colors: active)');
  const actions = top.querySelector('.hero-actions');
  const cats = document.querySelector('.fsc-cat');
  const parts = [
    ['.hero-lead',1.5,41.65], ['.eyebrow',2.2,41.25],
    ['#hero-title',3.6,40.7], ['.earth-wordmark',5.25,40.0]
  ].map(([selector,start,end])=>({node:top.querySelector(selector),start,end}));
  const {PI,sin,cos,sqrt,min,max,abs,pow,floor,ceil,exp} = Math;
  const tau=2*PI;
  const lerp=(x,y,k)=>x+(y-x)*k;
  const unit=x=>min(1,max(0,x));
  const smooth=(a,b,t)=>{
    const u=unit((t-a)/(b-a));
    return u*u*(3-2*u);
  };
  const span=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
  const random=(seed=137)=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const paper=(w,h)=>{
    const sheet=document.createElement('canvas');
    sheet.width=max(1,ceil(w));sheet.height=max(1,ceil(h));
    return sheet;
  };
  function fade(el,n){
    const value=String(Math.round(unit(n)*1000)/1000);
    if(el.style.opacity!==value)el.style.opacity=value;
  }
  function exposure(rest) {
    if (garden.hasAttribute('data-kacho-still')===rest) return;
    garden.toggleAttribute('data-kacho-still',rest);
    garden.dispatchEvent(new Event('kacho:exposure'));
  }
  function layout() {
    const box=stage.getBoundingClientRect();
    const W=box.width,H=box.height;
    const portrait=W/H<1;
    const light=W<=660 || (navigator.hardwareConcurrency || 6)<5;
    const k=min(window.devicePixelRatio||1,1.8,sqrt((light?810000:1280000)/(W*H)));
    const rect=r=>({x:r.left-box.left,y:r.top-box.top,w:r.width,h:r.height});
    const arch=rect(frame.getBoundingClientRect());
    const range=document.createRange();
    const type=parts.map(part=>{
      const chars=[], walk=document.createTreeWalker(part.node,NodeFilter.SHOW_TEXT);
      while(walk.nextNode()) {
        const text=walk.currentNode,style=getComputedStyle(text.parentElement);
        const font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');
        let start=0;
        for (const char of text.data) {
          const before=start;
          start+=char.length;
          if (!char.trim())continue;
          range.setStart(text,before);range.setEnd(text,start);
          const r=rect(range.getBoundingClientRect());
          if(r.w<.2)continue;
          chars.push({font,color:style.color,letter:style.textTransform==='uppercase'?char.toUpperCase():char,
            x:r.x+r.w/2,y:r.y+r.h/2,size:parseFloat(style.fontSize)});
        }
      }
      return {...part,chars};
    });
    return {W,H,k,portrait,light,arch,type};
  }
  // Capture the live garden in its arched window while its WebGL drawing
  // buffer is still available. The existing print is the non-WebGL exposure.
  function capture(arch,k) {
    const {w,h}=arch;
    const tile=paper(w*k,h*k),g=tile.getContext('2d');
    const live=frame.classList.contains('garden-ready') && frame.querySelector('.fsc-garden');
    const print=frame.querySelector('.garden-print');
    const r=w*.49,v=h*.41;
    g.scale(k,k);
    g.beginPath();g.moveTo(0,h);g.lineTo(0,v);
    g.ellipse(r,v,r,v,0,PI,1.5*PI);
    g.ellipse(w-r,v,r,v,0,1.5*PI,tau);
    g.lineTo(w,h);g.closePath();g.clip();
    if(live && live.width){
      g.drawImage(live,0,0,w,h);
    } else if(print.naturalWidth) {
      const edge=max(w,h);
      g.drawImage(print,(w-edge)/2,(h-edge)/2,edge,edge);
    } else return null;
    return tile;
  }
  // Water advances through the fibres in several sizes of irregular pools.
  // Only this small opacity field changes. No full-size pixel readbacks.
  function fibres(w,h,portraiture) {
    const rng=random(portraiture?369:137);
    const field=new Float32Array(w*h);
    const salt=new Float32Array(w*h);
    for(let scale=36;scale>=2;scale*=.5) {
      const stride=ceil(w/scale)+2;
      const lattice=Float32Array.from({length:stride*(ceil(h/scale)+2)},()=>rng()-.5);
      for(let v=0,i=0;v<h;v++){
        const b=floor(v/scale),dy=smooth(0,1,v/scale-b);
        for(let u=0;u<w;u++,i++){
          const a=floor(u/scale),dx=smooth(0,1,u/scale-a);
          const j=b*stride+a;
          salt[i]+=sqrt(scale/36)*lerp(lerp(lattice[j],lattice[j+1],dx),
            lerp(lattice[j+stride],lattice[j+stride+1],dx),dy);
        }
      }
    }
    for(let v=0,i=0;v<h;v++)for(let u=0;u<w;u++,i++){
      const x=u/w,y=v/h;
      const halo=exp(-((x-.5)**2*31+(y-.32)**2*15));
      const heart=exp(-((x-.5)**2*47+(y-.57)**2*6));
      field[i]=portraiture
        ? .15+.29*halo+.34*heart+.27*y-.52*abs(x-.5)+salt[i]*.34
        : .19+.45*(1-x)+.19*(1-y)+salt[i]*.32;
    }
    return field;
  }
  function wash(source,rect,k,portraiture) {
    if(!source)return ()=>{};
    const {x,y,w,h}=rect;
    const cols=max(16,min(205,ceil(w*.41))),rows=max(16,min(220,ceil(h*.45)));
    const mask=paper(cols,rows),m=mask.getContext('2d');
    const pixels=m.createImageData(cols,rows);
    const field=fibres(cols,rows,portraiture);
    const temp=paper(w*k,h*k),g=temp.getContext('2d');
    return (progress,alpha,returning)=>{
      if(alpha<.002 || progress>=1)return;
      const cut=lerp(-.47,1.22,progress);
      for(let i=0;i<field.length;i++){
        const y=floor(i/cols)/rows;
        const value=returning&&portraiture?field[i]*.55+.53*y:field[i];
        const u=unit((value-cut)*5.9);
        pixels.data[i*4+3]=255*u*u*(3-2*u);
      }
      m.putImageData(pixels,0,0);
      g.globalCompositeOperation='source-over';
      g.clearRect(0,0,temp.width,temp.height);
      g.drawImage(source,0,0);
      g.globalCompositeOperation='destination-in';
      g.drawImage(mask,0,0,temp.width,temp.height);
      ctx.globalAlpha=unit(alpha);
      ctx.drawImage(temp,x,y,w,h);
    };
  }

  function handwriting(group,k) {
    if(!group.chars.length)return ()=>{};
    const ox=floor(min(...group.chars.map(p=>p.x-p.size*.86)));
    const oy=floor(min(...group.chars.map(p=>p.y-p.size*.86)));
    const w=ceil(max(...group.chars.map(p=>p.x+p.size*.86))-ox);
    const h=ceil(max(...group.chars.map(p=>p.y+p.size*.86))-oy);
    const layer=paper(w*k,h*k),g=layer.getContext('2d');
    g.scale(k,k);
    g.textAlign='center';
    for(const p of group.chars) {
      g.font=p.font;g.fillStyle=p.color;
      const met=g.measureText(p.letter);
      const baseline=(met.fontBoundingBoxAscent-met.fontBoundingBoxDescent)/2;
      g.fillText(p.letter,p.x-ox,p.y-oy+(Number.isFinite(baseline)?baseline:p.size*.35));
    }
    const draw=wash(layer,{x:ox,y:oy,w,h},k,false);
    return t=>{
      const {start,end,node}=group;
      const a=span(t,start,start+.78,end,end+.95);
      fade(node,1-a);
      if(a>.002)draw(span(t,start+.2,start+7.35,end-6,end+.2),a,false);
    };
  }

  // Bristle traces taper independently, leaving the break of the circle
  // and the dry fringe of a single ink stroke. The cached print is uncovered
  // by angle, never rotated like a progress indicator.
  function brushSeal() {
    const tile=paper(680,680),g=tile.getContext('2d'),rng=random(790);
    g.translate(340,340);
    const a0=-1.16, edge=tau-.155;
    function point(u,b,hair){
      const a=a0+edge*u;
      const width=(.8+.46*sin(5.2*u+.68)+.22*sin(14*u+.39)+.044*sin(51*u+.2))*(1-.94*smooth(.71,1,u));
      const centre=275+7*sin(2*a+.5)+4.2*sin(4*a+.1)+2.3*sin(7*a)+6.5*cos(a+1);
      const r=centre+width*(b*28+sin(22*u+hair)*3.4+sin(42*u+hair)*1.37);
      return [r*cos(a)*.987,r*sin(a)];
    }
    g.lineCap='round';
    for(let j=0;j<155;j++){
      const b=rng()*2-1, seed=rng()*tau;
      const lo=rng()*.012+.015*b*b,hi=1-rng()*.047-b*b*.024;
      g.strokeStyle=['#293e32','#344b43','#455648','#526653','#526256','#836739'][j%6];
      g.lineWidth=.72+rng()*1.63;
      g.globalAlpha=(.106+rng()*.37)*(1-.72*abs(b));
      g.beginPath();
      let on=false;
      for(let i=0;i<=224;i++){
        const u=i/224;
        if(u<lo || u>hi){on=false;continue;}
        if(rng()<.018+.19*smooth(.49,.96,u)+.16*smooth(.63,1,abs(b)) || (u>.72 && b>.45 && sin(u*46+seed*.07)>.18))on=false;
        const [x,y]=point(u,b,seed);
        if(!on)g.moveTo(x,y);else g.lineTo(x+rng()-.5,y+rng()-.5);
        on=true;
      }
      g.stroke();
    }
    for(let j=0;j<2170;j++){
      const u=rng(),b=(rng()*2-1)*(1+1.65*rng()**4);
      const [x,y]=point(u,b,u);
      g.fillStyle=j%5?'#354834':'#bc8a37';
      g.globalAlpha=.13+.5*rng();g.fillRect(x,y,.4+1.8*rng(),.6+1.2*rng());
    }
    for(let j=0;j<5;j++){
      g.strokeStyle='#a57a34';g.globalAlpha=.62;g.lineWidth=.78;
      g.beginPath();g.arc(0,0,246+j*11,a0+.26+j*1.22,a0+.61+j*1.22+rng()*1.93);g.stroke();
    }
    return tile;
  }

  function lunarDisc() {
    const tile=paper(480,480),g=tile.getContext('2d'),rng=random(44);
    g.translate(240,240);
    const halo=g.createRadialGradient(0,0,101,0,0,239);
    halo.addColorStop(0,'#fff3cbca');halo.addColorStop(.41,'#fffbe675');halo.addColorStop(1,'#fff7de00');
    g.fillStyle=halo;g.fillRect(-240,-240,480,480);
    const moon=g.createLinearGradient(-48,-140,51,135);
    moon.addColorStop(0,'#fffbea');moon.addColorStop(.6,'#fffdf2');moon.addColorStop(1,'#f1d992');
    g.fillStyle=moon;g.strokeStyle='#b68a46';g.lineWidth=1.4;
    g.beginPath();g.arc(0,0,142,0,tau);g.fill();g.stroke();g.clip();
    for(let i=0;i<2600;i++) {
      const a=rng()*tau,r=142*sqrt(rng());
      g.fillStyle=i%7?'#ddbf77':'#ac7a38';
      g.globalAlpha=.05+.54*pow(r/142,9);
      g.fillRect(r*cos(a),r*sin(a),1+rng()*2,.7+1.6*rng());
    }
    return tile;
  }

  // Red-crowned cranes. Shoulder, wrist and the splayed flight feathers
  // turn in succession. The legs trail the pelvis even in a glide.
  function crane(c,x,y,scale,phase,lift,tilt,alpha) {
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(scale,scale);
    c.globalAlpha=alpha;
    c.lineWidth=1;c.lineJoin='round';c.lineCap='round';
    const stroke=(color,width=1)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke();};
    const fill=(color,outline='#4c463ad9',w=.64)=>{
      c.fillStyle=color;c.fill();if(outline)stroke(outline,w);
    };
    const oval=(x,y,w,h,angle,color)=>{
      c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);fill(color,null);
    };
    for(let side of [-1,1]){
      const j=side*1.75+sin(phase-.3)*.7;
      c.beginPath();c.moveTo(22,6+j);c.lineTo(78,7+j);
      c.lineTo(112,9+j*1.6);c.lineTo(127,9+j*2);
      c.moveTo(112,9+j*1.6);c.lineTo(122,12+j*2);
      stroke('#373835',1.52);
      oval(76,7+j,2.4,1.25,.13,'#383c34');
    }
    function wing(side) {
      // Forward sweep of the raised wing and a delayed wrist on the downstroke.
      const A=.23+lift*(1.02*sin(phase)-.11);
      const B=.29+lift*1.13*sin(phase-.63);
      const sweep=lift*(.55+.45*cos(phase));
      const ax=-16, ay=side*5;
      const bx=-26-side*12+16*sweep;
      const by=ay-56*sin(A)+side*12*cos(A);
      const dx=bx+13+29*sweep-side*16;
      const dy=by-50*sin(B)+side*11*cos(B);
      const tx=dx+20+14*sweep,ty=dy-21*sin(B-.24)+side*3;
      const feather=(a,b,p)=>lerp(a,b,p);
      const gradient=c.createLinearGradient(bx,by,15,ay+6);
      gradient.addColorStop(0,side<0?'#e7dbbb':'#fffbec');
      gradient.addColorStop(1,side<0?'#9e9e88':'#ddd3b7');
      c.beginPath();
      c.moveTo(ax,ay);c.lineTo(bx,by);c.lineTo(dx,dy);
      c.lineTo(tx-3,ty);c.lineTo(dx+28,dy*.81);
      c.lineTo(45,ay);c.closePath();fill(gradient,null);
      for(let i=0;i<16;i++){
        const u=i/15, inner=u<.52;
        const p=inner?u/.52:(u-.52)/.48;
        const baseX=inner?feather(ax,bx,p):feather(bx,dx,p);
        const baseY=inner?feather(ay,by,p):feather(by,dy,p);
        const tipX=inner?lerp(49,dx+35,p)+9*sin(p*PI):lerp(dx+35,tx,p)+4*sin(p*PI);
        const tipY=inner?lerp(ay+side*2,dy*.81,p):lerp(dy*.81,ty,p);
        const f=4+4*sin(PI*u);
        c.beginPath();c.moveTo(baseX-2,baseY);
        c.quadraticCurveTo((baseX+tipX)*.5-4,(tipY+baseY)*.5+side*f,tipX,tipY);
        c.quadraticCurveTo(tipX+5,tipY-side*f*.72,baseX+5,baseY-side*f);
        c.closePath();
        fill(i<7?(i%2?'#313b38':'#40423a'):gradient,i<7?'#26362f':'#7f7f6966',.57);
      }
      c.beginPath();c.moveTo(-25,ay+2);
      c.quadraticCurveTo(bx-9,by+3,bx,by);
      c.quadraticCurveTo(dx-11,dy*.96,tx,ty);
      c.quadraticCurveTo(dx+9,dy+4,dx+14,dy*.83);
      c.bezierCurveTo(bx+34,by*.81,30,ay*.8,32,ay+4);
      c.quadraticCurveTo(2,ay+11,-25,ay+2);c.closePath();
      fill(gradient,'#535546ad',.86);
      for(let i=1;i<7;i++){
        const f=i/7;
        c.beginPath(); c.moveTo(lerp(-17,bx,f),lerp(ay,by,f));
        c.quadraticCurveTo(lerp(6,bx+12,f),lerp(ay,by,f),lerp(19,dx+6,f),lerp(ay+2,dy*.66,f));
        stroke('#8d81524f',.7);
      }
    }
    wing(-1);
    c.beginPath();c.moveTo(-31,-9);c.quadraticCurveTo(-51,-4,-72,-12);
    c.bezierCurveTo(-92,-19,-107,-19,-113,-17);
    c.lineTo(-111,-9);c.bezierCurveTo(-91,-10,-78,-4,-60,1);
    c.quadraticCurveTo(-44,7,-28,9);c.closePath();fill('#273431');
    c.beginPath();c.moveTo(-110,-17);c.bezierCurveTo(-77,-20,-64,-3,-30,-9);
    stroke('#fcf5e3',2.85);
    c.beginPath();c.moveTo(-114,-18);c.lineTo(-143,-16);c.lineTo(-114,-13);
    c.closePath();fill('#aa9058','#544d38',.83);
    oval(-110,-15,9.4,5.45,-.05,'#28312c');oval(-109,-19.5,6.1,2.55,0,'#a53321');
    oval(-113,-16.5,1.23,1.1,0,'#f9d285');
    oval(-113.2,-16.5,.68,.79,0,'#382d1f');
    const breast=c.createLinearGradient(0,-15,0,12);
    breast.addColorStop(0,'#fffef2');breast.addColorStop(.58,'#fff8e8');breast.addColorStop(1,'#beb99c');
    c.beginPath();c.moveTo(-42,-5);c.bezierCurveTo(-22,-17,12,-15,30,-5);
    c.lineTo(55,2);c.lineTo(35,5);c.lineTo(45,8);c.lineTo(26,8);
    c.bezierCurveTo(-6,16,-32,13,-42,-5);fill(breast);
    wing(1);
    c.restore();
  }

  function petal(c,x,y,r,phase,a) {
    if(a<.007 || r<.065)return;
    c.save();c.translate(x,y);c.rotate(.45+1.29*sin(phase));
    c.scale(r*(.28+.72*abs(sin(phase*.73))),r);
    c.beginPath();c.moveTo(0,.75);
    c.bezierCurveTo(-1.28,.29,-.58,-1.1,-.06,-.76);
    c.lineTo(.012,-.57);c.lineTo(.13,-.79);
    c.bezierCurveTo(.78,-.77,.82,.37,0,.75);
    c.globalAlpha=unit(a);
    c.fillStyle=cos(phase)>0?'#fff7e7':'#efd1be';c.fill();
    c.strokeStyle='#bf7463cc';c.lineWidth=.066;c.stroke();
    c.beginPath();c.moveTo(0,.75);c.lineTo(.11,.31);c.lineTo(.31,.53);
    c.fillStyle='#bd695c';c.fill();
    c.restore();
  }

  // Petals are arranged in three whorls. Project each leaf's radial hinge
  // onto the pond and paint in depth order, with stamens between the layers.
  function lotus(c,x,y,size,open,alpha) {
    if(alpha<.002 || size<.4)return;
    c.save();c.translate(x,y);c.scale(size/100,size/100);
    c.globalAlpha=unit(alpha);
    const petals=[];
    for(let layer=0;layer<3;layer++){
      const count=[9,8,7][layer];
      for(let i=0;i<count;i++) {
        const angle=i*tau/count+layer*1.26+.22;
        const hinge=smooth(.095*layer,.75+.115*layer,open);
        const theta=.17+hinge*(1.29-layer*.42+.076*cos(4*angle));
        const z=sin(angle), reach=sin(theta)*(1-layer*.103)*98;
        petals.push({z:z*(1-.19*layer),layer,
          dx:cos(angle)*reach,dy:-cos(theta)*(80-layer*5)+.26*z*reach,
          width:(26-2*layer)*(.75+.44*abs(z))});
      }
    }
    petals.sort((a,b)=>a.z-b.z);
    function blade({z,dx,dy,layer,width}){
      const len=Math.hypot(dx,dy);
      c.save();c.rotate(Math.atan2(dx,-dy));
      const shade=c.createLinearGradient(0,0,0,-len);
      shade.addColorStop(0,z<0?'#ddab79':'#bec3a1');
      shade.addColorStop(.38,layer===0?'#f7e1c5':'#fff1d9');
      shade.addColorStop(.84,'#fffbed');
      shade.addColorStop(1,'#e79b8a');
      c.beginPath();c.moveTo(0,3);
      c.bezierCurveTo(-width*1.3,-len*.25,-width*.88,-len*.73,0,-len);
      c.bezierCurveTo(width*.49,-len*.7,width*1.5,-len*.24,0,3);
      c.fillStyle=shade;c.fill();c.lineWidth=.84;
      c.strokeStyle='#9f704f9c';c.stroke();
      c.strokeStyle='#cf8e7261';c.lineWidth=.56;
      for(let j=-2;j<=2;j++){
        c.beginPath();c.moveTo(j*1.6,0);
        c.quadraticCurveTo(j*.48*width,-.44*len,0,-len+1.4);
        c.stroke();
      }
      c.restore();
    }
    for(const p of petals)if(p.z<0)blade(p);
    for(let i=0;i<33;i++){
      const angle=i*2.4,r=14+i%4*3;
      c.beginPath();c.moveTo(0,0);c.lineTo(r*cos(angle),-24+r*.31*sin(angle)+i%6);
      c.lineWidth=1.5;c.strokeStyle='#be802d';c.stroke();
      c.beginPath();c.arc(r*cos(angle),-24+r*.31*sin(angle)+i%6,2.2,0,tau);
      c.fillStyle=i%2?'#f4b546':'#d39429';c.fill();
    }
    for(const p of petals)if(p.z>=0)blade(p);
    c.restore();
  }

  // Very thin mist: several transparent washes on one reusable strip.
  function mist() {
    const band=paper(640,104),c=band.getContext('2d'),rng=random(537);
    for(let i=0;i<65;i++){
      const x=rng()*640,y=25+54*rng();
      c.save();c.translate(x,y);c.scale(1,.087);
      const r=41+rng()*152;
      const g=c.createRadialGradient(0,0,0,0,0,r);
      g.addColorStop(0,'#fffdf139');g.addColorStop(1,'#fff9e500');
      c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
    }
    // Feather the moving strip over the mountains and the stroke of ink.
    const edges=c.createLinearGradient(0,0,640,0);
    edges.addColorStop(0,'transparent');edges.addColorStop(.19,'#000');
    edges.addColorStop(.81,'#000');edges.addColorStop(1,'transparent');
    c.globalCompositeOperation='destination-in';
    c.fillStyle=edges;c.fillRect(0,0,640,104);
    return band;
  }

  let prints;
  function compose({W,H,k,portrait,light,arch,type}) {
    const c=ctx, rng=random(440137);
    canvas.width=ceil(W*k);canvas.height=ceil(H*k);
    c.setTransform(k,0,0,k,0,0);
    const U=min(W,H), S=min(1.35,U/690), horizon=portrait ? .657:.595;
    const filename=portrait?'kacho-tate.webp':'kacho.webp';
    const src=new URL(filename,base).href;
    if(backdrop.src!==src)backdrop.src=src;
    const aspect=portrait ? .563:1.777;
    const BW=max(W,H*aspect*.875),BH=max(H,W/aspect*.79);
    const left=(W-BW)*.5,above=(H-BH)*horizon;
    Object.assign(backdrop.style,{width:BW+'px',height:BH+'px',left:left+'px',top:above+'px'});
    const horizonY=H*horizon;
    const flowerX=W*(portrait ? .55:.559),flowerY=horizonY+(H-horizonY)*.588;
    const title=type.map(group=>handwriting(group,k));
    if(!prints)prints={moon:lunarDisc(),haze:mist()};
    const {moon,haze}=prints;
    let statue,attempted=false;
    const ox=arch.x+arch.w*.491,oy=arch.y+arch.h*.306;
    const discR=U*(portrait ? .178:.136);
    const jewelX=W*(portrait ? .527:.493), jewelY=H*(portrait ? .343:.284);
    const strokes=[];
    for(const group of type)for(const letter of group.chars){
      const order=1-letter.x/W;
      const count=letter.size>33?(light?11:22):2;
      for(let i=0;i<count;i++){
        strokes.push({x:letter.x+letter.size*(rng()-.5)*.77,y:letter.y+letter.size*(rng()-.5)*.71,
          age:group.start+order*2.6+1.25+rng(),back:group.end-3.55+2.1*(1-order)+rng(),
          green:true,phase:rng()*tau,speed:rng(),bright:rng()<.18});
      }
    }
    for(let i=0;i<(light?108:252);i++){
      const a=rng(),b=rng(),z=rng();
      if(b<.4 && (a-.5)**2*4+(b-.4)**2*6>1)continue;
      strokes.push({x:arch.x+a*arch.w,y:arch.y+b*arch.h,age:4.52+b+1.67*z+2.54*(.5-abs(.5-a)),
        back:35.5+3.92*(1-b)+z,green:false,speed:rng(),phase:rng()*tau,bright:abs(.5-a)<.154});
    }
    const blooms=Array.from({length:light?13:22},(_,i)=>({
      x:rng()*.345-.09,phase:rng()*tau,size:.37+.68*rng(),speed:12+rng()*10,
      start:i===0?-.2:-2+rng()*26,land:.13+.62*rng()
    }));
    const glints=Array.from({length:light?80:162},()=>({
      u:rng(),v:rng(),z:rng(),a:tau*rng()
    }));
    function wake(x,y,r,progress,intensity) {
      if(progress<0 || progress>=1)return;
      c.save(); c.translate(x,y);
      for(let i=0;i<3;i++){
        const u=unit((progress-.103*i)*1.27);
        if(!u || u>=1)continue;
        const radius=r*(1-(1-u)**1.7);
        c.globalAlpha=unit(intensity*sin(PI*u)*(.85-i*.12));
        c.lineWidth=1.02;c.strokeStyle='#fcf9df';
        c.beginPath();c.ellipse(0,0,radius,.156*radius,0,0,tau);c.stroke();
        c.globalAlpha*=.58;c.lineWidth=.8;c.strokeStyle='#5b7765';
        c.beginPath();c.ellipse(0,1,radius,.156*radius,0,.17,PI-.12);c.stroke();
      }
      c.restore();
    }
    function flakes(t) {
      c.save();
      for(const p of strokes) {
        const returning=t>22;
        const u=((returning?p.back-t:t-p.age)+.32)/(returning?4.4:5.16);
        if(u<=0 || u>=1)continue;
        const drift=sin(p.phase+3*u);
        const px=p.x+S*u*((p.green?148:-90)+97*drift);
        const py=p.y+S*u*(64+p.speed*125-63*drift);
        const alpha=(.31+.44*p.speed)*sin(PI*u);
        c.globalAlpha=alpha;
        c.fillStyle=p.bright?'#bc903d':p.green?'#425e49':'#698578';
        const r=(.54+1.58*p.speed)*(.52+.64*S);
        c.fillRect(px,py,r*(1.7+.7*drift),r);
      }
      c.restore();
    }
    function circle(t,x,y,r) {
      const life=span(t,0,10.65,35.5,43.9);
      const glow=span(t,5.97,12,34.5,40.15);
      const ink=span(t,8.9,18.2,29.7,37);
      c.save();c.translate(x,y);
      // The gilt aureole lifts out of the arch and traces an unfinished circle.
      c.globalAlpha=glow;c.drawImage(moon,-r*1.68,-r*1.68,r*3.36,r*3.36);
      for(let i=0;i<3;i++){
        const sweep=span(t,0,6.72,37.5,43.5);
        const d=r*(1.12+i*.103+.027*sin(t*.48+i));
        c.strokeStyle=i===1?'#9c7134':'#fffddf';
        c.globalAlpha=unit((.51+.28*sin(i+1.1))*life*(1-ink*.71)+.68*sin(sweep*PI));
        c.lineWidth=i===0?1.33:.7;
        c.beginPath();c.arc(0,0,d,-1.37+i*2,-1.37+i*2+tau*sweep);c.stroke();
      }
      if(ink>.002) {
        const end=-1.16+tau*smooth(9.65,18.38,t);
        const start=-1.16+(tau-.14)*smooth(29.7,37.3,t);
        const s=r*1.95;
        // Let the middle bristles lead the outer ones as the brush lifts.
        function tip(a,reverse) {
          const x=cos(a),y=sin(a);
          for(let j=0;j<=48;j++){
            const u=(reverse?24-j:j-24)/24;
            const d=r*(1.58+.38*u);
            const fringe=.017*sin(j*47.2)+.012*cos(j*6.78);
            const v=r*(.029-.134*u*u+.047*u+fringe);
            c.lineTo(d*x-v*y,d*y+v*x);
          }
        }
        c.beginPath();c.moveTo(0,0);
        if(t>29.7)tip(start,false);
        c.arc(0,0,2.41*r,start,end);
        if(t<18.38)tip(end,true);
        c.closePath();c.clip();
        c.globalAlpha=.95*span(t,9.7,12,29,36.6);
        c.drawImage(prints.seal,-s,-s,2*s,2*s);
      }
      c.restore();
    }
    function water(t,x,strength) {
      if(strength<.002)return;
      c.save();
      for(const p of glints) {
        const scale=(.47+p.v)*U*.21;
        const X=x+(p.u-.5)*scale+sin(p.a+t*.73)*.015*U;
        const Y=horizonY+(H-horizonY)*(.034+.94*p.v);
        const opacity=unit(strength*(.41+sin(p.a+t*(.54+p.z))*.31)*(1-abs(.5-p.u)));
        c.globalAlpha=opacity;
        c.fillStyle=p.z<.18?'#b7a369':'#fffce2';
        c.fillRect(X,Y,U*(.004+p.z*.039),.54+p.z*.89);
      }
      c.restore();
    }
    function breeze(t,air) {
      if(air<.002)return;
      c.save();
      for(let i=0;i<3;i++){
        const dir=i%2?1:-1;
        const X=W*(.42*i-.43+dir*(t-18)*.009);
        const Y=H*(horizon-.162+.066*i+.013*sin(t*.39+i));
        c.globalAlpha=air*(.54+.22*sin(.32*t+i));
        c.drawImage(haze,X,Y,W*.98,H*.156);
      }
      c.restore();
    }

    function transit(t,air) {
      if(t<9.3 || t>30.9)return;
      // A quiet, far-off flight precedes the pair in the foreground.
      for (let j=0;j<3;j++){
        const u=(t-9.45-j*.54)/16;
        if(u<0 || u>1)continue;
        const s=min(W*.000052,U*.000103);
        crane(c,W*(.915-.71*u),H*(horizon-.11+.021*j-.033*sin(PI*u)),s,
          t*2.92+j,.75,.04,.37*span(u,0,.28,.78,1));
      }
      for(const [i,start,length] of [[0,14.9,15.44],[1,11.5,15.7]]) {
        const u=(t-start)/length;
        if(u<0 || u>1)continue;
        const a=span(u,.005,.132,.857,1);
        const scale=min(W*(portrait ? .00131:.00077),U*.00122)*(i?1:.69);
        const phase=t*2.15+i*1.5+.32*sin(t*.7);
        const wing=.89-.74*span(u,.156,.301,.39,.53)-.74*span(u,.629,.729,.81,.926);
        const x=W*(1.25-1.53*u);
        const y=jewelY+H*(i ? .019:.107)+H*(.084*cos(PI*u+.16*i)+.016*sin(t*.68))-
          scale*4.8*sin(phase-.6);
        const tilt=.035+.041*sin(u*PI)-.03*sin(phase);
        crane(c,x,y,scale,phase,wing,tilt,air*a*(i ? .98:.87));
      }
    }
    function blossoms(t,air) {
      for(const b of blooms) {
        const u=(t-b.start)/b.speed;
        if(u<=0||u>1.27)continue;
        const q=min(1,u);
        const x=W*(b.x+.54*q+.063*sin(q*7.1+b.phase));
        const y=H*lerp(.044,horizon+.31*b.land,q);
        const w=span(u,0,.09,1.01,1.26)*air;
        const rad=(.56+S*.61)*8*b.size;
        petal(c,x+max(0,u-1)*27,y,rad,b.phase+q*8.3,w*.8);
        if(u>1)wake(x,y,rad*5,(u-1)/.27,w*.77);
      }
      const fall=unit((t-11.7)/13.8);
      const x=lerp(W*(portrait ? .323:.23),flowerX,fall)+U*.052*sin(fall*tau*1.45)*sin(PI*fall);
      const y=lerp(H*.187,flowerY,fall)+U*.027*sin(12*fall)*sin(PI*fall);
      petal(c,x,y,min(17,U*.033),fall*9.4,span(t,11.7,13,25.3,26));
    }
    function awakening(t) {
      const u=(t-25.5)/7.4, power=span(t,25.8,29.8,34,39.15);
      wake(flowerX,flowerY,U*.24,u,.98);
      wake(flowerX,flowerY,U*.18,(t-30.68)/7.8,.8);
      if(power<.001)return;
      const size=min(U*.144,108)*(.14+.86*smooth(26,32.3,t))*(1-.21*smooth(34,39,t));
      const open=smooth(27,34.6,t);
      const x=flowerX+U*.0045*sin(t*.81);
      const y=flowerY-size*(.085+sin(.81*t)*.018);
      c.save();
      c.globalAlpha=.25*power;c.fillStyle='#456e63';
      c.beginPath();c.ellipse(x,y+size*.084,size*.89,size*.157,0,0,tau);c.fill();
      c.translate(x,y+size*.14);c.scale(1,-.46);
      lotus(c,0,0,size*.93,open,power*.25);c.restore();
      lotus(c,x,y,size,open,power);
    }

    return t=>{
      if(t>.85 && !prints.seal)prints.seal=brushSeal();
      const arrival=span(t,4.45,13.85,34.34,42.16);
      const paperIn=span(t,2.1,12.54,33,42.7);
      const h=span(t,3.51,5.57,40.42,42.77);
      const r=lerp(arch.h*.121,discR,arrival);
      const x=lerp(ox,jewelX,arrival);
      const y=lerp(min(oy,H+r*.52),jewelY,arrival)-U*.056*sin(PI*arrival);
      if(t>=3.5 && t<40.43 && !attempted){
        attempted=true;
        if(!garden.hasAttribute('data-kacho-still'))exposure(true);
        else garden.dispatchEvent(new Event('kacho:exposure'));
        const tile=capture(arch,k);
        if(tile)statue=wash(tile,arch,k,true);
      }
      if(t>=40.43)exposure(false);
      fade(garden,1-h);
      fade(backdrop,paperIn);
      fade(actions,1-span(t,1.45,4.25,41.56,43.86));
      actions.inert=t>3.9 && t<42.6;
      fade(cats,1-span(t,1.8,6.3,40.5,43.8));
      c.clearRect(0,0,W,H);
      if(!backdrop.naturalWidth && paperIn>.001) {
        c.globalAlpha=paperIn;
        const mist=c.createLinearGradient(0,0,0,H);
        mist.addColorStop(0,'#f5e9cd');mist.addColorStop(horizon,'#faf3e2');mist.addColorStop(1,'#b2bda8');
        c.fillStyle=mist;c.fillRect(0,0,W,H);
      }
      if(statue)statue(span(t,3.6,13.32,33.4,41.2),h,t>22);
      if(t<7.5)wake(ox,arch.y+arch.h*.854,arch.w*.286,t/6.84,.84);
      for(const paint of title)paint(t);
      flakes(t);
      const air=span(t,5.1,13,35.2,40.5);
      circle(t,x,y,r);
      water(t,x,air);
      breeze(t,air);
      transit(t,air);
      blossoms(t,air);
      awakening(t);
    };
  }

  let begin=0, timer=0, raf=0, last=-Infinity, paint=null, dirty=true;
  let spacing=1000/24;
  function describe(active) {
    const label=active?'演出を停止して庭に戻る':'花鳥風月の44秒を再演';
    control.setAttribute('aria-label',label);
    control.title=label;
    control.hidden=false;
  }
  function finish(){
    if(!timer)return;
    clearTimeout(timer);timer=0;
    cancelAnimationFrame(raf);raf=0;
    stage.hidden=true;
    paint=null;prints=null;
    canvas.width=canvas.height=1;
    for(const el of [...parts.map(p=>p.node),actions,cats,garden,backdrop])el.style.removeProperty('opacity');
    actions.inert=false;
    garden.inert=false;
    exposure(false);
    top.classList.remove('kacho');
    ring.style.removeProperty('stroke-dashoffset');
    describe(false);
  }
  function schedule() {
    if (timer && !raf && !document.hidden)raf=requestAnimationFrame(step);
  }
  function step() {
    raf=0;
    if(!timer || document.hidden)return;
    const now=performance.now(),t=(now-begin)/1000;
    if(t>=duration)return finish();
    try {
      if(dirty) {
        const size=layout();
        if(size.W<64 || size.H<64 || !size.arch.w)return finish();
        paint=compose(size);
        spacing=1000/(size.light?20:24);
        last=-Infinity;dirty=false;
      }
      if(now-last>=spacing-1.5) {
        paint(t);
        last=now;
        ring.style.strokeDashoffset=String(t/duration);
        if(performance.now()-now>.78*spacing)spacing=min(1000/15,spacing+4);
      }
    } catch(error) {
      finish();
      console.warn('FSC',error);
      return;
    }
    schedule();
  }
  function beginShow() {
    if(timer)return;
    dirty=true;
    begin=performance.now();
    timer=setTimeout(finish,44000);
    describe(true);
    stage.hidden=false;
    garden.inert=true;
    top.classList.add('kacho');
    schedule();
  }
  function reflow(){dirty=true;}
  if('ResizeObserver' in window) {
    const observer=new ResizeObserver(reflow);
    observer.observe(frame);observer.observe(stage);
  }
  document.fonts?.ready.then(reflow);
  window.addEventListener('resize',reflow,{passive:true});
  window.addEventListener('beforeprint',finish);
  window.addEventListener('pagehide',finish);
  // The page is always live. Don't let the overture hide a section reached
  // by a direct link, a browser scroll restoration, or keyboard navigation.
  window.addEventListener('scroll',()=>{
    if(timer && window.scrollY>64)finish();
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) {cancelAnimationFrame(raf);raf=0;}
    else if(timer && performance.now()-begin>=duration*1000)finish();
    else schedule();
  });
  window.addEventListener('keydown',e=>{if(e.key==='Escape')finish();});
  document.addEventListener('click',e=>{
    if(timer && e.target.closest('a, .nav-toggle'))finish();
  });
  control.addEventListener('click',()=>timer?finish():beginShow());
  reduce.addEventListener?.('change',finish);
  forced.addEventListener?.('change',finish);
  if(!reduce.matches && !forced.matches && window.scrollY<64 && (!location.hash || ['#top','#main'].includes(location.hash)))beginShow();
  else describe(false);
})();
