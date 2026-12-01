import { hash, mulberry32 } from '../core/rng.js';
import { fbm } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { placeStation } from './stations.js';

// "Skyport": großer internationaler Flughafen mit Umland (eigener Grundriss, kein Nachbau).
// Koordinaten in Kacheln (1 Kachel = 4 m), +x = Osten, +z = Norden. Der Flughafen liegt um den Ursprung,
// drumherum endloses Umland (Felder, Baumreihen, Höfe, Landstraßen) mit Autobahn und Autobahnkreuz.
// Grundsatz: nur echte Hindernisse sind fest (Gebäude, Zaun, Tanks, Fahrwerke/Triebwerke, Masten, Stützen).
// Alles Erhöhte (Hochstraße, Fluggastbrücken, Schilderbrücken, Überführung, Vordächer, Flugzeugrümpfe und
// -flügel) ist nur Optik – darunter kann man durchfahren.

const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
const inR = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;

// ---- Flugfeld (luftseitig, eingezäunt)
export const AIRSIDE = R(-240, 34, 240, 168);
const RUNWAYS = [R(-210, 94, 210, 108), R(-210, 136, 210, 150)];              // zwei lange Bahnen (1,7 km × 56 m)
const TAXI = [R(-200, 80, 200, 86), R(-200, 120, 200, 126)];                    // parallele Rollwege
const CONNECT_X = [-180, -100, -20, 60, 140, 190];                               // Querverbindungen
const APRON = R(-70, 34, 90, 80);                                               // Vorfeld am Terminal
const HANGAR_APRON = R(-235, 34, -150, 80), CARGO_APRON = R(150, 34, 235, 80);
// ---- Gebäude (feste Rechtecke) – style, Höhe, Farbe
export const FEATURES = [
  { r: R(-56, 12, 56, 34), style: 'terminal', h: 16, color: 0xe8ecf0 },        // Terminal
  { r: R(-46, 34, -40, 56), style: 'pier', h: 7, color: 0xdfe4ea },             // Finger mit Gates
  { r: R(-3, 34, 3, 60), style: 'pier', h: 7, color: 0xdfe4ea },
  { r: R(40, 34, 46, 56), style: 'pier', h: 7, color: 0xdfe4ea },
  { r: R(-120, -44, -86, -14), style: 'garage', h: 15, color: 0xb8bcc2 },       // Parkhäuser
  { r: R(86, -44, 120, -14), style: 'garage', h: 15, color: 0xb8bcc2 },
  { r: R(100, 40, 106, 46), style: 'atctower', h: 52, color: 0xe2e6ea },           // Tower
  { r: R(-140, 40, -124, 54), style: 'firestation', h: 9, color: 0xe2e0da },    // Flughafen-Feuerwehr
  { r: R(160, 50, 184, 72), style: 'warehouse', h: 12, color: 0xc8ccd0 },       // Frachthallen
  { r: R(192, 50, 220, 72), style: 'warehouse', h: 12, color: 0xb0b6bc },
  { r: R(-30, -76, -10, -66), style: 'warehouse', h: 8, color: 0xd8d2c4 },      // Mietwagen-Center
];
// Hangars: offen zur Vorfeld-Seite (Norden), man kann hineinfahren; nur Rück- und Seitenwände sind fest
export const HANGARS = [R(-230, 40, -210, 62), R(-205, 40, -185, 62), R(-180, 40, -160, 62)];
// Tanklager: runde Tanks
const TANKS = [[170, -30, 5], [184, -30, 5], [198, -30, 5], [170, -16, 5], [184, -16, 5], [198, -16, 5]];
const TANKYARD = R(160, -40, 210, -6);
// Geparkte Flugzeuge [x, z, Richtung (0 = Nase nach Süden zum Gebäude, 1 = Norden, 2 = Osten, 3 = Westen)]
const PLANES = [[-56, 47, 0, 1], [-30, 47, 0, 1], [-14, 51, 0, 1], [14, 51, 0, 1], [30, 47, 0, 1], [56, 47, 0, 1],
  [-220, 52, 1, 0.8], [-195, 52, 1, 0.8], [-170, 52, 1, 0.8], [172, 77, 0, 1.1], [205, 77, 0, 1.1], [75, 70, 2, 0.8]];
