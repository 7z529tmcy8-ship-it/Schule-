// Desert Freestyle „Red Dunes“: ein zusammenhängender Kurs in vier Abschnitten (Canyon Entrance, The Ridge,
// Canyon Crossing, Final Arena). Die Strecke ist eine durchgehende Mittellinie (Richtung, Breite, Gefälle, Neigung),
// aus der Fahrboden, Begrenzung, Hindernisse, Kamera und Neustartpunkte abgeleitet werden.
// Koordinaten: x seitlich, s = -z talwärts. t = Weg entlang der Strecke (Meter ab Start), v = seitlicher Abstand
// (positiv = rechts in Fahrtrichtung). Physik und sichtbarer Boden nutzen dieselbe Funktion (ground);
// nur unter den Brücken zeigt das Gelände die Schlucht, während der Fahrboden das Brückendeck ist.
import { sm, clamp, fbm1, fbm2 } from './noise.js';

export const TRACK = { id: 'red-dunes', name: 'Red Dunes' };
export const PARK_T = { start: 5, finish: 920, v0: 0 };   // Start aus dem Stand: das Gefälle beschleunigt
/** Sand bremst über VMAX (sonst wird man auf dem langen Kurs immer schneller) */
export const VMAX = 16.5;

// ---------- Verlauf: [t0, t1, Richtungsänderung in rad] (positiv = nach rechts); Krümmung weich (sin²), dazwischen gerade
const ROUTE = [[30, 75, 0.35], [75, 130, -0.6], [130, 180, 0.25], [180, 230, 0.5], [230, 290, -0.15], [378, 420, -0.55],
  [508, 520, -0.3], [556, 592, 0.45], [634, 664, 0.2], [795, 808, -0.15], [840, 860, 0.1]];
export const T_END = 960;
export const SECTIONS = [
  { id: 'canyon', name: 'Canyon Entrance', t0: 0, t1: 182 },
  { id: 'ridge', name: 'The Ridge', t0: 182, t1: 400 },
  { id: 'cross', name: 'Canyon Crossing', t0: 400, t1: 664 },
  { id: 'arena', name: 'Final Arena', t0: 664, t1: T_END },
];
/** halbe Fahrbreite (= Begrenzung) */
const WK = [[0, 6], [12, 7], [172, 7], [196, 9], [296, 9], [310, 14], [372, 14], [399, 9], [405, 8], [436, 7.5], [441, 6], [481, 6], [486, 7.5], [590, 7.5], [595, 6], [633, 6], [640, 8], [668, 16], [T_END, 16]];
/** Rinne: so viel steigt der Boden zum Rand hin an (zum Carven, hält in der Mitte) */
const GK = [[0, 0.6], [150, 0.9], [196, 1.6], [296, 1.6], [306, 0.5], [374, 0.5], [399, 0.8], [405, 0.6], [436, 0.6], [441, 0], [481, 0], [486, 0.5], [590, 0.5], [595, 0], [633, 0], [640, 0.6], [668, 1.2], [T_END, 1.2]];
/** Gefälle (positiv = bergab) */
const GR = [[0, 0.12], [9, 0.12], [13, 0.3], [26, 0.3], [34, 0.13], [128, 0.13], [130, 0.5], [133, 0.5], [135, 0.13], [190, 0.13], [196, 0.09], [204, 0.09], [206.5, 0.55], [214, 0.55], [222, 0.12],
  [396, 0.12], [402, 0.1], [438, 0.1], [442, 0.1], [480, 0.1], [485, 0.1], [523, 0.1], [528, 0.3], [548, 0.3], [556, 0.09], [592, 0.09],
  [596, 0.12], [632, 0.12], [638, 0.1], [690, 0.1], [694, 0.09], [790, 0.09], [796, 0.12], [838, 0.12], [844, 0.17], [862, 0.17], [866, 0.12], [915, 0.1], [928, 0.06], [T_END, 0.04]];

