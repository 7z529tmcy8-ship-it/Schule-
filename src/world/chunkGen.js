import { hash, mulberry32 } from '../core/rng.js';
import { fbm, valueNoise } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';

// Erzeugt die DATEN eines Chunks (Kacheln, Gebäude, Hindernisse, Kleinteile, Münzen) – noch ohne Grafik.
// Gleicher Seed + gleiche Chunk-Koordinaten → immer derselbe Chunk.
//
// Themenwelten werden PRO KACHEL bestimmt (großflächiges Rauschen + etwas Zittern an den Rändern),
// dadurch gibt es große Gebiete mit natürlich ausgefransten Übergängen statt harter Chunk-Kanten.
// Straßen: Die Lage der Nord-Süd-Straße hängt nur von cx ab, die der Ost-West-Straße nur von cz.

export function roadColumn(seed, cx) { return 3 + (hash(seed ^ 0x51ed, cx, 0) % 9); }   // 3 … 11
export function roadRow(seed, cz) { return 3 + (hash(seed ^ 0x2c1b, 0, cz) % 9); }

const WORLD_SCALE = 10 * CHUNK;   // ein "Rauschfeld" ≈ 10 Chunks (640 m) → große Gebiete
const START_AREA = 2 * CHUNK;     // rund um den Start (±2 Chunks) immer Savanne – offen und übersichtlich

// Welt an einer globalen Kachelposition: Dschungel und Savanne sind die Hauptwelten,
// Wüste (sehr heiß) und Eiswelt (sehr kalt) kommen seltener an den Rändern vor.
export function biomeAtTile(seed, ti, tj) {
  if (Math.abs(ti) < START_AREA && Math.abs(tj) < START_AREA) return BIOME.SAVANNA;
  const jitter = (valueNoise(seed ^ 0x5151, ti / 3, tj / 3) - 0.5) * 0.06;     // ausgefranste Ränder
  const temp = fbm(seed ^ 0x9876, ti / (WORLD_SCALE * 1.3), tj / (WORLD_SCALE * 1.3), 2) + jitter;
  if (temp < 0.34) return BIOME.ICE;
  if (temp > 0.66) return BIOME.DESERT;
  const wet = fbm(seed ^ 0x1234, ti / WORLD_SCALE, tj / WORLD_SCALE, 2) + jitter;
  return wet > 0.5 ? BIOME.JUNGLE : BIOME.SAVANNA;
}

// Einstellungen je Welt
const CFG = [
  // Savanne: weite Grasflächen, Schirmakazien, Baobabs, Termitenhügel, Felsen, Rundhütten
  { ground: T.GRASS, build: 0.03, maxFloors: 1, plaza: 0, obst: [['acacia', 0.5], ['baobab', 0.12], ['termite', 0.23], ['kopje', 0.15]], obstChance: 0.11,
    styles: ['rondavel', 'rondavel', 'lodge'], colors: [0xc98a5a, 0xb87a4a, 0xd49a68] },
  // Dschungel
  { ground: T.GRASS, build: 0.05, maxFloors: 1, plaza: 0, obst: [['jungletree', 0.55], ['palm', 0.3], ['bush', 0.15]], obstChance: 0.42,
    styles: ['temple', 'stilt', 'stilt'], colors: [0x9a9a88, 0xc2a15a] },
  // Wüste
  { ground: T.SAND, build: 0.045, maxFloors: 1, plaza: 0, obst: [['cactus', 0.5], ['rock', 0.35], ['deadtree', 0.15]], obstChance: 0.11,
    styles: ['adobe', 'mesa', 'mesa'], colors: [0xd9a066, 0xe8c391, 0xc98b55] },
  // Eiswelt
  { ground: T.SNOW, build: 0.05, maxFloors: 1, plaza: 0, obst: [['pine', 0.7], ['crystal', 0.3]], obstChance: 0.24,
    styles: ['igloo', 'igloo', 'hut'], colors: [0x8b5a2b, 0x7a4b24, 0x9c6a3a] },
];

function pickWeighted(list, r) {
  for (const [k, p] of list) { if ((r -= p) < 0) return k; }
  return list[0][0];
}

