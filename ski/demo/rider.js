// Tech-Demo: detaillierter Sandboarder. Board mit Holzdeck, Stahlkanten, Bindungen (Grundplatte, Highback, Riemen mit
// Ratschen), Boots mit Schnürung; Fahrer in heller, weiter Leinenkleidung mit Faltenwurf, Halstuch, Kappe, verspiegelter
// Brille. Beine per Zwei-Glied-IK, Haltung aus Kurvenlage und Hocke.
import * as THREE from 'three';
import { deckTex } from './tex.js';

const Y = new THREE.Vector3(0, 1, 0), tv = new THREE.Vector3();
const M = (c, r = 0.85, m = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, flatShading: true, ...extra });
function mesh(g, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
const bx = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
/** weites Glied mit Stofffalten: Radius schwankt längs, unten ausgestellt; Pivot unten, Länge 1 */
function cloth(r0, r1, mat, folds = 3, seg = 10) {
  const g = new THREE.CylinderGeometry(r1, r0, 1, seg, 8); g.translate(0, 0.5, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.07 * Math.sin(y * Math.PI * folds * 2 + a * 2) * Math.sin(y * Math.PI) + 0.05 * Math.sin(a * 3 + y * 4); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * 1.06); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}
function span(m, a, b) { tv.subVectors(b, a); const L = tv.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(Y, tv.normalize()); m.scale.y = L; }
function joint(a, b, L1, L2, dir, out) {
  const ab = tv.subVectors(b, a), d = Math.min(ab.length(), L1 + L2 - 0.001), ax = ab.clone().normalize(), bend = dir.clone().addScaledVector(ax, -dir.dot(ax)).normalize();
  const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x)); return out.copy(a).addScaledVector(ax, x).addScaledVector(bend, h);
}
function boardGeo(L, W, T) {
  const nu = 10, nv = 64, pos = [], uv = [], idx = [];
  const hw = (v) => { const a = Math.abs(v), e = 0.78; if (a <= e) return W / 2 * (1 - 0.07 * Math.cos(Math.PI * a / (2 * e))); const q = (a - e) / (1 - e); return W / 2 * 0.93 * Math.sqrt(Math.max(0, 1 - q * q)) + 0.003; };
  const yb = (v) => { const a = Math.abs(v); return (a > 0.7 ? ((a - 0.7) / 0.3) ** 2 * 0.11 : 0) - 0.006 * Math.cos(v * Math.PI / 2); };
  const P = (u, v, top) => { pos.push(u * hw(v), yb(v) + (top ? T : 0), v * L / 2); uv.push(u * 0.5 + 0.5, 0.5 - v * 0.5); return pos.length / 3 - 1; };
  const groups = [];
  for (const top of [1, 0]) { const base = pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P(-1 + 2 * i / nu, -1 + 2 * j / nv, top); const s = idx.length;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (top) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); } groups.push([s, idx.length - s, top ? 0 : 1]); }
  const s0 = idx.length;
  for (const sd of [-1, 1]) for (let j = 0; j < nv; j++) { const a = P(sd, -1 + 2 * j / nv, 1), b = P(sd, -1 + 2 * (j + 1) / nv, 1), c = P(sd, -1 + 2 * j / nv, 0), d = P(sd, -1 + 2 * (j + 1) / nv, 0); if (sd > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  groups.push([s0, idx.length - s0, 2]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); for (const [s, c, m] of groups) g.addGroup(s, c, m); g.computeVertexNormals(); return g;
}
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function createRider(scene) {
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean); scene.add(root);
  // ---- Board
  const board = new THREE.Group(); lean.add(board);
  const top = new THREE.MeshStandardMaterial({ map: deckTex(), roughness: 0.45, metalness: 0, envMapIntensity: 0.8 }), base = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.25, metalness: 0.1, envMapIntensity: 1 }), edge = new THREE.MeshStandardMaterial({ color: 0xc7ccd2, roughness: 0.2, metalness: 1 });
  const dk = new THREE.Mesh(boardGeo(1.5, 0.29, 0.024), [top, base, edge]); dk.castShadow = true; dk.receiveShadow = true; board.add(dk);
  const plate = M(0x23262c, 0.4, 0.3), hb = M(0x2c3038, 0.45, 0.2), strap = M(0xb85a32, 0.7), ratchet = M(0xa9aeb4, 0.35, 0.8), boot = M(0x3b322c, 0.85), sole = M(0x22201e, 0.9), lace = M(0x3b322c, 0.9);
  const feet = [-0.27, 0.27];
  for (const z of feet) {
    const f = new THREE.Group(); f.position.z = z; f.rotation.y = z < 0 ? -0.2 : 0.26; board.add(f);
    f.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 14), ratchet, 0, 0.032, 0), bx(0.29, 0.025, 0.21, plate, 0, 0.036, 0));
    const h = new THREE.CylinderGeometry(0.11, 0.12, 0.27, 10, 1, true, Math.PI * 0.6, Math.PI * 0.8); f.add(mesh(h, hb, -0.02, 0.18, 0));
    f.add(bx(0.31, 0.04, 0.17, sole, 0.01, 0.06, 0), bx(0.29, 0.12, 0.155, boot, 0.01, 0.13, 0), bx(0.16, 0.16, 0.15, boot, -0.05, 0.27, 0));
    for (let i = 0; i < 4; i++) f.add(bx(0.012, 0.012, 0.11, lace, 0.07 + i * 0.03 - 0.06, 0.2 + i * 0.012, 0));
    f.add(bx(0.07, 0.04, 0.215, strap, 0.08, 0.2, 0), bx(0.05, 0.045, 0.225, strap, -0.03, 0.32, 0), bx(0.03, 0.03, 0.05, ratchet, 0.08, 0.225, 0.11), bx(0.03, 0.03, 0.05, ratchet, -0.03, 0.345, 0.115));
  }
  // ---- Körper
  // Einheitliches Outfit: warmes Weiß als große Fläche, Schiefergrau für Hose und Handschuhe, Terrakotta als einziger Akzent
  const linen = M(0xe6dfd1, 0.92), linenD = M(0xb85a32, 0.85), pantsM = M(0x4b5b64, 0.9), pantsD = M(0x3e4c54, 0.92), scarf = M(0xb85a32, 0.85), skin = M(0xd59a70, 0.7), cap = M(0xe6dfd1, 0.7), lens = new THREE.MeshStandardMaterial({ color: 0xc8923e, roughness: 0.14, metalness: 0.55, envMapIntensity: 1.1 }), frame = M(0x2a2c30, 0.6), glove = M(0x3a4046, 0.9);
  const thigh = [cloth(0.13, 0.125, pantsM), cloth(0.13, 0.125, pantsM)], shin = [cloth(0.125, 0.155, pantsM, 4), cloth(0.125, 0.155, pantsM, 4)], cuffs = [0, 1].map(() => mesh(new THREE.CylinderGeometry(0.16, 0.175, 0.13, 12), pantsD));
  const pelvis = bx(0.3, 0.24, 0.44, pantsM, 0, 0, 0);
  const torso = new THREE.Group();
  { const g = new THREE.CylinderGeometry(0.2, 0.24, 0.7, 12, 6); g.translate(0, 0.24, 0); g.scale(0.85, 1, 1.18); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.04 * Math.sin(a * 5 + y * 9) * (0.6 - y); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); torso.add(mesh(g, linen));
    torso.add(bx(0.42, 0.06, 0.56, linenD, 0, -0.1, 0), bx(0.02, 0.5, 0.035, linenD, 0.182, 0.24, 0));
    const hood = new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6); hood.scale(0.8, 0.7, 1.3); torso.add(mesh(hood, linenD, -0.12, 0.57, 0));
    // Halstuch: um den Hals gewickelt, ein Zipfel flattert
    const sc = new THREE.TorusGeometry(0.13, 0.055, 6, 14); sc.rotateX(Math.PI / 2); torso.add(mesh(sc, scarf, 0.02, 0.6, 0)); }
  const tail = mesh(new THREE.BoxGeometry(0.03, 0.04, 0.28), scarf); torso.add(tail); tail.position.set(-0.12, 0.58, 0.12);
  const head = new THREE.Group();
  head.add(bx(0.2, 0.15, 0.19, skin, 0.02, -0.01, 0));
  { const cg = new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55); cg.translate(-0.01, 0.06, 0); head.add(mesh(cg, cap)); head.add(bx(0.13, 0.025, 0.2, cap, 0.13, 0.085, 0));
    const band = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16, 1, true); band.translate(0, 0.05, 0); head.add(mesh(band, frame));
    const ln = new THREE.CylinderGeometry(0.168, 0.168, 0.075, 16, 1, true, Math.PI / 2 - 0.95, 1.9); ln.translate(0.002, 0.055, 0); head.add(mesh(ln, lens));
    head.add(bx(0.06, 0.07, 0.14, scarf, 0.1, -0.06, 0)); }
  const upper = [cloth(0.085, 0.08, linen, 2, 8), cloth(0.085, 0.08, linen, 2, 8)], fore = [cloth(0.08, 0.09, linen, 2, 8), cloth(0.08, 0.09, linen, 2, 8)], hands = [bx(0.12, 0.12, 0.12, glove, 0, 0, 0), bx(0.12, 0.12, 0.12, glove, 0, 0, 0)];
  lean.add(...thigh, ...shin, ...cuffs, pelvis, torso, head, ...upper, ...fore, ...hands);
  const A = new THREE.Vector3(), Hp = new THREE.Vector3(), K = new THREE.Vector3(), hip = new THREE.Vector3(), topv = new THREE.Vector3(), sh = new THREE.Vector3(), el = new THREE.Vector3(), hd = new THREE.Vector3();
  const toe = new THREE.Vector3(1, 0, 0), down = new THREE.Vector3(0.3, -1, 0), S = { c: 0.3, e: 0 }; let t = 0;
  return {
    root, board,
    /** pose: Position, Fahrtrichtung (yaw), Bodennormale, Kurvenlage edge (-1..1), Hocke crouch (0..1) */
    update(dt, pos, yaw, normal, edgeT, crouchT) {
      t += dt; S.e = damp(S.e, edgeT, 6, dt); S.c = damp(S.c, crouchT, 5, dt);
      const qUp = new THREE.Quaternion().setFromUnitVectors(Y, normal), qY = new THREE.Quaternion().setFromAxisAngle(Y, yaw);
      root.position.copy(pos); root.quaternion.multiplyQuaternions(qUp, qY); lean.rotation.set(0, 0, -S.e * 0.55);
      const c = S.c, hipH = 0.82 - c * 0.34, hx = -0.06 * c + S.e * 0.12; hip.set(hx, 0.22 + hipH, 0);
      for (let i = 0; i < 2; i++) { A.set(-0.03, 0.26, feet[i]); Hp.set(hx, hip.y, feet[i] * 0.55); joint(A, Hp, 0.45, 0.45, toe, K); span(shin[i], A, K); span(thigh[i], K, Hp); cuffs[i].position.set(A.x, A.y - 0.05, A.z); }
      pelvis.position.copy(hip); pelvis.position.y -= 0.08;
      const lf = 0.22 + c * 0.34 + S.e * 0.3; topv.set(hip.x + Math.sin(lf) * 0.56, hip.y + Math.cos(lf) * 0.56, 0);
      torso.position.copy(hip); torso.rotation.set(0, 0, -lf);
      hd.copy(topv).addScaledVector(tv.set(Math.sin(lf * 0.6), Math.cos(lf * 0.6), 0), 0.1); head.position.copy(hd); head.rotation.set(0, 1.12, -lf * 0.5);
      tail.rotation.set(Math.sin(t * 11) * 0.35, Math.sin(t * 7) * 0.4, 0);
      const wob = Math.sin(t * 2.3) * 0.04;
      for (let i = 0; i < 2; i++) { const z = i ? 0.25 : -0.25, f = i ? 1 : -1; sh.set(topv.x - 0.05, topv.y - 0.08, z);
        hd.set(sh.x + 0.16 + S.e * 0.35, sh.y - 0.4 + Math.abs(S.e) * 0.22 + wob, z + f * (0.26 + S.e * f * 0.1));
        joint(sh, hd, 0.31, 0.3, down, el); span(upper[i], sh, el); span(fore[i], el, hd); hands[i].position.copy(hd); }
    },
    /** Weltpunkt am Board (lokal x = Kante, z = Länge) */
    point(x, z, out) { return board.localToWorld(out.set(x, 0.02, z)); },
  };
}
