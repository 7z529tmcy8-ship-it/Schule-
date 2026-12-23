// Kulisse für SAHARA SURF: Atlas-Ketten und Riesendünen ringsum, Steinbögen im Canyon, das verlassene Lehmdorf,
// See, Kanäle und Holzbrücken in der Oase, Palmstamm-Rails, Zeltlager an Start und Ziel, Kamele und Geländewagen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { baseH, center, groundH, pathById, pathX, rails, END, pisteInfo } from './terrain.js';
import { LAKE, CANALS, lakeLevel } from './terrain-sahara.js';
import { propMat, boxG, col } from './world.js';
import { ridge, peakMat, arch, signpost, textBoard } from './scenery.js';
import { hash1, fbm2 } from './noise.js';

const at = (s, u) => { const x = center(s) + u, z = -s; return [x, groundH(x, z), z]; };
const shade = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

// ---------- Hintergrund: rostrote Atlas-Ketten weit draußen, davor riesige Sanddünen
const ROCK_PAL = { snow: 0xd7a066, shade: 0xc28a52, rock: 0xa65538, dark: 0x7e3d2a };
const DUNE_PAL = { snow: 0xf1c987, shade: 0xe1ab66, rock: 0xd59d5a, dark: 0xc68d4d };
function buildRanges(scene) {
  const base = (s) => baseH(Math.max(-100, Math.min(END, s)));
  let seed = 101;
  // [Abstand, Höhe min, Höhe max, Länge, Breite, Palette, Schwelle, Zacken]
  const layers = [[520, 110, 210, 1100, 620, DUNE_PAL, 0.2, 0.15], [900, 200, 340, 1500, 900, DUNE_PAL, 0.2, 0.2], [1700, 480, 820, 2000, 1200, ROCK_PAL, 0.78, 1.2], [2500, 700, 1100, 2400, 1400, ROCK_PAL, 0.8, 1.4]];
  layers.forEach(([u0, hMin, hMax, len, wid, pal, thr, jag], li) => {
    for (let s = -900 + li * 260; s < END + 1400; s += len * 0.8) for (const side of [-1, 1]) {
      const H = hMin + hash1(seed * 3) * (hMax - hMin), u = side * (u0 + hash1(seed * 5) * 200), m = new THREE.Mesh(ridge(len, wid, H, seed, pal, thr, jag), peakMat);
      m.position.set(center(s) + u, base(s) - 50, -s); m.rotation.y = (hash1(seed * 9) - 0.5) * 0.6; scene.add(m); seed++;
    }
  });
  // Riesendüne hinter dem Start und Dünen am Talende
  for (const [s, u, len, wid, H] of [[-520, 0, 900, 700, 260], [-380, -380, 700, 500, 180], [-420, 420, 800, 600, 200], [END + 650, 0, 1400, 700, 170]]) {
    const m = new THREE.Mesh(ridge(len, wid, H, seed++, DUNE_PAL, 0.2, 0.15), peakMat); m.position.set(center(s) + u, base(s) - 45, -s); m.rotation.y = Math.PI / 2 + (hash1(seed) - 0.5) * 0.4; scene.add(m);
  }
}

