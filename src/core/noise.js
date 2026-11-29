import { hash } from './rng.js';

// 2D-Value-Noise: weiche Zufallswerte 0 … 1. Gleicher Seed → gleiches Muster.
const fade = t => t * t * (3 - 2 * t);
const val = (seed, x, z) => hash(seed, x, z) / 4294967296;

export function valueNoise(seed, x, z) {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const fx = fade(x - x0), fz = fade(z - z0);
  const a = val(seed, x0, z0), b = val(seed, x0 + 1, z0);
  const c = val(seed, x0, z0 + 1), d = val(seed, x0 + 1, z0 + 1);
  return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
}

// Mehrere Lagen übereinander (Oktaven) → natürlicher
export function fbm(seed, x, z, octaves = 3) {
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(seed + o * 1013, x * f, z * f) * amp;
    norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}
