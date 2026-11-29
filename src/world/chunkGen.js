import { hash, mulberry32 } from '../core/rng.js';
import { T, TILE, CHUNK } from './tiles.js';

// Erzeugt die DATEN eines Chunks (Kacheln, Gebäude, Bäume) – noch ohne Grafik.
// Gleicher Seed + gleiche Chunk-Koordinaten → immer derselbe Chunk.
//
// Straßen: Die Lage der Nord-Süd-Straße hängt nur von cx ab, die der Ost-West-Straße nur von cz.
// Dadurch laufen Straßen nahtlos über alle Chunks einer Spalte bzw. Zeile weiter.

export const BUILDING_COLORS = [0xe8d9c4, 0xc9d6df, 0xf2b8a2, 0xa9c2a0, 0xd7c08a, 0xb7b0d6, 0xf3efe6, 0xe5a96f];

export function roadColumn(seed, cx) { return 3 + (hash(seed ^ 0x51ed, cx, 0) % 9); }   // 3 … 11
export function roadRow(seed, cz) { return 3 + (hash(seed ^ 0x2c1b, 0, cz) % 9); }

export function generateChunk(seed, cx, cz) {
  const tiles = new Uint8Array(CHUNK * CHUNK).fill(T.GRASS);
  const solidAt = new Int16Array(CHUNK * CHUNK).fill(-1);   // Index in solids oder −1
  const solids = [];     // Kollisions-Rechtecke in Weltmetern {minX, maxX, minZ, maxZ, kind}
  const buildings = [];  // für die Grafik
  const trees = [];
  const rand = mulberry32(hash(seed, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const ox = cx * CHUNK, oz = cz * CHUNK;   // erste Kachel des Chunks (global)

  // 1. Straßen (2 Kacheln breit) mit Gehweg (je 1 Kachel)
  const rc = roadColumn(seed, cx), rr = roadRow(seed, cz);
  for (let k = 0; k < CHUNK; k++) {
    for (const i of [rc - 1, rc + 2]) if (tiles[at(i, k)] !== T.ROAD) tiles[at(i, k)] = T.WALK;
    for (const j of [rr - 1, rr + 2]) if (tiles[at(k, j)] !== T.ROAD) tiles[at(k, j)] = T.WALK;
    tiles[at(rc, k)] = tiles[at(rc + 1, k)] = T.ROAD;
    tiles[at(k, rr)] = tiles[at(k, rr + 1)] = T.ROAD;
  }

  // 2. Gebäude auf freien Flächen
  const free = (i, j, w, d) => {
    if (i < 0 || j < 0 || i + w > CHUNK || j + d > CHUNK) return false;
    for (let a = i; a < i + w; a++) for (let b = j; b < j + d; b++) if (tiles[at(a, b)] !== T.GRASS) return false;
    return true;
  };
  const isStart = (i, j) => cx === 0 && cz === 0 && Math.abs(i - rc) < 4 && Math.abs(j - rr) < 4;

  for (let j = 0; j < CHUNK; j++) {
    for (let i = 0; i < CHUNK; i++) {
      if (tiles[at(i, j)] !== T.GRASS || isStart(i, j)) continue;
      if (rand() > 0.55) continue;                          // Lücken → Gassen und Parks
      const w = 1 + Math.floor(rand() * 3), d = 1 + Math.floor(rand() * 3);
      if (!free(i, j, w, d)) continue;
      const floors = 1 + Math.floor(rand() * rand() * 7);   // meist niedrig, selten hoch
      const b = {
        x0: (ox + i) * TILE, z0: (oz + j) * TILE, w: w * TILE, d: d * TILE,
        floors, color: BUILDING_COLORS[Math.floor(rand() * BUILDING_COLORS.length)],
        roof: rand(),
      };
      const id = solids.length;
      solids.push({ minX: b.x0 + 0.3, maxX: b.x0 + b.w - 0.3, minZ: b.z0 + 0.3, maxZ: b.z0 + b.d - 0.3, kind: 'building' });
      buildings.push(b);
      for (let a = i; a < i + w; a++) for (let c = j; c < j + d; c++) { tiles[at(a, c)] = T.LOT; solidAt[at(a, c)] = id; }
    }
  }

  // 3. Übrige Wiesen: manchmal gepflasterter Platz, sonst Park mit Bäumen
  for (let j = 0; j < CHUNK; j++) {
    for (let i = 0; i < CHUNK; i++) {
      if (tiles[at(i, j)] !== T.GRASS) continue;
      if (rand() < 0.15) { tiles[at(i, j)] = T.PLAZA; continue; }
      if (isStart(i, j) || rand() > 0.35) continue;
      const x = (ox + i + 0.5) * TILE + (rand() - 0.5) * 1.5;
      const z = (oz + j + 0.5) * TILE + (rand() - 0.5) * 1.5;
      const id = solids.length;
      solids.push({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5, kind: 'tree' });
      trees.push({ x, z, size: 0.8 + rand() * 0.5 });
      solidAt[at(i, j)] = id;
    }
  }

  // 4. Münzen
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
  // b) Riskante Stellen: enge Gassen zwischen zwei Häusern
  let risky = 0;
  const lot = (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && tiles[at(i, j)] === T.LOT;
  for (let j = 0; j < CHUNK && risky < 4; j++) {
    for (let i = 0; i < CHUNK && risky < 4; i++) {
      const t = tiles[at(i, j)];
      if ((t !== T.GRASS && t !== T.PLAZA) || solidAt[at(i, j)] >= 0) continue;
      const alley = (lot(i - 1, j) && lot(i + 1, j)) || (lot(i, j - 1) && lot(i, j + 1));
      if (alley && rand() < 0.6) { addCoin((ox + i + 0.5) * TILE, (oz + j + 0.5) * TILE); risky++; }
    }
  }

  return { cx, cz, tiles, solidAt, solids, buildings, trees, coins, rc, rr };
}
