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

/** Wellen zur Auswahl. 'standard' ist die bisherige Welle (Grundlage aller Tests).
 *  A = Grundhöhe [min, Spanne], fK = Flankenbreite/Höhe [min, Spanne], vp = Bruchgeschwindigkeit [min, Spanne],
 *  c = Laufgeschwindigkeit, spacing = Abstand im Set; surf = angepasste Fahrwerte (härtere Landungen erlaubt usw.) */
export const WAVE_PRESETS = {
  entspannt: { name: 'Entspannt', info: '1,8–2,5 m · weich, viel Schulter', A: [1.8, 0.7], fK: [3.0, 0.8], vp: [6, 1.5], c: 7, spacing: 74 },
  standard: { name: 'Standard', info: '2,7–3,5 m · hohle Wand', A: [2.7, 0.8], fK: [2.4, 0.8], vp: [7, 2], c: 7.5, spacing: 78 },
  gross: { name: 'Groß', info: '4,2–5,2 m · steil und schnell', A: [4.2, 1.0], fK: [2.2, 0.6], vp: [8.5, 1.5], c: 9, spacing: 96, surf: { hardLand: 15.5, catchA: 4.2 } },
  monster: { name: 'Monster', info: '6–7,5 m · nur für Profis', A: [6, 1.5], fK: [2.0, 0.5], vp: [10, 1.5], c: 10.5, spacing: 118, surf: { hardLand: 18, catchA: 5.5, pump: 9 } },
};
export function createWaveField(opts = {}) {
  const PR = WAVE_PRESETS[opts.preset] ?? WAVE_PRESETS.standard;
  const coast = opts.coast ?? null;
  const seed = opts.seed ?? 7, c = opts.c ?? PR.c, spacing = opts.spacing ?? PR.spacing, z0 = opts.z0 ?? -160;
  const period = spacing / c, chop = opts.chop ?? 0.05, breaking = opts.breaking ?? true;   // breaking: false nur für Tests
  const cache = new Map();
  /** Parameter der Welle Nr. i (fest, aus dem Startwert) */
  function wave(i) {
    let w = cache.get(i); if (w) return w;
    const r = (k) => hash1(seed * 977 + i * 131 + k * 17);
    w = {
      i, t0: i * period,
      A: PR.A[0] + r(1) * PR.A[1],            // Grundhöhe (Standard 2,7–3,5 m)
      fK: PR.fK[0] + r(2) * PR.fK[1],         // Flankenbreite = A · fK (größer = flacher)
      Lb: (20 + r(3) * 9) * Math.max(1, PR.A[0] / 2.7),   // Rückenlänge, bei großen Wellen länger
      life: 95 + r(4) * 30,                   // Lebensdauer in s
      lip: 0.3 + r(9) * 0.6,
      // Brechen: ab Alter bA an der Spitze xp, Bruchstelle läuft mit vp in Richtung bDir am Kamm entlang
      bA: breaking ? 26 + r(10) * 10 : Infinity, xp: (r(11) - 0.5) * 120, vp: PR.vp[0] + r(12) * PR.vp[1], bDir: r(13) < 0.5 ? 1 : -1,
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
  /** 0 = ungebrochen, 1 = Weißwasser; weicher Übergang über 55 m hinter der Bruchstelle, setzt zeitlich weich ein */
  function broken(w, x, t) { const f = front(w, t); if (f == null) return 0; const behind = w.bDir * (f - x), a = t - w.t0; return sm(clamp(behind / 55)) * sm(clamp((a - w.bA) / 12)); }
  function local(w, x, t, out) {
    const a = t - w.t0, s = fbm1(x / w.sec + w.ph + a * 0.004), bf = broken(w, x, t);
    // Schulter: je weiter vor der Bruchstelle, desto flacher und niedriger (die beste Stelle liegt nah an der Bruchstelle)
    const f = front(w, t), ahead = f == null ? 0 : Math.max(0, w.bDir * (x - f)), sh = 1 - 0.24 * sm(clamp((ahead - 10) / 75)) * sm(clamp((a - w.bA) / 12));
    out.A = w.A * (0.72 + 0.5 * s) * env(w, t) * (1 - 0.38 * bf) * sh;   // Weißwasser und ferne Schulter: niedriger
    out.Lf = w.A * w.fK * (1.25 - 0.45 * s) * (1 + 0.6 * bf) * (1 + 0.35 * (1 - sh));   // hohe Sektion = steilere Flanke; Weißwasser flacher
    out.bf = bf; out.lip = Math.max(-0.75, w.lip - (1 - sh) * 5) * (1 - bf) + 2 * bf; // Schulter behält eine hohle obere Wand, Weißwasser rundet ab
    out.zc = z0 + c * a + w.bend * (fbm1(x / w.bendL + w.ph * 0.3) - 0.5) * 2;
    out.Lb = w.Lb; out.peel = bf; out.shore = 0;
    if (coast) {
      // The shoaling factor follows the crest, not the observer. Broaden with height
      // to avoid unrealistic temporal slopes; the beach disperses energy gently.
      const k = coast.shoal(x, out.zc), wash = coast.wash(x, out.zc);
      out.A *= k * (1 - 0.94 * wash);
      out.Lf *= k * (1 + 0.35 * wash); out.Lb *= k;
      out.bf = 1 - (1 - bf) * (1 - wash); out.shore = wash;
      out.lip += (2 - out.lip) * wash;
      // Bound the analytic steepness of the forward profile. At higher phase
      // speeds and on a shoal, increase wavelength instead of moving a cliff
      // through stationary riders faster than the fixed-step contact can resolve.
      const deriv = Math.max(1.7,(2-out.lip)*(1+Math.max(0,-out.lip)*2.2));
      out.Lf = Math.max(out.Lf, out.A*deriv / (10.4/c));
    }
    return out;
  }
  const L = { A: 0, Lf: 1, zc: 0, Lb: 1, bf: 0, lip: 1 };
  // Flanke: oben am steilsten (Lippe = Rampe), nach unten hohl auslaufend; eine schärfere Schulter kann lip < 0 haben.
  const prof = (xi, Lf, Lb, lip) => {
    if (xi >= 0) {
      let t = xi / Lf;
      if (t >= 1) return 0;
      // In der oberen Schulter wird die Wand zusätzlich hohl: nur oberstes Viertel,
      // streng monoton und stetig; Höhe, Fuß und untere Fahrfläche bleiben gleich.
      if (t < 0.25 && lip < 0) t += (-lip) * 2.2 * t * (1 - t / 0.25) ** 2;
      const u = 1 - t; return u * u * (1 + lip * t);
    }
    const u = -xi / Lb;
    return u >= 1 ? 0 : (1 + Math.cos(Math.PI * u)) / 2;
  };
  /** Welle(n), die an z zur Zeit t liegen können */
  const RK = Math.max(1, PR.A[0] / 2.7) * (PR.A[0] > 2.7 ? 1.3 : 1) * (coast ? 2.8 : 1);   // große Wellen: längerer Rücken, breitere Flanke -> größerer Suchbereich
  function range(z, t) { const a = Math.floor((t - (z + 40 * RK - z0) / c) / period), b = Math.ceil((t - (z - 30 * RK - z0) / c) / period); return [Math.max(0, a), Math.max(0, b)]; }
  function height(x, z, t) {
    let h = 0; const [i0, i1] = range(z, t);
    for (let i = i0; i <= i1; i++) { const w = wave(i); if (t < w.t0 || t > w.t0 + w.life) continue; local(w, x, t, L); const xi = z - L.zc; if (xi > -L.Lb && xi < L.Lf) h += L.A * prof(xi, L.Lf, L.Lb, L.lip); }
    // feine, gleichmäßig laufende Kräuselung (sehr klein, stetig)
    h += chop * (Math.sin(x * 0.21 + t * 0.9) * Math.sin(z * 0.17 - t * 1.1) + 0.5 * Math.sin(x * 0.05 - z * 0.07 + t * 0.4));
    return coast ? coast.surface(h, x, z) : h;
  }
  /** Render-Abtastung derselben Höhenfunktion, eine ganze z-Spalte pro Aufruf.
   *  Das lokale Profil jeder Welle nur einmal auswerten, statt für jeden Rasterpunkt.
   *  H und foam können interleaved sein; die Physik nutzt unverändert height/grad/dhdt.
   */
  function sampleColumn(x, z0, dz, count, t, H, foam, offset = 0, stride = 1, crest = null) {
    for (let j = 0, k = offset; j < count; j++, k += stride) {
      const z = z0 + j * dz;
      H[k] = chop * (Math.sin(x * 0.21 + t * 0.9) * Math.sin(z * 0.17 - t * 1.1) + 0.5 * Math.sin(x * 0.05 - z * 0.07 + t * 0.4));
      foam[k] = 0; if (crest) crest[k] = 0;
    }
    const [i0] = range(z0 + (count - 1) * dz + 14, t), [, i1] = range(z0 - 14, t);
    for (let i = i0; i <= i1; i++) {
      const w = wave(i);
      if (t < w.t0 || t > w.t0 + w.life) continue;
      local(w, x, t, L);
      const first = Math.max(0, Math.ceil((L.zc - L.Lb - z0) / dz));
      const last = Math.min(count - 1, Math.floor((L.zc + Math.max(L.Lf, L.bf > 0 ? L.Lf * 1.3 + 14 : 0) - z0) / dz));
      for (let j = first; j <= last; j++) {
        const k = offset + j * stride, xi = z0 + j * dz - L.zc;
        if (xi > -L.Lb && xi < L.Lf) H[k] += L.A * prof(xi, L.Lf, L.Lb, L.lip);
        if (crest && L.A > 0.2 && Math.abs(xi) < 1.7) {
          const q = xi / (0.25 + 0.14 * L.A);
          crest[k] = Math.max(crest[k], Math.exp(-q * q) * clamp(L.A / 2.3) * sm(clamp((L.A - .2) / .6)) * (1 - L.bf));
        }
        if (L.bf > 0 && xi > -4 && xi < L.Lf * 1.3 + 14) {
          const frontFade = 1 - sm(clamp((xi - L.Lf * 0.7) / (L.Lf * 0.6 + 14)));
          const backFade = sm(clamp((xi + 4) / 3));
          foam[k] = Math.max(foam[k], L.bf * frontFade * backFade);
        }
      }
    }
    if (coast) for (let j = 0, k = offset; j < count; j++, k += stride) {
      const z = z0 + j * dz, d = coast.distance(x,z);
      H[k] = coast.surface(H[k],x,z);
      // Foam sheet near beach; the narrow, travelling swash crests are still animated.
      const swash = (0.32 + .35 * Math.sin(d * .24 + t * 1.15)**2) * coast.wash(x,z);
      foam[k] = d > 0 ? Math.max(foam[k], swash * sm(clamp(d/3))) : 0;
      if (crest) crest[k] *= 1 - coast.wash(x,z);
    }
  }
  /** Welle, auf deren Profil der Punkt liegt (größter Beitrag): Abstand zum Kamm, Höhe, Flankenbreite */
  function info(x, z, t, out = {}) {
    out.w = null; out.xi = 0; out.A = 0; out.Lf = 1; out.Lb = 1; out.part = 0; out.bf = 0; out.peel = 0; out.shore = 0; let best = 0; const [i0, i1] = range(z, t);
    for (let i = i0; i <= i1; i++) { const w = wave(i); if (t < w.t0 || t > w.t0 + w.life) continue; local(w, x, t, L); const xi = z - L.zc;
      if (xi > -L.Lb - 4 && xi < L.Lf + 12) { const p = L.A * Math.max(prof(xi, L.Lf, L.Lb, L.lip), 0.02); if (p > best) { best = p; out.w = w; out.xi = xi; out.A = L.A; out.Lf = L.Lf; out.Lb = L.Lb; out.part = prof(xi, L.Lf, L.Lb, L.lip); out.bf = L.bf; out.peel = L.peel; out.shore = L.shore; } } }
    return out;
  }
  const e = 0.25;
  return {
    c, period, z0, height, info, wave, sampleColumn, preset: PR, coast,
    /** Steigung der Oberfläche */
    grad(x, z, t, out = [0, 0]) { out[0] = (height(x + e, z, t) - height(x - e, z, t)) / (2 * e); out[1] = (height(x, z + e, t) - height(x, z - e, t)) / (2 * e); return out; },
    /** Wie schnell sich die Oberfläche an festem Ort hebt/senkt (m/s) */
    dhdt(x, z, t) { const d = 1 / 240; return (height(x, z, t + d) - height(x, z, t - d)) / (2 * d); },
    /** Waagerechte Wassergeschwindigkeit in Laufrichtung (Orbitalbewegung): unter dem Kamm vorwärts, im Tal leicht rückwärts */
    waterU(x, z, t, I) { const q = I ?? info(x, z, t, {}); if (!q.w) return 0; return c * ((0.62 + 0.25 * q.bf) * q.part - 0.06) * clamp(q.A / 1.6 + q.bf * 0.5) * (coast ? 1-.7*coast.wash(x,z) : 1); },   // Weißwasser schiebt stärker
    /** Zeitpunkt, ab dem Welle i reitbar ist, und ihre Kammlage zur Zeit t (für Start und Neustart) */
    crestZ(i, x, t) { local(wave(i), x, t, L); return L.zc; },
    localAt(i, x, t, out = {}) { return Object.assign(out, local(wave(i), x, t, { A: 0, Lf: 1, zc: 0, Lb: 1, bf: 0, lip: 1 })); },
    /** Bruchstelle der Welle i (x) oder null, und wie gebrochen die Welle an x ist */
    breakX(i, t) { return front(wave(i), t); }, brokenAt(i, x, t) { return broken(wave(i), x, t); },
    /** Nummer der besten Welle in der Nähe von z (hoch, noch lange reitbar, nah) – zum Einsetzen nach Sturz oder verlorener Welle */
    bestWave(x, z, t) { let bi = -1, bs = -1e9; for (let i = Math.max(0, Math.floor(t / period) - 12); i <= Math.floor(t / period); i++) { const w = wave(i), a = t - w.t0; if (a < 20 || a > w.life - 22) continue; local(w, x, t, L); const sc = L.A + 0.03 * Math.min(60, w.life - a) - Math.abs(L.zc - z) * 0.02; if (sc > bs) { bs = sc; bi = i; } } return bi; },
  };
}
