import { hash, mulberry32 } from '../core/rng.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';

// Stadtkarte "Hannover-List" – vereinfachter Nachbau des Stadtteils (ohne Straßennamen).
// Orientierung an der echten Lage (Quellen: hannover.de, visit-hannover.com):
//  • Lister Platz als Mittelpunkt, von dem Straßen wie Speichen abgehen
//  • Lister Meile: Fußgängerzone nach Süden (Richtung Innenstadt), als Straße weiter nach Norden
//  • Podbielskistraße: breite Allee nach Nordosten, vorbei am Lister Turm am Rand der Eilenriede
//  • Eilenriede (Stadtwald) im Südosten, Mittellandkanal im Norden, Bahnlinie im Westen
//  • dichte Gründerzeit-Blockrandbebauung mit grünen Innenhöfen, im Norden Einfamilienhäuser,
//    Fabrikgebäude an der Podbielskistraße, neue Wohnhäuser am Kanal, Kleingärten jenseits des Kanals
//  • Plätze und Parks: ein Schmuckplatz mit Grün im Nordwesten, ein Park mit Teich im Norden
// Einheiten: Kacheln (1 Kachel = 4 m). Lister Platz liegt bei (0, 0), +z = Norden, +x = Osten.

const ROADS = [
  // Fußgängerzone (Süd-Teil der Meile): gepflastert, breit
  { pts: [[-62, -200], [-30, -95], [0, -12]], w: 2.3, walk: 0, kind: 'ped' },
  // Meile als Straße nach Norden, über den Kanal
  { pts: [[0, 12], [8, 120], [22, 260], [28, 470]], w: 1.1, walk: 1, kind: 'street' },
  // Allee nach Nordosten (vierspurig mit Baum-Mittelstreifen)
  { pts: [[10, 6], [120, 70], [220, 128], [360, 208]], w: 2.2, walk: 1, kind: 'avenue' },
  // Speichen vom Lister Platz
  { pts: [[-12, 2], [-120, 12], [-300, 26]], w: 1.1, walk: 1, kind: 'street' },
  { pts: [[-9, 9], [-80, 90], [-150, 170], [-160, 470]], w: 1.1, walk: 1, kind: 'street' },
  { pts: [[9, -9], [30, -90], [40, -260]], w: 1.1, walk: 1, kind: 'street' },
  // Querstraße durch den Stadtwald (vom Turm nach Süden)
  { pts: [[150, 74], [175, -40], [190, -260]], w: 1.0, walk: 0, kind: 'forest' },
  // Brücke im Nordosten
  { pts: [[200, 250], [205, 470]], w: 1.0, walk: 1, kind: 'street' },
];

const FOREST_PATHS = [
  [[60, -10], [95, -70], [80, -150], [120, -230]],
  [[110, 40], [140, -10], [230, -40], [320, 20]],
  [[230, 100], [260, 20], [300, -90]],
];

const LP_PLAZA = 8.5, LP_RING = 11, LP_WALK = 12.2;
const MOLTKE = { x: -95, z: 150, r: 11 };
const PARK = { x: 70, z: 330, rx: 24, rz: 17, pond: 7 };
const canalZ = gx => 420 + Math.sin(gx / 60) * 6;
const RAIL_X0 = -262, RAIL_X1 = -258;   // zweigleisige Bahnlinie (4 Kacheln breit)

const inForest = (x, z) => x > 45 && z < 0.58 * x - 20 && z > -420;
const inFactory = (x, z) => x > 205 && x < 300 && z > 0.58 * x + 8 && z < 0.58 * x + 45;
const inModern = (x, z) => x > 110 && x < 200 && z > 380 && z < canalZ(x) - 7;

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
function lineDist(pts, x, z) {
  let d = Infinity;
  for (let k = 0; k < pts.length - 1; k++) d = Math.min(d, segDist(x, z, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]));
  return d;
}

