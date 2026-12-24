// Leben am Berg (Open World): andere Snowboarder und Skifahrer auf den Routen, Leute vor Hotels und Stationen,
// eine Pistenraupe mit Scheinwerfern. Einfache, feste Bewegungsabläufe auf den Routen – keine KI, keine Wege durch
// Häuser. Weit entfernte Figuren werden ausgeblendet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { boxG, propMat } from './world.js';
import * as W from './terrain-world.js';
import { groundH } from './terrain.js';
import { hash1 } from './noise.js';

const JACKETS = [0xd8262e, 0x1f5fd6, 0xf2c230, 0x2aa86a, 0xff6a1a, 0x8a3ad6, 0x111111, 0xf2f2f2, 0x14a3b8];
const ROUTES = ['panorama', 'grat', 'slopestyle', 'pipe', 'dorf', 'tal', 'eisfeld', 'schlucht', 'moraene', 'ostflanke', 'ufer', 'fluss', 'pass', 'bigair', 'daecher'];

export function createLife(scene) {
  // Fahrer: Brett/Ski, Körper, Kopf mit Helm – je ein InstancedMesh, Farbe pro Fahrer
  const N = 26, P = 34;
  const boardG = mergeGeometries([boxG(0.3, 0.05, 1.5, 0x1d2b44)]), skiG = mergeGeometries([boxG(0.1, 0.05, 1.7, 0x1d2b44, -0.16), boxG(0.1, 0.05, 1.7, 0x1d2b44, 0.16)]);
  const bodyG = mergeGeometries([boxG(0.42, 0.62, 0.3, 0xffffff, 0, 0.82), boxG(0.36, 0.72, 0.26, 0x2a2e36, 0, 0.08), boxG(0.62, 0.14, 0.14, 0xffffff, 0, 1.25)]), headG = mergeGeometries([boxG(0.3, 0.3, 0.3, 0xe8b48a, 0, 1.45), boxG(0.33, 0.18, 0.33, 0x15161a, 0, 1.62), boxG(0.28, 0.08, 0.06, 0xff8a1a, 0, 1.52, -0.17)]);
  const mk = (g, n) => { const im = new THREE.InstancedMesh(g, propMat, n); im.castShadow = true; im.frustumCulled = false; scene.add(im); return im; };
  const boards = mk(boardG, N), skis = mk(skiG, N), bodies = mk(bodyG, N + P), heads = mk(headG, N + P);
  const riders = Array.from({ length: N }, (_, i) => ({ route: W.pathById(ROUTES[i % ROUTES.length]), t: hash1(i * 7) * 600, v: 9 + hash1(i * 3) * 7, ph: hash1(i * 11) * 6.28, ski: hash1(i * 5) > 0.55, amp: 3 + hash1(i * 13) * 6 }));
  const col = new THREE.Color();
  riders.forEach((r, i) => { bodies.setColorAt(i, col.set(JACKETS[i % JACKETS.length])); });
  // Leute vor Hotels, Restaurants und Liftstationen (stehen in kleinen Gruppen)
  const people = [];
  for (const S of W.SITES) {
    if (!['hotel', 'restaurant', 'lift', 'platz', 'station'].includes(S.kind)) continue;
    const n = S.kind === 'platz' ? 5 : S.kind === 'lift' ? 3 : 2;
    for (let k = 0; k < n && people.length < P; k++) { const a = hash1(people.length * 17 + 3) * 6.28, r = S.r + 2 + hash1(people.length * 5) * 3, x = S.x + Math.cos(a) * r, z = S.z + Math.sin(a) * r; people.push({ x, z, y: groundH(x, z), yaw: a + Math.PI, ph: hash1(people.length) * 6 }); }
  }
  people.forEach((p, i) => bodies.setColorAt(N + i, col.set(JACKETS[(i * 3 + 1) % JACKETS.length])));
  bodies.instanceColor.needsUpdate = true;
  // Pistenraupe auf der Panorama, fährt langsam auf und ab
  const cat = new THREE.Group();
  cat.add(new THREE.Mesh(mergeGeometries([boxG(3.6, 1.1, 5.4, 0x2a2e36, 0, 0), boxG(3.0, 1.6, 2.2, 0xd8262e, 0, 1.1, -0.6), boxG(2.8, 0.8, 2.0, 0x3b5a78, 0, 1.9, -0.6), boxG(4.4, 1.4, 0.4, 0x9aa0a8, 0, 0.1, -3.2), boxG(4.0, 0.4, 1.6, 0x5a6068, 0, 0.1, 3.4)]), propMat));
  const beams = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 0.1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c8, emissiveIntensity: 1.5 })); beams.position.set(0, 2.4, -1.75); cat.add(beams);
  cat.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(cat);
  const catR = W.pathById('panorama');
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), eu = new THREE.Euler(), Q = {};
  let catT = 300, catDir = 1;
  return {
    update(dt, time, cx, cz, density = 1) {
      const nShow = Math.round(N * density);
      riders.forEach((r, i) => {
        r.t += r.v * dt; if (r.t > r.route.len - 10) { r.route = W.pathById(ROUTES[(ROUTES.indexOf(r.route.id) + 3 + i) % ROUTES.length]); r.t = 5; }
        W.pose(r.route, r.t, Q); const lat = Math.sin(r.t / (14 + r.amp) + r.ph) * Math.min(r.route.w - 2, r.amp), dl = Math.cos(r.t / (14 + r.amp) + r.ph);
        const x = Q.x - Q.dz * lat, z = Q.z + Q.dx * lat, y = groundH(x, z), far = Math.hypot(x - cx, z - cz) > 380 || i >= nShow;
        const yaw = Q.yaw - dl * 0.5;
        q.setFromEuler(eu.set(0, yaw + (r.ski ? 0 : Math.PI / 2), -dl * 0.35, 'YXZ'));
        m4.compose(pv.set(x, y + 0.05, z), q, far ? zero : one);
        (r.ski ? skis : boards).setMatrixAt(i, m4); (r.ski ? boards : skis).setMatrixAt(i, m4.compose(pv, q, zero));
        q.setFromEuler(eu.set(0.25, yaw, -dl * 0.35, 'YXZ')); m4.compose(pv.set(x, y + 0.08, z), q, far ? zero : one); bodies.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
      });
      people.forEach((p, i) => { const far = Math.hypot(p.x - cx, p.z - cz) > 260; q.setFromAxisAngle(up, p.yaw + Math.sin(time * 0.4 + p.ph) * 0.3); m4.compose(pv.set(p.x, p.y + 0.4 + Math.abs(Math.sin(time * 1.2 + p.ph)) * 0.02, p.z), q, far ? zero : one); bodies.setMatrixAt(N + i, m4); heads.setMatrixAt(N + i, m4); });
      for (const im of [boards, skis, bodies, heads]) im.instanceMatrix.needsUpdate = true;
      catT += catDir * 3.5 * dt; if (catT > 1500 || catT < 200) catDir *= -1;
      W.pose(catR, catT, Q); const off = catR.w - 6, x = Q.x - Q.dz * off, z = Q.z + Q.dx * off; cat.position.set(x, groundH(x, z) + 0.6, z); cat.rotation.y = Q.yaw + (catDir < 0 ? Math.PI : 0);
    },
    nightLamps(k) { beams.material.emissiveIntensity = 0.3 + k * 2.5; },
  };
}
