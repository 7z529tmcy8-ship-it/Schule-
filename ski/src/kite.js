// Surf-only point kite with fixed-step wind window and cable tension.
// Units: radians, metres, seconds, newtons. No cloth simulation.
import { hash1 } from './noise.js';
const RAD=Math.PI/180, L=22, RHO=1.225, AREA=16.5, CL=1.10, MASS=78, TOP=2700;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=(a,b,dt,t)=>a+(b-a)*(1-Math.exp(-dt/t));
const windAngle=30*RAD;
export const KITE=Object.freeze({line:L,area:AREA,mass:MASS,maxForce:TOP,minPhi:-80*RAD,maxPhi:80*RAD,minTheta:5*RAD,maxTheta:85*RAD});
export function createWind({seed=7,base}={}){
 const b=base??(9+hash1(seed*351+3)*5), phase=hash1(seed*143+17)*Math.PI*2;
 return (x,z,t)=>{
   const gust=.15*Math.sin(t*.72+x*.005-z*.004+phase)+.10*Math.sin(t*.43+z*.003+phase*1.7);
   const speed=b*(1+gust), angle=windAngle+.045*Math.sin(t*.19+x*.002+phase);
   return {speed,angle,x:Math.sin(angle)*speed,z:Math.cos(angle)*speed};
 };
}
export function createKite({seed=7,baseWind,phi=-35*RAD,theta=45*RAD}={}){
 const windAt=createWind({seed,base:baseWind});
 const S={phi,theta,phiV:0,thetaV:0,offset:[0,0,0],force:0,rawForce:0,ax:0,ay:0,az:0,wind:windAt(0,0,0),water:false,waterTimer:0,recover:0,launch:false,launchSpeed:0,unsafePull:false,boostTime:0};
 let started=false, sendImpulse=0, cooldown=0, crossT=0, boostHeld=false, wetT=0, tack=Math.sign(phi)||-1;
 function course(P){
   const ang=S.wind.angle+tack*1.18;
   return Math.atan2(-Math.sin(ang),-Math.cos(ang));
 }
 function offset(w,ph,th){const a=w.angle+ph,r=L*Math.cos(th);return [r*Math.sin(a),L*Math.sin(th),r*Math.cos(a)];}
 S.offset=offset(S.wind,S.phi,S.theta);
 function step(P,inp,dt){
   S.wind=windAt(P.x,P.z,P.t);
   const speed=Math.hypot(P.vx,P.vz), w=S.wind;
   const cross=P.vx*Math.cos(w.angle)-P.vz*Math.sin(w.angle);
   if(Math.abs(cross)>2.0) tack=Math.sign(cross);
   S.launch=false;S.launchSpeed=0;S.unsafePull=false;cooldown=Math.max(0,cooldown-dt);
   if(inp.kiteBoost&&!boostHeld)S.boostTime=1.3;
   boostHeld=!!inp.kiteBoost;
   S.boostTime=Math.max(0,S.boostTime-dt);
   let az=clamp(inp.kiteAz??0,-1,1), el=clamp(inp.kiteEl??0,-1,1);
   if(S.boostTime>0 && Math.abs(el)<.1)el=S.boostTime>.6?-.78:.95;
   const old=started?S.offset:offset(w,S.phi,S.theta);started=true;
   if(S.waterTimer>0){
     S.waterTimer=Math.max(0,S.waterTimer-dt);S.water=true;
     if(S.waterTimer<=1e-8){S.waterTimer=0;S.water=false;S.recover=1.4;}
   }
   if(S.recover>0){S.recover=Math.max(0,S.recover-dt);az=0;el=1;}
   const phPark=tack*35*RAD, thPark=45*RAD;
   const pr=S.water?0:Math.abs(az)>.035?az*1.65:clamp((phPark-S.phi)*2.1,-1.2,1.2);
   const tr=S.water?0:Math.abs(el)>.035?el*2.15:clamp((thPark-S.theta)*1.8,-1.35,1.35);
   S.phiV=ease(S.phiV,pr,dt,.12);S.thetaV=ease(S.thetaV,tr,dt,.10);
   S.phi=clamp(S.phi+S.phiV*dt,KITE.minPhi,KITE.maxPhi);
   S.theta=clamp(S.theta+S.thetaV*dt,KITE.minTheta,KITE.maxTheta);
   if((S.phi===KITE.minPhi&&S.phiV<0)||(S.phi===KITE.maxPhi&&S.phiV>0))S.phiV=0;
   if((S.theta===KITE.minTheta&&S.thetaV<0)||(S.theta===KITE.maxTheta&&S.thetaV>0))S.thetaV=0;
   if(!S.water&&S.recover<=0&&S.theta<=5.2*RAD&&Math.abs(S.phi)>55*RAD){wetT+=dt;if(wetT>.09){S.waterTimer=2;S.water=true;wetT=0;}}
   else wetT=0;
   const next=offset(w,S.phi,S.theta);S.offset=next;
   const rvx=w.x-P.vx-(next[0]-old[0])/dt, rvy=-P.vy-(next[1]-old[1])/dt, rvz=w.z-P.vz-(next[2]-old[2])/dt;
   const apparent=Math.hypot(rvx,rvy,rvz);S.apparent=apparent;
   const zone=(.07+.93*Math.cos(S.phi)**2)*(.09+.91*Math.max(0,Math.cos(S.theta))**1.25);
   // A taut line cannot pull from reversed flow. Angular motion is tangent
   // to the line; this efficiency removes self-acceleration faster-than-wind.
   const along=(rvx*next[0]+rvy*next[1]+rvz*next[2])/L;
   const passive=clamp(.19+along/Math.max(3,w.speed)*1.20,0,1);
   // Actively sweeping a kite across the wind generates lift from transverse
   // apparent flow as well. This bounded transient vanishes when parked,
   // so it cannot produce runaway acceleration from the rider's own speed.
   const crossSweep=(Math.abs(el)>.35||Math.abs(az)>.35)? .34*clamp(Math.hypot(S.thetaV,S.phiV)/2,0,1)*clamp(Math.abs(cross)/5,0,1):0;
   const efficiency=Math.max(passive,crossSweep);
   let raw=RHO*.5*AREA*CL*apparent**2*zone*efficiency;
   if(S.water||P.rideEnded||P.shoreFinish)raw=0;
   if(!P.ground&&P.air>.45)raw=Math.min(raw,MASS*8.6/Math.max(.15,Math.sin(S.theta))); // passive depower: do not sustain unlimited flight
   S.rawForce=clamp(raw,0,TOP);
   S.force+=clamp((S.rawForce-S.force)*(1-Math.exp(-dt/.10)),-TOP*.027,TOP*.027);
   const accel=S.force/(MASS*L);S.ax=next[0]*accel;S.ay=next[1]*accel;S.az=next[2]*accel;
   // Collect vertical cable impulse while actively sending the kite upwards.
   if(P.ground&&!P.shoreFinish&&!S.water&&cooldown===0&&el>.35&&S.thetaV>.6&&S.theta>34*RAD&&speed>3){
     sendImpulse+=Math.max(0,S.ay-9.81)*dt;
     if(sendImpulse>.20&&S.theta>39*RAD){S.launch=true;S.launchSpeed=clamp(5.5+sendImpulse*3,6.1,7.2);cooldown=1.6;sendImpulse=0;}
   } else sendImpulse*=Math.exp(-dt*5);
   const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw), lateral=Math.abs(S.ax*fz-S.az*fx);
   if(P.ground&&!S.water&&speed<2&&lateral>9.2){crossT+=dt;if(crossT>.45)S.unsafePull=true;}
   else crossT=Math.max(0,crossT-dt*3);
 }
 return {state:S,step,course,windAt};
}
