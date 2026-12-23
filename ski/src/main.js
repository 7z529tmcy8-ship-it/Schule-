// GIPFELRAUSCH – Ski und Snowboard aus der Ich-Perspektive. Endlose Abfahrt, Kicker, Tricks, Slalom, Sonnenuntergang.
import * as THREE from 'three';
import { createWorld, createLift } from './world.js';
import { createSky } from './sky.js';
import { createPlayer } from './player.js';
import { createViewModel } from './viewmodel.js';
import { createSpray, createFlakes, createSpeedLines } from './fx.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { zoneAt, zoneIdx, gateSlot, center, heightAt } from './terrain.js';

const $ = (id) => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.6 : 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false;
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(74, 1, 0.08, 1400);
const sky = createSky(scene); sky.setShadowSize(touch ? 1024 : 2048);
const world = createWorld(scene), lift = createLift(scene);
const vm = createViewModel(), spray = createSpray(scene), flakes = createFlakes(scene), lines = createSpeedLines($('fx2d'));
const input = createInput($('touch')), audio = createAudio();

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); const k = renderer.getPixelRatio() * h / 900; spray.mat.uniforms.uScale.value = k; flakes.mat.uniforms.uScale.value = k * 0.35; }
addEventListener('resize', resize); resize();

// ---------- Spielstand
const BEST = 'gipfelrausch-best';
let best = 0; try { best = +localStorage.getItem(BEST) || 0; } catch { /* egal */ }
let gear = 'ski'; try { gear = localStorage.getItem('gipfelrausch-gear') || 'ski'; } catch { /* egal */ }
let P = null, state = 'menu', score = 0, lives = 3, combo = 1, comboT = 0, flash = 0, lastZone = -1, gateIdx = 0, gateStreak = 0, bestTrick = '', bestPts = 0, time = 0, shake = 0;
const DBG = { freeze: false };
const cam = { pitch: 0, roll: 0, eye: 1.6, fov: 74, yawOff: 0 };

function newRun() {
  P = createPlayer(gear); vm.setGear(gear);
  score = 0; lives = 3; combo = 1; comboT = 0; lastZone = -1; gateIdx = 0; gateStreak = 0; bestTrick = ''; bestPts = 0; gateIdx = Math.ceil(10 / 28);
  world.update(P.x, P.z, 999);
  state = 'run'; $('menu').hidden = true; $('over').hidden = true; $('hud').hidden = false; input.reset(); updLives();
  popup('Los!', '', 'big');
}
function updLives() { $('lives').innerHTML = [0, 1, 2].map((i) => `<i class="${i < lives ? 'on' : ''}"></i>`).join(''); }
function addScore(p, label, sub = '') { const v = Math.round(p * combo); score += v; comboT = 3.2; combo = Math.min(5, combo + 0.5); popup(label, `+${v.toLocaleString('de-DE')}${combo > 1.4 ? `  ×${combo.toFixed(1).replace('.', ',')}` : ''}${sub ? `  ${sub}` : ''}`); }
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
  state = 'over'; $('hud').hidden = true;
  const dist = Math.round(P.maxS), nb = score > best; if (nb) { best = score; try { localStorage.setItem(BEST, String(best)); } catch { /* egal */ } }
  $('over').hidden = false;
  $('ovScore').textContent = score.toLocaleString('de-DE');
  $('ovInfo').innerHTML = `<div><span>Strecke</span><b>${dist.toLocaleString('de-DE')} m</b></div><div><span>Bester Trick</span><b>${bestTrick || '–'}</b></div><div><span>Rekord</span><b>${best.toLocaleString('de-DE')}${nb ? ' · NEU!' : ''}</b></div>`;
}