// ---------- Hindernisse (t = Lippe/Anfang). Tables: Anlauf Lu, Plateau T, Landung Ld, Breite W, seitliche Mitte vc
const TABLES = [
  { s: 55, H: 1.2, Lu: 8, T: 2, Ld: 10, W: 9, vc: 0 },
  { s: 86, H: 1.7, Lu: 9, T: 3, Ld: 12, W: 9, vc: 0 },
  { s: 150, H: 2.6, Lu: 11, T: 4, Ld: 18, W: 10, vc: 0 },
  { s: 240, H: 3.2, Lu: 12, T: 5, Ld: 20, W: 11, vc: 0 },
  { s: 272, H: 3.6, Lu: 12, T: 5, Ld: 20, W: 11, vc: 0 },
  { s: 340, H: 4.4, Lu: 13, T: 4, Ld: 22, W: 8, vc: 8.5 },    // rechter Weg: großer Kicker
  { s: 357, H: 1.6, Lu: 8, T: 2, Ld: 12, W: 7, vc: -8.5 },    // linker Weg: kleiner Sprung nach dem Rail
  { s: 526, H: 1.6, Lu: 9, T: 1, Ld: 0, W: 10, vc: 0 },       // Absprung über die Lücke
  { s: 872, H: 4.8, Lu: 14, T: 6, Ld: 28, W: 12, vc: 0 },     // Abschlusssprung
];
const ISLAND = { t0: 311, f: 323, b: 364, t1: 374, gw: 3.5, H: 6 };   // Felsinsel zwischen den beiden Wegen
const HOLE = { t0: 527.4, t1: 537.5, D: 12 };                            // Lücke zwischen zwei Plateaus
const BRIDGES = [{ t0: 440, t1: 482, rail: true }, { t0: 594, t1: 634 }];
const PIPE = { t0: 690, t1: 794, v0: 702, v1: 782, D: 4.4, W: 22 };
/** Rails und Boxen: Anfang, Länge, Art, seitliche Lage, halbe Breite */
const RAILS = [[29, 10, 'rail', 3.2, 0.04], [104, 14, 'box', 0, 0.75], [322, 20, 'rail', -8.5, 0.04], [446, 20, 'rail', -2.8, 0.04], [487, 12, 'box', 2.5, 0.5], [812, 24, 'rail', 0, 0.04]];
/** Neustartpunkte: ruhige Stellen vor den Hindernissen, mit Tempo beim Neustart */
const CHECKS = [[5, 0], [40, 11], [98, 12], [128, 13], [182, 14], [228, 15], [262, 15], [298, 16], [386, 16], [425, 14], [486, 14], [510, 16], [560, 14], [598, 14], [645, 14], [672, 14], [800, 13], [850, 13], [910, 10]];

const keyed = (K) => (t) => {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const [a, va] = K[i - 1], [b, vb] = K[i]; return va + (vb - va) * sm((t - a) / (b - a)); }
  return K[K.length - 1][1];
};
const halfW = keyed(WK), gutK = keyed(GK), grade = keyed(GR);
const bump = (x, a, b) => (x <= a || x >= b ? 0 : Math.sin(Math.PI * (x - a) / (b - a)) ** 2);

