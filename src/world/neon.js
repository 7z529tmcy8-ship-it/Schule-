import { hash, mulberry32 } from '../core/rng.js';
import { fbm } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { placeStation, stationAllowed } from './stations.js';

// "Neon-Nacht": riesige Großstadt bei Nacht (eigener Grundriss, kein Nachbau). Angelehnt an das nächtliche Tokio:
// enge Leuchtgassen, hohe Hochhäuser mit beleuchteten Fenstern, Hafen, Hochstraße, Park. Endlos in alle Richtungen.
// Straßennetz: Linien alle SP Kacheln; jede 3. ist eine breite Avenue (4 Spuren), sonst normale Straße (2 Spuren).
// Viertel je Block über Rauschen: Downtown (Türme) · Neon-Gasse (Leuchtschilder) · Hafen (Wasser, Kräne) · Park · Vorstadt.
// Leuchtebene (glow): Fenster, Schilder, Laternen, Ampeln und nasse Spiegelungen glühen auch im Dunkeln.

const SP = 16;
const isAve = m => ((m % 3) + 3) % 3 === 0;
const jit = (seed, m, salt) => (mulberry32(hash(seed ^ salt, m, 7))() - 0.5) * 5;
const lineNS = (seed, m, gz) => m * SP + (isAve(m) ? Math.sin(gz / 120 + m * 1.3) * 4 : jit(seed, m, 0x15));
const lineEW = (seed, m, gx) => m * SP + (isAve(m) ? Math.sin(gx / 130 + m * 1.9) * 4 : jit(seed, m, 0x2a));
// Nächste Avenue-Avenue-Kreuzung (Scramble) zu (px, pz)
function aveCross(seed, px, pz) {
  const a = Math.round(px / (SP * 3)), b = Math.round(pz / (SP * 3));
  let cxp = a * SP * 3, czp = b * SP * 3;
  for (let k = 0; k < 3; k++) { cxp = lineNS(seed, a * 3, czp); czp = lineEW(seed, b * 3, cxp); }
  return { x: cxp, z: czp, d: Math.hypot(px - cxp, pz - czp) };
}
const isExNS = m => ((m % 6) + 6) % 6 === 0;                        // jede 2. Avenue (NS) trägt die Hochstraße
// Wahrzeichen-Block (roter Gitterturm): höchstens einer je 12×12-Block-Region
function landmarkBlock(seed, bx, bz) {
  const R = 12, ra = Math.floor(bx / R), rb = Math.floor(bz / R), h = mulberry32(hash(seed ^ 0x70e7, ra, rb));
  return bx === ra * R + Math.floor(h() * R) && bz === rb * R + Math.floor(h() * R);
}

// Viertel eines Blocks (bx, bz = Blockindex)
function district(seed, bx, bz) {
  const h = fbm(seed ^ 0x4ba7, bx / 5, bz / 5, 2);               // Hafen: zusammenhängende Zone
  if (h > 0.66) return 'harbor';
  const p = mulberry32(hash(seed ^ 0x9a1c, bx, bz))();
  if (p < 0.07) return 'park';
  const d = fbm(seed ^ 0x7c3d, bx / 3.5, bz / 3.5, 2);
  if (d > 0.6) return 'downtown';
  if (d > 0.4) return 'neon';
  return 'suburb';
}

export function neonStart(seed) {
  const gz = 6, gx = lineNS(seed, 0, gz) + 1.4;                   // rechte Spur der Avenue 0, Blick nach Norden
  return { x: gx * TILE, z: gz * TILE, yaw: 0 };
}

