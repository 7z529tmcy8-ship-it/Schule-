// Gelände-Stücke (Chunks) mit Wald, Felsen und Pistenmarkierungen, dazu ein grobes Fern-Gelände für die Weitsicht.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { groundH, center, pisteInfo, PATHS, END } from './terrain.js';
import { layout, GONDOLA, CHAIR } from './layout.js';
import { hash2, sm, clamp, fbm2 } from './noise.js';
import { THEME } from './theme.js';
import { SAHARA } from './map.js';
import { LAKE, CANALS, wCanyon, wOase, wDorf, lakeLevel, wTal } from './terrain-sahara.js';

export const CH = 96, SEG = 64, STEP = CH / SEG;

// ---------- Materialien
export const sunDir = new THREE.Vector3(...THEME.sun).normalize();
const uni = { uSun: { value: sunDir }, uSand: { value: THEME.sand ? 1 : 0 } };
export const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
terrainMat.onBeforeCompile = (sh) => {
  sh.uniforms.uSun = uni.uSun; sh.uniforms.uSand = uni.uSand;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPiste;\nvarying float vPiste;\nvarying vec3 vWPos;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPiste = aPiste;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPiste;\nvarying vec3 vWPos;\nuniform vec3 uSun;\nuniform float uSand;\nfloat h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }')
    .replace('#include <color_fragment>', `#include <color_fragment>
      float dc = distance(cameraPosition, vWPos);
      // präparierte Piste: feine Rillen in Fahrtrichtung, Breite der Raupe sichtbar
      float cord = 0.5 + 0.5 * sin(vWPos.x * 6.3 + sin(vWPos.z * 0.04) * 2.0);
      float lane = smoothstep(0.0, 0.08, abs(fract(vWPos.x / 4.6) - 0.5) - 0.44);
      float fadeN = smoothstep(140.0, 20.0, dc);
      diffuseColor.rgb *= 1.0 - vPiste * (0.07 * cord + 0.05 * lane) * fadeN * (1.0 - uSand);
      // Tiefschnee bzw. Sand: vom Wind geformte Wellen (im Sand feiner und überall)
      float rip = sin(vWPos.x * 0.9 + vWPos.z * 0.5 + sin(vWPos.z * 0.13) * 3.0);
      float ripS = sin(vWPos.x * 2.1 + vWPos.z * 1.3 + sin(vWPos.z * 0.21 + vWPos.x * 0.05) * 2.6) * 0.7 + sin(vWPos.x * 0.6 - vWPos.z * 0.35) * 0.3;
      diffuseColor.rgb *= 1.0 - mix((1.0 - vPiste) * 0.035 * rip, (0.075 - vPiste * 0.03) * ripS, uSand) * smoothstep(mix(90.0, 70.0, uSand), 8.0, dc);`)
    // dezentes Funkeln, nur nah
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      vec3 cell = floor(vWPos * 24.0); float hsh = h31(cell);
      vec3 vdir = normalize(cameraPosition - vWPos);
      float tw = step(0.86, fract(hsh * 91.7 + dot(vdir, vec3(13.1, 7.7, 5.3))));
      gl_FragColor.rgb += vec3(step(0.992, hsh) * tw * smoothstep(18.0, 3.0, dc) * (0.6 - 0.45 * uSand));`);
};
// Bäume und Felsen werden direkt vor der Kamera durchsichtig (Verfolgerkamera im Wald)
function nearFade(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float dcam = distance(cameraPosition, vWP); float dth = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
      if (dcam < 5.0 && dth > (dcam - 2.0) / 3.0) discard;`);
  };
  return mat;
}
const treeMat = nearFade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }));
const rockMat = nearFade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
export const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });

export const col = (g, c) => { const a = new THREE.Color(c), n = g.attributes.position.count, arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { arr[i * 3] = a.r; arr[i * 3 + 1] = a.g; arr[i * 3 + 2] = a.b; } g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g; };
export const boxG = (w, h, d, c, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return col(g, c); };

