// Voxel-Snowboarder für die Verfolgerkamera: Board, Beine mit Kniebeugung, Oberkörper mit Gewichtsverlagerung,
// Arme zum Ausbalancieren, Grab in der Luft, Sturz-Purzeln. Physik bleibt in player.js – hier nur Darstellung.
import * as THREE from 'three';
import { heightAt } from './terrain.js';

const Y = new THREE.Vector3(0, 1, 0);
const M = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; return m; }
/** Glied mit Einheitslänge (Pivot unten), wird zwischen zwei Punkte gespannt */
function limb(w, d, mat) { const g = new THREE.BoxGeometry(w, 1, d); g.translate(0, 0.5, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }
const tv = new THREE.Vector3();
function span(m, a, b) { tv.subVectors(b, a); const L = tv.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(Y, tv.normalize()); m.scale.y = L; }
/** Zwei-Glied-IK: Gelenk zwischen a und b, Beugung Richtung dir */
function joint(a, b, L1, L2, dir, out) {
  const ab = tv.subVectors(b, a), d = Math.min(ab.length(), L1 + L2 - 0.001), ax = ab.clone().normalize();
  const bend = dir.clone().addScaledVector(ax, -dir.dot(ax)).normalize();
  const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  return out.copy(a).addScaledVector(ax, x).addScaledVector(bend, h);
}
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };

