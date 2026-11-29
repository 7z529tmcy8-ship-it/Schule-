import { CFG } from './config.js';
import { createLoop } from './core/loop.js';
import { initInput, readInput, setInputOverride } from './core/input.js';
import { createScene } from './render/scene.js';
import { createFollowCamera } from './render/camera.js';
import { buildVehicleMesh, syncVehicleMesh } from './render/voxelModels.js';
import { createSkidmarks } from './render/skidmarks.js';
import { VEHICLES } from './entities/vehicleTypes.js';
import { createVehicle, stepVehicle } from './entities/vehicle.js';
import { collideWithWorld, impactDamage } from './entities/collision.js';
import { createWorld } from './world/world.js';
import { createWorldRenderer } from './world/worldRender.js';

const $ = id => document.getElementById(id);
const ui = {
  hud: $('hud'), speed: $('speed'), fps: $('fps'), hint: $('hint'),
  hpbar: $('hpbar'), hpfill: $('hpfill'), hptext: $('hptext'), hitFlash: $('hitFlash'),
  sideL: $('sideL'), sideR: $('sideR'),
  start: $('start'), pause: $('pause'), wrecked: $('wrecked'), wreckStats: $('wreckStats'),
};
const params = new URLSearchParams(location.search);
const debug = params.has('debug');
ui.fps.hidden = !debug;

// ---------- Aufbau ----------
const view = createScene($('game'));
const cam = createFollowCamera(view.camera);
const skids = createSkidmarks(view.scene, CFG.render.skidMarks);
const type = VEHICLES.knubbel;
const playerMesh = buildVehicleMesh(type);
view.scene.add(playerMesh.group);

let world, worldView, player;
let state = 'menu';          // menu | play | wrecked
let drivenTime = 0, runTime = 0, distance = 0;

const newSeed = () => (params.get('seed') ? Number(params.get('seed')) : (Math.random() * 2 ** 31) | 0);

function newRun(seed = newSeed()) {
  worldView?.clear();
  world = createWorld(seed);
  worldView = createWorldRenderer(view.scene, world, CFG.world.viewRadius);
  const s = world.startPoint();
  player = createVehicle(type, s.x, s.z, s.yaw);
  runTime = 0; distance = 0;
  cam.snap(player);
  worldView.update(player.x, player.z, 99);   // Startbereich komplett bauen
  updateHp();
  if (window.__bj) Object.assign(window.__bj, { player, world });
}

// ---------- Schaden ----------
let lastHp = -1;
function updateHp() {
  const hp = Math.max(0, Math.round(player.hp));
  if (hp === lastHp) return;
  lastHp = hp;
  const f = hp / type.hp;
  ui.hpfill.style.transform = `scaleX(${f})`;
  ui.hptext.textContent = hp;
  ui.hpbar.classList.toggle('mid', f <= 0.6 && f > 0.3);
  ui.hpbar.classList.toggle('low', f <= 0.3);
}

function hit(damage, impact) {
  cam.addShake(Math.min(1.2, impact * 0.06));
  if (damage <= 0) return;
  player.hp -= damage;
  ui.hitFlash.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => ui.hitFlash.classList.remove('on')));
  updateHp();
  if (player.hp <= 0) wreck();
}

function wreck() {
  state = 'wrecked';
  loop.setTimeScale(0.25);                      // kurze Zeitlupe
  setTimeout(() => {
    loop.setTimeScale(1);
    ui.wreckStats.textContent = `${Math.round(distance)} m gefahren · ${Math.floor(runTime)} s`;
    ui.wrecked.hidden = false;
  }, 900);
}

// ---------- Spielschleife ----------
function update(dt) {
  if (state === 'menu') return;
  if (state === 'play') {
    const input = readInput();
    player.steerInput = input.steer;
    player.brake = input.brake;
    if (input.steer) drivenTime += dt;
  } else {
    player.steerInput = 0; player.brake = true;   // Wrack rollt aus
  }
  const px = player.x, pz = player.z;
  stepVehicle(player, dt, world.groundAt(player.x, player.z));
  const impact = collideWithWorld(player, world);
  if (state === 'play') {
    if (impact > 0) hit(impactDamage(impact), impact);
    runTime += dt;
    distance += Math.hypot(player.x - px, player.z - pz);
  }
  skids.update(player);
}

let lastSpeedText = '';
function render(alpha, dt) {
  syncVehicleMesh(playerMesh, player, alpha);
  const pos = playerMesh.group.position;
  cam.update({ ...player, x: pos.x, z: pos.z }, dt);
  view.followSun(pos.x, pos.z);
  worldView.update(pos.x, pos.z, 2);
  view.render();

  // HUD nur ändern, wenn sich etwas ändert
  const kmh = `${Math.round(Math.abs(player.speed) * 3.6)} km/h`;
  if (kmh !== lastSpeedText) { ui.speed.textContent = kmh; lastSpeedText = kmh; }
  if (debug) ui.fps.textContent = `${loop.fps} FPS · ${worldView.count} Chunks`;
  const input = state === 'play' ? readInput() : { left: false, right: false };
  ui.sideL.classList.toggle('on', input.left);
  ui.sideR.classList.toggle('on', input.right);
  if (drivenTime > 3) ui.hint.classList.add('gone');
}

const loop = createLoop(update, render);
initInput(view.renderer.domElement);
newRun();
loop.start();

// ---------- Bildschirme ----------
function startDriving() {
  if (state === 'play') return;
  if (state === 'wrecked') newRun();
  ui.start.hidden = true;
  ui.wrecked.hidden = true;
  ui.hud.hidden = false;
  state = 'play';
}

function setPaused(p) {
  if (state !== 'play') return;
  loop.pause(p);
  ui.pause.hidden = !p;
}

$('btnGo').addEventListener('click', startDriving);
$('btnAgain').addEventListener('click', startDriving);
$('btnPause').addEventListener('click', () => setPaused(true));
$('btnResume').addEventListener('click', () => setPaused(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
window.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') setPaused(!loop.paused);
  if (e.code === 'Enter' && state !== 'play') startDriving();
});

// ---------- Test-Haken (für automatische Tests) ----------
window.__bj = {
  player, world, loop, cfg: CFG,
  start: startDriving, setInput: setInputOverride, newRun,
  get state() { return state; },
  teleport(x, z, yaw = 0) { Object.assign(player, { x, z, yaw, prevX: x, prevZ: z, prevYaw: yaw, vx: 0, vz: 0 }); cam.snap(player); },
};