function treeGeo(tall) {
  const parts = [], k = tall ? 1.25 : 1;
  const t = new THREE.CylinderGeometry(0.18, 0.28, 1.8, 5); t.translate(0, 0.9, 0); parts.push(col(t, 0x5a3e2a));
  for (const [r, h, y] of [[2.3, 3.2, 1.2], [1.75, 2.8, 3.0 * k], [1.15, 2.4, 4.7 * k]]) {
    const c = new THREE.ConeGeometry(r, h, 7, 1, true); c.translate(0, y + h / 2, 0); parts.push(col(c, 0x1d4a32));
    const s = new THREE.ConeGeometry(r * 0.62, h * 0.42, 7, 1, true); s.translate(0, y + h * 0.79, 0); parts.push(col(s, 0xf2f6fb));
  }
  return mergeGeometries(parts);
}
// Palme: leicht gebogener, geringelter Stamm, hängende Wedel, ein paar Datteln
function palmGeo(tall) {
  const parts = [], H = tall ? 9 : 6.5, n = 7, bend = tall ? 1.4 : 0.9; let px = 0, py = 0;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, x0 = bend * t0 * t0, x1 = bend * t1 * t1, y0 = H * t0, y1 = H * t1, L = Math.hypot(x1 - x0, y1 - y0);
    const c = new THREE.CylinderGeometry(0.2 - 0.06 * t1, 0.26 - 0.06 * t0, L * 1.02, 6); c.rotateZ(-Math.atan2(x1 - x0, y1 - y0)); c.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
    parts.push(col(c, i % 2 ? 0x8a6a45 : 0x7a5c3a)); px = x1; py = y1;
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.3, len = 3.1 + (k % 3) * 0.5, leaf = new THREE.BoxGeometry(len, 0.06, 0.75);
    leaf.translate(len / 2, 0, 0); leaf.rotateZ(-0.35 - (k % 2) * 0.35); leaf.rotateY(a); leaf.translate(px, py, 0); parts.push(col(leaf, k % 2 ? 0x3f7d2e : 0x4f9136));
    const tip = new THREE.BoxGeometry(len * 0.5, 0.05, 0.5); tip.translate(len * 0.25, 0, 0); tip.rotateZ(-1.0); tip.translate(len * 0.9, 0, 0); tip.rotateZ(-0.35 - (k % 2) * 0.35); tip.rotateY(a); tip.translate(px, py, 0); parts.push(col(tip, 0x3a7029));
  }
  const d = new THREE.IcosahedronGeometry(0.45, 0); d.translate(px + 0.2, py - 0.5, 0.2); parts.push(col(d, 0xb8752a));
  return mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g));
}
const TREE = SAHARA ? [palmGeo(false), palmGeo(true)] : [treeGeo(false), treeGeo(true)];
const ROCK = (() => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(SAHARA ? (p.getY(i) > 0.3 ? [0.74, 0.40, 0.24] : [0.55, 0.26, 0.15]) : p.getY(i) > 0.45 ? [0.94, 0.96, 1] : [0.36, 0.37, 0.42], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; })();
const DIFF = { blue: 0x1f5fd6, red: 0xd8262e, black: 0x15161a, park: 0xff7a1a };
const MARKER = Object.fromEntries(Object.entries(DIFF).map(([k, c]) => [k, SAHARA ? mergeGeometries([boxG(0.09, 1.9, 0.09, 0x6a4a2c), boxG(0.04, 0.42, 0.62, c, 0, 1.4, 0.31)]) : mergeGeometries([boxG(0.1, 1.3, 0.1, 0x2a2e36), boxG(0.14, 0.45, 0.14, c, 0, 1.3), boxG(0.16, 0.06, 0.16, 0xffffff, 0, 1.75)])]));

