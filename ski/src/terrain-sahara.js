// SAHARA SURF: eine lange Sandboard-Abfahrt durch fünf Landschaften, Richtung -z (s = -z).
// Dünengebirge (Dünenkämme sind die Schanzen) → Roter Canyon (Schluchten, Plateaus, Drops) → Verlassenes Dorf
// (Gassen, im Sand versunkene Häuser mit Dachsprüngen) → Oase (See, Kanäle, Brücken, Palmen) → Wüstental (große Kicker).
// Physik und Grafik nutzen dieselbe glatte Höhenfunktion (keine Stufen).
import { fbm1, fbm2, hash1, sm, clamp } from './noise.js';
import { makePark } from './fs-park.js';

export const END = 4000;

// ---------- Abschnitte
export const ZONES = [
  { id: 'duenen', name: 'Dünengebirge', s0: -1e9, s1: 1120 },
  { id: 'canyon', name: 'Roter Canyon', s0: 1120, s1: 2020 },
  { id: 'dorf', name: 'Verlassenes Dorf', s0: 2020, s1: 2660 },
  { id: 'oase', name: 'Oase', s0: 2660, s1: 3260 },
  { id: 'tal', name: 'Wüstental', s0: 3260, s1: 1e9 },
];
export const zoneAt = (s) => ZONES.find((z) => s >= z.s0 && s < z.s1);
const band = (s, a, b, r = 60) => sm(clamp((s - a) / r)) * sm(clamp((b - s) / r));
export const wDune = (s) => 1 - sm(clamp((s - 1060) / 70));
export const wCanyon = (s) => band(s, 1100, 2030, 70);
export const wDorf = (s) => band(s, 1990, 2690, 60);
export const wOase = (s) => band(s, 2640, 3290, 60);
export const wTal = (s) => sm(clamp((s - 3230) / 70));

// ---------- Gefälle entlang der Strecke
const SK = [[-1e6, 0.1], [0, 0.12], [30, 0.28], [1060, 0.28], [1140, 0.23], [1980, 0.23], [2060, 0.12], [2620, 0.12], [2700, 0.05], [3220, 0.05], [3300, 0.2], [3880, 0.2], [3960, 0.04], [1e6, 0.03]];
function slopeAt(s) {
  let i = 0; while (SK[i + 1][0] < s) i++;
  const [a, va] = SK[i], [b, vb] = SK[i + 1];
  return va + (vb - va) * sm(clamp((s - a) / (b - a))) + 0.03 * (fbm1(s / 160 + 11) - 0.5);
}
const TB = 5, tab = [0];
export function baseH(s) {
  if (s <= 0) return -0.1 * s + (s < -30 ? 0.45 * (-30 - s) + 90 * sm(clamp((-30 - s) / 220)) : 0);   // die Riesendüne steigt hinter dem Start weiter an
  const i = s / TB, k = Math.floor(i);
  while (tab.length <= k + 1) { const j = tab.length; tab.push(tab[j - 1] - slopeAt((j - 0.5) * TB) * TB); }
  let h = tab[k] + (tab[k + 1] - tab[k]) * (i - k);
  if (s > END + 260) h += s < TAIL0 ? endRise(s) : tailRise(s);   // Talende: Dünen steigen wieder an; hinter der Kuppe liegt an der Leeseite der Freestyle-Park
  return h;
}
const endRise = (s) => 0.25 * (s - END - 260) + 30 * sm(clamp((s - END - 260) / 300));
let TAIL0 = 1e9, QK = null; const qTab = [];
function qAt(s) { let i = 0; while (QK[i + 1][0] < s) i++; const [a, va] = QK[i], [b, vb] = QK[i + 1]; return va + (vb - va) * sm(clamp((s - a) / (b - a))); }
function tailRise(s) {
  const i = s - TAIL0, k = Math.floor(i);
  while (qTab.length <= k + 1) { const j = qTab.length; qTab.push(qTab[j - 1] - qAt(TAIL0 + j - 0.5)); }
  return qTab[k] + (qTab[k + 1] - qTab[k]) * (i - k);
}
const C0 = 40 * (fbm1(3.3) - 0.5) * 2;
export const center = (s) => 40 * (fbm1(s / 700 + 3.3) - 0.5) * 2 + 14 * Math.sin(s / 300) - C0;

