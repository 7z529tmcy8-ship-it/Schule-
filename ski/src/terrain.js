// Der Berg: eine endlose Abfahrt Richtung -z. s = -z ist die Strecke ab dem Start.
// Alles wird aus Funktionen berechnet (gleiche Welt bei jedem Start), Physik und Grafik nutzen dieselben Höhen.
import { fbm1, fbm2, vnoise2, hash1, sm, clamp, lerp } from './noise.js';

export const PW = 20;          // halbe Pistenbreite
export const LIFT_U = -48;     // Sessellift links neben der Piste
export const ZONE_LEN = 900;

export const ZONES = {
  pulver: { name: 'Pulverhang', slope: 0.34, trees: 0.5, kick: 0.14 },
  park: { name: 'Funpark', slope: 0.3, trees: 0.35, kick: 0.8 },
  wald: { name: 'Waldabfahrt', slope: 0.37, trees: 1.0, kick: 0.08, narrow: 0.62 },
  buckel: { name: 'Buckelpiste', slope: 0.41, trees: 0.6, kick: 0.05, moguls: 1 },
  steil: { name: 'Steilwand', slope: 0.5, trees: 0.4, kick: 0.06, drops: 1 },
  slalom: { name: 'Slalom', slope: 0.38, trees: 0.6, kick: 0, gates: 1 },
};
const ORDER = ['pulver', 'park', 'wald', 'buckel', 'slalom', 'steil'];
export const zoneIdx = (s) => Math.floor(Math.max(0, s) / ZONE_LEN);
const zoneCache = new Map();
export function zoneAt(s) {
  const i = zoneIdx(s);
  let z = zoneCache.get(i);
  if (!z) {
    if (i === 0) z = 'pulver'; else if (i === 1) z = 'park';
    else { const prev = zoneCache.get(i - 1) ?? (zoneAt((i - 1) * ZONE_LEN), zoneCache.get(i - 1)); let k = Math.floor(hash1(i * 7919 + 13) * ORDER.length); if (ORDER[k] === prev) k = (k + 1) % ORDER.length; z = ORDER[k]; }
    zoneCache.set(i, z);
  }
  return ZONES[z];
}
/** Zonen-Wert mit weichem Übergang in den letzten 120 m */
export function zf(s, k, d = 0) {
  const a = zoneAt(s), va = a[k] ?? d; if (s < 0) return va;
  const f = s - zoneIdx(s) * ZONE_LEN; if (f < ZONE_LEN - 120) return va;
  const vb = zoneAt(s + 130)[k] ?? d; return lerp(va, vb, sm((f - (ZONE_LEN - 120)) / 120));
}

function slopeAt(s) {
  const z = zf(s, 'slope', 0.34) + 0.06 * (fbm1(s / 220 + 5) - 0.5);
  return s < 70 ? lerp(0.16, z, sm(clamp(s / 70))) : z;
}
const TB = 5, tab = [0];
export function baseH(s) {
  if (s <= 0) return -0.16 * s;
  const i = s / TB, k = Math.floor(i);
  while (tab.length <= k + 1) { const j = tab.length; tab.push(tab[j - 1] - slopeAt((j - 0.5) * TB) * TB); }
  return tab[k] + (tab[k + 1] - tab[k]) * (i - k);
}
export const center = (s) => 70 * (fbm1(s / 700 + 1.7) - 0.5) * 2 + 25 * Math.sin(s / 310) - 70 * (fbm1(1.7) - 0.5) * 2;
export const pwAt = (s) => PW * zf(s, 'narrow', 1);

// Kanten quer über die Piste (Steilwand): vor der Kante flacher, dann 3 m steil runter → Luftstand
function dropsAt(s) {
  const i = Math.floor(s / 140); let h = 0;
  for (const k of [i, i + 1]) {
    if (hash1(k * 31 + 7) < 0.35) continue;
    const sp = k * 140 + 70, D = 3 + hash1(k * 31 + 8) * 3;
    if (s > sp - 30 && s < sp) h += D * sm((s - (sp - 30)) / 30);
    else if (s >= sp && s < sp + 3) h += D * (1 - sm((s - sp) / 3));
  }
  return h;
}
// Felsklippen abseits der Piste
function cliffsAt(s, u, pw) {
  const au = Math.abs(u); if (au < pw + 22) return 0;
  const i = Math.floor(s / 80); let h = 0;
  for (const k of [i, i + 1]) for (const side of [-1, 1]) {
    const r = hash1(k * 53 + side * 11 + 3); if (r < 0.5) continue;
    const sp = k * 80 + 40, uc = side * (pw + 42 + hash1(k * 53 + side) * 50), W = 36;
    const w = 1 - sm(clamp((Math.abs(u - uc) - W / 2) / 8)); if (w <= 0) continue;
    const D = 6 + r * 7;
    if (s > sp - 25 && s < sp) h += D * sm((s - (sp - 25)) / 25) * w;
    else if (s >= sp && s < sp + 4) h += D * (1 - sm((s - sp) / 4)) * w;
  }
  return h;
}

