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
import { createHeli } from './police/heli.js';
import { createShells } from './police/shells.js';
import { createCoins } from './world/coins.js';
import { createProps, PROP_POINTS } from './world/props.js';
import { icon, hydrateIcons } from './ui/icons.js';
import { createBoxShow } from './ui/boxShow.js';
import { sfx } from './audio/sfx.js';
import { createWeather } from './fx/weather.js';
import { ATMOSPHERE } from './world/tiles.js';
import { loadSave, writeSave } from './meta/save.js';
import { GARAGE_ORDER, TIERS, ensureGarage, buyCar, openBox, priceOf, statBars, BOX_PRICE, BOX_REFUND,
  UPGRADES, UPGRADE_MAX, levelsOf, upgradeCost, buyUpgrade, tunedType } from './meta/garage.js';

hydrateIcons();
const $ = id => document.getElementById(id);
const ui = {
  hud: $('hud'), fps: $('fps'), hint: $('hint'), score: $('score'), coins: $('coins'),
  records: $('records'), result: $('result'), mainMenu: $('mainMenu'), garage: $('garage'), settings: $('settings'),
  busted: $('busted'), sirens: $('sirens'), heatfill: $('heatfill'), banner: $('banner'), hpbar: $('hpbar'), hpfill: $('hpfill'), hptext: $('hptext'), hitFlash: $('hitFlash'),
  sideL: $('sideL'), sideR: $('sideR'),
  pause: $('pause'), wrecked: $('wrecked'),
};
const params = new URLSearchParams(location.search);
const debug = params.has('debug');
ui.fps.hidden = !debug;

// ---------- Aufbau ----------
const view = createScene($('game'));
const cam = createFollowCamera(view.camera);
const camShake = cam.addShake.bind(cam);
cam.addShake = a => { if (save.settings.shake) camShake(a); };
const skids = createSkidmarks(view.scene, CFG.render.skidMarks);
let type = VEHICLES.knubbel;
let playerMesh = null;
const particles = createParticles(view.scene, CFG.render.particles);
const police = createPolice(view.scene, {
  onWallHit(v, impact) { if (impact > 8) particles.sparks(v.x, v.z, 4); },
  onDestroyed: v => destroyVehicle(v),
  onFire(v) {
    // Panzer zielt dorthin, wo der Spieler beim Einschlag sein wird
    const t = CFG.tank.flight;
    shells.fire(v.x, v.z, player.x + player.vx * t, player.z + player.vz * t);
  },
});
const heli = createHeli(view.scene, particles, {
  onHeliCrash(x, z) {
    particles.explosion(x, z, [0xf4f6fa, 0x1f2f57, 0x333333]);
    blastAt(x, z, CFG.explosion, null);
    shakeFrom(x, z, 1.6);
    if (state === 'play') bigKill();
  },
});
const shells = createShells(view.scene, particles, (x, z) => {
  particles.explosion(x, z, [0x5a5a5a, 0x3a3a3a, 0x8a7a5c]);
  shakeFrom(x, z, 1.3);
  blastAt(x, z, CFG.tank.blast, null);
});

const wanted = createWanted(level => showLevelUp(level));
const coins = createCoins(view.scene, () => world, { magnet: CFG.coins.magnet });
const props = createProps(view.scene, () => world);
const weather = createWeather(view.scene);
const save = loadSave();
ensureGarage(save);
writeSave(save);
type = tunedType(save.selected, save);
sfx.setEnabled(save.settings.sound);
const fmt = n => Math.floor(n).toLocaleString('de-DE');

let world, worldView, player;
let state = 'menu';          // menu | play | wrecked
let drivenTime = 0, runTime = 0, distance = 0, copsDestroyed = 0;
let score = 0, runCoins = 0, combo = 0, lastKill = -99, nearMisses = 0, bestCombo = 0;

const newSeed = () => (params.get('seed') ? Number(params.get('seed')) : (Math.random() * 2 ** 31) | 0);

