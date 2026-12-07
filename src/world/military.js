import { hash, mulberry32 } from '../core/rng.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { placeStation } from './stations.js';

// "Sperrzone 7": riesiges militärisches Sperrgebiet mit Luftwaffenbasis (eigener Grundriss, kein Nachbau).
// Koordinaten in Kacheln (1 Kachel = 4 m), +x = Osten, +z = Norden. Die Basis liegt um den Ursprung,
// drumherum endloses Umland (Nadelwälder, Felder, Landstraßen, Perimeterstraße, Militärhighway, Berge).
// Grundsatz: nur echte Hindernisse sind fest (Gebäude, Zaun, Mauern, Schranken, Panzer/Türme, Masten).
// Startbahnen, Vorfeld und Straßen sind durchgehend befahrbar; die Routen sind verbunden.

const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
const inR = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;

// ---- Basis (eingezäunt)
const BASE = R(-220, 30, 220, 162);
const RUNWAY = R(-200, 92, 200, 106);                                    // lange Start-/Landebahn (1,6 km × 56 m)
const TAXI = [R(-192, 78, 192, 84), R(-192, 118, 192, 124)];             // parallele Rollwege
const CONNECT_X = [-170, -90, -10, 70, 150, 192];                        // Querverbindungen
const APRON = R(-66, 30, 98, 76);                                        // Haupt-Vorfeld (Fuhrpark, geparkte Technik)
const HANGAR_APRON = R(-214, 30, -118, 76);
// ---- feste Gebäude (Rechtecke) mit vorhandenem Baustil, Höhe, Farbe
const FEATURES = [
  { r: R(92, 42, 100, 50), style: 'atctower', h: 46, color: 0x8a8f86 },         // Kontrollturm
  { r: R(-40, 10, 40, 28), style: 'warehouse', h: 11, color: 0x6e7452 },        // Hauptquartier am Südtor
  { r: R(-110, -40, -70, -16), style: 'garage', h: 12, color: 0x737866 },       // Militärgaragen (Fuhrpark)
  { r: R(70, -40, 110, -16), style: 'garage', h: 12, color: 0x737866 },
  { r: R(120, 46, 150, 70), style: 'warehouse', h: 9, color: 0x6a7050 },        // Depots / Lagerhallen
  { r: R(156, 46, 186, 70), style: 'warehouse', h: 9, color: 0x62684a },
];
// Kasernenreihen (niedrig, Reihen nebeneinander)
const BARRACKS = [];
for (let b = 0; b < 5; b++) BARRACKS.push({ r: R(-54 + b * 22, -74, -54 + b * 22 + 16, -46), style: 'warehouse', h: 7, color: b % 2 ? 0x7a7e66 : 0x6e7258 });
// Hangars: offen zur Vorfeld-Seite (Norden), man kann hineinfahren; nur Rück- und Seitenwände sind fest
const HANGARS = [R(-210, 40, -188, 64), R(-182, 40, -160, 64), R(-154, 40, -132, 64)];
// Geländewagen-Fuhrpark (geparkte Technik) [x, z, kind, yaw]
const MOTORPOOL = [
  [-50, 60, 'tank', 0], [-38, 60, 'tank', 0], [-26, 60, 'tank', 0],
  [10, 58, 'mtruck', 0], [22, 58, 'mtruck', 0], [34, 58, 'mtruck', 0], [46, 58, 'mtruck', 0],
  [70, 60, 'jeep', 0], [80, 60, 'jeep', 0], [90, 60, 'jeep', 0],
  [-200, 70, 'heli', 0.4], [-170, 70, 'heli', 1.1], [140, 66, 'heli', 2.2],
];
// Radartürme und Wachtürme (Einzelobjekte)
const RADARS = [[180, 40], [-205, 44]];
const WATCHTOWERS = [[-220, 40], [220, 40], [-220, 150], [220, 150], [-6, 30], [-6, 162], [-120, 30], [120, 30]];
// Bunker (niedrige Betonkuppeln)
const BUNKERS = [[-150, 20], [150, 20], [-180, 150], [170, 150]];
const FUELSITE = R(-16, -34, 12, -22);                                   // Treibstoff-Depot (Reparatur) hinter dem HQ

// Tore im Zaun (Checkpoints): Süd-Haupttor, Nord, Ost, West
const GATES = { south: 0, north: 0, west: 96, east: 96 };

