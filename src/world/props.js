import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { colorBox } from '../render/geo.js';
import { CHUNK_M } from './tiles.js';

// Zerstörbare Kleinteile (Laternen, Hydranten, Bänke, Zäune, Heuballen, kleine Kakteen, Schneemänner).
// Sie halten Fahrzeuge kaum auf: Beim Treffen zerbrechen sie in Trümmer.
// Grafik: pro Art ein InstancedMesh (ein Zeichenbefehl je Art).

const KINDS = {
  lamp: {
    r: 0.45, colors: [0x3a3f4b, 0xfff2b0],
    parts: () => [colorBox(0, 0, 0, 0.25, 4.4, 0.25, 0x3a3f4b), colorBox(0, 4.2, 0.5, 0.2, 0.2, 1.1, 0x3a3f4b), colorBox(0, 3.9, 1.0, 0.6, 0.35, 0.6, 0xfff2b0)],
  },
  hydrant: {
    r: 0.45, colors: [0xe53935, 0xcfd4dc],
    parts: () => [colorBox(0, 0, 0, 0.55, 0.8, 0.55, 0xe53935), colorBox(0, 0.8, 0, 0.35, 0.25, 0.35, 0xc62828), colorBox(0, 0.45, 0, 0.8, 0.2, 0.2, 0xcfd4dc)],
  },
  bench: {
    r: 0.8, colors: [0x8b5a2b, 0x3a3f4b],
    parts: () => [colorBox(0, 0.45, 0, 1.8, 0.15, 0.55, 0x8b5a2b), colorBox(0, 0.6, -0.3, 1.8, 0.5, 0.12, 0x8b5a2b),
      colorBox(-0.75, 0, 0, 0.15, 0.45, 0.5, 0x3a3f4b), colorBox(0.75, 0, 0, 0.15, 0.45, 0.5, 0x3a3f4b)],
  },
  fence: {
    r: 1.1, colors: [0xc9a46a, 0xa8834f],
    parts: () => [colorBox(0, 0, -1.7, 0.2, 1.2, 0.2, 0xa8834f), colorBox(0, 0, 0, 0.2, 1.2, 0.2, 0xa8834f), colorBox(0, 0, 1.7, 0.2, 1.2, 0.2, 0xa8834f),
      colorBox(0, 0.4, 0, 0.12, 0.15, 3.8, 0xc9a46a), colorBox(0, 0.85, 0, 0.12, 0.15, 3.8, 0xc9a46a)],
  },
  hay: {
    r: 0.75, colors: [0xe8c547, 0xd4ad34],
    parts: () => [colorBox(0, 0, 0, 1.3, 1.1, 1.3, 0xe8c547), colorBox(0, 0.45, 0, 1.32, 0.12, 1.32, 0xc99a2e)],
  },
  cactusS: {
    r: 0.5, colors: [0x4f9d4a, 0x5aad54],
    parts: () => [colorBox(0, 0, 0, 0.5, 1.4, 0.5, 0x4f9d4a), colorBox(0.35, 0.6, 0, 0.3, 0.6, 0.3, 0x5aad54)],
  },
  snowman: {
    r: 0.6, colors: [0xffffff, 0xff8a1a],
    parts: () => [colorBox(0, 0, 0, 1.1, 0.9, 1.1, 0xffffff), colorBox(0, 0.9, 0, 0.8, 0.7, 0.8, 0xf6f9fb), colorBox(0, 1.6, 0, 0.55, 0.55, 0.55, 0xffffff),
      colorBox(0, 1.8, 0.35, 0.12, 0.12, 0.35, 0xff8a1a), colorBox(0, 2.15, 0, 0.6, 0.12, 0.6, 0x222222), colorBox(0, 2.27, 0, 0.4, 0.35, 0.4, 0x222222)],
  },
};

export const PROP_POINTS = 1;

export function createProps(scene, getWorld, { max = 600, radius = 2 } = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const meshes = {};
  for (const [kind, k] of Object.entries(KINDS)) {
    const parts = k.parts();
    const m = new THREE.InstancedMesh(mergeGeometries(parts), mat, max);
    parts.forEach(p => p.dispose());
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
    meshes[kind] = m;
  }

  const broken = new Set();
  let version = 0, drawnKey = '';
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);

  function* nearby(x, z, r) {
    const cx = Math.floor(x / CHUNK_M), cz = Math.floor(z / CHUNK_M);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      for (const pr of getWorld().chunk(cx + i, cz + j).props) if (!broken.has(pr.id)) yield pr;
    }
  }

  return {
    // Fahrzeug fährt durch Kleinteile: Rückgabe = zerbrochene Teile (mit Farben für Trümmer)
    hit(v) {
      const got = [];
      const reach0 = v.type.circleRadius + 0.6;
      for (const pr of nearby(v.x, v.z, 1)) {
        const k = KINDS[pr.kind];
        const reach = reach0 + k.r;
        if (Math.abs(pr.x - v.x) > reach || Math.abs(pr.z - v.z) > reach) continue;
        if (Math.hypot(pr.x - v.x, pr.z - v.z) > reach) continue;
        broken.add(pr.id);
        version++;
        got.push({ ...pr, colors: k.colors });
      }
      return got;
    },

    render(x, z) {
      const key = `${Math.floor(x / CHUNK_M)},${Math.floor(z / CHUNK_M)},${version}`;
      if (key === drawnKey) return;               // nur neu aufbauen, wenn sich etwas geändert hat
      drawnKey = key;
      const n = {};
      for (const kind in meshes) n[kind] = 0;
      for (const pr of nearby(x, z, radius)) {
        const m = meshes[pr.kind];
        if (n[pr.kind] >= max) continue;
        q.setFromAxisAngle(up, pr.yaw || 0);
        mtx.compose(p.set(pr.x, 0, pr.z), q, one);
        m.setMatrixAt(n[pr.kind]++, mtx);
      }
      for (const kind in meshes) { meshes[kind].count = n[kind]; meshes[kind].instanceMatrix.needsUpdate = true; }
    },

    reset() { broken.clear(); version++; drawnKey = ''; },
  };
}
