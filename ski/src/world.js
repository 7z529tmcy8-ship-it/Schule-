// Gelände-Stücke (Chunks) mit Bäumen, Felsen, Kickern, Toren, Pistenmarkierungen und Sessellift.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { groundH, heightAt, center, pwAt, zoneAt, zf, kickerSlot, gateSlot, LIFT_U } from './terrain.js';
import { hash2, hash1, sm, clamp } from './noise.js';

export const CH = 96, SEG = 48, STEP = CH / SEG;

// ---------- Materialien
export const sunDir = new THREE.Vector3(0.35, 0.6, -0.7).normalize();
const uni = { uSun: { value: sunDir } };
export const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
terrainMat.onBeforeCompile = (sh) => {
  sh.uniforms.uSun = uni.uSun;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPiste;\nvarying float vPiste;\nvarying vec3 vWPos;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPiste = aPiste;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPiste;\nvarying vec3 vWPos;\nuniform vec3 uSun;\nfloat h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }')
    // Pistenrillen (präparierter Schnee) als feine Längsstreifen
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat cord = 0.5 + 0.5 * sin(vWPos.x * 7.0 + sin(vWPos.z * 0.05) * 2.0);\nfloat snowPatch = sin(vWPos.x * 0.13 + sin(vWPos.z * 0.07)) * sin(vWPos.z * 0.11) * 0.03;\ndiffuseColor.rgb *= 1.0 - vPiste * 0.09 * cord + snowPatch;')
    // Glitzern: einzelne Schneekristalle blitzen auf, wenn man sich bewegt
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      float dcam = distance(cameraPosition, vWPos);
      vec3 cell = floor(vWPos * 22.0);
      float hsh = h31(cell);
      vec3 vdir = normalize(cameraPosition - vWPos);
      float tw = step(0.82, fract(hsh * 91.7 + dot(vdir, vec3(13.1, 7.7, 5.3))));
      float sp = step(0.985, hsh) * tw * smoothstep(28.0, 2.5, dcam) * smoothstep(1.2, 2.5, dcam) * max(0.0, uSun.y);
      gl_FragColor.rgb += vec3(sp * 1.4);`);
};
const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
const kickMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const cableMat = new THREE.LineBasicMaterial({ color: 0x2a2e36 });

const col = (g, c) => { const a = new THREE.Color(c), n = g.attributes.position.count, arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { arr[i * 3] = a.r; arr[i * 3 + 1] = a.g; arr[i * 3 + 2] = a.b; } g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g; };
const boxG = (w, h, d, c, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return col(g, c); };

// Baum: Tanne in drei Stufen, Schnee auf den Ästen
function treeGeo(tall) {
  const parts = [], k = tall ? 1.25 : 1;
  const t = new THREE.CylinderGeometry(0.18, 0.28, 1.8, 5); t.translate(0, 0.9, 0); parts.push(col(t, 0x5a3e2a));
  const tiers = [[2.3, 3.2, 1.2], [1.75, 2.8, 3.0 * k], [1.15, 2.4, 4.7 * k]];
  for (const [r, h, y] of tiers) {
    const c = new THREE.ConeGeometry(r, h, 7, 1, true); c.translate(0, y + h / 2, 0); parts.push(col(c, 0x1d4a32));
    const s = new THREE.ConeGeometry(r * 0.62, h * 0.42, 7, 1, true); s.translate(0, y + h * 0.79, 0); parts.push(col(s, 0xf2f6fb));
    const s2 = new THREE.ConeGeometry(r * 1.02, h * 0.12, 7, 1, true); s2.translate(0, y + h * 0.06, 0); parts.push(col(s2, 0xe6eef7));
  }
  return mergeGeometries(parts);
}
const TREE = [treeGeo(false), treeGeo(true)];
const ROCK = (() => { const g = new THREE.IcosahedronGeometry(1, 0); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0.45; const v = top ? [0.94, 0.96, 1] : [0.36, 0.36, 0.4]; c.set(v, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; })();
const MARKER = mergeGeometries([boxG(0.12, 0.5, 0.12, 0x111111), boxG(0.12, 0.5, 0.12, 0xff6a1a, 0, 0.5), boxG(0.12, 0.5, 0.12, 0x111111, 0, 1.0), boxG(0.12, 0.3, 0.12, 0xff6a1a, 0, 1.5)]);
function gateGeo(red) {
  const c = red ? 0xe0262e : 0x1f5fd6;
  return mergeGeometries([boxG(0.08, 1.9, 0.08, c, -2.6), boxG(0.08, 1.9, 0.08, c, 2.6), boxG(1.1, 0.75, 0.03, c, -2.05, 1.05), boxG(1.1, 0.75, 0.03, c, 2.05, 1.05), boxG(0.9, 0.1, 0.035, 0xffffff, -2.05, 1.38), boxG(0.9, 0.1, 0.035, 0xffffff, 2.05, 1.38)]);
}
const GATE = [gateGeo(true), gateGeo(false)];
const PYLON = mergeGeometries([boxG(0.8, 11, 0.8, 0x8a9099), boxG(0.5, 0.5, 4.2, 0x5a6068, 0, 10.6), boxG(0.4, 0.4, 0.4, 0x2a2e36, 0, 10.2, 1.6), boxG(0.4, 0.4, 0.4, 0x2a2e36, 0, 10.2, -1.6), boxG(1.6, 0.6, 1.6, 0x6a7078)]);

// Startbogen mit Banner
function startArch() {
  const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 512; cv.height = 96;
  const x = cv.getContext('2d'); x.fillStyle = '#e0262e'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#fff'; x.font = 'bold 64px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('START', 256, 52);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const ban = new THREE.Mesh(new THREE.BoxGeometry(14, 2.4, 0.3), [propMat, propMat, propMat, propMat, new THREE.MeshStandardMaterial({ map: tex }), new THREE.MeshStandardMaterial({ map: tex })]);
  col(ban.geometry, 0xe0262e); ban.position.y = 6.4; g.add(ban);
  g.add(new THREE.Mesh(mergeGeometries([boxG(0.6, 7.6, 0.6, 0x2a2e36, -7.3), boxG(0.6, 7.6, 0.6, 0x2a2e36, 7.3)]), propMat));
  // Hütte neben dem Start
  const hut = new THREE.Mesh(mergeGeometries([boxG(7, 3.2, 6, 0x7a4a2a), boxG(7.6, 0.25, 6.6, 0x4a2e1a, 0, 3.2), boxG(1.4, 2.1, 0.1, 0x3a2414, 0, 0, 3.02), boxG(1.2, 0.9, 0.1, 0xffd88a, -2.2, 1.3, 3.02), boxG(1.2, 0.9, 0.1, 0xffd88a, 2.2, 1.3, 3.02)]), propMat);
  const roof = new THREE.Mesh(col(new THREE.ConeGeometry(5.6, 2.6, 4, 1), 0xf4f8fc), propMat); roof.rotation.y = Math.PI / 4; roof.position.y = 4.6; roof.scale.set(1, 1, 0.85);
  hut.add(roof); hut.position.set(-17, 0, 2); g.add(hut);
  return g;
}

// ---------- Ein Chunk
function buildChunk(cx, cz) {
  const x0 = cx * CH, z0 = cz * CH, N = SEG + 1;
  const pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), colA = new Float32Array(N * N * 3), pis = new Float32Array(N * N);
  const c = new THREE.Color(), snow = new THREE.Color(0xf3f7fd), blue = new THREE.Color(0xa9bfdc), rock = new THREE.Color(0x4a4a52), pist = new THREE.Color(0xfafcff);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = x0 + i * STEP, z = z0 + j * STEP, k = j * N + i, h = groundH(x, z);
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    const e = 0.8, hx = groundH(x + e, z) - groundH(x - e, z), hz = groundH(x, z + e) - groundH(x, z - e);
    const n = new THREE.Vector3(-hx, 2 * e, -hz).normalize(); nor.set([n.x, n.y, n.z], k * 3);
    const s = -z, u = x - center(s), au = Math.abs(u), pw = pwAt(s);
    const onP = 1 - sm(clamp((au - pw) / 3)); pis[k] = onP;
    const steep = clamp((0.93 - n.y) / 0.25), rk = clamp((0.72 - n.y) / 0.12) * (hash2(i + cx * 977, j + cz * 613) > 0.25 ? 1 : 0.4);
    c.copy(snow).lerp(blue, steep * 0.75 + (hash2(i * 3 + cx, j * 7 + cz) - 0.5) * 0.04).lerp(pist, onP * 0.6).lerp(rock, rk);
    colA.set([c.r, c.g, c.b], k * 3);
  }
  const idx = []; for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) { const a = j * N + i, b = a + 1, d = a + N, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(colA, 3)); g.setAttribute('aPiste', new THREE.BufferAttribute(pis, 1)); g.setIndex(idx);
  g.computeBoundingSphere();
  const group = new THREE.Group(), ground = new THREE.Mesh(g, terrainMat); ground.receiveShadow = true; group.add(ground);
  const colliders = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  // Bäume
  const trees = [[], []];
  for (let gz = 0; gz < CH; gz += 4.5) for (let gx = 0; gx < CH; gx += 4.5) {
    const ix = Math.round((x0 + gx) / 4.5), iz = Math.round((z0 + gz) / 4.5), r = hash2(ix, iz);
    const x = x0 + gx + (hash2(ix + 5, iz) - 0.5) * 3.6, z = z0 + gz + (hash2(ix, iz + 5) - 0.5) * 3.6, s = -z;
    if (s > -30 && s < 30 && Math.abs(x - center(s)) < 34) continue;
    const u = x - center(s), au = Math.abs(u), pw = pwAt(s);
    const dens = zf(s, 'trees', 0.5) * sm(clamp((au - pw - 3) / 14)) * (au > 230 ? 0.4 : 1);
    if (r > dens * 0.72 || Math.abs(u - LIFT_U) < 6) continue;
    const e = 1.2, h = groundH(x, z), sl = Math.hypot(groundH(x + e, z) - groundH(x - e, z), groundH(x, z + e) - groundH(x, z - e)) / (2 * e);
    if (sl > 0.75) continue;
    const s2 = 0.7 + hash2(ix + 9, iz + 3) * 0.85, tall = hash2(ix + 1, iz + 1) > 0.6 ? 1 : 0;
    trees[tall].push([x, h - 0.2, z, s2, hash2(ix, iz + 9) * 6.28]);
    colliders.push({ x, z, r: 0.75 * s2, top: h + 8 * s2, kind: 'tree' });
  }
  trees.forEach((list, t) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(TREE[t], treeMat, list.length); im.castShadow = true; im.receiveShadow = false;
    list.forEach(([x, y, z, s, a], i) => { q.setFromAxisAngle(up, a); m4.compose(p.set(x, y, z), q, sc.set(s, s * (0.9 + (a % 1) * 0.25), s)); im.setMatrixAt(i, m4); });
    group.add(im);
  });
  // Felsen: auf steilen Flächen und vereinzelt im Gelände
  const rocks = [];
  for (let gz = 2; gz < CH; gz += 7) for (let gx = 2; gx < CH; gx += 7) {
    const ix = Math.round((x0 + gx) / 7), iz = Math.round((z0 + gz) / 7), x = x0 + gx + (hash2(ix + 2, iz) - 0.5) * 5, z = z0 + gz + (hash2(ix, iz + 2) - 0.5) * 5, s = -z;
    const u = x - center(s), au = Math.abs(u); if (au < pwAt(s) + 4) continue;
    const e = 1.2, sl = Math.hypot(groundH(x + e, z) - groundH(x - e, z), groundH(x, z + e) - groundH(x, z - e)) / (2 * e);
    if (hash2(ix + 7, iz + 7) > (sl > 0.65 ? 0.55 : 0.04)) continue;
    const s2 = 0.8 + hash2(ix, iz) * 2.2; rocks.push([x, groundH(x, z) - s2 * 0.3, z, s2, hash2(ix + 3, iz) * 6]);
    colliders.push({ x, z, r: s2 * 0.85, top: groundH(x, z) + s2, kind: 'rock' });
  }
  if (rocks.length) {
    const im = new THREE.InstancedMesh(ROCK, rockMat, rocks.length); im.castShadow = true; im.receiveShadow = true;
    rocks.forEach(([x, y, z, s, a], i) => { q.setFromEuler(new THREE.Euler(a * 0.3, a, a * 0.2)); m4.compose(p.set(x, y, z), q, sc.set(s * 1.3, s * 0.8, s)); im.setMatrixAt(i, m4); });
    group.add(im);
  }
  // Pistenmarkierungen links/rechts alle 24 m
  const marks = [];
  for (let s = Math.ceil(-(z0 + CH) / 24) * 24; s <= -z0; s += 24) { if (s < 30) continue; const pw = pwAt(s); for (const sd of [-1, 1]) { const x = center(s) + sd * (pw + 1.5); if (x >= x0 && x < x0 + CH) marks.push([x, groundH(x, -s), -s]); } }
  if (marks.length) { const im = new THREE.InstancedMesh(MARKER, propMat, marks.length); marks.forEach(([x, y, z], i) => { m4.makeTranslation(x, y - 0.1, z); im.setMatrixAt(i, m4); }); im.castShadow = true; group.add(im); }
  // Slalomtore
  for (let i = Math.floor(-(z0 + CH) / 28); i <= Math.ceil(-z0 / 28); i++) {
    const G = gateSlot(i); if (!G || -G.s < z0 || -G.s >= z0 + CH || G.x < x0 || G.x >= x0 + CH) continue;
    const m = new THREE.Mesh(GATE[G.red ? 0 : 1], propMat); m.position.set(G.x, groundH(G.x, -G.s) - 0.15, -G.s); m.castShadow = true; group.add(m);
  }
  // Kicker als eigener Schnee-Keil (Physik rechnet dieselbe Form)
  for (let i = Math.floor((-(z0 + CH) - 30) / 55) - 1; i <= Math.ceil((-z0 - 30) / 55) + 1; i++) {
    const k = kickerSlot(i); if (!k || -k.s < z0 || -k.s >= z0 + CH) continue;
    group.add(kickerMesh(k));
    if (k.x >= x0 && k.x < x0 + CH) for (const sd of [-1, 1]) { const m = new THREE.Mesh(MARKER, propMat); m.position.set(k.x + sd * (k.W / 2 + 0.5), heightAt(k.x, -k.s + 0.3) - 0.2, -k.s + 0.4); group.add(m); }
  }
  // Liftstützen
  for (let j = Math.floor(-(z0 + CH) / 80); j <= Math.ceil(-z0 / 80); j++) {
    const s = j * 80 + 40, x = center(s) + LIFT_U, z = -s; if (z < z0 || z >= z0 + CH || x < x0 || x >= x0 + CH) continue;
    const m = new THREE.Mesh(PYLON, propMat); const h = groundH(x, z); m.position.set(x, h - 0.3, z); m.rotation.y = Math.atan2(center(s + 40) - center(s - 40), -80) + Math.PI; m.castShadow = true; group.add(m);
    colliders.push({ x, z, r: 0.8, top: h + 11, kind: 'pylon' });
    const pts = []; const A = pylonTop(j), B = pylonTop(j + 1);
    for (const off of [-1.6, 1.6]) for (let t = 0; t < 8; t++) { const a = cablePoint(A, B, t / 8, off), b = cablePoint(A, B, (t + 1) / 8, off); pts.push(a, b); }
    const lg = new THREE.BufferGeometry().setFromPoints(pts); group.add(new THREE.LineSegments(lg, cableMat));
  }
  if (cz * CH <= 0 && (cz + 1) * CH > 0 && cx * CH <= center(0) && (cx + 1) * CH > center(0)) { const a = startArch(); a.position.set(center(2), baseH0(2), -2); group.add(a); }
  return { group, colliders };
}
const baseH0 = (s) => groundH(center(s), -s);

function kickerMesh(k) {
  const n = 12, W = k.W, pts = [], cl = [], ix = [], top = new THREE.Color(0xeef4fc), side = new THREE.Color(0xc9d7ea), lip = new THREE.Color(0x2f6fd6);
  const add = (x, y, z, c) => { pts.push(x, y, z); cl.push(c.r, c.g, c.b); return pts.length / 3 - 1; };
  const rows = [];
  for (let t = 0; t <= n; t++) {
    const s = k.s - k.L + (k.L * t) / n, z = -s, xl = k.x - W / 2, xr = k.x + W / 2;
    const hl = groundH(xl, z), hr = groundH(xr, z), kh = k.H * Math.pow(t / n, 1.7);
    const c = t === n ? lip : top;
    rows.push([add(xl, hl + kh + 0.04, z, c), add(xr, hr + kh + 0.04, z, c), add(xl, hl - 0.3, z, side), add(xr, hr - 0.3, z, side), add(xl, hl + kh + 0.04, z, side), add(xr, hr + kh + 0.04, z, side)]);
  }
  for (let t = 0; t < n; t++) {
    const [a, b, , , sa, sb] = rows[t], [c, d, , , sc2, sd] = rows[t + 1], la = rows[t][2], lb = rows[t][3], lc = rows[t + 1][2], ld = rows[t + 1][3];
    ix.push(a, b, c, b, d, c);
    ix.push(la, sa, lc, sa, sc2, lc); ix.push(lb, ld, sb, sb, ld, sd);
  }
  // Absprungkante (Vorderwand)
  const [a, b, la, lb] = rows[n]; ix.push(a, la, b, b, la, lb);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, kickMat); m.castShadow = true; m.receiveShadow = true; return m;
}

// ---------- Sessellift
const pyCache = new Map();
export function pylonTop(j) {
  let v = pyCache.get(j); if (v) return v;
  const s = j * 80 + 40, x = center(s) + LIFT_U; v = new THREE.Vector3(x, groundH(x, -s) + 10.7, -s); pyCache.set(j, v); return v;
}
function cablePoint(A, B, t, off) {
  const dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
  return new THREE.Vector3(A.x + dx * t + nx * off, A.y + (B.y - A.y) * t - Math.sin(Math.PI * t) * 1.3, A.z + dz * t + nz * off);
}
export function createLift(scene) {
  const N = 36, SP = 24;
  const chairG = mergeGeometries([boxG(0.08, 2.4, 0.08, 0x2a2e36, 0, 0.6), boxG(1.9, 0.12, 0.7, 0x2a2e36, 0, 0.45, 0.1), boxG(1.9, 0.6, 0.08, 0xd8262e, 0, 0.55, -0.25), boxG(1.9, 0.08, 0.7, 0xd8262e, 0, 0.55, 0.1)]);
  const riderG = mergeGeometries([boxG(0.42, 0.55, 0.32, 0xffffff, 0, 0.6, 0.05), boxG(0.28, 0.28, 0.28, 0xffd0a0, 0, 1.15, 0.05), boxG(0.32, 0.14, 0.32, 0xffffff, 0, 1.4, 0.05), boxG(0.4, 0.14, 0.7, 0x2a2e36, 0, 0.5, 0.35)]);
  const chairs = new THREE.InstancedMesh(chairG, propMat, N * 2), riders = new THREE.InstancedMesh(riderG, propMat, N * 4);
  chairs.castShadow = true; riders.castShadow = true; chairs.frustumCulled = false; riders.frustumCulled = false;
  const jacket = [0xe0262e, 0x1f5fd6, 0xf2c230, 0x2aa86a, 0xff6a1a, 0x8a3ad6, 0x111111, 0xf2f2f2].map((c) => new THREE.Color(c));
  for (let i = 0; i < N * 4; i++) riders.setColorAt(i, jacket[i % jacket.length]);
  scene.add(chairs, riders);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), up = new THREE.Vector3(0, 1, 0);
  return {
    update(sPlayer, time) {
      let nc = 0, nr = 0;
      for (const [dir, off] of [[1, 1.6], [-1, -1.6]]) {
        const o = (((dir * time * 3.2) % SP) + SP) % SP, st = Math.floor((sPlayer - 220) / SP) * SP + o;
        for (let k = 0; k < N; k++) {
          const s = st + k * SP; if (s < 40) { m4.compose(p.set(0, -999, 0), q, zero); chairs.setMatrixAt(nc++, m4); continue; }
          const j = Math.floor((s - 40) / 80), t = (s - 40 - j * 80) / 80, A = pylonTop(j), B = pylonTop(j + 1), cp = cablePoint(A, B, t, off);
          q.setFromAxisAngle(up, Math.atan2(-(B.x - A.x), -(B.z - A.z)) + (dir > 0 ? Math.PI : 0));
          m4.compose(p.set(cp.x, cp.y - 2.9, cp.z), q, one); chairs.setMatrixAt(nc++, m4);
          const id = Math.round(s / SP);
          for (const sx of [-0.45, 0.45]) if (hash1(id * 13 + (sx > 0 ? 1 : 0) + (dir > 0 ? 7 : 0)) < 0.55 && nr < N * 4) { const v = new THREE.Vector3(sx, 0, 0).applyQuaternion(q); m4.compose(p.set(cp.x + v.x, cp.y - 2.9, cp.z + v.z), q, one); riders.setMatrixAt(nr++, m4); }
        }
      }
      for (; nr < N * 4; nr++) { m4.compose(p.set(0, -999, 0), q, zero); riders.setMatrixAt(nr, m4); }
      chairs.instanceMatrix.needsUpdate = true; riders.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- Verwaltung der Chunks
export function createWorld(scene) {
  const live = new Map();
  const key = (a, b) => `${a},${b}`;
  function want(x, z) {
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH), out = [];
    for (let j = cz - 5; j <= cz + 1; j++) for (let i = cx - 2; i <= cx + 2; i++) out.push([i, j, (i - cx) ** 2 + (j - cz) ** 2 * 0.5]);
    return out.sort((a, b) => a[2] - b[2]);
  }
  return {
    update(x, z, budget = 2) {
      const W = want(x, z), keep = new Set(W.map(([i, j]) => key(i, j)));
      let n = 0;
      for (const [i, j] of W) { const k = key(i, j); if (live.has(k)) continue; if (n++ >= budget) break; const c = buildChunk(i, j); scene.add(c.group); live.set(k, c); }
      for (const [k, c] of live) if (!keep.has(k)) { const [i, j] = k.split(',').map(Number), cx = Math.floor(x / CH), cz = Math.floor(z / CH); if (Math.abs(i - cx) > 3 || j - cz > 2 || cz - j > 6) { scene.remove(c.group); c.group.traverse((o) => { if ((o.isMesh || o.isLineSegments) && o.geometry && !o.isInstancedMesh && o.geometry !== PYLON && !GATE.includes(o.geometry) && o.geometry !== MARKER) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); live.delete(k); } }
    },
    colliders(x, z) {
      const out = [], cx = Math.floor(x / CH), cz = Math.floor(z / CH);
      for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) { const c = live.get(key(i, j)); if (c) for (const o of c.colliders) if (Math.abs(o.x - x) < 9 && Math.abs(o.z - z) < 9) out.push(o); }
      return out;
    },
    get count() { return live.size; },
  };
}
