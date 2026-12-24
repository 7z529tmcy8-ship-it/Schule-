import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../lib/three.module.min.js';
import { createGraphicsQuality } from '../surf/graphics-quality.js';
import { createCoastalSession } from '../src/ride.js';
import { createWaterView } from '../surf/water-view.js';
import { createCameraState,updateCameraState } from '../surf/camera-view.js';

test('Grafikautomatik senkt Auflösung bei dauerhaft langsamen Frames und hat eine Untergrenze',()=>{
 const q=createGraphicsQuality(2);assert.equal(q.state.ratio,1.5);
 for(let k=0;k<200;k++)q.sample(.12);
 assert.equal(q.state.ratio,.65);
 for(let k=0;k<12*60;k++)q.sample(1/60);
 assert.ok(q.state.ratio>.65&&q.state.ratio<=1.5);
 q.setMode('high');for(let k=0;k<100;k++)q.sample(.15);assert.equal(q.state.ratio,1.5);
 q.setMode('low');assert.equal(q.state.ratio,.8);
});
test('Küste: steile Felswand mit Plateau und unveränderter Wasserlinie',()=>{
 const {coast:C}=createCoastalSession({preset:'monster'}),x=C.headlandX,z=C.shoreAt(x);
 assert.equal(C.landHeight(x,z),0);
 const wall=C.landHeight(x,z+11)-C.landHeight(x,z+3);
 assert.ok(wall>40,`Felsanstieg ${wall}`);
 assert.ok(C.landHeight(x,z+18)>75);
 assert.ok(Math.abs(C.landHeight(x,z+35)-C.landHeight(x,z+20))<12);
});
test('Küstenraster: weniger Dreiecke, unveränderte exakte Nahhöhe und Fernreichweite',()=>{
 const {P,F,coast}=createCoastalSession({preset:'monster'}),scene=new THREE.Scene();
 const c=new THREE.PerspectiveCamera(),w=createWaterView(scene,F,new THREE.Vector3(-.6,.6,-.4));
 c.position.set(P.x,P.y+5,P.z-9);w.update(P,c);
 const near=scene.getObjectByName('Surf: Nahraster'),far=scene.getObjectByName('Surf: Fernraster');
 const triangles=(near.geometry.index.count+far.geometry.index.count)/3;
 assert.ok(triangles<45000,`${triangles}`);
 const pos=near.geometry.attributes.position;
 for(let k=0;k<pos.count;k+=23)assert.ok(Math.abs(pos.getY(k)-F.height(pos.getX(k),pos.getZ(k),P.t))<.0002);
 assert.ok(Array.from(far.geometry.attributes.position.array).some((v,i)=>i%3===2&&v>coast.Z_SHORE));
});
test('Monster-Rückkamera: Fahrer und Küstenhorizont im Bild bei landwärts gerichtetem Blick',()=>{
 const {P,F}=createCoastalSession({preset:'monster'}),S=createCameraState(),c=new THREE.PerspectiveCamera();
 for(let k=0;k<45*30;k++){
  P.advance(1/30,{});updateCameraState(S,P,F,1/30,1.55);c.aspect=1.55;c.fov=S.fov;c.position.set(S.pos.x,S.pos.y,S.pos.z);c.lookAt(S.look.x,S.look.y,S.look.z);c.updateProjectionMatrix();c.updateMatrixWorld();
  const rider=new THREE.Vector3(P.x,P.y+1,P.z).project(c),shore=new THREE.Vector3(S.pos.x,0,S.pos.z+1300).project(c);
  assert.ok(Math.abs(rider.x)<1&&Math.abs(rider.y)<1,`Fahrer außerhalb bei ${k}`);
  assert.ok(Math.abs(shore.y)<1,`Küstenblick abgeschnitten bei ${k}`);
  assert.equal(S.pos.x,S.look.x); P.events.length=0;
 }
});
