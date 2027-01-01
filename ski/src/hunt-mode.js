// Geisterjagd: Du liegst mit dem Gewehr in den Dünen, El Silbón fährt seine Linie. Treffen, bevor er im Ziel ist.
// Er ist ein Geist: bei einem Treffer zerfällt er in blaue Funken, Hut und Sack fallen in den Sand, dann pfeift er wieder.
import * as THREE from 'three';
import * as T from './terrain.js';
import { sunDir } from './world.js';
import { botInput, LEVELS } from './race.js';
import { ASSIST, leadPoint, dropAt, SPOTS, WEAPONS, ROUND, spotPos, makeWind, stepBullet, makeBullet, zeroAngle, hitTest, passDist, hitScore, huntRank, loadHunt, saveHunt } from './hunt.js';
import { createGun, gunPicture } from './hunt-guns.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const H = 1 / 120;
const de = (n, d = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: d });

export function createHuntMode({ scene, camera, world, audio, spray, $, popup, vib, touch, onPause }) {
  const opt = loadHunt();
  let on = false, S = null;
  // ---------- Waffe vor der Kamera (eigene kleine Szene)
  const gScene = new THREE.Scene(), gCam = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
  const hemi = new THREE.HemisphereLight(0xfff0dc, 0x8a6a45, 1.25), gSun = new THREE.DirectionalLight(0xfff0d8, 2.6); gScene.add(hemi, gSun, gSun.target, gCam);
  const guns = {};
  const gunOf = (id) => guns[id] ?? (guns[id] = (() => { const g = createGun(id); g.root.visible = false; gScene.add(g.root); return g; })());
  // ---------- Effekte in der Welt: Kugelspur, Geisterfunken, Hut und Sack
  const tracer = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  tracer.visible = false; tracer.layers.set(1); scene.add(tracer);
  const NSP = 160, spPos = new Float32Array(NSP * 3), spVel = new Float32Array(NSP * 3), spLife = new Float32Array(NSP);
  const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: 0x86dcff, size: 0.55, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  sparks.frustumCulled = false; sparks.visible = false; sparks.layers.set(1); scene.add(sparks);
  const ghostSmoke = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3)), new THREE.PointsMaterial({ color: 0x2a4a70, size: 2.4, transparent: true, opacity: 0.5, depthWrite: false }));
  ghostSmoke.frustumCulled = false; ghostSmoke.visible = false; ghostSmoke.layers.set(1); scene.add(ghostSmoke);
  // Geisterblitz: kurzer blauer Lichtball beim Treffer (gut sichtbar auch auf 400 m)
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x2f7fd8, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  glow.visible = false; glow.layers.set(1); scene.add(glow);
  const hat = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.9 }); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.025, 20), m), c = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 16), m); c.position.y = 0.09; hat.add(b, c); hat.traverse((o) => { o.castShadow = true; }); }
  hat.visible = false; scene.add(hat);
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshStandardMaterial({ color: 0x9c8460, roughness: 1 })); sack.scale.set(1, 0.8, 0.9); sack.castShadow = true; sack.visible = false; scene.add(sack);
  const props = { hat: { m: hat, v: new THREE.Vector3(), w: 0, t: 9 }, sack: { m: sack, v: new THREE.Vector3(), w: 0, t: 9 } };
  function burst(x, y, z, vx, vz) {
    for (let i = 0; i < NSP; i++) { const a = Math.random() * 6.28, b = Math.acos(Math.random() * 2 - 1), s = 2 + Math.random() * 7; spPos.set([x + (Math.random() - 0.5) * 0.5, y + Math.random() * 1.7 - 0.8, z + (Math.random() - 0.5) * 0.5], i * 3); spVel.set([Math.sin(b) * Math.cos(a) * s + vx * 0.6, Math.abs(Math.cos(b)) * s * 0.8 + 1, Math.sin(b) * Math.sin(a) * s + vz * 0.6], i * 3); spLife[i] = 1.2 + Math.random() * 0.9; }
    const gp = ghostSmoke.geometry.attributes.position; for (let i = 0; i < 40; i++) gp.setXYZ(i, x + (Math.random() - 0.5) * 1.2, y + Math.random() * 1.8 - 0.7, z + (Math.random() - 0.5) * 1.2); gp.needsUpdate = true;
    sparks.visible = true; ghostSmoke.visible = true; sparks.material.opacity = 1; ghostSmoke.material.opacity = 0.55; S.fxT = 0; glow.position.set(x, y, z); glow.visible = true;
  }
  function throwProp(k, x, y, z, vx, vy, vz) { const p = props[k]; p.m.position.set(x, y, z); p.v.set(vx, vy, vz); p.w = (Math.random() - 0.5) * 14; p.t = 0; p.m.visible = true; p.m.rotation.set(0, Math.random() * 6, 0); }
  function fxStep(dt) {
    if (!S) return;
    if (sparks.visible) {
      S.fxT += dt; let alive = 0;
      for (let i = 0; i < NSP; i++) { if (spLife[i] <= 0) continue; spLife[i] -= dt; alive++; spVel[i * 3 + 1] += 1.2 * dt - spVel[i * 3 + 1] * 0.8 * dt; spVel[i * 3] *= 1 - dt * 1.2; spVel[i * 3 + 2] *= 1 - dt * 1.2; spPos[i * 3] += spVel[i * 3] * dt; spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt; spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt; }
      spGeo.attributes.position.needsUpdate = true; sparks.material.opacity = Math.max(0, 1 - S.fxT / 2);
      if (glow.visible) { const q = S.fxT / 0.5; glow.scale.setScalar(0.4 + q * 1.3); glow.material.opacity = 0.6 * (1 - q) * (1 - q); if (q >= 1) glow.visible = false; }
      const gp = ghostSmoke.geometry.attributes.position; for (let i = 0; i < 40; i++) gp.setY(i, gp.getY(i) + dt * 0.9); gp.needsUpdate = true; ghostSmoke.material.opacity = Math.max(0, 0.55 - S.fxT * 0.22);
      if (!alive || S.fxT > 2.6) { sparks.visible = false; ghostSmoke.visible = false; }
    }
    for (const p of Object.values(props)) {
      if (p.t > 30) continue; p.t += dt; const m = p.m, gy = T.heightAt(m.position.x, m.position.z) + (p === props.sack ? 0.22 : 0.02);
      if (m.position.y > gy || p.v.y > 0) { p.v.y -= 9.81 * dt * (p === props.hat ? 0.55 : 1); p.v.multiplyScalar(1 - dt * (p === props.hat ? 1.2 : 0.2)); m.position.addScaledVector(p.v, dt); m.rotation.x += p.w * dt * 0.3; m.rotation.y += p.w * dt; if (m.position.y < gy) { m.position.y = gy; p.v.y = Math.abs(p.v.y) * 0.25; p.v.x *= 0.5; p.v.z *= 0.5; p.w *= 0.4; if (Math.abs(p.v.y) < 0.6) p.v.set(0, 0, 0); } }
    }
  }

  // ---------- Bedienung: Maus (Ziehen oder Zeiger fangen), Tasten, Touch-Knöpfe
  const keys = {};
  const hud = () => $('huntHud');
  let drag = null, pinch = null; const touches = new Map();
  function aimBy(dx, dy) { if (!S) return; const k = (S.fov / 62) * 0.0024 * (S.near ? ASSIST.slow : 1); S.yaw -= dx * k; S.pitch = clamp(S.pitch - dy * k, -0.75, 0.45); }
  function bind() {
    const el = hud(); if (!el || el.dataset.bound) return; el.dataset.bound = '1';
    const btn = (id, down, up) => { const b = $(id); if (!b) return; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); down(); }); if (up) for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, (e) => { e.stopPropagation(); up(); }); };
    btn('hhFire', () => fire()); btn('hhScope', () => setScope(!S?.scoped)); btn('hhZoom', () => zoomCycle()); btn('hhBreath', () => breath(true), () => breath(false));
    btn('hhPause', () => onPause?.());
    el.addEventListener('pointerdown', (e) => {
      if (!S || e.target.closest('button')) return;
      if (e.pointerType === 'mouse') {
        if (e.button === 2) { setScope(!S.scoped); return; }
        if (e.button === 0) { if (document.pointerLockElement !== el && el.requestPointerLock && !S.noLock) { try { el.requestPointerLock()?.catch?.(() => { S.noLock = true; }); } catch { S.noLock = true; } if (!S.locked) { S.locked = true; return; } } fire(); }
        return;
      }
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: S.zoom }; drag = null; if (!S.scoped) setScope(true); }
      else if (touches.size === 1) drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointermove', (e) => {
      if (!S) return;
      if (e.pointerType === 'mouse') { if (document.pointerLockElement === el || e.buttons) aimBy(e.movementX, e.movementY); return; }
      if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && touches.size >= 2) { const [a, b] = [...touches.values()]; setZoom(pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0); return; }
      if (drag && e.pointerId === drag.id) { aimBy((e.clientX - drag.x) * 1.4, (e.clientY - drag.y) * 1.4); drag.x = e.clientX; drag.y = e.clientY; }
    });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; if (drag && e.pointerId === drag.id) drag = null; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { if (S && document.pointerLockElement === el) S.hadLock = true; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (!S) return; if (!S.scoped) setScope(true); setZoom(S.zoom * 1.13 ** (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
    addEventListener('keydown', (e) => {
      if (!S || !api.active) return; keys[e.code] = true;
      if (e.code === 'KeyE' || e.code === 'KeyQ') setScope(!S.scoped);
      else if (e.code === 'KeyR') reload();
      else if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) breath(true);
      else if (e.code === 'Enter' || e.code === 'KeyF') fire();
      else if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.code === 'BracketRight') setZoom(S.zoom * 1.25);
      else if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.code === 'Slash') setZoom(S.zoom / 1.25);
      else if (e.code === 'KeyZ') zoomCycle();
    });
    addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') breath(false); });
  }

  // ---------- Handlungen
  function setScope(v) { if (!S || S.over) return; if (S.scoped === v) return; S.scoped = v; audio.scope?.(v); if (!v) breath(false); }
  // Zoom stufenlos zwischen kleinster und größter Vergrößerung; der Knopf springt zur nächsten Stufe und danach wieder zur ersten
  function setZoom(z) { if (!S) return; const Z = S.W.zoom; S.zoom = clamp(z, Z[0], Z[Z.length - 1]); S.zoomShow = 1.2; }
  function zoomCycle() { if (!S) return; if (!S.scoped) { setScope(true); return; } const Z = S.W.zoom, nx = Z.find((v) => v > S.zoom + 0.3); setZoom(nx ?? Z[0]); }
  function breath(v) {
    if (!S) return; const B = S.breath;
    if (v && !B.hold && B.out <= 0 && B.air > 0.15) { B.hold = true; audio.breath?.(true); }
    else if (!v && B.hold) { B.hold = false; audio.breath?.(false); }
  }
  function reload() { if (!S || S.reloadT > 0 || S.mag >= Math.min(S.W.mag, S.shots) || S.shots <= S.mag) return; S.reloadT = S.W.reload; S.gun.reload(S.W.reload); audio.reload?.(); S.msg = S.W.ammo ? 'Spannen' : 'Nachladen'; }
  const tv = new THREE.Vector3();
  function fire() {
    if (!S || S.over) return;
    if (S.cycleT > 0 || S.reloadT > 0) return;
    if (S.shots <= 0) { S.msg = `Keine ${S.W.ammo ?? 'Kugeln'} mehr`; audio.miss(); return; }
    if (S.mag <= 0) { reload(); return; }
    S.shots--; S.mag--; S.fired++; S.passShots++;
    camera.getWorldDirection(tv);
    const o = { x: camera.position.x + tv.x * 0.6, y: camera.position.y + tv.y * 0.6, z: camera.position.z + tv.z * 0.6 };
    // leise Zielhilfe beim Abdrücken: liegt das Absehen nah am richtigen Vorhaltepunkt, wird der Schuss ein Stück dorthin gelenkt
    if (S.state === 'ride' && !S.hidden && S.scopeK > 0.5) {
      const L = leadPoint(o, S.P, S.W, S.wind, S.drop), dx = L.x - o.x, dy = L.y - o.y, dz = L.z - o.z, n = Math.hypot(dx, dy, dz);
      const err = Math.acos(clamp((tv.x * dx + tv.y * dy + tv.z * dz) / n, -1, 1)), cone = ASSIST.cone * 1.4 * (1 + L.t) / Math.max(30, L.d);
      if (err < cone) { const k = ASSIST.bend * (err < cone * 0.55 ? 1 : 1 - (err / cone - 0.55) / 0.45); tv.set(tv.x + (dx / n - tv.x) * k, tv.y + (dy / n - tv.y) * k, tv.z + (dz / n - tv.z) * k).normalize(); }
    }
    const b = makeBullet(o, tv, S.W, S.zero); b.min = 1e9; S.bullets.push(b); S.lastB = b;
    audio.shot?.(S.W.loud); vib(S.W.loud > 1 ? [30, 20, 40] : 20);
    S.gun.fire(S.W.loud > 1 ? 1.6 : S.W.loud < 0.5 ? 0.5 : 1);
    S.kick += S.W.kick; S.shake = S.W.loud > 1 ? 0.6 : 0.2;
    if (S.W.bolt) { S.cycleT = S.W.cycle; setTimeout(() => { if (S && S.shots > 0) { S.gun.cycle(Math.min(0.75, S.W.cycle * 0.5)); audio.bolt?.(S.W.loud > 1); } }, 260); }
    else { S.cycleT = S.W.cycle; }
    if (S.mag <= 0 && S.shots > 0) setTimeout(() => reload(), S.W.bolt ? 900 : 300);
    // laute Waffe: er hört den Knall (mit Schallverzug) und wird vorsichtig
    if (S.W.loud > 0.5 && S.state === 'ride') { const d = Math.hypot(S.P.x - camera.position.x, S.P.z - camera.position.z); S.heardT = d / 343 + 0.3; }
  }

  // ---------- Runde
  const pathOf = () => T.pathById(S.spot.path);
  function startPass() {
    S.pass++; S.state = 'ride'; S.passShots = 0; S.hidden = false; S.B.laneT = null; S.reactT = 0; S.jumpT = 0; S.tuckT = 0; S.stuckT = 0;
    S.P.placeAt(T.pose(pathOf(), S.spot.s0), 13); S.P.events.length = 0;
    S.whT = 1.2 + Math.random() * 1.5; props.hat.t = 99; props.sack.t = 99; hat.visible = false; sack.visible = false;
    popup(`Durchgang ${S.pass} von ${ROUND.passes}`, S.pass === 1 ? 'Er kommt. Hör auf seinen Pfiff.' : 'Er ist wieder da', 'zone');
  }
  function endPass(why) {
    S.state = 'wait'; S.waitT = ROUND.gap + (why === 'hit' ? 1 : 0);
    if (why === 'gone') { popup('Entkommen', 'Er ist durch', 'bad'); const d = Math.hypot(S.P.x - camera.position.x, S.P.z - camera.position.z); audio.laugh?.({ near: d < 140, pan: panTo(S.P) }); S.hidden = true; }
  }
  function panTo(P) { const dx = P.x - camera.position.x, dz = P.z - camera.position.z, d = Math.hypot(dx, dz) || 1, y = camera.rotation.y; return clamp((dx * Math.cos(y) - dz * Math.sin(y)) / d, -1, 1); }
  function onHit(b, h) {
    const P = S.P, dist = Math.hypot(h.at.x - S.sp.x, h.at.y - S.sp.eye, h.at.z - S.sp.z);
    const r = hitScore({ dist, part: h.part, air: !P.ground, speed: P.speed, first: S.passShots === 1, bonus: S.W.bonus ?? 1 });
    S.score += r.pts; S.hits++; S.far = Math.max(S.far, dist); S.hitMark = 0.5; S.slowT = 0.9;
    burst(P.x, P.y + 1, P.z, P.vx, P.vz);
    throwProp('hat', P.x, P.y + 1.7, P.z, P.vx * 0.4 + b.vx * 0.004, h.part === 'hat' ? 5.5 : 2.5, P.vz * 0.4 + b.vz * 0.004);
    throwProp('sack', P.x + 0.3, P.y + 1.1, P.z, P.vx * 0.7, 1.2, P.vz * 0.7);
    S.hidden = true; audio.impact?.(b.t + dist / 343, 'hit', 0.22); vib([20, 40, 60]);
    popup(h.part === 'hat' ? 'Hutschuss!' : 'Treffer!', `${de(Math.round(dist))} m · +${de(r.pts)}${r.tags.length ? ` · ${r.tags.join(' · ')}` : ''}`, 'big', { text: 'Geist getroffen', cls: 'perfekt' });
    endPass('hit');
  }
  function react(side) {
    if (S.state !== 'ride' || S.reactT > 0) return;
    S.reactT = 2.6; S.B.laneT = clamp((side || (Math.random() < 0.5 ? -1 : 1)) * 0.55, -0.6, 0.6); if (S.P.ground) S.jumpT = 0.22; S.tuckT = 3;
    const d = Math.hypot(S.P.x - camera.position.x, S.P.z - camera.position.z); setTimeout(() => { if (S && S.state === 'ride') audio.laugh?.({ near: d < 140, pan: panTo(S.P) }); }, 350);
    S.msg = 'Knapp vorbei, er weicht aus';
  }
  function impact(b, kind) {
    b.alive = false; const d = Math.hypot(b.x - S.sp.x, b.z - S.sp.z);
    if (kind === 'sand') spray.emit(b.x, b.y + 0.15, b.z, b.vx * 0.002, 3.5, b.vz * 0.002, 1.6, 34, 1.5, 1.3);
    else spray.emit(b.x, b.y, b.z, 0, 2, 0, 1, 16, 0.8, 0.8);
    audio.impact?.(b.t + d / 343, kind === 'sand' ? 'sand' : 'rock', clamp(0.25 - d / 2000, 0.05, 0.2));
    // knapp vorbei? (an der Kugelbahn gemessen und am Einschlagort) dann weicht er aus, falls er den Schuss hört
    if (S.state === 'ride' && !S.hidden) { const near = Math.min(b.min, Math.hypot(b.x - S.P.x, b.y - S.P.y, b.z - S.P.z)); if (near < 7 && (S.W.loud > 0.5 || near < 2)) react(Math.sign((b.x - S.P.x) * -1) || 1); else if (near < 7) S.msg = 'Knapp vorbei'; }
  }
  function stepWorld(h) {
    const P = S.P;
    if (S.state === 'ride') {
      const o = botInput(P, S.B, LEVELS.schwer, S.t, S.out);
      if (S.jumpT > 0) { S.jumpT -= h; o.jump = true; o.hold = true; }
      if (S.tuckT > 0) { S.tuckT -= h; o.tuck = true; }
      P.step(h, o, world);
      for (const e of P.events.splice(0)) { if (e.t === 'crash') { S.msg = 'Er ist gestürzt'; } else if (e.t === 'respawn') P.respawn(); }
      if (S.reactT > 0 && (S.reactT -= h) <= 0) S.B.laneT = null;
      if (P.ground && P.crash <= 0 && P.speed < 1.5) { if ((S.stuckT += h) > 2.5) { S.stuckT = 0; P.respawn(); } } else S.stuckT = 0;
      if (-P.z > S.spot.s1) endPass('gone');
    }
    for (const b of S.bullets) {
      if (!b.alive) continue;
      for (let k = 0; k < 2 && b.alive; k++) {
        stepBullet(b, S.W, S.wind, h / 2);
        if (S.state === 'ride' && !S.hidden) { const hit = hitTest(b, P, ASSIST.hit); if (hit) { b.alive = false; onHit(b, hit); break; } b.min = Math.min(b.min, passDist(b, P)); }
        if (b.y < T.heightAt(b.x, b.z)) { impact(b, 'sand'); break; }
        if (world.colliders(b.x, b.z).some((c) => c.kind !== 'wasser' && Math.hypot(c.x - b.x, c.z - b.z) < c.r && b.y < c.top)) { impact(b, 'rock'); break; }
        if (b.t > 4) b.alive = false;
      }
    }
    S.bullets = S.bullets.filter((b) => b.alive);
  }

  // ---------- Entfernungsmesser: Strahl ins Gelände (oder auf ihn)
  function rangeAt() {
    camera.getWorldDirection(tv); const o = camera.position, P = S.P;
    for (let d = 4; d < 1200; d += d < 200 ? 1.5 : 3) {
      const x = o.x + tv.x * d, y = o.y + tv.y * d, z = o.z + tv.z * d;
      if (S.state === 'ride' && !S.hidden && Math.hypot(x - P.x, z - P.z) < 0.6 && y > P.y && y < P.y + 1.9) return { d, him: true };
      if (y < T.heightAt(x, z)) return { d, him: false };
    }
    return null;
  }

  // ---------- Anzeige: Zielfernrohr, Absehen, Wind, Atem (Canvas), Zahlen (HTML)
  function overlay(dt) {
    const cv = $('huntCv'); if (!cv) return; const g = cv.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 1.5);
    const W = Math.round(innerWidth * dpr), Hh = Math.round(innerHeight * dpr); if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
    g.clearRect(0, 0, W, Hh); const cx = W / 2, cy = Hh / 2, k = S.scopeK, u = dpr;
    const mil = (Hh / 2) / Math.tan((camera.fov * Math.PI / 180) / 2) * 0.001;
    if (k > 0.02) {
      const R = Math.min(W, Hh) * 0.47 * (0.75 + 0.25 * k), ox = cx + S.par.x * R * 0.25, oy = cy + S.par.y * R * 0.25;
      g.save(); g.globalAlpha = clamp(k * 1.4, 0, 1);
      g.fillStyle = '#000'; g.beginPath(); g.rect(0, 0, W, Hh); g.arc(ox, oy, R, 0, Math.PI * 2, true); g.fill();
      const gr = g.createRadialGradient(ox, oy, R * 0.78, ox, oy, R); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.85, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0.95)'); g.fillStyle = gr; g.beginPath(); g.arc(ox, oy, R, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(ox, oy, R, 0, Math.PI * 2); g.clip();
      // Absehen (erste Bildebene: wächst mit dem Zoom), Striche in Milliradiant zum Vorhalten und für den Fall der Kugel
      g.strokeStyle = 'rgba(10,10,10,0.92)'; g.fillStyle = 'rgba(10,10,10,0.92)'; g.lineWidth = 1.3 * u;
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      g.lineWidth = 5 * u; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1]]) { g.moveTo(cx + a * R * 0.55, cy + b * R * 0.55); g.lineTo(cx + a * R, cy + b * R); } g.moveTo(cx, cy - R * 0.55); g.lineTo(cx, cy - R); g.stroke();
      g.lineWidth = 1.2 * u; g.font = `${10 * u}px -apple-system, Helvetica, Arial, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
      for (let i = 1; i <= 12; i++) {
        const p = i * mil; if (p > R * 0.54) break; const L = (i % 5 ? 4 : 8) * u;
        g.beginPath(); g.moveTo(cx + p, cy - L); g.lineTo(cx + p, cy + L); g.moveTo(cx - p, cy - L); g.lineTo(cx - p, cy + L); g.moveTo(cx - L, cy + p); g.lineTo(cx + L, cy + p); g.moveTo(cx - L * 0.6, cy - p); g.lineTo(cx + L * 0.6, cy - p); g.stroke();
        if (i % 2 === 0 && mil > 9 * u) g.fillText(String(i), cx + 9 * u, cy + p);
      }
      // beleuchteter Mittelpunkt
      g.fillStyle = 'rgba(255,40,30,0.95)'; g.beginPath(); g.arc(cx, cy, 1.8 * u, 0, Math.PI * 2); g.fill();
      g.restore();
      // Werte am Rand des Glases
      g.save(); g.globalAlpha = clamp(k * 1.4, 0, 1); g.fillStyle = 'rgba(255,240,215,0.92)'; g.font = `600 ${13 * u}px -apple-system, Helvetica, Arial, sans-serif`; g.textAlign = 'center';
      const rg = S.range; g.fillText(rg ? `${de(Math.round(rg.d))} m${rg.him ? '  ·  ER' : ''}` : '– – – m', cx, oy + R + 22 * u > Hh - 8 * u ? oy + R - 26 * u : oy + R + 22 * u);
      g.textAlign = 'center'; g.font = `600 ${(S.zoomShow > 0 ? 17 : 13) * u}px -apple-system, Helvetica, Arial, sans-serif`; g.fillText(`${de(S.zoom, S.zoom % 1 ? 1 : 0)}×`, ox, oy - R + 26 * u);
      g.restore();
      // Atem: Bogen links im Glas
      const B = S.breath, a0 = Math.PI * 0.78, a1 = Math.PI * 1.22;
      g.save(); g.globalAlpha = clamp(k * 1.4, 0, 1); g.lineWidth = 4 * u; g.lineCap = 'round';
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(ox, oy, R - 14 * u, a0, a1); g.stroke();
      g.strokeStyle = B.out > 0 ? 'rgba(255,90,70,0.9)' : B.hold ? 'rgba(140,220,255,0.95)' : 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(ox, oy, R - 14 * u, a1 - (a1 - a0) * B.air, a1); g.stroke();
      g.restore();
    } else {
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1 * u; g.beginPath(); g.arc(cx, cy, 2.2 * u, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    // Trefferkreuz
    if (S.hitMark > 0) { S.hitMark -= dt; const a = clamp(S.hitMark * 3, 0, 1), r0 = 8 * u, r1 = 18 * u; g.strokeStyle = `rgba(140,225,255,${a})`; g.lineWidth = 2.5 * u; g.beginPath(); for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.moveTo(cx + sx * r0, cy + sy * r0); g.lineTo(cx + sx * r1, cy + sy * r1); } g.stroke(); }
    // Wind: Pfeil relativ zur Blickrichtung (unten links)
    { const x = 54 * u, y = Hh - (touch ? 150 : 64) * u, rel = Math.atan2(S.wind.z, S.wind.x) + camera.rotation.y;   // Bildschirm: rechts = +x, oben = vorn
      g.save(); g.translate(x, y); g.fillStyle = 'rgba(20,22,28,0.55)'; g.beginPath(); g.arc(0, 0, 30 * u, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1 * u; g.beginPath(); g.arc(0, 0, 30 * u, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(0, -27 * u); g.lineTo(-3 * u, -21 * u); g.lineTo(3 * u, -21 * u); g.fill();
      if (S.wind.v > 0.2) { g.rotate(rel + Math.PI / 2); g.strokeStyle = '#ffd38a'; g.fillStyle = '#ffd38a'; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(0, 16 * u); g.lineTo(0, -12 * u); g.stroke(); g.beginPath(); g.moveTo(0, -19 * u); g.lineTo(-7 * u, -9 * u); g.lineTo(7 * u, -9 * u); g.fill(); }
      g.restore(); g.fillStyle = 'rgba(255,245,225,0.95)'; g.font = `600 ${12 * u}px -apple-system, Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.fillText(`Wind ${de(S.wind.v, 1)} m/s`, x, y + 46 * u);
    }
  }
  function hudText() {
    const set = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; };
    set('hhScore', de(S.score)); set('hhPass', `Durchgang ${Math.max(1, S.pass)}/${ROUND.passes} · Treffer ${S.hits}`);
    const am = $('hhAmmo'); if (am) { const key = `${S.mag}/${S.shots}/${S.reloadT > 0}`; if (am.dataset.k !== key) { am.dataset.k = key; am.innerHTML = `<div class="hh-mag">${Array.from({ length: Math.min(S.W.mag, 10) }, (_, i) => `<i class="${i < S.mag ? 'on' : ''}"></i>`).join('')}</div><span>${S.reloadT > 0 ? (S.W.ammo ? 'Spannen …' : 'Nachladen …') : `${S.shots} ${S.W.ammo ?? 'Kugeln'}`} · ${S.W.name}</span>`; } }
    if (S.msgT == null || S.msg !== S.msgL) { S.msgL = S.msg; S.msgT = 2.2; set('hhStatus', S.msg || ''); }
  }

  const api = {
    get on() { return on; }, set on(v) { on = !!v; },
    get active() { return !!S; },
    get dbg() { return S; },
    fire: () => fire(),
    get hidden() { return !S || S.hidden; },
    get scoped() { return !!S && S.scopeK > 0.6; },
    /** Menü: Liegeplatz und Waffe wählen */
    menu() {
      const row = $('huntRow'); if (!row) return;
      const bars = { duna7: [4, 3, 4, 1], sirocco: [5, 5, 5, 0], halcon: [2, 1, 2, 5], tormenta: [3, 3, 2, 1], centella: [2, 2, 3, 2], ballesta: [1, 1, 3, 5] }, names = ['Reichweite', 'Windfest', 'Ruhe', 'Leise'];
      row.innerHTML = `<div class="mn-set"><span>Liegeplatz</span><div class="seg">${Object.entries(SPOTS).map(([k, s]) => `<button data-hs="${k}">${s.short}</button>`).join('')}</div></div>
        <div class="hunt-spot" id="huntSpot"></div>
        <div class="hunt-guns">${Object.entries(WEAPONS).map(([k, w]) => `<button class="hunt-gun" data-hw="${k}"><img class="hg-pic" data-pic="${k}" alt=""><b>${w.name}</b><small>${w.type}</small><div class="hg-bars">${names.map((n, i) => `<div><span>${n}</span><i style="--v:${bars[k][i] / 5}"></i></div>`).join('')}</div><span class="hg-bonus">Punkte ×${de(w.bonus ?? 1, 2).replace(/,?0+$/, '')}</span></button>`).join('')}</div>
        <div class="race-best" id="huntBest"></div>`;
      const sync = () => {
        row.querySelectorAll('[data-hs]').forEach((b) => b.classList.toggle('on', b.dataset.hs === opt.spot));
        row.querySelectorAll('[data-hw]').forEach((b) => b.classList.toggle('on', b.dataset.hw === opt.weapon));
        $('huntSpot').innerHTML = `<b>${SPOTS[opt.spot].name}:</b> ${SPOTS[opt.spot].sub}. <b>${WEAPONS[opt.weapon].name}:</b> ${WEAPONS[opt.weapon].sub}.`;
        const b = opt.best[`${opt.spot}-${opt.weapon}`]; $('huntBest').textContent = b ? `Bestwert hier: ${de(b)} Punkte${opt.far ? ` · weitester Treffer ${de(Math.round(opt.far))} m` : ''}` : (opt.far ? `Weitester Treffer: ${de(Math.round(opt.far))} m` : '');
        saveHunt(opt);
      };
      row.querySelectorAll('[data-hs]').forEach((b) => b.addEventListener('click', () => { opt.spot = b.dataset.hs; sync(); }));
      row.querySelectorAll('[data-hw]').forEach((b) => b.addEventListener('click', () => { opt.weapon = b.dataset.hw; sync(); }));
      sync();
    },
    /** Bilder der Waffen für die Auswahl (einmal, sobald der Modus gewählt wird) */
    pictures(renderer) {
      if (api._pics) return; api._pics = true;
      for (const id of Object.keys(WEAPONS)) { try { const url = gunPicture(renderer, id, scene.environment); document.querySelectorAll(`[data-pic="${id}"]`).forEach((im) => { im.src = url; }); } catch { /* ohne Bild */ } }
    },
    /** neue Jagd: P ist die Fahrphysik von El Silbón (wird vom Computer gesteuert) */
    begin(P) {
      bind();
      const spot = SPOTS[opt.spot], W = WEAPONS[opt.weapon], sp = spotPos(opt.spot), gun = gunOf(opt.weapon), z0 = zeroAngle(W), dropT = [];
      for (let d = 0; d <= 600; d += 20) dropT.push(dropAt(W, Math.max(1, d), z0));
      const drop = (d) => { const i = clamp(d / 20, 0, dropT.length - 1.001), j = Math.floor(i), f = i - j, a = dropT[j], b = dropT[j + 1]; return { drop: a.drop + (b.drop - a.drop) * f, t: a.t + (b.t - a.t) * f }; };
      for (const g of Object.values(guns)) g.root.visible = g === gun;
      S = { spot, W, sp, gun, P, drop, zero: z0, wind: makeWind(), shots: ROUND.shots, mag: W.mag, fired: 0, passShots: 0, cycleT: 0, reloadT: 0, pass: 0, state: 'wait', waitT: 1.6, hits: 0, score: 0, far: 0,
        bullets: [], yaw: sp.yaw, pitch: Math.atan2(sp.lookY - sp.eye, 300) * 0.8, scoped: false, scopeK: 0, zoom: W.zoom[0], zoomShow: 0, near: false, fov: 62, breath: { hold: false, air: 1, out: 0, hb: 0 }, swayT: Math.random() * 50, kick: 0, shake: 0, par: { x: 0, y: 0 },
        B: { route: [[spot.path, -1e9, 1e9]], lane: 0, look: 1, wobble: 0.7, err: 0.5, padSeek: 0, laneT: null }, out: {}, t: 0, whT: 3, hidden: true, slowT: 0, hitMark: 0, msg: '', range: null, rangeT: 0, acc: 0, fxT: 9, heardT: 0, endT: 0 };
      P.placeAt(T.pose(pathOf(), spot.s0), 0.1);
      hud().hidden = false; $('hhPad').hidden = !touch; $('hhHint').hidden = false;
      $('hhHint').textContent = touch ? 'Finger ziehen: zielen · Zwei Finger auseinander: Zoom' : 'Maus: zielen · Rechtsklick oder E: Zielfernrohr · Klick: Schuss · Shift halten: Atem anhalten · Mausrad: Zoom stufenlos';
      if (touch) setTimeout(() => { if (S) $('hhHint').hidden = true; }, 9000);
      popup('Geisterjagd', `${spot.name} · ${W.name} · Wind ${de(S.wind.v, 1)} m/s`, 'big');
      world.prime(sp.x, sp.z);
    },
    stop() { if (!S) return; S.hadLock = false; S = null; hud().hidden = true; tracer.visible = false; sparks.visible = false; ghostSmoke.visible = false; hat.visible = false; sack.visible = false; glow.visible = false; if (document.pointerLockElement) document.exitPointerLock?.(); for (const g of Object.values(guns)) g.root.visible = false; },
    pauseLock() { if (S) S.hadLock = false; if (document.pointerLockElement) document.exitPointerLock?.(); },
    get lockWanted() { return !!S && !S.over && !!S.hadLock; },
    /** ein Bild: Eingaben, Atem, Wackeln, Physik von Kugeln und Fahrer, Kamera, Anzeige. Gibt 'over' am Ende zurück */
    frame(dt) {
      const P = S.P, sdt = dt * (S.slowT > 0 ? 0.3 : 1); S.slowT -= dt; S.t += sdt;
      // Tasten zum Zielen (auch ohne Maus)
      const ks = (S.fov / 62) * 0.9 * dt; if (keys.ArrowLeft || keys.KeyA) S.yaw += ks; if (keys.ArrowRight || keys.KeyD) S.yaw -= ks; if (keys.ArrowUp || keys.KeyW) S.pitch = clamp(S.pitch + ks, -0.75, 0.45); if (keys.ArrowDown || keys.KeyS) S.pitch = clamp(S.pitch - ks, -0.75, 0.45);
      // Atem: Anhalten beruhigt das Glas, aber nur ein paar Sekunden; danach zittert es, bis die Luft wieder da ist
      const B = S.breath;
      if (B.hold) { B.air -= dt / 4.5; if (B.air <= 0) { B.air = 0; B.hold = false; B.out = 2.2; audio.breath?.(false); S.msg = 'Luft weg'; } if (B.air < 0.35 && (B.hb -= dt) <= 0) { B.hb = 0.75; audio.heart?.(0.12); } }
      else { if (B.out > 0) B.out -= dt; B.air = Math.min(1, B.air + dt / (B.out > 0 ? 6 : 2.6)); }
      // leise Zielhilfe: im Zielfernrohr nahe am Vorhaltepunkt wird das Zielen langsamer, das Glas ruhiger und es zieht sanft dorthin
      S.near = false;
      if (S.scopeK > 0.6 && S.state === 'ride' && !S.hidden) {
        const L = leadPoint(camera.position, P, S.W, S.wind, S.drop), dx = L.x - camera.position.x, dz = L.z - camera.position.z, hd = Math.hypot(dx, dz);
        const wy = Math.atan2(-dx, -dz), wp = Math.atan2(L.y - camera.position.y, hd);
        let ey = wy - S.yaw; ey = Math.atan2(Math.sin(ey), Math.cos(ey)); const ep = wp - S.pitch, cone = ASSIST.cone * (1 + L.t) / Math.max(30, L.d);
        // mitführen: dreht er sich aus dem Bild, dreht das Glas einen Teil davon mit (wie eine ruhige Hand), dazu ein sanfter Zug zum Vorhaltepunkt
        const fy = S.lastWy == null ? 0 : Math.atan2(Math.sin(wy - S.lastWy), Math.cos(wy - S.lastWy)), fp = S.lastWp == null ? 0 : wp - S.lastWp; S.lastWy = wy; S.lastWp = wp;
        if (Math.hypot(ey, ep) < cone) { S.near = true; const k = Math.min(1, dt * ASSIST.pull) * (1 - Math.hypot(ey, ep) / cone * 0.5); S.yaw += ey * k + fy * ASSIST.follow; S.pitch += ep * k + fp * ASSIST.follow; }
      } else { S.lastWy = null; S.lastWp = null; }
      const hold = (B.hold ? 0.14 : B.out > 0 ? 2.3 : 1) * (S.near ? ASSIST.calm : 1);
      S.swayT += dt; const st = S.swayT, amp = 0.0019 * S.W.sway * hold * (S.scopeK > 0.5 ? 1 : 1.8);
      const sx = amp * (Math.sin(st * 0.83) * 0.6 + Math.sin(st * 1.97 + 1) * 0.3 + Math.sin(st * 3.7 + 2) * 0.12), sy = amp * (Math.sin(st * 1.13 + 2) * 0.5 + Math.sin(st * 2.61) * 0.25) + (B.hold ? 0 : 0.0011 * S.W.sway * Math.sin(st * Math.PI * 2 / 3.8));
      S.par.x += (sx * 420 - S.par.x) * Math.min(1, dt * 4); S.par.y += (sy * 420 - S.par.y) * Math.min(1, dt * 4);
      // Rückstoß klingt ab
      S.kick *= Math.exp(-dt * (S.W.loud > 1 ? 3.2 : 6)); S.shake = Math.max(0, S.shake - dt * 1.5);
      if (S.cycleT > 0) S.cycleT -= dt;
      if (S.reloadT > 0 && (S.reloadT -= dt) <= 0) { S.reloadT = 0; S.mag = Math.min(S.W.mag, S.shots); S.msg = ''; }
      // Physik
      S.acc += sdt; let n = 0; while (S.acc >= H && n < 8) { stepWorld(H); S.acc -= H; n++; }
      if (n >= 8) S.acc = 0;
      // Ablauf der Runde
      if (S.state === 'wait') {
        if ((S.waitT -= dt) <= 0) { if (S.pass >= ROUND.passes || (S.shots <= 0 && !S.bullets.length)) S.endT = S.endT || 0.01; else startPass(); }
      } else if (S.state === 'ride') {
        if ((S.whT -= dt) <= 0) { S.whT = 7 + Math.random() * 5; const d = Math.hypot(P.x - camera.position.x, P.z - camera.position.z), near = d < 140; audio.whistle?.(near ? { near: true, vol: 0.05 + Math.random() * 0.02, pan: panTo(P) } : { vol: 0.15 + Math.random() * 0.06, pan: panTo(P) }); }
        if (S.heardT > 0 && (S.heardT -= dt) <= 0 && S.reactT <= 0) { S.tuckT = 2.5; }
        if (S.shots <= 0 && !S.bullets.length && S.state === 'ride') { S.outT = (S.outT || 0) + dt; if (S.outT > 1.5) { S.outT = 0; endPass('gone'); S.pass = ROUND.passes; } }
      }
      if (S.endT > 0 && (S.endT += dt) > 0.6) return 'over';
      // Kamera: liegend, Blick über das Gewehr; im Glas enges Sichtfeld
      S.scopeK += ((S.scoped ? 1 : 0) - S.scopeK) * Math.min(1, dt * 11);
      if (S.zoomShow > 0) S.zoomShow -= dt; const fovW = S.scoped ? 40 / S.zoom : 62; S.fov += (fovW - S.fov) * Math.min(1, dt * (S.scoped ? 9 : 7));
      const jitter = S.shake * 0.01 * (Math.random() - 0.5);
      camera.position.set(S.sp.x, S.sp.eye + (B.hold ? 0 : Math.sin(st * Math.PI * 2 / 3.8) * 0.004), S.sp.z);
      camera.rotation.set(S.pitch + sy + S.kick + jitter, S.yaw + sx + jitter * 0.5, 0, 'YXZ');
      camera.fov = S.fov; camera.updateProjectionMatrix(); camera.userData.pitch = 0; camera.userData.roll = 0;
      world.update(P.x, P.z, 1, P.x - S.sp.x, P.z - S.sp.z, [[S.sp.x, S.sp.z]]);
      // Kugelspur (nur die letzte Kugel), Funken, Hut, Sack
      const lb = S.lastB; if (lb && lb.alive && lb.t > 0.03) { const L = clamp(Math.hypot(lb.vx, lb.vy, lb.vz) * 0.012, 1.5, 10); tracer.position.set(lb.x - lb.vx * 0.006, lb.y - lb.vy * 0.006, lb.z - lb.vz * 0.006); tracer.lookAt(lb.x, lb.y, lb.z); tracer.scale.set(0.07, 0.07, L); tracer.visible = true; } else tracer.visible = false;
      fxStep(sdt);
      if ((S.rangeT -= dt) <= 0) { S.rangeT = 0.12; S.range = rangeAt(); }
      if (S.msgT != null && (S.msgT -= dt) <= 0 && S.msg) S.msg = '';
      overlay(dt); hudText();
      return null;
    },
    /** Gewehr vor der Kamera zeichnen (nach der Welt, eigener Tiefenpuffer) */
    draw(renderer, sunK = 1) {
      if (!S || S.scopeK > 0.92) return;
      const g = S.gun, k = S.scopeK, y = -g.eyeY, z = -g.eyeZ;
      g.root.position.set(0.105 * (1 - k), -0.105 * (1 - k) + y, -0.34 + 0.27 * k + z);
      g.root.rotation.set(-0.02 * (1 - k) + S.par.y * 0.0015, 0.05 * (1 - k) + S.par.x * 0.002, -0.025 * (1 - k));
      g.update(1 / 60, { windX: S.wind.x });
      tv.copy(sunDir).applyQuaternion(camera.quaternion.clone().invert()); gSun.position.copy(tv).multiplyScalar(4); gSun.intensity = 0.4 + 2.4 * sunK; hemi.intensity = 0.55 + 0.75 * sunK;
      gScene.environment = scene.environment;
      gCam.aspect = camera.aspect; gCam.updateProjectionMatrix();
      renderer.clearDepth(); renderer.render(gScene, gCam);
    },
    /** Ergebnis der Jagd: Punkte, Treffer, weitester Schuss, Rang; Bestwerte speichern */
    finish() {
      const key = `${opt.spot}-${opt.weapon}`, old = opt.best[key] ?? 0, nb = S.score > old;
      if (nb) opt.best[key] = S.score; if (S.far > opt.far) opt.far = S.far; saveHunt(opt);
      const r = { score: S.score, hits: S.hits, shots: S.fired, far: S.far, rank: huntRank(S.score, S.hits), nb, old, spot: S.spot.name, weapon: S.W.name };
      S.over = true; S.hadLock = false; hud().hidden = true; tracer.visible = false; if (document.pointerLockElement) document.exitPointerLock?.(); return r;
    },
  };
  return api;
}
