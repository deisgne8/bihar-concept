/* Shared spherical geometry for the globe renderer and route checks. */
(() => {
  'use strict';
  const RAD = Math.PI / 180;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const longitudeDelta = value => ((value + 180) % 360 + 360) % 360 - 180;
  const toVector = (lon, lat) => {
    lon *= RAD; lat *= RAD;
    return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
  };
  const toGeo = vector => [Math.atan2(vector[0], vector[2]) / RAD, Math.asin(clamp(vector[1], -1, 1)) / RAD];
  const angle = (a, b) => Math.acos(clamp(a[0]*b[0] + a[1]*b[1] + a[2]*b[2], -1, 1));
  const slerp = (a, b, t) => {
    const radians = angle(a,b);
    if (radians < 1e-8) return [...a];
    const denominator = Math.sin(radians);
    const x = Math.sin((1-t)*radians)/denominator, y = Math.sin(t*radians)/denominator;
    return a.map((value,i) => value*x + b[i]*y);
  };
  const rotate = (vector, yaw, tilt) => {
    const x = vector[0]*Math.cos(yaw)-vector[2]*Math.sin(yaw);
    const z = vector[0]*Math.sin(yaw)+vector[2]*Math.cos(yaw);
    return [x, vector[1]*Math.cos(tilt)-z*Math.sin(tilt), vector[1]*Math.sin(tilt)+z*Math.cos(tilt)];
  };
  function unwrap(points) {
    const result=[];
    for (const original of points) {
      const point=[...original];
      if (result.length) point[0]=result.at(-1)[0]+longitudeDelta(point[0]-result.at(-1)[0]);
      if (!result.length || Math.hypot(point[0]-result.at(-1)[0],point[1]-result.at(-1)[1])>1e-8) result.push(point);
    }
    return result;
  }
  const clearanceCache=new Map();
  function seaClearance(point) {
    const normalized=[longitudeDelta(point[0]),point[1]],key=normalized.join(',');
    if (clearanceCache.has(key)) return clearanceCache.get(key);
    const scale=Math.cos(point[1]*RAD);
    let closest=100;
    for (const arc of window.BiharGlobeGeography.coastlines) {
      for (let i=2;i<arc.length;i+=2) {
        if (Math.abs(arc[i]-arc[i-2])>180) continue;
        const ax=longitudeDelta(arc[i-2]-normalized[0])*scale,ay=arc[i-1]-point[1];
        const bx=ax+longitudeDelta(arc[i]-arc[i-2])*scale,by=arc[i+1]-point[1];
        if (Math.min(Math.abs(ax),Math.abs(bx))>11 || Math.min(Math.abs(ay),Math.abs(by))>11) continue;
        const dx=bx-ax,dy=by-ay,denominator=dx*dx+dy*dy;
        const t=denominator?clamp(-(ax*dx+ay*dy)/denominator,0,1):0;
        closest=Math.min(closest,(ax+t*dx)**2+(ay+t*dy)**2);
      }
    }
    const result=Math.sqrt(closest);
    clearanceCache.set(key,result);
    return result;
  }
  function buildRoute(start, waypoints, {step=.12,maxTurn=2}={}) {
    const course=unwrap([start,...waypoints]);
    const samples=[course[0]];
    const distance=(a,b)=>Math.hypot((b[0]-a[0])*Math.cos((a[1]+b[1])*.5*RAD),b[1]-a[1]);
    const lineTo=end=>{
      const begin=samples.at(-1),count=Math.max(1,Math.ceil(distance(begin,end)/.08));
      for (let i=1;i<=count;i++) samples.push(begin.map((v,j)=>v+(end[j]-v)*i/count));
    };
    for (let i=1;i<course.length-1;i++) {
      const previous=course[i-1],corner=course[i],next=course[i+1];
      const incoming=distance(previous,corner),outgoing=distance(corner,next);
      const trim=Math.min(maxTurn,incoming*.3,outgoing*.3,seaClearance(corner)*.35);
      if (trim<1e-6) {lineTo(corner);continue;}
      const entry=corner.map((v,j)=>v+(previous[j]-v)*trim/incoming);
      const exit=corner.map((v,j)=>v+(next[j]-v)*trim/outgoing);
      lineTo(entry);
      for (let sample=1;sample<=16;sample++) {
        const t=sample/16,u=1-t;
        samples.push(entry.map((v,j)=>u*u*v+2*u*t*corner[j]+t*t*exit[j]));
      }
    }
    lineTo(course.at(-1));
    const trace=samples.map(p=>toVector(...p)),lengths=[0];
    for (let i=1;i<trace.length;i++) lengths.push(lengths[i-1]+angle(trace[i-1],trace[i]));
    const length=lengths.at(-1),count=Math.max(2,Math.ceil(length/(step*RAD)));
    const points=[trace[0]];
    let segment=1;
    for (let i=1;i<count;i++) {
      const target=length*i/count;
      while(segment<lengths.length-1 && lengths[segment]<target) segment++;
      const span=lengths[segment]-lengths[segment-1];
      points.push(slerp(trace[segment-1],trace[segment],span?(target-lengths[segment-1])/span:0));
    }
    points.push(trace.at(-1));
    return {points,trace,length,geographic:samples};
  }
  function prepareVoyage(voyage) {
    const legs=voyage.legs.map((points,index)=>buildRoute([voyage.ports[index].lon,voyage.ports[index].lat],points,{maxTurn:4}));
    const offsets=[0];
    for (const leg of legs) offsets.push(offsets.at(-1)+leg.length);
    const total=offsets.at(-1);
    return {...voyage,legs,total,offsets,ports:voyage.ports.map((port,index)=>({...port,progress:offsets[index]/total,vector:toVector(port.lon,port.lat)})),edges:uniqueEdges(legs.map(leg=>leg.trace))};
  }
  function uniqueEdges(routes) {
    const seen=new Set(),edges=[];
    const key=point=>point.map(v=>v.toFixed(6)).join(',');
    for (const points of routes) for (let i=1;i<points.length;i++) {
      const a=key(points[i-1]),b=key(points[i]);
      if (a===b) continue;
      const edge=a<b?a+'|'+b:b+'|'+a;
      if (seen.has(edge)) continue;
      seen.add(edge);edges.push([points[i-1],points[i]]);
    }
    return edges;
  }
  function locate(voyage, progress) {
    const distance=clamp(progress,0,1)*voyage.total;
    let index=0;
    while(index<voyage.legs.length-1 && distance>voyage.offsets[index+1]) index++;
    const leg=voyage.legs[index],fraction=leg.length?(distance-voyage.offsets[index])/leg.length:0;
    const cursor=clamp(fraction,0,1)*(leg.points.length-1),base=Math.min(leg.points.length-2,Math.floor(cursor));
    return {vector:slerp(leg.points[base],leg.points[base+1],cursor-base),leg:index,cursor};
  }
  // Three seconds to settle the view, then a full traversal with brief port-call dwells.
  function voyageProgress(voyage, elapsed) {
    const travel=32,dwell=1.3;
    let time=Math.max(0,elapsed-3);
    for (let i=0;i<voyage.legs.length;i++) {
      const duration=travel*voyage.legs[i].length/voyage.total;
      if (time<=duration) return (voyage.offsets[i]+voyage.legs[i].length*time/duration)/voyage.total;
      time-=duration;
      if (i<voyage.legs.length-1) {
        if (time<dwell) return voyage.offsets[i+1]/voyage.total;
        time-=dwell;
      }
    }
    return 1;
  }
  const duration=voyage=>3+32+Math.max(0,voyage.legs.length-1)*1.3+6;
  window.BiharGlobeMath=Object.freeze({RAD,clamp,longitudeDelta,toVector,toGeo,angle,slerp,rotate,unwrap,buildRoute,prepareVoyage,uniqueEdges,locate,voyageProgress,duration});
})();
