// Kulisse für SAHARA SURF: Atlas-Ketten und Riesendünen ringsum, Steinbögen im Canyon, das verlassene Lehmdorf,
// See, Kanäle und Holzbrücken in der Oase, Palmstamm-Rails, Zeltlager an Start und Ziel, Kamele und Geländewagen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { baseH, center, groundH, groundVis, pathById, pathX, rails, END, pisteInfo } from './terrain.js';
import { LAKE, CANALS, lakeLevel, PARK } from './terrain-sahara.js';
import { PARK_T } from './fs-park.js';
import { propMat, boxG, col } from './world.js';
import { arch, signpost, textBoard } from './props.js';
import { hash1, fbm2, sm, clamp } from './noise.js';
import { waterNormals } from './sandtex.js';
import { createMirrorLake } from './gfx.js';
import { terrainFx } from './world.js';

const at = (s, u) => { const x = center(s) + u, z = -s; return [x, groundH(x, z), z]; };
const shade = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

// ---------- Hintergrund: geschwungene Riesendünen (weiche Luvseite, scharfer Kamm, steile Leeseite) und dahinter
// geschichtete Sandstein-Tafelberge statt spitzer Pyramiden
const bgMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
const mesaMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
function megaDune(len, wid, H, seed) {
  const nu = 30, nv = 16, pos = [], cl = [], idx = [], c = new THREE.Color(), lit = new THREE.Color(0xf2c98a), lee = new THREE.Color(0xd9984f), crest = new THREE.Color(0xf7dba6);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = (i / nu - 0.5) * len, v = (j / nv - 0.5) * wid, vc = wid * 0.12 * Math.sin(u / len * 5 + seed) + wid * 0.06 * Math.sin(u / len * 13 + seed * 2);
    const env = sm(clamp(1 - Math.abs(u) / (len / 2))) ** 0.6, Hl = H * (0.75 + 0.25 * Math.sin(u / len * 7 + seed * 3)) * env;
    const d = v - vc, h = d < 0 ? Hl * Math.max(0, 1 - (-d / (wid * 0.55)) ** 1.6) : Hl * Math.max(0, 1 - (d / (wid * 0.2)) ** 1.15);
    pos.push(u, h, v); const k = d < 0 ? 0 : clamp(d / (wid * 0.06)); c.copy(lit).lerp(lee, k * 0.7); if (Math.abs(d) < wid * 0.015) c.copy(crest); cl.push(c.r, c.g, c.b);
    if (i < nu && j < nv) { const q = j * (nu + 1) + i; idx.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const STRATA = [0xa9603f, 0xbe7a52, 0xc78a5c, 0xa35b3c, 0xd09a6a, 0x9a573a].map((h) => new THREE.Color(h));   // v2: gedämpfte Schichten
function mesa(R, H, seed) {
  // Tafelberg: Schuttfuß, drei Felsstufen, flache Hochfläche; Schichtfarben nach Höhe
  const na = 40, nr = 9, pos = [], cl = [], c = new THREE.Color();
  const P = (k, r) => { const a = (k / na) * Math.PI * 2, rad = R * (r / nr) * (0.8 + 0.3 * fbm2(Math.cos(a) * 1.5 + seed, Math.sin(a) * 1.5)), t = 1 - r / nr;
    const hh = H * (0.25 * sm(clamp(t / 0.35)) + 0.3 * sm(clamp((t - 0.35) / 0.1)) + 0.25 * sm(clamp((t - 0.55) / 0.08)) + 0.2 * sm(clamp((t - 0.72) / 0.06)));
    return [Math.cos(a) * rad, hh, Math.sin(a) * rad]; };
  for (let k = 0; k < na; k++) for (let r = 0; r < nr; r++) {
    const A = P(k, r), B = P(k + 1, r), C = P(k, r + 1), D = P(k + 1, r + 1);
    const y = (A[1] + D[1]) / 2 / H; c.copy(STRATA[Math.floor((y * 9 + hash1(seed + k * 0)) ) % STRATA.length]); if (y > 0.97) c.set(0xd99a5e);
    for (const q of [A, B, C, B, D, C]) { pos.push(...q); cl.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.computeVertexNormals(); return g;
}
const SINK_U = 900, SINK_R = 34;
function sinkUnderGround(g) {
  const P = g.attributes.position; let moved = 0;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), s = -z, u = Math.abs(x - center(s));
    if (u > SINK_U) continue;
    let lo = groundH(x, z); if (y < lo - 40) continue;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; lo = Math.min(lo, groundH(x + Math.cos(a) * SINK_R, z + Math.sin(a) * SINK_R)); }
    if (y > lo - 2.5) { P.setY(i, lo - 2.5); moved++; }
  }
  if (moved) { P.needsUpdate = true; g.computeVertexNormals(); }
  return moved;
}
export { sinkUnderGround };
function buildRanges(scene) {
  const base = (s) => baseH(Math.max(-100, Math.min(END, s)));
  let seed = 101; const dunes = [], mesas = [];
  // zwei Reihen Riesendünen, Kämme schräg zur Abfahrt; dahinter Tafelberge in Gruppen
  for (const [u0, H0, len] of [[380, 70, 900], [700, 130, 1300]]) for (let s = -700 + (u0 > 500 ? 400 : 0); s < END + 1300; s += len * 0.7) for (const side of [-1, 1]) {
    const H = H0 * (0.7 + 0.6 * hash1(seed * 3)), u = side * (u0 + hash1(seed * 5) * 180), g = megaDune(len, len * 0.45, H, seed);
    g.rotateY(0.35 * side + (hash1(seed * 9) - 0.5) * 0.4); g.translate(center(s) + u, base(s) - 8, -s); dunes.push(g); seed++;
  }
  for (let s = -400; s < END + 1600; s += 520) for (const side of [-1, 1]) {
    if (hash1(seed * 7) < 0.25) { seed++; continue; }
    const R = 160 + hash1(seed * 3) * 200, H = 120 + hash1(seed * 11) * 180, u = side * (1250 + hash1(seed * 5) * 900), g = mesa(R, H, seed);
    g.translate(center(s) + u, base(s) - 20, -s); mesas.push(g); seed++;
  }
  // Riesendüne hinter dem Start und Dünen am Talende
  for (const [s, u, len, H] of [[-560, 0, 1100, 240], [-420, -420, 800, 170], [-460, 430, 900, 190], [END + 2450, 0, 1500, 160]]) { const g = megaDune(len, len * 0.5, H, seed++); g.rotateY(Math.PI / 2 * 0 + (hash1(seed) - 0.5) * 0.3); g.translate(center(s) + u, base(s) - 30, -s); dunes.push(g); }
  // Kulissen-Dünen dürfen nirgends, wo man hinfahren kann, aus dem echten Gelände ragen: sonst fährt man durch eine Düne
  // ohne Boden hindurch und die Kamera steckt im Sand. Punkte nahe der Strecke werden unter das Gelände gesenkt
  // (tiefster Punkt der Umgebung, damit auch die groben Dreiecke dazwischen nicht herausschauen).
  for (const g of dunes) sinkUnderGround(g);
  scene.add(new THREE.Mesh(mergeGeometries(dunes), bgMat));
  const m = new THREE.Mesh(mergeGeometries(mesas), mesaMat); scene.add(m);
}

// ---------- Natürliche Steinbögen
const archMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
function rockArch(span, H, R, seed) {
  // natürlicher Sandsteinbogen: unregelmäßiger, dicker Querschnitt, Füße breit und tief im Boden, oben abgeflacht,
  // Schichtfarben nach Höhe, einzelne Ausbrüche an der Unterseite
  const n = 24, prof = [[-1, 0.1], [-1.25, 0.55], [-0.85, 1], [0, 1.1], [0.9, 0.95], [1.2, 0.5], [0.95, 0.05], [0, -0.1]], np = prof.length;
  const ring = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, a = Math.PI * t, crown = Math.sin(a), foot = 1 - crown, x = -Math.cos(a) * span / 2 * (1 + foot * 0.15);
    const yc = Math.sin(a) ** 0.8 * H - 4 * foot ** 2 - 2, th = R * (1.1 + foot ** 1.5 * 2.4) * (0.85 + 0.3 * fbm2(t * 3 + seed, 1)), wd = R * (1.5 + foot ** 1.5 * 2.2);
    ring.push(prof.map(([u, v], j) => { const jit = fbm2(t * 5 + j * 1.7, seed + j) - 0.5; return [x + jit * R * 0.5, yc + (v - 0.5) * th + jit * R * 0.6, u * wd * (1 + jit * 0.35)]; }));
  }
  const pos = [], cl = [], c = new THREE.Color();
  for (let k = 0; k < n; k++) for (let j = 0; j < np; j++) {
    const A = ring[k][j], B = ring[k + 1][j], C = ring[k][(j + 1) % np], D = ring[k + 1][(j + 1) % np];
    const y = (A[1] + D[1]) / 2, band = Math.floor(y / 1.6 + fbm2(k * 0.3, seed) * 2); c.copy(STRATA[((band % STRATA.length) + STRATA.length) % STRATA.length]); if (j === 3 && k > 3 && k < n - 3) c.lerp(new THREE.Color(0xe2b27a), 0.4);
    for (const q of [A, C, B, B, C, D]) { pos.push(...q); cl.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.computeVertexNormals(); return g;
}
function buildArches(scene, colliders) {
  for (const [id, s, H, extra] of [['tor', 1150, 15, 10], ['schlucht', 1390, 12, 5], ['schlucht', 1700, 13, 5], ['plateau', 1600, 13, 6], ['schlucht', 1880, 11, 5]]) {
    const p = pathById(id), x = pathX(p, s), z = -s, w = p.w(s), span = 2 * w + extra * 2, y = groundH(x, z);
    const yaw = Math.atan2(-(pathX(p, s + 5) - pathX(p, s - 5)), 10);
    const m = new THREE.Mesh(rockArch(span, H, 2.4 + span * 0.055, s), archMat); m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = true; m.receiveShadow = true; scene.add(m);
    for (const sd of [-1, 1]) colliders.push({ x: x + Math.cos(yaw) * sd * span / 2, z: z - Math.sin(yaw) * sd * span / 2, r: 2.2, top: y + 6, kind: 'rock', msg: 'Felsbogen!' });
  }
}

// ---------- Kasbah-Dorf: Lehmbauten mit Flachdächern, Zinnen, Holzbalken, Bogentüren, Dachterrassen, Höfe, Marktstände
const MUD = [0xd2a57a, 0xc4966b, 0xd8b088, 0xbb8d63, 0xcc9e72];   // v2: natürliche Ocker-/Lehmtöne statt Orange
const DOORS = [0x2f6f8f, 0x3d7a4a, 0x7a3b22, 0x2a5a9a];
function house(parts, x, y, z, yaw, L, D, H, c, sunk, k, fs = 1) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
  const add = (w, h, d, color, lx, ly, lz, g0) => { const g = g0 ?? boxG(w, h, d, color); g.rotateY(yaw); const [px, py, pz] = P(lx, ly, lz); g.translate(px, py, pz); parts.push(g); return g; };
  const tc = new THREE.Color(c).multiplyScalar(0.86).getHex(), lc = new THREE.Color(c).lerp(new THREE.Color(0xf3dcb4), 0.35).getHex();
  // Körper: unten breiter (Stampflehm), oben leicht eingezogen
  add(D + 0.4, H * 0.5, L + 0.4, c, 0, 0, 0); add(D, H * 0.5 + 0.02, L, c, 0, H * 0.5 - 0.02, 0);
  // Brüstung, bei Türmen und jedem dritten Haus mit gestuften Zinnen
  const crenel = H > 5.5 || k % 3 === 0;
  add(D + 0.3, 0.6, 0.3, tc, 0, H, L / 2); add(D + 0.3, 0.6, 0.3, tc, 0, H, -L / 2); add(0.3, 0.6, L, tc, D / 2, H, 0); add(0.3, 0.6, L, tc, -D / 2, H, 0);
  if (crenel) { for (let t = -L / 2 + 0.45; t < L / 2; t += 1.1) for (const sd of [-1, 1]) add(0.36, 0.6, 0.5, tc, sd * D / 2, H + 0.6, t); for (let t = -D / 2 + 0.45; t < D / 2; t += 1.1) for (const sd of [-1, 1]) add(0.5, 0.6, 0.36, tc, t, H + 0.6, sd * L / 2); }
  // Holzbalken-Köpfe unter dem Dach zur Gasse hin, Zierband
  const face = (D / 2 + 0.02) * -fs;
  for (let t = -L / 2 + 0.6; t < L / 2 - 0.3; t += 0.9) add(0.5, 0.16, 0.16, 0x5a3a22, face - 0.12 * fs, H - 0.55, t);
  add(0.06, 0.3, L * 0.9, lc, face - 0.02 * fs, H - 1.1, 0);
  // Bogentür mit Rahmen und kleine Fenster mit Gittern
  const nd = Math.max(1, Math.floor(L / 3.4));
  for (let i = 0; i < nd; i++) {
    const lz = -L / 2 + 1.7 + i * 3.4; if (lz > L / 2 - 1) break;
    if (!sunk && i === Math.floor(nd / 2)) {
      add(0.1, 2.7, 1.7, lc, face, 0, lz); add(0.12, 2.0, 1.1, DOORS[k % DOORS.length], face - 0.02 * fs, 0.05, lz);
      const ar = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 10, 1, false, 0, Math.PI); ar.rotateX(Math.PI / 2); ar.rotateY(Math.PI / 2); add(0, 0, 0, 0, face - 0.03 * fs, 2.05, lz, col(ar, DOORS[k % DOORS.length]));
    } else {
      add(0.1, 1.0, 0.85, lc, face, 1.3, lz); add(0.12, 0.75, 0.6, 0x2a1d14, face - 0.02 * fs, 1.42, lz);
      for (const o of [-0.15, 0.15]) add(0.16, 0.75, 0.05, 0x6b4a2c, face - 0.05 * fs, 1.42, lz + o);
    }
    if (H > 4.5) { add(0.1, 0.9, 0.75, lc, face, H - 2.4, lz + 0.4); add(0.12, 0.7, 0.5, 0x2a1d14, face - 0.02 * fs, H - 2.3, lz + 0.4); }
  }
  // Dachterrasse: Teppich über der Brüstung, Pflanzkübel, Wassertonne, manchmal ein Sonnensegel
  if (!sunk && hash1(k * 7) > 0.45) {
    add(0.05, 1.1, 1.4, [0xb8342a, 0x1f5fa8, 0xd98a1a][k % 3], face - 0.08 * fs, H - 0.55, (hash1(k) - 0.5) * L * 0.5);
    add(0.6, 0.6, 0.6, 0x9a5a32, -face * 0.5, H + 0.05, L * 0.3); add(0.7, 0.7, 0.7, 0x4f7f2e, -face * 0.5, H + 0.6, L * 0.3);
    if (hash1(k * 9) > 0.5) { add(0.08, 2.2, 0.08, 0x5a3a22, 0, H, -L * 0.3); add(0.08, 2.2, 0.08, 0x5a3a22, -face, H, -L * 0.3); const sail = boxG(D * 0.9, 0.05, 2.6, 0xf2e6cc); sail.rotateX(0.15); add(0, 0, 0, 0, -face * 0.5, H + 2.2, -L * 0.3, sail); }
  }
  if (hash1(k * 7) > 0.75) add(0.9, 1.2, 0.9, tc, D * 0.2, H, L * 0.25);   // Treppenhaus aufs Dach
}
// Kasbah-Turm: verjüngt, mit Ornamentband und Zinnen
function tower(parts, x, y, z, H, c) {
  const tc = new THREE.Color(c).multiplyScalar(0.85).getHex(), lc = new THREE.Color(c).lerp(new THREE.Color(0xf3dcb4), 0.35).getHex();
  for (let i = 0; i < 4; i++) { const w = 7.6 - i * 0.5; parts.push(boxG(w, H / 4 + 0.05, w, c, x, y - 1 + i * H / 4, z)); }
  parts.push(boxG(6.4, 0.8, 6.4, lc, x, y - 1 + H - 2.2, z), boxG(6.6, 0.6, 6.6, tc, x, y - 1 + H, z));
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) parts.push(boxG(0.9, 1.3, 0.9, tc, x + (i - 1.5) * 1.9, y - 1 + H + 0.6, z + sd * 3), boxG(0.9, 1.3, 0.9, tc, x + sd * 3, y - 1 + H + 0.6, z + (i - 1.5) * 1.9));
  for (let i = 0; i < 4; i++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = 7.6 - Math.min(3, Math.floor((3 + i * 3) / (H / 4))) * 0.5; parts.push(boxG(dz ? 0.5 : 0.1, 0.9, dz ? 0.1 : 0.5, 0x2a1d14, x + dx * (w / 2 + 0.02), y + 2.5 + i * 3, z + dz * (w / 2 + 0.02))); }
}
// Marktstand: Pfosten, schräges Stoffdach mit Streifen, Tisch mit Waren (Gewürzkegel, Körbe, Töpfe)
function stall(parts, x, y, z, yaw, k) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), add = (g, lx, ly, lz) => { g.rotateY(yaw); g.translate(x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs); parts.push(g); };
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(boxG(0.1, a > 0 ? 2.2 : 2.6, 0.1, 0x5a3a22), a * 0.8, 0, b * 1.2);
  const cl = [[0xb8342a, 0xf2e6cc], [0x1f5fa8, 0xf2e6cc], [0xd98a1a, 0x7a2a1a]][k % 3];
  for (let i = 0; i < 5; i++) { const g = boxG(1.9, 0.05, 0.52, cl[i % 2]); g.rotateZ(0.2); add(g, 0, 2.35, -1.05 + i * 0.52); }
  add(boxG(1.4, 0.8, 2.2, 0x7a5233), 0, 0, 0);
  for (let i = 0; i < 4; i++) { const cn = new THREE.ConeGeometry(0.22, 0.32, 8); cn.translate(0, 0.96, 0); add(col(cn, [0xc4461e, 0xe0a020, 0x8a6a2a, 0x6a8a2a][(i + k) % 4]), (i % 2 - 0.5) * 0.6, 0, -0.75 + i * 0.5); }
  const pot = new THREE.CylinderGeometry(0.25, 0.18, 0.4, 8); pot.translate(0, 0.2, 0); add(col(pot, 0xa0522d), -1.1, 0, 0.6);
}
function buildVillage(scene, colliders) {
  const parts = [], prow = (pid, side, gap, D0, s0, s1, sunkP, k0, stalls) => {
    const p = pathById(pid); let s = s0, k = k0, prev = null;
    while (s < s1) {
      const L = 6 + hash1(k * 3) * 6, D = D0 + hash1(k * 5) * 2.5, sc = s + L / 2, w = p.w(sc), u = p.off(sc) + side * (w + gap + D / 2);
      const x = center(sc) + u, z = -sc, yaw = Math.atan2(-(pathX(p, sc + 4) - pathX(p, sc - 4)), 8);
      pisteInfo(x, sc, PI);
      if (PI.d > D / 2 + 0.6 || PI.p === p) {
        let y = Infinity; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) y = Math.min(y, groundH(x + a * D / 2, z + b * L / 2));
        const sunk = hash1(k * 11) < sunkP, H = (hash1(k * 13) > 0.55 ? 6.4 : 3.8) + hash1(k) * 1.4, ci = Math.floor(hash1(k * 17) * MUD.length);
        house(parts, x, y - (sunk ? 1.8 + hash1(k * 19) * 1.4 : 0.5), z, yaw, L, D, H, MUD[ci], sunk, k, side);
        for (let t = -L / 2 + D / 2; t <= L / 2 - D / 2 + 0.01; t += Math.max(1, D / 2)) colliders.push({ x: x + Math.sin(yaw) * t, z: z + Math.cos(yaw) * t, r: D / 2, top: y + H, kind: 'haus', msg: 'Hauswand!' });
        // Hofmauer zwischen zwei Häusern: geschlossene Gassenfront, mit Tor
        if (prev && !sunk && s - prev.e < 4.6 && s - prev.e > 0.8) { const ms = (prev.e + s) / 2, mu = p.off(ms) + side * (w + gap + 0.4), mx = center(ms) + mu, my = groundH(mx, -ms); const wall = boxG(0.5, 2.6, s - prev.e + 0.4, MUD[ci]); wall.rotateY(yaw); wall.translate(mx, my - 0.3, -ms); parts.push(wall); const gate = boxG(0.12, 1.9, 1.2, DOORS[(k + 1) % 4]); gate.rotateY(yaw); gate.translate(mx - side * 0.27 * Math.cos(yaw), my - 0.2, -ms); parts.push(gate); for (let t = prev.e; t <= s + 0.01; t += 0.9) { const wx = center(t) + p.off(t) + side * (w + gap + 0.4); colliders.push({ x: wx, z: -t, r: 0.45, top: my + 2.3, kind: 'haus', msg: 'Hofmauer!' }); } }
        if (stalls && !sunk && hash1(k * 29) > 0.4) { const su = p.off(sc) + side * (w + 1.8), sx = center(sc) + su; stall(parts, sx, groundH(sx, z) - 0.05, z, yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2), k); colliders.push({ x: sx, z, r: 1.1, top: groundH(sx, z) + 2.4, kind: 'haus', msg: 'Marktstand!' }); }
      }
      prev = { e: s + L }; s += L + 1.4 + hash1(k * 23) * 3.2; k++;
    }
  };
  prow('gasse', 1, 3.6, 6, 2090, 2645, 0.06, 1, true); prow('gasse', -1, 3.6, 6, 2095, 2645, 0.06, 400, true);
  prow('seitengasse', -1, 1.2, 6, 2110, 2620, 0.2, 800);
  prow('daecher', 1, 2.5, 7, 2110, 2620, 0.55, 1200);
  // Häuser, deren Flachdächer die Dächer-Line bilden: Sand weht bis aufs Dach, das Dach ist die Landefläche
  for (const T of pathById('daecher').tables) {
    const p = pathById('daecher'), sc = T.s + T.T / 2, x = pathX(p, sc), z = -sc, top = groundH(x, z), yaw = Math.atan2(-(pathX(p, sc + 4) - pathX(p, sc - 4)), 8);
    house(parts, x, top - T.H - 2.6, z, yaw, T.T + 1.2, T.W - 0.4, T.H + 2.52, MUD[3], true, 77);
  }
  // Kasbah-Türme am Dorfrand und an der Dorfmitte
  for (const [ss, uu, H] of [[2330, -62, 16], [2140, 58, 13], [2560, 64, 15]]) { const [x, y, z] = at(ss, uu); tower(parts, x, y, z, H, MUD[(ss / 10) % 5 | 0]); colliders.push({ x, z, r: 4.2, top: y + H, kind: 'haus', msg: 'Hauswand!' }); }
  scene.add(shade(new THREE.Mesh(mergeGeometries(parts.map((g) => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); return g; })), propMat)));
}
const PI = { d: 0, du: 0, w: 0, p: null };
let MIRROR = null;

