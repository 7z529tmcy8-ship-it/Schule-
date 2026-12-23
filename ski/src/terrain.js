// Das Skigebiet: eine feste Abfahrt vom Gipfel (s = 0) bis ins Tal (s = END), Richtung -z. s = -z.
// Mehrere Pisten teilen sich und laufen wieder zusammen; der Snowpark (Tabletops, Halfpipe, Rails) ist Teil des Geländes.
// Physik und Grafik nutzen dieselbe Höhenfunktion, alle Formen sind glatt (keine Stufen).
import { fbm1, fbm2, vnoise2, sm, clamp } from './noise.js';

export const END = 4200;

// ---------- Gefälle entlang der Strecke (Anteil Höhe pro Meter), weich überblendet
const SK = [[-1e6, 0.08], [0, 0.1], [25, 0.12], [110, 0.34], [1220, 0.34], [1285, 0.15], [1385, 0.21], [2265, 0.21], [2350, 0.37], [3370, 0.37], [3450, 0.22], [4060, 0.22], [4140, 0.04], [1e6, 0.03]];
function slopeAt(s) {
  let i = 0; while (SK[i + 1][0] < s) i++;
  const [a, va] = SK[i], [b, vb] = SK[i + 1], v = va + (vb - va) * sm(clamp((s - a) / (b - a)));
  const rough = (s > 160 && s < 1220) || (s > 2350 && s < 3370) ? 0.07 : 0.02;
  return v + rough * (fbm1(s / 180 + 5) - 0.5);
}
const TB = 5, tab = [0];
export function baseH(s) {
  if (s <= 0) return -0.08 * s + (s < -30 ? 0.6 * (-30 - s) + 120 * sm(clamp((-30 - s) / 200)) : 0);   // hinter dem Start steigt der Gipfel an
  const i = s / TB, k = Math.floor(i);
  while (tab.length <= k + 1) { const j = tab.length; tab.push(tab[j - 1] - slopeAt((j - 0.5) * TB) * TB); }
  let h = tab[k] + (tab[k + 1] - tab[k]) * (i - k);
  if (s > END + 260) h += 0.3 * (s - END - 260) + 40 * sm(clamp((s - END - 260) / 300)) + (fbm1(s / 160 + 4) - 0.5) * 30 * sm(clamp((s - END - 260) / 200));   // Talschluss (dahinter die Gipfel)
  return h;
}
const C0 = 45 * (fbm1(1.7) - 0.5) * 2;
export const center = (s) => 45 * (fbm1(s / 800 + 1.7) - 0.5) * 2 + 18 * Math.sin(s / 420) - C0;

