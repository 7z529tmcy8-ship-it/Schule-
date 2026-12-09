import * as THREE from 'three';

// Partikel aus kleinen Würfeln (Feuer, Rauch, Trümmer, Funken) – alle in EINEM InstancedMesh.
// Feste Anzahl (Pool): Ist er voll, wird der älteste Partikel überschrieben.
export function createParticles(scene, max) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);

  const P = {
    x: new Float32Array(max), y: new Float32Array(max), z: new Float32Array(max),
    vx: new Float32Array(max), vy: new Float32Array(max), vz: new Float32Array(max),
    life: new Float32Array(max), maxLife: new Float32Array(max),
    size: new Float32Array(max), grow: new Float32Array(max),
    gravity: new Float32Array(max), spin: new Float32Array(max),
  };
  const color = new THREE.Color();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  let next = 0;

  for (let i = 0; i < max; i++) { mesh.setColorAt(i, color.set(0)); }
  mesh.count = max;
  hideAll();

  function hideAll() {
    m.makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) mesh.setMatrixAt(i, m);
    mesh.instanceMatrix.needsUpdate = true;
  }

  function spawn(x, y, z, vx, vy, vz, life, size, grow, gravity, hex) {
    const i = next; next = (next + 1) % max;
    P.x[i] = x; P.y[i] = y; P.z[i] = z;
    P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz;
    P.life[i] = P.maxLife[i] = life;
    P.size[i] = size; P.grow[i] = grow; P.gravity[i] = gravity;
    P.spin[i] = (Math.random() - 0.5) * 8;
    mesh.setColorAt(i, color.setHex(hex));
    mesh.instanceColor.needsUpdate = true;
  }

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[(Math.random() * arr.length) | 0];

  return {
    explosion(x, z, debrisColors = [0x777777]) {
      for (let k = 0; k < 18; k++) {          // Feuerball
        const a = Math.random() * Math.PI * 2, s = rnd(2, 9);
        spawn(x, rnd(0.5, 1.8), z, Math.cos(a) * s, rnd(2, 8), Math.sin(a) * s, rnd(0.35, 0.7), rnd(0.9, 1.8), 1.2, -2,
          pick([0xffe066, 0xffb627, 0xff7a1a, 0xff4d1a]));
      }
      for (let k = 0; k < 12; k++) {          // Rauch
        const a = Math.random() * Math.PI * 2, s = rnd(1, 4);
        spawn(x, rnd(1, 2.5), z, Math.cos(a) * s, rnd(3, 6), Math.sin(a) * s, rnd(1.0, 1.8), rnd(1.2, 2), 1.6, -1,
          pick([0x3b3b40, 0x55555c, 0x2b2b30]));
      }
      for (let k = 0; k < 12; k++) {          // Trümmer
        const a = Math.random() * Math.PI * 2, s = rnd(4, 12);
        spawn(x, 1, z, Math.cos(a) * s, rnd(6, 14), Math.sin(a) * s, rnd(1.2, 2), rnd(0.25, 0.6), 0, 25, pick(debrisColors));
      }
    },
    debris(x, z, colors, n = 8) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2, s = rnd(3, 9);
        spawn(x, rnd(0.5, 1.5), z, Math.cos(a) * s, rnd(4, 9), Math.sin(a) * s, rnd(0.8, 1.4), rnd(0.2, 0.45), 0, 22, pick(colors));
      }
    },
    splash(x, z, n = 22) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2, s = rnd(1, 5);
        spawn(x + rnd(-1, 1), 0.3, z + rnd(-1, 1), Math.cos(a) * s, rnd(5, 11), Math.sin(a) * s, rnd(0.6, 1.1), rnd(0.25, 0.55), 0.3, 20,
          pick([0xffffff, 0xcfeaff, 0x8cc6f0]));
      }
    },
    // weiße Öl-Spur (rein optisch, kein Schaden): flache, langsam verblassende Kleckse am Boden
    trail(x, z, hex = 0xf4f8ff) {
      spawn(x + rnd(-0.6, 0.6), 0.15, z + rnd(-0.6, 0.6), rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2), rnd(1.4, 2.2), rnd(0.8, 1.3), 0.5, 0, hex);
    },
    sparks(x, z, n = 6) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2, s = rnd(3, 8);
        spawn(x, 0.8, z, Math.cos(a) * s, rnd(2, 5), Math.sin(a) * s, rnd(0.2, 0.4), 0.18, 0, 20, pick([0xfff1a8, 0xffc94d]));
      }
    },
    smoke(x, z, dark = true) {
      spawn(x + rnd(-0.4, 0.4), 1.4, z + rnd(-0.4, 0.4), rnd(-0.5, 0.5), rnd(2, 3.5), rnd(-0.5, 0.5), rnd(1, 1.6), rnd(0.6, 1), 1.3, -0.5,
        dark ? pick([0x2e2e33, 0x45454b]) : pick([0x9a9aa2, 0xb4b4bb]));
    },
    flame(x, z) {
      spawn(x + rnd(-0.5, 0.5), 1.2, z + rnd(-0.5, 0.5), rnd(-0.3, 0.3), rnd(2, 4), rnd(-0.3, 0.3), rnd(0.25, 0.45), rnd(0.5, 0.8), 0.4, -1,
        pick([0xffb627, 0xff7a1a, 0xffe066]));
    },

    update(dt) {
      let dirty = false;
      for (let i = 0; i < max; i++) {
        if (P.life[i] <= 0) continue;
        dirty = true;
        P.life[i] -= dt;
        if (P.life[i] <= 0) { m.makeScale(0, 0, 0); mesh.setMatrixAt(i, m); continue; }
        P.vy[i] -= P.gravity[i] * dt;
        P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
        if (P.y[i] < 0.1) { P.y[i] = 0.1; P.vy[i] *= -0.3; P.vx[i] *= 0.6; P.vz[i] *= 0.6; }   // Trümmer hüpfen
        const t = P.life[i] / P.maxLife[i];                  // 1 → 0
        const s = P.size[i] * (1 + P.grow[i] * (1 - t)) * Math.min(1, t * 4);
        e.set(P.spin[i] * t, P.spin[i] * 0.7 * t, 0);
        q.setFromEuler(e);
        m.compose(pos.set(P.x[i], P.y[i], P.z[i]), q, scl.set(s, s, s));
        mesh.setMatrixAt(i, m);
      }
      if (dirty) mesh.instanceMatrix.needsUpdate = true;
    },
    clear() { P.life.fill(0); hideAll(); },
  };
}
