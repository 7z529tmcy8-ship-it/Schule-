import * as THREE from 'three';
import { createBoxBuilder } from '../render/geo.js';
import { T, TILE, CHUNK, CHUNK_M, GROUND_COLOR, BIOME } from './tiles.js';

// Baut aus den Chunk-Daten die Grafik: pro Chunk ein Boden-Mesh und ein Objekt-Mesh.
// Alles wird mit dem schnellen Quader-Sammler gebaut und pro Bild höchstens ein Chunk,
// damit beim Fahren nichts ruckelt.

const groundMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const objMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const GLASS = 0x35506e;
const MARK = 0xf4f1e8;

const tmp = new THREE.Color(), tmp2 = new THREE.Color();
const BIOME_GROUND = [T.GRASS, T.GRASS, T.SAND, T.SNOW, T.GRASS, T.GRASS, T.GRASS, T.SAND, T.GRASS, T.GRASS, T.GRASS, T.PLAZA, T.GRASS, T.GRASS, T.GRASS, T.GRASS, T.PLAZA, T.GRASS, T.SNOW, T.SAND];   // Grundboden je Welt (… Neon, Sperrzone, Frostheim, Marsa Taziri)
const blendHex = (a, b, t) => tmp.setHex(a).lerp(tmp2.setHex(b), t).getHex();
const shade = (hex, f) => tmp.setHex(hex).multiplyScalar(f).getHex();

// ---------------------------------------------------------------- Boden
// ---------------------------------------------------------------- Schlucht und Hängebrücke (Wüste)
const CANYON_FLOOR = -7;
const STRATA = [0xb85a30, 0xd27a45, 0xa04a28, 0xe39a5e, 0xc4663a];   // rote Gesteinsschichten
function canyonTile(q, c, i, j, k, parity) {
  const x0 = c.cx * CHUNK_M + i * TILE, z0 = c.cz * CHUNK_M + j * TILE, gx = c.cx * CHUNK + i, gz = c.cz * CHUNK + j;
  q.quad(x0, z0, x0 + TILE, z0 + TILE, CANYON_FLOOR, parity ? 0x6a2f1a : 0x5e2a17);              // Grund der Schlucht
  if ((gx * 7 + gz * 13) % 5 === 0) q.box(x0 + 1.4, CANYON_FLOOR, z0 + 2.2, 1.3, 0.9, 1.1, 0x7a3a20);   // Felsbrocken unten
  const m = c.canyonWalls[k], H = -CANYON_FLOOR / STRATA.length;
  const wall = (cx, cz, w, d) => {                                                                   // Felswand in Schichten
    for (let s = 0; s < STRATA.length; s++) q.box(cx, CANYON_FLOOR + s * H, cz, w, H, d, STRATA[(s + ((gx + gz) & 1)) % STRATA.length]);
    q.box(cx, -0.05, cz, w + 0.1, 0.12, d + 0.1, 0xe8b880);                                           // helle Abbruchkante
  };
  if (m & 1) wall(x0 + TILE - 0.2, z0 + TILE / 2, 0.4, TILE);
  if (m & 2) wall(x0 + 0.2, z0 + TILE / 2, 0.4, TILE);
  if (m & 4) wall(x0 + TILE / 2, z0 + TILE - 0.2, TILE, 0.4);
  if (m & 8) wall(x0 + TILE / 2, z0 + 0.2, TILE, 0.4);
  if (!c.bridge?.[k]) return;
  // Hängebrücke: Holzbohlen quer zur Fahrtrichtung, Tragbalken, Seilgeländer, hohe Pfosten an den Enden
  const isB = (a, b2) => a >= 0 && b2 >= 0 && a < CHUNK && b2 < CHUNK && c.bridge[b2 * CHUNK + a];
  const road = (a, b2) => a >= 0 && b2 >= 0 && a < CHUNK && b2 < CHUNK && (c.bridge[b2 * CHUNK + a] || c.tiles[b2 * CHUNK + a] === T.ROAD);
  const alongZ = road(i, j - 1) || road(i, j + 1);
  const plank = p => (p % 2 ? 0x9a6a3a : 0x8a5c30);
  for (let p = 0; p < 8; p++) {
    if (alongZ) q.box(x0 + TILE / 2, -0.3, z0 + 0.25 + p * 0.5, TILE, 0.3, 0.42, plank(p + i));
    else q.box(x0 + 0.25 + p * 0.5, -0.3, z0 + TILE / 2, 0.42, 0.3, TILE, plank(p + j));
  }
  // Seiten: wo daneben keine Brücke ist, kommt ein Seilgeländer
  const sides = alongZ ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];
  for (const [di, dj] of sides) {
    const ni = i + di, nj = j + dj;
    if (ni < 0 || nj < 0 || ni >= CHUNK || nj >= CHUNK || isB(ni, nj)) continue;
    const ex = alongZ ? x0 + (di > 0 ? TILE - 0.15 : 0.15) : x0 + TILE / 2, ez = alongZ ? z0 + TILE / 2 : z0 + (dj > 0 ? TILE - 0.15 : 0.15);
    const [w, d] = alongZ ? [0.07, TILE] : [TILE, 0.07];
    q.box(ex, -0.7, ez, alongZ ? 0.25 : TILE, 0.4, alongZ ? TILE : 0.25, 0x5a3a20);                // Tragbalken
    q.box(ex, 1.05, ez, w, 0.07, d, 0xd8c08a); q.box(ex, 0.55, ez, w, 0.06, d, 0xd8c08a);          // Seile
    for (const t of [0.2, TILE / 2, TILE - 0.2]) {
      const px = alongZ ? ex : x0 + t, pz = alongZ ? z0 + t : ez;
      q.box(px, 0, pz, 0.14, 1.12, 0.14, 0x6b4a2a);                                                // Pfosten
      q.box(px, 0.1, pz, 0.04, 0.95, 0.04, 0xd8c08a);                                              // Hänger
    }
    // Enden der Brücke (Ufer): hohe Pfosten mit Kappe
    for (const [ai, aj, t] of alongZ ? [[0, -1, 0.15], [0, 1, TILE - 0.15]] : [[-1, 0, 0.15], [1, 0, TILE - 0.15]]) {
      const bi = i + ai, bj = j + aj;
      if (bi < 0 || bj < 0 || bi >= CHUNK || bj >= CHUNK || isB(bi, bj)) continue;
      const px = alongZ ? ex : x0 + t, pz = alongZ ? z0 + t : ez;
      q.box(px, 0, pz, 0.38, 2.4, 0.38, 0x5a3a20); q.box(px, 2.4, pz, 0.5, 0.2, 0.5, 0x3a2614);
    }
  }
}

// Inselwelt: Steinbrücke, wo die Straße über Fluss oder See führt – Brüstung zur Wasserseite, Pfeiler darunter
function stoneBridge(q, c, i, j, x0, z0) {
  const wet = (a, b) => a >= 0 && b >= 0 && a < CHUNK && b < CHUNK && !c.bridgeW[b * CHUNK + a] && (c.tiles[b * CHUNK + a] === T.WATER || c.tiles[b * CHUNK + a] === T.ICE);
  const stone = 0xbdb3a1, cap = 0xd8d0c0;
  if (wet(i + 1, j)) { q.box(x0 + TILE - 0.2, 0, z0 + TILE / 2, 0.4, 0.8, TILE, stone); q.box(x0 + TILE - 0.2, 0.8, z0 + TILE / 2, 0.5, 0.12, TILE, cap); }
  if (wet(i - 1, j)) { q.box(x0 + 0.2, 0, z0 + TILE / 2, 0.4, 0.8, TILE, stone); q.box(x0 + 0.2, 0.8, z0 + TILE / 2, 0.5, 0.12, TILE, cap); }
  if (wet(i, j + 1)) { q.box(x0 + TILE / 2, 0, z0 + TILE - 0.2, TILE, 0.8, 0.4, stone); q.box(x0 + TILE / 2, 0.8, z0 + TILE - 0.2, TILE, 0.12, 0.5, cap); }
  if (wet(i, j - 1)) { q.box(x0 + TILE / 2, 0, z0 + 0.2, TILE, 0.8, 0.4, stone); q.box(x0 + TILE / 2, 0.8, z0 + 0.2, TILE, 0.12, 0.5, cap); }
}

// Fußgängerzone (Lister Meile): rotes Betonsteinpflaster im Fischgrät-Wechsel, dunklere Fugen
const PAVERS = [0xb85a43, 0xc0644b, 0xad5340, 0xb5604a];
function pedTile(q, x0, z0, gx, gz) {
  q.quad(x0, z0, x0 + TILE, z0 + TILE, 0, 0x8e4636);                            // Fugen
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    const cx = x0 + a, cz = z0 + b, n = (gx * 4 + a) * 7 + (gz * 4 + b) * 13;
    if (((gx * 4 + a) + (gz * 4 + b)) & 1) {                                    // zwei Steine längs …
      q.quad(cx + 0.04, cz + 0.04, cx + 0.96, cz + 0.47, 0.004, PAVERS[n & 3]);
      q.quad(cx + 0.04, cz + 0.53, cx + 0.96, cz + 0.96, 0.004, PAVERS[(n >> 2) & 3]);
    } else {                                                                     // … und quer im Wechsel
      q.quad(cx + 0.04, cz + 0.04, cx + 0.47, cz + 0.96, 0.004, PAVERS[n & 3]);
      q.quad(cx + 0.53, cz + 0.04, cx + 0.96, cz + 0.96, 0.004, PAVERS[(n >> 2) & 3]);
    }
  }
}

// Turbo-Streifen: dunkles Feld mit gelben Pfeilen (je Fahrspur eine Richtung) und orangem Rand
function boostPad(q, bp) {
  const along = bp.yaw === 0;                       // Pfeile zeigen entlang z (sonst entlang x)
  const L = 3.4, W = 7.2, y = 0.016;
  const rect = (a0, a1, b0, b1, yy, col) => along ? q.quad(bp.x + a0, bp.z + b0, bp.x + a1, bp.z + b1, yy, col) : q.quad(bp.x + b0, bp.z + a0, bp.x + b1, bp.z + a1, yy, col);
  rect(-W / 2 - 0.25, W / 2 + 0.25, -L / 2 - 0.25, L / 2 + 0.25, y, 0xff8a1a);
  rect(-W / 2, W / 2, -L / 2, L / 2, y + 0.002, 0x23272f);
  const sq = 0.46;
  for (const lane of [-1, 1]) {                     // je Fahrspur zwei große Pfeile (rechte Spur nach vorne, linke zurück)
    for (const n of [-0.65, 0.65]) {
      for (const [da, db] of [[0, 0.46], [-0.42, 0.04], [0.42, 0.04], [-0.84, -0.38], [0.84, -0.38]]) {
        const a = lane * 1.8 + da, b = n + db * lane;
        rect(a - sq / 2, a + sq / 2, b - sq / 2, b + sq / 2, y + 0.004, n * lane > 0 ? 0xfff27a : 0xffc21f);
      }
    }
  }
}

// Stunt-Rampe: symmetrischer, gestufter Keil (von beiden Seiten befahrbar), mit Warnstreifen
function stuntRamp(q, rp) {
  const alongZ = rp.yaw === 0;                       // Anstieg entlang z (sonst entlang x)
  const W = 5.2, seg = 0.8;
  const prof = [0.5, 1.0, 1.45, 1.0, 0.5];           // Höhen der Segmente (Spitze in der Mitte)
  const n = prof.length;
  for (let s = 0; s < n; s++) {
    const h = prof[s], ac = (s - (n - 1) / 2) * seg;
    const col = s % 2 ? 0x3a3f4b : 0x55585f;
    if (alongZ) {
      q.box(rp.x, 0, rp.z + ac, W, h, seg + 0.04, col);
      q.box(rp.x, h, rp.z + ac, W, 0.08, seg + 0.05, s === (n - 1) / 2 ? 0xffc21f : (s % 2 ? 0x15161a : 0xffc21f));  // Warnstreifen oben
    } else {
      q.box(rp.x + ac, 0, rp.z, seg + 0.04, h, W, col);
      q.box(rp.x + ac, h, rp.z, seg + 0.05, 0.08, W, s === (n - 1) / 2 ? 0xffc21f : (s % 2 ? 0x15161a : 0xffc21f));
    }
  }
}