// ---------- Baumgrenze: oben offene Hänge, Wald erst weiter unten (vereinzelt Zirben am Almboden)
export function forestAt(s) { if (SAHARA) return wOase(s) * 0.5 + wTal(s) * 0.05 * (s < 3500 ? 1 : 0); return sm(clamp((s - 1950) / 350)) * (s > END - 120 ? 0.5 : 1) + (s > 1150 && s < 1950 ? 0.12 : 0); }
/** Sahara: Palmen wachsen am Wasser (See und Kanäle), nie im Wasser */
function palmOk(x, s) {
  const u = x - center(s), dl = Math.hypot(u - LAKE.u, (s - LAKE.s) * 0.8) / LAKE.R;
  if (dl < 1.08) return 0; for (const C of CANALS) if (Math.abs(s - C.s) < C.w + 1.6 && u > C.u0 - 3 && u < C.u1 + 3) return 0;
  const near = Math.max(1 - sm(clamp((dl - 1.1) / 1.4)), ...CANALS.map((C) => (u > C.u0 && u < C.u1 ? 1 - sm(clamp((Math.abs(s - C.s) - 2) / 14)) : 0)));
  return 0.2 + 0.8 * near;
}
const INFO = { d: 0, du: 0, w: 0, p: null };
// ---------- Sand: goldgelb, Linien etwas fester und dunkler, Leehänge schattiger, Canyonwände rostrot mit Schichten,
// am Wasser feuchter Sand und Gras
const SC = { sand: new THREE.Color(0xe7b86e), sand2: new THREE.Color(0xf0cc8c), packed: new THREE.Color(0xd6a35e), lee: new THREE.Color(0xcf9452), red: new THREE.Color(0xae4f2e), red2: new THREE.Color(0xc8703f), wet: new THREE.Color(0xa98352), grass: new THREE.Color(0x7d8f3c), earth: new THREE.Color(0xc79a68) };
const tc = new THREE.Color();
export function sandColor(c, x, z, h, ny, onP, steep, ia, ja) {
  const s = -z, wc = wCanyon(s), wo = wOase(s), wv = wDorf(s);
  c.copy(SC.sand).lerp(SC.sand2, fbm2(x / 70, z / 70) * 0.9).lerp(SC.lee, steep * 0.75).lerp(SC.packed, onP * 0.55 * (1 - wv)).lerp(SC.earth, onP * wv * 0.6);
  const rk = clamp((0.86 - ny) / 0.2) * Math.max(wc, clamp((0.62 - ny) / 0.15) * 0.6);
  if (rk > 0) { tc.copy(SC.red).lerp(SC.red2, 0.5 + 0.5 * Math.sin(h * 0.85 + fbm2(x / 30, z / 30) * 3)); c.lerp(tc, rk); }
  if (wo > 0) {
    const u = x - center(s), dl = Math.hypot(u - LAKE.u, (s - LAKE.s) * 0.8) / LAKE.R, wl = lakeLevel();
    let wet = h < wl + 1.2 ? 1 - sm(clamp((h - wl) / 1.2)) : 0;
    for (const C of CANALS) if (u > C.u0 - 3 && u < C.u1 + 3) wet = Math.max(wet, 1 - sm(clamp((Math.abs(s - C.s) - C.w) / 2.5)));
    const gr = (1 - sm(clamp((dl - 1.05) / 0.9))) * (1 - onP) * wo * (fbm2(x / 9, z / 9) > 0.42 ? 1 : 0.3);
    c.lerp(SC.grass, gr * 0.85 * (1 - wet * 0.5)).lerp(SC.wet, wet * 0.8);
  }
  const r = (hash2(ia * 3, ja * 7) - 0.5) * 0.03; c.r += r; c.g += r; c.b += r;
  return c;
}