// ---------- Natürliche Steinbögen
const archMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
function rockArch(span, H, R, seed) {
  const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, a = Math.PI * t; pts.push(new THREE.Vector3(-Math.cos(a) * span / 2, Math.sin(a) * H - 3 + (t < 0.15 || t > 0.85 ? 0 : 0), 0)); }
  const g0 = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, R, 7, false), g = g0.toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = (fbm2(x / 3 + seed, y / 3 + z) - 0.5) * R * 0.7; p.setXYZ(i, x + n * 0.6, y + n, z * (1.15 + 0.3 * Math.abs(x) / span) + n * 0.5); }
  g.computeVertexNormals();
  const cl = new Float32Array(p.count * 3), a = new THREE.Color(0xb4532f), b = new THREE.Color(0xd07a44), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) { c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(p.getY(i) * 0.9 + seed)); for (let k = 0; k < 3; k++) cl.set([c.r, c.g, c.b], (i + k) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); return g;
}
function buildArches(scene, colliders) {
  for (const [id, s, H, extra] of [['tor', 1150, 15, 10], ['schlucht', 1390, 12, 5], ['schlucht', 1700, 13, 5], ['plateau', 1600, 13, 6], ['schlucht', 1880, 11, 5]]) {
    const p = pathById(id), x = pathX(p, s), z = -s, w = p.w(s), span = 2 * w + extra * 2, y = groundH(x, z);
    const yaw = Math.atan2(-(pathX(p, s + 5) - pathX(p, s - 5)), 10);
    const m = new THREE.Mesh(rockArch(span, H, 1.6 + span * 0.03, s), archMat); m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = true; m.receiveShadow = true; scene.add(m);
    for (const sd of [-1, 1]) colliders.push({ x: x + Math.cos(yaw) * sd * span / 2, z: z - Math.sin(yaw) * sd * span / 2, r: 2.2, top: y + 6, kind: 'rock', msg: 'Felsbogen!' });
  }
}

// ---------- Verlassenes Dorf: Lehmhäuser mit Flachdächern entlang der Gassen, manche halb im Sand versunken
const MUD = [0xd8b98a, 0xcfa776, 0xc99a68, 0xe0c49a, 0xbf8f5c];
function house(parts, x, y, z, yaw, L, D, H, c, sunk, k, fs = 1) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
  const add = (w, h, d, color, lx, ly, lz) => { const g = boxG(w, h, d, color); g.rotateY(yaw); const [px, py, pz] = P(lx, ly, lz); g.translate(px, py, pz); parts.push(g); };
  add(D, H, L, c, 0, 0, 0);                                                       // Körper (D quer zur Gasse, L entlang)
  const tc = new THREE.Color(c).multiplyScalar(0.88).getHex();
  add(D + 0.3, 0.5, 0.3, tc, 0, H, L / 2); add(D + 0.3, 0.5, 0.3, tc, 0, H, -L / 2); add(0.3, 0.5, L, tc, D / 2, H, 0); add(0.3, 0.5, L, tc, -D / 2, H, 0);   // Dachbrüstung
  const face = (D / 2 + 0.02) * -fs;   // Fenster und Tür zur Gasse hin
  for (let i = 0; i < Math.max(1, Math.floor(L / 3.2)); i++) {
    const lz = -L / 2 + 1.6 + i * 3.2; if (lz > L / 2 - 1) break;
    if (H > 4.5) add(0.08, 0.7, 0.55, 0x3a2a1e, face, H - 1.6, lz);
    if (!sunk) add(0.08, i === 1 ? 2.0 : 0.6, i === 1 ? 1.0 : 0.5, i === 1 ? 0x6b4425 : 0x3a2a1e, face, i === 1 ? 0 : 1.5, lz);
  }
  if (hash1(k * 7) > 0.75) add(0.9, 1.2, 0.9, tc, D * 0.2, H, L * 0.25);   // Treppenaufgang aufs Dach
}
function buildVillage(scene, colliders) {
  const parts = MUD.map(() => []), prow = (pid, side, gap, D0, s0, s1, sunkP, k0) => {
    const p = pathById(pid); let s = s0, k = k0;
    while (s < s1) {
      const L = 6 + hash1(k * 3) * 6, D = D0 + hash1(k * 5) * 2.5, sc = s + L / 2, w = p.w(sc), u = p.off(sc) + side * (w + gap + D / 2);
      const x = center(sc) + u, z = -sc, yaw = Math.atan2(-(pathX(p, sc + 4) - pathX(p, sc - 4)), 8);
      pisteInfo(x, sc, PI);
      if (PI.d > D / 2 + 0.6 || PI.p === p) {
        let y = Infinity; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) y = Math.min(y, groundH(x + a * D / 2, z + b * L / 2));
        const sunk = hash1(k * 11) < sunkP, H = (hash1(k * 13) > 0.55 ? 6.2 : 3.6) + hash1(k) * 0.8, ci = Math.floor(hash1(k * 17) * MUD.length);
        house(parts[ci], x, y - (sunk ? 1.8 + hash1(k * 19) * 1.4 : 0.5), z, yaw, L, D, H, MUD[ci], sunk, k, side);
        for (let t = -L / 2 + D / 2; t <= L / 2 - D / 2 + 0.01; t += Math.max(1, D / 2)) colliders.push({ x: x + Math.sin(yaw) * t, z: z + Math.cos(yaw) * t, r: D / 2, top: y + H, kind: 'haus', msg: 'Hauswand!' });
      }
      s += L + 1.4 + hash1(k * 23) * 3.2; k++;
    }
  };
  prow('gasse', 1, 1.2, 6, 2090, 2645, 0.08, 1); prow('gasse', -1, 1.2, 6, 2095, 2645, 0.08, 400);
  prow('seitengasse', -1, 1.2, 6, 2110, 2620, 0.25, 800);
  prow('daecher', 1, 2.5, 7, 2110, 2620, 0.6, 1200);
  // Häuser, deren Flachdächer die Dächer-Line bilden: Sand weht bis aufs Dach, das Dach ist die Landefläche
  for (const T of pathById('daecher').tables) {
    const p = pathById('daecher'), sc = T.s + T.T / 2, x = pathX(p, sc), z = -sc, top = groundH(x, z), yaw = Math.atan2(-(pathX(p, sc + 4) - pathX(p, sc - 4)), 8);
    house(parts[3], x, top - T.H - 2.6, z, yaw, T.T + 1.2, T.W - 0.4, T.H + 2.52, MUD[3], true, 77);
  }
  // Wehrturm (Kasbah) am Dorfrand
  { const [x, y, z] = at(2330, -58), p = []; p.push(boxG(8, 14, 8, 0xc99a68, x, y - 1, z), boxG(9, 0.6, 9, 0xb58457, x, y + 13, z)); for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) p.push(boxG(1, 1.2, 1, 0xb58457, x + (i - 1.5) * 2.2, y + 13.6, z + sd * 4), boxG(1, 1.2, 1, 0xb58457, x + sd * 4, y + 13.6, z + (i - 1.5) * 2.2)); for (let i = 0; i < 3; i++) p.push(boxG(0.1, 1.1, 0.6, 0x3a2a1e, x - 4.03, y + 4 + i * 3, z)); parts[0].push(...p); colliders.push({ x, z, r: 5, top: y + 14, kind: 'haus', msg: 'Hauswand!' }); }
  parts.forEach((list) => { if (list.length) scene.add(shade(new THREE.Mesh(mergeGeometries(list), propMat))); });
}
const PI = { d: 0, du: 0, w: 0, p: null };

