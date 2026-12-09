// Die Fahrzeuge für die Garage (außer dem Start-Auto "Knubbel", das steht in vehicleTypes.js).
// Modelle: Listen von Quadern [x, y, z, breite, höhe, tiefe, farbe] in Klötzchen (0,25 m).
// Viele Autos nutzen die Vorlage car(), dazu kommen eigene Teile.
//
// Werte: vMax (Höchsttempo m/s), accel, turnRate, grip (niedrig = driftet), mass, hp.
// Extras: offroad (Gras bremst nicht), ramPower (Rammschaden ×), regen (hp pro Sekunde), coinMul (Münzen ×).

const BASE_PAL = {
  glass: 0x2a3d5c, tire: 0x1e1e24, rim: 0xd8dde6, light: 0xfff6b0, rear: 0xff3b3b, bumper: 0x3a3f4b,
  under: 0x24272e, trim: 0x2b2f38, plate: 0xf4f4ee, chrome: 0xc9ced6,
};

// Vorlage für ein normales Auto mit Kabine
function car({ w = 7, l = 13, y = 1.2, h = 2.4, cabW = w - 0.8, cabL = 6.6, cabH = 2.6, cabZ = -1 } = {}) {
  const top = y + h;
  return [
    [0, y - 0.5, 0, w - 0.6, 0.6, l - 1.6, 'under'],                         // dunkler Unterboden
    [0, y + 0.3, l / 2 + 0.06, w * 0.45, h * 0.45, 0.15, 'trim'],            // Kühlergrill
    [0, y - 0.1, l / 2 + 0.45, 2.2, 0.8, 0.1, 'plate'],                       // Nummernschilder
    [0, y - 0.1, -l / 2 - 0.45, 2.2, 0.8, 0.1, 'plate'],
    [w / 2 + 0.03, y, 0, 0.06, 0.45, l - 3, 'trim'],                          // Seitenschweller
    [-w / 2 - 0.03, y, 0, 0.06, 0.45, l - 3, 'trim'],
    [w / 2 + 0.04, y + 0.5, cabZ + 0.3, 0.06, h - 0.7, 0.12, 'trim'],        // Türfuge
    [-w / 2 - 0.04, y + 0.5, cabZ + 0.3, 0.06, h - 0.7, 0.12, 'trim'],
    [cabW / 2 + 0.45, top + 0.35, cabZ + cabL / 2 - 0.7, 0.7, 0.5, 0.45, 'body'],   // Außenspiegel
    [-cabW / 2 - 0.45, top + 0.35, cabZ + cabL / 2 - 0.7, 0.7, 0.5, 0.45, 'body'],
    [0, y, 0, w, h, l, 'body'],
    [0, y - 0.3, l / 2 + 0.1, w + 0.4, 1.2, 0.6, 'bumper'],
    [0, y - 0.3, -l / 2 - 0.1, w + 0.4, 1.2, 0.6, 'bumper'],
    [0, top, cabZ, cabW, cabH, cabL, 'body'],
    [0, top + cabH, cabZ, cabW + 0.2, 0.4, cabL + 0.2, 'roof'],
    [0, top + 0.2, cabZ + cabL / 2 + 0.05, cabW - 0.8, cabH - 0.6, 0.15, 'glass'],
    [0, top + 0.2, cabZ - cabL / 2 - 0.05, cabW - 0.8, cabH - 0.8, 0.15, 'glass'],
    [cabW / 2 + 0.05, top + 0.3, cabZ, 0.15, cabH - 0.8, cabL - 1.4, 'glass'],
    [-cabW / 2 - 0.05, top + 0.3, cabZ, 0.15, cabH - 0.8, cabL - 1.4, 'glass'],
    [-(w / 2 - 1.2), top - 1.2, l / 2 + 0.05, 1.6, 0.8, 0.2, 'light'],
    [w / 2 - 1.2, top - 1.2, l / 2 + 0.05, 1.6, 0.8, 0.2, 'light'],
    [-(w / 2 - 1.2), top - 1.2, -l / 2 - 0.05, 1.4, 0.7, 0.2, 'rear'],
    [w / 2 - 1.2, top - 1.2, -l / 2 - 0.05, 1.4, 0.7, 0.2, 'rear'],
    // Details: B-Säulen teilen die Seitenfenster, Türgriffe, Auspuff, Nebelscheinwerfer
    [cabW / 2 + 0.14, top + 0.3, cabZ - 0.3, 0.1, cabH - 0.8, 0.45, 'roof'],
    [-cabW / 2 - 0.14, top + 0.3, cabZ - 0.3, 0.1, cabH - 0.8, 0.45, 'roof'],
    [w / 2 + 0.07, top - 0.9, cabZ + 1.2, 0.1, 0.22, 0.8, 'chrome'], [-w / 2 - 0.07, top - 0.9, cabZ + 1.2, 0.1, 0.22, 0.8, 'chrome'],
    [w / 2 + 0.07, top - 0.9, cabZ - 1.9, 0.1, 0.22, 0.8, 'chrome'], [-w / 2 - 0.07, top - 0.9, cabZ - 1.9, 0.1, 0.22, 0.8, 'chrome'],
    [w / 2 - 1.5, y - 0.35, -l / 2 - 0.5, 0.55, 0.55, 0.7, 'chrome'],
    [-(w / 2 - 1.3), y - 0.1, l / 2 + 0.42, 0.8, 0.45, 0.1, 'light'], [w / 2 - 1.3, y - 0.1, l / 2 + 0.42, 0.8, 0.45, 0.1, 'light'],
  ];
}

// Vorlage für einen Kastenwagen (hoher Aufbau, Frontscheibe vorne oben)
function van({ w = 7.6, l = 16, y = 1.2, h = 6 } = {}) {
  return [
    [0, y, 0, w, h, l, 'body'],
    [0, y - 0.3, l / 2 + 0.1, w + 0.4, 1.2, 0.6, 'bumper'],
    [0, y - 0.3, -l / 2 - 0.1, w + 0.4, 1.2, 0.6, 'bumper'],
    [0, y + h - 3, l / 2 + 0.05, w - 1, 2.2, 0.15, 'glass'],
    [w / 2 + 0.05, y + h - 2.8, l / 2 - 2, 0.15, 1.8, 2.6, 'glass'],
    [-w / 2 - 0.05, y + h - 2.8, l / 2 - 2, 0.15, 1.8, 2.6, 'glass'],
    [-(w / 2 - 1.2), y + 1.0, l / 2 + 0.05, 1.6, 0.8, 0.2, 'light'],
    [w / 2 - 1.2, y + 1.0, l / 2 + 0.05, 1.6, 0.8, 0.2, 'light'],
    [-(w / 2 - 1.2), y + 1.0, -l / 2 - 0.05, 1.2, 1.2, 0.2, 'rear'],
    [w / 2 - 1.2, y + 1.0, -l / 2 - 0.05, 1.2, 1.2, 0.2, 'rear'],
  ];
}

// Maibax XXL: eigenes, detailliertes Modell nach einem Foto des Vorbilds (lange Luxuslimousine, zweifarbig).
// Maße in Klötzchen (0,25 m): ~5,4 m lang, 1,9 m breit, 1,5 m hoch; +z = vorne.
function maibaxModel() {
  const m = [], W = 7.7, X = W / 2;
  const add = (...b) => m.push(b);
  const FA = 6.9, RA = -6.7;                         // Achsen (wie die Räder)
  const ZF = 10.7, ZR = -10.5;                       // Front / Heck
  // ---- Unterbau und Karosserie (Weiß-Silber) mit echten Radkästen
  add(0, 0.9, 0, 6.2, 2.2, ZF - ZR - 0.6, 'under');                                  // dunkler Unterbau (sichtbar in den Radkästen)
  const side = (z0, z1, y0) => { for (const s of [-1, 1]) add(s * (X - 0.4), y0, (z0 + z1) / 2, 0.8, 3.4 - y0, z1 - z0, 'lower'); };
  side(FA + 1.95, ZF - 0.3, 1.0);                    // vorderer Überhang
  side(RA + 1.95, FA - 1.95, 1.0);                   // zwischen den Rädern (Türen)
  side(ZR + 0.3, RA - 1.95, 1.0);                    // hinterer Überhang
  for (const c of [FA, RA]) {                        // Radlauf in Stufen (wirkt rund)
    side(c - 1.95, c - 1.4, 2.2); side(c + 1.4, c + 1.95, 2.2);
    side(c - 1.4, c + 1.4, 3.0);
  }
  add(0, 2.2, 0, 6.3, 1.2, ZF - ZR - 0.6, 'lower');                                  // Mittelteil oben (schließt die Fläche)
  add(0, 1.0, ZF - 0.15, W - 0.4, 2.4, 0.3, 'lower');                                // Frontschürze
  add(0, 1.0, ZR + 0.15, W - 0.4, 2.4, 0.3, 'lower');                                // Heckschürze
  // ---- dunkle Oberseite: Schulter, Motorhaube, Kofferraumdeckel
  add(0, 3.4, -0.1, W, 0.5, ZF - ZR - 0.5, 'body');
  // Motorhaube wie beim Vorbild: lang, glänzend schwarz, erhöhte Mitte mit Chromleiste, seitlich abfallende Kanten
  add(0, 3.9, 6.6, W - 0.3, 0.12, 8.0, 'body');
  add(0, 4.02, 6.5, 3.0, 0.12, 7.6, 'body');                                          // erhöhte Mitte („Powerdome“)
  for (const s of [-1, 1]) add(s * 1.55, 4.0, 6.5, 0.12, 0.1, 7.6, 'hoodline');      // Kanten der Erhöhung
  add(0, 4.14, 6.4, 0.16, 0.08, 7.3, 'chrome');                                       // Chromleiste in der Mitte
  for (const s of [-1, 1]) add(s * (X - 0.25), 3.95, 6.6, 0.3, 0.08, 7.8, 'hoodline');   // Glanzkante am Haubenrand
  add(0, 3.9, -9.2, W - 0.5, 0.1, 2.4, 'body');
  for (const s of [-1, 1]) add(s * (X + 0.02), 3.36, -0.1, 0.06, 0.09, ZF - ZR - 1.2, 'chrome');   // Chrom-Zierlinie an der Farbgrenze
  // ---- Fahrgastraum: Scheiben in Stufen (schräge Front- und Heckscheibe), Dach leicht eingezogen
  const N = 8;                                       // 8 flache Stufen à 6 cm → die Schrägen wirken glatt
  for (let k = 0; k < N; k++) {
    const t = k / (N - 1), y = 3.9 + k * 0.25;
    const zf = 4.4 - t * 2.4, zr = -8.4 + t * 3.0, w = 7.4 - t * 0.6;
    add(0, y, (zf + zr) / 2, w, 0.25, zf - zr, 'glass');
    for (const s of [-1, 1]) {
      add(s * (w / 2 + 0.01), y, zf - 0.3, 0.06, 0.25, 0.6, 'body');                // A-Säule
      add(s * (w / 2 + 0.01), y, zr + 0.75, 0.06, 0.25, 1.5, 'body');               // breite C-Säule
      add(s * (w / 2 + 0.02), y, -1.15, 0.06, 0.25, 0.55, 'roof');                  // B-Säule (dunkel) …
      add(s * (w / 2 + 0.04), y, -1.15, 0.05, 0.25, 0.12, 'chrome');                // … mit Chromkante
    }
  }
  add(0, 5.9, -1.75, 6.95, 0.28, 7.0, 'roof');                                       // Dach
  for (const s of [-1, 1]) {
    add(s * 3.72, 3.88, -2.0, 0.07, 0.1, 12.2, 'chrome');                            // Chromleiste unter den Fenstern
    add(s * 3.43, 5.86, -1.75, 0.07, 0.1, 7.4, 'chrome');                            // Chromleiste am Dachrand
    add(s * 4.15, 4.0, 3.7, 0.6, 0.45, 0.85, 'body');                                // Außenspiegel
    add(s * 4.46, 4.05, 3.85, 0.04, 0.3, 0.4, 'blink');                              // Blinker im Spiegel
    for (const z of [4.1, -1.1, -5.9]) add(s * (X + 0.01), 1.1, z, 0.04, 2.25, 0.07, 'shut');   // Türfugen
    for (const dy of [0, 0.22, 0.44]) add(s * (X + 0.04), 2.55 + dy, 4.55 - dy * 0.3, 0.05, 0.1, 0.75, 'chrome');   // Chrom-Kiemen am Kotflügel
    for (const z of [1.6, -3.4]) add(s * (X + 0.03), 3.0, z, 0.05, 0.16, 0.85, 'chrome');      // bündige Türgriffe
    add(s * (X + 0.02), 1.05, -0.1, 0.05, 0.14, 11.6, 'chrome');                    // Chromleiste unten
  }
  // ---- Front: hoher Grill mit Chromrahmen und vielen Stäben, Stern, schmale Scheinwerfer, Lufteinlässe
  add(0, 1.2, ZF + 0.05, 3.9, 2.85, 0.25, 'chrome');
  add(0, 1.35, ZF + 0.16, 3.4, 2.55, 0.1, 'grille');
  for (let i = -6; i <= 6; i++) add(i * 0.26, 1.42, ZF + 0.22, i === 0 ? 0.2 : 0.09, 2.4, 0.06, 'chrome');
  add(0, 4.05, ZF - 0.05, 2.6, 0.1, 0.35, 'chrome');                                 // Schriftzug-Leiste über dem Grill
  add(0, 3.95, ZF - 0.6, 0.08, 0.32, 0.08, 'chrome'); add(0, 4.27, ZF - 0.6, 0.32, 0.32, 0.05, 'chrome');  // stehender Stern
  for (const s of [-1, 1]) {
    add(s * 2.95, 2.95, ZF - 0.02, 1.7, 0.42, 0.2, 'grille');                         // Scheinwerfer-Gehäuse
    add(s * 3.0, 3.02, ZF + 0.06, 1.4, 0.26, 0.06, 'light');                          // schmales Lichtband
    add(s * (X + 0.02), 2.98, ZF - 0.55, 0.06, 0.32, 0.9, 'light');                   // läuft um die Ecke
    for (const dx of [2.55, 3.0, 3.45]) add(s * dx, 2.9, ZF + 0.1, 0.12, 0.12, 0.04, 'drl');   // Leuchtpunkte
    add(s * 2.85, 0.85, ZF + 0.05, 1.7, 1.0, 0.18, 'chrome');                         // Lufteinlass: Chromrand …
    add(s * 2.85, 0.95, ZF + 0.12, 1.4, 0.8, 0.08, 'grille');                         // … dunkles Gitter
  }
  add(0, 0.7, ZF + 0.08, 6.4, 0.14, 0.16, 'chrome');                                 // Chromlippe unten
  add(0, 0.85, ZF + 0.2, 2.3, 0.55, 0.06, 'plate');                                  // Nummernschild vorne
  // ---- Heck: schmale Rückleuchten (um die Ecke), Chrom-Endrohre, Nummernschild
  for (const s of [-1, 1]) {
    add(s * 2.7, 3.0, ZR - 0.05, 2.0, 0.45, 0.18, 'rear');
    add(s * (X + 0.02), 3.0, ZR + 0.5, 0.06, 0.45, 1.0, 'rear');
    add(s * 2.1, 0.8, ZR - 0.06, 1.3, 0.38, 0.14, 'chrome');
  }
  add(0, 3.15, ZR - 0.07, 2.6, 0.1, 0.1, 'chrome');                                  // Chromspange zwischen den Leuchten
  add(0, 1.55, ZR - 0.08, 2.3, 0.55, 0.06, 'plate');
  // Langversion: alles in Fahrtrichtung um 18 % strecken (Räder werden in den Fahrzeugdaten mitverschoben)
  return m.map(([x, y, z, w, h, d, c]) => [x, y, z * MAIBAX_LONG, w, h, d * MAIBAX_LONG, c]);
}
const MAIBAX_LONG = 1.18;

// Straßenbahn im Stil der grünen Hannoveraner Stadtbahn (zwei Wagen mit Gelenk, Führerstand an beiden Enden).
// Ohne Schienen: fährt wie ein Auto, auf großen Rädern. +z = vorne, Gelenk bei z = 0.
function tramModel() {
  const m = [], W = 8.4, X = W / 2, Y = -0.5;          // Y: ganzes Modell etwas tiefer (kleinere Räder)
  const add = (x, y, z, w, h, d, c) => m.push([x, y + Y, z, w, h, d, c]);
  for (const [zc, isFront] of [[9, true], [-9, false]]) {
    const z0 = zc - 8, z1 = zc + 8;
    // Wagenkasten: dunkle Schürze unten, grüner Kasten, Regenrinne, helles Dach
    add(0, 2.0, zc, W - 0.5, 0.8, 15.6, 'skirt');
    add(0, 2.8, zc, W, 4.3, 16, 'body');
    add(0, 7.1, zc, W - 0.3, 0.45, 15.7, 'roof');
    for (const s of [-1, 1]) {
      add(s * (X + 0.02), 2.8, zc, 0.06, 0.35, 16, 'skirt');                        // dunkle Sockelleiste
      add(s * (X + 0.03), 7.05, zc, 0.08, 0.12, 16, 'skirt');                       // Regenrinne
      add(s * (X + 0.02), 4.35, zc, 0.06, 0.22, 16, 'stripe');                      // heller Zierstreifen
      // Fenster: einzelne große Scheiben mit schwarzen Rahmen (zwischen den Türen)
      add(s * (X + 0.02), 4.75, zc, 0.06, 2.05, 15.4, 'frame');
      for (let p = z0 + 1.7; p < z1 - 1.2; p += 2.45) add(s * (X + 0.04), 4.9, p, 0.05, 1.75, 1.95, 'glass');
      // Schwenkschiebetüren: zwei je Wagenseite, oben verglast, mit Trittstufe und Türlicht
      for (const dz of [-4.0, 4.0]) {
        add(s * (X + 0.05), 2.85, zc + dz, 0.06, 4.05, 2.3, 'door');
        for (const h of [-0.55, 0.55]) add(s * (X + 0.08), 4.75, zc + dz + h, 0.04, 1.9, 0.85, 'glass');
        add(s * (X + 0.09), 2.95, zc + dz, 0.04, 3.85, 0.08, 'skirt');            // Mittelfuge
        add(s * (X + 0.2), 2.4, zc + dz, 0.4, 0.15, 2.3, 'skirt');                  // Trittstufe
        add(s * (X + 0.08), 6.95, zc + dz, 0.05, 0.12, 0.5, 'drl');                 // Türlicht
      }
      // Radkästen: dunkle Aussparung über den Drehgestellen
      for (const bz of [zc - 4.4 * (isFront ? -1 : 1), zc + 4.4 * (isFront ? -1 : 1)]) add(s * (X + 0.03), 2.0, bz, 0.06, 2.0, 3.6, 'skirt');
    }
    // Führerstand: leicht geneigte Frontscheibe (in Stufen), dunkle Maske, Lichter, Zielanzeige mit Liniennummer
    const e = isFront ? z1 : z0, d = isFront ? 1 : -1;
    add(0, 2.8, e + d * 0.1, W - 0.2, 4.3, 0.2, 'mask');
    for (let k = 0; k < 4; k++) add(0, 4.2 + k * 0.55, e + d * (0.3 - k * 0.07), W - 1.2 - k * 0.1, 0.55, 0.1, 'glass');   // geneigte Scheibe
    add(0, 4.2, e + d * 0.36, 0.25, 2.2, 0.06, 'mask');                             // Mittelsteg
    add(-1.6, 5.2, e + d * 0.38, 0.08, 1.2, 0.04, 'skirt'); add(1.6, 5.2, e + d * 0.38, 0.08, 1.2, 0.04, 'skirt');   // Scheibenwischer
    add(0.8, 6.45, e + d * 0.24, 4.6, 0.55, 0.06, 'display');                       // Zielanzeige
    add(-2.4, 6.45, e + d * 0.24, 1.2, 0.55, 0.06, 'display2');                     // Liniennummer
    for (const sx of [-1, 1]) {
      add(sx * 3.0, 3.1, e + d * 0.24, 1.2, 0.45, 0.06, isFront ? 'light' : 'rear');
      add(sx * 3.0, 3.7, e + d * 0.24, 0.6, 0.25, 0.06, isFront ? 'rear' : 'light');   // kleine Zweitleuchte
      add(sx * (X + 0.35), 5.4, e - d * 0.6, 0.7, 0.9, 0.3, 'mask');                   // Außenspiegel
      add(sx * (X + 0.15), 5.6, e - d * 0.6, 0.35, 0.12, 0.12, 'skirt');
    }
    add(0, 2.0, e + d * 0.3, W - 0.6, 0.8, 0.35, 'bumper');                         // Rammschutz
    add(0, 2.2, e + d * 0.6, 1.0, 0.6, 0.6, 'skirt');                               // Kupplung
    // Dachaufbauten: Klimagerät, Widerstände
    add(0, 7.55, zc - d * 3.2, 4.4, 0.75, 3.6, 'roofbox');
    add(0, 8.3, zc - d * 3.2, 3.6, 0.15, 2.8, 'pant');
    add(0, 7.55, zc + d * 2.2, 3.0, 0.45, 2.2, 'roofbox');
  }
  // Stromabnehmer (Scherenform) auf dem vorderen Wagen
  add(0, 7.55, 10.8, 3.2, 0.3, 3.0, 'pant');
  for (const sx of [-0.9, 0.9]) add(sx, 7.85, 10.8, 0.2, 0.5, 0.2, 'insul');       // Isolatoren
  add(0, 8.3, 10.2, 0.2, 1.4, 0.2, 'pant'); add(0, 8.3, 11.4, 0.2, 1.4, 0.2, 'pant');
  add(0, 9.6, 10.8, 0.2, 0.2, 1.4, 'pant');
  add(0, 9.8, 10.8, 3.8, 0.14, 0.45, 'pant');                                        // Schleifleiste
  // Gelenk mit Faltenbalg (Falten als Rippen)
  add(0, 2.6, 0, 7.4, 4.7, 2.4, 'bellows');
  for (let k = -1; k <= 1; k++) add(0, 2.6, k * 0.6, 7.6, 4.7, 0.12, 'skirt');
  add(0, 7.1, 0, 7.0, 0.3, 2.4, 'bellows');
  return m;
}

// Kullinator: großer Luxus-SUV, eigenes Modell. ~5,3 m lang, 2 m breit, 1,85 m hoch; +z = vorne.
// Zweifarbig (oben glänzend schwarz, unten weiß), hoher senkrechter Chromgrill mit stehender Kühlerfigur,
// schmale LED-Scheinwerfer, gegenläufig öffnende Fondtüren, breite D-Säule, senkrechte Rückleuchten.
function kullinatorModel() {
  const m = [], W = 8.0, X = W / 2, add = (...b) => m.push(b);
  const FA = 6.6, RA = -6.4, ZF = 10.5, ZR = -10.3;
  // ---- Unterbau, Seitenwände mit Radläufen (Weiß)
  add(0, 1.0, 0, 6.6, 2.2, ZF - ZR - 0.6, 'under');
  const side = (z0, z1, y0) => { for (const s of [-1, 1]) add(s * (X - 0.4), y0, (z0 + z1) / 2, 0.8, 4.3 - y0, z1 - z0, 'lower'); };
  side(FA + 2.1, ZF - 0.3, 1.3); side(RA + 2.1, FA - 2.1, 1.3); side(ZR + 0.3, RA - 2.1, 1.3);
  for (const c of [FA, RA]) { side(c - 2.1, c - 1.5, 2.6); side(c + 1.5, c + 2.1, 2.6); side(c - 1.5, c + 1.5, 3.5); }
  add(0, 2.6, 0, 6.4, 1.7, ZF - ZR - 0.6, 'lower');
  add(0, 1.3, ZF - 0.15, W - 0.4, 3.0, 0.3, 'lower'); add(0, 1.3, ZR + 0.15, W - 0.4, 3.0, 0.3, 'lower');
  for (const s of [-1, 1]) for (const c of [FA, RA]) add(s * (X + 0.02), 3.45, c, 0.08, 0.1, 3.0, 'skirt');   // Radlauf-Kante
  // ---- dunkle Oberseite: Schulter, lange flache Haube mit Sicken, Heckklappe oben
  add(0, 4.3, -0.1, W, 0.55, ZF - ZR - 0.4, 'body');
  add(0, 4.85, 7.0, W - 0.3, 0.2, 7.0, 'body');
  for (const s of [-1, 1]) add(s * 1.9, 5.04, 7.0, 0.1, 0.06, 6.8, 'hoodline');                 // Haubensicken
  for (const s of [-1, 1]) add(s * (X + 0.02), 4.28, -0.1, 0.06, 0.09, ZF - ZR - 1.0, 'chrome');   // Chromlinie an der Farbgrenze
  // ---- Fahrgastraum: kräftig geneigte Frontscheibe, fast senkrechtes Heck, Säulen A/B/C/D
  const N = 7;
  for (let k = 0; k < N; k++) {
    const t = k / (N - 1), y = 4.85 + k * 0.3;
    const zf = 3.8 - t * 1.7, zr = -9.7 + t * 0.4, w = 7.5 - t * 0.35;
    add(0, y, (zf + zr) / 2, w, 0.3, zf - zr, 'glass');
    for (const s of [-1, 1]) {
      add(s * (w / 2 + 0.01), y, zf - 0.3, 0.06, 0.3, 0.6, 'body');                 // A-Säule
      add(s * (w / 2 + 0.02), y, -1.2, 0.06, 0.3, 0.5, 'roof');                      // B-Säule
      add(s * (w / 2 + 0.02), y, -5.5, 0.06, 0.3, 0.45, 'roof');                     // C-Säule
      add(s * (w / 2 + 0.01), y, zr + 0.85, 0.06, 0.3, 1.7, 'body');                 // breite D-Säule
    }
  }
  add(0, 6.95, -3.0, 7.2, 0.3, 12.3, 'roof');                                         // flaches Dach
  add(0, 7.25, -9.0, 6.4, 0.2, 0.8, 'roof');                                          // Dachspoiler
  for (const s of [-1, 1]) {
    add(s * 3.77, 4.86, -2.9, 0.07, 0.1, 12.6, 'chrome');                           // Chrom unter den Fenstern
    add(s * 3.62, 6.92, -3.0, 0.07, 0.1, 12.2, 'chrome');                           // Chrom am Dachrand
    add(s * 4.45, 5.05, 3.0, 0.65, 0.55, 0.9, 'body');                              // Außenspiegel
    add(s * 4.78, 5.1, 3.15, 0.04, 0.3, 0.45, 'blink');
    for (const z of [3.5, -1.2, -5.5]) add(s * (X + 0.01), 1.4, z, 0.04, 2.85, 0.07, 'shut');   // Türfugen (Fondtür öffnet nach hinten)
    for (const z of [1.2, -4.9]) add(s * (X + 0.03), 3.85, z, 0.05, 0.18, 0.9, 'chrome');      // Türgriffe (vorn hinten, hinten vorn)
    add(s * (X + 0.03), 1.45, -0.1, 0.05, 0.16, 12.4, 'chrome');                    // Chromleiste unten
    add(s * (X + 0.12), 1.15, -0.1, 0.25, 0.2, 9.0, 'skirt');                       // Schweller
  }
  // ---- Front: hoher senkrechter Chromgrill (bündig mit der Haube), Kühlerfigur, LED-Scheinwerfer, Schürze
  add(0, 2.3, ZF + 0.06, 3.9, 2.75, 0.28, 'chrome');
  add(0, 2.45, ZF + 0.18, 3.4, 2.45, 0.1, 'grille');
  for (let i = -6; i <= 6; i++) add(i * 0.26, 2.5, ZF + 0.24, 0.09, 2.35, 0.06, 'chrome');
  add(0, 5.05, ZF - 0.25, 4.0, 0.12, 0.5, 'chrome');                                  // Abschluss über dem Grill
  add(0, 5.1, ZF - 0.3, 0.1, 0.32, 0.1, 'chrome'); add(0, 5.42, ZF - 0.36, 0.42, 0.42, 0.06, 'chrome');   // Kühlerfigur
  for (const s of [-1, 1]) {
    add(s * 3.0, 4.35, ZF - 0.02, 1.9, 0.45, 0.2, 'grille');                          // Scheinwerfer-Gehäuse
    add(s * 3.0, 4.45, ZF + 0.07, 1.6, 0.22, 0.06, 'light');
    add(s * 3.0, 4.72, ZF + 0.06, 1.75, 0.07, 0.05, 'drl');                           // Tagfahrlicht oben
    add(s * (X + 0.02), 4.4, ZF - 0.6, 0.06, 0.35, 1.0, 'light');                     // um die Ecke
    add(s * 2.95, 1.6, ZF + 0.06, 1.1, 1.1, 0.15, 'chrome');                          // seitliche Lufteinlässe
    add(s * 2.95, 1.7, ZF + 0.12, 0.85, 0.9, 0.06, 'grille');
  }
  add(0, 1.2, ZF + 0.1, 3.6, 0.9, 0.12, 'grille');                                   // unterer Einlass
  add(0, 1.2, ZF + 0.16, 3.6, 0.1, 0.06, 'chrome');
  add(0, 0.95, ZF + 0.06, 5.0, 0.3, 0.3, 'chrome');                                  // Unterfahrschutz
  add(0, 2.0, ZF + 0.24, 2.2, 0.5, 0.05, 'plate');
  // ---- Heck: senkrechte Rückleuchten, Chromspange, Heckscheibe, Unterfahrschutz, integrierte Endrohre
  for (const s of [-1, 1]) {
    add(s * 3.35, 3.0, ZR - 0.05, 0.9, 2.3, 0.18, 'rear');
    add(s * (X + 0.02), 3.0, ZR + 0.45, 0.06, 2.3, 0.8, 'rear');
    add(s * 2.6, 0.95, ZR - 0.08, 1.2, 0.35, 0.14, 'chrome');
  }
  add(0, 3.9, ZR - 0.07, 5.0, 0.12, 0.1, 'chrome');
  add(0, 1.3, ZR - 0.06, W - 0.5, 0.25, 0.1, 'skirt');
  add(0, 0.95, ZR - 0.04, 4.6, 0.3, 0.3, 'chrome');
  add(0, 2.4, ZR - 0.08, 2.2, 0.5, 0.05, 'plate');
  add(0, 4.4, ZR - 0.04, 0.6, 0.15, 0.05, 'chrome');                                 // Schriftzug-Leiste
  return m;
}

// Montana Toro: extrem flacher Supersportwagen (Mittelmotor) in Knallgrün, eigenes Modell.
// Die Karosserie entsteht aus dünnen Querscheiben entlang einer Seitenlinie (Keilform in einem Bogen:
// flache Nase → Haube und Frontscheibe in einer Linie → höchster Punkt hinter dem Fahrer → lange Motorabdeckung).
// Runde Radläufe, schmale Kabine auf breiten Schultern, Y-Leuchten, große Seitenlufteinlässe.
function toroModel() {
  const m = [], W = 7.8, X = W / 2, add = (...b) => m.push(b);
  const FA = 5.3, RA = -5.1, ZF = 9.0, ZR = -8.6, AXY = 1.35, ARCH = 1.55, WR = 1.35;
  const ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  // Höhe der Oberkante entlang des Autos (in Klötzchen über dem Boden)
  const top = z => {
    // kantig: gerade Flächen mit scharfen Knicken (keine weichen Übergänge)
    if (z > 7.2) return lerp(1.7, 2.9, (ZF - z) / (ZF - 7.2));                     // Nase: gerader Keil
    if (z > 3.6) return 2.9;                                                         // Haube auf Höhe der Kotflügel
    if (z > 0.2) return lerp(2.9, 4.45, (3.6 - z) / 3.4);                          // Frontscheibe: eine gerade, steile Fläche
    if (z > -2.2) return 4.45;                                                       // kurzes, flaches Dach
    return lerp(4.4, 2.75, (-2.2 - z) / (-2.2 - ZR));                               // Motorabdeckung: gerade abfallend
  };
  const shoulder = z => (z > 2 ? 2.9 : lerp(2.9, 3.15, (2.0 - z) / 8.5));                      // Gürtellinie steigt nach hinten (kräftige Schulter überm Hinterrad)
  const wLow = z => W - Math.max(0, z - 6.9) * 1.05 - Math.max(0, -7.2 - z) * 0.45;    // spitze Nase (stark angeschrägte Ecken), eingezogenes Heck
  const cabin = z => z < 3.4 && z > -1.7;                                              // dahinter große C-Säule in Wagenfarbe
  const D = 0.45;
  // Scheiben überlappen leicht (D × 1,5), damit zwischen ihnen keine Haarrisse sichtbar sind
  for (let z = ZR + D / 2; z < ZF; z += D) {
    const t = top(z), sh = Math.min(t, shoulder(z)), w = wLow(z);
    // runde Radläufe: außen bleibt über dem Rad nur der Teil oberhalb des Bogens
    let arch = 0;
    // eckige (sechseckige) Radläufe wie beim Vorbild: flache Oberkante, schräge Flanken
    for (const c of [FA, RA]) { const d = Math.abs(z - c); if (d < ARCH) arch = Math.max(arch, AXY + Math.min(ARCH * 0.92, (ARCH - d) * 1.9)); }
    if (arch) {
      add(0, 0.75, z, 4.6, sh - 0.75, D * 1.5, 'skin');                                        // Mitte zwischen den Rädern
      for (const s of [-1, 1]) add(s * (w / 2 - 0.6), Math.min(arch, sh - 0.05), z, 1.2, sh - Math.min(arch, sh - 0.05), D * 1.5, 'skin');
      for (const s of [-1, 1]) add(s * (w / 2 - 0.05), Math.min(arch, sh - 0.12) - 0.08, z, 0.1, 0.1, D * 1.5, 'carbon');   // Radlauf-Kante
    } else {
      // facettierter Querschnitt (Sechseck): unten eingezogen, Mitte volle Breite, oben abgeschrägt
      add(0, 0.75, z, w - 0.7, 0.4, D * 1.5, 'skin');
      add(0, 1.15, z, w, Math.max(0.1, sh - 1.75), D * 1.5, 'skin');
      if (sh - 0.6 > 1.15) add(0, sh - 0.6, z, w - 0.9, 0.6, D * 1.5, 'skin');
    }
    // gewölbte Kotflügel: decken die Räder oben komplett ab (ragen über die flache Haube hinaus, wie beim Vorbild)
    let fender = 0;
    for (const c of [FA, RA]) { const d = Math.abs(z - c); if (d < ARCH + 0.9) fender = Math.max(fender, Math.min(2.9, AXY + WR + 0.2 - 0.45 * Math.max(0, d - ARCH * 0.4) ** 2)); }
    if (fender > sh) for (const s of [-1, 1]) add(s * (w / 2 - 0.85), sh, z, 1.3, fender - sh, D * 1.5, 'skin');
    if (t > sh + 0.02) {
      if (cabin(z)) {
        const wg = lerp(5.9, 4.9, (t - 2.5) / 2.0);
        add(0, sh, z, wg, t - sh, D * 1.5, 'pane');                                           // Scheiben
        if (z > -2.5 && z < 0.9) add(0, t - 0.14, z, wg + 0.06, 0.16, D * 1.5, 'skin');      // Dach
        for (const s of [-1, 1]) if (z > 0.6) add(s * (wg / 2 + 0.02), sh, z, 0.06, t - sh, D * 1.5, 'skin');            // A-Säule
      } else {
        add(0, sh, z, lerp(6.6, 5.2, (-3 - z) / 5.6), t - sh, D * 1.5, 'skin');               // Motorabdeckung
      }
    }
  }
  // ---- Details auf der Oberseite
  // zwei Haubensicken: von den Scheinwerfern schräg nach innen zur Frontscheibe
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const z = 8.0 - k * 0.75; add(s * (2.3 - k * 0.14), top(z) + 0.01, z, 0.12, 0.06, 0.8, 'crease'); }
  // Motorabdeckung: drei große, gestufte schwarze Lamellenöffnungen (nach hinten breiter), mit Rahmen in Wagenfarbe
  for (let k = 0; k < 3; k++) {
    const z = -3.4 - k * 1.45, w = 3.4 + k * 0.45;
    add(0, top(z + 0.5) + 0.01, z, w, 0.07, 1.15, 'intake');                                    // Öffnung (über den Scheiben sichtbar)
    add(0, top(z + 0.5) + 0.03, z - 0.6, w + 0.3, 0.1, 0.16, 'skin');                           // Steg in Wagenfarbe
  }
  add(0, top(-2.7) - 0.05, -2.7, 3.4, 0.25, 0.5, 'carbon');                                      // Lufthutze hinter dem Dach
  // ---- Unterboden, Schweller
  add(0, 0.4, 0, 6.6, 0.4, ZF - ZR - 0.8, 'carbon');
  for (const s of [-1, 1]) add(s * (X - 0.1), 0.55, 0, 0.3, 0.35, (FA - RA) - 3.4, 'carbon');
  // ---- Seiten: große, nach hinten schräge Lufteinlässe vor den Hinterrädern, Türfuge, Spiegel
  for (const s of [-1, 1]) {
    // diagonale Seitenkante vom vorderen Radlauf schräg nach hinten oben
    for (let k = 0; k < 8; k++) add(s * (X + 0.01), 1.05 + k * 0.12, 3.2 - k * 0.68, 0.05, 0.08, 0.72, 'crease');
    add(s * (X + 0.01), 0.85, 2.4, 0.04, 1.7, 0.07, 'shut');
    add(s * 3.35, shoulder(2.0) + 0.3, 2.0, 0.6, 0.1, 0.1, 'carbon');                             // Spiegelarm
    add(s * 3.75, shoulder(2.0) + 0.2, 2.0, 0.55, 0.38, 0.75, 'body');                           // Spiegel
  }
  // ---- Front: schmale, schräge Scheinwerfer in der Haubenkante, große schwarze Einlässe mit Wabengitter, Lippe
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {                                                                  // Scheinwerfer: schräg nach außen hinten
      const z = 7.9 - k * 0.35, x = s * (2.0 + k * 0.45);
      add(x, top(z) - 0.04, z, 0.55, 0.12, 0.4, 'carbon');
      add(x, top(z) + 0.05, z + 0.05, 0.45, 0.04, 0.12, k === 0 ? 'drl' : 'light');
    }
  }
  add(0, 0.32, ZF - 0.45, W - 2.2, 0.15, 0.5, 'skin');                                           // Lippe in Wagenfarbe
  add(0, 0.25, ZF - 0.2, W - 2.8, 0.08, 0.4, 'carbon');                                          // Splitter
  add(0, top(ZF - 0.5) + 0.02, ZF - 0.5, 0.4, 0.06, 0.3, 'badge');                               // Wappen auf der Nase
  // ---- Heck: Stoßfänger in Wagenfarbe, schmale schräge Rückleuchten außen mit roter Verbindungslinie,
  //      durchgehendes schwarzes Gitterband, schwarzer Diffusor mit Finnen, vier Endrohre (je zwei außen)
  const RZ = ZR - 0.15;
  add(0, 1.95, RZ, W - 1.2, 0.5, 0.12, 'intake');                                                 // Gitterband
  for (let k = -6; k <= 6; k++) add(k * 0.48, 1.97, RZ - 0.05, 0.05, 0.46, 0.04, 'carbon');
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) add(s * (1.9 + k * 0.42), 2.55 - k * 0.07, RZ - 0.02, 0.44, 0.16, 0.1, 'rear');   // schräge Leuchte
    add(s * (X - 0.05), 2.35, ZR + 0.3, 0.06, 0.18, 0.9, 'rear');                                  // um die Ecke
    for (const dx of [2.55, 3.1]) add(s * dx, 0.75, RZ - 0.1, 0.45, 0.42, 0.3, 'chrome');         // Doppel-Endrohre
  }
  add(0, 2.62, RZ - 0.02, 2.2, 0.06, 0.06, 'rear');                                                // rote Verbindungslinie
  add(0, 0.4, RZ - 0.05, W - 1.6, 0.6, 0.4, 'carbon');                                             // Diffusor
  for (let k = -3; k <= 3; k++) add(k * 0.55, 0.42, RZ - 0.28, 0.07, 0.5, 0.35, 'carbon');        // Finnen
  add(0, 0.85, RZ - 0.12, 2.0, 0.45, 0.05, 'plate');
  add(0, 2.85, RZ - 0.02, 0.9, 0.1, 0.04, 'badge');                                                // Schriftzug
  return m;
}

