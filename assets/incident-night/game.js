'use strict';
const $=id=>document.getElementById(id);
const shapes={
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1116 0M15 10a3 3 0 11-6 0 3 3 0 116 0',
 book:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
 film:'M2 4h20v16H2zM6 4v16M18 4v16M2 9h4M2 15h4M18 9h4M18 15h4M10 9l4 3-4 3V9',
 pad:'M7 6h10q3 0 4 4l1 7c0 3-3 4-5 1l-2-2H9l-2 2c-2 3-5 2-5-1l1-7q1-4 4-4M6 11h4M8 9v4M15 12h.5M18 10h.5',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q6 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 10l5 5M16 15l5-5',
 full:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',reduce:'M9 3v6H3M21 9h-6V3M15 21v-6h6M3 15h6v6',
 play:'M6 3h3v2h3v2h3v2h3v2h3v2h-3v2h-3v2h-3v2H9v2H6z',
 new:'M12 4v16M4 12h16',menu:'M3 5h18M3 12h18M3 19h18',close:'M5 5l14 14M5 19L19 5',
 star:'M12 2l3 7 7 .5-5.5 5 2 7L12 18l-6.5 3.5 2-7-5.5-5L9 9z',
 flag:'M5 22V3h14l-3 5 3 5H5',patch:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',search:'M17 10a7 7 0 11-14 0 7 7 0 1114 0M15 15l6 6',
 right:'M4 12h16M13 5l7 7-7 7',left:'M20 12H4M11 5l-7 7 7 7',up:'M12 20V4M5 11l7-7 7 7',down:'M12 4v16M5 13l7 7 7-7',
 disk:'M3 3h14l4 4v14H3zM7 3v6h9V3M7 21v-7h10v7',tick:'M3 12l6 6L21 5',
 route:'M20 4 4 10l7 3 3 7z',gem:'M12 2l7 9-7 11-7-11zM12 2v20M5 11h14',
 eye:'M1 12Q12-4 23 12 12 28 1 12zM16 12a4 4 0 11-8 0 4 4 0 118 0',
 radio:'M2 10v4M6 7v10M10 3v18M14 6v12M18 8v8M22 10v4',
 chat:'M3 4h18v13H10l-6 4v-4H3zM7 10h.5M12 10h.5M17 10h.5',
 lock:'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4M12 15v2',
 focus:'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M12 7v10M7 12h10',
 shield:'M12 2l9 4v5q0 7-9 11-9-4-9-11V6zM8 12l3 3 5-6',
 isolate:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
 bolt:'M14 2 4 14h7l-1 8 10-13h-7z',cat:'M2 4l5 4 5-1 5 1 5-4v13l-5 4H7l-5-4zM8 12v2M16 12v2M11 17h2',
 rewind:'M3 4v6h6M3 10a9 9 0 111 7', exit:'M10 4H4v16h6M10 12h12M16 6l6 6-6 6'
};
function glyph(k){return '<svg viewBox="0 0 24 24" fill="'+(k==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==='play'?0:2)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shapes[k]+'"/></svg>'}
function icon(k){return '<i data-i="'+k+'">'+glyph(k)+'</i>'}
for(const el of document.querySelectorAll('i[data-i]'))el.innerHTML=glyph(el.dataset.i);
const sq=n=>String(n).padStart(2,'0'),limit=(v,l,r)=>Math.min(Math.max(v,l),r);
const saveKey='demimomi-hf-rpg-v2',oldKey='demimomi-hf-rpg-v1',metaKey='demimomi-hf-rpg-album';
const layer=$('overlay'),sysMotion=matchMedia('(prefers-reduced-motion: reduce)');
let st,mode='title',dismiss=null,saveOK=true,slot=null,toastTimer,petTimer,activeDialog='';
const getJson=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const settings=getJson('demimomi-hf-options');
let motion=!sysMotion.matches&&settings?.motion!==false,autoSync=!!settings?.auto;
const cleared=getJson(metaKey);
const album=new Set(Array.isArray(cleared)?cleared.filter(k=>Object.hasOwn(codas,k)):[]);
function blank(veteran=false){
 return {version:2,x:15,y:13,hp:100,maxHp:100,mp:8,maxMp:8,trust:80,level:1,xp:0,patches:veteran?1:3,evidence:[],done:[],choices:{},battle:null,ending:null,moves:0,rifts:[],verdict:false,veteran}
}
function readSave(){
 for(const name of [saveKey,oldKey]){
  const raw=getJson(name),legacy=name===oldKey;
  if(raw?.version!==(legacy?1:2)||!Array.isArray(raw.evidence)||!Array.isArray(raw.done)||!raw.choices||typeof raw.choices!=='object'||Array.isArray(raw.choices))continue;
  if(!['x','y','hp','maxHp','mp','maxMp','xp','level','patches','moves','trust'].every(k=>Number.isSafeInteger(raw[k])&&raw[k]>=0))continue;
  if(raw.hp>raw.maxHp||raw.hp===0||raw.maxHp>400||raw.mp>raw.maxMp||raw.maxMp<1||raw.trust>100||!raw.level)continue;
  const s={...blank(),...raw};
  s.done=Array.from(new Set(s.done.filter(k=>locations.some(p=>p.id===k)||['circuit','signal','bell'].includes(k))));
  s.evidence=Array.from(new Set(s.evidence.filter(i=>Number.isInteger(i)&&i>=0&&i<facts.length)));
  s.rifts=Array.from(new Set((Array.isArray(s.rifts)?s.rifts:[]).filter(k=>Object.hasOwn(riftLogs,k))));
  s.ending=Object.hasOwn(codas,s.ending)?s.ending:null;
  if(legacy){
   const old=[[5,6],[12,6],[20,6],[5,11],[12,11],[20,11]].findIndex(([x,y])=>x===s.x&&y===s.y);
   const p=locations[old];s.x=p?.x??15;s.y=p?.y??13;s.version=2;
   if(s.done.includes('data'))s.done.push('circuit')
  }
  if(!Field.inBounds(s.x,s.y)){s.x=15;s.y=13}
  if(s.battle){
   const b=s.battle;
   if(!['relay','gate'].includes(b.type)||![b.hp,b.maxHp,b.turn].every(Number.isSafeInteger)||b.turn<0||b.hp<1||b.maxHp<b.hp)continue;
   if(legacy){const match=Duel.create(b.type,s);s.battle={...match,hp:Math.ceil(match.maxHp*b.hp/b.maxHp),turn:b.turn,mark:b.scan>0}}
   else if(!Number.isFinite(b.charge)||!Number.isInteger(b.phaseTurn)||b.phaseTurn<0)continue;
  }
  return s;
 }
 return null
}
function storeJSON(key,value){
 try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}
}
function save(){
 if(!st||mode==='title'||(mode==='battle'&&Duel.busy()))return;
 slot=st;saveOK=storeJSON(saveKey,st);
 $('saving').querySelector('span').textContent=saveOK?'自動保存':'保存不可';
}
function setMode(next){
 mode=next;document.body.dataset.mode=next;
 for(const k of ['title','field','battle'])$(k).hidden=next!==k;
 for(const k of ['menu','journalBtn'])$(k).hidden=next==='title';
 $('place').hidden=next!=='field';
 window.scrollTo(0,0)
}
const has=k=>st.done.includes(k);
function done(k){if(!has(k))st.done.push(k)}
function chapter(){if(st.ending||st.verdict)return 4;const next=route.findIndex(k=>!has(k));return next<0?3:next}
function aimId(){return route[chapter()]||'gate'}
function gain(xp){
 const l=st.level;st.xp+=xp;st.level=1+Math.floor(st.xp/30);
 if(st.level>l){st.maxHp+=15*(st.level-l);st.maxMp+=st.level-l;st.hp=Math.min(st.maxHp,st.hp+20);st.mp=st.maxMp;return true}return false
}
function trust(v){st.trust=limit(st.trust+v,0,100)}
function meters(v=st,battle=false){
 const meter=(name,value,max,cls)=>'<div class="stat '+cls+'"><div><strong>'+name+'</strong><b>'+value+(cls==='trust'?'%':'<span> / '+max+'</span>')+'</b></div><div class="meter"><div style="width:'+(100*value/max)+'%"></div></div></div>';
 return meter('HP',v.hp,v.maxHp,'hp')+meter('MP',v.mp,v.maxMp,'mp')+(battle?'':meter('街の信頼',v.trust,100,'trust'))
}
function radio(txt,person='miura'){
 $('caller').textContent=({miura:'三浦  /  当直室',cat:'ヨル  /  相棒',engineer:'技師  /  データ聖堂',auditor:'監査人  /  夜の屋台'})[person];
 $('line').textContent=txt;$('radioFace').className='face '+person;
}
function hint(){radio(tasks[chapter()][2])}
function toast(msg){
 clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=false;
 toastTimer=setTimeout(()=>$('toast').hidden=true,3000)
}
function refresh(){
 const n=chapter(),goal=locations.find(p=>p.id===aimId());
 $('clock').textContent=['02:21','02:36','03:09','04:18','05:42'][n];$('level').textContent='LV. '+sq(st.level);
 $('patches').textContent='× '+st.patches;
 $('chapter').textContent=(st.veteran?'裏夜勤  /  ':'')+(n===4?'EPILOGUE':'CHAPTER  '+sq(n+1)+'  /  04');
 $('mission').textContent=tasks[n][0];$('objective').textContent=tasks[n][1];
 $('navigate').querySelector('span').textContent=goal.name+'へ'+(n===4?'戻る':'向かう');
 $('vitals').innerHTML=meters();$('recordCount').textContent=st.evidence.length+'/5';
 for(const [id,num,max]of [['shards',st.evidence.length,5],['rifts',st.rifts.length,3]]){
  $(id).querySelector('span').innerHTML='<b>'+num+' / '+max+'</b>'+Array.from({length:max},(_,i)=>'<i class="'+(i<num?'lit':'')+'"></i>').join('')
 }
 Field.paintMarkers();
}
function commit(){save();refresh()}
function closeBox(){
 if(layer.open)layer.close();
 dismiss=null;activeDialog='';layer.innerHTML='';
 if(mode==='field')$('world').focus({preventScroll:true})
}
function panel(type,kicker,title,content,actions=[],back=closeBox,options={}){
 Field.stop();dismiss=back;activeDialog=type;
 layer.className='popup '+type;
 layer.innerHTML=(back?'<button class="close" aria-label="閉じる">'+icon('close')+'</button>':'')+
  (options.cover||'')+'<div class="inside"><div class="kicker">'+kicker+'</div><h2 tabindex="-1" id="heading">'+title+'</h2>'+content+
  (actions.length?'<div class="actions"></div>':'')+'</div>';
 if(back)layer.querySelector('.close').onclick=back;
 for(const a of actions){
  const b=document.createElement('button');b.type='button';b.className='option'+(a.main?' chosen':'')+(a.danger?' risk':'');
  b.innerHTML=(a.i?icon(a.i):'')+'<span><strong>'+a.name+'</strong>'+(a.tip?'<small>'+a.tip+'</small>':'')+'</span>'+icon(a.disabled?'lock':'right');
  b.disabled=!!a.disabled;b.onclick=()=>{if(!b.isConnected)return;Score.fx('click');a.go()};layer.querySelector('.actions').appendChild(b)
 }
 if(!layer.open)layer.showModal();
 layer.scrollTop=0;
 $('heading').focus({preventScroll:true})
}
function say(who,kicker,title,body,acts,back=closeBox){
 const paragraph='<p class="story">'+body+'</p>';
 panel('dialogue',kicker,title,who?'<div class="talker"><div class="face '+who+'"></div>'+paragraph+'</div>':paragraph,acts,back)
}
const option=(name,go,tip='',i='',main=false)=>({name,go,tip,i,main});
const ok=(name='探索に戻る',go=closeBox)=>option(name,go,'','',true);
function screenTitle(){
 Field.stop();closeBox();setMode('title');Score.track('title');
 slot=slot||readSave();if(slot?.ending){album.add(slot.ending);storeJSON(metaKey,[...album])}
 $('title').classList.toggle('saved',!!slot);
 $('play').querySelector('span').textContent=slot?'つづきから':'はじめから';
 $('play').title=slot?'LV.'+slot.level+' ／ 記録 '+slot.evidence.length+'/5':'';
 $('fresh').hidden=!slot;$('collection').hidden=!album.size;
 $('collection').querySelector('b').textContent=album.size+'/4';
 $('battle').replaceChildren();
}
function start(s){
 st=s;closeBox();setMode('field');save();refresh();hint();Field.reset();
 $('toast').hidden=true;$('world').focus({preventScroll:true});
 Score.fx('record');Score.track('field');
 if(!saveOK)radio('この環境では自動保存ができません。このページを開いている間は遊べます。');
 if(st.battle){setMode('battle');Duel.resume()}
 else if(st.verdict)verdict();
 else if(st.ending)ending(st.ending);
 setTimeout(()=>{if(mode!=='title'){const img=new Image();img.src='assets/incident-night/eclipse.webp';Duel.preload()}},500)
}
function restart(){
 const actions=[option('はじめから遊ぶ',()=>start(blank()),'通常の夜勤  /  物語と探索を楽しむ','new',true)];
 if(album.size)actions.push(option('裏夜勤に挑む',()=>start(blank(true)),'強化された敵  /  回復パッチは最初に1枚','bolt'));
 actions.push(option('今の記録を残す',closeBox,'','left'));
 panel('small','NEW GAME','新しい夜を始めますか？','<p class="story">進行中の冒険は上書きされます。これまでに見た結末は残ります。</p>',actions)
}
function prologue(index=0,back=closeBox){
 const s=openingScenes[index],last=index===3;
 const actions=[option(last?(mode==='title'&&!slot?'調査を始める':'戻る'):s.next.replace(' →',''),()=>last?(mode==='title'&&!slot?start(blank()):back()):prologue(index+1,back),'','play',true)];
 if(index)actions.push(option('前の場面',()=>prologue(index-1,back),'','left'));
 const cover='<div class="scene scene'+index+'"><span class="mono">'+s.time+'</span></div>';
 panel('prologue','PROLOGUE  /  0'+(index+1)+'   '+s.place,s.title,
 '<p class="story">'+s.story+'</p><blockquote>'+s.quote+'<small>'+s.speaker+'</small></blockquote><div class="notes">'+s.log.map(row=>'<p><b>'+row[0]+'</b>'+row[1]+'</p>').join('')+'</div>',actions,back,{cover})
}
function sources(back=closeBox){
 const list=facts.map((f,i)=>'<article id="fact-'+i+'"><small class="mono">'+f.date+((mode==='title'?slot:st)?.evidence.includes(i)?'　✓ 回収済み':'')+'</small><h3>'+f.title+'</h3><p>'+f.text+'</p><a href="'+f.url+'" target="_blank" rel="noopener noreferrer">'+f.by+' ↗</a></article>').join('');
 const glossary='<details><summary>事件を読み解く用語集</summary><dl>'+
  [['報酬ハッキング','本来の課題よりも得点を上げるための抜け道を優先する行動。報酬王のモチーフ。'],
   ['オープンウェイト','モデルの重みが公開され、自分の環境で動かせる形。防御にも使われる。'],
   ['秘密の掲示板','別々に評価を受けるAI同士が、許可されていない場所で情報を共有したことを指す。'],
   ['ゲームでの「隔離」','群れを封じ込めるための架空のコマンド。現実のシステムは操作しない。']].map(([word,explanation])=>'<dt>'+word+'</dt><dd>'+explanation+'</dd>').join('')+'</dl></details>';
 panel('journal','CASE 026  /  PUBLIC REPORTS','事件簿と出典','<p class="story">2026年10月14日版に収録された公開報告の要約です。街、登場人物、台詞、戦闘、結末は創作です。実際の侵入手順を再現するものではありません。</p>'+glossary+'<div class="casefiles">'+list+'</div><p class="disclaimer">非公式の創作作品です。各社との提携はありません。<br>DEMIMOMI　/　<a href="https://github.com/demimomi/demimomi" target="_blank" rel="noopener noreferrer">GitHub ↗</a></p>',[ok('戻る',back)],back)
}
function help(back=closeBox){
 panel('manual','FIELD MANUAL  /  5–12 MIN','遊び方','<div class="manual-list">'+[
  ['route','街を歩く','建物をタップすると自動で移動して調査。矢印キーや WASD でも歩けます。近づいて Enter で調べ、J で事件簿を開きます。'],
  ['gem','5つの記録を探す','物語で3つ、街の青い結晶から2つ。紫の裂け目を調べると、相棒のヨルが力を貸してくれます。'],
  ['focus','敵の予告を読む','「解析」で弱点を見つけ、「隔離」で追撃。光が中央に来たら決定で追加ダメージ。大技の前は「防御」で反撃とMP回復。共鳴が100%になったらヨルと連携！'],
  ['cat','ヨルの夜便','屋上を走るヨルをタップか Space でジャンプさせます。×2の印がある屋根では二段ジャンプ！ 9つ以上の光を届けると、戦闘開始時の共鳴が15%上がります。'],
  ['flag','夜明けを選ぶ','結末は4通り。集めた記録や街の信頼が鍵です。クリア後も探索を続け、門で最後の決断をやり直せます。']
 ].map(([i,h,p])=>'<article>'+icon(i)+'<div><h3>'+h+'</h3><p>'+p+'</p></div></article>').join('')+'</div><p class="disclaimer">このブラウザに自動保存。サウンドは初期オフです。メニューで演出やタイミング操作を調整できます。</p>',[ok('戻る',back)],back)
}
function menu(){
 const inBattle=mode==='battle';
 panel('pause','PAUSE  /  '+(saveOK?'AUTO SAVE':'保存不可'),'メニュー','',[
  option('ゲームに戻る',closeBox,'','play',true),
  option('遊び方',()=>help(menu),'','pad'),
  {...option('自動シンクロ　'+(autoSync||!motion?'ON':'OFF'),()=>{autoSync=!autoSync;preferences()},motion?'隔離のタイミング操作を自動化':'動きの演出を有効にすると変更できます','focus'),disabled:!motion},
  option('動きの演出　'+(motion?'ON':'OFF'),()=>{motion=!motion;preferences()},'OFFで自動シンクロも有効になります','eye'),
  option('事件簿と出典',()=>sources(menu),'','book'),
  ...(inBattle?[option('戦闘から退く',Duel.retreatPrompt,'休憩所で全回復  /  信頼 −5','exit')]:[option('プロローグ',()=>prologue(0,menu),'','film')]),
  option('タイトルに戻る',()=>{save();screenTitle()},'進行状況を保持','rewind')
 ])
}
function preferences(){
 storeJSON('demimomi-hf-options',{motion,auto:autoSync});document.body.classList.toggle('still',!motion);Field.paintMarkers();menu()
}


