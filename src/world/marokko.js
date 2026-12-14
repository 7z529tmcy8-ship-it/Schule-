import { hash, mulberry32 } from '../core/rng.js';
import { fbm } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { placeStation, stationAllowed } from './stations.js';

// "Rif & Küste" (Marsa Taziri): weites, grünes Rif-Hinterland an der marokkanischen Mittelmeerküste (eigener Entwurf).
// Organisch geschwungene, rotbraune Erdpisten (Rif-Erde) vernetzen das Land engmaschig – viele Abkürzungen für
// Verfolgungsjagden. Dazwischen liegen Blöcke: grüne Cannabis-Plantagen (durchfahrbar, Reihen mit breiten Gassen),
// Olivenhaine, traditionelle Lehm-Dörfer mit Minarett, einsame Gehöfte, verlassene Lagerhallen (Schmuggler) und
// offene, hügelige Buschflächen. Kleine Flüsse mäandern zur Küste, überquert von Holzbrücken (Hauptpisten) und
// Furten (Nebenpisten). Im Norden das türkise Meer mit felsiger Küste und einem kleinen Fischerhafen (blaue Boote).
// Koordinaten in Kacheln (1 Kachel = 4 m), +x = Osten, +z = Norden. Fest sind nur echte Hindernisse
// (Häuser, Olivenbäume, Felsen, Boote, Lagerwände). Cannabis, Wildblumen, Kisten, Fässer sind durchfahrbar.

const XS = 150, ZS = 134;          // Abstand der Hauptpisten (600 m × 536 m) – engmaschig
const HW = 2, SW = 1;              // halbe Breite Hauptpiste (16 m) / Nebenpiste (8 m)
const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
const inR = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;
const rnd = (s, a, b) => mulberry32(hash(s, a, b))();

// ---- Straßen: Mittellinien als weiche Kurven (Rauschen) → geschwungene Bergpisten
const xMain = (s, n, z) => n * XS + (rnd(s ^ 0x1e1, n, 9) - 0.5) * 26 + (fbm((s ^ 0x2e2) + n * 7919, z / 120, n * 3.1, 2) - 0.5) * 46;
const zMain = (s, k, x) => k * ZS + (rnd(s ^ 0x1e0, k, 7) - 0.5) * 24 + (fbm((s ^ 0x2e1) + k * 7907, x / 120, k * 3.3, 2) - 0.5) * 46;
const xSec = (s, n, z) => n * XS + XS / 2 + (rnd(s ^ 0x3e2, n, 5) - 0.5) * 12 + (fbm((s ^ 0x3e3) + n * 617, z / 72, n * 2.7, 2) - 0.5) * 30;
const zSec = (s, k, x) => k * ZS + ZS / 2 + (rnd(s ^ 0x3e0, k, 3) - 0.5) * 12 + (fbm((s ^ 0x3e1) + k * 613, x / 72, k * 2.1, 2) - 0.5) * 30;

// Block zwischen den Hauptpisten (bx, bz): welche Nutzung?
function blockType(s, bx, bz) {
  if (bx === 0 && bz === 0) return 'cannabis';                                  // am Start eine Plantage
  const r = rnd(s ^ 0xb10c, bx, bz);
  return r < 0.26 ? 'cannabis' : r < 0.44 ? 'olive' : r < 0.57 ? 'village'
    : r < 0.67 ? 'warehouse' : r < 0.85 ? 'farm' : 'open';
}
const quiet = t => t === 'cannabis' || t === 'olive' || t === 'farm' || t === 'open';
const secEW = (s, bx, bz) => quiet(blockType(s, bx, bz)) && rnd(s ^ 0x5ec, bx, bz) < 0.7;
const secNS = (s, bx, bz) => quiet(blockType(s, bx, bz)) && rnd(s ^ 0x5ed, bx, bz) < 0.6;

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
  const wx = (fbm(s ^ 0x77a, x / 160, z / 160, 2) - 0.5) * 1.5, wz = (fbm(s ^ 0x77b, x / 160, z / 160, 2) - 0.5) * 1.5;
  const v = fbm(s ^ 0x77c, x / 270 + wx, z / 270 + wz, 3);
  return Math.abs(v - 0.5) / 0.016;
}

