import * as THREE from 'three';

// Eis bricht ein: zuerst Risse unter dem Auto, dann ein Loch mit dunklem Wasser und Eisschollen am Rand.
// Die Spuren bleiben bis zur nächsten Runde liegen (kleiner Vorrat, älteste werden wiederverwendet).
const MAX = 12;

export function createIceFx(scene) {
  const crackMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
  const waterMat = new THREE.MeshBasicMaterial({ color: 0x163a5c });
  const shardMat = new THREE.MeshLambertMaterial({ color: 0xdff3fb });
  const items = [];

  function keep(obj) {
    scene.add(obj);
    items.push(obj);
    if (items.length > MAX) { const old = items.shift(); scene.remove(old); old.traverse(o => o.geometry?.dispose()); }
  }

  return {
    // Risse: Strahlen aus feinen Linien rund um die Stelle
    crack(x, z) {
      const g = new THREE.Group();
      g.position.set(x, 0.03, z);
      for (let k = 0; k < 9; k++) {
        const a = k / 9 * Math.PI * 2 + Math.random() * 0.4, len = 1.6 + Math.random() * 2.2;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.09, len), crackMat);
        m.rotation.x = -Math.PI / 2; m.rotation.z = a;
        m.position.set(Math.sin(a) * len / 2, 0, Math.cos(a) * len / 2);
        g.add(m);
        // Verästelung
        const b = new THREE.Mesh(new THREE.PlaneGeometry(0.06, len * 0.5), crackMat);
        b.rotation.x = -Math.PI / 2; b.rotation.z = a + 0.6;
        b.position.set(Math.sin(a) * len * 0.75 + Math.sin(a + 0.6) * len * 0.22, 0, Math.cos(a) * len * 0.75 + Math.cos(a + 0.6) * len * 0.22);
        g.add(b);
      }
      keep(g);
    },
    // Loch: dunkles Wasser, ringsum schräg stehende Eisschollen
    hole(x, z) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const water = new THREE.Mesh(new THREE.CircleGeometry(3.2, 9), waterMat);
      water.rotation.x = -Math.PI / 2; water.position.y = 0.035;
      g.add(water);
      for (let k = 0; k < 11; k++) {
        const a = k / 11 * Math.PI * 2 + Math.random() * 0.3, r = 3.0 + Math.random() * 0.5;
        const s = new THREE.Mesh(new THREE.BoxGeometry(1.0 + Math.random() * 0.8, 0.25, 0.7 + Math.random() * 0.5), shardMat);
        s.position.set(Math.sin(a) * r, 0.1, Math.cos(a) * r);
        s.rotation.set((Math.random() - 0.5) * 0.7, a, (Math.random() - 0.5) * 0.7);
        s.castShadow = true;
        g.add(s);
      }
      keep(g);
    },
    clear() { for (const o of items) { scene.remove(o); o.traverse(c => c.geometry?.dispose()); } items.length = 0; },
  };
}
