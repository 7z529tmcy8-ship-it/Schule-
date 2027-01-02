// Geisterjagd: detaillierte Gewehre für die Nahansicht (nur in der eigenen kleinen Szene vor der Kamera gezeichnet).
// Alle Waffen frei erfunden. Teile pro Material zusammengefasst (wenige Zeichenaufrufe), bewegliche Teile einzeln:
// Verschluss, Magazin, Abzug. Achse: Lauf entlang -z, Seelenachse bei y = 0, Mitte des Systems bei z = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

// ---------- Texturen (selbst gezeichnet)
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4; return t;
}
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
function woodTex() {
  return canvasTex(512, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7a4423'); gr.addColorStop(0.5, '#5e321a'); gr.addColorStop(1, '#6e3c1f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // Maserung: lange, leicht wellige Linien, dazu dunkle Poren
    for (let i = 0; i < 70; i++) {
      const y0 = rnd() * h, a = 2 + rnd() * 6, f = 0.004 + rnd() * 0.01, ph = rnd() * 6; g.strokeStyle = `rgba(${30 + rnd() * 30},${12 + rnd() * 10},4,${0.15 + rnd() * 0.3})`; g.lineWidth = 0.6 + rnd() * 1.8;
      g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = y0 + Math.sin(x * f + ph) * a + Math.sin(x * f * 3.1) * a * 0.3; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    }
    for (let i = 0; i < 3; i++) { const x = rnd() * w, y = rnd() * h; for (let r = 2; r < 9; r += 2.5) { g.strokeStyle = `rgba(25,10,3,${0.18 - r * 0.012})`; g.beginPath(); g.ellipse(x, y, r * 3.2, r * 0.7, 0, 0, 7); g.stroke(); } }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(20,8,2,${rnd() * 0.25})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 0.8); }
  });
}
function checkTex() {   // Fischhaut am Griff: feines Rautenmuster
  return canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#5a321a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(25,10,3,0.6)'; g.lineWidth = 1.2; for (let i = -w; i < w * 2; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); } }, [3, 2]);
}
function camoTex() {   // Wüstentarnung
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c4ab84'; g.fillRect(0, 0, w, h);
    for (const [c, n, r] of [['#a48a62', 26, 34], ['#8b6e4a', 18, 26], ['#d8c4a0', 14, 20], ['#6e5538', 10, 14]]) for (let i = 0; i < n; i++) { g.fillStyle = c; g.beginPath(); const x = rnd() * w, y = rnd() * h; for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28, rr = r * (0.5 + rnd()); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6); } g.fill(); }
    for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(60,40,20,${rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 1, 1); }
  }, [2, 2]);
}
function flashTex() {   // Mündungsfeuer: Stern mit heißem Kern
  return canvasTex(128, 128, (g, w, h) => {
    const c = w / 2; g.translate(c, c);
    for (let i = 0; i < 9; i++) { g.rotate(Math.PI * 2 / 9 + rnd() * 0.2); const L = c * (0.55 + rnd() * 0.45), gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.4, 'rgba(255,170,60,0.8)'); gr.addColorStop(1, 'rgba(255,90,10,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -5); g.lineTo(L, 0); g.lineTo(0, 5); g.fill(); }
    const r = g.createRadialGradient(0, 0, 0, 0, 0, c * 0.4); r.addColorStop(0, 'rgba(255,255,240,1)'); r.addColorStop(1, 'rgba(255,160,40,0)'); g.fillStyle = r; g.fillRect(-c, -c, w, h);
  });
}
function smokeTex() { return canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(220,215,205,0.7)'); r.addColorStop(1, 'rgba(220,215,205,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }); }

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const S = (o) => new THREE.MeshStandardMaterial(o);
  MAT = {
    steel: S({ color: 0x24272c, metalness: 0.9, roughness: 0.3 }), matte: S({ color: 0x3a3d41, metalness: 0.65, roughness: 0.55 }), polish: S({ color: 0xc2c6cb, metalness: 1, roughness: 0.16 }),
    wood: S({ map: woodTex(), roughness: 0.42, metalness: 0 }), check: S({ map: checkTex(), roughness: 0.8 }), rubber: S({ color: 0x151515, roughness: 0.92 }),
    tan: S({ color: 0xb59c74, roughness: 0.72, metalness: 0.12 }), camo: S({ map: camoTex(), roughness: 0.82 }), poly: S({ color: 0x1e2022, roughness: 0.7 }),
    glass: S({ color: 0x0a1422, metalness: 1, roughness: 0.03, emissive: 0x13234a, emissiveIntensity: 0.55 }), brass: S({ color: 0xd8ac4e, metalness: 1, roughness: 0.26 }),
    gold: S({ color: 0xe6bd62, metalness: 1, roughness: 0.2 }), leather: S({ color: 0x5c3820, roughness: 0.78 }), glove: S({ color: 0x4f3d2c, roughness: 0.85 }), sleeve: S({ color: 0x8c7b58, roughness: 0.95 }),
    red: S({ color: 0x9a1c14, roughness: 0.5, emissive: 0x300000 }), white: S({ color: 0xe8e2d4, roughness: 0.6 }),
    olive: S({ color: 0x5a5f45, roughness: 0.75, metalness: 0.1 }), carbon: S({ color: 0x17191b, roughness: 0.35, metalness: 0.4 }), cord: S({ color: 0xd9d2c0, roughness: 0.9 }),
    cbrass: S({ color: 0xb98a3c, metalness: 1, roughness: 0.32 }), orange: S({ color: 0xd8641e, roughness: 0.6 }),
  };
  MAT.flash = new THREE.MeshBasicMaterial({ map: flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  MAT.smoke = new THREE.MeshBasicMaterial({ map: smokeTex(), transparent: true, depthWrite: false, opacity: 0.5 });
  return MAT;
}

// ---------- Bauteile
/** Zylinder entlang z: hinten Radius r0 bei zRear, vorne Radius r1, Länge len (nach vorn = -z) */
function cyl(r0, r1, len, zRear, y = 0, x = 0, seg = 24) { const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1); g.rotateX(-Math.PI / 2); g.translate(x, y, zRear - len / 2); return g; }
function cylX(r, len, x, y, z, seg = 12) { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return g; }
function box(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); return g; }
function sph(r, x, y, z, sx = 1, sy = 1, sz = 1) { const g = new THREE.SphereGeometry(r, 16, 12); g.scale(sx, sy, sz); g.translate(x, y, z); return g; }
function ringZ(r, tube, z, y = 0, x = 0, arc = Math.PI * 2) { const g = new THREE.TorusGeometry(r, tube, 8, 28, arc); g.translate(x, y, z); return g; }
function ringX(r, tube, x, y, z, arc = Math.PI * 2, rot = 0) { const g = new THREE.TorusGeometry(r, tube, 8, 24, arc); g.rotateZ(rot); g.rotateY(Math.PI / 2); g.translate(x, y, z); return g; }
/** Seitenriss (z, y) als Fläche, quer (x) extrudiert, mit runden Kanten: Schaft, Griff */
function profile(pts, width, bevel = 0.006) {
  const sh = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 3, curveSegments: 6 });
  g.rotateY(-Math.PI / 2); g.translate(width / 2 - bevel, 0, 0);   // rotateY(-90°): Profil-x wird Welt-z, Tiefe wird Welt-x (danach mittig)
  return g;
}
function profileH(pts, holes, width, bevel = 0.005) {
  const sh = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
  for (const hp of holes) { const p = new THREE.Path(); hp.forEach(([z, y], i) => (i ? p.lineTo(z, y) : p.moveTo(z, y))); sh.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 3, curveSegments: 6 });
  g.rotateY(-Math.PI / 2); g.translate(width / 2 - bevel, 0, 0); return g;
}
/** Teile sammeln (je Material) und am Ende zu wenigen Meshes zusammenfügen */
function parts() {
  const M = new Map();
  return {
    add(m, ...gs) { if (!M.has(m)) M.set(m, []); for (const g of gs) M.get(m).push(g.index ? g.toNonIndexed() : g); },
    build(parent, shadow = false) { for (const [m, gs] of M) { const mesh = new THREE.Mesh(mergeGeometries(gs), m); mesh.castShadow = shadow; parent.add(mesh); } M.clear(); },
  };
}
/** Zielfernrohr: Mittelrohr, Objektiv- und Okularglocke, Türme mit Riffelung, Vergrößerungsring, Linsen, Ringe auf Montage */
function scope(Pa, m, o) {
  const { y, r, zf, zr, obj, oc = r * 1.5, rings = [], shade = 0, caps = false, big = false } = o;
  const len = zr - zf, objL = 0.075, ocL = 0.07, tubeL = len - objL - ocL;
  Pa.add(m.steel,
    cyl(r, r, tubeL, zr - ocL, y), cyl(r, obj, 0.035, zf + objL, y), cyl(obj, obj, objL - 0.035, zf + objL - 0.035, y), ringZ(obj, 0.0022, zf + 0.002, y),
    cyl(oc, r * 1.02, 0.03, zr - ocL + 0.03, y), cyl(oc * 0.98, oc, ocL - 0.03, zr, y), ringZ(oc * 0.99, 0.002, zr - 0.004, y));
  if (shade) Pa.add(m.steel, cyl(obj * 1.01, obj * 1.01, shade, zf, y), ringZ(obj * 1.01, 0.0025, zf - shade + 0.002, y));
  // Türme: Höhe oben, Seite rechts, Parallaxe links; Kappe mit Riffeln
  const tz = zf + objL + tubeL * 0.52, th = big ? 0.03 : 0.022, tr = big ? 0.016 : 0.012;
  const turret = (x, yy, rot) => {
    const gs = [cyl(tr * 1.05, tr * 1.05, th * 0.35, 0, 0, 0, 20), cyl(tr, tr, th, 0, 0, 0, 30)];
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; gs.push(box(0.0016, 0.0016, th * 0.55, Math.cos(a) * tr, Math.sin(a) * tr, -th * 0.6)); }
    const g = mergeGeometries(gs.map((q) => q.toNonIndexed())); g.rotateX(Math.PI / 2); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 0, rot))); g.translate(x, yy, tz); return g;
  };
  Pa.add(m.matte, turret(0, y + r * 0.95, 0), turret(r * 0.95, y, -Math.PI / 2), turret(-r * 0.95, y, Math.PI / 2));
  Pa.add(m.white, box(0.0012, 0.004, 0.0012, 0, y + r + th * 0.9, tz + tr * 1.02));   // Nullmarke
  Pa.add(m.matte, box(r * 2.2, r * 1.7, tubeL * 0.18, 0, y, tz));   // Sattel
  // Vergrößerungsring mit Hebel und Riffelband
  const pz = zr - ocL - 0.012; Pa.add(m.matte, cyl(r * 1.25, r * 1.25, 0.028, pz, y)); for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; Pa.add(m.steel, box(0.0022, 0.0022, 0.026, Math.cos(a) * r * 1.27, y + Math.sin(a) * r * 1.27, pz - 0.014)); }
  Pa.add(m.matte, box(0.006, 0.012, 0.01, r * 0.9, y + r * 1.3, pz - 0.014, 0, 0, -0.6));
  Pa.add(m.glass, cyl(obj * 0.9, obj * 0.9, 0.002, zf + 0.006, y, 0, 32), cyl(oc * 0.8, oc * 0.8, 0.002, zr - 0.006, y, 0, 32));
  if (caps) {   // aufgeklappte Schutzdeckel
    Pa.add(m.poly, cyl(obj * 1.08, obj * 1.08, 0.012, zf - (shade || 0) + 0.01, y), box(obj * 2, 0.004, obj * 1.9, 0, y + obj * 1.05 + obj * 0.95, zf - (shade || 0) - 0.002, Math.PI / 2 - 0.25));
    Pa.add(m.poly, cyl(oc * 1.08, oc * 1.08, 0.012, zr + 0.008, y), box(oc * 2, 0.004, oc * 1.9, oc * 1.0, y, zr + 0.01 + oc * 0.95, 0, -Math.PI / 2 + 0.3, Math.PI / 2));
  }
  for (const z of rings) {
    Pa.add(m.steel, ringZ(r * 1.05, r * 0.22, z, y, 0), box(r * 2.4, 0.008, 0.016, 0, y + r * 1.25, z), box(r * 2.2, y - r * 0.9, 0.018, 0, (y - r * 0.9) / 2 + 0.006, z));
    Pa.add(m.polish, cyl(0.0028, 0.0028, 0.006, z + 0.009, y + r * 1.25, r * 1.2, 10), cyl(0.0028, 0.0028, 0.006, z + 0.009, y + r * 1.25, -r * 1.2, 10));   // Schrauben
  }
  return { y, eyeZ: zr };
}
/** Hände: rechts am Griff (Finger um den Griff, Zeigefinger am Abzug), links unter dem Vorderschaft */
function hands(Pa, m, grip, fore) {
  const [gx, gy, gz, ga] = grip;
  const R = [box(0.05, 0.075, 0.085, gx + 0.005, gy, gz + 0.012, ga), ...[0, 1, 2].map((i) => box(0.054, 0.019, 0.026, gx, gy - 0.022 - i * 0.021, gz - 0.034 + i * 0.004, ga)), box(0.018, 0.016, 0.05, gx + 0.03, gy + 0.03, gz - 0.02, 0.3, 0, 0.4)];
  Pa.add(m.glove, ...R);
  const [fx, fy, fz] = fore;
  Pa.add(m.glove, box(0.065, 0.03, 0.09, fx, fy, fz), ...[0, 1, 2, 3].map((i) => box(0.012, 0.045, 0.018, fx + 0.03, fy + 0.02, fz - 0.03 + i * 0.02)), box(0.014, 0.04, 0.05, fx - 0.03, fy + 0.025, fz + 0.01));
}

