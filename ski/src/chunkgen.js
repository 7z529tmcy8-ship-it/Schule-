// Reine Berechnung eines Gelände-Stücks (ohne Three.js): Höhen, Normalen, Farben, Bäume, Felsen, Markierungen,
// Kollider. Läuft im Hintergrund (Web Worker) oder, falls nicht möglich, direkt im Hauptthread.
import { groundH, center, pisteInfo, PATHS, END, pose } from './terrain.js';
import { SAHARA, WELT } from './map.js';
import { layout, GONDOLA, CHAIR } from './layout.js';
import { hash2, sm, clamp, fbm2 } from './noise.js';
import { LAKE as SL, CANALS, wCanyon, wOase, wDorf, wTal, lakeLevel, baseH as sBase } from './terrain-sahara.js';
import * as TW from './terrain-world.js';

export const CH = 96, SEG = 64, STEP = CH / SEG;
// sRGB-Hex → lineare Farbe (wie THREE.Color mit Farbmanagement)
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const hex = (h) => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];
const mix = (o, b, t) => { if (t <= 0) return o; t = Math.min(1, t); o[0] += (b[0] - o[0]) * t; o[1] += (b[1] - o[1]) * t; o[2] += (b[2] - o[2]) * t; return o; };
const set = (o, b) => { o[0] = b[0]; o[1] = b[1]; o[2] = b[2]; return o; };

// ---------- Farben: Alpen
const A = { groom: hex(0xf7faff), powder: hex(0xeef4fd), blue: hex(0x9fb8da), rock: hex(0x4a4c55) };
// ---------- Farben: Sahara
const SC = { sand: hex(0xeab96c), sand2: hex(0xf5d08e), packed: hex(0xdba862), lee: hex(0xd2934c), red: hex(0xae4f2e), red2: hex(0xc8703f), wet: hex(0x9c7a4c), grass: hex(0x6f9a3a), earth: hex(0xc79a68) };
// Sandstein-Schichten: Rot, Orange, Braun, helle Bänder; Folge mit Rauschen verzogen
const STRATA = [0xa9603f, 0xb46c47, 0xc78a5c, 0x9a573a, 0xd6a272, 0xae6745, 0x8e5136].map(hex);   // v2: gedämpft, näher am Sand
const tc = [0, 0, 0];
export function sandColor(c, x, z, h, ny, onP, steep, ia, ja) {
  const s = -z, wc = wCanyon(s), wo = wOase(s), wv = wDorf(s);
  set(c, SC.sand); mix(c, SC.sand2, fbm2(x / 70, z / 70) * 0.9); mix(c, SC.lee, steep * 0.75); mix(c, SC.packed, onP * 0.55 * (1 - wv)); mix(c, SC.earth, onP * wv * 0.6);
  // Felsplateaus im Canyon: oben blanker Sandstein mit Sandflecken, Wände in Schichten
  const plat = wc * sm(clamp((h - sBase(s) - 9) / 6)) * sm(clamp((fbm2(x / 22, z / 22) - 0.32) / 0.2)) * 0.85;
  const rk = Math.max(plat, clamp((0.86 - ny) / 0.2) * Math.max(wc, clamp((0.62 - ny) / 0.15) * 0.6));
  if (rk > 0) { const b = h * 0.42 + fbm2(x / 40, z / 40) * 2.2, k = Math.floor(b), f = b - k, A = STRATA[((k % 7) + 7) % 7], B = STRATA[(((k + 1) % 7) + 7) % 7];
    set(tc, A); mix(tc, B, sm(clamp((f - 0.8) / 0.2))); if (ny > 0.8) mix(tc, SC.sand, 0.3); mix(c, tc, rk); }
  if (wo > 0) {
    const u = x - center(s), dl = Math.hypot(u - SL.u, (s - SL.s) * 0.8) / SL.R, wl = lakeLevel();
    let wet = h < wl + 1.2 ? 1 - sm(clamp((h - wl) / 1.2)) : 0;
    for (const C of CANALS) if (u > C.u0 - 3 && u < C.u1 + 3) wet = Math.max(wet, 1 - sm(clamp((Math.abs(s - C.s) - C.w) / 2.5)));
    const gr = (1 - sm(clamp((dl - 1.05) / 0.9))) * (1 - onP) * wo * (fbm2(x / 9, z / 9) > 0.42 ? 1 : 0.3);
    mix(c, SC.grass, gr * 0.85 * (1 - wet * 0.5)); mix(c, SC.wet, wet * 0.8);
  }
  const r = (hash2(ia * 3, ja * 7) - 0.5) * 0.03; c[0] += r; c[1] += r; c[2] += r; return c;
}
// ---------- Farben: Open World – Pulver, Piste, Windharsch, Fels mit Schichten, Gletschereis, Beton, Ufer, Flussbett
const WC = { powder: hex(0xeef4fd), groom: hex(0xf8fbff), shade: hex(0xa3bddf), crust: hex(0xdae3ef), rock1: hex(0x4a4744), rock2: hex(0x6e6862), warm: hex(0x7a6b5e),
  ice1: hex(0x8fd8e4), ice2: hex(0x2f86b8), glac: hex(0xdcedf7), conc: hex(0xa7abb1), conc2: hex(0x8f949b), road: hex(0xdde2e9), shore: hex(0x7d766b), bed: hex(0x3a414a) };
