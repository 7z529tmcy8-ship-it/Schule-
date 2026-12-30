// Boardspuren: eine Rinne hinter dem Board mit dunklen Rändern (aufgeworfener Schnee bzw. Sand), Mitte heller;
// Breite und Tiefe schwanken leicht, ältere Spuren verblassen. Nur am Boden. Ring-Puffer, ein Mesh.
import * as THREE from 'three';

export function createTrails(scene, N = 360) {
  const pos = new Float32Array(N * 2 * 3), across = new Float32Array(N * 2 * 2), alpha = new Float32Array(N * 2), side = new Float32Array(N * 2), along = new Float32Array(N * 2), idx = [];
  for (let i = 0; i < N; i++) side[i * 2 + 1] = 1;
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aA', new THREE.BufferAttribute(alpha, 1)); g.setAttribute('aS', new THREE.BufferAttribute(side, 1)); g.setAttribute('aR', new THREE.BufferAttribute(across, 2)); g.setAttribute('aL', new THREE.BufferAttribute(along, 1)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uC: { value: new THREE.Color(0x8ea6c8) }, uK: { value: 1 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uTread: { value: 0 }, uLit: { value: 1 } }]),
    vertexShader: `attribute float aA; attribute float aS; attribute float aL; attribute vec2 aR;
varying float vA; varying float vS; varying float vL; varying vec2 vR;
#include <fog_pars_vertex>
void main(){
  vA = aA; vS = aS; vL = aL; vR = aR;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uC, uSun; uniform float uK, uTread, uLit;
varying float vA; varying float vS; varying float vL; varying vec2 vR;
#include <fog_pars_fragment>
// Rinnenprofil quer zur Spur (q = -1..1): Mitte eingedrückt, Ränder aufgeworfen; beim Reifen zusätzlich Stollen
float prof(float q, float L){ float a = abs(q); float h = -0.55 * (1.0 - smoothstep(0.0, 0.78, a)) + 0.45 * smoothstep(0.55, 0.85, a) * (1.0 - smoothstep(0.85, 1.0, a));
  h += uTread * (1.0 - smoothstep(0.55, 0.7, a)) * 0.22 * step(0.5, fract(L * 3.2 + step(0.0, q) * 0.5)); return h; }
void main(){
  float e = abs(vS - 0.5) * 2.0, q = vS * 2.0 - 1.0, wob = 0.5 + 0.5 * sin(vL * 1.7) * sin(vL * 0.43 + 1.0);
  float rim = smoothstep(0.55 + 0.15 * wob, 0.95, e) * (1.0 - smoothstep(0.95, 1.0, e));
  // Normalkarte aus dem Profil: Neigung quer zur Spur (und entlang bei Stollen), beleuchtet mit der echten Sonnenrichtung
  float dq = (prof(q + 0.04, vL) - prof(q - 0.04, vL)) / 0.08, dl = (prof(q, vL + 0.05) - prof(q, vL - 0.05)) / 0.1 * uTread;
  vec3 R = vec3(vR.x, 0.0, vR.y), F = normalize(vec3(-vR.y, 0.0, vR.x)), N = normalize(vec3(0.0, 1.0, 0.0) - R * dq * 0.9 * uK - F * dl * 0.25);
  float fl0 = max(uSun.y, 0.12), lit = max(dot(N, uSun), 0.0) / fl0, rel = mix(1.0, clamp(lit, 0.25, 1.8), uLit);
  float a = vA * (0.12 + 0.5 * rim * uK + 0.55 * abs(rel - 1.0)) * (0.8 + 0.2 * wob) * (0.4 + 0.6 * uK);
  vec3 col = mix(uC * 1.08, uC * (1.0 - 0.18 * uK), rim) * rel;
  gl_FragColor = vec4(col, min(a, 0.9));
  #include <fog_fragment>
}`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; scene.add(mesh);
  let n = 0, head = 0, last = null, broken = true, dist = 0;
  // Ring-Puffer in eine lineare Reihenfolge bringen: wir schreiben immer an das Ende und schieben bei vollem Puffer
  const pts = [];
  return {
    mesh,
    /** Stärke der Spur (1 = normal; im Park flacher, damit sie nicht wie tiefe Rillen aussieht) */
    set strength(k) { mat.uniforms.uK.value = k; },
    /** Reifenprofil (Motorrad) statt Boardrinne */
    set tread(v) { mat.uniforms.uTread.value = v ? 1 : 0; },
    /** Sonnenrichtung für die Spur-Normalen */
    sun(dir, k = 1) { mat.uniforms.uSun.value.copy(dir); mat.uniforms.uLit.value = k; },
    clear() { pts.length = 0; last = null; broken = true; write(); },
    /** p = Mitte unter dem Board (Boden), r = Querachse (Einheitsvektor), width = Spurbreite, on = am Boden */
    add(px, py, pz, rx, rz, width, on) {
      if (!on) { broken = true; return; }
      if (last && Math.hypot(px - last[0], pz - last[2]) < 0.45) return;
      dist += 0.45; pts.push([px, py + 0.03, pz, rx, rz, width, broken, dist]); broken = false; last = [px, py, pz];
      if (pts.length > N) pts.shift();
      write();
    },
  };
  function write() {
    const L = pts.length;
    for (let i = 0; i < N; i++) {
      const p = pts[i]; const k = i * 2;
      if (!p) { alpha[k] = alpha[k + 1] = 0; const q = pts[L - 1]; if (q) { pos.set([q[0], q[1], q[2]], k * 3); pos.set([q[0], q[1], q[2]], (k + 1) * 3); } continue; }   // leere Plätze auf den letzten Punkt legen (sonst dünne Linie zum Ursprung)
      const w = p[5] / 2 * (1.15 + 0.15 * Math.sin(p[7] * 0.8)); along[k] = along[k + 1] = p[7];
      pos.set([p[0] - p[3] * w, p[1], p[2] - p[4] * w], k * 3); pos.set([p[0] + p[3] * w, p[1], p[2] + p[4] * w], (k + 1) * 3); across[k * 2] = across[k * 2 + 2] = p[3]; across[k * 2 + 1] = across[k * 2 + 3] = p[4];
      const nxt = pts[i + 1], a = (i / L) * (nxt && nxt[6] ? 0 : 1) * (p[6] ? 0 : 1);   // ältere Spuren blasser, Lücken nach Sprüngen
      alpha[k] = alpha[k + 1] = Math.min(1, a * 1.4);
    }
    g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true; g.attributes.aL.needsUpdate = true; g.attributes.aR.needsUpdate = true; n = L; void head; void n;
  }
}