// ---- Küste im Norden: gewellte, felsige Linie; bei x nahe dem Hafen ein nach Süden eingeschnittenes Becken
const COAST = 150;
const HARB_X = -14, HARB_W = 20;                                                 // Hafenbecken-Mitte und halbe Breite
const seaZ = (s, x) => {
  if (Math.abs(x - HARB_X) < HARB_W) return COAST - 26;                          // Becken schneidet ins Land
  return COAST + (fbm(s ^ 0x55c, x / 85, 7.3, 2) - 0.5) * 22;                     // sonst gewellte Küste
};
const bigGreen = (s, x, z) => fbm(s ^ 0x5c2, x / 17, z / 17, 2);                 // große Flächen → „Hügel"
const dryAt = (s, x, z) => fbm(s ^ 0x4d1, x / 64, z / 64, 2);

// Frei von Fluss/Straße für ein gesetztes Rechteck?
function areaFree(s, r, pad = 2) {
  for (let x = r.x0 - pad; x <= r.x1 + pad; x += 3) for (let z = r.z0 - pad; z <= r.z1 + pad; z += 3) {
    if (z + 6 > seaZ(s, x)) return false;
    if (riverR(s, x, z) < 1.3) return false;
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { const q = roadsAt(s, x, z); if (q.dMain < HW + 1 || q.dSec < SW + 1) return false; }
  }
  return true;
}

// ---- Anlagen in den Blöcken (Dorf, Gehöft, Lagerhalle). Cache, deterministisch pro Block.
const blockCache = new Map();
const ADOBE = [0xcbb184, 0xc2a06a, 0xd4bd90, 0xbd9a62, 0xc8ad7a, 0xd8c59a];
function blockFeature(s, bx, bz) {
  const key = `${s},${bx},${bz}`;
  if (blockCache.has(key)) return blockCache.get(key);
  const type = blockType(s, bx, bz), rand = mulberry32(hash(s ^ 0xfea7, bx, bz));
  const F = { type, clear: [], builds: [], obst: [], props: [] };
  const X = bx * XS, Z = bz * ZS;
  const tree = (kind, x, z, size, rad = 0.6) => F.obst.push({ kind, x, z, size, rot: rand(), solid: R(x - rad / TILE, z - rad / TILE, x + rad / TILE, z + rad / TILE) });
  // sucht einen pisten-/flussfreien Platz im Block (Pisten schwingen stark, darum Platzsuche statt fester Lage)
  const findSpot = (w, h) => {
    for (let t = 0; t < 40; t++) {
      const ax = X + 10 + Math.floor(rand() * Math.max(1, XS - 20 - w)), az = Z + 10 + Math.floor(rand() * Math.max(1, ZS - 20 - h));
      if (areaFree(s, R(ax, az, ax + w, az + h), 1)) return { ax, az };
    }
    return null;
  };

  if (type === 'village') {
    const sp = findSpot(28, 22);
    if (sp) {
      const vx = sp.ax, vz = sp.az;
      F.clear.push(R(vx - 2, vz - 2, vx + 30, vz + 24));
      const cxT = vx + 14, czT = vz + 11;                                                  // Marktplatz mit Minarett
      for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) {
        const hx = vx + 1 + a * 6, hz = vz + 1 + b * 6;
        if (Math.abs(hx + 1.5 - cxT) < 5 && Math.abs(hz + 1.5 - czT) < 5) continue;
        if (rand() < 0.22) continue;
        const w = 3 + (rand() < 0.3 ? 1 : 0), d = 3 + (rand() < 0.3 ? 1 : 0);
        F.builds.push({ style: 'adobe', r: R(hx, hz, hx + w, hz + d), h: 3.2 + rand() * 1.5, color: ADOBE[Math.floor(rand() * ADOBE.length)], roof: rand(), seed: rand() });
      }
      F.obst.push({ kind: 'minaret', x: cxT, z: czT, size: 1, rot: 0, solid: R(cxT - 0.3, czT - 0.3, cxT + 0.3, czT + 0.3) });
      for (let k = 0; k < 3; k++) tree('olive', cxT - 5 + rand() * 10, czT - 4 + rand() * 8, 0.8 + rand() * 0.3, 0.7);
      for (let k = 0; k < 5; k++) F.props.push({ kind: rand() < 0.5 ? 'crate' : 'barrel', x: cxT - 4 + rand() * 8, z: czT - 3 + rand() * 6, yaw: rand() * 6 });
      F.props.push({ kind: 'parked', x: cxT + 4, z: czT + 4, yaw: rand() * 6, tint: [0xe8e4d8, 0x8a2a22, 0x2f5a8a, 0x5a6a4a][Math.floor(rand() * 4)] });
    }
  } else if (type === 'farm') {
    const sp = findSpot(24, 22);
    if (sp) {
      const fx = sp.ax, fz = sp.az;
      F.clear.push(R(fx - 2, fz - 2, fx + 26, fz + 24));
      F.builds.push({ style: 'farmhouse', r: R(fx + 2, fz + 2, fx + 8, fz + 7), h: 4, color: ADOBE[Math.floor(rand() * ADOBE.length)], roof: rand(), seed: rand() });
      F.builds.push({ style: 'galpao', r: R(fx + 12, fz + 3, fx + 20, fz + 9), h: 5, color: 0x8a6a44, roof: rand(), seed: rand(), solid: 'posts' });
      for (let k = 0; k < 5; k++) tree('olive', fx + 2 + rand() * 22, fz + 12 + rand() * 9, 0.8 + rand() * 0.3, 0.7);
      for (let k = 0; k < 4; k++) F.props.push({ kind: 'cow', x: fx + 10 + rand() * 8, z: fz + 13 + rand() * 7, yaw: rand() * 6.28, tint: [0xe2dccf, 0xb89a7a, 0x8a6a52, 0xcfc6b6][Math.floor(rand() * 4)] });
      F.props.push({ kind: 'hay', x: fx + 10, z: fz + 5, yaw: 0 }); F.props.push({ kind: 'hay', x: fx + 11.6, z: fz + 5.3, yaw: 0.3 });
      F.props.push({ kind: 'parked', x: fx + 6, z: fz + 10, yaw: 0, tint: 0x8a2a22 });
    }
  } else if (type === 'warehouse') {
    const sp = findSpot(26, 20);
    if (sp) {
      const wx = sp.ax, wz = sp.az;
      F.clear.push(R(wx - 2, wz - 2, wx + 28, wz + 22));
      F.builds.push({ style: 'warehouse', r: R(wx + 2, wz + 3, wx + 20, wz + 15), h: 8, color: 0x9a7a58, roof: rand(), seed: rand() });
      for (let k = 0; k < 9; k++) F.props.push({ kind: rand() < 0.5 ? 'crate' : 'barrel', x: wx + 22 + rand() * 4, z: wz + 3 + rand() * 12, yaw: rand() * 6 });
      for (let k = 0; k < 5; k++) F.props.push({ kind: 'logs', x: wx + 4 + rand() * 14, z: wz + 16 + rand() * 3, yaw: rand() < 0.5 ? 0 : 1.57 });
      F.props.push({ kind: 'parked', x: wx + 24, z: wz + 18, yaw: Math.PI / 2, tint: 0x4a5a3a });
      for (let k = 0; k < 4; k++) tree('olive', wx + 2 + rand() * 24, wz + 17 + rand() * 3, 0.7 + rand() * 0.3, 0.6);   // Grün überwuchert (nicht trostlos)
    }
  }
  if (blockCache.size > 400) blockCache.clear();
  blockCache.set(key, F);
  return F;
}