// ---------- Die drei Gewehre
function duna7(m, o = {}) {
  const g = new THREE.Group(), Pa = parts();
  // Schaft aus Nussbaum: Vorderschaft, Hals, Pistolengriff, Backe, Kolben
  Pa.add(m.wood, profile([[-0.44, -0.004], [-0.06, -0.008], [0.05, -0.018], [0.11, -0.012], [0.17, 0.006], [0.36, 0.012], [0.415, 0.016], [0.43, -0.12], [0.36, -0.115], [0.14, -0.062], [0.085, -0.06], [0.075, -0.1], [0.05, -0.115], [0.02, -0.108], [0.03, -0.06], [-0.03, -0.042], [-0.42, -0.034], [-0.445, -0.022]], 0.046));
  Pa.add(m.check, box(0.049, 0.035, 0.035, 0, -0.08, 0.055, 0.45), box(0.049, 0.022, 0.12, 0, -0.028, -0.25));
  Pa.add(m.rubber, box(0.05, 0.14, 0.02, 0, -0.052, 0.436, 0.05));
  Pa.add(m.poly, box(0.047, 0.03, 0.03, 0, -0.019, -0.452));   // Schaftkappe aus Ebenholz
  Pa.add(m.steel, box(0.004, 0.014, 0.012, 0, 0.012, -0.7), box(0.012, 0.006, 0.03, 0, 0.007, -0.7));   // Korn
  // System, Lauf, Mündung
  Pa.add(m.steel, cyl(0.0165, 0.0165, 0.22, 0.11), cyl(0.0125, 0.0088, 0.62, -0.1, 0, 0, 24), cyl(0.0095, 0.0095, 0.012, -0.72), ringZ(0.009, 0.0015, -0.732));
  Pa.add(m.poly, cyl(0.0045, 0.0045, 0.004, -0.733, 0, 0, 12));   // Bohrung
  Pa.add(m.poly, box(0.01, 0.018, 0.06, 0.016, 0.004, 0.02));   // Auswurffenster
  Pa.add(m.polish, cyl(0.011, 0.011, 0.055, 0.05, 0.004, 0.008, 16));   // Verschluss im Fenster
  // Gravur auf dem System (Goldfäden)
  for (let i = 0; i < 6; i++) Pa.add(m.gold, box(0.0012, 0.0012, 0.028, 0.0168 * Math.cos(-0.5 + i * 0.12), 0.0168 * Math.sin(-0.5 + i * 0.12), -0.05 - (i % 2) * 0.01));
  Pa.add(m.gold, box(0.0012, 0.006, 0.0012, 0.0167, -0.004, -0.032), box(0.0012, 0.006, 0.0012, 0.0167, -0.004, -0.07));
  // Abzugsbügel und Abzug, Bodenplatte, Riemenbügel, Riemen
  Pa.add(m.steel, ringX(0.024, 0.003, 0, -0.042, 0.028, Math.PI, Math.PI), box(0.01, 0.004, 0.06, 0, -0.019, 0.028), box(0.03, 0.006, 0.09, 0, -0.035, -0.025));
  Pa.add(m.steel, ringX(0.009, 0.0016, 0, -0.045, -0.36, Math.PI * 1.2, Math.PI * 0.9), ringX(0.009, 0.0016, 0, -0.125, 0.33, Math.PI * 1.2, Math.PI * 0.9));
  { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.055, -0.36), new THREE.Vector3(0.01, -0.16, -0.18), new THREE.Vector3(0.012, -0.2, 0.05), new THREE.Vector3(0.006, -0.17, 0.25), new THREE.Vector3(0, -0.133, 0.33)]); Pa.add(m.leather, new THREE.TubeGeometry(c, 30, 0.006, 6, false).scale(1, 1, 1)); }
  const sc = scope(Pa, m, { y: 0.062, r: 0.0127, zf: -0.245, zr: 0.165, obj: 0.025, rings: [-0.07, 0.06] });
  if (o.hands !== false) hands(Pa, m, [0.004, -0.075, 0.062, 0.45], [0.004, -0.05, -0.26]);
  Pa.build(g);
  // bewegliche Teile
  const bolt = new THREE.Group(); bolt.position.set(0.012, 0.004, 0.1); g.add(bolt);
  { const B = parts(); B.add(m.polish, box(0.006, 0.006, 0.055, 0.03, -0.004, 0, 0, 0, 0)); B.add(m.steel, sph(0.011, 0.058, -0.012, 0.005), box(0.006, 0.006, 0.05, 0.03, -0.005, 0.0, 0, 0, -0.35)); B.add(m.polish, cyl(0.0105, 0.0105, 0.03, 0.02, 0, -0.01, 16)); B.build(bolt); bolt.children.forEach((c) => { c.position.x -= 0.012; }); }
  const mag = new THREE.Group(); g.add(mag); { const B = parts(); B.add(m.steel, box(0.026, 0.012, 0.075, 0, -0.045, -0.025)); B.build(mag); }
  const trig = new THREE.Group(); trig.position.set(0, -0.02, 0.03); g.add(trig); { const B = parts(); B.add(m.polish, box(0.006, 0.026, 0.006, 0, -0.014, 0, 0.25)); B.build(trig); }
  return { g, bolt, mag, trig, sc, muzzle: -0.735, eject: [0.03, 0.01, 0.03], shell: [0.0058, 0.072], grip: [0.004, -0.075, 0.062], boltKind: 'turn' };
}
function sirocco(m, o = {}) {
  const g = new THREE.Group(), Pa = parts();
  // schwerer Lauf mit Kanneluren, großer Mündungsbremse
  Pa.add(m.steel, cyl(0.021, 0.018, 0.78, -0.18, 0, 0, 28));
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; Pa.add(m.poly, box(0.004, 0.004, 0.5, Math.cos(a) * 0.0195, Math.sin(a) * 0.0195, -0.5, 0, 0, a)); }
  Pa.add(m.matte, box(0.052, 0.046, 0.12, 0, 0, -1.02), cyl(0.024, 0.024, 0.02, -0.955));
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) Pa.add(m.poly, box(0.004, 0.03, 0.022, sx * 0.025, 0, -0.98 - k * 0.03));
  Pa.add(m.poly, cyl(0.009, 0.009, 0.004, -1.079, 0, 0, 14));
  // Gehäuse (Wüstenbeige), Schiene oben mit Rippen, Tragegriff
  Pa.add(m.tan, profile([[-0.19, 0.041], [0.15, 0.041], [0.155, 0.03], [0.155, -0.03], [0.14, -0.036], [-0.2, -0.036], [-0.46, -0.03], [-0.47, -0.05], [-0.2, -0.052], [-0.19, -0.03]], 0.072, 0.008));
  Pa.add(m.steel, box(0.026, 0.012, 0.42, 0, 0.047, -0.06)); for (let i = 0; i < 26; i++) Pa.add(m.steel, box(0.03, 0.005, 0.008, 0, 0.055, -0.26 + i * 0.016));
  Pa.add(m.steel, box(0.012, 0.035, 0.012, 0, 0.065, -0.26), box(0.012, 0.035, 0.012, 0, 0.065, -0.34), box(0.014, 0.012, 0.1, 0, 0.088, -0.3));
  Pa.add(m.poly, box(0.012, 0.03, 0.09, 0.036, 0.008, 0.05));   // Auswurffenster
  Pa.add(m.polish, cyl(0.016, 0.016, 0.08, 0.09, 0.008, 0.02, 16));
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) Pa.add(m.matte, box(0.003, 0.012, 0.04, sx * 0.0355, -0.02, -0.12 - i * 0.05));   // Kühlschlitze
  // Magazin, Griff mit Fingermulden, Abzugsbügel
  Pa.add(m.poly, profile([[-0.02, -0.03], [0.04, -0.03], [0.08, -0.12], [0.06, -0.15], [0.03, -0.15], [0.0, -0.06]], 0.034, 0.005));
  for (let i = 0; i < 3; i++) Pa.add(m.poly, cylX(0.007, 0.036, 0, -0.07 - i * 0.024, 0.03 + i * 0.011));
  Pa.add(m.steel, ringX(0.028, 0.0035, 0, -0.045, -0.02, Math.PI, Math.PI));
  // Skelettschaft mit Backenstück, Schaftkappe, Einbein
  Pa.add(m.tan, profileH([[0.14, 0.03], [0.24, 0.03], [0.26, 0.065], [0.42, 0.065], [0.44, 0.02], [0.49, 0.03], [0.49, -0.13], [0.44, -0.13], [0.3, -0.1], [0.2, -0.085], [0.14, -0.03]], [[[0.26, 0.0], [0.42, 0.0], [0.43, -0.07], [0.3, -0.07], [0.25, -0.05]]], 0.036));
  Pa.add(m.polish, cyl(0.006, 0.006, 0.04, 0.3, 0.035, 0.02, 10).rotateZ(0), cyl(0.006, 0.006, 0.04, 0.36, 0.035, 0.02, 10));
  Pa.add(m.rubber, box(0.04, 0.16, 0.03, 0, -0.045, 0.5));
  Pa.add(m.matte, cyl(0.008, 0.008, 0.1, 0.0, 0, 0, 10).rotateX(Math.PI / 2).translate(0, -0.15, 0.4));
  // Zweibein: Gelenk, zwei Beine mit Auszug, Füße (stehen schräg nach vorn unten)
  Pa.add(m.matte, box(0.05, 0.03, 0.05, 0, -0.055, -0.42));
  for (const sx of [-1, 1]) { const L = parts(); L.add(m.matte, cyl(0.009, 0.009, 0.2, 0, 0, 0, 12), cyl(0.0065, 0.0065, 0.16, -0.19, 0, 0, 12)); L.add(m.rubber, sph(0.014, 0, 0, -0.36, 1, 0.7, 1)); const lg = new THREE.Group(); L.build(lg); lg.position.set(sx * 0.022, -0.06, -0.43); lg.rotation.set(-1.0, sx * 0.25, sx * -0.55); g.add(lg); }
  const sc = scope(Pa, m, { y: 0.085, r: 0.017, zf: -0.34, zr: 0.17, obj: 0.031, shade: 0.06, caps: false, big: true, rings: [-0.17, -0.0] });
  if (o.hands !== false) hands(Pa, m, [0.0, -0.085, 0.055, 0.35], [-0.01, -0.105, 0.33]);
  Pa.build(g);
  const bolt = new THREE.Group(); bolt.position.set(0.03, 0.01, 0.12); g.add(bolt);
  { const B = parts(); B.add(m.polish, box(0.008, 0.008, 0.07, 0.035, -0.006, 0)); B.add(m.steel, sph(0.016, 0.07, -0.015, 0.005)); B.build(bolt); }
  const mag = new THREE.Group(); g.add(mag); { const B = parts(); B.add(m.tan, box(0.05, 0.1, 0.11, 0, -0.085, -0.13)); B.add(m.matte, box(0.052, 0.012, 0.112, 0, -0.135, -0.13)); B.build(mag); }
  const trig = new THREE.Group(); trig.position.set(0, -0.03, -0.015); g.add(trig); { const B = parts(); B.add(m.polish, box(0.007, 0.03, 0.007, 0, -0.014, 0, 0.25)); B.build(trig); }
  return { g, bolt, mag, trig, sc, muzzle: -1.08, eject: [0.05, 0.02, 0.05], shell: [0.011, 0.14], grip: [0, -0.085, 0.055], boltKind: 'turn', brake: true };
}
function halcon(m, o = {}) {
  const g = new THREE.Group(), Pa = parts();
  // Schalldämpfer mit Ringen und Endkappe
  Pa.add(m.poly, cyl(0.021, 0.021, 0.25, -0.43, 0, 0, 28)); for (let k = 0; k < 6; k++) Pa.add(m.matte, ringZ(0.0212, 0.0012, -0.46 - k * 0.035)); Pa.add(m.matte, cyl(0.022, 0.019, 0.02, -0.67, 0, 0, 28)); Pa.add(m.poly, cyl(0.006, 0.006, 0.004, -0.69, 0, 0, 12));
  // Handschutz achteckig mit Schlitzen, Oberteil mit Schiene, Unterteil mit Magazinschacht
  Pa.add(m.camo, cyl(0.026, 0.026, 0.3, -0.13, 0.002, 0, 8));
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) Pa.add(m.poly, box(0.004, 0.009, 0.03, sx * 0.0245, 0.0, -0.17 - i * 0.05));
  Pa.add(m.camo, box(0.04, 0.04, 0.2, 0, 0.006, 0.0), box(0.034, 0.05, 0.13, 0, -0.035, 0.03));
  Pa.add(m.steel, box(0.022, 0.009, 0.46, 0, 0.031, -0.13)); for (let i = 0; i < 30; i++) Pa.add(m.steel, box(0.026, 0.004, 0.006, 0, 0.037, -0.35 + i * 0.015));
  Pa.add(m.poly, box(0.003, 0.018, 0.06, 0.021, 0.008, 0.02), box(0.02, 0.008, 0.02, 0.0, 0.026, 0.1));   // Fenster, Spannhebel
  Pa.add(m.poly, profile([[0.04, -0.05], [0.075, -0.05], [0.11, -0.13], [0.085, -0.135], [0.06, -0.08]], 0.03, 0.005));   // Griff
  Pa.add(m.steel, ringX(0.022, 0.003, 0, -0.06, 0.06, Math.PI, Math.PI));
  // Klappschaft
  Pa.add(m.poly, cyl(0.014, 0.014, 0.1, 0.2, 0.0, 0, 14), profileH([[0.18, 0.035], [0.33, 0.035], [0.345, 0.03], [0.345, -0.1], [0.32, -0.1], [0.24, -0.03], [0.18, -0.015]], [[[0.25, 0.01], [0.32, 0.012], [0.32, -0.06], [0.28, -0.03]]], 0.032));
  Pa.add(m.rubber, box(0.036, 0.125, 0.012, 0, -0.035, 0.352));
  Pa.add(m.matte, box(0.02, 0.02, 0.03, 0, 0, 0.11));
  const sc = scope(Pa, m, { y: 0.07, r: 0.015, zf: -0.22, zr: 0.13, obj: 0.025, shade: 0.04, rings: [-0.09, 0.04] });
  if (o.hands !== false) hands(Pa, m, [0.0, -0.085, 0.075, 0.4], [0.0, -0.04, -0.2]);
  Pa.build(g);
  const bolt = new THREE.Group(); g.add(bolt);   // Selbstlader: nur der Verschluss im Fenster ruckt zurück
  { const B = parts(); B.add(m.polish, box(0.004, 0.012, 0.04, 0.02, 0.008, 0.02)); B.build(bolt); }
  const mag = new THREE.Group(); g.add(mag); { const B = parts(); B.add(m.camo, box(0.024, 0.09, 0.06, 0, -0.1, 0.03, -0.12)); B.add(m.poly, box(0.026, 0.01, 0.062, 0, -0.145, 0.025, -0.12)); B.build(mag); }
  const trig = new THREE.Group(); trig.position.set(0, -0.04, 0.06); g.add(trig); { const B = parts(); B.add(m.polish, box(0.005, 0.022, 0.005, 0, -0.01, 0, 0.25)); B.build(trig); }
  return { g, bolt, mag, trig, sc, muzzle: -0.69, eject: [0.03, 0.012, 0.02], shell: [0.0052, 0.045], grip: [0, -0.085, 0.075], boltKind: 'slide', quiet: true };
}
/** Tormenta: Selbstlader mit langem Handschutz, Mündungsfeuerdämpfer, Schiebeschaft und gebogenem Magazin */
function tormenta(m, o = {}) {
  const g = new THREE.Group(), Pa = parts();
  Pa.add(m.steel, cyl(0.0115, 0.0095, 0.36, -0.38, 0, 0, 20));
  Pa.add(m.matte, cyl(0.0135, 0.0135, 0.06, -0.735, 0, 0, 20)); for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; Pa.add(m.poly, box(0.004, 0.004, 0.035, Math.cos(a) * 0.013, Math.sin(a) * 0.013, -0.775, 0, 0, a)); }
  Pa.add(m.poly, cyl(0.0045, 0.0045, 0.004, -0.794, 0, 0, 12));
  // Handschutz achteckig mit Langlöchern
  Pa.add(m.olive, cyl(0.027, 0.027, 0.4, -0.0, 0.004, 0, 8));
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) Pa.add(m.poly, box(0.004, 0.008, 0.035, sx * 0.025, 0.004, -0.06 - i * 0.055));
  for (let i = 0; i < 5; i++) Pa.add(m.poly, box(0.008, 0.004, 0.035, 0, -0.022, -0.08 - i * 0.06));
  // Schiene über die ganze Länge
  Pa.add(m.steel, box(0.022, 0.009, 0.62, 0, 0.034, -0.1)); for (let i = 0; i < 38; i++) Pa.add(m.steel, box(0.026, 0.004, 0.007, 0, 0.0405, -0.4 + i * 0.016));
  // Oberteil, Auswurffenster, Schließhilfe, Ladehebel
  Pa.add(m.poly, box(0.034, 0.042, 0.2, 0, 0.01, 0.1), box(0.03, 0.03, 0.03, 0, 0.004, -0.005));
  Pa.add(m.matte, box(0.003, 0.014, 0.055, 0.0175, 0.008, 0.09), cylX(0.007, 0.014, 0.022, 0.016, 0.165));
  Pa.add(m.poly, box(0.03, 0.008, 0.02, 0, 0.033, 0.205), box(0.044, 0.008, 0.008, 0, 0.033, 0.212));
  // Unterteil, Magazinschacht, Griff, Abzugsbügel
  Pa.add(m.olive, box(0.031, 0.036, 0.17, 0, -0.03, 0.1), box(0.033, 0.045, 0.055, 0, -0.045, 0.055));
  Pa.add(m.poly, profile([[0.12, -0.045], [0.15, -0.045], [0.19, -0.135], [0.165, -0.142], [0.135, -0.08]], 0.03, 0.005));
  for (let i = 0; i < 3; i++) Pa.add(m.poly, cylX(0.0055, 0.031, 0, -0.075 - i * 0.02, 0.134 + i * 0.01));
  Pa.add(m.matte, box(0.012, 0.004, 0.07, 0, -0.058, 0.1), box(0.012, 0.025, 0.004, 0, -0.046, 0.066));
  Pa.add(m.matte, box(0.006, 0.01, 0.02, 0.018, -0.02, 0.14));   // Sicherungshebel
  // Puffer und Schiebeschaft mit Backenstück
  Pa.add(m.matte, cyl(0.014, 0.014, 0.18, 0.37, 0.004, 0, 16));
  Pa.add(m.olive, profile([[0.27, 0.03], [0.44, 0.034], [0.455, 0.02], [0.46, -0.105], [0.43, -0.108], [0.34, -0.04], [0.27, -0.022]], 0.038, 0.006));
  Pa.add(m.rubber, box(0.04, 0.14, 0.016, 0, -0.036, 0.466));
  for (let i = 0; i < 5; i++) Pa.add(m.poly, box(0.04, 0.003, 0.006, 0, -0.018 - i * 0.004, 0.3 + i * 0.012));
  Pa.add(m.matte, ringX(0.009, 0.0016, 0, -0.03, 0.43, Math.PI * 1.2, Math.PI * 0.9));
  // Klappvisier vorn und hinten
  Pa.add(m.poly, box(0.018, 0.01, 0.016, 0, 0.046, -0.385), box(0.014, 0.01, 0.018, 0, 0.046, 0.18));
  const sc = scope(Pa, m, { y: 0.078, r: 0.015, zf: -0.2, zr: 0.17, obj: 0.024, rings: [-0.06, 0.08] });
  if (o.hands !== false) hands(Pa, m, [0.0, -0.085, 0.15, 0.38], [0.0, -0.042, -0.2]);
  Pa.build(g);
  const bolt = new THREE.Group(); g.add(bolt); { const B = parts(); B.add(m.polish, box(0.004, 0.012, 0.05, 0.0165, 0.008, 0.09)); B.build(bolt); }
  const mag = new THREE.Group(); g.add(mag);
  { const B = parts(); B.add(m.poly, profile([[0.08, -0.05], [0.03, -0.05], [0.028, -0.1], [0.02, -0.145], [0.004, -0.185], [0.046, -0.2], [0.06, -0.155], [0.071, -0.105]], 0.024, 0.003)); for (let i = 0; i < 4; i++) B.add(m.matte, box(0.0255, 0.004, 0.036, 0, -0.08 - i * 0.027, 0.054 - i * 0.008, -0.12 - i * 0.08)); B.add(m.matte, profile([[0.004, -0.185], [0.046, -0.2], [0.044, -0.21], [0.0, -0.195]], 0.027, 0.002)); B.build(mag); }
  const trig = new THREE.Group(); trig.position.set(0, -0.045, 0.1); g.add(trig); { const B = parts(); B.add(m.polish, box(0.005, 0.02, 0.005, 0, -0.008, 0, 0.25)); B.build(trig); }
  return { g, bolt, mag, trig, sc, muzzle: -0.795, eject: [0.03, 0.012, 0.09], shell: [0.0055, 0.05], grip: [0, -0.085, 0.15], boltKind: 'slide' };
}
/** Centella: Unterhebel-Repetierer, Messinggehäuse mit Gravur, Achtkantlauf, Röhrenmagazin, Scout-Zielfernrohr weit vorn */
function centella(m, o = {}) {
  const g = new THREE.Group(), Pa = parts();
  Pa.add(m.steel, cyl(0.0125, 0.011, 0.56, -0.07, 0, 0, 8), ringZ(0.0105, 0.0015, -0.632));
  Pa.add(m.poly, cyl(0.0045, 0.0045, 0.004, -0.632, 0, 0, 12));
  Pa.add(m.steel, cyl(0.0085, 0.0085, 0.46, -0.12, -0.022, 0, 18), cyl(0.0095, 0.0095, 0.012, -0.58, -0.022, 0, 18));   // Röhrenmagazin
  Pa.add(m.steel, box(0.022, 0.04, 0.014, 0, -0.012, -0.55), box(0.022, 0.04, 0.012, 0, -0.012, -0.36));   // Laufbänder
  Pa.add(m.cbrass, box(0.004, 0.014, 0.012, 0, 0.018, -0.6), box(0.012, 0.006, 0.02, 0, 0.011, -0.6));   // Korn
  Pa.add(m.steel, box(0.018, 0.012, 0.01, 0, 0.016, -0.2));   // Kimme
  // Vorderschaft aus Nussbaum
  Pa.add(m.wood, profile([[-0.08, -0.006], [-0.35, -0.01], [-0.36, -0.03], [-0.345, -0.043], [-0.08, -0.046]], 0.04, 0.005));
  // Messinggehäuse mit Ladeklappe und Goldgravur
  Pa.add(m.cbrass, profile([[-0.08, 0.019], [0.095, 0.019], [0.11, 0.008], [0.118, -0.03], [0.1, -0.045], [0.04, -0.048], [-0.08, -0.044]], 0.036, 0.004));
  Pa.add(m.steel, box(0.003, 0.016, 0.04, 0.0185, -0.024, -0.03));   // Ladeklappe
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; Pa.add(m.gold, box(0.0012, 0.0012, 0.012, 0.0185, -0.006 + Math.sin(a) * 0.01, 0.045 + Math.cos(a) * 0.018, a)); }
  for (let i = 0; i < 5; i++) Pa.add(m.gold, box(0.0012, 0.0012, 0.018, 0.0185, 0.01 - i * 0.002, -0.06 + i * 0.022, 0.5));
  Pa.add(m.steel, box(0.012, 0.004, 0.09, 0, 0.021, 0.02));   // Verschlussdeckel oben
  Pa.add(m.steel, box(0.008, 0.028, 0.012, 0, 0.03, 0.105, -0.5), box(0.014, 0.006, 0.016, 0, 0.044, 0.115, -0.2));   // Hahn
  // Kolben (gerader Griff) mit Messingkappe und Fischhaut
  Pa.add(m.wood, profile([[0.11, 0.012], [0.16, 0.004], [0.42, -0.004], [0.44, -0.125], [0.4, -0.12], [0.17, -0.062], [0.12, -0.046]], 0.042));
  Pa.add(m.check, box(0.0445, 0.03, 0.05, 0, -0.03, 0.15, 0.2));
  Pa.add(m.cbrass, box(0.044, 0.125, 0.008, 0, -0.063, 0.443, 0.05));
  Pa.add(m.steel, ringX(0.008, 0.0015, 0, -0.03, -0.45, Math.PI * 1.2, Math.PI * 0.9), ringX(0.008, 0.0015, 0, -0.118, 0.36, Math.PI * 1.2, Math.PI * 0.9));
  { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.04, -0.45), new THREE.Vector3(0.01, -0.14, -0.25), new THREE.Vector3(0.012, -0.19, 0.0), new THREE.Vector3(0.006, -0.17, 0.25), new THREE.Vector3(0, -0.126, 0.36)]); Pa.add(m.leather, new THREE.TubeGeometry(c, 30, 0.006, 6, false)); }
  // Scout-Zielfernrohr: lang und schlank, weit vorn auf dem Lauf
  Pa.add(m.steel, box(0.016, 0.01, 0.2, 0, 0.018, -0.2));
  const sc0 = scope(Pa, m, { y: 0.046, r: 0.011, zf: -0.33, zr: -0.04, obj: 0.016, rings: [-0.27, -0.12] });
  const sc = { y: sc0.y, eyeZ: 0.17 };
  if (o.hands !== false) hands(Pa, m, [0.004, -0.07, 0.14, 0.2], [0.004, -0.055, -0.24]);
  Pa.build(g);
  // Unterhebel: dreht am Gelenk vorn unter dem Gehäuse nach unten
  const bolt = new THREE.Group(); bolt.position.set(0, -0.045, -0.04); g.add(bolt);
  { const B = parts(); B.add(m.steel, box(0.008, 0.008, 0.11, 0, -0.004, 0.06), box(0.008, 0.06, 0.008, 0, -0.03, 0.115, 0.3)); B.add(m.steel, ringX(0.024, 0.0035, 0, -0.045, 0.12, Math.PI * 1.35, Math.PI * 0.75)); B.build(bolt); }
  const mag = new THREE.Group(); g.add(mag);   // Röhrenmagazin: beim Laden wird die Ladeklappe bedient
  const trig = new THREE.Group(); trig.position.set(0, -0.046, 0.06); g.add(trig); { const B = parts(); B.add(m.cbrass, box(0.005, 0.02, 0.005, 0, -0.008, 0, 0.2)); B.build(trig); }
  return { g, bolt, mag, trig, sc, muzzle: -0.635, eject: [0.0, 0.03, 0.03], shell: [0.0058, 0.06], grip: [0.004, -0.07, 0.14], boltKind: 'lever', noMag: true };
}
/** Ballesta: Armbrust mit Carbon-Wurfarmen, Rollen, Sehne, Bolzen auf der Schiene, Lochschaft und Steigbügel */
function ballesta(m, o = {}) {
  const g = new THREE.Group(), Pa = parts();
  // Schiene, Bolzenrille, Vorderteil, Steigbügel
  Pa.add(m.matte, box(0.03, 0.022, 0.5, 0, -0.012, -0.24)); Pa.add(m.poly, box(0.006, 0.003, 0.48, 0, 0.0, -0.24));
  Pa.add(m.carbon, box(0.056, 0.05, 0.06, 0, -0.015, -0.5));
  { const st = new THREE.TorusGeometry(0.05, 0.005, 8, 24, Math.PI); st.rotateX(Math.PI / 2); st.rotateY(Math.PI); st.translate(0, -0.03, -0.53); Pa.add(m.matte, st); }
  // Wurfarme (je Seite zwei), Rollen an den Enden
  for (const sx of [-1, 1]) for (const dy of [-0.012, 0.012]) {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * 0.026, dy, -0.5), new THREE.Vector3(sx * 0.12, dy * 1.4, -0.53), new THREE.Vector3(sx * 0.22, dy * 1.6, -0.5), new THREE.Vector3(sx * 0.28, dy * 1.7, -0.44)]);
    Pa.add(m.carbon, new THREE.TubeGeometry(c, 20, 0.0075, 8, false).scale(1, 0.75, 1));
  }
  for (const sx of [-1, 1]) { Pa.add(m.matte, new THREE.CylinderGeometry(0.024, 0.024, 0.012, 24).translate(sx * 0.285, 0.0, -0.435)); Pa.add(m.orange, new THREE.CylinderGeometry(0.008, 0.008, 0.016, 12).translate(sx * 0.285, 0.0, -0.435)); Pa.add(m.matte, box(0.012, 0.045, 0.03, sx * 0.275, 0, -0.445)); }
  // Schaft mit Daumenloch, Backenstück, Griff, Abzugsbügel, Sicherung
  Pa.add(m.camo, profileH([[-0.02, 0.0], [0.2, 0.0], [0.23, 0.045], [0.42, 0.05], [0.44, 0.03], [0.45, -0.13], [0.41, -0.13], [0.24, -0.1], [0.16, -0.13], [0.12, -0.13], [0.11, -0.05], [-0.02, -0.03]], [[[0.19, -0.03], [0.24, -0.035], [0.38, -0.02], [0.38, -0.085], [0.26, -0.08], [0.2, -0.09]]], 0.04));
  Pa.add(m.rubber, box(0.042, 0.17, 0.014, 0, -0.04, 0.452));
  Pa.add(m.steel, ringX(0.022, 0.003, 0, -0.045, 0.085, Math.PI, Math.PI));
  Pa.add(m.carbon, box(0.034, 0.05, 0.16, 0, -0.045, -0.24));   // Vordergriff
  for (let i = 0; i < 6; i++) Pa.add(m.poly, box(0.036, 0.004, 0.012, 0, -0.068, -0.31 + i * 0.025));
  Pa.add(m.orange, box(0.006, 0.01, 0.016, 0.02, 0.0, 0.05));   // Sicherungsschieber
  Pa.add(m.steel, box(0.026, 0.01, 0.2, 0, 0.004, 0.02));   // Schiene für das Zielfernrohr
  const sc = scope(Pa, m, { y: 0.058, r: 0.014, zf: -0.16, zr: 0.17, obj: 0.022, rings: [-0.05, 0.08] });
  if (o.hands !== false) hands(Pa, m, [0.0, -0.08, 0.135, 0.4], [0.0, -0.065, -0.24]);
  Pa.build(g);
  // Sehne (zwei Stücke von den Rollen zur Nocke) und Bolzen: werden beim Schuss und Spannen bewegt
  const cord = new THREE.Group(); g.add(cord);
  const segs = [-1, 1].map((sx) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 1, 6), m.cord); s.userData.a = new THREE.Vector3(sx * 0.29, 0.0, -0.42); cord.add(s); return s; });
  const arrow = new THREE.Group(); g.add(arrow);
  { const B = parts(); B.add(m.carbon, cyl(0.0035, 0.0035, 0.42, -0.1, 0.006, 0, 10)); B.add(m.polish, cyl(0.0042, 0.0005, 0.035, -0.52, 0.006, 0, 10)); for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + Math.PI / 2; B.add(k ? m.white : m.orange, box(0.0008, 0.011, 0.05, Math.cos(a) * 0.007, 0.006 + Math.sin(a) * 0.007, -0.14, 0, 0, a - Math.PI / 2)); } B.add(m.orange, cyl(0.004, 0.004, 0.012, -0.095, 0.006, 0, 10)); B.build(arrow); }
  const setCord = (zn) => { const n = new THREE.Vector3(0, 0.006, zn); for (const s of segs) { const a = s.userData.a, d = n.clone().sub(a), L = d.length(); s.position.copy(a).addScaledVector(d, 0.5); s.scale.set(1, L, 1); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); } };
  setCord(-0.1);
  const bolt = new THREE.Group(); g.add(bolt);
  const mag = new THREE.Group(); g.add(mag);
  const trig = new THREE.Group(); trig.position.set(0, -0.04, 0.09); g.add(trig); { const B = parts(); B.add(m.polish, box(0.005, 0.022, 0.005, 0, -0.01, 0, 0.25)); B.build(trig); }
  return {
    g, bolt, mag, trig, sc, muzzle: -0.56, eject: [0, 0, 0], shell: [0.001, 0.001], grip: [0, -0.08, 0.135], boltKind: 'none', quiet: true, noSmoke: true, noMag: true,
    onFire() { arrow.visible = false; setCord(-0.42); },
    onReload(c) { const k = Math.min(1, c / 0.75); setCord(-0.42 + 0.32 * (k * k * (3 - 2 * k))); arrow.visible = c > 0.8; if (c >= 1) setCord(-0.1); },
  };
}
/** Avispa: kompakte Maschinenpistole, Magazin im Griff, gelochter Laufmantel, Drahtschulterstütze, Leuchtpunktvisier */
function avispa(m, o = {}) {
  const g = new THREE.Group(), Pa = parts();
  // Gehäuse: kantig, oben mit Rippen, Spannknauf oben
  Pa.add(m.matte, profile([[-0.15, 0.03], [0.12, 0.03], [0.135, 0.02], [0.135, -0.03], [0.1, -0.034], [-0.15, -0.034], [-0.165, -0.02], [-0.165, 0.02]], 0.044, 0.005));
  for (let i = 0; i < 14; i++) Pa.add(m.steel, box(0.03, 0.004, 0.008, 0, 0.034, -0.12 + i * 0.016));
  Pa.add(m.poly, box(0.003, 0.016, 0.05, 0.0225, 0.004, 0.02));   // Auswurf
  Pa.add(m.steel, box(0.004, 0.006, 0.08, 0.0225, -0.02, -0.05));   // Seitennaht
  // Lauf mit gelochtem Mantel und Mündung
  Pa.add(m.steel, cyl(0.0085, 0.0085, 0.16, -0.15, 0, 0, 18));
  Pa.add(m.poly, cyl(0.017, 0.017, 0.1, -0.155, 0, 0, 16));
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; Pa.add(m.steel, cyl(0.0035, 0.0035, 0.004, -0.17 - i * 0.022, Math.sin(a) * 0.0172, Math.cos(a) * 0.0172, 8)); }
  Pa.add(m.matte, cyl(0.011, 0.011, 0.02, -0.29, 0, 0, 16)); Pa.add(m.poly, cyl(0.0045, 0.0045, 0.004, -0.311, 0, 0, 10));
  // Griff mit Griffschalen (Magazinschacht), Abzugsbügel, Vordergriff-Stummel
  Pa.add(m.poly, profile([[0.0, -0.03], [0.055, -0.03], [0.075, -0.15], [0.03, -0.152], [0.01, -0.06]], 0.036, 0.005));
  for (let i = 0; i < 5; i++) Pa.add(m.matte, box(0.038, 0.003, 0.03, 0, -0.06 - i * 0.018, 0.038 + i * 0.0035, -0.18));
  Pa.add(m.steel, ringX(0.024, 0.003, 0, -0.045, -0.035, Math.PI, Math.PI), box(0.01, 0.004, 0.05, 0, -0.07, -0.035));
  Pa.add(m.poly, box(0.03, 0.05, 0.03, 0, -0.055, -0.12, 0.15));
  // Drahtschulterstütze (eingeklappt nach hinten)
  for (const sx of [-1, 1]) Pa.add(m.steel, cyl(0.004, 0.004, 0.125, 0.255, -0.005, sx * 0.019, 8));
  Pa.add(m.steel, box(0.046, 0.07, 0.008, 0, -0.025, 0.255), box(0.044, 0.01, 0.016, 0, -0.005, 0.14));
  Pa.add(m.rubber, box(0.05, 0.075, 0.012, 0, -0.025, 0.262));
  // Leuchtpunktvisier auf einer kurzen Schiene
  Pa.add(m.steel, box(0.022, 0.01, 0.09, 0, 0.039, -0.02));
  Pa.add(m.matte, box(0.026, 0.02, 0.05, 0, 0.052, -0.02), ringZ(0.014, 0.003, -0.044, 0.068), ringZ(0.014, 0.003, 0.004, 0.068), box(0.006, 0.03, 0.05, 0.015, 0.068, -0.02), box(0.006, 0.03, 0.05, -0.015, 0.068, -0.02));
  Pa.add(m.glass, cyl(0.012, 0.012, 0.002, -0.042, 0.068, 0, 24));
  Pa.add(m.matte, box(0.008, 0.01, 0.012, 0.02, 0.072, -0.02));   // Helligkeitsknopf
  const sc = { y: 0.068, eyeZ: 0.12 };
  if (o.hands !== false) hands(Pa, m, [0.0, -0.085, 0.04, 0.2], [0.0, -0.075, -0.125]);
  Pa.build(g);
  const bolt = new THREE.Group(); g.add(bolt); { const B = parts(); B.add(m.polish, box(0.012, 0.012, 0.014, 0, 0.038, 0.08)); B.build(bolt); }
  const mag = new THREE.Group(); g.add(mag); { const B = parts(); B.add(m.steel, box(0.024, 0.06, 0.03, 0, -0.17, 0.056, -0.18)); B.add(m.matte, box(0.028, 0.008, 0.034, 0, -0.2, 0.062, -0.18)); B.build(mag); }
  const trig = new THREE.Group(); trig.position.set(0, -0.042, -0.03); g.add(trig); { const B = parts(); B.add(m.polish, box(0.005, 0.02, 0.005, 0, -0.008, 0, 0.25)); B.build(trig); }
  return { g, bolt, mag, trig, sc, muzzle: -0.312, eject: [0.03, 0.02, 0.02], shell: [0.0048, 0.02], grip: [0, -0.085, 0.04], boltKind: 'slide', shells: 14 };
}
const BUILD = { duna7, sirocco, halcon, tormenta, centella, ballesta, avispa };