// Stahlkeil: Elektro-Pick-up aus flachen Edelstahlplatten (nach Foto). ~5,7 m lang, 2 m breit, 1,8 m hoch.
// Dachlinie als Dreieck: von der Nase gerade hoch zum First über den Vordersitzen, dann gerade runter zum Heck.
// LED-Lichtband über die ganze Front, trapezförmige schwarze Radlauf-Verkleidungen, schwarze Schweller.
function stahlkeilModel() {
  const m = [], W = 8.0, X = W / 2, add = (...b) => m.push(b);
  const ZF = 11.3, ZR = -11.3, FA = 7.4, RA = -7.4, AXY = 1.7, BOT = 1.6, BELT = 5.0, APEX = -2.6;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const top = z => z > APEX ? lerp(7.2, 3.9, (z - APEX) / (ZF - APEX)) : lerp(7.2, 4.5, (APEX - z) / (APEX - ZR));
  const D = 0.45;
  for (let z = ZR + D / 2; z < ZF; z += D) {
    const t = top(z), belt = Math.min(t, BELT), dz = D * 1.5;
    // trapezförmige Radläufe: flache Oberkante, schräge Flanken
    let arch = 0;
    for (const c of [FA, RA]) { const d = Math.abs(z - c); if (d < 2.5) arch = Math.max(arch, d < 1.25 ? 4.0 : 4.0 - (d - 1.25) * 1.9); }
    if (arch > BOT) {
      add(0, BOT, z, W - 3.4, belt - BOT, dz, 'skin');
      for (const s of [-1, 1]) add(s * (X - 0.85), Math.min(arch, belt - 0.05), z, 1.7, belt - Math.min(arch, belt - 0.05), dz, 'skin');
    } else {
      add(0, BOT, z, W, belt - BOT, dz, 'skin');
      for (const s of [-1, 1]) add(s * (X + 0.05), BOT, z, 0.12, 0.6, dz, 'clad');           // schwarzer Schweller
    }
    if (t > BELT + 0.02) {
      const cabin = z < 6.2 && z > -6.2;
      add(0, BELT, z, W - 0.5, t - BELT, dz, cabin ? 'pane' : 'skin');
      if (cabin && z < APEX) add(0, t - 0.2, z, W - 0.45, 0.22, dz, 'skin');               // Dach hinter dem First: Stahl
      if (cabin) for (const s of [-1, 1]) add(s * ((W - 0.5) / 2 + 0.02), BELT, z, 0.05, 0.25, dz, 'skin');   // Fensterrahmen unten
    }
  }
  // ---- trapezförmige Radlauf-Verkleidungen aus drei durchgehenden Leisten (oben gerade, Flanken schräg)
  const FL = Math.hypot(1.25, 2.4), ANG = Math.atan2(2.4, 1.25);
  for (const c of [FA, RA]) for (const s of [-1, 1]) {
    add(s * (X + 0.1), 3.9, c, 0.4, 0.6, 2.7, 'clad');                                         // obere Leiste
    add(s * (X + 0.1), 2.55, c + 1.875, 0.4, 0.6, FL + 0.35, 'clad', ANG);                     // vordere Flanke
    add(s * (X + 0.1), 2.55, c - 1.875, 0.4, 0.6, FL + 0.35, 'clad', -ANG);                    // hintere Flanke
  }
  // ---- Front: LED-Band oben, Stahl-Frontplatte, breiter schwarzer Stoßfänger, Unterfahrschutz
  add(0, 3.72, ZF + 0.08, W - 0.2, 0.16, 0.08, 'drl');
  for (const s of [-1, 1]) add(s * (X + 0.04), 3.72, ZF - 0.5, 0.06, 0.16, 1.0, 'drl');      // um die Ecke
  add(0, BOT, ZF + 0.06, W, 0.75, 0.25, 'clad');
  add(0, 0.95, ZF - 0.2, W - 0.6, 0.7, 0.6, 'clad');
  add(0, 2.2, ZF + 0.12, W - 1.0, 0.1, 0.05, 'skin2');                                        // feine Fuge in der Frontplatte
  // ---- Heck: rotes Lichtband oben an der Heckklappe, schwarzer Stoßfänger, Klappenfuge
  add(0, 4.2, ZR - 0.08, W - 0.3, 0.16, 0.08, 'rear');
  for (const s of [-1, 1]) add(s * (X + 0.04), 4.2, ZR + 0.5, 0.06, 0.16, 1.0, 'rear');
  add(0, BOT, ZR - 0.06, W, 0.75, 0.25, 'clad');
  add(0, 0.95, ZR + 0.2, W - 0.6, 0.7, 0.6, 'clad');
  add(0, 3.95, ZR - 0.07, W - 0.6, 0.06, 0.05, 'skin2');
  // ---- Seite: Türfugen, Spiegel, Ladeflächen-Kante; großer Scheibenwischer
  for (const s of [-1, 1]) {
    for (const z of [3.9, -1.2, -5.2]) add(s * (X + 0.01), BOT + 0.6, z, 0.04, BELT - BOT - 0.65, 0.07, 'skin2');
    add(s * (X + 0.3), 5.1, 3.2, 0.5, 0.45, 0.9, 'clad');                                    // Außenspiegel
    add(s * (X + 0.01), 4.95, -8.0, 0.04, 0.06, 6.4, 'skin2');                               // Kante der Ladefläche
  }
  add(-1.0, top(7.2) + 0.05, 7.2, 4.6, 0.1, 0.25, 'clad');                                    // Scheibenwischer
  return m;
}

// MachoMobil: mattschwarzes Sport-Coupé (nach Fotos eines großen deutschen V8-Coupés). ~4,75 m lang, 1,9 m breit, 1,4 m hoch.
// Lange Haube mit zwei Powerdomes, flach abfallendes Fließheck, ausgestellte Kotflügel, Grill mit senkrechten Streben,
// schmale eisblaue Scheinwerfer, flache rote Rückleuchten, Diffusor mit vier eckigen Endrohren. Karosserie matt ('matt').
function machoModel() {
  const m = [], W = 7.6, X = W / 2, add = (...b) => m.push(b);
  const ZF = 9.4, ZR = -9.4, FA = 5.9, RA = -5.5, AXY = 1.4, AR = 1.7;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const top = z => {
    if (z > 8.4) return lerp(3.0, 2.6, (z - 8.4) / (ZF - 8.4));                 // Nase
    if (z > 2.4) return lerp(3.3, 3.0, (z - 2.4) / 6.0);                        // lange Haube, steigt leicht zur Scheibe
    if (z > -0.4) return lerp(3.3, 5.4, (2.4 - z) / 2.8);                       // flache Frontscheibe
    if (z > -2.8) return lerp(5.4, 5.25, (-0.4 - z) / 2.4);                     // Dach
    if (z > -6.8) return lerp(5.25, 3.55, (-2.8 - z) / 4.0);                    // Fließheck (Heckscheibe)
    if (z > -8.9) return 3.55;                                                  // kurzer Kofferraum
    return lerp(3.55, 3.2, (-8.9 - z) / 0.5);
  };
  const shoulder = z => lerp(3.25, 3.5, (2.4 - z) / 11);                        // Gürtellinie steigt leicht nach hinten
  const flare = z => Math.max(0, ...[FA, RA].map(c => 1 - Math.abs(z - c) / 2.6)) * 0.4;   // ausgestellte Kotflügel
  const wid = z => 7.2 + flare(z) - Math.max(0, z - 8.4) * 1.4 - Math.max(0, -8.6 - z) * 1.6;
  const surfF = x => Math.min(ZF, 8.4 + (7.4 - 2 * Math.abs(x)) / 1.4) + 0.1;   // Vorderfläche bei Querposition x
  const surfR = x => Math.max(ZR, -8.6 - (7.4 - 2 * Math.abs(x)) / 1.6) - 0.1;
  const D = 0.45, dz = D * 1.5;
  for (let z = ZR + D / 2; z < ZF; z += D) {
    const t = top(z), sh = Math.min(t, shoulder(z)), w = wid(z);
    // Radläufe: rund (Kreis um die Achse), außen bleibt nur der Teil über dem Bogen
    let arch = 0;
    for (const c of [FA, RA]) { const d = Math.abs(z - c); if (d < AR) arch = Math.max(arch, AXY + Math.sqrt(AR * AR - d * d)); }
    if (arch) {
      add(0, 0.7, z, 4.4, sh - 0.7, dz, 'matt');
      const a = Math.min(arch, sh - 0.1);
      for (const s of [-1, 1]) add(s * (w / 2 - 0.75), a, z, 1.5, sh - a, dz, 'matt');
      for (const s of [-1, 1]) add(s * (w / 2 - 0.05), a - 0.08, z, 0.12, 0.12, dz, 'clad');            // Radlauf-Kante
    } else {
      add(0, 0.7, z, w - 0.7, 0.4, dz, 'matt');                                                          // unten eingezogen
      add(0, 1.1, z, w, Math.max(0.1, sh - 1.6), dz, 'matt');
      add(0, sh - 0.5, z, w - 0.5, 0.5, dz, 'matt');                                                     // runde Schulter
    }
    if (t > sh + 0.02) {
      if (z < 2.4 && z > -5.0) {                                                                         // Kabine: Scheiben, Dach in Wagenfarbe
        const wg = lerp(6.6, 5.5, (t - 3.3) / 2.1);
        add(0, sh, z, wg, t - sh, dz, 'pane');
        if (z < 0.3) add(0, t - 0.16, z, wg + 0.04, 0.18, dz, 'matt');
        for (const s of [-1, 1]) {
          add(s * (wg / 2 + 0.02), sh, z, 0.08, 0.14, dz, 'chrome');                                    // Fensterleiste unten
          if (z < 0.3 && z > -4.6) add(s * (wg / 2 + 0.02), t - 0.32, z, 0.08, 0.12, dz, 'chrome');                  // oben
        }
      } else if (z <= -5.0) {                                                                            // C-Säule matt, Heckscheibe oben
        add(0, sh, z, lerp(6.0, 5.4, (-5 - z) / 4), t - sh - 0.1, dz, 'matt');
        if (z > -6.8) add(0, t - 0.55, z, 4.2, 0.57, dz, 'pane');                   // Heckscheibe (deckt auch die Stufen ab)
      } else {
        add(0, sh, z, w - 0.6, t - sh, dz, 'matt');                                                      // Haube
      }
    }
  }
  // ---- Haube: zwei Powerdomes und Mittelkante
  for (const s of [-1, 1]) for (let z = 7.8; z > 2.8; z -= 0.6) add(s * 1.25, top(z), z, 1.0, 0.13, 0.7, 'matt');
  for (let z = 7.8; z > 2.8; z -= 0.6) add(0, top(z) + 0.01, z, 0.12, 0.05, 0.7, 'shut');
  // ---- Front: Grill mit senkrechten Streben und Stern, eisblaue Scheinwerfer mit Leuchtband, große Lufteinlässe, Lippe
  add(0, 1.15, ZF + 0.08, 3.4, 1.35, 0.12, 'grille');
  for (let k = -7; k <= 7; k++) add(k * 0.22, 1.2, ZF + 0.16, 0.07, 1.25, 0.06, 'chrome');
  add(0, 1.15, ZF + 0.2, 3.5, 0.08, 0.06, 'chrome'); add(0, 2.45, ZF + 0.2, 3.5, 0.08, 0.06, 'chrome');
  add(0, 1.55, ZF + 0.24, 0.62, 0.62, 0.06, 'badge');                                                    // Stern
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {                                                                        // Scheinwerfer, schräg nach außen
      const x = s * (2.0 + k * 0.5), y = 2.0 + k * 0.12;
      add(x, y, surfF(x + s * 0.25), 0.54, 0.5, 0.1, 'clad');
      add(x, y + 0.06, surfF(x + s * 0.25) + 0.05, 0.5, 0.36, 0.06, k === 2 ? 'drl' : 'light');
    }
    add(s * 2.55, 2.55, surfF(s * 2.9) + 0.06, 1.5, 0.1, 0.06, 'drl');                                   // Leuchtband (Augenbraue)
    add(s * 2.75, 0.75, surfF(s * 3.25) + 0.04, 1.3, 0.75, 0.1, 'intake');                              // seitliche Einlässe
    add(s * 2.75, 1.08, surfF(s * 3.25) + 0.08, 1.3, 0.06, 0.06, 'clad');                               // Steg darin
  }
  add(0, 0.55, ZF + 0.1, 3.0, 0.45, 0.1, 'intake');                                                      // unterer Mitteleinlass
  add(0, 0.32, ZF - 0.2, W - 1.6, 0.12, 0.7, 'clad');                                                    // Frontlippe
  add(0, 0.62, ZF + 0.17, 1.9, 0.38, 0.05, 'plate');
  // ---- Seite: Schweller mit Silberleiste, Türfuge, Türgriff, Spiegel, Emblem am Kotflügel
  for (const s of [-1, 1]) {
    add(s * (X - 0.05), 0.6, -0.1, 0.35, 0.35, FA - RA - 3.6, 'clad');
    add(s * (X + 0.13), 0.82, -0.1, 0.05, 0.08, FA - RA - 3.8, 'chrome');
    add(s * (X + 0.02), 1.05, 2.5, 0.04, 2.1, 0.07, 'shut');
    add(s * (X + 0.02), 1.05, -2.6, 0.04, 2.25, 0.07, 'shut');
    add(s * (X + 0.04), 2.85, -1.6, 0.06, 0.12, 0.6, 'chrome');
    add(s * 3.3, shoulder(1.8) + 0.32, 1.8, 0.6, 0.1, 0.1, 'clad');                                     // Spiegelarm
    add(s * 3.75, shoulder(1.8) + 0.22, 1.8, 0.55, 0.4, 0.75, 'matt');                                  // Spiegel
    add(s * (wid(3.4) / 2 + 0.02), 2.3, 3.4, 0.04, 0.12, 0.7, 'chrome');                                // Emblem am Kotflügel
  }
  add(0, 0.3, 0, 6.4, 0.4, ZF - ZR - 1.2, 'clad');                                                       // Unterboden
  // ---- Heck: flache, breite Rückleuchten, Abrisskante, Stern, Diffusor mit vier eckigen Endrohren
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) { const x = s * (1.25 + k * 0.6); add(x, 2.75, surfR(x + s * 0.3), 0.62, 0.32, 0.1, 'rear'); }
    add(s * (wid(-8.9) / 2 + 0.03), 2.75, -8.6, 0.06, 0.32, 0.9, 'rear');                              // um die Ecke
    for (const dx of [2.05, 2.75]) {
      add(s * dx, 0.62, ZR - 0.15, 0.55, 0.36, 0.3, 'chrome');
      add(s * dx, 0.68, ZR - 0.32, 0.38, 0.22, 0.05, 'clad');                                           // Öffnung
    }
  }
  add(0, 3.6, -8.8, W - 2.0, 0.14, 0.5, 'clad');                                                         // Abrisskante
  add(0, 3.05, ZR - 0.02, 0.5, 0.5, 0.06, 'badge');                                                      // Stern auf dem Deckel
  add(0, 0.45, ZR + 0.05, W - 1.4, 0.65, 0.4, 'clad');                                                   // Diffusor
  for (let k = -2; k <= 2; k++) add(k * 0.55, 0.45, ZR - 0.18, 0.07, 0.6, 0.3, 'clad');
  add(0, 1.55, ZR - 0.12, 1.9, 0.5, 0.05, 'plate');
  return m;
}

// Barbershop Dienstwagen: großer, eleganter Luxus-SUV (nach Fotos eines britischen Luxus-SUV), zweifarbig oliv/sand.
// ~5,2 m lang, 2 m breit, 1,75 m hoch. Rundliche Form, großer aufrechter Rautengrill, je Seite zwei runde Scheinwerfer,
// schwarze Fensterrahmen, Dachreling und Dachkante, ovale Rückleuchten, Diffusor mit vier ovalen Endrohren.
// Karosserie aus Querscheiben: unten Sand ('tone'), oben Oliv ('skin').
function barberModel() {
  const m = [], W = 8.0, X = W / 2, add = (...b) => m.push(b);
  const ZF = 10.3, ZR = -10.3, FA = 6.0, RA = -6.0, AXY = 1.6, AR = 1.9, BOT = 1.0, SPLIT = 3.5;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const top = z => {
    if (z > 9.4) return lerp(4.9, 4.3, (z - 9.4) / (ZF - 9.4));                 // runde Nase
    if (z > 3.4) return lerp(5.15, 4.9, (z - 3.4) / 6.0);                       // lange Haube
    if (z > 0.6) return lerp(5.15, 7.0, (3.4 - z) / 2.8);                       // Frontscheibe
    if (z > -7.4) return lerp(7.0, 6.8, (0.6 - z) / 8.0);                       // langes Dach
    if (z > -9.6) return lerp(6.8, 5.5, (-7.4 - z) / 2.2);                      // schräge Heckscheibe
    return lerp(5.5, 4.7, (-9.6 - z) / 0.7);                                    // runde Heckklappe
  };
  const shoulder = z => lerp(5.0, 5.25, (3.4 - z) / 12) + (Math.abs(z - RA) < 2.6 ? 0.12 * (1 - Math.abs(z - RA) / 2.6) : 0);   // Hüftschwung überm Hinterrad
  const wid = z => W - Math.max(0, z - 9.4) * 1.4 - Math.max(0, -9.4 - z) * 1.6;
  const D = 0.45, dz = D * 1.5;
  // echte Außenflächen der Scheiben (vorn/hinten), damit Grill, Lichter usw. außen aufsitzen
  const z0 = ZR + D / 2, FZ = z0 + Math.ceil((ZF - z0) / D - 1) * D + dz / 2, RZ = z0 - dz / 2;
  const surfF = x => Math.min(FZ, 9.4 + (W - 2 * Math.abs(x)) / 1.4 + dz / 2) + 0.06;
  const surfR = x => Math.max(RZ, -9.4 - (W - 2 * Math.abs(x)) / 1.6 - dz / 2) - 0.06;
  for (let z = ZR + D / 2; z < ZF; z += D) {
    const t = top(z), sh = Math.min(t, shoulder(z)), w = wid(z);
    let arch = 0;
    for (const c of [FA, RA]) { const d = Math.abs(z - c); if (d < AR) arch = Math.max(arch, AXY + Math.sqrt(AR * AR - d * d)); }
    if (arch) {
      add(0, BOT, z, 4.2, SPLIT - BOT, dz, 'tone');
      add(0, SPLIT, z, 4.2, sh - SPLIT, dz, 'skin');
      const a = Math.min(arch, sh - 0.1);
      for (const s of [-1, 1]) {
        if (a < SPLIT) add(s * (w / 2 - 0.9), a, z, 1.8, SPLIT - a, dz, 'tone');
        add(s * (w / 2 - 0.9), Math.max(a, SPLIT), z, 1.8, sh - Math.max(a, SPLIT), dz, 'skin');
      }
    } else {
      add(0, BOT, z, w - 0.6, 0.45, dz, 'tone');
      add(0, BOT + 0.45, z, w, SPLIT - BOT - 0.45, dz, 'tone');
      add(0, SPLIT, z, w, sh - SPLIT - 0.45, dz, 'skin');
      add(0, sh - 0.45, z, w - 0.5, 0.45, dz, 'skin');                                                  // runde Schulter
    }
    if (t > sh + 0.02) {
      if (z < 3.4 && z > -9.2) {                                                                        // Kabine
        const wg = lerp(7.3, 6.6, (t - 5.1) / 1.9);
        const pillar = Math.abs(z + 1.4) < 0.35 || Math.abs(z + 5.3) < 0.3;                            // B- und C-Säule schwarz
        const dPillar = z < -7.0;                                                                       // D-Säule in Wagenfarbe
        add(0, sh, z, wg, t - sh, dz, dPillar ? 'skin' : pillar ? 'clad' : 'pane');
        if (dPillar && z > -9.6) add(0, t - 0.6, z, 5.4, 0.62, dz, 'pane');                            // Heckscheibe
        if (z < 0.8 && z > -7.6) add(0, t - 0.18, z, wg + 0.06, 0.2, dz, 'clad');                     // schwarzes Dach
        for (const s of [-1, 1]) add(s * (wg / 2 + 0.02), sh, z, 0.08, 0.14, dz, 'clad');              // Fensterrahmen unten
      } else {
        add(0, sh, z, w - 0.7, t - sh, dz, 'skin');                                                     // Haube
      }
    }
  }
  // ---- Dachreling, Dachspoiler, Haube
  for (const s of [-1, 1]) add(s * 2.9, top(-3) + 0.05, -3.2, 0.3, 0.22, 8.6, 'clad');
  add(0, top(-8.6) + 0.05, -8.9, 6.0, 0.22, 1.1, 'clad');
  for (const s of [-1, 1]) for (let z = 9.0; z > 3.6; z -= 0.6) add(s * 1.6, top(z) + 0.01, z, 0.1, 0.06, 0.7, 'crease');
  add(0, top(9.4) + 0.03, 9.3, 0.9, 0.08, 0.3, 'chrome');                                               // geflügeltes Emblem
  add(0, top(9.4) + 0.06, 9.3, 0.3, 0.1, 0.32, 'chrome');
  // ---- Front: aufrechter Rautengrill mit Chromrahmen, zwei runde Scheinwerfer je Seite, Einlässe, Lippe mit roter Linie
  add(0, 2.0, FZ + 0.08, 4.0, 2.55, 0.14, 'chrome');
  add(0, 2.1, FZ + 0.14, 3.7, 2.35, 0.1, 'grille');
  for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2 === 0)
    add(-1.65 + i * 0.3, 2.22 + j * 0.28, FZ + 0.2, 0.16, 0.16, 0.04, 'mesh');                          // Rautenmuster
  add(0, 4.62, FZ - 0.08, 4.1, 0.14, 0.3, 'chrome');                                                    // Abschluss oben
  const round = (x, y, z, r, key) => { add(x, y - r, z, r * 1.2, r * 2, 0.08, key); add(x, y - r * 0.6, z, r * 2, r * 1.2, 0.08, key); };
  for (const s of [-1, 1]) {
    round(s * 3.05, 3.85, surfF(s * 3.5), 0.62, 'chrome');                                              // großer Scheinwerfer: Chromring
    round(s * 3.05, 3.85, surfF(s * 3.5) + 0.05, 0.5, 'light');
    round(s * 3.05, 3.85, surfF(s * 3.5) + 0.09, 0.18, 'chrome');                                       // Linse
    round(s * 2.3, 3.7, surfF(s * 2.6) + 0.02, 0.42, 'chrome');                                         // kleiner Scheinwerfer
    round(s * 2.3, 3.7, surfF(s * 2.6) + 0.07, 0.32, 'light');
    add(s * 2.95, 1.45, surfF(s * 3.4) + 0.02, 1.3, 1.0, 0.1, 'grille');                                // seitliche Einlässe
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) add(s * 2.95 - 0.45 + i * 0.3, 1.55 + j * 0.28, surfF(s * 3.4) + 0.08, 0.15, 0.15, 0.04, 'mesh');
  }
  add(0, 1.2, FZ + 0.06, 3.6, 0.6, 0.12, 'grille');                                                     // unterer Einlass
  add(0, 0.9, FZ - 0.1, W - 1.0, 0.3, 0.5, 'clad');                                                     // schwarze Lippe
  add(0, 1.12, FZ + 0.12, W - 1.6, 0.07, 0.06, 'pin');                                                  // rote Zierlinie
  // ---- Seite: Luftauslass hinterm Vorderrad, Türfugen, Griffe, Spiegel, schwarzer Schweller mit roter Linie
  for (const s of [-1, 1]) {
    add(s * (X + 0.02), 3.7, 3.4, 0.05, 0.45, 0.9, 'clad');
    for (const z of [3.2, -1.4, -5.6]) add(s * (X + 0.01), 1.6, z, 0.04, shoulder(z) - 1.9, 0.07, 'shut');
    for (const z of [0.6, -3.9]) add(s * (X + 0.03), 4.5, z, 0.05, 0.16, 0.8, 'chrome');
    add(s * 4.4, shoulder(2.6) + 0.15, 2.6, 0.7, 0.6, 0.9, 'skin');                                    // Spiegel
    add(s * 4.0, shoulder(2.6) + 0.05, 2.6, 0.4, 0.15, 0.6, 'clad');
    add(s * (X + 0.05), 1.0, 0, 0.3, 0.45, FA - RA - 3.9, 'clad');
    add(s * (X + 0.2), 1.1, 0, 0.04, 0.07, FA - RA - 4.0, 'pin');
  }
  add(0, 0.7, 0, 6.6, 0.4, FZ - RZ - 1.6, 'clad');                                                      // Unterboden
  // ---- Heck: ovale Rückleuchten, Emblem, rote Reflektoren, Diffusor mit vier ovalen Endrohren
  for (const s of [-1, 1]) {
    const x = s * 2.55, z = surfR(s * 3.2);
    add(x, 4.5, z, 1.7, 0.32, 0.1, 'rear'); add(x, 4.4, z + 0.03, 1.2, 0.52, 0.08, 'rear');
    add(x, 4.58, z - 0.06, 0.9, 0.12, 0.04, 'chrome');                                                  // Leuchtgrafik
    add(s * 2.75, 2.25, surfR(s * 3.2), 1.0, 0.16, 0.08, 'rear');                                       // Reflektor unten
    for (const dx of [2.25, 2.95]) { add(s * dx, 1.15, RZ - 0.18, 0.62, 0.36, 0.3, 'chrome'); add(s * dx, 1.2, RZ - 0.35, 0.44, 0.24, 0.05, 'clad'); }
  }
  add(0, 4.6, RZ - 0.06, 0.6, 0.35, 0.06, 'chrome');                                                    // Emblem
  add(0, 1.05, RZ + 0.1, W - 1.2, 0.75, 0.4, 'clad');                                                   // Diffusor
  for (let k = -2; k <= 2; k++) add(k * 0.5, 1.05, RZ - 0.12, 0.07, 0.65, 0.3, 'clad');
  add(0, 2.65, RZ - 0.1, 2.0, 0.55, 0.05, 'plate');
  return m;
}

// Bonnie Blue: flache Elektro-Sportlimousine in Knallpink (nach Fotos einer deutschen E-Sportlimousine). ~5 m lang,
// 2 m breit, 1,4 m hoch. Große Flächen (Haube, Kotflügel-Oberkanten, Scheiben, Dach, Heckdeck) sind durchgehende
// schräge Platten; nur die Seiten bestehen aus Querscheiben (Stufen dort, wo sie Rundungen andeuten).
// Kotflügel vorn etwas höher als die Haube, tiefe Nase, Dachbogen, schmale Kabine, Hüfte überm Hinterrad.
function bonnieModel() {
  const m = [], W = 7.9, X = W / 2, add = (...b) => m.push(b);
  const ZF = 9.9, ZR = -9.7, FA = 5.9, RA = -5.7, AXY = 1.45, AR = 1.75, BOT = 0.7, TH = 0.3;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  // Höhe entlang einer Linie aus Punkten [z, y] (z absteigend)
  const along = (pts, z) => {
    if (z >= pts[0][0]) return pts[0][1];
    for (let k = 1; k < pts.length; k++) if (z >= pts[k][0]) { const [za, ya] = pts[k - 1], [zb, yb] = pts[k]; return lerp(yb, ya, (z - zb) / (za - zb)); }
    return pts[pts.length - 1][1];
  };
  // durchgehende Platte entlang einer Linie: Oberkante verläuft von (za, ya) nach (zb, yb)
  const plate = (x, w, za, ya, zb, yb, key, th = TH) => {
    const len = Math.hypot(za - zb, ya - yb), ang = Math.atan2(yb - ya, za - zb);   // vorne tiefer → positiv
    add(x, (ya + yb) / 2 - th / 2 - th / 2, (za + zb) / 2, w, th, len + 0.12, key, ang);
  };
  const plates = (pts, x, w, key, th) => { for (let k = 0; k < pts.length - 1; k++) plate(x, w, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], key, th); };
  // Linien (Mitte): Nase → Haube → Frontscheibe → Dachbogen → Heckscheibe → Deck
  const HOOD = [[ZF, 2.05], [8.7, 2.65], [4.3, 3.05]];
  const WIND = [[4.3, 3.05], [0.4, 5.3]];
  const ROOF = [[0.4, 5.3], [-1.6, 5.45], [-4.4, 5.3]];                          // langes Dach (Limousine, 4 Türen)
  const BACK = [[-4.4, 5.3], [-6.6, 4.65], [-8.2, 3.95]];
  const DECK = [[-8.2, 3.95], [-9.25, 3.98]];
  const CENTER = [...HOOD, ...WIND.slice(1), ...ROOF.slice(1), ...BACK.slice(1), ...DECK.slice(1), [ZR, 3.6]];
  const FEND = [[9.5, 2.95], [7.2, 3.3], [4.6, 3.32], [2.6, 3.2]];                  // Kotflügel-Oberkante (außen), nur leicht über der Haube
  const cap = z => along(CENTER, z) - TH;
  const shoulder = z => lerp(3.1, 3.35, (4.3 - z) / 12) + 0.25 * Math.max(0, 1 - Math.abs(z - RA) / 3.2);
  const wid = z => W + 0.25 * Math.max(0, 1 - Math.abs(z - RA) / 3.0) - Math.max(0, z - 8.6) * 1.5 - Math.max(0, -9.0 - z) * 1.8;
  const D = 0.45, dz = D * 1.5;
  const z0 = ZR + D / 2, FZ = z0 + Math.ceil((ZF - z0) / D - 1) * D + dz / 2, RZ = z0 - dz / 2;
  const surfR = x => Math.max(RZ, -9.0 - (W - 2 * Math.abs(x)) / 1.8 - dz / 2) - 0.06;
  const FX = 2.75, FW = 1.6;                                                          // Lage der Kotflügel-Oberkante
  for (let z = z0; z < ZF; z += D) {
    const c = cap(z), sh = shoulder(z), w = wid(z), body = Math.min(sh, c);
    let arch = 0;
    for (const a of [FA, RA]) { const d = Math.abs(z - a); if (d < AR) arch = Math.max(arch, AXY + Math.sqrt(AR * AR - d * d)); }
    if (arch) {
      add(0, BOT, z, 4.4, body - BOT, dz, 'skin');
      const a = Math.min(arch, body - 0.1);
      for (const s of [-1, 1]) add(s * (w / 2 - 0.85), a, z, 1.7, body - a, dz, 'skin');
    } else {
      add(0, BOT, z, w - 0.8, 0.45, dz, 'skin');                                                        // unten eingezogen
      add(0, BOT + 0.45, z, w, Math.max(0.1, body - BOT - 0.9), dz, 'skin');
      add(0, body - 0.45, z, w - 0.45, 0.45, dz, 'skin');
    }
    // Kotflügel-Volumen unter der Kotflügel-Platte
    if (z < 9.5 && z > 2.6) { const f = along(FEND, z) - TH; if (f > body) for (const s of [-1, 1]) add(s * FX, body - 0.05, z, FW, f - body + 0.05, dz, 'skin'); }
    if (z < 4.3 && z > -8.2 && c > body) {                                                              // Kabine (Seiten)
      const wg = lerp(6.2, 5.3, (c - 3.0) / 2.2), winTop = c - 0.22;
      if (z > -7.5 && winTop > body + 0.15) {
        const pillar = Math.abs(z + 1.4) < 0.3 || Math.abs(z + 6.0) < 0.2;                          // B-Säule, Steg vor dem kleinen Fenster
        add(0, body, z, wg, winTop - body, dz, pillar ? 'clad' : 'pane');
        add(0, winTop, z, wg - 0.2, c - winTop + 0.02, dz, 'skin');                                     // Dachkante
      } else add(0, body, z, wg, c - body + 0.02, dz, 'skin');                                          // C-Säule
    }
  }
  // ---- durchgehende Platten oben
  plates(HOOD, 0, 4.4, 'skin');                                                                         // Haube (Mitte)
  for (const s of [-1, 1]) plates(FEND, s * FX, FW + 0.1, 'skin');                                     // Kotflügel-Oberkanten
  plates(ROOF, 0, 5.4, 'skin');                                                                         // Dach in Wagenfarbe
  plates(ROOF, 0, 3.4, 'roof', TH + 0.04);                                                              // schmales Glasdach
  plates(BACK, 0, 5.2, 'skin');
  plates(BACK, 0, 4.0, 'pane', TH + 0.04);                                                              // Heckscheibe
  plates(DECK, 0, 6.5, 'skin');                                                                         // Heckdeck mit Abrisskante
  // Frontscheibe: wird nach oben schmaler (wie die Kabine), pinke A-Säulen als durchgehende Leisten an den Rändern
  const wsAt = z => lerp(6.2, 5.3, (along(WIND, z) - 3.2) / 2.1);
  for (let k = 0; k < 3; k++) {
    const za = 4.3 - k * 1.3, zb = za - 1.3, ya = along(WIND, za), yb = along(WIND, zb), wm = wsAt((za + zb) / 2);
    plate(0, wm - 0.3, za, ya, zb, yb, 'pane');
    for (const s of [-1, 1]) plate(s * (wm / 2 - 0.12), 0.32, za, ya + 0.03, zb, yb + 0.03, 'skin');
  }
  // Chromrahmen der Seitenfenster als durchgehende Linien (unten an der Schulter, oben am Dachbogen)
  const wgAt = z => lerp(6.2, 5.3, (cap(z) - 3.0) / 2.2);
  const BELT = [4.0, 1.0, -2.0, -4.5, -7.4].map(z => [z, shoulder(z) + 0.1]);
  const WTOP = [0.6, -1.6, -4.4, -6.0, -7.4].map(z => [z, cap(z) - 0.12]);
  for (const s of [-1, 1]) {
    for (let k = 0; k < BELT.length - 1; k++) { const zm = (BELT[k][0] + BELT[k + 1][0]) / 2; plate(s * (wgAt(zm) / 2 + 0.04), 0.1, BELT[k][0], BELT[k][1], BELT[k + 1][0], BELT[k + 1][1], 'chrome', 0.12); }
    for (let k = 0; k < WTOP.length - 1; k++) { const zm = (WTOP[k][0] + WTOP[k + 1][0]) / 2; plate(s * (wgAt(zm) / 2 + 0.02), 0.1, WTOP[k][0], WTOP[k][1], WTOP[k + 1][0], WTOP[k + 1][1], 'chrome', 0.1); }
  }
  for (const s of [-1, 1]) plate(s * 1.15, 0.1, 8.3, along(HOOD, 8.3) + 0.03, 4.6, along(HOOD, 4.6) + 0.03, 'crease', 0.08);   // feine Haubenkanten
  add(0, along(HOOD, 8.2) + 0.02, 8.2, 0.42, 0.06, 0.42, 'badge');                                      // Wappen
  // ---- Front: Leuchteinheiten vorn auf den Kotflügeln, senkrechte Einlässe darunter, breiter unterer Einlass
  for (const s of [-1, 1]) {
    // runde, ovale Leuchte (innen leicht tiefer): dunkler Rand, helle Glasfläche, vier kleine, dezente Leuchtpunkte
    const cx = s * 2.3, cy = 2.5;
    add(cx, cy - 0.3, FZ + 0.03, 1.1, 0.6, 0.1, 'clad'); add(cx, cy - 0.18, FZ + 0.03, 1.4, 0.36, 0.1, 'clad');   // Rand (oval)
    add(cx, cy - 0.38, FZ + 0.03, 0.7, 0.76, 0.1, 'clad');
    add(cx, cy - 0.22, FZ + 0.07, 0.95, 0.44, 0.06, 'lens'); add(cx, cy - 0.12, FZ + 0.07, 1.2, 0.24, 0.06, 'lens');   // Glas
    add(cx, cy - 0.3, FZ + 0.07, 0.55, 0.6, 0.06, 'lens');
    for (const [dx, dy] of [[-0.2, 0.12], [0.2, 0.12], [-0.2, -0.12], [0.2, -0.12]]) add(cx + dx, cy + dy - 0.05, FZ + 0.1, 0.1, 0.06, 0.04, 'drl');
    add(s * 2.75, 0.95, FZ + 0.04, 0.34, 1.35, 0.1, 'clad');
    add(s * (wid(8.0) / 2 + 0.02), 1.4, 7.9, 0.06, 1.0, 0.12, 'clad');
  }
  add(0, 0.8, FZ + 0.03, 4.8, 0.55, 0.12, 'clad');
  for (let k = 0; k < 3; k++) add(0, 0.86 + k * 0.16, FZ + 0.09, 4.6, 0.05, 0.05, 'shut');
  add(0, 0.58, FZ - 0.15, W - 1.8, 0.14, 0.6, 'clad');
  add(0, 1.45, FZ + 0.04, 1.8, 0.38, 0.05, 'plate');
  // ---- Seite
  for (const s of [-1, 1]) {
    add(s * (X + 0.02), 2.0, 3.6, 0.05, 0.85, 0.12, 'clad');
    add(s * (X - 0.02), 0.75, -0.1, 0.32, 0.4, FA - RA - 3.6, 'clad');
    for (const z of [3.2, -1.4, -5.9]) add(s * (X + 0.01), 1.2, z, 0.04, shoulder(z) - 1.5, 0.07, 'shut');
    for (const z of [0.6, -3.8]) add(s * (X + 0.02), 2.75, z, 0.04, 0.12, 0.7, 'shut');
    add(s * 3.0, shoulder(2.6) + 0.3, 2.6, 0.7, 0.1, 0.1, 'clad');
    add(s * 3.55, shoulder(2.6) + 0.2, 2.6, 0.6, 0.42, 0.75, 'skin');
  }
  add(0, 0.35, 0, 6.4, 0.4, ZF - ZR - 1.4, 'clad');
  // ---- Heck
  add(0, 3.25, RZ - 0.05, W - 1.6, 0.2, 0.08, 'rear');
  for (const s of [-1, 1]) {
    add(s * (wid(-9.2) / 2 + 0.03), 3.25, -9.05, 0.06, 0.2, 0.8, 'rear');
    add(s * 2.95, 1.45, surfR(s * 3.25) - 0.02, 0.4, 0.95, 0.08, 'clad');
    for (let k = 0; k < 3; k++) add(s * 2.95, 1.55 + k * 0.28, surfR(s * 3.25) - 0.06, 0.34, 0.06, 0.04, 'shut');
  }
  add(0, 0.6, RZ + 0.1, W - 1.4, 0.75, 0.4, 'clad');
  for (let k = -3; k <= 3; k++) add(k * 0.6, 0.6, RZ - 0.12, 0.07, 0.7, 0.3, 'clad');
  add(0, 1.75, RZ - 0.06, 1.9, 0.5, 0.05, 'plate');
  add(0, 2.85, RZ - 0.04, 0.9, 0.08, 0.04, 'chrome');
  return m;
}

