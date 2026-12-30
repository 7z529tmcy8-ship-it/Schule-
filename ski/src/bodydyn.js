// Körperdynamik für die Fahrer (Voxel und El Silbón): Masse-Feder-Dämpfer-Modell.
// Aus der echten Beschleunigung des Fahrers entsteht eine Trägheitskraft. Hüfte, Oberkörper und Arme sind daran
// mit Federn unterschiedlicher Härte aufgehängt: Landen drückt in die Knie, Bremsen wirft den Oberkörper nach vorn,
// Gas lässt ihn zurückfallen, in Kurven schwingt er nach außen und fängt sich wieder, im freien Fall heben die Arme ab.
import * as THREE from 'three';

/** Ein gedämpfter Feder-Schwinger je Achse; omega = Eigenfrequenz (rad/s), zeta = Dämpfung (1 = kein Nachschwingen) */
function spring(omega, zeta, gain, lim) {
  const x = new THREE.Vector3(), v = new THREE.Vector3(), k = omega * omega, c = 2 * zeta * omega;
  return {
    x,
    step(dt, f) {   // f = Trägheitskraft pro Masse (m/s²); in kleinen Teilschritten, damit es auch bei wenigen Bildern stabil bleibt
      const n = Math.min(12, Math.ceil(dt / 0.012)), h = dt / n;
      for (let i = 0; i < n; i++) for (const a of ['x', 'y', 'z']) {
        v[a] += (-k * x[a] - c * v[a] + f[a] * gain) * h; x[a] += v[a] * h;
        if (x[a] > lim[a]) { x[a] = lim[a]; v[a] = Math.min(0, v[a]); } else if (x[a] < -lim[a]) { x[a] = -lim[a]; v[a] = Math.max(0, v[a]); }
      }
    },
    reset() { x.set(0, 0, 0); v.set(0, 0, 0); },
  };
}

export function createBodyDyn() {
  const hip = spring(9, 0.5, 0.0055 * 81, { x: 0.09, y: 0.2, z: 0.09 });     // Beine: hart, schnell
  const torso = spring(6, 0.42, 0.009 * 36, { x: 0.22, y: 0.16, z: 0.22 });  // Oberkörper: weicher, schwingt nach
  const arms = spring(4.5, 0.32, 0.02 * 20, { x: 0.3, y: 0.32, z: 0.3 });     // Arme: am lockersten
  const pv = new THREE.Vector3(), a = new THREE.Vector3(), af = new THREE.Vector3(), f = new THREE.Vector3(), qi = new THREE.Quaternion();
  let init = false, pYaw = 0, yawRate = 0, t = 0;
  const out = { hip: hip.x, torso: torso.x, arms: arms.x, yawRate: 0, breathe: 0 };
  return {
    out,
    reset() { init = false; hip.reset(); torso.reset(); arms.reset(); af.set(0, 0, 0); },
    /** P = Spieler (vx, vy, vz, yaw), q = Weltdrehung des Fahrer-Rahmens (Trägheitskraft wird in diesen Raum gedreht) */
    update(dt, P, q) {
      if (dt <= 0) return out; t += dt;
      if (!init || P.crash > 0) { pv.set(P.vx, P.vy ?? 0, P.vz); pYaw = P.yaw; init = P.crash <= 0; hip.reset(); torso.reset(); arms.reset(); af.set(0, 0, 0); return out; }
      a.set(P.vx - pv.x, (P.vy ?? 0) - pv.y, P.vz - pv.z).divideScalar(dt); pv.set(P.vx, P.vy ?? 0, P.vz);
      if (a.lengthSq() > 160 * 160) a.set(0, 0, 0);   // Teleport (Neustart, Zurücksetzen): kein Ruck
      af.lerp(a, 1 - Math.exp(-28 * dt));                // Messrauschen glätten
      // Trägheitskraft = −Beschleunigung. Am Boden trägt die Unterlage die Schwerkraft; in der Luft fällt alles mit (fast schwerelos).
      f.copy(af).negate(); if (!P.ground) f.y *= 0.5;   // in der Luft: fast schwerelos, Arme und Oberkörper heben leicht ab
      f.applyQuaternion(qi.copy(q).invert());
      f.clampLength(0, 60);
      hip.step(dt, f); torso.step(dt, f); arms.step(dt, f);
      let dy = P.yaw - pYaw; dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2; pYaw = P.yaw;
      yawRate += (dy / dt - yawRate) * (1 - Math.exp(-10 * dt));
      out.yawRate = yawRate; out.breathe = Math.sin(t * (1.6 + Math.min(1.2, (P.speed ?? 0) * 0.04)) * 2.1);
      return out;
    },
  };
}
