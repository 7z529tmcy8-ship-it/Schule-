// Desert Freestyle: Tricks, Combos, Ränge, Profile, Bestenliste, Ergebnis-Codes und der Park im Gelände.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/freestyle.js';
import * as T from '../src/terrain-sahara.js';
import { createPlayer } from '../src/player.js';
import { pose } from '../src/terrain.js';

const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const L = (o) => ({ grade: 'perfekt', air: 1.5, spins: 0, flips: 0, dir: 1, ...o });

test('Grundpunkte wie in der Tabelle', () => {
  assert.deepEqual([180, 360, 540, 720, 900].map(F.spinPoints), [150, 350, 650, 1000, 1500]);
  assert.equal(F.spinPoints(90), 0); assert.equal(F.spinPoints(1080), 2200);
  assert.equal(F.flipPoints(1), 800); assert.equal(F.flipPoints(2), 2000); assert.equal(F.flipPoints(0), 0);
  // Drehung + Salto: +25 %
  const t = F.trickOf({ spins: 360, flips: 1, dir: 1 }); assert.equal(t.name, '360 Backflip'); assert.equal(F.jumpBase(t, {}), Math.round(1150 * 1.25));
  assert.equal(F.trickOf({ spins: 0, flips: 2, dir: -1 }).name, 'Doppel-Frontflip');
  assert.ok(F.railPoints(2, 'rail') > F.railPoints(1, 'rail')); assert.ok(F.railPoints(1, 'rail') > F.railPoints(1, 'box')); assert.equal(F.railPoints(0.2), 0);
});
test('Landemultiplikatoren und Sturz', () => {
  for (const [g, k] of [['perfekt', 1.5], ['sauber', 1.2], ['unsicher', 0.7]]) { const S = F.createSession(); assert.equal(S.land(L({ grade: g, spins: 540 })).pts, Math.round(650 * k)); }
  const S = F.createSession(); assert.equal(S.land(L({ grade: 'sturz', spins: 720 })), null); assert.equal(S.score, 0); assert.equal(S.stats.crashes, 1);
  assert.equal(S.land(L({ grade: 'klein', air: 0.2, spins: 180 })), null);
  // gerader Sprung: nur ab 1 s Luft, kleiner Wert
  assert.equal(S.land(L({ air: 0.6 })), null); assert.equal(S.land(L({ air: 1.2 })).pts, Math.round(F.AIR.pts * 1.5));
});
test('Wiederholungen bringen zunehmend weniger, Abwechslung lohnt sich', () => {
  const same = F.createSession(), vary = F.createSession();
  const a = [360, 360, 360, 360, 360, 360].map((sp) => same.land(L({ spins: sp })).pts);
  for (let i = 2; i < a.length; i++) assert.ok(a[i] < a[i - 1], 'nimmt ab');   // ab dem zweiten: Combo fest, nur noch die Wiederholung zählt
  for (const sp of [360, 540, 180, 720, 360, 540]) vary.land(L({ spins: sp }));
  assert.ok(vary.score > same.score * 1.8, `${vary.score} gegen ${same.score}`);
  assert.equal(same.mult, 1.5, 'gleicher Trick erhöht die Combo nicht weiter');
});
test('Combo: steigt mit verschiedenen Tricks, Rails verbinden, Deckel bei x5', () => {
  const S = F.createSession();
  S.land(L({ spins: 360 })); assert.equal(S.mult, 1.5);
  S.rail(1, 'rail'); assert.equal(S.mult, 1.75);
  S.land(L({ spins: 540 })); assert.equal(S.mult, 2.25);
  for (const sp of [180, 720, 900, 1080]) for (const f of [0, 1]) S.land(L({ spins: sp, flips: f }));
  assert.equal(S.mult, F.COMBO.max);
  const r = S.land(L({ spins: 360, flips: 2 })); assert.equal(r.mult, 5);
});
test('Combo endet: Sturz, wackelige Landung, Pause am Boden; in der Luft läuft das Fenster nicht', () => {
  const S = F.createSession();
  S.land(L({ spins: 360 })); S.land(L({ spins: 540 })); const chain = S.chain; S.crash(); assert.equal(S.mult, 1); assert.equal(S.best.pts, chain);
  S.land(L({ spins: 360 })); S.land(L({ grade: 'unsicher', spins: 720 })); assert.equal(S.mult, 1, 'wackelig beendet');
  S.land(L({ spins: 180 })); S.tick(3, false); S.tick(3, false); assert.equal(S.mult, 1.5, 'Luft zählt nicht');
  S.tick(F.COMBO.window + 0.1, true); assert.equal(S.mult, 1, 'Pause am Boden');
});
test('Zeit: 90 Sekunden, danach keine Punkte mehr', () => {
  const S = F.createSession(); let over = false;
  for (let i = 0; i < 89 * 10; i++) over = S.tick(0.1) || over; assert.equal(over, false);
  for (let i = 0; i < 20; i++) over = S.tick(0.1) || over; assert.equal(over, true); assert.equal(S.land(L({ spins: 720 })), null);
  const sum = S.finish(); assert.equal(sum.score, 0);
});
test('Ränge, Fortschritt und Freischaltungen', () => {
  assert.equal(F.RANKS.length, 7); assert.equal(F.RANKS[0].name, 'Bronze'); assert.equal(F.RANKS[6].name, 'Legende');
  for (let i = 1; i < F.RANKS.length; i++) assert.ok(F.RANKS[i].min > F.RANKS[i - 1].min);
  assert.equal(F.rankIndex(0), 0); assert.equal(F.rankIndex(4999), 0); assert.equal(F.rankIndex(5000), 1); assert.equal(F.rankIndex(1e7), 6);
  const p = F.rankProgress(8500); assert.equal(p.next.name, 'Gold'); assert.equal(p.need, 3500); assert.ok(p.p > 0.4 && p.p < 0.6);
  assert.equal(F.rankProgress(200000).next, null);
  assert.equal(F.unlockRank('pattern', 'strahlen'), 2); assert.equal(F.unlockRank('pattern', 'streifen'), 0);
});
test('Profile: anlegen, umbenennen, wechseln, löschen, speichern, laden', () => {
  const M = mem(); let st = F.loadFS(M);
  assert.equal(st.profiles.length, 1); assert.equal(st.v, F.FS_VERSION);
  st = F.addProfile(st, 'Mia'); st = F.addProfile(st, 'Mia'); assert.deepEqual(st.profiles.map((p) => p.name), ['Spieler 1', 'Mia', 'Mia 2']);
  st = F.renameProfile(st, st.active, 'Ben'); assert.equal(F.activeProfile(st).name, 'Ben');
  st = F.selectProfile(st, st.profiles[0].id); assert.equal(F.activeProfile(st).name, 'Spieler 1');
  st = F.removeProfile(st, st.profiles[2].id); assert.equal(st.profiles.length, 2);
  F.saveFS(st, M); const st2 = F.loadFS(M); assert.deepEqual(st2, st);
  let one = F.loadFS(mem()); one = F.removeProfile(one, one.profiles[0].id); assert.equal(one.profiles.length, 1, 'mindestens ein Profil');
});
test('Speicher wird geprüft: kaputte, manipulierte oder fremde Daten', () => {
  assert.equal(F.loadFS(mem({ [F.FS_KEY]: '{kaputt' })).profiles.length, 1);
  const bad = { v: 1, active: 'zz', profiles: [{ id: 'a', name: '<b>Hack</b>' + 'x'.repeat(50), best: -5, runs: [{ score: 'viel' }, { score: 5e9 }, ...Array(30).fill({ score: 10 })], stats: { runs: 'NaN', tricks: 3.7 } }, ...Array(20).fill({ name: 'P' })], ext: [{ name: 'X', score: 99999, rank: 0 }] };
  const st = F.loadFS(mem({ [F.FS_KEY]: JSON.stringify(bad) }));
  assert.equal(st.profiles.length, F.LIMITS.profiles); assert.ok(!st.profiles[0].name.includes('<')); assert.ok(st.profiles[0].name.length <= F.LIMITS.name);
  assert.equal(st.profiles[0].runs.length, F.LIMITS.runs); assert.equal(st.profiles[0].best, F.LIMITS.score); assert.equal(st.profiles[0].stats.runs, 0); assert.equal(st.profiles[0].stats.tricks, 4);
  assert.equal(st.active, st.profiles[0].id); assert.equal(st.ext[0].rank, F.rankIndex(99999), 'Rang wird aus den Punkten neu berechnet');
  // die anderen Spielstände bleiben unberührt
  const M = mem({ 'whiteout-boards': '{"v":1}', 'gipfelrausch-best': '1234' }); F.saveFS(F.loadFS(M), M);
  assert.equal(M.getItem('whiteout-boards'), '{"v":1}'); assert.equal(M.getItem('gipfelrausch-best'), '1234');
});
test('Läufe eintragen: Top 10, Rekord, Rangaufstieg, Statistik, lokale Bestenliste', () => {
  let st = F.loadFS(mem()); st = F.addProfile(st, 'Mia');
  const run = (score) => ({ score, combo: Math.round(score / 3), tricks: 9, perfekt: 4, sauber: 3, unsicher: 1, crashes: 1, rails: 2, flips: 1, maxSpin: 720, bestTrick: { name: '720', pts: 1500 } });
  let r = F.recordRun(st, run(6000), '2026-12-01'); st = r.st;
  assert.equal(r.newBest, true); assert.equal(r.rankBefore, 0); assert.equal(r.rankAfter, 1); assert.equal(r.place, 1);
  for (let i = 0; i < 12; i++) st = F.recordRun(st, run(1000 + i * 100), '2026-12-02').st;
  const p = F.activeProfile(st); assert.equal(p.runs.length, 10); assert.equal(p.runs[0].score, 6000); assert.equal(p.best, 6000);
  assert.equal(p.stats.runs, 13); assert.equal(p.stats.crashes, 13); assert.equal(p.stats.bestCombo, 2000); assert.equal(p.stats.bestTrick, '720');
  st = F.selectProfile(st, st.profiles[0].id); r = F.recordRun(st, run(9000)); st = r.st;
  assert.equal(r.place, 1); assert.equal(r.of, 2);
  const lb = F.leaderboard(st); assert.deepEqual(lb.map((x) => x.score), [9000, 6000]); assert.ok(lb.every((x) => !x.ext));
});
test('Ergebnis-Code: kopieren, importieren, getrennt und als extern markiert', () => {
  const code = F.encodeResult({ name: 'Jonas', score: 26500, combo: 9100, date: '2026-12-20' });
  const d = F.decodeResult(code); assert.equal(d.ok, true);
  assert.deepEqual([d.entry.name, d.entry.score, d.entry.rank, d.entry.combo, d.entry.date, d.entry.ext], ['Jonas', 26500, 3, 9100, '2026-12-20', true]);
  for (const bad of ['', 'hallo', code.slice(0, -2), code.replace('WFS1', 'WFS2'), `${code.slice(0, 12)}A${code.slice(13)}`]) assert.equal(F.decodeResult(bad).ok, false, bad);
  // Rang passt nicht zu den Punkten -> abgelehnt (auch mit gültiger Prüfsumme)
  const forged = (() => { const body = btoa(JSON.stringify(['X', 100, 6, 0, '2026-12-20'])).replace(/=+$/, ''); return `WFS1-${body}-0000000`; })();
  assert.equal(F.decodeResult(forged).ok, false);
  let st = F.loadFS(mem()); const r = F.importResult(st, `  ${code}\n`); assert.equal(r.ok, true); st = r.st;
  assert.equal(st.ext.length, 1); assert.equal(F.activeProfile(st).best, 0, 'eigener Fortschritt bleibt unberührt');
  assert.equal(F.importResult(st, code).ok, false, 'doppelt');
  assert.equal(F.leaderboard(st).length, 1); assert.equal(F.externalBoard(st)[0].name, 'Jonas');
  st = F.recordRun(st, { score: 4000, combo: 100, tricks: 3 }, '2026-12-21').st;
  const own = F.encodeResult({ name: 'Spieler 1', score: 4000, combo: 100, date: '2026-12-21' });
  assert.equal(F.importResult(st, own).ok, false, 'eigenes Ergebnis wird nicht als extern importiert');
  st = F.removeImport(st, st.ext[0].id); assert.equal(st.ext.length, 0);
});
test('Freestyle-Park liegt hinter dem Ziel, die Abfahrt bleibt gleich', () => {
  assert.ok(T.FS.s0 > T.END + 400);
  const p = T.pathById('fs-kicker'); assert.ok(p && T.pathById('fs-jib') && T.pathById('fs-duene'));
  // der Park fällt durchgehend ab (Start bis Halfpipe-Ende), kein Loch, keine Wand
  let prev = T.groundH(T.pathX(p, T.FS.start), -T.FS.start);
  for (let s = T.FS.start + 10; s <= T.FS.lap; s += 10) { const h = T.groundH(T.pathX(p, s), -s); assert.ok(h < prev + 6.5, `s ${s}`); assert.ok(prev - h < 12, `s ${s}`); prev = h; }
  assert.ok(T.groundH(T.pathX(p, T.FS.start), -T.FS.start) - T.groundH(T.pathX(p, T.FS.lap), -T.FS.lap) > 80);
  // Kamm zwischen Ziel und Park: von der Abfahrt aus verdeckt
  assert.ok(T.groundH(T.center(4520), -4520) > T.groundH(T.center(T.END), -T.END) + 40);
  // Halfpipe: Wände höher als der Boden
  const s = 5040, x = T.pathX(p, s); assert.ok(T.groundH(x + 9, -s) - T.groundH(x, -s) > 3.5);
  // Rails im Park, alle in Fahrtrichtung, knapp über dem Sand
  const R = T.rails().filter((r) => !r.log); assert.equal(R.length, 4);
  for (const r of R) { const g = T.groundH(r.x, r.z0); assert.ok(r.y0 - g > 0.2 && r.y0 - g < 0.8); assert.ok(r.z1 < r.z0); }
});
test('Im Park: Spieler fährt los, springt über Kicker und rutscht über Rails (echte Physik)', () => {
  const P = createPlayer('board'), w = { colliders: () => [] }, inp = { steer: 0, jump: false, spinImp: 0, flipImp: 0 };
  for (const [id, s0, s1] of [['fs-kicker', T.FS.start, 4860], ['fs-jib', 4590, 4720]]) {
    P.placeAt(pose(T.pathById(id), s0), T.FS.v0); let air = 0, rails = 0, crash = 0;
    for (let i = 0; i < 120 * 40 && -P.z < s1; i++) {
      const s = -P.z, tx = T.pathX(T.pathById(id), s + 12), want = Math.atan2(-(tx - P.x), 12), dw = Math.atan2(Math.sin(P.yaw - want), Math.cos(P.yaw - want));
      inp.steer = P.ground ? Math.max(-1, Math.min(1, dw * 2.2)) : 0;
      P.step(1 / 120, inp, w);
      for (const e of P.events.splice(0)) { if (e.t === 'land' && e.air > 0.6) air++; if (e.t === 'rail') rails++; if (e.t === 'crash') crash++; if (e.t === 'respawn') P.respawn(); }
    }
    assert.ok(-P.z >= s1, `${id} kommt durch (${(-P.z).toFixed(0)})`); assert.equal(crash, 0, id);
    if (id === 'fs-kicker') assert.ok(air >= 3, `Sprünge ${air}`); else assert.ok(rails >= 2, `Rails ${rails}`);
  }
});
