// Snowboard-Steuerung ohne Browser, mit gerätenahen Zeitabständen (alle 8 ms ein Ereignis).
import test from 'node:test';
import assert from 'node:assert/strict';

let now = 0; globalThis.performance = { now: () => now };
globalThis.addEventListener = () => {}; globalThis.document = { addEventListener: () => {} };
const { createInput } = await import('../src/input.js');
function mk() {
  const h = {}; const el = { clientWidth: 1180, clientHeight: 820, addEventListener: (t, f) => { h[t] = f; } };
  const I = createInput(el); I.mode = 'board';
  return { I, fire: (t, id, x, y) => h[t]({ pointerId: id, clientX: x, clientY: y }) };
}
const X = 590, Y = 500;
function down() { const k = mk(); now = 1000; k.fire('pointerdown', 1, X, Y); k.I.update(false, 1 / 60); return k; }
function drag(k, dx, dy, ms, air = false, id = 1, x0 = X, y0 = Y) { const n = Math.max(1, Math.round(ms / 8)); for (let i = 1; i <= n; i++) { now += 8; k.fire('pointermove', id, x0 + dx * i / n, y0 + dy * i / n); if (i % 2 === 0) k.I.update(air, 1 / 60); } k.I.update(air, 1 / 60); }

test('Links ziehen = links carven, rechts = rechts, weich ansteigend', () => {
  let k = down(); drag(k, -60, 0, 200); const small = k.I.carve; drag(k, -200, 0, 200, false, 1, X - 60, Y);
  assert.ok(small < 0 && small > -0.5, `klein ${small}`); assert.ok(k.I.carve < -0.9, `voll ${k.I.carve}`);
  k = down(); drag(k, 200, 0, 300); assert.ok(k.I.carve > 0.9);
  k = down(); drag(k, 4, 0, 100); assert.equal(k.I.carve, 0, 'tote Zone');
});
test('Kurz schnell nach unten wischen = Ollie, langsam nach unten nicht, nach oben nicht', () => {
  let k = down(); drag(k, 0, 90, 64); assert.ok(k.I.jump >= 0.7, `jump ${k.I.jump}`);
  k = down(); drag(k, 0, 90, 900); assert.ok(!k.I.jump);
  k = down(); drag(k, 0, -90, 64); assert.ok(!k.I.jump);
});
test('Luft: seitlich wischen = Spin in diese Richtung, hoch = Frontflip, runter = Backflip', () => {
  let k = down(); k.I.update(true); let s = 0; for (let i = 1; i <= 10; i++) { now += 8; k.fire('pointermove', 1, X + i * 10, Y); k.I.update(true, 1 / 60); s += k.I.spinImp; } assert.ok(s > 0.3, `spin ${s}`);
  k = down(); k.I.update(true); let f = 0; for (let i = 1; i <= 10; i++) { now += 8; k.fire('pointermove', 1, X, Y - i * 10); k.I.update(true, 1 / 60); f += k.I.flipImp; } assert.ok(f < -0.3, `frontflip ${f}`);
  k = down(); k.I.update(true); f = 0; for (let i = 1; i <= 10; i++) { now += 8; k.fire('pointermove', 1, X, Y + i * 10); k.I.update(true, 1 / 60); f += k.I.flipImp; } assert.ok(f > 0.3, `backflip ${f}`);
});
test('Finger still halten = Drehung bremsen, kein Finger = kein Bremsen', () => {
  const k = down(); for (let i = 0; i < 12; i++) { now += 16; k.I.update(true, 1 / 60); } assert.equal(k.I.hold, true);
  k.fire('pointerup', 1, X, Y); k.I.update(true, 1 / 60); assert.equal(k.I.hold, false); assert.equal(k.I.carve, 0);
});
test('Zweiter Finger stört die Lenkung nicht', () => {
  const k = down(); drag(k, -150, 0, 200); const c = k.I.carve; k.fire('pointerdown', 2, 900, 300); drag(k, 200, 0, 150, false, 2, 900, 300); assert.ok(Math.abs(k.I.carve - c) < 0.05);
});
