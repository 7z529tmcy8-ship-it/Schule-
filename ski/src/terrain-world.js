// WHITEOUT 2.0 – Open World „Beyond the Peaks“: eine zusammenhängende Bergregion mit drei Gebieten.
// Mitte: Sky Resort (Himmelshorn, Gravity Snowpark, Resort Lärchenhof). Westen: Ice Kingdom (Gletscher, Eisschlucht,
// Eisbruch). Osten: The Dam (Stausee zwischen zwei Massiven, Bogenstaumauer, Kraftwerk, Gebirgsfluss).
// Koordinaten: x quer, s = -z talwärts. Das Gelände ist eine echte 2D-Landschaft: drei Täler, dazwischen Grate mit
// Pässen, einzelne Gipfel. Fahrrouten sind Kurven auf der Karte, die das Gelände unter sich glätten. Bauplätze werden
// eingeebnet, Damm, See und Fluss sind Teil derselben Höhenfunktion (Physik = Optik).
import { fbm1, fbm2, vnoise2, hash1, sm, clamp } from './noise.js';

export const END = 1e9;   // offene Welt: kein Ziel
export const WORLD = { x0: -1750, x1: 1750, s0: -700, s1: 3200 };

// ---------- Täler: Bodenhöhe entlang s, Achse, Breite
function slopeTable(top, sTop, K) {
  const TB = 5, s0 = -900, n = Math.ceil((3600 - s0) / TB), tab = new Float32Array(n + 2);
  const sl = (s) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] < s) i++; const [a, va] = K[i], [b, vb] = K[i + 1]; return va + (vb - va) * sm(clamp((s - a) / (b - a))); };
  tab[0] = 0; for (let j = 1; j < tab.length; j++) tab[j] = tab[j - 1] - sl(s0 + (j - 0.5) * TB) * TB;
  const k0 = (sTop - s0) / TB, off = top - (tab[Math.floor(k0)] + (tab[Math.floor(k0) + 1] - tab[Math.floor(k0)]) * (k0 - Math.floor(k0)));
  return (s) => { const f = clamp((s - s0) / TB, 0, tab.length - 1.001), k = Math.floor(f); return tab[k] + (tab[k + 1] - tab[k]) * (f - k) + off; };
}
const V = {
  sky: { F: slopeTable(2700, 0, [[-900, 0.42], [-200, 0.36], [0, 0.32], [200, 0.29], [900, 0.25], [1550, 0.29], [1780, 0.07], [2120, 0.25], [2650, 0.1], [3600, 0.08]]),
    cx: (s) => 30 * Math.sin(s / 700) + 120 * sm(clamp((s - 650) / 250)) * (1 - sm(clamp((s - 1550) / 250))), W: (s) => 250 - 60 * sm(clamp((s - 600) / 600)) + 90 * sm(clamp((s - 1650) / 200)) * (1 - sm(clamp((s - 2200) / 200))) },
  ice: { F: slopeTable(2560, 0, [[-900, 0.3], [-300, 0.24], [0, 0.2], [1300, 0.21], [1650, 0.3], [3600, 0.2]]),
    cx: (s) => -1000 + 55 * Math.sin(s / 480), W: (s) => 250 - 40 * sm(clamp((s - 500) / 400)) },
  dam: { F: slopeTable(2580, 0, [[-900, 0.34], [0, 0.3], [700, 0.28], [1040, 0.25], [1100, 0.0], [1690, 0.0], [1700, 1.45], [1762, 1.45], [1772, 0.2], [2700, 0.12], [3600, 0.08]]),
    gorge: 1, cx: (s) => 990 + 45 * Math.sin(s / 600 + 0.6), W: (s) => 210 - 170 * sm(clamp((s - 1600) / 85)) * (1 - sm(clamp((s - 1790) / 120))) - 20 * sm(clamp((s - 1800) / 300)) },
};
function trench(v, x, s) {
  const W = v.W(s), d = Math.abs(x - v.cx(s));
  if (d < W) { const q = d / W; return v.F(s) + 0.12 * W * q * q; }
  // Talflanke: unten flach auslaufend, in der Mitte am steilsten (≈ 40°), oben eine breite Schulter statt einer Wand
  const e = d - W, g = v.gorge ? 1 + 1.6 * sm(clamp((s - 1630) / 50)) * sm(clamp((1820 - s) / 60)) : 1;
  return v.F(s) + 0.12 * W + (205 * sm(clamp(e / 430)) + 0.11 * e) * g;
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const gauss = (x, s, cx, cs, r) => Math.exp(-((x - cx) ** 2 + (s - cs) ** 2) / (r * r));

// ---------- Gipfel mit eigenen Silhouetten
const PEAKS = [
  // Steigung der Flanken ist begrenzt (H/R klein genug): Gipfel mit Graten und Schultern statt hochgezogener Wände
  // Himmelshorn: dreikantige Pyramide mit Graten, steht hinter dem Resort (Wahrzeichen Sky Resort)
  { x: -60, s: -780, H: 780, R: 780, kind: 'horn', ridges: 3, rot: 0.4, sub: [[0.9, 0.5, 0.35]] },
  // Eisnadel zwischen Resort und Gletscher
  { x: -560, s: 640, H: 380, R: 430, kind: 'horn', ridges: 5, rot: 1.1 },
  // Eiskuppel: breiter Firndom über dem Gletscher
  { x: -1080, s: -420, H: 560, R: 760, kind: 'dome' },
  // Staumassiv am Westufer: gerundeter Rücken mit Felsbändern; Wächter am Ostrand
  { x: 600, s: 1330, H: 230, R: 290, kind: 'horn', ridges: 4, rot: 0.9 },
  { x: 1780, s: 1460, H: 620, R: 600, kind: 'horn', ridges: 5, rot: 0.2, sub: [[2.4, 0.55, 0.4]] },
  // Ostturm und Nordrücken im Hintergrund der Welt
  { x: 1000, s: -560, H: 700, R: 720, kind: 'horn', ridges: 3, rot: 2.0, sub: [[4.1, 0.5, 0.4]] },
  { x: 420, s: -300, H: 360, R: 460, kind: 'ridge', rot: 0.3 },
  { x: -1700, s: 1000, H: 560, R: 620, kind: 'horn', ridges: 4, rot: 0.7 },
  { x: 1650, s: 2350, H: 520, R: 560, kind: 'horn', ridges: 4, rot: 1.6, sub: [[3.6, 0.5, 0.45]] },
  { x: -1500, s: 2420, H: 440, R: 520, kind: 'dome' },
];
function peakH(P, x, s) {
  const dx = x - P.x, ds = s - P.s, r = Math.hypot(dx, ds); if (r > P.R) return 0;
  const t = 1 - r / P.R, a = Math.atan2(ds, dx);
  if (P.kind === 'dome') return P.H * t * t * (3 - 2 * t) * 0.9 * (0.92 + 0.08 * fbm1(a * 2 + P.x * 0.01));
  if (P.kind === 'ridge') { const c = Math.cos(P.rot), sn = Math.sin(P.rot), u = (dx * c + ds * sn) / P.R, v = (-dx * sn + ds * c) / P.R, q = Math.max(0, 1 - Math.abs(v) * 1.05 - u * u); return P.H * q * q * (3 - 2 * q) * (0.8 + 0.2 * fbm1(u * 4 + 7)); }
  // Horn: Grate (Arêtes) laufen vom Gipfel herab, dazwischen Flanken; Fuß weich, Gipfel ≤ ca. 55°
  const fr = sm(clamp(r / (P.R * 0.14))), rid = Math.abs(Math.cos(((a + P.rot) * P.ridges) / 2)) ** 2, wob = fbm1(a * 1.7 + P.s * 0.003);
  const crag = 1 - Math.abs(2 * vnoise2(x / (P.R * 0.2) + P.x * 0.001, s / (P.R * 0.2)) - 1);   // Felsrippen und Rinnen in den Flanken
  let e = P.H * t ** 1.45 * (0.86 + (0.2 * rid + 0.12 * wob - 0.12) * fr) + P.H * 0.05 * Math.sqrt(t) * (crag - 0.5) * fr;
  // Vorgipfel: Schulter an einem Grat
  if (P.sub) for (const [ang, dd, hh] of P.sub) { const sx = P.x + Math.cos(ang) * P.R * dd, ss = P.s + Math.sin(ang) * P.R * dd, q = 1 - Math.hypot(x - sx, s - ss) / (P.R * 0.32); if (q > 0) e = Math.max(e, P.H * hh * q ** 1.4 + P.H * (1 - dd) ** 1.45 * 0.6); }
  return e;
}
// Gestaffelte Gebirgsketten jenseits der Welt: drei Ketten in wachsender Entfernung, jede mit eigenen Gipfeln;
// nach Süden öffnet sich zuerst ein großes Haupttal, die Ketten stehen erst dahinter.
const RANGES = [{ D: 700, A: 480, Wd: 700, L: 1000 }, { D: 1550, A: 880, Wd: 900, L: 1200 }, { D: 2550, A: 1300, Wd: 1100, L: 1400 }];
function rangeH(eo, x, s) {
  let best = 0;
  for (let k = 0; k < RANGES.length; k++) {
    const G = RANGES[k], u = Math.abs(eo - G.D) / G.Wd; if (u >= 1) continue;
    const pm = sm(clamp((fbm2(x / G.L + k * 7.1, s / G.L - k * 3.3, 2) - 0.25) / 0.55));   // Gipfel und Scharten entlang der Kette
    const jg = 1 - Math.abs(2 * vnoise2(x / (G.L * 0.35) + k * 5, s / (G.L * 0.35)) - 1);       // Felszacken auf dem Kamm
    const hgt = G.A * (0.45 + 0.6 * pm + 0.12 * jg * jg) * (1 - u) ** 1.3;
    best = best + Math.max(0, hgt - best) * 0.85;   // weiche Maximum-Bildung: Ketten bleiben als eigene Silhouetten lesbar
  }
  return best;
}
export const HAUPT = { s: 3950, D: 780, W: 1000 };   // Haupttal im Süden, quer zu den drei Tälern

// ---------- Makro-Gelände (ohne Routen, Bauplätze, Wasser)
/** Eisbruch: Stufen am Kopf des Eistals (Abstand L, Absatzhöhe bis ca. 30 m) */
export const FALL = { s0: 40, L: 55 };
export const WL_DAM = Math.round(V.dam.F(1400) - 2.5);   // Wasserspiegel Stausee
export const LAKE = { x: 985, s: 1405, rx: 155, rs: 330, D: 18 };
export const DAM = { cx: 975, cs: 1885, R: 182, crest0: WL_DAM + 22, crest1: WL_DAM + 9, half: 7, a0: -2.35, a1: -0.45 };
// Seitental westlich der Mauer: vom Seeufer über einen Sattel steil hinunter ins Tal unter dem Damm (Route Druckleitung)
const CORR = { pts: [[745, 1600], [662, 1700], [622, 1840], [680, 1960], [740, 2080], [840, 2210]], h0: WL_DAM + 8, grade: 0.42, w: 22 };
function corridorH(x, s) {
  let best = 1e9, along = 0, acc = 0;
  for (let i = 0; i < CORR.pts.length - 1; i++) {
    const [ax, as] = CORR.pts[i], bx = CORR.pts[i + 1][0] - ax, bs = CORR.pts[i + 1][1] - as, l = Math.hypot(bx, bs), u = clamp(((x - ax) * bx + (s - as) * bs) / (l * l)), d = Math.hypot(x - ax - bx * u, s - as - bs * u);
    if (d < best) { best = d; along = acc + u * l; } acc += l;
  }
  if (best > 260) return 1e9;
  return Math.max(CORR.h0 - CORR.grade * Math.max(0, along - 40), V.dam.F(s) + 4) + Math.max(0, best - CORR.w) * 1.4;
}
function regionW(x, s, out) {
  const a = trench(V.sky, x, s), b = trench(V.ice, x, s), c = trench(V.dam, x, s), m = Math.min(a, b, c);
  const ea = Math.exp((m - a) / 30), eb = Math.exp((m - b) / 30), ec = Math.exp((m - c) / 30), t = ea + eb + ec;
  out.sky = ea / t; out.ice = eb / t; out.dam = ec / t; out.a = a; out.b = b; out.c = c; return out;
}
const RW = { sky: 0, ice: 0, dam: 0, a: 0, b: 0, c: 0 };
export function macroH(x, s) {
  regionW(x, s, RW);
  let h = smin(smin(RW.a, RW.b, 90), RW.c, 90);
  // Pässe zwischen den Tälern
  h -= 190 * gauss(x, s, -560, 2080, 260) + 120 * gauss(x, s, -470, 230, 230) + 230 * gauss(x, s, 470, 2120, 300) + 120 * gauss(x, s, 430, 380, 250);
  // Weltrand: Sockel und gestaffelte Ketten (Norden, Osten, Westen); im Süden zuerst das Haupttal, dahinter Ketten
  const ex = Math.max(0, Math.abs(x) - 1450), es = Math.max(0, WORLD.s0 + 250 - s), eb = Math.max(0, s - (HAUPT.s + 350));
  const eo = Math.hypot(ex, es, eb);
  if (eo > 0) h += 200 * sm(clamp(eo / 700)) + rangeH(eo, x, s) + (fbm2(x / 300, s / 300) - 0.5) * 60 * sm(clamp(eo / 400));
  const hv = Math.abs(s - HAUPT.s) / HAUPT.W; if (hv < 1) h -= HAUPT.D * sm(1 - hv);
  let pk = 0; for (const P of PEAKS) pk += peakH(P, x, s);
  if (pk > 0) h += pk * (0.9 + 0.2 * fbm2(x / 70 + 5, s / 70)) + (1 - Math.abs(2 * fbm2(x / 40, s / 40) - 1)) * Math.min(30, pk * 0.08);
  if (s > 1450 && s < 2350 && x > 380 && x < 1000) h = smin(h, corridorH(x, s), 30);
  // Gletscher: Eisbruch-Stufen am Kopf des Eistals (Wahrzeichen Ice Kingdom)
  const fall = RW.ice * gauss(x, s, -1120, 120, 230);
  if (fall > 0.02) { const u = (s - FALL.s0) / FALL.L + 0.6 * fbm1(x / 70 + 3), fr = u - Math.floor(u); h += fall * 2.2 * 15 * (fr - sm(clamp((fr - 0.75) / 0.25))); }
  // Felsiges Detail auf hohen, steilen Flanken; glatte Gletscher und Täler
  const floor = Math.min(RW.a, RW.b, RW.c), hi = sm(clamp((h - floor - 25) / 160));
  const glacier = RW.ice * (1 - hi);
  // Felsrippen und Rinnen nur dezent; große, ruhige Formen statt Oberflächenrauschen
  const rid = 1 - Math.abs(2 * fbm2(x / 210, s / 210) - 1);
  const rid2 = 1 - Math.abs(2 * fbm2(x / 70 + 3, s / 70 - 2) - 1);
  h += (rid * rid - 0.35) * 22 * hi + (rid2 * rid2 - 0.35) * 7 * hi * (1 - glacier) + (fbm2(x / 260, s / 260) - 0.5) * 36 * (1 - glacier * 0.7) + (fbm2(x / 46, s / 46) - 0.5) * (2 + 3 * hi) * (1 - glacier * 0.6);
  return h;
}

// ---------- Fahrrouten
// pts: Kontrollpunkte [x, s]; w: halbe Breite; fix: feste Höhen zwischen Kontrollpunkten {a, b, h0, h1}; feat: Formen
const R = (id, name, diff, region, w, pts, o = {}) => ({ id, name, diff, region, w, pts, ...o });
function damPt(a) { return [DAM.cx + Math.cos(a) * DAM.R, DAM.cs + Math.sin(a) * DAM.R]; }
export const PATHS = [
  // ===== Sky Resort
  R('gipfel', 'Himmelshorn-Gipfel', 'blue', 'sky', 40, [[-10, -40], [10, 40], [20, 150]], { blend: 30 }),
  R('panorama', 'Panorama', 'blue', 'sky', 30, [[20, 150], [-40, 330], [40, 540], [-10, 740], [60, 930], [30, 1120], [-30, 1320], [0, 1500], [-30, 1650], [10, 1780]], { blend: 26,
    tables: [{ t: 640, H: 2.6, Lu: 12, T: 6, Ld: 20, W: 11 }, { t: 1060, H: 3.4, Lu: 14, T: 8, Ld: 24, W: 12 }] }),
  R('grat', 'Gratabfahrt', 'red', 'sky', 17, [[20, 150], [-150, 260], [-225, 470], [-170, 690], [-195, 900], [-150, 1150], [-105, 1390], [-85, 1600], [-50, 1770]], { blend: 20 }),
  R('parkein', 'Parkeinfahrt', 'blue', 'sky', 22, [[60, 930], [180, 990], [230, 1060]]),
  R('slopestyle', 'Gravity Slopestyle', 'park', 'sky', 19, [[230, 1060], [250, 1180], [225, 1300], [280, 1420], [262, 1540], [180, 1660], [70, 1760]], {
    tables: [{ t: 148, H: 2.5, Lu: 10, T: 4, Ld: 15, W: 9 }, { t: 205, H: 3.6, Lu: 14, T: 8, Ld: 22, W: 11 }, { t: 345, H: 5.0, Lu: 17, T: 9, Ld: 28, W: 12 }],
    rails: [[30, 16, -5, 'box'], [130, 20, 4, 'rail'], [280, 22, -4, 'rail'], [440, 18, 5, 'box']], bank: 1 }),
  R('bigair', 'Big Air', 'park', 'sky', 22, [[230, 1060], [262, 1160], [300, 1270], [312, 1400], [292, 1500], [262, 1560]], {
    tables: [{ t: 200, H: 9, Lu: 26, T: 16, Ld: 56, W: 16 }], minG: 0.16 }),
  R('pipe', 'Superpipe', 'park', 'sky', 15, [[180, 990], [140, 1090], [128, 1250], [135, 1400], [100, 1560], [40, 1700]], { pipe: { t0: 60, t1: 430, D: 5.6, W: 18 } }),
  R('dorf', 'Dorfstraße', 'blue', 'sky', 13, [[10, 1780], [30, 1870], [75, 1965], [70, 2075]], { road: 1, blend: 14 }),
  R('daecher', 'Dächer-Line', 'park', 'sky', 9, [[-50, 1770], [-95, 1860], [-100, 1950], [-60, 2060], [0, 2110]], {
    tables: [{ t: 95, H: 3.0, Lu: 12, T: 10, Ld: 16, W: 9, roof: 1 }, { t: 205, H: 3.4, Lu: 13, T: 11, Ld: 18, W: 9, roof: 1 }], blend: 12 }),
  R('tal', 'Talabfahrt', 'blue', 'sky', 26, [[70, 2075], [0, 2110], [60, 2290], [-20, 2480], [40, 2700], [10, 2950]]),
  // ===== Ice Kingdom
  R('pass', 'Gletscherpass', 'blue', 'ice', 20, [[10, 40], [-200, 110], [-430, 200], [-650, 290], [-850, 360], [-960, 440]], { lin: 1, carve: 140, blend: 22 }),
  R('eisfeld', 'Eisfeld', 'blue', 'ice', 34, [[-960, 440], [-900, 660], [-1010, 900], [-930, 1150], [-990, 1400], [-1000, 1560]], { blend: 30 }),
  R('schlucht', 'Eisschlucht', 'red', 'ice', 12, [[-960, 440], [-1120, 570], [-1190, 800], [-1135, 1050], [-1185, 1290], [-1080, 1500], [-1000, 1560]], { walls: 24, blend: 10,
    hills: [[300, 1.6, 14], [620, 2.0, 16], [900, 1.8, 14]] }),
  R('moraene', 'Moränenweg', 'blue', 'ice', 22, [[-1000, 1560], [-860, 1780], [-620, 2040], [-340, 2290], [-90, 2470], [-20, 2480]], { lin: 1, carve: 140 }),
  // ===== The Dam
  R('ostflanke', 'Ostflanke', 'red', 'dam', 22, [[20, 150], [200, 210], [420, 330], [640, 430], [830, 500], [960, 560], [1005, 620]], { lin: 1, carve: 140, blend: 22 }),
  // Uferstraße am Ostufer, dann über die Krone der Bogenstaumauer (Punkte 5–8 liegen auf dem Bogen)
  R('ufer', 'Uferstraße', 'blue', 'dam', 7, [[1005, 620], [1060, 800], [1110, 1000], [1192, 1220], [1200, 1450], [1172, 1620], damPt(-0.62), damPt(-1.05), damPt(-1.6), damPt(-2.1), [838, 1748]], { road: 1, blend: 12,
    fix: [{ a: 0, b: 5, h0: null, h1: WL_DAM + 25 }, { a: 5, b: 6, h0: WL_DAM + 25, h1: null }, { a: 6, b: 9, h0: null, h1: null, hard: 1 }, { a: 9, b: 10, h0: null, h1: DAM.crest1 - 0.5 }] }),
  R('kraftwerk', 'Kraftwerksweg', 'red', 'dam', 9, [[838, 1748], [812, 1820], [830, 1900], [880, 1980], [915, 2060], [925, 2120]], { road: 1, blend: 12, gallery: [25, 105], lin: 1 }),
  R('druck', 'Druckleitung', 'red', 'dam', 15, [[1005, 620], [960, 800], [900, 980], [800, 1180], [788, 1420], [745, 1600], [662, 1700], [625, 1840], [680, 1960], [740, 2080], [840, 2210], [930, 2280]], {
    fix: [{ a: 0, b: 5, h0: null, h1: WL_DAM + 9 }],
    tables: [{ t: 1255, H: 3.0, Lu: 13, T: 6, Ld: 20, W: 10 }, { t: 1365, H: 3.6, Lu: 14, T: 8, Ld: 22, W: 11 }], blend: 16 }),
  R('fluss', 'Flusstal', 'blue', 'dam', 22, [[925, 2120], [930, 2280], [975, 2420], [1060, 2520], [1050, 2700], [1000, 2950]]),
  R('kraftstrasse', 'Kraftwerksstraße', 'blue', 'dam', 12, [[10, 1780], [180, 1805], [360, 1950], [520, 2080], [700, 2170], [840, 2210]], { lin: 1, carve: 140, road: 1, blend: 14 }),
];
// Fluss unter der Staumauer
export const RIVER = [[880, 1760], [905, 1880], [945, 2000], [985, 2150], [1010, 2300], [1015, 2420], [985, 2560], [990, 2750], [1010, 3000]];

// ---------- Lifte (Talstation → Bergstation)
export const LIFTS = [
  { id: 'skygondel', name: 'Himmelshorn-Gondel', kind: 'gondola', a: [98, 2098], b: [70, 20], start: 'gipfel' },
  { id: 'parklift', name: 'Park-Sessellift', kind: 'chair', a: [252, 1628], b: [292, 1028], start: 'park' },
  { id: 'eisgondel', name: 'Gletschergondel', kind: 'gondola', a: [-48, 2072], b: [-1062, 398], start: 'eis' },
  { id: 'dammgondel', name: 'Staumauerbahn', kind: 'gondola', a: [1090, 2470], b: [1060, 640], start: 'stausee' },
];

// ---------- Startpunkte (Schnellreise)
export const STARTS = [
  { id: 'gipfel', name: 'Himmelshorn', region: 'sky', path: 'gipfel', t: 25, known: 1 },
  { id: 'park', name: 'Gravity Snowpark', region: 'sky', path: 'parkein', t: 60 },
  { id: 'dorf', name: 'Lärchenhof', region: 'sky', path: 'dorf', t: 20, known: 1 },
  { id: 'eis', name: 'Gletscherstation', region: 'ice', path: 'eisfeld', t: 20 },
  { id: 'schlucht', name: 'Eisschlucht', region: 'ice', path: 'schlucht', t: 40 },
  { id: 'stausee', name: 'Stausee', region: 'dam', path: 'ufer', t: 30 },
  { id: 'mauer', name: 'Staumauer', region: 'dam', path: 'ufer', t: 820 },
  { id: 'fluss', name: 'Flusstal', region: 'dam', path: 'fluss', t: 30 },
];
export const REGIONS = { sky: { name: 'Sky Resort', top: 'gipfel' }, ice: { name: 'Ice Kingdom', top: 'eis' }, dam: { name: 'The Dam', top: 'stausee' } };

// ---------- Routen vorbereiten: glatte Mittellinie, Länge, Höhenprofil, Suchgitter
const STEP = 2.5, GRID = 48, BL = 22;
function catmull(pts) {
  const out = [], P = pts.map(([x, s]) => [x, -s]);
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(2, Math.ceil(L / STEP));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), k === 0 ? i : -1]);
    }
  }
  const l = P[P.length - 1]; out.push([l[0], l[1], P.length - 1]); return out;
}
const smoothArr = (a, r) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { let s = 0, n = 0; for (let k = Math.max(0, i - r); k <= Math.min(a.length - 1, i + r); k++) { s += a[k]; n++; } o[i] = s / n; } return o; };
const cells = new Map(), ck = (i, j) => i * 4096 + j;
function prep() {
  PATHS.forEach((p, pi) => {
    const c = catmull(p.pts), n = c.length;
    p.x = new Float32Array(n); p.z = new Float32Array(n); p.t = new Float32Array(n); p.ctl = [];
    for (let i = 0; i < n; i++) { p.x[i] = c[i][0]; p.z[i] = c[i][1]; p.t[i] = i ? p.t[i - 1] + Math.hypot(p.x[i] - p.x[i - 1], p.z[i] - p.z[i - 1]) : 0; if (c[i][2] >= 0) p.ctl[c[i][2]] = i; }
    p.len = p.t[n - 1]; p.blendW = p.blend ?? BL; if (p.lin) p.fix = [{ a: 0, b: p.pts.length - 1, h0: null, h1: null }];
    // Höhenprofil: Makro entlang der Mittellinie, kräftig geglättet; Anschlüsse an andere Routen übernehmen deren Höhe
    let h = new Float32Array(n); for (let i = 0; i < n; i++) h[i] = macroH(p.x[i], -p.z[i]);
    h = smoothArr(smoothArr(h, 14), 14);
    // nie bergauf: Gefälle mindestens 2,5 %, Kuppen werden flach eingeschnitten
    if (!p.lin) { for (let i = 1; i < n; i++) h[i] = Math.min(h[i], h[i - 1] - (p.minG ?? 0.025) * (p.t[i] - p.t[i - 1])); h = smoothArr(h, 5); }
    p.h = h;
  });
  { const u = PATHS.find((p) => p.id === 'ufer'); u.fix[2].h0 = damCrest(-0.62); u.fix[2].h1 = damCrest(-2.1); u.fix[1].h1 = damCrest(-0.62); u.fix[3].h0 = damCrest(-2.1); }
  // feste Höhen (Straßen, Mauerkrone, gleichmäßige Übergänge); null = Höhe an diesem Punkt übernehmen
  const fixAll = () => { for (const p of PATHS) if (p.fix) for (const F of p.fix) { const a = p.ctl[F.a], b = p.ctl[F.b], h0 = F.h0 ?? p.h[a], h1 = F.h1 ?? p.h[b]; for (let i = a; i <= b; i++) p.h[i] = h0 + (h1 - h0) * (p.t[i] - p.t[a]) / (p.t[b] - p.t[a] || 1); } };
  // Anschlusshöhen: ein Start übernimmt die Höhe der Route, von der er abzweigt; ein Ende nur, wenn es mitten in eine Route mündet
  const connect = () => { for (const p of PATHS) for (const end of [0, 1]) {
    const i = end ? p.x.length - 1 : 0, q = PATHS.find((o) => o !== p && nearOn(o, p.x[i], p.z[i]) < 3 && (!end || projT(o, p.x[i], p.z[i]) > 6));
    if (!q) continue; const d = profAt(q, projT(q, p.x[i], p.z[i])) - p.h[i], N = Math.min(p.x.length, 40);
    for (let k = 0; k < N; k++) { const j = end ? p.x.length - 1 - k : k; p.h[j] += d * (1 - sm(k / N)); }
  } };
  connect(); fixAll(); connect(); fixAll();
  for (const p of PATHS) if (p.fix) { const raw = p.h, sm2 = smoothArr(raw, 8); for (let i = 0; i < raw.length; i++) { let hard = false; for (const F of p.fix) if (F.hard && i >= p.ctl[F.a] + 8 && i <= p.ctl[F.b] - 8) hard = true; if (!hard) raw[i] = sm2[i]; } }
  connect();
  PATHS.forEach((p, pi) => {
    const pad = p.w + Math.max(p.blendW, p.carve ?? 0) + 4;
    for (let i = 0; i < p.x.length - 1; i++) {
      const x0 = Math.min(p.x[i], p.x[i + 1]) - pad, x1 = Math.max(p.x[i], p.x[i + 1]) + pad, z0 = Math.min(p.z[i], p.z[i + 1]) - pad, z1 = Math.max(p.z[i], p.z[i + 1]) + pad;
      for (let gi = Math.floor(x0 / GRID); gi <= Math.floor(x1 / GRID); gi++) for (let gj = Math.floor(z0 / GRID); gj <= Math.floor(z1 / GRID); gj++) {
        const k = ck(gi + 2048, gj + 2048); let L = cells.get(k); if (!L) cells.set(k, L = []); L.push(pi, i);
      }
    }
  });
}
function nearOn(p, x, z) { let best = 1e9; for (let i = 0; i < p.x.length - 1; i++) { const d = segD(p, i, x, z); if (d < best) best = d; } return best; }
function segD(p, i, x, z) { const ax = p.x[i], az = p.z[i], bx = p.x[i + 1] - ax, bz = p.z[i + 1] - az, l2 = bx * bx + bz * bz || 1, u = clamp(((x - ax) * bx + (z - az) * bz) / l2); return Math.hypot(x - ax - bx * u, z - az - bz * u); }
function projT(p, x, z) { let best = 1e9, bt = 0; for (let i = 0; i < p.x.length - 1; i++) { const ax = p.x[i], az = p.z[i], bx = p.x[i + 1] - ax, bz = p.z[i + 1] - az, l2 = bx * bx + bz * bz || 1, u = clamp(((x - ax) * bx + (z - az) * bz) / l2), d = Math.hypot(x - ax - bx * u, z - az - bz * u); if (d < best) { best = d; bt = p.t[i] + u * (p.t[i + 1] - p.t[i]); } } return bt; }
function idxAt(p, t) { let lo = 0, hi = p.t.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.t[m] <= t) lo = m; else hi = m; } return lo; }
export function profAt(p, t) { t = clamp(t, 0, p.len); const i = idxAt(p, t), f = (t - p.t[i]) / ((p.t[i + 1] - p.t[i]) || 1); return p.h[i] + (p.h[i + 1] - p.h[i]) * clamp(f); }
/** Position und Richtung auf einer Route bei Länge t */
export function pose(p, t, out = {}) {
  t = clamp(t, 0, p.len); const i = idxAt(p, t), j = Math.min(p.x.length - 1, i + 1), f = clamp((t - p.t[i]) / ((p.t[j] - p.t[i]) || 1));
  out.x = p.x[i] + (p.x[j] - p.x[i]) * f; out.z = p.z[i] + (p.z[j] - p.z[i]) * f;
  const dx = p.x[j] - p.x[i], dz = p.z[j] - p.z[i], l = Math.hypot(dx, dz) || 1; out.dx = dx / l; out.dz = dz / l; out.yaw = Math.atan2(-out.dx, -out.dz); out.t = t; return out;
}

