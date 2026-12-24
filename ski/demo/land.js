// Tech-Demo „Sahara Oasis“: Geländeform als reine Funktion (Szene, Platzierung und Fahrer nutzen dieselbe Höhe).
// Koordinaten in Metern. Der Fahrer fährt im Vordergrund (z ≈ +10 … −28) die Leeseite einer Düne hinab Richtung Oase.
import { fbm2, vnoise2, hash1 } from '../src/noise.js';

export const sm = (t) => t * t * (3 - 2 * t);
export const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const WATER_Y = -0.35;
export const LAKE = { x: 12, z: -128, rx: 50, rz: 74 };
export const KASBAH = { x: 26, z: -236, r: 70 };
/** Abstand zum See (1 = Uferlinie) */
export const lakeQ = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + (fbm2(x / 30, z / 30) - 0.5) * 0.12;

export function H(x, z) {
  // Becken der Oase: Ränder steigen weich an
  const rb = Math.hypot((x - 12) / 170, (z + 140) / 210);
  let h = 34 * sm(cl((rb - 0.5) / 1.0)) + 0.012 * Math.max(0, Math.hypot(x, z + 140) - 400);
  // Hauptdüne: Kamm hinter dem Fahrer, weite Leeseite zur Oase hinunter (die Abfahrt), lange Luvseite dahinter
  const zc = 16 + 6 * Math.sin(x / 37) + 3 * Math.sin(x / 13 + 1), hr = 21 * Math.exp(-(((x - 4) / 140) ** 2)), d = z - zc;
  h += d < 0 ? hr * Math.max(0, 1 - (-d / 72)) ** 1.35 : hr * Math.max(0, 1 - d / 150) ** 1.15;
  // Dünenfelder ringsum: zwei Kammsysteme mit verschiedener Richtung und Wellenlänge, stark verzogen und fleckig
  // gemischt (keine parallelen Reihen); Kammhöhe und -schärfe wechseln von Düne zu Düne
  const far = sm(cl((rb - 0.75) / 0.7)) * (1 - Math.exp(-((x - 4) ** 2 + (z - 10) ** 2) / (90 ** 2)));
  if (far > 0.001) {
    const dune = (qx, qz, D, seed) => { const q = qx + 60 * fbm2(x / 380 + seed, z / 380), k = Math.floor(q / D), a = (q - k * D) / D, ac = 0.62 + 0.14 * hash1(k * 7 + seed);
      const pr = a < ac ? sm(a / ac) ** (1.1 + 0.6 * hash1(k * 3 + seed)) : 0.5 + 0.5 * Math.cos(Math.PI * (a - ac) / (1 - ac)); return pr * (0.35 + 0.65 * hash1(k * 13 + seed)) * (0.5 + 0.5 * fbm2(x / 260 + seed * 3, z / 260)); };
    const A = dune(x * 0.62 + z * 0.78 + 34 * Math.sin(x / 95 + z / 260), z, 165, 5), B = dune(x * 0.95 - z * 0.3 + 25 * Math.sin(z / 120), z, 115, 9);
    const mixw = sm(cl((fbm2(x / 700 + 2, z / 700) - 0.35) / 0.3));
    h += (A * (1 - mixw) * 40 + B * mixw * 28 + Math.max(A, B) * 6) * far;
  }
  // sanftes Wellen im Sand
  h += (fbm2(x / 38, z / 38) - 0.5) * 2.6 + (vnoise2(x / 11, z / 11) - 0.5) * 0.35;
  // Kasbah-Platz eingeebnet
  // Kasbah auf einer flachen Anhöhe über dem See: stufig ansteigend, Gebäude stehen auf Absätzen
  const kd = Math.hypot(x - KASBAH.x, (z - KASBAH.z) * 1.15); if (kd < KASBAH.r + 50) { const w = 1 - sm(cl((kd - KASBAH.r) / 50)), t = cl(1 - kd / (KASBAH.r + 10)), st = Math.floor(t * 4) / 4 + sm(cl((t * 4 - Math.floor(t * 4) - 0.75) / 0.25)) / 4; h += (2.4 + 7 * st - h) * w; }
  // See: flaches Ufer, türkisfarbener Grund
  const lq = lakeQ(x, z); if (lq < 1.6) { const bed = WATER_Y - 2.6 * (1 - Math.min(1, lq) ** 2) - 0.25; h = lq < 1 ? Math.min(h, bed + (lq > 0.85 ? (lq - 0.85) * 2 : 0)) : bed + 0.25 + (h - bed - 0.25) * sm((lq - 1) / 0.6); }
  return h;
}
export function normalAt(x, z, e = 0.4) { const hx = H(x + e, z) - H(x - e, z), hz = H(x, z + e) - H(x, z - e), l = Math.hypot(hx, 2 * e, hz); return [-hx / l, 2 * e / l, -hz / l]; }

/** Höhe genau so, wie das Nah-Gelände sie zeigt (gleiches Raster und gleiche Dreiecksteilung wie PlaneGeometry),
 *  damit Fahrer und Spuren nie im Netz versinken: size/seg/Mitte wie in demo.js */
export const NEARG = { size: 140, cx: 0, cz: -30, seg: { hi: 310, lo: 120 } };
export function meshH(x, z, seg) {
  const step = NEARG.size / seg, x0 = NEARG.cx - NEARG.size / 2, z0 = NEARG.cz - NEARG.size / 2, fx = (x - x0) / step, fz = (z - z0) / step;
  const ix = Math.floor(fx), iz = Math.floor(fz); if (ix < 0 || iz < 0 || ix >= seg || iz >= seg) return H(x, z);
  const u = fx - ix, v = fz - iz, X = (i) => x0 + i * step, Z = (j) => z0 + j * step;
  const a = H(X(ix), Z(iz)), b = H(X(ix), Z(iz + 1)), d = H(X(ix + 1), Z(iz)), c = H(X(ix + 1), Z(iz + 1));
  return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}
export const showH = (x, z) => Math.max(H(x, z), meshH(x, z, NEARG.seg.hi), meshH(x, z, NEARG.seg.lo));
