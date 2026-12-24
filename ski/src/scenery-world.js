// Kulisse der Open World „Beyond the Peaks“: gestaffelte Gebirgsketten und Wolken, Lifte mit fahrenden Kabinen,
// Resort Lärchenhof (Hotels, Chalets, Restaurant, Platz, Fußgängerbrücke), Gravity Snowpark (Rails, Flutlicht,
// Banner), Ice Kingdom (Séracs, Eisbrücken, gefrorene Wasserfälle, Forschungsstation), The Dam (Bogenmauer mit Brüstung,
// Lampen und Türmen, Stausee, Fluss, Kraftwerk, Lawinengalerie, Druckleitung, Strommasten, technische Brücken).
// Alles einmal gebaut und pro Material zusammengefasst. Lampen und Fenster leuchten über NIGHT (Tageszeit).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { groundH, pisteInfo, pathById } from './terrain.js';
import * as W from './terrain-world.js';
import { propMat, boxG, col } from './world.js';
import { ridge, peakMat, arch, signpost, textBoard, buildLift, railMeshes, tex } from './scenery.js';
import { hash1, fbm2, fbm1 } from './noise.js';

const H = (x, z) => groundH(x, z);
const shade = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
const ni = (g) => (g.index ? g.toNonIndexed() : g);
const merge = (list) => mergeGeometries(list.map((g) => { g = ni(g); if (g.attributes.uv) g.deleteAttribute('uv'); return g; }));
const rot = (g, yaw, x, y, z) => { g.rotateY(yaw); g.translate(x, y, z); return g; };
// Materialien: matt (Beton, Holz, Stein), Glas, Wasser, Eis, Leuchten für die Nacht
const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 });
const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.55 });
const glass = new THREE.MeshStandardMaterial({ color: 0x8fb3cf, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.82, emissive: 0xffc98a, emissiveIntensity: 0 });
const lamp = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffd9a0, emissiveIntensity: 0.15, roughness: 0.5 });
const water = new THREE.MeshStandardMaterial({ color: 0x173e6a, roughness: 0.08, metalness: 0.3, emissive: 0x06182e, emissiveIntensity: 0.6 });
const river = new THREE.MeshStandardMaterial({ color: 0x2d6a8e, roughness: 0.1, metalness: 0.25, emissive: 0x0a2a3e, emissiveIntensity: 0.5 });
const iceMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05, flatShading: true });
export const LIGHTS = [];   // Orte echter Lichtquellen für die Nacht (Flutlicht, Plätze, Kraftwerk)
export const NIGHT = { glass, lamp, set(k) { glass.emissiveIntensity = 0.05 + k * 1.1; lamp.emissiveIntensity = 0.15 + k * 2.2; } };

// ---------- Hintergrund: drei gestaffelte Ringe aus Ketten, dazu markante Einzelgipfel und Wolken unter den Gipfeln
const SNOWPAL = { snow: 0xf3f7fc, shade: 0xbfd0e8, rock: 0x555d6e, dark: 0x3c4352 };
function buildRanges(scene) {
  const cx = 0, cs = 1250; let seed = 301;
  for (const [R0, n, hMin, hMax, len, wid, jag] of []) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + hash1(seed) * 0.3, R = R0 + (hash1(seed * 7) - 0.5) * 300;
      const x = cx + Math.cos(a) * R * 1.05, s = cs + Math.sin(a) * R * 1.15, Hh = hMin + hash1(seed * 3) * (hMax - hMin);
      const m = new THREE.Mesh(ridge(len, wid, Hh, seed, SNOWPAL, 0.6, jag), peakMat);
      m.position.set(x, 2150 + (hash1(seed * 5) - 0.5) * 120, -s); m.rotation.y = -a + Math.PI / 2 + (hash1(seed * 9) - 0.5) * 0.5; scene.add(m); seed++;
    }
  }
  // Wolken zwischen den Bergen, unterhalb der höchsten Gipfel
  const t = tex(256, 128, (x, w, h) => { for (let k = 0; k < 28; k++) { const px = 30 + Math.random() * 196, py = 46 + Math.random() * 44, r = 16 + Math.random() * 32, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); } });
  const clouds = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, R = 1600 + hash1(i * 5) * 1500, m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.5 + hash1(i * 11) * 0.35, fog: true });
    const sp = new THREE.Sprite(m), k = 380 + hash1(i * 17) * 320; sp.scale.set(k, k * 0.38, 1);
    sp.position.set(Math.cos(a) * R, 2900 + hash1(i * 23) * 350, -(1250 + Math.sin(a) * R)); sp.userData.v = 1 + hash1(i) * 2.5; scene.add(sp); clouds.push(sp);
  }
  // Wolkenbänke im Haupttal unterhalb der Welt: liegen zwischen den Ketten, man schaut von den Pisten darauf hinunter
  for (let i = 0; i < 8; i++) {
    const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.55 + hash1(i * 41) * 0.3, fog: true }), sp = new THREE.Sprite(m), k = 1000 + hash1(i * 43) * 500;
    const x = -2600 + i * 680 + (hash1(i * 47) - 0.5) * 200, s = W.HAUPT.s + (hash1(i * 53) - 0.5) * 500;
    sp.scale.set(k, k * 0.26, 1); sp.position.set(x, H(x, -s) + 140 + hash1(i * 59) * 120, -s); sp.userData.v = 0.6 + hash1(i * 61) * 1.2; scene.add(sp); clouds.push(sp);
  }
  return { clouds, update(dt) { for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 3400) c.position.x -= 6800; } } };
}

// ---------- Lifte: Stützen so hoch, dass das Seil überall mindestens 9 m über dem Gelände hängt
function liftPylons(L, spacing) {
  const ax = L.a[0], az = -L.a[1], bx = L.b[0], bz = -L.b[1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / spacing));
  const ya = H(ax, az) + 9.6, yb = H(bx, bz) + 9.6, P = [];
  for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; P.push({ x, z, y: H(x, z), H: 14, t }); }
  for (let it = 0; it < 6; it++) {
    const tops = [{ t: 0, y: ya }, ...P.map((p) => ({ t: p.t, y: p.y + p.H })), { t: 1, y: yb }];
    for (let k = 0; k < tops.length - 1; k++) {
      const A = tops[k], B = tops[k + 1]; let need = 0;
      for (let f = 0.05; f < 1; f += 0.05) { const t = A.t + (B.t - A.t) * f, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = A.y + (B.y - A.y) * f - Math.sin(Math.PI * f) * 3; need = Math.max(need, H(x, z) + 9 - y); }
      if (need > 0) { if (k > 0) P[k - 1].H += need; if (k < P.length) P[k].H += need; }
    }
  }
  return { pylons: P.map((p) => ({ x: p.x, y: p.y, z: p.z, H: Math.min(60, p.H) })), a: [ax, ya, az], b: [bx, yb, bz] };
}
function liftStation(name, big) {
  // Talstation/Bergstation: Natursteinsockel, Holzverkleidung, Glashalle, geschwungenes Pultdach mit Überstand und Schnee,
  // verkleidetes Antriebshaus über dem Umlenkrad
  const g = new THREE.Group(), Wd = big ? 20 : 16, D = big ? 14 : 12, parts = [];
  parts.push(boxG(Wd, 4.6, D, 0x8d8a84), boxG(Wd + 0.2, 0.5, D + 0.2, 0x6b6862, 0, 4.4));
  for (let i = 0; i < Math.floor(Wd / 1.4); i++) parts.push(boxG(0.18, 3.4, 0.2, 0x6b4a30, -Wd / 2 + 0.8 + i * 1.4, 0.6, D / 2 + 0.05));
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(boxG(0.6, 5.4, 0.6, 0x5a3c26, a * (Wd / 2 - 0.4), 4.6, b * (D / 2 - 0.4)));
  for (let k = 0; k < 6; k++) { const t = k / 5, r = new THREE.BoxGeometry(Wd + 3, 0.4, (D + 3) / 6 + 0.05); r.translate(0, 10 + Math.sin(t * Math.PI) * 0.9 + t * 0.8, -(D + 3) / 2 + (k + 0.5) * (D + 3) / 6); parts.push(col(r, 0x3b3f47)); const sn = r.clone(); sn.translate(0, 0.35, 0); parts.push(col(sn, 0xf2f6fa)); }
  parts.push(boxG(8, 2.2, 8, 0x2f343c, -Wd / 2 - 3.2, 10.2, 0), boxG(8.6, 0.4, 8.6, 0xf2f6fa, -Wd / 2 - 3.2, 12.4, 0), boxG(1, 5.6, 1, 0x2f343c, -Wd / 2 - 3.2, 4.6, 0));
  g.add(new THREE.Mesh(merge(parts), matte));
  const gl = new THREE.Mesh(new THREE.BoxGeometry(Wd - 0.8, 4.8, D - 0.8), glass); gl.position.y = 7.4; g.add(gl);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.5, 20), new THREE.MeshStandardMaterial({ color: 0xd8262e, roughness: 0.4, metalness: 0.4 })); wheel.position.set(-Wd / 2 - 3.2, 9, 0); g.add(wheel);
  const sign = textBoard(Math.min(14, name.length * 0.75 + 2), 1.6, [[name.toUpperCase(), '#ffffff', 54]], '#3a2a1c'); sign.position.set(0, 3.2, D / 2 + 0.3); g.add(sign);
  return shade(g);
}
function buildLifts(scene, colliders) {
  const up = [], lines = [];
  for (const L of W.LIFTS) {
    const gondola = L.kind === 'gondola', P = liftPylons(L, gondola ? 210 : 120), Lf = { pylons: P.pylons };
    const yaw = Math.atan2(P.b[0] - P.a[0], P.b[2] - P.a[2]);
    for (const [end, Pt] of [['a', P.a], ['b', P.b]]) {
      const st = liftStation(end === 'a' ? `${L.name}` : `${L.name} Berg`, gondola); st.position.set(Pt[0], Pt[1] - 9.9, Pt[2]); st.rotation.y = yaw + Math.PI / 2; scene.add(st);
      colliders.push({ x: Pt[0], z: Pt[2], r: 10, top: Pt[1] + 2, kind: 'haus', msg: 'Liftstation!' });
    }
    const u = buildLift(scene, Lf, P.a, P.b, L.kind, colliders); up.push(u); lines.push({ ...L, line: u.line, a3: P.a, b3: P.b });
  }
  return { update: (time) => { for (const u of up) u(time); }, lines };
}

