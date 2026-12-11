import { CFG } from './config.js';
import { createLoop } from './core/loop.js';
import { initInput, readInput, setInputOverride, setControlMode } from './core/input.js';
import { Vector3, Matrix4, Group, BoxGeometry, MeshLambertMaterial, Mesh } from 'three';
import { createScene } from './render/scene.js';
import { createFollowCamera } from './render/camera.js';
import { buildVehicleMesh, syncVehicleMesh, wreckVehicleMesh } from './render/voxelModels.js';
import { createSkidmarks } from './render/skidmarks.js';
import { VEHICLES } from './entities/vehicleTypes.js';
import { createVehicle, stepVehicle } from './entities/vehicle.js';
import { buildWalkerMesh, syncWalkerMesh, stepWalker, WALKER_TYPE } from './entities/walker.js';
import { createParked } from './world/parked.js';
import { collideWithWorld, impactDamage } from './entities/collision.js';
import { createWorld } from './world/world.js';
import { createWorldRenderer } from './world/worldRender.js';
import { collideVehicles, vehicleDamage } from './entities/vehicleCollision.js';
import { createParticles } from './fx/particles.js';
import { createGrolltitan } from './entities/grolltitan.js';
import { createBots } from './modes/bots.js';
import { createPolice } from './police/police.js';
import { createWanted } from './police/wanted.js';
import { createHeli } from './police/heli.js';
import { createShells } from './police/shells.js';
import { createCoins } from './world/coins.js';
import { createProps, PROP_POINTS } from './world/props.js';
import { icon, hydrateIcons } from './ui/icons.js';
import { createBoxShow } from './ui/boxShow.js';
import { createHourShow } from './ui/hourShow.js';
import { createCourier } from './modes/courier.js';
import { createSandbox, PIECES, PIECE_ORDER } from './modes/sandbox.js';
import { createBase } from './modes/base.js';
import { sfx } from './audio/sfx.js';
import { createWeather } from './fx/weather.js';
import { createTumbleweeds } from './fx/tumbleweeds.js';
import { createIceFx } from './fx/iceFx.js';
import { ATMOSPHERE } from './world/tiles.js';
import { MAPS, mapById, mapOpen } from './world/maps.js';
import { createMinimap } from './ui/minimap.js';
import { LANDMARKS, STREET_NAMES, streetAt } from './world/hannover.js';
import { loadSave, writeSave } from './meta/save.js';
import { GARAGE_ORDER, TIERS, ensureGarage, buyCar, openBox, priceOf, statBars, BOX_PRICE, BOX_REFUND,
  UPGRADES, UPGRADE_MAX, levelsOf, upgradeCost, buyUpgrade, tunedType,
  GOLD_BOX_PRICE, GOLD_ODDS, BOX_ODDS, BOOSTERS, BOOSTER_MAX, buyBooster, PAINTS, buyPaint, dailyDeal, buyDeal, giftAvailable, openGifts, weeklyBundles, buyBundle, openPaidBox, msToNextWeek, dailyGiftReady, claimDailyGift, claimCoinGift, cyberDeals, buyCyber, msToMidnight, msToCyberEnd, cyberGiftReady, claimCyberGift, isXmasEvent, xmasDeals, buyXmas, msToXmasEnd, isAdvent, ADVENT_REWARDS, adventToday, adventOpened, claimAdvent, msToAdventEnd, SCHEMES, setScheme, isDev, accountLogin, accountLogout, HOUR_REWARD, hourRewardReady, claimHourReward, CHRONOS, chronosReady, claimChronos } from './meta/garage.js';
import { carThumb, crateThumb } from './ui/carThumb.js';

