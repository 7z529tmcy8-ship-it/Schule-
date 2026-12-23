// Physik ohne Grafik prüfen: losfahren, Kicker springen, Salto landen, Baum = Sturz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../src/player.js';
import * as T from '../src/terrain.js';

const noWorld = { colliders: () => [] };
const run = (P, sec, inp = {}) => { const I = { steer: 0, flip: 0, tuck: false, brake: false, jump: false, ...inp }; const log = []; for (let i = 0; i < sec * 120; i++) { P.step(1 / 120, I, noWorld); log.push(...P.events.splice(0)); } return log; };

test('fährt vom Start los und wird schnell', () => {
  const P = createPlayer('ski'); run(P, 10, { tuck: true });
  assert.ok(-P.z > 120, `nur ${-P.z} m`); assert.ok(P.speed > 15, `nur ${P.speed} m/s`);
});
test('Höhe ist stetig und fällt bergab', () => {
  for (let s = 0; s < 6000; s += 97) { const x = T.center(s); assert.ok(T.groundH(x, -s - 50) < T.groundH(x, -s) + 2, `s ${s}`); assert.ok(Number.isFinite(T.heightAt(x, -s))); }
});
test('Kicker wirft in die Luft, gerade Landung klappt', () => {
  let k = null; for (let i = 1; i < 60 && !k; i++) k = T.kickerSlot(i);
  const P = createPlayer('ski'); P.x = k.x; P.z = -(k.s - k.L - 10); P.y = T.heightAt(P.x, P.z); P.vx = 0; P.vz = -18; P.yaw = 0;
  const log = run(P, 6);
  const land = log.find((e) => e.t === 'land'); assert.ok(land, 'keine Landung'); assert.ok(land.air > 0.4, `Luft ${land?.air}`);
  assert.ok(!log.some((e) => e.t === 'crash'), JSON.stringify(log.find((e) => e.t === 'crash')));
});
test('Sprung + 360 in der Luft wird als Trick gelandet', () => {
  let k = null; for (let i = 17; i < 80 && !(k && k.big); i++) k = T.kickerSlot(i);
  const P = createPlayer('board'); P.x = k.x; P.z = -(k.s - k.L - 10); P.y = T.heightAt(P.x, P.z); P.vx = 0; P.vz = -21; P.yaw = 0;
  const I = { steer: 0, flip: 0, tuck: false, brake: false, jump: false }; const log = [];
  for (let i = 0; i < 6 * 120; i++) { if (!P.ground && Math.abs(P.spin) < Math.PI * 2 - 0.15) I.steer = 1; else I.steer = 0; P.step(1 / 120, I, noWorld); log.push(...P.events.splice(0)); if (log.some((e) => e.t === 'land' || e.t === 'crash')) break; }
  const e = log.find((x) => x.t === 'land' || x.t === 'crash'); console.log(JSON.stringify(e));
  assert.equal(e.t, 'land'); assert.ok(e.spins >= 360, `spins ${e.spins}`);
});
test('Baum bei Tempo = Sturz', () => {
  const P = createPlayer('ski'); run(P, 4, { tuck: true });
  const tree = { x: P.x - Math.sin(P.yaw) * 3, z: P.z - Math.cos(P.yaw) * 3, r: 0.8, top: P.y + 10, kind: 'tree' };
  const log = []; for (let i = 0; i < 120; i++) { P.step(1 / 120, { steer: 0, flip: 0 }, { colliders: () => [tree] }); log.push(...P.events.splice(0)); }
  assert.ok(log.some((e) => e.t === 'crash'));
});
