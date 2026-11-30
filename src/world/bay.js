import { hash, mulberry32 } from '../core/rng.js';
import { fbm } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';

// "Mangrovenbucht": subtropische Bucht- und Sumpflandschaft an einer Golfküste – reine Natur, keine Häuser,
// keine Tankstellen, kein Wetter. Endlos in alle Richtungen, eigener Grundriss.
// Fast nichts beschädigt das Auto: Pflanzen sind zerbrechliche Kleinteile, alles Wasser ist flach (bremst nur),
// feste Hindernisse sind nur vereinzelte große Sumpfzypressen und Kiefern. Tiere sind reine Deko.
//   Bucht (flaches, türkisgrünes Wasser mit Seegras und Austernbänken) · Barriere-Inseln (weißer Strand, Dünen)
//   · Mangrovenufer · Zypressensumpf (dunkles Wasser, Matsch, Moos) · Sägegras-Marsch mit Bächen
//   · Palmetto-Busch auf Sand · kristallblaue Quelltöpfe · Wege: Dämme über die Bucht, Holzstege, Sandpisten

const land = (seed, gx, gz) => fbm(seed ^ 0xba1, gx / 130, gz / 130, 4);                 // < 0,48 = Bucht
const zone = (seed, gx, gz) => fbm(seed ^ 0x2e7, gx / 70, gz / 70, 2);                  // Art des Landes
const islandRidge = (seed, gx, gz) => Math.abs(fbm(seed ^ 0x51a, gx / 140, gz / 40, 2) - 0.5);   // lange Inseln (Ost-West)
const CW = 96;                                                                          // Abstand der Dämme
const causewayX = (seed, k) => k * CW + (mulberry32(hash(seed ^ 0xca5e, k, 1))() - 0.5) * 30;
const causewayZ = (seed, k) => k * CW + 48 + (mulberry32(hash(seed ^ 0xca5e, k, 2))() - 0.5) * 30;
const TS = 56;                                                                           // Abstand der Sandpisten (weit, damit es Natur bleibt)
const trailX = (seed, f, gz) => f * TS + 28 + Math.sin(gz / 23 + f * 1.7) * 8;
const trailZ = (seed, f, gx) => f * TS + Math.sin(gx / 27 + f * 2.3) * 8;

export function bayStart(seed) { return { x: (causewayX(seed, 0) + 0.5) * TILE, z: 4 * TILE, yaw: 0 }; }

// Kachel ohne Wege → { type, biome, kind }
function base(seed, gx, gz) {
  const l = land(seed, gx, gz);
  if (l < 0.48) {
    if (l < 0.42 && islandRidge(seed, gx, gz) < 0.035) return { type: T.SAND, biome: BIOME.GULF, kind: 'beach' };      // Barriere-Insel
    if (l < 0.42 && islandRidge(seed, gx, gz) < 0.05) return { type: T.SAND, biome: BIOME.GULF, kind: 'dune' };
    return { type: T.WATER, biome: BIOME.GULF, kind: l < 0.43 ? 'bay' : 'shallows' };
  }
  if (l < 0.515) return { type: T.GRASS, biome: BIOME.SWAMP, kind: 'mangrove' };          // Mangrovenufer (Matsch)
  // Quelltöpfe: kreisrund, kristallblau
  const sx = Math.round(gx / 40), sz = Math.round(gz / 40), sr = mulberry32(hash(seed ^ 0x5b1, sx, sz));
  if (sr() < 0.25) {
    const cx = sx * 40 + (sr() - 0.5) * 20, cz = sz * 40 + (sr() - 0.5) * 20, r = 2.2 + sr() * 1.6;
    const d = Math.hypot(gx + 0.5 - cx, gz + 0.5 - cz);
    if (d < r) return { type: T.WATER, biome: BIOME.GULF, kind: 'spring' };
    if (d < r + 1) return { type: T.SAND, biome: BIOME.GULF, kind: 'springbank' };
  }
  const z = zone(seed, gx, gz);
  if (z < 0.42) {                                                                       // Zypressensumpf
    const wet = fbm(seed ^ 0x77ee, gx / 9, gz / 9, 2);
    return wet > 0.55 ? { type: T.WATER, biome: BIOME.SWAMP, kind: 'swampwater' } : { type: T.GRASS, biome: BIOME.SWAMP, kind: 'swamp' };
  }
  if (z < 0.58) {                                                                       // Sägegras-Marsch mit Bächen
    if (Math.abs(fbm(seed ^ 0x4cc, gx / 30, gz / 30, 3) - 0.5) < 0.02) return { type: T.WATER, biome: BIOME.GULF, kind: 'creek' };
    return { type: T.GRASS, biome: BIOME.GULF, kind: 'marsh' };
  }
  return { type: T.SAND, biome: BIOME.GULF, kind: 'scrub' };                           // Palmetto-Busch
}