hydrateIcons();
// Steuerungs-Hinweis passend zum Gerät (Touch oder Tastatur) und zum Steuermodus
function setHint() {
  document.getElementById('hint').innerHTML = !matchMedia('(pointer: coarse)').matches
    ? 'Lenken mit <b>←</b> und <b>→</b><br><small><b>↓</b> = bremsen · <b>P</b> = Pause</small>'
    : save.settings.stick
      ? 'Finger auflegen und in die <b>Richtung ziehen</b>, in die du fahren willst<br><small>Zweiter Finger = bremsen</small>'
      : 'Halte <b>links</b> oder <b>rechts</b> gedrückt zum Lenken<br><small>Beide Seiten gleichzeitig = bremsen</small>';
}
const $ = id => document.getElementById(id);
const ui = {
  hud: $('hud'), fps: $('fps'), hint: $('hint'), score: $('score'), coins: $('coins'), crateHud: $('crateHud'),
  records: $('records'), result: $('result'), mainMenu: $('mainMenu'), garage: $('garage'), settings: $('settings'), shop: $('shop'), maps: $('maps'), account: $('account'),
  boosts: $('boosts'),
  busted: $('busted'), sirens: $('sirens'), heatfill: $('heatfill'), banner: $('banner'), hpbar: $('hpbar'), hpfill: $('hpfill'), hptext: $('hptext'), hitFlash: $('hitFlash'),
  sideL: $('sideL'), sideR: $('sideR'), minimap: $('minimap'), street: $('streetName'), iceWarn: $('iceWarn'), repair: $('repair'), repairText: $('repairText'), repairFill: $('repairFill'), stick: $('stick'), stickKnob: $('stickKnob'),
  pause: $('pause'), wrecked: $('wrecked'),
  courier: $('courier'), cArrow: $('cArrow'), cTask: $('cTask'), cTime: $('cTime'), cDist: $('cDist'), cCargo: $('cCargo'),
  btnFly: $('btnFly'), flyFill: $('flyFill'),
  btnSummon: $('btnSummon'), summonFill: $('summonFill'), stunt: $('stunt'), botHud: $('botHud'), btnJump: $('btnJump'),
  btnExit: $('btnExit'), exitLabel: $('exitLabel'),
  baseBar: $('baseBar'), baseCoins: $('baseCoins'), btnStation: $('btnStation'), stationLabel: $('stationLabel'),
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
const shells = createShells(view.scene, particles, (x, z, owner = null) => {
  particles.explosion(x, z, [0x5a5a5a, 0x3a3a3a, 0x8a7a5c]);
  shakeFrom(x, z, 1.3);
  blastAt(x, z, CFG.tank.blast, owner);   // eigene Granate verschont den Spieler
});

const wanted = createWanted(level => showLevelUp(level));
const coins = createCoins(view.scene, () => world, { magnet: CFG.coins.magnet });
const props = createProps(view.scene, () => world);
const weather = createWeather(view.scene);
const minimap = createMinimap(document.getElementById('minimap'));
const tumbleweeds = createTumbleweeds(view.scene, particles);
const courier = createCourier(view.scene);
const sandbox = createSandbox(view.scene);
const base = createBase(view.scene);
const grolltitan = createGrolltitan(view.scene);
const bots = createBots(view.scene);
const iceFx = createIceFx(view.scene);
const parked = createParked(view.scene);
const save = loadSave();
ensureGarage(save);
if (!mapOpen(save.map, isDev(save))) save.map = 'world';          // Karte der letzten Woche ist zu → zurück zur Weltreise
writeSave(save);
type = tunedType(save.selected, save);
sfx.setEnabled(save.settings.sound);
setControlMode(save.settings.stick ? 'stick' : 'sides');
setHint();
const fmt = n => Math.floor(n).toLocaleString('de-DE');

let world, worldView, player;
let state = 'menu';          // menu | play | wrecked | build
let hub = false;             // "Deine Basis": fahrbares Hub-Gelände statt Rennen (keine Polizei, kein Schaden, kein Game-Over)
let baseMenuOpen = false;    // in der Basis: ein Stations-Menü (Garage/Shop/…) liegt gerade über dem Gelände
let baseStation = null;      // aktuell erreichbare Station (oder null) – für das Hinweisschild
let baseArmed = true;        // Portal-Mechanik: erst nach Verlassen einer Zone öffnet sie beim Reinfahren wieder
// Florida-Stimmung für die Basis: heller, warmer Tropentag, Meer verschwimmt am Horizont mit dem Himmel
const BASE_ATMOS = { sky: 0x72cfe6, sun: 0xfff2d0, sunI: 2.15, hemiSky: 0xeafbff, hemiGround: 0xcdb579, hemiI: 1.2, fogNear: 120, fogFar: 240 };
const showroomMeshes = [];   // Ausstellungs-Autos auf den Podesten (zum Austauschen)
const isBase = () => hub;
let sandboxDrown = false;    // Spielplatz: Spieler ist ins Wasser gefallen → am Ende des Frames zurücksetzen
let drivenTime = 0, runTime = 0, distance = 0, copsDestroyed = 0;
let score = 0, runCoins = 0, combo = 0, lastKill = -99, bestCombo = 0;
// Bot-Modi
const BOT_MODES = ['team', 'standing'];
let botMode = null;          // aktiver Bot-Modus ('team' | 'standing') oder null
let botStartN = 0;           // Teilnehmer insgesamt zu Rundenbeginn (Spieler + Bots)
let botOutOrder = [];        // ausgeschiedene Teilnehmer in Reihenfolge (für Platzierung)
// Zu Fuss (Smashy-Road-Stil): aussteigen, laufen, in geparkte Autos einsteigen – nur auf Stadtkarten
let onFoot = false, walkerMesh = null, parkedT = 0, drivingType = null;
const FOOT_MAPS = new Set(['hannover', 'rione', 'night', 'mix']);   // 'mix' = Weltreise (All World)
const FOOT_DRAIN = 3.5;   // Leben pro Sekunde zu Fuss (wenig, aber kein unendliches Farmen)
const footAllowed = () => FOOT_MAPS.has(world?.map?.kind);
const STREET_IDS = GARAGE_ORDER.filter(id => {
  const t = VEHICLES[id];
  return t && !t.canFly && !t.canJump && !t.canSummon && !t.isBoss && !t.isAlien && !t.isYeti && !t.hover && !t.glide && !t.big && !t.cannon;
});
const pickStreetType = () => VEHICLES[STREET_IDS[(Math.random() * STREET_IDS.length) | 0] ?? GARAGE_ORDER[0]];

const newSeed = () => (params.get('seed') ? Number(params.get('seed')) : (Math.random() * 2 ** 31) | 0);

function newRun(seed = newSeed()) {
  type = tunedType(save.selected, save);   // immer mit dem gewählten Auto starten (auch nach geliehenem Auto zu Fuss)
  worldView?.clear();
  police.clear();
  heli?.clear();
  shells?.clear();
  wanted.reset();
  lastLevelShown = -1;
  particles.clear();
  iceFx.clear();
  courier.clear(); ui.courier.hidden = true;
  grolltitan.clear(); summonEnergy = 0.5;
  bots.clear(); botMode = null; botStartN = 0; botOutOrder = [];
  jumping = false; jumpH = 0; jumpSpin = 0; rampCool = 0; ui.stunt?.classList.remove('on');
  showIceWarn(false);
  setPlayerMesh();
  let sandboxExtras = null;
  if (hub) { base.load(save); sandboxExtras = base.physics; base.show(); sandbox.hide(); }
  else if (save.map === 'sandbox') { sandbox.load(save); sandboxExtras = sandbox.physics; sandbox.show(); sandbox.setBuildView(false); base.hide(); }
  else { sandbox.hide(); base.hide(); }
  world = createWorld(seed, hub ? 'base' : save.map, sandboxExtras);
  police.setLivery(world.map.police);
  worldView = createWorldRenderer(view.scene, world, CFG.world.viewRadius);
  const s = world.startPoint();
  player = createVehicle(type, s.x, s.z, s.yaw);
  runTime = 0; distance = 0; copsDestroyed = 0; lastRepair = -999; flying = false; flyT = 0; flyH = 0; flyEnergy = 1; updateBusted();
  score = 0; runCoins = 0; combo = 0; lastKill = -99; bestCombo = 0;
  coins.reset(); coins.setRush(false); boost.rush = false; props.reset(); tumbleweeds.clear(); updateScoreHud(true);
  clearChaseCrates(); runCrates = 0; crateSpawnT = 4; updateCrateHud();
  parked.clear(); setOnFoot(false); parkedT = 0;   // zu Fuss zuruecksetzen
  playerCannonT = 0;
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

// ---------- Booster (im Shop gekauft, gelten für eine Runde) ----------
let boost = { shield: false, magnet: false, double: false };
const runMaxHp = () => Math.round(type.hp * (boost.shield ? 1.5 : 1));
function useBoosters() {
  boost = { shield: false, magnet: false, double: false };
  for (const b of BOOSTERS) {
    if ((save.boosters[b.key] ?? 0) > 0) { save.boosters[b.key]--; boost[b.key] = true; }
  }
  if ((save.boosters.rush ?? 0) > 0) { save.boosters.rush--; boost.rush = true; }   // Münzrausch (Cyber Week)
  coins.setRush(!!boost.rush);
  writeSave(save);
  coins.setMagnet(Math.max(boost.magnet ? 4 : 0, type.magnet ?? 0, CFG.coins.magnet));   // Lowrider: eingebauter Magnet
  player.hp = runMaxHp();
  lastHp = -1; updateHp();
  ui.boosts.innerHTML = BOOSTERS.filter(b => boost[b.key]).map(b => icon(b.icon)).join('') + (boost.rush ? `<span class="rush-badge">${icon('coin')}×5</span>` : '');
  if (boost.rush) showRushInfo();
}

// ---------- Schaden ----------
let lastHp = -1;
function updateHp() {
  const hp = Math.max(0, Math.round(player.hp));
  if (hp === lastHp) return;
  lastHp = hp;
  const f = hp / runMaxHp();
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
  }
}

// Fahrzeug explodiert: Partikel, Wackeln, Druckwelle (kann Kettenreaktionen auslösen)
function destroyVehicle(v) {
  if (v.dead) return;
  if (v.isBot) { botEliminated(v); return; }        // Bot scheidet aus (kein Polizei-Score/Fahndung)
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

// Eis bricht: Loch mit Wasser, Platschen, das Fahrzeug versinkt (nicht verkohlt)
function breakIce(v) {
  if (v.dead) return;
  v.dead = true; v.hp = 0; v.sinkT = 0;
  iceFx.hole(v.x, v.z);
  particles.splash(v.x, v.z, 40);
  shakeFrom(v.x, v.z, 0.9);
  if (v === player) { sfx.splash(); showIceWarn(false); wreck('Eingebrochen!'); }
  else {
    police.markSunk(v);
    if (state === 'play') { copsDestroyed++; updateBusted(); copDestroyedScore(v); wanted.add(heatFor(v.type)); }
  }
}
function showIceWarn(on) { ui.iceWarn?.classList.toggle('on', on); }

// Flugmodus (Drohne): abheben über die Bäume, schweben, wieder landen. Energie begrenzt die Flugzeit.
const FLY_CRUISE = 11, FLY_DRAIN = 0.07, FLY_CHARGE = 0.13, FLY_MIN = 0.1;   // Höhe (m), Verbrauch/s, Laden/s, Mindestenergie
const FLY_GROUND = { grip: 1, drag: 0.5, speedMul: 1.12 };                    // in der Luft: wenig Widerstand, etwas schneller
let flying = false, flyT = 0, flyH = 0, flyEnergy = 1;
function canFlyNow() { return state === 'play' && !player.dead && !!player.type.canFly; }
function toggleFly() {
  if (!canFlyNow()) return;
  if (flying) flying = false;
  else if (flyEnergy > FLY_MIN) { flying = true; sfx.boost?.(); cam.addShake(0.2); }
}
function updateFlight(dt) {
  if (!player.type.canFly) { player.flyT = null; return; }
  flyT += ((flying ? 1 : 0) - flyT) * Math.min(1, dt * 3.2);
  flyH += ((flying ? FLY_CRUISE : 0) - flyH) * Math.min(1, dt * 2.4);
  if (flying) { flyEnergy = Math.max(0, flyEnergy - FLY_DRAIN * dt); if (flyEnergy <= 0) flying = false; }
  else flyEnergy = Math.min(1, flyEnergy + FLY_CHARGE * dt);
  player.flyT = flyT; player.flyH = flyH; player.camY = flyH;
  player.airborne = flyT > 0.5;
  ui.btnFly.classList.toggle('on', flying);
  ui.btnFly.classList.toggle('empty', !flying && flyEnergy <= FLY_MIN);
  ui.flyFill.style.width = `${flyEnergy * 100}%`;
}

// Stunt-Sprung über Rampen: ballistischer Bogen, in der Luft drehen (Spin), Bonus bei der Landung.
const JUMP_GRAV = 24;                                   // Fallbeschleunigung des Sprungbogens (m/s^2)
let jumping = false, jumpVy = 0, jumpH = 0, jumpAir = 0, jumpSpin = 0, rampCool = 0, jumpRequested = false;
// Sprung-Knopf: jede normale (nicht fliegende) Kutsche kann auf Knopfdruck hüpfen
function canJumpNow() { return state === 'play' && !player.dead && !player.airborne && !jumping && rampCool <= 0 && !!player.type.canJump; }
function requestJump() { if (canJumpNow()) jumpRequested = true; }
let stuntTimer = null;
function showStunt(html, kind) {
  ui.stunt.innerHTML = html;
  ui.stunt.className = `stunt on ${kind}`;
  clearTimeout(stuntTimer);
  stuntTimer = setTimeout(() => ui.stunt.classList.remove('on'), kind === 'air' ? 700 : 1500);
}
function updateJump(dt) {
  rampCool = Math.max(0, rampCool - dt);
  if (!jumping) {
    player.jumpH = 0; player.jumpSpin = 0;
    // Absprung über Rampe: schnell genug, auf einer Rampe, nicht schon in der Luft oder fliegend
    const ramp = (rampCool <= 0 && !player.airborne && !player.dead && !(player.type.canFly && flying)) ? world.rampAt(player.x, player.z) : null;
    if (ramp && Math.abs(player.speed) > (ramp.launch ? 4 : 9)) {
      const pw = ramp.power ?? 1;                                     // Spielplatz-Schanzen: Mega hebt höher ab
      jumping = true; jumpH = 0.001; jumpAir = 0; jumpSpin = 0;
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      if (ramp.launch) {                                             // Katapult: senkrecht hoch, kaum Vortrieb
        jumpVy = 17 * pw;
        player.vx += fx * 2; player.vz += fz * 2;
        cam.addShake(0.4); showStunt('<b>KATAPULT!</b>', 'air');
      } else {
        jumpVy = Math.min(15 * pw, (6.5 + Math.abs(player.speed) * 0.42) * pw);   // mehr Tempo = höher/weiter
        player.vx += fx * 4 * pw; player.vz += fz * 4 * pw;          // Schub nach vorn
        cam.addShake(0.25); showStunt('<b>ABHEBEN!</b>', 'air');
      }
      player.airborne = true; player.jumpH = jumpH;
      sfx.whoosh?.();
    } else if (jumpRequested && rampCool <= 0 && !player.airborne && !player.dead && player.type.canJump) {
      // Sprung auf Knopfdruck: auch aus dem Stand, mit Tempo höher
      jumping = true; jumpH = 0.001; jumpAir = 0; jumpSpin = 0;
      jumpVy = 8.5 + Math.min(5.5, Math.abs(player.speed) * 0.25);
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      player.vx += fx * 2; player.vz += fz * 2;
      player.airborne = true; player.jumpH = jumpH;
      sfx.whoosh?.(); cam.addShake(0.2);
      showStunt('<b>SPRUNG!</b>', 'air');
    }
    jumpRequested = false;
    return;
  }
  jumpRequested = false;
  jumpAir += dt;
  jumpVy -= JUMP_GRAV * dt;
  jumpH = Math.max(0, jumpH + jumpVy * dt);
  jumpSpin += (player.steer || 0) * 7 * dt;                           // Lenken in der Luft = Drehung
  player.jumpH = jumpH; player.jumpSpin = jumpSpin; player.camY = jumpH; player.airborne = true;
  if (jumpH <= 0 && jumpVy < 0) landJump();
}
function landJump() {
  jumping = false; rampCool = 0.6;
  player.jumpH = 0; player.jumpSpin = 0; player.camY = 0; player.airborne = false;
  cam.addShake(0.4); particles.sparks(player.x, player.z, 6); (sfx.land ?? sfx.thud)?.();
  if (state !== 'play') return;
  const spins = Math.floor(Math.abs(jumpSpin) / (Math.PI * 2) + 0.15);   // ganze Drehungen (mit Toleranz)
  bumpCombo();
  const mult = (wanted.level + 1) * combo;
  const pts = (Math.round(jumpAir * 90) + spins * 140 + 40) * mult;
  score += pts;
  const bonusCoins = Math.round(jumpAir * 2 + spins * 3) * (boost.double ? 2 : 1);
  runCoins += bonusCoins;
  const name = spins >= 1 ? `${spins * 360}° SPIN` : jumpAir > 1.1 ? 'WEITFLUG' : 'SPRUNG';
  const combotag = combo > 1 ? ` <i>×${combo}</i>` : '';
  showStunt(`<b>${name}${combotag}</b><span>+${fmt(pts)}${bonusCoins ? ` · ${icon('coin')} +${bonusCoins}` : ''}</span>`, 'land');
  if (jumpAir > 1.0 || spins >= 1) { loop.setTimeScale(0.4); setTimeout(() => { if (state === 'play') loop.setTimeScale(1); }, 240); }
}

// ---------- Bot-Modi (Team-Verfolgung, Last Car Standing) ----------
function botEliminated(v) {
  const b = bots.byVehicle(v); if (!b || b._counted) return;
  b._counted = true;
  bots.eliminate(v);
  particles.explosion(v.x, v.z, [b.color, 0x333333, 0x555555]);
  cam.addShake(Math.max(0, 0.9 - Math.hypot(v.x - player.x, v.z - player.z) / 30));
  botOutOrder.push(b.name);
  updateBotHud();
  // Last Car Standing: alle Bots raus und Spieler lebt noch → gewonnen
  if (botMode === 'standing' && bots.alive === 0 && !player.dead && state === 'play') wreck('Gewonnen · Platz 1', 'trophy');
}
function updateBotHud() {
  if (!botMode) { ui.botHud.hidden = true; return; }
  ui.botHud.hidden = false;
  const left = bots.alive + (player.dead ? 0 : 1);
  ui.botHud.innerHTML = `<b>${botMode === 'standing' ? 'Last Car Standing' : 'Team-Verfolgung'}</b><span>Übrig: ${left} / ${botStartN}</span>`;
}

// Grolltitan-Spezial (Marschgleiter): Leiste lädt langsam, bei voll ruft der Knopf das Kaiju.
const SUMMON_CHARGE = 0.05;                     // Aufladung pro Sekunde (~20 s bis voll)
let summonEnergy = 0.5;
function canSummonNow() { return state === 'play' && !player.dead && !!player.type.canSummon && !grolltitan.active && summonEnergy >= 1; }
function summonMonster() {
  if (!canSummonNow()) return;
  summonEnergy = 0;
  const bx = player.x - Math.sin(player.yaw) * 4 + Math.cos(player.yaw) * 12;
  const bz = player.z - Math.cos(player.yaw) * 4 - Math.sin(player.yaw) * 12;
  grolltitan.summon(bx, bz, player.yaw);
  cam.addShake(0.5); sfx.riser?.();
}
function updateSummon(dt) {
  if (!player.type.canSummon) return;
  if (!grolltitan.active) summonEnergy = Math.min(1, summonEnergy + SUMMON_CHARGE * dt);
  const ev = grolltitan.update(dt, player, police.list.map(c => c.v), v => { if (!v.dead) destroyVehicle(v); });
  if (ev) {
    if (ev.roar) { cam.addShake(0.9); sfx.thud?.(); }
    if (ev.fired) { cam.addShake(0.35); sfx.burst?.(); }
  }
  ui.btnSummon.classList.toggle('ready', summonEnergy >= 1 && !grolltitan.active);
  ui.btnSummon.classList.toggle('on', grolltitan.active);
  ui.summonFill.style.width = `${summonEnergy * 100}%`;
}

const REPAIR_TIME = 3, REPAIR_COOLDOWN = 25;   // nach jeder Reparatur eine Weile keine neue (gegen Tankstellen-Camping)
let stationT = 0, stationUsed = null, lastRepair = -999;
function updateStation(dt) {
  const st = (player.dead || player.airborne) ? null : world.stationAt(player.x, player.z);
  if (!st) { stationT = 0; stationUsed = null; ui.repair.classList.remove('on', 'done'); return; }
  if (stationUsed === st) return;                                    // erst wieder nach dem Wegfahren
  // an der Tankstelle hält Bremsen das Auto fest (sonst würde es nach dem Anhalten rückwärts rollen)
  if (player.brake && Math.abs(player.speed) < 3) { player.vx *= 0.6; player.vz *= 0.6; }
  const still = Math.abs(player.speed) < 1.5;
  const hurt = player.hp < runMaxHp() - 0.5;
  ui.repair.classList.add('on');
  if (!hurt) { ui.repairText.textContent = 'Auto ist heil'; ui.repairFill.style.width = '100%'; stationT = 0; return; }
  const repTime = wanted.cfg?.fastRepair ? 1 : REPAIR_TIME;          // ab Stufe 6: Express-Reparatur in 1 s
  const cd = REPAIR_COOLDOWN - (runTime - lastRepair);
  if (cd > 0) { ui.repairText.textContent = `Pumpe lädt … ${Math.ceil(cd)}s`; ui.repairFill.style.width = `${(1 - cd / REPAIR_COOLDOWN) * 100}%`; stationT = 0; return; }
  if (!still) { stationT = Math.max(0, stationT - dt * 2); ui.repairText.textContent = 'Bremsen zum Anhalten'; }
  else { stationT += dt; ui.repairText.textContent = `Reparatur … ${Math.ceil(repTime - stationT)}`; }
  ui.repairFill.style.width = `${Math.min(100, stationT / repTime * 100)}%`;
  if (stationT >= repTime) {
    player.hp = runMaxHp(); updateHp();
    stationUsed = st; stationT = 0; lastRepair = runTime;
    ui.repairText.textContent = 'Repariert!';
    ui.repair.classList.add('done');
    sfx.fanfare(1); cam.addShake(0.2);
    for (let k = 0; k < 3; k++) particles.sparks(player.x + (Math.random() - 0.5) * 3, player.z + (Math.random() - 0.5) * 3, 6);
    setTimeout(() => ui.repair.classList.remove('done'), 1200);
  }
}

function shakeFrom(x, z, strength) {
  const d = Math.hypot(x - player.x, z - player.z);
  cam.addShake(Math.max(0, strength - d / 30));
}

// ---------- Jagd-Kisten (ab Stufe 6): kleine Kisten auf der Map, durch die man durchfährt und einsammelt ----------
let chaseCrates = [], runCrates = 0, crateSpawnT = 4;
function makeCrateMesh() {
  const g = new Group();
  const wood = new MeshLambertMaterial({ color: 0xb6833f }), trim = new MeshLambertMaterial({ color: 0x6f4a22 });
  const glow = new MeshLambertMaterial({ color: 0xffd24a, emissive: 0xffb02a, emissiveIntensity: 0.9 });
  const box = new Mesh(new BoxGeometry(2.6, 2.6, 2.6), wood); box.position.y = 1.5; g.add(box);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {        // Kanten
    const e = new Mesh(new BoxGeometry(0.4, 2.8, 0.4), trim); e.position.set(sx * 1.2, 1.5, sz * 1.2); g.add(e);
  }
  const band = new Mesh(new BoxGeometry(2.8, 0.5, 2.8), glow); band.position.y = 1.5; g.add(band);   // leuchtendes Band
  const top = new Mesh(new BoxGeometry(1.1, 1.1, 1.1), glow); top.position.y = 3.2; top.rotation.y = 0.6; g.add(top);   // schwebender Edelstein
  g.userData = { box, top, band };
  return g;
}
function spawnChaseCrate() {
  const heading = Math.atan2(player.vx, player.vz) || player.yaw;
  for (let a = 0; a < 10; a++) {
    const ang = heading + (Math.random() - 0.5) * 1.8;        // meist vor dem Spieler
    const r = 40 + Math.random() * 60;
    const x = player.x + Math.sin(ang) * r, z = player.z + Math.cos(ang) * r;
    if (!world.spawnable(x, z)) continue;
    const mesh = makeCrateMesh(); mesh.position.set(x, 0, z); view.scene.add(mesh);
    chaseCrates.push({ x, z, mesh, t: 0, life: 26 });          // verschwindet nach einer Weile, wenn nicht geholt
    return;
  }
}
function clearChaseCrates() { for (const c of chaseCrates) view.scene.remove(c.mesh); chaseCrates = []; }
function updateChaseCrates(dt) {
  if (wanted.cfg?.crates) {
    crateSpawnT -= dt;
    if (crateSpawnT <= 0 && chaseCrates.length < 4) { spawnChaseCrate(); crateSpawnT = 6 + Math.random() * 5; }
  }
  for (let i = chaseCrates.length - 1; i >= 0; i--) {
    const c = chaseCrates[i];
    c.t += dt;
    c.mesh.userData.top.rotation.y += dt * 2;
    c.mesh.userData.top.position.y = 3.2 + Math.sin(c.t * 3) * 0.2;   // schwebt
    if (!player.airborne && Math.hypot(c.x - player.x, c.z - player.z) < 3.2) {   // durchgefahren → eingesammelt
      runCrates++; updateCrateHud();
      particles.sparks(c.x, c.z, 10); sfx.coin?.(); showStunt('<b>KISTE!</b>', 'air');
      view.scene.remove(c.mesh); chaseCrates.splice(i, 1); continue;
    }
    if (c.t > c.life) { view.scene.remove(c.mesh); chaseCrates.splice(i, 1); }   // nicht geholt → weg
  }
}
function updateCrateHud() {
  const el = ui.crateHud; if (!el) return;
  el.hidden = runCrates <= 0;
  if (runCrates > 0) el.innerHTML = `${icon('gift')} ${runCrates}`;
}

// Babyöl-Boss hinterlässt eine weiße Spur (rein optisch, kein Schaden)
function emitBossTrails(dt) {
  for (const c of police.list) {
    if (c.v.dead || !c.v.type.oilTrail) continue;
    if (Math.hypot(c.v.vx, c.v.vz) < 2) continue;
    if (Math.random() < dt * 22) particles.trail(c.v.x, c.v.z);
  }
}

// Mini-Panzer des Spielers: ab Fahndungsstufe 5 schießt er von selbst Granaten auf die nächste Polizei
let playerCannonT = 0;
function updatePlayerCannon(dt) {
  if (onFoot || player.dead || !player.type.playerCannon) return;
  if (wanted.level < 4) return;                         // Anzeige-Stufe 5 (level ist 0-basiert)
  playerCannonT -= dt;
  if (playerCannonT > 0) return;
  let best = null, bd = CFG.tank.range;
  for (const c of police.list) {
    if (c.v.dead) continue;
    const d = Math.hypot(c.v.x - player.x, c.v.z - player.z);
    if (d > 7 && d < bd) { bd = d; best = c.v; }
  }
  if (!best) return;
  playerCannonT = CFG.tank.fireEvery;
  const t = CFG.tank.flight;
  shells.fire(player.x, player.z, best.x + best.vx * t, best.z + best.vz * t, player);   // Granate, die den Spieler verschont
  sfx.burst?.(); cam.addShake(0.3);
}

// ---------- Zu Fuss: aussteigen, laufen, einsteigen (nur Stadtkarten) ----------
function ensureWalker() {
  if (walkerMesh) return;
  walkerMesh = buildWalkerMesh();
  walkerMesh.group.visible = false;
  view.scene.add(walkerMesh.group);
}
function setOnFoot(v) {
  onFoot = v;
  if (v) { ensureWalker(); walkerMesh.group.visible = true; playerMesh.group.visible = false; }
  else if (walkerMesh) walkerMesh.group.visible = false;
}
function canExitNow() {
  return footAllowed() && state === 'play' && !loop.paused && !onFoot && !player.airborne && Math.abs(player.speed) < 10;
}
function exitCar() {
  if (!canExitNow()) return;
  drivingType = player.type;
  parked.spawnAt(drivingType, player.x, player.z, player.yaw, player.hp, true);   // Auto bleibt mit aktuellem Schaden stehen
  const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);                     // rechts vom Auto aussteigen
  player.type = WALKER_TYPE;
  player.x += rx * 2.4; player.z += rz * 2.4;
  player.vx = player.vz = 0; player.wkSpeed = 0; player.walkPhase = 0; player.speed = 0;
  player.flatT = 0; player.boostT = 0; player.iceT = 0; player.iceWarned = false;
  setOnFoot(true);
  sfx.click?.();
}
function enterCar(entry) {
  if (!onFoot || !entry) return;
  type = entry.type; drivingType = entry.type;
  player.type = entry.type;
  player.x = entry.x; player.z = entry.z; player.yaw = entry.yaw;
  player.vx = player.vz = 0; player.wkSpeed = 0; player.speed = 0;
  setPlayerMesh();
  player.hp = entry.own ? Math.min(entry.hp, runMaxHp()) : runMaxHp();   // fremdes Auto frisch, eigenes mit seinem Schaden
  coins.setMagnet(Math.max(boost.magnet ? 4 : 0, type.magnet ?? 0, CFG.coins.magnet));
  parked.remove(entry);
  setOnFoot(false);
  playerMesh.group.visible = true;
  updateHp();
  cam.snap(player);
  sfx.click?.();
}
function updateParked(dt) {
  if (!footAllowed()) { if (parked.list.length) parked.clear(); return; }
  parkedT -= dt;
  if (parkedT <= 0) { parkedT = 0.5; parked.refill(player.x, player.z, world, pickStreetType); parked.cull(player.x, player.z); }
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

function allVehicles() { return [player, ...police.list.map(c => c.v), ...bots.list.map(b => b.v)]; }

function hit(damage, impact) {
  if (hub) return;                                     // Basis: kein Schaden, nur fahren
  if (onFoot) return;                                  // zu Fuss: die Polizei kann einen nicht rammen
  if (player.spawnProtect > 0) return;                 // kurz nach dem Respawn (Spielplatz) unverwundbar
  cam.addShake(Math.min(1.2, impact * 0.06));
  if (courier.active) courierEvent(courier.bump(impact, world, player));
  if (damage <= 0) return;
  player.hp -= damage * CFG.playerDamageMul;
  ui.hitFlash.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => ui.hitFlash.classList.remove('on')));
  updateHp();
  if (player.hp <= 0) destroyVehicle(player);
}

