import { CFG } from '../config.js';

// Fester Zeitschritt: Physik läuft immer mit 60 Hz, gezeichnet wird so oft der Bildschirm kann.
export function createLoop(update, render) {
  const STEP = CFG.step;
  let acc = 0, last = 0, running = false, paused = false, timeScale = 1;
  let frames = 0, fpsTime = 0, fps = 0;

  function frame(now) {
    if (!running) return;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;   // nach Hängern nicht "springen"
    last = now;

    frames++; fpsTime += dt;
    if (fpsTime >= 0.5) { fps = Math.round(frames / fpsTime); frames = 0; fpsTime = 0; }

    if (!paused) {
      acc += dt * timeScale;
      let steps = 0;
      while (acc >= STEP && steps < CFG.maxSubSteps) { update(STEP); acc -= STEP; steps++; }
      if (steps === CFG.maxSubSteps) acc = 0;
    }
    render(paused ? 1 : acc / STEP, dt);
    requestAnimationFrame(frame);
  }

  return {
    start() { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } },
    pause(p = true) { paused = p; },
    get paused() { return paused; },
    setTimeScale(s) { timeScale = s; },
    get fps() { return fps; },
  };
}
