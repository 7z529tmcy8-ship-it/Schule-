// El Silbón als Fahrer-Figur: GLB-Modell mit Mixamo-Skelett. Die Haltung kommt weiter aus rider.js / moto-rider.js
// (dieselben Gelenkpunkte wie beim Voxel-Fahrer); hier werden nur die Knochen auf diese Punkte ausgerichtet.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';

const KEY = 'whiteout-rider';
export const SKINS = ['std', 'silbon'];
export function riderSkin() { try { const v = localStorage.getItem(KEY); return SKINS.includes(v) ? v : 'std'; } catch { return 'std'; } }
export function setRiderSkin(v) { try { localStorage.setItem(KEY, v); } catch { /* egal */ } }

let bytes = null;
/** Datei nur einmal laden, jede Figur bekommt eine eigene Kopie (eigenes Skelett) */
function loadOne() {
  bytes ??= fetch(new URL('../assets/el-silbon.glb', import.meta.url)).then((r) => { if (!r.ok) throw new Error('El Silbón fehlt'); return r.arrayBuffer(); });
  return bytes.then((buf) => new Promise((res, rej) => new GLTFLoader().parse(buf, '', (g) => res(g.scene), rej)));
}

const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();

/**
 * Hängt El Silbón an `parent` (Gruppe, in deren Raum die Gelenkpunkte liegen).
 * face: Drehung um y, damit das Gesicht (Modell +z) in Fahrtrichtung zeigt. leg: Beinlänge des Voxel-Fahrers.
 * Gibt { ready, holder, pose(pts) } zurück; pose ist bis zum Laden wirkungslos.
 */
export function attachSilbon(parent, { face = 0, leg = 0.9, onReady } = {}) {
  const holder = new THREE.Group(); holder.visible = false; parent.add(holder);
  const R = { ready: false, holder, pose() {} };
  loadOne().then((sc) => {
    const B = {}; sc.traverse((o) => { if (o.isBone) B[o.name.replace(/^mixamorig:?/, '')] = o; if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    if (!BONES.every((n) => B[n])) { console.warn('El Silbón: Skelett unvollständig'); return; }
    sc.updateMatrixWorld(true);
    const wp = (n) => B[n].getWorldPosition(new THREE.Vector3());
    const s = leg / (wp('LeftUpLeg').distanceTo(wp('LeftLeg')) + wp('LeftLeg').distanceTo(wp('LeftFoot')));
    const hipRest = wp('Hips'), rest = Object.fromEntries(BONES.map((n) => [n, B[n].quaternion.clone()]));
    holder.add(sc); holder.scale.setScalar(s); holder.rotation.y = face;
    const up = new THREE.Vector3();
    /** Knochen so drehen, dass die Richtung zum Kind-Knochen von a nach b zeigt (a, b im parent-Raum) */
    function aim(bone, child, a, b) {
      child.updateWorldMatrix(true, false);
      bone.getWorldPosition(v1); child.getWorldPosition(v2); v2.sub(v1);
      v3.copy(b).sub(a).transformDirection(parent.matrixWorld);
      if (v2.lengthSq() < 1e-8 || v3.lengthSq() < 1e-8) return;
      q1.setFromUnitVectors(v2.normalize(), v3.normalize());
      bone.getWorldQuaternion(q2); q2.premultiply(q1);
      bone.parent.getWorldQuaternion(q1).invert(); bone.quaternion.copy(q1.multiply(q2));
    }
    R.pose = (P) => {
      for (const n of BONES) B[n].quaternion.copy(rest[n]);
      // Hüfte des Modells auf die Hüfte der Haltung setzen
      holder.position.copy(hipRest).multiplyScalar(s).applyAxisAngle(THREE.Object3D.DEFAULT_UP, face).negate().add(P.hip);
      parent.updateWorldMatrix(true, false); holder.updateMatrixWorld(true);
      aim(B.Spine, B.Neck, P.hip, P.neck);
      aim(B.Neck, B.Head, P.neck, P.head);
      if (P.headYaw) { up.set(0, 1, 0).transformDirection(parent.matrixWorld); q1.setFromAxisAngle(up, P.headYaw); B.Head.getWorldQuaternion(q2); q2.premultiply(q1); B.Neck.getWorldQuaternion(q1).invert(); B.Head.quaternion.copy(q1.multiply(q2)); }
      for (const [side, k] of [['Left', 0], ['Right', 1]]) {
        aim(B[side + 'UpLeg'], B[side + 'Leg'], P.hips[k], P.knees[k]);
        aim(B[side + 'Leg'], B[side + 'Foot'], P.knees[k], P.ankles[k]);
        aim(B[side + 'Arm'], B[side + 'ForeArm'], P.shoulders[k], P.elbows[k]);
        aim(B[side + 'ForeArm'], B[side + 'Hand'], P.elbows[k], P.hands[k]);
      }
    };
    R.ready = true; onReady?.();
  }).catch((e) => console.warn('El Silbón konnte nicht geladen werden:', e));
  return R;
}