// ---------- Oase: See, Kanäle, Brücken
const waterMat = new THREE.MeshStandardMaterial({ color: 0x2cc3bb, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.9, emissive: 0x0b4a48, emissiveIntensity: 0.5 });
function buildOasis(scene, colliders) {
  const wl = lakeLevel(), cx = center(LAKE.s) + LAKE.u, cz = -LAKE.s;
  const lake = new THREE.Mesh(new THREE.CircleGeometry(LAKE.R * 1.02, 48), waterMat); lake.rotation.x = -Math.PI / 2; lake.scale.set(1, 1 / 0.8, 1); lake.position.set(cx, wl, cz); lake.receiveShadow = true; scene.add(lake);
  for (let gz = -LAKE.R / 0.8; gz <= LAKE.R / 0.8; gz += 8) for (let gx = -LAKE.R; gx <= LAKE.R; gx += 8) if (Math.hypot(gx, gz * 0.8) < LAKE.R * 0.88) colliders.push({ x: cx + gx, z: cz + gz, r: 5.5, top: wl + 1, kind: 'wasser', msg: 'Ins Wasser!' });
  const p = pathById('oase'), wood = [], rail = [];
  for (const C of CANALS) {
    // Wasserband im Kanal (nicht unter der Brücke)
    const pos = [], idx = []; let n = 0;
    for (let u = C.u0 - 3; u <= C.u1 + 3; u += 2) {
      const x = center(C.s) + u; pisteInfo(x, C.s, PI); const onBridge = PI.p === p && PI.d < 0.3;
      const y = Math.min(groundH(x, -C.s), groundH(x, -C.s - 0.6), groundH(x, -C.s + 0.6)) + 0.55;
      pos.push(x, onBridge ? y - 0.6 : y, -C.s + C.w, x, onBridge ? y - 0.6 : y, -C.s - C.w);
      if (n) idx.push((n - 1) * 2, n * 2, (n - 1) * 2 + 1, (n - 1) * 2 + 1, n * 2, n * 2 + 1); n++;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, waterMat));
    // Holzbrücke: Bohlen quer, Geländer an den Rändern
    const x0 = pathX(p, C.s), w = p.w(C.s), yaw = Math.atan2(-(pathX(p, C.s + 4) - pathX(p, C.s - 4)), 8);
    for (let k = -6; k <= 6; k++) {
      const s = C.s + k * 0.42, x = pathX(p, s), y = groundH(x, -s);
      const b = boxG(2 * w + 1.4, 0.12, 0.38, k % 3 ? 0x8a6238 : 0x7a5530); b.rotateY(yaw); b.translate(x, y - 0.02, -s); wood.push(b);
    }
    for (const sd of [-1, 1]) for (let k = -3; k <= 3; k++) {
      const s = C.s + k * 0.95, x = x0 + sd * (w + 0.6) + (pathX(p, s) - x0), y = groundH(x, -s);
      rail.push(boxG(0.14, 1.1, 0.14, 0x6a4a2c, x, y - 0.1, -s)); if (k < 3) { const r = boxG(0.1, 0.1, 0.98, 0x7a5530, x, y + 0.95, -s - 0.47); rail.push(r); }
    }
  }
  scene.add(shade(new THREE.Mesh(mergeGeometries([...wood, ...rail]), propMat)));
  // Palmstämme als Rails
  const logs = [];
  for (const R of rails()) {
    const a = new THREE.Vector3(R.x0, R.y0 - 0.2, R.z0), b = new THREE.Vector3(R.x1, R.y1 - 0.2, R.z1), L = a.distanceTo(b), c = new THREE.CylinderGeometry(0.24, 0.3, L + 1.2, 8);
    c.rotateX(Math.PI / 2); const m = new THREE.Matrix4().lookAt(b, a, new THREE.Vector3(0, 1, 0)); c.applyMatrix4(m); c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); logs.push(col(c, 0x7a5c3a));
    for (const t of [0.15, 0.5, 0.85]) { const x = R.x0 + (R.x1 - R.x0) * t, z = R.z0 + (R.z1 - R.z0) * t, y = R.y0 + (R.y1 - R.y0) * t, g = groundH(x, z); logs.push(boxG(0.7, Math.max(0.1, y - 0.4 - g), 0.7, 0xb07a4a, x, g - 0.1, z)); }
    const fr = boxG(2.2, 0.05, 1.2, 0x5b7a30); fr.rotateY(0.6); fr.translate(R.x0, R.y0 - 0.1, R.z0 + 0.6); logs.push(fr);
  }
  if (logs.length) scene.add(shade(new THREE.Mesh(mergeGeometries(logs.map((g) => g.index ? g.toNonIndexed() : g)), propMat)));
}

