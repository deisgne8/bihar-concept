/* Fit the embedded globe to its content and use the page's shared section spacing. */
(() => {
  'use strict';
  const frame=document.querySelector('.fleet-route-globe');
  if(!frame)return;
  const section=frame.closest('.fleet-video-banner');
  window.addEventListener('message',event=>{
    if(event.source!==frame.contentWindow||event.data?.type!=='bihar-globe-layout')return;
    const {height,bottomInset}=event.data;
    if(!Number.isFinite(height)||!Number.isFinite(bottomInset))return;
    if(height<200||height>2000||bottomInset<0||bottomInset>200)return;
    frame.style.height=`${Math.ceil(height)}px`;
    section.style.setProperty('--globe-bottom-inset',`${bottomInset}px`);
  });
  frame.addEventListener('load',()=>frame.contentWindow.postMessage({type:'bihar-globe-measure'},'*'));
})();