// ---------- Architektur Resort Lärchenhof
const WOOD = [0x7a5233, 0x8a5e3a, 0x6b4a30], STONE = [0x8d8a84, 0x7b7872, 0x9a958d], ROOF = 0x3b3f47, SNOWC = 0xf4f8fc;
function addWin(list, w, h, x, y, z, yaw, cx, cz) { const g = new THREE.BoxGeometry(w, h, 0.12); rot(g, yaw, 0, 0, 0); g.translate(cx + x, y, cz + z); list.push(g); }
// Modernes alpines Chalet: dunkler Holzkubus auf Steinsockel, große Glasfront, auskragende Terrasse, Flachdach mit Schnee
function chaletModern(M, S, k) {
  const { x, z, yaw } = S, y0 = S.h - 0.4, w = 10 + hash1(k) * 3, d = 8 + hash1(k * 3) * 2;
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const P = (g, lx, ly, lz) => { const [px, pz] = at(lx, lz); return rot(g, yaw, px, y0 + ly, pz); };
  M.matte.push(P(boxG(w, 3.2, d, STONE[k % 3]), 0, -0.6, 0), P(boxG(w * 0.75, 3.2, d, 0x3a2a1e), -w * 0.12, 2.6, 0), P(boxG(w * 0.8, 0.4, d + 0.6, ROOF), -w * 0.12, 5.8, 0), P(boxG(w * 0.78, 0.35, d + 0.4, SNOWC), -w * 0.12, 6.2, 0));
  M.matte.push(P(boxG(w + 1.4, 0.3, 3, 0x5a3c26), 0, 2.4, d / 2 + 1.5), P(boxG(w + 1.4, 0.2, 3, SNOWC), 0, 2.7, d / 2 + 1.5));
  { const g = new THREE.BoxGeometry(w * 0.7, 2.6, 0.1); const [gx, gz] = at(-w * 0.12, d / 2 + 0.06); rot(g, yaw, gx, y0 + 4, gz); M.glass.push(g); const r = new THREE.BoxGeometry(w + 1.4, 0.9, 0.06); const [rx, rz] = at(0, d / 2 + 3); rot(r, yaw, rx, y0 + 3.1, rz); M.glass.push(r); }
  { const g = new THREE.BoxGeometry(w * 0.85, 1.6, 0.1); const [gx, gz] = at(0, d / 2 + 0.06); rot(g, yaw, gx, y0 + 0.9, gz); M.glass.push(g); }
  M.matte.push(P(boxG(0.8, 1.8, 0.8, STONE[(k + 1) % 3]), w * 0.25, 6.0, -d * 0.2));
  S.top = y0 + 6.6; S.chimney = at(w * 0.25, -d * 0.2).concat(y0 + 7.8);
}
function chalet(M, S, k) {
  if (k % 3 === 2) return chaletModern(M, S, k);
  const { x, z, yaw } = S, y0 = S.h - 0.4, w = 9 + hash1(k) * 3, d = 7 + hash1(k * 3) * 2.5, base = 2.6, up = 3 + (hash1(k * 5) > 0.5 ? 2.8 : 0);
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const P = (g, lx, ly, lz) => { const [px, pz] = at(lx, lz); return rot(g, yaw, px, y0 + ly, pz); };
  M.matte.push(P(boxG(w, base + 0.6, d, STONE[k % 3]), 0, -0.6, 0), P(boxG(w - 0.2, up, d - 0.2, WOOD[k % 3]), 0, base, 0));
  // Satteldach mit Schnee, Kamin, Balkon
  for (const sd of [-1, 1]) {
    const r = new THREE.BoxGeometry(w + 1.6, 0.35, d / 2 + 1.1); r.rotateX(sd * 0.5); M.matte.push(P(col(r, ROOF), 0, base + up + 1.15, sd * (d / 4 + 0.2)));
    const sn = new THREE.BoxGeometry(w + 1.5, 0.28, d / 2 + 0.95); sn.rotateX(sd * 0.5); M.matte.push(P(col(sn, SNOWC), 0, base + up + 1.42, sd * (d / 4 + 0.18)));
  }
  M.matte.push(P(boxG(0.9, 2.2, 0.9, STONE[(k + 1) % 3]), w * 0.28, base + up + 0.6, d * 0.12), P(boxG(w * 0.8, 0.18, 1.4, WOOD[(k + 1) % 3]), 0, base + 0.2, d / 2 + 0.7), P(boxG(w * 0.8, 0.9, 0.08, WOOD[(k + 2) % 3]), 0, base + 0.4, d / 2 + 1.35));
  for (const lx of [-w * 0.3, 0, w * 0.3]) { addWin(M.glass, 1.3, 1.3, 0, 0, 0, yaw, ...at(lx, d / 2 + 0.06), 0); M.glass[M.glass.length - 1].translate(0, y0 + base + 1.6, 0); }
  addWin(M.glass, 1.2, 1.0, 0, 0, 0, yaw, ...at(-w * 0.25, d / 2 + 0.06)); M.glass[M.glass.length - 1].translate(0, y0 + 1.0, 0);
  S.top = y0 + base + up + 2.6; S.chimney = at(w * 0.28, d * 0.12).concat(y0 + base + up + 2.8);
}
function hotel(M, S, k) {
  const { x, z, yaw } = S, y0 = S.h - 0.5, fl = S.floors ?? 3, style = S.style ?? 0, fh = 3.2, w = 22 + hash1(k) * 8, d = 13 + hash1(k * 3) * 4;
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const P = (g, lx, ly, lz) => { const [px, pz] = at(lx, lz); return rot(g, yaw, px, y0 + ly, pz); };
  M.matte.push(P(boxG(w, 4.2, d, STONE[k % 3]), 0, -1, 0));   // Natursteinsockel
  for (let f = 0; f < fl; f++) {
    // Stil 0: modern mit Holzlamellen, 1: gestaffelte Terrassen, 2: großes Chalet-Hotel
    const sh = style === 1 ? f * 2.2 : 0, ww = style === 1 ? w - f * 3 : w, dd = style === 1 ? d - f * 1.6 : d;
    M.matte.push(P(boxG(ww - 0.4, fh, dd - 0.4, style === 0 && f % 2 ? 0x6b4a30 : WOOD[(k + f) % 3]), sh * 0.3, 3.2 + f * fh, -sh * 0.4));
    M.matte.push(P(boxG(ww + 0.2, 0.22, dd + 2.2, 0xd9dde2), sh * 0.3, 3.2 + f * fh + fh - 0.1, -sh * 0.4 + 0.9));   // Balkonplatte
    const g = new THREE.BoxGeometry(ww - 1.4, fh * 0.62, 0.1); const [gx, gz] = at(sh * 0.3, -sh * 0.4 + dd / 2 - 0.15); rot(g, yaw, gx, y0 + 3.2 + f * fh + fh * 0.48, gz); M.glass.push(g);
    const r = new THREE.BoxGeometry(ww - 0.6, 0.9, 0.06); const [rx, rz] = at(sh * 0.3, -sh * 0.4 + dd / 2 + 1.9); rot(r, yaw, rx, y0 + 3.2 + f * fh + fh + 0.4, rz); M.glass.push(r);
  }
  const top = 3.2 + fl * fh;
  if (style === 2) { for (const sd of [-1, 1]) { const r = new THREE.BoxGeometry(w + 2, 0.4, d / 2 + 1.6); r.rotateX(sd * 0.42); M.matte.push(P(col(r, ROOF), 0, top + 1.5, sd * (d / 4 + 0.3))); const sn = new THREE.BoxGeometry(w + 1.9, 0.3, d / 2 + 1.4); sn.rotateX(sd * 0.42); M.matte.push(P(col(sn, SNOWC), 0, top + 1.78, sd * (d / 4 + 0.28))); } }
  else M.matte.push(P(boxG(w + 0.6, 0.5, d + 0.6, ROOF), 0, top, 0), P(boxG(w, 0.45, d, SNOWC), 0, top + 0.5, 0));
  // Natursteinpfeiler an den Ecken, Holzlamellen, Eingangsdach, Sonnenterrasse mit Glasbrüstung, Kamine
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.matte.push(P(boxG(1.2, 3.2 + fl * fh - 0.4, 1.2, STONE[(k + 2) % 3]), sx * (w / 2 - 0.4), 3.2, sz * (d / 2 - 0.4)));
  if (style === 0) for (let i = 0; i < Math.floor(w / 1.6); i++) M.matte.push(P(boxG(0.16, fl * fh - 0.6, 0.22, 0x5a3c26), -w / 2 + 1.4 + i * 1.6, 3.4, d / 2 + 0.05));
  M.matte.push(P(boxG(6, 0.35, 3.2, 0x4a3524), 0, 3.4, d / 2 + 1.6), P(boxG(6.2, 0.25, 3.4, SNOWC), 0, 3.75, d / 2 + 1.6));
  for (const sx of [-2.6, 2.6]) M.matte.push(P(boxG(0.3, 3.4, 0.3, 0x4a3524), sx, 0, d / 2 + 3));
  M.matte.push(P(boxG(w * 0.9, 0.3, 5, 0x6b4a30), 0, 2.9, -d / 2 - 2.5));
  { const g2 = new THREE.BoxGeometry(w * 0.9, 1.0, 0.06); const [gx, gz] = at(0, -d / 2 - 5); rot(g2, yaw, gx, y0 + 3.7, gz); M.glass.push(g2); }
  for (const sx of [-0.3, 0.25]) M.matte.push(P(boxG(1.1, 2.4, 1.1, STONE[k % 3]), sx * w, top + (style === 2 ? 1.4 : 0.6), d * 0.1));
  // Schriftzug
  const names = ['ALPENGLÜHN', 'BERGKRISTALL', 'SKYLODGE', 'LÄRCHENHOF', 'GIPFELSTERN'];
  S.sign = { text: names[k % names.length], pos: at(0, d / 2 + 0.3), y: y0 + top - 0.9, yaw };
  S.top = y0 + top + 2;
}
function restaurant(M, S, k) {
  const { x, z, yaw } = S, y0 = S.h - 0.4, w = 20, d = 12, c = Math.cos(yaw), s = Math.sin(yaw), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const P = (g, lx, ly, lz) => { const [px, pz] = at(lx, lz); return rot(g, yaw, px, y0 + ly, pz); };
  M.matte.push(P(boxG(w, 1.2, d + 8, STONE[k % 3]), 0, -0.8, 2), P(boxG(w, 0.5, d, 0x5d4632), 0, 4.6, 0), P(boxG(w + 2, 0.45, d + 2, ROOF), 0, 5.1, 0), P(boxG(w + 1.8, 0.4, d + 1.8, SNOWC), 0, 5.5, 0));
  const g = new THREE.BoxGeometry(w - 0.4, 4.2, d - 0.4); rot(g, yaw, ...[at(0, 0)[0], y0 + 2.5, at(0, 0)[1]]); M.glass.push(g);
  for (let i = 0; i < 5; i++) { const lx = -8 + i * 4; M.matte.push(P(boxG(0.1, 2.3, 0.1, 0xdddddd), lx, 0.4, d / 2 + 3), P(boxG(2.6, 0.12, 2.6, i % 2 ? 0xd8262e : 0xf2f2f2), lx, 2.7, d / 2 + 3), P(boxG(1.6, 0.7, 0.7, 0x6a4628), lx, 0.4, d / 2 + 3)); }
  const sign = { text: k ? 'PANORAMA 2400' : 'GIPFELSTUBE', pos: at(0, d / 2 + 0.1), y: y0 + 4.85, yaw }; S.sign = sign; S.top = y0 + 6;
}
function plaza(M, S) {
  const { x, z } = S, y0 = S.h;
  M.matte.push(boxG(3.6, 0.8, 3.6, STONE[1], x, y0 - 0.2, z), boxG(2.6, 0.3, 2.6, 0x9fc4e0, x, y0 + 0.5, z));
  // Weihnachtsbaum mit Lichtern, Bänke, eingeschneite Autos, Laternen
  const tree = new THREE.ConeGeometry(2.6, 8, 8); tree.translate(x + 7, y0 + 4.5, z - 3); M.matte.push(col(tree, 0x1e4a32));
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 2.4 - (i / 14) * 2.1, b = new THREE.SphereGeometry(0.16, 6, 4); b.translate(x + 7 + Math.cos(a) * r, y0 + 1.2 + i * 0.5, z - 3 + Math.sin(a) * r); M.lamp.push(b); }
  for (const [ox, oz, yaw, cc] of [[-9, 6, 0.2, 0x8a1f1f], [-12, 1, 0.1, 0x2b4a7a], [-10, -5, -0.15, 0x3a3a3a]]) {
    const car = merge([boxG(1.9, 0.9, 4.3, cc, 0, 0.35), boxG(1.75, 0.75, 2.2, cc, 0, 1.25, -0.2), boxG(1.95, 0.35, 4.2, SNOWC, 0, 2.0, -0.2), boxG(2.0, 0.3, 1.5, SNOWC, 0, 1.25, 1.4)]); rot(car, yaw, x + ox, y0 - 0.1, z + oz); M.matte.push(car);
  }
  for (const [ox, oz] of [[5, 8], [-5, -8], [10, 6], [-3, 10]]) { M.metal.push(boxG(0.14, 4.2, 0.14, 0x2a2e36, x + ox, y0, z + oz)); const h = new THREE.BoxGeometry(0.5, 0.4, 0.5); h.translate(x + ox, y0 + 4.3, z + oz); M.lamp.push(h); }
  LIGHTS.push({ x, y: y0 + 6, z, r: 45, c: 0xffd2a0 });
}
function buildResort(scene, colliders) {
  const M = { matte: [], glass: [], lamp: [], metal: [] }, signs = [];
  W.SITES.forEach((S, k) => {
    if (S.kind === 'chalet') chalet(M, S, k); else if (S.kind === 'hotel') hotel(M, S, k); else if (S.kind === 'restaurant') restaurant(M, S, k); else if (S.kind === 'platz') plaza(M, S); else return;
    if (S.sign) signs.push(S.sign);
    if (S.kind !== 'platz') colliders.push({ x: S.x, z: S.z, r: S.kind === 'hotel' ? 11 : S.kind === 'restaurant' ? 10 : 5.5, top: S.top ?? S.h + 8, kind: 'haus', msg: 'Hauswand!' });
  });
  // Dachhäuser der Dächer-Line: Flachdach mit Schnee ist die Landefläche, das Haus steckt im Hang
  const dp = pathById('daecher');
  dp.tables.forEach((T, k) => {
    const Q = W.pose(dp, T.t + T.T / 2), top = H(Q.x, Q.z), yaw = Q.yaw;
    const g = boxG(T.W + 0.4, T.H + 5, T.T + 3, WOOD[k % 3]); rot(g, yaw, Q.x, top - T.H - 5.15, Q.z); M.matte.push(g);
    const st = boxG(T.W + 1.2, 1.4, T.T + 3.6, STONE[k % 3]); rot(st, yaw, Q.x, top - T.H - 1.6, Q.z); M.matte.push(st);
    for (const sd of [-1, 1]) { const win = new THREE.BoxGeometry(0.1, 1.2, 1.4); const lx = sd * (T.W / 2 + 0.25); rot(win, yaw, Q.x + Math.cos(yaw) * lx, top - 1.6, Q.z - Math.sin(yaw) * lx); M.glass.push(win); }
  });
  // Fußgängerbrücke über die Dorfstraße: überdachte Holzbrücke auf Steinpfeilern, an beiden Enden Treppen zum Gehweg
  { const p = pathById('dorf'), Q = W.pose(p, 120), y = H(Q.x, Q.z) + 6.2, L = p.w * 2 + 10, nx = -Q.dz, nz = Q.dx, yawB = Math.atan2(-nz, nx);
    const deck = new THREE.BoxGeometry(L, 0.5, 3); deck.rotateY(yawB); deck.translate(Q.x, y, Q.z); M.matte.push(col(deck, 0x7a5233));
    for (const o of [-1.45, 1.45]) for (let i = 0; i <= 6; i++) { const u = -L / 2 + (i / 6) * L; M.matte.push(boxG(0.22, 2.6, 0.22, 0x5a3c26, Q.x + nx * u + Q.dx * o, y + 0.25, Q.z + nz * u + Q.dz * o)); }
    for (const sd of [-1, 1]) { const r = new THREE.BoxGeometry(L + 0.6, 0.25, 2.2); r.rotateX(sd * 0.5); r.rotateY(yawB); r.translate(Q.x + Q.dx * sd * 0.95, y + 3.2, Q.z + Q.dz * sd * 0.95); M.matte.push(col(r, ROOF)); const sn = r.clone(); sn.translate(0, 0.22, 0); M.matte.push(col(sn, SNOWC)); }
    for (const sd of [-1, 1]) {
      const ex = Q.x + nx * sd * L / 2, ez = Q.z + nz * sd * L / 2, g0 = H(ex, ez);
      M.matte.push(boxG(1.4, y - g0, 3.2, STONE[0], ex, g0, ez)); colliders.push({ x: ex, z: ez, r: 1.6, top: y, kind: 'haus' });
      const steps = Math.max(2, Math.ceil((y - g0) / 0.45));
      for (let i = 0; i < steps; i++) { const u = L / 2 + 0.7 + i * 0.55 * 1, sx = Q.x + nx * sd * u, sz = Q.z + nz * sd * u, hy = y - (i + 1) * (y - H(sx, sz)) / steps; const st2 = new THREE.BoxGeometry(0.6, 0.25, 2.2); st2.rotateY(yawB); st2.translate(sx, Math.max(hy, H(sx, sz)), sz); M.matte.push(col(st2, 0x6b4a30)); }
    }
    const gl = new THREE.BoxGeometry(L, 1.1, 0.06); gl.rotateY(yawB); for (const o of [-1.45, 1.45]) { const g2 = gl.clone(); g2.translate(Q.x + Q.dx * o, y + 0.8, Q.z + Q.dz * o); M.glass.push(g2); } }
  const out = new THREE.Group();
  if (M.matte.length) out.add(new THREE.Mesh(merge(M.matte), matte));
  if (M.metal.length) out.add(new THREE.Mesh(merge(M.metal), metal));
  if (M.glass.length) out.add(new THREE.Mesh(merge(M.glass.map((g) => g.deleteAttribute('color') || g)), glass));
  if (M.lamp.length) out.add(new THREE.Mesh(merge(M.lamp.map((g) => g.deleteAttribute('color') || g)), lamp));
  scene.add(shade(out));
  for (const S of signs) { const b = textBoard(Math.max(6, S.text.length * 0.9), 1.3, [[S.text, '#ffffff', 60]], '#3a2a1c'); b.position.set(S.pos[0], S.y, S.pos[1]); b.rotation.y = S.yaw; scene.add(b); }
  // Rauch aus Kaminen
  const smoke = [], st = tex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(235,240,248,0.7)'); g.addColorStop(1, 'rgba(235,240,248,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  for (const S of W.SITES) if (S.chimney) for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0.5 })); sp.userData = { x: S.chimney[0], y: S.chimney[2], z: S.chimney[1], ph: i / 4 }; scene.add(sp); smoke.push(sp); }
  return (time) => { for (const sp of smoke) { const u = (time * 0.18 + sp.userData.ph) % 1; sp.position.set(sp.userData.x + u * 3, sp.userData.y + u * 7, sp.userData.z + u * 1.5); const k = 1 + u * 3.5; sp.scale.set(k, k, 1); sp.material.opacity = 0.55 * (1 - u); } };
}

