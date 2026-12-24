// Tech-Demo: Gelände (Nahbereich fein, Fernbereich grob), Sandstein-Formationen, gestaffelte Ketten, Oase mit Wasser,
// Himmel mit Atmosphäre, Wolken und Staubschleier.
import * as THREE from 'three';
import { Sky } from './addons/objects/Sky.js';
import { Water } from './addons/objects/Water.js';
import { H, WATER_Y, LAKE, lakeQ, sm, cl } from './land.js';
import { fbm2, fbm1, hash1, vnoise2 } from '../src/noise.js';
import { sandRipples, waterNormals, rockStrata, cloudTex, hazeTex } from './tex.js';

export const SUN = new THREE.Vector3(-0.52, 0.3, 0.8).normalize();
const C = (h) => new THREE.Color(h);
const SAND = { lit: C(0xf0c27a), lee: C(0xd99554), crest: C(0xf8d9a2), deep: C(0xc98443), wet: C(0x9c7a4e), bed: C(0x9fdcd0), bedDeep: C(0x3fa7a8), grass: C(0x7d9a3e) };

// ---------- Gelände
function sandColor(c, x, z, h, ny, gx, gz) {
  const lee = cl((gz * 0.8 - gx * 0.6) * 2.2 + 0.2), n = fbm2(x / 60, z / 60), m = vnoise2(x / 7, z / 7);
  c.copy(SAND.lit).lerp(SAND.lee, lee * 0.22 + (n - 0.5) * 0.18).lerp(SAND.deep, Math.max(0, 0.55 - ny) * 0.4);
  c.multiplyScalar(0.98 + m * 0.035);
  const lq = lakeQ(x, z);
  if (h < WATER_Y + 0.05) { const dep = cl((WATER_Y - h) / 2.6); c.copy(SAND.bed).lerp(SAND.bedDeep, dep); }
  else if (lq < 1.25) { const wet = 1 - sm(cl((h - WATER_Y) / 0.6)); c.lerp(SAND.wet, wet * 0.8); const gr = (1 - sm(cl((lq - 1.02) / 0.22))) * (fbm2(x / 6, z / 6) > 0.45 ? 1 : 0.4); c.lerp(SAND.grass, gr * 0.75 * (1 - wet)); }
  return c;
}
export function terrainMesh(size, seg, cx, cz, sink, mat) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = H(x, z), e = size / seg, gx = (H(x + e, z) - H(x - e, z)) / (2 * e), gz = (H(x, z + e) - H(x, z - e)) / (2 * e), ny = 1 / Math.hypot(1, gx, gz);
    p.setY(i, h - sink(x, z)); sandColor(c, x, z, h, ny, gx, gz); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
export function sandMaterial(repeat, scale) {
  const r = sandRipples(512), t = r.normal.clone(), q = r.rough.clone(); t.repeat.set(repeat, repeat); q.repeat.set(repeat, repeat); t.needsUpdate = q.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, normalMap: t, normalScale: new THREE.Vector2(scale, scale), envMapIntensity: 0.55, emissive: 0x6a3c18, emissiveIntensity: 0.35 });   // warmes Streulicht vom Sand selbst (sonst wirken Schattenseiten oliv)
  // Ohne sichtbare Kachelung: Normalkarten-Koordinaten großräumig verschoben (ein Zugriff), Rippel nur
  // stellenweise kräftig, in der Ferne schwächer (kein Flimmern). Dazu sehr dezente, großflächige Farbvariation.
  // Alle Rauschwerte sind großflächig (25–170 m) und werden darum pro Vertex statt pro Pixel berechnet -> im
  // Pixel-Shader bleiben nur zwei Texturzugriffe.
  const NOISE = 'float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vSand;\n' + NOISE).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vSand = vec4(vn(wp.xz * 0.006) * 0.6 + vn(wp.xz * 0.021 + 5.0) * 0.4, vn(wp.xz * 0.013) * 1.7,
          (0.35 + 0.65 * smoothstep(0.2, 0.8, vn(wp.xz * 0.04 + 3.0))) * (1.0 - 0.75 * smoothstep(15.0, 150.0, distance(cameraPosition, wp))), vn(wp.xz * 0.011 + 9.0) * 1.7); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSand;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(vec3(0.97, 0.98, 1.01), vec3(1.03, 1.0, 0.96), vSand.x);`)
      .replace('#include <normal_fragment_maps>', `
        #ifdef USE_NORMALMAP_TANGENTSPACE
          // ein einziger Texturzugriff; die Koordinaten werden großräumig (ca. 80 m) verschoben -> keine sichtbare Kachelung
          vec3 mapN = texture2D(normalMap, vNormalMapUv + vSand.yw).xyz * 2.0 - 1.0;
          mapN.xy *= normalScale * vSand.z;
          normal = normalize(tbn * mapN);
        #endif`);
  };
  return m;
}

