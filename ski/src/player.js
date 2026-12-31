// Fahrphysik: Carven auf dem Hang, Tiefschnee bremst, Sprünge aus dem Gelände, Rails, Tricks, Landung oder Sturz.
import { heightAt, pisteInfo, rails, startPose, respawnPose, iceAt } from './terrain.js';
import { crashCause, LANDING, crashSeverity, crashMotion, IMPACT, SAVE } from './landing.js';

const G = 9.81;
export const GEAR = {
  board: { name: 'Sandboard', grip: 5.8, turn: 1.75, drag: 0.0046, tuckDrag: 0.0025, ollie: 6.6, spin: 7.8, flip: 6.2, eye: 1.55 },
  // Motocross-Maschine: Gas und Bremse, mehr Grip, keine Rails; Tricks: Wheelie am Boden, Freihand-Posen, Saltos und 360er in der Luft
  moto: { name: 'Motorrad', motor: true, grip: 7.2, turn: 1.6, drag: 0.0034, tuckDrag: 0.0034, ollie: 4.2, spin: 7.8, flip: 6.2, eye: 1.4, accel: 7.5, vmax: 24, airK: 0.8, noRail: true },
};
export const START_S = 6;

function normalAt(x, z) {
  const e = 0.35, hx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), hz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  const l = Math.hypot(hx, 1, hz); return [-hx / l, 1 / l, -hz / l];
}
const wrap = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
const PI = { d: 0, du: 0, w: 0, p: null };

