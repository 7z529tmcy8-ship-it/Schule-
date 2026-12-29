// Red Dunes: Strecke, Kollisionsfläche, Begrenzung, Gabelung, Kamera, Neustart und ganze Läufe mit der echten Physik.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/terrain-sahara.js';
import { createPlayer } from '../src/player.js';
import { PARK_T, SECTIONS, TRACK } from '../src/fs-park.js';
import { createParkCam } from '../src/fs-camera.js';

const K = T.PARK, H = 1 / 120, W0 = { colliders: () => [] };
const gh = (t, v) => { const q = K.at(t, v); return T.groundH(q.x, q.z); };

/** einfacher Fahrer: lenkt auf einen Punkt voraus; lane −1 links (Rail), +1 rechts (Kicker) */
function ride({ lane = 1, t0 = PARK_T.start, v0 = PARK_T.v0, until = PARK_T.finish, maxT = 95, cam = null, onStep = null } = {}) {
  const P = createPlayer('board'), inp = { steer: 0 }, I = {}, mem = {}, R = { air: 0, rails: 0, crash: 0, falls: 0, hits: 0, time: 0, maxAir: 0, railsAt: [], jumpsAt: [], minV: 99 };
  P.placeAt(K.pose(t0), v0);
  let tp = t0;
  const target = (q) => (q > 296 && q < 378 ? lane * 8.5 : q > 442 && q < 462 ? -2.8 : q > 470 && q < 498 ? 2.5 : 0);
  while (tp < until && R.time < maxT) {
    T.pisteInfo(P.x, -P.z, I); if (I.p?.park && Math.abs(I.t - tp) < 30) tp = Math.max(tp, I.t);
    const look = 6 + P.speed * 0.35, q = K.at(tp + look, target(tp + look)), want = Math.atan2(-(q.x - P.x), -(q.z - P.z));
    const dw = Math.atan2(Math.sin(P.yaw - want), Math.cos(P.yaw - want)); inp.steer = P.ground ? Math.max(-1, Math.min(1, dw * 2.2)) : 0;
    P.step(H, inp, W0); K.drag(P, H); if (K.bound(P, H, mem)) R.hits++; R.time += H;
    for (const e of P.events.splice(0)) {
      if (e.t === 'land' && e.air > 0.4) { R.air++; R.jumpsAt.push(Math.round(tp)); R.maxAir = Math.max(R.maxAir, e.air); }
      if (e.t === 'rail') { R.rails++; R.railsAt.push(Math.round(tp)); }
      if (e.t === 'crash') R.crash++;
      if (e.t === 'respawn') P.respawn();
    }
    if (P.crash <= 0 && K.fallen(P, tp)) { R.falls++; const c = K.checkBefore(tp); tp = c.t; P.placeAt(K.pose(c.t), c.v); }
    if (tp > 30 && P.ground && !P.rail) R.minV = Math.min(R.minV, P.speed);
    cam?.(P, tp); onStep?.(P, tp, I);
  }
  R.tp = tp; return R;
}

test('Red Dunes: Länge, vier Abschnitte, Breite, stetiges Gefälle', () => {
  assert.equal(TRACK.id, 'red-dunes');
  const len = PARK_T.finish - PARK_T.start; assert.ok(len >= 850 && len <= 950, `Länge ${len}`);
  assert.equal(SECTIONS.length, 4); assert.deepEqual(SECTIONS.map((s) => s.id), ['canyon', 'ridge', 'cross', 'arena']);
  // Breite meist 12–20 m (die Arena ist absichtlich weiter)
  let inR = 0, n = 0; for (let t = 20; t < 660; t += 2) { const w = K.halfW(t) * 2; n++; if (w >= 12 && w <= 20.5) inR++; assert.ok(w >= 11.5, `zu schmal bei ${t}: ${w}`); }
  assert.ok(inR / n > 0.6, `nur ${Math.round((inR / n) * 100)} % zwischen 12 und 20 m`);
  // es geht bergab: oben deutlich höher als am Ziel, nirgends ein Anstieg (außer Kicker) über 10 m
  assert.ok(K.hBase(PARK_T.start) - K.hBase(PARK_T.finish) > 80);
  for (let t = 15; t <= PARK_T.finish; t += 5) assert.ok(K.hBase(t) <= K.hBase(t - 10) + 0.05, `Anstieg bei ${t}`);
  // der Park liegt weit hinter dem normalen Ziel der Abfahrt
  assert.ok(K.BOX.s0 > T.END + 500); assert.equal(K.ground(0, T.END + 400), null);
});

