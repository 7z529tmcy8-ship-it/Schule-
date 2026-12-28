// Was man aus der Ich-Perspektive von sich selbst sieht: das Sandboard und die Handschuhe.
import * as THREE from 'three';

const M = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }

export function createViewModel() {
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xdde9ff, 0xf2f4f8, 1.1), dir = new THREE.DirectionalLight(0xffffff, 2.2); dir.position.set(0.4, 1, -0.6);
  scene.add(hemi, dir);
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); root.add(body);   // folgt dem Hang (nicht der Blickneigung)
  const base = M(0x15181e, 0.6), boot = M(0x1b2230, 0.45), bind = M(0xb8c0cc, 0.3, 0.7), glove = M(0x1a1a1f, 0.8);
  // Board (quer, Spitze nach vorne links)
  const board = new THREE.Group();
  board.add(box(0.3, 0.03, 1.55, M(0x1f5fd6, 0.3, 0.1), 0, 0, 0), box(0.3, 0.012, 1.55, base, 0, -0.02, 0));
  const nose = box(0.3, 0.03, 0.22, M(0x1f5fd6, 0.3, 0.1), 0, 0.04, -0.85); nose.rotation.x = 0.35; board.add(nose);
  const tail = box(0.3, 0.03, 0.22, M(0x1f5fd6, 0.3, 0.1), 0, 0.04, 0.85); tail.rotation.x = -0.35; board.add(tail);
  board.add(box(0.31, 0.031, 0.5, M(0xf2c230, 0.4), 0, 0.001, 0));
  for (const z of [-0.28, 0.28]) board.add(box(0.26, 0.08, 0.2, bind, 0, 0.05, z), box(0.2, 0.14, 0.28, boot, 0, 0.12, z));
  board.rotation.y = 1.2; board.position.set(0.05, -1.42, -1.35); body.add(board);
  // Hände (hängen an der Kamera, nicht am Hang)
  const hands = new THREE.Group(); root.add(hands);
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
    setGear() {},
    update(dt, cam, P, sunDir, sunColor) {
      t += dt; root.position.copy(cam.position); root.quaternion.copy(cam.quaternion);
      dir.position.copy(sunDir); dir.color.copy(sunColor);
      // Körper folgt dem Hang: Blickneigung und Rollen teilweise zurückdrehen
      const camPitch = cam.userData.pitch ?? 0, roll = cam.userData.roll ?? 0;
      body.rotation.set(P.ground ? (P.gpitch - camPitch) * 0.9 : -camPitch * 0.4 - 0.15, 0, -roll * 0.9);
      const carve = -P.steerS * Math.min(1, P.speed / 12);
      board.rotation.z = carve * 0.3;
      const sp = Math.min(1, P.speed / 30), bob = Math.sin(t * 9) * 0.008 * sp;
      const air = P.ground ? 0 : 1;
      bHand.position.set(carve * 0.08, air * 0.12 + bob, 0); bHand.rotation.z = carve * 0.25;
    },
  };
}
