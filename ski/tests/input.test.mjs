// Zwei-Finger-Steuerung ohne Browser: echte Zeitabstände wie auf dem Gerät (alle 8 ms ein Ereignis).
import test from 'node:test';
import assert from 'node:assert/strict';

let now = 0; globalThis.performance = { now: () => now };
globalThis.addEventListener = () => {}; globalThis.document = { addEventListener: () => {} };
const { createInput } = await import('../src/input.js');
function mk() {
  const h = {}; const el = { clientWidth: 1180, clientHeight: 820, addEventListener: (t, f) => { h[t] = f; } };
  const I = createInput(el); I.mode = 'board';
  const fire = (t, id, x, y) => h[t]({ pointerId: id, clientX: x, clientY: y });
  return { I, fire };
}
const F = [590, 330], B = [590, 520];
function setup() { const k = mk(); now = 1000; k.fire('pointerdown', 1, ...F); k.fire('pointerdown', 2, ...B); k.I.update(false, 1 / 60); return k; }
function glide(k, dF, dB, n, air) { for (let i = 1; i <= n; i++) { now += 8; k.fire('pointermove', 1, F[0] + dF[0] * i / n, F[1] + dF[1] * i / n); k.fire('pointermove', 2, B[0] + dB[0] * i / n, B[1] + dB[1] * i / n); if (i % 2 === 0) k.I.update(air, 1 / 60); } }

test('Beide seitlich = carven, gegeneinander = querstellen', () => {
  let k = setup(); glide(k, [-100, 0], [-100, 0], 10, false); assert.ok(k.I.carve < -0.9); assert.ok(Math.abs(k.I.skid) < 0.1);
  k = setup(); glide(k, [80, 0], [-80, 0], 10, false); assert.ok(k.I.skid > 0.7); assert.ok(Math.abs(k.I.carve) < 0.1);
});
test('Kurz hoch schnippen = Ollie, langsames Schieben nicht', () => {
  let k = setup(); glide(k, [0, -80], [0, -80], 8, false); assert.ok(k.I.jump >= 0.6, `jump ${k.I.jump}`);
  k = setup(); for (let i = 1; i <= 40; i++) { now += 30; k.fire('pointermove', 1, F[0], F[1] - i * 2); k.fire('pointermove', 2, B[0], B[1] - i * 2); } assert.ok(!k.I.jump);
});
test('Luft: nach hinten wischen = Backflip-Impuls, gegeneinander = Spin-Impuls, Mitte = neutral', () => {
  let k = setup(); let sf = 0, ss = 0;
  for (let i = 1; i <= 10; i++) { now += 8; k.fire('pointermove', 1, F[0], F[1] + i * 9); k.fire('pointermove', 2, B[0], B[1] + i * 9); k.I.update(true, 1 / 60); sf += k.I.flipImp; }
  assert.ok(sf > 0.8, `flip ${sf}`); assert.equal(k.I.neutral, false);
  k = setup();
  for (let i = 1; i <= 10; i++) { now += 8; k.fire('pointermove', 1, F[0] + i * 8, F[1]); k.fire('pointermove', 2, B[0] - i * 8, B[1]); k.I.update(true, 1 / 60); ss += k.I.spinImp; }
  assert.ok(ss > 0.7, `spin ${ss}`);
  for (let i = 1; i <= 10; i++) { now += 8; k.fire('pointermove', 1, F[0] + 80 - i * 8, F[1]); k.fire('pointermove', 2, B[0] - 80 + i * 8, B[1]); k.I.update(true, 1 / 60); }
  assert.equal(k.I.neutral, true);
});
test('Oberer Finger ist immer der vordere Fuß', () => {
  const k = mk(); now = 1000; k.fire('pointerdown', 2, ...B); k.fire('pointerdown', 1, ...F); k.I.update(false);
  for (let i = 1; i <= 10; i++) { now += 8; k.fire('pointermove', 1, F[0] + i * 8, F[1]); k.I.update(false); }
  assert.ok(k.I.skid > 0.3);   // nur der obere (vordere) Fuß nach rechts
});
