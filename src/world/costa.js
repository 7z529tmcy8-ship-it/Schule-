import { hash, mulberry32 } from '../core/rng.js';
import { fbm } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { placeStation, stationAllowed } from './stations.js';

// "Costa Bonita": sonnige Mittelmeerküste (eigener Grundriss, angelehnt an die Stimmung einer südspanischen
// Küstenstadt). Endlos in Ost-West-Richtung, +z = Norden. Von Süd nach Nord (Abstand s zur Küstenlinie, Kacheln):
//   Meer (Grenze) → flaches Wasser mit Schaum → Sandstrand mit Schirmen → Promenade mit Palmen → Küstenboulevard
//   → weiße Stadt mit Kreisverkehren und Golfplätzen → Hügel mit Villen, Serpentinen und Weinhängen → Berge (Grenze).
// Alles rechnerisch aus dem Seed, pro Chunk gleich (deterministisch).

const SEA_DEEP = -3, BEACH = 0, PROM = 4, BLVD = 6, TOWN = 9, HILLS = 64, MOUNT = 112;
const ROW_A = 24, ROW_B = 44;                                   // Querstraßen in der Stadt (Abstand zur Küste)

export const shoreZ = (seed, gx) => -30 + (fbm(seed ^ 0xc057, gx / 90, 0.5, 3) - 0.5) * 24;
// Nord-Süd-Straßen: unregelmäßig verteilt (nicht symmetrisch)
const streetX = (seed, k) => k * 20 + Math.floor((mulberry32(hash(seed ^ 0x5717, k, 3))() - 0.5) * 8);
const hillRow = (seed, gx) => 86 + Math.sin(gx / 23 + seed) * 5;
// Golfplätze und Weinhänge als Zonen
export const golfAt = (seed, gx, s) => s > 14 && s < 60 && fbm(seed ^ 0x601f, gx / 70, s / 70, 2) > 0.58 && Math.abs(gx) > 14;
const vineAt = (seed, gx, s) => s > 68 && s < 106 && fbm(seed ^ 0x71e3, gx / 46, s / 46, 2) > 0.52;

export function costaStart(seed) {
  const gx = 4, gz = shoreZ(seed, gx) + BLVD + 0.5;
  return { x: gx * TILE, z: gz * TILE, yaw: Math.PI / 2 };       // auf dem Boulevard, Blick nach Osten
}

// Was liegt auf einer Kachel? (ohne Gebäude)  → { type, biome, road?, foam?, palm?, round? }
function classify(seed, gx, gz) {
  const s = gz + 0.5 - shoreZ(seed, gx + 0.5);
  if (s < SEA_DEEP) return { type: T.SEA, biome: BIOME.COSTA };
  if (s < BEACH) return { type: T.WATER, biome: BIOME.COSTA, foam: s > -1.2 };
  if (s < PROM) return { type: T.SAND, biome: BIOME.COSTA, beach: true };
  if (s < BLVD) return { type: T.PLAZA, biome: BIOME.COSTA, prom: true };
  if (s < BLVD + 2) return { type: T.ROAD, biome: BIOME.COSTA, road: 'blvd' };
  if (s < TOWN) return { type: T.WALK, biome: BIOME.COSTA };
  if (s >= MOUNT + Math.sin(gx / 13) * 3) return { type: T.LOT, biome: BIOME.COSTA, mountain: true };
  const golf = golfAt(seed, gx, s), vine = vineAt(seed, gx, s);
  // Straßen (im Golfplatz unterbrochen: dort ist die Abkürzung)
  let d = 9;
  const k0 = Math.round(gx / 20);
  for (let k = k0 - 1; k <= k0 + 1; k++) {
    const x = streetX(seed, k);
    if (s < HILLS) d = Math.min(d, Math.abs(gx + 0.5 - x));
    else if (k % 2 === 0 && s < MOUNT - 4) d = Math.min(d, Math.abs(gx + 0.5 - (x + Math.sin(s / 7 + k) * 5)));   // Serpentine
  }
  for (const r of [ROW_A, ROW_B]) d = Math.min(d, Math.abs(s - r));
  if (s > HILLS - 6) d = Math.min(d, Math.abs(s - hillRow(seed, gx)));
  // Kreisverkehre an den Kreuzungen der ersten Querstraße
  for (let k = k0 - 1; k <= k0 + 1; k++) {
    const rr = Math.hypot(gx + 0.5 - streetX(seed, k), s - ROW_A);
    if (rr < 1.5) return { type: T.GRASS, biome: BIOME.COSTA, round: rr < 0.8 };
    if (rr < 3.6 && !golf) return { type: T.ROAD, biome: BIOME.COSTA, road: 'round' };
  }
  if (!golf && d < 1.05) return { type: T.ROAD, biome: vine ? BIOME.VINE : BIOME.COSTA, road: 'street' };
  if (!golf && d < 2.05) return { type: T.WALK, biome: vine ? BIOME.VINE : BIOME.COSTA };
  if (golf) {
    if (fbm(seed ^ 0x9d01, gx / 14, gz / 14, 2) > 0.7) return { type: T.WATER, biome: BIOME.GOLF, pond: true };
    if (fbm(seed ^ 0xb0b0, gx / 6, gz / 6, 2) > 0.66) return { type: T.SAND, biome: BIOME.GOLF, bunker: true };
    return { type: T.GRASS, biome: BIOME.GOLF, golf: true, rough: fbm(seed ^ 0xfa17, gx / 16, gz / 16, 2) < 0.42 };
  }
  if (vine) return { type: T.GRASS, biome: BIOME.VINE, vine: true };
  return { type: T.GRASS, biome: BIOME.COSTA, zone: s < HILLS ? 'town' : 'hill', s };
}