/**
 * Eine Waffe zum Zeichnen vor der Kamera: Modell, Rückstoß, Verschluss, Hülsen, Mündungsfeuer, Rauch.
 * update(dt, state) bewegt alles; fire()/cycle()/reload() starten die Abläufe.
 */
export function createGun(id, o = {}) {
  const m = mats(), W = BUILD[id](m, o), root = new THREE.Group(); root.add(W.g);
  W.g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  // Mündungsfeuer (Stern von vorn und zwei seitliche bei der Mündungsbremse) und Rauch
  const flash = new THREE.Group(); flash.position.set(0, 0, W.muzzle - 0.02); W.g.add(flash);
  const f0 = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), m.flash); flash.add(f0);
  const fs = []; if (W.brake) for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.08), m.flash); p.position.set(sx * 0.1, 0, 0.05); flash.add(p); fs.push(p); }
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.3), m.flash); f1.rotation.x = -Math.PI / 2; f1.position.z = -0.12; flash.add(f1);
  flash.visible = false;
  const smoke = []; for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m.smoke.clone()); s.visible = false; root.add(s); smoke.push({ s, t: 9, vx: 0, vy: 0, vz: 0 }); }
  const shellGeo = mergeGeometries([cyl(W.shell[0], W.shell[0] * 0.8, W.shell[1], W.shell[1] / 2).toNonIndexed(), cyl(W.shell[0] * 0.45, W.shell[0] * 0.3, W.shell[1] * 0.35, -W.shell[1] / 2).toNonIndexed()]);
  const shells = []; for (let i = 0; i < (W.shells ?? 4); i++) { const s = new THREE.Mesh(shellGeo, m.brass); s.visible = false; root.add(s); shells.push({ s, t: 9, v: new THREE.Vector3(), w: new THREE.Vector3() }); }
  let si = 0, mi = 0, kick = 0, kickV = 0, ft = 9, cyc = -1, cycD = 0.6, rel = -1, relD = 2.4, trigT = 0;
  const eject = () => { const q = shells[si++ % shells.length], p = new THREE.Vector3(...W.eject); W.g.localToWorld(p); root.worldToLocal(p); q.s.position.copy(p); q.v.set(0.9 + Math.random() * 0.5, 0.9 + Math.random() * 0.5, 0.25 + Math.random() * 0.3); q.w.set(Math.random() * 20, Math.random() * 20, Math.random() * 10); q.t = 0; q.s.visible = true; };
  const api = {
    root, info: W, get eyeY() { return W.sc.y; }, get eyeZ() { return W.sc.eyeZ; },
    /** Schuss: Rückstoß, Feuer, Rauch, Abzug */
    fire(power = 1) {
      kickV += power; ft = 0; trigT = 0.12; flash.visible = !W.quiet; flash.rotation.z = Math.random() * 6.28; const sc = 0.8 + Math.random() * 0.5; f0.scale.setScalar(sc); fs.forEach((p) => p.scale.setScalar(sc));
      const p = new THREE.Vector3(0, 0, W.muzzle); W.g.localToWorld(p); root.worldToLocal(p);
      W.onFire?.();
      for (let i = 0; i < (W.noSmoke ? 0 : W.quiet ? 2 : 5); i++) { const q = smoke[mi++ % smoke.length]; q.s.position.copy(p); q.t = 0; q.vx = (Math.random() - 0.5) * 0.2 + (W.brake ? (i % 2 ? 0.5 : -0.5) : 0); q.vy = 0.05 + Math.random() * 0.12; q.vz = -0.3 - Math.random() * 0.3; q.s.visible = true; }
      if (W.boltKind === 'slide') { cyc = 0; cycD = 0.12; }
    },
    /** Verschluss repetieren (Kammer auf, zurück, Hülse raus, vor, zu) */
    cycle(d = 0.6) { cyc = 0; cycD = d; },
    reload(d = 2.4) { rel = 0; relD = d; },
    get busy() { return cyc >= 0 || rel >= 0; },
    update(dt, cam) {
      // Rückstoß als gedämpfte Feder
      kickV += -kick * 180 * dt - kickV * 16 * dt; kick += kickV * dt * 6; if (Math.abs(kick) < 1e-5 && Math.abs(kickV) < 1e-4) { kick = 0; kickV = 0; }
      W.g.position.z = kick * 0.05; W.g.rotation.x = kick * 0.12;
      ft += dt; flash.visible = flash.visible && ft < 0.045;
      if (trigT > 0) { trigT -= dt; W.trig.rotation.x = 0.3; } else W.trig.rotation.x = 0;
      for (const q of smoke) if (q.t < 2) { q.t += dt; const k = q.t / 2; q.s.position.x += (q.vx + (cam?.windX ?? 0) * 0.1) * dt; q.s.position.y += q.vy * dt; q.s.position.z += q.vz * dt; q.vz *= 1 - dt * 2; q.s.scale.setScalar(0.04 + k * 0.4); q.s.material.opacity = 0.45 * (1 - k); if (q.t >= 2) q.s.visible = false; }
      for (const q of shells) if (q.t < 1.2) { q.t += dt; q.v.y -= 9.8 * dt; q.s.position.addScaledVector(q.v, dt); q.s.rotation.x += q.w.x * dt; q.s.rotation.y += q.w.y * dt; q.s.rotation.z += q.w.z * dt; if (q.t >= 1.2) q.s.visible = false; }
      // Verschluss
      if (cyc >= 0) {
        cyc += dt / cycD; const c = Math.min(1, cyc), b = W.bolt;
        if (W.boltKind === 'turn') {
          const up = c < 0.2 ? c / 0.2 : c < 0.75 ? 1 : 1 - (c - 0.75) / 0.25, back = c < 0.2 ? 0 : c < 0.45 ? (c - 0.2) / 0.25 : c < 0.75 ? 1 - (c - 0.45) / 0.3 : 0;
          b.rotation.z = up * 1.1; b.position.z = (W.info?.boltZ ?? b.userData.z0 ?? (b.userData.z0 = b.position.z)) + back * 0.085;
          if (c >= 0.45 && !b.userData.ej) { b.userData.ej = 1; eject(); }
        } else if (W.boltKind === 'lever') {
          const sw = c < 0.45 ? c / 0.45 : c < 0.55 ? 1 : 1 - (c - 0.55) / 0.45; b.rotation.x = sw * 0.85;
          if (c >= 0.4 && !b.userData.ej) { b.userData.ej = 1; eject(); }
        } else if (W.boltKind === 'slide') {
          const back = c < 0.5 ? c * 2 : 2 - c * 2; b.position.z = back * 0.04; if (c >= 0.4 && !b.userData.ej) { b.userData.ej = 1; eject(); }
        }
        if (cyc >= 1) { cyc = -1; b.userData.ej = 0; }
      }
      // Magazin raus und wieder rein
      if (rel >= 0) { rel += dt / relD; const c = Math.min(1, rel), out = c < 0.3 ? c / 0.3 : c < 0.6 ? 1 : 1 - (c - 0.6) / 0.25; W.onReload?.(c); if (!W.noMag) { W.mag.position.y = -Math.max(0, out) * 0.16; W.mag.visible = !(c > 0.3 && c < 0.6); } else { W.g.rotation.z = Math.sin(Math.min(1, c) * Math.PI) * 0.35; } if (rel >= 1) { rel = -1; W.mag.position.y = 0; W.mag.visible = true; W.g.rotation.z = 0; } }
    },
  };
  return api;
}
export const GUN_IDS = Object.keys(BUILD);
/** Bild einer Waffe von der Seite (für die Auswahl im Menü), mit dem Haupt-Renderer in ein Bild gerechnet */
export function gunPicture(renderer, id, env, w = 520, h = 190) {
  const m = mats(), W = BUILD[id](m, { hands: false }), sc = new THREE.Scene(); sc.environment = env ?? null; sc.add(W.g);
  sc.add(new THREE.HemisphereLight(0xfff2de, 0x5a4a38, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.8); d.position.set(2, 3, 1.5); sc.add(d); const d2 = new THREE.DirectionalLight(0xbfd6ff, 1.2); d2.position.set(1.5, -0.5, -2); sc.add(d2);
  const bb = new THREE.Box3().setFromObject(W.g), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(20, w / h, 0.05, 30), hf = Math.tan((20 * Math.PI / 180) / 2) * (w / h), dist = (sz.z * 0.56) / hf;
  cam.position.set(c.x + dist, c.y + dist * 0.12, c.z + dist * 0.18); cam.lookAt(c);
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const prevC = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha(), prevT = renderer.getRenderTarget();
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam);
  const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
  renderer.setRenderTarget(prevT); renderer.setClearColor(prevC, prevA); rt.dispose();
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  g.putImageData(img, 0, 0); return cv.toDataURL('image/png');
}