function buildGround(c) {
  const q = createBoxBuilder();
  const ox = c.cx * CHUNK_M, oz = c.cz * CHUNK_M;
  for (let j = 0; j < CHUNK; j++) {
    for (let i = 0; i < CHUNK; i++) {
      const k = j * CHUNK + i, type = c.tiles[k], b = c.tileBiome[k];
      const parity = (i + j + c.cx + c.cz) & 1;
      if (type === T.CANYON || c.bridge?.[k]) { canyonTile(q, c, i, j, k, parity); continue; }
      if (c.ped?.[k]) { pedTile(q, c.cx * CHUNK_M + i * TILE, c.cz * CHUNK_M + j * TILE, c.cx * CHUNK + i, c.cz * CHUNK + j); continue; }
      let color = GROUND_COLOR[b][type][parity];
      // Weicher Übergang: Bodenfarbe zur Nachbarwelt hin überblenden
      const mix = c.tileMix[k];
      if (mix > 0.01) {
        const b2 = c.tileBiome2[k];
        const t2 = type === BIOME_GROUND[b] ? BIOME_GROUND[b2] : (type === T.ROAD || type === T.WALK ? type : -1);
        if (t2 >= 0) color = blendHex(color, GROUND_COLOR[b2][t2][parity], mix);
      }
      if (c.paint?.[k]) color = c.paint[k];                 // feste Farbe (z. B. Laufbahn im Stadion)
      const x0 = ox + i * TILE, z0 = oz + j * TILE;
      if (c.sub?.[k * 4]) {                                 // feiner Boden: vier Viertel mit eigener Farbe (weiche Kanten, kein Schachbrett)
        const h = TILE / 2, s4 = k * 4;
        q.quad(x0, z0, x0 + h, z0 + h, 0, c.sub[s4]); q.quad(x0 + h, z0, x0 + TILE, z0 + h, 0, c.sub[s4 + 1]);
        q.quad(x0, z0 + h, x0 + h, z0 + TILE, 0, c.sub[s4 + 2]); q.quad(x0 + h, z0 + h, x0 + TILE, z0 + TILE, 0, c.sub[s4 + 3]);
      } else q.quad(x0, z0, x0 + TILE, z0 + TILE, 0, color);
      if (c.gravel?.[k]) {                         // Kiesweg: helles Grau-Beige mit Körnung
        const col = parity ? 0xd9cfbc : 0xd3c8b3;
        q.quad(x0, z0, x0 + TILE, z0 + TILE, 0.005, col);
        for (let n = 0; n < 5; n++) { const gx2 = x0 + ((i * 7 + n * 13) % 9) * 0.42 + 0.2, gz2 = z0 + ((j * 5 + n * 11) % 9) * 0.42 + 0.2; q.quad(gx2, gz2, gx2 + 0.22, gz2 + 0.22, 0.01, n % 2 ? 0xbfb39c : 0xece4d4); }
        continue;
      }
      if (c.pool?.[k]) {                           // Lagunen-Pool: Steinrand nur dort, wo kein Pool angrenzt
        const nb = (di, dj) => { const a2 = i + di, b2 = j + dj; return a2 >= 0 && b2 >= 0 && a2 < CHUNK && b2 < CHUNK && c.pool[b2 * CHUNK + a2]; };
        q.quad(x0, z0, x0 + TILE, z0 + TILE, 0.005, 0xefe6d2);
        const l = nb(-1, 0) ? 0 : 0.6, r = nb(1, 0) ? 0 : 0.6, s0 = nb(0, -1) ? 0 : 0.6, n0 = nb(0, 1) ? 0 : 0.6;
        q.quad(x0 + l, z0 + s0, x0 + TILE - r, z0 + TILE - n0, 0.012, 0x8ee9ea);                       // flacher Rand (hell)
        q.quad(x0 + l + 0.5 * !!l, z0 + s0 + 0.5 * !!s0, x0 + TILE - r - 0.5 * !!r, z0 + TILE - n0 - 0.5 * !!n0, 0.016, 0x3fcfdc);   // tieferes Wasser
        if ((i + j) % 2) q.quad(x0 + 1.0, z0 + 1.8, x0 + 2.6, z0 + 2.0, 0.02, 0xd8fbfa);               // Glanz
        continue;
      }
      if (type === T.WATER && !c.animWater) {
        // dezenter Wellen-Glanz (kein heller Uferrand)
        if ((i * 7 + j * 3) % 4 === 0) q.quad(x0 + 0.8, z0 + 1.6, x0 + 2.6, z0 + 1.85, 0.02, shade(color, 1.35));
      }
      if (type === T.ICE && ((i * 5 + j) % 3 === 0)) q.quad(x0 + 0.6, z0 + 0.6, x0 + 3.0, z0 + 0.85, 0.02, 0xffffff);
      if (type === T.SEA && ((i * 3 + j * 7) % 5 === 0)) q.quad(x0 + 0.5, z0 + 1.8, x0 + 3.1, z0 + 2.05, 0.02, 0x3f82c0);   // Wellen
      if (c.bridgeW?.[k]) stoneBridge(q, c, i, j, x0, z0);
    }
  }
  for (const bp of c.boosts ?? []) boostPad(q, bp);
  for (const rp of c.ramps ?? []) stuntRamp(q, rp);
  // Erdpisten: Reifenspuren und heller Mittelstreifen folgen den Kurven (pro Kachelreihe ein Stück)
  // (im Canyonland sind die Straßen Asphalt-Highways: dort keine Reifenspuren)
  const asphalt = b => b === BIOME.CANYON || b === BIOME.COSTA || b === BIOME.GOLF || b === BIOME.VINE || b === BIOME.RIONE || b === BIOME.GULF || b === BIOME.SWAMP || b === BIOME.AIRPORT || b === BIOME.NIGHT;   // dort keine Reifenspuren
  const isRoad = (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && c.tiles[j * CHUNK + i] === T.ROAD && !asphalt(c.tileBiome[j * CHUNK + i]) && !c.deck?.[j * CHUNK + i];   // keine Spuren auf Holzbrücken
  for (const [, cs] of c.vLines) {
    for (let j = 0; j < CHUNK; j++) {
      const cxm = cs[j] * TILE, z0 = oz + j * TILE;
      if (!isRoad(Math.floor(cs[j] - c.cx * CHUNK), j)) continue;
      const col = GROUND_COLOR[c.tileBiome[j * CHUNK + Math.min(CHUNK - 1, Math.max(0, Math.floor(cs[j] - c.cx * CHUNK)))]][T.ROAD][0];
      const track = shade(col, 0.82), ridge = shade(col, 1.12);
      for (const o of [-2.7, -1.3, 1.3, 2.7]) q.quad(cxm + o - 0.3, z0, cxm + o + 0.3, z0 + TILE, 0.012, track);
      q.quad(cxm - 0.25, z0, cxm + 0.25, z0 + TILE, 0.01, ridge);
    }
  }
  for (const [, cs] of c.hLines) {
    for (let i = 0; i < CHUNK; i++) {
      const czm = cs[i] * TILE, x0 = ox + i * TILE;
      if (!isRoad(i, Math.floor(cs[i] - c.cz * CHUNK))) continue;
      const col = GROUND_COLOR[c.tileBiome[Math.min(CHUNK - 1, Math.max(0, Math.floor(cs[i] - c.cz * CHUNK))) * CHUNK + i]][T.ROAD][0];
      const track = shade(col, 0.82), ridge = shade(col, 1.12);
      for (const o of [-2.7, -1.3, 1.3, 2.7]) q.quad(x0, czm + o - 0.3, x0 + TILE, czm + o + 0.3, 0.012, track);
      q.quad(x0, czm - 0.25, x0 + TILE, czm + 0.25, 0.01, ridge);
    }
  }
  // Boden-Deko
  for (const d of c.decor) {
    const { x, z } = d;
    if (d.kind === 'flowers') {
      const cols = [0xff6fa0, 0xffd54a, 0xffffff, 0xb36bff, 0xff7a3a];
      for (let n = 0; n < 4; n++) {
        const dx = ((n * 37 + d.c * 97) % 10) / 10 * 1.6 - 0.8, dz = ((n * 53 + d.c * 71) % 10) / 10 * 1.6 - 0.8;
        q.box(x + dx, 0, z + dz, 0.25, 0.3, 0.25, cols[(n + Math.floor(d.c * 10)) % cols.length]);
      }
    } else if (d.kind === 'dash') {
      q.quad(x - 0.18, z - 0.18, x + 0.18, z + 0.18, 0.02, 0xf4f1e8);
    } else if (d.kind === 'median') {
      q.quad(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0.02, 0xf2c14e);
    } else if (d.kind === 'rails') {
      q.quad(x - 1.9, z, x - 1.6, z + TILE, 0.03, 0x6a6e78); q.quad(x - 0.4, z, x - 0.1, z + TILE, 0.03, 0x6a6e78);
      q.quad(x + 0.9, z, x + 1.2, z + TILE, 0.03, 0x6a6e78); q.quad(x + 2.4, z, x + 2.7, z + TILE, 0.03, 0x6a6e78);
      for (const o of [0.5, 1.5, 2.5, 3.5]) { q.quad(x - 2.2, z + o - 0.15, x + 0.2, z + o + 0.15, 0.02, 0x6b5340); q.quad(x + 0.6, z + o - 0.15, x + 3.0, z + o + 0.15, 0.02, 0x6b5340); }
    } else if (d.kind === 'railsX') {                // dieselben Gleise, in Ost-West-Richtung
      q.quad(x, z - 1.9, x + TILE, z - 1.6, 0.03, 0x6a6e78); q.quad(x, z - 0.4, x + TILE, z - 0.1, 0.03, 0x6a6e78);
      q.quad(x, z + 0.9, x + TILE, z + 1.2, 0.03, 0x6a6e78); q.quad(x, z + 2.4, x + TILE, z + 2.7, 0.03, 0x6a6e78);
      for (const o of [0.5, 1.5, 2.5, 3.5]) { q.quad(x + o - 0.15, z - 2.2, x + o + 0.15, z + 0.2, 0.02, 0x6b5340); q.quad(x + o - 0.15, z + 0.6, x + o + 0.15, z + 3.0, 0.02, 0x6b5340); }
    } else if (d.kind === 'mark') {                 // Bodenmarkierung (Bahn, Rollweg, Parkplatz)
      q.quad(x - d.w / 2, z - d.d / 2, x + d.w / 2, z + d.d / 2, 0.02, d.c);
    } else if (d.kind === 'jetbridge') {            // Fluggastbrücke (nur Optik, darunter frei)
      const x1 = d.x1, mx = (x + x1) / 2;
      q.box(mx, 4.0, z, x1 - x, 2.8, 2.6, 0xd8dde4); q.box(mx, 4.6, z + 1.31, x1 - x - 1, 1.0, 0.05, 0x5f8fb4);
      q.box(d.c < 0 ? x + 1 : x1 - 1, 0, z, 0.6, 4.0, 0.6, 0x8a9096);
    } else if (d.kind === 'overpass') {             // Hochstraße über der Vorfahrt (Abflugebene)
      q.box((x + d.x1) / 2, 7.2, (z + d.z1) / 2, d.x1 - x, 0.9, d.z1 - z + 2, 0xb8bcc2);
      q.box((x + d.x1) / 2, 8.1, z - 1, d.x1 - x, 1.0, 0.3, 0xd8dce0); q.box((x + d.x1) / 2, 8.1, d.z1 + 1, d.x1 - x, 1.0, 0.3, 0xd8dce0);
    } else if (d.kind === 'bridge') {               // Autobahn-Überführung (nur Optik, darunter frei)
      q.box((x + d.x1) / 2, 7.5, (z + d.z1) / 2, d.x1 - x, 1.2, d.z1 - z, 0xb0b4b8);
      q.box((x + d.x1) / 2, 8.7, (z + d.z1) / 2, d.x1 - x - 1, 0.05, d.z1 - z, 0x4e5156);
      for (const ex of [x + 0.2, d.x1 - 0.2]) q.box(ex, 8.7, (z + d.z1) / 2, 0.4, 1.0, d.z1 - z, 0xd8dce0);
    } else if (d.kind === 'curb') {                 // Randstein am Damm über dem Wasser
      if (d.c) q.box(x + 1.75, 0, z, 0.35, 0.35, TILE, 0xc8c4bc); else q.box(x, 0, z + 1.75, TILE, 0.35, 0.35, 0xc8c4bc);
    } else if (d.kind === 'planks') {               // Holzsteg: Bohlenfugen
      for (let n = 0; n < 5; n++) q.quad(x - 2, z - 2 + n * 0.8, x + 2, z - 1.94 + n * 0.8, 0.012, 0x5e4228);
    } else if (d.kind === 'seagrass') {              // Seegras im flachen Wasser (dunklere Flecken mit Halmen)
      q.quad(x - 1.2, z - 0.9, x + 1.2, z + 0.9, 0.02, 0x3a8a6a);
      for (let n = 0; n < 3; n++) q.box(x - 0.6 + n * 0.6, 0, z + (n - 1) * 0.3, 0.1, 0.35, 0.1, 0x4a9a5a);
    } else if (d.kind === 'oyster') {                // Austernbank: helle, raue Flecken
      for (let n = 0; n < 5; n++) q.box(x + ((n * 37 + d.c * 90) % 9) * 0.25 - 1, 0, z + ((n * 53 + d.c * 70) % 9) * 0.25 - 1, 0.4, 0.15, 0.3, n % 2 ? 0xd8d0c0 : 0xb8b0a0);
    } else if (d.kind === 'manatee') {               // Seekuh-Schatten unter Wasser
      q.quad(x - 1.6, z - 0.6, x + 1.6, z + 0.6, 0.015, 0x2a7a80); q.quad(x + 1.4, z - 0.4, x + 2.1, z + 0.4, 0.015, 0x2a7a80);
    } else if (d.kind === 'heron') {                 // Reiher im Flachwasser
      q.box(x, 0, z, 0.12, 1.1, 0.12, 0x3a3a3a); q.box(x, 1.1, z, 0.35, 0.5, 0.7, 0xf2f2ee); q.box(x, 1.55, z + 0.4, 0.12, 0.6, 0.12, 0xf2f2ee); q.box(x, 2.0, z + 0.6, 0.1, 0.1, 0.45, 0xe8b23a);
    } else if (d.kind === 'pelican') {               // Pelikan auf einem Pfahl neben dem Damm
      q.box(x, 0, z, 0.3, 1.6, 0.3, 0x6a5a48); q.box(x, 1.6, z, 0.55, 0.55, 0.9, 0x9a9a92); q.box(x, 2.0, z + 0.45, 0.25, 0.3, 0.25, 0xf2f0ea); q.box(x, 2.0, z + 0.85, 0.12, 0.18, 0.6, 0xe0a050);
    } else if (d.kind === 'shells') {                 // Muscheln am Strand
      for (let n = 0; n < 4; n++) q.box(x + ((n * 37 + d.c * 90) % 7) * 0.3 - 1, 0, z + ((n * 53 + d.c * 70) % 7) * 0.3 - 1, 0.22, 0.08, 0.18, n % 2 ? 0xf2c8b8 : 0xf8f0e0);
    } else if (d.kind === 'knees') {                  // Zypressen-Knie, ragen aus Matsch und Wasser
      for (let n = 0; n < 3; n++) q.box(x + ((n * 41 + d.c * 80) % 7) * 0.3 - 1, 0, z + ((n * 29 + d.c * 60) % 7) * 0.3 - 1, 0.3, 0.4 + n * 0.15, 0.3, 0x7a6048);
    } else if (d.kind === 'gator') {                 // Alligator: nur Rücken, Augen und Schnauze schauen aus dem Wasser
      const r = d.c > 0.5;
      const L = (a, b, w, l, h, col) => r ? q.box(x + b, 0, z + a, l, h, w, col) : q.box(x + a, 0, z + b, w, h, l, col);
      L(0, 0, 0.7, 2.6, 0.22, 0x3e4a2c); L(0, 1.6, 0.45, 0.8, 0.18, 0x3e4a2c); L(0, -1.8, 0.3, 1.2, 0.12, 0x3e4a2c);
      L(0.15, 1.2, 0.12, 0.12, 0.3, 0xd8c040); L(-0.15, 1.2, 0.12, 0.12, 0.3, 0xd8c040);
    } else if (d.kind === 'pline') {                // weiße Spielfeldlinie (aus kleinen Stücken, auch schräg)
      const len = Math.hypot(d.x1 - x, d.z1 - z), n = Math.max(1, Math.ceil(len / 0.5));
      if (x === d.x1 || z === d.z1) q.quad(Math.min(x, d.x1) - 0.14, Math.min(z, d.z1) - 0.14, Math.max(x, d.x1) + 0.14, Math.max(z, d.z1) + 0.14, 0.02, 0xf4f6f2);
      else for (let m = 0; m <= n; m++) { const px = x + (d.x1 - x) * m / n, pz = z + (d.z1 - z) * m / n; q.quad(px - 0.16, pz - 0.16, px + 0.16, pz + 0.16, 0.02, 0xf4f6f2); }
    } else if (d.kind === 'donut') {                // Reifenspuren vom Driften: Kreis aus dunklen Stücken
      const r = 2.2 + d.c * 1.4;
      for (const rr of [r, r + 0.55]) for (let n = 0; n < 28; n++) { const a = n / 28 * Math.PI * 2; q.quad(x + Math.cos(a) * rr - 0.22, z + Math.sin(a) * rr - 0.22, x + Math.cos(a) * rr + 0.22, z + Math.sin(a) * rr + 0.22, 0.012, 0x303033); }
    } else if (d.kind === 'startline') {            // Startlinie: Schachbrett quer über den Platz
      for (let n = -10; n < 10; n++) for (const r of [0, 1]) q.quad(x + n * 0.8, z + r * 0.8, x + n * 0.8 + 0.8, z + r * 0.8 + 0.8, 0.015, (n + r) & 1 ? 0x111111 : 0xf2f2f2);
    } else if (d.kind === 'foam') {                 // heller Schaumsaum am Strand (ruhiges Meer)
      const o = d.c * 1.2;
      q.quad(x - 2, z + 0.6 + o * 0.3, x + 2, z + 1.0 + o * 0.3, 0.025, 0xeafaf8);
      q.quad(x - 1.2 + o, z - 0.6, x + 0.6 + o, z - 0.4, 0.022, 0xbdeef0);
    } else if (d.kind === 'vines') {                // Rebzeile: Pfähle mit Draht und grünem Laub, Trauben
      for (let n = 0; n < 4; n++) {
        const px = x - 1.5 + n;
        q.box(px, 0, z, 0.12, 1.25, 0.12, 0x8a6a4a);
        q.box(px, 0.45, z, 0.8, 0.75, 0.55, n % 2 ? 0x4f8a34 : 0x5a9a3c);
        if ((n + Math.floor(d.c * 4)) % 3 === 0) q.box(px + 0.2, 0.4, z + 0.3, 0.22, 0.3, 0.18, 0x5a2a5a);
      }
    } else if (d.kind === 'green') {                // Grün am Golfloch: kurz gemähte, hellere Fläche mit Loch
      q.quad(x - 3, z - 2.4, x + 3, z + 2.4, 0.015, 0x7ed65e); q.quad(x - 2.4, z - 3, x + 2.4, z + 3, 0.015, 0x7ed65e);
      q.quad(x + 0.4, z + 0.2, x + 0.8, z + 0.6, 0.02, 0x1d2a18);
    } else if (d.kind === 'pebbles') {              // rote Kiesel auf dem Felsboden
      for (let n = 0; n < 4; n++) q.box(x + ((n * 37 + d.c * 100) % 7) * 0.3 - 1, 0, z + ((n * 53 + d.c * 70) % 7) * 0.3 - 1, 0.3, 0.18, 0.25, n % 2 ? 0x9a4a28 : 0xd28a5a);
    } else if (d.kind === 'wildflowers') {
      const cols = [0xffe14d, 0xffffff, 0xb36bff, 0xff8a3a];
      for (let n = 0; n < 5; n++) {
        const dx = ((n * 41 + d.c * 89) % 10) / 10 * 2 - 1, dz = ((n * 59 + d.c * 67) % 10) / 10 * 2 - 1;
        q.box(x + dx, 0, z + dz, 0.22, 0.35, 0.22, cols[(n + Math.floor(d.c * 7)) % cols.length]);
      }
    } else if (d.kind === 'grasstuft') {
      q.box(x, 0, z, 0.5, 0.45, 0.3, 0x8aa852);
      q.box(x + 0.3, 0, z + 0.2, 0.3, 0.6, 0.3, 0x96b45c);
    } else if (d.kind === 'drypatch') {
      const col = d.c > 0.5 ? 0xc9ad55 : 0xe2cc7a;
      q.quad(x - 1.0, z - 0.7, x + 1.0, z + 0.7, 0.01, col);
      q.box(x + 0.6, 0, z - 0.3, 0.2, 0.5, 0.2, 0xb8a050);
    } else if (d.kind === 'lily') {
      q.quad(x - 0.6, z - 0.6, x + 0.6, z + 0.6, 0.03, 0x5aa83f);
      if (d.c > 0.6) q.box(x + 0.2, 0.03, z, 0.3, 0.15, 0.3, 0xffb6d0);
    } else if (d.kind === 'ripple') {
      q.quad(x - 1.2, z - 0.08, x + 1.2, z + 0.08, 0.012, 0xf8e2b0);
      q.quad(x - 0.8, z + 0.5, x + 0.9, z + 0.62, 0.012, 0xdcbc80);
    } else if (d.kind === 'sanddrift') {
      q.quad(x - 1.3, z - 0.6, x + 1.3, z + 0.6, 0.025, 0xd8bd88);
    } else if (d.kind === 'crack') {
      q.quad(x - 1, z - 0.05, x + 0.6, z + 0.05, 0.022, 0xffffff);
      q.quad(x + 0.5, z - 0.05, x + 0.6, z + 0.9, 0.022, 0xffffff);
    } else if (d.kind === 'deck') {                 // Holzbrücke: Bohlen quer zur Fahrtrichtung
      for (let n = 0; n < 5; n++) { const o = -2 + n * 0.8; if (d.c) q.quad(x + o, z - 2, x + o + 0.06, z + 2, 0.012, 0x5e4228); else q.quad(x - 2, z + o, x + 2, z + o + 0.06, 0.012, 0x5e4228); }
    } else if (d.kind === 'brail') {               // Brückengeländer aus Holz (nur Optik)
      const ew = d.c & 2, pos = d.c & 1 ? 1 : -1;
      if (ew) { const rz = z + pos * 1.8; for (const o of [-1, 1]) q.box(x + o, 0, rz, 0.22, 1.0, 0.22, 0x5e4228); q.box(x, 0.8, rz, TILE, 0.14, 0.14, 0x6b4a2e); q.box(x, 0.4, rz, TILE, 0.1, 0.1, 0x6b4a2e); }
      else { const rx = x + pos * 1.8; for (const o of [-1, 1]) q.box(rx, 0, z + o, 0.22, 1.0, 0.22, 0x5e4228); q.box(rx, 0.8, z, 0.14, 0.14, TILE, 0x6b4a2e); q.box(rx, 0.4, z, 0.1, 0.1, TILE, 0x6b4a2e); }
    } else if (d.kind === 'tiremark') {            // weiß gestrichener halber Reifen als Pistenmarke
      q.box(x, 0, z, 0.9, 0.35, 0.9, 0xf2f0ea); q.box(x, 0.35, z, 0.4, 0.02, 0.4, 0x3a3a3a);
    } else if (d.kind === 'slabcrack') {           // Risse im alten Beton, Unkraut
      q.quad(x - 1.4, z - 0.05 + d.c, x + 0.4, z + 0.05 + d.c, 0.012, 0x6f6c66);
      q.quad(x + 0.3, z - 0.9 + d.c, x + 0.4, z + d.c, 0.012, 0x6f6c66);
      q.box(x - 0.6, 0, z + d.c - 0.3, 0.4, 0.3, 0.3, 0x6f9a44);
    } else if (d.kind === 'snag') {                // treibendes Totholz im Fluss
      if (d.c > 0.5) q.box(x, 0, z, 3.2, 0.25, 0.4, 0x6a5a48); else q.box(x, 0, z, 0.4, 0.25, 3.2, 0x6a5a48);
      q.box(x + 0.8, 0.2, z + 0.3, 0.2, 0.6, 0.2, 0x5a4a3a);
    } else if (d.kind === 'manioc') {              // Maniok-Reihe: kleine Büsche auf roter Erde
      for (let n = 0; n < 3; n++) { q.box(x, 0, z - 1.3 + n * 1.3, 0.1, 0.7, 0.1, 0x8a5a3a); q.box(x, 0.6, z - 1.3 + n * 1.3, 0.9, 0.5, 0.9, n % 2 ? 0x5a9a3a : 0x6aaa44); }
    } else if (d.kind === 'puddle') {              // Pfütze auf der Piste: dunkler Rand, Himmel spiegelt sich
      const w = 1.0 + d.c * 1.2, l = 0.7 + d.c * 0.8;
      q.quad(x - w, z - l, x + w, z + l, 0.012, 0x6a3e26); q.quad(x - w + 0.25, z - l + 0.2, x + w - 0.25, z + l - 0.2, 0.016, 0x8fb2c4);
      q.quad(x - w * 0.4, z - 0.1, x + w * 0.1, z + 0.08, 0.02, 0xd8eef6);
    } else if (d.kind === 'reeds') {               // Schilf am Ufer
      for (let n = 0; n < 5; n++) { const dx = ((n * 37 + d.c * 90) % 9) * 0.3 - 1.2, dz = ((n * 53 + d.c * 70) % 9) * 0.3 - 1.2; q.box(x + dx, 0, z + dz, 0.12, 1.1 + (n % 3) * 0.35, 0.12, n % 2 ? 0x7a9a3a : 0x8aaa44); if (n % 2) q.box(x + dx, 1.1 + (n % 3) * 0.35, z + dz, 0.16, 0.35, 0.16, 0x6a4a2a); }
    } else if (d.kind === 'riverfoam') {           // heller Saum, wo das Wasser ans Ufer läuft
      q.quad(x - 2, z - 0.15 + d.c, x + 2 - d.c, z + 0.15 + d.c, 0.022, 0xd8c8a4); q.quad(x - 1 + d.c, z - 0.6, x + 0.6, z - 0.48, 0.022, 0xc8b48c);
    } else if (d.kind === 'aguape') {              // treibende Wasserhyazinthen: grüne Teppiche mit lila Blüten
      for (let n = 0; n < 4; n++) { const dx = ((n * 41 + d.c * 80) % 7) * 0.45 - 1.4, dz = ((n * 29 + d.c * 60) % 7) * 0.45 - 1.4; q.box(x + dx, 0, z + dz, 0.9, 0.18, 0.8, n % 2 ? 0x4f9a38 : 0x5aa840); if (n % 2 === 0) q.box(x + dx, 0.18, z + dz, 0.25, 0.2, 0.25, 0xa86ad8); }
    } else if (d.kind === 'stump') {               // Baumstumpf nach der Rodung
      q.box(x, 0, z, 0.8, 0.45, 0.8, 0x6a5040); q.box(x, 0.45, z, 0.6, 0.02, 0.6, 0xb89a70);
    } else if (d.kind === 'egret') {               // Kuhreiher bei der Herde
      q.box(x, 0, z, 0.08, 0.35, 0.08, 0xd8b040); q.box(x, 0.35, z, 0.25, 0.3, 0.45, 0xf8f6f0); q.box(x, 0.6, z + 0.22, 0.14, 0.16, 0.16, 0xf8f6f0); q.box(x, 0.62, z + 0.36, 0.06, 0.06, 0.18, 0xe8b23a);
    } else if (d.kind === 'skull') {               // ausgebleichter Rinderschädel im Sand
      q.box(x, 0, z, 0.5, 0.3, 0.6, 0xf2ecdc); q.box(x, 0.05, z + 0.4, 0.3, 0.2, 0.3, 0xe8e0cc);
      for (const s of [-1, 1]) q.box(x + s * 0.45, 0.2, z - 0.1, 0.45, 0.1, 0.1, 0xe8e0cc);
      q.box(x - 0.12, 0.31, z + 0.05, 0.1, 0.02, 0.1, 0x3a3028); q.box(x + 0.12, 0.31, z + 0.05, 0.1, 0.02, 0.1, 0x3a3028);
    } else if (d.kind === 'saltcrack') {           // Salzkruste: graue Risse im Sechseck-Muster
      const o = d.c * 1.2;
      q.quad(x - 1.6, z - 0.04 + o * 0.3, x + 0.2, z + 0.04 + o * 0.3, 0.012, 0xb8b0a0);
      q.quad(x + 0.15, z - 1.2 + o * 0.3, x + 0.23, z + 0.04 + o * 0.3, 0.012, 0xb8b0a0);
      q.quad(x + 0.2, z + 0.0 + o * 0.3, x + 1.5, z + 0.08 + o * 0.3, 0.012, 0xc8c0b0);
    } else if (d.kind === 'dunegrass') {           // Dünengras: helle, trockene Halme
      for (let n = 0; n < 4; n++) q.box(x + (n - 1.5) * 0.22, 0, z + ((n * 37 + d.c * 90) % 5) * 0.1 - 0.2, 0.08, 0.45 + (n % 2) * 0.25, 0.08, n % 2 ? 0xc8b46a : 0xb4a058);
    } else if (d.kind === 'scramble') {            // Shibuya-Scramble: Zebrastreifen in beide Richtungen
      for (let n = -1; n <= 1; n++) q.quad(x + n * 1.15 - 0.28, z - TILE / 2, x + n * 1.15 + 0.28, z + TILE / 2, 0.02, 0xeceae0);
      for (let n = -1; n <= 1; n++) q.quad(x - TILE / 2, z + n * 1.15 - 0.28, x + TILE / 2, z + n * 1.15 + 0.28, 0.024, 0xeceae0);
      if (d.c) { q.quad(x - 1.7, z - 0.9, x + 1.7, z - 0.5, 0.03, 0xeceae0); q.quad(x - 1.7, z + 0.5, x + 1.7, z + 0.9, 0.03, 0xeceae0); }
    } else if (d.kind === 'snowedge') {
      if (d.c) q.quad(x - 0.3, z - 2, x + 0.3, z + 2, 0.035, 0xffffff);
      else q.quad(x - 2, z - 0.3, x + 2, z + 0.3, 0.035, 0xffffff);
    }
  }
  const mesh = new THREE.Mesh(q.build(), groundMat);
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- Gebäude
function templeBuilding(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const stone = [0x9a9a88, 0xa8a894, 0x8c8c7a], moss = 0x5f8a3a;
  let w = b.w - 0.6, d = b.d - 0.6, y = 0;
  for (let s = 0; s < 4 && w > 2 && d > 2; s++) {
    q.box(cx, y, cz, w, 1.6, d, stone[s % 3]);
    if (s < 3) q.box(cx - w / 2 + 0.6 + (b.seed * 2), y + 1.6, cz + d / 2 - 0.6, 1.4, 0.15, 1.2, moss);   // Moos
    y += 1.6; w -= 2.2; d -= 2.2;
  }
  // Schrein oben mit dunklem Eingang
  q.box(cx, y, cz, 2.4, 2.2, 2.4, 0xb5b39b);
  q.box(cx, y, cz + 1.21, 1.0, 1.5, 0.05, 0x2a2a22);
  q.box(cx, y + 2.2, cz, 2.8, 0.4, 2.8, 0x8c8c7a);
  // Treppe vorne
  q.box(cx, 0, cz + (b.d - 0.6) / 2 - 1.5, 1.8, y, 3, 0xb8b8a2);
  // Ranken
  q.box(cx + (b.w - 0.6) / 2 - 0.1, 0, cz - 1, 0.25, 3.5, 0.25, 0x4c7a2e);
  q.box(cx - (b.w - 0.6) / 2 + 0.1, 0, cz + 1.4, 0.25, 2.6, 0.25, 0x4c7a2e);
}

function stiltHut(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = Math.min(b.w, b.d) - 1.2, d = w;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q.box(cx + sx * (w / 2 - 0.3), 0, cz + sz * (d / 2 - 0.3), 0.35, 1.8, 0.35, 0x6b4a2a);
  q.box(cx, 1.8, cz, w + 0.6, 0.3, d + 0.6, 0x8b6a3a);                     // Plattform
  q.box(cx, 2.1, cz, w, 2.2, d, 0xc2a15a);                                 // Bambuswände
  for (let k = -1; k <= 1; k++) q.box(cx + k * w / 3, 2.1, cz + d / 2 + 0.02, 0.12, 2.2, 0.05, 0x9a7a3a);
  q.box(cx, 2.1, cz + d / 2 + 0.03, 1.0, 1.5, 0.05, 0x3a2a1a);           // Tür
  for (let k = 0; k < 3; k++) q.box(cx, 4.3 + k * 0.6, cz, w + 1.4 - k * (w / 2.4), 0.6, d + 1.4 - k * (d / 2.4), k % 2 ? 0xc9a24a : 0xb08a3a);   // Strohdach
  q.box(cx - 0.4, 0, cz + d / 2 + 0.8, 0.9, 1.8, 0.2, 0x8b6a3a);          // Leiter
}

function mesa(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const layers = [0xc0623a, 0xd27a4a, 0xb35635, 0xd98a5a];
  let w = b.w - 0.4, d = b.d - 0.4, y = 0;
  const steps = 3 + Math.floor(b.seed * 2);
  for (let s = 0; s < steps; s++) {
    const off = (s % 2 ? 0.5 : -0.5) * b.roof;
    q.box(cx + off, y, cz - off, w, 1.8, d, layers[s % layers.length]);
    q.box(cx + off, y + 1.8, cz - off, w, 0.12, d, 0xe8a27a);
    y += 1.8; w *= 0.78; d *= 0.8;
  }
}

function adobe(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 0.8, d = b.d - 0.8, h = 3.4;
  q.box(cx, 0, cz, w, h, d, b.color);
  q.box(cx, h, cz, w, 0.5, d, shade(b.color, 0.9));
  q.box(cx, h + 0.5, cz, w - 0.5, 0.1, d - 0.5, shade(b.color, 1.08));
  q.box(cx, 0, cz + d / 2 + 0.02, 1.2, 2.2, 0.05, 0x6b4a2a);              // Tür
  for (const sx of [-1, 1]) q.box(cx + sx * w / 4, 1.4, cz + d / 2 + 0.02, 0.8, 0.8, 0.05, 0x3a2a1a);
  for (let k = -1; k <= 1; k++) q.box(cx + k * w / 3, h - 0.7, cz + d / 2 + 0.3, 0.3, 0.3, 0.6, 0x6b4a2a);   // Holzbalken
  if (b.roof > 0.5) q.box(cx + w / 2 - 0.8, h + 0.5, cz - d / 2 + 0.8, 1.0, 1.0, 1.0, 0x8a6a4a);   // Wassertonne
}

function igloo(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const r = Math.min(b.w, b.d) / 2 - 0.6;
  const rings = 5;
  for (let s = 0; s < rings; s++) {
    const t = s / rings, rr = r * Math.cos(t * Math.PI / 2) * 2, hh = r / rings * 1.1;
    q.box(cx, s * hh, cz, rr, hh, rr, s % 2 ? 0xf2f8fc : 0xe2eef6);
  }
  q.box(cx, r * 1.1, cz, r * 0.45, 0.4, r * 0.45, 0xffffff);
  // Eingangstunnel
  q.box(cx, 0, cz + r + 0.4, 1.6, 1.5, 1.8, 0xeaf3f9);
  q.box(cx, 0, cz + r + 1.32, 0.9, 1.1, 0.05, 0x3a4a5a);
}

function hut(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 0.8, d = b.d - 0.8, h = 3.2;
  q.box(cx, 0, cz, w, h, d, b.color);
  for (let k = 0; k < 4; k++) q.box(cx, 0.4 + k * 0.8, cz + d / 2 + 0.02, w, 0.1, 0.05, shade(b.color, 0.75));   // Balken
  q.box(cx, 0, cz + d / 2 + 0.03, 1.0, 2.0, 0.05, 0x3a2a1a);
  q.box(cx + w / 4, 1.3, cz + d / 2 + 0.03, 0.8, 0.8, 0.05, 0xffe08a);    // warmes Fenster
  q.box(cx, h, cz, w + 0.8, 0.5, d + 0.8, 0x6b4a2a);
  q.box(cx, h + 0.5, cz, w + 0.6, 0.8, d + 0.6, 0xffffff);                 // Schneedach
  q.box(cx + w / 4, h + 0.5, cz - d / 4, 0.8, 2.0, 0.8, 0x8a8a8a);
}

// Savanne: Rundhütte mit spitzem Strohdach (rund angenähert durch zwei gekreuzte Quader)
function rondavel(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const r = Math.min(b.w, b.d) - 1.4, h = 2.6;
  q.box(cx, 0, cz, r, h, r * 0.7, b.color);
  q.box(cx, 0, cz, r * 0.7, h, r, b.color);
  q.box(cx, 0.4, cz, r + 0.05, 0.3, r * 0.7 + 0.05, shade(b.color, 0.75));   // Zierband
  q.box(cx, 0, cz + r / 2 + 0.02, 1.0, 1.9, 0.05, 0x3a2a1a);                 // Tür
  const thatch = [0xc9a24a, 0xb8913e, 0xd4ae58, 0xb08a3a];
  for (let k = 0; k < 5; k++) {
    const w = (r + 1.2) * (1 - k * 0.19);
    q.box(cx, h + k * 0.55, cz, w, 0.55, w * 0.75, thatch[k % 4]);
    q.box(cx, h + k * 0.55, cz, w * 0.75, 0.55, w, thatch[(k + 1) % 4]);
  }
  q.box(cx, h + 2.75, cz, 0.25, 0.8, 0.25, 0x6b4a2a);
}

// Savanne: Holz-Lodge auf Stelzen mit Aussichtsdeck
function lodge(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 1.2, d = b.d - 1.2;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q.box(cx + sx * (w / 2 - 0.3), 0, cz + sz * (d / 2 - 0.3), 0.4, 1.4, 0.4, 0x6b4a2a);
  q.box(cx, 1.4, cz, w + 0.4, 0.3, d + 0.4, 0x8b6a3a);
  q.box(cx - w / 6, 1.7, cz - d / 6, w * 0.6, 2.4, d * 0.6, 0x9c7448);
  q.box(cx - w / 6, 2.6, cz - d / 6 + d * 0.3 + 0.02, w * 0.4, 0.8, 0.05, 0x35506e);
  q.box(cx, 1.7, cz + d / 2 + 0.1, w + 0.4, 0.8, 0.15, 0x6b4a2a);              // Geländer
  q.box(cx - w / 6, 4.1, cz - d / 6, w * 0.8, 0.35, d * 0.8, 0x5a7a3a);       // Grasdach
  q.box(cx - w / 6, 4.45, cz - d / 6, w * 0.6, 0.3, d * 0.6, 0x6b8a44);
}

// ---------------------------------------------------------------- Hannover-List
// Gründerzeit-Altbau (Hannover-List / Oststadt): geschlossene Häuserzeile mit Putz- oder Klinkerfassade,
// einzelnen Fenstern mit hellen Faschen, Geschossbändern, Erker zur Straße, Balkonen, Steildach mit Gauben.
// An Fußgängerzone und Allee: Läden mit Schaufenstern und Markise im Erdgeschoss.
// Fassaden nur vorne (Straße) und hinten (Hof) – die Seiten sind Brandwände zum Nachbarhaus.
const ROOF_TILE = [0xa8432f, 0x9a3c2a, 0x8a4a35];
const ROOF_SLATE = [0x4a4f5a, 0x565c67];
const AWNINGS = [0xb83a2e, 0x2f6b4a, 0x2f4f8a, 0xd88a2a, 0x7a3a6a];
function altbau(q, b) {
  const FLOOR = 3.2;
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 0.15, d = b.d - 0.15;
  const h = b.floors * FLOOR + 0.6;
  const wall = b.color;
  const band = b.brick ? 0xe6dbc2 : shade(wall, 0.88);
  const frame = b.brick ? 0xefe6d0 : shade(wall, 1.12);
  const glass = 0x2c3848, base = b.brick ? 0x6e5a4a : shade(wall, 0.7);
  const front = b.front ?? 0;
  const alongX = front <= 1;                                 // Straßenfassade verläuft entlang x
  const len = alongX ? w : d, depth = alongX ? d : w;
  const fs = front === 0 || front === 2 ? 1 : -1;            // Richtung der Straßenseite
  // Fassaden-Koordinaten → Welt: a = entlang der Fassade, c = Abstand der Box-Mitte vor der Wand
  const put = (sign, a, y, c, wa, hh, th, col) => alongX
    ? q.box(cx + a, y, cz + sign * (depth / 2 + c), wa, hh, th, col)
    : q.box(cx + sign * (depth / 2 + c), y, cz + a, th, hh, wa, col);
  // flache Teile (Fenster, Rahmen, Türen): nur die nach außen zeigende Fläche
  const flat = (sign, a, y, c, wa, hh, col) => alongX
    ? q.face(cx + a, y, cz + sign * (depth / 2 + c), wa, hh, 0, col, sign > 0 ? 3 : 4)
    : q.face(cx + sign * (depth / 2 + c), y, cz + a, 0, hh, wa, col, sign > 0 ? 0 : 1);
  const rnd = k => ((b.seed * 9301 + k * 49297) % 1 + 1) % 1;   // kleine, feste Zufallswerte je Haus

  q.box(cx, 0, cz, w, h, d, wall);                                         // Baukörper
  q.box(cx, 0, cz, w + 0.1, 0.9, d + 0.1, base);                           // Sockel
  q.box(cx, h - 0.5, cz, w + 0.45, 0.5, d + 0.45, band);                   // Traufgesims

  const axes = Math.max(2, Math.round(len / 2.5)), step = len / axes;
  const ax = k => -len / 2 + step * (k + 0.5);
  const erker = len >= 9 && !b.shop ? Math.floor(axes / 2) : -1;
  const balcony = !b.brick && rnd(1) > 0.4;
  for (const sign of [fs, -fs]) {
    const isFront = sign === fs;
    for (let f = 1; f < b.floors; f++) put(sign, 0, f * FLOOR + 0.05, 0.05, len, 0.2, 0.14, band);   // Geschossbänder
    for (let k = 0; k < axes; k++) {
      const a = ax(k);
      // Erdgeschoss
      if (isFront && b.shop) {
        flat(sign, a, 0.6, 0.03, step - 0.45, 2.1, 0x3a4a5e);                                   // Schaufenster
        flat(sign, a, 0.6, 0.08, 0.12, 2.1, frame);
      } else if (isFront && k === (erker >= 0 ? erker : 0)) {
        flat(sign, a, 0.5, 0.03, 1.2, 2.4, 0x5a3a28);                                          // Haustür
        flat(sign, a, 2.9, 0.03, 1.3, 0.3, frame);
      } else {
        if (isFront) flat(sign, a, 1.15, 0.02, 1.2, 1.7, frame);
        flat(sign, a, 1.3, 0.07, 0.9, 1.4, glass);
      }
      // Obergeschosse
      for (let f = 1; f < b.floors; f++) {
        const y = f * FLOOR + 0.75;
        if (isFront && k === erker) continue;                                                       // Erker wird extra gebaut
        if (isFront) flat(sign, a, y - 0.15, 0.02, 1.25, 1.85, frame);
        flat(sign, a, y, 0.07, 0.92, 1.55, glass);
        if (isFront && balcony && (k === 0 || k === axes - 1) && f < b.floors) {
          put(sign, a, f * FLOOR + 0.25, 0.5, step - 0.5, 0.14, 1.0, band);                         // Balkonplatte
          put(sign, a, f * FLOOR + 0.39, 0.96, step - 0.5, 0.85, 0.07, 0x3a3f4b);                   // Geländer
        }
      }
    }
    if (isFront && b.shop) {                                                                          // Markise
      const aw = AWNINGS[Math.floor(rnd(2) * AWNINGS.length)];
      put(sign, 0, 2.75, 0.65, len - 0.5, 0.16, 1.3, aw);
      put(sign, 0, 2.5, 1.28, len - 0.5, 0.4, 0.06, shade(aw, 1.25));
    }
    if (isFront && erker >= 0) {                                                                      // Erker über mehrere Geschosse
      const a = ax(erker), eh = (b.floors - 1) * FLOOR;
      put(sign, a, FLOOR, 0.4, 2.7, eh, 0.8, wall);
      for (let f = 1; f < b.floors; f++) {
        flat(sign, a, f * FLOOR + 0.6, 0.81, 1.5, 1.8, frame);
        flat(sign, a, f * FLOOR + 0.75, 0.86, 1.15, 1.55, glass);
        put(sign, a, f * FLOOR + 0.05, 0.42, 2.8, 0.2, 0.9, band);
      }
      put(sign, a, FLOOR + eh, 0.4, 2.9, 0.4, 0.95, band);                                         // Erker-Haube
      put(sign, a, FLOOR + eh + 0.4, 0.4, 2.1, 0.5, 0.7, b.roof < 0.55 ? ROOF_TILE[0] : ROOF_SLATE[0]);
    }
  }
  // Steildach, First parallel zur Straße (so bilden Nachbarhäuser eine durchgehende Dachlandschaft)
  const roofs = b.roof < 0.55 ? ROOF_TILE : ROOF_SLATE;
  const rc = roofs[Math.floor(rnd(3) * roofs.length)];
  const L = 5, rh = 0.62;
  for (let k = 0; k < L; k++) {
    const rd = (depth + 0.5) * (1 - k / L);
    const col = k % 2 ? shade(rc, 0.92) : rc;
    if (alongX) q.box(cx, h + k * rh, cz, w + 0.3, rh, rd, col); else q.box(cx, h + k * rh, cz, rd, rh, d + 0.3, col);
  }
  // Gauben auf der Straßenseite
  for (let k = 0; k < axes; k += 2) {
    if (k === erker) continue;
    const a = ax(k), off = fs * depth * 0.22;
    const gx = alongX ? cx + a : cx + off, gz = alongX ? cz + off : cz + a;
    q.box(gx, h + 0.4, gz, alongX ? 1.3 : 1.3, 1.5, 1.3, rc);
    q.box(gx + (alongX ? 0 : fs * 0.66), h + 0.7, gz + (alongX ? fs * 0.66 : 0), alongX ? 0.75 : 0.06, 0.85, alongX ? 0.06 : 0.75, glass);
    q.box(gx, h + 1.9, gz, 1.5, 0.3, 1.5, shade(rc, 0.85));
  }
  // Schornsteine am First
  const ch = rnd(4) > 0.5 ? 1 : -1;
  if (alongX) q.box(cx + ch * len * 0.3, h + 2.4, cz, 0.6, 1.4, 0.6, 0x8b4a3a);
  else q.box(cx, h + 2.4, cz + ch * len * 0.3, 0.6, 1.4, 0.6, 0x8b4a3a);
}

// Einfamilienhaus / Villa mit Walmdach
function villa(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 2.2, d = b.d - 2.2, h = 5.6;
  q.box(cx, 0, cz, w, h, d, b.color);
  q.box(cx, 0, cz, w + 0.1, 0.6, d + 0.1, shade(b.color, 0.8));
  for (const f of [1.2, 4.0]) {
    q.box(cx - w / 4, f, cz + d / 2 + 0.02, 1.0, 1.1, 0.06, 0x3a4658);
    q.box(cx + w / 4, f, cz + d / 2 + 0.02, 1.0, 1.1, 0.06, 0x3a4658);
  }
  q.box(cx, 0, cz + d / 2 + 0.03, 1.0, 2.1, 0.06, 0x6b4a2a);
  const tile = [0xa8432f, 0x9a3c2a, 0xb04a34];
  for (let k = 0; k < 4; k++) q.box(cx, h + k * 0.55, cz, w + 0.8 - k * (w / 3.2), 0.55, d + 0.8 - k * (d / 3.2), tile[k % 3]);
  q.box(cx + w / 3, h + 0.6, cz - d / 4, 0.6, 1.6, 0.6, 0x8b5a3b);
}

// Neue Wohnhäuser am Kanal: weiß, große Fenster, Balkone
function modern(q, b) {
  const FLOOR = 3;
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 0.6, d = b.d - 0.6, h = b.floors * FLOOR;
  q.box(cx, 0, cz, w - 0.3, h, d - 0.3, 0x2f3d50);
  for (let f = 0; f <= b.floors; f++) q.box(cx, f * FLOOR - 0.35, cz, w, 0.5, d, 0xf2f2ee);
  for (const sx of [-1, 1]) q.box(cx + sx * (w / 2 - 0.3), 0, cz, 0.6, h, d, 0xf2f2ee);
  for (let f = 1; f < b.floors; f++) q.box(cx, f * FLOOR - 0.35, cz + d / 2 + 0.6, w * 0.6, 0.25, 1.2, 0xdcdcd6);   // Balkone
  q.box(cx, h, cz, w, 0.4, d, 0xdcdcd6);
}

// Fabrikgebäude (Backstein, Sheddach, Schornstein)
function factory(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 0.6, d = b.d - 0.6, h = 8;
  const brick = 0xa8503a, dark = 0x8a3f2e;
  q.box(cx, 0, cz, w, h, d, brick);
  for (let f = 0; f < 3; f++) q.box(cx, 1.6 + f * 2.4, cz, w + 0.06, 1.1, d + 0.06, 0x3a4658);   // Fensterbänder
  for (let k = 0; k <= Math.round(w / 2.4); k++) {
    const px = cx - w / 2 + k * (w / Math.round(w / 2.4));
    q.box(px, 0, cz - d / 2, 0.5, h, 0.3, dark); q.box(px, 0, cz + d / 2, 0.5, h, 0.3, dark);
  }
  const n = Math.max(2, Math.round(d / 3));
  for (let k = 0; k < n; k++) {                                          // Sheddach
    const pz = cz - d / 2 + (k + 0.5) * d / n;
    q.box(cx, h, pz, w, 1.2, d / n * 0.55, 0x6b6f78);
    q.box(cx, h, pz + d / n * 0.3, w, 1.6, 0.2, 0x9fb8c8);
  }
  if (b.roof > 0.55) { q.box(cx + w / 3, 0, cz - d / 3, 1.6, 16, 1.6, dark); q.box(cx + w / 3, 16, cz - d / 3, 1.9, 0.6, 1.9, 0x5a2a1e); }
}

// Lister Turm am Rand der Eilenriede: Turm und Fachwerkhaus mit Biergarten
function tower(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 1, d = b.d - 1;
  // Fachwerkhaus: helle Gefache, dunkle Balken (Ständer, Riegel, Streben), steiles Ziegeldach
  const hw = w - 3, hx = cx - 1.5, beam = 0x4a2f22;
  q.box(hx, 0, cz, hw, 1.0, d, 0x8a7d6a);                              // Sockel aus Bruchstein
  q.box(hx, 1.0, cz, hw, 5.0, d, 0xf2ead8);
  for (const sz of [-1, 1]) {
    for (let k = 0; k <= Math.round(hw / 1.4); k++) q.box(hx - hw / 2 + k * hw / Math.round(hw / 1.4), 1.0, cz + sz * (d / 2 + 0.03), 0.22, 5.0, 0.08, beam);
    for (const y of [1.0, 3.4, 5.8]) q.box(hx, y, cz + sz * (d / 2 + 0.04), hw + 0.1, 0.22, 0.08, beam);
    for (let k = 0; k < Math.round(hw / 1.4); k += 2) {
      q.box(hx - hw / 2 + (k + 0.5) * hw / Math.round(hw / 1.4), 3.6, cz + sz * (d / 2 + 0.05), 0.18, 2.1, 0.06, beam);
    }
  }
  for (const sx of [-1, 1]) for (const y of [1.0, 3.4, 5.8]) q.box(hx + sx * (hw / 2 + 0.04), y, cz, 0.08, 0.22, d + 0.1, beam);
  for (let k = 0; k < 5; k++) q.box(hx, 6 + k * 0.7, cz, hw + 0.6, 0.7, (d + 0.8) * (1 - k / 5), k % 2 ? 0x9a3c2a : 0xa8432f);
  const tx = cx + w / 2 - 2;
  q.box(tx, 0, cz, 3.2, 14, 3.2, 0xb5583e);
  for (const y of [4, 8, 11.5]) q.box(tx, y, cz, 3.4, 0.4, 3.4, 0xd9c4a0);
  q.box(tx, 9.5, cz + 1.62, 1.0, 1.6, 0.06, 0x3a4658);
  for (let k = 0; k < 4; k++) q.box(tx, 14 + k * 0.9, cz, 3.6 - k * 0.85, 0.9, 3.6 - k * 0.85, 0x3f5a48);   // Kupferdach
  q.box(tx, 17.6, cz, 0.15, 1.2, 0.15, 0xffc93c);
  for (let k = -1; k <= 1; k++) q.box(cx - 2 + k * 2.2, 0, cz + d / 2 + 2.2, 1.6, 0.8, 0.9, 0x8b6a3a);   // Biertische
}

// Hannover Hauptbahnhof (Neorenaissance, 1879): Empfangsgebäude aus gelbem Backstein mit roten Bändern,
// Sandstein-Gesimsen und Fensterfaschen. Vorspringender, höherer Mittelbau mit drei monumentalen Rundbogenfenstern
// über drei Portalen, Seitenflügel mit zwei Reihen Rundbogenfenstern, vorspringende Eckpavillons.
// Dahinter Bahnsteige mit Bahnsteigdächern, im Norden (Raschplatz) ein flacher moderner Bau mit Glaseingang.
// Das Gebäude ist auf mehrere Chunks verteilt: jedes Stück zeichnet nur seinen Ausschnitt (an den Kanten gekappt).
const HBF = { brick: 0xe0c27e, brick2: 0xd6b670, band: 0xb0503a, stone: 0xece2c8, plinth: 0xcbbd9c, roof: 0x4b5560,
  roof2: 0x56606b, glass: 0x34465a, door: 0x4a3a2e, canopy: 0x8c949e, platform: 0xb9b4aa, bed: 0x6f6a64, rail: 0x5a5e66 };
function station(q, b) {
  const P = b.part ?? {}, F = P.full;
  if (!F) return;
  // Ausschnitt dieses Stücks (an den Außenkanten offen, damit Vorsprünge mitgezeichnet werden)
  const lx = P.left ? -1e9 : b.x0, hx = P.right ? 1e9 : b.x0 + b.w, lz = P.front ? -1e9 : b.z0, hz = P.back ? 1e9 : b.z0 + b.d;
  const B = (cx, y, cz, w, h, d, col) => {
    const x0 = Math.max(cx - w / 2, lx), x1 = Math.min(cx + w / 2, hx), z0 = Math.max(cz - d / 2, lz), z1 = Math.min(cz + d / 2, hz);
    if (x1 - x0 > 0.01 && z1 - z0 > 0.01) q.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, h, z1 - z0, col);
  };
  const inside = (x, z) => x >= lx && x < hx && z >= lz && z < hz;
  const FZ = F.z0;                                       // Hauptfassade (Süden, zum Ernst-August-Platz)
  const face = (x, y, z, w, h, col) => { if (inside(x, z + 0.5)) q.face(x, y, z, w, h, 0, col, 4); };   // flach, zeigt nach −z
  // Rundbogenfenster: Rechteck + abgestufter Bogen, mit Sandstein-Fasche
  const arch = (x, y, z, w, h) => {
    face(x, y - 0.25, z - 0.03, w + 0.7, h + w * 0.5 + 0.5, HBF.stone);
    face(x, y, z - 0.07, w, h, HBF.glass);
    for (let k = 1; k <= 3; k++) face(x, y + h + (k - 1) * w * 0.15, z - 0.07, w * (1 - k * 0.22), w * 0.15, HBF.glass);
  };
  const X0 = F.x0, X1 = F.x0 + F.w, XM = F.x0 + F.w / 2;
  const D = 22;                                          // Tiefe des Empfangsgebäudes
  const PAV = 20, MID = 36;                              // Breite Eckpavillon / Mittelbau
  const wingH = 15, pavH = 19, midH = 24;

  // ---------- Seitenflügel
  for (const [a0, a1] of [[X0 + PAV, XM - MID / 2], [XM + MID / 2, X1 - PAV]]) {
    const cx = (a0 + a1) / 2, w = a1 - a0;
    B(cx, 0, FZ + D / 2, w, wingH, D, HBF.brick);
    B(cx, 0, FZ + D / 2, w + 0.1, 1.4, D + 0.1, HBF.plinth);                                  // Sockel
    for (const y of [1.4, 7.4, wingH - 1.6]) B(cx, y, FZ + D / 2, w + 0.06, 0.45, D + 0.06, HBF.band);   // rote Bänder
    B(cx, wingH, FZ + D / 2, w + 0.6, 0.6, D + 0.6, HBF.stone);                               // Gesims
    for (let k = 0; k < 4; k++) B(cx, wingH + 0.6 + k * 0.75, FZ + D / 2, w, 0.75, D - 2 - k * 4.2, k % 2 ? HBF.roof2 : HBF.roof);   // Walmdach
    for (let x = a0 + 3; x < a1 - 1.5; x += 6) {                                              // zwei Reihen Rundbogenfenster
      arch(x, 2.4, FZ, 2.2, 3.4);
      arch(x, 8.6, FZ, 2.2, 3.6);
      B(x + 3, 1.4, FZ - 0.15, 0.5, wingH - 1.4, 0.3, HBF.brick2);                              // Lisenen zwischen den Achsen
    }
  }
  // ---------- Eckpavillons (springen 2,5 m vor)
  for (const cx of [X0 + PAV / 2, X1 - PAV / 2]) {
    B(cx, 0, FZ + D / 2 - 1.25, PAV, pavH, D + 2.5, HBF.brick);
    B(cx, 0, FZ + D / 2 - 1.25, PAV + 0.1, 1.6, D + 2.6, HBF.plinth);
    for (const y of [1.6, 7.8, pavH - 2]) B(cx, y, FZ + D / 2 - 1.25, PAV + 0.06, 0.5, D + 2.56, HBF.band);
    for (const sx of [-1, 1]) B(cx + sx * (PAV / 2 - 0.6), 0, FZ - 2.6, 1.4, pavH, 0.4, HBF.stone);   // Eckquader
    B(cx, pavH, FZ + D / 2 - 1.25, PAV + 0.8, 0.7, D + 3.3, HBF.stone);
    for (let k = 0; k < 5; k++) B(cx, pavH + 0.7 + k * 0.8, FZ + D / 2 - 1.25, PAV - k * 3.6, 0.8, D + 2 - k * 4.4, k % 2 ? HBF.roof2 : HBF.roof);   // Zeltdach
    for (const x of [cx - 5, cx, cx + 5]) { arch(x, 2.6, FZ - 2.5, 2.4, 3.6); arch(x, 9.2, FZ - 2.5, 2.4, 4.0); }
  }
  // ---------- Mittelbau (springt 4 m vor, höher): drei monumentale Rundbogenfenster über drei Portalen
  B(XM, 0, FZ + D / 2 - 2, MID, midH, D + 4, HBF.brick);
  B(XM, 0, FZ + D / 2 - 2, MID + 0.1, 1.8, D + 4.1, HBF.plinth);
  for (const y of [1.8, midH - 2.2]) B(XM, y, FZ + D / 2 - 2, MID + 0.06, 0.55, D + 4.06, HBF.band);
  for (const sx of [-1, 1]) for (const o of [0, 1]) B(XM + sx * (MID / 2 - 1 - o * 11.4), 1.8, FZ - 4.2, 1.6, midH - 3, 0.5, HBF.stone);   // Pilaster
  for (let k = -1; k <= 1; k++) {
    const x = XM + k * 11.4;
    face(x, 0.6, FZ - 4.07, 4.4, 5.2, HBF.door);                                             // Portal
    face(x, 0.4, FZ - 4.03, 5.4, 5.8, HBF.stone);
    arch(x, 7.0, FZ - 4, 7.0, 10.0);                                                           // monumentales Rundbogenfenster
    for (const dx of [-1.2, 1.2]) face(x + dx, 7.0, FZ - 4.11, 0.25, 10, HBF.stone);            // Sprossen
  }
  B(XM, midH, FZ + D / 2 - 2, MID + 1, 0.8, D + 5, HBF.stone);                                // Hauptgesims
  B(XM, midH + 0.8, FZ - 3.6, MID - 4, 2.6, 1.2, HBF.brick);                                   // Attika mit Schriftfeld
  face(XM, midH + 1.2, FZ - 4.25, MID - 10, 1.6, HBF.stone);
  for (let k = 0; k < 5; k++) B(XM, midH + 0.8 + k * 0.9, FZ + D / 2 - 1, MID - 2 - k * 5.2, 0.9, D + 1 - k * 4, k % 2 ? HBF.roof2 : HBF.roof);   // hohes Walmdach

  // ---------- Bahnsteige mit Bahnsteigdächern (hinter dem Empfangsgebäude)
  const zA = FZ + D, zB = F.z0 + F.d - 8;
  B((X0 + X1) / 2, 0, (zA + zB) / 2, F.w, 0.05, zB - zA, HBF.bed);                              // Gleisbett
  const n = 5, step = (zB - zA) / n;
  for (let k = 0; k < n; k++) {
    const pz = zA + step * (k + 0.5);
    B((X0 + X1) / 2, 0, pz, F.w - 8, 0.8, 4.2, HBF.platform);                                    // Bahnsteig
    for (const e of [-2.05, 2.05]) B((X0 + X1) / 2, 0.8, pz + e, F.w - 8, 0.04, 0.12, 0xf4f4ee);  // weiße Kante
    for (let x = X0 + 8; x < X1 - 6; x += 12) B(x, 0.8, pz, 0.35, 5.2, 0.35, HBF.canopy);        // Stützen
    B((X0 + X1) / 2, 6.0, pz, F.w - 6, 0.35, 7.0, HBF.canopy);                                  // Bahnsteigdach
    B((X0 + X1) / 2, 6.35, pz, F.w - 6, 0.25, 2.0, 0xc9d6e0);                                   // Oberlicht
    for (const e of [-step / 2 + 0.9, -step / 2 + 2.4]) B((X0 + X1) / 2, 0.05, pz + e, F.w, 0.12, 0.12, HBF.rail);   // Gleise
  }
  // ---------- Nordseite (Raschplatz): flacher moderner Bau mit Glaseingang in der Mitte
  B((X0 + X1) / 2, 0, F.z0 + F.d - 4, F.w, 8, 8, 0xc9cdd2);
  B((X0 + X1) / 2, 2.4, F.z0 + F.d + 0.02, F.w, 2.2, 0.1, HBF.glass);
  B(XM, 0, F.z0 + F.d + 0.4, 16, 6.5, 0.8, 0x9fb8c8);
  B((X0 + X1) / 2, 8, F.z0 + F.d - 4, F.w + 0.4, 0.5, 8.4, 0xb4b9bf);
}

// Tankstelle „TANKE“ (eigene Marke, Farben Petrol + Orange): weißes Dach auf vier Säulen mit Leuchtfeldern
// und farbiger Blende, zwei Zapfsäulen-Inseln, Shop mit Glasfront, Preismast, Betonvorplatz mit Markierungen.
// Lokale Maße: u entlang der Straße (−8 … 8 m), v von der Straße nach innen (0 … 12 m).
const GAS = { petrol: 0x0f6f78, orange: 0xff8a1a, white: 0xf4f6f7, grey: 0xb9bdbf, dark: 0x2a2f36, glass: 0x5a8fae,
  concrete: 0xc9c9c3, line: 0xf4f4ee, light: 0xfff6d8, screen: 0x13262e, digit: 0xffa21f };
function gasstation(q, b) {
  const f = b.front, cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, x1 = b.x0 + b.w, z1 = b.z0 + b.d;
  const along = f === 's' || f === 'n';
  const P = (u, y, v, wu, h, wv, col) => {
    const [x, z] = f === 's' ? [cx + u, b.z0 + v] : f === 'n' ? [cx - u, z1 - v] : f === 'w' ? [b.x0 + v, cz - u] : [x1 - v, cz + u];
    if (along) q.box(x, y, z, wu, h, wv, col); else q.box(x, y, z, wv, h, wu, col);
  };
  // Vorplatz: Beton, Fahrspur-Markierungen, Bordstein hinten
  P(0, 0, 6, 16, 0.03, 12, GAS.concrete);
  for (const u of [-5.4, -0.6, 0.6, 5.4]) P(u, 0.03, 4.5, 0.12, 0.01, 5.5, GAS.line);
  P(0, 0.03, 8.8, 15.6, 0.01, 0.12, GAS.line);
  // Shop: Wände, Glasfront mit Tür, Blende mit Logo, Flachdach mit Technik
  P(0, 0, 10.4, 12.4, 3.6, 2.8, GAS.white);
  P(0, 0, 10.4, 12.6, 0.4, 3.0, GAS.grey);
  P(-1.2, 0.4, 8.98, 7.6, 2.6, 0.05, GAS.glass);
  for (const u of [-4.6, -2.7, -0.8, 0.9, 2.6]) P(u, 0.4, 8.95, 0.12, 2.6, 0.06, GAS.dark);       // Fensterrahmen
  P(4.0, 0, 8.97, 1.6, 2.6, 0.06, GAS.dark);                                                        // Tür
  P(4.0, 0.15, 8.94, 1.2, 2.3, 0.04, GAS.glass);
  P(0, 3.0, 8.96, 12.6, 0.8, 0.12, GAS.petrol);                                                     // Blende
  P(-4.8, 3.08, 8.88, 1.9, 0.64, 0.06, GAS.orange); P(-4.8, 3.2, 8.84, 1.2, 0.4, 0.04, GAS.white);  // Logo-Feld
  for (const [u, w] of [[-1.5, 0.5], [-0.7, 0.5], [0.1, 0.5], [0.9, 0.5], [1.7, 0.5]]) P(u, 3.18, 8.86, w * 0.8, 0.44, 0.04, GAS.white);   // Schriftzug (Blockbuchstaben)
  P(0, 3.6, 10.4, 12.8, 0.25, 3.2, GAS.grey);                                                       // Dachrand
  P(3, 3.85, 11, 2.2, 0.8, 1.4, 0xa0a6aa); P(-3.5, 3.85, 10.6, 1.4, 0.6, 1.2, 0xa0a6aa);           // Klimageräte
  // Dachsäulen (mit Orange-Sockel) und großes Dach mit Blende und Leuchtfeldern
  for (const u of [-6.5, 6.5]) for (const v of [1.2, 7.8]) {
    P(u, 0, v, 0.5, 5.2, 0.5, GAS.white);
    P(u, 0, v, 0.62, 0.8, 0.62, GAS.orange);
  }
  // Dach als offener Rahmen (von oben sieht man das Auto darunter): Blende rundherum, Träger über den Inseln
  P(0, 5.2, 0.25, 15.4, 0.7, 0.5, GAS.petrol); P(0, 5.2, 8.75, 15.4, 0.7, 0.5, GAS.petrol);           // vorne/hinten
  for (const u of [-7.45, 7.45]) P(u, 5.2, 4.5, 0.5, 0.7, 8.0, GAS.petrol);                          // seitlich
  P(0, 5.18, 0.02, 15.5, 0.14, 0.06, GAS.orange);                                                     // Zierstreifen vorne
  P(0, 5.9, 0.25, 15.4, 0.12, 0.6, GAS.white); P(0, 5.9, 8.75, 15.4, 0.12, 0.6, GAS.white);
  for (const u of [-7.45, 7.45]) P(u, 5.9, 4.5, 0.6, 0.12, 8.0, GAS.white);
  P(-5.2, 5.35, -0.02, 2.4, 0.42, 0.05, GAS.orange); P(-5.2, 5.45, -0.05, 1.4, 0.22, 0.04, GAS.white);   // Logo vorne
  for (const u of [-3, 3]) {
    P(u, 5.3, 4.5, 1.8, 0.45, 8.0, GAS.white);                                                       // Träger über der Insel
    P(u, 5.75, 4.5, 1.9, 0.1, 8.1, GAS.petrol);
    for (const v of [1.6, 3.6, 5.6, 7.4]) P(u, 5.26, v, 1.3, 0.05, 1.1, GAS.light);                  // Leuchtfelder
  }
  for (const v of [2.4, 6.6]) P(0, 5.35, v, 14.4, 0.25, 0.25, GAS.grey);                             // Querstreben
  // Zapfsäulen-Inseln: Bordstein, zwei Säulen je Insel mit Display, Schlauch, Pistole, Dachschild
  for (const u of [-3, 3]) {
    P(u, 0, 4.5, 1.3, 0.12, 4.2, GAS.grey);                                                        // flacher Bordstein
    for (const v of [3.7, 5.3]) {
      P(u, 0.12, v, 0.8, 1.8, 0.55, GAS.white);
      P(u, 1.92, v, 0.82, 0.2, 0.57, GAS.petrol);
      P(u, 0.6, v, 0.84, 0.18, 0.6, GAS.orange);
      for (const s of [-1, 1]) {
        P(u + s * 0.43, 1.25, v, 0.04, 0.42, 0.42, GAS.screen);                                     // Display
        P(u + s * 0.45, 1.36, v - 0.06, 0.02, 0.1, 0.22, GAS.digit);
        P(u + s * 0.45, 1.3, v + 0.14, 0.03, 0.1, 0.12, 0x8a9096);                                   // Tasten
        P(u + s * 0.47, 0.9, v - 0.12, 0.08, 0.24, 0.12, GAS.dark);                                  // Zapfpistole
        P(u + s * 0.52, 0.45, v - 0.12, 0.05, 0.5, 0.05, GAS.dark);                                  // Schlauch
      }
    }
    P(u, 2.15, 4.5, 0.3, 0.9, 0.3, GAS.grey);                                                        // Mast
    P(u, 3.0, 4.5, 0.25, 0.7, 2.2, GAS.petrol); P(u, 3.15, 4.5, 0.28, 0.35, 1.4, GAS.orange);       // Inselschild
  }
  // Preismast an der Straße: Logo oben, drei Preiszeilen
  P(7.3, 0, 0.6, 0.5, 6.2, 0.5, GAS.grey);
  P(7.3, 3.4, 0.6, 2.1, 3.0, 0.35, GAS.petrol);
  P(7.3, 5.6, 0.4, 1.7, 0.6, 0.06, GAS.orange);
  for (let k = 0; k < 3; k++) {
    P(7.3, 3.7 + k * 0.62, 0.4, 1.7, 0.48, 0.05, GAS.screen);
    for (let n = 0; n < 4; n++) P(6.82 + n * 0.3, 3.78 + k * 0.62, 0.36, 0.2, 0.32, 0.03, GAS.digit);
  }
  // Kleinkram: Mülleimer, Luft-/Wasserstation, Poller am Shop
  P(-7.2, 0, 8.4, 0.5, 0.9, 0.5, GAS.dark);
  P(7.1, 0, 8.3, 0.6, 1.3, 0.4, 0x2f6fb0); P(7.1, 1.0, 8.1, 0.3, 0.2, 0.06, GAS.white);
  for (const u of [-5.5, -2.5, 0.5]) P(u, 0, 8.6, 0.25, 0.9, 0.25, 0xffd21f);
}

// ---------------------------------------------------------------- Canyonland
const STRATA_C = [0xb5552e, 0xcf7444, 0xa84a28, 0xdc8a56, 0xc0623a, 0xe29a66];
// Tafelberg / Felsturm: steile Wände in roten Gesteinsschichten, flache Kuppe mit Bewuchs, Geröll am Fuß
function butte(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const tall = 7 + Math.floor(b.seed * 4) * 1.6, layers = Math.round(tall / 1.15);
  let w = b.w - 0.5, d = b.d - 0.5;
  for (let k = 0; k < layers; k++) {
    const y = k * 1.15, inset = k > layers - 3 ? 0.35 : (k % 3 === 0 ? 0.12 : 0);
    w -= inset; d -= inset;
    q.box(cx + (k % 2 ? 0.08 : -0.08), y, cz, w, 1.15, d, STRATA_C[(k + Math.floor(b.seed * 6)) % STRATA_C.length]);
  }
  const top = layers * 1.15;
  q.box(cx, top, cz, w + 0.1, 0.12, d + 0.1, 0xe8a27a);                                   // helle Kante
  q.box(cx - w * 0.2, top + 0.12, cz + d * 0.15, 1.0, 0.6, 1.0, 0x6b7a3a);                  // Bewuchs oben
  q.box(cx + w * 0.25, top + 0.12, cz - d * 0.2, 0.7, 0.45, 0.7, 0x5a6a30);
  for (const [dx, dz, sz] of [[0.55, 0.5, 1.2], [-0.5, 0.45, 0.9], [0.45, -0.55, 1.0], [-0.55, -0.4, 0.7]])
    q.box(cx + dx * b.w, 0, cz + dz * b.d, sz, sz * 0.6, sz * 0.9, 0xa85a36);              // Geröll
}
// Natürlicher Felsbogen über drei Kacheln: zwei Pfeiler, geschwungener Bogen (in Stufen), darunter frei
function rockarch(q, b) {
  const horiz = b.side === 0, L = horiz ? b.w : b.d;
  const P = (a, y, len, h, col, wid = 3.0) => horiz ? q.box(b.x0 + a, y, b.z0 + 2, len, h, wid, col) : q.box(b.x0 + 2, y, b.z0 + a, wid, h, len, col);
  for (const a of [2, L - 2]) for (let k = 0; k < 6; k++) P(a, k * 1.2, 3.0 - k * 0.12, 1.2, STRATA_C[k % STRATA_C.length], 3.0 - k * 0.1);   // Pfeiler
  const steps = 7;
  for (let k = 0; k < steps; k++) {                                                          // Bogen: unten breiter, oben flacher
    const t = k / (steps - 1), y = 5.6 + Math.sin(t * Math.PI) * 1.6, a = 2.6 + t * (L - 5.2);
    P(a, y, (L - 5.2) / (steps - 1) + 0.6, 1.4, STRATA_C[(k + 2) % STRATA_C.length], 2.6);
  }
  P(L / 2, 8.4, 3.4, 0.4, 0xe8a27a, 2.2);
}
// Blockhütte (Ranger): Rundholzwände, Vordach mit Pfosten, Steinkamin
function cabin(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 1.6, d = b.d - 1.6;
  for (let k = 0; k < 6; k++) q.box(cx, k * 0.45, cz, w, 0.45, d, k % 2 ? 0x7a4b2e : 0x8a5a3a);
  q.box(cx, 0.4, cz + d / 2 + 0.02, 0.9, 1.9, 0.06, 0x3a2a1a);
  q.box(cx + w / 3, 1.2, cz + d / 2 + 0.02, 0.8, 0.7, 0.06, 0xffd88a);
  for (let k = 0; k < 4; k++) q.box(cx, 2.7 + k * 0.4, cz, w + 0.8 - k * (w / 4), 0.4, d + 0.8, 0x5a3a24);   // Dach
  q.box(cx, 2.7, cz + d / 2 + 1.0, w, 0.12, 1.6, 0x5a3a24);                                  // Vordach
  for (const sx of [-1, 1]) q.box(cx + sx * (w / 2 - 0.2), 0, cz + d / 2 + 1.6, 0.18, 2.7, 0.18, 0x6b4a2a);
  q.box(cx - w / 2 + 0.4, 0, cz - d / 4, 0.8, 4.6, 0.8, 0x8a7d6a);                          // Kamin
}

function gardenhut(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const col = [0x6f9a54, 0x9a6a3a, 0x5a7aa0, 0xc9a24a][b.side];
  q.box(cx, 0, cz, 2.4, 2.1, 2.0, col);
  q.box(cx, 2.1, cz, 2.8, 0.25, 2.4, 0x4a3a32);
  q.box(cx, 0, cz + 1.01, 0.8, 1.6, 0.05, 0x3a2a1a);
}

// Frostheim: Lebkuchenhaus mit Zuckerguss-Kanten, verschneitem Giebeldach, leuchtenden Fenstern und Bonbons
function lebkuchen(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 1.4, d = b.d - 1.4, h = 3.4;
  q.box(cx, 0, cz, w, h, d, 0x7a4a2a);                                                 // Lebkuchenbraun
  for (const sx of [-1, 1]) q.box(cx + sx * w / 2, 0, cz, 0.16, h, d, 0xf4f4f0);        // weiße Eckkanten
  q.box(cx, 0, cz + d / 2, w, h, 0.16, 0xf4f4f0);
  q.box(cx, h - 0.2, cz, w + 0.1, 0.25, d + 0.1, 0xf4f4f0);                             // obere Kante
  q.box(cx, 0, cz + d / 2 + 0.03, 1.0, 2.0, 0.08, b.color);                             // Tür
  for (const fx of [-w / 3, w / 3]) q.box(cx + fx, 1.3, cz + d / 2 + 0.03, 0.9, 0.9, 0.08, 0xffdf8a);   // leuchtende Fenster
  for (let k = 0; k < 4; k++) q.box(cx, h + k * 0.45, cz, w + 1.0 - k * (w / 4), 0.5, d + 1.0, 0xf6fafd);   // Schneedach
  const candy = [0xff3b3b, 0x2f9e4a, 0x3aa0ff, 0xffd21f];
  for (let n = 0; n < 5; n++) q.box(cx - w / 2 + 0.4 + n * (w / 4.5), h + 0.1, cz + d / 2 + 0.6, 0.3, 0.3, 0.3, candy[n % candy.length]);   // Bonbons
  q.box(cx, h - 0.1, cz + d / 2 + 0.12, w, 0.1, 0.1, 0xffe14a);                         // Lichterkette
  q.box(cx - w / 2 + 0.6, h, cz - d / 4, 0.8, 1.8, 0.8, 0x6a4030);                      // Schornstein
  q.box(cx - w / 2 + 0.6, h + 1.8, cz - d / 4, 1.0, 0.3, 1.0, 0xf6fafd);                // Schneehaube
}

// Prärie: rote Scheune mit Satteldach (in Stufen), weißen Kanten und Silo
function farmhouse(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 2.0, d = b.d - 1.4, h = 4.2;
  const red = 0xb5442f, white = 0xf2efe6, roof = 0x4a3a32;
  q.box(cx - 1, 0, cz, w, h, d, red);
  for (let k = 0; k < 4; k++) q.box(cx - 1, h + k * 0.7, cz, w + 0.4 - k * (w / 4), 0.7, d + 0.4, k === 3 ? white : roof);
  q.box(cx - 1, 0, cz + d / 2 + 0.02, 2.6, 3.0, 0.08, white);                 // Scheunentor mit Kreuz
  q.box(cx - 1, 0, cz + d / 2 + 0.06, 2.2, 2.6, 0.06, 0x8a2f22);
  q.box(cx - 1, 1.3, cz + d / 2 + 0.1, 2.4, 0.2, 0.05, white);
  q.box(cx - 1, h - 0.3, cz + d / 2 + 0.02, w, 0.3, 0.08, white);
  // Silo
  const sx = cx + w / 2 + 0.4;
  q.box(sx, 0, cz - d / 4, 2.2, 7.0, 2.2, 0xcfd4dc);
  q.box(sx, 0, cz - d / 4, 1.6, 7.0, 2.4, 0xc4c9d1);
  q.box(sx, 7.0, cz - d / 4, 1.8, 0.8, 1.8, 0x9aa1ab);
  q.box(sx, 7.8, cz - d / 4, 1.0, 0.5, 1.0, 0x9aa1ab);
}

// Prärie: Holz-Windrad (Gitterturm + Rad aus Flügeln + Wetterfahne)
function windmill(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const wood = 0x8b6a3a, dark = 0x5a4428;
  const H = 9;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    for (let k = 0; k < 6; k++) {                       // schräge Beine aus Stufen
      const t = k / 6, o = 1.4 * (1 - t) + 0.35;
      q.box(cx + sx * o, k * (H / 6), cz + sz * o, 0.3, H / 6 + 0.05, 0.3, wood);
    }
  }
  for (const y of [2, 4.5, 7]) {                        // Querstreben
    const o = 1.4 * (1 - y / H) + 0.35;
    q.box(cx, y, cz - o, o * 2, 0.18, 0.18, dark); q.box(cx, y, cz + o, o * 2, 0.18, 0.18, dark);
    q.box(cx - o, y, cz, 0.18, 0.18, o * 2, dark); q.box(cx + o, y, cz, 0.18, 0.18, o * 2, dark);
  }
  q.box(cx, H, cz, 1.0, 0.8, 1.6, dark);                // Nabe/Gehäuse
  // Rad: Flügel im Kreis (feste Stellung)
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2;
    q.box(cx + Math.cos(a) * 1.6, H + 0.4 + Math.sin(a) * 1.6 - 0.25, cz + 1.0, 0.5, 0.5, 0.12, k % 2 ? 0xe9e2d0 : 0xd8cfb8);
    q.box(cx + Math.cos(a) * 0.9, H + 0.4 + Math.sin(a) * 0.9 - 0.1, cz + 0.95, 0.25, 0.25, 0.1, 0xb0a890);
  }
  q.box(cx, H + 0.2, cz - 1.6, 0.15, 0.15, 2.2, dark);  // Fahne
  q.box(cx, H - 0.4, cz - 2.6, 0.1, 1.4, 1.2, 0xb5442f);
  q.box(cx + 1.4, 0, cz + 1.4, 1.6, 1.0, 1.6, 0x8a9aa8); // Wassertrog
}