// ---------- Fahrlinien
const env = (s, s0, s1, r = 160) => sm(clamp((s - s0) / r)) * sm(clamp((s1 - s) / r));
const kammOff = (s) => -env(s, 100, 1140) * (52 + 14 * Math.sin(s / 150));
// Dune Line: der Sichelkamm zweigt vom Dünenkamm ab, läuft als langer Grat links durchs Dünengebirge und mündet wieder ein
const sichelK = (s) => sm(clamp((s - 170) / 160)) * sm(clamp((1050 - s) / 150));
const sichelU = (s) => -150 + 18 * Math.sin(s / 130 + 0.6);
const sichelOff = (s) => kammOff(s) + (sichelU(s) - kammOff(s)) * sichelK(s);
// Flankenschwung: vom Grat diagonal die Flanke hinunter, dann in Schwüngen durchs Dünental zurück zum Dünenkamm
const flA = (s) => sm(clamp((s - 395) / 115)), flB = (s) => sm(clamp((s - 870) / 90));
const flankeOff = (s) => { const a = flA(s), b = flB(s), v = -100 + 11 * Math.sin((s - 500) / 46); return (sichelOff(s) * (1 - a) + v * a) * (1 - b) + kammOff(s) * b; };
// Wo Linien ineinander übergehen, gleichen sich ihre Dünen an (sonst entsteht an der Grenze eine Stufe)
// Steilkurven nur dort, wo der Flankenschwung weit genug von Sichel- und Dünenkamm entfernt ist (keine Kante an der Grenze)
const flankeBank = (s) => sm(clamp((Math.abs(flankeOff(s) - sichelOff(s)) - 48) / 18)) * sm(clamp((Math.abs(flankeOff(s) - kammOff(s)) - 58) / 18));
const near = (g, d0) => 1 - sm(clamp((g - d0) / 30));   // 1, solange sich zwei Linien (samt Rand) überschneiden
const sichelDunes = (s) => 1 - 0.88 * (1 - near(Math.abs(sichelOff(s) - kammOff(s)), 45));
const flankeDunes = (s) => { const f = flankeOff(s); let v = 0.3; v += (sichelDunes(s) - v) * near(Math.abs(f - sichelOff(s)), 40); return v + (1 - v) * near(Math.abs(f - kammOff(s)), 50); };
export const PATHS = [
  { id: 'duene', name: 'Große Düne', diff: 'blue', s0: -600, s1: 170, off: () => 0, w: () => 46 },
  { id: 'kamm', name: 'Dünenkamm', diff: 'red', s0: 100, s1: 1140, off: kammOff, w: () => 22, dunes: 1 },
  { id: 'welle', name: 'Dünenwelle', diff: 'blue', s0: 100, s1: 1140, off: (s) => env(s, 100, 1140) * (50 + 26 * Math.sin(s / 105)), w: () => 24, dunes: 0.4, bank: 1 },
  { id: 'tor', name: 'Canyon-Tor', diff: 'blue', s0: 1040, s1: 1250, off: () => 0, w: () => 30 },
  { id: 'schlucht', name: 'Schlucht', diff: 'black', s0: 1180, s1: 1990, off: (s) => -env(s, 1180, 1990, 120) * (27 + 6 * Math.sin(s / 80)), w: () => 9, gully: 2.0 },
  { id: 'plateau', name: 'Plateaus', diff: 'red', s0: 1180, s1: 1990, off: (s) => env(s, 1180, 1990, 120) * 29, w: () => 14,
    drops: [[1340, 20], [1560, 24], [1730, 17], [1900, 22]], tables: [{ s: 1450, H: 2.2, Lu: 10, T: 5, Ld: 16, W: 9 }, { s: 1640, H: 3.4, Lu: 13, T: 6, Ld: 20, W: 10 }, { s: 1815, H: 2.8, Lu: 11, T: 5, Ld: 18, W: 9 }] },
  { id: 'dorfein', name: 'Dorfeingang', diff: 'blue', s0: 1940, s1: 2110, off: () => 0, w: () => 34 },
  { id: 'gasse', name: 'Hauptgasse', diff: 'blue', s0: 2060, s1: 2670, off: () => 0, w: () => 9 },
  { id: 'seitengasse', name: 'Seitengasse', diff: 'red', s0: 2080, s1: 2640, off: (s) => -env(s, 2080, 2640, 80) * 30, w: () => 5.5 },
  { id: 'daecher', name: 'Dächer-Line', diff: 'park', s0: 2080, s1: 2640, off: (s) => env(s, 2080, 2640, 80) * 33, w: () => 11,
    tables: [{ s: 2220, H: 2.6, Lu: 11, T: 9, Ld: 15, W: 9, roof: 1 }, { s: 2380, H: 3.4, Lu: 13, T: 10, Ld: 18, W: 9, roof: 1 }, { s: 2540, H: 3.0, Lu: 12, T: 9, Ld: 16, W: 9, roof: 1 }] },
  { id: 'oase', name: 'Oasenweg', diff: 'blue', s0: 2600, s1: 3300, off: (s) => 24 * Math.sin((s - 2600) / 140) * env(s, 2600, 3300, 100), w: () => 20 },
  { id: 'tal', name: 'Wüstental', diff: 'blue', s0: 3220, s1: 6600, off: () => 0, w: (s) => (s > 3880 ? 70 : 26),
    tables: [{ s: 3420, H: 1.8, Lu: 9, T: 4, Ld: 14, W: 8 }, { s: 3600, H: 2.4, Lu: 10, T: 5, Ld: 16, W: 9 }, { s: 3760, H: 2.0, Lu: 9, T: 4, Ld: 15, W: 8 }] },
  { id: 'freestyle', name: 'Freestyle-Line', diff: 'park', s0: 3260, s1: 3900, off: (s) => -env(s, 3260, 3900, 110) * 46, w: () => 20,
    tables: [{ s: 3400, H: 3.0, Lu: 12, T: 7, Ld: 20, W: 10 }, { s: 3540, H: 4.2, Lu: 15, T: 9, Ld: 26, W: 12 }, { s: 3700, H: 5.2, Lu: 17, T: 11, Ld: 30, W: 13 }, { s: 3830, H: 3.6, Lu: 13, T: 8, Ld: 22, W: 11 }] },
  { id: 'roller', name: 'Dünenroller', diff: 'red', s0: 3260, s1: 3900, off: (s) => env(s, 3260, 3900, 110) * 48, w: () => 22,
    hills: [[3380, 2.4, 18], [3480, 2.8, 20], [3590, 3.2, 22], [3700, 2.6, 18], [3800, 3.0, 20]] },
  // Dune Line (am Ende der Liste, damit die bestehenden Linien gleich bleiben)
  { id: 'sichel', name: 'Sichelkamm', diff: 'black', s0: 160, s1: 1060, off: sichelOff, w: () => 9, dunes: sichelDunes,
    lips: [[470, 1.7, 15], [625, 2.3, 17], [770, 2.0, 16], [877, 1.4, 13]] },   // die letzte Lippe ist die Abbruchkante vor dem Drop
  { id: 'flanke', name: 'Flankenschwung', diff: 'red', s0: 380, s1: 960, off: flankeOff, w: () => 12, dunes: flankeDunes, bank: flankeBank,
    hills: [[610, 2.0, 16], [705, 2.5, 18], [800, 2.2, 16]] },
];
export const pathById = (id) => PATHS.find((p) => p.id === id);

