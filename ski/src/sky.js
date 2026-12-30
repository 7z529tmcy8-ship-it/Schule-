// Tiefblauer Alpenhimmel mit Sonne, ferner Horizont-Kette, kühles Licht mit bläulichen Schatten.
import * as THREE from 'three';
import { hash1 } from './noise.js';
import { sunDir } from './world.js';
import { THEME } from './theme.js';

const STABLE = THEME.id === 'sahara', UP = new THREE.Vector3(0, 1, 0), LR = new THREE.Vector3(), LU = new THREE.Vector3(), SC = new THREE.Vector3();
export function createSky(scene) {
  const K = THEME.sky, Lt = THEME.light, uni = { uEnvK: { value: 1 },  uZen: { value: new THREE.Color(K.zen) }, uHor: { value: new THREE.Color(K.hor) }, uSun: { value: sunDir }, uSunC: { value: new THREE.Color(K.sunC) }, uLo: { value: new THREE.Vector3(...K.ringLo) }, uHi: { value: new THREE.Vector3(...K.ringHi) }, uStars: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: uni,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 uZen, uHor, uSun, uSunC; uniform float uStars, uEnvK; varying vec3 vD;
      float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      void main(){ float h = max(vD.y, 0.0); vec3 c = mix(uHor, uZen, pow(h, 0.42));
        vec3 sc = floor(normalize(vD) * 380.0); float st = step(0.9975, h31(sc)) * smoothstep(0.02, 0.25, vD.y) * (0.6 + 0.4 * h31(sc + 7.0)); c += vec3(st * uStars);
        c = mix(c, uHor, smoothstep(0.0, -0.2, vD.y));
        float sd = max(dot(normalize(vD), normalize(uSun)), 0.0);
        c += uSunC * (pow(sd, 1400.0) * 4.0 + pow(sd, 60.0) * 0.22 + pow(sd, 8.0) * 0.08);
        // Farben sind als Bildschirmfarben gedacht: nach linear umrechnen, dann wie alle Materialien ausgeben.
        // So stimmt der Himmel auch in der Umgebungskarte (Himmelslicht) und in der Spiegelung des Sees.
        c = clamp(c, 0.0, 1.0); c = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
        gl_FragColor = vec4(c * uEnvK, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
  // ganz ferne, blasse Kette am Horizont
  const seg = 160, R = 4200, pos = [], hv = [], idx = [];
  const n = (q) => { const i0 = Math.floor(q), f = q - i0, s = f * f * (3 - 2 * f); return hash1(i0 % 1000) * (1 - s) + hash1((i0 + 1) % 1000) * s; };
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, k = i % seg, H = 60 + n(k / 5) * 260 + n(k / 1.6 + 40) * 70; pos.push(Math.cos(a) * R, -300, Math.sin(a) * R, Math.cos(a) * R, H, Math.sin(a) * R); hv.push(0, 1); if (i < seg) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setAttribute('aH', new THREE.Float32BufferAttribute(hv, 1)); mg.setIndex(idx);
  const ring = new THREE.Mesh(mg, new THREE.ShaderMaterial({ fog: false, uniforms: { uHor: uni.uHor, uLo: uni.uLo, uHi: uni.uHi }, side: THREE.DoubleSide,
    vertexShader: 'attribute float aH; varying float vH; void main(){ vH = aH; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uHor, uLo, uHi; varying float vH; void main(){ vec3 c = mix(uLo, uHi, smoothstep(0.55, 0.8, vH)); gl_FragColor = vec4(mix(uHor, c, 0.55 * smoothstep(0.35, 1.0, vH)), 1.0); }' }));
  ring.renderOrder = -1; ring.frustumCulled = false; if (THEME.id === 'alpen') scene.add(ring);   // Open World: echte Ketten statt Band

  const hemi = new THREE.HemisphereLight(Lt.hemiSky, Lt.hemiGround, Lt.hemiI); scene.add(hemi);
  const sun = new THREE.DirectionalLight(Lt.sun, Lt.sunI); sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = -50; sc.right = 50; sc.top = 50; sc.bottom = -50; sc.near = 10; sc.far = 420;
  sun.shadow.bias = STABLE ? -0.0003 : -0.0006; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  scene.fog = new THREE.Fog(...THEME.fog);
  // Tageszeiten: Tag (Referenz), Abendrot, Nacht – weich überblendet
  const P0 = { zen: K.zen, hor: K.hor, sunC: K.sunC, lo: K.ringLo, hi: K.ringHi, sun: Lt.sun, sunI: Lt.sunI, hs: Lt.hemiSky, hg: Lt.hemiGround, hi2: Lt.hemiI, fog: THEME.fog[0], fn: THEME.fog[1], ff: THEME.fog[2], dir: [...THEME.sun], stars: 0, lamps: 0 };
  const PRESET = {
    tag: P0,
    abend: { zen: 0x263a86, hor: 0xf3a56a, sunC: 0xffb06c, lo: [0.55, 0.42, 0.5], hi: [0.98, 0.78, 0.62], sun: 0xffb27a, sunI: 2.2, hs: 0x7184c4, hg: 0xd8b0a6, hi2: 0.62, fog: 0xd7a690, fn: 300, ff: THEME.id === 'welt' ? 6800 : 4600, dir: [0.78, 0.14, -0.6], stars: 0, lamps: 0.55 },
    nacht: { zen: 0x020611, hor: 0x142242, sunC: 0x9fb2d8, lo: [0.08, 0.1, 0.18], hi: [0.2, 0.25, 0.38], sun: 0x9ab0e0, sunI: 0.55, hs: 0x2a3c66, hg: 0x1a2136, hi2: 0.5, fog: 0x0c1830, fn: 220, ff: THEME.id === 'welt' ? 5200 : 3600, dir: [-0.35, 0.55, -0.75], stars: 1, lamps: 1 },
  };
  // Wüste nachts: helleres Mondlicht, weiter Blick (sonst wirken ferne Dünen wie graue Flächen)
  if (THEME.sand) Object.assign(PRESET.nacht, { fog: 0x2a2a3c, fn: 900, ff: 8000, hs: 0x3c4a78, hg: 0x4a3a40, hi2: 0.42, sunI: 1.0, sun: 0xb4c4ea });
  const cur = { k: 0, v: 0, sunK: 1, hemiMul: 1 }, A = new THREE.Color(), B = new THREE.Color(), dirA = new THREE.Vector3(), dirB = new THREE.Vector3();
  let from = P0, to = P0, mix = 1, weather = 'klar', fogK = 1, fogT = 1;
  const apply = (f) => {
    const L = (a, b) => a + (b - a) * f, C = (o, a, b) => o.copy(A.set(a)).lerp(B.set(b), f);
    C(uni.uZen.value, from.zen, to.zen); C(uni.uHor.value, from.hor, to.hor); C(uni.uSunC.value, from.sunC, to.sunC);
    uni.uLo.value.set(L(from.lo[0], to.lo[0]), L(from.lo[1], to.lo[1]), L(from.lo[2], to.lo[2])); uni.uHi.value.set(L(from.hi[0], to.hi[0]), L(from.hi[1], to.hi[1]), L(from.hi[2], to.hi[2]));
    C(sun.color, from.sun, to.sun); sun.intensity = L(from.sunI, to.sunI); C(hemi.color, from.hs, to.hs); C(hemi.groundColor, from.hg, to.hg); hemi.intensity = L(from.hi2, to.hi2) * cur.hemiMul;
    C(scene.fog.color, from.fog, to.fog); if (weather === 'schnee') scene.fog.color.lerp(A.set(0xdfe6f0), 0.5 * (to.stars ? 0.2 : 1));
    scene.fog.near = L(from.fn, to.fn) * fogK; scene.fog.far = L(from.ff, to.ff) * fogK;
    sunDir.copy(dirA.set(...from.dir).normalize().lerp(dirB.set(...to.dir).normalize(), f).normalize());
    uni.uStars.value = L(from.stars, to.stars); cur.k = L(from.lamps, to.lamps); cur.v++; cur.sunK = sun.intensity / Lt.sunI;
  };
  return {
    sun, hemi, cur, mesh: sky, base: { hemiI: Lt.hemiI },
    get time() { return Object.keys(PRESET).find((k) => PRESET[k] === to); },
    /** Tageszeit: 'tag' | 'abend' | 'nacht' */
    setTime(name, instant = false) { const t = PRESET[name] ?? P0; if (t === to) return; from = { ...to }; to = t; mix = instant ? 1 : 0; if (instant) apply(1); },
    /** Wetter: 'klar' | 'schnee' | 'nebel' */
    setWeather(w) { weather = w; fogT = w === 'schnee' ? 0.45 : w === 'nebel' ? 0.6 : 1; },
    get weather() { return weather; },
    /** Anteil des Halbkugel-Lichts (der Rest kommt aus der Himmels-Umgebungskarte) */
    setHemiMul(k) { cur.hemiMul = k; apply(mix * mix * (3 - 2 * mix)); },
    setShadowSize(n) { sun.shadow.mapSize.set(n, n); },
    tick(dt) { if (mix < 1) { mix = Math.min(1, mix + dt * 0.6); apply(mix * mix * (3 - 2 * mix)); } if (Math.abs(fogK - fogT) > 0.001) { fogK += (fogT - fogK) * Math.min(1, dt * 1.5); apply(mix * mix * (3 - 2 * mix)); } },
    update(camPos, _dist, playerPos) {
      sky.position.copy(camPos); ring.position.set(camPos.x, camPos.y - 380, camPos.z);
      if (STABLE) {
        // Sahara (v2): Schattenmitte im Lichtraum auf ganze Texel einrasten -> Schattenkanten laufen beim Fahren nicht mehr
        LR.crossVectors(UP, sunDir).normalize(); LU.crossVectors(sunDir, LR);
        const c = sun.shadow.camera, tx = (c.right - c.left) / sun.shadow.mapSize.x, a = Math.round(playerPos.dot(LR) / tx) * tx, b = Math.round(playerPos.dot(LU) / tx) * tx;
        SC.copy(LR).multiplyScalar(a).addScaledVector(LU, b).addScaledVector(sunDir, playerPos.dot(sunDir));
        sun.shadow.normalBias = tx * 1.5; sun.position.copy(SC).addScaledVector(sunDir, 220); sun.target.position.copy(SC);
      } else { sun.position.copy(playerPos).addScaledVector(sunDir, 220); sun.target.position.copy(playerPos); }
      return uni.uHor.value;
    },
  };
}
