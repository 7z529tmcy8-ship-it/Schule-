// Motorrad: Gas und Bremse, Wheelie, Freihand-Pose, keine Rails, Freestyle-Park und Rennen fahrbar; Sandboard unverändert
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/terrain-sahara.js';
import { createPlayer, GEAR } from '../src/player.js';
import { PARK_T } from '../src/fs-park.js';
import { createRace, RACE } from '../src/race.js';
import { createSession, posePoints, wheeliePoints, trickOf } from '../src/freestyle.js';

const K = T.PARK, H = 1 / 120, W0 = { colliders: () => [] };

test('Motorrad: eigenes Fahrzeug, Sandboard-Werte unverändert', () => {
  assert.equal(GEAR.moto.name, 'Motorrad'); assert.ok(GEAR.moto.motor); assert.ok(GEAR.moto.noRail);
  assert.deepEqual(GEAR.board, { name: 'Sandboard', grip: 5.8, turn: 1.75, drag: 0.0046, tuckDrag: 0.0025, ollie: 6.6, spin: 7.8, flip: 6.2, eye: 1.55 });
});

test('Motorrad: Gas beschleunigt aus dem Stand, Bremse hält an, ohne Gas rollt es nur', () => {
  const P = createPlayer('moto'), inp = { steer: 0, gas: true };
  P.placeAt(K.pose(40), 0); for (let i = 0; i < 240; i++) P.step(H, inp, W0);
  const v2 = P.speed; assert.ok(v2 > 8, `nach 2 s Gas nur ${v2.toFixed(1)} m/s`);
  inp.gas = false; inp.brakeM = true; let n = 0; while (P.speed > 1 && n < 600) { P.step(H, inp, W0); n++; }
  assert.ok(n / 120 < 2.5, `Bremsen dauert ${(n / 120).toFixed(1)} s`);
  // gleiche Stelle ohne Gas: deutlich langsamer (Tempo nur vom Gefälle)
  const Q = createPlayer('moto'); Q.placeAt(K.pose(40), 0); for (let i = 0; i < 240; i++) Q.step(H, { steer: 0 }, W0);
  assert.ok(Q.speed < v2 - 2, `ohne Gas ${Q.speed.toFixed(1)}, mit Gas ${v2.toFixed(1)}`);
});

test('Motorrad: Wheelie mit Gas und Trick-Taste gibt ein Ereignis mit Dauer; Pose bei der Landung = Sturz, losgelassen = Trick', () => {
  const P = createPlayer('moto'), inp = { steer: 0, gas: true, trick: true }; P.placeAt(K.pose(40), 8);
  const ev = []; for (let i = 0; i < 300; i++) { inp.trick = i < 180; P.step(H, inp, W0); ev.push(...P.events.splice(0)); }
  const w = ev.find((e) => e.t === 'wheelie'); assert.ok(w && w.time > 0.8, 'kein Wheelie');
  // Sprung am Kicker bei 240 (rechts der Mitte) mit Pose, rechtzeitig losgelassen
  const jump = (release) => {
    const Q = createPlayer('moto'), q = { steer: 0, gas: true }; Q.placeAt(K.pose(222), 16); const out = [];
    for (let i = 0; i < 600; i++) { q.trick = !Q.ground && Q.air > 0.1 && Q.air < release; Q.step(H, q, W0); out.push(...Q.events.splice(0)); if (out.some((e) => e.t === 'land' || e.t === 'crash')) break; }
    return out;
  };
  const ok = jump(0.75).find((e) => e.t === 'land'); assert.ok(ok, 'keine Landung'); assert.ok(ok.pose, 'keine Pose'); assert.notEqual(ok.grade, 'sturz');
  const bad = jump(99); assert.ok(bad.some((e) => e.t === 'crash'), 'mit Pose gelandet, aber kein Sturz');
});

test('Motorrad: keine Rails, Wertung kennt Wheelie und Posen', () => {
  assert.equal(wheeliePoints(0.3), 0); assert.ok(wheeliePoints(2) > wheeliePoints(1));
  assert.ok(posePoints('Superman', 0.6) > posePoints('No-Hander', 0.3));
  assert.equal(trickOf({ spins: 0, flips: 1, dir: 1, pose: 'Superman' }).name, 'Superman Backflip');
  const S = createSession(); const r = S.wheelie(2); assert.ok(r && r.pts > 0 && r.name === 'Wheelie');
});

test('Motorrad: ganze Red-Dunes-Fahrt mit Gas, ohne Sturz und ohne Absturz, unter 90 s', () => {
  for (const lane of [-1, 1]) {
    const P = createPlayer('moto'), inp = { steer: 0, gas: true }, I = {}, mem = {}; P.placeAt(K.pose(PARK_T.start), 0);
    let tp = PARK_T.start, time = 0, crash = 0, falls = 0, rails = 0;
    const target = (q) => (q > 296 && q < 378 ? lane * 8.5 : q > 442 && q < 462 ? -2.8 : q > 470 && q < 498 ? 2.5 : 0);
    while (tp < PARK_T.finish && time < 95) {
      T.pisteInfo(P.x, -P.z, I); if (I.p?.park && Math.abs(I.t - tp) < 30) tp = Math.max(tp, I.t);
      const look = 6 + P.speed * 0.35, q = K.at(tp + look, target(tp + look)), want = Math.atan2(-(q.x - P.x), -(q.z - P.z));
      const dw = Math.atan2(Math.sin(P.yaw - want), Math.cos(P.yaw - want)); inp.steer = P.ground ? Math.max(-1, Math.min(1, dw * 2.2)) : 0;
      P.step(H, inp, W0); K.drag(P, H); K.bound(P, H, mem); time += H;
      for (const e of P.events.splice(0)) { if (e.t === 'crash') crash++; if (e.t === 'railOn') rails++; if (e.t === 'respawn') P.respawn(); }
      if (P.crash <= 0 && K.fallen(P, tp)) { falls++; const c = K.checkBefore(tp); tp = c.t; P.placeAt(K.pose(c.t), c.v); }
    }
    assert.ok(tp >= PARK_T.finish, `Weg ${lane}: nur bis ${tp.toFixed(0)}`); assert.ok(time < 90, `${time.toFixed(1)} s`);
    assert.equal(crash, 0); assert.equal(falls, 0); assert.equal(rails, 0);
  }
});

test('Motorrad-Rennen: Bots fahren Motorrad und kommen ins Ziel', () => {
  const race = createRace({ level: 'mittel', gear: 'moto' }); race.started = true;
  for (let i = 0; i < 300 * 120 && !race.bots.every((b) => b.done); i++) race.step(H);
  assert.ok(race.bots.every((b) => b.P.gear.motor));
  assert.ok(race.bots.every((b) => b.done), `nicht im Ziel: ${race.bots.filter((b) => !b.done).map((b) => `${b.name} ${(-b.P.z).toFixed(0)}/${RACE.finish}`).join(', ')}`);
});
