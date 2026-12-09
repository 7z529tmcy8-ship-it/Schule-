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
  // ---------- Verfolger: Wildhüter-Ranger in kantigen Luxus-Geländewagen ----------
  // (eigene Entwürfe im Stil großer britischer Geländewagen: schwebendes Dach, schwarze Säulen,
  //  schmale Lichtleisten, hohe Bodenfreiheit). Alle sind geländegängig.
  streife: {
    name: 'Ranger-SUV',
    vMax: 21, accel: 17, turnRate: 2.8, grip: 5.5, drag: 0.08,
    mass: 1.2, hp: 32, offroad: true,
    circles: [[0, 1.0], [0, -1.0]], circleRadius: 0.95,
    palette: {
      body: 0xf2f1ea, band: 0x2f5d3a, stripe: 0xf2b134, roof: 0x16191f, pillar: 0x16191f, glass: 0x26303d,
      tire: 0x1b1b1f, rim: 0x9aa1ab, light: 0xfff6d0, rear: 0xff3b3b, under: 0x24272e, trim: 0x2b2f38, plate: 0xf4f4ee, bar: 0x3a3f4b,
    },
    model: [
      [0, 1.1, 0, 7.0, 0.7, 14.2, 'under'],
      [0, 1.7, 0, 7.6, 3.0, 15.6, 'body'],
      [0, 1.7, 0, 7.7, 1.2, 15.7, 'band'],                    // grünes Unterteil (Ranger-Lackierung)
      [0, 2.9, 0, 7.72, 0.35, 15.72, 'stripe'],               // gelber Warnstreifen
      [0, 4.7, -1.4, 7.2, 3.0, 10.4, 'glass'],                // durchgehende Fensterfläche
      [3.62, 4.7, 3.6, 0.1, 3.0, 0.5, 'pillar'], [-3.62, 4.7, 3.6, 0.1, 3.0, 0.5, 'pillar'],
      [3.62, 4.7, -0.4, 0.1, 3.0, 0.4, 'pillar'], [-3.62, 4.7, -0.4, 0.1, 3.0, 0.4, 'pillar'],
      [3.62, 4.7, -6.3, 0.1, 3.0, 0.7, 'pillar'], [-3.62, 4.7, -6.3, 0.1, 3.0, 0.7, 'pillar'],
      [0, 7.7, -1.4, 7.4, 0.45, 10.8, 'roof'],                // "schwebendes" schwarzes Dach
      [0, 4.7, 3.85, 7.0, 0.35, 0.3, 'roof'],
      [0, 4.6, 5.6, 7.3, 0.2, 4.4, 'body'],                   // flache Motorhaube
      [-2.6, 3.6, 7.85, 2.0, 0.5, 0.15, 'light'], [2.6, 3.6, 7.85, 2.0, 0.5, 0.15, 'light'],   // schmale Lichtleisten
      [0, 3.0, 7.86, 3.0, 0.9, 0.12, 'trim'],                 // Grill
      [-2.8, 3.6, -7.85, 1.8, 0.5, 0.15, 'rear'], [2.8, 3.6, -7.85, 1.8, 0.5, 0.15, 'rear'],
      [0, 1.4, 7.9, 2.2, 0.8, 0.1, 'plate'], [0, 1.4, -7.9, 2.2, 0.8, 0.1, 'plate'],
      [0, 0.9, 8.2, 6.4, 1.8, 0.4, 'bar'],                    // Rammbügel
      [3.95, 5.0, 3.2, 0.7, 0.5, 0.4, 'body'], [-3.95, 5.0, 3.2, 0.7, 0.5, 0.4, 'body'],     // Spiegel
      [0, 8.15, -4.2, 6.2, 0.25, 3.6, 'bar'],                 // Dachträger
    ],
    siren: [0, 8.15, -0.4, 2.4, 0.8, 1.4],
    wheels: { size: [1.6, 3.2, 3.2], positions: [[-3.75, 5.0], [3.75, 5.0], [-3.75, -4.8], [3.75, -4.8]] },
  },

  abfang: {
    name: 'Sport-SUV',
    vMax: 25, accel: 22, turnRate: 3.0, grip: 5.2, drag: 0.08,
    mass: 1.0, hp: 26, offroad: true,
    circles: [[0, 1.0], [0, -1.0]], circleRadius: 0.92,
    palette: {
      body: 0x1f3a2a, band: 0x14261c, stripe: 0xf2b134, roof: 0x0f1114, pillar: 0x0f1114, glass: 0x26303d,
      tire: 0x1b1b1f, rim: 0xc9ced8, light: 0xfff6d0, rear: 0xff3b3b, under: 0x1a1c20, trim: 0x0f1114, plate: 0xf4f4ee,
    },
    model: [
      [0, 1.0, 0, 7.0, 0.6, 14.4, 'under'],
      [0, 1.5, 0, 7.6, 2.6, 15.6, 'body'],
      [0, 2.6, 0, 7.66, 0.3, 15.66, 'stripe'],
      [0, 4.1, -1.8, 7.0, 2.4, 9.0, 'glass'],                 // flache, abfallende Kabine
      [3.52, 4.1, 2.6, 0.1, 2.4, 0.5, 'pillar'], [-3.52, 4.1, 2.6, 0.1, 2.4, 0.5, 'pillar'],
      [3.52, 4.1, -6.0, 0.1, 2.4, 0.8, 'pillar'], [-3.52, 4.1, -6.0, 0.1, 2.4, 0.8, 'pillar'],
      [0, 6.5, -2.2, 7.2, 0.35, 8.4, 'roof'],
      [0, 4.1, 4.9, 7.3, 0.2, 5.2, 'body'],
      [0, 6.0, -7.0, 7.0, 0.3, 1.2, 'roof'],                  // Dachspoiler
      [-2.6, 3.1, 7.85, 2.2, 0.4, 0.15, 'light'], [2.6, 3.1, 7.85, 2.2, 0.4, 0.15, 'light'],
      [-2.8, 3.2, -7.85, 2.0, 0.4, 0.15, 'rear'], [2.8, 3.2, -7.85, 2.0, 0.4, 0.15, 'rear'],
      [0, 1.3, 7.9, 2.2, 0.8, 0.1, 'plate'], [0, 1.3, -7.9, 2.2, 0.8, 0.1, 'plate'],
    ],
    siren: [0, 6.85, -1.2, 1.8, 0.55, 1.0],
    wheels: { size: [1.7, 3.0, 3.0], positions: [[-3.75, 5.0], [3.75, 5.0], [-3.75, -4.8], [3.75, -4.8]] },
  },

  transporter: {
    name: 'Ranger-Truck',
    vMax: 19, accel: 12, turnRate: 2.2, grip: 6.5, drag: 0.08,
    mass: 2, hp: 60, ramPower: 1.3, offroad: true,
    circles: [[0, 1.5], [0, -1.3]], circleRadius: 1.15,
    palette: {
      body: 0x3d6b45, canvas: 0xb8a77a, frame: 0x2a2d25, glass: 0x26303d, stripe: 0xf2b134,
      tire: 0x1b1b1f, rim: 0x6d6f62, light: 0xfff6d0, rear: 0xff3b3b, under: 0x24272e, trim: 0x2b2f38, plate: 0xf4f4ee,
    },
    model: [
      [0, 1.4, -1, 7.6, 1.2, 19, 'frame'],
      [0, 2.6, 6.2, 8.0, 5.0, 5.2, 'body'],                   // Fahrerhaus
      [0, 5.0, 8.85, 7.0, 2.2, 0.15, 'glass'], [4.05, 5.0, 6.4, 0.15, 2.0, 3.0, 'glass'], [-4.05, 5.0, 6.4, 0.15, 2.0, 3.0, 'glass'],
      [0, 7.6, 6.2, 8.2, 0.35, 5.4, 'body'],
      [0, 2.6, 8.82, 6.0, 1.6, 0.15, 'trim'],
      [0, 2.6, -3.0, 8.2, 1.6, 12.4, 'body'],                 // Ladefläche
      [0, 4.2, -3.0, 8.2, 4.6, 12.4, 'canvas'],               // Plane
      [0, 8.8, -3.0, 7.6, 0.4, 11.8, 'canvas'],
      [4.15, 2.9, -3.0, 0.1, 0.5, 12.4, 'stripe'], [-4.15, 2.9, -3.0, 0.1, 0.5, 12.4, 'stripe'],
      [-2.8, 3.6, 8.86, 1.4, 0.7, 0.15, 'light'], [2.8, 3.6, 8.86, 1.4, 0.7, 0.15, 'light'],
      [-3.2, 2.9, -9.25, 1.0, 0.9, 0.15, 'rear'], [3.2, 2.9, -9.25, 1.0, 0.9, 0.15, 'rear'],
      [0, 1.0, 9.1, 8.4, 1.4, 0.6, 'frame'],
    ],
    siren: [0, 7.95, 6.2, 2.6, 0.8, 1.4],
    wheels: { size: [1.8, 3.6, 3.6], positions: [[-4.0, 6.2], [4.0, 6.2], [-4.0, -3.2], [4.0, -3.2], [-4.0, -7.2], [4.0, -7.2]] },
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

// Yeti (ab hoher Fahndungsstufe): riesiges weißes Monster-SUV mit leuchtend blauen Augen – langsam, aber sehr robust und rammt brutal
VEHICLES.yeti = {
  name: 'Yeti',
  vMax: 20, accel: 15, turnRate: 2.4, grip: 7.5, drag: 0.08,
  mass: 4.5, hp: 240, ramPower: 3.2, offroad: true, big: true, isYeti: true, meshScale: 1.18,
  circles: [[0, 1.2], [0, -1.2]], circleRadius: 1.35,
  palette: { body: 0xf2f7fb, fur: 0xe2ecf4, fur2: 0xcdddea, dark: 0x1c2730, glass: 0x16202a, tire: 0x1a1a1e, rim: 0x8a9aa6, light: 0x7fe4ff, rear: 0xff3b3b, claw: 0xeaf2f8, horn: 0xbfe6f5 },
  model: [
    [0, 3.0, -0.5, 9, 3.2, 14, 'body'],
    [0, 6.0, -2.0, 8.4, 3.2, 8.5, 'body'],                    // dicker Kopf/Körper
    // zotteliges Fell: versetzte Klötze oben und an den Schultern
    [0, 8.0, -2.0, 8.8, 1.0, 9, 'fur'],
    [-2.6, 8.8, -1.0, 2.2, 1.0, 2.2, 'fur2'], [2.6, 8.8, -3.4, 2.2, 1.0, 2.2, 'fur2'], [0, 9.0, -4.5, 2.4, 0.9, 2.0, 'fur'],
    [-4.4, 4.6, -0.5, 1.0, 3.0, 12, 'fur'], [4.4, 4.6, -0.5, 1.0, 3.0, 12, 'fur'],
    [-3.4, 7.2, 4.2, 1.6, 1.6, 1.4, 'fur2'], [3.4, 7.2, 4.2, 1.6, 1.6, 1.4, 'fur2'],   // Wangenfell
    // große, wütende blaue Augen (nach innen geneigt) + Brauen
    [-2.3, 6.4, 5.6, 1.9, 1.3, 0.4, 'light'], [2.3, 6.4, 5.6, 1.9, 1.3, 0.4, 'light'],
    [-2.3, 7.4, 5.7, 2.1, 0.5, 0.45, 'fur2', 0.4], [2.3, 7.4, 5.7, 2.1, 0.5, 0.45, 'fur2', -0.4],
    // Maul mit Fangzähnen
    [0, 3.4, 6.1, 6.6, 1.8, 0.5, 'dark'],
    [-2.0, 3.1, 6.35, 0.7, 1.3, 0.3, 'claw'], [-0.7, 3.1, 6.4, 0.7, 1.5, 0.3, 'claw'], [0.7, 3.1, 6.4, 0.7, 1.5, 0.3, 'claw'], [2.0, 3.1, 6.35, 0.7, 1.3, 0.3, 'claw'],
    // Eishörner
    [-3.0, 8.4, 2.2, 0.8, 2.6, 0.8, 'horn', 0.5], [3.0, 8.4, 2.2, 0.8, 2.6, 0.8, 'horn', -0.5],
    // Rammbügel mit Krallen vorn
    [0, 1.9, 7.6, 9.2, 1.8, 0.9, 'dark'],
    [-3.3, 1.2, 8.3, 0.7, 2.0, 0.8, 'claw'], [0, 1.2, 8.5, 0.7, 2.0, 0.8, 'claw'], [3.3, 1.2, 8.3, 0.7, 2.0, 0.8, 'claw'],
    [-3.0, 3.4, -7.8, 1.2, 0.9, 0.2, 'rear'], [3.0, 3.4, -7.8, 1.2, 0.9, 0.2, 'rear'],
  ],
  wheels: { size: [2.5, 4.8, 4.8], positions: [[-4.3, 4.6], [4.3, 4.6], [-4.3, -5.0], [4.3, -5.0]] },
};

// Babyöl-Boss (Stufe 7): eine riesige Flasche auf Reifen, die den Spieler jagt und eine weiße Spur legt (ohne Schaden)
VEHICLES.babyoel = {
  name: 'Öl-Boss',
  vMax: 22, accel: 16, turnRate: 2.2, grip: 6, drag: 0.08,
  mass: 3.5, hp: 180, ramPower: 2.6, offroad: true, big: true, isBoss: true, oilTrail: true, meshScale: 1.1,
  circles: [[0, 1.5], [0, -1.5]], circleRadius: 1.6,
  palette: { body: 0xf6efe2, cap: 0x3aa0e6, label: 0xffffff, accent: 0xff8fc4, eye: 0x23262c, shine: 0xffffff, tire: 0x1b1b1f, rim: 0x8a9aa6 },
  model: [
    [0, 2.2, 0, 7, 3.6, 7, 'body'],                         // bauchiger Flaschenkörper
    [0, 5.0, 0, 6.4, 2.6, 6.4, 'body'],
    [0, 6.8, 0, 4.6, 1.4, 4.6, 'body'],                     // Schulter
    [0, 8.0, 0, 2.6, 1.4, 2.6, 'body'],                     // Hals
    [0, 9.1, 0, 3.2, 1.0, 3.2, 'cap'], [0, 9.9, 0, 3.0, 0.9, 3.0, 'cap'],   // blauer Deckel
    [0, 3.8, 3.55, 5.2, 3.8, 0.25, 'label'],                // Etikett vorne
    [0, 5.4, 3.63, 5.2, 0.8, 0.12, 'accent'], [0, 2.5, 3.63, 5.2, 0.6, 0.12, 'accent'],
    [0, 3.9, 3.7, 1.1, 1.5, 0.1, 'accent'],                 // Tropfen-Symbol
    [-1.5, 6.5, 3.3, 0.8, 1.0, 0.3, 'eye'], [1.5, 6.5, 3.3, 0.8, 1.0, 0.3, 'eye'],   // Augen
    [-1.3, 6.7, 3.45, 0.3, 0.3, 0.15, 'shine'], [1.7, 6.7, 3.45, 0.3, 0.3, 0.15, 'shine'],
    [0, 5.95, 3.35, 1.8, 0.3, 0.2, 'eye'],                  // Mund
  ],
  wheels: { size: [1.5, 3.0, 3.0], positions: [[-3.6, 2.8], [3.6, 2.8], [-3.6, -2.8], [3.6, -2.8]] },
};

// Aliens (Stufe 8): zähes, schweres, nass glänzendes Monster-Fahrzeug mit großen Glotzaugen
VEHICLES.alien = {
  name: 'Alien',
  vMax: 19, accel: 14, turnRate: 2.3, grip: 7.5, drag: 0.08,
  mass: 5, hp: 300, ramPower: 3.4, offroad: true, big: true, isAlien: true, meshScale: 1.2,
  circles: [[0, 1.3], [0, -1.3]], circleRadius: 1.5,
  palette: { body: 0x4fae5c, skin: 0x6fd08a, wet: 0x9affc0, dark: 0x14201a, eye: 0xdcff6a, eye2: 0x141018, tentacle: 0x3a8a58, tire: 0x1a1a1e, rim: 0x5a6a60, rear: 0xff3b3b },
  model: [
    [0, 3.0, -0.3, 9, 3.4, 13, 'body'],
    [0, 6.0, -1.0, 8, 3.4, 8.5, 'body'],                    // Kuppelkopf
    [-2.4, 8.0, -2.0, 2.2, 1.0, 2.2, 'skin'], [2.4, 8.2, -2.6, 2.0, 1.0, 2.0, 'skin'], [0, 8.4, -3.8, 2.2, 1.0, 2.0, 'wet'],
    [-4.4, 4.6, -0.5, 1.0, 3.0, 11, 'wet'], [4.4, 4.6, -0.5, 1.0, 3.0, 11, 'wet'],   // nasse Flanken
    [-2.3, 6.6, 5.4, 2.2, 2.6, 0.5, 'eye', 0.35], [2.3, 6.6, 5.4, 2.2, 2.6, 0.5, 'eye', -0.35],   // große Glotzaugen
    [-2.3, 6.4, 5.75, 0.9, 1.2, 0.2, 'eye2'], [2.3, 6.4, 5.75, 0.9, 1.2, 0.2, 'eye2'],
    [0, 8.6, 3.6, 1.4, 1.6, 0.4, 'eye'], [0, 8.5, 3.85, 0.6, 0.7, 0.2, 'eye2'],       // drittes Auge
    [0, 3.4, 6.1, 6.6, 1.8, 0.5, 'dark'],                   // Maul
    [-1.8, 3.1, 6.35, 0.7, 1.4, 0.3, 'wet'], [0, 3.1, 6.4, 0.7, 1.6, 0.3, 'wet'], [1.8, 3.1, 6.35, 0.7, 1.4, 0.3, 'wet'],
    [0, 1.9, 7.4, 9, 1.8, 0.9, 'tentacle'],                 // vordere Fangarme / Rammbügel
    [-3.3, 1.2, 8.1, 0.8, 2.0, 0.8, 'tentacle'], [0, 1.2, 8.3, 0.8, 2.0, 0.8, 'tentacle'], [3.3, 1.2, 8.1, 0.8, 2.0, 0.8, 'tentacle'],
    [-3.0, 3.4, -7.0, 1.2, 0.9, 0.2, 'rear'], [3.0, 3.4, -7.0, 1.2, 0.9, 0.2, 'rear'],
  ],
  wheels: { size: [2.4, 4.6, 4.6], positions: [[-4.3, 4.6], [4.3, 4.6], [-4.3, -5.0], [4.3, -5.0]] },
};

addGarageCars(VEHICLES);
