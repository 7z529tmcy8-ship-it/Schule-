import { VEHICLES } from '../entities/vehicleTypes.js';

// Reihenfolge in der Garage
export const GARAGE_ORDER = [
  'knubbel',
  'buggy', 'pickup', 'taxi', 'quad', 'tuktuk', 'zdv',
  'rallye', 'sportwagen', 'neon', 'cabrio', 'abschlepp', 'stahlkeil', 'avanti', 'polar', 'safari', 'rettungswagen', 'schulbus', 'camper', 'hotrod',
  'muscle', 'trophy', 'macho', 'anik', 'stadtbahn', 'monstertruck', 'feuerwehr', 'schneepflug', 'polizeiklau', 'bulle', 'expedition', 'hovercraft', 'formel',
  'minipanzer', 'ufo', 'hyper', 'lowrider', 'maibax', 'taktik', 'aurelis', 'expeditiongt', 'aurelisv8', 'varenne', 'hydra', 'grollgleiter', 'kullinator', 'barber', 'bonnie', 'argent', 'toro', 'chronos', 'goldstunde', 'rakete',
];

// Aus dem Spiel genommene Fahrzeuge: Wer sie besaß, bekommt den Kaufpreis zurück
const REMOVED = { lieferflitzer: 250, eiswagen: 250, traktor: 600 };

export const TIERS = {
  start: { name: 'Start', color: '#8a93a6', price: 0 },
  common: { name: 'Gewöhnlich', color: '#5aa04a', price: 250 },
  rare: { name: 'Selten', color: '#2f7bff', price: 600 },
  epic: { name: 'Episch', color: '#9b4dff', price: 1500 },
  legendary: { name: 'Legendär', color: '#ff9f1a', price: 4000 },
  mythic: { name: 'Mythisch', color: '#ff3dbb', price: 0, exclusive: true },   // nur als Belohnung (nicht kaufbar, nicht in Kisten)
};

export const BOX_PRICE = 100;
export const BOX_REFUND = 100;         // für ein doppeltes Auto
export const BOX_ODDS = [['common', 0.60], ['rare', 0.28], ['epic', 0.10], ['legendary', 0.02]];
const PITY_AFTER = 9;                   // spätestens jede 10. Kiste mindestens episch

export const priceOf = id => TIERS[VEHICLES[id].tier].price;

export function ensureGarage(save) {
  const refund = save.owned.filter(id => !VEHICLES[id]).reduce((sum, id) => sum + (REMOVED[id] ?? 0), 0);
  save.owned = save.owned.filter(id => VEHICLES[id]);
  save.coins += refund;
  save.refunded = (save.refunded ?? 0) + refund;
  if (!save.owned.includes('knubbel')) save.owned.unshift('knubbel');
  if (Array.isArray(save.devPrev)) save.owned = [...GARAGE_ORDER];     // Entwickler-Account: auch neu hinzugekommene Autos
  if (!VEHICLES[save.selected] || !save.owned.includes(save.selected)) save.selected = 'knubbel';
}

// Account-Login per Code. Es gibt nur einen gültigen Code (Entwickler-Account: alle Autos frei).
// Beim Abmelden kommen die eigenen Autos von vorher zurück.
const DEV_CODE = 'musti';
export const isDev = save => Array.isArray(save.devPrev);
export function accountLogin(save, code) {
  if (String(code).trim().toLowerCase() !== DEV_CODE) return false;
  if (!isDev(save)) save.devPrev = [...save.owned];
  save.owned = [...GARAGE_ORDER];
  return true;
}
export function accountLogout(save) {
  if (!isDev(save)) return;
  save.owned = save.devPrev.filter(id => VEHICLES[id]);
  save.devPrev = null;
  ensureGarage(save);
}

