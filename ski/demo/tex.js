// Prozedurale Texturen für die Tech-Demo: kachelbare Normal- und Rauheitskarten (Sandrippel, Wasser, Putz, Fels)
// und weiche Sprites (Staub, Wolken). Alles zur Laufzeit erzeugt, keine Bilddateien.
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
export function plaster(N = 256) { const a = periodicNoise(41, 14), b = periodicNoise(43, 10); return normalTex(N, (u, v) => a(u, v) * 0.6 + b((u * 3) % 1, (v * 3) % 1) * 0.4, 3, (hh) => 0.9 + hh * 0.08); }
export function rockStrata(N = 256) { const a = periodicNoise(51, 10), b = periodicNoise(53, 8); return normalTex(N, (u, v) => { const s = Math.sin(TAU * (6 * v + 0.4 * a(u, v))); return s * 0.5 + b((u * 2) % 1, (v * 2) % 1) * 0.5; }, 6, (hh) => 0.82 + hh * 0.1); }

function canvasTex(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
/** weicher Partikel-Punkt */
export const dotTex = () => canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
/** Kumuluswolke: viele weiche Ballen, oben hell, unten im Schatten */
export function cloudTex(seed) {
  let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  return canvasTex(512, 256, (x, w, h) => {
    for (let k = 0; k < 70; k++) {
      const px = 70 + r() * 372, py = 70 + r() * 110 - Math.max(0, 1 - Math.abs(px - 256) / 200) * 40, rad = 26 + r() * 52;
      const g = x.createRadialGradient(px, py - rad * 0.3, rad * 0.1, px, py, rad), top = py < 120;
      g.addColorStop(0, top ? 'rgba(255,255,255,0.9)' : 'rgba(250,246,240,0.8)'); g.addColorStop(0.6, 'rgba(240,236,232,0.45)'); g.addColorStop(1, 'rgba(225,222,225,0)');
      x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
    const sh = x.createLinearGradient(0, 120, 0, 256); sh.addColorStop(0, 'rgba(160,150,165,0)'); sh.addColorStop(1, 'rgba(150,140,155,0.55)'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = sh; x.fillRect(0, 0, w, h);
  });
}
/** Staubschleier: waagerechte, ausgefranste Bänder */
export const hazeTex = () => canvasTex(512, 128, (x, w, h) => { for (let k = 0; k < 40; k++) { const px = Math.random() * w, py = 40 + Math.random() * 48, rw = 80 + Math.random() * 180, g = x.createRadialGradient(px, py, 0, px, py, rw); g.addColorStop(0, 'rgba(240,214,170,0.22)'); g.addColorStop(1, 'rgba(240,214,170,0)'); x.save(); x.translate(px, py); x.scale(1, 0.25); x.translate(-px, -py); x.fillStyle = g; x.fillRect(px - rw, py - rw, rw * 2, rw * 2); x.restore(); } });
/** Boarddeck: Holzmaserung mit Grafik */
export const deckTex = () => canvasTex(128, 512, (x, w, h) => {
  // Deck im Outfit-Design: warmes Weiß, breites Terrakotta-Band, schmale Schieferlinie, ruhiger Schriftzug
  x.fillStyle = '#e6dfd1'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#b85a32'; x.fillRect(0, 300, w, 120); x.fillStyle = '#4b5b64'; x.fillRect(0, 430, w, 12); x.fillRect(0, 70, w, 8);
  x.fillStyle = '#4b5b64'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.save(); x.translate(64, 190); x.rotate(-Math.PI / 2); x.fillText('WHITEOUT', 0, 10); x.restore();
});
