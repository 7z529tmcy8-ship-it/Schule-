import * as THREE from 'three';
import { hash } from '../core/rng.js';

// Testfläche für Etappe 1: endloser Boden mit Kachelmuster und bunten Bodenflecken,
// damit man Tempo und Drehung sieht. Ab Etappe 2 ersetzt durch die echte Welt (Chunks).
const TILE = 4, SIZE = 640, CELL = 20, RADIUS = 8;

function groundTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#8fcf6a'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#86c662'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  g.fillStyle = 'rgba(0,0,0,.06)';
  g.fillRect(0, 0, 128, 2); g.fillRect(0, 0, 2, 128); g.fillRect(0, 64, 128, 2); g.fillRect(64, 0, 2, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(SIZE / (TILE * 2), SIZE / (TILE * 2));
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const PATCH_COLORS = [0xe9d48b, 0x6f7480, 0x5fae4f, 0xc9e3f0, 0xd99a5b].map(c => new THREE.Color(c));

export function createTestGround(scene, seed = 1) {
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(SIZE, SIZE),
    new THREE.MeshLambertMaterial({ map: groundTexture() }),
  );
  plane.rotation.x = -Math.PI / 2;
  plane.receiveShadow = true;
  scene.add(plane);

  // Bodenflecken (nur Optik, keine Kollision)
  const max = (RADIUS * 2 + 1) ** 2;
  const patches = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.06, 1),
    new THREE.MeshLambertMaterial(),
    max,
  );
  patches.receiveShadow = true;
  patches.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(patches);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  let lastCX = NaN, lastCZ = NaN;

  function rebuild(cx, cz) {
    let n = 0;
    for (let i = -RADIUS; i <= RADIUS; i++) {
      for (let j = -RADIUS; j <= RADIUS; j++) {
        const gx = cx + i, gz = cz + j;
        const h = hash(seed, gx, gz);
        if (h % 100 >= 30 || (Math.abs(gx) < 1 && Math.abs(gz) < 1)) continue;
        const w = TILE * (1 + (h >>> 8) % 3), d = TILE * (1 + (h >>> 12) % 3);
        p.set(gx * CELL + ((h >>> 16) % 3) * TILE, 0.03, gz * CELL + ((h >>> 20) % 3) * TILE);
        s.set(w, 1, d);
        m.compose(p, q, s);
        patches.setMatrixAt(n, m);
        patches.setColorAt(n, PATCH_COLORS[(h >>> 24) % PATCH_COLORS.length]);
        n++;
      }
    }
    patches.count = n;
    patches.instanceMatrix.needsUpdate = true;
    if (patches.instanceColor) patches.instanceColor.needsUpdate = true;
  }

  return {
    update(x, z) {
      // Boden in Schritten der Musterlänge mitschieben → Muster bleibt "fest" in der Welt
      const step = TILE * 2;
      plane.position.set(Math.round(x / step) * step, 0, Math.round(z / step) * step);
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      if (cx !== lastCX || cz !== lastCZ) { lastCX = cx; lastCZ = cz; rebuild(cx, cz); }
    },
  };
}