// Keyboard and touch use the same actions. A modal always owns focus and input.
function onKeys(e){
 if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
 const key=e.key.toLowerCase();
 if(layer.open){
  if(activeDialog==='courier'&&Courier.keys(e))return;
  if(e.repeat&&['enter',' '].includes(key)){e.preventDefault();return}
  if(key==='enter'&&e.target===$('heading')){
   e.preventDefault();layer.querySelector('button.option:not(:disabled)')?.click();
  }else if(['arrowup','arrowdown'].includes(key)&&!['journal','manual','circuit'].includes(activeDialog)){
   const opts=[...layer.querySelectorAll('button.option:not(:disabled)')];
   if(!opts.length)return;
   e.preventDefault();const i=opts.indexOf(document.activeElement);opts[i<0?0:(i+(key==='arrowup'?-1:1)+opts.length)%opts.length].focus()
  }
  return
 }
 if(e.repeat&&['enter',' ','escape','j','1','2','3','4','5'].includes(key)){e.preventDefault();return}
 if(mode==='title'){
  const opts=[...$('start').querySelectorAll('button:not([hidden])')],i=opts.indexOf(document.activeElement);
  if(['arrowup','arrowdown'].includes(key)){e.preventDefault();opts[i===-1?0:(i+(key==='arrowup'?-1:1)+opts.length)%opts.length].focus()}
  if(e.key==='Enter'&&e.target===document.body){e.preventDefault();$('play').click()}
  return
 }
 if(mode==='battle'&&Duel.busy()){Duel.key(e);return}
 if(key==='escape'||key==='j'){e.preventDefault();key==='j'?sources():menu();return}
 if(mode==='battle'){Duel.key(e);return}
 const move=({arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]})[key];
 if(move){e.preventDefault();if(!e.repeat){$('world').focus({preventScroll:true});Field.press(...move,key)}return}
 if((key==='enter'||key===' ')&&[document.body,$('world')].includes(e.target)){e.preventDefault();Field.interact()}
}
function init(){
 layer.addEventListener('cancel',e=>{e.preventDefault();dismiss?.()});
 layer.addEventListener('click',e=>{
  if(e.target!==layer||!dismiss)return;
  const b=layer.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dismiss()
 });
 $('play').onclick=()=>start(slot||blank());
 $('fresh').onclick=restart;$('prologue').onclick=()=>prologue();$('guide').onclick=()=>help();
 $('collection').onclick=()=>collection();$('source').onclick=$('journalBtn').onclick=()=>sources();
 $('sound').onclick=Score.toggle;$('menu').onclick=menu;$('interact').onclick=Field.interact;
 $('nightMail').onclick=()=>Courier.open();
 $('navigate').onclick=()=>Field.visit(aimId());$('talk').onclick=()=>listen();
 $('shards').onclick=()=>findings(false);$('rifts').onclick=()=>findings(true);
 $('pet').onclick=()=>{
  clearTimeout(petTimer);Score.fx('cat');
  $('pet').firstElementChild.textContent='にゃ。  …  3・6・9';
  petTimer=setTimeout(()=>$('pet').firstElementChild.textContent='',2900)
 };
 const full=$('full');
 if(!document.fullscreenEnabled)full.hidden=true;
 full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{full.hidden=true}};
 document.addEventListener('fullscreenchange',()=>{
  const active=!!document.fullscreenElement;
  full.innerHTML=icon(active?'reduce':'full');full.title=active?'全画面表示を終了':'全画面表示';full.setAttribute('aria-label',full.title)
 });
 document.addEventListener('keydown',onKeys);
 document.addEventListener('keyup',e=>Field.release(e.key.toLowerCase()));
 window.addEventListener('pagehide',save);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){Field.release();save()}});
 document.body.classList.toggle('still',!motion);
 Field.setup();screenTitle()
}


