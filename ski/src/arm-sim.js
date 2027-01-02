// Arm-Physik für den Sandboard-Fahrer: jede Hand ist ein kleines Gewicht an einer gedämpften Feder.
// Gerechnet wird relativ zur Schulter: die Haltung gibt nur den Zielpunkt vor, die Beschleunigung des Körpers
// (Absprung, Landung, Bremsen, Kurven, Bodenwellen) wirkt als Trägheitskraft auf die Hand. Bei gleichmäßiger Fahrt
// hängt deshalb nichts hinterher, bei jedem Ruck schwingt die Hand nach. Die Hand bleibt immer in Armreichweite.
// Reine Rechnung ohne three.js (testbar).
export const ARM = { k: 85, zeta: 0.42, kCrash: 170, reach: 0.6, snap: 1.6, maxAcc: 70, maxDt: 1 / 90 };

export function createArmSim(o = {}) {
  const C = { ...ARM, ...o };
  const p = [0, 0, 0], r = [0, 0, 0], v = [0, 0, 0], ps = [0, 0, 0], vs = [0, 0, 0], acc = [0, 0, 0];
  let fresh = true, hasV = false;
  return {
    get pos() { return p; }, get vel() { return v; },
    reset() { fresh = true; },
    /** Stoß auf die Hand (relativ zum Körper), z. B. Landung: Hände sacken nach unten durch */
    kick(x, y, z) { v[0] += x; v[1] += y; v[2] += z; },
    /** sh: Schulter, tg: Zielpunkt der Hand (beides Welt). stiff: 0 = locker, 1 = fest (Sturz). Gibt die Handposition (Welt) zurück. */
    step(dt, sh, tg, stiff = 0) {
      const tx = tg[0] - sh[0], ty = tg[1] - sh[1], tz = tg[2] - sh[2];
      const jump = Math.hypot(sh[0] - ps[0], sh[1] - ps[1], sh[2] - ps[2]);
      if (fresh || jump > C.snap || !Number.isFinite(r[0] + r[1] + r[2] + v[0] + v[1] + v[2])) {
        r[0] = tx; r[1] = ty; r[2] = tz; v[0] = v[1] = v[2] = 0; ps[0] = sh[0]; ps[1] = sh[1]; ps[2] = sh[2];
        fresh = false; hasV = false;
      } else if (dt > 1e-6) {
        // Beschleunigung der Schulter aus den letzten zwei Bildern (gedeckelt, damit ein Ruckler keinen Peitschenschlag gibt)
        let ax = 0, ay = 0, az = 0;
        const nvx = (sh[0] - ps[0]) / dt, nvy = (sh[1] - ps[1]) / dt, nvz = (sh[2] - ps[2]) / dt;
        if (hasV) { ax = (nvx - vs[0]) / dt; ay = (nvy - vs[1]) / dt; az = (nvz - vs[2]) / dt; }
        const am = Math.hypot(ax, ay, az); if (am > C.maxAcc) { const f = C.maxAcc / am; ax *= f; ay *= f; az *= f; }
        acc[0] = ax; acc[1] = ay; acc[2] = az;
        vs[0] = nvx; vs[1] = nvy; vs[2] = nvz; hasV = true; ps[0] = sh[0]; ps[1] = sh[1]; ps[2] = sh[2];
        const k = C.k + (C.kCrash - C.k) * stiff, c = 2 * Math.sqrt(k) * C.zeta, T = [tx, ty, tz];
        const n = Math.max(1, Math.ceil(dt / C.maxDt)), h = dt / n;
        for (let s = 0; s < n; s++) {
          for (let i = 0; i < 3; i++) { v[i] += ((T[i] - r[i]) * k - v[i] * c - acc[i]) * h; r[i] += v[i] * h; }
          // Armlänge: die Hand kann sich nicht weiter als die Reichweite von der Schulter entfernen
          const d = Math.hypot(r[0], r[1], r[2]);
          if (d > C.reach) {
            const f = C.reach / d, nx = r[0] / d, ny = r[1] / d, nz = r[2] / d;
            r[0] *= f; r[1] *= f; r[2] *= f;
            const vr = v[0] * nx + v[1] * ny + v[2] * nz; if (vr > 0) { v[0] -= vr * nx; v[1] -= vr * ny; v[2] -= vr * nz; }
          }
        }
      }
      p[0] = sh[0] + r[0]; p[1] = sh[1] + r[1]; p[2] = sh[2] + r[2];
      return p;
    },
  };
}
