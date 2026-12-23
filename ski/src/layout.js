// Lage der festen Bauten im Skigebiet: Bergstation, Hütte, Talstation, Gondel- und Sessellift, Ziel.
import { center, groundH, END } from './terrain.js';

export const GONDOLA = { u: -122, s0: -28, s1: END + 70, gap: 150, height: 16 };   // Bergstation → Talstation
export const CHAIR = { u: 104, s0: 1365, s1: 2335, gap: 80, height: 10 };             // Sessellift am Snowpark
const at = (s, u) => { const x = center(s) + u, z = -s; return { s, u, x, z, y: groundH(x, z) }; };
let L = null;
export function layout() {
  if (L) return L;
  L = {
    summit: at(-30, GONDOLA.u + 18),
    hut: at(1300, 82),
    valley: at(END + 70, GONDOLA.u + 14),
    finish: at(END - 40, 0),
    start: at(3, 0),
  };
  L.clear = [{ ...L.summit, r: 30 }, { ...L.hut, r: 26 }, { ...L.valley, r: 34 }];
  return L;
}
export function liftPylons(Lf) {
  const out = [];
  for (let s = Lf.s0 + Lf.gap * 0.5; s < Lf.s1 - Lf.gap * 0.3; s += Lf.gap) { const p = at(s, Lf.u); out.push(p); }
  return out;
}
