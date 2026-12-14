'use strict';
const Pixels=(()=>{
 const palette={D:'#070e20',k:'#131b30',b:'#233451',B:'#416190',f:'#ffdfb7',s:'#ee9670',W:'#fff6d3',Y:'#ffce19',a:'#ec8314',A:'#a54418',r:'#dc2835',R:'#92182b',P:'#ff6248',c:'#65f6ff',G:'#ffee61'};
 const front=[
 '       D  D     ',
 '     DDkDDkDD   ',
 '   DDbbbbbbkkD  ',
 '  DkBBBbkbbkkkD ',
 '  DbbkkbkkbkkkD ',
 ' DkbbkkkDkkkDkkD',
 '  DkkkskssDsskD ',
 '  DDsfDDfffDDfD ',
 '  DbsfDcfffDcfD ',
 '   DksfffffffD  ',
 '   DRRrsfffrrD  ',
 '  DaRrrPPrrRRD  ',
 ' DYYaRrrrRDYYaD ',
 ' DGYaaYDDYDYaaD ',
 ' DYYDYYaDYYDaaD ',
 ' DaYDYabDaaDYaD ',
 ' DkkDaaabbbDkkD ',
 '  DDYYYYbaaADD  ',
 '   DbkkDDkkkD   '
 ];
 const profile=[
 '        D       ',
 '    DDDDkDDDD   ',
 '   DbbbbbkkbkD  ',
 '  DbBBBbkkkbbkD ',
 ' DbkbkkbkkbkkkD ',
 '  DkkbkkDkkDDkkD',
 ' DkkkkkbkDsssfD ',
 '  DkkksfkfsDDfD ',
 '   DkkssfsfDcfD ',
 '   DDkksfffffD  ',
 '  DRRRRRrsffsD  ',
 '  DYarrrrPPrrD  ',
 ' DGYYaARYYaarD  ',
 ' DYYYDaYYaaDaD  ',
 ' DbaaDYYYYYDaD  ',
 ' DbkbDaaaaaDaD  ',
 ' DbcbDDkkkDYaD  ',
 '  DDAYYDDYaaaD  ',
 '   DkkbkkbkkD   '
 ];
 const rear=['       D  D     ','     DDkDDkDD   ','   DDbbbbbbkkD  ','  DkBBBbkbbkkkD ','  DbbkkbkkbkkkD ',' DkbbkkkDkkkDkkD','  DkkbkkkkkkbkD ','  DkkkkbDkkkkkD ','  DkkDkkkkkDkkD ','   DkkkDkkDkkD  ','   DRRRrrrRRRD  ','  DaRrrPPrrRaD  ',' DYYYaaaAaaaYYD ',' DGYaDDDDDDaYGD ',' DYYDDcDDcDDYYD ',' DaYDkDccDkDYaD ',' DkkDaaaaaaDkkD ','  DDYYaaaaYYDD  ','   DbkkDDkkkD   '];
 const kitty=['          G   G ','         GkG GkG','         GkkBkkG','         GkbbkkG','   G    GkbGYkYD','  GkDGGGGGkkkkD ','   GDkkkkkGYYD  ','    GkbbkkkDkD  ','    GkkkkkkkkD  ','     DkkDkkkD   '];
 function block(c,x,y,w,h,t){c.fillStyle=palette[t]||t;c.fillRect(Math.round(x),Math.round(y),w,h)}
 function stamp(c,rows,x,y){
  rows.forEach((row,j)=>{for(let i=0;i<row.length;i++){let k=i;while(row[k+1]===row[i])k++;if(palette[row[i]])block(c,x+i,y+j,k-i+1,1,row[i]);i=k}})
 }
 function human(c,x,y,size,face=1,phase=0,t=0){
  const stride=[0,1,0,-1][phase%4];c.save();c.translate(Math.round(x),Math.round(y));c.scale(face===-1?-size:size,size);
  const dy=stride?-1:0, wave=Math.floor(t/180)%4;
  for(let i=0;i<13;i++){const h=[0,0,1,1,1,0,0,-1,-1,0,0,0][(i+wave*2)%12];block(c,-5-i,-12+h+dy,1,3,'R');block(c,-5-i,-12+h+dy,1,1,'P');if(i<11)block(c,-6-i,-11+h+dy,1,1,'r')}
  for(const side of [-1,1]){
   const leg=side*stride,offset=(face===1||face===-1)?stride*2*side:0;
   const lx=side*3-2+offset,ly=leg===1?-2:0;
   block(c,lx,-6,4,6+ly,'D');block(c,lx,-6,2,3,'b');block(c,lx+1,-2+ly,4,2,'D');block(c,lx+1,-1+ly,4,1,'B');
  }
  stamp(c,face===0?front:face===2?rear:profile,-8,-23+dy);
  if(!face&&t&&t%4700<135){block(c,-2,-16,2,2,'f');block(c,3,-16,2,2,'f');block(c,-2,-15,2,1,'k');block(c,3,-15,2,1,'k')}
  c.restore();
 }
 function cat(c,x,y,size,face,t=0,walking=false){
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(size*face,size);const step=walking?Math.floor(t/100)%2:0;
  stamp(c,kitty,-9,-11-step);
  let u=Math.round(Math.sin(t/410)*1.4);for(let i=0;i<4;i++){block(c,-6-i,-6-i+Math.round(i*u/3),1,3,'D');block(c,-6-i,-6-i+Math.round(i*u/3),1,1,'Y')}
  for(let i=0;i<2;i++)block(c,-4+i*5+step*(i?1:-1),-3,2,3,'D');c.restore()
 }
 function shadow(c,x,y,r){c.fillStyle='#000920a3';c.beginPath();c.ellipse(x,y-2,r,r*.23,0,0,Math.PI*2);c.fill()}
 return {block,human,cat,shadow};
})();

