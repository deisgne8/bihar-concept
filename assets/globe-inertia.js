/* Direct pointer tracking, frame-independent release momentum and elastic latitude limits. */
(() => {
  'use strict';
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const limit=1.15,elasticRange=.16,maxSpeed=3.2;
  const releaseSpring={frequency:10,dampingRatio:.46};
  function spring(position,velocity,target,dt,{frequency,dampingRatio}){
    const damping=frequency*dampingRatio;
    const oscillation=frequency*Math.sqrt(1-dampingRatio*dampingRatio);
    const fade=Math.exp(-damping*dt),cos=Math.cos(oscillation*dt),sin=Math.sin(oscillation*dt);
    const displacement=position-target;
    return [
      target+fade*(displacement*cos+(velocity+damping*displacement)*sin/oscillation),
      fade*(velocity*cos-(damping*velocity+frequency*frequency*displacement)*sin/oscillation)
    ];
  }
  function elastic(value){
    const excess=Math.abs(value)-limit;
    return excess<=0?value:Math.sign(value)*(limit+elasticRange*(1-Math.exp(-excess/elasticRange)));
  }
  class GlobeInertia {
    constructor(){this.reset(0,0);}
    reset(yaw,tilt){
      this.yaw=this.targetYaw=yaw;this.tilt=this.targetTilt=this.rawTilt=tilt;
      this.yawVelocity=this.tiltVelocity=0;
      this.active=this.dragging=false;this.samples=[];
    }
    begin(x,y,time,yaw,tilt,reduced=false){
      this.reset(yaw,tilt);this.x=x;this.y=y;this.reduced=reduced;
      this.active=this.dragging=true;
      this.samples.push({time,yaw,tilt});
    }
    move(x,y,time){
      if(!this.dragging)return;
      const dx=x-this.x,dy=y-this.y;
      if(!dx&&!dy)return;
      this.x=x;this.y=y;
      this.targetYaw-=dx*.006;this.rawTilt+=dy*.006;
      this.targetTilt=this.reduced?clamp(this.rawTilt,-limit,limit):elastic(this.rawTilt);
      this.samples.push({time,yaw:this.targetYaw,tilt:this.targetTilt});
      while(this.samples.length>2&&this.samples[1].time<time-90)this.samples.shift();
      // Pointer position owns the held pose. Springs apply only after release.
      this.yaw=this.targetYaw;this.tilt=this.targetTilt;
      const first=this.samples[0],last=this.samples.at(-1),span=(last.time-first.time)/1000;
      this.yawVelocity=span>.002?clamp((last.yaw-first.yaw)/span,-maxSpeed,maxSpeed):0;
      this.tiltVelocity=span>.002?clamp((last.tilt-first.tilt)/span,-maxSpeed,maxSpeed):0;
    }
    release(time,cancelled=false){
      if(!this.dragging)return;
      this.dragging=false;
      const first=this.samples[0],last=this.samples.at(-1),span=(last.time-first.time)/1000;
      let speedYaw=0,speedTilt=0;
      if(!this.reduced&&!cancelled&&time-last.time<90&&span>.002){
        const freshness=Math.exp(-Math.max(0,time-last.time)/45);
        speedYaw=clamp((last.yaw-first.yaw)/span,-maxSpeed,maxSpeed)*freshness;
        speedTilt=clamp((last.tilt-first.tilt)/span,-maxSpeed,maxSpeed)*freshness;
      }
      // A fixed landing pose makes the spring overshoot and return visibly.
      // A continuously drifting friction target only produced a one-way glide.
      this.targetYaw=this.yaw+clamp(speedYaw*.22,-.45,.45);
      this.targetTilt=clamp(this.tilt+clamp(speedTilt*.18,-.3,.3),-limit,limit);
      this.yawVelocity=speedYaw;this.tiltVelocity=speedTilt;
      if(cancelled){
        this.targetYaw=this.yaw;this.targetTilt=clamp(this.tilt,-limit,limit);
        this.yawVelocity=this.tiltVelocity=0;
      }
      if(this.reduced)this.reset(this.targetYaw,this.targetTilt);
      this.samples=[];
    }
    step(seconds){
      if(!this.active||this.reduced||this.dragging)return {yaw:this.yaw,tilt:this.tilt,moving:false};
      // Small, analytic spring steps keep the same feel at 30, 60 and 120 Hz.
      const steps=Math.max(1,Math.ceil(seconds/(1/120))),dt=seconds/steps;
      for(let i=0;i<steps;i++){
        [this.yaw,this.yawVelocity]=spring(this.yaw,this.yawVelocity,this.targetYaw,dt,releaseSpring);
        [this.tilt,this.tiltVelocity]=spring(this.tilt,this.tiltVelocity,this.targetTilt,dt,releaseSpring);
      }
      const moving=Math.abs(this.targetYaw-this.yaw)+Math.abs(this.targetTilt-this.tilt)>1e-5||
        Math.abs(this.yawVelocity)+Math.abs(this.tiltVelocity)>.0005;
      if(!this.dragging&&!moving){this.reset(this.targetYaw,this.targetTilt);}
      return {yaw:this.yaw,tilt:this.tilt,moving};
    }
  }
  window.BiharGlobeInertia=GlobeInertia;
})();