// Zone eines Punktes (bestimmt Bebauung)
function zoneOf(x, z) {
  if (z > canalZ(x) + 7) return 'gardens';
  if (x < RAIL_X0) return 'core';
  if (inForest(x, z)) return 'forest';
  if (inFactory(x, z)) return 'factory';
  if (inModern(x, z)) return 'modern';
  if (z > 250) return 'villa';
  if (x > 45 && z < 0.58 * x - 8) return 'villa';     // Häuser am Waldrand
  if (z < -200) return 'core';
  return 'core';
}

// Kachel-Klassifizierung (rein, ohne Zufall) → { type, biome, zone, road }
function classify(gx, gz) {
  const x = gx + 0.5, z = gz + 0.5;
  // 1. Hauptstraßen (auch über Kanal und Gleise – Brücken/Übergänge)
  for (const r of ROADS) {
    const d = lineDist(r.pts, x, z);
    if (d < r.w) return { type: r.kind === 'ped' ? T.PLAZA : T.ROAD, biome: inForest(x, z) && r.kind === 'forest' ? BIOME.FOREST : BIOME.CITY, road: r.kind };
    if (d < r.w + r.walk) return { type: T.WALK, biome: BIOME.CITY, road: 'walk', main: r.kind };
  }
  // 2. Lister Platz
  const lp = Math.hypot(x, z);
  if (lp < LP_PLAZA) return { type: T.PLAZA, biome: BIOME.CITY, road: 'plaza' };
  if (lp < LP_RING) return { type: T.ROAD, biome: BIOME.CITY, road: 'ring' };
  if (lp < LP_WALK) return { type: T.WALK, biome: BIOME.CITY, road: 'walk' };
  // 3. Kanal mit Leinpfad
  const cz = canalZ(x);
  if (Math.abs(z - cz) < 5) return { type: T.WATER, biome: BIOME.CITY };
  if (Math.abs(z - cz) < 6.6) return { type: T.WALK, biome: BIOME.CITY, road: 'towpath' };
  // 4. Bahnlinie
  if (x >= RAIL_X0 && x <= RAIL_X1) return { type: T.RAIL, biome: BIOME.CITY };
  // 5. Stadtwald mit Wegen
  if (inForest(x, z)) {
    for (const p of FOREST_PATHS) if (lineDist(p, x, z) < 0.9) return { type: T.WALK, biome: BIOME.FOREST, road: 'path', zone: 'forest' };
    return { type: T.GRASS, biome: BIOME.FOREST, zone: 'forest' };
  }
  // 6. Schmuckplatz mit Grün (Quadrat mit umlaufender Straße)
  const mx = Math.abs(x - MOLTKE.x), mz = Math.abs(z - MOLTKE.z);
  if (Math.max(mx, mz) < MOLTKE.r) return { type: T.GRASS, biome: BIOME.CITY, zone: 'park' };
  if (Math.max(mx, mz) < MOLTKE.r + 2) return { type: T.ROAD, biome: BIOME.CITY, road: 'street' };
  if (Math.max(mx, mz) < MOLTKE.r + 3) return { type: T.WALK, biome: BIOME.CITY, road: 'walk' };
  // 7. Park mit Teich
  const pe = ((x - PARK.x) / PARK.rx) ** 2 + ((z - PARK.z) / PARK.rz) ** 2;
  if (pe < 1) {
    if (Math.hypot(x - PARK.x - 4, z - PARK.z) < PARK.pond) return { type: T.WATER, biome: BIOME.CITY, zone: 'park' };
    if (Math.abs(pe - 0.55) < 0.06) return { type: T.WALK, biome: BIOME.CITY, road: 'path', zone: 'park' };
    return { type: T.GRASS, biome: BIOME.CITY, zone: 'park' };
  }
  const zone = zoneOf(x, z);
  // 8. Kleingärten jenseits des Kanals: Wegeraster
  if (zone === 'gardens') {
    if (((gx % 12) + 12) % 12 === 0 || ((gz % 10) + 10) % 10 === 0) return { type: T.WALK, biome: BIOME.CITY, road: 'path', zone };
    return { type: T.GRASS, biome: BIOME.CITY, zone };
  }
  // 9. Nebenstraßen-Raster (Blöcke ca. 100 × 90 m), nicht direkt am Lister Platz
  if (lp > 16) {
    const gzOff = ((gz - 7) % 23 + 23) % 23, gxOff = ((gx - 11) % 26 + 26) % 26;
    const big = zone === 'factory' ? 2 : 1;            // Fabrikgelände: größere Blöcke
    if (big === 1 || ((Math.floor((gx - 11) / 26) % 2) === 0)) {
      if (gxOff < 2) return { type: T.ROAD, biome: BIOME.CITY, road: 'side', zone };
      if (gxOff === 2 || gxOff === 25) return { type: T.WALK, biome: BIOME.CITY, road: 'walk', zone };
    }
    if (gzOff < 2) return { type: T.ROAD, biome: BIOME.CITY, road: 'side', zone };
    if (gzOff === 2 || gzOff === 22) return { type: T.WALK, biome: BIOME.CITY, road: 'walk', zone };
  }
  return { type: T.LOT, biome: BIOME.CITY, zone };     // Bauland (wird Gebäude oder Hof)
}