// ---------- Desert Freestyle: feste Strecke in Serpentinen an der Leeseite der Düne hinter dem Talende (von der Abfahrt aus nicht zu sehen)
export const PARK = makePark({ xc: center(4880), s0: 4728 });
{
  // Kuppe vor dem Park, danach fällt die Düne so steil ab wie der Park, unten flach
  TAIL0 = PARK.sA - 40; const g0 = endRise(TAIL0 + 0.5) - endRise(TAIL0 - 0.5);
  QK = [[TAIL0, -g0], [PARK.sA - 10, 0], [PARK.sA + 4, 0], [PARK.sA + 30, PARK.slope], [PARK.sB - 20, PARK.slope], [PARK.sB + 40, 0], [PARK.sB + 120, -0.06], [1e9, -0.06]];
  qTab.push(endRise(TAIL0));
  PARK.setBase(baseH, baseH(PARK.sA) - 1);
}
export const pathX = (p, s) => center(s) + p.off(s);

const INFO = { d: 1e9, du: 0, w: 0, p: null };
export function pisteInfo(x, s, out = INFO) {
  if (PARK.inBox(x, s) && PARK.info(x, s, out)) return out;
  return pisteOld(x, s, out);
}
function pisteOld(x, s, out) {
  const u = x - center(s); out.d = 1e9; out.p = null; out.du = 0; out.w = 0; out.t = undefined; out.lx = 1; out.lz = 0;
  for (const p of PATHS) {
    if (s < p.s0 || s > p.s1) continue;
    const w = p.w(s), du = u - p.off(s), d = Math.abs(du) - w;
    if (d < out.d) { out.d = d; out.du = du; out.w = w; out.p = p; }
  }
  return out;
}

