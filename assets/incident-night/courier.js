'use strict';
// Optional rooftop run. Times are seconds, physics uses 120 Hz steps at every display rate.
const Courier=(()=>{
 const height=390,bestKey='demimomi-hf-night-mail';
 const roofY=[303,292,310,277,303,286,260,304,279,294];
 const widths=[640,406,429,406,375,422,402,375,418,680];
 const gaps=[95,132,117,157,142,148,272,146,264];
 const left=142;
 const scene=new Image();
 let play,frame=0,canvas,c,view=860,stamp=0,remainder=0,paused=false,running=false;
 function course(){
  const roofs=[],lights=[];
  let start=0;
  for(let i=0;i<10;i++){
   const edge=start+widths[i];roofs.push({start,edge,y:roofY[i]});
   if(i===9)break;
   let mid=edge+gaps[i]*.5;
   const high=gaps[i]>180;
   lights.push({x:edge-9,y:roofY[i]-75},{x:mid,y:roofY[i]-(high?155:133)},{x:edge+gaps[i]+5,y:high?roofY[i]-184:roofY[i+1]-96});
   start=edge+gaps[i]
  }
  return {roofs,lights,x:140,y:roofY[0],finish:start+292,v:0,jumps:0,grounded:true,coyote:.09,points:0,falls:0,age:0,rescue:null}
 }
 function leap(s){
  if(s.rescue||s.jumps>=2)return false;
  if(!s.grounded&&!s.coyote&&!s.jumps)s.jumps=1;
  s.v=s.jumps===0?-536:-468;s.coyote=0;s.jumps++;s.grounded=false;
  return true
 }
 function physics(s,dt){
  const oldY=s.y;s.age+=dt;s.x+=254*dt;
  if(s.rescue){
   const q=Math.min(1,(s.x-s.rescue.x)/(s.rescue.end-s.rescue.x));
   s.y=height+(s.rescue.y-height)*q-Math.sin(q*Math.PI)*180;
   if(q===1){s.rescue=null;s.v=0;s.jumps=0;s.grounded=true;s.coyote=.09}
   return
  }
  s.v+=dt*1210;s.y+=s.v*dt;
  if(s.y<34){s.y=34;s.v=0}
  s.grounded=false;s.coyote=Math.max(0,s.coyote-dt);
  const roof=s.roofs.find(r=>s.x>=r.start-6&&s.x<=r.edge+6&&s.v>=0&&oldY<=r.y&&s.y>=r.y);
  if(roof){s.y=roof.y;s.v=0;s.jumps=0;s.grounded=true;s.coyote=.09}
  if(s.y>height+19){
   const next=s.roofs.find(r=>r.edge>s.x)||s.roofs[9];
   s.rescue={x:s.x,end:Math.max(s.x+116,next.start+85),y:next.y};
   s.falls++;return
  }
  for(const l of s.lights){
   if(!l.taken&&Math.abs(s.x-l.x)<35&&Math.abs(s.y-20-l.y)<49){
    l.taken=true;l.time=s.age;s.points++
   }
  }
 }
 function draw(s){
  const {block}=Pixels,t=s.age,offset=left-s.x;
  c.imageSmoothingEnabled=false;
  if(scene.naturalWidth)c.drawImage(scene,-(s.x*.065)%420,-18,1390,535);
  else block(c,0,0,view,height,'#14244a');
  block(c,0,0,view,height,'#07132633');
  for(let j=0;j<15;j++){
   const n=j+Math.floor(s.x*.31/86),x=n*86-s.x*.31,y=height-30-(n*79)%148;
   block(c,x,y,84,200,'#071628dd');block(c,x,y-5,85,5,'#163249');
   for(let k=0;k<8;k++)for(let v=0;v<6;v++){
    if((k*n+v*3)%7<3)block(c,x+9+v*12,y+k*16+6,6,9,(n+k)%5?'#235177a1':'#ec6e5b87')
   }
  }
  for(const [i,r] of s.roofs.entries()){
   const x=r.start+offset,w=r.edge-r.start,y=r.y;
   if(x>view||x+w<0)continue;
   block(c,x,y,w,182,'#050b1c');block(c,x,y+11,w,11,'#17334c');block(c,x,y,w,6,'#b6f8f6');block(c,x,y+6,w,4,'#349fbd');
   for(let u=0;u<w-58;u+=64){
    block(c,x+u+8,y+18,42,5,'#081320');block(c,x+u+12,y+39,37,60,'#1b2d50');
    for(let k=0;k<4;k++)block(c,x+u+16,y+43+k*14,26,8,(u/64+i+k)%5===0?'#ef8659':'#2c6187')
   }
   if(i!==9){
    const edge=x+w;block(c,edge-58,y,58,6,'#ffce32');
    for(let j=0;j<3;j++){
     const u=edge-50+j*16;
     for(let k=0;k<6;k++){block(c,u+k*2,y-18+k*2,4,4,'Y');block(c,u-k*2,y-18+k*2,4,4,'Y')}
    }
    if(gaps[i]>180){c.font='bold 18px monospace';c.fillStyle='#ffce32';c.fillText('×2',edge-58,y-32)}
   }else{
    const end=s.finish+offset;
    block(c,end,y-160,10,160,'#cadff1');block(c,end+10,y-152,100,48,'Y');
    c.fillStyle='#0b1923';c.font='bold 25px monospace';c.fillText('GOAL',end+26,y-119)
   }
  }
  for(const l of s.lights){
   let x=l.x+offset,y=l.y+Math.sin(t*5+l.x)*3;
   if(x<0||x>view+20)continue;
   if(l.taken){
    let v=(s.age-l.time)*3;
    if(v>1)continue;
    c.globalAlpha=1-v;
    for(let i=0;i<8;i++)block(c,x+Math.sin(i*.78)*v*44,y+Math.cos(i*.78)*v*44,5,5,'Y');
    c.globalAlpha=1;continue
   }
   const g=c.createRadialGradient(x,y,4,x,y,31);
   g.addColorStop(0,'#ffae19e0');g.addColorStop(1,'#ffce3200');c.fillStyle=g;c.fillRect(x-31,y-31,62,62);
   block(c,x-4,y-14,8,28,'Y');block(c,x-14,y-4,28,8,'Y');block(c,x-7,y-7,14,14,'Y');block(c,x-4,y-4,8,8,'W')
  }
  for(let i=1;i<=6;i++)block(c,left-35-i*9,s.y-8+Math.sin(t*17+i)*7,8-i,4,s.rescue?'#5adcff':'#ffb73099');
  if(s.rescue){c.strokeStyle='#73edff';c.lineWidth=3;c.beginPath();c.arc(left,s.y-22,42,0,Math.PI*2);c.stroke()}
  Pixels.cat(c,left,s.y,4.6,1,s.age*1000,s.grounded&&running);
  block(c,0,0,view,5,'#142640');block(c,0,0,view*Math.min(1,s.x/s.finish),5,'#ffce32')
 }
 function updateHud(){
  $('mailScore').textContent=sq(play.points)+' / 27';
  $('remaining').textContent='残り '+Math.ceil(Math.max(0,play.finish-play.x)/10)+' m';
 }
 function loop(now){
  if(!running||paused||activeDialog!=='courier')return;
  const dt=Math.min(.08,(now-stamp)/1000);stamp=now;
  const before=play.points,falls=play.falls;
  remainder+=dt;while(remainder>=1/120){physics(play,1/120);remainder-=1/120}
  if(before!==play.points)Score.fx('click');
  if(falls!==play.falls)Score.fx('guard');
  updateHud();draw(play);
  if(play.x>=play.finish){finish();return}
  frame=requestAnimationFrame(loop)
 }
 function jump(){
  if(!running){startRun();return}
  if(paused){pause();return}
  if(leap(play))Score.fx('step')
 }
 function pause(){
  if(!running)return;
  paused=!paused;cancelAnimationFrame(frame);
  $('mailPause').innerHTML=paused?'再開':'一時停止';
  $('runTip').hidden=!paused;$('runTip').textContent='一時停止中';
  if(!paused){stamp=performance.now();frame=requestAnimationFrame(loop)}
 }
 function quit(){cancelAnimationFrame(frame);running=false;paused=false;Score.track('field');closeBox()}
 function finish(){
  running=false;Score.track('field');
  const pts=play.points,previous=Number(getJson(bestKey))||0,earned=pts>=9&&!has('bell');
  if(pts>previous)storeJSON(bestKey,pts);
  if(earned){done('bell');commit();radio('ヨルの首輪に小さな銀の鈴が増えた。走るたび、鈴の音に混じって誰かの笑い声がする。','cat')}
  Score.fx(earned?'win':'record');
  const note=earned?'銀の鈴を入手！　開戦時の共鳴 +15%':pts===27?'すべての光を届けた！':has('bell')?'銀の鈴はヨルの首輪で鳴っている。':'光を9つ集めて届けると、銀の鈴がもらえる。';
  panel('mailResult','NIGHT MAIL　 /　配達完了',pts===27?'夜空をまるごと、君に。':'ヨルが帰ってきた。','<p class="story">届いた光　'+pts+' / 27　　最高記録　'+Math.max(pts,previous)+' / 27<br>救助　'+play.falls+' 回</p><p class="loot gold">'+note+'</p>',
   [ok('街へ戻る',quit),option('もう一度走る',()=>open(),'','rewind')],quit)
 }
 function startRun(){
  if(running)return;
  running=true;paused=false;stamp=performance.now();remainder=0;
  $('runTip').hidden=true;$('mailPause').disabled=false;$('jump').innerHTML=icon('up')+'ジャンプ';
  $('jump').focus({preventScroll:true});Score.track('relay');frame=requestAnimationFrame(loop)
 }
 function open(){
  play=course();running=false;paused=false;
  panel('courier','SIDE STORY　 /　NIGHT MAIL','ヨルの夜便',
   '<p class="story">屋上を走って光を9つ届けよう。黄色い印でジャンプ。空中でもう一度跳べるよ。落ちても自動救助！</p>'+
   '<div class="mailHud"><b>'+icon('star')+' <span id="mailScore"></span></b><b id="remaining"></b><span>BEST '+sq(limit(Number(getJson(bestKey))||0,0,27))+'</span></div>'+
   '<div class="runway"><canvas id="roof" aria-label="黒猫が屋上を駆ける。タップまたはスペースで2段ジャンプ"></canvas><div id="runTip">タップ または Space でスタート</div></div>'+
   '<div class="runnerBtns"><button id="mailPause" class="ghost" disabled>一時停止</button><button class="primary" id="jump">'+icon('play')+'走る</button></div>'+
   '<p class="disclaimer">'+(has('bell')?'銀の鈴　装備中':'初回報酬　銀の鈴（開戦時の共鳴 +15%）')+'　／　約22秒</p>',[],quit);
  canvas=$('roof');canvas.width=view=innerWidth<=640?608:860;canvas.height=height;c=canvas.getContext('2d');
  scene.onload=()=>{if(!running&&activeDialog==='courier')draw(play)};
  scene.src='assets/incident-night/eclipse.webp';draw(play);updateHud();
  canvas.onclick=jump;$('mailPause').onclick=pause;$('jump').onclick=jump;
 }
 function keys(e){
  if(e.key===' '||e.key==='ArrowUp'||e.key==='Enter'&&e.target===$('heading')){e.preventDefault();if(!e.repeat)jump();return true}
  if(e.key.toLowerCase()==='p'){e.preventDefault();if(!e.repeat)pause();return true}
  return false
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running&&!paused)pause()});
 return {open,keys}
})();
