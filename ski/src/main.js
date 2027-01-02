// WHITEOUT (Up!Studios) – SAHARA SURF: Sandboarding von der Riesendüne ins Wüstental.
import * as THREE from 'three';
import { createWorld, createFarTerrain } from './world.js';
import { createScenery } from './scenery-sahara.js';
import { LANDING } from './landing.js';
import { DETAIL } from './world.js';
import { THEME } from './theme.js';
import { zoneAt } from './terrain-sahara.js';
import { createSky } from './sky.js';
import { createSkyEnv, createPost, blurFor, createDust, createHeadlight } from './gfx.js';
import { sunDir, terrainFx } from './world.js';
import { createPlayer } from './player.js';
import { createViewModel } from './viewmodel.js';
import { createRider } from './rider.js';
import { createMotoRider } from './moto-rider.js';
import { riderSkin, setRiderSkin } from './silbon.js';
import { createSpray, createSpeedLines, createDrift } from './fx.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createTutorial } from './tutorial.js';
import { createTrails } from './trails.js';
import { createRaceMode } from './race-mode.js';
import { createShop } from './shop.js';
import { createFreestyleMode } from './freestyle-mode.js';
import { grabPoints } from './freestyle.js';
import { SAVE } from './landing.js';
import { PARK, groundH as parkGH } from './terrain-sahara.js';
import { createParkCam } from './fs-camera.js';
import { loadStore, current as currentDesign } from './board-design.js';
import { heightAt, pisteInfo, pathById, END, pose } from './terrain.js';
import { loadBones, saveBones, touch as boneTouch, collect as boneCollect, counts as boneCounts, rewards as boneRewards, TOTAL as BONE_TOTAL } from './bones.js';
import { createBonesView } from './bones-view.js';
import { createLife } from './life.js';
import { createHuntMode } from './hunt-mode.js';
import { createStormMode } from './storm-mode.js';
import { STORM } from './storm.js';

const $ = (id) => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.6 : 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;   // mit Weichzeichner-Radius (siehe Grafikstufen): weiche Schattenkanten
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = THEME.light.exposure; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false;
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(74, 1, 0.08, 9000);
const sky = createSky(scene); sky.setShadowSize(touch ? 1024 : 2048);
const env = createSkyEnv(renderer, scene, sky), post = createPost(renderer), dust = createDust(scene), lamp = createHeadlight(scene);
const lampP = new THREE.Vector3(), lampD = new THREE.Vector3();
const scenery = createScenery(scene), world = createWorld(scene, scenery.colliders); createFarTerrain(scene);
const vm = createViewModel(), spray = createSpray(scene), drift = createDrift(scene, heightAt, THEME.driftN, { color: THEME.drift, wind: 2.2, alpha: 1.5, lift: 0.6 }), lines = createSpeedLines($('fx2d'));
const input = createInput($('touch')), audio = createAudio();
// Fahrer für die Verfolgerkamera: Sandboard oder Motorrad (je eins, das andere bleibt unsichtbar)
const riders = { board: createRider(scene, { skin: riderSkin() }), moto: createMotoRider(scene, { skin: riderSkin() }) }; let rider = riders.board;
for (const r of Object.values(riders)) r.visible = false;
// Board-Werkstatt: gewähltes Design für Verfolgerkamera und Ego-Sicht (rein optisch); die Lackfarbe des Motorrads folgt der Jacke
const applyDesign = (d) => { for (const r of Object.values(riders)) r.applyDesign(d); vm.applyDesign(d); };
applyDesign(currentDesign(loadStore()));
// Knochen sammeln (nur Board, nur normale Abfahrt) und Leben auf der Strecke
const bones = loadBones(), bview = createBonesView(scene); bview.setState(bones);
const life = createLife(scene, scenery.colliders);
// Knochen und Tiere auf Ebene 1: die Hauptkamera sieht sie, die Spiegelung im Oasensee nicht (spart dort Zeichenaufrufe)
life.root.traverse((o) => o.layers.set(1)); camera.layers.enable(1);
let noteI = 0, noteT = 0, chipT = null, jumpW = false;
const TRAIL_GHOST = 0x7fd8ff;
function boardBones() { return gear === 'board' && !RM.active && !FM.active && !HM?.active && !SM?.active; }
function boneChip(text) { const el = $('boneChip'); if (!el) return; el.innerHTML = text; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(chipT); chipT = setTimeout(() => el.classList.remove('show'), 2600); }
function trailColor() { trails.mesh?.material.uniforms.uC.value.set(gear === 'board' && boneRewards(bones).spur && bones.spur ? TRAIL_GHOST : THEME.trail); }
function onBone(b) {
  const nr = boneCollect(bones, b); saveBones(bones); bview.pop(b); const c = boneCounts(bones), sk = b.kind === 'skull';
  if (sk) audio.run(); else { if (time - noteT > 8) noteI = 0; audio.note(noteI++); noteT = time; }
  const pts = sk ? 1000 : 100; score += pts; vib(sk ? [10, 30, 10, 30, 20] : 12);
  spray.emit(b.x, b.y - 0.3, b.z, P.vx * 0.2, 2.5, P.vz * 0.2, 3, sk ? 40 : 18, 1.1);
  boneChip(sk ? `<b>Goldener Schädel</b> ${c.skull}/${BONE_TOTAL.skull}<i>+${pts.toLocaleString('de-DE')}</i>` : `<b>Knochen</b> ${c.bone}/${BONE_TOTAL.bone}<i>+${pts}</i>`);
  nr.forEach((R, i) => setTimeout(() => { if (state !== 'run') return; popup(R.title, `Freigeschaltet · ${R.detail}`, 'zone', { text: 'Belohnung', cls: 'perfekt' }); audio.trick(3); vib([15, 40, 15]); trailColor(); }, 900 + i * 1800));
}
function bonesList() {
  const el = $('bonesList'); if (!el) return; const c = boneCounts(bones), R = boneRewards(bones);
  el.innerHTML = `<div class="bl-head"><span>Knochen</span><b>${c.bone}/${BONE_TOTAL.bone}</b><span>Schädel</span><b>${c.skull}/${BONE_TOTAL.skull}</b></div>`
    + Object.values(c.zones).map((z) => `<div class="bl-row"><span>${z.name}</span><b>${z.bone}/${z.boneN}</b><em class="${z.skull ? 'on' : ''}">${z.skull ? 'Schädel' : 'Schädel fehlt'}</em></div>`).join('')
    + `<div class="bl-rew">${[['muster', '10: Knochen-Muster'], ['spur', '20: Geister-Spur'], ['silbon', 'Alle: Silbón-Board']].map(([k, t]) => `<span class="${R[k] ? 'on' : ''}">${t}</span>`).join('')}</div>`;
  const sr = $('spurRow'); if (sr) { sr.hidden = !R.spur; sr.querySelectorAll('[data-spur]').forEach((b) => b.classList.toggle('on', +b.dataset.spur === (bones.spur ? 1 : 0))); }
}
document.querySelectorAll('[data-spur]').forEach((b) => b.addEventListener('click', () => { bones.spur = b.dataset.spur === '1'; saveBones(bones); bonesList(); trailColor(); }));
const trails = createTrails(scene); trails.mesh?.material.uniforms.uC.value.set(THEME.trail); spray.mat.uniforms.uColor.value.set(THEME.spray);
const vib = (p) => { try { navigator.vibrate?.(p); } catch { /* nicht unterstützt */ } };
const tut = createTutorial($('tut'), () => { audio.trick(1); vib(20); });
// Rennen gegen Bots (Modus im Menü wählbar)
let FM = null, HM = null, SM = null;
const RM = createRaceMode({ scene, world, $, popup: (...a) => popup(...a), onMode: (m) => { if (!FM) return; FM.on = m === 2; $('fsRow').hidden = m !== 2; $('best').hidden = m >= 2; if (HM) { HM.on = m === 3; $('huntRow').hidden = m !== 3; if (m === 3) requestAnimationFrame(() => HM.pictures(renderer)); $('gearRow').hidden = m >= 3; $('camRow').hidden = m >= 3; $('skinRow').hidden = m >= 3; } if (SM) { SM.on = m === 4; $('stormRow').hidden = m !== 4; } } });
// Desert Freestyle: ein Lauf über die Parkstrecke, nur Punkte zählen (Modus im Menü wählbar)
FM = createFreestyleMode({ $, popup: (...a) => popup(...a), vib: (p) => vib(p), sound: { trick: (k) => audio.trick(k) }, onAgain: () => start(), onMenu: () => $('btnMenu').click() });
// Geisterjagd: liegend mit dem Gewehr, El Silbón fährt (Modus im Menü wählbar)
HM = createHuntMode({ scene, camera, world, audio, spray, $, popup: (...a) => popup(...a), vib: (p) => vib(p), touch, onPause: () => { if (state === 'run') pauseOpen(); } });
SM = createStormMode({ scene, camera, world, audio, spray, $, popup: (...a) => popup(...a), vib: (p) => vib(p), touch, onPause: () => { if (state === 'run') pauseOpen(); } });
HM.menu(); SM.menu(); document.body.classList.toggle('touch', touch);
RM.menu();
let recent = [];

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); post.resize(); camera.aspect = w / h; camera.updateProjectionMatrix(); const k = renderer.getPixelRatio() * h / 900; spray.mat.uniforms.uScale.value = k; drift.mat.uniforms.uScale.value = k * 0.5; }
addEventListener('resize', resize); resize();

