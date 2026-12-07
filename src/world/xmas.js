import { hash, mulberry32 } from '../core/rng.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { placeStation } from './stations.js';

// "Frostheim": verschneites Weihnachtsdorf (eigener Grundriss). Straßenraster aus festgefahrenem Schnee,
// zentraler Marktplatz mit riesigem geschmücktem Weihnachtsbaum und Buden, Lebkuchenhäuser in den Blöcken,
// drumherum Tannenwald, ein zugefrorener Teich und Deko (Schneemänner, Geschenke, Zuckerstangen, Laternen).
// 1 Kachel = 4 m, +z = Norden. Alles pro Chunk deterministisch.

const CELL = 18;                 // Rasterweite (Straße an jeder Zellgrenze)
const ROAD_W = 4;                // Straßenbreite in Kacheln (breite Dorfstraßen)
const PLAZA = 13;                // halbe Marktplatz-Kante (Kacheln)
const VILLAGE = 72;              // bis hier Dorf (Häuser), außerhalb Tannenwald (Kacheln)
const POND = { cx: 56, cz: -40, r: 18 };   // zugefrorener Teich

const inRoad = g => ((g % CELL) + CELL) % CELL < ROAD_W;

function classify(gx, gz) {
  const x = gx + 0.5, z = gz + 0.5;
  if (Math.abs(x) < PLAZA && Math.abs(z) < PLAZA) return { kind: 'plaza', type: T.PLAZA };
  if (Math.hypot(x - POND.cx, z - POND.cz) < POND.r) return { kind: 'pond', type: T.ICE };
  if (inRoad(gx) || inRoad(gz)) return { kind: 'road', type: T.ROAD, ns: inRoad(gx) };
  const dist = Math.max(Math.abs(x), Math.abs(z));
  return { kind: dist < VILLAGE ? 'yard' : 'forest', type: T.SNOW };
}

export function xmasStart() { return { x: 0, z: -(PLAZA - 3) * TILE, yaw: 0 }; }   // im Marktplatz, Blick nach Norden zum Baum

const HOUSE_COLORS = [0xb5542f, 0x2f6b4a, 0x9a3550, 0x3a5a86, 0xb08030, 0x6a3f86];