// ---------- Oase: See und Bewässerungskanäle mit Brücken
export const LAKE = { s: 2930, u: -110, R: 58, D: 3.0 };
export const CANALS = [2760, 2960, 3140].map((s) => ({ s, w: 2.2, D: 1.3, u0: -56, u1: 90 }));

// ---------- Formen im Sand
function tableH(T, s, du) {
  const a = s - (T.s - T.Lu); if (a < 0 || a > T.Lu + T.T + T.Ld) return 0;
  const wl = 1 - sm(clamp((Math.abs(du) - T.W / 2) / 3.5)); if (wl <= 0) return 0;
  let h;
  if (a < T.Lu) h = T.H * (a / T.Lu) ** 2;
  else if (a < T.Lu + T.T) h = T.H;
  else h = T.H * (0.5 + 0.5 * Math.cos(Math.PI * (a - T.Lu - T.T) / T.Ld));
  return h * wl;
}
/** Windlippe auf dem Grat: flache Luvseite als Absprung, kurze steile Leeseite (natürlicher Kicker) */
function lipH(s, sc, H, L) { const a = s - (sc - L); if (a < 0 || a > L * 1.7) return 0; return a < L ? H * (a / L) ** 2.2 : H * (0.5 + 0.5 * Math.cos(Math.PI * (a - L) / (L * 0.7))); }
function hillH(s, sc, H, L) { const a = (s - sc) / L; if (a < -1 || a > 0.7) return 0; return a < 0 ? H * sm(a + 1) : H * (1 - sm(a / 0.7)); }
/** Plateau mit Drop: das Gefälle wird vor der Kante aufgehoben (flaches Plateau), dann fällt es weich, aber steil ab */
function dropH(s, sd, Lp, slope) {
  const sa = sd - Lp, Ld = 10; if (s < sa || s > sd + Ld) return 0;
  const D = slope * Lp * 0.9;
  if (s <= sd) { const t = (s - sa) / Lp; return slope * Lp * (t < 0.2 ? (t * t) / 0.4 : t - 0.1); }
  return D * (0.5 + 0.5 * Math.cos(Math.PI * (s - sd) / Ld));
}
/** Dünenfeld: schräge Kämme, flach anlaufende Luvseite mit Absprungkante, steile Leeseite zum Landen */
const DUNE_D = 48;
export function duneH(x, s, amp) {
  if (amp <= 0) return 0;
  const u = x - center(s), q = s + 0.28 * u + 7 * Math.sin(u / 37), k = Math.floor(q / DUNE_D), a = q - k * DUNE_D, ac = DUNE_D * 0.7;
  const H = amp * (2.4 + 2.6 * hash1(k * 17 + 5)), ex = 2.2 + 0.6 * hash1(k * 3 + 1);
  return a < ac ? H * (a / ac) ** ex : H * (0.5 + 0.5 * Math.cos(Math.PI * (a - ac) / (DUNE_D - ac)));
}
function bigDuneH(x, s) {
  const u = x - center(s), q = s * 0.55 + u * 0.83 + 38 * Math.sin(u / 140 + s / 260), D = 170, k = Math.floor(q / D), a = q - k * D, ac = D * 0.58;   // Leeseite breiter: höchstens ca. 40°
  const H = 12 + 18 * hash1(k * 31 + 7) * (0.6 + 0.4 * fbm1(u / 300 + k));
  return a < ac ? H * sm(a / ac) ** 1.2 : H * (0.5 + 0.5 * Math.cos(Math.PI * (a - ac) / (D - ac)));
}
function featureH(p, s, du, w) {
  let h = 0;
  if (p.tables) for (const T of p.tables) h += tableH(T, s, du);
  if (p.lips) { const wl = 1 - sm(clamp((Math.abs(du) - 4) / 3)); for (const [sc, H, L] of p.lips) h += lipH(s, sc, H, L) * wl; }
  if (p.hills) { const wl = 1 - sm(clamp((Math.abs(du) - w + 2) / 4)); for (const [sc, H, L] of p.hills) h += hillH(s, sc, H, L) * wl; }
  if (p.drops) { const wl = 1 - sm(clamp((Math.abs(du) - w + 1) / 5)); for (const [sd, Lp] of p.drops) h += dropH(s, sd, Lp, 0.23) * wl; }
  if (p.gully) h += p.gully * clamp(Math.abs(du) / w) ** 2 * env(s, p.s0, p.s1, 120);
  if (p.bank) {
    // Steilkurven: die Außenseite der Kurve ist aufgeschüttet
    const c = (p.off(s + 15) - 2 * p.off(s) + p.off(s - 15)) / 225, b = Math.max(-1.3, Math.min(1.3, c * 420));
    h += Math.max(0, -b * du) * 0.2 * (1 - sm(clamp((Math.abs(du) - w - 4) / 8))) * (typeof p.bank === 'function' ? p.bank(s) : 1);
  }
  return h;
}