function tableH(T, t, v) {
  const a = t - (T.s - T.Lu); if (a < 0 || a > T.Lu + T.T + T.Ld) return 0;
  const wl = 1 - sm(clamp((Math.abs(v - T.vc) - T.W / 2) / 2.5)); if (wl <= 0) return 0;
  let h;
  if (a < T.Lu) h = T.H * (a / T.Lu) ** 2;
  else if (a <= T.Lu + T.T) h = T.H;
  else h = T.Ld > 0 ? T.H * (0.5 + 0.5 * Math.cos(Math.PI * (a - T.Lu - T.T) / T.Ld)) : T.H;
  return h * wl;
}
/** halbe Breite der Felsinsel */
function islandW(t) { const I = ISLAND; if (t <= I.t0 || t >= I.t1) return 0; return t < I.f ? I.gw * sm((t - I.t0) / (I.f - I.t0)) : t > I.b ? I.gw * (1 - sm((t - I.b) / (I.t1 - I.b))) : I.gw; }
/** Begrenzung (halbe Breite); in der Halfpipe die Lippe */
function limitW(t) {
  const w = halfW(t), P = PIPE, f = sm(clamp((t - (P.t0 - 12)) / 12)) * (1 - sm(clamp((t - P.t1) / 8)));
  return w + (P.W / 2 + 0.6 - w) * f;
}
/** Anteile der Abschnitte (weich überblendet) */
function zones(t, o, wd = 12) {
  const k = (a, b) => sm(clamp((t - a + wd / 2) / wd)) * (1 - sm(clamp((t - b + wd / 2) / wd)));
  o.canyon = k(-1e3, 182); o.ridge = k(182, 400); o.cross = k(400, 664); o.arena = k(664, 1e4); return o;
}
const bridgeAt = (t) => BRIDGES.find((B) => t >= B.t0 && t <= B.t1);
/** wie weit unter einer Brücke die Schlucht schon sichtbar ist (0 an den Auflagern) */
const bridgeOpen = (B, t) => sm(clamp((t - B.t0 - 2) / 4)) * sm(clamp((B.t1 - 2 - t) / 4));
/** Startplattform aus Planken: liegt 0,6 m über dem Sand, ab 11 m läuft der Sand bis 15 m an die Plankenkante heran */
const PLAT = { t1: 11, t2: 14, H: 0.6, end: 16 };
const platOpen = (t) => 1 - sm(clamp((t - PLAT.t1) / (PLAT.t2 - PLAT.t1)));
/** Holzdeck (Brücke oder Startplattform): dort gilt die genaue Deckfläche, nicht das Geländenetz */
const deckOpen = (t) => { const B = bridgeAt(t); return Math.max(B ? bridgeOpen(B, t) : 0, platOpen(t)); };
/** Bereich, in dem das Holzdeck liegt (etwas länger als die Öffnung, damit das Geländenetz davor unberührt bleibt) */
const ramp = (t, a, b, r = 2) => sm(clamp((t - a + r) / r)) * sm(clamp((b + r - t) / r));
/** Gewicht der genauen Fläche (1 auf Holzdecks und an der Lücke mit ihren scharfen Kanten, weich auslaufend zum Geländenetz) */
const exactW = (t) => Math.max(t <= PLAT.end ? 1 : ramp(t, -99, PLAT.end), ...BRIDGES.map((B) => ramp(t, B.t0 - 1, B.t1 + 1)), ramp(t, HOLE.t0 - 2, HOLE.t1 + 1, 1.5));
const exactZone = (t) => exactW(t) > 0;
const deckZone = (t) => t <= PLAT.end + 2 || BRIDGES.some((B) => t >= B.t0 - 3 && t <= B.t1 + 3);

/** Ausgang der Halfpipe: so weit sinkt die Grundhöhe zusätzlich, wie die Pipe flacher wird (Boden bleibt bergab) */
const pipeOut = (t) => (t < (PIPE.t0 + PIPE.t1) / 2 ? 0 : PIPE.D * (1 - sm(clamp((PIPE.t1 - t) / 10))));

