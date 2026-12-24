// Tech-Demo: Dattelpalmen (Wind in den Wedeln), Wüstenpflanzen, Kasbah aus Lehm mit Putzstruktur, Fußspuren.
import * as THREE from 'three';
import { mergeGeometries } from '../../../lib/BufferGeometryUtils.js';
import { H, LAKE, KASBAH, lakeQ, WATER_Y, normalAt, showH } from './land.js';
import { hash1, fbm2 } from '../../src/noise.js';
import { plaster } from './tex.js';

export const WIND = { t: { value: 0 } };
const col = (g, c) => { const a = new THREE.Color(c), n = g.attributes.position.count, arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) arr.set([a.r, a.g, a.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g; };
const box = (w, h, d, c, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return col(g, c); };
const clean = (list) => list.map((g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aSway'].includes(k)) g.deleteAttribute(k); if (!g.attributes.aSway) g.setAttribute('aSway', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; });

/** Wind: Stamm biegt sich mit der Höhe, Wedel flattern; dieselbe Verformung im Schatten (customDepthMaterial) */
function sway(mat, amp = 1) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = WIND.t;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSway;\nuniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 ph = vec2(0.0);
        #ifdef USE_INSTANCING
          ph = instanceMatrix[3].xz;
        #endif
        float k = transformed.y * transformed.y * 0.0016 * ${amp.toFixed(2)};
        float g = sin(uT * 1.1 + ph.x * 0.13) * 0.6 + sin(uT * 2.3 + ph.y * 0.17) * 0.4;
        transformed.x += k * (0.9 + g) * 1.2; transformed.z += k * g * 0.5;
        transformed += vec3(sin(uT * 6.0 + transformed.x * 3.0 + ph.y), sin(uT * 7.3 + transformed.z * 2.0), cos(uT * 5.1 + transformed.y * 2.5 + ph.x)) * aSway * 0.07 * ${amp.toFixed(2)};`);
  };
  return mat;
}
function swayMesh(geo, mat, n, amp) {
  const m = new THREE.InstancedMesh(geo, sway(mat, amp), n); m.castShadow = true; m.receiveShadow = true;
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.customDepthMaterial = sway(dm, amp); return m;
}

// ---------- Dattelpalme
function frond(len, droop, w, nseg, leaflets, cGreen, cDark, dry) {
  // Wedel: gebogene Mittelrippe, beidseitig Fiederblätter in V-Stellung, zur Spitze schmaler
  const pos = [], cl = [], sw = [], a = new THREE.Color(cGreen), b = new THREE.Color(cDark), c = new THREE.Color();
  const P = (t) => [t * len, Math.sin(t * Math.PI * 0.5) * len * 0.22 - droop * t * t * len, 0];
  for (let i = 0; i < nseg; i++) {
    const t0 = i / nseg, t1 = (i + 1) / nseg, p0 = P(t0), p1 = P(t1), wi = w * Math.sin(Math.PI * (0.12 + 0.88 * t0)) * (dry ? 0.6 : 1), wj = w * Math.sin(Math.PI * (0.12 + 0.88 * t1)) * (dry ? 0.6 : 1);
    for (const sd of [-1, 1]) {
      if (leaflets) {
        for (let k = 0; k < 2; k++) { const u = t0 + (t1 - t0) * (k / 2), q = P(u), tip = [q[0] + len * 0.05, q[1] - wi * 0.35 - (dry ? wi : 0), sd * wi * 1.15], q2 = P(u + (t1 - t0) * 0.5);
          c.copy(a).lerp(b, (k + i) % 2 ? 0.35 : 0); for (const v of [q, tip, q2]) { pos.push(...(sd < 0 ? v : v)); cl.push(c.r, c.g, c.b); sw.push(t0); } }
      } else {
        const e0 = [p0[0], p0[1] - wi * 0.3, sd * wi], e1 = [p1[0], p1[1] - wj * 0.3, sd * wj];
        c.copy(a).lerp(b, sd > 0 ? 0.25 : 0); for (const v of sd > 0 ? [p0, e0, p1, p1, e0, e1] : [p0, p1, e0, p1, e1, e0]) { pos.push(...v); cl.push(c.r, c.g, c.b); sw.push(t0); }
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sw, 1)); g.computeVertexNormals(); return g;
}
export function palmGeo(Hh, detail) {
  const parts = [], segs = detail ? 12 : 6, bend = 1.4;
  let top = [0, 0, 0];
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs, x0 = bend * t0 * t0, x1 = bend * t1 * t1, y0 = Hh * t0, y1 = Hh * t1, L = Math.hypot(x1 - x0, y1 - y0);
    const r0 = 0.34 - 0.12 * t0, r1 = 0.34 - 0.12 * t1, g = new THREE.CylinderGeometry(r1 * 0.92, r0 * 1.04, L, detail ? 9 : 6, 1);
    g.rotateZ(-Math.atan2(x1 - x0, y1 - y0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); parts.push(col(g, i % 2 ? 0x7d5b3a : 0x6b4c30));
    if (detail && i % 2 === 0) { const ring = new THREE.TorusGeometry(r0 * 1.02, 0.05, 3, 8); ring.rotateX(Math.PI / 2); ring.rotateZ(-Math.atan2(x1 - x0, y1 - y0)); ring.translate(x0, y0, 0); parts.push(col(ring, 0x5c4229)); }
    top = [x1, y1, 0];
  }
  const nf = detail ? 16 : 9;
  for (let k = 0; k < nf; k++) {
    const up = k < nf * 0.3, dry = k >= nf - (detail ? 4 : 2), len = (up ? 3.4 : 4.6) + hash1(k * 7) * 1.0, droop = dry ? 1.6 : up ? 0.15 : 0.7 + hash1(k) * 0.4;
    const f = frond(len, droop, 0.55, detail ? 8 : 5, detail, dry ? 0x9a7b46 : 0x3f7a2c, dry ? 0x7a5a30 : 0x2c5a22, dry);
    f.rotateZ(up ? 0.55 : dry ? -0.7 : 0.05); f.rotateY((k / nf) * Math.PI * 2 + hash1(k * 3) * 0.4); f.translate(top[0], top[1] - 0.1, top[2]); parts.push(f);
  }
  if (detail) for (let i = 0; i < 4; i++) { const d = new THREE.IcosahedronGeometry(0.32, 1); d.scale(1, 1.5, 1); d.translate(top[0] + Math.cos(i * 1.6) * 0.45, top[1] - 0.7, Math.sin(i * 1.6) * 0.45); parts.push(col(d, 0xc07a2a)); }
  const crown = new THREE.SphereGeometry(0.42, 8, 6); crown.translate(top[0], top[1] - 0.1, 0); parts.push(col(crown, 0x5a4a2a));
  return mergeGeometries(clean(parts));
}
export function buildPalms(scene) {
  // Haine am Seeufer (natürliche Gruppen), einzelne Palmen an der Kasbah, wenige im Vordergrund
  const spots = [];
  for (let i = 0; i < 900 && spots.length < 190; i++) {
    const a = hash1(i * 3) * Math.PI * 2, q = 1.02 + hash1(i * 5) ** 1.6 * 1.1, x = LAKE.x + Math.cos(a) * LAKE.rx * q, z = LAKE.z + Math.sin(a) * LAKE.rz * q;
    if (fbm2(x / 45, z / 45) < 0.4 || lakeQ(x, z) < 1.05 || H(x, z) < WATER_Y + 0.3) continue;
    if (z < LAKE.z - LAKE.rz * 0.6 && Math.abs(x - KASBAH.x) < 60) continue;   // Blick über den See auf die Kasbah frei lassen
    if (spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 4.2)) continue; spots.push([x, z]);
  }
  for (let i = 0; i < 14; i++) { const x = KASBAH.x - 60 + hash1(i * 41) * 120, z = KASBAH.z - 40 - hash1(i * 43) * 30; spots.push([x, z]); }   // Palmen hinter der Kasbah
  for (const [x, z] of [[-16, -34], [-21, -38], [17, -40], [23, -47]]) spots.push([x, z]);
  const geoHi = [palmGeo(9, true), palmGeo(11.5, true)], geoLo = [palmGeo(9, false), palmGeo(11.5, false)];
  const mk = (geos) => geos.map((g, v) => { const list = spots.filter((_, i) => i % 2 === v), m = swayMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 0.6 }), list.length, 1); const o = new THREE.Object3D();
    list.forEach(([x, z], i) => { o.position.set(x, H(x, z) - 0.2, z); o.rotation.y = hash1(i * 17 + v) * 6.28; const s = 0.8 + hash1(i * 19 + v) * 0.45; o.scale.set(s, s, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); scene.add(m); return m; });
  return { hi: mk(geoHi), lo: mk(geoLo), count: spots.length };
}

// ---------- Wüstenpflanzen: Grasbüschel, Tamarisken-Sträucher, Agaven
function tuft(n, Hh) { const pos = [], c = [], sw = []; const g0 = new THREE.Color(0x9aa04a), g1 = new THREE.Color(0xc6b66a), cc = new THREE.Color();
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + hash1(i) * 0.5, l = Hh * (0.6 + hash1(i * 3) * 0.6), bx = Math.cos(a) * 0.05, bz = Math.sin(a) * 0.05, tx = Math.cos(a) * l * 0.45, tz = Math.sin(a) * l * 0.45, w = 0.03;
    cc.copy(g0).lerp(g1, hash1(i * 5)); for (const v of [[bx - w * Math.sin(a), 0, bz + w * Math.cos(a)], [tx, l, tz], [bx + w * Math.sin(a), 0, bz - w * Math.cos(a)]]) { pos.push(...v); c.push(cc.r, cc.g, cc.b); sw.push(v[1] > 0 ? 1 : 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sw, 1)); g.computeVertexNormals(); return g; }
function shrub() { const parts = []; for (let i = 0; i < 9; i++) { const g = new THREE.IcosahedronGeometry(0.35 + hash1(i) * 0.25, 0); g.translate((hash1(i * 3) - 0.5) * 1.1, 0.35 + hash1(i * 5) * 0.6, (hash1(i * 7) - 0.5) * 1.1); parts.push(col(g, i % 3 ? 0x6f7a3a : 0x8a8a4a)); } const st = new THREE.CylinderGeometry(0.04, 0.07, 0.5, 5); st.translate(0, 0.25, 0); parts.push(col(st, 0x5a4630)); return mergeGeometries(clean(parts)); }
function agave() { const parts = []; for (let i = 0; i < 14; i++) { const l = 0.7 + hash1(i) * 0.5, g = new THREE.ConeGeometry(0.09, l, 4); g.translate(0, l / 2, 0); g.rotateZ(0.35 + (i % 3) * 0.3); g.rotateY((i / 14) * Math.PI * 2); parts.push(col(g, i % 2 ? 0x6b8f6a : 0x7fa07a)); } return mergeGeometries(clean(parts)); }
export function buildPlants(scene, avoid) {
  const kinds = [[tuft(14, 0.55), 260, 1.4], [shrub(), 60, 0.25], [agave(), 30, 0.2]], out = [];
  kinds.forEach(([geo, n, amp], ki) => {
    const pts = [];
    for (let i = 0; pts.length < n && i < n * 30; i++) {
      const near = i % 3 === 0, x = near ? -30 + hash1(i * 13 + ki) * 60 : LAKE.x + (hash1(i * 13 + ki) - 0.5) * 260, z = near ? 12 - hash1(i * 17 + ki) * 50 : LAKE.z + (hash1(i * 17 + ki) - 0.5) * 300;
      const lq = lakeQ(x, z); if (lq < 1.04 || avoid(x, z)) continue; if (!near && lq > 1.9 && hash1(i * 23) > 0.15) continue; if (fbm2(x / 20, z / 20) < 0.35) continue; pts.push([x, z]);
    }
    const m = swayMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 0.5 }), pts.length, amp), o = new THREE.Object3D();
    pts.forEach(([x, z], i) => { o.position.set(x, H(x, z) - 0.05, z); o.rotation.y = hash1(i * 5) * 6.28; const s = 0.7 + hash1(i * 7) * 0.7; o.scale.set(s, s, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = ki > 0; scene.add(m); out.push(m);
  });
  return out;
}

// ---------- Kasbah: Lehmbauten mit Putz, Zinnen, Balken, Bogentüren, Dachterrassen, Wohnturm und Mauer mit Tor
const MUD = [0xc9864f, 0xbd7a46, 0xd3955e, 0xb06c3c];
const DOOR = [0x1f5f86, 0x2f6e46, 0x6b331e];
function house(P, x, y, z, yaw, L, D, Hh, k) {
  const c = MUD[k % 4], tc = new THREE.Color(c).multiplyScalar(0.84).getHex(), lc = new THREE.Color(c).lerp(new THREE.Color(0xf0d2a6), 0.3).getHex();
  const cs = Math.cos(yaw), sn = Math.sin(yaw), add = (g, lx, ly, lz) => { g.rotateY(yaw); g.translate(x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs); P.push(g); };
  add(box(D + 0.5, Hh * 0.5, L + 0.5, c), 0, 0, 0); add(box(D, Hh * 0.5 + 0.02, L, c), 0, Hh * 0.5 - 0.02, 0);
  for (const [w, d, lx, lz] of [[D + 0.3, 0.32, 0, L / 2], [D + 0.3, 0.32, 0, -L / 2], [0.32, L, D / 2, 0], [0.32, L, -D / 2, 0]]) add(box(w, 0.7, d, tc), lx, Hh, lz);
  for (let t = -L / 2 + 0.4; t < L / 2; t += 1.0) for (const sd of [-1, 1]) { add(box(0.36, 0.55, 0.42, tc), sd * D / 2, Hh + 0.7, t); add(box(0.2, 0.25, 0.22, tc), sd * D / 2, Hh + 1.25, t); }
  for (let t = -D / 2 + 0.4; t < D / 2; t += 1.0) for (const sd of [-1, 1]) add(box(0.42, 0.55, 0.36, tc), t, Hh + 0.7, sd * L / 2);
  const f = D / 2 + 0.02;
  for (let t = -L / 2 + 0.5; t < L / 2 - 0.2; t += 0.8) add(box(0.55, 0.16, 0.16, 0x4a2e1a), f + 0.18, Hh - 0.6, t);
  add(box(0.08, 0.35, L * 0.92, lc), f, Hh - 1.2, 0);
  // Ornamentband: Rautenmuster aus kleinen Vorsprüngen
  for (let t = -L / 2 + 0.6; t < L / 2 - 0.4; t += 0.6) { const g = box(0.12, 0.3, 0.3, tc); g.rotateX(Math.PI / 4); add(g, f + 0.02, Hh - 2.0, t); }
  add(box(0.12, 2.9, 1.9, lc), f, 0, 0); add(box(0.15, 2.15, 1.25, DOOR[k % 3]), f + 0.02, 0.05, 0);
  const ar = new THREE.CylinderGeometry(0.62, 0.62, 0.15, 14, 1, false, 0, Math.PI); ar.rotateX(Math.PI / 2); ar.rotateY(Math.PI / 2); add(col(ar, DOOR[k % 3]), f + 0.03, 2.2, 0);
  for (let i = 0; i < 6; i++) add(box(0.05, 0.07, 0.07, 0x2a2420), f + 0.12, 0.4 + i * 0.3, 0.35);   // Türnägel
  for (const lz of [-L * 0.32, L * 0.32]) for (const ly of [1.3, Hh - 2.9]) { if (ly < 1.2) continue; add(box(0.12, 1.15, 0.95, lc), f, ly, lz); add(box(0.15, 0.85, 0.65, 0x1d140c), f + 0.02, ly + 0.15, lz); for (const o of [-0.18, 0, 0.18]) add(box(0.17, 0.85, 0.05, 0x5c3c22), f + 0.04, ly + 0.15, lz + o); for (const o of [0.35, 0.65]) add(box(0.17, 0.05, 0.65, 0x5c3c22), f + 0.04, ly + 0.15 + o, lz); }
  // Dachterrasse: Sonnensegel, Teppich, Kübel, Wasserkrüge
  add(box(0.06, 1.3, 1.6, [0xb8342a, 0x1f5fa8, 0xd98a1a][k % 3]), f + 0.1, Hh - 0.7, L * 0.15);
  for (const [px, pz] of [[-D * 0.3, -L * 0.3], [D * 0.25, -L * 0.3]]) add(box(0.09, 2.3, 0.09, 0x4a2e1a), px, Hh, pz);
  { const s = box(D * 0.7, 0.04, 2.8, 0xefe2c6); s.rotateX(0.1); add(s, 0, Hh + 2.3, -L * 0.3); }
  for (let i = 0; i < 3; i++) { const j = new THREE.SphereGeometry(0.28, 8, 6); j.scale(1, 1.3, 1); add(col(j, 0xa0522d), -D * 0.25 + i * 0.6, Hh + 0.3, L * 0.3); }
  add(box(0.6, 0.6, 0.6, 0x8a4e2a), D * 0.25, Hh, L * 0.3); add(box(0.75, 0.6, 0.75, 0x4f7f2e), D * 0.25, Hh + 0.6, L * 0.3);
}
function tower(P, x, y, z, Hh, k) {
  const c = MUD[k % 4], tc = new THREE.Color(c).multiplyScalar(0.84).getHex(), lc = new THREE.Color(c).lerp(new THREE.Color(0xf0d2a6), 0.3).getHex();
  for (let i = 0; i < 6; i++) { const w = 7.4 - i * 0.32; P.push(box(w, Hh / 6 + 0.02, w, c, x, y + i * Hh / 6, z)); }
  const wt = 7.4 - 5 * 0.32;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let i = 0; i < 5; i++) { const g = box(dz ? 0.35 : 0.14, 0.35, dz ? 0.14 : 0.35, tc); g.rotateX(dz ? 0 : Math.PI / 4); g.rotateZ(dz ? Math.PI / 4 : 0); g.translate(x + dx * (wt / 2 + 0.05) + (dz ? (i - 2) * 0.8 : 0), y + Hh - 2.2, z + dz * (wt / 2 + 0.05) + (dx ? (i - 2) * 0.8 : 0)); P.push(g); }
    for (let i = 0; i < 3; i++) P.push(box(dz ? 0.7 : 0.14, 1.0, dz ? 0.14 : 0.7, 0x1d140c, x + dx * (7.4 / 2 - i * 0.3 + 0.03), y + 3 + i * 4, z + dz * (7.4 / 2 - i * 0.3 + 0.03)));
  }
  P.push(box(wt + 0.4, 0.5, wt + 0.4, lc, x, y + Hh, z));
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) { P.push(box(0.8, 1.4, 0.8, tc, x + (i - 1.5) * 1.6, y + Hh + 0.5, z + sd * wt / 2), box(0.8, 1.4, 0.8, tc, x + sd * wt / 2, y + Hh + 0.5, z + (i - 1.5) * 1.6)); }
}
export function buildKasbah(scene) {
  const P = [], K = KASBAH, y = H(K.x, K.z) - 0.4;
  const lots = [[-30, 6, 0.1, 12, 8, 6.5], [-14, 14, -0.05, 10, 7, 5.2], [2, 4, 0.05, 14, 9, 7.8], [20, 12, -0.1, 11, 8, 6], [36, 2, 0.12, 12, 8, 7.2], [-22, -12, 0.08, 9, 7, 8.6], [14, -14, -0.06, 12, 8, 9.4], [32, -16, 0.1, 9, 7, 6.4]];
  lots.forEach(([dx, dz, yaw, L, D, Hh], k) => house(P, K.x + dx, y, K.z + dz, yaw + Math.PI / 2, L, D, Hh, k));
  tower(P, K.x - 44, y, K.z - 4, 17, 1); tower(P, K.x + 52, y, K.z - 6, 14, 2); tower(P, K.x + 4, y, K.z - 30, 20, 3);
  // Umfassungsmauer mit Tor zum See hin
  for (let i = -12; i <= 12; i++) { if (Math.abs(i) < 2) continue; P.push(box(4.2, 4.2, 0.9, MUD[(i + 20) % 4], K.x + i * 4.1, y, K.z + 26)); P.push(box(0.6, 0.8, 0.9, MUD[(i + 21) % 4], K.x + i * 4.1 - 1.2, y + 4.2, K.z + 26), box(0.6, 0.8, 0.9, MUD[(i + 21) % 4], K.x + i * 4.1 + 1.2, y + 4.2, K.z + 26)); }
  P.push(box(2.2, 6.6, 1.6, MUD[2], K.x - 6, y, K.z + 26), box(2.2, 6.6, 1.6, MUD[2], K.x + 6, y, K.z + 26), box(14.4, 1.6, 1.8, MUD[3], K.x, y + 5.4, K.z + 26));
  { const ar = new THREE.CylinderGeometry(4.9, 4.9, 1.5, 18, 1, false, 0, Math.PI); ar.rotateX(Math.PI / 2); ar.rotateZ(Math.PI / 2); ar.rotateY(Math.PI / 2); ar.translate(K.x, y + 4.2, K.z + 26); P.push(col(ar, MUD[1])); }
  const geo = mergeGeometries(clean(P)), pl = plaster(256);
  // Putz: Normalkarte über weltbezogene Koordinaten (Quader haben keine passenden UVs)
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i)); uv[i * 2] = (ax > az ? p.getZ(i) : p.getX(i)) * 0.35; uv[i * 2 + 1] = p.getY(i) * 0.35 + (Math.abs(n.getY(i)) > 0.7 ? p.getZ(i) * 0.35 : 0); }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, roughnessMap: pl.rough, normalMap: pl.normal, normalScale: new THREE.Vector2(0.8, 0.8), envMapIntensity: 0.6 }));
  m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}

// ---------- Fußspuren: der Fahrer ist vom Kamm herübergestapft
export function buildFootprints(scene, path) {
  const g = [], c0 = new THREE.Color(0xb07a42), c1 = new THREE.Color(0xf6d79c);
  for (let i = 0; i < 40; i++) {
    const t = i / 39, x = -26 + t * 26 + Math.sin(t * 5) * 1.5, z = 20 - t * 12, ang = Math.atan2(26, -12), sd = i % 2 ? 1 : -1, px = x + Math.cos(ang) * 0.18 * sd, pz = z - Math.sin(ang) * 0.18 * sd;
    const [nx, ny, nz] = normalAt(px, pz), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz));
    for (const [rx, rz, cc, dy] of [[0.17, 0.34, c1, 0.012], [0.12, 0.28, c0, 0.02]]) { const d = new THREE.CircleGeometry(1, 10); d.rotateX(-Math.PI / 2); d.scale(rx, 1, rz); d.rotateY(-ang + Math.PI / 2 + (hash1(i) - 0.5) * 0.2); d.applyQuaternion(q); d.translate(px, showH(px, pz) + dy, pz); g.push(col(d, cc.getHex())); }
  }
  void path;
  const m = new THREE.Mesh(mergeGeometries(clean(g)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, transparent: true, opacity: 0.75 })); m.receiveShadow = true; scene.add(m); return m;
}