// Avanti Nero: glanzschwarzer Sport-Kombi (nach Bildern eines deutschen Hochleistungs-Kombis). ~5 m lang, 1,95 m breit,
// 1,46 m hoch. Lange Haube, langes fast flaches Dach, schräge Heckklappe mit Dachspoiler, kräftig ausgestellte
// Kotflügel vorn und hinten, großer sechseckiger Wabengrill, schmale kantige Scheinwerfer mit weißem Leuchtband,
// flache rote Rückleuchten bis in die Klappe, Diffusor mit zwei großen ovalen Endrohren. Große Flächen als Platten.
function avantiModel() {
  const m = [], W = 7.8, X = W / 2, add = (...b) => m.push(b);
  const ZF = 10.0, ZR = -9.7, FA = 5.9, RA = -5.8, AXY = 1.45, AR = 1.75, BOT = 0.75, TH = 0.3;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const along = (pts, z) => {
    if (z >= pts[0][0]) return pts[0][1];
    for (let k = 1; k < pts.length; k++) if (z >= pts[k][0]) { const [za, ya] = pts[k - 1], [zb, yb] = pts[k]; return lerp(yb, ya, (z - zb) / (za - zb)); }
    return pts[pts.length - 1][1];
  };
  const plate = (x, w, za, ya, zb, yb, key, th = TH) => {
    const len = Math.hypot(za - zb, ya - yb), ang = Math.atan2(yb - ya, za - zb);
    add(x, (ya + yb) / 2 - th, (za + zb) / 2, w, th, len + 0.12, key, ang);
  };
  const plates = (pts, x, w, key, th) => { for (let k = 0; k < pts.length - 1; k++) plate(x, w, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], key, th); };
  // Mittellinie: Nase → lange Haube → Frontscheibe → langes Kombi-Dach → schräge Heckklappe → Heckkante
  const HOOD = [[ZF, 2.45], [9.0, 3.0], [3.7, 3.5]];
  const WIND = [[3.7, 3.5], [0.4, 5.45]];
  const ROOF = [[0.4, 5.45], [-3.6, 5.5], [-7.7, 5.28]];                             // Kombi: Dach reicht weit nach hinten
  const BACK = [[-7.7, 5.28], [-9.25, 3.95]];                                         // steile Heckklappe
  const CENTER = [...HOOD, ...WIND.slice(1), ...ROOF.slice(1), ...BACK.slice(1), [-9.45, 3.85], [ZR, 3.6]];
  const cap = z => along(CENTER, z) - TH;
  const shoulder = z => lerp(3.35, 3.6, (3.7 - z) / 12);                                     // Gürtellinie steigt nach hinten
  const flare = z => 0.32 * Math.max(0, ...[FA, RA].map(c => 1 - Math.abs(z - c) / 2.8));   // ausgestellte Kotflügel
  const wid = z => W - 0.35 + flare(z) - Math.max(0, z - 8.9) * 1.5 - Math.max(0, -9.0 - z) * 1.8;
  const D = 0.45, dz = D * 1.5;
  const z0 = ZR + D / 2, FZ = z0 + Math.ceil((ZF - z0) / D - 1) * D + dz / 2, RZ = z0 - dz / 2;
  const wgAt = c => lerp(6.6, 5.7, (c - 3.4) / 2.0);
  for (let z = z0; z < ZF; z += D) {
    const c = cap(z), sh = shoulder(z), w = wid(z), body = Math.min(sh, c);
    let arch = 0;
    for (const a of [FA, RA]) { const d = Math.abs(z - a); if (d < AR) arch = Math.max(arch, AXY + Math.sqrt(AR * AR - d * d)); }
    if (arch) {
      add(0, BOT, z, 4.4, body - BOT, dz, 'skin');
      const a = Math.min(arch, body - 0.1);
      for (const s of [-1, 1]) add(s * (w / 2 - 0.85), a, z, 1.7, body - a, dz, 'skin');
    } else {
      add(0, BOT, z, w - 0.7, 0.45, dz, 'skin');
      add(0, BOT + 0.45, z, w, Math.max(0.1, body - BOT - 0.9), dz, 'skin');
      add(0, body - 0.45, z, w - 0.45, 0.45, dz, 'skin');
    }
    if (z < 3.7 && z > -9.25 && c > body) {                                                         // Kabine
      const wg = wgAt(c), winTop = c - 0.2;
      if (z > -7.9 && winTop > body + 0.15) {
        const pillar = Math.abs(z + 0.9) < 0.3 || Math.abs(z + 5.0) < 0.2;                        // B- und C-Säule schwarz
        add(0, body, z, wg, winTop - body, dz, pillar ? 'clad' : 'pane');
        add(0, winTop, z, wg - 0.15, c - winTop + 0.02, dz, 'skin');
      } else add(0, body, z, wg, c - body + 0.02, dz, 'skin');                                       // D-Säule
    }
  }
  // ---- Flächen oben
  plates(HOOD, 0, W - 0.6, 'skin');
  for (let k = 0; k < 3; k++) {                                                                      // Frontscheibe, nach oben schmaler
    const za = 3.7 - k * 1.1, zb = za - 1.1, ya = along(WIND, za), yb = along(WIND, zb), wm = wgAt((ya + yb) / 2);
    plate(0, wm - 0.3, za, ya, zb, yb, 'pane');
    for (const s of [-1, 1]) plate(s * (wm / 2 - 0.12), 0.32, za, ya + 0.03, zb, yb + 0.03, 'clad');   // schwarze A-Säule
  }
  plates(ROOF, 0, 5.6, 'skin');
  for (const s of [-1, 1]) plates(ROOF, s * 2.55, 0.28, 'clad', TH + 0.12);                          // Dachreling
  plates(BACK, 0, 6.0, 'skin'); plates(BACK, 0, 4.6, 'pane', TH + 0.04);                             // deckt die Stufen der D-Säulen ab                             // Heckklappe mit Scheibe
  plate(0, 5.0, -7.55, 5.43, -8.35, 5.28, 'clad', 0.18);                                              // Dachspoiler
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {                                             // Haubenkanten
    const za = 8.6 - k * 2.4, zb = za - 2.4; plate(s * 1.3, 0.1, za, along(HOOD, za) + 0.03, zb, along(HOOD, zb) + 0.03, 'crease', 0.08);
  }
  // Fensterrahmen schwarz (durchgehend), Gürtellinie
  const BELT = [3.4, 0.0, -3.5, -7.9].map(z => [z, shoulder(z) + 0.1]);
  const WTOP = [0.6, -3.6, -7.7, -7.9].map(z => [z, cap(z) - 0.1]);
  for (const s of [-1, 1]) {
    for (let k = 0; k < BELT.length - 1; k++) plate(s * (wgAt(cap((BELT[k][0] + BELT[k + 1][0]) / 2)) / 2 + 0.04), 0.1, BELT[k][0], BELT[k][1], BELT[k + 1][0], BELT[k + 1][1], 'clad', 0.12);
    for (let k = 0; k < WTOP.length - 1; k++) plate(s * (wgAt(cap((WTOP[k][0] + WTOP[k + 1][0]) / 2)) / 2 + 0.02), 0.1, WTOP[k][0], WTOP[k][1], WTOP[k + 1][0], WTOP[k + 1][1], 'clad', 0.1);
  }
  // ---- Front: sechseckiger Wabengrill, kantige Scheinwerfer mit Leuchtband, große Einlässe, Lippe
  add(0, 0.95, FZ + 0.04, 3.6, 1.45, 0.1, 'grille');                                                // Grill unten breit
  add(0, 2.4, FZ + 0.02, 3.0, 0.35, 0.1, 'grille'); add(0, 2.75, FZ - 0.05, 2.4, 0.25, 0.1, 'grille');   // oben schmaler (Sechseck)
  for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2 === 0) add(-1.5 + i * 0.375, 1.05 + j * 0.27, FZ + 0.1, 0.2, 0.14, 0.04, 'mesh');
  add(0, 2.62, FZ + 0.1, 3.7, 0.06, 0.05, 'frame'); add(0, 0.92, FZ + 0.1, 3.7, 0.06, 0.05, 'frame');
  add(0, 2.05, FZ + 0.12, 0.8, 0.22, 0.04, 'badge');                                                  // schlichtes Emblem
  for (const s of [-1, 1]) {
    add(s * 2.85, 2.05, FZ + 0.02, 1.7, 0.42, 0.1, 'clad');                                         // Scheinwerfer (kantig)
    add(s * 2.95, 2.3, FZ + 0.08, 1.45, 0.08, 0.05, 'drl');                                         // Leuchtband oben
    add(s * 3.6, 2.12, FZ + 0.08, 0.12, 0.25, 0.05, 'drl');                                         // Haken nach unten außen
    add(s * 2.85, 2.08, FZ + 0.08, 0.9, 0.16, 0.04, 'lens');
    add(s * 2.95, 0.85, FZ + 0.02, 1.5, 1.05, 0.1, 'grille');                                        // große Lufteinlässe
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) add(s * 2.95 - 0.55 + i * 0.37, 0.92 + j * 0.3, FZ + 0.08, 0.2, 0.14, 0.04, 'mesh');
    add(s * 3.75, 0.85, FZ - 0.1, 0.12, 1.05, 0.3, 'clad');                                          // Luftleitblech außen
  }
  add(0, 0.55, FZ - 0.15, W - 1.6, 0.14, 0.6, 'clad');                                               // Lippe
  // ---- Seite: Schweller, Türfugen, Griffe, Spiegel
  for (const s of [-1, 1]) {
    add(s * (X - 0.12), 0.8, -0.1, 0.32, 0.4, FA - RA - 3.6, 'clad');
    for (const z of [3.4, -0.9, -5.0]) add(s * (wid(z) / 2 + 0.01), 1.2, z, 0.04, shoulder(z) - 1.4, 0.07, 'shut');
    for (const z of [0.6, -3.6]) add(s * (wid(z) / 2 + 0.02), 2.85, z, 0.04, 0.12, 0.7, 'frame');
    add(s * 3.25, shoulder(2.9) + 0.3, 2.9, 0.7, 0.1, 0.1, 'clad');
    add(s * 3.75, shoulder(2.9) + 0.2, 2.9, 0.6, 0.45, 0.8, 'clad');                                // schwarze Spiegel
  }
  add(0, 0.35, 0, 6.4, 0.45, ZF - ZR - 1.4, 'clad');
  // ---- Heck: flache Rückleuchten bis in die Klappe, Emblem, Diffusor mit zwei großen ovalen Endrohren
  const RY = 3.2;
  for (const s of [-1, 1]) {
    add(s * 2.55, RY, RZ - 0.04, 2.1, 0.42, 0.08, 'clad');
    add(s * 2.6, RY + 0.08, RZ - 0.08, 1.9, 0.16, 0.05, 'rear'); add(s * 1.8, RY + 0.24, RZ - 0.08, 0.6, 0.1, 0.05, 'rear');   // Leuchtgrafik
    add(s * (wid(-9.2) / 2 + 0.02), RY + 0.05, -9.0, 0.06, 0.3, 0.9, 'rear');
    add(s * 2.7, 0.75, RZ - 0.2, 1.05, 0.55, 0.35, 'frame'); add(s * 2.7, 0.8, RZ - 0.38, 0.85, 0.42, 0.05, 'clad');   // ovales Endrohr
    add(s * 2.7, 0.65, RZ - 0.2, 0.8, 0.75, 0.35, 'frame');
  }
  add(0, RY + 0.12, RZ - 0.06, 0.8, 0.2, 0.04, 'badge');
  add(0, 0.55, RZ + 0.1, W - 1.4, 0.75, 0.4, 'clad');
  for (let k = -2; k <= 2; k++) add(k * 0.55, 0.55, RZ - 0.12, 0.07, 0.7, 0.3, 'clad');
  add(0, 1.7, RZ - 0.06, 1.9, 0.5, 0.05, 'plate');
  return m;
}

// Goldene Stunde (mythisch, nur als Belohnung für 1 Stunde Spielzeit): silberner Sechsrad-Geländewagen
// (nach Fotos eines Luxus-Geländewagens mit drei Achsen). ~5,9 m lang, 2,1 m breit (mit Verbreiterungen 2,4 m), 2,25 m hoch.
// Kastenform aus glatten Flächen: senkrechter Grill mit Querstreben, runde Scheinwerfer, Blinker auf den Kotflügeln,
// Dachblende mit Lichtleiste, kurze Kabine mit 4 Türen, lange Ladefläche mit Chrom-Überrollbügel, riesige Räder unter
// eckigen schwarzen Radlauf-Verbreiterungen, Chrom-Trittbretter, Chrom-Rohr hinten.
function goldModel() {
  const m = [], add = (...b) => m.push(b);
  const W = 8.0, X = W / 2, ZF = 11.7, ZR = -11.7, FA = 6.3, MA = -5.3, RA = -9.5, WR = 2.0;
  const BOT = 3.4, BELT = 6.3, ROOF = 8.9, CAB_F = 3.6, CAB_R = -3.7;
  // ---- Fahrgestell und Karosserie (Kasten)
  add(0, 2.2, -1.5, 5.4, 1.2, 20, 'chassis');                                                      // Leiterrahmen, Achsen sichtbar
  add(0, BOT, (ZF + CAB_R) / 2 + 0.0, W, BELT - BOT, ZF - CAB_R, 'skin');                           // Vorderwagen + Kabine bis zur Gürtellinie
  add(0, BELT, (4.0 + ZF - 0.3) / 2, W - 0.3, 0.25, ZF - 0.3 - 4.0, 'skin');                       // flache Haube
  add(0, BELT + 0.2, 8.0, 3.2, 0.35, 5.0, 'skin');                                                // Haubenwölbung
  for (const s of [-1, 1]) add(s * 1.0, BELT + 0.3, 9.6, 0.9, 0.12, 1.2, 'clad');                  // Lufteinlässe auf der Haube
  // Kabine
  add(0, BELT, (CAB_F + CAB_R) / 2 - 0.2, W - 0.4, ROOF - BELT, CAB_F - CAB_R - 0.4, 'skin');
  add(0, ROOF, (CAB_F + CAB_R) / 2 - 0.2, W - 0.2, 0.3, CAB_F - CAB_R, 'skin');                    // Dach
  add(0, ROOF - 0.15, CAB_F + 0.4, W - 0.2, 0.55, 1.2, 'clad');                                    // Dachblende über der Frontscheibe
  add(0, ROOF + 0.05, CAB_F + 1.02, 2.4, 0.18, 0.05, 'drl');                                       // Lichtleiste
  add(0, BELT + 0.15, CAB_F + 0.05, W - 1.4, ROOF - BELT - 0.5, 0.3, 'pane', 0.08);               // fast senkrechte Frontscheibe
  for (const s of [-1, 1]) add(s * (X - 0.45), BELT, CAB_F + 0.1, 0.5, ROOF - BELT, 0.4, 'skin');  // A-Säulen
  // Seitenfenster (vorn, hinten, kleines drittes), Säulen in Wagenfarbe
  for (const s of [-1, 1]) {
    for (const [z0, z1] of [[3.2, 0.4], [0.0, -2.4], [-2.8, -3.5]]) add(s * (X - 0.18), BELT + 0.35, (z0 + z1) / 2, 0.06, ROOF - BELT - 0.75, z0 - z1, 'pane');
    add(s * (X + 0.02), 5.05, 3.0, 0.06, 0.32, 15.2, 'clad');                                       // schwarze Zierleiste
    for (const z of [3.6, 0.2, -2.6]) add(s * (X + 0.02), BOT + 0.3, z, 0.04, ROOF - BOT - 0.6, 0.07, 'shut');   // Türfugen
    for (const z of [1.2, -1.6]) add(s * (X + 0.04), 5.6, z, 0.05, 0.15, 0.7, 'chrome');             // Türgriffe
    add(s * (X + 0.5), BELT + 0.6, 3.3, 0.6, 0.6, 0.9, 'clad');                                     // Spiegel
    add(s * (X + 0.7), 3.0, (FA - 2.6 + MA + 2.6) / 2, 1.0, 0.18, FA - MA - 5.6, 'chrome');         // Trittbrett
    add(s * (X - 0.4), BELT + 0.02, 10.6, 0.5, 0.25, 0.6, 'blink');                                 // Blinker oben auf dem Kotflügel
  }
  // ---- Ladefläche mit Bordwänden und Chrom-Überrollbügel
  const BZ0 = CAB_R - 0.1, BZ1 = ZR + 0.2;
  add(0, BOT, (BZ0 + BZ1) / 2, W, 1.5, BZ0 - BZ1, 'skin');                                         // Boden/Unterbau
  for (const s of [-1, 1]) add(s * (X - 0.2), BOT + 1.5, (BZ0 + BZ1) / 2, 0.4, BELT - BOT - 1.5, BZ0 - BZ1, 'skin');   // Bordwände
  add(0, BOT + 1.5, BZ1 + 0.2, W, BELT - BOT - 1.5, 0.4, 'skin');                                  // Heckklappe
  add(0, BOT + 1.5, (BZ0 + BZ1) / 2, W - 0.8, 0.1, BZ0 - BZ1 - 0.4, 'bed');                         // Ladeboden
  for (const s of [-1, 1]) {
    add(s * (X - 0.5), BELT, -4.2, 0.3, ROOF - BELT + 0.1, 0.3, 'chrome');                            // senkrechte Bügelstütze an der Kabine
    const len = Math.hypot(5.6, ROOF - BELT), ang = Math.atan2(ROOF - BELT, 5.6);
    add(s * (X - 0.5), (ROOF + BELT) / 2 - 0.15, -4.2 - 2.8, 0.3, 0.3, len, 'chrome', -ang);          // schräg nach hinten unten
  }
  add(0, ROOF - 0.2, -4.2, W - 1.0, 0.3, 0.3, 'chrome');                                            // Querrohr oben
  // ---- Radlauf-Verbreiterungen (eckig, schwarz): oben gerade, vorn/hinten schräg
  for (const [c, len] of [[FA, 5.4], [(MA + RA) / 2, MA - RA + 5.4]]) for (const s of [-1, 1]) {       // vorn eine, hinten eine lange über beide Räder
    const x = s * (X + 0.45), top = WR * 2 + 0.55;
    add(x, top, c, 1.0, 0.35, Math.abs(len) - 2.4, 'clad');
    for (const d of [-1, 1]) add(x, top - 1.05, c + d * (Math.abs(len) / 2 - 0.75), 1.0, 0.35, 2.4, 'clad', d * 0.75);
  }
  // ---- Front: Grill mit Querstreben, runde Scheinwerfer, Stoßfänger mit Chrombügeln, Unterfahrschutz
  add(0, 4.3, ZF + 0.05, 3.9, 1.9, 0.12, 'chrome');
  add(0, 4.45, ZF + 0.1, 3.6, 1.6, 0.1, 'grille');
  for (let k = 0; k < 5; k++) add(0, 4.6 + k * 0.32, ZF + 0.16, 3.6, 0.07, 0.05, 'chrome');
  add(0, 5.1, ZF + 0.2, 0.7, 0.7, 0.05, 'badge');                                                    // Emblem (schlicht)
  for (const s of [-1, 1]) {
    add(s * 2.95, 4.65, ZF + 0.05, 1.2, 1.2, 0.12, 'chrome'); add(s * 2.95, 4.5, ZF + 0.05, 0.9, 1.5, 0.12, 'chrome');   // runder Scheinwerfer: Ring
    add(s * 2.95, 4.75, ZF + 0.1, 0.95, 1.0, 0.08, 'light'); add(s * 2.95, 4.62, ZF + 0.1, 0.72, 1.26, 0.08, 'light');
    add(s * 2.95, 4.2, ZF + 0.12, 1.0, 0.12, 0.05, 'drl');                                         // Tagfahrlicht darunter
    add(s * 1.6, 2.7, ZF + 0.45, 0.3, 1.5, 0.3, 'chrome');                                         // Chrombügel
  }
  add(0, 2.85, ZF + 0.25, W + 0.4, 1.2, 0.6, 'clad');                                                // Stoßfänger
  add(0, 2.3, ZF + 0.1, W - 1.6, 0.45, 0.9, 'chrome', -0.3);                                         // Unterfahrschutz
  // ---- Heck: eckige rote Leuchten oben an der Klappe, Emblem, Nummernschild, Chrom-Rohr als Stoßstange
  // ---- Details: Front
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) add(-1.6 + i * 0.4, 4.55 + j * 0.38, ZF + 0.14, 0.2, 0.18, 0.03, 'mesh');   // Gitter hinter den Streben
  for (const s of [-1, 1]) {
    add(s * 2.95, 4.95, ZF + 0.15, 0.4, 0.4, 0.05, 'lens');                                            // Linse im Scheinwerfer
    add(s * 2.7, 2.95, ZF + 0.58, 0.6, 0.4, 0.05, 'fog');                                              // Nebelscheinwerfer
    add(s * 3.5, 2.5, ZF + 0.5, 0.3, 0.3, 0.4, 'spring');                                              // Abschlepphaken (rot)
    for (let k = 0; k < 3; k++) add(s * (1.2 + k * 0.5), 2.95, ZF + 0.57, 0.3, 0.5, 0.04, 'mesh');      // Einlässe im Stoßfänger
  }
  for (const s of [-1, 1]) { const len = 1.8; add(s * 1.1, BELT + 0.35, CAB_F + 0.35, len, 0.08, 0.08, 'clad'); }   // Scheibenwischer
  add(2.6, BELT + 0.25, CAB_F + 0.6, 0.06, 2.2, 0.06, 'clad');                                         // Antenne
  // ---- Details: Seite
  for (const s of [-1, 1]) {
    for (const z of [3.5, 0.1]) for (const y of [4.1, 7.6]) add(s * (X + 0.06), y, z, 0.12, 0.45, 0.35, 'clad');   // außenliegende Türscharniere
    for (const [z0, z1] of [[3.2, 0.4], [0.0, -2.4], [-2.8, -3.5]]) {                                // Gummirahmen der Fenster
      add(s * (X - 0.14), BELT + 0.3, (z0 + z1) / 2, 0.06, 0.08, z0 - z1 + 0.1, 'clad');
      add(s * (X - 0.14), ROOF - 0.42, (z0 + z1) / 2, 0.06, 0.08, z0 - z1 + 0.1, 'clad');
    }
    add(s * (X + 0.03), 5.9, 5.0, 0.04, 0.18, 0.9, 'chrome');                                          // Emblem am Kotflügel
    add(s * (X + 0.03), 4.3, 4.6, 0.04, 0.4, 0.9, 'clad');                                              // Lüftungsschlitz
    add(s * (X + 0.55), 2.5, MA + 2.6, 0.4, 0.4, 1.2, 'chrome');                                       // Seitenauspuff vor dem Mittelrad
    add(s * (X + 0.55), 2.55, MA + 3.25, 0.3, 0.3, 0.05, 'clad');
    add(s * (X + 0.7), 3.2, (FA - 2.6 + MA + 2.6) / 2, 1.05, 0.06, FA - MA - 5.8, 'clad');            // Trittfläche (Riffelstreifen)
  }
  // ---- Details: Fahrwerk (Achsen, Differenziale, rote Federbeine)
  for (const z of [FA, MA, RA]) {
    add(0, 1.85, z, 7.2, 0.4, 0.4, 'chassis');
    add(0, 1.55, z, 1.2, 0.9, 1.0, 'chassis');
    for (const s of [-1, 1]) add(s * 2.9, 2.2, z + 0.9, 0.35, 1.7, 0.35, 'spring');
  }
  // ---- Details: Ladefläche und Heck
  for (const s of [-1, 1]) add(s * (X - 0.2), BELT - 0.05, (BZ0 + BZ1) / 2, 0.5, 0.12, BZ0 - BZ1, 'clad');   // Kantenschutz der Bordwände
  add(0, ROOF - 1.4, -4.2, W - 1.0, 0.25, 0.25, 'chrome');                                           // zweites Querrohr am Bügel
  add(0, BELT - 0.45, ZR + 0.08, 1.1, 0.2, 0.05, 'clad');                                            // Griff der Heckklappe
  for (const s of [-1, 1]) add(s * 3.3, 3.55, ZR + 0.08, 0.7, 0.18, 0.05, 'spring');                 // Reflektoren
  add(0, 2.65, ZR - 0.5, 0.5, 0.4, 0.6, 'chassis');                                                  // Anhängerkupplung
  for (const s of [-1, 1]) { add(s * 3.2, 5.3, ZR + 0.12, 1.0, 0.55, 0.1, 'rear'); add(s * 3.2, 5.4, ZR + 0.08, 0.6, 0.3, 0.05, 'chrome'); }
  add(0, 5.0, ZR + 0.12, 1.6, 0.25, 0.05, 'chrome');
  add(0, 4.1, ZR + 0.12, 2.0, 0.55, 0.05, 'plate');
  add(0, 3.0, ZR - 0.35, W + 0.2, 0.5, 0.5, 'chrome');                                                // Rohr-Stoßstange
  add(0, 3.3, ZR + 0.1, W - 0.4, 0.4, 0.3, 'clad');
  return m;
}

// AnikAchter: großer Luxus-SUV (nach Fotos), zweifarbig dunkelgrün (oben) / beige (unten). ~5,3 m lang, 2 m breit, 1,8 m hoch.
// Große Flächen als durchgehende Platten: lange Haube, Frontscheibe, langes Dach, steile Heckscheibe mit Spoiler.
// Riesiger Chromgrill mit senkrechten Streben, schmale Scheinwerfer, breiter Chromrahmen um die Fenster,
// Chrom an Schweller und Radläufen, Turbinenfelgen, schmale Rückleuchten, Chrom-Endrohrblenden.
function anikModel() {
  const m = [], W = 8.0, X = W / 2, add = (...b) => m.push(b);
  const ZF = 10.4, ZR = -10.4, FA = 6.6, RA = -6.6, AXY = 1.75, AR = 2.0, BOT = 1.3, TH = 0.3, SPLIT = 3.4;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const along = (pts, z) => {
    if (z >= pts[0][0]) return pts[0][1];
    for (let k = 1; k < pts.length; k++) if (z >= pts[k][0]) { const [za, ya] = pts[k - 1], [zb, yb] = pts[k]; return lerp(yb, ya, (z - zb) / (za - zb)); }
    return pts[pts.length - 1][1];
  };
  const plate = (x, w, za, ya, zb, yb, key, th = TH) => {
    const len = Math.hypot(za - zb, ya - yb), ang = Math.atan2(yb - ya, za - zb);
    add(x, (ya + yb) / 2 - th, (za + zb) / 2, w, th, len + 0.12, key, ang);
  };
  const plates = (pts, x, w, key, th) => { for (let k = 0; k < pts.length - 1; k++) plate(x, w, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], key, th); };
  const HOOD = [[ZF, 4.4], [9.5, 4.95], [3.4, 5.35]];
  const WIND = [[3.4, 5.35], [0.4, 7.15]];
  const ROOF = [[0.4, 7.15], [-4.0, 7.25], [-8.3, 7.0]];
  const BACK = [[-8.3, 7.0], [-9.95, 5.4]];
  const CENTER = [...HOOD, ...WIND.slice(1), ...ROOF.slice(1), ...BACK.slice(1), [ZR, 4.9]];
  const cap = z => along(CENTER, z) - TH;
  const shoulder = z => lerp(5.2, 5.45, (3.4 - z) / 13);
  const wid = z => W - Math.max(0, z - 9.4) * 1.3 - Math.max(0, -9.6 - z) * 1.6;
  const wgAt = c => lerp(7.3, 6.4, (c - 5.3) / 1.9);
  const D = 0.45, dz = D * 1.5;
  const z0 = ZR + D / 2, FZ = z0 + Math.ceil((ZF - z0) / D - 1) * D + dz / 2, RZ = z0 - dz / 2;
  for (let z = z0; z < ZF; z += D) {
    const c = cap(z), w = wid(z), body = Math.min(shoulder(z), c);
    let arch = 0;
    for (const a of [FA, RA]) { const d = Math.abs(z - a); if (d < AR) arch = Math.max(arch, AXY + Math.sqrt(AR * AR - d * d)); }
    const two = (x, y0, y1, ww, key = null) => {                                                    // unten beige, oben grün
      if (y1 <= y0) return;
      if (y0 < SPLIT) add(x, y0, z, ww, Math.min(y1, SPLIT) - y0, dz, key ?? 'tone');
      if (y1 > SPLIT) add(x, Math.max(y0, SPLIT), z, ww, y1 - Math.max(y0, SPLIT), dz, key ?? 'skin');
    };
    if (arch) {
      two(0, BOT, body, 4.6);
      const a = Math.min(arch, body - 0.1);
      for (const s of [-1, 1]) two(s * (w / 2 - 0.8), a, body, 1.6);
    } else {
      add(0, BOT, z, w - 0.6, 0.45, dz, 'tone');
      two(0, BOT + 0.45, body - 0.45, w);
      add(0, body - 0.45, z, w - 0.45, 0.45, dz, 'skin');
    }
    if (z < 3.4 && z > -9.95 && c > body) {                                                         // Kabine
      const wg = wgAt(c), winTop = c - 0.22;
      if (z > -9.3 && winTop > body + 0.15) {
        const pillar = Math.abs(z + 1.0) < 0.3 || Math.abs(z + 5.6) < 0.22;
        add(0, body, z, wg, winTop - body, dz, pillar ? 'pane2' : 'pane');
        add(0, winTop, z, wg - 0.15, c - winTop + 0.02, dz, 'skin');
      } else add(0, body, z, wg, c - body + 0.02, dz, 'skin');
    }
  }
  // ---- glatte Radlauf-Bögen (dunkle Einfassung, außen Chromkante) – decken die Stufen der Scheiben ab
  for (const c of [FA, RA]) for (const s of [-1, 1]) {
    const pts = [];
    for (let n = 0; n <= 8; n++) { const a = n / 8 * Math.PI; pts.push([c + Math.cos(a) * (AR + 0.28), AXY + Math.sin(a) * (AR + 0.28)]); }
    plates(pts, s * (wid(c) / 2 - 0.05), 0.3, 'clad', 0.6);
    const pc = pts.map(([z, y]) => [c + (z - c) * 1.17, AXY + (y - AXY) * 1.17]);
    plates(pc, s * (wid(c) / 2 + 0.03), 0.14, 'chrome', 0.14);
  }
  // ---- Flächen oben
  plates(HOOD, 0, W - 0.5, 'skin');
  for (let k = 0; k < 3; k++) {
    const za = 3.4 - k * 1.0, zb = za - 1.0, ya = along(WIND, za), yb = along(WIND, zb), wm = wgAt((ya + yb) / 2);
    plate(0, wm - 0.3, za, ya, zb, yb, 'pane');
    for (const s of [-1, 1]) plate(s * (wm / 2 - 0.12), 0.32, za, ya + 0.03, zb, yb + 0.03, 'skin');
  }
  plates(ROOF, 0, 6.6, 'skin');
  for (const s of [-1, 1]) plates(ROOF, s * 3.05, 0.22, 'chrome', TH + 0.14);                        // Dachreling (Chrom)
  plates(BACK, 0, 6.6, 'skin'); plates(BACK, 0, 5.4, 'pane', TH + 0.04);
  plate(0, 6.0, -8.1, 7.3, -8.9, 7.15, 'skin', 0.2);                                                 // Dachspoiler
  for (const s of [-1, 1]) plate(s * 1.3, 0.1, 9.2, along(HOOD, 9.2) + 0.03, 4.0, along(HOOD, 4.0) + 0.03, 'crease', 0.08);   // Haubenkanten
  add(0, along(HOOD, 9.6) + 0.05, 9.6, 0.12, 0.5, 0.12, 'chrome'); add(0, along(HOOD, 9.6) + 0.5, 9.6, 0.45, 0.45, 0.06, 'chrome');   // Kühlerfigur
  // ---- breiter Chromrahmen um die Fenster (unten Gürtellinie, oben Dachlinie, vorn und hinten)
  const BELT = [3.2, 0.0, -4.5, -9.3].map(z => [z, shoulder(z) + 0.1]);
  const WTOP = [0.6, -4.0, -8.3, -9.3].map(z => [z, cap(z) - 0.12]);
  for (const s of [-1, 1]) {
    for (let k = 0; k < BELT.length - 1; k++) plate(s * (wgAt(cap((BELT[k][0] + BELT[k + 1][0]) / 2)) / 2 + 0.05), 0.12, BELT[k][0], BELT[k][1], BELT[k + 1][0], BELT[k + 1][1], 'chrome', 0.16);
    for (let k = 0; k < WTOP.length - 1; k++) plate(s * (wgAt(cap((WTOP[k][0] + WTOP[k + 1][0]) / 2)) / 2 + 0.03), 0.12, WTOP[k][0], WTOP[k][1], WTOP[k + 1][0], WTOP[k + 1][1], 'chrome', 0.14);
    add(s * (X + 0.04), BOT + 0.25, -0.1, 0.08, 0.2, FA - RA - 4.2, 'chrome');                        // Chromleiste am Schweller
    for (const z of [3.2, -1.0, -5.8]) add(s * (X + 0.01), BOT + 0.5, z, 0.04, shoulder(z) - BOT - 0.6, 0.07, 'shut');   // Türfugen
    for (const z of [1.4, -3.4]) add(s * (X + 0.03), 4.75, z, 0.06, 0.14, 0.8, 'chrome');             // Türgriffe
    add(s * 3.6, shoulder(2.8) + 0.25, 2.8, 0.7, 0.5, 0.9, 'skin');                                   // Spiegel
    add(s * 3.25, shoulder(2.8) + 0.35, 2.8, 0.5, 0.12, 0.5, 'clad');
  }
  // ---- Front: riesiger aufrechter Chromgrill mit senkrechten Streben, schmale Scheinwerfer, Einlass mit Chrom
  add(0, 1.95, FZ + 0.06, 3.4, 2.55, 0.16, 'chrome');                                              // Rahmen
  add(0, 2.1, FZ + 0.12, 3.1, 2.25, 0.1, 'grille');
  for (let k = -9; k <= 9; k++) add(k * 0.165, 2.15, FZ + 0.18, 0.08, 2.15, 0.06, 'chrome');      // senkrechte Streben
  for (const s of [-1, 1]) {
    add(s * 2.85, 3.85, FZ - 0.05, 1.7, 0.42, 0.12, 'clad');                                       // schmaler Scheinwerfer
    add(s * 2.85, 3.95, FZ + 0.03, 1.5, 0.16, 0.05, 'lens');
    add(s * 2.95, 3.88, FZ + 0.05, 1.4, 0.07, 0.05, 'drl');                                         // Leuchtband
    add(s * 3.0, 1.6, FZ + 0.02, 1.2, 0.9, 0.1, 'grille');                                          // seitlicher Einlass
    add(s * 3.0, 1.55, FZ + 0.07, 1.25, 0.08, 0.05, 'chrome');
  }
  add(0, 1.25, FZ + 0.04, W - 1.6, 0.6, 0.12, 'grille');                                            // breiter unterer Einlass
  for (let k = 0; k < 3; k++) add(0, 1.32 + k * 0.17, FZ + 0.1, W - 1.8, 0.05, 0.05, 'chrome');
  add(0, 1.0, FZ - 0.1, W - 1.2, 0.2, 0.5, 'chrome');                                               // Chrom-Lippe
  // ---- Heck: schmale Rückleuchten, Chromleiste, Chrom-Endrohrblenden, Chrom unten
  for (const s of [-1, 1]) {
    add(s * 2.6, 4.55, RZ - 0.04, 2.2, 0.3, 0.08, 'clad'); add(s * 2.65, 4.6, RZ - 0.08, 2.0, 0.16, 0.05, 'rear');
    add(s * (wid(-9.9) / 2 + 0.02), 4.6, -9.6, 0.06, 0.2, 1.0, 'rear');
    add(s * 2.6, 1.15, RZ - 0.12, 1.5, 0.4, 0.2, 'chrome'); add(s * 2.6, 1.2, RZ - 0.24, 1.2, 0.25, 0.05, 'clad');   // Endrohrblende
  }
  add(0, 4.15, RZ - 0.06, 2.6, 0.1, 0.05, 'chrome');
  add(0, 4.6, RZ - 0.06, 0.6, 0.18, 0.05, 'chrome');                                                 // Schriftzug
  add(0, 2.4, RZ - 0.06, 2.0, 0.55, 0.05, 'plate');
  add(0, 1.6, RZ - 0.08, W - 1.4, 0.12, 0.08, 'chrome');
  add(0, 0.95, RZ + 0.1, W - 1.2, 0.5, 0.4, 'tone');
  add(0, 0.7, 0, 6.6, 0.6, ZF - ZR - 2, 'clad');                                                    // Unterboden
  return m;
}

