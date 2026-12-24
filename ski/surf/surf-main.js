// Wellenlabor: eine einzelne, reitbare Welle (mit nachfolgenden Wellen eines Sets) zum Abstimmen der Surf-Physik.
// Erst wenn das hier gut funktioniert, kommen Ozean und Küste. Die Physik steckt komplett in ../src/surf.js und
// ../src/wave.js (mit Tests); diese Datei zeichnet nur und verteilt die Eingaben.
import * as THREE from 'three';
import { createWaveField, WAVE_PRESETS } from '../src/wave.js';
import { createSurfer, SURF } from '../src/surf.js';
import { createRider } from '../src/rider.js';
import { createInput } from '../src/input.js';
import { createWaterView } from './water-view.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
// Der Wasser-Shader zeichnet Kontaktabdunklung und Boardspur selbst; kein teurer Schattenpass.
renderer.shadowMap.enabled = false; renderer.info.autoReset = false;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.1, 2500);
const SKY_H = new THREE.Color(0xbfe3ef), SKY_Z = new THREE.Color(0x3d8fc9);
scene.fog = new THREE.Fog(0xa9d6e6, 120, 900);

// ---------- Himmel, Licht
const SUN = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();
{ const g = new THREE.SphereGeometry(2000, 32, 16), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uH: { value: SKY_H }, uZ: { value: SKY_Z }, uS: { value: SUN } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: 'uniform vec3 uH, uZ, uS; varying vec3 vD; void main(){ float h = max(vD.y, 0.0); vec3 c = mix(uH, uZ, pow(h, 0.5)); float s = max(dot(normalize(vD), uS), 0.0); c += vec3(1.0, 0.92, 0.75) * (pow(s, 900.0) * 3.0 + pow(s, 30.0) * 0.18); gl_FragColor = vec4(c, 1.0); }' });
  const sky = new THREE.Mesh(g, m); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky); scene.userData.sky = sky; }
scene.add(new THREE.HemisphereLight(0xcfeaff, 0x1d5866, 1.0));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
scene.add(sun, sun.target);

// ---------- Wasser (eigenes Surf-Rendering, gleiche Geometrie wie die Physik)
// Welle aus der Adresse (?welle=entspannt|standard|gross|monster); ohne Angabe: Auswahlmenü, dahinter läuft die Standardwelle
const PRESET = new URLSearchParams(location.search).get('welle'), PK = WAVE_PRESETS[PRESET] ? PRESET : 'standard', MENU = !WAVE_PRESETS[PRESET];
const F = createWaveField({ seed: 7, preset: PK });
const water = createWaterView(scene, F, SUN);

// ---------- Spritzwasser beim Carven
const spray = (() => {
  const N = 1100, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N); let k = 0; pos.fill(-99);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const texels = new Uint8Array(16 * 16 * 4);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const k = (j * 16 + i) * 4, r = Math.hypot((i - 7.5) / 7.5, (j - 7.5) / 7.5);
    texels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - r * r) ** 2)], k);
  }
  const dot = new THREE.DataTexture(texels, 16, 16); dot.needsUpdate = true; dot.magFilter = THREE.LinearFilter; dot.minFilter = THREE.LinearFilter;
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, map: dot, size: 0.14, transparent: true, opacity: 0.88, depthWrite: false, alphaTest: .015 })); m.frustumCulled = false; scene.add(m);
  return {
    emit(x, y, z, vx, vy, vz, n) { for (let i = 0; i < n; i++) { const q = k++ % N; pos.set([x, y, z], q * 3); vel.set([vx + (Math.random() - 0.5) * 2, vy + Math.random() * 2, vz + (Math.random() - 0.5) * 2], q * 3); life[q] = 0.4 + Math.random() * 0.55; } },
    update(dt) { for (let q = 0; q < N; q++) { if (life[q] <= 0) { pos[q * 3 + 1] = -99; continue; } life[q] -= dt; vel[q * 3 + 1] -= 9.81 * dt; for (let a = 0; a < 3; a++) pos[q * 3 + a] += vel[q * 3 + a] * dt; } g.attributes.position.needsUpdate = true; },
  };
})();

