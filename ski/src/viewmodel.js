// Was man aus der Ich-Perspektive von sich selbst sieht: das Sandboard und die Handschuhe.
import * as THREE from 'three';
import { createBoardModel } from './board-look.js';
import { sanitize } from './board-design.js';

const M = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

export function createViewModel() {
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xdde9ff, 0xf2f4f8, 1.1), dir = new THREE.DirectionalLight(0xffffff, 2.2); dir.position.set(0.4, 1, -0.6);
  scene.add(hemi, dir);
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); root.add(body);   // folgt dem Hang (nicht der Blickneigung)
  const glove = M(0x1a1a1f, 0.8);
  // Board (quer, Spitze nach vorne links): dasselbe Modell und Design wie in der Verfolgerkamera
  const BMOD = createBoardModel(), board = BMOD.group; board.traverse((o) => { o.castShadow = false; });
  board.rotation.y = 1.2; board.position.set(0.05, -1.435, -1.35); body.add(board);
  // Hände (hängen an der Kamera, nicht am Hang)
  const hands = new THREE.Group(); root.add(hands);
  const bHand = new THREE.Group(), bCuff = M(0x1f5fd6, 0.6);
  for (const [sd, x, y, z] of [[-1, -0.46, -0.42, -0.95], [1, 0.5, -0.6, -0.7]]) {
    const h = new THREE.Group(), f = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.07, 4, 8), glove); f.rotation.z = Math.PI / 2; h.add(f);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.05, 10), bCuff); c.rotation.x = Math.PI / 2 - 0.4; c.position.set(0, -0.015, 0.065); h.add(c);
    h.position.set(x, y, z); h.rotation.set(0.3, -sd * 0.3, sd * 0.4); bHand.add(h);
  }
  hands.add(bHand);
  // Motorrad: Lenker mit Griffen, Gabelbrücke, Startnummer-Oberkante, Hände an den Griffen
  const moto = new THREE.Group(); moto.visible = false; body.add(moto);
  { const dark = M(0x2b2e34, 0.5, 0.3), gold = M(0xc9a43a, 0.4, 0.5), white = M(0xf2f2ee, 0.5);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.8, 8), dark); bar.rotation.z = Math.PI / 2; moto.add(bar);
    for (const sd of [-1, 1]) {
      const g = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.13, 8), M(0x111214, 0.9)); g.rotation.z = Math.PI / 2; g.position.x = sd * 0.35; moto.add(g);
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), gold); f.position.set(sd * 0.1, -0.22, -0.12); f.rotation.x = -0.4; moto.add(f);
      const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.07, 4, 8), glove); h.rotation.z = Math.PI / 2; h.position.set(sd * 0.36, 0.03, 0.02); moto.add(h);
    }
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.08), dark); clamp.position.set(0, -0.04, -0.04); moto.add(clamp);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.02), white); plate.position.set(0, -0.08, -0.16); moto.add(plate); }
  moto.position.set(0, -0.42, -0.62); moto.traverse((o) => { o.castShadow = false; });
  let t = 0, isMoto = false;
  return {
    scene, dir,
    setGear(g) { isMoto = g === 'moto'; moto.visible = isMoto; board.visible = !isMoto; bHand.visible = !isMoto; },
    /** Werkstatt-Design: Board, Bindungen, Ärmelfarbe */
    applyDesign(dIn) { const d = sanitize(dIn); BMOD.apply(d); bCuff.color.set(d.rider.main); },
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
      if (isMoto) { moto.rotation.set(-(P.wheelie ?? 0) * 0.3, P.steerS * -0.25, carve * 0.35); moto.position.y = -0.42 + bob - (P.landDip ?? 0) * 0.15; }
    },
  };
}