function buildChunk(cx, cz) {
  const x0 = cx * CH, z0 = cz * CH, N = SEG + 1, NB = N + 2;
  // Höhen mit Rand, Normalen aus dem Gitter
  const H = new Float32Array(NB * NB);
  for (let j = 0; j < NB; j++) for (let i = 0; i < NB; i++) H[j * NB + i] = groundH(x0 + (i - 1) * STEP, z0 + (j - 1) * STEP);
  const pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), colA = new Float32Array(N * N * 3), pis = new Float32Array(N * N);
  const c = new THREE.Color(), groom = new THREE.Color(0xf7faff), powder = new THREE.Color(0xeef4fd), blue = new THREE.Color(0x9fb8da), rock = new THREE.Color(0x4a4c55), n = new THREE.Vector3();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = x0 + i * STEP, z = z0 + j * STEP, k = j * N + i, b = (j + 1) * NB + (i + 1), h = H[b];
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    n.set(H[b - 1] - H[b + 1], 2 * STEP, H[b - NB] - H[b + NB]).normalize(); nor.set([n.x, n.y, n.z], k * 3);
    pisteInfo(x, -z, INFO); const onP = 1 - sm(clamp((INFO.d + 0.5) / 2.5)); pis[k] = onP;
    const steep = clamp((0.94 - n.y) / 0.28), rk = clamp((0.7 - n.y) / 0.14) * (hash2(i + cx * 977, j + cz * 613) > 0.3 ? 1 : 0.5);
    if (SAHARA) sandColor(c, x, z, h, n.y, onP, steep, i + cx * 977, j + cz * 613);
    else c.copy(powder).lerp(groom, onP).lerp(blue, steep * 0.7 + (hash2(i * 3 + cx, j * 7 + cz) - 0.5) * 0.03).lerp(rock, rk);
    colA.set([c.r, c.g, c.b], k * 3);
  }
  const idx = []; for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) { const a = j * N + i, b = a + 1, d = a + N, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(colA, 3)); g.setAttribute('aPiste', new THREE.BufferAttribute(pis, 1)); g.setIndex(idx);
  g.computeBoundingSphere();
  const group = new THREE.Group(), ground = new THREE.Mesh(g, terrainMat); ground.receiveShadow = true; group.add(ground);
  const colliders = [], L = layout();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const hAt = (x, z) => { const fi = (x - x0) / STEP + 1, fj = (z - z0) / STEP + 1, i = Math.max(0, Math.min(NB - 2, Math.floor(fi))), j = Math.max(0, Math.min(NB - 2, Math.floor(fj))), a = fi - i, bb = fj - j; return (H[j * NB + i] * (1 - a) + H[j * NB + i + 1] * a) * (1 - bb) + (H[(j + 1) * NB + i] * (1 - a) + H[(j + 1) * NB + i + 1] * a) * bb; };
  const slopeAt = (x, z) => Math.hypot(hAt(x + 1.2, z) - hAt(x - 1.2, z), hAt(x, z + 1.2) - hAt(x, z - 1.2)) / 2.4;

  // Wald: dicht in den unteren Lagen, Lichtungen um Bauten und Liftschneisen
  const trees = [[], []];
  for (let gz = 0; gz < CH; gz += 4.2) for (let gx = 0; gx < CH; gx += 4.2) {
    const ix = Math.round((x0 + gx) / 4.2), iz = Math.round((z0 + gz) / 4.2), r = hash2(ix, iz);
    const x = x0 + gx + (hash2(ix + 5, iz) - 0.5) * 3.4, z = z0 + gz + (hash2(ix, iz + 5) - 0.5) * 3.4, s = -z;
    const f = forestAt(s); if (f <= 0.01) continue;
    pisteInfo(x, s, INFO); const u = x - center(s);
    const dens = f * sm(clamp((INFO.d - 2.5) / 10)) * (0.55 + 0.45 * hash2(Math.floor(ix / 6), Math.floor(iz / 6)));
    if (SAHARA) { const ok = palmOk(x, s); if (r > dens * 0.8 * ok || L.clear.some((o) => Math.hypot(x - o.x, z - o.z) < o.r)) continue; }
    else if (r > dens * 0.8 || Math.abs(u - GONDOLA.u) < 7 || Math.abs(u - CHAIR.u) < 6 || L.clear.some((o) => Math.hypot(x - o.x, z - o.z) < o.r)) continue;
    if (slopeAt(x, z) > 0.8 || Math.abs(u) > 260) continue;
    const s2 = 0.7 + hash2(ix + 9, iz + 3) * 0.85, tall = hash2(ix + 1, iz + 1) > 0.6 ? 1 : 0, h = hAt(x, z);
    trees[tall].push([x, h - 0.2, z, s2, hash2(ix, iz + 9) * 6.28]);
    colliders.push({ x, z, r: (SAHARA ? 0.45 : 0.75) * s2, top: h + 8 * s2, kind: 'tree', msg: SAHARA ? 'Palme!' : undefined });
  }
  const lod = [];
  trees.forEach((list, t) => {
    if (!list.length) return;
    list.sort((a, b) => a[4] - b[4]);   // gemischte Reihenfolge: in der Ferne wird nur der vordere Teil gezeichnet
    const im = new THREE.InstancedMesh(TREE[t], treeMat, list.length); im.castShadow = true; im.userData.full = list.length; lod.push(im);
    list.forEach(([x, y, z, s, a], i) => { q.setFromAxisAngle(up, a); m4.compose(p.set(x, y, z), q, sc.set(s, s * (0.9 + (a % 1) * 0.25), s)); im.setMatrixAt(i, m4); });
    group.add(im);
  });
  // Felsen auf steilen Flanken, über der Baumgrenze häufiger
  const rocks = [];
  for (let gz = 2; gz < CH; gz += 6) for (let gx = 2; gx < CH; gx += 6) {
    const ix = Math.round((x0 + gx) / 6), iz = Math.round((z0 + gz) / 6), x = x0 + gx + (hash2(ix + 2, iz) - 0.5) * 4.5, z = z0 + gz + (hash2(ix, iz + 2) - 0.5) * 4.5, s = -z;
    pisteInfo(x, s, INFO); if (INFO.d < 5) continue;
    const sl = slopeAt(x, z), above = forestAt(s) < 0.3;
    if (SAHARA) { const wc = wCanyon(s); if (hash2(ix + 7, iz + 7) > (sl > 0.6 ? 0.18 * wc : 0.02 * wc + 0.004)) continue; }
    else if (hash2(ix + 7, iz + 7) > (sl > 0.6 ? 0.5 : above ? 0.035 : 0.012)) continue;
    const s2 = 0.8 + hash2(ix, iz) * (sl > 0.6 ? 2.8 : 1.6); rocks.push([x, hAt(x, z) - s2 * 0.3, z, s2, hash2(ix + 3, iz) * 6]);
    colliders.push({ x, z, r: s2 * 0.85, top: hAt(x, z) + s2, kind: 'rock' });
  }
  if (rocks.length) {
    const im = new THREE.InstancedMesh(ROCK, rockMat, rocks.length); im.castShadow = true; im.receiveShadow = true;
    rocks.forEach(([x, y, z, s, a], i) => { q.setFromEuler(new THREE.Euler(a * 0.3, a, a * 0.2)); m4.compose(p.set(x, y, z), q, sc.set(s * 1.3, s * 0.8, s)); im.setMatrixAt(i, m4); });
    group.add(im);
  }
  // Pistenmarkierungen in der Farbe der Piste (blau, rot, schwarz, Park orange)
  const marks = {};
  for (const P of PATHS) {
    const sa = Math.max(P.s0 + 30, -(z0 + CH), -10), sb = Math.min(P.s1 - 30, -z0, END - 20);
    for (let s = Math.ceil(sa / 30) * 30; s <= sb; s += 30) for (const sd of [-1, 1]) {
      const x = center(s) + P.off(s) + sd * (P.w(s) + 1.2), z = -s; if (x < x0 || x >= x0 + CH) continue;
      pisteInfo(x, s, INFO); if (INFO.d < 0.5) continue;   // nicht mitten in eine andere Piste
      (marks[P.diff] ??= []).push([x, hAt(x, z), z]);
    }
  }
  for (const [k, list] of Object.entries(marks)) { const im = new THREE.InstancedMesh(MARKER[k], propMat, list.length); list.forEach(([x, y, z], i) => { m4.makeTranslation(x, y - 0.1, z); im.setMatrixAt(i, m4); }); im.castShadow = true; group.add(im); }
  return { group, colliders, lod, cx, cz };
}

