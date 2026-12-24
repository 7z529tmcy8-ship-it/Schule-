// Surfmodus (Wellenlabor): eine einzelne Welle muss lange, kontrolliert und mit Sprüngen reitbar sein.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWaveField } from '../src/wave.js';
import { createSurfer, SURF } from '../src/surf.js';

const H = SURF.step;
// Bot wie ein geübter Spieler: hält die obere Flanke, carvt im Rhythmus
function pocket(P, F, tt, noStall = true) {
  const I = F.info(P.x, P.z, P.t), want = SURF.pocket * I.Lf, dir = Math.sign(P.vx || 1), fz = -Math.cos(P.yaw);
  // Abstand zur Bruchstelle: zu weit voraus -> abbremsen (hoch an die Lippe stallen), damit die steile Pocket nah bleibt
  const fr = I.w ? F.breakX(I.w.i, P.t) : null, ahead = fr == null ? 0 : I.w.bDir * (P.x - fr) * (dir === I.w.bDir ? 1 : -1), stall = noStall ? 0 : Math.max(0, Math.min(1, (ahead - 22) / 12));
  const err = (I.xi - want) / Math.max(1, I.Lf * 0.5), target = Math.max(-0.6, Math.min(1, 0.45 - 0.9 * err + 0.35 * Math.sin(tt * 1.2 * 2 * Math.PI) - 0.9 * stall));
  return Math.max(-0.9, Math.min(0.9, (target - Math.asin(Math.max(-1, Math.min(1, fz)))) * 3 * dir));
}
function run(P, sec, ctl) { const ev = []; for (let k = 0; k < sec / H; k++) { P.step(H, { steer: ctl ? ctl(k * H) : 0 }); ev.push(...P.events.splice(0)); } return ev; }

test('Wellen: asymmetrisch (kurze steile Flanke, langer Rücken) und jede anders', () => {
  const F = createWaveField(), seen = new Set();
  for (let i = 2; i < 12; i++) {
    const w = F.wave(i), L = F.localAt(i, 0, w.t0 + 30);
    assert.ok(L.Lf < L.Lb * 0.6, `Welle ${i}: Flanke ${L.Lf} nicht kürzer als Rücken ${L.Lb}`);
    // Flanke steiler als Rücken
    const front = F.height(0, L.zc + 0.5, w.t0 + 30) - F.height(0, L.zc + 2.5, w.t0 + 30), back = F.height(0, L.zc - 0.5, w.t0 + 30) - F.height(0, L.zc - 2.5, w.t0 + 30);
    assert.ok(front > back * 2.5, `Welle ${i}: Flanke ${front.toFixed(2)} vs Rücken ${back.toFixed(2)}`);
    seen.add([w.A, w.fK, w.lip, w.Lb].map((v) => v.toFixed(2)).join());
  }
  assert.equal(seen.size, 10);
});

test('Wellen verschwinden nie plötzlich und ändern die Form nur stetig', () => {
  const F = createWaveField(); let maxDh = 0;
  for (let t = 20; t < 140; t += 0.5) for (let x = -60; x <= 60; x += 15) for (let z = -100; z <= 400; z += 1.5) {
    const d = Math.abs(F.height(x, z, t + H) - F.height(x, z, t)); if (d > maxDh) maxDh = d;
  }
  // in 1/120 s hebt/senkt sich das Wasser höchstens um wenige Zentimeter (Laufgeschwindigkeit × Steigung)
  assert.ok(maxDh < 0.08, `Sprung ${maxDh.toFixed(3)} m in einem Schritt`);
  // Amplitude einer Welle ändert sich nur langsam (höchstens 0,4 m/s, auch beim Aufsteilen vor der Bruchstelle)
  for (let i = 1; i < 10; i++) { const w = F.wave(i); let prev = null; for (let a = 0; a < w.life; a += 0.25) { const A = F.localAt(i, 0, w.t0 + a).A; if (prev != null) assert.ok(Math.abs(A - prev) < 0.1, `Welle ${i} springt bei ${a}s (${(A - prev).toFixed(3)})`); prev = A; } }
});

test('Eine Welle lange reiten: Tempo bleibt, Fahrer bleibt auf der Flanke', () => {
  const F = createWaveField(), P = createSurfer(F); P.placeAt(0, 60);
  const ev = run(P, 45, null);
  assert.ok(P.rideT > 40, `nur ${P.rideT.toFixed(1)} s auf der Flanke`);
  assert.ok(P.speed > 9, `Tempo ${P.speed.toFixed(1)}`);
  assert.ok(!ev.some((e) => e.t === 'crash' || e.t === 'newWave'));
});