function classify(seed, gx, gz) {
  const b = base(seed, gx, gz), px = gx + 0.5, pz = gz + 0.5;
  // Dämme: lange gerade Straßen quer über alles (über Wasser als Damm mit Randsteinen)
  const kx = Math.round((px) / CW), kz = Math.round((pz - 48) / CW);
  for (let k = kx - 1; k <= kx + 1; k++) { const d = Math.abs(px - causewayX(seed, k)); if (d < 1.05) return { ...b, type: T.ROAD, way: 'causeway', over: b.type === T.WATER, ns: true, d }; }
  for (let k = kz - 1; k <= kz + 1; k++) { const d = Math.abs(pz - causewayZ(seed, k)); if (d < 1.05) return { ...b, type: T.ROAD, way: 'causeway', over: b.type === T.WATER, ns: false, d }; }
  if (b.type === T.WATER && b.biome === BIOME.GULF && b.kind !== 'creek') return b;       // Pisten enden am Wasser der Bucht
  // Sandpisten über Land; im Sumpf werden sie zu Holzstegen
  let d = 9;
  const fx = Math.floor(px / TS), fz = Math.floor(pz / TS);
  for (let f = fx - 1; f <= fx + 1; f++) d = Math.min(d, Math.abs(px - trailX(seed, f, pz)));
  for (let f = fz - 1; f <= fz + 1; f++) d = Math.min(d, Math.abs(pz - trailZ(seed, f, px)));
  if (d < 0.8) return b.biome === BIOME.SWAMP ? { ...b, type: T.PLAZA, way: 'boardwalk' } : { ...b, type: T.ROAD, way: 'trail' };
  return b;
}

