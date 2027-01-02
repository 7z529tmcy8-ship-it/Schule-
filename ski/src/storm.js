// Geistersturm (Logik ohne Grafik): drei Silbóns gleichzeitig, Maschinenpistole Avispa, Zielhilfe in drei Stufen,
// Combo und Punkte. Die Kugeln fliegen mit derselben Physik wie in der Geisterjagd (hunt.js).
export const STORM = {
  time: 90, max: 3, path: 'welle', s0: 350, s1: 505,
  // Standplatz auf einer Düne neben der Dünenwelle (per Sichtlinien-Suche: Strecke von 260 bis 500 m frei sichtbar, im Mittel ~63 m entfernt)
  spot: { s: 440, u: 30, eye: 1.55 },
  gap: 1.4,   // Sekunden bis ein neuer Silbón nachkommt
};
/** Avispa: kleine Maschinenpistole, Dauerfeuer, 32er-Magazin im Griff */
export const AVISPA = { name: 'Avispa', type: 'Maschinenpistole', mv: 430, drag: 0.0016, windK: 0.5, rate: 15, mag: 32, reload: 1.6, spread: 0.006, climb: 0.0035, zero: 50, loud: 0.9, bonus: 1 };
/** Sorten: normal, schnell (springt), groß (langsam, viel Leben) */
export const TYPES = {
  normal: { name: 'Silbón', hp: 3, speed: 13, pts: 100, scale: 1, jumpy: 0 },
  schnell: { name: 'Schneller Silbón', hp: 2, speed: 18, pts: 160, scale: 0.95, jumpy: 1 },
  gross: { name: 'Großer Silbón', hp: 12, speed: 10, pts: 700, scale: 1.35, jumpy: 0 },
};
/** Zielhilfe: aus (selbst zielen), leicht (zieht hin), voll (Cheat: rastet ein, Kugeln biegen zum Ziel). Mehr Hilfe = weniger Punkte */
export const AIM = {
  aus: { name: 'Aus', cone: 0, pull: 0, follow: 0, bend: 0, home: 0, hit: 1.15, mult: 1 },
  leicht: { name: 'Leicht', cone: 0.14, pull: 4, follow: 0.85, bend: 0.6, home: 0, hit: 1.4, mult: 0.8 },
  voll: { name: 'Voll (Cheat)', cone: 0.6, pull: 16, follow: 1, bend: 1, home: 5, hit: 1.6, mult: 0.5 },
};
/** Welche Sorte kommt als Nächstes? Am Anfang nur normale, ab 20 s auch schnelle, ab 40 s ab und zu ein großer (höchstens einer gleichzeitig) */
export function pickType(t, n, bigAlive, rnd = Math.random) {
  if (t > 40 && !bigAlive && n % 5 === 4) return 'gross';
  if (t > 20 && rnd() < 0.4) return 'schnell';
  return 'normal';
}
/** Combo: erledigte Silbóns kurz nacheinander (je 3 Stück steigt der Faktor um 0,25, bis ×3) */
export function comboMult(combo) { return Math.min(3, 1 + Math.floor(combo / 3) * 0.25); }
export const COMBO_T = 4;
/** Punkte für einen erledigten Silbón */
export function killScore(type, { combo = 0, aim = 'aus', air = false }) {
  const T = TYPES[type], m = comboMult(combo) * AIM[aim].mult * (air ? 1.5 : 1);
  return Math.round(T.pts * m / 10) * 10;
}
export function stormRank(score) {
  return score >= 9000 ? 'Geistersturm' : score >= 5000 ? 'Sturmjäger' : score >= 2500 ? 'Treffsicher' : score >= 800 ? 'Warmgeschossen' : 'Sie lachen noch';
}
export const STORM_KEY = 'silbon-storm';
export function loadStorm(store = globalThis.localStorage) {
  try { const o = JSON.parse(store?.getItem(STORM_KEY) || '{}'); return { aim: o.aim in AIM ? o.aim : 'leicht', best: o.best ?? {}, kills: o.kills ?? 0 }; } catch { return { aim: 'leicht', best: {}, kills: 0 }; }
}
export function saveStorm(o, store = globalThis.localStorage) { try { store?.setItem(STORM_KEY, JSON.stringify(o)); } catch { /* egal */ } }
/** Kleinster Winkel zwischen Blickrichtung (yaw, pitch) und Richtung zum Punkt */
export function angTo(o, yaw, pitch, p) {
  const dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, h = Math.hypot(dx, dz);
  let ey = Math.atan2(-dx, -dz) - yaw; ey = Math.atan2(Math.sin(ey), Math.cos(ey));
  return { ey, ep: Math.atan2(dy, h) - pitch, d: Math.hypot(h, dy) };
}
/** Ziel wählen: das, was dem Fadenkreuz am nächsten ist (innerhalb des Kegels der Zielhilfe) */
export function pickTarget(o, yaw, pitch, targets, cone) {
  let best = null, bd = cone;
  for (const t of targets) { const a = angTo(o, yaw, pitch, t.aim); const e = Math.hypot(a.ey, a.ep); if (e < bd) { bd = e; best = t; } }
  return best;
}
