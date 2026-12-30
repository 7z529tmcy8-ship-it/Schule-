// Reine Berechnung eines Gelände-Stücks (ohne Three.js): Höhen, Normalen, Farben, Bäume, Felsen, Markierungen,
// Kollider. Läuft im Hintergrund (Web Worker) oder, falls nicht möglich, direkt im Hauptthread.
import { groundVis as groundH, center, pisteInfo, PATHS, END } from './terrain.js';
import { hash2, sm, clamp, fbm2 } from './noise.js';
import { LAKE as SL, CANALS, wCanyon, wOase, wDorf, wTal, lakeLevel, baseH as sBase } from './terrain-sahara.js';

export const CH = 96, SEG = 64, STEP = CH / SEG;
// sRGB-Hex → lineare Farbe (wie THREE.Color mit Farbmanagement)
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const hex = (h) => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];
const mix = (o, b, t) => { if (t <= 0) return o; t = Math.min(1, t); o[0] += (b[0] - o[0]) * t; o[1] += (b[1] - o[1]) * t; o[2] += (b[2] - o[2]) * t; return o; };
const set = (o, b) => { o[0] = b[0]; o[1] = b[1]; o[2] = b[2]; return o; };

// ---------- Farben: Sahara
const SC = { sand: hex(0xeab96c), sand2: hex(0xf5d08e), packed: hex(0xdba862), lee: hex(0xd2934c), red: hex(0xae4f2e), red2: hex(0xc8703f), wet: hex(0x9c7a4c), grass: hex(0x6f9a3a), earth: hex(0xc79a68) };
// Sandstein-Schichten: Rot, Orange, Braun, helle Bänder; Folge mit Rauschen verzogen
const STRATA = [0xa9603f, 0xb46c47, 0xc78a5c, 0x9a573a, 0xd6a272, 0xae6745, 0x8e5136].map(hex);   // v2: gedämpft, näher am Sand
const tc = [0, 0, 0];
export function sandColor(c, x, z, h, ny, onP, steep, ia, ja, rock = 0) {
  const s = -z, wc = wCanyon(s), wo = wOase(s), wv = wDorf(s);
  set(c, SC.sand); mix(c, SC.sand2, fbm2(x / 70, z / 70) * 0.9); mix(c, SC.lee, steep * 0.75); mix(c, SC.packed, onP * 0.55 * (1 - wv)); mix(c, SC.earth, onP * wv * 0.6);
  // Felsplateaus im Canyon: oben blanker Sandstein mit Sandflecken, Wände in Schichten
  const plat = wc * sm(clamp((h - sBase(s) - 9) / 6)) * sm(clamp((fbm2(x / 22, z / 22) - 0.32) / 0.2)) * 0.85;
  const rk = Math.max(plat, clamp((0.86 - ny) / 0.2) * Math.max(wc, rock, clamp((0.62 - ny) / 0.15) * 0.6));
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

// ---------- Wald
export function forestAt(s) { return wOase(s) * 0.85 + wTal(s) * 0.05 * (s < 3500 ? 1 : 0); }
function palmOk(x, s) {
  const u = x - center(s), dl = Math.hypot(u - SL.u, (s - SL.s) * 0.8) / SL.R;
  if (dl < 1.08) return 0; for (const C of CANALS) if (Math.abs(s - C.s) < C.w + 1.6 && u > C.u0 - 3 && u < C.u1 + 3) return 0;
  const near = Math.max(1 - sm(clamp((dl - 1.1) / 2.0)), ...CANALS.map((C) => (u > C.u0 && u < C.u1 ? 1 - sm(clamp((Math.abs(s - C.s) - 2) / 16)) : 0)));
  // Palmenhaine: dichte Gruppen am Wasser, dazwischen Lichtungen
  const grove = sm(clamp((fbm2(x / 38, s / 38) - 0.38) / 0.16));
  return (0.12 + 0.88 * near) * (0.3 + 0.7 * grove);
}

const INFO = { d: 0, du: 0, w: 0, p: null, t: 0 };
// Red Dunes: Gesteinsschichten der Felswände (kräftiger als im Canyon der Abfahrt, nur im Park)
const PSTRATA = [0xd9ab7a, 0xb5532f, 0x8e3f26, 0xc9733f, 0xe3b98a, 0xa34a2a, 0x7e4a30, 0xc7643a].map(hex);
const SC2 = { track: hex(0xbd7c45), edge: hex(0x8a5530), ledge: hex(0xe2ae6e), loose: hex(0xf2c98a) };
/** Farbe im Park: festgefahrene Bahn mit dunklerem Randstreifen, Felswände in Schichten, Sand auf den Simsen */
function parkColor(c, x, z, h, ny, onP, I) {
  // Bahn: deutlich vom Gelände abgesetzt (festgefahren, etwas dunkler), am Rand ein Streifen
  mix(c, SC2.track, onP * 0.8);
  const edge = sm(clamp((I.d + 1.6) / 0.6)) * (1 - sm(clamp((I.d + 0.1) / 0.5)));
  mix(c, SC2.edge, edge * 0.6);
  // gleich neben der Bahn heller, lockerer Sand (Kontrast zur festgefahrenen Bahn)
  mix(c, SC2.loose, (1 - onP) * (1 - sm(clamp((I.d - 1) / 5))) * clamp((ny - 0.85) / 0.1) * 0.45);
  // Felswände: Bänder nach der Höhe, leicht schräg verlaufend, mit dünnen dunklen Fugen
  const wall = clamp((0.9 - ny) / 0.25) * (I.rock ?? 0) * sm(clamp((I.d - 0.5) / 1.5));
  if (wall > 0) {
    const b = h * 0.47 + fbm2(x / 55, z / 55) * 1.7, k = Math.floor(b), f = b - k, A = PSTRATA[((k % 8) + 8) % 8], B = PSTRATA[(((k + 1) % 8) + 8) % 8];
    set(tc, A); mix(tc, B, sm(clamp((f - 0.82) / 0.18))); const seam = 1 - sm(clamp(Math.abs(f - 0.06) / 0.05)); tc[0] *= 1 - seam * 0.22; tc[1] *= 1 - seam * 0.25; tc[2] *= 1 - seam * 0.25;
    mix(tc, SC.lee, (fbm2(x / 7, z / 7) - 0.4) * 0.3);   // Flecken
    mix(c, tc, wall);
  }
  // Simse und Hangfüße außerhalb der Bahn: rötlicher Flugsand
  const flatOff = (1 - onP) * clamp((ny - 0.86) / 0.08) * (I.rock ?? 0) * sm(clamp((I.d - 2) / 3));
  mix(c, SC2.ledge, flatOff * 0.5);
  mix(c, SC.red2, (1 - onP) * (1 - sm(clamp((I.d - 2) / 10))) * 0.25 * (1 - clamp((0.86 - ny) / 0.2)));
}
/** Ein Stück berechnen. Ergebnis enthält nur Zahlenfelder und einfache Listen (übertragbar an den Hauptthread). */
/** Palmen eines Chunks (dieselbe Auswahl für den Chunk selbst und für die Kontaktschatten an den Nachbarrändern) */
function palmScan(x0, z0, hAt, filt, cb) {
  const G = 4.2, slopeAt = (x, z) => Math.hypot(hAt(x + 1.2, z) - hAt(x - 1.2, z), hAt(x, z + 1.2) - hAt(x, z - 1.2)) / 2.4;
  for (let gz = 0; gz < CH; gz += G) for (let gx = 0; gx < CH; gx += G) {
    const ix = Math.round((x0 + gx) / G), iz = Math.round((z0 + gz) / G), r = hash2(ix, iz);
    const x = x0 + gx + (hash2(ix + 5, iz) - 0.5) * G * 0.85, z = z0 + gz + (hash2(ix, iz + 5) - 0.5) * G * 0.85, s = -z;
    if (filt && !filt(x, z)) continue;
    const f = forestAt(s); if (f <= 0.01) continue;
    pisteInfo(x, s, INFO); const u = x - center(s);
    const dens = f * sm(clamp((INFO.d - 2.5) / 10)) * (0.55 + 0.45 * hash2(Math.floor(ix / 6), Math.floor(iz / 6)));
    if (r > dens * 0.8 * palmOk(x, s)) continue;
    if (slopeAt(x, z) > 0.8 || Math.abs(u) > 260) continue;
    const s2 = 0.7 + hash2(ix + 9, iz + 3) * 0.85, tall = hash2(ix + 1, iz + 1) > 0.6 ? 1 : 0;
    cb(x, z, hAt(x, z), s2, tall, hash2(ix, iz + 9) * 6.28);
  }
}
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
    pisteInfo(x, -z, INFO); const onP = 1 - sm(clamp((INFO.d + 0.5) / 2.5)); pis[k] = onP;
    const park = INFO.p?.park;
    if (park) pis[k] = 1 + onP;   // Kennung für den Park: Bahn ohne Sandrippel (siehe world.js)
    sandColor(c, x, z, h, ny, onP, clamp((0.94 - ny) / 0.28), i + cx * 977, j + cz * 613, park ? INFO.rock : 0);
    // Red Dunes: festgefahrene Bahn, rötlicher Sand an den Rändern und auf dem Dünenkamm
    if (park) parkColor(c, x, z, h, ny, onP, INFO);
    col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
  }
  const hAt = (x, z) => { const fi = (x - x0) / STEP + 1, fj = (z - z0) / STEP + 1, i = Math.max(0, Math.min(NB - 2, Math.floor(fi))), j = Math.max(0, Math.min(NB - 2, Math.floor(fj))), a = fi - i, bb = fj - j; return (H[j * NB + i] * (1 - a) + H[j * NB + i + 1] * a) * (1 - bb) + (H[(j + 1) * NB + i] * (1 - a) + H[(j + 1) * NB + i + 1] * a) * bb; };
  const slopeAt = (x, z) => Math.hypot(hAt(x + 1.2, z) - hAt(x - 1.2, z), hAt(x, z + 1.2) - hAt(x, z - 1.2)) / 2.4;
  const colliders = [], trees = {};
  const addTree = (type, x, y, z, s, a, tint) => { (trees[type] ??= []).push(x, y, z, s, a, tint); };
  // Palmen
  const own = [];
  palmScan(x0, z0, hAt, null, (x, z, h, s2, tall, ang) => {
    addTree('p' + tall, x, h - 0.2, z, s2, ang, 0.5); own.push(x, z, s2);
    colliders.push({ x, z, r: 0.45 * s2, top: h + 8 * s2, kind: 'tree', msg: 'Palme!' });
  });
  // Felsen
  const rocks = [];
  for (let gz = 2; gz < CH; gz += 6) for (let gx = 2; gx < CH; gx += 6) {
    const ix = Math.round((x0 + gx) / 6), iz = Math.round((z0 + gz) / 6), x = x0 + gx + (hash2(ix + 2, iz) - 0.5) * 4.5, z = z0 + gz + (hash2(ix, iz + 2) - 0.5) * 4.5, s = -z;
    pisteInfo(x, s, INFO); if (INFO.d < 5) continue;
    const sl = slopeAt(x, z);
    { const wc = wCanyon(s); if (hash2(ix + 7, iz + 7) > (sl > 0.9 ? 0.03 * wc : sl > 0.25 ? 0.08 * wc : 0.01 * wc + 0.003)) continue; }   // Felsbrocken am Wandfuß, kaum in der Wand
    const s2 = 0.8 + hash2(ix, iz) * (sl > 0.6 ? 1.4 : 1.6); rocks.push(x, hAt(x, z) - s2 * (sl > 0.6 ? 0.6 : 0.3), z, s2, hash2(ix + 3, iz) * 6);
    colliders.push({ x, z, r: s2 * 0.85, top: hAt(x, z) + s2, kind: 'rock' });
  }
  // Umgebungsverdeckung (AO): weicher Kontaktschatten im Sand unter Palmenkronen und um Felsbrocken (in die Vertexfarben gebacken)
  const occl = (x, z, R, k) => {
    const i0 = Math.max(0, Math.floor((x - R - x0) / STEP)), i1 = Math.min(SEG, Math.ceil((x + R - x0) / STEP)), j0 = Math.max(0, Math.floor((z - R - z0) / STEP)), j1 = Math.min(SEG, Math.ceil((z + R - z0) / STEP));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(x0 + i * STEP - x, z0 + j * STEP - z) / R; if (d >= 1) continue;
      const f = 1 - k * (1 - d * d) ** 2, o = (j * N + i) * 3; col[o] *= f; col[o + 1] *= f; col[o + 2] *= f * 0.98;
    }
  };
  const near = (x, z) => x > x0 - 6 && x < x0 + CH + 6 && z > z0 - 6 && z < z0 + CH + 6;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (di || dj) palmScan(x0 + di * CH, z0 + dj * CH, groundH, near, (x, z, h, s2) => own.push(x, z, s2));
  for (let t = 0; t < own.length; t += 3) occl(own[t], own[t + 1], 3.4 * own[t + 2], 0.42);
  for (let t = 0; t < rocks.length; t += 5) occl(rocks[t], rocks[t + 2], 1.9 * rocks[t + 3], 0.5);
  // Markierungen am Pistenrand
  const marks = {};
  {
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
  W = 1000; S0 = -400; S1 = END + 2300; dx = 20;
  const nx = Math.round(W / dx) + 1, ns = Math.round((S1 - S0) / dx) + 1, pos = new Float32Array(nx * ns * 3), col = new Float32Array(nx * ns * 3), c = [0, 0, 0];
  for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) {
    const s = S0 + j * dx, x = cxf(s) + i * dx, z = -s, k = j * nx + i;
    let h = groundH(x, z) - 0.9;
    for (const [ox, oz] of [[10, 0], [-10, 0], [0, 10], [0, -10], [7, 7], [-7, 7], [7, -7], [-7, -7]]) h = Math.min(h, groundH(x + ox, z + oz) - 1.4);
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    const gx = (groundH(x + 6, z) - groundH(x - 6, z)) / 12, gz = (groundH(x, z + 6) - groundH(x, z - 6)) / 12, ny = 1 / Math.hypot(1, gx, gz), st = clamp((0.95 - ny) / 0.3);
    sandColor(c, x, z, h, ny, 0, st, i, j);
    col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
  }
  return { nx, ns, pos, col };
}
