// Aussehen des Sandboards nach einem Werkstatt-Design: Form, Ober-/Unterseite, Schriftzug, Logo, Bindungen.
// Wird vom Fahrer (Verfolgerkamera), der Ego-Sicht und der Werkstatt gemeinsam benutzt. Nur Darstellung.
import * as THREE from 'three';
import { DEFAULT, sanitize } from './board-design.js';

const M = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; return m; }

// ---------- Form: halbe Breite hw(u,v) und Aufbiegung yb(v); v = -1 Nose (vorn, -z), v = +1 Tail
const SHAPE = {
  klassik: { hw: (v, W) => { const a = Math.abs(v), e = 0.8; if (a <= e) return W / 2 * (1 - 0.06 * Math.cos(Math.PI * a / (2 * e))); const q = (a - e) / (1 - e); return W / 2 * 0.94 * Math.sqrt(Math.max(0, 1 - q * q)) + 0.004; },
    yb: (v) => { const a = Math.abs(v); return a > 0.68 ? ((a - 0.68) / 0.32) ** 2 * 0.1 : 0; } },
  twin: { hw: (v, W) => { const a = Math.abs(v), e = 0.86; if (a <= e) return W / 2 * (1 - 0.035 * Math.cos(Math.PI * a / (2 * e))); const q = (a - e) / (1 - e); return W / 2 * 0.965 * Math.max(0, 1 - q ** 4) ** 0.5 + 0.004; },
    yb: (v) => { const a = Math.abs(v); return a > 0.72 ? ((a - 0.72) / 0.28) ** 2 * 0.11 : 0; } },
  pfeil: { hw: (v, W) => { const a = Math.abs(v), e = v < 0 ? 0.74 : 0.86, s = 1 - 0.09 * v; if (a <= e) return W / 2 * s * (1 - 0.05 * Math.cos(Math.PI * a / (2 * e))); const q = (a - e) / (1 - e); return W / 2 * s * 0.95 * Math.sqrt(Math.max(0, 1 - q * q)) + 0.004; },
    yb: (v) => (v < -0.62 ? ((-v - 0.62) / 0.38) ** 2 * 0.15 : v > 0.82 ? ((v - 0.82) / 0.18) ** 2 * 0.035 : 0) },
  retro: { hw: (v, W) => { const a = Math.abs(v), e = 0.9; if (a <= e) return W / 2; const q = (a - e) / (1 - e); return W / 2 * Math.max(0, 1 - q ** 6) ** 0.5 * (1 - 0.1 * q) + 0.004; },
    yb: (v) => { const a = Math.abs(v); return a > 0.8 ? ((a - 0.8) / 0.2) ** 2 * 0.07 : 0; } },
  fisch: { hw: (v, W) => { const a = Math.abs(v), s = 1 - 0.07 * v; if (v < 0) { const e = 0.74; if (a <= e) return W / 2 * s * (1 - 0.04 * Math.cos(Math.PI * a / (2 * e))); const q = (a - e) / (1 - e); return W / 2 * s * 0.96 * Math.sqrt(Math.max(0, 1 - q * q)) + 0.004; } return W / 2 * s * (1 - 0.18 * Math.max(0, (v - 0.75) / 0.25) ** 2); },
    yb: (v) => (v < -0.62 ? ((-v - 0.62) / 0.38) ** 2 * 0.14 : 0),
    notch: (u, v, L) => (v > 0.8 ? (1 - Math.abs(u)) * ((v - 0.8) / 0.2) * 0.075 * L : 0) },   // Schwalbenschwanz am Tail
};