export function generateChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK;
  const tiles = new Uint8Array(N);
  const tileBiome = new Uint8Array(N);
  const solidAt = new Int16Array(N).fill(-1);
  const solids = [];     // Kollisions-Rechtecke in Weltmetern {minX, maxX, minZ, maxZ, kind}
  const buildings = [];
  const trees = [];      // feste Einzel-Hindernisse
  const props = [];      // zerstörbare Kleinteile
  const decor = [];      // reine Deko am Boden (Seerosen, Blumen, Risse im Eis …)
  const rand = mulberry32(hash(seed, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const ox = cx * CHUNK, oz = cz * CHUNK;   // erste Kachel des Chunks (global)

  // 0. Welt und Grundboden je Kachel
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const b = biomeAtTile(seed, ox + i, oz + j);
    tileBiome[at(i, j)] = b;
    tiles[at(i, j)] = CFG[b].ground;
  }
  const centerBiome = tileBiome[at(8, 8)];
  const isGround = k => tiles[k] === CFG[tileBiome[k]].ground;

  // 1. Straßen (2 Kacheln breit) mit Gehweg/Rand (je 1 Kachel)
  const rc = roadColumn(seed, cx), rr = roadRow(seed, cz);
  for (let k = 0; k < CHUNK; k++) {
    for (const i of [rc - 1, rc + 2]) if (tiles[at(i, k)] !== T.ROAD) tiles[at(i, k)] = T.WALK;
    for (const j of [rr - 1, rr + 2]) if (tiles[at(k, j)] !== T.ROAD) tiles[at(k, j)] = T.WALK;
    tiles[at(rc, k)] = tiles[at(rc + 1, k)] = T.ROAD;
    tiles[at(k, rr)] = tiles[at(k, rr + 1)] = T.ROAD;
  }
  // Freier Platz rund um den Start (auch über Chunk-Grenzen hinweg) – dort kreist die Garagen-Kamera
  const sx = roadColumn(seed, 0), sz = roadRow(seed, 0);
  const isStart = (i, j) => Math.abs(ox + i - sx) < 8 && Math.abs(oz + j - sz) < 8;

  // 2. Wasser: Flüsse im Dschungel, Oasen in der Wüste, zugefrorene Seen (mit Eislöchern) in der Eiswelt
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j);
    if (!isGround(k) || isStart(i, j)) continue;
    const b = tileBiome[k], gx = ox + i, gz = oz + j;
    if (b === BIOME.SAVANNA) {
      if (fbm(seed ^ 0x7777, gx / 8, gz / 8, 2) > 0.78) tiles[k] = T.WATER;   // Wasserloch
    } else if (b === BIOME.JUNGLE) {
      const n = fbm(seed ^ 0x4242, gx / 22, gz / 22, 3);
      if (Math.abs(n - 0.5) < 0.035) tiles[k] = T.WATER;                       // schmale, gewundene Flüsse
      else if (fbm(seed ^ 0x7777, gx / 8, gz / 8, 2) > 0.74) tiles[k] = T.WATER;  // Tümpel
    } else if (b === BIOME.DESERT) {
      if (fbm(seed ^ 0x7777, gx / 9, gz / 9, 2) > 0.76) tiles[k] = T.WATER;    // Oase
    } else if (b === BIOME.ICE) {
      const n = fbm(seed ^ 0x7777, gx / 9, gz / 9, 2);
      if (n > 0.78) tiles[k] = T.WATER;                                         // Eisloch – Vorsicht!
      else if (n > 0.62) tiles[k] = T.ICE;
    }
  }
  const isT = (i, j, type) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && tiles[at(i, j)] === type;
  const nearWater = (i, j) => isT(i - 1, j, T.WATER) || isT(i + 1, j, T.WATER) || isT(i, j - 1, T.WATER) || isT(i, j + 1, T.WATER);

  // 3. Gebäude
  const fits = (i, j, w, d) => {
    if (i < 0 || j < 0 || i + w > CHUNK || j + d > CHUNK) return false;
    for (let a = i; a < i + w; a++) for (let c = j; c < j + d; c++) if (!isGround(at(a, c)) || isStart(a, c)) return false;
    return true;
  };
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j);
    if (!isGround(k) || isStart(i, j)) continue;
    const b = tileBiome[k], cfg = CFG[b];
    if (rand() > cfg.build) continue;
    const style = cfg.styles[Math.floor(rand() * cfg.styles.length)];
    const big = style === 'temple' || style === 'mesa';
    const w = big ? 2 + Math.floor(rand() * 2) : 1 + Math.floor(rand() * 2);
    const d = big ? 2 + Math.floor(rand() * 2) : 1 + Math.floor(rand() * 2);
    if (!fits(i, j, w, d)) continue;
    const floors = 1 + Math.floor(rand() * rand() * cfg.maxFloors);
    const bd = {
      x0: (ox + i) * TILE, z0: (oz + j) * TILE, w: w * TILE, d: d * TILE,
      floors, style, color: cfg.colors[Math.floor(rand() * cfg.colors.length)],
      roof: rand(), side: Math.floor(rand() * 4), seed: rand(),
    };
    const id = solids.length;
    solids.push({ minX: bd.x0 + 0.3, maxX: bd.x0 + bd.w - 0.3, minZ: bd.z0 + 0.3, maxZ: bd.z0 + bd.d - 0.3, kind: 'building' });
    buildings.push(bd);
    for (let a = i; a < i + w; a++) for (let c = j; c < j + d; c++) { tiles[at(a, c)] = T.LOT; solidAt[at(a, c)] = id; }
  }

  // 4. Freie Flächen: Plätze (Stadt), Hindernisse, Palmen am Wasser
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j);
    if (!isGround(k)) continue;
    const b = tileBiome[k], cfg = CFG[b];
    if (rand() < cfg.plaza) { tiles[k] = T.PLAZA; continue; }
    if (isStart(i, j)) continue;
    const shore = nearWater(i, j);
    let chance = cfg.obstChance;
    if (shore && b !== BIOME.ICE) chance = b === BIOME.SAVANNA ? 0.3 : 0.55;   // Ufer sind bewachsen
    if (rand() > chance) continue;
    let kind = pickWeighted(cfg.obst, rand());
    if (shore && b === BIOME.DESERT) kind = 'palm';           // Oase mit Palmen
    if (shore && b === BIOME.SAVANNA) kind = 'acacia';
    const x = (ox + i + 0.5) * TILE + (rand() - 0.5) * 1.4;
    const z = (oz + j + 0.5) * TILE + (rand() - 0.5) * 1.4;
    const r = { rock: 0.9, jungletree: 0.7, bush: 0.8, crystal: 0.7, baobab: 1.0, termite: 0.8, kopje: 1.1 }[kind] ?? 0.5;
    const id = solids.length;
    solids.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, kind });
    trees.push({ x, z, kind, size: 0.85 + rand() * 0.45, rot: rand() });
    solidAt[k] = id;
  }

  // 5. Zerstörbare Kleinteile und Boden-Deko
  const addProp = (kind, x, z, yaw = 0) => props.push({ kind, x, z, yaw, id: `${cx},${cz},p${props.length}` });
  const roadSide = (i, j) => {
    if (tiles[at(i, j)] !== T.WALK) return null;
    if (isT(i + 1, j, T.ROAD)) return [1, 0];
    if (isT(i - 1, j, T.ROAD)) return [-1, 0];
    if (isT(i, j + 1, T.ROAD)) return [0, 1];
    if (isT(i, j - 1, T.ROAD)) return [0, -1];
    return null;
  };
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), t = tiles[k], b = tileBiome[k];
    const x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE;
    const jx = () => (rand() - 0.5) * 2.4;
    const side = isStart(i, j) ? null : roadSide(i, j);
    const free = solidAt[k] < 0 && !isStart(i, j);
    if (b === BIOME.SAVANNA) {
      if (side && rand() < 0.06) addProp('post', x - side[0] * 0.8, z - side[1] * 0.8);
      else if ((t === T.GRASS || t === T.WALK) && free && rand() < 0.14) addProp('tallgrass', x + jx(), z + jx(), rand() * 6);
      if (t === T.GRASS && rand() < 0.35) decor.push({ kind: 'drypatch', x: x + jx(), z: z + jx(), c: rand() });
    } else if (b === BIOME.JUNGLE) {
      if (side && rand() < 0.12) addProp('crate', x - side[0] * 1.0, z - side[1] * 1.0, rand() * 3);
      else if (t === T.GRASS && free && rand() < 0.16) addProp('fern', x + jx(), z + jx(), rand() * 6);
      if (t === T.WATER && rand() < 0.35) decor.push({ kind: 'lily', x: x + jx(), z: z + jx(), c: rand() });
      if (t === T.GRASS && rand() < 0.3) decor.push({ kind: 'flowers', x: x + jx(), z: z + jx(), c: rand() });
    } else if (b === BIOME.DESERT) {
      if (side && rand() < 0.1) addProp('barrel', x - side[0] * 1.1, z - side[1] * 1.1);
      else if (t === T.SAND && free && rand() < 0.07) addProp('cactusS', x + jx(), z + jx());
      if ((t === T.SAND || t === T.WALK) && rand() < 0.35) decor.push({ kind: 'ripple', x: x + jx(), z: z + jx(), c: rand() });
      if (t === T.ROAD && rand() < 0.12) decor.push({ kind: 'sanddrift', x: x + jx() * 0.8, z: z + jx() * 0.8, c: rand() });
    } else if (b === BIOME.ICE) {
      if (side && rand() < 0.08) addProp('iceblock', x - side[0] * 1.1, z - side[1] * 1.1, rand() * 3);
      else if (t === T.SNOW && free && rand() < 0.035) addProp('snowman', x + jx(), z + jx(), rand() * 6);
      if (t === T.ICE && rand() < 0.3) decor.push({ kind: 'crack', x: x + jx(), z: z + jx(), c: rand() });
      if (t === T.WALK && side && rand() < 0.5) decor.push({ kind: 'snowedge', x: x + side[0] * 1.6, z: z + side[1] * 1.6, c: side[0] !== 0 ? 1 : 0 });
    }
  }

  // 6. Münzen
  const coins = [];
  const addCoin = (x, z) => coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
  const nearCross = (k, r) => k >= r - 2 && k <= r + 3;
  for (const vertical of [true, false]) {           // a) Reihen auf dem Mittelstreifen
    if (rand() > (vertical ? 0.7 : 0.5)) continue;
    const k0 = Math.floor(rand() * (CHUNK - 5));
    const cross = vertical ? rr : rc;
    if (nearCross(k0, cross) || nearCross(k0 + 4, cross)) continue;
    const mid = vertical ? (ox + rc + 1) * TILE : (oz + rr + 1) * TILE;
    for (let n = 0; n < 6; n++) {
      const along = (vertical ? oz : ox) * TILE + k0 * TILE + 2 + n * 3;
      if (vertical) addCoin(mid, along); else addCoin(along, mid);
    }
  }
  let risky = 0;                                     // b) riskante Stellen: Gassen und Ufer
  for (let j = 0; j < CHUNK && risky < 4; j++) for (let i = 0; i < CHUNK && risky < 4; i++) {
    const k = at(i, j);
    if ((!isGround(k) && tiles[k] !== T.PLAZA) || solidAt[k] >= 0) continue;
    const alley = (isT(i - 1, j, T.LOT) && isT(i + 1, j, T.LOT)) || (isT(i, j - 1, T.LOT) && isT(i, j + 1, T.LOT));
    const shore = isT(i - 1, j, T.WATER) + isT(i + 1, j, T.WATER) + isT(i, j - 1, T.WATER) + isT(i, j + 1, T.WATER) >= 2;
    if ((alley || shore) && rand() < 0.6) { addCoin((ox + i + 0.5) * TILE, (oz + j + 0.5) * TILE); risky++; }
  }

  return { cx, cz, biome: centerBiome, tiles, tileBiome, solidAt, solids, buildings, trees, props, decor, coins, rc, rr };
}