// Belohnung für 1 Stunde Spielzeit (einmalig): 10.000 Münzen + exklusives mythisches Auto + Titel „Stammfahrer“
export const HOUR_REWARD = { seconds: 3600, coins: 10000, car: 'goldstunde', title: 'Stammfahrer' };
export const hourRewardReady = save => !save.hourReward && save.stats.timePlayed >= HOUR_REWARD.seconds;
export function claimHourReward(save) {
  if (!hourRewardReady(save)) return false;
  save.hourReward = true;
  save.coins += HOUR_REWARD.coins;
  if (!save.owned.includes(HOUR_REWARD.car)) save.owned.push(HOUR_REWARD.car);
  return true;
}

// CHRONOS: nach 3 Stunden aktiver Spielzeit (gezählt wird nur gefahrene Zeit in save.stats.timePlayed,
// Menüs/Pause/Hintergrund zählen nicht). Freischaltung einmalig (idempotent über save.chronos).
export const CHRONOS = { seconds: 10800, car: 'chronos', title: 'CHRONOS' };
export const chronosReady = (save, extra = 0) => !save.chronos && (save.stats.timePlayed + extra) >= CHRONOS.seconds;
export function claimChronos(save) {
  if (save.chronos) return false;                                    // schon vergeben → nie doppelt
  save.chronos = true;
  if (!save.owned.includes(CHRONOS.car)) save.owned.push(CHRONOS.car);
  return true;
}

export function buyCar(save, id) {
  const price = priceOf(id);
  if (TIERS[VEHICLES[id].tier].exclusive || save.owned.includes(id) || save.coins < price) return false;
  save.coins -= price;
  save.owned.push(id);
  return true;
}

// Goldkiste: keine gewöhnlichen Autos
export const GOLD_BOX_PRICE = 400;
export const GOLD_ODDS = [['rare', 0.70], ['epic', 0.25], ['legendary', 0.05]];

// Überraschungs-Kiste mit offenen Wahrscheinlichkeiten und Mitleids-Regel
// Geschenke: legendäre Kisten gratis, jede einmal pro Spielstand
export const GIFTS = [
  { id: 'legend1', name: 'Legendäre Kiste', desc: 'Garantiert ein legendäres Auto' },
  { id: 'legend2', name: 'Legendäre Kiste', desc: 'Zweites Geschenk: wieder garantiert legendär' },
  { id: 'coins3000', name: 'Münzkiste', desc: '3.000 Münzen geschenkt', coins: 3000 },
];
// Münz-Geschenk abholen: Münzen gutschreiben (einmal pro Spielstand)
export function claimCoinGift(save, id) {
  const g = openGifts(save).find(x => x.id === id && x.coins);
  if (!g) return 0;
  save.gifts.push(g.id);
  save.coins += g.coins;
  return g.coins;
}
const giftsClaimed = save => {
  if (save.giftLegend && !save.gifts.includes('legend1')) save.gifts.push('legend1');   // alter Spielstand
  return save.gifts;
};
export const openGifts = save => GIFTS.filter(g => !giftsClaimed(save).includes(g.id));
export const giftAvailable = save => openGifts(save).length > 0 || dailyGiftReady(save) || cyberGiftReady(save);

// Tägliches Geschenk: jeden Tag eine Holzkiste gratis
export const dailyGiftReady = (save, now = Date.now()) => save.dailyGift !== Math.floor(localMs(now) / DAY);
export function claimDailyGift(save, now = Date.now()) {
  if (!dailyGiftReady(save, now)) return null;
  save.dailyGift = Math.floor(localMs(now) / DAY);
  return openPaidBox(save, 'wood');
}