// ---------- Sandstein: geschichtete Tafelberge und Türme
// gedämpfte Schichten: weniger gesättigt, näher am Sandton, damit Fels und Düne zusammengehören
const STRATA = [0xa9603f, 0xb46c47, 0xbe7a52, 0xa35b3c, 0xc78a5c, 0xae6745, 0xb9744b, 0x9a573a].map(C);
function rockMat(repeat) { const r = rockStrata(256); r.normal.repeat.set(repeat, repeat); r.rough.repeat.set(repeat, repeat); return new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, roughnessMap: r.rough, normalMap: r.normal, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 0.4 }); }
// kind: 'butte' (abgestuft), 'mesa' (Tafelberg, steil, flach), 'spire' (schlanke Felsnadel)
function butte(R, Hh, layers, seed, kind = 'butte') {
  const taper = kind === 'mesa' ? 0.14 : kind === 'spire' ? 0.62 : 0.32, rough = kind === 'spire' ? 0.5 : 0.34;
  const na = 30, pos = [], col = [], uv = [], cc = new THREE.Color();
  let y0 = 0; const rings = [];
  for (let l = 0; l <= layers; l++) {
    const t = l / layers, r = R * (l === layers ? (kind === 'mesa' ? 0.0 : 0.0) : (1 - taper * t) * (l % 2 ? 0.97 : 1)), y = l === layers ? (kind === 'mesa' ? Hh * 1.01 : Hh) : Hh * (t ** (kind === 'mesa' ? 1 : 0.85));
    rings.push({ y, pts: Array.from({ length: na }, (_, k) => { const a = (k / na) * Math.PI * 2, j = 0.74 + rough * fbm1(a * 1.6 + seed + l * 0.15) + 0.07 * Math.sin(a * 11 + seed + l * 0.7) * (l % 3 ? 1 : 0.4); return [Math.cos(a) * r * j, Math.sin(a) * r * j]; }) });
    // Sims: ein leicht zurückgesetzter Ring auf gleicher Höhe
    if (l > 0 && l < layers) rings.push({ y: y + 0.01, pts: rings[rings.length - 1].pts.map(([x, z]) => [x * 0.94, z * 0.94]) });
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i], B = rings[i + 1]; cc.copy(STRATA[(Math.floor(i / 2) * 3 + seed) % STRATA.length]).multiplyScalar(0.94 + 0.1 * hash1(i * 7 + seed));
    for (let k = 0; k < na; k++) {
      const k2 = (k + 1) % na, a = [A.pts[k][0], A.y, A.pts[k][1]], b = [A.pts[k2][0], A.y, A.pts[k2][1]], c = [B.pts[k][0], B.y, B.pts[k][1]], d = [B.pts[k2][0], B.y, B.pts[k2][1]];
      for (const q of [a, c, b, b, c, d]) { pos.push(...q); col.push(cc.r, cc.g, cc.b); uv.push((Math.atan2(q[2], q[0]) / Math.PI + 1) * R / 8, q[1] / 8); }
    }
  }
  void y0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
