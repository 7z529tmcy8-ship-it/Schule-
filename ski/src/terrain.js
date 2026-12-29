// Gelände der Sahara. Alle anderen Module holen Höhen, Strecken und Rails nur von hier.
import * as S from './terrain-sahara.js';
export const END = S.END, PATHS = S.PATHS, PARK = S.PARK;
export const { baseH, center, pathById, pathX, pisteInfo, groundH, groundVis, heightAt, slopeH, rails } = S;
/** Startlinie (oben) und letzte Linie (unten, für Neustart ohne Linie in der Nähe) */
export const START_ID = 'duene', LAST_ID = 'tal';
/** Pose auf einer Strecke: Länge gleich s */
export function pose(p, t, out = {}) {
  out.x = pathX(p, t); out.z = -t; const dx = pathX(p, t + 8) - out.x; out.yaw = Math.atan2(-dx, 8); out.t = t; return out;
}
/** Startpunkt nach Reset */
export function startPose() { return pose(pathById(START_ID), 6); }
/** Neustart nach Sturz: nächste Strecke, ein Stück weiter */
export function respawnPose(x, z) {
  const s = -z + 4, I = pisteInfo(x, s, {}); if (I.p?.park) return S.PARK.pose(Math.min(S.PARK.T_END - 40, I.t + 4));
  return pose(I.p ?? pathById(LAST_ID), s);
}
/** Kein Eis in der Wüste (die Fahrphysik fragt es trotzdem ab) */
export const iceAt = () => 0;