// ---------------------------------------------------------------- Costa Bonita (Küstenstadt)
// Weißes Haus: glatte Kalkwände, Terrakotta-Walmdach, grüne Fensterläden, Dachterrasse oder Pool im Garten
function casa(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 1.4, d = b.d - 1.4, h = b.floors * 3.1;
  q.box(cx, 0, cz, w, h, d, b.color);
  q.box(cx, 0, cz, w + 0.12, 0.5, d + 0.12, 0xd8cfbd);                                   // Sockel
  for (let f = 0; f < b.floors; f++) for (const sx of [-1, 1]) for (const [fx, fz, ww, dd] of [[0, 1, 0.9, 0.06], [1, 0, 0.06, 0.9]]) {
    const px = cx + (fx ? sx * (w / 2 + 0.03) : sx * w / 4), pz = cz + (fz ? sx * (d / 2 + 0.03) : 0);
    q.box(px, f * 3.1 + 1.1, pz, ww, 1.1, dd, 0x2f3d4a);                                  // Fenster
    if (fz) { q.box(px - 0.6, f * 3.1 + 1.1, pz, 0.28, 1.1, 0.08, 0x3f8a5a); q.box(px + 0.6, f * 3.1 + 1.1, pz, 0.28, 1.1, 0.08, 0x3f8a5a); }   // Läden
  }
  q.box(cx, 0, cz + d / 2 + 0.04, 0.95, 2.1, 0.06, 0x8a5a32);                            // Tür
  if (b.roof < 0.65) {                                                                   // Terrakotta-Walmdach (gestuft)
    const tile = [0xc0583a, 0xb44f33, 0xca6342];
    for (let k = 0; k < 3; k++) q.box(cx, h + k * 0.45, cz, w + 0.6 - k * (w / 2.6), 0.45, d + 0.6 - k * (d / 2.6), tile[k]);
  } else {                                                                               // Flachdach mit Terrasse und Pergola
    q.box(cx, h, cz, w + 0.2, 0.4, d + 0.2, shade(b.color, 0.95));
    for (const sx of [-1, 1]) q.box(cx + sx * (w / 2 - 0.2), h + 0.4, cz, 0.2, 0.7, d, shade(b.color, 0.92));
    q.box(cx - w / 4, h + 0.4, cz, 0.12, 2.0, 0.12, 0x8a6a4a); q.box(cx - w / 4, h + 2.3, cz, w / 2, 0.12, d * 0.7, 0x8a6a4a);
  }
  if (b.seed > 0.55) q.box(cx + w / 2 - 0.4, 0.3, cz - d / 2 + 0.3, 0.9, 1.4, 0.9, 0xd94f8a);   // Bougainvillea an der Ecke
}

