import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../lib/three.module.min.js';
import { createWaveField } from '../src/wave.js';
import { createSurfer, SURF } from '../src/surf.js';
import { createWaterView } from '../surf/water-view.js';

test('Render-Meshes: nahe Wasserhöhe exakt, Lippe rollt nach vorn und zurück, keine ungültigen Werte', () => {
  const F = createWaveField(), P = createSurfer(F), scene = new THREE.Scene();
  const water = createWaterView(scene, F, new THREE.Vector3(-.45,.62,.64).normalize());
  P.placeAt(0, 60);
  const camera = new THREE.PerspectiveCamera();
  for(let k=0;k<12*120;k++)P.step(SURF.step,{});
  camera.position.set(P.x, P.y + 2, P.z + 7);
  water.update(P, camera);
  const near=scene.getObjectByName('Surf: Nahraster'), lip=scene.getObjectByName('Surf: bewegte Bruchlippe');
  assert.ok(lip.visible, 'fehlende aktive Bruchlippe');
  for(const m of scene.children) for(const key of ['position','normal','aFoam','aCrest']) {
    assert.ok(m.geometry.attributes[key].array.every(Number.isFinite), `${m.name} ${key}: NaN/Inf`);
  }
  const pos=near.geometry.attributes.position;
  for(let k=0;k<pos.count;k+=17){
    assert.ok(Math.abs(pos.getY(k)-F.height(pos.getX(k),pos.getZ(k),P.t))<.0002);
  }
  // Mitten in der Curl-Sektion steigt die Oberfläche und rollt dann tatsächlich zurück.
  const a=lip.geometry.attributes.position, i=26, stride=53;
  const zs=Array.from({length:14},(_,j)=>a.getZ(j*stride+i));
  assert.ok(Math.max(...zs) > zs[0]+.3, 'Curl steht nicht über');
  assert.ok(Math.max(...zs) > zs.at(-1)+.05, 'Lippe rollt nicht zurück');
});
