// Welche Karte läuft: 'welt' (Open World Beyond the Peaks), 'alpen' (Skigebiet Klassik) oder 'sahara' (Sahara Surf).
// Gewählt im Menü, gemerkt im Browser, per Adresse (?map=…) oder für Tests per Umgebungsvariable WHITEOUT_MAP.
let id = 'alpen';
try {
  const q = globalThis.location ? new URLSearchParams(globalThis.location.search).get('map') : null;
  id = q || globalThis.process?.env?.WHITEOUT_MAP || (globalThis.document ? globalThis.localStorage?.getItem('whiteout-map') || 'welt' : null) || 'alpen';
} catch { /* egal */ }
export const MAP = ['sahara', 'welt'].includes(id) ? id : 'alpen';
export const SAHARA = MAP === 'sahara';
export const WELT = MAP === 'welt';
