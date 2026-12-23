// Steuerung: Finger ziehen = lenken (in der Luft drehen), hoch wischen = springen, nach unten ziehen = bremsen,
// Finger halten = in die Hocke (schneller). In der Luft: hoch/runter ziehen = Salto. Tastatur: Pfeile/WASD, Leertaste.
export function createInput(el) {
  const st = { steer: 0, flip: 0, tuck: false, brake: false, jump: false, active: false };
  const touches = new Map(); let keys = new Set();
  const W = () => el.clientWidth, H = () => el.clientHeight;
  el.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), ly: e.clientY, lt: performance.now() }); st.active = true; });
  el.addEventListener('pointermove', (e) => { const t = touches.get(e.pointerId); if (!t) return; t.x = e.clientX; t.y = e.clientY; const now = performance.now(); if (now - t.lt > 60) { t.ly = t.y; t.lt = now; } });
  const up = (e) => {
    const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId);
    const dy = t.y - t.y0, dt = performance.now() - t.t0;
    if (dy < -H() * 0.07 && dt < 380 && Math.abs(t.x - t.x0) < Math.abs(dy) * 1.2) st.jump = true;
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'Space') { st.jump = true; e.preventDefault(); } });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys = new Set(); touches.clear(); });
  st.update = function (airborne) {
    let steer = 0, flip = 0, tuck = false, brake = false;
    const k = (a, b) => keys.has(a) || keys.has(b);
    if (k('ArrowLeft', 'KeyA')) steer -= 1; if (k('ArrowRight', 'KeyD')) steer += 1;
    if (k('ArrowUp', 'KeyW')) { tuck = true; flip -= 1; } if (k('ArrowDown', 'KeyS')) { brake = true; flip += 1; }
    if (touches.size) {
      const [t] = touches.values(), dx = (t.x - t.x0) / (W() * 0.16), dy = (t.y - t.y0) / (H() * 0.14);
      steer += Math.max(-1, Math.min(1, dx));
      if (airborne) flip += Math.max(-1, Math.min(1, dy));
      else { if (dy > 0.55) brake = true; else if (Math.abs(dx) < 0.45 || touches.size > 1) tuck = true; }
    }
    st.steer = Math.max(-1, Math.min(1, steer)); st.flip = Math.max(-1, Math.min(1, flip)); st.tuck = tuck && !brake; st.brake = brake;
  };
  st.reset = () => { touches.clear(); st.jump = false; };
  return st;
}
