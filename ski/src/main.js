// WHITEOUT (Up!Studios) – Ski und Snowboard: Alpen-Skigebiet oder SAHARA SURF (Sandboarding von der Riesendüne ins Wüstental).
import * as THREE from 'three';
import { createWorld, createFarTerrain } from './world.js';
import { createScenery as alpenScenery } from './scenery.js';
import { createScenery as saharaScenery } from './scenery-sahara.js';
import { createScenery as weltScenery, NIGHT, LIGHTS } from './scenery-world.js';
import { DETAIL } from './world.js';
import { createLife } from './npc.js';
import { polyAt } from './scenery.js';
import { MAP, SAHARA, WELT } from './map.js';
import * as TW from './terrain-world.js';
import { THEME } from './theme.js';
import { zoneAt } from './terrain-sahara.js';
import { createSky } from './sky.js';
import { createPlayer } from './player.js';
import { createViewModel } from './viewmodel.js';
import { createRider } from './rider.js';
import { createSpray, createFlakes, createSpeedLines, createDrift } from './fx.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createTutorial } from './tutorial.js';
import { createTrails } from './trails.js';
import { createRaceMode } from './race-mode.js';
import { heightAt, pisteInfo, pathById, END, pose, axisX, regionAt, isGallery } from './terrain.js';

const $ = (id) => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.6 : 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = THEME.light.exposure; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false;
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(74, 1, 0.08, WELT ? 9000 : SAHARA ? 9000 : 4800);
const sky = createSky(scene); sky.setShadowSize(touch ? 1024 : 2048);
const scenery = (WELT ? weltScenery : SAHARA ? saharaScenery : alpenScenery)(scene), world = createWorld(scene, scenery.colliders); createFarTerrain(scene);
const vm = createViewModel(), spray = createSpray(scene), flakes = createFlakes(scene, THEME.flakes), drift = createDrift(scene, heightAt, THEME.driftN, SAHARA ? { color: THEME.drift, wind: 2.2, alpha: 1.5, lift: 0.6 } : {}), lines = createSpeedLines($('fx2d'));
const input = createInput($('touch')), audio = createAudio();
const rider = createRider(scene); rider.visible = false;
const life = WELT ? createLife(scene) : null;
const trails = createTrails(scene); trails.mesh?.material.uniforms.uC.value.set(THEME.trail); spray.mat.uniforms.uColor.value.set(THEME.spray);
const vib = (p) => { try { navigator.vibrate?.(p); } catch { /* nicht unterstützt */ } };
const tut = createTutorial($('tut'), () => { audio.trick(1); vib(20); });
// Sahara: Rennen gegen Bots (Modus im Menü wählbar)
const RM = SAHARA ? createRaceMode({ scene, world, $, popup: (...a) => popup(...a) }) : null;
let recent = [];

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); const k = renderer.getPixelRatio() * h / 900; spray.mat.uniforms.uScale.value = k; flakes.mat.uniforms.uScale.value = k * 0.35; drift.mat.uniforms.uScale.value = k * 0.5; }
addEventListener('resize', resize); resize();

// ---------- Spielstand
const BEST = 'gipfelrausch-best';
let best = 0; try { best = +localStorage.getItem(BEST) || 0; } catch { /* egal */ }
let gear = 'ski'; try { gear = localStorage.getItem('gipfelrausch-gear') || 'ski'; } catch { /* egal */ }
let camMode = 'tp'; try { camMode = localStorage.getItem('gipfelrausch-cam') || 'tp'; } catch { /* egal */ }
/** Verfolgerkamera nur beim Snowboard (Ski bleibt Ich-Perspektive) */
const thirdP = () => gear === 'board' && camMode === 'tp';
let P = null, state = 'menu', score = 0, lives = 3, combo = 1, comboT = 0, flash = 0, bestTrick = '', bestPts = 0, time = 0, shake = 0, runT = 0, lastPath = null, finished = false, runs = 0;
const PI = { d: 0, du: 0, w: 0, p: null };
const DIFF = THEME.diff;
let lastZone = null, lastRegion = null;
// Open World: entdeckte Startpunkte (Schnellreise), persönliche Rekorde
const FOUND = 'whiteout-welt-found', RECS = 'whiteout-rekorde';
let found = new Set(TW.STARTS.filter((o) => o.known).map((o) => o.id)); try { for (const id of JSON.parse(localStorage.getItem(FOUND) || '[]')) found.add(id); } catch { /* egal */ }
let recs = { speed: 0, air: 0, height: 0, dist: 0 }; try { recs = { ...recs, ...JSON.parse(localStorage.getItem(RECS) || '{}') }; } catch { /* egal */ }
const saveFound = () => { try { localStorage.setItem(FOUND, JSON.stringify([...found])); } catch { /* egal */ } };
const saveRecs = () => { try { localStorage.setItem(RECS, JSON.stringify(recs)); } catch { /* egal */ } };
const DBG = { freeze: false };
let stuckT = 0;
const cam = { pitch: 0, roll: 0, eye: 1.6, fov: 74, yawOff: 0 };