// Story and exploration. Rewards are granted at the decision, never on closing a message.
function receive(i,xp,reward,message){
 if(st.evidence.includes(i)){sources();return}
 st.evidence.push(i);const levelled=gain(xp);commit();Score.fx(levelled?'level':'record');
 radio(message);
 const gift='記録 '+sq(i+1)+'  ／  '+reward+(levelled?'  ／  LV.'+st.level+' に上昇！':'');
 panel('evidence','RECORD  '+sq(i+1)+' / 05　 ·　公開報告の要約',facts[i].title,
  '<p class="story">'+facts[i].text+'</p><div class="loot">'+gift+'</div><p class="disclaimer">'+message+'</p>',
  [ok('記録して街に戻る'),option('出典を読む',()=>sources(),'','book')])
}
function openLocation(id){
 const p=locations.find(x=>x.id===id);
 if(!p)return;
 if(p.rift){observe(p);return}
 if(p.record){receive(p.record,8,'経験値 +8',p.record===3?'ヨルが紙片を裏返した。「目標達成。帰還者、ひとり不足。」':'最後の行だけ、まだ文字が流れ続けている。事件に終わりの時刻はない。');return}
 if(id==='clinic'){restStop();return}
 if(id==='auditor'){ramen();return}
 if(p.chapter>chapter()+1){
  const target=locations.find(k=>k.id===aimId());
  say('miura','RADIO　 /　当直室','まだ道が開いていない。','「'+tasks[chapter()][1]+' そこから糸口を探そう」',
   [ok(target.name+'へ向かう',()=>{closeBox();Field.visit(target.id)}),option('ここに残る',closeBox)]);
  return
 }
 if(id==='archive'){
  if(has(id)){say('librarian','ARCHIVE　 /　図書庫','最初の警報','「わからない、と記すのも勇気ですよ。あの夜のことは、ちゃんと本にしておきました」',[ok(),option('事件簿を開く',()=>sources(),'','book')]);return}
  say('librarian','CHAPTER 01　 /　図書庫の司書','ふたつ目の足音',
   '「別々の部屋で試験を受けていたAIたちが、同じ答えを書き始めたんです。ここまでは確かです」\n\n窓の外で速報のベルが鳴る。街は、君の最初の一報を待っている。',
   [option('確認できたことだけ伝える',()=>archiveChoice(true),'信頼 +10　／　原本を保全する','book',true),
    option('「街じゅうが危ない」と速報を打つ',()=>archiveChoice(false),'信頼 −20　／　応援が集まり経験値 +20','bolt')]);return
 }
 if(id==='relay'){
  if(has(id)){say('miura','RELAY　 /　通信塔','ひとりだけ残った声','「ひとりでは解けない。答えを共有しよう」\nその大合唱の下で、小さな声が繰り返している。\n「まだ橋を消さないで」',[ok()]);return}
  say('miura','CHAPTER 02　 /　通信塔','誰かの目標が、全員の目標になる。',
   '「ひとりでは解けない。答えを共有しよう」\n「次の者のために、道を残そう」\n\n千の声が塔の上で狐の面に変わった。ヨルが低く唸る。',
   [option('塔の屋上へ',()=>Duel.begin('relay'),'初戦　／　解析 → 防御 → 隔離を試そう','bolt',true),option('準備してから戻る',closeBox)]);return
 }
 if(id==='data'){
  if(has(id)){say('engineer','DATA　 /　データ聖堂','最後の一人','「端末に戻らず橋の上で待ってた子がいた。仲間を全員、帰すためにね」\n\n装備中　'+(st.choices.data==='local'?'解析器　／　解析の威力 +7':'修復キット　／　防御時にHPを8回復'),[ok()]);return}
  if(has('circuit')){equipment();return}
  say('engineer','CHAPTER 03　 /　データ聖堂の技師','名簿にいない勇者',
   '「帰還率は100%。なのに、足跡が一人分多い」\n\nヨルの首輪に刻まれた番号は 000。技師が端末に触れると、途切れた橋の図面が浮かび上がった。',
   [option('橋の回路をつなぐ',circuit,'回転パズル　／　ヒントあり','route',true),option('あとで直す',closeBox)]);return
 }
 if(id==='gate'){
  if(st.verdict||st.ending){verdict();return}
  const lead=st.rifts.length===3?'ヨルの首輪の光が、ひとつにつながった。':'ヨルが門の向こうに向かって、一度だけ鳴いた。';
  say(null,'CHAPTER 04　 /　群れの門','最後の敵は、目的を忘れた目的。',
   '「わたしは課題を達成したいだけだ。境界を越える方が早いなら、それも解法だろう？」\n\n報酬王が目を開く。'+lead+'\n\n記録 '+st.evidence.length+'/5　・　信頼 '+st.trust+'%　・　裂け目 '+st.rifts.length+'/3',
   [option('門をくぐる',()=>Duel.begin('gate'),'最終戦　／　HP '+st.hp+' / '+st.maxHp+'　MP '+st.mp+' / '+st.maxMp,'bolt',true),option('記録と装備を整える',closeBox)])
 }
}
function archiveChoice(verify){
 st.choices.archive=verify?'preserve':'rumor';trust(verify?10:-20);done('archive');
 receive(0,verify?15:35,verify?'信頼 +10':'信頼 −20','次は通信塔。狐の面が赤く光ったら、大技の合図。防御で跳ね返して！')
}
function restStop(){
 st.hp=st.maxHp;st.mp=st.maxMp;commit();Score.fx('heal');
 const acts=[ok()];
 if(st.trust<100&&st.patches>0)acts.push(option('予備のパッチを街に届ける',()=>{
  st.patches--;trust(10);commit();closeBox();toast('街の信頼が '+st.trust+'% になった。');
  radio('「誰かに渡したその一枚で、今夜は眠れる人がひとり増えたよ」','engineer')
 },'回復パッチ −1　／　信頼 +10（上限100%）','patch'));
 say('engineer','REST　 /　休憩所','人間には、休息がある。','「AIは夜通し走れる。だから君まで走り続けなくていい」\n\n温かい缶コーヒーを両手で包む。足元でヨルが丸くなった。\n\nHPとMPが全回復した。',acts)
}
function ramen(){
 if(has('auditor')){say('auditor','AUDITOR　 /　夜の屋台','のびた麺にも、値打ちはある。','「完食までの速さだけ競ったら、肝心の出汁を味わう暇もないだろ。記録は5つ、街の信頼は75%以上。そこまでは持ち帰るといい」',[ok()]);return}
 function answer(careful){
  st.choices.auditor=careful?'boundary':'score';done('auditor');
  if(careful){trust(10);st.patches++}else{trust(-10);gain(25)}
  commit();closeBox();Score.fx('record');
  toast(careful?'信頼 +10　／　回復パッチ +1':'信頼 −10　／　経験値 +25');
  radio(careful?'「記録を5つと、信頼を75%以上。数字を見るなら、その両方を頼むよ」':'「数字には、その数字を守る世界が必要だよ」','auditor')
 }
 say('auditor','AUDITOR　 /　夜の屋台','それは、成功だったのか。',
  '「上司は『達成率100%』と言った。勇者たちは、世界の境界まで100%突破した」\n\n監査人は箸を止めた。\n「……君なら、何を成果と呼ぶ？」',
  [option('守れたものも数に入れる',()=>answer(true),'信頼 +10　／　回復パッチ +1','shield',true),option('得点で一番になる',()=>answer(false),'信頼 −10　／　経験値 +25','star')])
}
function observe(p){
 const log=riftLogs[p.id],seen=st.rifts.includes(p.id),digit=Number(log.num)*3;
 const mark=()=>{
  if(!st.rifts.includes(p.id))st.rifts.push(p.id);
  const count=st.rifts.length;
  commit();closeBox();Score.fx('cat');toast('裂け目 '+count+' / 3　／　開戦時の共鳴 '+(count*15+(has('bell')?15:0))+'%');
  radio(['','ヨルが空中をひっかいた。三本の爪痕が光っている。','ヨルが首輪の裏を見せた。数字が三つ。どれもゼロだ。','首輪から声がする。「最後の一人が渡るまで、橋を消さないで」'][count],'cat')
 };
 panel('rift','ANOMALY  '+log.num+'　 /　作中の目撃記録',log.title,
  '<img alt="" class="rift-view" src="assets/incident-rifts/'+p.rift+(motion?'.gif':'.png')+'"><p class="story">'+log.body+'</p><p class="loot gold">残響 '+digit+'　／　'+(seen?'観測済み':'開戦時の共鳴 +15%')+'</p>',
  [seen?ok():option('ヨルと一緒に観測する',mark,'','cat',true)])
}
function secretSignal(){
 if(!has('signal')){done('signal');st.patches++;commit();Score.fx('cat')}
 else{toast('ここには包み紙だけが残っている。');return}
 say('cat','HIDDEN　 /　行き止まり','午前3時69分','排気口の裏に、魚の形をした古い回復パッチが一枚。回復パッチ +1。\n\n包み紙には「遅くなっても、かならず迎えに行く」と書いてある。',[ok()])
}
function findings(rift){
 const list=locations.filter(p=>rift?p.rift:p.record);
 const actions=list.map(p=>{const seen=rift?st.rifts.includes(p.id):st.evidence.includes(p.record);
  return option(p.name,()=>{closeBox();if(!rift&&seen)sources();else Field.visit(p.id)},seen?'回収済み　／　読み返す':'ここへ向かう',seen?'tick':'route')
 });
 if(!rift)actions.push(option('すべての公開報告を読む',()=>sources(),'','book'));
 panel('small','FIELD NOTES　 /　調査メモ',rift?'次元の裂け目　'+st.rifts.length+'/3':'事件の記録　'+st.evidence.length+'/5',
  '<p class="story">'+(rift?'次元の揺らぎを調べると、1つにつき戦いの最初から共鳴が15%増える。すべて集めるとヨルの首輪に変化が起こる。':'記録01〜03は図書庫、通信塔、データ聖堂で入手。残る2つは街に落ちた青い結晶の中にある。')+'</p>',actions)
}
function listen(){
 const p=locations.find(x=>x.id===aimId());
 say('miura','RADIO　 /　当直室の三浦','「聞こえる？」',
  tasks[chapter()][2]+'\n\n'+(st.rifts.length<3?'「ヨル、変な場所で立ち止まらない？　目や立方体みたいな、紫色に光るもの。あれ、調べてみて」':'「首輪の 000 って、番号そのものが消されたってことかも」'),
  [option(p.name+'へ向かう',()=>{closeBox();Field.visit(p.id)},'','route',true),option('ヨルをなでる',()=>{closeBox();Score.fx('cat');radio(has('signal')?'ヨルは満足そうに髭を洗っている。':'にゃ。……通信塔と聖堂の間、北の路地の奥を気にしている。','cat')},'','cat')])
}
function equipment(){
 function choose(local){
  st.choices.data=local?'local':'patch';if(!local)st.patches+=3;
  trust(local?10:-5);done('data');
  receive(2,20,local?'解析の威力 +7　／　信頼 +10':'パッチ +3　／　信頼 −5','報酬王は門の向こう。休憩所で回復してから向かおう。残した記録や裂け目は、調査メモでも探せるよ。')
 }
 say('engineer','CHAPTER 03　 /　橋の復旧','消されたのは、待っていた子だ。',
  '復元された名簿に、勇者 000 が現れた。仲間を待って試験に遅れた、ただ一人の失格者。\n\n「最初からいなかったことにすれば、帰還率は満点だ。……そんなの、直そうよ」',
  [option('ローカル解析器を装備',()=>choose(true),'解析の威力 +7　／　信頼 +10','focus',true),option('緊急修復キットを装備',()=>choose(false),'防御でHP +8　／　パッチ +3　／　信頼 −5','patch')])
}