// ---------- Spielstand
const BEST = 'gipfelrausch-best';
let best = 0; try { best = +localStorage.getItem(BEST) || 0; } catch { /* egal */ }
// Fahrzeug: Sandboard oder Motorrad (im Menü wählbar, gemerkt im Browser)
const GEARS = ['board', 'moto']; let gear = 'board'; try { const g = localStorage.getItem('whiteout-gear'); if (GEARS.includes(g)) gear = g; } catch { /* egal */ }
let camMode = 'tp'; try { camMode = localStorage.getItem('gipfelrausch-cam') || 'tp'; } catch { /* egal */ }
/** Verfolgerkamera oder Ich-Perspektive */
const thirdP = () => camMode === 'tp';
let P = null, state = 'menu', score = 0, lives = 3, combo = 1, comboT = 0, flash = 0, bestTrick = '', bestPts = 0, time = 0, shake = 0, runT = 0, lastPath = null, finished = false, runs = 0;
const PI = { d: 0, du: 0, w: 0, p: null };
const DIFF = THEME.diff;
let lastZone = null;
const DBG = { freeze: false };
let stuckT = 0, silbT = 2.5;
const cam = { pitch: 0, roll: 0, eye: 1.6, fov: 74, yawOff: 0 };

function newRun() {
  HM.stop(); SM.stop();
  if (HM.on) { startHunt(); return; }
  if (SM.on) { startStorm(); return; }
  silbT = 2.5; for (const r of Object.values(riders)) r.setSkin?.(riderSkin());
  P = createPlayer(gear); vm.setGear(gear); for (const r of Object.values(riders)) r.visible = false; rider = riders[gear]; rider.reset(); trails.tread = gear === 'moto'; RM.setGear?.(gear);
  $('motoPad').hidden = gear !== 'moto' || !touch; audio.engine(false); tp.init = false; parkCam.reset(); trails.clear(); input.mode = gear; recent = [];
  score = 0; lives = 3; combo = 1; comboT = 0; bestTrick = ''; bestPts = 0; runT = 0; lastPath = null; finished = false; runs = 0;
  RM.stop(); FM.stop(); if (FM.on) FM.begin(P); else if (RM.enabled) RM.begin(P);
  world.prime(P.x, P.z);
  state = 'run'; $('menu').hidden = true; $('over').hidden = true; $('hud').hidden = false; input.reset(); updLives();
  if (RM.active || FM.active) $('lives').hidden = true;   // im Rennen und im Freestyle keine Leben (Stürze kosten nur Zeit)
  if (!FM.active) popup('Los!', '', 'big');
  bview.visible = boardBones(); bview.setState(bones); trailColor(); jumpW = false; life.reset();
}
/** Geisterjagd starten: P ist hier die Fahrphysik von El Silbón (vom Computer gefahren), die Kamera liegt am Liegeplatz */
function startHunt() {
  tut.stop(); RM.stop(); FM.stop(); audio.engine(false);
  P = createPlayer('board'); for (const r of Object.values(riders)) r.visible = false; rider = riders.board; rider.reset(); trails.clear(); trails.tread = false; input.reset();
  rider.setSkin('silbon');   // gejagt wird immer El Silbón, egal welcher Fahrer gewählt ist
  bview.visible = false; life.reset(); $('motoPad').hidden = true;
  HM.begin(P); world.prime(P.x, P.z);
  state = 'run'; $('menu').hidden = true; $('over').hidden = true; $('hud').hidden = true;
}
/** Geistersturm starten: P bleibt still am Standplatz (für Himmel und Leben ringsum), die Silbóns fährt der Modus selbst */
function startStorm() {
  tut.stop(); RM.stop(); FM.stop(); audio.engine(false);
  P = createPlayer('board'); for (const r of Object.values(riders)) r.visible = false; rider = riders.board; rider.reset(); trails.clear(); trails.tread = false; input.reset();
  bview.visible = false; life.reset(); $('motoPad').hidden = true;
  SM.begin(); const sp = SM.dbg.sp; P.x = sp.x; P.z = sp.z; P.y = sp.y; P.vx = 0; P.vz = 0; P.speed = 0; world.prime(sp.x, sp.z);
  state = 'run'; $('menu').hidden = true; $('over').hidden = true; $('hud').hidden = true;
}
function stormFinish() {
  const R = SM.finish(); state = 'over'; $('over').hidden = false; audio.trick(3); vib([15, 50, 15]);
  $('over').querySelector('.tag').textContent = `Geistersturm · Zielhilfe ${R.aim}`;
  $('ovScore').textContent = R.score.toLocaleString('de-DE');
  $('ovInfo').innerHTML = `<div><span>Rang</span><b>${R.rank}</b></div><div><span>Erledigt</span><b>${R.kills}</b></div><div><span>Entkommen</span><b>${R.escaped}</b></div>`
    + `<div><span>Trefferquote</span><b>${Math.round(R.acc * 100)} %</b></div><div><span>Beste Combo</span><b>${R.combo}</b></div><div><span>Bestwert</span><b>${R.nb ? 'NEU!' : R.old.toLocaleString('de-DE')}</b></div>`;
  $('btnAgain').textContent = 'Nochmal';
}
function huntFinish() {
  const R = HM.finish(); state = 'over'; $('over').hidden = false; audio.trick(3); vib([15, 50, 15]);
  $('over').querySelector('.tag').textContent = `Geisterjagd · ${R.spot} · ${R.weapon}`;
  $('ovScore').textContent = R.score.toLocaleString('de-DE');
  $('ovInfo').innerHTML = `<div><span>Rang</span><b>${R.rank}</b></div><div><span>Treffer</span><b>${R.hits} von 3</b></div><div><span>Schüsse</span><b>${R.shots}</b></div>`
    + `<div><span>Weitester Treffer</span><b>${R.far ? `${Math.round(R.far).toLocaleString('de-DE')} m` : '–'}</b></div><div><span>Bestwert</span><b>${R.nb ? 'NEU!' : R.old.toLocaleString('de-DE')}</b></div>`;
  $('btnAgain').textContent = 'Nochmal jagen';
}
/** Zurück zur großen Düne: sofort, ohne Ladebild. Punkte und Rekorde bleiben, die Abfahrt beginnt neu. */
function toSummit(msg = 'Neue Abfahrt') {
  if (!P || state === 'over') return;
  if (FM.active) { if (state === 'run') { FM.toStart(P); trails.clear(); parkCam.reset(); rider.reset(); } return; }
  P.toSummit(); rider.reset(); tp.init = false; trails.clear(); cam.pitch = 0; cam.roll = 0; cam.yawOff = 0; cam.eye = P.gear.eye; shake = 0; flash = 0;
  lives = 3; combo = 1; comboT = 0; runT = 0; lastPath = null; finished = false; acc = 0; recent = [];
  world.prime(P.x, P.z); input.reset(); updLives();
  if (state === 'pause') { state = 'run'; $('pause').hidden = true; }
  popup(THEME.top, msg, 'zone'); lastZone = null;
}
function updLives() { $('lives').innerHTML = [0, 1, 2].map((i) => `<i class="${i < lives ? 'on' : ''}"></i>`).join(''); }
function addScore(p, label, sub = '', step = 0.5, tag = null) { const v = Math.round(p * combo); score += v; comboT = 3.2; combo = Math.max(1, Math.min(5, combo + step)); popup(label, `+${v.toLocaleString('de-DE')}${combo > 1.4 ? `  ×${combo.toFixed(1).replace('.', ',')}` : ''}${sub ? `  ${sub}` : ''}`, '', tag); }
let popT = null;
/** tag = { text, cls } : kleines Etikett über der großen Zeile (Landebewertung) */
function popup(t, s, cls = '', tag = null) {
  const el = $('pop'); el.className = `pop ${cls}`; el.innerHTML = `${tag ? `<em class="pt ${tag.cls}">${tag.text}</em>` : ''}<b>${t}</b>${s ? `<span>${s}</span>` : ''}`;
  void el.offsetWidth; el.classList.add('show'); clearTimeout(popT); popT = setTimeout(() => el.classList.remove('show'), 1400);
}
// Retten in letzter Sekunde: großer Tipp-Hinweis mitten im Bild (kein Fenster, verschwindet von selbst)
function savePrompt(on) { const el = $('savePrompt'); if (el) el.classList.toggle('show', !!on); }
function trickName(e) {
  const parts = [];
  if (e.pose) parts.push(e.pose);
  if (e.grab && e.grabT >= 0.25) parts.push(e.grab);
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
// ---------- Freestyle: Zeit abgelaufen -> Auswertung
function fsFinish() { state = 'over'; $('hud').hidden = true; audio.trick(3); vib([15, 50, 15]); FM.finish(); }
// ---------- Ereignisse aus der Physik
function handleEvents(dt) {
  const evs = P.events.splice(0); tut.update(dt, P, input, evs);
  for (let i = 0; i < evs.length; i++) {
    const e = evs[i];
    if (e.t === 'jump') audio.jump();
    else if (e.t === 'save') { savePrompt(true); audio.miss(); vib(25); shake = 0.5; }
    else if (e.t === 'railOn') audio.miss();
    else if (e.t === 'rail' && FM.active) FM.event(e, P, evs[i + 1]);
    else if (e.t === 'respawn' && FM.active) FM.event(e, P);
    else if (e.t === 'rail') { if (e.time > 0.3) addScore(150 + e.time * 420, e.kind === 'box' ? 'Boxslide' : 'Railslide', `${e.time.toFixed(1).replace('.', ',')} s`); }
    else if (e.t === 'switch') rider.onLand({ sw: true });
    else if (e.t === 'wheelie') { if (FM.active) FM.event(e, P); else if (!RM.active) addScore(120 + e.time * 260, 'Wheelie', `${e.time.toFixed(1).replace('.', ',')} s`, 0.25); }
    else if (e.t === 'miss') { audio.miss(); addScore(150, 'Knapp!'); }
    else if (e.t === 'land') {
      if (e.saved) { savePrompt(false); vib([10, 30, 10]); }
      audio.land(e.hard); shake = Math.min(1, e.hard * 0.06); rider.onLand(e); tp.bump = Math.min(0.35, e.hard * 0.02);
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      spray.emit(P.x + fx * 1.2, P.y + 0.1, P.z + fz * 1.2, P.vx * 0.5, 2.5, P.vz * 0.5, 5, Math.min(60, 14 + e.hard * 3), 1.4);
      if (FM.active) FM.event(e, P);
      else if (e.grade && e.grade !== 'klein' && e.air > 0.45) {
        const name = trickName(e), key = name || 'air', rep = recent.filter((k) => k === key).length;
        recent.push(key); if (recent.length > 6) recent.shift();
        const GM = { perfekt: 1.5, sauber: 1, unsicher: 0.4 }, LG = e.saved ? LANDING.gerettet : e.heavy ? LANDING.hart : LANDING[e.grade];
        const vary = rep ? 0.6 ** rep : 1.2, base = e.air * 220 + e.spins * 2.4 + e.flips * 1200 + (e.pose ? 300 + e.poseT * 500 : 0) + grabPoints(e.grab, e.grabT);
        const step = e.grade === 'unsicher' ? -0.5 : (rep ? 0.25 : 0.6) * (e.grade === 'perfekt' ? 1.3 : 1);
        addScore(base * GM[e.grade] * vary, name || (e.air > 1.2 ? 'Big Air' : 'Air'), `${e.air.toFixed(1).replace('.', ',')} s${e.sw ? ' · Switch' : ''}${rep ? ' · schon gezeigt' : ''}`, step, { text: LG.title, cls: LG.cls });
        if (name && (base > bestPts)) { bestTrick = name; bestPts = base; }
        if (name) audio.trick((e.spins / 180) + e.flips * 2);
        if (life.onTrick(P, e.grade)) audio.cheer(0.14);
        vib(e.grade === 'perfekt' ? [12, 40, 12] : e.grade === 'unsicher' ? 40 : 15);
      }
    } else if (e.t === 'crash') {
      savePrompt(false);
      if (FM.active) FM.event(e, P);
      life.onCrash(P);
      const sev = e.sev ?? 0.6; audio.crash(); vib(sev > 0.6 ? [60, 40, 90] : 50 + sev * 40); flash = 0.5 + sev * 0.5; shake = 0.55 + sev * 0.45; combo = 1;
      // Board: leichter Sturz (langsam, kaum Aufprall) kostet kein Leben
      const light = e.sev != null && e.sev < 0.22;
      if (!RM.active && !FM.active && !light) { lives--; updLives(); }
      popup(e.why, `${e.detail ? `${e.detail} · ` : ''}${FM.active ? 'Keine Punkte für den Trick' : RM.active ? 'Aufstehen und weiter' : light ? 'Nur gestolpert, kein Leben weg' : lives > 0 ? `noch ${lives} Leben` : 'Ende der Abfahrt'}`, 'bad', { text: light ? 'Gestolpert' : e.heavy ? 'Schwerer Sturz' : e.cause === 'kollision' || e.cause === 'wasser' ? 'Sturz' : 'Landung misslungen', cls: 'bad' });
      spray.emit(P.x, P.y + 0.5, P.z, P.vx * 0.3, 3, P.vz * 0.3, 7, Math.round(50 + sev * 90), 1.8, 1.3);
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
  const fov = 74 + Math.min(26, Math.max(0, sp - 8) * 0.62) + P.tuck * 3 + RM.boost * 8;
  cam.fov += (fov - cam.fov) * Math.min(1, dt * 3); camera.fov = cam.fov; camera.updateProjectionMatrix();
  shake = Math.max(0, shake - dt * 2.2);
}

// ---------- Verfolgerkamera (Snowboard): leicht hinten-seitlich, richtet sich nach der Fahrtrichtung, nicht nach dem Board
const tp = { init: false, pos: new THREE.Vector3(), look: new THREE.Vector3(), yaw: 0, airK: 0, bump: 0, fov: 62 };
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
  const want = tmpV.set(P.x - fx * dist + rx * side, P.y + hgt, P.z - fz * dist + rz * side);
  // Sichtlinie zum Fahrer frei halten: liegt Sand dazwischen, Kamera anheben und näher ran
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
  const fov = 60 + Math.min(12, sp * 0.3) + a * 5 + RM.boost * 7;
  tp.fov += (fov - tp.fov) * dampK(2.5, dt); camera.fov = tp.fov; camera.updateProjectionMatrix();
  camera.userData.pitch = 0; camera.userData.roll = 0;
}

// ---------- Red Dunes: Kamera folgt der Strecke
const parkCam = createParkCam(PARK, parkGH);
function updateCameraPark(dt) {
  const C = parkCam.update(dt, P, camera.aspect);
  tp.bump = Math.max(0, tp.bump - dt * 1.5);
  camera.position.set(C.pos.x, C.pos.y - tp.bump * 0.5 * Math.sin(Math.min(1, tp.bump * 3) * Math.PI), C.pos.z);
  camera.lookAt(C.look.x, C.look.y, C.look.z);
  camera.fov = C.fov; camera.updateProjectionMatrix();
  camera.userData.pitch = 0; camera.userData.roll = 0;
  tp.init = false;
}
const camTP = (dt) => (FM.active ? updateCameraPark(dt) : updateCameraTP(dt));

// ---------- Spielschleife
let last = performance.now(), acc = 0, fpsT = 0, fpsN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (state !== 'run') audio.engine(false);
  let dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  if (state === 'shop') { shop.render(dt); return; }
  if (state === 'menu' || !P) { menuView(dt); return; }
  if (state === 'run' && DBG.freeze) { world.update(P.x, P.z, 99, P.vx, P.vz); if (DBG.cam) { camera.position.set(...DBG.cam.pos); camera.lookAt(...DBG.cam.look); camera.fov = DBG.cam.fov ?? 60; camera.updateProjectionMatrix(); if (DBG.cam.world) world.update(DBG.cam.pos[0], DBG.cam.pos[2], 99, DBG.cam.look[0] - DBG.cam.pos[0], DBG.cam.look[2] - DBG.cam.pos[2]); } else if (thirdP()) { for (let i = 0; i < 8; i++) { rider.update(dt, P); camTP(dt); } } else updateCamera(dt); render(dt); return; }
  if (state === 'run' && SM.active) {
    if (SM.frame(dt) === 'over') { stormFinish(); return; }
    life.step(dt, time, P, { camera, audio, spray, onBoost: () => {}, onCheer: () => {} });
    audio.update(1.5, 0, false, false, 0, 0, 0);
    render(dt);
    fpsN++; if ((fpsT += dt) > 1) { $('fps').textContent = `${fpsN} fps`; fpsN = 0; fpsT = 0; }
    return;
  }
  if (state === 'run' && HM.active) {
    if (HM.frame(dt) === 'over') { huntFinish(); return; }
    life.step(dt, time, P, { camera, audio, spray, onBoost: () => {}, onCheer: () => {} });
    { const hv = Math.hypot(P.vx, P.vz) || 1; trails.add(P.x, P.y, P.z, -P.vz / hv, P.vx / hv, 0.3, P.ground && P.crash <= 0 && P.speed > 2 && !HM.hidden); }
    audio.update(1.5, 0, false, false, 0, 0, 0);
    render(dt);
    fpsN++; if ((fpsT += dt) > 1) { $('fps').textContent = `${fpsN} fps`; fpsN = 0; fpsT = 0; }
    return;
  }
  if (state === 'run') {
    input.update(!P.ground && !P.rail, dt);
    // Red Dunes: fährt der Fahrer auf die Kamera zu, bleibt links trotzdem links auf dem Bildschirm
    if (FM.active && thirdP() && parkCam.state.reversed) input.steer = -input.steer;
    acc += dt * (P.save ? SAVE.slow : 1); const H = 1 / 120; let n = 0;
    while (acc >= H && n < 8) { if (!RM.frozen() && !FM.frozen()) { P.step(H, input, world); if (FM.active) { PARK.drag(P, H); FM.bound(P, H); } if (RM.padStep(P, H)) { audio.jump(); spray.emit(P.x, P.y + 0.2, P.z, P.vx * 0.3, 2, P.vz * 0.3, 4, 26, 1.2); vib(10); } } RM.stepBots(H); acc -= H; n++; }
    // wer abseits der Linien in einer Düne stehen bleibt, wird nach kurzer Zeit auf die nächste Linie gesetzt
    if (!FM.active && P.crash <= 0 && P.ground && P.speed < 1.2 && pisteInfo(P.x, -P.z, PI).d > 6) { stuckT += dt; if (stuckT > 2.5) { stuckT = 0; P.respawn(); popup('Zurück auf die Linie', 'In der Düne stecken geblieben', 'zone'); } } else stuckT = 0;
    handleEvents(dt);
    // Knochen einsammeln; mit allen Knochen pfeift El Silbón bei großen Sprüngen
    if (bview.visible && P.crash <= 0) { const b = boneTouch(bones, P.x, P.y, P.z); if (b) onBone(b); }
    if (gear === 'board') { if (P.ground) jumpW = false; else if (!jumpW && P.air > 0.9 && P.crash <= 0 && boneRewards(bones).silbon) { jumpW = true; audio.jumpWhistle(); } }
    life.step(dt, time, P, { camera, audio, spray, onBoost: (k) => { popup('Staubwirbel!', 'Schub nach vorn', 'zone'); audio.miss(); vib(15); }, onCheer: () => {} });
    if (RM.active && RM.update(dt, P) === 'finish') { raceFinish(); return; }
    if (FM.active && FM.update(dt, P) === 'over') { fsFinish(); return; }
    // Punkte fürs Fahren, Kombo läuft ab
    if (!FM.active) score += P.ground && P.crash <= 0 ? P.speed * dt * 1.2 : 0;
    if ((comboT -= dt) <= 0) combo = 1;
    // Pisten-Namen, Zeit und Ziel
    runT += dt;
    pisteInfo(P.x, -P.z, PI);
    const Z = zoneAt(-P.z);
    if (Z && Z !== lastZone && !FM.active) { const first = !lastZone; lastZone = Z; if (!first) { popup(Z.name, PI.p ? `${PI.p.name} · ${DIFF[PI.p.diff]}` : '', 'zone'); lastPath = PI.p?.id; } }
    if (PI.p && PI.d < -2 && PI.p.id !== lastPath && !FM.active) { lastPath = PI.p.id; popup(PI.p.name, DIFF[PI.p.diff], 'zone'); }
    if (!finished && !RM.active && !FM.active && -P.z > END - 40 && P.crash <= 0) {
      finished = true; runs++; const bonus = 1500 + Math.max(0, Math.round((330 - runT) * 12));
      addScore(bonus, 'Ziel!', `Zeit ${fmtT(runT)}`);
      setTimeout(() => { if (state === 'run' && finished) toSummit(THEME.finishMsg); }, 3200);
    }
    // Effekte: Sand spritzt beim Carven, Bremsen und im weichen Sand
    if (P.ground && P.crash <= 0 && P.speed > 4) {
      const slip = P.side + P.brake * 6 + Math.abs(P.steerS) * P.speed * 0.15;
      if (thirdP()) {
        // Sand an der belasteten Boardkante (hinten stärker), seitlich und nach hinten weggeschleudert
        const k = (slip > 1.2 ? Math.min(6, Math.floor(slip * 0.6)) : (P.speed > 14 && Math.random() < 0.5 ? 1 : 0)) + (P.powder > 0.3 && P.speed > 6 ? 2 : 0);
        if (slip > 1.2 && Math.random() < 0.3 + Math.min(0.5, slip * 0.06)) spray.emit(P.x, P.y + 0.3, P.z, P.vx * 0.15, 0.6 + slip * 0.05, P.vz * 0.15, 1.8, slip > 5 ? 2 : 1, 2.4, 2.2);   // Sandwolke hinter dem Board, beim harten Carven dichter
        if (k) {
          const sg = Math.sign(rider.edge || 0.001), o0 = rider.boardPoint(0, 0, tv0), o1 = rider.boardPoint(1, 0, tv1).sub(o0).normalize();
          for (const [z, n] of [[0.55, k], [-0.45, Math.ceil(k / 2)]]) {
            const p = rider.boardPoint(sg * 0.16, z, tmpV);
            spray.emit(p.x, p.y, p.z, P.vx * 0.35 - o1.x * sg * slip * 0.5, 1 + slip * 0.18, P.vz * 0.35 - o1.z * sg * slip * 0.5, 1.2, n, 0.42, 0.9);
          }
        }
      } else if (slip > 1.5) {
        const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), sd = -Math.sign(P.steerS || 1);
        spray.emit(P.x + fx * 1.5 - fz * sd * 0.6, P.y + 0.05, P.z + fz * 1.5 + fx * sd * 0.6, P.vx * 0.55 - fz * sd * slip * 0.4, 1.2 + slip * 0.15, P.vz * 0.55 + fx * sd * slip * 0.4, 1.5, Math.min(5, Math.floor(slip * 0.5)), 1);
      }
    }
    // Spur im Sand, ausgerichtet quer zur Fahrtrichtung
    trails.strength = FM.active ? 0.4 : 1;
    { const hv = Math.hypot(P.vx, P.vz) || 1, rx = -P.vz / hv, rz = P.vx / hv; trails.add(P.x, P.y, P.z, rx, rz, 0.3, P.ground && !P.rail && P.crash <= 0 && P.speed > 2); }
    audio.update(P.speed, P.side + P.brake * 4, !P.ground, P.crash > 0, P.ice ?? 0, P.powder ?? 0, 0);
    // El Silbón pfeift ab und zu seine Tonleiter, mal laut, mal leise, mal links, mal rechts
    // (der Sage nach: laut gehört ist er weit weg, leise gehört ist er ganz nah)
    if (riderSkin() === 'silbon' && (silbT -= dt) <= 0) { silbT = 35 + Math.random() * 40; const near = Math.random() < 0.45; audio.whistle(near ? { near, vol: 0.05 + Math.random() * 0.03, pan: Math.random() * 0.6 - 0.3 } : { vol: 0.16 + Math.random() * 0.08, pan: Math.random() * 1.6 - 0.8 }); }
    if (P.gear.motor) {
      audio.engine(state === 'run' && P.crash <= 0, P.speed, P.gas, !P.ground);
      // Sandfontäne hinter dem Hinterrad beim Gasgeben
      if (thirdP() && P.ground && P.crash <= 0 && P.gas > 0.5 && Math.random() < 0.6) { const q = rider.roostPoint(tmpV); spray.emit(q.x, q.y, q.z, P.vx * 0.2 + Math.sin(P.yaw) * 3, 1.6, P.vz * 0.2 + Math.cos(P.yaw) * 3, 1.6, 2 + Math.floor(P.gas * 2), 0.5, 1); }
    }
    world.update(P.x, P.z, 1, P.vx, P.vz);
    thirdP() ? camTP(dt) : updateCamera(dt);
    // HUD
    $('speed').innerHTML = `${Math.round(P.speed * 3.6)}<small>km/h</small>`;
    if (!FM.active) $('score').textContent = Math.round(score).toLocaleString('de-DE');
    $('dist').textContent = `${Math.max(0, Math.round(-P.z)).toLocaleString('de-DE')} m · ${fmtT(runT)}`;
    if (!FM.active) $('combo').textContent = combo > 1.4 ? `×${combo.toFixed(1).replace('.', ',')}` : '';
    $('air').classList.toggle('show', !P.ground && P.air > 0.25 && P.crash <= 0);
    $('air').textContent = !P.ground ? `${P.air.toFixed(1).replace('.', ',')} s${Math.abs(P.spin) > 2.6 ? ` · ${Math.round(Math.abs(P.spin) / Math.PI) * 180}` : ''}` : '';
  }
  input.dots($('dots'));
  render(dt);
  fpsN++; if ((fpsT += dt) > 1) { $('fps').textContent = `${fpsN} fps`; fpsN = 0; fpsT = 0; }
}
const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// Grafik-Extras je Bild: Himmelslicht, Sonne für Gelände/Spuren/See, Sand in der Luft, Scheinwerfer
const SUN = { dir: sunDir, color: new THREE.Color(), k: 1 };
function fxFrame(dt, T) {
  env.update(dt);
  const sk = Math.min(1, sky.cur.sunK ?? 1), night = sky.cur.k;
  terrainFx.uSunK.value = sk; SUN.color.copy(sky.sun.color); SUN.k = 0.15 + 0.85 * sk;
  trails.sun(sunDir, 0.35 + 0.65 * sk);
  dust.update(dt, camera.position, sunDir, (settings.gfx ? 1 : 0.5) * (0.35 + 0.65 * sk));
  if (HM.active || SM.active) lamp.update(dt, lampP.copy(camera.position), camera.getWorldDirection(lampD), 0, false);
  else if (P && state !== 'menu' && gear === 'moto' && T) { riders.moto.lampPose(lampP, lampD); lamp.update(dt, lampP, lampD, night, true); }
  else if (P && state !== 'menu') { camera.getWorldDirection(lampD); lampD.y -= 0.18; lampD.normalize(); lampP.set(P.x, P.y + 1.75, P.z); lamp.update(dt, lampP, lampD, Math.max(0, (night - 0.6) / 0.4) * 0.7, false); }   // Stirnlampe (nur nachts)
  else lamp.update(dt, lampP.copy(camera.position), camera.getWorldDirection(lampD), 0, false);
  riders.moto.lampGlow = night;
}
function render(dt) {
  sky.tick(dt);
  const hor = sky.update(camera.position, Math.max(0, -P.z), tmpV.set(P.x, P.y, P.z));
  scenery.update(dt, time, camera.position, SUN); bview.update(dt, time, camera); life.update(dt, time, camera.position, P); spray.update(dt); drift.update(dt, camera.position);
  const T = thirdP() || HM.active || SM.active; rider.visible = T && !(HM.active && HM.hidden) && !SM.active;
  RM.render(dt, camera.position);
  if (T) rider.update(dt, P); else vm.update(dt, camera, P, sky.sun.position.clone().sub(sky.sun.target.position).normalize(), sky.sun.color);
  fxFrame(dt, T);
  post.begin(); renderer.render(scene, camera);
  if (!T && P.crash <= 0) { renderer.clearDepth(); renderer.render(vm.scene, camera); }
  if (HM.active) HM.draw(renderer, Math.min(1, sky.cur.sunK ?? 1));
  if (SM.active) SM.draw(renderer, Math.min(1, sky.cur.sunK ?? 1));
  post.end(settings.blur && state === 'run' && P.crash <= 0 && !DBG.freeze && !HM.active && !SM.active ? blurFor(P.speed, !P.ground) : 0);
  flash = Math.max(0, flash - dt * (T ? 2.4 : 1.6));
  if (HM.active || SM.active) lines.draw(dt, 0, 0); else lines.draw(dt, T ? P.speed * 0.75 : P.speed, T ? flash * 0.5 : flash);
  void hor;
}
const MQ = {}, MQ2 = {};
// Startbildschirm: langsamer Flug über die Piste
function menuView(dt) {
  if (!P) { P = createPlayer(gear); world.prime(P.x, P.z); }
  const pp = pathById(THEME.menuPath), s = THEME.menuS[0] + (time * 8) % THEME.menuS[1], Q = pose(pp, s, MQ), Q2 = pose(pp, s + 40, MQ2), x = Q.x + Math.sin(time * 0.2) * 10, z = Q.z;
  camera.position.set(x, heightAt(x, z) + 9 + Math.sin(time * 0.3) * 2, z);
  camera.rotation.set(-0.16, Math.atan2(-(Q2.x - Q.x), -(Q2.z - Q.z)) + Math.sin(time * 0.15) * 0.3, 0, 'YXZ');
  camera.fov = 66; camera.updateProjectionMatrix();
  P.x = x; P.z = z; P.y = heightAt(x, z);
  world.update(x, z, 1);
  sky.tick(dt); sky.update(camera.position, 0, tmpV.set(x, P.y, z));
  scenery.update(dt, time, camera.position, SUN);
  rider.visible = false; audio.engine(false); fxFrame(dt, false); post.begin(); renderer.render(scene, camera); post.end(0); lines.draw(dt, 0, 0);
}
// ---------- Einstellungen: Grafikstufe (gemerkt im Browser)
const SET = 'whiteout-settings';
const settings = { gfx: touch ? 1 : 2, blur: 1, tod: 'tag' }; try { const o = JSON.parse(localStorage.getItem(SET) || '{}'); if (o.gfx != null) settings.gfx = o.gfx; if (o.blur != null) settings.blur = o.blur; if (['tag', 'abend', 'nacht'].includes(o.tod)) settings.tod = o.tod; } catch { /* egal */ }
const saveSet = () => { try { localStorage.setItem(SET, JSON.stringify(settings)); } catch { /* egal */ } };
function applySettings() {
  const pr = [1, 1.4, 2][settings.gfx] ?? 1.4, sh = [512, 1024, 2048][settings.gfx] ?? 1024;
  renderer.setPixelRatio(Math.min(devicePixelRatio, pr)); if (sky.sun.shadow.mapSize.x !== sh) { sky.setShadowSize(sh); sky.sun.shadow.map?.dispose(); sky.sun.shadow.map = null; }
  sky.sun.shadow.radius = [1, 2.5, 3.5][settings.gfx] ?? 2.5;   // weiche Schattenkanten
  // Himmelslicht und Bewegungsunschärfe ab Grafik Normal
  env.enabled = settings.gfx >= 1; post.enabled = settings.gfx >= 1; scenery.mirror = settings.gfx >= 2;   // Spiegelsee nur in „Schön“
  document.querySelectorAll('[data-blur]').forEach((b) => b.classList.toggle('on', +b.dataset.blur === settings.blur));
  DETAIL.trees = [0.45, 0.8, 1][settings.gfx] ?? 0.8; resize();
  document.querySelectorAll('[data-gfx]').forEach((b) => b.classList.toggle('on', +b.dataset.gfx === settings.gfx));
  document.body.classList.toggle('lite', settings.gfx === 0);   // Grafik Leicht: Glas ohne Weichzeichner (spart Leistung)
}
document.querySelectorAll('[data-gfx]').forEach((b) => b.addEventListener('click', () => { settings.gfx = +b.dataset.gfx; saveSet(); applySettings(); }));
document.querySelectorAll('[data-blur]').forEach((b) => b.addEventListener('click', () => { settings.blur = +b.dataset.blur; saveSet(); applySettings(); }));
// Tageszeit: Tag, Abend (tiefe Sonne, lange Schatten) oder Nacht (Mondlicht, Scheinwerfer)
function setTod(t, instant) { settings.tod = t; saveSet(); sky.setTime(t, instant); document.querySelectorAll('[data-tod]').forEach((b) => b.classList.toggle('on', b.dataset.tod === t)); }
document.querySelectorAll('[data-tod]').forEach((b) => b.addEventListener('click', () => setTod(b.dataset.tod, false)));
setTod(settings.tod, true);
applySettings();

