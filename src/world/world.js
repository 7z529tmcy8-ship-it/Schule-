import { generateChunk, startTile, mapStart } from './chunkGen.js';
import { mapById } from './maps.js';
import { hannoverStart } from './hannover.js';
import { islandStart } from './island.js';
import { costaStart } from './costa.js';
import { rioneStart } from './rione.js';
import { bayStart } from './bay.js';
import { airportStart } from './airport.js';
import { terraStart } from './terra.js';
import { neonStart } from './neon.js';
import { militaryStart } from './military.js';
import { xmasStart } from './xmas.js';
import { marokkoStart } from './marokko.js';
import { T, TILE, CHUNK, CHUNK_M, GROUND, ICE_ROAD, JUNGLE_GROUND, PRAIRIE_GROUND, CANYON_GROUND, FAIRWAY, BUNKER, VINEYARD, MARSH, SANDY, MUD, PASTURE, MUDTRACK, BIOME } from './tiles.js';

// Welt-Daten: erzeugt Chunks bei Bedarf und beantwortet Fragen wie
// "Welche Kachel liegt hier?" oder "Welche Hindernisse sind in der Nähe?"
export function createWorld(seed, mapId = 'world', extras = null) {
  const map = mapById(mapId);
  const cache = new Map();
  const key = (cx, cz) => `${cx},${cz}`;
  // extras: live-Arrays aus dem Bau-Editor (Spielplatz) – { ramps, boosts, solids }. Werden an Ort
  // und Stelle verändert, deshalb immer frisch lesen statt kopieren.
  const exRamps = () => extras?.ramps ?? [];
  const exBoosts = () => extras?.boosts ?? [];
  const exSolids = () => extras?.solids ?? [];
  const exBumpers = () => extras?.bumpers ?? [];
  const exWaters = () => extras?.waters ?? [];
  const exRoads = () => extras?.roads ?? [];
  // Liegt (x,z) auf einer gezeichneten Straße? (Abstand zur Mittellinie < halbe Breite)
  function onDrawnRoad(x, z) {
    for (const r of exRoads()) {
      const dx = r.bx - r.ax, dz = r.bz - r.az, L2 = dx * dx + dz * dz || 1;
      let t = ((x - r.ax) * dx + (z - r.az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = r.ax + t * dx, pz = r.az + t * dz;
      if ((x - px) ** 2 + (z - pz) ** 2 < (r.w / 2) ** 2) return true;
    }
    return false;
  }

  function chunk(cx, cz) {
    const k = key(cx, cz);
    let c = cache.get(k);
    if (!c) {
      c = generateChunk(seed, cx, cz, map);
      cache.set(k, c);
      if (cache.size > 200) {                    // alte Daten vergessen (einfaches Aufräumen)
        cache.delete(cache.keys().next().value);
      }
    }
    return c;
  }

  // Kachel an Weltposition (Meter)
  function tileInfo(x, z) {
    const ti = Math.floor(x / TILE), tj = Math.floor(z / TILE);
    const cx = Math.floor(ti / CHUNK), cz = Math.floor(tj / CHUNK);
    const c = chunk(cx, cz);
    const idx = (tj - cz * CHUNK) * CHUNK + (ti - cx * CHUNK);
    return { c, idx, type: c.tiles[idx], solid: c.solidAt[idx], biome: c.tileBiome[idx] };
  }

  const seen = new Set();
  const out = [];

  return {
    seed,
    chunk,
    tileAt: (x, z) => tileInfo(x, z).type,
    groundAt(x, z) {
      if (extras && onDrawnRoad(x, z)) return GROUND[T.ROAD];   // Spielplatz: gezeichnete Straße = glatte Fahrbahn
      const t = tileInfo(x, z);
      if (t.type === T.ROAD && t.biome === BIOME.ICE) return ICE_ROAD;
      if (t.type === T.GRASS && t.biome === BIOME.JUNGLE) return JUNGLE_GROUND;
      if (t.type === T.GRASS && t.biome === BIOME.PRAIRIE) return PRAIRIE_GROUND;
      if (t.type === T.SAND && t.biome === BIOME.CANYON) return CANYON_GROUND;
      if (t.type === T.GRASS && t.biome === BIOME.GOLF) return FAIRWAY;
      if (t.type === T.SAND && t.biome === BIOME.GOLF) return BUNKER;
      if (t.type === T.GRASS && t.biome === BIOME.VINE) return VINEYARD;
      if (t.type === T.GRASS && (t.biome === BIOME.GULF || t.biome === BIOME.AIRPORT)) return MARSH;
      if (t.type === T.SAND && t.biome === BIOME.GULF) return SANDY;
      if (t.type === T.GRASS && t.biome === BIOME.TERRA) return PASTURE;
      if (t.type === T.SAND && t.biome === BIOME.TERRA) return MUDTRACK;
      if (t.type === T.GRASS && t.biome === BIOME.SWAMP) return MUD;
      return GROUND[t.type];
    },
    biomeAt: (x, z) => tileInfo(x, z).biome,
    // Steht hier ein Turbo-Streifen? (Rückgabe: der Streifen oder null)
    boostAt(x, z) {
      const c = chunk(Math.floor(x / CHUNK_M), Math.floor(z / CHUNK_M));
      for (const b of c.boosts ?? []) if (Math.abs(b.x - x) < 2.2 && Math.abs(b.z - z) < 2.2) return b;
      for (const b of exBoosts()) if (Math.abs(b.x - x) < 2.6 && Math.abs(b.z - z) < 2.6) return b;
      return null;
    },
    // Steht hier eine Stunt-Rampe? (Rückgabe: die Rampe oder null)
    rampAt(x, z) {
      const c = chunk(Math.floor(x / CHUNK_M), Math.floor(z / CHUNK_M));
      for (const r of c.ramps ?? []) if (Math.abs(r.x - x) < 2.6 && Math.abs(r.z - z) < 2.6) return r;
      for (const r of exRamps()) if (Math.abs(r.x - x) < 3 && Math.abs(r.z - z) < 3) return r;
      return null;
    },
    // Steht hier ein Prellbock? (Spielplatz; Rückgabe: der Bock oder null)
    bumperAt(x, z) {
      for (const b of exBumpers()) if (Math.hypot(b.x - x, b.z - z) < b.r + 1.7) return b;
      return null;
    },
    // Liegt dieser Punkt in einer Spielplatz-Lagune/einem Fluss?
    waterZoneAt(x, z) {
      for (const w of exWaters()) if (x > w.minX && x < w.maxX && z > w.minZ && z < w.maxZ) return true;
      return false;
    },
    // Steht man in der Reparatur-Zone einer Tankstelle? (Rückgabe: die Tankstelle oder null)
    stationAt(x, z) {
      const c = chunk(Math.floor(x / CHUNK_M), Math.floor(z / CHUNK_M));
      for (const s of c.stations ?? []) if (x > s.zone[0] && x < s.zone[1] && z > s.zone[2] && z < s.zone[3]) return s;
      return null;
    },
    // Fährt man hier über eine Hängebrücke?
    onBridge(x, z) { const t = tileInfo(x, z); return !!t.c.bridge?.[t.idx]; },
    isWater: (x, z) => tileInfo(x, z).type === T.WATER,

    // Gefahr für die KI: festes Hindernis oder Wasser
    dangerAt(x, z) { return this.blockedAt(x, z); },   // Wasser ist befahrbar, also keine Gefahr

    // Liegt dieser Punkt in einem festen Hindernis? (für KI-Fühler)
    blockedAt(x, z) {
      for (const s of exSolids()) if (x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) return true;
      const t = tileInfo(x, z);
      if (t.solid < 0) return false;
      const s = t.c.solids[t.solid];
      return x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ;
    },

    // Kann hier ein Fahrzeug erscheinen? (Straße, Gehweg oder Platz, nichts Festes in der Nähe)
    spawnable(x, z) {
      const t = tileInfo(x, z);
      // Spielplatz: freie Wiese, Autos (auch Polizei) dürfen überall erscheinen, nur nicht in einem Teil.
      if (map.kind === 'sandbox') return this.solidsNear(x, z, 2.5).length === 0;
      if (t.type !== T.ROAD && t.type !== T.WALK && t.type !== T.PLAZA) return false;
      if (t.c.ped?.[t.idx]) return false;                     // Fußgängerzone: dort tauchen keine Autos auf
      return this.solidsNear(x, z, 2.5).length === 0;
    },

    // Alle festen Hindernisse, deren Kacheln den Kreis (x, z, r) berühren könnten
    solidsNear(x, z, r) {
      seen.clear(); out.length = 0;
      const i0 = Math.floor((x - r) / TILE), i1 = Math.floor((x + r) / TILE);
      const j0 = Math.floor((z - r) / TILE), j1 = Math.floor((z + r) / TILE);
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const t = tileInfo(i * TILE + 0.5, j * TILE + 0.5);
          if (t.solid < 0) continue;
          const s = t.c.solids[t.solid];
          if (!seen.has(s)) { seen.add(s); out.push(s); }
        }
      }
      // Bau-Editor-Hindernisse (Blöcke, Wände, Begrenzungsmauer), deren Rechteck den Kreis berührt
      for (const s of exSolids()) if (s.maxX > x - r && s.minX < x + r && s.maxZ > z - r && s.minZ < z + r) out.push(s);
      return out;
    },

    // Startpunkt: Kreuzung im Chunk (0,0), Blick die Nord-Süd-Straße entlang
    map,
    startPoint() {
      if (map.kind === 'hannover') return hannoverStart();
      if (map.kind === 'costa') return costaStart(seed);
      if (map.kind === 'rione') return rioneStart(seed);
      if (map.kind === 'bay') return bayStart(seed);
      if (map.kind === 'airport') return airportStart(seed);
      if (map.kind === 'terra') return terraStart(seed);
      if (map.kind === 'night') return neonStart(seed);
      if (map.kind === 'military') return militaryStart(seed);
      if (map.kind === 'xmas') return xmasStart(seed);
      if (map.kind === 'marokko') return marokkoStart(seed);
      if (map.kind === 'sandbox') return { x: 0, z: 0, yaw: 0 };
      if (map.kind === 'island') { const s = islandStart(seed); return { x: s.x * TILE, z: s.z * TILE, yaw: s.yaw }; }
      const s = mapStart(seed, map);
      return { x: (s.x - 0.5) * TILE, z: s.z * TILE, yaw: 0 };    // rechte Spur der Nord-Süd-Piste
    },

    chunkCoord: v => Math.floor(v / CHUNK_M),
    T,
  };
}
