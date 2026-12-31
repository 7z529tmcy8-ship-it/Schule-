// Board-Werkstatt: Datenmodell, Auswahllisten und Speicher für eigene Board-Designs (ohne Grafik, in Node testbar).
// Alles hier ist rein optisch: Form und Maße ändern weder Fahrphysik noch Kollision.

export const STORE_KEY = 'whiteout-boards';
export const MAX_DESIGNS = 12;
export const LEN = { min: 1.4, max: 1.7, step: 0.01 };
export const WID = { min: 0.27, max: 0.36, step: 0.005 };

/** Auswahllisten (Schlüssel -> deutscher Name) */
export const SHAPES = { klassik: 'Klassik', twin: 'Twin', pfeil: 'Pfeil', retro: 'Retro', fisch: 'Fischschwanz' };
export const TOP_PATTERNS = { streifen: 'Streifen', uni: 'Einfarbig', verlauf: 'Verlauf', wellen: 'Dünenwellen', zickzack: 'Zickzack', punkte: 'Punkte', blitz: 'Blitz',
  // Desert Freestyle: ab Silber, Gold, Platin, Diamant, Meister, Legende freigeschaltet (siehe freestyle.js UNLOCKS)
  raute: 'Rauten', strahlen: 'Sonnenstrahlen', kristall: 'Kristall', facetten: 'Facetten', flammen: 'Flammen', legende: 'Legende',
  // Knochen sammeln: ab 10 Knochen und mit allen Knochen und Schädeln (siehe bones.js)
  knochen: 'Knochen', silbon: 'Silbón' };
export const BASE_PATTERNS = { pfeile: 'Pfeile', uni: 'Einfarbig', streifen: 'Längsstreifen', verlauf: 'Verlauf', raster: 'Raster' };
export const WORDS = { WHITEOUT: 'WHITEOUT', 'UP!STUDIOS': 'UP!STUDIOS', 'SAHARA SURF': 'SAHARA SURF', 'DUNE LINE': 'DUNE LINE', keins: 'Keiner' };
export const FONTS = { kraeftig: 'Kräftig', klar: 'Klar', klassisch: 'Klassisch', technik: 'Technik' };
export const LOGOS = { keins: 'Keins', stempel: 'Up!Studios-Stempel', sonne: 'Up!Studios-Sonne', band: 'Up!Studios-Band', monogramm: 'Monogramm U!' };

/** Farbauswahl in der Werkstatt (eigene Farbe zusätzlich frei wählbar) */
export const PALETTE = ['#f2f4f6', '#e6dfd1', '#c9b48a', '#c8923e', '#f2c230', '#ff7a1a', '#e2482c', '#b85a32', '#8a2a3c', '#d64f8c',
  '#7a4cc9', '#1d3f8f', '#2f6fd6', '#2fb3a8', '#1f8a52', '#4b5b64', '#22252b', '#15161a'];

/** Standard = genau das bisherige Board und Outfit */
export const DEFAULT = Object.freeze({
  name: 'Standard', shape: 'klassik', len: 1.56, wid: 0.31,
  top: { pattern: 'streifen', c1: '#1d3f8f', c2: '#2f6fd6', nose: '#ff7a1a', tail: '#f2f4f6' },
  base: { pattern: 'pfeile', c1: '#15161a', c2: '#ff7a1a', tip: '#f2c230', word: 'keins' },
  text: { word: 'WHITEOUT', font: 'kraeftig', color: '#ffffff', logo: 'keins', logoColor: '#ff7a1a' },
  bind: { plate: '#22252b', strap: '#ff7a1a' },
  rider: { main: '#e6dfd1', accent: '#b85a32', helmet: '#e6dfd1', goggle: '#c8923e' },
});

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v, r) => Math.min(r.max, Math.max(r.min, Number.isFinite(+v) ? +v : r.min));
const pick = (v, list, d) => (Object.hasOwn(list, v) ? v : d);
const col = (v, d) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);

