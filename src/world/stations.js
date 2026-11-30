import { CHUNK, TILE } from './tiles.js';
import { hash, mulberry32 } from '../core/rng.js';

// Darf dieser Chunk eine Tankstelle bekommen? Würfelt wie bisher, aber nur der Chunk mit dem kleinsten Wurf
// unter seinen acht Nachbarn gewinnt – so stehen nie zwei Tankstellen in direkt benachbarten Chunks.
const roll = (seed, cx, cz) => mulberry32(hash(seed ^ 0x7a5c, cx, cz))();
export function stationAllowed(seed, cx, cz, chance) {
  const r = roll(seed, cx, cz);
  if (r >= chance) return false;
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    if (!dx && !dz) continue;
    const n = roll(seed, cx + dx, cz + dz);
    if (n < r || (n === r && (dx < 0 || (dx === 0 && dz < 0)))) return false;
  }
  return true;
}

// Tankstellen: 4 × 3 Kacheln (16 × 12 m) mit der Vorderseite zur Straße.
// Die Fläche unter dem Dach ist die Reparatur-Zone (dort 3 Sekunden stehen → Auto wieder heil).
// Diese Datei sucht einen Platz im Chunk und trägt Gebäude, feste Teile und die Zone ein.
const L = 4, D = 3;   // Kacheln entlang der Straße / in die Tiefe

// ok(i, j): darf diese Kachel bebaut werden? road(i, j): ist die Kachel befahrbar (Straße/Weg)? (i, j auch außerhalb 0…15 erlaubt → false)
export function placeStation({ ox, oz, rand, ok, road, mark, solids, solidAt, buildings, id }) {
  const fronts = ['s', 'n', 'w', 'e'].sort(() => rand() - 0.5);
  for (let tries = 0; tries < 160; tries++) {
    const f = fronts[tries % 4];
    const along = f === 's' || f === 'n';
    const w = along ? L : D, d = along ? D : L;
    const i0 = Math.floor(rand() * (CHUNK - w + 1)), j0 = Math.floor(rand() * (CHUNK - d + 1));
    let free = true;
    for (let a = 0; a < w && free; a++) for (let c = 0; c < d && free; c++) if (!ok(i0 + a, j0 + c)) free = false;
    if (!free) continue;
    // vor der Vorderseite muss überall Straße sein
    let roads = 0;
    for (let k = 0; k < (along ? w : d); k++) {
      const [ri, rj] = f === 's' ? [i0 + k, j0 - 1] : f === 'n' ? [i0 + k, j0 + d] : f === 'w' ? [i0 - 1, j0 + k] : [i0 + w, j0 + k];
      if (road(ri, rj)) roads++;
    }
    if (roads < (along ? w : d) - 1) continue;                        // fast die ganze Front an der Straße
    for (let a = 0; a < w; a++) for (let c = 0; c < d; c++) mark(i0 + a, j0 + c);
    const x0 = (ox + i0) * TILE, z0 = (oz + j0) * TILE, x1 = x0 + w * TILE, z1 = z0 + d * TILE;
    const st = { x0, z0, x1, z1, front: f, id };
    // Umrechnung lokal (u entlang der Front, v von der Front nach innen, Meter) → Welt
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const toW = (u, v) => f === 's' ? [cx + u, z0 + v] : f === 'n' ? [cx - u, z1 - v] : f === 'w' ? [x0 + v, cz - u] : [x1 - v, cz + u];
    const rect = (u0, u1, v0, v1) => { const [ax, az] = toW(u0, v0), [bx, bz] = toW(u1, v1); return [Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz)]; };
    // feste Teile: Shop hinten, vier Dachsäulen, zwei Zapfsäulen-Inseln
    const solid = (r, kind) => {
      solids.push({ minX: r[0], maxX: r[1], minZ: r[2], maxZ: r[3], kind });
      const s = solids.length - 1;
      for (let a = 0; a < w; a++) for (let c = 0; c < d; c++) {
        const tx = (ox + i0 + a + 0.5) * TILE, tz = (oz + j0 + c + 0.5) * TILE;
        if (tx > r[0] - TILE / 2 && tx < r[1] + TILE / 2 && tz > r[2] - TILE / 2 && tz < r[3] + TILE / 2 && solidAt[(j0 + c) * CHUNK + i0 + a] < 0) solidAt[(j0 + c) * CHUNK + i0 + a] = s;
      }
    };
    solid(rect(-6.2, 6.2, 9.0, 11.7), 'building');
    // nur die vier Zapfsäulen selbst sind fest (klein); Säulen und Inselbordstein kann man durchfahren
    for (const u of [-3, 3]) for (const v of [3.7, 5.3]) solid(rect(u - 0.4, u + 0.4, v - 0.28, v + 0.28), 'pump');
    st.zone = rect(-7, 7, 0.6, 8.6);
    buildings.push({ x0, z0, w: w * TILE, d: d * TILE, style: 'gasstation', front: f, floors: 1, color: 0, roof: 0, side: 0, seed: rand() });
    return st;
  }
  return null;
}