export function militaryStart() { return { x: 0, z: 22 * TILE, yaw: 0 }; }   // Zufahrt am Südtor, Blick nach Norden in die Basis

// Perimeter- und Umlandstraßen (endlos)
const PERIM = { s: 20, n: 172, w: -232, e: 232 };                        // Perimeterstraße (Ring) direkt außerhalb des Zauns
const HWY = { z0: -80, z1: -66 };                                        // Militärhighway Ost-West (endlos)
const DITCH = { z0: -54, z1: -46 };                                      // Entwässerungsgraben mit Brücke (quert die Südzufahrt)

function onPerim(x, z) {
  const near = (v, c) => Math.abs(v - c) < 3;
  if ((near(z, PERIM.s) || near(z, PERIM.n)) && x >= PERIM.w - 3 && x <= PERIM.e + 3) return true;
  if ((near(x, PERIM.w) || near(x, PERIM.e)) && z >= PERIM.s - 3 && z <= PERIM.n + 3) return true;
  return false;
}

// Was liegt auf der Kachel? → { type, kind, ... }
function classify(seed, gx, gz) {
  const x = gx + 0.5, z = gz + 0.5;
  // Militärhighway (endlos, Ost-West)
  if (z >= HWY.z0 && z < HWY.z1) {
    const d = Math.abs(z - (HWY.z0 + HWY.z1) / 2);
    return d < 0.6 ? { type: T.WALK, kind: 'median' } : { type: T.ROAD, kind: 'hwy', lane: d };
  }
  if ((z >= HWY.z0 - 1 && z < HWY.z0) || (z >= HWY.z1 && z < HWY.z1 + 1)) return { type: T.WALK, kind: 'shoulder' };
  // Graben mit Brücke (nur an der Südzufahrt überquerbar)
  if (z >= DITCH.z0 && z < DITCH.z1) {
    if (Math.abs(x) < 6) return { type: T.ROAD, kind: 'bridge', ns: true };
    return { type: T.WATER, kind: 'ditch' };
  }
  // Südzufahrt (Highway ↔ Südtor)
  if (Math.abs(x) < 6 && z >= HWY.z1 && z < PERIM.s + 3) return { type: T.ROAD, kind: 'road', ns: true };
  // Perimeterstraße (Ring)
  if (onPerim(x, z)) {
    const ns = Math.abs(x - PERIM.w) < 3 || Math.abs(x - PERIM.e) < 3;
    return { type: T.ROAD, kind: 'road', ns };
  }
  // Treibstoff-Depot
  if (inR(FUELSITE, x, z)) return { type: T.PLAZA, kind: 'fuel' };
  // Basis (eingezäunt)
  if (inR(BASE, x, z)) {
    if (inR(RUNWAY, x, z)) return { type: T.ROAD, kind: 'runway' };
    for (const r of TAXI) if (inR(r, x, z)) return { type: T.ROAD, kind: 'taxi', ew: true };
    for (const cx of CONNECT_X) if (x >= cx - 3 && x < cx + 3 && z >= 78 && z < 124) return { type: T.ROAD, kind: 'taxi', ew: false };
    if (inR(APRON, x, z) || inR(HANGAR_APRON, x, z)) return { type: T.PLAZA, kind: 'apron' };
    // Verbindungsstraße quer durchs Vorfeld (Südtor ↔ Vorfeld ↔ Nordtor)
    if (Math.abs(x) < 3 && z >= BASE.z0 && z < BASE.z1) return { type: T.ROAD, kind: 'road', ns: true };
    const edge = x < BASE.x0 + 1 || x >= BASE.x1 - 1 || z < BASE.z0 + 1 || z >= BASE.z1 - 1;
    if (edge) {
      const gate = (Math.abs(x - GATES.south) < 4 && z < BASE.z0 + 1) || (Math.abs(x - GATES.north) < 4 && z >= BASE.z1 - 1)
        || (Math.abs(x - BASE.x0) < 1 && Math.abs(z - GATES.west) < 4) || (Math.abs(x - BASE.x1) < 1 && Math.abs(z - GATES.east) < 4);
      return gate ? { type: T.ROAD, kind: 'gate' } : { type: T.GRASS, kind: 'fence', ew: z < BASE.z0 + 1 || z >= BASE.z1 - 1 };
    }
    return { type: T.GRASS, kind: 'infield' };
  }
  // Umland: Landstraßen-Raster, Wald, Felder, Berge am Rand
  const roadA = Math.abs(((x % 104) + 104) % 104 - 52) < 1, roadB = Math.abs(((z % 92) + 92) % 92 - 40) < 1;
  if ((roadA || roadB) && !(z >= PERIM.s - 4 && z <= PERIM.n + 4 && x >= PERIM.w - 4 && x <= PERIM.e + 4)) return { type: T.ROAD, kind: 'country', ns: roadA };
  // Berge am äußeren Rand (Ring aus Felsmassiven ab ca. 560 m Entfernung)
  const dist = Math.max(Math.abs(x), Math.abs(z));
  if (dist > 185) {
    const mx = Math.floor(x / 22), mz = Math.floor(z / 22), mr = mulberry32(hash(seed ^ 0x3077, mx, mz));
    const dens = Math.min(0.42, 0.12 + (dist - 185) / 700);               // weiter außen immer gebirgiger
    if (mr() < dens && !roadA && !roadB) return { type: T.SAND, kind: 'mountain', big: mr() };
  }
  // Wald vs. offenes Feld über Rauschen
  const fx = Math.floor(x / 22), fz = Math.floor(z / 22), fr = mulberry32(hash(seed ^ 0xf04e, fx, fz))();
  return { type: T.GRASS, kind: fr < 0.5 ? 'forest' : 'field', n: fr, row: ((x % 22) + 22) % 22 < 1 || ((z % 22) + 22) % 22 < 1 };
}

