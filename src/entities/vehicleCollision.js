import { CFG } from '../config.js';

// Fahrzeug gegen Fahrzeug: Kreise auseinanderschieben, Stoß nach Masse verteilen.
// Rückgabe: Aufprall-Tempo (m/s) entlang der Stoßrichtung, 0 wenn kein Zusammenstoß.
const pa = [0, 0], pb = [0, 0];

function circleWorld(v, [ox, oz], out) {
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  out[0] = v.x + ox * fz + oz * fx;
  out[1] = v.z - ox * fx + oz * fz;
  return out;
}

export function collideVehicles(a, b) {
  const ra = a.type.circleRadius, rb = b.type.circleRadius;
  // schneller Vorab-Test über den Abstand der Mittelpunkte
  const reach = ra + rb + 2.2;
  if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) return 0;

  let best = null;
  for (const ca of a.type.circles) {
    circleWorld(a, ca, pa);
    for (const cb of b.type.circles) {
      circleWorld(b, cb, pb);
      const dx = pb[0] - pa[0], dz = pb[1] - pa[1];
      const d = Math.hypot(dx, dz);
      const overlap = ra + rb - d;
      if (overlap > 0 && (!best || overlap > best.overlap)) {
        best = { overlap, nx: d > 1e-4 ? dx / d : 1, nz: d > 1e-4 ? dz / d : 0 };
      }
    }
  }
  if (!best) return 0;

  const ma = a.type.mass * (a.massMul || 1), mb = b.type.mass * (b.massMul || 1);
  const { overlap, nx, nz } = best;
  const sa = mb / (ma + mb), sb = ma / (ma + mb);
  a.x -= nx * overlap * sa; a.z -= nz * overlap * sa;
  b.x += nx * overlap * sb; b.z += nz * overlap * sb;

  const vrel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  if (vrel >= 0) return 0;                    // entfernen sich schon
  const j = -(1 + CFG.collision.vehicleBounce) * vrel / (1 / ma + 1 / mb);
  a.vx -= (j / ma) * nx; a.vz -= (j / ma) * nz;
  b.vx += (j / mb) * nx; b.vz += (j / mb) * nz;
  return -vrel;
}

// Schaden für Fahrzeug "self", wenn es mit "other" zusammenstößt
export function vehicleDamage(impact, self, other) {
  const C = CFG.collision;
  const ms = self.type.mass * (self.massMul || 1), mo = other.type.mass * (other.massMul || 1);
  return Math.max(0, impact - C.damageThreshold) * (mo / (ms + mo)) * C.vehicleDamageFactor * (other.type.ramPower || 1);
}