// ---------- Dune Line: Sichelkamm als hoher Grat (eigene Geländeschicht, damit die Flanke überall gleich aussieht)
/** Grathöhe über dem Tal: steigt nach der Abzweigung an, wechselt leicht, endet mit einem Drop auf die steile Leeseite */
export function sichelRise(s) {
  if (s < 230 || s > 1010) return 0;
  const up = sm(clamp((s - 230) / 190)), mid = 14 + 2.2 * Math.sin(s / 95) + 1.4 * Math.sin(s / 41 + 1);
  const drop = s < 878 ? 1 : 0.14 + 0.86 * (0.5 + 0.5 * Math.cos(Math.PI * clamp((s - 878) / 34)));   // Abbruchkante bei s = 878
  return mid * up * drop * sm(clamp((1010 - s) / 90));
}
function sichelH(x, s) {
  const R = sichelRise(s); if (R <= 0) return 0;
  const du = x - center(s) - sichelOff(s), d = Math.abs(du), c = 5, F = du < 0 ? 44 : 50;   // links steile Leeseite, rechts lange Flanke ins Dünental
  return R * (1 - sm(clamp((d - c) / F)));
}
/** Sicheldünen (Barchane) und eine Sterndüne abseits der Linien: Hügel mit ausgehöhlter Leeseite und Hörnern */
const SHAPES = [[260, 175, 34, 16, 1], [470, 205, 40, 20, 1], [590, 150, 30, 13, 1], [930, 190, 38, 18, 1], [560, -232, 36, 17, 1], [700, 212, 58, 20, 2]];
function shapeH(x, s) {
  const u = x - center(s); let h = 0;
  for (const [sc, uc, R, H, k] of SHAPES) {
    const a = s - sc, b = u - uc; if (Math.abs(a) > R * 2.2 || Math.abs(b) > R * 2.2) continue;
    if (k === 1) { const m = H * Math.exp(-(a * a + b * b) / (R * R)) - 0.7 * H * Math.exp(-((a - 0.55 * R) ** 2 + b * b * 1.3) / (0.72 * R) ** 2); h += Math.max(0, m); }
    else { const r = Math.hypot(a, b), th = Math.atan2(b, a), arm = sm(clamp(r / (0.8 * R))); h += H * Math.exp(-(r * r) / (R * R)) * (1 - arm * (0.28 - 0.28 * Math.cos(3 * th))) * (1 + 0.18 * arm * Math.cos(5 * th + 1)); }   // Arme erst ab etwas Abstand zur Spitze (keine Spitze im Gelände)
  }
  return h;
}

/** Geländehöhe (im Park: eigenes Gelände, am Rand weich ins normale Gelände).
 *  Im Park gilt für die Physik genau das sichtbare Dreiecksnetz (1,5-m-Raster wie in chunkgen), damit Board und Fahrer
 *  nie im sichtbaren Sand versinken oder darüber schweben. Nur auf den Holzdecks gilt die genaue Deckfläche. */
