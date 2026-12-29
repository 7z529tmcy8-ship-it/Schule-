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
/** Alternative Route für riskante Fahrer: Sichelkamm (Grat mit Drop), Schlucht, Dächer-Line */
export const ROUTES = {
  main: RACE.line,
  profi: [['duene', -60, 140], ['sichel', 140, 1075], ['tor', 1075, 1225], ['schlucht', 1225, 1950], ['dorfein', 1950, 2125], ['daecher', 2125, 2600], ['oase', 2600, 3250], ['tal', 3250, 4100]],
};
/** Mitte einer Route bei s; an den Übergängen weich zwischen den Linien überblendet */
export function lineX(L, s) {
  const B = RACE.blend;
  let i = L.findIndex(([, , s1]) => s < s1); if (i < 0) i = L.length - 1;
  const [id, s0] = L[i], x = T.pathX(T.pathById(id), s);
  if (i > 0 && s < s0 + B) { const xp = T.pathX(T.pathById(L[i - 1][0]), s), k = sm(clamp((s - (s0 - B)) / (2 * B), 0, 1)); return xp + (x - xp) * k; }
  if (i < L.length - 1 && s > L[i][2] - B) { const xn = T.pathX(T.pathById(L[i + 1][0]), s), k = sm(clamp((s - (L[i][2] - B)) / (2 * B), 0, 1)); return x + (xn - x) * k; }
  return x;
}
export function lineWidth(L, s) { const seg = L.find(([, , s1]) => s < s1) ?? L[L.length - 1]; return T.pathById(seg[0]).w(s); }
export function raceX(s) { return lineX(RACE.line, s); }
export function raceWidth(s) { return lineWidth(RACE.line, s); }

/** Boost-Pads: nur im Rennen. u = seitliche Lage (Anteil der halben Linienbreite), absichtlich neben der Ideallinie */
export const PAD = { len: 9, wid: 4.2, time: 1.0, acc: 3.5, cap: 28 };
export const PADS = globalThis.NOPADS ? [] : [
  ...[[270, 0.45], [520, -0.45], [790, 0.4], [1010, -0.35], [1330, 0.45], [1620, -0.45], [1880, 0.4], [2200, -0.5], [2470, 0.5], [2760, -0.4], [3020, 0.4]].map(([s, u]) => ({ route: 'main', s, u })),
  ...[[420, 0.3], [700, -0.3], [1450, 0.3], [2300, 0], [2800, 0.35]].map(([s, u]) => ({ route: 'profi', s, u })),
].map((p) => { const L = ROUTES[p.route]; return { ...p, x: lineX(L, p.s) + p.u * lineWidth(L, p.s) * 0.5 }; });
/** Pad unter dem Fahrer? Dann Boost-Zeit setzen; solange sie läuft, schiebt der Boost in Fahrtrichtung. Gibt true beim Auslösen zurück */
export function padStep(P, st, dt) {
  let hit = false;
  if (P.ground && P.crash <= 0) {
    const s = -P.z;
    for (const p of PADS) if (Math.abs(s - p.s) < PAD.len / 2 && Math.abs(P.x - p.x) < PAD.wid / 2) { if (st.boost < PAD.time - 0.2) hit = true; st.boost = PAD.time; }
  }
  if (st.boost > 0) {
    st.boost -= dt;
    const h = Math.hypot(P.vx, P.vz);
    if (P.ground && P.crash <= 0 && h > 1 && P.speed < PAD.cap) { const a = PAD.acc * dt / h; P.vx += P.vx * a; P.vz += P.vz * a; }
  }
  return hit;
}

