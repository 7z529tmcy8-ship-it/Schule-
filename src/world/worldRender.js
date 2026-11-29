import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { colorBox, createQuadBuilder } from '../render/geo.js';
import { T, TILE, CHUNK, CHUNK_M, GROUND_COLOR } from './tiles.js';

// Baut aus den Chunk-Daten die Grafik: pro Chunk ein Boden-Mesh und ein Objekt-Mesh.
// Neue Chunks werden nach und nach gebaut (max. 2 pro Bild), damit nichts ruckelt.

const groundMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const objMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const GLASS = new THREE.Color(0x35506e);
const MARK = 0xf4f1e8;

function darker(hex, f = 0.82) { return new THREE.Color(hex).multiplyScalar(f); }

function buildGround(c) {
  const q = createQuadBuilder();
  const ox = c.cx * CHUNK_M, oz = c.cz * CHUNK_M;
  for (let j = 0; j < CHUNK; j++) {
    for (let i = 0; i < CHUNK; i++) {
      const type = c.tiles[j * CHUNK + i];
      const color = GROUND_COLOR[type][(i + j + c.cx + c.cz) & 1];
      const x0 = ox + i * TILE, z0 = oz + j * TILE;
      q.quad(x0, z0, x0 + TILE, z0 + TILE, 0, color);
    }
  }
  // Mittellinien (gestrichelt), nicht auf Kreuzungen
  const mx = ox + (c.rc + 1) * TILE, mz = oz + (c.rr + 1) * TILE;
  for (let k = 0; k < CHUNK; k++) {
    if (k < c.rr - 1 || k > c.rr + 2) q.quad(mx - 0.15, oz + k * TILE + 0.8, mx + 0.15, oz + k * TILE + 3.2, 0.02, MARK);
    if (k < c.rc - 1 || k > c.rc + 2) q.quad(ox + k * TILE + 0.8, mz - 0.15, ox + k * TILE + 3.2, mz + 0.15, 0.02, MARK);
  }
  // Bordsteinkante: schmaler heller Streifen am Rand der Gehwege zur Straße
  const curb = 0xe9e6de;
  const rx0 = ox + c.rc * TILE, rx1 = ox + (c.rc + 2) * TILE;
  const rz0 = oz + c.rr * TILE, rz1 = oz + (c.rr + 2) * TILE;
  for (let k = 0; k < CHUNK; k++) {
    const a = k * TILE;
    if (k < c.rr || k > c.rr + 1) {
      q.quad(rx0 - 0.25, oz + a, rx0, oz + a + TILE, 0.03, curb);
      q.quad(rx1, oz + a, rx1 + 0.25, oz + a + TILE, 0.03, curb);
    }
    if (k < c.rc || k > c.rc + 1) {
      q.quad(ox + a, rz0 - 0.25, ox + a + TILE, rz0, 0.03, curb);
      q.quad(ox + a, rz1, ox + a + TILE, rz1 + 0.25, 0.03, curb);
    }
  }
  const mesh = new THREE.Mesh(q.build(), groundMat);
  mesh.receiveShadow = true;
  return mesh;
}

function buildObjects(c) {
  const parts = [];
  const FLOOR = 3;
  for (const b of c.buildings) {
    const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
    const w = b.w - 0.6, d = b.d - 0.6;
    const h = b.floors * FLOOR + 0.6;
    // Glas-Kern + Geschoss-Bänder in Hausfarbe → wirkt wie Fensterreihen
    parts.push(colorBox(cx, 0, cz, w - 0.3, h, d - 0.3, GLASS));
    parts.push(colorBox(cx, 0, cz, w, 1.0, d, b.color));                  // Sockel
    for (let f = 1; f <= b.floors; f++) {
      parts.push(colorBox(cx, f * FLOOR - 0.9, cz, w, 1.5, d, b.color));   // Band zwischen Fenstern
    }
    // Ecken-Pfeiler, damit es nicht wie ein Aquarium aussieht
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      parts.push(colorBox(cx + sx * (w / 2 - 0.4), 0, cz + sz * (d / 2 - 0.4), 0.8, h, 0.8, b.color));
    }
    // Dach: Kante + manchmal Aufbau (Lüftung / Wassertank)
    parts.push(colorBox(cx, h, cz, w + 0.2, 0.4, d + 0.2, darker(b.color)));
    if (b.roof > 0.5) parts.push(colorBox(cx + (b.roof - 0.75) * w, h + 0.4, cz, 1.6, 1.2, 1.6, 0x9aa1ab));
    if (b.roof > 0.85) parts.push(colorBox(cx, h + 0.4, cz - d / 4, 1.2, 2.2, 1.2, 0x8b6a4e));
  }
  for (const t of c.trees) {
    const s = t.size;
    parts.push(colorBox(t.x, 0, t.z, 0.6 * s, 1.6 * s, 0.6 * s, 0x8a5a3b));
    parts.push(colorBox(t.x, 1.3 * s, t.z, 2.6 * s, 2.2 * s, 2.6 * s, 0x4f9d3a));
    parts.push(colorBox(t.x, 3.3 * s, t.z, 1.6 * s, 1.1 * s, 1.6 * s, 0x63b84a));
  }
  if (!parts.length) return null;
  const geo = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  const mesh = new THREE.Mesh(geo, objMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createWorldRenderer(scene, world, radius = 2) {
  const live = new Map();   // key → { ground, objects }
  let center = null;

  function drop(k) {
    const e = live.get(k);
    for (const m of [e.ground, e.objects]) if (m) { scene.remove(m); m.geometry.dispose(); }
    live.delete(k);
  }

  return {
    // budget = wie viele neue Chunks dieses Bild maximal gebaut werden
    update(x, z, budget = 2) {
      const cx = world.chunkCoord(x), cz = world.chunkCoord(z);
      center = { cx, cz };
      // fehlende Chunks, nächste zuerst
      const want = [];
      for (let i = -radius; i <= radius; i++) {
        for (let j = -radius; j <= radius; j++) {
          const k = `${cx + i},${cz + j}`;
          if (!live.has(k)) want.push([i * i + j * j, cx + i, cz + j, k]);
        }
      }
      want.sort((a, b) => a[0] - b[0]);
      for (const [, wx, wz, k] of want.slice(0, budget)) {
        const c = world.chunk(wx, wz);
        const ground = buildGround(c), objects = buildObjects(c);
        scene.add(ground);
        if (objects) scene.add(objects);
        live.set(k, { ground, objects });
      }
      // zu weit entfernte Chunks entfernen
      for (const k of [...live.keys()]) {
        const [a, b] = k.split(',').map(Number);
        if (Math.abs(a - cx) > radius + 1 || Math.abs(b - cz) > radius + 1) drop(k);
      }
    },
    clear() { for (const k of [...live.keys()]) drop(k); },
    get count() { return live.size; },
    get center() { return center; },
  };
}
