// Physik ohne Grafik: Start am Gipfel, Tabletops, Rails, Halfpipe, Bäume, Zurück zum Gipfel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, START_S } from '../src/player.js';
import * as T from '../src/terrain.js';

const noWorld = { colliders: () => [] };
const I0 = () => ({ steer: 0, flip: 0, tuck: false, brake: false, jump: false });
function follow(P, p, sec, inp = {}) {
  const log = [];
  for (let i = 0; i < sec * 120; i++) {
    const s = -P.z, q = s < p.s1 ? p : T.pathById('talabfahrt'), tx = T.pathX(q, s + 15), want = Math.atan2(-(tx - P.x), 15);
    P.step(1 / 120, { ...I0(), ...inp, steer: P.ground ? Math.max(-1, Math.min(1, (P.yaw - want) * 2)) : 0 }, noWorld);
    log.push(...P.events.splice(0)); if (P.crash > 0) break;
  }
  return log;
}
const at = (P, p, s, v) => { P.x = T.pathX(p, s); P.z = -s; P.y = T.heightAt(P.x, P.z); P.vx = 0; P.vz = -v; P.yaw = 0; };

test('Start am Gipfel, fährt los und wird schnell', () => {
  const P = createPlayer('board'); assert.ok(Math.abs(-P.z - START_S) < 0.01);
  follow(P, T.pathById('gipfel'), 12, { tuck: true });
  assert.ok(-P.z > 150, `nur ${-P.z} m`); assert.ok(P.speed > 12);
});
test('Gelände ist stetig und fällt bis ins Tal', () => {
  let prev = T.heightAt(T.center(0), 0);
  for (let s = 20; s <= T.END; s += 20) { const h = T.heightAt(T.center(s), -s); assert.ok(Number.isFinite(h)); assert.ok(h < prev + 6, `Anstieg bei ${s}`); prev = h; }
  assert.ok(T.heightAt(T.center(0), 0) - T.heightAt(T.center(T.END), -T.END) > 900);
});
test('Alle Tabletops werden gelandet (normal und in der Hocke)', () => {
  for (const tuck of [false, true]) for (const g of ['board', 'ski']) {
    const P = createPlayer(g), p = T.pathById('kicker'); at(P, p, 1380, 12);
    const log = follow(P, p, 80, { tuck }), lands = log.filter((e) => e.t === 'land' && e.air > 0.8);
    assert.ok(!log.some((e) => e.t === 'crash'), JSON.stringify(log.find((e) => e.t === 'crash')));
    assert.equal(lands.length, 4, `${g} ${tuck}: ${lands.length} Sprünge`);
  }
});
test('Rails: aufspringen, rutschen, abspringen', () => {
  for (const R of T.rails()) {
    const P = createPlayer('board'); P.x = R.x; P.z = -(R.s0 - 25); P.y = T.heightAt(P.x, P.z); P.vz = -11;
    const log = []; for (let i = 0; i < 120 * 8 && -P.z < R.s1 + 15; i++) { P.step(1 / 120, I0(), noWorld); log.push(...P.events.splice(0)); }
    assert.ok(log.some((e) => e.t === 'rail' && e.time > 0.4), `${R.kind} ${R.s0}`); assert.ok(!log.some((e) => e.t === 'crash'));
  }
});
test('Halfpipe: von Wand zu Wand ohne Sturz', () => {
  const p = T.pathById('pipe'), P = createPlayer('board'); at(P, p, 1560, 9); P.vx = 8; P.yaw = Math.atan2(-8, 9);
  const log = []; for (let i = 0; i < 120 * 10; i++) { P.step(1 / 120, I0(), noWorld); log.push(...P.events.splice(0)); }
  assert.ok(log.filter((e) => e.t === 'land' && e.air > 0.5).length >= 2); assert.ok(!log.some((e) => e.t === 'crash'));
});
test('Sprung + 360 wird gelandet', () => {
  const p = T.pathById('kicker'), P = createPlayer('board'); at(P, p, 1830, 19);
  const log = []; for (let i = 0; i < 6 * 120; i++) { const I = I0(); if (!P.ground && Math.abs(P.spin) < Math.PI * 2 - 0.4) I.steer = 1; P.step(1 / 120, I, noWorld); log.push(...P.events.splice(0)); if (log.some((e) => (e.t === 'land' && e.air > 0.8) || e.t === 'crash')) break; }
  const e = log.find((x) => (x.t === 'land' && x.air > 0.8) || x.t === 'crash'); assert.equal(e?.t, 'land'); assert.ok(e.spins >= 360, `spins ${e.spins}`);
});
test('Baum bei Tempo = Sturz, danach zurück auf eine Piste', () => {
  const P = createPlayer('ski'); follow(P, T.pathById('gipfel'), 4, { tuck: true });
  const tree = { x: P.x - Math.sin(P.yaw) * 3, z: P.z - Math.cos(P.yaw) * 3, r: 0.8, top: P.y + 10, kind: 'tree' };
  const log = []; for (let i = 0; i < 120 * 3; i++) { P.step(1 / 120, I0(), { colliders: () => [tree] }); log.push(...P.events.splice(0)); }
  assert.ok(log.some((e) => e.t === 'crash')); assert.ok(log.some((e) => e.t === 'respawn'));
  P.respawn(); assert.ok(T.pisteInfo(P.x, -P.z).d < 0, 'nicht auf der Piste');
});
test('Zurück zum Gipfel setzt alles sauber zurück', () => {
  const P = createPlayer('board'); const p = T.pathById('kicker'); at(P, p, 1860, 20); follow(P, p, 1.5);
  P.flip = 2; P.spin = 3; P.tuck = 1; P.landDip = 0.4; P.ground = false; P.crash = 0.5;
  P.toSummit();
  assert.ok(Math.abs(-P.z - START_S) < 0.01); assert.ok(P.ground && P.crash === 0 && P.flip === 0 && P.spin === 0 && P.tuck === 0 && P.landDip === 0 && !P.rail);
  assert.ok(P.speed < 9); assert.ok(Math.abs(P.y - T.heightAt(P.x, P.z)) < 0.01);
  const log = follow(P, T.pathById('gipfel'), 3); assert.ok(!log.some((e) => e.t === 'crash'));
});