test('Geschicktes Carven in der Pocket baut mehr Tempo auf als nur Trimmen', () => {
  // reine Carving-Wirkung: Welle ohne Brechen (sonst setzt der gute Fahrer das Tempo in Vorsprung um, siehe nächster Test)
  const mean = (ctl) => { const F = createWaveField({ breaking: false }), P = createSurfer(F); P.placeAt(0, 60); let s = 0, n = 0; for (let k = 0; k < 40 / H; k++) { P.step(H, { steer: ctl ? ctl(P, F, k * H) : 0 }); if (k * H > 5) { s += P.speed; n++; } } return { v: s / n, ride: P.rideT }; };
  const trim = mean(null), skill = mean(pocket);
  assert.ok(skill.v > trim.v * 1.15, `Carven ${skill.v.toFixed(1)} vs Trimmen ${trim.v.toFixed(1)}`);
  assert.ok(skill.ride > 35);
});

test('Brechende Welle: wer carvt, hält mehr Vorsprung vor der Bruchstelle als wer nur trimmt', () => {
  for (const seed of [7, 3, 11]) {
    const lead = (ctl) => { const F = createWaveField({ seed }), P = createSurfer(F); P.placeAt(0, 60); let d = 0, n = 0; const ev = [];
      for (let k = 0; k < 40 / H; k++) { P.step(H, { steer: ctl ? ctl(P, F, k * H, true) : 0 }); ev.push(...P.events.splice(0)); const i = P.wave?.i, f = i != null ? F.breakX(i, P.t) : null; if (k * H > 10 && f != null) { d += F.wave(i).bDir * (P.x - f); n++; } }
      return { d: d / Math.max(1, n), ride: P.rideT, bad: ev.filter((e) => e.t === 'crash' || e.t === 'newWave').length }; };
    const trim = lead(null), skill = lead(pocket);
    assert.ok(skill.d > trim.d + 15, `Seed ${seed}: Vorsprung ${skill.d.toFixed(0)} m vs ${trim.d.toFixed(0)} m`);
    assert.ok(trim.d > 15 && skill.ride > 35 && skill.bad === 0, `Seed ${seed}: ${JSON.stringify({ trim, skill })}`);
  }
});

test('Kurven: Cutbacks zurück zur Bruchstelle und wieder weg, ohne die Welle zu verlieren', () => {
  const F = createWaveField(), P = createSurfer(F); P.placeAt(0, 60);
  let flips = 0, last = Math.sign(P.vx), mode = 0, mt = 0, dir0 = Math.sign(P.vx); const ev = [];
  for (let k = 0; k < 45 / H; k++) {
    mt += H; let steer;
    if (mode === 0) { steer = pocket(P, F, k * H); if (mt > 5) { mode = 1; mt = 0; } }
    else if (mode === 1) { steer = dir0; if (Math.sign(P.vx) === -dir0 && Math.abs(P.vx) > 3 || mt > 2.5) { mode = 2; mt = 0; } }   // hart zurück Richtung Bruchstelle
    else { steer = -dir0; if (Math.sign(P.vx) === dir0 && Math.abs(P.vx) > 3 || mt > 2.5) { mode = 0; mt = 0; } }                  // und wieder raus aufs offene Stück
    P.step(H, { steer }); ev.push(...P.events.splice(0));
    const s = Math.sign(P.vx); if (s !== last && Math.abs(P.vx) > 2) { flips++; last = s; }
  }
  assert.ok(flips >= 6, `nur ${flips} Richtungswechsel`);
  assert.ok(P.rideT > 35, `nur ${P.rideT.toFixed(1)} s auf der Welle`);
  assert.ok(!ev.some((e) => e.t === 'crash'), JSON.stringify(ev.find((e) => e.t === 'crash')));
});

test('Brechende Welle: Bruchstelle läuft stetig, wer in sie hineinfährt, wird erwischt', () => {
  const F = createWaveField(); let prev = null;
  for (let i = 2; i < 8; i++) { const w = F.wave(i); for (let a = w.bA; a < w.bA + 30; a += 0.5) { const f = F.breakX(i, w.t0 + a); if (prev != null) assert.ok(Math.abs(f - prev) <= w.vp * 0.5 + 1e-6); prev = f; } prev = null; }
  // gegen die Laufrichtung der Bruchstelle fahren und nicht ausweichen -> Wipeout durch das Weißwasser
  const P = createSurfer(F); P.placeAt(0, 60); const i = P.wave.i, w = F.wave(i);
  P.yaw += Math.PI; P.vx = -P.vx; const ev = run(P, 20, null);
  assert.ok(ev.some((e) => e.t === 'crash' && /Lippe/.test(e.why)) || F.brokenAt(i, P.x, P.t) > 0.5 || P.wave?.i !== i, 'nicht erwischt');
  void w;
});