/** Geländehöhe ohne Kicker (für das Gelände-Netz) */
export function groundH(x, z) {
  const s = -z, u = x - center(s), pw = pwAt(s), au = Math.abs(u);
  let h = baseH(s) + 0.0016 * u * u + Math.max(0, au - 130) ** 2 * 0.004;
  const off = sm(clamp((au - pw) / 12));
  h += (fbm2(x / 40, z / 40) - 0.5) * (1.0 + 3.5 * off) + (vnoise2(x / 9, z / 9) - 0.5) * 0.6 * off;
  const mog = zf(s, 'moguls'); if (mog > 0 && au < pw + 6) h += mog * 0.55 * (1 - off) * Math.sin(u * 0.62 + s * 0.31) * Math.sin(s * 0.58 - u * 0.2);
  const dr = zf(s, 'drops'); if (dr > 0) h += dropsAt(s) * dr * (1 - off);
  h += cliffsAt(s, u, pw);
  if (s > -40 && s < 25) { const w = 1 - sm(clamp((au - 26) / 10)); h = lerp(h, baseH(s), w * (1 - sm(clamp((s - 5) / 20)))); }   // Startplattform eben
  return h;
}

// ---- Kicker (Schanzen): pro 55-m-Abschnitt höchstens einer
const kCache = new Map();
export function kickerSlot(i) {
  if (kCache.has(i)) return kCache.get(i);
  let k = null; const sk = i * 55 + 30;
  if (sk > 90) {
    const p = zf(sk, 'kick', 0), r = hash1(i * 977 + 5);
    if (r < p) {
      const park = zoneAt(sk) === ZONES.park, pw = pwAt(sk), big = park && hash1(i * 977 + 6) < 0.18;
      const u = park ? [-9, 0, 9][Math.floor(hash1(i * 977 + 7) * 3)] : (hash1(i * 977 + 7) < 0.5 ? -1 : 1) * (pw - 6);
      k = { s: sk, u, x: center(sk) + u, L: big ? 19 : 12 + hash1(i * 977 + 8) * 3, H: big ? 5.6 : 2.2 + hash1(i * 977 + 9) * 1.8, W: big ? 9 : 7, big };
    }
  }
  kCache.set(i, k); return k;
}
export function kickH(x, z, ext = 0) {
  const s = -z, i = Math.floor((s - 30) / 55); let best = 0;
  for (const j of [i, i + 1]) {
    const k = kickerSlot(j); if (!k) continue;
    let t = (s - (k.s - k.L)) / k.L; if (t < 0 || t > 1 + ext / k.L) continue; t = Math.min(t, 1);
    const w = 1 - sm(clamp((Math.abs(x - k.x) - k.W / 2) / 1.2)); if (w <= 0) continue;
    best = Math.max(best, k.H * Math.pow(t, 1.7) * w);
  }
  return best;
}
/** Höhe für die Physik (Gelände + Kicker) */
export const heightAt = (x, z) => groundH(x, z) + kickH(x, z);
/** Für Bodenneigung: Kicker über die Kante hinaus verlängert, damit die Kante nicht wie eine Wand wirkt */
export const slopeH = (x, z) => groundH(x, z) + kickH(x, z, 1.2);

// ---- Slalomtore: alle 28 m abwechselnd links/rechts
export function gateSlot(i) {
  const sg = i * 28 + 14; if (sg < 60 || !zoneAt(sg).gates || zoneAt(sg + 30) !== zoneAt(sg)) return null;
  const u = (i % 2 ? 7 : -7); return { s: sg, x: center(sg) + u, red: i % 2 === 0, i };
}