export function createRider(scene) {
  const root = new THREE.Group(), pivot = new THREE.Group(), lean = new THREE.Group();
  root.add(pivot); pivot.position.y = 0.85; pivot.add(lean); lean.position.y = -0.85;
  scene.add(root);
  // Board: Längsachse z (Spitze -z), Zehenkante +x
  const bTop = M(0x1f5fd6, 0.3, 0.1), bBase = M(0x15181e, 0.6), bind = M(0xb8c0cc, 0.35, 0.6), boot = M(0x2a2e36, 0.5);
  const board = new THREE.Group(); lean.add(board);
  board.add(box(0.3, 0.035, 1.25, bTop, 0, 0.02, 0), box(0.3, 0.015, 1.25, bBase, 0, 0, 0), box(0.31, 0.037, 0.42, M(0xf2c230, 0.4), 0, 0.021, 0));
  for (const s of [-1, 1]) { const e = box(0.28, 0.035, 0.24, bTop, 0, 0.05, s * 0.72); e.rotation.x = s * 0.38; board.add(e); }
  const feet = [-0.25, 0.25];
  for (const z of feet) board.add(box(0.26, 0.07, 0.18, bind, 0, 0.07, z), box(0.2, 0.13, 0.3, boot, 0.02, 0.1, z));
  // Körper
  const jacket = M(0xff5a1a, 0.7), pants = M(0x23262e, 0.8), helmet = M(0xf4f6f8, 0.35, 0.1), goggle = M(0x39c8ff, 0.15, 0.7), glove = M(0x15161a, 0.8), skin = M(0xe8b48a, 0.7);
  const thigh = [limb(0.15, 0.15, pants), limb(0.15, 0.15, pants)], shin = [limb(0.13, 0.13, pants), limb(0.13, 0.13, pants)];
  const torso = limb(0.26, 0.4, jacket), pelvis = box(0.24, 0.16, 0.34, pants);
  const head = new THREE.Group(); head.add(box(0.24, 0.24, 0.24, helmet, 0, 0.12, 0), box(0.07, 0.08, 0.2, goggle, 0.12, 0.13, 0), box(0.02, 0.1, 0.18, skin, 0.11, 0.03, 0));
  const upper = [limb(0.1, 0.1, jacket), limb(0.1, 0.1, jacket)], fore = [limb(0.09, 0.09, jacket), limb(0.09, 0.09, jacket)], hands = [box(0.1, 0.1, 0.1, glove), box(0.1, 0.1, 0.1, glove)];
  lean.add(...thigh, ...shin, torso, pelvis, head, ...upper, ...fore, ...hands);

  const S = { crouch: 0.2, edge: 0, brake: 0, visFlip: 0, sw: false, up: new THREE.Vector3(0, 1, 0), grab: 0, armT: 0, crashR: [0, 0, 0] };
  const qUp = new THREE.Quaternion(), qYaw = new THREE.Quaternion(), n = new THREE.Vector3();
  const A = new THREE.Vector3(), H = new THREE.Vector3(), K = new THREE.Vector3(), hip = new THREE.Vector3(), top = new THREE.Vector3(), sh = new THREE.Vector3(), el = new THREE.Vector3(), hd = new THREE.Vector3();
  const toe = new THREE.Vector3(1, 0, 0), down = new THREE.Vector3(0.3, -1, 0);
  let t = 0;

  return {
    root,
    set visible(v) { root.visible = v; },
    get visible() { return root.visible; },
    reset() { S.sw = false; S.visFlip = 0; S.crashR = [0, 0, 0]; },
    onLand(e) { if (e.sw) S.sw = !S.sw; S.visFlip = wrap(S.visFlip); },
    update(dt, P) {
      t += dt;
      const air = !P.ground && P.crash <= 0 && !P.rail, crash = P.crash > 0, sf = Math.min(1, P.speed / 12);
      // Ausrichtung: am Boden nach der Hangneigung, in der Luft nach oben
      if (P.ground) { const e = 0.6, hx = heightAt(P.x + e, P.z) - heightAt(P.x - e, P.z), hz = heightAt(P.x, P.z + e) - heightAt(P.x, P.z - e); n.set(-hx, 2 * e, -hz).normalize(); } else n.set(0, 1, 0);
      S.up.lerp(n, 1 - Math.exp(-(P.ground ? 14 : 4) * dt)).normalize();
      qUp.setFromUnitVectors(Y, S.up); qYaw.setFromAxisAngle(Y, P.yaw + (S.sw ? Math.PI : 0));
      root.position.set(P.x, P.y, P.z); root.quaternion.multiplyQuaternions(qUp, qYaw);
      // Salto um die Querachse, nach der Landung weich zurück
      if (air) S.visFlip = P.flip; else S.visFlip = damp(S.visFlip, 0, 10, dt);
      // Haltung: Hocke bei Tempo/Landung, Kantengewicht in Kurven, Rutschen beim Bremsen
      const side = S.sw ? -1 : 1;
      const tc = crash ? 0.9 : air ? 0.55 + Math.min(0.35, P.air * 0.5) : 0.18 + P.tuck * 0.45 + P.landDip * 1.4 + P.brake * 0.25;
      S.crouch = damp(S.crouch, Math.min(1, tc), P.landDip > 0.05 ? 18 : 7, dt);
      S.edge = damp(S.edge, air || crash ? 0 : P.steerS * 0.4 * sf * side + P.brake * -0.22, 8, dt);
      S.brake = damp(S.brake, P.brake, 6, dt);
      S.grab = damp(S.grab, air && P.air > 0.3 && !P.rail ? 1 : 0, 6, dt);
      S.rail = damp(S.rail ?? 0, P.rail ? 1 : 0, 12, dt);
      lean.rotation.set(0, (P.two ? P.skidVis : S.brake * 0.9) + S.rail * 1.45, -S.edge);
      if (crash) { for (let i = 0; i < 3; i++) S.crashR[i] += P.crashSpin[i] * dt * 0.6; pivot.rotation.set(S.crashR[0], S.crashR[1], S.crashR[2]); }
      else { S.crashR = [0, 0, 0]; pivot.rotation.set(S.visFlip, 0, 0); }
      // Beine (IK)
      const c = S.crouch, hipH = 0.86 - c * 0.36, hx = -0.06 * c + S.edge * 0.12;
      hip.set(hx, 0.12 + hipH, 0);
      for (let i = 0; i < 2; i++) {
        A.set(0.03, 0.15, feet[i]); H.set(hx, hip.y, feet[i] * 0.45);
        joint(A, H, 0.47, 0.47, toe, K); span(shin[i], A, K); span(thigh[i], K, H);
      }
      pelvis.position.copy(hip); pelvis.rotation.set(0, 0, 0);
      // Oberkörper nach vorne/zur Kante geneigt
      const lf = 0.2 + c * 0.36 + S.edge * 0.3;
      top.set(hip.x + Math.sin(lf) * 0.56, hip.y + Math.cos(lf) * 0.56, 0);
      span(torso, hip, top);
      hd.copy(top).addScaledVector(tv.set(Math.sin(lf * 0.6), Math.cos(lf * 0.6), 0), 0.05);
      head.position.copy(hd); head.rotation.set(0, 1.15 - S.brake * 0.4, -lf * 0.5);
      // Arme: Balance, beim Carven mitgehen, in der Luft Grab an der Kante
      const wob = Math.sin(t * 2.3) * 0.04 * sf;
      for (let i = 0; i < 2; i++) {
        const z = i ? 0.2 : -0.2, f = i ? 1 : -1;
        sh.set(top.x - 0.04, top.y - 0.06, z);
        const bal = new THREE.Vector3(0.12 + S.edge * 0.4, -0.32 + Math.abs(S.edge) * 0.25 + wob, z + f * (0.4 + S.edge * f * 0.1));
        const grabP = new THREE.Vector3(0.17, 0.2 + c * 0.05, i ? 0.12 : -0.15);
        hd.copy(sh).add(bal).lerp(grabP, S.grab * (i ? 0.4 : 1));
        if (crash) hd.set(sh.x + 0.2, sh.y + 0.3, z * 2.2);
        joint(sh, hd, 0.3, 0.3, down, el); span(upper[i], sh, el); span(fore[i], el, hd); hands[i].position.copy(hd);
      }
    },
    /** Weltposition eines Punktes am Board (lokal: x = Kante, z = Länge) */
    boardPoint(x, z, out) { return lean.localToWorld(out.set(x, 0.02, z)); },
    get edge() { return S.edge; },
    get sw() { return S.sw; },
  };
}