export function groundH(x, z) {
  const K = PARK.ground(x, -z, false);
  if (!K) return groundOld(x, z);
  if (K.deck > 0 && K.m >= 1) { const w = K.deck, h = K.h; return w >= 1 ? h : h * w + meshH(x, z) * (1 - w); }   // K wird von meshH überschrieben
  return meshH(x, z);
}
const MS = 1.5, MC = new Map();   // Rasterweite wie chunkgen (CH / SEG), Zwischenspeicher der Netzpunkte
function gridH(i, j) {
  const k = i * 131072 + j; let h = MC.get(k);
  if (h === undefined) { if (MC.size > 80000) MC.clear(); h = Math.fround(groundAny(i * MS, j * MS, true)); MC.set(k, h); }
  return h;
}
/** Höhe auf dem sichtbaren Netz: gleiche Dreiecksteilung wie world.js (Diagonale von (i+1, j) nach (i, j+1)) */
export function meshH(x, z) {
  const fi = x / MS, fj = z / MS, i = Math.floor(fi), j = Math.floor(fj), a = fi - i, c = fj - j;
  if (a + c <= 1) { const h00 = gridH(i, j); return h00 + a * (gridH(i + 1, j) - h00) + c * (gridH(i, j + 1) - h00); }
  const h11 = gridH(i + 1, j + 1); return h11 + (1 - a) * (gridH(i, j + 1) - h11) + (1 - c) * (gridH(i + 1, j) - h11);
}
/** sichtbares Gelände (wie groundH, nur unter den Park-Brücken die Schlucht statt des Brückendecks) */
export function groundVis(x, z) { return groundAny(x, z, true); }
function groundAny(x, z, vis) {
  const K = PARK.ground(x, -z, vis);
  if (K && K.m >= 1) return K.h;
  if (!K) return groundOld(x, z);
  const hp = K.h, m = K.m; return groundOld(x, z) * (1 - m) + hp * m;
}
function groundOld(x, z) {
  const s = -z, u = x - center(s);
  let h = baseH(s);
  const I = pisteOld(x, s, INFO), out = Math.min(450, Math.max(0, I.d)), offk = sm(clamp(out / 14));
  const wd = wDune(s), wc = wCanyon(s), wv = wDorf(s), wo = wOase(s), wt = wTal(s);
  // neben den Linien steigt es an: in den Dünen und im Tal sanft, im Canyon als steile Felswand
  h += (0.01 * Math.min(out, 60) ** 1.5 + 0.12 * Math.max(0, out - 60)) * (1 - wc * 0.6);
  if (wc > 0) {
    // Canyonwände in Felsstufen (Simse), Höhe wechselt entlang der Strecke (enge Passagen, offene Weiten), seitliche Schluchten als Kerben
    const Hw = 30 * (0.55 + 0.75 * fbm1(s / 230 + 4)), notch = sm(clamp((fbm1(s / 70 + 9) - 0.62) / 0.12)) * sm(clamp((out - 10) / 10)) * (1 - sm(clamp((out - 70) / 30)));
    const f = sm(clamp((out - 1) / 18)) * 4, st = Math.floor(f) + sm(clamp(((f - Math.floor(f)) - 0.45) / 0.55));
    h += wc * ((Hw * st / 4 + 0.25 * Math.max(0, out - 16)) * (1 - 0.7 * notch) + (fbm2(x / 18, z / 18) - 0.5) * 6 * offk + (fbm2(x / 7, z / 7) - 0.5) * 1.2 * offk);
  }
  const au = Math.abs(u); if (au > 230) { const d = au - 230; h += 0.16 * d + 22 * sm(clamp(d / 120)); }
  h += (fbm2(x / 240, z / 240) - 0.5) * 46 * sm(clamp((out - 30) / 90)) * (1 - wc);
  h += (fbm2(x / 46, z / 46) - 0.5) * (0.4 + 1.8 * offk) * (1 - wc * 0.5);
  // Dünenkämme: auf den Dünenlinien als Schanzen, daneben größer; in Dorf, Oase und Tal nur abseits
  const dn = I.p?.dunes, onAmp = typeof dn === 'function' ? dn(s) : dn ?? (s < 1120 && s > 60 ? 0.3 : 0);
  const amp = wd * sm(clamp((s - 50) / 70)) * (onAmp + (1.35 - onAmp) * offk) + (wt * 0.8 + wo * 0.3 + wv * 0.25) * offk;
  h += duneH(x, s, amp);
  // Riesendünen abseits der Linien (Dünengebirge und Tal): lange, geschwungene Kämme mit weicher Luv- und steiler Leeseite
  const big = (wd * sm(clamp((s - 120) / 120)) + wt * 0.8) * sm(clamp((out - 28) / 75)) * (1 - wc);   // erst weiter weg von den Linien, weich ansteigend
  if (big > 0.01) h += bigDuneH(x, s) * big;
  if (wd > 0 && s > 150 && s < 1100) {
    h += sichelH(x, s);
    const away = sm(clamp((out - 14) / 30)); if (away > 0) h += shapeH(x, s) * away * wd;
  }
  if (I.p && I.d < 10) h += featureH(I.p, s, I.du, I.w);
  // Oase: See (flache Ufer) und Kanäle; auf der Linie selbst führen Brücken drüber
  if (wo > 0) {
    const dl = Math.hypot(u - LAKE.u, (s - LAKE.s) * 0.8) / LAKE.R;
    if (dl < 1.9) h = Math.min(h, lakeLevel() + 0.5 - LAKE.D * (1 - Math.min(1, dl) ** 2) + Math.max(0, dl - 1) ** 1.6 * 9);   // flache Ufer, sanft ansteigend
    for (const C of NOCANAL ? [] : CANALS) {
      const ds = Math.abs(s - C.s); if (ds > C.w + 1.5 || u < C.u0 - 4 || u > C.u1 + 4) continue;
      const onP = I.p?.id === 'oase' ? sm(clamp((Math.abs(I.du) - I.w - 0.3) / 1.2)) : 1, endk = sm(clamp((u - C.u0 + 4) / 4)) * sm(clamp((C.u1 + 4 - u) / 4));
      h -= C.D * (ds < C.w ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (ds - C.w) / 1.5)) * onP * endk;
    }
  }
  return h;
}
let LL = null;
/** Wasserspiegel des Sees: knapp unter dem tiefsten Ufer, damit der See nirgends überläuft */
export function lakeLevel() {
  if (LL != null) return LL;
  LL = Infinity;
  for (let k = 0; k < 72; k++) for (const r of [0.98, 1.08, 1.18, 1.3, 1.5, 1.9]) { const a = (k / 72) * Math.PI * 2, s = LAKE.s + Math.sin(a) * LAKE.R * r / 0.8, x = center(s) + LAKE.u + Math.cos(a) * LAKE.R * r; LL = Math.min(LL, groundNoLake(x, -s)); }
  LL -= 0.6; return LL;
}
let NOCANAL = false;
function groundNoLake(x, z) { const sv = LAKE.R; LAKE.R = 0; NOCANAL = true; const h = groundH(x, z); LAKE.R = sv; NOCANAL = false; return h; }
export const heightAt = groundH;
export const slopeH = groundH;