// ---------- Fahrer, Eingabe
const P = createSurfer(F, WAVE_PRESETS[PK].surf || {}); P.placeAt(0, 60);
// ---------- Wellenauswahl
{ const menu = $('menu'), list = $('menu-list');
  for (const [k, W] of Object.entries(WAVE_PRESETS)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'wave-card' + (k === 'monster' ? ' hot' : '');
    b.innerHTML = `<b>${W.name}</b><span>${W.info}</span><i style="--h:${Math.round(W.A[0] * 6 + 16)}px"></i>`; b.addEventListener('click', () => { location.search = `?welle=${k}`; }); list.append(b); }
  if (MENU) { menu.classList.add('open'); $('menu-close').textContent = 'Einfach Standard nehmen'; } else $('wave-name').textContent = WAVE_PRESETS[PK].name;
  $('wave-btn').addEventListener('click', () => menu.classList.add('open'));
  $('menu-close').addEventListener('click', () => { if (!MENU) menu.classList.remove('open'); else location.search = '?welle=standard'; }); }
const rider = createRider(scene, { surf: true }); rider.reset();
const input = createInput(renderer.domElement); input.mode = 'board';
const inp = { steer: 0, spinImp: 0, flipImp: 0, hold: false };

// ---------- Kamera: vom Wellental aus schräg auf die tatsächliche, reitbare Vorderseite.
const cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), init: false, mode: 'hinten', dir: 0, ang: 0 };
const want = new THREE.Vector3(), look = new THREE.Vector3(), cameraInfo = {};
function updateCamera(dt) {
  F.info(P.x, P.z, P.t, cameraInfo);
  const I = cameraInfo, heading = Math.abs(P.vx) > 2 ? Math.sign(P.vx) : (P.wave?.bDir || cam.dir || 1);
  if (!cam.init) cam.dir = heading;
  cam.dir += (heading - cam.dir) * (1 - Math.exp(-2.2 * dt));
  // Talposition aus dem wirklichen Profil: bei höherer Welle und beim Cutback nicht in die Wand geraten.
  const toTrough = I.w ? Math.max(3.9, Math.min(5.8, I.Lf * .56 - I.xi)) : 5.0;
  if (cam.mode === 'seite') {
    want.set(P.x + cam.dir * 2.8, 0, P.z + toTrough);
    want.y = F.height(want.x, want.z, P.t) + .52;
    look.set(P.x - cam.dir * 1.8, P.y + .65, P.z - .8);
  } else {
    // Verfolgerkamera wie beim Snowboard: hinter dem Fahrer, leicht erhöht, Blick in Fahrtrichtung.
    // Richtung = Bewegung relativ zur Welle (sonst zeigt die Kamera wegen der Wellenbewegung schräg zum Strand);
    // bei wenig Fahrt nach der Boardrichtung. Winkel weich nachgeführt, damit Cutbacks nicht ruckeln.
    const rx = P.vx, rz = P.vz - F.c, rs = Math.hypot(rx, rz);
    const target = rs > 2 ? Math.atan2(rx, rz) : Math.atan2(-Math.sin(P.yaw), -Math.cos(P.yaw));
    if (!cam.init) cam.ang = target;
    let d = target - cam.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.ang += d * (1 - Math.exp(-3 * dt));
    const ux = Math.sin(cam.ang), uz = Math.cos(cam.ang);
    want.set(P.x - ux * 6.5, 0, P.z - uz * 6.5);
    want.y = Math.max(P.y, F.height(want.x, want.z, P.t)) + 2.3;
    look.set(P.x + ux * 5, P.y + 0.9, P.z + uz * 5);
  }
  if (!cam.init) { cam.pos.copy(want); cam.look.copy(look); cam.init = true; }
  cam.pos.lerp(want, 1 - Math.exp(-4.4 * dt)); cam.look.lerp(look, 1 - Math.exp(-6 * dt));
  const hw = F.height(cam.pos.x, cam.pos.z, P.t) + .46;
  cam.pos.y = Math.max(cam.pos.y, hw);
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
}
function toggleCamera() {
  cam.mode = cam.mode === 'seite' ? 'hinten' : 'seite';
  $('cam-toggle').textContent = cam.mode === 'seite' ? 'Kamera: Seite' : 'Kamera: Hinten';
}
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'c' && !e.repeat) toggleCamera(); });
$('cam-toggle').addEventListener('click', toggleCamera);

