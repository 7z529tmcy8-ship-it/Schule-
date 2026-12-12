import { hash, mulberry32 } from '../core/rng.js';
import { fbm, valueNoise } from '../core/noise.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { generateHannoverChunk } from './hannover.js';
import { placeStation, stationAllowed } from './stations.js';
import { generateCostaChunk } from './costa.js';
import { generateRioneChunk } from './rione.js';
import { generateBayChunk } from './bay.js';
import { generateAirportChunk } from './airport.js';
import { generateTerraChunk } from './terra.js';
import { generateNeonChunk } from './neon.js';
import { generateMilitaryChunk } from './military.js';
import { generateXmasChunk } from './xmas.js';
import { generateMarokkoChunk } from './marokko.js';
import { placeVillaPlots } from './villas.js';
import { island, landness, climate, islandStart, medCoast, lineDist as islLineDist, ISL_MED_T, ISL_MED_W } from './island.js';

// Erzeugt die DATEN eines Chunks (Kacheln, Gebäude, Hindernisse, Kleinteile, Münzen) – noch ohne Grafik.
// Gleicher Seed + gleiche Chunk-Koordinaten → immer derselbe Chunk.
//
// Themenwelten werden PRO KACHEL bestimmt (großflächiges Rauschen + etwas Zittern an den Rändern),
// dadurch gibt es große Gebiete mit natürlich ausgefransten Übergängen statt harter Chunk-Kanten.
// Straßen: Die Lage der Nord-Süd-Straße hängt nur von cx ab, die der Ost-West-Straße nur von cz.

export function roadColumn(seed, cx) { return 4 + (hash(seed ^ 0x51ed, cx, 0) % 8); }   // 4 … 11
export function roadRow(seed, cz) { return 4 + (hash(seed ^ 0x2c1b, 0, cz) % 8); }

// Geschwungene Pisten: Jede Chunk-Spalte hat eine Nord-Süd-Piste, jede Chunk-Zeile eine Ost-West-Piste.
// Ihre Mittellinie schlängelt sich per Rauschen hin und her (in Kachel-Einheiten, global gerechnet),
// deshalb passen die Stücke an den Chunk-Grenzen nahtlos zusammen.
const MEANDER = 9;        // maximale Auslenkung in Kacheln
const WAVE = 22;          // Länge einer Kurve in Kacheln
export function vCenter(seed, cx, gz) {
  const n = fbm(seed ^ 0x3333 ^ Math.imul(cx, 7919), gz / WAVE, cx * 3.7, 2);
  return cx * CHUNK + roadColumn(seed, cx) + 1 + (n - 0.5) * 2 * MEANDER;
}
export function hCenter(seed, cz, gx) {
  const n = fbm(seed ^ 0x4444 ^ Math.imul(cz, 104729), gx / WAVE, cz * 3.7, 2);
  return cz * CHUNK + roadRow(seed, cz) + 1 + (n - 0.5) * 2 * MEANDER;
}
// ---- Canyonland: wenige, lange Highways wie im Westen der USA (statt Pisten-Raster)
// Nord-Süd-Highways etwa alle 150 Kacheln (600 m), Ost-West-Highways schräg (Steigung 0,28) etwa alle 190 Kacheln;
// Lage unregelmäßig, nur sanfte Bögen, manche Linien fehlen ganz.
const HW_NS = 150, HW_EW = 190, HW_SLOPE = 0.28;
const hwX = (seed, k, gz) => k * HW_NS + (hash(seed ^ 0x1111, k, 0) % 50) + (fbm(seed ^ 0x2222, gz / 240, k * 3.1, 2) - 0.5) * 50;
const hwZ = (seed, k, gx) => k * HW_EW + HW_SLOPE * gx + (hash(seed ^ 0x3333, 0, k) % 60) + (fbm(seed ^ 0x4444, gx / 260, k * 2.7, 2) - 0.5) * 50;
const hwHasNS = (seed, k) => k === 0 || hash(seed ^ 0x1111, k, 7) % 4 !== 0;
const hwHasEW = (seed, k) => hash(seed ^ 0x3333, 7, k) % 3 !== 0;
export function highwayDist(seed, gx, gz) {
  let d = 99;
  const kn = Math.round((gx - 25) / HW_NS);
  for (let k = kn - 1; k <= kn + 1; k++) if (hwHasNS(seed, k)) d = Math.min(d, Math.abs(gx - hwX(seed, k, gz)));
  const ke = Math.round((gz - HW_SLOPE * gx - 30) / HW_EW);
  for (let k = ke - 1; k <= ke + 1; k++) if (hwHasEW(seed, k)) d = Math.min(d, Math.abs(gz - hwZ(seed, k, gx)) * 0.963);
  return d;
}
// ---- Interstate (Canyonland): breiter Highway Ost-West, je Richtung zwei Spuren, Mittelstreifen,
// Kleeblatt-Anschlüsse an jeder Kreuzung mit einem Nord-Süd-Highway (vier Schleifen + Einfädelungsspuren)
const IS_HALF = 3.6, IS_SHOULDER = 4.4, LOOP_R = 8, MERGE_LEN = LOOP_R * 3 + 12;
export const interstateZ = (seed, gx) => 40 + (fbm(seed ^ 0x5151, gx / 420, 1.3, 2) - 0.5) * 90;
function crossingsNear(seed, gx) {                     // Kreuzungen (Kachel-x, Kachel-z) mit Nord-Süd-Highways in der Nähe
  const out = [], kn = Math.round((gx - 25) / HW_NS);
  for (let k = kn - 1; k <= kn + 1; k++) {
    if (!hwHasNS(seed, k)) continue;
    let x = k * HW_NS + 25;
    for (let n = 0; n < 3; n++) x = hwX(seed, k, interstateZ(seed, x));
    out.push([x, interstateZ(seed, x)]);
  }
  return out;
}
// Rückgabe: 0 nichts, 1 Fahrbahn, 2 Seitenstreifen/Mittelstreifen (Gehweg-Kachel), Bit 4: Spurmarkierung hier
export function interstateTile(seed, gx, gz) {
  const d = gz - interstateZ(seed, gx), ad = Math.abs(d);
  let code = 0;
  if (ad < 0.6) code = 2;                                                  // Mittelstreifen
  else if (ad < IS_HALF) code = 1 | (Math.abs(ad - 2.1) < 0.3 ? 4 : 0);    // zwei Spuren je Richtung
  else if (ad < IS_SHOULDER) code = 2;
  for (const [cx, cz] of crossingsNear(seed, gx)) {
    const dx = gx - cx;
    if (Math.abs(dx) > MERGE_LEN + 2 && Math.abs(gz - cz) > LOOP_R * 2 + 8) continue;
    // Einfädelungsspur außen an beiden Fahrbahnen, läuft zu den Enden hin aus
    const taper = Math.max(0, 1 - Math.max(0, Math.abs(dx) - (MERGE_LEN - 10)) / 10);
    if (Math.abs(dx) < MERGE_LEN && ad >= IS_SHOULDER - 0.8 && ad < IS_SHOULDER - 0.8 + 1.6 * taper) code = 1;
    // vier Schleifen (Kleeblatt) in den Ecken zwischen Highway und Nord-Süd-Straße
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = cx + sx * (LOOP_R + 1.4), lz = cz + sz * (LOOP_R + IS_SHOULDER + 0.6);
      const r = Math.hypot(gx - lx, gz - lz);
      if (Math.abs(r - LOOP_R) < 1.0) code = 1;
      else if (code === 0 && Math.abs(r - LOOP_R) < 1.7) code = 2;
    }
  }
  return code;
}
// Bereich, der frei bleiben soll (keine Felsen/Gebäude/Schluchten): Highway-Korridor und Kleeblätter
export function interstateClear(seed, gx, gz) {
  if (Math.abs(gz - interstateZ(seed, gx)) < IS_SHOULDER + 3) return true;
  for (const [cx, cz] of crossingsNear(seed, gx)) if (Math.abs(gx - cx) < LOOP_R * 2 + 5 && Math.abs(gz - cz) < LOOP_R * 2 + IS_SHOULDER + 4) return true;
  return false;
}
export const interstateCrossings = crossingsNear;

