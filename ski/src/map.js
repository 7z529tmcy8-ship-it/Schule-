// Das Spiel läuft nur noch in der Sahara (Ski-Karten Alpen und Open World sind aus dem Spiel entfernt).
// Nur die Tests dürfen per Umgebungsvariable WHITEOUT_MAP noch die alten Karten laden (deren Code liegt noch im Ordner).
let id = 'sahara';
try { if (!globalThis.document) id = globalThis.process?.env?.WHITEOUT_MAP || 'alpen'; } catch { /* egal */ }   // alte Tests ohne Angabe = Alpen
export const MAP = ['alpen', 'welt'].includes(id) ? id : 'sahara';
export const SAHARA = MAP === 'sahara';
export const WELT = MAP === 'welt';
