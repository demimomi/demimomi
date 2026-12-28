// The Long Way Home / 最短経路を外れました
(() => {
  'use strict';
  const film = document.getElementById('detour-film');
  const copy = film.closest('.hero-copy');
  const stage = film.closest('.detour-stage');
  const bar = copy.querySelector('.detour-bar');
  const toggle = document.getElementById('detour-switch');
  const pause = document.getElementById('detour-pause');
  const replay = document.getElementById('detour-replay');
  const noMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const contrast = matchMedia('(forced-colors: active)');
  const subtitles = stage.querySelector('.detour-subtitles');
  const [jp, en] = subtitles.children;
  const track = stage.querySelector('.detour-track i');
  const cues = [
    [0, 5.98, 'AIに、最短の帰り道を聞いた。', 'I asked AI for the fastest way home.'],
    [6.4, 12.05, '路地裏の猫に、別案があった。', 'A cat in the alley had other plans.'],
    [12.7, 18.88, '終電が、天の川を渡っていく。', 'The last train crossed the Milky Way.'],
    [19.55, 22.68, '「目的地に到着しました」', '“You’ve reached your destination.”'],
    [23.05, 26.92, '太陽は、今日も半熟だった。', 'Another sunrise, sunny side up.']
  ];
  let last, animation, timer, paintObserver;
  let wanted = false, held = false, visible = false, eligible = true;
  const playing = () => copy.classList.contains('show-detour');

  function paint() {
    const time = film.currentTime;
    const cue = cues.find(([start, end]) => time >= start && time < end);
    if (last !== cue) {
      jp.textContent = cue?.[2] || '';
      en.textContent = cue?.[3] || '';
      last = cue;
    }
    subtitles.style.opacity = cue && !noMotion.matches
      ? Math.max(0, Math.min(1, (cue[1] - time) / .32, cue[0] ? (time - cue[0]) / .37 : 1)) : 1;
    track.style.transform = 'scaleX(' + (time / film.duration || 0) + ')';
  }
  function tick() {
    paint();
    if (!film.paused && !film.ended) animation = requestAnimationFrame(tick);
  }
  function controls() {
    const show = playing();
    toggle.querySelector('span').textContent = show ? '自己紹介' : '短編を再生';
    toggle.setAttribute('aria-label', show ? '自己紹介に戻る' : '短編「最短経路を外れました」を再生');
    pause.setAttribute('aria-label', held ? '短編を再開' : '短編を一時停止');
    pause.querySelector('path').setAttribute('d', held ?
      'M5 2.5 17 10 5 17.5z' : 'M5 3h3.4v14H5zm6.6 0H15v14h-3.4z');
    bar.hidden = false;
  }
  function cancelIntro() {
    eligible = false;
    clearTimeout(timer);
    paintObserver?.disconnect();
  }
  function bio() {
    cancelIntro();
    wanted = held = false;
    film.pause();
    cancelAnimationFrame(animation);
    if (document.activeElement === pause) toggle.focus({preventScroll:true});
    copy.classList.remove('show-detour');
    controls();
  }
  function sync() {
    if (!wanted || held || document.hidden || !visible) {
      film.pause();
      return;
    }
    if (!film.paused) return;
    film.muted = true;
    film.play().catch(error => {
      if (error.name !== 'AbortError') bio();
    });
  }
  function start() {
    cancelIntro();
    if (!film.currentSrc || film.error) film.src = film.querySelector('source').src;
    if (film.currentTime) film.currentTime = 0;
    wanted = true;
    held = false;
    sync();
  }
  film.addEventListener('playing', () => {
    if (!wanted || held || document.hidden || !visible) return sync();
    copy.classList.add('show-detour');
    controls();
    cancelAnimationFrame(animation);
    tick();
  });
  film.addEventListener('pause', () => cancelAnimationFrame(animation));
  film.addEventListener('ended', bio);
  film.addEventListener('error', bio);
  pause.addEventListener('click', () => {
    held = !held;
    controls();
    sync();
  });
  toggle.addEventListener('click', () => playing() ? bio() : start());
  replay.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    start();
    toggle.focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange', sync);
  noMotion.addEventListener('change', () => { if (noMotion.matches) bio(); });
  contrast.addEventListener('change', () => { if (contrast.matches) bio(); });

  const here = stage.getBoundingClientRect();
  visible = here.top < innerHeight && here.bottom > 0;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(stage);
  } else visible = true;

  // Target the first visible paint + 440 ms, independently of video loading.
  // Slow connections keep the original copy until a frame actually plays.
  function schedule(origin) {
    if (!eligible) return;
    clearTimeout(timer);
    timer = setTimeout(start, Math.max(0, Math.ceil(origin + 440 - performance.now())));
  }
  if (noMotion.matches || contrast.matches) {
    bio();
  } else {
    if (window.PerformanceObserver?.supportedEntryTypes?.includes('paint')) {
      paintObserver = new PerformanceObserver(list => {
        const first = list.getEntriesByName('first-contentful-paint')[0];
        if (first) {
          paintObserver.disconnect();
          schedule(first.startTime);
        }
      });
      paintObserver.observe({type:'paint', buffered:true});
    }
    requestAnimationFrame(now => schedule(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? now));
  }
})();
