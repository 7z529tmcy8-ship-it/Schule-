// Wellenlabor: eine einzelne, reitbare Welle (mit nachfolgenden Wellen eines Sets) zum Abstimmen der Surf-Physik.
// Erst wenn das hier gut funktioniert, kommen Ozean und Küste. Die Physik steckt komplett in ../src/surf.js und
// ../src/wave.js (mit Tests); diese Datei zeichnet nur und verteilt die Eingaben.
import * as THREE from 'three';
import { createWaveField } from '../src/wave.js';
import { createSurfer, SURF } from '../src/surf.js';
import { createRider } from '../src/rider.js';
import { createInput } from '../src/input.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 2500);
const SKY_H = new THREE.Color(0xbfe3ef), SKY_Z = new THREE.Color(0x3d8fc9);
scene.fog = new THREE.Fog(0xa9d6e6, 120, 900);

// ---------- Himmel, Licht
const SUN = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();
{ const g = new THREE.SphereGeometry(2000, 32, 16), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uH: { value: SKY_H }, uZ: { value: SKY_Z }, uS: { value: SUN } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: 'uniform vec3 uH, uZ, uS; varying vec3 vD; void main(){ float h = max(vD.y, 0.0); vec3 c = mix(uH, uZ, pow(h, 0.5)); float s = max(dot(normalize(vD), uS), 0.0); c += vec3(1.0, 0.92, 0.75) * (pow(s, 900.0) * 3.0 + pow(s, 30.0) * 0.18); gl_FragColor = vec4(c, 1.0); }' });
  const sky = new THREE.Mesh(g, m); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky); scene.userData.sky = sky; }
scene.add(new THREE.HemisphereLight(0xcfeaff, 0x1d5866, 1.0));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
{ const c = sun.shadow.camera; c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 10; c.far = 300; } sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);

// ---------- Wasser: zwei Raster (nah fein, fern grob), jedes Bild aus dem Wellenfeld neu berechnet.
// Rasterursprung rastet auf die Zellgröße ein, damit die Punkte beim Mitbewegen nicht „schwimmen“.
const F = createWaveField({ seed: 7 });
function waterGrid(nx, nz, dx, dz, sink) {
  const g = new THREE.BufferGeometry(), n = (nx + 1) * (nz + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0, envMapIntensity: 0.6 }), hole = { value: new THREE.Vector4(1e9, 1e9, -1e9, -1e9) };
  // Fernraster: innerhalb des Nahrasters nicht zeichnen (sonst sticht die grob abgetastete, hohle Flanke durch)
  if (sink > 0) mat.onBeforeCompile = (sh) => { sh.uniforms.uHole = hole;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vXZ;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vXZ;\nuniform vec4 uHole;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vXZ.x > uHole.x && vXZ.x < uHole.z && vXZ.y > uHole.y && vXZ.y < uHole.w) discard;'); };
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
  const deep = new THREE.Color(0x0a4a66), mid = new THREE.Color(0x12809a), face = new THREE.Color(0x35c4bd), foam = new THREE.Color(0xf2fbff), c = new THREE.Color();
  const H = new Float32Array(n);
  // pro Spalte die Wellen im Raster (Kammlage, Flankenbreite, wie gebrochen) – einmal pro Bild statt pro Punkt
  const MAXW = 8, colN = new Uint8Array(nx + 1), colZc = new Float32Array((nx + 1) * MAXW), colLf = new Float32Array((nx + 1) * MAXW), colBf = new Float32Array((nx + 1) * MAXW), tmpL = {};
  function columns(ox, t, z0, z1) {
    colN.fill(0); const i1 = Math.floor(t / F.period);
    for (let i = Math.max(0, i1 - 16); i <= i1; i++) { const w = F.wave(i); if (t < w.t0 || t > w.t0 + w.life) continue;
      for (let c = 0; c <= nx; c++) { const L = F.localAt(i, ox + c * dx, t, tmpL); if (L.bf < 0.02 || L.zc < z0 - 40 || L.zc > z1 + 20 || colN[c] >= MAXW) continue; const q = c * MAXW + colN[c]++; colZc[q] = L.zc; colLf[q] = L.Lf; colBf[q] = L.bf; } }
  }
  return {
    hole,
    get rect() { return this._r; },
    update(cx, cz, t, fwdZ) {
      const ox = Math.round(cx / dx) * dx - (nx / 2) * dx, oz = Math.round(cz / dz) * dz - fwdZ * dz; this._r = [ox, oz, ox + nx * dx, oz + nz * dz];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i, x = ox + i * dx, z = oz + j * dz; H[k] = F.height(x, z, t); pos[k * 3] = x; pos[k * 3 + 1] = H[k] - sink; pos[k * 3 + 2] = z; }
      columns(ox, t, oz, oz + nz * dz);
      const nr = g.attributes.normal.array;
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const k = j * (nx + 1) + i, hl = H[i > 0 ? k - 1 : k], hr = H[i < nx ? k + 1 : k], hd = H[j > 0 ? k - nx - 1 : k], hu = H[j < nz ? k + nx + 1 : k];
        const gx = (hr - hl) / ((i > 0 && i < nx ? 2 : 1) * dx), gz = (hu - hd) / ((j > 0 && j < nz ? 2 : 1) * dz), l = Math.hypot(gx, 1, gz);
        nr[k * 3] = -gx / l; nr[k * 3 + 1] = 1 / l; nr[k * 3 + 2] = -gz / l;
        // Farbe: Tal dunkelblau, Flanke (steil, vor dem Kamm = Steigung in -z) türkis durchscheinend, Schaum an der Lippe
        const h = H[k], up = Math.max(0, -gz), hi = Math.min(1, Math.max(0, h / 2.2));
        c.copy(deep).lerp(mid, Math.min(1, hi * 1.4)).lerp(face, Math.min(1, up * 1.6) * hi);
        const lip = Math.min(1, Math.max(0, (up - 0.38) * 4)) * Math.min(1, Math.max(0, (h - 1.3) * 1.5)); c.lerp(foam, lip * 0.85);
        // Weißwasser hinter der Bruchstelle: Kamm und Flanke schäumen, dahinter auslaufende Schaumstreifen
        for (let q = i * MAXW, qe = q + colN[i]; q < qe; q++) { const z = oz + j * dz, xi = z - colZc[q], lf = colLf[q] * 1.3;
          const win = xi > -4 && xi < lf ? 1 : xi >= lf && xi < lf + 14 ? 1 - (xi - lf) / 14 : 0; if (win <= 0) continue; const x = ox + i * dx;
          const streak = 0.55 + 0.45 * Math.sin(x * 0.9 + z * 0.35 + Math.sin(z * 0.6 + x * 0.2) * 2); c.lerp(foam, Math.min(0.92, colBf[q] * win * (0.55 + 0.45 * streak))); }
        col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.color.needsUpdate = true;
    },
  };
}
const near = waterGrid(110, 150, 1.4, 0.7, 0), far = waterGrid(110, 150, 7, 3.5, 0.12);