function newRun(seed = newSeed()) {
  worldView?.clear();
  police.clear();
  heli?.clear();
  shells?.clear();
  wanted.reset();
  lastLevelShown = -1;
  particles.clear();
  setPlayerMesh();
  world = createWorld(seed);
  worldView = createWorldRenderer(view.scene, world, CFG.world.viewRadius);
  const s = world.startPoint();
  player = createVehicle(type, s.x, s.z, s.yaw);
  runTime = 0; distance = 0; copsDestroyed = 0; updateBusted();
  score = 0; runCoins = 0; combo = 0; lastKill = -99; nearMisses = 0; bestCombo = 0;
  coins.reset(); props.reset(); updateScoreHud(true);
  cam.snap(player);
  worldView.update(player.x, player.z, 99);   // Startbereich komplett bauen
  warmup = 3;
  updateHp();
  if (window.__bj) Object.assign(window.__bj, { player, world });
}

function setPlayerMesh() {
  playerMesh?.group.removeFromParent();
  playerMesh = buildVehicleMesh(type);
  view.scene.add(playerMesh.group);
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
    const max = 6;
    ui.sirens.innerHTML = Array.from({ length: max }, (_, i) =>
      `<span class="${i <= wanted.level ? 'on' : ''}${i >= wanted.maxLevel ? ' locked' : ''}">${icon('siren')}</span>`).join('');
  }
  ui.heatfill.style.transform = `scaleX(${wanted.progress})`;
}

const LEVEL_TEXT = ['', 'Sport-SUVs im Anmarsch!', 'Ranger-Trucks und Straßensperren!', 'Die Gelände-Jeeps kommen!',
  'Ranger-Hubschrauber mit Nagelbändern!', 'Die Armee rückt mit Panzern an!'];
function showLevelUp(level) {
  police.onLevelUp(CFG.wanted.levels[level]);
  // kein Banner mehr – nur die Blaulicht-Anzeige oben blinkt kurz auf
  const pill = ui.sirens.closest('.wanted');
  pill.classList.remove('pulse');
  void pill.offsetWidth;                       // Animation neu starten
  pill.classList.add('pulse');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => pill.classList.remove('pulse'), 1600);
  cam.addShake(0.3);
  void LEVEL_TEXT;
}

function updateBusted() { ui.busted.innerHTML = `${icon('cop')} ${copsDestroyed}`; }

// ---------- Punkte und Münzen ----------
let shownScore = -1, shownCoins = -1;
function updateScoreHud(force) {
  const s = Math.floor(score);
  if (force || s !== shownScore) { ui.score.textContent = fmt(s); shownScore = s; }
  if (force || runCoins !== shownCoins) { ui.coins.innerHTML = `${icon('coin')} ${runCoins}`; shownCoins = runCoins; }
}

const heatFor = t => (t.big ? CFG.wanted.perBig : t.mass >= 2 ? CFG.wanted.perHeavy : CFG.wanted.perCop);

function bumpCombo() {
  combo = runTime - lastKill < CFG.score.comboWindow ? Math.min(CFG.score.comboMax, combo + 1) : 1;
  lastKill = runTime;
  bestCombo = Math.max(bestCombo, combo);
}

// Hubschrauber abgestürzt (Panzer laufen über copDestroyedScore)
function bigKill() {
  bumpCombo();
  const pts = CFG.bigPoints * combo;
  score += pts;
  copsDestroyed++; updateBusted();
  wanted.add(CFG.wanted.perBig);
}

function copDestroyedScore(v) {
  const S = CFG.score, lvl = wanted.level + 1;
  bumpCombo();
  const pts = v.type.big ? CFG.bigPoints * combo : (v.type.mass >= 2 ? S.perHeavy : S.perCop) * lvl * combo;
  score += pts;
  // Knapp vorbei: war gerade ganz nah am Spieler, hat ihn aber nicht selbst gerammt
  if (runTime - (v.closeT ?? -99) < 1 && runTime - (v.playerHitT ?? -99) > 1) {
    score += S.nearMiss * lvl;
    nearMisses++;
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
      wanted.add(heatFor(v.type));
    }
  }
  blastAt(v.x, v.z, E, v);
}

