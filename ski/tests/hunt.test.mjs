// Geisterjagd: Kugelflug, Treffer, Punkte, Liegeplätze und die Fahrt von El Silbón (ohne Grafik).
import test from 'node:test';
import assert from 'node:assert/strict';
const Hn = await import('../src/hunt.js');
const T = await import('../src/terrain.js');
const R = await import('../src/race.js');
const { createPlayer } = await import('../src/player.js');
const { SPOTS, WEAPONS } = Hn;
const noWind = { x: 0, z: 0 };

test('Fleckschuss: auf 100 m trifft jede Waffe genau den Zielpunkt, danach fällt die Kugel immer stärker', () => {
  for (const [k, W] of Object.entries(WEAPONS)) {
    const z = Hn.zeroAngle(W), d100 = Hn.dropAt(W, 100, z), d200 = Hn.dropAt(W, 200, z), d400 = Hn.dropAt(W, 400, z);
    assert.ok(Math.abs(d100.drop) < 0.02, `${k}: auf 100 m ${d100.drop.toFixed(3)} m`);
    assert.ok(d400.drop > d200.drop && d200.drop > 0, `${k}: Fall nimmt zu`);
    assert.ok(d400.v < W.mv, `${k}: Luftwiderstand bremst`);
  }
  // die leise Waffe ist langsam: viel mehr Fall und lange Flugzeit, die schwere fällt am wenigsten
  const dr = (k) => Hn.dropAt(WEAPONS[k], 300).drop;
  assert.ok(dr('halcon') > dr('duna7') * 4); assert.ok(dr('sirocco') < dr('duna7'));
  assert.ok(Hn.dropAt(WEAPONS.halcon, 300).t > 0.9 && Hn.dropAt(WEAPONS.duna7, 300).t < 0.5);
});

