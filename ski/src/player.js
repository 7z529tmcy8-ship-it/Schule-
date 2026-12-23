// Fahrphysik: Carven auf dem Hang, Sprünge, Tricks in der Luft, Landung oder Sturz.
import { heightAt, slopeH, center } from './terrain.js';

const G = 9.81;
export const GEAR = {
  ski: { name: 'Ski', grip: 7.5, turn: 2.1, drag: 0.0042, tuckDrag: 0.0021, ollie: 5.2, spin: 7.2, flip: 5.6, eye: 1.62 },
  board: { name: 'Snowboard', grip: 5.8, turn: 1.75, drag: 0.0046, tuckDrag: 0.0025, ollie: 6.6, spin: 7.8, flip: 6.2, eye: 1.55 },
};

function normalAt(x, z) {
  const e = 0.35, hx = (slopeH(x + e, z) - slopeH(x - e, z)) / (2 * e), hz = (slopeH(x, z + e) - slopeH(x, z - e)) / (2 * e);
  const l = Math.hypot(hx, 1, hz); return [-hx / l, 1 / l, -hz / l];
}
const wrap = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };

export function createPlayer(gearKey = 'ski') {
  const P = {
    gear: GEAR[gearKey], gearKey,
    x: center(-6), z: 6, y: 0, vx: 0, vy: 0, vz: -9, yaw: 0,
    ground: true, air: 0, spin: 0, flip: 0, spinVis: 0, flipVis: 0,
    steerS: 0, side: 0, speed: 0, tuck: 0, brake: 0, landDip: 0, crash: 0, crashSpin: [0, 0, 0], invul: 0,
    events: [],   // für Ton, Effekte und Punkte: { t: 'land'|'crash'|'trick'|'jump'|'miss', ... }
    gpitch: 0, maxS: 0,
  };
  P.y = heightAt(P.x, P.z);

  P.step = function (dt, inp, world) {
    const g = P.gear;
    if (P.invul > 0) P.invul -= dt;
    if (P.crash > 0) { crashStep(dt); return; }
    P.steerS += (inp.steer - P.steerS) * Math.min(1, dt * 10);
    P.tuck += ((inp.tuck ? 1 : 0) - P.tuck) * Math.min(1, dt * 6);
    P.brake += ((inp.brake ? 1 : 0) - P.brake) * Math.min(1, dt * 8);
    if (P.ground) groundStep(dt, inp, g); else airStep(dt, inp, g);
    P.speed = Math.hypot(P.vx, P.vy, P.vz);
    P.maxS = Math.max(P.maxS, -P.z);
    if (P.landDip > 0) P.landDip = Math.max(0, P.landDip - dt * 1.8);
    // Hindernisse
    const near = world.colliders(P.x, P.z);
    for (const o of near) {
      const d = Math.hypot(P.x - o.x, P.z - o.z);
      if (P.y > o.top) continue;
      if (d < o.r + 0.35) {
        if (P.invul <= 0 && P.speed > 7) { crash(o.kind === 'tree' ? 'Baum!' : o.kind === 'rock' ? 'Fels!' : 'Liftstütze!'); return; }
        const k = (o.r + 0.35 - d) / (d || 1); P.x += (P.x - o.x) * k; P.z += (P.z - o.z) * k; P.vx *= 0.5; P.vz *= 0.5;
      } else if (d < o.r + 1.9 && P.speed > 15 && !o.missed && P.ground) { o.missed = true; P.events.push({ t: 'miss' }); }
    }
  };

  function groundStep(dt, inp, g) {
    const [nx, ny, nz] = normalAt(P.x, P.z);
    // Blick-/Ski-Richtung auf dem Hang
    const fhx = -Math.sin(P.yaw), fhz = -Math.cos(P.yaw);
    let fx = fhx, fz = fhz, fy = -(nx * fhx + nz * fhz) / ny; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
    // Schwerkraft entlang des Hangs
    const gn = -G * ny, ax = -gn * nx, ay = -G - gn * ny, az = -gn * nz;
    P.vx += ax * dt; P.vy += ay * dt; P.vz += az * dt;
    // Geschwindigkeit in Hangebene halten
    let vn = P.vx * nx + P.vy * ny + P.vz * nz; P.vx -= vn * nx; P.vy -= vn * ny; P.vz -= vn * nz;
    // Zerlegen: entlang der Ski und seitlich (Kanten greifen → Carven)
    let vf = P.vx * fx + P.vy * fy + P.vz * fz;
    let sx = P.vx - fx * vf, sy = P.vy - fy * vf, sz = P.vz - fz * vf;
    const side0 = Math.hypot(sx, sy, sz), grip = g.grip * (1 + P.brake * 0.6), k = Math.exp(-grip * dt);
    sx *= k; sy *= k; sz *= k;
    const lost = side0 * (1 - k); P.side = side0;
    vf += Math.sign(vf || 1) * lost * (0.42 - P.brake * 0.4);
    // Reibung, Bremsen (Kante quer), Luftwiderstand
    const sp = Math.abs(vf);
    vf -= Math.sign(vf) * Math.min(sp, (0.035 * G + P.brake * 7.5) * dt);
    const drag = (g.drag + (g.tuckDrag - g.drag) * P.tuck) * (1 + P.brake * 2);
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), drag * vf * vf * dt);
    P.vx = fx * vf + sx; P.vy = fy * vf + sy; P.vz = fz * vf + sz;
    // Lenken: bei Tempo weicher, beim Bremsen schärfer
    const spd = Math.hypot(P.vx, P.vz), rate = g.turn * (1.25 - Math.min(0.55, spd / 70)) * (1 + P.brake * 0.5) * (1 - P.tuck * 0.35);
    P.yaw -= P.steerS * rate * dt;
    // Bewegen und dem Boden folgen oder abheben
    const yPred = P.y + P.vy * dt;
    P.x += P.vx * dt; P.z += P.vz * dt;
    const h = heightAt(P.x, P.z);
    P.gpitch = Math.atan2(fy, Math.hypot(fx, fz));
    if (inp.jump) { inp.jump = false; P.y = h + 0.05; P.vx += nx * g.ollie; P.vy += ny * g.ollie; P.vz += nz * g.ollie; takeoff(); P.events.push({ t: 'jump' }); return; }
    if (yPred > h + 0.16 && P.vy > -2) { P.y = yPred; takeoff(); return; }
    P.y = h;
  }
  function takeoff() { P.ground = false; P.air = 0; P.spin = 0; P.flip = 0; P.spinVis = 0; P.flipVis = 0; }

  function airStep(dt, inp, g) {
    P.air += dt;
    P.vy -= G * dt;
    const sp = Math.hypot(P.vx, P.vy, P.vz), d = g.drag * 0.8 * sp * dt; P.vx -= P.vx * d; P.vy -= P.vy * d; P.vz -= P.vz * d;
    // Drehen (Spin) und Saltos (Flip), mit etwas Schwung
    const sr = -inp.steer * g.spin, fr = -inp.flip * g.flip;
    P.spinVel = (P.spinVel ?? 0) + (sr - (P.spinVel ?? 0)) * Math.min(1, dt * 7);
    P.flipVel = (P.flipVel ?? 0) + (fr - (P.flipVel ?? 0)) * Math.min(1, dt * 7);
    P.spin += P.spinVel * dt; P.yaw += P.spinVel * dt; P.flip += P.flipVel * dt;
    P.x += P.vx * dt; P.y += P.vy * dt; P.z += P.vz * dt;
    const h = heightAt(P.x, P.z);
    // Landehilfe: kurz vor dem Boden dreht der Körper zur nächsten sauberen Stellung, wenn man nicht mehr steuert
    const tg = (P.y - h) / Math.max(1, -P.vy);
    if (tg < 0.4 && P.air > 0.3) {
      const hv = Math.atan2(-P.vx, -P.vz), d0 = wrap(P.yaw - hv), tgt = Math.abs(d0) > Math.PI / 2 ? Math.sign(d0) * Math.PI : 0, dy = tgt - d0;
      if (Math.abs(inp.steer) < 0.3 && Math.abs(dy) < 1.3) { const c = Math.sign(dy) * Math.min(Math.abs(dy), 5 * dt); P.yaw += c; P.spin += c; }
      const f = ((P.flip % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), df = f > Math.PI ? Math.PI * 2 - f : -f;
      if (Math.abs(inp.flip) < 0.3 && Math.abs(df) < 1.4) P.flip += Math.sign(df) * Math.min(Math.abs(df), 5 * dt);
    }
    if (P.y <= h) land(h);
  }

  function land(h) {
    P.y = h; P.ground = true;
    const [nx, ny, nz] = normalAt(P.x, P.z), vn = -(P.vx * nx + P.vy * ny + P.vz * nz);
    const fr = ((P.flip % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), flipOk = fr < 0.75 || fr > Math.PI * 2 - 0.75;
    const hv = Math.atan2(-P.vx, -P.vz), dYaw = wrap(P.yaw - hv), fwd = Math.abs(dYaw) < 0.8, sw = Math.abs(Math.abs(dYaw) - Math.PI) < 0.8;
    const flips = Math.round(Math.abs(P.flip) / (Math.PI * 2)), spins = Math.round(Math.abs(P.spin) / Math.PI) * 180;
    P.spinVel = 0; P.flipVel = 0;
    if (P.air > 0.35 && (!flipOk || !(fwd || sw) || vn > 21)) { crash(vn > 21 ? 'Zu hart gelandet!' : 'Verkantet!'); return; }
    if (sw) P.yaw = wrap(P.yaw + Math.PI);
    P.vx += vn * nx; P.vy += vn * ny; P.vz += vn * nz;
    P.landDip = Math.min(0.55, vn * 0.05);
    P.events.push({ t: 'land', air: P.air, spins, flips, dir: Math.sign(P.flip), sw, hard: vn });
    P.flip = 0; P.spin = 0;
  }

  function crash(why) {
    P.crash = 1.9; P.ground = true; P.events.push({ t: 'crash', why });
    P.crashSpin = [(Math.random() - 0.5) * 14, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 12];
  }
  function crashStep(dt) {
    P.crash -= dt;
    const d = Math.exp(-2.2 * dt); P.vx *= d; P.vz *= d; P.vy = 0;
    for (let i = 0; i < 3; i++) P.crashSpin[i] *= Math.exp(-1.6 * dt);
    P.x += P.vx * dt; P.z += P.vz * dt; P.y = heightAt(P.x, P.z);
    P.speed = Math.hypot(P.vx, P.vz);
    if (P.crash <= 0) P.events.push({ t: 'respawn' });
  }
  /** Nach einem Sturz zurück auf die Pistenmitte */
  P.respawn = function () {
    const s = -P.z + 4; P.x = center(s); P.z = -s; P.y = heightAt(P.x, P.z);
    P.yaw = Math.atan2(-(center(s + 10) - center(s)), 10); P.vx = -Math.sin(P.yaw) * 7; P.vz = -Math.cos(P.yaw) * 7; P.vy = 0;
    P.ground = true; P.crash = 0; P.invul = 1.6; P.flip = 0; P.spin = 0;
  };
  return P;
}