function shakeFrom(x, z, strength) {
  const d = Math.hypot(x - player.x, z - player.z);
  cam.addShake(Math.max(0, strength - d / 30));
}

// Druckwelle: schubst und beschädigt Fahrzeuge (und den Hubschrauber) im Umkreis
function blastAt(x, z, E, source) {
  for (const u of allVehicles()) {
    if (u === source) continue;
    const dx = u.x - x, dz = u.z - z, d = Math.hypot(dx, dz);
    if (d > E.radius) continue;
    const f = 1 - d / E.radius;
    const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0;
    const m = u.type.mass * (u.massMul || 1);
    u.vx += nx * E.push * f / Math.sqrt(m); u.vz += nz * E.push * f / Math.sqrt(m);
    if (u.dead) continue;
    if (u === player) { if (state === 'play') hit(E.damage * f, 10); }
    else { u.hp -= E.damage * f; if (u.hp <= 0) destroyVehicle(u); }
  }
  heli.blast(x, z, E.radius, E.damage);
}

// Ins Wasser gefahren: versinkt (ohne Explosion)
function sinkVehicle(v) {
  if (v.dead) return;
  v.dead = true;
  v.hp = 0;
  v.sink = 0;
  particles.splash(v.x, v.z);
  if (v === player) { player.hp = 0; updateHp(); wreck('sunk'); }
  else {
    police.markWrecked(v, true);
    if (state === 'play') {
      copsDestroyed++; updateBusted();
      wanted.add(heatFor(v.type));
      copDestroyedScore(v);
    }
  }
}

function allVehicles() { return [player, ...police.list.map(c => c.v)]; }

function hit(damage, impact) {
  cam.addShake(Math.min(1.2, impact * 0.06));
  if (damage <= 0) return;
  player.hp -= damage * CFG.playerDamageMul;
  ui.hitFlash.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => ui.hitFlash.classList.remove('on')));
  updateHp();
  if (player.hp <= 0) destroyVehicle(player);
}