test('Absprung von der Lippe und zuverlässige Landung', () => {
  for (const seed of [7, 3, 11]) {
    const F = createWaveField({ seed }), P = createSurfer(F); P.placeAt(0, 60);
    let phase = 'pocket', pt = 0; const ev = [];
    for (let k = 0; k < 80 / H; k++) {
      pt += H; let steer = 0;
      // geübter Spieler: springt nur mit genug Vorsprung vor der Bruchstelle (ein Lippen-Hit kostet Fahrt entlang des Kamms)
      const fr = P.wave ? F.breakX(P.wave.i, P.t) : null, lead = fr == null ? 99 : P.wave.bDir * (P.x - fr);
      if (phase === 'pocket') { steer = pocket(P, F, k * H); if (pt > 4 && lead > 22) { phase = 'up'; pt = 0; } }
      else if (phase === 'up') { const dir = Math.sign(P.vx || 1), cur = Math.asin(Math.max(-1, Math.min(1, -Math.cos(P.yaw)))); steer = Math.max(-1, Math.min(1, (-1.1 - cur) * 3 * dir)); if (!P.ground) { phase = 'air'; pt = 0; } if (pt > 2.5) { phase = 'pocket'; pt = 0; } }
      else if (P.ground) { phase = 'pocket'; pt = 0; }
      P.step(H, { steer }); ev.push(...P.events.splice(0));
    }
    const airs = ev.filter((e) => e.t === 'land' && e.air > 0.3), lost = ev.filter((e) => e.t === 'newWave').length;
    assert.ok(airs.length >= 5, `Seed ${seed}: nur ${airs.length} Sprünge`);
    assert.ok(!ev.some((e) => e.t === 'crash'), `Seed ${seed}: Sturz`);
    assert.ok(airs.every((e) => e.grade === 'perfekt' || e.grade === 'sauber'));
    assert.ok(lost <= 4, `Seed ${seed}: ${lost}× Welle verloren`);
  }
});

test('Sprung mit Drehung (360) wird gestanden', () => {
  const F = createWaveField(), P = createSurfer(F); P.placeAt(0, 60); run(P, 4, (t) => pocket(P, F, t));
  // hoch über die Flanke setzen, mit Wellentempo (wie nach einem großen Absprung)
  P.ground = false; P.air = 0.01; P.y += 3.5; P.vy = 4; P.fromFace = true; P.trickIn = 0; P.sinceIn = 9;
  const ev = []; let k = 0;
  for (; k < 6 / H && !ev.some((e) => e.t === 'land' || e.t === 'crash'); k++) { P.step(H, { spinImp: k < 30 ? 0.06 : 0 }); ev.push(...P.events.splice(0)); }
  const L = ev.find((e) => e.t === 'land'); assert.ok(L, JSON.stringify(ev)); assert.ok(L.spins >= 360, `nur ${L.spins}°`); assert.notEqual(L.grade, 'unsicher');
});

test('Kein dauerhaftes Steckenbleiben im Wellental', () => {
  const F = createWaveField(), P = createSurfer(F); P.placeAt(0, 60);
  // ins Tal vor der Welle setzen, ohne Tempo
  const L = F.localAt(P.wave.i, 0, P.t); P.z = L.zc + L.Lf + 18; P.y = F.height(P.x, P.z, P.t); P.vx = 0.5; P.vz = 0; P.vy = 0; P.yaw = -Math.PI / 2;
  let lowRun = 0, worst = 0;
  for (let k = 0; k < 60 / H; k++) { P.step(H, { steer: 0 }); P.events.length = 0; if (P.onFace < 0.15) lowRun += H; else lowRun = 0; worst = Math.max(worst, lowRun); }
  assert.ok(worst < SURF.lostT + 1, `${worst.toFixed(1)} s ohne Welle`);
  assert.ok(P.rideT > 30, `nur ${P.rideT.toFixed(1)} s geritten`);
});

test('Fester Zeitschritt: Ergebnis hängt nicht von der Bildrate ab', () => {
  const sim = (fps) => { const F = createWaveField(), P = createSurfer(F); P.placeAt(0, 60); let steps = 0; for (let f = 0; f < 12 * fps; f++) steps += P.advance(1 / fps, { steer: Math.sin(f / fps) * 0.7 }); return { P, steps }; };
  // gleiche Lenkung pro Schritt nötig: Steuerung hier zeitabhängig -> über Schritte vergleichen
  const a = sim(30), b = sim(144), c = sim(60);
  for (const o of [b, c]) assert.ok(Math.abs(o.steps - a.steps) <= 1, `${o.steps} vs ${a.steps} Schritte`);
  const det = (fps) => { const F = createWaveField(), P = createSurfer(F); P.placeAt(0, 60); const inp = { steer: 0.4 }; for (let f = 0; f < 10 * fps; f++) P.advance(1 / fps, inp); return P; };
  const p30 = det(30), p144 = det(144);
  // gleiche Schrittzahl -> gleiche Bahn (Rest im Akkumulator höchstens ein Schritt)
  assert.ok(Math.abs(p30.x - p144.x) < 0.3 && Math.abs(p30.z - p144.z) < 0.3, `${p30.x},${p30.z} vs ${p144.x},${p144.z}`);
});