// ---------- Oase: See, Kanäle, Brücken
// Wasser (v2): natürliches Türkis, nicht metallisch; Farbe nach Tiefe (Ufer hell und durchscheinend, Mitte dunkel), sanfte Wellen
const wn = waterNormals(256); wn.repeat.set(9, 11);
const lakeMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.14, metalness: 0, normalMap: wn, normalScale: new THREE.Vector2(0.22, 0.22), depthWrite: false });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x2aa99c, roughness: 0.14, metalness: 0, transparent: true, opacity: 0.86 });
function lakeGeo(R) {
  const g = new THREE.RingGeometry(0, R, 64, 12), p = g.attributes.position, c = new Float32Array(p.count * 4), sh = new THREE.Color(0x7fdccb), md = new THREE.Color(0x26ac9f), dp = new THREE.Color(0x10777a), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)) / R; t.copy(dp).lerp(md, sm(clamp((r - 0.35) / 0.4))).lerp(sh, sm(clamp((r - 0.8) / 0.2))); c.set([t.r, t.g, t.b, 0.93 - 0.6 * sm(clamp((r - 0.82) / 0.18))], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
}
function buildOasis(scene, colliders) {
  const wl = lakeLevel(), cx = center(LAKE.s) + LAKE.u, cz = -LAKE.s;
  const lake = new THREE.Mesh(lakeGeo(LAKE.R * 1.02), lakeMat); lake.rotation.x = -Math.PI / 2; lake.scale.set(1, 1 / 0.8, 1); lake.position.set(cx, wl, cz); lake.receiveShadow = true; scene.add(lake);
  // Spiegelsee (Grafik Normal/Schön): echte Spiegelung statt nur Glanz; der alte See bleibt für Grafik Leicht
  const wn2 = waterNormals(256), mirror = createMirrorLake(LAKE.R * 1.02, wn2); mirror.material.uniforms.tN.value = wn2;
  mirror.rotation.x = -Math.PI / 2; mirror.scale.set(1, 1 / 0.8, 1); mirror.position.set(cx, wl + 0.01, cz); mirror.visible = false; scene.add(mirror);
  MIRROR = { mesh: mirror, lake, x: cx, z: cz, on: false };
  terrainFx.uLake.value.set(cx, cz, LAKE.R, wl);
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
  // Lehmhäuser und Steg am Seeufer, Gemüsegärten, geparkte Geländewagen
  { const hp = [];
    for (const [ss, uu, yaw, k] of [[2862, -192, 0.3, 3], [2905, -200, -0.2, 5], [2960, -197, 0.1, 8], [3005, -186, 0.5, 11], [2790, 92, -0.4, 14], [3080, 96, 0.3, 17]]) {
      const x = center(ss) + uu, z = -ss; pisteInfo(x, ss, PI); if (PI.d < 8) continue;
      const y = Math.min(groundH(x - 3, z - 3), groundH(x + 3, z + 3), groundH(x - 3, z + 3), groundH(x + 3, z - 3));
      house(hp, x, y - 0.4, z, yaw, 7 + (k % 3), 6, k % 2 ? 4.2 : 6.2, MUD[k % 5], false, k, uu < 0 ? -1 : 1); colliders.push({ x, z, r: 4, top: y + 6, kind: 'haus', msg: 'Hauswand!' });
    }
    const jx = center(2985) + LAKE.u + LAKE.R * 0.85, jz = -2985;
    for (let i = 0; i < 9; i++) { const b = boxG(1.6, 0.14, 0.5, i % 2 ? 0x8a6238 : 0x7a5530); b.translate(jx - i * 1.1 * 0 - 0.5, wl + 0.45, jz + i * 0.55); b.rotateY(0); hp.push(b); }
    scene.add(shade(new THREE.Mesh(mergeGeometries(hp.map((g) => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); return g; })), propMat)));
    const JG = [jeepGeo(0xd8cdb0), jeepGeo(0x4d6b3a), jeepGeo(0xb8342a)];
    for (const [ss, uu, yaw, k] of [[2820, 70, 1.0, 0], [2835, 76, 1.3, 1], [3110, 72, -0.6, 2], [2700, -64, 0.4, 1]]) { const x = center(ss) + uu, z = -ss; pisteInfo(x, ss, PI); if (PI.d < 5) continue; const y = groundH(x, z), m = new THREE.Mesh(JG[k], propMat); m.position.set(x, y - 0.15, z); m.rotation.y = yaw; scene.add(shade(m)); colliders.push({ x, z, r: 2.2, top: y + 2, kind: 'haus', msg: 'Geländewagen!' }); }
  }
  // Palmstämme als Rails
  const logs = [];
  for (const R of rails()) {
    if (!R.log) continue;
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

// ---------- Desert Freestyle: Holzboxen, Eisenrohre, Startbogen, Wegweiser, Fähnchen an der Halfpipe
const sand0 = '#f3e3c3';
/** Band entlang der Strecke von t0 bis t1 zwischen v0 und v1: Oberkante top(t, v), Dicke th; Farbe je Abschnitt */
function ribbon(t0, t1, v0, v1, top, th, color, step = 0.5, nv = 1) {
  const pos = [], cl = [], c = new THREE.Color();
  const P = (t, v, dy) => { const q = PARK.at(t, v); return [q.x, top(t, v) + dy, q.z]; };
  for (let t = t0; t < t1 - 1e-6; t += step) {
    const u = Math.min(t1, t + step); c.setHex(color(t));
    const quad = (p, q, r, s2) => { pos.push(...p, ...r, ...q, ...p, ...s2, ...r); for (let k = 0; k < 6; k++) cl.push(c.r, c.g, c.b); };
    // Oberseite in nv Streifen quer zur Bahn, damit sie der Fahrfläche genau folgt
    for (let k = 0; k < nv; k++) { const va = v0 + ((v1 - v0) * k) / nv, vb = v0 + ((v1 - v0) * (k + 1)) / nv; quad(P(t, va, 0), P(u, va, 0), P(u, vb, 0), P(t, vb, 0)); }
    const a0 = P(t, v0, 0), a1 = P(t, v1, 0), b0 = P(u, v0, 0), b1 = P(u, v1, 0), a0d = P(t, v0, -th), a1d = P(t, v1, -th), b0d = P(u, v0, -th), b1d = P(u, v1, -th);
    quad(a0d, a1d, b1d, b0d); quad(a0, a0d, b0d, b0); quad(a1, b1, b1d, a1d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.computeVertexNormals(); return g;
}
/** Holzbrücke über eine Schlucht; das Deck liegt exakt auf dem Fahrboden (groundH), es gibt keine Stufe */
function bridge(parts, decks, B) {
  const t0 = B.t0 - 2, t1 = B.t1 + 2, Lm = (t) => PARK.limit(t);
  // Höhe des Fahrbodens; außerhalb der Begrenzung (Geländer, Träger) die Höhe am Rand der Bahn
  const deck = (t, v) => { const L = Lm(t) - 0.2, q = PARK.at(t, Math.max(-L, Math.min(L, v))); return groundH(q.x, q.z); };
  const W = Math.max(...[B.t0, (B.t0 + B.t1) / 2, B.t1].map(Lm)) + 0.5;
  decks.push(ribbon(t0, t1, -W, W, deck, 0.3, (t) => (Math.floor(t * 2.2) % 2 ? 0xa8743f : 0x93612f), 0.45, 8));
  for (const sd of [-1, 1]) {
    const e = (t) => sd * (Lm(t) + 0.25);
    // Längsträger unter dem Deck
    parts.push(ribbon(B.t0 - 0.5, B.t1 + 0.5, sd * (W - 0.6), sd * (W - 0.1), (t, v) => deck(t, v) - 0.3, 0.7, () => 0x5a3a1e, 1));
    // Geländer: Pfosten und zwei Holme
    for (let t = B.t0; t <= B.t1 + 0.01; t += 2) { const q = PARK.at(t, e(t)); parts.push(boxG(0.14, 1.15, 0.14, 0x6b4524, q.x, deck(t, e(t)), q.z)); }
    for (const hh of [1.05, 0.55]) parts.push(ribbon(B.t0, B.t1, e(B.t0) - 0.05, e(B.t0) + 0.05, (t, v) => deck(t, v) + hh + 0.08, 0.1, () => 0x7a5129, 1));
  }
  // Holzböcke: zwei Stützen bis auf den Schluchtgrund, Querbalken, Diagonale
  for (let t = B.t0 + 3; t <= B.t1 - 2; t += 6) {
    const pts = [-1, 1].map((sd) => { const q = PARK.at(t, sd * (W - 0.4)); return { q, top: deck(t, sd * (W - 0.4)) - 0.9, bot: groundVis(q.x, q.z) - 0.5 }; });
    for (const { q, top, bot } of pts) parts.push(boxG(0.4, top - bot, 0.4, 0x5e3d20, q.x, bot, q.z));
    const yaw = PARK.pose(t).yaw;
    for (const f of [0.15, 0.55, 0.92]) {
      const y = pts[0].bot + (pts[0].top - pts[0].bot) * f, b = boxG(W * 2 - 0.4, 0.26, 0.26, 0x6b4524, 0, -0.13, 0); b.rotateY(yaw); const c = PARK.at(t, 0); b.translate(c.x, y, c.z); parts.push(b);
    }
  }
}
const deckMat = Object.assign(propMat.clone(), { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
function buildPark(g, colliders, sand) {
  void sand;
  const parts = [], up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3();
  /** Teil entlang einer Strecke von A nach B ausrichten (Geometrie liegt entlang z) */
  const along = (geo, a, b, mid) => { m4.lookAt(a, b, up); m4.setPosition(mid); geo.applyMatrix4(m4); return geo; };
  for (const R of rails()) {
    if (R.log) continue;
    A.set(R.x0, R.y0, R.z0); B.set(R.x1, R.y1, R.z1);
    const L = A.distanceTo(B), mid = A.clone().add(B).multiplyScalar(0.5), post = (t, f) => { const x = R.x0 + (R.x1 - R.x0) * t, z = R.z0 + (R.z1 - R.z0) * t, y = R.y0 + (R.y1 - R.y0) * t; f(x, y, z, groundH(x, z)); };
    if (R.kind === 'box') {
      // Box aus Planken: helle Lauffläche, dunkle Seiten bis in den Sand
      parts.push(along(boxG(R.half * 2, 0.1, L, 0xd6a866, 0, -0.1), A, B, mid), along(boxG(R.half * 2 + 0.06, 0.5, L, 0x7a4e2a, 0, -0.6), A, B, mid));
      for (let t = 0; t <= 1; t += 0.25) post(t, (x, y, z, gy) => parts.push(boxG(R.half * 2 + 0.1, Math.max(0.1, y - 0.6 - gy + 0.3), 0.22, 0x5e3a1e, x, gy - 0.3, z)));
    } else {
      // Eisenrohr auf Stützen, rostig-dunkel wie alte Bewässerungsrohre
      const c = new THREE.CylinderGeometry(0.07, 0.07, L, 10); c.rotateX(Math.PI / 2); c.translate(0, -0.06, 0); parts.push(along(col(c, 0x4a3a30), A, B, mid));
      for (let t = 0.05; t < 1; t += 0.3) post(t, (x, y, z, gy) => parts.push(boxG(0.1, Math.max(0.1, y - 0.1 - gy + 0.2), 0.1, 0x3a2e26, x, gy - 0.2, z), boxG(0.7, 0.08, 0.5, 0x3a2e26, x, gy - 0.02, z)));
    }
  }
  // Fahne: runder Mast mit Kappe und Fuß, Wimpel leicht im Wind gewellt, am Mast ein heller Streifen (beidseitig sichtbar)
  const flag = (x, z, c, hgt = 2.2, yaw = 0) => {
    const y = groundH(x, z), pole = new THREE.CylinderGeometry(0.035, 0.05, hgt, 6); pole.translate(0, hgt / 2, 0);
    const cap = new THREE.SphereGeometry(0.07, 6, 4); cap.translate(0, hgt + 0.04, 0);
    const foot = new THREE.CylinderGeometry(0.16, 0.2, 0.12, 6); foot.translate(0, 0.04, 0);
    const pen = new THREE.PlaneGeometry(1, 0.62, 6, 1), pa = pen.attributes.position, cl = new Float32Array(pa.count * 3), A = new THREE.Color(c), B = new THREE.Color(0xf4efe4);
    for (let i = 0; i < pa.count; i++) {
      const u = pa.getX(i) + 0.5; pa.setX(i, u); pa.setY(i, pa.getY(i) * (1 - u * 0.55)); pa.setZ(i, Math.sin(u * 5.2) * 0.07 * u);
      const k = u < 0.14 ? B : A; cl[i * 3] = k.r; cl[i * 3 + 1] = k.g; cl[i * 3 + 2] = k.b;
    }
    pen.setAttribute('color', new THREE.BufferAttribute(cl, 3)); pen.translate(0.03, hgt - 0.42, 0);
    const back = pen.clone(); back.index.array.reverse(); back.index.needsUpdate = true; back.computeVertexNormals();
    for (const q of [pen, back]) { q.deleteAttribute('uv'); }
    const all = [col(pole, 0x3b2a1c), col(cap, 0xd9b27a), col(foot, 0x3b2a1c), pen, back].map((q) => { q = q.index ? q.toNonIndexed() : q; if (q.attributes.uv) q.deleteAttribute('uv'); return q; });
    const gq = mergeGeometries(all); gq.rotateY(yaw); gq.translate(x, y, z); parts.push(gq);
  };
  const pt = (t, v) => PARK.at(t, v);
  // Kicker: Fahnen knapp außerhalb der Begrenzung an der Absprungkante
  for (const T of PARK.tables) for (const sd of [-1, 1]) { const L = PARK.limit(T.s), v = T.vc + sd * (T.W / 2 + 0.8), r = pt(T.s, Math.abs(v) > L - 0.5 ? Math.sign(v) * (L + 0.8) : v); flag(r.x, r.z, 0xff7a1a); }
  // Halfpipe: Fahnen an beiden Kanten
  for (let t = PARK.pipe.t0 + 18; t <= PARK.pipe.t1 - 10; t += 16) for (const sd of [-1, 1]) { const q = pt(t, sd * (PARK.pipe.W / 2 + 2.2)); flag(q.x, q.z, sd > 0 ? 0xd9701a : 0x1f8a7a); }
  // Brücken: Plankendeck genau auf dem Fahrboden, Längsträger, Geländer, Holzböcke bis in die Schlucht
  const decks = [];
  for (const Bq of PARK.bridges) bridge(parts, decks, Bq);
  // Teil an Streckenstelle (t, v) auf den Boden setzen, quer zur Fahrtrichtung um yaw0 gedreht
  const place = (geo, t, v, yaw0 = 0, dy = 0) => { const q = pt(t, v); geo.rotateY(PARK.pose(t).yaw + yaw0); geo.translate(q.x, groundH(q.x, q.z) + dy, q.z); parts.push(geo); return geo; };
  const Lm = (t) => PARK.limit(t);
  // Fackel: Pfahl, Schale, Flamme (hell, ohne Licht)
  const torch = (t, v) => { place(boxG(0.16, 2.1, 0.16, 0x3a2716), t, v); place(boxG(0.45, 0.22, 0.45, 0x2a1d12, 0, 2.05), t, v); place(boxG(0.26, 0.5, 0.26, 0xffb43a, 0, 2.25), t, v); place(boxG(0.14, 0.32, 0.14, 0xfff0b0, 0, 2.5), t, v); };
  // Canyon: Startplattform aus Planken, Kisten am Rand, Felsbrocken am Fuß der Wände
  decks.push(ribbon(-6, PARK.plat.end, -Lm(0) - 0.5, Lm(0) + 0.5, (t, v) => { const L = Lm(t) - 0.2, q = pt(t, Math.max(-L, Math.min(L, v))); return groundH(q.x, q.z); }, 0.7, (t) => (Math.floor(t * 2.2) % 2 ? 0xb07a43 : 0x9a6634), 0.45, 8));
  for (const [t, sd] of [[1, -1], [3, 1], [7, -1]]) { place(boxG(1.1, 1.1, 1.1, 0x8a5a2e), t, sd * (Lm(t) + 1.1), 0.3); place(boxG(0.8, 0.8, 0.8, 0x9e6a38, 0, 1.1), t, sd * (Lm(t) + 1.1), 0.9); }
  for (let t = 16, i = 0; t < 182; t += 5.5 + hash1(i * 7 + 1) * 6, i++) {
    const sd = hash1(i * 13 + 5) > 0.5 ? 1 : -1, r = 0.5 + hash1(i * 3 + 2) * 1.1, g0 = new THREE.DodecahedronGeometry(r, 0); g0.scale(1.2, 0.75, 1); g0.rotateY(hash1(i) * 6);
    place(col(g0, hash1(i * 5) > 0.5 ? 0xa4522c : 0x8e4426), t, sd * (Lm(t) + 1.2 + r * 0.8), 0, r * 0.35);
  }
  // Grat: niedrige Pfosten an der Kante zum Abgrund, damit die Begrenzung von weitem sichtbar ist
  for (let t = 186; t < 404; t += 6) { for (const sd of [-1, 1]) { const v = sd * (Lm(t) + 0.5); place(boxG(0.16, 0.9, 0.16, 0x5a3e24), t, v); place(boxG(0.2, 0.16, 0.2, 0xd9701a, 0, 0.9), t, v); } }
  // Gabelung: Schild auf der Felsnase, links Rail, rechts Kicker
  { const t = 315, q = pt(t, 0), y = groundH(q.x, q.z), yaw = PARK.pose(t).yaw;
    place(boxG(0.22, 4.2, 0.22, 0x4a3420, -2.2, 0), t, 0); place(boxG(0.22, 4.2, 0.22, 0x4a3420, 2.2, 0), t, 0);
    for (const [txt, sd, c] of [['‹ RAIL', -1, '#1f8a7a'], ['KICKER ›', 1, '#d9701a']]) {
      const b = textBoard(2.6, 0.9, [[txt, '#ffffff', 86]], c), r = pt(t, sd * 1.3); b.position.set(r.x, y + 3.5, r.z); b.rotation.y = yaw; g.add(b);
    }
  }
  // Lücke zwischen den Plateaus: Fackeln an beiden Kanten; Fackeln an den Brückenköpfen
  for (const t of [PARK.hole.t0 - 1, PARK.hole.t1 + 1]) for (const sd of [-1, 1]) torch(t, sd * (Lm(t) + 0.7));
  for (const Bq of PARK.bridges) for (const sd of [-1, 1]) torch(Bq.t0 - 2.5, sd * (Lm(Bq.t0 - 2.5) + 0.8));
  // Arena: Zuschauertribünen oben auf den Seitenwänden, Fahnen entlang der Kante
  for (const t of [706, 742, 778]) for (const sd of [-1, 1]) {
    const v = sd * (Lm(t) + 13);
    for (let k = 0; k < 3; k++) place(boxG(2.2, 0.7 + k * 0.7, 16, k % 2 ? 0x8a5a2e : 0x9e6a38, sd * (k * 2.2 - 2.2), 0, 0), t, v, 0, -0.2);
    for (let k = -7; k <= 7; k += 2) place(boxG(0.12, 2.6, 0.12, 0x3a2716, sd * 3.4, 1.9, k), t, v);
    place(boxG(2.6, 0.18, 16.2, sd > 0 ? 0xd9701a : 0x1f8a7a, sd * 2.4, 4.5, 0), t, v);
  }
  for (let t = 672; t < 905; t += 12) for (const sd of [-1, 1]) { const q = pt(t, sd * (Lm(t) + 6.5)); flag(q.x, q.z, sd > 0 ? 0xd9701a : 0x1f8a7a, 3.2); }
  // Zielbereich: Schachbrett-Linie auf dem Sand
  { const t = PARK_T.finish, W = Lm(t); for (let v = -W, i = 0; v < W; v += 0.8, i++) for (const r of [0, 1]) place(boxG(0.8, 0.03, 0.8, (i + r) % 2 ? 0x15161a : 0xf4f1ea, v + 0.4, 0, r * 0.8 - 0.4), t, 0, 0, 0.01); }
  g.add(shade(new THREE.Mesh(mergeGeometries(parts.map((q) => { q = q.index ? q.toNonIndexed() : q; if (q.attributes.uv) q.deleteAttribute('uv'); return q; })), propMat)));
  // Holzdecks liegen genau auf der Fahrfläche; wo darunter Sand in gleicher Höhe liegt, gewinnt das Deck (polygonOffset statt Anheben)
  g.add(shade(new THREE.Mesh(mergeGeometries(decks), deckMat)));
  // Starttor am Ende der Plattform: zwei Holzpfosten außerhalb der Bahn, schmales Banner hoch oben (verdeckt nichts)
  { const t = PARK.plat.t1 + 1, P = PARK.pose(t), L = PARK.limit(t) + 0.7, G = new THREE.Group(), gp = [];
    for (const sd of [-1, 1]) gp.push(boxG(0.34, 5.6, 0.34, 0x5a3a1e, sd * L, -0.4, 0), boxG(0.5, 0.18, 0.5, 0xd9701a, sd * L, 5.2, 0), boxG(0.6, 0.5, 0.6, 0x4a2e18, sd * L, -0.4, 0));
    gp.push(boxG(L * 2 + 0.4, 0.22, 0.26, 0x4a2e18, 0, 5.15, 0));
    G.add(shade(new THREE.Mesh(mergeGeometries(gp), propMat)));
    const ban = textBoard(5.6, 0.8, [['RED DUNES', '#ffffff', 62]], '#b8461c'); ban.position.set(0, 4.65, 0); G.add(ban);
    G.position.set(P.x, groundH(P.x, P.z), P.z); G.rotation.y = P.yaw; g.add(G);
  }
  finishGate(g, PARK_T.finish);
}
/** Zieltor von Up!Studios: zwei Türme mit Streifen, Querträger mit Schrift, Banner darunter */
function finishGate(g, t) {
  const P = PARK.pose(t), L = PARK.limit(t) + 1, G = new THREE.Group(), parts = [];
  for (const sd of [-1, 1]) {
    parts.push(boxG(1.8, 9, 1.8, 0x1b2230, sd * L, 0, 0), boxG(2.3, 0.5, 2.3, 0x2a3242, sd * L, 0, 0), boxG(2.1, 0.35, 2.1, 0xd9701a, sd * L, 9, 0));
    for (const y of [2.2, 3.0, 3.8]) parts.push(boxG(1.86, 0.22, 1.86, 0xd9701a, sd * L, y, 0));
  }
  parts.push(boxG(L * 2 + 1.8, 1.7, 1.3, 0x1b2230, 0, 7.4, 0), boxG(L * 2 + 1.8, 0.18, 1.4, 0xd9701a, 0, 7.25, 0));
  G.add(shade(new THREE.Mesh(mergeGeometries(parts.map((q) => { q = q.index ? q.toNonIndexed() : q; if (q.attributes.uv) q.deleteAttribute('uv'); return q; })), propMat)));
  const top = textBoard(9, 1.4, [['ZIEL', '#ffffff', 64]], '#1b2230'); top.position.set(0, 8.25, 0.68); G.add(top);
  const ban = textBoard(8, 1.1, [['Up!Studios', '#1b2230', 54]], '#f4efe4'); ban.position.set(0, 6.2, 0.1); G.add(ban);
  for (const sd of [-1, 1]) { const b = textBoard(1.7, 0.8, [['Up!', '#ffffff', 120]], '#d9701a'); b.position.set(sd * L, 5.4, 0.93); G.add(b); }
  G.position.set(P.x, groundH(P.x, P.z) - 0.2, P.z); G.rotation.y = P.yaw; g.add(G);
}

export function createScenery(scene) {
  const colliders = [], updaters = [];
  buildRanges(scene);
  // Abschnitte nur zeichnen, wenn sie in Reichweite liegen (Blick geht talwärts: weit voraus, kurz zurück)
  const cull = [];
  const zone = (fn, s0, s1) => { const g = new THREE.Group(); scene.add(g); fn(g, colliders); cull.push([g, s0, s1]); };
  { const g = new THREE.Group(); scene.add(g); buildPark(g, colliders, sand0); cull.push([g, 4700, 5700]); }   // nur sichtbar, wenn man im Park ist
  zone(buildArches, 1100, 1950); zone(buildVillage, 2050, 2700); zone(buildOasis, 2600, 3300);
  updaters.push((time, cam) => { if (!cam) return; const sc = -cam.z; for (const [g, s0, s1] of cull) g.visible = sc > s0 - 1300 && sc < s1 + 500; });
  updaters.push(buildLife(scene, colliders));
  updaters.push((time) => { wn.offset.set(time * 0.004 + Math.sin(time * 0.21) * 0.01, time * 0.003); });
  const sand = '#f3e3c3';
  for (const [s, w, c] of [[3, 'START', '#b8342a'], [END - 40, 'ZIEL', '#1f5fd6']]) { const [x, y, z] = at(s, 0), g = arch(w, c, 0x6a4a2c); g.position.set(x, y - 0.3, z); scene.add(g); for (const sd of [-1, 1]) colliders.push({ x: x + sd * 9, z, r: 0.5, top: y + 6.5, kind: 'schild' }); }
  { const [x, y, z] = at(1125, 0), g = arch('ROTER CANYON', '#9a3b22', 0x6a4a2c); g.position.set(x, y - 0.3, z); g.scale.set(1.5, 1, 1); scene.add(g); }
  { const [x, y, z] = at(3245, 0), g = arch('FREESTYLE', '#d9701a', 0x6a4a2c); g.position.set(x, y - 0.3, z); g.scale.set(1.6, 1, 1); scene.add(g); }
  const sp = (s, list) => { const [x, y, z] = at(s, 0), g = signpost(list, sand); g.position.set(x, y, z); scene.add(g); colliders.push({ x, z, r: 0.3, top: y + 3.5, kind: 'schild' }); };
  sp(92, [['Dünenkamm', '#d8262e', -1], ['Dünenwelle', '#1f5fd6', 1]]);
  // Dune Line: Wegweiser an den Abzweigungen auf dem Dünenkamm und auf dem Sichelkamm
  const spAt = (id, s, du, list) => { const p = pathById(id), x = pathX(p, s) + du, z = -s, y = groundH(x, z), g = signpost(list, sand); g.position.set(x, y, z); scene.add(g); colliders.push({ x, z, r: 0.3, top: y + 3.5, kind: 'schild' }); };
  spAt('kamm', 168, -10, [['Sichelkamm', '#15161a', -1], ['Dünenkamm', '#d8262e', 1]]);
  spAt('sichel', 388, 6, [['Sichelkamm', '#15161a', -1], ['Flankenschwung', '#d8262e', 1]]);
  sp(1170, [['Schlucht', '#15161a', -1], ['Plateaus', '#d8262e', 1]]);
  sp(2068, [['Seitengasse', '#d8262e', -1], ['Hauptgasse', '#1f5fd6', 0], ['Dächer-Line', '#ff7a1a', 1]]);
  sp(3236, [['Freestyle-Line', '#ff7a1a', -1], ['Wüstental', '#1f5fd6', 0], ['Dünenroller', '#d8262e', 1]]);
  { const g = textBoard(10, 1.6, [['OASE', '#ffffff', 80]], '#1f8a7a'); const [x, y, z] = at(2650, 26); g.position.set(x, y + 2.6, z); g.rotation.y = -0.3; scene.add(g); const pole = new THREE.Mesh(mergeGeometries([boxG(0.25, 2.6, 0.25, 0x6a4a2c, x - 4, y, z), boxG(0.25, 2.6, 0.25, 0x6a4a2c, x + 4, y, z)]), propMat); scene.add(pole); }
  // Fähnchen an den großen Kickern
  const flags = [];
  for (const id of ['freestyle', 'tal', 'plateau']) for (const T of pathById(id).tables) { const x = pathX(pathById(id), T.s); for (const sd of [-1, 1]) { const fx = x + sd * (T.W / 2 + 2.2), y = groundH(fx, -T.s); flags.push(boxG(0.08, 2.2, 0.08, 0x4a3420, fx, y, -T.s), boxG(0.9, 0.6, 0.04, 0xd9701a, fx + 0.45, y + 1.5, -T.s)); } }
  scene.add(new THREE.Mesh(mergeGeometries(flags), propMat));
  // Spiegelsee nur in der Nähe zeichnen (die Spiegelung rendert die Szene ein zweites Mal)
  updaters.push((time, cam, sun) => {
    const M = MIRROR; if (!M || !cam) return; const near = M.on && Math.hypot(cam.x - M.x, cam.z - M.z) < 520 && M.mesh.parent.visible;
    M.mesh.visible = near; M.lake.visible = !near;
    if (near) { const u = M.mesh.material.uniforms; u.uT.value = time; if (sun) { u.uSun.value.copy(sun.dir); u.uSunC.value.copy(sun.color); u.uLight.value = sun.k; } }
  });
  return { colliders, update(dt, time, cam, sun) { for (const u of updaters) u(time, cam, sun); }, set mirror(v) { if (MIRROR) MIRROR.on = v; } };
}
