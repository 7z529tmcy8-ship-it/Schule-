// Feste Kulisse des Skigebiets: Gipfel ringsum, Wolken, Berg- und Talstation, Hütte, Start und Ziel,
// Wegweiser, Rails/Boxen, Gondelbahn und Sessellift mit fahrenden Kabinen. Alles einmal gebaut (feste Karte).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { baseH, center, groundH, pathById, pathX, rails, END } from './terrain.js';
import { layout, liftPylons, GONDOLA, CHAIR } from './layout.js';
import { propMat, col, boxG } from './world.js';
import { hash1, fbm1 } from './noise.js';

export const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const glass = new THREE.MeshStandardMaterial({ color: 0x9cc8e8, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.85 });
const at = (s, u) => { const x = center(s) + u, z = -s; return [x, groundH(x, z), z]; };

// ---------- Berggipfel
export const peakMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
export const SNOW_PAL = { snow: 0xf2f6fc, shade: 0xc4d4ea, rock: 0x5d6678, dark: 0x434a59 };
export function peak(R, H, seed, pal = SNOW_PAL, thr = 0.66) {
  const rings = 10, seg = 30, pos = [], idx = [];
  pos.push(0, H, 0);
  for (let r = 1; r <= rings; r++) for (let k = 0; k < seg; k++) {
    const a = (k / seg) * Math.PI * 2, t = r / rings, ridge = 0.65 + 0.7 * fbm1(a * 1.6 + seed * 3.1, 2), jag = (hash1(seed * 977 + r * 31 + k) - 0.5) * 0.08;
    const rr = R * t * (0.85 + 0.3 * fbm1(a * 2.3 + seed, 2)), h = H * Math.pow(1 - t, 1.25) * ridge + H * jag * (1 - t);
    pos.push(Math.cos(a) * rr, Math.max(-60, h), Math.sin(a) * rr);
  }
  for (let k = 0; k < seg; k++) idx.push(0, 1 + ((k + 1) % seg), 1 + k);
  for (let r = 1; r < rings; r++) for (let k = 0; k < seg; k++) { const a = 1 + (r - 1) * seg + k, b = 1 + (r - 1) * seg + ((k + 1) % seg), c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g = g.toNonIndexed(); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, cl = new Float32Array(p.count * 3), snow = new THREE.Color(pal.snow), shade = new THREE.Color(pal.shade), rock = new THREE.Color(pal.rock), dark = new THREE.Color(pal.dark), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const ny = (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / H, rnd = hash1(seed * 13 + i);
    if (ny > thr - y * 0.25 + (rnd - 0.5) * 0.12) c.copy(snow).lerp(shade, (1 - ny) * 0.8); else c.copy(rnd > 0.5 ? rock : dark);
    for (let k = 0; k < 3; k++) cl.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
  return g;
}
/** Bergkette: lang gezogener Rücken mit mehreren Gipfeln (Grat-Gitter), Schnee nach Neigung und Höhe */
export function ridge(len, wid, H, seed, pal = SNOW_PAL, thr = 0.62, jagK = 1) {
  const nA = 40, nB = 12, pos = [], idx = [];
  const tops = [0, 1, 2, 3].map((k) => [(-0.4 + k * 0.27 + (hash1(seed * 7 + k) - 0.5) * 0.12) * len, 0.65 + hash1(seed * 11 + k) * 0.35]);
  const hAt = (a, b) => {
    const cb = Math.max(0, 1 - Math.abs(b) / (wid / 2)), pk = Math.min(1, tops.reduce((m, [ai, hi]) => Math.max(m, hi * Math.exp(-(((a - ai) / (len * 0.11)) ** 2))), 0) + 0.35);
    const jag = (hash1(seed * 977 + Math.round(a / 22) * 31 + Math.round(b / 22)) - 0.5) * 0.08 * jagK;
    return H * Math.pow(cb, 1.35) * (pk + jag) - 40;
  };
  for (let j = 0; j <= nA; j++) for (let i = 0; i <= nB; i++) { const a = -len / 2 + (j / nA) * len, b = -wid / 2 + (i / nB) * wid; pos.push(b, hAt(a, b), a); }
  for (let j = 0; j < nA; j++) for (let i = 0; i < nB; i++) { const a = j * (nB + 1) + i, b2 = a + 1, c = a + nB + 1, d = c + 1; idx.push(a, c, b2, b2, c, d); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, cl = new Float32Array(p.count * 3), snow = new THREE.Color(pal.snow), shade = new THREE.Color(pal.shade), rock = new THREE.Color(pal.rock), dark = new THREE.Color(pal.dark), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const ny = (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / H, rnd = hash1(seed * 13 + i);
    if (ny > thr - y * 0.3 + (rnd - 0.5) * 0.12) c.copy(snow).lerp(shade, (1 - ny) * 0.8); else c.copy(rnd > 0.5 ? rock : dark);
    for (let k = 0; k < 3; k++) cl.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
  return g;
}
function buildPeaks(scene) {
  const base = (s) => baseH(Math.max(-100, Math.min(END, s)));
  // drei gestaffelte Ketten auf beiden Seiten (nah, mittel, fern), dazu einzelne markante Gipfel
  const layers = [[600, 380, 520, 1300, 650], [1200, 640, 860, 1700, 900], [2100, 950, 1250, 2200, 1200]];
  let seed = 1;
  layers.forEach(([u0, hMin, hMax, len, wid], li) => {
    for (let s = -900 + li * 300; s < END + 1400; s += len * 0.82) for (const side of [-1, 1]) {
      const H = hMin + hash1(seed * 3) * (hMax - hMin), u = side * (u0 + hash1(seed * 5) * 180) + (side < 0 ? -60 : 40), m = new THREE.Mesh(ridge(len, wid, H, seed), peakMat);
      m.position.set(center(s) + u, base(s) - 60, -s); m.rotation.y = (hash1(seed * 9) - 0.5) * 0.5; scene.add(m); seed++;
    }
  });
  // markante Einzelgipfel: Gipfelmassiv hinter dem Start, Talschluss
  for (const [s, u, R, H] of [[-560, 70, 560, 900], [-300, -560, 460, 680], [1300, 760, 560, 820], [5150, 320, 640, 760], [5050, -300, 500, 620]]) {
    const m = new THREE.Mesh(peak(R, H, seed++), peakMat); m.position.set(center(s) + u, base(s) - 70, -s); m.rotation.y = hash1(seed * 7) * 6.28; scene.add(m);
  }
}

// ---------- Wolken zwischen den Bergen
function buildClouds(scene) {
  const t = tex(256, 128, (x, w, h) => { for (let k = 0; k < 26; k++) { const cx = 40 + Math.random() * 176, cy = 50 + Math.random() * 40, r = 18 + Math.random() * 30, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); } });
  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const s = -400 + i * 290 + hash1(i * 3) * 120, u = (i % 2 ? 1 : -1) * (420 + hash1(i * 5) * 380);
    const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.55 + hash1(i * 11) * 0.3, fog: true });
    const sp = new THREE.Sprite(m); const sc = 260 + hash1(i * 17) * 200; sp.scale.set(sc, sc * 0.42, 1);
    sp.position.set(center(s) + u, baseH(Math.max(0, Math.min(END, s))) + 140 + hash1(i * 23) * 200, -s); sp.userData.v = 1.5 + hash1(i) * 2; scene.add(sp); clouds.push(sp);
  }
  return (dt) => { for (const c of clouds) c.position.x += c.userData.v * dt; };
}

