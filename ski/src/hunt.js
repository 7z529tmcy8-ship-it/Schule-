// Geisterjagd: Logik ohne Grafik (in Node testbar). Liegeplätze, Waffen, Kugelflug mit Fall, Luftwiderstand und Wind,
// Treffer gegen El Silbón (Körper und Hut), Punkte und Rundenablauf.
import * as T from './terrain.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const G = 9.81;

/** Liegeplätze: Position (s, u = seitlich zur Mitte), befahrene Linie mit Abschnitt, Startblick */
export const SPOTS = {
  kamm: { name: 'Dünenkamm', short: 'Düne', sub: 'Neben der Sichelkamm-Linie, er kommt von oben auf dich zu', s: 685, u: -136, path: 'kamm', s0: 530, s1: 870 },
  canyon: { name: 'Canyonrand', short: 'Canyon', sub: 'Über dem Plateau, er fährt dicht unter dir durch', s: 1540, u: 56, path: 'plateau', s0: 1370, s1: 1730 },
  oase: { name: 'Palmenhügel', short: 'Oase', sub: 'Am Rand der Oase, kurze Entfernung, Palmen im Weg', s: 2775, u: -52, path: 'oase', s0: 2655, s1: 3120 },
};
/** Liegeplatz in Weltkoordinaten (Augenhöhe liegend) */
export function spotPos(id) {
  const S = SPOTS[id], x = T.center(S.s) + S.u, z = -S.s, y = T.heightAt(x, z);
  const p = T.pathById(S.path), sm = (S.s0 + S.s1) / 2, tx = T.pathX(p, sm), tz = -sm;
  return { x, y, z, eye: y + 0.42, yaw: Math.atan2(-(tx - x), -(tz - z)), lookY: T.heightAt(tx, tz) };
}

/**
 * Waffen (frei erfunden). mv = Mündungsgeschwindigkeit (m/s), drag = Luftwiderstand pro Meter (dv/dx = -drag·v),
 * windK = wie stark der Wind die Kugel versetzt, sway = Wackeln im Zielfernrohr, kick = Rückstoß (rad),
 * cycle = Zeit bis zum nächsten Schuss, mag = Schuss pro Magazin, reload = Nachladezeit, loud = er hört den Schuss.
 */
export const WEAPONS = {
  duna7: { name: 'Duna 7', type: 'Repetiergewehr', sub: 'Holzschaft, sehr genau, ruhig in der Hand', mv: 820, drag: 0.0007, windK: 1, sway: 1, kick: 0.035, cycle: 1.25, mag: 5, reload: 2.6, zoom: [4, 8, 12], loud: 1, bolt: true, dmg: 1, bonus: 1 },
  sirocco: { name: 'Sirocco .50', type: 'Schweres Gewehr mit Zweibein', sub: 'Weiteste Reichweite, kaum Wind, harter Rückstoß', mv: 900, drag: 0.00045, windK: 0.45, sway: 0.7, kick: 0.09, cycle: 1.9, mag: 5, reload: 3.4, zoom: [6, 12, 16], loud: 1.6, bolt: true, dmg: 1, bonus: 0.85 },
  halcon: { name: 'Halcón SD', type: 'Leises Gewehr mit Schalldämpfer', sub: 'Er hört dich nicht, aber die Kugel fällt stark', mv: 330, drag: 0.0011, windK: 1.35, sway: 1.15, kick: 0.02, cycle: 0.55, mag: 10, reload: 2.2, zoom: [4, 8], loud: 0.15, bolt: false, dmg: 1, bonus: 1.25 },
  tormenta: { name: 'Tormenta', type: 'Selbstlader, 10 Schuss', sub: 'Schnell nachschießen, aber unruhiger in der Hand', mv: 790, drag: 0.0008, windK: 1.1, sway: 1.3, kick: 0.045, cycle: 0.32, mag: 10, reload: 2.4, zoom: [3, 6, 9], loud: 1.1, bolt: false, dmg: 1, bonus: 0.9 },
  centella: { name: 'Centella', type: 'Unterhebel mit Scout-Optik', sub: 'Holz und Messing, schneller Hebel, wenig Vergrößerung', mv: 680, drag: 0.0009, windK: 1.15, sway: 0.9, kick: 0.04, cycle: 0.8, mag: 7, reload: 3, zoom: [2, 4, 6], loud: 0.9, bolt: true, lever: true, dmg: 1, bonus: 1.2 },
  ballesta: { name: 'Ballesta', type: 'Armbrust', sub: 'Völlig lautlos, der Bolzen fliegt langsam und fällt stark', mv: 170, drag: 0.0004, windK: 1.5, sway: 0.95, kick: 0.015, cycle: 0.2, mag: 1, reload: 1.7, zoom: [3, 6], loud: 0.03, bolt: false, dmg: 1, bonus: 1.6, ammo: 'Bolzen', one: 'Bolzen' },
};
export const ROUND = { shots: 10, passes: 3, zero: 100, gap: 2.2 };
/** Zielhilfe (unauffällig): größere Trefferzone, im Zielfernrohr nahe am Ziel langsamer und leicht zum Vorhaltepunkt gezogen */
export const ASSIST = { hit: 1.4, cone: 4, pull: 2, follow: 0.8, bend: 0.9, slow: 0.55, calm: 0.6 };
/** Wohin zielen, damit die Kugel ihn trifft: Vorhalt (Flugzeit mal Tempo), Fall und Windversatz ausgeglichen */
export function leadPoint(o, P, W, wind, drop) {
  const d = Math.hypot(P.x - o.x, P.z - o.z), t = drop(d).t, gy = P.y + 0.95;
  const x = P.x + P.vx * t - wind.x * W.windK * t * t, z = P.z + P.vz * t - wind.z * W.windK * t * t;
  return { x, y: gy + (P.ground ? 0 : P.vy * t - 4.9 * t * t) + drop(d).drop, z, d, t };
}