// ---------- Nächste Routen an einem Punkt
const NB = { n: 0, p: new Array(16), d: new Float32Array(16), du: new Float32Array(16), t: new Float32Array(16) };
function near(x, z) {
  NB.n = 0; const L = cells.get(ck(Math.floor(x / GRID) + 2048, Math.floor(z / GRID) + 2048)); if (!L) return 0;
  for (let k = 0; k < L.length; k += 2) {
    const p = PATHS[L[k]], i = L[k + 1], ax = p.x[i], az = p.z[i], bx = p.x[i + 1] - ax, bz = p.z[i + 1] - az, l2 = bx * bx + bz * bz || 1;
    const u = clamp(((x - ax) * bx + (z - az) * bz) / l2), ex = x - ax - bx * u, ez = z - az - bz * u, dist = Math.hypot(ex, ez);
    let j = 0; while (j < NB.n && NB.p[j] !== p) j++;
    if (j === NB.n) { if (NB.n >= 16) continue; NB.n++; NB.p[j] = p; NB.d[j] = 1e9; }
    if (dist < NB.d[j]) { NB.d[j] = dist; NB.t[j] = p.t[i] + u * (p.t[i + 1] - p.t[i]); NB.du[j] = Math.sign(ex * bz - ez * bx || 1) * -dist; }
  }
  return NB.n;
}
const INFO = { d: 1e9, du: 0, w: 0, p: null, t: 0 };
export function pisteInfo(x, s, out = INFO) {
  out.d = 1e9; out.p = null; out.du = 0; out.w = 0; out.t = 0;
  const n = near(x, -s);
  for (let k = 0; k < n; k++) { const p = NB.p[k], d = NB.d[k] - p.w; if (d < out.d) { out.d = d; out.du = NB.du[k]; out.w = p.w; out.p = p; out.t = NB.t[k]; } }
  return out;
}
export const pathById = (id) => PATHS.find((p) => p.id === id);
/** Für Module, die eine Route nach s fragen (Halfpipe-Kamera): x der Route bei dieser Talposition */
export function pathX(p, s) { let best = 1e9, bx = p.x[0]; for (let i = 0; i < p.x.length; i++) { const d = Math.abs(-p.z[i] - s); if (d < best) { best = d; bx = p.x[i]; } } return bx; }
export const center = () => 0;

