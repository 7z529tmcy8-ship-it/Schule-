import { hash, mulberry32 } from '../core/rng.js';
import { fbm } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { placeStation, stationAllowed } from './stations.js';

// "Terra Roxa": weites Grenzland am Amazonas (eigener Entwurf). Endlose, flache Karte mit viel Platz:
// gerodete Rinderweiden, ein Netz aus breiten roten Erdstraßen (Hauptpisten) und matschigen Nebenpisten,
// breite braune Flüsse mit Holzbrücken (Hauptpisten) und Furten (Nebenpisten), Waldränder nur in Flecken.
// Zwischen den Hauptpisten liegen Blöcke; jeder Block ist eine Fazenda, ein Sitio, eine Buschpiste mit
// Flugzeugen, eine verlassene Fabrik oder offene Weide. An manchen Kreuzungen liegt ein Dorf mit Kirche und Tankstelle.
// Koordinaten in Kacheln (1 Kachel = 4 m), +x = Osten, +z = Norden.
// Fest sind nur echte Hindernisse (Häuser, Wände, Pfosten, Bäume, Wracks, Flugzeugrümpfe). Zäune, Kühe,
// Termitenhügel, Kisten und Fässer sind Kleinteile, die beim Rammen wegfliegen.

const XS = 170, ZS = 150;          // Abstand der Hauptpisten (680 m × 600 m)
const HW = 2, SW = 1;              // halbe Breite Hauptpiste (16 m breit) / Nebenpiste (8 m)
const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
const inR = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;
const rnd = (s, a, b) => mulberry32(hash(s, a, b))();

// ---- Straßen: Mittellinien als weiche Kurven
const xMain = (s, n, z) => n * XS + (rnd(s ^ 0x1e1, n, 9) - 0.5) * 30 + (fbm((s ^ 0x2e2) + n * 7919, z / 130, n * 3.1, 2) - 0.5) * 40;
const zMain = (s, k, x) => k * ZS + (rnd(s ^ 0x1e0, k, 7) - 0.5) * 28 + (fbm((s ^ 0x2e1) + k * 7907, x / 130, k * 3.3, 2) - 0.5) * 40;
const xSec = (s, n, z) => n * XS + XS / 2 + (rnd(s ^ 0x3e2, n, 5) - 0.5) * 10 + (fbm((s ^ 0x3e3) + n * 617, z / 80, n * 2.7, 2) - 0.5) * 28;
const zSec = (s, k, x) => k * ZS + ZS / 2 + (rnd(s ^ 0x3e0, k, 3) - 0.5) * 10 + (fbm((s ^ 0x3e1) + k * 613, x / 80, k * 2.1, 2) - 0.5) * 28;

// Art des Blocks zwischen den Hauptpisten (bx, bz)
function blockType(s, bx, bz) {
  if (bx === 0 && bz === 0) return 'farm';                                     // am Start eine Fazenda
  const r = rnd(s ^ 0xb10c, bx, bz);
  return r < 0.16 ? 'strip' : r < 0.28 ? 'ruin' : r < 0.70 ? 'farm' : r < 0.86 ? 'sitio' : 'open';
}
const quiet = t => t === 'farm' || t === 'sitio' || t === 'open';             // dort dürfen Nebenpisten durch
const secEW = (s, bx, bz) => quiet(blockType(s, bx, bz)) && rnd(s ^ 0x5ec, bx, bz) < 0.65;
const secNS = (s, bx, bz) => quiet(blockType(s, bx, bz)) && rnd(s ^ 0x5ed, bx, bz) < 0.55;

// Straßen an einer Stelle: Abstände zu den Mittellinien, Block-Nummer
function roadsAt(s, x, z) {
  const n0 = Math.floor(x / XS), k0 = Math.floor(z / ZS);
  let bx = n0 - 1, bz = k0 - 1, dNS = 1e9, dEW = 1e9, cNS = 0, cEW = 0;
  for (let n = n0 - 1; n <= n0 + 1; n++) { const c = xMain(s, n, z); if (c <= x) bx = n; if (Math.abs(x - c) < dNS) { dNS = Math.abs(x - c); cNS = c; } }
  for (let k = k0 - 1; k <= k0 + 1; k++) { const c = zMain(s, k, x); if (c <= z) bz = k; if (Math.abs(z - c) < dEW) { dEW = Math.abs(z - c); cEW = c; } }
  const csEW = secEW(s, bx, bz) ? zSec(s, bz, x) : 1e9, csNS = secNS(s, bx, bz) ? xSec(s, bx, z) : 1e9;
  const sEW = Math.abs(z - csEW), sNS = Math.abs(x - csNS);
  return { bx, bz, dNS, dEW, cNS, cEW, csNS, csEW, sNS, sEW, dMain: Math.min(dNS, dEW), dSec: Math.min(sNS, sEW) };
}

// Flüsse: Höhenlinie eines verzerrten Rauschens → lange, mäandernde Bänder. r < 1 = Wasser
function riverR(s, x, z) {
  const wx = (fbm(s ^ 0x77a, x / 170, z / 170, 2) - 0.5) * 1.6, wz = (fbm(s ^ 0x77b, x / 170, z / 170, 2) - 0.5) * 1.6;
  const v = fbm(s ^ 0x77c, x / 300 + wx, z / 300 + wz, 3);
  return Math.abs(v - 0.5) / 0.017;
}
const forestAt = (s, x, z) => fbm(s ^ 0x3a7, x / 210, z / 210, 3);
const dryAt = (s, x, z) => fbm(s ^ 0x4d1, x / 70, z / 70, 2);

