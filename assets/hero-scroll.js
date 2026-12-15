/* Native sticky layout keeps the video in place while the first scroll reveals its copy. */
(() => {
  'use strict';
  const root=document.documentElement;
  const sequence=document.querySelector('.hero-sequence');
  const hero=sequence?.querySelector('.hero');
  const copy=hero?.querySelector('.hero-copy');
  if(!copy){root.classList.remove('hero-scroll-enabled');return;}
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,start=0,distance=1;
  const clamp=value=>Math.max(0,Math.min(1,value));

  function paint(){
    frame=0;
    if(motion.matches){
      copy.style.removeProperty('--hero-copy-opacity');
      copy.style.removeProperty('--hero-copy-offset');
      copy.inert=false;copy.removeAttribute('aria-hidden');
      return;
    }
    const progress=clamp((scrollY-start)/distance);
    // Reveal during the first half, then hold the complete message before unpinning.
    const reveal=clamp((progress-.035)/.485);
    const eased=reveal*reveal*(3-2*reveal);
    copy.style.setProperty('--hero-copy-offset',`${(1-eased)*110}%`);
    copy.style.setProperty('--hero-copy-opacity',String(clamp(reveal*2.2)));
    copy.inert=reveal<.45;
    if(reveal<.45)copy.setAttribute('aria-hidden','true');else copy.removeAttribute('aria-hidden');
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(paint);}
  function measure(){
    start=sequence.getBoundingClientRect().top+scrollY;
    distance=Math.max(1,sequence.offsetHeight-hero.offsetHeight);
    schedule();
  }
  function syncMotion(){
    root.classList.toggle('hero-scroll-enabled',!motion.matches);
    measure();
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',measure);
  window.addEventListener('pageshow',measure);
  motion.addEventListener('change',syncMotion);
  new ResizeObserver(measure).observe(hero);
  document.fonts.ready.then(measure);
  syncMotion();
  // Keep hidden links out of keyboard navigation even before the first animation frame.
  paint();
})();
