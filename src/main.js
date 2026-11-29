import { CFG } from './config.js';
import { createLoop } from './core/loop.js';
import { initInput, readInput, setInputOverride } from './core/input.js';
import { createScene } from './render/scene.js';
import { createFollowCamera } from './render/camera.js';
import { buildVehicleMesh, syncVehicleMesh, wreckVehicleMesh } from './render/voxelModels.js';
import { createSkidmarks } from './render/skidmarks.js';
import { VEHICLES } from './entities/vehicleTypes.js';
import { createVehicle, stepVehicle } from './entities/vehicle.js';
import { collideWithWorld, impactDamage } from './entities/collision.js';
import { createWorld } from './world/world.js';
import { createWorldRenderer } from './world/worldRender.js';
import { collideVehicles, vehicleDamage } from './entities/vehicleCollision.js';
import { createParticles } from './fx/particles.js';
import { createPolice } from './police/police.js';
import { createWanted } from './police/wanted.js';
import { createCoins } from './world/coins.js';
import { createPopups } from './ui/popups.js';
import { loadSave, writeSave } from './meta/save.js';

const $ = id => document.getElementById(id);
const ui = {
  hud: $('hud'), fps: $('fps'), hint: $('hint'), score: $('score'), coins: $('coins'), combo: $('combo'),
  records: $('records'), result: $('result'),
  busted: $('busted'), sirens: $('sirens'), heatfill: $('heatfill'), banner: $('banner'), hpbar: $('hpbar'), hpfill: $('hpfill'), hptext: $('hptext'), hitFlash: $('hitFlash'),
  sideL: $('sideL'), sideR: $('sideR'),
  start: $('start'), pause: $('pause'), wrecked: $('wrecked'),
};
const params = new URLSearchParams(location.search);
const debug = params.has('debug');
ui.fps.hidden = !debug;

// ---------- Aufbau ----------
const view = createScene($('game'));
const cam = createFollowCamera(view.camera);
const skids = createSkidmarks(view.scene, CFG.render.skidMarks);
const type = VEHICLES.knubbel;
let playerMesh = null;
const particles = createParticles(view.scene, CFG.render.particles);
const police = createPolice(view.scene, {
  onWallHit(v, impact) { if (impact > 8) particles.sparks(v.x, v.z, 4); },
  onDestroyed: v => destroyVehicle(v),
});

const wanted = createWanted(level => showLevelUp(level));
const coins = createCoins(view.scene, () => world, { magnet: CFG.coins.magnet });
const popups = createPopups($('popups'), view.camera);
const save = loadSave();
const fmt = n => Math.floor(n).toLocaleString('de-DE');

let world, worldView, player;
let state = 'menu';          // menu | play | wrecked
let drivenTime = 0, runTime = 0, distance = 0, copsDestroyed = 0;
let score = 0, runCoins = 0, combo = 0, lastKill = -99, nearMisses = 0, bestCombo = 0;

const newSeed = () => (params.get('seed') ? Number(params.get('seed')) : (Math.random() * 2 ** 31) | 0);

function newRun(seed = newSeed()) {
  worldView?.clear();
  police.clear();
  wanted.reset();
  lastLevelShown = -1;
  particles.clear();
  playerMesh?.group.removeFromParent();
  playerMesh = buildVehicleMesh(type);
  view.scene.add(playerMesh.group);
  world = createWorld(seed);
  worldView = createWorldRenderer(view.scene, world, CFG.world.viewRadius);
  const s = world.startPoint();
  player = createVehicle(type, s.x, s.z, s.yaw);
  runTime = 0; distance = 0; copsDestroyed = 0; updateBusted();
  score = 0; runCoins = 0; combo = 0; lastKill = -99; nearMisses = 0; bestCombo = 0;
  coins.reset(); updateScoreHud(true);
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

// ---------- Fahndungsanzeige ----------
let lastLevelShown = -1, bannerTimer = 0;
function updateWantedHud() {
  if (wanted.level !== lastLevelShown) {
    lastLevelShown = wanted.level;
    const max = 6;   // Stufen 5 und 6 kommen in Etappe 8
    ui.sirens.innerHTML = Array.from({ length: max }, (_, i) =>
      `<span class="${i <= wanted.level ? 'on' : ''}${i >= wanted.maxLevel ? ' locked' : ''}">🚨</span>`).join('');
  }
  ui.heatfill.style.transform = `scaleX(${wanted.progress})`;
}

const LEVEL_TEXT = ['', 'Abfangjäger im Anmarsch!', 'Transporter und Straßensperren!', 'Die Gelände-Jeeps kommen!'];
function showLevelUp(level) {
  police.onLevelUp(CFG.wanted.levels[level]);
  ui.banner.innerHTML = `<b>FAHNDUNGSSTUFE ${level + 1}</b><span>${LEVEL_TEXT[level] ?? ''}</span>`;
  ui.banner.classList.remove('show');
  void ui.banner.offsetWidth;                  // Animation neu starten
  ui.banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => ui.banner.classList.remove('show'), 2600);
  cam.addShake(0.4);
}

