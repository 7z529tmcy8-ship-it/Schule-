import { CFG } from '../config.js';
import { clamp, lerpAngle } from '../core/math.js';

// Fahrzeug gegen feste Hindernisse (Rechtecke).
// Das Fahrzeug besteht aus mehreren Kreisen entlang seiner Länge (type.circles: [seitlich, längs] in m).
// Rückgabe: stärkster Aufprall (Tempo in die Wand hinein, m/s) in diesem Schritt.
export function collideWithWorld(v, world) {
  const C = CFG.collision;
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  let maxImpact = 0;

  for (const [ox, oz] of v.type.circles) {
    const r = v.type.circleRadius;
    // Kreis-Mitte in Weltkoordinaten (gleiche Drehung wie beim Modell)
    let px = v.x + ox * fz + oz * fx;
    let pz = v.z - ox * fx + oz * fz;

    for (const s of world.solidsNear(px, pz, r + 0.5)) {
      const nx0 = clamp(px, s.minX, s.maxX), nz0 = clamp(pz, s.minZ, s.maxZ);
      let dx = px - nx0, dz = pz - nz0;
      let d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;

      let d = Math.sqrt(d2), nx, nz, push;
      if (d > 1e-4) {
        nx = dx / d; nz = dz / d; push = r - d;
      } else {
        // Kreismitte liegt IM Rechteck (sehr schnell oder Start): kürzesten Weg nach draußen nehmen
        const opts = [[px - s.minX, -1, 0], [s.maxX - px, 1, 0], [pz - s.minZ, 0, -1], [s.maxZ - pz, 0, 1]];
        opts.sort((a, b) => a[0] - b[0]);
        [, nx, nz] = opts[0]; push = opts[0][0] + r;
      }

      // herausschieben (ganzes Fahrzeug)
      v.x += nx * push; v.z += nz * push;
      px += nx * push; pz += nz * push;

      // Geschwindigkeit: Anteil in die Wand abprallen lassen
      const vn = v.vx * nx + v.vz * nz;
      if (vn < 0) {
        v.vx -= (1 + C.bounce) * vn * nx;
        v.vz -= (1 + C.bounce) * vn * nz;
        // seitliche Reibung an der Wand
        v.vx *= 1 - C.wallFriction; v.vz *= 1 - C.wallFriction;
        const impact = -vn;
        maxImpact = Math.max(maxImpact, impact);

        // Auto dreht sich etwas in Richtung "an der Wand entlang" (fühlt sich weniger klebrig an)
        const sp = Math.hypot(v.vx, v.vz);
        if (sp > 2) {
          const along = Math.atan2(v.vx, v.vz);
          const back = Math.abs(((along - v.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > Math.PI / 2;
          if (!back) v.yaw = lerpAngle(v.yaw, along, Math.min(C.deflect, impact * 0.03));
        }
      }
    }
  }
  return maxImpact;
}

export function impactDamage(impact) {
  const C = CFG.collision;
  return Math.max(0, impact - C.damageThreshold) * C.damageFactor;
}
