// Sahara Rally: Rennen gegen Bots mit der echten Fahrphysik.
import test from 'node:test';
import assert from 'node:assert/strict';
const R = await import('../src/race.js');
const T = await import('../src/terrain.js');
const { createPlayer } = await import('../src/player.js');
const H = 1 / 120;
function runBots(level, sec = 400) { const race = R.createRace({ level }); race.started = true; for (let k = 0; k < sec / H && !race.bots.every((b) => b.done); k++) race.step(H); return race; }

test('Rennlinie: durchgehend, ohne Sprünge zwischen den Abschnitten, innerhalb der Linien', () => {
  let prev = R.raceX(R.RACE.start);
  for (let s = R.RACE.start; s <= R.RACE.finish; s += 2) {
    const x = R.raceX(s); assert.ok(Number.isFinite(x)); assert.ok(Math.abs(x - prev) < 2.2, `Sprung bei ${s}: ${(x - prev).toFixed(2)} m`); prev = x;
    assert.ok(T.pisteInfo(x, s, {}).d < 1, `Rennlinie verlässt die Strecke bei ${s}`);
  }
});

test('Alle Bots kommen auf jeder Stufe ins Ziel; nur der Trickser stürzt ab und zu', () => {
  for (const level of Object.keys(R.LEVELS)) {
    const race = runBots(level), [amar, lina, yuki] = race.bots;
    for (const b of race.bots) assert.ok(b.done, `${level}: ${b.name} nicht im Ziel (${Math.round(-b.P.z)} m)`);
    assert.equal(amar.crashes, 0, `${level}: Amar gestürzt`); assert.equal(lina.crashes, 0, `${level}: Lina gestürzt`);
    assert.ok(yuki.tricks >= 3, `${level}: Yuki nur ${yuki.tricks} Tricks`); assert.ok(yuki.crashes <= 3, `${level}: Yuki ${yuki.crashes} Stürze`);
    assert.ok(race.bots.reduce((a, b) => a + b.pads, 0) >= 8, `${level}: kaum Pads genutzt`);
  }
});
test('Profi-Route (Lina): durchgehend, auf echten Linien, über Sichelkamm, Schlucht und Dächer', () => {
  const L = R.ROUTES.profi; let prev = R.lineX(L, R.RACE.start);
  for (let s = R.RACE.start; s <= R.RACE.finish; s += 2) {
    const x = R.lineX(L, s); assert.ok(Math.abs(x - prev) < 2.2, `Sprung bei ${s}`); prev = x;
    assert.ok(T.pisteInfo(x, s, {}).d < 1, `verlässt die Strecke bei ${s}`);
  }
  for (const [id, s] of [['sichel', 600], ['schlucht', 1600], ['daecher', 2400]]) assert.equal(T.pisteInfo(R.lineX(L, s), s, {}).p?.id, id);
});
test('Boost-Pad: beschleunigt spürbar, nur auf dem Pad, nur im Rennen', () => {
  const pad = R.PADS[2], mk = () => { const P = createPlayer('board'); P.placeAt({ x: pad.x, z: -(pad.s - 2), yaw: 0 }, 18); return P; };
  const a = mk(), b = mk(), st = { boost: 0 }, none = { colliders: () => [] };
  let hit = false;
  for (let k = 0; k < 1.5 / H; k++) { a.step(H, { steer: 0, carve: 0 }, none); b.step(H, { steer: 0, carve: 0 }, none); hit = R.padStep(a, st, H) || hit; }
  assert.ok(hit); assert.ok(a.speed > b.speed + 2.5, `nur ${(a.speed - b.speed).toFixed(1)} m/s schneller`);
  const c = createPlayer('board'), st2 = { boost: 0 }; c.placeAt({ x: pad.x + 6, z: -(pad.s - 2), yaw: 0 }, 18);
  for (let k = 0; k < 0.5 / H; k++) { c.step(H, { steer: 0, carve: 0 }, none); R.padStep(c, st2, H); }
  assert.equal(st2.boost, 0, 'Pad wirkt neben dem Pad');
});
function duel(tight, slow) {
  const race = R.createRace({ level: 'schwer', tight }), P = createPlayer('board'); race.playerStart(P); race.started = true;
  const me = { ...R.BOTS[0], lane: 0.1, route: R.ROUTES.main, laneT: null }, inp = {}, L = R.LEVELS[slow], gaps = [];
  for (let k = 0; k < 150 / H; k++) {
    P.step(H, R.botInput(P, me, L, race.t, inp), { colliders: () => [] }); P.events.length = 0;
    if (L.power < 1 && P.ground) { const q = Math.exp(-(1 - L.power) * 0.9 * H); P.vx *= q; P.vz *= q; }
    race.step(H); if (k % 600 === 0 && race.t > 20) gaps.push(Math.max(...race.bots.map((b) => Math.abs(-b.P.z + P.z))));
  }
  return gaps.reduce((a, b) => a + b, 0) / gaps.length;
}
test('Enges Feld: Bots bleiben näher am Spieler als ohne (abschaltbar)', () => {
  const off = duel(false, 'mittel'), on = duel(true, 'mittel');
  assert.ok(on < off * 0.75, `mit ${on.toFixed(0)} m, ohne ${off.toFixed(0)} m`);
});
test('Ohne Spieler (reine Bot-Rennen) wirkt das enge Feld nicht', () => {
  const a = R.createRace({ level: 'mittel', tight: true }), b = R.createRace({ level: 'mittel', tight: false }); a.started = b.started = true;
  for (let k = 0; k < 40 / H; k++) { a.step(H); b.step(H); }
  a.bots.forEach((x, i) => assert.equal(x.P.z, b.bots[i].P.z));
});

