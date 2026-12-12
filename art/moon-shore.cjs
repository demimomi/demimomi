// Build-time ink landscape for moon.html. Run at repository root with
// node art/moon-shore.cjs and @napi-rs/canvas. Coordinates match the SVG.
const {createCanvas} = require('@napi-rs/canvas');
const fs = require('node:fs');
const S = 3, W=840*S,H=460*S, horizon=318;
const canvas=createCanvas(W,H), c=canvas.getContext('2d');
const {sin,cos,exp,abs,pow,PI,floor,min,max,sqrt}=Math;
let seed=36947;
function random() {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
const bell=()=>random()+random()+random()-1.5;
const mix=(a,b,t)=>a+(b-a)*t;
const field=Float32Array.from({length:512*512},()=>random()-.5);
function noise(x,y) {
  const i=floor(x),j=floor(y),sx=x-i,sy=y-j;
  const k=(j&511)*512, l=((j+1)&511)*512, a=i&511,b=(i+1)&511;
  return mix(mix(field[k+a],field[k+b],sx*sx*(3-2*sx)),
             mix(field[l+a],field[l+b],sx*sx*(3-2*sx)),sy*sy*(3-2*sy));
}
function fbm(x,y) {
  let z=0,a=.69;
  for(let j=0;j<7;j++) {
    z+=a*noise(x,y);a*=.58;
    const nx=1.83*x-.94*y;
    y=1.83*y+.94*x+19; x=nx;
  }
  return z;
}
function wash(x,y,r,h){const a=x/r,b=y/h;return exp(-a*a-b*b)}
function clamp(t){return max(0,min(1,t))}
function path(points,stroke,w,fill) {
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
}
function reed(x,y,h,lean,col) {
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+.2*lean,y-h*.73,x+lean,y-h);
  c.quadraticCurveTo(x+.14*lean-.67,y-h*.7,x-.65,y); c.fillStyle=col;c.fill();
}
function cedar(x,y,h,col) {
  const lean=h*(random()-.5)*.21, spread=h*(.072+.122*random());
  const pts=[];
  for(const side of [-1,1]) {
    for(let j=0;j<=22;j++){
      const p=side<0?j/22:1-j/22;
      const wide=side*spread*(1-p)*(.22+.78*random());
      pts.push([x+p*lean+wide,y-h*p]);
      pts.push([x+p*lean+.25*wide,y-h*p-h*(random()*.07)]);
    }
  }
  path(pts,null,0,col);
}
// Dry-brush ridgelines. The valley between the two nearest headlands opens onto the moon.
const ridges=[
 [[207,187,213,170,155,213,195,229,239,207,179,156,189],11,[74,83,76],.37],
 [[207,189,197,223,176,211,241,231,262,246,199,192,202],9,[49,65,62],.57],
 [[231,185,241,219,211,258,223,271,284,253,240,220,165],9,[33,48,46],.58],
 [[233,228,186,202,235,254,283,293,304,280,267,254,219],7,[20,35,34],.59],
 [[240,199,219,254,237,278,298,323,386,320,282,275,246],6,[12,25,24],.5]
];
function ridge([heights,amp],x,i) {
  let u=x/70,j=floor(u), f=u-j;
  return mix(heights[j],heights[j+1],f*.6+f*f*(3-2*f)*.4)
      +amp*fbm(x/21,16*i+3)*2.1+amp*.55*fbm(x/6,22*i);
}
const line=ridges.map((r,i)=>Float32Array.from({length:W},(_,x)=>ridge(r,x/S,i)));
let page=c.createImageData(W,H);
let buf=page.data;
for(let v=0;v<H;v++)for(let u=0;u<W;u++){
  const x=u/S, y=v/S, off=4*(v*W+u);
  let haze=fbm(x/98+19,y/39+27),mottle=fbm(x/25,y/23);
  const mist=fbm(x/94,y/11+haze*1.7);
  const bloom=wash(x-608,y-179,214,159);
  const lume=wash(x-593,y-271-haze*22,283,76);
  let r=12+bloom*36+lume*101,g=18+bloom*41+lume*96,b=17+bloom*37+lume*81;
  let pigment=(haze*25+mist*15+mottle*5)*(.22+bloom+.74*lume);
  if(y<horizon){
    for(let i=0;i<ridges.length;i++) {
      const dy=y-line[i][u];
      if(dy<0)continue;
      const tint=ridges[i][2],fog=ridges[i][3];
      const stripes=fbm(x/22+y/42, y/48+i*26);
      const light=clamp(fog*(dy/55+.31*mist+stripes*.48))*(i===4?.52:1);
      const glow=wash(x-596,y-300,186,121);
      const air=light*glow;
      r=mix(tint[0],135,light)+26*air;
      g=mix(tint[1],146,light)+16*air;
      b=mix(tint[2],134,light)+4*air;
      pigment=(stripes*36+haze*19+mist*21+mottle*6)*(1-i*.143)+dy*.04;
    }
  } else {
    const d=y-horizon, skitter=noise(x/16,y*1.98)+noise(x/46,y*.5);
    const refl=wash(x-590,d,168,85);
    const shimmer=wash(x-606+skitter*(14+.56*d),d,26+d*.25,129);
    const shade=clamp((x-340)/240);
    r=13+52*refl+shimmer*52;g=22+53*refl+shimmer*44;b=21+49*refl+shimmer*29;
    pigment=(haze*5+skitter*21+mist*12)*(.21+shade);
    const row=floor(S*max(0,horizon-d*.91+skitter*3));
    const col=min(W-1,max(0,floor(u+skitter*(8+d*.63))));
    const pix=4*(W*row+col),f=.56*exp(-d/76);
    r=mix(r,buf[pix],f);g=mix(g,buf[pix+1],f);b=mix(b,buf[pix+2],f);
  }
  buf[off]=r+pigment;buf[off+1]=g+pigment;buf[off+2]=b+pigment;buf[off+3]=255;
}
c.resetTransform();c.putImageData(page,0,0);
c.scale(S,S);
for(let i=2;i<5;i++) for(let j=0;j<2500;j++){
  const x=random()*840, y=line[i][floor(x*S)];
  if (y>=318 || line.slice(i+1).some(r=>r[floor(x*S)]<y))continue;
  const h=(random()**2*6+2)*(i-1.4);
  c.globalAlpha=.24+.51*random();
  cedar(x,y+1,h*.6,['','','#2c3a37','#1d2d2a','#0c1919'][i]);
}
c.globalAlpha=1;
for(let i=0;i<720;i++){
  const y=318+random()**1.65*131,x=random()*840, l=2+random()**3*46;
  c.globalAlpha=(.03+random()*.2)*wash(x-564,0,245,1);
  path([[x,y],[x+l,y+.39*bell()]],i%2?'#b3b6a7':'#081813',.28+random()*.7);
}
for(let i=0;i<440;i++){
  const dy=random()**1.55*124,y=318+dy,x=606+bell()*(17+dy*.51);
  c.globalAlpha=(.18+.69*random())*exp(-dy/98);
  const w=1+random()**2*(3+dy*.18);
  path([[x-w,y],[x,y+.35*bell()],[x+w*.68,y-.13]],'#f8d799',.3+random()*.83);
}
c.globalAlpha=1;
// Rocky shore under the torii, and its broken reflection.
for(let i=0;i<225;i++) {
  let h=random()**1.3*59, w=randWidth();
  const x=679+bell()*(h<10?79:h>49?43:30);
  function randWidth(){return 1+random()**3*16}
  c.globalAlpha=(.38+random()*.36)*(1-h/85);
  path([[x-w,346+h],[x+w,346+h+.15]],i%5?'#18221d':'#865d43',random()+.45);
}
c.globalAlpha=1;
function island(start,end,height,y,phase,col) {
  const pts=[];
  for(let x=start;x<=end;x+=.45){
    const q=sin((x-start)*PI/(end-start));
    const top=y-q*(height+fbm(x/15,phase)*height*.95+3*noise(x,phase));
    pts.push([x,top]);
  }
  pts.push([end,y],[start,y]);path(pts,null,0,col);
}
island(622,744,10,347,12,'#101d1a');
island(643,714,12,346,43,'#14201c');
island(0,499,24,353,3,'#12201d');
island(0,457,39,375,4,'#0a1514');
for(let j=0;j<530;j++){
  const x=random()*465,y=346+4*bell();
  cedar(x,y,4+(471-x)**.84*(.22+.39*random())*(.92+fbm(x/60,1)),'#0a1514');
}
island(-375,478,37,362,5,'#0a1514');
for(let j=0;j<84;j++){
  const x=212+random()*274,y=377+17*bell();
  reed(x,y,7+random()**2*44,bell()*21,'#0a1312');
}
for(let j=0;j<23;j++) {
  const x=418+random()*96,y=316+bell()*2;
  c.globalAlpha=random()*.8;c.fillStyle='#ffd795';
  c.fillRect(x,y,.6+random()*1.4,.7);
}
c.globalAlpha=1;
// A light scattering of fibres and dry pigment across the sheet.
page=c.getImageData(0,0,W,H);buf=page.data;
for(let i=0;i<buf.length;i+=4){
  const val=bell()*(2+min(7,buf[i]/9));
  for(let j=0;j<3;j++)buf[i+j]+=val;
}
c.resetTransform();c.putImageData(page,0,0);
fs.mkdirSync('assets/moon',{recursive:true});
fs.writeFileSync('assets/moon/shore.webp',canvas.toBuffer('image/webp',81));