export function generateCostaChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK, ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(seed ^ 0xc0a5, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N), tileBiome2 = new Uint8Array(N), tileMix = new Float32Array(N);
  const solidAt = new Int16Array(N).fill(-1);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [];
  const info = new Array(N);
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = classify(seed, ox + i, oz + j);
    info[k] = c; tiles[k] = c.type; tileBiome[k] = tileBiome2[k] = c.biome;
  }
  const st = costaStart(seed);
  const isStart = (i, j) => Math.hypot((ox + i + 0.5) * TILE - st.x, (oz + j + 0.5) * TILE - st.z) < 22;
  const inC = (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK;
  const free = (i, j) => inC(i, j) && tiles[at(i, j)] === T.GRASS && info[at(i, j)].zone && solidAt[at(i, j)] < 0 && !isStart(i, j);
  const addSolid = (minX, maxX, minZ, maxZ, kind) => { solids.push({ minX, maxX, minZ, maxZ, kind }); return solids.length - 1; };
  const tree = (i, j, kind, r, jit = 1.2) => {
    const x = (ox + i + 0.5) * TILE + (rand() - 0.5) * jit, z = (oz + j + 0.5) * TILE + (rand() - 0.5) * jit;
    solidAt[at(i, j)] = addSolid(x - r, x + r, z - r, z + r, kind);
    trees.push({ x, z, kind, size: 0.85 + rand() * 0.35, rot: rand() });
  };
  const addProp = (kind, x, z, yaw = 0) => props.push({ kind, x, z, yaw, id: `${cx},${cz},p${props.length}` });

  // Meer: Grenze der Karte (fest)
  for (let k = 0; k < N; k++) if (tiles[k] === T.SEA) {
    const i = k % CHUNK, j = (k / CHUNK) | 0;
    solidAt[k] = addSolid((ox + i) * TILE, (ox + i + 1) * TILE, (oz + j) * TILE, (oz + j + 1) * TILE, 'sea');
  }

  // Berge im Norden: Kalkstein-Massive je 4×4-Block (fest), dazwischen keine Lücken
  for (let bj = 0; bj < CHUNK; bj += 4) for (let bi = 0; bi < CHUNK; bi += 4) {
    let n = 0;
    for (let a = 0; a < 4; a++) for (let c = 0; c < 4; c++) if (info[at(bi + a, bj + c)].mountain) n++;
    if (!n) continue;
    const x0 = (ox + bi) * TILE, z0 = (oz + bj) * TILE;
    let zMin = 4;
    for (let c = 0; c < 4; c++) for (let a = 0; a < 4; a++) if (info[at(bi + a, bj + c)].mountain) zMin = Math.min(zMin, c);
    const id = addSolid(x0, x0 + 4 * TILE, z0 + zMin * TILE, z0 + 4 * TILE, 'mountain');
    for (let a = 0; a < 4; a++) for (let c = zMin; c < 4; c++) { tiles[at(bi + a, bj + c)] = T.LOT; solidAt[at(bi + a, bj + c)] = id; }
    buildings.push({ x0, z0: z0 + zMin * TILE, w: 4 * TILE, d: (4 - zMin) * TILE, style: 'sierra', floors: 1, color: 0,
      roof: fbm(seed ^ 0x51e, (ox + bi) / 9, (oz + bj) / 9, 2), side: 0, seed: rand() });
  }

  // Villen am Hang: große Grundstücke (6 × 5 Kacheln) mit Haus hinten, Lagunen-Pool vorn (zum Meer),
  // Kieswegen rundherum und einer Kies-Einfahrt bis zur nächsten Straße (an der Straße breit, mit Torpfeilern).
  // Zwei Haustypen im Wechsel: mediterran (Terrakotta, Arkaden, Turm) und modern (weiße Kuben, Glas).
  const gravel = new Uint8Array(N), pool = new Uint8Array(N);
  const PW = 6, PD = 5;
  // Plan in lokalen Kacheln (a = 0…5 von West nach Ost, c = 0…4 von Süd nach Nord): H Haus, P Pool, G Kies, B Garten
  const PLAN = ['BGHHHG', 'GGHHHG', 'GGGGPG', 'GPPPPG', 'GGPPGB'].reverse();   // Zeile 0 = Süden
  const roadish = (i, j) => inC(i, j) && (tiles[at(i, j)] === T.ROAD || tiles[at(i, j)] === T.WALK);
  const hillFree = (i, j) => free(i, j) && info[at(i, j)].zone === 'hill';
  for (let j = 0; j + PD <= CHUNK; j++) for (let i = 0; i + PW <= CHUNK; i++) {
    if (!hillFree(i, j) || rand() > 0.25) continue;
    let ok = true;
    for (let a = 0; a < PW && ok; a++) for (let c = 0; c < PD && ok; c++) if (!hillFree(i + a, j + c)) ok = false;
    if (!ok) continue;
    // Einfahrt: vom Kiesrand des Grundstücks gerade nach außen bis zur Straße (höchstens 8 Kacheln)
    let best = null;
    const edges = [];
    for (let a = 0; a < PW; a++) edges.push([i + a, j, 0, -1], [i + a, j + PD - 1, 0, 1]);
    for (let c = 0; c < PD; c++) edges.push([i, j + c, -1, 0], [i + PW - 1, j + c, 1, 0]);
    for (const [ei, ej, di, dj] of edges) {
      const path = [];
      for (let n = 1; n <= 8; n++) {
        const pi = ei + di * n, pj = ej + dj * n;
        if (roadish(pi, pj)) { if (!best || path.length < best.path.length) best = { path, di, dj, end: [pi, pj] }; break; }
        if (!hillFree(pi, pj)) break;
        path.push([pi, pj]);
      }
    }
    if (!best) continue;
    const modern = rand() < 0.5, mirror = rand() < 0.5;
    const cell = (a, c) => PLAN[c][mirror ? PW - 1 - a : a];
    const x0 = (ox + i) * TILE, z0 = (oz + j) * TILE;
    // Haus (fest)
    const ha = mirror ? PW - 5 : 2;
    const bd = { x0: (ox + i + ha) * TILE, z0: (oz + j + 3) * TILE, w: 3 * TILE, d: 2 * TILE, style: modern ? 'modvilla' : 'medvilla',
      floors: 2, color: modern ? [0xf7f7f4, 0xf2f2ee, 0xf4f1ea][Math.floor(rand() * 3)] : [0xf3e6cc, 0xf0dcc0, 0xf6ead6][Math.floor(rand() * 3)],
      roof: rand(), side: mirror ? 1 : 0, seed: rand() };
    const hid = addSolid(bd.x0 + 0.5, bd.x0 + bd.w - 0.5, bd.z0 + 0.5, bd.z0 + bd.d - 0.3, 'building');
    buildings.push(bd);
    for (let a = 0; a < PW; a++) for (let c = 0; c < PD; c++) {
      const k = at(i + a, j + c), t = cell(a, c);
      if (t === 'H') { tiles[k] = T.LOT; solidAt[k] = hid; }
      else if (t === 'P') { tiles[k] = T.WATER; pool[k] = 1; }
      else if (t === 'G') { tiles[k] = T.PLAZA; gravel[k] = 1; }
      else tree(i + a, j + c, rand() < 0.5 ? 'palm' : 'cypress', 0.5, 0.6);                     // Gartenecke
    }
    // Liegen und Schirm am Pool
    for (let a = 0; a < PW; a++) if (cell(a, 2) === 'G' && cell(a, 1) === 'P' && rand() < 0.6)
      addProp('lounger', (ox + i + a + 0.5) * TILE, (oz + j + 2 + 0.3) * TILE, 0);
    // Einfahrt aus Kies, an der Straße verbreitert, mit zwei Torpfeilern
    for (const [pi, pj] of best.path) { tiles[at(pi, pj)] = T.PLAZA; gravel[at(pi, pj)] = 1; }
    const [li, lj] = best.path.length ? best.path[best.path.length - 1] : [best.end[0] - best.di, best.end[1] - best.dj];
    for (const s of [-1, 1]) {
      const si = li + (best.dj ? s : 0), sj = lj + (best.di ? s : 0);
      if (hillFree(si, sj)) { tiles[at(si, sj)] = T.PLAZA; gravel[at(si, sj)] = 1; }
    }
    if (best.path.length) {
      const cxm = (ox + li + 0.5) * TILE, czm = (oz + lj + 0.5) * TILE;
      for (const s of [-1, 1]) {
        const px = cxm + (best.dj ? s * 5.6 : -best.di * 1.6), pz = czm + (best.di ? s * 5.6 : -best.dj * 1.6);
        const pk = at(Math.floor(px / TILE) - ox, Math.floor(pz / TILE) - oz);
        if (pk < 0 || pk >= N || solidAt[pk] >= 0) continue;
        solidAt[pk] = addSolid(px - 0.4, px + 0.4, pz - 0.4, pz + 0.4, 'gatepost');
        trees.push({ x: px, z: pz, kind: 'gatepost', size: 1, rot: 0 });
      }
    }
  }

  // Tankstelle (selten, nicht direkt neben einer anderen)
  const stations = [];
  const srand = mulberry32(hash(seed ^ 0x7a5c, cx, cz));
  srand();
  if (stationAllowed(seed, cx, cz, 0.22)) {
    const s = placeStation({ ox, oz, rand: srand, solids, solidAt, buildings, id: `${cx},${cz}`,
      ok: (i, j) => free(i, j) && info[at(i, j)].zone === 'town',
      road: (i, j) => inC(i, j) && (tiles[at(i, j)] === T.ROAD || tiles[at(i, j)] === T.WALK),
      mark: (i, j) => { tiles[at(i, j)] = T.PLAZA; } });
    if (s) stations.push(s);
  }

  // Gebäude: Hotels an der Küste, weiße Häuser in der Stadt (Villen am Hang siehe oben)
  const fits = (i, j, w, d) => { for (let a = i; a < i + w; a++) for (let c = j; c < j + d; c++) if (!free(a, c)) return false; return true; };
  const nearRoad = (i, j, w, d) => {
    for (let a = i - 1; a <= i + w; a++) for (let c = j - 1; c <= j + d; c++) if (inC(a, c) && (tiles[at(a, c)] === T.WALK || tiles[at(a, c)] === T.ROAD)) return true;
    return false;
  };
  const WALLS = [0xf6f4ee, 0xf2eee4, 0xfaf6ea, 0xf3e9d6, 0xf7efe4];
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const c = info[at(i, j)];
    if (!free(i, j)) continue;
    const hill = c.zone === 'hill', hotel = !hill && c.s < 22;
    if (hill || rand() > (hotel ? 0.4 : 0.32)) continue;                                // Hang: nur die großen Villen-Grundstücke
    const style = hotel ? 'hotel' : 'casa';
    const w = style === 'casa' ? 1 + (rand() < 0.4 ? 1 : 0) : 2 + (rand() < 0.4 ? 1 : 0);
    const d = style === 'casa' ? 1 + (rand() < 0.3 ? 1 : 0) : 2;
    if (!fits(i, j, w, d) || !nearRoad(i, j, w, d)) continue;
    const bd = { x0: (ox + i) * TILE, z0: (oz + j) * TILE, w: w * TILE, d: d * TILE, style,
      floors: style === 'hotel' ? 3 + Math.floor(rand() * 4) : 1 + (rand() < 0.4 ? 1 : 0),
      color: WALLS[Math.floor(rand() * WALLS.length)], roof: rand(), side: Math.floor(rand() * 4), seed: rand() };
    const id = addSolid(bd.x0 + 0.3, bd.x0 + bd.w - 0.3, bd.z0 + 0.3, bd.z0 + bd.d - 0.3, 'building');
    buildings.push(bd);
    for (let a = i; a < i + w; a++) for (let cc = j; cc < j + d; cc++) { tiles[at(a, cc)] = T.LOT; solidAt[at(a, cc)] = id; }
  }

  // Bepflanzung, Strand, Promenade, Golf, Weinberge
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE;
    const gx = ox + i;
    if (c.foam) decor.push({ kind: 'foam', x, z, c: rand() });
    if (c.beach && !isStart(i, j)) {
      // Sonnenschirme mit Liegen in Reihen (zerbrechlich)
      if (gx % 3 === 0 && rand() < 0.75) {
        addProp('parasol', x, z, 0);
        addProp('lounger', x + 1.2, z - 0.4, 0);
      }
      continue;
    }
    if (c.prom) {
      if (gx % 3 === 0 && j % 1 === 0 && solidAt[k] < 0 && !isStart(i, j) && (oz + j + 0.5 - shoreZ(seed, gx + 0.5)) > PROM + 1) tree(i, j, 'palm', 0.5, 0.3);
      else if (gx % 3 === 1 && rand() < 0.5) addProp(rand() < 0.5 ? 'bench' : 'lamp', x, z, 0);
      continue;
    }
    if (c.round) { if (solidAt[k] < 0) { solidAt[k] = addSolid(x - 1.6, x + 1.6, z - 1.6, z + 1.6, 'fountain'); trees.push({ x, z, kind: 'fountain', size: 1.1, rot: 0 }); } continue; }
    if (tiles[k] === T.GRASS && c.golf) {
      if (c.rough && rand() < 0.08 && !isStart(i, j)) tree(i, j, 'stonepine', 0.6);
      else if (!c.rough && rand() < 0.012) { decor.push({ kind: 'green', x, z, c: rand() }); addProp('flag', x + 0.6, z + 0.4, 0); }
      else if (!c.rough && rand() < 0.015) addProp('golfcart', x, z, rand() * 6.28);
      if (!c.rough && rand() < 0.05) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });                                     // Münzen locken über die Abkürzung
      continue;
    }
    if (c.vine) { if ((oz + j) % 2 === 0) decor.push({ kind: 'vines', x, z, c: rand() }); continue; }
    if (free(i, j)) {
      const hill = c.zone === 'hill';
      const r = rand();
      if (r < (hill ? 0.07 : 0.06)) tree(i, j, hill ? 'cypress' : (rand() < 0.6 ? 'palm' : 'cypress'), 0.5);
      else if (r < 0.2) decor.push({ kind: 'flowers', x, z, c: rand() });
    }
  }
  // Münzen auf den Straßen
  for (let k = 0; k < N; k++) if (tiles[k] === T.ROAD && rand() < 0.035 && !isStart(k % CHUNK, (k / CHUNK) | 0))
    coins.push({ x: (ox + (k % CHUNK) + 0.5) * TILE, z: (oz + ((k / CHUNK) | 0) + 0.5) * TILE, id: `${cx},${cz},${coins.length}` });
  // Mittelmarkierung des Boulevards
  for (let i = 0; i < CHUNK; i++) for (let j = 0; j < CHUNK; j++) {
    const c = info[at(i, j)];
    if (c.road !== 'blvd' || (ox + i) % 3) continue;
    const zc = (shoreZ(seed, ox + i + 0.5) + BLVD + 1) * TILE;
    if (Math.floor(zc / TILE) === oz + j) decor.push({ kind: 'dash', x: (ox + i + 0.5) * TILE, z: zc, c: 0 });
  }

  return { cx, cz, biome: tileBiome[at(8, 8)], boosts: [], stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, gravel, pool, vLines: [], hLines: [] };
}
