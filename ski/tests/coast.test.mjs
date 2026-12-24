import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../lib/three.module.min.js';
import { createCoastalSession } from '../src/ride.js';
import { WAVE_PRESETS } from '../src/wave.js';
import { SURF } from '../src/surf.js';
import { createCameraState, updateCameraState } from '../surf/camera-view.js';
import { createCoastView } from '../surf/coast-view.js';
import { createWaterView } from '../surf/water-view.js';
const H=SURF.step;

test('Landwärtskamera: Cutbacks ändern den Gierwinkel nicht, Wasserfreiheit bleibt',()=>{
 const {P,F}=createCoastalSession({preset:'monster'}),S=createCameraState();let maxYaw=0;
 for(let k=0;k<15*120;k++){
   P.step(H,{steer:k<400?.8:k<800?-.8:0});
   updateCameraState(S,P,F,H,1.5);
   const yaw=Math.atan2(S.look.x-S.pos.x,S.look.z-S.pos.z);
   maxYaw=Math.max(maxYaw,Math.abs(yaw)*180/Math.PI);
   assert.ok(S.pos.y>=F.height(S.pos.x,S.pos.z,P.t)+1.2-1e-8);
   assert.ok(S.look.z>S.pos.z&&S.look.z===P.z+14);
   P.events.length=0;
 }
 assert.ok(maxYaw<=3,`Gierwinkel ${maxYaw}`);
});

test('Alle Wellengrößen erreichen die Küste durch Trimmen unter 120 s, sanfter Stopp und nächster Ritt',()=>{
 for(const preset of Object.keys(WAVE_PRESETS)){
   const session=createCoastalSession({preset}),{P,F,coast}=session,start=P.t,events=[];
   for(let k=0;k<120/H&&!P.rideEnded;k++){P.step(H,{});events.push(...P.events.splice(0));assert.ok(coast.distance(P.x,P.z)>0);}
   assert.ok(P.rideEnded,`${preset}: kein Ende`);
   assert.equal(events.filter(e=>e.t==='rideEnd').length,1);assert.ok(!events.some(e=>e.t==='crash'),preset);
   assert.equal(P.speed,0);assert.ok(P.t-start<120);assert.ok(P.score.points>0);assert.ok(P.score.topSpeed>0);
   const wave=P.startWave;session.restart();assert.notEqual(session.P.startWave,wave);
   assert.equal(session.P.score.points,0);assert.ok(coast.distance(session.P.x,session.P.z)>450);
 }
});

test('Canyon: Rinne tiefer, höchste physische Welle über Rinne mindestens 1.3x Nebenbereich',()=>{
 const {F,coast:C}=createCoastalSession({preset:'monster'});
 assert.ok(C.depth(C.canyonX,C.Z_SHORE-430)>C.depth(C.canyonX+450,C.Z_SHORE-430)+40);
 let canyon=0,off=0;
 for(let i=2;i<10;i++){const w=F.wave(i);for(let t=w.t0+20;t<w.t0+w.life-18;t+=.25)for(const [x,hit] of [[C.canyonX,true],[C.canyonX+450,false]]){
   const L=F.localAt(i,x,t),d=C.distance(x,L.zc);
   if(d>160&&d<220){const h=F.height(x,L.zc,t);if(hit)canyon=Math.max(canyon,h);else off=Math.max(off,h);}
 }}
 assert.ok(off>0&&canyon>=off*1.3,`${canyon} vs ${off}`);
});

test('Küstensampling: keine Höhenstufen >0.12 m/Schritt auf allen vier Presets, auch am Ufer',()=>{
 for(const preset of Object.keys(WAVE_PRESETS)){
   const {F,coast:C}=createCoastalSession({preset});let max=0;
   for(let t=60;t<180;t+=1.3)for(const x of [C.canyonX-190,C.canyonX,C.canyonX+150,0,-800])for(let z=C.Z_SHORE-525;z<C.Z_SHORE+20;z+=1){
     max=Math.max(max,Math.abs(F.height(x,z,t+H)-F.height(x,z,t)));
   }
   assert.ok(max<.12,`${preset}: ${max} m pro Schritt`);
   for(const x of [C.canyonX,C.headlandX,0,500])for(const offset of [0,.5,4,50]){
     const z=C.shoreAt(x)+offset;
     assert.ok(F.height(x,z,100)<=C.landHeight(x,z)-.02+1e-8);
   }
 }
});

test('Küstenspalten entsprechen Höhenfunktion; Schaum und Kamm bleiben endlich',()=>{
 const {F,coast:C}=createCoastalSession({preset:'monster'});
 const N=400,hs=new Float32Array(N),foam=new Float32Array(N),crest=new Float32Array(N);
 for(const x of [C.headlandX,C.canyonX,0,500])for(const t of [60,95,115,144]){
   F.sampleColumn(x,C.Z_SHORE-500,1.8,N,t,hs,foam,0,1,crest);
   for(let j=0;j<N;j++){
     assert.ok(Math.abs(hs[j]-F.height(x,C.Z_SHORE-500+j*1.8,t))<1e-5,`Höhe ${x} ${j}`);
     assert.ok(foam[j]>=0&&foam[j]<=1&&crest[j]>=0&&crest[j]<=1);
   }
 }
});

test('Originale Küste: Meshbudget und Dreiecke eingehalten, Fernwasser erreicht Küste',()=>{
 const {P,F,coast:C}=createCoastalSession({preset:'monster'}),scene=new THREE.Scene();
 const coast=createCoastView(scene,C);assert.ok(coast.meshCount<=8&&coast.triangles<=80000);
 for(const m of scene.children)assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
 const water=createWaterView(scene,F,new THREE.Vector3(-.6,.4,.6).normalize()),cam=new THREE.PerspectiveCamera();
 cam.position.set(P.x,P.y+4,P.z-9);water.update(P,cam);
 const far=scene.getObjectByName('Surf: Fernraster');assert.ok(far.geometry.attributes.position.array.some((v,i)=>i%3===2&&v>C.Z_SHORE));
 assert.equal(far.material.uniforms.uCoast.value,1);
});