/** Wind für eine Runde: Stärke 0–6 m/s, Richtung beliebig (Winkel in der x/z-Ebene) */
export function makeWind(r = Math.random(), r2 = Math.random()) {
  const v = Math.round(r * 6 * 10) / 10, a = r2 * Math.PI * 2;
  return { v, a, x: Math.cos(a) * v, z: Math.sin(a) * v };
}

/** Ein Kugel-Schritt: Schwerkraft, Luftwiderstand, Windversatz (seitliche Beschleunigung, fürs Spiel etwas stärker als echt) */
export function stepBullet(b, W, wind, dt) {
  const sp = Math.hypot(b.vx, b.vy, b.vz), k = W.drag * sp;
  b.px = b.x; b.py = b.y; b.pz = b.z;
  b.vx += (-k * b.vx + wind.x * W.windK * 2) * dt;
  b.vz += (-k * b.vz + wind.z * W.windK * 2) * dt;
  b.vy += (-k * b.vy - G) * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.t += dt;
  b.dist += sp * dt;
}
export function makeBullet(o, dir, W, extraPitch = 0) {
  // dir = Blickrichtung (Einheitsvektor); extraPitch hebt den Lauf leicht an (Fleckschuss auf ROUND.zero Meter)
  const h = Math.hypot(dir.x, dir.z) || 1e-6, pitch = Math.atan2(dir.y, h) + extraPitch, yawX = dir.x / h, yawZ = dir.z / h;
  const c = Math.cos(pitch), s = Math.sin(pitch);
  return { x: o.x, y: o.y, z: o.z, px: o.x, py: o.y, pz: o.z, vx: yawX * c * W.mv, vy: s * W.mv, vz: yawZ * c * W.mv, t: 0, dist: 0, alive: true };
}
/** Laufanhebung, damit die Kugel auf `dist` Meter genau dort einschlägt, wo das Absehen hinzeigt (ohne Wind) */
export function zeroAngle(W, dist = W.zero ?? ROUND.zero) {
  let lo = 0, hi = 0.15;
  for (let i = 0; i < 30; i++) {
    const a = (lo + hi) / 2, b = makeBullet({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, W, a);
    while (-b.z < dist && b.t < 5) stepBullet(b, W, { x: 0, z: 0 }, 1 / 240);
    if (b.y < 0) lo = a; else hi = a;
  }
  return (lo + hi) / 2;
}
/** Wie tief die Kugel auf `dist` Meter unter der Ziellinie ist (für die Anzeige im Test und die Hilfe) */
export function dropAt(W, dist, zero = zeroAngle(W)) {
  const b = makeBullet({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, W, zero);
  while (-b.z < dist && b.t < 6) stepBullet(b, W, { x: 0, z: 0 }, 1 / 240);
  return { drop: -b.y, t: b.t, v: Math.hypot(b.vx, b.vy, b.vz) };
}

/** kleinster Abstand zwischen zwei Strecken (Kugelweg in diesem Schritt und Körperachse) */
function segSeg(a0, a1, b0, b1) {
  const ux = a1.x - a0.x, uy = a1.y - a0.y, uz = a1.z - a0.z, vx = b1.x - b0.x, vy = b1.y - b0.y, vz = b1.z - b0.z, wx = a0.x - b0.x, wy = a0.y - b0.y, wz = a0.z - b0.z;
  const a = ux * ux + uy * uy + uz * uz, b = ux * vx + uy * vy + uz * vz, c = vx * vx + vy * vy + vz * vz, d = ux * wx + uy * wy + uz * wz, e = vx * wx + vy * wy + vz * wz;
  const D = a * c - b * b; let sc, tc;
  if (D < 1e-9) { sc = 0; tc = c > 1e-9 ? clamp(e / c, 0, 1) : 0; } else { sc = clamp((b * e - c * d) / D, 0, 1); tc = clamp((a * e - b * d) / D, 0, 1); }
  const px = wx + sc * ux - tc * vx, py = wy + sc * uy - tc * vy, pz = wz + sc * uz - tc * vz;
  return { d: Math.hypot(px, py, pz), s: sc, at: { x: a0.x + ux * sc, y: a0.y + uy * sc, z: a0.z + uz * sc } };
}
/** Trefferzonen von El Silbón (Fahrer steht auf dem Board bei P.x/P.y/P.z): Körper und Hut */
export const HITBOX = { body: [0.25, 1.45, 0.32], hat: [1.62, 0.24] };
/** Trifft die Kugel in diesem Schritt? Gibt { part, at, d } zurück oder null */
/** k > 1 vergrößert die Trefferzonen etwas (leise Zielhilfe: knapp daneben zählt noch) */
export function hitTest(b, P, k = 1) {
  const a0 = { x: b.px, y: b.py, z: b.pz }, a1 = { x: b.x, y: b.y, z: b.z };
  const [y0, y1, r0] = HITBOX.body, [hy, hr0] = HITBOX.hat, r = r0 * k, hr = hr0 * Math.sqrt(k);
  // Hut zuerst (kleiner, mehr Punkte)
  const H = segSeg(a0, a1, { x: P.x, y: P.y + hy, z: P.z }, { x: P.x, y: P.y + hy + 0.001, z: P.z });
  if (H.d < hr) return { part: 'hat', at: H.at, d: H.d };
  const B = segSeg(a0, a1, { x: P.x, y: P.y + y0, z: P.z }, { x: P.x, y: P.y + y1, z: P.z });
  if (B.d < r) return { part: 'body', at: B.at, d: B.d };
  return null;
}
/** Wie knapp ging die Kugel vorbei (für Ausweichen)? Abstand zur Körpermitte */
export function passDist(b, P) {
  return segSeg({ x: b.px, y: b.py, z: b.pz }, { x: b.x, y: b.y, z: b.z }, { x: P.x, y: P.y + 0.3, z: P.z }, { x: P.x, y: P.y + 1.5, z: P.z }).d;
}

/** Punkte für einen Treffer: Grundwert wächst mit der Entfernung, Luftschuss und Hut geben Aufschlag */
export function hitScore({ dist, part, air, speed = 0, first = false, bonus = 1 }) {
  const base = 300 + Math.max(0, dist - 50) * 6;
  const mult = bonus * (part === 'hat' ? 2 : 1) * (air ? 1.5 : 1) * (speed > 15 ? 1.2 : 1) * (first ? 1.25 : 1);
  const tags = [part === 'hat' ? 'Hutschuss' : null, air ? 'Luftschuss' : null, speed > 15 ? 'Volle Fahrt' : null, first ? 'Erster Schuss' : null].filter(Boolean);
  return { pts: Math.round(base * mult / 10) * 10, tags };
}

/** Rang am Ende einer Jagd */
export function huntRank(score, hits) {
  if (hits >= 3 && score >= 9000) return 'Legende der Llanos';
  if (hits >= 3) return 'Geisterjäger';
  if (hits >= 2) return 'Fährtenleser';
  if (hits >= 1) return 'Glückspilz';
  return 'Er lacht dich aus';
}

/** Bestwerte pro Liegeplatz und Waffe (im Browser gespeichert) */
export const HUNT_KEY = 'silbon-hunt';
export function loadHunt(store = globalThis.localStorage) { try { const o = JSON.parse(store?.getItem(HUNT_KEY) || '{}'); return { spot: o.spot in SPOTS ? o.spot : 'kamm', weapon: o.weapon in WEAPONS ? o.weapon : 'duna7', best: o.best ?? {}, far: o.far ?? 0 }; } catch { return { spot: 'kamm', weapon: 'duna7', best: {}, far: 0 }; } }
export function saveHunt(h, store = globalThis.localStorage) { try { store?.setItem(HUNT_KEY, JSON.stringify(h)); } catch { /* egal */ } }