export function makePark({ xc, s0 }) {
  // ---------- Mittellinie abtasten (alle 0,5 m)
  const DS = 0.5, N = Math.round(T_END / DS) + 1;
  const X = new Float64Array(N), S = new Float64Array(N), TH = new Float64Array(N), K = new Float64Array(N), HR = new Float64Array(N);
  const turnRate = (t) => { for (const [a, b, d] of ROUTE) if (t > a && t < b) { const u = (t - a) / (b - a); return (d / (b - a)) * 2 * Math.sin(Math.PI * u) ** 2; } return 0; };
  let th = 0, x = 0, s = 0, hr = 0;
  for (let i = 0; i < N; i++) {
    const t = i * DS; X[i] = x; S[i] = s; TH[i] = th; K[i] = turnRate(t); HR[i] = hr;
    const tm = t + DS / 2, thm = th + turnRate(tm) * DS / 2;
    x += Math.sin(thm) * DS; s += Math.cos(thm) * DS; th += turnRate(tm) * DS; hr -= (grade(tm) + (pipeOut(tm + DS / 2) - pipeOut(tm - DS / 2)) / DS) * DS;
  }
  // geglättete Krümmung für die Kurvenneigung
  const KB = new Float64Array(N), RW = 30;
  for (let i = 0; i < N; i++) { let a = 0, w = 0; for (let j = -RW; j <= RW; j++) { const k = i + j; if (k < 0 || k >= N) continue; const q = 1 - Math.abs(j) / (RW + 1); a += K[k] * q; w += q; } KB[i] = a / w; }
  let bx0 = 1e9, bx1 = -1e9, sA = 1e9, sB = -1e9;
  for (let i = 0; i < N; i++) { bx0 = Math.min(bx0, X[i]); bx1 = Math.max(bx1, X[i]); }
  const dx = xc - (bx0 + bx1) / 2;
  for (let i = 0; i < N; i++) { X[i] += dx; S[i] += s0; sA = Math.min(sA, S[i]); sB = Math.max(sB, S[i]); }
  const x0 = bx0 + dx, x1 = bx1 + dx, PAD = 140, FADE = 30;
  const BOX = { x0: x0 - PAD, x1: x1 + PAD, s0: sA - PAD, s1: sB + PAD };
  const inBox = (px, ps) => px > BOX.x0 && px < BOX.x1 && ps > BOX.s0 && ps < BOX.s1;
  // grobe Stützpunkte alle 10 m (für die Suche und das ferne Gelände)
  const CSTEP = 20, NC = Math.floor((N - 1) / CSTEP) + 1, CI = new Int32Array(NC); for (let c = 0; c < NC; c++) CI[c] = c * CSTEP;
  let H0 = 0;

  const idxT = (t) => clamp(t / DS, 0, N - 1.000001);
  function lerpA(A, t) { const f = idxT(t), i = Math.floor(f), u = f - i; return A[i] + (A[i + 1] - A[i]) * u; }
  const hBase = (t) => H0 + lerpA(HR, t);
  /** Punkt und Richtung auf der Mittellinie */
  function center(t, o = {}) {
    const thv = lerpA(TH, t); o.x = lerpA(X, t); o.s = lerpA(S, t); o.th = thv; o.fx = Math.sin(thv); o.fs = Math.cos(thv); o.k = lerpA(K, t); return o;
  }
  const C0 = {};
  // ---------- Projektion eines Punktes auf die Mittellinie: t, seitlich v, Überstand e vor dem Start / hinter dem Ende
  const PR = { t: 0, v: 0, e: 0, hs: 0, ts: 0 };
  function project(px, ps) {
    let bc = 0, bd = 1e18, ws = 0, hs = 0, tsum = 0;
    for (let c = 0; c < NC; c++) {
      const i = CI[c], ddx = px - X[i], dds = ps - S[i], d = ddx * ddx + dds * dds; if (d < bd) { bd = d; bc = i; }
      const w = 1 / (d + 225) ** 2; ws += w; hs += w * HR[i]; tsum += w * i;
    }
    // weich gemittelte Höhe und Lage: für das Gelände weiter weg (keine Kanten, wo zwei Streckenteile gleich nah sind)
    PR.hs = hs / ws; PR.ts = (tsum / ws) * DS;
    let bi = bc; bd = 1e18;
    for (let i = Math.max(0, bc - 24); i <= Math.min(N - 1, bc + 24); i++) { const ddx = px - X[i], dds = ps - S[i], d = ddx * ddx + dds * dds; if (d < bd) { bd = d; bi = i; } }
    const fx = Math.sin(TH[bi]), fs = Math.cos(TH[bi]), a = (px - X[bi]) * fx + (ps - S[bi]) * fs;
    let t = bi * DS + a, e = 0;
    if (t < 0) { e = t; t = 0; } else if (t > T_END) { e = t - T_END; t = T_END; }
    center(t, C0);
    PR.t = t; PR.e = e; PR.v = (px - C0.x) * C0.fs - (ps - C0.s) * C0.fx; return PR;
  }

  // ---------- Fahrboden quer zur Strecke (|v| bis zur Begrenzung)
  function floorAt(t, v, L, vis) {
    let h = hBase(t);
    const av = Math.abs(v), q = clamp((av - 0.5 * L) / (0.5 * L));
    const flat = 1 - deckOpen(t);   // Holzdecks sind eben
    h += gutK(t) * q * q * flat;
    h += clamp(-lerpA(KB, t) * v * 9, 0, 1.4) * flat;   // Kurven: außen etwas höher (geglättet über ±15 m)
    for (const T of TABLES) h += tableH(T, t, v);
    const P = PIPE; if (t > P.t0 && t < P.t1) { const e = sm(clamp((t - P.t0) / 10)) * sm(clamp((P.t1 - t) / 10)), qq = clamp(av / (P.W / 2)); h -= P.D * (1 - qq ** 4) * e; }
    if (t > HOLE.t0 - 1 && t < HOLE.t1 + 1) h -= HOLE.D * sm(clamp((t - HOLE.t0) / 1.2)) * sm(clamp((HOLE.t1 - t) / 1.2));
    const gi = islandW(t); if (gi > 0) h += ISLAND.H * sm(clamp((gi + 0.3 - av) / 0.8)) * sm(clamp((t - ISLAND.t0) / 12)) * sm(clamp((ISLAND.t1 - t) / 8)) * (0.85 + 0.3 * fbm1(t / 9));
    if (vis) { const B = bridgeAt(t); if (B) h -= 13 * bridgeOpen(B, t); h -= PLAT.H * platOpen(t); }
    return h;
  }
  // ---------- Gelände neben der Strecke je Abschnitt (dE = Abstand hinter der Begrenzung)
  /**
   * Felswand aus waagerechten Gesteinsschichten: jede Schicht hat eine steile Stufe und ein schmales Band (Sims).
   * Fuß, Breite, Schichtdicke und Simsbreite schwanken entlang der Strecke, so gibt es Buchten, Vorsprünge und
   * unregelmäßige Bänder statt gleichmäßiger Rippen. d = Abstand hinter der Begrenzung, Hw = Wandhöhe.
   */
  function rockWall(d, t, Hw, seed, foot0 = 1.6, wide = 13) {
    // Schichten müssen breiter sein als das Geländeraster (1,5 m), sonst verschwimmen sie zu glatten Kuppeln
    const foot = foot0 + 2.4 * fbm1(t / 15 + seed) + 1.2 * fbm1(t / 5.5 + seed * 2), Wd = wide + 6 * fbm1(t / 31 + seed * 3);
    const u = clamp((d - foot) / Wd), raw = Hw * u ** 0.9;
    const Lt = 3 + 1.8 * fbm1(t / 37 + seed * 5), led = 0.3 + 0.3 * fbm1(t / 17 + seed * 7);
    const q = raw / Lt, k = Math.floor(q), step = (k + sm(clamp((q - k - led) / (1 - led)))) * Lt;
    return Math.min(Hw, step * 0.88 + raw * 0.12);
  }
  function sideH(Z, t, dE, px, ps) {
    let h = 0;
    if (Z.canyon > 0) {
      const Hw = 13 + 8 * fbm1(t / 70 + 3), fine = (fbm2(px / 4, ps / 4) - 0.5) * 0.45 * sm(clamp((dE - 1) / 3));
      h += Z.canyon * (1.2 * sm(clamp(dE / 2.5)) + rockWall(dE, t, Hw, 1) + fine + (fbm2(px / 30, ps / 30) - 0.5) * 6 * sm(clamp((dE - 14) / 10)));
    }
    if (Z.ridge > 0) {
      const Hd = 30 + 10 * fbm1(t / 80 + 7);
      h += Z.ridge * (0.7 * bump(dE, -0.5, 3) - Hd * sm(clamp((dE - 2) / 14)) ** 1.1 + (fbm2(px / 50, ps / 50) - 0.5) * 6 * sm(clamp((dE - 12) / 20)));
    }
    if (Z.cross > 0) {
      const onB = bridgeAt(t), lip = onB ? 0 : 0.35 * bump(dE, 0, 1.6), cut = onB ? sm(clamp((dE + 0.2) / 1.2)) : sm(clamp((dE - 1) / 6));
      const mesa = sm(clamp((fbm2(px / 38, ps / 38) - 0.5) / 0.07)) * 12 * sm(clamp((dE - 16) / 8));
      // Schluchtkante weich (auf dem 1,5-m-Raster sonst gezackt), die Schichten zeigt die Farbe; Tafelberge dahinter
      h += Z.cross * (lip - 13 * cut + mesa + (fbm2(px / 7, ps / 7) - 0.5) * 1.0 * sm(clamp((dE - 1) / 3)));
    }
    if (Z.arena > 0) {
      h += Z.arena * (2.6 * sm(clamp(dE / 6)) + rockWall(dE, t, 10, 9, 5, 8) + (fbm2(px / 5, ps / 5) - 0.5) * 0.4 * sm(clamp((dE - 6) / 4)) + (fbm2(px / 25, ps / 25) - 0.5) * 3 * sm(clamp((dE - 14) / 6)));
    }
    return h;
  }
  const ZS = {};

  const OUT = { h: 0, m: 0, deck: 0 };
  /** Höhe an (x, s); vis = sichtbares Gelände (unter Brücken die Schlucht). null außerhalb des Park-Bereichs */
  function ground(px, ps, vis = false) {
    if (!inBox(px, ps)) return null;
    const p = project(px, ps), t = p.t, v = p.v, e = p.e, L = limitW(t), dE = Math.abs(v) - L;
    let h;
    // auf einem Holzdeck (bis knapp über die Begrenzung) gilt für die Physik die Deckfläche
    OUT.deck = !vis && dE <= 0.8 ? exactW(t) * (1 - sm(clamp(dE / 0.8))) : 0;
    if (OUT.deck > 0) h = floorAt(t, clamp(v, -L, L), L, false);
    else if (dE <= 0) h = floorAt(t, v, L, vis);
    else {
      // nah am Rand exakt an der Strecke, weiter weg weich gemittelt
      const f = sm(clamp((dE - 4) / 16)), tz = t + (p.ts - t) * f;
      zones(tz, ZS, 12 + Math.max(0, dE - 6) * 1.2);
      h = floorAt(t, Math.sign(v) * L, L, false) * (1 - f) + (H0 + p.hs + gutK(tz)) * f + sideH(ZS, tz, dE, px, ps);
    }
    // Rückwand hinter dem Start, Endwand hinter dem Ziel
    if (e < 0) h += 8 * sm(clamp(-e / 5)) * (1 - sm(clamp((dE - 6) / 8)));
    if (e > 0) h += 7 * sm(clamp(e / 6)) * (1 - sm(clamp((dE - 8) / 10)));
    // weit weg von der Strecke geht der Park in die normale Wüste über
    const dist = Math.max(dE, Math.abs(e) - 4), m = sm(clamp(Math.min(px - BOX.x0, BOX.x1 - px, ps - BOX.s0, BOX.s1 - ps) / FADE)) * (1 - sm(clamp((dist - 45) / 70)));
    OUT.h = h; OUT.m = m; return OUT;
  }

  // ---------- Lage auf der Strecke (Physik, Farben, Kamera, Neustart)
  const PSEUDO = { id: 'park', name: TRACK.name, diff: 'park', park: 1, fs: 1 };
  const PIPEP = { ...PSEUDO, pipe: { s0: PIPE.t0, s1: PIPE.t1, t0: PIPE.v0, t1: PIPE.v1, D: PIPE.D, W: PIPE.W } };
  function info(px, ps, out) {
    if (!inBox(px, ps)) return null;
    const p = project(px, ps), L = limitW(p.t);
    out.d = Math.max(Math.abs(p.v) - L, Math.abs(p.e) - 2); out.du = p.v; out.w = L; out.t = p.t; out.e = p.e;
    out.p = p.t > PIPE.t0 - 5 && p.t < PIPE.t1 + 5 ? PIPEP : PSEUDO;
    out.lx = C0.fs; out.lz = C0.fx;   // Richtung „rechts“ in x/z
    zones(p.t, ZS); out.rock = ZS.canyon + ZS.cross + ZS.arena; out.zone = ZS.canyon > 0.5 ? 'canyon' : ZS.ridge > 0.5 ? 'ridge' : ZS.cross > 0.5 ? 'cross' : 'arena';
    out.isl = islandW(p.t); out.bridge = bridgeAt(p.t) ? 1 : 0;
    return out;
  }
  /** Pose auf der Strecke bei Weg t (v = seitlich) */
  function pose(t, v = 0, out = {}) { const c = center(t); out.x = c.x + c.fs * v; out.z = -(c.s - c.fx * v); out.yaw = Math.atan2(-c.fx, c.fs); out.t = t; return out; }
  /** Punkt neben der Strecke (x, z) und Richtung */
  function at(t, v = 0) { const c = center(t); return { x: c.x + c.fs * v, z: -(c.s - c.fx * v), fx: c.fx, fs: c.fs, k: c.k, th: c.th }; }

  // ---------- Begrenzung: hält den Fahrer auf der Strecke, auch in der Luft. Kein Abprallen: der Anteil Richtung
  // Rand wird weggenommen, das Board dreht am Boden weich in Fahrtrichtung, die Fahrt entlang der Strecke bleibt.
  const BI = {};
  function bound(P, dt, mem) {
    if (P.crash > 0 || P.rail || !info(P.x, -P.z, BI)) return 0;
    const L = BI.w, v = BI.du, rx = BI.lx, rz = BI.lz, fx = rz, fz = -rx;   // vorwärts in x/z
    let hit = 0;
    const vl = P.vx * rx + P.vz * rz, vf = P.vx * fx + P.vz * fz, dirF = vf >= 0 ? 1 : -1;
    const turnIn = (amt) => {
      if (!P.ground) return;
      const want = Math.atan2(-fx * dirF, -fz * dirF); let d = want - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      P.yaw += d * Math.min(1, amt);
    };
    const gi = BI.isl ?? 0, sg = Math.sign(v) || 1;
    if (gi < 1.5 || Math.abs(v) > gi + 1.5) mem.side = sg;   // an der flachen Inselspitze kann man noch wechseln
    // weicher Bereich am Rand: Bewegung nach außen wird gedämpft, das Board lenkt zurück
    const edge = Math.abs(v) - (L - 1.4);
    if (edge > 0 && vl * sg > 0) {
      const k = Math.min(1, edge / 1.4) * (1 - Math.exp(-6 * dt)); P.vx -= rx * vl * k; P.vz -= rz * vl * k; turnIn(k * 1.5);
    }
    if (Math.abs(v) > L) {
      const ex = Math.abs(v) - L; P.x -= rx * ex * sg; P.z -= rz * ex * sg;
      const vl2 = P.vx * rx + P.vz * rz; if (vl2 * sg > 0) { P.vx -= rx * vl2; P.vz -= rz * vl2; }
      turnIn(dt * 8); hit = 1;
    }
    // Felsinsel zwischen den Wegen: auf der Seite bleiben, auf der man ist
    if (gi > 0.2 && Math.abs(v) < gi + 0.6) {
      const side = mem.side ?? 1, ex = side * (gi + 0.6) - v; P.x += rx * ex; P.z += rz * ex;
      const vl3 = P.vx * rx + P.vz * rz; if (vl3 * side < 0) { P.vx -= rx * vl3; P.vz -= rz * vl3; }
      turnIn(dt * 8); hit = 2;
    }
    // nicht hinter den Start zurück
    if (BI.e < -0.5) { P.x += fx * (-BI.e - 0.5); P.z += fz * (-BI.e - 0.5); if (vf < 0) { P.vx -= fx * vf; P.vz -= fz * vf; } }
    return hit;
  }
  const DI = {};
  /** Sand bremst über VMAX */
  function drag(P, dt) {
    if (!P.ground || P.rail || P.crash > 0 || !info(P.x, -P.z, DI)) return;
    const v = Math.hypot(P.vx, P.vy, P.vz); if (v <= VMAX) return;
    const k = Math.max(0, 1 - ((v - VMAX) * 1.6 * dt) / v); P.vx *= k; P.vy *= k; P.vz *= k;
  }
  /** Boden der Strecke an t */
  const floorH = (t, v = 0) => floorAt(t, v, limitW(t), false);
  /** letzter Neustartpunkt vor t */
  const checkBefore = (t) => { let c = CHECKS[0]; for (const q of CHECKS) if (q[0] <= t) c = q; return { t: c[0], v: c[1] }; };
  /** abgestürzt? (in die Lücke gefallen oder weit unter der Strecke) */
  function fallen(P, t) {
    if (t > HOLE.t0 - 1 && t < HOLE.t1 + 6 && P.y < hBase(t) - 4) return true;
    return P.y < floorH(t, 0) - 9;
  }

  const park = {
    TRACK, SECTIONS, T_END, BOX, sA, sB, x0, x1, xc, slope: 0, inBox, ground, info, pose, at, center, project,
    floorH, limit: limitW, halfW, islandW, hBase, tables: TABLES, pipe: PIPE, hole: HOLE, bridges: BRIDGES, island: ISLAND,
    railDefs: RAILS, plat: PLAT, deckOpen, deckZone, exactZone, checks: CHECKS, checkBefore, bound, drag, fallen, zones: (t) => zones(t, {}), bridgeOpen,
    /** Starthöhe setzen (die Grundfunktion wird nur für die Anbindung außen gebraucht) */
    setBase(fn, h0) { void fn; H0 = h0; },
  };
  park.slope = (HR[0] - HR[N - 1]) / Math.max(1, sB - sA);
  return park;
}
