// Was man aus der Ich-Perspektive von sich selbst sieht: Skispitzen, Handschuhe, Stöcke oder das Board.
import * as THREE from 'three';

const M = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }

export function createViewModel() {
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xdde9ff, 0xf2f4f8, 1.1), dir = new THREE.DirectionalLight(0xffffff, 2.2); dir.position.set(0.4, 1, -0.6);
  scene.add(hemi, dir);
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); root.add(body);   // folgt dem Hang (nicht der Blickneigung)
  const skiTop = M(0xff4a1a, 0.35, 0.1), skiBase = M(0x15181e, 0.6), boot = M(0x1b2230, 0.45), bind = M(0xb8c0cc, 0.3, 0.7), glove = M(0x1a1a1f, 0.8), cuff = M(0xff4a1a, 0.6), pole = M(0xc8ced8, 0.25, 0.8), grip = M(0x111111, 0.7);
  // Ski
  const skis = new THREE.Group();
  for (const sx of [-0.15, 0.15]) {
    const s = new THREE.Group();
    s.add(box(0.1, 0.025, 1.7, skiTop, 0, 0, -0.55), box(0.1, 0.012, 1.7, skiBase, 0, -0.018, -0.55));
    const tip = box(0.1, 0.025, 0.3, skiTop, 0, 0.05, -1.48); tip.rotation.x = 0.45; s.add(tip);
    s.add(box(0.12, 0.05, 0.28, bind, 0, 0.035, 0.02), box(0.13, 0.22, 0.32, boot, 0, 0.15, 0.04));
    const stripe = box(0.03, 0.028, 1.2, M(0xffffff, 0.4), 0, 0.002, -0.6); s.add(stripe);
    s.position.set(sx, 0, 0); skis.add(s);
  }
  skis.position.set(0, -1.48, -0.25); body.add(skis);
  // Board (quer, Spitze nach vorne links)
  const board = new THREE.Group();
  board.add(box(0.3, 0.03, 1.55, M(0x1f5fd6, 0.3, 0.1), 0, 0, 0), box(0.3, 0.012, 1.55, skiBase, 0, -0.02, 0));
  const nose = box(0.3, 0.03, 0.22, M(0x1f5fd6, 0.3, 0.1), 0, 0.04, -0.85); nose.rotation.x = 0.35; board.add(nose);
  const tail = box(0.3, 0.03, 0.22, M(0x1f5fd6, 0.3, 0.1), 0, 0.04, 0.85); tail.rotation.x = -0.35; board.add(tail);
  board.add(box(0.31, 0.031, 0.5, M(0xf2c230, 0.4), 0, 0.001, 0));
  for (const z of [-0.28, 0.28]) board.add(box(0.26, 0.08, 0.2, bind, 0, 0.05, z), box(0.2, 0.14, 0.28, boot, 0, 0.12, z));
  board.rotation.y = 1.2; board.position.set(0.05, -1.42, -1.35); body.add(board);
  // Hände und Stöcke (Hände hängen an der Kamera, nicht am Hang)
  const hands = new THREE.Group(); root.add(hands);
  const mk = (side) => {
    const h = new THREE.Group();
    const fist = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.06, 4, 8), glove); fist.rotation.z = Math.PI / 2; h.add(fist);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.04, 3, 6), glove); thumb.position.set(-side * 0.035, 0.03, -0.035); thumb.rotation.x = 0.8; h.add(thumb);
    const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.05, 10), cuff); cf.rotation.x = Math.PI / 2 - 0.4; cf.position.set(0, -0.015, 0.065); h.add(cf);
    const p = new THREE.Group(); p.add(box(0.035, 0.16, 0.04, grip, 0, 0.02, 0)); const sh = box(0.018, 1.2, 0.018, pole, 0, -0.6, 0); p.add(sh);
    const bs = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 10), grip); bs.position.y = -1.1; p.add(bs);
    p.rotation.x = -0.55; p.rotation.z = side * 0.12; h.add(p); h.userData.pole = p;
    h.position.set(side * 0.4, -0.52, -0.85); h.rotation.set(0.25, -side * 0.25, 0); hands.add(h); return h;
  };
  const L = mk(-1), R = mk(1);
  // Snowboard: nur die vordere Hand, keine Stöcke
  const bHand = new THREE.Group(), bCuff = M(0x1f5fd6, 0.6);
  for (const [sd, x, y, z] of [[-1, -0.46, -0.42, -0.95], [1, 0.5, -0.6, -0.7]]) {
    const h = new THREE.Group(), f = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.07, 4, 8), glove); f.rotation.z = Math.PI / 2; h.add(f);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.05, 10), bCuff); c.rotation.x = Math.PI / 2 - 0.4; c.position.set(0, -0.015, 0.065); h.add(c);
    h.position.set(x, y, z); h.rotation.set(0.3, -sd * 0.3, sd * 0.4); bHand.add(h);
  }
  hands.add(bHand);
  let t = 0;
  return {
    scene, dir,
    setGear(k) { const ski = k === 'ski'; skis.visible = ski; L.visible = ski; R.visible = ski; board.visible = !ski; bHand.visible = !ski; },
    update(dt, cam, P, sunDir, sunColor) {
      t += dt; root.position.copy(cam.position); root.quaternion.copy(cam.quaternion);
      dir.position.copy(sunDir); dir.color.copy(sunColor);
      // Körper folgt dem Hang: Blickneigung und Rollen teilweise zurückdrehen
      const camPitch = cam.userData.pitch ?? 0, roll = cam.userData.roll ?? 0;
      body.rotation.set(P.ground ? (P.gpitch - camPitch) * 0.9 : -camPitch * 0.4 - 0.15, 0, -roll * 0.9);
      const carve = -P.steerS * Math.min(1, P.speed / 12);
      skis.rotation.set(0, carve * 0.18, carve * 0.35);
      board.rotation.z = carve * 0.3;
      const sp = Math.min(1, P.speed / 30), bob = Math.sin(t * 9) * 0.008 * sp;
      const tuck = P.tuck, air = P.ground ? 0 : 1;
      for (const [h, sd] of [[L, -1], [R, 1]]) {
        h.position.set(sd * (0.4 - tuck * 0.12), -0.52 + tuck * 0.1 + bob + air * 0.16, -0.85 - tuck * 0.1);
        h.userData.pole.rotation.x = -0.55 - tuck * 0.7 + air * 0.4 + (sd === Math.sign(P.steerS) ? 0.25 : 0) * sp;
      }
      bHand.position.set(carve * 0.08, air * 0.12 + bob, 0); bHand.rotation.z = carve * 0.25;
    },
  };
}
