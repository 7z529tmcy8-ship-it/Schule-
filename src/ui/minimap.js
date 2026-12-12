import { T, TILE, BIOME } from '../world/tiles.js';
import { CFG } from '../config.js';

// Minikarte: Ausschnitt rund um das Auto, Verfolger als rote Punkte, auf der Stadtkarte die Namen der Orte.
// Sie ist genauso gedreht wie die Spielkamera: "oben" auf der Minikarte = "oben" auf dem Bildschirm.
// (Mit "Norden oben" wäre sie gegenüber dem 3D-Bild verdreht und wirkte gespiegelt.)
const YAW = CFG.camera.yawDeg * Math.PI / 180;
const FX = Math.sin(YAW), FZ = Math.cos(YAW);      // Bildschirm-oben in Weltrichtung
const RX = -Math.cos(YAW), RZ = Math.sin(YAW);     // Bildschirm-rechts in Weltrichtung
const RANGE = 72;       // Kacheln vom Mittelpunkt bis zum Rand (≈ 290 m)
const STEP = 2;         // nur jede 2. Kachel abtasten

const COLORS = {
  [T.ROAD]: '#5b6170', [T.WALK]: '#9aa0a8', [T.PLAZA]: '#d6c9ad', [T.LOT]: '#3a4252', [T.WATER]: '#4f8fd0',
  [T.RAIL]: '#7a7570', [T.SEA]: '#1f63a4', [T.CANYON]: '#6a2f1a', [T.SAND]: '#e8d29a', [T.SNOW]: '#eef4f8', [T.ICE]: '#b8e2f4',
};
const GROUND = { [BIOME.SAVANNA]: '#d2bb64', [BIOME.JUNGLE]: '#3f8f3a', [BIOME.DESERT]: '#ecd096', [BIOME.ICE]: '#eef4f8',
  [BIOME.PRAIRIE]: '#a6c26a', [BIOME.CITY]: '#7fbf5c', [BIOME.FOREST]: '#2f6a2c', [BIOME.CANYON]: '#c4693d', [BIOME.MILITARY]: '#6a8442', [BIOME.XMAS]: '#eef4fb', [BIOME.HARBOR]: '#e8cf92' };