// Prüft ein Rechteck grob: kein Wasser in der Nähe, keine Straße darin
function areaFree(s, r, pad = 2, allowRoad = false) {
  for (let x = r.x0 - pad; x <= r.x1 + pad; x += 3) for (let z = r.z0 - pad; z <= r.z1 + pad; z += 3) {
    if (riverR(s, x, z) < 2.2) return false;
    if (!allowRoad && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { const q = roadsAt(s, x, z); if (q.dMain < HW + 1 || q.dSec < SW + 1) return false; }
  }
  return true;
}

// ---- Dörfer an Kreuzungen der Hauptpisten
const villageCache = new Map();
function village(s, bx, bz) {
  const key = `${s},${bx},${bz}`;
  if (villageCache.has(key)) return villageCache.get(key);
  let v = null;
  if (rnd(s ^ 0x7e1, bx, bz) < 0.3) {
    let ix = xMain(s, bx, bz * ZS), iz = zMain(s, bz, ix);
    ix = xMain(s, bx, iz); iz = zMain(s, bz, ix);
    if (areaFree(s, R(ix - 34, iz - 34, ix + 34, iz + 34), 2, true)) {
      v = { ix, iz, houses: [], bx, bz };
      const rand = mulberry32(hash(s ^ 0x7e2, bx, bz));
      const COLS = [0x3fb6a8, 0xf2c94c, 0xe9748a, 0x7cc36b, 0x5aa0e0, 0xf29a4a, 0xf4efe4, 0xb58ad8];
      for (const arm of ['n', 's', 'e', 'w']) for (const side of [-1, 1]) for (const d of [8, 13, 18, 23, 28]) {
        if (d <= 22 && ((arm === 'n' && side > 0) || (arm === 'e' && side > 0))) continue;   // Platz mit Kirche (Nordost)
        if (d <= 22 && ((arm === 's' && side > 0) || (arm === 'e' && side < 0))) continue;   // Tankstelle (Südost)
        if (rand() < 0.22) continue;
        let r, front;
        if (arm === 'n' || arm === 's') {
          const z0 = arm === 'n' ? Math.floor(iz + d) : Math.floor(iz - d - 3), c = xMain(s, bx, z0 + 1.5);
          const x0 = side > 0 ? Math.floor(c + HW + 1.5) : Math.floor(c - HW - 1.5) - 3;
          r = R(x0, z0, x0 + 3, z0 + 3); front = side > 0 ? 'w' : 'e';
        } else {
          const x0 = arm === 'e' ? Math.floor(ix + d) : Math.floor(ix - d - 3), c = zMain(s, bz, x0 + 1.5);
          const z0 = side > 0 ? Math.floor(c + HW + 1.5) : Math.floor(c - HW - 1.5) - 3;
          r = R(x0, z0, x0 + 3, z0 + 3); front = side > 0 ? 's' : 'n';
        }
        let ok = true;
        for (let x = r.x0; x < r.x1 && ok; x++) for (let z = r.z0; z < r.z1 && ok; z++) { const q = roadsAt(s, x + 0.5, z + 0.5); if (q.dMain < HW + 0.6 || q.dSec < SW + 0.6) ok = false; }
        if (ok) v.houses.push({ r, front, color: COLS[Math.floor(rand() * COLS.length)], roof: rand(), seed: rand() });
      }
      const p = Math.round(HW + 4);
      v.praca = R(Math.floor(ix) + p, Math.floor(iz) + p, Math.floor(ix) + p + 15, Math.floor(iz) + p + 15);
      v.church = R(v.praca.x0 + 5, v.praca.z1 - 7, v.praca.x0 + 10, v.praca.z1);
    }
  }
  if (villageCache.size > 400) villageCache.clear();
  villageCache.set(key, v);
  return v;
}
const villageNear = (s, bx, bz) => {   // Dorf an einer der vier Ecken dieses Blocks
  const out = [];
  for (const [a, b] of [[bx, bz], [bx + 1, bz], [bx, bz + 1], [bx + 1, bz + 1]]) { const v = village(s, a, b); if (v) out.push(v); }
  return out;
};

// ---- Anlagen in den Blöcken (Fazenda, Sitio, Buschpiste, verlassene Fabrik)
// Rückgabe: { ground: [{r, kind}], clear: [R], builds: [{style, r, h, color, ...}], obst: [{kind, x, z, size, rot, solid:[R]}],
//             props: [{kind, x, z, yaw, tint}], fence: [{x, z, ew}] }   (alles in Kacheln)
const blockCache = new Map();
const PLANE_COLS = [0, 1, 2, 3];
const COW = [0xf4f1ea, 0xf4f1ea, 0xece6da, 0xe2dccf, 0xb89a7a, 0x8a6a52];   // meist weiße Zebu-Rinder, einige braune
function blockFeatures(s, bx, bz) {
  const key = `${s},${bx},${bz}`;
  if (blockCache.has(key)) return blockCache.get(key);
  const type = blockType(s, bx, bz), rand = mulberry32(hash(s ^ 0xfea7, bx, bz));
  const F = { type, ground: [], clear: [], builds: [], obst: [], props: [], fence: [] };
  const X = bx * XS, Z = bz * ZS;
  const fenceRect = (r, gapX = null) => {
    for (let x = r.x0; x < r.x1; x++) for (const z of [r.z0, r.z1]) if (gapX == null || Math.abs(x + 0.5 - gapX) > 1.2 || z !== r.z0) F.fence.push({ x: x + 0.5, z, ew: true });
    for (let z = r.z0; z < r.z1; z++) for (const x of [r.x0, r.x1]) F.fence.push({ x, z: z + 0.5, ew: false });
  };
  const tree = (kind, x, z, size = 1, rad = 0.6) => F.obst.push({ kind, x, z, size, rot: rand(), solid: [R(x - rad / TILE, z - rad / TILE, x + rad / TILE, z + rad / TILE)] });
  const drive = (x0, x1, zFrom, zTo) => F.ground.push({ r: R(x0, Math.min(zFrom, zTo), x1, Math.max(zFrom, zTo)), kind: 'drive' });
  const near = villageNear(s, bx, bz);
  const farFromVillages = (cx, cz, d) => near.every(v => Math.hypot(v.ix - cx, v.iz - cz) > d);

  if (type === 'farm') {
    const fx = X + 34 + Math.floor(rand() * 5), fz = Z + 32;
    const area = R(fx, fz, fx + 31, fz + 21);
    if (areaFree(s, area) && farFromVillages(fx + 15, fz + 10, 66)) {
      F.clear.push(R(fx - 2, fz - 2, fx + 33, fz + 23));
      F.ground.push({ r: R(fx + 2, fz, fx + 30, fz + 20), kind: 'yard' });
      const corral = R(fx + 2, fz + 3, fx + 10, fz + 11);
      F.ground.push({ r: corral, kind: 'corral' });
      fenceRect(corral, fx + 6);
      for (let k = 0; k < 5; k++) F.props.push({ kind: 'cow', x: corral.x0 + 1 + rand() * 6, z: corral.z0 + 1 + rand() * 6, yaw: rand() * 6.28, tint: COW[Math.floor(rand() * COW.length)] });
      F.builds.push({ style: 'sede', r: R(fx + 11, fz + 12, fx + 17, fz + 16), h: 4, color: [0xf2eee2, 0xe8f0f2, 0xf4e6c8][Math.floor(rand() * 3)], roof: rand(), seed: rand(), solid: 'full' });
      F.builds.push({ style: 'galpao', r: R(fx + 20, fz + 11, fx + 27, fz + 17), h: 6, color: 0x8a6a44, roof: rand(), seed: rand(), solid: 'posts' });
      F.obst.push({ kind: 'watertower', x: fx + 18.5, z: fz + 18.5, size: 1, rot: 0, solid: [R(fx + 18.3, fz + 18.3, fx + 18.7, fz + 18.7)] });
      tree('mango', fx + 7, fz + 17, 1.1, 0.8); tree('mango', fx + 28.5, fz + 4, 1.0, 0.8);
      tree('babacu', fx + 10, fz + 19, 1.0); tree('babacu', fx + 25, fz + 19.2, 1.1);
      F.props.push({ kind: 'parked', x: fx + 18.6, z: fz + 9, yaw: 0, tint: [0x8a2a22, 0xe8e4d8, 0x4a5a3a][Math.floor(rand() * 3)] });
      F.props.push({ kind: 'hay', x: fx + 21, z: fz + 9.5, yaw: 0 }); F.props.push({ kind: 'hay', x: fx + 22.6, z: fz + 9.3, yaw: 0.3 });
      drive(fx + 15, fx + 17, Math.floor(zMain(s, bz, fx + 16)) + 1, fz + 1);
    }
  } else if (type === 'sitio') {
    const sx = X + 106 + Math.floor(rand() * 6), sz = Z + 32;
    const area = R(sx, sz, sx + 21, sz + 25);
    if (areaFree(s, area) && farFromVillages(sx + 10, sz + 12, 60)) {
      F.clear.push(R(sx - 2, sz - 2, sx + 23, sz + 27));
      F.ground.push({ r: R(sx, sz, sx + 20, sz + 12), kind: 'yard' });
      F.ground.push({ r: R(sx, sz + 13, sx + 20, sz + 25), kind: 'roca' });            // Maniokfeld
      for (let x = sx; x < sx + 20; x++) if (Math.abs(x + 0.5 - (sx + 10)) > 1.2) F.fence.push({ x: x + 0.5, z: sz + 12.5, ew: true });
      const COLS = [0x3fb6a8, 0xf2c94c, 0xe9748a, 0x7cc36b, 0x5aa0e0];
      F.builds.push({ style: 'casinha', r: R(sx + 3, sz + 6, sx + 6, sz + 9), h: 3, color: COLS[Math.floor(rand() * 5)], front: 's', roof: rand(), seed: rand(), solid: 'full' });
      F.builds.push({ style: 'casinha', r: R(sx + 13, sz + 7, sx + 16, sz + 10), h: 3, color: COLS[Math.floor(rand() * 5)], front: 's', roof: rand(), seed: rand(), solid: 'full' });
      for (let k = 0; k < 6; k++) F.props.push({ kind: 'banana', x: sx + 17 + rand() * 2.5, z: sz + 2 + rand() * 9, yaw: rand() * 6 });
      tree('acai', sx + 1.5, sz + 10.5, 1); tree('mango', sx + 8.5, sz + 10.6, 0.9, 0.8);
      F.props.push({ kind: 'scooter', x: sx + 7.5, z: sz + 5, yaw: rand() * 6 });
      F.props.push({ kind: 'barrel', x: sx + 12, z: sz + 6.2, yaw: 0 });
      drive(sx + 9, sx + 11, Math.floor(zMain(s, bz, sx + 10)) + 1, sz + 1);
    }
  } else if (type === 'strip') {
    const cx = X + 85, cz = Z + 72 + Math.floor((rand() - 0.5) * 8);
    const run = R(cx - 46, cz - 3, cx + 46, cz + 3);
    if (areaFree(s, R(cx - 48, cz - 4, cx + 48, cz + 17), 2) && farFromVillages(cx, cz, 70)) {
      F.clear.push(R(cx - 50, cz - 7, cx + 50, cz + 19));
      F.ground.push({ r: run, kind: 'runway', run });
      F.ground.push({ r: R(cx - 12, cz + 3, cx + 14, cz + 17), kind: 'apron' });
      F.builds.push({ style: 'bushhangar', r: R(cx - 7, cz + 10, cx + 2, cz + 16), h: 7, color: [0xb8bcc0, 0x9aa4a8, 0xc8c0b0][Math.floor(rand() * 3)], clip: true, solid: 'hangar' });
      F.builds.push({ style: 'casinha', r: R(cx + 6, cz + 13, cx + 9, cz + 16), h: 3, color: 0xf4efe4, front: 's', roof: 0.2, seed: rand(), solid: 'full' });
      const plane = (x, z, rot) => {   // rot 0: Nase nach Süden (-z), 1: nach Osten
        const col = PLANE_COLS[Math.floor(rand() * PLANE_COLS.length)];
        const sol = rot === 0 ? R(x - 0.2, z - 1.0, x + 0.2, z + 1.0) : R(x - 1.0, z - 0.2, x + 1.0, z + 0.2);
        F.obst.push({ kind: 'bushplane', x, z, size: col, rot, solid: [sol] });
      };
      plane(cx - 2.5, cz + 12.8, 0);
      plane(cx + 6, cz + 7.5, 0);
      if (rand() < 0.7) plane(cx + 11.5, cz + 9, 1);
      F.obst.push({ kind: 'windsock', x: cx + 30, z: cz + 5, size: 1, rot: 0, solid: [R(cx + 29.95, cz + 4.95, cx + 30.05, cz + 5.05)] });
      for (let k = 0; k < 5; k++) F.props.push({ kind: 'barrel', x: cx + 3 + (k % 3) * 0.35, z: cz + 14.5 + Math.floor(k / 3) * 0.35, yaw: 0 });
      drive(cx - 1, cx + 1, cz + 17, Math.ceil(zMain(s, bz + 1, cx)) - 1);
    }
  } else if (type === 'ruin') {
    const rx = X + 50, rz = Z + 45;
    const slab = R(rx, rz, rx + 64, rz + 46);
    if (areaFree(s, slab, 2) && farFromVillages(rx + 32, rz + 23, 80)) {
      F.clear.push(R(rx - 2, rz - 2, rx + 66, rz + 48));
      F.ground.push({ r: slab, kind: 'slab' });
      F.builds.push({ style: 'rusthall', r: R(rx + 6, rz + 24, rx + 26, rz + 38), h: 10, color: 0x9a5a36, side: 0, clip: true, solid: 'full', seed: rand() });
      F.builds.push({ style: 'rusthall', r: R(rx + 34, rz + 28, rx + 50, rz + 40), h: 8, color: 0x8a4e30, side: 1, clip: true, solid: 'full', seed: rand() });
      F.obst.push({ kind: 'chimney', x: rx + 30, z: rz + 41, size: 1, rot: 0, solid: [R(rx + 29.6, rz + 40.6, rx + 30.4, rz + 41.4)] });
      for (const [x, z] of [[rx + 56, rz + 36], [rx + 60.5, rz + 36]]) F.obst.push({ kind: 'silo', x, z, size: 1, rot: 0, solid: [R(x - 0.8, z - 0.8, x + 0.8, z + 0.8)] });
      F.obst.push({ kind: 'watertower', x: rx + 3.5, z: rz + 42, size: 1.2, rot: 0, solid: [R(rx + 3.3, rz + 41.8, rx + 3.7, rz + 42.2)] });
      for (let k = 0; k < 4; k++) {
        const x = rx + 6 + rand() * 52, z = rz + 5 + rand() * 13, rot = rand() < 0.5 ? 0 : 1;
        F.obst.push({ kind: 'rusttruck', x, z, size: rand(), rot, solid: [rot ? R(x - 0.9, z - 0.35, x + 0.9, z + 0.35) : R(x - 0.35, z - 0.9, x + 0.35, z + 0.9)] });
      }
      for (let k = 0; k < 7; k++) F.props.push({ kind: 'logs', x: rx + 8 + rand() * 18, z: rz + 20 + rand() * 3, yaw: rand() < 0.5 ? 0 : 1.57 });
      for (let k = 0; k < 8; k++) F.props.push({ kind: rand() < 0.5 ? 'barrel' : 'crate', x: rx + 30 + rand() * 30, z: rz + 20 + rand() * 6, yaw: rand() * 6 });
      drive(rx + 30, rx + 32, Math.floor(zMain(s, bz, rx + 31)) + 1, rz + 1);
    }
  }
  if (blockCache.size > 400) blockCache.clear();
  blockCache.set(key, F);
  return F;
}

// Start: Hauptpiste 0 (Nord-Süd), an einer Stelle ohne Fluss in der Nähe, Blick nach Norden
export function terraStart(seed) {
  for (let z = 10; z < 2000; z += 6) {
    let ok = true;
    for (let dz = -14; dz <= 14 && ok; dz += 2) if (riverR(seed, xMain(seed, 0, z + dz), z + dz) < 2) ok = false;
    const q = roadsAt(seed, xMain(seed, 0, z), z);
    if (ok && q.dEW > 20 && q.dSec > 6) return { x: xMain(seed, 0, z) * TILE + 1.5, z: z * TILE, yaw: 0 };
  }
  return { x: xMain(seed, 0, 0) * TILE, z: 0, yaw: 0 };
}

const lerpHex = (a, b, t) => {
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t, g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t, bl = (a & 255) + ((b & 255) - (a & 255)) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};
const dim = (hex, f) => lerpHex(0, hex, f);

export function generateTerraChunk(seed, cx, cz) {
  const s = seed;
  const N = CHUNK * CHUNK, ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(s ^ 0x7e77a, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N).fill(BIOME.TERRA), tileBiome2 = new Uint8Array(N).fill(BIOME.TERRA);
  const tileMix = new Float32Array(N), solidAt = new Int16Array(N).fill(-1), paint = new Uint32Array(N);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [];
  const info = new Array(N), deck = new Uint8Array(N);
  const X0 = ox * TILE, Z0 = oz * TILE, X1 = (ox + CHUNK) * TILE, Z1 = (oz + CHUNK) * TILE;
  const touches = r => r.x1 * TILE > X0 && r.x0 * TILE < X1 && r.z1 * TILE > Z0 && r.z0 * TILE < Z1;
  const own = (x, z) => x >= X0 && x < X1 && z >= Z0 && z < Z1;   // Meter
  const addSolid = (minX, maxX, minZ, maxZ, kind) => {
    const id = solids.length; solids.push({ minX, maxX, minZ, maxZ, kind });
    for (let j = Math.max(0, Math.floor(minZ / TILE) - oz); j <= Math.min(CHUNK - 1, Math.floor((maxZ - 0.01) / TILE) - oz); j++)
      for (let i = Math.max(0, Math.floor(minX / TILE) - ox); i <= Math.min(CHUNK - 1, Math.floor((maxX - 0.01) / TILE) - ox); i++)
        if (solidAt[at(i, j)] < 0) solidAt[at(i, j)] = id;
    return id;
  };
  const solidT = (r, kind) => { if (touches(r)) addSolid(r.x0 * TILE, r.x1 * TILE, r.z0 * TILE, r.z1 * TILE, kind); };
  const addProp = (kind, x, z, yaw = 0, tint) => props.push({ kind, x, z, yaw, ...(tint != null ? { tint } : {}), id: `${cx},${cz},p${props.length}` });
  const coin = (x, z) => coins.push({ x, z, id: `${cx},${cz},${coins.length}` });

  // ---- Anlagen und Dörfer, die diesen Chunk berühren
  const feats = [], vills = [];
  const bx0 = Math.floor(ox / XS) - 1, bx1 = Math.floor((ox + CHUNK) / XS) + 1, bz0 = Math.floor(oz / ZS) - 1, bz1 = Math.floor((oz + CHUNK) / ZS) + 1;
  const near = R(ox - 40, oz - 40, ox + CHUNK + 40, oz + CHUNK + 40);
  for (let bx = bx0; bx <= bx1; bx++) for (let bz = bz0; bz <= bz1; bz++) {
    const F = blockFeatures(s, bx, bz);
    if (F.clear.length && F.clear.some(r => r.x1 > near.x0 && r.x0 < near.x1 && r.z1 > near.z0 && r.z0 < near.z1)) feats.push(F);
    const v = village(s, bx, bz);
    if (v && Math.abs(v.ix - (ox + 8)) < 60 && Math.abs(v.iz - (oz + 8)) < 60) vills.push(v);
  }
  const grounds = feats.flatMap(F => F.ground).filter(g => g.r.x1 > ox && g.r.x0 < ox + CHUNK && g.r.z1 > oz && g.r.z0 < oz + CHUNK);
  const clears = feats.flatMap(F => F.clear);
  const isClear = (x, z) => clears.some(r => inR(r, x, z)) || vills.some(v => Math.abs(x - v.ix) < 36 && Math.abs(z - v.iz) < 36);

  // ---- Kacheln einordnen
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), gx = ox + i, gz = oz + j, x = gx + 0.5, z = gz + 0.5, par = (gx + gz) & 1;
    const q = roadsAt(s, x, z), rr = riverR(s, x, z);
    let c;
    const v = vills.find(v => Math.abs(x - v.ix) < 32 && Math.abs(z - v.iz) < 32);
    // Fluss läuft ein Stück an der Piste entlang (statt sie zu kreuzen)? Dann bleibt die Piste Erde, das Ufer weicht aus.
    const along = rr < 2 && (q.dMain < HW + 3) && (() => {
      const ew = q.dEW < q.dNS, c0 = ew ? q.cEW : q.cNS;
      let wet = 0;
      for (const o of [-8, 8]) if ((ew ? riverR(s, x + o, c0) : riverR(s, c0, z + o)) < 1.15) wet++;
      return wet === 2;
    })();
    if (q.dMain < HW) c = { type: T.ROAD, kind: rr < 1.15 && !along ? 'bridge' : 'road', ew: q.dEW < q.dNS, d: q.dMain };
    else if (q.dSec < SW) c = { type: T.SAND, kind: rr < 1.2 ? 'ford' : 'track', ew: q.sEW < q.sNS };
    else {
      const g = grounds.find(g => inR(g.r, x, z));
      if (g) c = { type: g.kind === 'drive' || g.kind === 'roca' ? (g.kind === 'drive' ? T.SAND : T.GRASS) : g.kind === 'runway' ? T.ROAD : T.PLAZA, kind: g.kind, run: g.run };
      else if (v && v.praca && inR(v.praca, x, z)) c = { type: T.PLAZA, kind: 'praca', v };
      else if (v && (Math.abs(x - q.cNS) < 13 || Math.abs(z - q.cEW) < 13)) c = { type: T.PLAZA, kind: 'vila', v };
      else if (along) c = { type: T.SAND, kind: 'bank' };
      else if (rr < 1) c = { type: T.WATER, kind: 'river', rr };
      else if (rr < 1.3) c = { type: T.SAND, kind: 'bank' };
      else {
        const m = forestAt(s, x, z);
        const kind = m > 0.665 ? 'mata' : m > 0.63 ? 'edge' : rr < 2.6 ? 'galeria' : 'pasto';
        c = { type: T.GRASS, kind, m, dry: dryAt(s, x, z) };
      }
    }
    c.q = q; c.rr = rr;
    info[k] = c; tiles[k] = c.type;
    // Farben
    let col;
    switch (c.kind) {
      case 'road': col = par ? 0xb4582f : 0xae542d; break;
      case 'bridge': col = par ? 0x8a6440 : 0x84603d; break;
      case 'track': col = par ? 0x7e4c2e : 0x78482b; break;
      case 'ford': col = par ? 0xa09070 : 0x9a8a6a; break;
      case 'drive': col = par ? 0x9a5a36 : 0x945633; break;
      case 'yard': col = par ? 0xc48c5c : 0xbe8758; break;
      case 'corral': col = par ? 0x8a5a38 : 0x845535; break;
      case 'runway': col = par ? 0xcf9462 : 0xca8f5e; break;
      case 'apron': col = par ? 0xbf9a6a : 0xb99466; break;
      case 'slab': col = par ? 0x9d9a92 : 0x97948c; break;
      case 'roca': col = (gx % 2) ? 0x6f9a3a : 0x8a5a38; break;
      case 'vila': col = par ? 0xcc935f : 0xc68e5b; break;
      case 'praca': col = par ? 0xdcb88e : 0xd6b288; break;
      case 'river': col = rr < 0.6 ? (par ? 0x8a6640 : 0x86623e) : (par ? 0x9c7a4e : 0x97764b); break;
      case 'bank': col = par ? 0xd8b07a : 0xd2aa74; break;
      case 'mata': col = par ? 0x3f7a32 : 0x3b752f; break;
      case 'edge': col = par ? 0x5e9440 : 0x5a8f3d; break;
      case 'galeria': col = par ? 0x5f9a42 : 0x5b953f; break;
      default: {
        const dry = Math.max(0, Math.min(1, (c.dry - 0.42) * 3));
        col = lerpHex(0x86b84a, 0xb8b45c, dry);
        if (c.dry > 0.74) col = lerpHex(col, 0xb07a4e, Math.min(0.55, (c.dry - 0.74) * 8));   // rote Erde schaut durch (kleine Flecken)
        if (par) col = dim(col, 0.965);
      }
    }
    paint[k] = col;
  }

  // ---- Feiner Boden: jede Kachel in vier Viertel mit eigener Farbe. Pisten- und Uferkanten folgen den echten
  // (krummen) Linien in halber Kachel-Auflösung, Gras hat Büschel, Flecken und trockene Stellen, Wasser eine tiefe Mitte.
  const sub = new Uint32Array(N * 4);
  const rrC = new Float32Array(17 * 17);                                            // Fluss-Wert an den Kachel-Ecken
  for (let b = 0; b <= CHUNK; b++) for (let a = 0; a <= CHUNK; a++) rrC[b * 17 + a] = riverR(s, ox + a, oz + b);
  const rrAt = (u, v) => {                                                          // u, v: Position im Chunk (Kacheln)
    const a = Math.min(15, Math.floor(u)), b = Math.min(15, Math.floor(v)), fu = u - a, fv = v - b;
    return (rrC[b * 17 + a] * (1 - fu) + rrC[b * 17 + a + 1] * fu) * (1 - fv) + (rrC[(b + 1) * 17 + a] * (1 - fu) + rrC[(b + 1) * 17 + a + 1] * fu) * fv;
  };
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const OPEN = { pasto: 1, mata: 1, edge: 1, galeria: 1, river: 1, bank: 1 };
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], q = c.q;
    for (let n = 0; n < 4; n++) {
      const u = i + 0.25 + (n & 1) * 0.5, v = j + 0.25 + (n >> 1) * 0.5, sx = ox + u, sz = oz + v;
      const jit = (hash(s ^ 0x5b, Math.floor(sx * 2), Math.floor(sz * 2)) & 255) / 255;
      const clump = fbm(s ^ 0x5c1, sx / 5, sz / 5, 2);
      let col = c.kind === 'station' ? paint[k] : 0;
      const dM = Math.min(Math.abs(sx - q.cNS), Math.abs(sz - q.cEW)), dS = Math.min(Math.abs(sx - q.csNS), Math.abs(sz - q.csEW));
      const natural = OPEN[c.kind] || c.kind === 'road' || c.kind === 'track';
      if (col) { /* Tankstelle behält ihre Farbe */ }
      else if (natural && dM < HW && c.kind !== 'river' && c.kind !== 'bank') col = lerpHex(0xb4582f, 0xa24c28, clump);                  // rote Piste
      else if (natural && dS < SW && c.kind !== 'river' && c.kind !== 'bank') col = lerpHex(0x7e4c2e, 0x6e4228, clump);                   // Matschpiste
      else if (OPEN[c.kind] || c.kind === 'road' || c.kind === 'track') {
        const rr = rrAt(u, v);
        if (rr < 1 && (c.kind === 'river' || c.kind === 'bank')) {                                                                      // Wasser: tief dunkel, flach heller
          col = lerpHex(0x6a4e30, 0xa8885a, clamp01(rr * rr));
        } else if (rr < 1.3 && (c.kind === 'river' || c.kind === 'bank' || c.kind === 'galeria')) col = lerpHex(0xc89a64, 0xa87a4e, clamp01((rr - 1) / 0.3));   // nasser Ufersand
        else {
          const dry = dryAt(s, sx, sz);
          if (c.kind === 'mata') col = lerpHex(0x34692b, 0x4a8a38, clump);
          else if (c.kind === 'edge') col = lerpHex(0x528a3a, 0x6aa046, clump);
          else if (c.kind === 'galeria') col = lerpHex(0x4f8a3a, 0x6aa848, clump);
          else {
            const big = fbm(s ^ 0x5c2, sx / 16, sz / 16, 2);                                                                          // große Farbflächen
            col = lerpHex(0x66a03a, 0xa2d058, clamp01((clump - 0.3) * 2.2));
            col = big < 0.5 ? lerpHex(col, 0x4f8a32, (0.5 - big) * 1.4) : lerpHex(col, 0xb8c862, (big - 0.5) * 1.2);
            col = lerpHex(col, 0xc4b660, clamp01((dry - 0.45) * 3) * 0.85);
            if (dry > 0.74) col = lerpHex(col, 0xb07a4e, Math.min(0.55, (dry - 0.74) * 8));
            const burn = fbm(s ^ 0xb0e, sx / 45, sz / 45, 2);
            if (burn > 0.72) col = lerpHex(col, clump > 0.55 ? 0x6a7a3a : 0x4a4236, Math.min(0.8, (burn - 0.72) * 10));      // abgebrannte Fläche, erstes Grün
          }
          if (rr < 1.7) col = lerpHex(col, 0x6a8a3a, clamp01((1.7 - rr) / 0.4) * 0.5);                                              // sattes Grün am Wasser
          const near = Math.min(dM - HW, dS - SW);                                                                                     // Staub an den Pistenrändern
          if (near < 0.9) col = lerpHex(col, dM - HW < dS - SW ? 0xb7804f : 0x8a6a40, clamp01((0.9 - near) / 0.9) * 0.6);
        }
      } else col = lerpHex(paint[k], dim(paint[k], 0.9), clump);
      sub[k * 4 + n] = dim(col, 0.93 + jit * 0.14) || 0x010101;
    }
  }

  // ---- Gebäude, Hindernisse, Kleinteile der Anlagen
  for (const F of feats) {
    for (const b of F.builds) {
      if (!touches(b.r)) continue;
      const r = b.r, x0 = r.x0 * TILE, z0 = r.z0 * TILE, w = (r.x1 - r.x0) * TILE, d = (r.z1 - r.z0) * TILE;
      if (b.solid === 'full') solidT(R(r.x0 + 0.1, r.z0 + 0.1, r.x1 - 0.1, r.z1 - 0.1), 'building');
      else if (b.solid === 'posts') {                                   // offener Schuppen: nur die Pfosten sind fest
        for (const px of [r.x0 + 0.15, (r.x0 + r.x1) / 2, r.x1 - 0.15]) for (const pz of [r.z0 + 0.15, r.z1 - 0.15]) solidT(R(px - 0.06, pz - 0.06, px + 0.06, pz + 0.06), 'post');
      } else if (b.solid === 'hangar') {                                // offen nach Süden (zur Piste)
        solidT(R(r.x0, r.z1 - 0.3, r.x1, r.z1), 'wall'); solidT(R(r.x0, r.z0 + 0.5, r.x0 + 0.3, r.z1), 'wall'); solidT(R(r.x1 - 0.3, r.z0 + 0.5, r.x1, r.z1), 'wall');
      }
      for (let a = Math.max(r.x0, ox); a < Math.min(r.x1, ox + CHUNK); a++) for (let c2 = Math.max(r.z0, oz); c2 < Math.min(r.z1, oz + CHUNK); c2++)
        if (b.solid === 'full') tiles[at(a - ox, c2 - oz)] = T.LOT;
      const clip = { x0: Math.max(x0, X0), z0: Math.max(z0, Z0), x1: Math.min(x0 + w, X1), z1: Math.min(z0 + d, Z1) };
      if (b.clip || own(x0 + w / 2, z0 + d / 2))
        buildings.push({ style: b.style, x0, z0, w, d, h: b.h, color: b.color, clip, front: b.front ?? 's', roof: b.roof ?? 0, side: b.side ?? 0, seed: b.seed ?? 0, floors: 1 });
    }
    for (const o of F.obst) {
      for (const r of o.solid) solidT(r, o.kind);
      if (own(o.x * TILE, o.z * TILE)) trees.push({ x: o.x * TILE, z: o.z * TILE, kind: o.kind, size: o.size, rot: o.rot });
    }
    for (const p of F.props) if (own(p.x * TILE, p.z * TILE)) addProp(p.kind, p.x * TILE, p.z * TILE, p.yaw, p.tint);
    for (const f of F.fence) if (own(f.x * TILE, f.z * TILE)) addProp('fence', f.x * TILE, f.z * TILE, f.ew ? Math.PI / 2 : 0);
  }
  // ---- Dörfer: Häuser, Kirche, Platz
  for (const v of vills) {
    for (const h of v.houses) {
      if (!touches(h.r)) continue;
      const r = h.r;
      solidT(R(r.x0 + 0.1, r.z0 + 0.1, r.x1 - 0.1, r.z1 - 0.1), 'building');
      for (let a = Math.max(r.x0, ox); a < Math.min(r.x1, ox + CHUNK); a++) for (let c2 = Math.max(r.z0, oz); c2 < Math.min(r.z1, oz + CHUNK); c2++) tiles[at(a - ox, c2 - oz)] = T.LOT;
      if (own((r.x0 + 1.5) * TILE, (r.z0 + 1.5) * TILE)) buildings.push({ style: 'casinha', x0: r.x0 * TILE, z0: r.z0 * TILE, w: 3 * TILE, d: 3 * TILE, h: 3, color: h.color, front: h.front, roof: h.roof, seed: h.seed, side: 0, floors: 1 });
    }
    const ch = v.church;
    if (touches(ch)) {
      solidT(R(ch.x0 + 0.1, ch.z0 + 0.1, ch.x1 - 0.1, ch.z1 - 0.1), 'building');
      for (let a = Math.max(ch.x0, ox); a < Math.min(ch.x1, ox + CHUNK); a++) for (let c2 = Math.max(ch.z0, oz); c2 < Math.min(ch.z1, oz + CHUNK); c2++) tiles[at(a - ox, c2 - oz)] = T.LOT;
      if (own((ch.x0 + ch.x1) / 2 * TILE, (ch.z0 + ch.z1) / 2 * TILE)) buildings.push({ style: 'igreja', x0: ch.x0 * TILE, z0: ch.z0 * TILE, w: (ch.x1 - ch.x0) * TILE, d: (ch.z1 - ch.z0) * TILE, h: 6, color: 0xf6f4ee, front: 's', roof: 0, side: 0, seed: 0, floors: 1 });
    }
    const p = v.praca;
    for (const [x, z] of [[p.x0 + 1, p.z0 + 1], [p.x1 - 1, p.z0 + 1], [p.x0 + 1, p.z1 - 9], [p.x1 - 1, p.z1 - 9]]) {
      if (own(x * TILE, z * TILE)) { addSolid(x * TILE - 0.5, x * TILE + 0.5, z * TILE - 0.5, z * TILE + 0.5, 'tree'); trees.push({ x: x * TILE, z: z * TILE, kind: 'babacu', size: 0.9, rot: 0.3 }); }
    }
    for (const [x, z, yaw] of [[p.x0 + 4, p.z0 + 4, 0], [p.x1 - 4, p.z0 + 4, 0], [p.x0 + 7.5, p.z0 + 2, 1.57]]) if (own(x * TILE, z * TILE)) addProp('bench', x * TILE, z * TILE, yaw);
  }
  // Tankstelle: im Dorf (Südost-Ecke der Kreuzung) und selten an den Hauptpisten
  const stations = [];
  const tryStation = (ok, sr) => {
    const st = placeStation({ ox, oz, rand: sr, solids, solidAt, buildings, id: `${cx},${cz}`,
      ok: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && ok(info[at(i, j)], ox + i + 0.5, oz + j + 0.5) && solidAt[at(i, j)] < 0 && tiles[at(i, j)] !== T.LOT,
      road: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && info[at(i, j)].kind === 'road',
      mark: (i, j) => { info[at(i, j)] = { ...info[at(i, j)], kind: 'station' }; paint[at(i, j)] = 0x8a8a86; tiles[at(i, j)] = T.PLAZA; } });
    if (st) stations.push(st);
    return st;
  };
  for (const v of vills) {
    if (Math.floor((v.ix + 10) / CHUNK) === cx && Math.floor((v.iz - 10) / CHUNK) === cz)
      tryStation((c, x, z) => c.kind === 'vila' && x > v.ix + HW + 1 && z < v.iz - HW - 1, mulberry32(hash(s ^ 0x5a7, cx, cz)));
  }
  if (!stations.length && !vills.length && stationAllowed(s ^ 0x99, cx, cz, 0.03))
    tryStation((c, x, z) => c.kind === 'pasto' && c.q.dMain < HW + 6 && !isClear(x, z), mulberry32(hash(s ^ 0x5a8, cx, cz)));

  // ---- Boden-Deko, Bäume, Tiere, Zäune entlang der Pisten
  const fenceSeg = (axisK, n, side, ew) => rnd(s ^ (ew ? 0xfe1 : 0xfe2), axisK * 4 + side, n) < 0.55;
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], gx = ox + i, gz = oz + j, x = (gx + 0.5) * TILE, z = (gz + 0.5) * TILE;
    if (solidAt[k] >= 0 || tiles[k] === T.LOT) continue;
    const q = c.q, tx = gx + 0.5, tz = gz + 0.5;
    switch (c.kind) {
      case 'road':
        if (rand() < 0.012) coin(x, z);
        if (rand() < 0.012) decor.push({ kind: 'puddle', x: x + (rand() - 0.5) * 1.5, z: z + (rand() - 0.5) * 1.5, c: rand() });
        break;
      case 'bridge': {
        decor.push({ kind: 'deck', x, z, c: c.ew ? 1 : 0 }); deck[k] = 1;
        const d = c.ew ? tz - q.cEW : tx - q.cNS;
        if (Math.abs(d) > HW - 1) decor.push({ kind: 'brail', x, z, c: (c.ew ? 2 : 0) + (d > 0 ? 1 : 0) });
        if (rand() < 0.03) coin(x, z);
        break;
      }
      case 'track':
        if (rand() < 0.012) coin(x, z);
        if (rand() < 0.07) decor.push({ kind: 'puddle', x: x + (rand() - 0.5), z: z + (rand() - 0.5), c: rand() });
        break;
      case 'ford': if (rand() < 0.3) decor.push({ kind: 'pebbles', x, z, c: rand() }); if (rand() < 0.04) coin(x, z); break;
      case 'runway': {
        const r = c.run;
        if ((gz === r.z0 || gz === r.z1 - 1) && (gx - r.x0) % 6 === 0) decor.push({ kind: 'tiremark', x, z: gz === r.z0 ? (gz + 0.2) * TILE : (gz + 0.8) * TILE, c: 0 });   // weiß gestrichene Reifen als Randmarken
        if ((gx === r.x0 + 2 || gx === r.x1 - 3) && gz > r.z0 && gz < r.z1 - 1) decor.push({ kind: 'mark', x, z, w: 1.2, d: TILE * 0.7, c: 0xf2eee4 });   // Schwelle
        if (rand() < 0.02) coin(x, z);
        break;
      }
      case 'slab':
        if (rand() < 0.08) decor.push({ kind: 'slabcrack', x, z, c: rand() });
        else if (rand() < 0.05) addProp('tallgrass', x, z, rand() * 3);
        if (rand() < 0.012) coin(x, z);
        break;
      case 'yard': case 'apron':
        if (rand() < 0.01) coin(x, z);
        break;
      case 'vila':
        if (rand() < 0.012) addProp(rand() < 0.5 ? 'scooter' : 'crate', x, z, rand() * 6);
        else if (rand() < 0.006) addProp('parked', x, z, rand() < 0.5 ? 0 : Math.PI / 2, [0xe8e4d8, 0x8a2a22, 0x2f5a8a, 0xc9a227, 0x5a6a4a][Math.floor(rand() * 5)]);
        if (rand() < 0.012) coin(x, z);
        break;
      case 'river':
        if (c.rr > 0.8 && rand() < 0.35) decor.push({ kind: 'riverfoam', x, z, c: rand() * 0.8 });
        if (c.rr > 0.7 && rand() < 0.025) decor.push({ kind: 'aguape', x, z, c: rand() });
        else if (c.rr > 0.75 && rand() < 0.03) decor.push({ kind: 'lily', x, z, c: rand() });
        else if (rand() < 0.006) decor.push({ kind: 'snag', x, z, c: rand() });
        break;
      case 'bank':
        if (rand() < 0.3) decor.push({ kind: 'reeds', x: x + (rand() - 0.5) * 2, z: z + (rand() - 0.5) * 2, c: rand() });
        else if (rand() < 0.02) decor.push({ kind: 'heron', x, z, c: 0 });
        break;
      case 'roca':
        if (gx % 2 && rand() < 0.5) decor.push({ kind: 'manioc', x, z, c: rand() });
        break;
      case 'mata': case 'edge': case 'galeria': case 'pasto': {
        if (isClear(tx, tz)) break;
        const free = q.dMain > HW + 2.5 && q.dSec > SW + 2.5;
        // Zaun entlang der Hauptpisten (Kleinteile, mit Lücken)
        if (c.kind === 'pasto' && free) {
          const fd = q.dEW < q.dNS ? q.dEW : q.dNS, ew = q.dEW < q.dNS;
          if (fd >= HW + 2.5 && fd < HW + 3.5 && q.dMain === fd) {
            const side = ew ? (tz > q.cEW ? 1 : 0) : (tx > q.cNS ? 1 : 0);
            if (fenceSeg(ew ? q.bz : q.bx, ew ? q.bx : q.bz, side, ew) && rand() > 0.08) { addProp('fence', x, z, ew ? Math.PI / 2 : 0); break; }
          }
        }
        if (!free) break;
        if (c.rr < 1.7 && rand() < 0.15) decor.push({ kind: 'reeds', x: x + (rand() - 0.5) * 2, z: z + (rand() - 0.5) * 2, c: rand() });
        const r = rand();
        if (c.kind === 'mata') {
          if (r < 0.13) { addSolid(x - 0.7, x + 0.7, z - 0.7, z + 0.7, 'tree'); trees.push({ x, z, kind: 'jungletree', size: 0.9 + rand() * 0.4, rot: rand() }); }
          else if (r < 0.17) { addSolid(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 'tree'); trees.push({ x, z, kind: 'babacu', size: 0.9 + rand() * 0.3, rot: rand() }); }
          else if (r < 0.20) { addSolid(x - 0.4, x + 0.4, z - 0.4, z + 0.4, 'tree'); trees.push({ x, z, kind: 'acai', size: 0.9 + rand() * 0.3, rot: rand() }); }
          else if (r < 0.28) addProp('fern', x, z, rand() * 6);
          else if (r < 0.32) addProp('heliconia', x, z, rand() * 6);
          else if (r < 0.36) addProp('arbusto', x, z, rand() * 6);
        } else if (c.kind === 'edge' || c.kind === 'galeria') {
          if (r < 0.035) { addSolid(x - 0.7, x + 0.7, z - 0.7, z + 0.7, 'tree'); trees.push({ x, z, kind: 'jungletree', size: 0.8 + rand() * 0.4, rot: rand() }); }
          else if (r < 0.065) { addSolid(x - 0.4, x + 0.4, z - 0.4, z + 0.4, 'tree'); trees.push({ x, z, kind: c.kind === 'galeria' ? 'acai' : 'babacu', size: 0.9 + rand() * 0.3, rot: rand() }); }
          else if (r < 0.1) addProp('fern', x, z, rand() * 6);
          else if (r < 0.14) addProp(c.kind === 'galeria' ? 'heliconia' : 'arbusto', x, z, rand() * 6);
          else if (r < 0.2) addProp('capim', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, rand() * 6);
        } else {
          const grove = fbm(s ^ 0x9a1, tx / 26, tz / 26, 2) > 0.66, herd = fbm(s ^ 0x9a2, tx / 40, tz / 40, 2) > 0.67;
          if (r < (grove ? 0.03 : 0.0012)) { addSolid(x - 0.45, x + 0.45, z - 0.45, z + 0.45, 'tree'); trees.push({ x, z, kind: 'babacu', size: 0.85 + rand() * 0.35, rot: rand() }); }
          else if (r < (grove ? 0.03 : 0.0012) + 0.0005) { addSolid(x - 0.8, x + 0.8, z - 0.8, z + 0.8, 'tree'); trees.push({ x, z, kind: 'castanheira', size: 0.65 + rand() * 0.12, rot: rand() }); }
          else if (r < 0.0024) { addSolid(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 'tree'); trees.push({ x, z, kind: 'ipe', size: 0.8 + rand() * 0.25, rot: rand() }); }
          else if (r < 0.04 && rand() < (herd ? 0.7 : 0.03)) {
            addProp('cow', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, rand() * 6.28, COW[Math.floor(rand() * COW.length)]);
            if (rand() < 0.4) decor.push({ kind: 'egret', x: x + 1.2 + rand(), z: z + (rand() - 0.5) * 2, c: 0 });
          }
          else if (r < 0.0415) addProp('cupim', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, rand() * 3);
          else if (r < 0.0465) { addSolid(x - 0.3, x + 0.3, z - 0.3, z + 0.3, 'tree'); trees.push({ x, z, kind: 'deadtree', size: 1.3, rot: rand() }); }
          else if (r < 0.09) decor.push({ kind: c.dry > 0.6 ? 'drypatch' : 'grasstuft', x: x + (rand() - 0.5) * 2, z: z + (rand() - 0.5) * 2, c: rand() });
          if (rand() < 0.22) decor.push({ kind: 'grasstuft', x: x + (rand() - 0.5) * 3, z: z + (rand() - 0.5) * 3, c: rand() });
          else if (r < 0.11) decor.push({ kind: 'wildflowers', x: x + (rand() - 0.5) * 2, z: z + (rand() - 0.5) * 2, c: rand() });
          else if (r < 0.14 && fbm(s ^ 0x5c1, tx / 5, tz / 5, 2) > 0.58) addProp('capim', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, rand() * 6);
          else if (r < 0.146) addProp('arbusto', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, rand() * 6);
          else if (r < 0.152 || (r < 0.17 && fbm(s ^ 0xb0e, tx / 45, tz / 45, 2) > 0.72)) decor.push({ kind: 'stump', x: x + (rand() - 0.5) * 2, z: z + (rand() - 0.5) * 2, c: 0 });
          if (rand() < 0.002) coin(x, z);
        }
        break;
      }
    }
  }
  // Verrostetes Lkw-Wrack am Pistenrand (selten, fest)
  if (rand() < 0.05) {
    for (let t = 0; t < 30; t++) {
      const i = 1 + Math.floor(rand() * 14), j = 1 + Math.floor(rand() * 14), c = info[at(i, j)];
      if (c.kind !== 'pasto' || solidAt[at(i, j)] >= 0 || c.q.dMain < HW + 1.5 || c.q.dMain > HW + 2.5 || isClear(ox + i + 0.5, oz + j + 0.5)) continue;
      const x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE, rot = c.q.dEW < c.q.dNS ? 1 : 0;
      addSolid(rot ? x - 3.6 : x - 1.4, rot ? x + 3.6 : x + 1.4, rot ? z - 1.4 : z - 3.6, rot ? z + 1.4 : z + 3.6, 'wreck');
      trees.push({ x, z, kind: 'rusttruck', size: rand(), rot });
      break;
    }
  }
  // Mittellinien der Hauptpisten (Reifenspuren in der Grafik)
  const vLines = [], hLines = [];
  for (let n = Math.floor(ox / XS) - 1; n <= Math.floor((ox + CHUNK) / XS) + 1; n++) {
    const cs = Array.from({ length: CHUNK }, (_, j) => xMain(s, n, oz + j + 0.5));
    if (cs.some(c => c > ox - 3 && c < ox + CHUNK + 3)) vLines.push([n, cs]);
  }
  for (let k = Math.floor(oz / ZS) - 1; k <= Math.floor((oz + CHUNK) / ZS) + 1; k++) {
    const cs = Array.from({ length: CHUNK }, (_, i) => zMain(s, k, ox + i + 0.5));
    if (cs.some(c => c > oz - 3 && c < oz + CHUNK + 3)) hLines.push([k, cs]);
  }
  return { cx, cz, biome: BIOME.TERRA, boosts: [], stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, paint, sub, animWater: true, deck, vLines, hLines };
}