// ---------- Ereignisse aus der Physik
function handleEvents() {
  for (const e of P.events.splice(0)) {
    if (e.t === 'jump') audio.jump();
    else if (e.t === 'miss') { audio.miss(); addScore(150, 'Knapp!'); }
    else if (e.t === 'land') {
      audio.land(e.hard); shake = Math.min(1, e.hard * 0.06);
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      spray.emit(P.x + fx * 1.2, P.y + 0.1, P.z + fz * 1.2, P.vx * 0.5, 2.5, P.vz * 0.5, 5, Math.min(60, 14 + e.hard * 3), 1.4);
      if (e.air > 0.45) {
        const name = trickName(e), n = (e.spins / 180) + e.flips * 2;
        const pts = Math.round(e.air * 220 + e.spins * 2.2 + e.flips * 1200);
        const label = name || (e.air > 1.2 ? 'Big Air' : 'Air');
        if (name && pts > bestPts) { bestTrick = name; bestPts = pts; }
        addScore(pts, label, `${e.air.toFixed(1).replace('.', ',')} s${e.sw ? ' · Switch' : ''}`); if (n) audio.trick(n);
      }
    } else if (e.t === 'crash') {
      audio.crash(); flash = 0.9; shake = 1; combo = 1; lives--; updLives(); popup(e.why, lives > 0 ? `noch ${lives} Leben` : 'Ende der Abfahrt', 'bad');
      spray.emit(P.x, P.y + 0.5, P.z, P.vx * 0.3, 3, P.vz * 0.3, 7, 90, 1.8, 1.3);
    } else if (e.t === 'respawn') { if (lives <= 0) gameOver(); else P.respawn(); }
  }
}

// ---------- Kamera aus der Ich-Perspektive
const tmpV = new THREE.Vector3();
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

// ---------- Spielschleife
let last = performance.now(), acc = 0, fpsT = 0, fpsN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  if (state === 'menu' || !P) { menuView(dt); return; }
  if (state === 'run' && DBG.freeze) { world.update(P.x, P.z, 99); updateCamera(dt); render(dt); return; }
  if (state === 'run') {
    input.update(!P.ground);
    acc += dt; const H = 1 / 120; let n = 0;
    while (acc >= H && n < 8) { P.step(H, input, world); acc -= H; n++; }
    handleEvents();
    // Punkte fürs Fahren, Kombo läuft ab
    score += P.ground && P.crash <= 0 ? P.speed * dt * 1.2 : 0;
    if ((comboT -= dt) <= 0) combo = 1;
    // Tore
    while (gateIdx * 28 + 14 < -P.z) {
      const G = gateSlot(gateIdx++); if (!G || P.crash > 0) continue;
      const ok = Math.abs(P.x - G.x) < 2.7; audio.gate(ok);
      if (ok) { gateStreak++; addScore(120 * gateStreak, 'Tor', `${gateStreak} in Folge`); } else { gateStreak = 0; popup('Tor verpasst', '', 'bad'); }
    }
    // neue Zone
    const zi = zoneIdx(-P.z); if (zi !== lastZone) { lastZone = zi; if (zi > 0) popup(zoneAt(-P.z).name, `${(zi * 0.9).toFixed(1).replace('.', ',')} km`, 'zone'); }
    // Effekte: Schnee spritzt beim Carven, Bremsen und im Tiefschnee
    if (P.ground && P.crash <= 0 && P.speed > 4) {
      const slip = P.side + P.brake * 6 + Math.abs(P.steerS) * P.speed * 0.15;
      if (slip > 1.5) {
        const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), sd = -Math.sign(P.steerS || 1);
        spray.emit(P.x + fx * 1.5 - fz * sd * 0.6, P.y + 0.05, P.z + fz * 1.5 + fx * sd * 0.6, P.vx * 0.55 - fz * sd * slip * 0.4, 1.2 + slip * 0.15, P.vz * 0.55 + fx * sd * slip * 0.4, 1.5, Math.min(5, Math.floor(slip * 0.5)), 1);
      }
    }
    audio.update(P.speed, P.side + P.brake * 4, !P.ground, P.crash > 0);
    world.update(P.x, P.z, 1);
    updateCamera(dt);
    // HUD
    $('speed').innerHTML = `${Math.round(P.speed * 3.6)}<small>km/h</small>`;
    $('score').textContent = Math.round(score).toLocaleString('de-DE');
    $('dist').textContent = `${Math.max(0, Math.round(-P.z)).toLocaleString('de-DE')} m`;
    $('combo').textContent = combo > 1.4 ? `×${combo.toFixed(1).replace('.', ',')}` : '';
    $('air').classList.toggle('show', !P.ground && P.air > 0.25 && P.crash <= 0);
    $('air').textContent = !P.ground ? `${P.air.toFixed(1).replace('.', ',')} s${Math.abs(P.spin) > 2.6 ? ` · ${Math.round(Math.abs(P.spin) / Math.PI) * 180}` : ''}` : '';
  }
  render(dt);
  fpsN++; if ((fpsT += dt) > 1) { $('fps').textContent = `${fpsN} fps`; fpsN = 0; fpsT = 0; }
}
function render(dt) {
  const hor = sky.update(camera.position, Math.max(0, -P.z), tmpV.set(P.x, P.y, P.z));
  lift.update(-P.z, time); spray.update(dt); flakes.update(dt, camera.position);
  vm.update(dt, camera, P, sky.sun.position.clone().sub(sky.sun.target.position).normalize(), sky.sun.color);
  renderer.clear(); renderer.render(scene, camera);
  if (P.crash <= 0) { renderer.clearDepth(); renderer.render(vm.scene, camera); }
  flash = Math.max(0, flash - dt * 1.6);
  lines.draw(dt, P.speed, flash);
  void hor;
}
// Startbildschirm: langsamer Flug über die Piste
function menuView(dt) {
  if (!P) { P = createPlayer(gear); world.update(P.x, P.z, 999); }
  const s = 60 + time * 9, x = center(s) + Math.sin(time * 0.2) * 14, z = -s;
  camera.position.set(x, heightAt(x, z) + 7 + Math.sin(time * 0.3) * 2, z);
  camera.rotation.set(-0.2, Math.atan2(-(center(s + 40) - center(s)), 40) + Math.sin(time * 0.15) * 0.35, 0, 'YXZ');
  camera.fov = 70; camera.updateProjectionMatrix();
  P.x = x; P.z = z; P.y = heightAt(x, z);
  world.update(x, z, 1);
  const hor = sky.update(camera.position, 0, tmpV.set(x, P.y, z)); void hor;
  lift.update(s, time); flakes.update(dt, camera.position);
  renderer.clear(); renderer.render(scene, camera); lines.draw(dt, 0, 0);
}

