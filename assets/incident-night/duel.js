'use strict';
// Turn resolution is independent of rendering, frame rate and audio. A missed sync never loses a turn.
const Duel=(()=>{
 const patterns={
  relay:[['残響',10],['百鬼夜行',36,'heavy'],['ささやき',9],['狐火',13],['百鬼夜行',34,'heavy']],
  gate:[['黒い勅令',15],['収奪',12,'drain'],['王の裁定',48,'heavy'],['再帰の雨',17]],
  surge:[['満点の代償',54,'heavy'],['虚ろな拍手',19],['収奪',16,'drain'],['日蝕',60,'heavy'],['虚ろな拍手',18]]
 };
 const enemy=new Image();
 const commands=['scan','isolate','guard','heal','bond'];
 let pending=false,fx=null,sync=null,handle=0,prev=0,stage,context,frameWidth=1200,frameHeight=460;
 function preload(){if(!enemy.src)enemy.src='assets/incident-night/swarm.webp'}
 function create(type,s){
  const hp=type==='relay'?(s.veteran?158:118):(s.veteran?398:306);
  return {type,maxHp:hp,hp,turn:0,phase:1,phaseTurn:0,mark:false,charge:s.rifts.length*15+(s.done.includes('bell')?15:0),log:type==='relay'?'まずは解析で弱点を発見。大技の予告が出たら防御しよう。':'「一人、名簿から消せばいい。全員が帰ったことになる。」'}
 }
 function intent(s){
  const b=s.battle,pattern=patterns[b.phase===2?'surge':b.type];
  const [label,base,tag]=pattern[b.phaseTurn%pattern.length];
  return {label,hit:Math.round(base*(s.veteran?1.32:1)),heavy:tag==='heavy',drain:tag==='drain'}
 }
 function can(s,id){
  return id==='guard'||id==='scan'&&s.mp>=1||id==='isolate'&&s.mp>=2||id==='heal'&&s.patches>0&&s.hp<s.maxHp||id==='bond'&&s.battle.charge>=100
 }
 function power(s,id){
  const b=s.battle;
  return {scan:12+s.level*2+(s.choices.data==='local'?7:0),isolate:b.mark?34+s.level*4:10+s.level,guard:intent(s).heavy?16+s.level*2:0,heal:0,bond:47+s.evidence.length*3}[id]
 }
 function resolve(s,id,quality='none'){
  if(!can(s,id))return null;
  const b=s.battle,move=intent(s),guard=id==='guard',special=id==='bond',linked=id==='isolate'&&b.mark;
  let damage=power(s,id),heal=0,gain=18,loss=0,drain=0,shift=false,log='';
  if(id==='scan'){s.mp--;b.mark=true;log='解析成功。次の隔離が強化された'}
  if(id==='isolate'){
   s.mp-=2;b.mark=false;
   damage+=quality==='perfect'?16:quality==='auto'?8:0;
   gain=linked?27:14;
   log=quality==='perfect'?'完全同期！ 隔離の威力が上昇':quality==='auto'?'自動同期！ 追撃成功':linked?'弱点を狙って隔離':'隔離。先に解析すると威力アップ'
  }
  if(guard){
   s.mp=Math.min(s.maxMp,s.mp+3);gain=move.heavy?36:12;
   if(s.choices.data==='patch')heal=8;
   log=move.heavy?'反撃！ 大技を跳ね返した':'防御。MPを回復した'
  }
  if(id==='heal'){s.patches--;heal=55;log='回復パッチを使った'}
  if(special){b.charge=0;heal=22;gain=0;log='ヨルと共鳴！ 敵の行動を封じた'}
  const restored=Math.min(heal,s.maxHp-s.hp);
  s.hp+=restored;
  b.hp=Math.max(0,b.hp-damage);b.charge=Math.min(100,b.charge+gain);
  if(b.hp&&!special){
   loss=guard?Math.ceil(move.hit*.14):move.hit;
   if(move.drain&&!guard){drain=Math.min(2,s.mp);s.mp-=drain}
   s.hp=Math.max(0,s.hp-loss)
  }
  b.turn++;b.phaseTurn++;
  if(s.hp&&b.hp&&b.type==='gate'&&b.phase===1&&b.hp<=b.maxHp/2){shift=true;b.phase=2;b.phaseTurn=0}
  log+=[damage?'敵 −'+damage:'',restored?'回復 +'+restored:'',loss?'HP −'+loss:'',drain?'MP −'+drain:''].filter(Boolean).map(t=>'　'+t).join('');
  b.log=log;
  return {id,damage,restored,loss,drain,move,shift,quality,linked,win:b.hp===0,lose:s.hp===0};
 }
 function begin(type){st.battle=create(type,st);closeBox();save();setMode('battle');resume()}
 function resume(){
  const b=st.battle;
  pending=false;fx=null;sync=null;preload();cancelAnimationFrame(handle);Score.track(b.type);
  $('battle').innerHTML='<section class="duel-frame">'+
   '<div class="foe-hud"><div class="foe-info"><div class="foe-head"><span id="foe"></span><span id="foeHealth" class="mono"></span></div><div class="stat enemy"><div class="meter"><div></div></div></div></div>'+
   '<div id="forecast"></div></div>'+
   '<div id="arena"><canvas id="fighters" width="1200" height="460" aria-label="調査員と黒猫ヨルが屋上で敵と対峙している"></canvas><div id="cast" hidden></div><div id="beat" hidden>'+
    '<span>光が中央に来たら決定！</span><div class="rail"><div></div><i></i></div><button id="release" class="primary">'+icon('bolt')+'隔離を発動</button>'+
    '<div><button id="automatic">自動で発動</button><button id="cancelBeat">戻る</button></div></div></div>'+
   '<div class="logline"><span id="turn" class="mono"></span><p id="report" role="status" aria-live="polite"></p></div></section>'+
   '<section class="command-deck"><div class="combat-stats"><strong id="agentName">調査員 <span class="lv">LV. '+sq(st.level)+'</span></strong>'+
   '<div id="battleHp"></div><div id="charge"></div></div><div id="commands" aria-label="戦闘コマンド"></div>'+
   '<div class="battle-help"><span id="advice"></span><button id="retreat">'+icon('exit')+'退く</button></div></section>';
  stage=$('fighters');context=stage.getContext('2d');
  $('release').onclick=()=>trigger();
  $('automatic').onclick=()=>trigger(true);
  $('cancelBeat').onclick=cancel;
  $('retreat').onclick=retreatPrompt;
  render();camera(performance.now());Score.fx('scan');
 }
 function render(){
  const b=st.battle,move=intent(st),boss=b.type==='gate';
  $('foe').innerHTML=(boss?'報酬王':'群れの影')+' <small class="mono">'+(boss?b.phase===1?'REWARD KING':'OVERDRIVE':'SHADOW SWARM')+'</small>';
  $('battle').classList.toggle('enraged',b.phase===2);
  $('foeHealth').textContent=b.hp+' / '+b.maxHp;
  $('battle').querySelector('.enemy .meter div').style.width=b.hp/b.maxHp*100+'%';
  $('turn').textContent='TURN '+sq(b.turn+1);
  $('forecast').className=move.heavy?'danger':move.drain?'drain':'';
  $('forecast').innerHTML='<small>'+(move.heavy?'大技予告':'次の攻撃')+'</small><strong>'+move.label+'</strong><b>−'+move.hit+(move.drain?' / MP−2':'')+'</b>';
  $('battleHp').innerHTML=meters(st,true);
  $('charge').innerHTML='<div class="stat"><div><strong>'+icon('cat')+' 共鳴</strong><b>'+b.charge+'%</b></div><div class="meter"><div style="width:'+b.charge+'%"></div></div></div>';
  $('report').textContent=b.log;
  $('advice').textContent=move.heavy?'大技が来る！ 防御で反撃するか、共鳴で止めよう。':b.charge>=100?'共鳴が満タン。ヨルの力で敵の行動を止められる。':move.drain?'MPも狙われている。防御で吸収を防げる。':st.mp<2?'防御でMPを3回復できる。':b.mark?'弱点を発見！ 隔離で大ダメージを与えよう。':'解析 → 隔離の順で、強力な連携が発動する。';
  const opts=[
   ['focus','解析','MP 1　弱点発見'],
   ['isolate',b.mark?'隔離 ＋':'隔離',b.mark?'MP 2　連携発動':'MP 2　攻撃'],
   ['shield','防御',move.heavy?'反撃！ MP +3':'軽減　MP +3'],
   ['patch','パッチ ×'+st.patches,'HP +55'],
   ['cat','ヨルと共鳴','HP +22　敵を止める']
  ];
  $('commands').replaceChildren(...opts.map(([i,label,desc],n)=>{
   const id=commands[n],el=document.createElement('button');el.dataset.action=id;
   el.className='action'+(id==='bond'&&b.charge===100||id==='guard'&&move.heavy||id==='isolate'&&b.mark&&!move.heavy?' charged':'');
   el.innerHTML='<kbd>'+(n+1)+'</kbd>'+icon(i)+'<div><strong>'+label+'</strong><small>'+desc+'</small></div>';
   el.disabled=!can(st,id);
   const dmg=power(st,id);
   el.title=label+'　'+desc+(dmg?'　威力 '+dmg:'');
   el.onclick=()=>choose(id);
   return el
  }));
  lock(false)
 }
 function lock(on){
  for(const id of ['menu','journalBtn','retreat'])$(id).disabled=on;
  $('commands').inert=on;$('commands').classList.toggle('waiting',on)
 }
 function choose(id){
  if(mode!=='battle'||pending||sync||layer.open||!can(st,id))return;
  if(id==='isolate'&&st.battle.mark){
   if(autoSync||!motion){act(id,'auto');return}
   sync={at:performance.now()};lock(true);$('beat').hidden=false;
   $('release').focus({preventScroll:true});Score.fx('scan');return
  }
  act(id)
 }
 const slider=t=>1-Math.abs(1-((t-sync.at)/1150%2));
 function trigger(auto=false){
  if(!sync)return;
  const d=Math.abs(slider(performance.now())-.5);
  sync=null;$('beat').hidden=true;act('isolate',auto?'auto':d<=.145?'perfect':'none')
 }
 function cancel(){sync=null;$('beat').hidden=true;lock(false);$('commands').querySelector('[data-action=isolate]').focus({preventScroll:true})}
 function key(e){
  if(sync){
   if(e.key==='Escape'){e.preventDefault();cancel()}
   if((e.key===' '||e.key==='Enter')&&!['automatic','cancelBeat'].includes(e.target.id)){e.preventDefault();trigger()}
  }else if(/^[1-5]$/.test(e.key)){e.preventDefault();choose(commands[+e.key-1])}
 }
 function cast(text){
  $('cast').textContent=text;$('cast').hidden=!text;
 }
 function act(id,quality){
  const b=st.battle,result=resolve(st,id,quality);if(!result)return;
  pending=true;lock(true);const span=motion?(id==='bond'?1280:890):120;
  fx={...result,start:performance.now(),span};
  const label=quality==='perfect'?'完全同期！':id==='guard'&&result.move.heavy?'反撃！':id==='bond'?'ヨルと共鳴':result.linked?'連携隔離':id==='heal'?'修復':id==='guard'?'防御':'';
  cast(label);
  Score.fx(({scan:'scan',isolate:'burst',guard:'guard',heal:'heal',bond:'pulse'})[id]);
  if(motion&&result.loss)setTimeout(()=>{if(fx)Score.fx('hit')},span*.58);
  setTimeout(()=>{
   pending=false;fx=null;cast('');lock(false);
   if(result.lose){leave(true);return}
   if(result.win){win(b.type);return}
   save();render();
   if(result.shift){
    Score.fx('burst');
    say(null,'PHASE 02　 /　報酬王・暴走','「あと一人で、満点だった」',
     '王冠が割れた。中から、千人分の試験の終了音が鳴り響く。\n\n初手は大技「満点の代償」。防御で跳ね返すか、共鳴で封じよう。',[ok('最後まで見届ける')],null)
   }
  },span)
 }
 function retreatPrompt(){
  if(pending||sync)return;
  panel('small','RETREAT','休憩所まで退きますか？','<p class="story">信頼が5下がり、敵のHPは元に戻ります。入手した記録と装備は残ります。</p>',[ok('戦闘を続ける'),option('退いて全回復する',()=>leave(false),'','exit')])
 }
 function toField(){
  closeBox();cancelAnimationFrame(handle);setMode('field');Score.track('field');
  $('battle').replaceChildren();Field.reset();$('world').focus({preventScroll:true})
 }
 function leave(defeat){
  st.battle=null;st.x=24;st.y=22;st.hp=st.maxHp;st.mp=st.maxMp;trust(defeat?-10:-5);
  toField();commit();hint();Score.fx('lose');
  say('engineer','RETRY　 /　休憩所',defeat?'倒れた先にも、帰る場所はある。':'小休止も、作戦のうち。',
   '「おつかれさま。はい、あったかいの」\n\nHP・MPは全回復。信頼 −'+(defeat?10:5)+'。記録と装備はそのまま。大技は防御で反撃できるよ。',
   [ok('もう一度向かう',()=>{closeBox();Field.visit(aimId())}),option('街に戻る',closeBox)])
 }
 function win(type){
  st.battle=null;done(type);toField();Score.fx('win');
  if(type==='relay'){
   st.patches++;receive(1,20,'回復パッチ +1','狐の面が割れた瞬間、「橋を消さないで」と声がした。データ聖堂に声の主の記録があるかも。')
  }else{
   gain(35);st.verdict=true;commit();verdict()
  }
 }

 // The characters and effects share arena coordinates, independent of CSS pixel density.
 function ring(x,y,r,color,stroke=4){
  if(r<1)return;
  context.strokeStyle=color;context.lineWidth=stroke;context.beginPath();
  context.arc(x,y,r,0,Math.PI*2);context.stroke()
 }
 function glow(x,y,r,col){
  const a=context.createRadialGradient(x,y,2,x,y,r);
  a.addColorStop(0,col);a.addColorStop(1,'rgba(0,0,0,0)');
  context.fillStyle=a;context.fillRect(x-r,y-r,2*r,2*r)
 }
 function number(text,x,y,col,size=43){
  context.font='900 '+size+'px monospace';context.textAlign='center';context.lineWidth=8;context.strokeStyle='#060919';
  context.strokeText(text,x,y);context.fillStyle=col;context.fillText(text,x,y)
 }
 function blast(p,startX,endX,y,col,kind){
  if(p<0||p>=1)return;
  const c=context,d=endX-startX,r=Math.min(p/.48,1),x=startX+d*r;
  c.save();
  c.globalAlpha=Math.min(1,(1-p)*3);
  if(p<.65){
   c.strokeStyle=col;c.lineWidth=4;c.beginPath();
   for(let i=0;i<=32;i++){
    let f=r*i/32;
    c.lineTo(startX+d*f,y+Math.sin(f*43)*Math.sin(f*Math.PI)*13)
   }
   c.stroke();glow(x,y,70,col);ring(x,y,20,'#fff7dd');
   if(kind==='bond')for(let i=0;i<4;i++)ring(x,y,(i*8+14),'#ffce3c',2)
  }
  if(p>.38){
   const k=(p-.38)/.62;
   glow(endX,y,120,col);ring(endX,y,135*k,col);
   for(let i=0;i<34;i++){
    const a=i*2.4,r2=(64+i%6*26)*k;
    Pixels.block(c,endX+Math.cos(a)*r2,y+Math.sin(a)*r2,4+(i%3)*3,5+i%4,i%2?col:'#fffce0')
   }
  }
  c.restore()
 }
 function camera(now){
  if(mode!=='battle'||!st.battle)return;
  handle=requestAnimationFrame(camera);
  if(document.hidden||layer.open||now-prev<(fx||sync?14:30))return;
  if(!fx&&!sync&&!motion&&now-prev<220)return;
  prev=now;
  const rect=stage.getBoundingClientRect(),desired=Math.round(frameHeight*rect.width/(rect.height||1));
  if(desired<300||desired>5200)return;
  if(stage.width!==desired||frameWidth!==desired){frameWidth=desired;stage.width=frameWidth}
  const c=context,w=frameWidth,h=frameHeight,b=st.battle,boss=b.type==='gate';
  const t=motion?now:0,p=fx&&motion?limit((now-fx.start)/fx.span,0,1):0;
  const strike=fx?.damage?Math.max(0,Math.sin(Math.min(1,p*2.7)*Math.PI)):0;
  const hurt=fx?.loss&&p>.68?Math.sin((p-.68)*Math.PI/.32):0;
  const height=Math.min(boss?341:287,w*.43);
  const ex=w*.76+strike*12,ey=h*(boss?.46:.474)+Math.sin(t/490)*9;
  const heroX=w*(w<900?.238:.207)+strike*43-hurt*18,base=h*.88;
  const size=Math.min(8,w/106),center=base-12*size;
  const catX=heroX+size*13+(fx?.id==='bond'?strike*100:0);
  c.clearRect(0,0,w,h);c.imageSmoothingEnabled=false;
  if(b.phase===2){c.fillStyle='#a913351f';c.fillRect(0,0,w,h)}
  if(t){
   for(let i=0;i<64;i++){
    const x=(i*391.23+w-(t*.081)%w)%w,y=(i*159+t*.41)%h;
    Pixels.block(c,x,y,1,12,'#d1eeff70');
   }
  }
  const hot=intent(st).heavy||b.phase===2;
  const color=hot?'#ff3643':boss?'#ffd033':'#bc69ff';
  
  Pixels.shadow(c,ex,base-6,height*.46);
  glow(ex,ey,height*.85,color+'d8');
  c.save();c.translate(ex,ey);c.rotate(t*(boss?.00042:-.00026));
  c.setLineDash([28,9,3,12]);ring(0,0,height*.51,color,3);
  c.setLineDash([3,10]);ring(0,0,height*.56,color+'a8',7);c.restore();
  if(enemy.complete&&enemy.naturalWidth){
   const sw=boss?660:570,sh=boss?620:550;
   const wide=height*sw/sh;
   c.save();c.globalAlpha=fx?.win?Math.max(0,1-p*1.1):1;
   c.drawImage(enemy,boss?580:0,boss?0:48,sw,sh,Math.round(ex-wide/2),Math.round(ey-height/2),Math.ceil(wide),height);
   c.restore()
  }else{
   ring(ex,ey,54,'#fff1d2',6);glow(ex,ey,95,color);ring(ex,ey,18,color,24)
  }
  if(b.mark&&!fx?.win){
   const len=height*.47;
   for(let i=0;i<4;i++){
    c.save();c.translate(ex,ey);c.rotate(i*Math.PI/2);c.strokeStyle='#83fcff';c.lineWidth=5;
    c.beginPath();c.moveTo(len,len-30);c.lineTo(len,len);c.lineTo(len-30,len);c.stroke();c.restore()
   }
  }
  Pixels.shadow(c,heroX,base,10*size);Pixels.shadow(c,catX,base+6,6*size);
  if(b.charge>=100)glow(catX,base-30,90,'#ffcf35cc');
  Pixels.human(c,heroX,base+Math.round(Math.sin(t/341)*1.9),size,1,strike>.1?1:0,t);
  Pixels.cat(c,catX,base+6,size*.8,1,t,fx?.id==='bond');
  if(fx&&motion){
   const powerColor=fx.id==='bond'?'#ffcc29':fx.id==='isolate'?'#fbe163':'#54ffff';
   if(fx.damage)blast(p*1.78,fx.id==='bond'?catX:heroX,ex,center-13,powerColor,fx.id);
   if(fx.loss)blast((p-.5)*2,ex,heroX,center,fx.move.heavy?'#ff4532':'#ff72bd','foe');
   if(fx.id==='guard'||fx.restored)ring(heroX,center,109+Math.sin(p*3.14)*17,fx.id==='guard'?'#57edff':'#75ffc4',6);
   const zoom=w<920?52:43;
   if(p>.21&&fx.damage)number('−'+fx.damage,ex,ey-65-(p-.2)*82,powerColor,zoom);
   if(fx.loss&&p>.68)number('−'+fx.loss,heroX+44,center-28-(p-.65)*160,'#ff95a4',zoom);
   if(fx.restored&&p<.68)number('+'+fx.restored,heroX,center-p*170,'#83ffd7',zoom)
  }
  if(sync)$('beat').querySelector('.rail i').style.left=(100*slider(now))+'%';
 }
 return {preload,create,can,intent,power,resolve,begin,resume,busy:()=>pending||!!sync,key,retreatPrompt}
})();
