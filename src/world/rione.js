import { hash, mulberry32 } from '../core/rng.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { placeStation, stationAllowed } from './stations.js';

// "Rione Notte": raue süditalienische Hafenstadt (eigener Grundriss, kein Nachbau eines echten Viertels).
// Endlos in alle Richtungen. Straßennetz aus Linien im Abstand von 16 Kacheln (64 m):
//   jede dritte Linie ist ein breiter, leicht geschwungener Corso (4 Spuren, Mittelstreifen) für hohe Geschwindigkeit,
//   die übrigen sind normale Straßen (2 Spuren). In jedem Block liegt oft eine enge Gasse (1 Kachel, Basaltpflaster).
//   An manchen Corso-Kreuzungen öffnen sich große Piazze; einige davon sind Streetrace-Treffpunkte
//   (Startlinie, Reifenspuren, Turbo-Streifen, getunte Autos).
// Häuser: dichte alte Mehrfamilienhäuser an den Straßen, dahinter Hinterhöfe (befahrbar).

const SP = 16;                                                  // Abstand der Straßenlinien (Kacheln)
const jit = (seed, m, salt) => (mulberry32(hash(seed ^ salt, m, 11))() - 0.5) * 6;
// Lage der Linie m (Nord-Süd: x abhängig von z; Ost-West: z abhängig von x)
const isCorso = m => ((m % 3) + 3) % 3 === 0;
const lineNS = (seed, m, gz) => m * SP + (isCorso(m) ? Math.sin(gz / 90 + m * 1.7) * 5 : jit(seed, m, 0x15));
const lineEW = (seed, m, gx) => m * SP + (isCorso(m) ? Math.sin(gx / 110 + m * 2.3) * 5 : jit(seed, m, 0x2a));
// Piazza an einer Corso-Kreuzung? 0 = nein, 1 = Piazza, 2 = Streetrace-Treffpunkt
const piazzaAt = (seed, a, b) => { const r = mulberry32(hash(seed ^ 0x9a22, a, b))(); return r < 0.3 ? 2 : r < 0.6 ? 1 : 0; };
const PIAZZA_R = 7.5;

// Stadion nahe am Start (eigener Entwurf): ovales Rund zwischen zwei Corsi. e = normierter Abstand zur Außenkante der Ränge.
//   e < 0,62 Spielfeld (schneller Rasen) · < 0,76 rote Laufbahn · < 1 Ränge (fest, außer 4 Tunnel-Einfahrten) · < 1,22 Vorplatz
export const STADIUM = { x: 24, z: 24, a: 17, b: 14 };
const stadiumE = (gx, gz) => Math.hypot((gx - STADIUM.x) / STADIUM.a, (gz - STADIUM.z) / STADIUM.b);
const PITCH = { hx: 8, hz: 5.2 };                                // halbe Spielfeldlänge/-breite (Kacheln)

export function rioneStart(seed) {
  const gz = 6, gx = lineNS(seed, 0, gz) + 1.4;                   // rechte Spur des Corso 0, Blick nach Norden
  return { x: gx * TILE, z: gz * TILE, yaw: 0 };
}