/** Gegner: eigene Namen, Farben, Fahrstil, Route und Taktik */
export const BOTS = [
  // Amar: sauber, bleibt auf der Hauptlinie, macht vor dir die Linie zu
  { name: 'Amar', color: 0xd8573a, lane: -0.28, look: 1.0, wobble: 0.35, err: 0.6, padSeek: 1, react: true, block: true },
  // Lina: riskant, fährt die schwarzen Linien (Sichelkamm, Schlucht, Dächer)
  { name: 'Lina', color: 0x2f8fc9, lane: 0.0, look: 0.85, wobble: 0.6, err: 1.0, padSeek: 0.8, react: true, block: false, routeKey: 'profi' },
  // Yuki: Trickser, dreht an größeren Sprüngen, landet aber nicht immer sauber
  { name: 'Yuki', color: 0xe0b43a, lane: 0.02, look: 1.15, wobble: 0.55, err: 1.3, padSeek: 0.9, react: true, block: false, trick: 0.55 },
];
/** Stufen: Leistungsfaktor (1 = ohne Abzug), Lenkgenauigkeit, wie oft Fehler passieren, wie zuverlässig Pads angesteuert werden */
export const LEVELS = {
  leicht: { name: 'Leicht', power: 0.955, gain: 1.6, mistakes: 1.4, padSeek: 0.45 },
  mittel: { name: 'Mittel', power: 0.982, gain: 2.0, mistakes: 0.8, padSeek: 0.75 },
  schwer: { name: 'Schwer', power: 1, gain: 2.4, mistakes: 0.35, padSeek: 0.95 },
};
/** Steuerung eines Bots: Zielpunkt auf seiner Route voraus (mit Spur, Schlangenlinie, Überhol- und Blockspur), daraus Lenkung */
export function botInput(P, B, level, t, out = {}) {
  const L = B.route ?? RACE.line, s = -P.z, sp = Math.max(6, P.speed), look = (10 + sp * 0.55) * B.look;
  const w = lineWidth(L, s + look) * 0.5, wob = Math.sin(t * 0.37 + B.lane * 9) * B.wobble * 0.35 * (B.laneT == null ? 1 : 0.3);
  // Fehler: kurze Lenkausreißer, deren Häufigkeit von Stufe und Fahrer abhängt (deterministisch aus der Zeit)
  const slot = Math.floor(t / 1.7), mis = hash1(slot * 31 + Math.round(B.lane * 100)) < 0.06 * level.mistakes * B.err ? (hash1(slot * 7) - 0.5) * 2.2 : 0;
  const lane = B.laneT ?? B.lane;
  const tx = lineX(L, s + look) + clamp(lane + wob, -0.6, 0.6) * w, want = Math.atan2(-(tx - P.x), look);
  const st = P.ground ? clamp((P.yaw - want) * level.gain + mis) : 0;
  out.mode = 'board'; out.steer = st; out.carve = st; out.flip = 0; out.tuck = false; out.brake = false; out.jump = false; out.hold = false;
  out.spinImp = B.spinImp ?? 0; out.flipImp = 0; B.spinImp = 0;
  // Motorrad-Rennen: Vollgas, in engen Kurven kurz vom Gas
  out.gas = !!P.gear.motor && Math.abs(st) < 0.85; out.brakeM = false; out.trick = false;
  return out;
}
/** Startaufstellung nebeneinander auf der Riesendüne */
function gridPose(i, n) { const s = RACE.start, x = raceX(s) + (i - (n - 1) / 2) * 4.5, x2 = raceX(s + 10); return { x, z: -s, yaw: Math.atan2(-(x2 - raceX(s)), 10) }; }

const noWorld = { colliders: () => [] };
/** Flugzeit grob vorausrechnen (Wurfparabel gegen das Gelände, ohne Luftwiderstand) */
function flightTime(P) {
  let x = P.x, y = P.y, z = P.z, vy = P.vy;
  for (let t = 0.05; t < 4; t += 0.05) { x += P.vx * 0.05; z += P.vz * 0.05; vy -= 9.81 * 0.05; y += vy * 0.05; if (y <= T.heightAt(x, z)) return t; }
  return 4;
}
/** Enges Feld: wer weit vor dem Spieler liegt, fährt etwas vorsichtiger, wer weit hinten liegt, holt etwas auf */
export const TIGHT = { free: 25, range: 120, drag: 0.14, push: 3.2, sprint: 400 };