function updateBusted() { ui.busted.textContent = `🚓 ${copsDestroyed}`; }

// ---------- Punkte und Münzen ----------
let shownScore = -1, shownCoins = -1;
function updateScoreHud(force) {
  const s = Math.floor(score);
  if (force || s !== shownScore) { ui.score.textContent = fmt(s); shownScore = s; }
  if (force || runCoins !== shownCoins) { ui.coins.textContent = `🪙 ${runCoins}`; shownCoins = runCoins; }
  const comboOn = combo > 1 && runTime - lastKill < CFG.score.comboWindow;
  ui.combo.classList.toggle('on', comboOn);
  if (comboOn) ui.combo.textContent = `Kombo ×${combo}`;
}

function copDestroyedScore(v) {
  const S = CFG.score, lvl = wanted.level + 1;
  combo = runTime - lastKill < S.comboWindow ? Math.min(S.comboMax, combo + 1) : 1;
  lastKill = runTime;
  bestCombo = Math.max(bestCombo, combo);
  const pts = (v.type.mass >= 2 ? S.perHeavy : S.perCop) * lvl * combo;
  score += pts;
  popups.show(v.x, v.z, `+${pts}${combo > 1 ? ` <small>×${combo}</small>` : ''}`, combo > 2 ? 'big' : '');
  // Knapp vorbei: war gerade ganz nah am Spieler, hat ihn aber nicht selbst gerammt
  if (runTime - (v.closeT ?? -99) < 1 && runTime - (v.playerHitT ?? -99) > 1) {
    score += S.nearMiss * lvl;
    nearMisses++;
    setTimeout(() => popups.show(player.x, player.z, `Knapp! +${S.nearMiss * lvl}`), 250);
  }
}

// Fahrzeug explodiert: Partikel, Wackeln, Druckwelle (kann Kettenreaktionen auslösen)
function destroyVehicle(v) {
  if (v.dead) return;
  v.dead = true;
  v.hp = 0;
  const E = CFG.explosion;
  const pal = v.type.palette;
  particles.explosion(v.x, v.z, [pal.body, pal.stripe ?? pal.roof, 0x333333, 0x555555]);
  const dPlayer = Math.hypot(v.x - player.x, v.z - player.z);
  cam.addShake(Math.max(0, 1.4 - dPlayer / 30));

  if (v === player) { wreckVehicleMesh(playerMesh); wreck(); }
  else {
    police.markWrecked(v);
    if (state === 'play') {
      copsDestroyed++; updateBusted();
      copDestroyedScore(v);
      wanted.add(v.type.mass >= 2 ? CFG.wanted.perHeavy : CFG.wanted.perCop);
    }
  }

  for (const u of allVehicles()) {
    if (u === v) continue;
    const dx = u.x - v.x, dz = u.z - v.z, d = Math.hypot(dx, dz);
    if (d > E.radius || d < 1e-3) continue;
    const f = 1 - d / E.radius;
    u.vx += (dx / d) * E.push * f; u.vz += (dz / d) * E.push * f;
    if (u.dead) continue;
    if (u === player) hit(E.damage * f, 10);
    else { u.hp -= E.damage * f; if (u.hp <= 0) destroyVehicle(u); }
  }
}

function allVehicles() { return [player, ...police.list.map(c => c.v)]; }

function hit(damage, impact) {
  cam.addShake(Math.min(1.2, impact * 0.06));
  if (damage <= 0) return;
  player.hp -= damage;
  ui.hitFlash.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => ui.hitFlash.classList.remove('on')));
  updateHp();
  if (player.hp <= 0) destroyVehicle(player);
}

