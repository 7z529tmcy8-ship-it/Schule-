// Sahara Surf: Gelände glatt und durchgehend, jede Linie fahrbar, Dünen und Drops sind Schanzen, Landungen klappen.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.WHITEOUT_MAP = 'sahara';
const { createPlayer } = await import('../src/player.js');
const T = await import('../src/terrain.js');
const S = await import('../src/terrain-sahara.js');

const noWorld = { colliders: () => [] };
function ride(P, p, sec, inp = {}) {
  const log = [];
  for (let i = 0; i < sec * 120; i++) {
    const s = -P.z, q = s < p.s1 ? p : T.pathById(T.LAST_ID), tx = T.pathX(q, s + 15), want = Math.atan2(-(tx - P.x), 15);
    const st = P.ground ? Math.max(-1, Math.min(1, (P.yaw - want) * 2)) : 0;
    P.step(1 / 120, { mode: P.gearKey, steer: st, carve: st, flip: 0, tuck: false, brake: false, jump: false, spinImp: 0, flipImp: 0, hold: false, ...inp }, noWorld);
    log.push(...P.events.splice(0)); if (P.crash > 0) break;
    if (-P.z > p.s1 + 20) break;
  }
  return log;
}
const at = (P, p, s, v) => { P.x = T.pathX(p, s); P.z = -s; P.y = T.heightAt(P.x, P.z); P.vx = 0; P.vz = -v; P.yaw = Math.atan2(-(T.pathX(p, s + 8) - P.x), 8); };

test('Sahara ist aktiv und hat fünf Landschaften', () => {
  assert.equal(T.START_ID, 'duene'); assert.equal(S.ZONES.length, 5);
  assert.deepEqual(['duenen', 'canyon', 'dorf', 'oase', 'tal'], [100, 1500, 2300, 2900, 3500].map((s) => S.zoneAt(s).id));
});
test('Gelände ist stetig (keine Stufen) und fällt bis ins Tal', () => {
  for (const p of T.PATHS) for (let s = Math.max(p.s0, -100); s < Math.min(p.s1, T.END); s += 0.5) {
    const x = T.pathX(p, s), a = T.heightAt(x, -s), b = T.heightAt(x, -s - 0.5);
    assert.ok(Number.isFinite(a) && Math.abs(a - b) < 0.75, `${p.id} Sprung bei s=${s}: ${a.toFixed(2)} -> ${b.toFixed(2)}`);
  }
  assert.ok(T.heightAt(T.center(0), 0) - T.heightAt(T.center(T.END), -T.END) > 500);
});
for (const id of ['kamm', 'welle', 'schlucht', 'plateau', 'gasse', 'seitengasse', 'daecher', 'oase', 'freestyle', 'roller', 'tal']) {
  test(`Linie ${id}: mit dem Board ohne Sturz bis zum Ende`, () => {
    const p = T.pathById(id), P = createPlayer('board'), s0 = Math.max(p.s0 + 15, 0); at(P, p, s0, 12);
    const log = ride(P, p, Math.min(120, (p.s1 - s0) / 6 + 10), { mode: 'board' });
    const c = log.find((e) => e.t === 'crash'); assert.ok(!c, `${id}: Sturz bei s=${Math.round(-P.z)} (${c?.why})`);
    assert.ok(-P.z > Math.min(p.s1, T.END) - 30, `${id}: nur bis ${Math.round(-P.z)}`);
  });
}
test('Dünenkamm: die Kämme sind natürliche Schanzen', () => {
  const p = T.pathById('kamm'), P = createPlayer('board'); at(P, p, 120, 12);
  const big = ride(P, p, 90, { mode: 'board' }).filter((e) => e.t === 'land' && e.air > 0.5);
  assert.ok(big.length >= 5, `nur ${big.length} Sprünge`);
});
test('Plateaus: Drops und Kicker geben Airtime', () => {
  const p = T.pathById('plateau'), P = createPlayer('board'); at(P, p, 1200, 12);
  const big = ride(P, p, 90, { mode: 'board' }).filter((e) => e.t === 'land' && e.air > 0.6);
  assert.ok(big.length >= 5, `nur ${big.length} Sprünge`);
});
test('Ski und Board fahren die Hauptlinie vom Start bis ins Ziel', () => {
  for (const gear of ['ski', 'board']) {
    const P = createPlayer(gear), seq = ['duene', 'welle', 'tor', 'plateau', 'dorfein', 'gasse', 'oase', 'tal']; let k = 0, crashes = 0;
    for (let i = 0; i < 400 * 120 && -P.z < T.END; i++) {
      const s = -P.z; while (k < seq.length - 1 && s > T.pathById(seq[k]).s1 - 30) k++;
      const p = T.pathById(seq[k]), want = Math.atan2(-(T.pathX(p, s + 15) - P.x), 15), st = P.ground ? Math.max(-1, Math.min(1, (P.yaw - want) * 2)) : 0;
      P.step(1 / 120, { mode: gear, carve: st, steer: st, flip: 0, tuck: false, brake: false, jump: false, spinImp: 0, flipImp: 0, hold: false }, noWorld);
      crashes += P.events.splice(0).filter((e) => e.t === 'crash').length;
    }
    assert.ok(-P.z >= T.END, `${gear}: nur bis ${Math.round(-P.z)} m`); assert.equal(crashes, 0, `${gear}: ${crashes} Stürze`);
  }
});
test('See liegt neben dem Oasenweg und läuft nicht über', () => {
  const L = S.LAKE, wl = S.lakeLevel(), x = T.center(L.s) + L.u;
  assert.ok(T.heightAt(x, -L.s) < wl - 1.5, 'See ist tief genug');
  for (let k = 0; k < 64; k++) for (const r of [1.02, 1.1, 1.2]) { const a = k / 64 * Math.PI * 2, ss = L.s + Math.sin(a) * L.R * r / 0.8, xx = T.center(ss) + L.u + Math.cos(a) * L.R * r; if (S.CANALS.some((C) => Math.abs(ss - C.s) < C.w + 2)) continue; assert.ok(T.heightAt(xx, -ss) > wl, `Ufer zu tief bei k=${k}`); }
  const p = T.pathById('oase'); for (let s = p.s0 + 20; s < p.s1 - 20; s += 4) { const px = T.pathX(p, s); assert.ok(Math.hypot(px - T.center(s) - L.u, (s - L.s) * 0.8) > L.R * 1.3, `Weg zu nah am See bei ${s}`); }
});