// ---------- Pisten
const env = (s, s0, s1, r = 160) => sm(clamp((s - s0) / r)) * sm(clamp((s1 - s) / r));
export const PATHS = [
  { id: 'gipfel', name: 'Gipfelhang', diff: 'blue', s0: -600, s1: 175, off: () => 0, w: () => 42 },
  { id: 'panorama', name: 'Panorama', diff: 'blue', s0: 90, s1: 1330, off: (s) => -env(s, 90, 1330) * (50 + 16 * Math.sin(s / 170)), w: (s) => 24 + 4 * Math.sin(s / 90) },
  { id: 'steilhang', name: 'Steilhang', diff: 'red', s0: 90, s1: 1330, off: (s) => env(s, 90, 1330) * (48 + 10 * Math.sin(s / 120 + 1)), w: () => 20,
    hills: [[420, 2.2, 18], [640, 2.6, 20], [880, 2.0, 16], [1080, 3.0, 22]] },
  { id: 'alm', name: 'Almboden', diff: 'blue', s0: 1215, s1: 1435, off: () => 0, w: () => 58 },
  { id: 'jib', name: 'Jibline', diff: 'park', s0: 1360, s1: 2320, off: (s) => -env(s, 1360, 2320, 140) * 46, w: () => 17 },
  { id: 'kicker', name: 'Kicker-Line', diff: 'park', s0: 1360, s1: 2320, off: () => 0, w: () => 21,
    tables: [{ s: 1480, H: 2.4, Lu: 10, T: 6, Ld: 16, W: 8 }, { s: 1660, H: 3.6, Lu: 13, T: 8, Ld: 22, W: 10 }, { s: 1870, H: 5, Lu: 16, T: 10, Ld: 30, W: 12 }, { s: 2090, H: 3.6, Lu: 13, T: 8, Ld: 22, W: 10 }] },
  { id: 'pipe', name: 'Halfpipe', diff: 'park', s0: 1360, s1: 2320, off: (s) => env(s, 1360, 2320, 140) * 48, w: () => 15, pipe: { s0: 1500, s1: 1900, D: 4.6, W: 17 } },
  { id: 'tal', name: 'Talboden', diff: 'blue', s0: 2255, s1: 2425, off: () => 0, w: () => 48 },
  { id: 'wald', name: 'Waldweg', diff: 'blue', s0: 2350, s1: 3430, off: (s) => -env(s, 2350, 3430) * (40 + 22 * Math.sin(s / 150)), w: () => 13 },
  { id: 'rinne', name: 'Rinne', diff: 'black', s0: 2350, s1: 3430, off: (s) => env(s, 2350, 3430) * (38 + 9 * Math.sin(s / 95)), w: () => 12, gully: 3.2,
    hills: [[2620, 1.8, 14], [2900, 2.2, 16], [3180, 1.8, 14]] },
  { id: 'talabfahrt', name: 'Talabfahrt', diff: 'blue', s0: 3360, s1: 6200, off: (s) => 14 * Math.sin((s - 3360) / 160) * env(s, 3360, 4560, 200), w: (s) => (s > 4040 ? 64 : 36) },
];
export const pathById = (id) => PATHS.find((p) => p.id === id);
export const pathX = (p, s) => center(s) + p.off(s);

/** Nächste Piste an (x, s): d < 0 = auf der Piste; du = seitlicher Abstand zur Pistenmitte */
const INFO = { d: 1e9, du: 0, w: 0, p: null };
export function pisteInfo(x, s, out = INFO) {
  const u = x - center(s); out.d = 1e9; out.p = null; out.du = 0; out.w = 0;
  for (const p of PATHS) {
    if (s < p.s0 || s > p.s1) continue;
    const w = p.w(s), du = u - p.off(s), d = Math.abs(du) - w;
    if (d < out.d) { out.d = d; out.du = du; out.w = w; out.p = p; }
  }
  return out;
}

// ---------- Formen im Schnee
function tableH(T, s, du) {
  const a = s - (T.s - T.Lu); if (a < 0 || a > T.Lu + T.T + T.Ld) return 0;
  const wl = 1 - sm(clamp((Math.abs(du) - T.W / 2) / 3.5)); if (wl <= 0) return 0;
  let h;
  if (a < T.Lu) h = T.H * (a / T.Lu) ** 2;                                   // Anfahrt mit Absprungkante
  else if (a < T.Lu + T.T) h = T.H;                                           // Tisch
  else h = T.H * (0.5 + 0.5 * Math.cos(Math.PI * (a - T.Lu - T.T) / T.Ld));  // Landehang
  return h * wl;
}
function hillH(s, sc, H, L) { const a = (s - sc) / L; if (a < -1 || a > 0.7) return 0; return a < 0 ? H * sm(a + 1) : H * (1 - sm(a / 0.7)); }   // sanft rauf, steiler runter
function featureH(p, s, du, w) {
  let h = 0;
  if (p.tables) for (const T of p.tables) h += tableH(T, s, du);
  if (p.hills) { const wl = 1 - sm(clamp((Math.abs(du) - w + 2) / 4)); for (const [sc, H, L] of p.hills) h += hillH(s, sc, H, L) * wl; }
  if (p.pipe) {
    const P = p.pipe, e = sm(clamp((s - P.s0) / 30)) * sm(clamp((P.s1 - s) / 30));
    if (e > 0) { const q = clamp(Math.abs(du) / (P.W / 2)); h -= P.D * (1 - q ** 4) * e; }
  }
  if (p.gully) h += p.gully * clamp(Math.abs(du) / w) ** 2 * env(s, p.s0, p.s1, 120);
  if (p.id === 'jib' && s > 1400 && s < 2280) {   // kleine Wellen zwischen den Rails
    const r = (s - 1400) % 60; if (r > 22 && r < 50) h += 0.9 * Math.sin(Math.PI * (r - 22) / 28) ** 2 * (1 - sm(clamp((Math.abs(du) - 6) / 4)));
  }
  return h;
}

