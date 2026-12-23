// Gelände der gewählten Karte. Alle anderen Module holen Höhen, Strecken und Rails nur von hier.
import { SAHARA, WELT } from './map.js';
import * as A from './terrain-alpen.js';
import * as S from './terrain-sahara.js';
import * as W from './terrain-world.js';
const M = WELT ? W : SAHARA ? S : A;
export const END = M.END, PATHS = M.PATHS;
export const { baseH, center, pathById, pathX, pisteInfo, groundH, heightAt, slopeH, rails } = M;
/** Startpiste (oben) und letzte Piste (unten, für Neustart ohne Piste in der Nähe) */
export const START_ID = WELT ? 'gipfel' : SAHARA ? 'duene' : 'gipfel', LAST_ID = WELT ? 'tal' : SAHARA ? 'tal' : 'talabfahrt';
/** Pose auf einer Strecke: in den linearen Karten ist die Länge gleich s, in der offenen Welt die Routenlänge t */
export function pose(p, t, out = {}) {
  if (WELT) return W.pose(p, t, out);
  out.x = pathX(p, t); out.z = -t; const dx = pathX(p, t + 8) - out.x; out.yaw = Math.atan2(-dx, 8); out.t = t; return out;
}
/** Startpunkt nach Gipfel-Reset (offene Welt: Startpunkt-ID) */
export function startPose(id) { return WELT ? W.startPose(id) : pose(pathById(START_ID), 6); }
/** Neustart nach Sturz: nächste Strecke, ein Stück weiter */
export function respawnPose(x, z) {
  if (WELT) return W.respawnPose(x, z);
  const s = -z + 4, I = pisteInfo(x, s, {}); return pose(I.p ?? pathById(LAST_ID), s);
}
/** Mitte einer Strecke am aktuellen Punkt (Halfpipe-Kamera) */
export function axisX(I, z) { return WELT ? W.pose(I.p, I.t).x : pathX(I.p, -z); }
export const regionAt = WELT ? W.regionAt : () => null;
export const iceAt = WELT ? W.iceAt : () => 0;
export const isGallery = WELT ? W.isGallery : () => false;
