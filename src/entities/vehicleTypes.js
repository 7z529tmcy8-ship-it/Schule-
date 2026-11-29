import { addGarageCars } from './garageCars.js';

// Werte und Klötzchen-Modelle der Fahrzeuge.
// Modell-Einträge: [x, y, z, breite, höhe, tiefe, farbe] in Klötzchen (1 Klötzchen = 0,25 m).
// x/z = Mitte des Quaders, y = Unterkante. +z = vorne.

export const VEHICLES = {
  knubbel: {
    name: 'Knubbel',
    vMax: 22, accel: 18, turnRate: 3.2, grip: 6, drag: 0.08,
    mass: 1, hp: 100,
    // Kollision: Kreise [seitlich, längs] in Metern entlang des Autos
    circles: [[0, 0.85], [0, -0.85]], circleRadius: 0.9,
    palette: {
      body: 0xffb627, roof: 0xfff1c9, glass: 0x2a3d5c, tire: 0x1e1e24,
      rim: 0xd8dde6, light: 0xfff6b0, rear: 0xff3b3b, bumper: 0x3a3f4b,
      under: 0x24272e, trim: 0x2b2f38, plate: 0xf4f4ee, stripe: 0xffffff,
    },
    model: [
      // Karosserie
      [0, 0.7, 0, 6.4, 0.6, 11.4, 'under'],
      [0, 1.2, 0, 7, 2.4, 13, 'body'],
      [0, 2.1, 0, 7.1, 0.35, 13.1, 'stripe'],                    // Zierstreifen
      [0, 1.5, 6.56, 3.2, 1.0, 0.15, 'trim'],                    // Kühlergrill
      [0, 1.0, 6.95, 2.2, 0.8, 0.1, 'plate'], [0, 1.0, -6.95, 2.2, 0.8, 0.1, 'plate'],
      [3.55, 4.0, 1.6, 0.7, 0.5, 0.45, 'body'], [-3.55, 4.0, 1.6, 0.7, 0.5, 0.45, 'body'],   // Spiegel
      [3.53, 1.6, -0.6, 0.06, 1.8, 0.12, 'trim'], [-3.53, 1.6, -0.6, 0.06, 1.8, 0.12, 'trim'],
      [0, 0.9, 6.6, 7.4, 1.2, 0.6, 'bumper'],
      [0, 0.9, -6.6, 7.4, 1.2, 0.6, 'bumper'],
      // Kabine
      [0, 3.6, -1, 6.2, 2.6, 6.6, 'body'],
      [0, 6.2, -1, 6.4, 0.4, 6.8, 'roof'],
      // Scheiben
      [0, 3.8, 2.35, 5.4, 2.0, 0.15, 'glass'],
      [0, 3.8, -4.35, 5.4, 1.8, 0.15, 'glass'],
      [3.12, 3.9, -1, 0.15, 1.8, 5.2, 'glass'],
      [-3.12, 3.9, -1, 0.15, 1.8, 5.2, 'glass'],
      // Lichter
      [-2.3, 2.4, 6.55, 1.6, 0.8, 0.2, 'light'],
      [2.3, 2.4, 6.55, 1.6, 0.8, 0.2, 'light'],
      [-2.4, 2.4, -6.55, 1.4, 0.7, 0.2, 'rear'],
      [2.4, 2.4, -6.55, 1.4, 0.7, 0.2, 'rear'],
    ],
    // Räder: [x, z] in Klötzchen, vorne = lenkt mit
    wheels: { size: [1.4, 2.6, 2.6], positions: [[-3.6, 4], [3.6, 4], [-3.6, -4], [3.6, -4]] },
  },

  // ---------- Polizei ----------
  streife: {
    name: 'Streifenwagen',
    vMax: 21, accel: 17, turnRate: 2.8, grip: 5, drag: 0.08,
    mass: 1, hp: 30,
    circles: [[0, 0.9], [0, -0.9]], circleRadius: 0.9,
    palette: {
      body: 0xf4f6fa, stripe: 0x2357c9, hood: 0x1d2433, glass: 0x2a3d5c, tire: 0x1e1e24,
      rim: 0xb9c0cc, light: 0xfff6b0, rear: 0xff3b3b, bumper: 0x2b2f38,
      under: 0x24272e, trim: 0x2b2f38, plate: 0xf4f4ee,
    },
    model: [
      [0, 0.7, 0, 6.4, 0.6, 12.4, 'under'],
      [0, 1.2, 0, 7, 2.4, 14, 'body'],
      [0, 1.0, 7.45, 2.2, 0.8, 0.1, 'plate'], [0, 1.0, -7.45, 2.2, 0.8, 0.1, 'plate'],
      [3.55, 4.0, 1.2, 0.7, 0.5, 0.45, 'body'], [-3.55, 4.0, 1.2, 0.7, 0.5, 0.45, 'body'],
      [0, 0.6, 7.6, 5.6, 1.6, 0.35, 'trim'],                     // Push-Bar
      [0, 2.0, 0, 7.1, 0.7, 14.1, 'stripe'],          // blauer Seitenstreifen
      [0, 3.6, 4.3, 7, 0.1, 5.2, 'hood'],             // dunkle Motorhaube
      [0, 0.9, 7.1, 7.4, 1.2, 0.6, 'bumper'],
      [0, 0.9, -7.1, 7.4, 1.2, 0.6, 'bumper'],
      [0, 3.6, -1.2, 6.2, 2.4, 6.4, 'body'],
      [0, 3.8, 2.05, 5.4, 1.8, 0.15, 'glass'],
      [0, 3.8, -4.45, 5.4, 1.6, 0.15, 'glass'],
      [3.12, 3.9, -1.2, 0.15, 1.6, 5.0, 'glass'],
      [-3.12, 3.9, -1.2, 0.15, 1.6, 5.0, 'glass'],
      [-2.3, 2.4, 7.05, 1.6, 0.8, 0.2, 'light'],
      [2.3, 2.4, 7.05, 1.6, 0.8, 0.2, 'light'],
      [-2.4, 2.4, -7.05, 1.4, 0.7, 0.2, 'rear'],
      [2.4, 2.4, -7.05, 1.4, 0.7, 0.2, 'rear'],
    ],
    siren: [0, 6.0, -1.2, 2.4, 0.9, 1.6],            // [x, y, z, breite je Lampe, höhe, tiefe]
    wheels: { size: [1.4, 2.6, 2.6], positions: [[-3.6, 4.4], [3.6, 4.4], [-3.6, -4.4], [3.6, -4.4]] },
  },

  abfang: {
    name: 'Abfangjäger',
    vMax: 25, accel: 22, turnRate: 3.0, grip: 5, drag: 0.08,
    mass: 0.9, hp: 25,
    circles: [[0, 0.95], [0, -0.95]], circleRadius: 0.9,
    palette: {
      body: 0x1f2f57, stripe: 0xf4f6fa, glass: 0x9fc2e6, tire: 0x1e1e24,
      rim: 0xc9ced8, light: 0xfff6b0, rear: 0xff3b3b, bumper: 0x141a2a, spoiler: 0x141a2a,
    },
    model: [
      [0, 1.0, 0, 7.4, 2.0, 14.5, 'body'],
      [0, 2.2, 0, 7.5, 0.5, 14.6, 'stripe'],
      [0, 3.0, -1.6, 6.0, 1.8, 6.0, 'body'],
      [0, 3.2, 1.45, 5.2, 1.4, 0.15, 'glass'],
      [0, 3.2, -4.65, 5.2, 1.3, 0.15, 'glass'],
      [0, 3.0, -6.6, 7.2, 0.4, 1.4, 'spoiler'],
      [-2.4, 3.0, -6.6, 0.5, 0.8, 0.5, 'spoiler'], [2.4, 3.0, -6.6, 0.5, 0.8, 0.5, 'spoiler'],
      [-2.4, 1.9, 7.3, 1.8, 0.6, 0.2, 'light'], [2.4, 1.9, 7.3, 1.8, 0.6, 0.2, 'light'],
      [-2.5, 1.9, -7.3, 1.6, 0.6, 0.2, 'rear'], [2.5, 1.9, -7.3, 1.6, 0.6, 0.2, 'rear'],
    ],
    siren: [0, 4.8, -1.6, 1.8, 0.6, 1.2],
    wheels: { size: [1.5, 2.4, 2.6], positions: [[-3.7, 4.6], [3.7, 4.6], [-3.7, -4.4], [3.7, -4.4]] },
  },

  transporter: {
    name: 'Gefangenen-Transporter',
    vMax: 19, accel: 12, turnRate: 2.2, grip: 6, drag: 0.08,
    mass: 2, hp: 60, ramPower: 1.3,
    circles: [[0, 1.4], [0, -1.2]], circleRadius: 1.1,
    palette: {
      body: 0xf1f3f7, stripe: 0x2357c9, glass: 0x2a3d5c, tire: 0x1e1e24,
      rim: 0xb9c0cc, light: 0xfff6b0, rear: 0xff3b3b, bumper: 0x2b2f38, grille: 0x8b93a3,
    },
    model: [
      [0, 1.2, -1.5, 8, 7.4, 15, 'body'],             // Laderaum
      [0, 1.2, 7.4, 8, 4.8, 3.0, 'body'],             // Fahrerhaus vorne
      [0, 3.6, -1.5, 8.1, 1.0, 15.1, 'stripe'],
      [0, 2.6, 7.4, 8.1, 0.6, 3.1, 'stripe'],
      [0, 3.4, 8.95, 7.0, 2.2, 0.15, 'glass'],
      [0, 6.0, 5.9, 7.2, 2.0, 0.15, 'glass'],
      [0, 1.4, 9.0, 4.0, 1.4, 0.2, 'grille'],
      [0, 0.9, 9.2, 8.4, 1.2, 0.6, 'bumper'],
      [0, 0.9, -9.2, 8.4, 1.2, 0.6, 'bumper'],
      [-2.8, 2.6, 9.05, 1.4, 0.8, 0.2, 'light'], [2.8, 2.6, 9.05, 1.4, 0.8, 0.2, 'light'],
      [-3.0, 2.4, -9.05, 1.2, 1.2, 0.2, 'rear'], [3.0, 2.4, -9.05, 1.2, 1.2, 0.2, 'rear'],
      [3.95, 5.4, -1.5, 0.2, 1.4, 9, 'glass'], [-3.95, 5.4, -1.5, 0.2, 1.4, 9, 'glass'],   // vergitterte Fensterbänder
    ],
    siren: [0, 8.6, 4.5, 2.6, 0.9, 1.6],
    wheels: { size: [1.6, 3.0, 3.0], positions: [[-3.9, 6.4], [3.9, 6.4], [-3.9, -5.8], [3.9, -5.8]] },
  },

  jeep: {
    name: 'Gelände-Jeep',
    vMax: 23, accel: 18, turnRate: 2.8, grip: 7, drag: 0.08,
    mass: 2.2, hp: 70, ramPower: 3, offroad: true,
    circles: [[0, 0.9], [0, -0.9]], circleRadius: 1.0,
    palette: {
      body: 0x5b6b3a, hood: 0x4a5830, frame: 0x2e3324, glass: 0x9fc2e6, tire: 0x1b1b1f,
      rim: 0x6d6f62, light: 0xfff6b0, rear: 0xff3b3b, bumper: 0x2a2d25, seat: 0x3b2f25,
    },
    model: [
      [0, 1.8, 0, 8, 2.6, 15, 'body'],
      [0, 4.4, 4.4, 7.6, 0.4, 5.6, 'hood'],
      [0, 0.9, 8.0, 8.8, 1.8, 0.9, 'bumper'],          // Rammbügel
      [-3.0, 1.6, 8.6, 0.6, 2.6, 0.5, 'bumper'], [3.0, 1.6, 8.6, 0.6, 2.6, 0.5, 'bumper'],
      [0, 4.4, 1.6, 7.2, 2.4, 0.3, 'glass'],
      [0, 4.4, -2.5, 6.4, 1.4, 4.0, 'seat'],
      [-3.6, 4.4, -0.5, 0.6, 3.2, 0.6, 'frame'], [3.6, 4.4, -0.5, 0.6, 3.2, 0.6, 'frame'],
      [-3.6, 4.4, -6.0, 0.6, 3.2, 0.6, 'frame'], [3.6, 4.4, -6.0, 0.6, 3.2, 0.6, 'frame'],
      [0, 7.4, -3.25, 7.8, 0.5, 6.1, 'frame'],
      [0, 3.0, -8.0, 3.4, 3.4, 1.2, 'frame'],          // Reserverad
      [-2.8, 3.2, 7.55, 1.4, 0.9, 0.2, 'light'], [2.8, 3.2, 7.55, 1.4, 0.9, 0.2, 'light'],
      [-3.0, 3.2, -7.55, 1.0, 0.9, 0.2, 'rear'], [3.0, 3.2, -7.55, 1.0, 0.9, 0.2, 'rear'],
    ],
    siren: [0, 7.9, -1.2, 2.2, 0.8, 1.2],
    wheels: { size: [1.8, 3.4, 3.4], positions: [[-4.1, 4.6], [4.1, 4.6], [-4.1, -4.6], [4.1, -4.6]] },
  },
};

