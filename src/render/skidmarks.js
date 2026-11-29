import * as THREE from 'three';
import { UNIT } from './voxelModels.js';

// Reifenspuren beim Driften: Ringpuffer aus flachen dunklen Streifen (ein Zeichenbefehl).
export function createSkidmarks(scene, max) {
  const geo = new THREE.PlaneGeometry(0.32, 0.55);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.32, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  let next = 0;

  function add(x, z, yaw) {
    p.set(x, 0.07, z);
    q.setFromAxisAngle(up, yaw);
    m.compose(p, q, one);
    mesh.setMatrixAt(next, m);
    next = (next + 1) % max;
    mesh.count = Math.min(max, mesh.count + 1);
    mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    // nach jedem Physik-Schritt aufrufen
    update(v) {
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      v.type.wheels.positions.forEach(([wx, wz], i) => {
        if (wz > 0) return;                        // nur Hinterräder
        const x = v.x + (wx * fz + wz * fx) * UNIT;
        const z = v.z + (-wx * fx + wz * fz) * UNIT;
        const last = (v._skid ||= {});            // letzte Spur-Position pro Rad, je Fahrzeug
        if (!v.drifting && !(v.brake && v.speed > 4)) { delete last[i]; return; }
        const l = last[i];
        if (!l || Math.hypot(x - l[0], z - l[1]) > 0.45) {
          add(x, z, Math.atan2(v.vx, v.vz));
          last[i] = [x, z];
        }
      });
    },
  };
}