test('Höhenprofil: Start ganz oben, Ziel ganz unten, überall 8–15 % Grundgefälle, keine Gegenanstiege außer an Hindernissen', () => {
  const feat = (t) => K.tables.some((B) => t > B.s - B.Lu - 1 && t < B.s + B.T + 1.5) || (t > K.hole.t0 - 1 && t < K.hole.t1 + 3) || (t > K.pipe.t0 && t < K.pipe.t1);
  const lane = (t) => (K.islandW(t) > 0 ? K.islandW(t) + (K.limit(t) - K.islandW(t)) / 2 : 0);
  const hS = gh(PARK_T.start, 0), hZ = gh(PARK_T.finish, 0);
  for (let t = PARK_T.start; t <= PARK_T.finish; t += 0.5) {
    if (t > K.hole.t0 && t < K.hole.t1) continue;
    const h = gh(t, lane(t)); assert.ok(h <= hS + 0.01 && h >= hZ - 0.01, `t${t}: Höhe ${h.toFixed(2)} außerhalb von Start ${hS.toFixed(2)} / Ziel ${hZ.toFixed(2)}`);
  }
  // Grundgefälle der Strecke (ohne Hindernisse) je 10 m: nie unter 8 %, im Mittel 8–15 %
  let sum = 0, n = 0; for (let t = PARK_T.start; t < PARK_T.finish; t += 10) { const g = (K.hBase(t) - K.hBase(t + 10)) / 10; assert.ok(g >= 0.085, `t${t}: nur ${(g * 100).toFixed(1)} %`); sum += g; n++; }
  const mean = sum / n; assert.ok(mean >= 0.08 && mean <= 0.15, `Mittel ${(mean * 100).toFixed(1)} %`);
  // auf fünf Spuren nirgends bergauf (außer an Kickern, der Lücke und in der Halfpipe)
  for (const f of [0, -0.5, 0.5, -0.8, 0.8]) for (let t = PARK_T.start; t < PARK_T.finish; t += 1) {
    if (feat(t) || feat(t + 2)) continue; const L = K.limit(t), v = f * L; if (K.islandW(t) > 0 && Math.abs(v) < K.islandW(t) + 0.8) continue;
    const L2 = K.limit(t + 2), v2 = Math.max(-(L2 - 0.3), Math.min(L2 - 0.3, v));
    assert.ok(gh(t + 2, v2) - gh(t, v) < 0.1, `Gegenanstieg bei t${t} Spur ${f}`);
  }
  // ohne Hindernisse kein ebenes Stück: auf der Fahrlinie je 5 m mindestens 5 % bergab
  for (let t = PARK_T.start; t < PARK_T.finish; t += 5) { if (feat(t) || feat(t + 5)) continue; assert.ok((gh(t, lane(t)) - gh(t + 5, lane(t + 5))) / 5 >= 0.05, `eben bei t${t}`); }
});

test('Kollisionsfläche: keine Stufen, Löcher oder doppelten Flächen; sichtbar = befahrbar (außer auf Holzdecks)', () => {
  const inHole = (t) => t > K.hole.t0 - 2 && t < K.hole.t1 + 2;
  let worst = 0, at = null;
  for (let t = 0; t <= PARK_T.finish; t += 0.25) {
    const L = K.limit(t);
    for (let v = -L + 0.3; v <= L - 0.3; v += (L - 0.3) / 4) {
      if (inHole(t) || (t > K.island.t0 - 1 && t < K.island.t1 + 1 && Math.abs(v) < K.island.gw + 1.2)) continue;
      const d = Math.abs(gh(t + 0.25, v) - gh(t, v)); if (d > worst) { worst = d; at = [t, v]; }
      // Physik = sichtbares Dreiecksnetz (außer auf Holzdecks und an der Lücke, dort gilt die genaue Fläche)
      const q = K.at(t, v); if (!K.exactZone(t) && Math.abs(v) < K.limit(t) - 0.9) assert.ok(Math.abs(T.meshH(q.x, q.z) - T.groundH(q.x, q.z)) < 1e-4, `sichtbar ≠ befahrbar bei ${t}`);
    }
  }
  assert.ok(worst < 0.35, `größte Stufe ${worst.toFixed(2)} m bei t ${at?.[0]}`);
  // Brücke: Übergang Sand–Holz ohne Stufe, darunter wirklich eine Schlucht
  for (const B of K.bridges) {
    for (const t of [B.t0, B.t1]) assert.ok(Math.abs(gh(t + 0.5, 0) - gh(t - 0.5, 0)) < 0.2, `Brückenkante ${t}`);
    const m = (B.t0 + B.t1) / 2, q = K.at(m, 0); assert.ok(T.groundH(q.x, q.z) - T.groundVis(q.x, q.z) > 8, 'Schlucht unter der Brücke');
  }
  // Lücke zwischen den Plateaus ist wirklich tief
  const hm = (K.hole.t0 + K.hole.t1) / 2; assert.ok(K.hBase(hm) - gh(hm, 0) > 8);
  // seitlich geht es hoch (Canyon, Arena) oder tief runter (Grat, Schluchten)
  const side = (t, d = 6) => gh(t, K.limit(t) + d) - gh(t, 0);
  assert.ok(side(100) > 6, 'Canyonwand'); assert.ok(side(260, 12) < -15 && side(260) < -3, 'Abhang am Grat'); assert.ok(side(560) < -5 || side(560) > 5, 'Plateaurand'); assert.ok(side(740) > 2, 'Arenawand');
});

