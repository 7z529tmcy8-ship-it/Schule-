import { T, TILE, BIOME } from '../world/tiles.js';

// Minikarte: Ausschnitt rund um das Auto (Norden oben), Verfolger als rote Punkte,
// auf der Stadtkarte zusätzlich die Namen der wichtigsten Orte.
const RANGE = 72;       // Kacheln vom Mittelpunkt bis zum Rand (≈ 290 m)
const STEP = 2;         // nur jede 2. Kachel abtasten

const COLORS = {
  [T.ROAD]: '#5b6170', [T.WALK]: '#9aa0a8', [T.PLAZA]: '#d6c9ad', [T.LOT]: '#3a4252', [T.WATER]: '#4f8fd0',
  [T.RAIL]: '#7a7570', [T.SAND]: '#e8d29a', [T.SNOW]: '#eef4f8', [T.ICE]: '#b8e2f4',
};
const GROUND = { [BIOME.SAVANNA]: '#d2bb64', [BIOME.JUNGLE]: '#3f8f3a', [BIOME.DESERT]: '#ecd096', [BIOME.ICE]: '#eef4f8',
  [BIOME.PRAIRIE]: '#a6c26a', [BIOME.CITY]: '#7fbf5c', [BIOME.FOREST]: '#2f6a2c' };

export function createMinimap(canvas) {
  const ctx = canvas.getContext('2d');
  const S = canvas.width;                          // Pixelgröße (quadratisch)
  const cells = (RANGE * 2) / STEP;
  const px = S / cells;
  let timer = 0;

  return {
    // landmarks: [{ name, x, z }] in Kacheln (nur Stadtkarte)
    update(dt, world, player, cops, landmarks) {
      timer -= dt;
      if (timer > 0) return;
      timer = 0.25;                                 // 4× pro Sekunde reicht
      const ptx = player.x / TILE, ptz = player.z / TILE;
      ctx.clearRect(0, 0, S, S);
      for (let a = 0; a < cells; a++) {
        for (let b = 0; b < cells; b++) {
          const tx = ptx - RANGE + a * STEP, tz = ptz + RANGE - b * STEP;    // Norden oben
          const wx = tx * TILE, wz = tz * TILE;
          const t = world.tileAt(wx, wz);
          ctx.fillStyle = t === T.GRASS ? GROUND[world.biomeAt(wx, wz)] : (COLORS[t] ?? '#777');
          if (t !== T.LOT && t !== T.WATER && world.blockedAt(wx, wz)) ctx.fillStyle = '#2b5a28';   // Bäume
          ctx.fillRect(a * px, b * px, px + 0.5, px + 0.5);
        }
      }
      const toPx = (x, z) => [((x / TILE - ptx + RANGE) / (RANGE * 2)) * S, ((ptz - z / TILE + RANGE) / (RANGE * 2)) * S];
      // Ortsnamen
      if (landmarks) {
        ctx.font = `800 ${Math.round(S * 0.09)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        for (const l of landmarks) {
          let [lx, ly] = toPx(l.x * TILE, l.z * TILE);
          // nicht über den eigenen Pfeil schreiben: Name dann oberhalb der Mitte
          if (Math.abs(lx - S / 2) < S * 0.32 && Math.abs(ly - S / 2) < S * 0.1) ly = S / 2 - S * 0.12;
          if (lx < -40 || lx > S + 40 || ly < 8 || ly > S - 4) continue;
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(29,36,51,.85)'; ctx.strokeText(l.name, lx, ly);
          ctx.fillStyle = '#fff'; ctx.fillText(l.name, lx, ly);
        }
      }
      // Verfolger
      for (const c of cops) {
        if (c.dead) continue;
        const [cx, cy] = toPx(c.x, c.z);
        if (cx < 0 || cy < 0 || cx > S || cy > S) continue;
        ctx.fillStyle = '#ff3b3b'; ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, S * 0.028, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // Spieler: Pfeil in Fahrtrichtung
      const a = player.yaw;
      ctx.save();
      ctx.translate(S / 2, S / 2);
      ctx.rotate(a + Math.PI);                      // yaw 0 = Norden (+z) → oben, yaw +90° = Osten → rechts
      ctx.fillStyle = '#ffc93c'; ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 2;
      const r = S * 0.06;
      ctx.beginPath(); ctx.moveTo(0, r * 1.3); ctx.lineTo(r, -r); ctx.lineTo(0, -r * 0.4); ctx.lineTo(-r, -r); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    },
  };
}
