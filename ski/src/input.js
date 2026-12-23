// Steuerung.
// Ski (ein Finger): ziehen = lenken, halten = Hocke, hoch wischen = springen, runter ziehen = bremsen, in der Luft ziehen = drehen/Salto.
// Snowboard (einfach, ein Finger reicht):
//   Fahren:  automatisch bergab · Finger nach links/rechts ziehen = carven (links ist immer links)
//            · kurz und schnell nach unten wischen = Ollie · Schanzen springen von selbst
//   Luft:    seitlich wischen = Drehung in diese Richtung · hoch wischen = Frontflip · runter wischen = Backflip
//            · Finger still halten = Drehung bremsen · nichts tun = Landung wird automatisch sauber
// Tastatur: Pfeile/WASD (in der Luft: drehen/Salto), Leertaste = Ollie.
const clamp = (v, a = -1, b = 1) => (v < a ? a : v > b ? b : v);

export function createInput(el) {
  const st = { mode: 'ski', steer: 0, flip: 0, tuck: false, brake: false, jump: false, active: false, carve: 0, spinImp: 0, flipImp: 0, hold: false, fingers: 0 };
  const touches = new Map(); let keys = new Set();
  const W = () => el.clientWidth, H = () => el.clientHeight, U = () => Math.min(W(), H()) * 0.12;
  let airborne = false, lastOllie = 0, ignoreUntil = 0, steerId = null;
  el.addEventListener('pointerdown', (e) => {
    const now = performance.now();
    touches.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t0: now, lt: now, vy: 0, still: 0, hist: [[now, e.clientY]] });
    if (steerId == null || !touches.has(steerId)) steerId = e.pointerId;   // der erste Finger lenkt
    st.active = true;
  });
  el.addEventListener('pointermove', (e) => {
    const t = touches.get(e.pointerId); if (!t) return;
    const now = performance.now(), dt = Math.max(1, now - t.lt) / 1000;
    t.vy = t.vy * 0.4 + ((e.clientY - t.y) / dt) * 0.6;
    t.x = e.clientX; t.y = e.clientY; t.lt = now; t.hist.push([now, t.y]); while (t.hist.length > 1 && now - t.hist[0][0] > 160) t.hist.shift();
    // Ollie: kurzer, schneller Wisch nach unten (zum Spieler hin)
    if (st.mode === 'board' && !airborne && now - lastOllie > 400) {
      const drop = t.y - t.hist[0][1];
      if (drop > U() * 0.45 && t.vy > U() * 4.5) {
        lastOllie = now; ignoreUntil = now + 160; st.jump = clamp(t.vy / (U() * 14), 0.7, 1.3); t.hist = [[now, t.y]];
        t.y0 = t.y;   // Lenkung bleibt, wo sie war (nur waagerecht zählt)
      }
    }
  });
  const up = (e) => {
    const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId);
    if (e.pointerId === steerId) { steerId = touches.size ? [...touches.keys()][0] : null; if (steerId != null) { const n = touches.get(steerId); n.x0 = n.x - (t.x - t.x0); } }
    if (st.mode === 'board') return;
    const dy = t.y - t.y0, dt = performance.now() - t.t0;
    if (dy < -H() * 0.07 && dt < 380 && Math.abs(t.x - t.x0) < Math.abs(dy) * 1.2) st.jump = true;
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'Space') { st.jump = st.mode === 'board' ? 1 : true; e.preventDefault(); } });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys = new Set(); touches.clear(); steerId = null; });
  // kein Zoomen/Scrollen im Browser
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || e.target === el) e.preventDefault(); }, { passive: false });

  st.update = function (air, dt = 1 / 60) {
    const k = (a, b) => keys.has(a) || keys.has(b);
    if (st.mode !== 'board') {
      let steer = 0, flip = 0, tuck = false, brake = false;
      if (k('ArrowLeft', 'KeyA')) steer -= 1; if (k('ArrowRight', 'KeyD')) steer += 1;
      if (k('ArrowUp', 'KeyW')) { tuck = true; flip -= 1; } if (k('ArrowDown', 'KeyS')) { brake = true; flip += 1; }
      if (touches.size) {
        const [t] = touches.values(), dx = (t.x - t.x0) / (W() * 0.16), dy = (t.y - t.y0) / (H() * 0.14);
        steer += clamp(dx);
        if (air) flip += clamp(dy); else { if (dy > 0.55) brake = true; else if (Math.abs(dx) < 0.45 || touches.size > 1) tuck = true; }
      }
      st.steer = clamp(steer); st.flip = clamp(flip); st.tuck = tuck && !brake; st.brake = brake;
      airborne = air; return;
    }
    // ---- Snowboard
    const u = U(), now = performance.now(); let carve = 0, spinImp = 0, flipImp = 0, moving = 0;
    st.fingers = touches.size;
    const S = steerId != null ? touches.get(steerId) : null;
    if (S) {
      // waagerechter Abstand zum Aufsetzpunkt; kleine tote Zone, weich ansteigende Kurve (nicht überempfindlich)
      const x = (S.x - S.x0) / (u * 1.6), a = Math.max(0, Math.abs(x) - 0.06) / 0.94;
      carve = Math.sign(x) * Math.min(1, a ** 1.25);
      // Finger, der weit weg wandert: Aufsetzpunkt folgt, damit man nie am Rand „hängt“
      const lim = u * 1.6; if (S.x - S.x0 > lim) S.x0 = S.x - lim; else if (S.x0 - S.x > lim) S.x0 = S.x + lim;
    }
    for (const t of touches.values()) {
      const dx = (t.x - t.px) / u, dy = (t.y - t.py) / u; t.px = t.x; t.py = t.y;
      // Faktor 0.4: ein normaler Wisch (etwa ein Drittel Bildschirm) gibt eine ruhige, gut steuerbare Drehung
      if (air && now > ignoreUntil) { spinImp += dx * 0.4; flipImp += dy * 0.4; }
      const m = Math.hypot(dx, dy); moving = Math.max(moving, m); t.still = m < 0.012 ? t.still + dt : 0;
    }
    // Tastatur
    if (k('ArrowLeft', 'KeyA')) { carve = -1; if (air) spinImp -= 1.8 * dt; } if (k('ArrowRight', 'KeyD')) { carve = 1; if (air) spinImp += 1.8 * dt; }
    if (k('ArrowUp', 'KeyW') && air) flipImp -= 1.8 * dt; if (k('ArrowDown', 'KeyS') && air) flipImp += 1.8 * dt;
    // Finger liegt still (oder Taste los, aber Finger drauf) = Drehung bremsen
    st.hold = touches.size > 0 && [...touches.values()].every((t) => t.still > 0.08);
    st.carve = clamp(carve); st.spinImp = spinImp; st.flipImp = flipImp;
    st.steer = st.carve; st.brake = false; st.tuck = false; st.flip = 0;
    airborne = air;
  };
  /** Fingerpunkt (dezent) und Aufsetzpunkt des Lenkfingers */
  st.dots = function (layer) {
    if (!layer) return;
    const S = st.mode === 'board' && steerId != null ? touches.get(steerId) : null;
    layer.innerHTML = S ? `<b style="transform:translate(${S.x0}px,${S.y}px)"></b><i style="transform:translate(${S.x}px,${S.y}px)"></i>` : '';
  };
  st.reset = () => { touches.clear(); steerId = null; st.jump = false; st.spinImp = 0; st.flipImp = 0; st.carve = 0; st.hold = false; };
  return st;
}
