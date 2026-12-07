import { CFG } from '../config.js';
import { angleDiff, clamp, DEG } from '../core/math.js';

// KI eines Bot-Mitspielers. Wie die Polizei-KI "drückt" sie nur links/rechts/bremsen – gefahren wird mit
// derselben Physik wie beim Spieler. Unterschied: Bots FLIEHEN vor der Polizei (und meiden Hindernisse),
// statt zu verfolgen. Drei Schwierigkeitsgrade über Reaktionszeit, Vorausschau und Fehlerquote – keine
// unfairen Geschwindigkeitsboni.

const DIFF = [
  // easy, medium, hard
  { think: 0.34, feelFront: 10, feelSide: 7, noise: 0.55, lead: 0.5, caution: 0.7 },
  { think: 0.22, feelFront: 15, feelSide: 9, noise: 0.3, lead: 0.8, caution: 1.0 },
  { think: 0.13, feelFront: 21, feelSide: 11, noise: 0.12, lead: 1.1, caution: 1.3 },
];

export function initBotBrain(bot, difficulty = 1) {
  const d = DIFF[clamp(difficulty, 0, 2)] ?? DIFF[1];
  bot.ai = {
    state: 'drive',
    timer: Math.random() * d.think,
    stuck: 0,
    reverseLeft: 0,
    reverseSteer: 1,
    wander: Math.random() * Math.PI * 2,        // Streifheading, wenn gerade keine Gefahr droht
    wanderT: 0,
    offset: (Math.random() - 0.5) * 6,          // persönlicher seitlicher Versatz
    steer: 0,
    ...d,
  };
}

// Freie Strecke entlang eines Strahls (bis maxLen), in 1-m-Schritten geprüft (wie bei der Polizei)
function freeDistance(world, x, z, angle, maxLen) {
  const dx = Math.sin(angle), dz = Math.cos(angle);
  for (let d = 1.5; d <= maxLen; d += 1) if (world.dangerAt(x + dx * d, z + dz * d)) return d;
  return maxLen;
}

// bot: Fahrzeug, threats: Array von Verfolgern {x,z,dead}, world, dt
export function thinkBot(bot, threats, world, dt) {
  const P = CFG.police, ai = bot.ai;
  const speed = Math.hypot(bot.vx, bot.vz);

  // Festgesteckt? → kontrolliert zurücksetzen (keine Teleports)
  if (ai.state === 'drive') {
    ai.stuck = speed < 2 ? ai.stuck + dt : 0;
    if (ai.stuck > P.stuckTime) { ai.state = 'reverse'; ai.reverseLeft = P.reverseTime; ai.reverseSteer = Math.random() < 0.5 ? -1 : 1; ai.stuck = 0; }
  } else if (ai.state === 'reverse') {
    ai.reverseLeft -= dt;
    bot.brake = true; bot.steerInput = ai.reverseSteer;
    if (ai.reverseLeft <= 0) ai.state = 'drive';
    return;
  }

  ai.timer -= dt;
  ai.wanderT -= dt;
  if (ai.timer > 0) { bot.steerInput = ai.steer; return; }   // zwischen den Denkschritten letzten Lenkwert halten
  ai.timer = ai.think;
  bot.brake = false;

  // 1. Fluchtrichtung aus den nahen Verfolgern (Summe der Weg-Vektoren, näher = stärker)
  let fx = 0, fz = 0, nearest = 1e9;
  for (const t of threats) {
    if (t.dead) continue;
    const dx = bot.x - t.x, dz = bot.z - t.z, d = Math.hypot(dx, dz);
    if (d > 90 || d < 0.1) continue;
    nearest = Math.min(nearest, d);
    const w = 1 / d;
    fx += (dx / d) * w; fz += (dz / d) * w;
  }

  let targetAng;
  if (fx || fz) {
    // vorhandene Fahrtrichtung beibehalten (Schwung) + weg von den Verfolgern
    const vlen = Math.max(0.001, Math.hypot(bot.vx, bot.vz));
    const mx = bot.vx / vlen * 0.5 * ai.lead, mz = bot.vz / vlen * 0.5 * ai.lead;
    targetAng = Math.atan2(fx + mx, fz + mz);
  } else {
    // keine Gefahr: locker weiterstreifen, ab und zu neue Richtung
    if (ai.wanderT <= 0) { ai.wander += (Math.random() - 0.5) * 1.2; ai.wanderT = 1.5 + Math.random() * 2; }
    targetAng = speed > 3 ? Math.atan2(bot.vx, bot.vz) + (ai.wander - Math.atan2(bot.vx, bot.vz)) * 0.3 : ai.wander;
  }

  let steer = -angleDiff(bot.yaw, targetAng) * 2.4;

  // 2. Fühler: Hindernissen ausweichen (zur freieren Seite), tempoabhängig weiter vorausschauen
  const a = P.feelerAngleDeg * DEG;
  const lookF = Math.min(ai.feelFront * 2.2, ai.feelFront + speed * 0.7);
  const lookS = Math.min(ai.feelSide * 1.7, ai.feelSide + speed * 0.3);
  const front = freeDistance(world, bot.x, bot.z, bot.yaw, lookF);
  const left = freeDistance(world, bot.x, bot.z, bot.yaw + a, lookS);
  const right = freeDistance(world, bot.x, bot.z, bot.yaw - a, lookS);
  if (front < lookF) {
    const urgency = 1 - front / lookF;
    steer += (right >= left ? 1 : -1) * (0.6 + urgency * 1.8) * ai.caution;
    if (front < 4 && speed > 10) bot.brake = true;        // Notbremse vor der Wand
  }
  if (left < lookS) steer += 0.8 * (1 - left / lookS);
  if (right < lookS) steer -= 0.8 * (1 - right / lookS);

  steer += (Math.random() - 0.5) * ai.noise;              // Fehlerquote je Schwierigkeit
  ai.steer = clamp(steer, -1, 1);
  bot.steerInput = ai.steer;
}
