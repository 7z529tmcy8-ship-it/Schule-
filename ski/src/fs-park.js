// Desert Freestyle: der Park ist EINE feste Strecke in Serpentinen, in die Leeseite einer großen Düne geschnitten.
// Fünf schräge Bahnen, dazwischen Steilkurven (Kehren). Jede Bahn ist eine Rinne mit Wand bergauf und Wall talwärts,
// die anderen Bahnen sieht man unter sich. Alle Hindernisse liegen hintereinander auf der Strecke, unten ist das Ziel.
// Koordinaten: x seitlich, s = -z talwärts. t = Weg entlang der Strecke (Meter ab Start).
import { sm, clamp, fbm2 } from './noise.js';

const A = (22 * Math.PI) / 180, R = 14;   // Neigung der Bahnen gegen die Höhenlinie, Radius der Kehren
/** Bahnen von oben nach unten: Länge, halbe Breite, Gefälle */
const LANES = [
  { L: 175, w: 8, g: 0.14 },
  { L: 165, w: 8, g: 0.14 },
  { L: 165, w: 8, g: 0.14 },
  { L: 160, w: 9, g: 0.08 },   // Halfpipe-Bahn: flacher, sonst wird sie zu schnell
  { L: 178, w: 8, g: 0.14 },
];
const ARC_G = 0.06;   // Gefälle in den Kehren
export const PARK_T = { start: 8, finish: 944, v0: 14 };

// ---------- Hindernisse (t = Weg ab Start)
const TABLES = [
  { s: 150, H: 2.4, Lu: 10, T: 4, Ld: 14, W: 9 },
  { s: 245, H: 3.4, Lu: 12, T: 6, Ld: 20, W: 9 },
  { s: 340, H: 3.8, Lu: 13, T: 6, Ld: 20, W: 9 },
  { s: 526, H: 4.3, Lu: 13, T: 8, Ld: 26, W: 9 },
  { s: 887, H: 5.4, Lu: 14, T: 10, Ld: 30, W: 9 },
];
const HILLS = [[50, 1.4, 14], [76, 1.9, 16]];
const DROPS = [[452, 20]];
const PIPE = { t0: 618, t1: 752, v0: 630, v1: 740, D: 4.4, W: 18 };   // Halfpipe (v0..v1: Wände senkrecht)
/** Rails und Boxen: Anfang, Länge, Art */
const RAILS = [[99, 14, 'box'], [288, 16, 'rail'], [420, 12, 'box'], [812, 22, 'rail']];

function tableH(T, t, v) {
  const a = t - (T.s - T.Lu); if (a < 0 || a > T.Lu + T.T + T.Ld) return 0;
  const wl = 1 - sm(clamp((Math.abs(v) - T.W / 2) / 3.5)); if (wl <= 0) return 0;
  let h;
  if (a < T.Lu) h = T.H * (a / T.Lu) ** 2;
  else if (a < T.Lu + T.T) h = T.H;
  else h = T.H * (0.5 + 0.5 * Math.cos(Math.PI * (a - T.Lu - T.T) / T.Ld));
  return h * wl;
}
function hillH(t, tc, H, L) { const a = (t - tc) / L; if (a < -1 || a > 0.7) return 0; return a < 0 ? H * sm(a + 1) : H * (1 - sm(a / 0.7)); }
function dropH(t, td, Lp, g) {
  const ta = td - Lp, Ld = 10; if (t < ta || t > td + Ld) return 0;
  const D = g * Lp * 0.9;
  if (t <= td) { const k = (t - ta) / Lp; return g * Lp * (k < 0.2 ? (k * k) / 0.4 : k - 0.1); }
  return D * (0.5 + 0.5 * Math.cos(Math.PI * (t - td) / Ld));
}