export function generateBayChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK, ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(seed ^ 0xbab, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N), tileBiome2 = new Uint8Array(N), tileMix = new Float32Array(N);
  const solidAt = new Int16Array(N).fill(-1), paint = new Uint32Array(N);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [];
  const info = new Array(N);
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = classify(seed, ox + i, oz + j);
    info[k] = c; tiles[k] = c.type; tileBiome[k] = tileBiome2[k] = c.biome;
    const par = (ox + i + oz + j) & 1;
    if (c.way === 'causeway') paint[k] = c.over ? (par ? 0x9a9c9e : 0x949698) : (par ? 0x8f8a80 : 0x89847a);
    else if (c.way === 'boardwalk') paint[k] = par ? 0x8a6440 : 0x83603c;
    else if (c.kind === 'beach') paint[k] = par ? 0xf6f1e2 : 0xf1ecdc;
    else if (c.kind === 'dune') paint[k] = par ? 0xe9dfc2 : 0xe3d9bb;
    else if (c.kind === 'bay') paint[k] = par ? 0x2f9fa8 : 0x2d99a2;
    else if (c.kind === 'spring') paint[k] = par ? 0x2fc4e8 : 0x2cbde0;
    else if (c.kind === 'swampwater') paint[k] = par ? 0x3d4a32 : 0x3a472f;
  }
  const st = bayStart(seed);
  const isStart = (i, j) => Math.hypot((ox + i + 0.5) * TILE - st.x, (oz + j + 0.5) * TILE - st.z) < 18;
  const addProp = (kind, x, z, yaw = 0) => props.push({ kind, x, z, yaw, id: `${cx},${cz},p${props.length}` });
  const jit = () => (rand() - 0.5) * 2.6;
  const bigTree = (x, z, kind, r) => {                                                 // wenige feste Hindernisse
    const i = Math.floor(x / TILE) - ox, j = Math.floor(z / TILE) - oz, k = at(i, j);
    if (solidAt[k] >= 0) return;
    solidAt[k] = solids.length; solids.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, kind });
    trees.push({ x, z, kind, size: 0.9 + rand() * 0.35, rot: rand() });
  };
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE;
    if (isStart(i, j)) continue;
    if (c.way === 'causeway') {
      if (c.over && c.d > 0.55) decor.push({ kind: 'curb', x, z, c: c.ns ? 1 : 0 });   // Randsteine des Damms
      if (c.d < 0.3 && ((c.ns ? oz + j : ox + i) % 3 === 0)) decor.push({ kind: 'dash', x, z, c: 0 });
      if (rand() < 0.03) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
      if (c.over && c.d > 0.55 && (c.ns ? oz + j : ox + i) % 9 === 0) decor.push({ kind: 'pelican', x: x + (c.ns ? (c.d > 0 ? 2.2 : -2.2) : 0), z: z + (c.ns ? 0 : 2.2), c: rand() });
      continue;
    }
    if (c.way === 'boardwalk') { decor.push({ kind: 'planks', x, z, c: 0 }); if (rand() < 0.05) coins.push({ x, z, id: `${cx},${cz},${coins.length}` }); continue; }
    if (c.way === 'trail') { if (rand() < 0.025) coins.push({ x, z, id: `${cx},${cz},${coins.length}` }); continue; }
    switch (c.kind) {
      case 'bay':
        if (rand() < 0.05) decor.push({ kind: 'seagrass', x: x + jit(), z: z + jit(), c: rand() });
        else if (rand() < 0.008) decor.push({ kind: 'manatee', x, z, c: rand() });
        break;
      case 'shallows':
        if (rand() < 0.12) decor.push({ kind: 'seagrass', x: x + jit(), z: z + jit(), c: rand() });
        if (rand() < 0.04) decor.push({ kind: 'oyster', x: x + jit(), z: z + jit(), c: rand() });
        if (rand() < 0.012) decor.push({ kind: 'heron', x: x + jit(), z: z + jit(), c: rand() });
        break;
      case 'beach':
        if (rand() < 0.03) decor.push({ kind: 'shells', x: x + jit(), z: z + jit(), c: rand() });
        if (rand() < 0.04) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });   // langer, schneller Strand
        break;
      case 'dune':
        if (rand() < 0.35) addProp('seaoats', x + jit(), z + jit(), rand() * 6);
        break;
      case 'mangrove':
        if (rand() < 0.45) addProp('mangrove', x + jit(), z + jit(), rand() * 6);
        break;
      case 'swamp':
        if (rand() < 0.03) bigTree(x + jit() * 0.5, z + jit() * 0.5, 'baldcypress', 0.7);
        else if (rand() < 0.25) decor.push({ kind: 'knees', x: x + jit(), z: z + jit(), c: rand() });
        else if (rand() < 0.15) addProp('fern', x + jit(), z + jit(), rand() * 6);
        break;
      case 'swampwater':
        if (rand() < 0.02) bigTree(x, z, 'baldcypress', 0.7);
        else if (rand() < 0.2) decor.push({ kind: 'knees', x: x + jit(), z: z + jit(), c: rand() });
        else if (rand() < 0.04) decor.push({ kind: 'gator', x: x + jit(), z: z + jit(), c: rand() });
        else if (rand() < 0.1) decor.push({ kind: 'lily', x: x + jit(), z: z + jit(), c: rand() });
        break;
      case 'creek':
        if (rand() < 0.05) decor.push({ kind: 'gator', x, z, c: rand() });
        break;
      case 'marsh':
        if (rand() < 0.22) addProp('sawgrass', x + jit(), z + jit(), rand() * 6);
        if (rand() < 0.01) decor.push({ kind: 'heron', x: x + jit(), z: z + jit(), c: rand() });
        break;
      case 'scrub':
        if (rand() < 0.012) bigTree(x + jit() * 0.5, z + jit() * 0.5, 'slashpine', 0.55);
        else if (rand() < 0.3) addProp('palmetto', x + jit(), z + jit(), rand() * 6);
        else if (rand() < 0.04) addProp('tallgrass', x + jit(), z + jit(), rand() * 6);
        break;
      case 'springbank':
        if (rand() < 0.2) addProp('fern', x + jit(), z + jit(), rand() * 6);
        break;
    }
  }
  return { cx, cz, biome: tileBiome[at(8, 8)], boosts: [], stations: [], tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, paint, vLines: [], hLines: [] };
}
