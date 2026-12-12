import { hash, mulberry32 } from '../core/rng.js';
import { fbm } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { placeStation } from './stations.js';

// "Marsa Taziri": weites marokkanisches Plantagenland mit einem kleinen Hafen am Meer (eigener Grundriss).
// Koordinaten in Kacheln (1 Kachel = 4 m), +x = Osten, +z = Norden.
// Offenes Fahren steht im Vordergrund: ein großzügiges Raster breiter Erdpisten (alle 48 Kacheln ≈ 190 m),
// dazwischen große Felder und Plantagen (Dattelpalmen, Oliven/Obst, Zypressen-Windschutz, Getreide) in Reihen
// mit breiten Fahrgassen zum Durchslalomen, dazu offene Wüste mit Dünen. Im Norden das Meer mit einem kleinen
// Hafen (kurzer Kai, drei Kräne, ein paar Container, ein Frachter) und ein Kasbah-Dorf.
// Grundsatz: nur echte Hindernisse sind fest (Bäume, Gebäude, Container, Kranbeine, Frachterrumpf).

const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
const inR = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;

const RP = 48;                                   // Rasterabstand der Pisten (Kacheln)
const roadD = v => { const m = ((v % RP) + RP) % RP; return Math.min(m, RP - m); };

// ---- Hafen (klein, Nordküste)
const COAST = 132;                               // ab hier nach Norden Wasser
const HARB = R(-56, 118, 24, 132);               // Kai (Beton)
const BASIN = R(-70, 132, 40, 150);              // kleines Hafenbecken (Wasser), dahinter tiefes Meer
const HSTACKS = [R(-52, 119, -45, 123), R(-42, 119, -35, 123), R(-30, 124, -23, 128), R(4, 119, 11, 123), R(14, 124, 21, 128)];
const HCRANES = [[-40, 130], [-8, 130], [16, 130]];
const HFREIGHTER = [[-14, 141]];
// ---- Kasbah-Dorf (ein Block) und Tankstelle an der Hauptkreuzung
const KASBAH = R(58, -42, 100, 2);
const FUEL = R(6, 3, 26, 15);

export function marokkoStart() { return { x: 0, z: -2 * TILE, yaw: 0 }; }   // Hauptkreuzung, Blick nach Norden zum Hafen

function classify(seed, gx, gz) {
  const x = gx + 0.5, z = gz + 0.5;
  // Meer und Hafenbecken
  if (z >= COAST) {
    if (inR(BASIN, x, z)) return { type: T.WATER, kind: 'basin' };
    return { type: T.SEA, kind: 'sea' };
  }
  // Kai
  if (inR(HARB, x, z)) return { type: T.PLAZA, kind: 'quay' };
  // Strand entlang der Küste
  if (z >= COAST - 4) return { type: T.SAND, kind: 'beach' };
  // Breites Pistenraster
  const dx = roadD(gx), dz = roadD(gz);
  if (dx <= 2 || dz <= 2) return { type: T.ROAD, kind: 'road', ns: dx <= dz };
  // Tankstelle an der Hauptkreuzung
  if (inR(FUEL, x, z)) return { type: T.PLAZA, kind: 'fuel' };
  // Kasbah-Dorf
  if (inR(KASBAH, x, z)) return { type: T.PLAZA, kind: 'kasbah' };
  // Plantagen-/Feldblock je nach Block (0 Dattelpalmen, 1 Obsthain, 2 Getreide, 3 Zypressen, 4 Wüste)
  const bx = Math.floor(gx / RP), bz = Math.floor(gz / RP), ftype = hash(seed ^ 0x9a1d, bx, bz) % 5;
  const ground = ftype === 2 || ftype === 1 || ftype === 3 ? T.GRASS : T.SAND;
  return { type: ground, kind: 'field', ftype };
}