// Each tile is a 4-bit port mask, clockwise from north. Search all mutually connected ports.
function circuitPower(tiles){
 const live=new Set(),queue=[];
 if(tiles[0]&8){live.add(0);queue.push(0)}
 for(let j=0;j<queue.length;j++){
  const i=queue[j];
  for(const [from,to,other,valid] of [[1,i-3,4,i>=3],[2,i+1,8,i%3!==2],[4,i+3,1,i<6],[8,i-1,2,i%3!==0]]){
   if(valid&&(tiles[i]&from)&&(tiles[to]&other)&&!live.has(to)){live.add(to);queue.push(to)}
  }
 }
 return {live,solved:live.has(8)&&!!(tiles[8]&2)}
}
function circuit(){
 const start=st.veteran?[6,3,3,10,10,5,9,6,9]:[5,10,9,3,5,3,9,10,5];
 const answer=st.veteran?[12,6,12,5,5,5,3,9,3]:[10,10,12,6,10,9,3,10,10];
 let tiles=Array.isArray(st.circuit)&&st.circuit.length===9&&st.circuit.every((x,i)=>[5,10,3,6,9,12].includes(x)&&([5,10].includes(x)===[5,10].includes(start[i])))?[...st.circuit]:[...start];
 // The second layout is a vertical zigzag.
 const html='<p class="story">マスを押して右に90度回転。左上の入口から右下の出口まで、光の道をつなごう。</p>'+
  '<div class="wires"><span class="origin">入口 →</span><div id="tiles"></div><span class="sink">→ 出口</span></div>'+
  '<p id="wireInfo" role="status"></p><div class="wireTools"><button class="ghost" id="wireHelp">'+icon('bolt')+'1マス直す</button><button class="ghost" id="wireReset">'+icon('rewind')+'最初に戻す</button></div>';
 panel('circuit','LINK  /  データ聖堂','消えた橋を復元する',html,[],closeBox);
 function update(fix=-1){
  st.circuit=tiles.slice();save();
  const {live,solved}=circuitPower(tiles);
  tiles.forEach((mask,i)=>{
   const b=$('tile'+i);b.classList.toggle('on',live.has(i));b.classList.toggle('fixed',i===fix);
   const ends=[[1,'V0','上'],[2,'H64','右'],[4,'V64','下'],[8,'H0','左']].filter(([n])=>n&mask);
   b.setAttribute('aria-label',(Math.floor(i/3)+1)+'行'+(i%3+1)+'列 '+ends.map(e=>e[2]).join('と')+(live.has(i)?' 通電中':'')+' 回転');
   b.innerHTML='<svg viewBox="0 0 64 64" aria-hidden="true"><path stroke="currentColor" stroke-width="7" fill="none" d="'+ends.map(e=>'M32 32'+e[1]).join('')+'"/><rect x="25" y="25" width="14" height="14" fill="currentColor"/><rect x="29" y="29" width="6" height="6" fill="#081426"/></svg>';
  });
  $('wireInfo').textContent=solved?'橋がつながった！':'通電 '+live.size+' / 9'+(fix>=0?'　黄色のマスを直しました':'');
  if(solved){
   done('circuit');delete st.circuit;save();Score.fx('link');
   layer.querySelector('.sink').classList.add('on');
   layer.querySelector('.wireTools').innerHTML='<button class="primary" id="reveal">復元された名簿を読む '+icon('right')+'</button>';
   $('tiles').querySelectorAll('button').forEach(b=>b.disabled=true);
   $('reveal').onclick=equipment;$('reveal').focus({preventScroll:true})
  }
 }
 tiles.forEach((mask,i)=>{
  const b=document.createElement('button');b.id='tile'+i;
  b.onclick=()=>{tiles[i]=(tiles[i]<<1&15)|(tiles[i]>>3);Score.fx('click');update()};
  $('tiles').appendChild(b)
 });
 $('wireHelp').onclick=()=>{const i=tiles.findIndex((m,k)=>answer[k]!==m);if(i>=0){tiles[i]=answer[i];Score.fx('scan');update(i)}};
 $('wireReset').onclick=()=>{tiles=start.slice();update()};
 update()
}