// ---------- Gebäude
export function textBoard(w, h, lines, bg = '#ffffff', fg = '#14181f') {
  const t = tex(512, Math.round(512 * h / w), (x, W, H) => {
    x.fillStyle = bg; x.fillRect(0, 0, W, H); x.textBaseline = 'middle';
    lines.forEach(([txt, color, size = 60, dot], i) => {
      const y = (H / lines.length) * (i + 0.5); x.font = `bold ${size}px sans-serif`;
      if (dot) { x.fillStyle = dot; x.beginPath(); x.arc(46, y, size * 0.36, 0, 7); x.fill(); x.fillStyle = color ?? fg; x.textAlign = 'left'; x.fillText(txt, 90, y); }
      else { x.fillStyle = color ?? fg; x.textAlign = 'center'; x.fillText(txt, W / 2, y); }
    });
  });
  // dünne Tafel: Schrift auf Vorder- und Rückseite lesbar
  const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 }), edge = new THREE.MeshStandardMaterial({ color: bg, roughness: 0.7 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), [edge, edge, edge, edge, face, face]); m.castShadow = true; return m;
}
function station(big, label) {
  const g = new THREE.Group(), W = big ? 26 : 22, D = big ? 18 : 15;
  g.add(new THREE.Mesh(mergeGeometries([
    boxG(W, 5, D, 0x9aa0a8), boxG(W + 1.6, 0.5, D + 1.6, 0x3a3f48, 0, 10.2), boxG(W - 2, 0.6, D - 2, 0xf2f6fa, 0, 10.7),
    boxG(0.4, 5, 0.4, 0x2a2e36, -W / 2 + 0.3, 5, -D / 2 + 0.3), boxG(0.4, 5, 0.4, 0x2a2e36, W / 2 - 0.3, 5, -D / 2 + 0.3), boxG(0.4, 5, 0.4, 0x2a2e36, -W / 2 + 0.3, 5, D / 2 - 0.3), boxG(0.4, 5, 0.4, 0x2a2e36, W / 2 - 0.3, 5, D / 2 - 0.3),
    boxG(10, 6, 8, 0x5d6470, -W / 2 - 4, 3, 0), boxG(10.6, 0.4, 8.6, 0x2a2e36, -W / 2 - 4, 9),   // Seilscheiben-Haus
    boxG(4, 2.6, 0.2, 0x3a2414, 4, 0, -D / 2 - 0.1),
  ]), propMat));
  const gl = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, 5, D - 0.6), glass); gl.position.y = 7.5; g.add(gl);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.5, 20), new THREE.MeshStandardMaterial({ color: 0xd8262e, roughness: 0.4, metalness: 0.4 })); wheel.position.set(-W / 2 - 4, 9.6, 0); g.add(wheel);
  const sign = textBoard(12, 1.8, [[label, '#ffffff', 56]], '#d8262e'); sign.position.set(0, 11.6, -D / 2 - 0.9); g.add(sign);
  // Terrasse mit Geländer
  g.add(new THREE.Mesh(mergeGeometries([boxG(W, 0.3, 6, 0x8a6440, 0, 4.9, -D / 2 - 3), boxG(W, 1, 0.08, 0x2a2e36, 0, 5.2, -D / 2 - 5.9)]), propMat));
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function hut() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(mergeGeometries([boxG(18, 1.2, 11, 0x6f747c), boxG(18, 3.6, 11, 0x9a6a3e, 0, 1.2), boxG(18.4, 0.2, 11.4, 0x6a4628, 0, 4.8), boxG(1.2, 2.6, 1.2, 0x6f747c, 6, 6.5),
    boxG(16, 0.3, 6, 0x8a6440, 0, 1.0, -8.4), boxG(16, 0.9, 0.08, 0x3a2414, 0, 1.3, -11.3)]), propMat));
  const front = new THREE.Mesh(new THREE.BoxGeometry(14, 2.6, 0.2), glass); front.position.set(0, 2.6, -5.55); g.add(front);
  const roofM = new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.7 }), snowM = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.9 });
  for (const sd of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(20, 0.35, 7.2), roofM); r.position.set(0, 6.6, sd * 2.9); r.rotation.x = sd * 0.55; g.add(r);
    const s = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.3, 6.8), snowM); s.position.set(0, 6.85, sd * 2.85); s.rotation.x = sd * 0.55; g.add(s);
  }
  // Sonnenschirme, Bänke und Gäste auf der Terrasse
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const x = -6 + i * 4;
    parts.push(boxG(0.1, 2.4, 0.1, 0xdddddd, x, 1.3, -8.4), boxG(3, 0.15, 3, i % 2 ? 0xd8262e : 0xf2f2f2, x, 3.6, -8.4), boxG(2, 0.45, 0.6, 0x6a4628, x, 1.3, -7.4), boxG(1.4, 0.75, 0.7, 0x6a4628, x, 1.3, -8.6));
    parts.push(boxG(0.45, 0.6, 0.35, [0x1f5fd6, 0xff6a1a, 0x2aa86a, 0xf2c230][i], x - 0.4, 1.75, -7.4), boxG(0.28, 0.28, 0.28, 0xe8b48a, x - 0.4, 2.35, -7.4));
  }
  g.add(new THREE.Mesh(mergeGeometries(parts), propMat));
  const sign = textBoard(8, 1.4, [['Gipfelhütte', '#ffffff', 64]], '#6a4628'); sign.position.set(0, 4.3, -5.8); g.add(sign);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