// Hotel an der Küste: mehrere Etagen, durchgehende Balkone mit Glasbrüstung, Flachdach mit Pool und Schirmen
function hotel(q, b) {
  const FLOOR = 3.1, cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const w = b.w - 1.0, d = b.d - 1.6, h = b.floors * FLOOR;
  q.box(cx, 0, cz, w - 0.4, h, d - 0.4, 0x324456);                                       // dunkle Fensterfront
  for (const sx of [-1, 1]) q.box(cx + sx * (w / 2 - 0.4), 0, cz, 0.8, h, d, b.color);  // helle Seitenwände
  for (let f = 1; f <= b.floors; f++) {
    q.box(cx, f * FLOOR - 0.3, cz, w, 0.35, d + 1.4, b.color);                           // Geschossdecke mit Balkon
    if (f < b.floors) for (const sz of [-1, 1]) q.box(cx, f * FLOOR + 0.05, cz + sz * (d / 2 + 0.68), w - 0.3, 0.8, 0.06, 0x9fd6e8);   // Glasbrüstung
  }
  q.box(cx, 0, cz + d / 2 + 0.05, 3.0, 2.6, 0.08, 0x8fc4d8);                             // Eingang
  q.box(cx, 2.6, cz + d / 2 + 1.0, 4.0, 0.25, 2.0, 0xf2eee4);                            // Vordach
  q.box(cx, h, cz, w, 0.5, d, b.color);
  q.box(cx - w / 5, h + 0.5, cz, w / 2.4, 0.08, d * 0.55, 0x3ec6dc);                     // Dachpool
  for (const sx of [0.18, 0.36]) { q.box(cx + w * sx, h + 0.5, cz, 0.12, 1.8, 0.12, 0xe8e2d0); q.box(cx + w * sx, h + 2.2, cz, 1.6, 0.15, 1.6, 0xf2f2f0); }
}

// Villa am Hang: zwei versetzte weiße Kuben mit großen Glasfronten, Terrasse mit Infinity-Pool
// Mediterrane Villa: warme Kalkwände, Terrakotta-Walmdächer, Arkadengang mit Rundbögen zum Pool, Eckturm,
// Holzläden und eine Pergola mit Wein. Vorderseite = Süden (zum Pool und Meer).
function medvilla(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 1.0, d = b.d - 1.0, H = 3.6;
  const fz = cz - d / 2, wood = 0x7a4a2a, tile = [0xc0583a, 0xb44f33, 0xca6342];
  q.box(cx, 0, cz, w + 0.3, 0.4, d + 0.3, 0xcbb894);                                    // Natursteinsockel
  q.box(cx, 0.4, cz + 1.0, w, H, d - 2.0, b.color);                                       // Erdgeschoss (hinter dem Arkadengang)
  // Arkadengang: Säulen, Bögen (gestuft), schattige Laube dahinter
  q.box(cx, 0.4, fz + 1.0, w - 0.4, H - 0.2, 0.1, 0x6a5a48);
  const n = 5;
  for (let k = 0; k <= n; k++) q.box(cx - w / 2 + 0.3 + k * (w - 0.6) / n, 0.4, fz + 0.25, 0.45, H - 0.6, 0.45, b.color);
  for (let k = 0; k < n; k++) {
    const ax = cx - w / 2 + 0.3 + (k + 0.5) * (w - 0.6) / n, aw = (w - 0.6) / n - 0.45;
    q.box(ax, H - 0.55, fz + 0.25, aw, 0.25, 0.45, b.color); q.box(ax, H - 0.75, fz + 0.25, aw * 0.6, 0.2, 0.45, b.color);   // Bogen
  }
  q.box(cx, H - 0.2, fz + 0.9, w + 0.1, 0.5, 1.8, b.color);                               // Decke über dem Gang
  // Obergeschoss, etwas schmaler, mit Fenstern und Holzläden
  q.box(cx - w * 0.08, H + 0.3, cz + 0.6, w * 0.72, 3.0, d - 1.2, b.color);
  for (let k = -1; k <= 1; k++) {
    const wx = cx - w * 0.08 + k * w * 0.22, wz = cz + 0.6 - (d - 1.2) / 2 - 0.03;
    q.box(wx, H + 1.1, wz, 0.9, 1.3, 0.06, 0x2f3d4a);
    for (const sx of [-1, 1]) q.box(wx + sx * 0.62, H + 1.1, wz - 0.02, 0.3, 1.3, 0.06, wood);
  }
  // Terrakotta-Walmdächer
  for (let k = 0; k < 3; k++) q.box(cx - w * 0.08, H + 3.3 + k * 0.45, cz + 0.6, w * 0.72 + 0.8 - k * w * 0.24, 0.45, d - 0.4 - k * (d - 1.2) / 3, tile[k]);
  // Eckturm mit eigenem Dach
  const tx = cx + w / 2 - 1.3, tz = cz + d / 2 - 1.3;
  q.box(tx, 0.4, tz, 2.4, H + 4.2, 2.4, shade(b.color, 0.97));
  q.box(tx, H + 2.6, tz - 1.23, 0.7, 1.0, 0.06, 0x2f3d4a);
  for (let k = 0; k < 3; k++) q.box(tx, H + 4.6 + k * 0.4, tz, 3.0 - k * 0.9, 0.4, 3.0 - k * 0.9, tile[k]);
  // Pergola mit Wein an der Seite
  const px = cx - w / 2 - 0.2;
  for (const dz of [-1.6, 1.0]) q.box(px, 0.4, cz + dz, 0.2, 2.6, 0.2, wood);
  q.box(px + 0.6, 2.9, cz - 0.3, 1.6, 0.15, 3.2, wood); q.box(px + 0.6, 3.05, cz - 0.3, 1.5, 0.3, 3.0, 0x5a9a3c);
  q.box(cx + w * 0.3, H + 3.4, cz + d * 0.35, 0.6, 1.4, 0.6, b.color);                    // Schornstein
}

// Moderne Villa: weiße Kuben, große Glasfront zum Pool, auskragendes Obergeschoss mit Holzverkleidung,
// Flachdächer mit dünner Kante, Glasbrüstung auf der Dachterrasse
function modvilla(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 1.0, d = b.d - 1.0;
  const fz = cz - d / 2, dir = b.side ? -1 : 1, glass = 0x2c4558, wood = 0x9a6a40;
  q.box(cx, 0, cz, w + 0.3, 0.3, d + 0.3, 0xe2dccf);                                     // heller Sockel
  q.box(cx, 0.3, cz + 0.4, w, 3.2, d - 0.8, b.color);                                     // Erdgeschoss
  q.box(cx - dir * w * 0.1, 0.5, fz + 0.38, w * 0.72, 2.8, 0.06, glass);                  // Glasfront
  for (let k = 0; k < 5; k++) q.box(cx - dir * w * 0.1 - w * 0.36 + k * w * 0.18, 0.5, fz + 0.36, 0.08, 2.8, 0.08, 0xd8dde4);   // Rahmen
  // Obergeschoss: kragt zum Pool hin aus, Holzband, Glas
  const ux = cx + dir * w * 0.12;
  q.box(ux, 3.5, cz - 0.3, w * 0.7, 2.9, d + 0.2, b.color);
  q.box(ux, 3.5, cz - 0.3 - (d + 0.2) / 2 - 0.03, w * 0.7, 0.5, 0.06, wood);
  q.box(ux, 4.1, cz - 0.3 - (d + 0.2) / 2 - 0.03, w * 0.6, 2.0, 0.06, glass);
  q.box(ux + dir * w * 0.36, 3.5, cz - 0.3, 0.06, 2.9, d * 0.8, wood);                   // Holzverkleidung an der Seite
  q.box(ux, 6.4, cz - 0.3, w * 0.74, 0.25, d + 0.5, shade(b.color, 0.96));                 // Flachdach mit Kante
  // Dachterrasse über dem Erdgeschoss mit Glasbrüstung
  const tx = cx - dir * w * 0.36;
  q.box(tx, 3.5, fz + 0.6, w * 0.26, 0.6, 0.06, 0x9fd6e8);
  q.box(tx, 3.5, cz, 0.06, 0.6, d - 1.2, 0x9fd6e8);
  q.box(cx, 3.5, cz + 0.4, w + 0.2, 0.15, d - 0.6, shade(b.color, 0.95));
}

// Berg im Norden: Kalkstein, gestuft nach oben, grüne Flecken, helle Felsbänder
function sierra(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2;
  const hMax = 16 + b.roof * 22, w = b.w + 0.2, d = b.d + 0.2;
  const rock = [0xd6cfbf, 0xcac2b0, 0xe0dacb];
  const steps = 5;
  for (let k = 0; k < steps; k++) {
    const t = k / steps, ww = w * (1 - t * 0.7), dd = d * (1 - t * 0.55);
    const off = (b.seed - 0.5) * k * 0.8;
    q.box(cx + off, k * hMax / steps, cz + t * d * 0.2, ww, hMax / steps + 0.1, dd, rock[k % 3]);
    if (k < 4) q.box(cx + off - ww * 0.15, (k + 1) * hMax / steps - 0.2, cz + t * d * 0.2 - dd * 0.2, ww * 0.5, 0.5, dd * 0.4, k < 2 ? 0x6f8a4a : 0x7f9a56);   // Bewuchs
  }
}