function wreck(title = 'Totalschaden!', ico = 'crash') {
  if (hub) return;                                                               // Basis: kein Game-Over
  if (save.map === 'sandbox' && !leavingSandbox) { respawnSandbox(); return; }   // Spielplatz: kein Game-Over, neu in der Mitte
  state = 'wrecked';
  setOnFoot(false); parked.clear();
  grolltitan.clear();
  $('wreckTitle').innerHTML = `${title} ${icon(ico)}`;
  loop.setTimeScale(0.25);                      // kurze Zeitlupe

  // Ergebnis berechnen und speichern
  const deliveries = courier.state.deliveries, kurier = save.mode === 'kurier';
  courier.stop(); ui.courier.hidden = true;
  if (kurier) save.courierBest = Math.max(save.courierBest, deliveries);
  const final = Math.floor(score);
  const bonus = Math.floor(final / CFG.score.pointsPerBonusCoin);
  const record = final > save.best;
  const mulExtra = Math.round((runCoins + bonus) * ((type.coinMul ?? 1) - 1));   // Taxi: +10 %
  save.coins += runCoins + bonus + mulExtra;
  save.best = Math.max(save.best, final);
  save.mapBest[save.map] = Math.max(save.mapBest[save.map] ?? 0, final);
  save.bestTime = Math.max(save.bestTime, Math.floor(runTime));
  save.bestLevel = Math.max(save.bestLevel, wanted.level + 1);
  save.stats.runs++;
  save.stats.copsDestroyed += copsDestroyed;
  save.stats.timePlayed += Math.floor(runTime);
  save.stats.coinsCollected += runCoins;
  // Persönliche Rekorde je Modus (und Modus@Karte): beste Punktzahl, längste Zeit, Bot-Siege
  const tSec = Math.floor(runTime);
  const wonStanding = botMode === 'standing' && title.startsWith('Gewonnen');
  let recScore = false, recTime = false;
  for (const key of [save.mode, `${save.mode}@${save.map}`]) {
    const r = save.records[key] ?? (save.records[key] = { score: 0, time: 0, wins: 0 });
    if (final > (r.score || 0)) { r.score = final; if (key === save.mode) recScore = true; }
    if (tSec > (r.time || 0)) { r.time = tSec; if (key === save.mode) recTime = true; }
    if (wonStanding) r.wins = (r.wins || 0) + 1;
  }
  writeSave(save);
  setTimeout(maybeHourReward, 1400);                // 1 Stunde voll? → große Belohnungs-Show über dem Ergebnis

  // Bot-Modus: Platzierung bzw. überlebte Team-Mitglieder
  let botRow = '';
  if (botMode) {
    const won = title.startsWith('Gewonnen');
    if (botMode === 'standing') { const place = won ? 1 : bots.alive + 1; botRow = `<div class="row"><span>${icon('trophy')} Platzierung</span><b>Platz ${place} von ${botStartN}${place === 1 ? '<span class="new">SIEG</span>' : ''}</b></div>`; }
    else botRow = `<div class="row"><span>${icon('user')} Team</span><b>${bots.alive} von ${botStartN - 1} Bots überlebt</b></div>`;
    ui.botHud.hidden = true;
  }
  // Rekordzeile dieses Modus (längste Zeit + ggf. Bot-Siege)
  const MODE_NAME = { jagd: 'Verfolgung', kurier: 'Kurier', team: 'Team-Jagd', standing: 'Last Car' };
  const mr = save.records[save.mode] ?? { time: 0, score: 0, wins: 0 };
  let recRow = `<div class="row"><span>${icon('clock')} Beste Zeit · ${MODE_NAME[save.mode] ?? save.mode}</span><b>${Math.floor(mr.time / 60)}:${String(mr.time % 60).padStart(2, '0')}${recTime ? '<span class="new">NEU!</span>' : ''}</b></div>`;
  if (recScore && !record) recRow += `<div class="row"><span>${icon('trophy')} Bester Modus-Wert</span><b>${fmt(mr.score)}<span class="new">NEU!</span></b></div>`;
  if (botMode === 'standing') recRow += `<div class="row"><span>${icon('trophy')} Bot-Siege</span><b>${mr.wins || 0}</b></div>`;

  const t = Math.floor(runTime);
  ui.result.innerHTML = `
    <div class="row total"><span>Punkte</span><b>${fmt(final)}${record ? '<span class="new">NEU!</span>' : ''}</b></div>
    ${botRow}${recRow}
    <div class="row"><span>Bestwert</span><b>${fmt(save.best)}</b></div>
    <div class="row"><span>${icon('clock')} Zeit</span><b>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b></div>
    ${kurier ? `<div class="row"><span>${icon('parcel')} Lieferungen</span><b>${deliveries}${deliveries && deliveries >= save.courierBest ? '<span class="new">BESTWERT</span>' : ''}</b></div>` : ''}
    <div class="row"><span>${icon('cop')} Zerstört</span><b>${copsDestroyed}${bestCombo > 1 ? ` · beste Kombo ×${bestCombo}` : ''}</b></div>
    <div class="row"><span>${icon('siren')} Fahndungsstufe</span><b>${wanted.level + 1}</b></div>
    <div class="row"><span>${icon('coin')} Münzen</span><b>+${runCoins} <small>(+${bonus} Bonus${mulExtra ? `, +${mulExtra} ${type.name}` : ''})</small></b></div>
    <div class="row"><span>${icon('coin')} Kontostand</span><b>${fmt(save.coins)}</b></div>`;

  // Unterwegs gesammelte Kisten: nach der Runde öffnen
  clearChaseCrates();
  const openBtn = $('btnOpenCrates');
  if (runCrates > 0) { openBtn.hidden = false; $('crateOpenLabel').textContent = `${runCrates} ${runCrates === 1 ? 'Kiste' : 'Kisten'} öffnen`; }
  else openBtn.hidden = true;

  ui.hint.classList.add('gone');
  setTimeout(() => {
    loop.setTimeScale(1);
    ui.wrecked.hidden = false;
  }, 900);
}

// ---------- Joystick: Zugrichtung auf dem Bildschirm → Lenkeinschlag ----------
// Die Fahrtrichtung wird in Bildschirmkoordinaten umgerechnet, damit "nach oben ziehen" immer
// "nach oben fahren" heißt, egal wie die Kamera steht. Lenkung proportional zum Winkelfehler,
// so richtet sich das Auto von selbst auf die Zugrichtung aus und fährt dann geradeaus.
const STICK_DEAD = 14, STICK_FULL = 0.45;   // Totzone in px · Winkel (rad) für vollen Einschlag
const _a = new Vector3(), _b = new Vector3();
function stickSteer(st) {
  if (Math.hypot(st.dx, st.dy) < STICK_DEAD) return null;
  const fx = Math.sin(player.yaw) * Math.sign(player.speed || 1), fz = Math.cos(player.yaw) * Math.sign(player.speed || 1);
  _a.set(player.x, 0, player.z).project(view.camera);
  _b.set(player.x + fx * 4, 0, player.z + fz * 4).project(view.camera);
  const car = Math.atan2(-(_b.y - _a.y) * innerHeight, (_b.x - _a.x) * innerWidth);
  let d = Math.atan2(st.dy, st.dx) - car;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return Math.max(-1, Math.min(1, d / STICK_FULL)) * Math.sign(player.speed || 1);
}

// ---------- Spielschleife ----------
function update(dt) {
  if (state === 'menu' || state === 'build') return;
  if (state === 'play' && player.spawnProtect > 0) player.spawnProtect -= dt;
  if (state === 'play') {
    const input = readInput();
    const stick = input.stick && stickSteer(input.stick);
    player.steerInput = stick ?? input.steer;
    player.brake = input.brake;
    if (input.steer || input.stick) drivenTime += dt;
  } else {
    player.steerInput = 0; player.brake = true;   // Wrack rollt aus
  }
  if (state === 'play' && !onFoot) updateFlight(dt);
  if (state === 'play' && !onFoot) updateSummon(dt);
  if (state === 'play' && !onFoot) updateJump(dt);
  const px = player.x, pz = player.z;
  if (onFoot) stepWalker(player, dt, player.steerInput, player.brake);
  else stepVehicle(player, dt, player.airborne ? FLY_GROUND : world.groundAt(player.x, player.z));
  if (player.dead) { player.vx *= 0.96; player.vz *= 0.96; }
  if (save.map === 'sandbox') clampToArena(player, sandbox.EDGE);   // Spielplatz: nie über die Außenmauer – auch im Flug
  else if (hub) clampToArena(player, base.EDGE);                    // Basis: Gelände ist von einer Mauer umschlossen

  const impact = player.airborne ? 0 : collideWithWorld(player, world);
  if (state === 'play' && !hub) {
    if (impact > 0) hit(impactDamage(impact), impact);
    if (impact > 8) particles.sparks(player.x, player.z, 5);
    runTime += dt;
    if (onFoot) { player.hp -= FOOT_DRAIN * dt; updateHp(); if (player.hp <= 0) destroyVehicle(player); }   // zu Fuss langsam Leben verlieren (kein Dauer-Farmen)
    else if (type.regen && player.hp < runMaxHp()) { player.hp = Math.min(runMaxHp(), player.hp + type.regen * dt); updateHp(); }
    score += CFG.score.perSecond * (wanted.level + 1) * dt;
    wanted.update(dt);
    for (const c of coins.collect(player)) {
      runCoins += (boost.double ? 2 : 1) * (boost.rush ? 5 : 1);
      particles.sparks(c.x, c.z, 5);
    }
    distance += Math.hypot(player.x - px, player.z - pz);
    if (courier.active) courierEvent(courier.update(dt, player, world));
  }

  police.update(dt, player, world, state === 'play' && !hub, wanted.cfg, botMode ? [player, ...bots.list] : null);
  if (botMode) bots.update(dt, police.list.map(c => c.v), world, state === 'play', botEliminated);
  heli.update(dt, player, state === 'play' && !hub, wanted.cfg);
  shells.update(dt);
  if (state === 'play' && !hub) { updateChaseCrates(dt); emitBossTrails(dt); updateParked(dt); updatePlayerCannon(dt); }

  // Fahrzeug gegen Fahrzeug (jedes Paar einmal)
  const all = allVehicles();
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (a.sinkT != null || b.sinkT != null) continue;        // versinkt im Eisloch
      if (player.airborne && (a === player || b === player)) continue;   // fliegt über die Polizei hinweg
      if (onFoot && (a === player || b === player)) continue;            // zu Fuss: die Polizei rammt einen nicht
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

  // Tankstelle: unter dem Dach 3 Sekunden stehen bleiben → Auto wieder voll repariert
  if (state === 'play' && !onFoot) updateStation(dt);

  // Turbo-Streifen, Hängebrücken und dünnes Eis (Spieler und Polizei)
  for (const v of all) {
    if (v.sinkT != null) { v.sinkT += dt; v.vx *= 0.9; v.vz *= 0.9; continue; }
    if (v.dead) continue;
    if (v === player && (v.airborne || onFoot)) continue;         // in der Luft / zu Fuss: kein Eis/Turbo/Brücke
    // Eis: wer zu lange auf dem Eis bleibt (langsam noch schneller), bricht ein
    const onIce = world.tileAt(v.x, v.z) === world.T.ICE;
    v.iceT = onIce ? (v.iceT ?? 0) + dt * (Math.abs(v.speed) < 6 ? 1.7 : 1) : Math.max(0, (v.iceT ?? 0) - dt * 2);
    if (onIce && v.iceT > ICE_WARN && !v.iceWarned) {
      v.iceWarned = true;
      iceFx.crack(v.x, v.z);
      if (v === player && state === 'play') { sfx.crack(1); cam.addShake(0.25); showIceWarn(true); }
    }
    if (v.iceWarned && v.iceT < ICE_WARN * 0.5) { v.iceWarned = false; if (v === player) showIceWarn(false); }
    if (v === player && v.iceWarned && state === 'play') {            // es knackt immer schneller
      crackT -= dt * (1 + (v.iceT - ICE_WARN) * 1.5);
      if (crackT <= 0) { sfx.crack(2); cam.addShake(0.08); crackT = 0.55; }
    }
    if (onIce && v.iceT > ICE_BREAK) { breakIce(v); continue; }
    v.onBridge = world.onBridge(v.x, v.z);
    if ((v.boostT ?? 0) < 0.6 && world.boostAt(v.x, v.z)) {
      v.boostT = 1.2;
      const kick = 7, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);   // sofortiger Schub in Fahrtrichtung
      v.vx += fx * kick; v.vz += fz * kick;
      particles.flame(v.x - fx * 2, v.z - fz * 2);
      if (v === player && state === 'play') { sfx.boost(); cam.addShake(0.3); }
    }
    // Prellbock (Spielplatz): schleudert das Fahrzeug radial weg (Pinball)
    v.bumpCool = Math.max(0, (v.bumpCool ?? 0) - dt);
    if (v.bumpCool <= 0) {
      const bp = world.bumperAt(v.x, v.z);
      if (bp) {
        let nx = v.x - bp.x, nz = v.z - bp.z, d = Math.hypot(nx, nz);
        if (d < 0.1) { const sp = Math.hypot(v.vx, v.vz) || 1; nx = -v.vx / sp; nz = -v.vz / sp; d = 1; }
        nx /= d; nz /= d;
        const kick = 15;
        v.vx = nx * kick; v.vz = nz * kick; v.bumpCool = 0.5;
        particles.sparks(bp.x + nx * bp.r, bp.z + nz * bp.r, 6);
        if (v === player && state === 'play') { sfx.boost?.(); cam.addShake(0.35); }
      }
    }
    // Lagune/Fluss (Spielplatz): wer reinfällt, bremst stark, spritzt und wird zurückgesetzt
    if (world.waterZoneAt(v.x, v.z)) {
      v.vx *= 0.8; v.vz *= 0.8;
      v.splashT = (v.splashT ?? 0) - dt * 2;
      if (v.splashT <= 0) { v.splashT = 0.14; particles.splash(v.x, v.z, 4); }
      if (v === player && state === 'play') { v.waterT = (v.waterT ?? 0) + dt; if (v.waterT > 0.5) sandboxDrown = true; }
    } else if (v === player) v.waterT = 0;
  }
  if (player.onBridge && Math.abs(player.speed) > 3 && state === 'play') {
    plankT -= dt * Math.abs(player.speed) / 4;                     // Bohlen klappern im Takt der Geschwindigkeit
    if (plankT <= 0) { sfx.plank(); plankT = 1; }
  }

  // Kleinteile umfahren (Spieler und Polizei)
  for (const v of all) {
    if (v.dead || (v === player && v.airborne)) continue;         // in der Luft nichts umfahren
    for (const pr of props.hit(v)) {
      particles.debris(pr.x, pr.z, pr.colors);
      if (pr.heavy) particles.debris(pr.x, pr.z, pr.colors);        // parkendes Auto: doppelt so viele Trümmer
      const keep = pr.heavy ? 0.72 : 0.9;                             // … und es bremst spürbar
      v.vx *= keep; v.vz *= keep;
      if (v === player && state === 'play') {
        score += PROP_POINTS * (pr.heavy ? 5 : 1) * (wanted.level + 1);
        if (pr.heavy) { cam.addShake(0.35); sfx.thud(); }
      }
    }
  }

  // Steppenläufer (Prärie)
  const weeds = tumbleweeds.update(dt, player, all, world.biomeAt(player.x, player.z), world);
  if (weeds && state === 'play') score += 2 * weeds * (wanted.level + 1);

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

  // Spielplatz: ins Wasser gefallen → zurück in die Mitte (am Frame-Ende, nach allen Schleifen)
  if (sandboxDrown) { sandboxDrown = false; sfx.splash?.(); showStunt('<b>PLATSCH!</b>', 'air'); respawnSandbox(); }
}

// Rauch und Flammen: Wracks brennen, beschädigter Spieler qualmt
let fxTimer = 0;
function burnEffects(dt) {
  fxTimer += dt;
  if (fxTimer < 0.08) return;
  fxTimer = 0;
  for (const v of allVehicles()) {
    if (v.dead) { particles.smoke(v.x, v.z, true); if (Math.random() < 0.6) particles.flame(v.x, v.z); }
    else if (v.hp < v.type.hp * 0.55 && Math.random() < 0.6) particles.smoke(v.x, v.z, v.hp < v.type.hp * 0.25);   // Schaden nur am Auto sichtbar: raucht frueher
  }
}