/** Grobes Gelände für die Fernsicht (liegt etwas tiefer, die Chunks decken es in der Nähe ab) */
export function createFarTerrain(scene) {
  const W = 1000, S0 = -400, S1 = END + 1400, dx = 20, ds = 20, nx = Math.round(W / dx) + 1, ns = Math.round((S1 - S0) / ds) + 1;
  const pos = new Float32Array(nx * ns * 3), colA = new Float32Array(nx * ns * 3), pis = new Float32Array(nx * ns), c = new THREE.Color(), snow = new THREE.Color(0xeef4fd), forest = new THREE.Color(0x2d4f45), rock = new THREE.Color(0x5a5f6c);
  for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) {
    const s = S0 + j * ds, x = center(s) - W / 2 + i * dx, z = -s, k = j * nx + i;
    // tiefster Punkt der Umgebung, damit das grobe Netz nie über Mulden (Halfpipe, Senken) liegt
    let h = groundH(x, z) - 0.9;
    if (SAHARA) { for (const [ox, oz] of [[10, 0], [-10, 0], [0, 10], [0, -10], [7, 7], [-7, -7], [7, -7], [-7, 7]]) h = Math.min(h, groundH(x + ox, z + oz) - 1.4); }
    pisteInfo(x, s, INFO); if (INFO.p?.pipe && INFO.d < 25 && s > INFO.p.pipe.s0 - 40 && s < INFO.p.pipe.s1 + 40) { for (const [ox, oz] of [[7, 0], [-7, 0], [0, 7], [0, -7], [5, 5], [-5, -5], [5, -5], [-5, 5]]) h = Math.min(h, groundH(x + ox, z + oz) - 2.2); }
    pos.set([x, h, z], k * 3);
    pisteInfo(x, s, INFO); const f = forestAt(s) * sm(clamp((INFO.d - 4) / 12)) * 0.75, st = clamp((Math.abs(groundH(x + 6, z) - groundH(x - 6, z)) / 12 - 0.55) / 0.3);
    if (SAHARA) { const ny = 1 / Math.hypot(1, (groundH(x + 6, z) - groundH(x - 6, z)) / 12, (groundH(x, z + 6) - groundH(x, z - 6)) / 12); sandColor(c, x, z, h, ny, 0, clamp((0.95 - ny) / 0.3), i, j); }
    else c.copy(snow).lerp(forest, f).lerp(rock, st * 0.6);
    colA.set([c.r, c.g, c.b], k * 3);
  }
  const idx = []; for (let j = 0; j < ns - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, d = a + nx, e = d + 1; idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colA, 3)); g.setAttribute('aPiste', new THREE.BufferAttribute(pis, 1)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, terrainMat); scene.add(m); return m;
}

