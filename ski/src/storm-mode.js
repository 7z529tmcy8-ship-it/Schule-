// Geistersturm: Du stehst auf einer Düne mit der Maschinenpistole Avispa, drei Silbóns fahren gleichzeitig vorbei.
// Dauerfeuer mit Leuchtspuren, Zielhilfe in drei Stufen (bis zum Cheat: Einrasten und Kugeln, die zum Ziel biegen),
// 90 Sekunden, Combo, Punkte. Die Silbóns fahren mit der echten Fahrphysik (Computer-Fahrer wie im Rennen).
import * as THREE from 'three';
import * as T from './terrain.js';
import { sunDir } from './world.js';
import { botInput, LEVELS } from './race.js';
import { createPlayer } from './player.js';
import { createRider } from './rider.js';
import { stepBullet, makeBullet, zeroAngle, dropAt, hitTest, leadPoint } from './hunt.js';
import { STORM, AVISPA, TYPES, AIM, pickType, comboMult, COMBO_T, killScore, stormRank, loadStorm, saveStorm, angTo, pickTarget } from './storm.js';
import { createGun } from './hunt-guns.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const H = 1 / 120;
const de = (n, d = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: d });
const NOWIND = { x: 0, z: 0 };

export function createStormMode({ scene, camera, world, audio, spray, $, popup, vib, touch, onPause }) {
  const opt = loadStorm();
  let on = false, S = null;
  const W = AVISPA, zero = zeroAngle(W), dropT = [];
  for (let d = 0; d <= 300; d += 10) dropT.push(dropAt(W, Math.max(1, d), zero));
  const drop = (d) => { const i = clamp(d / 10, 0, dropT.length - 1.001), j = Math.floor(i), f = i - j, a = dropT[j], b = dropT[j + 1]; return { drop: a.drop + (b.drop - a.drop) * f, t: a.t + (b.t - a.t) * f }; };

  // ---------- Waffe vor der Kamera
  const gScene = new THREE.Scene(), gCam = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
  const hemi = new THREE.HemisphereLight(0xfff0dc, 0x8a6a45, 1.25), gSun = new THREE.DirectionalLight(0xfff0d8, 2.6); gScene.add(hemi, gSun, gSun.target, gCam);
  let gun = null;

  // ---------- Leuchtspuren (eine je Kugel), Funken, Hüte und Säcke
  const trMat = new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
  const trGeo = new THREE.BoxGeometry(1, 1, 1);
  const tracers = Array.from({ length: 60 }, () => { const m = new THREE.Mesh(trGeo, trMat); m.visible = false; m.layers.set(1); m.frustumCulled = false; scene.add(m); return m; });
  let trI = 0;
  const NSP = 420, spPos = new Float32Array(NSP * 3), spVel = new Float32Array(NSP * 3), spLife = new Float32Array(NSP); let spI = 0;
  const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: 0x86dcff, size: 0.35, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  sparks.frustumCulled = false; sparks.layers.set(1); scene.add(sparks); sparks.visible = false;
  for (let i = 0; i < NSP; i++) spPos[i * 3 + 1] = -1e5;
  const glows = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x2f7fd8, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.visible = false; m.layers.set(1); scene.add(m); return { m, t: 9 }; });
  let glI = 0;
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.9 }), sackMat = new THREE.MeshStandardMaterial({ color: 0x9c8460, roughness: 1 });
  const props = [];
  for (let i = 0; i < 6; i++) {
    const hat = new THREE.Group(); hat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.025, 20), hatMat)); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 16), hatMat); c.position.y = 0.09; hat.add(c);
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), sackMat); sack.scale.set(1, 0.8, 0.9);
    for (const m of [hat, sack]) { m.visible = false; m.traverse((o) => { o.castShadow = true; }); scene.add(m); props.push({ m, v: new THREE.Vector3(), w: 0, t: 99, sack: m === sack }); }
  }
  let prI = 0;
  function emit(n, x, y, z, sp, up = 1) {
    for (let k = 0; k < n; k++) { const i = spI++ % NSP, a = Math.random() * 6.28, b = Math.acos(Math.random() * 2 - 1), s = sp * (0.4 + Math.random() * 0.8); spPos.set([x, y, z], i * 3); spVel.set([Math.sin(b) * Math.cos(a) * s, Math.abs(Math.cos(b)) * s * up + 0.5, Math.sin(b) * Math.sin(a) * s], i * 3); spLife[i] = 0.5 + Math.random() * 0.7; }
    sparks.visible = true;
  }
  function throwProp(isSack, x, y, z, vx, vy, vz) { for (let k = 0; k < props.length; k++) { const p = props[prI++ % props.length]; if (p.sack !== isSack) continue; p.m.position.set(x, y, z); p.v.set(vx, vy, vz); p.w = (Math.random() - 0.5) * 14; p.t = 0; p.m.visible = true; return; } }
  function fxStep(dt) {
    let alive = 0;
    for (let i = 0; i < NSP; i++) { if (spLife[i] <= 0) continue; spLife[i] -= dt; if (spLife[i] <= 0) { spPos[i * 3 + 1] = -1e5; continue; } alive++; spVel[i * 3 + 1] += 0.6 * dt - spVel[i * 3 + 1] * 0.9 * dt; spVel[i * 3] *= 1 - dt * 1.4; spVel[i * 3 + 2] *= 1 - dt * 1.4; spPos[i * 3] += spVel[i * 3] * dt; spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt; spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt; }
    spGeo.attributes.position.needsUpdate = true; sparks.visible = alive > 0;
    for (const g of glows) if (g.m.visible) { g.t += dt; const q = g.t / 0.5; g.m.scale.setScalar(0.4 + q * 1.5); g.m.material.opacity = 0.6 * (1 - q) * (1 - q); if (q >= 1) g.m.visible = false; }
    for (const p of props) {
      if (p.t > 20) { if (p.m.visible && p.t < 99) { p.m.visible = false; p.t = 99; } continue; } p.t += dt; const m = p.m, gy = T.heightAt(m.position.x, m.position.z) + (p.sack ? 0.22 : 0.02);
      if (m.position.y > gy || p.v.y > 0) { p.v.y -= 9.81 * dt * (p.sack ? 1 : 0.55); p.v.multiplyScalar(1 - dt * (p.sack ? 0.2 : 1.2)); m.position.addScaledVector(p.v, dt); m.rotation.x += p.w * dt * 0.3; m.rotation.y += p.w * dt; if (m.position.y < gy) { m.position.y = gy; p.v.y = Math.abs(p.v.y) * 0.25; p.v.x *= 0.5; p.v.z *= 0.5; p.w *= 0.4; if (Math.abs(p.v.y) < 0.6) p.v.set(0, 0, 0); } }
    }
  }

  // ---------- Silbóns: drei Figuren mit eigener Fahrphysik (werden einmal gebaut und wiederverwendet)
  const riders = [];
  const riderOf = (i) => riders[i] ?? (riders[i] = (() => { const r = createRider(scene, { skin: 'silbon' }); r.visible = false; return r; })());
  function spawn(slot) {
    const type = pickType(S.t, S.spawned, S.ents.some((e) => e?.alive && e.type === 'gross')), Tp = TYPES[type];
    const P = createPlayer('board'), path = T.pathById(STORM.path), s = STORM.s0 - Math.random() * 20;
    P.placeAt(T.pose(path, s), Tp.speed);
    const lane = [-0.45, 0, 0.45][slot] + (Math.random() - 0.5) * 0.2;
    const e = { slot, type, Tp, P, B: { route: [[STORM.path, -1e9, 1e9]], lane: 0, look: 1, wobble: 0.7, err: 0.4, padSeek: 0, laneT: lane }, out: {}, hp: Tp.hp, alive: true, jumpT: 0, jumpCd: 1 + Math.random() * 2, stuckT: 0, flash: 0, aim: new THREE.Vector3(), r: riderOf(slot) };
    e.r.reset(); e.r.root.scale.setScalar(Tp.scale); e.r.visible = true;
    S.ents[slot] = e; S.spawned++;
    if (type === 'gross') { S.msg = 'Ein großer Silbón kommt'; audio.whistle?.({ vol: 0.2, pan: 0 }); }
  }
  function kill(e, b) {
    const P = e.P; e.alive = false; e.r.visible = false; S.kills++; S.combo++; S.comboT = COMBO_T;
    const pts = killScore(e.type, { combo: S.combo, aim: opt.aim, air: !P.ground }); S.score += pts;
    emit(e.type === 'gross' ? 140 : 80, P.x, P.y + 1, P.z, e.type === 'gross' ? 8 : 6);
    const g = glows[glI++ % glows.length]; g.m.position.set(P.x, P.y + 1, P.z); g.t = 0; g.m.visible = true; g.m.scale.setScalar(0.4 * e.Tp.scale);
    throwProp(false, P.x, P.y + 1.7 * e.Tp.scale, P.z, P.vx * 0.4 + b.vx * 0.004, 3.5, P.vz * 0.4 + b.vz * 0.004);
    throwProp(true, P.x + 0.3, P.y + 1.1, P.z, P.vx * 0.7, 1.2, P.vz * 0.7);
    S.floats.push({ x: P.x, y: P.y + 2.2 * e.Tp.scale, z: P.z, t: 0, txt: `+${de(pts)}`, big: e.type === 'gross' });
    audio.impact?.(0.02, 'hit', e.type === 'gross' ? 0.3 : 0.18); vib(e.type === 'gross' ? [30, 40, 80] : [15, 20, 25]);
    if (e.type === 'gross') { S.slowT = 0.7; S.shake = 0.9; popup('Großer Silbón erledigt!', `+${de(pts)}`, 'big', { text: 'Geist getroffen', cls: 'perfekt' }); }
    S.wait[e.slot] = STORM.gap + Math.random() * 0.8;
  }
  function escape(e) { e.alive = false; e.r.visible = false; S.escaped++; S.combo = 0; S.msg = 'Einer ist entkommen'; audio.laugh?.({ near: false, pan: 0 }); S.wait[e.slot] = STORM.gap; }

  // ---------- Bedienung
  const keys = {}; let drag = null;
  const hud = () => $('huntHud');
  function aimBy(dx, dy) { if (!S) return; const k = (S.fov / 62) * 0.0026 * (S.lock && opt.aim !== 'aus' ? 0.6 : 1); S.yaw -= dx * k; S.pitch = clamp(S.pitch - dy * k, -0.6, 0.5); }
  function bind() {
    const el = hud(); if (!el || el.dataset.sbound) return; el.dataset.sbound = '1';
    const btn = (id, down, up) => { const b = $(id); if (!b) return; b.addEventListener('pointerdown', (e) => { if (!S) return; e.preventDefault(); e.stopPropagation(); down(); }); if (up) for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, (e) => { if (!S) return; e.stopPropagation(); up(); }); };
    btn('hhFire', () => { S.trig = true; }, () => { if (S) S.trig = false; }); btn('hhScope', () => { S.ads = !S.ads; audio.scope?.(S.ads); });
    if (!el.dataset.bound) btn('hhPause', () => onPause?.());
    el.addEventListener('pointerdown', (e) => {
      if (!S || e.target.closest('button')) return;
      if (e.pointerType === 'mouse') {
        if (e.button === 2) { S.ads = !S.ads; audio.scope?.(S.ads); return; }
        if (e.button === 0) { if (document.pointerLockElement !== el && el.requestPointerLock && !S.noLock) { try { el.requestPointerLock()?.catch?.(() => { S.noLock = true; }); } catch { S.noLock = true; } } S.trig = true; }
        return;
      }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    addEventListener('pointerup', (e) => { if (S && e.pointerType === 'mouse' && e.button === 0) S.trig = false; });
    el.addEventListener('pointermove', (e) => {
      if (!S) return;
      if (e.pointerType === 'mouse') { if (document.pointerLockElement === el || e.buttons) aimBy(e.movementX, e.movementY); return; }
      if (drag && e.pointerId === drag.id) { aimBy((e.clientX - drag.x) * 1.4, (e.clientY - drag.y) * 1.4); drag.x = e.clientX; drag.y = e.clientY; }
    });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => { if (drag && e.pointerId === drag.id) drag = null; });
    document.addEventListener('pointerlockchange', () => { if (S && document.pointerLockElement === el) S.hadLock = true; });
    addEventListener('keydown', (e) => {
      if (!S || !api.active) return; keys[e.code] = true;
      if (e.code === 'KeyE' || e.code === 'KeyQ') { S.ads = !S.ads; audio.scope?.(S.ads); }
      else if (e.code === 'KeyR') reload();
      else if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter') { S.trig = true; e.preventDefault(); }
    });
    addEventListener('keyup', (e) => { keys[e.code] = false; if (S && (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter')) S.trig = false; });
  }
  function reload() { if (!S || S.reloadT > 0 || S.mag >= W.mag) return; S.reloadT = W.reload; gun.reload(W.reload); audio.reload?.(); S.msg = 'Nachladen'; }
  const tv = new THREE.Vector3(), tq = new THREE.Vector3();
  function shoot() {
    S.mag--; S.fired++;
    camera.getWorldDirection(tv);
    const sp = W.spread * (S.ads ? 0.5 : 1.3);
    tv.x += (Math.random() - 0.5) * sp * 2; tv.y += (Math.random() - 0.5) * sp * 2; tv.z += (Math.random() - 0.5) * sp * 2; tv.normalize();
    const o = { x: camera.position.x + tv.x * 0.5, y: camera.position.y + tv.y * 0.5 - 0.05, z: camera.position.z + tv.z * 0.5 };
    const A = AIM[opt.aim], tg = S.lock;
    if (tg && A.bend > 0) {
      const L = leadPoint(o, tg.P, W, NOWIND, drop); L.y += (tg.Tp.scale - 1) * 0.9; const dx = L.x - o.x, dy = L.y - o.y, dz = L.z - o.z, n = Math.hypot(dx, dy, dz);
      const k = A.bend; tv.set(tv.x + (dx / n - tv.x) * k, tv.y + (dy / n - tv.y) * k, tv.z + (dz / n - tv.z) * k).normalize();
    }
    const b = makeBullet(o, tv, W, zero); b.tgt = A.home > 0 ? tg : null; b.tr = tracers[trI++ % tracers.length]; S.bullets.push(b);
    audio.smg?.(S.fired % 6 === 0); gun.fire(0.35);
    S.kick += W.climb * (opt.aim === 'voll' ? 0.3 : 1); S.shake = Math.max(S.shake, 0.18);
    if (S.mag <= 0) setTimeout(() => reload(), 120);
  }
  function stepWorld(h) {
    for (const e of S.ents) {
      if (!e || !e.alive) continue; const P = e.P;
      const o = botInput(P, e.B, LEVELS.schwer, S.t, e.out);
      if (e.Tp.jumpy && P.ground && (e.jumpCd -= h) <= 0) { e.jumpCd = 1.2 + Math.random() * 1.8; e.jumpT = 0.22; }
      if (e.jumpT > 0) { e.jumpT -= h; o.jump = true; o.hold = true; }
      P.step(h, o, world);
      for (const ev of P.events.splice(0)) { if (ev.t === 'respawn') P.respawn(); }
      if (P.ground && P.crash <= 0 && P.speed < 1.5) { if ((e.stuckT += h) > 2) { e.stuckT = 0; P.respawn(); } } else e.stuckT = 0;
      if (-P.z > STORM.s1) escape(e);
    }
    for (const b of S.bullets) {
      if (!b.alive) continue;
      for (let k = 0; k < 2 && b.alive; k++) {
        // Cheat: die Kugel biegt zum eingerasteten Ziel
        if (b.tgt && b.tgt.alive) { const sp = Math.hypot(b.vx, b.vy, b.vz), a = b.tgt.aim; tq.set(a.x - b.x, a.y - b.y, a.z - b.z).normalize(); const f = Math.min(1, AIM[opt.aim].home * h / 2); b.vx += (tq.x * sp - b.vx) * f; b.vy += (tq.y * sp - b.vy) * f; b.vz += (tq.z * sp - b.vz) * f; }
        stepBullet(b, W, NOWIND, h / 2);
        for (const e of S.ents) {
          if (!e || !e.alive) continue;
          const hit = hitTest(b, e.P, AIM[opt.aim].hit * e.Tp.scale);
          if (hit) { b.alive = false; e.hp -= hit.part === 'hat' ? 2 : 1; e.flash = 0.12; S.hits++; S.hitMark = 0.25; emit(10, hit.at.x, hit.at.y, hit.at.z, 3); audio.ping?.(0.05); if (e.hp <= 0) kill(e, b); break; }
        }
        if (!b.alive) break;
        if (b.y < T.heightAt(b.x, b.z)) { b.alive = false; if (S.puffs++ % 2 === 0) spray.emit(b.x, b.y + 0.1, b.z, b.vx * 0.002, 2.5, b.vz * 0.002, 0.9, 14, 0.9, 0.9); break; }
        if (b.t > 1.5) b.alive = false;
      }
      if (!b.alive) b.tr.visible = false;
    }
    S.bullets = S.bullets.filter((b) => b.alive);
  }

  // ---------- Anzeige: Fadenkreuz, Ziel-Rahmen, Leben über den Köpfen, Punkte-Zahlen
  const pv = new THREE.Vector3();
  function toScreen(x, y, z, Wd, Hh) { pv.set(x, y, z).project(camera); if (pv.z > 1) return null; return [(pv.x * 0.5 + 0.5) * Wd, (-pv.y * 0.5 + 0.5) * Hh]; }
  function overlay(dt) {
    const cv = $('huntCv'); if (!cv) return; const g = cv.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 1.5);
    const Wd = Math.round(innerWidth * dpr), Hh = Math.round(innerHeight * dpr); if (cv.width !== Wd || cv.height !== Hh) { cv.width = Wd; cv.height = Hh; }
    g.clearRect(0, 0, Wd, Hh); const cx = Wd / 2, cy = Hh / 2, u = dpr;
    g.font = `700 ${12 * u}px -apple-system, Helvetica, Arial, sans-serif`; g.textAlign = 'center';
    // Leben über den Köpfen
    for (const e of S.ents) {
      if (!e || !e.alive) continue; const P = e.P, p = toScreen(P.x, P.y + 2.35 * e.Tp.scale, P.z, Wd, Hh); if (!p) continue;
      const w = (e.type === 'gross' ? 60 : 34) * u, f = e.hp / e.Tp.hp;
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(p[0] - w / 2 - u, p[1] - 3 * u, w + 2 * u, 6 * u);
      g.fillStyle = e.flash > 0 ? '#ffffff' : e.type === 'gross' ? '#ff7a3a' : '#8fdcff'; g.fillRect(p[0] - w / 2, p[1] - 2 * u, w * f, 4 * u);
    }
    // Ziel-Rahmen (Zielhilfe rastet ein)
    const L = S.lock;
    if (L && opt.aim !== 'aus') {
      const P = L.P, a = toScreen(P.x, P.y + 2.0 * L.Tp.scale, P.z, Wd, Hh), b = toScreen(P.x, P.y - 0.05, P.z, Wd, Hh);
      if (a && b) {
        const hgt = Math.max(18 * u, b[1] - a[1]), wid = hgt * 0.6, x0 = a[0] - wid / 2, y0 = a[1], c = 8 * u, col = opt.aim === 'voll' ? 'rgba(255,60,50,0.95)' : 'rgba(255,220,120,0.9)';
        g.strokeStyle = col; g.lineWidth = 2 * u; g.beginPath();
        for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x0 + wid, y0, -1, 1], [x0, y0 + hgt, 1, -1], [x0 + wid, y0 + hgt, -1, -1]]) { g.moveTo(x + sx * c, y); g.lineTo(x, y); g.lineTo(x, y + sy * c); }
        g.stroke();
        if (opt.aim === 'voll') { g.fillStyle = col; g.fillText('ERFASST', a[0], y0 - 8 * u); }
      }
    }
    // schwebende Punkte
    for (const f of S.floats) { f.t += dt; const p = toScreen(f.x, f.y + f.t * 1.2, f.z, Wd, Hh); if (!p) continue; g.globalAlpha = clamp(1.4 - f.t, 0, 1); g.fillStyle = f.big ? '#ffb347' : '#ffffff'; g.font = `800 ${(f.big ? 22 : 16) * u}px -apple-system, Helvetica, Arial, sans-serif`; g.fillText(f.txt, p[0], p[1]); g.globalAlpha = 1; }
    S.floats = S.floats.filter((f) => f.t < 1.4);
    // Fadenkreuz: ohne Visier vier Striche (gehen beim Dauerfeuer auf), mit Visier ein Leuchtpunkt im Glas
    if (S.adsK > 0.6) {
      g.fillStyle = 'rgba(255,40,30,0.95)'; g.beginPath(); g.arc(cx, cy, 2.4 * u, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,40,30,0.5)'; g.lineWidth = 1 * u; g.beginPath(); g.arc(cx, cy, 9 * u, 0, Math.PI * 2); g.stroke();
    } else {
      const gap = (6 + S.heat * 10) * u, len = 7 * u; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2 * u; g.beginPath();
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(cx + sx * gap, cy + sy * gap); g.lineTo(cx + sx * (gap + len), cy + sy * (gap + len)); } g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(cx - u, cy - u, 2 * u, 2 * u);
    }
    if (S.hitMark > 0) { S.hitMark -= dt; const a = clamp(S.hitMark * 5, 0, 1), r0 = 7 * u, r1 = 15 * u; g.strokeStyle = `rgba(140,225,255,${a})`; g.lineWidth = 2.5 * u; g.beginPath(); for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.moveTo(cx + sx * r0, cy + sy * r0); g.lineTo(cx + sx * r1, cy + sy * r1); } g.stroke(); }
    // Combo
    if (S.combo >= 2) { const cm = comboMult(S.combo); g.fillStyle = 'rgba(255,230,180,0.95)'; g.font = `800 ${20 * u}px -apple-system, Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.fillText(cm > 1 ? `Combo ${S.combo}  ·  Punkte ×${de(cm, 2)}` : `Combo ${S.combo}`, cx, 64 * u); }
  }
  function hudText() {
    const set = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; };
    const left = Math.max(0, STORM.time - S.t), m = Math.floor(left / 60), s = Math.floor(left % 60);
    set('hhScore', de(S.score)); set('hhPass', `${m}:${String(s).padStart(2, '0')} · Erledigt ${S.kills} · Zielhilfe ${AIM[opt.aim].name}`);
    const am = $('hhAmmo'); if (am) { const key = `${S.mag}/${S.reloadT > 0}`; if (am.dataset.k !== key) { am.dataset.k = key; am.innerHTML = `<div class="hh-mag hh-mag-smg"><i class="on" style="width:${Math.round(S.mag / W.mag * 100)}px"></i></div><span>${S.reloadT > 0 ? 'Nachladen …' : `${S.mag} / ${W.mag}`} · ${W.name}</span>`; } }
    if (S.msg !== S.msgL) { S.msgL = S.msg; S.msgT = 2; set('hhStatus', S.msg || ''); }
  }

  const api = {
    get on() { return on; }, set on(v) { on = !!v; },
    get active() { return !!S; },
    get dbg() { return S; },
    menu() {
      const row = $('stormRow'); if (!row) return;
      row.innerHTML = `<div class="mn-set"><span>Zielhilfe</span><div class="seg">${Object.entries(AIM).map(([k, a]) => `<button data-sa="${k}">${k === 'voll' ? 'Cheat' : a.name}</button>`).join('')}</div></div>
        <div class="hunt-spot" id="stormInfo"></div><div class="race-best" id="stormBest"></div>`;
      const sync = () => {
        row.querySelectorAll('[data-sa]').forEach((b) => b.classList.toggle('on', b.dataset.sa === opt.aim));
        const A = AIM[opt.aim];
        $('stormInfo').innerHTML = `<b>Avispa:</b> Maschinenpistole, Dauerfeuer mit Leuchtspur. Drei Silbóns gleichzeitig, 90 Sekunden. <b>Zielhilfe ${A.name}:</b> ${opt.aim === 'aus' ? 'du zielst selbst, volle Punkte' : opt.aim === 'leicht' ? 'das Fadenkreuz zieht zum nächsten Silbón, Punkte ×0,8' : 'rastet ein und die Kugeln biegen zum Ziel, nur halbe Punkte'}.`;
        const b = opt.best[opt.aim]; $('stormBest').textContent = b ? `Bestwert mit dieser Zielhilfe: ${de(b)} Punkte` : '';
        saveStorm(opt);
      };
      row.querySelectorAll('[data-sa]').forEach((b) => b.addEventListener('click', () => { opt.aim = b.dataset.sa; sync(); }));
      sync();
    },
    begin() {
      bind();
      if (!gun) { gun = createGun('avispa'); gScene.add(gun.root); }
      gun.root.visible = true;
      const path = T.pathById(STORM.path), px = T.pathX(path, STORM.spot.s) + STORM.spot.u, pz = -STORM.spot.s, gy = T.heightAt(px, pz);
      const look = STORM.s0 + 45, tx = T.pathX(path, look), tz = -look;
      S = { sp: { x: px, y: gy, z: pz, eye: gy + STORM.spot.eye }, yaw: Math.atan2(-(tx - px), -(tz - pz)), pitch: Math.atan2(T.heightAt(tx, tz) + 1 - (gy + STORM.spot.eye), Math.hypot(tx - px, tz - pz)),
        t: 0, acc: 0, ents: [null, null, null], wait: [0.6, 2.2, 3.8], spawned: 0, bullets: [], floats: [], mag: W.mag, reloadT: 0, fireAcc: 0, trig: false, ads: false, adsK: 0, fov: 62, kick: 0, shake: 0, heat: 0,
        score: 0, kills: 0, hits: 0, fired: 0, escaped: 0, combo: 0, comboT: 0, bestCombo: 0, lock: null, hitMark: 0, slowT: 0, msg: '', puffs: 0, endT: 0 };
      hud().hidden = false; hud().classList.add('storm'); $('hhPad').hidden = !touch; $('hhHint').hidden = false;
      $('hhHint').textContent = touch ? 'Finger ziehen: zielen · Schuss halten: Dauerfeuer · Visier: Leuchtpunkt' : 'Maus: zielen · Maustaste halten: Dauerfeuer · Rechtsklick oder E: Visier · R: nachladen';
      if (touch) setTimeout(() => { if (S) $('hhHint').hidden = true; }, 8000);
      popup('Geistersturm', `Drei Silbóns · 90 Sekunden · Zielhilfe ${AIM[opt.aim].name}`, 'big');
      world.prime(px, pz);
    },
    stop() {
      if (!S) return; S = null; hud().hidden = true; hud().classList.remove('storm');
      for (const r of riders) r.visible = false; for (const t of tracers) t.visible = false; for (const p of props) { p.m.visible = false; p.t = 99; } for (const g of glows) g.m.visible = false; sparks.visible = false; spLife.fill(0);
      if (gun) gun.root.visible = false; if (document.pointerLockElement) document.exitPointerLock?.();
    },
    pauseLock() { if (S) { S.hadLock = false; S.trig = false; } if (document.pointerLockElement) document.exitPointerLock?.(); },
    get lockWanted() { return !!S && !S.over && !!S.hadLock; },
    frame(dt) {
      const sdt = dt * (S.slowT > 0 ? 0.35 : 1); S.slowT -= dt; S.t += sdt;
      const ks = (S.fov / 62) * 0.9 * dt; if (keys.ArrowLeft || keys.KeyA) S.yaw += ks; if (keys.ArrowRight || keys.KeyD) S.yaw -= ks; if (keys.ArrowUp || keys.KeyW) S.pitch = clamp(S.pitch + ks, -0.6, 0.5); if (keys.ArrowDown || keys.KeyS) S.pitch = clamp(S.pitch - ks, -0.6, 0.5);
      // Nachschub: immer bis zu drei gleichzeitig
      if (S.t < STORM.time) for (let i = 0; i < STORM.max; i++) if (!S.ents[i]?.alive && (S.wait[i] -= sdt) <= 0) spawn(i);
      // Zielpunkt (Brust) jedes Silbóns, für Zielhilfe und biegende Kugeln
      for (const e of S.ents) if (e?.alive) { e.aim.set(e.P.x, e.P.y + 0.95 * e.Tp.scale, e.P.z); if (e.flash > 0) e.flash -= dt; }
      // Zielhilfe: nächstes Ziel im Kegel, Fadenkreuz zieht (leicht) oder springt und bleibt dran (Cheat)
      const A = AIM[opt.aim], cam = camera.position, live = S.ents.filter((e) => e?.alive);
      if (A.cone > 0) {
        const keep = S.lock && S.lock.alive ? S.lock : null, cand = pickTarget(cam, S.yaw, S.pitch, live, A.cone);
        S.lock = keep && Math.hypot(...Object.values(angTo(cam, S.yaw, S.pitch, keep.aim)).slice(0, 2)) < A.cone * 1.3 ? keep : cand;
        if (S.lock) {
          const Lp = leadPoint(cam, S.lock.P, W, NOWIND, drop), a = angTo(cam, S.yaw, S.pitch, { x: Lp.x, y: Lp.y + (S.lock.Tp.scale - 1) * 0.9, z: Lp.z }), k = Math.min(1, dt * A.pull);
          if (opt.aim === 'voll' || Math.hypot(a.ey, a.ep) < A.cone) {
            // mitführen: die Drehung des Ziels (es fährt ja) wird zum großen Teil übernommen, der Rest wird sanft hingezogen
            const ay = a.ey + S.yaw, ap = a.ep + S.pitch;
            if (S.fol && S.fol.t === S.lock) { let dy = ay - S.fol.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); S.yaw += dy * A.follow; S.pitch += (ap - S.fol.p) * A.follow; }
            S.fol = { t: S.lock, y: ay, p: ap };
            S.yaw += a.ey * k; S.pitch += a.ep * k;
          } else S.fol = null;
        }
      } else S.lock = null;
      if (!S.lock) S.fol = null;
      // Feuern
      if (S.reloadT > 0 && (S.reloadT -= dt) <= 0) { S.reloadT = 0; S.mag = W.mag; S.msg = ''; }
      if (S.trig && S.reloadT <= 0 && S.mag > 0 && S.t < STORM.time) { S.fireAcc += dt; while (S.fireAcc >= 1 / W.rate && S.mag > 0) { S.fireAcc -= 1 / W.rate; shoot(); } S.heat = Math.min(1, S.heat + dt * 2); }
      else { S.fireAcc = Math.min(S.fireAcc, 1 / W.rate); S.heat = Math.max(0, S.heat - dt * 3); }
      if (S.trig && S.mag <= 0 && S.reloadT <= 0) reload();
      S.kick *= Math.exp(-dt * 7); S.shake = Math.max(0, S.shake - dt * 2);
      if (S.comboT > 0 && (S.comboT -= sdt) <= 0) { S.bestCombo = Math.max(S.bestCombo, S.combo); S.combo = 0; }
      S.bestCombo = Math.max(S.bestCombo, S.combo);
      // Physik
      S.acc += sdt; let n = 0; while (S.acc >= H && n < 8) { stepWorld(H); S.acc -= H; n++; } if (n >= 8) S.acc = 0;
      // Ende: Zeit um und alle Kugeln gelandet
      if (S.t >= STORM.time && !S.endT) { S.endT = 0.01; S.trig = false; popup('Zeit!', `${S.kills} Silbóns erledigt`, 'big'); for (const e of S.ents) if (e?.alive) { e.alive = false; e.r.visible = false; } }
      if (S.endT > 0 && (S.endT += dt) > 1.4) return 'over';
      // Kamera: stehend auf der Düne, leichtes Atmen, Rückstoß, Visier zoomt etwas ran
      S.adsK += ((S.ads ? 1 : 0) - S.adsK) * Math.min(1, dt * 12);
      const fovW = S.ads ? 36 : 56; S.fov += (fovW - S.fov) * Math.min(1, dt * 10);
      const st = S.t, jit = S.shake * 0.006 * (Math.random() - 0.5), sway = (S.ads ? 0.4 : 1) * 0.0012;
      camera.position.set(S.sp.x, S.sp.eye + Math.sin(st * 1.6) * 0.006, S.sp.z);
      camera.rotation.set(S.pitch + S.kick + jit + Math.sin(st * 1.1) * sway, S.yaw + jit * 0.6 + Math.sin(st * 0.7) * sway, 0, 'YXZ');
      camera.fov = S.fov; camera.updateProjectionMatrix(); camera.userData.pitch = 0; camera.userData.roll = 0;
      const mid = (STORM.s0 + STORM.s1) / 2, path = T.pathById(STORM.path); world.update(T.pathX(path, mid), -mid, 1, 0, -1, [[S.sp.x, S.sp.z]]);
      // Figuren, Leuchtspuren, Funken
      for (const e of S.ents) if (e?.alive) { const d = Math.hypot(e.P.x - cam.x, e.P.z - cam.z); e.r.setShadow(d < 90); e.r.update(dt, e.P); }
      for (const b of S.bullets) { if (!b.alive || b.t < 0.025) { b.tr.visible = false; continue; } const sp = Math.hypot(b.vx, b.vy, b.vz), Ln = Math.min(clamp(sp * 0.045, 4, 20), b.t * sp); b.tr.position.set(b.x - b.vx / sp * Ln * 0.5, b.y - b.vy / sp * Ln * 0.5, b.z - b.vz / sp * Ln * 0.5); b.tr.lookAt(b.x, b.y, b.z); const th = Math.max(0.012, Math.hypot(b.x - cam.x, b.z - cam.z) * 0.0042); b.tr.scale.set(th, th, Ln); b.tr.visible = true; }
      fxStep(sdt);
      if (S.msgT != null && (S.msgT -= dt) <= 0 && S.msg) S.msg = '';
      overlay(dt); hudText();
      return null;
    },
    draw(renderer, sunK = 1) {
      if (!S || !gun) return;
      const k = S.adsK, y = -gun.eyeY, z = -gun.eyeZ;
      gun.root.position.set(0.1 * (1 - k), -0.11 * (1 - k) + y, -0.34 - 0.1 * k + z);
      gun.root.rotation.set(-0.02 * (1 - k) + S.kick * 0.6, 0.06 * (1 - k), -0.03 * (1 - k));
      gun.update(1 / 60, { windX: 0 });
      tv.copy(sunDir).applyQuaternion(camera.quaternion.clone().invert()); gSun.position.copy(tv).multiplyScalar(4); gSun.intensity = 0.4 + 2.4 * sunK; hemi.intensity = 0.55 + 0.75 * sunK;
      gScene.environment = scene.environment; gCam.aspect = camera.aspect; gCam.updateProjectionMatrix();
      renderer.clearDepth(); renderer.render(gScene, gCam);
    },
    finish() {
      const old = opt.best[opt.aim] ?? 0, nb = S.score > old; if (nb) opt.best[opt.aim] = S.score; opt.kills += S.kills; saveStorm(opt);
      const r = { score: S.score, kills: S.kills, escaped: S.escaped, acc: S.fired ? S.hits / S.fired : 0, combo: S.bestCombo, rank: stormRank(S.score), nb, old, aim: AIM[opt.aim].name };
      S.over = true; S.hadLock = false; S.trig = false; hud().hidden = true; hud().classList.remove('storm'); for (const t of tracers) t.visible = false; if (document.pointerLockElement) document.exitPointerLock?.();
      return r;
    },
  };
  return api;
}
