// Knochen sammeln (nur Board, nur normale Abfahrt): 30 Knochen und 5 goldene Schädel, je Abschnitt 6 + 1.
// Leichte liegen am Rand der blauen Linien, mittlere auf roten und schwarzen Linien, schwere in der Luft über Sprüngen
// (Höhe aus Testfahrten am Scheitel gemessen), die Schädel an der schwierigsten Stelle jedes Abschnitts.
// Gesammelte Knochen bleiben für immer gesammelt (localStorage).
import { center, pathX, pathById, groundH, ZONES } from './terrain-sahara.js';

/** Fangbereich: waagerecht und senkrecht (Fahrermitte = Füße + 0,9 m) */
export const CATCH = { r: 2.7, h: 2.1, mid: 0.9 };
/** Belohnungen ab so vielen Knochen (Schädel zählen extra; „alles“ = alle Knochen und alle Schädel) */
export const REWARDS = [
  { n: 10, id: 'muster', title: 'Knochen-Muster', detail: 'Neues Board-Muster in der Werkstatt' },
  { n: 20, id: 'spur', title: 'Geister-Spur', detail: 'Blaue Spur hinter dem Board' },
  { n: 'alle', id: 'silbon', title: 'Silbón-Board', detail: 'Neues Board in der Werkstatt und ein Pfiff bei großen Sprüngen' },
];

// Einträge: [Abschnitt, Art, Linie oder null, s, Versatz, Höhe über dem Boden]
// Mit Linie ist der Versatz quer zur Linie (Rand = halbe Breite), ohne Linie ist er quer zur Talmitte (u aus den Testfahrten).
const SPEC = [
  // Dünengebirge
  ['duenen', 'bone', 'duene', 60, -16, 1.0],
  ['duenen', 'bone', 'welle', 420, 9, 1.0],
  ['duenen', 'bone', null, 311.6, -60.4, 5.0],        // Sprung auf dem Dünenkamm
  ['duenen', 'bone', null, 845.1, -77.5, 4.2],        // Sprung im Flankenschwung
  ['duenen', 'bone', null, 636.1, -162.9, 2.0],       // Windlippe auf dem Sichelkamm
  ['duenen', 'bone', null, 1031.7, -62.4, 3.9],       // vorletzter Sprung auf dem Dünenkamm
  ['duenen', 'skull', null, 902.9, -132.5, 7.0],      // über dem großen Drop vom Sichelkamm
  // Roter Canyon
  ['canyon', 'bone', 'tor', 1150, 11, 1.0],
  ['canyon', 'bone', 'schlucht', 1400, 0, 1.0],
  ['canyon', 'bone', 'schlucht', 1780, 0, 1.0],
  ['canyon', 'bone', null, 1349.1, 29, 2.6],          // erster Drop der Plateaus
  ['canyon', 'bone', null, 1659.2, 29.1, 2.3],
  ['canyon', 'bone', null, 1909.3, 22.2, 2.8],
  ['canyon', 'skull', null, 1569.3, 29, 3.4],         // höchster Drop der Plateaus
  // Verlassenes Dorf
  ['dorf', 'bone', 'dorfein', 1990, -12, 1.0],
  ['dorf', 'bone', 'gasse', 2180, 3, 1.0],
  ['dorf', 'bone', 'gasse', 2500, -3, 1.0],
  ['dorf', 'bone', 'seitengasse', 2320, 0, 1.0],
  ['dorf', 'bone', 'seitengasse', 2580, 0, 1.0],
  ['dorf', 'bone', null, 2236.7, 33, 1.3],            // erster Dachsprung
  ['dorf', 'skull', 'daecher', 2386, 0, 2.0],         // über dem höchsten Dach
  // Oase
  ['oase', 'bone', 'oase', 2700, 8, 1.0],
  ['oase', 'bone', 'oase', 2760, 0, 1.4],             // auf der ersten Brücke
  ['oase', 'bone', 'oase', 2850, -8, 1.0],
  ['oase', 'bone', 'oase', 3000, 8, 1.0],
  ['oase', 'bone', 'oase', 3140, 0, 1.4],             // auf der letzten Brücke
  ['oase', 'bone', 'oase', 3220, -8, 1.0],
  ['oase', 'skull', null, 2930, -47, 1.0],            // abseits am Seeufer
  // Wüstental
  ['tal', 'bone', 'tal', 3300, 10, 1.0],
  ['tal', 'bone', null, 3614.9, 0, 1.5],              // Kicker im Wüstental
  ['tal', 'bone', null, 3773.3, 0, 1.1],
  ['tal', 'bone', 'freestyle', 3403, 0, 1.2],        // auf dem ersten Kicker der Freestyle-Line
  ['tal', 'bone', 'roller', 3590, 0, 1.3],            // Kuppe im Dünenroller
  ['tal', 'bone', 'roller', 3800, 0, 1.3],
  ['tal', 'skull', null, 3849.5, -20.3, 2.2],         // letzter Kicker der Freestyle-Line
];

