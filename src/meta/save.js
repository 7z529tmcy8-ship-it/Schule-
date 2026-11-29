// Spielstand im Browser speichern (localStorage). Fehlende Felder werden mit Standardwerten aufgefüllt,
// damit alte Spielstände nach Updates weiter funktionieren. Fehler (z. B. privater Modus) werden abgefangen.
const KEY = 'blockjagd.v1';

const DEFAULTS = () => ({
  coins: 0,
  best: 0,
  bestTime: 0,
  bestLevel: 1,
  owned: ['knubbel'],
  selected: 'knubbel',
  boxesSincePity: 0,
  stats: { runs: 0, copsDestroyed: 0, timePlayed: 0, coinsCollected: 0 },
  settings: { sound: true, shake: true },
});

function merge(base, data) {
  for (const k of Object.keys(base)) {
    if (data == null || !(k in data)) continue;
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], data[k]);
    else if (typeof data[k] === typeof base[k]) base[k] = data[k];
  }
  return base;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    return merge(DEFAULTS(), raw ? JSON.parse(raw) : null);
  } catch {
    return DEFAULTS();
  }
}

export function writeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; }
}