function wreck() {
  state = 'wrecked';
  loop.setTimeScale(0.25);                      // kurze Zeitlupe

  // Ergebnis berechnen und speichern
  const final = Math.floor(score);
  const bonus = Math.floor(final / CFG.score.pointsPerBonusCoin);
  const record = final > save.best;
  save.coins += runCoins + bonus;
  save.best = Math.max(save.best, final);
  save.bestTime = Math.max(save.bestTime, Math.floor(runTime));
  save.bestLevel = Math.max(save.bestLevel, wanted.level + 1);
  save.stats.runs++;
  save.stats.copsDestroyed += copsDestroyed;
  save.stats.timePlayed += Math.floor(runTime);
  save.stats.coinsCollected += runCoins;
  writeSave(save);

  const t = Math.floor(runTime);
  ui.result.innerHTML = `
    <div class="row total"><span>Punkte</span><b>${fmt(final)}${record ? '<span class="new">NEU!</span>' : ''}</b></div>
    <div class="row"><span>Bestwert</span><b>${fmt(save.best)}</b></div>
    <div class="row"><span>⏱ Zeit</span><b>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b></div>
    <div class="row"><span>🚓 Zerstört</span><b>${copsDestroyed}${bestCombo > 1 ? ` · beste Kombo ×${bestCombo}` : ''}</b></div>
    <div class="row"><span>🚨 Fahndungsstufe</span><b>${wanted.level + 1}</b></div>
    <div class="row"><span>🪙 Münzen</span><b>+${runCoins} <small>(+${bonus} Bonus)</small></b></div>
    <div class="row"><span>🪙 Kontostand</span><b>${fmt(save.coins)}</b></div>`;

  ui.hint.classList.add('gone');
  setTimeout(() => {
    loop.setTimeScale(1);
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
  if (player.dead) { player.vx *= 0.96; player.vz *= 0.96; }
  const impact = collideWithWorld(player, world);
  if (state === 'play') {
    if (impact > 0) hit(impactDamage(impact), impact);
    if (impact > 8) particles.sparks(player.x, player.z, 5);
    runTime += dt;
    score += CFG.score.perSecond * (wanted.level + 1) * dt;
    wanted.update(dt);
    for (const c of coins.collect(player)) {
      runCoins++;
      particles.sparks(c.x, c.z, 5);
      popups.show(c.x, c.z, '+1 🪙', 'coin');
    }
    distance += Math.hypot(player.x - px, player.z - pz);
  }

  police.update(dt, player, world, state === 'play', wanted.cfg);

  // Fahrzeug gegen Fahrzeug (jedes Paar einmal)
  const all = allVehicles();
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      const imp = collideVehicles(a, b);
      if (imp <= 0) continue;
      if (imp > 7) particles.sparks((a.x + b.x) / 2, (a.z + b.z) / 2, 6);
      for (const [self, other] of [[a, b], [b, a]]) {
        if (self.dead) continue;
        const dmg = vehicleDamage(imp, self, other);
        if (other === player) self.playerHitT = runTime;   // vom Spieler gerammt → kein "Knapp!"
        if (self === player) { if (state === 'play') hit(dmg, imp); }
        else if (dmg > 0) { self.hp -= dmg; if (self.hp <= 0) destroyVehicle(self); }
      }
    }
  }

  for (const v of all) {
    skids.update(v);
    if (v !== player && !v.dead && Math.abs(v.x - player.x) < 5 && Math.abs(v.z - player.z) < 5) v.closeT = runTime;
  }
}

// Rauch und Flammen: Wracks brennen, beschädigter Spieler qualmt
let fxTimer = 0;
function burnEffects(dt) {
  fxTimer += dt;
  if (fxTimer < 0.08) return;
  fxTimer = 0;
  for (const v of allVehicles()) {
    if (v.dead) { particles.smoke(v.x, v.z, true); if (Math.random() < 0.6) particles.flame(v.x, v.z); }
    else if (v.hp < v.type.hp * 0.4 && Math.random() < 0.5) particles.smoke(v.x, v.z, v.hp < v.type.hp * 0.2);
  }
}

let clock = 0;
function render(alpha, dt) {
  if (!loop.paused) clock += dt;
  syncVehicleMesh(playerMesh, player, alpha);
  police.render(alpha);
  if (!loop.paused) { particles.update(dt); burnEffects(dt); }
  const pos = playerMesh.group.position;
  cam.update({ ...player, x: pos.x, z: pos.z }, dt);
  view.followSun(pos.x, pos.z);
  worldView.update(pos.x, pos.z, 2);
  coins.render(pos.x, pos.z, clock);
  view.render();

  // HUD
  if (debug) ui.fps.textContent = `${loop.fps} FPS · ${Math.round(Math.abs(player.speed) * 3.6)} km/h · ${worldView.count} Chunks · ${police.alive} Polizei · Hitze ${Math.round(wanted.heat)}`;
  updateWantedHud();
  updateScoreHud();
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
function showRecords() {
  ui.records.innerHTML = save.best > 0
    ? `<span class="pill">🏆 Bestwert ${fmt(save.best)}</span><span class="pill">🪙 ${fmt(save.coins)}</span>`
    : `<span class="pill">🪙 ${fmt(save.coins)}</span>`;
}
showRecords();

function toMenu() {
  newRun();
  state = 'menu';
  ui.wrecked.hidden = true;
  ui.hud.hidden = true;
  ui.start.hidden = false;
  showRecords();
}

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
$('btnMenu').addEventListener('click', toMenu);
$('btnPause').addEventListener('click', () => setPaused(true));
$('btnResume').addEventListener('click', () => setPaused(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
window.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') setPaused(!loop.paused);
  if (e.code === 'Enter' && state !== 'play') startDriving();
});

// ---------- Test-Haken (für automatische Tests) ----------
window.__bj = {
  player, world, loop, cfg: CFG, police, wanted,
  start: startDriving, setInput: setInputOverride, newRun,
  get state() { return state; },
  get copsDestroyed() { return copsDestroyed; },
  get score() { return score; },
  get runCoins() { return runCoins; },
  save, coins,
  teleport(x, z, yaw = 0) { Object.assign(player, { x, z, yaw, prevX: x, prevZ: z, prevYaw: yaw, vx: 0, vz: 0 }); cam.snap(player); },
};