export function generateMilitaryChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK, ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(seed ^ 0x51e7, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N).fill(BIOME.MILITARY), tileBiome2 = new Uint8Array(N).fill(BIOME.MILITARY);
  const tileMix = new Float32Array(N), solidAt = new Int16Array(N).fill(-1), paint = new Uint32Array(N);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [], ramps = [], boosts = [];
  const info = new Array(N);
  const X0 = ox * TILE, Z0 = oz * TILE, X1 = (ox + CHUNK) * TILE, Z1 = (oz + CHUNK) * TILE;
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = classify(seed, ox + i, oz + j), par = (ox + i + oz + j) & 1;
    info[k] = c; tiles[k] = c.type;
    if (c.kind === 'runway') paint[k] = par ? 0x3a3d42 : 0x383b40;
    else if (c.kind === 'taxi') paint[k] = par ? 0x474a50 : 0x44474d;
    else if (c.kind === 'apron') paint[k] = par ? 0x9ea09c : 0x989a96;
    else if (c.kind === 'fuel') paint[k] = par ? 0x5a5d62 : 0x56595e;
    else if (c.kind === 'field') paint[k] = c.row ? 0x5e7a3a : (par ? 0x7a9448 : 0x748e44);
    else if (c.kind === 'forest') paint[k] = par ? 0x4f6a36 : 0x4a6433;
    else if (c.kind === 'infield' || c.kind === 'fence') paint[k] = par ? 0x6f8a46 : 0x6a8442;
    else if (c.kind === 'mountain') paint[k] = par ? 0x8a8276 : 0x847c70;
  }
  const st = militaryStart();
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

  // ---- feste Gebäude (je Chunk ein Ausschnitt)
  for (const f of [...FEATURES, ...BARRACKS]) {
    const mx0 = f.r.x0 * TILE, mx1 = f.r.x1 * TILE, mz0 = f.r.z0 * TILE, mz1 = f.r.z1 * TILE;
    if (!touches(mx0, mx1, mz0, mz1)) continue;
    addSolid(mx0 + 0.2, mx1 - 0.2, mz0 + 0.2, mz1 - 0.2, 'building');
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) if (inR(f.r, ox + i + 0.5, oz + j + 0.5)) tiles[at(i, j)] = T.LOT;
    buildings.push({ style: f.style, x0: mx0, z0: mz0, w: mx1 - mx0, d: mz1 - mz0, h: f.h, color: f.color, clip: clipOf(f.r), seed: 0, floors: 1, roof: 0, side: 0 });
  }
  for (const h of HANGARS) {
    const mx0 = h.x0 * TILE, mx1 = h.x1 * TILE, mz0 = h.z0 * TILE, mz1 = h.z1 * TILE;
    if (!touches(mx0, mx1, mz0, mz1)) continue;
    addSolid(mx0, mx1, mz0, mz0 + 1.2, 'wall');
    addSolid(mx0, mx0 + 1.2, mz0, mz1, 'wall'); addSolid(mx1 - 1.2, mx1, mz0, mz1, 'wall');
    buildings.push({ style: 'hangar', x0: mx0, z0: mz0, w: mx1 - mx0, d: mz1 - mz0, h: 20, color: 0x7e8468, clip: clipOf(h), seed: 0, floors: 1, roof: 0, side: 0 });
  }

  // ---- Einzelobjekte (fest, 1 Chunk): Radartürme, Wachtürme, Bunker, Fuhrpark-Technik
  const place = (list, kind, make) => { for (const e of list) { const x = e[0] * TILE, z = e[1] * TILE; if (!own(x, z)) continue; make(x, z, e); } };
  place(RADARS, 'radar', (x, z) => { addSolid(x - 1.2, x + 1.2, z - 1.2, z + 1.2, 'tower'); trees.push({ x, z, kind: 'radar', size: 1, rot: 0 }); });
  place(WATCHTOWERS, 'watchtower', (x, z) => { addSolid(x - 1.0, x + 1.0, z - 1.0, z + 1.0, 'tower'); trees.push({ x, z, kind: 'watchtower', size: 1, rot: 0 }); });
  place(BUNKERS, 'bunker', (x, z) => { addSolid(x - 3.0, x + 3.0, z - 2.2, z + 2.2, 'bunker'); trees.push({ x, z, kind: 'bunker', size: 1, rot: 0 }); });
  place(MOTORPOOL, 'veh', (x, z, e) => {
    const kind = e[2], yaw = e[3];
    const r = kind === 'heli' ? 3.0 : kind === 'tank' ? 2.4 : 2.0;
    addSolid(x - r, x + r, z - r, z + r, 'veh');
    trees.push({ x, z, kind, size: 1, rot: yaw });
  });

  // ---- befestigtes Südtor: Mauerstücke + Schranken + Flutlicht links/rechts der Zufahrt
  for (const gx of [-14, 14]) {
    const x = gx * TILE, z = BASE.z0 * TILE;
    if (own(x, z)) { addSolid(x - 3.5 * TILE, x + 3.5 * TILE, z - 0.8, z + 0.8, 'wall'); trees.push({ x, z, kind: 'gatewall', size: 1, rot: 0, span: 3.5 * TILE }); }
  }
  for (const gx of [-3.2, 3.2]) {
    const x = gx * TILE, z = (BASE.z0 - 0.5) * TILE;
    if (own(x, z)) { addSolid(x - 0.3, x + 0.3, z - 0.25, z + 0.25, 'post'); trees.push({ x, z, kind: 'barrier', size: 1, rot: 0 }); }
  }
  for (const [gx, gz] of [[-7, 26], [7, 26]]) { const x = gx * TILE, z = gz * TILE; if (own(x, z)) trees.push({ x, z, kind: 'floodlight', size: 1, rot: 0 }); }

  // ---- Treibstoff-Depot (Reparatur)
  const stations = [];
  if (touches(FUELSITE.x0 * TILE, FUELSITE.x1 * TILE, FUELSITE.z0 * TILE, FUELSITE.z1 * TILE)) {
    const srand = mulberry32(hash(seed ^ 0xf0e7, cx, cz));
    const s = placeStation({ ox, oz, rand: srand, solids, solidAt, buildings, id: `${cx},${cz}`,
      ok: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && info[at(i, j)].kind === 'fuel' && solidAt[at(i, j)] < 0,
      road: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && tiles[at(i, j)] === T.ROAD,
      mark: () => {} });
    if (s) stations.push(s);
  }

  // ---- Bodenmarkierungen, Zaun, Wald, Felder, Berge, Kleinteile
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], gx = ox + i, gz = oz + j, x = (gx + 0.5) * TILE, z = (gz + 0.5) * TILE;
    if (solidAt[k] >= 0 && tiles[k] === T.LOT) continue;
    switch (c.kind) {
      case 'runway':
        if (gz === Math.floor((RUNWAY.z0 + RUNWAY.z1) / 2) && gx % 6 < 3) decor.push({ kind: 'mark', x, z, w: TILE, d: 0.9, c: 0xf4f4f0 });
        if (gz === RUNWAY.z0 || gz === RUNWAY.z1 - 1) { decor.push({ kind: 'mark', x, z: gz === RUNWAY.z0 ? (gz + 0.15) * TILE : (gz + 0.85) * TILE, w: TILE, d: 0.4, c: 0xf4f4f0 }); if (gx % 8 === 0) trees.push({ x, z, kind: 'edgelight', size: 1, rot: 0 }); }
        if (rand() < 0.012) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'taxi':
        decor.push({ kind: 'mark', x, z, w: c.ew ? TILE : 0.35, d: c.ew ? 0.35 : TILE, c: 0xf2c230 });
        if (rand() < 0.015) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'apron':
        if (gx % 10 === 0) decor.push({ kind: 'mark', x, z, w: 0.3, d: TILE, c: 0xf2c230 });
        if (isStart(i, j)) break;
        if (rand() < 0.02) trees.push({ x, z, kind: 'barrel', size: 1, rot: rand() });
        else if (rand() < 0.018) { addSolid(x - 2.4, x + 2.4, z - 0.9, z + 0.9, 'hesco'); trees.push({ x, z, kind: 'hesco', size: 1, rot: gz % 2 }); }   // Betonbarriere (Engstelle)
        else if (rand() < 0.013) { const kk = rand() < 0.5 ? 'jeep' : 'mtruck'; addSolid(x - 2, x + 2, z - 2, z + 2, 'veh'); trees.push({ x, z, kind: kk, size: 1, rot: 0 }); }   // geparkte Technik
        else if (rand() < 0.012) trees.push({ x, z, kind: 'sandbag', size: 1, rot: 0 });
        break;
      case 'hwy':
        if (gx % 3 === 0 && Math.abs(c.lane - 3.4) < 0.5) decor.push({ kind: 'dash', x, z, c: 0 });
        if (rand() < 0.02) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'median': if (gx % 2 === 0) decor.push({ kind: 'mark', x, z, w: TILE, d: 0.5, c: 0xb8bcc0 }); break;
      case 'road': case 'country': case 'bridge':
        if (rand() < 0.02) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        if (c.kind === 'country' && rand() < 0.04) trees.push({ x: x + (c.ns ? 3.2 : 0), z: z + (c.ns ? 0 : 3.2), kind: 'floodlight', size: 0.8, rot: 0 });
        break;
      case 'fence':
        trees.push({ x, z, kind: 'fence', size: 1, rot: c.ew ? 0 : 1 });
        addSolid(c.ew ? x - TILE / 2 : x - 0.15, c.ew ? x + TILE / 2 : x + 0.15, c.ew ? z - 0.15 : z - TILE / 2, c.ew ? z + 0.15 : z + TILE / 2, 'fence');
        break;
      case 'infield':
        if (rand() < 0.008) trees.push({ x, z, kind: rand() < 0.5 ? 'barrel' : 'sandbag', size: 1, rot: rand() });
        break;
      case 'forest':
        if (rand() < 0.5 && !isStart(i, j)) { addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 'tree'); trees.push({ x, z, kind: 'pine', size: 1.0 + rand() * 0.5, rot: rand() }); }
        break;
      case 'field':
        if (c.row && rand() < 0.2) { addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 'tree'); trees.push({ x, z, kind: 'pine', size: 0.9 + rand() * 0.3, rot: rand() }); }
        else if (rand() < 0.004) trees.push({ x, z, kind: 'crate', size: 1, rot: rand() });
        break;
      case 'mountain': {
        const s = 2.4 + c.big * 2.2;
        addSolid(x - s * 1.2, x + s * 1.2, z - s * 1.2, z + s * 1.2, 'rock');
        trees.push({ x, z, kind: 'mount', size: s, rot: c.big });
        break;
      }
    }
  }

  // ---- Stunt-Rampen auf geraden Rollwegen/Bahnen (wie auf den anderen Karten)
  const rr = mulberry32(hash(seed ^ 0x7a2b, cx, cz));
  if (rr() < 0.3) for (let t = 0; t < 8 && !ramps.length; t++) {
    const i = 2 + Math.floor(rr() * 12), j = 2 + Math.floor(rr() * 12), kk = at(i, j);
    if (tiles[kk] !== T.ROAD || solidAt[kk] >= 0 || isStart(i, j)) continue;
    const rz = tiles[at(i, j - 1)] === T.ROAD && tiles[at(i, j + 1)] === T.ROAD;
    const rx = tiles[at(i - 1, j)] === T.ROAD && tiles[at(i + 1, j)] === T.ROAD;
    if (rz === rx) continue;
    ramps.push({ x: (ox + i + 0.5) * TILE, z: (oz + j + 0.5) * TILE, yaw: rz ? 0 : Math.PI / 2 });
  }

  return { cx, cz, biome: BIOME.MILITARY, boosts, ramps, stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, paint, vLines: [], hLines: [] };
}