// ---------- Formen auf den Routen (wie im Snowpark der Alpen, aber entlang der Routenlänge t)
function tableH(T, t, du) {
  const a = t - (T.t - T.Lu); if (a < 0 || a > T.Lu + T.T + T.Ld) return 0;
  const wl = 1 - sm(clamp((Math.abs(du) - T.W / 2) / 3.5)); if (wl <= 0) return 0;
  const h = a < T.Lu ? T.H * (a / T.Lu) ** 2 : a < T.Lu + T.T ? T.H : T.H * (0.5 + 0.5 * Math.cos(Math.PI * (a - T.Lu - T.T) / T.Ld));
  return h * wl;
}
function hillH(t, sc, H, L) { const a = (t - sc) / L; if (a < -1 || a > 0.7) return 0; return a < 0 ? H * sm(a + 1) : H * (1 - sm(a / 0.7)); }
function featureH(p, t, du) {
  let h = 0; const w = p.w;
  if (p.tables) for (const T of p.tables) h += tableH(T, t, du);
  if (p.hills) { const wl = 1 - sm(clamp((Math.abs(du) - w + 2) / 4)); for (const [sc, H, L] of p.hills) h += hillH(t, sc, H, L) * wl; }
  if (p.pipe) { const P = p.pipe, e = sm(clamp((t - P.t0) / 30)) * sm(clamp((P.t1 - t) / 30)); if (e > 0) { const q = clamp(Math.abs(du) / (P.W / 2)); h -= P.D * (1 - q ** 4) * e; } }
  if (p.bank) {
    const i = idxAt(p, t), a = Math.max(0, i - 6), b = Math.min(p.x.length - 1, i + 6), c = Math.max(0, i - 12), d = Math.min(p.x.length - 1, i + 12);
    const h1 = Math.atan2(p.x[b] - p.x[a], p.z[b] - p.z[a]), h0 = Math.atan2(p.x[a] - p.x[c], p.z[a] - p.z[c]), h2 = Math.atan2(p.x[d] - p.x[b], p.z[d] - p.z[b]);
    let turn = (h2 - h0); turn = ((turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const bk = clamp(turn * 3, -1.2, 1.2); h += Math.max(0, bk * du) * 0.22 * (1 - sm(clamp((Math.abs(du) - w - 4) / 8)));
    void h1;
  }
  if (!p.road && !p.pipe) h += 0.18 * (du / w) ** 2;   // leichte Mulde: Piste liegt etwas tiefer als der Rand
  if (p.walls) h += p.walls * sm(clamp((Math.abs(du) - w) / 9)) * (0.85 + 0.3 * fbm1(t / 40 + (du > 0 ? 9 : 0)));
  return h;
}

// ---------- Bauplätze (eingeebnet), werden von scenery-world mitbenutzt
export const SITES = [];
function site(kind, x, s, r, yaw = 0, o = {}) { SITES.push({ kind, x, z: -s, s, r, yaw, ...o }); }
// Resort Lärchenhof: Hotels, Chalets, Restaurant entlang Dorfstraße und Dächer-Line
for (const [k, x, s, r, yaw, o] of [
  ['hotel', 70, 1830, 17, 0.25, { floors: 4, style: 0 }], ['hotel', 125, 1905, 15, -0.2, { floors: 3, style: 1 }], ['hotel', 135, 2000, 18, 0.1, { floors: 4, style: 2 }],
  ['chalet', -15, 1900, 9, 0.5, {}], ['chalet', 20, 1965, 9, -0.3, {}], ['chalet', -25, 2010, 8, 0.2, {}], ['chalet', 160, 1835, 8, 0.6, {}], ['chalet', 190, 1960, 9, -0.4, {}],
  ['chalet', -140, 1840, 8, 0.3, {}], ['chalet', -150, 1990, 9, -0.2, {}], ['hotel', -160, 1915, 14, 0.15, { floors: 3, style: 1 }],
  ['platz', 35, 2040, 14, 0, {}], ['restaurant', -95, 930, 13, 0.3, {}], ['restaurant', -95, 1180, 12, -0.5, {}],
  ['station', -1065, 405, 16, 0.6, {}], ['forschung', -860, 285, 13, 0.4, {}],
  ['kraftwerk', 965, 1830, 16, 0.35, {}], ['station', 1050, 590, 14, 0.2, {}], ['schalt', 985, 2215, 10, 0.3, {}], ['schalt', 1240, 1250, 8, 0.1, {}],
]) site(k, x, s, r, yaw, o);
// Dachhäuser der Dächer-Line: Flachdach = Landefläche (kein Bauplatz, sitzt im Gelände)
// Lift-Stationen
for (const L of LIFTS) { site('lift', L.a[0], L.a[1], 13, 0, { lift: L.id, end: 'a' }); site('lift', L.b[0], L.b[1], 12, 0, { lift: L.id, end: 'b' }); }
let padsReady = false;
function padsInit() {
  if (padsReady) return; padsReady = true;
  for (const S of SITES) { S.h = groundNoPads(S.x, S.z); S.pad = S.r + 3; }
}

// ---------- Wasser: Stausee, Fluss; Damm
const lakeQ = (x, s) => Math.hypot((x - LAKE.x) / LAKE.rx, (s - LAKE.s) / LAKE.rs);
function damLocal(x, s) { const dx = x - DAM.cx, ds = s - DAM.cs; return [Math.hypot(dx, ds), Math.atan2(ds, dx)]; }
function riverD(x, z) { let best = 1e9; for (let i = 0; i < RIVER.length - 1; i++) { const ax = RIVER[i][0], az = -RIVER[i][1], bx = RIVER[i + 1][0] - ax, bz = -RIVER[i + 1][1] - az, l2 = bx * bx + bz * bz, u = clamp(((x - ax) * bx + (z - az) * bz) / l2), d = Math.hypot(x - ax - bx * u, z - az - bz * u); if (d < best) best = d; } return best; }
export const damCrest = (a) => DAM.crest0 + (DAM.crest1 - DAM.crest0) * clamp((DAM.a1 - a) / (DAM.a1 - DAM.a0));

// ---------- Gesamthöhe
let skipPads = false;
function groundNoPads(x, z) { skipPads = true; const h = groundH(x, z); skipPads = false; return h; }
const CR = { pw: 0 };
export function groundH(x, z) {
  const s = -z; let h = macroH(x, s);
  // Gletscherspalten neben den Routen (nur Landschaft): quer zum Hang, abseits der Fahrlinien
  if (RW.ice > 0.6 && s > 500 && s < 1450) {
    const q = (s + 0.35 * (x + 1000) + 18 * Math.sin(x / 40)) / 46, f = q - Math.floor(q), k = Math.floor(q);
    if (f > 0.47 && f < 0.53 && hash1(k * 13 + Math.floor(x / 90)) > 0.35) h -= 9 * Math.sin(Math.PI * (f - 0.47) / 0.06);
  }
  // Stausee: Becken mit flachen Ufern (vor den Routen, damit Uferstraßen darüber liegen)
  { const q0 = lakeQ(x, s); if (q0 < 1.6) { const [rho] = damLocal(x, s); if (rho > DAM.R + DAM.half) h = Math.min(h, q0 < 1 ? WL_DAM - 1.2 - LAKE.D * (1 - q0 * q0) : WL_DAM - 1.2 + (q0 - 1) * 42 + Math.max(0, q0 - 1.35) * 120); } }
  // Routen
  const n = near(x, z); let pw = 0;
  if (n) {
    for (let k = 0; k < n; k++) { const p = NB.p[k]; if (p.carve) { const d = NB.d[k] - p.w; if (d < p.carve) h = smin(h, profAt(p, NB.t[k]) + 0.65 * Math.max(0, d - 6), 16); } }
    let sw = 0, sh = 0;
    for (let k = 0; k < n; k++) {
      const p = NB.p[k], d = NB.d[k] - p.w, wgt = d <= 0 ? 1 : 1 - sm(clamp(d / p.blendW)); if (wgt <= 0) continue;
      sw += wgt; sh += wgt * (profAt(p, NB.t[k]) + featureH(p, NB.t[k], NB.du[k])); if (wgt > pw) pw = wgt;
    }
    if (sw > 0) h += (sh / sw - h) * pw;
  }
  CR.pw = pw;
  // Bauplätze
  if (!skipPads) { padsInit(); for (const S of SITES) { const dx = x - S.x, dz = z - S.z; if (Math.abs(dx) > S.pad + 12 || Math.abs(dz) > S.pad + 12) continue; const w = 1 - sm(clamp((Math.hypot(dx, dz) - S.pad) / 12)); if (w > 0) h += (S.h - h) * w * (1 - pw * 0.6); } }
  // Stausee, Staumauer, Fluss
  const q = lakeQ(x, s);
  const [rho, ang] = damLocal(x, s);
  if (ang > DAM.a0 && ang < DAM.a1 && Math.abs(rho - DAM.R) < 70 && pw < 0.6) {
    const crest = damCrest(ang);
    if (Math.abs(rho - DAM.R) <= DAM.half) h = Math.max(h, crest);
    else if (rho < DAM.R) h = Math.max(h, crest - 1.6 * (DAM.R - DAM.half - rho));          // Luftseite: geneigte Betonwand
    else if (q < 1.15) h = Math.max(h, crest - 5 * (rho - DAM.R - DAM.half));                // Wasserseite: fast senkrecht
  }
  if (s > 1700 && s < 3050 && RW.dam > 0.5) { const rd = riverD(x, z); if (rd < 9) h -= 2.6 * (0.5 + 0.5 * Math.cos(Math.PI * rd / 9)) * (1 - pw); }
  return h;
}
export const heightAt = groundH;
export const slopeH = groundH;
export const baseH = (s) => V.sky.F(s);
/** Gebiet an einem Punkt */
export function regionAt(x, z) { regionW(x, -z, RW); return RW.ice > RW.sky && RW.ice > RW.dam ? 'ice' : RW.dam > RW.sky ? 'dam' : 'sky'; }
/** Eis-Anteil unter dem Board (Gletscher etwas glatter, bleibt kontrollierbar) */
export function iceAt(x, z) { regionW(x, -z, RW); return RW.ice > 0.5 ? (CR.pw > 0.5 ? 0.45 : 0.8) * sm(clamp((RW.ice - 0.5) / 0.3)) : 0; }
export const isGallery = (p, t) => !!p?.gallery && t > p.gallery[0] && t < p.gallery[1];

// ---------- Rails und Boxen
let railCache = null;
export function rails() {
  if (railCache) return railCache; railCache = [];
  for (const p of PATHS) if (p.rails) for (const [t0, len, du, kind] of p.rails) {
    const A = pose(p, t0), B = pose(p, t0 + len), nx = -A.dz, nz = A.dx;
    const x0 = A.x + nx * du, z0 = A.z + nz * du, x1 = B.x - B.dz * du, z1 = B.z + B.dx * du;
    const top0 = kind === 'box' ? 0.3 : 0.35, top1 = kind === 'box' ? 0.6 : 0.85;
    let y0 = groundH(x0, z0) + top0, y1 = groundH(x1, z1) + top1, lift = 0;
    for (let k = 1; k < 10; k++) { const t = k / 10, g = groundH(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t), y = y0 + (y1 - y0) * t; lift = Math.max(lift, g + 0.25 - y); }
    y0 += lift; y1 += lift;
    railCache.push({ kind, x: (x0 + x1) / 2, s0: -z0, s1: -z1, x0, y0, z0, x1, y1, z1, half: kind === 'box' ? 0.3 : 0.04, tol: kind === 'box' ? 0.6 : 0.45 });
  }
  return railCache;
}
/** Startpose für Schnellreise und Gipfel-Reset */
export function startPose(id) { const S = STARTS.find((o) => o.id === id) ?? STARTS[0], p = pathById(S.path); return pose(p, S.t); }
/** Neustart nach Sturz: nächste Route, ein Stück weiter */
export function respawnPose(x, z) {
  pisteInfo(x, -z, INFO); if (INFO.p) return pose(INFO.p, INFO.t + 4);
  let best = 1e9, bp = PATHS[0], bt = 0;
  for (const p of PATHS) for (let i = 0; i < p.x.length; i += 4) { const d = Math.hypot(p.x[i] - x, p.z[i] - z); if (d < best) { best = d; bp = p; bt = p.t[i]; } }
  return pose(bp, bt + 4);
}
prep();

// ---------- Oberflächen-Infos für die Einfärbung (Gletscher, Beton, Ufer, Fluss)
function damSurfH(x, s) {
  const [rho, ang] = damLocal(x, s); if (!(ang > DAM.a0 && ang < DAM.a1 && Math.abs(rho - DAM.R) < 70)) return -1e9;
  const crest = damCrest(ang);
  if (Math.abs(rho - DAM.R) <= DAM.half) return crest;
  return rho < DAM.R ? crest - 1.6 * (DAM.R - DAM.half - rho) : crest - 5 * (rho - DAM.R - DAM.half);
}
export function surface(x, z, out = {}) {
  const s = -z; regionW(x, s, RW);
  out.ice = RW.ice; out.dam = RW.dam; out.sky = RW.sky; out.floor = Math.min(RW.a, RW.b, RW.c);
  out.damH = damSurfH(x, s); out.lakeq = lakeQ(x, s); out.river = s > 1700 && s < 3050 ? riverD(x, z) : 1e9; out.wl = WL_DAM;
  return out;
}
