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
    },
    model: [
      // Karosserie
      [0, 1.2, 0, 7, 2.4, 13, 'body'],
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
};