// Polarwolf: silbernes Elektro-Coupé-SUV (Heck/Seite nach Foto, Front eigener Entwurf). ~4,9 m lang, 2 m breit, 1,6 m hoch.
// Komplett schwarzer Glasaufbau, coupéhaft abfallendes Dach, kurzes Heck mit Abrisskante und durchgehendem
// Leuchtband direkt darunter, schwarze Radlauf- und Schwellerverkleidung, Front ohne Grill mit durchgehendem Lichtband.
function polarModel() {
  const m = [], W = 7.9, X = W / 2, add = (...b) => m.push(b);
  const ZF = 9.8, ZR = -9.8, FA = 6.0, RA = -6.0, AXY = 1.8, AR = 2.05, BOT = 1.45, TH = 0.3;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const along = (pts, z) => {
    if (z >= pts[0][0]) return pts[0][1];
    for (let k = 1; k < pts.length; k++) if (z >= pts[k][0]) { const [za, ya] = pts[k - 1], [zb, yb] = pts[k]; return lerp(yb, ya, (z - zb) / (za - zb)); }
    return pts[pts.length - 1][1];
  };
  const plate = (x, w, za, ya, zb, yb, key, th = TH) => {
    const len = Math.hypot(za - zb, ya - yb), ang = Math.atan2(yb - ya, za - zb);
    add(x, (ya + yb) / 2 - th, (za + zb) / 2, w, th, len + 0.12, key, ang);
  };
  const plates = (pts, x, w, key, th) => { for (let k = 0; k < pts.length - 1; k++) plate(x, w, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], key, th); };
  // Mittellinie: kurze Nase → Haube → Frontscheibe → coupéhaftes Dach → langes Fließheck → Abrisskante → Heckfläche
  const HOOD = [[ZF, 4.1], [9.0, 4.6], [3.4, 5.05]];
  const WIND = [[3.4, 5.05], [0.4, 6.9]];
  const ROOF = [[0.4, 6.9], [-2.6, 6.95], [-6.3, 6.2]];
  const BACK = [[-6.3, 6.2], [-8.9, 5.15]];
  const DUCK = [[-8.9, 5.15], [-9.65, 5.25]];                                                         // Abrisskante (Entenbürzel)
  const CENTER = [...HOOD, ...WIND.slice(1), ...ROOF.slice(1), ...BACK.slice(1), ...DUCK.slice(1), [ZR, 5.0]];
  const cap = z => along(CENTER, z) - TH;
  const shoulder = z => lerp(4.85, 5.15, (3.4 - z) / 12) + 0.18 * Math.max(0, 1 - Math.abs(z - RA) / 3.2);   // Hüfte hinten
  const wid = z => W + 0.2 * Math.max(0, 1 - Math.abs(z - RA) / 3.0) - Math.max(0, z - 8.9) * 1.5 - Math.max(0, -9.0 - z) * 1.6;
  const wgAt = c => lerp(7.1, 5.9, (c - 5.0) / 1.8);
  const D = 0.45, dz = D * 1.5;
  const z0 = ZR + D / 2, FZ = z0 + Math.ceil((ZF - z0) / D - 1) * D + dz / 2, RZ = z0 - dz / 2;
  for (let z = z0; z < ZF; z += D) {
    const c = cap(z), w = wid(z), body = Math.min(shoulder(z), c);
    let arch = 0;
    for (const a of [FA, RA]) { const d = Math.abs(z - a); if (d < AR) arch = Math.max(arch, AXY + Math.sqrt(AR * AR - d * d)); }
    if (arch) {
      add(0, BOT, z, 4.4, body - BOT, dz, 'skin');
      const a = Math.min(arch, body - 0.1);
      for (const s of [-1, 1]) add(s * (w / 2 - 0.8), a, z, 1.6, body - a, dz, 'skin');
    } else {
      add(0, BOT, z, w - 0.6, 0.45, dz, 'clad');                                                    // schwarzer Schweller unten
      add(0, BOT + 0.45, z, w, Math.max(0.1, body - BOT - 0.9), dz, 'skin');
      add(0, body - 0.45, z, w - 0.45, 0.45, dz, 'skin');
    }
    if (z < 3.4 && z > -8.9 && c > body) add(0, body, z, z < -6.3 ? Math.min(wgAt(c), 5.8) : wgAt(c), c - body + 0.02, dz, 'pane');   // schwarzer Glasaufbau (hinten unter der Platte)
  }
  // ---- Flächen oben
  plates(HOOD, 0, W - 0.5, 'skin');
  for (let k = 0; k < 3; k++) {
    const za = 3.4 - k * 1.0, zb = za - 1.0, ya = along(WIND, za), yb = along(WIND, zb), wm = wgAt((ya + yb) / 2);
    plate(0, wm - 0.1, za, ya, zb, yb, 'pane');
  }
  plates(ROOF, 0, 6.2, 'pane'); plates(BACK, 0, 6.0, 'pane');
  plates(DUCK, 0, W - 1.2, 'skin', 0.35);                                                         // Abrisskante in Silber
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {                                            // Haubenkanten
    const za = 8.6 - k * 2.5, zb = za - 2.5; plate(s * 1.5, 0.1, za, along(HOOD, za) + 0.03, zb, along(HOOD, zb) + 0.03, 'crease', 0.08);
  }
  // ---- glatte schwarze Radlauf-Verkleidungen
  for (const c of [FA, RA]) for (const s of [-1, 1]) {
    const pts = [];
    for (let n = 0; n <= 8; n++) { const a = n / 8 * Math.PI; pts.push([c + Math.cos(a) * (AR + 0.3), AXY + Math.sin(a) * (AR + 0.3)]); }
    plates(pts, s * (wid(c) / 2 + 0.02), 0.3, 'clad', 0.6);
  }
  // ---- Seite: Schweller, Türfugen, versenkte Griffe, Spiegel, Kamera-Blinker
  for (const s of [-1, 1]) {
    add(s * (X + 0.02), BOT + 0.05, -0.1, 0.25, 0.6, FA - RA - 3.9, 'clad');
    for (const z of [3.2, -1.0, -4.8]) add(s * (wid(z) / 2 + 0.01), BOT + 0.6, z, 0.04, shoulder(z) - BOT - 0.7, 0.07, 'shut');
    for (const z of [1.0, -3.0]) add(s * (wid(z) / 2 + 0.02), 4.4, z, 0.04, 0.1, 0.8, 'shut');
    add(s * 3.55, shoulder(2.8) + 0.2, 2.8, 0.6, 0.4, 0.8, 'clad');
    add(s * (wid(4.4) / 2 + 0.02), 4.2, 4.4, 0.05, 0.12, 0.5, 'drl');
  }
  add(0, 0.65, 0, 6.6, 0.5, ZF - ZR - 2, 'clad');                                                  // Unterboden
  // ---- Front (eigener Entwurf): keine Grillöffnung, durchgehendes weißes Lichtband, schmale Scheinwerfer, schwarzes Feld
  add(0, 3.6, FZ + 0.04, W - 1.4, 0.36, 0.1, 'clad');                                              // Lichtband-Gehäuse
  add(0, 3.7, FZ + 0.1, W - 1.6, 0.1, 0.05, 'drl');                                                // durchgehendes Lichtband
  for (const s of [-1, 1]) {
    add(s * 2.85, 3.1, FZ + 0.02, 1.4, 0.45, 0.1, 'clad'); add(s * 2.85, 3.16, FZ + 0.07, 1.2, 0.3, 0.05, 'lens');   // schmale Scheinwerfer
    add(s * (wid(9.2) / 2 + 0.02), 3.65, 9.0, 0.05, 0.12, 0.9, 'drl');                              // Lichtband ums Eck
  }
  add(0, 1.6, FZ + 0.04, W - 2.4, 1.1, 0.1, 'clad');                                               // schwarzes Feld (Sensoren)
  add(0, 2.1, FZ + 0.1, 0.5, 0.25, 0.04, 'badge');                                                  // Sensorfenster
  add(0, 1.25, FZ - 0.1, W - 1.4, 0.25, 0.5, 'skin');                                                 // silberne Lippe
  // ---- Heck: durchgehendes rotes Leuchtband direkt unter der Abrisskante, ums Eck gezogen
  const LY = 4.55;                                                                                     // liegt unter der Oberkante am Heckende (cap(ZR) ≈ 4,7)
  add(0, LY - 0.05, RZ - 0.05, W - 1.2, 0.34, 0.1, 'clad');                                         // Gehäuse
  add(0, LY + 0.02, RZ - 0.1, W - 1.4, 0.18, 0.05, 'rear');                                          // Leuchtband
  for (const s of [-1, 1]) {
    add(s * (wid(-9.2) / 2 + 0.02), LY, -9.15, 0.06, 0.2, 1.2, 'rear');                              // ums Eck
    add(s * (wid(-8.2) / 2 + 0.02), LY + 0.05, -8.3, 0.05, 0.14, 0.9, 'rear');                       // läuft in die Seite aus
  }
  add(0, LY - 0.35, RZ - 0.06, 0.9, 0.12, 0.04, 'badge');                                             // Schriftzug
  add(0, 2.65, RZ - 0.06, 1.9, 0.5, 0.05, 'plate');
  add(0, 1.1, RZ + 0.1, W - 1.2, 0.95, 0.4, 'clad');                                                 // schwarzer Diffusor
  for (let k = -3; k <= 3; k++) add(k * 0.55, 1.15, RZ - 0.12, 0.07, 0.85, 0.3, 'clad');
  for (const s of [-1, 1]) add(s * 3.1, 1.6, RZ - 0.12, 0.7, 0.12, 0.05, 'rear');                  // Reflektoren
  return m;
}

// Wüstenbulle: breiter Militär-Geländewagen (Vorbild: Humvee mit Plane hinten), sandfarben matt.
// ~4,6 m lang, 2,15 m breit, 1,9 m hoch. Fast nur ebene Flächen: flache breite Haube, eckige Kotflügel mit
// kantigen Radausschnitten, zweigeteilte steile Frontscheibe, kurze Kabine, Ladefläche mit Stoffplane auf Spriegeln.
// Heck: Ersatzrad und zwei Kanister außen, zwei lange Funkantennen.
function bulleModel() {
  const m = [], add = (...b) => m.push(b);
  const W = 8.6, X = W / 2, ZF = 9.2, ZR = -9.0, FA = 6.4, RA = -6.6;
  const BOT = 1.9, BELT = 5.3, ROOF = 7.4, CAB_F = 2.3, CAB_R = -1.9, TOPC = 7.9;
  const OPEN = 2.1, OPEN_Y = 4.35, CH = 0.6;                                                   // Radausschnitt: halbe Länge, Oberkante
  // senkrechter Stab mit Neigung (Antennen): Fuß bei (z, y), Länge L, Neigung a (negativ = nach hinten)
  const rod = (x, y, z, L, a, t, key) => add(x, y + Math.cos(a) * L / 2 - L / 2, z + Math.sin(a) * L / 2, t, L, t, key, a);
  // ---- Fahrgestell, Mittelwanne (zwischen den Rädern)
  add(0, 1.3, -0.2, 5.0, 0.7, 17.0, 'chassis');
  add(0, BOT, (ZF - 0.4 + ZR) / 2, 5.6, BELT - BOT, ZF - 0.4 - ZR, 'matt');
  // ---- Außenteile der Karosserie: ganze Flanken außer den Radausschnitten, darüber flache Kotflügel
  const XO = 2.8, WO = X - XO;                                                         // äußere Zone x 2,8 … 4,3
  for (const s of [-1, 1]) {
    const x = s * (XO + WO / 2);
    for (const [za, zb, y0] of [[ZF - 0.4, FA + OPEN, 2.6], [FA - OPEN, RA + OPEN, BOT], [RA - OPEN, ZR, 2.6]]) add(x, y0, (za + zb) / 2, WO, BELT - y0, za - zb, 'matt');
    for (const a of [FA, RA]) {
      add(x, OPEN_Y, a, WO, BELT - OPEN_Y, OPEN * 2, 'matt');                         // über dem Rad
      for (const d of [-1, 1]) if (a === FA || d > 0) add(x, OPEN_Y - CH * 0.707, a + d * OPEN, WO - 0.04, CH * 1.414, CH * 1.414, 'matt', Math.PI / 4);   // abgeschrägte Ecken (45°-Quader, hinten am Heck kein Platz)
    }
  }
  // ---- Haube und Front: breite flache Haube, abgeschrägte Nase, senkrechte Frontplatte mit Gitterschlitzen
  add(0, BELT, (CAB_F + ZF - 1.0) / 2, W, 0.3, ZF - 1.0 - CAB_F, 'matt');            // Haube (ganze Breite inkl. Kotflügel)
  add(0, BELT + 0.3, (CAB_F + ZF - 1.4) / 2 - 0.2, 3.6, 0.18, ZF - 1.4 - CAB_F - 0.6, 'matt');   // flache Haubenmitte (leicht erhaben)
  { const len = Math.hypot(1.25, 0.8), ang = Math.atan2(0.8, 1.25);                  // Nase: von der Haube schräg nach vorn unten
    add(0, BELT + 0.3 - 0.4 - 0.15, ZF - 0.62, W, 0.3, len + 0.1, 'matt', ang); }
  add(0, 2.6, ZF - 0.3, W, BELT - 0.8 - 2.6, 0.6, 'matt');                            // senkrechte Frontplatte
  for (let k = 0; k < 9; k++) add(-1.6 + k * 0.4, 3.15, ZF + 0.02, 0.2, 1.2, 0.05, 'grille');   // Gitterschlitze in der Mitte
  for (const s of [-1, 1]) {
    add(s * 3.0, 3.25, ZF + 0.02, 1.4, 1.4, 0.06, 'clad');                            // eckige Fassung
    add(s * 3.0, 3.45, ZF + 0.06, 1.0, 1.0, 0.06, 'light'); add(s * 3.0, 3.35, ZF + 0.06, 0.75, 1.2, 0.06, 'light');   // runder Scheinwerfer (Kreuz)
    add(s * 3.0, 3.75, ZF + 0.1, 0.35, 0.35, 0.04, 'lens');
    add(s * 3.0, 4.85, ZF - 0.55, 0.55, 0.25, 0.25, 'blink');                         // Blinker oben an der Nase
    add(s * 1.95, 3.3, ZF + 0.03, 0.45, 0.3, 0.05, 'clad');                           // Tarnlicht
  }
  add(0, 2.05, ZF + 0.25, W + 0.2, 0.9, 0.7, 'steel');                                // schwere Stoßstange (Stahlprofil)
  for (const s of [-1, 1]) {
    add(s * 1.4, 2.2, ZF + 0.68, 0.35, 0.6, 0.25, 'steel');                           // Abschleppösen
    add(s * 3.7, 2.25, ZF + 0.62, 0.4, 0.5, 0.15, 'clad');
  }
  add(0, 2.25, ZF + 0.62, 1.8, 0.45, 0.06, 'plate');                                  // Kennzeichen-Schild (Stoßstange)
  for (const s of [-1, 1]) for (const z of [7.6, 3.8]) add(s * (X + 0.04), BELT - 0.4, z, 0.1, 0.35, 0.5, 'clad');   // Gummi-Haubenverschlüsse
  for (let k = 0; k < 5; k++) add(0, BELT + 0.49, 3.2 + k * 0.35, 2.4, 0.04, 0.12, 'clad');   // Lüftungsschlitze vor der Scheibe
  // ---- Kabine (2 Türen): zweigeteilte, fast senkrechte Frontscheibe, festes Dach
  add(0, BELT, (CAB_F + CAB_R) / 2, W - 0.5, ROOF - BELT, CAB_F - CAB_R - 0.5, 'matt');
  add(0, ROOF, (CAB_F + CAB_R) / 2 - 0.05, W - 0.3, 0.3, CAB_F - CAB_R + 0.1, 'matt');   // Dach
  add(0, BELT + 0.1, CAB_F - 0.1, W - 0.5, ROOF - BELT - 0.05, 0.4, 'matt', -0.1);     // Scheibenrahmen
  for (const s of [-1, 1]) {
    add(s * 1.85, BELT + 0.35, CAB_F + 0.12, 3.3, ROOF - BELT - 0.7, 0.06, 'pane', -0.1);   // Scheibenhälften
    add(s * 1.6, BELT + 0.5, CAB_F + 0.24, 1.6, 0.08, 0.08, 'clad');                 // Wischer
  }
  add(0, BELT + 0.35, CAB_F + 0.14, 0.4, ROOF - BELT - 0.7, 0.08, 'matt', -0.1);       // Mittelsteg
  for (const s of [-1, 1]) {
    const xs = s * (X - 0.24);
    add(xs, BELT + 0.35, (CAB_F - 0.7 + CAB_R + 0.5) / 2, 0.06, ROOF - BELT - 0.75, CAB_F - 0.7 - CAB_R - 0.5, 'pane');   // Türfenster
    add(s * (X + 0.02), BOT + 0.4, CAB_R + 0.3, 0.05, ROOF - BOT - 0.8, 0.07, 'shut'); // Türfugen
    add(s * (X + 0.02), BOT + 0.4, CAB_F - 0.4, 0.05, BELT - BOT - 0.6, 0.07, 'shut');
    add(s * (X + 0.04), BELT - 0.6, CAB_R + 0.9, 0.06, 0.2, 0.6, 'clad');             // Türgriff
    for (const y of [3.0, 4.7]) add(s * (X + 0.06), y, CAB_F - 0.55, 0.12, 0.45, 0.3, 'clad');   // Scharniere außen
    add(s * (X + 0.35), BELT + 0.2, CAB_F - 0.2, 0.6, 0.12, 0.12, 'clad');            // Spiegelarm
    add(s * (X + 0.7), BELT + 0.3, CAB_F - 0.2, 0.25, 1.1, 0.7, 'clad');              // großer eckiger Spiegel
  }
  // ---- Ladefläche mit Stoffplane auf Spriegeln
  const BZ0 = CAB_R, BZ1 = ZR + 0.15;
  add(0, BELT, (BZ0 + BZ1) / 2, W - 0.3, TOPC - BELT, BZ0 - BZ1, 'canvas');          // Plane (Kasten)
  add(0, TOPC, (BZ0 + BZ1) / 2, W - 0.7, 0.2, BZ0 - BZ1 - 0.2, 'canvas');            // leicht gewölbtes Dach der Plane
  for (const z of [-2.4, -4.6, -6.6, -8.5]) {                                         // Spriegel zeichnen sich ab
    add(0, TOPC + 0.05, z, W - 0.5, 0.2, 0.3, 'canvas2');
    for (const s of [-1, 1]) add(s * (X - 0.12), BELT + 0.1, z, 0.08, TOPC - BELT, 0.3, 'canvas2');
  }
  for (const s of [-1, 1]) {
    add(s * (X - 0.1), BELT + 0.05, (BZ0 + BZ1) / 2, 0.1, 0.2, BZ0 - BZ1, 'strap');   // Planen-Unterkante mit Spanngurt
    for (let k = 0; k < 6; k++) add(s * (X - 0.08), BELT - 0.25, -2.6 - k * 1.1, 0.06, 0.35, 0.12, 'strap');   // Haken
  }
  add(0, BELT + 0.4, ZR + 0.12, W - 0.5, TOPC - BELT - 0.5, 0.08, 'canvas2');        // Heckplane (zugerollt hängt sie oben)
  add(0, TOPC - 0.55, ZR + 0.08, W - 0.6, 0.45, 0.4, 'canvas');                       // Rolle
  for (const s of [-1, 1]) add(s * 2.4, BELT + 0.4, ZR + 0.1, 0.18, TOPC - BELT - 0.9, 0.06, 'strap');
  // ---- Heck: Bordwand, Leuchten, Ersatzrad und Kanister außen
  add(0, 2.6, ZR + 0.12, W - 0.4, 0.06, 0.06, 'shut');
  for (const s of [-1, 1]) {
    add(s * 3.85, 3.2, ZR - 0.03, 0.8, 0.55, 0.08, 'clad');
    add(s * 3.85, 3.28, ZR - 0.07, 0.58, 0.38, 0.05, 'rear');                        // kleine eckige Rückleuchten
  }
  add(0, 2.05, ZR - 0.15, W + 0.2, 0.75, 0.6, 'steel');                               // Heckstoßstange
  add(0, 2.1, ZR - 0.6, 0.6, 0.45, 0.5, 'chassis');                                   // Anhängerkupplung
  add(0, 3.0, ZR - 0.03, 1.6, 0.5, 0.05, 'plate');
  { const cx = -2.1, cy = 4.2, z = ZR - 0.55, R = 1.7;                                 // Ersatzrad auf Schwenkträger
    add(cx, cy - R * 0.8, z, R * 2 * 0.62, R * 1.6, 0.9, 'tire'); add(cx, cy - R * 0.62, z, R * 1.6, R * 1.24, 0.9, 'tire');
    add(cx, cy - 0.55, z - 0.48, 1.1, 1.1, 0.06, 'rim'); add(cx, cy - 0.18, z - 0.52, 0.35, 0.35, 0.05, 'steel');
    add(cx, cy - 1.2, ZR - 0.15, 0.5, 2.4, 0.3, 'steel'); }
  for (const cx of [0.55, 1.8]) {                                                     // zwei Kanister in der Halterung
    add(cx, 2.85, ZR - 0.45, 1.0, 1.75, 0.65, 'can');
    add(cx, 4.6, ZR - 0.45, 0.5, 0.18, 0.3, 'can');                                   // Griff
    add(cx, 3.5, ZR - 0.79, 0.65, 0.5, 0.05, 'can2');                                 // Prägung (X)
  }
  add(1.17, 2.7, ZR - 0.45, 2.7, 0.15, 0.75, 'steel'); add(1.17, 3.9, ZR - 0.8, 2.7, 0.12, 0.08, 'steel');   // Halterung
  // ---- Antennen: zwei lange Funkantennen an den hinteren Ecken, leicht nach hinten geneigt
  for (const s of [-1, 1]) {
    add(s * (X - 0.15), BELT - 0.3, ZR + 0.9, 0.5, 0.5, 0.5, 'clad');                // Antennenfuß
    rod(s * (X - 0.15), BELT + 0.2, ZR + 0.9, 7.5, -0.12, 0.08, 'clad');
  }
  // ---- Fahrwerk: Achsen und Naben, dunkle Schweller unter der Tür
  for (const z of [FA, RA]) { add(0, 1.45, z, 6.4, 0.45, 0.45, 'chassis'); add(0, 1.2, z, 1.3, 0.9, 1.1, 'chassis'); }
  for (const s of [-1, 1]) add(s * (X - 0.3), BOT - 0.35, (FA - OPEN + RA + OPEN) / 2, 0.7, 0.4, FA - RA - OPEN * 2 - 0.2, 'chassis');
  return m;
}

// Taktik X1: gepanzertes Einsatzfahrzeug auf vier Kettenlaufwerken (nach Foto), mattes Graphitgrau. ~5,9 m lang, 2,2 m breit,
// 2,8 m hoch. Kastige Van-Form: kurze, kantige Nase, kurz ansteigende Haube, lange schräge Frontscheibe, flaches Dach,
// senkrechtes Heck. Große eckige Kotflügel über den dreieckigen Kettenlaufwerken (Laufrollen drehen sich mit),
// schmale LED-Scheinwerfer, Grill, Stoßstange mit Abschleppösen, rotes Leuchtband hinten, Dachreling mit Lichtleiste, "01".
function taktikModel() {
  const m = [], add = (...b) => m.push(b);
  const W = 8.8, X = W / 2, ZF = 11.8, ZR = -11.8, FA = 7.9, RA = -7.3;
  const BELT = 7.0, ROOF = 10.5, WS0 = 7.9, WS1 = 4.9, BACK = -10.7, FZ = 11.45;
  const plate = (x, w, za, ya, zb, yb, key, th = 0.3) => {                    // Platte, Oberkante von (za, ya) nach (zb, yb)
    const len = Math.hypot(za - zb, ya - yb), ang = Math.atan2(yb - ya, za - zb);
    add(x, (ya + yb) / 2 - th, (za + zb) / 2, w, th, len + 0.1, key, ang);
  };
  const bar = (x, w, za, ya, zb, yb, key, th = 0.12) => {                     // dünne Linie entlang (za, ya) → (zb, yb)
    const len = Math.hypot(za - zb, ya - yb), ang = Math.atan2(yb - ya, za - zb);
    add(x, (ya + yb) / 2 - th / 2, (za + zb) / 2, w, th, len, key, ang);
  };
  const round = (x, y, z, r, key, d = 0.08) => { add(x, y - r, z, r * 1.2, r * 2, d, key); add(x, y - r * 0.6, z, r * 2, r * 1.2, d, key); };
  // ---- Unterbau: Rahmen, Wanne zwischen den Ketten, Vorder- und Hinterwagen über den Laufwerken
  add(0, 1.6, -0.2, 5.0, 1.2, 21, 'frame');
  add(0, 2.6, (FA - 3.6 + RA + 3.6) / 2, W, BELT - 2.6, (FA - 3.6) - (RA + 3.6), 'matt');              // Mitte bis Gürtellinie
  add(0, 4.4, (FA - 3.6 + FZ) / 2, W, BELT - 4.4 - 0.2, FZ - (FA - 3.6), 'matt');                       // Vorderwagen über der Kette
  add(0, 4.4, (RA + 3.6 + BACK) / 2, W, BELT - 4.4, (RA + 3.6) - BACK, 'matt');                         // Hinterwagen
  add(0, 3.0, FZ - 0.6, W - 0.6, 1.6, 1.2, 'matt');                                                     // Nase reicht tiefer
  // Nase und Haube: kurze, kantige Nase, Haube steigt bis zur Frontscheibe an
  plate(0, W - 0.3, FZ, 5.75, WS0, BELT, 'matt', 0.45);
  add(0, 4.6, FZ - 0.25, W - 0.5, 1.2, 0.5, 'matt');                                                    // senkrechte Front unter der Haubenkante
  plate(0, 2.4, FZ - 0.5, 5.95, WS0 + 0.4, BELT + 0.1, 'shade', 0.12);                                  // Mittelfalz auf der Haube
  // ---- Aufbau: lange schräge Frontscheibe, flaches Dach, senkrechtes Heck
  for (let z = WS1; z < WS0; z += 0.45) {                                                                 // Füllung unter der Frontscheibe
    const top = BELT + (WS0 - z) / (WS0 - WS1) * (ROOF - BELT) - 0.35;
    add(0, BELT, z, W - 0.8, top - BELT, 0.7, 'matt');
  }
  add(0, BELT, (WS1 + BACK) / 2, W - 0.8, ROOF - BELT, WS1 - BACK, 'matt');
  plate(0, W - 0.5, WS1 + 0.2, ROOF + 0.3, BACK, ROOF + 0.4, 'matt', 0.4);                              // Dach
  plate(0, W - 1.6, WS0 + 0.05, BELT + 0.15, WS1 + 0.25, ROOF + 0.05, 'pane', 0.2);                     // Frontscheibe
  for (const sd of [-1, 1]) plate(sd * (X - 0.62), 0.5, WS0, BELT + 0.15, WS1 + 0.2, ROOF + 0.15, 'matt', 0.32);   // A-Säulen
  plate(0, W - 1.6, WS0 + 0.1, BELT + 0.2, WS0 - 0.4, BELT + 1.4, 'clad', 0.12);                        // Wischerabdeckung
  // ---- Seiten: Fenster, Türfugen, Griff, Kanten, große eckige Kotflügel, Trittbrett, "01"
  const DIG = { 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'] };
  const digits = (txt, c = 0.28, put) => { let o = 0; for (const ch of txt) { DIG[ch].forEach((row, r) => [...row].forEach((v, k) => { if (v === '1') put(o + k * c, (4 - r) * c, c); })); o += c * 4; } };
  for (const sd of [-1, 1]) {
    const xs = sd * (X - 0.4), xo = sd * (X - 0.36);
    add(xo, BELT + 0.5, 4.2, 0.06, ROOF - BELT - 1.3, 3.0, 'pane');                                      // vorderes Seitenfenster
    bar(xo, 0.07, 5.8, BELT + 0.5, WS1 + 0.5, ROOF - 0.8, 'pane', 1.0);                                  // schräger Teil am A-Säulen-Rand
    add(xo, BELT + 0.5, -1.4, 0.06, ROOF - BELT - 1.3, 4.0, 'pane');                                     // hinteres Fenster
    add(xo, BELT + 0.4, 1.0, 0.07, ROOF - BELT - 1.1, 0.35, 'matt');                                     // B-Säule
    add(sd * (X - 0.37), BELT + 0.25, -0.4, 0.05, 0.15, 11.6, 'clad');                                  // Fensterrahmen unten
    add(sd * (X - 0.37), ROOF - 0.65, -0.4, 0.05, 0.15, 11.6, 'clad');                                  // oben
    for (const z of [1.0, -3.8]) add(sd * (X + 0.02), 2.9, z, 0.05, BELT - 2.9, 0.08, 'shut');            // Türfugen (Schiebetür)
    add(sd * (X + 0.02), 5.2, -1.4, 0.05, 0.08, 10.0, 'shut');                                          // Sicke
    bar(sd * (X + 0.02), 0.05, 1.0, 2.9, -0.6, 5.2, 'shut', 0.08);                                       // schräge Panzerfuge
    add(sd * (X + 0.05), 5.9, 2.2, 0.1, 0.22, 0.9, 'clad');                                              // Türgriff
    add(sd * (X + 0.4), 2.6, -0.1, 0.8, 0.35, 6.8, 'clad');                                              // Trittbrett
    add(sd * (X + 0.75), BELT + 0.5, 6.9, 0.55, 1.2, 0.9, 'clad'); add(sd * (X + 0.3), BELT + 0.8, 6.9, 0.6, 0.15, 0.15, 'clad');   // Spiegel
    for (const c of [FA, RA]) {                                                                           // eckige Kotflügel über den Ketten
      const x = sd * (X + 0.18);
      for (let z = c - 3.9; z < c + 3.9; z += 0.4) {                                                    // feste, trapezförmige Platte
        const top = 6.25 - Math.max(0, Math.abs(z + 0.2 - c) - 2.1) / 1.8 * 1.9;
        add(x, 4.4, z + 0.2, 0.42, top - 4.4 - 0.15, 0.45, 'tone');                                    // ohne Verlauf (keine Streifen)
      }
      add(x, 6.0, c, 0.46, 0.25, 4.2, 'flare');
      plate(x, 0.46, c + 2.1, 6.25, c + 3.9, 4.35, 'flare', 0.25); plate(x, 0.46, c - 3.9, 4.35, c - 2.1, 6.25, 'flare', 0.25);
      add(x, 4.25, c, 0.48, 0.18, 7.8, 'clad');                                                         // Radlaufkante
      for (const dz of [-1.6, 0, 1.6]) add(sd * (X + 0.42), 5.95, c + dz, 0.06, 0.12, 0.12, 'rivet');   // Nieten
    }
    digits('01', 0.28, (u, v, c) => add(sd * (X - 0.34), 8.0 + v, -6.5 + (sd > 0 ? -u : u) + (sd > 0 ? 1.0 : -1.0), 0.06, c, c, 'num'));   // Nummer an der Seite (von außen lesbar)
  }
  // ---- Front: Grill, schmale LED-Scheinwerfer, Nebelleuchten, Stoßstange mit Ösen, Unterfahrschutz
  add(0, 3.3, FZ + 0.02, 5.2, 1.7, 0.08, 'grille');
  for (let k = 0; k < 4; k++) add(0, 3.5 + k * 0.4, FZ + 0.08, 5.0, 0.1, 0.05, 'clad');
  for (const sd of [-1, 1]) {
    add(sd * 2.9, 5.2, FZ + 0.06, 2.4, 0.55, 0.1, 'clad');                                              // Scheinwerfer-Gehäuse
    add(sd * 2.75, 5.38, FZ + 0.12, 2.0, 0.18, 0.06, 'drl');                                             // LED-Strich
    add(sd * 3.75, 5.3, FZ + 0.12, 0.5, 0.36, 0.06, 'drl');                                              // abgeknickte Spitze außen
    add(sd * 2.3, 5.25, FZ + 0.13, 0.8, 0.12, 0.05, 'lens');
    add(sd * 3.5, 3.4, FZ + 0.05, 0.9, 1.0, 0.1, 'clad'); add(sd * 3.5, 3.55, FZ + 0.1, 0.6, 0.6, 0.06, 'fog');   // Nebelleuchte
  }
  add(0, 2.6, FZ + 0.35, W - 0.2, 0.9, 0.8, 'clad');                                                    // Stoßstange
  for (const sd of [-1, 1]) { add(sd * 1.4, 2.75, FZ + 0.82, 0.2, 0.7, 0.4, 'steel'); add(sd * 1.4, 3.25, FZ + 0.85, 0.5, 0.18, 0.3, 'steel'); }   // Abschleppösen
  add(0, 2.1, FZ - 0.2, W - 2.4, 0.4, 1.4, 'frame');                                                    // Unterfahrschutz
  add(0, 4.35, FZ + 0.06, 0.6, 0.3, 0.05, 'badge');
  // ---- Dach: Reling, Querträger, Lichtleiste vorne
  for (const sd of [-1, 1]) add(sd * 3.4, ROOF + 0.4, -2.6, 0.25, 0.35, 15.2, 'clad');
  for (const z of [-0.5, -4.5, -8.5]) add(0, ROOF + 0.55, z, 6.8, 0.15, 0.3, 'clad');
  add(0, ROOF + 0.5, WS1 - 0.3, 5.0, 0.55, 0.7, 'clad');                                                // Lichtleiste
  for (let k = 0; k < 6; k++) add(-2.0 + k * 0.8, ROOF + 0.6, WS1 + 0.07, 0.5, 0.3, 0.05, 'light');
  // ---- Heck: kleines Fenster, durchgehendes Leuchtband, Lüftungsgitter, "01", Stoßstange, Leiter
  add(0, 8.9, BACK - 0.03, 5.6, 1.2, 0.06, 'pane');
  add(0, 7.15, BACK - 0.08, W - 0.6, 0.28, 0.12, 'rear');
  add(0, 7.0, BACK - 0.05, W - 0.2, 0.58, 0.08, 'clad');
  for (const sd of [-1, 1]) {
    add(sd * 2.9, 3.2, BACK - 0.04, 1.8, 2.5, 0.08, 'clad');
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) add(sd * 2.9 - 0.55 + c * 0.55, 3.4 + r * 0.45, BACK - 0.08, 0.32, 0.25, 0.04, 'grille');
  }
  digits('01', 0.3, (u, v, c) => add(0.75 - u - c / 2, 4.6 + v, BACK - 0.06, c, c, 0.05, 'num'));   // von hinten lesbar
  add(0, 2.5, BACK - 0.6, W - 0.2, 0.9, 1.2, 'clad');
  for (const sd of [-1, 1]) add(sd * 1.6, 2.7, BACK - 1.22, 0.4, 0.5, 0.2, 'steel');
  add(0, 2.2, BACK - 1.3, 0.6, 0.5, 0.5, 'frame');                                                      // Anhängerkupplung
  for (const sd of [1]) { for (const xx of [3.0, 3.9]) add(sd * xx, 4.0, BACK - 0.25, 0.14, 6.6, 0.14, 'clad'); for (let r = 0; r < 7; r++) add(sd * 3.45, 4.4 + r * 0.9, BACK - 0.25, 0.9, 0.1, 0.12, 'clad'); }   // Leiter
  // ---- Vier Kettenlaufwerke (Dreieck-Form): Kette, Rahmen, Antriebsrad mit Speichen. Die Laufrollen unten sind die Räder.
  for (const c of [FA, RA]) for (const sd of [-1, 1]) {
    const x = sd * 3.55, xo = sd * 4.42;
    add(x, 0, c, 1.75, 0.45, 6.2, 'track');                                                              // unten
    add(x, 3.45, c, 1.75, 0.45, 3.0, 'track');                                                           // oben
    plate(x, 1.75, c + 1.4, 3.9, c + 3.3, 0.45, 'track', 0.45); plate(x, 1.75, c - 3.3, 0.45, c - 1.4, 3.9, 'track', 0.45);
    for (let k = -5; k <= 5; k++) add(xo, 0.08, c + k * 0.56, 0.08, 0.3, 0.22, 'cleat');                  // Stollen
    for (let k = -2; k <= 2; k++) add(xo, 3.55, c + k * 0.56, 0.08, 0.3, 0.22, 'cleat');
    add(sd * 3.9, 1.7, c, 0.5, 1.4, 3.6, 'frame');                                                       // Schwinge
    round(sd * 4.25, 2.6, c, 1.05, 'track', 0.2);                                                        // Antriebsrad
    round(sd * 4.37, 2.6, c, 0.85, 'sprocket', 0.08);
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; bar(sd * 4.43, 0.06, c + Math.cos(a) * 0.8, 2.6 + Math.sin(a) * 0.8, c - Math.cos(a) * 0.8, 2.6 - Math.sin(a) * 0.8, 'track', 0.16); }
    round(sd * 4.47, 2.6, c, 0.28, 'badge', 0.06);
    add(sd * 3.2, 3.9, c, 1.0, 0.6, 1.2, 'frame');                                                       // Aufhängung zur Karosserie
  }
  return m;
}