export function generateXmasChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK, ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(seed ^ 0xc0c0a, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N).fill(BIOME.XMAS), tileBiome2 = new Uint8Array(N).fill(BIOME.XMAS);
  const tileMix = new Float32Array(N), solidAt = new Int16Array(N).fill(-1), paint = new Uint32Array(N);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [], ramps = [], boosts = [];
  const info = new Array(N);
  const X0 = ox * TILE, Z0 = oz * TILE, X1 = (ox + CHUNK) * TILE, Z1 = (oz + CHUNK) * TILE;
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = classify(ox + i, oz + j), par = (ox + i + oz + j) & 1;
    info[k] = c; tiles[k] = c.type;
    if (c.kind === 'road') paint[k] = par ? 0xccd6e2 : 0xc4cedb;
    else if (c.kind === 'plaza') paint[k] = par ? 0xd0c3b0 : 0xc8bba8;
    else if (c.kind === 'pond') paint[k] = par ? 0xcfeefb : 0xc2e6f6;
  }
  const st = xmasStart();
  const isStart = (i, j) => Math.hypot((ox + i + 0.5) * TILE - st.x, (oz + j + 0.5) * TILE - st.z) < 14;
  const addSolid = (minX, maxX, minZ, maxZ, kind) => {
    const id = solids.length; solids.push({ minX, maxX, minZ, maxZ, kind });
    for (let j = Math.max(0, Math.floor(minZ / TILE) - oz); j <= Math.min(CHUNK - 1, Math.floor((maxZ - 0.01) / TILE) - oz); j++)
      for (let i = Math.max(0, Math.floor(minX / TILE) - ox); i <= Math.min(CHUNK - 1, Math.floor((maxX - 0.01) / TILE) - ox); i++)
        if (solidAt[at(i, j)] < 0) solidAt[at(i, j)] = id;
    return id;
  };
  const touches = (minX, maxX, minZ, maxZ) => maxX > X0 && minX < X1 && maxZ > Z0 && minZ < Z1;
  const clipOf = r => ({ x0: Math.max(r.x0 * TILE, X0), z0: Math.max(r.z0 * TILE, Z0), x1: Math.min(r.x1 * TILE, X1), z1: Math.min(r.z1 * TILE, Z1) });
  const own = (x, z) => x >= X0 && x < X1 && z >= Z0 && z < Z1;

  // ---- Lebkuchenhäuser: je Block eins, mittig gesetzt, nicht im Marktplatz/Teich
  const minCell = Math.floor((ox - 4) / CELL), maxCell = Math.floor((ox + CHUNK + 4) / CELL);
  const minCellZ = Math.floor((oz - 4) / CELL), maxCellZ = Math.floor((oz + CHUNK + 4) / CELL);
  for (let a = minCell; a <= maxCell; a++) for (let b = minCellZ; b <= maxCellZ; b++) {
    const r = mulberry32(hash(seed ^ 0x4ee7, a, b));
    const centerGX = a * CELL + CELL / 2, centerGZ = b * CELL + CELL / 2;
    const dist = Math.max(Math.abs(centerGX), Math.abs(centerGZ));
    if (dist < PLAZA + CELL || dist >= VILLAGE) continue;          // Marktplatz-Umfeld + Wald frei lassen
    if (Math.hypot(centerGX - POND.cx, centerGZ - POND.cz) < POND.r + 6) continue;
    if (r() > 0.78) continue;                                       // locker besiedelt
    const w = 6 + Math.floor(r() * 2), d = 5, offi = ROAD_W + 1 + Math.floor(r() * 2), offj = ROAD_W + 1 + Math.floor(r() * 2);
    const gx0 = a * CELL + offi, gz0 = b * CELL + offj;
    const mx0 = gx0 * TILE, mx1 = (gx0 + w) * TILE, mz0 = gz0 * TILE, mz1 = (gz0 + d) * TILE;
    if (!touches(mx0, mx1, mz0, mz1)) continue;
    addSolid(mx0 + 0.3, mx1 - 0.3, mz0 + 0.3, mz1 - 0.3, 'building');
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) { const gx = ox + i, gz = oz + j; if (gx >= gx0 && gx < gx0 + w && gz >= gz0 && gz < gz0 + d) tiles[at(i, j)] = T.LOT; }
    buildings.push({ style: 'lebkuchen', x0: mx0, z0: mz0, w: mx1 - mx0, d: mz1 - mz0, h: 4.5, color: HOUSE_COLORS[(((a * 7 + b * 13) % HOUSE_COLORS.length) + HOUSE_COLORS.length) % HOUSE_COLORS.length], clip: clipOf({ x0: gx0, z0: gz0, x1: gx0 + w, z1: gz0 + d }), seed: r(), floors: 1, roof: 0, side: 0 });
  }

  // ---- Marktplatz-Mitte: riesiger Weihnachtsbaum + Budenring + Laternen (Objekte gehören dem Chunk am Ursprung)
  if (own(0, 0)) { addSolid(-2.6, 2.6, -2.6, 2.6, 'tree'); trees.push({ x: 0, z: 0, kind: 'bigtree', size: 1, rot: 0 }); }
  const BUDE = [[-8, 6], [0, 9], [8, 6], [-9, -3], [9, -3], [-5, -8], [5, -8]];
  for (const [gx, gz] of BUDE) { const x = gx * TILE, z = gz * TILE; if (!own(x, z)) continue; addSolid(x - 1.6, x + 1.6, z - 1.2, z + 1.2, 'bude'); trees.push({ x, z, kind: 'bude', size: 1, rot: (gx + gz) & 3 }); }
  for (const [gx, gz] of [[-11, 11], [11, 11], [-11, -11], [11, -11]]) { const x = gx * TILE, z = gz * TILE; if (own(x, z)) trees.push({ x, z, kind: 'lantern', size: 1.3, rot: 0 }); }

  // ---- Glühwein-Stand (Reparatur) am Marktplatzrand
  const stations = [];
  const fuel = { x0: -11, z0: -6, x1: -6, z1: -1 };
  if (touches(fuel.x0 * TILE, fuel.x1 * TILE, fuel.z0 * TILE, fuel.z1 * TILE)) {
    const srand = mulberry32(hash(seed ^ 0xf0e9, cx, cz));
    const s = placeStation({ ox, oz, rand: srand, solids, solidAt, buildings, id: `${cx},${cz}`,
      ok: (i, j) => { const gx = ox + i, gz = oz + j; return gx >= fuel.x0 && gx < fuel.x1 && gz >= fuel.z0 && gz < fuel.z1 && solidAt[at(i, j)] < 0; },
      road: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && tiles[at(i, j)] === T.ROAD,
      mark: () => {} });
    if (s) stations.push(s);
  }

  // ---- Deko, Wald, Teich, Kleinteile
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], gx = ox + i, gz = oz + j, x = (gx + 0.5) * TILE, z = (gz + 0.5) * TILE;
    if (solidAt[k] >= 0 && tiles[k] === T.LOT) continue;
    switch (c.kind) {
      case 'road':
        if (rand() < 0.02) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        if ((((gx % CELL) + CELL) % CELL === 0) && (((gz % CELL) + CELL) % CELL) % 5 === 0) trees.push({ x, z, kind: 'lantern', size: 1, rot: 0 });   // Laternen an Kreuzungen
        break;
      case 'plaza':
        if (rand() < 0.03) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        else if (rand() < 0.01) trees.push({ x, z, kind: 'gift', size: 1, rot: rand() });
        break;
      case 'pond':
        if (rand() < 0.03) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'yard': {
        const r = rand();
        if (isStart(i, j)) break;
        if (r < 0.1) { addSolid(x - 0.7, x + 0.7, z - 0.7, z + 0.7, 'tree'); trees.push({ x, z, kind: 'xmastree', size: 0.9 + rand() * 0.5, rot: rand() }); }
        else if (r < 0.14) trees.push({ x, z, kind: 'snowman', size: 1, rot: rand() });
        else if (r < 0.18) trees.push({ x, z, kind: 'gift', size: 1, rot: rand() });
        else if (r < 0.21) trees.push({ x, z, kind: 'candycane', size: 1, rot: rand() });
        break;
      }
      case 'forest':
        if (rand() < 0.42 && !isStart(i, j)) { addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 'tree'); trees.push({ x, z, kind: rand() < 0.25 ? 'xmastree' : 'pine', size: 1.0 + rand() * 0.6, rot: rand() }); }
        else if (rand() < 0.02) trees.push({ x, z, kind: 'snowman', size: 1, rot: rand() });
        break;
    }
  }

  // ---- Turbo-Streifen + Stunt-Rampen auf geraden Straßen
  const br = mulberry32(hash(seed ^ 0xb005, cx, cz));
  const rr = mulberry32(hash(seed ^ 0x7a2b, cx, cz));
  for (const [arr, chance, make] of [[boosts, 0.16, (x, z, ns) => ({ x, z, yaw: ns ? 0 : Math.PI / 2 })], [ramps, 0.28, (x, z, ns) => ({ x, z, yaw: ns ? 0 : Math.PI / 2 })]]) {
    const r = arr === boosts ? br : rr;
    if (r() >= chance) continue;
    for (let t = 0; t < 8 && !arr.length; t++) {
      const i = 2 + Math.floor(r() * 12), j = 2 + Math.floor(r() * 12), kk = at(i, j);
      if (tiles[kk] !== T.ROAD || solidAt[kk] >= 0 || isStart(i, j)) continue;
      const ns = info[kk].ns;
      const straight = ns ? (tiles[at(i, j - 1)] === T.ROAD && tiles[at(i, j + 1)] === T.ROAD) : (tiles[at(i - 1, j)] === T.ROAD && tiles[at(i + 1, j)] === T.ROAD);
      if (!straight) continue;
      arr.push(make((ox + i + 0.5) * TILE, (oz + j + 0.5) * TILE, ns));
    }
  }

  return { cx, cz, biome: BIOME.XMAS, boosts, ramps, stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, paint, vLines: [], hLines: [] };
}
