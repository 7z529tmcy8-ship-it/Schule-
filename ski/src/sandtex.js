// Prozedurale, kachelbare Normalkarten für SAHARA SURF (aus der Tech-Demo v2 übernommen): feine Windrippel und Wasser.
import * as THREE from 'three';

const TAU = Math.PI * 2;
// kachelbares Rauschen: Summe periodischer Wellen mit ganzzahligen Frequenzen
function periodicNoise(seed, n = 7) {
  const W = []; let s = seed * 9301 + 49297;
  const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < n; i++) W.push([1 + Math.floor(r() * 6), Math.floor(r() * 7) - 3, r() * TAU, 0.5 + r()]);
  return (u, v) => { let h = 0; for (const [a, b, p, w] of W) h += Math.sin(TAU * (a * u + b * v) + p) * w; return h / n; };
}
/** Normalkarte aus einer kachelbaren Höhenfunktion h(u, v) (u, v in 0..1) */
export function normalTex(N, h, strength, rough) {
  const H = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = h(i / N, j / N);
  const d = new Uint8Array(N * N * 4), r = rough ? new Uint8Array(N * N * 4) : null;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const g = (a, b) => H[((b + N) % N) * N + ((a + N) % N)];
    const dx = (g(i + 1, j) - g(i - 1, j)) * strength, dy = (g(i, j + 1) - g(i, j - 1)) * strength, l = Math.hypot(dx, dy, 1), o = (j * N + i) * 4;
    d[o] = (-dx / l * 0.5 + 0.5) * 255; d[o + 1] = (-dy / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = 255;
    if (r) { const v = rough(H[j * N + i], dx, dy) * 255; r[o] = r[o + 1] = r[o + 2] = v; r[o + 3] = 255; }
  }
  const mk = (a) => { const t = new THREE.DataTexture(a, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return { normal: mk(d), rough: r ? mk(r) : null };
}
/** Windrippel im Sand: feine, weiche Wellen (leicht asymmetrisch), vom Rauschen verzogen, Stärke wechselt fleckig.
 *  Kein harter Sägezahn mehr: der erzeugte im Streiflicht dunkle Streifen. */
export function sandRipples(N = 512) {
  const warp = periodicNoise(3, 8), amp = periodicNoise(11, 6), fine = periodicNoise(29, 9), br = periodicNoise(61, 7);
  return normalTex(N, (u, v) => {
    const ph = 15 * v + 1.3 * warp(u, v) + 2 * u + 0.35 * br((u * 2) % 1, (v * 2) % 1), f = ph - Math.floor(ph);
    const w = Math.sin(Math.PI * 2 * f + 0.55 * Math.sin(Math.PI * 2 * f));      // weich, leicht schief
    const a = 0.55 + 0.45 * amp(u, v);
    return w * a * 0.35 + fine((u * 4) % 1, (v * 4) % 1) * 0.05;
  }, 7, (hh, dx, dy) => 0.88 + 0.06 * Math.min(1, Math.hypot(dx, dy) * 0.5));
}
export function waterNormals(N = 256) { const a = periodicNoise(5, 12), b = periodicNoise(17, 12); return normalTex(N, (u, v) => a(u, v) + 0.5 * b((u * 2) % 1, (v * 2) % 1), 4).normal; }