test('Begrenzung: hält auch in der Luft, ohne Abprallen und ohne durch Wände zu gehen', () => {
  for (const t of [60, 250, 330, 460, 560, 700, 850]) {
    for (const sd of [-1, 1]) {
      const P = createPlayer('board'), mem = {}, I = {}; P.placeAt(K.pose(t, sd * (K.limit(t) - 2)), 14);
      // seitlich mit 12 m/s nach außen, einmal am Boden und einmal 3 m in der Luft
      for (const airborne of [false, true]) {
        P.placeAt(K.pose(t, sd * (K.limit(t) - 2)), 14); const r = K.at(t, 1), c = K.at(t, 0), rx = r.x - c.x, rz = r.z - c.z;
        P.vx += rx * 12 * sd; P.vz += rz * 12 * sd;
        if (airborne) { P.y += 3; P.ground = false; P.vy = 3; }
        let maxOut = 0;
        for (let i = 0; i < 120; i++) {
          P.step(H, { steer: 0 }, W0); K.bound(P, H, mem); T.pisteInfo(P.x, -P.z, I);
          const L = K.limit(I.t); maxOut = Math.max(maxOut, Math.abs(I.du) - L);
          const vin = -(P.vx * rx + P.vz * rz) * sd; assert.ok(vin < 5, `Abprallen bei ${t}: ${vin.toFixed(1)} m/s nach innen`);
        }
        assert.ok(maxOut < 0.15, `bei t ${t} ${airborne ? 'in der Luft' : 'am Boden'} ${maxOut.toFixed(2)} m draußen`);
      }
    }
  }
});

test('Gabelung: links Rail und kleiner Sprung, rechts großer Kicker; beide Wege führen zurück', () => {
  const L = ride({ lane: -1, t0: 262, v0: 15, until: 430 }), R = ride({ lane: 1, t0: 262, v0: 15, until: 430 });
  assert.ok(L.tp >= 430 && R.tp >= 430); assert.equal(L.falls + R.falls, 0); assert.equal(L.crash + R.crash, 0);
  assert.ok(L.railsAt.some((t) => t > 320 && t < 350), `links kein Rail: ${L.railsAt}`);
  assert.ok(L.jumpsAt.some((t) => t > 355 && t < 385), `links kein Sprung: ${L.jumpsAt}`);
  assert.ok(R.jumpsAt.some((t) => t > 340 && t < 380) && R.maxAir > 1.3, `rechts kein großer Sprung: ${R.jumpsAt} ${R.maxAir}`);
  // die Insel teilt die Bahn sichtbar: in der Mitte deutlich höher als die Spuren
  assert.ok(gh(330, 0) - gh(330, -8.5) > 4 && gh(330, 0) - gh(330, 8.5) > 4, 'Felsinsel');
});

test('Ganze Läufe (beide Wege) aus dem Stand, nur mit Gefälle: ins Ziel in 55–80 s, nie langsamer als 8 m/s, alle Sprünge gestanden, Lücke geschafft', () => {
  for (const lane of [-1, 1]) {
    const r = ride({ lane });
    assert.ok(r.tp >= PARK_T.finish, `Weg ${lane}: Ziel nicht erreicht (t ${r.tp.toFixed(0)})`);
    assert.ok(r.time > 55 && r.time < 80, `Weg ${lane}: ${r.time.toFixed(1)} s`);
    assert.equal(r.crash, 0); assert.equal(r.falls, 0); assert.ok(r.minV > 8, `Weg ${lane}: zu langsam (${r.minV.toFixed(1)} m/s)`);
    assert.ok(r.air >= 8, `Sprünge ${r.air}`); assert.ok(r.rails >= 2, `Rails ${r.rails}`);
    assert.ok(r.jumpsAt.some((t) => t > K.hole.t1 && t < K.hole.t1 + 25), 'Lücke');
  }
});