const SF = {};
let FAR = false;   // Fern-Gelände: keine feinen Farbmuster (sonst Streifen durch das grobe Raster)
export function weltColor(c, x, z, h, ny, onP, steep, ia, ja, road) {
  const S = TW.surface(x, z, SF), n1 = fbm2(x / 60, z / 60);
  set(c, WC.powder); mix(c, road ? WC.road : WC.groom, onP);
  mix(c, WC.crust, sm(clamp((h - 2480 - n1 * 120) / 220)) * (1 - onP) * 0.8);
  mix(c, WC.shade, steep * 0.28 + (hash2(ia * 3, ja * 7) - 0.5) * 0.03);
  // Gletscher: bläulicher Firn, an steilen Stellen blankes Eis mit Bändern
  const ice = sm(clamp((S.ice - 0.5) / 0.3)) * (1 - sm(clamp((h - S.floor - 120) / 80))) * (1 - sm(clamp((-z - 1750) / 250)));
  if (ice > 0) { mix(c, WC.glac, ice * 0.55 * (1 - onP)); const f = clamp((0.86 - ny) / 0.22) * ice; if (f > 0) { set(tc, WC.ice1); mix(tc, WC.ice2, 0.35 + 0.35 * Math.sin(h * 0.55 + n1 * 4) + clamp((0.7 - ny) / 0.3) * 0.4); mix(c, tc, f); } }
  // Fels: dunkle Wände mit hellen Schichten, Schnee bleibt auf Bändern liegen
  // Fels: dunkle Wände mit hellen Schichten und Schneerinnen; auf Absätzen bleibt Schnee liegen
  const hiR = sm(clamp((h - S.floor - 140) / 260)), streak = FAR ? 0.5 : fbm2(x / 9 + z / 31, z / 9), out = Math.abs(x) > 1500 || -z < -500 || -z > 3300, rk = clamp((0.72 + 0.09 * hiR - (out ? 0.26 : 0) - ny + (streak - 0.5) * 0.3) / 0.13) * (1 - ice * 0.85) * (hash2(ia, ja) > 0.2 ? 1 : 0.7);
  if (rk > 0) { set(tc, WC.rock1); mix(tc, WC.rock2, 0.5 + 0.5 * Math.sin(h * 0.32 + n1 * 5) + (streak - 0.5) * 0.6); mix(tc, WC.warm, S.dam * 0.5); if (out) mix(tc, WC.shade, 0.35); mix(c, tc, rk * (streak > 0.62 ? 0.35 : 1)); }
  // Staumauer: Beton mit Fugen, Ufer-Streifen (abgesenkter Winterpegel), Flussbett
  if (S.damH > -1e8 && Math.abs(h - S.damH) < 0.7 && !road) { set(c, WC.conc); if (Math.floor(h / 3.2) % 2) mix(c, WC.conc2, 0.55); }
  if (S.lakeq < 1.3 && h < S.wl + 5 && h > S.wl - 3 && onP < 0.5) mix(c, WC.shore, 0.75 * (1 - sm(clamp((h - S.wl - 3) / 2))));
  if (S.river < 7) mix(c, WC.bed, 0.85 * (1 - S.river / 7));
  return c;
}
const AC = [0, 0, 0];
function colorAt(c, x, z, h, ny, onP, steep, ia, ja, road) {
  if (WELT) return weltColor(c, x, z, h, ny, onP, steep, ia, ja, road);
  if (SAHARA) return sandColor(c, x, z, h, ny, onP, steep, ia, ja);
  const rk = clamp((0.7 - ny) / 0.14) * (hash2(ia, ja) > 0.3 ? 1 : 0.5);
  set(c, A.powder); mix(c, A.groom, onP); mix(c, A.blue, steep * 0.7 + (hash2(ia * 3 + 1, ja * 7 + 2) - 0.5) * 0.03); mix(c, A.rock, rk); return c;
}