export function arch(word, color, post = 0x2a2e36) {
  const g = new THREE.Group(), w = 18;
  g.add(new THREE.Mesh(mergeGeometries([boxG(0.7, 6.4, 0.7, post, -w / 2), boxG(0.7, 6.4, 0.7, post, w / 2), boxG(w + 0.7, 0.4, 0.7, post, 0, 6.4)]), propMat));
  const b = textBoard(w - 1, 2.2, [[word, '#ffffff', 90]], color); b.position.set(0, 5.2, 0); g.add(b);
  return g;
}
export function signpost(entries, bg = '#ffffff') {
  const g = new THREE.Group(); g.add(new THREE.Mesh(boxG(0.18, 3.6, 0.18, 0x5a3e2a), propMat));
  entries.forEach(([txt, dot, dir], i) => {
    const b = textBoard(3.4, 0.7, [[`${dir < 0 ? '‹ ' : ''}${txt}${dir > 0 ? ' ›' : ''}`, '#14181f', 54, dot]], bg);
    b.position.set(dir * 1.2, 3.1 - i * 0.85, 0.12); g.add(b);
  });
  return g;
}

// ---------- Rails und Boxen
export function railMeshes(scene, colliders) {
  const metal = new THREE.MeshStandardMaterial({ color: 0xc8ced8, roughness: 0.25, metalness: 0.85 }), boxTop = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.4 });
  for (const R of rails()) {
    const dx = R.x1 - R.x0, dy = R.y1 - R.y0, dz = R.z1 - R.z0, L = Math.hypot(dx, dy, dz), mid = new THREE.Vector3((R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2, (R.z0 + R.z1) / 2);
    const top = new THREE.Mesh(R.kind === 'box' ? new THREE.BoxGeometry(R.half * 2, 0.12, L) : new THREE.CylinderGeometry(0.05, 0.05, L, 8), R.kind === 'box' ? boxTop : metal);
    if (R.kind !== 'box') top.rotation.x = Math.PI / 2;
    const holder = new THREE.Group(); holder.add(top); holder.position.copy(mid); holder.position.y -= R.kind === 'box' ? 0.06 : 0.05; holder.lookAt(R.x1, R.y1 - (R.kind === 'box' ? 0.06 : 0.05), R.z1); scene.add(holder);
    top.castShadow = true;
    const parts = [];
    for (let t = 0.08; t < 1; t += R.kind === 'box' ? 0.25 : 0.2) {
      const x = R.x0 + dx * t, y = R.y0 + dy * t, z = R.z0 + dz * t, g = groundH(x, z);
      parts.push(boxG(R.kind === 'box' ? R.half * 2 - 0.05 : 0.08, Math.max(0.05, y - g), R.kind === 'box' ? 0.3 : 0.08, R.kind === 'box' ? 0x2a2e36 : 0x5a6068, x, g, z));
    }
    const m = new THREE.Mesh(mergeGeometries(parts), propMat); m.castShadow = true; scene.add(m);
  }
}

