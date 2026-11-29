// Touch und Tastatur → Lenken und Bremsen.
// Zwei Touch-Modi: 'stick' (Finger ziehen = Zielrichtung) und 'sides' (linke/rechte Bildschirmhälfte halten).
const pointers = new Map();          // pointerId → { side: 'L' | 'R', x0, y0, x, y }
const keys = new Set();
let override = null;                 // für automatische Tests: { steer, brake }
let mode = 'stick';
export const setControlMode = m => { mode = m; };

export function initInput(target) {
  const side = e => (e.clientX < window.innerWidth / 2 ? 'L' : 'R');

  target.addEventListener('pointerdown', e => {
    pointers.set(e.pointerId, { side: side(e), x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY });
    target.setPointerCapture?.(e.pointerId);
  });
  target.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.side = side(e); p.x = e.clientX; p.y = e.clientY;   // Finger rutscht auf andere Seite / Joystick zieht
  });
  const up = e => pointers.delete(e.pointerId);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => target.addEventListener(t, up));

  window.addEventListener('keydown', e => {
    keys.add(e.code);
    if (e.code.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); pointers.clear(); });

  // Kein Kontextmenü / Doppeltipp-Zoom auf iOS
  target.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
}

// stick: { x0, y0, dx, dy } des ersten Fingers im Joystick-Modus (sonst null); main.js rechnet daraus die Lenkung.
export function readInput() {
  if (override) return { ...override, left: override.steer < 0, right: override.steer > 0, stick: override.stick ?? null };
  const touches = [...pointers.values()];
  const keyLeft = keys.has('ArrowLeft') || keys.has('KeyA'), keyRight = keys.has('ArrowRight') || keys.has('KeyD');
  const keyBrake = keys.has('ArrowDown') || keys.has('KeyS') || keys.has('Space');
  if (mode === 'stick') {
    const f = touches[0];
    return {
      steer: (keyRight ? 1 : 0) - (keyLeft ? 1 : 0),
      brake: keyBrake || touches.length > 1,          // zweiter Finger = bremsen
      left: keyLeft, right: keyRight,
      stick: f ? { x0: f.x0, y0: f.y0, dx: f.x - f.x0, dy: f.y - f.y0 } : null,
    };
  }
  const left = touches.some(p => p.side === 'L') || keyLeft;
  const right = touches.some(p => p.side === 'R') || keyRight;
  const both = left && right;
  return {
    steer: both ? 0 : (right ? 1 : 0) - (left ? 1 : 0),   // −1 = links, +1 = rechts
    brake: keyBrake || both,
    left, right, stick: null,
  };
}

export const isKey = code => keys.has(code);
export const setInputOverride = o => { override = o; };
