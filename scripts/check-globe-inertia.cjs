/* Behaviour checks for release momentum, elastic limits and motion preferences. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const context={window:{}};vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/globe-inertia.js'),'utf8'),context);
const Inertia=context.window.BiharGlobeInertia;
function flick({yaw=0,tilt=0,x=40,y=0,reduced=false}={}){
  const motion=new Inertia();motion.begin(0,0,0,yaw,tilt,reduced);
  for(let i=1;i<=12;i++){motion.move(x*i/12,y*i/12,i*16);motion.step(.016);}
  return motion;
}
function advance(motion,seconds,fps=60){for(let i=0;i<Math.round(seconds*fps);i++)motion.step(1/fps);}
const released=flick(),atRelease=released.yaw,velocityAtRelease=released.yawVelocity;
released.release(192);
assert.equal(released.yaw,atRelease,'release does not change position');
assert.equal(released.yawVelocity,velocityAtRelease,'release preserves the sampled drag velocity');
const landing=released.targetYaw;
let peak=released.yaw,returned=false;
for(let i=0;i<240;i++){
  released.step(1/120);
  peak=Math.min(peak,released.yaw);
  if(peak<landing-.01&&released.yaw>peak+.01)returned=true;
}
assert(peak<landing-.01,'release visibly overshoots its landing pose');
assert(returned,'release reverses after overshoot and springs back');
assert(Math.abs(peak-landing)<.15,'release bounce stays restrained');
assert(Math.abs(peak-atRelease)>.1,'the globe travels in the drag direction after release');
advance(released,2);
assert(!released.active,'the spring settles instead of running forever');
// The held pose must follow immediately, including a direction change between frames.
const direct=new Inertia();direct.begin(0,0,0,0,0);
direct.move(100,20,16);
assert.equal(direct.yaw,-.6,'dragging follows the pointer without waiting for a spring or frame');
assert.equal(direct.tilt,.12,'vertical dragging follows the pointer immediately');
direct.move(60,10,32);
assert.equal(direct.yaw,-.36,'changing drag direction updates the held pose immediately');
const directYaw=direct.yaw;direct.step(.05);
assert.equal(direct.yaw,directYaw,'a held pose does not continue drifting behind the pointer');
const results=[30,60,120].map(fps=>{const motion=flick();motion.release(192);advance(motion,1.5,fps);return motion.yaw;});
assert(Math.max(...results)-Math.min(...results)<1e-6,'settling does not depend on frame rate');
const delayed=flick();delayed.release(242);assert(Math.abs(delayed.yawVelocity)<.5,'release velocity fades when the pointer has slowed or stopped');
const held=flick();advance(held,1);const heldYaw=held.yaw;held.release(1192);advance(held,2);
assert(Math.abs(held.yaw-heldYaw)<.0001,'holding still before release does not create a fling');
const cancelled=flick();const cancelledYaw=cancelled.yaw;cancelled.release(192,true);advance(cancelled,2);
assert.equal(cancelled.yaw,cancelledYaw,'pointer cancellation does not launch inertia');
const polar=flick({y:900});
assert(polar.targetTilt>1.15&&polar.targetTilt<1.31,'dragging beyond the pole has elastic resistance');
polar.release(192);for(let i=0;i<240;i++){polar.step(1/60);assert(Number.isFinite(polar.tilt)&&Math.abs(polar.tilt)<1.33,'elastic movement stays bounded');}
assert(Math.abs(polar.tilt-1.15)<1e-5,'the elastic edge returns to the allowed latitude');
const reduced=flick({reduced:true});assert(Math.abs(reduced.yaw+.24)<1e-10,'reduced motion follows the pointer directly');
reduced.release(192);const reducedYaw=reduced.yaw;advance(reduced,3);
assert.equal(reduced.yaw,reducedYaw,'reduced motion has no release animation');assert(!reduced.active);
const interrupted=flick();interrupted.release(192);advance(interrupted,.2);const interruptedYaw=interrupted.yaw;
interrupted.begin(10,10,392,interrupted.yaw,interrupted.tilt);
assert.equal(interrupted.yaw,interruptedYaw,'a new drag picks up the current pose');assert.equal(interrupted.yawVelocity,0);
const dateline=flick({yaw:3.1,x:-40});dateline.release(192);advance(dateline,1);
assert(dateline.yaw>Math.PI,'rotation crosses the date line without wrapping or snapping');
console.log('PASS: immediate pointer tracking, direction reversal, release continuity, visible overshoot and spring return, 30/60/120 Hz parity, stationary release, pointer cancellation, bounded elastic recoil, reduced motion and interrupted drags.');
console.log('Frame-rate spread:',(Math.max(...results)-Math.min(...results)).toExponential(2),'radians.');