// ---------- Gravity Snowpark: Flutlicht, Fähnchen, Banner, Starthäuschen, Big-Air-Turm
function buildPark(scene, colliders) {
  railMeshes(scene, colliders);
  const M = { metal: [], lamp: [], matte: [] };
  for (const id of ['slopestyle', 'bigair', 'pipe']) {
    const p = pathById(id);
    for (let t = 30; t < p.len - 20; t += 70) for (const sd of [-1, 1]) {
      if ((Math.round(t / 70) + (sd > 0 ? 1 : 0)) % 2) continue;
      const Q = W.pose(p, t), off = p.w + 6, x = Q.x - Q.dz * sd * off, z = Q.z + Q.dx * sd * off, y = H(x, z);
      pisteInfo(x, -z, PI); if (PI.d < 1) continue;
      M.metal.push(boxG(0.35, 14, 0.35, 0x8a9099, x, y - 0.3, z), boxG(2.4, 0.3, 0.6, 0x5a6068, x, y + 13.6, z));
      const h = new THREE.BoxGeometry(2.2, 0.8, 0.4); h.rotateX(-0.5); h.translate(x - Q.dz * -sd * 0.4, y + 13.2, z + Q.dx * -sd * 0.4); M.lamp.push(h);
      LIGHTS.push({ x: x + Q.dz * sd * 6, y: y + 12, z: z - Q.dx * sd * 6, r: 70, c: 0xf2f4ff });
      colliders.push({ x, z, r: 0.5, top: y + 14, kind: 'pylon', msg: 'Flutlichtmast!' });
    }
    if (p.tables) for (const T of p.tables) { const Q = W.pose(p, T.t), y0 = H(Q.x, Q.z); for (const sd of [-1, 1]) { const off = T.W / 2 + 2.4, x = Q.x - Q.dz * sd * off, z = Q.z + Q.dx * sd * off, y = H(x, z); M.metal.push(boxG(0.08, 2.4, 0.08, 0x2a2e36, x, y, z)); M.matte.push(boxG(0.9, 0.6, 0.04, 0xff7a1a, x + 0.45, y + 1.7, z)); } void y0; }
  }
  // Big-Air-Turm mit Zuschauerplattform neben dem Kicker
  { const p = pathById('bigair'), T = p.tables[0], Q = W.pose(p, T.t + T.T + 10), off = p.w + 14, x = Q.x - Q.dz * off, z = Q.z + Q.dx * off, y = H(x, z);
    M.metal.push(...[[-2, -2], [2, -2], [-2, 2], [2, 2]].map(([a, b]) => boxG(0.4, 12, 0.4, 0x6a7078, x + a, y, z + b)), boxG(6, 0.4, 6, 0x5a6068, x, y + 12, z), boxG(6, 1, 0.1, 0xff7a1a, x, y + 12.4, z + 3));
    colliders.push({ x, z, r: 3.5, top: y + 13, kind: 'haus' }); }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merge(M.metal), metal), new THREE.Mesh(merge(M.matte), matte), new THREE.Mesh(merge(M.lamp.map((x) => x)), lamp));
  scene.add(shade(g));
  for (const [id, t, word, colr] of [['parkein', 70, 'GRAVITY SNOWPARK', '#ff7a1a'], ['pipe', 40, 'SUPERPIPE', '#15161a'], ['bigair', 150, 'BIG AIR', '#d8262e']]) {
    const p = pathById(id), Q = W.pose(p, t), a = arch(word, colr), sx = (p.w * 2 + 6) / 18; a.position.set(Q.x, H(Q.x, Q.z) - 0.2, Q.z); a.rotation.y = Q.yaw; a.scale.set(sx, 1, 1); scene.add(a);
    for (const sd of [-1, 1]) colliders.push({ x: Q.x - Q.dz * sd * 9 * sx, z: Q.z + Q.dx * sd * 9 * sx, r: 0.5, top: H(Q.x, Q.z) + 6.5, kind: 'schild' });
  }
}
const PI = { d: 0, du: 0, w: 0, p: null, t: 0 };