export function createRace({ level = 'mittel', count = 3, world = noWorld, tight = true, gear = 'board' } = {}) {
  const L = LEVELS[level] ?? LEVELS.mittel, n = count + 1, inp = {};
  const bots = BOTS.slice(0, count).map((B, i) => {
    const P = createPlayer(gear); P.placeAt(gridPose(i + 1, n), 0);
    return { ...B, route: ROUTES[B.routeKey ?? 'main'], laneT: null, spinImp: 0, P, done: false, time: 0, stuck: 0, crashes: 0, tricks: 0, jumps: 0, wasAir: false, pad: { boost: 0 }, pads: 0, off: 0, resets: 0 };
  });
  const R = {
    t: 0, started: false, finished: false, level: L, bots, playerTime: 0, tight, player: null, playerPad: { boost: 0 },
    /** Startplatz des Spielers (ganz links) */
    playerStart(P) { P.placeAt(gridPose(0, n), 0.3); R.player = P; },   // minimales Tempo in Fahrtrichtung: Kamera schaut nach vorn (bei 0 nach hinten)
    /** Boost-Pads für den Spieler (nach seinem Physikschritt). Gibt true zurück, wenn gerade ein Pad ausgelöst wurde */
    playerStep(P, dt) { return R.started ? padStep(P, R.playerPad, dt) : false; },
    /** ein fester Physikschritt für alle Bots (Spieler-Schritt macht das Spiel selbst) */
    step(dt) {
      if (!R.started) return;
      R.t += dt;
      const me = R.player, ps = me ? -me.z : 0;
      for (const b of bots) {
        const P = b.P, s = -P.z;
        tactics(b, me, ps, s);
        P.step(dt, botInput(P, b, L, R.t, inp), world);
        if (b.done) { P.events.length = 0; continue; }   // nach dem Ziel ausrollen
        for (const e of P.events.splice(0)) { if (e.t === 'crash') b.crashes++; if (e.t === 'respawn') P.respawn(); }
        if (padStep(P, b.pad, dt)) b.pads++;
        tricks(b, P, L);
        // Leistungsfaktor: etwas mehr Fahrwiderstand auf leichteren Stufen; im Schlussspurt geben alle alles
        const sprint = s > RACE.finish - TIGHT.sprint;
        if (P.ground && P.crash <= 0 && L.power < 1) { const k = Math.exp(-(1 - L.power) * (sprint ? 0.45 : 0.9) * dt); P.vx *= k; P.vz *= k; P.vy *= k; }
        // enges Feld (nur mit Spieler): weit vorn etwas mehr Widerstand, weit hinten ein kleiner Schub
        if (me && R.tight && P.ground && P.crash <= 0) {
          const d = s - ps, f = clamp((Math.abs(d) - TIGHT.free) / TIGHT.range, 0, 1) * (sprint ? 0.5 : 1);
          if (d > 0 && f > 0) { const k = Math.exp(-TIGHT.drag * f * dt); P.vx *= k; P.vz *= k; }
          else if (d < 0 && f > 0 && P.speed < PAD.cap) { const h = Math.hypot(P.vx, P.vz); if (h > 1) { const a = TIGHT.push * f * dt / h; P.vx += P.vx * a; P.vz += P.vz * a; } }
        }
        // festgefahren (abseits in einer Düne): wie beim Spieler zurück auf die Linie
        if (P.crash <= 0 && P.ground && P.speed < 1.2) { b.stuck += dt; if (b.stuck > 2.5) { b.stuck = 0; P.respawn(); } } else b.stuck = 0;
        // weit neben der eigenen Route (z. B. nach einer wackligen Landung vom Plateau gerutscht): zurück auf die Route
        if (P.crash <= 0 && Math.abs(P.x - lineX(b.route, s)) > lineWidth(b.route, s) * 0.5 + 9) { b.off += dt; if (b.off > 1.5) { b.off = 0; b.resets++; backOnRoute(b); } } else b.off = 0;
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
  function backOnRoute(b) { const s = -b.P.z, x = lineX(b.route, s); b.P.placeAt({ x, z: -s, yaw: Math.atan2(-(lineX(b.route, s + 8) - x), 8) }, Math.max(8, b.P.speed * 0.6)); b.laneT = null; }
  /** Spurwahl: Pads ansteuern, den Spieler überholen (andere Seite) oder vor ihm die Linie zumachen */
  function tactics(b, me, ps, s) {
    let want = null;
    const pad = PADS.find((p) => p.route === (b.routeKey ?? 'main') && p.s - s > 8 && p.s - s < 70);
    if (pad && hash1(pad.s * 3 + b.lane * 50) < L.padSeek * b.padSeek) want = pad.u;
    if (me && b.react && Math.abs(me.x - b.P.x) < 18) {
      const d = s - ps, w = lineWidth(b.route, s) * 0.5, pu = clamp((me.x - lineX(b.route, s)) / Math.max(2, w), -0.8, 0.8);
      if (d < 0 && d > -25) want = pu > 0 ? -0.5 : 0.5;                            // knapp hinter dir: auf die andere Seite zum Überholen
      else if (d > 0 && d < 14 && b.block) want = clamp(pu, -0.5, 0.5);               // knapp vor dir: Linie zumachen
    }
    b.laneT = want == null ? (b.laneT == null ? null : Math.abs(b.laneT - b.lane) < 0.03 ? null : b.laneT + (b.lane - b.laneT) * 0.01)
      : (b.laneT ?? b.lane) + (want - (b.laneT ?? b.lane)) * 0.02;
  }
  /** Trickser: beim Absprung mit genug Höhe eine Drehung ansetzen. Ob sie sauber aufgeht, entscheidet die echte Physik */
  function tricks(b, P, L) {
    const air = !P.ground && !P.rail;
    if (air && !b.wasAir) {
      b.jumps++;
      const T0 = flightTime(P);
      if (b.trick && T0 > 0.85 && P.crash <= 0 && hash1(b.jumps * 13 + b.lane * 70) < b.trick) {
        const decay = (1 - Math.exp(-0.8 * T0)) / 0.8, full = 2 * Math.PI / decay, half = Math.PI / decay;
        let v = full <= 7.5 ? full : half <= 7.5 ? half : 0;
        // Fehler (je nach Stufe): falscher Schwung und bis zur Landung weitergedreht, dann hilft die Landehilfe kaum noch
        b.late = !!v && hash1(b.jumps * 29 + 5) < 0.3 * L.mistakes;
        if (b.late) v *= 1 + (hash1(b.jumps * 41) < 0.5 ? -0.25 : 0.25) * (v === full ? 1 : 2);   // etwa eine Vierteldrehung daneben
        b.spinDir = hash1(b.jumps * 3) < 0.5 ? -1 : 1;
        if (v) { b.spinImp = b.spinDir * v / 5.5; b.tricks++; }
      }
    }
    else if (air && b.late) b.spinImp = b.spinDir * 0.012;   // noch am Drehen
    if (!air) b.late = false;
    b.wasAir = air;
  }
  return R;
}