// ---------------------------------------------------------------- Rione Notte (raue Hafenstadt im Süden)
// Altes Mehrfamilienhaus: verblasster Putz mit Schadstellen, Fensterläden, Balkone mit Eisengeländer und Wäsche,
// Laden im Erdgeschoss (Markise, Rollgitter, Schild) oder Haustür, Graffiti unten, Wassertank und Schüssel auf dem Dach.
// Details sind meist flache Flächen (face), damit viele Häuser auf dem iPad flüssig bleiben.
function palazzo(q, b) {
  const FLOOR = 3.1, cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 0.2, d = b.d - 0.2;
  const h = b.floors * FLOOR + 0.5, wall = b.color;
  const rnd = k => ((b.seed * 9301 + k * 49297) % 1 + 1) % 1;
  const shutter = [0x3f6a4a, 0x6a4a2e, 0x4a5a6a, 0x5a6a3a][Math.floor(rnd(1) * 4)];
  const SIDES = { s: [4, 0, -1], n: [3, 0, 1], w: [1, -1, 0], e: [0, 1, 0] };
  const len = s => (s === 's' || s === 'n' ? w : d);
  // Fläche auf der Fassade: a = entlang der Fassade, off = Abstand vor der Wand
  const face = (s, a, y, wa, hh, off, col) => {
    const [fi, nx, nz] = SIDES[s];
    if (nz) q.face(cx + a, y, cz + nz * (d / 2 + off), wa, hh, 0, col, fi);
    else q.face(cx + nx * (w / 2 + off), y, cz + a, 0, hh, wa, col, fi);
  };
  const box = (s, a, y, c, wa, hh, th, col) => {
    const [, nx, nz] = SIDES[s];
    if (nz) q.box(cx + a, y, cz + nz * (d / 2 + c), wa, hh, th, col);
    else q.box(cx + nx * (w / 2 + c), y, cz + a, th, hh, wa, col);
  };
  // Balkonplatte: nur Oberseite und Vorderkante (statt ganzem Quader)
  const slab = (s, a, y, c, wa, th, dep, col) => {
    const [fi, nx, nz] = SIDES[s];
    if (nz) q.face(cx + a, y, cz + nz * (d / 2 + c), wa, th, dep, col, 2);
    else q.face(cx + nx * (w / 2 + c), y, cz + a, dep, th, wa, col, 2);
    face(s, a, y, wa, th, c + dep / 2, shade(col, 0.85));
  };
  q.box(cx, 0, cz, w, h, d, wall);
  const TAGS = [0xff3d8b, 0x2fd3e0, 0xffd21f, 0x8bff3a, 0xff7a1a, 0xb36bff, 0xf4f4f4];
  let n = 0;
  for (const s of ['s', 'n', 'w', 'e']) {
    if (b.hide?.includes(s)) continue;                                                     // Wand am Nachbarhaus
    const L = len(s), front = s === b.front, axes = Math.max(2, Math.round(L / 2.7)), step = L / axes;
    face(s, 0, 0, L, 0.9, 0.01, shade(wall, 0.62));                                       // dunkler, verschmutzter Sockel
    face(s, 0, h - 0.45, L, 0.45, 0.01, shade(wall, 1.12));                                // helles Gesimsband
    // Putzschäden (hellere/dunklere Flecken)
    for (let k = 0; k < 2; k++) if (rnd(++n) < 0.6) face(s, (rnd(++n) - 0.5) * (L - 2), 2 + rnd(++n) * (h - 4), 1.2 + rnd(++n) * 1.5, 0.8 + rnd(++n), 0.01, shade(wall, rnd(++n) < 0.5 ? 0.86 : 1.08));
    for (let f = 1; f < b.floors; f++) for (let k = 0; k < axes; k++) {
      const a = -L / 2 + step * (k + 0.5), y = f * FLOOR + 0.7;
      face(s, a, y, 1.45, 1.6, 0.02, shutter);                                            // Fensterläden (offen)
      face(s, a, y + 0.05, 0.78, 1.5, 0.04, 0x262a30);                                     // Fenster
      if ((front || s === 's') && rnd(++n) < 0.4) {                                       // Balkon mit Eisengeländer
        slab(s, a, f * FLOOR + 0.25, 0.4, 1.7, 0.16, 0.8, shade(wall, 0.9));
        face(s, a, f * FLOOR + 0.41, 1.7, 0.85, 0.8, 0x2a2b2e);
        if (rnd(++n) < 0.55) for (let m = 0; m < 3; m++)                                   // Wäsche an der Leine
          face(s, a - 0.5 + m * 0.5, f * FLOOR + 1.35, 0.32, 0.5, 0.82, TAGS[Math.floor(rnd(++n) * TAGS.length)]);
      }
    }
    // Erdgeschoss
    if (front && b.shop) {
      face(s, 0, 0.25, L - 0.8, 2.4, 0.03, 0x232830);                                     // Schaufenster
      face(s, 0, 1.55, L - 0.8, 1.1, 0.06, 0x8a8d92);                                      // halb heruntergelassenes Rollgitter
      for (let m = 0; m < 4; m++) face(s, 0, 1.7 + m * 0.25, L - 0.8, 0.04, 0.07, 0x5e6166);
      const aw = [0xb3262a, 0x1f6b3a, 0x2a4a8a, 0xd0802a][Math.floor(rnd(++n) * 4)];
      box(s, 0, 2.75, 0.6, L - 0.6, 0.22, 1.2, aw);                                         // Markise
      for (let m = 0; m < 5; m++) face(s, -L / 2 + 0.6 + m * (L - 1.2) / 4, 2.75, 0.35, 0.22, 1.21, 0xf2f0ea);   // Streifen
      face(s, 0, 3.1, L * 0.5, 0.5, 0.03, 0xf0e6c8);                                       // Ladenschild
      for (let m = 0; m < 4; m++) face(s, -L * 0.18 + m * L * 0.12, 3.22, L * 0.08, 0.26, 0.05, aw);   // Schrift
    } else if (front) {
      face(s, 0, 0.3, 1.3, 2.5, 0.03, 0x4a3324);                                           // alte Holztür
      face(s, 0, 2.85, 1.5, 0.25, 0.03, shade(wall, 1.15));
    } else for (let k = 0; k < axes; k++) face(s, -L / 2 + step * (k + 0.5), 1.2, 0.6, 0.8, 0.02, 0x2f3236);   // vergitterte kleine Fenster
    // Graffiti unten (Schrift-Blöcke mit dunklem Rand)
    if (front || rnd(++n) < 0.5) for (let t = 0; t < 2; t++) if (rnd(++n) < 0.7) {
      const a = (rnd(++n) - 0.5) * (L - 2.5), y = 0.35 + rnd(++n) * 0.5, col = TAGS[Math.floor(rnd(++n) * TAGS.length)];
      face(s, a, y - 0.06, 1.9, 0.82, 0.015, 0x1c1c1e);
      for (let m = 0; m < 3; m++) face(s, a - 0.6 + m * 0.6, y + (m % 2) * 0.12, 0.5, 0.55, 0.025, col);
    }
  }
  // Dach: Wassertank, Satellitenschüssel, Antenne
  q.box(cx - w / 4, h, cz + d / 5, 1.0, 1.1, 1.0, 0xd8d6d0);                              // Wassertank
  if (rnd(++n) < 0.6) q.box(cx + w / 4, h + 0.6, cz - d / 5, 0.9, 0.9, 0.12, 0xe8e8e6);   // Satellitenschüssel
}

// Stadion-Ränge (je Kachel ein Block, nach außen ansteigend): blau/hellblaue Sitzreihen, oben ein Dach,
// außen graue Betonfassade mit weißem Stahlgerüst
function stands(q, b) {
  const H = TILE / 2, SEAT = [0x2a6fc0, 0x8cc6ee];
  for (const p of b.parts) {
    q.box(p.x, 0, p.z, TILE + 0.02, p.h, TILE + 0.02, p.outer ? 0x8d9197 : SEAT[p.row % 2]);
    if (!p.outer) q.face(p.x, p.h - 0.6, p.z, TILE + 0.04, 0.12, TILE + 0.04, 0xe8eef4, 2);   // helle Stufenkante
    if (p.roof) q.box(p.x, 19.4, p.z, TILE + 0.05, 0.45, TILE + 0.05, 0xdfe3e8);           // Dach
    if (p.outer) {
      q.box(p.x, p.h, p.z, TILE, 19.4 - p.h, TILE, 0x9a9ea4);                               // Fassade bis zum Dach
      for (const s of p.out ?? '') {                                                          // Außenseite: Fensterbänder der Umgänge
        const [fi, nx, nz] = { s: [4, 0, -1], n: [3, 0, 1], w: [1, -1, 0], e: [0, 1, 0] }[s];
        for (const y of [4.5, 10.5, 16]) {
          if (nz) q.face(p.x, y, p.z + nz * (H + 0.02), TILE + 0.04, 1.4, 0, 0x2e3a48, fi);
          else q.face(p.x + nx * (H + 0.02), y, p.z, 0, 1.4, TILE + 0.04, 0x2e3a48, fi);
        }
        if (nz) q.face(p.x, 0, p.z + nz * (H + 0.02), TILE + 0.04, 1.2, 0, 0x6e7278, fi); else q.face(p.x + nx * (H + 0.02), 0, p.z, 0, 1.2, TILE + 0.04, 0x6e7278, fi);
      }
      if (p.truss && p.out) {                                                                 // weiße Stahlstütze mit Träger übers Dach
        const ex = p.x - p.dx * (H + 0.6), ez = p.z - p.dz * (H + 0.6);
        q.box(ex, 0, ez, 0.9, 25, 0.9, 0xf2f2f0);
        for (let m = 0; m < 5; m++) q.box(ex + p.dx * m * 2.2, 24.2 - m * 0.5, ez + p.dz * m * 2.2, 2.4, 0.5, 2.4, 0xf2f2f0);
      }
    }
  }
}

// ---------------------------------------------------------------- Skyport (Flughafen)
// Große Gebäude werden je Chunk nur im Ausschnitt b.clip gezeichnet (sonst ploppen sie weg); Fassaden-Details nur an
// den Außenkanten des ganzen Gebäudes, die in diesem Ausschnitt liegen.
function clipBox(q, b, y0, h, col, pad = 0) {
  const c = b.clip, x0 = c.x0 - (c.x0 <= b.x0 ? pad : 0), x1 = c.x1 + (c.x1 >= b.x0 + b.w ? pad : 0);
  const z0 = c.z0 - (c.z0 <= b.z0 ? pad : 0), z1 = c.z1 + (c.z1 >= b.z0 + b.d ? pad : 0);
  if (x1 > x0 && z1 > z0) q.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, h, z1 - z0, col);
}
// Fassadenseiten des Gebäudes, die im Ausschnitt liegen: [Flächen-Index, fester Wert, von, bis, entlang x?]
function sidesIn(b) {
  const c = b.clip, out = [];
  if (c.z0 <= b.z0 + 0.01) out.push([4, b.z0 - 0.03, c.x0, c.x1, true]);
  if (c.z1 >= b.z0 + b.d - 0.01) out.push([3, b.z0 + b.d + 0.03, c.x0, c.x1, true]);
  if (c.x0 <= b.x0 + 0.01) out.push([1, b.x0 - 0.03, c.z0, c.z1, false]);
  if (c.x1 >= b.x0 + b.w - 0.01) out.push([0, b.x0 + b.w + 0.03, c.z0, c.z1, false]);
  return out;
}
const sideFace = (q, s, y, h, col, from = s[2], to = s[3]) => {
  const [fi, v, , , ax] = s, m = (from + to) / 2, len = to - from;
  if (len <= 0) return;
  if (ax) q.face(m, y, v, len, h, 0, col, fi); else q.face(v, y, m, 0, h, len, col, fi);
};
function terminal(q, b) {
  clipBox(q, b, 0, b.h, b.color);
  clipBox(q, b, b.h, 0.6, 0xc8ccd2, 3);                                          // weit auskragendes Dach
  for (const s of sidesIn(b)) {
    sideFace(q, s, 0.6, b.h - 1.6, 0x5f8fb4);                                     // Glasfassade
    for (let y = 4; y < b.h - 1; y += 4) sideFace(q, s, y, 0.25, 0xe8ecf0);       // Geschossbänder
    for (let p = Math.ceil(s[2] / 6) * 6; p < s[3]; p += 6) sideFace(q, s, 0.6, b.h - 1.6, 0xd8dde4, p - 0.15, p + 0.15);   // Pfosten
    if (s[0] === 4) {                                                             // Landseite: Vordach über dem Gehweg, Eingänge
      const c = b.clip; q.box((c.x0 + c.x1) / 2, 7.5, b.z0 - 4, c.x1 - c.x0, 0.4, 8, 0xd8dde4);
      for (let p = Math.ceil(s[2] / 24) * 24 + 8; p < s[3]; p += 24) sideFace(q, s, 0.05, 3, 0x2a3a48, p - 3, p + 3);
    }
  }
  const c = b.clip;                                                                // Schriftzug-Feld oben (nur Mitte)
  if (c.x0 <= b.x0 + b.w / 2 && c.x1 > b.x0 + b.w / 2 && c.z0 <= b.z0 + 0.01) q.face(b.x0 + b.w / 2, b.h - 3.2, b.z0 - 0.06, 40, 2.2, 0, 0x2f7bff, 4);
}
function pier(q, b) {
  clipBox(q, b, 3.5, b.h - 3.5, b.color); clipBox(q, b, 0, 3.5, 0xb8bcc2);
  clipBox(q, b, b.h, 0.4, 0xc8ccd2, 0.6);
  for (const s of sidesIn(b)) { sideFace(q, s, 4.2, 2.2, 0x5f8fb4); sideFace(q, s, 0.2, 2.6, 0x3a4a5a); }
}
function garage(q, b) {
  for (let f = 0; f < 5; f++) {
    clipBox(q, b, f * 3, 0.5, b.color);                                           // Decks
    clipBox(q, b, f * 3 + 0.5, 2.5, 0x3a3d42);                                     // dunkles Inneres
  }
  clipBox(q, b, 15, 0.6, b.color);
  for (const s of sidesIn(b)) {
    for (let f = 0; f < 5; f++) sideFace(q, s, f * 3 + 0.5, 1.0, 0xc8ccd2);        // Brüstungen
    for (let p = Math.ceil(s[2] / 8) * 8; p < s[3]; p += 8) sideFace(q, s, 0, 15, 0xa8acb2, p - 0.4, p + 0.4);   // Stützen
  }
  const c = b.clip;
  for (let k = 0; k < 6; k++) { const x = c.x0 + 3 + ((k * 37) % Math.max(1, c.x1 - c.x0 - 6)), z = c.z0 + 3 + ((k * 53) % Math.max(1, c.z1 - c.z0 - 6)); q.box(x, 15.6, z, 1.8, 1.2, 4, [0xd8d8d2, 0x8a1c1c, 0x2a2f38][k % 3]); }   // Autos oben
}
// Containerstapel (Hafen): 2–3 Lagen bunter Container mit dunklen Fugen, senkrechte Trennfugen auf den Außenseiten
const STACK_PAL = [0xb5442f, 0x2f6a8a, 0xc9a227, 0x3f7a4a, 0x8a4a2a, 0xb0b6bc, 0xcf7a2a, 0x4a7f8f];
function stack(q, b) {
  const layers = b.floors || 2, base = Math.floor(b.seed * 97);
  for (let L = 0; L < layers; L++) {
    clipBox(q, b, L * 2.6, 2.4, STACK_PAL[(base + L * 3) % STACK_PAL.length]);
    if (L < layers - 1) clipBox(q, b, L * 2.6 + 2.4, 0.2, 0x2c2c33);               // Fuge nur zwischen den Lagen
  }
  for (const s of sidesIn(b)) {
    sideFace(q, s, 0, layers * 2.6, 0x1f1f25, s[2], s[2] + 0.12);                   // Container-Trennfugen
    for (let p = Math.ceil(s[2] / 6) * 6; p < s[3]; p += 6) sideFace(q, s, 0, layers * 2.6, 0x1f1f25, p - 0.12, p + 0.12);
  }
}
function warehouse(q, b) {
  clipBox(q, b, 0, b.h, b.color); clipBox(q, b, b.h, 0.5, 0x8a9096, 0.3);
  for (const s of sidesIn(b)) {
    for (let y = 1; y < b.h; y += 1.2) sideFace(q, s, y, 0.12, shade(b.color, 0.9));   // Wellblech
    for (let p = Math.ceil(s[2] / 12) * 12 + 6; p < s[3]; p += 12) sideFace(q, s, 0.05, 5, 0x4a5058, p - 2.5, p + 2.5);   // Rolltore
    sideFace(q, s, b.h - 1.6, 0.9, 0xf2b134);                                       // gelbes Band
  }
}
function firestation(q, b) {
  clipBox(q, b, 0, b.h, b.color); clipBox(q, b, b.h, 0.5, 0xb8322a, 0.3);
  for (const s of sidesIn(b)) { for (let p = Math.ceil(s[2] / 10) * 10 + 5; p < s[3]; p += 10) sideFace(q, s, 0.05, 5.5, 0xc8302a, p - 3.5, p + 3.5); sideFace(q, s, 6.5, 1.2, 0x3a4a5a); }
}
function atctower(q, b) {
  const x = b.x0 + b.w / 2, z = b.z0 + b.d / 2;
  if (!(x >= b.clip.x0 && x < b.clip.x1 && z >= b.clip.z0 && z < b.clip.z1)) return;
  q.box(x, 0, z, 10, 4, 10, 0xc8ccd2);
  q.box(x, 4, z, 5, b.h - 12, 5, b.color);
  for (let y = 8; y < b.h - 10; y += 6) q.box(x, y, z, 5.3, 0.3, 5.3, 0xb8bcc2);
  q.box(x, b.h - 8, z, 9, 1, 9, 0xe8ecf0);                                         // Kanzel
  q.box(x, b.h - 7, z, 10, 4, 10, 0x3f6f8f);                                        // Glas
  q.box(x, b.h - 3, z, 10.6, 0.8, 10.6, 0xe8ecf0);
  q.box(x, b.h - 2.2, z, 0.3, 5, 0.3, 0x8a9096); q.box(x, b.h + 2.5, z, 0.6, 0.6, 0.6, 0xe53935);
}
function hangar(q, b) {
  const c = b.clip, H = b.h;
  // Rück- und Seitenwände, gewölbtes Dach in Stufen, offene Nordseite mit Toröffnung
  if (c.z0 <= b.z0 + 0.01) q.box((c.x0 + c.x1) / 2, 0, b.z0 + 0.6, c.x1 - c.x0, H, 1.2, b.color);
  if (c.x0 <= b.x0 + 0.01) q.box(b.x0 + 0.6, 0, (c.z0 + c.z1) / 2, 1.2, H, c.z1 - c.z0, b.color);
  if (c.x1 >= b.x0 + b.w - 0.01) q.box(b.x0 + b.w - 0.6, 0, (c.z0 + c.z1) / 2, 1.2, H, c.z1 - c.z0, b.color);
  for (let k = 0; k < 4; k++) {
    const inset = [0, 3, 7, 12][k], x0 = Math.max(c.x0, b.x0 + inset), x1 = Math.min(c.x1, b.x0 + b.w - inset);
    if (x1 > x0) q.box((x0 + x1) / 2, H + k * 1.4, (c.z0 + c.z1) / 2, x1 - x0, 1.4, c.z1 - c.z0, k % 2 ? 0xb8bec4 : 0xc8ced4);
  }
  if (c.z1 >= b.z0 + b.d - 0.01) {                                                 // Torrahmen oben über der Öffnung
    q.box((c.x0 + c.x1) / 2, H - 3, b.z0 + b.d - 0.4, c.x1 - c.x0, 3, 0.8, 0x8a9096);
    q.box((c.x0 + c.x1) / 2, H - 2.4, b.z0 + b.d + 0.05, Math.min(30, c.x1 - c.x0), 1.4, 0.1, 0x2f7bff);
  }
}

// ---------------------------------------------------------------- Terra Roxa (Amazonas-Grenzland)
// Fazenda-Haupthaus: Holzwände (Bretterfugen), Sockel, Veranda mit Pfosten und Hängematte, großes Ziegel-Walmdach
function sede(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 3, d = b.d - 4.5, base = 0.7, h = 3.0;
  const post = 0x6b4a2e, tile = [0xb4532f, 0xa84b2b, 0xbe5c36], hz = cz + 0.4;
  q.box(cx, 0, cz - 0.4, w + 2.6, base, d + 3.4, 0x9a8a72);                              // Sockel mit Verandaboden
  q.box(cx, base, hz, w, h, d, b.color);
  for (let y = base + 0.5; y < base + h; y += 0.55) q.box(cx, y, hz, w + 0.04, 0.05, d + 0.04, shade(b.color, 0.88));   // Bretterfugen
  const fz = hz - d / 2 - 0.03, shut = b.seed > 0.5 ? 0x2f7a5a : 0x2f5a8a;
  for (const fx of [-w / 3, w / 3]) {
    q.box(cx + fx, base + 1.0, fz, 1.1, 1.2, 0.06, 0x2a2420);
    for (const o of [-0.78, 0.78]) q.box(cx + fx + o, base + 1.0, fz - 0.02, 0.42, 1.2, 0.06, shut);   // Fensterläden
  }
  q.box(cx, base, fz, 1.0, 2.1, 0.06, 0x6b4a2e);                                          // Tür
  for (const sx of [-1, 1]) for (const oz of [-d / 4, d / 4]) q.box(cx + sx * (w / 2 + 0.03), base + 1.0, hz + oz, 0.06, 1.1, 1.0, 0x2a2420);
  const vz = hz - d / 2 - 1.5;
  for (let k = 0; k <= 4; k++) q.box(cx - (w + 2) / 2 + k * (w + 2) / 4, base, vz, 0.25, h, 0.25, post);   // Verandapfosten
  q.box(cx - (w + 2) / 4 - 0.5, base + 0.75, vz, (w + 2) / 2 - 1.2, 0.1, 0.1, post);       // Geländer (Treppe in der Mitte frei)
  q.box(cx + (w + 2) / 4 + 0.5, base + 0.75, vz, (w + 2) / 2 - 1.2, 0.1, 0.1, post);
  q.box(cx, 0, vz - 0.7, 1.8, 0.35, 0.8, 0x8a7a62);                                       // Stufe
  q.box(cx - w / 4, base + 0.9, vz + 0.7, 2.0, 0.14, 0.55, 0xd9443a);                     // Hängematte
  for (let k = 0; k < 4; k++) q.box(cx, base + h + k * 0.5, cz - 0.3, w + 2.8 - k * (w / 4.5), 0.5, d + 3.6 - k * (d / 4.5), tile[k % 3]);
}
// Offener Schuppen (Galpão): Holzpfosten, Wellblech-Satteldach (Roststellen) – darunter kann man durchfahren
function galpao(q, b) {
  const x0 = b.x0 + 0.6, x1 = b.x0 + b.w - 0.6, z0 = b.z0 + 0.6, z1 = b.z0 + b.d - 0.6, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = 4.6, post = 0x6b4a2e;
  for (const px of [x0, cx, x1]) for (const pz of [z0, z1]) q.box(px, 0, pz, 0.35, H, 0.35, post);
  for (const pz of [z0, z1]) q.box(cx, H - 0.3, pz, x1 - x0, 0.3, 0.3, post);
  const W = x1 - x0 + 1.6, D = z1 - z0 + 1.6;
  for (let k = 0; k < 5; k++) q.box(cx, H + k * 0.35, cz, W, 0.35, D * (1 - k / 5), k % 2 ? 0x9aa0a4 : 0xa8aeb2);
  q.box(cx - W / 4, H + 0.36, cz - D * 0.3, W / 5, 0.36, D * 0.16, 0x9a5a36);              // Rost
  q.box(cx + W / 5, H + 0.71, cz + D * 0.18, W / 6, 0.36, D * 0.12, 0x8a4e30);
  q.box(x0 + 1.4, 0, z1 - 0.8, 2.2, 0.7, 0.7, 0x7a7a72);                                   // Futtertrog
}
// Dorfkirche: weiß, blauer Sockel, Glockenturm an der Front mit Kreuz, Ziegeldach
function igreja(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 6, d = b.d - 6, H = 6.5, blue = 0x2f6fb0, white = b.color;
  q.box(cx, 0, cz + 1, w, H, d, white);
  q.box(cx, 0, cz + 1, w + 0.1, 0.6, d + 0.1, blue);
  for (let k = 0; k < 4; k++) q.box(cx, H + k * 0.6, cz + 1, w + 0.8 - k * (w / 4.2), 0.6, d + 0.6, k % 2 ? 0xa84b2b : 0xb4532f);
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) q.box(cx + sx * (w / 2 + 0.03), 2.2, cz + 1 - d / 2 + 3.5 + k * 4, 0.06, 2.2, 1.0, 0x5a8ac0);
  const fz = cz + 1 - d / 2;
  q.box(cx, 0, fz - 1.0, 3.6, 11, 3.0, white); q.box(cx, 0, fz - 1.0, 3.7, 0.6, 3.1, blue);
  q.box(cx, 11, fz - 1.0, 4.0, 0.5, 3.4, blue);
  q.box(cx, 8.0, fz - 2.53, 1.2, 1.8, 0.06, 0x2a2420); q.box(cx, 8.6, fz - 2.2, 0.6, 0.7, 0.5, 0xc9a227);   // Glocke
  q.box(cx, 11.5, fz - 1.0, 0.25, 2.4, 0.25, 0xf4f4f0); q.box(cx, 12.8, fz - 1.0, 1.3, 0.25, 0.25, 0xf4f4f0);   // Kreuz
  q.box(cx, 0, fz - 2.53, 1.4, 2.6, 0.06, blue);                                         // Tür
  for (const sx of [-1, 1]) q.box(cx + sx * (w / 2 - 1.2), 2.6, fz - 0.03, 0.9, 1.6, 0.06, 0x5a8ac0);
}
// Dorfhaus: bunte Wände, Erdspritzer am Sockel, weiße Kante, Tür und Fenster zur Straße, Ziegel- oder Wellblechdach
function casinha(q, b) {
  const cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 3.2, d = b.d - 3.2, H = 3.0;
  q.box(cx, 0, cz, w, H, d, b.color);
  q.box(cx, 0, cz, w + 0.08, 0.45, d + 0.08, blendHex(b.color, 0xa8603a, 0.55));
  q.box(cx, H - 0.3, cz, w + 0.06, 0.3, d + 0.06, 0xf4f0e6);
  const f = b.front, along = f === 's' || f === 'n', sg = f === 's' || f === 'w' ? -1 : 1;
  const put = (u, y, ww, hh, col, out = 0.04) => along ? q.box(cx + u, y, cz + sg * (d / 2 + out), ww, hh, 0.06, col) : q.box(cx + sg * (w / 2 + out), y, cz + u, 0.06, hh, ww, col);
  put(-1.3, 0, 1.0, 2.1, b.seed > 0.5 ? 0x6b4a2e : 0x2f6fb0);
  put(1.3, 0.9, 1.5, 1.3, 0xf4f0e6); put(1.3, 1.0, 1.2, 1.1, 0x2a2a2e, 0.07);
  if (b.roof < 0.55) for (let k = 0; k < 3; k++) q.box(cx, H + k * 0.45, cz, w + 0.8 - k * (w / 3.2), 0.45, d + 0.8 - k * (d / 3.2), k % 2 ? 0xa84b2b : 0xb4532f);
  else for (let k = 0; k < 3; k++) q.box(cx, H + k * 0.3, cz, along ? w + 0.9 : w + 0.9 - k * (w / 3), 0.3, along ? d + 0.9 - k * (d / 3) : d + 0.9, k % 2 ? 0x9aa0a4 : 0xa9afb3);
  if (b.seed > 0.65) {                                                                   // Vordach über der Tür
    if (along) q.box(cx - 1.3, 2.3, cz + sg * (d / 2 + 0.6), 1.8, 0.12, 1.2, 0x9aa0a4); else q.box(cx + sg * (w / 2 + 0.6), 2.3, cz - 1.3, 1.2, 0.12, 1.8, 0x9aa0a4);
  }
}
// Verlassene Fabrikhalle: rostiges Wellblech, fehlende Platten, Dach mit Löchern; side 1 = halb eingestürzt
function rusthall(q, b) {
  const H = b.h, rust = b.color, c = b.clip, mid = b.x0 + b.w * 0.55;
  const part = (x0, x1, y0, h, col) => { const a = Math.max(x0, c.x0), e = Math.min(x1, c.x1); if (e > a && c.z1 > c.z0) q.box((a + e) / 2, y0, (c.z0 + c.z1) / 2, e - a, h, c.z1 - c.z0, col); };
  if (b.side) { part(b.x0, mid, 0, H, rust); part(mid, b.x0 + b.w, 0, H * 0.45, shade(rust, 0.85)); part(mid, b.x0 + b.w, H * 0.45, 0.4, 0x5a4a3a); }
  else part(b.x0, b.x0 + b.w, 0, H, rust);
  part(b.x0, b.side ? mid : b.x0 + b.w, H, 0.4, 0x7a6a5a);                              // Dach
  for (const s of sidesIn(b)) {
    const top = (p) => b.side && p > mid ? H * 0.45 : H;
    for (let y = 0.8; y < H - 0.4; y += 1.0) sideFace(q, s, y, 0.14, shade(rust, 0.78), s[2], s[4] ? Math.min(s[3], b.side ? mid : s[3]) : s[3]);   // Wellen
    for (let p = Math.ceil(s[2] / 9) * 9 + 3; p < s[3]; p += 9) {
      const hh = top(p);
      if (((p * 7 + b.seed * 100) | 0) % 3 === 0) sideFace(q, s, hh * 0.35, hh * 0.4, 0x2a2420, p - 1.6, p + 1.6);   // fehlende Platten
      else sideFace(q, s, 0.05, Math.min(4.5, hh - 0.5), 0x5a4a3e, p - 2, p + 2);       // altes Tor
    }
  }
  for (let k = 0; k < 4; k++) {                                                          // Löcher im Dach
    const hx = b.x0 + b.w * (0.15 + 0.2 * k), hz = b.z0 + b.d * (0.3 + 0.35 * (k % 2));
    if (hx >= c.x0 && hx < c.x1 && hz >= c.z0 && hz < c.z1 && (!b.side || hx < mid)) q.box(hx, H + 0.41, hz, 3.2, 0.02, 2.4, 0x2a2420);
  }
}
// Kleiner Flugzeughangar an der Buschpiste: Wellblech, offen nach Süden zur Piste, Bogendach in Stufen
function bushhangar(q, b) {
  const c = b.clip, H = b.h, col = b.color, z1 = b.z0 + b.d;
  if (c.z1 >= z1 - 0.01) q.box((c.x0 + c.x1) / 2, 0, z1 - 0.6, c.x1 - c.x0, H, 1.2, col);
  if (c.x0 <= b.x0 + 0.01) q.box(b.x0 + 0.6, 0, (c.z0 + c.z1) / 2 + 1, 1.2, H, c.z1 - c.z0 - 2, col);
  if (c.x1 >= b.x0 + b.w - 0.01) q.box(b.x0 + b.w - 0.6, 0, (c.z0 + c.z1) / 2 + 1, 1.2, H, c.z1 - c.z0 - 2, col);
  for (let k = 0; k < 3; k++) {
    const inset = [0, 2.5, 6][k], x0 = Math.max(c.x0, b.x0 + inset), x1 = Math.min(c.x1, b.x0 + b.w - inset);
    if (x1 > x0) q.box((x0 + x1) / 2, H + k * 1.0, (c.z0 + c.z1) / 2, x1 - x0, 1.0, c.z1 - c.z0, k % 2 ? shade(col, 0.9) : col);
  }
  if (c.z0 <= b.z0 + 0.01) q.box((c.x0 + c.x1) / 2, H - 1.2, b.z0 + 0.3, c.x1 - c.x0, 1.2, 0.6, shade(col, 0.8));   // Torbalken
}