// Aurelis GT: eigenständiges Luxus-Sportcoupé (nach Foto, angelehnt an Maybach-Eleganz, Porsche-Proportionen und
// kräftiges Tuning – kein Nachbau). ~5,2 m lang, 2,0 m breit, 1,32 m hoch. Lange flache Haube, fließende Dachlinie
// als Coupé-Fastback, breite muskulöse Hinterhand. Front: hoher Chrom-Senkrechtgrill zwischen sehr schmalen LED-
// Scheinwerfern. Heck: durchgehendes rotes Leuchtband, breiter Carbon-Diffusor mit vier Endrohren. Große Flächen als
// durchgehende Platten (keine Pixel-Dellen), Glanzsilber mit glanzschwarzen Carbon-Details, dunkle Vielspeichenfelgen.
function aurelisModel() {
  const m = [], W = 7.6, X = W / 2, add = (...b) => m.push(b);
  const ZF = 9.6, ZR = -9.5, FA = 5.7, RA = -5.6, AXY = 1.3, AR = 1.7, BOT = 0.55, TH = 0.3;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const along = (pts, z) => {
    if (z >= pts[0][0]) return pts[0][1];
    for (let k = 1; k < pts.length; k++) if (z >= pts[k][0]) { const [za, ya] = pts[k - 1], [zb, yb] = pts[k]; return lerp(yb, ya, (z - zb) / (za - zb)); }
    return pts[pts.length - 1][1];
  };
  const plate = (x, w, za, ya, zb, yb, key, th = TH) => { const len = Math.hypot(za - zb, ya - yb), ang = Math.atan2(yb - ya, za - zb); add(x, (ya + yb) / 2 - th, (za + zb) / 2, w, th, len + 0.12, key, ang); };
  const plates = (pts, x, w, key, th) => { for (let k = 0; k < pts.length - 1; k++) plate(x, w, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], key, th); };
  // Mittellinie: Nase → lange Haube → Frontscheibe → kurzer Dachbogen → Fastback → Entenbürzel-Deck
  const HOOD = [[ZF, 1.95], [8.6, 2.42], [4.4, 2.78]];
  const WIND = [[4.4, 2.78], [-0.2, 4.85]];
  const ROOF = [[-0.2, 4.85], [-2.4, 4.78]];
  const BACK = [[-2.4, 4.78], [-5.6, 4.05], [-7.8, 3.45]];
  const DECK = [[-7.8, 3.45], [-9.0, 3.6]];
  const CENTER = [...HOOD, ...WIND.slice(1), ...ROOF.slice(1), ...BACK.slice(1), ...DECK.slice(1), [ZR, 3.1]];
  const FEND = [[9.4, 2.75], [7.0, 3.02], [4.6, 3.02], [2.6, 2.9]];
  const cap = z => along(CENTER, z) - TH;
  const shoulder = z => lerp(2.85, 3.1, (4.4 - z) / 12) + 0.3 * Math.max(0, 1 - Math.abs(z - RA) / 3.0);
  const wid = z => W + 0.34 * Math.max(0, 1 - Math.abs(z - RA) / 2.8) - Math.max(0, z - 8.4) * 1.6 - Math.max(0, -8.8 - z) * 1.9;
  const D = 0.45, dz = D * 1.5;
  const z0 = ZR + D / 2, FZ = z0 + Math.ceil((ZF - z0) / D - 1) * D + dz / 2, RZ = z0 - dz / 2;
  const surfR = x => Math.max(RZ, -8.8 - (W - 2 * Math.abs(x)) / 1.9 - dz / 2) - 0.06;
  const FX = 2.7, FW = 1.7;
  for (let z = z0; z < ZF; z += D) {
    const c = cap(z), sh = shoulder(z), w = wid(z), body = Math.min(sh, c);
    let arch = 0;
    for (const a of [FA, RA]) { const d = Math.abs(z - a); if (d < AR) arch = Math.max(arch, AXY + Math.sqrt(AR * AR - d * d)); }
    if (arch) {
      add(0, BOT, z, 4.2, body - BOT, dz, 'skin');
      const a = Math.min(arch, body - 0.1);
      for (const s of [-1, 1]) add(s * (w / 2 - 0.85), a, z, 1.7, body - a, dz, 'skin');
    } else {
      add(0, BOT, z, w - 1.0, 0.4, dz, 'carbon');                                                        // tiefe Carbon-Schwelle
      add(0, BOT + 0.4, z, w, Math.max(0.1, body - BOT - 0.85), dz, 'skin');
      add(0, body - 0.45, z, w - 0.4, 0.45, dz, 'skin');
    }
    if (z < 9.4 && z > 2.6) { const f = along(FEND, z) - TH; if (f > body) for (const s of [-1, 1]) add(s * FX, body - 0.05, z, FW, f - body + 0.05, dz, 'skin'); }
    if (z < 4.4 && z > -7.8 && c > body) {                                                               // Kabine (Coupé-Seitenfenster, flach)
      const wg = lerp(5.9, 5.0, (c - 2.8) / 2.1), winTop = c - 0.2;
      if (z > -6.8 && winTop > body + 0.12) {
        const pillar = Math.abs(z + 2.0) < 0.26;                                                         // B-Säule
        add(0, body, z, wg, winTop - body, dz, pillar ? 'clad' : 'pane');
        add(0, winTop, z, wg - 0.2, c - winTop + 0.02, dz, 'skin');
      } else add(0, body, z, wg, c - body + 0.02, dz, 'skin');                                           // C-Säule (fließend)
    }
  }
  plates(HOOD, 0, 4.2, 'skin');
  for (const s of [-1, 1]) plates(FEND, s * FX, FW + 0.1, 'skin');
  plates(ROOF, 0, 5.1, 'skin');
  plates(ROOF, 0, 3.0, 'roof', TH + 0.04);
  plates(BACK, 0, 5.0, 'skin');
  plates(BACK, 0, 3.8, 'pane', TH + 0.04);
  plates(DECK, 0, 6.2, 'skin');
  add(0, along(DECK, -8.7) + 0.08, -8.9, 5.6, 0.14, 0.5, 'skin');                                        // Entenbürzel-Abrisskante
  // Frontscheibe wird nach oben schmaler, schlanke A-Säulen
  const wsAt = z => lerp(5.9, 5.0, (along(WIND, z) - 2.9) / 2.1);
  for (let k = 0; k < 3; k++) {
    const za = 4.4 - k * 1.5, zb = za - 1.5, ya = along(WIND, za), yb = along(WIND, zb), wm = wsAt((za + zb) / 2);
    plate(0, wm - 0.3, za, ya, zb, yb, 'pane');
    for (const s of [-1, 1]) plate(s * (wm / 2 - 0.1), 0.3, za, ya + 0.03, zb, yb + 0.03, 'skin');
  }
  // Chromrahmen der Seitenfenster
  const wgAt = z => lerp(5.9, 5.0, (cap(z) - 2.8) / 2.1);
  const BELT = [4.0, 0.5, -3.0, -6.2].map(z => [z, shoulder(z) + 0.08]);
  const WTOP = [-0.1, -2.4, -5.0, -6.2].map(z => [z, cap(z) - 0.1]);
  for (const s of [-1, 1]) {
    for (let k = 0; k < BELT.length - 1; k++) { const zm = (BELT[k][0] + BELT[k + 1][0]) / 2; plate(s * (wgAt(zm) / 2 + 0.03), 0.1, BELT[k][0], BELT[k][1], BELT[k + 1][0], BELT[k + 1][1], 'chrome', 0.12); }
    for (let k = 0; k < WTOP.length - 1; k++) { const zm = (WTOP[k][0] + WTOP[k + 1][0]) / 2; plate(s * (wgAt(zm) / 2 + 0.02), 0.1, WTOP[k][0], WTOP[k][1], WTOP[k + 1][0], WTOP[k + 1][1], 'chrome', 0.1); }
  }
  for (const s of [-1, 1]) plate(s * 1.3, 0.1, 8.4, along(HOOD, 8.4) + 0.03, 4.8, along(HOOD, 4.8) + 0.03, 'crease', 0.08);
  // ---- Front: hoher Chrom-Senkrechtgrill, sehr schmale LED-Scheinwerfer, breiter unterer Carbon-Einlass + Splitter
  add(0, 0.7, FZ + 0.02, 3.0, 2.0, 0.14, 'clad');                                                        // Grill-Rahmen
  add(0, 0.8, FZ + 0.08, 2.6, 1.8, 0.08, 'grille');
  for (let k = -6; k <= 6; k++) add(k * 0.2, 0.85, FZ + 0.13, 0.07, 1.7, 0.05, 'chrome');                // senkrechte Chromstreben
  add(0, 2.05, FZ + 0.16, 0.7, 0.5, 0.05, 'badge');                                                      // Emblem oben im Grill
  for (const s of [-1, 1]) {
    add(s * 3.0, 2.45, FZ + 0.02, 2.2, 0.3, 0.1, 'clad');                                                // schmale Scheinwerfer-Fassung
    add(s * 3.0, 2.52, FZ + 0.08, 2.0, 0.16, 0.06, 'drl');                                               // LED-Strich
    add(s * 3.95, 2.45, FZ + 0.06, 0.4, 0.26, 0.06, 'light');                                            // äußere Spitze
    add(s * 2.9, 1.05, FZ + 0.05, 1.7, 0.7, 0.1, 'carbon');                                              // seitlicher Carbon-Einlass
  }
  add(0, 0.35, FZ + 0.06, W - 1.2, 0.5, 0.12, 'carbon');                                                 // unterer Einlass
  add(0, 0.2, FZ + 0.12, W - 1.8, 0.14, 0.5, 'carbon');                                                  // Frontsplitter
  add(0, 1.3, FZ + 0.1, 1.7, 0.36, 0.05, 'plate');
  // ---- Seite: Carbon-Seitenschweller, Kiemen-Lüftung hinter dem Vorderrad, bündiger Türgriff
  for (const s of [-1, 1]) {
    add(s * (X + 0.02), 0.5, -0.2, 0.18, 0.5, FA - RA - 3.4, 'carbon');                                  // Schweller
    add(s * (X + 0.05), 2.5, 3.5, 0.06, 0.5, 0.9, 'clad'); for (let g = 0; g < 3; g++) add(s * (X + 0.09), 2.4 + g * 0.18, 3.5, 0.05, 0.08, 0.8, 'chrome');   // Kieme
    add(s * (X + 0.04), 2.75, -1.6, 0.06, 0.12, 0.8, 'chrome');                                          // bündiger Türgriff
    for (const z of [1.6, -4.0]) add(s * (X + 0.01), 1.1, z, 0.04, shoulder(z) - 1.4, 0.07, 'shut');     // Türfuge
  }
  add(0, 0.3, 0, 6.0, 0.4, ZF - ZR - 1.4, 'carbon');                                                     // Unterboden
  // ---- Heck: durchgehendes rotes Leuchtband, Carbon-Diffusor mit Finnen, vier Endrohre
  add(0, 3.3, RZ - 0.02, W - 0.7, 0.42, 0.12, 'clad');                                                   // Blende um das Band
  add(0, 3.34, RZ + 0.03, W - 0.9, 0.3, 0.06, 'rear');                                                   // durchgehendes Leuchtband
  add(0, 3.34, RZ + 0.07, W - 1.6, 0.14, 0.05, 'lens');                                                  // helle Mitte im Band
  for (const s of [-1, 1]) add(s * (wid(-9.2) / 2 + 0.02), 3.32, -9.0, 0.06, 0.34, 1.0, 'rear');         // um die Ecken
  add(0, 2.86, RZ - 0.02, 2.4, 0.22, 0.05, 'badge');                                                     // AURELIS-Schriftzug (Andeutung)
  add(0, 1.95, RZ - 0.04, 1.9, 0.42, 0.05, 'plate');
  add(0, 0.5, RZ + 0.08, W - 1.0, 0.7, 0.45, 'carbon');                                                  // Diffusor
  for (let k = -3; k <= 3; k++) add(k * 0.7, 0.5, RZ - 0.14, 0.08, 0.65, 0.3, 'carbon');                 // Finnen
  for (const s of [-1, 1]) for (const o of [-0.5, 0.5]) { add(s * 2.3 + o * 0.0, 1.05, RZ - 0.2, 0.3, 0.3, 0.3, 'chrome'); }   // vier Endrohre (zwei Paare)
  for (const s of [-1, 1]) { add(s * 2.1, 1.05, RZ - 0.24, 0.26, 0.26, 0.12, 'clad'); add(s * 2.6, 1.05, RZ - 0.24, 0.26, 0.26, 0.12, 'clad'); }
  return m;
}

// Aurelis Expedition GT: riesiges Luxus-Expeditionsmobil auf 6x6 (nach Foto, eigenständig – kein Nachbau).
// Ein zusammenhängender Körper: kantige, hohe Lkw-Kabine vorn + großer Wohnaufbau dahinter. Titansilber mit
// glanzschwarzem Carbon unten, großer Aurelis-Senkrechtgrill, aggressive LED-Front, Dachlichtleiste, riesige
// Offroad-Reifen und hohe Bodenfreiheit, Panoramafenster, Dachterrasse mit Geländer, durchgehendes Heck-Leuchtband.
function expeditiongtModel() {
  const m = [], add = (...b) => m.push(b);
  const W = 10, X = W / 2;
  const CF = 14.5, CR = 6.5;                                   // Kabine (z-Bereich)
  const BF = 6.5, BR = -20.5, BW = W + 0.6, BH = 10.2;         // Wohnaufbau
  // ---- Leiterrahmen / hohe Bodenfreiheit
  add(0, 2.0, -3, 6.6, 1.3, 36, 'carbon');
  add(0, 1.2, 6.5, 6.6, 1.0, 0.0, 'carbon');
  // ---- Fahrerkabine (kantig, hoch)
  add(0, 2.9, (CF + CR) / 2, W, 7.0, CF - CR, 'skin');
  add(0, 2.9, CF - 0.2, W - 0.2, 5.0, 0.5, 'skin');                                    // Frontmaske
  { const len = Math.hypot(1.2, 1.3), ang = Math.atan2(1.3, 1.2);                      // geneigte Haubenkante oben
    add(0, 9.6, CF - 0.7, W - 0.6, 0.4, len + 0.1, 'skin', ang); }
  add(0, 7.0, CF - 0.95, W - 1.4, 2.3, 1.3, 'pane', -0.22);                            // Windschutzscheibe (geneigt)
  for (const s of [-1, 1]) add(s * (X - 0.08), 6.6, (CF - 0.6 + CR + 1.2) / 2, 0.08, 2.3, CF - 0.6 - CR - 1.2, 'pane');   // Seitenfenster Kabine
  // Aurelis-Senkrechtgrill + „AURELIS“-Balken + untere Maske
  add(0, 3.0, CF + 0.04, 4.6, 3.6, 0.12, 'clad');
  for (let k = -5; k <= 5; k++) add(k * 0.4, 3.2, CF + 0.1, 0.12, 3.2, 0.05, 'chrome');
  add(0, 6.0, CF + 0.14, 4.2, 0.6, 0.05, 'badge');                                     // AURELIS-Balken
  add(0, 6.8, CF + 0.1, 0.9, 0.7, 0.06, 'badge');                                      // Logo
  // aggressive LED-Scheinwerfer (schmal oben, eckig unten) + Nebel
  for (const s of [-1, 1]) {
    add(s * 3.6, 5.6, CF + 0.02, 1.9, 0.4, 0.1, 'clad'); add(s * 3.6, 5.66, CF + 0.08, 1.7, 0.2, 0.06, 'drl');
    add(s * 4.1, 3.4, CF + 0.02, 1.0, 1.4, 0.1, 'clad'); add(s * 4.1, 3.5, CF + 0.08, 0.76, 1.1, 0.06, 'light');
    add(s * 2.2, 1.6, CF + 0.1, 0.7, 0.4, 0.06, 'drl');                                // Nebel
    add(s * (X + 0.25), 6.4, CF - 2.2, 0.5, 2.6, 0.9, 'carbon');                       // großer Außenspiegel
    add(s * (X + 0.5), 6.9, CF - 2.2, 0.5, 1.4, 0.7, 'skin');
  }
  add(0, 1.0, CF + 0.1, W + 0.4, 1.1, 0.7, 'carbon');                                  // Rammstoßstange/Skid
  for (const s of [-1, 1]) add(s * 2.2, 0.4, CF + 0.5, 0.35, 1.9, 0.5, 'clad');        // Bügel
  add(0, 10.0, CF - 1.6, W - 0.6, 0.6, 1.0, 'clad');                                   // Dachlichtleiste Halter
  for (let k = -4; k <= 4; k++) add(k * 0.9, 10.4, CF - 1.6, 0.6, 0.3, 0.3, 'drl');
  // ---- Wohnaufbau (groß, breiter/höher als Kabine)
  add(0, 2.8, (BF + BR) / 2, BW, BH, BF - BR, 'skin');
  add(0, 2.8 + BH, (BF + BR) / 2, BW - 0.4, 0.4, BF - BR, 'skin');                     // Dach
  // Panorama-Seitenfenster (lange Bänder) + Carbon-Grafik
  for (const s of [-1, 1]) {
    for (const [z0, z1] of [[5.2, 1.4], [0.6, -3.4], [-4.2, -8.0]]) add(s * (BW / 2 + 0.02), 7.6, (z0 + z1) / 2, 0.06, 2.6, z0 - z1, 'pane');
    add(s * (BW / 2 + 0.03), 3.0, -14, 0.08, 4.2, 12, 'carbon');                       // schräge schwarze Carbon-Grafik unten
    add(s * (BW / 2 + 0.04), 5.4, -3, 0.06, 0.2, 18, 'chrome');                        // Zierleiste
    add(s * (BW / 2 + 0.05), 8.2, -11.5, 0.05, 1.2, 2.4, 'badge');                     // AURELIS-Logo seitlich
    // untere Staufächer (Carbon)
    add(s * (BW / 2 + 0.02), 2.4, -3, 0.1, 1.6, 18, 'carbon');
    for (let z = BR + 3; z < BF - 2; z += 3) add(s * (BW / 2 + 0.06), 2.4, z, 0.05, 1.4, 0.08, 'shut');
  }
  // Tür (Fahrerseite hinter der Kabine)
  add(-(BW / 2 + 0.03), 4.4, 4.4, 0.08, 4.6, 1.6, 'pane');
  add(-(BW / 2 + 0.05), 4.4, 3.5, 0.06, 4.6, 0.1, 'clad');
  // Dachterrasse mit Geländer
  for (const s of [-1, 1]) add(s * (BW / 2 - 0.3), 2.8 + BH + 0.4, (BF + BR) / 2, 0.12, 0.9, BF - BR - 1, 'clad');
  add(0, 2.8 + BH + 1.2, BR + 1, BW - 0.6, 0.12, 0.12, 'clad'); add(0, 2.8 + BH + 1.2, BF - 1, BW - 0.6, 0.12, 0.12, 'clad');
  add(0, 2.8 + BH + 0.5, BR + 1.4, BW - 1.2, 0.3, 3, 'carbon');                        // Solarpanel/Deck hinten
  // ---- Heck: durchgehendes rotes Leuchtband, AURELIS, Leiter, Stoßstange
  add(0, 6.8, BR - 0.04, BW - 1.2, 0.5, 0.12, 'clad');
  add(0, 6.84, BR - 0.09, BW - 1.5, 0.32, 0.06, 'rear');
  for (const s of [-1, 1]) add(s * (BW / 2 + 0.02), 5.0, BR + 0.6, 0.06, 4.2, 0.1, 'rear');   // senkrechte Eck-Leuchten
  add(0, 8.0, BR - 0.05, 3.0, 0.7, 0.05, 'badge');                                     // AURELIS
  add(0, 1.4, BR - 0.2, W + 0.2, 1.0, 0.7, 'carbon');                                  // Heckstoßstange
  for (const s of [-1, 1]) add(s * 2.4, 0.6, BR - 0.5, 0.4, 1.9, 0.5, 'clad');
  for (const s of [1]) { for (const xx of [3.2, 4.0]) add(s * xx, 3, BR - 0.3, 0.15, 7, 0.15, 'clad'); for (let r = 0; r < 7; r++) add(s * 3.6, 3.2 + r * 0.9, BR - 0.3, 0.9, 0.12, 0.14, 'clad'); }   // Leiter
  // ---- Kotflügel / Radkästen über den großen Reifen (eckig)
  for (const [z, w] of [[9.5, 6], [-11.2, 10.5]]) for (const s of [-1, 1]) {
    add(s * (X + 0.3), 4.6, z, 1.0, 0.7, w, 'carbon');
    for (const d of [-1, 1]) add(s * (X + 0.3), 4.0, z + d * (w / 2 - 1.2), 1.0, 1.4, 2.4, 'carbon', d * 0.55);
  }
  return m;
}

// Aurelis V8: futuristischer Hypercar (nach Foto, eigenständig). Extrem flach und breit, kantige, facettierte Flächen,
// dunkles Metallic-Schwarz, blaue LED-Linien. Besonderheit: große, teils geschlossene Aero-Radabdeckungen mit
// leuchtend blauen Segmenten rundum (keine normalen Felgen). Große Flächen als durchgehende Platten.
function aurelisv8Model() {
  const m = [], W = 8.4, X = W / 2, add = (...b) => m.push(b);
  const ZF = 10.4, ZR = -10.2, FA = 5.9, RA = -5.8, AXY = 1.3, AR = 1.8, BOT = 0.45, TH = 0.3;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const along = (pts, z) => { if (z >= pts[0][0]) return pts[0][1]; for (let k = 1; k < pts.length; k++) if (z >= pts[k][0]) { const [za, ya] = pts[k - 1], [zb, yb] = pts[k]; return lerp(yb, ya, (z - zb) / (za - zb)); } return pts[pts.length - 1][1]; };
  const plate = (x, w, za, ya, zb, yb, key, th = TH) => { const len = Math.hypot(za - zb, ya - yb), ang = Math.atan2(yb - ya, za - zb); add(x, (ya + yb) / 2 - th, (za + zb) / 2, w, th, len + 0.12, key, ang); };
  const plates = (pts, x, w, key, th) => { for (let k = 0; k < pts.length - 1; k++) plate(x, w, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], key, th); };
  const round = (x, y, z, r, key, d = 0.3) => { add(x, y - r, z, r * 1.1, r * 2, d, key); add(x, y - r * 0.55, z, r * 2, r * 1.1, d, key); add(x, y - r * 0.82, z, r * 1.7, r * 1.64, d, key); };
  const HOOD = [[ZF, 1.35], [8.6, 1.85], [4.8, 2.15]];
  const WIND = [[4.8, 2.15], [0.9, 3.75]];
  const ROOF = [[0.9, 3.75], [-1.6, 3.82], [-3.8, 3.6]];
  const BACK = [[-3.8, 3.6], [-6.0, 3.2], [-7.8, 2.9]];
  const DECK = [[-7.8, 2.95], [-9.2, 3.1]];
  const CENTER = [...HOOD, ...WIND.slice(1), ...ROOF.slice(1), ...BACK.slice(1), ...DECK.slice(1), [ZR, 2.6]];
  const FEND = [[10.0, 2.0], [7.4, 2.5], [4.8, 2.5], [2.8, 2.35]];
  const cap = z => along(CENTER, z) - TH;
  const shoulder = z => lerp(2.2, 2.45, (4.6 - z) / 12) + 0.45 * Math.max(0, 1 - Math.abs(z - RA) / 3.0) + 0.3 * Math.max(0, 1 - Math.abs(z - FA) / 2.6);
  const wid = z => W + 0.5 * Math.max(0, 1 - Math.abs(z - RA) / 2.7) + 0.3 * Math.max(0, 1 - Math.abs(z - FA) / 2.4) - Math.max(0, z - 8.6) * 1.7 - Math.max(0, -8.8 - z) * 1.9;
  const D = 0.45, dz = D * 1.5;
  const z0 = ZR + D / 2, FZ = z0 + Math.ceil((ZF - z0) / D - 1) * D + dz / 2, RZ = z0 - dz / 2;
  const surfR = x => Math.max(RZ, -8.8 - (W - 2 * Math.abs(x)) / 1.9 - dz / 2) - 0.06;
  const FX = 2.75, FW = 1.7;
  for (let z = z0; z < ZF; z += D) {
    const c = cap(z), sh = shoulder(z), w = wid(z), body = Math.min(sh, c);
    let arch = 0;
    for (const a of [FA, RA]) { const d = Math.abs(z - a); if (d < AR) arch = Math.max(arch, AXY + Math.sqrt(AR * AR - d * d)); }
    if (arch) {
      add(0, BOT, z, 4.2, body - BOT, dz, 'skin');
      const a = Math.min(arch, body - 0.1);
      for (const s of [-1, 1]) add(s * (w / 2 - 0.9), a, z, 1.8, body - a, dz, 'skin');
    } else {
      add(0, BOT, z, w - 1.1, 0.35, dz, 'carbon');
      add(0, BOT + 0.35, z, w, Math.max(0.1, body - BOT - 0.75), dz, 'skin');
      add(0, body - 0.4, z, w - 0.4, 0.4, dz, 'skin');
    }
    if (z < 10 && z > 2.8) { const f = along(FEND, z) - TH; if (f > body) for (const s of [-1, 1]) add(s * FX, body - 0.05, z, FW, f - body + 0.05, dz, 'skin'); }
    if (z < 4.6 && z > -7.0 && c > body) {                                                                // niedriges Glas-Cockpit
      const wg = lerp(4.9, 3.9, (c - 2.15) / 1.8), winTop = c - 0.16;
      if (winTop > body + 0.1) { add(0, body, z, wg, winTop - body, dz, 'pane'); add(0, winTop, z, wg - 0.2, c - winTop + 0.02, dz, 'skin'); }
      else add(0, body, z, wg, c - body + 0.02, dz, 'skin');
    }
  }
  plates(HOOD, 0, 4.2, 'skin'); for (const s of [-1, 1]) plates(FEND, s * FX, FW + 0.1, 'skin');
  plates(ROOF, 0, 4.4, 'skin'); plates(ROOF, 0, 2.6, 'roof', TH + 0.04);
  plates(BACK, 0, 4.3, 'skin'); plates(BACK, 0, 3.4, 'pane', TH + 0.04);
  plates(DECK, 0, 5.6, 'skin');
  // scharfe Haubenkanten (facettiert) + Mittelgrat
  for (const s of [-1, 1]) plate(s * 1.4, 0.12, 9.4, along(HOOD, 9.4) + 0.04, 4.8, along(HOOD, 4.8) + 0.04, 'crease', 0.1);
  plate(0, 0.5, 9.6, along(HOOD, 9.6) + 0.06, 5.0, along(HOOD, 5.0) + 0.1, 'carbon', 0.1);
  // Frontscheibe schmaler nach oben
  const wsAt = z => lerp(4.9, 3.9, (along(WIND, z) - 2.15) / 1.8);
  for (let k = 0; k < 2; k++) { const za = 4.6 - k * 1.7, zb = za - 1.7, ya = along(WIND, za), yb = along(WIND, zb), wm = wsAt((za + zb) / 2); plate(0, wm - 0.3, za, ya, zb, yb, 'pane'); for (const s of [-1, 1]) plate(s * (wm / 2 - 0.1), 0.3, za, ya + 0.03, zb, yb + 0.03, 'skin'); }
  // ---- Front: blaue LED-Signatur (breiter Bogen), scharfe Canards, dunkler Splitter
  add(0, 2.05, FZ + 0.02, 3.4, 0.18, 0.12, 'drl');                                                        // zentrale blaue Linie
  for (const s of [-1, 1]) {
    plate(s * 2.9, 0.22, FZ + 0.05, 2.1, FZ + 0.05, 1.0, 'drl', 0.12);                                   // blauer Haken nach unten außen
    add(s * 3.7, 1.5, FZ + 0.0, 1.0, 1.6, 0.14, 'carbon');                                                // seitlicher Lufteinlass
    for (let k = 0; k < 3; k++) add(s * 3.7, 1.1 + k * 0.4, FZ + 0.06, 0.8, 0.12, 0.05, 'drl');           // blaue Lamellen
    add(s * (wid(9.6) / 2 + 0.05), 1.6, 9.2, 0.5, 0.18, 1.2, 'carbon', 0.2);                              // Canard
  }
  add(0, 0.9, FZ + 0.05, W - 1.6, 0.6, 0.14, 'carbon');                                                   // unterer Grill
  for (let k = -5; k <= 5; k++) add(k * 0.32, 0.95, FZ + 0.1, 0.1, 0.5, 0.05, 'mesh');
  add(0, 0.25, FZ + 0.12, W - 2.0, 0.14, 0.55, 'carbon');                                                 // Splitter
  add(0, 1.9, FZ + 0.16, 0.8, 0.55, 0.06, 'badge');                                                       // Logo
  // ---- Seite: blaue Akzentlinie, großer Seiteneinlass vor dem Hinterrad
  for (const s of [-1, 1]) {
    add(s * (X + 0.02), BOT + 0.2, -0.3, 0.1, 0.12, FA - RA - 3.6, 'drl');                                // blaue Schwellerlinie
    add(s * (X + 0.04), shoulder(-2.6) - 0.5, -2.6, 0.1, 0.9, 1.9, 'carbon');                             // Lufteinlass
    for (let k = 0; k < 3; k++) add(s * (X + 0.09), shoulder(-2.6) - 0.85 + k * 0.3, -2.6, 0.06, 0.08, 1.6, 'drl');
    plate(s * (X - 0.05), 0.1, 3.4, shoulder(3.4) - 0.2, -3.6, shoulder(-3.6) - 0.1, 'crease', 0.08);     // Charakterlinie
  }
  add(0, 0.25, 0, 5.6, 0.35, ZF - ZR - 1.6, 'carbon');
  // ---- Heck: breites blaues Leuchtband, aggressiver Diffusor, kleiner Abrisskanten-Flügel
  add(0, along(DECK, -8.7) + 0.08, -8.9, 5.4, 0.14, 0.55, 'skin');
  add(0, 2.7, RZ - 0.02, W - 1.2, 0.26, 0.1, 'drl');                                                      // durchgehendes blaues Band
  for (const s of [-1, 1]) { add(s * (wid(-9.2) / 2 + 0.02), 2.3, -9.0, 0.06, 1.1, 0.9, 'drl'); add(s * 2.9, 1.3, surfR(s * 3.0) - 0.02, 0.3, 1.0, 0.08, 'drl'); }
  add(0, 2.35, RZ - 0.04, 2.6, 0.2, 0.05, 'badge');                                                       // AURELIS
  add(0, 0.45, RZ + 0.08, W - 1.0, 0.7, 0.45, 'carbon');                                                  // Diffusor
  for (let k = -3; k <= 3; k++) add(k * 0.75, 0.45, RZ - 0.14, 0.08, 0.65, 0.3, 'carbon');
  add(0, 1.95, RZ + 0.1, W - 1.8, 0.18, 0.5, 'carbon');                                                   // kleiner Heckflügel/Abrisskante
  // ---- Aero-Radabdeckungen mit leuchtend blauen Segmenten (statt normaler Felgen)
  const disc = (cx, cy, z, r, key, dx) => { add(cx, cy - r, z, dx, r * 2, r * 1.1, key); add(cx, cy - r * 0.55, z, dx, r * 1.1, r * 2, key); add(cx, cy - r * 0.82, z, dx, r * 1.64, r * 1.7, key); };   // Scheibe quer (zur Seite gewandt)
  for (const z of [FA, RA]) for (const s of [-1, 1]) {
    const cx = s * (X + 0.1), cy = 2.05, R = 1.95;
    disc(cx, cy, z, R, 'clad', 0.3);                                                                      // Aero-Abdeckung (Kontur)
    disc(cx + s * 0.16, cy, z, R - 0.22, 'carbon', 0.12);                                                 // vertiefte Fläche
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; add(cx + s * 0.26, cy + Math.sin(a) * (R - 0.5), z + Math.cos(a) * (R - 0.5), 0.1, 0.32, 0.32, 'drl'); }   // blauer Segmentring
    disc(cx + s * 0.22, cy, z, R * 0.42, 'clad', 0.1);                                                    // Nabe
    add(cx + s * 0.32, cy, z, 0.1, 0.5, 0.5, 'badge'); add(cx + s * 0.38, cy, z, 0.08, 0.2, 0.2, 'drl');   // Logo
  }
  return m;
}

// Aurelis Varenne 6.4: klassisches Luxus-Grand-Touring-Coupé im Stil der 70er/80er (nach Foto, eigenständig).
// Lang, breit, kantig: lange flache Haube, breiter Chromgrill mit Querstreben, vier eckige Scheinwerfer, gerade
// Linien, eckige Radläufe, Turbinen-Felgen, Chromstoßstangen und -zierleisten, volle rote Heck-Leuchte.
// Zweifarbig: unten metallic-burgunderrot ('tone'), oben Champagner-Silber ('skin'), gerade Trennlinie an der Gürtellinie.
// Marschgleiter LC-9: großes Militär-Luftkissenboot (LCAC-Stil). Flaches offenes Deck
// auf dicker schwarzer Gummischürze, zwei große ummantelte Heck-Fans mit Rudern,
// Steuerhaus, Warnstreifen. Fährt als Hovercraft (gleitet über Wasser/Sand/Schnee).
function grollgleiterModel() {
  const m = [], add = (...b) => m.push(b);
  const W = 9.0, X = W / 2, L = 18.0;
  // ---- Luftkissen-Schürze (dickes schwarzes Gummi) rundum, mit Segmentfalten
  add(0, 0.55, 0, W + 0.8, 1.5, L, 'clad');
  add(0, 0.15, 0, W + 1.5, 0.6, L + 0.7, 'clad');                                 // breiter Bodenrand
  for (let z = -L / 2 + 1.4; z <= L / 2 - 1.4; z += 2.3) for (const s of [-1, 1]) add(s * (X + 0.5), 0.55, z, 0.35, 1.6, 1.1, 'shade');
  for (let x = -X + 1.4; x <= X - 1.4; x += 2.3) for (const s of [-1, 1]) add(x, 0.55, s * (L / 2 + 0.5), 1.1, 1.6, 0.35, 'shade');
  // ---- flaches Deck (oliv) + strukturierte Deckplatte
  add(0, 1.55, 0, W - 0.4, 0.7, L - 1.0, 'skin');
  add(0, 1.95, -0.5, W - 2.2, 0.3, L - 4.0, 'tone');
  // ---- niedrige Seitenwände mit Reling und Warnstreifen
  for (const s of [-1, 1]) {
    add(s * (X - 0.4), 2.25, -0.5, 0.5, 1.4, L - 2.4, 'matt');
    add(s * (X - 0.4), 3.05, -0.5, 0.6, 0.22, L - 2.4, 'chrome');                 // Reling
    add(s * (X - 0.35), 2.6, 2.2, 0.55, 0.7, 4.6, 'warn');                        // Warnstreifen vorn
  }
  // ---- Bugrampe (angewinkelt) mit Warn-Chevron
  add(0, 2.1, L / 2 - 0.5, W - 1.2, 1.9, 1.3, 'matt', -0.4);
  add(0, 2.2, L / 2 + 0.05, W - 2.4, 1.1, 0.5, 'warn', -0.4);
  add(0, 1.0, L / 2 + 0.3, W - 0.6, 0.7, 0.5, 'chrome');                          // Rammschutz unten
  // ---- Steuerhaus vorne rechts (Fenster rundum, Antenne)
  add(2.2, 2.7, 4.4, 3.2, 2.7, 3.6, 'matt');
  add(2.2, 3.5, 4.4, 3.3, 1.1, 3.7, 'pane');
  add(2.2, 4.45, 4.4, 3.4, 0.4, 3.8, 'matt');                                     // Dach
  add(3.4, 5.3, 4.4, 0.18, 1.8, 0.18, 'chrome');                                  // Antenne
  add(-1.0, 3.0, 5.3, 1.2, 0.5, 0.2, 'light');                                    // Frontlicht
  // ---- Maschinenhaus hinten zwischen den Fans
  add(0, 2.5, -5.4, 4.2, 2.1, 3.0, 'matt');
  add(0, 2.6, -5.4, 2.4, 1.3, 3.1, 'warn');
  add(0, 3.7, -5.4, 3.0, 0.5, 2.0, 'chrome');                                     // Lüftungsgitter
  // ---- zwei große ummantelte Heck-Fans (Käfig + Blätter + Ruder)
  const fan = (fx) => {
    const cy = 3.5, cz = -7.6, R = 2.6;
    add(fx, cy + R - 0.5, cz, 2 * (R - 0.9), 0.7, 1.5, 'matt');                   // Mantel oben
    add(fx, cy - R + 0.5, cz, 2 * (R - 0.9), 0.7, 1.5, 'matt');                   // unten
    for (const s of [-1, 1]) {
      add(fx + s * (R - 0.35), cy, cz, 0.7, 2 * (R - 0.9), 1.5, 'matt');          // Seiten
      add(fx + s * (R - 1.1), cy + (R - 1.1), cz, 1.4, 1.4, 1.5, 'matt');         // obere Ecke
      add(fx + s * (R - 1.1), cy - (R - 1.1), cz, 1.4, 1.4, 1.5, 'matt');         // untere Ecke
    }
    add(fx, cy, cz - 0.45, 2 * R - 1.3, 0.5, 0.3, 'chrome');                      // Blatt waagrecht (hinten sichtbar)
    add(fx, cy, cz - 0.45, 0.5, 2 * R - 1.3, 0.3, 'chrome');                      // Blatt senkrecht
    add(fx + (R - 1.3), cy + (R - 1.3), cz - 0.45, 1.6, 0.4, 0.3, 'chrome', 0);   // Diagonalblatt
    add(fx - (R - 1.3), cy + (R - 1.3), cz - 0.45, 1.6, 0.4, 0.3, 'chrome', 0);
    add(fx, cy, cz - 0.1, 1.3, 1.3, 0.6, 'warn');                                 // Nabe
    for (const rv of [-1.0, 1.0]) add(fx + rv, cy - 1.3, cz - 1.5, 0.3, 2.2, 1.0, 'matt');  // 2 niedrige Ruder dahinter
  };
  fan(-2.7); fan(2.7);
  // ---- Hecklichter (rot) am Maschinenhaus
  for (const s of [-1, 1]) add(s * 1.6, 2.2, -6.95, 0.8, 0.5, 0.2, 'rear');
  return m;
}

