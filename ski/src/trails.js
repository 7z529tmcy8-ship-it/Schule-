// Boardspuren im Schnee: ein schmales, dunkleres Band hinter dem Board, nur am Boden. Ring-Puffer, ein Mesh.
import * as THREE from 'three';

export function createTrails(scene, N = 360) {
  const pos = new Float32Array(N * 2 * 3), alpha = new Float32Array(N * 2), idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aA', new THREE.BufferAttribute(alpha, 1)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uC: { value: new THREE.Color(0x8ea6c8) } }]),
    vertexShader: `attribute float aA;
varying float vA;
#include <fog_pars_vertex>
void main(){
  vA = aA;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uC;
varying float vA;
#include <fog_pars_fragment>
void main(){
  gl_FragColor = vec4(uC, vA * 0.38);
  #include <fog_fragment>
}`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; scene.add(mesh);
  let n = 0, head = 0, last = null, broken = true;
  // Ring-Puffer in eine lineare Reihenfolge bringen: wir schreiben immer an das Ende und schieben bei vollem Puffer
  const pts = [];
  return {
    mesh,
    clear() { pts.length = 0; last = null; broken = true; write(); },
    /** p = Mitte unter dem Board (Boden), r = Querachse (Einheitsvektor), width = Spurbreite, on = am Boden */
    add(px, py, pz, rx, rz, width, on) {
      if (!on) { broken = true; return; }
      if (last && Math.hypot(px - last[0], pz - last[2]) < 0.45) return;
      pts.push([px, py + 0.03, pz, rx, rz, width, broken]); broken = false; last = [px, py, pz];
      if (pts.length > N) pts.shift();
      write();
    },
  };
  function write() {
    const L = pts.length;
    for (let i = 0; i < N; i++) {
      const p = pts[i]; const k = i * 2;
      if (!p) { alpha[k] = alpha[k + 1] = 0; continue; }
      const w = p[5] / 2;
      pos.set([p[0] - p[3] * w, p[1], p[2] - p[4] * w], k * 3); pos.set([p[0] + p[3] * w, p[1], p[2] + p[4] * w], (k + 1) * 3);
      const nxt = pts[i + 1], a = (i / L) * (nxt && nxt[6] ? 0 : 1) * (p[6] ? 0 : 1);   // ältere Spuren blasser, Lücken nach Sprüngen
      alpha[k] = alpha[k + 1] = Math.min(1, a * 1.4);
    }
    g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true; n = L; void head; void n;
  }
}
