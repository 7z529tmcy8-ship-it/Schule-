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
    // Startbildschirm: Kamera kreist nah um das Auto
    orbit(v, time) {
      // Abstand nach Fahrzeuggröße (längste Ausdehnung des Modells in Metern)
      const t = v.type;
      t._size ??= Math.max(...t.model.map(([x, y, z, w, h, d]) => Math.max(Math.abs(z) + d / 2, Math.abs(x) + w / 2, y + h))) * 0.25;
      const a = time * 0.35 + 0.8, d = Math.min(30, 12 + t._size * 3.4), pitch = (24 + Math.max(0, t._size - 4) * 2) * DEG;
      camera.position.set(v.x + Math.sin(a) * Math.cos(pitch) * d, Math.sin(pitch) * d, v.z + Math.cos(a) * Math.cos(pitch) * d);
      camera.lookAt(v.x, -d * 0.07, v.z);
      target.set(v.x, 0, v.z);
    },
    addShake(amount) { shake = Math.min(1.5, shake + amount); },
    update(v, dt) {
      const tx = v.x + v.vx * C.lookAhead, tz = v.z + v.vz * C.lookAhead;
      if (dt > 0) {
        target.x = damp(target.x, tx, C.follow, dt);
        target.z = damp(target.z, tz, C.follow, dt);
        target.y = damp(target.y, v.camY || 0, 2.5, dt);
        const speedFrac = Math.min(1, Math.hypot(v.vx, v.vz) / v.type.vMax);
        dist = damp(dist, C.distance * (v.camDistMul || 1) * (1 + C.zoomBySpeed * speedFrac), 2, dt);
        shake = Math.max(0, shake - dt * 4);
      } else {
        target.set(tx, 0, tz);
      }
      const sx = shake ? (Math.random() - 0.5) * shake : 0;
      const sz = shake ? (Math.random() - 0.5) * shake : 0;
      camera.position.set(target.x + dir.x * dist + sx, target.y + dir.y * dist, target.z + dir.z * dist + sz);
      camera.lookAt(target.x + sx, target.y, target.z + sz);
      return target;
    },
  };
}