// ---------- Ice Kingdom: Séracs, Eisbrücken, gefrorene Wasserfälle, Forschungsstation
// Gitterfläche aus Spalten × Zeilen (flach schattiert, Farbe je Dreieck)
function gridMesh(nc, nr, P, C) {
  const pos = [], cl = [], v = [], cc = new THREE.Color();
  const pt = (c, r) => P(c, r);
  for (let c = 0; c < nc - 1; c++) for (let r = 0; r < nr - 1; r++) {
    const a = pt(c, r), b = pt(c + 1, r), d = pt(c, r + 1), e = pt(c + 1, r + 1); if (!a || !b || !d || !e) continue;
    C(c, r, cc);
    for (const q of [a, d, b, b, d, e]) { pos.push(q[0], q[1], q[2]); cl.push(cc.r, cc.g, cc.b); }
  }
  void v; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.computeVertexNormals(); return g;
}
// Eisfarben: tiefes Blau unten, Türkis, helle Schichtbänder, Schnee oben
const ICE = { deep: new THREE.Color(0x24679c), blue: new THREE.Color(0x3a8fc0), turq: new THREE.Color(0x63c2da), pale: new THREE.Color(0xa9e0ec), band: new THREE.Color(0xdcecf2), snow: new THREE.Color(0xf2f7fb), dirt: new THREE.Color(0x8ea3ae) };
function iceLayer(band, out) {
  const b = band - Math.floor(band), k = Math.floor(band);
  if (b < 0.1) return out.copy(k % 3 === 1 ? ICE.dirt : ICE.band);
  return out.copy(k < 1 ? ICE.deep : k < 2 ? ICE.blue : k % 2 ? ICE.turq : ICE.pale).lerp(ICE.band, b > 0.85 ? 0.35 : 0);
}
// Gletscherwand entlang einer Route: geschichtete Eismasse vom Pistenrand bis zur Kante, Bruchspalten, überhängende Wächte
function iceWall(p, sd, t0, t1, seed) {
  const step = 4, nc = Math.floor((t1 - t0) / step) + 1, F = [0, 0.1, 0.22, 0.36, 0.5, 0.64, 0.78, 0.9, 1], nr = F.length + 2, Q = {};
  const cols = [];
  for (let c = 0; c < nc; c++) {
    const t = t0 + c * step; W.pose(p, t, Q); const lx = -Q.dz * sd, lz = Q.dx * sd;
    const ph = t / 17 + fbm1(t / 40 + seed) * 1.6, fc = ph - Math.floor(ph), rec = fc < 0.12 ? Math.sin(Math.PI * fc / 0.12) * 2.2 : 0;
    const col = []; let top = 0;
    for (let r = 0; r < F.length; r++) {
      const f = F[r], o = p.w + 0.25 + f * 9.4 + (fbm2(t / 7 + seed, f * 4) - 0.5) * 1.3 * f + rec * (0.25 + 0.75 * f), y = H(Q.x + lx * o, Q.z + lz * o) + 0.05;
      const oi = o - 0.5 * f; col.push([Q.x + lx * oi, y, Q.z + lz * oi]); top = y;
    }
    const lip = p.w + 8.4 + (fbm1(t / 9 + seed) - 0.5) * 1.6; col.push([Q.x + lx * lip, top + 1.3, Q.z + lz * lip]);
    const cap = p.w + 13; col.push([Q.x + lx * cap, H(Q.x + lx * cap, Q.z + lz * cap) + 0.3, Q.z + lz * cap]);
    cols.push(col);
  }
  return gridMesh(nc, nr, (c, r) => cols[c][r], (c, r, o) => { if (r >= F.length - 1) return o.copy(ICE.snow); const t = t0 + c * step; iceLayer(r * 0.62 + fbm1(t / 30 + seed) * 1.4, o); });
}
// Natürliche Eisbrücke: dicker, unregelmäßiger Bogen mit Schneeauflage und Eiszapfen
function iceBridge(span, Hh, seed) {
  // Querschnitt: Unterkante, ausgebauchte Flanke, Schneeauflage, andere Flanke; Bogen an den Füßen dicker und breiter
  const n = 22, prof = [[-0.7, 0], [-1.15, 0.45], [-0.8, 1], [0, 1.12], [0.8, 1], [1.15, 0.45], [0.7, 0]], parts = [];
  const pt = (k, j) => {
    const a = Math.PI * k / n, x = -Math.cos(a) * span / 2, crown = Math.sin(a), th = 2.6 + (1 - crown) ** 2 * 6, wd = 3.0 + (1 - crown) ** 2 * 3.5;
    const [u, v] = prof[j % prof.length], jit = fbm2(k * 0.9 + seed, j * 1.7) - 0.5;
    return [x + jit * 0.8, crown * Hh - 1.5 + v * th + jit * 0.9, u * wd * (1 + jit * 0.25)];
  };
  parts.push(gridMesh(n + 1, prof.length + 1, pt, (k, j, o) => { if (j === 2 || j === 3) return o.copy(ICE.snow); if (j === 6) return o.copy(ICE.deep); iceLayer(1.2 + j * 0.3 + fbm1(k * 0.45 + seed) * 1.6, o); }));
  for (let i = 0; i < 12; i++) { const k = 5 + Math.floor(hash1(seed + i) * (n - 10)), a = Math.PI * k / n, x = -Math.cos(a) * span / 2, y = Math.sin(a) * Hh - 1.6, h = 1.2 + hash1(seed * 3 + i) * 3.2, c = new THREE.ConeGeometry(0.25 + hash1(i) * 0.3, h, 5); c.rotateX(Math.PI); c.translate(x, y - h / 2, (hash1(seed * 7 + i) - 0.5) * 4); parts.push(col(c, 0xbfe9f3)); }
  return merge(parts);
}
// Gefrorener Wasserfall: Vorhang aus Eissäulen unter einem Eiswulst, unten ein Kegel aus Bruch-Eis
function icefall(x, z, y, k, yaw) {
  const parts = [];
  for (let i = 0; i < 13; i++) {
    const u = (i - 6) * 0.95, h = 7 + hash1(k * 7 + i) * 13 * (1 - Math.abs(u) / 9), r = 0.45 + hash1(k * 3 + i) * 0.75, g = new THREE.CylinderGeometry(r * 0.25, r, h, 6);
    g.rotateX(Math.PI); g.translate(u, 19 - h / 2, (hash1(i + k) - 0.5) * 0.9); parts.push(col(g, i % 3 ? 0xbfeaf4 : 0x86cde3));
  }
  const cap = new THREE.IcosahedronGeometry(1, 1); cap.scale(7.5, 2.6, 2.4); cap.translate(0, 19.5, 0); parts.push(col(cap, 0xdff2f8));
  const base = new THREE.ConeGeometry(5.5, 4.5, 7); base.translate(0, 2.2, 0.6); parts.push(col(base, 0xcdeef6));
  const g = merge(parts); g.rotateY(yaw); g.translate(x, y, z); return g;
}
// Eisbruch: die Geländestufen bekommen Eiswände (Bänder, Spalten), oben liegt Schnee; dazu wenige große Tafel-Séracs
function iceStepFaces(colliders) {
  const L = [], xs = [];
  for (let x = -1400; x <= -840; x += 6) xs.push(x);
  for (let k = -6; k <= 7; k++) {
    const sf = (x) => W.FALL.s0 + W.FALL.L * (k + 0.875 - 0.6 * fbm1(x / 70 + 3));
    const cols = xs.map((x) => { const s = sf(x), d = H(x, -(s - 9)) - H(x, -(s + 9)); if (d < 7) return null; const c = []; for (let r = 0; r <= 6; r++) { const ss = s - 9 + r * 3, y = H(x, -ss); c.push([x + (fbm2(x / 8, r + k) - 0.5) * 1.2, y + 0.15, -(ss + 0.45 + (r > 0 && r < 6 ? (fbm2(x / 6 + k, r) - 0.4) * 1.4 : 0))]); } return c; });
    L.push(gridMesh(xs.length, 7, (c, r) => cols[c] && cols[c + 0] ? cols[c][r] : null, (c, r, o) => { if (r === 0) return o.copy(ICE.snow); iceLayer((6 - r) * 0.55 + fbm1(xs[c] / 40 + k) * 1.2, o); }));
    // Tafel-Séracs an der Abbruchkante
    for (let i = 0; i < 4; i++) {
      const x = -1340 + hash1(k * 31 + i) * 440, s = sf(x) - 14 - hash1(k * 7 + i) * 8; pisteInfo(x, s, PI); if (PI.d < 20) continue;
      const d = H(x, -(s + 5)) - H(x, -(s + 23)); if (d < 9) continue;
      const w = 12 + hash1(k + i * 5) * 10, h = 9 + hash1(k * 3 + i) * 9, g = new THREE.BoxGeometry(w, h, w * 0.85, 3, 3, 3), p = g.attributes.position;
      for (let j = 0; j < p.count; j++) { const px = p.getX(j), py = p.getY(j), pz = p.getZ(j); p.setXYZ(j, px * (1 + (fbm2(px / 3 + k, pz / 3) - 0.5) * 0.3), py + (py > 0 ? (fbm2(px / 4, pz / 4 + i) - 0.5) * 1.6 : 0), pz * (1 + (fbm2(pz / 3, py / 3 + i) - 0.5) * 0.35)); }
      const ng = g.toNonIndexed(); ng.computeVertexNormals(); const q = ng.attributes.position, c = new Float32Array(q.count * 3), tc = new THREE.Color();
      for (let j = 0; j < q.count; j += 3) { const N = ng.attributes.normal, ny = N.getY(j); if (ny > 0.55) tc.copy(ICE.snow); else tc.copy(ICE.turq).lerp(ICE.pale, 0.45 + 0.35 * N.getX(j)).lerp(ICE.blue, Math.max(0, -N.getZ(j)) * 0.35); for (let m = 0; m < 3; m++) c.set([tc.r, tc.g, tc.b], (j + m) * 3); }
      ng.setAttribute('color', new THREE.BufferAttribute(c, 3)); ng.rotateY((hash1(k * 11 + i) - 0.5) * 0.6); ng.translate(x, H(x, -s) + h / 2 - 1.2, -s); L.push(ng);
      colliders.push({ x, z: -s, r: w * 0.45, top: H(x, -s) + h, kind: 'rock', msg: 'Eisblock!' });
    }
  }
  return L;
}
function buildIce(scene, colliders) {
  // Keine verstreuten Kristalle: zusammenhängende Gletscherwände, Eisbruch-Stufen, Eisbrücken, gefrorene Wasserfälle
  const L = iceStepFaces(colliders);
  const sp = pathById('schlucht');
  for (const sd of [-1, 1]) L.push(iceWall(sp, sd, 30, sp.len - 30, sd > 0 ? 3 : 11));
  for (const [t, Hh] of [[420, 21], [820, 24]]) { const Q = W.pose(sp, t), span = sp.w * 2 + 16, g = iceBridge(span, Hh, t); g.rotateY(Q.yaw); g.translate(Q.x, H(Q.x, Q.z), Q.z); L.push(g); for (const sd of [-1, 1]) colliders.push({ x: Q.x - Q.dz * sd * (span / 2 - 1), z: Q.z + Q.dx * sd * (span / 2 - 1), r: 3.5, top: H(Q.x, Q.z) + 9, kind: 'rock', msg: 'Eisbrücke!' }); }
  for (const [t, sd] of [[260, 1], [600, -1], [1000, 1]]) { const Q = W.pose(sp, t), off = sp.w + 3.2, x = Q.x - Q.dz * sd * off, z = Q.z + Q.dx * sd * off; L.push(icefall(x, z, H(x, z) - 0.5, t, Q.yaw + Math.PI / 2)); }
  scene.add(shade(new THREE.Mesh(merge(L), iceMat)));
  // Forschungsstation: Container, Antenne, Kuppel, Solarpaneele
  const S = W.SITES.find((o) => o.kind === 'forschung'), y = S.h - 0.3, P = [];
  P.push(boxG(9, 3, 3.4, 0xd8262e, S.x, y, S.z), boxG(9, 3, 3.4, 0xe8e8e8, S.x, y, S.z + 3.6), boxG(3.4, 3, 6, 0xd8262e, S.x - 6, y, S.z + 1.8), boxG(9.2, 0.3, 7.2, SNOWC, S.x, y + 3, S.z + 1.8));
  P.push(boxG(0.25, 16, 0.25, 0xdddddd, S.x + 7, y, S.z - 3), boxG(1.6, 0.1, 1.6, 0xd8262e, S.x + 7, y + 10, S.z - 3), boxG(1.2, 0.1, 1.2, 0xd8262e, S.x + 7, y + 14, S.z - 3));
  for (let i = 0; i < 4; i++) { const g = new THREE.BoxGeometry(2.2, 0.08, 1.4); g.rotateX(-0.6); g.translate(S.x - 3 + i * 2.4, y + 1.2, S.z - 4); P.push(col(g, 0x1d2b44)); }
  const dome = new THREE.SphereGeometry(2.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); dome.translate(S.x + 2, y + 3.2, S.z + 1.8); P.push(col(dome, 0xf2f2f2));
  scene.add(shade(new THREE.Mesh(merge(P), matte))); colliders.push({ x: S.x, z: S.z + 1.8, r: 6, top: y + 5, kind: 'haus' });
  const sign = textBoard(9, 1.3, [['FORSCHUNGSSTATION', '#ffffff', 50]], '#d8262e'); sign.position.set(S.x, y + 2.2, S.z - 1.8); scene.add(sign);
}