export function openBox(save, rand = Math.random, kind = 'wood', giftId = null) {
  if (kind === 'gift') {
    const crates = openGifts(save).filter(g => !g.coins);
    const gift = crates.find(g => g.id === giftId) ?? crates[0];
    if (!gift) return null;
    save.gifts.push(gift.id);
    const all = GARAGE_ORDER.filter(id => VEHICLES[id].tier === 'legendary');
    const fresh = all.filter(id => !save.owned.includes(id));
    const pool = fresh.length ? fresh : all;               // möglichst ein Auto, das man noch nicht hat
    const id = pool[Math.floor(rand() * pool.length)];
    const duplicate = save.owned.includes(id);
    if (duplicate) save.coins += BOX_REFUND; else save.owned.push(id);
    return { id, tier: 'legendary', duplicate, kind: 'legend' };  // eigene Optik: dunkles Holz, Goldbeschläge
  }
  const price = kind === 'gold' ? GOLD_BOX_PRICE : BOX_PRICE;
  if (save.coins < price) return null;
  save.coins -= price;
  let tier;
  if (save.boxesSincePity >= PITY_AFTER) tier = rand() < 0.83 ? 'epic' : 'legendary';
  else {
    let r = rand();
    const odds = kind === 'gold' ? GOLD_ODDS : BOX_ODDS;
    tier = odds.find(([, p]) => (r -= p) < 0)?.[0] ?? odds[0][0];
  }
  save.boxesSincePity = (tier === 'epic' || tier === 'legendary') ? 0 : save.boxesSincePity + 1;

  const pool = GARAGE_ORDER.filter(id => VEHICLES[id].tier === tier);
  const id = pool[Math.floor(rand() * pool.length)];
  const duplicate = save.owned.includes(id);
  if (duplicate) save.coins += BOX_REFUND;
  else save.owned.push(id);
  return { id, tier, duplicate, kind };
}

// ---------------------------------------------------------------- Shop: Booster, Lackierungen, Tagesangebot
export const BOOSTERS = [
  { key: 'shield', name: 'Schutzschild', desc: '+50 % Leben für eine Runde', price: 120, icon: 'shield' },
  { key: 'magnet', name: 'Münzmagnet', desc: 'Münzen aus 4 m Entfernung einsammeln', price: 80, icon: 'magnet' },
  { key: 'double', name: 'Doppelte Münzen', desc: 'Jede eingesammelte Münze zählt doppelt', price: 150, icon: 'coin2' },
];
export const BOOSTER_MAX = 9;

export function buyBooster(save, key) {
  const b = BOOSTERS.find(x => x.key === key);
  if (!b || save.coins < b.price || (save.boosters[key] ?? 0) >= BOOSTER_MAX) return false;
  save.coins -= b.price;
  save.boosters[key] = (save.boosters[key] ?? 0) + 1;
  return true;
}

export const PAINTS = [
  { hex: 0, name: 'Original', price: 0 },
  { hex: 0xe53935, name: 'Feuerrot', price: 150 }, { hex: 0xff8a1a, name: 'Orange', price: 150 },
  { hex: 0xffd21f, name: 'Sonnengelb', price: 150 }, { hex: 0x7bc142, name: 'Limette', price: 150 },
  { hex: 0x2f7a3a, name: 'Waldgrün', price: 150 }, { hex: 0x2fb8c0, name: 'Türkis', price: 150 },
  { hex: 0x2f7bff, name: 'Himmelblau', price: 150 }, { hex: 0x1f2f57, name: 'Nachtblau', price: 150 },
  { hex: 0x9b4dff, name: 'Lila', price: 150 }, { hex: 0xff6fa0, name: 'Pink', price: 150 },
  { hex: 0xf2f2ee, name: 'Perlweiß', price: 150 }, { hex: 0x23262d, name: 'Schwarz', price: 200 },
  { hex: 0xd4a72c, name: 'Gold', price: 600 },
];

export function buyPaint(save, hex) {
  const p = PAINTS.find(x => x.hex === hex);
  if (!p || save.paints.includes(hex) || save.coins < p.price) return false;
  save.coins -= p.price;
  save.paints.push(hex);
  return true;
}

