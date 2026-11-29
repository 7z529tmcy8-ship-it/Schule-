import { VEHICLES } from '../entities/vehicleTypes.js';

// Reihenfolge in der Garage
export const GARAGE_ORDER = [
  'knubbel', 'buggy', 'pickup', 'taxi',
  'rallye', 'sportwagen', 'safari', 'rettungswagen', 'schulbus',
  'muscle', 'monstertruck', 'feuerwehr', 'schneepflug', 'polizeiklau',
  'minipanzer', 'ufo',
];

// Aus dem Spiel genommene Fahrzeuge: Wer sie besaß, bekommt den Kaufpreis zurück
const REMOVED = { lieferflitzer: 250, eiswagen: 250, traktor: 600 };

export const TIERS = {
  start: { name: 'Start', color: '#8a93a6', price: 0 },
  common: { name: 'Gewöhnlich', color: '#5aa04a', price: 250 },
  rare: { name: 'Selten', color: '#2f7bff', price: 600 },
  epic: { name: 'Episch', color: '#9b4dff', price: 1500 },
  legendary: { name: 'Legendär', color: '#ff9f1a', price: 4000 },
};

export const BOX_PRICE = 100;
export const BOX_REFUND = 50;          // für ein doppeltes Auto
export const BOX_ODDS = [['common', 0.60], ['rare', 0.28], ['epic', 0.10], ['legendary', 0.02]];
const PITY_AFTER = 9;                   // spätestens jede 10. Kiste mindestens episch

export const priceOf = id => TIERS[VEHICLES[id].tier].price;

export function ensureGarage(save) {
  const refund = save.owned.filter(id => !VEHICLES[id]).reduce((sum, id) => sum + (REMOVED[id] ?? 0), 0);
  save.owned = save.owned.filter(id => VEHICLES[id]);
  save.coins += refund;
  save.refunded = (save.refunded ?? 0) + refund;
  if (!save.owned.includes('knubbel')) save.owned.unshift('knubbel');
  if (!VEHICLES[save.selected] || !save.owned.includes(save.selected)) save.selected = 'knubbel';
}

export function buyCar(save, id) {
  const price = priceOf(id);
  if (save.owned.includes(id) || save.coins < price) return false;
  save.coins -= price;
  save.owned.push(id);
  return true;
}

// Überraschungs-Kiste mit offenen Wahrscheinlichkeiten und Mitleids-Regel
export function openBox(save, rand = Math.random) {
  if (save.coins < BOX_PRICE) return null;
  save.coins -= BOX_PRICE;
  let tier;
  if (save.boxesSincePity >= PITY_AFTER) tier = rand() < 0.83 ? 'epic' : 'legendary';
  else {
    let r = rand();
    tier = BOX_ODDS.find(([, p]) => (r -= p) < 0)?.[0] ?? 'common';
  }
  save.boxesSincePity = (tier === 'epic' || tier === 'legendary') ? 0 : save.boxesSincePity + 1;

  const pool = GARAGE_ORDER.filter(id => VEHICLES[id].tier === tier);
  const id = pool[Math.floor(rand() * pool.length)];
  const duplicate = save.owned.includes(id);
  if (duplicate) save.coins += BOX_REFUND;
  else save.owned.push(id);
  return { id, tier, duplicate };
}

// Werte als Balken (0 … 1) für die Anzeige
export function statBars(t) {
  return [
    ['Tempo', t.vMax / 28],
    ['Beschleunigung', t.accel / 24],
    ['Lenkung', t.turnRate / 3.8],
    ['Robustheit', Math.sqrt(t.hp / 300)],
    ['Gewicht', t.mass / 4],
  ];
}
