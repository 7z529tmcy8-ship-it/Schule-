import { T, TILE, CHUNK } from './tiles.js';

// Villen-Grundstücke (Costa Bonita, Mittelmeer-Landschaft in Weltreise und Inselwelt):
// 6 × 5 Kacheln mit Haus hinten (Norden), Lagunen-Pool vorn, Kieswegen rundherum und einer Kies-Einfahrt
// bis zur nächsten Straße (an der Straße verbreitert, mit zwei Torpfeilern).
// Zwei Haustypen im Wechsel: mediterran (Terrakotta, Arkaden, Turm) und modern (weiße Kuben, Glas).
//   ok(i, j)   – darf diese Kachel zum Grundstück/zur Einfahrt werden? (lokal, auch außerhalb 0…15 → false)
//   road(i, j) – ist hier Straße/Gehweg (Ziel der Einfahrt)?
const PW = 6, PD = 5;
// Plan in lokalen Kacheln (a = 0…5 von West nach Ost, c = 0…4 von Süd nach Nord): H Haus, P Pool, G Kies, B Garten
const PLAN = ['BGHHHG', 'GGHHHG', 'GGGGPG', 'GPPPPG', 'GGPPGB'].reverse();   // Zeile 0 = Süden
const MED = [0xf3e6cc, 0xf0dcc0, 0xf6ead6], MOD = [0xf7f7f4, 0xf2f2ee, 0xf4f1ea];

export function placeVillaPlots({ ox, oz, rand, tiles, solidAt, buildings, trees, gravel, pool, addSolid, tree, addProp, ok, road, chance }) {
  const N = CHUNK * CHUNK, at = (i, j) => j * CHUNK + i;
  let placed = 0;
  for (let j = 0; j + PD <= CHUNK; j++) for (let i = 0; i + PW <= CHUNK; i++) {
    if (!ok(i, j) || rand() > chance) continue;
    let fits = true;
    for (let a = 0; a < PW && fits; a++) for (let c = 0; c < PD && fits; c++) if (!ok(i + a, j + c)) fits = false;
    if (!fits) continue;
    // Einfahrt: vom Rand des Grundstücks gerade nach außen bis zur Straße (höchstens 8 Kacheln)
    let best = null;
    const edges = [];
    for (let a = 0; a < PW; a++) edges.push([i + a, j, 0, -1], [i + a, j + PD - 1, 0, 1]);
    for (let c = 0; c < PD; c++) edges.push([i, j + c, -1, 0], [i + PW - 1, j + c, 1, 0]);
    for (const [ei, ej, di, dj] of edges) {
      const path = [];
      for (let n = 1; n <= 8; n++) {
        const pi = ei + di * n, pj = ej + dj * n;
        if (road(pi, pj)) { if (!best || path.length < best.path.length) best = { path, di, dj, end: [pi, pj] }; break; }
        if (!ok(pi, pj)) break;
        path.push([pi, pj]);
      }
    }
    if (!best) continue;
    const modern = rand() < 0.5, mirror = rand() < 0.5;
    const cell = (a, c) => PLAN[c][mirror ? PW - 1 - a : a];
    // Haus (fest)
    const ha = mirror ? PW - 5 : 2;
    const pal = modern ? MOD : MED;
    const bd = { x0: (ox + i + ha) * TILE, z0: (oz + j + 3) * TILE, w: 3 * TILE, d: 2 * TILE, style: modern ? 'modvilla' : 'medvilla',
      floors: 2, color: pal[Math.floor(rand() * pal.length)], roof: rand(), side: mirror ? 1 : 0, seed: rand() };
    const hid = addSolid(bd.x0 + 0.5, bd.x0 + bd.w - 0.5, bd.z0 + 0.5, bd.z0 + bd.d - 0.3, 'building');
    buildings.push(bd);
    for (let a = 0; a < PW; a++) for (let c = 0; c < PD; c++) {
      const k = at(i + a, j + c), t = cell(a, c);
      if (t === 'H') { tiles[k] = T.LOT; solidAt[k] = hid; }
      else if (t === 'P') { tiles[k] = T.WATER; pool[k] = 1; }
      else if (t === 'G') { tiles[k] = T.PLAZA; gravel[k] = 1; }
      else tree(i + a, j + c, rand() < 0.5 ? 'palm' : 'cypress', 0.5, 0.6);                     // Gartenecke
    }
    // Liegen am Pool
    for (let a = 0; a < PW; a++) if (cell(a, 2) === 'G' && cell(a, 1) === 'P' && rand() < 0.6)
      addProp('lounger', (ox + i + a + 0.5) * TILE, (oz + j + 2 + 0.3) * TILE, 0);
    // Einfahrt aus Kies, an der Straße verbreitert, mit zwei Torpfeilern
    for (const [pi, pj] of best.path) { tiles[at(pi, pj)] = T.PLAZA; gravel[at(pi, pj)] = 1; }
    const [li, lj] = best.path.length ? best.path[best.path.length - 1] : [best.end[0] - best.di, best.end[1] - best.dj];
    for (const s of [-1, 1]) {
      const si = li + (best.dj ? s : 0), sj = lj + (best.di ? s : 0);
      if (ok(si, sj)) { tiles[at(si, sj)] = T.PLAZA; gravel[at(si, sj)] = 1; }
    }
    if (best.path.length) {
      const cxm = (ox + li + 0.5) * TILE, czm = (oz + lj + 0.5) * TILE;
      for (const s of [-1, 1]) {
        const px = cxm + (best.dj ? s * 5.6 : -best.di * 1.6), pz = czm + (best.di ? s * 5.6 : -best.dj * 1.6);
        const pi = Math.floor(px / TILE) - ox, pj = Math.floor(pz / TILE) - oz;
        if (pi < 0 || pj < 0 || pi >= CHUNK || pj >= CHUNK) continue;
        const pk = at(pi, pj);
        if (pk < 0 || pk >= N || solidAt[pk] >= 0) continue;
        solidAt[pk] = addSolid(px - 0.4, px + 0.4, pz - 0.4, pz + 0.4, 'gatepost');
        trees.push({ x: px, z: pz, kind: 'gatepost', size: 1, rot: 0 });
      }
    }
    placed++;
  }
  return placed;
}
