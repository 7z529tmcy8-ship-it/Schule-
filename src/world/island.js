import { hash, mulberry32 } from '../core/rng.js';
import { fbm } from '../core/noise.js';
import { BIOME } from './tiles.js';

// "Inselwelt": eine große, eigene Insel (eigener Grundriss, kein Nachbau).
// Alles hier ist rein rechnerisch aus dem Seed: Küste, Klima (Norden kalt, Süden heiß, Osten feucht),
// Seen, Flüsse, Straßennetz (Ring + Speichen + Küstenabzweige) und Orte mit eigenen Namen.
// Koordinaten in Kacheln (1 Kachel = 4 m), Inselmitte bei (0 | 0), +z = Norden.

export const R = 170;
export const ISL_MED_T = 0.52, ISL_MED_W = 0.3;      // ab hier mediterran (weiter gefasst als in der Weltreise)                 // Inselradius in Kacheln (~680 m)

const cache = new Map();
export function island(seed) {
  if (!cache.has(seed)) cache.set(seed, build(seed));
  return cache.get(seed);
}

// Landanteil: > 0 = Land. Ausgefranste Küste, Buchten, kleine Nebeninseln.
export function landness(seed, gx, gz) {
  const I = island(seed);
  const r = Math.hypot(gx, gz);
  let l = 1 - r / R + (fbm(seed ^ 0x15a, gx / 55, gz / 55, 3) - 0.5) * 0.75 + (fbm(seed ^ 0x27b, gx / 18, gz / 18, 2) - 0.5) * 0.12;
  for (const s of I.islets) {
    const d = Math.hypot(gx - s.x, gz - s.z);
    l = Math.max(l, 1 - d / s.r + (fbm(seed ^ 0x3c1, gx / 14, gz / 14, 2) - 0.5) * 0.5 - 0.15);
  }
  return l;
}

// Mittelmeerküste: fester Küstenabschnitt im Südwesten (Strand, Promenade, Villen, Golfplatz).
// Rückgabe: Abstand zum Rand des Abschnitts (> 0 = drin, in Landness-Einheiten) oder −1
const MED_A = -2.3, MED_SPAN = 0.6, MED_DEPTH = 0.3;
export function medCoast(seed, gx, gz, l = landness(seed, gx, gz)) {
  const da = Math.abs(Math.atan2(Math.sin(Math.atan2(gz, gx) - MED_A), Math.cos(Math.atan2(gz, gx) - MED_A)));
  return Math.min((MED_SPAN - da) * 0.5, MED_DEPTH - l);
}

// Klima → Welt (wie bei der Weltreise, nur nach Lage auf der Insel geordnet)
export function climate(seed, gx, gz) {
  // Grenzen verwirbeln (Domain Warp), damit sie nicht als gerade Linien quer über die Insel laufen
  const wz = (fbm(seed ^ 0x3a7, gx / 70, gz / 70, 3) - 0.5) * 150, wx = (fbm(seed ^ 0x4b8, gx / 70, gz / 70, 3) - 0.5) * 150;
  const temp = 0.5 - ((gz + wz) / R) * 0.42 + (fbm(seed ^ 0x9876, gx / 140, gz / 140, 2) - 0.5) * 0.25;
  const wet = 0.5 + ((gx + wx) / R) * 0.42 + (fbm(seed ^ 0x1234, gx / 120, gz / 120, 2) - 0.5) * 0.25;
  return { temp, wet };
}

