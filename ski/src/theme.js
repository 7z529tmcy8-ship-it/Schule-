// Aussehen und Texte je Karte: Licht, Himmel, Farben, Partikel, Namen.
import { SAHARA, WELT } from './map.js';

const ALPEN = {
  id: 'alpen', sand: false,
  sun: [0.45, 0.62, -0.64],
  sky: { zen: 0x1552c4, hor: 0xc3dcf6, sunC: 0xfff6e8, ringLo: [0.62, 0.72, 0.86], ringHi: [0.95, 0.97, 1.0] },
  light: { hemiSky: 0x8fb6f0, hemiGround: 0xe4ecf6, hemiI: 0.95, sun: 0xfff4e6, sunI: 2.7, exposure: 1.0 },
  fog: [0xc3dcf6, 300, 4300],
  spray: 0xffffff, trail: 0x8ea6c8, drift: 0xffffff, driftN: 220, flakes: 450,
  diff: { blue: 'Blaue Piste', red: 'Rote Piste', black: 'Schwarze Piste', park: 'Snowpark' },
  top: 'Gipfel', finishMsg: 'Mit der Gondel wieder hoch', menuPath: 'panorama', menuS: [60, 900],
  tag: 'Vom Gipfel ins Tal. Pisten, Snowpark, Tiefschnee.',
};
const SAND = {
  id: 'sahara', sand: true,
  // warmer, klarer Nachmittag: Sonne tiefer, lange Schatten
  sun: [0.58, 0.34, -0.74],
  sky: { zen: 0x1d7ae6, hor: 0xf4e2c0, sunC: 0xffe2b0, ringLo: [0.78, 0.55, 0.40], ringHi: [0.93, 0.78, 0.58] },
  light: { hemiSky: 0xa9c6ec, hemiGround: 0xe6c08a, hemiI: 0.85, sun: 0xffe1b8, sunI: 3.0, exposure: 0.95 },
  fog: [0xf0d9b2, 260, 4000],
  spray: 0xe2bc82, trail: 0xa87a45, drift: 0xf0d2a0, driftN: 360, flakes: 0,
  diff: { blue: 'Leichte Linie', red: 'Schwere Linie', black: 'Expertenlinie', park: 'Freestyle' },
  top: 'Große Düne', finishMsg: 'Mit dem Jeep wieder hoch', menuPath: 'welle', menuS: [120, 900],
  tag: 'Sahara Surf: von der Riesendüne bis ins Wüstental.',
};
// Open World: sonniger Wintertag – tiefblauer Himmel, heller Schnee, kühle bläuliche Schatten, klare Fernsicht
const WELTT = {
  id: 'welt', sand: false,
  sun: [0.56, 0.4, -0.72],
  sky: { zen: 0x3a74d0, hor: 0xd2e3f6, sunC: 0xfff1dc, ringLo: [0.62, 0.7, 0.84], ringHi: [0.94, 0.96, 1.0] },
  light: { hemiSky: 0x8aaae6, hemiGround: 0xd9e2f2, hemiI: 0.84, sun: 0xffefd8, sunI: 3.25, exposure: 1.0 },
  fog: [0xc8dbf2, 450, 7800],
  spray: 0xffffff, trail: 0x8ea6c8, drift: 0xffffff, driftN: 260, flakes: 900,
  diff: { blue: 'Blaue Piste', red: 'Rote Piste', black: 'Schwarze Piste', park: 'Gravity Snowpark' },
  top: 'Startpunkt', finishMsg: '', menuPath: 'panorama', menuS: [80, 1500],
  tag: 'Beyond the Peaks: Sky Resort, Ice Kingdom, The Dam.',
};
export const THEME = WELT ? WELTT : SAHARA ? SAND : ALPEN;
