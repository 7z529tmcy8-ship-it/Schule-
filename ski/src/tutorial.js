// Kurzes, freiwilliges Tutorial für die Snowboard-Steuerung. Läuft in einer echten Abfahrt, ohne Popups:
// eine kleine Karte oben zeigt den aktuellen Schritt, erfüllte Schritte haken sich selbst ab.
const STEPS = [
  { t: 'Finger nach links ziehen', s: 'Das Board carvt nach links. Losfahren geht von selbst.', ok: (q) => q.in.carve < -0.5 && q.P.speed > 3 && (q.hold += q.dt) > 0.4 },
  { t: '…und nach rechts', s: 'Je weiter du ziehst, desto enger die Kurve.', ok: (q) => q.in.carve > 0.5 && q.P.speed > 3 && (q.hold += q.dt) > 0.4 },
  { t: 'Schanze anfahren', s: 'Gesprungen wird nur über Schanzen und Kanten. Je schneller, desto weiter.', ok: (q) => !q.P.ground && q.P.air > 0.3 },
  { t: 'In der Luft hoch oder runter wischen', s: 'Hoch = Frontflip, runter = Backflip.', ok: (q) => !q.P.ground && Math.abs(q.P.flip) > 1.4 },
  { t: 'In der Luft seitlich wischen', s: 'Drehung in diese Richtung. Finger still halten bremst sie.', ok: (q) => !q.P.ground && Math.abs(q.P.spin) > 2.2 },
  { t: 'Grab: zweiten Finger auflegen', s: 'In der Luft halten. Oben = Nose, unten = Tail, links = Melon, rechts = Indy. Vor der Landung loslassen.', ok: (q) => !q.P.ground && q.P.grab > 0.6 },
  { t: 'Sauber landen', s: 'Ohne Trick landest du automatisch. Mit Trick: rechtzeitig Finger still halten. Knapp daneben? Schnell tippen.', ok: (q) => q.ev.some((e) => e.t === 'land' && e.air > 0.5 && (e.grade === 'sauber' || e.grade === 'perfekt')) },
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
