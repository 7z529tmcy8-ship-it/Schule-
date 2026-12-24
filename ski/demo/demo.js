// WHITEOUT Tech Demo „Sahara Oasis“ – grafische Machbarkeitsstudie, vollständig getrennt vom Spiel.
// Zwei Profile: Extreme (MSAA, GTAO, Bloom, Farbkorrektur, Spiegelung im Wasser, feinstes Gelände, 4K-Schatten) und
// Optimized (direktes Rendern, gröberes Gelände, günstiges Wasser, kleinere Schatten). Messanzeige, Kameras, Tiefenschärfe.
import * as THREE from 'three';
import { EffectComposer } from './addons/postprocessing/EffectComposer.js';
import { RenderPass } from './addons/postprocessing/RenderPass.js';
import { GTAOPass } from './addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from './addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from './addons/postprocessing/BokehPass.js';
import { ShaderPass } from './addons/postprocessing/ShaderPass.js';
import { OutputPass } from './addons/postprocessing/OutputPass.js';
import { OrbitControls } from './addons/controls/OrbitControls.js';
import { H, normalAt, cl, sm, meshH, showH, NEARG } from './land.js';
import { SUN, terrainMesh, sandMaterial, buildRocks, buildRanges, buildSky, buildWater, buildClouds } from './scene.js';
import { WIND, buildPalms, buildPlants, buildKasbah, buildFootprints } from './props.js';
import { createRider } from './rider.js';
import { dotTex } from './tex.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xe6cfa8, 0.000105);
const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 30000);

// ---------- Licht: Sonne mit weichen Schatten, Himmelslicht aus der Umgebungskarte, schwaches Gegenlicht
const LR = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN).normalize(), LU = new THREE.Vector3().crossVectors(SUN, LR), SC = new THREE.Vector3();   // Lichtraum für das Einrasten der Schatten
const sun = new THREE.DirectionalLight(0xffe0b4, 3.3); sun.castShadow = true; sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xc6dcf4, 0xd9a061, 0.22));
buildSky(scene, renderer);

// ---------- Gelände in drei Stufen: Nahbereich (Fahrer), Oasenbecken, Weite; jede Stufe liegt unter der feineren
const inBox = (x, z, x0, x1, z0, z1, m) => sm(cl(Math.min(x - x0, x1 - x, z - z0, z1 - z) / m));
const NEAR = [-70, 70, -100, 40], MID = [-308, 332, -460, 180];
const sinkMid = (x, z) => 2.5 * inBox(x, z, NEAR[0] + 4, NEAR[1] - 4, NEAR[2] + 4, NEAR[3] - 4, 6);
const sinkFar = (x, z) => 6 * inBox(x, z, MID[0] + 12, MID[1] - 12, MID[2] + 12, MID[3] - 12, 20);
const matNear = sandMaterial(38, 0.36), matMid = sandMaterial(170, 0.24), matFar = sandMaterial(600, 0.14);
const T = {
  nearHi: terrainMesh(NEARG.size, NEARG.seg.hi, NEARG.cx, NEARG.cz, () => 0, matNear), nearLo: terrainMesh(NEARG.size, NEARG.seg.lo, NEARG.cx, NEARG.cz, () => 0, matNear),
  midHi: terrainMesh(640, 256, 12, -140, sinkMid, matMid), midLo: terrainMesh(640, 110, 12, -140, sinkMid, matMid),
  far: terrainMesh(7000, 220, 12, -900, sinkFar, matFar),
};
for (const m of Object.values(T)) scene.add(m);
T.far.receiveShadow = false;
const rocks = buildRocks(scene), ranges = buildRanges(scene), water = buildWater(scene), clouds = buildClouds(scene);
const palms = buildPalms(scene), kasbah = buildKasbah(scene);
// Fahrlinie: S-Kurven die Leeseite hinab
let nearSeg = NEARG.seg.hi;   // Raster des sichtbaren Nah-Geländes (Fahrer steht genau darauf)
const PATH_L = 36, pathAt = (t, o = {}) => { o.x = -1 + 4.4 * Math.sin(t / 5.3) + 1.2 * Math.sin(t / 2.1); o.z = 7 - t; o.y = meshH(o.x, o.z, nearSeg); return o; };
const avoid = (x, z) => { if (z < 10 && z > -32 && Math.abs(x - pathAt(7 - z).x) < 3.5) return true; return false; };
const plants = buildPlants(scene, avoid), prints = buildFootprints(scene);
const rider = createRider(scene);
void rocks; void ranges; void kasbah; void prints;