// Was liegt auf der Kachel (ohne Häuser)? → { type, road?: 'corso'|'street'|'alley'|'piazza', mid?, race? }
function classify(seed, gx, gz) {
  const px = gx + 0.5, pz = gz + 0.5;
  // Stadion
  const se = stadiumE(px, pz);
  if (se < 1.22) {
    if (se < 0.62) return { type: T.GRASS, stadium: 'field', se };
    if (se < 0.76) return { type: T.PLAZA, stadium: 'track', se };
    if (se < 1.0) {
      const th = Math.atan2((pz - STADIUM.z) / STADIUM.b, (px - STADIUM.x) / STADIUM.a);
      const gate = Math.min(...[0, Math.PI / 2, Math.PI, -Math.PI / 2, -Math.PI].map(t => Math.abs(th - t))) < 0.1;
      return gate ? { type: T.ROAD, stadium: 'gate', se } : { type: T.LOT, stadium: 'stand', se, th };
    }
    return { type: T.PLAZA, stadium: 'concourse', se };
  }
  // Piazze an Corso-Kreuzungen
  const ma = Math.round(px / (SP * 3)), mb = Math.round(pz / (SP * 3));
  const p = piazzaAt(seed, ma, mb);
  if (p) {
    const cxp = lineNS(seed, ma * 3, pz), czp = lineEW(seed, mb * 3, px);
    const r = Math.hypot(px - cxp, pz - czp);
    if (r < PIAZZA_R) return { type: T.PLAZA, road: 'piazza', race: p === 2, r, pcx: cxp, pcz: czp };
  }
  let best = { d: 99 };
  const m0 = Math.round(px / SP);
  for (let m = m0 - 1; m <= m0 + 1; m++) {
    const d = Math.abs(px - lineNS(seed, m, pz));
    if (d < best.d) best = { d, corso: isCorso(m), ns: true };
  }
  const n0 = Math.round(pz / SP);
  for (let m = n0 - 1; m <= n0 + 1; m++) {
    const d = Math.abs(pz - lineEW(seed, m, px));
    if (d < best.d) best = { d, corso: isCorso(m), ns: false };
  }
  if (best.corso) {
    if (best.d < 0.5) return { type: T.WALK, road: 'corso', mid: true, ns: best.ns };   // flacher Mittelstreifen
    if (best.d < 2.6) return { type: T.ROAD, road: 'corso', lane: best.d, ns: best.ns };
    if (best.d < 3.6) return { type: T.WALK, road: 'corso', side: true, ns: best.ns };
  } else {
    if (best.d < 1.05) return { type: T.ROAD, road: 'street', lane: best.d, ns: best.ns };
    if (best.d < 1.95) return { type: T.WALK, road: 'street', side: true, ns: best.ns };
  }
  // Gasse im Block: je Block höchstens eine, Nord-Süd oder Ost-West, verbindet die beiden Straßen
  const bx = Math.floor(px / SP), bz = Math.floor(pz / SP);
  const h = mulberry32(hash(seed ^ 0x6a11, bx, bz)), kind = h(), off = 4 + Math.floor(h() * 8);
  if (kind < 0.4 && Math.floor(px) === bx * SP + off) return { type: T.PLAZA, road: 'alley', ns: true };
  if (kind > 0.6 && Math.floor(pz) === bz * SP + off) return { type: T.PLAZA, road: 'alley', ns: false };
  return { type: T.GRASS, block: true };
}

