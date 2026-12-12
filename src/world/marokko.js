import { hash, mulberry32 } from '../core/rng.js';
import { fbm } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { placeStation } from './stations.js';

// "Marsa Taziri": ein Containerhafen in der marokkanischen Wüste (eigener Grundriss, kein Nachbau).
// Koordinaten in Kacheln (1 Kachel = 4 m), +x = Osten, +z = Norden. Im Norden liegt das Meer, davor der Kai
// mit Kaikränen und Frachtern, dahinter das Container-Terminal (Stapelblöcke mit Fahrgassen), die Lagerhallen,
// das Tanklager, eine breite Frachtstraße und eine Nord-Süd-Achse vom Hafentor. Nach Süden und zu den Seiten
// endlose Wüste mit Dünen, einer Oase und einer Kasbah-Stadt aus Lehmhäusern.
// Grundsatz: nur echte Hindernisse sind fest (Gebäude, Containerstapel, Kranbeine, Frachterrümpfe, Tanks).

const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
const inR = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;

// ---- Regionen (Kacheln)
const QUAY = R(-184, 102, 184, 116);     // Kai (Hafenbeton)
const BASIN_Z1 = 150;                      // Hafenbecken (Wasser) bis hier, dann tiefes Meer
const BASIN_X = 190;                       // Becken reicht so weit nach Ost/West, dahinter Meer
const YARD = R(-176, 32, 176, 102);      // Container-Terminal
const HALLS = R(-176, 18, 176, 32);      // Lagerhallen-Zeile
const PROAD = { z0: 4, z1: 16, x: 184 }; // Frachtstraße Ost-West (nur im Terminal-Breitenbereich)
const GATEX = { x0: -6, x1: 6 };          // Frachtstraße Nord-Süd (Tor → Kai, nach Süden endlos)
const TANKFARM = R(118, 40, 170, 68);    // Tanklager im Terminal
const KASBAH = R(-150, -66, -98, -26);   // Kasbah-Stadt (Lehmhäuser)
const OASIS = { x: -168, z: -94, r: 9 }; // Oase in der Wüste
const DROAD = { z0: -46, z1: -42, x0: -160, x1: 8 };   // Wüstenpiste zur Kasbah
const FUELSITE = R(14, 5, 36, 15);        // Hafen-Tankstelle neben dem Tor

// Lagerhallen (feste Rechtecke) – zwischen x -14 und 14 bleibt das Tor frei
const WAREHOUSES = [
  { r: R(-172, 19, -120, 31), h: 11, color: 0xcdbb95 },
  { r: R(-112, 19, -60, 31), h: 10, color: 0xc2b48a },
  { r: R(-52, 19, -16, 31), h: 9, color: 0xd0c29a },
  { r: R(16, 19, 56, 31), h: 9, color: 0xc8ba90 },
  { r: R(62, 19, 114, 31), h: 10, color: 0xd0c29a },
  { r: R(120, 19, 172, 31), h: 11, color: 0xc2b48a },
];
// Kaikräne: entlang des Kais, Ausleger über das Becken (nach Norden)
const CRANES = [];
for (let k = -5; k <= 5; k++) CRANES.push([k * 32, 109]);
// Containerfrachter im Becken (liegen entlang x, parallel zum Kai)
const FREIGHTERS = [[-126, 132], [-28, 130], [94, 134]];
// Runde Tanks im Tanklager (mehrere mittelgroße Tanks statt weniger riesiger)
const TANKS = [[126, 47], [138, 47], [150, 47], [162, 47], [126, 60], [138, 60], [150, 60], [162, 60]];

export function marokkoStart() { return { x: -2 * TILE, z: 1 * TILE, yaw: 0 }; }   // auf der Tor-Achse, Blick nach Norden zum Hafen

