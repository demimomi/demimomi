'use strict';
// A miniature sequencer. All instruments and effects run locally after an explicit tap.
const Score=(()=>{
 let ctx,bus,clock,beat=0,at=0,song='title',on=false;
 const songs={
  title:[[50,46,53,48],[74,0,0,69,72,0,77,0,76,0,0,72,69,0,0,0,65,0,69,72,74,0,0,0,67,0,65,0,64,0,0,0],.23],
  field:[[50,48,46,45,50,53,43,45],[69,0,74,0,77,0,76,72,0,0,67,69,72,0,0,0,65,67,69,0,0,0,65,0,64,0,61,0,64,0,0,0],.186],
  relay:[[38,38,34,36],[74,0,69,74,77,0,76,0,74,0,69,72,0,69,65,0,70,0,65,70,74,0,72,0,67,0,72,76,79,0,76,0],.136],
  gate:[[38,34,31,33],[62,69,74,0,72,69,65,64,62,65,70,0,69,65,62,60,58,62,67,69,70,0,67,0,61,64,69,0,73,0,76,0],.12],
  ending:[[46,48,50,53],[65,0,69,0,72,0,0,0,67,0,76,0,72,0,0,0,69,0,74,0,77,0,81,0,79,0,77,0,0,0,0,0],.26]
 };
 function note(midi,t,dur,amp,wave='triangle',end){
  if(!on||!midi)return;
  const n=ctx.createOscillator(),g=ctx.createGain(),hz=m=>440*2**((m-69)/12);
  n.type=wave;n.frequency.setValueAtTime(hz(midi),t);
  if(end)n.frequency.exponentialRampToValueAtTime(hz(end),t+dur*.84);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.009);
  g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  n.connect(g);g.connect(bus);n.start(t);n.stop(t+dur+.02);
 }
 function loop(){
  if(!on||document.hidden||ctx.state!=='running')return;
  const [bass,lead,pace]=songs[song],fight=['gate','relay'].includes(song);
  if(at<ctx.currentTime)at=ctx.currentTime+.03;
  while(at<ctx.currentTime+.2){
   const i=beat%8, k=beat%lead.length, root=bass[Math.floor(beat/8)%bass.length];
   if(!i){note(root,at,pace*10,.085,'sine');note(root+7,at,pace*8,.024);note(root+12,at,pace*7,.028)}
   if(fight){note(root+[0,12,7,12,0,7,12,7][i],at,.2,.045,'sawtooth');if(!(i%2))note(i===4?65:44,at,.14,.11,'sine',24)}
   else if(i===3||i===6)note(root+19,at,.55,.022);
   note(lead[k],at,pace*3,.056);note(lead[k],at+pace*1.51,pace*3,.017,'sine');
   beat++;at+=pace;
  }
 }
 function fx(kind){
  if(!on||!ctx||document.hidden)return;
  const t=ctx.currentTime;
  const sounds={step:[43],click:[78,83],record:[74,81,86],level:[65,69,72,77],heal:[60,65,69,72],scan:[76,79,86],guard:[53,65],lose:[60,57,50,45],win:[62,65,69,74,77,81],link:[69,76,81,88],pulse:[55,62,67,74,79,86]};
  if(kind==='cat'){note(68,t,.17,.105,'triangle',78);note(78,t+.12,.38,.085,'triangle',67);return}
  if(kind==='hit'||kind==='burst'){note(kind==='hit'?65:88,t,.31,.115,'sawtooth',24);note(45,t,.35,.22,'sine',20);return}
  (sounds[kind]||sounds.click).forEach((n,i)=>note(n,t+i*(kind==='click'?.045:.083),kind==='step'?.055:kind==='click'?.1:.44,kind==='step'?.04:.11));
 }
 function track(s){if(s===song)return;song=s;beat=0;at=(ctx?.currentTime||0)+.1}
 async function toggle(){
  const button=document.getElementById('sound');
  try{
   if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();bus=ctx.createGain();bus.connect(ctx.destination)}
   if(!on)await ctx.resume();
   on=!on;clearInterval(clock);bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.setTargetAtTime(on?.42:0,ctx.currentTime,.02);
   if(on){at=ctx.currentTime+.12;loop();clock=setInterval(loop,75);fx('click')}
   button.setAttribute('aria-pressed',String(on));button.querySelector('b').textContent=on?'ON':'OFF';
   button.querySelector('i').outerHTML=icon(on?'sound':'mute');
  }catch{button.querySelector('b').textContent='利用不可';button.disabled=true}
 }
 document.addEventListener('visibilitychange',()=>{if(on){if(document.hidden)ctx.suspend().catch(()=>{});else ctx.resume().catch(()=>{})}});
 return {track,fx,toggle};
})();