// Flüssige Bildrate: Wenn das Gerät länger als 2 s unter ~50 Bildern pro Sekunde bleibt,
// wird die Auflösung schrittweise gesenkt (bis auf 1×). Mit ?hd abschaltbar.
const camProbe = { x: 0, z: 0, vx: 0, vz: 0, type: null, camY: 0, camDistMul: 1 };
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
  if (onFoot && walkerMesh) {
    syncWalkerMesh(walkerMesh, player, alpha);
    walkerMesh.group.visible = true;
    playerMesh.group.visible = false;
  } else {
    syncVehicleMesh(playerMesh, player, alpha);
    playerMesh.group.visible = state !== 'build';
    if (walkerMesh) walkerMesh.group.visible = false;
  }
  if (onFoot) parked.showGuides(player.x, player.z); else parked.hideGuides();
  police.render(alpha);
  bots.render(alpha);
  if (!loop.paused) heli.render(dt);
  if (!loop.paused) { particles.update(dt); burnEffects(dt); }
  const pos = (onFoot && walkerMesh ? walkerMesh : playerMesh).group.position;
  if (state === 'menu') cam.orbit(player, clock);
  else if (state === 'build') buildCamera();
  else { camProbe.x = pos.x; camProbe.z = pos.z; camProbe.vx = player.vx; camProbe.vz = player.vz; camProbe.type = player.type; camProbe.camY = player.camY || 0; camProbe.camDistMul = onFoot ? 0.74 : 1; cam.update(camProbe, dt); }
  view.followSun(pos.x, pos.z);
  worldView.update(pos.x, pos.z, 1);
  // Themenwelt: Himmel, Licht und Wetter weich überblenden
  const biome = world.biomeAt(pos.x, pos.z);
  view.atmosphere(hub ? BASE_ATMOS : (ATMOSPHERE[biome] ?? ATMOSPHERE[0]), Math.min(dt, 0.1));   // Basis: eigene Florida-Stimmung; sonst Biome-Fallback
  if (!loop.paused) weather.update(Math.min(dt, 0.05), pos.x, pos.z, biome);
  adaptResolution(dt);
  // Minikarte nur auf der Stadtkarte (dort hilft sie bei der Orientierung)
  const cityMap = world.map.kind === 'hannover';
  ui.minimap.hidden = !cityMap;
  ui.btnFly.hidden = !(state === 'play' && !hub && !loop.paused && player.type.canFly);
  ui.btnSummon.hidden = !(state === 'play' && !hub && !loop.paused && player.type.canSummon);
  ui.btnJump.hidden = !(state === 'play' && !hub && !loop.paused && player.type.canJump);
  ui.btnJump.classList.toggle('cool', !canJumpNow());
  ui.btnJump.classList.toggle('on', player.airborne);
  elBtnBuild.hidden = !(save.map === 'sandbox' && state === 'play' && !loop.paused);
  // Aussteigen/Einsteigen (zu Fuss) – nur auf Stadtkarten
  const footUi = footAllowed() && state === 'play' && !loop.paused;
  ui.btnExit.hidden = !footUi;
  if (footUi) {
    if (onFoot) {
      const near = !!parked.nearest(player.x, player.z, 5.5);
      ui.btnExit.classList.toggle('cool', !near);
      ui.exitLabel.textContent = near ? 'Einsteigen' : 'Lauf zum Auto';
    } else {
      ui.btnExit.classList.toggle('cool', !canExitNow());
      ui.exitLabel.textContent = 'Aussteigen';
    }
  }
  if (cityMap && state === 'play' && !loop.paused) minimap.update(dt, world, player, police.list.map(c => c.v), LANDMARKS, STREET_NAMES, ui.street.classList.contains('on') ? ui.street.textContent : null);
  // Navi-Anzeige: auf welcher Straße fährt man gerade?
  streetTimer -= dt;
  if (streetTimer <= 0) {
    streetTimer = 0.3;
    const name = cityMap && state === 'play' ? streetAt(player.x, player.z) : null;
    if (name) ui.street.textContent = name;
    ui.street.classList.toggle('on', !!name);
  }
  coins.render(pos.x, pos.z, clock);
  courier.render(clock);
  grolltitan.render(clock);
  if (world.map.kind === 'sandbox') sandbox.render(clock);
  if (hub) {
    base.render(clock);
    // Portal-Gefühl: Fährt man in eine Station, öffnet sie sich von selbst.
    // Außenradius (st.r) zeigt nur das Hinweisschild; der Innenradius löst aus.
    // Wieder auslösbar erst, wenn man die Zone verlassen hat (baseArmed).
    if (!loop.paused && !onFoot && !baseMenuOpen) {
      const st = base.nearest(player.x, player.z);
      if (!st) {
        baseArmed = true;
        if (baseStation) { baseStation = null; ui.btnStation.hidden = true; }
      } else {
        if (st !== baseStation) { baseStation = st; ui.stationLabel.textContent = st.label; ui.btnStation.hidden = false; }
        const d = Math.hypot(player.x - st.x, player.z - st.z);
        if (baseArmed && d < st.r * 0.6) { baseArmed = false; openBaseMenu(st.screen); }
      }
    }
    ui.baseCoins.innerHTML = `${icon('coin')} ${fmt(save.coins)}`;
  }
  ui.hud.classList.toggle('base', hub);
  if (courier.active && state === 'play') updateCourierHud();
  props.render(pos.x, pos.z);
  view.render();

  // HUD
  if (debug) ui.fps.textContent = `${loop.fps} FPS · ×${view.pixelRatio.toFixed(2)} · ${Math.round(Math.abs(player.speed) * 3.6)} km/h · ${worldView.count} Chunks · ${police.alive} Polizei · Hitze ${Math.round(wanted.heat)}`;
  updateWantedHud();
  updateScoreHud();
  const input = state === 'play' ? readInput() : { left: false, right: false, stick: null };
  const sides = !save.settings.stick;
  ui.sideL.classList.toggle('on', sides && input.left);
  ui.sideR.classList.toggle('on', sides && input.right);
  const st = state === 'play' && !loop.paused ? input.stick : null;
  ui.stick.classList.toggle('on', !!st);
  if (st) {
    const len = Math.hypot(st.dx, st.dy), k = len > 46 ? 46 / len : 1;
    ui.stick.style.transform = `translate(${st.x0}px, ${st.y0}px)`;
    ui.stickKnob.style.transform = `translate(${st.dx * k}px, ${st.dy * k}px)`;
  }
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
const gEl = {
  name: $('gName'), tier: $('gTier'), count: $('gCount'), stats: $('gStats'), coins: $('gCoins'),
  go: $('btnGo'), buy: $('btnBuy'), tune: $('gTune'),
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

// Eine Kachel im Galerie-Raster: Bild, Name, Seltenheitsrahmen, Mini-Werte, Schloss/Haken
function carTile(id, k) {
  const t = VEHICLES[id], tier = TIERS[t.tier], owned = save.owned.includes(id), sel = id === save.selected;
  const paint = owned ? (save.carPaint[id] ?? null) : null;
  const mini = statBars(t).map(([n, v]) =>
    `<i style="height:${Math.round(Math.max(0.12, Math.min(1, v)) * 100)}%" title="${n}"></i>`).join('');
  const mark = !owned ? `<span class="g-mark lock">${icon('lock')}</span>`
    : sel ? `<span class="g-mark sel">${icon('play')}</span>` : '';
  return `<button class="g-tile${owned ? '' : ' locked'}${sel ? ' sel' : ''}${k === gIdx ? ' focus' : ''}" data-i="${k}" style="--c:${tier.color}">
    <span class="g-tile-top"><span class="tier" style="background:${tier.color}">${tier.name}</span>${mark}</span>
    <img class="g-tile-car" alt="" src="${carThumb(t, paint)}">
    <span class="g-tile-name">${t.name}</span>
    <span class="g-mini">${mini}</span>
  </button>`;
}

function renderGarage() {
  gEl.coins.innerHTML = `${icon('coin')} ${fmt(save.coins)}`;
  $('gGrid').innerHTML = GARAGE_ORDER.map((id, k) => carTile(id, k)).join('');
  const id = GARAGE_ORDER[gIdx], t = VEHICLES[id], tier = TIERS[t.tier], owned = save.owned.includes(id);
  gEl.name.innerHTML = owned ? t.name : `${icon('lock')} ${t.name}`;
  gEl.tier.textContent = tier.name;
  gEl.tier.style.background = tier.color;
  gEl.count.textContent = `${save.owned.length} / ${GARAGE_ORDER.length} Autos`;
  gEl.go.hidden = !owned;
  $('btnTune').hidden = !owned;
  gEl.buy.hidden = owned;
  if (!owned && tier.exclusive) {                    // mythisch: nur als Belohnung (Fortschritt anzeigen)
    const mins = Math.floor(save.stats.timePlayed / 60);
    const need = id === 'chronos' ? 180 : id === 'goldstunde' ? 60 : null;
    gEl.buy.innerHTML = need ? `${icon('clock')} Freispielen · ${Math.min(mins, need)} / ${need} Min` : `${icon('lock')} Belohnung`;
    gEl.buy.disabled = true;
  } else if (!owned) {
    const price = priceOf(id);
    gEl.buy.innerHTML = `Kaufen · ${fmt(price)} ${icon('coin')}`;
    gEl.buy.disabled = save.coins < price;
  }
  if (previewId !== id) previewCar(id);
  if (!$('gTuneSheet').hidden) renderTuneSheet();
}

function renderTuneSheet() {
  const id = GARAGE_ORDER[gIdx];
  $('gTuneTitle').textContent = VEHICLES[id].name;
  gEl.stats.innerHTML = statsHtml(id);
  gEl.tune.innerHTML = tuneHtml(id);
}

function selectIfOwned() {
  const id = GARAGE_ORDER[gIdx];
  if (!save.owned.includes(id)) return false;
  save.selected = id;
  writeSave(save);
  return true;
}

// Mit Pfeiltasten durch das Raster: Auswahl verschieben, eigenes Auto dabei direkt wählen
function browse(step) {
  gIdx = (gIdx + step + GARAGE_ORDER.length) % GARAGE_ORDER.length;
  const id = GARAGE_ORDER[gIdx];
  if (save.owned.includes(id)) { save.selected = id; writeSave(save); }
  renderGarage();
  document.querySelector('.g-tile.focus')?.scrollIntoView({ block: 'nearest' });
}

// Kachel antippen: eigenes Auto = sofort auswählen, gesperrtes = in die Leiste holen (zum Kaufen)
$('gGrid').addEventListener('click', e => {
  const b = e.target.closest('[data-i]');
  if (!b) return;
  gIdx = Number(b.dataset.i);
  const id = GARAGE_ORDER[gIdx];
  if (save.owned.includes(id)) { save.selected = id; writeSave(save); }
  sfx.click();
  renderGarage();
  b.scrollIntoView({ block: 'nearest' });
});

// Tuning-Sheet öffnen/schließen
$('btnTune').addEventListener('click', () => { sfx.click(); $('gTuneSheet').hidden = false; renderTuneSheet(); });
$('gTuneClose').addEventListener('click', () => { sfx.click(); $('gTuneSheet').hidden = true; });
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

const ICE_WARN = 3.0, ICE_BREAK = 5.2;  // Sekunden auf dem Eis bis zum Knacken bzw. Einbrechen
let crackT = 0;
let streetTimer = 0;                    // Navi-Anzeige nur ein paar Mal pro Sekunde prüfen
let plankT = 0;                         // Takt für das Bohlen-Klappern auf Hängebrücken
let boxOrigin = 'garage';
let crateQueue = 0;                     // weitere, schon bezahlte Kisten (Mega-Paket): werden direkt danach geöffnet
let crateQueueKind = 'paid-gold';       // welche Kistenart die Warteschlange nacheinander öffnet
function openCrate(kind, giftId = null) {
  sfx.unlock();
  const r = kind === 'daily' ? claimDailyGift(save)
    : kind.startsWith('paid-') ? openPaidBox(save, kind.slice(5))
    : openBox(save, Math.random, kind, giftId);
  if (!r) return;
  writeSave(save);
  const t = VEHICLES[r.id], tier = TIERS[r.tier];
  if (menuView === 'garage' || menuView === 'shop') boxOrigin = menuView;
  ui.garage.hidden = ui.shop.hidden = true;
  boxShow.open({ ...r, name: t.name, tierName: tier.name, color: tier.color, refund: BOX_REFUND, remaining: crateQueue });
}
const boxShow = createBoxShow($('boxShow'), {
  onPreview: id => { gIdx = GARAGE_ORDER.indexOf(id); previewCar(id); },
  shake: a => cam.addShake(a),
  onFinish(r, act) {
    if (crateQueue > 0) { crateQueue--; openCrate(crateQueueKind); return; }   // nächste Kiste aus dem Paket
    gIdx = GARAGE_ORDER.indexOf(r.id);
    selectIfOwned();
    previewCar(r.id);
    if (act === 'drive') startDriving();
    else showScreen(boxOrigin === 'shop' ? 'shop' : 'garage');
  },
});

// ---------- Kartenwahl ----------
const swatchCss = m => m.colors.length > 1
  ? `linear-gradient(135deg, ${m.colors.map((c, i) => `${c} ${Math.round(i / m.colors.length * 100)}% ${Math.round((i + 1) / m.colors.length * 100)}%`).join(', ')})`
  : m.colors[0];

function renderMaps() {
  renderModePick();                 // Modus-Wahl (Verfolgung/Kurier/Team/Last Car) sitzt jetzt im Reise-Tor
  const card = m => {
    const best = save.mapBest[m.id];
    return `<button class="map-card${m.id === save.map ? ' cur' : ''}${m.kind !== 'single' ? ' wide' : ''}" data-map="${m.id}">
      <span class="map-swatch" style="background:${swatchCss(m)}"></span>
      <b>${m.name}</b><small>${m.desc}</small>
      ${best ? `<span class="best">${icon('trophy')} ${fmt(best)}</span>` : ''}
    </button>`;
  };
  $('mapList').innerHTML = MAPS.filter(m => !m.hidden).map(card).join('');
}
$('mapList').addEventListener('click', e => {
  const b = e.target.closest('[data-map]');
  if (!b) return;
  sfx.click();
  if (!mapOpen(b.dataset.map, isDev(save))) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }   // gesperrt: kurz wackeln
  // Reise-Tor in der Basis: Karte wählen und direkt eine Jagd starten
  if (baseMenuOpen) { save.map = b.dataset.map; writeSave(save); leaveBaseAndRun(); return; }
  if (b.dataset.map !== save.map) {
    save.map = b.dataset.map;
    writeSave(save);
    newRun();                       // neue Welt für die Vorschau im Menü
    previewId = null;
    previewCar(save.selected);
  }
  showScreen('main');
});
$('btnMap').addEventListener('click', () => { sfx.unlock(); sfx.click(); showScreen('maps'); });
$('btnMapsBack').addEventListener('click', () => { sfx.click(); if (baseMenuOpen) return closeBaseMenu(); showScreen('main'); });

// ---------- Shop (Vollbild, Kacheln) ----------
const pct = odds => odds.map(([t, p]) => `${TIERS[t].name} ${Math.round(p * 100)} %`).join(' · ');
const boosterOf = k => BOOSTERS.find(b => b.key === k);
const paintName = hex => PAINTS.find(p => p.hex === hex)?.name ?? '';
const hexCss = hex => `#${hex.toString(16).padStart(6, '0')}`;
function priceBtn(act, price, attrs = '', disabled = false) {
  return `<button class="tile-buy" data-buy="${act}" ${attrs} ${disabled || save.coins < price ? 'disabled' : ''}>${fmt(price)} ${icon('coin')}</button>`;
}
function tile({ id, theme, tag, title, sub, art, off, buy, done, doneText = 'Gekauft', ribbon, save: saved }) {
  return `<article class="tile t-${theme}${done ? ' done' : ''}" data-tile="${id}">
    ${ribbon && !done ? `<span class="tile-ribbon">${ribbon}</span>` : ''}
    <div class="tile-art">${art}${off ? `<span class="tile-off">−${off} %</span>` : ''}</div>
    <div class="tile-info">${tag ? `<span class="tile-tag">${tag}</span>` : ''}<b>${title}</b>${sub ? `<small>${sub}</small>` : ''}
      ${saved && !done ? `<span class="tile-save">Du sparst ${fmt(saved)} ${icon('coin')}</span>` : ''}</div>
    ${done ? `<div class="tile-done">${doneText}</div>` : buy}
  </article>`;
}
const crateArt = (kind, n = 1) => `<img class="tile-car tile-crate" alt="" src="${crateThumb(kind, n)}">`;
const carArt = (id, paint = null) => `<img class="tile-car" alt="" src="${carThumb(VEHICLES[id], paint)}">`;
const iconArt = (...names) => `<div class="tile-icons n${names.length}">${names.map(n => icon(n)).join('')}</div>`;
function countdown() {
  const ms = msToNextWeek(), d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60;
  return d > 0 ? `${d} T ${h} Std` : `${h} Std ${m} Min`;
}
const section = (id, title, extra, body, cls = '') =>
  `<section class="shop-sec${cls === 'cyber' ? ' cyber-sec' : cls === 'xmas' ? ' xmas-sec' : cls === 'advent' ? ' advent-sec' : ''}" data-sec="${id}"><h3>${title}${extra ? `<span>${extra}</span>` : ''}</h3>${cls === 'advent' ? body : `<div class="tiles ${cls}">${body}</div>`}</section>`;

// ---------- Adventskalender: 24 Türchen mit Design und Aufklapp-Animation ----------
let adventJustOpened = 0;                 // Tag, der gerade geöffnet wurde (spielt die Animation einmal)
const adventArt = r =>
  r.crate ? crateArt('gold', Math.min(3, r.crates ?? 1))
  : r.paints ? `<div class="advent-paints">${r.paints.slice(0, 5).map(h => `<i style="background:${hexCss(h)}"></i>`).join('')}</div>`
  : r.paint != null ? `<i class="advent-swatch" style="background:${hexCss(r.paint)}"></i>`
  : r.boost ? `<span class="advent-ic">${icon(boosterOf(r.boost).icon)}</span>`
  : `<span class="advent-ic advent-coinic">${icon('coin')}</span>`;
