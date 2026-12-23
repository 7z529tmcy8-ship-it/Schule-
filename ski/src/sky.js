// Tiefblauer Alpenhimmel mit Sonne, ferner Horizont-Kette, kühles Licht mit bläulichen Schatten.
import * as THREE from 'three';
import { hash1 } from './noise.js';
import { sunDir } from './world.js';
import { THEME } from './theme.js';

export function createSky(scene) {
  const K = THEME.sky, Lt = THEME.light, uni = { uZen: { value: new THREE.Color(K.zen) }, uHor: { value: new THREE.Color(K.hor) }, uSun: { value: sunDir }, uSunC: { value: new THREE.Color(K.sunC) }, uLo: { value: new THREE.Vector3(...K.ringLo) }, uHi: { value: new THREE.Vector3(...K.ringHi) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: uni,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 uZen, uHor, uSun, uSunC; varying vec3 vD;
      void main(){ float h = max(vD.y, 0.0); vec3 c = mix(uHor, uZen, pow(h, 0.42));
        c = mix(c, uHor, smoothstep(0.0, -0.2, vD.y));
        float sd = max(dot(normalize(vD), normalize(uSun)), 0.0);
        c += uSunC * (pow(sd, 1400.0) * 4.0 + pow(sd, 60.0) * 0.22 + pow(sd, 8.0) * 0.08);
        gl_FragColor = vec4(c, 1.0); }`,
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
  ring.renderOrder = -1; ring.frustumCulled = false; scene.add(ring);

  const hemi = new THREE.HemisphereLight(Lt.hemiSky, Lt.hemiGround, Lt.hemiI); scene.add(hemi);
  const sun = new THREE.DirectionalLight(Lt.sun, Lt.sunI); sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = -50; sc.right = 50; sc.top = 50; sc.bottom = -50; sc.near = 10; sc.far = 420;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  scene.fog = new THREE.Fog(...THEME.fog);
  return {
    sun, hemi,
    setShadowSize(n) { sun.shadow.mapSize.set(n, n); },
    update(camPos, _dist, playerPos) {
      sky.position.copy(camPos); ring.position.set(camPos.x, camPos.y - 380, camPos.z);
      sun.position.copy(playerPos).addScaledVector(sunDir, 220); sun.target.position.copy(playerPos);
      return uni.uHor.value;
    },
  };
}
