import * as THREE from 'three';
import { CHUNK_M } from './tiles.js';

// Münzen in der Welt: Zeichnen (ein InstancedMesh, drehend und wippend) und Einsammeln.
// Eingesammelte Münzen merkt sich die Welt per ID, damit sie nicht wieder auftauchen.
export function createCoins(scene, getWorld, { max = 500, radius = 2, magnet = 1.5 } = {}) {
  const geo = new THREE.CylinderGeometry(0.75, 0.75, 0.22, 16);
  geo.rotateX(Math.PI / 2);                                // aufrecht stehend
  const mat = new THREE.MeshLambertMaterial({ color: 0xffc93c, emissive: 0x6b4a00 });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const collected = new Set();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);

  function* nearby(x, z, r) {
    const cx = Math.floor(x / CHUNK_M), cz = Math.floor(z / CHUNK_M);
    for (let i = -r; i <= r; i++) {
      for (let j = -r; j <= r; j++) {
        for (const c of getWorld().chunk(cx + i, cz + j).coins) if (!collected.has(c.id)) yield c;
      }
    }
  }

  return {
    // Prüft, ob das Fahrzeug Münzen berührt. Gibt die eingesammelten Münzen zurück.
    collect(v) {
      const got = [];
      const reach = v.type.circleRadius + magnet;
      for (const c of nearby(v.x, v.z, 1)) {
        if (Math.abs(c.x - v.x) < reach + 1 && Math.abs(c.z - v.z) < reach + 1 && Math.hypot(c.x - v.x, c.z - v.z) < reach) {
          collected.add(c.id);
          got.push(c);
        }
      }
      return got;
    },

    render(x, z, time) {
      let n = 0;
      for (const c of nearby(x, z, radius)) {
        if (n >= max) break;
        const phase = (c.x * 0.37 + c.z * 0.23);
        q.setFromAxisAngle(up, time * 3 + phase);
        p.set(c.x, 1.2 + Math.sin(time * 4 + phase) * 0.15, c.z);
        m.compose(p, q, one);
        mesh.setMatrixAt(n++, m);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },

    reset() { collected.clear(); },
    setMagnet(m) { magnet = m; },
  };
}