export function makePark({ xc, s0 }) {
  // ---------- Stücke bauen: Bahn, Kehre, Bahn, ...
  const pieces = []; let px = 0, ps = 0, t = 0;
  LANES.forEach((ln, k) => {
    const dir = k % 2 ? -1 : 1, fx = dir * Math.cos(A), fs = Math.sin(A);
    pieces.push({ type: 'lane', k, x: px, s: ps, fx, fs, rx: fs, rs: -fx, L: ln.L, t0: t, t1: t + ln.L, w: ln.w, down: fx > 0 ? -1 : 1 });
    px += fx * ln.L; ps += fs * ln.L; t += ln.L;
    if (k === LANES.length - 1) return;
    // Kehre: Bahn nach rechts unten -> Linkskurve (gegen den Uhrzeigersinn in x/s), sonst Rechtskurve
    const sg = dir > 0 ? 1 : -1, lx = -fs * sg, ls = fx * sg, cx = px + lx * R, cs = ps + ls * R, a0 = Math.atan2(ps - cs, px - cx), sweep = Math.PI - 2 * A;
    pieces.push({ type: 'arc', k, cx, cs, a0, sg, sweep, L: R * sweep, t0: t, t1: t + R * sweep, w: 8 });
    t += R * sweep;
    px = cx + R * Math.cos(a0 + sg * sweep); ps = cs + R * Math.sin(a0 + sg * sweep);
  });
  const T_END = t;
  // in die Mitte schieben
  let x0 = 1e9, x1 = -1e9, sA = 1e9, sB = -1e9;
  const sample = [];
  for (let q = 0; q <= T_END; q += 2) { const c = center(q); sample.push(c); x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); sA = Math.min(sA, c.s); sB = Math.max(sB, c.s); }
  const dx = xc - (x0 + x1) / 2, ds = s0 - sA;
  for (const p of pieces) { if (p.type === 'lane') { p.x += dx; p.s += ds; } else { p.cx += dx; p.cs += ds; } }
  x0 += dx; x1 += dx; sA += ds; sB += ds;

  /** Punkt und Richtung auf der Mittellinie */
  function center(q) {
    const p = pieceAt(q), u = q - p.t0;
    if (p.type === 'lane') return { x: p.x + p.fx * u, s: p.s + p.fs * u, fx: p.fx, fs: p.fs, p };
    const a = p.a0 + p.sg * (u / R); return { x: p.cx + R * Math.cos(a), s: p.cs + R * Math.sin(a), fx: -Math.sin(a) * p.sg, fs: Math.cos(a) * p.sg, p };
  }
  function pieceAt(q) { for (const p of pieces) if (q <= p.t1) return p; return pieces[pieces.length - 1]; }

  // ---------- Höhe entlang der Strecke (relativ zum Start), weiche Übergänge beim Gefälle
  function slopeAt(q) {
    const p = pieceAt(q);
    let g = p.type === 'arc' ? ARC_G : LANES[p.k].g;
    // Übergänge über je 8 m glätten
    const prev = pieces[pieces.indexOf(p) - 1], next = pieces[pieces.indexOf(p) + 1], gOf = (pp) => (pp.type === 'arc' ? ARC_G : LANES[pp.k].g);
    if (prev && q - p.t0 < 8) g = gOf(prev) + (g - gOf(prev)) * sm(0.5 + (q - p.t0) / 16);
    if (next && p.t1 - q < 8) g = g + (gOf(next) - g) * sm(0.5 - (p.t1 - q) / 16);
    if (q < 30) g *= sm(clamp((q - 14) / 16));   // flacher Start
    if (q > PARK_T.finish + 4) g = -0.16 * sm(clamp((q - PARK_T.finish - 4) / 10));   // Auslauf bergauf
    return g;
  }
  const HT = [0]; for (let q = 0; q < T_END + 2; q += 0.5) HT.push(HT[HT.length - 1] - slopeAt(q + 0.25) * 0.5);
  const hRel = (q) => { const i = clamp(q, 0, T_END + 1) / 0.5, k = Math.floor(i); return HT[k] + (HT[k + 1] - HT[k]) * (i - k); };
  // Gesamtgefälle der Düne (für das Gelände rundherum)
  const drop = -hRel(T_END - 40), slope = drop / (sB - sA);

  // ---------- Hindernisse auf der Bahn
  function featH(q, v, w) {
    let h = 0;
    for (const T of TABLES) h += tableH(T, q, v);
    { const wl = 1 - sm(clamp((Math.abs(v) - w + 3) / 3)); for (const [tc, H, L] of HILLS) h += hillH(q, tc, H, L) * wl; for (const [td, Lp] of DROPS) h += dropH(q, td, Lp, 0.14) * wl; }
    if (q > PIPE.t0 - 2 && q < PIPE.t1 + 2) { const e = sm(clamp((q - PIPE.t0) / 30)) * sm(clamp((PIPE.t1 - q) / 30)), k = clamp(Math.abs(v) / (PIPE.W / 2)); h -= PIPE.D * (1 - k ** 4) * e; }
    return h;
  }

  // ---------- Projektion auf ein Stück: t, seitlicher Abstand v (rechts positiv), Überstand e, Radius-Abstand r (Kehren)
  const PR = { t: 0, v: 0, e: 0, r: 0, cx: 0, cs: 0 };
  function project(p, x, s, o = PR) {
    if (p.type === 'lane') {
      const qx = x - p.x, qs = s - p.s, al = qx * p.fx + qs * p.fs, ac = clamp(al, 0, p.L);
      o.t = p.t0 + ac; o.e = al - ac; o.v = qx * p.rx + qs * p.rs; o.r = 0; o.cx = p.x + p.fx * ac; o.cs = p.s + p.fs * ac; return o;
    }
    const qx = x - p.cx, qs = s - p.cs, rho = Math.hypot(qx, qs);
    let d = (Math.atan2(qs, qx) - p.a0) * p.sg; const mid = p.sweep / 2;
    d = ((((d - mid + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI + mid;
    const dc = clamp(d, 0, p.sweep), a = p.a0 + p.sg * dc;
    o.t = p.t0 + dc * R; o.e = rho * (d - dc); o.r = rho - R; o.v = p.sg * (rho - R); o.cx = p.cx + R * Math.cos(a); o.cs = p.cs + R * Math.sin(a); o.rho = rho; return o;
  }

  let base = () => 0, H0 = 0;
  const hAbs = (q) => H0 + hRel(q);
  const cache = pieces.map(() => ({ t: 0, v: 0, e: 0, r: 0, cx: 0, cs: 0, rho: 0 }));
  const BOX = { x0: x0 - 40, x1: x1 + 40, s0: sA - 45, s1: sB + 45 }, FADE = 55;
  const inBox = (x, s) => x > BOX.x0 - FADE && x < BOX.x1 + FADE && s > BOX.s0 - FADE && s < BOX.s1 + FADE;

  /** Geländehöhe im Park und Anteil (1 = ganz Park, 0 = normales Gelände) */
  const OUT = { h: 0, m: 0 };
  function ground(x, s) {
    if (!inBox(x, s)) return null;
    const ox = Math.max(0, BOX.x0 - x, x - BOX.x1), os = Math.max(0, BOX.s0 - s, s - BOX.s1);
    const m = (1 - sm(clamp(ox / FADE))) * (1 - sm(clamp(os / FADE)));
    const bs = base(s);
    let wsum = 1 / 2500, rsum = 0, Dmin = 1e9, osum = 0, fsum = 0, bump = 0;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i], c = project(p, x, s, cache[i]), D = Math.hypot(c.v, c.e); Dmin = Math.min(Dmin, D);
      // Mittelpunkt der Kehre: dort ist die Höhe eindeutig (Mittelwert der Kehre)
      let hc = hAbs(c.t), cs = c.cs;
      if (p.type === 'arc') { const k = sm(clamp(c.rho / R)), hm = hAbs((p.t0 + p.t1) / 2); hc = hm + (hc - hm) * k; cs = p.cs + (cs - p.cs) * k; }
      // an Start und Ende der Strecke läuft die Bank langsam in die Düne aus (sonst steht dort eine Kante)
      const cap = (i === 0 && c.e < 0) || (i === pieces.length - 1 && c.e > 0), eF = cap ? 45 : 8;
      const W = (1 / (D * D + 9)) * (1 - sm(clamp((Math.abs(c.e) - 2) / eF))); wsum += W; rsum += W * (hc - base(cs));
      const av = Math.abs(c.v), w = p.k === 3 && p.type === 'lane' ? LANES[3].w : p.w, sx = av - w, endF = 1 - sm(clamp(Math.abs(c.e) / (cap ? 16 : 3)));
      // Bahnboden
      // talwärts (und in den Kehren außen) trägt der Boden noch den Wall, erst dahinter geht es in die Düne über
      const lowSide = p.type === 'lane' ? Math.sign(c.v) === p.down : true, ext = p.type === 'arc' && c.r > 0 ? 6 : lowSide ? 3 : 0;
      const om = (1 - sm(clamp((sx - ext) / (ext ? 4.5 : 3.5)))) * endF;
      if (om > 0) {
        let F = hc + featH(c.t, clamp(c.v, -w, w), w) * (1 - sm(clamp((av - w + 1) / 1)));
        if (p.type === 'arc') { const k = (c.t - p.t0) / p.L; F += 0.16 * Math.sin(Math.PI * k) * clamp(c.r, -w, w); }   // Steilkurve: außen höher
        osum += om; fsum += om * F;
      }
      // Wälle und Wände neben dem Boden
      if (sx > 0) {
        const ef = 1 - sm(clamp(Math.abs(c.e) / 5));
        let b = 0;
        if (p.type === 'lane') { if (Math.sign(c.v) === p.down) b = 3 * (sx < 2.5 ? sm(sx / 2.5) : 1 - sm(clamp((sx - 2.5) / 4))); }
        else if (c.r > 0) { const k = Math.sin(Math.PI * clamp((c.t - p.t0) / p.L)); b = (2.5 + 4 * k) * sm(clamp(sx / 5)) * (1 - sm(clamp((sx - 7) / 7))); }
        else b = 1.8 * (sx < 2 ? sm(sx / 2) : 1 - sm(clamp((sx - 2) / 4)));
        bump = Math.max(bump, b * ef);
      }
      // Rückwand hinter dem Start, Endwand hinter dem Ziel
      if (p.type === 'lane' && (i === 0 ? c.e < 0 : i === pieces.length - 1 ? c.e > 0 : false)) {
        const ee = Math.abs(c.e); bump = Math.max(bump, 6 * sm(clamp(ee / 6)) * (1 - sm(clamp((ee - 9) / 18))) * (1 - sm(clamp((av - w - 6) / 6))));
      }
    }
    const hill = bs + rsum / wsum + (fbm2(x / 34, s / 34) - 0.5) * 5 * sm(clamp((Dmin - 16) / 12)) + 0.004 * Math.max(0, Math.abs(x - xc) - (x1 - x0) / 2 - 12) ** 2;
    let h = hill;
    if (osum > 0) h += (fsum / osum - hill) * Math.min(1, osum);
    OUT.h = h + bump; OUT.m = m; return OUT;
  }

  /** Lage auf der Strecke (für Physik, Farben, Neustart) */
  const PSEUDO = { id: 'park', name: 'Desert Freestyle', diff: 'park', park: 1, fs: 1 };
  const PIPEP = { ...PSEUDO, pipe: { s0: PIPE.t0, s1: PIPE.t1, t0: PIPE.v0, t1: PIPE.v1, D: PIPE.D, W: PIPE.W } };
  function info(x, s, out) {
    if (!inBox(x, s)) return null;
    let best = -1, bd = 1e9;
    for (let i = 0; i < pieces.length; i++) { const c = project(pieces[i], x, s, cache[i]), D = Math.hypot(c.v, c.e); if (D < bd) { bd = D; best = i; } }
    const p = pieces[best], c = cache[best], w = p.type === 'lane' && p.k === 3 ? LANES[3].w : p.w, cl = center(c.t);
    out.d = Math.hypot(Math.max(0, Math.abs(c.v) - w), c.e) + Math.min(0, Math.abs(c.v) - w); out.du = c.v; out.w = w; out.t = c.t;
    out.p = c.t > PIPE.t0 - 5 && c.t < PIPE.t1 + 5 ? PIPEP : PSEUDO;
    out.lx = cl.fs; out.lz = cl.fx;   // Richtung „rechts“ in x/z
    return out;
  }
  /** Pose auf der Strecke bei Weg t */
  function pose(q, out = {}) { const c = center(q); out.x = c.x; out.z = -c.s; out.yaw = Math.atan2(-c.fx, c.fs); out.t = q; return out; }
  /** Punkt neben der Strecke */
  function at(q, v = 0) { const c = center(q); return { x: c.x + c.fs * v, z: -(c.s - c.fx * v), fx: c.fx, fs: c.fs }; }

  // Bremssand vor jeder Kehre: dort wird man auf ein Tempo gebremst, mit dem die Steilkurve sicher hält
  const ARCS = pieces.filter((p) => p.type === 'arc');
  /** 0..1: wie stark an Weg t gebremst wird */
  function slowAt(q) { let k = 0; for (const p of ARCS) k = Math.max(k, sm(clamp((q - (p.t0 - 34)) / 10)) * (1 - sm(clamp((q - (p.t0 + p.L * 0.45)) / 8)))); return k; }
  const DI = {};
  /** Sand bremst über VMAX, im Bremssand über VSLOW */
  function drag(P, dt) {
    if (!P.ground || P.rail || P.crash > 0 || !info(P.x, -P.z, DI)) return;
    const cap = VMAX + (VSLOW - VMAX) * slowAt(DI.t), v = Math.hypot(P.vx, P.vy, P.vz); if (v <= cap) return;
    const k = Math.max(0, 1 - ((v - cap) * 1.8 * dt) / v); P.vx *= k; P.vy *= k; P.vz *= k;
  }

  const park = {
    slowAt, drag,
    pieces, T_END, BOX, drop, slope, sA, sB, x0, x1, xc, inBox, ground, info, pose, at, center,
    floorH: (q) => hAbs(q), tables: TABLES, hills: HILLS, drops: DROPS, pipe: PIPE, railDefs: RAILS, R,
    /** Grundhöhe (Funktion der Strecke s) und Starthöhe setzen */
    setBase(fn, h0) { base = fn; H0 = h0; },
  };
  return park;
}

/** Weicher Sand im Park: über VMAX bremst der Sand etwas (sonst wird man durch das Carven immer schneller), vor den Kehren auf VSLOW */
export const VMAX = 22, VSLOW = 14;
