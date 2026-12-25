// Surf-only steering for two screen halves. Commands specify the desired
// direction along the crest, not an endlessly accumulating yaw rate.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Called after gravity/normal projection. Turn a single velocity vector on
// the tangent plane, preserving its magnitude before explicitly modeled drag.
export function steerHold(P,F,I,S,C,dt,inp){
 // Lenken wie beim Snowboard: halten = das Board dreht weiter (rechts halten = Rechtskurve), solange gehalten wird.
 // Loslassen = geradeaus auf der aktuellen Linie. Eine sanfte Hilfe passt dann nur an, wie steil man die Flanke
 // hinunter/hinauf fährt (Pocket), wechselt aber nie die Seite und fährt nie „von allein“ nach links oder rechts.
 const u=clamp(inp.steer??0,-1,1), active=Math.abs(u)>.2;
 let rx=P.vx,rz=P.vz-S.U;
 const relative=Math.hypot(rx,rz,S.hx*rx+S.hz*rz);
 const horiz=Math.hypot(rx,rz);
 // Winkel in der x-z-Ebene (0 = +x, π/2 = +z zum Ufer); Rechtskurve = Winkel wächst
 const current=horiz>.5?Math.atan2(rz,rx):Math.atan2(-Math.cos(P.yaw),-Math.sin(P.yaw));
 const face=I.w&&I.A>.32&&I.xi>-3&&I.xi<I.Lf+5;
 const rate=clamp(16/Math.max(6,relative),.85,1.9);
 let want=0;
 if(active) want=u*rate;
 else if(face&&Math.abs(Math.cos(current))>.35){
   const side=Math.sign(Math.cos(current));
   const desiredZ=F.c+clamp((C.pocket*I.Lf-I.xi)*1.25,-5.5,5.5);
   const down=clamp((desiredZ-S.U)/Math.max(3,horiz),-.82,.89);
   const target=Math.atan2(down,side*Math.sqrt(1-down*down));
   want=clamp(wrap(target-current)*1.6,-.7,.7);
 }
 P.turnRate=(P.turnRate||0)+(want-(P.turnRate||0))*(1-Math.exp(-dt/(active?.10:.18)));
 const delta=P.turnRate*dt;
 if(active)P.rideDir=Math.sign(Math.cos(current+delta))||P.rideDir||1;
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