test('Landung rechnet mit der Geschwindigkeit relativ zur bewegten Oberfläche', () => {
  // gleiche Fall-Geschwindigkeit, gleiche Stelle auf der steigenden Flanke: wer mit der Welle mitfährt (vz = c), setzt
  // weich auf; wer gegenüber dem Grund stillsteht, dem kommt die Flanke entgegen -> härterer Aufprall
  const hit = (vz) => {
    const F = createWaveField(), P = createSurfer(F); P.placeAt(0, 60);
    const L = F.localAt(P.wave.i, 0, P.t); P.z = L.zc + 0.45 * L.Lf;
    P.y = F.height(P.x, P.z, P.t) + 0.25; P.vy = -2; P.vz = vz; P.vx = 6; P.ground = false; P.air = 0.5; P.fromFace = false; P.trickIn = 0;
    for (let k = 0; k < 400; k++) { P.step(H, {}); const e = P.events.find((q) => q.t === 'land'); if (e) return e.hard; }
    return null;
  };
  const withWave = hit(createWaveField().c), still = hit(0);
  assert.ok(withWave != null && still != null);
  assert.ok(still > withWave + 1.5, `stillstehend ${still.toFixed(2)} vs mitfahrend ${withWave.toFixed(2)} m/s`);
  assert.ok(withWave < 3, `mitfahrend ${withWave.toFixed(2)} m/s`);
});

// Neue Regressionen: Physik und Darstellung dürfen sich nicht voneinander lösen.
test('Render-Spalten stimmen mit der physikalischen Höhe überein', () => {
  const F = createWaveField(), n = 181, stride = 3, offset = 1;
  const h = new Float32Array(n * stride), foam = new Float32Array(n * stride), crest = new Float32Array(n * stride);
  for (const t of [0, 20, 60, 98, 144, 250]) for (const x of [-145, 0, 45, 250]) {
    const z0 = -160, dz = 3.8;
    F.sampleColumn(x, z0, dz, n, t, h, foam, offset, stride, crest);
    for (let j = 0; j < n; j++) {
      const k = offset + j * stride;
      assert.ok(Math.abs(h[k] - F.height(x, z0 + j * dz, t)) < 1e-5, `Höhe weicht ab an ${x}/${z0+j*dz}/${t}`);
      assert.ok(foam[k] >= 0 && foam[k] <= 1);
      assert.ok(crest[k] >= 0 && crest[k] <= 1);
    }
  }
});

test('Auch nach 38 s Trimmen steht oberhalb des Fahrers noch eine erkennbare, steile Wand', () => {
  const F = createWaveField(), P = createSurfer(F);
  P.placeAt(0, 60); run(P, 38, null);
  const w = F.info(P.x, P.z, P.t).w;
  assert.ok(w);
  const L = F.localAt(w.i, P.x, P.t);
  const rise = F.height(P.x, L.zc, P.t) - P.y;
  const steep = -F.grad(P.x, L.zc + 0.6, P.t)[1];
  assert.ok(rise > 1.0, `Wellenkamm nur ${rise.toFixed(2)} m über Fahrer`);
  assert.ok(steep > 0.55, `obere Flanke zu flach: ${steep.toFixed(2)}`);
});

test('Wellenauswahl: jede Welle ist reitbar, Größe passt zur Beschreibung, keine Sprünge in der Höhe', async () => {
  const { WAVE_PRESETS } = await import('../src/wave.js');
  for (const [k, W] of Object.entries(WAVE_PRESETS)) {
    const F = createWaveField({ preset: k }), P = createSurfer(F, W.surf || {}); P.placeAt(0, 60);
    const ev = run(P, 40, null);
    assert.ok(P.rideT > 35, `${k}: nur ${P.rideT.toFixed(1)} s`);
    assert.ok(!ev.some((e) => e.t === 'crash'), `${k}: Sturz`);
    for (let i = 2; i < 8; i++) { const w = F.wave(i); assert.ok(w.A >= W.A[0] - 1e-9 && w.A <= W.A[0] + W.A[1] + 1e-9, `${k}: Höhe ${w.A}`); }
    let maxDh = 0; for (let t = 30; t < 90; t += 1) for (let z = -200; z < 500; z += 2) maxDh = Math.max(maxDh, Math.abs(F.height(0, z, t + H) - F.height(0, z, t)));
    assert.ok(maxDh < 0.12, `${k}: ${maxDh.toFixed(3)} m pro Schritt`);
  }
});
