// Knochen sammeln und Leben auf der Strecke
import test from 'node:test';
import assert from 'node:assert/strict';
import { BONES, TOTAL, CATCH, loadBones, saveBones, counts, rewards, touch, collect, BONES_KEY } from '../src/bones.js';
import { ZONES, groundH, pisteInfo } from '../src/terrain-sahara.js';
import { CARAVAN_SPEC, caravanAt, caravanMember, CAMP, cheers } from '../src/life-plan.js';
import { createPlayer } from '../src/player.js';
import * as T from '../src/terrain.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('30 Knochen und 5 Schädel, je Abschnitt 6 + 1, feste und eindeutige Namen', () => {
  assert.equal(TOTAL.bone, 30); assert.equal(TOTAL.skull, 5);
  for (const Z of ZONES) { assert.equal(BONES.filter((b) => b.zone === Z.id && b.kind === 'bone').length, 6, Z.id); assert.equal(BONES.filter((b) => b.zone === Z.id && b.kind === 'skull').length, 1, Z.id); }
  assert.equal(new Set(BONES.map((b) => b.id)).size, BONES.length);
});

test('alle Knochen liegen über dem Boden (nicht im Sand) und nicht zu hoch', () => {
  for (const b of BONES) { const h = b.y - groundH(b.x, b.z); assert.ok(h > 0.8 && h < 7.5, `${b.id}: ${h.toFixed(2)} m`); }
});

test('alle Knochen außer dem Schädel am Seeufer liegen auf oder dicht an einer Linie', () => {
  for (const b of BONES) { if (b.id === 'oase-S') continue; const I = pisteInfo(b.x, b.s, {}); assert.ok(I.d < 2, `${b.id}: ${I.d.toFixed(1)} m neben der Linie`); }
});

test('Speicher: leer anfangen, sammeln, speichern, wieder laden; kaputte Daten werden verworfen', () => {
  const st0 = mem(); const a = loadBones(st0); assert.deepEqual(a.got, []);
  collect(a, BONES[0]); collect(a, BONES[0]); assert.equal(a.got.length, 1, 'doppelt zählt nicht');
  saveBones(a, st0); assert.deepEqual(loadBones(st0).got, [BONES[0].id]);
  st0.setItem(BONES_KEY, '{kaputt'); assert.deepEqual(loadBones(st0).got, []);
  st0.setItem(BONES_KEY, JSON.stringify({ v: 1, got: ['gibtsnicht', BONES[1].id] })); assert.deepEqual(loadBones(st0).got, [BONES[1].id]);
});

test('Belohnungen: 10 Knochen Muster, 20 Knochen Spur, alles Silbón-Board', () => {
  const st = { v: 1, got: [] }, bones = BONES.filter((b) => b.kind === 'bone'), skulls = BONES.filter((b) => b.kind === 'skull'), got = [];
  bones.forEach((b) => got.push(...collect(st, b).map((r) => r.id)));
  assert.deepEqual(got, ['muster', 'spur']); assert.equal(rewards(st).silbon, false);
  skulls.slice(0, 4).forEach((b) => collect(st, b)); assert.equal(rewards(st).silbon, false);
  assert.deepEqual(collect(st, skulls[4]).map((r) => r.id), ['silbon']);
  const c = counts(st); assert.equal(c.bone, 30); assert.equal(c.skull, 5); for (const z of Object.values(c.zones)) { assert.equal(z.bone, 6); assert.equal(z.skull, true); }
});

test('Fangbereich: berühren sammelt, daneben oder zu hoch nicht', () => {
  const st = { v: 1, got: [] }, b = BONES[3];
  assert.equal(touch(st, b.x + 1, b.y - CATCH.mid, b.z - 1), b);
  assert.equal(touch(st, b.x + CATCH.r + 0.5, b.y - CATCH.mid, b.z), null);
  assert.equal(touch(st, b.x, b.y + 3, b.z), null);
  st.got.push(b.id); assert.equal(touch(st, b.x, b.y - CATCH.mid, b.z), null, 'schon gesammelt');
});

test('Bodenknochen auf der Hauptgasse werden beim Durchfahren eingesammelt', () => {
  const b = BONES.find((q) => q.id === 'dorf-2'), P = createPlayer('board'), p = T.pathById('gasse'), st = { v: 1, got: [] }, Q = T.pose(p, b.s - 25); Q.x += 3;
  P.placeAt(Q, 12);
  for (let i = 0; i < 120 * 4 && !st.got.length; i++) { P.step(1 / 120, { steer: 0, carve: 0, spinImp: 0, flipImp: 0, tap: 0, grab: '' }, { colliders: () => [] }); const h = touch(st, P.x, P.y, P.z); if (h) st.got.push(h.id); }
  assert.deepEqual(st.got, ['dorf-2']);
});

test('Karawane: zieht über die Linie, ruht abseits, Kamele sind Hindernisse mit Sprunghöhe', () => {
  for (const C of CARAVAN_SPEC) {
    const ss = []; for (let t = 0; t < 160; t += 2) ss.push(caravanAt(C, t));
    assert.ok(ss.some((s) => s.moving) && ss.some((s) => !s.moving));
    for (const s of ss) if (!s.moving) for (let i = 0; i < 5; i++) { const M = caravanMember(C, s, i), I = pisteInfo(M.x, C.s, {}); assert.ok(I.p?.id !== C.p || I.d > 0, `${C.p}: in der Pause nicht auf der Linie`); }
    const mid = ss.find((s) => s.moving && Math.abs(s.u) < 5); assert.ok(mid, 'kreuzt die Linie');
    for (let i = 1; i < 5; i++) { const M = caravanMember(C, mid, i); assert.ok(M.top - M.y > 2 && M.top - M.y < 3); }
  }
});

test('Kamel treffen ist ein Sturz, knapp vorbei gibt den Bonus', () => {
  const P = createPlayer('board'), p = T.pathById('tal'), Q = T.pose(p, 3400); P.placeAt(Q, 20); P.invul = 0;
  const camel = { x: P.x, z: P.z - 3, r: 1.15, top: P.y + 2.6, kind: 'camel', msg: 'Kamel!' };
  let crash = null;
  for (let i = 0; i < 120 && !crash; i++) { P.step(1 / 120, { steer: 0, carve: 0, spinImp: 0, flipImp: 0, tap: 0, grab: '' }, { colliders: () => [camel] }); crash = P.events.find((e) => e.t === 'crash'); }
  assert.ok(crash, 'Sturz'); assert.match(crash.detail ?? crash.why, /Kamel/);
  const P2 = createPlayer('board'); P2.placeAt(T.pose(p, 3400), 20); P2.invul = 0; const c2 = { x: P2.x + 2.4, z: P2.z - 4, r: 1.15, top: P2.y + 2.6, kind: 'camel' };
  let miss = false; for (let i = 0; i < 120; i++) { P2.step(1 / 120, { steer: 0, carve: 0, spinImp: 0, flipImp: 0, tap: 0, grab: '' }, { colliders: () => [c2] }); if (P2.events.splice(0).some((e) => e.t === 'miss')) miss = true; }
  assert.ok(miss, 'Knapp!-Bonus');
});

test('Zeltlager jubelt nur in der Nähe und nicht bei wackeliger Landung', () => {
  assert.equal(cheers({ x: 0, z: 0 }, 'sauber'), false);
  assert.equal(cheers({ x: CAMP.x + 10, z: CAMP.z }, 'unsicher'), false);
  assert.equal(cheers({ x: CAMP.x + 10, z: CAMP.z }, 'perfekt'), true);
});