// ---------- Wald
export function forestAt(s) { if (SAHARA) return wOase(s) * 0.85 + wTal(s) * 0.05 * (s < 3500 ? 1 : 0); return sm(clamp((s - 1950) / 350)) * (s > END - 120 ? 0.5 : 1) + (s > 1150 && s < 1950 ? 0.12 : 0); }
function palmOk(x, s) {
  const u = x - center(s), dl = Math.hypot(u - SL.u, (s - SL.s) * 0.8) / SL.R;
  if (dl < 1.08) return 0; for (const C of CANALS) if (Math.abs(s - C.s) < C.w + 1.6 && u > C.u0 - 3 && u < C.u1 + 3) return 0;
  const near = Math.max(1 - sm(clamp((dl - 1.1) / 2.0)), ...CANALS.map((C) => (u > C.u0 && u < C.u1 ? 1 - sm(clamp((Math.abs(s - C.s) - 2) / 16)) : 0)));
  // Palmenhaine: dichte Gruppen am Wasser, dazwischen Lichtungen
  const grove = sm(clamp((fbm2(x / 38, s / 38) - 0.38) / 0.16));
  return (0.12 + 0.88 * near) * (0.3 + 0.7 * grove);
}
// Open World: Baumgrenze bei etwa 2.380 m (mit Schwankung), Waldgruppen und Lichtungen, kein Wald auf Gletscher und Wasser
function liftDist(x, z) { let best = 1e9; for (const L of TW.LIFTS) { const ax = L.a[0], az = -L.a[1], bx = L.b[0] - ax, bz = -L.b[1] - az, l2 = bx * bx + bz * bz, u = clamp(((x - ax) * bx + (z - az) * bz) / l2); best = Math.min(best, Math.hypot(x - ax - bx * u, z - az - bz * u)); } return best; }
function weltForest(x, z, h) {
  const S = TW.surface(x, z, SF); if (S.ice > 0.55 && -z < 1800) return 0;
  if (S.lakeq < 1.3 || S.river < 12 || S.damH > -1e8) return 0;
  const tl = 2390 + (fbm2(x / 300, z / 300) - 0.5) * 140, f = sm(clamp((tl - h) / 110));
  const grp = sm(clamp((fbm2(x / 130 + 7, z / 130) - 0.36) / 0.18));
  // Dorf: Gebäude stehen frei, Bäume nur locker dazwischen
  let vil = 1; for (const B of TW.SITES) { if (B.kind !== 'hotel' && B.kind !== 'chalet' && B.kind !== 'restaurant' && B.kind !== 'platz') continue; const d = Math.hypot(x - B.x, z - B.z); if (d < 70) vil = Math.min(vil, 0.15 + 0.85 * sm(clamp((d - 22) / 48))); }
  return f * grp * vil * (S.ice > 0.4 ? 0.4 : 1);
}

