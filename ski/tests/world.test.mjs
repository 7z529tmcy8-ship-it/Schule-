// Open World: Gelände durchgehend, alle Routen mit Board und Ski fahrbar, Übergänge, Startpunkte, Lifte, Damm und See.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.WHITEOUT_MAP = 'welt';
const { createPlayer } = await import('../src/player.js');
const T = await import('../src/terrain.js');
const W = await import('../src/terrain-world.js');
const noWorld = { colliders: () => [] };

/** Folgt einer Route mit einfacher Lenkung; liefert Ereignisse, erreichte Länge und Höchsttempo */
export function ride(P, p, { gear = 'board', t0 = 0, max = 240, inp = {} } = {}) {
  const Q = {}; W.pose(p, t0, Q); P.placeAt(Q, 9);
  let t = t0, vmax = 0; const log = [];
  for (let i = 0; i < max * 120; i++) {
    for (let k = 0; k < 12; k++) { const a = W.pose(p, t + 1.5, {}), b = W.pose(p, t, {}); if (Math.hypot(a.x - P.x, a.z - P.z) < Math.hypot(b.x - P.x, b.z - P.z)) t += 1.5; else break; }
    const A = W.pose(p, t + 14, {}), want = Math.atan2(-(A.x - P.x), -(A.z - P.z));
    let e = P.yaw - want; e = Math.atan2(Math.sin(e), Math.cos(e));
    const st = P.ground ? Math.max(-1, Math.min(1, e * 2.2)) : 0;
    P.step(1 / 120, { mode: gear, steer: st, carve: st, flip: 0, tuck: false, brake: false, jump: false, spinImp: 0, flipImp: 0, hold: false, ...inp }, noWorld);
    vmax = Math.max(vmax, P.speed); log.push(...P.events.splice(0));
    if (log.some((x) => x.t === 'crash')) break;
    if (t > p.len - 20) break;
    if (P.speed < 0.3 && i > 600) break;
  }
  return { log, t, vmax, crash: log.find((x) => x.t === 'crash') };
}

test('Open World ist aktiv: drei Gebiete, Startpunkte, Lifte', () => {
  assert.equal(T.START_ID, 'gipfel');
  assert.deepEqual(Object.keys(W.REGIONS), ['sky', 'ice', 'dam']);
  for (const S of W.STARTS) { const Q = T.startPose(S.id); assert.ok(Number.isFinite(Q.x + Q.z + Q.yaw), S.id); assert.equal(T.regionAt(Q.x, Q.z), S.region, `${S.id} liegt in ${T.regionAt(Q.x, Q.z)}`); }
  for (const L of W.LIFTS) { const ha = T.heightAt(L.a[0], -L.a[1]), hb = T.heightAt(L.b[0], -L.b[1]); assert.ok(hb > ha + 100, `${L.id}: Bergstation höher als Talstation`); }
});
test('Gelände ohne Stufen auf allen Routen und ohne Löcher', () => {
  for (const p of W.PATHS) for (let i = 1; i < p.x.length; i++) {
    const a = T.heightAt(p.x[i - 1], p.z[i - 1]), b = T.heightAt(p.x[i], p.z[i]);
    assert.ok(Number.isFinite(b), `${p.id} NaN`); assert.ok(Math.abs(a - b) < 3.2, `${p.id} Stufe bei t=${p.t[i].toFixed(0)}: ${(b - a).toFixed(2)} m`);
  }
  for (let x = -1600; x <= 1600; x += 37) for (let s = -600; s <= 3100; s += 41) assert.ok(Number.isFinite(T.heightAt(x, -s)));
});
const MAIN = ['gipfel', 'panorama', 'grat', 'parkein', 'slopestyle', 'bigair', 'pipe', 'dorf', 'daecher', 'tal', 'pass', 'eisfeld', 'schlucht', 'moraene', 'ostflanke', 'ufer', 'kraftwerk', 'druck', 'fluss', 'kraftstrasse'];
for (const id of MAIN) {
  test(`Route ${id}: Board fährt ohne Sturz bis zum Ende`, () => {
    const p = W.pathById(id), P = createPlayer('board'), r = ride(P, p, { gear: 'board' });
    assert.ok(!r.crash, `${id}: Sturz bei t=${r.t.toFixed(0)} (${r.crash?.why})`);
    assert.ok(r.t > p.len - 30, `${id}: nur bis t=${r.t.toFixed(0)} von ${p.len.toFixed(0)} (Tempo ${P.speed.toFixed(1)})`);
  });
}
test('Ski fährt die Hauptrouten aller drei Gebiete', () => {
  for (const id of ['panorama', 'grat', 'eisfeld', 'schlucht', 'ostflanke', 'ufer', 'druck']) {
    const p = W.pathById(id), P = createPlayer('ski'), r = ride(P, p, { gear: 'ski' });
    assert.ok(!r.crash && r.t > p.len - 30, `${id}: Ski bis t=${r.t.toFixed(0)} ${r.crash?.why ?? ''}`);
  }
});
test('Snowpark: Kicker und Big Air geben Airtime, saubere Landungen', () => {
  for (const [id, n, air] of [['slopestyle', 3, 0.7], ['bigair', 1, 1.6]]) {
    const r = ride(createPlayer('board'), W.pathById(id));
    const big = r.log.filter((e) => e.t === 'land' && e.air > air);
    assert.ok(big.length >= n, `${id}: ${big.length} Sprünge über ${air} s`); assert.ok(big.every((e) => e.grade !== 'unsicher'), big.map((e) => e.grade).join());
  }
});
test('Staumauer: Krone trägt die Straße, See liegt tiefer, Luftseite fällt steil ab', () => {
  const [cx, cs] = [W.DAM.cx, W.DAM.cs], R = W.DAM.R;
  for (const a of [-2.0, -1.6, -1.2, -0.8]) {
    const x = cx + Math.cos(a) * R, s = cs + Math.sin(a) * R, top = T.heightAt(x, -s), down = T.heightAt(cx + Math.cos(a) * (R - 60), -(cs + Math.sin(a) * (R - 60)));
    assert.ok(Math.abs(top - W.damCrest(a)) < 2.5, `Krone bei ${a}: ${top.toFixed(1)}`); assert.ok(top - down > 45, `Luftseite nur ${(top - down).toFixed(0)} m tiefer`);
  }
  const lx = W.LAKE.x, ls = W.LAKE.s; assert.ok(T.heightAt(lx, -ls) < W.WL_DAM - 5, 'See ist tief');
});
test('Gipfel-Reset und Schnellreise setzen auf eine Route', () => {
  const P = createPlayer('board');
  for (const S of W.STARTS) { P.toSummit(S.id); const I = T.pisteInfo(P.x, -P.z, {}); assert.ok(I.p && I.d < 0, `${S.id} liegt nicht auf einer Route`); }
  P.x = 1500; P.z = -2900; P.respawn(); const I = T.pisteInfo(P.x, -P.z, {}); assert.ok(I.p && I.d < 1, 'Neustart weit abseits landet auf einer Route');
});
test('Bauplätze liegen neben den Routen, nicht darauf', () => {
  for (const S of W.SITES) {
    if (S.kind === 'lift' || S.kind === 'platz') continue;
    const I = T.pisteInfo(S.x, S.s, {}); assert.ok(I.d > S.r + 2, `${S.kind} bei ${S.x},${S.s} liegt ${I.d.toFixed(1)} m neben ${I.p?.id}`);
  }
});