/** Board-Gitter wie bisher (Gruppen: 0 Oberseite, 1 Unterseite, 2 Kante) mit wählbarer Form */
export function boardGeometry(shape = 'klassik', L = 1.56, W = 0.31, T = 0.022) {
  const S = SHAPE[shape] ?? SHAPE.klassik, nu = 6, nv = 40, pos = [], uv = [], idx = [], groups = [];
  const P = (u, v, top) => { const x = u * S.hw(v, W), z = v * L / 2 - (S.notch ? S.notch(u, v, L) : 0); pos.push(x, S.yb(v) + (top ? T : 0), z); uv.push(u * 0.5 + 0.5, 0.5 - v * 0.5); return pos.length / 3 - 1; };
  for (const top of [1, 0]) {
    const base = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P(-1 + (2 * i) / nu, -1 + (2 * j) / nv, top);
    const start = idx.length;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (top) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
    groups.push([start, idx.length - start, top ? 0 : 1]);
  }
  const s0 = idx.length;
  for (const side of [-1, 1]) for (let j = 0; j < nv; j++) {
    const a = P(side, -1 + (2 * j) / nv, 1), b = P(side, -1 + (2 * (j + 1)) / nv, 1), c = P(side, -1 + (2 * j) / nv, 0), d = P(side, -1 + (2 * (j + 1)) / nv, 0);
    if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  // Tail-Kante (nur Fischschwanz sichtbar offen): Ober- und Unterseite am Ende verbinden
  for (let i = 0; i < nu; i++) { const a = P(-1 + (2 * i) / nu, 1, 1), b = P(-1 + (2 * (i + 1)) / nu, 1, 1), c = P(-1 + (2 * i) / nu, 1, 0), d = P(-1 + (2 * (i + 1)) / nu, 1, 0); idx.push(a, c, b, b, c, d); }
  for (let i = 0; i < nu; i++) { const a = P(-1 + (2 * i) / nu, -1, 1), b = P(-1 + (2 * (i + 1)) / nu, -1, 1), c = P(-1 + (2 * i) / nu, -1, 0), d = P(-1 + (2 * (i + 1)) / nu, -1, 0); idx.push(a, b, c, b, d, c); }
  groups.push([s0, idx.length - s0, 2]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  for (const [s, c, m] of groups) g.addGroup(s, c, m);
  g.computeVertexNormals(); return g;
}

// ---------- Texturen (256 x 1024; oben im Bild = Nose)
const CW = 256, CH = 1024;
const FONT = { kraeftig: 'italic 900 {s}px sans-serif', klar: '700 {s}px sans-serif', klassisch: 'italic bold {s}px serif', technik: 'bold {s}px monospace' };
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
function canvas() { if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') return new OffscreenCanvas(CW, CH); const c = document.createElement('canvas'); c.width = CW; c.height = CH; return c; }
/** Schriftzug längs auf das Board, passend skaliert */
function word(x, text, font, color, cy, maxLen = 600, maxH = 92) {
  if (!text || text === 'keins') return;
  let s = maxH; x.font = FONT[font].replace('{s}', s); const w = x.measureText(text).width; if (w > maxLen) { s = Math.floor(s * maxLen / w); x.font = FONT[font].replace('{s}', s); }
  x.save(); x.translate(CW / 2, cy); x.rotate(-Math.PI / 2); x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 0, 0); x.restore();
}
function logo(x, kind, c, cy) {
  if (kind === 'keins') return;
  x.save(); x.translate(CW / 2, cy); x.fillStyle = c; x.strokeStyle = c; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (kind === 'stempel') {
    x.lineWidth = 8; x.beginPath(); x.arc(0, 0, 78, 0, Math.PI * 2); x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 64, 0, Math.PI * 2); x.stroke();
    x.font = 'italic 900 58px sans-serif'; x.fillText('UP!', 0, -6); x.font = '800 17px sans-serif'; x.fillText('STUDIOS', 0, 36);
  } else if (kind === 'sonne') {
    x.beginPath(); x.arc(0, 18, 50, Math.PI, 0); x.fill();
    for (let k = 0; k < 9; k++) { const a = Math.PI + (k + 0.5) * Math.PI / 9; x.save(); x.translate(Math.cos(a) * 64, 18 + Math.sin(a) * 64); x.rotate(a + Math.PI / 2); x.fillRect(-4, -14, 8, 22); x.restore(); }
    x.fillRect(-90, 26, 180, 7); x.fillRect(-70, 42, 140, 6); x.font = 'italic 900 34px sans-serif'; x.fillText('UP!STUDIOS', 0, 82);
  } else if (kind === 'band') {
    x.fillRect(-CW / 2, -34, CW, 68); x.fillStyle = lum(c) > 0.55 ? '#15161a' : '#ffffff'; x.font = 'italic 900 34px sans-serif'; x.fillText('UP!STUDIOS', 0, 2);
    x.fillStyle = c; x.fillRect(-CW / 2, 44, CW, 8);
  } else if (kind === 'monogramm') {
    const r = 22, w = 150, h = 150; x.beginPath(); x.moveTo(-w / 2 + r, -h / 2); x.arcTo(w / 2, -h / 2, w / 2, h / 2, r); x.arcTo(w / 2, h / 2, -w / 2, h / 2, r); x.arcTo(-w / 2, h / 2, -w / 2, -h / 2, r); x.arcTo(-w / 2, -h / 2, w / 2, -h / 2, r); x.fill();
    x.fillStyle = lum(c) > 0.55 ? '#15161a' : '#ffffff'; x.font = 'italic 900 96px sans-serif'; x.fillText('U!', 0, 6);
  }
  x.restore();
}
/** Knochen (für die Muster): Schaft mit zwei Knubbeln an jedem Ende, gedreht um den Mittelpunkt */
function boneDraw(x, cx, cy, len, ang) {
  x.save(); x.translate(cx, cy); x.rotate(ang); x.fillRect(-len / 2, -6, len, 12);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { x.beginPath(); x.arc(sx * len / 2, sy * 8, 9, 0, Math.PI * 2); x.fill(); }
  x.restore();
}
/** Oberseite: Grund, Muster, Nose- und Tail-Feld, Schriftzug, Logo */
export function drawTop(x, d) {
  const t = d.top; x.fillStyle = t.c1; x.fillRect(0, 0, CW, CH); x.fillStyle = t.c2;
  if (t.pattern === 'streifen') for (let i = -4; i < 12; i++) { x.save(); x.translate(0, i * 120); x.rotate(-0.5); x.fillRect(-80, 0, 520, 36); x.restore(); }
  else if (t.pattern === 'verlauf') { const g = x.createLinearGradient(0, 140, 0, CH - 140); g.addColorStop(0, t.c1); g.addColorStop(1, t.c2); x.fillStyle = g; x.fillRect(0, 0, CW, CH); }
  else if (t.pattern === 'wellen') { x.lineWidth = 14; x.strokeStyle = t.c2; for (let k = 0; k < 11; k++) { x.beginPath(); for (let y = 0; y <= CW; y += 8) { const yy = 150 + k * 70 + Math.sin(y / 40 + k * 0.7) * 18; if (y) x.lineTo(y, yy); else x.moveTo(y, yy); } x.stroke(); } }
  else if (t.pattern === 'zickzack') { for (let k = 0; k < 10; k++) { const y = 160 + k * 74; x.beginPath(); x.moveTo(0, y); for (let i = 0; i <= 8; i++) x.lineTo(i * 32, y + (i % 2 ? 26 : 0)); for (let i = 8; i >= 0; i--) x.lineTo(i * 32, y + 22 + (i % 2 ? 26 : 0)); x.fill(); } }
  else if (t.pattern === 'punkte') { for (let j = 0; j < 22; j++) for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(22 + i * 43 + (j % 2) * 21, 160 + j * 33, 9, 0, Math.PI * 2); x.fill(); } }
  else if (t.pattern === 'raute') { for (let j = 0; j < 14; j++) for (let i = 0; i < 4; i++) { const cx = 32 + i * 64 + (j % 2) * 32, cy = 170 + j * 52; x.beginPath(); x.moveTo(cx, cy - 22); x.lineTo(cx + 20, cy); x.lineTo(cx, cy + 22); x.lineTo(cx - 20, cy); x.closePath(); x.fill(); } }
  else if (t.pattern === 'strahlen') { for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; x.beginPath(); x.moveTo(128, 512); x.lineTo(128 + Math.cos(a) * 900, 512 + Math.sin(a) * 900); x.lineTo(128 + Math.cos(a + 0.12) * 900, 512 + Math.sin(a + 0.12) * 900); x.closePath(); x.fill(); } x.beginPath(); x.arc(128, 512, 54, 0, Math.PI * 2); x.fill(); }
  else if (t.pattern === 'kristall') { x.lineWidth = 6; x.strokeStyle = t.c2; for (let k = 0; k < 9; k++) { const cy = 190 + k * 80, cx = k % 2 ? 80 : 176; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34); x.stroke(); } } }
  else if (t.pattern === 'facetten') { for (let j = 0; j < 9; j++) for (let i = 0; i < 2; i++) { const y0 = 140 + j * 84, x0 = i * 128; x.globalAlpha = 0.35 + ((i + j) % 3) * 0.3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + 128, y0 + 42); x.lineTo(x0 + 64, y0 + 84); x.closePath(); x.fill(); } x.globalAlpha = 1; }
  else if (t.pattern === 'flammen') { for (let k = 0; k < 7; k++) { const cx = 18 + k * 37, h = 260 + (k % 3) * 90; x.beginPath(); x.moveTo(cx - 20, CH - 140); x.quadraticCurveTo(cx - 26, CH - 140 - h * 0.5, cx + 6, CH - 140 - h); x.quadraticCurveTo(cx + 2, CH - 140 - h * 0.45, cx + 20, CH - 140); x.closePath(); x.fill(); } }
  else if (t.pattern === 'legende') { x.lineWidth = 10; x.strokeStyle = t.c2; x.strokeRect(22, 160, CW - 44, CH - 320); x.lineWidth = 4; x.strokeRect(38, 176, CW - 76, CH - 352); for (const cy of [330, 694]) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 18 : 44; x.lineTo(128 + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.fill(); } }
  else if (t.pattern === 'knochen') { for (let j = 0; j < 7; j++) for (let i = 0; i < 2; i++) { const cx = 70 + i * 116 + (j % 2) * 0, cy = 210 + j * 100 + i * 50; boneDraw(x, cx, cy, 70, 0.6); boneDraw(x, cx, cy, 70, -0.6); } }
  else if (t.pattern === 'silbon') {
    // Silbón-Board: schwarz, Knochen in Elfenbein, goldener Schädel in der Mitte, feine Linien in der zweiten Farbe
    x.fillStyle = '#0d0d10'; x.fillRect(0, 0, CW, CH); x.strokeStyle = t.c2; x.lineWidth = 3; x.strokeRect(18, 150, CW - 36, CH - 300);
    x.fillStyle = '#efe6cf'; for (const cy of [250, 360, 664, 774]) { boneDraw(x, 128, cy, 120, 0.5); boneDraw(x, 128, cy, 120, -0.5); }
    x.fillStyle = '#f2c230'; x.fillRect(78, 452, 100, 84); x.fillRect(92, 536, 72, 30); x.fillStyle = '#0d0d10'; x.fillRect(94, 478, 26, 22); x.fillRect(136, 478, 26, 22); x.fillRect(122, 508, 12, 14);
    for (let k = 0; k < 4; k++) x.fillRect(98 + k * 17, 544, 6, 14);
  }
  else if (t.pattern === 'blitz') { x.beginPath(); x.moveTo(170, 150); x.lineTo(60, 520); x.lineTo(140, 520); x.lineTo(80, 880); x.lineTo(210, 440); x.lineTo(125, 440); x.lineTo(190, 150); x.fill(); }
  x.fillStyle = t.nose; x.fillRect(0, 0, CW, 140);
  x.fillStyle = t.tail; x.fillRect(0, CH - 140, CW, 140);
  const logoOn = d.text.logo !== 'keins';
  word(x, d.text.word, d.text.font, d.text.color, logoOn ? 430 : 512, logoOn ? 500 : 640);
  logo(x, d.text.logo, d.text.logoColor, 760);
}
/** Unterseite: Grund, Muster, Spitzenfeld, optionaler Schriftzug */
export function drawBase(x, d) {
  const b = d.base; x.fillStyle = b.c1; x.fillRect(0, 0, CW, CH); x.fillStyle = b.c2;
  if (b.pattern === 'pfeile') for (let k = 0; k < 4; k++) { const y = 180 + k * 180; x.beginPath(); x.moveTo(20, y + 100); x.lineTo(128, y); x.lineTo(236, y + 100); x.lineTo(236, y + 144); x.lineTo(128, y + 44); x.lineTo(20, y + 144); x.fill(); }
  else if (b.pattern === 'streifen') { x.fillRect(52, 80, 28, CH - 80); x.fillRect(176, 80, 28, CH - 80); x.fillRect(118, 80, 20, CH - 80); }
  else if (b.pattern === 'verlauf') { const g = x.createLinearGradient(0, 80, 0, CH); g.addColorStop(0, b.c2); g.addColorStop(1, b.c1); x.fillStyle = g; x.fillRect(0, 0, CW, CH); }
  else if (b.pattern === 'raster') { for (let y = 120; y < CH; y += 64) x.fillRect(0, y, CW, 6); for (let i = 1; i < 4; i++) x.fillRect(i * 64 - 3, 80, 6, CH); }
  x.fillStyle = b.tip; x.fillRect(0, 0, CW, 80);
  x.save(); x.translate(CW, 0); x.scale(-1, 1);   // von unten gesehen ist die Breite gespiegelt
  word(x, b.word, d.text.font, lum(b.c1) > 0.55 ? '#15161a' : '#ffffff', 560, 640, 96); x.restore();
}
function tex(draw, d) {
  const c = canvas(), x = c.getContext('2d'); draw(x, d);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/**
 * Board mit Bindungen und Boots nach einem Design. group: zum Einhängen; apply(design): ändert alles sofort.
 * Position der Bindungen und Boots bleibt wie bisher (Fahrer steht immer gleich).
 */
export function createBoardModel(design = DEFAULT) {
  const group = new THREE.Group();
  const topMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.05 }), baseMat = new THREE.MeshStandardMaterial({ roughness: 0.5 }), edgeMat = M(0x9aa3ad, 0.3, 0.8);
  const deck = new THREE.Mesh(new THREE.BufferGeometry(), [topMat, baseMat, edgeMat]); deck.castShadow = true; group.add(deck);
  // Bindungen: Grundplatte, Highback, zwei Riemen; Boots fest darin (wie bisher)
  const bind = M(0x22252b, 0.5), strap = M(0xff7a1a, 0.5), bootM = M(0x3a2a22, 0.7), sole = M(0x15161a, 0.8);
  const boots = [], flats = [];
  for (const z of [-0.26, 0.26]) {
    const fg = new THREE.Group(); fg.position.z = z; fg.rotation.y = z < 0 ? -0.21 : 0.26; group.add(fg);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 10), M(0x9aa3ad, 0.35, 0.7)); disc.position.y = 0.03; fg.add(disc);
    fg.add(box(0.28, 0.025, 0.21, bind, 0, 0.024, 0), box(0.035, 0.26, 0.2, bind, -0.13, 0.04, 0), box(0.12, 0.04, 0.015, bind, -0.07, 0.05, 0.1), box(0.12, 0.04, 0.015, bind, -0.07, 0.05, -0.1));
    for (const b of [box(0.3, 0.035, 0.17, sole, 0.01, 0.045, 0), box(0.28, 0.13, 0.155, bootM, 0.01, 0.075, 0), box(0.16, 0.13, 0.145, bootM, -0.05, 0.2, 0)]) { b.userData.boot = true; boots.push(b); fg.add(b); }
    for (const b of [box(0.07, 0.035, 0.215, strap, 0.08, 0.17, 0), box(0.045, 0.035, 0.22, strap, -0.03, 0.28, 0)]) { boots.push(b); fg.add(b); }   // Riemen liegen auf den Boots
    const flat = box(0.07, 0.012, 0.2, strap, 0.05, 0.042, 0); flat.visible = false; flat.userData.flat = true; flats.push(flat); fg.add(flat);   // Riemen-Andeutung ohne Boots (Werkstatt)
  }
  let last = '';
  function apply(dIn) {
    const d = sanitize(dIn), key = JSON.stringify({ ...d, id: 0, name: 0 }); if (key === last) return; last = key;
    const g = boardGeometry(d.shape, d.len, d.wid); deck.geometry.dispose(); deck.geometry = g;
    topMat.map?.dispose(); baseMat.map?.dispose(); topMat.map = tex(drawTop, d); baseMat.map = tex(drawBase, d); topMat.needsUpdate = true; baseMat.needsUpdate = true;
    bind.color.set(d.bind.plate); strap.color.set(d.bind.strap);
  }
  apply(design);
  return { group, deck, apply, setBoots(v) { for (const b of boots) b.visible = v; for (const f of flats) f.visible = !v; }, materials: { topMat, baseMat, bind, strap } };
}