// Aurelis Hydra X1: Reverse-Trike aus Superbike, ATV-Quad und Jetski.
// Zwei große Vorderräder, ein breites Heckrad, Jetski-Bug, Lenker + Sattel,
// breite Seiten-Schwimmer, hinten große Wasserjet-Einheit mit Leuchtring.
function hydraModel() {
  const m = [], add = (...b) => m.push(b);
  // ---- Kiel / Unterboden (schwarz), durchgehend und tief
  add(0, 0.25, 0.3, 4.0, 1.0, 23.0, 'clad');
  add(0, 0.15, -1.0, 2.6, 0.5, 20.0, 'matt');                                   // Mittelgrat unten
  // ---- Hauptrumpf (Silber), flach und breit
  add(0, 1.0, -0.5, 4.4, 1.7, 19.0, 'skin');
  add(0, 2.2, -1.0, 3.6, 0.9, 15.0, 'skin');                                    // Deckband
  // blaue Signatur-Streifen über dem Rumpf
  for (const s of [-1, 1]) add(s * 1.35, 2.55, -0.5, 0.9, 0.3, 13.5, 'accent');
  add(0, 2.5, 3.5, 2.0, 0.3, 7.0, 'accent');                                    // blauer Mittelkeil vorn
  // ---- Jetski-Bug: gestufte, nach vorn abfallende Spitze
  add(0, 1.15, 10.4, 3.4, 1.5, 2.2, 'skin');
  add(0, 0.95, 12.0, 2.4, 1.4, 1.8, 'skin');
  add(0, 0.8, 13.4, 1.5, 1.2, 1.6, 'skin');
  add(0, 0.65, 14.6, 0.8, 1.0, 1.4, 'clad');                                    // schwarze Bugspitze
  add(0, 1.9, 11.2, 2.6, 0.5, 2.6, 'accent', -0.18);                           // blaue Bugschräge
  add(0, 0.55, 9.8, 4.2, 0.7, 2.0, 'clad');                                     // schwarzer Frontsplitter
  // ---- schmale LED-Scheinwerfer auf der schwarzen Bugfront
  for (const s of [-1, 1]) add(s * 0.95, 1.45, 14.1, 1.4, 0.35, 0.18, 'light');
  add(0, 1.45, 14.15, 0.5, 0.22, 0.16, 'glow');                                 // blauer Mittelpunkt
  // ---- Front-Cowl / Armaturenverkleidung vor dem Lenker
  add(0, 2.4, 6.6, 3.8, 1.5, 3.2, 'skin');
  add(0, 2.5, 7.1, 2.2, 1.0, 2.8, 'accent');                                    // blaues Cowl-Zentrum
  add(0, 3.2, 6.2, 2.0, 0.5, 1.2, 'matt');                                      // dunkles Instrumentenfeld
  // ---- Lenker (schwarz): Riser, breite Stange, Griffe, Spiegelstummel
  add(0, 3.0, 5.0, 1.0, 1.8, 1.0, 'clad');
  add(0, 4.5, 5.2, 5.6, 0.45, 0.45, 'clad');
  for (const s of [-1, 1]) {
    add(s * 2.6, 4.45, 5.55, 0.9, 0.5, 0.6, 'matt');                           // Griff
    add(s * 3.05, 4.5, 5.3, 0.4, 0.4, 0.4, 'clad');                            // Bar-Ende
    add(s * 1.5, 4.0, 5.9, 0.5, 0.5, 0.6, 'matt');                             // Hebel
  }
  // ---- Sattel (schwarz) hinter dem Lenker
  add(0, 2.9, -0.3, 3.2, 0.8, 5.4, 'clad');
  add(0, 3.3, -2.6, 3.0, 1.0, 1.8, 'clad');                                     // Sitzhöcker
  // ---- Schwingarme zu den Vorderrädern (Silber + Blau)
  for (const s of [-1, 1]) {
    add(s * 3.5, 1.5, 8.2, 3.2, 1.1, 2.6, 'skin');
    add(s * 3.7, 1.45, 8.2, 2.9, 0.5, 1.1, 'accent');                          // blaue Armkante
    add(s * 2.5, 2.3, 9.6, 1.8, 0.8, 4.0, 'skin', -0.14);                      // Frontflügel
    add(s * 2.7, 2.25, 10.1, 1.1, 0.4, 3.2, 'accent', -0.14);                  // blauer Flügelstreifen
  }
  // ---- Vordere Kotflügel über den großen Rädern (schwarz), mit Steg zum Körper
  for (const s of [-1, 1]) {
    const x = s * 5.0;
    add(x, 4.8, 8.5, 2.3, 0.7, 4.0, 'clad');                                    // Abdeckung oben
    add(x, 3.6, 10.5, 2.3, 1.6, 0.6, 'clad', -0.45);                           // vordere Schürze
    add(x, 3.6, 6.5, 2.3, 1.6, 0.6, 'clad', 0.45);                            // hintere Schürze
    add(x - s * 1.6, 4.4, 8.5, 1.4, 0.6, 2.6, 'skin');                         // Steg zum Schwingarm
    add(x + s * 0.15, 4.3, 8.5, 0.5, 0.5, 3.8, 'accent');                      // blaue Zierleiste
  }
  // ---- breite Seiten-Schwimmerpaneele (Silber mit Blau und schwarzer Unterkante)
  for (const s of [-1, 1]) {
    add(s * 2.7, 0.7, -1.5, 1.5, 1.3, 12.5, 'skin');
    add(s * 3.0, 0.55, -1.5, 1.0, 0.6, 11.5, 'accent');                        // blauer Streifen
    add(s * 2.7, 0.2, -1.5, 1.6, 0.4, 12.5, 'clad');                           // schwarze Unterkante
    add(s * 3.1, 1.2, 4.8, 0.8, 0.9, 2.0, 'skin', -0.2);                       // vorderer Schwimmerzipfel
    add(s * 3.0, 0.9, -7.6, 1.2, 1.1, 2.4, 'clad', 0.2);                       // hinterer Schwimmerabschluss
    add(s * 3.1, 1.3, -7.8, 0.6, 0.5, 1.6, 'glow', 0.2);                       // blauer Jet-Schlitz seitlich
  }
  // ---- flacher, durchgehender Heckaufbau über dem freiliegenden Heckrad (Rad unten frei)
  add(0, 3.7, -4.0, 3.2, 1.3, 2.4, 'skin');                                      // vom Sattel
  add(0, 3.8, -4.0, 1.6, 0.8, 2.4, 'accent');
  add(0, 4.8, -7.3, 3.8, 0.8, 5.0, 'skin');                                      // Hugger-Dach über dem Rad
  add(0, 4.85, -7.3, 1.8, 0.5, 5.0, 'accent');                                   // blaues Band
  add(0, 4.1, -5.6, 3.2, 1.4, 1.6, 'skin');                                      // Brücke Sattel→Hugger (keine Lücke)
  for (const s of [-1, 1]) add(s * 1.85, 4.0, -7.3, 0.4, 1.4, 4.6, 'clad');     // schmale Schürze, Rad sichtbar
  add(0, 4.2, -4.9, 2.2, 0.4, 0.5, 'rear');                                      // Bremslicht
  // ---- Wasserjet-Düse hinter dem Heckrad: Glühring zeigt nach HINTEN (Rückfläche)
  const NY = 2.7;
  add(0, NY, -10.1, 2.6, 2.6, 1.3, 'clad');                                      // kurzer Düsenhals am Rad
  add(0, NY, -10.8, 3.3, 3.3, 0.9, 'matt');                                      // Düsenkörper (dunkel)
  for (const s of [-1, 1]) for (const d of [-1, 1]) add(s * 1.75, NY + d * 1.75, -10.8, 1.0, 1.0, 0.9, 'clad');  // achteckige Ecken
  const NZ = -11.4;                                                              // Rückfläche = ganz hinten
  add(0, NY + 1.45, NZ, 2.5, 0.7, 0.3, 'glow');                                  // Leuchtring oben
  add(0, NY - 1.45, NZ, 2.5, 0.7, 0.3, 'glow');                                  // Leuchtring unten
  for (const s of [-1, 1]) {
    add(s * 1.45, NY, NZ, 0.7, 2.5, 0.3, 'glow');                                // Leuchtring Seiten
    add(s * 1.0, NY + 1.0, NZ, 1.0, 1.0, 0.3, 'glow');                           // obere Ecke
    add(s * 1.0, NY - 1.0, NZ, 1.0, 1.0, 0.3, 'glow');                           // untere Ecke
  }
  add(0, NY, NZ, 1.5, 1.5, 0.3, 'glow');                                         // heller Jet-Kern
  return m;
}

// CHRONOS: exklusiver, flacher Sportwagen in Violett-Schwarz mit leuchtenden Violett-Linien.
function chronosModel() {
  const m = [], add = (...b) => m.push(b);
  const W = 7.2, X = W / 2;
  add(0, 0.35, 0, W, 0.5, 17.0, 'carbon');                       // Unterboden
  add(0, 0.8, 0, W, 1.4, 16.0, 'body');                          // Hauptkörper
  add(0, 0.85, 8.2, W - 1.2, 1.0, 1.8, 'body', -0.32);           // abfallende Nase
  add(0, 1.0, 9.3, W - 2.4, 0.55, 0.9, 'carbon', -0.4);          // Frontsplitter
  // Kabine (Fastback), dunkles Glas
  add(0, 2.2, -0.6, W - 1.8, 1.3, 6.6, 'body');
  add(0, 3.5, -0.9, W - 2.6, 0.35, 5.2, 'carbon');               // Dachschiene
  add(0, 2.15, 2.9, W - 2.6, 1.15, 0.3, 'pane', -0.4);           // Frontscheibe
  add(0, 2.15, -4.1, W - 2.6, 1.1, 0.3, 'pane', 0.55);           // Heckscheibe (fastback)
  for (const s of [-1, 1]) add(s * (X - 0.55), 2.35, -0.6, 0.12, 0.85, 5.6, 'pane');   // Seitenfenster
  // violette Signatur-Leuchtlinien
  for (const s of [-1, 1]) add(s * (X + 0.03), 1.05, 0, 0.09, 0.26, 13.2, 'glow');     // Flanke
  add(0, 1.92, 1.0, 0.34, 0.1, 11.0, 'glow');                    // Haubenmittellinie
  for (const s of [-1, 1]) add(s * 1.4, 1.95, -7.6, 0.2, 0.1, 2.2, 'glow');            // Heckdeckel-Linien
  // schmale Scheinwerfer + durchgehendes Heck-Leuchtband
  for (const s of [-1, 1]) add(s * 2.0, 1.55, 9.0, 1.5, 0.3, 0.14, 'light');
  add(0, 1.65, -8.95, W - 1.4, 0.4, 0.14, 'rear');
  add(0, 1.0, -8.95, W - 2.0, 0.4, 0.16, 'glow');                // violetter Diffusor-Schein
  // Diffusor + integrierter Entenbürzel + Lufteinlässe
  add(0, 0.65, -8.6, W - 1.0, 0.5, 0.7, 'carbon');
  add(0, 2.42, -7.9, W - 1.8, 0.24, 1.0, 'body');
  for (const s of [-1, 1]) add(s * 2.2, 0.9, 8.5, 1.1, 0.5, 0.35, 'carbon');
  return m;
}

function varenneModel() {
  const m = [], add = (...b) => m.push(b);
  const W = 8.0, X = W / 2, ZF = 12.0, ZR = -9.4, FA = 6.8, RA = -6.1;
  const BOT = 0.55, BELT = 3.0, ROOF = 4.9, CF = 4.7, CR = -3.8;
  // ---- unterer Wagenkörper (burgunderrot) + Schweller
  add(0, BOT, 0, W, BELT - BOT, ZF - ZR - 1.0, 'tone');
  add(0, BOT - 0.12, 0, W - 0.5, 0.35, ZF - ZR - 2.0, 'clad');                              // Schwellerschatten
  add(0, BOT, (CF + 0.6 + ZF - 0.4) / 2, W - 0.3, BELT - BOT, ZF - 0.4 - (CF + 0.6), 'tone');  // Vorderwagen voll
  // ---- Haube (Champagner, lang und flach) mit abfallender Nase
  add(0, BELT, (CF + 0.2 + ZF - 0.6) / 2, W - 0.5, 0.45, ZF - 0.6 - (CF + 0.2), 'skin');
  add(0, BELT - 0.35, ZF - 0.2, W - 0.8, 0.5, 0.5, 'skin');                                  // Nasenkante
  for (const s of [-1, 1]) add(s * 1.5, BELT + 0.02, (CF + 1 + ZF - 1) / 2, 0.12, 0.1, ZF - 1 - (CF + 1), 'crease');   // Haubensicken
  add(0, BELT + 0.07, ZF - 0.5, 0.42, 0.22, 0.42, 'badge');                                  // Emblem auf der Haube
  // ---- Kabine: flaches, nach hinten eingezogenes Coupé-Greenhouse (kein Kasten)
  const GH = ROOF - BELT;                                                                     // Fensterbandhöhe
  add(0, BELT, (CF + CR) / 2, W - 0.9, GH - 0.3, CF - CR, 'skin');                            // Kabinenkörper, schmaler als Karosse
  add(0, ROOF - 0.18, (CF - 0.7 + CR + 1.0) / 2, W - 1.6, 0.36, CF - CR - 1.7, 'skin');       // ein schmales, kurzes Dach (saubere Fase)
  add(0, BELT + 0.35, CF + 0.05, W - 1.9, GH - 0.65, 0.3, 'pane', -0.32);                     // stark geneigte Frontscheibe
  add(0, BELT + 0.35, CR - 0.05, W - 1.9, GH - 0.65, 0.3, 'pane', 0.32);                      // geneigte Heckscheibe
  for (const s of [-1, 1]) {
    for (const [z0, z1] of [[CF - 0.4, 0.5], [-0.1, CR + 0.4]]) add(s * (X - 0.45), BELT + 0.4, (z0 + z1) / 2, 0.08, GH - 0.75, z0 - z1, 'pane');  // zwei Seitenfenster, oben eingezogen
    add(s * (X - 0.42), BELT + 0.35, 0.2, 0.1, GH - 0.6, 0.35, 'skin');                       // schlanke B-Säule
    add(s * (X - 0.05), BELT - 0.05, 0.3, 0.06, 0.16, CF - CR + 0.1, 'chrome');               // Fensterchrom unten
    add(s * (X - 0.28), ROOF - 0.3, 0.3, 0.06, 0.14, CF - CR - 1.6, 'chrome');                // Fensterchrom oben
  }
  // ---- Kofferraum (Champagner, kurz und flach)
  add(0, BELT, (CR - 0.2 + ZR + 0.5) / 2, W - 0.6, 0.42, CR - 0.2 - (ZR + 0.5), 'skin');
  add(0, BELT - 0.32, ZR + 0.3, W - 0.9, 0.5, 0.5, 'skin');                                   // abfallende Heckkante
  // ---- eckige Radläufe (burgunderrot) mit schwarzer Kante über großen Rädern
  for (const z of [FA, RA]) for (const s of [-1, 1]) {
    const x = s * (X + 0.12);
    add(x, 2.0, z, 0.6, 1.4, 4.6, 'tone');                                                   // ausgestellte Flanke
    for (const d of [-1, 1]) add(x, 1.6, z + d * 1.9, 0.6, 1.8, 0.9, 'tone', d * 0.5);       // schräge Ecken
    add(x + s * 0.05, 1.3, z, 0.6, 0.25, 4.9, 'clad');                                       // schwarze Radlaufkante
    for (const d of [-1, 1]) add(x + s * 0.05, 1.0, z + d * 2.0, 0.6, 0.25, 1.0, 'clad', d * 0.5);
  }
  // ---- Front: breiter Chromgrill mit Querstreben, vier eckige Scheinwerfer, Chromstoßstange
  add(0, 1.2, ZF + 0.02, 3.4, 1.9, 0.14, 'chrome');
  add(0, 1.35, ZF + 0.08, 3.0, 1.6, 0.08, 'grille');
  for (let k = 0; k < 6; k++) add(0, 1.45 + k * 0.26, ZF + 0.13, 2.9, 0.08, 0.05, 'chrome');  // Querstreben
  for (const s of [-1, 1]) {
    add(s * 3.0, 1.95, ZF + 0.04, 1.2, 0.55, 0.1, 'clad'); add(s * 3.0, 2.0, ZF + 0.1, 1.0, 0.4, 0.06, 'light');   // äußerer Scheinwerfer
    add(s * 1.95, 1.95, ZF + 0.04, 0.7, 0.55, 0.1, 'clad'); add(s * 1.95, 2.0, ZF + 0.1, 0.52, 0.4, 0.06, 'light');  // innerer Scheinwerfer
    add(s * 2.2, 0.55, ZF + 0.18, 0.5, 0.3, 0.1, 'clad');                                     // Nebel/Blinker im Stoßfänger
  }
  add(0, 0.75, ZF + 0.22, W + 0.3, 0.55, 0.5, 'chrome');                                      // Chromstoßstange
  add(0, 0.3, ZF + 0.16, W - 1.0, 0.35, 0.4, 'clad');                                         // Spoilerlippe unten
  add(0, 1.95, ZF + 0.16, 1.6, 0.4, 0.05, 'plate');
  // ---- Seite: Chromzierleiste an der Trennlinie, Türgriffe, Türfugen
  for (const s of [-1, 1]) {
    add(s * (X + 0.02), BELT - 0.3, 0.2, 0.07, 0.2, ZF - ZR - 3.0, 'chrome');                 // Zierleiste
    add(s * (X + 0.04), BELT - 0.55, 1.2, 0.07, 0.2, 0.7, 'chrome');                          // Türgriff
    add(s * (X + 0.02), BOT + 0.1, 0.2, 0.07, 0.25, ZF - ZR - 3.2, 'chrome');                 // untere Zierleiste
    add(s * (X + 0.01), 0.9, -0.3, 0.05, BELT - 1.0, 0.07, 'shut');                           // Türfuge
  }
  // ---- Heck: volle rote Leuchte mit Segmenten + AURELIS, Chromstoßstange
  add(0, 2.5, ZR - 0.02, W - 0.8, 0.5, 0.1, 'clad');
  add(0, 2.55, ZR - 0.07, W - 1.0, 0.36, 0.06, 'rear');
  for (let k = -4; k <= 4; k++) add(k * 0.8, 2.55, ZR - 0.1, 0.08, 0.34, 0.04, 'clad');       // Segmentteiler
  add(0, 2.55, ZR - 0.11, 1.4, 0.24, 0.04, 'badge');                                          // AURELIS-Logo in der Mitte
  add(0, 0.75, ZR - 0.22, W + 0.3, 0.55, 0.5, 'chrome');                                      // Chromstoßstange
  add(0, 1.8, ZR - 0.14, 1.9, 0.45, 0.05, 'plate');
  return m;
}

// ARGENT: Aero-Concept-Limousine in Flüssigsilber (eigener Entwurf, inspiriert von einer Aerodynamik-Studie,
// keine Marke, kein Stern). ~5,7 m lang, 2,0 m breit, 1,6 m hoch. Tropfenform mit durchgehendem Dachbogen,
// langem Fastback und senkrechtem Kammheck, das ringsum von einem roten LED-Band gefasst ist. Front mit ovaler
// Lamellenmaske (blau beleuchtet) und schmalen, nach hinten gezogenen Scheinwerfern. Große geschlossene
// Turbinenräder. Große Flächen als Querscheiben entlang der Seitenlinie top(z); Anbauteile sitzen außen auf.
function argentModel() {
  const m = [], W = 8.0, X = W / 2, add = (...b) => m.push(b);
  const ZF = 11.4, ZR = -11.0, FA = 6.4, RA = -6.4, AXY = 1.4, AR = 1.9, BOT = 0.45, TH = 0.3;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const along = (pts, z) => {
    if (z >= pts[0][0]) return pts[0][1];
    for (let k = 1; k < pts.length; k++) if (z >= pts[k][0]) { const [za, ya] = pts[k - 1], [zb, yb] = pts[k]; return lerp(yb, ya, (z - zb) / (za - zb)); }
    return pts[pts.length - 1][1];
  };
  const plate = (x, w, za, ya, zb, yb, key, th = TH) => {
    const len = Math.hypot(za - zb, ya - yb), ang = Math.atan2(yb - ya, za - zb);
    add(x, (ya + yb) / 2 - th, (za + zb) / 2, w, th, len + 0.12, key, ang);
  };
  const plates = (pts, x, w, key, th) => { for (let k = 0; k < pts.length - 1; k++) plate(x, w, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], key, th); };
  const round = (x, y, z, r, key) => { add(x, y - r, z, r * 1.2, r * 2, 0.08, key); add(x, y - r * 0.6, z, r * 2, r * 1.2, 0.08, key); };
  // ---- Seitenlinie (Mitte): flache Nase → lange Haube → Frontscheibe → langer Dachbogen → Fastback → Kammheck-Deck
  const HOOD = [[ZF, 3.3], [9.6, 3.75], [3.2, 4.4]];
  const WIND = [[3.2, 4.4], [0.2, 6.25]];
  const ROOF = [[0.2, 6.25], [-2.4, 6.4], [-5.2, 6.15]];
  const BACK = [[-5.2, 6.15], [-8.6, 5.3], [-9.9, 4.85]];
  const DECK = [[-9.9, 4.85], [ZR, 4.65]];
  const CENTER = [...HOOD, ...WIND.slice(1), ...ROOF.slice(1), ...BACK.slice(1), ...DECK.slice(1), [ZR, 4.65]];
  const FEND = [[10.2, 3.45], [6.4, 4.05], [2.6, 4.0]];                 // Kotflügelkamm vorn, nur knapp über der Haube
  const FX = 2.9, FW = 1.7;
  const cap = z => along(CENTER, z) - TH;
  const shoulder = z => lerp(4.25, 4.6, (3.2 - z) / 13) + 0.28 * Math.max(0, 1 - Math.abs(z - RA) / 3.0);  // Hüfte überm Hinterrad
  const wid = z => W + 0.3 * Math.max(0, 1 - Math.abs(z - RA) / 3.0) - Math.max(0, z - 9.2) * 1.35 - Math.max(0, -9.4 - z) * 1.5;
  const D = 0.45, dz = D * 1.5;
  const z0 = ZR + D / 2, FZ = z0 + Math.ceil((ZF - z0) / D - 1) * D + dz / 2, RZ = z0 - dz / 2;
  const surfF = x => Math.min(FZ, 9.2 + (W - 2 * Math.abs(x)) / 1.35 + dz / 2) + 0.06;
  for (let z = z0; z < ZF; z += D) {
    const c = cap(z), sh = shoulder(z), w = wid(z), body = Math.min(sh, c);
    let arch = 0;
    for (const a of [FA, RA]) { const d = Math.abs(z - a); if (d < AR) arch = Math.max(arch, AXY + Math.sqrt(AR * AR - d * d)); }
    if (arch) {
      add(0, BOT, z, 4.4, body - BOT, dz, 'skin');
      const a = Math.min(arch, body - 0.1);
      for (const s of [-1, 1]) add(s * (w / 2 - 0.85), a, z, 1.7, body - a, dz, 'skin');
    } else {
      add(0, BOT, z, w - 0.8, 0.45, dz, 'skin');                                              // unten eingezogen
      add(0, BOT + 0.45, z, w, Math.max(0.1, body - BOT - 0.9), dz, 'skin');
      add(0, body - 0.45, z, w - 0.45, 0.45, dz, 'skin');                                     // runde Schulter
    }
    // Kotflügel-Volumen vorn unter der Kammplatte
    if (z < 10.2 && z > 2.6) { const f = along(FEND, z) - TH; if (f > body) for (const s of [-1, 1]) add(s * FX, body - 0.05, z, FW, f - body + 0.05, dz, 'skin'); }
    // Glaskabine (Seiten)
    if (z < 3.2 && z > -9.4 && c > body) {
      const wg = lerp(6.9, 6.1, (c - 4.4) / 1.85), winTop = c - 0.22;
      if (z > -7.8 && winTop > body + 0.15) {
        const pillar = Math.abs(z + 6.2) < 0.3;                                               // C-Säule
        add(0, body, z, wg, winTop - body, dz, pillar ? 'clad' : 'pane');
        add(0, winTop, z, wg - 0.2, c - winTop + 0.02, dz, 'skin');                           // Dachkante
      } else add(0, body, z, wg, c - body + 0.02, dz, 'skin');                                // Heckklappe in Wagenfarbe
    }
  }
  // ---- durchgehende Platten oben (glatte Haube, Dach, Fastback, Deck – keine Stufen)
  plates(HOOD, 0, W - 1.2, 'skin');
  for (const s of [-1, 1]) plates(FEND, s * FX, FW + 0.1, 'skin');
  plates(ROOF, 0, W - 2.4, 'skin');
  plates(ROOF, 0, W - 3.6, 'pane', TH + 0.04);                                                // dunkles Glasdach
  plates(BACK, 0, W - 2.6, 'skin');
  plates(BACK, 0, W - 3.4, 'pane', TH + 0.04);                                                // Heckscheibe
  plates(DECK, 0, W - 2.0, 'skin');
  // ---- Frontscheibe (nach oben schmaler), silberne A-Säulen
  const wsAt = z => lerp(W - 1.4, W - 2.6, (along(WIND, z) - 4.4) / 1.85);
  for (let k = 0; k < 3; k++) {
    const za = 3.2 - k * 1.0, zb = za - 1.0, ya = along(WIND, za), yb = along(WIND, zb), wm = wsAt((za + zb) / 2);
    plate(0, wm - 0.3, za, ya, zb, yb, 'pane');
    for (const s of [-1, 1]) plate(s * (wm / 2 - 0.12), 0.3, za, ya + 0.03, zb, yb + 0.03, 'skin');
  }
  // ---- Fenster-Chromrahmen (unten an der Schulter, oben am Dachbogen)
  const wgAt = z => lerp(6.9, 6.1, (cap(z) - 4.4) / 1.85);
  const BELT = [3.0, 0.0, -3.0, -6.2, -7.6].map(z => [z, shoulder(z) + 0.1]);
  const WTOP = [0.4, -2.4, -5.2, -6.8, -7.6].map(z => [z, cap(z) - 0.12]);
  for (const s of [-1, 1]) {
    for (let k = 0; k < BELT.length - 1; k++) { const zm = (BELT[k][0] + BELT[k + 1][0]) / 2; plate(s * (wgAt(zm) / 2 + 0.04), 0.1, BELT[k][0], BELT[k][1], BELT[k + 1][0], BELT[k + 1][1], 'chrome', 0.1); }
    for (let k = 0; k < WTOP.length - 1; k++) { const zm = (WTOP[k][0] + WTOP[k + 1][0]) / 2; plate(s * (wgAt(zm) / 2 + 0.02), 0.1, WTOP[k][0], WTOP[k][1], WTOP[k + 1][0], WTOP[k + 1][1], 'chrome', 0.1); }
  }
  for (const s of [-1, 1]) plate(s * 1.4, 0.08, 9.2, along(HOOD, 9.2) + 0.03, 3.6, along(HOOD, 3.6) + 0.03, 'crease', 0.07);   // feine Haubenkanten
  // ---- Front: ovale Lamellenmaske (blau beleuchtet), eigenes Chromring-Emblem, schmale Scheinwerfer, Splitter
  add(0, 2.3, FZ + 0.02, 4.7, 2.0, 0.12, 'clad');                        // Maskenrahmen
  add(0, 2.3, FZ + 0.03, 5.0, 1.5, 0.12, 'clad');
  add(0, 2.3, FZ + 0.09, 4.4, 1.6, 0.08, 'grille');                      // dunkler Grund
  add(0, 2.3, FZ + 0.09, 4.7, 1.2, 0.08, 'grille');
  for (let j = 0; j < 6; j++) {                                          // waagerechte Lamellen mit blauem Schein
    const yy = 1.55 + j * 0.3, taper = 4.3 - Math.abs(j - 2.5) * 0.35;
    add(0, yy, FZ + 0.17, taper, 0.11, 0.05, 'chrome');
    add(0, yy - 0.15, FZ + 0.14, taper - 0.2, 0.05, 0.05, 'glow');
  }
  round(0, 2.45, FZ + 0.2, 0.52, 'chrome');                              // Emblem: Chromring
  round(0, 2.45, FZ + 0.24, 0.3, 'grille');
  add(0, 2.45, FZ + 0.28, 0.16, 0.16, 0.05, 'glow');                     // blauer Kern
  for (const s of [-1, 1]) {
    add(s * 2.95, 3.55, surfF(s * 3.3) + 0.02, 1.7, 0.26, 0.08, 'light'); // schmaler Scheinwerfer
    add(s * 2.95, 3.8, surfF(s * 3.3) + 0.0, 1.8, 0.1, 0.1, 'clad');      // Braue
    add(s * 3.65, 3.5, surfF(s * 3.6) + 0.03, 0.55, 0.2, 0.06, 'light');  // Auslauf nach außen
    add(s * 3.1, 1.2, surfF(s * 3.4) + 0.02, 0.9, 0.7, 0.1, 'grille');    // seitlicher Einlass
  }
  add(0, 0.85, FZ + 0.02, W - 1.4, 0.5, 0.14, 'grille');                 // unterer Einlass
  add(0, 0.42, FZ - 0.08, W - 0.6, 0.32, 0.55, 'clad');                  // flacher Frontsplitter
  // ---- Seite: Lufteinlass vor dem Hinterrad, Türfugen, Aero-Spiegel, schwarzer Schweller
  for (const s of [-1, 1]) {
    add(s * (X + 0.02), 1.95, -2.2, 0.06, 0.7, 1.5, 'grille');           // Lufteinlass vor Hinterrad
    for (const z of [2.6, -1.8, -5.4]) add(s * (X + 0.01), 1.4, z, 0.04, shoulder(z) - 1.7, 0.06, 'shut');  // Türfugen
    add(s * 4.3, shoulder(2.2) + 0.12, 2.2, 0.5, 0.34, 0.7, 'skin');     // Aero-Spiegel
    add(s * 3.95, shoulder(2.2) + 0.06, 2.2, 0.32, 0.12, 0.5, 'clad');
    add(s * (X + 0.04), 0.5, 0, 0.26, 0.42, FA - RA - 3.0, 'clad');      // tiefer schwarzer Schweller
  }
  add(0, 0.3, 0, 6.4, 0.35, FZ - RZ - 1.6, 'clad');                      // Unterboden
  // ---- Heck: Kammheck mit rotem LED-Rahmen ringsum, senkrechte Finnen, Diffusor
  add(0, 2.8, RZ - 0.02, W - 1.1, 2.6, 0.12, 'clad');                    // Heckblende
  add(0, 2.8, RZ - 0.08, W - 1.7, 2.2, 0.08, 'grille');                  // dunkles Feld
  for (let k = -5; k <= 5; k++) add(k * 0.62, 2.8, RZ - 0.12, 0.08, 2.0, 0.05, 'chrome');  // senkrechte Finnen
  const fw = W - 1.0, fh = 2.7, fy = 2.8;
  add(0, fy + fh / 2, RZ - 0.15, fw, 0.24, 0.06, 'rear');                // Rahmen oben
  add(0, fy - fh / 2, RZ - 0.15, fw, 0.24, 0.06, 'rear');                // Rahmen unten
  for (const s of [-1, 1]) add(s * (fw / 2), fy, RZ - 0.15, 0.24, fh, 0.06, 'rear');  // Rahmen Seiten
  add(0, 1.95, RZ - 0.2, 1.8, 0.4, 0.05, 'plate');                       // Kennzeichen
  add(0, 0.55, RZ - 0.08, W - 1.4, 0.7, 0.5, 'clad');                    // tiefer Diffusor
  for (let k = -3; k <= 3; k++) add(k * 0.55, 0.55, RZ - 0.22, 0.08, 0.6, 0.3, 'grille');
  return m;
}

// 234 (Marke Gamos & Benza): gepanzerte Luxus-Limousine, Tribut an den Musiker 234. Eigenes Modell, kein 1:1-Nachbau.
// Zweifarbig: unten Weiß, oben Dunkelblau mit Chrom-Zierleiste an der Trennkante, getönte Scheiben, Chrom um die Fenster,
// dicker Chromgrill, erfundenes Emblem und ein Rammbock (Brecher) vorne. ~5,2 m lang, 2,1 m breit, 1,8 m hoch; +z = vorne.
function zdvModel() {
  const m = [], W = 8.4, X = W / 2, add = (...b) => m.push(b);
  const FA = 6.4, RA = -6.2, ZF = 10.2, ZR = -10.0, SPLIT = 3.3;
  // ---- Unterbau + weiße Seitenwände mit Radläufen
  add(0, 1.0, 0, 6.8, 2.2, ZF - ZR - 0.6, 'under');
  const side = (z0, z1, y0) => { for (const s of [-1, 1]) add(s * (X - 0.4), y0, (z0 + z1) / 2, 0.8, SPLIT - y0, z1 - z0, 'lower'); };
  side(FA + 2.0, ZF - 0.3, 1.1); side(RA + 2.0, FA - 2.0, 1.1); side(ZR + 0.3, RA - 2.0, 1.1);
  for (const c of [FA, RA]) { side(c - 2.0, c - 1.45, 2.2); side(c + 1.45, c + 2.0, 2.2); side(c - 1.45, c + 1.45, 2.9); }
  add(0, 2.2, 0, 6.6, SPLIT - 2.2, ZF - ZR - 0.6, 'lower');        // weißes Mittelteil schließt die Fläche
  add(0, 1.1, ZF - 0.15, W - 0.4, SPLIT - 1.1, 0.3, 'lower');       // Frontschürze weiß
  add(0, 1.1, ZR + 0.15, W - 0.4, SPLIT - 1.1, 0.3, 'lower');       // Heckschürze weiß
  // ---- dunkelblaue Oberseite: Schulter, flache Haube, Kofferraumdeckel
  add(0, SPLIT, -0.1, W, 0.55, ZF - ZR - 0.5, 'body');
  add(0, SPLIT + 0.4, 6.7, W - 0.4, 0.2, 7.2, 'body');             // lange Haube
  add(0, SPLIT + 0.4, -9.0, W - 0.5, 0.18, 2.4, 'body');          // Kofferraumdeckel
  for (const s of [-1, 1]) add(s * (X + 0.02), SPLIT - 0.02, -0.1, 0.06, 0.1, ZF - ZR - 1.0, 'chrome');   // Chromleiste an der Farbgrenze
  // ---- Fahrgastraum: getönte Scheiben in Stufen (Front steiler, Heck fast senkrecht), Chrom-Fensterrahmen
  const N = 7;
  for (let k = 0; k < N; k++) {
    const t = k / (N - 1), y = SPLIT + 0.4 + k * 0.28;
    const zf = 4.0 - t * 1.9, zr = -8.6 + t * 1.1, w = 7.4 - t * 0.5;
    add(0, y, (zf + zr) / 2, w, 0.28, zf - zr, 'glass');
    for (const s of [-1, 1]) {
      add(s * (w / 2 + 0.01), y, zf - 0.3, 0.06, 0.28, 0.6, 'body');       // A-Säule
      add(s * (w / 2 + 0.01), y, zr + 0.8, 0.06, 0.28, 1.6, 'body');       // breite C-Säule
      add(s * (w / 2 + 0.02), y, -1.4, 0.06, 0.28, 0.5, 'body');           // B-Säule
      add(s * (w / 2 + 0.05), y, -1.4, 0.05, 0.28, 0.12, 'chrome');        // Chromkante B-Säule
    }
  }
  add(0, SPLIT + 0.4 + N * 0.28, -2.0, 7.0, 0.28, 7.6, 'roof');            // Dach (gepanzert, flach)
  for (const s of [-1, 1]) {
    add(s * 3.74, SPLIT + 0.42, -2.0, 0.07, 0.1, 12.2, 'chrome');          // Chrom unter den Fenstern
    add(s * 3.5, SPLIT + 0.4 + N * 0.28, -2.0, 0.07, 0.1, 7.4, 'chrome');  // Chrom am Dachrand
    add(s * 4.35, SPLIT + 0.7, 3.4, 0.6, 0.5, 0.85, 'body');              // Außenspiegel
    add(s * 4.66, SPLIT + 0.75, 3.55, 0.04, 0.3, 0.4, 'blink');            // Blinker im Spiegel
    for (const z of [3.8, -1.4, -5.6]) add(s * (X + 0.02), 1.2, z, 0.04, SPLIT - 1.3, 0.07, 'shut');  // Türfugen
    for (const z of [1.6, -3.6]) add(s * (X + 0.03), 2.9, z, 0.05, 0.16, 0.85, 'chrome');             // Türgriffe
    add(s * (X + 0.02), 1.1, -0.1, 0.05, 0.14, ZF - ZR - 1.4, 'chrome');  // Chromleiste unten
  }
  // ---- Front: dicker Chromgrill mit vielen Stäben, Emblem, gepanzerte Scheinwerfer
  add(0, 1.4, ZF + 0.05, 4.4, 2.5, 0.3, 'chrome');                         // Chromrahmen Grill
  add(0, 1.55, ZF + 0.18, 3.9, 2.2, 0.1, 'grille');                        // dunkles Gitterfeld
  for (let i = -7; i <= 7; i++) add(i * 0.26, 1.6, ZF + 0.24, i === 0 ? 0.22 : 0.09, 2.1, 0.06, 'chrome');  // senkrechte Stäbe
  add(0, 4.0, ZF - 0.05, 2.4, 0.12, 0.35, 'chrome');                       // Chromleiste über dem Grill
  add(0, 4.15, ZF - 0.1, 0.5, 0.5, 0.08, 'badge');                         // erfundenes Emblem (G&B)
  for (const s of [-1, 1]) {
    add(s * 3.1, 2.95, ZF - 0.02, 1.5, 0.5, 0.22, 'grille');               // gepanzertes Scheinwerfergehäuse
    add(s * 3.1, 3.0, ZF + 0.08, 1.25, 0.3, 0.06, 'light');                // Lichtband
    for (const dx of [2.7, 3.1, 3.5]) add(s * dx, 2.9, ZF + 0.12, 0.1, 0.1, 0.04, 'drl');  // Leuchtpunkte
  }
  add(0, 0.8, ZF + 0.08, 6.6, 0.16, 0.16, 'chrome');                       // Chromlippe unten
  add(0, 0.95, ZF + 0.22, 2.3, 0.5, 0.06, 'plate');                        // Nummernschild vorne
  // ---- Rammbock (Brecher): dicker Chrom-Querbalken mit senkrechten Streben, fest an der Front
  add(0, 1.6, ZF + 0.55, W + 0.6, 0.55, 0.5, 'chrome');                    // oberer Querbalken
  add(0, 0.7, ZF + 0.55, W + 0.6, 0.5, 0.5, 'chrome');                     // unterer Querbalken
  for (const sx of [-2.6, 0, 2.6]) add(sx, 0.7, ZF + 0.55, 0.5, 1.5, 0.5, 'chrome');        // senkrechte Streben
  for (const s of [-1, 1]) add(s * (X + 0.25), 0.7, ZF + 0.1, 0.4, 1.5, 0.9, 'chrome');     // Anbindung an die Front
  // ---- Heck: breite Rückleuchten, Chromspange, Nummernschild, Endrohre
  for (const s of [-1, 1]) {
    add(s * 2.7, 3.0, ZR - 0.05, 2.0, 0.5, 0.18, 'rear');
    add(s * (X + 0.02), 3.0, ZR + 0.5, 0.06, 0.5, 1.0, 'rear');
    add(s * 2.1, 0.75, ZR - 0.06, 1.3, 0.4, 0.14, 'chrome');               // Endrohre
  }
  add(0, 3.2, ZR - 0.07, 2.6, 0.1, 0.1, 'chrome');                         // Chromspange zwischen den Leuchten
  add(0, 1.55, ZR - 0.08, 2.3, 0.5, 0.06, 'plate');
  return m;
}

const wheels4 = (x, zf, zr = -zf, size = [1.4, 2.6, 2.6]) => ({ size, positions: [[-x, zf], [x, zf], [-x, zr], [x, zr]] });
const two = (r = 0.9, d = 0.9) => ({ circles: [[0, d], [0, -d]], circleRadius: r });

