// Landebewertung: Jede Sturzmeldung muss zur tatsächlich gemessenen Ursache passen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crashCause, LANDING } from '../src/landing.js';
const { createPlayer } = await import('../src/player.js');
const T = await import('../src/terrain.js');

const D = Math.PI / 180;
const base = { flip: 0, spin: 0, dYaw: 0, slopePitch: -0.2, rot: 0, vn: 8, slow: false };
const cause = (m) => crashCause({ ...base, ...m });

test('Salto nicht zu Ende = Unterdreht, zu weit = Überdreht (beide Richtungen)', () => {
  assert.equal(cause({ flip: 260 * D }), 'unterdreht');      // Backflip bei 260° statt 360°
  assert.equal(cause({ flip: -265 * D }), 'unterdreht');     // Frontflip
  assert.equal(cause({ flip: 445 * D }), 'ueberdreht');
  assert.equal(cause({ flip: -440 * D }), 'ueberdreht');
  assert.equal(cause({ flip: (720 - 90) * D }), 'unterdreht'); // Doppelsalto fast fertig
});
test('Drehung (Spin) nicht zu Ende oder zu weit', () => {
  assert.equal(cause({ spin: 110 * D, dYaw: 110 * D }), 'unterdreht');   // 180er nur bis 110° gedreht
  assert.equal(cause({ spin: 250 * D, dYaw: 250 * D }), 'ueberdreht');   // 180er bis 250° gedreht
  assert.equal(cause({ spin: -250 * D, dYaw: -250 * D }), 'ueberdreht');
  assert.equal(cause({ spin: -110 * D, dYaw: -110 * D }), 'unterdreht');
});
test('Ohne Drehversuch quer aufgesetzt = Verkanten', () => {
  assert.equal(cause({ dYaw: 80 * D }), 'verkanten');
  assert.equal(cause({ dYaw: -75 * D, spin: 10 * D }), 'verkanten');
});
test('Spitze oder Heck zuerst, abhängig von Boardwinkel und Hang', () => {
  assert.equal(cause({ flip: -80 * D }), 'spitze');
  assert.equal(cause({ flip: 85 * D }), 'heck');
  // flach gehaltenes Board auf steilem Gefälle: das Heck setzt zuerst auf
  assert.equal(cause({ flip: 50 * D, slopePitch: -0.6 }), 'heck');
});
test('Kopfüber = Harte Bruchlandung, egal wie hart', () => {
  assert.equal(cause({ flip: 180 * D }), 'koerper');
  assert.equal(cause({ flip: -170 * D }), 'koerper');
  assert.equal(cause({ flip: 200 * D, vn: 25 }), 'koerper');
});
test('Ausschlaggebend ist der größere Fehler', () => {
  // Salto fast sauber, Board aber deutlich quer -> Verkanten, nicht Überdreht
  assert.equal(cause({ flip: 375 * D, dYaw: 85 * D }), 'verkanten');
  // Board gerade, Salto weit daneben -> Salto-Fehler
  assert.equal(cause({ flip: 280 * D, dYaw: 10 * D }), 'unterdreht');
});
test('Jede Ursache hat einen kurzen deutschen Text ohne Emojis', () => {
  for (const [k, v] of Object.entries(LANDING)) {
    assert.ok(v.title && v.title.length <= 20, k);
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(v.title + (v.detail ?? '')), k);
  }
});

// Echte Landung in der Physik: Fahrer kurz über dem Hang mit schiefer Stellung absetzen
function dropWith(set) {
  const P = createPlayer('board'), s = 300, p = T.pathById('duene');
  P.placeAt({ x: T.pathX(p, s), z: -s, yaw: 0 }, 14);
  P.ground = false; P.air = 0.8; P.y += 1.2; P.vy = -4; P.trickIn = 1; P.sinceIn = 0; Object.assign(P, set);
  const ev = [];
  for (let k = 0; k < 240 && !ev.some((e) => e.t === 'crash' || e.t === 'land'); k++) {
    P.step(1 / 120, { steer: 0, carve: 0, spinImp: k % 2 ? 0.003 : -0.003, flipImp: 0, hold: false }, { colliders: () => [] });
    ev.push(...P.events.splice(0));
  }
  return ev.find((e) => e.t === 'crash' || e.t === 'land');
}
test('Physik meldet die passende Ursache (Spitze, Heck, Bruchlandung, unterdrehter Salto)', () => {
  assert.equal(dropWith({ flip: -1.5 }).cause, 'spitze');
  assert.equal(dropWith({ flip: 1.5 }).cause, 'heck');
  assert.equal(dropWith({ flip: Math.PI }).cause, 'koerper');
  assert.equal(dropWith({ flip: 4.4 }).cause, 'unterdreht');
  const ok = dropWith({ flip: 0.05 });
  assert.equal(ok.t, 'land'); assert.ok(['perfekt', 'sauber'].includes(ok.grade), ok.grade);
});
test('Kollision mit Hindernis wird als Kollision gemeldet', () => {
  const P = createPlayer('board'), p = T.pathById('duene'), s = 300; P.placeAt({ x: T.pathX(p, s), z: -s, yaw: 0 }, 14); P.invul = 0;
  const W = [{ x: P.x, z: P.z - 1.5, r: 1, top: P.y + 5, kind: 'house', msg: 'Hauswand!' }], wall = { colliders: () => W };
  let e; for (let k = 0; k < 60 && !e; k++) { P.step(1 / 120, { steer: 0, carve: 0 }, wall); e = P.events.find((x) => x.t === 'crash'); }
  assert.equal(e.cause, 'kollision'); assert.equal(e.why, 'Kollision'); assert.equal(e.detail, 'Hauswand');
});

test('Fair: gerade aus großer Höhe gelandet ist kein Sturz, nur eine harte Landung', () => {
  for (const vy of [-18, -26]) {
    const e = dropWith({ flip: 0.05, vy, trickIn: 0 });
    assert.equal(e.t, 'land', `vy=${vy}: ${e.cause}`); if (vy < -20) assert.ok(e.heavy, `vy=${vy}: nicht als hart erkannt`);
  }
  // aus extremer Höhe (Aufprall über der Grenze) hält es auch gerade gelandet niemand mehr
  const ex = dropWith({ flip: 0.05, vy: -40, trickIn: 0 });
  assert.equal(ex.t, 'crash'); assert.equal(ex.cause, 'aufprall');
  // schief aus derselben Höhe bleibt ein Sturz
  assert.equal(dropWith({ flip: -1.5, vy: -26 }).t, 'crash');
});
test('Fair im Gelände: der große Drop am Sichelkamm ohne Lenken, aus jedem Tempo', () => {
  const p = T.pathById('sichel');
  for (const v of [14, 22, 30]) {
    const P = createPlayer('board'); P.placeAt({ x: T.pathX(p, 860), z: -860, yaw: Math.atan2(-(T.pathX(p, 868) - T.pathX(p, 860)), 8) }, v);
    let bad = null; for (let k = 0; k < 6 * 120 && !bad; k++) { P.step(1 / 120, { steer: 0, carve: 0, spinImp: 0, flipImp: 0 }, { colliders: () => [] }); bad = P.events.splice(0).find((e) => e.t === 'crash'); }
    assert.ok(!bad, `v=${v}: ${bad?.why}`);
  }
});