export function generateMarokkoChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK, ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(seed ^ 0x4a20, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N).fill(BIOME.HARBOR), tileBiome2 = new Uint8Array(N).fill(BIOME.HARBOR);
  const tileMix = new Float32Array(N), solidAt = new Int16Array(N).fill(-1), paint = new Uint32Array(N);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [];
  const info = new Array(N);
  const X0 = ox * TILE, Z0 = oz * TILE, X1 = (ox + CHUNK) * TILE, Z1 = (oz + CHUNK) * TILE;
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), gx = ox + i, gz = oz + j, c = classify(seed, gx, gz), par = (gx + gz) & 1;
    info[k] = c; tiles[k] = c.type;
    if (c.kind === 'quay') paint[k] = par ? 0xc3b696 : 0xbdb08f;
    else if (c.kind === 'kasbah') paint[k] = par ? 0xc8ad7a : 0xc1a672;
    else if (c.kind === 'fuel') paint[k] = par ? 0xb3a890 : 0xaca389;
    else if (c.kind === 'field') {
      const t = c.ftype;
      if (t === 2) paint[k] = par ? 0xd9c36a : 0xcfba52;                               // Getreide: golden
      else if (t === 1) paint[k] = par ? 0x8fb84e : 0x86af47;                            // Obsthain: grün
      else if (t === 3) paint[k] = par ? 0x82ad48 : 0x7aa642;                            // Zypressenfeld: dunkleres Grün
      else {                                                                             // Dattelplantage/Wüste: Sand mit Dünen
        const d = fbm(seed ^ 0x7e11, gx / 26, gz / 26, 2);
        paint[k] = d > 0.58 ? (par ? 0xeed49a : 0xe8cc90) : d < 0.42 ? (par ? 0xdcc184 : 0xd6ba7c) : (par ? 0xe6cf92 : 0xe0c888);
      }
    }
  }
  const st = marokkoStart();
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
  const addProp = (kind, x, z, yaw = 0, tint) => props.push({ kind, x, z, yaw, ...(tint != null ? { tint } : {}), id: `${cx},${cz},p${props.length}` });
  const own = (x, z) => x >= X0 && x < X1 && z >= Z0 && z < Z1;
  const fillLot = r => { for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) if (inR(r, ox + i + 0.5, oz + j + 0.5)) tiles[at(i, j)] = T.LOT; };

  // ---- Kleiner Hafen: Containerstapel am Kai
  for (const r of HSTACKS) {
    const mx0 = r.x0 * TILE, mx1 = r.x1 * TILE, mz0 = r.z0 * TILE, mz1 = r.z1 * TILE;
    if (!touches(mx0, mx1, mz0, mz1)) continue;
    const br = mulberry32(hash(seed ^ 0x5742, r.x0, r.z0));
    const layers = 2 + (br() < 0.45 ? 1 : 0);
    addSolid(mx0 + 0.3, mx1 - 0.3, mz0 + 0.3, mz1 - 0.3, 'stack');
    fillLot(r);
    buildings.push({ style: 'stack', x0: mx0, z0: mz0, w: mx1 - mx0, d: mz1 - mz0, h: layers * 2.6, color: 0, clip: clipOf(r), seed: br(), floors: layers, roof: 0, side: 0 });
  }
  // Kaikräne (Ausleger übers Becken nach Norden)
  for (const [kx, kz] of HCRANES) {
    const x = kx * TILE, z = kz * TILE, s = 1.5;
    if (!touches(x - 5 * TILE, x + 5 * TILE, z - 3 * TILE, z + 8 * TILE)) continue;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const lx = x + dx * 2.4 * s, lz = z + dz * 1.4 * s; addSolid(lx - 0.6, lx + 0.6, lz - 0.6, lz + 0.6, 'cranefoot'); }
    if (own(x, z)) trees.push({ x, z, kind: 'crane', size: s, rot: 0 });
  }
  // Frachter im Becken (Rumpf fest)
  for (const [fx, fz] of HFREIGHTER) {
    const x = fx * TILE, z = fz * TILE, L = 46, W = 11;
    if (!touches(x - L / 2, x + L / 2, z - W / 2, z + W / 2)) continue;
    addSolid(x - L / 2, x + L / 2, z - W / 2, z + W / 2, 'freighter');
    if (own(x, z)) trees.push({ x, z, kind: 'freighter', size: 1, rot: 0 });
  }

  // ---- Kasbah-Dorf: Raster aus Lehmhäusern (3×3) mit 1 Kachel Gasse, Marktplatz frei
  {
    const P = 4, kx0 = Math.floor(KASBAH.x0 / P) - 1, kx1 = Math.ceil(KASBAH.x1 / P) + 1;
    const kz0 = Math.floor(KASBAH.z0 / P) - 1, kz1 = Math.ceil(KASBAH.z1 / P) + 1;
    const cxT = (KASBAH.x0 + KASBAH.x1) / 2, czT = (KASBAH.z0 + KASBAH.z1) / 2;
    const PAL = [0xcbb184, 0xc2a06a, 0xd4bd90, 0xbd9a62, 0xc8ad7a];
    for (let a = kx0; a <= kx1; a++) for (let b = kz0; b <= kz1; b++) {
      const hx0 = a * P, hz0 = b * P, hx1 = a * P + 3, hz1 = b * P + 3;
      if (hx0 < KASBAH.x0 || hx1 > KASBAH.x1 || hz0 < KASBAH.z0 || hz1 > KASBAH.z1) continue;
      if (Math.abs((hx0 + hx1) / 2 - cxT) < 4 && Math.abs((hz0 + hz1) / 2 - czT) < 4) continue;
      const hr = mulberry32(hash(seed ^ 0x6b17, a, b));
      if (hr() < 0.14) continue;
      const mx0 = hx0 * TILE, mx1 = hx1 * TILE, mz0 = hz0 * TILE, mz1 = hz1 * TILE;
      if (!touches(mx0, mx1, mz0, mz1)) continue;
      addSolid(mx0 + 0.3, mx1 - 0.3, mz0 + 0.3, mz1 - 0.3, 'building');
      fillLot(R(hx0, hz0, hx1, hz1));
      if (own((mx0 + mx1) / 2, (mz0 + mz1) / 2))
        buildings.push({ style: 'adobe', x0: mx0, z0: mz0, w: mx1 - mx0, d: mz1 - mz0, h: 3.4, color: PAL[Math.floor(hr() * PAL.length)], clip: clipOf(R(hx0, hz0, hx1, hz1)), seed: hr(), floors: 1, roof: hr(), side: 0 });
    }
  }

  // ---- Tankstelle an der Hauptkreuzung
  const stations = [];
  if (touches(FUEL.x0 * TILE, FUEL.x1 * TILE, FUEL.z0 * TILE, FUEL.z1 * TILE)) {
    const srand = mulberry32(hash(seed ^ 0xf0e1, cx, cz));
    const s = placeStation({ ox, oz, rand: srand, solids, solidAt, buildings, id: `${cx},${cz}`,
      ok: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && info[at(i, j)].kind === 'fuel' && solidAt[at(i, j)] < 0,
      road: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && tiles[at(i, j)] === T.ROAD,
      mark: () => {} });
    if (s) stations.push(s);
  }

  // ---- Bepflanzung, Kleinteile, Münzen
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], gx = ox + i, gz = oz + j, x = (gx + 0.5) * TILE, z = (gz + 0.5) * TILE;
    if (solidAt[k] >= 0 && tiles[k] === T.LOT) continue;
    switch (c.kind) {
      case 'quay':
        if (gz === HARB.z1 - 1 && gx % 2 === 0) addProp('bollard', x, z + TILE * 0.4);
        else if (rand() < 0.015) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'road':
        if ((c.ns ? gz : gx) % 3 === 0) decor.push({ kind: 'dash', x, z, c: 0 });
        if (rand() < 0.022) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'beach':
        if (rand() < 0.02) addProp('agave', x, z, rand() * 6);
        else if (rand() < 0.006) decor.push({ kind: 'sanddrift', x, z });
        break;
      case 'kasbah':
        if (rand() < 0.05) addProp(rand() < 0.5 ? 'crate' : 'trash', x, z);
        else if (rand() < 0.03) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'fuel':
        if (rand() < 0.04) addProp('cone', x, z);
        break;
      case 'field': {
        const t = c.ftype;
        if (t === 2) {                                                                   // Getreide: offen, selten Heuballen
          if (rand() < 0.004) addProp('hay', x, z, rand() * 3);
          else if (rand() < 0.012) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        } else if (t === 4) {                                                             // Wüste: offen, vereinzelt Kaktus/Fels/Agave/Kamel
          if (rand() < 0.018) { const r = rand(), kind = r < 0.5 ? 'cactus' : r < 0.8 ? 'rock' : 'deadtree'; addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, kind === 'rock' ? 'rock' : 'tree'); trees.push({ x, z, kind, size: 0.8 + rand() * 0.5, rot: rand() }); }
          else if (rand() < 0.01) addProp('agave', x, z, rand() * 6);
          else if (rand() < 0.0012) addProp('camel', x, z, rand() * 6);
          else if (rand() < 0.004) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        } else {                                                                         // Plantage in Reihen (breite Fahrgassen)
          const kind = t === 0 ? 'palm' : t === 3 ? 'cypress' : 'oak';
          const lz = ((gz % 4) + 4) % 4, nearRoad = roadD(gx) <= 4 || roadD(gz) <= 4;
          if (!nearRoad && lz === 2 && (gx & 1) === 0 && !isStart(i, j)) {
            addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 'tree');
            trees.push({ x, z, kind, size: (t === 0 ? 1.0 : t === 3 ? 0.9 : 0.8) + rand() * 0.2, rot: rand() });
          } else if (rand() < 0.012) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        }
        break;
      }
    }
  }

  return { cx, cz, biome: BIOME.HARBOR, boosts: [], stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, paint, vLines: [], hLines: [] };
}
