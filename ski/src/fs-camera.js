// Red Dunes: hybride Verfolgerkamera.
// Richtung: aus der Strecke voraus (vorausschauend in Kurven) und etwas aus der Fahrtrichtung am Boden.
// Lage: immer im festen Abstand hinter dem echten Fahrer, damit Fahrer und Board nie aus dem Bild rutschen.
// Danach Grenzen: bleibt in der Bahn (nie hinter Felswänden oder unter Brücken), über dem Boden und mit freier Sicht
// zum Fahrer; wird es eng, rückt sie näher heran und geht etwas höher. Spins und Saltos drehen sie nicht
// (Board-Drehung P.yaw wird nicht benutzt). Hochformat: etwas weiter weg, höher und mit größerem Blickwinkel.
// Reine Rechnung ohne three.js, damit sie getestet werden kann.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * @param {object} K     Park aus makePark (project, at, limit, islandW, hole, hBase)
 * @param {(x:number,z:number)=>number} gh0  Fahrboden-Höhe (mit Brückendeck)
 */
export function createParkCam(K, gh0) {
  // über der Lücke zählt für die Kamera die gedachte Bahn, sonst fällt sie hinein und springt an der Kante wieder hoch
  const Ho = K.hole;
  const gh = (x, z) => { const h = gh0(x, z); if (!Ho) return h; const p = K.project(x, -z); return p.t > Ho.t0 - 3 && p.t < Ho.t1 + 3 ? Math.max(h, K.hBase(p.t) - 0.5) : h; };
  const C = { init: false, t: 0, v: 0, air: 0, yaw: 0, pos: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 0 }, fov: 62, px: 0, pz: 0, reversed: false, rel: 0, portrait: 0 };
  let rt = 0, rv = 0, ox = 0, oy = 0, oz = 0, raise = 0, lkx = 0, lkz = 0, ax = 0, az = 0;
  /** Richtung als Winkel (wie P.yaw: 0 = nach −z) von Punkt a nach b */
  const yawOf = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
  /** nötige Höhe, damit die Sichtlinie zum Fahrer frei bleibt */
  function clearY(x, z, y, P) {
    let need = gh(x, z) + 1.3;
    for (let i = 1; i < 8; i++) {
      const f = i / 8, sx = x + (P.x - x) * f, sz = z + (P.z - z) * f, line = y + (P.y + 1 - y) * f;
      const g = gh(sx, sz) + 0.5; if (g > line) need = Math.max(need, y + (g - line) / (1 - f));
    }
    return need;
  }
  /**
   * @param {number} dt
   * @param {object} P  Fahrer (x, y, z, vx, vz, ground, rail, air, crash)
   * @param {number} aspect  Breite / Höhe des Bildes (unter 1 = Hochformat)
   */
  function update(dt, P, aspect = 1.6) {
    const p = K.project(P.x, -P.z);
    // Neustart oder großer Sprung: sofort neu ansetzen statt durch die Landschaft zu fliegen
    if (!C.init || Math.hypot(P.x - C.px, P.z - C.pz) > 15) { C.init = false; rt = p.t; rv = p.v; }
    C.px = P.x; C.pz = P.z;
    const on = C.init, kk = (k) => (on ? damp(k, dt) : 1);
    rt += (p.t - rt) * kk(12); rv += (p.v - rv) * kk(4);
    const airT = !P.ground && !P.rail && P.air > 0.2 && P.crash <= 0 ? 1 : 0;
    C.air += (airT - C.air) * kk(airT ? 2.4 : 1.6);
    const a = C.air, sp = Math.hypot(P.vx, P.vz);
    C.portrait += ((aspect < 1 ? 1 : 0) - C.portrait) * kk(3);
    const pr = C.portrait;
    // Richtung: Sehne der Strecke vom Fahrer bis ein Stück voraus (dreht schon vor der Kurve ein) …
    const ahead = 7 + Math.min(9, sp * 0.4), lane = rv * 0.6;
    let want = yawOf(K.at(rt - 1.5, lane), K.at(rt + ahead, lane));
    // … und am Boden etwas Fahrtrichtung (höchstens 0,45 rad Abweichung zählen, in der Luft gar nicht)
    if (sp > 4 && !airT && P.crash <= 0) { const vy = Math.atan2(-P.vx, -P.vz); want += clamp(wrap(vy - want), -0.45, 0.45) * 0.3; }
    if (!on) C.yaw = want;
    const dy = wrap(want - C.yaw), maxRate = 1.9 * dt;
    C.yaw = wrap(C.yaw + clamp(dy * damp(3.4 - a * 1.2, dt), -maxRate, maxRate));
    const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw);
    // fährt der Fahrer auf die Kamera zu, wird die Lenkung umgedreht (mit Abstand zwischen An und Aus, damit nichts flattert)
    if (sp > 2 && P.crash <= 0) {
      C.rel = wrap(Math.atan2(-P.vx, -P.vz) - C.yaw);
      if (!C.reversed && Math.abs(C.rel) > 1.95) C.reversed = true; else if (C.reversed && Math.abs(C.rel) < 1.2) C.reversed = false;
    }
    // Abstand und Höhe hinter dem echten Fahrer (gedämpft wird nur der Versatz, der Fahrer bleibt im Bild)
    const dist = 5.3 + pr * 1.3 + Math.min(1.6, sp * 0.06) + a * 1.6 + (P.crash > 0 ? 1.5 : 0);
    const hgt = 2.0 + pr * 0.7 + a * 1.0;
    const tx = -fx * dist, tz = -fz * dist;
    if (!on) { ox = tx; oz = tz; oy = hgt; raise = 0; }
    const ko = kk(9); ox += (tx - ox) * ko; oz += (tz - oz) * ko; oy += (hgt - oy) * kk(3);
    // Ankerpunkt folgt dem Fahrer ohne Nachhinken (mit seiner Geschwindigkeit vorausgerechnet), glättet aber Sprünge
    // der Lage, etwa wenn das Board auf ein Rail einrastet
    if (!on) { ax = P.x; az = P.z; } else { ax += P.vx * dt; az += P.vz * dt; const ka = damp(10, dt); ax += (P.x - ax) * ka; az += (P.z - az) * ka; }
    let x = ax + ox, z = az + oz;
    // in der Bahn bleiben: seitlich an der Begrenzung abfangen (bei der Felsinsel auf der Seite des Fahrers)
    const q = K.project(x, -z), L = K.limit(q.t), gi = K.islandW(q.t);
    let v = clamp(q.v, -(L - 0.8), L - 0.8);
    if (gi > 0) { const s = Math.sign(rv) || 1; v = s * clamp(s * v, gi + 1, L - 0.8); }
    if (v !== q.v) { const r = K.at(q.t, v); x = r.x; z = r.z; }
    // wird es eng, kommt sie näher und etwas höher
    const dh = Math.hypot(x - P.x, z - P.z), close = clamp((dist - dh) / dist, 0, 1);
    const baseY = Math.max(P.y + oy + close * 1.8, gh(x, z) + 1.3);
    const need = clearY(x, z, baseY, P) - baseY;
    raise += (need - raise) * (on ? damp(need > raise ? 10 : 2, dt) : 1);
    const y = baseY + Math.max(0, raise);
    // waagerecht kein zweites Nachziehen (der Versatz ist schon gedämpft), senkrecht weich, damit Sprünge nicht rucken
    C.pos.x = x; C.pos.z = z; C.pos.y = on ? C.pos.y + (y - C.pos.y) * damp(5 - a * 2, dt) : y;
    const floor = gh(C.pos.x, C.pos.z) + 1.1; if (C.pos.y < floor) C.pos.y = floor;
    // Blick: knapp vor den Fahrer; so ist er ganz zu sehen und dahinter die nächsten Hindernisse
    const lead = 2.6 + Math.min(3, sp * 0.16) + pr * 0.8;
    if (!on) { lkx = fx * lead; lkz = fz * lead; }
    const kl = kk(8); lkx += (fx * lead - lkx) * kl; lkz += (fz * lead - lkz) * kl;
    const ly = P.y + 0.75 - a * 0.25 - pr * 0.15;
    C.look.x = ax + lkx; C.look.z = az + lkz; C.look.y = on ? C.look.y + (ly - C.look.y) * damp(9, dt) : ly;
    C.t = q.t; C.v = v;
    const fov = 58 + pr * 12 + Math.min(10, sp * 0.28) + a * 4;
    C.fov = on ? C.fov + (fov - C.fov) * damp(2.5, dt) : fov;
    C.init = true;
    return C;
  }
  return { update, reset() { C.init = false; C.reversed = false; }, state: C };
}
