// Sahara Rally: Rennen gegen Bots mit der echten Fahrphysik.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.WHITEOUT_MAP = 'sahara';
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

test('Alle Bots kommen auf jeder Stufe ohne Sturz ins Ziel', () => {
  for (const level of Object.keys(R.LEVELS)) {
    const race = runBots(level);
    for (const b of race.bots) { assert.ok(b.done, `${level}: ${b.name} nicht im Ziel (${Math.round(-b.P.z)} m)`); assert.equal(b.crashes, 0, `${level}: ${b.name} gestürzt`); }
  }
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