test('Wind versetzt die Kugel in Windrichtung, die schwere Waffe weniger', () => {
  const side = (W) => { const b = Hn.makeBullet({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, W, Hn.zeroAngle(W)); while (-b.z < 300) Hn.stepBullet(b, W, { x: 5, z: 0 }, 1 / 240); return b.x; };
  const d = side(WEAPONS.duna7), s = side(WEAPONS.sirocco), h = side(WEAPONS.halcon);
  assert.ok(d > 0.2 && d < 3, `Duna 7: ${d.toFixed(2)} m`); assert.ok(s < d * 0.6); assert.ok(h > d * 3);
  const w = Hn.makeWind(0.5, 0.25); assert.equal(w.v, 3); assert.ok(Math.abs(w.z - 3) < 1e-9 && Math.abs(w.x) < 1e-9);
});

test('Treffer: Körper und Hut werden erkannt, knapp daneben nicht', () => {
  const P = { x: 0, y: 10, z: -200 };
  const shot = (x, y) => { const b = { px: x, py: y, pz: -199, x, y, z: -201 }; return Hn.hitTest(b, P); };
  assert.equal(shot(0, 10.9)?.part, 'body'); assert.equal(shot(0.2, 10.5)?.part, 'body');
  assert.equal(shot(0, 11.62)?.part, 'hat'); assert.equal(shot(0.5, 10.9), null); assert.equal(shot(0, 12.2), null); assert.equal(shot(0, 9.6), null);
  // schnelle Kugel: auch wenn sie in einem Schritt durch ihn hindurch fliegt
  const b = { px: -3, py: 10.9, pz: -200, x: 3, y: 10.9, z: -200 }; assert.equal(Hn.hitTest(b, P)?.part, 'body');
});

test('Punkte: weiter ist mehr wert, Hut, Luftschuss und erster Schuss geben Aufschlag', () => {
  const p = (o) => Hn.hitScore({ dist: 200, part: 'body', ...o }).pts;
  assert.ok(p({ dist: 400 }) > p({ dist: 200 }) * 1.6); assert.equal(p({ part: 'hat' }), p({}) * 2);
  assert.ok(p({ air: true }) > p({})); assert.ok(p({ first: true }) > p({}));
  assert.deepEqual(Hn.hitScore({ dist: 300, part: 'hat', air: true, speed: 20 }).tags, ['Hutschuss', 'Luftschuss', 'Volle Fahrt']);
  assert.equal(Hn.huntRank(0, 0), 'Er lacht dich aus'); assert.equal(Hn.huntRank(5000, 3), 'Geisterjäger'); assert.equal(Hn.huntRank(12000, 3), 'Legende der Llanos');
});

test('Liegeplätze: neben der Strecke, erhöht oder freie Sicht, Blick zur Linie, Entfernung 25 bis 450 m', () => {
  for (const [k, S] of Object.entries(SPOTS)) {
    const sp = Hn.spotPos(k), p = T.pathById(S.path);
    assert.ok(T.pisteInfo(sp.x, S.s, {}).d > 6, `${k} liegt auf einer Linie`);
    for (let s = S.s0; s <= S.s1; s += 40) { const d = Math.hypot(T.pathX(p, s) - sp.x, -s - sp.z); assert.ok(d > 25 && d < 450, `${k}: ${Math.round(d)} m bei ${s}`); }
    const tx = T.pathX(p, (S.s0 + S.s1) / 2), tz = -(S.s0 + S.s1) / 2, yaw = Math.atan2(-(tx - sp.x), -(tz - sp.z));
    assert.ok(Math.abs(yaw - sp.yaw) < 1e-6);
  }
});

test('El Silbón fährt an jedem Liegeplatz seine Linie vom Anfang bis zum Ende (Computer-Fahrer, echte Physik)', () => {
  const H = 1 / 120, world = { colliders: () => [] };
  for (const [k, S] of Object.entries(SPOTS)) {
    const P = createPlayer('board'), B = { route: [[S.path, -1e9, 1e9]], lane: 0, look: 1, wobble: 0.7, err: 0.5, padSeek: 0, laneT: null }, out = {};
    P.placeAt(T.pose(T.pathById(S.path), S.s0), 13); let t = 0, crashes = 0, stuck = 0;
    while (-P.z < S.s1 && t < 120) {
      R.botInput(P, B, R.LEVELS.schwer, t, out); P.step(H, out, world); t += H;
      for (const e of P.events.splice(0)) { if (e.t === 'crash') crashes++; else if (e.t === 'respawn') P.respawn(); }
      if (P.ground && P.crash <= 0 && P.speed < 1.5) { stuck += H; if (stuck > 2.5) { stuck = 0; P.respawn(); } } else stuck = 0;
    }
    assert.ok(-P.z >= S.s1, `${k}: nur bis ${Math.round(-P.z)} m gekommen`);
    assert.ok(t > 12 && t < 70, `${k}: ${t.toFixed(1)} s für die Strecke`);
    assert.ok(crashes <= 1, `${k}: ${crashes} Stürze`);
  }
});

test('Ausweichen: der Computer-Fahrer folgt einer neuen Spur', () => {
  const S = SPOTS.kamm, P = createPlayer('board'), world = { colliders: () => [] }, out = {}, path = T.pathById(S.path);
  const B = { route: [[S.path, -1e9, 1e9]], lane: 0, look: 1, wobble: 0, err: 0, padSeek: 0, laneT: 0.55 };
  P.placeAt(T.pose(path, 400), 13); for (let i = 0; i < 600; i++) { R.botInput(P, B, R.LEVELS.schwer, i / 120, out); P.step(1 / 120, out, world); P.events.length = 0; }
  const off = (P.x - T.pathX(path, -P.z)) / (path.w(-P.z) * 0.5); assert.ok(off > 0.2, `seitlich ${off.toFixed(2)}`);
});

test('Speicher: Liegeplatz, Waffe und Bestwerte', () => {
  const m = new Map(), st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const h = Hn.loadHunt(st); assert.equal(h.spot, 'kamm'); assert.equal(h.weapon, 'duna7');
  h.spot = 'oase'; h.weapon = 'halcon'; h.best['oase-halcon'] = 4200; Hn.saveHunt(h, st);
  const g = Hn.loadHunt(st); assert.equal(g.spot, 'oase'); assert.equal(g.best['oase-halcon'], 4200);
  m.set(Hn.HUNT_KEY, '{"spot":"mond","weapon":"laser"}'); assert.equal(Hn.loadHunt(st).spot, 'kamm');
});

test('Zielhilfe: etwas größere Trefferzone und Vorhaltepunkt vor ihm in Fahrtrichtung', () => {
  const P = { x: 0, y: 10, z: -200, vx: 15, vy: 0, vz: 0, ground: true };
  const b = { px: 0.42, py: 10.9, pz: -199, x: 0.42, y: 10.9, z: -201 };
  assert.equal(Hn.hitTest(b, P), null); assert.equal(Hn.hitTest(b, P, Hn.ASSIST.hit)?.part, 'body');
  const W = WEAPONS.duna7, z = Hn.zeroAngle(W), drop = (d) => Hn.dropAt(W, d, z);
  const L = Hn.leadPoint({ x: 0, y: 10, z: 0 }, P, W, noWind, drop);
  assert.ok(L.x > 3 && L.x < 5, `Vorhalt ${L.x.toFixed(2)} m`); assert.ok(L.y > 10.95, 'etwas höher wegen Fall');
  assert.ok(Hn.ASSIST.hit < 1.6 && Hn.ASSIST.bend < 1, 'Hilfe bleibt leicht');
});

test('Neue Waffen: Selbstlader, Unterhebel und Armbrust sind eingeschossen, die Armbrust ist am langsamsten und gibt die meisten Punkte', () => {
  for (const k of ['tormenta', 'centella', 'ballesta']) { const W = WEAPONS[k]; assert.ok(Math.abs(Hn.dropAt(W, 100).drop) < 0.03, k); assert.ok(W.bonus > 0); }
  const t = (k) => Hn.dropAt(WEAPONS[k], 150).t;
  assert.ok(t('ballesta') > t('halcon') && t('ballesta') > 0.8);
  assert.ok(WEAPONS.ballesta.loud < WEAPONS.halcon.loud && WEAPONS.ballesta.mag === 1);
  assert.ok(WEAPONS.tormenta.cycle < WEAPONS.duna7.cycle / 3);
  const b = Math.max(...Object.values(WEAPONS).map((w) => w.bonus)); assert.equal(WEAPONS.ballesta.bonus, b);
  assert.equal(Hn.hitScore({ dist: 200, part: 'body', bonus: 1.6 }).pts, Math.round(Hn.hitScore({ dist: 200, part: 'body' }).pts * 1.6 / 10) * 10);
});