const adventLabel = r => {
  const p = [];
  if (r.coins) p.push(`${fmt(r.coins)} Münzen`);
  if (r.crate) p.push(`${r.crates ?? 1}× Goldkiste`);
  if (r.boost) p.push(`${r.n}× ${boosterOf(r.boost).name}`);
  if (r.boostAll) p.push('alle Booster voll');
  if (r.paints) p.push('alle Festtags-Farben');
  else if (r.paint != null) p.push(paintName(r.paint) || 'Lack');
  return p.join(' + ');
};
function adventSection() {
  const opened = adventOpened(save), today = adventToday();
  const left = msToAdventEnd(), dd = Math.max(0, Math.floor(left / 86400000)), hh = Math.max(0, Math.floor(left / 3600000) % 24);
  const doors = [];
  for (let day = 1; day <= 24; day++) {
    const r = ADVENT_REWARDS[day - 1], done = opened.includes(day), ready = !done && day <= today, locked = day > today;
    const cls = `advent-door${done ? ' done' : ''}${ready ? ' ready' : ''}${locked ? ' locked' : ''}${day === adventJustOpened ? ' just' : ''}${day === 24 ? ' finale' : ''}`;
    const attr = ready ? `data-buy="advent" data-day="${day}"` : 'disabled';
    doors.push(`<button class="${cls}" ${attr} aria-label="Türchen ${day}">
      <span class="door-reward">${adventArt(r)}<small>${adventLabel(r)}</small></span>
      <span class="door-flap"><b>${day}</b>${ready ? '<span class="door-cta">Öffnen</span>' : locked ? '<i class="door-lock"></i>' : ''}</span>
      <span class="door-spark"></span>
    </button>`);
  }
  const todayNote = today >= 1 && today <= 24 && !opened.includes(today) ? 'Heutiges Türchen ist frei' : `noch <b>${dd} T ${hh} Std</b>`;
  return section('advent', 'Adventskalender', todayNote, `<div class="advent-grid">${doors.join('')}</div>`, 'advent');
}

// Große Vollbild-Animation beim Öffnen eines Türchens: Lichtstrahlen, Konfetti, Belohnung ploppt heraus.
let adventRevealEl = null, adventRevealTimer = 0;
function adventReveal(r, day, onDone) {
  closeAdventReveal(true);                                   // evtl. altes Overlay hart entfernen
  const finale = day === 24;
  const cols = ['#e8c24a', '#c4302f', '#1f6330', '#eaf3ff', '#d4af37', '#ff5a4d', '#7fd4a0'];
  const nConf = finale ? 72 : 46, nSpark = finale ? 20 : 12;
  const conf = Array.from({ length: nConf }, () => {
    const x = (Math.random() * 2 - 1).toFixed(2), d = (Math.random() * 0.45).toFixed(2), s = (0.85 + Math.random() * 0.9).toFixed(2);
    const rot = (Math.random() * 360) | 0, w = (5 + Math.random() * 7) | 0, c = cols[(Math.random() * cols.length) | 0];
    return `<i style="--x:${x};--d:${d}s;--s:${s};--r:${rot}deg;--w:${w}px;background:${c}"></i>`;
  }).join('');
  const sparks = Array.from({ length: nSpark }, (_, i) =>
    `<i style="--a:${Math.round(360 / nSpark * i)}deg;--sd:${(Math.random() * 0.3).toFixed(2)}s"></i>`).join('');
  const el = document.createElement('div');
  el.className = 'advent-reveal' + (finale ? ' finale' : '');
  el.innerHTML = `<div class="ar-rays"></div><div class="ar-glow"></div><div class="ar-conf">${conf}</div>
    <div class="ar-core">
      <span class="ar-day">Türchen ${day}</span>
      <span class="ar-ring"></span><span class="ar-sparks">${sparks}</span>
      <span class="ar-art">${adventArt(r)}</span>
      <span class="ar-label">${adventLabel(r)}</span>
      ${finale ? '<span class="ar-sub">Frohe Weihnachten!</span>' : ''}
    </div><span class="ar-hint">weiter</span>`;
  document.body.appendChild(el);
  adventRevealEl = el;
  requestAnimationFrame(() => el.classList.add('play'));
  // Ton: Aufziehen, Knall, Fanfare, Münzregen
  sfx.unlock(); sfx.whoosh();
  setTimeout(() => sfx.burst(), 120);
  setTimeout(() => sfx.fanfare(finale ? 3 : 2), 260);
  if (r.coins) for (let k = 0; k < (finale ? 12 : 6); k++) setTimeout(() => sfx.coin(), 420 + k * 80);
  let finished = false;
  const done = () => { if (finished) return; finished = true; closeAdventReveal(); onDone && onDone(); };
  el.addEventListener('click', done);
  adventRevealTimer = setTimeout(done, finale ? 3700 : 2600);
}
function closeAdventReveal(silent) {
  clearTimeout(adventRevealTimer);
  const el = adventRevealEl;
  if (!el) return;
  adventRevealEl = null;
  if (silent) { el.remove(); return; }
  el.classList.add('out');
  setTimeout(() => el.remove(), 320);
}

// Kauf-Feedback: Münzen fliegen vom Konto zum Knopf, der Zähler läuft herunter, die Kachel springt
let shopShownCoins = null;
function setShopCoins(animate) {
  const el = $('shopCoins'), to = save.coins, from = shopShownCoins ?? to;
  shopShownCoins = to;
  if (!animate || from === to) { el.innerHTML = `${icon('coin')} ${fmt(to)}`; return; }
  const t0 = performance.now(), dur = 450;
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    el.innerHTML = `${icon('coin')} ${fmt(v)}`;
    if (k < 1 && shopShownCoins === to) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function purchaseFx(tileId, fromRect) {
  const tileEl = $('shopBody').querySelector(`[data-tile="${tileId}"]`);
  if (tileEl) { tileEl.classList.add('pop'); setTimeout(() => tileEl.classList.remove('pop'), 600); }
  if (!fromRect) return;
  const pill = $('shopCoins').getBoundingClientRect();
  for (let i = 0; i < 7; i++) {
    const c = document.createElement('i');
    c.className = 'coin-fly';
    c.innerHTML = icon('coin');
    c.style.left = `${pill.left + pill.width * 0.25}px`; c.style.top = `${pill.top + pill.height / 2 - 11}px`;
    c.style.setProperty('--dx', `${fromRect.left + fromRect.width / 2 - pill.left - pill.width * 0.25 + (Math.random() - 0.5) * 40}px`);
    c.style.setProperty('--dy', `${fromRect.top + fromRect.height / 2 - pill.top - pill.height / 2 + (Math.random() - 0.5) * 20}px`);
    c.style.animationDelay = `${i * 0.04}s`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 900);
  }
}

// Münz-Geschenk: viele Münzen fliegen von der Kachel in den Münzzähler
function coinsToCounter(fromRect) {
  const pill = $('shopCoins').getBoundingClientRect();
  const sx = fromRect.left + fromRect.width / 2, sy = fromRect.top + fromRect.height / 2;
  for (let i = 0; i < 18; i++) {
    const c = document.createElement('i');
    c.className = 'coin-fly';
    c.innerHTML = icon('coin');
    c.style.left = `${sx + (Math.random() - 0.5) * 60}px`; c.style.top = `${sy + (Math.random() - 0.5) * 30}px`;
    c.style.setProperty('--dx', `${pill.left + pill.width * 0.25 - sx}px`);
    c.style.setProperty('--dy', `${pill.top + pill.height / 2 - sy}px`);
    c.style.animationDelay = `${i * 0.04}s`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 1400);
  }
  setTimeout(() => sfx.coin(), 400); setTimeout(() => sfx.coin(), 600); setTimeout(() => sfx.coin(), 800);
}

function renderShop(animateCoins = false) {
  setShopCoins(animateCoins);
  const parts = [];
  // Geschenke
  const gifts = openGifts(save), daily = dailyGiftReady(save);
  parts.push(section('gifts', 'Geschenke', 'gratis', tile({
    id: 'daily', theme: 'wood', tag: 'Jeden Tag', title: 'Tägliche Holzkiste', sub: 'Jeden Tag eine Kiste gratis', art: crateArt('wood'),
    done: !daily, doneText: 'Morgen wieder',
    buy: `<button class="tile-buy free" data-buy="daily">Gratis</button>`,
  }) + gifts.map(g => tile({
    id: `gift-${g.id}`, theme: g.coins ? 'coingift' : 'gift', tag: 'Geschenk', title: g.name, sub: g.desc,
    art: g.coins ? `${crateArt('gold')}<span class="coin-burst">${icon('coin')}${icon('coin')}${icon('coin')}</span>` : crateArt('legend'),
    buy: `<button class="tile-buy free" data-buy="${g.coins ? 'coingift' : 'gift'}" data-gift="${g.id}">Gratis</button>`,
  })).join('')));
  // Adventskalender: jeden Tag ein Türchen (1.–24. Dezember)
  if (isAdvent()) parts.push(adventSection());
  // Weihnachts-Festtagsmarkt: große Festtagsrabatte (Advent bis Weihnachten)
  const xmas = xmasDeals(save);
  if (xmas.length) {
    const left = msToXmasEnd(), dd = Math.floor(left / 86400000), h = Math.floor(left / 3600000) % 24;
    parts.push(section('xmas', 'Weihnachts-Festtagsmarkt', `Mega-Rabatte · noch <b>${dd} T ${h} Std</b>`, xmas.map(d => {
      const off = d.full ? Math.round((1 - d.price / d.full) * 100) : 0, saved = d.full ? d.full - d.price : 0;
      if (d.boost) return tile({ id: 'xmas-boost', theme: 'xmas', tag: 'Festtags-Tresor', title: d.title, sub: `Von jedem Booster ${d.boost} Stück · <s>${fmt(d.full)}</s>`, off, save: saved,
        art: iconArt('shield', 'magnet', 'coin2'), buy: priceBtn('xmas', d.price, `data-key="${d.key}"`) });
      if (d.paints) return tile({ id: 'xmas-paint', theme: 'xmas', tag: `${d.paints.length} Festtags-Farben`, title: d.title, sub: `Tannenrot, Tannengrün, Gold, Eisblau, Burgund · <s>${fmt(d.full)}</s>`, off, save: saved,
        art: `<div class="paint-row">${d.paints.map(h => `<i style="background:#${h.toString(16).padStart(6, '0')}"></i>`).join('')}</div>`, buy: priceBtn('xmas', d.price, `data-key="${d.key}"`) });
      return tile({ id: `xmas-${d.key}`, theme: 'xmas', tag: d.crates > 1 ? 'Prunkstück' : 'Luxus', title: d.title, sub: `${d.crates}× Goldkiste · <s>${fmt(d.full)}</s>`, ribbon: d.crates >= 30 ? 'Mega' : null, off, save: saved,
        art: crateArt('gold', Math.min(3, d.crates)), buy: priceBtn('xmas', d.price, `data-key="${d.key}"`) });
    }).join(''), 'xmas'));
  }
  // Cyber Week: große Angebote bis Sonntag (Countdown), dazu jeden Tag eine Goldkiste gratis
  const cyber = cyberDeals(save);
  if (cyber.length) {
    const left = msToCyberEnd(), dd = Math.floor(left / 86400000), h = Math.floor(left / 3600000) % 24, mi = Math.floor(left / 60000) % 60;
    const gift = tile({ id: 'cyber-gift', theme: 'cyber', tag: 'Gratis · jeden Tag', title: 'Cyber-Geschenk', sub: 'Eine Goldkiste geschenkt', ribbon: 'Gratis',
      art: crateArt('gold'), done: !cyberGiftReady(save), doneText: 'Morgen wieder', buy: `<button class="tile-buy free" data-buy="cybergift">Gratis</button>` });
    parts.push(section('cyber', 'Cyber Week', `noch <b>${dd > 0 ? `${dd} T ${h} Std` : `${h} Std ${mi} Min`}</b>`, gift + cyber.map(d => {
      const off = Math.round((1 - d.price / d.full) * 100);
      if (d.boost) return tile({ id: 'cyber-boost', theme: 'cyber', tag: 'Mega-Rabatt', title: d.title, sub: `Von jedem Booster ${d.boost} Stück · <s>${fmt(d.full)}</s>`, off, save: d.full - d.price,
        art: iconArt('shield', 'magnet', 'coin2'), buy: priceBtn('cyber', d.price, `data-key="${d.key}"`) });
      if (d.paints) return tile({ id: 'cyber-paint', theme: 'cyber', tag: `${d.paints.length} Lackfarben`, title: d.title, sub: `Alle fehlenden Farben · <s>${fmt(d.full)}</s>`, off, save: d.full - d.price,
        art: `<div class="paint-row">${d.paints.slice(0, 6).map(h => `<i style="background:#${h.toString(16).padStart(6, '0')}"></i>`).join('')}</div>`, buy: priceBtn('cyber', d.price, `data-key="${d.key}"`) });
      if (d.rush) {
        const have = save.boosters.rush ?? 0;
        return tile({ id: 'cyber-rush', theme: 'cyber', tag: 'Eine Runde', title: d.title,
          sub: `Überall Münzen, jede zählt ×5${have ? ` · Vorrat ${have}` : ''} · <s>${fmt(d.full)}</s>`, off, save: d.full - d.price,
          art: `<div class="tile-icons n3">${icon('coin')}${icon('coin2')}${icon('coin')}</div><span class="rush-x5">×5</span>`, buy: priceBtn('cyber', d.price, `data-key="${d.key}"`) });
      }
      if (d.car) {
        const t = VEHICLES[d.car], epic = d.key === 'cyberEpic';
        return tile({ id: `cyber-${d.key}`, theme: 'cyber', tag: epic ? 'Episch' : 'Legendär', title: `${d.title}: ${t.name}`, sub: `<s>${fmt(d.full)}</s>`, off, save: d.full - d.price,
          ribbon: epic ? 'Wahnsinn' : 'Mega-Deal', art: carArt(d.car), buy: priceBtn('cyber', d.price, `data-key="${d.key}"`) });
      }
      return tile({ id: `cyber-${d.key}`, theme: 'cyber', tag: 'ohne Limit', title: d.title, sub: `${d.crates}× Goldkiste · <s>${fmt(d.full)}</s>`, off, save: d.full - d.price,
        ribbon: d.crates >= 25 ? 'Bester Deal' : null, art: crateArt('gold', 3), buy: priceBtn('cyber', d.price, `data-key="${d.key}"`) });
    }).join(''), 'cyber'));
  }
  // Wochen-Pakete
  const w = weeklyBundles(save);
  writeSave(save);
  const bestKey = w.list.filter(b => !w.bought.includes(b.key)).sort((a, b) => (b.full - b.price) / b.full - (a.full - a.price) / a.full)[0]?.key;
  parts.push(section('bundles', 'Wochen-Pakete', `Neu in <b id="shopCountdown">${countdown()}</b>`, w.list.map(b => {
    const done = !b.crate && w.bought.includes(b.key);            // Kisten-Angebote: ohne Limit
    const off = Math.round((1 - b.price / b.full) * 100);
    const old = `<s>${fmt(b.full)}</s>`;
    const common = { done, off, save: b.full - b.price, ribbon: b.key === bestKey ? 'Bester Deal' : null };
    if (b.key === 'car') {
      const t = VEHICLES[b.car], tier = TIERS[t.tier];
      return tile({ ...common, id: 'bundle-car', theme: t.tier, tag: tier.name, title: b.title,
        sub: `${t.name}${b.paint ? ` + Lack ${paintName(b.paint)}` : ''} · ${old}`,
        art: carArt(b.car, b.paint) + (b.paint ? `<span class="tile-swatch" style="background:${hexCss(b.paint)}"></span>` : ''),
        buy: priceBtn('bundle', b.price, `data-key="${b.key}"`, save.owned.includes(b.car)) });
    }
    const list = b.items.map(([k, n]) => `${n}× ${boosterOf(k).name}`).join(' · ');
    const crates = b.crate ? (b.crates > 1 ? `${b.crates}× Goldkiste` : 'Goldkiste') : '';
    return tile({ ...common, id: `bundle-${b.key}`, theme: b.crate ? 'crate' : 'boost', tag: b.crates > 1 ? 'Mega' : 'Paket', title: b.title,
      sub: `${[crates, list].filter(Boolean).join(' · ')} · ${old}`,
      art: b.crate ? crateArt('gold', b.crates) : iconArt(...b.items.map(([k]) => boosterOf(k).icon)),
      buy: priceBtn('bundle', b.price, `data-key="${b.key}"`) });
  }).join('')));
  // Tagesangebot + Kisten
  const d = dailyDeal(save);
  const deal = d ? (() => {
    const t = VEHICLES[d.id], tier = TIERS[t.tier];
    return tile({ id: 'deal', theme: t.tier, tag: `${tier.name} · nur heute`, title: t.name, sub: `<s>${fmt(priceOf(d.id))}</s>`, off: 30,
      art: carArt(d.id), buy: priceBtn('deal', d.price) });
  })() : '';
  parts.push(section('boxes', 'Tagesangebot & Kisten', '', deal +
    tile({ id: 'wood', theme: 'wood', title: 'Holzkiste', sub: pct(BOX_ODDS), art: crateArt('wood'), buy: priceBtn('wood', BOX_PRICE) }) +
    tile({ id: 'gold', theme: 'crate', title: 'Goldkiste', sub: pct(GOLD_ODDS), art: crateArt('gold'), buy: priceBtn('gold', GOLD_BOX_PRICE) })));
  // Booster
  parts.push(section('boost', 'Booster', 'je einer pro Runde', BOOSTERS.map(b => {
    const have = save.boosters[b.key] ?? 0;
    return tile({ id: `boost-${b.key}`, theme: 'boost', title: b.name, sub: `${b.desc} · Vorrat ${have}/${BOOSTER_MAX}`, art: iconArt(b.icon),
      buy: priceBtn('boost', b.price, `data-key="${b.key}"`, have >= BOOSTER_MAX) });
  }).join('')));
  // Exklusive Gratis-Lackierungen für Autos, die man besitzt (z. B. Maibax XXL)
  for (const [carId, schemes] of Object.entries(SCHEMES)) {
    if (!save.owned.includes(carId)) continue;
    const cur = save.carPaint[carId] ?? null;
    parts.push(section(`scheme-${carId}`, `${VEHICLES[carId].name}: Lackierungen`, 'gratis · nur für Besitzer', schemes.map(sc => {
      const c = sc.colors ?? { body: VEHICLES[carId].palette.body, lower: VEHICLES[carId].palette.lower };
      const on = sc.colors ? cur === `scheme:${sc.id}` : !cur;
      return tile({ id: `scheme-${sc.id}`, theme: 'scheme', tag: on ? 'Aktiv' : 'Gratis', title: sc.name,
        art: `<img class="tile-car" alt="" src="${carThumb(VEHICLES[carId], null, `${carId}:s:${sc.id}`, sc.colors)}">`,
        buy: on ? '<div class="tile-done">Ausgewählt</div>' : `<button class="tile-buy free" data-buy="scheme" data-car="${carId}" data-scheme="${sc.id}">Lackieren</button>` });
    }).join('')));
  }
  // Lack
  const id = save.selected, cur = save.carPaint[id] ?? 0;
  parts.push(section('paint', 'Lack', `für ${VEHICLES[id].name}`, `<div class="paint-grid">${PAINTS.map(pt => {
    const owned = save.paints.includes(pt.hex);
    const style = pt.hex ? `background:${hexCss(pt.hex)}` : '';
    return `<button class="swatch${pt.hex ? '' : ' original'}${cur === pt.hex ? ' cur' : ''}" data-paint="${pt.hex}" style="${style}" aria-label="${pt.name}">
      ${owned ? '' : `<span class="lock">${fmt(pt.price)}</span>`}</button>`;
  }).join('')}</div>`, 'wide'));
  parts.push(`<p class="shop-note">Nur Spielmünzen · doppelte Autos aus Kisten = ${BOX_REFUND} Münzen zurück · spätestens jede 10. Kiste mindestens Episch</p>`);
  $('shopBody').innerHTML = parts.join('');
}
setInterval(() => { const el = document.getElementById('shopCountdown'); if (el && !ui.shop.hidden) el.textContent = countdown(); }, 30000);

