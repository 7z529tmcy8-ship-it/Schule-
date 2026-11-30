// Kleine Soundeffekte, komplett mit der Web Audio API erzeugt (keine Sounddateien).
// Der AudioContext startet erst beim ersten Tippen (Vorgabe von iOS).
let ctx = null, master = null, enabled = true;

function ac() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', vol = 0.3, slide = null, delay = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.3, freq = 1200, q = 0.8, type = 'bandpass', delay = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf;
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export const sfx = {
  setEnabled(v) { enabled = v; },
  unlock() { ac(); },
  click() { tone(660, 0.06, { type: 'square', vol: 0.08 }); },
  thud() { tone(140, 0.22, { vol: 0.5, slide: 45 }); noise(0.15, { vol: 0.25, freq: 300 }); },
  crack(n = 0) {
    noise(0.12, { vol: 0.35, freq: 2500 + n * 900, type: 'highpass' });
    tone(320 + n * 140, 0.12, { type: 'triangle', vol: 0.18, slide: 600 + n * 200 });
  },
  whoosh() { noise(0.5, { vol: 0.25, freq: 900, q: 0.4 }); tone(200, 0.5, { vol: 0.12, slide: 1200 }); },
  burst() {
    noise(0.7, { vol: 0.5, freq: 600, q: 0.3, type: 'lowpass' });
    tone(90, 0.5, { vol: 0.45, slide: 40 });
    tone(400, 0.35, { type: 'sawtooth', vol: 0.08, slide: 1600 });
  },
  // Fanfare: je seltener, desto länger und höher
  fanfare(level = 0) {
    const scales = [[523, 659, 784], [523, 659, 784, 1047], [587, 740, 880, 1175, 1480], [523, 659, 784, 1047, 1319, 1568, 2093]];
    const notes = scales[Math.min(level, 3)];
    notes.forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.22, delay: i * 0.09 }));
    const last = notes.length * 0.09;
    notes.slice(-3).forEach(f => tone(f, 0.9, { type: 'triangle', vol: 0.12, delay: last }));
    if (level >= 3) for (let k = 0; k < 6; k++) tone(2400 + Math.random() * 1600, 0.12, { vol: 0.06, delay: last + 0.1 + k * 0.08 });
  },
  // ansteigender Ton, während die Kiste kurz vor dem Aufplatzen zittert
  riser(dur = 1) {
    tone(180, dur, { type: 'sawtooth', vol: 0.07, slide: 900 });
    tone(360, dur, { type: 'triangle', vol: 0.1, slide: 1800 });
    noise(dur, { vol: 0.12, freq: 1800, q: 0.6 });
  },
  // tiefer Aufschlag, wenn das Auto auf dem Podest landet
  land() { tone(110, 0.3, { vol: 0.5, slide: 50 }); noise(0.2, { vol: 0.3, freq: 500, type: 'lowpass' }); tone(880, 0.15, { type: 'triangle', vol: 0.08, delay: 0.03 }); },
  // Turbo-Streifen: kräftiges Aufheulen
  boost() { tone(220, 0.5, { type: 'sawtooth', vol: 0.1, slide: 880 }); noise(0.45, { vol: 0.25, freq: 1500, q: 0.5 }); tone(440, 0.3, { type: 'triangle', vol: 0.1, slide: 1320, delay: 0.05 }); },
  // Eis bricht: Krachen und Platschen
  splash() { noise(0.25, { vol: 0.4, freq: 2200, type: 'highpass' }); noise(0.8, { vol: 0.45, freq: 500, q: 0.4, type: 'lowpass', delay: 0.08 }); tone(120, 0.5, { vol: 0.3, slide: 50, delay: 0.08 }); },
  // Holzbohle der Hängebrücke unter den Reifen
  plank() { noise(0.05, { vol: 0.18, freq: 500, q: 1.2 }); tone(150, 0.06, { type: 'triangle', vol: 0.08, slide: 110 }); },
  coin() { tone(1320, 0.07, { type: 'square', vol: 0.07 }); tone(1760, 0.12, { type: 'square', vol: 0.07, delay: 0.06 }); },
};
