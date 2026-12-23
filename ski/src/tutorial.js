// Kurzes, freiwilliges Tutorial für die Zwei-Finger-Steuerung. Läuft in einer echten Abfahrt, ohne Popups:
// eine kleine Karte oben zeigt den aktuellen Schritt, erfüllte Schritte haken sich selbst ab.
const STEPS = [
  { t: 'Zwei Finger auflegen', s: 'Oberer Finger = vorderer Fuß, unterer = hinterer Fuß.', ok: (q) => q.in.fingers >= 2 && (q.hold += q.dt) > 0.5 },
  { t: 'Beide Finger nach links schieben', s: 'Das Board kantet auf und fährt eine Kurve.', ok: (q) => q.in.carve < -0.5 && q.P.speed > 3 && (q.hold += q.dt) > 0.4 },
  { t: '…und nach rechts', s: 'Je weiter du schiebst, desto enger die Kurve.', ok: (q) => q.in.carve > 0.5 && q.P.speed > 3 && (q.hold += q.dt) > 0.4 },
  { t: 'Finger gegeneinander schieben', s: 'Board querstellen – so bremst du.', ok: (q) => Math.abs(q.in.skid) > 0.6 && q.P.speed > 2 && (q.hold += q.dt) > 0.4 },
  { t: 'Beide Finger kurz nach oben schnippen', s: 'Ollie! Vorher leicht nach unten ziehen = mehr Sprungkraft.', ok: (q) => q.ev.some((e) => e.t === 'jump') },
  { t: 'In der Luft nach vorne oder hinten wischen', s: 'Front- oder Backflip. Zur Mitte zurück = Drehung bremsen.', ok: (q) => !q.P.ground && Math.abs(q.P.flip) > 1.4 },
  { t: 'In der Luft gegeneinander schieben', s: 'Spin. Zur Mitte zurück, bevor du landest.', ok: (q) => !q.P.ground && Math.abs(q.P.spin) > 2.2 },
];
export function createTutorial(el, fx) {
  let on = false, i = 0, hold = 0, wait = 0;
  const show = () => {
    if (!on) { el.hidden = true; return; }
    el.hidden = false;
    const S = STEPS[i];
    el.innerHTML = i >= STEPS.length
      ? '<b>Geschafft!</b><span>Jetzt frei fahren – Tricks lassen sich kombinieren.</span>'
      : `<small>${i + 1} / ${STEPS.length}</small><b>${S.t}</b><span>${S.s}</span><div class="tut-dots">${STEPS.map((_, k) => `<i class="${k < i ? 'on' : ''}"></i>`).join('')}</div><button id="tutSkip">Überspringen</button>`;
    el.querySelector('#tutSkip')?.addEventListener('click', (e) => { e.stopPropagation(); stop(); });
  };
  function stop() { on = false; show(); }
  return {
    get on() { return on; },
    start() { on = true; i = 0; hold = 0; wait = 0; show(); },
    stop,
    update(dt, P, input, events) {
      if (!on) return;
      if (wait > 0) { wait -= dt; if (wait <= 0) { i++; hold = 0; show(); if (i >= STEPS.length) setTimeout(stop, 3500); } return; }
      if (i >= STEPS.length) return;
      const q = { P, in: input, ev: events, dt, hold };
      if (!STEPS[i].ok(q)) { hold = q.hold > hold ? q.hold : 0; return; }
      el.classList.remove('done'); void el.offsetWidth; el.classList.add('done'); fx(); wait = 0.7;
    },
  };
}
