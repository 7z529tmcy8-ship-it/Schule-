import * as THREE from 'three';
import { BIOME } from '../world/tiles.js';

// Stimmung je Themenwelt: Schneeflocken (Eiswelt), Sandstaub (Wüste), Glühwürmchen (Dschungel).
// Ein einziges Punkt-Objekt um die Kamera herum – sehr günstig zu zeichnen.
const N = 500, BOX = 70, H = 26;

const LOOK = {
  [BIOME.SAVANNA]: { color: 0xfff0b0, size: 0.16, fall: 0.15, drift: 2.5, opacity: 0.45 },
  [BIOME.PRAIRIE]: { color: 0xffffff, size: 0.14, fall: 0.05, drift: 3.5, opacity: 0.5 },   // Pusteblumen-Flaum
  [BIOME.ICE]: { color: 0xffffff, size: 0.35, fall: 3.5, drift: 1.2, opacity: 0.9 },
  [BIOME.DESERT]: { color: 0xe8c48a, size: 0.22, fall: 0.3, drift: 7, opacity: 0.55 },
  [BIOME.CANYON]: { color: 0xd98a5a, size: 0.2, fall: 0.25, drift: 6, opacity: 0.5 },     // roter Staub
  [BIOME.TERRA]: { color: 0xffe2b0, size: 0.13, fall: 0.06, drift: 2.2, opacity: 0.35 },    // warmer Staub in der Luft
  [BIOME.NIGHT]: { color: 0xbcd0ff, size: 0.09, fall: 5.5, drift: 0.6, opacity: 0.5 },       // Nieselregen
  [BIOME.JUNGLE]: { color: 0xd8ff6a, size: 0.28, fall: -0.2, drift: 0.8, opacity: 0.8 },
  [BIOME.MILITARY]: { color: 0xcdd2cc, size: 0.1, fall: 0.08, drift: 2.0, opacity: 0.28 },   // leichter Dunst/Staub
  [BIOME.XMAS]: { color: 0xffffff, size: 0.34, fall: 2.6, drift: 1.6, opacity: 0.95 },       // dichter Schneefall
  [BIOME.HARBOR]: { color: 0xf2f0d8, size: 0.12, fall: 0.14, drift: 3.2, opacity: 0.18 },    // leichter Pollen-/Staubflug im Seewind (klarer Tag)
};

export function createWeather(scene) {
  const pos = new Float32Array(N * 3);
  const seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * BOX;
    pos[i * 3 + 1] = Math.random() * H;
    pos[i * 3 + 2] = (Math.random() - 0.5) * BOX;
    seed[i] = Math.random() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.3, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  let current = null, t = 0;
  const col = new THREE.Color();

  return {
    update(dt, cx, cz, biome) {
      t += dt;
      const look = LOOK[biome];
      // weich ein-/ausblenden
      const targetOpacity = look ? look.opacity : 0;
      mat.opacity += (targetOpacity - mat.opacity) * Math.min(1, dt * 1.5);
      if (look) {
        current = look;
        mat.color.lerp(col.setHex(look.color), Math.min(1, dt * 2));
        mat.size += (look.size - mat.size) * Math.min(1, dt * 2);
      }
      if (mat.opacity < 0.01 || !current) { points.visible = false; return; }
      points.visible = true;
      points.position.set(cx, 0, cz);
      const L = current;
      for (let i = 0; i < N; i++) {
        const k = i * 3;
        pos[k] += (Math.sin(t * 0.7 + seed[i]) * L.drift * 0.3 + L.drift * 0.7) * dt;
        pos[k + 1] -= L.fall * dt * (0.6 + (seed[i] % 1) * 0.8);
        pos[k + 2] += Math.cos(t * 0.5 + seed[i]) * L.drift * 0.3 * dt;
        if (L.fall < 0) pos[k + 1] += Math.sin(t * 2 + seed[i]) * dt * 0.6;   // Glühwürmchen schweben
        // im Kasten um die Kamera halten (Welt "fließt" durch)
        if (pos[k] > BOX / 2) pos[k] -= BOX; else if (pos[k] < -BOX / 2) pos[k] += BOX;
        if (pos[k + 2] > BOX / 2) pos[k + 2] -= BOX; else if (pos[k + 2] < -BOX / 2) pos[k + 2] += BOX;
        if (pos[k + 1] < 0) pos[k + 1] += H; else if (pos[k + 1] > H) pos[k + 1] -= H;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