export const GARAGE_CARS = {
  buggy: {
    name: 'Dünenbuggy', tier: 'common', desc: 'Leicht und flink. Sand und Wiese bremsen ihn nicht.',
    vMax: 23.5, accel: 21, turnRate: 3.5, grip: 4.8, drag: 0.08, mass: 0.8, hp: 75, offroad: true, ...two(0.9, 0.9),
    palette: { ...BASE_PAL, body: 0xff8a1a, frame: 0x2b2f38, seat: 0x3a2f2a, engine: 0x8a8f99 },
    model: [
      [0, 1.0, 0, 5.4, 0.6, 11, 'under'],
      [0, 1.6, 0, 6, 1.3, 12, 'body'],
      [0, 2.9, -3.6, 6, 1.4, 4.2, 'body'],
      [0, 4.3, -4.4, 3.2, 1.2, 2.4, 'engine'], [1.0, 4.3, -5.6, 0.5, 2.2, 0.5, 'frame'], [-1.0, 4.3, -5.6, 0.5, 2.2, 0.5, 'frame'],
      [0, 2.9, 0.4, 4.4, 1.2, 2.6, 'seat'], [0, 4.1, -0.8, 4.4, 1.6, 0.5, 'seat'],
      [2.6, 2.9, 2.4, 0.4, 3.7, 0.4, 'frame'], [-2.6, 2.9, 2.4, 0.4, 3.7, 0.4, 'frame'],
      [2.6, 2.9, -2.1, 0.4, 3.7, 0.4, 'frame'], [-2.6, 2.9, -2.1, 0.4, 3.7, 0.4, 'frame'],
      [0, 6.5, 0.15, 5.6, 0.4, 4.9, 'frame'],
      [0, 1.6, 6.6, 4.4, 1.1, 1.6, 'body'], [0, 1.0, 7.6, 6.2, 0.6, 0.5, 'frame'],
      [-1.2, 6.9, 2.3, 1, 0.7, 0.4, 'light'], [1.2, 6.9, 2.3, 1, 0.7, 0.4, 'light'],
      [0, 1.8, 7.45, 2.2, 0.8, 0.1, 'plate'],
    ],
    wheels: { size: [1.8, 3.2, 3.2], positions: [[-3.5, 4.6, 0.85], [3.5, 4.6, 0.85], [-3.8, -4.3, 1.12], [3.8, -4.3, 1.12]] },
  },

  safari: {
    name: 'Safari-Jeep', tier: 'rare', desc: 'Für den Dschungel gebaut: robust, geländegängig, mit Schnorchel.',
    vMax: 22.5, accel: 18, turnRate: 3.0, grip: 6.5, drag: 0.08, mass: 1.6, hp: 140, offroad: true, ...two(1.0, 1.0),
    palette: { ...BASE_PAL, body: 0xc8b27a, roof: 0x4f6b3a, rack: 0x3a3f4b, can: 0x2f7a3a, stripe: 0x6b5a3a },
    model: [
      ...car({ w: 7.6, l: 14, y: 1.6, h: 3, cabL: 6.6, cabZ: -1.6, cabH: 3 }),
      [3.9, 3.0, 2.0, 0.15, 0.7, 6, 'stripe'], [-3.9, 3.0, 2.0, 0.15, 0.7, 6, 'stripe'],
      [4.0, 4.4, 3.4, 0.5, 5.2, 0.5, 'trim'],                    // Schnorchel
      [0, 2.6, -7.6, 3.2, 3.2, 0.8, 'tire'], [0, 3.6, -8.05, 1.4, 1.2, 0.1, 'rim'],   // Reserverad
      [0, 8.0, -1.6, 6.8, 0.4, 6.4, 'rack'], [2.2, 8.4, -2.6, 1.6, 1.2, 1.2, 'can'], [-1.8, 8.4, -0.4, 2, 0.9, 1.4, 'can'],
      [0, 1.2, 7.45, 7.2, 2.4, 0.4, 'trim'],                     // Rammschutz
    ],
    wheels: wheels4(3.9, 4.6, -4.6, [1.7, 3.3, 3.3]),
  },

  pickup: {
    name: 'Pick-up', tier: 'common', desc: 'Geländegängig: Gras bremst ihn nicht.',
    vMax: 22, accel: 17, turnRate: 3.0, grip: 6.5, drag: 0.08, mass: 1.3, hp: 115, offroad: true, ...two(0.95, 1.0),
    palette: { ...BASE_PAL, body: 0xd6453d, roof: 0xb8362f, bed: 0x3a2f2a },
    model: [
      ...car({ w: 7.4, l: 15, h: 2.6, cabL: 5, cabZ: 2.4 }),
      [3.5, 3.8, -3.6, 0.4, 1.2, 7.4, 'body'], [-3.5, 3.8, -3.6, 0.4, 1.2, 7.4, 'body'],
      [0, 3.8, -7.3, 7.4, 1.2, 0.4, 'body'], [0, 3.8, -3.6, 6.6, 0.15, 7, 'bed'],
    ],
    wheels: wheels4(3.8, 4.6, -4.6, [1.6, 3, 3]),
  },

  taxi: {
    name: 'Taxi', tier: 'common', desc: '+10 % Münzen am Ende jeder Runde.',
    vMax: 22.5, accel: 18, turnRate: 3.2, grip: 6, drag: 0.08, mass: 1, hp: 95, coinMul: 1.1, ...two(),
    palette: { ...BASE_PAL, body: 0xffd21f, roof: 0xffd21f, stripe: 0x1d1d1d, sign: 0xffffff },
    model: [...car({ l: 14 }), [0, 2.4, 0, 7.1, 0.5, 14.1, 'stripe'], [0, 6.6, -1, 2.6, 1, 1.2, 'sign']],
    wheels: wheels4(3.6, 4.2),
  },

  rallye: {
    name: 'Rallye-Kiste', tier: 'rare', desc: 'Lenkt blitzschnell und driftet lange.',
    vMax: 24, accel: 21, turnRate: 3.8, grip: 4.2, drag: 0.08, mass: 1, hp: 85, ...two(),
    palette: { ...BASE_PAL, body: 0x1e88e5, roof: 0x1e88e5, stripe: 0xffffff, spoiler: 0x16334f },
    model: [
      ...car({ w: 7.2 }),
      [0, 3.6, 4.0, 2, 0.12, 4.8, 'stripe'], [0, 6.6, -1, 2, 0.12, 6.8, 'stripe'],
      [0, 6.6, -5.6, 6.8, 0.4, 1.2, 'spoiler'],
      [-1.2, 6.6, 1.8, 1, 0.8, 0.4, 'light'], [1.2, 6.6, 1.8, 1, 0.8, 0.4, 'light'],
    ],
    wheels: wheels4(3.7, 4.2),
  },

  sportwagen: {
    name: 'Sportwagen', tier: 'rare', desc: 'Der Schnellste – aber sehr empfindlich.',
    vMax: 28, accel: 24, turnRate: 3.4, grip: 5, drag: 0.08, mass: 0.9, hp: 70, ...two(0.9, 1.0),
    palette: { ...BASE_PAL, body: 0xe63946, roof: 0xc92d39, spoiler: 0x222222 },
    model: [
      ...car({ w: 7.4, l: 15, y: 1.0, h: 1.8, cabH: 1.6, cabL: 5.5, cabZ: -1.5 }),
      [0, 3.6, -7.0, 7.0, 0.4, 1.4, 'spoiler'], [-2.6, 2.8, -7.0, 0.5, 0.8, 0.5, 'spoiler'], [2.6, 2.8, -7.0, 0.5, 0.8, 0.5, 'spoiler'],
    ],
    wheels: wheels4(3.8, 4.8, -4.6, [1.5, 2.4, 2.6]),
  },

  rettungswagen: {
    name: 'Rettungswagen', tier: 'rare', desc: 'Repariert sich während der Fahrt selbst (+2 Leben pro Sekunde).',
    vMax: 21, accel: 15, turnRate: 2.8, grip: 6, drag: 0.08, mass: 1.6, hp: 120, regen: 2, ...two(1.05, 1.2),
    palette: { ...BASE_PAL, body: 0xf7f7f2, stripe: 0xe53935, cross: 0xe53935 },
    model: [
      ...van({ l: 17, h: 6.5 }), [0, 3.0, 0, 7.7, 0.8, 17.1, 'stripe'],
      [3.85, 4.6, -2, 0.15, 2.2, 0.7, 'cross'], [3.85, 5.35, -2, 0.15, 0.7, 2.2, 'cross'],
      [-3.85, 4.6, -2, 0.15, 2.2, 0.7, 'cross'], [-3.85, 5.35, -2, 0.15, 0.7, 2.2, 'cross'],
    ],
    siren: [0, 7.7, 6, 2.2, 0.8, 1.2],
    wheels: wheels4(3.9, 5.6, -5.4),
  },

  schulbus: {
    name: 'Schulbus', tier: 'rare', desc: 'Sehr schwer und lang. Wer ihn rammt, hat verloren.',
    vMax: 18, accel: 11, turnRate: 2.0, grip: 6.5, drag: 0.08, mass: 3, hp: 200, ramPower: 1.4,
    circles: [[0, 2.4], [0, 0], [0, -2.4]], circleRadius: 1.1,
    palette: { ...BASE_PAL, body: 0xffc107, stripe: 0x1d1d1d },
    model: [
      [0, 1.4, -1.5, 8, 8, 24, 'body'],
      [0, 1.4, 12.2, 7.4, 4, 3.4, 'body'],
      [4.05, 5.6, -1.5, 0.15, 2, 21, 'glass'], [-4.05, 5.6, -1.5, 0.15, 2, 21, 'glass'],
      [0, 5.6, 10.55, 7, 2.6, 0.15, 'glass'],
      [4.05, 3.6, -1.5, 0.15, 0.5, 24.1, 'stripe'], [-4.05, 3.6, -1.5, 0.15, 0.5, 24.1, 'stripe'],
      [0, 1.0, 14, 8.4, 1.2, 0.6, 'bumper'], [0, 1.0, -13.6, 8.4, 1.2, 0.6, 'bumper'],
      [-2.6, 2.8, 13.95, 1.4, 0.8, 0.2, 'light'], [2.6, 2.8, 13.95, 1.4, 0.8, 0.2, 'light'],
      [-3, 2.8, -13.55, 1.2, 1.2, 0.2, 'rear'], [3, 2.8, -13.55, 1.2, 1.2, 0.2, 'rear'],
    ],
    wheels: wheels4(4.1, 9, -8.5, [1.6, 3, 3]),
  },

  muscle: {
    name: 'Muscle-Car', tier: 'epic', desc: 'Bullig und schnell: hohe Beschleunigung und robuster als die Sportwagen.',
    vMax: 26, accel: 22, turnRate: 3.0, grip: 5, drag: 0.08, mass: 1.2, hp: 110, ...two(0.95, 1.1),
    palette: { ...BASE_PAL, body: 0x2b2b2b, roof: 0x222222, stripe: 0xff8c1a, scoop: 0x111111 },
    model: [
      ...car({ w: 7.6, l: 16, cabL: 5.5, cabZ: -2 }),
      [-0.9, 3.6, 4.4, 0.9, 0.12, 6, 'stripe'], [0.9, 3.6, 4.4, 0.9, 0.12, 6, 'stripe'],
      [-0.9, 6.6, -2, 0.9, 0.12, 5.7, 'stripe'], [0.9, 6.6, -2, 0.9, 0.12, 5.7, 'stripe'],
      [0, 3.6, 3.2, 2.6, 0.9, 2.6, 'scoop'],
    ],
    wheels: wheels4(3.9, 5, -4.8, [1.6, 2.8, 2.8]),
  },

  monstertruck: {
    name: 'Monstertruck', tier: 'epic', desc: 'Riesenräder, rammt mit voller Wucht. Gras egal.',
    vMax: 22, accel: 16, turnRate: 2.7, grip: 7, drag: 0.08, mass: 3, hp: 180, ramPower: 2.5, offroad: true, ...two(1.25, 0.9),
    palette: { ...BASE_PAL, body: 0x7b2cbf, roof: 0x5a1f8f, frame: 0x2a2a2a, flame: 0xffb627, rim: 0xb0b0b0 },
    model: [
      [0, 3.4, 0, 4, 2, 12, 'frame'],
      ...car({ w: 8, l: 14, y: 5, h: 2.6, cabL: 5, cabZ: 1 }),
      [4.05, 5.6, 3.5, 0.15, 1.2, 5, 'flame'], [-4.05, 5.6, 3.5, 0.15, 1.2, 5, 'flame'],
    ],
    wheels: wheels4(5, 4.4, -4.4, [2.6, 6, 6]),
  },

  feuerwehr: {
    name: 'Feuerwehr', tier: 'epic', desc: 'Schwer und robust: schiebt Verfolger beim Rammen einfach zur Seite.',
    vMax: 20, accel: 13, turnRate: 2.3, grip: 6.5, drag: 0.08, mass: 2.6, hp: 190, ramPower: 1.6,
    circles: [[0, 1.7], [0, -1.5]], circleRadius: 1.1,
    palette: { ...BASE_PAL, body: 0xd62828, stripe: 0xf7f7f2, ladder: 0xcfd4dc },
    model: [
      [0, 1.4, -2.5, 8, 5, 16, 'body'],
      [0, 1.4, 8, 8, 7.2, 5, 'body'],
      [0, 5.4, 10.55, 7, 2.6, 0.15, 'glass'], [4.05, 5.6, 8.5, 0.15, 2.2, 2.6, 'glass'], [-4.05, 5.6, 8.5, 0.15, 2.2, 2.6, 'glass'],
      [4.05, 3.0, 0, 0.15, 0.7, 21, 'stripe'], [-4.05, 3.0, 0, 0.15, 0.7, 21, 'stripe'],
      [0, 6.4, -2.5, 3.2, 0.6, 15, 'ladder'],
      [-1.4, 7.0, -2.5, 0.4, 0.5, 15, 'ladder'], [1.4, 7.0, -2.5, 0.4, 0.5, 15, 'ladder'],
      [0, 1.0, 10.8, 8.4, 1.2, 0.6, 'bumper'], [0, 1.0, -10.8, 8.4, 1.2, 0.6, 'bumper'],
      [-2.6, 2.6, 10.55, 1.4, 0.8, 0.2, 'light'], [2.6, 2.6, 10.55, 1.4, 0.8, 0.2, 'light'],
    ],
    siren: [0, 8.6, 8, 2.4, 0.8, 1.4],
    wheels: wheels4(4.1, 7.5, -6.5, [1.6, 3, 3]),
  },

  schneepflug: {
    name: 'Schneepflug', tier: 'epic', desc: 'Räumschild vorne schiebt alles weg. Rutscht nicht auf Eis und Schnee.',
    vMax: 20, accel: 14, turnRate: 2.4, grip: 7, drag: 0.08, mass: 2.8, hp: 210, ramPower: 2.2, offroad: true, iceGrip: true,
    circles: [[0, 1.6], [0, -1.4]], circleRadius: 1.15,
    palette: { ...BASE_PAL, body: 0xff8a1a, bed: 0x8a8f99, blade: 0xffc93c, stripe: 0x1d1d1d, beacon: 0xffb627 },
    model: [
      [0, 1.0, -1.5, 7, 0.8, 13, 'under'],
      [0, 1.6, -2, 7.6, 2.4, 12, 'trim'],
      [0, 1.8, 3.4, 8, 6, 5, 'body'],
      [0, 4.6, 5.95, 7, 2.4, 0.15, 'glass'], [4.05, 4.6, 3.6, 0.15, 2, 3, 'glass'], [-4.05, 4.6, 3.6, 0.15, 2, 3, 'glass'],
      [0, 7.8, 3.4, 8.2, 0.4, 5.2, 'body'],
      [2.6, 8.2, 3.4, 1, 0.8, 1, 'beacon'], [-2.6, 8.2, 3.4, 1, 0.8, 1, 'beacon'],
      [0, 4.0, -3.8, 8, 3.2, 8.6, 'bed'], [0, 7.2, -3.8, 8.2, 0.3, 8.8, 'trim'],
      [0, 0.5, 8.4, 11, 3.2, 0.8, 'blade'],
      [-3.6, 0.8, 8.85, 1.1, 2.6, 0.1, 'stripe'], [0, 0.8, 8.85, 1.1, 2.6, 0.1, 'stripe'], [3.6, 0.8, 8.85, 1.1, 2.6, 0.1, 'stripe'],
      [2, 1.6, 7.2, 0.6, 0.6, 2.2, 'trim'], [-2, 1.6, 7.2, 0.6, 0.6, 2.2, 'trim'],
      [-2.8, 3.2, 5.95, 1.2, 0.8, 0.15, 'light'], [2.8, 3.2, 5.95, 1.2, 0.8, 0.15, 'light'],
    ],
    wheels: wheels4(4.1, 4.4, -5.2, [1.7, 3.4, 3.4]),
  },

  // ---------------------------------------------------------------- Erweiterung der Sammlung
  quad: {
    name: 'Quad', tier: 'common', desc: 'Winzig, wendig und flott im Gelände – hält aber nicht viel aus.',
    vMax: 23, accel: 22, turnRate: 3.7, grip: 4.8, drag: 0.08, mass: 0.6, hp: 60, offroad: true,
    circles: [[0, 0.5], [0, -0.5]], circleRadius: 0.85,
    palette: { ...BASE_PAL, body: 0x7bc142, frame: 0x2b2f38, seat: 0x1d1d1d },
    model: [
      [0, 1.6, 0, 4.6, 1.2, 7, 'frame'],
      [0, 2.8, 0.2, 4.2, 1.0, 6.4, 'body'],
      [0, 2.8, 3.2, 5.6, 0.6, 2.2, 'body'], [0, 2.8, -3.0, 5.6, 0.6, 2.2, 'body'],
      [0, 3.8, -1.0, 2.2, 0.8, 3.0, 'seat'],
      [0, 3.6, 1.8, 0.5, 1.2, 0.5, 'frame'], [0, 4.6, 1.8, 4.2, 0.4, 0.4, 'frame'],
      [0, 3.6, -3.4, 3.6, 0.3, 1.6, 'frame'],
      [0, 3.2, 4.35, 1.6, 0.6, 0.2, 'light'],
    ],
    wheels: { size: [1.8, 3.0, 3.0], positions: [[-3.0, 3.0], [3.0, 3.0], [-3.0, -3.0], [3.0, -3.0]] },
  },

  tuktuk: {
    name: 'Tuk-Tuk', tier: 'common', desc: 'Dreirädrig und gut gelaunt: +15 % Münzen am Ende jeder Runde.',
    vMax: 19, accel: 16, turnRate: 3.6, grip: 5.5, drag: 0.08, mass: 0.7, hp: 65, coinMul: 1.15,
    circles: [[0, 0.6], [0, -0.6]], circleRadius: 0.85,
    palette: { ...BASE_PAL, body: 0xffc93c, roof: 0x2f9d4a, frame: 0x2b2f38, seat: 0x8b3a2a, stripe: 0x2f9d4a },
    model: [
      [0, 1.2, -1.0, 6.4, 2.4, 8, 'body'],
      [0, 2.4, -1.0, 6.5, 0.4, 8.1, 'stripe'],
      [0, 1.2, 3.4, 2.6, 2.2, 3, 'body'],
      [0, 3.6, -2.5, 5.6, 1.4, 2.4, 'seat'],
      [-3.1, 3.6, -4.6, 0.3, 3.4, 0.3, 'frame'], [3.1, 3.6, -4.6, 0.3, 3.4, 0.3, 'frame'],
      [-1.2, 3.4, 3.4, 0.3, 3.6, 0.3, 'frame'], [1.2, 3.4, 3.4, 0.3, 3.6, 0.3, 'frame'],
      [0, 4.0, 3.6, 2.4, 2.4, 0.15, 'glass'],
      [0, 7.0, -0.6, 6.8, 0.5, 10, 'roof'],
      [0, 3.0, 4.95, 1.0, 1.0, 0.2, 'light'],
      [-2.6, 2.0, -5.05, 1.0, 0.6, 0.15, 'rear'], [2.6, 2.0, -5.05, 1.0, 0.6, 0.15, 'rear'],
    ],
    wheels: { size: [1.2, 2.4, 2.4], positions: [[0, 4.6], [-3.2, -3.6], [3.2, -3.6]] },
  },

  camper: {
    name: 'Camper-Bus', tier: 'rare', desc: 'Gemütlicher Bus mit Surfbrett auf dem Dach. Robust und gutmütig.',
    vMax: 20.5, accel: 15, turnRate: 2.8, grip: 6, drag: 0.08, mass: 1.5, hp: 140, ...two(1.0, 1.1),
    palette: { ...BASE_PAL, body: 0x5bb8c9, upper: 0xf4efe0, rack: 0x3a3f4b, board: 0xff8a3a, stripe: 0xffffff },
    model: [
      [0, 0.7, 0, 7.0, 0.6, 13.4, 'under'],
      [0, 1.2, 0, 7.6, 3.2, 15, 'body'],
      [0, 4.4, 0, 7.6, 3.0, 15, 'upper'],
      [3.85, 4.9, -0.8, 0.15, 1.6, 10.4, 'glass'], [-3.85, 4.9, -0.8, 0.15, 1.6, 10.4, 'glass'],
      [-1.7, 4.8, 7.55, 3.0, 1.8, 0.15, 'glass'], [1.7, 4.8, 7.55, 3.0, 1.8, 0.15, 'glass'],
      [0, 2.0, 7.56, 1.8, 1.8, 0.15, 'upper'],
      [-2.7, 2.4, 7.56, 1.2, 1.2, 0.15, 'light'], [2.7, 2.4, 7.56, 1.2, 1.2, 0.15, 'light'],
      [-2.8, 2.2, -7.56, 0.9, 1.4, 0.15, 'rear'], [2.8, 2.2, -7.56, 0.9, 1.4, 0.15, 'rear'],
      [0, 0.9, 7.8, 8.0, 1.0, 0.5, 'bumper'], [0, 0.9, -7.8, 8.0, 1.0, 0.5, 'bumper'],
      [0, 7.4, -0.5, 6.4, 0.4, 10, 'rack'],
      [0, 7.8, -0.5, 2.2, 0.35, 12.5, 'board'], [0, 8.15, -0.5, 0.4, 0.05, 12, 'stripe'],
    ],
    wheels: wheels4(3.9, 5, -5),
  },

  hotrod: {
    name: 'Hot Rod', tier: 'rare', desc: 'Offener Motor, riesige Hinterräder: schnell und driftfreudig.',
    vMax: 26, accel: 23, turnRate: 3.0, grip: 4.6, drag: 0.08, mass: 1.1, hp: 85, ...two(0.95, 1.1),
    palette: { ...BASE_PAL, body: 0xd62828, roof: 0x1d1d1d, chrome: 0xcfd4dc, flame: 0xffb627 },
    model: [
      [0, 0.8, 0, 5.0, 0.6, 13, 'under'],
      [0, 1.2, 1.6, 5.2, 2.0, 11, 'body'],
      [0, 1.2, -4.0, 7.0, 2.6, 5, 'body'],
      [0, 3.8, -3.4, 6.0, 2.6, 4, 'body'],
      [0, 6.4, -3.4, 6.2, 0.4, 4.2, 'roof'],
      [0, 4.2, -1.35, 5.2, 1.8, 0.15, 'glass'],
      [0, 3.2, 2.6, 3.4, 1.6, 3.4, 'chrome'],
      [-0.8, 4.8, 2.6, 0.5, 0.9, 0.5, 'chrome'], [0.8, 4.8, 2.6, 0.5, 0.9, 0.5, 'chrome'],
      [-2.9, 2.0, 1.0, 0.5, 0.5, 6, 'chrome'], [2.9, 2.0, 1.0, 0.5, 0.5, 6, 'chrome'],
      [0, 1.4, 7.12, 3.4, 2.2, 0.15, 'chrome'],
      [-2.62, 2.2, 3.0, 0.08, 1.0, 5, 'flame'], [2.62, 2.2, 3.0, 0.08, 1.0, 5, 'flame'],
      [-2.2, 2.8, 6.6, 1.0, 1.0, 0.6, 'light'], [2.2, 2.8, 6.6, 1.0, 1.0, 0.6, 'light'],
      [-2.6, 2.4, -6.55, 1.0, 0.8, 0.15, 'rear'], [2.6, 2.4, -6.55, 1.0, 0.8, 0.15, 'rear'],
    ],
    wheels: { size: [1.6, 3.0, 3.0], positions: [[-3.2, 5.0, 0.8], [3.2, 5.0, 0.8], [-4.0, -3.8, 1.25], [4.0, -3.8, 1.25]] },
  },

  expedition: {
    name: 'Expeditions-Truck', tier: 'epic', desc: 'Sechs Räder, Wohnkabine, Dachzelt: unaufhaltsam in jedem Gelände.',
    vMax: 20, accel: 13, turnRate: 2.3, grip: 7, drag: 0.08, mass: 3.2, hp: 240, ramPower: 1.8, offroad: true,
    circles: [[0, 1.6], [0, -1.4]], circleRadius: 1.2,
    palette: { ...BASE_PAL, body: 0xd8c9a3, box: 0xf4efe0, tent: 0x3d6b45, frame: 0x2a2d25 },
    model: [
      [0, 1.4, -0.5, 7.6, 1.2, 18, 'frame'],
      [0, 2.4, 6.4, 8.0, 5.4, 4.6, 'body'],
      [0, 5.2, 8.75, 7.0, 2.2, 0.15, 'glass'], [4.05, 5.2, 6.6, 0.15, 2.0, 2.6, 'glass'], [-4.05, 5.2, 6.6, 0.15, 2.0, 2.6, 'glass'],
      [0, 7.8, 6.4, 8.2, 0.4, 4.8, 'body'],
      [0, 8.2, 6.6, 6.0, 0.6, 0.6, 'light'],
      [0, 2.6, -3.2, 8.4, 6.4, 13, 'box'],
      [4.25, 5.4, -2.5, 0.15, 1.6, 3.4, 'glass'], [-4.25, 5.4, -2.5, 0.15, 1.6, 3.4, 'glass'],
      [0, 9.0, -3.2, 7.6, 1.0, 8, 'tent'],
      [0, 4.6, -9.8, 3.4, 3.4, 0.7, 'tire'], [0, 5.6, -10.2, 1.4, 1.4, 0.1, 'rim'],
      [3.0, 2.6, -9.8, 0.3, 5.6, 0.3, 'trim'],
      [0, 1.2, 8.95, 8.6, 1.6, 0.6, 'trim'],
      [-2.8, 3.4, 8.76, 1.4, 0.8, 0.15, 'light'], [2.8, 3.4, 8.76, 1.4, 0.8, 0.15, 'light'],
    ],
    wheels: { size: [1.9, 3.8, 3.8], positions: [[-4.1, 6.2], [4.1, 6.2], [-4.1, -2.6], [4.1, -2.6], [-4.1, -6.8], [4.1, -6.8]] },
  },

  hovercraft: {
    name: 'Luftkissenboot', tier: 'epic', desc: 'Gleitet über Wasser, Sand und Schnee, ohne langsamer zu werden. Rutschig!',
    vMax: 24, accel: 18, turnRate: 3.2, grip: 3.2, drag: 0.08, mass: 1.3, hp: 150, hover: true, glide: true,
    circles: [[0, 0.8], [0, -0.8]], circleRadius: 1.05,
    palette: { ...BASE_PAL, skirt: 0x1d1d1d, body: 0xff7a1a, cabin: 0xf4efe0, frame: 0x3a3f4b, blade: 0xcfd4dc },
    model: [
      [0, 0.4, 0, 8, 1.6, 14, 'skirt'],
      [0, 2.0, 0.5, 7.2, 1.4, 12, 'body'],
      [0, 3.4, 1.6, 5.4, 2.6, 6, 'cabin'],
      [0, 4.2, 1.6, 5.5, 1.1, 6.1, 'glass'],
      [0, 6.0, 1.6, 5.8, 0.3, 6.4, 'body'],
      [0, 3.4, -5.0, 7.0, 0.6, 1.0, 'frame'], [0, 8.0, -5.0, 7.0, 0.6, 1.0, 'frame'],
      [-3.2, 3.4, -5.0, 0.6, 5.2, 1.0, 'frame'], [3.2, 3.4, -5.0, 0.6, 5.2, 1.0, 'frame'],
      [0, 5.6, -5.0, 6.0, 0.4, 0.3, 'blade'], [0, 3.8, -5.0, 0.4, 4.0, 0.3, 'blade'],
      [-1.4, 3.4, -6.2, 0.3, 3.6, 1.2, 'body'], [1.4, 3.4, -6.2, 0.3, 3.6, 1.2, 'body'],
      [-2.6, 2.8, 6.55, 1.2, 0.6, 0.15, 'light'], [2.6, 2.8, 6.55, 1.2, 0.6, 0.15, 'light'],
    ],
    wheels: { size: [1, 1, 1], positions: [] },
  },

  formel: {
    name: 'Rennwagen', tier: 'epic', desc: 'Pfeilschnell und mit viel Grip auf der Piste – aber sehr zerbrechlich.',
    vMax: 30, accel: 27, turnRate: 3.6, grip: 6.5, drag: 0.08, mass: 0.8, hp: 55, ...two(0.85, 1.2),
    palette: { ...BASE_PAL, body: 0x2f7bff, wing: 0xf4f6fa, helmet: 0xffc93c, stripe: 0xffffff },
    model: [
      [0, 0.9, 0, 3.6, 1.6, 15, 'body'],
      [0, 0.8, 8.4, 2.4, 1.0, 3, 'body'],
      [0, 0.5, 9.8, 8.6, 0.3, 1.8, 'wing'],
      [-2.6, 0.9, -1.0, 1.8, 1.4, 6, 'body'], [2.6, 0.9, -1.0, 1.8, 1.4, 6, 'body'],
      [0, 2.5, 0.8, 2.2, 0.5, 3, 'trim'],
      [0, 2.6, 0.2, 1.3, 1.3, 1.3, 'helmet'],
      [0, 2.5, -2.4, 1.6, 1.8, 2.2, 'body'],
      [0, 2.51, 4.2, 1.6, 0.05, 1.8, 'stripe'],
      [-1.0, 2.4, -7.2, 0.3, 1.8, 0.3, 'trim'], [1.0, 2.4, -7.2, 0.3, 1.8, 0.3, 'trim'],
      [0, 4.2, -7.4, 7.8, 0.4, 2.0, 'wing'],
    ],
    wheels: { size: [2.2, 3.0, 3.0], positions: [[-4.2, 6.2], [4.2, 6.2], [-4.4, -5.0, 1.15], [4.4, -5.0, 1.15]] },
  },

  rakete: {
    name: 'Raketenauto', tier: 'legendary', desc: 'Düsenantrieb: das schnellste Fahrzeug im ganzen Spiel.',
    vMax: 32, accel: 30, turnRate: 3.3, grip: 5.5, drag: 0.08, mass: 1, hp: 110, ...two(0.95, 1.3),
    palette: { ...BASE_PAL, body: 0xd8dde6, red: 0xe53935, glow: 0xff9a2a, glass: 0x7fd0f5 },
    model: [
      [0, 1.0, 0, 5.2, 0.6, 16, 'under'],
      [0, 1.2, 0, 6, 2.2, 18, 'body'],
      [0, 1.4, 10.0, 3.6, 1.6, 3, 'body'],
      [0, 1.6, 12.0, 1.6, 1.0, 1.6, 'red'],
      [0, 3.4, 1.0, 3.2, 1.4, 4.4, 'glass'],
      [-3.6, 1.4, -6.0, 1.4, 0.4, 4.4, 'red'], [3.6, 1.4, -6.0, 1.4, 0.4, 4.4, 'red'],
      [0, 3.4, -7.0, 0.5, 3.6, 3.0, 'red'],
      [0, 1.6, -9.6, 3.8, 2.8, 1.2, 'trim'],
      [0, 1.9, -10.25, 2.6, 2.2, 0.15, 'glow'],
      [-3.02, 2.4, 0, 0.1, 0.5, 14, 'red'], [3.02, 2.4, 0, 0.1, 0.5, 14, 'red'],
    ],
    wheels: { size: [1.3, 2.4, 2.4], positions: [[-3.2, 6.0], [3.2, 6.0], [-3.2, -6.0], [3.2, -6.0]] },
  },

  minipanzer: {
    name: 'Mini-Panzer', tier: 'legendary', desc: 'Fast unzerstörbar und rammt alles platt. Ab Fahndungsstufe 5 schießt er Granaten auf die Polizei.',
    vMax: 17, accel: 12, turnRate: 2.6, grip: 9, drag: 0.08, mass: 4, hp: 300, ramPower: 3, offroad: true, playerCannon: true,
    ...two(1.25, 0.9),
    palette: { ...BASE_PAL, body: 0x6b7b3a, track: 0x2a2a26, barrel: 0x4c5a2a, hatch: 0x55632c },
    model: [
      [0, 1.4, 0, 8, 3, 14, 'body'],
      [4.6, 0, 0, 2, 3.2, 15, 'track'], [-4.6, 0, 0, 2, 3.2, 15, 'track'],
      [0, 4.4, -1, 6, 2.6, 7, 'body'],
      [0, 5.2, 6, 1.2, 1.2, 9, 'barrel'],
      [1.2, 7.0, -2, 2, 0.5, 2, 'hatch'],
    ],
    wheels: { size: [1.4, 2.6, 2.6], positions: [] },
  },

  ufo: {
    name: 'Hover-Ufo', tier: 'legendary', desc: 'Schwebt lautlos: Wasser, Sand und Schnee bremsen es nicht.',
    vMax: 26, accel: 20, turnRate: 3.6, grip: 3.5, drag: 0.08, mass: 1, hp: 120, hover: true, glide: true,
    circles: [[0, 0]], circleRadius: 1.45,
    palette: { ...BASE_PAL, body: 0xc9d1dc, body2: 0x8a94a3, glass: 0x7fe3ff, light: 0x7dff8a },
    model: [
      [0, 1.4, 0, 8, 0.8, 8, 'body2'],
      [0, 2.0, 0, 12, 1.2, 12, 'body'],
      [0, 3.2, 0, 5, 2.6, 5, 'glass'],
      [5.6, 2.2, 0, 0.8, 0.8, 0.8, 'light'], [-5.6, 2.2, 0, 0.8, 0.8, 0.8, 'light'],
      [0, 2.2, 5.6, 0.8, 0.8, 0.8, 'light'], [0, 2.2, -5.6, 0.8, 0.8, 0.8, 'light'],
    ],
    wheels: { size: [1, 1, 1], positions: [] },
  },

  neon: {
    name: 'Neon-Drifter', tier: 'rare', desc: 'Tiefergelegtes Drift-Coupé mit Unterbodenlicht. Rutscht lang und kontrolliert durch jede Kurve.',
    vMax: 25, accel: 22, turnRate: 3.9, grip: 3.8, drag: 0.08, mass: 0.95, hp: 85, ...two(0.9, 1.05),
    palette: { ...BASE_PAL, body: 0x1b1d2b, roof: 0x14151f, neon: 0x2ff3e0, wing: 0x14151f, rim: 0x2ff3e0, glass: 0x3a2d5c },
    underglow: { size: [13, 20], color: 0x2ff3e0 },
    model: [
      ...car({ w: 7.6, l: 15, y: 0.8, h: 1.9, cabH: 1.9, cabL: 5.4, cabZ: -1.4 }),
      [0, 0.45, 0, 7.9, 0.25, 13.6, 'neon'],                                    // Leuchtleiste rundum unten
      [3.9, 1.5, 0, 0.12, 0.22, 10.5, 'neon'], [-3.9, 1.5, 0, 0.12, 0.22, 10.5, 'neon'],
      [0, 3.9, -7.3, 7.4, 0.35, 1.3, 'wing'], [-2.4, 2.7, -7.3, 0.4, 1.2, 0.4, 'wing'], [2.4, 2.7, -7.3, 0.4, 1.2, 0.4, 'wing'],
      [0, 2.75, 3.6, 3.4, 0.3, 3.0, 'roof'],                                     // Motorhaube in Carbon
      [0, 2.7, -7.6, 6.2, 0.4, 0.15, 'rear'],                                    // durchgehendes Rücklicht
    ],
    wheels: wheels4(3.9, 4.6, -4.5, [1.7, 2.5, 2.5]),
  },

  trophy: {
    name: 'Trophy-Truck', tier: 'epic', desc: 'Wüstenrenner mit langem Federweg und Lichtbalken. Schnell im Gelände, robust beim Rammen.',
    vMax: 26, accel: 21, turnRate: 3.1, grip: 5.2, drag: 0.08, mass: 1.6, hp: 140, ramPower: 1.3, offroad: true, ...two(1.1, 1.2),
    palette: { ...BASE_PAL, body: 0xf2f2ee, roof: 0x16191f, accent: 0xff5a1f, cage: 0x2b2f38, bed: 0x3a3f4b, tire: 0x1a1a1e, rim: 0x3a3f4b },
    model: [
      [0, 2.6, 0, 5, 1.4, 16, 'under'],
      ...car({ w: 8, l: 17, y: 3.6, h: 2.2, cabW: 7, cabL: 5.6, cabZ: 1.2 }),
      [4.05, 4.2, 4.0, 0.15, 0.8, 7.5, 'accent'], [-4.05, 4.2, 4.0, 0.15, 0.8, 7.5, 'accent'],   // Seitenstreifen
      [0, 5.81, 5.6, 2.2, 0.08, 5.0, 'accent'],
      [0, 5.8, -5.0, 7.2, 0.5, 6.0, 'bed'],                                      // offene Ladefläche
      [0, 6.3, -5.4, 3.8, 1.1, 3.8, 'tire'], [0, 7.4, -5.4, 1.8, 0.1, 1.8, 'rim'],   // Ersatzrad, flach liegend
      [3.2, 6.3, -2.6, 0.4, 4.4, 0.4, 'cage'], [-3.2, 6.3, -2.6, 0.4, 4.4, 0.4, 'cage'],  // Überrollbügel
      [0, 10.5, -2.6, 6.8, 0.4, 0.4, 'cage'],
      [2.6, 6.3, -8.2, 0.4, 3.0, 0.4, 'cage'], [-2.6, 6.3, -8.2, 0.4, 3.0, 0.4, 'cage'],
      [2.9, 9.0, -5.4, 0.4, 0.4, 5.6, 'cage'], [-2.9, 9.0, -5.4, 0.4, 0.4, 5.6, 'cage'],
      [0, 9.0, 1.0, 6.6, 0.6, 0.8, 'cage'],                                       // Lichtbalken auf dem Dach
      [-2.2, 9.1, 1.45, 1.3, 0.4, 0.1, 'light'], [0, 9.1, 1.45, 1.3, 0.4, 0.1, 'light'], [2.2, 9.1, 1.45, 1.3, 0.4, 0.1, 'light'],
      [0, 3.0, 9.2, 7.2, 0.5, 0.5, 'cage'],                                       // Rammbügel vorne
    ],
    wheels: wheels4(4.6, 5.4, -5.2, [2.2, 4.4, 4.4]),
  },

  hyper: {
    name: 'Hyperblitz', tier: 'legendary', desc: 'Flach, breit, riesiger Heckflügel: enorme Beschleunigung und Grip wie auf Schienen.',
    vMax: 31, accel: 29, turnRate: 3.7, grip: 6.8, drag: 0.08, mass: 0.95, hp: 90, ...two(0.95, 1.15),
    palette: { ...BASE_PAL, body: 0xffd21f, roof: 0x16191f, carbon: 0x1d1f26, intake: 0x0e0f13, glass: 0x1c2738, rim: 0x16191f, wing: 0x1d1f26 },
    model: [
      [0, 0.6, 0, 7.4, 0.5, 16.4, 'carbon'],                                     // Unterboden / Splitter
      [0, 0.6, 8.4, 7.8, 0.3, 1.0, 'carbon'],
      [0, 1.0, 0.5, 8, 1.7, 16, 'body'],                                         // flache Wanne
      [0, 2.7, 4.4, 6.4, 0.6, 6.6, 'body'],                                      // Fronthaube, leicht erhöht
      [0, 2.7, -1.0, 5.6, 1.5, 5.0, 'glass'],                                    // Kuppel-Kanzel
      [0, 4.2, -1.4, 4.6, 0.3, 3.4, 'roof'],
      [0, 2.7, -5.4, 6.6, 1.0, 4.2, 'body'],                                     // Motorabdeckung
      [0, 3.7, -5.4, 1.0, 0.6, 3.8, 'carbon'],                                   // Finne
      [4.05, 1.4, -2.2, 0.12, 1.2, 3.6, 'intake'], [-4.05, 1.4, -2.2, 0.12, 1.2, 3.6, 'intake'],   // Seitenlufteinlässe
      [2.8, 1.2, 8.55, 1.6, 0.8, 0.12, 'intake'], [-2.8, 1.2, 8.55, 1.6, 0.8, 0.12, 'intake'],
      [-2.6, 2.3, 8.25, 2.0, 0.35, 0.3, 'light'], [2.6, 2.3, 8.25, 2.0, 0.35, 0.3, 'light'],
      [0, 2.2, -7.6, 7.2, 0.3, 0.3, 'rear'],                                     // Lichtband hinten
      [0, 0.6, -7.9, 6.8, 1.0, 0.6, 'carbon'],                                   // Diffusor
      [-1.0, 0.9, -8.25, 0.7, 0.7, 0.3, 'chrome'], [1.0, 0.9, -8.25, 0.7, 0.7, 0.3, 'chrome'],
      [-2.0, 3.7, -7.0, 0.4, 2.4, 0.6, 'wing'], [2.0, 3.7, -7.0, 0.4, 2.4, 0.6, 'wing'],   // Flügel-Stützen
      [0, 6.1, -7.2, 8.6, 0.4, 2.0, 'wing'],
      [4.3, 5.6, -7.2, 0.3, 1.4, 2.4, 'body'], [-4.3, 5.6, -7.2, 0.3, 1.4, 2.4, 'body'],   // Endplatten
      [3.0, 3.0, 2.0, 0.6, 0.4, 0.5, 'carbon'], [-3.0, 3.0, 2.0, 0.6, 0.4, 0.5, 'carbon'],  // Spiegel
    ],
    wheels: wheels4(4.0, 5.2, -5.0, [1.8, 2.6, 2.6]),
  },

  cabrio: {
    name: 'Cabrio', tier: 'rare', desc: 'Offener Zweisitzer: schnell und wendig, hält aber nicht viel aus.',
    vMax: 27, accel: 23, turnRate: 3.6, grip: 5.4, drag: 0.08, mass: 0.9, hp: 70, ...two(0.9, 1.05),
    palette: { ...BASE_PAL, body: 0x2fb8c0, seat: 0xf2e6d0, interior: 0x2a2f38, stripe: 0xf4f4ee },
    model: [
      [0, 0.6, 0, 6.6, 0.6, 12.6, 'under'],
      [0, 1.0, 0, 7.2, 2.2, 14, 'body'],
      [0, 0.7, 7.1, 7.6, 1.1, 0.6, 'bumper'], [0, 0.7, -7.1, 7.6, 1.1, 0.6, 'bumper'],
      [0, 3.2, -1.0, 6.0, 0.08, 6.4, 'interior'],                               // offener Innenraum
      [-1.5, 3.2, -1.4, 2.3, 0.9, 2.3, 'seat'], [1.5, 3.2, -1.4, 2.3, 0.9, 2.3, 'seat'],
      [-1.5, 4.1, -2.5, 2.3, 1.7, 0.5, 'seat'], [1.5, 4.1, -2.5, 2.3, 1.7, 0.5, 'seat'],
      [-1.5, 3.9, 0.7, 1.2, 1.2, 0.2, 'trim'],                                  // Lenkrad
      [0, 3.2, 2.3, 6.6, 1.8, 0.2, 'glass'], [0, 5.0, 2.3, 6.8, 0.25, 0.3, 'chrome'],   // Windschutzscheibe mit Rahmen
      [0, 3.2, -4.4, 6.2, 0.7, 2.4, 'body'],                                    // Verdeckkasten
      [-0.8, 3.2, 4.6, 0.8, 0.12, 4.2, 'stripe'], [0.8, 3.2, 4.6, 0.8, 0.12, 4.2, 'stripe'],   // Rennstreifen
      [-2.4, 2.2, 7.05, 1.6, 0.7, 0.2, 'light'], [2.4, 2.2, 7.05, 1.6, 0.7, 0.2, 'light'],
      [-2.4, 2.2, -7.05, 1.4, 0.6, 0.2, 'rear'], [2.4, 2.2, -7.05, 1.4, 0.6, 0.2, 'rear'],
      [3.65, 2.6, 2.0, 0.1, 0.2, 0.8, 'chrome'], [-3.65, 2.6, 2.0, 0.1, 0.2, 0.8, 'chrome'],
      [2.0, 0.65, -7.45, 0.5, 0.5, 0.6, 'chrome'],
    ],
    wheels: wheels4(3.7, 4.4, -4.4, [1.5, 2.5, 2.5]),
  },

  abschlepp: {
    name: 'Abschleppwagen', tier: 'rare', desc: 'Schwerer Kranwagen mit Warnlicht: rammt Verfolger kräftig zur Seite.',
    vMax: 21, accel: 15, turnRate: 2.6, grip: 6.5, drag: 0.08, mass: 2.4, hp: 170, ramPower: 1.8,
    circles: [[0, 1.4], [0, 0], [0, -1.4]], circleRadius: 1.05,
    palette: { ...BASE_PAL, body: 0xf2a81d, deck: 0x3a3f4b, boom: 0x2b2f38, stripe: 0x1d1d1d, glow: 0xff9a1a },
    model: [
      [0, 1.0, 0, 6.8, 0.8, 18, 'under'],
      [0, 1.4, 5.0, 7.6, 5.6, 6.4, 'body'],                                     // Fahrerhaus vorne
      [0, 1.0, 8.4, 8.0, 1.2, 0.6, 'bumper'],
      [0, 4.2, 8.25, 6.6, 2.2, 0.15, 'glass'],
      [3.85, 4.3, 5.4, 0.15, 1.9, 3.6, 'glass'], [-3.85, 4.3, 5.4, 0.15, 1.9, 3.6, 'glass'],
      [-2.6, 2.4, 8.25, 1.4, 0.8, 0.2, 'light'], [2.6, 2.4, 8.25, 1.4, 0.8, 0.2, 'light'],
      [0, 7.0, 5.0, 5.2, 0.6, 1.0, 'glow'],                                     // Warnlichtbalken
      [0, 1.8, -3.6, 7.6, 1.2, 11, 'deck'],                                     // Ladefläche
      [3.85, 1.8, -3.6, 0.12, 1.2, 11, 'stripe'], [-3.85, 1.8, -3.6, 0.12, 1.2, 11, 'stripe'],
      [-2.2, 3.0, -6.6, 0.8, 5.2, 0.8, 'boom'], [2.2, 3.0, -6.6, 0.8, 5.2, 0.8, 'boom'],   // Kran-Gestell
      [0, 8.0, -6.6, 5.2, 0.8, 0.8, 'boom'],
      [0, 7.5, -8.8, 1.0, 1.0, 4.4, 'boom'],                                    // Ausleger nach hinten
      [0, 4.8, -10.8, 0.2, 2.8, 0.2, 'trim'], [0, 4.3, -10.8, 1.0, 0.5, 0.5, 'chrome'],   // Seil und Haken
      [-2.8, 2.0, -9.15, 1.2, 0.7, 0.2, 'rear'], [2.8, 2.0, -9.15, 1.2, 0.7, 0.2, 'rear'],
      [0, 1.0, -9.3, 8.0, 0.8, 0.5, 'stripe'],
    ],
    wheels: wheels4(4.0, 5.4, -5.4, [1.6, 3, 3]),
  },

  lowrider: {
    name: 'Goldener Lowrider', tier: 'legendary', desc: 'Goldener Straßenkreuzer mit Hydraulik: hüpft beim Fahren und zieht Münzen von weit her an.',
    vMax: 26, accel: 22, turnRate: 3.2, grip: 4.5, drag: 0.08, mass: 1.3, hp: 140, magnet: 4.5, hydraulic: true, ...two(1.0, 1.3),
    palette: { ...BASE_PAL, body: 0xe0b23a, roof: 0xf1e6c4, bumper: 0xd8dde6, stripe: 0x8a2a1a, rim: 0xffd86a },
    model: [
      ...car({ w: 8, l: 19, y: 0.8, h: 1.9, cabW: 7, cabL: 6.5, cabH: 2.0, cabZ: -2.0 }),
      [4.04, 1.9, 0, 0.1, 0.15, 17, 'stripe'], [-4.04, 1.9, 0, 0.1, 0.15, 17, 'stripe'],   // Zierlinien
      [4.05, 1.5, 0, 0.12, 0.2, 18, 'chrome'], [-4.05, 1.5, 0, 0.12, 0.2, 18, 'chrome'],
      [0, 2.71, 5.5, 2.4, 0.08, 6, 'stripe'],
      [0, 1.2, 9.7, 4.0, 1.0, 0.2, 'chrome'],                                   // Chromgrill
    ],
    wheels: wheels4(4.0, 6.0, -5.8, [1.5, 2.4, 2.4]),
  },

  stahlkeil: {
    name: 'Stahlkeil', tier: 'rare', desc: 'Elektro-Pick-up aus Edelstahlplatten: robust, geländegängig und rammt kräftig.',
    vMax: 24, accel: 19, turnRate: 2.9, grip: 6.0, drag: 0.08, mass: 2.2, hp: 170, ramPower: 1.5, offroad: true,
    circles: [[0, 1.9], [0, 0], [0, -1.9]], circleRadius: 1.05,
    palette: { ...BASE_PAL, body: 0xb7bcc0, skin: 0xb7bcc0, skin2: 0x8a9094, pane: 0x1b2229, clad: 0x1c1e21, drl: 0xffffff,
      rim: 0x2a2d31, tire: 0x1a1a1d },
    model: stahlkeilModel(),
    wheels: { ...wheels4(3.25, 7.4, -7.4, [1.6, 3.4, 3.4]), spokes: 6, slick: true },
  },

  stadtbahn: {
    name: 'Grüne Stadtbahn', tier: 'epic', desc: 'Zwei Wagen mit Gelenk, ohne Schienen auf großen Rädern: riesig, schwer und kaum aufzuhalten.',
    vMax: 22, accel: 13, turnRate: 2.3, grip: 6.5, drag: 0.08, mass: 3.2, hp: 260, ramPower: 1.9,
    circles: [[0, 3.3], [0, 1.1], [0, -1.1], [0, -3.3]], circleRadius: 1.15,
    articulated: { joint: 0 },
    palette: { ...BASE_PAL, body: 0x8cc23f, roof: 0xdfe3df, stripe: 0xf2f4ee, glass: 0x34505f, skirt: 0x3a3f45, door: 0x2f3a40,
      mask: 0x1f2428, display: 0xffa21f, display2: 0xffa21f, bumper: 0x3a3f45, roofbox: 0xc4cac6, pant: 0x4a4f56, bellows: 0x2a2d31,
      frame: 0x15191d, insul: 0xa8512f, tire: 0x1a1a1e, rim: 0xc9ced6 },
    model: tramModel(),
    wheels: { size: [1.7, 3.4, 3.4], steerFrom: 8, positions: [[-4.45, 13.4], [4.45, 13.4], [-4.45, 4.6], [4.45, 4.6], [-4.45, -4.6], [4.45, -4.6], [-4.45, -13.4], [4.45, -13.4]] },
  },

  kullinator: {
    name: 'Kullinator', tier: 'legendary', desc: 'Riesiger Luxus-SUV: geländegängig, sehr robust und schiebt Verfolger beiseite.',
    vMax: 26, accel: 19, turnRate: 2.9, grip: 6.4, drag: 0.08, mass: 2.4, hp: 250, ramPower: 1.5, offroad: true,
    circles: [[0, 1.7], [0, 0], [0, -1.7]], circleRadius: 1.08,
    palette: { ...BASE_PAL, body: 0x111316, roof: 0x0e1013, lower: 0xf3f4f6, hoodline: 0x2a2e34, chrome: 0xe4e8ee, grille: 0x16181c,
      glass: 0x24323e, shut: 0xa9aeb5, drl: 0xffffff, blink: 0xffa02a, skirt: 0x1c1f23, bumper: 0xf3f4f6, rim: 0xe9edf2, tire: 0x18181c },
    model: kullinatorModel(),
    wheels: { ...wheels4(3.95, 6.6, -6.4, [1.7, 3.5, 3.5]), spokes: 9 },
  },

  barber: {
    name: 'Barbershop Dienstwagen', tier: 'legendary', desc: 'Edler Luxus-SUV in Oliv und Sand: geländegängig, sehr robust und rammt Verfolger kraftvoll aus dem Weg.',
    vMax: 27, accel: 20, turnRate: 3.0, grip: 6.3, drag: 0.08, mass: 2.3, hp: 240, ramPower: 1.55, offroad: true,
    circles: [[0, 1.7], [0, 0], [0, -1.7]], circleRadius: 1.08,
    palette: { ...BASE_PAL, body: 0x5b6a3a, skin: 0x5b6a3a, tone: 0xcdb98a, crease: 0x4e5c31, pane: 0x1a222b, glass: 0x1a222b,
      clad: 0x17191c, grille: 0x0f1012, mesh: 0x3a3e44, chrome: 0xd2d7de, shut: 0x3d4727, pin: 0xc4262e,
      light: 0xf2f6ff, rim: 0x9aa0a8, tire: 0x17171a },
    model: barberModel(),
    wheels: { ...wheels4(3.25, 6.0, -6.0, [1.6, 3.4, 3.4]), spokes: 5, slick: true },
  },

  argent: {
    name: 'ARGENT', tier: 'epic', desc: 'Aero-Concept-Limousine in Flüssigsilber: Tropfenform mit langem Fastback, senkrechtem Kammheck mit rotem LED-Rahmen und blau beleuchteter Lamellenmaske. Sehr windschnittig, schnell und laufruhig.',
    vMax: 29, accel: 23, turnRate: 3.2, grip: 6.3, drag: 0.08, mass: 1.3, hp: 110, ...two(0.95, 1.35),
    palette: { ...BASE_PAL, body: 0xccd2da, skin: 0xccd2da, tone: 0xaab0b8, crease: 0xb6bcc4, clad: 0x14161a,
      pane: 0x0e131c, glass: 0x0e131c, grille: 0x0c0e12, chrome: 0xe0e5ec, glow: 0x2f6bff, light: 0xdff0ff,
      rear: 0xff2630, badge: 0xdfe4ea, shut: 0x20242a, plate: 0xf0f0ea, rim: 0xbcc2ca, tire: 0x15151a },
    model: argentModel(),
    wheels: { ...wheels4(3.35, 6.4, -6.4, [1.6, 3.6, 3.6]), spokes: 5, slick: true },
  },

  bulle: {
    name: 'Wüstenbulle', tier: 'epic', desc: 'Sandfarbener Militär-Geländewagen mit Plane: breit, schwer, geländegängig und rammt Verfolger aus dem Weg.',
    vMax: 25, accel: 19, turnRate: 2.9, grip: 6.6, drag: 0.08, mass: 2.4, hp: 200, ramPower: 1.5, offroad: true,
    circles: [[0, 1.8], [0, 0], [0, -1.8]], circleRadius: 1.15,
    palette: { ...BASE_PAL, body: 0xc4ab7c, matt: 0xc4ab7c, canvas: 0xa8956a, canvas2: 0x93805a, strap: 0x5d5340, steel: 0x4b4a44,
      chassis: 0x2a2a28, clad: 0x232421, grille: 0x141513, shut: 0x9c8760, pane: 0x1d2228, glass: 0x1d2228, lens: 0xaab4c0,
      light: 0xfff3c8, blink: 0xffa02a, can: 0x55603d, can2: 0x47512f, plate: 0xe8e2cc, rim: 0xa89468, tire: 0x1b1b1c },
    model: bulleModel(),
    wheels: { ...wheels4(3.6, 6.4, -6.6, [1.5, 3.8, 3.8]), spokes: 8 },
  },

  taktik: {
    name: 'Taktik X1', tier: 'legendary', desc: 'Gepanzertes Einsatzfahrzeug auf vier Kettenlaufwerken: kommt überall durch, hält enorm viel aus und bringt +25 % Münzen.',
    vMax: 27, accel: 21, turnRate: 2.9, grip: 7.2, drag: 0.08, mass: 2.6, hp: 280, offroad: true, coinMul: 1.25,
    circles: [[0, 2.3], [0, 0.8], [0, -0.8], [0, -2.3]], circleRadius: 1.15,
    palette: { ...BASE_PAL, body: 0x7a7f85, matt: 0x7a7f85, shade: 0x6e7379, flare: 0x5c6066, tone: 0x5c6066, clad: 0x1f2124, frame: 0x26282b,
      pane: 0x15181c, glass: 0x15181c, grille: 0x111214, shut: 0x50545a, rivet: 0xa4a8ae, num: 0x4a4e54, steel: 0x3a3c40,
      track: 0x242527, cleat: 0x3a3b3e, sprocket: 0x34363a, badge: 0x9a9ea4, lens: 0xaab4c0, drl: 0xeaf6ff, light: 0xeaf6ff,
      fog: 0xd8e4ee, rim: 0x4a4d52, tire: 0x1c1c1e },
    model: taktikModel(),
    // Laufrollen der vier Ketten (drei je Laufwerk); vordere Laufwerke lenken
    wheels: { size: [1.1, 1.5, 1.5], spokes: 4, positions: [[7.9, 1], [-7.3, -0.25]].flatMap(([z, st]) => [-2.1, 0, 2.1].flatMap(o => [[-3.55, z + o, 1, st], [3.55, z + o, 1, st]])) },
  },

  aurelis: {
    name: 'Aurelis GT', tier: 'legendary', desc: 'Handgefertigtes Luxus-Sportcoupé in Titansilber: extrem schnell, elegant und zieht Münzen aus großer Entfernung an.',
    vMax: 30, accel: 26, turnRate: 3.3, grip: 6.4, drag: 0.08, mass: 1.35, hp: 120, magnet: 4.5, ...two(0.95, 1.25),
    palette: { ...BASE_PAL, body: 0xc6cace, skin: 0xc6cace, crease: 0xacb0b4, carbon: 0x17191d, roof: 0x1b2026, pane: 0x141820, glass: 0x141820,
      clad: 0x1b1d21, grille: 0x0f1114, chrome: 0xdadfe6, badge: 0xe2e6ea, shut: 0x24262a, lens: 0xaab4c0, drl: 0xeaf4ff, light: 0xf4fbff,
      rear: 0xff2630, plate: 0xf0f0ea, rim: 0x3a3d42, tire: 0x17171a },
    model: aurelisModel(),
    wheels: { ...wheels4(3.2, 5.6, -5.5, [1.5, 3.0, 3.0]), spokes: 10, slick: true },
  },

  expeditiongt: {
    name: 'Aurelis Expedition GT', tier: 'legendary', desc: 'Riesiges Luxus-Expeditionsmobil auf 6x6: unaufhaltsam im Gelände, extrem robust, rammt alles weg und bringt +25 % Münzen.',
    vMax: 24, accel: 15, turnRate: 2.3, grip: 7.2, drag: 0.08, mass: 3.4, hp: 300, ramPower: 2.2, offroad: true, coinMul: 1.25,
    circles: [[0, 3.4], [0, 1.6], [0, 0], [0, -1.8], [0, -3.6]], circleRadius: 1.4,
    palette: { ...BASE_PAL, body: 0xc6cace, skin: 0xc6cace, carbon: 0x17191d, pane: 0x141820, glass: 0x141820, clad: 0x1b1d21,
      grille: 0x0f1114, chrome: 0xdadfe6, badge: 0xe2e6ea, shut: 0x2a2c30, drl: 0xeaf4ff, light: 0xf4fbff, rear: 0xff2630,
      plate: 0xf0f0ea, rim: 0x2e3136, tire: 0x17171a },
    model: expeditiongtModel(),
    wheels: { size: [2.6, 5.2, 5.2], spokes: 6, positions: [[-4.3, 9.5], [4.3, 9.5], [-4.3, -9.0], [4.3, -9.0], [-4.3, -13.4], [4.3, -13.4]] },
  },

  aurelisv8: {
    name: 'Aurelis V8', tier: 'legendary', desc: 'Futuristischer Hypercar in Schwarz mit blauen LED-Linien und leuchtenden Aero-Rädern: extrem schnell, enorme Beschleunigung, zieht Münzen an.',
    vMax: 31, accel: 28, turnRate: 3.5, grip: 6.3, drag: 0.08, mass: 1.1, hp: 100, magnet: 4.5, canFly: true, rotorArms: { x: 3.6, z: 5.6, y: 4.2 }, ...two(0.95, 1.2),
    palette: { ...BASE_PAL, body: 0x1b1e26, skin: 0x1b1e26, crease: 0x101218, carbon: 0x0b0c0f, roof: 0x0e1016, pane: 0x0c1016, glass: 0x0c1016,
      clad: 0x1a1d24, mesh: 0x2a2d34, chrome: 0xaab4c0, badge: 0x9fc8ff, drl: 0x3aa0ff, light: 0x3aa0ff, rear: 0x3aa0ff, rim: 0x16181e, tire: 0x121318 },
    model: aurelisv8Model(),
    wheels: { ...wheels4(3.0, 5.9, -5.8, [1.3, 3.0, 3.0]), spokes: 12, slick: true },
  },

  varenne: {
    name: 'Aurelis Varenne 6.4', tier: 'legendary', desc: 'Klassisches Luxus-Coupé in Burgunderrot und Champagner: lang, schwer, sehr elegant – und +25 % Münzen am Ende jeder Runde.',
    vMax: 27, accel: 20, turnRate: 2.8, grip: 6.2, drag: 0.08, mass: 2.0, hp: 190, coinMul: 1.25, ...two(0.95, 1.25),
    palette: { ...BASE_PAL, body: 0x5a1a22, tone: 0x5a1a22, skin: 0xe6d9ba, crease: 0xd4c6a4, pane: 0x0e0f13, glass: 0x0e0f13,
      clad: 0x15161a, grille: 0x0c0d10, chrome: 0xccd2d8, badge: 0xdfe3e8, shut: 0x2a1418, light: 0xeaf4ff, rear: 0xff2630,
      plate: 0xf0f0ea, rim: 0xc6ccd2, tire: 0x17171a },
    model: varenneModel(),
    wheels: { ...wheels4(3.1, 6.8, -6.1, [1.5, 3.1, 3.1]), spokes: 12, slick: false },
  },

  hydra: {
    name: 'Aurelis Hydra X1', tier: 'legendary', desc: 'Jet-Trike aus Superbike, Quad und Jetski: zwei Vorderräder, ein breites Heckrad mit leuchtendem Wasserjet. Sehr schnell und wendig, geländegängig – Gras, Sand und Schnee bremsen ihn nicht.',
    vMax: 28.5, accel: 24, turnRate: 3.7, grip: 5.2, drag: 0.08, mass: 1.1, hp: 150, offroad: true, ...two(0.95, 1.3),
    palette: { ...BASE_PAL, body: 0xd0d4da, skin: 0xd0d4da, accent: 0x1657c8, clad: 0x15161a, matt: 0x2a2d33,
      light: 0xdff2ff, glow: 0x33a0ff, rear: 0xff2630, plate: 0xf0f0ea, rim: 0x9aa0aa, tire: 0x161619 },
    model: hydraModel(),
    wheels: { size: [1.5, 2.7, 2.7], spokes: 8, slick: false,
      positions: [[-5.0, 8.5, 1, 1], [5.0, 8.5, 1, 1], [0, -7.5, 1.05, 0]] },
  },

  grollgleiter: {
    name: 'Marschgleiter LC-9', tier: 'legendary', desc: 'Militär-Luftkissenboot mit zwei Käfig-Fans: gleitet über Wasser, Sand und Schnee. Spezial: ruft den Grolltitan – ein Kaiju steigt auf und fegt die Polizei mit einem Energiestrahl weg.',
    vMax: 27, accel: 20, turnRate: 3.0, grip: 3.4, drag: 0.08, mass: 1.6, hp: 185, hover: true, glide: true, canSummon: true,
    circles: [[0, 3.0], [0, 0], [0, -3.0]], circleRadius: 1.7,
    palette: { ...BASE_PAL, body: 0x5c6038, skin: 0x5c6038, tone: 0x6f7446, clad: 0x242428, shade: 0x161619,
      matt: 0x4a4e54, pane: 0x1b2733, glass: 0x1b2733, chrome: 0x9aa0aa, warn: 0xd6b23c, light: 0xeaf4ff, rear: 0xff2630 },
    model: grollgleiterModel(),
    wheels: { size: [1, 1, 1], positions: [] },
  },

  chronos: {
    name: 'CHRONOS', tier: 'mythic', desc: 'Exklusiv: freigeschaltet nach 3 Stunden aktiver Spielzeit. Flacher Sportwagen in Violett-Schwarz mit leuchtenden Linien – ausgewogen schnell, wendig und griffig. Nicht kaufbar.',
    vMax: 28, accel: 23, turnRate: 3.3, grip: 6.0, drag: 0.08, mass: 1.0, hp: 110, ...two(0.9, 1.15),
    palette: { ...BASE_PAL, body: 0x17121f, carbon: 0x0d0a12, pane: 0x0a0810, glass: 0x0a0810,
      glow: 0x9a3dff, light: 0xb060ff, drl: 0xb060ff, rear: 0xc040ff, rim: 0x2a2036, tire: 0x121018, plate: 0xe8e0f4 },
    model: chronosModel(),
    wheels: { ...wheels4(3.0, 6.0, -6.0, [1.4, 2.8, 2.8]), spokes: 10, slick: true },
  },

  goldstunde: {
    name: 'Goldene Stunde', tier: 'mythic', desc: 'Belohnung für eine Stunde Blockjagd: silberner Sechsrad-Geländewagen – riesige Räder, unaufhaltsam im Gelände, rammt alles weg, zieht Münzen an und bringt +25 % Münzen.',
    vMax: 29, accel: 24, turnRate: 3.4, grip: 7.0, drag: 0.08, mass: 2.8, hp: 320, ramPower: 1.9, offroad: true, magnet: 4, coinMul: 1.25, canJump: true,   // 3-Achs-Lenkung: wendiger; Sprung-Knopf
    circles: [[0, 2.3], [0, 0.8], [0, -0.8], [0, -2.3]], circleRadius: 1.2,
    palette: { ...BASE_PAL, body: 0xc9cdd3, skin: 0xc9cdd3, chassis: 0x1c1d20, clad: 0x1a1b1e, pane: 0x1c2530, glass: 0x1c2530,
      grille: 0x15171a, chrome: 0xe4e8ee, badge: 0xf2f4f6, shut: 0x8d9198, bed: 0x2a2b2e, blink: 0xffa02a, drl: 0xf4f8ff,
      light: 0xf4f8ff, rim: 0x3a3a3f, tire: 0x18181b, spring: 0xc0262e, mesh: 0x3a3e44, lens: 0xaab4c0, fog: 0xfff3c8 },
    model: goldModel(),
    // Lenkung an allen drei Achsen: vorn voll, Mitte und hinten gegenläufig (kleinerer Wendekreis)
    wheels: { size: [1.8, 4.0, 4.0], spokes: 6, positions: [[-4.1, 6.3, 1, 1], [4.1, 6.3, 1, 1], [-4.1, -5.3, 1, -0.45], [4.1, -5.3, 1, -0.45], [-4.1, -9.5, 1, -0.8], [4.1, -9.5, 1, -0.8]] },
  },

  polar: {
    name: 'Polarwolf', tier: 'rare', desc: 'Silbernes Elektro-Coupé-SUV mit Leuchtband vorn und hinten: leise, geländegängig und solide.',
    vMax: 24, accel: 21, turnRate: 3.1, grip: 5.8, drag: 0.08, mass: 1.7, hp: 135, offroad: true,
    circles: [[0, 1.6], [0, 0], [0, -1.6]], circleRadius: 1.05,
    palette: { ...BASE_PAL, body: 0xb9bdc3, skin: 0xb9bdc3, crease: 0xa4a8ae, pane: 0x14171b, glass: 0x14171b, clad: 0x17181b,
      shut: 0x8e9298, lens: 0xaab4c0, drl: 0xf4f8ff, light: 0xf4f8ff, badge: 0x6e7278, rim: 0x9ea3aa, tire: 0x17171a },
    model: polarModel(),
    wheels: { ...wheels4(3.25, 6.0, -6.0, [1.7, 3.7, 3.7]), spokes: 5, slick: true },
  },

  anik: {
    name: 'AnikAchter', tier: 'epic', desc: 'Luxus-SUV in Dunkelgrün und Beige mit riesigem Chromgrill: geländegängig, robust und trotzdem flott.',
    vMax: 26, accel: 21, turnRate: 3.0, grip: 6.2, drag: 0.08, mass: 2.1, hp: 170, offroad: true,
    circles: [[0, 1.8], [0, 0], [0, -1.8]], circleRadius: 1.1,
    palette: { ...BASE_PAL, body: 0x23402f, skin: 0x23402f, tone: 0xd8c9a6, crease: 0x1d3527, pane: 0x141b22, pane2: 0x0f1418, glass: 0x141b22,
      clad: 0x16181b, grille: 0x101214, chrome: 0xe4e8ee, shut: 0x182a20, lens: 0xaab4c0, drl: 0xf4f8ff, light: 0xf4f8ff,
      rim: 0xd8dde4, tire: 0x17171a },
    model: anikModel(),
    wheels: { ...wheels4(3.35, 6.6, -6.6, [1.7, 3.5, 3.5]), spokes: 12, slick: true },
  },

  avanti: {
    name: 'Avanti Nero', tier: 'rare', desc: 'Glanzschwarzer Sport-Kombi aus den Gassen: schwer, robust und schiebt Verfolger kraftvoll aus dem Weg.',
    vMax: 25, accel: 21, turnRate: 3.1, grip: 6.0, drag: 0.08, mass: 2.0, hp: 150, ramPower: 1.4, ...two(1.0, 1.25),
    palette: { ...BASE_PAL, body: 0x343840, skin: 0x343840, crease: 0x2c3036, pane: 0x11151b, glass: 0x11151b, clad: 0x121316,
      grille: 0x0d0e10, mesh: 0x34383e, frame: 0x55595f, badge: 0x8a8e94, shut: 0x1a1c20, lens: 0x9aa6b4, drl: 0xf4f8ff,
      light: 0xf4f8ff, rim: 0x4a4e55, tire: 0x17171a },
    model: avantiModel(),
    wheels: { ...wheels4(3.15, 5.9, -5.8, [1.5, 2.9, 2.9]), spokes: 5, slick: true },
  },

  bonnie: {
    name: 'Bonnie Blue', tier: 'legendary', desc: 'Knallpinke Elektro-Sportlimousine: lautlos schnell, enorme Beschleunigung und zieht Münzen von weit her an.',
    vMax: 29, accel: 27, turnRate: 3.4, grip: 6.3, drag: 0.08, mass: 1.4, hp: 120, magnet: 4.5, ...two(0.95, 1.2),
    palette: { ...BASE_PAL, body: 0xff3fa4, skin: 0xff3fa4, roof: 0x1b1f26, pane: 0x161c25, glass: 0x161c25, clad: 0x18191c,
      shut: 0x2a2d31, crease: 0xe0328e, lens: 0xa9b4c2, chrome: 0xd2d7de, badge: 0xd4a72c, drl: 0xe4edf6, light: 0xf4fbff, rim: 0x5a5e66, tire: 0x17171a },
    model: bonnieModel(),
    wheels: { ...wheels4(3.1, 5.9, -5.7, [1.5, 2.9, 2.9]), spokes: 5, slick: true },
  },

  toro: {
    name: 'Montes Mambo', tier: 'legendary', desc: 'Knallgrüner Supersportwagen, flach wie eine Flunder: extrem schnell, enorme Beschleunigung.',
    vMax: 31, accel: 28, turnRate: 3.6, grip: 6.2, drag: 0.08, mass: 1.0, hp: 95, ...two(0.95, 1.1),
    palette: { ...BASE_PAL, body: 0x7ee81f, skin: 0x7ee81f, pane: 0x1b242c, carbon: 0x1a1c20, crease: 0x6acb14, intake: 0x111316, glass: 0x1b242c,
      shut: 0x4c8f14, badge: 0xd4a72c, drl: 0xffffff, rim: 0x2a2d33, tire: 0x17171b, chrome: 0xb8bec6 },
    model: toroModel(),
    wheels: { ...wheels4(3.15, 5.3, -5.1, [1.5, 2.7, 2.7]), spokes: 5, slick: true },
  },

  macho: {
    name: 'MachoMobil', tier: 'epic', desc: 'Mattschwarzes V8-Coupé mit eisblauen Scheinwerfern und Unterbodenlicht: schnell, satt auf der Straße.',
    vMax: 27, accel: 23, turnRate: 3.2, grip: 6.0, drag: 0.08, mass: 1.4, hp: 125, ...two(0.95, 1.2),
    palette: { ...BASE_PAL, body: 0x3a3d42, matt: 0x3a3d42, pane: 0x0e141c, glass: 0x0e141c, clad: 0x18191c, shut: 0x24262a,
      grille: 0x111316, intake: 0x0f1012, chrome: 0xc9ced6, badge: 0xdfe3e8, light: 0x9fe8ff, drl: 0xd2f6ff,
      rim: 0x5a5e66, tire: 0x17171a },
    underglow: { size: [11, 21], color: 0x6fdcff },
    model: machoModel(),
    wheels: { ...wheels4(3.05, 5.9, -5.5, [1.5, 2.9, 2.9]), spokes: 5, slick: true },
  },

  maibax: {
    name: 'Maibax XXL', tier: 'legendary', desc: 'Redos Luxuslimousine: extralang, zweifarbig, sehr robust – und +25 % Münzen am Ende jeder Runde.',
    vMax: 27, accel: 21, turnRate: 2.8, grip: 6.2, drag: 0.08, mass: 2.3, hp: 230, coinMul: 1.25,
    circles: [[0, 2.3], [0, 0.8], [0, -0.8], [0, -2.3]], circleRadius: 1.12,
    meshScale: 1.12,                                                              // insgesamt etwas größer
    // Zweifarbig wie das Vorbild: oben (Haube, Schulter, Dach) sehr dunkles Grün-Grau, Seiten und Front Weiß-Silber
    palette: { ...BASE_PAL, body: 0x15171b, roof: 0x121418, hoodline: 0x2c3036, lower: 0xf4f5f7, rim: 0xe9edf2, chrome: 0xe4e8ee,
      bumper: 0xf4f5f7, grille: 0x15181c, shut: 0xa9aeb5, drl: 0xffffff, blink: 0xffa02a, glass: 0x2e3b47 },
    model: maibaxModel(),
    wheels: { ...wheels4(3.85, 6.9 * 1.18, -6.7 * 1.18, [1.5, 2.9, 2.9]), spokes: 9, slick: true },   // viele feine Speichen, glatte Straßenreifen
  },

  zdv: {
    name: '234', tier: 'common', desc: 'Gepanzerte Luxus-Limousine von Gamos & Benza: sehr schwer und zäh, schiebt mit dem Rammbock alles aus dem Weg. Günstig, aber kaum kaputtzukriegen – dafür kein Tempobolzen.',
    vMax: 18, accel: 11, turnRate: 2.5, grip: 8.5, drag: 0.08, mass: 5, hp: 280, ramPower: 2.6, offroad: true,
    circles: [[0, 2.2], [0, 0.7], [0, -0.7], [0, -2.2]], circleRadius: 1.15,
    // Zweifarbig: unten Weiß, oben Dunkelblau, Chrom-Zierleiste an der Trennkante, getönte Scheiben
    palette: { ...BASE_PAL, body: 0x1c2b4a, lower: 0xfafbfd, roof: 0x16243f, rim: 0x6a7686, chrome: 0xe4e8ee,
      bumper: 0xfafbfd, grille: 0x14171d, glass: 0x1a2436, shut: 0xc6ccd4, drl: 0xeaf4ff, light: 0xfff4c8,
      blink: 0xffa02a, badge: 0xd8dde6 },
    model: zdvModel(),
    wheels: { ...wheels4(3.85, 6.4, -6.2, [1.6, 3.0, 3.0]), spokes: 6, slick: true },
  },
};

// Das "geklaute Polizeiauto" nutzt das Modell des Streifenwagens, aber eigene Farben und Spieler-Werte
export function addGarageCars(VEHICLES) {
  Object.assign(VEHICLES, GARAGE_CARS);
  const s = VEHICLES.streife;
  VEHICLES.polizeiklau = {
    name: 'Ranger-SUV (geklaut)', tier: 'epic', desc: 'Das Fahrzeug der Ranger: geländegängig, schnell und wendig.',
    vMax: 25, accel: 22, turnRate: 3.2, grip: 5.5, drag: 0.08, mass: 1, hp: 100,
    circles: s.circles, circleRadius: s.circleRadius,
    palette: { ...s.palette, body: 0x23272f, band: 0x111317, stripe: 0xffd21f },
    offroad: true,
    model: s.model, siren: s.siren, wheels: s.wheels,
  };
  VEHICLES.knubbel.tier = 'start';
  VEHICLES.knubbel.desc = 'Dein erstes Auto: klein, flink, ausgewogen.';
}