// ---------- Zelte, Geländewagen, Kamele
function tent(parts, x, y, z, yaw, c1, c2) {
  for (let i = 0; i < 5; i++) { const g = boxG(1.2, 2.6 - Math.abs(i - 2) * 0.55, 5, i % 2 ? c1 : c2, (i - 2) * 1.2, 0, 0); g.rotateY(yaw); g.translate(x, y, z); parts.push(g); }
  const d = boxG(0.9, 1.6, 0.1, 0x3a2414, 0, 0, -2.55); d.rotateY(yaw); d.translate(x, y, z); parts.push(d);
}
function jeepGeo(c) {
  return mergeGeometries([boxG(1.9, 0.9, 4.2, c, 0, 0.55), boxG(1.75, 0.8, 2.0, c, 0, 1.45, 0.35), boxG(1.6, 0.6, 1.9, 0x2c3a44, 0, 1.55, 0.35), boxG(1.95, 0.12, 4.3, 0x2a2a2a, 0, 0.5),
    ...[[-1, -1.3], [1, -1.3], [-1, 1.4], [1, 1.4]].map(([a, b]) => boxG(0.4, 0.8, 0.8, 0x1c1c1c, a * 0.95, 0.1, b)), boxG(0.5, 0.5, 0.5, 0x1c1c1c, 0, 1.0, 2.25), boxG(1.6, 0.25, 0.9, 0x8a6a45, 0, 1.9, -0.9)]);
}
function camelGeo() {
  const c = 0xc79a5e, d = 0xa97c45;
  return mergeGeometries([boxG(0.75, 0.75, 1.9, c, 0, 1.55), boxG(0.6, 0.55, 0.8, c, 0, 2.25, -0.05), boxG(0.32, 1.0, 0.32, c, 0, 1.85, 1.05), boxG(0.32, 0.32, 0.62, c, 0, 2.75, 1.25),
    ...[[-0.25, -0.7], [0.25, -0.7], [-0.25, 0.7], [0.25, 0.7]].map(([a, b]) => boxG(0.16, 1.4, 0.18, d, a, 0.15, b)), boxG(0.8, 0.12, 0.9, 0xb8342a, 0, 2.22, -0.05)]);
}
function buildLife(scene, colliders) {
  const parts = [];
  // Zeltlager neben dem Start und am Ziel
  for (const [s, u, yaw] of [[-18, 42, 0.3], [-30, 58, -0.2], [-10, -46, 2.8], [-26, -60, 3.3], [END + 10, 40, 0.2], [END + 26, 54, -0.3], [END + 18, -48, 3.1]]) {
    const [x, y, z] = at(s, u); tent(parts, x, y - 0.2, z, yaw, 0xb8342a, 0xf0e2c4); colliders.push({ x, z, r: 3.4, top: y + 3, kind: 'haus', msg: 'Zelt!' });
  }
  scene.add(shade(new THREE.Mesh(mergeGeometries(parts), propMat)));
  const JG = [jeepGeo(0xd8cdb0), jeepGeo(0xb8342a), jeepGeo(0x4d6b3a)], CG = camelGeo();
  // geparkte Geländewagen
  for (const [s, u, yaw, k] of [[-6, 30, 1.2, 0], [END + 4, 28, -1.1, 1], [END + 6, 33, -1.3, 2]]) { const [x, y, z] = at(s, u), m = new THREE.Mesh(JG[k], propMat); m.position.set(x, y - 0.15, z); m.rotation.y = yaw; scene.add(shade(m)); colliders.push({ x, z, r: 2.2, top: y + 2, kind: 'haus', msg: 'Geländewagen!' }); }
  // fahrende Geländewagen auf einer Piste weit links, Kamelkarawane rechts
  const movers = [];
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(JG[i], propMat); m.castShadow = true; scene.add(m); movers.push({ m, u: -205 - i * 6, s0: 150 + i * 900, v: 11 + i * 2, range: [80, 3900], jeep: true }); }
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(CG, propMat); m.castShadow = true; scene.add(m); movers.push({ m, u: 175 + Math.sin(i) * 1.5, s0: 600 - i * 4.2, v: 1.3, range: [200, 3700], camel: i }); }
  const tmp = { x: 0, y: 0, z: 0 };
  return (time) => {
    for (const M of movers) {
      const L = M.range[1] - M.range[0], d = ((M.s0 - M.range[0] + M.v * time) % (2 * L) + 2 * L) % (2 * L), back = d > L, s = M.range[0] + (back ? 2 * L - d : d);
      const u = M.u + Math.sin(s / 90) * 14, x = center(s) + u, z = -s, y = groundH(x, z);
      const ya = Math.atan2(-(center(s + 6) - center(s - 6) + Math.cos(s / 90) * 14 * 12 / 90), 12) + (back ? 0 : Math.PI);
      tmp.x = x; tmp.y = y; tmp.z = z;
      M.m.position.set(x, y + (M.camel != null ? Math.abs(Math.sin(time * 3 + M.camel)) * 0.12 : Math.sin(time * 9 + M.u) * 0.05), z); M.m.rotation.y = ya;
    }
  };
}

