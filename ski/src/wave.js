// Wellenfeld für den Surfmodus (ohne Grafik, auch in Node testbar).
// Wellen laufen in +z (Richtung Strand), Kämme liegen entlang x. Jede Welle ist asymmetrisch und eigen gestaltet:
//   Vorderseite (Flanke, vor dem Kamm): oben am steilsten (Lippe), unten hohl auslaufend  f(t) = (1 - t)^2 (1 + lip·t)
//   Rückseite: lang und flach                                       b(u) = (1 + cos(pi u)) / 2
// Höhe, Flankenbreite, Rückenlänge, Kammbiegung und Sektionen (höhere/steilere Stellen entlang des Kamms) kommen
// pro Welle aus einem eigenen Startwert. Jede Welle bricht ab einem eigenen Zeitpunkt an ihrer Spitze und „schält“
// sich dann mit 7–9 m/s in eine Richtung am Kamm entlang; dahinter Weißwasser (niedriger, flacher, ohne Lippe). Alles ändert sich nur stetig: Wellen wachsen über 20 s an, laufen lange
// (95–125 s) und klingen über 18 s ab; Form-Parameter wandern entlang des Kamms und mit der Zeit nur langsam.
import { hash1, fbm1 } from './noise.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const sm = (t) => t * t * (3 - 2 * t);

