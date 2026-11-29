import { hash, mulberry32 } from '../core/rng.js';
import { fbm } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';

// Erzeugt die DATEN eines Chunks (Kacheln, Gebäude, Hindernisse, Kleinteile, Münzen) – noch ohne Grafik.
// Gleicher Seed + gleiche Chunk-Koordinaten → immer derselbe Chunk.
//
// Straßen: Die Lage der Nord-Süd-Straße hängt nur von cx ab, die der Ost-West-Straße nur von cz.
// Dadurch laufen Straßen nahtlos über alle Chunks (und alle Gebiete) weiter.

export function roadColumn(seed, cx) { return 3 + (hash(seed ^ 0x51ed, cx, 0) % 9); }   // 3 … 11
export function roadRow(seed, cz) { return 3 + (hash(seed ^ 0x2c1b, 0, cz) % 9); }

// Gebiet eines Chunks aus zwei großflächigen Rauschwerten: "Stadtnähe" und "Temperatur"
export function biomeOf(seed, cx, cz) {
  if (Math.abs(cx) <= 1 && Math.abs(cz) <= 1) return BIOME.CITY;   // Start immer in der Stadt
  const urban = fbm(seed ^ 0x1234, cx / 5, cz / 5, 2);
  if (urban > 0.56) return BIOME.CITY;
  const temp = fbm(seed ^ 0x9876, cx / 6, cz / 6, 2);
  if (temp < 0.38) return BIOME.SNOW;
  if (temp > 0.62) return BIOME.DESERT;
  return BIOME.LAND;
}

// Einstellungen je Gebiet
const B = {
  city: {
    ground: T.GRASS, buildChance: 0.55, maxFloors: 7, plaza: 0.15, obstacle: 'tree', obstacleChance: 0.35,
    colors: [0xe8d9c4, 0xc9d6df, 0xf2b8a2, 0xa9c2a0, 0xd7c08a, 0xb7b0d6, 0xf3efe6, 0xe5a96f], style: 'city', lake: null,
  },
  land: {
    ground: T.GRASS, buildChance: 0.07, maxFloors: 2, plaza: 0, obstacle: 'tree', obstacleChance: 0.22,
    colors: [0xb5442f, 0xf2efe6, 0xa8412c, 0xe9dcc0], style: 'farm', lake: { type: T.WATER, level: 0.7 },
  },
  desert: {
    ground: T.SAND, buildChance: 0.05, maxFloors: 1, plaza: 0, obstacle: 'cactus', obstacleChance: 0.1,
    colors: [0xd9a066, 0xe8c391, 0xc98b55], style: 'adobe', lake: { type: T.WATER, level: 0.8 },
  },
  snow: {
    ground: T.SNOW, buildChance: 0.06, maxFloors: 1, plaza: 0, obstacle: 'pine', obstacleChance: 0.25,
    colors: [0x8b5a2b, 0x7a4b24, 0x9c6a3a], style: 'hut', lake: { type: T.ICE, level: 0.66 },
  },
};

