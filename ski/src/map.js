// Welche Karte läuft: 'alpen' (Skigebiet) oder 'sahara' (Sahara Surf). Gewählt im Menü, gemerkt im Browser,
// per Adresse (?map=sahara) oder für Tests per Umgebungsvariable WHITEOUT_MAP.
let id = 'alpen';
try {
  const q = globalThis.location ? new URLSearchParams(globalThis.location.search).get('map') : null;
  id = q || globalThis.process?.env?.WHITEOUT_MAP || (globalThis.document ? globalThis.localStorage?.getItem('whiteout-map') : null) || 'alpen';
} catch { /* egal */ }
export const MAP = id === 'sahara' ? 'sahara' : 'alpen';
export const SAHARA = MAP === 'sahara';
