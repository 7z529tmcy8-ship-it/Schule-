// Himmel mit Sonne, ferne Bergkette und Licht, das sich mit der Strecke zum Sonnenuntergang verschiebt.
import * as THREE from 'three';
import { hash1 } from './noise.js';
import { sunDir } from './world.js';

const C = (h) => new THREE.Color(h);
// Stimmungen entlang der Abfahrt: Vormittag → Nachmittag → goldene Stunde → Abendrot
const KEYS = [
  { d: 0, elev: 38, zen: C(0x2a6fd8), hor: C(0xd4e9ff), sun: C(0xfff3e2), si: 2.6, hemi: 1.05 },
  { d: 2500, elev: 26, zen: C(0x2f66c8), hor: C(0xe4eefc), sun: C(0xffe8c8), si: 2.5, hemi: 0.95 },
  { d: 5000, elev: 13, zen: C(0x3b5aa8), hor: C(0xffd4a8), sun: C(0xffb877), si: 2.3, hemi: 0.8 },
  { d: 7500, elev: 6, zen: C(0x34407e), hor: C(0xff9a78), sun: C(0xff8a55), si: 2.0, hemi: 0.62 },
];
function ring(seg, R, h0, h1, seed) {
  const pos = [], hv = [], idx = [];
  const n = (q) => { const i0 = Math.floor(q), f = q - i0, s = f * f * (3 - 2 * f); return hash1((i0 % 1000) + seed) * (1 - s) + hash1(((i0 + 1) % 1000) + seed) * s; };
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, k = i % seg, H = h0 + n(k / 5) * h1 + n(k / 1.5 + 50) * h1 * 0.3, r = R + (n(k / 4 + 20) - 0.5) * 60;
    pos.push(Math.cos(a) * r, -120, Math.sin(a) * r, Math.cos(a) * r, H, Math.sin(a) * r); hv.push(0, 1);
    if (i < seg) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(hv, 1)); g.setIndex(idx); return g;
}
export function createSky(scene) {
  const uni = { uZen: { value: KEYS[0].zen.clone() }, uHor: { value: KEYS[0].hor.clone() }, uSun: { value: sunDir }, uSunC: { value: KEYS[0].sun.clone() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(950, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: uni,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 uZen, uHor, uSun, uSunC; varying vec3 vD;
      void main(){ float h = max(vD.y, 0.0); vec3 c = mix(uHor, uZen, pow(h, 0.55));
        c = mix(c, uHor * 0.92, smoothstep(0.0, -0.25, vD.y));
        float sd = max(dot(normalize(vD), normalize(uSun)), 0.0);
        c += uSunC * (pow(sd, 900.0) * 6.0 + pow(sd, 40.0) * 0.45 + pow(sd, 6.0) * 0.18);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);

  // Ferne Gipfel als Ring um die Kamera
  const seg = 192, R = 820, pos = [], hv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, k = i % seg;
    const n = (q) => { const i0 = Math.floor(q), f = q - i0, s = f * f * (3 - 2 * f); return hash1(i0 % 1000) * (1 - s) + hash1((i0 + 1) % 1000) * s; };
    const H = 40 + n(k / 6) * 110 + n(k / 2 + 50) * 35 + hash1(k * 7 + 1) * 10;
    const r = R + (n(k / 4 + 20) - 0.5) * 120;
    pos.push(Math.cos(a) * r, -120, Math.sin(a) * r, Math.cos(a) * r, H, Math.sin(a) * r); hv.push(0, 1);
    if (i < seg) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setAttribute('aH', new THREE.Float32BufferAttribute(hv, 1)); mg.setIndex(idx);
  const mUni = { uHor: uni.uHor, uSunC: uni.uSunC };
  const mtn = new THREE.Mesh(mg, new THREE.ShaderMaterial({
    fog: false, uniforms: mUni, side: THREE.DoubleSide,
    vertexShader: 'attribute float aH; varying float vH; varying vec3 vP; void main(){ vH = aH; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uHor, uSunC; varying float vH; varying vec3 vP;
      void main(){
        vec3 rock = vec3(0.42, 0.5, 0.66), snow = mix(vec3(0.95, 0.97, 1.0), uSunC, 0.3);
        vec3 c = mix(rock, snow, smoothstep(0.45, 0.7, vH));
        c = mix(uHor, c, 0.65 * smoothstep(0.3, 1.0, vH));
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  mtn.renderOrder = -1; mtn.frustumCulled = false; scene.add(mtn);
  // nähere, dunklere Kette davor für Tiefe
  const near = new THREE.Mesh(ring(140, 560, 25, 70, 33), new THREE.ShaderMaterial({ fog: false, uniforms: mUni, side: THREE.DoubleSide, vertexShader: mtn.material.vertexShader,
    fragmentShader: `uniform vec3 uHor, uSunC; varying float vH; void main(){ vec3 rock = vec3(0.3, 0.37, 0.52), snow = mix(vec3(0.9, 0.94, 1.0), uSunC, 0.35); vec3 c = mix(rock, snow, smoothstep(0.55, 0.8, vH)); c = mix(uHor, c, 0.8 * smoothstep(0.4, 1.0, vH)); gl_FragColor = vec4(c, 1.0); }` }));
  near.renderOrder = -1; near.frustumCulled = false; scene.add(near);

  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0xe8eef6, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3e2, 2.6); sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 10; sc.far = 400;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  scene.fog = new THREE.Fog(KEYS[0].hor.getHex(), 120, 520);
  const tmp = new THREE.Color();
  return {
    sun, hemi,
    setShadowSize(n) { sun.shadow.mapSize.set(n, n); },
    update(camPos, dist, playerPos) {
      sky.position.copy(camPos); mtn.position.set(camPos.x, camPos.y - 70, camPos.z); near.position.set(camPos.x, camPos.y - 75, camPos.z);
      let i = 0; while (i < KEYS.length - 2 && dist > KEYS[i + 1].d) i++;
      const A = KEYS[i], B = KEYS[i + 1], t = Math.min(1, Math.max(0, (dist - A.d) / (B.d - A.d)));
      const el = (A.elev + (B.elev - A.elev) * t) * Math.PI / 180;
      sunDir.set(0.42 * Math.cos(el), Math.sin(el), -0.9 * Math.cos(el)).normalize();
      uni.uZen.value.copy(A.zen).lerp(B.zen, t); uni.uHor.value.copy(A.hor).lerp(B.hor, t); uni.uSunC.value.copy(A.sun).lerp(B.sun, t);
      scene.fog.color.copy(uni.uHor.value);
      sun.color.copy(uni.uSunC.value); sun.intensity = A.si + (B.si - A.si) * t;
      hemi.intensity = A.hemi + (B.hemi - A.hemi) * t; hemi.color.copy(tmp.copy(uni.uZen.value).lerp(C(0xffffff), 0.55));
      sun.position.copy(playerPos).addScaledVector(sunDir, 200); sun.target.position.copy(playerPos);
      return uni.uHor.value;
    },
  };
}