// ---------------------------------------------------------------- Neon-Nacht (Großstadt bei Nacht)
// Nur die dunkle Struktur wird hier gezeichnet (beleuchtetes Material). Leuchtende Fenster, Schilder und
// Laternen kommen aus der Leuchtebene (c.glow), die der Generator befüllt.
function hochhaus(q, b) {
  const FLOOR = 3.0, cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 0.4, d = b.d - 0.4, h = b.floors * FLOOR;
  const dark = b.color, base = shade(dark, 0.7);
  q.box(cx, 0, cz, w, h, d, dark);
  q.box(cx, 0, cz, w + 0.3, 2.2, d + 0.3, base);                                   // Sockel/Erdgeschoss
  for (let y = FLOOR; y < h - 0.5; y += FLOOR) q.box(cx, y, cz, w + 0.06, 0.25, d + 0.06, shade(dark, 0.78));   // Geschossbänder
  // senkrechte Mullions (dünne dunkle Stege) an den vier Seiten
  for (const [nx, nz, L] of [[0, 1, w], [0, -1, w], [1, 0, d], [-1, 0, d]]) {
    const n = Math.max(2, Math.round(L / 2.2));
    for (let k = 1; k < n; k++) { const a = -L / 2 + k * L / n; if (nz) q.box(cx + a, 2.2, cz + nz * (d / 2 + 0.03), 0.18, h - 2.6, 0.08, base); else q.box(cx + nx * (w / 2 + 0.03), 2.2, cz + a, 0.08, h - 2.6, 0.18, base); }
  }
  q.box(cx, h, cz, w + 0.2, 0.6, d + 0.2, shade(dark, 0.85));                        // Dachkante
  q.box(cx, h + 0.6, cz, w * 0.5, 1.6, d * 0.5, base);                               // Technikaufbau
  if (b.seed > 0.5) { q.box(cx + w * 0.2, h + 2.2, cz, 0.2, 4 + b.seed * 4, 0.2, base); q.box(cx + w * 0.2, h + 6 + b.seed * 4, cz, 0.18, 0.18, 0.18, 0xff3b3b); }   // Antenne mit rotem Licht
}
function block(q, b) {
  const FLOOR = 3.0, cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 0.3, d = b.d - 0.3, h = b.floors * FLOOR;
  const dark = b.color;
  q.box(cx, 0, cz, w, h, d, dark);
  q.box(cx, 0, cz, w + 0.25, 2.4, d + 0.25, shade(dark, 0.72));                      // Ladenfront (Erdgeschoss)
  for (let y = FLOOR; y < h; y += FLOOR) q.box(cx, y, cz, w + 0.05, 0.2, d + 0.05, shade(dark, 0.8));
  q.box(cx, h, cz, w + 0.3, 0.5, d + 0.3, shade(dark, 0.86));
  if (b.seed > 0.6) q.box(cx, h + 0.5, cz + d * 0.2, 0.2, 2.6, 0.2, shade(dark, 0.7));
}
function shophouse(q, b) {
  const FLOOR = 2.8, cx = b.x0 + b.w / 2, cz = b.z0 + b.d / 2, w = b.w - 0.25, d = b.d - 0.25, h = b.floors * FLOOR;
  q.box(cx, 0, cz, w, h, d, b.color);
  q.box(cx, 0, cz, w + 0.2, 2.2, d + 0.2, shade(b.color, 0.68));                     // Erdgeschoss-Laden
  for (let y = FLOOR; y < h; y += FLOOR) q.box(cx, y, cz, w + 0.04, 0.18, d + 0.04, shade(b.color, 0.8));
  q.box(cx, h, cz, w + 0.2, 0.35, d + 0.2, shade(b.color, 0.84));
}

const BUILD = { hochhaus, block, shophouse, sede, galpao, igreja, casinha, rusthall, bushhangar, terminal, pier, garage, warehouse, firestation, atctower, hangar, stands, palazzo, casa, hotel, medvilla, modvilla, sierra, butte, rockarch, cabin, gasstation, altbau, villa, modern, factory, tower, station, gardenhut, farmhouse, windmill, temple: templeBuilding, stilt: stiltHut, mesa, adobe, igloo, hut, rondavel, lodge, lebkuchen, stack };