// ---------- Boardspur: vorberechnete Rinne entlang der Linie, wird hinter dem Fahrer aufgedeckt
const trail = (() => {
  const n = 700, pos = new Float32Array(n * 3 * 3), side = new Float32Array(n * 3), idx = [], q = {}, q2 = {};
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * PATH_L; pathAt(t, q); pathAt(t + 0.05, q2); const dx = q2.x - q.x, dz = q2.z - q.z, l = Math.hypot(dx, dz), rx = -dz / l, rz = dx / l;
    const curv = (pathAt(t + 1).x - 2 * q.x + pathAt(t - 1).x), w = 0.17 + Math.min(0.12, Math.abs(curv) * 0.25);   // in Kurven breiter (Board rutscht)
    for (let k = 0; k < 3; k++) { const o = (k - 1) * w, x = q.x + rx * o, z = q.z + rz * o; pos.set([x, showH(x, z) + 0.03, z], (i * 3 + k) * 3); side[i * 3 + k] = k - 1; }
    if (i) for (let k = 0; k < 2; k++) { const a = (i - 1) * 3 + k, b = a + 1, c = a + 3, d = a + 4; idx.push(a, c, b, b, c, d); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(side, 1)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    vertexShader: 'attribute float aS; varying float vS; varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vS = aS; vW = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: 'varying float vS; varying vec3 vW;\n#include <fog_pars_fragment>\nvoid main(){ float e = abs(vS); float rim = smoothstep(0.62, 0.92, e) * (1.0 - smoothstep(0.92, 1.0, e)); float wob = 0.8 + 0.2 * sin(vW.z * 3.1) * sin(vW.x * 2.3);\n vec3 dark = vec3(0.55, 0.36, 0.18), lit = vec3(1.0, 0.86, 0.62); vec3 c = mix(dark, lit, rim * 0.7);\n gl_FragColor = vec4(c, (0.28 * (1.0 - e) + 0.45 * rim) * wob);\n#include <fog_fragment>\n}' });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m);
  return { show(t) { const i = Math.floor(cl(t / PATH_L) * (n - 1)); g.setDrawRange(0, Math.max(0, i - 1) * 12); } };
})();

// ---------- Sandpartikel: Spray am Board und Verwehungen vom Dünenkamm
const sand = (() => {
  const N = 3000, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), size = new Float32Array(N);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aL', new THREE.BufferAttribute(life, 1)); g.setAttribute('aS', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTex: { value: dotTex() }, uScale: { value: 400 } }]),
    vertexShader: 'attribute float aL; attribute float aS; varying float vL; uniform float uScale;\n#include <fog_pars_vertex>\nvoid main(){ vL = aL; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aS * uScale / -mvPosition.z; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: 'uniform sampler2D uTex; varying float vL;\n#include <fog_pars_fragment>\nvoid main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vec3(0.93, 0.76, 0.52), t.a * min(1.0, vL * 2.0) * 0.55);\n#include <fog_fragment>\n}' });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  let head = 0, limit = N;
  const emit = (x, y, z, vx, vy, vz, s, lt, sp) => { const i = head; head = (head + 1) % limit; pos.set([x, y, z], i * 3); vel.set([vx + (Math.random() - 0.5) * sp, vy + Math.random() * sp * 0.6, vz + (Math.random() - 0.5) * sp], i * 3); max[i] = life[i] = lt * (0.6 + Math.random() * 0.6); size[i] = s * (0.5 + Math.random()); };
  return { mat, emit, setLimit(n) { limit = n; for (let i = n; i < N; i++) life[i] = 0; head = head % n; },
    update(dt) {
      for (let i = 0; i < limit; i++) { if (life[i] <= 0) continue; life[i] -= dt; const k = Math.exp(-1.6 * dt); vel[i * 3] = vel[i * 3] * k + 2.2 * dt; vel[i * 3 + 1] = vel[i * 3 + 1] * k - 1.2 * dt; vel[i * 3 + 2] *= k;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; const gh = H(pos[i * 3], pos[i * 3 + 2]); if (pos[i * 3 + 1] < gh) { pos[i * 3 + 1] = gh; vel[i * 3 + 1] = 0; } }
      g.attributes.position.needsUpdate = true; g.attributes.aL.needsUpdate = true; g.attributes.aS.needsUpdate = true;
    } };
})();