// Start: eine Piste nahe dem Hafen, etwas landeinwärts, Blick nach Norden zum Meer
export function marokkoStart(seed) {
  for (let z = COAST - 40; z > COAST - 150; z -= 4) {
    const x = xMain(seed, 0, z);
    if (Math.abs(x - HARB_X) < HARB_W + 6) continue;
    const q = roadsAt(seed, x, z);
    if (riverR(seed, x, z) > 2.4 && q.dEW > 16 && q.dSec > 6 && z + 10 < seaZ(seed, x)) return { x: x * TILE + 1.5, z: z * TILE, yaw: 0 };
  }
  return { x: 6 * TILE, z: (COAST - 70) * TILE, yaw: 0 };
}

const lerpHex = (a, b, t) => {
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t, g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t, bl = (a & 255) + ((b & 255) - (a & 255)) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};
const dim = (hex, f) => lerpHex(0, hex, f);
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

export function generateMarokkoChunk(seed, cx, cz) {
  const s = seed;
  const N = CHUNK * CHUNK, ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(s ^ 0x4a20, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N).fill(BIOME.HARBOR), tileBiome2 = new Uint8Array(N).fill(BIOME.HARBOR);
  const tileMix = new Float32Array(N), solidAt = new Int16Array(N).fill(-1), paint = new Uint32Array(N);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [];
  const info = new Array(N), deck = new Uint8Array(N);
  const X0 = ox * TILE, Z0 = oz * TILE, X1 = (ox + CHUNK) * TILE, Z1 = (oz + CHUNK) * TILE;
  const touches = r => r.x1 * TILE > X0 && r.x0 * TILE < X1 && r.z1 * TILE > Z0 && r.z0 * TILE < Z1;
  const own = (x, z) => x >= X0 && x < X1 && z >= Z0 && z < Z1;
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

  // ---- Anlagen, die diesen Chunk berühren
  const feats = [];
  const bx0 = Math.floor(ox / XS) - 1, bx1 = Math.floor((ox + CHUNK) / XS) + 1, bz0 = Math.floor(oz / ZS) - 1, bz1 = Math.floor((oz + CHUNK) / ZS) + 1;
  for (let bx = bx0; bx <= bx1; bx++) for (let bz = bz0; bz <= bz1; bz++) {
    const F = blockFeature(s, bx, bz);
    if (F.clear.some(r => touches(r))) feats.push(F);
  }
  const clears = feats.flatMap(F => F.clear);
  const isClear = (x, z) => clears.some(r => inR(r, x, z));

  // ---- Kacheln einordnen
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), gx = ox + i, gz = oz + j, x = gx + 0.5, z = gz + 0.5, par = (gx + gz) & 1;
    const sz = seaZ(s, x), q = roadsAt(s, x, z), rr = riverR(s, x, z);
    let c;
    if (z >= sz) c = { type: z > sz + 3 ? T.SEA : T.WATER, kind: z > sz + 3 ? 'sea' : 'shallow' };
    else if (z >= sz - 3) c = { type: T.SAND, kind: 'beach' };                                   // Strand/Fels am Ufer
    else if (q.dMain < HW) c = { type: T.ROAD, kind: rr < 1.15 ? 'bridge' : 'road', ew: q.dEW < q.dNS };
    else if (q.dSec < SW) c = { type: T.SAND, kind: rr < 1.2 ? 'ford' : 'track', ew: q.sEW < q.sNS };
    else if (rr < 1) c = { type: T.WATER, kind: 'river', rr };
    else if (rr < 1.35) c = { type: T.SAND, kind: 'bank' };
    else {
      const bt = blockType(s, q.bx, q.bz);
      c = { type: (bt === 'cannabis' || bt === 'olive') ? T.GRASS : T.GRASS, kind: bt, dry: dryAt(s, x, z) };
    }
    c.q = q; c.rr = rr;
    info[k] = c; tiles[k] = c.type;
    // Grob-Farbe je Kachel (feine Färbung folgt im Sub-Schritt)
    let col;
    switch (c.kind) {
      case 'sea': col = par ? 0x1f86a8 : 0x1d80a2; break;
      case 'shallow': col = par ? 0x3fb6bf : 0x3aafb8; break;
      case 'beach': col = par ? 0xe6d2a0 : 0xe0cc98; break;
      case 'road': col = par ? 0xb0683c : 0xa85f36; break;
      case 'bridge': col = par ? 0x8a6440 : 0x84603d; break;
      case 'track': col = par ? 0x8a5a34 : 0x7e5230; break;
      case 'ford': col = par ? 0xa89470 : 0xa08c68; break;
      case 'river': col = par ? 0x3fa0a8 : 0x3b98a0; break;
      case 'bank': col = par ? 0xd8b884 : 0xd0b07c; break;
      case 'cannabis': col = (gz % 4 === 1) ? (par ? 0x3f9a2e : 0x3a922b) : (par ? 0x57a838 : 0x52a033); break;
      case 'olive': col = par ? 0x8a9a52 : 0x849452; break;
      default: col = par ? 0x7aaa46 : 0x74a442; break;
    }
    paint[k] = col;
  }

  // ---- Feiner Boden: vier Viertel je Kachel, krumme Kanten, Büschel, Hügel-Flächen, Wasser-Tiefe
  const sub = new Uint32Array(N * 4);
  const rrC = new Float32Array(17 * 17), szC = new Float32Array(17);
  for (let a = 0; a <= CHUNK; a++) szC[a] = seaZ(s, ox + a);
  for (let b = 0; b <= CHUNK; b++) for (let a = 0; a <= CHUNK; a++) rrC[b * 17 + a] = riverR(s, ox + a, oz + b);
  const rrAt = (u, v) => {
    const a = Math.min(15, Math.floor(u)), b = Math.min(15, Math.floor(v)), fu = u - a, fv = v - b;
    return (rrC[b * 17 + a] * (1 - fu) + rrC[b * 17 + a + 1] * fu) * (1 - fv) + (rrC[(b + 1) * 17 + a] * (1 - fu) + rrC[(b + 1) * 17 + a + 1] * fu) * fv;
  };
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], q = c.q;
    for (let n = 0; n < 4; n++) {
      const u = i + 0.25 + (n & 1) * 0.5, v = j + 0.25 + (n >> 1) * 0.5, sx = ox + u, sz2 = oz + v;
      const jit = (hash(s ^ 0x5b, Math.floor(sx * 2), Math.floor(sz2 * 2)) & 255) / 255;
      const clump = fbm(s ^ 0x5c1, sx / 5, sz2 / 5, 2);
      let col = 0;
      const dM = Math.min(Math.abs(sx - q.cNS), Math.abs(sz2 - q.cEW)), dS = Math.min(Math.abs(sx - q.csNS), Math.abs(sz2 - q.csEW));
      const seaLine = szC[Math.min(15, Math.floor(u))] * (1 - (u - Math.floor(u))) + szC[Math.min(16, Math.floor(u) + 1)] * (u - Math.floor(u));
      if (c.kind === 'sea' || c.kind === 'shallow') {
        const dd = clamp01((sz2 - seaLine) / 10);                                                 // Tiefe
        col = lerpHex(0x46c2cc, 0x16688f, dd);
      } else if (c.kind === 'beach') {
        col = lerpHex(0xe8d4a2, 0xd8c08c, clump);
      } else {
        const land = c.kind === 'road' || c.kind === 'track' || c.kind === 'bridge' || c.kind === 'ford' || c.kind === 'river' || c.kind === 'bank'
          || c.kind === 'cannabis' || c.kind === 'olive' || c.kind === 'village' || c.kind === 'farm' || c.kind === 'warehouse' || c.kind === 'open';
        if (dM < HW && (c.kind === 'road' || c.kind === 'bridge')) col = lerpHex(0xb0683c, 0x9a5630, clump);               // rote Piste
        else if (dS < SW && c.kind === 'track') col = lerpHex(0x8a5a34, 0x714628, clump);                                  // Matschpiste
        else {
          const rr = rrAt(u, v);
          if (rr < 1) col = lerpHex(0x2f7f94, 0x3fb0b8, clamp01(rr * rr));                                                 // Flusswasser türkis
          else if (rr < 1.35) col = lerpHex(0xcaa870, 0xd8bc88, clamp01((rr - 1) / 0.35));                                 // nasser Ufersand
          else if (land) {
            const dry = dryAt(s, sx, sz2), big = bigGreen(s, sx, sz2);
            if (c.kind === 'cannabis') {
              const furrow = Math.sin((sz2) * 1.6) > 0.1;                                                                  // Bewässerungsfurchen
              col = lerpHex(0x3f982c, 0x5fb23e, clamp01((clump - 0.3) * 2));
              col = furrow ? lerpHex(col, 0x356f24, 0.4) : lerpHex(col, 0x74c24e, 0.25);
            } else if (c.kind === 'olive') {
              col = lerpHex(0x8a5a38, 0x9a9a4e, clamp01((clump - 0.2) * 1.8));                                             // rote Erde + Grasnarbe
              col = lerpHex(col, 0x7a8a46, 0.3);
            } else {
              col = lerpHex(0x6aa83a, 0xa6c85a, clamp01((clump - 0.3) * 2.2));                                             // offenes Grün
              col = big < 0.5 ? lerpHex(col, 0x4f8a32, (0.5 - big) * 1.3) : lerpHex(col, 0xb6c868, (big - 0.5) * 1.1);     // Hügel-Flächen
              col = lerpHex(col, 0xc2a85c, clamp01((dry - 0.5) * 3) * 0.7);                                                // trockene Stellen
              if (dry > 0.76) col = lerpHex(col, 0xb06a40, Math.min(0.5, (dry - 0.76) * 8));                               // rote Erde schaut durch
            }
            if (rr < 1.8) col = lerpHex(col, 0x5f9a3a, clamp01((1.8 - rr) / 0.45) * 0.5);                                  // sattes Grün am Wasser
            const near = Math.min(dM - HW, dS - SW);
            if (near > 0 && near < 0.9) col = lerpHex(col, 0xb07a4a, clamp01((0.9 - near) / 0.9) * 0.5);                   // Staubrand an Pisten
          } else col = lerpHex(paint[k], dim(paint[k], 0.9), clump);
        }
      }
      sub[k * 4 + n] = dim(col, 0.93 + jit * 0.14) || 0x010101;
    }
  }

  // ---- Gebäude und Hindernisse der Anlagen
  for (const F of feats) {
    for (const b of F.builds) {
      if (!touches(b.r)) continue;
      const r = b.r, x0 = r.x0 * TILE, z0 = r.z0 * TILE, w = (r.x1 - r.x0) * TILE, d = (r.z1 - r.z0) * TILE;
      if (b.solid === 'posts') {
        for (const px of [r.x0 + 0.15, (r.x0 + r.x1) / 2, r.x1 - 0.15]) for (const pz of [r.z0 + 0.15, r.z1 - 0.15]) solidT(R(px - 0.06, pz - 0.06, px + 0.06, pz + 0.06), 'post');
      } else {
        solidT(R(r.x0 + 0.1, r.z0 + 0.1, r.x1 - 0.1, r.z1 - 0.1), 'building');
        for (let a = Math.max(r.x0, ox); a < Math.min(r.x1, ox + CHUNK); a++) for (let c2 = Math.max(r.z0, oz); c2 < Math.min(r.z1, oz + CHUNK); c2++) tiles[at(a - ox, c2 - oz)] = T.LOT;
      }
      const clip = { x0: Math.max(x0, X0), z0: Math.max(z0, Z0), x1: Math.min(x0 + w, X1), z1: Math.min(z0 + d, Z1) };
      if (own(x0 + w / 2, z0 + d / 2))
        buildings.push({ style: b.style, x0, z0, w, d, h: b.h, color: b.color, clip, front: 's', roof: b.roof ?? 0, side: 0, seed: b.seed ?? 0, floors: 1 });
    }
    for (const o of F.obst) {
      solidT(o.solid, o.kind);
      if (own(o.x * TILE, o.z * TILE)) trees.push({ x: o.x * TILE, z: o.z * TILE, kind: o.kind, size: o.size, rot: o.rot });
    }
    for (const p of F.props) if (own(p.x * TILE, p.z * TILE)) addProp(p.kind, p.x * TILE, p.z * TILE, p.yaw, p.tint);
  }

  // ---- Kleiner Fischerhafen (einmalig nahe dem Ursprung an der Küste)
  const QUAY = R(HARB_X - HARB_W, COAST - 30, HARB_X + HARB_W, COAST - 26);       // Kai-Streifen (Süden des Beckens)
  const MOLE = R(HARB_X + HARB_W - 3, COAST - 26, HARB_X + HARB_W, COAST - 4);    // Steinmole (Ostseite, nach Norden)
  for (const [rr2, kind] of [[QUAY, 'quay'], [MOLE, 'mole']]) {
    if (!touches(rr2)) continue;
    for (let gx = Math.max(ox, rr2.x0); gx < Math.min(ox + CHUNK, rr2.x1); gx++)
      for (let gz = Math.max(oz, rr2.z0); gz < Math.min(oz + CHUNK, rr2.z1); gz++) {
        const k = at(gx - ox, gz - oz); tiles[k] = T.PLAZA; info[k] = { ...info[k], kind: 'quay', q: info[k].q };
        const par = (gx + gz) & 1, pc = par ? 0xb3a88e : 0xaca086; paint[k] = pc;
        for (let n = 0; n < 4; n++) sub[k * 4 + n] = dim(pc, 0.95 + ((n * 61) % 10) / 100);
      }
    if (kind === 'mole') solidT(R(MOLE.x0 + 0.1, MOLE.z0, MOLE.x1 - 0.1, MOLE.z1), 'wall');
  }
  // Hafengebäude + Kram auf dem Kai
  const hb = R(HARB_X - 10, COAST - 30, HARB_X - 6, COAST - 27);
  if (touches(hb)) { solidT(R(hb.x0 + 0.1, hb.z0 + 0.1, hb.x1 - 0.1, hb.z1 - 0.1), 'building');
    if (own((hb.x0 + 0.5) * TILE, (hb.z0 + 0.5) * TILE)) buildings.push({ style: 'adobe', x0: hb.x0 * TILE, z0: hb.z0 * TILE, w: 4 * TILE, d: 3 * TILE, h: 3.4, color: 0xdfe7ea, clip: clipRect(hb, X0, Z0, X1, Z1), front: 's', roof: 0.2, side: 0, seed: 0.3, floors: 1 }); }
  // Blaue Fischerboote im Becken
  for (const [bxh, bzh, ro] of [[HARB_X - 8, COAST - 18, 1], [HARB_X - 2, COAST - 20, 1], [HARB_X + 5, COAST - 16, 1], [HARB_X + 10, COAST - 12, 0]]) {
    const x = bxh * TILE, z = bzh * TILE;
    if (!touches(R(bxh - 1, bzh - 1, bxh + 1, bzh + 1))) continue;
    addSolid(x - (ro ? 1.2 : 3), x + (ro ? 1.2 : 3), z - (ro ? 3 : 1.2), z + (ro ? 3 : 1.2), 'boat');
    if (own(x, z)) trees.push({ x, z, kind: 'fishboat', size: 0.95, rot: ro });
  }
  // Felsen an der Küste (links/rechts vom Hafen)
  for (let t = 0; t < 10; t++) {
    const gx = ox + Math.floor(rand() * CHUNK), gz = oz + Math.floor(rand() * CHUNK), c = info[at(gx - ox, gz - oz)];
    if (!c || c.kind !== 'beach' || solidAt[at(gx - ox, gz - oz)] >= 0 || Math.abs(gx + 0.5 - HARB_X) < HARB_W) continue;
    if (rand() < 0.4) { const x = (gx + 0.5) * TILE, z = (gz + 0.5) * TILE; addSolid(x - 1, x + 1, z - 1, z + 1, 'rock'); trees.push({ x, z, kind: 'boulder', size: 0.7 + rand() * 0.6, rot: rand() }); }
  }

  // ---- Tankstelle: selten an einer Hauptpiste in ruhigem Block
  const stations = [];
  if (stationAllowed(s ^ 0x99, cx, cz, 0.05)) {
    const st = placeStation({ ox, oz, rand: mulberry32(hash(s ^ 0x5a8, cx, cz)), solids, solidAt, buildings, id: `${cx},${cz}`,
      ok: (i, j) => { const c = info[at(i, j)]; return i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && (c.kind === 'open' || c.kind === 'olive') && c.q.dMain < HW + 6 && c.q.dMain > HW + 1 && solidAt[at(i, j)] < 0 && tiles[at(i, j)] !== T.LOT && !isClear(ox + i + 0.5, oz + j + 0.5); },
      road: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && info[at(i, j)].kind === 'road',
      mark: (i, j) => { info[at(i, j)] = { ...info[at(i, j)], kind: 'station' }; paint[at(i, j)] = 0x8a8a86; tiles[at(i, j)] = T.PLAZA; } });
    if (st) stations.push(st);
  }

  // ---- Bepflanzung, Deko, Münzen
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], gx = ox + i, gz = oz + j, x = (gx + 0.5) * TILE, z = (gz + 0.5) * TILE;
    if (solidAt[k] >= 0 || tiles[k] === T.LOT) continue;
    const q = c.q, nearRoad = q.dMain < HW + 2.5 || q.dSec < SW + 2.5, clear = isClear(gx + 0.5, gz + 0.5);
    switch (c.kind) {
      case 'road': if (rand() < 0.014) coin(x, z); if (rand() < 0.01) decor.push({ kind: 'puddle', x: x + (rand() - 0.5) * 1.5, z: z + (rand() - 0.5) * 1.5, c: rand() }); break;
      case 'bridge': { decor.push({ kind: 'deck', x, z, c: c.ew ? 1 : 0 }); deck[k] = 1;
        const d = c.ew ? (gz + 0.5 - q.cEW) : (gx + 0.5 - q.cNS); if (Math.abs(d) > HW - 1) decor.push({ kind: 'brail', x, z, c: (c.ew ? 2 : 0) + (d > 0 ? 1 : 0) });
        if (rand() < 0.03) coin(x, z); break; }
      case 'track': if (rand() < 0.012) coin(x, z); if (rand() < 0.06) decor.push({ kind: 'puddle', x: x + (rand() - 0.5), z: z + (rand() - 0.5), c: rand() }); break;
      case 'ford': if (rand() < 0.3) decor.push({ kind: 'pebbles', x, z, c: rand() }); if (rand() < 0.04) coin(x, z); break;
      case 'quay': if (gz === COAST - 27 && gx % 3 === 0) addProp('bollard', x, z + TILE * 0.3); else if (rand() < 0.04) addProp(rand() < 0.5 ? 'crate' : 'barrel', x, z, rand() * 6); else if (rand() < 0.02) coin(x, z); break;
      case 'beach': if (rand() < 0.12) decor.push({ kind: 'foam', x, z: (seaZ(s, gx + 0.5) - 3.2) * TILE, c: rand() }); else if (rand() < 0.04) decor.push({ kind: 'shells', x, z, c: rand() }); break;
      case 'shallow': case 'sea': if (c.kind === 'shallow' && rand() < 0.015) decor.push({ kind: 'foam', x, z, c: rand() }); break;
      case 'river': if (c.rr > 0.75 && rand() < 0.3) decor.push({ kind: 'riverfoam', x, z, c: rand() * 0.8 }); else if (rand() < 0.01) decor.push({ kind: 'snag', x, z, c: rand() }); break;
      case 'bank': if (rand() < 0.28) decor.push({ kind: 'reeds', x: x + (rand() - 0.5) * 2, z: z + (rand() - 0.5) * 2, c: rand() }); else if (rand() < 0.015) decor.push({ kind: 'heron', x, z, c: 0 }); break;
      case 'cannabis': {
        if (clear) { if (rand() < 0.01) coin(x, z); break; }
        // klare Reihen (jede zweite Zeile bepflanzt), 4-m-Fahrgasse dazwischen; alles durchfahrbar
        if (!nearRoad && gz % 2 === 0) trees.push({ x, z, kind: 'cannabis', size: 0.85 + rand() * 0.4, rot: rand() });
        else if (rand() < 0.02) coin(x, z);
        break;
      }
      case 'olive': {
        if (clear) break;
        if (!nearRoad && gx % 5 === 2 && ((gz % 4) + 4) % 4 === 1) { addSolid(x - 0.7, x + 0.7, z - 0.7, z + 0.7, 'tree'); trees.push({ x, z, kind: 'olive', size: 0.85 + rand() * 0.3, rot: rand() }); }
        else if (rand() < 0.02) decor.push({ kind: 'grasstuft', x: x + (rand() - 0.5) * 2, z: z + (rand() - 0.5) * 2, c: rand() });
        else if (rand() < 0.01) coin(x, z);
        break;
      }
      default: {   // open / village / farm / warehouse Umland: offene Hügel-Büsche
        if (clear || nearRoad) { if (rand() < 0.006) coin(x, z); break; }
        const r = rand(), dry = c.dry || 0;
        if (r < 0.014) { addSolid(x - 0.7, x + 0.7, z - 0.7, z + 0.7, 'rock'); trees.push({ x, z, kind: rand() < 0.5 ? 'boulder' : 'rock', size: 0.6 + rand() * 0.6, rot: rand() }); }
        else if (r < 0.03) { addSolid(x - 0.4, x + 0.4, z - 0.4, z + 0.4, 'tree'); trees.push({ x, z, kind: dry > 0.6 ? 'juniper' : 'stonepine', size: 0.8 + rand() * 0.3, rot: rand() }); }
        else if (r < 0.05) { addSolid(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 'tree'); trees.push({ x, z, kind: 'olive', size: 0.75 + rand() * 0.3, rot: rand() }); }
        else if (r < 0.1) addProp('agave', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, rand() * 6);
        else if (r < 0.14) addProp('dryshrub', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, rand() * 6);
        else if (r < 0.34) decor.push({ kind: 'wildflowers', x: x + (rand() - 0.5) * 3, z: z + (rand() - 0.5) * 3, c: rand() });
        else if (r < 0.5) decor.push({ kind: 'grasstuft', x: x + (rand() - 0.5) * 3, z: z + (rand() - 0.5) * 3, c: rand() });
        if (rand() < 0.004) coin(x, z);
        break;
      }
    }
  }

  // Mittellinien der Hauptpisten (Reifenspuren)
  const vLines = [], hLines = [];
  for (let n = Math.floor(ox / XS) - 1; n <= Math.floor((ox + CHUNK) / XS) + 1; n++) {
    const cs = Array.from({ length: CHUNK }, (_, j) => xMain(s, n, oz + j + 0.5));
    if (cs.some(c => c > ox - 3 && c < ox + CHUNK + 3)) vLines.push([n, cs]);
  }
  for (let kk = Math.floor(oz / ZS) - 1; kk <= Math.floor((oz + CHUNK) / ZS) + 1; kk++) {
    const cs = Array.from({ length: CHUNK }, (_, i) => zMain(s, kk, ox + i + 0.5));
    if (cs.some(c => c > oz - 3 && c < oz + CHUNK + 3)) hLines.push([kk, cs]);
  }

  return { cx, cz, biome: BIOME.HARBOR, boosts: [], stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, paint, sub, animWater: true, deck, vLines, hLines };
}

function clipRect(r, X0, Z0, X1, Z1) {
  return { x0: Math.max(r.x0 * TILE, X0), z0: Math.max(r.z0 * TILE, Z0), x1: Math.min(r.x1 * TILE, X1), z1: Math.min(r.z1 * TILE, Z1) };
}
