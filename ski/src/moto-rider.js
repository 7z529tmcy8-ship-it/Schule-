// Motocross-Maschine mit Fahrer für die Verfolgerkamera: Federung, Lenkung, Schräglage, Wheelie, Saltos, Freihand-Posen, Sturz.
// Gleiche Schnittstelle wie rider.js. Physik bleibt in player.js – hier nur Darstellung.
// Wenige Zeichenaufrufe: feste Teile der Maschine sind je Material zu einem Netz zusammengefasst (Farben als Vertexfarben).
import * as THREE from 'three';
import { createBodyDyn } from './bodydyn.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { heightAt } from './terrain.js';
import { sanitize } from './board-design.js';
import { attachSilbon } from './silbon.js';

const Y = new THREE.Vector3(0, 1, 0);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const tv = new THREE.Vector3(), tq = new THREE.Quaternion(), tm = new THREE.Matrix4(), ts = new THREE.Vector3(1, 1, 1);

/** Geometrie einfärben (Vertexfarbe), verschieben/drehen */
function paint(g, color, pos = [0, 0, 0], rot = [0, 0, 0]) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute?.('uv');
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.applyMatrix4(tm.compose(tv.set(...pos), tq.setFromEuler(new THREE.Euler(...rot)), ts)); return g;
}
const boxG = (w, h, d, c, pos, rot) => paint(new THREE.BoxGeometry(w, h, d), c, pos, rot);
/** Stab zwischen zwei Punkten */
function beam(a, b, r, c, seg = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg); g.translate(0, L / 2, 0);
  g.applyMatrix4(tm.compose(A, tq.setFromUnitVectors(Y, d.normalize()), ts));
  return paint(g, c);
}
/** Rad: Reifen mit Stollen-Optik, Felge, Nabe, Speichen; Achse = x */
function wheelGeo(R) {
  const parts = [];
  const tire = new THREE.TorusGeometry(R - 0.06, 0.065, 6, 20); tire.rotateY(Math.PI / 2); parts.push(paint(tire, 0x1b1c1f));
  const rim = new THREE.TorusGeometry(R - 0.125, 0.014, 4, 20); rim.rotateY(Math.PI / 2); parts.push(paint(rim, 0x9aa1ab));
  const hub = new THREE.CylinderGeometry(0.05, 0.05, 0.13, 8); hub.rotateZ(Math.PI / 2); parts.push(paint(hub, 0x6d737c));
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; parts.push(boxG(0.008, R - 0.17, 0.008, 0xc3c8cf, [k % 2 ? 0.03 : -0.03, Math.cos(a) * (R - 0.08) / 2, Math.sin(a) * (R - 0.08) / 2], [a, 0, 0])); }
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; parts.push(boxG(0.15, 0.03, 0.04, 0x16171a, [0, Math.cos(a) * (R + 0.002), Math.sin(a) * (R + 0.002)], [a, 0, 0])); }   // Stollen
  return mergeGeometries(parts);
}
/** Startnummerntafel */
function plateTex(num) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 112; const x = c.getContext('2d');
  x.fillStyle = '#f4f4f1'; x.beginPath(); x.roundRect(4, 4, 120, 104, 18); x.fill();
  x.fillStyle = '#16181c'; x.font = 'italic 900 78px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(num), 64, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Glied mit Einheitslänge (Pivot unten), wird zwischen zwei Punkte gespannt */