// Startpunkt je Karte: Canyonland auf dem Highway 0, sonst Kreuzung des Pisten-Rasters
export function mapStart(seed, map) {
  if (map?.kind === 'island') return islandStart(seed);
  if (map?.kind === 'single' && map.biome === BIOME.CANYON) return { x: hwX(seed, 0, 0), z: 0 };
  return startTile(seed);
}

// Startpunkt: Kreuzung der Pisten von Spalte 0 und Zeile 0
export function startTile(seed) {
  let z = roadRow(seed, 0) + 1, x = 0;
  for (let k = 0; k < 4; k++) { x = vCenter(seed, 0, z); z = hCenter(seed, 0, x); }
  return { x, z };
}

const WORLD_SCALE = 20 * CHUNK;   // ein "Rauschfeld" ≈ 20 Chunks (1,3 km) → sehr große Gebiete
// Welt an einer globalen Kachelposition + weicher Übergang zur Nachbarwelt.
// Dschungel und Savanne sind die Hauptwelten, Wüste (sehr heiß) und Eiswelt (sehr kalt) seltener.
// Rückgabe: b = Hauptwelt, b2 = Nachbarwelt, w = Anteil der Nachbarwelt (0 … 0,5; 0,5 = genau auf der Grenze)
const BLEND = 0.025;   // Breite der Übergangszone in Rauschwerten (≈ 10–15 Kacheln, weich überblendet)
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export function biomeInfo(seed, ti, tj) {
  const temp = fbm(seed ^ 0x9876, ti / (WORLD_SCALE * 1.3), tj / (WORLD_SCALE * 1.3), 2);
  const wet = fbm(seed ^ 0x1234, ti / WORLD_SCALE, tj / WORLD_SCALE, 2);
  return climateBiome(temp, wet);
}
// Temperatur und Feuchte → Welt + weicher Übergang (gemeinsam für Weltreise und Inselwelt)
// mt/mw: ab welcher Wärme/Feuchte es mediterran wird (Inselwelt: weiter gefasst, damit eine Mittelmeerküste entsteht)
export function climateBiome(temp, wet, mt = 0.58, mw = 0.38) {
  // gemäßigt: feucht → Dschungel; trocken → Prärie (kühler) oder Savanne (heißer);
  // warm und nur mäßig trocken → Mittelmeer (weiße Häuser, Golfplätze, Weinhänge, Villen, Badeseen)
  const medi = temp > mt && wet > mw;
  const dry = temp < 0.5 ? BIOME.PRAIRIE : medi ? BIOME.COSTA : BIOME.SAVANNA;
  const mild = wet > 0.5 ? BIOME.JUNGLE : dry;
  let b, b2, m;
  if (temp < 0.3) { b = BIOME.ICE; b2 = mild; m = 0.3 - temp; }
  else if (temp > 0.7) {
    // heiß: sehr trocken → Canyonland, sonst Wüste (Übergang zwischen beiden über die Feuchte)
    if (wet < 0.47) { b = BIOME.CANYON; b2 = BIOME.DESERT; m = Math.min(temp - 0.7, 0.47 - wet); if (m === temp - 0.7) b2 = mild; }
    else { b = BIOME.DESERT; b2 = wet < 0.54 ? BIOME.CANYON : mild; m = wet < 0.54 ? Math.min(temp - 0.7, wet - 0.47) : temp - 0.7; }
  }
  else {
    b = mild;
    const cands = [[Math.abs(wet - 0.5), mild === BIOME.JUNGLE ? dry : BIOME.JUNGLE], [temp - 0.3, BIOME.ICE], [0.7 - temp, BIOME.DESERT]];
    if (mild === BIOME.COSTA) cands.push([temp - mt, BIOME.SAVANNA], [wet - mw, BIOME.SAVANNA]);
    else if (mild !== BIOME.JUNGLE) cands.push([Math.abs(temp - 0.5), dry === BIOME.PRAIRIE ? BIOME.SAVANNA : BIOME.PRAIRIE]);
    if (mild === BIOME.SAVANNA) {                                             // Grenze Savanne → Mittelmeer
      if (wet > mw) cands.push([mt - temp, BIOME.COSTA]);
      if (temp > mt) cands.push([mw - wet, BIOME.COSTA]);
    }
    cands.sort((x, y) => x[0] - y[0]);
    [m, b2] = cands[0];
  }
  return { b, b2, w: 0.5 * (1 - smooth(m / BLEND)) };
}
export const biomeAtTile = (seed, ti, tj) => biomeInfo(seed, ti, tj).b;

// Einstellungen je Welt
const CFG = [
  // Savanne: weite Grasflächen, Schirmakazien, Baobabs, Termitenhügel, Felsen, Rundhütten
  { ground: T.GRASS, build: 0.03, maxFloors: 1, plaza: 0, obst: [['acacia', 0.5], ['baobab', 0.12], ['termite', 0.23], ['kopje', 0.15]], obstChance: 0.11,
    styles: ['rondavel', 'rondavel', 'lodge'], colors: [0xc98a5a, 0xb87a4a, 0xd49a68] },
  // Dschungel
  { ground: T.GRASS, build: 0.05, maxFloors: 1, plaza: 0, obst: [['jungletree', 0.55], ['palm', 0.3], ['bush', 0.15]], obstChance: 0.42,
    styles: ['temple', 'stilt', 'stilt'], colors: [0x9a9a88, 0xc2a15a] },
  // Wüste
  { ground: T.SAND, build: 0.045, maxFloors: 1, plaza: 0, obst: [['cactus', 0.5], ['rock', 0.35], ['deadtree', 0.15]], obstChance: 0.11,
    styles: ['adobe', 'mesa', 'mesa'], colors: [0xd9a066, 0xe8c391, 0xc98b55] },
  // (Index 3) Eiswelt
  { ground: T.SNOW, build: 0.05, maxFloors: 1, plaza: 0, obst: [['pine', 0.7], ['crystal', 0.3]], obstChance: 0.24,
    styles: ['igloo', 'igloo', 'hut'], colors: [0x8b5a2b, 0x7a4b24, 0x9c6a3a] },
  // (Index 4) Prärie: weit und offen – einzelne Eichen, Findlinge, Steinmännchen, Büsche, Farmen und Windräder
  { ground: T.GRASS, build: 0.022, maxFloors: 1, plaza: 0, obst: [['oak', 0.35], ['boulder', 0.3], ['cairn', 0.15], ['shrub', 0.2]], obstChance: 0.05,
    styles: ['farmhouse', 'windmill', 'windmill'], colors: [0xb5442f, 0xf2efe6, 0xa8412c] },
  null, null,                                                                   // (5, 6) Stadt/Stadtwald nur auf der Hannover-Karte
  // (Index 7) Canyonland: rote Tafelberge und Felstürme, Wacholder, Felsnadeln, einzelne Blockhütten
  { ground: T.SAND, build: 0.03, maxFloors: 1, plaza: 0, obst: [['juniper', 0.45], ['redrock', 0.3], ['hoodoo', 0.25]], obstChance: 0.07,
    styles: ['butte', 'butte', 'butte', 'butte', 'butte', 'cabin'], colors: [0x8a5a3a, 0x7a4b2e] },
  // (Index 8) Mittelmeer: weiße Häuser mit Terrakotta, Palmen, Zypressen, Pinien (dazu Golf, Wein, Villen, Badeseen)
  { ground: T.GRASS, build: 0.045, maxFloors: 2, plaza: 0, obst: [['palm', 0.4], ['cypress', 0.4], ['stonepine', 0.2]], obstChance: 0.06,
    styles: ['casa'], colors: [0xf6f4ee, 0xf2eee4, 0xfaf6ea, 0xf3e9d6] },
  // (9) Golfplatz und (10) Weinhang: nur Flecken innerhalb der Mittelmeer-Landschaft, ohne Häuser
  { ground: T.GRASS, build: 0, maxFloors: 1, plaza: 0, obst: [['stonepine', 1]], obstChance: 0.025, styles: ['casa'], colors: [0xf6f4ee] },
  { ground: T.GRASS, build: 0, maxFloors: 1, plaza: 0, obst: [['cypress', 1]], obstChance: 0, styles: ['casa'], colors: [0xf6f4ee] },
];