// ---------- Nachbearbeitung (nur Extreme)
const GradeShader = { uniforms: { tDiffuse: { value: null }, uSat: { value: 1.06 }, uCon: { value: 1.05 }, uVig: { value: 0.28 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uCon, uVig; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb; float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat); col = (col - 0.5) * uCon + 0.5;
      col += vec3(-0.012, 0.002, 0.018) * (1.0 - l) + vec3(0.018, 0.006, -0.014) * l;      // Schatten leicht kühl, Lichter warm
      float d = distance(vUv, vec2(0.5)); col *= 1.0 - uVig * smoothstep(0.38, 0.9, d);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a); }` };
let composer, gtao, bloom, bokeh, grade;
function buildComposer(w, h, pr) {
  composer?.dispose?.();
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt); composer.setPixelRatio(pr); composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  gtao = new GTAOPass(scene, camera, w, h); gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = 0.85;
  // AO nur für festes Gelände und Objekte: Himmel, Sprites, Partikel und durchsichtige Flächen nicht in den Normalen-Durchgang
  gtao.overrideVisibility = function () { const cache = this._visibilityCache; this.scene.traverse((o) => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO || (o.material && !Array.isArray(o.material) && o.material.transparent)) o.visible = false; }); };
  gtao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 16 }); composer.addPass(gtao);
  bokeh = new BokehPass(scene, camera, { focus: 8, aperture: 0.0016, maxblur: 0.006 }); bokeh.enabled = dof; composer.addPass(bokeh);
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.18, 0.55, 0.9); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  grade = new ShaderPass(GradeShader); composer.addPass(grade);
}

// ---------- Profile
let profile = 'extreme', dof = false;
const vignette = document.createElement('div'); vignette.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(30,18,6,0.28) 100%)'; document.body.appendChild(vignette);
function applyProfile(p) {
  profile = p; const X = p === 'extreme'; nearSeg = X ? NEARG.seg.hi : NEARG.seg.lo;
  T.nearHi.visible = X; T.nearLo.visible = !X; T.midHi.visible = X; T.midLo.visible = !X;
  palms.hi.forEach((m) => (m.visible = X)); palms.lo.forEach((m) => (m.visible = !X));
  water.hi.visible = X; water.lo.visible = !X;
  plants.forEach((m, i) => (m.castShadow = X && i > 0));
  const sz = X ? 4096 : 1024; if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  sand.setLimit(X ? 3000 : 900);
  vignette.style.display = X ? 'none' : 'block';
  document.querySelectorAll('[data-p]').forEach((b) => b.classList.toggle('on', b.dataset.p === p));
  resize();
}
function resize() {
  const w = innerWidth, h = innerHeight, pr = profile === 'extreme' ? Math.min(devicePixelRatio, 2) : 1;
  renderer.setPixelRatio(pr); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (profile === 'extreme') buildComposer(w, h, pr); else { composer?.dispose?.(); composer = null; }
}
addEventListener('resize', resize);

// ---------- Kameras: drei Cinematic-Einstellungen, Folgen, frei
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.maxDistance = 220; controls.minDistance = 2; controls.maxPolarAngle = Math.PI * 0.49; controls.enabled = false;
let camMode = '', blend = 1; const from = { p: new THREE.Vector3(), l: new THREE.Vector3() }, look = new THREE.Vector3(), want = { p: new THREE.Vector3(), l: new THREE.Vector3() };
const R = { pos: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3() };
function camTarget(t) {
  const P = R.pos;
  if (camMode === '1') { want.p.set(-110 + Math.sin(t * 0.05) * 14, 58, 82); want.l.set(40, 2, -420); return { sc: [12, -150], ss: 260 }; }
  if (camMode === '3') { want.p.set(-36 + Math.sin(t * 0.07) * 5, 7.5, -104); want.l.set(30, 9, -245); return { sc: [10, -175], ss: 110 }; }
  if (camMode === '2') { want.p.copy(P).addScaledVector(R.right, 2.3).addScaledVector(R.fwd, 2.6); want.p.y = H(want.p.x, want.p.z) + 0.32; want.l.copy(P).addScaledVector(R.fwd, -0.4); want.l.y += 0.55; return { sc: [P.x, P.z - 10], ss: 45 }; }
  if (camMode === 'follow') { want.p.copy(P).addScaledVector(R.fwd, -6.5); want.p.y = Math.max(H(want.p.x, want.p.z) + 1.6, P.y + 2.6); want.l.copy(P).addScaledVector(R.fwd, 6); want.l.y += 0.6; return { sc: [P.x, P.z - 20], ss: 55 }; }
  return { sc: [controls.target.x, controls.target.z], ss: 90 };
}
function setCam(m) {
  if (m === camMode) return; from.p.copy(camera.position); from.l.copy(look); camMode = m; blend = 0;
  controls.enabled = m === 'free'; if (m === 'free') { controls.target.copy(R.pos); camera.position.copy(R.pos).add(new THREE.Vector3(8, 5, 10)); blend = 1; }
  document.querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('on', b.dataset.c === m));
}

// ---------- Bedienung
document.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => applyProfile(b.dataset.p)));
document.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => setCam(b.dataset.c)));
$('dof').addEventListener('click', () => { dof = !dof; if (bokeh) bokeh.enabled = dof; $('dof').classList.toggle('on', dof); });
$('hide').addEventListener('click', () => document.body.classList.toggle('hide'));
addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (k === 'h') document.body.classList.toggle('hide'); else if (k === '1' || k === '2' || k === '3') setCam(k); else if (k === 'f') setCam('follow'); else if (k === 'o') setCam('free'); else if (k === 'p') applyProfile(profile === 'extreme' ? 'optimized' : 'extreme'); else if (k === 'd') $('dof').click(); });
const q = new URLSearchParams(location.search);
if (q.get('cam')) camMode = '-';

// ---------- Schleife
const clock = new THREE.Clock(); let holdT = false, camT = null, time = 0, rideT = 0, fps = 60, ms = 16, lastNow = performance.now();
const tmp = {}, tmp2 = {}, v = new THREE.Vector3(), up = new THREE.Vector3(), edgeP = new THREE.Vector3();
function frame() {
  const now = performance.now(), real = now - lastNow; lastNow = now; const dt = Math.min(0.05, clock.getDelta()); time += dt; WIND.t.value = time;
  // Fahrer: fährt die Linie hinab, danach von vorn
  if (!holdT) rideT += dt * 8.2; if (rideT > PATH_L) rideT = 0;
  pathAt(rideT, tmp); pathAt(rideT + 0.6, tmp2); R.fwd.set(tmp2.x - tmp.x, 0, tmp2.z - tmp.z).normalize(); R.right.set(-R.fwd.z, 0, R.fwd.x); R.pos.set(tmp.x, tmp.y, tmp.z);
  const yaw = Math.atan2(-R.fwd.x, -R.fwd.z), curv = pathAt(rideT + 1.5).x - 2 * tmp.x + pathAt(rideT - 1.5).x, n = normalAt(tmp.x, tmp.z);
  rider.update(dt, R.pos, yaw, up.set(n[0], n[1], n[2]), cl(curv * 1.4, -1, 1), 0.35 + Math.abs(curv) * 0.6);
  trail.show(rideT);
  // Sand: am Board beim Carven, Verwehungen über den Kamm
  const carve = Math.abs(curv);
  for (let i = 0; i < 2 + carve * 14; i++) { rider.point(Math.sign(curv || 1) * 0.15, (Math.random() - 0.5) * 1.2, edgeP); sand.emit(edgeP.x, edgeP.y + 0.05, edgeP.z, R.fwd.x * 3 + R.right.x * Math.sign(curv) * 2, 0.8 + carve * 3, R.fwd.z * 3 + R.right.z * Math.sign(curv) * 2, 0.09, 1.1, 0.8); }
  for (let i = 0; i < 6; i++) { const x = -60 + Math.random() * 120, zc = 16 + 6 * Math.sin(x / 37) + 3 * Math.sin(x / 13 + 1), y = H(x, zc); sand.emit(x, y + 0.1, zc, 1.5 + Math.random(), 0.5, -1.2 - Math.random(), 0.12, 2.6, 0.5); }
  sand.update(dt); water.update(time); clouds.update(dt);
  // Kamera
  const sh = camTarget(camT ?? time);
  if (camMode === 'free') { controls.update(); controls.target.x = cl(controls.target.x, -120, 140); controls.target.z = cl(controls.target.z, -300, 60); controls.target.y = cl(controls.target.y, H(controls.target.x, controls.target.z), 60); look.copy(controls.target); const g = H(camera.position.x, camera.position.z) + 0.4; if (camera.position.y < g) camera.position.y = g; }
  else if (camMode !== '-') { blend = Math.min(1, blend + dt * 1.6); const b = sm(blend); camera.position.lerpVectors(from.p, want.p, b); look.lerpVectors(from.l, want.l, b); camera.lookAt(look); }
  // Schattenausschnitt folgt dem, was die Kamera zeigt
  // ruhige Schatten: Ausschnitt auf das Texelraster einrasten (kein Flimmern beim Kameraflug), Versatz an der
  // Texelgröße ausrichten (keine Streifen durch Selbstverschattung, ohne die Auflösung zu erhöhen)
  { const texel = (2 * sh.ss) / sun.shadow.mapSize.x; SC.set(sh.sc[0], H(sh.sc[0], sh.sc[1]), sh.sc[1]);
    const a = Math.round(SC.dot(LR) / texel) * texel, b = Math.round(SC.dot(LU) / texel) * texel, c = SC.dot(SUN); SC.copy(LR).multiplyScalar(a).addScaledVector(LU, b).addScaledVector(SUN, c);
    sun.position.copy(SC).addScaledVector(SUN, 600); sun.target.position.copy(SC); sun.shadow.normalBias = texel * 1.4; sun.shadow.bias = -0.0002; }
  const sc = sun.shadow.camera; if (sc.right !== sh.ss) { sc.left = -sh.ss; sc.right = sh.ss; sc.top = sh.ss; sc.bottom = -sh.ss; sc.near = 300; sc.far = 900; sc.updateProjectionMatrix(); }
  if (bokeh) { bokeh.uniforms.focus.value = camera.position.distanceTo(camMode === '3' || camMode === '1' ? look : R.pos); }
  // Rendern und messen
  renderer.info.reset();
  if (composer) composer.render(dt); else renderer.render(scene, camera);
  const i = renderer.info.render; ms = ms * 0.9 + real * 0.1; fps = 1000 / ms; const sz = renderer.getDrawingBufferSize(v);
  $('hud').textContent = `${profile === 'extreme' ? 'EXTREME' : 'OPTIMIZED'}  ${dof ? '+ DOF' : ''}\nFPS        ${fps.toFixed(0)}\nFramezeit  ${ms.toFixed(1)} ms\nDraw Calls ${i.calls}\nDreiecke   ${(i.triangles / 1000).toFixed(0)} k\nAuflösung  ${sz.x}×${sz.y}`;
  requestAnimationFrame(frame);
}
applyProfile(q.get('p') === 'optimized' ? 'optimized' : 'extreme');
setCam(q.get('c') || '2'); blend = 1;
$('load').remove();
window.__demo = { controls, fixCam(t) { camT = t; }, hold(t) { holdT = t != null; if (t != null) rideT = t; }, snap() { blend = 1; }, get ms() { return ms; }, sun, water, T, palms, scene, get passes() { return { gtao, bloom, bokeh, grade }; }, setCam, applyProfile, camera, renderer, R, get profile() { return profile; }, setDof(on) { if (dof !== on) $('dof').click(); } };
requestAnimationFrame(frame);
