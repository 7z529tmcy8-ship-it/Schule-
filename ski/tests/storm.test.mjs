import test from 'node:test';
import assert from 'node:assert/strict';
import { STORM, AVISPA, TYPES, AIM, pickType, comboMult, killScore, stormRank, loadStorm, saveStorm, angTo, pickTarget } from '../src/storm.js';
import { makeBullet, stepBullet, zeroAngle } from '../src/hunt.js';
import * as T from '../src/terrain.js';

test('Geistersturm: drei gleichzeitig, 90 Sekunden, Avispa mit 32 Schuss', () => {
  assert.equal(STORM.max, 3); assert.equal(STORM.time, 90);
  assert.equal(AVISPA.mag, 32); assert.ok(AVISPA.rate >= 12);
});
test('Sorten: schnell hat weniger, groß viel mehr Leben', () => {
  assert.ok(TYPES.schnell.hp < TYPES.normal.hp && TYPES.gross.hp >= 10);
  assert.ok(TYPES.gross.pts > TYPES.normal.pts);
});
test('Großer Silbón erst später und nie zwei gleichzeitig', () => {
  assert.equal(pickType(5, 4, false, () => 0.9), 'normal');
  assert.equal(pickType(50, 4, false), 'gross');
  assert.notEqual(pickType(50, 4, true, () => 0.9), 'gross');
});
test('Cheat gibt halbe Punkte, Combo erhöht', () => {
  assert.equal(killScore('normal', { aim: 'voll' }) * 2, killScore('normal', { aim: 'aus' }));
  assert.ok(comboMult(6) > comboMult(1)); assert.ok(comboMult(999) <= 3);
  assert.ok(AIM.aus.mult > AIM.leicht.mult && AIM.leicht.mult > AIM.voll.mult);
  assert.equal(stormRank(0), 'Sie lachen noch'); assert.equal(stormRank(10000), 'Geistersturm');
});
test('Speichern und Laden, kaputter Speicher fällt auf Standard zurück', () => {
  const m = new Map(), st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  saveStorm({ aim: 'voll', best: { voll: 500 }, kills: 3 }, st);
  assert.equal(loadStorm(st).aim, 'voll'); assert.equal(loadStorm(st).best.voll, 500);
  m.set('silbon-storm', '{kaputt'); assert.equal(loadStorm(st).aim, 'leicht');
});
test('Zielwahl: nimmt das Ziel nahe am Fadenkreuz, ignoriert außerhalb des Kegels', () => {
  const o = { x: 0, y: 0, z: 0 };
  const a = { aim: { x: 0, y: 0, z: -50 } }, b = { aim: { x: 30, y: 0, z: -50 } };
  assert.equal(pickTarget(o, 0, 0, [a, b], 0.2), a);
  assert.equal(pickTarget(o, 0, 0, [b], 0.2), null);
  assert.ok(Math.abs(angTo(o, 0, 0, a.aim).ey) < 1e-9);
});
test('Standplatz: Strecke von der Düne aus frei sichtbar', () => {
  const path = T.pathById(STORM.path), px = T.pathX(path, STORM.spot.s) + STORM.spot.u, pz = -STORM.spot.s, ey = T.heightAt(px, pz) + STORM.spot.eye;
  let vis = 0, n = 0;
  for (let s = STORM.s0; s <= STORM.s1; s += 10) {
    n++; const x = T.pathX(path, s), z = -s, y = T.heightAt(x, z) + 1; let ok = true;
    for (let k = 1; k < 40; k++) { const f = k / 40; if (T.heightAt(px + (x - px) * f, pz + (z - pz) * f) > ey + (y - ey) * f + 0.05) { ok = false; break; } }
    if (ok) vis++;
  }
  assert.ok(vis / n > 0.8, `nur ${vis}/${n} sichtbar`);
});
test('Avispa-Kugel kommt auf 80 m fast gerade an', () => {
  const W = AVISPA, b = makeBullet({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, W, zeroAngle(W));
  while (b.z > -80 && b.t < 2) stepBullet(b, W, { x: 0, z: 0 }, 1 / 240);
  assert.ok(Math.abs(b.y) < 0.25, `Abweichung ${b.y}`);
});