// Was liegt auf der Kachel (ohne Häuser)? → { type, road?, ave?, lane?, ns?, block?, water? }
function classify(seed, gx, gz) {
  const px = gx + 0.5, pz = gz + 0.5;
  let best = { d: 99 };
  const m0 = Math.round(px / SP);
  for (let m = m0 - 1; m <= m0 + 1; m++) { const d = Math.abs(px - lineNS(seed, m, pz)); if (d < best.d) best = { d, ave: isAve(m), ns: true, m }; }
  const n0 = Math.round(pz / SP);
  for (let m = n0 - 1; m <= n0 + 1; m++) { const d = Math.abs(pz - lineEW(seed, m, px)); if (d < best.d) best = { d, ave: isAve(m), ns: false, m }; }
  if (best.ave) {
    if (best.d < 0.5) return { type: T.WALK, road: 'ave', mid: true, ns: best.ns };
    if (best.d < 2.6) return { type: T.ROAD, road: 'ave', lane: best.d, ns: best.ns };
    if (best.d < 3.5) return { type: T.WALK, road: 'ave', side: true, ns: best.ns };
  } else {
    if (best.d < 1.05) return { type: T.ROAD, road: 'street', lane: best.d, ns: best.ns };
    if (best.d < 1.9) return { type: T.WALK, road: 'street', side: true, ns: best.ns };
  }
  const bx = Math.floor(px / SP), bz = Math.floor(pz / SP), dist = district(seed, bx, bz);
  if (dist === 'harbor') {
    // Hafenbecken mit Kai am Rand (die äußeren 2 Kacheln des Blocks sind Kaimauer/Promenade)
    const lx = ((px % SP) + SP) % SP, lz = ((pz % SP) + SP) % SP;
    const edge = Math.min(lx, SP - lx, lz, SP - lz);
    if (edge > 2.5) return { type: T.WATER, block: true, dist, water: true };
    return { type: T.PLAZA, block: true, dist, quay: true };
  }
  // Gasse im Block (Neon-Gasse öfter): verbindet die Straßen
  const h = mulberry32(hash(seed ^ 0x6a11, bx, bz)), kind = h(), off = 5 + Math.floor(h() * 6);
  const alleyChance = dist === 'neon' ? 0.6 : 0.3;
  if (kind < alleyChance && Math.floor(px) === bx * SP + off) return { type: T.PLAZA, road: 'alley', ns: true, dist };
  if (kind > 1 - alleyChance && Math.floor(pz) === bz * SP + off) return { type: T.PLAZA, road: 'alley', ns: false, dist };
  return { type: T.GRASS, block: true, dist };
}

const WIN = { warm: [0xffd27a, 0xffe0a0, 0xf2c060], cool: [0xbcd0ff, 0xd8e4ff, 0x9fb8e8] };
const NEON = [0xff3d8b, 0x2fd3e0, 0xffd21f, 0x8bff3a, 0xff7a1a, 0xb36bff, 0xff2a4a, 0x3affd0, 0xffffff];

