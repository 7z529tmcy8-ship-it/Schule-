import { CFG } from '../config.js';
import { clamp, DEG } from '../core/math.js';

export function createVehicle(type, x = 0, z = 0, yaw = 0) {
  return {
    type,
    x, z, yaw,
    vx: 0, vz: 0,
    prevX: x, prevZ: z, prevYaw: yaw,   // für weiche Darstellung zwischen Physik-Schritten
    steer: 0,          // aktueller (weicher) Lenkeinschlag −1 … +1, +1 = rechts
    steerInput: 0,     // gewünschter Lenkeinschlag (Spieler oder KI)
    brake: false,
    hp: type.hp,
    speed: 0,          // Tempo in Fahrtrichtung (für Anzeige/Effekte)
    slip: 0,           // Rutschwinkel in Radiant
    drifting: false,
    wheelSpin: 0,
  };
}

// Ein Physik-Schritt (Arcade-Physik, nur x/z-Ebene)
export function stepVehicle(v, dt, ground = CFG.ground) {
  const t = v.type, D = CFG.drive;
  if (t.offroad && !ground.water && ground.speedMul < 1 && ground.grip > 0.5) ground = CFG.ground;   // Geländewagen: Gras/Sand/Schnee bremsen nicht
  if (t.glide && ground.speedMul < 1) ground = CFG.ground;                                        // Luftkissen: gleitet über alles
  if (t.iceGrip && ground.grip < 0.85) ground = { ...ground, grip: 0.85 };           // Schneepflug: rutscht nicht
  v.prevX = v.x; v.prevZ = v.z; v.prevYaw = v.yaw;

  // 1. Lenkeinschlag weich nachführen
  v.steer += (v.steerInput - v.steer) * Math.min(1, dt / D.steerRamp);

  // 2. Tempo in Fahrtrichtung: Gas oder Bremse
  let fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  const speed = v.vx * fx + v.vz * fz;
  // Platter Reifen (Nagelband): weniger Grip und Tempo für ein paar Sekunden
  const flat = v.flatT > 0 ? (v.flatT -= dt, true) : false;
  // Turbo-Streifen: für kurze Zeit deutlich mehr Höchsttempo und Beschleunigung
  const turbo = v.boostT > 0 ? (v.boostT -= dt, true) : false;
  const vMax = t.vMax * ground.speedMul * (flat ? 0.75 : 1) * (turbo ? 1.45 : 1);
  let target = speed;
  if (v.parked) {
    // geparkt (Straßensperre): stehen bleiben, nicht rückwärts fahren
    target = Math.sign(speed) * Math.max(0, Math.abs(speed) - D.brake * dt);
  } else if (v.brake) {
    // bremsen, danach langsam rückwärts
    target = Math.max(-D.reverseMax, speed - D.brake * dt);
  } else if (speed < vMax) {
    // Gas gibt das Auto selbst; aus dem Rückwärtsgang schneller herausziehen
    target = Math.min(vMax, speed + t.accel * dt * (speed < 0 ? 2 : 1) * (turbo ? 2.2 : 1));
  }
  const dSpeed = target - speed;

  // 3. Lenken: im Stand kaum, rückwärts umgekehrt.
  //    +steer = rechts; nach rechts drehen heißt yaw verkleinern (Drehung um die y-Achse)
  const steerFactor = clamp(Math.abs(speed) / D.steerMinSpeed, D.steerMinFactor, 1) * Math.sign(speed || 1);
  v.yaw -= v.steer * t.turnRate * dt * steerFactor;

  // 4. Geschwindigkeit in "vorwärts" und "seitwärts" (zur neuen Fahrzeugachse) zerlegen.
  //    Seitwärts-Anteil wird vom Grip abgebaut. Weil das Zeit braucht, rutscht das Auto
  //    in schnellen Kurven → Drift. Wenig Grip = langer Drift.
  fx = Math.sin(v.yaw); fz = Math.cos(v.yaw);
  const fwd = v.vx * fx + v.vz * fz + dSpeed;
  let lx = v.vx - fx * (fwd - dSpeed), lz = v.vz - fz * (fwd - dSpeed);
  const keep = Math.exp(-t.grip * ground.grip * (flat ? 0.45 : 1) * dt);
  const lost = Math.hypot(lx, lz) * (1 - keep);
  lx *= keep; lz *= keep;
  // Ein Teil des abgebauten Seitwärts-Tempos geht in Vorwärts-Tempo über (Arcade: Kurven bremsen weniger)
  //    (aber nie über das Höchsttempo hinaus)
  const fwdOut = fwd > 0 ? Math.min(fwd + lost * D.slideToForward, Math.max(fwd, vMax)) : fwd;
  v.vx = fx * fwdOut + lx;
  v.vz = fz * fwdOut + lz;

  // 5. Luft-/Rollwiderstand
  const d = 1 - t.drag * ground.drag * dt;
  v.vx *= d; v.vz *= d;

  // 6. Bewegen
  v.x += v.vx * dt;
  v.z += v.vz * dt;

  // Werte für Effekte
  const total = Math.hypot(v.vx, v.vz);
  v.speed = v.vx * fx + v.vz * fz;
  v.slip = total > 3 ? Math.acos(clamp(Math.abs(v.speed) / total, -1, 1)) : 0;
  v.drifting = v.slip > D.driftAngleDeg * DEG && total > 8;
  v.wheelSpin += v.speed * dt / 0.33;
}
