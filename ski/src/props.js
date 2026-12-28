// Kulissen-Bausteine der Sahara: Schilder, Start-/Zieltor, Wegweiser.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { propMat, boxG } from './world.js';

export const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export function textBoard(w, h, lines, bg = '#ffffff', fg = '#14181f') {
  const t = tex(512, Math.round(512 * h / w), (x, W, H) => {
    x.fillStyle = bg; x.fillRect(0, 0, W, H); x.textBaseline = 'middle';
    lines.forEach(([txt, color, size = 60, dot], i) => {
      const y = (H / lines.length) * (i + 0.5); x.font = `bold ${size}px sans-serif`;
      if (dot) { x.fillStyle = dot; x.beginPath(); x.arc(46, y, size * 0.36, 0, 7); x.fill(); x.fillStyle = color ?? fg; x.textAlign = 'left'; x.fillText(txt, 90, y); }
      else { x.fillStyle = color ?? fg; x.textAlign = 'center'; x.fillText(txt, W / 2, y); }
    });
  });
  // dünne Tafel: Schrift auf Vorder- und Rückseite lesbar
  const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 }), edge = new THREE.MeshStandardMaterial({ color: bg, roughness: 0.7 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), [edge, edge, edge, edge, face, face]); m.castShadow = true; return m;
}
export function arch(word, color, post = 0x2a2e36) {
  const g = new THREE.Group(), w = 18;
  g.add(new THREE.Mesh(mergeGeometries([boxG(0.7, 6.4, 0.7, post, -w / 2), boxG(0.7, 6.4, 0.7, post, w / 2), boxG(w + 0.7, 0.4, 0.7, post, 0, 6.4)]), propMat));
  const b = textBoard(w - 1, 2.2, [[word, '#ffffff', 90]], color); b.position.set(0, 5.2, 0); g.add(b);
  return g;
}
export function signpost(entries, bg = '#ffffff') {
  const g = new THREE.Group(); g.add(new THREE.Mesh(boxG(0.18, 3.6, 0.18, 0x5a3e2a), propMat));
  entries.forEach(([txt, dot, dir], i) => {
    const b = textBoard(3.4, 0.7, [[`${dir < 0 ? '‹ ' : ''}${txt}${dir > 0 ? ' ›' : ''}`, '#14181f', 54, dot]], bg);
    b.position.set(dir * 1.2, 3.1 - i * 0.85, 0.12); g.add(b);
  });
  return g;
}

// ---------- Rails und Boxen