// ---------- Lifte
const pylonsOf = (Lf) => Lf.pylons ?? liftPylons(Lf).map((p) => ({ x: p.x, y: p.y, z: p.z, H: Lf.height }));
function liftLine(Lf, a, b) { return [new THREE.Vector3(a[0], a[1], a[2]), ...pylonsOf(Lf).map((p) => new THREE.Vector3(p.x, p.y + p.H - 0.4, p.z)), new THREE.Vector3(b[0], b[1], b[2])]; }
export function polyAt(pts, cum, d, off, out) {
  const L = cum[cum.length - 1]; d = ((d % L) + L) % L; let i = 0; while (i < cum.length - 2 && cum[i + 1] < d) i++;
  const A = pts[i], B = pts[i + 1], t = (d - cum[i]) / (cum[i + 1] - cum[i] || 1), dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1;
  out.set(A.x + dx * t - (dz / l) * off, A.y + (B.y - A.y) * t - Math.sin(Math.PI * t) * Math.min(3, (cum[i + 1] - cum[i]) * 0.012), A.z + dz * t + (dx / l) * off);
  return Math.atan2(dx, dz);
}
export function buildLift(scene, Lf, a, b, kind, colliders) {
  const pts = liftLine(Lf, a, b), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  // Stützen
  const pg = [];
  for (const p of pylonsOf(Lf)) {
    const H = p.H, yaw = 0;
    pg.push(boxG(1.1, H, 1.1, 0x8a9099, p.x, p.y - 0.5, p.z), boxG(kind === 'gondola' ? 7 : 4.4, 0.6, 0.7, 0x5a6068, p.x, p.y + H - 0.9, p.z), boxG(2, 0.8, 2, 0x6a7078, p.x, p.y - 0.5, p.z));
    colliders.push({ x: p.x, z: p.z, r: 0.9, top: p.y + H, kind: 'pylon' }); void yaw;
  }
  const pm = new THREE.Mesh(mergeGeometries(pg), propMat); pm.castShadow = true; scene.add(pm);
  // Seile (zwei Richtungen)
  const off = kind === 'gondola' ? 3 : 1.9, segs = [], tmp = new THREE.Vector3();
  for (const o of [-off, off]) for (let d = 0; d < cum[cum.length - 1] - 1; d += 10) { polyAt(pts, cum, d, o, tmp); const A = tmp.clone(); polyAt(pts, cum, Math.min(cum[cum.length - 1] - 0.01, d + 10), o, tmp); segs.push(A, tmp.clone()); }
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segs), new THREE.LineBasicMaterial({ color: 0x2a2e36 })));
  // Kabinen / Sessel
  const gondola = kind === 'gondola', SP = gondola ? 72 : 20, N = Math.floor(cum[cum.length - 1] / SP);
  const cabG = gondola
    ? mergeGeometries([boxG(0.15, 2.2, 0.15, 0x2a2e36, 0, 2.4), boxG(2.3, 2.3, 2.1, 0xd8262e, 0, 0), boxG(2.34, 0.9, 1.6, 0x3b5a78, 0, 1.1), boxG(2.4, 0.2, 2.2, 0xf2f2f2, 0, 2.3)])
    : mergeGeometries([boxG(0.08, 2.4, 0.08, 0x2a2e36, 0, 0.6), boxG(1.9, 0.12, 0.7, 0x2a2e36, 0, 0.45, 0.1), boxG(1.9, 0.6, 0.08, 0x1f5fd6, 0, 0.55, -0.25), boxG(1.9, 0.08, 0.7, 0x1f5fd6, 0, 0.55, 0.1)]);
  const im = new THREE.InstancedMesh(cabG, propMat, N * 2); im.castShadow = true; im.frustumCulled = false; scene.add(im);
  let riders = null;
  if (!gondola) {
    riders = new THREE.InstancedMesh(mergeGeometries([boxG(0.42, 0.55, 0.32, 0xffffff, 0, 0.6, 0.05), boxG(0.28, 0.28, 0.28, 0xffd0a0, 0, 1.15, 0.05), boxG(0.32, 0.14, 0.32, 0xffffff, 0, 1.4, 0.05), boxG(0.3, 0.05, 1.4, 0x1f5fd6, 0, 0.35, 0.5)]), propMat, N * 2);
    const jc = [0xe0262e, 0x1f5fd6, 0xf2c230, 0x2aa86a, 0xff6a1a, 0x8a3ad6, 0x111111].map((c) => new THREE.Color(c)); for (let i = 0; i < N * 2; i++) riders.setColorAt(i, jc[i % jc.length]);
    riders.castShadow = true; riders.frustumCulled = false; scene.add(riders);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), hang = gondola ? 4.6 : 2.9;
  const upd = (time) => {
    let nr = 0;
    for (const [dir, o, base] of [[1, -off, 0], [-1, off, N]]) for (let k = 0; k < N; k++) {
      const d = k * SP + dir * time * (gondola ? 5 : 2.6);
      const yaw = polyAt(pts, cum, dir > 0 ? d : cum[cum.length - 1] - d, o, p);
      q.setFromAxisAngle(up, yaw + (dir > 0 ? 0 : Math.PI)); m4.compose(p.set(p.x, p.y - hang, p.z), q, one); im.setMatrixAt(base + k, m4);
      if (riders) { if (hash1(k * 7 + base) < 0.6) riders.setMatrixAt(nr++, m4); }
    }
    im.instanceMatrix.needsUpdate = true;
    if (riders) { for (; nr < N * 2; nr++) { m4.compose(p.set(0, -9999, 0), q, zero); riders.setMatrixAt(nr, m4); } riders.instanceMatrix.needsUpdate = true; }
  };
  upd.line = { pts, cum, hang, off, speed: gondola ? 5 : 2.6 };
  return upd;
}