export function createWaveField(opts = {}) {
  const seed = opts.seed ?? 7, c = opts.c ?? 7.5, spacing = opts.spacing ?? 78, z0 = opts.z0 ?? -160;
  const period = spacing / c, chop = opts.chop ?? 0.05, breaking = opts.breaking ?? true;   // breaking: false nur für Tests
  const cache = new Map();
  /** Parameter der Welle Nr. i (fest, aus dem Startwert) */
  function wave(i) {
    let w = cache.get(i); if (w) return w;
    const r = (k) => hash1(seed * 977 + i * 131 + k * 17);
    w = {
      i, t0: i * period,
      A: 1.7 + r(1) * 0.8,                    // Grundhöhe 1,7–2,5 m
      fK: 3.1 + r(2) * 1.0,                   // Flankenbreite = A · fK (größer = flacher)
      Lb: 20 + r(3) * 9,                      // Rückenlänge
      life: 95 + r(4) * 30,                   // Lebensdauer in s
      lip: 0.3 + r(9) * 0.6,
      // Brechen: ab Alter bA an der Spitze xp, Bruchstelle läuft mit vp in Richtung bDir am Kamm entlang
      bA: breaking ? 26 + r(10) * 10 : Infinity, xp: (r(11) - 0.5) * 120, vp: 7 + r(12) * 2, bDir: r(13) < 0.5 ? 1 : -1,
      bend: 2 + r(5) * 4, bendL: 70 + r(6) * 50, sec: 45 + r(7) * 30, ph: r(8) * 100,
    };
    cache.set(i, w); if (cache.size > 64) cache.delete(cache.keys().next().value);
    return w;
  }
  /** Hüllkurve über das Alter: weich an, lange voll, weich aus – nie plötzlich weg */
  const env = (w, t) => { const a = t - w.t0; return a <= 0 || a >= w.life ? 0 : sm(clamp(a / 20)) * (1 - sm(clamp((a - (w.life - 18)) / 18))); };
  /** Höhe und Flankenbreite einer Welle an Stelle x (Sektionen entlang des Kamms, langsam wandernd) */
  /** Lage der Bruchstelle (x) zur Zeit t; vor dem Brechen null */
  const front = (w, t) => { const a = t - w.t0; return a < w.bA ? null : w.xp + w.bDir * w.vp * (a - w.bA); };
  /** 0 = ungebrochen, 1 = Weißwasser; weicher Übergang über 40 m hinter der Bruchstelle, setzt zeitlich weich ein */
  function broken(w, x, t) { const f = front(w, t); if (f == null) return 0; const behind = w.bDir * (f - x), a = t - w.t0; return sm(clamp(behind / 40)) * sm(clamp((a - w.bA) / 10)); }
  function local(w, x, t, out) {
    const a = t - w.t0, s = fbm1(x / w.sec + w.ph + a * 0.004), bf = broken(w, x, t);
    // Schulter: je weiter vor der Bruchstelle, desto flacher und niedriger (die beste Stelle liegt nah an der Bruchstelle)
    const f = front(w, t), ahead = f == null ? 0 : Math.max(0, w.bDir * (x - f)), sh = 1 - 0.45 * sm(clamp((ahead - 10) / 60)) * sm(clamp((a - w.bA) / 10));
    out.A = w.A * (0.72 + 0.5 * s) * env(w, t) * (1 - 0.38 * bf) * sh;   // Weißwasser und ferne Schulter: niedriger
    out.Lf = w.A * w.fK * (1.25 - 0.45 * s) * (1 + 0.6 * bf) * (2 - sh);   // hohe Sektion = steilere Flanke; Weißwasser flacher
    out.bf = bf; out.lip = w.lip + (2 - w.lip) * bf;   // Weißwasser ohne Lippe (runder Kamm)
    out.zc = z0 + c * a + w.bend * (fbm1(x / w.bendL + w.ph * 0.3) - 0.5) * 2;
    out.Lb = w.Lb; return out;
  }
  const L = { A: 0, Lf: 1, zc: 0, Lb: 1, bf: 0, lip: 1 };
  // Flanke: oben am steilsten (Lippe = Rampe), nach unten hohl auslaufend; lip 0.3–0.9 je Welle (kleiner = schärfere Lippe)
  const prof = (xi, Lf, Lb, lip) => { if (xi >= 0) { const t = xi / Lf; if (t >= 1) return 0; const u = 1 - t; return u * u * (1 + lip * t); } const u = -xi / Lb; return u >= 1 ? 0 : (1 + Math.cos(Math.PI * u)) / 2; };
  /** Welle(n), die an z zur Zeit t liegen können */
  function range(z, t) { const a = Math.floor((t - (z + 40 - z0) / c) / period), b = Math.ceil((t - (z - 30 - z0) / c) / period); return [Math.max(0, a), Math.max(0, b)]; }
  function height(x, z, t) {
    let h = 0; const [i0, i1] = range(z, t);
    for (let i = i0; i <= i1; i++) { const w = wave(i); if (t < w.t0 || t > w.t0 + w.life) continue; local(w, x, t, L); const xi = z - L.zc; if (xi > -L.Lb && xi < L.Lf) h += L.A * prof(xi, L.Lf, L.Lb, L.lip); }
    // feine, gleichmäßig laufende Kräuselung (sehr klein, stetig)
    return h + chop * (Math.sin(x * 0.21 + t * 0.9) * Math.sin(z * 0.17 - t * 1.1) + 0.5 * Math.sin(x * 0.05 - z * 0.07 + t * 0.4));
  }
  /** Welle, auf deren Profil der Punkt liegt (größter Beitrag): Abstand zum Kamm, Höhe, Flankenbreite */
  function info(x, z, t, out = {}) {
    out.w = null; out.xi = 0; out.A = 0; out.Lf = 1; out.Lb = 1; out.part = 0; out.bf = 0; let best = 0; const [i0, i1] = range(z, t);
    for (let i = i0; i <= i1; i++) { const w = wave(i); if (t < w.t0 || t > w.t0 + w.life) continue; local(w, x, t, L); const xi = z - L.zc;
      if (xi > -L.Lb - 4 && xi < L.Lf + 12) { const p = L.A * Math.max(prof(xi, L.Lf, L.Lb, L.lip), 0.02); if (p > best) { best = p; out.w = w; out.xi = xi; out.A = L.A; out.Lf = L.Lf; out.Lb = L.Lb; out.part = prof(xi, L.Lf, L.Lb, L.lip); out.bf = L.bf; } } }
    return out;
  }
  const e = 0.25;
  return {
    c, period, z0, height, info, wave,
    /** Steigung der Oberfläche */
    grad(x, z, t, out = [0, 0]) { out[0] = (height(x + e, z, t) - height(x - e, z, t)) / (2 * e); out[1] = (height(x, z + e, t) - height(x, z - e, t)) / (2 * e); return out; },
    /** Wie schnell sich die Oberfläche an festem Ort hebt/senkt (m/s) */
    dhdt(x, z, t) { const d = 1 / 240; return (height(x, z, t + d) - height(x, z, t - d)) / (2 * d); },
    /** Waagerechte Wassergeschwindigkeit in Laufrichtung (Orbitalbewegung): unter dem Kamm vorwärts, im Tal leicht rückwärts */
    waterU(x, z, t, I) { const q = I ?? info(x, z, t, {}); if (!q.w) return 0; return c * ((0.62 + 0.25 * q.bf) * q.part - 0.06) * clamp(q.A / 1.6 + q.bf * 0.5); },   // Weißwasser schiebt stärker
    /** Zeitpunkt, ab dem Welle i reitbar ist, und ihre Kammlage zur Zeit t (für Start und Neustart) */
    crestZ(i, x, t) { local(wave(i), x, t, L); return L.zc; },
    localAt(i, x, t, out = {}) { return Object.assign(out, local(wave(i), x, t, { A: 0, Lf: 1, zc: 0, Lb: 1, bf: 0, lip: 1 })); },
    /** Bruchstelle der Welle i (x) oder null, und wie gebrochen die Welle an x ist */
    breakX(i, t) { return front(wave(i), t); }, brokenAt(i, x, t) { return broken(wave(i), x, t); },
    /** Nummer der besten Welle in der Nähe von z (hoch, noch lange reitbar, nah) – zum Einsetzen nach Sturz oder verlorener Welle */
    bestWave(x, z, t) { let bi = -1, bs = -1e9; for (let i = Math.max(0, Math.floor(t / period) - 12); i <= Math.floor(t / period); i++) { const w = wave(i), a = t - w.t0; if (a < 20 || a > w.life - 22) continue; local(w, x, t, L); const sc = L.A + 0.03 * Math.min(60, w.life - a) - Math.abs(L.zc - z) * 0.02; if (sc > bs) { bs = sc; bi = i; } } return bi; },
  };
}
