export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

// Weiches Annähern unabhängig von der Bildrate: rate = "wie straff" (1/s)
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

// Kürzeste Winkeldifferenz von a nach b, Ergebnis in −π … +π
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export const lerpAngle = (a, b, t) => a + angleDiff(a, b) * t;
export const DEG = Math.PI / 180;
