// The conversation remains independent of graphics, model loading and audio.
(() => {
  'use strict';
  const GAS_URL = "https://script.google.com/macros/s/AKfycbzPaHN3jrnX7q9enogJ8sj7zcH9v8Fv7bC1Qp3XdCDTOtX3BTcRjWfliYxLsmDgx0Ia/exec";
  const $ = id => document.getElementById(id);
  const garden = $('garden'), input = $('userInput'), send = $('sendButton');
  const reply = $('response'), panel = $('responseWrap');
  const notes = [
    '十分です。これ以上は月になりすぎます。',
    'ほのかな月味。ほぼ狙い通りです。',
    '潮の満ち引きには影響しない程度です。',
    'NASAへの連絡はまだ不要です。'
  ];
  const pick = lines => lines[Math.floor(Math.random()*lines.length)];
  const signal = (34 + Math.floor(Math.random() * 8)) + '%';
  $('moonPercent').textContent = signal;
  $('moonMeter').style.width = signal;
  $('moonNote').textContent = pick(notes);

  function status(label, title, text) {
    panel.hidden = false;
    $('statusText').textContent = label;
    $('responseMeta').textContent = title;
    reply.textContent = text;
    reply.scrollTop = 0;
    if (document.activeElement === input || document.activeElement === send || document.activeElement === $('chatForm')) {
      panel.scrollIntoView({block:'nearest'});
    }
  }
  function pulse(detail) {
    garden.dispatchEvent(new CustomEvent('lunar-message',{detail}));
  }
  async function launch(event) {
    event.preventDefault();
    if (send.disabled) return;
    const message = input.value.trim();
    if (!message) {
      input.setAttribute('aria-invalid','true');
      input.focus();
      status('月は待っています','送信前に','質問がまだ地球にあります。まず何か書いてください。');
      return;
    }
    input.removeAttribute('aria-invalid');
    if(document.activeElement === send) {
      // Keep keyboard focus when the submit button is temporarily disabled.
      $('chatForm').setAttribute('tabindex','-1');
      $('chatForm').focus({preventScroll:true});
    }
    send.disabled = true;
    send.setAttribute('aria-busy','true');
    $('sendLabel').textContent = '飛行中…';
    $('hideReply').hidden = true;
    status('月へ送信中','受信待ち','月に言葉を届けています…');
    pulse('launch');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),45000);
    let stage='connect';
    try {
      // Apps Script reads e.postData.contents. Keep the existing JSON body
      // but use a CORS-safelisted type so doPost does not require OPTIONS.
      const res = await fetch(GAS_URL,{
        method:'POST', headers:{'Content-Type':'text/plain;charset=UTF-8'},
        body:JSON.stringify({input:message}), signal:controller.signal
      });
      stage='HTTP '+res.status;
      if (!res.ok) throw new Error();
      stage='format';
      const data = await res.json();
      if (data?.error){
        const code=Number(data.error.code);
        stage='service'+(Number.isInteger(code)?' '+code:'');
        throw new Error();
      }
      const text = data?.candidates?.[0]?.content?.parts?.map(p=>p.text).filter(Boolean).join('\n')
        || data?.reply || data?.response || data?.text;
      if (typeof text !== 'string' || !text.trim()) {
        status('月の裏側です','返事が空でした','返事は月の裏側に隠れています。少し待ってから、もう一度お試しください。');
        pulse('lost');
      } else {
        status(pick(['月は既読です','地球回線 良好','低重力で待機中','猫は未確認です']),'月からの返事',text);
        pulse('reply');
      }
    } catch {
      if(controller.signal.aborted) stage='timeout';
      // Record only the failed stage, never a question or a server response.
      console.info('Talk to moon • chat',stage);
      const hint=stage==='timeout' ? '45秒以内に返事が届きませんでした。'
        : stage==='format' ? '月から届いた返事を読み取れませんでした。'
        : stage.startsWith('service') ? '応答サービスでエラーが起きました。'
        : '月との通信に失敗しました。';
      status('地球回線を確認中',stage==='timeout'?'時間切れ':'通信できませんでした',
        hint+'入力は残っています。少し待って、もう一度「月に投げる」を押してください。');
      pulse('lost');
    } finally {
      clearTimeout(timeout);
      send.disabled = false;
      send.removeAttribute('aria-busy');
      $('hideReply').hidden = false;
      if (document.activeElement === $('chatForm')) send.focus({preventScroll:true});
      $('sendLabel').textContent = '月に投げる';
    }
  }
  $('chatForm').addEventListener('submit',launch);
  input.addEventListener('keydown',e=>{
    if (!e.isComposing && (e.ctrlKey||e.metaKey) && e.key==='Enter') launch(e);
  });
  input.addEventListener('input',()=>input.removeAttribute('aria-invalid'));
  $('hideReply').onclick = () => {
    panel.hidden=true;
    $('statusText').textContent='月は既読です';
    input.focus();
  };
  send.disabled=false;
  if (location.protocol === 'file:') {
    for (const a of document.links) {
      if (a.protocol==='file:') a.href=new URL(a.getAttribute('href'),'https://demimomi.github.io/demimomi/');
    }
  }

  const menu=$('menu'), motion=$('motion'), view=$('view');
  const openMenu = state => menu.setAttribute('aria-expanded',String(state));
  menu.onclick=()=>openMenu(menu.getAttribute('aria-expanded')!=='true');
  document.addEventListener('click',e=>{if(!menu.contains(e.target))openMenu(false)});
  document.addEventListener('focusin',e=>{if(!e.target.closest('.topbar'))openMenu(false)});
  document.addEventListener('keydown',e=>{
    if (e.key!=='Escape') return;
    if (menu.getAttribute('aria-expanded')==='true') {
      openMenu(false);
      menu.focus();
    } else if (document.body.classList.contains('viewing')) view.click();
  });
  const label = (btn,name,text) => {
    btn.querySelector('use').setAttribute('href','#'+name);
    btn.querySelector('span').textContent=text;
  };
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function setMotion(run) {
    garden.classList.toggle('still',!run);
    label(motion,run?'pause':'play',run?'動きを止める':'動きを再開');
    garden.dispatchEvent(new Event('motion'));
  }
  setMotion(!reduce.matches);
  reduce.addEventListener('change',()=>setMotion(!reduce.matches));
  motion.onclick=()=>setMotion(garden.classList.contains('still'));
  let scroll=0;
  view.onclick=()=>{
    const full=!document.body.classList.contains('viewing');
    if(full) scroll=window.scrollY;
    document.body.classList.toggle('viewing',full);
    label(view,full?'close':'expand',full?'会話に戻る':'景色だけ見る');
    view.setAttribute('aria-pressed',String(full));
    garden.dispatchEvent(new Event('vista'));
    if(!full) window.scrollTo(0,scroll);
  };
  view.hidden=false;


  // An opt-in bed of filtered wind and sparse, slightly inharmonic suzu tones.
  const audio=$('audio');
  let ctx, master, chimes, audible=false;
  function bell(freq) {
    if(!audible||document.hidden) return;
    const t=ctx.currentTime;
    for(const [ratio,gain] of [[1,.034],[2.013,.009],[3.77,.004]]) {
      const o=ctx.createOscillator(), env=ctx.createGain();
      o.frequency.value=freq*ratio;
      env.gain.setValueAtTime(.00001,t);
      env.gain.exponentialRampToValueAtTime(gain,t+.05);
      env.gain.exponentialRampToValueAtTime(.00001,t+4.6);
      o.connect(env).connect(master);
      o.start(t);
      o.stop(t+4.7);
    }
  }
  function buildWind() {
    ctx=new AudioContext();
    master=ctx.createGain();
    master.gain.value=0;
    master.connect(ctx.destination);
    const wind=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), level=ctx.createGain();
    const buffer=ctx.createBuffer(1,ctx.sampleRate*7,ctx.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    filter.type='lowpass'; filter.frequency.value=570;
    const swell=ctx.createOscillator(), amount=ctx.createGain();
    swell.frequency.value=.084; amount.gain.value=175;
    swell.connect(amount).connect(filter.frequency);
    swell.start();
    wind.buffer=buffer; wind.loop=true;
    level.gain.value=.124;
    wind.connect(filter).connect(level).connect(master);
    wind.start();
  }
  if(window.AudioContext) audio.hidden=false;
  audio.onclick=async()=>{
    try {
      if(!ctx) buildWind();
      await ctx.resume();
      audible=!audible;
      master.gain.setTargetAtTime(audible?1:0,ctx.currentTime,.09);
      audio.setAttribute('aria-pressed',String(audible));
      audio.querySelector('span').textContent=audible?'音を消す':'音を出す';
      clearInterval(chimes);
      if(audible){
        bell(587.33);
        chimes=setInterval(()=>bell(pick([440,659.26,880,987.77,587.33])),16300);
      }
    } catch {audio.querySelector('span').textContent='音声を利用できません'}
  };
  garden.addEventListener('lunar-message',e=>{if(e.detail==='reply') bell(880)});
  document.addEventListener('visibilitychange',()=>{
    if(!ctx) return;
    if(document.hidden) ctx.suspend();
    else if(audible) ctx.resume().catch(()=>{});
  });
  // Keep the first paint, navigation and keyboard input independent of WebGL.
  if (!matchMedia('(forced-colors: active)').matches) {
    import('./garden.js?v=sumi1').then(m=>m.start(garden)).catch(()=>{});
  }
})();