export function generateChunk(seed, cx, cz) {
  const biome = biomeOf(seed, cx, cz);
  const cfg = B[biome];
  const tiles = new Uint8Array(CHUNK * CHUNK).fill(cfg.ground);
  const solidAt = new Int16Array(CHUNK * CHUNK).fill(-1);   // Index in solids oder −1
  const solids = [];     // Kollisions-Rechtecke in Weltmetern {minX, maxX, minZ, maxZ, kind}
  const buildings = [];  // für die Grafik
  const trees = [];      // feste Einzel-Hindernisse: tree | pine | cactus | rock
  const props = [];      // zerstörbare Kleinteile: lamp | hydrant | bench | fence | hay | cactusS | snowman
  const rand = mulberry32(hash(seed, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const ox = cx * CHUNK, oz = cz * CHUNK;   // erste Kachel des Chunks (global)
  const free = t => t === cfg.ground;

  // 1. Straßen (2 Kacheln breit) mit Gehweg (je 1 Kachel)
  const rc = roadColumn(seed, cx), rr = roadRow(seed, cz);
  for (let k = 0; k < CHUNK; k++) {
    for (const i of [rc - 1, rc + 2]) if (tiles[at(i, k)] !== T.ROAD) tiles[at(i, k)] = T.WALK;
    for (const j of [rr - 1, rr + 2]) if (tiles[at(k, j)] !== T.ROAD) tiles[at(k, j)] = T.WALK;
    tiles[at(rc, k)] = tiles[at(rc + 1, k)] = T.ROAD;
    tiles[at(k, rr)] = tiles[at(k, rr + 1)] = T.ROAD;
  }
  const isStart = (i, j) => cx === 0 && cz === 0 && Math.abs(i - rc) < 4 && Math.abs(j - rr) < 4;

  // 2. Seen (Wasser oder Eis) – feines Rauschen, nie auf Straßen
  if (cfg.lake) {
    for (let j = 0; j < CHUNK; j++) {
      for (let i = 0; i < CHUNK; i++) {
        if (!free(tiles[at(i, j)])) continue;
        const n = fbm(seed ^ 0x7777, (ox + i) / 7, (oz + j) / 7, 2);
        if (n > cfg.lake.level) tiles[at(i, j)] = cfg.lake.type;
      }
    }
  }

  // 3. Gebäude auf freien Flächen
  const fits = (i, j, w, d) => {
    if (i < 0 || j < 0 || i + w > CHUNK || j + d > CHUNK) return false;
    for (let a = i; a < i + w; a++) for (let b = j; b < j + d; b++) if (!free(tiles[at(a, b)])) return false;
    return true;
  };
  for (let j = 0; j < CHUNK; j++) {
    for (let i = 0; i < CHUNK; i++) {
      if (!free(tiles[at(i, j)]) || isStart(i, j)) continue;
      if (rand() > cfg.buildChance) continue;
      const w = 1 + Math.floor(rand() * 3), d = 1 + Math.floor(rand() * 3);
      if (!fits(i, j, w, d)) continue;
      const floors = 1 + Math.floor(rand() * rand() * cfg.maxFloors);
      const b = {
        x0: (ox + i) * TILE, z0: (oz + j) * TILE, w: w * TILE, d: d * TILE,
        floors, color: cfg.colors[Math.floor(rand() * cfg.colors.length)], style: cfg.style,
        roof: rand(),
      };
      const id = solids.length;
      solids.push({ minX: b.x0 + 0.3, maxX: b.x0 + b.w - 0.3, minZ: b.z0 + 0.3, maxZ: b.z0 + b.d - 0.3, kind: 'building' });
      buildings.push(b);
      for (let a = i; a < i + w; a++) for (let c = j; c < j + d; c++) { tiles[at(a, c)] = T.LOT; solidAt[at(a, c)] = id; }
    }
  }

  // 4. Freie Flächen: Plätze (Stadt), feste Hindernisse (Bäume, Tannen, Kakteen, Felsen)
  for (let j = 0; j < CHUNK; j++) {
    for (let i = 0; i < CHUNK; i++) {
      if (!free(tiles[at(i, j)])) continue;
      if (rand() < cfg.plaza) { tiles[at(i, j)] = T.PLAZA; continue; }
      if (isStart(i, j) || rand() > cfg.obstacleChance) continue;
      let kind = cfg.obstacle;
      if (biome === BIOME.DESERT && rand() < 0.45) kind = 'rock';
      const x = (ox + i + 0.5) * TILE + (rand() - 0.5) * 1.5;
      const z = (oz + j + 0.5) * TILE + (rand() - 0.5) * 1.5;
      const r = kind === 'rock' ? 0.9 : 0.5;
      const id = solids.length;
      solids.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, kind });
      trees.push({ x, z, kind, size: 0.8 + rand() * 0.5 });
      solidAt[at(i, j)] = id;
    }
  }

  // 5. Zerstörbare Kleinteile
  const addProp = (kind, x, z, yaw = 0) => props.push({ kind, x, z, yaw, id: `${cx},${cz},p${props.length}` });
  const walkSide = (i, j) => {   // Richtung zur Straße für einen Gehweg (oder null)
    if (tiles[at(i, j)] !== T.WALK) return null;
    if (i + 1 < CHUNK && tiles[at(i + 1, j)] === T.ROAD) return [1, 0];
    if (i > 0 && tiles[at(i - 1, j)] === T.ROAD) return [-1, 0];
    if (j + 1 < CHUNK && tiles[at(i, j + 1)] === T.ROAD) return [0, 1];
    if (j > 0 && tiles[at(i, j - 1)] === T.ROAD) return [0, -1];
    return null;
  };
  for (let j = 0; j < CHUNK; j++) {
    for (let i = 0; i < CHUNK; i++) {
      const t = tiles[at(i, j)];
      const x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE;
      const side = walkSide(i, j);
      if (biome === BIOME.CITY && side) {
        const r = rand();
        // Laternen an der Bordsteinkante, Hydranten, Bänke weiter innen
        if (r < 0.28) addProp('lamp', x + side[0] * 1.4, z + side[1] * 1.4, Math.atan2(side[0], side[1]));
        else if (r < 0.34) addProp('hydrant', x + side[0] * 1.2, z + side[1] * 1.2);
        else if (r < 0.40) addProp('bench', x - side[0] * 1.0, z - side[1] * 1.0, Math.atan2(side[0], side[1]));
      } else if (biome === BIOME.LAND) {
        if (t === T.GRASS) {
          // Zäune entlang der Straße
          const nearWalk = (i + 1 < CHUNK && tiles[at(i + 1, j)] === T.WALK) || (i > 0 && tiles[at(i - 1, j)] === T.WALK);
          const nearWalkZ = (j + 1 < CHUNK && tiles[at(i, j + 1)] === T.WALK) || (j > 0 && tiles[at(i, j - 1)] === T.WALK);
          if ((nearWalk || nearWalkZ) && solidAt[at(i, j)] < 0 && rand() < 0.5) addProp('fence', x, z, nearWalk ? 0 : Math.PI / 2);
          else if (solidAt[at(i, j)] < 0 && rand() < 0.04) addProp('hay', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2);
        }
      } else if (biome === BIOME.DESERT) {
        if (t === T.SAND && solidAt[at(i, j)] < 0 && rand() < 0.07) addProp('cactusS', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2);
      } else if (biome === BIOME.SNOW) {
        if (t === T.SNOW && solidAt[at(i, j)] < 0 && rand() < 0.035) addProp('snowman', x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, rand() * 6);
      }
    }
  }

  // 6. Münzen
  const coins = [];
  const addCoin = (x, z) => coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
  const nearCross = (k, r) => k >= r - 2 && k <= r + 3;
  // a) Reihen auf dem Mittelstreifen (nicht auf Kreuzungen)
  for (const vertical of [true, false]) {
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
  // b) Riskante Stellen: enge Gassen zwischen zwei Häusern, Inseln am Wasser
  let risky = 0;
  const is = (i, j, type) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && tiles[at(i, j)] === type;
  for (let j = 0; j < CHUNK && risky < 4; j++) {
    for (let i = 0; i < CHUNK && risky < 4; i++) {
      const t = tiles[at(i, j)];
      if ((t !== cfg.ground && t !== T.PLAZA) || solidAt[at(i, j)] >= 0) continue;
      const alley = (is(i - 1, j, T.LOT) && is(i + 1, j, T.LOT)) || (is(i, j - 1, T.LOT) && is(i, j + 1, T.LOT));
      const shore = is(i - 1, j, T.WATER) + is(i + 1, j, T.WATER) + is(i, j - 1, T.WATER) + is(i, j + 1, T.WATER) >= 2;
      if ((alley || shore) && rand() < 0.6) { addCoin((ox + i + 0.5) * TILE, (oz + j + 0.5) * TILE); risky++; }
    }
  }

  return { cx, cz, biome, tiles, solidAt, solids, buildings, trees, props, coins, rc, rr };
}