function wreck(reason = 'crash') {
  state = 'wrecked';
  $('wreckTitle').innerHTML = reason === 'sunk' ? `Versunken! ${icon('wave')}` : `Totalschaden! ${icon('crash')}`;
  loop.setTimeScale(0.25);                      // kurze Zeitlupe

  // Ergebnis berechnen und speichern
  const final = Math.floor(score);
  const bonus = Math.floor(final / CFG.score.pointsPerBonusCoin);
  const record = final > save.best;
  const mulExtra = Math.round((runCoins + bonus) * ((type.coinMul ?? 1) - 1));   // Taxi: +10 %
  save.coins += runCoins + bonus + mulExtra;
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
    <div class="row"><span>${icon('clock')} Zeit</span><b>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b></div>
    <div class="row"><span>${icon('cop')} Zerstört</span><b>${copsDestroyed}${bestCombo > 1 ? ` · beste Kombo ×${bestCombo}` : ''}</b></div>
    <div class="row"><span>${icon('siren')} Fahndungsstufe</span><b>${wanted.level + 1}</b></div>
    <div class="row"><span>${icon('coin')} Münzen</span><b>+${runCoins} <small>(+${bonus} Bonus${mulExtra ? `, +${mulExtra} ${type.name}` : ''})</small></b></div>
    <div class="row"><span>${icon('coin')} Kontostand</span><b>${fmt(save.coins)}</b></div>`;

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
  if (player.sink != null) { player.sink = Math.min(4, player.sink + dt * 1.4); player.vx *= 0.9; player.vz *= 0.9; }

  const impact = collideWithWorld(player, world);
  if (state === 'play') {
    if (impact > 0) hit(impactDamage(impact), impact);
    if (impact > 8) particles.sparks(player.x, player.z, 5);
    runTime += dt;
    if (type.regen && player.hp < type.hp) { player.hp = Math.min(type.hp, player.hp + type.regen * dt); updateHp(); }
    score += CFG.score.perSecond * (wanted.level + 1) * dt;
    wanted.update(dt);
    for (const c of coins.collect(player)) {
      runCoins++;
      particles.sparks(c.x, c.z, 5);
    }
    distance += Math.hypot(player.x - px, player.z - pz);
  }

  police.update(dt, player, world, state === 'play', wanted.cfg);
  heli.update(dt, player, state === 'play', wanted.cfg);
  shells.update(dt);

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

  // Nagelbänder
  heli.checkStrips(all, (v, dmg) => {
    particles.sparks(v.x, v.z, 8);
    if (v === player) { if (state === 'play') hit(dmg, 6); }
    else { v.hp -= dmg; if (v.hp <= 0) destroyVehicle(v); }
  });

  // Kleinteile umfahren (Spieler und Polizei)
  for (const v of all) {
    if (v.dead) continue;
    for (const pr of props.hit(v)) {
      particles.debris(pr.x, pr.z, pr.colors);
      v.vx *= 0.9; v.vz *= 0.9;
      if (v === player && state === 'play') score += PROP_POINTS * (wanted.level + 1);
    }
  }

  // Durch Wasser fahren: Auto taucht etwas ein, es spritzt
  for (const v of all) {
    v.wade = !v.dead && !v.type.hover && world.isWater(v.x, v.z);
    if (v.wade) {
      const sp = Math.hypot(v.vx, v.vz);
      v.splashT = (v.splashT ?? 0) - dt * (0.5 + sp / 6);
      if (v.splashT <= 0 && sp > 2) { v.splashT = 0.12; particles.splash(v.x - v.vx * 0.05, v.z - v.vz * 0.05, 3); }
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
    if (v.sink != null) { if (v.sink < 2) particles.bubble(v.x, v.z); }
    else if (v.dead) { particles.smoke(v.x, v.z, true); if (Math.random() < 0.6) particles.flame(v.x, v.z); }
    else if (v.hp < v.type.hp * 0.4 && Math.random() < 0.5) particles.smoke(v.x, v.z, v.hp < v.type.hp * 0.2);
  }
}

// Flüssige Bildrate: Wenn das Gerät länger als 2 s unter ~50 Bildern pro Sekunde bleibt,
// wird die Auflösung schrittweise gesenkt (bis auf 1×). Mit ?hd abschaltbar.
const camProbe = { x: 0, z: 0, vx: 0, vz: 0, type: null };
let ftAvg = 1 / 60, slowTime = 0, warmup = 3;
function adaptResolution(dt) {
  if (params.has('hd') || state !== 'play' || loop.paused || dt <= 0) return;
  if (warmup > 0) { warmup -= dt; return; }
  ftAvg += (Math.min(dt, 0.1) - ftAvg) * 0.05;
  slowTime = ftAvg > 1 / 50 ? slowTime + dt : 0;
  if (slowTime > 2 && view.pixelRatio > 1) {
    view.setPixelRatio(Math.max(1, view.pixelRatio - 0.25));
    slowTime = 0; warmup = 1.5;
  }
}

let clock = 0;
function render(alpha, dt) {
  if (!loop.paused) clock += dt;
  syncVehicleMesh(playerMesh, player, alpha);
  police.render(alpha);
  if (!loop.paused) heli.render(dt);
  if (!loop.paused) { particles.update(dt); burnEffects(dt); }
  const pos = playerMesh.group.position;
  if (state === 'menu') cam.orbit(player, clock);
  else { camProbe.x = pos.x; camProbe.z = pos.z; camProbe.vx = player.vx; camProbe.vz = player.vz; camProbe.type = player.type; cam.update(camProbe, dt); }
  view.followSun(pos.x, pos.z);
  worldView.update(pos.x, pos.z, 1);
  // Themenwelt: Himmel, Licht und Wetter weich überblenden
  const biome = world.biomeAt(pos.x, pos.z);
  view.atmosphere(ATMOSPHERE[biome], Math.min(dt, 0.1));
  if (!loop.paused) weather.update(Math.min(dt, 0.05), pos.x, pos.z, biome);
  adaptResolution(dt);
  coins.render(pos.x, pos.z, clock);
  props.render(pos.x, pos.z);
  view.render();

  // HUD
  if (debug) ui.fps.textContent = `${loop.fps} FPS · ×${view.pixelRatio.toFixed(2)} · ${Math.round(Math.abs(player.speed) * 3.6)} km/h · ${worldView.count} Chunks · ${police.alive} Polizei · Hitze ${Math.round(wanted.heat)}`;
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

// ---------- Startmenü, Garage, Optionen ----------
let gIdx = Math.max(0, GARAGE_ORDER.indexOf(save.selected));
let previewId = save.selected;
let menuView = 'main';          // main | garage | settings
let gTab = 'info';
const gEl = {
  name: $('gName'), tier: $('gTier'), count: $('gCount'), desc: $('gDesc'), stats: $('gStats'), coins: $('gCoins'),
  go: $('btnGo'), buy: $('btnBuy'), box: $('btnBox'), info: $('gInfo'), tune: $('gTune'),
};

function previewCar(id) {
  previewId = id;
  type = save.owned.includes(id) ? tunedType(id, save) : VEHICLES[id];
  player = createVehicle(type, player.x, player.z, player.yaw);
  setPlayerMesh();
  updateHp();
  if (window.__bj) window.__bj.player = player;
}

// Werte-Balken: blauer Teil = Grundwert, grüner Teil = durch Tuning dazugekommen
function statsHtml(id) {
  const base = statBars(VEHICLES[id]), tuned = statBars(tunedType(id, save));
  return base.map(([n, v], i) => {
    const b = Math.min(1, v), t = Math.min(1, tuned[i][1]);
    return `<span>${n}</span><div class="bar"><i style="width:${Math.round(b * 100)}%"></i><i class="up" style="left:${Math.round(b * 100)}%;width:${Math.max(0, Math.round((t - b) * 100))}%"></i></div>`;
  }).join('');
}

function tuneHtml(id) {
  if (!save.owned.includes(id)) return `<p class="g-desc">Kauf das Auto zuerst, dann kannst du es tunen.</p>`;
  const lv = levelsOf(save, id);
  return UPGRADES.map(u => {
    const l = lv[u.key], max = l >= UPGRADE_MAX, cost = max ? 0 : upgradeCost(id, l);
    const pips = Array.from({ length: UPGRADE_MAX }, (_, i) => `<b class="${i < l ? 'on' : ''}"></b>`).join('');
    return `<div class="tune-row">
      <div class="tune-name"><strong>${u.name}</strong><small>${u.desc}</small></div>
      <div class="pips">${pips}</div>
      <button class="tune-buy" data-up="${u.key}" ${max || save.coins < cost ? 'disabled' : ''}>${max ? 'MAX' : `+ ${fmt(cost)} ${icon('coin')}`}</button>
    </div>`;
  }).join('');
}

function renderGarage() {
  const id = GARAGE_ORDER[gIdx], t = VEHICLES[id], tier = TIERS[t.tier];
  const owned = save.owned.includes(id);
  gEl.name.innerHTML = owned ? t.name : `${icon('lock')} ${t.name}`;
  gEl.tier.textContent = tier.name;
  gEl.tier.style.background = tier.color;
  gEl.count.textContent = `${gIdx + 1} / ${GARAGE_ORDER.length} · ${save.owned.length} freigeschaltet`;
  gEl.desc.textContent = t.desc;
  gEl.stats.innerHTML = statsHtml(id);
  gEl.tune.innerHTML = tuneHtml(id);
  gEl.info.hidden = gTab !== 'info';
  gEl.tune.hidden = gTab !== 'tune';
  for (const b of document.querySelectorAll('.g-tab')) b.classList.toggle('on', b.dataset.tab === gTab);
  gEl.go.hidden = !owned;
  gEl.buy.hidden = owned;
  if (!owned) {
    const price = priceOf(id);
    gEl.buy.innerHTML = `Kaufen · ${fmt(price)} ${icon('coin')}`;
    gEl.buy.disabled = save.coins < price;
  }
  gEl.box.innerHTML = `${icon('gift')} Kiste · ${BOX_PRICE} ${icon('coin')}`;
  gEl.box.disabled = save.coins < BOX_PRICE;
  gEl.coins.innerHTML = `${icon('coin')} ${fmt(save.coins)}`;
  // Sammlungs-Leiste: ein Kästchen pro Auto (Farbe = Seltenheit, gefüllt = freigeschaltet)
  $('gDots').innerHTML = GARAGE_ORDER.map((cid, k) =>
    `<button class="g-dot${save.owned.includes(cid) ? ' owned' : ''}${k === gIdx ? ' cur' : ''}" data-car="${k}" style="--c:${TIERS[VEHICLES[cid].tier].color}" aria-label="${VEHICLES[cid].name}"></button>`).join('');
  if (previewId !== id) previewCar(id);
}

function browse(step) {
  gIdx = (gIdx + step + GARAGE_ORDER.length) % GARAGE_ORDER.length;
  renderGarage();
}

function selectIfOwned() {
  const id = GARAGE_ORDER[gIdx];
  if (!save.owned.includes(id)) return false;
  save.selected = id;
  writeSave(save);
  return true;
}

$('gPrev').addEventListener('click', () => browse(-1));
$('gDots').addEventListener('click', e => {
  const d = e.target.closest('[data-car]');
  if (!d) return;
  gIdx = Number(d.dataset.car);
  sfx.click();
  renderGarage();
});
$('gNext').addEventListener('click', () => browse(1));
$('gTabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  gTab = b.dataset.tab;
  sfx.click();
  renderGarage();
});
gEl.tune.addEventListener('click', e => {
  const b = e.target.closest('[data-up]');
  if (!b || b.disabled) return;
  const id = GARAGE_ORDER[gIdx];
  if (buyUpgrade(save, id, b.dataset.up)) {
    writeSave(save);
    sfx.unlock(); sfx.crack(2); sfx.coin();
    cam.addShake(0.25);
    previewCar(id);                 // Werte (z. B. Leben) neu übernehmen
    renderGarage();
    b.closest('.tune-row')?.classList.add('flash');
  }
});
$('btnBuy').addEventListener('click', () => {
  if (buyCar(save, GARAGE_ORDER[gIdx])) { selectIfOwned(); writeSave(save); previewCar(GARAGE_ORDER[gIdx]); renderGarage(); cam.addShake(0.3); sfx.unlock(); sfx.fanfare(0); }
});

const boxShow = createBoxShow($('boxShow'), {
  onPreview: id => { gIdx = GARAGE_ORDER.indexOf(id); previewCar(id); },
  shake: a => cam.addShake(a),
  onFinish(r, act) {
    gIdx = GARAGE_ORDER.indexOf(r.id);
    selectIfOwned();
    previewCar(r.id);
    if (act === 'drive') startDriving();
    else showScreen('garage');
  },
});
$('btnBox').addEventListener('click', () => {
  sfx.unlock();
  const r = openBox(save);
  if (!r) return;
  writeSave(save);
  const t = VEHICLES[r.id], tier = TIERS[r.tier];
  ui.garage.hidden = true;
  boxShow.open({ ...r, name: t.name, tierName: tier.name, color: tier.color, refund: BOX_REFUND });
});

// Startmenü
function showRecords() {
  ui.records.innerHTML = (save.best > 0 ? `<span class="pill">${icon('trophy')} ${fmt(save.best)}</span>` : '') +
    `<span class="pill">${icon('coin')} ${fmt(save.coins)}</span>` +
    (save.bestLevel > 1 ? `<span class="pill">${icon('siren')} Stufe ${save.bestLevel}</span>` : '');
  $('playCar').textContent = `mit ${VEHICLES[save.selected].name}`;
}

function showScreen(name) {
  menuView = name;
  ui.mainMenu.hidden = name !== 'main';
  ui.garage.hidden = name !== 'garage';
  ui.settings.hidden = name !== 'settings';
  if (name === 'main') {
    if (previewId !== save.selected) { gIdx = GARAGE_ORDER.indexOf(save.selected); previewCar(save.selected); }
    showRecords();
  }
  if (name === 'garage') renderGarage();
  if (name === 'settings') renderSettings();
}

function toMenu() {
  newRun();
  previewId = save.selected;
  state = 'menu';
  ui.wrecked.hidden = true;
  ui.hud.hidden = true;
  gIdx = Math.max(0, GARAGE_ORDER.indexOf(save.selected));
  showScreen('main');
}

// Optionen
function renderSettings() {
  $('optSound').checked = save.settings.sound;
  $('optShake').checked = save.settings.shake;
  const st = save.stats, h = Math.floor(st.timePlayed / 3600), m = Math.floor(st.timePlayed / 60) % 60;
  $('statsList').innerHTML = [
    ['Bestwert', fmt(save.best)], ['Längste Runde', `${Math.floor(save.bestTime / 60)}:${String(save.bestTime % 60).padStart(2, '0')}`],
    ['Höchste Fahndungsstufe', save.bestLevel], ['Runden', st.runs], ['Verfolger geschrottet', fmt(st.copsDestroyed)],
    ['Münzen gesammelt', fmt(st.coinsCollected)], ['Spielzeit', h ? `${h} h ${m} min` : `${m} min`],
    ['Autos', `${save.owned.length} / ${GARAGE_ORDER.length}`],
  ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  $('btnReset').textContent = 'Spielstand löschen';
  $('btnReset').dataset.armed = '';
}
$('optSound').addEventListener('change', e => { save.settings.sound = e.target.checked; sfx.setEnabled(save.settings.sound); writeSave(save); if (save.settings.sound) sfx.click(); });
$('optShake').addEventListener('change', e => { save.settings.shake = e.target.checked; writeSave(save); });
$('btnReset').addEventListener('click', e => {
  const b = e.currentTarget;
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Wirklich alles löschen? Nochmal tippen'; return; }
  try { localStorage.removeItem('blockjagd.v1'); } catch { /* egal */ }
  location.reload();
});
$('btnSettingsClose').addEventListener('click', () => showScreen('main'));
$('btnPlay').addEventListener('click', () => { sfx.unlock(); sfx.click(); startDriving(); });
$('btnGarage').addEventListener('click', () => { sfx.unlock(); sfx.click(); gIdx = GARAGE_ORDER.indexOf(save.selected); showScreen('garage'); });
$('btnSettings').addEventListener('click', () => { sfx.unlock(); sfx.click(); showScreen('settings'); });
$('btnBack').addEventListener('click', () => { sfx.click(); showScreen('main'); });

showScreen('main');

function startDriving() {
  if (state === 'play') return;
  if (state === 'menu') {
    if (menuView === 'garage' && !selectIfOwned()) return;   // gesperrtes Auto: erst kaufen
    previewCar(save.selected);        // mit Tuning-Werten des gewählten Autos losfahren
  }
  if (state === 'wrecked') newRun();
  ui.mainMenu.hidden = ui.garage.hidden = ui.settings.hidden = true;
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
  if (e.code === 'Enter' && state !== 'play' && menuView !== 'settings') startDriving();
  if (state === 'menu' && menuView === 'garage' && e.code === 'ArrowLeft') browse(-1);
  if (state === 'menu' && menuView === 'garage' && e.code === 'ArrowRight') browse(1);
});

// ---------- Test-Haken (für automatische Tests) ----------
window.__bj = {
  player, world, loop, cfg: CFG, police, wanted, heli, shells, view,
  get worldView() { return worldView; },
  start: startDriving, setInput: setInputOverride, newRun,
  get state() { return state; },
  get copsDestroyed() { return copsDestroyed; },
  get score() { return score; },
  get runCoins() { return runCoins; },
  save, coins,
  teleport(x, z, yaw = 0) { Object.assign(player, { x, z, yaw, prevX: x, prevZ: z, prevYaw: yaw, vx: 0, vz: 0 }); cam.snap(player); },
};
