import { CFG } from '../config.js';
import { angleDiff, clamp, DEG } from '../core/math.js';

// KI eines Verfolgers. Sie "drückt" nur links/rechts/bremsen – gefahren wird mit derselben Physik wie beim Spieler.
//
// Zustände:  chase (verfolgen) → reverse (zurücksetzen, wenn festgesteckt) → chase
// Absichtlich träge: denkt nur alle 0,2 s und hat kurze Fühler → crasht bei hohem Tempo in Häuser.

export function initCopBrain(cop) {
  cop.ai = {
    state: 'chase',
    timer: Math.random() * CFG.police.thinkEvery,   // versetzt, damit nicht alle im selben Bild denken
    stuck: 0,
    reverseLeft: 0,
    reverseSteer: 1,
    // Persönlichkeit: jeder fährt ein bisschen anders
    offset: (Math.random() - 0.5) * 8,             // seitlicher Versatz zum Ziel (m)
    lead: 0.6 + Math.random() * 0.6,               // wie stark vorausgeschaut wird
  };
}

// Freie Strecke entlang eines Strahls (bis maxLen), in 1-m-Schritten geprüft
function freeDistance(world, x, z, angle, maxLen) {
  const dx = Math.sin(angle), dz = Math.cos(angle);
  for (let d = 1.5; d <= maxLen; d += 1) {
    if (world.dangerAt(x + dx * d, z + dz * d)) return d;
  }
  return maxLen;
}

export function thinkCop(cop, player, world, dt) {
  const P = CFG.police, ai = cop.ai;
  const speed = Math.hypot(cop.vx, cop.vz);

  // Festgesteckt? (zählt jeden Schritt, nicht nur beim Denken)
  if (ai.state === 'chase') {
    ai.stuck = speed < 2 ? ai.stuck + dt : 0;
    if (ai.stuck > P.stuckTime) {
      ai.state = 'reverse';
      ai.reverseLeft = P.reverseTime;
      ai.reverseSteer = Math.random() < 0.5 ? -1 : 1;
      ai.stuck = 0;
    }
  } else if (ai.state === 'reverse') {
    ai.reverseLeft -= dt;
    cop.brake = true;
    cop.steerInput = ai.reverseSteer;
    if (ai.reverseLeft <= 0) ai.state = 'chase';
    return;
  }

  ai.timer -= dt;
  if (ai.timer > 0) return;
  ai.timer = P.thinkEvery;
  cop.brake = false;

  // 1. Zielpunkt: dort, wo der Spieler gleich sein wird (+ persönlicher Versatz)
  const dx = player.x - cop.x, dz = player.z - cop.z;
  const dist = Math.hypot(dx, dz);
  const t = Math.min(P.leadMax, dist / Math.max(8, speed)) * ai.lead;
  const near = dist < 12;                        // ganz nah: direkt rammen, kein Versatz
  const off = near ? 0 : ai.offset;
  const px = -dz / (dist || 1), pz = dx / (dist || 1);   // senkrecht zur Verbindungslinie
  const tx = player.x + player.vx * t + px * off;
  const tz = player.z + player.vz * t + pz * off;

  let steer = -angleDiff(cop.yaw, Math.atan2(tx - cop.x, tz - cop.z)) * 2.5;   // + = rechts

  // 2. Fühler: Hindernisse voraus → zur freieren Seite lenken.
  //    Tempoabhängig: schneller = weiter vorausschauen, damit Verfolger bei hohem Tempo
  //    nicht ständig in Häuser crashen (besseres Fahrverhalten, bleiben aber schlagbar).
  const a = P.feelerAngleDeg * DEG;
  const lookF = Math.min(P.feelerFront * 2.4, P.feelerFront + speed * 0.75);
  const lookS = Math.min(P.feelerSide * 1.8, P.feelerSide + speed * 0.35);
  const front = freeDistance(world, cop.x, cop.z, cop.yaw, lookF);
  const left = freeDistance(world, cop.x, cop.z, cop.yaw + a, lookS);           // yaw größer = links
  const right = freeDistance(world, cop.x, cop.z, cop.yaw - a, lookS);
  if (front < lookF) {
    const urgency = 1 - front / lookF;
    steer += (right >= left ? 1 : -1) * (0.6 + urgency * 1.7);
  }
  if (left < lookS) steer += 0.8 * (1 - left / lookS);
  if (right < lookS) steer -= 0.8 * (1 - right / lookS);

  // Wenn das Ziel genau hinter uns liegt und wir sehr nah sind: nicht wild kreiseln
  cop.steerInput = clamp(steer, -1, 1);
}