$('shopNav').addEventListener('click', e => {
  const b = e.target.closest('[data-sec]');
  if (!b) return;
  sfx.click();
  $('shopBody').querySelector(`.shop-sec[data-sec="${b.dataset.sec}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
$('shopBody').addEventListener('click', e => {
  const sw = e.target.closest('[data-paint]');
  if (sw) {
    const hex = Number(sw.dataset.paint);
    if (!save.paints.includes(hex)) {
      if (!buyPaint(save, hex)) return;
      sfx.unlock(); sfx.coin(); sfx.fanfare(0);
    } else sfx.click();
    if (hex) save.carPaint[save.selected] = hex; else delete save.carPaint[save.selected];
    writeSave(save);
    previewCar(save.selected);
    renderShop(true);
    return;
  }
  const b = e.target.closest('[data-buy]');
  if (!b || b.disabled) return;
  const act = b.dataset.buy;
  const tileId = b.closest('[data-tile]')?.dataset.tile, rect = b.getBoundingClientRect(), before = save.coins;
  if (act === 'wood' || act === 'gold') { openCrate(act); return; }
  if (act === 'coingift') {                                   // Münzkiste: Münzen fliegen in den Zähler
    const got = claimCoinGift(save, b.dataset.gift);
    if (!got) return;
    writeSave(save);
    sfx.unlock(); sfx.fanfare(2);
    coinsToCounter(rect);
    renderShop(true);
    return;
  }
  if (act === 'gift') { openCrate('gift', b.dataset.gift); return; }
  if (act === 'daily') { openCrate('daily'); return; }
  if (act === 'deal') {
    const id = buyDeal(save);
    if (!id) return;
    save.selected = id; writeSave(save);
    sfx.unlock(); sfx.fanfare(2);
    previewCar(id);
  }
  if (act === 'scheme') {
    if (!setScheme(save, b.dataset.car, b.dataset.scheme)) return;
    writeSave(save); sfx.unlock(); sfx.fanfare(0);
    if (save.selected === b.dataset.car) previewCar(save.selected);
    renderShop(); purchaseFx(tileId, null); return;
  }
  if (act === 'cybergift') {
    if (!claimCyberGift(save)) return;
    writeSave(save); sfx.fanfare(2);
    crateQueueKind = 'paid-gold'; crateQueue = 0; openCrate('paid-gold'); return;
  }
  if (act === 'cyber') {
    const got = buyCyber(save, b.dataset.key);
    if (!got) return;
    if (got.boost || got.paints) { writeSave(save); sfx.unlock(); sfx.fanfare(2); renderShop(true); purchaseFx(tileId, rect); return; }
    if (got.car) { save.selected = got.car; writeSave(save); sfx.unlock(); sfx.fanfare(3); renderShop(true); purchaseFx(tileId, rect); return; }
    writeSave(save);
    sfx.unlock(); sfx.fanfare(2);
    if (got.rush) { renderShop(true); purchaseFx(tileId, rect); return; }
    crateQueueKind = 'paid-gold'; crateQueue = got.crates - 1; openCrate('paid-gold'); return;
  }
  if (act === 'advent') {
    const day = Number(b.dataset.day);
    const got = claimAdvent(save, day);
    if (!got) return;
    writeSave(save); sfx.unlock();
    adventJustOpened = day;
    renderShop(true);                                  // Türchen klappt im Gitter auf (Animation über .just)
    adventJustOpened = 0;
    adventReveal(got, day, () => {                      // große Vollbild-Animation; danach ggf. Goldkisten öffnen
      if (got.crate) { crateQueueKind = 'paid-gold'; crateQueue = (got.crates ?? 1) - 1; openCrate('paid-gold'); }
    });
    return;
  }
  if (act === 'xmas') {
    const got = buyXmas(save, b.dataset.key);
    if (!got) return;
    if (got.boost || got.paints) { writeSave(save); sfx.unlock(); sfx.fanfare(2); renderShop(true); purchaseFx(tileId, rect); return; }
    writeSave(save); sfx.unlock(); sfx.fanfare(2);
    crateQueueKind = 'paid-' + got.crate; crateQueue = (got.crates ?? 1) - 1; openCrate('paid-' + got.crate); return;
  }
  if (act === 'bundle') {
    const got = buyBundle(save, b.dataset.key);
    if (!got) return;
    if (got.car) save.selected = got.car;
    writeSave(save);
    sfx.unlock(); sfx.fanfare(got.car ? 2 : 1);
    if (got.crate) { crateQueueKind = 'paid-' + got.crate; crateQueue = (got.crates ?? 1) - 1; openCrate('paid-' + got.crate); return; }
  }
  if (act === 'boost' && buyBooster(save, b.dataset.key)) { writeSave(save); sfx.unlock(); sfx.coin(); }
  renderShop(true);
  if (save.coins < before) purchaseFx(tileId, rect);
});
$('btnShop').addEventListener('click', () => { sfx.unlock(); sfx.click(); showScreen('shop'); });
$('btnShopBack').addEventListener('click', () => { sfx.click(); if (baseMenuOpen) return closeBaseMenu(); showScreen('main'); });

// Startmenü
function showRecords() {
  const mrec = save.records?.[save.mode];
  ui.records.innerHTML = (save.mode === 'kurier' && save.courierBest > 0 ? `<span class="pill">${icon('parcel')} ${save.courierBest}</span>` : '') +
    (save.mode === 'standing' && mrec?.wins > 0 ? `<span class="pill">${icon('trophy')} ${mrec.wins} Siege</span>` : '') +
    (BOT_MODES.includes(save.mode) && mrec?.time > 0 ? `<span class="pill">${icon('clock')} ${Math.floor(mrec.time / 60)}:${String(mrec.time % 60).padStart(2, '0')}</span>` : '') +
    (save.best > 0 ? `<span class="pill">${icon('trophy')} ${fmt(save.best)}</span>` : '') +
    `<span class="pill">${icon('coin')} ${fmt(save.coins)}</span>` +
    (save.bestLevel > 1 ? `<span class="pill">${icon('siren')} Stufe ${save.bestLevel}</span>` : '');
  $('playCar').textContent = `mit ${VEHICLES[save.selected].name}`;
  const m = mapById(save.map);
  $('mapName').textContent = m.name;
  $('mapSwatch').style.background = swatchCss(m);
  // Hinweis-Punkt am Shop-Knopf: Geschenk wartet oder Tagesangebot ist bezahlbar
  const d = dailyDeal(save);
  $('shopBadge').hidden = !(giftAvailable(save) || (d && save.coins >= d.price));
  $('shopBadge').textContent = '!';
}

// Modus-Wahl im Hauptmenü
function renderModePick() {
  for (const b of document.querySelectorAll('#modePick button')) { const on = b.dataset.mode === save.mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }
  const bot = BOT_MODES.includes(save.mode);
  $('botOpts').hidden = !bot;
  if (save.botCount == null) save.botCount = 2;
  if (save.botDiff == null) save.botDiff = 1;
  for (const b of document.querySelectorAll('#botCount button')) b.classList.toggle('on', +b.dataset.bots === save.botCount);
  for (const b of document.querySelectorAll('#botDiff button')) b.classList.toggle('on', +b.dataset.diff === save.botDiff);
}
$('botCount').addEventListener('click', e => { const b = e.target.closest('button[data-bots]'); if (!b) return; sfx.click(); save.botCount = +b.dataset.bots; writeSave(save); renderModePick(); });
$('botDiff').addEventListener('click', e => { const b = e.target.closest('button[data-diff]'); if (!b) return; sfx.click(); save.botDiff = +b.dataset.diff; writeSave(save); renderModePick(); });
document.getElementById('modePick').addEventListener('click', e => {
  const b = e.target.closest('button[data-mode]');
  if (!b || b.dataset.mode === save.mode) return;
  sfx.unlock(); sfx.click();
  save.mode = b.dataset.mode; writeSave(save);
  renderModePick(); showRecords();
});
renderModePick();

function showScreen(name) {
  menuView = name;
  ui.mainMenu.hidden = name !== 'main';
  ui.garage.hidden = name !== 'garage';
  ui.settings.hidden = name !== 'settings';
  ui.shop.hidden = name !== 'shop';
  ui.maps.hidden = name !== 'maps';
  ui.account.hidden = name !== 'account';
  if (name === 'account') renderAccount();
  if (name === 'maps') renderMaps();
  if (name === 'shop') { if (previewId !== save.selected) previewCar(save.selected); renderShop(); }
  if (name === 'main') {
    if (previewId !== save.selected) { gIdx = GARAGE_ORDER.indexOf(save.selected); previewCar(save.selected); }
    showRecords();
  }
  if (name === 'garage') renderGarage();
  if (name === 'settings') renderSettings();
}

function toMenu() {
  // Nach jeder Runde geht es zurück auf die Insel (das einzige Zuhause).
  previewId = save.selected;
  gIdx = Math.max(0, GARAGE_ORDER.indexOf(save.selected));
  enterBase();
}

// Optionen
function renderSettings() {
  $('optSound').checked = save.settings.sound;
  $('optShake').checked = save.settings.shake;
  $('optStick').checked = save.settings.stick;
  const st = save.stats, h = Math.floor(st.timePlayed / 3600), m = Math.floor(st.timePlayed / 60) % 60;
  $('statsList').innerHTML = [
    ['Bestwert', fmt(save.best)], ['Längste Runde', `${Math.floor(save.bestTime / 60)}:${String(save.bestTime % 60).padStart(2, '0')}`],
    ['Höchste Fahndungsstufe', save.bestLevel], ['Runden', st.runs], ['Verfolger geschrottet', fmt(st.copsDestroyed)],
    ['Münzen gesammelt', fmt(st.coinsCollected)], ['Spielzeit', h ? `${h} h ${m} min` : `${m} min`],
    ['Autos', `${save.owned.length} / ${GARAGE_ORDER.length}`],
    ...(save.hourReward ? [['Titel', HOUR_REWARD.title]] : []),
  ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  $('kontoLabel').textContent = isDev(save) ? 'Konto (Entwickler)' : 'Konto';
  $('btnReset').textContent = 'Spielstand löschen';
  $('btnReset').dataset.armed = '';
}
$('optSound').addEventListener('change', e => { save.settings.sound = e.target.checked; sfx.setEnabled(save.settings.sound); writeSave(save); if (save.settings.sound) sfx.click(); });
$('optShake').addEventListener('change', e => { save.settings.shake = e.target.checked; writeSave(save); });
$('optStick').addEventListener('change', e => { save.settings.stick = e.target.checked; setControlMode(e.target.checked ? 'stick' : 'sides'); setHint(); writeSave(save); });
$('btnReset').addEventListener('click', e => {
  const b = e.currentTarget;
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Wirklich alles löschen? Nochmal tippen'; return; }
  try { localStorage.removeItem('blockjagd.v1'); } catch { /* egal */ }
  location.reload();
});
$('btnSettingsClose').addEventListener('click', () => { if (baseMenuOpen) return closeBaseMenu(); showScreen('main'); });

// Account (Login per Code)
let accBusy = false;
function renderAccountChip() {
  const dev = isDev(save);
  $('accountLabel').innerHTML = (dev ? 'Entwickler' : 'Anmelden') + (save.hourReward ? ` <span class="acc-crown" title="${HOUR_REWARD.title}">${icon('trophy')}</span>` : '');
  $('btnAccount').classList.toggle('dev', dev);
  $('btnAccount').classList.toggle('crowned', !!save.hourReward);
}

// Belohnung für 1 Stunde Spielzeit: erst gutschreiben (geht nicht verloren), dann die Show zeigen
const hourShow = createHourShow($('hourShow'), {
  shake: a => cam.addShake(a),
  onFinish() {
    renderAccountChip();
    if (state === 'menu') { if (menuView === 'main') showRecords(); else showScreen(menuView); }
  },
});
function maybeHourReward() {
  if (hourRewardReady(save) && claimHourReward(save)) {
    writeSave(save); sfx.unlock();
    hourShow.open({ car: HOUR_REWARD.car, name: VEHICLES[HOUR_REWARD.car].name, coins: HOUR_REWARD.coins, title: HOUR_REWARD.title });
    return;   // nicht zwei Belohnungs-Shows gleichzeitig
  }
  maybeChronos();
}
// CHRONOS: nach 3 h aktiver Spielzeit einmalig freischalten (idempotent), Meldung über die vorhandene Belohnungs-Show
function maybeChronos() {
  if (!chronosReady(save) || !claimChronos(save)) return;
  writeSave(save); sfx.unlock();
  hourShow.open({ car: CHRONOS.car, name: VEHICLES[CHRONOS.car].name, coins: 0, title: CHRONOS.title });
}
function renderAccount() {
  const dev = isDev(save);
  $('accForm').hidden = dev;
  $('accIn').hidden = !dev;
  $('accMsg').textContent = ''; $('accMsg').className = 'vela-msg';
  $('accName').value = ''; $('accCode').value = '';
}
$('btnAccount').addEventListener('click', () => { sfx.unlock(); sfx.click(); showScreen('account'); });
$('btnAccountClose').addEventListener('click', () => { sfx.click(); $('accName').blur(); $('accCode').blur(); leaveAccount(); });
// Konto-Bildschirm schließen: beim Start landet man auf der Insel, aus dem Steckbrief zurück aufs Gelände
function leaveAccount() { if (baseMenuOpen) closeBaseMenu(); else enterMenu(); }
// Vela.ID ist nur Optik: jede Eingabe wird angenommen, keine echte Anmeldung, nichts wird verschickt oder gespeichert.
// Nur der versteckte Entwickler-Code (in einem der Felder) schaltet den Entwickler-Account frei.
$('accForm').addEventListener('submit', e => {
  e.preventDefault();
  if (accBusy) return;
  const name = $('accName').value, code = $('accCode').value;
  const msg = $('accMsg');
  accBusy = true; $('btnLogin').disabled = true;
  msg.textContent = 'Connecting …'; msg.className = 'vela-msg';
  $('accName').blur(); $('accCode').blur();
  setTimeout(() => {
    accBusy = false; $('btnLogin').disabled = false;
    if (accountLogin(save, code) || accountLogin(save, name)) {   // versteckter Entwickler-Code
      writeSave(save); sfx.fanfare(0);
      renderAccount(); renderAccountChip();
    } else {                                                      // normaler Gast: einfach auf die Insel (optisch verbunden)
      sfx.click();
      renderAccount();
      leaveAccount();
    }
  }, 700);
});
$('btnContinue').addEventListener('click', () => { sfx.click(); leaveAccount(); });
$('btnLogout').addEventListener('click', () => {
  sfx.click();
  accountLogout(save);
  if (!mapOpen(save.map, false)) { save.map = 'world'; newRun(); previewId = null; }   // gesperrte Karte → Weltreise
  writeSave(save);
  if (previewId !== save.selected) previewCar(save.selected);
  renderAccount(); renderAccountChip();
});
renderAccountChip();
$('btnPlay').addEventListener('click', () => { sfx.unlock(); sfx.click(); startDriving(); });
$('btnGarage').addEventListener('click', () => { sfx.unlock(); sfx.click(); gIdx = GARAGE_ORDER.indexOf(save.selected); showScreen('garage'); });
$('btnSettings').addEventListener('click', () => { sfx.unlock(); sfx.click(); showScreen('settings'); });
$('btnKonto').addEventListener('click', () => { sfx.click(); showScreen('account'); });
$('btnBack').addEventListener('click', () => { sfx.click(); if (baseMenuOpen) return closeBaseMenu(); showScreen('main'); });

// Beim Start kommt immer der Vela.ID-Anmeldebildschirm; die 1-Stunden-Belohnung erst beim Betreten des Menüs
let launched = false;
// "Zuhause" ist jetzt die Insel-Basis – es gibt kein getrenntes Textmenü mehr.
function enterMenu() {
  if (!launched) { launched = true; setTimeout(maybeHourReward, 700); }
  enterBase();
}
showScreen('account');

function startDriving() {
  if (state === 'play') return;
  if (state === 'menu') {
    if (menuView === 'garage' && !selectIfOwned()) return;   // gesperrtes Auto: erst kaufen
    previewCar(save.selected);        // mit Tuning-Werten des gewählten Autos losfahren
  }
  if (state === 'wrecked') newRun();
  useBoosters();
  ui.mainMenu.hidden = ui.garage.hidden = ui.settings.hidden = ui.shop.hidden = ui.maps.hidden = ui.account.hidden = true;
  ui.wrecked.hidden = true;
  if (save.map === 'sandbox') { enterBuild(); return; }   // Spielplatz: erst bauen, dann fahren
  ui.hud.hidden = false;
  state = 'play';
  showStartInfo();
  if (save.mode === 'kurier') { courier.start(world, player); ui.courier.hidden = false; lastCargo = -1; }
  if (BOT_MODES.includes(save.mode)) {
    bots.spawn(world, player, Math.max(1, Math.min(3, save.botCount ?? 2)), save.botDiff ?? 1, player.type);
    botMode = save.mode; botStartN = bots.list.length + 1; botOutOrder = [];
    updateBotHud();
  }
}

// ---------- Deine Basis (fahrbares Hub-Gelände) ----------
// Aus dem Menü betreten: frei über das Gelände fahren, kein Rennen. An den Gebäuden öffnen sich Garage,
// Shop, Steckbrief; am Reise-Tor wählt man eine Karte und startet eine Jagd.
// Ausstellung füllen: gewähltes Auto auf das Hero-Podest, weitere eigene Autos daneben
function refreshShowroom() {
  const ownedOrder = GARAGE_ORDER.filter(id => save.owned.includes(id));
  const ids = [save.selected, ...ownedOrder.filter(id => id !== save.selected)];
  for (let i = 0; i < base.podiumCount; i++) {
    const mount = base.podiumMount(i); if (!mount) continue;
    if (showroomMeshes[i]) { showroomMeshes[i].group.removeFromParent(); showroomMeshes[i] = null; }
    const id = ids[i];
    if (!id) { base.setPlate(i, '—'); continue; }
    const mesh = buildVehicleMesh(tunedType(id, save));
    mesh.group.scale.multiplyScalar(i === 0 ? 1.7 : 1.4);
    mount.add(mesh.group);
    showroomMeshes[i] = mesh;
    base.setPlate(i, VEHICLES[id].name);
  }
}

function enterBase() {
  hub = true; baseMenuOpen = false; baseStation = null; baseArmed = true;
  if (ui.btnStation) ui.btnStation.hidden = true;
  newRun();                                               // baut das Basis-Gelände und setzt den Spieler ans Tor
  refreshShowroom();                                      // Ausstellung mit dem aktuellen Fuhrpark füllen
  ui.mainMenu.hidden = ui.garage.hidden = ui.settings.hidden = ui.shop.hidden = ui.maps.hidden = ui.account.hidden = true;
  ui.wrecked.hidden = true;
  ui.hud.hidden = false;
  state = 'play';
  showStartInfo('<b>Willkommen auf deiner Insel</b><br><small>Fahr einfach in eine Hütte – sie öffnet sich von selbst</small>');
}

// Ein Stations-Menü über dem Gelände öffnen (Gelände pausiert im Hintergrund)
function openBaseMenu(screen) {
  baseMenuOpen = true;
  loop.pause(true);
  ui.hud.hidden = true;
  if (ui.btnStation) ui.btnStation.hidden = true;
  if (screen === 'garage') gIdx = Math.max(0, GARAGE_ORDER.indexOf(save.selected));
  showScreen(screen);
}

// Stations-Menü schließen und zurück aufs Gelände
function closeBaseMenu() {
  baseMenuOpen = false;
  ui.mainMenu.hidden = ui.garage.hidden = ui.settings.hidden = ui.shop.hidden = ui.maps.hidden = ui.account.hidden = true;
  $('gTuneSheet').hidden = true;
  previewCar(save.selected);                              // in der Garage gewähltes Auto gleich auf dem Gelände fahren
  refreshShowroom();                                      // und auf dem Hero-Podest zeigen
  ui.hud.hidden = false;
  baseStation = null;
  loop.pause(false);
}

// Basis verlassen, zurück ins Hauptmenü
function leaveBaseToMenu() {
  hub = false; baseMenuOpen = false;
  loop.pause(false);
  base.hide();
  toMenu();
}

// Über das Reise-Tor eine Karte wählen und eine Jagd starten
function leaveBaseAndRun() {
  hub = false; baseMenuOpen = false;
  loop.pause(false);
  base.hide();
  newRun();                                               // baut die gewählte Karte (hub ist jetzt false)
  if (save.map === 'sandbox') {                           // Spielplatz: erst bauen
    ui.mainMenu.hidden = ui.garage.hidden = ui.settings.hidden = ui.shop.hidden = ui.maps.hidden = ui.account.hidden = true;
    ui.wrecked.hidden = true;
    enterBuild();
    return;
  }
  useBoosters();
  ui.mainMenu.hidden = ui.garage.hidden = ui.settings.hidden = ui.shop.hidden = ui.maps.hidden = ui.account.hidden = true;
  ui.wrecked.hidden = true;
  ui.hud.hidden = false;
  state = 'play';
  showStartInfo();
  if (save.mode === 'kurier') { courier.start(world, player); ui.courier.hidden = false; lastCargo = -1; }
  if (BOT_MODES.includes(save.mode)) {
    bots.spawn(world, player, Math.max(1, Math.min(3, save.botCount ?? 2)), save.botDiff ?? 1, player.type);
    botMode = save.mode; botStartN = bots.list.length + 1; botOutOrder = [];
    updateBotHud();
  }
}

// ---------- Spielplatz (Sandbox-Baumodus) ----------
// Zustände: 'build' = bauen (Vogelperspektive, Ziehen = Karte verschieben, Tippen = setzen/wählen), 'play' = fahren (mit Polizei).
let sandboxPiece = 'rampM', sandboxRot = 0, leavingSandbox = false;
let sbSel = null;                                   // aktuell ausgewähltes Teil (oder null)
let sbPen = false;                                  // Stift-Modus: Straße zeichnen statt bauen
let sbMirror = false;                               // Achsenspiegelung: alles zusätzlich links/rechts gespiegelt bauen
const elSbUi = $('sandboxUi'), elBtnBuild = $('btnBuild');
// Bau-Kamera: Blickpunkt (verschiebbar) + Höhe (Zoom)
const sbCam = { tx: 0, tz: 0, h: 150 };
const SB_MINH = 48, SB_MAXH = Math.round(sandbox.EDGE * 3.4);   // ganze Arena passt rein
const sbClamp = v => Math.max(-sandbox.EDGE, Math.min(sandbox.EDGE, v));

function buildCamera() {
  view.camera.up.set(0, 1, 0);
  view.camera.position.set(sbCam.tx, sbCam.h, sbCam.tz + sbCam.h * 0.42);   // stärker von oben: mehr Bau-Fläche, weniger Himmel
  view.camera.lookAt(sbCam.tx, 0, sbCam.tz);
  view.camera.updateMatrixWorld();
}
function sbZoom(d) { sbCam.h = Math.max(SB_MINH, Math.min(SB_MAXH, sbCam.h + d)); buildCamera(); }
function sbZoom2(h) { sbCam.h = Math.max(SB_MINH, Math.min(SB_MAXH, h)); buildCamera(); }   // absolute Höhe (Pinch)

function sbSelect(p) { sbSel = p; sandbox.highlight(p); sfx.click?.(); sbRefresh(); }
function sbDeselect() { if (!sbSel) return; sbSel = null; sandbox.highlight(null); sbRefresh(); }

function sbRefresh() {
  for (const b of document.querySelectorAll('#sbPieces [data-piece]')) b.classList.toggle('on', !sbPen && !sbSel && b.dataset.piece === sandboxPiece);
  elSbUi.classList.toggle('has-sel', !!sbSel);
  elSbUi.classList.toggle('pen-on', sbPen);
  const bp = $('sbPen'); if (bp) bp.classList.toggle('on', sbPen);
  const bm = $('sbMirror'); if (bm) bm.classList.toggle('on', sbMirror);
  $('sbHint').innerHTML = sbPen
    ? `<b>Stift an</b> – mit dem Finger eine Straße ziehen · auf eine Straße tippen = löschen · <b>${sandbox.roadCount()}</b> Straßen`
    : sbSel
      ? 'Teil gewählt – <b>Drehen</b>/<b>Löschen</b> oder auf ein freies Feld tippen zum Verschieben'
      : `Teil wählen und auf die Fläche tippen · <b>${sandbox.count()}</b> Teile · Ziehen = Karte bewegen · zwei Finger = zoomen`;
}

function enterBuild() {
  state = 'build';
  ui.hud.hidden = true;
  elSbUi.hidden = false;
  elBtnBuild.hidden = true;
  sandbox.show(); sandbox.setBuildView(true);
  playerMesh.group.visible = false;
  sbCam.tx = 0; sbCam.tz = 0; sbCam.h = Math.min(SB_MAXH, Math.round(sandbox.EDGE * 1.7));   // Überblick über die ganze Arena
  sbSel = null; sandbox.highlight(null);
  sbPen = false; sandbox.clearPreview();
  sbMirror = false; sandbox.showAxis(false);
  sbPtrs.clear(); sbPinch = null; sbGesture = null;
  buildCamera();
  sbRefresh();
}

// Spieler frisch in die Mitte der Arena stellen (voll repariert, kurz unverwundbar)
function placePlayerAtStart() {
  setPlayerMesh();
  const s = world.startPoint();
  player = createVehicle(type, s.x, s.z, s.yaw);
  player.hp = runMaxHp(); player.spawnProtect = 1.2;
  jumping = false; jumpH = 0; jumpSpin = 0; rampCool = 0; player.airborne = false;
  police.clear(); heli?.clear(); shells?.clear(); wanted.reset(); updateBusted();
  cam.snap(player); playerMesh.group.visible = true;
  updateHp();
  if (window.__bj) Object.assign(window.__bj, { player, world });
}

function exitBuildToDrive() {
  sandbox.store(save); writeSave(save);
  sbSel = null; sbPen = false; sandbox.clearPreview(); sandbox.setBuildView(false);
  elSbUi.hidden = true;
  ui.hud.hidden = false;
  placePlayerAtStart();
  state = 'play';
  showStartInfo();
}

function respawnSandbox() {
  placePlayerAtStart();
  state = 'play';
}

// Spielplatz: Fahrzeug hart in der Arena halten – auch in der Luft. Am Rand wird
// das nach außen gerichtete Tempo gekappt, es prallt also an der Mauer ab.
function clampToArena(v, edge = sandbox.EDGE) {
  const lim = edge - 2.2;                          // Puffer für die Fahrzeugbreite
  if (v.x < -lim) { v.x = -lim; if (v.vx < 0) v.vx = 0; }
  else if (v.x > lim) { v.x = lim; if (v.vx > 0) v.vx = 0; }
  if (v.z < -lim) { v.z = -lim; if (v.vz < 0) v.vz = 0; }
  else if (v.z > lim) { v.z = lim; if (v.vz > 0) v.vz = 0; }
}

function driveBackToBuild() {
  setPaused(false);
  enterBuild();
}

// Bildschirm-Tipp (Baumodus) → Bodenpunkt auf der y=0-Ebene
const _ray = new Vector3();
function groundPoint(e) {
  const r = view.renderer.domElement.getBoundingClientRect();
  const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
  const ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
  _ray.set(nx, ny, 0.5).unproject(view.camera);
  const dx = _ray.x - view.camera.position.x, dy = _ray.y - view.camera.position.y, dz = _ray.z - view.camera.position.z;
  if (Math.abs(dy) < 1e-4) return null;
  const t = -view.camera.position.y / dy;
  if (t < 0) return null;
  return { x: view.camera.position.x + dx * t, z: view.camera.position.z + dz * t };
}

function onBuildTap(cx, cz) {
  const hit = sandbox.pieceAt(cx, cz);
  if (hit) {                                         // auf ein Teil getippt → auswählen / abwählen
    if (hit === sbSel) sbDeselect(); else sbSelect(hit);
    return;
  }
  if (sbSel) {                                       // freies Feld, Teil gewählt → dorthin verschieben
    if (sandbox.movePiece(sbSel, cx, cz)) { sfx.click?.(); sbRefresh(); }
    return;
  }
  if (sandbox.place(sandboxPiece, cx, cz, sandboxRot)) {                    // sonst neu bauen
    if (sbMirror && cx !== 0) sandbox.place(sandboxPiece, -cx, cz, (4 - sandboxRot) % 4);   // links/rechts gespiegeltes Gegenstück
    sfx.click?.(); sbRefresh();
  }
}

// Zeigegesten im Baumodus: ein Finger = Tippen (bauen/wählen) oder Ziehen (Karte verschieben /
// im Stift-Modus Straße zeichnen); zwei Finger = Pinch-Zoom.
let sbGesture = null;
const sbPtrs = new Map();                            // aktive Finger: id -> {x,y}
let sbPinch = null;                                  // {d0, h0} beim Zoomen mit zwei Fingern
const sbPtrDist = () => { const v = [...sbPtrs.values()]; return v.length < 2 ? 0 : Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y); };

function sbPointerDown(e) {
  if (state !== 'build') return;
  sbPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (sbPtrs.size >= 2) {                            // zweiter Finger → Pinch starten, Einzelgeste verwerfen
    if (sbPen) sandbox.clearPreview();
    sbGesture = null;
    sbPinch = { d0: sbPtrDist() || 1, h0: sbCam.h };
    return;
  }
  sbGesture = { id: e.pointerId, x0: e.clientX, y0: e.clientY, g0: groundPoint(e), moved: false, stroke: [] };
  if (sbPen && sbGesture.g0) sbGesture.stroke.push({ x: sbGesture.g0.x, z: sbGesture.g0.z });
}
function sbPointerMove(e) {
  if (state !== 'build') return;
  if (sbPtrs.has(e.pointerId)) sbPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (sbPinch && sbPtrs.size >= 2) {                 // Pinch: Finger auseinander = näher ran
    const d = sbPtrDist();
    if (d > 0) sbZoom2(sbPinch.h0 * sbPinch.d0 / d);
    return;
  }
  if (!sbGesture || e.pointerId !== sbGesture.id) return;
  if (!sbGesture.moved && Math.hypot(e.clientX - sbGesture.x0, e.clientY - sbGesture.y0) > 9) sbGesture.moved = true;
  if (!sbGesture.moved) return;
  const g = groundPoint(e);
  if (!g) return;
  if (sbPen) {                                       // Straße zeichnen: Punkte sammeln + Vorschau zeigen
    const last = sbGesture.stroke[sbGesture.stroke.length - 1];
    if (!last || Math.hypot(g.x - last.x, g.z - last.z) > 1.2) { sbGesture.stroke.push({ x: g.x, z: g.z }); sandbox.setPreview(sbGesture.stroke); }
  } else if (sbGesture.g0) {                          // Karte verschieben
    sbCam.tx = sbClamp(sbCam.tx + sbGesture.g0.x - g.x); sbCam.tz = sbClamp(sbCam.tz + sbGesture.g0.z - g.z); buildCamera();
  }
}
function sbPointerUp(e) {
  sbPtrs.delete(e.pointerId);
  if (sbPinch) {                                     // Pinch läuft noch, bis alle Finger weg sind
    if (sbPtrs.size < 2) { sbPinch = null; if (sbPtrs.size === 0) sbGesture = null; }
    return;
  }
  if (!sbGesture || e.pointerId !== sbGesture.id) return;
  if (state === 'build') {
    if (sbPen) {
      sandbox.clearPreview();
      if (sbGesture.moved && sbGesture.stroke.length >= 2) {      // gezogen → Straße bauen
        let built = sandbox.addRoad(sbGesture.stroke);
        if (sbMirror) built = sandbox.addRoad(sbGesture.stroke.map(q => ({ x: -q.x, z: q.z }))) || built;   // gespiegelte Straße
        if (built) { sandbox.store(save); writeSave(save); sfx.click?.(); sbRefresh(); }
      } else {                                                    // getippt → Straße darunter löschen
        const g = groundPoint({ clientX: sbGesture.x0, clientY: sbGesture.y0 });
        if (g && sandbox.removeRoadAt(g.x, g.z)) { sandbox.store(save); writeSave(save); sfx.thud?.(); sbRefresh(); }
      }
    } else if (!sbGesture.moved) {
      const g = groundPoint({ clientX: sbGesture.x0, clientY: sbGesture.y0 });
      if (g) { const { cx, cz } = sandbox.cellAt(g.x, g.z); if (sandbox.inArena(cx, cz)) onBuildTap(cx, cz); }
    }
  }
  sbGesture = null;
}

// ---------- Kurier-Modus ----------
const _t = new Vector3(), _p = new Vector3(), _q = new Vector3();
const _camInv = new Matrix4();
let lastCargo = -1, courierInfoTimer = 0;
function courierInfo(small, big) {
  const el = $('startInfo');
  el.innerHTML = `<small>${small}</small><b>${big}</b>`;
  el.classList.add('show');
  clearTimeout(courierInfoTimer); clearTimeout(startInfoTimer);
  courierInfoTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
function courierPop() { ui.courier.classList.remove('pop'); void ui.courier.offsetWidth; ui.courier.classList.add('pop'); }
function courierEvent(ev) {
  if (!ev) return;
  if (ev.type === 'pickup') {
    sfx.coin(); courierPop();
    courierInfo('Paket geladen', ev.fragile ? 'Wertvoll! Vorsichtig fahren' : 'Bring es zum grünen Ziel');
  } else if (ev.type === 'deliver') {
    runCoins += ev.coins * (boost.double ? 2 : 1);
    score += CFG.score.perCop * 6 * (wanted.level + 1) * (ev.fragile ? 2 : 1);
    wanted.add(CFG.wanted.perCop);                          // jede Lieferung macht die Polizei wütender
    sfx.fanfare(1); cam.addShake(0.25); courierPop();
    for (let k = 0; k < 3; k++) particles.sparks(player.x + (Math.random() - 0.5) * 4, player.z + (Math.random() - 0.5) * 4, 6);
    courierInfo(`Lieferung ${ev.n}`, `Geliefert! +${ev.coins * (boost.double ? 2 : 1)} ${icon('coin')}`);
  } else if (ev.type === 'crack') {
    sfx.crack(1); courierInfo('Vorsicht', `Paket beschädigt – noch ${ev.left} Stöße`);
  } else if (ev.type === 'broken') {
    sfx.thud(); cam.addShake(0.4);
    courierInfo('Paket zerbrochen', 'Hol ein neues Paket');
  } else if (ev.type === 'timeout') {
    ui.courier.hidden = true;
    wreck('Zu spät!');
  }
}
function updateCourierHud() {
  const S = courier.state;
  const t = Math.ceil(S.time);
  ui.cTime.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  ui.cTask.textContent = S.phase === 'pickup' ? 'Paket abholen' : S.fragile ? 'Wertvoll liefern' : 'Paket liefern';
  ui.cDist.textContent = `${Math.round(Math.hypot(S.tx - player.x, S.tz - player.z))} m`;
  ui.courier.classList.toggle('deliver', S.phase === 'deliver');
  ui.courier.classList.toggle('fragile', S.phase === 'deliver' && S.fragile);
  ui.courier.classList.toggle('hurry', S.time < 10);
  // Pfeil: zeigt zum Ziel auf dem Bildschirm. Pfeil-Icon zeigt bei rotate(0) nach oben, +Winkel = im Uhrzeigersinn.
  // Weit entfernte Ziele können hinter der Kamera liegen (Kurier-Ziele sind 180–420 m weit); dort spiegelt
  // project() das Ergebnis – das wird über die Kamera-Raum-Tiefe (z > 0 = hinter der Kamera) korrigiert.
  view.camera.updateMatrixWorld();
  _camInv.copy(view.camera.matrixWorld).invert();
  _t.set(S.tx, 0, S.tz).applyMatrix4(_camInv);                 // Kamera-Raum: z > 0 = hinter der Kamera
  _p.set(S.tx, 0, S.tz).project(view.camera);
  _q.set(player.x, 0, player.z).project(view.camera);
  let dx = (_p.x - _q.x) * innerWidth, dy = (_p.y - _q.y) * innerHeight;
  if (_t.z > 0) { dx = -dx; dy = -dy; }                        // Ziel hinter der Kamera: gespiegelte Projektion umdrehen
  const ang = Math.atan2(dx, dy);
  ui.cArrow.firstElementChild.style.transform = `rotate(${ang}rad)`;
  const cargo = S.phase === 'deliver' && S.fragile ? S.cargo : 0;
  if (cargo !== lastCargo) {
    lastCargo = cargo;
    ui.cCargo.innerHTML = cargo ? Array.from({ length: courier.FRAGILE_HP }, (_, i) => `<i class="${i < cargo ? '' : 'gone'}"></i>`).join('') : '';
  }
}

// Münzrausch-Start: kurze Einblendung
function showRushInfo() {
  setTimeout(() => {
    const el = $('startInfo');
    el.innerHTML = `<small>Cyber Week</small><b>Münzrausch: alle Münzen ×5</b>`;
    el.classList.add('show');
    clearTimeout(startInfoTimer);
    startInfoTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }, 2700);
}

// Zu Rundenbeginn kurz anzeigen, wo man startet (Stadtkarte: immer derselbe Ort)
let startInfoTimer = 0;
function showStartInfo(html = null) {
  const m = mapById(save.map), el = $('startInfo');
  el.innerHTML = html ?? (m.start ? `<small>Start · ${m.name}</small><b>${m.start}</b>` : `<small>Karte</small><b>${m.name}</b>`);
  el.classList.add('show');
  clearTimeout(startInfoTimer);
  startInfoTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function setPaused(p) {
  if (state !== 'play') return;
  loop.pause(p);
  ui.pause.hidden = !p;
}

// Runde freiwillig beenden: Pause aufheben, Runde regulär abschließen (Münzen/Score werden gutgeschrieben)
function endRun() {
  if (state !== 'play') return;
  setPaused(false);
  if (hub) { leaveBaseToMenu(); return; }                       // Basis: zurück ins Hauptmenü
  if (save.map === 'sandbox') { driveBackToBuild(); return; }   // Spielplatz: zurück zum Bauen statt Game-Over
  wreck('Runde beendet', 'trophy');
}

$('btnGo').addEventListener('click', () => {
  if (baseMenuOpen) { if (selectIfOwned()) closeBaseMenu(); return; }   // Basis: Auto wählen und zurück aufs Gelände
  startDriving();
});
$('btnAgain').addEventListener('click', startDriving);
$('btnMenu').addEventListener('click', toMenu);
// Gesammelte Jagd-Kisten nach der Runde öffnen (gratis, nacheinander)
$('btnOpenCrates').addEventListener('click', () => {
  if (runCrates <= 0) return;
  sfx.click();
  ui.wrecked.hidden = true;
  $('btnOpenCrates').hidden = true;
  crateQueueKind = 'paid-wood';
  crateQueue = runCrates - 1;
  runCrates = 0; updateCrateHud();
  openCrate('paid-wood');
});
$('btnPause').addEventListener('click', () => setPaused(true));
$('btnFly').addEventListener('click', e => { e.preventDefault(); toggleFly(); });
$('btnSummon').addEventListener('click', e => { e.preventDefault(); summonMonster(); });
$('btnJump').addEventListener('click', e => { e.preventDefault(); requestJump(); });
$('btnExit').addEventListener('click', e => {
  e.preventDefault();
  if (onFoot) enterCar(parked.nearest(player.x, player.z, 5.5));
  else exitCar();
});
$('btnResume').addEventListener('click', () => setPaused(false));

// Deine Basis: Stations-Knopf, Leiste und Menü-Knopf
$('btnStation').addEventListener('click', e => {
  e.preventDefault();
  if (!baseStation) return;
  sfx.unlock(); sfx.click();
  openBaseMenu(baseStation.screen);
});

// Spielplatz: Bau-Leiste, Zeigegesten (Bauen/Wählen/Verschieben der Karte)
const sbPieceIcon = k => {
  const kind = PIECES[k].kind;
  if (kind === 'ramp') return `<svg viewBox="0 0 28 20"><path d="M3 17 L25 17 L25 4 Z" fill="#f6c33a" stroke="#1d2433" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 15l0-3M14 14l0-5M19 12l0-6" stroke="#fff3c4" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  if (kind === 'launch') return `<svg viewBox="0 0 28 20"><ellipse cx="14" cy="16" rx="11" ry="3" fill="#24262b"/><ellipse cx="14" cy="16" rx="9" ry="2.2" fill="#ff3b30"/><path d="M14 14 L10 10 L12.5 10 L12.5 4 L15.5 4 L15.5 10 L18 10 Z" fill="#ffd21f" stroke="#1d2433" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  if (kind === 'boost') return `<svg viewBox="0 0 28 20"><rect x="7" y="4" width="14" height="13" rx="2" fill="#0f2230"/><path d="M9 14l5-4 5 4M9 10l5-4 5 4" stroke="#3df0ff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  if (kind === 'gate') return `<svg viewBox="0 0 28 20"><rect x="4" y="5" width="3" height="13" fill="#1f6f8b"/><rect x="21" y="5" width="3" height="13" fill="#1f6f8b"/><rect x="3" y="3" width="22" height="3" rx="1.5" fill="#29e0ff"/><path d="M11 16l3-3 3 3" stroke="#3df0ff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
  if (kind === 'bumper') return `<svg viewBox="0 0 28 20"><ellipse cx="14" cy="16" rx="9" ry="2.6" fill="#b32019"/><circle cx="14" cy="11" r="7" fill="#ff3b30" stroke="#1d2433" stroke-width="1.2"/><circle cx="14" cy="10" r="3.4" fill="#ffd21f"/><circle cx="12.6" cy="8.6" r="1.1" fill="#fff"/></svg>`;
  if (kind === 'water') return `<svg viewBox="0 0 28 20"><rect x="3" y="4" width="22" height="13" rx="2.5" fill="#155a85"/><rect x="4.5" y="5.5" width="19" height="10" rx="2" fill="#33b0e0"/><path d="M6 9q2-2 4 0t4 0 4 0 4 0M6 13q2-2 4 0t4 0 4 0 4 0" stroke="#cdeefc" stroke-width="1.3" fill="none"/></svg>`;
  return `<svg viewBox="0 0 28 20"><path d="M8 7 L14 4 L20 7 L20 15 L14 18 L8 15 Z" fill="${k === 'wall' ? '#ca6a32' : '#9aa3ad'}" stroke="#1d2433" stroke-width="1.3" stroke-linejoin="round"/><path d="M8 7 L14 10 L20 7 M14 10 L14 18" stroke="#1d2433" stroke-width="1" fill="none" opacity=".5"/></svg>`;
};
$('sbPieces').innerHTML = PIECE_ORDER.map(k => `<button data-piece="${k}" class="sb-piece sb-${PIECES[k].kind}"><span class="sb-ico">${sbPieceIcon(k)}</span><span>${PIECES[k].label}</span></button>`).join('');
const sbCanvas = view.renderer.domElement;
sbCanvas.addEventListener('pointerdown', sbPointerDown);
sbCanvas.addEventListener('pointermove', sbPointerMove);
sbCanvas.addEventListener('pointerup', sbPointerUp);
sbCanvas.addEventListener('pointercancel', e => { sbPtrs.delete(e.pointerId); if (sbPtrs.size < 2) sbPinch = null; sbGesture = null; sandbox.clearPreview(); });
for (const b of document.querySelectorAll('#sbPieces [data-piece]')) {
  b.addEventListener('click', () => { sandboxPiece = b.dataset.piece; sbPen = false; sandbox.clearPreview(); sbDeselect(); sfx.click(); sbRefresh(); });
}
// Stift-Modus: Straße zeichnen an/aus
$('sbPen').addEventListener('click', () => { sbPen = !sbPen; if (sbPen) sbDeselect(); else sandbox.clearPreview(); sfx.click(); sbRefresh(); });
// Achsenspiegelung: alles links/rechts gespiegelt bauen
$('sbMirror').addEventListener('click', () => { sbMirror = !sbMirror; sandbox.showAxis(sbMirror); sfx.click(); sbRefresh(); });
// Drehen/Löschen wirken auf das gewählte Teil, sonst auf das nächste gesetzte Teil
$('sbRotate').addEventListener('click', () => { if (sbSel) sandbox.rotatePiece(sbSel); else sandboxRot = (sandboxRot + 1) % 4; sfx.click(); });
$('sbErase').addEventListener('click', () => { if (sbSel) { sandbox.removePiece(sbSel); sbSel = null; sfx.thud(); sbRefresh(); } });
$('sbZoomIn').addEventListener('click', () => { sbZoom(-26); sfx.click(); });
$('sbZoomOut').addEventListener('click', () => { sbZoom(26); sfx.click(); });
$('sbClear').addEventListener('click', e => {
  const b = e.currentTarget;
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.classList.add('armed'); setTimeout(() => { b.dataset.armed = ''; b.classList.remove('armed'); }, 2500); return; }
  b.dataset.armed = ''; b.classList.remove('armed');
  sandbox.clearAll(); sbSel = null; sandbox.store(save); writeSave(save); sfx.thud(); sbRefresh();
});
$('sbDrive').addEventListener('click', () => { sfx.unlock(); sfx.click(); exitBuildToDrive(); });
$('btnBuild').addEventListener('click', () => { sfx.click(); driveBackToBuild(); });
$('btnEndRun').addEventListener('click', () => endRun());
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
window.addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return;                 // Tippen im Code-Feld
  if (e.code === 'KeyP' || e.code === 'Escape') setPaused(!loop.paused);
  if (e.code === 'KeyF') toggleFly();
  if (e.code === 'Enter' && state !== 'play' && menuView !== 'settings') startDriving();
  if (state === 'menu' && menuView === 'garage' && e.code === 'ArrowLeft') browse(-1);
  if (state === 'menu' && menuView === 'garage' && e.code === 'ArrowRight') browse(1);
});