export function generateRioneChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK, M = 4, E = CHUNK + 2 * M, ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(seed ^ 0x10e7, cx, cz));
  const at = (i, j) => j * CHUNK + i;
  const ext = new Array(E * E);
  for (let j = 0; j < E; j++) for (let i = 0; i < E; i++) ext[j * E + i] = classify(seed, ox + i - M, oz + j - M);
  const cls = (i, j) => ext[(j + M) * E + (i + M)];
  const roadish = c => c && !c.block;
  // Abstand zur nächsten Straße/Gasse (Schachbrett, max. M) und Richtung der Straße
  const near = (i, j) => {
    for (let r = 1; r <= M; r++) for (const [di, dj, f] of [[0, -r, 's'], [0, r, 'n'], [-r, 0, 'w'], [r, 0, 'e']])
      if (roadish(cls(i + di, j + dj))) return [r, f];
    return [M + 1, null];
  };

  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N).fill(BIOME.RIONE), tileBiome2 = new Uint8Array(N).fill(BIOME.RIONE);
  const tileMix = new Float32Array(N), solidAt = new Int16Array(N).fill(-1);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [], boosts = [];
  const zone = new Array(N);
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const c = cls(i, j), k = at(i, j);
    if (c.stadium) { tiles[k] = c.type; zone[k] = 'stadium'; continue; }
    if (!c.block) { tiles[k] = c.type; zone[k] = c.road; continue; }
    const [d, f] = near(i, j);
    zone[k] = d <= 3 ? 'front' : 'court';
    tiles[k] = T.PLAZA;                                             // Hof / Durchgang (wird von Häusern überbaut)
    c.dist = d; c.face = f;
  }
  const st = rioneStart(seed);
  const isStart = (i, j) => Math.hypot((ox + i + 0.5) * TILE - st.x, (oz + j + 0.5) * TILE - st.z) < 20;
  const inC = (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK;
  const addSolid = (minX, maxX, minZ, maxZ, kind) => { solids.push({ minX, maxX, minZ, maxZ, kind }); return solids.length - 1; };
  const addProp = (kind, x, z, yaw = 0, tint) => props.push({ kind, x, z, yaw, ...(tint != null ? { tint } : {}), id: `${cx},${cz},p${props.length}` });
  const free = (i, j) => inC(i, j) && zone[at(i, j)] === 'front' && solidAt[at(i, j)] < 0 && !isStart(i, j);

  // Tankstelle (selten)
  const stations = [];
  const srand = mulberry32(hash(seed ^ 0x7a5c, cx, cz));
  srand();
  if (stationAllowed(seed, cx, cz, 0.15)) {
    const s = placeStation({ ox, oz, rand: srand, solids, solidAt, buildings, id: `${cx},${cz}`, ok: free,
      road: (i, j) => inC(i, j) && (tiles[at(i, j)] === T.ROAD || tiles[at(i, j)] === T.WALK),
      mark: (i, j) => { tiles[at(i, j)] = T.PLAZA; zone[at(i, j)] = 'station'; } });
    if (s) stations.push(s);
  }

  // Häuser: dichte Reihe an der Straße (2–3 Kacheln breit und tief, 4–6 Etagen), Läden im Erdgeschoss
  const WALLS = [0xd9a95e, 0xc98a6a, 0xe2c27a, 0xc77a5a, 0xd8b8a0, 0xb9a48a, 0xe0b090, 0xa8b0a0, 0xcf9f8f];
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    if (!free(i, j)) continue;
    let w = 2 + (rand() < 0.45 ? 1 : 0), d = 2 + (rand() < 0.4 ? 1 : 0);
    const fits = (ww, dd) => { for (let a = 0; a < ww; a++) for (let c = 0; c < dd; c++) if (!free(i + a, j + c)) return false; return true; };
    while ((w > 1 || d > 1) && !fits(w, d)) { if (w >= d && w > 1) w--; else d--; }
    if (!fits(w, d) || (w === 1 && d === 1 && rand() < 0.5)) continue;
    // Straßenseite: aus der Kachel mit dem kleinsten Abstand zur Straße
    let f = 's', best = 9;
    for (let a = 0; a < w; a++) for (let c = 0; c < d; c++) { const cc = cls(i + a, j + c); if (cc.dist < best) { best = cc.dist; f = cc.face; } }
    const bd = { x0: (ox + i) * TILE, z0: (oz + j) * TILE, w: w * TILE, d: d * TILE, style: 'palazzo',
      floors: 4 + Math.floor(rand() * 3), color: WALLS[Math.floor(rand() * WALLS.length)], front: f,
      shop: best === 1 && rand() < 0.75, roof: rand(), side: Math.floor(rand() * 4), seed: rand() };
    const id = addSolid(bd.x0 + 0.1, bd.x0 + bd.w - 0.1, bd.z0 + 0.1, bd.z0 + bd.d - 0.1, 'building');
    buildings.push(bd);
    for (let a = 0; a < w; a++) for (let c = 0; c < d; c++) { tiles[at(i + a, j + c)] = T.LOT; solidAt[at(i + a, j + c)] = id; }
  }

  // Stadion: Ränge (je Kachel ansteigend, fest), Dach über den oberen Rängen, Flutlichtmasten, Spielfeld mit Linien und Toren
  const paint = new Uint32Array(N);                               // feste Bodenfarbe je Kachel (0 = normal)
  const stand = [];
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = cls(i, j);
    if (!c.stadium) continue;
    const x0 = (ox + i) * TILE, z0 = (oz + j) * TILE;
    if (c.stadium === 'field') tileBiome[k] = tileBiome2[k] = BIOME.GOLF;          // gemähter Rasen (schnell)
    if (c.stadium === 'track') paint[k] = (i + j) & 1 ? 0xa8513a : 0xb05a40;
    if (c.stadium === 'concourse') paint[k] = (i + j) & 1 ? 0x9a948a : 0x948e84;
    if (c.stadium === 'gate') paint[k] = 0x3a3c40;
    if (c.stadium === 'stand') {
      const t = (c.se - 0.76) / 0.24;                             // 0 = unten innen, 1 = oben außen
      solidAt[k] = addSolid(x0, x0 + TILE, z0, z0 + TILE, 'stand');
      const gx = ox + i + 0.5, gz = oz + j + 0.5;
      const out = ['s', 'n', 'w', 'e'].filter((s, n) => stadiumE(gx + [0, 0, -1, 1][n], gz + [-1, 1, 0, 0][n]) >= 1).join('');
      const dl = Math.hypot(STADIUM.x - gx, STADIUM.z - gz);
      stand.push({ x: x0 + TILE / 2, z: z0 + TILE / 2, h: 1.5 + t * 15, row: Math.floor(t * 6), roof: t > 0.55 || !!out, outer: t > 0.86 || !!out,
        out, dx: (STADIUM.x - gx) / dl, dz: (STADIUM.z - gz) / dl, truss: (ox + i + oz + j) % 3 === 0 });
    }
  }
  if (stand.length) buildings.push({ style: 'stands', parts: stand, x0: ox * TILE, z0: oz * TILE, w: 0, d: 0, seed: 0 });
  const inChunk = (gx, gz) => gx >= ox && gx < ox + CHUNK && gz >= oz && gz < oz + CHUNK;
  // Spielfeldlinien (je Linie im Chunk ihres Anfangspunkts)
  const { x: SX, z: SZ } = STADIUM, { hx, hz } = PITCH;
  const lines = [[-hx, -hz, hx, -hz], [-hx, hz, hx, hz], [-hx, -hz, -hx, hz], [hx, -hz, hx, hz], [0, -hz, 0, hz]];
  for (const s of [-1, 1]) lines.push([s * hx, -3.2, s * (hx - 2.6), -3.2], [s * (hx - 2.6), -3.2, s * (hx - 2.6), 3.2], [s * (hx - 2.6), 3.2, s * hx, 3.2]);
  for (let n = 0; n < 20; n++) { const a0 = n / 20 * Math.PI * 2, a1 = (n + 1) / 20 * Math.PI * 2; lines.push([Math.cos(a0) * 2.3, Math.sin(a0) * 2.3, Math.cos(a1) * 2.3, Math.sin(a1) * 2.3]); }
  for (const [x0, z0, x1, z1] of lines) if (inChunk(Math.floor(SX + x0), Math.floor(SZ + z0)))
    decor.push({ kind: 'pline', x: (SX + x0) * TILE, z: (SZ + z0) * TILE, x1: (SX + x1) * TILE, z1: (SZ + z1) * TILE, c: 0 });
  for (const s of [-1, 1]) if (inChunk(Math.floor(SX + s * hx), Math.floor(SZ)))      // Tore (ohne Kollision: man kann durchfahren)
    trees.push({ x: (SX + s * hx) * TILE, z: SZ * TILE, kind: 'goal', size: 1, rot: s > 0 ? 1 : 0 });
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {                    // Flutlichtmasten am Vorplatz
    const fx = SX + sx * STADIUM.a * 0.82, fz = SZ + sz * STADIUM.b * 0.82;
    if (!inChunk(Math.floor(fx), Math.floor(fz))) continue;
    const k = at(Math.floor(fx) - ox, Math.floor(fz) - oz);
    solidAt[k] = addSolid(fx * TILE - 0.8, fx * TILE + 0.8, fz * TILE - 0.8, fz * TILE + 0.8, 'floodlight');
    trees.push({ x: fx * TILE, z: fz * TILE, kind: 'floodlight', size: 1, rot: Math.atan2(-sz, -sx) });
  }

  // Wände, die direkt an ein Nachbarhaus grenzen, sieht man nie → dort keine Details (spart viele Dreiecke)
  for (const b of buildings) {
    if (b.style !== 'palazzo') continue;
    const i0 = Math.round(b.x0 / TILE) - ox, j0 = Math.round(b.z0 / TILE) - oz, w = b.w / TILE, d = b.d / TILE;
    const covered = cells => cells.every(([a, c]) => inC(a, c) && tiles[at(a, c)] === T.LOT);
    const col = (a) => Array.from({ length: d }, (_, c) => [a, j0 + c]), row = (c) => Array.from({ length: w }, (_, a) => [i0 + a, c]);
    b.hide = (covered(row(j0 - 1)) ? 's' : '') + (covered(row(j0 + d)) ? 'n' : '') + (covered(col(i0 - 1)) ? 'w' : '') + (covered(col(i0 + w)) ? 'e' : '');
  }

  // Straßenleben: Laternen, geparkte Autos und Roller, Müllcontainer; Hinterhöfe mit Rollern, Kisten
  const PARKED = [0x2a2f38, 0x8a1c1c, 0xd8d8d2, 0x3a4a5a, 0x1d1d1f, 0x5a5f66, 0xc9a227];
  const TUNED = [0x111214, 0xe8e8e6, 0x7a0f14, 0x14325a, 0x2f2f33];
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = cls(i, j), x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE;
    const gx = ox + i, gz = oz + j;
    if (isStart(i, j) || solidAt[k] >= 0) continue;
    if (c.side) {                                                       // Gehweg
      const along = c.ns ? gz : gx, yaw = c.ns ? 0 : Math.PI / 2;
      if (along % 5 === 0) addProp('lamp', x, z, c.ns ? (gx % 2 ? Math.PI / 2 : -Math.PI / 2) : (gz % 2 ? 0 : Math.PI));
      else if (rand() < 0.16) addProp('parked', x, z, yaw, PARKED[Math.floor(rand() * PARKED.length)]);
      else if (rand() < 0.14) { addProp('scooter', x - 0.6, z, yaw + 0.4); if (rand() < 0.6) addProp('scooter', x + 0.7, z + 0.3, yaw + 0.3); }
      else if (rand() < 0.05) addProp('trash', x, z);
      continue;
    }
    if (c.stadium === 'concourse') {
      if ((gx + gz) % 7 === 0) addProp('lamp', x, z, 0);
      else if (rand() < 0.06) addProp('scooter', x, z, rand() * 6);
      else if (rand() < 0.04) addProp('parked', x, z, rand() < 0.5 ? 0 : Math.PI / 2, PARKED[Math.floor(rand() * PARKED.length)]);
      continue;
    }
    if (c.stadium === 'track' && rand() < 0.15) { coins.push({ x, z, id: `${cx},${cz},${coins.length}` }); continue; }
    if (c.stadium) continue;
    if (c.mid && (c.ns ? gz : gx) % 4 === 0) { addProp('lamp', x, z, 0); continue; }   // Laternen auf dem Mittelstreifen
    if (c.road === 'alley') {
      if (rand() < 0.08) addProp(rand() < 0.5 ? 'scooter' : 'crate', x + (rand() - 0.5) * 1.5, z + (rand() - 0.5) * 1.5, rand() * 6);
      if (rand() < 0.06) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });               // riskant, aber lohnend
      continue;
    }
    if (zone[k] === 'court') {                                         // Hinterhof
      const r = rand();
      if (r < 0.06) addProp('scooter', x, z, rand() * 6);
      else if (r < 0.1) addProp('crate', x, z, rand() * 3);
      else if (r < 0.12) addProp('barrel', x, z);
      continue;
    }
    if (zone[k] === 'front' && tiles[k] === T.PLAZA && rand() < 0.08) addProp('scooter', x, z, rand() * 6);   // Durchgang
    if (c.road === 'piazza') {
      if (c.race) {
        // Streetrace-Treffpunkt: Reifenspuren (Kreise), getunte Autos am Rand
        if (rand() < 0.05) decor.push({ kind: 'donut', x, z, c: rand() });
        if (c.r > PIAZZA_R - 1.6 && rand() < 0.35) addProp('tuned', x, z, Math.atan2(c.pcx - (gx + 0.5), c.pcz - (gz + 0.5)), TUNED[Math.floor(rand() * TUNED.length)]);
      } else if (c.r > PIAZZA_R - 1.4 && (gx + gz) % 3 === 0) addProp('bench', x, z, Math.atan2(c.pcx - (gx + 0.5), c.pcz - (gz + 0.5)));
      if (c.r < 1.5 && !c.race && solidAt[k] < 0) {                     // Brunnen in der Mitte einer normalen Piazza
        const fx = c.pcx * TILE, fz = c.pcz * TILE;
        if (Math.floor(c.pcx) === gx && Math.floor(c.pcz) === gz) { solidAt[k] = addSolid(fx - 1.6, fx + 1.6, fz - 1.6, fz + 1.6, 'fountain'); trees.push({ x: fx, z: fz, kind: 'fountain', size: 1, rot: 0 }); }
      }
    }
    // Fahrbahnmarkierung
    if (c.road === 'street' && c.lane < 0.3 && (c.ns ? gz : gx) % 3 === 0) decor.push({ kind: 'dash', x, z, c: 0 });
    if (c.road === 'corso' && c.lane > 1.35 && c.lane < 1.75 && (c.ns ? gz : gx) % 3 === 0) decor.push({ kind: 'dash', x, z, c: 0 });
    if (tiles[k] === T.ROAD && rand() < 0.025) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
  }
  // Streetrace-Treffpunkt: Startlinie und Turbo-Streifen (nur im Chunk mit dem Mittelpunkt der Piazza)
  for (let a = Math.floor(ox / (SP * 3)) - 1; a <= Math.floor((ox + CHUNK) / (SP * 3)) + 1; a++)
    for (let b = Math.floor(oz / (SP * 3)) - 1; b <= Math.floor((oz + CHUNK) / (SP * 3)) + 1; b++) {
      if (piazzaAt(seed, a, b) !== 2) continue;
      let pcx = a * SP * 3, pcz = b * SP * 3;
      for (let n = 0; n < 3; n++) { pcx = lineNS(seed, a * 3, pcz); pcz = lineEW(seed, b * 3, pcx); }
      if (pcx < ox || pcx >= ox + CHUNK || pcz < oz || pcz >= oz + CHUNK) continue;
      decor.push({ kind: 'startline', x: pcx * TILE, z: (pcz - 3) * TILE, c: 0 });
      for (const dz of [-1, 2]) boosts.push({ x: pcx * TILE, z: (pcz + dz * 2) * TILE, yaw: 0 });
    }

  return { cx, cz, biome: BIOME.RIONE, boosts, stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids,
    buildings, trees, props, decor, coins, paint, vLines: [], hLines: [] };
}