function newRun() {
  P = createPlayer(gear); vm.setGear(gear); rider.reset(); tp.init = false; trails.clear(); input.mode = gear; recent = [];
  score = 0; lives = 3; combo = 1; comboT = 0; bestTrick = ''; bestPts = 0; runT = 0; lastPath = null; finished = false; runs = 0;
  RM?.stop(); if (RM?.enabled) RM.begin(P);
  world.prime(P.x, P.z);
  state = 'run'; $('menu').hidden = true; $('over').hidden = true; $('hud').hidden = false; input.reset(); updLives();
  if (RM?.active) $('lives').hidden = true;   // im Rennen keine Leben (Stürze kosten nur Zeit)
  popup('Los!', '', 'big');
}
/** Zurück zum Gipfel: sofort, ohne Ladebild. Punkte und Rekorde bleiben, die Abfahrt beginnt neu. */
function toSummit(msg = 'Neue Abfahrt', id) {
  if (!P || state === 'over') return;
  if (WELT && !id) { const R = TW.REGIONS[regionAt(P.x, P.z)] ?? TW.REGIONS.sky; id = R.top; msg = R.name; }
  P.toSummit(id); rider.reset(); tp.init = false; trails.clear(); cam.pitch = 0; cam.roll = 0; cam.yawOff = 0; cam.eye = P.gear.eye; shake = 0; flash = 0;
  lives = 3; combo = 1; comboT = 0; runT = 0; lastPath = null; finished = false; acc = 0; recent = [];
  world.prime(P.x, P.z); input.reset(); updLives();
  if (state === 'pause') { state = 'run'; $('pause').hidden = true; }
  popup(WELT ? (TW.STARTS.find((o) => o.id === id)?.name ?? THEME.top) : THEME.top, msg, 'zone'); lastZone = null; lastRegion = null;
}
function updLives() { $('lives').hidden = WELT; $('lives').innerHTML = [0, 1, 2].map((i) => `<i class="${i < lives ? 'on' : ''}"></i>`).join(''); }
function addScore(p, label, sub = '', step = 0.5) { const v = Math.round(p * combo); score += v; comboT = 3.2; combo = Math.max(1, Math.min(5, combo + step)); popup(label, `+${v.toLocaleString('de-DE')}${combo > 1.4 ? `  ×${combo.toFixed(1).replace('.', ',')}` : ''}${sub ? `  ${sub}` : ''}`); }
let popT = null;
function popup(t, s, cls = '') {
  const el = $('pop'); el.className = `pop ${cls}`; el.innerHTML = `<b>${t}</b>${s ? `<span>${s}</span>` : ''}`;
  void el.offsetWidth; el.classList.add('show'); clearTimeout(popT); popT = setTimeout(() => el.classList.remove('show'), 1400);
}
function trickName(e) {
  const parts = [];
  if (e.spins >= 180) parts.push(`${e.spins}`);
  if (e.flips) parts.push(`${e.flips > 1 ? `${e.flips}× ` : ''}${e.dir > 0 ? 'Backflip' : 'Frontflip'}`);
  return parts.join(' + ');
}
function gameOver() {
  state = 'over'; $('hud').hidden = true; $('over').querySelector('.tag').textContent = 'Abfahrt vorbei'; $('btnAgain').textContent = 'Nochmal';
  const dist = Math.round(P.maxS), nb = score > best; if (nb) { best = score; try { localStorage.setItem(BEST, String(best)); } catch { /* egal */ } }
  $('over').hidden = false;
  $('ovScore').textContent = score.toLocaleString('de-DE');
  $('ovInfo').innerHTML = `<div><span>Strecke</span><b>${dist.toLocaleString('de-DE')} m</b></div><div><span>Bester Trick</span><b>${bestTrick || '–'}</b></div><div><span>Rekord</span><b>${best.toLocaleString('de-DE')}${nb ? ' · NEU!' : ''}</b></div>`;
}

// ---------- Rennen: Ziel erreicht -> Ergebnisliste
function raceFinish() {
  const R = RM.results(P); state = 'over'; $('hud').hidden = true; $('over').hidden = false; audio.trick(3); vib([15, 50, 15]);
  $('over').querySelector('.tag').textContent = `${RM.race ? 'Sahara Rally' : 'Rennen'} · ${R.level}`;
  $('ovScore').textContent = `Platz ${R.place} von ${R.total}`;
  $('ovInfo').innerHTML = R.rows.map((r, i) => `<div class="${r.you ? 'race-you' : ''}"><span>${i + 1}. ${r.name}</span><b>${RM.fmt(r.t)}${r.est ? ' (geschätzt)' : ''}</b></div>`).join('')
    + `<div><span>Bestzeit</span><b>${R.newBest ? 'NEU!' : RM.fmt(R.old)}</b></div>`;
  $('btnAgain').textContent = 'Nochmal fahren';
}
// ---------- Ereignisse aus der Physik
function handleEvents(dt) {
  const evs = P.events.splice(0); tut.update(dt, P, input, evs);
  for (const e of evs) {
    if (e.t === 'jump') audio.jump();
    else if (e.t === 'railOn') audio.miss();
    else if (e.t === 'rail') { if (e.time > 0.3) addScore(150 + e.time * 420, e.kind === 'box' ? 'Boxslide' : 'Railslide', `${e.time.toFixed(1).replace('.', ',')} s`); }
    else if (e.t === 'switch') rider.onLand({ sw: true });
    else if (e.t === 'miss') { audio.miss(); addScore(150, 'Knapp!'); }
    else if (e.t === 'land') {
      audio.land(e.hard); shake = Math.min(1, e.hard * 0.06); rider.onLand(e); tp.bump = Math.min(0.35, e.hard * 0.02);
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      spray.emit(P.x + fx * 1.2, P.y + 0.1, P.z + fz * 1.2, P.vx * 0.5, 2.5, P.vz * 0.5, 5, Math.min(60, 14 + e.hard * 3), 1.4);
      if (WELT && e.air > recs.air + 0.05 && e.grade !== 'sturz') { recs.air = e.air; recDirty = true; if (e.air > 1.2) popup('Neuer Rekord', `${e.air.toFixed(1).replace('.', ',')} s in der Luft`, 'zone'); }
      if (e.grade && e.grade !== 'klein' && e.air > 0.45) {
        const name = trickName(e), key = name || 'air', rep = recent.filter((k) => k === key).length;
        recent.push(key); if (recent.length > 6) recent.shift();
        const GM = { perfekt: 1.5, sauber: 1, unsicher: 0.4 }, GN = { perfekt: 'Perfekt!', sauber: 'Sauber', unsicher: 'Unsicher' };
        const vary = rep ? 0.6 ** rep : 1.2, base = e.air * 220 + e.spins * 2.4 + e.flips * 1200;
        const step = e.grade === 'unsicher' ? -0.5 : (rep ? 0.25 : 0.6) * (e.grade === 'perfekt' ? 1.3 : 1);
        addScore(base * GM[e.grade] * vary, `${GN[e.grade]} ${name || (e.air > 1.2 ? 'Big Air' : 'Air')}`, `${e.air.toFixed(1).replace('.', ',')} s${e.sw ? ' · Switch' : ''}${rep ? ' · schon gezeigt' : ''}`, step);
        if (name && (base > bestPts)) { bestTrick = name; bestPts = base; }
        if (name) audio.trick((e.spins / 180) + e.flips * 2);
        vib(e.grade === 'perfekt' ? [12, 40, 12] : e.grade === 'unsicher' ? 40 : 15);
      }
    } else if (e.t === 'crash') {
      audio.crash(); vib(70); flash = 0.9; shake = 1; combo = 1; if (!WELT && !RM?.active) { lives--; updLives(); } popup(e.why, WELT || RM?.active ? 'Aufstehen und weiter' : lives > 0 ? `noch ${lives} Leben` : 'Ende der Abfahrt', 'bad');
      spray.emit(P.x, P.y + 0.5, P.z, P.vx * 0.3, 3, P.vz * 0.3, 7, 90, 1.8, 1.3);
    } else if (e.t === 'respawn') { if (lives <= 0) gameOver(); else P.respawn(); }
  }
}