// ---------- The Dam
function buildDam(scene, colliders) {
  const M = { matte: [], metal: [], lamp: [] }, D = W.DAM;
  // Brüstung, Lampen und Pfeiler entlang der Krone
  for (let a = D.a0 + 0.02; a < D.a1 - 0.02; a += 0.012) {
    const cr = W.damCrest(a), a2 = a + 0.012;
    for (const off of [-D.half + 0.3, D.half - 0.3]) {
      const x0 = D.cx + Math.cos(a) * (D.R + off), z0 = -(D.cs + Math.sin(a) * (D.R + off)), x1 = D.cx + Math.cos(a2) * (D.R + off), z1 = -(D.cs + Math.sin(a2) * (D.R + off)), L = Math.hypot(x1 - x0, z1 - z0);
      if (H(x0, z0) < cr - 1.5) continue;
      const g = new THREE.BoxGeometry(L + 0.05, 1.1, 0.45); g.rotateY(Math.atan2(-(z1 - z0), x1 - x0)); g.translate((x0 + x1) / 2, cr + 0.55, (z0 + z1) / 2); M.matte.push(col(g, 0xb3b7bd));
    }
    if (Math.round((a - D.a0) / 0.012) % 16 === 0) LIGHTS.push({ x: D.cx + Math.cos(a) * D.R, y: cr + 5, z: -(D.cs + Math.sin(a) * D.R), r: 40, c: 0xffe0b0 });
    if (Math.round((a - D.a0) / 0.012) % 4 === 0) { const x = D.cx + Math.cos(a) * (D.R - D.half + 0.8), z = -(D.cs + Math.sin(a) * (D.R - D.half + 0.8)); M.metal.push(boxG(0.14, 5, 0.14, 0x3a3f48, x, cr, z)); const l = new THREE.BoxGeometry(0.6, 0.25, 0.4); l.translate(x, cr + 5, z); M.lamp.push(l); colliders.push({ x, z, r: 0.25, top: cr + 5, kind: 'pylon', msg: 'Laterne!' }); }
  }
  // Luftseite als eigene Betonhaut: Blöcke von je ~9 m Breite mit leicht wechselndem Farbton, dunkle Blockfugen,
  // waagerechte Betonierfugen alle 3 m, Kalkfahnen unter den Entwässerungen; dazu Grundablässe mit gefrorenem Abfluss
  { const da = 0.0125, nc = Math.floor((D.a1 - D.a0 - 0.04) / da) + 1, nr = 26, cols = [], cc = [0xb3b7bd, 0xaaaeb5, 0xb9bdc3, 0xa4a9b0].map((c) => new THREE.Color(c)), joint = new THREE.Color(0x7e838b), lift = new THREE.Color(0x9a9fa6), drip = new THREE.Color(0xc9ccd0), tc = new THREE.Color();
    for (let c = 0; c < nc; c++) {
      const a = D.a0 + 0.02 + c * da, cr = W.damCrest(a), col0 = [];
      for (let r = 0; r < nr; r++) { const y = cr - 0.2 - r * 3, rho = D.R - D.half - (cr - y) / 1.6 - 0.25, x = D.cx + Math.cos(a) * rho, z = -(D.cs + Math.sin(a) * rho); col0.push(H(x, z) > y + 1.2 && r > 0 ? null : [x, Math.max(y, H(x, z) - 0.6), z]); }
      cols.push(col0);
    }
    for (let c = 0; c < nc; c++) for (let r = 1; r < nr; r++) if (!cols[c][r] && cols[c][r - 1]) { const p = cols[c][r - 1]; cols[c][r] = [p[0], p[1] - 3, p[2]]; break; }
    const face = gridMesh(nc, nr, (c, r) => cols[c][r], (c, r, o) => { const blk = Math.floor(c / 4); if (c % 4 === 0) return o.copy(joint); o.copy(cc[(blk * 7 + 3) % 4]); if (r % 1 === 0 && hash1(c * 13 + r) < 0.12) o.lerp(lift, 0.6); if (c % 4 === 2 && hash1(blk * 5) > 0.45 && r < 8) o.lerp(drip, 0.5); return tc.copy(o) && o; });
    M.matte.push(face);
    for (const a of [-1.62, -1.48, -1.34]) { const cr = W.damCrest(a), y = cr - 30, rho = D.R - D.half - 30 / 1.6 - 0.6, x = D.cx + Math.cos(a) * rho, z = -(D.cs + Math.sin(a) * rho);
      const o = new THREE.BoxGeometry(3.2, 3.2, 1.2); o.rotateY(-a + Math.PI / 2); o.translate(x, y, z); M.matte.push(col(o, 0x2a2e36));
      const lip = new THREE.BoxGeometry(4.4, 0.6, 2.6); lip.rotateY(-a + Math.PI / 2); lip.translate(x - Math.cos(a) * 1.2, y - 1.9, z + Math.sin(a) * 1.2); M.matte.push(col(lip, 0x9a9fa6));
      for (let i = 0; i < 7; i++) { const h = 4 + hash1(i * 3 + a * 100) * 9, cg = new THREE.ConeGeometry(0.28 + hash1(i + a) * 0.3, h, 5); cg.rotateX(Math.PI); const u = (i - 3) * 0.55; cg.translate(x - Math.cos(a) * 1.6 - Math.sin(a) * u, y - 2.2 - h / 2, z + Math.sin(a) * 1.6 - Math.cos(a) * u); M.matte.push(col(cg, 0xcfeaf3)); } }
  }
  for (const a of [-1.85, -1.3]) { const x = D.cx + Math.cos(a) * (D.R + 16), z = -(D.cs + Math.sin(a) * (D.R + 16)), y = W.WL_DAM - 2; M.matte.push(boxG(7, W.damCrest(a) - y + 6, 7, 0xa7abb1, x, y, z), boxG(8, 0.6, 8, 0x5a6068, x, W.damCrest(a) + 4, z), boxG(2, 2.2, 0.2, 0x2a2e36, x, W.damCrest(a) + 1, z + 3.6)); colliders.push({ x, z, r: 4.5, top: W.damCrest(a) + 6, kind: 'haus' }); }
  // Stausee mit Eisrand, Fluss
  // Seefläche: Ellipse, an der Mauer abgeschnitten (sonst hinge Wasser über dem Tal unterhalb)
  { const pos = [W.LAKE.x, W.WL_DAM, -W.LAKE.s], idx = [], N = 96;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2; let x = W.LAKE.x + Math.cos(a) * W.LAKE.rx * 1.02, s = W.LAKE.s + Math.sin(a) * W.LAKE.rs * 1.02;
      const dx = x - D.cx, ds = s - D.cs, rho = Math.hypot(dx, ds); if (rho < D.R + D.half - 0.5) { const k = (D.R + D.half - 0.5) / rho; x = D.cx + dx * k; s = D.cs + ds * k; }
      pos.push(x, W.WL_DAM, -s); if (i) idx.push(0, i, i + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const lk = new THREE.Mesh(g, water); lk.receiveShadow = true; scene.add(lk); }
  // Eisrand am Ufer: dünner heller Streifen, nur dort, wo das Ufer nicht die Mauer ist
  { const rim = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.0, 96, 1, Math.PI * 1.08, Math.PI * 1.84), new THREE.MeshStandardMaterial({ color: 0xe8f1f8, roughness: 0.7, transparent: true, opacity: 0.85 })); rim.rotation.x = -Math.PI / 2; rim.scale.set(W.LAKE.rx * 1.02, W.LAKE.rs * 1.02, 1); rim.position.set(W.LAKE.x, W.WL_DAM + 0.04, -W.LAKE.s); scene.add(rim); }
  for (let gz = -W.LAKE.rs; gz <= W.LAKE.rs; gz += 9) for (let gx = -W.LAKE.rx; gx <= W.LAKE.rx; gx += 9) if (Math.hypot(gx / W.LAKE.rx, gz / W.LAKE.rs) < 0.9) { const x = W.LAKE.x + gx, z = -(W.LAKE.s + gz); if (H(x, z) < W.WL_DAM - 0.5) colliders.push({ x, z, r: 6, top: W.WL_DAM + 1, kind: 'wasser', msg: 'Ins Wasser!' }); }
  { const pos = [], idx = []; let n = 0;
    for (let i = 0; i < W.RIVER.length - 1; i++) {
      const [ax, as] = W.RIVER[i], [bx, bs] = W.RIVER[i + 1], L = Math.hypot(bx - ax, bs - as), steps = Math.ceil(L / 4);
      for (let k = 0; k < steps; k++) { const t = k / steps, x = ax + (bx - ax) * t, s = as + (bs - as) * t, nx = -(bs - as) / L, ns = (bx - ax) / L, y = H(x, -s) + 0.7;
        pos.push(x + nx * 4, y, -(s + ns * 4), x - nx * 4, y, -(s - ns * 4)); if (n) idx.push((n - 1) * 2, n * 2, (n - 1) * 2 + 1, (n - 1) * 2 + 1, n * 2, n * 2 + 1); n++; }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, river)); }
  // Kraftwerk am Mauerfuß: Halle, Schaltwerk, Leuchten
  for (const S of W.SITES.filter((o) => o.kind === 'kraftwerk' || o.kind === 'schalt')) {
    const big = S.kind === 'kraftwerk', w = big ? 26 : 12, d = big ? 14 : 8, hh = big ? 11 : 5, y = S.h - 0.3, c = Math.cos(S.yaw), s = Math.sin(S.yaw);
    const g = merge([boxG(w, hh, d, 0xa7abb1), boxG(w + 0.6, 0.5, d + 0.6, 0x5a6068, 0, hh), boxG(w, 0.4, d, SNOWC, 0, hh + 0.5), ...(big ? [boxG(w * 0.8, 1.4, 0.1, 0x2a2e36, 0, hh - 2.2, d / 2 + 0.05)] : [])]); rot(g, S.yaw, S.x, y, S.z); M.matte.push(g);
    if (big) LIGHTS.push({ x: S.x + Math.sin(S.yaw) * 16, y: y + 9, z: S.z + Math.cos(S.yaw) * 16, r: 60, c: 0xffe2b0 });
    if (big) for (let i = 0; i < 6; i++) { const wn = new THREE.BoxGeometry(2.2, 3.2, 0.1); rot(wn, S.yaw, S.x + (-w / 2 + 2.5 + i * 4.2) * c + (d / 2 + 0.06) * s, y + 4.5, S.z - (-w / 2 + 2.5 + i * 4.2) * s + (d / 2 + 0.06) * c); M.lamp.push(wn); }
    if (!big) for (let i = 0; i < 4; i++) M.metal.push(boxG(0.3, 6, 0.3, 0x6a7078, S.x + (i - 1.5) * 2.5, y + 5, S.z + 3), boxG(2.2, 0.2, 0.2, 0x6a7078, S.x + (i - 1.5) * 2.5, y + 10.5, S.z + 3));
    colliders.push({ x: S.x, z: S.z, r: big ? 13 : 7, top: y + hh + 1, kind: 'haus', msg: 'Kraftwerk!' });
  }
  { const S = W.SITES.find((o) => o.kind === 'kraftwerk'); const b = textBoard(14, 1.6, [['KRAFTWERK STAUSEE', '#ffffff', 52]], '#1d2b44'); b.position.set(S.x + Math.sin(S.yaw) * 7.2, S.h + 9.4, S.z + Math.cos(S.yaw) * 7.2); b.rotation.y = S.yaw; scene.add(b); }
  // Lawinengalerie am Kraftwerksweg: Dach auf Pfeilern zur Talseite, Wand zum Berg
  { const p = pathById('kraftwerk'), [t0, t1] = p.gallery;
    for (let t = t0; t < t1; t += 6) {
      const Q = W.pose(p, t), Q2 = W.pose(p, t + 6), y = H(Q.x, Q.z), w = p.w + 0.8, yaw = Math.atan2(Q2.x - Q.x, Q2.z - Q.z);
      const roof = new THREE.BoxGeometry(w * 2 + 1.2, 0.8, 6.2); rot(roof, yaw, (Q.x + Q2.x) / 2, y + 5.6, (Q.z + Q2.z) / 2); M.matte.push(col(roof, 0x9a9fa6));
      const sn = new THREE.BoxGeometry(w * 2 + 1.4, 0.5, 6.2); rot(sn, yaw, (Q.x + Q2.x) / 2, y + 6.25, (Q.z + Q2.z) / 2); M.matte.push(col(sn, SNOWC));
      for (const sd of [-1, 1]) {
        const x = Q.x - Q.dz * sd * w, z = Q.z + Q.dx * sd * w, side = sd * (H(Q.x - Q.dz * 25, Q.z + Q.dx * 25) > H(Q.x + Q.dz * 25, Q.z - Q.dx * 25) ? 1 : -1);
        const g = side > 0 ? new THREE.BoxGeometry(0.6, 5.6, 6.1) : new THREE.BoxGeometry(0.7, 5.6, 0.7); rot(g, yaw, x, y + 2.8 - 0.2, z); M.matte.push(col(g, 0x8f949b));
        colliders.push({ x, z, r: 0.6, top: y + 6, kind: 'haus', msg: 'Galerie!' });
      }
      if (Math.round(t / 6) % 3 === 0) { const l = new THREE.BoxGeometry(0.5, 0.15, 0.5); l.translate(Q.x, y + 5.1, Q.z); M.lamp.push(l); }
    } }
  // Druckleitung: zwei Rohre neben der Route Druckleitung, vom Sattel ins Tal, auf Sockeln
  { const p = pathById('druck'), t0 = W.pose(p, 0) && 1040, t1 = Math.min(p.len - 120, 1560);
    for (let t = t0; t < t1; t += 8) {
      const Q = W.pose(p, t), Q2 = W.pose(p, t + 8), off = p.w + 5;
      for (const o of [0, 2.2]) {
        const x0 = Q.x - Q.dz * (off + o), z0 = Q.z + Q.dx * (off + o), x1 = Q2.x - Q2.dz * (off + o), z1 = Q2.z + Q2.dx * (off + o), y0 = H(x0, z0) + 1.3, y1 = H(x1, z1) + 1.3;
        const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), c = new THREE.CylinderGeometry(0.75, 0.75, L + 0.1, 10); c.rotateX(Math.PI / 2);
        c.applyMatrix4(new THREE.Matrix4().lookAt(new THREE.Vector3(x1, y1, z1), new THREE.Vector3(x0, y0, z0), new THREE.Vector3(0, 1, 0))); c.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); M.metal.push(col(c, 0x4a5563));
        if (Math.round(t / 8) % 2 === 0) M.matte.push(boxG(1.8, 1.2, 1.2, 0xa7abb1, x0, H(x0, z0) - 0.2, z0));
        colliders.push({ x: x0, z: z0, r: 1.1, top: y0 + 1, kind: 'haus', msg: 'Druckrohr!' });
      }
    } }
  // Strommasten vom Kraftwerk talwärts und hinüber zum Resort
  { const S = W.SITES.find((o) => o.kind === 'kraftwerk'), pts = [[S.x + 20, -S.z], [1060, 2080], [1080, 2380], [980, 2600], [760, 2440], [560, 2300], [380, 2160], [220, 2040], [180, 1900]], tops = [];
    for (let i = 0; i < pts.length; i++) {
      const [x, s] = pts[i], z = -s, y = H(x, z); pisteInfo(x, s, PI); const ok = PI.d > 6;
      const tw = merge([boxG(0.4, 24, 0.4, 0x6a7078, -1.4, 0, -1.4), boxG(0.4, 24, 0.4, 0x6a7078, 1.4, 0, -1.4), boxG(0.4, 24, 0.4, 0x6a7078, -1.4, 0, 1.4), boxG(0.4, 24, 0.4, 0x6a7078, 1.4, 0, 1.4), boxG(9, 0.4, 0.5, 0x5a6068, 0, 22), boxG(6, 0.4, 0.5, 0x5a6068, 0, 18)]);
      if (ok) { tw.translate(x, y, z); M.metal.push(tw); colliders.push({ x, z, r: 2.4, top: y + 24, kind: 'pylon', msg: 'Strommast!' }); tops.push(new THREE.Vector3(x, y + 22, z)); }
    }
    const segs = []; for (let i = 0; i < tops.length - 1; i++) for (const o of [-4, 0, 4]) { const A = tops[i], B = tops[i + 1]; for (let k = 0; k < 10; k++) { const f0 = k / 10, f1 = (k + 1) / 10, sag = (f) => Math.sin(Math.PI * f) * 4; segs.push(new THREE.Vector3(A.x + (B.x - A.x) * f0 + o, A.y + (B.y - A.y) * f0 - sag(f0), A.z + (B.z - A.z) * f0), new THREE.Vector3(A.x + (B.x - A.x) * f1 + o, A.y + (B.y - A.y) * f1 - sag(f1), A.z + (B.z - A.z) * f1)); } }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segs), new THREE.LineBasicMaterial({ color: 0x23272e }))); }
  // Technische Brücken: wo Routen den Fluss queren
  for (const p of W.PATHS.filter((o) => o.region === 'dam')) {
    let inside = false, t0 = 0;
    for (let t = 0; t <= p.len; t += 2) {
      const Q = W.pose(p, t), S = W.surface(Q.x, Q.z, SF), on = S.river < 11;
      if (on && !inside) { inside = true; t0 = t; } else if (!on && inside) { inside = false; bridge(M, p, t0 - 8, t + 8); }
    }
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merge(M.matte), matte), new THREE.Mesh(merge(M.metal), metal), new THREE.Mesh(merge(M.lamp.map((x) => x.deleteAttribute('color') || x)), lamp));
  scene.add(shade(g));
}
const SF = {};
function bridge(M, p, t0, t1) {
  for (let t = t0; t < t1; t += 4) {
    const Q = W.pose(p, t), Q2 = W.pose(p, t + 4), y = H(Q.x, Q.z), yaw = Math.atan2(Q2.x - Q.x, Q2.z - Q.z), w = p.w;
    const deck = new THREE.BoxGeometry(w * 2 + 1, 0.9, 4.1); rot(deck, yaw, (Q.x + Q2.x) / 2, y - 0.85, (Q.z + Q2.z) / 2); M.matte.push(col(deck, 0x9a9fa6));
    for (const sd of [-1, 1]) { const x = Q.x - Q.dz * sd * (w + 0.4), z = Q.z + Q.dx * sd * (w + 0.4); const r = new THREE.BoxGeometry(0.12, 1.1, 4.0); rot(r, yaw, x, y + 0.1, z); M.metal.push(col(r, 0x5a6068)); }
  }
}