const INFO = { d: 0, du: 0, w: 0, p: null, t: 0 };
/** Ein Stück berechnen. Ergebnis enthält nur Zahlenfelder und einfache Listen (übertragbar an den Hauptthread). */
export function computeChunk(cx, cz) {
  const x0 = cx * CH, z0 = cz * CH, N = SEG + 1, NB = N + 2;
  const H = new Float32Array(NB * NB);
  for (let j = 0; j < NB; j++) for (let i = 0; i < NB; i++) H[j * NB + i] = groundH(x0 + (i - 1) * STEP, z0 + (j - 1) * STEP);
  const pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), pis = new Float32Array(N * N), c = [0, 0, 0];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = x0 + i * STEP, z = z0 + j * STEP, k = j * N + i, b = (j + 1) * NB + (i + 1), h = H[b];
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    let nx = H[b - 1] - H[b + 1], ny = 2 * STEP, nz = H[b - NB] - H[b + NB]; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz;
    pisteInfo(x, -z, INFO); const onP = 1 - sm(clamp((INFO.d + 0.5) / 2.5)); pis[k] = WELT && INFO.p?.road ? onP * 0.5 : onP;
    colorAt(c, x, z, h, ny, onP, clamp((0.94 - ny) / 0.28), i + cx * 977, j + cz * 613, !!INFO.p?.road && INFO.d < 0.5);
    col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
  }
  const hAt = (x, z) => { const fi = (x - x0) / STEP + 1, fj = (z - z0) / STEP + 1, i = Math.max(0, Math.min(NB - 2, Math.floor(fi))), j = Math.max(0, Math.min(NB - 2, Math.floor(fj))), a = fi - i, bb = fj - j; return (H[j * NB + i] * (1 - a) + H[j * NB + i + 1] * a) * (1 - bb) + (H[(j + 1) * NB + i] * (1 - a) + H[(j + 1) * NB + i + 1] * a) * bb; };
  const slopeAt = (x, z) => Math.hypot(hAt(x + 1.2, z) - hAt(x - 1.2, z), hAt(x, z + 1.2) - hAt(x, z - 1.2)) / 2.4;
  const colliders = [], trees = {}, L = layout();
  const addTree = (type, x, y, z, s, a, tint) => { (trees[type] ??= []).push(x, y, z, s, a, tint); };
  // Bäume
  const G = WELT ? 4.3 : 4.2;
  for (let gz = 0; gz < CH; gz += G) for (let gx = 0; gx < CH; gx += G) {
    const ix = Math.round((x0 + gx) / G), iz = Math.round((z0 + gz) / G), r = hash2(ix, iz);
    const x = x0 + gx + (hash2(ix + 5, iz) - 0.5) * G * 0.85, z = z0 + gz + (hash2(ix, iz + 5) - 0.5) * G * 0.85, s = -z;
    const h = hAt(x, z);
    if (WELT) {
      const f = weltForest(x, z, h); if (f <= 0.02) continue;
      pisteInfo(x, s, INFO); if (INFO.d < 3) continue;
      const edge = sm(clamp((INFO.d - 3) / 9)), dens = f * edge;
      if (r > dens * 0.85 || liftDist(x, z) < 9 || slopeAt(x, z) > 0.95) continue;
      if (TW.SITES.some((o) => Math.abs(x - o.x) < o.r + 8 && Math.abs(z - o.z) < o.r + 8)) continue;
      const v = hash2(ix + 1, iz + 1), alt = clamp((h - 2150) / 250);
      const type = v < 0.38 ? 0 : v < 0.7 ? 1 : v < 0.86 ? 2 : 3, sc = (type === 3 ? 0.5 : 0.75) + hash2(ix + 9, iz + 3) * 0.7 * (1 - alt * 0.4);
      addTree('w' + type, x, h - 0.25, z, sc, hash2(ix, iz + 9) * 6.28, hash2(ix + 4, iz + 2));
      colliders.push({ x, z, r: 0.7 * sc, top: h + 9 * sc, kind: 'tree' });
      // vereinzelt umgestürzte Bäume am Waldrand
      if (hash2(ix + 13, iz + 17) > 0.992 && edge > 0.5) { addTree('w4', x + 3, h - 0.1, z + 2, 0.9 + v * 0.4, hash2(ix, iz) * 6.28, 0.5); colliders.push({ x: x + 3, z: z + 2, r: 1.2, top: h + 0.8, kind: 'tree' }); }
      continue;
    }
    const f = forestAt(s); if (f <= 0.01) continue;
    pisteInfo(x, s, INFO); const u = x - center(s);
    const dens = f * sm(clamp((INFO.d - 2.5) / 10)) * (0.55 + 0.45 * hash2(Math.floor(ix / 6), Math.floor(iz / 6)));
    if (SAHARA) { const ok = palmOk(x, s); if (r > dens * 0.8 * ok || L.clear.some((o) => Math.hypot(x - o.x, z - o.z) < o.r)) continue; }
    else if (r > dens * 0.8 || Math.abs(u - GONDOLA.u) < 7 || Math.abs(u - CHAIR.u) < 6 || L.clear.some((o) => Math.hypot(x - o.x, z - o.z) < o.r)) continue;
    if (slopeAt(x, z) > 0.8 || Math.abs(u) > 260) continue;
    const s2 = 0.7 + hash2(ix + 9, iz + 3) * 0.85, tall = hash2(ix + 1, iz + 1) > 0.6 ? 1 : 0;
    addTree((SAHARA ? 'p' : 'a') + tall, x, h - 0.2, z, s2, hash2(ix, iz + 9) * 6.28, 0.5);
    colliders.push({ x, z, r: (SAHARA ? 0.45 : 0.75) * s2, top: h + 8 * s2, kind: 'tree', msg: SAHARA ? 'Palme!' : undefined });
  }
  // Felsen
  const rocks = [];
  for (let gz = 2; gz < CH; gz += 6) for (let gx = 2; gx < CH; gx += 6) {
    const ix = Math.round((x0 + gx) / 6), iz = Math.round((z0 + gz) / 6), x = x0 + gx + (hash2(ix + 2, iz) - 0.5) * 4.5, z = z0 + gz + (hash2(ix, iz + 2) - 0.5) * 4.5, s = -z;
    pisteInfo(x, s, INFO); if (INFO.d < 5) continue;
    const sl = slopeAt(x, z);
    if (WELT) { const S = TW.surface(x, z, SF); if (S.lakeq < 1.2 || S.damH > -1e8) continue; if (hash2(ix + 7, iz + 7) > (sl > 0.8 ? 0.14 : 0.006) * (S.ice > 0.6 ? 0.3 : 1)) continue; }
    else if (SAHARA) { const wc = wCanyon(s); if (hash2(ix + 7, iz + 7) > (sl > 0.9 ? 0.03 * wc : sl > 0.25 ? 0.08 * wc : 0.01 * wc + 0.003)) continue; }   // Felsbrocken am Wandfuß, kaum in der Wand
    else if (hash2(ix + 7, iz + 7) > (sl > 0.6 ? 0.5 : forestAt(s) < 0.3 ? 0.035 : 0.012)) continue;
    const s2 = 0.8 + hash2(ix, iz) * (sl > 0.6 ? (SAHARA ? 1.4 : 2.8) : 1.6); rocks.push(x, hAt(x, z) - s2 * (SAHARA && sl > 0.6 ? 0.6 : 0.3), z, s2, hash2(ix + 3, iz) * 6);
    colliders.push({ x, z, r: s2 * 0.85, top: hAt(x, z) + s2, kind: 'rock' });
  }
  // Markierungen am Pistenrand
  const marks = {};
  if (WELT) {
    for (const P of PATHS) {
      if (P.pts.every(([x, s]) => Math.abs(x - (x0 + CH / 2)) > 700 || Math.abs(-s - (z0 + CH / 2)) > 700)) continue;
      for (let t = 20; t < P.len - 15; t += 32) {
        const Q = pose(P, t); if (Q.x < x0 - P.w - 3 || Q.x > x0 + CH + P.w + 3 || Q.z < z0 - P.w - 3 || Q.z > z0 + CH + P.w + 3) continue;
        for (const sd of [-1, 1]) {
          const x = Q.x - Q.dz * sd * (P.w + 1.2), z = Q.z + Q.dx * sd * (P.w + 1.2); if (x < x0 || x >= x0 + CH || z < z0 || z >= z0 + CH) continue;
          pisteInfo(x, -z, INFO); if (INFO.d < 0.5) continue;
          (marks[P.road ? 'road' : P.diff] ??= []).push(x, hAt(x, z), z);
        }
      }
    }
  } else {
    for (const P of PATHS) {
      const sa = Math.max(P.s0 + 30, -(z0 + CH), -10), sb = Math.min(P.s1 - 30, -z0, END - 20);
      for (let s = Math.ceil(sa / 30) * 30; s <= sb; s += 30) for (const sd of [-1, 1]) {
        const x = center(s) + P.off(s) + sd * (P.w(s) + 1.2), z = -s; if (x < x0 || x >= x0 + CH) continue;
        pisteInfo(x, s, INFO); if (INFO.d < 0.5) continue;
        (marks[P.diff] ??= []).push(x, hAt(x, z), z);
      }
    }
  }
  const out = { cx, cz, pos, nor, col, pis, trees: {}, rocks: new Float32Array(rocks), marks: {}, colliders };
  for (const k in trees) out.trees[k] = new Float32Array(trees[k]);
  for (const k in marks) out.marks[k] = new Float32Array(marks[k]);
  return out;
}
export function transferList(d) { return [d.pos.buffer, d.nor.buffer, d.col.buffer, d.pis.buffer, d.rocks.buffer, ...Object.values(d.trees).map((a) => a.buffer), ...Object.values(d.marks).map((a) => a.buffer)]; }