// ---------- Natürliche Rails: umgestürzte Palmstämme in der Oase; im Freestyle-Park Holzboxen und Eisenrohre (schräg zur Bahn)
let railCache = null;
export function rails() {
  if (railCache) return railCache;
  const L = [['oase', 2850, 14, -6, 'rail', true], ['oase', 3050, 16, 5, 'rail', true]];
  railCache = L.map(([id, s0, len, du, kind, log]) => {
    const p = pathById(id), x = pathX(p, s0 + len / 2) + du, z0 = -s0, z1 = -(s0 + len);
    let y0 = groundH(x, z0) + 0.35, y1 = groundH(x, z1) + 0.8, lift = 0;
    for (let k = 1; k < 10; k++) { const t = k / 10, g = groundH(x, z0 + (z1 - z0) * t), y = y0 + (y1 - y0) * t; lift = Math.max(lift, g + 0.25 - y); }
    y0 += lift; y1 += lift;
    return { kind, log, x, s0, s1: s0 + len, x0: x, y0, z0, x1: x, y1, z1, half: 0.04, tol: 0.5 };
  });
  for (const [t0, len, kind, v, half] of PARK.railDefs) {
    const A0 = PARK.at(t0, v), A1 = PARK.at(t0 + len, v);
    let y0 = groundH(A0.x, A0.z) + 0.3, y1 = groundH(A1.x, A1.z) + (kind === 'box' ? 0.45 : 0.6), lift = 0;
    for (let k = 1; k < 10; k++) { const t = k / 10, x = A0.x + (A1.x - A0.x) * t, z = A0.z + (A1.z - A0.z) * t, y = y0 + (y1 - y0) * t; lift = Math.max(lift, groundH(x, z) + 0.25 - y); }
    y0 += lift; y1 += lift;
    railCache.push({ kind, log: false, park: true, t0, t1: t0 + len, v, x0: A0.x, y0, z0: A0.z, x1: A1.x, y1, z1: A1.z, half, tol: kind === 'box' ? half + 0.45 : 0.6 });
  }
  return railCache;
}