// Schlucht in der Wüste: gewundenes Band aus Rauschen, nicht in Übergangszonen und nicht am Start
function canyonRaw(seed, gx, gz, map) {
  if (map?.kind === 'island') return false;
  const info = map?.kind === 'single' ? { b: map.biome, w: 0 } : biomeInfo(seed, gx, gz);
  if (info.w > 0.3) return false;
  if (info.b === BIOME.CANYON) {                                              // Canyonland: viele, breite Schluchten
    const st = mapStart(seed, map);
    if (Math.abs(gx - st.x) < 12 && Math.abs(gz - st.z) < 12) return false;
    return Math.abs(fbm(seed ^ 0x5ca1, gx / 60, gz / 60, 2) - 0.5) < 0.05;
  }
  return false;                                                               // Wüste: keine Schluchten mehr (dort trockene Flussbetten)
}
// Wüste: trockenes Flussbett (Wadi) – flach und befahrbar, dort wo früher Schluchten lagen
const wadiAt = (seed, gx, gz) => fbm(seed ^ 0x77ab, gx / 110, gz / 110, 2) >= 0.5 && Math.abs(fbm(seed ^ 0x5ca1, gx / 75, gz / 75, 2) - 0.5) < 0.035;
const hamadaAt = (seed, gx, gz) => fbm(seed ^ 0x4a3a, gx / 90, gz / 90, 2) > 0.6;                  // Steinwüste
// Liegt die Kachel auf einer Piste? 'v' = Nord-Süd, 'h' = Ost-West
function roadDir(seed, gx, gz) {
  const fx = Math.floor(gx / CHUNK), fz = Math.floor(gz / CHUNK);
  for (let f = fx - 1; f <= fx + 1; f++) if (Math.abs(gx + 0.5 - vCenter(seed, f, gz + 0.5)) < 1.05) return 'v';
  for (let f = fz - 1; f <= fz + 1; f++) if (Math.abs(gz + 0.5 - hCenter(seed, f, gx + 0.5)) < 1.05) return 'h';
  return null;
}
// Schlucht – außer wo eine Piste lange in ihr entlangliefe: dort bleibt ein Felsdamm stehen
// (Brücken gibt es so nur, wo eine Piste die Schlucht quert)
export function canyonAt(seed, gx, gz, map = null) {
  if (!canyonRaw(seed, gx, gz, map)) return false;
  // Canyonland hat kein Pisten-Raster (nur Highways, die per Brücke queren) → keine Felsdämme nötig
  const b = map?.kind === 'single' ? map.biome : map?.kind === 'island' ? null : biomeInfo(seed, gx, gz).b;
  if (b === BIOME.CANYON) return !interstateClear(seed, gx, gz);
  const dir = roadDir(seed, gx, gz);
  if (!dir) return true;
  let run = 1;
  for (const s of [-1, 1]) for (let n = 1; n <= 6; n++) {
    if (!canyonRaw(seed, dir === 'h' ? gx + s * n : gx, dir === 'v' ? gz + s * n : gz, map)) break;
    run++;
  }
  return run <= 9;
}

function pickWeighted(list, r) {
  for (const [k, p] of list) { if ((r -= p) < 0) return k; }
  return list[0][0];
}

// Spielplatz: flache, leere Graswiese. Alle Teile (Schanzen, Boost-Pads, Hindernisse) kommen aus dem
// Bau-Editor (src/modes/sandbox.js) als Welt-"extras", nicht aus dem Generator. Als Biom zählt die
// Prärie (offenes Grasland, kein Wasser) – so passen Boden, Stimmung und Minimap ohne Extra-Code.
function generateSandboxChunk(cx, cz) {
  const N = CHUNK * CHUNK;
  const tiles = new Uint8Array(N).fill(T.GRASS);
  const tileBiome = new Uint8Array(N).fill(BIOME.PRAIRIE);
  const tileBiome2 = new Uint8Array(N).fill(BIOME.PRAIRIE);
  const tileMix = new Float32Array(N);
  const solidAt = new Int16Array(N).fill(-1);
  return { cx, cz, biome: BIOME.PRAIRIE, tiles, tileBiome, tileBiome2, tileMix, solidAt,
    solids: [], buildings: [], trees: [], props: [], decor: [], coins: [], boosts: [], ramps: [], vLines: [], hLines: [] };
}

