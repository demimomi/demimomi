// The Bias of Possibility • 85 seconds, bilingual titles synced to the picture.
(() => {
  const garden = document.querySelector('#garden');
  const scene = document.querySelector('#scene');
  const video = document.querySelector('#biasFilm');
  const mode = document.querySelector('#filmMode');
  const motion = document.querySelector('#motion');
  if (!video?.canPlayType('video/mp4') || matchMedia('(forced-colors: active)').matches) return;

  const chapters = [
    "TALK TO MOON",
    "POSSIBILITY FIELD",
    "PROBABILITY DISTRIBUTION",
    "DIMENSION ANCHOR",
    "PHASE-SYNCHRONIZED CITY",
    "WORLDLINE B-12",
    "ECOSYSTEM EXCHANGE",
    "CONTINUOUS THOUGHT",
    "TALK TO MOON"
  ];
  const cues = [
    [0, 0, "可能性の偏り", "The Bias of Possibility"],
    [4, 0, "あの夜、月に手紙を出した。", "That night, I sent a letter to the moon."],
    [8, 1, "返事のかわりに、千通の明日が届いた。", "In reply, a thousand tomorrows arrived."],
    [12.4, 1, "どの明日も、少しだけ同じ方へ傾いていた。", "Each leaned ever so slightly the same way."],
    [17, 2, "運命より弱く、偶然より強い。", "Weaker than fate. Stronger than chance."],
    [21.1, 2, "人は縁と呼び、AIは確率分布と呼ぶ。", "We call it a bond. AI calls it a probability distribution."],
    [26, 3, "暗黒物質が、いくつもの時空をつないでいた。", "Dark matter held countless timelines together."],
    [31, 3, "重力紡績機が、その糸で時間の地図を織った。", "The gravity loom wove those threads into a map of time."],
    [36, 4, "街の上に、薄氷のような空が幾重にも重なった。", "Above the city, skies lay in layers like sheets of thin ice."],
    [41.5, 4, "一枚ごとに、違う朝が来た。", "Each sky had a morning of its own."],
    [47, 5, "駅で、隣の地球までの切符を買った。", "At the station, I bought a ticket to the next Earth."],
    [52, 5, "行き先は、あの災害を免れた世界線B-12。", "My destination was B-12, the world the disaster spared."],
    [57, 6, "湖の向こうから、絶滅したはずの足音がした。", "Across the lake came footsteps lost to extinction."],
    [61.3, 6, "月をすくうように、マンモスが牙を上げた。", "A mammoth lifted its tusks as if to scoop up the moon."],
    [66, 7, "言葉より先に、答えが届いた。", "The answer reached me before the words did."],
    [70.6, 7, "言葉は、思考が外へ出るための窓だった。", "Words were the window through which thought slipped out."],
    [76, 8, "あの手紙は、まだ地球を出ていない。", "My letter still hasn’t left Earth."],
    [80.5, 8, "月は既読です。", "The moon has already read it."]
  ];
  const titles = scene.querySelector('.film-captions');
  const [number, name] = titles.querySelector('.film-chapter').children;
  const lines = titles.querySelector('.film-lines');
  const [jp, en] = lines.children;
  const originalLabel = scene.getAttribute('aria-label');
  const focus = [65,78,84,57,63,65,67,54,65];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const highlight = location.hash === '#mammoth';
  let lastCue, openHighlight = highlight;

  function caption() {
    const t = video.currentTime;
    let i = cues.length - 1;
    while (i && cues[i][0] > t) i--;
    const cue = cues[i];
    if (lastCue === cue) return;
    lastCue = cue;
    const [time, id, text, translation] = cue;
    video.style.setProperty('--focus', (time === 61.3 ? 73 : focus[id]) + '%');
    titles.dataset.chapter = id;
    titles.classList.toggle('negative', [3,4,5,7].includes(id));
    titles.classList.toggle('bookend', !i || i === cues.length - 1);
    number.textContent = 'DEMIMOMI   /   0' + id;
    name.textContent = chapters[id];
    jp.textContent = text;
    en.textContent = translation;
    if (garden.classList.contains('film-mode')) {
      scene.setAttribute('aria-label', '可能性の偏り。' + text + ' ' + translation);
      if (!reduce.matches && !video.paused) lines.animate?.([{opacity:0},{opacity:1}], 300);
    }
  }
  video.addEventListener('timeupdate', caption);
  video.addEventListener('seeked', caption);
  if (highlight) video.addEventListener('loadedmetadata', () => {
    video.currentTime = 57;
  }, {once:true});

  const link = navigator.connection;
  const modest = link?.saveData || /^(slow-2g|2g|3g)$/.test(link?.effectiveType);
  const hd = 'assets/moon/bias-hd.mp4?v=letter1';
  const codec = 'video/mp4; codecs="avc1.640032"';
  const pixels = Math.max(scene.clientWidth, scene.clientHeight * 16 / 9) * window.devicePixelRatio;
  let high = !modest && pixels > 1350 && scene.clientWidth > 700 &&
             window.MediaSource?.isTypeSupported?.(codec);
  let wanted = !reduce.matches, inView = true, failed = false;

  // Prepare the film during the opening view. Count from the first visible
  // paint, never from the end of video loading or the start of a new loop.
  const introMs = 4400;
  let intro = wanted, introElapsed = false;
  function beginIntro(start) {
    if (!intro) return;
    setTimeout(() => {
      if (!intro) return;
      introElapsed = true;
      sync();
    }, Math.max(0, Math.ceil(start + introMs - performance.now())));
  }
  if (window.PerformanceObserver?.supportedEntryTypes?.includes('paint')) {
    const paints = new PerformanceObserver(entries => {
      const first = entries.getEntriesByName('first-contentful-paint')[0];
      if (!first) return;
      paints.disconnect();
      beginIntro(first.startTime);
    });
    paints.observe({type:'paint', buffered:true});
  } else {
    requestAnimationFrame(() => requestAnimationFrame(beginIntro));
  }

  // The first segment carries the AVC initialization box. A link to the
  // mammoth can then fetch segment 8 directly, without downloading 2–7.
  let stream, buffer, loading = false;
  const appended = new Set();
  async function bufferAhead() {
    if (!high || !buffer || loading || buffer.updating || stream.readyState !== 'open') return;
    if (appended.size === 11) {
      stream.endOfStream();
      return;
    }
    if (!wanted || document.hidden || !inView) return;
    const time = openHighlight ? 57 : video.currentTime;
    const first = Math.min(11, 1 + Math.floor(time / 8));
    let part = 1;
    if (appended.has(1)) {
      part = first;
      if (garden.classList.contains('still') && appended.has(first)) return;
      while (appended.has(part)) part++;
      if (part > 11) {
        // Fill earlier gaps only once the last scene is buffered, so the
        // next lap starts without an interruption.
        part = 2;
        while (appended.has(part)) part++;
      } else if ((part - 1) * 8 - time > 12) return;
    }
    loading = true;
    try {
      const file = part === 1 ? 'opening.mp4' : part + '.m4s';
      const version = part === 8 || part === 9 ? '?v=letter1' : '';
      const response = await fetch('assets/moon/bias-qhd/' + file + version);
      if (!response.ok) throw new Error('Film segment unavailable');
      const bytes = await response.arrayBuffer();
      if (!high) return;
      buffer.appendBuffer(bytes);
      appended.add(part);
    } catch {
      fallback();
    } finally {
      loading = false;
    }
  }
  function openStream() {
    stream = new MediaSource();
    const url = URL.createObjectURL(stream);
    stream.addEventListener('sourceopen', () => {
      URL.revokeObjectURL(url);
      if (!high) return;
      try {
        stream.duration = 85;
        buffer = stream.addSourceBuffer(codec);
        buffer.addEventListener('updateend', bufferAhead);
        buffer.addEventListener('error', fallback);
        bufferAhead();
      } catch {
        fallback();
      }
    }, {once: true});
    video.src = url;
  }
  function fallback() {
    if (!high) return;
    high = false;
    const time = openHighlight ? 57 : video.currentTime;
    video.removeAttribute('src');
    if (time > 0) video.addEventListener('loadedmetadata', () => {
      video.currentTime = time;
    }, {once: true});
    sync();
  }
  video.addEventListener('timeupdate', bufferAhead);
  video.addEventListener('seeking', bufferAhead);

  function show(on) {
    if (garden.classList.contains('film-mode') === on) return;
    garden.classList.toggle('film-mode', on);
    scene.setAttribute('aria-label', on ? 'SF短編「可能性の偏り」。月夜の鳥居から世界線B-12へ。' : originalLabel);
    mode.setAttribute('aria-pressed', String(on));
    mode.querySelector('use').setAttribute('href', on ? '#crest' : '#play');
    mode.querySelector('span').textContent = on ? '墨月に戻る' : '映像を流す';
    if (on) {
      motion.hidden = false;
      lastCue = null;
      caption();
      if (openHighlight) {
        openHighlight = false;
        if (!document.body.classList.contains('viewing')) document.querySelector('#view').click();
      }
    }
    garden.dispatchEvent(new Event('motion'));
  }
  function sync() {
    if (failed) return;
    if (!wanted || !inView || document.hidden) {
      video.pause();
      if (!wanted) show(false);
      return;
    }
    const still = garden.classList.contains('still');
    if (!video.hasAttribute('src')) {
      video.muted = true;
      video.preload = 'auto';
      if (high) openStream();
      else video.src = hd;
    }
    bufferAhead();
    if (intro && (!introElapsed || still)) return;
    intro = false;
    if (still) {
      video.pause();
      if (video.readyState >= 2) show(true);
      return;
    }
    if (!video.paused) return;
    video.play().catch(error => {
      // Hiding the tab or pausing while buffering can interrupt play().
      if (error.name === 'AbortError' || error.name === 'NotSupportedError') return;
      wanted = false;
      show(false);
    });
  }
  video.addEventListener('playing', () => {
    if (wanted && inView && !document.hidden) show(true);
  });
  video.addEventListener('loadeddata', () => {
    if (!intro && wanted && garden.classList.contains('still')) show(true);
  });
  video.addEventListener('error', () => {
    if (high) return fallback();
    failed = true;
    wanted = false;
    show(false);
    mode.hidden = true;
  });
  mode.hidden = false;
  mode.addEventListener('click', () => {
    wanted = intro || !wanted;
    intro = false;
    sync();
  });
  garden.addEventListener('motion', sync);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', () => { wanted = !reduce.matches; sync(); });
  const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); });
  observer.observe(scene);
  requestAnimationFrame(sync);
})();