function rockArch(span, Hh, R, seed) {
  const n = 26, prof = [[-1, 0.1], [-1.25, 0.55], [-0.8, 1], [0, 1.12], [0.9, 0.95], [1.2, 0.5], [0.95, 0.05], [0, -0.1]], np = prof.length, ring = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, a = Math.PI * t, crown = Math.sin(a), foot = 1 - crown, x = -Math.cos(a) * span / 2 * (1 + foot * 0.18);
    const yc = crown ** 0.75 * Hh - 6 * foot ** 2, th = R * (1 + foot ** 1.5 * 2.6), wd = R * (1.4 + foot ** 1.5 * 2.4);
    ring.push(prof.map(([u, v], j) => { const jit = fbm2(t * 5 + j * 1.7, seed + j) - 0.5; return [x + jit * R * 0.5, yc + (v - 0.5) * th + jit * R * 0.6, u * wd * (1 + jit * 0.35)]; }));
  }
  const pos = [], col = [], uv = [], c = new THREE.Color();
  for (let k = 0; k < n; k++) for (let j = 0; j < np; j++) {
    const A = ring[k][j], B = ring[k + 1][j], Cq = ring[k][(j + 1) % np], D = ring[k + 1][(j + 1) % np];
    c.copy(STRATA[(Math.floor(((A[1] + D[1]) / 2) / 4) + 60) % STRATA.length]);
    for (const q of [A, B, Cq, B, D, Cq]) { pos.push(...q); col.push(c.r, c.g, c.b); uv.push((q[0] + q[2]) / 8, q[1] / 8); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
// Schuttkegel/Sandschürze am Fuß: Übergang Fels -> Düne (Farbe läuft vom Fels in den Sand)
function apron(R, sx, sz, seed) {
  const na = 30, rings = [[1.0, 7, 0], [1.25, 3, 0.45], [1.6, 0.6, 0.85], [1.95, -3, 1]], pos = [], col = [], uv = [], rock = STRATA[seed % STRATA.length], sand = C(0xd6a36c), c = new THREE.Color();
  const pt = (k, i) => { const a = (k / na) * Math.PI * 2, [f, y] = rings[i], j = 0.8 + 0.4 * fbm1(a * 1.6 + seed) + 0.12 * (hash1(k * 13 + i * 7 + seed) - 0.5); return [Math.cos(a) * R * f * j * sx, y, Math.sin(a) * R * f * j * sz]; };
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < na; k++) {
    const A = pt(k, i), B = pt((k + 1) % na, i), Cq = pt(k, i + 1), D = pt((k + 1) % na, i + 1);
    for (const [q, w] of [[A, i], [Cq, i + 1], [B, i], [B, i], [Cq, i + 1], [D, i + 1]]) { c.copy(rock).lerp(sand, rings[w][2]); pos.push(...q); col.push(c.r, c.g, c.b); uv.push(q[0] / 8, q[2] / 8); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
export function buildRocks(scene) {
  const parts = [], place = (g, x, z, rot = 0, sx = 1, sz = 1) => { g.scale(sx, 1, sz); g.rotateY(rot); g.translate(x, H(x, z) - 3, z); parts.push(g); };
  // jede Formation eigen: Tafelberg, gestufter Zeugenberg, Felsnadel, langgestreckter Rücken; Zweiergruppen mit Größenkontrast
  for (const [x, z, R, Hh, L, s, kind, sx, sz] of [
    [-430, -420, 110, 120, 5, 1, 'mesa', 1.5, 0.8], [-560, -330, 34, 170, 9, 2, 'spire', 1, 1], [-505, -372, 22, 105, 6, 6, 'spire', 1, 1],
    [420, -560, 140, 110, 6, 3, 'butte', 1, 1], [520, -470, 45, 150, 8, 4, 'spire', 1.2, 0.9],
    [-900, -1150, 220, 230, 5, 5, 'mesa', 1.8, 0.9], [760, -1350, 240, 230, 7, 0, 'butte', 1.4, 1], [-260, -1600, 160, 300, 9, 2, 'butte', 1, 1],
    [180, -1900, 300, 190, 4, 1, 'mesa', 2.4, 0.7], [-1400, -800, 240, 220, 7, 3, 'butte', 1.2, 1], [1250, -900, 200, 260, 6, 5, 'mesa', 1.3, 1], [1060, -1080, 60, 240, 8, 7, 'spire', 1, 1],
  ]) { place(butte(R, Hh, L * 2, s, kind), x, z, s, sx, sz); if (R > 30) place(apron(R, 1, 1, s), x, z, s, sx, sz); }
  place(rockArch(150, 95, 16, 7), -300, -760, 0.4);
  const merged = mergeAll(parts), m = new THREE.Mesh(merged, rockMat(1)); m.castShadow = false; m.receiveShadow = true; scene.add(m);
  return m;
}
function mergeAll(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), Cc = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
  for (const g of list) { const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); Cc.set(g.attributes.color.array, o * 3); U.set(g.attributes.uv.array, o * 2); o += c; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); return g;
}
// ---------- Gestaffelte Gebirgsketten (Ring um die Szene), Atlas-artig: rote Vorberge, dahinter höhere, bläulich verblassende Ketten
export function buildRanges(scene) {
  const na = 240, nr = 46, R0 = 1700, R1 = 8500, cx = 12, cz = -140, pos = [], col = [], c = new THREE.Color();
  const near = C(0xb5653d), mid = C(0xa9755a), far = C(0x8e8aa0), snow = C(0xf2efe9);
  const P = (k, j) => {
    const a = (k / na) * Math.PI * 2, r = R0 + (R1 - R0) * (j / nr) ** 1.25, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    const band = (rc, w, A, L, o) => { const u = Math.abs(r - rc) / w; if (u >= 1) return 0; const pm = 1 - Math.abs(2 * fbm2(x / L + o, z / L - o, 3) - 1); return A * (0.35 + 0.65 * pm * pm) * (1 - u) ** 1.4; };
    let h = H(Math.min(1500, Math.max(-1500, x)), Math.min(1300, Math.max(-1600, z))) * (1 - sm(cl((r - R0) / 500))) + 40 * sm(cl((r - R0) / 600));
    h = Math.max(h, band(2400, 700, 320, 700, 1), band(3700, 1100, 650, 1000, 4), band(5600, 1500, 1250, 1400, 9), band(7600, 1500, 1500, 1800, 13));
    return [x, h - 6, z, h, r];
  };
  for (let k = 0; k < na; k++) for (let j = 0; j < nr; j++) {
    const A = P(k, j), B = P(k + 1, j), Cq = P(k, j + 1), D = P(k + 1, j + 1), hh = (A[3] + D[3]) / 2, rr = (A[4] + D[4]) / 2;
    c.copy(near).lerp(mid, sm(cl((rr - 2600) / 1500))).lerp(far, sm(cl((rr - 4500) / 2500))); if (hh > 1050 + fbm1(k * 0.3) * 200) c.copy(snow);
    c.multiplyScalar(0.92 + hash1(k * 131 + j) * 0.12);
    for (const q of [A, Cq, B, B, Cq, D]) { pos.push(q[0], q[1], q[2]); col.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, envMapIntensity: 0.35 })); scene.add(m); return m;
}

// ---------- Himmel (physikalisches Streumodell), daraus die Umgebungsbeleuchtung
export function buildSky(scene, renderer) {
  const sky = new Sky(); sky.scale.setScalar(40000); sky.userData.noAO = true; scene.add(sky);
  const u = sky.material.uniforms; u.turbidity.value = 5.5; u.rayleigh.value = 1.35; u.mieCoefficient.value = 0.0045; u.mieDirectionalG.value = 0.86; u.sunPosition.value.copy(SUN);
  const pm = new THREE.PMREMGenerator(renderer), tmp = new THREE.Scene(), sk2 = new Sky(); sk2.scale.setScalar(10000); Object.assign(sk2.material.uniforms.turbidity, { value: 5.5 }); sk2.material.uniforms.rayleigh.value = 1.35; sk2.material.uniforms.mieCoefficient.value = 0.0045; sk2.material.uniforms.mieDirectionalG.value = 0.86; sk2.material.uniforms.sunPosition.value.copy(SUN); tmp.add(sk2);
  // warmer Bodenreflex: großer Sandboden in der Umgebungsszene, damit Schatten und Unterseiten warmes Streulicht bekommen
  const fl = new THREE.Mesh(new THREE.CircleGeometry(9000, 32), new THREE.MeshBasicMaterial({ color: 0xc89058 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -10; tmp.add(fl);
  const env = pm.fromScene(tmp, 0.02, 1, 20000).texture; scene.environment = env; pm.dispose();
  return sky;
}

// ---------- Wasser: Spiegelung (Extreme) oder günstige Variante mit Umgebungsreflexion (Optimized)
export function buildWater(scene) {
  const wn = waterNormals(256), geo = new THREE.CircleGeometry(1, 96); geo.scale(LAKE.rx * 1.08, LAKE.rz * 1.08, 1);
  const hi = new Water(geo, { textureWidth: 1024, textureHeight: 1024, waterNormals: wn, sunDirection: SUN.clone(), sunColor: 0xffe8c8, waterColor: 0x0b7d78, distortionScale: 1.1, fog: true, alpha: 0.78 });
  hi.material.transparent = true; hi.rotation.x = -Math.PI / 2; hi.position.set(LAKE.x, WATER_Y, LAKE.z); hi.material.uniforms.size.value = 6; scene.add(hi);
  // Günstiges Wasser: Farbe und Deckkraft nach Wassertiefe (flach hell und klar, tief dunkler und dichter),
  // Reflexion nur über Fresnel und die Himmels-Umgebungskarte (nicht metallisch), sanft wandernde Wellen-Normalen
  const wn2 = wn.clone(); wn2.repeat.set(9, 13); wn2.needsUpdate = true;
  const rg = new THREE.RingGeometry(0, 1, 96, 14); rg.scale(LAKE.rx * 1.08, LAKE.rz * 1.08, 1);
  const rp = rg.attributes.position, rc = new Float32Array(rp.count * 4), shallow = new THREE.Color(0x7fdccb), mid = new THREE.Color(0x26ac9f), deep = new THREE.Color(0x10777a), wc = new THREE.Color();
  for (let i = 0; i < rp.count; i++) {
    const x = LAKE.x + rp.getX(i), z = LAKE.z - rp.getY(i), d = Math.max(0, WATER_Y - H(x, z)), t = cl(d / 2.6);
    wc.copy(shallow).lerp(mid, sm(cl(t / 0.45))).lerp(deep, sm(cl((t - 0.45) / 0.55)));
    rc.set([wc.r, wc.g, wc.b, 0.25 + 0.68 * sm(cl(d / 1.6))], i * 4);
  }
  rg.setAttribute('color', new THREE.BufferAttribute(rc, 4));
  const lo = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.1, metalness: 0, normalMap: wn2, normalScale: new THREE.Vector2(0.22, 0.22), envMapIntensity: 0.85, depthWrite: false }));
  lo.rotation.x = -Math.PI / 2; lo.position.copy(hi.position); lo.visible = false; scene.add(lo);
  return { hi, lo, update(t) { hi.material.uniforms.time.value = t * 0.35; wn2.offset.set(t * 0.004 + Math.sin(t * 0.21) * 0.01, t * 0.003); } };
}

// ---------- Wolken und Staubschleier
export function buildClouds(scene) {
  const list = [], mats = [1, 2, 3, 4].map((s) => new THREE.SpriteMaterial({ map: cloudTex(s * 7919), transparent: true, depthWrite: false, fog: true, opacity: 0.95 }));
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI / 2 + (hash1(i * 7) - 0.5) * 2.6, r = 2600 + hash1(i * 11) * 4200, sp = new THREE.Sprite(mats[i % 4]), k = 900 + hash1(i * 13) * 1100;
    sp.scale.set(k, k * 0.45, 1); sp.position.set(12 + Math.cos(a) * r, 900 + hash1(i * 17) * 900, -140 + Math.sin(a) * r); sp.userData.v = 1.5 + hash1(i) * 2; scene.add(sp); list.push(sp);
  }
  // Staubschleier über dem Wüstenboden in der Ferne
  const ht = hazeTex(), hm = new THREE.MeshBasicMaterial({ map: ht, transparent: true, depthWrite: false, fog: true, opacity: 0.55, side: THREE.DoubleSide });
  for (let i = 0; i < 10; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(900 + hash1(i) * 900, 90), hm), a = -Math.PI / 2 + (hash1(i * 3) - 0.5) * 2.4, r = 600 + hash1(i * 5) * 1700;
    p.position.set(12 + Math.cos(a) * r, 30 + hash1(i * 9) * 40, -140 + Math.sin(a) * r); p.lookAt(12, p.position.y, -140); scene.add(p); list.push(p); p.userData.v = 0.8;
  }
  return { list, update(dt) { for (const o of list) { o.position.x += o.userData.v * dt; if (o.position.x > 6000) o.position.x -= 12000; } } };
}
