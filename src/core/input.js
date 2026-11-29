// Touch (linke/rechte Bildschirmhälfte) und Tastatur → Lenken und Bremsen.
const pointers = new Map();          // pointerId → 'L' | 'R'
const keys = new Set();
let override = null;                 // für automatische Tests: { steer, brake }

export function initInput(target) {
  const side = e => (e.clientX < window.innerWidth / 2 ? 'L' : 'R');

  target.addEventListener('pointerdown', e => {
    pointers.set(e.pointerId, side(e));
    target.setPointerCapture?.(e.pointerId);
  });
  target.addEventListener('pointermove', e => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, side(e));   // Finger rutscht auf andere Seite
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

export function readInput() {
  if (override) return { ...override, left: override.steer < 0, right: override.steer > 0 };
  const sides = [...pointers.values()];
  const left = sides.includes('L') || keys.has('ArrowLeft') || keys.has('KeyA');
  const right = sides.includes('R') || keys.has('ArrowRight') || keys.has('KeyD');
  const keyBrake = keys.has('ArrowDown') || keys.has('KeyS') || keys.has('Space');
  const both = left && right;
  return {
    steer: both ? 0 : (right ? 1 : 0) - (left ? 1 : 0),   // −1 = links, +1 = rechts
    brake: keyBrake || both,
    left, right,
  };
}

export const isKey = code => keys.has(code);
export const setInputOverride = o => { override = o; };