// ---------- Menüs
function setGear(g) { gear = g; try { localStorage.setItem('gipfelrausch-gear', g); } catch { /* egal */ } document.querySelectorAll('[data-gear]').forEach((b) => b.classList.toggle('on', b.dataset.gear === g)); }
document.querySelectorAll('[data-gear]').forEach((b) => b.addEventListener('click', () => setGear(b.dataset.gear)));
setGear(gear);
$('best').textContent = best ? `Rekord ${best.toLocaleString('de-DE')}` : '';
const start = () => { audio.init(); audio.resume(); newRun(); };
$('btnStart').addEventListener('click', start);
$('btnAgain').addEventListener('click', start);
$('btnMenu').addEventListener('click', () => { $('over').hidden = true; $('menu').hidden = false; state = 'menu'; P = null; $('best').textContent = best ? `Rekord ${best.toLocaleString('de-DE')}` : ''; });
$('btnPause').addEventListener('click', (e) => { e.stopPropagation(); if (state === 'run') { state = 'pause'; $('pause').hidden = false; } });
$('btnResume').addEventListener('click', () => { state = 'run'; $('pause').hidden = true; last = performance.now(); input.reset(); });
$('btnQuit').addEventListener('click', () => { $('pause').hidden = true; lives = 0; gameOver(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') { state = 'pause'; $('pause').hidden = false; } });
window.__ski = { get P() { return P; }, get state() { return state; }, input, camera, scene, renderer, start, world, DBG };
requestAnimationFrame(frame);
