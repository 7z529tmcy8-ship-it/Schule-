// Leben auf der Strecke: reine Logik ohne Grafik (testbar). Wo die Karawanen laufen, wann sie ruhen,
// wo das Zeltlager steht und wann dort gejubelt wird.
import { groundH, pathX, pathById } from './terrain-sahara.js';

/** Karawanen: Linie, Stelle s, Zeitversatz. Anführer läuft von u0 nach u1 quer zur Linie, ruht, läuft zurück. */
export const CARAVAN_SPEC = [{ p: 'oase', s: 2680, ph: 0 }, { p: 'tal', s: 3330, ph: 40 }];
export const CW = { u0: -40, u1: 40 + 4 * 3.6, v: 1.45, rest: 14, gap: 3.6, lead: 2.2 };
const WALK = (CW.u1 - CW.u0) / CW.v, CYCLE = WALK * 2 + CW.rest * 2;
/** Stand zur Zeit t: Versatz des Anführers u, Richtung (+1/-1), läuft sie gerade? */
export function caravanAt(C, t) {
  const q = ((t + C.ph) % CYCLE + CYCLE) % CYCLE;
  if (q < WALK) return { u: CW.u0 + q * CW.v, dir: 1, moving: true };
  if (q < WALK + CW.rest) return { u: CW.u1, dir: 1, moving: false };
  if (q < WALK * 2 + CW.rest) return { u: CW.u1 - (q - WALK - CW.rest) * CW.v, dir: -1, moving: true };
  return { u: CW.u0, dir: -1, moving: false };
}
/** Position von Tier i (0 = Treiber, 1..4 = Kamele) zum Stand S */
export function caravanMember(C, S, i) {
  const u = S.u - S.dir * (i ? CW.lead + (i - 1) * CW.gap : 0), z = -C.s + Math.sin(u * 0.07 + C.ph) * 1.2, x = pathX(pathById(C.p), C.s) + u;
  return { u, x, z, y: groundH(x, z), top: groundH(x, z) + (i ? 2.6 : 1.7), r: i ? 1.15 : 0.5 };
}

/** Zeltlager an der Oase (rechts der Linie) */
const op = pathById('oase');
export const CAMP = { s: 2726, x: pathX(op, 2726) + 22, z: -2726 };
export const campX = (s, u) => pathX(op, s) + u;
/** jubeln die Leute? Nur bei sauberer oder perfekter Landung in der Nähe des Lagers */
export function cheers(P, grade, camp = CAMP) { return grade !== 'unsicher' && Math.hypot(P.x - camp.x, P.z - camp.z) <= 75; }
