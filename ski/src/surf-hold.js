// Surf-only steering for two screen halves. Commands specify the desired
// direction along the crest, not an endlessly accumulating yaw rate.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Called after gravity/normal projection. Turn a single velocity vector on
// the tangent plane, preserving its magnitude before explicitly modeled drag.
export function steerHold(P,F,I,S,C,dt,inp){
 const active=Math.abs(inp.steer??0)>.2;
 if(active)P.rideDir=Math.sign(inp.steer);
 let rx=P.vx,rz=P.vz-S.U;
 const relative=Math.hypot(rx,rz,S.hx*rx+S.hz*rz);
 const horiz=Math.hypot(rx,rz);
 const current=horiz>.1?Math.atan2(rz,rx):Math.atan2(-Math.cos(P.yaw),-Math.sin(P.yaw));
 const dir=P.rideDir||Math.sign(P.vx)||I.w?.bDir||1;
 P.rideDir=dir;
 const face=I.w&&I.A>.32&&I.xi>-3&&I.xi<I.Lf+5;
 let target=current;
 if(face){
   // Stay in the useful part of the wave. The target z-speed changes smoothly
   // with the distance from the pocket; the lateral direction remains the player's.
   const desiredZ=F.c+clamp((C.pocket*I.Lf-I.xi)*1.25,-5.5,5.5);
   const down=clamp((desiredZ-S.U)/Math.max(3,horiz),-.82,.89);
   target=Math.atan2(down,dir*Math.sqrt(1-down*down));
 }else if(active){
   // On flat water hold a sideways line, rather than turning around in circles.
   target=Math.atan2(.18,dir*.984);
 }
 let err=wrap(target-current);
 // At an exactly opposite heading choose the turn toward the wave's trough.
 if(Math.abs(Math.abs(err)-Math.PI)<.035)err=Math.sin(current)<0?-Math.PI:Math.PI;
 const speedRate=clamp(16/Math.max(6,relative),.72,1.65);
 const desiredRate=clamp(err*(active?4.8:3.3),-speedRate,speedRate);
 P.turnRate=(P.turnRate||0)+(desiredRate-(P.turnRate||0))*(1-Math.exp(-dt/(active?.10:.17)));
 // Do not overshoot the requested direction after the player changes sides.
 let delta=P.turnRate*dt;
 if(Math.sign(delta)===Math.sign(err)&&Math.abs(delta)>Math.abs(err)){delta=err;P.turnRate=0;}
 const a=current+delta,dx=Math.cos(a),dz=Math.sin(a);
 const tangentNorm=Math.hypot(dx,dz,S.hx*dx+S.hz*dz);
 let v=relative;
 const broken=I.w?I.bf:0;
 // A carve redirects the motion. Resistive losses are proportional to actual
 // speed and a small turning cost; no extra force merely for holding a button.
 v=Math.max(0,v-(C.dragL*v+C.dragQ*.66*v*v+broken*C.foamDrag*v+.04*Math.abs(P.turnRate)*v)*dt);
 // Gentle paddle assist when an approaching wave is under the board, but
 // never a permanent acceleration in featureless flat water.
 if(face&&I.xi>I.Lf*.22&&I.xi<I.Lf+5&&P.vz<F.c-1.6&&v<9){
   v+=C.catchA*clamp((F.c-P.vz-1.6)/4,0,1)*clamp((9-v)/3,0,1)*dt;
 }
 // A small flow-fed carving impulse *only* while genuinely turning in a
 // usable, steep pocket. No input, no flat-water energy creation.
 const steep=Math.hypot(S.hx,S.hz),pocket=I.w?clamp((I.part-.3)/.4,0,1)*clamp(I.A/1.4,0,1):0;
 P.pump=active?C.pump*.27*Math.min(1,Math.abs(P.turnRate))*clamp(steep/.5,0,1)*pocket*(1-broken):0;
 v+=P.pump*dt;
 P.vx=v*dx/tangentNorm;P.vz=v*dz/tangentNorm+S.U;
 P.vy=S.ht+S.hx*P.vx+S.hz*P.vz;
 P.yaw=Math.atan2(-dx,-dz);
 P.rel=v;P.side=0;P.white=broken;
 // Visual lean follows the actual turn, not the held button.
 P.steerS=clamp(P.turnRate/1.65,-1,1);
}