test('Neustart: jeder Kontrollpunkt ist sicher, Absturz in die Lücke wird erkannt', () => {
  for (let i = 0; i < K.checks.length - 1; i++) {
    const [t, v] = K.checks[i], nx = Math.min(K.checks[i + 1][0] + 2, PARK_T.finish);
    const r = ride({ t0: t, v0: v, until: nx, maxT: 30 });
    assert.ok(r.tp >= nx && r.falls === 0 && r.crash === 0, `ab Kontrollpunkt ${t}: bis ${r.tp.toFixed(0)}, Stürze ${r.crash}, Abstürze ${r.falls}`);
  }
  const P = createPlayer('board'), m = (K.hole.t0 + K.hole.t1) / 2, q = K.pose(m); P.placeAt(q, 0); P.y = K.hBase(m) - 6;
  assert.ok(K.fallen(P, m)); assert.ok(K.checkBefore(m).t < K.hole.t0 - 10);
  P.placeAt(K.pose(300), 10); assert.ok(!K.fallen(P, 300));
});

test('Kamera: folgt der Strecke, bleibt in der Bahn und frei, springt nicht, dreht nicht mit dem Board', () => {
  const cam = createParkCam(K, T.groundH), cam2 = createParkCam(K, T.groundH);
  let last = null, worstJump = 0, worstLos = 0, outside = 0, n = 0, diff = 0;
  ride({
    lane: -1,
    cam: (P, tp) => {
      const C = cam.update(H, P);
      // gleiche Lage, Board beliebig verdreht: gleiche Kamera
      const yaw = P.yaw; P.yaw += 2.4; const C2 = cam2.update(H, P); P.yaw = yaw;
      diff = Math.max(diff, Math.hypot(C.pos.x - C2.pos.x, C.pos.y - C2.pos.y, C.pos.z - C2.pos.z));
      if (last) worstJump = Math.max(worstJump, Math.hypot(C.pos.x - last.x, C.pos.y - last.y, C.pos.z - last.z));
      last = { ...C.pos };
      const p = K.project(C.pos.x, -C.pos.z); if (Math.abs(p.v) > K.limit(p.t) - 0.5) outside++;
      // Sichtlinie Kamera → Fahrer (Brust) über dem Boden
      for (let i = 1; i < 10; i++) {
        const f = i / 10, x = C.pos.x + (P.x - C.pos.x) * f, z = C.pos.z + (P.z - C.pos.z) * f, y = C.pos.y + (P.y + 1 - C.pos.y) * f;
        worstLos = Math.max(worstLos, T.groundH(x, z) - y);
      }
      assert.ok(C.pos.y > T.groundH(C.pos.x, C.pos.z) + 1, `Kamera im Boden bei t ${tp}`);
      n++;
    },
  });
  assert.ok(n > 5000);
  assert.ok(worstJump < 0.5, `Kamera springt ${worstJump.toFixed(2)} m in einem Schritt`);
  assert.ok(outside / n < 0.01, `Kamera außerhalb der Bahn: ${outside} von ${n}`);
  assert.ok(worstLos < 0.4, `Sicht zum Fahrer verdeckt (${worstLos.toFixed(2)} m)`);
  assert.ok(diff < 1e-9, 'Kamera hängt von der Board-Drehung ab');
});

test('Kamera: Fahrer immer nah der Bildmitte, quer und hochkant; Lenkung dreht um, wenn er auf die Kamera zufährt', () => {
  for (const aspect of [1.6, 0.6]) {
    const cam = createParkCam(K, T.groundH); let worst = 0;
    ride({ lane: aspect > 1 ? 1 : -1, cam: (P) => {
      const C = cam.update(H, P, aspect);
      const lx = C.look.x - C.pos.x, ly = C.look.y - C.pos.y, lz = C.look.z - C.pos.z, rx = P.x - C.pos.x, ry = P.y + 0.9 - C.pos.y, rz = P.z - C.pos.z;
      worst = Math.max(worst, Math.acos((lx * rx + ly * ry + lz * rz) / Math.hypot(lx, ly, lz) / Math.hypot(rx, ry, rz)) * 180 / Math.PI);
    } });
    // halber Blickwinkel waagerecht ist hochkant gut 22°, quer über 40°
    assert.ok(worst < 18, `Fahrer ${worst.toFixed(1)}° neben der Bildmitte (Seitenverhältnis ${aspect})`);
  }
  const cam = createParkCam(K, T.groundH), P = createPlayer('board'); P.placeAt(K.pose(100), 10); cam.update(H, P);
  assert.equal(cam.state.reversed, false);
  const yaw = K.pose(100).yaw + Math.PI; P.vx = -Math.sin(yaw) * 6; P.vz = -Math.cos(yaw) * 6;
  cam.update(H, P); assert.equal(cam.state.reversed, true, 'rückwärts zur Kamera: Lenkung gespiegelt');
});