// ---------- Spritzwasser beim Carven
const spray = (() => {
  const N = 1800, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N); let k = 0;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.34, transparent: true, opacity: 0.85, depthWrite: false })); m.frustumCulled = false; scene.add(m);
  return {
    emit(x, y, z, vx, vy, vz, n) { for (let i = 0; i < n; i++) { const q = k++ % N; pos.set([x, y, z], q * 3); vel.set([vx + (Math.random() - 0.5) * 2, vy + Math.random() * 2, vz + (Math.random() - 0.5) * 2], q * 3); life[q] = 0.6 + Math.random() * 0.5; } },
    update(dt) { for (let q = 0; q < N; q++) { if (life[q] <= 0) { pos[q * 3 + 1] = -99; continue; } life[q] -= dt; vel[q * 3 + 1] -= 9.81 * dt; for (let a = 0; a < 3; a++) pos[q * 3 + a] += vel[q * 3 + a] * dt; } g.attributes.position.needsUpdate = true; },
  };
})();

// ---------- Fahrer, Eingabe
const P = createSurfer(F); P.placeAt(0, 60);
const rider = createRider(scene, { surf: true }); rider.reset();
const input = createInput(renderer.domElement); input.mode = 'board';
const inp = { steer: 0, spinImp: 0, flipImp: 0, hold: false };

