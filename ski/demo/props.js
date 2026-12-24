// Tech-Demo: Dattelpalmen (Wind in den Wedeln), Wüstenpflanzen, Kasbah aus Lehm mit Putzstruktur, Fußspuren.
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/BufferGeometryUtils.js';
import { H, LAKE, KASBAH, lakeQ, WATER_Y, normalAt, showH } from './land.js';
import { hash1, fbm2 } from '../src/noise.js';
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
  for (let i = 0; i < 12; i++) { const x = KASBAH.x - 70 + hash1(i * 41) * 140, z = KASBAH.z - 62 - hash1(i * 43) * 26; spots.push([x, z]); }   // Palmen hinter der Kasbah
  spots.push(...KLAYOUT.palms);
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

// ---------- Kasbah (Ksar) auf der Anhöhe über dem See: Wohnburgen (Tighremt) mit Ecktürmen und Reliefbändern,
// Riad mit Innenhof, gestaffelte Wohnhäuser mit Dachterrassen, Umfassungsmauer mit Hufeisentor, Sandverwehungen
// an den Wänden. Stampflehm in Naturtönen; Wände leicht geböscht (oben schmaler).
const EARTH = [0xb88a5e, 0xab7d53, 0xc29468, 0xa47652, 0xb3845a];
const LIGHT = 0xc9a072, WOOD = 0x5b3d26, HOLE = 0x2a1e16, SANDC = 0xd8a96a;
/** geböschter Quader: oben um taper schmaler; Unterkante bei y */
function tbox(w, h, d, taper, c, x = 0, y = 0, z = 0) {
  const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * (1 - taper)); p.setZ(i, p.getZ(i) * (1 - taper)); }
  g.translate(x, y + h / 2, z); return col(g, c);
}
export const KLAYOUT = (() => {
  const K = KASBAH;
  return {
    tighremt: [[0, -20, 15, 11, 0], [-34, -6, 12, 9, 1]],
    riad: [[30, -14, 19, 7.2, 2]],
    houses: [[-18, 9, 9, 7, 5.2, 0], [-5, 13, 7, 6, 4.4, 1], [9, 10, 8, 7, 6.5, 2], [21, 8, 10, 7, 4.8, 3], [44, 7, 8, 8, 5.6, 4], [-42, 14, 9, 7, 4.2, 0], [46, -32, 9, 8, 6.4, 1], [-24, -32, 10, 8, 7.2, 2], [12, -40, 8, 8, 8.4, 3], [-48, -26, 8, 7, 5, 4], [-10, -46, 9, 7, 6, 0], [30, -44, 8, 7, 5.4, 1], [-28, -19, 7, 7, 5.8, 2], [17, -29, 8, 7, 6.2, 3], [-12, -34, 8, 6, 5.6, 4], [38, -27, 7, 7, 5.2, 0], [-30, 19, 8, 6, 4.6, 1], [33, 19, 7, 6, 4.4, 2]],
    wall: { x0: -60, x1: 64, z0: -56, z1: 26, gate: 2 },
    palms: [[30, -14], [-26, 20], [52, 18], [-56, 4]].map(([dx, dz]) => [K.x + dx, K.z + dz]),
  };
})();
function ground(x, z, hw, hd) { let g = Infinity; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) g = Math.min(g, H(x + a * hw, z + b * hd)); return g; }
function drift(P, x, y, z, len, side) {
  // Sandverwehung an einer Wand: flacher Keil
  const g = new THREE.BufferGeometry(), h = 1.1, w = 2.6, v = [];
  const A = [-len / 2, 0, 0], B = [len / 2, 0, 0], C = [len / 2, h, 0], D = [-len / 2, h, 0], E = [-len / 2, 0, w * side], F = [len / 2, 0, w * side];
  for (const t of side > 0 ? [A, F, B, A, E, F, D, E, A, B, F, C, D, C, F, D, F, E] : [A, B, F, A, F, E, D, A, E, B, C, F, D, F, C, D, E, F]) v.push(t[0] + x, t[1] + y, t[2] + z);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); P.push(col(g, SANDC));
}
function windows(P, x, y, z, w, d, Hh, floors, k, face = 'all') {
  for (let f = 1; f < floors; f++) {
    const yy = y + f * (Hh / floors) + 0.6;
    for (const [nx, nz, len] of [[0, 1, w], [0, -1, w], [1, 0, d], [-1, 0, d]]) {
      const n = Math.max(1, Math.floor(len / 3.2)); for (let i = 0; i < n; i++) { if (hash1(k * 31 + f * 7 + i + nx * 3 + nz * 5) < 0.35) continue;
        const t = (i + 0.5) / n - 0.5, px = x + (nz ? t * len * 0.85 : nx * (w / 2 + 0.02)), pz = z + (nx ? t * len * 0.85 : nz * (d / 2 + 0.02));
        P.push(box(nz ? 0.55 : 0.1, 0.8, nz ? 0.1 : 0.55, HOLE, px, yy, pz), box(nz ? 0.75 : 0.12, 0.1, nz ? 0.12 : 0.75, WOOD, px, yy + 0.82, pz)); }
    }
  }
}
function tighremt(P, cx, cz, Hh, W, k) {
  const y = ground(cx, cz, W / 2, W / 2) - 2, c = EARTH[k % 5];
  P.push(tbox(W, Hh + 2, W, 0.08, c, cx, y, cz));
  // Ecktürme: höher, stärker geböscht, gestufte Zinnen
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const tx = cx + a * (W / 2 - 0.9) * 0.94, tz = cz + b * (W / 2 - 0.9) * 0.94;
    P.push(tbox(2.8, Hh + 5.2, 2.8, 0.18, c, tx, y, tz));
    for (const [ma, mb] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.push(tbox(0.6, 0.9, 0.6, 0.25, LIGHT, tx + ma * 0.75, y + Hh + 5.2, tz + mb * 0.75));
  }
  // Reliefband oben: Nischen und Rauten (dunkle Vertiefungen), dazu helle Zierleiste
  for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const fw = W * 0.92 * (1 - 0.08) - 3; for (let i = 0; i < 5; i++) { const t = (i - 2) / 4.5, px = cx + (nz ? t * fw : nx * (W / 2 * 0.93)), pz = cz + (nx ? t * fw : nz * (W / 2 * 0.93));
      P.push(box(nz ? 0.5 : 0.12, 1.4, nz ? 0.12 : 0.5, HOLE, px, y + Hh - 0.4, pz)); const r = box(nz ? 0.42 : 0.12, 0.42, nz ? 0.12 : 0.42, 0x8f6644); r.rotateX(nz ? 0 : Math.PI / 4); r.rotateZ(nz ? Math.PI / 4 : 0); r.translate(px, y + Hh + 1.6, pz); P.push(r); }
    P.push(box(nz ? W * 0.86 : 0.14, 0.25, nz ? 0.14 : W * 0.86, LIGHT, cx + nx * (W / 2 * 0.925), y + Hh + 0.75, cz + nz * (W / 2 * 0.925)));
  }
  P.push(box(W * 0.88, 0.6, W * 0.88, LIGHT, cx, y + Hh + 2, cz));
  windows(P, cx, y + 2, cz, W * 0.95, W * 0.95, Hh - 3, 4, k);
  P.push(box(0.14, 2.6, 1.5, WOOD, cx, y + 2, cz + W / 2 - 0.1), box(0.3, 0.3, 2.4, WOOD, cx, y + 4.7, cz + W / 2 + 0.05));
  drift(P, cx - 1, y + 2, cz + W / 2, W * 0.7, 1);
}
function house(P, cx, cz, w, d, Hh, k) {
  const y = ground(cx, cz, w / 2, d / 2) - 1.6, c = EARTH[(k + 2) % 5], top = y + 1.6 + Hh;
  P.push(tbox(w, Hh + 1.6, d, 0.05, c, cx, y, cz));
  // halbes Obergeschoss, daneben Dachterrasse mit Brüstung, Sonnensegel, Wasserkrügen
  const up = hash1(k * 7) > 0.35; if (up) P.push(tbox(w * 0.5, 2.8, d * 0.9, 0.05, c, cx - w * 0.25, top, cz));
  for (const [a, b, ww, dd] of [[0, 1, w, 0.3], [0, -1, w, 0.3], [1, 0, 0.3, d], [-1, 0, 0.3, d]]) P.push(box(ww, 0.75, dd, LIGHT, cx + a * (w / 2 - 0.15) * 0.95, top, cz + b * (d / 2 - 0.15) * 0.95));
  if (up) { P.push(box(0.08, 2.2, 0.08, WOOD, cx + w * 0.4, top, cz + d * 0.35), box(0.08, 2.2, 0.08, WOOD, cx + w * 0.4, top, cz - d * 0.35)); const sail = box(w * 0.45, 0.04, d * 0.75, 0xe9dcc2); sail.rotateZ(-0.12); sail.translate(cx + w * 0.2, top + 2.1, cz); P.push(sail); }
  for (let i = 0; i < 2; i++) { const j = new THREE.SphereGeometry(0.26, 7, 5); j.scale(1, 1.3, 1); j.translate(cx + w * 0.3 - i * 0.6, top + 0.3, cz - d * 0.3); P.push(col(j, 0x9a5634)); }
  windows(P, cx, y + 1.6, cz, w, d, Hh, 2 + (Hh > 6 ? 1 : 0), k);
  const door = k % 6 === 2 ? 0x2f5f7f : k % 6 === 4 ? 0x3e6a4a : WOOD;
  P.push(box(0.12, 2.2, 1.3, door, cx, y + 1.6, cz + d / 2 + 0.02), box(0.3, 0.28, 1.9, WOOD, cx, y + 3.9, cz + d / 2 + 0.06));
  if (hash1(k * 11) > 0.5) drift(P, cx + w * 0.2, y + 1.6, cz - d / 2, w * 0.6, -1);
}
function riad(P, cx, cz, S, Hh, k) {
  // vier Flügel um einen offenen Hof; im Hof Brunnen, Bodenplatten, eine Palme (siehe KLAYOUT.palms)
  const y = ground(cx, cz, S / 2, S / 2) - 1.6, c = EARTH[k % 5], wing = 4.6, top = y + 1.6 + Hh;
  for (const [a, b, w, d] of [[0, 1, S, wing], [0, -1, S, wing], [1, 0, wing, S - 2 * wing], [-1, 0, wing, S - 2 * wing]]) { const px = cx + a * (S / 2 - wing / 2), pz = cz + b * (S / 2 - wing / 2); P.push(tbox(w, Hh + 1.6, d, 0.04, c, px, y, pz)); P.push(box(w, 0.6, d, LIGHT, px, top, pz)); }
  const cy = H(cx, cz) + 0.05; P.push(box(S - 2 * wing, 0.12, S - 2 * wing, 0xd9c2a0, cx, cy, cz));
  for (let i = 0; i < 4; i++) { const t = (i - 1.5) * (S - 2 * wing) / 4.2; P.push(box(0.5, 2.6, 0.5, LIGHT, cx + t, cy, cz + S / 2 - wing - 0.3), box(0.5, 2.6, 0.5, LIGHT, cx + t, cy, cz - S / 2 + wing + 0.3)); }
  const f = new THREE.CylinderGeometry(1.2, 1.35, 0.6, 12); f.translate(cx + 2.2, cy + 0.3, cz); P.push(col(f, 0x9a7b5c)); const fw = new THREE.CylinderGeometry(1.05, 1.05, 0.05, 12); fw.translate(cx + 2.2, cy + 0.58, cz); P.push(col(fw, 0x2aa59a));
  windows(P, cx, y + 1.6, cz, S, S, Hh, 2, k);
  P.push(box(0.14, 2.6, 1.6, 0x2f5f7f, cx, y + 1.6, cz + S / 2 + 0.02), box(0.3, 0.3, 2.3, WOOD, cx, y + 4.3, cz + S / 2 + 0.06));
}
function ksarWall(P, L) {
  const K = KASBAH, { x0, x1, z0, z1 } = L.wall, seg = 4.2;
  const side = (ax, az, bx, bz, gate) => { const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / seg), yaw = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = K.x + ax + (bx - ax) * t, z = K.z + az + (bz - az) * t; if (gate && Math.abs(t - 0.5) * len < 4.5) continue;
      const g0 = H(x, z), g = tbox(seg + 0.1, 5.4, 1.3, 0.12, [0xb08257, 0xb3865b, 0xad7f55][i % 3]); g.rotateY(yaw); g.translate(x, g0 - 1.5, z); P.push(g);
      const m = box(0.9, 0.8, 1.0, LIGHT); m.rotateY(yaw); m.translate(x, g0 + 3.9, z); P.push(m); } };
  side(x0, z1, x1, z1, true); side(x0, z0, x1, z0); side(x0, z0, x0, z1); side(x1, z0, x1, z1);
  for (const [a, b] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const x = K.x + a, z = K.z + b, g0 = H(x, z); P.push(tbox(4.4, 10, 4.4, 0.2, EARTH[2], x, g0 - 1.5, z)); for (const [ma, mb] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.push(tbox(0.8, 1, 0.8, 0.2, LIGHT, x + ma * 1.2, g0 + 8.5, z + mb * 1.2)); }
  // Tor: zwei kräftige Pfeiler, Hufeisenbogen, Holztor halb offen, darüber Zierfeld
  const gx = K.x + (x0 + x1) / 2, gz = K.z + z1, g0 = H(gx, gz);
  P.push(tbox(3.2, 10, 3, 0.12, EARTH[0], gx - 4.6, g0 - 1.5, gz), tbox(3.2, 10, 3, 0.12, EARTH[0], gx + 4.6, g0 - 1.5, gz), box(6.4, 8.4, 2.4, EARTH[0], gx, g0 - 1.5, gz));
  for (const sx of [-1, 1]) for (const [ma, mb] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.push(tbox(0.7, 0.9, 0.7, 0.2, LIGHT, gx + sx * 4.6 + ma * 0.95, g0 + 8.5, gz + mb * 0.95));
  // Hufeisenöffnung: dunkler Kasten + etwas breitere Scheibe oben, beides etwas tiefer als die Wand
  P.push(box(4.2, 4.6, 2.6, HOLE, gx, g0 - 1.5, gz));
  const ar = new THREE.CylinderGeometry(2.35, 2.35, 2.6, 18); ar.rotateX(Math.PI / 2); ar.translate(gx, g0 + 3.1, gz); P.push(col(ar, HOLE));
  const fr = new THREE.CylinderGeometry(2.75, 2.75, 2.5, 18); fr.rotateX(Math.PI / 2); fr.translate(gx, g0 + 3.1, gz); P.push(col(fr, LIGHT));
  P.push(box(0.2, 4.2, 2.2, WOOD, gx - 2.0, g0 - 1.2, gz + 1.6), box(6.6, 0.3, 2.7, LIGHT, gx, g0 + 6.9, gz));
  for (let i = 0; i < 5; i++) { const r = box(0.5, 0.5, 0.14, 0x8f6644); r.rotateZ(Math.PI / 4); r.translate(gx + (i - 2) * 1.1, g0 + 6.0, gz + 1.25); P.push(r); }
}
export function buildKasbah(scene) {
  const P = [], K = KASBAH, L = KLAYOUT;
  for (const [dx, dz, Hh, W, k] of L.tighremt) tighremt(P, K.x + dx, K.z + dz, Hh, W, k);
  for (const [dx, dz, S, Hh, k] of L.riad) riad(P, K.x + dx, K.z + dz, S, Hh, k);
  for (const [dx, dz, w, d, Hh, k] of L.houses) house(P, K.x + dx, K.z + dz, w, d, Hh, k + 3);
  ksarWall(P, L);
  // Weg vom Tor hinunter zum See: festgetretener, hellerer Sand
  for (let i = 0; i < 26; i++) { const t = i / 25, x = K.x + 2 + Math.sin(t * 3) * 4, z = K.z + 30 + t * 34, g = new THREE.CircleGeometry(2.4, 8); g.rotateX(-Math.PI / 2); g.translate(x, H(x, z) + 0.06, z); P.push(col(g, 0xe2c08c)); }
  const geo = mergeGeometries(clean(P)), pl = plaster(256);
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i)); uv[i * 2] = (ax > az ? p.getZ(i) : p.getX(i)) * 0.3; uv[i * 2 + 1] = p.getY(i) * 0.3 + (Math.abs(n.getY(i)) > 0.7 ? p.getZ(i) * 0.3 : 0); }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, roughnessMap: pl.rough, normalMap: pl.normal, normalScale: new THREE.Vector2(0.7, 0.7), envMapIntensity: 0.55 }));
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
