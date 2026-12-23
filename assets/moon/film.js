// The Bias of Possibility • 85 seconds. Keep editorial type off the cropped
// background and typeset the original short when the whole frame is visible.
(() => {
  const garden = document.querySelector('#garden');
  const scene = document.querySelector('#scene');
  const video = document.querySelector('#biasFilm');
  const mode = document.querySelector('#filmMode');
  const motion = document.querySelector('#motion');
  if (!video?.canPlayType('video/mp4') || matchMedia('(forced-colors: active)').matches) return;

  const chapters = [
    [0, 'TALK TO MOON', '可能性の偏り', 'THE BIAS OF POSSIBILITY',
      'SF短編　ある世界線の記録。', 'A SPECULATIVE SHORT FILM  /  BAAD'],
    [8, 'POSSIBILITY FIELD', '', '方向  /  DIRECTION',
      '出来事そのものではない。\n出来事が起きやすくなる方向。'],
    [17, 'PROBABILITY DISTRIBUTION', '縁　　　相関　　　確率分布　　　まだ存在していない原因', '',
      '運命より弱く、偶然より強い。'],
    [26, 'DIMENSION ANCHOR', '', 'DARK MATTER  //  ANCHOR\nGRAVITATIONAL SPINDLE',
      '暗黒物質は、時空を繋ぐ「ディメンションアンカー」。'],
    [31, 'DIMENSION ANCHOR', '', 'DARK MATTER  //  ANCHOR\nGRAVITATIONAL SPINDLE',
      '重力紡績機が、時間の幾何学を織り直す。'],
    [36, 'PHASE-SYNCHRONIZED CITY', '', '',
      '空を覆う、幾重にも重なる薄氷。\n「位相同期層」の都市へ。'],
    [47, 'WORLDLINE TERMINAL', '世界線  B-12', 'NEXT TRANSFER  /  ANOTHER EARTH',
      '歴史の分岐点へ、隣の地球へ。\n時間は、参照できる地図になる。'],
    [57, 'ECOSYSTEM EXCHANGE', '', '',
      'B-12から資源が届き、絶滅した生命が帰ってくる。\n生態系交換プログラム。'],
    [66, 'CONTINUOUS THOUGHT', '言語圧縮（非離散）\n↓\nAttention\n↓\nContinuous Thought\n↓\nRecurrent Depth', '',
      '知能が高度化すると、言語は思考そのものではなく、\nI/O形式になっていく。'],
    [76, 'TALK TO MOON', 'たぶん地球上からは\n未だ届きません。。', '',
      '原文：Talk to moon — WriteYourSelf', 'demimomi.github.io/demimomi/moon.html']
  ];
  const titles = scene.querySelector('.film-captions');
  const [number, name] = titles.querySelector('.film-chapter').children;
  const notes = titles.querySelector('.film-notes');
  const lines = titles.querySelector('.film-lines');
  const originalLabel = scene.getAttribute('aria-label');
  // A portrait viewport shows only the middle part of the film. Follow each
  // composition (gate, convergence point, histogram, spindle …) at the cut.
  const focus = [65, 78, 84, 57, 63, 65, 64, 54, 65];
  let lastCue;
  function caption() {
    const t = video.currentTime;
    let i = chapters.length - 1;
    while (i && chapters[i][0] > t) i--;
    const cue = chapters[i];
    if (lastCue === cue) return;
    lastCue = cue;
    const [time, chapter, heading, annotation, text, credit] = cue;
    const id = i > 3 ? i - 1 : i;
    video.style.setProperty('--focus', focus[id] + '%');
    titles.dataset.chapter = id;
    titles.classList.toggle('negative', (time >= 26 && time < 57) || time === 66);
    number.textContent = 'D E M I M O M I   /   0' + id;
    name.textContent = chapter;
    notes.textContent = heading;
    notes.dataset.label = annotation;
    lines.textContent = text;
    lines.dataset.label = credit || '';
  }
  video.addEventListener('timeupdate', caption);
  video.addEventListener('seeked', caption);

  // Pick one rendition before starting. Never fetch both on resize or rotate.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const link = navigator.connection;
  const modest = link?.saveData || /^(slow-2g|2g|3g)$/.test(link?.effectiveType);
  const hd = 'assets/moon/bias-hd.mp4';
  const codec = 'video/mp4; codecs="avc1.640032"';
  const pixels = Math.max(scene.clientWidth, scene.clientHeight * 16 / 9) * window.devicePixelRatio;
  let high = !modest && pixels > 1350 && scene.clientWidth > 700 &&
             window.MediaSource?.isTypeSupported?.(codec);
  let wanted = !reduce.matches, inView = true, failed = false;

  // Fragmented AVC. The first eight seconds include the initialization box.
  // Keep some headroom for the denser city and star scenes, and stop fetching
  // if the visitor pauses, scrolls away or switches to the interactive garden.
  let stream, buffer, loading = false, part = 1;
  async function bufferAhead() {
    if (!high || !buffer || loading || buffer.updating || stream.readyState !== 'open') return;
    if (part > 11) {
      stream.endOfStream();
      return;
    }
    if (!wanted || document.hidden || !inView) return;
    if (part > 1 && garden.classList.contains('still') && !video.seeking) return;
    const ranges = buffer.buffered;
    if (ranges.length && ranges.end(ranges.length - 1) - video.currentTime > 12) return;
    loading = true;
    try {
      const file = part === 1 ? 'opening.mp4' : part + '.m4s';
      const response = await fetch('assets/moon/bias-qhd/' + file);
      if (!response.ok) throw new Error('Film segment unavailable');
      const bytes = await response.arrayBuffer();
      if (!high) return;
      buffer.appendBuffer(bytes);
      part++;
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
    const time = video.currentTime;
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
      caption();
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
      if (still) video.preload = 'auto';
      if (high) openStream();
      else video.src = hd;
    }
    bufferAhead();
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
    if (wanted && garden.classList.contains('still')) show(true);
  });
  video.addEventListener('error', () => {
    if (high) return fallback();
    failed = true;
    wanted = false;
    show(false);
    mode.hidden = true;
  });
  mode.hidden = false;
  mode.addEventListener('click', () => { wanted = !wanted; sync(); });
  garden.addEventListener('motion', sync);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', () => { wanted = !reduce.matches; sync(); });
  const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); });
  observer.observe(scene);
  requestAnimationFrame(sync);
})();