// ---------- Kamera: hinter dem Fahrer, Blick entlang des Kamms, leicht von der Flanke her
const cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), init: false, mode: 'seite' };
const want = new THREE.Vector3(), look = new THREE.Vector3();
function updateCamera(dt) {
  // Fahrtrichtung entlang des Kamms (x); die Welle läuft in +z
  const dx = Math.sign(P.vx || 1);
  if (cam.mode === 'seite') {
    // Seitenkamera: im Tal vor der Welle, etwas voraus, Blick schräg zurück auf Fahrer, Wand und Bruchstelle
    want.set(P.x + dx * 7, 1.3, P.z + 8);   // tief im Tal: die Wand ragt über die Kamera
    look.set(P.x - dx * 9, P.y + 0.4, P.z - 1);
  } else {
    // hinter dem Fahrer, vom Tal aus: Blick in Fahrtrichtung
    const sp = Math.hypot(P.vx, P.vz - F.c * 0.6), ux = P.vx / Math.max(0.1, sp), uz = (P.vz - F.c * 0.6) / Math.max(0.1, sp);
    want.set(P.x - ux * 8.5, Math.max(P.y, 0.6) + 2.4, P.z - uz * 8.5 + 9);
    look.set(P.x + ux * 5, P.y + 0.6, P.z + uz * 5 - 1.5);
  }
  if (!cam.init) { cam.pos.copy(want); cam.look.copy(look); cam.init = true; }
  cam.pos.lerp(want, 1 - Math.exp(-3 * dt)); cam.look.lerp(look, 1 - Math.exp(-5 * dt));
  const hw = F.height(cam.pos.x, cam.pos.z, P.t) + 1.0; if (cam.pos.y < hw) cam.pos.y = hw;
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
}
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'c') { cam.mode = cam.mode === 'seite' ? 'hinten' : 'seite'; } });

// ---------- Meldungen
let msgT = 0;
function msg(a, b = '') { const el = $('msg'); el.innerHTML = a + (b ? `<small>${b}</small>` : ''); el.style.opacity = 1; msgT = 1.6; }
function onEvents() {
  for (const e of P.events.splice(0)) {
    if (e.t === 'land' && e.air > 0.3) { rider.onLand(e); const tr = [e.spins ? `${e.spins}°` : '', e.flips ? `${e.flips}× ${e.dir > 0 ? 'Front' : 'Back'}flip` : ''].filter(Boolean).join(' + '); msg(tr || 'Air', `${e.grade === 'perfekt' ? 'Perfekt' : e.grade === 'sauber' ? 'Sauber' : 'Wackelig'} · ${e.air.toFixed(1)} s Luft`); }
    else if (e.t === 'land') rider.onLand(e);
    else if (e.t === 'crash') msg('Wipeout!', e.why);
    else if (e.t === 'newWave') msg('Neue Welle', 'Zurück auf die Flanke');
    else if (e.t === 'switch') rider.onLand({ sw: true });
  }
}

// ---------- Schleife
let last = performance.now(), fpsT = 0, fpsN = 0, fps = 0, ms = 0, rideShown = 0;
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h') document.body.classList.toggle('hide'); });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
const DBG = { freeze: false };
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; fpsT += dt; fpsN++; ms += (dt * 1000 - ms) * 0.1;
  if (fpsT > 0.5) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
  if (!DBG.freeze) {
    input.update(!P.ground, dt); inp.steer = input.steer; inp.spinImp += input.spinImp; inp.flipImp += input.flipImp; inp.hold = input.hold;
    P.advance(dt, inp); onEvents();
    if (P.ground && P.crash <= 0 && (Math.abs(P.steerS) > 0.35 || P.side > 2) && P.speed > 6) { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), s = Math.sign(P.steerS || 1); spray.emit(P.x + fz * 0.3 * s, P.y + 0.1, P.z - fx * 0.3 * s, P.vx * 0.3 - fz * s * 3, 2.5, P.vz * 0.3 + fx * s * 3, 3); }
  }
  // Gischt an den Bruchstellen in der Nähe
  if (!DBG.freeze || DBG.fx) { const i1 = Math.floor(P.t / F.period); for (let i = Math.max(0, i1 - 16); i <= i1; i++) { const fr = F.breakX(i, P.t), w = F.wave(i); if (fr == null || P.t > w.t0 + w.life || Math.abs(fr - P.x) > 90) continue; const L = F.localAt(i, fr, P.t); if (L.A < 0.4) continue; const zc = L.zc, y = F.height(fr, zc, P.t); spray.emit(fr - w.bDir * Math.random() * 3, y + 0.2, zc + Math.random() * 1.5, -w.bDir * 1.5, 2.5 + L.A, F.c * 0.9, 6); } }
  spray.update(dt);
  rider.update(dt, P); updateCamera(dt);
  // Wasser um die Kamera (nah) und weit voraus (fern); Licht folgt dem Fahrer, auf Texel eingerastet
  near.update(P.x, P.z, P.t, 75); far.update(camera.position.x, camera.position.z, P.t, 75);
  { const r = near.rect; far.hole.value.set(r[0] + 1.5, r[1] + 1, r[2] - 1.5, r[3] - 1); }
  const tx = 60 / 1024, sx = Math.round(P.x / tx) * tx, sz = Math.round(P.z / tx) * tx;
  sun.position.set(sx, P.y, sz).addScaledVector(SUN, 150); sun.target.position.set(sx, P.y, sz);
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