export function createPlayer(gearKey = 'board') {
  const P = {
    gear: GEAR[gearKey], gearKey,
    x: 0, z: 0, y: 0, vx: 0, vy: 0, vz: 0, yaw: 0,
    ground: true, air: 0, spin: 0, flip: 0,
    steerS: 0, side: 0, speed: 0, tuck: 0, brake: 0, landDip: 0, crash: 0, crashSpin: [0, 0, 0], invul: 0,
    powder: 0, ice: 0, rail: null, railT: 0, skidVis: 0, spinVel: 0, flipVel: 0, grade: '',
    events: [], gpitch: 0, maxS: 0, gas: 0, wheelie: 0, wheelT: 0, pose: 0, poseT: 0,
    grab: 0, grabName: '', grabT: {}, save: null, crashSev: 0, crashSlide: 0, crashBounce: 0, crashT: 0, lastTap: 0,
  };

  P.step = function (dt, inp, world) {
    const g = P.gear;
    if (P.invul > 0) P.invul -= dt;
    if (P.crash > 0) { crashStep(dt); return; }
    if (P.save) { saveStep(dt, inp, g); return; }
    P.lastTap = inp.tap ?? 0;
    P.two = true;   // Board-Steuerung (einzige Ausrüstung)
    P.steerS += (inp.steer - P.steerS) * Math.min(1, dt * 13);
    // einfaches Board: nur lenken, Tempo kommt vom Hang; leichte Hocke bei Tempo (Optik), kein Bremsen
    P.skidVis *= 1 - Math.min(1, dt * 8); P.brake *= 1 - Math.min(1, dt * 8);
    P.tuck += (Math.min(0.5, Math.max(0, (P.speed - 12) / 20)) - P.tuck) * Math.min(1, dt * 3);
    if (g.motor) motorInput(dt, inp);
    if (P.rail) railStep(dt, inp, g);
    else { if (P.ground) groundStep(dt, inp, g); else airStep(dt, inp, g); if (!P.rail && P.crash <= 0) tryRail(); }
    P.speed = Math.hypot(P.vx, P.vy, P.vz);
    P.maxS = Math.max(P.maxS, -P.z);
    if (P.landDip > 0) P.landDip = Math.max(0, P.landDip - dt * 1.8);
    if (P.rail || P.crash > 0) return;
    // Hindernisse
    for (const o of world.colliders(P.x, P.z)) {
      const d = Math.hypot(P.x - o.x, P.z - o.z);
      if (P.y > o.top) continue;
      if (d < o.r + 0.35) {
        if (P.invul <= 0 && P.speed > 7) { if (o.kind === 'wasser') crash(LANDING.wasser.title, 'wasser'); else crash(LANDING.kollision.title, 'kollision', (o.msg ?? (o.kind === 'rock' ? 'Fels' : 'Hindernis')).replace(/!$/, '')); return; }
        const k = (o.r + 0.35 - d) / (d || 1); P.x += (P.x - o.x) * k; P.z += (P.z - o.z) * k; P.vx *= 0.5; P.vz *= 0.5;
      } else if (d < o.r + 1.9 && P.speed > 15 && !o.missed && P.ground && (o.kind === 'tree' || o.kind === 'camel')) { o.missed = true; P.events.push({ t: 'miss' }); }
    }
  };

  function groundStep(dt, inp, g) {
    const [nx, ny, nz] = normalAt(P.x, P.z);
    const ny2 = Math.max(0.3, ny);
    const fhx = -Math.sin(P.yaw), fhz = -Math.cos(P.yaw);
    let fx = fhx, fz = fhz, fy = -(nx * fhx + nz * fhz) / ny2; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
    const gn = -G * ny, ax = -gn * nx, ay = -G - gn * ny, az = -gn * nz;
    P.vx += ax * dt; P.vy += ay * dt; P.vz += az * dt;
    const vn = P.vx * nx + P.vy * ny + P.vz * nz; P.vx -= vn * nx; P.vy -= vn * ny; P.vz -= vn * nz;
    let vf = P.vx * fx + P.vy * fy + P.vz * fz;
    let sx = P.vx - fx * vf, sy = P.vy - fy * vf, sz = P.vz - fz * vf;
    // Gletschereis: etwas weniger Grip und Reibung, bleibt aber kontrollierbar
    P.ice += (iceAt(P.x, P.z) - P.ice) * Math.min(1, dt * 3);
    const side0 = Math.hypot(sx, sy, sz), grip = g.grip * (1 + P.brake * 0.6) * (1 - P.ice * 0.3), k = Math.exp(-grip * dt);
    sx *= k; sy *= k; sz *= k;
    const lost = side0 * (1 - k); P.side = side0;
    vf += Math.sign(vf || 1) * lost * (0.42 - P.brake * 0.4);
    // Tiefschnee abseits der Piste: bremst etwas, staubt mehr
    pisteInfo(P.x, -P.z, PI); P.powder += (Math.min(1, Math.max(0, (PI.d - 1) / 6)) - P.powder) * Math.min(1, dt * 4);
    P.powder *= 1 - P.ice;
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), (0.035 * G * (1 - P.ice * 0.45) + P.brake * 7.5 + P.powder * 1.1) * dt);
    const drag = (g.drag + (g.tuckDrag - g.drag) * P.tuck) * (1 + P.brake * 2 + P.powder * 0.6);
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), drag * vf * vf * dt);
    // Motor: zieht bis zur Höchstgeschwindigkeit, oben heraus immer schwächer (bergab kann man schneller werden)
    if (g.motor && P.gas > 0 && vf > -0.5) vf += g.accel * P.gas * Math.max(0, 1 - vf / g.vmax) * (1 - P.brake) * dt;
    P.vx = fx * vf + sx; P.vy = fy * vf + sy; P.vz = fz * vf + sz;
    const spd = Math.hypot(P.vx, P.vz), rate = g.turn * (1.25 - Math.min(0.55, spd / 70)) * (1 + P.brake * 0.5) * (1 - P.tuck * 0.35);
    P.yaw -= P.steerS * rate * dt;
    // rückwärts den Hang runter (z. B. aus der Halfpipe): Richtung umdrehen, Board fährt switch weiter
    if (vf < -2.5 && !g.motor) { P.yaw = wrap(P.yaw + Math.PI); P.events.push({ t: 'switch' }); }
    else if (vf < -2.5) { P.yaw = wrap(P.yaw + Math.PI); P.vx *= 0.3; P.vz *= 0.3; }   // Motorrad rollt rückwärts: wendet langsam
    const yPred = P.y + P.vy * dt;
    P.x += P.vx * dt; P.z += P.vz * dt;
    const h = heightAt(P.x, P.z);
    P.gpitch = Math.atan2(fy, Math.hypot(fx, fz));
    if (inp.jump) { const k = (typeof inp.jump === 'number' ? 0.7 + 0.45 * inp.jump : 1) * (1 + P.tuck * 0.35); inp.jump = false; P.y = h + 0.05; P.vx += nx * g.ollie * k; P.vy += ny * g.ollie * k; P.vz += nz * g.ollie * k; takeoff(); P.events.push({ t: 'jump', k }); return; }
    // abheben, wenn die Schwerkraft den Fahrer nicht mehr am Boden halten kann (Absprungkanten, Kuppen)
    if (yPred - h > 0.8 * G * dt * dt + 0.004) { P.y = yPred; takeoff(); return; }
    P.y = h;
  }
  /** Motorrad: Gas, Bremse (nutzt die vorhandene Bremse: mehr Grip, mehr Reibung), Wheelie mit der Trick-Taste am Boden */
  function motorInput(dt, inp) {
    P.gas += ((inp.gas ? 1 : 0) - P.gas) * Math.min(1, dt * 6);
    if (inp.brakeM) P.brake = Math.max(P.brake, 1);
    const can = P.ground && !P.rail && P.crash <= 0 && P.speed > 3 && P.gas > 0.4 && !inp.brakeM;
    const want = inp.trick && can ? 1 : 0;
    P.wheelie += (want - P.wheelie) * Math.min(1, dt * (want ? 3.2 : 6));
    if (P.wheelie > 0.7 && P.ground) P.wheelT += dt;
    else if (P.wheelie < 0.35 && P.wheelT > 0) { if (P.wheelT > 0.4) P.events.push({ t: 'wheelie', time: P.wheelT }); P.wheelT = 0; }
    if (!P.ground && P.wheelT > 0) { if (P.wheelT > 0.4) P.events.push({ t: 'wheelie', time: P.wheelT }); P.wheelT = 0; P.wheelie = 0; }
  }
  function takeoff() {
    P.ground = false; P.air = 0; P.spin = 0; P.flip = 0; P.spinVel = 0; P.flipVel = 0; P.maxRot = 0; P.trickIn = 0; P.sinceIn = 9; P.pose = 0; P.poseT = 0; P.grab = 0; P.grabName = ''; P.grabT = {};
    // Halfpipe: von der Wand senkrecht nach oben (wie eine echte Vert-Wand), damit man wieder in die Pipe fällt
    pisteInfo(P.x, -P.z, PI); const pp = PI.p?.pipe, s = PI.t ?? -P.z;
    // Richtung „seitlich“ der Strecke (im Freestyle-Park liegt die Halfpipe schräg, sonst ist es x)
    if (pp && s > (pp.t0 ?? pp.s0) && s < (pp.t1 ?? pp.s1) && Math.abs(PI.du) > pp.W * 0.27) {
      const lx = PI.lx ?? 1, lz = PI.lz ?? 0, vl = P.vx * lx + P.vz * lz, nv = -Math.sign(PI.du) * 1.6;
      P.vy += Math.abs(vl) * 0.25; P.vx += (nv - vl) * lx; P.vz += (nv - vl) * lz; P.vert = true;
    } else P.vert = false;
  }

  function airStep(dt, inp, g) {
    P.air += dt;
    P.vy -= G * dt;
    const sp = Math.hypot(P.vx, P.vy, P.vz), d = g.drag * 0.8 * sp * dt; P.vx -= P.vx * d; P.vy -= P.vy * d; P.vz -= P.vz * d;
    {
      // Wischen gibt Drehimpuls (Richtung wie gewischt), Schwung bleibt; Finger still halten bremst die Drehung
      const si = inp.spinImp ?? 0, fi = inp.flipImp ?? 0;
      // ruhiger als vorher: weniger Drehimpuls pro Wisch, niedrigere Höchstgeschwindigkeit, Drehung läuft langsam aus
      const ak = g.airK ?? 1; P.spinVel -= si * 5.5 * ak; P.flipVel += fi * 5 * ak; P.trickIn = (P.trickIn ?? 0) + Math.abs(si) + Math.abs(fi);
      if (Math.abs(si) + Math.abs(fi) > 0.002) P.sinceIn = 0; else P.sinceIn = (P.sinceIn ?? 9) + dt;
      const damp = Math.exp(-(inp.hold ? 5 : 0.8) * dt); P.spinVel *= damp; P.flipVel *= damp;
      P.spinVel = Math.max(-8, Math.min(8, P.spinVel)); P.flipVel = Math.max(-7, Math.min(7, P.flipVel));
      inp.spinImp = 0; inp.flipImp = 0;
    }
    P.maxRot = Math.max(P.maxRot ?? 0, Math.abs(P.spinVel) + Math.abs(P.flipVel));
    // Motorrad: Trick-Taste in der Luft = Freihand-Pose (erst No-Hander, länger gehalten Superman); vor der Landung loslassen
    // Board: Grab – zweiter Finger (oder Taste) hält das Board; je länger, desto mehr Punkte; vor der Landung loslassen
    if (!g.motor) {
      const want = inp.grab && P.air > 0.12 ? 1 : 0; P.grab += (want - P.grab) * Math.min(1, dt * (want ? 9 : 11));
      if (want) P.grabName = inp.grab;
      if (P.grab > 0.6 && P.grabName) P.grabT[P.grabName] = (P.grabT[P.grabName] ?? 0) + dt;
    }
    if (g.motor) { const want = inp.trick ? 1 : 0; P.pose += (want - P.pose) * Math.min(1, dt * (want ? 7 : 9)); if (P.pose > 0.6) P.poseT += dt; }
    P.spin += P.spinVel * dt; P.yaw += P.spinVel * dt; P.flip += P.flipVel * dt;
    P.x += P.vx * dt; P.y += P.vy * dt; P.z += P.vz * dt;
    const h = heightAt(P.x, P.z);
    // Landehilfe: kurz vor dem Boden zur nächsten sauberen Stellung, wenn man nicht mehr steuert
    const tg = (P.y - h) / Math.max(1, -P.vy);
    if (tg < 0.4 && P.air > 0.3) {
      // Landehilfe: nur leicht und nur bei fast richtiger Stellung und ruhiger Drehung
      const hv = Math.atan2(-P.vx, -P.vz), d0 = wrap(P.yaw - hv), tgt = Math.abs(d0) > Math.PI / 2 && !g.motor ? Math.sign(d0) * Math.PI : 0, dy = tgt - d0;
      const f = ((P.flip % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), df = f > Math.PI ? Math.PI * 2 - f : -f;
      if ((P.trickIn ?? 0) < 0.12) {
        // ohne Trick-Eingabe: automatisch sauber ausrichten
        const c = Math.sign(dy) * Math.min(Math.abs(dy), 5 * dt); P.yaw += c; P.spin += c;
        P.flip += Math.sign(df) * Math.min(Math.abs(df), 5 * dt); P.spinVel *= 0.9; P.flipVel *= 0.9;
      } else {
        // mit Tricks: hat man kurz vor dem Boden aufgehört zu wischen, rastet das Board in die nächste saubere Stellung ein
        // Ziel ist die saubere Stellung, in der man bei der aktuellen Drehung ungefähr landen würde (nicht die nächste),
        // die Drehung wird sanft so angepasst, dass man genau dort aufsetzt – angefangene Drehungen werden also zu Ende gedreht
        if ((P.sinceIn ?? 9) > 0.1) {
          const t = Math.max(tg, 0.05), a = Math.min(1, dt * 6);
          const st = g.motor ? Math.PI * 2 : Math.PI, py = d0 + P.spinVel * t, ty = Math.round(py / st) * st, ny = Math.max(-9, Math.min(9, (ty - d0) / t));
          P.spinVel += (ny - P.spinVel) * a;
          const pf = P.flip + P.flipVel * t, tf = Math.round(pf / (Math.PI * 2)) * Math.PI * 2;
          if (Math.abs(pf - tf) < 2.3) { const nf = Math.max(-8, Math.min(8, (tf - P.flip) / t)); P.flipVel += (nf - P.flipVel) * a; }
        } else {
          if (Math.abs(dy) < 0.7) { const c = Math.sign(dy) * Math.min(Math.abs(dy), 2.5 * dt); P.yaw += c; P.spin += c; }
          if (Math.abs(df) < 0.7) P.flip += Math.sign(df) * Math.min(Math.abs(df), 2.5 * dt);
        }
      }
    }
    if (P.y <= h) land(h);
  }

  function land(h) {
    P.y = h; P.ground = true;
    const [nx, ny, nz] = normalAt(P.x, P.z), vn = -(P.vx * nx + P.vy * ny + P.vz * nz);
    const fr = ((P.flip % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    // Richtung entlang des Hangs (nicht nur waagerecht) – wichtig an Halfpipe-Wänden
    const tx = P.vx + vn * nx, tz = P.vz + vn * nz, tsp = Math.hypot(tx, tz);
    const hv = Math.atan2(-tx, -tz), dYaw = wrap(P.yaw - hv), fwd = Math.abs(dYaw) < 0.8, sw = Math.abs(Math.abs(dYaw) - Math.PI) < 0.8;
    const flips = Math.round(Math.abs(P.flip) / (Math.PI * 2)), spins = Math.round(Math.abs(P.spin) / Math.PI) * 180;
    // Landung bewerten: Boardwinkel zur Fahrtrichtung, Saltostellung, Drehtempo, Aufprall auf den Hang
    const yawErr = P.gear.motor ? Math.abs(dYaw) : Math.min(Math.abs(dYaw), Math.abs(Math.abs(dYaw) - Math.PI)), flipErr = fr > Math.PI ? Math.PI * 2 - fr : fr;
    const rot = Math.abs(P.spinVel) + Math.abs(P.flipVel), slow = tsp < 6 || P.vert;
    // Gestürzt wird nur, wenn das Board schief aufkommt (tilt). Ein harter Aufprall drückt die Bewertung, ist aber nie selbst ein Sturz.
    const tilt = Math.max(slow ? 0 : yawErr / 1.0, flipErr / 0.95) + Math.max(0, rot - 4) * 0.05, err = tilt + Math.max(0, vn - 13) * 0.04;
    const grade = P.air < 0.35 ? 'klein' : tilt >= 1.3 ? 'sturz' : err < 0.35 ? 'perfekt' : err < 0.75 ? 'sauber' : 'unsicher';
    const hard = vn > 21;
    P.spinVel = 0; P.flipVel = 0;
    // Motorrad: noch in der Pose (Hände/Füße nicht dran) aufgekommen = Sturz
    const pose = P.gear.motor && P.poseT > 0.15 ? (P.poseT > 0.55 ? 'Superman' : 'No-Hander') : '', poseT = P.poseT;
    if (P.gear.motor) { const still = P.pose > 0.5; P.pose = 0; P.poseT = 0; if (still && P.air > 0.35) { crash(LANDING.pose.title, 'pose'); return; } }
    // Board: längster Grab dieses Sprungs; noch am Board gegriffen aufgekommen = Sturz
    let grab = '', grabT = 0;
    if (!P.gear.motor) {
      for (const k in P.grabT) { grabT += P.grabT[k]; if (!grab || P.grabT[k] > P.grabT[grab]) grab = k; }
      const holding = P.grab > 0.55; P.grab = 0; P.grabT = {}; P.grabName = '';
      if (holding && P.air > 0.35 && grade !== 'klein') { crash(LANDING.grab.title, 'grab', undefined, vn); return; }
      // Board: zu harter Aufprall senkrecht zum Hang (aus großer Höhe auf flachen Sand); perfekt gelandet fängt man mehr ab
      if (grade !== 'klein' && vn > (grade === 'perfekt' ? IMPACT.perfekt : IMPACT.crash)) { crash(LANDING.aufprall.title, 'aufprall', undefined, vn); return; }
    }
    if (grade === 'sturz') {
      // Ursache nur benennen (Sturzbedingung bleibt dieselbe): Hangneigung in Fahrtrichtung für Spitze/Heck
      const hx = tsp > 0.01 ? tx / tsp : -Math.sin(P.yaw), hz = tsp > 0.01 ? tz / tsp : -Math.cos(P.yaw), slopePitch = Math.atan(-(nx * hx + nz * hz) / Math.max(0.2, ny));
      const cause = crashCause({ flip: P.flip, spin: P.spin, dYaw, slopePitch, rot, vn, slow });
      // Board: knapp daneben – kurze Zeitlupe, ein Tipp rettet die Landung (wird dann wackelig)
      if (!P.gear.motor && tilt < SAVE.tilt && cause !== 'koerper') {
        P.vx += vn * nx; P.vy += vn * ny; P.vz += vn * nz; P.spinVel = 0; P.flipVel = 0;
        P.save = { t: SAVE.time, cause, vn, tap: P.lastTap, ev: { t: 'land', air: P.air, spins, flips, dir: Math.sign(P.flip), sw: false, wobbly: true, grade: 'unsicher', hard: vn, heavy: false, pose: '', poseT: 0, grab, grabT, saved: true } };
        P.landDip = 0.75; P.events.push({ t: 'save', cause }); P.flip = 0; P.spin = 0; return;
      }
      crash(LANDING[cause].title, cause, undefined, vn); return;
    }
    const wobbly = grade === 'unsicher';
    if (wobbly || (slow && !(fwd || sw))) { P.yaw = hv; if (wobbly) { P.vx *= 0.65; P.vz *= 0.65; } }
    if (hard && !wobbly) { P.vx *= 0.85; P.vz *= 0.85; }   // harte Landung: kurz in die Knie, etwas Tempo weg
    else if (sw) P.yaw = wrap(P.yaw + Math.PI);
    P.vx += vn * nx; P.vy += vn * ny; P.vz += vn * nz;
    P.landDip = Math.min(0.75, vn * 0.05 + (wobbly ? 0.25 : 0) + (hard ? 0.15 : 0));
    P.grade = grade;
    P.events.push({ t: 'land', air: P.air, spins, flips, dir: Math.sign(P.flip), sw: P.gear.motor ? false : sw, wobbly, grade, hard: vn, heavy: hard, pose: grade === 'klein' ? '' : pose, poseT, grab: grade === 'klein' ? '' : grab, grabT });
    P.flip = 0; P.spin = 0;
  }

  // ---------- Rails und Boxen
  // Rails dürfen in jede Richtung zeigen (im Park liegen sie schräg zur Bahn); man muss in Richtung des Rails fahren
  function tryRail() {
    if (P.speed < 3 || P.gear.noRail) return;
    for (const R of rails()) {
      const dx = R.x1 - R.x0, dz = R.z1 - R.z0, Lh = Math.hypot(dx, dz), ux = dx / Lh, uz = dz / Lh;
      if (P.vx * ux + P.vz * uz < 1) continue;
      const qx = P.x - R.x0, qz = P.z - R.z0, al = qx * ux + qz * uz;
      if (al < 0 || al > Lh - 0.5 || Math.abs(qx * uz - qz * ux) > R.tol) continue;
      const top = R.y0 + (R.y1 - R.y0) * (al / Lh);
      if (P.y < top - 0.45 || P.y > top + 0.7 || P.vy > 1.5) continue;
      P.rail = R; P.railT = 0; P.ground = false; P.air = 0; P.spin = 0; P.flip = 0; P.y = top; P.x = R.x0 + ux * al; P.z = R.z0 + uz * al; P.yaw = Math.atan2(-ux, -uz);
      P.events.push({ t: 'railOn', kind: R.kind }); return;
    }
  }
  function railStep(dt, inp, g) {
    const R = P.rail, dx = R.x1 - R.x0, dy = R.y1 - R.y0, dz = R.z1 - R.z0, L = Math.hypot(dx, dy, dz), ux = dx / L, uy = dy / L, uz = dz / L;
    let v = Math.max(2.5, P.vx * ux + P.vy * uy + P.vz * uz);
    v += -G * uy * dt - 0.04 * G * dt;
    P.railT += dt;
    const t = (P.x - R.x0) * ux + (P.y - R.y0) * uy + (P.z - R.z0) * uz + v * dt;
    P.x = R.x0 + ux * t; P.y = R.y0 + uy * t; P.z = R.z0 + uz * t; P.vx = ux * v; P.vy = uy * v; P.vz = uz * v;
    P.steerS *= 0.9;
    if (inp.jump) { inp.jump = false; P.vy += g.ollie * 0.8; leaveRail(); P.events.push({ t: 'jump' }); return; }
    if (t >= L) leaveRail();
  }
  function leaveRail() { P.events.push({ t: 'rail', time: P.railT, kind: P.rail.kind }); P.rail = null; P.ground = false; P.air = 0; P.spin = 0; P.flip = 0; }

  const GETUP = 0.75;   // Board: Zeit zum Aufstehen am Ende eines Sturzes (rider.js spielt sie ab)
  function crash(why, cause = 'kollision', detail = LANDING[cause]?.detail ?? '', vn = 0) {
    P.save = null; P.grab = 0; P.grabT = {}; P.grabName = '';
    if (P.gear.motor) {
      P.crash = 1.9; P.ground = true; P.rail = null; P.events.push({ t: 'crash', why, cause, detail });
      P.crashSpin = [(Math.random() - 0.5) * 14, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 12]; P.crashSlide = 0; P.crashBounce = 0; P.crashSev = 0.5; return;
    }
    // Board: Heftigkeit aus Tempo und Aufprall, Sturzbild je Ursache (Überschlag, Rutschen, Wegrollen)
    const sev = crashSeverity(Math.hypot(P.vx, P.vz), vn), M = crashMotion(cause, sev);
    P.crash = M.dur + GETUP; P.crashDur = P.crash; P.crashT = 0; P.crashSev = sev; P.crashSlide = M.slide; P.crashBounce = M.bounce; P.crashSpin = M.spin;
    P.ground = true; P.rail = null; P.events.push({ t: 'crash', why, cause, detail, sev, heavy: sev > 0.6 });
  }
  function crashStep(dt) {
    P.crash -= dt; P.crashT += dt;
    // rutscht mit Reibung weiter, am Hang zieht die Schwerkraft mit (Board: je nach Sturzbild mehr oder weniger)
    const up = !P.gear.motor && P.crash < GETUP;   // Board: steht gerade auf, rutscht nicht mehr
    const d = Math.exp(-(up ? 9 : 2.2 - (P.crashSlide ?? 0) * 1.2) * dt); P.vx *= d; P.vz *= d; P.vy = 0;
    if (P.crashSlide && !up) { const [nx, , nz] = normalAt(P.x, P.z); P.vx += nx * G * 0.35 * P.crashSlide * dt; P.vz += nz * G * 0.35 * P.crashSlide * dt; }
    for (let i = 0; i < 3; i++) P.crashSpin[i] *= Math.exp(-1.6 * dt);
    P.x += P.vx * dt; P.z += P.vz * dt; P.y = heightAt(P.x, P.z);
    // Aufschlagen und Nachhüpfen (klingt ab)
    if (P.crashBounce) P.y += Math.abs(Math.sin(P.crashT * 8.5)) * P.crashBounce * Math.exp(-P.crashT * 2.2);
    P.speed = Math.hypot(P.vx, P.vz);
    if (P.crash <= 0) P.events.push({ t: 'respawn' });
  }
  /** Board: Rettungsfenster nach einer knappen Landung (läuft in Zeitlupe, siehe main.js) */
  function saveStep(dt, inp, g) {
    const S = P.save; S.t -= dt;
    if ((inp.tap ?? 0) !== S.tap) {
      P.save = null; P.lastTap = inp.tap;
      P.yaw = Math.atan2(-P.vx, -P.vz); P.vx *= SAVE.keep; P.vz *= SAVE.keep; P.vy *= SAVE.keep; P.grade = 'unsicher';
      P.landDip = 0.6; P.events.push(S.ev); return;
    }
    if (S.t <= 0) { const c = S.cause; P.save = null; crash(LANDING[c].title, c, undefined, S.vn); return; }
    groundStep(dt, { ...inp, jump: false, steer: 0 }, g);
    P.speed = Math.hypot(P.vx, P.vy, P.vz);
  }
  /** Fahrer sauber an eine Pistenstelle setzen: Tempo, Haltung, Ausrichtung zurück */
  function place(Q, sp) {
    P.x = Q.x; P.z = Q.z; P.y = heightAt(P.x, P.z); P.yaw = Q.yaw;
    P.vx = -Math.sin(P.yaw) * sp; P.vz = -Math.cos(P.yaw) * sp; P.vy = 0;
    P.ground = true; P.crash = 0; P.flip = 0; P.spin = 0; P.spinVel = 0; P.flipVel = 0; P.air = 0; P.rail = null;
    P.steerS = 0; P.tuck = 0; P.brake = 0; P.landDip = 0; P.side = 0; P.powder = 0; P.speed = sp; P.crashSpin = [0, 0, 0]; P.gpitch = 0;
    P.gas = 0; P.wheelie = 0; P.wheelT = 0; P.pose = 0; P.poseT = 0;
    P.grab = 0; P.grabName = ''; P.grabT = {}; P.save = null; P.crashSlide = 0; P.crashBounce = 0;
  }
  P.respawn = function () {
    const Q = respawnPose(P.x, P.z);
    // Board: nach dem Aufstehen auf der Linie einfach an Ort und Stelle weiterfahren (kein Sprung zurück auf die Mitte)
    if (!P.gear.motor && pisteInfo(P.x, -P.z, PI).d < 1.5 && !PI.p?.park) { place({ x: P.x, z: P.z, yaw: Q.yaw }, 5); P.invul = 1.6; return; }
    place(Q, 7); P.invul = 1.6;
  };
  /** Zurück zum Gipfel */
  /** Zum Startpunkt (offene Welt: Schnellreise-Ziel per ID) */
  P.toSummit = function (id) { place(startPose(id), 8); P.invul = 1; P.maxS = START_S; P.events.length = 0; };
  P.placeAt = function (Q, sp = 8) { place(Q, sp); P.invul = 1; P.events.length = 0; };
  P.toSummit();
  return P;
}
