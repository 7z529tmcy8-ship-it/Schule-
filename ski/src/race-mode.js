// Rennmodus im Spiel (nur Sahara): Menü-Auswahl, Startaufstellung mit Countdown, Bots zeichnen, Geist der Bestzeit,
// Platzierung im HUD, Start- und Zielbogen, Ergebnisliste. Die Rennlogik selbst steckt in race.js (getestet).
import * as THREE from 'three';
import { createRace, RACE, LEVELS, raceX, PADS, PAD } from './race.js';
import { createRider } from './rider.js';
import { createMotoRider } from './moto-rider.js';
import { heightAt } from './terrain.js';
import { boxG, propMat } from './world.js';

const KEY = 'whiteout-race', fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
const load = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* egal */ } };

export function createRaceMode({ scene, world, $, popup, onMode }) {
  const opt = { on: false, fs: false, level: 'mittel', ghost: true, tight: true, ...load(KEY, {}) };
  let race = null, count = 0, botRiders = [], ghostRider = null, ghost = null, rec = [], recT = 0, gear = 'board', riderGear = null;
  const gP = { x: 0, y: 0, z: 0, yaw: 0, ground: true, crash: 0, speed: 14, steerS: 0, tuck: 0.3, landDip: 0, air: 0, flip: 0, brake: 0, rail: null, two: true, skidVis: 0, crashSpin: [0, 0, 0], gearKey: 'board', wheelie: 0, gas: 0, pose: 0, poseT: 0, steerS: 0 };

  // ---------- Start- und Zielbogen (zwei Pfosten, Banner mit Schrift)
  function arch(s, text, color) {
    const x = raceX(s), w = 34, y0 = heightAt(x, -s), g = new THREE.Group(), pole = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.6 });
    for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 8, 8), pole); m.position.set(x + sd * w / 2, heightAt(x + sd * w / 2, -s) + 4, -s); m.castShadow = true; g.add(m); }
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const k = c.getContext('2d');
    k.fillStyle = color; k.fillRect(0, 0, 1024, 128); k.fillStyle = '#fff'; k.font = 'bold 92px system-ui, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle';
    for (let i = 0; i < 1024; i += 64) { k.fillStyle = (i / 64) % 2 ? '#111' : '#fff'; k.fillRect(i, 0, 32, 10); k.fillRect(i + 32, 118, 32, 10); }
    k.fillStyle = '#fff'; k.fillText(text, 512, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.6), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 }));
    ban.position.set(x, Math.max(heightAt(x - w / 2, -s), heightAt(x + w / 2, -s), y0) + 7, -s); g.add(ban);
    g.visible = false; scene.add(g); return g;
  }
  // Fern-Ansicht: einfache Blockfiguren für alle Gegner und den Geist zusammen in 3 Zeichenaufrufen
  const FAR = 40, NF = 4, mkI = (g) => { const m = new THREE.InstancedMesh(g, propMat, NF); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const farBoard = mkI(boxG(0.32, 0.06, 1.5, 0x1d2b44)), farBody = mkI(boxG(0.44, 1.25, 0.3, 0xffffff, 0, 0.16)), farHead = mkI(boxG(0.3, 0.3, 0.3, 0xe6dfd1, 0, 1.55));
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), yAx = new THREE.Vector3(0, 1, 0), c4 = new THREE.Color();
  function farDraw(list) {
    let n = 0;
    for (const [P, col] of list) { q4.setFromAxisAngle(yAx, P.yaw); m4.compose(v4.set(P.x, P.y, P.z), q4, one); farBoard.setMatrixAt(n, m4); farBody.setMatrixAt(n, m4); farHead.setMatrixAt(n, m4); farBody.setColorAt(n, c4.set(col)); n++; }
    for (const m of [farBoard, farBody, farHead]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    if (farBody.instanceColor) farBody.instanceColor.needsUpdate = true;
  }
  // ---------- Boost-Pads: flache leuchtende Platten mit Pfeilen, dem Gelände angeschmiegt, ein Zeichenaufruf
  const padMesh = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const k = c.getContext('2d');
    k.fillStyle = '#ff6a1a'; k.fillRect(0, 0, 64, 128); k.fillStyle = '#ffe08a';
    for (const y of [10, 74]) { k.beginPath(); k.moveTo(32, y); k.lineTo(58, y + 30); k.lineTo(46, y + 30); k.lineTo(32, y + 16); k.lineTo(18, y + 30); k.lineTo(6, y + 30); k.closePath(); k.fill(); }
    k.fillStyle = '#c23a10'; k.fillRect(0, 0, 4, 128); k.fillRect(60, 0, 4, 128);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 2);
    const NX = 3, NZ = 6, pos = [], uv = [], idx = [];
    PADS.forEach((p, n) => {
      const b = pos.length / 3;
      for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
        const x = p.x + (i / NX - 0.5) * PAD.wid, s = p.s + (0.5 - j / NZ) * PAD.len;
        pos.push(x, heightAt(x, -s) + 0.07, -s); uv.push(i / NX, 1 - j / NZ);   // Pfeilspitzen zeigen in Fahrtrichtung
      }
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = b + j * (NX + 1) + i; idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); }
      void n;
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xff5a10, emissiveIntensity: 0.85, emissiveMap: tex, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.visible = false; m.receiveShadow = true; scene.add(m); return m;
  })();
  const arches = [arch(RACE.start + 45, 'START', '#c9472f'), arch(RACE.finish, 'ZIEL', '#2f7fa8')];   // Startbogen kurz vor dem Feld (alle fahren drunter durch)

  // ---------- Menü: Modus, Stufe, Geist
  function menu() {
    const row = $('raceRow'), modes = $('modes'); if (!row || !modes) return;
    const seg = (key, list) => `<div class="seg">${list.map(([v, n]) => `<button data-${key}="${v}">${n}</button>`).join('')}</div>`;
    modes.innerHTML = `<button class="mn-mode" data-rm="0"><b>Freie Abfahrt</b><small>Tricks, Punkte, eigene Linien</small></button>`
      + `<button class="mn-mode" data-rm="1"><b>Rennen</b><small>Gegen 3 Fahrer bis zur Oase</small></button>`
      + `<button class="mn-mode" data-rm="2"><b>Desert Freestyle</b><small>Red Dunes: Canyon, Grat, Brücken und Arena, nur Punkte zählen</small></button>`
      + `<button class="mn-mode" data-rm="3"><b>Geisterjagd</b><small>Im Liegen mit dem Gewehr: triff El Silbón, bevor er durch ist</small></button>`
      + `<button class="mn-mode mn-wide" data-rm="4"><b>Geistersturm</b><small>Maschinenpistole mit Leuchtspur, drei Silbóns gleichzeitig, 90 Sekunden</small></button>`;
    row.innerHTML = `<div class="mn-set"><span>Gegner</span>${seg('rl', Object.entries(LEVELS).map(([k, L]) => [k, L.name]))}</div>`
      + `<div class="mn-set"><span>Feld</span>${seg('rt', [[1, 'Eng'], [0, 'Normal']])}</div>`
      + `<div class="mn-set"><span>Geist</span>${seg('rg', [[1, 'An'], [0, 'Aus']])}</div><div class="race-best" id="raceBest"></div>`;
    const all = (sel) => [...modes.querySelectorAll(sel), ...row.querySelectorAll(sel)];
    const sync = () => {
      const mode = opt.storm ? 4 : opt.hunt ? 3 : opt.fs ? 2 : opt.on ? 1 : 0;
      all('[data-rm]').forEach((b) => b.classList.toggle('on', +b.dataset.rm === mode));
      all('[data-rl]').forEach((b) => b.classList.toggle('on', b.dataset.rl === opt.level));
      all('[data-rg]').forEach((b) => b.classList.toggle('on', +b.dataset.rg === (opt.ghost ? 1 : 0)));
      all('[data-rt]').forEach((b) => b.classList.toggle('on', +b.dataset.rt === (opt.tight ? 1 : 0)));
      row.hidden = mode !== 1; onMode?.(mode);
      const b = load(`${KEY}-best-${opt.level}${gs()}`, null); $('raceBest').textContent = mode === 1 && b ? `Bestzeit ${LEVELS[opt.level].name}: ${fmt(b)}` : '';
      $('btnStart').textContent = mode === 4 ? 'Sturm starten' : mode === 3 ? 'Jagd starten' : mode === 2 ? 'Freestyle starten' : mode === 1 ? 'Rennen starten' : 'Abfahrt starten';
      save(KEY, opt);
    };
    all('[data-rm]').forEach((b) => b.addEventListener('click', () => { opt.on = b.dataset.rm === '1'; opt.fs = b.dataset.rm === '2'; opt.hunt = b.dataset.rm === '3'; opt.storm = b.dataset.rm === '4'; sync(); }));
    all('[data-rl]').forEach((b) => b.addEventListener('click', () => { opt.level = b.dataset.rl; sync(); }));
    all('[data-rg]').forEach((b) => b.addEventListener('click', () => { opt.ghost = b.dataset.rg === '1'; sync(); }));
    all('[data-rt]').forEach((b) => b.addEventListener('click', () => { opt.tight = b.dataset.rt === '1'; sync(); }));
    syncFn = sync; sync();
  }
  let syncFn = null;
  /** Bestzeiten und Geist getrennt je Fahrzeug (Sandboard behält die alten Schlüssel) */
  const gs = () => (gear === 'moto' ? '-moto' : '');
  const M = {
    /** Fahrzeug für das nächste Rennen (Bots fahren dasselbe) */
    setGear(g) { gear = g; syncFn?.(); },
    menu,
    get freestyle() { return opt.fs && !opt.hunt && !opt.storm; },
    get hunt() { return !!opt.hunt && !opt.storm; },
    get storm() { return !!opt.storm; },
    get enabled() { return opt.on && !opt.fs && !opt.hunt && !opt.storm; },
    get active() { return !!race; },
    get race() { return race; },
    /** neues Rennen: Aufstellung, Countdown, Bots, Geist */
    begin(P) {
      race = createRace({ level: opt.level, world, tight: opt.tight, gear }); race.playerStart(P); count = 3.4; rec = []; recT = 0;
      if (riderGear !== gear) { for (const r of botRiders) { r.visible = false; scene.remove(r.root); } botRiders = []; if (ghostRider) { scene.remove(ghostRider.root); ghostRider = null; } riderGear = gear; }
      const mk = gear === 'moto' ? createMotoRider : createRider;
      if (!botRiders.length) botRiders = race.bots.map((b, i) => { const r = mk(scene, { jacket: b.color, num: i + 2 }); r.reset(); return r; });
      botRiders.forEach((r) => { r.visible = true; r.reset(); });
      ghost = opt.ghost ? load(`${KEY}-ghost-${opt.level}${gs()}`, null) : null;
      if (ghost && !ghostRider) { ghostRider = mk(scene, { jacket: 0xffffff }); ghostRider.makeGhost(); }
      if (ghostRider) ghostRider.visible = !!ghost;
      for (const a of arches) a.visible = true;
      padMesh.visible = true;
      if (!$('racePos')) { const d = document.createElement('div'); d.id = 'racePos'; d.className = 'race-pos'; $('hud').append(d); }
      $('racePos').hidden = false; $('btnTop').hidden = true; $('lives').hidden = true;
      popup('3', LEVELS[opt.level].name, 'big');
    },
    /** Countdown läuft: Spieler und Bots warten */
    frozen() { return !!race && !race.started; },
    stepBots(dt) { if (race) race.step(dt); },
    /** Boost-Pads für den Spieler; true, wenn gerade eins ausgelöst wurde */
    padStep(P, dt) { return race ? race.playerStep(P, dt) : false; },
    /** 0..1, solange der Boost des Spielers läuft (für das Sichtfeld) */
    get boost() { return race ? Math.max(0, Math.min(1, race.playerPad.boost / PAD.time * 1.5)) : 0; },
    /** einmal pro Bild: Countdown, Geist aufnehmen, Platzierung anzeigen. Gibt 'finish' zurück, wenn der Spieler ankommt */
    update(dt, P) {
      if (!race) return null;
      if (!race.started) {
        const before = Math.ceil(count); count -= dt; const now = Math.ceil(count);
        if (now !== before && now > 0) popup(String(now), '', 'big');
        if (count <= 0) { race.started = true; popup('Los!', RACE.name, 'big'); }
        $('racePos').innerHTML = `<b>Start</b><span>${race.bots.length + 1} Fahrer</span>`;
        return null;
      }
      recT += dt; if (recT >= 0.1) { recT -= 0.1; rec.push(+P.x.toFixed(2), +P.y.toFixed(2), +P.z.toFixed(2), +P.yaw.toFixed(3)); }
      const st = race.standings(P), pos = st.findIndex((e) => e.you) + 1, ahead = st[pos - 2], me = st[pos - 1];
      const gap = ahead ? `${ahead.name} +${Math.max(0, ahead.s - me.s).toFixed(0)} m` : 'Führung';
      $('racePos').innerHTML = `<b>Platz ${pos}/${st.length}</b><span>${fmt(race.t)} · ${gap}</span>`;
      if (race.checkPlayer(P)) return 'finish';
      return null;
    },
    /** Bots und Geist zeichnen */
    render(dt, cam) {
      if (!race) return;
      padMesh.material.map.offset.y -= dt * 1.6;
      // Leistung: weit entfernte Gegner ausblenden, nur nahe werfen Schatten
      const far = [];
      race.bots.forEach((b, i) => { const r = botRiders[i], d = cam ? Math.hypot(b.P.x - cam.x, b.P.z - cam.z) : 0; r.visible = d < FAR; if (!r.visible) { if (d < 400) far.push([b.P, b.color]); return; } r.setShadow(d < 35); r.update(dt, b.P); });
      farDraw(far);
      if (ghost && ghostRider) {
        const f = race.t * 10, i = Math.min(Math.floor(f), ghost.length / 4 - 2), k = Math.min(1, f - i);
        if (i >= 0) { const a = i * 4, b = a + 4, L = (u, v) => u + (v - u) * k; gP.x = L(ghost[a], ghost[b]); gP.y = L(ghost[a + 1], ghost[b + 1]); gP.z = L(ghost[a + 2], ghost[b + 2]); gP.yaw = L(ghost[a + 3], ghost[b + 3]); ghostRider.update(dt, gP); }
        ghostRider.visible = race.started && (!cam || Math.hypot(gP.x - cam.x, gP.z - cam.z) < 160);
      }
    },
    /** Ergebnis speichern (Bestzeit, Geist) und als Liste zurückgeben */
    results(P) {
      const t = race.playerTime, key = `${KEY}-best-${opt.level}${gs()}`, old = load(key, null), nb = !old || t < old;
      if (nb) { save(key, t); save(`${KEY}-ghost-${opt.level}${gs()}`, rec); }
      const rows = [{ name: 'Du', t, you: true }, ...race.bots.map((b) => ({ name: b.name, t: race.eta(b), est: !b.done }))].sort((a, b) => a.t - b.t);
      return { place: rows.findIndex((r) => r.you) + 1, rows, newBest: nb, old, level: LEVELS[opt.level].name, total: rows.length };
    },
    /** Rennen beenden (Menü/Ende): Bots, Geist und Bögen ausblenden */
    stop() {
      race = null; botRiders.forEach((r) => { r.visible = false; }); farDraw([]); if (ghostRider) ghostRider.visible = false; for (const a of arches) a.visible = false; padMesh.visible = false;
      if ($('racePos')) $('racePos').hidden = true; $('btnTop').hidden = false;
    },
    fmt,
  };
  return M;
}
