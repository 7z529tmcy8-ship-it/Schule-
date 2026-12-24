import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../lib/three.module.min.js';
import { createKite, KITE } from '../src/kite.js';
import { createSurfer, SURF } from '../src/surf.js';
import { createCoastalSession } from '../src/ride.js';
import { createCameraState,updateCameraState } from '../surf/camera-view.js';
import { createKiteView } from '../surf/kite-view.js';
const H=SURF.step,rad=Math.PI/180;
function flat(){return {c:0,height:()=>0,grad:(x,z,t,out=[0,0])=>{out[0]=out[1]=0;return out;},dhdt:()=>0,waterU:()=>0,info:(x,z,t,out={})=>Object.assign(out,{w:null,xi:0,part:0,A:0,Lf:1,bf:0}),bestWave:()=>-1};}
function player(opts={}){
 const F=flat(),kite=createKite({baseWind:12.5,...opts}),P=createSurfer(F,{kite});
 P.yaw=kite.course(P);P.vx=-Math.sin(P.yaw)*7;P.vz=-Math.cos(P.yaw)*7;P.speed=7;
 return {P,kite,F};
}
test('Kite Flachwasser: 60 Sekunden Fahrt >=20 km/h und Kreuzen >50m',()=>{
 const {P,kite}=player();let min=Infinity,events=[];
 for(let k=0;k<60/H;k++){P.step(H,{});min=Math.min(min,P.speed*3.6);events.push(...P.events.splice(0));
   if(k===30/H-1){const a=kite.state.wind.angle;assert.ok(Math.abs(P.x*Math.cos(a)-P.z*Math.sin(a))>50);}
 }
 assert.ok(min>=20,`${min} km/h`);assert.ok(!events.some(e=>e.t==='crash'||e.t==='newWave'));
});
test('Kite-Send: mindestens 5 über 1.5s, gelandet ohne Sturz, keine Endlosflüge',()=>{
 const {P,kite}=player();let phase='lower',pt=0,events=[],maxDelta=0,prev=0;
 for(let k=0;k<90/H;k++){
   pt+=H;let el=0;
   if(k*H<85){
     if(phase==='lower'){el=-1;if(kite.state.theta<23*rad||pt>2){phase='send';pt=0;}}
     else if(phase==='send'){el=1;if(!P.ground||kite.state.theta>83*rad||pt>2){phase='air';pt=0;}}
     else if(phase==='air'){el=P.ground?0:(kite.state.theta<68*rad?.2:0);if(P.ground&&pt>2){phase='wait';pt=0;}}
     else if(pt>3){phase='lower';pt=0;}
   }
   P.step(H,{kiteEl:el});events.push(...P.events.splice(0));
   maxDelta=Math.max(maxDelta,Math.abs(kite.state.force-prev));prev=kite.state.force;
 }
 const lands=events.filter(e=>e.t==='land'&&e.air>1.5);
 assert.ok(lands.length>=5,`nur ${lands.length} lange Sprünge`);
 assert.ok(lands.every(e=>e.air<=6&&['perfekt','sauber'].includes(e.grade)));
 assert.ok(!events.some(e=>e.t==='crash'));
 assert.equal(events.filter(e=>e.t==='takeoff').length,events.filter(e=>e.t==='land').length);
 assert.ok(maxDelta<=KITE.maxForce*.03+1e-6,`Zugsprung ${maxDelta}`);
});
test('Kite am Fensterrand im Wasser, automatisches Aufsteigen nach 2s',()=>{
 const {P,kite}=player();let wet=false,at=0;
 for(let k=0;k<4/H;k++){P.step(H,{kiteAz:-1,kiteEl:-1});if(kite.state.water){wet=true;at=P.t;break;}P.events.length=0;}
 assert.ok(wet,'Wasserfehler nicht erkannt');
 let recovered=false;
 for(let k=0;k<4/H;k++){P.step(H,{});if(!kite.state.water&&kite.state.theta>20*rad){recovered=true;assert.ok(P.t-at>=1.9);break;}P.events.length=0;}
 assert.ok(recovered,'Kite steigt nicht wieder auf');
});
test('Kite: identische Bahn bei 30/60/144 FPS und stetiger Wind',()=>{
 const run=fps=>{const {P,kite}=player();let n=0,prev=kite.state.force;for(let i=0;i<15*fps;i++){
   n+=P.advance(1/fps,{steer:.12,kiteAz:.18,kiteEl:0});assert.ok(Number.isFinite(kite.state.force));prev=kite.state.force;
 }return {x:P.x,z:P.z,t:P.t,n,force:kite.state.force};};
 const a=run(30);for(const b of [run(60),run(144)]){assert.equal(b.n,a.n);assert.ok(Math.hypot(b.x-a.x,b.z-a.z)<1e-7);}
 const {kite}=player();let prev=kite.windAt(0,0,0).speed;for(let t=H;t<60;t+=H){const v=kite.windAt(0,0,t).speed;assert.ok(Math.abs(v-prev)<.04);prev=v;}
});
test('Kite an Küstenwelle: Trimmen läuft aus, keine verlorene Welle im Flachwasser',()=>{
 const {P,coast}=createCoastalSession({preset:'gross',sport:'kite'});let events=[];
 for(let i=0;i<120/H&&!P.rideEnded;i++){P.step(H,{});events.push(...P.events.splice(0));}
 assert.ok(P.rideEnded);assert.ok(!events.some(e=>e.t==='crash'));assert.ok(coast.distance(P.x,P.z)>0);
});
test('Kite-Kamera: Schirm und Fahrer bei Fensterextremen in Ansicht, ohne Gier',()=>{
 const {P,F}=createCoastalSession({preset:'monster',sport:'kite'});const c=new THREE.PerspectiveCamera();
 for(const aspect of [1.5,.65])for(const phi of [-80,-35,0,35,80])for(const theta of [5,45,85]){
   const a=(30+phi)*rad,t=theta*rad,r=KITE.line*Math.cos(t);
   P.kite.offset=[Math.sin(a)*r,KITE.line*Math.sin(t),Math.cos(a)*r];
   const S=createCameraState();updateCameraState(S,P,F,1/60,aspect);
   c.aspect=aspect;c.fov=S.fov;c.position.set(S.pos.x,S.pos.y,S.pos.z);c.lookAt(S.look.x,S.look.y,S.look.z);c.updateProjectionMatrix();c.updateMatrixWorld();
   const k=new THREE.Vector3(P.x+P.kite.offset[0],P.y+P.kite.offset[1],P.z+P.kite.offset[2]).project(c);
   const q=new THREE.Vector3(P.x,P.y+1,P.z).project(c);
   assert.ok(Math.max(Math.abs(k.x),Math.abs(k.y),Math.abs(q.x),Math.abs(q.y))<1,`${aspect} ${phi} ${theta}: ${k.toArray()}`);
   assert.equal(S.pos.x,S.look.x);
 }
});
test('Kite-Modell: eine Kappe, vier dynamische Leinen, alle Punkte endlich',()=>{
 const {P}=createCoastalSession({sport:'kite'});P.step(H,{});
 const scene=new THREE.Scene(),view=createKiteView(scene);view.update(P,null);
 const lines=scene.getObjectByName('Kite: four lines');assert.equal(lines.geometry.attributes.position.count,4*10*2);
 assert.ok(lines.geometry.attributes.position.array.every(Number.isFinite));assert.ok(view.triangles<3000);
});
test('Kite-Kamera: dynamisches Windfenster im Hoch- und Querformat bleibt im Bild',()=>{
 for(const aspect of [1.5,.65]){
  const {P,F}=createCoastalSession({preset:'monster',sport:'kite'}),S=createCameraState(),c=new THREE.PerspectiveCamera();
  for(let f=0;f<60*60;f++){
   P.advance(1/60,{steer:.6*Math.sin(f/60*1.1),kiteEl:Math.sin(f/60*1.7),kiteAz:Math.sin(f/60*1.3)});
   updateCameraState(S,P,F,1/60,aspect);c.aspect=aspect;c.fov=S.fov;c.position.set(S.pos.x,S.pos.y,S.pos.z);c.lookAt(S.look.x,S.look.y,S.look.z);c.updateProjectionMatrix();c.updateMatrixWorld();
   for(const v of [new THREE.Vector3(P.x,P.y+1,P.z),new THREE.Vector3(P.x+P.kite.offset[0],P.y+P.kite.offset[1],P.z+P.kite.offset[2])]){
    const q=v.project(c);assert.ok(Math.max(Math.abs(q.x),Math.abs(q.y))<1,`${aspect} ${f}: ${q.toArray()}`);
   }
   assert.equal(S.pos.x,S.look.x);P.events.length=0;
  }
 }
});