// ---------------------------------------------------------------- Einzel-Hindernisse
function obstacle(q, t) {
  const s = t.size, x = t.x, z = t.z;
  switch (t.kind) {
    case 'jungletree': {
      // hoher Urwaldriese mit breiter, gestufter Krone und Lianen
      q.box(x, 0, z, 0.9 * s, 6.5 * s, 0.9 * s, 0x6b4a2e);
      q.box(x, 0, z, 1.6 * s, 0.8 * s, 1.6 * s, 0x5a3e26);                       // Brettwurzeln
      q.box(x, 5.0 * s, z, 5.2 * s, 1.4 * s, 5.2 * s, 0x2f7a2c);
      q.box(x + 0.6 * s, 6.3 * s, z - 0.4 * s, 3.8 * s, 1.2 * s, 3.8 * s, 0x3d9a36);
      q.box(x - 0.4 * s, 7.4 * s, z + 0.3 * s, 2.2 * s, 0.9 * s, 2.2 * s, 0x4fb244);
      q.box(x + 2.2 * s, 2.6 * s, z + 0.8 * s, 0.18, 2.6 * s, 0.18, 0x3f7a2a);    // Lianen
      q.box(x - 1.9 * s, 3.2 * s, z - 1.6 * s, 0.18, 2.0 * s, 0.18, 0x3f7a2a);
      break;
    }
    case 'palm': {
      // gebogener Stamm aus versetzten Stücken + Wedel
      const lean = (t.rot - 0.5) * 0.6;
      for (let k = 0; k < 6; k++) q.box(x + lean * k * k * 0.12, k * 0.9 * s, z, 0.55 * s, 0.95 * s, 0.55 * s, k % 2 ? 0x9a7a4a : 0x8a6a3e);
      const tx = x + lean * 25 * 0.12, ty = 5.4 * s;
      q.box(tx, ty, z, 1.2 * s, 0.6 * s, 1.2 * s, 0x3d8a2c);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        q.box(tx + dx * 1.5 * s, ty + 0.1, z + dz * 1.5 * s, dx ? 2.4 * s : 0.7 * s, 0.25, dz ? 2.4 * s : 0.7 * s, 0x4fa83c);
        q.box(tx + dx * 2.7 * s, ty - 0.35, z + dz * 2.7 * s, dx ? 1.0 * s : 0.6 * s, 0.25, dz ? 1.0 * s : 0.6 * s, 0x5fb848);
      }
      q.box(tx + 0.4, ty - 0.4, z + 0.3, 0.4, 0.4, 0.4, 0x6b4a2a);              // Kokosnüsse
      break;
    }
    case 'bush':
      q.box(x, 0, z, 2.2 * s, 1.2 * s, 2.0 * s, 0x2f7a2c);
      q.box(x + 0.3, 1.0 * s, z - 0.2, 1.4 * s, 0.8 * s, 1.4 * s, 0x3d9a36);
      q.box(x - 0.6, 0.9 * s, z + 0.5, 0.35, 0.35, 0.35, 0xff5a6a);              // Blüte
      break;
    case 'pine': {
      q.box(x, 0, z, 0.6 * s, 1.2 * s, 0.6 * s, 0x6b4a2a);
      const layers = [[2.8, 0.9], [2.1, 2.1], [1.3, 3.2]];
      for (const [w, y] of layers) {
        q.box(x, y * s, z, w * s, 1.1 * s, w * s, 0x2f6b3a);
        q.box(x, (y + 1.1) * s, z, (w - 0.5) * s, 0.25 * s, (w - 0.5) * s, 0xffffff);
      }
      break;
    }
    case 'crystal':
      q.box(x, 0, z, 0.9 * s, 3.2 * s, 0.9 * s, 0x9fe3ff);
      q.box(x + 0.6 * s, 0, z + 0.3 * s, 0.6 * s, 2.0 * s, 0.6 * s, 0xc8f2ff);
      q.box(x - 0.5 * s, 0, z - 0.4 * s, 0.7 * s, 1.5 * s, 0.7 * s, 0x7fd0f5);
      q.box(x, 3.2 * s, z, 0.5 * s, 0.6 * s, 0.5 * s, 0xe8fbff);
      break;
    case 'cactus':
      q.box(x, 0, z, 0.8 * s, 3.2 * s, 0.8 * s, 0x4f9d4a);
      q.box(x + 0.8 * s, 1.2 * s, z, 0.9 * s, 0.5 * s, 0.5 * s, 0x4f9d4a);
      q.box(x + 1.05 * s, 1.2 * s, z, 0.45 * s, 1.5 * s, 0.45 * s, 0x5aad54);
      q.box(x - 0.7 * s, 1.8 * s, z, 0.7 * s, 0.45 * s, 0.45 * s, 0x4f9d4a);
      q.box(x - 0.9 * s, 1.8 * s, z, 0.45 * s, 1.1 * s, 0.45 * s, 0x5aad54);
      if (t.rot > 0.6) q.box(x, 3.2 * s, z, 0.4, 0.3, 0.4, 0xff6fa0);           // Blüte
      break;
    case 'gantry': {
      // grüne Schilderbrücke quer über die Interstate (Fachwerk-Träger, zwei Schilder mit Schrift und Pfeil)
      const hz = t.span, post = 0x8a9096, sign = 0x1f6b3a;
      for (const sz of [-1, 1]) { q.box(x, 0, z + sz * hz, 0.5, 7.6, 0.5, post); q.box(x, 0, z + sz * hz, 1.0, 0.4, 1.0, 0x6b717c); }
      q.box(x, 7.0, z, 0.35, 0.35, hz * 2 + 0.6, post); q.box(x, 7.9, z, 0.35, 0.35, hz * 2 + 0.6, post);
      for (let k = -5; k <= 5; k++) q.box(x, 7.0, z + k * hz / 5.5, 0.2, 1.2, 0.2, post);
      for (const sz of [-1, 1]) {
        const c = z + sz * hz * 0.5, face = t.rot ? 0.32 : -0.32;
        q.box(x + face, 5.9, c, 0.12, 2.0, hz * 0.8, sign);
        q.box(x + face * 1.25, 6.05, c, 0.04, 1.72, hz * 0.76, 0xf4f4ee);                        // weißer Rand
        q.box(x + face * 1.3, 6.1, c, 0.04, 1.62, hz * 0.72, sign);
        for (let n = 0; n < 4; n++) q.box(x + face * 1.4, 7.05, c - hz * 0.25 + n * 0.75, 0.04, 0.28, 0.5, 0xf4f4ee);   // Schrift
        for (let n = 0; n < 3; n++) q.box(x + face * 1.4, 6.55, c - hz * 0.25 + n * 0.75, 0.04, 0.22, 0.42, 0xf4f4ee);
        q.box(x + face * 1.4, 6.25, c + hz * 0.22, 0.04, 0.6, 0.14, 0xf4f4ee); q.box(x + face * 1.4, 6.7, c + hz * 0.22, 0.04, 0.16, 0.42, 0xf4f4ee);   // Pfeil
      }
      break;
    }
    case 'juniper': {
      // Wacholder: knorriger, schiefer Stamm, flache, unregelmäßige Nadelpolster
      q.box(x, 0, z, 0.4 * s, 1.4 * s, 0.4 * s, 0x6b4a32);
      q.box(x + 0.35 * s, 1.1 * s, z, 0.9 * s, 0.25 * s, 0.25 * s, 0x6b4a32);
      q.box(x - 0.1 * s, 1.3 * s, z, 2.0 * s, 0.8 * s, 1.6 * s, 0x4f6a3a);
      q.box(x + 0.6 * s, 1.9 * s, z + 0.2 * s, 1.2 * s, 0.6 * s, 1.1 * s, 0x5f7a44);
      break;
    }
    case 'redrock':
      q.box(x, 0, z, 2.2 * s, 1.0 * s, 1.9 * s, 0xb5552e);
      q.box(x + 0.2 * s, 1.0 * s, z - 0.1 * s, 1.7 * s, 0.6 * s, 1.5 * s, 0xcf7444);
      q.box(x - 0.2 * s, 1.6 * s, z + 0.1 * s, 1.0 * s, 0.5 * s, 0.9 * s, 0xa84a28);
      break;
    case 'hoodoo': {
      // Felsnadel: schmale Säule in Schichten mit breiterem, hellem Deckstein
      for (let k = 0; k < 5; k++) q.box(x, k * 0.9 * s, z, (1.1 - k * 0.08) * s, 0.9 * s, (1.1 - k * 0.08) * s, STRATA_C[k % STRATA_C.length]);
      q.box(x, 4.5 * s, z, 1.5 * s, 0.6 * s, 1.4 * s, 0xd8b08a);
      break;
    }
    case 'rock':
      q.box(x, 0, z, 2.0 * s, 1.3 * s, 1.7 * s, 0xb07a52);
      q.box(x + 0.4 * s, 1.1 * s, z - 0.2 * s, 1.2 * s, 0.7 * s, 1.0 * s, 0xc48a5e);
      break;
    case 'acacia': {
      // Schirmakazie: schlanker, gegabelter Stamm, flache breite Krone
      q.box(x, 0, z, 0.45 * s, 2.6 * s, 0.45 * s, 0x6b5340);
      q.box(x + 0.5 * s, 2.3 * s, z, 1.1 * s, 0.35 * s, 0.35 * s, 0x6b5340);
      q.box(x - 0.4 * s, 2.6 * s, z + 0.3 * s, 0.9 * s, 0.35 * s, 0.35 * s, 0x6b5340);
      q.box(x, 3.0 * s, z, 0.35 * s, 0.9 * s, 0.35 * s, 0x6b5340);
      // Krone aus versetzten, flachen Lagen → wirkt ausgefranst statt eckig
      q.box(x + 0.3 * s, 3.7 * s, z + 0.2 * s, 4.6 * s, 0.45 * s, 3.0 * s, 0x5f7f34);
      q.box(x - 0.2 * s, 3.8 * s, z - 0.3 * s, 3.0 * s, 0.45 * s, 4.2 * s, 0x6a8a3a);
      q.box(x + 1.2 * s, 3.95 * s, z - 0.6 * s, 2.2 * s, 0.4 * s, 1.8 * s, 0x7a9a44);
      q.box(x - 1.0 * s, 4.0 * s, z + 0.9 * s, 2.0 * s, 0.4 * s, 1.6 * s, 0x7a9a44);
      q.box(x + 0.1 * s, 4.15 * s, z, 2.2 * s, 0.35 * s, 2.0 * s, 0x86a64c);
      break;
    }
    case 'baobab':
      // Affenbrotbaum: dicker Stamm, kurze Äste mit kleinen Blattbüscheln
      q.box(x, 0, z, 2.2 * s, 4.2 * s, 2.0 * s, 0x9a8070);
      q.box(x, 0, z, 2.6 * s, 1.2 * s, 2.4 * s, 0x8a7060);
      for (const [dx, dz, h] of [[0.9, 0, 1.3], [-0.9, 0.4, 1.0], [0.1, -0.9, 1.4], [-0.3, 0.9, 0.9]]) {
        q.box(x + dx * s, 4.2 * s, z + dz * s, 0.4 * s, h * s, 0.4 * s, 0x8a7060);
        q.box(x + dx * s, (4.2 + h) * s, z + dz * s, 1.3 * s, 0.6 * s, 1.3 * s, 0x6f8a3a);
      }
      break;
    case 'termite':
      // Termitenhügel aus roter Erde
      q.box(x, 0, z, 1.8 * s, 1.2 * s, 1.6 * s, 0xb5653a);
      q.box(x + 0.15 * s, 1.2 * s, z, 1.2 * s, 1.2 * s, 1.1 * s, 0xc0703f);
      q.box(x - 0.1 * s, 2.4 * s, z + 0.1 * s, 0.7 * s, 1.1 * s, 0.7 * s, 0xb5653a);
      q.box(x + 0.5 * s, 0.8 * s, z - 0.6 * s, 0.6 * s, 1.4 * s, 0.6 * s, 0xa95a32);
      break;
    case 'kopje':
      // Felsgruppe aus runden Granitblöcken
      q.box(x, 0, z, 2.6 * s, 1.4 * s, 2.2 * s, 0x9b9184);
      q.box(x + 0.5 * s, 1.4 * s, z - 0.2 * s, 1.6 * s, 1.1 * s, 1.5 * s, 0xaaa092);
      q.box(x - 0.8 * s, 0, z + 0.9 * s, 1.3 * s, 0.9 * s, 1.2 * s, 0x8c8275);
      q.box(x + 0.3 * s, 2.5 * s, z - 0.1 * s, 0.9 * s, 0.6 * s, 0.8 * s, 0xb5ab9c);
      break;
    case 'reiter': {
      // Ernst-August-Denkmal: Granitsockel, Bronzepferd (Patina), König in Husarenuniform mit Pelzmütze;
      // das Pferd blickt vom Bahnhof weg zur Stadt (−z), der Schweif hängt zum Bahnhof hin
      const g = 0x9a8f88, gl = 0xb0a69e, br = 0x4f6a5c, bd = 0x3d5349;
      q.box(x, 0, z, 3.8, 0.6, 5.0, gl);
      q.box(x, 0.6, z, 2.9, 3.4, 4.0, g);
      q.box(x, 4.0, z, 3.3, 0.4, 4.4, gl);
      q.box(x, 1.6, z - 2.03, 1.8, 0.9, 0.06, 0xb08a4a);                                    // Inschrifttafel
      const y0 = 4.4;
      for (const [dx, dz] of [[-0.42, -1.05], [0.42, -0.85], [-0.42, 0.95], [0.42, 1.1]]) q.box(x + dx, y0, z + dz, 0.3, 1.55, 0.32, bd);   // Beine
      q.box(x, y0 + 1.45, z, 1.2, 1.25, 2.9, br);                                           // Rumpf
      q.box(x, y0 + 2.2, z - 1.45, 0.62, 1.25, 0.8, br);                                    // Hals
      q.box(x, y0 + 2.95, z - 1.95, 0.52, 0.55, 0.95, br);                                  // Kopf
      q.box(x, y0 + 3.45, z - 1.7, 0.4, 0.25, 0.25, bd);                                    // Ohren/Mähne
      q.box(x, y0 + 1.1, z + 1.55, 0.3, 1.6, 0.35, bd);                                     // Schweif ("unterm Schwanz")
      q.box(x, y0 + 2.7, z + 0.05, 0.72, 1.25, 0.62, br);                                   // Reiter: Oberkörper
      for (const sx of [-1, 1]) q.box(x + sx * 0.66, y0 + 1.6, z - 0.05, 0.22, 1.2, 0.45, bd);   // Beine des Reiters
      q.box(x, y0 + 3.95, z + 0.05, 0.42, 0.42, 0.42, br);                                  // Kopf
      q.box(x, y0 + 4.35, z + 0.05, 0.5, 0.6, 0.5, bd);                                     // Pelzmütze (Kalpak)
      q.box(x + 0.5, y0 + 3.0, z - 0.25, 0.18, 0.8, 0.18, br);                              // Arm
      break;
    }
    case 'falkeuhr': {
      // Falke-Standuhr (denkmalgeschützt): schlanke Säule, Uhrenkopf mit vier Zifferblättern
      q.box(x, 0, z, 0.7, 0.4, 0.7, 0x3a4048);
      q.box(x, 0.4, z, 0.26, 3.4, 0.26, 0x2f3a44);
      q.box(x, 3.8, z, 1.1, 1.1, 1.1, 0x2f3a44);
      for (const [fx, fz, w, d] of [[0, 0.56, 0.86, 0.04], [0, -0.56, 0.86, 0.04], [0.56, 0, 0.04, 0.86], [-0.56, 0, 0.04, 0.86]]) {
        q.box(x + fx, 3.92, z + fz, w, 0.86, d, 0xf4f1e6);
        q.box(x + fx * 1.04, 4.32, z + fz * 1.04, fx ? 0.03 : 0.08, 0.34, fx ? 0.08 : 0.03, 0x1d2433);   // Zeiger
      }
      q.box(x, 4.9, z, 0.5, 0.25, 0.5, 0x2f3a44);
      break;
    }
    case 'linden':
      // Straßen- und Hofbaum: runde Krone
      q.box(x, 0, z, 0.5 * s, 2.4 * s, 0.5 * s, 0x6b4a2e);
      q.box(x, 2.2 * s, z, 3.0 * s, 2.0 * s, 3.0 * s, 0x5f9a3e);
      q.box(x, 3.7 * s, z, 2.0 * s, 1.0 * s, 2.0 * s, 0x6fae4a);
      q.box(x + 0.6 * s, 2.6 * s, z - 0.5 * s, 1.2, 1.0, 1.2, 0x6fae4a);
      break;
    case 'beech':
      // hohe Buche im Stadtwald
      q.box(x, 0, z, 0.7 * s, 5.0 * s, 0.7 * s, 0x8a8478);
      q.box(x, 3.8 * s, z, 4.2 * s, 2.2 * s, 4.0 * s, 0x3f7a34);
      q.box(x + 0.4 * s, 5.6 * s, z - 0.3 * s, 3.0 * s, 1.4 * s, 2.8 * s, 0x4c8c3c);
      q.box(x - 0.6 * s, 6.6 * s, z + 0.3 * s, 1.6 * s, 0.9 * s, 1.6 * s, 0x5a9a44);
      break;
    case 'fountain':
      // Brunnen in der Platzmitte: achteckig angedeutetes Becken, Säule, Schale, Wasserstrahl
      q.box(x, 0, z, 6.4, 0.8, 4.6, 0x9e968a); q.box(x, 0, z, 4.6, 0.8, 6.4, 0x9e968a);
      q.box(x, 0.8, z, 5.8, 0.06, 4.0, 0x5fb0de); q.box(x, 0.8, z, 4.0, 0.06, 5.8, 0x5fb0de);
      q.box(x, 0.8, z, 1.0, 2.2, 1.0, 0xb8b0a0);
      q.box(x, 3.0, z, 2.4, 0.4, 2.4, 0x9e968a);
      q.box(x, 3.4, z, 0.4, 1.4, 0.4, 0xd8f0ff);
      q.box(x, 0.86, z, 3.0, 0.05, 3.0, 0xa8dcf5);
      break;
    case 'goal': {
      // Fußballtor (ohne Kollision): weiße Pfosten, Latte, Netzrahmen nach hinten
      const dx = t.rot ? 1 : -1, gw = 3.7;
      for (const sz of [-1, 1]) { q.box(x, 0, z + sz * gw, 0.18, 2.44, 0.18, 0xf6f6f4); q.box(x + dx * 1.0, 0, z + sz * gw, 0.12, 1.6, 0.12, 0xd8d8d6); }
      q.box(x, 2.3, z, 0.18, 0.16, gw * 2 + 0.18, 0xf6f6f4);
      q.box(x + dx * 0.5, 1.6, z, 1.0, 0.08, gw * 2, 0xd8d8d6);
      q.face(x + dx * 1.0, 0, z, 0, 1.6, gw * 2, 0xc9cdd2, dx > 0 ? 0 : 1);                      // Netz hinten
      break;
    }
    case 'floodlight': {
      // Flutlichtmast: hoher Gittermast, oben ein Lampenfeld zum Spielfeld hin
      q.box(x, 0, z, 1.2, 1.0, 1.2, 0x8a8e94);
      q.box(x, 1.0, z, 0.6, 27, 0.6, 0xb8bcc2);
      q.box(x + Math.cos(t.rot) * 0.6, 26, z + Math.sin(t.rot) * 0.6, 4.2, 3.0, 4.2, 0x5a5e64);
      q.box(x + Math.cos(t.rot) * 1.2, 26.3, z + Math.sin(t.rot) * 1.2, 3.8, 2.4, 3.8, 0xfffbe6);
      break;
    }
    case 'airliner': {
      // Verkehrsflugzeug (nur Fahrwerk und Triebwerke sind fest): Rumpf hoch genug zum Drunterdurchfahren
      const k = s, fx = Math.sin(t.rot), fz = Math.cos(t.rot), sx = fz, sz = -fx;
      const B = (a, b, y, len, wid, h, col) => {                    // a entlang Rumpf, b quer
        const px = x + fx * a + sx * b, pz = z + fz * a + sz * b, alongX = Math.abs(fx) > 0.5;
        q.box(px, y, pz, alongX ? len : wid, h, alongX ? wid : len, col);
      };
      const L = 38 * k;
      for (let n = 0; n < 9; n++) { const a = -L / 2 + 2 + n * (L - 4) / 9; B(a + (L - 4) / 18, 0, 3.4 * k, (L - 4) / 9 + 0.1, 4.0 * k, 4.0 * k, 0xf4f6f8); }   // Rumpf
      B(L / 2 - 1.6, 0, 3.9 * k, 3.2, 3.0 * k, 3.0 * k, 0xf4f6f8); B(L / 2 - 0.3, 0, 4.3 * k, 1.2, 2.0 * k, 2.0 * k, 0xf4f6f8);       // Nase
      B(L / 2 - 1.2, 0, 6.0 * k, 0.6, 2.4 * k, 0.6 * k, 0x1d2a3a);                                                                   // Cockpitfenster
      B(0, 0, 5.2 * k, L - 8, 4.05 * k, 0.5 * k, 0x2f5fa8);                                                                         // Fensterband/Streifen
      B(-L / 2 + 2, 0, 3.8 * k, 4, 2.6 * k, 2.6 * k, 0xf4f6f8);                                                                     // Heckkonus
      B(-L / 2 + 3, 0, 7.4 * k, 5, 0.6 * k, 7 * k, 0x2f5fa8);                                                                       // Seitenleitwerk
      B(-L / 2 + 3, 0, 7.6 * k, 3.5, 12 * k, 0.4 * k, 0xe8ecf0);                                                                    // Höhenleitwerk
      for (const sd of [-1, 1]) {
        for (let n = 0; n < 9; n++) B(-n * 1.0, sd * (3.2 + n * 1.75) * k, 3.6 * k + n * 0.1, 7.2 - n * 0.55, 1.9 * k, 0.45 * k, 0xe8ecf0);   // Flügel (gepfeilt, fein gestuft)
        B(-9.2, sd * 18.6 * k, 4.4 * k, 1.6, 0.4 * k, 1.6 * k, 0x2f5fa8);                                                          // Winglet
        B(1.5, sd * 7.5 * k, 1.4 * k, 5 * k, 2.6 * k, 2.6 * k, 0xc8ccd2); B(4.1 * k, sd * 7.5 * k, 1.7 * k, 0.2, 2.0 * k, 2.0 * k, 0x2a2d31);   // Triebwerk
        B(-L * 0.05, sd * 3 * k, 0, 1.4, 1.2, 1.6 * k, 0x2a2d31);                                                                   // Hauptfahrwerk
      }
      B(L * 0.38, 0, 0, 0.8, 0.8, 1.6 * k, 0x2a2d31);                                                                               // Bugfahrwerk
      break;
    }
    case 'fueltank': {
      // runder Tank (Achteck aus zwei Quadern), Dach, Treppe
      const r = s;
      q.box(x, 0, z, r * 2 * 0.92, 9, r * 2 * 0.38 * 2, 0xe8ecee); q.box(x, 0, z, r * 2 * 0.38 * 2, 9, r * 2 * 0.92, 0xe8ecee);
      q.box(x, 9, z, r * 1.5, 0.6, r * 1.5, 0xd0d4d6); q.box(x, 3, z, r * 1.86, 0.5, r * 1.86, 0x2f7bff);
      q.box(x + r * 0.9, 0, z, 0.3, 9.5, 1.2, 0x8a9096);
      break;
    }
    case 'pillar': q.box(x, 0, z, 1.0 * s, 7.2, 1.0 * s, 0xb8bcc2); break;
    case 'edgelight': q.box(x, 0, z, 0.3, 0.5, 0.3, 0x5a5e64); q.box(x, 0.5, z, 0.35, 0.25, 0.35, 0xfff3c8); break;
    case 'fence':
      if (t.rot) { q.box(x, 0, z, 0.1, 2.4, 4, 0x9aa0a6); for (const o of [-2, 0]) q.box(x, 0, z + o, 0.2, 2.6, 0.2, 0x6a7078); q.box(x, 2.4, z, 0.25, 0.25, 4, 0x6a7078); }
      else { q.box(x, 0, z, 4, 2.4, 0.1, 0x9aa0a6); for (const o of [-2, 0]) q.box(x + o, 0, z, 0.2, 2.6, 0.2, 0x6a7078); q.box(x, 2.4, z, 4, 0.25, 0.25, 0x6a7078); }
      break;
    case 'baldcypress': {
      // Sumpfzypresse: verbreiterter Stammfuß, hoher Stamm, flache Kronen-Etagen, Spanisches Moos hängt herab
      q.box(x, 0, z, 1.6 * s, 1.0 * s, 1.6 * s, 0x6a5240);
      q.box(x, 0, z, 0.7 * s, 8.5 * s, 0.7 * s, 0x7a6048);
      for (const [y, w] of [[5.5, 4.2], [7.0, 3.4], [8.4, 2.4]]) q.box(x + (t.rot - 0.5), y * s, z, w * s, 0.7 * s, w * s, 0x55703a);
      for (const [dx, dz, h] of [[1.6, 0.4, 1.8], [-1.4, -0.6, 2.2], [0.3, 1.5, 1.6], [-0.5, -1.6, 2.0]]) q.box(x + dx * s, (5.5 - h) * s, z + dz * s, 0.25, h * s, 0.25, 0x9aa88a);
      break;
    }
    case 'slashpine': {
      // Kiefer: langer, kahler Stamm, kleine Krone oben
      q.box(x, 0, z, 0.55 * s, 8 * s, 0.55 * s, 0x8a5a3a);
      q.box(x, 7.2 * s, z, 2.8 * s, 1.0 * s, 2.8 * s, 0x3f6a34); q.box(x + 0.3, 8.0 * s, z - 0.2, 1.8 * s, 0.8 * s, 1.8 * s, 0x4a7a3c);
      break;
    }
    case 'gatepost': {
      // Torpfeiler an der Einfahrt: heller Stein, Deckplatte, Lampe
      q.box(x, 0, z, 0.8, 2.2, 0.8, 0xe6dcc6); q.box(x, 2.2, z, 1.0, 0.2, 1.0, 0xcbb894); q.box(x, 2.4, z, 0.35, 0.4, 0.35, 0xfff2c0);
      break;
    }
    case 'cypress': {
      // schlanke, dunkle Zypresse (Säule aus nach oben schmaler werdenden Stücken)
      q.box(x, 0, z, 0.35 * s, 0.8 * s, 0.35 * s, 0x6b4a2e);
      for (let k = 0; k < 5; k++) q.box(x, (0.6 + k * 1.15) * s, z, (1.4 - k * 0.2) * s, 1.25 * s, (1.4 - k * 0.2) * s, k % 2 ? 0x2c5a34 : 0x31633a);
      break;
    }
    case 'stonepine': {
      // Pinie: hoher, leicht schräger Stamm, flache breite Schirmkrone
      q.box(x, 0, z, 0.5 * s, 4.6 * s, 0.5 * s, 0x7a5a3a);
      q.box(x + 0.3 * s, 4.2 * s, z, 4.6 * s, 0.9 * s, 4.0 * s, 0x3f6f3a);
      q.box(x + 0.1 * s, 5.0 * s, z - 0.2 * s, 3.4 * s, 0.6 * s, 3.0 * s, 0x4a7f42);
      break;
    }
    case 'oak':
      // einzelne, breite Eiche
      q.box(x, 0, z, 0.8 * s, 2.6 * s, 0.8 * s, 0x6b4a2e);
      q.box(x + 0.5 * s, 2.0 * s, z, 1.2 * s, 0.4 * s, 0.4 * s, 0x6b4a2e);
      q.box(x, 2.4 * s, z, 4.4 * s, 2.0 * s, 4.0 * s, 0x5a8f3a);
      q.box(x + 0.6 * s, 3.8 * s, z - 0.4 * s, 3.2 * s, 1.4 * s, 3.0 * s, 0x6aa244);
      q.box(x - 1.2 * s, 3.0 * s, z + 1.0 * s, 1.8 * s, 1.2 * s, 1.6 * s, 0x6aa244);
      break;
    case 'boulder':
      q.box(x, 0, z, 2.4 * s, 1.5 * s, 2.0 * s, 0x9a9890);
      q.box(x - 0.3 * s, 1.4 * s, z + 0.2 * s, 1.6 * s, 0.6 * s, 1.4 * s, 0xaaa8a0);
      q.box(x + 0.5 * s, 0, z - 0.8 * s, 1.0 * s, 0.6 * s, 0.9 * s, 0x6f8a48);   // Moos
      break;
    case 'cairn':
      // Steinmännchen
      q.box(x, 0, z, 1.6 * s, 0.6 * s, 1.4 * s, 0x8f8c84);
      q.box(x + 0.1 * s, 0.6 * s, z, 1.2 * s, 0.5 * s, 1.0 * s, 0xa19e95);
      q.box(x - 0.1 * s, 1.1 * s, z + 0.1 * s, 0.9 * s, 0.45 * s, 0.8 * s, 0x8f8c84);
      q.box(x, 1.55 * s, z, 0.6 * s, 0.4 * s, 0.55 * s, 0xb0ada4);
      break;
    case 'shrub':
      q.box(x, 0, z, 2.0 * s, 1.0 * s, 1.8 * s, 0x6f9a44);
      q.box(x + 0.3 * s, 0.8 * s, z - 0.2 * s, 1.3 * s, 0.6 * s, 1.2 * s, 0x7fae4c);
      q.box(x - 0.5 * s, 0.7 * s, z + 0.5 * s, 0.3, 0.3, 0.3, 0xffe14d);
      break;
    case 'babacu': {
      // Babaçu-Palme: schlanker, gerader Stamm, Krone aus langen, nach oben und außen gebogenen Wedeln
      const H = 7.5 * s, lean = (t.rot - 0.5) * 0.5;
      for (let k = 0; k < 6; k++) q.box(x + lean * k * 0.25, k * H / 6, z, 0.55 * s, H / 6 + 0.05, 0.55 * s, k % 2 ? 0x7a6a52 : 0x6e604a);
      const tx = x + lean * 1.5;
      q.box(tx, H - 0.6, z, 1.1 * s, 1.0 * s, 1.1 * s, 0x6a6a3a);
      if (t.rot > 0.82) {                                                                 // Arara (Ara) sitzt in der Krone
        const col = t.rot > 0.91 ? [0xd8302a, 0x2f6fd8] : [0x2f7fd8, 0xf2c230];
        q.box(tx + 0.7, H + 0.5, z + 0.3, 0.35, 0.45, 0.35, col[0]); q.box(tx + 0.7, H + 0.95, z + 0.3, 0.28, 0.25, 0.3, col[0]);
        q.box(tx + 0.7, H + 0.1, z + 0.15, 0.2, 0.5, 0.15, col[1]); q.box(tx + 0.7, H + 0.95, z + 0.47, 0.1, 0.12, 0.12, 0x2a2a2a);
      }
      for (let a = 0; a < 8; a++) {
        const ang = a / 8 * Math.PI * 2 + t.rot * 3, dx = Math.cos(ang), dz = Math.sin(ang);
        for (const [r0, y0, w] of [[0.5, 0.9, 0.6], [1.4, 1.8, 0.65], [2.4, 2.1, 0.6], [3.3, 1.7, 0.5], [4.0, 0.9, 0.35]]) q.box(tx + dx * r0 * s, H + y0 * s - 0.2, z + dz * r0 * s, w * 1.4 * s, 0.22, w * 1.4 * s, a % 2 ? 0x4f9a38 : 0x5fae44);
      }
      break;
    }
    case 'castanheira':
      // Paranussbaum: auf der Weide stehen gelassener Urwaldriese mit hellem Stamm und flacher Schirmkrone
      q.box(x, 0, z, 2.2 * s, 1.2 * s, 2.2 * s, 0x8a8070);
      q.box(x, 0, z, 1.1 * s, 15 * s, 1.1 * s, 0x9a9488);
      q.box(x + 1.3 * s, 12.5 * s, z, 2.8 * s, 0.5, 0.5, 0x8a8478); q.box(x - 1.1 * s, 13.2 * s, z + 0.4, 2.4 * s, 0.5, 0.5, 0x8a8478);
      q.box(x, 14 * s, z, 9 * s, 1.6 * s, 8 * s, 0x3f7a2c);
      q.box(x + 0.8 * s, 15.4 * s, z - 0.5 * s, 6.4 * s, 1.2 * s, 6 * s, 0x4f8f34);
      q.box(x - 1.6 * s, 14.6 * s, z + 1.8 * s, 3.6 * s, 1.0 * s, 3 * s, 0x4a8a30);
      break;
    case 'ipe': {
      // Ipê: blühender Baum (rosa oder gelb), schlanker Stamm, lockere Krone voller Blüten
      const bloom = t.rot > 0.5 ? [0xe86aa8, 0xf28cc0, 0xd85898] : [0xf2c230, 0xf8d850, 0xe2b020];
      q.box(x, 0, z, 0.6 * s, 4.5 * s, 0.6 * s, 0x6a5040);
      q.box(x + 0.6 * s, 3.6 * s, z, 1.4 * s, 0.35, 0.35, 0x6a5040); q.box(x - 0.5 * s, 3.9 * s, z + 0.3, 1.2 * s, 0.35, 0.35, 0x6a5040);
      q.box(x, 4.3 * s, z, 5.2 * s, 1.6 * s, 4.8 * s, bloom[0]);
      q.box(x + 0.7 * s, 5.6 * s, z - 0.4 * s, 3.4 * s, 1.1 * s, 3.2 * s, bloom[1]);
      q.box(x - 1.4 * s, 5.0 * s, z + 1.3 * s, 1.8 * s, 1.0 * s, 1.6 * s, bloom[2]);
      q.box(x + 2.4 * s, 4.0 * s, z + 1.6 * s, 0.6, 0.6, 0.6, bloom[1]);
      break;
    }
    case 'mango':
      // Mangobaum am Hof: kurzer Stamm, dichte, dunkle, runde Krone
      q.box(x, 0, z, 0.9 * s, 2.2 * s, 0.9 * s, 0x5a4030);
      q.box(x, 1.8 * s, z, 6.0 * s, 2.4 * s, 5.6 * s, 0x2f6a2a);
      q.box(x, 4.2 * s, z, 4.6 * s, 1.4 * s, 4.4 * s, 0x387a30);
      q.box(x, 5.6 * s, z, 2.6 * s, 0.8 * s, 2.6 * s, 0x3f8436);
      q.box(x + 2.2 * s, 2.2 * s, z + 1.0 * s, 0.35, 0.45, 0.35, 0xe8a030);              // reife Mango
      break;
    case 'acai':
      // Açaí: mehrere dünne Stämme mit kleinen, hängenden Kronen
      for (const [dx, dz, h] of [[0, 0, 7.5], [0.7, 0.3, 6.2], [-0.5, 0.6, 5.4], [0.2, -0.7, 6.8]]) {
        const px = x + dx * s, pz = z + dz * s, hh = h * s;
        q.box(px, 0, pz, 0.22 * s, hh, 0.22 * s, 0x7a7058);
        for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.box(px + ox * 0.8 * s, hh - 0.3, pz + oz * 0.8 * s, ox ? 1.6 * s : 0.3, 0.2, oz ? 1.6 * s : 0.3, 0x4f9a38);
        q.box(px, hh - 0.2, pz, 0.6 * s, 0.6 * s, 0.6 * s, 0x5fae44);
        q.box(px + 0.3, hh - 1.0, pz, 0.3, 0.5, 0.3, 0x4a2a4a);                            // Beeren
      }
      break;
    case 'bushplane': {
      // Kleines Hochdecker-Buschflugzeug (eigener Entwurf); rot 0: Nase nach Süden, 1: nach Osten. Unter den Flügeln frei.
      const [main, stripe] = [[0xf4f4f0, 0xc8302a], [0xf2c230, 0x1d2433], [0xf4f4f0, 0x2f6fb0], [0xd8d2c0, 0x3f7a32]][s | 0];
      const L = (a, bb, y, la, wb, h, col) => t.rot ? q.box(x + a, y, z + bb, la, h, wb, col) : q.box(x + bb, y, z - a, wb, h, la, col);
      L(0.8, 0, 0.6, 3.6, 1.25, 1.5, main);                                               // Kabine
      L(0.8, 0, 1.3, 2.2, 1.3, 0.55, 0x2a3a4a);                                           // Fensterband
      L(-2.7, 0, 1.0, 3.4, 0.7, 0.8, main);                                               // Rumpfheck
      L(-0.6, 0, 1.05, 6.8, 1.28, 0.16, stripe);                                          // Zierstreifen
      L(2.9, 0, 0.75, 0.9, 1.0, 1.05, stripe);                                            // Motorhaube
      L(3.4, 0, 1.25, 0.1, 0.2, 0.2, 0x2a2a2e); L(3.45, 0, 0.45, 0.06, 2.0, 0.12, 0x2a2a2e); L(3.45, 0, 0.35, 0.06, 0.12, 1.9, 0x2a2a2e);   // Propeller
      L(1.0, 0, 2.15, 1.6, 11, 0.16, main);                                               // Hochdecker-Flügel
      for (const sb of [-5.2, 5.2]) L(1.0, sb, 2.1, 1.6, 0.6, 0.2, stripe);                // Flügelspitzen
      for (const sb of [-1, 1]) { L(1.0, sb * 1.4, 0.9, 0.16, 0.16, 1.25, 0x8a9096); L(1.0, sb * 2.3, 1.6, 0.16, 1.6, 0.14, 0x8a9096); }   // Streben
      L(-3.9, 0, 1.6, 0.9, 3.6, 0.14, main); L(-4.0, 0, 1.6, 1.0, 0.16, 1.5, stripe);     // Leitwerk
      for (const sb of [-1.1, 1.1]) { L(1.6, sb, 0, 0.55, 0.3, 0.6, 0x1e1e24); L(1.6, sb * 0.7, 0.4, 0.15, 0.8, 0.12, 0x8a9096); }   // Fahrwerk
      L(-4.2, 0, 0, 0.3, 0.2, 0.35, 0x1e1e24);
      break;
    }
    case 'windsock':
      q.box(x, 0, z, 0.15, 5.0, 0.15, 0xd8dcdf);
      for (let k = 0; k < 4; k++) q.box(x + 0.5 + k * 0.6, 4.4 + 0.05 * k, z, 0.6, 0.55 - k * 0.08, 0.55 - k * 0.08, k % 2 ? 0xf4f4f0 : 0xff6a1a);
      break;
    case 'watertower':
      // Wasserturm am Hof: vier Holzbeine, blauer Kunststofftank
      for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) q.box(x + dx * s, 0, z + dz * s, 0.22, 4.6 * s, 0.22, 0x6b4a2e);
      q.box(x, 4.6 * s, z, 2.2 * s, 0.2, 2.2 * s, 0x6b4a2e);
      q.box(x, 4.8 * s, z, 2.0 * s, 1.6 * s, 1.4 * s, 0x2f6fb0); q.box(x, 4.8 * s, z, 1.4 * s, 1.6 * s, 2.0 * s, 0x2f6fb0);
      q.box(x, 6.4 * s, z, 1.3 * s, 0.3, 1.3 * s, 0x2a5a96);
      break;
    case 'chimney':
      q.box(x, 0, z, 3.0, 2.0, 3.0, 0x8a3f2e);
      for (let k = 0; k < 6; k++) q.box(x, 2 + k * 3, z, 2.6 - k * 0.12, 3, 2.6 - k * 0.12, k % 2 ? 0x9a4a32 : 0xa8503a);
      q.box(x, 20, z, 2.2, 0.5, 2.2, 0x5a2a1e);
      break;
    case 'silo':
      q.box(x, 0, z, 3.0, 10, 1.3, 0x9a6a46); q.box(x, 0, z, 1.3, 10, 3.0, 0x9a6a46); q.box(x, 0, z, 2.5, 10, 2.5, 0xa0704a);
      for (const y of [3, 6.5]) q.box(x, y, z, 2.6, 0.3, 2.6, 0x7a4a2e);
      q.box(x, 10, z, 2.0, 0.8, 2.0, 0x8a5a3a); q.box(x, 10.8, z, 1.0, 0.6, 1.0, 0x8a5a3a);
      q.box(x + 1.35, 0, z, 0.15, 10.5, 0.5, 0x5a4030);                                    // Leiter
      break;
    case 'rusttruck': {
      // verlassener, verrosteter Lastwagen mit platten Reifen; rot 0: entlang z, 1: entlang x
      const cab = [0x8a4a2a, 0x5a7a8a, 0x9a6a3a][Math.floor(s * 3)], rust = 0x8a4e30;
      const L = (a, bb, y, la, wb, h, col) => t.rot ? q.box(x + a, y, z + bb, la, h, wb, col) : q.box(x + bb, y, z - a, wb, h, la, col);
      L(2.6, 0, 0.6, 1.6, 2.3, 1.3, cab); L(1.2, 0, 0.6, 1.4, 2.5, 2.2, cab);              // Haube, Kabine
      L(1.4, 0, 1.7, 0.08, 2.0, 0.7, 0x2a2420);                                           // kaputte Scheibe
      L(-1.6, 0, 0.9, 4.2, 2.5, 0.3, rust);                                               // Ladefläche
      for (const sb of [-1.2, 1.2]) L(-1.6, sb, 1.2, 4.2, 0.12, 0.8, 0x6a3a22);          // Bordwände
      L(-0.8, 0, 1.2, 1.2, 1.4, 0.5, 0x5a4030);                                           // alte Ladung
      for (const a of [2.6, -2.4]) for (const sb of [-1.1, 1.1]) L(a, sb, 0, 1.0, 0.4, 0.75, 0x2a2826);   // platte Reifen
      L(3.45, 0, 0.5, 0.1, 2.0, 0.5, 0x5a4a3e);                                           // Stoßstange
      break;
    }
    case 'container':
      // gestapelte Hafencontainer (fest)
      for (let k = 0; k < (t.rot > 0.5 ? 2 : 1); k++) q.box(x, k * 2.6 * s, z, 6.0 * s, 2.5 * s, 2.5 * s, [0xb5442f, 0x2f6a8a, 0xc9a227, 0x3f7a4a, 0x8a4a2a][Math.floor((t.rot * 7 + k) % 5)]);
      for (const sx of [-1, 1]) q.box(x + sx * 2.95 * s, 0, z, 0.1, 2.5 * s, 2.5 * s, 0x2a2a2e);
      break;
    case 'crane': {
      // Hafenkran: Portal mit Ausleger
      const H = 11 * s;
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q.box(x + dx * 2.4 * s, 0, z + dz * 1.4 * s, 0.5, H, 0.5, 0xf2b134);
      q.box(x, H, z, 5.6 * s, 0.8, 3.4 * s, 0xf2b134);
      q.box(x, H + 0.8, z + 3 * s, 0.8, 0.8, 7 * s, 0xf2b134);                        // Ausleger
      q.box(x, H - 1.2, z + 5.5 * s, 1.0, 2.4, 1.0, 0x3a3c42);                        // Laufkatze
      break;
    }
    case 'freighter': {
      // Containerfrachter am Kai (fest), liegt entlang x; Rumpf, Deckcontainer, Aufbau mit Brücke am Heck
      const L = 46 * s, W = 11 * s, PAL = [0xb5442f, 0x2f6a8a, 0xc9a227, 0x3f7a4a];
      q.box(x, 0, z, L, 2.4, W, 0x8a2a22);                                        // Rumpf unten (rostrot)
      q.box(x, 2.4, z, L, 2.2, W, 0x243150);                                      // Rumpf oben (dunkelblau)
      q.box(x, 4.6, z, L - 2, 0.5, W - 1.5, 0x55606e);                            // Deck
      for (let a = 0; a < 7; a++) for (let k = 0; k < 2; k++)                      // Deckcontainer
        q.box(x - L / 2 + 6 + a * 5.4, 5.1 + k * 2.5, z, 5, 2.4, W - 2.4, PAL[(a + k) % 4]);
      q.box(x + L / 2 - 6, 5.1, z, 5, 8, W - 1, 0xe8e2d4);                         // Aufbau
      q.box(x + L / 2 - 6, 13.1, z, 2.4, 2.4, 3.2, 0xcdd2d6);                      // Brückenhaus
      q.box(x + L / 2 - 6, 15.5, z, 0.3, 3, 0.3, 0x8a9096); q.box(x + L / 2 - 6, 18.3, z, 0.3, 0.3, 0.3, 0xe53935);   // Mast
      break;
    }
    case 'olive': {
      // knorriger Olivenbaum: kurzer, krummer Stamm, breite silbriggrüne Krone
      q.box(x, 0, z, 0.55 * s, 1.5 * s, 0.55 * s, 0x7a6348);
      q.box(x + 0.2 * s, 0.9 * s, z, 0.35 * s, 0.7 * s, 0.35 * s, 0x6e5a40);            // Seitenast
      q.box(x, 1.5 * s, z, 3.0 * s, 1.7 * s, 2.8 * s, 0x8a9d6e);                        // Krone (grau­grün)
      q.box(x + 0.5 * s, 2.5 * s, z - 0.4 * s, 2.2 * s, 1.1 * s, 2.0 * s, 0x97aa78);
      q.box(x - 0.7 * s, 2.1 * s, z + 0.6 * s, 1.5 * s, 1.0 * s, 1.4 * s, 0x9fb281);
      break;
    }
    case 'cannabis': {
      // leuchtend grüne Hanfpflanze: Stängel mit zwei Blattfächern (fünf Finger), Blütenspitze
      q.box(x, 0, z, 0.16 * s, 1.5 * s, 0.16 * s, 0x5a7a30);
      const fan = (y, r, col) => {
        q.box(x, y, z, r * 1.2, 0.16, r * 1.2, col);
        for (const [dx, dz] of [[1, 0], [0, 1], [0, -1], [0.75, 0.75], [-0.75, 0.75]])
          q.box(x + dx * r * 0.8, y + 0.06, z + dz * r * 0.8, dx ? 0.5 : 0.18, 0.1, dz ? 0.5 : 0.18, col);
      };
      fan(0.6 * s, 0.95 * s, 0x4f932e); fan(1.15 * s, 0.6 * s, 0x62ad3a);
      q.box(x, 1.5 * s, z, 0.24 * s, 0.5 * s, 0.24 * s, 0x90c84e);                       // Blütenspitze
      break;
    }
    case 'fishboat': {
      // kleines blaues Holz-Fischerboot: Rumpf, weißer Scheuerstreifen, Kabine am Heck, Mast
      const L = 5.4 * s, W = 1.9 * s, ew = t.rot >= 1;
      const bx = (dx, y, dz, w, h, d, col) => ew ? q.box(x + dz, y, z + dx, d, h, w, col) : q.box(x + dx, y, z + dz, w, h, d, col);
      bx(0, 0, 0, L, 0.7, W, 0x1f6fae);                                                  // Rumpf (blau)
      bx(0, 0.7, 0, L, 0.32, W, 0xeef2f4);                                               // weißer Streifen
      bx(0, 0.5, 0, L - 1.4, 0.5, W - 0.7, 0x35454e);                                    // offener Innenraum
      bx(L * 0.5 - 0.35, 0.25, 0, 0.9, 0.55, W * 0.55, 0x1f6fae);                        // Bug
      bx(-L * 0.32, 1.02, 0, 1.4, 1.1, W - 0.5, 0xdfe7ea);                               // Kabine
      bx(-L * 0.32, 2.12, 0, 1.0, 0.45, W - 0.9, 0x2f7fbe);
      bx(L * 0.05, 1.0, 0, 0.14, 2.4, 0.14, 0x8a6a4a);                                   // Mast
      break;
    }
    case 'minaret': {
      // viereckiges Lehm-Minarett, oben schmaler, grüne Kuppel und Spitze
      const base = 0xcbb085, top = 0xd8c39a;
      q.box(x, 0, z, 2.0 * s, 7.5 * s, 2.0 * s, base);
      for (const yy of [2.6, 4.1, 5.6]) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.box(x + dx * 1.0 * s, yy * s, z + dz * 1.0 * s, dx ? 0.05 : 0.45, 0.8, dz ? 0.05 : 0.45, 0x6a563c);
      q.box(x, 7.5 * s, z, 2.3 * s, 0.5 * s, 2.3 * s, 0x9a7f58);                          // Gesims
      q.box(x, 8.0 * s, z, 1.5 * s, 2.0 * s, 1.5 * s, top);                               // oberer Turm
      q.box(x, 10.0 * s, z, 1.7 * s, 0.4 * s, 1.7 * s, 0x9a7f58);
      q.box(x, 10.4 * s, z, 0.85 * s, 0.9 * s, 0.85 * s, 0x3f8f6a);                       // grüne Kuppel
      q.box(x, 11.3 * s, z, 0.18, 0.7, 0.18, 0xd8c39a);                                   // Spitze
      break;
    }
    case 'hydrant':
      q.box(x, 0, z, 0.5, 0.9, 0.5, 0xd13a2a); q.box(x, 0.9, z, 0.36, 0.22, 0.36, 0xb5302a);
      for (const sx of [-1, 1]) q.box(x + sx * 0.33, 0.55, z, 0.16, 0.16, 0.16, 0xb5302a);
      break;
    case 'lamppost':
      q.box(x, 0, z, 0.22, 6.4, 0.22, 0x2a2c32); q.box(x, 6.4, z + 0.5, 0.18, 0.18, 1.2, 0x2a2c32);
      break;
    case 'tlight':
      q.box(x, 0, z, 0.26, 5.0, 0.26, 0x1e2026); q.box(x, 5.0, z, 0.26, 0.26, 2.6, 0x1e2026);
      q.box(x, 4.4, z + 2.2, 0.5, 1.4, 0.3, 0x15171c);
      break;
    case 'exdeck': {
      // Hochstraßen-Deck (nur Optik): erhöhte Fahrbahn mit Leitplanken, darunter fährt man durch
      q.box(x, 7, z, 18, 0.7, TILE * 1.3, 0x3c414c);
      q.box(x, 7.7, z, 18, 0.12, TILE * 1.3, 0x4a505c);
      for (const sx of [-1, 1]) q.box(x + sx * 8.9, 7.8, z, 0.5, 0.9, TILE * 1.3, 0x2a2e38);
      break;
    }
    case 'redtower': {
      // Roter Gitterturm (Wahrzeichen, an Tokyo Tower angelehnt – kein Nachbau): rot-weiße Segmente, Deck, Antenne
      const H = 64, red = 0xd1402a, white = 0xe8e2d0;
      for (let seg = 0; seg < 8; seg++) {
        const y = seg * H / 8, t = seg / 8, o = (1 - t) * 6 + 1.2, col = seg % 2 ? white : red;
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q.box(x + sx * o, y, z + sz * o, 0.5, H / 8, 0.5, col);
        q.box(x, y, z - o, o * 2, 0.3, 0.3, red); q.box(x, y, z + o, o * 2, 0.3, 0.3, red);
        q.box(x - o, y, z, 0.3, 0.3, o * 2, red); q.box(x + o, y, z, 0.3, 0.3, o * 2, red);
        if (seg < 7) for (const [sx, sz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) q.box(x + sx * o, y + H / 16, z + sz * o, sx ? 0.25 : o * 1.6, H / 8, sz ? 0.25 : o * 1.6, red, 0.5);
      }
      q.box(x, H * 0.42, z, 7, 2.6, 7, white); q.box(x, H * 0.66, z, 5, 2, 5, white);
      q.box(x, H, z, 0.4, 14, 0.4, 0xb8bcc2);
      break;
    }
    case 'deadtree':
      q.box(x, 0, z, 0.4 * s, 2.6 * s, 0.4 * s, 0x8a7a66);
      q.box(x + 0.5 * s, 1.6 * s, z, 1.0 * s, 0.25, 0.25, 0x8a7a66);
      q.box(x + 0.9 * s, 1.6 * s, z, 0.25, 1.0 * s, 0.25, 0x8a7a66);
      q.box(x - 0.4 * s, 2.1 * s, z, 0.8 * s, 0.22, 0.22, 0x8a7a66);
      break;
    // ---- Sperrzone 7 (Militär)
    case 'tank':
      for (const sx of [-1.7, 1.7]) q.box(x + sx, 0, z, 1.0, 1.0, 6.0, 0x2a2d28);         // Ketten
      q.box(x, 0.9, z, 4.4, 1.2, 5.2, 0x55603a);                                           // Wanne
      q.box(x, 2.0, z - 0.3, 2.8, 1.2, 3.0, 0x4a5232);                                      // Turm
      q.box(x, 2.3, z + 1.4, 0.4, 0.4, 3.8, 0x3a4228);                                      // Kanone
      break;
    case 'mtruck':
      q.box(x, 0, z + 1.6, 3.0, 2.2, 2.6, 0x5a6240);                                        // Fahrerkabine
      q.box(x, 2.3, z + 1.6, 3.1, 0.4, 2.7, 0x3a4228);
      q.box(x, 0.3, z - 1.6, 3.2, 2.6, 4.4, 0x4a5232);                                      // Plane hinten
      for (const sx of [-1.3, 1.3]) for (const sz of [2.2, -2.2]) q.box(x + sx, 0, z + sz, 0.7, 0.7, 0.7, 0x1a1a1a);
      break;
    case 'jeep':
      q.box(x, 0.4, z, 2.6, 1.0, 4.2, 0x55603a);
      q.box(x, 1.4, z + 0.6, 2.2, 0.7, 1.6, 0x4a5232);                                      // Fahrgastraum
      for (const sx of [-1.1, 1.1]) for (const sz of [1.4, -1.4]) q.box(x + sx, 0, z + sz, 0.6, 0.7, 0.6, 0x15151a);
      break;
    case 'heli':
      q.box(x, 0.8, z, 3.0, 2.0, 4.6, 0x4a5232);                                            // Rumpf
      q.box(x, 1.4, z + 2.4, 2.4, 1.2, 1.2, 0x2a2f26);                                       // Cockpitnase
      q.box(x, 1.6, z - 4.2, 0.8, 0.8, 4.0, 0x55603a);                                       // Heckausleger
      q.box(x, 2.0, z - 6.0, 0.3, 1.6, 0.3, 0x3a4228);                                       // Heckrotor
      q.box(x, 3.0, z, 9.0, 0.18, 0.5, 0x2a2d28); q.box(x, 3.0, z, 0.5, 0.18, 9.0, 0x2a2d28); // Hauptrotor
      q.box(x, 3.0, z, 0.7, 0.4, 0.7, 0x55603a);
      for (const sx of [-1.3, 1.3]) q.box(x + sx, 0, z, 0.25, 0.8, 4.0, 0x2a2d28);           // Kufen
      break;
    case 'radar':
      q.box(x, 0, z, 1.8, 0.8, 1.8, 0x5a5e58);
      q.box(x, 0.8, z, 0.5, 8.5, 0.5, 0x6a6e66);                                             // Mast
      q.box(x, 8.4, z, 3.6, 3.6, 0.5, 0xb6bcc0);                                             // Schüssel
      q.box(x, 9.0, z + 0.4, 0.4, 0.4, 1.6, 0x8a8f99);                                       // Speiser
      break;
    case 'watchtower':
      for (const sx of [-1.2, 1.2]) for (const sz of [-1.2, 1.2]) q.box(x + sx, 0, z + sz, 0.5, 6.0, 0.5, 0x5a5e4a);
      q.box(x, 2.8, z, 3.4, 0.3, 3.4, 0x4a4e3a);                                             // Zwischenboden
      q.box(x, 6.0, z, 3.4, 2.2, 3.4, 0x6e7258);                                             // Kanzel
      q.box(x, 6.5, z, 3.5, 1.1, 3.5, 0x15181a);                                             // Fensterband
      q.box(x, 8.2, z, 3.9, 0.4, 3.9, 0x3a4030);                                             // Dach
      break;
    case 'bunker':
      q.box(x, 0, z, 6.2, 1.8, 4.6, 0x7a7e6a);
      q.box(x, 1.8, z, 5.0, 1.0, 3.6, 0x6e7260);
      q.box(x, 2.8, z, 3.4, 0.7, 2.4, 0x62664e);
      q.box(x, 0.9, z + 2.3, 1.6, 0.6, 0.3, 0x15181a);                                       // Sehschlitz
      break;
    case 'gatewall':
      q.box(x, 0, z, (t.span ?? 6) * 2, 3.0, 1.2, 0x7a7e66);
      q.box(x, 3.0, z, (t.span ?? 6) * 2 + 0.3, 0.35, 1.4, 0x62664e);
      break;
    case 'barrier':
      q.box(x, 0, z, 0.5, 1.2, 0.5, 0x2a2d28);                                               // Pfosten
      q.box(x, 1.0, z, 0.5, 0.35, 5.6, 0xd83a2a);                                            // Schranke
      for (const sz of [-2, 0, 2]) q.box(x, 1.0, z + sz, 0.55, 0.37, 0.9, 0xf4f4f0);         // weiße Streifen
      break;
    case 'barrel':
      q.box(x, 0, z, 0.9, 1.3, 0.9, 0x556b2f);
      q.box(x, 0.5, z, 1.0, 0.18, 1.0, 0x3a4a20);
      break;
    case 'sandbag':
      q.box(x, 0, z, 2.6, 0.6, 1.4, 0x8a8257);
      q.box(x, 0.6, z, 2.0, 0.55, 1.1, 0x7d7650);
      q.box(x, 1.1, z, 1.3, 0.5, 0.9, 0x8a8257);
      break;
    case 'hesco':                                                                             // Beton-/Sandbarriere (Engstelle)
      q.box(x, 0, z, 5.0, 1.5, 1.7, 0x8a8257);
      q.box(x, 1.5, z, 5.1, 0.22, 1.8, 0x6e6744);
      q.box(x, 0, z, 5.05, 0.5, 1.75, 0x756e49);
      break;
    case 'crate':
      q.box(x, 0, z, 1.8, 1.6, 1.8, 0x6a5a3a);
      q.box(x, 0, z, 1.9, 0.25, 1.9, 0x4a3e28);
      q.box(x, 1.4, z, 1.9, 0.25, 1.9, 0x4a3e28);
      break;
    case 'mount':
      q.box(x, 0, z, s * 2.2, s * 2.6, s * 2.2, 0x7a7266);
      q.box(x + s * 0.4, s * 2.4, z - s * 0.3, s * 1.5, s * 1.8, s * 1.5, 0x857d71);
      q.box(x, s * 3.9, z, s * 0.9, s * 1.1, s * 0.9, 0xeaf0f4);                             // Schneekappe
      break;
    // ---- Frostheim (Weihnachtsdorf)
    case 'xmastree': {
      q.box(x, 0, z, 0.6 * s, 1.0 * s, 0.6 * s, 0x6b4a2a);                                   // Stamm
      const baub = [0xff4d4d, 0xffd21f, 0x3aa0ff, 0xff8ad0];
      const layers = [[2.8, 0.9], [2.1, 2.1], [1.3, 3.2]];
      let li = 0;
      for (const [w, y] of layers) {
        q.box(x, y * s, z, w * s, 1.15 * s, w * s, 0x236b35);
        q.box(x, (y + 1.1) * s, z, (w - 0.5) * s, 0.22 * s, (w - 0.5) * s, 0xf4f8ff);        // Schnee
        for (const [dx, dz] of [[w * 0.4, 0], [-w * 0.35, w * 0.25], [0, -w * 0.4]]) q.box(x + dx * s, (y + 0.4) * s, z + dz * s, 0.3 * s, 0.3 * s, 0.3 * s, baub[(li + (dx > 0 ? 1 : 0)) % baub.length]);   // Kugeln
        li++;
      }
      q.box(x, 4.6 * s, z, 0.5 * s, 0.6 * s, 0.5 * s, 0xffe14a);                              // Stern (leuchtend)
      break;
    }
    case 'bigtree': {
      q.box(x, 0, z, 1.4, 1.6, 1.4, 0x6b4a2a);                                                // dicker Stamm
      const baub = [0xff3b3b, 0xffd21f, 0x3aa0ff, 0xff7ad0, 0xb060ff];
      const layers = [[8.0, 1.4], [6.4, 4.6], [4.8, 7.6], [3.2, 10.4]];
      let li = 0;
      for (const [w, y] of layers) {
        q.box(x, y, z, w, 2.6, w, 0x1f6330);
        q.box(x, y + 2.5, z, w - 0.9, 0.35, w - 0.9, 0xf4f8ff);                               // Schnee
        for (let n = 0; n < 6; n++) { const a = n / 6 * Math.PI * 2 + li; q.box(x + Math.sin(a) * w * 0.42, y + 1.0, z + Math.cos(a) * w * 0.42, 0.55, 0.55, 0.55, baub[(n + li) % baub.length]); }
        li++;
      }
      q.box(x, 13.0, z, 1.2, 1.6, 1.2, 0xffe14a);                                             // großer Stern
      q.box(x, 13.0, z, 2.0, 0.3, 0.3, 0xffe14a); q.box(x, 13.0, z, 0.3, 0.3, 2.0, 0xffe14a);
      for (const [gx, gz, c] of [[3.2, 2.6, 0xff3b3b], [-3.0, 3.0, 0x3aa0ff], [2.6, -3.2, 0xffd21f], [-3.4, -2.4, 0x2f9e4a]]) q.box(x + gx, 0, z + gz, 1.8, 1.6, 1.8, c);   // Geschenke am Fuß
      break;
    }
    case 'bude': {
      q.box(x, 0, z, 6.0, 2.8, 4.4, 0x8a5a36);                                                // Holzbude
      q.box(x, 2.8, z, 6.6, 0.5, 5.0, 0xf4f8ff);                                              // Schneedach
      for (let n = -2; n <= 2; n++) q.box(x + n * 1.3, 3.2, z + 2.3, 1.1, 0.5, 0.3, n % 2 ? 0xf4f4f0 : 0xc4302f);   // Streifen-Blende
      q.box(x, 1.2, z + 2.3, 5.4, 0.5, 0.4, 0x6b4a2a);                                        // Theke
      for (const sgx of [-2.6, 2.6]) q.box(x + sgx, 0, z + 2.0, 0.25, 3.0, 0.25, 0x5a3a22);   // Pfosten
      q.box(x, 2.0, z + 2.5, 5.6, 0.12, 0.12, 0xffe14a);                                      // Lichterkette (leuchtend)
      break;
    }
    case 'snowman': {
      q.box(x, 0, z, 2.0 * s, 1.8 * s, 2.0 * s, 0xf6fafd);
      q.box(x, 1.7 * s, z, 1.5 * s, 1.4 * s, 1.5 * s, 0xf6fafd);
      q.box(x, 3.0 * s, z, 1.1 * s, 1.1 * s, 1.1 * s, 0xf6fafd);
      q.box(x, 3.9 * s, z, 1.2 * s, 0.25 * s, 1.2 * s, 0x1a1a1e); q.box(x, 4.1 * s, z, 0.7 * s, 0.6 * s, 0.7 * s, 0x1a1a1e);   // Zylinder
      q.box(x, 3.2 * s, z + 0.6 * s, 0.2, 0.2, 0.6, 0xff7a1a);                                // Karottennase
      for (const e of [-0.3, 0.3]) q.box(x + e * s, 3.4 * s, z + 0.52 * s, 0.15, 0.15, 0.1, 0x1a1a1e);   // Augen
      for (const by of [1.7, 2.1]) q.box(x, by * s, z + 0.76 * s, 0.14, 0.14, 0.1, 0x1a1a1e);            // Knöpfe
      for (const s2 of [-1, 1]) q.box(x + s2 * 1.1 * s, 2.0 * s, z, 1.2 * s, 0.12, 0.12, 0x6b4a2a);      // Stockarme
      break;
    }
    case 'gift': {
      const c = [0xff3b3b, 0x2f9e4a, 0x3aa0ff, 0xffd21f, 0xb060ff][Math.floor((t.rot ?? 0) * 5) % 5];
      q.box(x, 0, z, 1.7, 1.5, 1.7, c);
      q.box(x, 0, z, 0.4, 1.55, 1.75, 0xf4f4f0); q.box(x, 0, z, 1.75, 1.55, 0.4, 0xf4f4f0);   // Band
      q.box(x, 1.5, z, 0.7, 0.4, 0.7, 0xf4f4f0);                                              // Schleife
      break;
    }
    case 'candycane': {
      q.box(x, 0, z, 0.4, 3.2, 0.4, 0xf4f4f0);
      for (let y = 0; y < 3.2; y += 0.6) q.box(x, y, z, 0.44, 0.3, 0.44, 0xd83a2a);           // rote Streifen
      q.box(x, 3.2, z, 0.4, 0.4, 1.1, 0xf4f4f0); q.box(x, 3.2, z + 0.5, 0.44, 0.44, 0.3, 0xd83a2a);   // Haken
      break;
    }
    case 'lantern': {
      q.box(x, 0, z, 0.35 * s, 4.0 * s, 0.35 * s, 0x2a2d33);                                  // Mast
      q.box(x, 4.0 * s, z, 1.0 * s, 1.0 * s, 1.0 * s, 0xffe6a0);                              // Laterne (leuchtend)
      q.box(x, 4.9 * s, z, 1.2 * s, 0.3 * s, 1.2 * s, 0x2a2d33);                              // Deckel
      q.box(x, 3.3 * s, z, 1.3 * s, 0.4 * s, 1.3 * s, 0x236b35);                              // Tannenkranz
      for (const [dx, dz] of [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]]) q.box(x + dx * s, 3.3 * s, z + dz * s, 0.25, 0.25, 0.25, 0xff3b3b);   // rote Beeren
      break;
    }
  }
}