// ---------- Einfaches Snowboard (mode 'board')
const B0 = () => ({ mode: 'board', steer: 0, carve: 0, spinImp: 0, flipImp: 0, hold: false, jump: false });
function jumpWith(ctl, s0 = 1835, v = 19) {
  const p = T.pathById('kicker'), P = createPlayer('board'); at(P, p, s0, v);
  const log = [];
  for (let i = 0; i < 8 * 120; i++) { const I = B0(); if (!P.ground) ctl(P, I); P.step(1 / 120, I, noWorld); log.push(...P.events.splice(0)); if (log.some((e) => (e.t === 'land' && e.air > 0.8) || e.t === 'crash')) break; }
  return log.find((e) => (e.t === 'land' && e.air > 0.8) || e.t === 'crash');
}
test('Board: Schanzen ohne jede Eingabe springen und automatisch sauber landen', () => {
  const p = T.pathById('kicker'), P = createPlayer('board'); at(P, p, 1380, 12);
  const log = follow(P, p, 90, { mode: 'board' });
  const big = log.filter((e) => e.t === 'land' && e.air > 0.8);
  assert.equal(big.length, 4, `${big.length} Sprünge`); assert.ok(big.every((e) => ['perfekt', 'sauber'].includes(e.grade)), big.map((e) => e.grade).join());
  assert.ok(!log.some((e) => e.t === 'crash'));
});
test('Board: in der Kurve abspringen ohne Eingabe landet trotzdem sauber', () => {
  const e = jumpWith(() => {}, 1835, 19); assert.ok(['perfekt', 'sauber'].includes(e.grade), JSON.stringify(e));
  const p = T.pathById('kicker'), P = createPlayer('board'); at(P, p, 1838, 19); P.yaw = 0.15; P.vx = -2.5;   // schräg auf die Kante
  const log = []; for (let i = 0; i < 6 * 120; i++) { P.step(1 / 120, B0(), noWorld); log.push(...P.events.splice(0)); }
  const L = log.find((x) => x.t === 'land' && x.air > 0.8); assert.ok(L && ['perfekt', 'sauber'].includes(L.grade), JSON.stringify(L));
});
test('Board: Backflip durch Wischen nach unten, Finger halten bremst, saubere Landung', () => {
  let n = 0;
  const e = jumpWith((P, I) => { if (n < 48) { I.flipImp = 0.035; n++; } else if (Math.abs(P.flip) > Math.PI * 2 - 0.7) I.hold = true; });
  assert.equal(e.t, 'land', JSON.stringify(e)); assert.equal(e.flips, 1); assert.ok(e.dir > 0); assert.ok(['perfekt', 'sauber'].includes(e.grade), e.grade);
});
test('Board: Frontflip durch Wischen nach oben', () => {
  let n = 0;
  const e = jumpWith((P, I) => { if (n < 48) { I.flipImp = -0.035; n++; } else if (Math.abs(P.flip) > Math.PI * 2 - 0.7) I.hold = true; });
  assert.equal(e.t, 'land', JSON.stringify(e)); assert.equal(e.flips, 1); assert.ok(e.dir < 0);
});
test('Board: Wisch nach rechts = Drehung nach rechts, 360 gelandet', () => {
  let n = 0, first = 0;
  const e = jumpWith((P, I) => { if (n < 40) { I.spinImp = 0.04; n++; if (n === 5) first = P.spin; } else if (Math.abs(P.spin) > Math.PI * 2 - 1.0) I.hold = true; });
  assert.ok(first < 0, 'rechts = Gieren nach rechts (negativ)');
  assert.equal(e.t, 'land', JSON.stringify(e)); assert.ok(e.spins >= 360, `spins ${e.spins}`);
});
test('Board: halber Salto (kopfüber gelandet) = Sturz', () => {
  let n = 0; const e = jumpWith((P, I) => { if (n++ < 28) I.flipImp = 0.035; });
  assert.ok(e.t === 'crash' || e.grade === 'unsicher', JSON.stringify(e));
});
test('Board: Drehungen sind kontrollierbar (begrenztes Tempo) und fast jede Wischlänge wird sauber gelandet', () => {
  let ok = 0, all = 0;
  for (let f = 4; f <= 70; f += 6) for (const k of ['flipImp', 'spinImp']) {
    let n = 0, vmax = 0; const e = jumpWith((P, I) => { if (n++ < f) I[k] = 0.035; vmax = Math.max(vmax, Math.abs(P.spinVel), Math.abs(P.flipVel)); });
    assert.ok(vmax <= 8.01, `zu schnell: ${vmax}`); all++; if (e.t === 'land' && ['perfekt', 'sauber'].includes(e.grade)) ok++;
  }
  assert.ok(ok / all >= 0.75, `nur ${ok}/${all} sauber`);
});
test('Board: Lenken links/rechts aus Spielersicht, Ollie auf der Piste', () => {
  const p = T.pathById('gipfel');
  for (const [c, sgn] of [[-1, 1], [1, -1]]) { const P = createPlayer('board'); at(P, p, 40, 12); const y0 = P.yaw; for (let i = 0; i < 60; i++) P.step(1 / 120, { ...B0(), steer: c, carve: c }, noWorld); assert.ok(Math.sign(P.yaw - y0) === sgn, `carve ${c}`); }
  const P = createPlayer('board'); at(P, p, 40, 12); const log = [];
  for (let i = 0; i < 300; i++) { P.step(1 / 120, { ...B0(), jump: i === 10 ? 1 : false }, noWorld); log.push(...P.events.splice(0)); }
  assert.ok(log.some((e) => e.t === 'jump')); assert.ok(log.some((e) => e.t === 'land' && e.air > 0.5 && e.grade !== 'unsicher'));
  // Bergab beschleunigt von selbst
  const Q = createPlayer('board'); follow(Q, p, 6); assert.ok(Q.speed > 10);
});
