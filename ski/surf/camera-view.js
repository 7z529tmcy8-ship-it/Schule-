// Fixed-landward camera. Independent of rendering so cutbacks can be regression-tested.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=(a,b,dt,tau)=>a+(b-a)*(1-Math.exp(-dt/tau));
const point=(x=0,y=0,z=0)=>({x,y,z});
export function createCameraState(mode='hinten'){return {pos:point(),look:point(),init:false,mode,dir:0,fov:56,rideY:0};}
// A stable shoulder camera from the trough, looking into the wave. Camera
// offsets (not world position) are damped. Right stays world +x, even during cutbacks.
function rideCamera(S,P,F,dt,aspect){
 const I=F.info(P.x,P.z,P.t,{}),A=I.w?I.A:0,large=Math.max(0,A-3);
 const portrait=clamp((1.1-aspect)/.65,0,1),v=clamp(P.vx/9,-1,1);
 const desiredX=-v*(3.25+large*.32), desiredZ=7.6+large*.65+portrait*1.6;
 const desiredY=1.8+large*.16;
 if(!S.init){S.offX=desiredX;S.offZ=desiredZ;S.offY=desiredY;S.fov=57;S.aimX=v*.8;S.aimY=1.05;S.rideY=P.y;S.rideCamY=NaN;S.init=true;}
 S.offX=ease(S.offX,desiredX,dt,.48);
 S.offZ=ease(S.offZ,desiredZ,dt,.35);
 S.offY=ease(S.offY,desiredY,dt,.25);
 S.rideY=ease(S.rideY,P.y,dt,P.ground?.18:.40);
 const x=P.x+S.offX,z=P.z+S.offZ;
 let minY=F.height(x,z,P.t)+1.35;
 // Check the whole camera-to-board sightline, not just camera clearance.
 // The final point is on the physical water surface plus a board-thickness margin.
 const by=P.y+.13;
 for(let j=1;j<=9;j++){
   const t=j/10,px=x+(P.x-x)*t,pz=z+(P.z-z)*t;
   const h=F.height(px,pz,P.t)+.09;
   minY=Math.max(minY,(h-by*t)/(1-t));
 }
 const targetY=Math.max(S.rideY+S.offY,minY);
 S.rideCamY=Number.isFinite(S.rideCamY)?Math.max(minY,ease(S.rideCamY,targetY,dt,.22)):targetY;
 // Bound vertical lag during a respawn or jump. The board remains well inside the frame.
 S.rideCamY=Math.max(minY,Math.min(S.rideCamY,P.y+5+large*.35));
 Object.assign(S.pos,point(x,S.rideCamY,z));
 S.aimX=ease(S.aimX,v*(.8+portrait*.15),dt,.30);
 S.aimY=ease(S.aimY,1.15+large*.15,dt,.25);
 Object.assign(S.look,point(P.x+S.aimX,P.y+S.aimY,P.z-1.65-large*.20));
 S.fov=ease(S.fov,56+portrait*5+Math.min(4,large),dt,.25);
 return S;
}
export function updateCameraState(S,P,F,dt,aspect=1.5){
 if(S.mode==='fahrt'&&!P.kite)return rideCamera(S,P,F,dt,aspect);
 const I=F.info(P.x,P.z,P.t,{}), A=I.w?I.A:0, large=Math.max(0,A-3.1), kite=P.kite;
 const initial=!S.init, side=S.mode==='seite';
 if(initial) {S.rideY=P.y; S.dir=Math.sign(P.vx||P.wave?.bDir||1);}
 S.rideY=ease(S.rideY,P.y,dt,P.ground?.18:.65);
 const heading=Math.abs(P.vx)>2?Math.sign(P.vx):(P.wave?.bDir||S.dir||1);
 S.dir=ease(S.dir,heading,dt,.45);
 let wx,wy,wz,lx,ly,lz,fov=56;
 if(side){
   const trough=I.w?Math.max(6,Math.min(11+large*.65,I.Lf-I.xi+1.4)):7;
   wx=P.x+S.dir*(4.4+large*.55);wz=P.z+trough;wy=F.height(wx,wz,P.t)+1.55;
   lx=P.x-S.dir*.8;ly=P.y+.85;lz=P.z-1.6;fov=56+Math.min(6,large*1.4);
 }else{
   // A higher, nearer view reveals the drop ahead instead of looking across the crest.
   let back=(kite?12:7.6)+large*(kite?.7:.40), height=(kite?5:4.7)+large*(kite?.44:.95);
   const shift=initial?P.x:ease(S.pos.x,P.x,dt,1.5);
   const maxLag=back*(P.holdMode?Math.min(.36,aspect*.22):.36);
   wx=clamp(shift,P.x-maxLag,P.x+maxLag);
   if(kite){
     // The canopy and rider must fit even when the wind window is at an edge.
     const k=kite.offset||[0,12,10], dx=P.x+k[0]-wx;
     const fit=(Math.abs(dx)+5.0)/(Math.tan(33*Math.PI/180)*Math.max(.35,aspect)*.82)-k[2]+4;
     back=Math.max(back,fit,6-k[2],Math.abs(k[1]-height)*.74-k[2]+6);
     wx=clamp(shift,P.x-back*.36,P.x+back*.36);
   }
   wz=P.z-back; wy=S.rideY+height;
   // Predict the crest's clearance before interpolation. A final safety floor
   // remains necessary for a sudden respawn or unusual moving surface.
   wy=Math.max(wy,F.height(wx,wz,P.t)+1.4,F.height(wx,wz+F.c*.22,P.t+.22)+1.3);
   lx=wx; lz=P.z+14; ly=S.rideY+(kite?.5:.2-large*.10);
   if(kite){
     const k=kite.offset||[0,12,10], angR=Math.atan2(P.y+1-wy,Math.max(1,P.z-wz));
     const angK=Math.atan2(P.y+k[1]-wy,Math.max(1,P.z+k[2]-wz));
     ly=wy+Math.tan((angR+angK)*.5)*(lz-wz);
     fov=clamp(Math.abs(angK-angR)*180/Math.PI+25,66,84);
   }else fov=58+7*clamp(large/3.5,0,1);
 }
 if(initial){Object.assign(S.pos,point(wx,wy,wz));Object.assign(S.look,point(lx,ly,lz));S.fov=fov;S.init=true;}
 S.pos.x=side?ease(S.pos.x,wx,dt,.23):wx;
 S.pos.z=ease(S.pos.z,wz,dt,side?.22:.18);
 if(kite&&!side)S.pos.z=Math.min(S.pos.z,wz);
 S.pos.y=ease(S.pos.y,wy,dt,P.ground?.20:.50);
 S.pos.y=Math.max(S.pos.y,F.height(S.pos.x,S.pos.z,P.t)+(side?.46:1.2));
 S.look.x=side?ease(S.look.x,lx,dt,.16):S.pos.x;
 S.look.y=ease(S.look.y,ly,dt,kite?.22:.24);S.look.z=side?ease(S.look.z,lz,dt,.16):Math.max(S.pos.z+4,lz);
 S.fov=ease(S.fov,fov,dt,.25);
 if(kite&&!side)S.fov=Math.max(S.fov,fov);
 // The filtered pitch and side lag can temporarily make the apparent wind
 // window wider than its static fit. Reserve space for the actual canopy,
 // including on a narrow portrait viewport; back away instead of yawing.
 if(kite&&!side){
   const k=kite.offset||[0,12,10],tan=Math.tan(S.fov*Math.PI/360);
   for(let n=0;n<7;n++){
     const pitch=Math.atan2(S.look.y-S.pos.y,S.look.z-S.pos.z),cp=Math.cos(pitch),sp=Math.sin(pitch);
     let extra=0;
     for(const [x,y,z,rx,ry] of [[P.x,P.y+1,P.z,1.05,1.25],[P.x+k[0],P.y+k[1],P.z+k[2],4.4,2.4]]){
       const dx=x-S.pos.x,dy=y-S.pos.y,dz=z-S.pos.z,depth=dy*sp+dz*cp;
       const ux=(Math.abs(dx)+rx)/(.92*tan*Math.max(.35,aspect));
       const uy=(Math.abs(dy*cp-dz*sp)+ry)/(.92*tan);
       extra=Math.max(extra,(Math.max(ux,uy)-depth+1.6)/Math.max(.25,cp));
     }
     if(extra<.03)break;
     S.pos.z-=extra;
     S.pos.y=Math.max(S.pos.y,F.height(S.pos.x,S.pos.z,P.t)+1.2);
   }
 }
 return S;
}
