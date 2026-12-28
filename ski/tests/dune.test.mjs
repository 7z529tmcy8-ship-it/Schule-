// Dune Line: Sichelkamm und Flankenschwung sind fahrbar, haben echte Höhenunterschiede und saubere Übergänge.
import test from 'node:test';
import assert from 'node:assert/strict';
const { createPlayer } = await import('../src/player.js');
const T = await import('../src/terrain.js');
const S = await import('../src/terrain-sahara.js');
const R = await import('../src/race.js');

const noWorld = { colliders: () => [] };
function rideLine(id, next = 'tor', v0 = 12) {
  const p = T.pathById(id), P = createPlayer('board'), s0 = Math.max(p.s0 + 15, 0);
  P.x = T.pathX(p, s0); P.z = -s0; P.y = T.heightAt(P.x, P.z); P.vz = -v0; P.yaw = Math.atan2(-(T.pathX(p, s0 + 8) - P.x), 8);
  const ev = [];
  for (let i = 0; i < 150 * 120 && -P.z < p.s1 + 20; i++) {
    const s = -P.z, q = s < p.s1 ? p : T.pathById(next), tx = T.pathX(q, s + 15), want = Math.atan2(-(tx - P.x), 15), st = P.ground ? Math.max(-1, Math.min(1, (P.yaw - want) * 2)) : 0;
    P.step(1 / 120, { steer: st, carve: st, spinImp: 0, flipImp: 0, hold: false }, noWorld);
    ev.push(...P.events.splice(0).map((e) => ({ ...e, s: -P.z }))); if (P.crash > 0) break;
  }
  return { P, ev, p };
}

test('Sichelkamm: ohne Sturz bis ins Ziel, mit Windlippen und Drop als natürliche Sprünge', () => {
  for (const v0 of [8, 12, 18]) {
    const { P, ev, p } = rideLine('sichel', 'tor', v0), c = ev.find((e) => e.t === 'crash');
    assert.ok(!c, `v0=${v0}: Sturz bei s=${Math.round(c?.s)} (${c?.why})`);
    assert.ok(-P.z >= p.s1, `v0=${v0}: nur bis ${Math.round(-P.z)}`);
    const airs = ev.filter((e) => e.t === 'land' && e.air > 0.6);
    assert.ok(airs.length >= 4, `v0=${v0}: nur ${airs.length} Sprünge`);
    assert.ok(airs.some((e) => e.air > 1.4 && e.s > 880 && e.s < 980), `v0=${v0}: kein Drop am Gratende`);
  }
});
test('Flankenschwung: ohne Sturz vom Grat die Flanke hinunter bis zum Dünenkamm', () => {
  const { P, ev, p } = rideLine('flanke', 'kamm'), c = ev.find((e) => e.t === 'crash');
  assert.ok(!c, `Sturz bei s=${Math.round(c?.s)} (${c?.why})`); assert.ok(-P.z >= p.s1);
  assert.ok(ev.filter((e) => e.t === 'land' && e.air > 0.35).length >= 3, 'Roller geben kleine Sprünge');
});
test('Der Grat liegt hoch über dem Dünental, ohne Geländestufen', () => {
  const k = T.pathById('kamm'), c = T.pathById('sichel');
  let maxD = 0;
  for (let s = 450; s < 870; s += 10) maxD = Math.max(maxD, T.heightAt(T.pathX(c, s), -s) - T.heightAt(T.pathX(k, s), -s));
  assert.ok(maxD > 12, `nur ${maxD.toFixed(1)} m Höhenunterschied`);
  // quer über den Grat: steil, aber stetig (keine Kante, an der man hängen bleibt)
  for (let s = 400; s < 1000; s += 25) for (let du = -45; du < 60; du += 0.5) {
    const x = T.pathX(c, s) + du, a = T.heightAt(x, -s), b = T.heightAt(x + 0.5, -s);
    assert.ok(Math.abs(a - b) < 0.6, `Stufe quer bei s=${s}, du=${du}: ${(b - a).toFixed(2)} m`);
  }
});
test('Übergänge: die neuen Linien zweigen von bestehenden Linien ab und münden wieder ein', () => {
  const k = T.pathById('kamm'), c = T.pathById('sichel'), f = T.pathById('flanke');
  const gap = (a, b, s) => Math.abs(T.pathX(a, s) - T.pathX(b, s));
  assert.ok(gap(c, k, c.s0 + 10) < k.w(c.s0), 'Sichelkamm beginnt auf dem Dünenkamm');
  assert.ok(gap(c, k, c.s1 - 5) < k.w(c.s1), 'Sichelkamm endet auf dem Dünenkamm');
  assert.ok(gap(f, c, f.s0 + 5) < c.w(f.s0) + 1, 'Flankenschwung beginnt auf dem Sichelkamm');
  assert.ok(gap(f, k, f.s1 - 5) < k.w(f.s1), 'Flankenschwung endet auf dem Dünenkamm');
  // dazwischen deutlich getrennt: eigene Linien, keine Doppelung
  assert.ok(gap(c, k, 600) > 80 && gap(f, c, 650) > 30);
});
test('Bot-Hauptlinie (Dünenwelle) bleibt unberührt: keine neue Linie liegt in ihrem Korridor', () => {
  const w = T.pathById('welle');
  for (let s = 150; s < 1075; s += 5) {
    const xw = R.racePathX ? R.racePathX(s) : T.pathX(w, s), I = T.pisteInfo(xw, s);
    assert.ok(!['sichel', 'flanke'].includes(I.p?.id), `s=${s}: ${I.p?.id}`);
  }
  for (const id of ['sichel', 'flanke']) for (let s = T.pathById(id).s0; s < T.pathById(id).s1; s += 5) assert.ok(T.pathX(T.pathById(id), s) < T.pathX(w, s) - 30, `${id} zu nah an der Dünenwelle bei s=${s}`);
  assert.ok(S.sichelRise(100) === 0 && S.sichelRise(1100) === 0);
});
