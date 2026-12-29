// Red Dunes: Verfolgerkamera, die der Strecke folgt (nicht dem Board). Sie sitzt hinter dem Fahrer auf der Mittellinie,
// bleibt in der Bahn (also nie hinter Felswänden oder unter Brücken) und schaut ein Stück die Strecke voraus.
// Spins und Saltos drehen sie nicht, weil Lage und Blick nur aus Streckenweg t, Seitenlage v und Höhe kommen.
// Reine Rechnung ohne three.js, damit sie getestet werden kann.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const damp = (k, dt) => 1 - Math.exp(-k * dt);

/**
 * @param {object} K     Park aus makePark (project, at, limit, islandW)
 * @param {(x:number,z:number)=>number} gh  Fahrboden-Höhe (mit Brückendeck)
 */
export function createParkCam(K, gh0) {
  // über der Lücke zählt für die Kamera die gedachte Bahn, sonst fällt sie hinein und springt an der Kante wieder hoch
  const Ho = K.hole;
  const gh = (x, z) => { const h = gh0(x, z); if (!Ho) return h; const p = K.project(x, -z); return p.t > Ho.t0 - 3 && p.t < Ho.t1 + 3 ? Math.max(h, K.hBase(p.t) - 0.5) : h; };
  const C = { init: false, t: 0, v: 0, air: 0, pos: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 0 }, fov: 62, px: 0, pz: 0 };
  let rt = 0, rv = 0;
  /** Bodenhöhe plus Abstand an der Kamerastelle und auf der Sichtlinie zum Fahrer */
  function clearY(x, z, y, P) {
    let need = gh(x, z) + 1.5;
    for (let i = 1; i < 8; i++) {
      const f = i / 8, sx = x + (P.x - x) * f, sz = z + (P.z - z) * f, line = y + (P.y + 1 - y) * f;
      const g = gh(sx, sz) + 0.5; if (g > line) need = Math.max(need, y + (g - line) / (1 - f));
    }
    return need;
  }
  function update(dt, P) {
    const p = K.project(P.x, -P.z);
    // Neustart oder großer Sprung: sofort neu ansetzen statt durch die Landschaft zu fliegen
    if (!C.init || Math.hypot(P.x - C.px, P.z - C.pz) > 15) { C.init = false; rt = p.t; rv = p.v; }
    C.px = P.x; C.pz = P.z;
    rt += (p.t - rt) * (C.init ? damp(12, dt) : 1); rv += (p.v - rv) * (C.init ? damp(5, dt) : 1);
    const airT = !P.ground && !P.rail && P.air > 0.2 && P.crash <= 0 ? 1 : 0;
    C.air += (airT - C.air) * damp(airT ? 2.4 : 1.6, dt);
    const a = C.air, sp = Math.hypot(P.vx, P.vz);
    const dist = 5 + Math.min(1.6, sp * 0.06) + a * 2 + (P.crash > 0 ? 1.5 : 0);
    const ct = Math.max(0, rt - dist), L = K.limit(ct), gi = K.islandW(ct);
    // seitlich: etwa in der Spur des Fahrers, aber innerhalb der Bahn; an der Felsinsel in seiner Spur
    let cv = clamp(rv * 0.8, -(L - 1.2), L - 1.2);
    if (gi > 0) { const s = Math.sign(rv) || 1; cv = s * clamp(Math.abs(cv), gi + 1.2, L - 1.2); }
    const q = K.at(ct, cv);
    const baseY = Math.max(P.y + 2.1 + a * 1.4, gh(q.x, q.z) + 1.6);
    const want = { x: q.x, z: q.z, y: clearY(q.x, q.z, baseY, P) };
    // Blick: Mischung aus Fahrer und einem Punkt voraus auf der Strecke
    const lt = rt + 8 + sp * 0.3, lq = K.at(lt, rv * 0.5), lg = gh(lq.x, lq.z) + 0.8, wr = 0.55 + a * 0.25;
    const lx = P.x * wr + lq.x * (1 - wr), lz = P.z * wr + lq.z * (1 - wr), ly = (P.y + 0.8) * wr + Math.min(lg, P.y + 0.8) * (1 - wr);
    if (!C.init) { C.pos.x = want.x; C.pos.y = want.y; C.pos.z = want.z; C.look.x = lx; C.look.y = ly; C.look.z = lz; C.init = true; }
    const kx = damp(6 - a * 2, dt), ky = damp(4.5 - a * 1.5, dt), kl = damp(7, dt);
    C.pos.x += (want.x - C.pos.x) * kx; C.pos.z += (want.z - C.pos.z) * kx; C.pos.y += (want.y - C.pos.y) * ky;
    const floor = gh(C.pos.x, C.pos.z) + 1.2; if (C.pos.y < floor) C.pos.y = floor;
    C.look.x += (lx - C.look.x) * kl; C.look.y += (ly - C.look.y) * damp(5, dt); C.look.z += (lz - C.look.z) * kl;
    C.t = ct; C.v = cv;
    C.fov += (60 + Math.min(12, sp * 0.3) + a * 5 - C.fov) * damp(2.5, dt);
    return C;
  }
  return { update, reset() { C.init = false; }, state: C };
}