const Field=(()=>{
 const W=48,H=27,T=30, choices=[[1,0],[0,1],[-1,0],[0,-1]];
 const inBounds=(x,y)=>x>=2&&x<=45&&(y>=10&&y<=14||y>=21&&y<=23||((x>=17&&x<=18)||(x>=30&&x<=31))&&y>=3&&y<=22);
 function pathTo(x,y,tx,ty){
  if(!inBounds(tx,ty))return [];
  const start=y*W+x,end=ty*W+tx, prev=new Int16Array(W*H).fill(-1),q=[start];prev[start]=start;
  for(let i=0;i<q.length;i++){
   const k=q[i],xx=k%W,yy=Math.floor(k/W);
   if(k===end){
    const points=[];let h=k;
    while(h!==start){points.push([h%W,Math.floor(h/W)]);h=prev[h]}
    return points.reverse()
   }
   for(const [dx,dy] of choices){
    const a=xx+dx,b=yy+dy,j=b*W+a;
    if(inBounds(a,b)&&prev[j]===-1&&(j===end||!locations.some(p=>p.record&&p.x===a&&p.y===b))){prev[j]=k;q.push(j)}
   }
  }
  return []
 }
 let queue=[],destination=null,moving=null,heading=0,held=null,companion,trail=[],lastTick=0,petFace=1;
 let petX=0,petY=0,petUntil=0;
 const fieldCanvas=document.getElementById('world'),c=fieldCanvas.getContext('2d');
 const pixel=n=>n*T+T/2;
 function nearest(x=st.x,y=st.y){
  return locations.find(p=>Math.abs(p.x-x)+Math.abs(p.y-y)<=1&&(!p.record||!st.evidence.includes(p.record)))
 }
 function active(){return mode==='field'&&!$('overlay').open&&!document.hidden}
 function stop(){queue=[];destination=null;held=null;moving=null;trail=[]}
 function reset(){
  stop();heading=0;petFace=1;petUntil=0;companion=[st.x-2.55,st.y+.05];trail=[companion,companion];
  const a=$('avatar').getContext('2d');a.clearRect(0,0,48,48);Pixels.human(a,24,59,2.5,0);
  paintMarkers();draw(0);
 }
 function changeDirection(dx,dy){heading=dx<0?-1:dx>0?1:dy<0?2:0;if(dx)petFace=dx}
 function takeStep(x,y,now){
  if(!inBounds(x,y))return;
  changeDirection(x-st.x,y-st.y);
  moving={x:st.x,y:st.y,start:now,duration:held?95:71};
  trail.push([st.x,st.y]);while(trail.length>4)trail.shift();
  st.x=x;st.y=y;st.moves++;if(st.moves%3===0)Score.fx('step');
 }
 function moveTo(x,y,id){
  if(!active())return;
  queue=pathTo(st.x,st.y,x,y);destination=id;held=null;
  if(!queue.length&&!moving){if(st.x===x&&st.y===y)arrive();else toast('石畳の道か、地点名を選ぼう。')}
  fieldCanvas.focus({preventScroll:true});
 }
 function visit(id){const p=locations.find(p=>p.id===id);if(p)moveTo(p.x,p.y,id)}
 function press(dx,dy,key){
  if(!active())return;
  queue=[];destination=null;held={dx,dy,key};
  if(!moving){changeDirection(dx,dy);takeStep(st.x+dx,st.y+dy,performance.now())}
 }
 function release(key){if(held&&(!key||held.key===key)){held=null;save()}}
 function arrive(){
  const point=locations.find(p=>p.x===st.x&&p.y===st.y);
  if(point?.record&&!st.evidence.includes(point.record)){stop();openLocation(point.id);return}
  if(queue.length)return;
  if(!held)save();
  if(destination&&point?.id===destination){stop();heading=point.rift?0:2;openLocation(point.id)}
  destination=null;
 }
 function interact(){
  if(!active())return;
  const p=nearest();stop();
  if(p)openLocation(p.id);else if(st.y<=5&&st.x>=30)secretSignal();
  else toast('建物や光に近づいて調べよう。地点名のタップでも移動できます。')
 }
 function tick(t){
  if(moving&&t-moving.start>=moving.duration){
   companion=trail[0]||companion;moving=null;arrive()
  }
  if(!moving&&active()){
   if(held)takeStep(st.x+held.dx,st.y+held.dy,t);
   else if(queue.length){const [x,y]=queue.shift();takeStep(x,y,t)}
  }
 }
 function paintMarkers(){
  const root=$('markers');
  for(const p of locations){
   let btn=$('spot-'+p.id);
   if(!btn){
    btn=document.createElement('button');btn.id='spot-'+p.id;btn.type='button';btn.dataset.dest=p.id;
    btn.onclick=()=>visit(p.id);root.appendChild(btn)
   }
   const found=p.rift?st.rifts.includes(p.id):st.done.includes(p.id),goal=aimId()===p.id;
   const prop=p.rift||p.record;
   btn.hidden=!!p.record&&st.evidence.includes(p.record);
   btn.style.left=(p.x+.5)/W*100+'%';
   btn.style.top=(prop?(p.y-.28)/H*100:p.y<14?22.2:63.2)+'%';
   btn.className=(prop?'collectible '+(p.rift?'anomaly':'shard'):'spot')+(found?' complete':'')+(goal?' target':'');
   btn.setAttribute('aria-label',p.name+(found?' 調査済み':goal?' 次の目的地':'')+'へ移動');
   const sign=goal?'flag':found?'tick':p.id==='clinic'?'patch':p.id==='auditor'?'chat':p.id==='gate'?'lock':'';
   btn.innerHTML=p.record?icon('gem'):p.rift?'<img alt="" src="assets/incident-rifts/'+p.rift+(motion?'.gif':'.png')+'">':(sign?icon(sign):'')+p.name;
  }
 }
 function pointer(e){
  const r=fieldCanvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W,y=(e.clientY-r.top)/r.height*H;
  const p=locations.find(m=>(!m.record||!st.evidence.includes(m.record))&&(m.rift||m.record?Math.abs(x-m.x-.5)<1.25&&Math.abs(y-m.y)<1.4:Math.abs(x-m.x-.5)<(y<m.y?5.95:1.5)&&y>=m.y-(m.y<15?11:6.8)&&y<=m.y+1.3));
  if(!moving&&Math.abs(x*T-petX)<35&&Math.abs(y*T-petY+15)<30){
   petUntil=performance.now()+1800;
   Score.fx('cat');radio(has('bell')?'ちりん。首輪の銀の鈴が鳴った。次の戦いは共鳴が15%高い状態で始まる。':'にゃっ。ヨルが屋上を見上げている。「ヨルの夜便」で一緒に走ってみよう。','cat');
  }
  else if(p)visit(p.id);
  else moveTo(Math.floor(x),Math.floor(y))
 }
 function beacons(t){
  const chapter=aimId();
  if(chapter==='relay'){
   for(let i=0;i<3;i++){
    const u=(t/2150+i/3)%1;
    c.strokeStyle='rgba(255,110,126,'+(1-u)+')';c.lineWidth=3;
    c.beginPath();c.arc(728,15,u*145,0,Math.PI);c.stroke()
   }
  }
  if(chapter==='data'){
   c.save();c.translate(1184,115);c.rotate(t*.0006);
   c.strokeStyle='#b0ffffb0';c.lineWidth=2;c.setLineDash([10,9]);
   c.beginPath();c.arc(0,0,67,0,2*Math.PI);c.stroke();c.restore()
  }
  if(chapter==='gate'){
   c.save();c.translate(1182,552);
   const color=has('gate')?'#7bffff':'#ffb438';
   for(let n=0;n<3;n++){
    c.rotate(t*.00052*(n%2?-2.5:1.4));
    c.setLineDash([36-n*6,10]);c.strokeStyle=color;c.lineWidth=3-n*.4;
    c.beginPath();c.arc(0,0,33+n*10,0,Math.PI*2);c.stroke()
   }
   c.restore();
   for(let i=0;i<20;i++){
    const u=(t/21+i*27)%146;
    Pixels.block(c,1182+Math.sin(i*57+u*.013)*69,599-u,3+i%4,4,color+'c9')
   }
  }
 }
 function draw(time){
  const t=motion?time:0;
  c.clearRect(0,0,1440,810);
  beacons(t);
  if(t){
   c.fillStyle='#a7d7ff42';
   for(let i=0;i<105;i++){let x=(i*277+1512-t*.073%1512)%1512,y=(i*157+t*(.28+(i%4)*.055))%915;
    c.fillRect(x,y,1.1,9);c.fillRect(x-1,y+9,1,4)}
   for(let i=0;i<27;i++){const u=(t+i*1491)%2200/2200;if(u>.4)continue;
    const x=60+i*697%1330,y=306+i*37%140+(i%2?290:0);
    c.strokeStyle='rgba(180,218,255,'+(.44-u)+')';c.lineWidth=1.6;c.beginPath();c.ellipse(x,y,35*u,9*u,0,0,Math.PI*2);c.stroke()
   }
   for(let i=0;i<23;i++){
    let x=(i*71+t*.041)%1440,y=(i*167+Math.sin(t/620+i)*22+t*.028)%810;
    Pixels.block(c,x,y,6,3,'#ffb6d4b0')
   }
   const wink=.4+.32*Math.sin(t/420);
   for(const [x,y,col]of [[.505,.018,'255,41,46'],[.82,.698,'255,34,64'],[.82,.14,'44,234,255']]){
    const xx=x*1440,yy=y*810,r=y>.6?85:44,g=c.createRadialGradient(xx,yy,2,xx,yy,r);
    g.addColorStop(0,'rgba('+col+','+wink+')');g.addColorStop(1,'rgba('+col+',0)');c.fillStyle=g;c.fillRect(xx-r,yy-r,r*2,r*2)
   }
  }
  const goal=locations.find(p=>p.id===aimId());
  if(goal){
   const x=pixel(goal.x),y=pixel(goal.y);
   c.lineWidth=3;c.strokeStyle='#ffce3e';c.fillStyle='#ffd54426';
   c.beginPath();c.ellipse(x,y,38+Math.sin(t/300)*4,10,0,0,Math.PI*2);c.fill();c.stroke();
   for(let i=0;i<5;i++){const d=(t/17+i*9)%44;Pixels.block(c,x+Math.sin(i*2.6)*31,y-d,3,5,'#ffdc59')}
  }
  if(queue.length){for(const [x,y] of queue)Pixels.block(c,pixel(x)-3,pixel(y)-3,6,6,'#ffdc66dc')}
  const u=moving&&motion?Math.min(1,Math.max(0,(time-moving.start)/moving.duration)):1;
  const x=pixel(moving?moving.x*(1-u)+st.x*u:st.x),y=pixel(moving?moving.y*(1-u)+st.y*u:st.y);
  const pet=trail[0]||companion;
  let tx=pixel(companion[0]*(1-u)+pet[0]*u),ty=pixel(companion[1]*(1-u)+pet[1]*u);
  if(Math.hypot(x-tx,y-ty)<44){tx=x-76*petFace;ty=y}
  tx=Math.max(45,Math.min(1395,tx));petX=tx;petY=ty;
  const s=fieldCanvas.clientWidth<550?4.9:4;
  Pixels.shadow(c,tx,ty,s*6.7);Pixels.cat(c,tx,ty,s*.87,petFace,t,!!moving);
  if(time<petUntil){
   const h=ty-68-(motion?4*Math.sin(time/180):0);
   for(const [j,k,w]of [[-3,0,2],[1,0,2],[-4,1,8],[-4,2,8],[-3,3,6],[-2,4,4],[-1,5,2]])Pixels.block(c,tx+j*4,h+k*4,w*4,4,'#ff6e8b')
  }
  Pixels.shadow(c,x,y,s*8);Pixels.human(c,x,y,s,heading,moving&&motion?Math.floor(st.moves+u)%4:0,t);
 }
 let skyWidth=0,skyHeight=0;
 function skyFrame(t){
  const sky=$('sky'),rect=sky.getBoundingClientRect();
  if(skyWidth!==Math.round(rect.width)||skyHeight!==Math.round(rect.height)){
   skyWidth=sky.width=Math.round(rect.width);skyHeight=sky.height=Math.round(rect.height)
  }
  const a=sky.getContext('2d'),w=sky.width,h=sky.height;a.clearRect(0,0,w,h);if(!motion)return;
  for(let i=1;i<=Math.min(135,w/10);i++){
   const u=1+(i%3),x=(i*317+t*(.004+u*.003))%w,y=h-((i*187+t*u*.012)%h);
   a.globalAlpha=(.52+.46*Math.sin(t/500+i*27))*(x<w*.45?.33:.9);
   a.fillStyle=i%4?'#ffdb65':'#fff9d3';a.fillRect(Math.round(x),Math.round(y),u,u);
  }
  a.globalAlpha=1
 }
 function frame(t){
  requestAnimationFrame(frame);
  if(document.hidden||t-lastTick<28)return;
  if(!motion&&!moving&&!queue.length&&!held&&t-lastTick<180)return;
  lastTick=t;
  if(mode==='title'&&!$('overlay').open)skyFrame(t);
  if(mode==='field'&&active()){tick(t);draw(t)}
 }
 function setup(){
  fieldCanvas.addEventListener('click',pointer);
  document.querySelectorAll('[data-step]').forEach(el=>{
   el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);press(...el.dataset.step.split(',').map(Number),e.pointerId)};
   el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>release(e.pointerId);
   el.onclick=e=>{if(!e.detail){press(...el.dataset.step.split(',').map(Number),'tap');release('tap')}}
  });
  window.addEventListener('blur',()=>release());
  requestAnimationFrame(frame)
 }
 return {setup,reset,stop,inBounds,pathTo,paintMarkers,visit,interact,press,release,draw};
})();
