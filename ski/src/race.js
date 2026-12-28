// Rennen gegen Bots in der Sahara („Sahara Rally“). Ohne Grafik, in Node testbar.
// Die Bots fahren mit derselben Fahrphysik wie der Spieler (player.js, unverändert). Sie bekommen nur statt Fingereingaben
// eine Steuerung, die der Rennlinie folgt. Die Stärke pro Stufe kommt aus Linienwahl, Fehlern und einem kleinen
// Leistungsfaktor (zusätzlicher Fahrwiderstand bei Leicht/Mittel); auf Schwer fahren sie ohne Abzug.
import { createPlayer } from './player.js';
import * as T from './terrain.js';
import { hash1 } from './noise.js';

const clamp = (v, a = -1, b = 1) => (v < a ? a : v > b ? b : v);
const sm = (t) => t * t * (3 - 2 * t);
/** Rennstrecke aus vorhandenen Sahara-Linien: Riesendüne, Dünenwelle, Canyon-Tor, Plateaus, Dorf, Oase, Tal */
export const RACE = {
  name: 'Sahara Rally', start: 8, finish: 3240,
  line: [['duene', -60, 150], ['welle', 150, 1075], ['tor', 1075, 1225], ['plateau', 1225, 1955], ['dorfein', 1955, 2085], ['gasse', 2085, 2640], ['oase', 2640, 3250], ['tal', 3250, 4100]],
  blend: 45,
};
/** Mitte der Rennlinie bei s; an den Übergängen weich zwischen den Linien überblendet */
export function raceX(s) {
  const L = RACE.line, B = RACE.blend;
  let i = L.findIndex(([, , s1]) => s < s1); if (i < 0) i = L.length - 1;
  const [id, s0] = L[i], x = T.pathX(T.pathById(id), s);
  if (i > 0 && s < s0 + B) { const xp = T.pathX(T.pathById(L[i - 1][0]), s), k = sm(clamp((s - (s0 - B)) / (2 * B), 0, 1)); return xp + (x - xp) * k; }
  if (i < L.length - 1 && s > L[i][2] - B) { const xn = T.pathX(T.pathById(L[i + 1][0]), s), k = sm(clamp((s - (L[i][2] - B)) / (2 * B), 0, 1)); return x + (xn - x) * k; }
  return x;
}
export function raceWidth(s) { const L = RACE.line; const seg = L.find(([, , s1]) => s < s1) ?? L[L.length - 1]; return T.pathById(seg[0]).w(s); }

/** Gegner: eigene Namen und Farben, eigener Fahrstil */
export const BOTS = [
  { name: 'Amar', color: 0xd8573a, lane: -0.28, look: 1.0, wobble: 0.35, err: 0.6 },   // sauber, ruhig
  { name: 'Lina', color: 0x2f8fc9, lane: 0.30, look: 0.85, wobble: 0.9, err: 1.0 },     // riskant, wilde Linie
  { name: 'Yuki', color: 0xe0b43a, lane: 0.02, look: 1.15, wobble: 0.55, err: 1.3 },    // schnell, macht aber Fehler
];
/** Stufen: Leistungsfaktor (1 = ohne Abzug), Lenkgenauigkeit, wie oft Fehler passieren */
export const LEVELS = {
  leicht: { name: 'Leicht', power: 0.955, gain: 1.6, mistakes: 1.4 },
  mittel: { name: 'Mittel', power: 0.982, gain: 2.0, mistakes: 0.8 },
  schwer: { name: 'Schwer', power: 1, gain: 2.4, mistakes: 0.35 },
};
const noWorld = { colliders: () => [] };

