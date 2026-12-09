import * as THREE from 'three';
import { CFG } from '../config.js';

// Panzer-Granaten: fliegen im Bogen zu einem Zielpunkt. Vorher zeigt ein roter Warnkreis am Boden,
// wo sie einschlagen – so kann man ausweichen. Sie treffen alles, auch die Polizei.
const ringGeo = new THREE.RingGeometry(CFG.tank.blast.radius - 0.6, CFG.tank.blast.radius, 32);
ringGeo.rotateX(-Math.PI / 2);
const fillGeo = new THREE.CircleGeometry(CFG.tank.blast.radius, 32);
fillGeo.rotateX(-Math.PI / 2);
const shellGeo = new THREE.BoxGeometry(0.5, 0.5, 0.9);
const shellMat = new THREE.MeshLambertMaterial({ color: 0x2b2b2b });

export function createShells(scene, particles, onImpact) {
  const list = [];

  return {
    fire(fromX, fromZ, toX, toZ, owner = null) {
      const warnMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.8, depthWrite: false });
      const fillMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.12, depthWrite: false });
      const ring = new THREE.Mesh(ringGeo, warnMat), fill = new THREE.Mesh(fillGeo, fillMat);
      ring.position.set(toX, 0.09, toZ); fill.position.set(toX, 0.08, toZ);
      ring.renderOrder = fill.renderOrder = 2;
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.castShadow = true;
      scene.add(ring, fill, shell);
      list.push({ fromX, fromZ, toX, toZ, owner, t: 0, dur: CFG.tank.flight, ring, fill, shell, warnMat, fillMat });
      particles.smoke(fromX, fromZ, false);
      particles.sparks(fromX, fromZ, 4);
    },

    update(dt) {
      for (const s of [...list]) {
        s.t += dt;
        const k = Math.min(1, s.t / s.dur);
        // Bogenflug
        const x = s.fromX + (s.toX - s.fromX) * k, z = s.fromZ + (s.toZ - s.fromZ) * k;
        const y = 3 + Math.sin(k * Math.PI) * 14 - k * 3;
        s.shell.position.set(x, y, z);
        s.shell.lookAt(s.toX, 0, s.toZ);
        // Warnkreis pulsiert immer schneller
        const pulse = 0.5 + 0.5 * Math.sin(s.t * (8 + k * 20));
        s.warnMat.opacity = 0.5 + pulse * 0.5;
        s.fillMat.opacity = 0.08 + k * 0.2;
        s.fill.scale.setScalar(0.3 + k * 0.7);
        if (k >= 1) {
          s.ring.removeFromParent(); s.fill.removeFromParent(); s.shell.removeFromParent();
          s.warnMat.dispose(); s.fillMat.dispose();
          list.splice(list.indexOf(s), 1);
          onImpact(s.toX, s.toZ, s.owner);
        }
      }
    },

    get count() { return list.length; },

    clear() {
      for (const s of list) { s.ring.removeFromParent(); s.fill.removeFromParent(); s.shell.removeFromParent(); }
      list.length = 0;
    },
  };
}
