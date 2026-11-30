import * as THREE from 'three';
import { CHUNK_M, CHUNK, TILE, T } from './tiles.js';

// Münzen in der Welt: Zeichnen (ein InstancedMesh, drehend und wippend) und Einsammeln.
// Eingesammelte Münzen merkt sich die Welt per ID, damit sie nicht wieder auftauchen.
export function createCoins(scene, getWorld, { max = 1600, radius = 2, magnet = 1.5 } = {}) {
  const geo = new THREE.CylinderGeometry(0.75, 0.75, 0.22, 16);
  geo.rotateX(Math.PI / 2);                                // aufrecht stehend
  const mat = new THREE.MeshLambertMaterial({ color: 0xffc93c, emissive: 0x6b4a00 });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const collected = new Set();
  // Münzrausch (Cyber-Monday-Angebot): zusätzlich überall Münzen – auf Straßen, Wegen, Plätzen, ab und zu im Gelände
  let rush = false;
  const rushCache = new Map();
  function rushCoins(c) {
    const key = `${c.cx},${c.cz}`;
    if (rushCache.has(key)) return rushCache.get(key);
    const list = [];
    let seed = (c.cx * 73856093) ^ (c.cz * 19349663);
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    for (let k = 0; k < CHUNK * CHUNK; k++) {
      const t = c.tiles[k];
      if (c.solidAt[k] >= 0 || t === T.WATER || t === T.LOT || (T.SEA != null && t === T.SEA) || (T.CANYON != null && t === T.CANYON)) continue;
      const p = t === T.ROAD || t === T.WALK || t === T.PLAZA ? 0.42 : 0.07;
      if (rnd() > p) continue;
      list.push({ x: (c.cx * CHUNK + (k % CHUNK) + 0.5) * TILE, z: (c.cz * CHUNK + ((k / CHUNK) | 0) + 0.5) * TILE, id: `r${key},${k}` });
    }
    rushCache.set(key, list);
    if (rushCache.size > 120) rushCache.delete(rushCache.keys().next().value);
    return list;
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);

  function* nearby(x, z, r) {
    const cx = Math.floor(x / CHUNK_M), cz = Math.floor(z / CHUNK_M);
    for (let i = -r; i <= r; i++) {
      for (let j = -r; j <= r; j++) {
        const ch = getWorld().chunk(cx + i, cz + j);
        for (const c of ch.coins) if (!collected.has(c.id)) yield c;
        if (rush) for (const c of rushCoins(ch)) if (!collected.has(c.id)) yield c;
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

    reset() { collected.clear(); rushCache.clear(); },
    setRush(on) { rush = on; },
    setMagnet(m) { magnet = m; },
  };
}