/** Grobes Gelände für die Fernsicht: liegt etwas tiefer und nimmt in Mulden den tiefsten Nachbarpunkt */
export function computeFar() {
  let W, S0, S1, dx, cxf = (s) => center(s) - W / 2;
  FAR = true;
  if (WELT) { W = TW.WORLD.x1 - TW.WORLD.x0 + 7000; S0 = TW.WORLD.s0 - 3200; S1 = TW.WORLD.s1 + 4300; dx = 50; cxf = () => TW.WORLD.x0 - 3500; }
  else { W = 1000; S0 = -400; S1 = END + 1400; dx = 20; }
  const nx = Math.round(W / dx) + 1, ns = Math.round((S1 - S0) / dx) + 1, pos = new Float32Array(nx * ns * 3), col = new Float32Array(nx * ns * 3), c = [0, 0, 0];
  const snow = hex(0xeef4fd), forest = hex(0x2d4f45), rock = hex(0x5a5f6c);
  for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) {
    const s = S0 + j * dx, x = cxf(s) + i * dx, z = -s, k = j * nx + i;
    let h = groundH(x, z) - 0.9;
    const inW = !WELT || (x > TW.WORLD.x0 - 100 && x < TW.WORLD.x1 + 100 && s > TW.WORLD.s0 - 100 && s < TW.WORLD.s1 + 100);
    if ((SAHARA || WELT) && inW) { const o = WELT ? 14 : 10; for (const [ox, oz] of [[o, 0], [-o, 0], [0, o], [0, -o]]) h = Math.min(h, groundH(x + ox, z + oz) - (WELT ? 2.4 : 1.4)); }
    pisteInfo(x, s, INFO);
    if (!SAHARA && !WELT && INFO.p?.pipe && INFO.d < 25 && s > INFO.p.pipe.s0 - 40 && s < INFO.p.pipe.s1 + 40) { for (const [ox, oz] of [[7, 0], [-7, 0], [0, 7], [0, -7], [5, 5], [-5, -5], [5, -5], [-5, 5]]) h = Math.min(h, groundH(x + ox, z + oz) - 2.2); }
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    const gx = (groundH(x + 6, z) - groundH(x - 6, z)) / 12, gz = (groundH(x, z + 6) - groundH(x, z - 6)) / 12, ny = 1 / Math.hypot(1, gx, gz), st = clamp((0.95 - ny) / 0.3);
    if (WELT) { weltColor(c, x, z, h, ny, 0, st, i, j, false); const f = weltForest(x, z, h); if (f > 0.2) mix(c, forest, f * 0.7); }
    else if (SAHARA) sandColor(c, x, z, h, ny, 0, st, i, j);
    else { const f = forestAt(s) * sm(clamp((INFO.d - 4) / 12)) * 0.75; set(c, snow); mix(c, forest, f); mix(c, rock, clamp((Math.abs(gx) - 0.55) / 0.3) * 0.6); }
    col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
  }
  FAR = false;
  return { nx, ns, pos, col };
}