// ---------- Meldungen
let msgT = 0;
function msg(a, b = '') { const el = $('msg'); el.innerHTML = a + (b ? `<small>${b}</small>` : ''); el.style.opacity = 1; msgT = 1.6; }
function onEvents() {
  for (const e of P.events.splice(0)) {
    if (e.t === 'land' && e.air > 0.3) { rider.onLand(e); const tr = [e.spins ? `${e.spins}°` : '', e.flips ? `${e.flips}× ${e.dir > 0 ? 'Front' : 'Back'}flip` : ''].filter(Boolean).join(' + '); msg(tr || 'Air', `${e.grade === 'perfekt' ? 'Perfekt' : e.grade === 'sauber' ? 'Sauber' : 'Wackelig'} · ${e.air.toFixed(1)} s Luft`); }
    else if (e.t === 'land') rider.onLand(e);
    else if (e.t === 'crash') msg('Wipeout!', e.why);
    else if (e.t === 'newWave') { cam.init = false; msg('Neue Welle', 'Zurück auf die Flanke'); }
    else if (e.t === 'respawn') cam.init = false;
    else if (e.t === 'switch') rider.onLand({ sw: true });
  }
}

// ---------- Schleife
let carveCarry = 0, lipCarry = 0;
let last = performance.now(), fpsT = 0, fpsN = 0, fps = 0, ms = 0, rideShown = 0;
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h') document.body.classList.toggle('hide'); });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
const DBG = { freeze: false };
function frame(now) {
  const elapsed = Math.max(0, (now - last) / 1000), dt = Math.min(0.1, elapsed); last = now; fpsT += elapsed; fpsN++; ms += (elapsed * 1000 - ms) * 0.1;
  if (fpsT > 0.5) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
  if (!DBG.freeze) {
    input.update(!P.ground, dt); if ($('menu').classList.contains('open')) { input.steer = 0; input.spinImp = 0; input.flipImp = 0; } inp.steer = input.steer; inp.spinImp += input.spinImp; inp.flipImp += input.flipImp; inp.hold = input.hold;
    P.advance(dt, inp); onEvents();
    if (P.ground && P.crash <= 0 && (Math.abs(P.steerS) > 0.35 || P.side > 2) && P.speed > 6) { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), s = Math.sign(P.steerS || 1); carveCarry += dt * 85; const n = Math.floor(carveCarry); carveCarry -= n; spray.emit(P.x + fz * 0.3 * s, P.y + 0.1, P.z - fx * 0.3 * s, P.vx * 0.3 - fz * s * 3, 2.5, P.vz * 0.3 + fx * s * 3, n); }
  }
  // Gischt an der rollenden Kante (mit der Zeit, nicht mit der Bildrate).
  if (!DBG.freeze || DBG.fx) {
    lipCarry += dt * 165; const n = Math.floor(lipCarry); lipCarry -= n;
    const w = P.wave, fr = w ? F.breakX(w.i, P.t) : null;
    if (fr != null && Math.abs(fr - P.x) < 100) {
      const age = P.t - w.t0 - w.bA;
      for (let j = 0; j < n && age > 0; j++) {
        const x = fr - w.bDir * (3 + Math.random() * 19), L = F.localAt(w.i, x, P.t);
        if (L.A < .4 || Math.random() > Math.min(1, age / 8)) continue;
        spray.emit(x, F.height(x, L.zc, P.t) + .12, L.zc + .18, -w.bDir * 1.0, 1.1 + L.A * .48, F.c * .85, 1);
      }
    }
  }
  spray.update(dt);
  rider.update(dt, P); updateCamera(dt);
  // Wasser um den Fahrer und Kamera; Sonne behält ihre Richtung.
  water.update(P, camera);
  sun.position.set(P.x, P.y, P.z).addScaledVector(SUN, 150); sun.target.position.set(P.x, P.y, P.z);
  scene.userData.sky.position.copy(camera.position);
  // Anzeige
  const kmh = Math.round(P.speed * 3.6); $('spd').innerHTML = `${kmh}<small>km/h</small>`;
  if (Math.abs(P.rideT - rideShown) > 0.25) { rideShown = P.rideT; $('ride').textContent = `Auf der Welle: ${P.rideT.toFixed(0)} s`; }
  $('energy').firstChild.style.width = `${Math.round(Math.min(1, P.onFace * 0.6 + (P.pump || 0) / SURF.pump * 0.6) * 100)}%`;
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').style.opacity = 0; }
  input.dots($('dots'));
  renderer.info.reset(); renderer.render(scene, camera);
  const i = renderer.info.render; $('perf').textContent = `${fps.toFixed(0)} FPS · ${ms.toFixed(1)} ms\n${i.calls} Calls · ${Math.round(i.triangles / 1000)} k Dreiecke\nPhysik: fester Schritt 1/120 s\nWelle ${P.wave ? P.wave.i : '–'} · Lage ${P.xi.toFixed(1)} m`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__surf = { P, F, DBG, camera, renderer, SURF, step(n, steer = 0) { for (let k = 0; k < n; k++) P.step(SURF.step, { steer }); P.events.length = 0; }, cam };
