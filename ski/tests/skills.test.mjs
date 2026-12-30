// Grabs, Retten in letzter Sekunde, Aufprall und Sturzbilder (nur Board; das Motorrad bleibt unverändert)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../src/player.js';
import * as T from '../src/terrain.js';
import { trickOf, jumpBase, grabPoints, createSession } from '../src/freestyle.js';
import { crashMotion, crashSeverity, LANDING, IMPACT } from '../src/landing.js';

const W = { colliders: () => [] };
const inp = (o = {}) => ({ steer: 0, carve: 0, spinImp: 0, flipImp: 0, hold: false, tap: 0, grab: '', ...o });
function airborne(gear = 'board', set = {}) {
  const P = createPlayer(gear), s = 300, p = T.pathById('duene');
  P.placeAt({ x: T.pathX(p, s), z: -s, yaw: 0 }, 14);
  P.ground = false; P.air = 0.2; P.y += 6; P.vy = 2; P.trickIn = 0; P.sinceIn = 9; Object.assign(P, set);
  return P;
}
function fly(P, f, max = 600) {
  const ev = [];
  for (let k = 0; k < max; k++) { P.step(1 / 120, f(k), W); ev.push(...P.events.splice(0)); if (ev.some((e) => e.t === 'land' || e.t === 'crash')) break; }
  return ev;
}

test('Grab-Punkte: erst ab 0,25 s, länger gehalten mehr, Nose/Tail schwerer als Indy', () => {
  assert.equal(grabPoints('Indy', 0.1), 0);
  assert.ok(grabPoints('Indy', 1) > grabPoints('Indy', 0.4));
  assert.ok(grabPoints('Nose', 0.8) > grabPoints('Indy', 0.8));
  assert.equal(grabPoints('Tail', 9), grabPoints('Tail', 2));   // gedeckelt
});
test('Grab im Trick-Namen und in der Wertung; Grab + Drehung + Salto gibt extra Bonus', () => {
  const t = trickOf({ spins: 360, flips: 1, dir: 1, grab: 'Indy', grabT: 0.8 });
  assert.equal(t.name, 'Indy 360 Backflip');
  const plain = jumpBase(trickOf({ spins: 360, flips: 1, dir: 1 }), {}), withG = jumpBase(t, {});
  assert.ok(withG > plain + grabPoints('Indy', 0.8));
  assert.notEqual(t.key, trickOf({ spins: 360, flips: 1, dir: 1 }).key);   // zählt als andere Ausführung
  const S = createSession(); const r = S.land({ grade: 'sauber', air: 1.2, grab: 'Melon', grabT: 0.6 });
  assert.equal(r.name, 'Melon'); assert.ok(r.pts > 0);
});
test('Physik: zweiter Finger in der Luft greift, vor der Landung losgelassen zählt der Grab', () => {
  const P = airborne();
  const ev = fly(P, (k) => inp({ grab: k < 70 ? 'Tail' : '' }));
  const land = ev.find((e) => e.t === 'land');
  assert.ok(land, JSON.stringify(ev)); assert.equal(land.grab, 'Tail'); assert.ok(land.grabT > 0.3, String(land.grabT));
});
test('Physik: beim Aufkommen noch gegriffen = Sturz „Grab nicht gelöst“', () => {
  const P = airborne();
  const ev = fly(P, () => inp({ grab: 'Indy' }));
  const c = ev.find((e) => e.t === 'crash'); assert.ok(c); assert.equal(c.cause, 'grab'); assert.equal(c.why, LANDING.grab.title);
});
test('Motorrad: kein Grab, kein Rettungsfenster (bleibt wie es war)', () => {
  const P = airborne('moto');
  const ev = fly(P, () => inp({ grab: 'Indy' }));
  assert.ok(ev.some((e) => e.t === 'land')); assert.ok(!ev.some((e) => e.t === 'save'));
});

function dropTilted(tapAt) {
  const P = createPlayer('board'), s = 300, p = T.pathById('duene');
  P.placeAt({ x: T.pathX(p, s), z: -s, yaw: 0 }, 14);
  P.ground = false; P.air = 0.8; P.y += 1.2; P.vy = -4; P.trickIn = 1; P.sinceIn = 0; P.flip = -1.5;
  let tap = 0; const ev = [];
  for (let k = 0; k < 400; k++) {
    const saving = ev.some((e) => e.t === 'save');
    if (saving && tapAt != null) { if (tapAt-- === 0) tap++; }
    P.step(1 / 120, inp({ tap, spinImp: k % 2 ? 0.003 : -0.003 }), W); ev.push(...P.events.splice(0));
    if (ev.some((e) => e.t === 'crash' || e.t === 'land')) break;
  }
  return ev;
}
test('Knapp daneben: Rettungsfenster, Tippen rettet (wackelige Landung, Tempo weg)', () => {
  const ev = dropTilted(5);
  assert.ok(ev.some((e) => e.t === 'save'));
  const l = ev.find((e) => e.t === 'land'); assert.ok(l, JSON.stringify(ev)); assert.equal(l.grade, 'unsicher'); assert.ok(l.saved);
});
test('Knapp daneben ohne Tippen: nach dem Fenster Sturz mit der echten Ursache', () => {
  const ev = dropTilted(null);
  assert.ok(ev.some((e) => e.t === 'save'));
  const c = ev.find((e) => e.t === 'crash'); assert.ok(c); assert.ok(c.cause !== 'grab' && c.cause !== 'aufprall');
});
test('Ganz daneben (fast kopfüber) lässt sich nicht retten', () => {
  const P = createPlayer('board'), s = 300, p = T.pathById('duene');
  P.placeAt({ x: T.pathX(p, s), z: -s, yaw: 0 }, 14);
  P.ground = false; P.air = 0.8; P.y += 1.2; P.vy = -4; P.trickIn = 1; P.sinceIn = 0; P.flip = Math.PI * 0.95;
  const ev = fly(P, (k) => inp({ spinImp: k % 2 ? 0.003 : -0.003 }));
  assert.ok(!ev.some((e) => e.t === 'save')); assert.ok(ev.some((e) => e.t === 'crash'));
});
test('Sturz: Heftigkeit aus Tempo und Aufprall, Bild je Ursache', () => {
  assert.ok(crashSeverity(5, 2) < 0.1); assert.ok(crashSeverity(30, 30) >= 0.99);
  assert.ok(crashSeverity(20, 5) < crashSeverity(20, 20));
  const r0 = () => 0.5;
  assert.ok(crashMotion('spitze', 0.5, r0).spin[0] < -8);              // Überschlag nach vorn
  assert.ok(crashMotion('heck', 0.5, r0).spin[0] > 0);                  // nach hinten auf den Hintern
  assert.ok(Math.abs(crashMotion('verkanten', 0.5, r0).spin[2]) > 8);   // seitlich wegrollen
  assert.ok(crashMotion('aufprall', 1, r0).dur > crashMotion('aufprall', 0, r0).dur);
  assert.ok(IMPACT.perfekt > IMPACT.crash);
});