/** Unvollständige oder alte Daten zu einem gültigen Design ergänzen (unbekannte Werte -> Standard) */
export function sanitize(d = {}) {
  const D = DEFAULT, t = d.top ?? {}, b = d.base ?? {}, x = d.text ?? {}, n = d.bind ?? {}, r = d.rider ?? {};
  return {
    id: typeof d.id === 'string' && d.id ? d.id.slice(0, 24) : newId(),
    name: (typeof d.name === 'string' && d.name.trim() ? d.name.trim() : D.name).slice(0, 18),
    shape: pick(d.shape, SHAPES, D.shape),
    len: Math.round(clamp(d.len ?? D.len, LEN) * 100) / 100,
    wid: Math.round(clamp(d.wid ?? D.wid, WID) * 1000) / 1000,
    top: { pattern: pick(t.pattern, TOP_PATTERNS, D.top.pattern), c1: col(t.c1, D.top.c1), c2: col(t.c2, D.top.c2), nose: col(t.nose, D.top.nose), tail: col(t.tail, D.top.tail) },
    base: { pattern: pick(b.pattern, BASE_PATTERNS, D.base.pattern), c1: col(b.c1, D.base.c1), c2: col(b.c2, D.base.c2), tip: col(b.tip, D.base.tip), word: pick(b.word, WORDS, D.base.word) },
    text: { word: pick(x.word, WORDS, D.text.word), font: pick(x.font, FONTS, D.text.font), color: col(x.color, D.text.color), logo: pick(x.logo, LOGOS, D.text.logo), logoColor: col(x.logoColor, D.text.logoColor) },
    bind: { plate: col(n.plate, D.bind.plate), strap: col(n.strap, D.bind.strap) },
    rider: { main: col(r.main, D.rider.main), accent: col(r.accent, D.rider.accent), helmet: col(r.helmet, D.rider.helmet), goggle: col(r.goggle, D.rider.goggle) },
  };
}
let idN = 0;
function newId() { idN++; return `b${Date.now().toString(36)}${idN.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`; }

/** Wert über einen Pfad wie 'top.c1' setzen und das Ergebnis gleich prüfen */
export function setValue(d, path, v) {
  const o = structuredClone(d), k = path.split('.');
  if (k.length === 1) o[k[0]] = v; else o[k[0]] = { ...o[k[0]], [k[1]]: v };
  return sanitize(o);
}
export function getValue(d, path) { return path.split('.').reduce((o, k) => o?.[k], d); }

// ---------- Speicher: { v: 1, sel: id, list: [Design, …] } im localStorage
function blank() { const d = sanitize({ ...structuredClone(DEFAULT), id: 'std' }); return { v: 1, sel: d.id, list: [d] }; }
export function loadStore(storage = globalThis.localStorage) {
  let raw = null; try { raw = JSON.parse(storage?.getItem(STORE_KEY) ?? 'null'); } catch { raw = null; }
  if (!raw || !Array.isArray(raw.list) || !raw.list.length) return blank();
  const seen = new Set(), list = [];
  for (const d of raw.list.slice(0, MAX_DESIGNS)) { const s = sanitize(d); if (seen.has(s.id)) s.id = newId(); seen.add(s.id); list.push(s); }
  return { v: 1, sel: list.some((d) => d.id === raw.sel) ? raw.sel : list[0].id, list };
}
export function saveStore(st, storage = globalThis.localStorage) { try { storage?.setItem(STORE_KEY, JSON.stringify(st)); } catch { /* voll oder gesperrt: Designs gelten bis zum Neuladen */ } }
export const current = (st) => st.list.find((d) => d.id === st.sel) ?? st.list[0];

export function select(st, id) { return st.list.some((d) => d.id === id) ? { ...st, sel: id } : st; }
export function update(st, d) { const s = sanitize(d); return { ...st, list: st.list.map((x) => (x.id === s.id ? s : x)) }; }
/** Neues Design (Standard-Look) oder Kopie eines vorhandenen; wird gleich ausgewählt */
export function add(st, from = null) {
  if (st.list.length >= MAX_DESIGNS) return st;
  const base = from ? structuredClone(from) : structuredClone(DEFAULT);
  const names = new Set(st.list.map((d) => d.name));
  let name = from ? `${from.name} Kopie` : 'Mein Board', i = 2; const root = name.slice(0, 14);
  while (names.has(name.slice(0, 18))) name = `${root} ${i++}`;
  const d = sanitize({ ...base, id: newId(), name });
  return { ...st, list: [...st.list, d], sel: d.id };
}
/** Löschen; mindestens ein Design bleibt immer erhalten */
export function remove(st, id) {
  if (st.list.length <= 1) return st;
  const i = st.list.findIndex((d) => d.id === id); if (i < 0) return st;
  const list = st.list.filter((d) => d.id !== id);
  return { ...st, list, sel: st.sel === id ? list[Math.max(0, i - 1)].id : st.sel };
}
