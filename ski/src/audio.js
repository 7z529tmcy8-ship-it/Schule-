// Töne selbst erzeugt: Fahrtwind, Kanten-Rauschen, Landung, Sturz, Tor, Trick.
export function createAudio() {
  let ac = null, wind, windF, carve, carveF, master, echo, echoG, rumble, rumbleF, eng = null;
  function init() {
    if (ac) return; ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.5 + b * 2; }
    const src = (f) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random()); return s; };
    windF = ac.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 400; wind = ac.createGain(); wind.gain.value = 0; src().connect(windF).connect(wind).connect(master);
    carveF = ac.createBiquadFilter(); carveF.type = 'bandpass'; carveF.frequency.value = 2600; carveF.Q.value = 0.8; carve = ac.createGain(); carve.gain.value = 0; src().connect(carveF).connect(carve).connect(master);
    // tiefes Rauschen für Tiefschnee, Hall für die Lawinengalerie
    rumbleF = ac.createBiquadFilter(); rumbleF.type = 'lowpass'; rumbleF.frequency.value = 260; rumble = ac.createGain(); rumble.gain.value = 0; src().connect(rumbleF).connect(rumble).connect(master);
    echo = ac.createDelay(1); echo.delayTime.value = 0.16; echoG = ac.createGain(); echoG.gain.value = 0; const fb = ac.createGain(); fb.gain.value = 0.42;
    carve.connect(echo); wind.connect(echo); echo.connect(fb).connect(echo); echo.connect(echoG).connect(master);
  }
  const env = (node, a, d, peak) => { const t = ac.currentTime; node.gain.setValueAtTime(0, t); node.gain.linearRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function tone(f, d, type = 'sine', v = 0.25, slide = 0) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, ac.currentTime + d); o.connect(g).connect(master); env(g, 0.005, d, v); o.start(); o.stop(ac.currentTime + d + 0.05); }
  function burst(d, f, v) { if (!ac) return; const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = f; const g = ac.createGain(); s.connect(fl).connect(g).connect(master); env(g, 0.005, d, v); s.start(); }
  return {
    init, get ready() { return !!ac; },
    resume() { ac?.resume?.(); },
    /** surf: 0 Piste, 1 Eis; powder 0..1; hall 0/1 (Galerie) */
    update(speed, slip, air, crash, surf = 0, powder = 0, hall = 0) {
      if (!ac) return; const t = ac.currentTime;
      const w = Math.min(1, speed / 40); wind.gain.setTargetAtTime((0.05 + w * w * 0.55) * (air ? 1.25 : 1) * (crash ? 0.4 : 1), t, 0.1); windF.frequency.setTargetAtTime(300 + speed * 45 + (air ? 500 : 0), t, 0.1);
      // Eis klingt heller und kratziger, Tiefschnee dumpfer und weicher
      carve.gain.setTargetAtTime(air || crash ? 0 : Math.min(0.5, (slip * 0.05 + w * 0.08) * (1 + surf * 0.6) * (1 - powder * 0.55)), t, 0.05); carveF.frequency.setTargetAtTime((1800 + slip * 220) * (1 + surf * 0.8) * (1 - powder * 0.35), t, 0.05);
      rumble.gain.setTargetAtTime(air || crash ? 0 : powder * Math.min(0.5, w * 0.7), t, 0.1);
      echoG.gain.setTargetAtTime(hall ? 0.55 : 0, t, 0.2); windF.frequency.setTargetAtTime((300 + speed * 45 + (air ? 500 : 0)) * (hall ? 0.6 : 1), t, 0.1);
    },
    land(h) { burst(0.25, 500, Math.min(0.9, 0.3 + h * 0.03)); tone(70, 0.25, 'sine', 0.5, 0.5); },
    crash() { burst(0.9, 900, 0.9); tone(110, 0.6, 'square', 0.15, 0.3); },
    gate(ok) { ok ? (tone(988, 0.15, 'sine', 0.22), setTimeout(() => tone(1318, 0.2, 'sine', 0.2), 70)) : tone(220, 0.25, 'sawtooth', 0.12); },
    trick(n) { [523, 659, 784, 1046].slice(0, 2 + Math.min(2, n)).forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.22), i * 70)); },
    jump() { burst(0.12, 1500, 0.25); },
    /** Pfiff von El Silbón: die Tonleiter do-re-mi-fa-sol-la-si aufwärts, gepfiffen (Sinus mit Vibrato, Gleiten zwischen den Tönen,
     *  etwas Atemrauschen) und mit langem Hall. vol = Lautstärke, pan = links/rechts (-1..1). */
    whistle(vol = 0.18, pan = 0) {
      if (!ac) return; const t0 = ac.currentTime + 0.05, N = [0, 2, 4, 5, 7, 9, 11].map((k) => 1175 * 2 ** (k / 12)), D = 0.34;
      const out = ac.createGain(); out.gain.value = vol; const pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
      if (pn) { pn.pan.value = Math.max(-1, Math.min(1, pan)); out.connect(pn).connect(master); } else out.connect(master);
      const dl = ac.createDelay(1); dl.delayTime.value = 0.23; const fb = ac.createGain(); fb.gain.value = 0.38; const wet = ac.createGain(); wet.gain.value = 0.5;
      out.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(pn ?? master);
      const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(); o.type = 'sine';
      lfo.frequency.value = 5.5; lg.gain.value = 14; lfo.connect(lg).connect(o.frequency);
      o.frequency.setValueAtTime(N[0] * 0.94, t0); g.gain.setValueAtTime(0, t0);
      N.forEach((f, i) => {
        const t = t0 + i * D; o.frequency.setTargetAtTime(f, t, 0.025);   // kurzes Gleiten zum nächsten Ton
        g.gain.setTargetAtTime(1, t, 0.03); g.gain.setTargetAtTime(0.35, t + D * 0.72, 0.03);   // jeder Ton leicht abgesetzt
      });
      const end = t0 + N.length * D; o.frequency.setTargetAtTime(N[6] * 1.03, end - 0.1, 0.08); g.gain.setTargetAtTime(0, end, 0.09);
      o.connect(g).connect(out);
      // Atem: gefiltertes Rauschen, das dem Ton folgt
      const nb = ac.createBuffer(1, ac.sampleRate * (end - t0 + 0.6), ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      const ns = ac.createBufferSource(); ns.buffer = nb; const nf = ac.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 6; nf.frequency.value = N[3]; const ng = ac.createGain(); ng.gain.value = 0;
      N.forEach((f, i) => { const t = t0 + i * D; nf.frequency.setTargetAtTime(f, t, 0.03); ng.gain.setTargetAtTime(0.05, t, 0.03); ng.gain.setTargetAtTime(0.015, t + D * 0.72, 0.03); }); ng.gain.setTargetAtTime(0, end, 0.09);
      ns.connect(nf).connect(ng).connect(out);
      o.start(t0); lfo.start(t0); ns.start(t0); o.stop(end + 0.6); lfo.stop(end + 0.6); ns.stop(end + 0.6);
      return end - t0;
    },
    /** Motor (nur Motorrad): zwei Sägezähne, leicht verstimmt, durch einen Tiefpass; Drehzahl aus Tempo und Gas, in der Luft dreht er hoch */
    engine(on, speed = 0, gas = 0, air = false) {
      if (!ac) return; const t = ac.currentTime;
      if (!eng && on) {
        const g = ac.createGain(); g.gain.value = 0; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 2;
        const o1 = ac.createOscillator(), o2 = ac.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square'; o1.connect(f); o2.connect(f); f.connect(g).connect(master); o1.start(); o2.start();
        eng = { g, f, o1, o2 };
      }
      if (!eng) return;
      const rpm = on ? 38 + Math.min(1, speed / 24) * 70 + gas * 28 + (air && gas > 0.5 ? 40 : 0) : 30;
      eng.o1.frequency.setTargetAtTime(rpm, t, 0.08); eng.o2.frequency.setTargetAtTime(rpm * 0.503, t, 0.08);
      eng.f.frequency.setTargetAtTime(500 + gas * 1300 + speed * 20, t, 0.08);
      eng.g.gain.setTargetAtTime(on ? 0.05 + gas * 0.07 : 0, t, 0.12);
    },
    miss() { tone(1400, 0.08, 'sine', 0.12, 0.7); },
  };
}