// Armee-Panzer (Fahndungsstufe 6): langsam, sehr robust, schießt Granaten
VEHICLES.panzer = {
  name: 'Panzer',
  vMax: 11, accel: 7, turnRate: 1.5, grip: 9, drag: 0.08,
  mass: 6, hp: 300, ramPower: 3, offroad: true, cannon: true, big: true,
  circles: [[0, 1.4], [0, -1.4]], circleRadius: 1.5,
  palette: { body: 0x56643a, track: 0x2a2a26, barrel: 0x3f4a2a, hatch: 0x48552f, star: 0xf4f6fa, tire: 0x2a2a26, rim: 0x2a2a26, light: 0xfff6b0 },
  model: [
    [0, 1.6, 0, 11, 3.4, 18, 'body'],
    [5.6, 0, 0, 2.4, 3.8, 19, 'track'], [-5.6, 0, 0, 2.4, 3.8, 19, 'track'],
    [0, 5.0, -1.5, 8, 3, 9, 'body'],
    [0, 6.0, 7, 1.4, 1.4, 11, 'barrel'],
    [0, 5.8, 12.6, 2, 2, 1.2, 'barrel'],
    [2, 8.0, -3, 2.4, 0.6, 2.4, 'hatch'],
    [-4.05, 5.6, -1.5, 0.15, 1.6, 1.6, 'star'], [4.05, 5.6, -1.5, 0.15, 1.6, 1.6, 'star'],
    [-3.5, 3.6, 9.05, 1.2, 0.8, 0.2, 'light'], [3.5, 3.6, 9.05, 1.2, 0.8, 0.2, 'light'],
  ],
  wheels: { size: [1, 1, 1], positions: [] },
};

addGarageCars(VEHICLES);
