import test from 'node:test';
import assert from 'node:assert/strict';
import { createArmSim, ARM } from '../src/arm-sim.js';

const sh = [0, 1.4, 0];
test('erster Schritt springt direkt ans Ziel, danach kommt die Hand zur Ruhe', () => {
  const A = createArmSim(); A.step(1 / 60, sh, [0.2, 0.9, 0]);
  assert.deepEqual([...A.pos], [0.2, 0.9, 0]);
  for (let i = 0; i < 120; i++) A.step(1 / 60, sh, [0.2, 0.9, 0]);
  assert.ok(Math.hypot(A.pos[0] - 0.2, A.pos[1] - 0.9) < 1e-3);
});
test('Trägheit: Absprung (Körper beschleunigt nach oben) lässt die Hand nachhängen, dann schwingt sie aus', () => {
  const A = createArmSim(); let y = 1.4, vy = 0, lag = 0;
  A.step(1 / 60, [0, y, 0], [0.2, y - 0.5, 0]);
  for (let i = 0; i < 90; i++) { if (i < 12) vy += 0.5; vy -= i >= 12 ? 0.163 : 0; y += vy / 60; const p = A.step(1 / 60, [0, y, 0], [0.2, y - 0.5, 0]); if (i < 14) lag = Math.max(lag, y - 0.5 - p[1]); }
  assert.ok(lag > 0.02, `Nachhängen ${lag}`);
  for (let i = 0; i < 200; i++) A.step(1 / 60, [0, y, 0], [0.2, y - 0.5, 0]);
  assert.ok(Math.abs(A.pos[1] - (y - 0.5)) < 1e-3);
});
test('Hand bleibt immer in Armreichweite', () => {
  const A = createArmSim(); A.step(1 / 60, sh, [0.2, 0.9, 0]); A.kick(0, -40, 0);
  for (let i = 0; i < 30; i++) { const p = A.step(1 / 60, sh, [0.2, 0.9, 0]); assert.ok(Math.hypot(p[0] - sh[0], p[1] - sh[1], p[2] - sh[2]) <= ARM.reach + 1e-9); }
});
test('Teleport (Neustart) setzt die Hand sofort um statt quer durchs Bild zu fliegen', () => {
  const A = createArmSim(); A.step(1 / 60, sh, [0, 1, 0]);
  A.step(1 / 60, [50, 1.4, 0], [50, 1, 0]); assert.equal(A.pos[0], 50);
});
test('großer Zeitschritt bleibt stabil', () => {
  const A = createArmSim(); A.step(0.05, sh, [0.2, 0.9, 0]); A.kick(3, 3, 3);
  for (let i = 0; i < 100; i++) A.step(0.05, sh, [0.2, 0.9, 0]);
  assert.ok(A.pos.every(Number.isFinite) && Math.hypot(A.pos[0] - 0.2, A.pos[1] - 0.9, A.pos[2]) < 0.01);
});
test('gleichmäßige Fahrt mit 20 m/s: Hand hängt nicht hinterher', () => {
  const A = createArmSim(); let x = 0;
  for (let i = 0; i < 240; i++) { x += 20 / 60; A.step(1 / 60, [x, 1.4, 0], [x + 0.2, 0.9, 0]); }
  assert.ok(Math.abs(A.pos[0] - (x + 0.2)) < 0.01, `Versatz ${A.pos[0] - x - 0.2}`);
});
test('Vollbremsung: Hand schwingt nach vorn und kommt zurück', () => {
  const A = createArmSim(); let x = 0, mx = 0;
  for (let i = 0; i < 120; i++) { x += 20 / 60; A.step(1 / 60, [x, 1.4, 0], [x + 0.2, 0.9, 0]); }
  for (let i = 0; i < 120; i++) { const p = A.step(1 / 60, [x, 1.4, 0], [x + 0.2, 0.9, 0]); mx = Math.max(mx, p[0] - x - 0.2); }
  assert.ok(mx > 0.05, `Ausschlag ${mx}`); assert.ok(Math.abs(A.pos[0] - x - 0.2) < 0.01);
});
