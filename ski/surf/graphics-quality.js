// The simulation is never slowed or altered by render quality. Auto resolution
// reacts to sustained measurements; menu/resize/inactive frames are excluded.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createGraphicsQuality(device=1,mode='auto'){
 const cap=clamp(Number(device)||1,.7,1.5);
 const floor=Math.min(cap,.65), state={mode,ratio:cap,avg:0,time:0,fast:0};
 function setMode(next){
  state.mode=['auto','low','high'].includes(next)?next:'auto';
  state.ratio=state.mode==='low'?Math.min(cap,.8):cap;
  state.avg=state.time=state.fast=0;return state.ratio;
 }
 function sample(dt){
  if(state.mode!=='auto'||dt<=0||dt>.45)return false;
  state.avg=state.avg?state.avg+(dt-state.avg)*.08:dt;
  state.time+=dt;
  state.fast=state.avg<.019?state.fast+dt:0;
  const before=state.ratio;
  if(state.time>=1.15&&state.avg>.035){state.ratio=Math.max(floor,state.ratio*.84);state.time=state.fast=0;}
  else if(state.fast>=9&&state.time>=9){state.ratio=Math.min(cap,state.ratio+.12);state.time=state.fast=0;}
  return Math.abs(before-state.ratio)>.012;
 }
 setMode(mode);return {state,setMode,sample};
}