// Tagesangebot: jeden Tag ein anderes (noch nicht freigeschaltetes) Auto 30 % billiger
export function dailyDeal(save, now = Date.now()) {
  const day = Math.floor(now / 86400000);
  const pool = GARAGE_ORDER.filter(id => id !== 'knubbel' && !save.owned.includes(id) && !TIERS[VEHICLES[id].tier].exclusive);
  if (!pool.length) return null;
  const id = pool[(day * 2654435761 >>> 0) % pool.length];
  return { id, price: Math.round(priceOf(id) * 0.7 / 10) * 10, day };
}

export function buyDeal(save) {
  const d = dailyDeal(save);
  if (!d || save.coins < d.price) return null;
  save.coins -= d.price;
  save.owned.push(d.id);
  return d.id;
}

// ---------------------------------------------------------------- Wochen-Pakete
// Drei Pakete pro Woche (Wechsel montags 0 Uhr Ortszeit). Sie werden beim ersten Anschauen der Woche
// ausgewürfelt und gespeichert, damit sich der Inhalt nach einem Kauf nicht mehr ändert.
const DAY = 86400000;
const localMs = now => now - new Date(now).getTimezoneOffset() * 60000;
export const weekOf = (now = Date.now()) => Math.floor((Math.floor(localMs(now) / DAY) + 3) / 7);   // Tag 0 (1.1.1970) war Donnerstag
export const msToNextWeek = (now = Date.now()) => ((weekOf(now) + 1) * 7 - 3) * DAY - localMs(now);
const roundPrice = x => Math.round(x / 10) * 10;
const BUNDLE_OFF = 0.7;                                          // Pakete kosten 30 % weniger als einzeln