function limbMesh(r0, r1, mat) { const g = new THREE.CylinderGeometry(r1, r0, 1, 7); g.translate(0, 0.5, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }
function span(m, a, b) { tv.subVectors(b, a); const L = tv.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(Y, tv.normalize()); m.scale.y = Math.max(0.01, L); }
function joint(a, b, L1, L2, dir, out) {
  const ab = new THREE.Vector3().subVectors(b, a), d = Math.min(ab.length(), L1 + L2 - 0.001), ax = ab.normalize();
  const bend = dir.clone().addScaledVector(ax, -dir.dot(ax)).normalize();
  const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  return out.copy(a).addScaledVector(ax, x).addScaledVector(bend, h);
}

// Maße der Maschine (lokal: vorn = −z, rechts = +x, Boden y = 0)
const RR = 0.34, RF = 0.36, AXR = [0, RR, 0.68], AXF = [0, RF, -0.8], HEAD = [0, 1.02, -0.5], RAKE = Math.atan2(0.28, 0.66), FORK = 0.72;

export function createMotoRider(scene, opts = {}) {
  const DYN = createBodyDyn(), tq0 = new THREE.Quaternion();
  let S_lamp = null;
  const root = new THREE.Group(), flipP = new THREE.Group(), lean = new THREE.Group(), wPiv = new THREE.Group(), bike = new THREE.Group();
  root.add(flipP); flipP.position.y = 0.8; flipP.add(lean); lean.position.y = -0.8; lean.add(wPiv); wPiv.position.z = AXR[2]; wPiv.add(bike); bike.position.z = -AXR[2];
  scene.add(root);
  const vc = (r = 0.55, m = 0.1) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: m });
  const paintM = new THREE.MeshStandardMaterial({ color: opts.jacket ?? 0xe8501e, roughness: 0.38, metalness: 0.05 });
  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };
  // ---- feste Teile: Rahmen, Motor, Schwinge, Auspuff, Sitzbank (neutral) und Tank, Kühlerverkleidung, Kotflügel, Seitenteile (Lackfarbe)
  const neutral = [
    boxG(0.24, 0.3, 0.38, 0x2b2e34, [0, 0.52, 0.02]),                                   // Motor
    boxG(0.3, 0.12, 0.16, 0x3a3e45, [0, 0.6, -0.16]),                                   // Zylinderkopf
    beam(HEAD, [0, 0.58, -0.08], 0.03, 0x8c929b), beam([0, 0.98, -0.46], [0, 0.95, 0.25], 0.026, 0x8c929b),   // Rahmen
    beam([0, 0.58, 0.18], [0, 0.95, 0.25], 0.026, 0x8c929b),
    beam([0.1, 0.5, 0.2], [0.1, RR, AXR[2]], 0.024, 0xa0a6ae), beam([-0.1, 0.5, 0.2], [-0.1, RR, AXR[2]], 0.024, 0xa0a6ae),   // Schwinge
    beam([0, 0.52, 0.32], [0, 0.94, 0.16], 0.035, 0xd8892a),                            // Federbein
    beam([0.12, 0.6, -0.12], [0.17, 0.7, 0.3], 0.03, 0x5b6068), beam([0.17, 0.7, 0.3], [0.19, 0.92, 0.72], 0.05, 0x3a3d42),   // Auspuff
    beam([0.19, 0.92, 0.72], [0.19, 0.94, 0.78], 0.032, 0x9aa1ab),
    boxG(0.25, 0.08, 0.7, 0x1a1c20, [0, 1.06, 0.2], [-0.06, 0, 0]),                     // Sitzbank
    boxG(0.34, 0.05, 0.05, 0x5b6068, [0, 0.47, 0.08]),                                   // Fußrasten
    boxG(0.06, 0.12, 0.04, 0x2b2e34, [-0.15, 0.56, 0.1]),                                // Schalthebel/Bremse
  ];
  const painted = [
    boxG(0.3, 0.18, 0.42, 0xffffff, [0, 1.0, -0.24], [0.1, 0, 0]),                      // Tank
    boxG(0.05, 0.3, 0.36, 0xffffff, [0.17, 0.86, -0.3], [0.25, 0, 0]), boxG(0.05, 0.3, 0.36, 0xffffff, [-0.17, 0.86, -0.3], [0.25, 0, 0]),   // Kühlerverkleidung
    boxG(0.22, 0.035, 0.62, 0xffffff, [0, 1.05, 0.8], [-0.28, 0, 0]),                   // Heckkotflügel
    boxG(0.03, 0.2, 0.34, 0xffffff, [0.135, 0.9, 0.46], [-0.2, 0, 0]), boxG(0.03, 0.2, 0.34, 0xffffff, [-0.135, 0.9, 0.46], [-0.2, 0, 0]),   // Seitenteile
  ];
  bike.add(mesh(mergeGeometries(neutral), vc(0.6, 0.25)), mesh(mergeGeometries(painted.map((g) => { g.deleteAttribute('color'); return g; })), paintM));
  // ---- Hinterrad
  const wheelR = mesh(wheelGeo(RR), vc(0.8)); wheelR.position.set(...AXR); bike.add(wheelR);
  // ---- Front: Lenkkopf (geneigt) -> Lenkung -> Gabel, Lenker, Kotflügel, Startnummer, Vorderrad
  const head = new THREE.Group(); head.position.set(...HEAD); head.rotation.x = RAKE; bike.add(head);
  const steer = new THREE.Group(); head.add(steer);
  const front = [
    beam([0.1, 0.02, 0], [0.1, -FORK, 0], 0.03, 0xc9a43a), beam([-0.1, 0.02, 0], [-0.1, -FORK, 0], 0.03, 0xc9a43a),   // Gabel (golden)
    beam([0.1, 0.02, 0], [0.1, -0.32, 0], 0.042, 0x2b2e34), beam([-0.1, 0.02, 0], [-0.1, -0.32, 0], 0.042, 0x2b2e34),
    boxG(0.28, 0.05, 0.08, 0x3a3e45, [0, 0.03, 0]),                                     // Gabelbrücke
    beam([0, 0.05, 0.02], [0, 0.13, 0.05], 0.02, 0x2b2e34),
    beam([-0.4, 0.15, 0.06], [0.4, 0.15, 0.06], 0.014, 0x2b2e34),                      // Lenker
    beam([-0.42, 0.15, 0.06], [-0.3, 0.15, 0.06], 0.022, 0x111214), beam([0.3, 0.15, 0.06], [0.42, 0.15, 0.06], 0.022, 0x111214),   // Griffe
  ];
  steer.add(mesh(mergeGeometries(front), vc(0.5, 0.3)));
  const fpaint = [boxG(0.17, 0.03, 0.52, 0xffffff, [0, -0.36, -0.1], [-0.3 - RAKE * 0.2, 0, 0])];
  steer.add(mesh(mergeGeometries(fpaint.map((g) => { g.deleteAttribute('color'); return g; })), paintM));
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.23), new THREE.MeshStandardMaterial({ map: plateTex(opts.num ?? 1), roughness: 0.5 }));
  plate.position.set(0, -0.06, -0.11); plate.rotation.set(0.25 - RAKE, Math.PI, 0); steer.add(plate);
  { const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 14), new THREE.MeshStandardMaterial({ color: 0xf4efe2, emissive: 0xfff0d0, emissiveIntensity: 0.2, roughness: 0.15 })); lamp.rotation.x = Math.PI / 2 - RAKE; lamp.position.set(0, 0.09, -0.125); steer.add(lamp); S_lamp = lamp; }
  const wheelF = mesh(wheelGeo(RF), vc(0.8)); wheelF.position.set(0, -FORK, 0); wheelF.rotation.x = -RAKE; steer.add(wheelF);

  // ---- Fahrer: Helm mit Kinnteil und Schirm, Brille, Trikot, Hose, Stiefel, Handschuhe
  const F = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r, flatShading: true });
  const jersey = F(opts.jacket ?? 0xe8501e, 0.8), jerseyD = F(0x23272f, 0.85), pants = F(0x2a2f38, 0.85), boot = F(0xe9e9e6, 0.6), glove = F(0x17181b, 0.8);
  const helmet = F(opts.jacket != null ? 0xf2f2ee : 0xf4f4f1, 0.35), goggle = F(0x2f8fc2, 0.2), skin = F(0xc98e68, 0.7);
  const thigh = [limbMesh(0.085, 0.075, pants), limbMesh(0.085, 0.075, pants)], shin = [limbMesh(0.075, 0.08, boot), limbMesh(0.075, 0.08, boot)];
  const feet = [mesh(new THREE.BoxGeometry(0.11, 0.08, 0.28), boot), mesh(new THREE.BoxGeometry(0.11, 0.08, 0.28), boot)];
  const upper = [limbMesh(0.055, 0.05, jersey), limbMesh(0.055, 0.05, jersey)], fore = [limbMesh(0.05, 0.055, jersey), limbMesh(0.05, 0.055, jersey)];
  const hands = [mesh(new THREE.BoxGeometry(0.09, 0.09, 0.1), glove), mesh(new THREE.BoxGeometry(0.09, 0.09, 0.1), glove)];
  const pelvis = mesh(new THREE.BoxGeometry(0.32, 0.18, 0.26), pants);
  const torso = new THREE.Group();
  { const g = new THREE.CylinderGeometry(0.17, 0.16, 0.56, 8); g.translate(0, 0.28, 0); g.scale(1.15, 1, 0.85); torso.add(mesh(g, jersey));
    const st = new THREE.BoxGeometry(0.36, 0.08, 0.27); st.translate(0, 0.43, 0); torso.add(mesh(st, jerseyD));   // Schulterstreifen
    const nb = new THREE.BoxGeometry(0.06, 0.3, 0.2); nb.translate(0, 0.25, 0.135); torso.add(mesh(nb, jerseyD)); }   // Rückennummer-Feld
  const headG = new THREE.Group();
  { const hg = new THREE.SphereGeometry(0.17, 10, 8); hg.scale(0.95, 1, 1.08); headG.add(mesh(hg, helmet));
    headG.add(mesh(new THREE.BoxGeometry(0.2, 0.09, 0.12).translate(0, -0.09, -0.13), helmet));               // Kinnteil
    headG.add(mesh(new THREE.BoxGeometry(0.24, 0.02, 0.17).translate(0, 0.13, -0.17).rotateX(-0.25), jersey)); // Schirm
    headG.add(mesh(new THREE.BoxGeometry(0.22, 0.07, 0.05).translate(0, 0.0, -0.17), goggle));
    headG.add(mesh(new THREE.BoxGeometry(0.1, 0.05, 0.05).translate(0, -0.05, -0.155), skin)); }
  bike.add(...thigh, ...shin, ...feet, ...upper, ...fore, ...hands, pelvis, torso, headG);
  // El Silbón (im Menü wählbar): GLB-Figur folgt denselben Gelenkpunkten, der Voxel-Körper wird ausgeblendet
  const body = [...thigh, ...shin, ...feet, ...upper, ...fore, ...hands, pelvis, torso, headG];
  const V = () => new THREE.Vector3(), PT = { hip: V(), neck: V(), head: V(), hips: [V(), V()], knees: [V(), V()], ankles: [V(), V()], shoulders: [V(), V()], elbows: [V(), V()], hands: [V(), V()], headYaw: 0 };
  // je Skin eine eigene GLB-Figur (wird beim ersten Wählen geladen); silb ist die gerade gezeigte
  const figs = {}; let silb = null, skinOn = false;
  const showSkin = () => { const on = skinOn && !!silb?.ready; for (const m of body) m.visible = !on; for (const f of Object.values(figs)) f.holder.visible = on && f === silb; };
  function setSkin(v) { skinOn = !!v; if (skinOn) silb = figs[v] ??= attachSilbon(bike, { face: Math.PI, leg: 0.92, onReady: showSkin, skin: v }); showSkin(); }
  if (opts.skin) setSkin(opts.skin);

  const S = { up: new THREE.Vector3(0, 1, 0), visFlip: 0, roll: 0, wheelie: 0, stand: 0.6, crouch: 0, steer: 0, spinR: 0, spinF: 0, crashR: [0, 0, 0], noH: 0, sup: 0, dive: 0 };
  const qUp = new THREE.Quaternion(), qYaw = new THREE.Quaternion(), n = new THREE.Vector3();
  const hip = new THREE.Vector3(), sh = new THREE.Vector3(), hd = new THREE.Vector3(), K = new THREE.Vector3(), E = new THREE.Vector3(), A = new THREE.Vector3(), grip = new THREE.Vector3();
  const kneeDir = new THREE.Vector3(), elbDir = new THREE.Vector3();
  let t = 0;
  function applyDesign(dIn) {
    const d = sanitize(dIn);
    if (opts.jacket == null) { paintM.color.set(d.rider.accent); jersey.color.set(d.rider.main); jerseyD.color.set(d.rider.accent); }
    goggle.color.set(d.rider.goggle);
  }
  if (opts.design) applyDesign(opts.design);
  return {
    root, applyDesign, setSkin, moto: true,
    setShadow(v) { if (root.userData.sh === v) return; root.userData.sh = v; root.traverse((o) => { if (o.isMesh) o.castShadow = v; }); },
    get position() { return root.position; },
    makeGhost(opacity = 0.38) { root.traverse((o) => { if (!o.isMesh) return; o.castShadow = false; const c = o.material.clone(); c.transparent = true; c.opacity = opacity; c.depthWrite = false; o.material = c; }); },
    set visible(v) { root.visible = v; },
    get visible() { return root.visible; },
    reset() { S.visFlip = 0; S.crashR = [0, 0, 0]; S.wheelie = 0; S.roll = 0; DYN.reset(); },
    onLand() { S.visFlip = wrap(S.visFlip); },
    update(dt, P) {
      t += dt;
      const air = !P.ground && P.crash <= 0, crash = P.crash > 0, sp = P.speed, sf = clamp(sp / 10);
      if (P.ground) { const e = 0.6, hx = heightAt(P.x + e, P.z) - heightAt(P.x - e, P.z), hz = heightAt(P.x, P.z + e) - heightAt(P.x, P.z - e); n.set(-hx, 2 * e, -hz).normalize(); } else n.set(0, 1, 0);
      S.up.lerp(n, 1 - Math.exp(-(P.ground ? 12 : 3) * dt)).normalize();
      qUp.setFromUnitVectors(Y, S.up); qYaw.setFromAxisAngle(Y, P.yaw);
      root.position.set(P.x, P.y, P.z); root.quaternion.multiplyQuaternions(qUp, qYaw);
      if (air) S.visFlip = P.flip; else S.visFlip = damp(S.visFlip, 0, 10, dt);
      // Schräglage in Kurven (nach innen), Wheelie, Eintauchen der Gabel beim Bremsen
      S.roll = damp(S.roll, air || crash ? 0 : -P.steerS * sf * 0.42, 6, dt);
      S.wheelie = damp(S.wheelie, crash ? 0 : (P.wheelie ?? 0), 10, dt);
      S.dive = damp(S.dive, P.ground ? P.brake : 0, 8, dt);
      if (crash) { for (let i = 0; i < 3; i++) S.crashR[i] += P.crashSpin[i] * dt * 0.6; flipP.rotation.set(S.crashR[0], S.crashR[1], S.crashR[2]); }
      else { S.crashR = [0, 0, 0]; flipP.rotation.set(S.visFlip, 0, 0); }
      lean.rotation.set(0, 0, S.roll);
      wPiv.rotation.x = S.wheelie * 0.62 - S.dive * 0.06;
      bike.position.y = -(P.landDip ?? 0) * 0.12;
      // Lenkung (bei Tempo weniger Einschlag), Räder drehen
      S.steer = damp(S.steer, -P.steerS * (0.45 - 0.3 * clamp(sp / 22)), 10, dt);
      steer.rotation.y = S.steer;
      const vr = air ? (P.gas > 0.5 ? 40 : S.spinR * 0.98) : sp / RR;
      S.spinR = vr; S.spinF = air ? S.spinF * 0.99 : sp / RF;
      wheelR.rotation.x -= vr * dt; wheelF.rotation.x -= S.spinF * dt;
      // Haltung: steht in den Rasten (bei Tempo, in der Luft), sitzt bei wenig Tempo; Posen in der Luft
      S.stand = damp(S.stand, crash ? 0.3 : air ? 1 : 0.25 + 0.75 * clamp((sp - 5) / 8), 4, dt);
      S.crouch = damp(S.crouch, Math.min(1, (P.landDip ?? 0) * 1.6 + (air ? 0.15 : 0)), (P.landDip ?? 0) > 0.05 ? 16 : 6, dt);
      const pose = air ? (P.pose ?? 0) : 0, supK = sm(((P.poseT ?? 0) - 0.4) / 0.3);
      S.sup = damp(S.sup, pose * supK, 9, dt); S.noH = damp(S.noH, pose * (1 - supK), 12, dt);
      const st = S.stand, c = S.crouch, wob = Math.sin(t * 13) * 0.006 * sf;
      hip.set(0, 1.13 + st * 0.3 - c * 0.16 + wob, 0.24 + st * 0.04);
      hip.lerp(tv.set(0, 1.42, 0.62), S.sup);
      // Körperdynamik: Beine federn Landungen und Wellen ab, beim Gas rutscht der Körper nach hinten, beim Bremsen nach vorn
      const D = DYN.update(dt, P, tq0.copy(root.quaternion));
      hip.x += D.hip.x * 0.7; hip.y += Math.max(-0.16, D.hip.y * 1.3); hip.z += D.hip.z * 0.9;
      pelvis.position.copy(hip); pelvis.position.y -= 0.05;
      // Oberkörper nach vorn geneigt (Angriffshaltung), im Superman fast waagerecht
      const lf = Math.max(0, 0.32 + st * 0.22 + c * 0.25 + S.sup * 0.95 - S.wheelie * 0.25 - D.torso.z * 2.0 + D.breathe * 0.008);
      sh.set(D.torso.x * 0.6, hip.y + Math.cos(lf) * 0.5, hip.z - Math.sin(lf) * 0.5);   // die Arme an den Griffen beugen sich dabei von selbst
      torso.position.copy(hip); torso.rotation.set(-lf, 0, -D.torso.x * 1.0);
      headG.position.set(0, sh.y + Math.cos(lf * 0.5) * 0.17, sh.z - Math.sin(lf * 0.5) * 0.17 - 0.03); headG.rotation.set(-lf * 0.25 + S.sup * 0.6, 0, 0);
      PT.hip.copy(hip); PT.neck.copy(sh); PT.head.copy(headG.position);
      bike.updateMatrixWorld(true);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        // Beine: Füße auf den Rasten, im Superman nach hinten gestreckt
        A.set(s * 0.19, 0.53, 0.09).lerp(tv.set(s * 0.15, hip.y + 0.05, hip.z + 0.85), S.sup);
        const H = tv.set(s * 0.11, hip.y - 0.04, hip.z).clone();
        kneeDir.set(s * 0.35, 0.2, -1).lerp(new THREE.Vector3(s * 0.2, -1, 0), S.sup);
        joint(A, H, 0.46, 0.46, kneeDir, K); span(shin[i], A, K); span(thigh[i], K, H);
        PT.ankles[i].copy(A); PT.knees[i].copy(K); PT.hips[i].copy(H);
        feet[i].position.set(A.x, A.y - 0.03, A.z - 0.05); feet[i].rotation.set(S.sup * 1.2, 0, 0);
        // Arme: Hände an den Griffen (folgen der Lenkung), beim No-Hander weit zur Seite nach oben
        grip.set(s * 0.37, 0.15, 0.06); steer.localToWorld(grip); bike.worldToLocal(grip);
        hd.copy(grip).lerp(tv.set(s * 0.72, sh.y + 0.32, sh.z + 0.08), S.noH);
        const sho = new THREE.Vector3(s * 0.2, sh.y - 0.05, sh.z + 0.02);
        elbDir.set(s * 1, -0.4, 0.5);
        joint(sho, hd, 0.3, 0.3, elbDir, E); span(upper[i], sho, E); span(fore[i], E, hd); hands[i].position.copy(hd);
        PT.shoulders[i].copy(sho); PT.elbows[i].copy(E); PT.hands[i].copy(hd);
      }
      if (skinOn && silb?.ready) silb.pose(PT);
    },
    /** Punkt am Hinterrad (z > 0) oder Vorderrad (z < 0), x seitlich – für Sandfontänen */
    boardPoint(x, z, out) { return bike.localToWorld(out.set(x * 0.5, 0.02, z >= 0 ? AXR[2] : AXF[2])); },
    /** Scheinwerfer über der Startnummer: Weltpunkt und Leuchtrichtung (leicht nach unten) */
    lampPose(pos, dir) { steer.localToWorld(pos.set(0, 0.09, -0.14)); dir.set(0, -Math.sin(RAKE + 0.09), -Math.cos(RAKE + 0.09)).transformDirection(steer.matrixWorld); return pos; },
    /** Sandfontäne am Hinterrad beim Gasgeben (Weltpunkt hinter dem Reifen) */
    roostPoint(out) { return bike.localToWorld(out.set(0, 0.05, AXR[2] + RR * 0.8)); },
    /** Scheinwerferglas leuchtet nachts */
    set lampGlow(k) { if (S_lamp) S_lamp.material.emissiveIntensity = 0.2 + k * 3; },
    /** Körperdynamik (zum Prüfen) */
    get dyn() { return DYN.out; },
    get edge() { return -S.roll; },
    get sw() { return false; },
  };
}