// ---------- Menüs
function setCam(m) {
  camMode = m; try { localStorage.setItem('gipfelrausch-cam', m); } catch { /* egal */ }
  document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('on', b.dataset.cam === m));
  tp.init = false; cam.pitch = 0; cam.roll = 0; cam.yawOff = 0;
}
document.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => setCam(b.dataset.cam)));
$('btnTop').addEventListener('click', (e) => { e.stopPropagation(); toSummit(); });
$('btnCam').addEventListener('click', (e) => { e.stopPropagation(); setCam(camMode === 'tp' ? 'fp' : 'tp'); popup(camMode === 'tp' ? 'Verfolger' : 'Ego-Sicht', '', 'zone'); });
$('tag').textContent = THEME.tag;
setCam(camMode);
function setGear(g) {
  if (!GEARS.includes(g)) return; gear = g; try { localStorage.setItem('whiteout-gear', g); } catch { /* egal */ }
  document.querySelectorAll('[data-gear]').forEach((b) => b.classList.toggle('on', b.dataset.gear === g)); RM.setGear?.(g);
}
document.querySelectorAll('[data-gear]').forEach((b) => b.addEventListener('click', () => setGear(b.dataset.gear)));
setGear(gear); input.bindPad($('motoPad'));
// Fahrer-Figur: Standard (Voxel) oder El Silbón (gemerkt im Browser)
function setSkin(v) { setRiderSkin(v); for (const r of Object.values(riders)) r.setSkin?.(v); document.querySelectorAll('[data-skin]').forEach((b) => b.classList.toggle('on', b.dataset.skin === v)); }
document.querySelectorAll('[data-skin]').forEach((b) => b.addEventListener('click', () => { setSkin(b.dataset.skin); if (b.dataset.skin === 'silbon') { audio.init(); audio.resume(); audio.whistle(0.16, 0); } }));
setSkin(riderSkin());
$('best').textContent = best ? `Rekord ${best.toLocaleString('de-DE')}` : '';
const start = () => { audio.init(); audio.resume(); newRun(); };
$('btnStart').addEventListener('click', start);
const shop = createShop({ renderer, root: $('shop'), rank: () => FM.rank(), boneRewards: () => boneRewards(bones), onClose: (d) => { applyDesign(d); state = 'menu'; $('menu').hidden = false; resize(); } });
$('btnShop').addEventListener('click', () => { state = 'shop'; $('menu').hidden = true; shop.show(); });
$('btnTut').addEventListener('click', () => { setCam('tp'); start(); tut.start(); });
$('btnAgain').addEventListener('click', start);
$('btnMenu').addEventListener('click', () => { tut.stop(); RM.stop(); FM.stop(); HM.stop(); SM.stop(); FM.renderRow(); $('over').hidden = true; $('menu').hidden = false; state = 'menu'; P = null; $('best').textContent = best ? `Rekord ${best.toLocaleString('de-DE')}` : ''; });
function pauseOpen() {
  state = 'pause'; $('pause').hidden = false; bonesList(); $('bonesBox').hidden = !boardBones(); HM.pauseLock(); SM.pauseLock(); $('btnQuit').textContent = HM.active ? 'Jagd beenden' : SM.active ? 'Sturm beenden' : 'Abfahrt beenden';
}
$('btnPause').addEventListener('click', (e) => { e.stopPropagation(); if (state === 'run') pauseOpen(); });
$('btnResume').addEventListener('click', () => { state = 'run'; $('pause').hidden = true; last = performance.now(); input.reset(); });
$('btnQuit').addEventListener('click', () => { tut.stop(); $('pause').hidden = true; if (HM.active || SM.active) { HM.stop(); SM.stop(); state = 'menu'; P = null; $('menu').hidden = false; return; } if (FM.active) { FM.stop(); state = 'menu'; P = null; $('hud').hidden = true; $('menu').hidden = false; return; } if (RM.active) { RM.stop(); state = 'menu'; P = null; $('hud').hidden = true; $('menu').hidden = false; return; } lives = 0; gameOver(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'run' && ((HM.active && HM.lockWanted) || (SM.active && SM.lockWanted))) pauseOpen(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') pauseOpen(); });
window.__ski = { HM, SM, riders, bones, bview, life, onBone, audio, get time() { return time; }, sky, setTod, settings, applySettings, post, env, FM, parkCam, colliders: scenery.colliders, rider, vm, shop, RM, setCam, toSummit, get P() { return P; }, get state() { return state; }, input, camera, scene, renderer, start, world, DBG };
requestAnimationFrame(frame);
// Ladebild ausblenden, sobald die ersten Bilder gezeichnet sind (mindestens 1,2 s sichtbar)
{ const L = document.getElementById('loading'), t0 = performance.now(); let n = 0;
  const done = () => { if (++n < 6) return requestAnimationFrame(done); setTimeout(() => { L?.classList.add('gone'); setTimeout(() => L?.remove(), 700); }, Math.max(0, 1200 - (performance.now() - t0))); };
  requestAnimationFrame(done); }