// Bewegtes Wasser (Terra Roxa): Glanzstreifen, die langsam treiben und aufblitzen (kleiner Shader-Zusatz, sehr günstig)
const waterU = { value: 0 };
const glintMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false });
glintMat.onBeforeCompile = sh => {
  sh.uniforms.uTime = waterU;
  sh.vertexShader = 'uniform float uTime;\nvarying float vGl;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
    float ph = position.x * 0.37 + position.z * 0.23;
    transformed.x += sin(uTime * 0.9 + ph) * 0.5; transformed.z += cos(uTime * 0.7 + ph * 1.3) * 0.4;
    vGl = 0.15 + 0.85 * max(0.0, sin(uTime * 1.5 + ph * 2.1));`);
  sh.fragmentShader = 'varying float vGl;\n' + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse, opacity * vGl );');
};
function buildWater(c) {
  if (!c.animWater) return null;
  const q = createBoxBuilder();
  const ox = c.cx * CHUNK_M, oz = c.cz * CHUNK_M;
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    if (c.tiles[j * CHUNK + i] !== T.WATER) continue;
    const x0 = ox + i * TILE, z0 = oz + j * TILE, h = (i * 7 + j * 13 + c.cx * 3 + c.cz * 5) & 7;
    if (h & 1) q.quad(x0 + 0.4 + h * 0.2, z0 + 0.8 + (h & 3) * 0.5, x0 + 1.5 + h * 0.2, z0 + 0.92 + (h & 3) * 0.5, 0.03, 0xe8d4a8);
    if (h === 2 || h === 7) q.quad(x0 + 1.6, z0 + 2.8 - (h & 3) * 0.3, x0 + 2.6, z0 + 2.9 - (h & 3) * 0.3, 0.03, 0xf8ecd0);
  }
  if (q.empty) return null;
  const m = new THREE.Mesh(q.build(), glintMat);
  m.renderOrder = 1;
  return m;
}

// Neon-Nacht: Leuchtebene (Fenster, Schilder, Laternen, nasse Spiegelungen) – unbeleuchtetes Material,
// additiv, damit es im Dunkeln wie echtes Licht glüht. c.glow = [{b:[x,y,z,w,h,d],c} | {q:[x0,z0,x1,z1,y],c}]
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
function buildGlow(c) {
  if (!c.glow || !c.glow.length) return null;
  const q = createBoxBuilder();
  for (const g of c.glow) { if (g.b) q.box(g.b[0], g.b[1], g.b[2], g.b[3], g.b[4], g.b[5], g.c); else q.quad(g.q[0], g.q[1], g.q[2], g.q[3], g.q[4], g.c); }
  if (q.empty) return null;
  const m = new THREE.Mesh(q.build(), glowMat);
  m.renderOrder = 2;
  return m;
}

function buildObjects(c) {
  const q = createBoxBuilder();
  for (const b of c.buildings) BUILD[b.style](q, b);
  for (const t of c.trees) obstacle(q, t);
  if (q.empty) return null;
  const mesh = new THREE.Mesh(q.build(), objMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createWorldRenderer(scene, world, radius = 2) {
  const live = new Map();   // key → { ground, objects }
  let center = null;

  function drop(k) {
    const e = live.get(k);
    for (const m of [e.ground, e.objects, e.water, e.glow]) if (m) { scene.remove(m); m.geometry.dispose(); }
    live.delete(k);
  }

  return {
    // budget = wie viele neue Chunks dieses Bild maximal gebaut werden
    update(x, z, budget = 1) {
      waterU.value = performance.now() / 1000;
      const cx = world.chunkCoord(x), cz = world.chunkCoord(z);
      center = { cx, cz };
      const want = [];
      for (let i = -radius; i <= radius; i++) {
        for (let j = -radius; j <= radius; j++) {
          const k = `${cx + i},${cz + j}`;
          if (!live.has(k)) want.push([i * i + j * j, cx + i, cz + j, k]);
        }
      }
      if (want.length) {
        want.sort((a, b) => a[0] - b[0]);
        for (const [, wx, wz, k] of want.slice(0, budget)) {
          const c = world.chunk(wx, wz);
          const ground = buildGround(c), objects = buildObjects(c), water = buildWater(c), glow = buildGlow(c);
          scene.add(ground);
          if (objects) scene.add(objects);
          if (water) scene.add(water);
          if (glow) scene.add(glow);
          live.set(k, { ground, objects, water, glow });
        }
      }
      for (const k of [...live.keys()]) {
        const [a, b] = k.split(',').map(Number);
        if (Math.abs(a - cx) > radius + 1 || Math.abs(b - cz) > radius + 1) drop(k);
      }
    },
    clear() { for (const k of [...live.keys()]) drop(k); },
    get count() { return live.size; },
    get center() { return center; },
  };
}
