// Points are accumulated on simulation steps, not rendered frames.
export function createRideScore(){
 const S={points:0,combo:1,topSpeed:0,airTime:0,longestAir:0,jumps:0,cutbacks:0,elapsed:0,waveTime:0,lastDir:0,sinceCut:10};
 function award(value){S.points+=value*S.combo;S.combo=Math.min(4,S.combo+.25);}
 function tick(P,F,dt,events=[]){
   if(P.rideEnded&&!events.some(e=>e.t==='rideEnd'))return;
   S.elapsed+=dt;S.topSpeed=Math.max(S.topSpeed,P.speed*3.6);S.waveTime=P.rideT;
   S.sinceCut+=dt;
   const I=F.info(P.x,P.z,P.t,{}), fr=I.w?F.breakX(I.w.i,P.t):null, lead=fr==null?Infinity:I.w.bDir*(P.x-fr);
   const pocket=I.w&&I.part>.35&&I.bf<.45, close=lead>=0&&lead<35;
   if(P.ground&&P.onFace>.3&&!P.crash)S.points+=dt*(8+(pocket?Math.min(30,P.speed*1.35):0)+(close?14:0))*S.combo;
   else if(P.ground&&P.kite&&!P.crash)S.points+=dt*Math.min(9,P.speed*.6);
   const dir=Math.abs(P.vx)>3?Math.sign(P.vx):0;
   if(dir&&S.lastDir&&dir!==S.lastDir&&S.sinceCut>.8&&lead<70&&lead>-12&&P.ground&&!P.crash){S.cutbacks++;S.sinceCut=0;award(110);}
   if(dir)S.lastDir=dir;
   for(const e of events){
     if(e.t==='crash'||e.t==='newWave'){S.combo=1;S.lastDir=0;}
     else if(e.t==='land'&&e.air>.3){
       S.jumps++;S.longestAir=Math.max(S.longestAir,e.air);S.airTime+=e.air;
       const grade=e.grade==='perfekt'?1.25:e.grade==='sauber'?1:.55;
       award(grade*(e.air*65+Math.abs(e.spins||0)*.35+(e.flips||0)*110+(e.kite?(e.height||0)*42:0)));
     }
   }
 }
 return {state:S,tick,summary:()=>({...S,points:Math.round(S.points),topSpeed:Math.round(S.topSpeed)})};
}