export function createScenery(scene) {
  const L = layout(), colliders = [], updaters = [];
  buildPeaks(scene);
  const clouds = buildClouds(scene);
  const place = (obj, P, yaw = 0) => { obj.position.set(P.x, P.y - 0.3, P.z); obj.rotation.y = yaw; scene.add(obj); return obj; };
  place(station(false, 'BERGSTATION 2.940 m'), L.summit, Math.PI / 2); colliders.push({ x: L.summit.x, z: L.summit.z, r: 12, top: L.summit.y + 12, kind: 'haus' });
  place(station(true, 'TALSTATION'), L.valley, Math.PI / 2); colliders.push({ x: L.valley.x, z: L.valley.z, r: 14, top: L.valley.y + 12, kind: 'haus' });
  place(hut(), L.hut, 0); colliders.push({ x: L.hut.x, z: L.hut.z, r: 9, top: L.hut.y + 8, kind: 'haus' });
  for (const [P, w] of [[L.start, 'START'], [L.finish, 'ZIEL']]) { place(arch(w, w === 'ZIEL' ? '#1f5fd6' : '#d8262e'), P); for (const sd of [-1, 1]) colliders.push({ x: P.x + sd * 9, z: P.z, r: 0.5, top: P.y + 6.5, kind: 'schild' }); }
  // Wegweiser an den Gabelungen
  const sp = (s, list) => { const [x, y, z] = at(s, 0); const g = signpost(list); g.position.set(x, y, z); scene.add(g); colliders.push({ x, z, r: 0.3, top: y + 3.5, kind: 'schild' }); };
  sp(85, [['Panorama', '#1f5fd6', -1], ['Steilhang', '#d8262e', 1]]);
  sp(1350, [['Jibline', '#ff7a1a', -1], ['Kicker-Line', '#ff7a1a', 0], ['Halfpipe', '#ff7a1a', 1]]);
  sp(2335, [['Waldweg', '#1f5fd6', -1], ['Rinne', '#15161a', 1]]);
  // Snowpark-Eingang, Halfpipe-Banner, Fähnchen an den Absprüngen
  { const g = arch('SNOWPARK', '#ff7a1a'); const [x, y, z] = at(1395, 0); g.position.set(x, y, z); g.scale.set(1.3, 1, 1); scene.add(g); }
  { const p = pathById('pipe'); const s = p.pipe.s0 - 8, x = pathX(p, s), z = -s; const g = arch('HALFPIPE', '#15161a'); g.position.set(x, groundH(x, z) + 0.2, z); scene.add(g); }
  const flags = [];
  for (const T of pathById('kicker').tables) { const s = T.s, x = pathX(pathById('kicker'), s); for (const sd of [-1, 1]) { const fx = x + sd * (T.W / 2 + 2.2), y = groundH(fx, -s); flags.push(boxG(0.08, 2.2, 0.08, 0x2a2e36, fx, y, -s), boxG(0.9, 0.6, 0.04, 0xff7a1a, fx + 0.45, y + 1.5, -s)); } }
  scene.add(new THREE.Mesh(mergeGeometries(flags), propMat));
  railMeshes(scene, colliders);
  // Lifte
  updaters.push(buildLift(scene, GONDOLA, [L.summit.x - 8, L.summit.y + 9.6, L.summit.z], [L.valley.x - 9, L.valley.y + 9.6, L.valley.z], 'gondola', colliders));
  const c0 = at(CHAIR.s0 - 12, CHAIR.u), c1 = at(CHAIR.s1 + 12, CHAIR.u);
  { const g = new THREE.Mesh(mergeGeometries([boxG(6, 4, 6, 0x9aa0a8, c0[0], c0[1], c0[2]), boxG(7, 0.4, 7, 0x2a2e36, c0[0], c0[1] + 4, c0[2]), boxG(6, 4, 6, 0x9aa0a8, c1[0], c1[1], c1[2]), boxG(7, 0.4, 7, 0x2a2e36, c1[0], c1[1] + 4, c1[2])]), propMat); g.castShadow = true; scene.add(g); colliders.push({ x: c0[0], z: c0[2], r: 4, top: c0[1] + 5 }, { x: c1[0], z: c1[2], r: 4, top: c1[1] + 5 }); }
  updaters.push(buildLift(scene, CHAIR, [c0[0], c0[1] + 6.5, c0[2]], [c1[0], c1[1] + 6.5, c1[2]], 'chair', colliders));
  // Startbereich frei halten
  return { colliders, update(dt, time) { clouds(dt); for (const u of updaters) u(time); } };
}