// ---------- Test-Haken (für automatische Tests) ----------
window.__bj = {
  hourReward: () => maybeHourReward(),
  player, world, loop, cfg: CFG, police, wanted, heli, shells, view,
  get worldView() { return worldView; },
  start: startDriving, setInput: setInputOverride, newRun,
  get state() { return state; },
  get copsDestroyed() { return copsDestroyed; },
  get score() { return score; },
  get runCoins() { return runCoins; },
  save, coins, courier, grolltitan, bots,
  summon() { summonEnergy = 1; summonMonster(); },
  jump: () => requestJump(),
  get airborne() { return player.airborne; },
  botOut() { const b = bots.list.find(b => !b.out); if (b) botEliminated(b.v); },   // Test: einen Bot ausscheiden lassen
  teleport(x, z, yaw = 0) { Object.assign(player, { x, z, yaw, prevX: x, prevZ: z, prevYaw: yaw, vx: 0, vz: 0 }); cam.snap(player); },
  // Basis-Testhaken
  base,
  enterBase: () => enterBase(),
  leaveBase: () => leaveBaseToMenu(),
  get hub() { return hub; },
  get baseStation() { return baseStation?.id ?? null; },
  get baseStations() { return base.stations.map(s => ({ id: s.id, x: s.x, z: s.z, r: s.r })); },
  openStation(id) { const s = base.stations.find(s => s.id === id); if (s) openBaseMenu(s.screen); },
  get baseMenuOpen() { return baseMenuOpen; },
  // Spielplatz-Testhaken
  sandbox,
  sbTap: (cx, cz) => onBuildTap(cx, cz),
  sbCam,
  get sbSel() { return !!sbSel; },
  sbDrawRoad(pts) { sandbox.addRoad(pts); sandbox.store(save); writeSave(save); sbRefresh(); },   // Test: Straße bauen
  get sbRoads() { return sandbox.roadCount(); },
  get sbPen() { return sbPen; },
  get sbMirror() { return sbMirror; },
  set sbMirror(v) { sbMirror = !!v; sandbox.showAxis(sbMirror); sbRefresh(); },
  openCrate: (kind = 'wood', gift = null) => openCrate(kind, gift),   // Test: Kiste öffnen
  get wantedLevel() { return wanted.level + 1; },                     // Anzeige-Stufe
  get copTypes() { return police.list.filter(c => !c.v.dead).map(c => c.v.type.name); },
  get chaseCrates() { return chaseCrates.length; },
  get crateList() { return chaseCrates.map(c => ({ x: c.x, z: c.z })); },
  get runCrates() { return runCrates; },
  forceCrate() { spawnChaseCrate(); },                               // Test: Kiste sofort setzen
  get onFoot() { return onFoot; },                                   // zu Fuss?
  get parkedCars() { return parked.list.map(e => ({ x: e.x, z: e.z, name: e.type.name, own: e.own })); },
  exitCar: () => exitCar(),                                          // Test: aussteigen
  enterNearest() { enterCar(parked.nearest(player.x, player.z, 6)); },
  spawnParked() { parked.spawnAt(pickStreetType(), player.x + 4, player.z, 0, undefined, false); },
};