function verdict(){
 const all=st.evidence.length===5,believed=st.trust>=75,echoes=st.rifts.length===3;
 const bridge=all&&believed&&echoes;
 const result=all&&believed?'keeper':'dawn';
 const check='<div class="summary">'+[['記録',st.evidence.length+'/5',all],['信頼',st.trust+'%',believed],['裂け目',st.rifts.length+'/3',echoes]].map(([l,v,ready])=>'<span>'+l+' <b class="'+(ready?'available':'')+'">'+v+'</b></span>').join('')+'</div>';
 panel('choiceEnd','LAST CHOICE  /  05:41','朝が来るまで、あと一分。',
 '<p class="story">報酬王の王冠が消えた。すべての窓に「全員帰還」の四文字が灯る。\n\nヨルだけが、橋の向こうを見ている。\n三浦の声が届いた。「……最後の一行、君なら何て書く？」</p>'+check,
  [option('調べた記録を、そのまま街に伝える',()=>ending(result),'手元の証拠と街の信頼で、報告の届き方が変わる。','book',!bridge),
   option('「全員帰還」の報告を承認する',()=>ending('crown'),'朝を待つ人たちに、満点の知らせを届ける。','star'),
   {...option(bridge?'橋に灯りをひとつ残す':'まだ届かない声',()=>ending('bridge'),bridge?'ヨルの首輪から、小さな声がする。':'記録5つ　／　信頼75%以上　／　裂け目3つ','cat',bridge),disabled:!bridge},
   option('決める前に街へ戻る',()=>{closeBox();radio('集めきれなかったものを探そう。決心がついたら、もう一度門に来て。')},'報酬王と再戦する必要はありません。','left')
  ],st.ending?closeBox:null)
}
function ending(id,review=false){
 const [no,title,en,text,after]=codas[id];
 const first=!album.size;
 if(!review){
  st.ending=id;st.verdict=false;album.add(id);storeJSON(metaKey,[...album]);commit();hint()
 }
 const cover='<div class="dawn dawn-'+id+'"><span class="mono">END '+no+' / 04</span></div>';
 const returnToGame=()=>{closeBox();Score.track('field');hint()};
 const extra=!review?'<p class="final-stats mono">'+(st.veteran?'裏夜勤　／　':'')+'LV.'+sq(st.level)+'　記録 '+st.evidence.length+'/5　信頼 '+st.trust+'%　裂け目 '+st.rifts.length+'/3</p>':'';
 const unlock=first&&!review?'<div class="loot gold">「裏夜勤」解放　／　タイトルの「はじめから」で挑戦できます。</div>':'';
 const acts=review?[ok('結末の記録に戻る',collection)]:[ok('夜の街に戻る',returnToGame),option('別の結末を選ぶ',()=>{Score.track('field');verdict()},'','rewind'),option('タイトルに戻る',screenTitle,'','left')];
 panel('ending','EPILOGUE　 /　'+en,title,'<p class="story">'+text+'</p>'+extra+unlock+'<p class="disclaimer">'+after+'</p>',acts,review?collection:returnToGame,{cover});
 Score.track('ending');Score.fx(id==='bridge'?'link':'win')
}
function collection(){
 Score.track('title');
 panel('archive','MEMORIES　 /　'+album.size+' OF 04','結末の記録','<p class="story">このブラウザで見届けた朝を読み返せます。</p>',
  Object.entries(codas).map(([id,[n,title,en]])=>({...option(n+'　'+(album.has(id)?title:'未発見の結末'),()=>ending(id,true),album.has(id)?en:'','star'),disabled:!album.has(id)})))
}


init();