// ---- Landseite
const FORECOURT = R(-60, 2, 60, 10);                                            // Vorfahrt (unten Ankunft, oben Hochstraße Abflug)
const CURB = R(-60, 10, 60, 12);
const LOTS = [R(-80, -50, -6, -14), R(6, -50, 80, -14)];                        // Parkplätze
const RING = { z0: -60, z1: -54, x0: -260, x1: 260, n0: 172, n1: 178 };         // Ringstraße um den Flughafen
const HWY = { z0: -112, z1: -98 };                                              // Autobahn Ost-West (endlos)
const HWY_NS = { x0: 312, x1: 326 };                                             // Autobahn Nord-Süd (endlos), Kreuz bei (319, -105)
const FUELSITE = R(20, -72, 44, -60);                                           // Flughafen-Tankstelle am Zubringer

export function airportStart() { return { x: -1 * TILE, z: 4 * TILE, yaw: Math.PI / 2 }; }   // Vorfahrt am Terminal

// Was liegt auf der Kachel? → { type, kind, ... }
function classify(seed, gx, gz) {
  const x = gx + 0.5, z = gz + 0.5;
  // Autobahnen (endlos) und Kreuz
  if (z >= HWY.z0 && z < HWY.z1) {
    const d = Math.abs(z - (HWY.z0 + HWY.z1) / 2);
    if (x >= HWY_NS.x0 && x < HWY_NS.x1) return { type: T.ROAD, kind: 'cross' };
    return d < 0.6 ? { type: T.WALK, kind: 'median', ew: true } : { type: T.ROAD, kind: 'hwy', ew: true, lane: d };
  }
  if (x >= HWY_NS.x0 && x < HWY_NS.x1) {
    const d = Math.abs(x - (HWY_NS.x0 + HWY_NS.x1) / 2);
    return d < 0.6 ? { type: T.WALK, kind: 'median', ew: false } : { type: T.ROAD, kind: 'hwy', ew: false, lane: d };
  }
  if ((z >= HWY.z0 - 1 && z < HWY.z0) || (z >= HWY.z1 && z < HWY.z1 + 1) || (x >= HWY_NS.x0 - 1 && x < HWY_NS.x0) || (x >= HWY_NS.x1 && x < HWY_NS.x1 + 1))
    return { type: T.WALK, kind: 'shoulder' };
  // Ringstraße und Zubringer
  const onRingS = z >= RING.z0 && z < RING.z1 && x >= RING.x0 && x < RING.x1;
  const onRingN = z >= RING.n0 && z < RING.n1 && x >= RING.x0 && x < RING.x1;
  const onRingW = x >= RING.x0 && x < RING.x0 + 6 && z >= RING.z0 && z < RING.n1;
  const onRingE = x >= RING.x1 - 6 && x < RING.x1 && z >= RING.z0 && z < RING.n1;
  const onFeeder = x >= -4 && x < 4 && z >= HWY.z1 && z < RING.z0;                // Zubringer zur Autobahn
  const onFeederE = z >= -84 && z < -78 && x >= RING.x1 && x < HWY_NS.x0;         // Verbindung Ostring → Nord-Süd-Autobahn
  const onLoop = (x >= -66 && x < -60 || x >= 60 && x < 66) && z >= RING.z1 && z < 12;   // Schleifen zur Vorfahrt
  const onLotRoad = z >= -14 && z < -10 && x >= -86 && x < 86;
  if (onRingS || onRingN || onRingW || onRingE || onFeeder || onFeederE || onLoop || onLotRoad)
    return { type: T.ROAD, kind: 'road', ns: onRingW || onRingE || onFeeder || onLoop };
  if (inR(FORECOURT, x, z)) return { type: T.ROAD, kind: 'forecourt' };
  if (inR(CURB, x, z) || (z >= 0 && z < 2 && x >= -60 && x < 60)) return { type: T.WALK, kind: 'curb' };
  if (inR(FUELSITE, x, z)) return { type: T.PLAZA, kind: 'fuel' };
  for (const l of LOTS) if (inR(l, x, z)) return { type: T.PLAZA, kind: 'lot' };
  // Flugfeld
  if (inR(AIRSIDE, x, z)) {
    for (const r of RUNWAYS) if (inR(r, x, z)) return { type: T.ROAD, kind: 'runway', r };
    for (const r of TAXI) if (inR(r, x, z)) return { type: T.ROAD, kind: 'taxi', ew: true };
    for (const cx of CONNECT_X) if (x >= cx - 3 && x < cx + 3 && z >= 80 && z < 150) return { type: T.ROAD, kind: 'taxi', ew: false };
    if (inR(APRON, x, z) || inR(HANGAR_APRON, x, z) || inR(CARGO_APRON, x, z)) return { type: T.PLAZA, kind: 'apron' };
    const edge = x < AIRSIDE.x0 + 1 || x >= AIRSIDE.x1 - 1 || z < AIRSIDE.z0 + 1 || z >= AIRSIDE.z1 - 1;
    if (edge) {
      // Zaun mit Toren: am Südrand neben dem Terminal, an Ost-/Westseite und im Norden
      const gate = (Math.abs(x - -100) < 4 || Math.abs(x - 130) < 4) && z < AIRSIDE.z0 + 1
        || Math.abs(z - 100) < 4 || Math.abs(z - 60) < 4 || (z >= AIRSIDE.z1 - 1 && Math.abs(x) < 6);
      return gate ? { type: T.ROAD, kind: 'gate' } : { type: T.GRASS, kind: 'fence', ew: z < AIRSIDE.z0 + 1 || z >= AIRSIDE.z1 - 1 };
    }
    return { type: T.GRASS, kind: 'infield' };
  }
  // Landseite rund ums Terminal: Rasen, Bäume
  if (x >= RING.x0 && x < RING.x1 && z >= RING.z0 && z < RING.n1) return { type: T.GRASS, kind: 'landscape' };
  // Umland: Felder, Baumreihen, Landstraßen, Höfe
  const roadA = Math.abs(((x % 96) + 96) % 96 - 48) < 1 && z > RING.n1, roadB = Math.abs(((z % 88) + 88) % 88 - 30) < 1 && (z > RING.n1 || z < HWY.z0);
  if (roadA || roadB) return { type: T.ROAD, kind: 'country' };
  const fx = Math.floor(x / 24), fz = Math.floor(z / 18), crop = mulberry32(hash(seed ^ 0xf1e1d, fx, fz))();
  return { type: T.GRASS, kind: 'field', crop, row: ((x % 24) + 24) % 24 < 1 || ((z % 18) + 18) % 18 < 1 };
}

