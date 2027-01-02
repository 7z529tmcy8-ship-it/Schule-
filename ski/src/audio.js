// Töne selbst erzeugt: Fahrtwind, Kanten-Rauschen, Landung, Sturz, Tor, Trick.
export function createAudio() {
  let ac = null, wind, windF, carve, carveF, master, echo, echoG, rumble, rumbleF, eng = null;
  function init() {
    if (ac) return; ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); { const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; }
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
  // ---------- Pfeifen: Hall wie in einer Wüstenschlucht (selbst erzeugte Impulsantwort mit frühen Echos von den Felswänden)
  const SCALE = [0, 2, 4, 5, 7, 9, 11, 12].map((k) => 2 ** (k / 12));   // do re mi fa sol la si do
  let rev = null, noise = null;
  function reverb() {
    if (rev) return rev;
    const len = (ac.sampleRate * 2.6) | 0, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) { const q = i / ac.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-q * 2.4) * 0.35 * Math.min(1, q / 0.02); }
      for (const [q, a] of [[0.11, 0.6], [0.27, 0.42], [0.46, 0.28], [0.7, 0.16]]) { const k = ((q + ch * 0.013) * ac.sampleRate) | 0; for (let j = 0; j < 40; j++) d[k + j] += a * (1 - j / 40) * (j % 2 ? -1 : 1); }
    }
    rev = ac.createConvolver(); rev.buffer = ir; rev.connect(master); return rev;
  }
  /** Ausgang für einen Pfiff: Lautstärke, Stereo, Hall-Anteil, Direktanteil, Tiefpass (Luft dämpft Höhen über große Entfernung) */
  function bus(vol, pan, wet, dry, lp) {
    const g = ac.createGain(); g.gain.value = vol; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; g.connect(f);
    const pn = ac.createStereoPanner ? ac.createStereoPanner() : null; let end = f; if (pn) { pn.pan.value = Math.max(-1, Math.min(1, pan)); f.connect(pn); end = pn; }
    const dg = ac.createGain(); dg.gain.value = dry; end.connect(dg).connect(master);
    const wg = ac.createGain(); wg.gain.value = wet; end.connect(wg).connect(reverb());
    setTimeout(() => { try { g.disconnect(); } catch { /* schon weg */ } }, 9000);
    return g;
  }
  /** ein gepfiffener Ton: Sinus (Pfeifen ist fast obertonfrei), Ansatz von unten, spätes Vibrato, Zittern, Atem */
  function wTone(out, f, t, d, o = {}) {
    const os = ac.createOscillator(), g = ac.createGain(); os.type = 'sine';
    os.frequency.setValueAtTime(f * (o.scoop ?? 0.97), t); os.frequency.exponentialRampToValueAtTime(f, t + 0.045 + Math.random() * 0.03);
    if (o.fall) { os.frequency.setValueAtTime(f, t + d * 0.8); os.frequency.exponentialRampToValueAtTime(f * o.fall, t + d + 0.06); }
    const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = 4.6 + Math.random() * 1.3; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * (o.vib ?? 0.008), t + Math.min(d, 0.45)); vib.connect(vg).connect(os.frequency);
    const jit = ac.createOscillator(), jg = ac.createGain(); jit.type = 'triangle'; jit.frequency.value = 1.3 + Math.random() * 1.7; jg.gain.value = f * 0.004; jit.connect(jg).connect(os.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.03); g.gain.setTargetAtTime(0.8, t + 0.05, 0.07); g.gain.setTargetAtTime(0, t + d, 0.03);
    os.connect(g).connect(out);
    // Atem: schmales Rauschen um den Ton (das „Luftige“ am Pfeifen) und ein kurzer Luftstoß beim Anblasen
    const b = o.breath ?? 1, n1 = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain(); n1.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 7;
    ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(0.3 * b, t + 0.03); ng.gain.setTargetAtTime(0.12 * b, t + 0.06, 0.06); ng.gain.setTargetAtTime(0, t + d, 0.03); const bp2 = ac.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = f; bp2.Q.value = 4; n1.connect(bp).connect(bp2).connect(ng).connect(out);
    const n2 = ac.createBufferSource(), hp = ac.createBiquadFilter(), hg = ac.createGain(); n2.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 3500;
    hg.gain.setValueAtTime(0, t); hg.gain.linearRampToValueAtTime(0.05 * b, t + 0.012); hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); n2.connect(hp).connect(hg).connect(out);
    const end = t + d + 0.25; for (const x of [os, vib, jit]) { x.start(t); x.stop(end); } n1.start(t, Math.random()); n1.stop(end); n2.start(t, Math.random()); n2.stop(t + 0.12);
  }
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
    /** Pfiff von El Silbón, wie ein Mensch pfeift: die Tonleiter do-re-mi-fa-sol-la-si aufwärts, jeder Ton kurz angeblasen
     *  (setzt etwas zu tief an und gleitet hoch), Vibrato setzt erst nach einem Moment ein, leichtes Zittern in der Tonhöhe,
     *  Atemrauschen, ungleichmäßiges Tempo mit Pausen, der letzte Ton lang und am Ende abfallend.
     *  Sage: laut gehört ist er weit weg (viel Hall, dumpfer), leise gehört ist er ganz nah (trocken, man hört den Atem).
     *  o = { near: true/false, vol, pan }. Gibt die Dauer in Sekunden zurück. */
    whistle(o = {}) {
      if (!ac) return 0; if (typeof o === 'number') o = { vol: o, pan: arguments[1] ?? 0 };
      const near = !!o.near, t0 = ac.currentTime + 0.05, base = 1046 * 2 ** ((Math.random() - 0.5) * 0.12);
      const out = bus(near ? (o.vol ?? 0.07) : (o.vol ?? 0.2), o.pan ?? 0, near ? 0.12 : 0.9, near ? 1 : 0.45, near ? 7000 : 2600);
      let t = t0;
      SCALE.slice(0, 7).forEach((k, i) => {
        const last = i === 6, d = last ? 1.0 + Math.random() * 0.3 : 0.26 + Math.random() * 0.1 + (i === 3 ? 0.08 : 0);
        wTone(out, base * k, t, d, { vib: last ? 0.016 : 0.009, breath: near ? 1.6 : 0.9, fall: last ? 0.88 : 0, scoop: i === 0 ? 0.94 : 0.97 });
        t += d + (near ? 0.2 : 0.14) + Math.random() * 0.12;   // Pause zum Luftholen
      });
      return t - t0;
    },
    /** einzelner gepfiffener Ton der Tonleiter (Knochen eingesammelt): i = Stufe 0..7 */
    note(i = 0) {
      if (!ac) return; const t = ac.currentTime + 0.01, out = bus(0.16, 0, 0.35, 0.9, 6000), f = 1046 * SCALE[((i % 8) + 8) % 8];
      wTone(out, f, t, 0.24, { vib: 0.006, breath: 0.8, scoop: 0.96 });
      tone(f * 3, 0.18, 'sine', 0.025);   // kleiner Glanz obendrauf
    },
    /** goldener Schädel: die ganze Tonleiter schnell hinauf, oben lang gehalten */
    run() {
      if (!ac) return; const t0 = ac.currentTime + 0.02, out = bus(0.18, 0, 0.6, 0.8, 6000);
      SCALE.forEach((k, i) => wTone(out, 1046 * k, t0 + i * 0.085, i === 7 ? 0.9 : 0.08, { vib: i === 7 ? 0.016 : 0, breath: 0.7, scoop: 0.985, fall: i === 7 ? 0.9 : 0 }));
    },
    /** kurzer Pfiff bei einem großen Sprung (Belohnung): von sol hinauf zum hohen do */
    jumpWhistle() {
      if (!ac) return; const t = ac.currentTime + 0.01, out = bus(0.11, 0, 0.5, 0.8, 6000);
      wTone(out, 1046 * SCALE[4], t, 0.12, { breath: 0.8, scoop: 0.95 }); wTone(out, 1046 * SCALE[7], t + 0.16, 0.42, { vib: 0.014, breath: 0.8, scoop: 0.9, fall: 0.9 });
    },
    /** Kamelglocke (Karawane): unharmonische Teiltöne, schnell abklingend; vol schon nach Entfernung */
    bell(vol = 0.1, pan = 0) {
      if (!ac || vol < 0.004) return; const t = ac.currentTime, out = bus(vol, pan, 0.3, 1, 5000);
      for (const [r, a, d] of [[1, 1, 0.9], [2.76, 0.5, 0.5], [5.4, 0.25, 0.25]]) { const os = ac.createOscillator(), g = ac.createGain(); os.frequency.value = 560 * r * (0.98 + Math.random() * 0.04); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d); os.connect(g).connect(out); os.start(t); os.stop(t + d + 0.05); }
    },
    /** Jubel der Leute am Zeltlager: Stimmengewirr aus gefiltertem Rauschen, das an- und abschwillt */
    cheer(vol = 0.12) {
      if (!ac) return; const t = ac.currentTime, d = 1.4, s = ac.createBufferSource(); s.buffer = noise;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.9; const g = ac.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.12); for (let k = 1; k < 7; k++) g.gain.linearRampToValueAtTime(vol * (0.55 + Math.random() * 0.45), t + k * 0.18); g.gain.linearRampToValueAtTime(0, t + d);
      f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1400, t + 0.3); f.frequency.linearRampToValueAtTime(1000, t + d);
      s.connect(f).connect(g).connect(bus(1, 0, 0.3, 1, 8000)); s.start(t, Math.random()); s.stop(t + d + 0.05);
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
    // ---------- Geisterjagd: Schuss, Echo, Verschluss, Nachladen, Einschlag, Atem
    /** Schuss: Knall (Rauschen), tiefer Druck (Sinus), Hall von den Dünen; leise Waffe nur ein dumpfes „Plopp“ und Klacken */
    shot(loud = 1) {
      if (!ac || !noise) return; const t = ac.currentTime, quiet = loud < 0.5;
      const out = bus(quiet ? 0.35 : Math.min(1, 0.5 + loud * 0.3), 0, quiet ? 0.12 : 0.9, 1, quiet ? 2400 : 9000);
      const n = ac.createBufferSource(); n.buffer = noise; const f = ac.createBiquadFilter(); f.type = quiet ? 'bandpass' : 'lowpass'; f.frequency.setValueAtTime(quiet ? 900 : 7000, t); f.frequency.exponentialRampToValueAtTime(quiet ? 500 : 600, t + 0.25);
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.002); g.gain.exponentialRampToValueAtTime(0.001, t + (quiet ? 0.09 : 0.5));
      n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + 0.6);
      const o = ac.createOscillator(), og = ac.createGain(); o.frequency.setValueAtTime(quiet ? 160 : 90 / Math.sqrt(loud), t); o.frequency.exponentialRampToValueAtTime(35, t + 0.3);
      og.gain.setValueAtTime(quiet ? 0.25 : 0.9, t); og.gain.exponentialRampToValueAtTime(0.001, t + (quiet ? 0.08 : 0.35)); o.connect(og).connect(out); o.start(t); o.stop(t + 0.4);
      if (quiet) tone(2600, 0.03, 'square', 0.04, 0.5);
      else for (const [d, v] of [[0.38, 0.22], [0.95, 0.12], [1.7, 0.06]]) { const e = ac.createBufferSource(); e.buffer = noise; const ef = ac.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 900 - d * 300; const eg = ac.createGain(); eg.gain.setValueAtTime(0, t + d); eg.gain.linearRampToValueAtTime(v * loud, t + d + 0.02); eg.gain.exponentialRampToValueAtTime(0.001, t + d + 0.5); e.connect(ef).connect(eg).connect(out); e.start(t + d, Math.random()); e.stop(t + d + 0.6); }
    },
    /** Maschinenpistole: kurzer trockener Knall je Schuss, nur ab und zu ein Nachhall (spart Rechenzeit bei 15 Schuss pro Sekunde) */
    smg(echo = false) {
      if (!ac || !noise) return; const t = ac.currentTime, out = bus(0.5, 0, echo ? 0.6 : 0.2, 1, 8000);
      const n = ac.createBufferSource(); n.buffer = noise; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200 + Math.random() * 600; f.Q.value = 0.6;
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.002); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + 0.1);
      const o = ac.createOscillator(), og = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.08); og.gain.setValueAtTime(0.5, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.09); o.connect(og).connect(out); o.start(t); o.stop(t + 0.1);
      if (echo) { const e = ac.createBufferSource(); e.buffer = noise; const ef = ac.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 700; const eg = ac.createGain(); eg.gain.setValueAtTime(0, t + 0.3); eg.gain.linearRampToValueAtTime(0.18, t + 0.33); eg.gain.exponentialRampToValueAtTime(0.001, t + 0.9); e.connect(ef).connect(eg).connect(out); e.start(t + 0.3, Math.random()); e.stop(t + 1); }
    },
    /** Treffer an einem Geist: heller Funke */
    ping(v = 0.08) { tone(1500 + Math.random() * 300, 0.05, 'triangle', v, 0.6); },
    /** Verschluss: hoch, zurück (Hülse fliegt), vor, runter: vier metallische Klicks */
    bolt(big = false) {
      if (!ac) return;
      [[0, 2400, 0.08], [0.16, 1500, 0.1], [0.36, 1800, 0.1], [0.52, 2800, 0.07]].forEach(([d, f, v]) => setTimeout(() => { burst(0.035, f * (big ? 0.7 : 1), v); tone(f * 1.6, 0.02, 'square', 0.02, 0.6); }, d * 1000));
      setTimeout(() => tone(4200, 0.05, 'sine', 0.03, 0.8), 420);   // Hülse klingelt im Sand
    },
    reload() { if (!ac) return; [[0, 700, 0.12], [0.5, 1100, 0.1], [1.2, 900, 0.14], [1.4, 2200, 0.08]].forEach(([d, f, v]) => setTimeout(() => burst(0.05, f, v), d * 1000)); },
    /** Einschlag in der Ferne, kommt erst nach Flugzeit plus Schallweg an */
    impact(delay = 0, kind = 'sand', vol = 0.2) {
      if (!ac) return; setTimeout(() => {
        if (kind === 'hit') { burst(0.12, 1800, vol * 1.2); tone(220, 0.25, 'triangle', vol * 0.6, 0.5); }
        else if (kind === 'rock') { burst(0.05, 5000, vol); tone(1900, 0.18, 'sine', vol * 0.25, 0.4); }
        else burst(0.09, 700, vol);
      }, delay * 1000);
    },
    /** Er lacht dich aus: drei schnelle Pfeiftöne abwärts */
    laugh(o = {}) {
      if (!ac || !noise) return; const t = ac.currentTime + 0.05, far = !o.near, out = bus(o.vol ?? (far ? 0.12 : 0.05), o.pan ?? 0, far ? 0.8 : 0.1, far ? 0.6 : 1, far ? 3000 : 7000), f0 = 1050 * 2;
      [[4, 0, 0.13], [2, 0.16, 0.13], [0, 0.32, 0.32]].forEach(([k, d, len]) => wTone(out, f0 * SCALE[k], t + d, len, { scoop: 1.03, fall: k === 0 ? 0.8 : 0, breath: 1.3 }));
    },
    /** Atem anhalten und wieder ausatmen; Herzschlag, wenn die Luft knapp wird */
    breath(inhale = true) { if (!ac || !noise) return; const t = ac.currentTime, n = ac.createBufferSource(); n.buffer = noise; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = inhale ? 1200 : 700; f.Q.value = 0.7; const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + (inhale ? 0.25 : 0.1)); g.gain.linearRampToValueAtTime(0, t + (inhale ? 0.45 : 0.6)); n.connect(f).connect(g).connect(master); n.start(t, Math.random()); n.stop(t + 0.7); },
    heart(v = 0.15) { tone(55, 0.12, 'sine', v, 0.7); setTimeout(() => tone(50, 0.1, 'sine', v * 0.7, 0.7), 170); },
    scope(on) { tone(on ? 900 : 700, 0.04, 'triangle', 0.03, on ? 1.4 : 0.7); },
  };
}