// ---------- Wegweiser und Tore an Gebietsgrenzen
function buildSigns(scene, colliders) {
  const sp = (p, t, list) => { const Q = W.pose(p, t), g = signpost(list); g.position.set(Q.x, H(Q.x, Q.z), Q.z); g.rotation.y = Q.yaw; scene.add(g); colliders.push({ x: Q.x, z: Q.z, r: 0.3, top: H(Q.x, Q.z) + 3.5, kind: 'schild' }); };
  const g = pathById('gipfel');
  sp(g, 175, [['Gletscherpass', '#1f5fd6', -1], ['Panorama', '#1f5fd6', 0], ['Gratabfahrt', '#d8262e', 0], ['Ostflanke', '#d8262e', 1]]);
  sp(pathById('panorama'), 770, [['Gravity Snowpark', '#ff7a1a', 1]]);
  sp(pathById('eisfeld'), 6, [['Eisschlucht', '#d8262e', -1], ['Eisfeld', '#1f5fd6', 1]]);
  sp(pathById('ufer'), 6, [['Druckleitung', '#d8262e', -1], ['Uferstraße', '#1f5fd6', 1]]);
  for (const [id, t, word, c] of [['gipfel', 30, 'SKY RESORT', '#1d2b44'], ['pass', 990, 'ICE KINGDOM', '#2f80b8'], ['ostflanke', 1150, 'THE DAM', '#3a3f48']]) {
    const p = pathById(id), Q = W.pose(p, t), a = arch(word, c), sx = (p.w * 2 + 4) / 18; a.position.set(Q.x, H(Q.x, Q.z) - 0.2, Q.z); a.rotation.y = Q.yaw; a.scale.set(sx, 1, 1); scene.add(a);
    for (const sd of [-1, 1]) colliders.push({ x: Q.x - Q.dz * sd * 9 * sx, z: Q.z + Q.dx * sd * 9 * sx, r: 0.5, top: H(Q.x, Q.z) + 6.5, kind: 'schild' });
  }
}

export function createScenery(scene) {
  const colliders = [], ups = [];
  const rng = buildRanges(scene); ups.push((dt) => rng.update(dt));
  const lifts = buildLifts(scene, colliders);
  const smoke = buildResort(scene, colliders);
  buildPark(scene, colliders);
  buildIce(scene, colliders);
  buildDam(scene, colliders);
  buildSigns(scene, colliders);
  void fbm1;
  return { colliders, lifts: lifts.lines, update(dt, time) { rng.update(dt); lifts.update(time); smoke(time); } };
}
