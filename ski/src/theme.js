// Aussehen und Texte der Sahara: Licht, Himmel, Farben, Partikel, Namen.

const SAND = {
  id: 'sahara', sand: true,
  // warmer, klarer Nachmittag: Sonne tiefer, lange Schatten
  sun: [0.55, 0.46, -0.7],
  sky: { zen: 0x1565d8, hor: 0xd9e6ee, sunC: 0xfff0d0, ringLo: [0.78, 0.55, 0.40], ringHi: [0.93, 0.78, 0.58] },
  light: { hemiSky: 0x9cc2f0, hemiGround: 0xe8b47a, hemiI: 0.95, sun: 0xffe6c2, sunI: 3.1, exposure: 0.95 },
  fog: [0xe8d9bc, 700, 8500],
  spray: 0xe8c48e, trail: 0x9a6a3a, drift: 0xf0d2a0, driftN: 360,
  diff: { blue: 'Leichte Linie', red: 'Schwere Linie', black: 'Expertenlinie', park: 'Freestyle' },
  top: 'Große Düne', finishMsg: 'Mit dem Jeep wieder hoch', menuPath: 'welle', menuS: [120, 900],
  tag: 'Sahara Surf: von der Riesendüne bis ins Wüstental.',
};
export const THEME = SAND;