/** alle Knochen mit Weltposition (x, y, z), id ist fest (Abschnitt + Nummer), damit der Speicher gültig bleibt */
export const BONES = (() => {
  const cnt = {};
  return SPEC.map(([zone, kind, pid, s, off, h]) => {
    const n = (cnt[zone + kind] = (cnt[zone + kind] ?? 0) + 1);
    const x = pid ? pathX(pathById(pid), s) + off : center(s) + off, z = -s, y = groundH(x, z) + h;
    return { id: `${zone}-${kind === 'skull' ? 'S' : n}`, zone, kind, x, y, z, s };
  });
})();
export const TOTAL = { bone: BONES.filter((b) => b.kind === 'bone').length, skull: BONES.filter((b) => b.kind === 'skull').length };

// ---------- Speicher
export const BONES_KEY = 'silbon-bones';
export function loadBones(storage = globalThis.localStorage) {
  try { const v = JSON.parse(storage?.getItem(BONES_KEY) ?? 'null'); if (v?.v === 1 && Array.isArray(v.got)) return { v: 1, got: v.got.filter((id) => BONES.some((b) => b.id === id)), spur: v.spur !== false }; } catch { /* kaputt: neu anfangen */ }
  return { v: 1, got: [], spur: true };
}
export function saveBones(st, storage = globalThis.localStorage) { try { storage?.setItem(BONES_KEY, JSON.stringify(st)); return true; } catch { return false; } }

/** Zählstand: Knochen, Schädel, je Abschnitt */
export function counts(st) {
  const has = new Set(st.got), c = { bone: 0, skull: 0, zones: {} };
  for (const Z of ZONES) c.zones[Z.id] = { name: Z.name, bone: 0, boneN: 0, skull: false };
  for (const b of BONES) {
    const z = c.zones[b.zone];
    if (b.kind === 'skull') { if (has.has(b.id)) { c.skull++; z.skull = true; } }
    else { z.boneN++; if (has.has(b.id)) { c.bone++; z.bone++; } }
  }
  return c;
}
/** freigeschaltete Belohnungen */
export function rewards(st) {
  const c = counts(st), all = c.bone >= TOTAL.bone && c.skull >= TOTAL.skull;
  return { muster: c.bone >= 10, spur: c.bone >= 20, silbon: all };
}
/** Neue Belohnungen zwischen zwei Ständen (für die Meldung beim Einsammeln) */
export function newRewards(before, after) { return REWARDS.filter((R) => !before[R.id] && after[R.id]); }

/** Prüft, ob der Fahrer einen noch nicht gesammelten Knochen berührt. Gibt den Knochen zurück oder null. */
export function touch(st, x, y, z, list = BONES) {
  for (const b of list) {
    if (Math.abs(b.z - z) > CATCH.r || Math.abs(b.x - x) > CATCH.r) continue;
    if (Math.hypot(b.x - x, b.z - z) < CATCH.r && Math.abs(b.y - (y + CATCH.mid)) < CATCH.h && !st.got.includes(b.id)) return b;
  }
  return null;
}
/** Knochen einsammeln: Stand ändern, gibt neue Belohnungen zurück */
export function collect(st, b) {
  if (st.got.includes(b.id)) return [];
  const before = rewards(st); st.got.push(b.id); return newRewards(before, rewards(st));
}