const CROPS = [[0x9cb84a, 0x93ae44], [0xd8c35a, 0xcfba52], [0x7aa548, 0x72a044], [0xb89a62, 0xb0925a], [0xa7c15a, 0x9fba54]];

export function generateAirportChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK, ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(seed ^ 0xa1e0, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N).fill(BIOME.AIRPORT), tileBiome2 = new Uint8Array(N).fill(BIOME.AIRPORT);
  const tileMix = new Float32Array(N), solidAt = new Int16Array(N).fill(-1), paint = new Uint32Array(N);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [];
  const info = new Array(N);
  const X0 = ox * TILE, Z0 = oz * TILE, X1 = (ox + CHUNK) * TILE, Z1 = (oz + CHUNK) * TILE;
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = classify(seed, ox + i, oz + j), par = (ox + i + oz + j) & 1;
    info[k] = c; tiles[k] = c.type;
    if (c.kind === 'runway') paint[k] = par ? 0x3a3d42 : 0x383b40;
    else if (c.kind === 'taxi') paint[k] = par ? 0x4a4d52 : 0x474a4f;
    else if (c.kind === 'apron') paint[k] = par ? 0xb4b6b4 : 0xaeb0ae;
    else if (c.kind === 'lot' || c.kind === 'fuel') paint[k] = par ? 0x5a5d62 : 0x56595e;
    else if (c.kind === 'field') paint[k] = c.row ? 0x6a8a3a : CROPS[Math.floor(c.crop * CROPS.length)][par];
    else if (c.kind === 'infield' || c.kind === 'landscape' || c.kind === 'fence') paint[k] = par ? 0x86b05a : 0x80aa55;
  }
  const st = airportStart();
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
  const own = (x, z) => x >= X0 && x < X1 && z >= Z0 && z < Z1;                       // Einzelobjekt gehört diesem Chunk

  // ---- Gebäude (je Chunk ein Ausschnitt, damit auch riesige Gebäude nicht wegploppen)
  for (const f of FEATURES) {
    const mx0 = f.r.x0 * TILE, mx1 = f.r.x1 * TILE, mz0 = f.r.z0 * TILE, mz1 = f.r.z1 * TILE;
    if (!touches(mx0, mx1, mz0, mz1)) continue;
    addSolid(mx0 + 0.2, mx1 - 0.2, mz0 + 0.2, mz1 - 0.2, 'building');
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) if (inR(f.r, ox + i + 0.5, oz + j + 0.5)) tiles[at(i, j)] = T.LOT;
    buildings.push({ style: f.style, x0: mx0, z0: mz0, w: mx1 - mx0, d: mz1 - mz0, h: f.h, color: f.color, clip: clipOf(f.r), seed: 0, floors: 1, roof: 0, side: 0 });
  }
  for (const h of HANGARS) {
    const mx0 = h.x0 * TILE, mx1 = h.x1 * TILE, mz0 = h.z0 * TILE, mz1 = h.z1 * TILE;
    if (!touches(mx0, mx1, mz0, mz1)) continue;
    addSolid(mx0, mx1, mz0, mz0 + 1.2, 'wall');                                               // Rückwand (Süden)
    addSolid(mx0, mx0 + 1.2, mz0, mz1, 'wall'); addSolid(mx1 - 1.2, mx1, mz0, mz1, 'wall');    // Seitenwände
    buildings.push({ style: 'hangar', x0: mx0, z0: mz0, w: mx1 - mx0, d: mz1 - mz0, h: 22, color: 0xd6dade, clip: clipOf(h), seed: 0, floors: 1, roof: 0, side: 0 });
  }
  // Tanks (rund, fest)
  for (const [tx, tz, r] of TANKS) {
    const x = tx * TILE, z = tz * TILE, rr = r * TILE * 0.9;
    if (!touches(x - rr, x + rr, z - rr, z + rr)) continue;
    addSolid(x - rr * 0.85, x + rr * 0.85, z - rr * 0.85, z + rr * 0.85, 'tank');
    if (own(x, z)) trees.push({ x, z, kind: 'fueltank', size: rr, rot: 0 });
  }
  // Geparkte Flugzeuge: nur Fahrwerke und Triebwerke sind fest, unter Rumpf und Flügeln kann man durchfahren
  for (const [px, pz, dir, sc] of PLANES) {
    const x = px * TILE, z = pz * TILE, L = 38 * sc, S = 34 * sc;
    if (!touches(x - S, x + S, z - S, z + S)) continue;
    const rot = [Math.PI, 0, Math.PI / 2, -Math.PI / 2][dir], fx = Math.sin(rot), fz = Math.cos(rot), sx = fz, sz = -fx;
    const pt = (a, b) => [x + fx * a + sx * b, z + fz * a + sz * b];
    for (const [a, b, r] of [[L * 0.38, 0, 0.6], [-L * 0.05, 3 * sc, 0.9], [-L * 0.05, -3 * sc, 0.9], [L * 0.05, 7.5 * sc, 1.6], [L * 0.05, -7.5 * sc, 1.6]]) {
      const [qx, qz] = pt(a, b);
      if (touches(qx - r, qx + r, qz - r, qz + r)) addSolid(qx - r, qx + r, qz - r, qz + r, 'plane');
    }
    if (own(x, z)) trees.push({ x, z, kind: 'airliner', size: sc, rot });
  }
  // Fluggastbrücken (nur Optik) von den Fingern zu den Flugzeugen am Vorfeld
  for (const [px, pz, dir] of PLANES.slice(0, 6)) {
    const pierX = px < -40 ? -40 : px < -3 ? -3 : px < 3 ? 3 : px < 40 ? 40 : 46;
    const fromX = px < 0 ? (px < -40 ? -46 : -3) : (px > 40 ? 46 : 3);
    const x0 = Math.min(fromX, px) * TILE, x1 = Math.max(fromX, px) * TILE, z = (pz - 3) * TILE;
    if (own((x0 + x1) / 2, z)) decor.push({ kind: 'jetbridge', x: x0, z, x1, c: px < 0 ? -1 : 1 });
  }
  // Hochstraße (Abflugebene) über der Vorfahrt, mit Stützen am Gehweg (fest, klein)
  if (touches(FORECOURT.x0 * TILE, FORECOURT.x1 * TILE, FORECOURT.z0 * TILE, FORECOURT.z1 * TILE + 8)) {
    // Abflugebene nur über der terminalnahen Spur (die Ankunftsspur bleibt offen, man sieht das Auto)
    const c = clipOf(R(FORECOURT.x0, FORECOURT.z1 - 3, FORECOURT.x1, FORECOURT.z1));
    if (c.x1 > c.x0 && c.z1 > c.z0) decor.push({ kind: 'overpass', x: c.x0, z: c.z0, x1: c.x1, z1: c.z1, c: 0 });
    for (let gx = FORECOURT.x0 + 6; gx < FORECOURT.x1; gx += 12) for (const gz of [FORECOURT.z1 + 0.3]) {
      const x = gx * TILE, z = gz * TILE;
      if (own(x, z)) { addSolid(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 'pillar'); trees.push({ x, z, kind: 'pillar', size: 1, rot: 0 }); }
    }
  }
  // Überführung am Autobahnkreuz: Nord-Süd-Autobahn als Brücke über die Ost-West-Autobahn (Stützen im Mittelstreifen)
  {
    const bx0 = (HWY_NS.x0 - 1) * TILE, bx1 = (HWY_NS.x1 + 1) * TILE, bz0 = (HWY.z0 - 2) * TILE, bz1 = (HWY.z1 + 2) * TILE;
    if (touches(bx0, bx1, bz0, bz1)) {
      const c = { x0: Math.max(bx0, X0), z0: Math.max(bz0, Z0), x1: Math.min(bx1, X1), z1: Math.min(bz1, Z1) };
      decor.push({ kind: 'bridge', x: c.x0, z: c.z0, x1: c.x1, z1: c.z1, c: 1 });
      for (const gx of [HWY_NS.x0 + 2, HWY_NS.x1 - 2]) {
        const x = gx * TILE, z = (HWY.z0 + HWY.z1) / 2 * TILE;
        if (own(x, z)) { addSolid(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 'pillar'); trees.push({ x, z, kind: 'pillar', size: 1.2, rot: 0 }); }
      }
    }
  }
  // Schilderbrücken über Autobahn und Ringstraße (Pfosten am Rand, fest und schmal)
  for (const gx of [-180, -20, 140, 420]) {
    const x = gx * TILE, z = (HWY.z0 + HWY.z1) / 2 * TILE;
    if (own(x, z)) {
      for (const s of [-1, 1]) addSolid(x - 0.3, x + 0.3, z + s * 7.5 * TILE - 0.3, z + s * 7.5 * TILE + 0.3, 'post');
      trees.push({ x, z, kind: 'gantry', size: 1, rot: 0, span: 7.5 * TILE });
    }
  }
  // Tankstelle am Zubringer
  const stations = [];
  if (touches(FUELSITE.x0 * TILE, FUELSITE.x1 * TILE, FUELSITE.z0 * TILE, FUELSITE.z1 * TILE)) {
    const srand = mulberry32(hash(seed ^ 0xf0e1, cx, cz));
    const s = placeStation({ ox, oz, rand: srand, solids, solidAt, buildings, id: `${cx},${cz}`,
      ok: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && info[at(i, j)].kind === 'fuel' && solidAt[at(i, j)] < 0,
      road: (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && tiles[at(i, j)] === T.ROAD,
      mark: () => {} });
    if (s) stations.push(s);
  }

  // ---- Bodenmarkierungen, Zaun, Kleinteile, Umland
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = info[k], gx = ox + i, gz = oz + j, x = (gx + 0.5) * TILE, z = (gz + 0.5) * TILE;
    if (solidAt[k] >= 0 && tiles[k] === T.LOT) continue;
    switch (c.kind) {
      case 'runway': {
        const r = c.r, mz = (r.z0 + r.z1) / 2;
        if (Math.floor(mz) === gz && gx % 6 < 3) decor.push({ kind: 'mark', x, z: mz * TILE, w: TILE, d: 0.9, c: 0xf4f4f0 });   // Mittellinie
        if (gx < r.x0 + 4 || gx >= r.x1 - 4) { if ((gz - r.z0) % 2 === 1 && gz > r.z0 && gz < r.z1 - 1) decor.push({ kind: 'mark', x, z, w: TILE * 0.9, d: TILE * 0.55, c: 0xf4f4f0 }); }   // Schwelle
        else if ((gx < r.x0 + 22 || gx >= r.x1 - 22) && (gx % 8 < 3) && (gz === r.z0 + 3 || gz === r.z1 - 4)) decor.push({ kind: 'mark', x, z, w: TILE, d: TILE * 0.5, c: 0xf4f4f0 });   // Aufsetzzone
        if (gz === r.z0 || gz === r.z1 - 1) decor.push({ kind: 'mark', x, z: gz === r.z0 ? (gz + 0.15) * TILE : (gz + 0.85) * TILE, w: TILE, d: 0.4, c: 0xf4f4f0 });   // Randlinie
        if ((gz === r.z0 || gz === r.z1 - 1) && gx % 8 === 0) trees.push({ x, z, kind: 'edgelight', size: 1, rot: 0 });
        if (rand() < 0.012) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      }
      case 'taxi':
        if ((c.ew ? (gz === 82 || gz === 122) : (((gx % 80) + 80) % 80 === 0 || CONNECT_X.includes(gx)))) decor.push({ kind: 'mark', x, z, w: c.ew ? TILE : 0.35, d: c.ew ? 0.35 : TILE, c: 0xf2c230 });
        if (rand() < 0.015) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'apron':
        if (gx % 10 === 0) decor.push({ kind: 'mark', x, z, w: 0.3, d: TILE, c: 0xf2c230 });                        // Standplatz-Linien
        if (rand() < 0.012) addProp(rand() < 0.5 ? 'baggage' : 'tug', x, z, rand() * 6);
        else if (rand() < 0.008) addProp('cone', x, z);
        break;
      case 'hwy':
        if ((c.ew ? gx : gz) % 3 === 0 && Math.abs(c.lane - 3.6) < 0.5) decor.push({ kind: 'dash', x, z, c: 0 });
        if ((c.ew ? gx : gz) % 3 === 0 && Math.abs(c.lane - 4.6) < 0.5) decor.push({ kind: 'dash', x, z, c: 0 });
        if (rand() < 0.02) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'median': if ((c.ew ? gx : gz) % 2 === 0) decor.push({ kind: 'mark', x, z, w: c.ew ? TILE : 0.5, d: c.ew ? 0.5 : TILE, c: 0xb8bcc0 }); break;
      case 'road': case 'forecourt': case 'country':
        if (rand() < 0.02) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
        break;
      case 'curb':
        if (gx % 6 === 0 && !isStart(i, j)) addProp('lamp', x, z);
        else if (rand() < 0.08) addProp('trash', x, z);
        break;
      case 'lot':
        if (gz % 4 === 0) decor.push({ kind: 'mark', x, z, w: TILE, d: 0.25, c: 0xe8e8e4 });
        else if (rand() < 0.35) addProp('parked', x, z, Math.PI / 2 * (gz % 2 ? 1 : -1), [0xd8d8d2, 0x2a2f38, 0x8a1c1c, 0x3a4a5a, 0x5a5f66, 0xc9a227][Math.floor(rand() * 6)]);
        break;
      case 'fence':
        trees.push({ x, z, kind: 'fence', size: 1, rot: c.ew ? 0 : 1 });
        addSolid(c.ew ? x - TILE / 2 : x - 0.15, c.ew ? x + TILE / 2 : x + 0.15, c.ew ? z - 0.15 : z - TILE / 2, c.ew ? z + 0.15 : z + TILE / 2, 'fence');
        break;
      case 'infield':
        if (rand() < 0.01) addProp('cone', x, z);
        break;
      case 'landscape':
        if (rand() < 0.03 && !isStart(i, j)) { addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 'tree'); trees.push({ x, z, kind: 'oak', size: 0.9 + rand() * 0.3, rot: rand() }); }
        break;
      case 'field': {
        if (c.row && rand() < 0.35) { addSolid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 'tree'); trees.push({ x, z, kind: rand() < 0.6 ? 'oak' : 'pine', size: 0.9 + rand() * 0.3, rot: rand() }); }
        else if (rand() < 0.004) addProp('hay', x, z, rand() * 3);
        break;
      }
    }
  }
  // kleine Höfe und Häuser im Umland (fest), nicht auf Straßen
  if (!touches(RING.x0 * TILE - 200, (HWY_NS.x1 + 4) * TILE, (HWY.z0 - 4) * TILE, RING.n1 * TILE + 40) && rand() < 0.35) {
    for (let t = 0; t < 8; t++) {
      const i = 1 + Math.floor(rand() * 11), j = 1 + Math.floor(rand() * 11), w = 2 + Math.floor(rand() * 2), d = 2;
      let ok = true;
      for (let a = i - 1; a <= i + w && ok; a++) for (let b = j - 1; b <= j + d && ok; b++) if (a < 0 || b < 0 || a >= CHUNK || b >= CHUNK || info[at(a, b)].kind !== 'field' || solidAt[at(a, b)] >= 0) ok = false;
      if (!ok) continue;
      const x0 = (ox + i) * TILE, z0 = (oz + j) * TILE;
      addSolid(x0 + 0.4, x0 + w * TILE - 0.4, z0 + 0.4, z0 + d * TILE - 0.4, 'building');
      for (let a = i; a < i + w; a++) for (let b = j; b < j + d; b++) tiles[at(a, b)] = T.LOT;
      buildings.push({ x0, z0, w: w * TILE, d: d * TILE, style: rand() < 0.5 ? 'farmhouse' : 'casa', floors: 1, color: [0xf2efe6, 0xe8dcc4, 0xd8c8a8][Math.floor(rand() * 3)], roof: rand() * 0.6, side: 0, seed: rand() });
      break;
    }
  }
  return { cx, cz, biome: BIOME.AIRPORT, boosts: [], stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, paint, vLines: [], hLines: [] };
}