export function generateChunk(seed, cx, cz, map = null) {
  if (map?.kind === 'hannover') return generateHannoverChunk(seed, cx, cz);
  if (map?.kind === 'costa') return generateCostaChunk(seed, cx, cz);
  if (map?.kind === 'rione') return generateRioneChunk(seed, cx, cz);
  if (map?.kind === 'bay') return generateBayChunk(seed, cx, cz);
  if (map?.kind === 'airport') return generateAirportChunk(seed, cx, cz);
  if (map?.kind === 'terra') return generateTerraChunk(seed, cx, cz);
  if (map?.kind === 'night') return generateNeonChunk(seed, cx, cz);
  if (map?.kind === 'military') return generateMilitaryChunk(seed, cx, cz);
  if (map?.kind === 'xmas') return generateXmasChunk(seed, cx, cz);
  if (map?.kind === 'marokko') return generateMarokkoChunk(seed, cx, cz);
  if (map?.kind === 'sandbox') return generateSandboxChunk(cx, cz);
  const N = CHUNK * CHUNK;
  const tiles = new Uint8Array(N);
  const tileBiome = new Uint8Array(N);
  const tileBiome2 = new Uint8Array(N);     // Nachbarwelt (für weiche Übergänge)
  const tileMix = new Float32Array(N);      // Anteil der Nachbarwelt 0 … 0,5
  const solidAt = new Int16Array(N).fill(-1);
  const solids = [];     // Kollisions-Rechtecke in Weltmetern {minX, maxX, minZ, maxZ, kind}
  const buildings = [];
  const trees = [];      // feste Einzel-Hindernisse
  const props = [];      // zerstörbare Kleinteile
  const decor = [];      // reine Deko am Boden (Seerosen, Blumen, Risse im Eis …)
  const rand = mulberry32(hash(seed, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const ox = cx * CHUNK, oz = cz * CHUNK;   // erste Kachel des Chunks (global)

  // 0. Welt und Grundboden je Kachel
  const isl = map?.kind === 'island';
  const land = isl ? new Float32Array(N) : null;      // Inselwelt: Landanteil je Kachel (> 0 = Land)
  const prom = new Uint8Array(N);                      // Inselwelt, Mittelmeerküste: Promenade mit Palmen
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const gx = ox + i, gz = oz + j;
    let info;
    if (map?.kind === 'single') info = { b: map.biome, b2: map.biome, w: 0 };
    else if (isl) {
      const c = climate(seed, gx, gz);
      info = climateBiome(c.temp, c.wet, ISL_MED_T, ISL_MED_W);
      land[at(i, j)] = landness(seed, gx, gz);
      const mc = medCoast(seed, gx, gz, land[at(i, j)]);                // Mittelmeerküste im Südwesten
      if (mc > -BLEND) {
        const base = info.b === BIOME.COSTA ? info.b2 : info.b;
        info = mc > 0 ? { b: BIOME.COSTA, b2: base, w: 0.5 * (1 - smooth(mc / BLEND)) } : { b: base, b2: BIOME.COSTA, w: 0.5 * (1 - smooth(-mc / BLEND)) };
      }
    }
    else info = biomeInfo(seed, gx, gz);
    const k = at(i, j);
    tileBiome[k] = info.b; tileBiome2[k] = info.b2; tileMix[k] = info.w;
    tiles[k] = CFG[info.b].ground;
    if (isl) {
      const l = land[k];
      if (l <= -0.06) tiles[k] = T.SEA;                                   // tiefes Meer
      else if (l <= 0) tiles[k] = T.WATER;                                // flache Brandung
      else if (l < 0.035 && info.b !== BIOME.ICE) tiles[k] = T.SAND;      // Strand
      else if (l < 0.06 && info.b === BIOME.COSTA && info.w < 0.3) { tiles[k] = T.PLAZA; prom[k] = 1; }   // Mittelmeer: Promenade
    }
  }
  // In der Übergangszone mischen sich Pflanzen und Kleinteile beider Welten (zufällig nach Anteil)
  const mixBiome = k => (tileMix[k] > 0 && rand() < tileMix[k] ? tileBiome2[k] : tileBiome[k]);
  const centerBiome = tileBiome[at(8, 8)];
  const isGround = k => tiles[k] === CFG[tileBiome[k]].ground;

  // 1. Geschwungene Pisten (2 Kacheln breit) mit Randstreifen. Auch Pisten der Nachbar-Chunks
  //    können hereinschwingen, deshalb werden die Familien cx−1 … cx+1 bzw. cz−1 … cz+1 geprüft.
  const vLines = [], hLines = [];        // Mittellinien für Grafik und Münzen: [Familie, Werte je Zeile/Spalte]
  const bridgeW = new Uint8Array(N);                 // Inselwelt: Straße über Fluss/See (Steinbrücke)
  const bigIce = new Uint8Array(N), saltPan = new Uint8Array(N);
  if (isl) {
    // Straßennetz der Insel: Ring, Speichen, Küstenabzweige (nur Straßen in der Nähe prüfen)
    const I = island(seed), x0 = ox, x1 = ox + CHUNK, z0 = oz, z1 = oz + CHUNK;
    const near = I.roads.filter(r => r.box[0] < x1 && r.box[1] > x0 && r.box[2] < z1 && r.box[3] > z0);
    for (let j = 0; j < CHUNK && near.length; j++) for (let i = 0; i < CHUNK; i++) {
      const k = at(i, j);
      if (tiles[k] === T.SEA) continue;
      let d = 99;
      for (const r of near) d = Math.min(d, islLineDist(r.pts, ox + i + 0.5, oz + j + 0.5) / r.w);
      if (d < 1.05) tiles[k] = T.ROAD;
      else if (d < 2.05 && land[k] > 0) tiles[k] = T.WALK;
    }
  } else {
    // Weltreise (kind 'mix'): deutlich breitere Straßen als sonst
    const roadHalf = map?.kind === 'mix' ? 2.1 : 1.05;   // ≈17 m breit statt ≈8 m (gut doppelt so breit)
    const walkHalf = map?.kind === 'mix' ? 2.8 : 2.05;
    for (let f = cx - 1; f <= cx + 1; f++) vLines.push([f, Array.from({ length: CHUNK }, (_, j) => vCenter(seed, f, oz + j + 0.5))]);
    for (let f = cz - 1; f <= cz + 1; f++) hLines.push([f, Array.from({ length: CHUNK }, (_, i) => hCenter(seed, f, ox + i + 0.5))]);
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
      const k = at(i, j), canyon = tileBiome[k] === BIOME.CANYON, nearCanyon = canyon || tileBiome2[k] === BIOME.CANYON;
      let d = 99;
      if (!canyon || tileMix[k] > 0.25) {                       // Pisten-Raster (im Canyonland nur im Übergang, läuft dort aus)
        for (const [, cs] of vLines) d = Math.min(d, Math.abs(ox + i + 0.5 - cs[j]));
        for (const [, cs] of hLines) d = Math.min(d, Math.abs(oz + j + 0.5 - cs[i]));
      }
      if (nearCanyon) {                                         // Highways
        const hd = highwayDist(seed, ox + i + 0.5, oz + j + 0.5);
        if (hd < d) { d = hd; if (hd < 0.3 && (ox + i + oz + j) % 3 === 0) decor.push({ kind: 'dash', x: (ox + i + 0.5) * TILE, z: (oz + j + 0.5) * TILE, c: 0 }); }
      }
      if (d < roadHalf) tiles[k] = T.ROAD;
      else if (d < walkHalf) tiles[k] = T.WALK;
      if (canyon && tileMix[k] <= 0.25) {                       // Interstate mit Kleeblatt-Anschlüssen
        const it = interstateTile(seed, ox + i + 0.5, oz + j + 0.5);
        if (it & 1) tiles[k] = T.ROAD; else if (it & 2 && tiles[k] !== T.ROAD) tiles[k] = T.WALK;
        if (it & 4 && (ox + i) % 3 === 0) decor.push({ kind: 'dash', x: (ox + i + 0.5) * TILE, z: (oz + j + 0.5) * TILE, c: 0 });
      }
    }
  }
  // Freier Platz rund um den Start (auch über Chunk-Grenzen hinweg) – dort kreist die Garagen-Kamera
  const st = mapStart(seed, map);
  const isStart = (i, j) => Math.abs(ox + i - st.x) < 8 && Math.abs(oz + j - st.z) < 8;

  // 1a. Inselwelt: Seen und Flüsse (mit Sandufer); im Schnee frieren sie zu. Straßen darüber = Brücken.
  //     Tiefes Meer ist fest (Kartenrand).
  if (isl) {
    const I = island(seed);
    const rivers = I.rivers.filter(r => r.box[0] < ox + CHUNK && r.box[1] > ox && r.box[2] < oz + CHUNK && r.box[3] > oz);
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
      const k = at(i, j), gx = ox + i + 0.5, gz = oz + j + 0.5;
      if (tiles[k] === T.SEA) { solidAt[k] = solids.length; solids.push({ minX: (ox + i) * TILE, maxX: (ox + i + 1) * TILE, minZ: (oz + j) * TILE, maxZ: (oz + j + 1) * TILE, kind: 'sea' }); continue; }
      if (land[k] <= 0) continue;
      let wet = 99, bank = false;
      for (const L of I.lakes) {
        const d = Math.hypot(gx - L.x, gz - L.z) - L.r - (fbm(seed ^ 0x1a4e, gx / 9, gz / 9, 2) - 0.5) * 8;
        wet = Math.min(wet, d);
      }
      for (const r of rivers) wet = Math.min(wet, islLineDist(r.pts, gx, gz) - r.w);
      if (wet < 0) {
        const frozen = tileBiome[k] === BIOME.ICE;
        if (tiles[k] === T.ROAD) { bridgeW[k] = 1; continue; }
        tiles[k] = frozen ? T.ICE : T.WATER;
        if (frozen) bigIce[k] = 1;
      } else if (wet < 1.3 && tiles[k] !== T.ROAD && tiles[k] !== T.WALK && tileBiome[k] !== BIOME.ICE) tiles[k] = T.SAND;
    }
  }

  // 1b. Schluchten (Wüste): Felskante ist fest; wo eine Piste kreuzt, führt eine Hängebrücke hinüber
  const bridge = new Uint8Array(N);
  const canyonWalls = new Uint8Array(N);          // Bits: 1 = +x, 2 = −x, 4 = +z, 8 = −z (dort Felswand zeichnen)
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const gx = ox + i, gz = oz + j;
    if (!canyonAt(seed, gx, gz, map)) continue;
    const k = at(i, j);
    if (tiles[k] === T.ROAD) bridge[k] = 1;
    else {
      tiles[k] = T.CANYON;
      solidAt[k] = solids.length;
      solids.push({ minX: gx * TILE, maxX: (gx + 1) * TILE, minZ: gz * TILE, maxZ: (gz + 1) * TILE, kind: 'canyon' });
    }
    let m = 0;
    if (!canyonAt(seed, gx + 1, gz, map)) m |= 1;
    if (!canyonAt(seed, gx - 1, gz, map)) m |= 2;
    if (!canyonAt(seed, gx, gz + 1, map)) m |= 4;
    if (!canyonAt(seed, gx, gz - 1, map)) m |= 8;
    canyonWalls[k] = m;
  }

  // 1c. Turbo-Streifen auf der Piste (eigener Zufall, damit der Rest der Welt gleich bleibt)
  const boosts = [];
  const brand = mulberry32(hash(seed ^ 0xb005, cx, cz));
  if (isl && brand() < 0.25) {
    for (let tries = 0; tries < 10 && !boosts.length; tries++) {
      const i = 2 + Math.floor(brand() * 12), j = 2 + Math.floor(brand() * 12);
      if (tiles[at(i, j)] !== T.ROAD || bridgeW[at(i, j)] || isStart(i, j)) continue;
      const rz = tiles[at(i, j - 1)] === T.ROAD && tiles[at(i, j + 1)] === T.ROAD, rx = tiles[at(i - 1, j)] === T.ROAD && tiles[at(i + 1, j)] === T.ROAD;
      if (rz === rx) continue;
      boosts.push({ x: (ox + i + 0.5) * TILE, z: (oz + j + 0.5) * TILE, yaw: rz ? 0 : Math.PI / 2 });
    }
  }
  for (const vertical of isl ? [] : [true, false]) {
    if (brand() > 0.16) continue;
    const n = 3 + Math.floor(brand() * 10);
    const c = (vertical ? vLines : hLines)[1][1][n];
    const local = Math.floor(c - (vertical ? ox : oz));
    if (local < 0 || local >= CHUNK) continue;
    const [i, j] = vertical ? [local, n] : [n, local];
    if (tiles[at(i, j)] !== T.ROAD || bridge[at(i, j)] || isStart(i, j)) continue;
    boosts.push(vertical ? { x: c * TILE, z: (oz + n + 0.5) * TILE, yaw: 0 } : { x: (ox + n + 0.5) * TILE, z: c * TILE, yaw: Math.PI / 2 });
  }

  // 1d. Stunt-Rampen auf geraden Straßenstücken (eigener Zufall), höchstens eine pro Chunk, karten-übergreifend
  const ramps = [];
  const rrand = mulberry32(hash(seed ^ 0x7a2b, cx, cz));
  if (rrand() < 0.3) {
    for (let tries = 0; tries < 8 && !ramps.length; tries++) {
      const i = 2 + Math.floor(rrand() * 12), j = 2 + Math.floor(rrand() * 12), k = at(i, j);
      if (tiles[k] !== T.ROAD || bridge[k] || bridgeW[k] || isStart(i, j)) continue;
      const rz = tiles[at(i, j - 1)] === T.ROAD && tiles[at(i, j + 1)] === T.ROAD;
      const rx = tiles[at(i - 1, j)] === T.ROAD && tiles[at(i + 1, j)] === T.ROAD;
      if (rz === rx) continue;                                                     // nur auf geraden Stücken
      const x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE;
      if (boosts.some(b => Math.abs(b.x - x) < 6 && Math.abs(b.z - z) < 6)) continue;   // nicht auf einem Turbo-Streifen
      ramps.push({ x, z, yaw: rz ? 0 : Math.PI / 2 });
    }
  }

  // 2. Wasser: Flüsse im Dschungel, Oasen in der Wüste, zugefrorene Seen (mit Eislöchern) in der Eiswelt
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j);
    if (!isGround(k) || isStart(i, j)) continue;
    const b = tileBiome[k], gx = ox + i, gz = oz + j;
    if (isl) {
      // Inselwelt: Seen und Flüsse sind schon da – hier nur noch kleine Teiche, Oasen und Eisflächen
      const n = fbm(seed ^ 0x7777, gx / 9, gz / 9, 2);
      if (b === BIOME.ICE) { if (fbm(seed ^ 0x1ce1, gx / 24, gz / 24, 3) > 0.68) { tiles[k] = T.ICE; bigIce[k] = 1; } else if (n > 0.8) tiles[k] = T.ICE; }
      else if (b === BIOME.JUNGLE) { if (n > 0.76) tiles[k] = T.WATER; else if (n > 0.72) tiles[k] = T.SAND; }
      else if (n > 0.82) tiles[k] = T.WATER;
      continue;
    }
    if (b === BIOME.PRAIRIE) {
      // Teiche und schmale Bäche
      if (fbm(seed ^ 0x7777, gx / 9, gz / 9, 2) > 0.77 || Math.abs(fbm(seed ^ 0x4848, gx / 30, gz / 30, 3) - 0.5) < 0.018) tiles[k] = T.WATER;
    } else if (b === BIOME.SAVANNA) {
      if (fbm(seed ^ 0x7777, gx / 8, gz / 8, 2) > 0.78) tiles[k] = T.WATER;   // Wasserloch
    } else if (b === BIOME.JUNGLE) {
      // türkise Lagunen mit Sandstrand + gewundene Flüsse mit Sandufern
      const lag = fbm(seed ^ 0x7777, gx / 14, gz / 14, 3);
      const riv = Math.abs(fbm(seed ^ 0x4242, gx / 26, gz / 26, 3) - 0.5);
      if (lag > 0.64 || riv < 0.03) tiles[k] = T.WATER;
      else if (lag > 0.585 || riv < 0.05) tiles[k] = T.SAND;
    } else if (b === BIOME.COSTA) {
      // Badeseen mit hellem Sandstrand
      const lake = fbm(seed ^ 0x5ea5, gx / 16, gz / 16, 3);
      if (lake > 0.67) tiles[k] = T.WATER;
      else if (lake > 0.62) tiles[k] = T.SAND;
    } else if (b === BIOME.DESERT) {
      if (fbm(seed ^ 0x5a17, gx / 50, gz / 50, 2) > 0.72 && tileMix[k] < 0.3) { tiles[k] = T.PLAZA; saltPan[k] = 1; }   // Salzsee: hart und schnell
      else if (fbm(seed ^ 0x7777, gx / 9, gz / 9, 2) > 0.76) tiles[k] = T.WATER;    // Oase
    } else if (b === BIOME.ICE) {
      // große zugefrorene Seen: spiegelglatt, ohne Eislöcher – ideal zum Driften
      if (fbm(seed ^ 0x1ce1, gx / 24, gz / 24, 3) > 0.6) { tiles[k] = T.ICE; bigIce[k] = 1; continue; }
      const n = fbm(seed ^ 0x7777, gx / 9, gz / 9, 2);
      if (n > 0.78) tiles[k] = T.WATER;                                         // Eisloch – Vorsicht!
      else if (n > 0.62) tiles[k] = T.ICE;
    }
  }
  // 2a. Mittelmeer: Golfplätze (schneller Rasen, Bunker, Teiche) und Weinhänge als Flecken; Villen-Grundstücke
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j);
    if (tileBiome[k] !== BIOME.COSTA || tileMix[k] > 0.15 || !isGround(k) || isStart(i, j)) continue;
    const gx = ox + i, gz = oz + j;
    if (fbm(seed ^ 0x601f, gx / 60, gz / 60, 2) > 0.62) {
      tileBiome[k] = BIOME.GOLF;
      if (fbm(seed ^ 0x9d01, gx / 14, gz / 14, 2) > 0.7) tiles[k] = T.WATER;
      else if (fbm(seed ^ 0xb0b0, gx / 6, gz / 6, 2) > 0.66) tiles[k] = T.SAND;
    } else if (fbm(seed ^ 0x71e3, gx / 40, gz / 40, 2) > 0.62) tileBiome[k] = BIOME.VINE;
  }
  const gravel = new Uint8Array(N), pool = new Uint8Array(N);
  if (tileBiome.includes(BIOME.COSTA)) {
    const inC = (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK;
    placeVillaPlots({ ox, oz, rand, tiles, solidAt, buildings, trees, gravel, pool,
      addSolid: (minX, maxX, minZ, maxZ, kind) => { solids.push({ minX, maxX, minZ, maxZ, kind }); return solids.length - 1; },
      tree: (i, j, kind, r, jit) => {
        const x = (ox + i + 0.5) * TILE + (rand() - 0.5) * jit, z = (oz + j + 0.5) * TILE + (rand() - 0.5) * jit;
        solidAt[at(i, j)] = solids.length; solids.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, kind });
        trees.push({ x, z, kind, size: 0.85 + rand() * 0.35, rot: rand() });
      },
      addProp: (kind, x, z, yaw = 0) => props.push({ kind, x, z, yaw, id: `${cx},${cz},p${props.length}` }),
      ok: (i, j) => inC(i, j) && tileBiome[at(i, j)] === BIOME.COSTA && tileMix[at(i, j)] < 0.15 && isGround(at(i, j))
        && solidAt[at(i, j)] < 0 && !isStart(i, j) && !bridge[at(i, j)],
      road: (i, j) => inC(i, j) && (tiles[at(i, j)] === T.ROAD || tiles[at(i, j)] === T.WALK) && !bridge[at(i, j)] && !bridgeW[at(i, j)],
      chance: 0.1 });
  }
  const isT = (i, j, type) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && tiles[at(i, j)] === type;
  const nearWater = (i, j) => isT(i - 1, j, T.WATER) || isT(i + 1, j, T.WATER) || isT(i, j - 1, T.WATER) || isT(i, j + 1, T.WATER);

  // 2b. Tankstelle (ab und zu an einer Piste): Vorplatz wird gepflastert, Shop/Säulen sind fest
  const stations = [];
  const srand = mulberry32(hash(seed ^ 0x7a5c, cx, cz));
  srand();                                                   // erster Wurf = stationAllowed
  if (stationAllowed(seed, cx, cz, 0.34)) {
    const inC = (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK;
    const st = placeStation({ ox, oz, rand: srand, solids, solidAt, buildings, id: `${cx},${cz}`,
      ok: (i, j) => inC(i, j) && isGround(at(i, j)) && solidAt[at(i, j)] < 0 && !isStart(i, j) && !bridge[at(i, j)],
      road: (i, j) => inC(i, j) && (tiles[at(i, j)] === T.ROAD || tiles[at(i, j)] === T.WALK) && !bridge[at(i, j)] && !bridgeW[at(i, j)],
      mark: (i, j) => { tiles[at(i, j)] = T.PLAZA; } });
    if (st) stations.push(st);
  }

  // 3. Gebäude
  const fits = (i, j, w, d) => {
    if (i < 0 || j < 0 || i + w > CHUNK || j + d > CHUNK) return false;
    for (let a = i; a < i + w; a++) for (let c = j; c < j + d; c++) if (!isGround(at(a, c)) || isStart(a, c)) return false;
    return true;
  };
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j);
    if (!isGround(k) || isStart(i, j)) continue;
    const b = tileBiome[k], cfg = CFG[b];
    if (b === BIOME.CANYON && interstateClear(seed, ox + i, oz + j)) continue;   // Highway-Bereich frei
    let chance = cfg.build;
    let inTown = false;
    if (isl) {
      chance *= 0.4;
      for (const t of island(seed).towns) if (Math.hypot(ox + i - t.x, oz + j - t.z) < t.r) { chance = 0.09; inTown = true; break; }
    }
    if (rand() > chance) continue;
    let style = cfg.styles[Math.floor(rand() * cfg.styles.length)];
    // Windmühlen sind Einzelstücke: höchstens eine je Chunk, nie mitten im Ort (dort Bauernhöfe)
    if (style === 'windmill' && (inTown || buildings.some(x => x.style === 'windmill'))) style = 'farmhouse';
    if (isl && style === 'farmhouse' && buildings.filter(x => x.style === 'farmhouse').length >= 2) continue;   // Insel: max. 2 Höfe je Chunk
    const big = style === 'temple' || style === 'mesa' || style === 'farmhouse' || style === 'butte';
    const w = big ? 2 + Math.floor(rand() * 2) : 1 + Math.floor(rand() * 2);
    const d = big ? 2 + Math.floor(rand() * 2) : 1 + Math.floor(rand() * 2);
    if (!fits(i, j, w, d)) continue;
    const floors = 1 + Math.floor(rand() * rand() * cfg.maxFloors);
    const bd = {
      x0: (ox + i) * TILE, z0: (oz + j) * TILE, w: w * TILE, d: d * TILE,
      floors, style, color: cfg.colors[Math.floor(rand() * cfg.colors.length)],
      roof: rand(), side: Math.floor(rand() * 4), seed: rand(),
    };
    const id = solids.length;
    solids.push({ minX: bd.x0 + 0.3, maxX: bd.x0 + bd.w - 0.3, minZ: bd.z0 + 0.3, maxZ: bd.z0 + bd.d - 0.3, kind: 'building' });
    buildings.push(bd);
    for (let a = i; a < i + w; a++) for (let c = j; c < j + d; c++) { tiles[at(a, c)] = T.LOT; solidAt[at(a, c)] = id; }
  }

  // 3b. Canyonland: natürliche Felsbögen (zwei Pfeiler fest, darunter kann man durchfahren)
  for (let j = 1; j < CHUNK - 1; j++) for (let i = 1; i < CHUNK - 3; i++) {
    if (tileBiome[at(i, j)] !== BIOME.CANYON || rand() > 0.006 || interstateClear(seed, ox + i, oz + j)) continue;
    const horiz = rand() < 0.5, cells = horiz ? [[i, j], [i + 1, j], [i + 2, j]] : [[i, j], [i, j + 1], [i, j + 2]];
    if (!horiz && j + 2 >= CHUNK) continue;
    if (!cells.every(([a, c]) => isGround(at(a, c)) && solidAt[at(a, c)] < 0 && !isStart(a, c))) continue;
    for (const k of [0, 2]) {
      const [a, c] = cells[k], x0 = (ox + a) * TILE, z0 = (oz + c) * TILE;
      solidAt[at(a, c)] = solids.length;
      solids.push({ minX: x0 + 0.6, maxX: x0 + TILE - 0.6, minZ: z0 + 0.6, maxZ: z0 + TILE - 0.6, kind: 'rock' });
    }
    const [a0, c0] = cells[0];
    buildings.push({ x0: (ox + a0) * TILE, z0: (oz + c0) * TILE, w: (horiz ? 3 : 1) * TILE, d: (horiz ? 1 : 3) * TILE, style: 'rockarch', floors: 1, color: 0, roof: rand(), side: horiz ? 0 : 1, seed: rand() });
  }

  // 3c. Schilderbrücken über der Interstate vor jedem Kleeblatt (nur Optik, Pfosten auf dem Seitenstreifen)
  if (centerBiome === BIOME.CANYON) {
    for (const [cx0, cz0] of interstateCrossings(seed, ox + 8)) for (const sx of [-1, 1]) {
      const gx = cx0 + sx * (LOOP_R * 3 + 4), gz = interstateZ(seed, gx);
      if (gx >= ox && gx < ox + CHUNK && gz >= oz && gz < oz + CHUNK)
        trees.push({ x: gx * TILE, z: gz * TILE, kind: 'gantry', size: 1, rot: sx > 0 ? 1 : 0, span: IS_SHOULDER * TILE });
    }
  }

  // 4. Freie Flächen: Hindernisse, Palmen am Wasser und am Strand
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j);
    if (tiles[k] === T.SAND && tileBiome[k] === BIOME.JUNGLE && !isStart(i, j) && rand() < 0.14) {
      const x = (ox + i + 0.5) * TILE + (rand() - 0.5) * 1.4, z = (oz + j + 0.5) * TILE + (rand() - 0.5) * 1.4;
      const id = solids.length;
      solids.push({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5, kind: 'palm' });
      trees.push({ x, z, kind: 'palm', size: 0.9 + rand() * 0.4, rot: rand() });
      solidAt[k] = id;
      continue;
    }
    if (!isGround(k)) continue;
    const b = mixBiome(k), cfg = CFG[b];
    if (rand() < cfg.plaza) { tiles[k] = T.PLAZA; continue; }
    if (tileBiome[k] === BIOME.CANYON && interstateClear(seed, ox + i, oz + j)) continue;
    if (isStart(i, j)) continue;
    const shore = nearWater(i, j);
    let chance = cfg.obstChance;
    if (shore && b !== BIOME.ICE && b !== BIOME.GOLF && b !== BIOME.COSTA) chance = b === BIOME.SAVANNA ? 0.3 : 0.55;   // Ufer sind bewachsen
    if (rand() > chance) continue;
    let kind = pickWeighted(cfg.obst, rand());
    if (shore && b === BIOME.DESERT) kind = 'palm';           // Oase mit Palmen
    if (shore && b === BIOME.SAVANNA) kind = 'acacia';
    const x = (ox + i + 0.5) * TILE + (rand() - 0.5) * 1.4;
    const z = (oz + j + 0.5) * TILE + (rand() - 0.5) * 1.4;
    const r = { juniper: 0.7, redrock: 1.0, hoodoo: 0.6, rock: 0.9, jungletree: 0.7, bush: 0.8, crystal: 0.7, baobab: 1.0, termite: 0.8, kopje: 1.1, oak: 0.7, boulder: 1.0, cairn: 0.7, shrub: 0.8 }[kind] ?? 0.5;
    const id = solids.length;
    solids.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, kind });
    trees.push({ x, z, kind, size: 0.85 + rand() * 0.45, rot: rand() });
    solidAt[k] = id;
  }

  // 5. Zerstörbare Kleinteile und Boden-Deko
  const addProp = (kind, x, z, yaw = 0) => props.push({ kind, x, z, yaw, id: `${cx},${cz},p${props.length}` });
  const roadSide = (i, j) => {
    if (tiles[at(i, j)] !== T.WALK) return null;
    if (isT(i + 1, j, T.ROAD)) return [1, 0];
    if (isT(i - 1, j, T.ROAD)) return [-1, 0];
    if (isT(i, j + 1, T.ROAD)) return [0, 1];
    if (isT(i, j - 1, T.ROAD)) return [0, -1];
    return null;
  };
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), t = tiles[k], b = mixBiome(k);
    const x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE;
    const jx = () => (rand() - 0.5) * 2.4;
    const side = isStart(i, j) ? null : roadSide(i, j);
    const free = solidAt[k] < 0 && !isStart(i, j);
    if (b === BIOME.PRAIRIE) {
      // Weidezäune entlang der Pisten, Heuballen, Wildblumen
      if (side && rand() < 0.45) addProp('fence', x - side[0] * 0.9, z - side[1] * 0.9, side[0] !== 0 ? 0 : Math.PI / 2);
      else if (t === T.GRASS && free && rand() < 0.035) addProp('hay', x + jx(), z + jx(), rand() * 3);
      if (t === T.GRASS && rand() < 0.3) decor.push({ kind: 'wildflowers', x: x + jx(), z: z + jx(), c: rand() });
      if (t === T.GRASS && rand() < 0.2) decor.push({ kind: 'grasstuft', x: x + jx(), z: z + jx(), c: rand() });
    } else if (b === BIOME.SAVANNA) {
      if (side && rand() < 0.06) addProp('post', x - side[0] * 0.8, z - side[1] * 0.8);
      else if ((t === T.GRASS || t === T.WALK) && free && rand() < 0.14) addProp('tallgrass', x + jx(), z + jx(), rand() * 6);
      if (t === T.GRASS && rand() < 0.35) decor.push({ kind: 'drypatch', x: x + jx(), z: z + jx(), c: rand() });
    } else if (b === BIOME.JUNGLE) {
      if (side && rand() < 0.12) addProp('crate', x - side[0] * 1.0, z - side[1] * 1.0, rand() * 3);
      else if (t === T.GRASS && free && rand() < 0.16) addProp('fern', x + jx(), z + jx(), rand() * 6);
      if (t === T.WATER && !(isl && land[k] <= 0) && rand() < 0.35) decor.push({ kind: 'lily', x: x + jx(), z: z + jx(), c: rand() });
      if (t === T.GRASS && rand() < 0.3) decor.push({ kind: 'flowers', x: x + jx(), z: z + jx(), c: rand() });
    } else if (b === BIOME.CANYON) {
      if (side && rand() < 0.08) addProp('post', x - side[0] * 0.8, z - side[1] * 0.8);
      else if ((t === T.SAND || t === T.WALK) && free && rand() < 0.06) addProp('tallgrass', x + jx(), z + jx(), rand() * 6);
      if (t === T.SAND && rand() < 0.3) decor.push({ kind: 'pebbles', x: x + jx(), z: z + jx(), c: rand() });
    } else if (b === BIOME.DESERT) {
      const gx = ox + i, gz = oz + j, wadi = wadiAt(seed, gx, gz), ham = hamadaAt(seed, gx, gz);
      if (side && rand() < 0.1) addProp('barrel', x - side[0] * 1.1, z - side[1] * 1.1);
      else if (t === T.SAND && free) {
        const r = rand();
        if (r < (wadi ? 0.14 : 0.035)) addProp('dryshrub', x + jx(), z + jx(), rand() * 6);
        else if (r < 0.07 + (wadi ? 0.1 : 0)) addProp('cactusS', x + jx(), z + jx());
        else if (r < 0.095 + (wadi ? 0.1 : 0)) addProp('agave', x + jx(), z + jx(), rand() * 6);
        else if (r < 0.096 + (wadi ? 0.1 : 0) && !nearWater(i, j)) {             // kleine Kamel-Karawane
          for (let n = 0; n < 3; n++) addProp('camel', x + n * 2.6, z + (rand() - 0.5) * 1.2, Math.PI / 2 + (rand() - 0.5) * 0.4);
        }
        if (rand() < 0.004) decor.push({ kind: 'skull', x: x + jx(), z: z + jx(), c: rand() });
        if (rand() < 0.0006 && solidAt[k] < 0) {                                  // verlassenes Wrack im Sand
          const rot = rand() < 0.5 ? 1 : 0;
          solidAt[k] = solids.length; solids.push({ minX: rot ? x - 3.6 : x - 1.4, maxX: rot ? x + 3.6 : x + 1.4, minZ: rot ? z - 1.4 : z - 3.6, maxZ: rot ? z + 1.4 : z + 3.6, kind: 'wreck' });
          trees.push({ x, z, kind: 'rusttruck', size: rand(), rot });
        }
      }
      if (t === T.SAND && (wadi || ham) && rand() < 0.45) decor.push({ kind: 'pebbles', x: x + jx(), z: z + jx(), c: rand() });
      else if ((t === T.SAND || t === T.WALK) && !ham && rand() < 0.3) decor.push({ kind: 'ripple', x: x + jx(), z: z + jx(), c: rand() });
      if (t === T.SAND && !ham && rand() < 0.12) decor.push({ kind: 'dunegrass', x: x + jx(), z: z + jx(), c: rand() });
      if (saltPan[k] && rand() < 0.5) decor.push({ kind: 'saltcrack', x: x + jx() * 0.6, z: z + jx() * 0.6, c: rand() });
      if (t === T.SAND && nearWater(i, j) && rand() < 0.5) decor.push({ kind: 'reeds', x: x + jx() * 0.6, z: z + jx() * 0.6, c: rand() });
      if (t === T.WATER && rand() < 0.25) decor.push({ kind: 'lily', x: x + jx(), z: z + jx(), c: rand() });
      if (t === T.ROAD && rand() < 0.12) decor.push({ kind: 'sanddrift', x: x + jx() * 0.8, z: z + jx() * 0.8, c: rand() });
    } else if (b === BIOME.COSTA) {
      if (prom[k] && free && (ox + i) % 3 === 0 && rand() < 0.7) {                // Promenade: Palmen und Laternen
        solidAt[k] = solids.length; solids.push({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5, kind: 'palm' });
        trees.push({ x, z, kind: 'palm', size: 0.9 + rand() * 0.3, rot: rand() });
      } else if (prom[k] && free && rand() < 0.15) addProp('lamp', x, z);
      else if (t === T.SAND && free && (nearWater(i, j) || (isl && land[k] < 0.035)) && rand() < 0.3) {   // Strand: Schirm und Liege
        addProp('parasol', x, z); addProp('lounger', x + 1.2, z - 0.4);
      } else if (side && rand() < 0.08) addProp('planter', x - side[0] * 1.0, z - side[1] * 1.0);
      if (t === T.GRASS && rand() < 0.2) decor.push({ kind: 'flowers', x: x + jx(), z: z + jx(), c: rand() });
    } else if (b === BIOME.GOLF) {
      if (t === T.GRASS && free && rand() < 0.012) { decor.push({ kind: 'green', x, z, c: rand() }); addProp('flag', x + 0.6, z + 0.4); }
      else if (t === T.GRASS && free && rand() < 0.012) addProp('golfcart', x, z, rand() * 6.28);
    } else if (b === BIOME.VINE) {
      if (t === T.GRASS && (oz + j) % 2 === 0) decor.push({ kind: 'vines', x, z, c: rand() });
    } else if (b === BIOME.ICE) {
      if (side && rand() < 0.08) addProp('iceblock', x - side[0] * 1.1, z - side[1] * 1.1, rand() * 3);
      else if (t === T.SNOW && free && rand() < 0.035) addProp('snowman', x + jx(), z + jx(), rand() * 6);
      if (t === T.ICE && rand() < 0.3) decor.push({ kind: 'crack', x: x + jx(), z: z + jx(), c: rand() });
      if (t === T.WALK && side && rand() < 0.5) decor.push({ kind: 'snowedge', x: x + side[0] * 1.6, z: z + side[1] * 1.6, c: side[0] !== 0 ? 1 : 0 });
    }
  }

  // 6. Münzen
  const coins = [];
  const addCoin = (x, z) => coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
  // a) Reihen auf der Mitte der eigenen Pisten (folgen den Kurven)
  if (isl) for (let k = 0; k < N; k++) if (tiles[k] === T.ROAD && !bridgeW[k] && rand() < 0.03 && !isStart(k % CHUNK, (k / CHUNK) | 0)) addCoin((ox + (k % CHUNK) + 0.5) * TILE, (oz + ((k / CHUNK) | 0) + 0.5) * TILE);
  for (const vertical of isl ? [] : [true, false]) {
    if (rand() > (vertical ? 0.7 : 0.5)) continue;
    const k0 = Math.floor(rand() * (CHUNK - 5));
    const cs = (vertical ? vLines : hLines)[1][1];
    for (let n = 0; n < 5; n++) {
      const k = k0 + n, c = cs[k];
      const local = Math.floor(c - (vertical ? ox : oz));
      if (local < 0 || local >= CHUNK) continue;              // Kurve schwingt aus dem Chunk heraus
      if (vertical ? isStart(local, k) : isStart(k, local)) continue;   // nicht vor der Garagen-Kamera
      if (tiles[vertical ? at(local, k) : at(k, local)] !== T.ROAD) continue;   // nur wo die Piste wirklich liegt
      if (vertical) addCoin(c * TILE, (oz + k + 0.5) * TILE); else addCoin((ox + k + 0.5) * TILE, c * TILE);
    }
  }
  for (let k = 0; k < N; k++) if (tileBiome[k] === BIOME.GOLF && tiles[k] === T.GRASS && solidAt[k] < 0 && rand() < 0.04)   // d) Golfplatz: Abkürzung lohnt sich
    addCoin((ox + (k % CHUNK) + 0.5) * TILE, (oz + ((k / CHUNK) | 0) + 0.5) * TILE);
  let onIce = 0;                                     // c) Münzen auf großen Eisseen (zum Einsammeln beim Driften)
  for (let j = 1; j < CHUNK - 1 && onIce < 6; j += 2) for (let i = 1; i < CHUNK - 1 && onIce < 6; i += 2) {
    if (bigIce[at(i, j)] && rand() < 0.12) { addCoin((ox + i + 0.5) * TILE, (oz + j + 0.5) * TILE); onIce++; }
  }
  let risky = 0;                                     // b) riskante Stellen: Gassen und Ufer
  for (let j = 0; j < CHUNK && risky < 4; j++) for (let i = 0; i < CHUNK && risky < 4; i++) {
    const k = at(i, j);
    if ((!isGround(k) && tiles[k] !== T.PLAZA) || solidAt[k] >= 0) continue;
    const alley = (isT(i - 1, j, T.LOT) && isT(i + 1, j, T.LOT)) || (isT(i, j - 1, T.LOT) && isT(i, j + 1, T.LOT));
    const shore = isT(i - 1, j, T.WATER) + isT(i + 1, j, T.WATER) + isT(i, j - 1, T.WATER) + isT(i, j + 1, T.WATER) >= 2;
    if ((alley || shore) && rand() < 0.6) { addCoin((ox + i + 0.5) * TILE, (oz + j + 0.5) * TILE); risky++; }
  }

  // 7. Wüste fein: jede Kachel in vier Viertel – Dünen mit Licht- und Schattenkamm, Steinwüste, trockene Flussbetten,
  //    Salzseen, grüner Ring um die Oasen, Pisten mit vom Wind verwehten Rändern
  let sub = null;
  if (tileBiome.includes(BIOME.DESERT)) {
    sub = new Uint32Array(N * 4);
    const lerpC = (a, b, t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return ((((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t) << 16 | (((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t) << 8 | ((a & 255) + ((b & 255) - (a & 255)) * t)) >>> 0; };
    const dimC = (c, f) => ((Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f)) >>> 0;
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
      const k = at(i, j), t = tiles[k];
      if (tileBiome[k] !== BIOME.DESERT || tileMix[k] > 0.3 || bridge[k] || (t !== T.SAND && t !== T.ROAD && t !== T.WALK && t !== T.PLAZA)) continue;
      const green = t === T.SAND && nearWater(i, j);
      for (let n = 0; n < 4; n++) {
        const u = i + 0.25 + (n & 1) * 0.5, v = j + 0.25 + (n >> 1) * 0.5, sx = ox + u, sz = oz + v;
        const jit = (hash(seed ^ 0x5b, Math.floor(sx * 2), Math.floor(sz * 2)) & 255) / 255;
        const clump = fbm(seed ^ 0x5c1, sx / 5, sz / 5, 2);
        let dRoad = 9;
        for (const [, cs] of vLines) dRoad = Math.min(dRoad, Math.abs(sx - cs[j]));
        for (const [, cs] of hLines) dRoad = Math.min(dRoad, Math.abs(sz - cs[i]));
        let col;
        if (saltPan[k]) col = lerpC(0xf6f3ea, 0xe4dccb, clump);
        else if (t === T.ROAD || t === T.WALK || dRoad < 1.05) {
          col = lerpC(0xc4945c, 0xb88a54, clump);
          if (dRoad > 0.7) col = lerpC(col, 0xe8c991, (dRoad - 0.7) / 0.6);                   // verwehter Rand
        } else if (green) col = lerpC(0x8fb34e, 0xa6c260, clump);
        else if (hamadaAt(seed, sx, sz)) col = lerpC(0xc49a6a, 0xa8784e, clump);
        else if (wadiAt(seed, sx, sz)) col = lerpC(0xd8b685, 0xc29c6c, clump);
        else {
          const ridge = 0.5 + 0.5 * Math.sin(sx * 0.42 + sz * 0.16 + fbm(seed ^ 0xd0e, sx / 20, sz / 20, 2) * 7);
          col = ridge > 0.85 ? 0xf8e6b8 : ridge < 0.18 ? 0xd4aa6e : lerpC(0xe4c086, 0xf2d8a2, ridge);
        }
        sub[k * 4 + n] = dimC(col, 0.95 + jit * 0.1) || 0x010101;
      }
    }
  }

  return { cx, cz, biome: centerBiome, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids, buildings, trees, props, decor, coins, vLines, hLines,
    bridge, canyonWalls, boosts, ramps, bridgeW, stations, gravel, pool, sub };
}
