import { CFG } from './config.js';
import { createLoop } from './core/loop.js';
import { initInput, readInput, setInputOverride } from './core/input.js';
import { createScene } from './render/scene.js';
import { createFollowCamera } from './render/camera.js';
import { buildVehicleMesh, syncVehicleMesh } from './render/voxelModels.js';
import { createTestGround } from './render/testGround.js';
import { createSkidmarks } from './render/skidmarks.js';
import { VEHICLES } from './entities/vehicleTypes.js';
import { createVehicle, stepVehicle } from './entities/vehicle.js';

const $ = id => document.getElementById(id);
const ui = {
  hud: $('hud'), speed: $('speed'), fps: $('fps'), hint: $('hint'),
  sideL: $('sideL'), sideR: $('sideR'),
  start: $('start'), pause: $('pause'),
};
const debug = new URLSearchParams(location.search).has('debug');
ui.fps.hidden = !debug;

// ---------- Aufbau ----------
const view = createScene($('game'));
const cam = createFollowCamera(view.camera);
const ground = createTestGround(view.scene, 7);
const skids = createSkidmarks(view.scene, CFG.render.skidMarks);

const type = VEHICLES.knubbel;
// Start-Blickrichtung: "nach oben" auf dem Bildschirm (weg von der Kamera)
const player = createVehicle(type, 0, 0, CFG.camera.yawDeg * Math.PI / 180);
const playerMesh = buildVehicleMesh(type);
view.scene.add(playerMesh.group);

let playing = false;
let drivenTime = 0;

// ---------- Spielschleife ----------
function update(dt) {
  if (!playing) return;
  const input = readInput();
  player.steerInput = input.steer;
  player.brake = input.brake;
  stepVehicle(player, dt);
  skids.update(player);
  if (Math.abs(input.steer) > 0) drivenTime += dt;
}

let lastSpeedText = '';
function render(alpha, dt) {
  syncVehicleMesh(playerMesh, player, alpha);
  const pos = playerMesh.group.position;
  cam.update({ ...player, x: pos.x, z: pos.z }, dt);
  view.followSun(pos.x, pos.z);
  ground.update(pos.x, pos.z);
  view.render();

  // HUD nur ändern, wenn sich etwas ändert
  const kmh = `${Math.round(Math.abs(player.speed) * 3.6)} km/h`;
  if (kmh !== lastSpeedText) { ui.speed.textContent = kmh; lastSpeedText = kmh; }
  if (debug) ui.fps.textContent = `${loop.fps} FPS`;
  const input = playing ? readInput() : { left: false, right: false };
  ui.sideL.classList.toggle('on', input.left);
  ui.sideR.classList.toggle('on', input.right);
  if (drivenTime > 3) ui.hint.classList.add('gone');
}

const loop = createLoop(update, render);
initInput(view.renderer.domElement);
cam.snap(player);
loop.start();

// ---------- Bildschirme ----------
function startDriving() {
  ui.start.hidden = true;
  ui.hud.hidden = false;
  playing = true;
}

function setPaused(p) {
  if (!playing) return;
  loop.pause(p);
  ui.pause.hidden = !p;
}

$('btnGo').addEventListener('click', startDriving);
$('btnPause').addEventListener('click', () => setPaused(true));
$('btnResume').addEventListener('click', () => setPaused(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
window.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') setPaused(!loop.paused);
  if (e.code === 'Enter' && !playing) startDriving();
});

// ---------- Test-Haken (für automatische Tests) ----------
window.__bj = { player, loop, start: startDriving, setInput: setInputOverride, cfg: CFG };
