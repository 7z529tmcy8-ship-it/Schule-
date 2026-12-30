// Steuerung des Sandboards (einfach, ein Finger reicht):
//   Fahren:  automatisch bergab · Finger nach links/rechts ziehen = carven (links ist immer links)
//            · kurz und schnell nach unten wischen = Ollie · Schanzen springen von selbst
//   Luft:    seitlich wischen = Drehung in diese Richtung · hoch wischen = Frontflip · runter wischen = Backflip
//            · Finger still halten = Drehung bremsen · nichts tun = Landung wird automatisch sauber
//            · zweiten Finger auflegen und halten = Grab (oben Nose, unten Tail, links Melon, rechts Indy), vor der Landung loslassen
//   Knapp daneben gelandet: kurz Zeitlupe, dann antippen = retten. Tasten: G/Umschalt = Indy, F = Melon, Q = Nose, E = Tail,
//   Leertaste/Enter = retten.
// Tastatur: Pfeile/WASD (in der Luft: drehen/Salto), Leertaste = Ollie.
// Motorrad: Gas = Pfeil hoch/W bzw. Gas-Knopf, Bremse = Pfeil runter/S bzw. Bremse-Knopf, Trick = Leertaste/Umschalt bzw. Trick-Knopf
//   (am Boden mit Gas: Wheelie, in der Luft: Freihand-Pose). Salto in der Luft nur mit Tasten, die erst in der Luft gedrückt wurden,
//   damit gehaltenes Gas über einer Schanze keinen Salto auslöst.
const clamp = (v, a = -1, b = 1) => (v < a ? a : v > b ? b : v);

export function createInput(el) {
  const st = { mode: 'board', grab: '', tap: 0, steer: 0, flip: 0, tuck: false, brake: false, jump: false, active: false, carve: 0, spinImp: 0, flipImp: 0, hold: false, fingers: 0 };
  const touches = new Map(); let keys = new Set(); const downAt = new Map(), pad = { gas: false, brake: false, trick: false }; let airAt = 0, wasAir = false;
  const W = () => el.clientWidth, H = () => el.clientHeight, U = () => Math.min(W(), H()) * 0.12;
  let ignoreUntil = 0, steerId = null;
  el.addEventListener('pointerdown', (e) => {
    const now = performance.now();
    touches.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t0: now, lt: now, vy: 0, still: 0, hist: [[now, e.clientY]] });
    if (steerId == null || !touches.has(steerId)) steerId = e.pointerId;   // der erste Finger lenkt
    st.active = true; st.tap++;
  });
  el.addEventListener('pointermove', (e) => {
    const t = touches.get(e.pointerId); if (!t) return;
    const now = performance.now(), dt = Math.max(1, now - t.lt) / 1000;
    t.vy = t.vy * 0.4 + ((e.clientY - t.y) / dt) * 0.6;
    t.x = e.clientX; t.y = e.clientY; t.lt = now; t.hist.push([now, t.y]); while (t.hist.length > 1 && now - t.hist[0][0] > 160) t.hist.shift();
    // Kein Springen per Wisch: abheben geht nur über das Gelände (Kicker, Kanten, Wellen) und das eigene Tempo
  });
  const up = (e) => {
    const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId);
    if (e.pointerId === steerId) { steerId = touches.size ? [...touches.keys()][0] : null; if (steerId != null) { const n = touches.get(steerId); n.x0 = n.x - (t.x - t.x0); } }
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  addEventListener('keydown', (e) => { if (!keys.has(e.code)) { downAt.set(e.code, performance.now()); if (e.code === 'Space' || e.code === 'Enter') st.tap++; } keys.add(e.code); if (e.code === 'Space') e.preventDefault(); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys = new Set(); touches.clear(); steerId = null; pad.gas = pad.brake = pad.trick = false; });
  /** Knöpfe für Gas, Bremse und Trick (nur Motorrad, auf Touch-Geräten): halten = aktiv */
  st.bindPad = function (root) {
    if (!root) return;
    for (const b of root.querySelectorAll('[data-pad]')) {
      const k = b.dataset.pad, on = (e) => { e.preventDefault(); pad[k] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch { /* egal */ } }, off = () => { pad[k] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    }
  };
  // kein Zoomen/Scrollen im Browser
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || e.target === el) e.preventDefault(); }, { passive: false });

  st.update = function (air, dt = 1 / 60) {
    const k = (a, b) => keys.has(a) || keys.has(b);
    // ---- Sandboard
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
    const moto = st.mode === 'moto';
    if (air && !wasAir) airAt = now; wasAir = air;
    const fresh = (a, b) => (keys.has(a) && (downAt.get(a) ?? 0) > airAt) || (keys.has(b) && (downAt.get(b) ?? 0) > airAt);
    const fu = moto ? fresh('ArrowUp', 'KeyW') : k('ArrowUp', 'KeyW'), fd = moto ? fresh('ArrowDown', 'KeyS') : k('ArrowDown', 'KeyS');
    if (fu && air) flipImp -= 1.8 * dt; if (fd && air) flipImp += 1.8 * dt;
    st.gas = moto && (k('ArrowUp', 'KeyW') || pad.gas); st.brakeM = moto && !air && (k('ArrowDown', 'KeyS') || pad.brake);
    st.trick = moto && (k('Space', 'ShiftLeft') || keys.has('ShiftRight') || pad.trick);
    // Finger liegt still (oder Taste los, aber Finger drauf) = Drehung bremsen
    st.hold = touches.size > 0 && [...touches.values()].every((t) => t.still > 0.08);
    // Grab (nur Board): ein zweiter Finger, der liegt; seine Lage auf dem Bildschirm wählt den Griff
    st.grab = '';
    if (!moto && air) {
      for (const [id, t] of touches) {
        if (id === steerId) continue;
        const fy = t.y / Math.max(1, H()), fx = t.x / Math.max(1, W());
        st.grab = fy < 0.33 ? 'Nose' : fy > 0.72 ? 'Tail' : fx < 0.5 ? 'Melon' : 'Indy'; break;
      }
      if (keys.has('KeyG') || keys.has('ShiftLeft') || keys.has('ShiftRight')) st.grab = 'Indy';
      if (keys.has('KeyF')) st.grab = 'Melon'; if (keys.has('KeyQ')) st.grab = 'Nose'; if (keys.has('KeyE')) st.grab = 'Tail';
    }
    st.carve = clamp(carve); st.spinImp = spinImp; st.flipImp = flipImp;
    st.steer = st.carve; st.brake = false; st.tuck = false; st.flip = 0;
  };
  /** Fingerpunkt (dezent) und Aufsetzpunkt des Lenkfingers */
  st.dots = function (layer) {
    if (!layer) return;
    const S = steerId != null ? touches.get(steerId) : null;
    layer.innerHTML = S ? `<b style="transform:translate(${S.x0}px,${S.y}px)"></b><i style="transform:translate(${S.x}px,${S.y}px)"></i>` : '';
  };
  st.reset = () => { touches.clear(); steerId = null; st.grab = ''; st.jump = false; st.gas = false; st.brakeM = false; st.trick = false; st.spinImp = 0; st.flipImp = 0; st.carve = 0; st.hold = false; };
  return st;
}