// Was liegt auf der Kachel? → { type, kind, ... }
function classify(seed, gx, gz) {
  const x = gx + 0.5, z = gz + 0.5;
  // Meer und Hafenbecken (Norden)
  if (z >= QUAY.z1) {
    if (Math.abs(x) < BASIN_X && z < BASIN_Z1) return { type: T.WATER, kind: 'basin' };
    return { type: T.SEA, kind: 'sea' };
  }
  // Kai (Hafenbeton)
  if (z >= QUAY.z0) {
    if (x >= QUAY.x0 && x < QUAY.x1) return { type: T.PLAZA, kind: 'quay' };
    return { type: T.SAND, kind: 'desert' };
  }
  // Nord-Süd-Frachtstraße vom Tor (endlos nach Süden)
  if (x >= GATEX.x0 && x < GATEX.x1) {
    const d = Math.abs(x - (GATEX.x0 + GATEX.x1) / 2);
    return d < 0.5 ? { type: T.WALK, kind: 'median', ns: true } : { type: T.ROAD, kind: 'gateroad', ns: true };
  }
  // Ost-West-Frachtstraße (nur im Terminal-Breitenbereich)
  if (z >= PROAD.z0 && z < PROAD.z1) {
    if (Math.abs(x) < PROAD.x) return { type: T.ROAD, kind: 'portroad', ew: true };
    return { type: T.SAND, kind: 'desert' };
  }
  // Randstreifen zwischen Frachtstraße und Lagerhallen
  if (z >= PROAD.z1 && z < HALLS.z0 && Math.abs(x) < PROAD.x) return { type: T.WALK, kind: 'curb' };
  // Fuel-Platz
  if (inR(FUELSITE, x, z)) return { type: T.PLAZA, kind: 'fuel' };
  // Lagerhallen-Zeile (Beton-Vorfeld; Gebäude setzen später LOT)
  if (inR(HALLS, x, z)) return { type: T.PLAZA, kind: 'apron' };
  // Container-Terminal (Beton; Stapel setzen später LOT)
  if (inR(YARD, x, z)) {
    if (inR(TANKFARM, x, z)) return { type: T.PLAZA, kind: 'tankyard' };
    return { type: T.PLAZA, kind: 'yard' };
  }
  // Kasbah-Stadt (Lehmboden; Häuser/Gassen in der Schleife)
  if (inR(KASBAH, x, z)) return { type: T.PLAZA, kind: 'kasbah' };
  // Oase
  if (Math.hypot(x - OASIS.x, z - OASIS.z) < OASIS.r) return { type: T.WATER, kind: 'oasis' };
  // Wüstenpiste zur Kasbah
  if (z >= DROAD.z0 && z < DROAD.z1 && x >= DROAD.x0 && x < DROAD.x1) return { type: T.ROAD, kind: 'desertroad', ew: true };
  // offene Wüste
  return { type: T.SAND, kind: 'desert' };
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
    if (c.kind === 'quay') paint[k] = par ? 0x9a948a : 0x948e84;
    else if (c.kind === 'yard' || c.kind === 'apron') paint[k] = par ? 0xa39c8e : 0x9d9688;
    else if (c.kind === 'tankyard' || c.kind === 'fuel') paint[k] = par ? 0x8f8a80 : 0x8a857b;
    else if (c.kind === 'kasbah') paint[k] = par ? 0xc3a877 : 0xbca06f;
    else if (c.kind === 'desert') {                                   // Dünen: Sand mit sanften Farbwellen
      const d = fbm(seed ^ 0x7e11, gx / 26, gz / 26, 2);
      paint[k] = d > 0.58 ? (par ? 0xeed49a : 0xe8cc90) : d < 0.42 ? (par ? 0xdcc184 : 0xd6ba7c) : (par ? 0xe6cf92 : 0xe0c888);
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

  // ---- Lagerhallen
  for (const f of WAREHOUSES) {
    const mx0 = f.r.x0 * TILE, mx1 = f.r.x1 * TILE, mz0 = f.r.z0 * TILE, mz1 = f.r.z1 * TILE;
    if (!touches(mx0, mx1, mz0, mz1)) continue;
    addSolid(mx0 + 0.3, mx1 - 0.3, mz0 + 0.3, mz1 - 0.3, 'building');
    fillLot(f.r);
    buildings.push({ style: 'warehouse', x0: mx0, z0: mz0, w: mx1 - mx0, d: mz1 - mz0, h: f.h, color: f.color, clip: clipOf(f.r), seed: 0, floors: 1, roof: 0, side: 0 });
  }

  // ---- Container-Terminal: Raster aus Stapelblöcken (7×4 Kacheln) mit 3 Kacheln breiten Fahrgassen
  const PX = 10, PZ = 7;
  const bx0 = Math.floor(YARD.x0 / PX) - 1, bx1 = Math.ceil(YARD.x1 / PX) + 1;
  const bz0 = Math.floor(YARD.z0 / PZ) - 1, bz1 = Math.ceil(YARD.z1 / PZ) + 1;
  for (let bx = bx0; bx <= bx1; bx++) for (let bz = bz0; bz <= bz1; bz++) {
    const sx0 = bx * PX, sx1 = bx * PX + 7, sz0 = bz * PZ, sz1 = bz * PZ + 4;
    if (sx0 < YARD.x0 || sx1 > YARD.x1 || sz0 < YARD.z0 || sz1 > YARD.z1) continue;   // nur vollständig im Terminal
    if (sx0 < GATEX.x1 && sx1 > GATEX.x0) continue;                                   // zentrale Tor-Gasse frei
    if (sx0 < TANKFARM.x1 && sx1 > TANKFARM.x0 && sz0 < TANKFARM.z1 && sz1 > TANKFARM.z0) continue;  // Tanklager frei
    const r = R(sx0, sz0, sx1, sz1), mx0 = sx0 * TILE, mx1 = sx1 * TILE, mz0 = sz0 * TILE, mz1 = sz1 * TILE;
    if (!touches(mx0, mx1, mz0, mz1)) continue;
    const br = mulberry32(hash(seed ^ 0x5742, bx, bz));
    const layers = 2 + (br() < 0.45 ? 1 : 0);
    addSolid(mx0 + 0.3, mx1 - 0.3, mz0 + 0.3, mz1 - 0.3, 'stack');
    fillLot(r);
    buildings.push({ style: 'stack', x0: mx0, z0: mz0, w: mx1 - mx0, d: mz1 - mz0, h: layers * 2.6, color: 0, clip: clipOf(r), seed: br(), floors: layers, roof: 0, side: 0 });
  }

  // ---- Tanklager: runde Tanks (fest)
  for (const [tx, tz] of TANKS) {
    const x = tx * TILE, z = tz * TILE, rr = 2.3 * TILE * 0.9;
    if (!touches(x - rr, x + rr, z - rr, z + rr)) continue;
    addSolid(x - rr * 0.85, x + rr * 0.85, z - rr * 0.85, z + rr * 0.85, 'tank');
    if (own(x, z)) trees.push({ x, z, kind: 'fueltank', size: rr, rot: 0 });
  }

  // ---- Kaikräne (Portal mit Ausleger übers Becken)
  for (const [kx, kz] of CRANES) {
    const x = kx * TILE, z = kz * TILE, s = 1.5;
    if (!touches(x - 5 * TILE, x + 5 * TILE, z - 3 * TILE, z + 8 * TILE)) continue;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {   // vier Beine fest
      const lx = x + dx * 2.4 * s, lz = z + dz * 1.4 * s;
      addSolid(lx - 0.6, lx + 0.6, lz - 0.6, lz + 0.6, 'cranefoot');
    }
    if (own(x, z)) trees.push({ x, z, kind: 'crane', size: s, rot: 0 });
  }

  // ---- Containerfrachter im Becken (Rumpf fest, liegt entlang x)
  for (const [fx, fz] of FREIGHTERS) {
    const x = fx * TILE, z = fz * TILE, L = 46, W = 11;
    if (!touches(x - L / 2, x + L / 2, z - W / 2, z + W / 2)) continue;
    addSolid(x - L / 2, x + L / 2, z - W / 2, z + W / 2, 'freighter');
    if (own(x, z)) trees.push({ x, z, kind: 'freighter', size: 1, rot: 0 });
  }

  // ---- Kasbah-Stadt: Raster aus Lehmhäusern (3×3 Kacheln) mit 1 Kachel Gasse; eigener Sandplatz in der Mitte
  {
    const P = 4, kx0 = Math.floor(KASBAH.x0 / P) - 1, kx1 = Math.ceil(KASBAH.x1 / P) + 1;
    const kz0 = Math.floor(KASBAH.z0 / P) - 1, kz1 = Math.ceil(KASBAH.z1 / P) + 1;
    const cxT = (KASBAH.x0 + KASBAH.x1) / 2, czT = (KASBAH.z0 + KASBAH.z1) / 2;
    const PAL = [0xcbb184, 0xc2a06a, 0xd4bd90, 0xbd9a62, 0xc8ad7a];
    for (let a = kx0; a <= kx1; a++) for (let b = kz0; b <= kz1; b++) {
      const hx0 = a * P, hz0 = b * P, hx1 = a * P + 3, hz1 = b * P + 3;
      if (hx0 < KASBAH.x0 || hx1 > KASBAH.x1 || hz0 < KASBAH.z0 || hz1 > KASBAH.z1) continue;
      if (Math.abs((hx0 + hx1) / 2 - cxT) < 4 && Math.abs((hz0 + hz1) / 2 - czT) < 4) continue;   // Marktplatz frei
      const hr = mulberry32(hash(seed ^ 0x6b17, a, b));
      if (hr() < 0.12) continue;                                                      // ein paar Lücken
      const mx0 = hx0 * TILE, mx1 = hx1 * TILE, mz0 = hz0 * TILE, mz1 = hz1 * TILE;
      if (!touches(mx0, mx1, mz0, mz1)) continue;
      addSolid(mx0 + 0.3, mx1 - 0.3, mz0 + 0.3, mz1 - 0.3, 'building');
      fillLot(R(hx0, hz0, hx1, hz1));
      if (own((mx0 + mx1) / 2, (mz0 + mz1) / 2))
        buildings.push({ style: 'adobe', x0: mx0, z0: mz0, w: mx1 - mx0, d: mz1 - mz0, h: 3.4, color: PAL[Math.floor(hr() * PAL.length)], clip: clipOf(R(hx0, hz0, hx1, hz1)), seed: hr(), floors: 1, roof: hr(), side: 0 });
    }
  }

  // ---- Hafen-Tankstelle neben dem Tor
  const stations = [];
  if (touches(FUELSITE.x0 * TILE, FUELSITE.x1 * TILE, FUELSITE.z0 * TILE, FUELSITE.z1 * TILE)) {
    const srand = mulberry32(hash(seed ^ 0xf0e1, cx, cz));
    const s = placeStation({ ox, oz, rand: srand, solids, solidAt, buildings, id: `${cx},${cz}`,
      ok: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && info[at(i, j)].kind === 'fuel' && solidAt[at(i, j)] < 0,
      road: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && tiles[at(i, j)] === T.ROAD,
      mark: () => {} });
    if (s) stations.push(s);
  }

  // ---- Bodenmarkierungen, Kleinteile, Wüste
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], gx = ox + i, gz = oz + j, x = (gx + 0.5) * TILE, z = (gz + 0.5) * TILE;
    if (solidAt[k] >= 0 && tiles[k] === T.LOT) continue;
    switch (c.kind) {
      case 'quay':
        if (gz === QUAY.z1 - 1 && gx % 2 === 0) addProp('bollard', x, z + TILE * 0.4);   // Poller an der Kaikante
        else if (rand() < 0.012) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'yard':
        if (gx % 10 === 7 || gx % 10 === 8 || gx % 10 === 9) { if (gz % 2 === 0) decor.push({ kind: 'mark', x, z, w: 0.3, d: TILE, c: 0xf2c230 }); }   // Gassen-Leitlinien
        if (rand() < 0.01) addProp(rand() < 0.5 ? 'cone' : 'trash', x, z);
        else if (rand() < 0.014) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'tankyard':
        if (rand() < 0.01) addProp('cone', x, z);
        break;
      case 'portroad': case 'gateroad':
        if ((c.ew ? gx : gz) % 3 === 0) decor.push({ kind: 'dash', x, z, c: 0 });
        if (rand() < 0.02) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'median':
        if ((gz) % 2 === 0) decor.push({ kind: 'mark', x, z, w: 0.5, d: TILE, c: 0xcdbb92 });
        break;
      case 'desertroad':
        if (gx % 3 === 0) decor.push({ kind: 'dash', x, z, c: 0 });
        if (rand() < 0.02) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'curb': case 'apron':
        if (rand() < 0.02) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'fuel':
        if (rand() < 0.04) addProp('cone', x, z);
        break;
      case 'kasbah':
        if (rand() < 0.05) addProp(rand() < 0.5 ? 'crate' : 'trash', x, z);
        else if (rand() < 0.03) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'oasis': break;
      case 'desert': {
        const near = Math.hypot(x - OASIS.x * TILE, z - OASIS.z * TILE);
        if (near < (OASIS.r + 4) * TILE && near >= OASIS.r * TILE) {           // Palmen um die Oase
          if (rand() < 0.45) { addSolid(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 'tree'); trees.push({ x, z, kind: 'palm', size: 1.0 + rand() * 0.4, rot: rand() }); }
        } else if (rand() < 0.03) {
          const roll = rand();
          const kind = roll < 0.5 ? 'cactus' : roll < 0.8 ? 'rock' : 'deadtree';
          addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, kind === 'rock' ? 'rock' : 'tree');
          trees.push({ x, z, kind, size: 0.8 + rand() * 0.5, rot: rand() });
        } else if (rand() < 0.01) addProp('agave', x, z, rand() * 6);
        else if (rand() < 0.0012) addProp('camel', x, z, rand() * 6);
        else if (rand() < 0.006) decor.push({ kind: 'sanddrift', x, z });
        else if (rand() < 0.003) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      }
    }
  }

  return { cx, cz, biome: BIOME.HARBOR, boosts: [], stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, paint, vLines: [], hLines: [] };
}
