// Steuerung.
// Ski (ein Finger): ziehen = lenken, halten = Hocke, hoch wischen = springen, runter ziehen = bremsen, in der Luft ziehen = drehen/Salto.
// Snowboard (zwei Finger = vordere und hintere Bindung, relative Bewegung):
//   Boden: beide seitlich = carven · gegeneinander seitlich = Board querstellen/bremsen · beide leicht runter = Hocke (lädt den Ollie)
//          · beide kurz hoch schnippen = Ollie
//   Luft:  beide nach vorne (hoch) = Frontflip · nach hinten (runter) = Backflip · gegeneinander = Spin
//          · Stärke/Tempo der Bewegung = Drehimpuls · zurück zur Mitte = Drehung abbremsen
// Tastatur: Pfeile/WASD, Q/E querstellen, Leertaste springen.
const clamp = (v, a = -1, b = 1) => (v < a ? a : v > b ? b : v);

export function createInput(el) {
  const st = {
    mode: 'ski', steer: 0, flip: 0, tuck: false, brake: false, jump: false, active: false,
    carve: 0, skid: 0, crouch: 0, spinImp: 0, flipImp: 0, neutral: true, fingers: 0,
  };
  const touches = new Map(); let keys = new Set();
  const W = () => el.clientWidth, H = () => el.clientHeight, U = () => Math.min(W(), H()) * 0.11;   // Fingerweg für vollen Ausschlag
  let pair = null, lastOllie = 0, airborne = false, ignoreUntil = 0;
  const roles = () => {
    const list = [...touches.values()];
    if (list.length < 2) { pair = null; for (const t of list) { t.x0 = t.x; t.y0 = t.y; } return; }
    const [a, b] = list.slice(0, 2), front = a.y <= b.y ? a : b, back = front === a ? b : a;   // obere Hand = vorderer Fuß
    for (const t of [front, back]) { t.nx = t.x; t.ny = t.y; t.px = t.x; t.py = t.y; }      // Neutralstellung
    pair = { front, back };
  };
  el.addEventListener('pointerdown', (e) => {
    const now = performance.now();
    touches.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: now, vx: 0, vy: 0, lt: now, nx: e.clientX, ny: e.clientY, px: e.clientX, py: e.clientY, hist: [[now, e.clientY]] });
    st.active = true; if (st.mode === 'board') roles();
  });
  el.addEventListener('pointermove', (e) => {
    const t = touches.get(e.pointerId); if (!t) return;
    const now = performance.now(), dt = Math.max(1, now - t.lt) / 1000;
    t.vx = t.vx * 0.5 + ((e.clientX - t.x) / dt) * 0.5; t.vy = t.vy * 0.5 + ((e.clientY - t.y) / dt) * 0.5;
    t.x = e.clientX; t.y = e.clientY; t.lt = now; t.hist.push([now, t.y]); while (t.hist.length > 1 && now - t.hist[0][0] > 160) t.hist.shift();
    // Ollie: beide (oder der eine) Finger schnippen kurz nach oben
    if (st.mode === 'board' && !airborne && now - lastOllie > 350) {
      const list = pair ? [pair.front, pair.back] : [...touches.values()].slice(0, 1);
      const rise = list.map((q) => q.hist[0][1] - q.y), sp = list.map((q) => -q.vy);
      if (list.length && rise.every((r) => r > U() * 0.4) && sp.every((v) => v > U() * 3.5)) {
        lastOllie = now; st.jump = clamp(Math.min(...sp) / (U() * 12), 0.6, 1.3); ignoreUntil = now + 140;
        for (const q of list) q.hist = [[now, q.y]];
      }
    }
  });
  const up = (e) => {
    const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId);
    if (st.mode === 'board') { roles(); return; }
    const dy = t.y - t.y0, dt = performance.now() - t.t0;
    if (dy < -H() * 0.07 && dt < 380 && Math.abs(t.x - t.x0) < Math.abs(dy) * 1.2) st.jump = true;
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'Space') { st.jump = st.mode === 'board' ? 1 : true; e.preventDefault(); } });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys = new Set(); touches.clear(); pair = null; });
  // kein Zoomen/Scrollen im Browser
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || e.target === el) e.preventDefault(); }, { passive: false });

  st.update = function (air, dt = 1 / 60) {
    airborne = air;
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
      return;
    }
    // ---- Snowboard: zwei Bindungen
    const u = U(); let carve = 0, skid = 0, crouch = 0, spinImp = 0, flipImp = 0, neutral = true;
    st.fingers = touches.size;
    if (pair) {
      const F = pair.front, B = pair.back;
      const fx = (F.x - F.nx) / u, fy = (F.y - F.ny) / u, bx = (B.x - B.nx) / u, by = (B.y - B.ny) / u;
      carve = clamp((fx + bx) / 2); skid = clamp((fx - bx) / 2); crouch = clamp((fy + by) / 2, 0, 1);
      // Bewegung seit dem letzten Bild = Drehimpuls in der Luft
      const dfx = (F.x - F.px) / u, dfy = (F.y - F.py) / u, dbx = (B.x - B.px) / u, dby = (B.y - B.py) / u;
      flipImp = (dfy + dby) / 2; spinImp = (dfx - dbx) / 2;
      F.px = F.x; F.py = F.y; B.px = B.x; B.py = B.y;
      // direkt nach dem Ollie-Schnipp: die Schnippbewegung ist kein Salto, Neutralstellung neu setzen
      if (performance.now() < ignoreUntil) { flipImp = 0; spinImp = 0; for (const q of [F, B]) { q.nx = q.x; q.ny = q.y; } }
      neutral = Math.hypot(fx, fy) < 0.3 && Math.hypot(bx, by) < 0.3;
      // am Boden wandert die senkrechte Neutralstellung langsam mit (Hände verrutschen nicht dauerhaft)
      if (!air) { const r = Math.min(1, dt * 0.25); for (const t of [F, B]) t.ny += (t.y - t.ny) * r * (t.y < t.ny ? 1 : 0.2); }
    } else if (touches.size === 1) {
      const [t] = touches.values(); carve = clamp((t.x - t.x0) / (u * 1.2));
      spinImp = air ? -(t.x - t.px) / u * 0.6 : 0; flipImp = air ? (t.y - t.py) / u * 0.6 : 0; t.px = t.x; t.py = t.y;
      neutral = Math.abs(t.x - t.x0) < u * 0.3;
    }
    // Tastatur
    if (k('ArrowLeft', 'KeyA')) { carve -= 1; if (air) spinImp -= 2.2 * dt; } if (k('ArrowRight', 'KeyD')) { carve += 1; if (air) spinImp += 2.2 * dt; }
    if (k('KeyQ', 'KeyQ')) skid -= 1; if (k('KeyE', 'KeyE')) skid += 1;
    if (k('ArrowUp', 'KeyW')) { if (air) flipImp -= 2 * dt; } if (k('ArrowDown', 'KeyS')) { if (air) flipImp += 2 * dt; else crouch = 1; }
    if (k('ArrowLeft', 'KeyA') || k('ArrowRight', 'KeyD') || k('ArrowUp', 'KeyW') || k('ArrowDown', 'KeyS')) neutral = false;
    st.carve = clamp(carve); st.skid = clamp(skid); st.crouch = crouch; st.spinImp = spinImp; st.flipImp = flipImp; st.neutral = neutral;
    st.steer = st.carve; st.brake = false; st.tuck = false; st.flip = 0;
  };
  /** Fingerpunkte (dezent): ausgefüllt = Finger, Ring = Neutralstellung */
  st.dots = function (layer) {
    if (!layer) return;
    const list = st.mode === 'board' ? [...touches.values()].slice(0, 2) : [];
    layer.innerHTML = list.map((t) => `<b style="transform:translate(${t.nx}px,${t.ny}px)"></b><i style="transform:translate(${t.x}px,${t.y}px)"></i>`).join('');
  };
  st.reset = () => { touches.clear(); pair = null; st.jump = false; st.spinImp = 0; st.flipImp = 0; st.carve = 0; st.skid = 0; st.crouch = 0; };
  return st;
}