/** Geländehöhe */
export function groundH(x, z) {
  const s = -z, u = x - center(s);
  let h = baseH(s);
  const I = pisteInfo(x, s), out = Math.min(450, Math.max(0, I.d)), offk = sm(clamp(out / 14));
  h += 0.014 * Math.min(out, 50) ** 1.55 + 0.18 * Math.max(0, out - 50);    // zwischen und neben den Pisten steigt es an
  // Talflanken asymmetrisch: links eine steile Felsflanke, rechts breitere Stufen; dazu große Ausläufer, Rücken und Mulden
  const au = Math.abs(u), left = u < 0, st = left ? 168 : 150 + 40 * fbm1(s / 600 + 9);
  if (au > st) { const d = au - st; h += left ? 0.36 * d + 55 * sm(clamp(d / 160)) : 0.17 * d + 26 * sm(clamp(d / 90)) + 18 * sm(clamp((d - 120) / 60)); }
  h += (fbm2(x / 260, z / 260) - 0.5) * 70 * sm(clamp((out - 30) / 90));
  h += (fbm2(x / 46, z / 46) - 0.5) * (0.6 + 3.2 * offk) + (vnoise2(x / 11, z / 11) - 0.5) * 0.7 * offk;
  h += 0.45 * Math.sin(s / 41) * Math.sin(s / 27 + u / 60) * (1 - offk * 0.5); // sanfte Hügel und Senken
  if (I.p && I.d < 10) h += featureH(I.p, s, I.du, I.w);
  return h;
}
export const heightAt = groundH;
export const slopeH = groundH;

// ---------- Rails und Boxen in der Jibline (gerade, mit sanftem Einstieg)
let railCache = null;
export function rails() {
  if (railCache) return railCache;
  const p = pathById('jib'), L = [[1440, 14, -4, 'rail'], [1540, 10, 4, 'box'], [1640, 18, -3, 'rail'], [1760, 12, 3, 'box'], [1880, 20, -4, 'rail'], [2000, 12, 4, 'box'], [2120, 24, 0, 'rail']];
  railCache = L.map(([s0, len, du, kind]) => {
    const smid = s0 + len / 2, x = pathX(p, smid) + du, z0 = -s0, z1 = -(s0 + len);
    const top0 = kind === 'box' ? 0.3 : 0.35, top1 = kind === 'box' ? 0.6 : 0.85;
    let y0 = groundH(x, z0) + top0, y1 = groundH(x, z1) + top1, lift = 0;
    for (let k = 1; k < 10; k++) { const t = k / 10, g = groundH(x, z0 + (z1 - z0) * t), y = y0 + (y1 - y0) * t; lift = Math.max(lift, g + 0.25 - y); }
    y0 += lift; y1 += lift;
    return { kind, x, s0, s1: s0 + len, x0: x, y0, z0, x1: x, y1, z1, half: kind === 'box' ? 0.3 : 0.04, tol: kind === 'box' ? 0.6 : 0.45 };
  });
  return railCache;
}
