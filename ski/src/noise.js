// Deterministisches Rauschen für das Gelände (gleiche Welt bei jedem Start).
export function hash1(n) {
  n = Math.imul(n | 0, 0x27d4eb2d); n ^= n >>> 15; n = Math.imul(n, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
export const hash2 = (x, y) => hash1(Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663));
export const sm = (t) => t * t * (3 - 2 * t);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function vnoise1(x) { const i = Math.floor(x), f = x - i; return lerp(hash1(i), hash1(i + 1), sm(f)); }
export function vnoise2(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), fx), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), fx), fy);
}
export function fbm1(x, o = 3) { let a = 0, s = 0, w = 1, f = 1; for (let k = 0; k < o; k++) { a += vnoise1(x * f + k * 17.3) * w; s += w; w *= 0.5; f *= 2; } return a / s; }
export function fbm2(x, y, o = 3) { let a = 0, s = 0, w = 1, f = 1; for (let k = 0; k < o; k++) { a += vnoise2(x * f + k * 17.3, y * f - k * 9.1) * w; s += w; w *= 0.5; f *= 2; } return a / s; }