function rng(seed) {                                             // kleiner, reproduzierbarer Zufall pro Woche
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

function makeBundles(save, week) {
  const r = rng(week * 7919 + 17);
  const out = [];
  // 1) Auto-Paket: ein noch fehlendes Auto (Selten/Episch) + passende Lackfarbe
  const cars = GARAGE_ORDER.filter(id => !save.owned.includes(id) && ['rare', 'epic'].includes(VEHICLES[id].tier));
  const paints = PAINTS.filter(pt => pt.hex && !save.paints.includes(pt.hex) && pt.price < 600);
  if (cars.length) {
    const car = pick(r, cars), paint = paints.length ? pick(r, paints).hex : null;
    const full = priceOf(car) + (paint ? PAINTS.find(pt => pt.hex === paint).price : 0);
    out.push({ key: 'car', title: 'Auto-Paket', theme: VEHICLES[car].tier, car, paint, items: [], full, price: roundPrice(full * BUNDLE_OFF) });
  }
  // 2) Booster-Paket: je Woche eine andere Mischung
  const mixes = [{ shield: 2, magnet: 2, double: 2 }, { double: 4, magnet: 2 }, { shield: 4, magnet: 2 }, { shield: 2, double: 3 }];
  const mix = pick(r, mixes);
  const bFull = Object.entries(mix).reduce((a, [k, n]) => a + BOOSTERS.find(b => b.key === k).price * n, 0);
  out.push({ key: 'boost', title: 'Booster-Paket', theme: 'boost', items: Object.entries(mix), full: bFull, price: roundPrice(bFull * BUNDLE_OFF) });
  // 3) Kisten-Paket: Goldkiste + ein paar Booster
  const extra = pick(r, BOOSTERS).key;
  const kFull = GOLD_BOX_PRICE + BOOSTERS.find(b => b.key === extra).price * 2;
  out.push({ key: 'crate', title: 'Kisten-Paket', theme: 'crate', crate: 'gold', crates: 1, items: [[extra, 2]], full: kFull, price: roundPrice(kFull * BUNDLE_OFF) });
  out.push(megaBundle());
  return out;
}
// Mega-Paket: drei Goldkisten auf einmal, 40 % günstiger (werden direkt nacheinander geöffnet)
const megaBundle = () => ({ key: 'mega', title: 'Mega-Kistenpaket', theme: 'crate', crate: 'gold', crates: 3, items: [],
  full: GOLD_BOX_PRICE * 3, price: roundPrice(GOLD_BOX_PRICE * 3 * 0.6) });

export function weeklyBundles(save, now = Date.now()) {
  const week = weekOf(now);
  if (!save.bundles || save.bundles.week !== week) save.bundles = { week, list: makeBundles(save, week), bought: [] };
  if (!save.bundles.list.some(b => b.key === 'mega')) save.bundles.list.push(megaBundle());   // Spielstände von vor dem Mega-Paket
  for (const b of save.bundles.list) if (b.crate && !b.crates) b.crates = 1;
  return save.bundles;
}

// Kauft ein Paket; gibt das Paket zurück (bei Kisten-Paketen öffnet main.js danach die Kiste)
export function buyBundle(save, key) {
  const w = weeklyBundles(save);
  const b = w.list.find(x => x.key === key);
  // Pakete ohne Kauf-Limit (beliebig oft kaufbar)
  if (!b || save.coins < b.price) return null;
  if (b.car && save.owned.includes(b.car)) return null;          // Auto schon freigeschaltet
  save.coins -= b.price;
  if (b.car) save.owned.push(b.car);
  if (b.paint && !save.paints.includes(b.paint)) save.paints.push(b.paint);
  for (const [k, n] of b.items) save.boosters[k] = Math.min(BOOSTER_MAX, (save.boosters[k] ?? 0) + n);
  return b;
}

// ---------------------------------------------------------------- Cyber Week
export const msToMidnight = (now = Date.now()) => { const d = new Date(now); d.setHours(24, 0, 0, 0); return d - now; };
// Cyber Week: von Black Friday (Tag nach Thanksgiving) bis zum Sonntag nach Cyber Monday (10 Tage, Ortszeit)
function cyberMonday(year) {
  const first = new Date(year, 10, 1).getDay();
  return new Date(year, 10, 1 + ((4 - first + 7) % 7) + 21 + 4);
}
function cyberWeekRange(now) {
  const cm = cyberMonday(new Date(now).getFullYear());
  return [new Date(cm.getFullYear(), cm.getMonth(), cm.getDate() - 3), new Date(cm.getFullYear(), cm.getMonth(), cm.getDate() + 7)];   // [Black Friday 0:00, Montag danach 0:00)
}
// Cyber-Week-Angebote sind deaktiviert (auf Wunsch entfernt). Zum Reaktivieren die Datumsprüfung zurückholen.
export const isCyberWeek = () => false;
export const msToCyberEnd = (now = Date.now()) => cyberWeekRange(now)[1].getTime() - now;
const today = now => Math.floor(localMs(now) / DAY);
const boughtToday = (save, key, now) => save.cyberBuys?.day === today(now) && save.cyberBuys.keys.includes(key);

// Gratis in der Cyber Week: jeden Tag eine Goldkiste
export const cyberGiftReady = (save, now = Date.now()) => isCyberWeek(now) && save.cyberGift !== today(now);
export function claimCyberGift(save, now = Date.now()) {
  if (!cyberGiftReady(save, now)) return false;
  save.cyberGift = today(now);
  return true;
}

export function cyberDeals(save, now = Date.now()) {
  if (!isCyberWeek(now)) return [];
  const day = today(now);
  const deals = [
    { key: 'cyberMega', title: 'Mega-Kistenberg', crate: 'gold', crates: 25, full: GOLD_BOX_PRICE * 25, price: Math.round(GOLD_BOX_PRICE * 25 * 0.3) },
    { key: 'cyber10', title: 'Kistenberg', crate: 'gold', crates: 10, full: GOLD_BOX_PRICE * 10, price: GOLD_BOX_PRICE * 5 },
  ];
  // Tagesknaller: ein episches Auto, das man noch nicht hat, für 99 Münzen (jeden Tag ein anderes)
  const epics = GARAGE_ORDER.filter(id => VEHICLES[id].tier === 'epic' && !save.owned.includes(id));
  if (epics.length) { const car = epics[day % epics.length]; deals.push({ key: 'cyberEpic', title: 'Tagesknaller', car, full: priceOf(car), price: 99 }); }
  const missing = GARAGE_ORDER.filter(id => VEHICLES[id].tier === 'legendary' && !save.owned.includes(id));
  if (missing.length) { const car = missing[day % missing.length]; deals.push({ key: 'cyberCar', title: 'Legendär-Deal', car, full: priceOf(car), price: Math.round(priceOf(car) * 0.4) }); }
  // Booster-Tresor: von jedem Booster 5 Stück
  const boostFull = BOOSTERS.reduce((n, b) => n + b.price * 5, 0);
  deals.push({ key: 'cyberBoost', title: 'Booster-Tresor', boost: 5, full: boostFull, price: Math.round(boostFull * 0.25) });
  // Alle Lackfarben, die noch fehlen
  const paints = PAINTS.filter(p => p.price > 0 && !save.paints.includes(p.hex));
  if (paints.length >= 3) { const full = paints.reduce((n, p) => n + p.price, 0); deals.push({ key: 'cyberPaint', title: 'Farbrausch', paints: paints.map(p => p.hex), full, price: Math.round(full * 0.25) }); }
  deals.push({ key: 'cyberRush', title: 'Münzrausch', rush: 1, full: 1500, price: 600 });   // eine Runde: überall Münzen, ×5
  return deals;
}
export const RUSH_PER_DAY = 2;
export const rushLeft = (save, now = Date.now()) => RUSH_PER_DAY - (save.rushBuys?.day === Math.floor(localMs(now) / DAY) ? save.rushBuys.n : 0);
export function buyCyber(save, key) {
  const d = cyberDeals(save).find(x => x.key === key);
  if (!d || save.coins < d.price) return null;
  if (d.car && save.owned.includes(d.car)) return null;          // Auto schon freigeschaltet
  save.coins -= d.price;
  if (d.car) save.owned.push(d.car);
  if (d.boost) for (const b of BOOSTERS) save.boosters[b.key] = Math.min(BOOSTER_MAX, (save.boosters[b.key] ?? 0) + d.boost);
  if (d.paints) for (const h of d.paints) if (!save.paints.includes(h)) save.paints.push(h);
  if (d.rush) save.boosters.rush = (save.boosters.rush ?? 0) + d.rush;
  return d;
}

// ---------------------------------------------------------------- Weihnachts-Festtagsmarkt
// Läuft im Advent bis Weihnachten (1.–26. Dezember, Ortszeit). Mega-Festtagsrabatte:
// jedes Angebot ist gegenüber dem normalen Preis (full) stark heruntergesetzt – das Geschenk-Event des Jahres.
export const isXmasEvent = (now = Date.now()) => { const d = new Date(now); return d.getMonth() === 11 && d.getDate() <= 26; };
export const msToXmasEnd = (now = Date.now()) => { const d = new Date(now); return new Date(d.getFullYear(), 11, 27).getTime() - now; };
export const XMAS_PAINTS = [0xc4302f, 0x1f6330, 0xd4af37, 0xbfe6f5, 0x8a0f2a];   // Tannenrot, Tannengrün, Gold, Eisblau, Burgund
export function xmasDeals(save, now = Date.now()) {
  if (!isXmasEvent(now)) return [];
  const boostFull = BOOSTERS.reduce((n, b) => n + b.price * 12, 0);
  const deals = [
    { key: 'xmasLux', title: 'Weihnachts-Goldkiste', crate: 'gold', crates: 3, full: GOLD_BOX_PRICE * 3, price: roundPrice(GOLD_BOX_PRICE * 3 * 0.2) },        // 3 Goldkisten, ~80 % günstiger
    { key: 'xmasMega', title: 'Weihnachts-Goldberg', crate: 'gold', crates: 30, full: GOLD_BOX_PRICE * 30, price: roundPrice(GOLD_BOX_PRICE * 30 * 0.17) },     // 30 Goldkisten zum Mini-Preis
    { key: 'xmasBoost', title: 'Festtags-Tresor', boost: 12, full: boostFull, price: roundPrice(boostFull * 0.18) },                                            // von jedem Booster 12, fast geschenkt
  ];
  if (XMAS_PAINTS.some(h => !save.paints.includes(h))) deals.push({ key: 'xmasPaint', title: 'Festtags-Lackset', paints: XMAS_PAINTS, full: 5000, price: 790 });
  return deals;
}
export function buyXmas(save, key) {
  const d = xmasDeals(save).find(x => x.key === key);
  if (!d || save.coins < d.price) return null;
  save.coins -= d.price;
  if (d.boost) for (const b of BOOSTERS) save.boosters[b.key] = Math.min(BOOSTER_MAX, (save.boosters[b.key] ?? 0) + d.boost);
  if (d.paints) for (const h of d.paints) if (!save.paints.includes(h)) save.paints.push(h);
  return d;
}

// ---------- Adventskalender (1.–24. Dezember): jeden Tag ein Türchen mit einer Belohnung ----------
export const isAdvent = (now = Date.now()) => { const d = new Date(now); return d.getMonth() === 11 && d.getDate() <= 24; };
// Belohnung je Tag (Index 0 = Tag 1). Mischung aus Münzen, Boostern, Goldkisten und Festtagsfarben; Tag 24 ist das große Finale.
export const ADVENT_REWARDS = [
  { coins: 500 },                                      // 1
  { boost: 'magnet', n: 3 },                           // 2
  { coins: 800 },                                      // 3
  { crate: 'gold', crates: 2 },                        // 4
  { boost: 'shield', n: 3 },                           // 5
  { coins: 1200 },                                     // 6
  { crate: 'gold', crates: 2 },                        // 7
  { boost: 'double', n: 3 },                           // 8
  { paint: XMAS_PAINTS[0], coins: 600 },               // 9  Tannenrot + Münzen
  { coins: 1800 },                                     // 10
  { crate: 'gold', crates: 3 },                        // 11
  { boost: 'magnet', n: 5 },                           // 12
  { coins: 2000, crate: 'gold', crates: 1 },           // 13 Münzen + Kiste
  { paint: XMAS_PAINTS[1], coins: 900 },               // 14 Tannengrün + Münzen
  { crate: 'gold', crates: 3 },                        // 15
  { boost: 'shield', n: 6 },                           // 16
  { coins: 2800 },                                     // 17
  { crate: 'gold', crates: 4 },                        // 18
  { paint: XMAS_PAINTS[3], coins: 1500 },              // 19 Eisblau + Münzen
  { boost: 'double', n: 6, coins: 1500 },              // 20 Booster + Münzen
  { coins: 4000 },                                     // 21
  { crate: 'gold', crates: 5 },                        // 22
  { coins: 5000, crate: 'gold', crates: 2 },           // 23 Münzen + Kisten
  { coins: 15000, crate: 'gold', crates: 10, paints: XMAS_PAINTS, boostAll: true },   // 24 großes Finale
];
// aktueller Advents-Tag (0 außerhalb des Dezembers, sonst 1–24)
export const adventToday = (now = Date.now()) => { const d = new Date(now); return d.getMonth() === 11 ? Math.min(24, d.getDate()) : 0; };
export const msToAdventEnd = (now = Date.now()) => new Date(new Date(now).getFullYear(), 11, 25).getTime() - now;
function adventEnsure(save, now = Date.now()) {
  const y = new Date(now).getFullYear();
  if (!save.advent || typeof save.advent !== 'object' || save.advent.year !== y || !Array.isArray(save.advent.days)) save.advent = { year: y, days: [] };
  return save.advent;
}
export const adventOpened = (save, now = Date.now()) => adventEnsure(save, now).days;
// Türchen öffnen: nur wenn der Tag schon dran und noch nicht geöffnet ist. Gibt die Belohnung zurück (oder null).
export function claimAdvent(save, day, now = Date.now()) {
  const a = adventEnsure(save, now), today = adventToday(now);
  if (day < 1 || day > 24 || day > today || a.days.includes(day)) return null;
  const r = ADVENT_REWARDS[day - 1];
  a.days.push(day);
  if (r.coins) save.coins += r.coins;
  if (r.boost) save.boosters[r.boost] = Math.min(BOOSTER_MAX, (save.boosters[r.boost] ?? 0) + r.n);
  if (r.boostAll) for (const b of BOOSTERS) save.boosters[b.key] = BOOSTER_MAX;
  if (r.paint != null && !save.paints.includes(r.paint)) save.paints.push(r.paint);
  if (r.paints) for (const h of r.paints) if (!save.paints.includes(h)) save.paints.push(h);
  return { ...r, day };
}

// Kiste aus einem Paket: schon bezahlt, daher kostenlos öffnen
export function openPaidBox(save, kind) {
  save.coins += kind === 'gold' ? GOLD_BOX_PRICE : BOX_PRICE;
  return openBox(save, Math.random, kind);
}

// Exklusive Zweifarb-Lackierungen (gratis für Besitzer des Autos). Gespeichert als carPaint[id] = 'scheme:<id>'
export const SCHEMES = {
  maibax: [
    { id: 'silber', name: 'Weiß / Schwarz (Original)', colors: null },
    { id: 'gruen', name: 'Weiß / Tannengrün', colors: { body: 0x26332f, roof: 0x222d29, lower: 0xf4f5f7, bumper: 0xf4f5f7 } },
    { id: 'burgund', name: 'Silber / Burgund', colors: { body: 0x5a1422, roof: 0x4a101b, lower: 0xc9ced6, bumper: 0xc9ced6 } },
    { id: 'blau', name: 'Silber / Mitternachtsblau', colors: { body: 0x16244a, roof: 0x111c3a, lower: 0xc9ced6, bumper: 0xc9ced6 } },
    { id: 'rose', name: 'Rosé / Weiß', colors: { body: 0xf2f0ee, roof: 0xe8e4e0, lower: 0xd8a8a0, bumper: 0xd8a8a0 } },
    { id: 'gold', name: 'Schwarz / Gold', colors: { body: 0xb8912e, roof: 0x9a7a24, lower: 0x15171b, bumper: 0x15171b } },
    { id: 'nacht', name: 'Ganz Schwarz', colors: { body: 0x111316, roof: 0x0e1013, lower: 0x1c1f24, bumper: 0x1c1f24 } },
  ],
};
export function setScheme(save, id, schemeId) {
  if (!save.owned.includes(id) || !SCHEMES[id]) return false;
  const sc = SCHEMES[id].find(x => x.id === schemeId);
  if (!sc) return false;
  if (!sc.colors) delete save.carPaint[id]; else save.carPaint[id] = `scheme:${sc.id}`;
  return true;
}

// Lackierte Modelle (einmal je Auto + Farbe erzeugt und wiederverwendet)
const paintCache = new Map();
function paintedModel(id, hex) {
  const key = `${id}:${hex}`;
  if (!paintCache.has(key)) {
    const base = VEHICLES[id];
    const t = Object.create(base);
    const scheme = typeof hex === 'string' && SCHEMES[id]?.find(sc => `scheme:${sc.id}` === hex);
    t.palette = scheme ? { ...base.palette, ...scheme.colors } : { ...base.palette, body: hex };
    paintCache.set(key, t);
  }
  return paintCache.get(key);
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
  const paint = save.carPaint?.[id];
  if (!lv.engine && !lv.handling && !lv.armor && !paint) return base;
  const t = Object.create(base);
  if (paint) t.__mesh = paintedModel(id, paint);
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
