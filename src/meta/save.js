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
  upgrades: {},          // { autoId: { engine, handling, armor } }
  boosters: {},          // { shield, magnet, double }: Anzahl gekaufter Booster
  paints: [0],           // gekaufte Lackfarben (0 = Original)
  carPaint: {},          // { autoId: Farbe oder 'scheme:<id>' }
  rushBuys: {},          // Münzrausch-Käufe heute { day, n }
  map: 'world',          // gewählte Karte
  giftLegend: false,     // (alt) erste Gratis-Kiste abgeholt
  gifts: [],             // abgeholte Geschenke (ids)
  dailyGift: -1,         // Tag (lokal), an dem das tägliche Geschenk zuletzt abgeholt wurde
  bundles: {},           // Wochen-Pakete { week, list, bought }
  mapBest: {},           // Bestwert je Karte
  mode: 'jagd',          // Spielmodus: jagd (Verfolgung) | kurier | team | standing
  botCount: 2,           // Anzahl KI-Bots in den Bot-Modi (1–3)
  botDiff: 1,            // Bot-Schwierigkeit (0 leicht, 1 mittel, 2 schwer)
  courierBest: 0,
  records: {},           // persönliche Rekorde je Modus (und Modus@Karte): { score, time, wins }
  activeTime: 0,         // kumulierte aktive Spielzeit in Sekunden (für CHRONOS-Freischaltung)
  chronos: false,        // CHRONOS freigeschaltet
  cyberGift: -1,         // Tag, an dem die Gratis-Goldkiste der Cyber Week zuletzt abgeholt wurde
  cyberBuys: {},         // Cyber-Week-Käufe heute { day, keys }        // meiste Lieferungen in einer Runde
  hourReward: false,     // Belohnung für 1 Stunde Spielzeit abgeholt
  advent: {},            // Adventskalender: { year, days: [geöffnete Tage] } (freie Tabelle)
  sandbox: {},           // Spielplatz-Layout: { pieces: [{type,cx,cz,rot}] } (freie Tabelle)
  devPrev: null,         // Entwickler-Account aktiv: eigene Autos vor dem Einloggen (zum Wiederherstellen beim Abmelden)
  stats: { runs: 0, copsDestroyed: 0, timePlayed: 0, coinsCollected: 0 },
  settings: { sound: true, shake: true, stick: true },
});

function merge(base, data) {
  for (const k of Object.keys(base)) {
    if (data == null || !(k in data)) continue;
    const plain = base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]);
    if (plain && Object.keys(base[k]).length === 0) { if (data[k] && typeof data[k] === 'object') base[k] = data[k]; }   // freie Tabelle
    else if (plain) merge(base[k], data[k]);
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
