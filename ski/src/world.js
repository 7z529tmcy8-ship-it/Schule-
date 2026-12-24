// Gelände-Stücke (Chunks) mit Wald, Felsen und Markierungen, dazu ein grobes Fern-Gelände für die Weitsicht.
// Die Berechnung (chunkgen.js) läuft in einem Web Worker; hier entstehen nur noch die Meshes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { THEME } from './theme.js';
import { MAP, SAHARA, WELT } from './map.js';
import { sandRipples } from './sandtex.js';
import { CH, SEG, computeChunk, computeFar } from './chunkgen.js';
export { CH, SEG };

// ---------- Materialien
export const sunDir = new THREE.Vector3(...THEME.sun).normalize();
const uni = { uSun: { value: sunDir }, uSand: { value: THEME.sand ? 1 : 0 }, uWelt: { value: WELT ? 1 : 0 }, uRip: { value: THEME.sand ? (() => { const t = sandRipples(512).normal; t.anisotropy = 1; t.minFilter = THREE.LinearMipmapNearestFilter; return t; })() : null } };   // ohne anisotrope Filterung (in Software-Messung sehr teuer)
export const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
terrainMat.onBeforeCompile = (sh) => {
  sh.uniforms.uSun = uni.uSun; sh.uniforms.uSand = uni.uSand; sh.uniforms.uWelt = uni.uWelt; sh.uniforms.uRip = uni.uRip;
  // Sand (v2): großräumige Rauschwerte pro Vertex (Verschiebung der Rippelkarte gegen Kachelung, fleckige Stärke)
  const VN = 'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }';
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPiste;\nvarying float vPiste;\nvarying vec3 vWPos;\nvarying vec3 vWN;\nvarying vec3 vSandW;\nuniform float uSand;\n' + VN)
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPiste = aPiste;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);\nvSandW = uSand > 0.5 ? vec3(vn2(vWPos.xz * 0.013) * 1.7, vn2(vWPos.xz * 0.011 + 9.0) * 1.7, 0.35 + 0.65 * smoothstep(0.2, 0.8, vn2(vWPos.xz * 0.04 + 3.0))) : vec3(0.0);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPiste;\nvarying vec3 vWPos;\nvarying vec3 vWN;\nvarying vec3 vSandW;\nuniform sampler2D uRip;\nuniform vec3 uSun;\nuniform float uSand;\nuniform float uWelt;\nfloat h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }\nfloat h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }')
    .replace('#include <color_fragment>', `#include <color_fragment>
      float dc = distance(cameraPosition, vWPos);
      // präparierte Piste: feine Rillen in Fahrtrichtung, Breite der Raupe sichtbar
      float cord = 0.5 + 0.5 * sin(vWPos.x * 6.3 + sin(vWPos.z * 0.04) * 2.0);
      float lane = smoothstep(0.0, 0.08, abs(fract(vWPos.x / 4.6) - 0.5) - 0.44);
      float fadeN = smoothstep(140.0, 20.0, dc);
      diffuseColor.rgb *= 1.0 - vPiste * (0.07 * cord + 0.05 * lane) * fadeN * (1.0 - uSand) * (1.0 - uWelt);
      // Tiefschnee bzw. Sand: vom Wind geformte Wellen (im Sand feiner und überall)
      float rip = sin(vWPos.x * 0.9 + vWPos.z * 0.5 + sin(vWPos.z * 0.13) * 3.0);
      diffuseColor.rgb *= 1.0 - (1.0 - uSand) * (1.0 - vPiste) * 0.035 * rip * smoothstep(90.0, 8.0, dc) * (1.0 - uWelt);   // Sand: Rippel jetzt als Normalkarte (unten), keine Farbstreifen mehr
      if (uWelt > 0.5) {
        // Open World: Rillen nur auf präparierten Pisten, quer zur Falllinie (Raupe fährt bergab); daneben weicher Naturschnee
        vec2 fl = vWN.xz; float flen = length(fl); fl = flen > 0.02 ? fl / flen : vec2(0.0, 1.0);
        float alongX = smoothstep(0.35, 0.65, abs(fl.x));
        float cordW = mix(0.5 + 0.5 * sin(vWPos.x * 6.3), 0.5 + 0.5 * sin(vWPos.z * 6.3), alongX);
        float laneW = mix(smoothstep(0.0, 0.08, abs(fract(vWPos.x / 4.6) - 0.5) - 0.44), smoothstep(0.0, 0.08, abs(fract(vWPos.z / 4.6) - 0.5) - 0.44), alongX);
        float pst = smoothstep(0.55, 0.9, vPiste);
        diffuseColor.rgb *= 1.0 - pst * (0.07 * cordW + 0.05 * laneW) * fadeN;
        // Naturschnee: große weiche Mulden (bläulich), Windverwehungen in einer Richtung, feines Korn nur nah
        vec2 q = vWPos.xz;
        float mu = vn2(q / 38.0) * 0.6 + vn2(q / 13.0) * 0.4;
        float dr = vn2(vec2(q.x * 0.07 + q.y * 0.03, q.y * 0.012 - q.x * 0.02));
        float drift = smoothstep(0.55, 0.8, dr) * (1.0 - smoothstep(0.8, 0.95, dr));
        float off = 1.0 - pst;
        float fadeM = smoothstep(900.0, 60.0, dc);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.9, 0.94, 1.0), off * smoothstep(0.55, 0.2, mu) * 0.55 * fadeM);
        diffuseColor.rgb *= 1.0 + off * drift * 0.035 * fadeM;
        diffuseColor.rgb *= 1.0 - off * (vn2(q * 0.9) - 0.5) * 0.03 * smoothstep(60.0, 5.0, dc);
      }`)
    // Sand: feine Windrippel als Normalkarte in Weltkoordinaten (ein Texturzugriff), nah kräftiger, fern ausgeblendet
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float dR = distance(cameraPosition, vWPos);
      if (uSand > 0.5 && dR < 160.0) {
        vec3 tn = texture2D(uRip, vWPos.xz / 3.7 + vSandW.xy).xyz * 2.0 - 1.0;
        float kR = 0.36 * vSandW.z * (1.0 - smoothstep(15.0, 160.0, dR));
        vec3 Nw = normalize(vWN), Tw = normalize(vec3(1.0, 0.0, 0.0) - Nw * Nw.x), Bw = cross(Nw, Tw);
        normal = normalize((viewMatrix * vec4(normalize(Nw + (Tw * tn.x + Bw * tn.y) * kR), 0.0)).xyz);
      }`)
    // Sand: warmes Streulicht vom Sand selbst, damit Schattenseiten nicht oliv wirken
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n      totalEmissiveRadiance += uSand * vec3(0.049, 0.016, 0.003);')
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
// Palme (Sahara): gebogener, geringelter Stamm, hängende Wedel, Datteln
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
// Open World: vier Nadelbaum-Formen mit unterschiedlich viel Schnee, dazu ein umgestürzter Stamm
function conifer(layers, H, R0, R1, snow, seed, trunkH = 1.4) {
  const parts = [], rnd = (k) => { const v = Math.sin(seed * 91.7 + k * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const t = new THREE.CylinderGeometry(0.16, 0.26, trunkH + 0.6, 5); t.translate(0, (trunkH + 0.6) / 2, 0); parts.push(col(t, 0x4e3626));
  for (let i = 0; i < layers; i++) {
    const f = i / (layers - 1), r = R0 + (R1 - R0) * f, h = (H - trunkH) / layers * 1.9, y = trunkH + (H - trunkH - h * 0.6) * f, seg = 7 + (i % 2);
    const c = new THREE.ConeGeometry(r * (0.9 + rnd(i) * 0.2), h, seg); c.rotateY(rnd(i + 9) * 3); c.translate((rnd(i + 3) - 0.5) * 0.15, y + h / 2, (rnd(i + 5) - 0.5) * 0.15);
    parts.push(col(c, [0x1c4430, 0x22503a, 0x1a3d2c][i % 3]));
    const sn = snow * (0.75 + rnd(i + 11) * 0.5); if (sn <= 0.05) continue;
    const s = new THREE.ConeGeometry(r * (0.55 + sn * 0.25), h * (0.32 + sn * 0.22), seg); s.rotateY(rnd(i + 9) * 3); s.translate((rnd(i + 3) - 0.5) * 0.15, y + h * (0.84 - sn * 0.12), (rnd(i + 5) - 0.5) * 0.15);
    parts.push(col(s, i % 2 ? 0xf3f7fc : 0xe6eef8));
  }
  return mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g));
}
function fallenGeo() {
  const log = new THREE.CylinderGeometry(0.28, 0.36, 7, 7); log.rotateZ(Math.PI / 2); log.translate(0, 0.3, 0);
  const sn = new THREE.BoxGeometry(6.4, 0.18, 0.5); sn.translate(0, 0.62, 0);
  const root = new THREE.CylinderGeometry(0.9, 0.9, 0.3, 8); root.rotateZ(Math.PI / 2); root.translate(3.6, 0.5, 0);
  return mergeGeometries([col(log, 0x5a4030), col(sn, 0xf2f6fb), col(root, 0x4a3426)].map((g) => g.index ? g.toNonIndexed() : g));
}
const TREES = WELT
  ? { w0: conifer(6, 9.5, 2.0, 0.35, 0.35, 1), w1: conifer(5, 8.0, 2.8, 0.6, 0.8, 2), w2: conifer(7, 12.5, 2.6, 0.4, 0.6, 3, 1.8), w3: conifer(3, 3.6, 1.5, 0.5, 1.15, 4, 0.5), w4: fallenGeo() }
  : SAHARA ? { p0: palmGeo(false), p1: palmGeo(true) } : { a0: treeGeo(false), a1: treeGeo(true) };
const ROCK = (() => {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.set(SAHARA ? (p.getY(i) > 0.3 ? [0.74, 0.40, 0.24] : [0.55, 0.26, 0.15]) : WELT ? (p.getY(i) > 0.5 ? [0.92, 0.95, 1] : p.getY(i) > 0 ? [0.2, 0.21, 0.25] : [0.12, 0.13, 0.16]) : p.getY(i) > 0.45 ? [0.94, 0.96, 1] : [0.36, 0.37, 0.42], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
})();
const DIFF = { blue: 0x1f5fd6, red: 0xd8262e, black: 0x15161a, park: 0xff7a1a, road: 0xff8a1a };
const MARKER = Object.fromEntries(Object.entries(DIFF).map(([k, c]) => [k, SAHARA ? mergeGeometries([boxG(0.09, 1.9, 0.09, 0x6a4a2c), boxG(0.04, 0.42, 0.62, c, 0, 1.4, 0.31)])
  : k === 'road' ? mergeGeometries([boxG(0.08, 1.6, 0.08, 0x15161a), boxG(0.09, 0.3, 0.09, c, 0, 1.3), boxG(0.09, 0.3, 0.09, c, 0, 0.8)])
  : mergeGeometries([boxG(0.1, 1.3, 0.1, 0x2a2e36), boxG(0.14, 0.45, 0.14, c, 0, 1.3), boxG(0.16, 0.06, 0.16, 0xffffff, 0, 1.75)])]));

// ---------- Mesh aus den berechneten Daten
const N = SEG + 1;
const IDX = (() => { const a = new Uint32Array(SEG * SEG * 6); let k = 0; for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) { const p = j * N + i, b = p + 1, d = p + N, e = d + 1; a[k++] = p; a[k++] = d; a[k++] = b; a[k++] = b; a[k++] = d; a[k++] = e; } return new THREE.BufferAttribute(a, 1); })();
// grobe Detailstufe für entfernte Stücke: jeder zweite Gitterpunkt (ein Viertel der Dreiecke). Am Rand bleiben alle
// Randpunkte im Netz (Fächer um die Zellmitte), damit grobe und feine Nachbarn ohne Risse aneinanderstoßen.
const IDX_LO = (() => {
  const a = []; const v = (i, j) => j * N + i;
  for (let j = 0; j < SEG; j += 2) for (let i = 0; i < SEG; i += 2) {
    const border = i === 0 || j === 0 || i === SEG - 2 || j === SEG - 2;
    if (!border) { const p = v(i, j), b = v(i + 2, j), d = v(i, j + 2), e = v(i + 2, j + 2); a.push(p, d, b, b, d, e); continue; }
    const c = v(i + 1, j + 1), ring = [v(i, j)];
    if (i === 0) ring.push(v(i, j + 1)); ring.push(v(i, j + 2));
    if (j === SEG - 2) ring.push(v(i + 1, j + 2)); ring.push(v(i + 2, j + 2));
    if (i === SEG - 2) ring.push(v(i + 2, j + 1)); ring.push(v(i + 2, j));
    if (j === 0) ring.push(v(i + 1, j));
    for (let k = 0; k < ring.length; k++) a.push(c, ring[k], ring[(k + 1) % ring.length]);
  }
  return new THREE.BufferAttribute(new Uint32Array(a), 1);
})();
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tcol = new THREE.Color(), eul = new THREE.Euler();
function meshChunk(d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(d.col, 3)); g.setAttribute('aPiste', new THREE.BufferAttribute(d.pis, 1)); g.setIndex(IDX);
  g.computeBoundingSphere();
  const group = new THREE.Group(), ground = new THREE.Mesh(g, terrainMat); ground.receiveShadow = true; group.add(ground);
  const lod = [];
  for (const [type, a] of Object.entries(d.trees)) {
    const n = a.length / 6; if (!n || !TREES[type]) continue;
    // gemischte Reihenfolge, damit in der Ferne ein gleichmäßiger Teil gezeichnet wird
    const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => a[i * 6 + 4] - a[j * 6 + 4]);
    const im = new THREE.InstancedMesh(TREES[type], treeMat, n); im.castShadow = true; im.userData.full = n; lod.push(im);
    order.forEach((i, o) => {
      const s = a[i * 6 + 3], ang = a[i * 6 + 4], tint = a[i * 6 + 5];
      q.setFromAxisAngle(up, ang); m4.compose(pv.set(a[i * 6], a[i * 6 + 1], a[i * 6 + 2]), q, sc.set(s, s * (0.9 + (ang % 1) * 0.25), s)); im.setMatrixAt(o, m4);
      if (WELT) im.setColorAt(o, tcol.setRGB(0.86 + tint * 0.2, 0.9 + tint * 0.14, 0.88 + (1 - tint) * 0.14));
    });
    group.add(im);
  }
  const nr = d.rocks.length / 5;
  if (nr) {
    const im = new THREE.InstancedMesh(ROCK, rockMat, nr); im.castShadow = true; im.receiveShadow = true;
    for (let i = 0; i < nr; i++) { const r = d.rocks, s = r[i * 5 + 3], a = r[i * 5 + 4]; q.setFromEuler(eul.set(a * 0.3, a, a * 0.2)); m4.compose(pv.set(r[i * 5], r[i * 5 + 1], r[i * 5 + 2]), q, sc.set(s * 1.3, s * 0.8, s)); im.setMatrixAt(i, m4); }
    group.add(im);
  }
  for (const [k, a] of Object.entries(d.marks)) {
    const n = a.length / 3; if (!n || !MARKER[k]) continue; const im = new THREE.InstancedMesh(MARKER[k], propMat, n);
    for (let i = 0; i < n; i++) { m4.makeTranslation(a[i * 3], a[i * 3 + 1] - 0.1, a[i * 3 + 2]); im.setMatrixAt(i, m4); } im.castShadow = true; group.add(im);
  }
  return { group, colliders: d.colliders, lod, cx: d.cx, cz: d.cz, geo: g, lo: false };
}

// ---------- Hintergrund-Rechner
let worker = null, workerOk = false;
const handlers = new Set();
function getWorker() {
  if (worker || workerOk === null) return worker;
  try {
    worker = new Worker(new URL(`./chunk-worker.js?map=${MAP}`, import.meta.url), { type: 'module' }); workerOk = true;
    worker.onmessage = (e) => { for (const h of handlers) h(e.data); };
    worker.onerror = () => { worker = null; workerOk = null; for (const h of handlers) h({ failed: true }); };
  } catch { worker = null; workerOk = null; }
  return worker;
}

/** Grobes Gelände für die Fernsicht */
export function createFarTerrain(scene) {
  const build = (f) => {
    const idx = []; for (let j = 0; j < f.ns - 1; j++) for (let i = 0; i < f.nx - 1; i++) { const a = j * f.nx + i, b = a + 1, d = a + f.nx, e = d + 1; idx.push(a, b, d, b, e, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(f.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(f.col, 3)); g.setAttribute('aPiste', new THREE.BufferAttribute(new Float32Array(f.nx * f.ns), 1)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, terrainMat); scene.add(m); return m;
  };
  const w = getWorker();
  if (!w) return build(computeFar());
  let done = false; const h = (m) => { if (done) return; if (m.far) { done = true; handlers.delete(h); build(m.far); } else if (m.failed) { done = true; handlers.delete(h); build(computeFar()); } };
  handlers.add(h); w.postMessage({ far: 1 });
  return null;
}

// ---------- Verwaltung der Chunks
export function createWorld(scene, staticColliders = []) {
  const live = new Map(), pending = new Set(), key = (a, b) => `${a},${b}`;
  let wanted = new Set();
  const add = (d) => { const k = key(d.cx, d.cz); pending.delete(k); if (live.has(k) || !wanted.has(k)) return; const c = meshChunk(d); scene.add(c.group); live.set(k, c); };
  const w = getWorker(); if (w) handlers.add((m) => { if (m.chunk) add(m.chunk); else if (m.failed) pending.clear(); });
  // vorausschauend: rundherum nah, in Blickrichtung weiter
  function want(x, z, dx, dz) {
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH), out = [], l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l;
    const R = WELT ? 4 : 4;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const d = Math.hypot(i, j), f = d ? (i * fx + j * fz) / d : 1;
      if (WELT ? (d <= 2.3 || (d <= 4.3 && f > 0.3)) : (j >= -4 && j <= 1 && Math.abs(i) <= 2)) out.push([cx + i, cz + j, d - f * 1.2]);
    }
    return out.sort((a, b) => a[2] - b[2]);
  }
  return {
    update(x, z, budget = 1, dx = 0, dz = -1) {
      const W = want(x, z, dx, dz); wanted = new Set(W.map(([i, j]) => key(i, j))); let n = 0;
      for (const [i, j] of W) {
        const k = key(i, j), c0 = live.get(k); if (c0) { c0.group.visible = true; continue; }
        if (worker && budget < 9) { if (!pending.has(k) && pending.size < 3) { pending.add(k); worker.postMessage({ cx: i, cz: j }); } continue; }
        if (n++ >= budget) break; add(computeChunk(i, j));
      }
      const cx = Math.floor(x / CH), cz = Math.floor(z / CH);
      // Wald-Detail nach Entfernung: nah alle Bäume, weiter weg nur ein Teil (spart Dreiecke auf Tablets)
      for (const c of live.values()) {
        const d = Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)); const f = d <= 1 ? 1 : d === 2 ? (WELT ? 0.45 : 0.55) : (WELT ? 0.2 : 0.3); for (const im of c.lod) im.count = Math.ceil(im.userData.full * f * DETAIL.trees);
        const lo = WELT && d >= 3; if (lo !== c.lo) { c.lo = lo; c.geo.setIndex(lo ? IDX_LO : IDX); }
      }
      for (const [k, c] of live) if (!wanted.has(k)) {
        const [i, j] = k.split(',').map(Number), d = Math.max(Math.abs(i - cx), Math.abs(j - cz));
        if (WELT ? d <= 5 : !(Math.abs(i - cx) > 3 || j - cz > 2 || cz - j > 5)) { c.group.visible = WELT ? d <= 4 : c.group.visible; continue; }
        // Alpen/Sahara: Gipfelbereich bleibt gespeichert (nur versteckt), damit „Zurück zum Gipfel“ ohne Wartezeit klappt
        if (!WELT && (j + 1) * CH > -420) { c.group.visible = false; continue; }
        scene.remove(c.group); c.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && o.material === terrainMat) o.geometry.dispose(); }); live.delete(k);
      }
    },
    /** Die Stücke direkt um einen Punkt sofort bereitstellen (ohne Hintergrund-Rechner) */
    prime(x, z) {
      const cx = Math.floor(x / CH), cz = Math.floor(z / CH);
      wanted = new Set(want(x, z, 0, -1).map(([i, j]) => key(i, j)));
      for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) if (!live.has(key(i, j))) add(computeChunk(i, j));
    },
    colliders(x, z) {
      const out = [], cx = Math.floor(x / CH), cz = Math.floor(z / CH);
      for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) { const c = live.get(key(i, j)); if (c) for (const o of c.colliders) if (Math.abs(o.x - x) < 9 && Math.abs(o.z - z) < 9) out.push(o); }
      for (const o of staticColliders) if (Math.abs(o.x - x) < 14 && Math.abs(o.z - z) < 14) out.push(o);
      return out;
    },
    get count() { return live.size; },
    get pending() { return pending.size; },
  };
}
/** Grafikstufe: Anteil der gezeichneten Bäume */
export const DETAIL = { trees: 1 };
