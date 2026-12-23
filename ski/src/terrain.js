// Gelände der gewählten Karte. Alle anderen Module holen Höhen, Strecken und Rails nur von hier.
import { SAHARA } from './map.js';
import * as A from './terrain-alpen.js';
import * as S from './terrain-sahara.js';
const M = SAHARA ? S : A;
export const END = M.END, PATHS = M.PATHS;
export const { baseH, center, pathById, pathX, pisteInfo, groundH, heightAt, slopeH, rails } = M;
/** Startpiste (oben) und letzte Piste (unten, für Neustart ohne Piste in der Nähe) */
export const START_ID = SAHARA ? 'duene' : 'gipfel', LAST_ID = SAHARA ? 'tal' : 'talabfahrt';