// ---------- Kamera aus der Ich-Perspektive
const tmpV = new THREE.Vector3(), tv0 = new THREE.Vector3(), tv1 = new THREE.Vector3();
function updateCamera(dt) {
  const sp = P.speed, k = Math.min(1, dt * 6);
  const eye = P.crash > 0 ? 0.55 : P.gear.eye - P.tuck * 0.42 - P.landDip - P.brake * 0.12;
  cam.eye += (eye - cam.eye) * Math.min(1, dt * 9);
  let pitch, roll;
  if (P.crash > 0) { cam.pitch += P.crashSpin[0] * dt; cam.roll += P.crashSpin[2] * dt; cam.yawOff += P.crashSpin[1] * dt; pitch = cam.pitch; roll = cam.roll; }
  else if (!P.ground) { pitch = cam.pitch = cam.pitch + ((-0.16 + P.flip) - cam.pitch) * Math.min(1, dt * 14); roll = cam.roll = cam.roll * (1 - k); cam.yawOff *= 1 - k; }
  else {
    const tp = P.gpitch * 0.78 - 0.2 - P.tuck * 0.06;
    // nach einem Salto auf dem kürzesten Weg zurück
    cam.pitch = ((cam.pitch + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    cam.pitch += (tp - cam.pitch) * k; cam.roll += (-P.steerS * 0.2 * Math.min(1, sp / 15) - cam.roll) * k; cam.yawOff *= 1 - k;
    pitch = cam.pitch; roll = cam.roll;
  }
  const jit = shake * 0.06 + Math.max(0, sp - 22) * 0.0012 * (P.ground ? 1 : 0.2);
  camera.position.set(P.x + (Math.random() - 0.5) * jit, P.y + cam.eye + (Math.random() - 0.5) * jit, P.z + (Math.random() - 0.5) * jit);
  camera.rotation.set(pitch, P.yaw + cam.yawOff, roll, 'YXZ');
  camera.userData.pitch = pitch - (P.ground ? 0 : P.flip); camera.userData.roll = roll;
  const fov = 74 + Math.min(26, Math.max(0, sp - 8) * 0.62) + P.tuck * 3;
  cam.fov += (fov - cam.fov) * Math.min(1, dt * 3); camera.fov = cam.fov; camera.updateProjectionMatrix();
  shake = Math.max(0, shake - dt * 2.2);
}

// ---------- Verfolgerkamera (Snowboard): leicht hinten-seitlich, richtet sich nach der Fahrtrichtung, nicht nach dem Board
const tp = { init: false, pos: new THREE.Vector3(), look: new THREE.Vector3(), yaw: 0, airK: 0, bump: 0, fov: 62, pipeK: 0 };
/** Liegt Gelände zwischen Fahrer (Brusthöhe) und Kamerapunkt? */
function blocked(P, c) {
  const ay = P.y + 1.0;
  for (let i = 1; i < 10; i++) { const t = i / 10, x = P.x + (c.x - P.x) * t, z = P.z + (c.z - P.z) * t, y = ay + (c.y - ay) * t; if (heightAt(x, z) > y - 0.3) return true; }
  return false;
}
const dampK = (k, dt) => 1 - Math.exp(-k * dt);
const wrapA = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
function updateCameraTP(dt) {
  const hv = Math.hypot(P.vx, P.vz);
  if (!tp.init) { tp.yaw = Math.atan2(-P.vx, -P.vz || -1); }
  // Fahrtrichtung weich folgen (in der Luft noch ruhiger) – Spins und Saltos drehen die Kamera nicht
  if (hv > 1.5 && P.crash <= 0) tp.yaw += wrapA(Math.atan2(-P.vx, -P.vz) - tp.yaw) * dampK(P.ground ? 2.6 : 1.1, dt);
  const airT = !P.ground && P.air > 0.22 && P.crash <= 0 ? 1 : 0;
  tp.airK += (airT - tp.airK) * dampK(airT ? 2.2 : 1.6, dt);
  const a = tp.airK, sp = P.speed;
  const dist = 4.0 + Math.min(1.2, sp * 0.035) + a * 2.4 + (P.crash > 0 ? 2 : 0), hgt = 1.8 + a * 1.3, side = 1.1 + a * 2.6;
  const fx = -Math.sin(tp.yaw), fz = -Math.cos(tp.yaw), rx = Math.cos(tp.yaw), rz = -Math.sin(tp.yaw);
  // Halfpipe: Kamera genau hinter dem Fahrer über der Pipe-Achse, damit die Wände nicht dazwischen kommen
  pisteInfo(P.x, -P.z, PI); const pp = PI.p?.pipe, ps = PI.t ?? -P.z, inPipe = pp && ps > (pp.t0 ?? pp.s0) - 15 && ps < (pp.t1 ?? pp.s1) + 10;
  tp.pipeK += ((inPipe ? 1 : 0) - tp.pipeK) * dampK(3, dt);
  const sideE = side * (1 - tp.pipeK * 0.9), hgtE = hgt + tp.pipeK * 2.2;
  const want = tmpV.set(P.x - fx * dist + rx * sideE, P.y + hgtE, P.z - fz * dist + rz * sideE);
  if (inPipe) { const ax = axisX(PI, P.z) - P.x; want.x += ax * 0.35; }
  // Lawinengalerie: Kamera bleibt unter dem Dach und näher am Fahrer
  if (isGallery(PI.p, PI.t)) { want.y = Math.min(want.y, P.y + 3.4); want.x += (P.x - want.x) * 0.35; want.z += (P.z - want.z) * 0.35; }
  // Sichtlinie zum Fahrer frei halten: liegt Schnee dazwischen, Kamera anheben und näher ran
  for (let k = 0; k < 8 && blocked(P, want); k++) { want.y += 0.8; want.x += (P.x - want.x) * 0.12; want.z += (P.z - want.z) * 0.12; }
  // nicht in Häusern, Stationen oder Bäumen landen: näher ran und etwas höher, bis die Kamera frei ist
  const inObj = (c) => world.colliders(c.x, c.z).some((o) => o.kind !== 'wasser' && Math.hypot(o.x - c.x, o.z - c.z) < o.r + 0.6 && c.y < o.top + 0.5);
  for (let k = 0; k < 8 && inObj(want); k++) { want.x += (P.x - want.x) * 0.18; want.z += (P.z - want.z) * 0.18; want.y += 0.35; }
  const gy = heightAt(want.x, want.z) + 1.3; if (want.y < gy) want.y = gy;
  if (!tp.init) { tp.pos.copy(want); tp.look.set(P.x + fx * 7, P.y + 0.6, P.z + fz * 7); tp.init = true; }
  tp.pos.x += (want.x - tp.pos.x) * dampK(5.5 - a * 2, dt); tp.pos.z += (want.z - tp.pos.z) * dampK(5.5 - a * 2, dt);
  tp.pos.y += (want.y - tp.pos.y) * dampK(4 - a * 1.5, dt);
  if (tp.pos.y < gy) tp.pos.y = gy;
  for (let k = 0; k < 6 && blocked(P, tp.pos); k++) tp.pos.y += 0.6;
  // Blickpunkt vor dem Fahrer, damit die kommende Strecke sichtbar bleibt; in der Luft mehr auf den Fahrer
  const ahead = 7.5 - a * 6;
  const lx = P.x + fx * ahead - rx * a * 0.6, ly = P.y + 0.7 + a * 0.2, lz = P.z + fz * ahead - rz * a * 0.6;
  tp.look.x += (lx - tp.look.x) * dampK(7, dt); tp.look.y += (ly - tp.look.y) * dampK(5, dt); tp.look.z += (lz - tp.look.z) * dampK(7, dt);
  tp.bump = Math.max(0, tp.bump - dt * 1.5);
  camera.position.copy(tp.pos); camera.position.y -= tp.bump * 0.5 * Math.sin(Math.min(1, tp.bump * 3) * Math.PI);
  camera.lookAt(tp.look);
  const fov = 60 + Math.min(12, sp * 0.3) + a * 5;
  tp.fov += (fov - tp.fov) * dampK(2.5, dt); camera.fov = tp.fov; camera.updateProjectionMatrix();
  camera.userData.pitch = 0; camera.userData.roll = 0;
}

// ---------- Spielschleife
let last = performance.now(), acc = 0, fpsT = 0, fpsN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  if (state === 'menu' || !P) { menuView(dt); return; }
  if (state === 'lift') { liftView(dt); render(dt); return; }
  if (state === 'photo') { photoView(); world.update(P.x, P.z, 1, Math.sin(photo.yaw), Math.cos(photo.yaw)); rider.update(0, P); render(0.0001); return; }
  if (state === 'run' && DBG.freeze) { world.update(P.x, P.z, 99, P.vx, P.vz); if (DBG.cam) { camera.position.set(...DBG.cam.pos); camera.lookAt(...DBG.cam.look); camera.fov = DBG.cam.fov ?? 60; camera.updateProjectionMatrix(); if (DBG.cam.world) world.update(DBG.cam.pos[0], DBG.cam.pos[2], 99, DBG.cam.look[0] - DBG.cam.pos[0], DBG.cam.look[2] - DBG.cam.pos[2]); } else if (thirdP()) { for (let i = 0; i < 8; i++) { rider.update(dt, P); updateCameraTP(dt); } } else updateCamera(dt); render(dt); return; }
  if (state === 'run') {
    input.update(!P.ground && !P.rail, dt);
    acc += dt; const H = 1 / 120; let n = 0;
    while (acc >= H && n < 8) { if (!RM?.frozen()) P.step(H, input, world); RM?.stepBots(H); acc -= H; n++; }
    // Sahara: wer abseits der Linien in einer Düne stehen bleibt, wird nach kurzer Zeit auf die nächste Linie gesetzt
    if (SAHARA && P.crash <= 0 && P.ground && P.speed < 1.2 && pisteInfo(P.x, -P.z, PI).d > 6) { stuckT += dt; if (stuckT > 2.5) { stuckT = 0; P.respawn(); popup('Zurück auf die Linie', 'In der Düne stecken geblieben', 'zone'); } } else stuckT = 0;
    handleEvents(dt);
    if (RM?.active && RM.update(dt, P) === 'finish') { raceFinish(); return; }
    // Punkte fürs Fahren, Kombo läuft ab
    score += P.ground && P.crash <= 0 ? P.speed * dt * 1.2 : 0;
    if ((comboT -= dt) <= 0) combo = 1;
    // Pisten-Namen, Zeit und Ziel
    runT += dt;
    pisteInfo(P.x, -P.z, PI);
    if (WELT) {
      const rg = regionAt(P.x, P.z); if (rg !== lastRegion) { const first = !lastRegion; lastRegion = rg; if (!first) { popup(TW.REGIONS[rg].name, PI.p ? PI.p.name : '', 'zone'); lastPath = PI.p?.id; } }
      for (const S of TW.STARTS) if (!found.has(S.id)) { const Q = startPoseCache(S.id); if (Math.hypot(Q.x - P.x, Q.z - P.z) < 70) { found.add(S.id); saveFound(); popup('Neuer Startpunkt', S.name, 'zone'); } }
      if (P.speed > recs.speed + 0.5 && P.ground) { recs.speed = P.speed; recDirty = true; }
    }
    const Z = SAHARA ? zoneAt(-P.z) : null;
    if (Z && Z !== lastZone) { const first = !lastZone; lastZone = Z; if (!first) { popup(Z.name, PI.p ? `${PI.p.name} · ${DIFF[PI.p.diff]}` : '', 'zone'); lastPath = PI.p?.id; } }
    if (PI.p && PI.d < -2 && PI.p.id !== lastPath) { lastPath = PI.p.id; popup(PI.p.name, DIFF[PI.p.diff], 'zone'); }
    if (!finished && !RM?.active && -P.z > END - 40 && P.crash <= 0) {
      finished = true; runs++; const bonus = 1500 + Math.max(0, Math.round((330 - runT) * 12));
      addScore(bonus, 'Ziel!', `Zeit ${fmtT(runT)}`);
      setTimeout(() => { if (state === 'run' && finished) toSummit(THEME.finishMsg); }, 3200);
    }
    // Effekte: Schnee spritzt beim Carven, Bremsen und im Tiefschnee
    if (P.ground && P.crash <= 0 && P.speed > 4) {
      const slip = P.side + P.brake * 6 + Math.abs(P.steerS) * P.speed * 0.15;
      if (thirdP()) {
        // Schnee an der belasteten Boardkante (hinten stärker), seitlich und nach hinten weggeschleudert
        const k = (slip > 1.2 ? Math.min(6, Math.floor(slip * 0.6)) : (P.speed > 14 && Math.random() < 0.5 ? 1 : 0)) + (P.powder > 0.3 && P.speed > 6 ? 2 : 0);
        if (SAHARA && slip > 1.2 && Math.random() < 0.3 + Math.min(0.5, slip * 0.06)) spray.emit(P.x, P.y + 0.3, P.z, P.vx * 0.15, 0.6 + slip * 0.05, P.vz * 0.15, 1.8, slip > 5 ? 2 : 1, 2.4, 2.2);   // Sandwolke hinter dem Board, beim harten Carven dichter
        if (k) {
          const sg = Math.sign(rider.edge || 0.001), o0 = rider.boardPoint(0, 0, tv0), o1 = rider.boardPoint(1, 0, tv1).sub(o0).normalize();
          for (const [z, n] of [[0.55, k], [-0.45, Math.ceil(k / 2)]]) {
            const p = rider.boardPoint(sg * 0.16, z, tmpV);
            spray.emit(p.x, p.y, p.z, P.vx * 0.35 - o1.x * sg * slip * 0.5, 1 + slip * 0.18, P.vz * 0.35 - o1.z * sg * slip * 0.5, 1.2, n, SAHARA ? 0.42 : 0.28, SAHARA ? 0.9 : 0.55);
          }
        }
      } else if (slip > 1.5) {
        const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), sd = -Math.sign(P.steerS || 1);
        spray.emit(P.x + fx * 1.5 - fz * sd * 0.6, P.y + 0.05, P.z + fz * 1.5 + fx * sd * 0.6, P.vx * 0.55 - fz * sd * slip * 0.4, 1.2 + slip * 0.15, P.vz * 0.55 + fx * sd * slip * 0.4, 1.5, Math.min(5, Math.floor(slip * 0.5)), 1);
      }
    }
    // Spur im Schnee (Board breit, Ski schmal), ausgerichtet quer zur Fahrtrichtung
    { const hv = Math.hypot(P.vx, P.vz) || 1, rx = -P.vz / hv, rz = P.vx / hv; trails.add(P.x, P.y, P.z, rx, rz, P.gearKey === 'board' ? 0.3 : 0.42, P.ground && !P.rail && P.crash <= 0 && P.speed > 2); }
    audio.update(P.speed, P.side + P.brake * 4, !P.ground, P.crash > 0, P.ice ?? 0, P.powder ?? 0, WELT && isGallery(PI.p, PI.t) ? 1 : 0);
    world.update(P.x, P.z, 1, P.vx, P.vz); checkLift();
    if (recDirty && (time % 2) < dt) { saveRecs(); recDirty = false; }
    thirdP() ? updateCameraTP(dt) : updateCamera(dt);
    // HUD
    $('speed').innerHTML = `${Math.round(P.speed * 3.6)}<small>km/h</small>`;
    $('score').textContent = Math.round(score).toLocaleString('de-DE');
    $('dist').textContent = WELT ? `${TW.REGIONS[lastRegion ?? 'sky'].name} · ${Math.round(P.y).toLocaleString('de-DE')} m` : `${Math.max(0, Math.round(-P.z)).toLocaleString('de-DE')} m · ${fmtT(runT)}`;
    $('combo').textContent = combo > 1.4 ? `×${combo.toFixed(1).replace('.', ',')}` : '';
    $('air').classList.toggle('show', !P.ground && P.air > 0.25 && P.crash <= 0);
    $('air').textContent = !P.ground ? `${P.air.toFixed(1).replace('.', ',')} s${Math.abs(P.spin) > 2.6 ? ` · ${Math.round(Math.abs(P.spin) / Math.PI) * 180}` : ''}` : '';
  }
  input.dots($('dots'));
  render(dt);
  fpsN++; if ((fpsT += dt) > 1) { $('fps').textContent = `${fpsN} fps`; fpsN = 0; fpsT = 0; }
}
const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function render(dt) {
  sky.tick(dt); nightTick(dt, P);
  const hor = sky.update(camera.position, Math.max(0, -P.z), tmpV.set(P.x, P.y, P.z));
  scenery.update(dt, time, camera.position); spray.update(dt); flakes.update(dt, camera.position); drift.update(dt, camera.position);
  if (life) { life.update(dt, time, camera.position.x, camera.position.z, [0.4, 0.7, 1][settings.gfx] ?? 0.7); life.nightLamps(sky.cur.k); }
  const T = (thirdP() || state === 'photo') && state !== 'lift'; rider.visible = T;
  RM?.render(dt, camera.position);
  if (T) rider.update(dt, P); else vm.update(dt, camera, P, sky.sun.position.clone().sub(sky.sun.target.position).normalize(), sky.sun.color);
  renderer.clear(); renderer.render(scene, camera);
  if (!T && P.crash <= 0 && state !== 'lift' && state !== 'photo') { renderer.clearDepth(); renderer.render(vm.scene, camera); }
  flash = Math.max(0, flash - dt * (T ? 2.4 : 1.6));
  lines.draw(dt, T ? P.speed * 0.75 : P.speed, T ? flash * 0.5 : flash);
  void hor;
}
const MQ = {}, MQ2 = {};
let recDirty = false;
const SPC = {}; function startPoseCache(id) { return SPC[id] ??= TW.startPose(id); }
// Startbildschirm: langsamer Flug über die Piste
function menuView(dt) {
  if (!P) { P = createPlayer(gear); world.prime(P.x, P.z); }
  const pp = pathById(THEME.menuPath), s = THEME.menuS[0] + (time * 8) % THEME.menuS[1], Q = pose(pp, s, MQ), Q2 = pose(pp, s + 40, MQ2), x = Q.x + Math.sin(time * 0.2) * 10, z = Q.z;
  camera.position.set(x, heightAt(x, z) + 9 + Math.sin(time * 0.3) * 2, z);
  camera.rotation.set(-0.16, Math.atan2(-(Q2.x - Q.x), -(Q2.z - Q.z)) + Math.sin(time * 0.15) * 0.3, 0, 'YXZ');
  camera.fov = 66; camera.updateProjectionMatrix();
  P.x = x; P.z = z; P.y = heightAt(x, z);
  world.update(x, z, 1);
  sky.tick(dt); nightTick(dt, P); sky.update(camera.position, 0, tmpV.set(x, P.y, z));
  scenery.update(dt, time, camera.position); flakes.update(dt, camera.position);
  rider.visible = false; renderer.clear(); renderer.render(scene, camera); lines.draw(dt, 0, 0);
}
// ---------- Liftfahrt (Open World): an der Talstation langsam einfahren, Kabine fährt los; Tippen überspringt
let ride = null;
const LIFT_START = { skygondel: 'gipfel', parklift: 'park', eisgondel: 'eis', dammgondel: 'stausee' };
let nearLift = null;
function checkLift() {
  if (!WELT || ride) return;
  const L = P.crash <= 0 && P.speed < 14 ? scenery.lifts.find((o) => Math.hypot(o.a3[0] - P.x, o.a3[2] - P.z) < 44) : null;
  if (L !== nearLift) { nearLift = L; $('liftBtn').hidden = !L; if (L) $('liftBtn').textContent = `${L.name} fahren`; }
}
$('liftBtn').addEventListener('click', (e) => { e.stopPropagation(); if (nearLift && state === 'run') { $('liftBtn').hidden = true; startRide(nearLift); nearLift = null; } });
function startRide(L) {
  const len = L.line.cum[L.line.cum.length - 1];
  ride = { L, d: 0, len, v: len / (L.kind === 'gondola' ? 24 : 16), cam: new THREE.Vector3(), p: new THREE.Vector3() };
  state = 'lift'; $('liftHud').hidden = false; $('liftName').textContent = L.name; rider.visible = false; input.reset(); audio.update(0, 0, false, false);
  ride.cam.set(L.a3[0], L.a3[1] + 4, L.a3[2] + 12);
}
function endRide() {
  if (!ride) return; const id = LIFT_START[ride.L.id] ?? 'gipfel'; ride = null; $('liftHud').hidden = true; state = 'run';
  found.add(id); saveFound(); last = performance.now(); toSummit('Oben angekommen', id);
}
function liftView(dt) {
  ride.d += ride.v * dt; if (ride.d >= ride.len - 6) { endRide(); return; }
  const Ln = ride.L.line, yaw = polyAt(Ln.pts, Ln.cum, ride.d, -Ln.off, ride.p); ride.p.y -= Ln.hang - 1.2;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), want = tmpV.set(ride.p.x - fx * 9 + fz * 5, ride.p.y + 3.5, ride.p.z - fz * 9 - fx * 5);
  ride.cam.lerp(want, Math.min(1, dt * 2)); camera.position.copy(ride.cam); camera.lookAt(ride.p.x + fx * 40, ride.p.y - 14, ride.p.z + fz * 40);
  camera.fov = 62; camera.updateProjectionMatrix();
  P.x = ride.p.x; P.z = ride.p.z; P.y = ride.p.y - 2; world.update(ride.p.x, ride.p.z, 1, fx, fz);
}
$('touch').addEventListener('pointerdown', () => { if (state === 'lift') endRide(); });
// ---------- Weltkarte mit Schnellreise
let mapImg = null;
function drawMap() {
  const cv = $('mapCv'), Wm = 360, Hm = 400; cv.width = Wm * 2; cv.height = Hm * 2; const x = cv.getContext('2d'); x.scale(2, 2);
  const X0 = -1500, X1 = 1500, S0 = -650, S1 = 3050, sx = Wm / (X1 - X0), ss = Hm / (S1 - S0), mx = (wx) => (wx - X0) * sx, my = (s) => (s - S0) * ss;
  if (!mapImg) {
    const id = x.createImageData(Wm, Hm), D = 2;
    const hs = new Float32Array((Wm / D + 1) * (Hm / D + 1)), nw = Wm / D + 1;
    for (let j = 0; j <= Hm / D; j++) for (let i = 0; i <= Wm / D; i++) hs[j * nw + i] = heightAt(X0 + i * D / sx, -(S0 + j * D / ss));
    for (let py = 0; py < Hm; py++) for (let px = 0; px < Wm; px++) {
      const i = Math.min(nw - 2, Math.floor(px / D)), j = Math.min(Hm / D - 1, Math.floor(py / D)), h = hs[j * nw + i], dx = (hs[j * nw + i + 1] - h) / (D / sx), dz = (hs[(j + 1) * nw + i] - h) / (D / ss);
      const lit = Math.max(0.35, Math.min(1.2, 0.85 - dx * 0.9 + dz * 0.6)), st = Math.hypot(dx, dz), wx = X0 + px / sx, s = S0 + py / ss;
      let r = 236, g = 242, b = 250; if (st > 0.8) { r = 120; g = 126; b = 138; }
      const S = TW.surface(wx, -s, {}); if (S.ice > 0.6 && h - S.floor < 180) { r = 190; g = 228; b = 240; }
      if (Math.hypot((wx - TW.LAKE.x) / TW.LAKE.rx, (s - TW.LAKE.s) / TW.LAKE.rs) < 1 && h < TW.WL_DAM) { r = 40; g = 70; b = 130; }
      const c = Math.round(h / 100); const k = (py * Wm + px) * 4; const contour = Math.round(heightAt(wx + 12, -s) / 100) !== c ? 0.86 : 1;
      id.data[k] = r * lit * contour; id.data[k + 1] = g * lit * contour; id.data[k + 2] = b * lit * contour; id.data[k + 3] = 255;
    }
    mapImg = document.createElement('canvas'); mapImg.width = Wm; mapImg.height = Hm; mapImg.getContext('2d').putImageData(id, 0, 0);
  }
  x.imageSmoothingEnabled = true; x.drawImage(mapImg, 0, 0, Wm, Hm);
  const COL = { blue: '#1f5fd6', red: '#d8262e', black: '#15161a', park: '#ff7a1a' };
  for (const p of TW.PATHS) { x.strokeStyle = p.road ? '#555c66' : COL[p.diff]; x.lineWidth = p.road ? 1.5 : 2.2; x.beginPath(); for (let i = 0; i < p.x.length; i += 3) { const X = mx(p.x[i]), Y = my(-p.z[i]); i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); }
  x.setLineDash([3, 3]); x.strokeStyle = '#15161a'; x.lineWidth = 1.2; for (const L of TW.LIFTS) { x.beginPath(); x.moveTo(mx(L.a[0]), my(L.a[1])); x.lineTo(mx(L.b[0]), my(L.b[1])); x.stroke(); } x.setLineDash([]);
  x.font = '700 11px system-ui'; x.textAlign = 'center';
  for (const [rk, R] of Object.entries(TW.REGIONS)) { const S = TW.STARTS.filter((o) => o.region === rk), Q = TW.startPose(S[0].id); x.fillStyle = 'rgba(13,22,38,0.75)'; x.fillText(R.name.toUpperCase(), mx(Q.x), my(-Q.z) - 18); }
  mapPts = TW.STARTS.map((S) => { const Q = startPoseCache(S.id); return { S, X: mx(Q.x), Y: my(-Q.z) }; });
  for (const m of mapPts) { const on = found.has(m.S.id); x.fillStyle = on ? '#ff4a1a' : 'rgba(80,90,105,0.7)'; x.beginPath(); x.arc(m.X, m.Y, on ? 6 : 4, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.stroke(); if (on) { x.fillStyle = '#0d1626'; x.font = '600 10px system-ui'; x.fillText(m.S.name, m.X, m.Y + 16); } }
  if (P) { const X = mx(P.x), Y = my(-P.z); x.save(); x.translate(X, Y); x.rotate(-P.yaw + Math.PI); x.fillStyle = '#ffd21a'; x.beginPath(); x.moveTo(0, -8); x.lineTo(5, 6); x.lineTo(-5, 6); x.closePath(); x.fill(); x.strokeStyle = '#0d1626'; x.stroke(); x.restore(); }
}
let mapPts = [];
$('btnMap').addEventListener('click', () => { $('pause').hidden = true; $('mapScr').hidden = false; drawMap(); });
$('mapClose').addEventListener('click', () => { $('mapScr').hidden = true; pauseOpen(); });
$('mapCv').addEventListener('pointerdown', (e) => {
  const r = e.target.getBoundingClientRect(), X = (e.clientX - r.left) / r.width * 360, Y = (e.clientY - r.top) / r.height * 400;
  const hit = mapPts.find((m) => found.has(m.S.id) && Math.hypot(m.X - X, m.Y - Y) < 14); if (!hit) return;
  $('mapScr').hidden = true; state = 'run'; last = performance.now(); input.reset(); toSummit('Schnellreise', hit.S.id);
});
// ---------- Einstellungen: Tageszeit, Wetter, Grafikstufe (gemerkt im Browser)
const SET = 'whiteout-settings';
const settings = { time: 'tag', weather: 'klar', gfx: touch ? 1 : 2 }; try { Object.assign(settings, JSON.parse(localStorage.getItem(SET) || '{}')); } catch { /* egal */ }
const saveSet = () => { try { localStorage.setItem(SET, JSON.stringify(settings)); } catch { /* egal */ } };
// Talnebel: flache Schwaden über den Talböden
const valleyFog = [];
if (WELT) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  for (let k = 0; k < 14; k++) { const px = 16 + Math.random() * 96, py = 22 + Math.random() * 20, r = 12 + Math.random() * 20, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(240,245,252,0.5)'); g.addColorStop(1, 'rgba(240,245,252,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  for (const [x0, s0, x1, s1] of [[60, 1950, 20, 2900], [940, 1880, 1010, 2950], [-700, 2000, -150, 2400]]) for (let i = 0; i < 9; i++) {
    const f = i / 8, xx = x0 + (x1 - x0) * f + (Math.random() - 0.5) * 120, ss = s0 + (s1 - s0) * f, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.75, fog: true }));
    sp.scale.set(320, 70, 1); sp.position.set(xx, heightAt(xx, -ss) + 22, -ss); sp.visible = false; scene.add(sp); valleyFog.push(sp);
  }
}
// echte Lichter in der Nacht: wenige Punktlichter wandern zu den nächsten Lampen (Flutlicht, Platz, Kraftwerk, Mauer)
const nightLights = WELT ? [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffe0b0, 0, 70, 2); scene.add(l); return l; }) : [];
let nightT = 0;
function nightTick(dt, P0) {
  if (!WELT) return; const k = sky.cur.k; NIGHT.set(k);
  if ((nightT -= dt) > 0 || !P0) return; nightT = 0.4;
  const near = LIGHTS.map((L) => [L, Math.hypot(L.x - P0.x, L.z - P0.z)]).sort((a, b) => a[1] - b[1]).slice(0, nightLights.length);
  nightLights.forEach((l, i) => { const L = near[i]?.[0]; if (!L || k < 0.05 || near[i][1] > 220) { l.intensity = 0; return; } l.position.set(L.x, L.y, L.z); l.distance = L.r * 1.4; l.color.set(L.c); l.intensity = k * 1600; });
}
function applySettings() {
  if (WELT) { sky.setTime(settings.time); sky.setWeather(settings.weather); flakes.mat.visible = settings.weather === 'schnee'; for (const f of valleyFog) f.visible = settings.weather === 'nebel'; }
  const pr = [1, 1.4, 2][settings.gfx] ?? 1.4, sh = [512, 1024, 2048][settings.gfx] ?? 1024;
  renderer.setPixelRatio(Math.min(devicePixelRatio, pr)); if (sky.sun.shadow.mapSize.x !== sh) { sky.setShadowSize(sh); sky.sun.shadow.map?.dispose(); sky.sun.shadow.map = null; }
  DETAIL.trees = [0.45, 0.8, 1][settings.gfx] ?? 0.8; resize();
  document.querySelectorAll('[data-time]').forEach((b) => b.classList.toggle('on', b.dataset.time === settings.time));
  document.querySelectorAll('[data-weather]').forEach((b) => b.classList.toggle('on', b.dataset.weather === settings.weather));
  document.querySelectorAll('[data-gfx]').forEach((b) => b.classList.toggle('on', +b.dataset.gfx === settings.gfx));
}
document.querySelectorAll('[data-time]').forEach((b) => b.addEventListener('click', () => { settings.time = b.dataset.time; saveSet(); applySettings(); }));
document.querySelectorAll('[data-weather]').forEach((b) => b.addEventListener('click', () => { settings.weather = b.dataset.weather; saveSet(); applySettings(); }));
document.querySelectorAll('[data-gfx]').forEach((b) => b.addEventListener('click', () => { settings.gfx = +b.dataset.gfx; saveSet(); applySettings(); }));
$('rowTime').hidden = !WELT; $('rowWeather').hidden = !WELT; $('btnPhoto').hidden = !WELT; $('btnMap').hidden = !WELT;
// ---------- Fotomodus: freie Kamera um den Fahrer, Leiste ausblendbar, Sichtfeld und Tageszeit einstellbar
const photo = { yaw: 0, pitch: 0.25, dist: 9, fov: 60, drag: null, pinch: 0 };
function photoOpen() {
  state = 'photo'; $('pause').hidden = true; $('hud').hidden = true; $('photo').hidden = false; $('touch').style.pointerEvents = 'none';
  photo.yaw = P.yaw + Math.PI; photo.pitch = 0.25; photo.dist = 9; photo.fov = 60; $('phFov').value = 60;
}
function photoClose() { $('photo').hidden = true; $('hud').hidden = false; $('touch').style.pointerEvents = ''; pauseOpen(); }
function photoView() {
  const y = P.y + 1.1, c = Math.cos(photo.pitch), x = P.x + Math.sin(photo.yaw) * c * photo.dist, z = P.z + Math.cos(photo.yaw) * c * photo.dist;
  camera.position.set(x, Math.max(heightAt(x, z) + 0.6, y + Math.sin(photo.pitch) * photo.dist), z); camera.lookAt(P.x, y, P.z);
  camera.fov = photo.fov; camera.updateProjectionMatrix();
}
{ const el = $('photo'), pts = new Map();
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('.ph-bar')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    const p0 = pts.get(e.pointerId); if (!p0) return;
    if (pts.size === 1) { photo.yaw -= (e.clientX - p0[0]) * 0.008; photo.pitch = Math.max(-0.15, Math.min(1.35, photo.pitch + (e.clientY - p0[1]) * 0.006)); }
    else { const [a, b] = [...pts.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); pts.set(e.pointerId, [e.clientX, e.clientY]); const [c2, d2] = [...pts.values()], d1 = Math.hypot(c2[0] - d2[0], c2[1] - d2[1]); photo.dist = Math.max(2.5, Math.min(60, photo.dist * d0 / (d1 || d0))); return; }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
  });
  const up = (e) => pts.delete(e.pointerId); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { photo.dist = Math.max(2.5, Math.min(60, photo.dist * (1 + Math.sign(e.deltaY) * 0.1))); e.preventDefault(); }, { passive: false });
  $('phFov').addEventListener('input', (e) => { photo.fov = +e.target.value; });
  $('phTime').addEventListener('click', () => { const o = ['tag', 'abend', 'nacht']; settings.time = o[(o.indexOf(settings.time) + 1) % 3]; saveSet(); applySettings(); });
  $('phUi').addEventListener('click', () => { const bar = document.querySelector('.ph-bar'); bar.classList.toggle('hide'); $('phUi').textContent = bar.classList.contains('hide') ? 'Leiste an' : 'Leiste aus'; });
  $('phExit').addEventListener('click', photoClose);
  $('btnPhoto').addEventListener('click', () => { if (P) photoOpen(); }); }
