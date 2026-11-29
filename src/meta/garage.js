import { VEHICLES } from '../entities/vehicleTypes.js';

// Reihenfolge in der Garage
export const GARAGE_ORDER = [
  'knubbel',
  'buggy', 'pickup', 'taxi', 'quad', 'tuktuk',
  'rallye', 'sportwagen', 'safari', 'rettungswagen', 'schulbus', 'camper', 'hotrod',
  'muscle', 'monstertruck', 'feuerwehr', 'schneepflug', 'polizeiklau', 'expedition', 'hovercraft', 'formel',
  'minipanzer', 'ufo', 'rakete',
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

// ---------------------------------------------------------------- Tuning
export const UPGRADES = [
  { key: 'engine', name: 'Motor', desc: 'Tempo und Beschleunigung' },
  { key: 'handling', name: 'Fahrwerk', desc: 'Lenkung und Grip' },
  { key: 'armor', name: 'Panzerung', desc: 'Mehr Leben' },
];
export const UPGRADE_MAX = 5;
const UPGRADE_BASE = { start: 40, common: 60, rare: 110, epic: 200, legendary: 350 };

export const levelsOf = (save, id) => ({ engine: 0, handling: 0, armor: 0, ...(save.upgrades[id] || {}) });
export const upgradeCost = (id, level) => UPGRADE_BASE[VEHICLES[id].tier] * (level + 1);

export function buyUpgrade(save, id, key) {
  const lv = levelsOf(save, id);
  if (!save.owned.includes(id) || lv[key] >= UPGRADE_MAX) return false;
  const cost = upgradeCost(id, lv[key]);
  if (save.coins < cost) return false;
  save.coins -= cost;
  lv[key]++;
  save.upgrades[id] = lv;
  return true;
}

// Fahrzeugwerte mit Tuning (das Original bleibt unverändert, Modell/Farben werden geerbt)
export function tunedType(id, save) {
  const base = VEHICLES[id];
  const lv = levelsOf(save, id);
  if (!lv.engine && !lv.handling && !lv.armor) return base;
  const t = Object.create(base);
  t.__base = base;
  t.vMax = base.vMax * (1 + 0.03 * lv.engine);
  t.accel = base.accel * (1 + 0.06 * lv.engine);
  t.turnRate = base.turnRate * (1 + 0.04 * lv.handling);
  t.grip = base.grip * (1 + 0.06 * lv.handling);
  t.hp = Math.round(base.hp * (1 + 0.12 * lv.armor));
  return t;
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