/** Steuerung eines Bots: Zielpunkt auf der Rennlinie voraus (mit eigener Spur und Schlangenlinie), daraus Lenkung */
export function botInput(P, B, level, t, out = {}) {
  const s = -P.z, sp = Math.max(6, P.speed), look = (10 + sp * 0.55) * B.look;
  const w = raceWidth(s + look) * 0.5, wob = Math.sin(t * 0.37 + B.lane * 9) * B.wobble * 0.35;
  // Fehler: kurze Lenkausreißer, deren Häufigkeit von Stufe und Fahrer abhängt (deterministisch aus der Zeit)
  const slot = Math.floor(t / 1.7), mis = hash1(slot * 31 + Math.round(B.lane * 100)) < 0.06 * level.mistakes * B.err ? (hash1(slot * 7) - 0.5) * 2.2 : 0;
  const tx = raceX(s + look) + clamp(B.lane + wob, -0.6, 0.6) * w, want = Math.atan2(-(tx - P.x), look);
  const st = P.ground ? clamp((P.yaw - want) * level.gain + mis) : 0;
  out.mode = 'board'; out.steer = st; out.carve = st; out.flip = 0; out.tuck = false; out.brake = false; out.jump = false; out.spinImp = 0; out.flipImp = 0; out.hold = false;
  return out;
}
/** Startaufstellung nebeneinander auf der Riesendüne */
function gridPose(i, n) { const s = RACE.start, x = raceX(s) + (i - (n - 1) / 2) * 4.5, x2 = raceX(s + 10); return { x, z: -s, yaw: Math.atan2(-(x2 - raceX(s)), 10) }; }

export function createRace({ level = 'mittel', count = 3, world = noWorld } = {}) {
  const L = LEVELS[level] ?? LEVELS.mittel, n = count + 1, inp = {};
  const bots = BOTS.slice(0, count).map((B, i) => {
    const P = createPlayer('board'); P.placeAt(gridPose(i + 1, n), 0);
    return { ...B, P, done: false, time: 0, stuck: 0, crashes: 0 };
  });
  const R = {
    t: 0, started: false, finished: false, level: L, bots, playerTime: 0,
    /** Startplatz des Spielers (ganz links) */
    playerStart(P) { P.placeAt(gridPose(0, n), 0.3); },   // minimales Tempo in Fahrtrichtung: Kamera schaut nach vorn (bei 0 nach hinten)
    /** ein fester Physikschritt für alle Bots (Spieler-Schritt macht das Spiel selbst) */
    step(dt) {
      if (!R.started) return;
      R.t += dt;
      for (const b of bots) {
        const P = b.P;
        if (b.done) { P.step(dt, botInput(P, b, L, R.t, inp), world); P.events.length = 0; continue; }   // nach dem Ziel ausrollen
        P.step(dt, botInput(P, b, L, R.t, inp), world);
        for (const e of P.events.splice(0)) { if (e.t === 'crash') b.crashes++; if (e.t === 'respawn') P.respawn(); }
        // Leistungsfaktor: etwas mehr Fahrwiderstand auf leichteren Stufen
        if (P.ground && P.crash <= 0 && L.power < 1) { const k = Math.exp(-(1 - L.power) * 0.9 * dt); P.vx *= k; P.vz *= k; P.vy *= k; }
        // festgefahren (abseits in einer Düne): wie beim Spieler zurück auf die Linie
        if (P.crash <= 0 && P.ground && P.speed < 1.2) { b.stuck += dt; if (b.stuck > 2.5) { b.stuck = 0; P.respawn(); } } else b.stuck = 0;
        if (-P.z >= RACE.finish) { b.done = true; b.time = R.t; }
      }
    },
    /** Platzierung: wer im Ziel ist nach Zeit, sonst nach Strecke */
    standings(P) {
      const list = [{ name: 'Du', you: true, s: -P.z, done: R.playerDone, time: R.playerTime }, ...bots.map((b) => ({ name: b.name, color: b.color, s: -b.P.z, done: b.done, time: b.time }))];
      list.sort((a, b) => (a.done && b.done ? a.time - b.time : a.done ? -1 : b.done ? 1 : b.s - a.s));
      return list;
    },
    /** Spieler über die Ziellinie? Gibt true einmal zurück */
    checkPlayer(P) { if (!R.playerDone && R.started && -P.z >= RACE.finish) { R.playerDone = true; R.playerTime = R.t; return true; } return false; },
    /** geschätzte Zielzeit für noch nicht angekommene Bots (für die Ergebnisliste) */
    eta(b) { if (b.done) return b.time; const done = -b.P.z - RACE.start, rest = RACE.finish - -b.P.z, v = Math.max(6, done / Math.max(1, R.t)); return R.t + rest / v; },   // nach bisherigem Schnitt
  };
  return R;
}
