/* Canvas globe: shared spherical projection, sea-safe courses and accessible playback. */
(() => {
  'use strict';
  if(window.parent===window)document.body.classList.add('standalone');
  else document.documentElement.classList.add('embedded');
  const M=window.BiharGlobeMath, {RAD,clamp,toVector,toGeo,rotate,slerp,longitudeDelta}=M;
  const geography=window.BiharGlobeGeography, network=window.BiharShippingNetwork;
  const voyages=window.BiharGlobeVoyages.voyages.map(M.prepareVoyage);
  const passageData=window.BiharGlobeVoyages.passages;
  const $=id=>document.getElementById(id), canvas=$('globe'), ctx=canvas.getContext('2d');
  const stage=canvas.parentElement, tooltip=$('globe-tooltip');
  const reducedQuery=matchMedia('(prefers-reduced-motion: reduce)');
  const requestedReduced=new URLSearchParams(location.search).get('motion')==='reduce';
  let reduced=reducedQuery.matches||requestedReduced, paused=reduced, active=0, mode='voyages', elapsed=0, networkTime=0;
  let manualProgress=null, frame=0, lastTime=0, visible=true, dirty=true, dragging=false;
  let yaw=53*RAD, tilt=8*RAD, width=0,height=0,dpr=1;
  let pointer=null, lastInteraction=-Infinity, hits=[], networkRoutes=null, networkEdges=null, hover=null;
  let previousProgress=-1;
  const dragMotion=new window.BiharGlobeInertia();
  const projection={a:1,b:0,c:1,d:0};
  const view={cx:0,cy:0,r:1,yaw,tilt};
  const accent='#5db4c3', gold='#e4bd75';
  const shorelineCoordinates=geography.coastlines, m2=toVector,y3=slerp,Kn=RAD;
const shorelineVectors = shorelineCoordinates.map(arc => {
  const points = [];
  let previous;
  for (let i = 0; i < arc.length; i += 2) {
    const point = m2(arc[i], arc[i + 1]);
    if (previous) {
      const angle = Math.acos(Math.max(-1, Math.min(1,
        previous[0]*point[0] + previous[1]*point[1] + previous[2]*point[2])));
      const steps = Math.max(1, Math.ceil(angle / Kn));
      for (let step = 1; step <= steps; step++) points.push(...y3(previous, point, step / steps));
    } else points.push(...point);
    previous = point;
  }
  return new Float32Array(points);
});
function drawGlowingCoastlines(context, view) {
  const {cx, cy, r, yaw, tilt} = view;
  const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(tilt), d = Math.sin(tilt);
  const front = [new Path2D(), new Path2D(), new Path2D()];
  const back = new Path2D();
  for (const arc of shorelineVectors) {
    let px, py, pz;
    for (let i = 0; i < arc.length; i += 3) {
      const turnedZ = arc[i]*b + arc[i + 2]*a;
      const x = arc[i]*a - arc[i + 2]*b;
      const y = arc[i + 1]*c - turnedZ*d;
      const z = arc[i + 1]*d + turnedZ*c;
      if (i > 0) {
        if (z < 0 && pz < 0) {
          back.moveTo(cx + px*r, cy - py*r);
          back.lineTo(cx + x*r, cy - y*r);
        } else {
          let ax = px, ay = py, bx = x, by = y;
          if ((z < 0) !== (pz < 0)) {
            const t = pz / (pz - z);
            let hx = px + (x - px)*t, hy = py + (y - py)*t;
            const length = Math.hypot(hx, hy);
            hx /= length; hy /= length;
            if (pz < 0) {ax = hx; ay = hy;} else {bx = hx; by = hy;}
          }
          const band = Math.min(2, Math.floor(Math.max(0, (z + pz)/2)*3));
          front[band].moveTo(cx + ax*r, cy - ay*r);
          front[band].lineTo(cx + bx*r, cy - by*r);
        }
      }
      px = x; py = y; pz = z;
    }
  }
  context.save();
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#2399dd';
  context.shadowColor = '#168ed6';
  context.shadowBlur = 7;
  context.globalAlpha = .08;
  context.lineWidth = 2;
  context.stroke(back);
  front.forEach((path, band) => {
    // A soft broad glow sits underneath a fine, legible coastline.
    context.globalAlpha = .09 + band*.035;
    context.lineWidth = 3;
    context.stroke(path);
    context.globalAlpha = .3 + band*.22;
    context.lineWidth = .85;
    context.stroke(path);
  });
  context.restore();
}

function m3(context, dots, view, color, size, glow) {
  const {cx, cy, r, yaw, tilt} = view;
  context.save();
  const halo = context.createRadialGradient(cx, cy, r*.95, cx, cy, r*1.14);
  halo.addColorStop(0, glow);
  halo.addColorStop(1, 'transparent');
  context.fillStyle = halo;
  context.beginPath(); context.arc(cx, cy, r*1.14, 0, Math.PI*2); context.fill();
  const ocean = context.createRadialGradient(cx-r*.3, cy-r*.35, r*.08, cx+r*.2, cy+r*.25, r*1.2);
  ocean.addColorStop(0, '#082942');
  ocean.addColorStop(.55, '#041b30');
  ocean.addColorStop(1, '#011426');
  context.fillStyle = ocean;
  context.beginPath(); context.arc(cx, cy, r, 0, Math.PI*2); context.fill();
  context.fillStyle = color;
  const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(tilt), d = Math.sin(tilt);
  for (let band = -1; band < 4; band++) {
    context.globalAlpha = band < 0 ? .035 : .18 + .115*(band+1);
    for (let i = 0; i < dots.length; i += 3) {
      const turnedZ = dots[i]*b + dots[i + 2]*a;
      const x = dots[i]*a - dots[i + 2]*b;
      const y = dots[i + 1]*c - turnedZ*d;
      const z = dots[i + 1]*d + turnedZ*c;
      if (band < 0 ? z >= 0 : z < band/4 || z >= (band+1)/4) continue;
      const dotSize = size*(.7 + .3*Math.max(0,z));
      context.fillRect(cx+x*r-dotSize/2, cy-y*r-dotSize/2, dotSize, dotSize);
    }
  }
  context.restore();
}
  function isLand(lon,lat) {
    const row=clamp(Math.floor((90-lat)/geography.step),0,geography.landRows.length-1);
    const column=Math.floor((((lon+180)%360+360)%360)/geography.step),ranges=geography.landRows[row];
    let lo=0,hi=ranges.length/2-1;
    while(lo<=hi){const mid=(lo+hi)>>1;if(column<ranges[mid*2])hi=mid-1;else if(column>=ranges[mid*2+1])lo=mid+1;else return true;}
    return false;
  }
  const dotList=[],count=65000,goldenAngle=Math.PI*(3-Math.sqrt(5));
  for(let i=0;i<count;i++){
    const y=1-2*(i+.5)/count,lat=Math.asin(y)/RAD,lon=longitudeDelta(i*goldenAngle/RAD);
    if(isLand(lon,lat))dotList.push(...toVector(lon,lat));
  }
  const dots=new Float32Array(dotList);
  function project(vector){
    const {a,b,c,d}=projection,z=vector[0]*b+vector[2]*a;
    return {x:view.cx+(vector[0]*a-vector[2]*b)*view.r,y:view.cy-(vector[1]*c-z*d)*view.r,z:vector[1]*d+z*c};
  }
  function segment(path,a,b){
    if(a.z<0&&b.z<0)return;
    if((a.z<0)!==(b.z<0)){
      const t=a.z/(a.z-b.z),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
      if(a.z<0)a={x,y,z:0};else b={x,y,z:0};
    }
    path.moveTo(a.x,a.y);path.lineTo(b.x,b.y);
  }
  function drawEdges(edges,opacity=.65){
    const path=new Path2D();
    for(const edge of edges)segment(path,project(edge[0]),project(edge[1]));
    ctx.save();ctx.strokeStyle=accent;ctx.globalAlpha=opacity;ctx.lineWidth=1.15;
    ctx.lineJoin='round';ctx.lineCap='round';ctx.shadowColor=accent;ctx.shadowBlur=3;ctx.stroke(path);ctx.restore();
  }
  function arrow(vector,before,after){
    const p=project(vector),a=project(before),b=project(after);
    if(p.z<.06||a.z<0||b.z<0||Math.hypot(b.x-a.x,b.y-a.y)<.05)return null;
    const direction=Math.atan2(b.y-a.y,b.x-a.x),size=width<440?4:5;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(direction);ctx.strokeStyle='#a3e2e7';ctx.globalAlpha=.9;ctx.lineWidth=1.3;
    ctx.beginPath();ctx.moveTo(-size,-size*.65);ctx.lineTo(0,0);ctx.lineTo(-size,size*.65);ctx.stroke();ctx.restore();return p;
  }
  function drawVoyage(voyage,progress){
    drawEdges(voyage.edges,.72);
    let previous;
    for(let i=1;i<=14;i++){
      const f=i/15,p=project(M.locate(voyage,f).vector);
      if(previous&&Math.hypot(p.x-previous.x,p.y-previous.y)<36)continue;
      const current=M.locate(voyage,f).vector;
      const drawn=arrow(current,M.locate(voyage,f-.004).vector,M.locate(voyage,f+.004).vector);
      if(drawn)previous=drawn;
    }
    // A moving light follows distance along the course, including intermediate port calls.
    if(!reduced){
      ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#d3ffff';ctx.lineCap='round';
      for(let i=0;i<18;i++){
        const f=progress-i*.0008;if(f<=0)continue;
        const path=new Path2D();segment(path,project(M.locate(voyage,f).vector),project(M.locate(voyage,Math.max(0,f-.0008)).vector));
        ctx.globalAlpha=(1-i/18)*.9;ctx.stroke(path);
      }
      const head=project(M.locate(voyage,progress).vector);
      if(head.z>0){ctx.globalAlpha=1;ctx.fillStyle='#ecffff';ctx.shadowColor=accent;ctx.shadowBlur=13;ctx.beginPath();ctx.arc(head.x,head.y,2.6,0,Math.PI*2);ctx.fill();}
      ctx.restore();
    }
  }
  function drawMarker(port,{passage=false,hub=false,label=false,visited=false}={}){
    const p=project(port.vector||toVector(port.lon,port.lat));
    if(p.z<.025)return;
    const color=passage?gold:visited||hub?'#d9f8fa':accent;
    ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1;
    ctx.globalAlpha=clamp(p.z*2,.25,1);ctx.shadowColor=color;ctx.shadowBlur=hub?8:4;
    ctx.beginPath();ctx.arc(p.x,p.y,passage?3:hub?4:3,0,Math.PI*2);ctx.fill();
    if(hub||visited){ctx.beginPath();ctx.arc(p.x,p.y,hub?9:6,0,Math.PI*2);ctx.stroke();}
    ctx.restore();
    hits.push({...p,name:port.name,country:port.country,passage,radius:passage?12:15,label});
  }
  function drawLabels(){
    const boxes=[],labels=hits.filter(h=>h.label).sort((a,b)=>b.z-a.z);
    ctx.save();ctx.font=`500 ${width<440?10:12}px Inter,Arial,sans-serif`;ctx.textBaseline='middle';
    for(const point of labels){
      const text=point.name,tw=ctx.measureText(text).width,boxWidth=tw+14,boxHeight=24;
      let box;
      const offsets=[[13,-12],[-boxWidth-13,-12],[13,14],[-boxWidth-13,14],[13,-39],[-boxWidth-13,-39]];
      for(const [dx,dy] of offsets){
        const candidate={x:clamp(point.x+dx,4,width-boxWidth-4),y:clamp(point.y+dy,4,height-50),w:boxWidth,h:boxHeight};
        if(!boxes.some(b=>candidate.x<b.x+b.w+4&&candidate.x+candidate.w+4>b.x&&candidate.y<b.y+b.h+4&&candidate.y+candidate.h+4>b.y)){box=candidate;break;}
      }
      if(!box)continue;boxes.push(box);
      ctx.fillStyle='#041c31e8';ctx.fillRect(box.x,box.y,box.w,box.h);ctx.fillStyle='#e6f1f8';ctx.fillText(text,box.x+7,box.y+12);
    }
    ctx.restore();
  }
  function prepareNetwork(){
    if(networkRoutes)return;
    networkRoutes=network.routes.map(port=>({...port,...M.buildRoute([network.hub.lon,network.hub.lat],port.waypoints)}));
    networkEdges=M.uniqueEdges(networkRoutes.map(route=>route.trace));
  }
  function drawNetwork(){
    drawEdges(networkEdges,.36);
    networkRoutes.forEach((route,index)=>{
      const fraction=(networkTime/24+index*.123)%1,cursor=fraction*(route.points.length-1),base=Math.min(route.points.length-2,Math.floor(cursor));
      if(!reduced){
        const p=project(slerp(route.points[base],route.points[base+1],cursor-base));
        if(p.z>0){ctx.save();ctx.fillStyle='#bbf4f5';ctx.globalAlpha=.8;ctx.shadowColor=accent;ctx.shadowBlur=7;ctx.beginPath();ctx.arc(p.x,p.y,1.6,0,Math.PI*2);ctx.fill();ctx.restore();}
      }
      drawMarker(route);
    });
    network.passages.forEach(p=>drawMarker(p,{passage:true}));
    drawMarker(network.hub,{hub:true});
  }
  function progress(){return manualProgress??(reduced?1:M.voyageProgress(voyages[active],elapsed));}
  function updateProgress(value){
    const integer=Math.round(value*1000);
    if(integer===previousProgress)return;
    previousProgress=integer;$('voyage-progress').value=integer;
    $('voyage-progress').style.setProperty('--progress',`${value*100}%`);
    $('progress-label').textContent=`${Math.round(value*100)}%`;
    $('voyage-progress').setAttribute('aria-valuetext',`${Math.round(value*100)} percent of voyage`);
    $('port-calls').querySelectorAll('li').forEach((li,index)=>li.classList.toggle('visited',value>=voyages[active].ports[index].progress));
  }
  function render(){
    ctx.clearRect(0,0,width,height);hits=[];
    view.yaw=yaw;view.tilt=tilt;
    projection.a=Math.cos(yaw);projection.b=Math.sin(yaw);projection.c=Math.cos(tilt);projection.d=Math.sin(tilt);
    m3(ctx,dots,view,'#509bc8',width<440?.82:1.08,'#0c4c8429');
    drawGlowingCoastlines(ctx,view);
    if(mode==='voyages'){
      const voyage=voyages[active],value=progress();drawVoyage(voyage,value);
      for(const passage of passageData)if(voyage.passages.includes(passage.name))drawMarker(passage,{passage:true});
      voyage.ports.forEach(port=>drawMarker(port,{label:true,visited:value>=port.progress}));
      drawLabels();updateProgress(value);
    }else drawNetwork();
    if(hover)showTooltip(hover.x,hover.y);
    dirty=false;
  }
  function updateCopy(){
    const voyage=voyages[active];
    $('voyage-title').textContent=voyage.title;
    $('port-calls').replaceChildren(...voyage.ports.map(port=>{
      const li=document.createElement('li'),name=document.createElement('strong'),country=document.createElement('span');
      name.textContent=port.name;country.textContent=port.country;li.append(name,country);return li;
    }));
    $('voyage-description').textContent=voyage.description;
    $('voyage-choices').querySelectorAll('button').forEach((button,index)=>button.setAttribute('aria-current',String(index===active)));
    canvas.setAttribute('aria-label',`${voyage.ports.map(p=>p.name).join(' to ')} voyage on a rotating globe. Drag or use arrow keys to explore. Press Space to pause or resume; Home to reset.`);
    previousProgress=-1;dirty=true;scheduleLayout();
  }
  function setActive(index,automatic=false){
    stopDragMotion();
    active=index;elapsed=0;manualProgress=null;lastInteraction=-Infinity;hover=null;tooltip.hidden=true;
    updateCopy();if(reduced||paused){yaw=voyages[active].focus[0]*RAD;tilt=voyages[active].focus[1]*RAD;}
    if(!automatic)schedule();
  }
  voyages.forEach((voyage,index)=>{
    const button=document.createElement('button');button.type='button';button.textContent=String(index+1).padStart(2,'0');
    button.setAttribute('aria-label',`Voyage ${index+1}: ${voyage.ports.map(p=>p.name).join(' to ')}`);
    button.addEventListener('click',()=>setActive(index));$('voyage-choices').append(button);
  });
  function setMode(next){
    if(mode===next)return;stopDragMotion();mode=next;elapsed=0;manualProgress=null;lastInteraction=-Infinity;hover=null;tooltip.hidden=true;
    document.querySelector('.view-switch').dataset.view=mode;
    $('voyage-mode').setAttribute('aria-pressed',String(mode==='voyages'));
    $('network-mode').setAttribute('aria-pressed',String(mode==='network'));
    document.querySelector('.voyage-panel').setAttribute('aria-labelledby',mode==='voyages'?'voyage-title':'network-title');
    $('voyage-content').hidden=mode!=='voyages';$('network-content').hidden=mode!=='network';
    scheduleLayout();
    if(mode==='network'){
      networkTime=0;prepareNetwork();canvas.setAttribute('aria-label','Global shipping connections originating in Jeddah, Saudi Arabia. Drag or use arrow keys to explore. Press Space to pause or resume; Home to reset.');
      if(reduced||paused){yaw=53*RAD;tilt=8*RAD;}
    }else updateCopy();
    dirty=true;schedule();
  }
  $('voyage-mode').addEventListener('click',()=>setMode('voyages'));
  $('network-mode').addEventListener('click',()=>setMode('network'));
  function updateMotionPreference(){
    $('motion-note').hidden=!reduced;
    document.documentElement.toggleAttribute('data-reduced-motion',reduced);
  }
  function togglePlayback(){
    if(reduced)return;
    paused=!paused;
    if(paused)stopDragMotion();
    if(!paused&&manualProgress!==null){
      const voyage=voyages[active],calls=voyage.ports.slice(1,-1).filter(p=>p.progress<manualProgress).length;
      elapsed=3+manualProgress*32+calls*1.3;manualProgress=null;
    }
    dirty=true;schedule();
  }
  function resetView(){
    stopDragMotion();
    lastInteraction=-Infinity;hover=null;tooltip.hidden=true;
    const focus=mode==='voyages'?voyages[active].focus:[53,8];
    if(mode==='network')networkTime=0;
    yaw=focus[0]*RAD;tilt=focus[1]*RAD;dirty=true;schedule();
  }
  $('voyage-progress').addEventListener('input',event=>{
    manualProgress=Number(event.target.value)/1000;paused=true;dirty=true;schedule();
  });
  // Continue from the chosen point when scrubbing ends; reduced motion stays static.
  $('voyage-progress').addEventListener('change',()=>{if(manualProgress!==null&&!reduced&&paused)togglePlayback();});
  function showTooltip(x,y){
    const hit=hits.filter(p=>Math.hypot(p.x-x,p.y-y)<p.radius).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
    if(!hit){tooltip.hidden=true;return;}
    tooltip.textContent=hit.country?`${hit.name}, ${hit.country}`:hit.name;
    tooltip.classList.toggle('passage',!!hit.passage);tooltip.hidden=false;
    tooltip.style.left=`${clamp(x+14,6,width-tooltip.offsetWidth-6)}px`;
    tooltip.style.top=`${clamp(y-42,6,height-tooltip.offsetHeight-36)}px`;
  }
  function stopDragMotion(){
    const captured=pointer?.id;
    pointer=null;dragging=false;dragMotion.reset(yaw,tilt);
    if(captured!==undefined&&canvas.hasPointerCapture(captured))canvas.releasePointerCapture(captured);
  }
  function pointerPosition(event,bounds=canvas.getBoundingClientRect()){return {x:event.clientX-bounds.left,y:event.clientY-bounds.top};}
  // Use input timestamps so a busy render cannot flatten the release velocity.
  function pointerTime(event){
    const now=performance.now();
    return Number.isFinite(event.timeStamp)&&Math.abs(now-event.timeStamp)<60000?event.timeStamp:now;
  }
  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    const point=pointerPosition(event);
    pointer={id:event.pointerId};dragging=true;hover=null;tooltip.hidden=true;
    lastInteraction=performance.now();
    dragMotion.begin(point.x,point.y,pointerTime(event),yaw,tilt,reduced);
    canvas.setPointerCapture(event.pointerId);
    if(event.pointerType==='mouse')event.preventDefault();
    schedule();
  });
  canvas.addEventListener('pointermove',event=>{
    const bounds=canvas.getBoundingClientRect(),point=pointerPosition(event,bounds);
    if(dragging&&pointer?.id===event.pointerId){
      lastInteraction=performance.now();
      const samples=event.getCoalescedEvents?.()||[];
      for(const sample of samples){
        const position=pointerPosition(sample,bounds);
        dragMotion.move(position.x,position.y,pointerTime(sample));
      }
      dragMotion.move(point.x,point.y,pointerTime(event));
      dirty=true;schedule();
    }else if(!dragging){hover=point;showTooltip(point.x,point.y);}
  });
  function endDrag(event){
    if(!dragging||pointer?.id!==event.pointerId)return;
    const time=pointerTime(event),cancelled=event.type!=='pointerup';
    if(!cancelled){const point=pointerPosition(event);dragMotion.move(point.x,point.y,time);}
    dragMotion.release(time,cancelled);
    yaw=dragMotion.yaw;tilt=dragMotion.tilt;
    dragging=false;pointer=null;lastInteraction=performance.now();dirty=true;schedule();
  }
  canvas.addEventListener('pointerup',endDrag);
  canvas.addEventListener('pointercancel',endDrag);
  canvas.addEventListener('lostpointercapture',endDrag);
  canvas.addEventListener('pointerleave',()=>{hover=null;tooltip.hidden=true;});
  canvas.addEventListener('keydown',event=>{
    if(event.code==='Space'){event.preventDefault();togglePlayback();return;}
    if(event.key==='Home'){event.preventDefault();resetView();return;}
    const delta={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[event.key];
    if(!delta)return;event.preventDefault();stopDragMotion();yaw+=delta[0];tilt=clamp(tilt+delta[1],-1.2,1.2);lastInteraction=performance.now();dirty=true;schedule();
  });
  function resize(){
    const bounds=canvas.getBoundingClientRect();width=bounds.width;height=bounds.height;dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    view.cx=width*.5;view.cy=height*.5;view.r=Math.min(width,height)*.415;dirty=true;schedule();
  }
  let layoutFrame=0,lastLayout='';
  function reportLayout(){
    layoutFrame=0;
    if(window.parent===window)return;
    const experience=document.querySelector('.voyage-experience');
    const rootBottom=experience.getBoundingClientRect().bottom+scrollY;
    const canvasBox=canvas.getBoundingClientRect();
    const globeBottom=canvasBox.top+scrollY+canvasBox.height*.5+Math.min(canvasBox.width,canvasBox.height)*.415;
    const panel=document.querySelector('.voyage-panel');
    const textBottom=Math.max(...[...panel.children].filter(el=>!el.hidden&&el.getClientRects().length).map(el=>el.getBoundingClientRect().bottom+scrollY));
    const height=Math.ceil(rootBottom);
    const bottomInset=Math.round(Math.max(0,rootBottom-Math.max(globeBottom,textBottom))*100)/100;
    const key=`${height}:${bottomInset}`;
    if(key===lastLayout)return;
    lastLayout=key;
    window.parent.postMessage({type:'bihar-globe-layout',height,bottomInset},'*');
  }
  function scheduleLayout(){if(!layoutFrame)layoutFrame=requestAnimationFrame(reportLayout);}
  new ResizeObserver(scheduleLayout).observe(document.querySelector('.voyage-experience'));
  window.addEventListener('message',event=>{
    if(event.source===window.parent&&event.data?.type==='bihar-globe-measure'){lastLayout='';scheduleLayout();}
  });
  document.fonts.ready.then(scheduleLayout);
  function tick(now){
    frame=0;const dt=lastTime?Math.min(.05,(now-lastTime)/1000):0;lastTime=now;
    const running=visible&&!document.hidden&&!paused&&!reduced&&!dragging&&!dragMotion.active;
    if(running){
      if(mode==='voyages'){
        elapsed+=dt;if(manualProgress===null&&elapsed>M.duration(voyages[active]))setActive((active+1)%voyages.length,true);
      }else networkTime+=dt;
    }
    let moving=false;
    if(dragMotion.active){
      const motion=dragMotion.step(dt);yaw=motion.yaw;tilt=motion.tilt;moving=motion.moving;
    }
    const idle=now-lastInteraction;
    if(!dragMotion.active&&!dragging&&!paused&&!reduced&&idle>8000){
      // Blend back in after the release settles; never snap to a stale yaw.
      const resume=Number.isFinite(idle)?1-Math.exp(-(idle-8000)/1200):1;
      if(mode==='network'){
        yaw-=dt*.025*resume;
        tilt+=(8*RAD-tilt)*(1-Math.exp(-dt*.6*resume));
      }else{
        const focus=voyages[active].focus;
        const target=focus[0]*RAD-Math.min(elapsed,42)*.0022;
        const delta=longitudeDelta((target-yaw)/RAD)*RAD;
        const blend=1-Math.exp(-dt*1.4*resume);
        yaw+=delta*blend;tilt+=(focus[1]*RAD-tilt)*blend;
        moving=Math.abs(delta)>.0001;
      }
    }
    if(dirty||running||moving)render();
    if(visible&&!document.hidden&&(!paused&&!reduced||dragging||dragMotion.active||moving))frame=requestAnimationFrame(tick);
    else lastTime=0;
  }
  function schedule(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(tick);}
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){lastTime=0;dirty=true;schedule();}else{stopDragMotion();cancelAnimationFrame(frame);frame=0;lastTime=0;}},{threshold:.01}).observe(canvas);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopDragMotion();cancelAnimationFrame(frame);frame=0;lastTime=0;}else{dirty=true;schedule();}});
  reducedQuery.addEventListener('change',event=>{stopDragMotion();reduced=event.matches||requestedReduced;paused=reduced;manualProgress=null;updateMotionPreference();if(mode==='voyages')setActive(active);else{yaw=53*RAD;tilt=8*RAD;dirty=true;schedule();}});
  document.fonts.ready.then(()=>{dirty=true;schedule();});
  updateCopy();setMode('network');updateMotionPreference();resize();
})();