export function createScenery(scene) {
  const colliders = [], updaters = [];
  buildRanges(scene);
  buildArches(scene, colliders);
  buildVillage(scene, colliders);
  buildOasis(scene, colliders);
  updaters.push(buildLife(scene, colliders));
  const sand = '#f3e3c3';
  for (const [s, w, c] of [[3, 'START', '#b8342a'], [END - 40, 'ZIEL', '#1f5fd6']]) { const [x, y, z] = at(s, 0), g = arch(w, c, 0x6a4a2c); g.position.set(x, y - 0.3, z); scene.add(g); for (const sd of [-1, 1]) colliders.push({ x: x + sd * 9, z, r: 0.5, top: y + 6.5, kind: 'schild' }); }
  { const [x, y, z] = at(1125, 0), g = arch('ROTER CANYON', '#9a3b22', 0x6a4a2c); g.position.set(x, y - 0.3, z); g.scale.set(1.5, 1, 1); scene.add(g); }
  { const [x, y, z] = at(3245, 0), g = arch('FREESTYLE', '#d9701a', 0x6a4a2c); g.position.set(x, y - 0.3, z); g.scale.set(1.6, 1, 1); scene.add(g); }
  const sp = (s, list) => { const [x, y, z] = at(s, 0), g = signpost(list, sand); g.position.set(x, y, z); scene.add(g); colliders.push({ x, z, r: 0.3, top: y + 3.5, kind: 'schild' }); };
  sp(92, [['Dünenkamm', '#d8262e', -1], ['Dünenwelle', '#1f5fd6', 1]]);
  sp(1170, [['Schlucht', '#15161a', -1], ['Plateaus', '#d8262e', 1]]);
  sp(2068, [['Seitengasse', '#d8262e', -1], ['Hauptgasse', '#1f5fd6', 0], ['Dächer-Line', '#ff7a1a', 1]]);
  sp(3236, [['Freestyle-Line', '#ff7a1a', -1], ['Wüstental', '#1f5fd6', 0], ['Dünenroller', '#d8262e', 1]]);
  { const g = textBoard(10, 1.6, [['OASE', '#ffffff', 80]], '#1f8a7a'); const [x, y, z] = at(2650, 26); g.position.set(x, y + 2.6, z); g.rotation.y = -0.3; scene.add(g); const pole = new THREE.Mesh(mergeGeometries([boxG(0.25, 2.6, 0.25, 0x6a4a2c, x - 4, y, z), boxG(0.25, 2.6, 0.25, 0x6a4a2c, x + 4, y, z)]), propMat); scene.add(pole); }
  // Fähnchen an den großen Kickern
  const flags = [];
  for (const id of ['freestyle', 'tal', 'plateau']) for (const T of pathById(id).tables) { const x = pathX(pathById(id), T.s); for (const sd of [-1, 1]) { const fx = x + sd * (T.W / 2 + 2.2), y = groundH(fx, -T.s); flags.push(boxG(0.08, 2.2, 0.08, 0x4a3420, fx, y, -T.s), boxG(0.9, 0.6, 0.04, 0xd9701a, fx + 0.45, y + 1.5, -T.s)); } }
  scene.add(new THREE.Mesh(mergeGeometries(flags), propMat));
  return { colliders, update(dt, time) { for (const u of updaters) u(time); } };
}