// ---------- Verwaltung der Chunks
export function createWorld(scene, staticColliders = []) {
  const live = new Map(), key = (a, b) => `${a},${b}`;
  function want(x, z) {
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH), out = [];
    for (let j = cz - 4; j <= cz + 1; j++) for (let i = cx - 2; i <= cx + 2; i++) out.push([i, j, (i - cx) ** 2 + (j - cz) ** 2 * 0.5]);
    return out.sort((a, b) => a[2] - b[2]);
  }
  return {
    update(x, z, budget = 1) {
      const W = want(x, z), keep = new Set(W.map(([i, j]) => key(i, j))); let n = 0;
      for (const [i, j] of W) { const k = key(i, j), c0 = live.get(k); if (c0) { c0.group.visible = true; continue; } if (n++ >= budget) break; const c = buildChunk(i, j); scene.add(c.group); live.set(k, c); }
      const cx = Math.floor(x / CH), cz = Math.floor(z / CH);
      // Wald-Detail nach Entfernung: nah alle Bäume, weiter weg nur ein Teil (spart Dreiecke auf Tablets)
      for (const c of live.values()) { const d = Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)); const f = d <= 1 ? 1 : d === 2 ? 0.55 : 0.3; for (const im of c.lod) im.count = Math.ceil(im.userData.full * f); }
      for (const [k, c] of live) if (!keep.has(k)) {
        const [i, j] = k.split(',').map(Number); if (!(Math.abs(i - cx) > 3 || j - cz > 2 || cz - j > 5)) continue;
        // Gipfelbereich bleibt gespeichert (nur versteckt), damit „Zurück zum Gipfel“ ohne Wartezeit klappt
        if ((j + 1) * CH > -420) { c.group.visible = false; continue; }
        scene.remove(c.group); c.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && o.material === terrainMat) o.geometry.dispose(); }); live.delete(k);
      }
    },
    /** Die Stücke direkt um einen Punkt sofort bereitstellen */
    prime(x, z) { this.update(x, z, 9); },
    colliders(x, z) {
      const out = [], cx = Math.floor(x / CH), cz = Math.floor(z / CH);
      for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) { const c = live.get(key(i, j)); if (c) for (const o of c.colliders) if (Math.abs(o.x - x) < 9 && Math.abs(o.z - z) < 9) out.push(o); }
      for (const o of staticColliders) if (Math.abs(o.x - x) < 14 && Math.abs(o.z - z) < 14) out.push(o);
      return out;
    },
    get count() { return live.size; },
  };
}
