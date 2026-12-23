// The speculative short plays as the opening background, without sound.
// The real-time sumi-e garden remains available, including its lunar controls.
(() => {
  const garden=document.querySelector('#garden'), video=document.querySelector('#biasFilm'),
        mode=document.querySelector('#filmMode'), motion=document.querySelector('#motion');
  if(!garden||!video||!mode||!video.canPlayType('video/mp4'))return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const forced=matchMedia('(forced-colors: active)');
  if(forced.matches)return;
  let wanted=!reduce.matches, inView=true, pending=false, failed=false;
  const setMode=on=>{
    garden.classList.toggle('film-mode',on);
    mode.setAttribute('aria-pressed',String(on));
    mode.querySelector('use').setAttribute('href',on?'#crest':'#play');
    mode.querySelector('span').textContent=on?'墨月に戻る':'映像を流す';
    garden.dispatchEvent(new Event('motion'));
  };
  const sync=()=>{
    if(failed)return;
    if(!wanted){
      video.pause();
      if(garden.classList.contains('film-mode'))setMode(false);
      return;
    }
    if(!video.getAttribute('src')){
      video.muted=true;
      video.src='assets/moon/bias-bg.mp4?v=1';
    }
    if(garden.classList.contains('still')||!inView||document.hidden){
      video.pause();
      // An explicit choice can display the current frame even while paused.
      if(video.readyState>=2&&!garden.classList.contains('film-mode'))setMode(true);
      return;
    }
    if(pending)return;
    pending=true;
    video.play().then(()=>{
      if(wanted&&inView&&!document.hidden&&!garden.classList.contains('still')){
        if(!garden.classList.contains('film-mode'))setMode(true);
        motion.hidden=false;
      } else video.pause();
    }).catch(()=>{
      // Autoplay may be blocked; the original moon garden stays visible.
      if(!garden.classList.contains('film-mode')){
        wanted=false;
        mode.querySelector('span').textContent='映像を流す';
      }
    }).finally(()=>pending=false);
  };
  video.addEventListener('error',()=>{
    failed=true; wanted=false;
    setMode(false);mode.hidden=true;
  });
  video.addEventListener('loadeddata',()=>{
    if(wanted&&garden.classList.contains('still')&&!garden.classList.contains('film-mode'))setMode(true);
  });
  mode.hidden=false;
  mode.addEventListener('click',()=>{
    wanted=!wanted;sync();
  });
  garden.addEventListener('motion',sync);
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener('change',()=>{
    wanted=!reduce.matches;sync();
  });
  const observer=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync()});
  observer.observe(document.querySelector('#scene'));
  // Defer playback until the first static moon frame and UI have painted.
  requestAnimationFrame(sync);
})();