const FACADES = [0xeadfc6, 0xd9b77a, 0xc97b5c, 0xf0ede6, 0xb8c2c8, 0xe0a088, 0xd4c4a0, 0xc9a98a];
const VILLA = [0xf2efe6, 0xe8d9b8, 0xd6e2e6, 0xf0d8c8];

export function hannoverStart() {
  // auf der Fußgängerzone kurz vor dem Lister Platz, Blick nach Nordosten
  return { x: -4.3 * TILE, z: -24 * TILE, yaw: Math.atan2(30, 83) };
}

export function generateHannoverChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK, M = 4, E = CHUNK + 2 * M;        // erweitertes Feld für Abstände
  const ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(seed ^ 0x4a4e, cx, cz));
  const at = (i, j) => j * CHUNK + i;

  // Klassifizierung inkl. Rand (für "Abstand zur Straße")
  const ext = new Array(E * E);
  for (let j = 0; j < E; j++) for (let i = 0; i < E; i++) ext[j * E + i] = classify(ox + i - M, oz + j - M);
  const roadish = c => c.type === T.ROAD || c.type === T.WALK || c.type === T.PLAZA;
  // Abstand jeder Bauland-Kachel zur nächsten Straße (Schachbrett-Distanz, max. M)
  const nearRoad = (i, j) => {
    for (let r = 1; r <= M; r++) {
      for (let a = -r; a <= r; a++) for (const [di, dj] of [[a, -r], [a, r], [-r, a], [r, a]]) {
        const c = ext[(j + M + dj) * E + (i + M + di)];
        if (c && roadish(c)) return r;
      }
    }
    return M + 1;
  };

  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N), tileBiome2 = new Uint8Array(N), tileMix = new Float32Array(N);
  const solidAt = new Int16Array(N).fill(-1);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [];
  const zones = new Array(N), dist = new Uint8Array(N), cls = new Array(N);

  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = ext[(j + M) * E + (i + M)];
    cls[k] = c;
    tiles[k] = c.type === T.LOT ? T.GRASS : c.type;      // Bauland ohne Haus wird Hof/Garten
    tileBiome[k] = tileBiome2[k] = c.biome;
    zones[k] = c.zone ?? zoneOf(ox + i + 0.5, oz + j + 0.5);
    dist[k] = c.type === T.LOT ? nearRoad(i, j) : 0;
  }

  const start = hannoverStart();
  const nearStart = (x, z) => Math.hypot(x - start.x, z - start.z) < 34;
  const addSolid = (minX, maxX, minZ, maxZ, kind) => { solids.push({ minX, maxX, minZ, maxZ, kind }); return solids.length - 1; };

  // ---------------------------------------------------------------- Gebäude
  const cand = (i, j, zone) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && cls[at(i, j)].type === T.LOT &&
    solidAt[at(i, j)] < 0 && zones[at(i, j)] === zone && dist[at(i, j)] <= (zone === 'factory' ? 4 : 3);
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), zone = zones[k];
    if (cls[k].type !== T.LOT || solidAt[k] >= 0 || dist[k] > 3 + (zone === 'factory')) continue;
    const x0 = (ox + i) * TILE, z0 = (oz + j) * TILE;
    if (nearStart(x0, z0)) continue;
    let style, maxW = 3, floors = 1;
    if (zone === 'core') { style = 'altbau'; floors = 4 + (rand() < 0.45 ? 1 : 0); }
    else if (zone === 'villa') { if (rand() < 0.45) continue; style = 'villa'; maxW = 2; floors = 2; }
    else if (zone === 'factory') { style = 'factory'; maxW = 4; floors = 3; }
    else if (zone === 'modern') { style = 'modern'; floors = 5 + (rand() < 0.5 ? 1 : 0); }
    else if (zone === 'gardens') { if (rand() > 0.16) continue; style = 'gardenhut'; maxW = 1; }
    else continue;
    // möglichst große Rechtecke aus passenden Kacheln (geschlossene Fassaden)
    let w = 1, d = 1;
    while (w < maxW && cand(i + w, j, zone)) w++;
    outer: while (d < maxW) { for (let a = 0; a < w; a++) if (!cand(i + a, j + d, zone)) break outer; d++; }
    const bd = { x0, z0, w: w * TILE, d: d * TILE, floors, style, color: (style === 'villa' ? VILLA : FACADES)[Math.floor(rand() * (style === 'villa' ? VILLA.length : FACADES.length))], roof: rand(), side: Math.floor(rand() * 4), seed: rand() };
    const id = addSolid(x0 + 0.2, x0 + bd.w - 0.2, z0 + 0.2, z0 + bd.d - 0.2, 'building');
    buildings.push(bd);
    for (let a = i; a < i + w; a++) for (let c = j; c < j + d; c++) { tiles[at(a, c)] = T.LOT; solidAt[at(a, c)] = id; }
  }

  // Lister Turm (am Waldrand an der Allee) und Brunnen auf dem Platz
  const tower = { gx: 146, gz: 60 };
  if (tower.gx >= ox && tower.gx < ox + CHUNK && tower.gz >= oz && tower.gz < oz + CHUNK) {
    const x0 = tower.gx * TILE, z0 = tower.gz * TILE;
    const id = addSolid(x0 + 0.2, x0 + 3 * TILE - 0.2, z0 + 0.2, z0 + 3 * TILE - 0.2, 'building');
    buildings.push({ x0, z0, w: 3 * TILE, d: 3 * TILE, floors: 2, style: 'tower', color: 0xb5583e, roof: 0.5, side: 0, seed: 0.5 });
    for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) {
      const ii = tower.gx - ox + a, jj = tower.gz - oz + c;
      if (ii < CHUNK && jj < CHUNK) { tiles[at(ii, jj)] = T.LOT; solidAt[at(ii, jj)] = id; }
    }
  }
  if (ox <= 0 && ox + CHUNK > 0 && oz <= 0 && oz + CHUNK > 0) {
    const id = addSolid(-3, 3, -3, 3, 'fountain');
    trees.push({ x: 0, z: 0, kind: 'fountain', size: 1, rot: 0 });
    solidAt[at(-ox, -oz)] = id;
  }

  // ---------------------------------------------------------------- Bäume, Kleinteile, Deko, Münzen
  const roadSide = (i, j) => {
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = ext[(j + M + dj) * E + (i + M + di)];
      if (c && (c.type === T.ROAD)) return [di, dj];
    }
    return null;
  };
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = cls[k], t = tiles[k];
    if (solidAt[k] >= 0) continue;
    const x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE;
    if (nearStart(x, z)) continue;
    const jx = () => (rand() - 0.5) * 2;
    const tree = (kind, chance) => {
      if (rand() > chance) return false;
      const tx = x + jx() * 0.6, tz = z + jx() * 0.6, r = kind === 'beech' ? 0.6 : 0.5;
      solidAt[k] = addSolid(tx - r, tx + r, tz - r, tz + r, kind);
      trees.push({ x: tx, z: tz, kind, size: 0.85 + rand() * 0.4, rot: rand() });
      return true;
    };
    if (c.biome === BIOME.FOREST && t === T.GRASS) { tree(rand() < 0.75 ? 'beech' : 'oak', 0.55); continue; }
    if (t === T.GRASS && c.type === T.LOT) { tree('linden', zones[k] === 'villa' ? 0.25 : 0.18); continue; }        // Höfe/Gärten
    if (t === T.GRASS && c.zone === 'park') {
      if (!tree('linden', 0.22) && rand() < 0.3) decor.push({ kind: 'flowers', x: x + jx(), z: z + jx(), c: rand() });
      continue;
    }
    if (t === T.GRASS && c.zone === 'gardens') { if (rand() < 0.4) decor.push({ kind: 'flowers', x: x + jx(), z: z + jx(), c: rand() }); continue; }
    // Allee- und Fußgängerzonen-Bäume
    if (t === T.WALK && (c.main === 'avenue' || c.main === 'ped') && ((ox + i) + (oz + j)) % 4 === 0) { tree('linden', 0.9); continue; }
    if (t === T.PLAZA && c.road === 'ped' && ((ox + i) * 3 + (oz + j)) % 11 === 0) { tree('linden', 0.9); continue; }
    // Laternen, Bänke, Mülleimer
    if (t === T.WALK) {
      const side = roadSide(i, j);
      const r = rand();
      if (side && r < 0.14) props.push({ kind: 'lamp', x: x + side[0] * 1.3, z: z + side[1] * 1.3, yaw: Math.atan2(side[0], side[1]), id: `${cx},${cz},p${props.length}` });
      else if (r < 0.03) props.push({ kind: 'trash', x, z, yaw: 0, id: `${cx},${cz},p${props.length}` });
    }
    if (t === T.PLAZA && rand() < 0.05) props.push({ kind: 'bench', x: x + jx(), z: z + jx(), yaw: rand() * 6, id: `${cx},${cz},p${props.length}` });
    // Münzen
    if ((t === T.ROAD || t === T.PLAZA) && rand() < 0.022) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
    if (t === T.WALK && c.road === 'path' && rand() < 0.05) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
  }
  // Fahrbahnmarkierung (gestrichelt) auf den Hauptstraßen
  for (const r of ROADS) {
    if (r.kind === 'ped' || r.kind === 'forest') continue;
    for (let s = 0; s < r.pts.length - 1; s++) {
      const [ax, az] = r.pts[s], [bx, bz] = r.pts[s + 1];
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len * 2);
      for (let q = 0; q < n; q++) {
        if (q % 6 > 2) continue;
        const gx = ax + (bx - ax) * q / n, gz = az + (bz - az) * q / n;
        if (gx < ox || gx >= ox + CHUNK || gz < oz || gz >= oz + CHUNK) continue;
        if (tiles[at(Math.floor(gx - ox), Math.floor(gz - oz))] !== T.ROAD) continue;
        decor.push({ kind: r.kind === 'avenue' ? 'median' : 'dash', x: gx * TILE, z: gz * TILE, c: 0 });
      }
    }
  }
  // Gleise
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    if (tiles[at(i, j)] === T.RAIL && (ox + i) === RAIL_X0 + 1) decor.push({ kind: 'rails', x: (ox + i) * TILE, z: (oz + j) * TILE, c: 0 });
  }

  return { cx, cz, biome: tileBiome[at(8, 8)], tiles, tileBiome, tileBiome2, tileMix, solidAt, solids, buildings, trees, props, decor, coins, vLines: [], hLines: [] };
}
