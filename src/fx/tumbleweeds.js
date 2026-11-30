import * as THREE from 'three';
import { createBoxBuilder } from '../render/geo.js';
import { BIOME } from '../world/tiles.js';

// Steppenläufer in der Prärie: runde Grasbüschel, die der Wind hüpfend über das Land rollt.
// Fährt ein Auto hindurch, zerplatzen sie in Halme.
const MAX = 7;

function buildGeo() {
  const q = createBoxBuilder();
  const cols = [0xb08a52, 0x9a7a44, 0xc9a46a, 0xa8834f];
  const parts = [[0, 0, 0, 1.2, 1.0, 1.0], [0, 0.1, 0, 0.9, 1.3, 0.9], [0, -0.05, 0, 1.0, 0.9, 1.35],
    [0.35, 0.3, 0.2, 0.6, 0.6, 0.6], [-0.4, -0.2, -0.3, 0.6, 0.5, 0.6], [0.2, -0.35, 0.4, 0.5, 0.5, 0.5]];
  parts.forEach(([x, y, z, w, h, d], i) => q.box(x, y - h / 2, z, w, h, d, cols[i % cols.length]));
  return q.build();
}

export function createTumbleweeds(scene, particles) {
  const mesh = new THREE.InstancedMesh(buildGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), MAX);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);

  const list = [];
  let spawnT = 0, windA = Math.random() * Math.PI * 2;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();

  return {
    // gibt die Zahl der vom Spieler zerstörten Steppenläufer zurück
    update(dt, player, vehicles, biome, world) {
      windA += dt * 0.02;                                     // Wind dreht langsam
      const wx = Math.sin(windA), wz = Math.cos(windA);
      spawnT -= dt;
      if ((biome === BIOME.PRAIRIE || biome === BIOME.CANYON) && list.length < MAX && spawnT <= 0) {
        spawnT = 1.2 + Math.random() * 1.5;
        const side = (Math.random() - 0.5) * 80;
        const x = player.x - wx * 45 + wz * side, z = player.z - wz * 45 - wx * side;
        if ((world.biomeAt(x, z) === BIOME.PRAIRIE || world.biomeAt(x, z) === BIOME.CANYON) && !world.blockedAt(x, z)) {
          const sp = 5 + Math.random() * 5;
          list.push({ x, z, vx: wx * sp, vz: wz * sp, t: Math.random() * 10, size: 0.8 + Math.random() * 0.6, spin: 0 });
        }
      }
      let hits = 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const w = list[i];
        w.t += dt;
        w.x += w.vx * dt; w.z += w.vz * dt;
        w.spin += dt * Math.hypot(w.vx, w.vz) / (0.7 * w.size);
        if (world.blockedAt(w.x, w.z)) { w.vx *= -0.5; w.vz *= -0.5; w.x += w.vx * dt * 2; w.z += w.vz * dt * 2; }
        let gone = Math.hypot(w.x - player.x, w.z - player.z) > 75;
        for (const v of vehicles) {
          if (v.dead || Math.hypot(w.x - v.x, w.z - v.z) > v.type.circleRadius + 0.9 * w.size) continue;
          particles.debris(w.x, w.z, [0xb08a52, 0xc9a46a, 0x9a7a44], 10);
          if (v === player) hits++;
          gone = true;
          break;
        }
        if (gone) list.splice(i, 1);
      }
      // Zeichnen: hüpfend und rollend
      list.forEach((w, i) => {
        const y = 0.6 * w.size + Math.abs(Math.sin(w.t * 3.2)) * 1.1;
        e.set(w.spin * Math.cos(windA), 0, -w.spin * Math.sin(windA));
        q.setFromEuler(e);
        m.compose(p.set(w.x, y, w.z), q, s.set(w.size, w.size, w.size));
        mesh.setMatrixAt(i, m);
      });
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      return hits;
    },
    clear() { list.length = 0; mesh.count = 0; },
  };
}