export function generateNeonChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK, M = 4, E = CHUNK + 2 * M, ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(seed ^ 0x3e07, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const ext = new Array(E * E);
  for (let j = 0; j < E; j++) for (let i = 0; i < E; i++) ext[j * E + i] = classify(seed, ox + i - M, oz + j - M);
  const cls = (i, j) => ext[(j + M) * E + (i + M)];
  const roadish = c => c && (!c.block || c.water || c.quay) && c.type !== T.GRASS;
  const near = (i, j) => {
    for (let r = 1; r <= M; r++) for (const [di, dj, f] of [[0, -r, 's'], [0, r, 'n'], [-r, 0, 'w'], [r, 0, 'e']])
      if (roadish(cls(i + di, j + dj))) return [r, f];
    return [M + 1, null];
  };

  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N).fill(BIOME.NIGHT), tileBiome2 = new Uint8Array(N).fill(BIOME.NIGHT);
  const tileMix = new Float32Array(N), solidAt = new Int16Array(N).fill(-1), paint = new Uint32Array(N);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [], boosts = [], glow = [];
  const zone = new Array(N), info = new Array(N);
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const c = cls(i, j), k = at(i, j); info[k] = c;
    if (!c.block) { tiles[k] = c.type; zone[k] = c.road; continue; }
    if (c.water) { tiles[k] = T.WATER; zone[k] = 'water'; continue; }
    if (c.quay) { tiles[k] = T.PLAZA; zone[k] = 'quay'; continue; }
    const [d, f] = near(i, j);
    zone[k] = d <= 3 ? 'front' : 'court';
    tiles[k] = T.PLAZA; c.dist2 = d; c.face = f;
  }
  const st = neonStart(seed);
  const isStart = (i, j) => Math.hypot((ox + i + 0.5) * TILE - st.x, (oz + j + 0.5) * TILE - st.z) < 20;
  const inC = (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK;
  const addSolid = (minX, maxX, minZ, maxZ, kind) => { solids.push({ minX, maxX, minZ, maxZ, kind }); return solids.length - 1; };
  const addProp = (kind, x, z, yaw = 0, tint) => props.push({ kind, x, z, yaw, ...(tint != null ? { tint } : {}), id: `${cx},${cz},p${props.length}` });
  const coin = (x, z) => coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
  const gbox = (x, y, z, w, h, d, c) => glow.push({ b: [x, y, z, w, h, d], c });
  const gquad = (x0, z0, x1, z1, y, c) => glow.push({ q: [x0, z0, x1, z1, y], c });
  const free = (i, j) => inC(i, j) && zone[at(i, j)] === 'front' && solidAt[at(i, j)] < 0 && !isStart(i, j);

  // Tankstelle (selten)
  const stations = [];
  const srand = mulberry32(hash(seed ^ 0x7a5c, cx, cz)); srand();
  if (stationAllowed(seed, cx, cz, 0.12)) {
    const s = placeStation({ ox, oz, rand: srand, solids, solidAt, buildings, id: `${cx},${cz}`, ok: free,
      road: (i, j) => inC(i, j) && (tiles[at(i, j)] === T.ROAD || tiles[at(i, j)] === T.WALK),
      mark: (i, j) => { tiles[at(i, j)] = T.PLAZA; zone[at(i, j)] = 'station'; paint[at(i, j)] = 0x3a3c42; } });
    if (s) { stations.push(s); const sx = (s.x0 + s.x1) / 2, sz = (s.z0 + s.z1) / 2; gbox(sx, 5.0, sz, 9, 0.4, 7, 0xeaf6ff); }   // helles Vordach-Licht
  }

  // Gebäude: Blöcke füllen. Höhe und Stil je Viertel.
  const windowsFor = (b, dist) => {
    const FLOOR = dist === 'neon' ? 2.8 : 3.0, cx2 = b.x0 + b.w / 2, cz2 = b.z0 + b.d / 2, w = b.w - 0.4, d = b.d - 0.4;
    const sides = { s: [0, -1, w], n: [0, 1, w], w: [-1, 0, d], e: [1, 0, d] };
    const warm = rand() < 0.6;
    for (const sKey of ['s', 'n', 'w', 'e']) {
      if (b.hide?.includes(sKey)) continue;                        // Wand am Nachbarhaus
      const [nx, nz, L] = sides[sKey], H = b.floors * FLOOR;
      // Riesen-Videotafeln (Shibuya): große leuchtende Bildschirmflächen auf der Schauseite
      const bill = (b.bill && sKey === b.front) || (dist === 'downtown' && sKey === b.front && rand() < 0.4);
      if (bill) {
        const n = 2 + Math.floor(rand() * 3);
        for (let k = 0; k < n; k++) {
          const sc = NEON[Math.floor(rand() * NEON.length)], bh = 1.8 + rand() * 2.6, y = 2.5 + rand() * Math.max(1, H - bh - 3), bw = Math.min(L - 0.6, 2.2 + rand() * 2.5);
          if (nz) gbox(cx2 + (rand() - 0.5) * (L - bw), y, cz2 + nz * (d / 2 + 0.12), bw, bh, 0.15, sc);
          else gbox(cx2 + nx * (w / 2 + 0.12), y, cz2 + (rand() - 0.5) * (L - bw), 0.15, bh, bw, sc);
        }
        continue;                                                  // Schauseite ist Werbewand statt Fensterraster
      }
      const axes = Math.max(1, Math.round(L / 1.8));
      for (let a = 0; a < axes; a++) {
        const pa = -L / 2 + (a + 0.5) * L / axes;
        for (let fl = 0; fl < b.floors; fl++) {
          if (mulberry32(hash(b.gseed ^ 0x1111, a * 97 + fl, sKey.charCodeAt(0)))() < 0.45) continue;   // dunkles Fenster
          const y = 1.6 + fl * FLOOR, pal = (warm ? WIN.warm : WIN.cool);
          const col = pal[(a + fl) % pal.length];
          if (nz) gbox(cx2 + pa, y, cz2 + nz * (d / 2 + 0.06), 0.95, 1.2, 0.05, col);
          else gbox(cx2 + nx * (w / 2 + 0.06), y, cz2 + pa, 0.05, 1.2, 0.95, col);
        }
      }
    }
    // Dach-Neon + Spiegelung auf die Straße
    if (b.front && (dist === 'downtown' || dist === 'neon' || rand() < 0.4)) {
      const nc = NEON[Math.floor(rand() * NEON.length)], top = b.floors * FLOOR + 0.8;
      const s = b.front, [nx, nz, L] = sides[s];
      if (nz) { gbox(cx2, top, cz2 + nz * (d / 2 + 0.1), Math.min(L, 5.5), 2.0, 0.2, nc); gquad(cx2 - 2.5, cz2 + nz * (d / 2 + 1), cx2 + 2.5, cz2 + nz * (d / 2 + 5), 0.02, nc); }
      else { gbox(cx2 + nx * (w / 2 + 0.1), top, cz2, 0.2, 2.0, Math.min(L, 5.5), nc); gquad(cx2 + nx * (w / 2 + 1), cz2 - 2.5, cx2 + nx * (w / 2 + 5), cz2 + 2.5, 0.02, nc); }
    }
    // Neon-Gasse: senkrechte Leuchtschilder an der Fassade
    if (dist === 'neon') for (const sKey of ['s', 'n', 'w', 'e']) {
      if (b.hide?.includes(sKey) || rand() < 0.4) continue;
      const [nx, nz, L] = sides[sKey], nc = NEON[Math.floor(rand() * NEON.length)], pa = (rand() - 0.5) * (L - 1.5), y = 2.5 + rand() * (b.floors * FLOOR - 4);
      if (nz) gbox(cx2 + pa, y, cz2 + nz * (d / 2 + 0.12), 0.7, 2.6, 0.12, nc);
      else gbox(cx2 + nx * (w / 2 + 0.12), y, cz2 + pa, 0.12, 2.6, 0.7, nc);
    }
  };

  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    if (!free(i, j)) continue;
    const dist = cls(i, j).dist;
    let w = 2 + (rand() < 0.5 ? 1 : 0), d = 2 + (rand() < 0.45 ? 1 : 0);
    if (dist === 'downtown') { w = 2 + (rand() < 0.6 ? 1 : 0); d = 2 + (rand() < 0.6 ? 1 : 0); }
    const fits = (ww, dd) => { for (let a = 0; a < ww; a++) for (let c = 0; c < dd; c++) if (!free(i + a, j + c)) return false; return true; };
    while ((w > 1 || d > 1) && !fits(w, d)) { if (w >= d && w > 1) w--; else d--; }
    if (!fits(w, d) || (w === 1 && d === 1 && rand() < 0.4)) continue;
    let f = 's', best = 9;
    for (let a = 0; a < w; a++) for (let c = 0; c < d; c++) { const cc = cls(i + a, j + c); if (cc.dist2 < best) { best = cc.dist2; f = cc.face; } }
    const style = dist === 'downtown' ? 'hochhaus' : dist === 'neon' ? 'shophouse' : 'block';
    const floors = dist === 'downtown' ? 8 + Math.floor(rand() * 14) : dist === 'neon' ? 3 + Math.floor(rand() * 3) : 2 + Math.floor(rand() * 2);
    const base = dist === 'suburb' ? [0x45495a, 0x4a4f62, 0x40455a] : [0x3a4052, 0x3f4560, 0x463c56, 0x384056];
    const bc = aveCross(seed, ox + i + w / 2, oz + j + d / 2);
    const bd = { x0: (ox + i) * TILE, z0: (oz + j) * TILE, w: w * TILE, d: d * TILE, style, floors,
      color: base[Math.floor(rand() * base.length)], front: f, roof: rand(), side: Math.floor(rand() * 4), seed: rand(),
      gseed: (hash(seed ^ 0xabc, ox + i, oz + j) >>> 0), bill: dist === 'downtown' && bc.d < 9 };
    const id = addSolid(bd.x0 + 0.1, bd.x0 + bd.w - 0.1, bd.z0 + 0.1, bd.z0 + bd.d - 0.1, 'building');
    buildings.push(bd);
    for (let a = 0; a < w; a++) for (let c = 0; c < d; c++) { tiles[at(i + a, j + c)] = T.LOT; solidAt[at(i + a, j + c)] = id; }
  }
  // Wände am Nachbarhaus ausblenden (spart Fenster und Dreiecke)
  for (const b of buildings) {
    if (!['hochhaus', 'block', 'shophouse'].includes(b.style)) continue;
    const i0 = Math.round(b.x0 / TILE) - ox, j0 = Math.round(b.z0 / TILE) - oz, w = b.w / TILE, d = b.d / TILE;
    const cov = cells => cells.every(([a, c]) => inC(a, c) && tiles[at(a, c)] === T.LOT);
    const colC = a => Array.from({ length: d }, (_, c) => [a, j0 + c]), rowC = c => Array.from({ length: w }, (_, a) => [i0 + a, c]);
    b.hide = (cov(rowC(j0 - 1)) ? 's' : '') + (cov(rowC(j0 + d)) ? 'n' : '') + (cov(colC(i0 - 1)) ? 'w' : '') + (cov(colC(i0 + w)) ? 'e' : '');
    windowsFor(b, b.style === 'hochhaus' ? 'downtown' : b.style === 'shophouse' ? 'neon' : 'suburb');
  }

  // Hafen: Kräne, Container, Kaimauer-Licht, Spiegelungen auf dem Wasser
  const PARKED = [0x2a2f38, 0x8a1c1c, 0xd8d8d2, 0x3a4a5a, 0x1d1d1f, 0x5a5f66, 0xc9a227];
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], gx = ox + i, gz = oz + j, x = (gx + 0.5) * TILE, z = (gz + 0.5) * TILE;
    if (isStart(i, j)) continue;
    if (zone[k] === 'water') {
      if ((gx * 7 + gz * 13) % 11 === 0) { const nc = NEON[(((gx + gz) % NEON.length) + NEON.length) % NEON.length]; gquad(x - 1.4, z - 0.4, x + 1.4, z + 0.4, 0.05, nc); }   // gespiegeltes Licht
      if (rand() < 0.004) { addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 'post'); trees.push({ x, z, kind: 'edgelight', size: 1, rot: 0 }); gbox(x, 0.8, z, 0.4, 0.3, 0.4, 0xff7a3a); }   // Boje
      continue;
    }
    if (zone[k] === 'quay' && solidAt[k] < 0) {
      const r = rand();
      if (r < 0.03) { addSolid(x - 3, x + 3, z - 1.3, z + 1.3, 'container'); trees.push({ x, z, kind: 'container', size: 1, rot: rand() }); }
      else if (r < 0.045) { addSolid(x - 1.2, x + 1.2, z - 0.8, z + 0.8, 'crane'); trees.push({ x, z, kind: 'crane', size: 1, rot: 0 }); gbox(x, 11.2, z, 0.3, 0.3, 0.3, 0xffd21f); }
      else if (r < 0.07) addProp('crate', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, rand() * 6);
      else if (gx % 6 === 0 && gz % 6 === 0) { addProp('lamp', x, z); gbox(x, 6.2, z, 0.5, 0.4, 0.5, 0xeaf0ff); gquad(x - 1, z - 1, x + 1, z + 1, 0.02, 0x4a5a6a); }
      if (rand() < 0.02) coin(x, z);
      continue;
    }
  }

  // Straßenleben: Laternen, Ampeln, geparkte Autos, Fahrbahnmarkierung, Gassen-Neon, Park
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], gx = ox + i, gz = oz + j, x = (gx + 0.5) * TILE, z = (gz + 0.5) * TILE;
    if (isStart(i, j) || solidAt[k] >= 0) continue;
    if (c.side) {                                                       // Gehweg
      const along = c.ns ? gz : gx, yaw = c.ns ? 0 : Math.PI / 2;
      if (along % 5 === 0) { addProp('lamp', x, z, yaw); gbox(x, 6.2, z, 0.5, 0.4, 0.5, 0xfff0c8); gquad(x - 0.9, z - 0.9, x + 0.9, z + 0.9, 0.02, 0x5a4a2a); }
      else if (rand() < 0.14) addProp('parked', x, z, yaw, PARKED[Math.floor(rand() * PARKED.length)]);
      else if (rand() < 0.05) addProp('trash', x, z);
      else if (rand() < 0.04) { addProp('lamp', x, z, yaw); }
      continue;
    }
    if (c.mid && (c.ns ? gz : gx) % 5 === 0) { addProp('lamp', x, z, 0); gbox(x, 6.0, z, 0.5, 0.3, 0.5, 0xfff0c8); continue; }
    if (c.road === 'alley') {
      if (c.dist === 'neon') {
        if ((gx + gz) % 2 === 0) { const nc = NEON[Math.floor(rand() * NEON.length)]; gbox(x + (rand() < 0.5 ? -1.3 : 1.3), 2.2 + rand() * 3, z, 0.5, 1.6, 0.1, nc); gquad(x - 1.5, z - 1.5, x + 1.5, z + 1.5, 0.02, nc); }
        for (const s2 of [-1, 1]) if (rand() < 0.7) { const lx = c.ns ? x + s2 * 1.4 : x, lz = c.ns ? z : z + s2 * 1.4; gbox(lx, 3.2, lz, 0.42, 0.55, 0.42, rand() < 0.5 ? 0xff5a2a : 0xff7a3a); }   // rote Papierlaternen
        gquad(x - 1.4, z - 1.4, x + 1.4, z + 1.4, 0.015, 0x6a2a1a);
      }
      if (rand() < 0.08) addProp(rand() < 0.5 ? 'scooter' : 'crate', x + (rand() - 0.5) * 1.4, z + (rand() - 0.5) * 1.4, rand() * 6);
      if (rand() < 0.07) coin(x, z);                                    // riskant, aber lohnend
      continue;
    }
    if (zone[k] === 'court') {                                          // Hinterhof
      const r = rand();
      if (r < 0.05) addProp('scooter', x, z, rand() * 6);
      else if (r < 0.08) addProp('crate', x, z, rand() * 3);
      continue;
    }
    if (c.dist === 'park' && zone[k] === 'front' && tiles[k] !== T.LOT) {   // Park: dunkles Grün, Bäume, Laternen, Teich
      tileBiome[k] = tileBiome2[k] = BIOME.NIGHT; paint[k] = (gx + gz) & 1 ? 0x24402e : 0x213b2a;
      const r = rand();
      if (r < 0.06) { addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 'tree'); trees.push({ x, z, kind: 'oak', size: 0.9 + rand() * 0.3, rot: rand() }); }
      else if (r < 0.1) { addProp('lamp', x, z); gbox(x, 4.2, z, 0.4, 0.35, 0.4, 0xbfe0ff); }
      else if (r < 0.12) coin(x, z);
      continue;
    }
    // Ampeln an Avenue-Kreuzungen
    if (c.road === 'ave' && c.side === undefined && c.lane > 2.2 && c.lane < 2.55 && (c.ns ? gz : gx) % SP < 2 && solidAt[k] < 0) {
      addSolid(x - 0.3, x + 0.3, z - 0.3, z + 0.3, 'post'); trees.push({ x, z, kind: 'tlight', size: 1, rot: c.ns ? 0 : Math.PI / 2 });
      gbox(x, 4.0, z + (c.ns ? 2.2 : 0), 0.3, 0.3, 0.3, 0xff2a2a);
    }
    // Scramble-Kreuzung (Shibuya): Zebrastreifen in beide Richtungen am Avenue-Avenue-Knoten
    if (c.road === 'ave' && c.side === undefined) { const cr = aveCross(seed, gx + 0.5, gz + 0.5); if (cr.d < 6) decor.push({ kind: 'scramble', x, z, c: cr.d < 2.6 ? 1 : 0 }); }
    // Fahrbahnmarkierung
    if (c.road === 'street' && c.lane < 0.3 && (c.ns ? gz : gx) % 3 === 0) decor.push({ kind: 'dash', x, z, c: 0 });
    if (c.road === 'ave' && c.lane > 1.3 && c.lane < 1.7 && (c.ns ? gz : gx) % 3 === 0) decor.push({ kind: 'dash', x, z, c: 0 });
    if (tiles[k] === T.ROAD && rand() < 0.03) coin(x, z);
  }

  // Hochstraße (Shuto Expressway): erhöhte Schnellstraße über jeder 2. Nord-Süd-Avenue – darunter fährt man durch
  {
    const mMin = Math.floor(ox / SP) - 1, mMax = Math.floor((ox + CHUNK) / SP) + 1;
    for (let m = mMin; m <= mMax; m++) {
      if (!isExNS(m)) continue;
      for (let j = 0; j < CHUNK; j++) {
        const gz = oz + j, cxp = lineNS(seed, m, gz + 0.5), tx = Math.floor(cxp);
        if (tx < ox || tx >= ox + CHUNK) continue;                      // nur eigene Spalten (keine Doppelung)
        const x = cxp * TILE, z = (gz + 0.5) * TILE;
        trees.push({ x, z, kind: 'exdeck', size: 1, rot: 0 });          // Deck (nur Optik, nicht fest)
        if (((gz % 9) + 9) % 9 === 0) { addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 'post'); trees.push({ x, z, kind: 'pillar', size: 1, rot: 0 }); }
      }
    }
  }
  // Roter Gitterturm als Wahrzeichen (höchstens einer je Region, nicht am Start, nicht im Hafen)
  for (let bx = Math.floor(ox / SP); bx <= Math.floor((ox + CHUNK) / SP); bx++)
    for (let bz = Math.floor(oz / SP); bz <= Math.floor((oz + CHUNK) / SP); bz++) {
      if (!landmarkBlock(seed, bx, bz) || district(seed, bx, bz) === 'harbor') continue;
      const tx = bx * SP + 8, tz = bz * SP + 8;
      if (tx < ox || tx >= ox + CHUNK || tz < oz || tz >= oz + CHUNK) continue;
      const kk = at(tx - ox, tz - oz), x = (tx + 0.5) * TILE, z = (tz + 0.5) * TILE;
      if (solidAt[kk] >= 0 || Math.hypot(x - st.x, z - st.z) < 48) continue;
      addSolid(x - 2.4, x + 2.4, z - 2.4, z + 2.4, 'redtower');
      trees.push({ x, z, kind: 'redtower', size: 1, rot: 0 });
      for (const yy of [18, 34, 50, 64]) gbox(x, yy, z, 0.7, 0.7, 0.7, 0xff3b3b);
    }

  return { cx, cz, biome: BIOME.NIGHT, boosts, stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, paint, glow, animWater: true, vLines: [], hLines: [] };
}