function build(seed) {
  const rand = mulberry32(hash(seed ^ 0x15a7d, 3, 7));
  const islets = [];
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * Math.PI * 2 + 0.6 + rand() * 0.8, d = R * (1.12 + rand() * 0.12);
    islets.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 16 + rand() * 10 });
  }
  // Seen im Inland
  const lakes = [];
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI * 2 + 1.1 + rand() * 0.6, d = R * (0.3 + rand() * 0.2);
    lakes.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 11 + rand() * 8 });
  }
  const pre = { islets };
  cache.set(seed, pre);                              // landness braucht die Nebeninseln schon
  const land = (x, z) => landness(seed, x, z) > 0;

  // Flüsse: vom See (bzw. aus dem Inland) mäandernd zur Küste
  const rivers = [];
  const starts = [...lakes.map(l => [l.x, l.z, Math.atan2(l.z, l.x)]), [R * 0.15, -R * 0.2, -0.9]];
  for (const [sx, sz, a0] of starts) {
    const pts = [[sx, sz]];
    let x = sx, z = sz, a = a0 + (rand() - 0.5) * 0.6;
    for (let n = 0; n < 60; n++) {
      a += (fbm(seed ^ 0x7e1, n / 4, sx, 1) - 0.5) * 0.9;
      const toOut = Math.atan2(z, x);                // sanft nach außen ziehen
      a += Math.atan2(Math.sin(toOut - a), Math.cos(toOut - a)) * 0.18;
      x += Math.cos(a) * 6; z += Math.sin(a) * 6;
      pts.push([x, z]);
      if (!land(x, z)) break;
    }
    rivers.push({ pts, w: 1.6 });
  }

  // Straßennetz: Ringstraße, Speichen von der Mitte, Abzweige zu Küstendörfern
  const roads = [];
  const ringR = R * 0.58, ring = [];
  for (let k = 0; k <= 48; k++) {
    const a = k / 48 * Math.PI * 2;
    const rr = ringR * (1 + (fbm(seed ^ 0x51c, Math.cos(a) * 2, Math.sin(a) * 2, 2) - 0.5) * 0.35);
    ring.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  roads.push({ pts: ring, w: 1.1 });
  const towns = [{ x: 0, z: 0, r: 13, hub: true }];
  const spokes = 5;
  for (let k = 0; k < spokes; k++) {
    const a = k / spokes * Math.PI * 2 + 0.35;
    const end = ring[Math.round((a / (Math.PI * 2)) * 48) % 48];
    const pts = [[0, 0]];
    for (let s = 1; s <= 6; s++) {                 // geschwungene Speiche
      const t = s / 6, off = Math.sin(t * Math.PI) * (rand() - 0.5) * 30;
      pts.push([end[0] * t - Math.sin(a) * off, end[1] * t + Math.cos(a) * off]);
    }
    pts[pts.length - 1] = [...end];
    roads.push({ pts, w: 1.1 });
    towns.push({ x: end[0], z: end[1], r: 12 });
    // Abzweig vom Ring zur Küste mit Fischerdorf
    const b = a + Math.PI / spokes;
    const from = ring[Math.round((b / (Math.PI * 2)) * 48) % 48];
    const cpts = [[...from]];
    let x = from[0], z = from[1];
    for (let s = 0; s < 12; s++) {
      x += Math.cos(b) * 6 + (rand() - 0.5) * 4; z += Math.sin(b) * 6 + (rand() - 0.5) * 4;
      if (landness(seed, x, z) < 0.06) break;
      cpts.push([x, z]);
    }
    if (cpts.length > 3) { roads.push({ pts: cpts, w: 1.0 }); towns.push({ x, z, r: 9 }); }
  }
  for (const r of [...roads, ...rivers]) r.box = bbox(r.pts, 4);
  // Ortsnamen nach Landschaft (eigene Namen)
  const NAMES = {
    [BIOME.ICE]: ['Frostheim', 'Eisbach', 'Schneekoppe'], [BIOME.DESERT]: ['Dünenstadt', 'Sandhafen', 'Glutbrunn'],
    [BIOME.JUNGLE]: ['Lianenhain', 'Mangrovia', 'Farnwinkel'], [BIOME.SAVANNA]: ['Akazienfurt', 'Steppental', 'Löwenruh'],
    [BIOME.PRAIRIE]: ['Weizenfeld', 'Mühlbach', 'Windeck'], [BIOME.CANYON]: ['Rotfels', 'Bogenrast', 'Schluchtenhof'],
    [BIOME.COSTA]: ['Puerto Sol', 'Costa Clara', 'Villa Azur'],
  };
  const used = {};
  for (const t of towns) {
    if (t.hub) { t.name = 'Inselmitte'; continue; }
    const b = biomeOf(seed, t.x, t.z);
    const list = NAMES[b] ?? NAMES[BIOME.PRAIRIE];
    used[b] = (used[b] ?? 0);
    t.name = list[used[b]++ % list.length];
  }
  return { islets, lakes, rivers, roads, towns };
}

function bbox(pts, pad) {
  const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
  return [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad];
}

// Welt an einer Stelle (für Ortsnamen); dieselbe Zuordnung wie in chunkGen
export function biomeOf(seed, gx, gz) {
  if (medCoast(seed, gx, gz) > 0) return BIOME.COSTA;
  const { temp, wet } = climate(seed, gx, gz);
  if (temp < 0.3) return BIOME.ICE;
  if (temp > 0.7) return wet < 0.47 ? BIOME.CANYON : BIOME.DESERT;
  if (wet > 0.5) return BIOME.JUNGLE;
  if (temp > ISL_MED_T && wet > ISL_MED_W) return BIOME.COSTA;
  return temp < 0.5 ? BIOME.PRAIRIE : BIOME.SAVANNA;
}

export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
export function lineDist(pts, x, z) {
  let d = Infinity;
  for (let k = 0; k < pts.length - 1; k++) d = Math.min(d, segDist(x, z, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]));
  return d;
}

export function islandStart(seed) {
  const I = island(seed);
  const sp = I.roads[1].pts;                          // erste Speiche, kurz hinter der Inselmitte
  const [ax, az] = sp[1], [bx, bz] = sp[2];
  return { x: ax, z: az, yaw: Math.atan2(bx - ax, bz - az) };
}