test('Stufen unterscheiden sich spürbar: Schwer schneller als Mittel schneller als Leicht', () => {
  const avg = (lv) => { const r = runBots(lv); return r.bots.reduce((a, b) => a + b.time, 0) / r.bots.length; };
  const l = avg('leicht'), m = avg('mittel'), s = avg('schwer');
  assert.ok(s < m - 10 && m < l - 10, `Leicht ${l.toFixed(0)} s, Mittel ${m.toFixed(0)} s, Schwer ${s.toFixed(0)} s`);
  assert.ok(s > 120 && l < 330, `Rennzeiten außerhalb 2–5,5 min: ${s.toFixed(0)}–${l.toFixed(0)} s`);
});

test('Gleiche Physik wie der Spieler: Bot ist ein normaler Fahrer aus player.js', () => {
  const race = R.createRace({ level: 'schwer' }), P = createPlayer('board');
  assert.equal(Object.getPrototypeOf(race.bots[0].P), Object.getPrototypeOf(P));
  assert.equal(race.bots[0].P.gear.name, P.gear.name);
  // auf Schwer kein Leistungsabzug
  assert.equal(R.LEVELS.schwer.power, 1);
});

test('Countdown: vor dem Start bewegen sich die Bots nicht', () => {
  const race = R.createRace({ level: 'mittel' }), z0 = race.bots.map((b) => b.P.z);
  for (let k = 0; k < 3 / H; k++) race.step(H);
  race.bots.forEach((b, i) => assert.equal(b.P.z, z0[i]));
});

test('Platzierung und Ziel: nach Strecke, im Ziel nach Zeit; Spieler-Ziel wird genau einmal erkannt', () => {
  const race = R.createRace({ level: 'mittel' }), P = createPlayer('board'); race.playerStart(P); race.started = true;
  for (let k = 0; k < 20 / H; k++) race.step(H);
  P.z = -(race.bots[0].P.z * -1 + 50);   // Spieler 50 m vor dem ersten Bot
  assert.equal(race.standings(P)[0].you, true);
  P.z = -(R.RACE.finish + 1); assert.equal(race.checkPlayer(P), true); assert.equal(race.checkPlayer(P), false);
  assert.ok(race.playerTime > 19);
});

test('Fester Schritt: gleiche Bot-Bahn unabhängig von der Aufteilung in Bilder', () => {
  const a = R.createRace({ level: 'mittel' }), b = R.createRace({ level: 'mittel' }); a.started = b.started = true;
  for (let k = 0; k < 30 / H; k++) a.step(H);
  for (let f = 0; f < 30 * 60; f++) { b.step(H); b.step(H); }   // 60 Bilder/s mit je 2 Schritten
  a.bots.forEach((x, i) => assert.ok(Math.abs(x.P.z - b.bots[i].P.z) < 1e-9 && Math.abs(x.P.x - b.bots[i].P.x) < 1e-9));
});
