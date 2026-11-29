import * as THREE from 'three';
import { CFG } from '../config.js';
import { damp, DEG } from '../core/math.js';

// Schräg-von-oben-Kamera, die dem Auto weich folgt und etwas vorausschaut.
export function createFollowCamera(camera) {
  const C = CFG.camera;
  const dir = new THREE.Vector3(
    -Math.sin(C.yawDeg * DEG) * Math.cos(C.pitchDeg * DEG),
    Math.sin(C.pitchDeg * DEG),
    -Math.cos(C.yawDeg * DEG) * Math.cos(C.pitchDeg * DEG),
  );   // Richtung vom Ziel zur Kamera
  const target = new THREE.Vector3();
  let dist = C.distance;
  let shake = 0;

  return {
    snap(v) { target.set(v.x, 0, v.z); this.update(v, 0); },
    addShake(amount) { shake = Math.min(1.5, shake + amount); },
    update(v, dt) {
      const tx = v.x + v.vx * C.lookAhead, tz = v.z + v.vz * C.lookAhead;
      if (dt > 0) {
        target.x = damp(target.x, tx, C.follow, dt);
        target.z = damp(target.z, tz, C.follow, dt);
        const speedFrac = Math.min(1, Math.hypot(v.vx, v.vz) / v.type.vMax);
        dist = damp(dist, C.distance * (1 + C.zoomBySpeed * speedFrac), 2, dt);
        shake = Math.max(0, shake - dt * 4);
      } else {
        target.set(tx, 0, tz);
      }
      const sx = shake ? (Math.random() - 0.5) * shake : 0;
      const sz = shake ? (Math.random() - 0.5) * shake : 0;
      camera.position.set(target.x + dir.x * dist + sx, dir.y * dist, target.z + dir.z * dist + sz);
      camera.lookAt(target.x + sx, 0, target.z + sz);
      return target;
    },
  };
}