export function createMinimap(canvas) {
  const ctx = canvas.getContext('2d');
  const S = canvas.width;                          // Pixelgröße (quadratisch)
  const cells = (RANGE * 2) / STEP;
  const px = S / cells;
  let timer = 0;

  return {
    // landmarks: [{ name, x, z }] in Kacheln; streets: [{ name, pts }] in Kacheln (nur Stadtkarte)
    update(dt, world, player, cops, landmarks, streets = null, current = null) {
      timer -= dt;
      if (timer > 0) return;
      timer = 0.25;                                 // 4× pro Sekunde reicht
      const ptx = player.x / TILE, ptz = player.z / TILE;
      ctx.clearRect(0, 0, S, S);
      for (let a = 0; a < cells; a++) {
        for (let b = 0; b < cells; b++) {
          const u = (a + 0.5) * STEP - RANGE, v = RANGE - (b + 0.5) * STEP;  // rechts / oben in Kacheln
          const tx = ptx + RX * u + FX * v, tz = ptz + RZ * u + FZ * v;
          const wx = tx * TILE, wz = tz * TILE;
          const t = world.tileAt(wx, wz);
          ctx.fillStyle = t === T.GRASS ? GROUND[world.biomeAt(wx, wz)] : (COLORS[t] ?? '#777');
          if (t !== T.LOT && t !== T.WATER && t !== T.SEA && world.blockedAt(wx, wz)) ctx.fillStyle = '#2b5a28';   // Bäume
          ctx.fillRect(a * px, b * px, px + 0.5, px + 0.5);
        }
      }
      const toPx = (x, z) => {
        const dx = x / TILE - ptx, dz = z / TILE - ptz;
        return [((dx * RX + dz * RZ + RANGE) / (RANGE * 2)) * S, ((RANGE - (dx * FX + dz * FZ)) / (RANGE * 2)) * S];
      };
      const placed = [[S / 2, S / 2, S * 0.1]];        // belegte Stellen: Pfeil, Ortsnamen, Straßennamen
      // Ortsnamen
      if (landmarks) {
        ctx.font = `800 ${Math.round(S * 0.09)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        for (const l of landmarks) {
          let [lx, ly] = toPx(l.x * TILE, l.z * TILE);
          // nicht über den eigenen Pfeil schreiben: Name dann oberhalb der Mitte
          if (Math.abs(lx - S / 2) < S * 0.32 && Math.abs(ly - S / 2) < S * 0.1) ly = S / 2 - S * 0.12;
          const hw = ctx.measureText(l.name).width / 2;                  // ganzer Name muss in den Kreis passen
          if (Math.hypot(lx - hw - S / 2, ly - S / 2) > S / 2 - 4 || Math.hypot(lx + hw - S / 2, ly - S / 2) > S / 2 - 4) continue;
          placed.push([lx, ly - S * 0.03, ctx.measureText(l.name).width / 2]);
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(29,36,51,.85)'; ctx.strokeText(l.name, lx, ly);
          ctx.fillStyle = '#fff'; ctx.fillText(l.name, lx, ly);
        }
      }
      // Straßennamen: jeder Name ein Stück vom Auto entfernt auf seiner Straße (nicht alle in der Mitte),
      // entlang der Straße gedreht und lesbar; Namen, die sich überdecken würden, werden ausgelassen
      if (streets) {
        const fs = Math.round(S * 0.062);
        ctx.font = `700 ${fs}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const want = RANGE * 0.58;                          // Wunsch-Abstand vom Auto (in Kacheln)
        for (const st of streets) {
          if (st.name === current) continue;              // steht schon im Navi-Schild
          const w = ctx.measureText(st.name).width, r = w / 2 + 3;
          let best = null, bscore = Infinity;
          for (let k = 0; k < st.pts.length - 1; k++) {
            const [ax, az] = st.pts[k], [bx, bz] = st.pts[k + 1];
            const [p0x, p0y] = toPx(ax * TILE, az * TILE), [p1x, p1y] = toPx(bx * TILE, bz * TILE);
            let ang = Math.atan2(p1y - p0y, p1x - p0x);
            if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;   // nicht kopfüber
            const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / 3));
            for (let q = 0; q <= n; q++) {
              const x = ax + (bx - ax) * q / n, z = az + (bz - az) * q / n, d = Math.hypot(x - ptx, z - ptz);
              const score = Math.abs(d - want);
              if (score >= bscore) continue;
              const [lx, ly] = toPx(x * TILE, z * TILE);
              // ganzer Name muss in den runden Ausschnitt passen
              const ex = Math.cos(ang) * r, ey = Math.sin(ang) * r, R2 = S / 2 - fs * 0.7;
              if (Math.hypot(lx + ex - S / 2, ly + ey - S / 2) > R2 || Math.hypot(lx - ex - S / 2, ly - ey - S / 2) > R2) continue;
              if (placed.some(([px, py, pr]) => Math.hypot(px - lx, py - ly) < pr + r * 0.6)) continue;   // überdeckt etwas anderes
              bscore = score; best = [lx, ly, ang];
            }
          }
          if (!best) continue;
          const [lx, ly, ang] = best;
          placed.push([lx, ly, r * 0.6]);
          ctx.save(); ctx.translate(lx, ly); ctx.rotate(ang);
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(29,36,51,.9)'; ctx.strokeText(st.name, 0, 0);
          ctx.fillStyle = '#ffe9a8'; ctx.fillText(st.name, 0, 0);
          ctx.restore();
        }
        ctx.textBaseline = 'alphabetic';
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
      const hx = Math.sin(player.yaw), hz = Math.cos(player.yaw);
      const hu = hx * RX + hz * RZ, hv = hx * FX + hz * FZ;   // Fahrtrichtung in Bildschirm-Achsen
      ctx.save();
      ctx.translate(S / 2, S / 2);
      ctx.rotate(Math.atan2(-hu, -hv));             // Pfeilspitze zeigt dorthin, wohin das Auto auf dem Bildschirm fährt
      ctx.fillStyle = '#ffc93c'; ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 2;
      const r = S * 0.06;
      ctx.beginPath(); ctx.moveTo(0, r * 1.3); ctx.lineTo(r, -r); ctx.lineTo(0, -r * 0.4); ctx.lineTo(-r, -r); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    },
  };
}
