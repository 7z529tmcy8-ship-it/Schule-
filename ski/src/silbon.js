// El Silbón als Fahrer-Figur: GLB-Modell mit Mixamo-Skelett. Die Haltung kommt weiter aus rider.js / moto-rider.js
// (dieselben Gelenkpunkte wie beim Voxel-Fahrer); hier werden nur die Knochen auf diese Punkte ausgerichtet.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';

const KEY = 'whiteout-rider';
// Wählbare Fahrer (alle mit Mixamo-Skelett). El Silbón bleibt Standard und ist in Geisterjagd/Geistersturm immer das Ziel.
export const SKIN_INFO = {
  silbon: { name: 'El Silbón', file: 'el-silbon.glb' },
  rene: { name: 'René Redo', file: 'skin-rene-redo.glb' },
  sindy: { name: 'Sindy', file: 'skin-sindy.glb' },
};
export const SKINS = Object.keys(SKIN_INFO);
export function riderSkin() { try { const v = localStorage.getItem(KEY); return v in SKIN_INFO ? v : 'silbon'; } catch { return 'silbon'; } }
export function setRiderSkin(v) { try { localStorage.setItem(KEY, v in SKIN_INFO ? v : 'silbon'); } catch { /* egal */ } }

const bytes = {};
/** Datei nur einmal laden, jede Figur bekommt eine eigene Kopie (eigenes Skelett) */
function loadOne(skin) {
  const f = SKIN_INFO[skin]?.file ?? SKIN_INFO.silbon.file;
  bytes[f] ??= fetch(new URL(`../assets/${f}`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(`${f} fehlt`); return r.arrayBuffer(); });
  return bytes[f].then((buf) => new Promise((res, rej) => new GLTFLoader().parse(buf, '', (g) => res(g.scene), rej)));
}

const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();

/**
 * Hängt El Silbón an `parent` (Gruppe, in deren Raum die Gelenkpunkte liegen).
 * face: Drehung um y, damit das Gesicht (Modell +z) in Fahrtrichtung zeigt. leg: Beinlänge des Voxel-Fahrers.
 * Gibt { ready, holder, pose(pts) } zurück; pose ist bis zum Laden wirkungslos.
 */
export function attachSilbon(parent, { face = 0, leg = 0.9, onReady, skin = 'silbon' } = {}) {
  const holder = new THREE.Group(); holder.visible = false; parent.add(holder);
  const R = { ready: false, holder, pose() {} };
  loadOne(skin).then((sc) => {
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
    /** wie aim, aber Start- und Zielpunkt in Weltkoordinaten */
    function aimW(bone, child, a, b) {
      child.updateWorldMatrix(true, false);
      bone.getWorldPosition(v1); child.getWorldPosition(v2); v2.sub(v1); v3.copy(b).sub(a);
      if (v2.lengthSq() < 1e-8 || v3.lengthSq() < 1e-8) return;
      q1.setFromUnitVectors(v2.normalize(), v3.normalize());
      bone.getWorldQuaternion(q2); q2.premultiply(q1);
      bone.parent.getWorldQuaternion(q1).invert(); bone.quaternion.copy(q1.multiply(q2));
    }
    // Arme mit echter Zwei-Gelenk-IK: die Hand landet an der Zielstelle (z. B. am Board beim Grab), obwohl Rumpf und Arme
    // von El Silbón länger sind als beim Voxel-Fahrer; der Ellbogen zeigt dorthin, wohin ihn die Haltung schickt
    const iS = new THREE.Vector3(), iT = new THREE.Vector3(), iE = new THREE.Vector3(), iU = new THREE.Vector3(), iP = new THREE.Vector3(), iC = new THREE.Vector3();
    // w = 1: Hand genau an die Zielstelle (Grab); w = 0: Haltung relativ zur eigenen Schulter (lockere Balance-Arme)
    const iO = new THREE.Vector3();
    function armIK(arm, fore, hand, shL, elbowL, handL, w) {
      arm.updateWorldMatrix(true, true);
      arm.getWorldPosition(iS); fore.getWorldPosition(iC); const L1 = iS.distanceTo(iC); hand.getWorldPosition(iE); const L2 = iC.distanceTo(iE);
      iO.copy(shL).applyMatrix4(parent.matrixWorld); iO.subVectors(iS, iO).multiplyScalar(1 - w);
      iT.copy(handL).applyMatrix4(parent.matrixWorld).add(iO); iP.copy(elbowL).applyMatrix4(parent.matrixWorld).add(iO);
      iU.copy(iT).sub(iS); let d = iU.length(); if (d < 1e-5) return; iU.divideScalar(d);
      d = Math.min(L1 + L2 - 1e-4, Math.max(Math.abs(L1 - L2) + 1e-4, d));
      iP.sub(iS); iP.addScaledVector(iU, -iP.dot(iU)); if (iP.lengthSq() < 1e-8) iP.set(0, -1, 0).addScaledVector(iU, iU.y); iP.normalize();
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      iE.copy(iS).addScaledVector(iU, a).addScaledVector(iP, h);
      aimW(arm, fore, iS, iE);
      fore.updateWorldMatrix(true, true); fore.getWorldPosition(iC);
      iT.copy(iS).addScaledVector(iU, d);
      aimW(fore, hand, iC, iT);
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
        armIK(B[side + 'Arm'], B[side + 'ForeArm'], B[side + 'Hand'], P.shoulders[k], P.elbows[k], P.hands[k], P.handW?.[k] ?? 0);
      }
    };
    R.ready = true; onReady?.();
  }).catch((e) => console.warn('El Silbón konnte nicht geladen werden:', e));
  return R;
}