applySettings();

// ---------- Menüs
function setGear(g) { gear = g; try { localStorage.setItem('gipfelrausch-gear', g); } catch { /* egal */ } document.querySelectorAll('[data-gear]').forEach((b) => b.classList.toggle('on', b.dataset.gear === g)); setCam(camMode); }
function setCam(m) {
  camMode = m; try { localStorage.setItem('gipfelrausch-cam', m); } catch { /* egal */ }
  document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('on', b.dataset.cam === m));
  $('camRow').hidden = gear !== 'board'; $('btnCam').hidden = gear !== 'board'; $('btnTut').hidden = gear !== 'board';
  tp.init = false; cam.pitch = 0; cam.roll = 0; cam.yawOff = 0;
}
document.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => setCam(b.dataset.cam)));
$('btnTop').addEventListener('click', (e) => { e.stopPropagation(); toSummit(); });
$('btnCam').addEventListener('click', (e) => { e.stopPropagation(); setCam(camMode === 'tp' ? 'fp' : 'tp'); popup(camMode === 'tp' ? 'Verfolger' : 'Ego-Sicht', '', 'zone'); });
document.querySelectorAll('[data-gear]').forEach((b) => b.addEventListener('click', () => setGear(b.dataset.gear)));
// Karte wählen: merkt sich die Wahl und lädt neu (jede Karte baut ihre eigene Welt)
// Open World erst im Menü zeigen, wenn sie fertig ist (bis dahin nur über ?map=welt erreichbar)
const SHOW_WORLD = true;
document.querySelectorAll('[data-map]').forEach((b) => {
  b.hidden = b.dataset.map === 'welt' && !SHOW_WORLD && MAP !== 'welt';
  b.classList.toggle('on', b.dataset.map === MAP);
  b.addEventListener('click', () => { if (b.dataset.map === MAP) return; try { localStorage.setItem('whiteout-map', b.dataset.map); } catch { /* egal */ } location.replace(`${location.pathname}?map=${b.dataset.map}`); });
});
$('tag').textContent = THEME.tag;
setGear(gear);
$('best').textContent = best ? `Rekord ${best.toLocaleString('de-DE')}` : '';
const start = () => { audio.init(); audio.resume(); newRun(); };
$('btnStart').addEventListener('click', start);
$('btnTut').addEventListener('click', () => { setGear('board'); setCam('tp'); start(); tut.start(); });
$('btnAgain').addEventListener('click', start);
$('btnMenu').addEventListener('click', () => { tut.stop(); RM?.stop(); $('over').hidden = true; $('menu').hidden = false; state = 'menu'; P = null; $('best').textContent = best ? `Rekord ${best.toLocaleString('de-DE')}` : ''; });
function pauseOpen() {
  state = 'pause'; $('pause').hidden = false;
  const box = $('travel'); box.hidden = !WELT; if (!WELT) return;
  box.innerHTML = '<div class="tr-h">Schnellreise</div>' + Object.entries(TW.REGIONS).map(([rk, R]) => `<div class="tr-r"><b>${R.name}</b>${TW.STARTS.filter((o) => o.region === rk).map((o) => `<button data-go="${o.id}" ${found.has(o.id) ? '' : 'disabled'}>${found.has(o.id) ? o.name : 'Noch nicht entdeckt'}</button>`).join('')}</div>`).join('')
    + `<div class="tr-rec">Rekorde: ${Math.round(recs.speed * 3.6)} km/h · ${recs.air.toFixed(1).replace('.', ',')} s Airtime</div>`;
  box.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.go; $('pause').hidden = true; state = 'run'; last = performance.now(); input.reset(); toSummit('Schnellreise', id); }));
}
$('btnPause').addEventListener('click', (e) => { e.stopPropagation(); if (state === 'run') pauseOpen(); });
$('btnResume').addEventListener('click', () => { state = 'run'; $('pause').hidden = true; last = performance.now(); input.reset(); });
$('btnQuit').addEventListener('click', () => { tut.stop(); $('pause').hidden = true; if (RM?.active) { RM.stop(); state = 'menu'; P = null; $('hud').hidden = true; $('menu').hidden = false; return; } lives = 0; gameOver(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') pauseOpen(); });
window.__ski = { colliders: scenery.colliders, rider, RM, setCam, toSummit, get P() { return P; }, get state() { return state; }, input, camera, scene, renderer, start, world, DBG };
requestAnimationFrame(frame);
// Ladebild ausblenden, sobald die ersten Bilder gezeichnet sind (mindestens 1,2 s sichtbar)
{ const L = document.getElementById('loading'), t0 = performance.now(); let n = 0;
  const done = () => { if (++n < 6) return requestAnimationFrame(done); setTimeout(() => { L?.classList.add('gone'); setTimeout(() => L?.remove(), 700); }, Math.max(0, 1200 - (performance.now() - t0))); };
  requestAnimationFrame(done); }
