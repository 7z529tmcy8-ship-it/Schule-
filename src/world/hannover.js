import { hash, mulberry32 } from '../core/rng.js';
import { T, TILE, CHUNK, BIOME } from './tiles.js';
import { LIST_GRID } from './listGrid.js';
import { placeStation, stationAllowed } from './stations.js';

// Stadtkarte "Hannover-List" – Nachbau nach einem Kartenausschnitt (Bildschirmfoto der Karten-App,
// vom Spieler bereitgestellt). Die Straßen wurden als Linien in Bild-Pixeln abgelesen und umgerechnet:
//   Maßstab: Hauptbahnhof → Lister Platz ≈ 1,35 km ≙ 976 px → 1,38 m/px → 0,345 Kacheln/px (1 Kachel = 4 m)
//   Ursprung: Lister Platz (Bild 520 | 840). Die Daten unten sind "wie auf der Karte" notiert (+x = Osten, +z = Norden).
//   Die Spielkamera schaut aber so auf die Welt, dass diese Lage gespiegelt erschiene. Deshalb wird beim Laden
//   x gespiegelt (Osten = −x): Dann sieht der Stadtteil im Spiel aus wie in Wirklichkeit (nur gedreht, nicht gespiegelt).
//   Das Kerngebiet um Lister Platz und Oststadt kommt kachelgenau aus einem Satellitenbild (listGrid.js).
// Straßennamen werden im Spiel nicht angezeigt. Außerhalb des Ausschnitts (Kanal im Norden, Pelikanviertel,
// Bahnlinie im Westen) ist die Lage geschätzt.

const PX = 0.345, OX = 520, OY = 840;
const P = pts => pts.map(([px, py]) => [(px - OX) * PX, (OY - py) * PX]);

export const LANDMARKS = [
  { name: 'Lister Platz', x: 0, z: 0 },
  { name: 'Hauptbahnhof', x: -96, z: -252 },
  { name: 'Eilenriede', x: 120, z: -110 },
  { name: 'Lister Turm', x: 128, z: 92 },
  { name: 'Pelikanviertel', x: 300, z: 215 },
  { name: 'Mittellandkanal', x: 40, z: 476 },
];

// Straßen aus der Vorlage (Bild-Pixel) – Breite w in Kacheln, walk = Gehweg-Breite
const ROADS = [
  // Fußgängerzone (Lister Meile) vom Hauptbahnhof schräg hoch zum Lister Platz
  // (Kerngebiet nach dem Satellitenbild abgelesen, weiter Richtung Bahnhof nach der ersten Vorlage)
  // südlich der U-Station fast gerade weiter bis zum Raschplatz am Hauptbahnhof (nach OpenStreetMap-Ausschnitt);
  // breit wie in echt (rund 22 m), rot gepflastert, ohne Autos
  { pts: [[-92, -236], [-84, -215], [-74, -188], [-62, -150], [-49, -106.9], [-45.4, -92], [-41.2, -77.8], [-36.2, -62.2],
    [-22.7, -40.9], [-14.2, -23.9], [0, -2.6]], w: 2.7, walk: 0, kind: 'ped' },
  // Allee nach Nordosten (Podbielskistraße mit Stadtbahn), weiter zum Pelikanviertel
  { pts: [...P([[530, 835], [640, 760], [780, 650], [924, 520]]), [230, 165], [330, 230], [520, 330]], w: 2.2, walk: 1, kind: 'avenue' },
  // Hauptstraße nach Nordwesten (Ferdinand-Wallbrecht-Straße), weiter nach Norden bis über den Kanal
  { pts: [...P([[515, 830], [455, 735], [380, 610], [300, 470], [200, 270]]), [-120, 240], [-128, 380], [-132, 540]], w: 1.3, walk: 1, kind: 'street' },
  // Nach Süden am Wald entlang (Bödekerstraße) und Waldrand-Straße (Hohenzollernstraße)
  { pts: P([[540, 860], [565, 1000], [600, 1150], [640, 1280], [660, 1420]]), w: 1.1, walk: 1, kind: 'street' },
  { pts: P([[640, 1000], [760, 1060], [760, 1160], [715, 1390], [690, 1520]]), w: 1.1, walk: 1, kind: 'street' },
  // Querstraßen im Süden (Wedekindstraße, Friesenstraße) und Längsstraßen dazwischen
  { pts: P([[0, 1290], [110, 1195], [180, 1100], [300, 1065], [420, 1048], [640, 1010]]), w: 1.2, walk: 1, kind: 'street' },
  { pts: P([[160, 1380], [300, 1340], [560, 1290], [740, 1260]]), w: 1.0, walk: 1, kind: 'street' },
  { pts: P([[425, 1050], [425, 1290], [430, 1420]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[480, 1050], [482, 1290], [490, 1380], [540, 1490]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[270, 950], [330, 850], [385, 760]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[390, 910], [455, 780]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[200, 960], [270, 950], [390, 910], [470, 890]]), w: 0.9, walk: 1, kind: 'street' },
  // Nördlich des Lister Platzes
  { pts: P([[390, 480], [560, 515], [720, 520], [924, 505]]), w: 1.0, walk: 1, kind: 'street' },
  { pts: P([[440, 640], [520, 570], [660, 610], [760, 600]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[440, 300], [580, 325], [760, 300], [924, 265]]), w: 1.1, walk: 1, kind: 'street' },
  { pts: P([[430, 250], [400, 400], [370, 470]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[495, 520], [475, 700]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[735, 300], [725, 580]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[600, 330], [610, 515]]), w: 0.9, walk: 1, kind: 'street' },
  // Westlich der Hauptstraße
  { pts: P([[0, 700], [100, 730], [200, 780], [330, 850]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[0, 760], [110, 860], [200, 960]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[215, 520], [170, 700], [130, 900]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[265, 530], [205, 720]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[0, 550], [160, 560], [320, 570]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[0, 450], [130, 460], [300, 470]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[0, 330], [210, 330]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[240, 640], [330, 680], [400, 700]]), w: 0.9, walk: 1, kind: 'street' },
  // Südwesten Richtung Bahnhof
  { pts: P([[0, 1150], [180, 1100]]), w: 0.9, walk: 1, kind: 'street' },
  { pts: P([[200, 1520], [330, 1560], [560, 1600], [700, 1600]]), w: 1.1, walk: 1, kind: 'street' },
  { pts: P([[240, 1200], [300, 1340], [330, 1560]]), w: 0.9, walk: 1, kind: 'street' },
  // Fritz-Behrens-Allee am Südrand der Eilenriede (nach OpenStreetMap-Ausschnitt), südlich davon das Zooviertel
  { pts: [[30, -248], [44.3, -237.4], [125.9, -176.4], [209, -120.6], [330, -50]], w: 1.4, walk: 1, kind: 'street' },
  // große Straße zwischen Oststadt und Bahnhof (gelbe Hauptstraße im OpenStreetMap-Ausschnitt)
  { pts: [[-208.8, 33.9], [-203.8, -90.3], [-176.4, -125.9], [-119, -164.4], [-62.9, -186.8], [-17.1, -215.5], [12.9, -250.9], [36.3, -303.1]], w: 1.7, walk: 1, kind: 'street' },
  // außerhalb der Vorlage (geschätzt): Straße an der Bahn im Westen, Brücke im Osten
  { pts: [[-150, -300], [-150, 0], [-132, 250], [-110, 540]], w: 1.1, walk: 1, kind: 'street' },
  { pts: [[300, 215], [300, 380], [305, 540]], w: 1.1, walk: 1, kind: 'street' },
];

// Wichtige Straßen mit Namen (für Minikarte und Navi-Anzeige). Verläufe aus dem Satellitenbild abgelesen
// (S: Bildpixel → Entwurf), Lister Meile, Podbielski- und Ferdinand-Wallbrecht-Straße aus der Linien-Vorlage.
const S = pts => pts.map(([px, py]) => [(px - 800) * 0.142, (352 - py) * 0.142]);
const STREETS = [
  { name: 'Lister Meile', pts: ROADS[0].pts.map(p => [...p]) },
  { name: 'Podbielskistraße', pts: ROADS[1].pts.map(p => [...p]) },
  { name: 'Ferdinand-Wallbrecht-Straße', pts: P([[515, 830], [455, 735], [380, 610], [300, 470], [200, 270]]) },
  { name: 'Bödekerstraße', pts: S([[820, 380], [890, 600], [960, 800], [1000, 950]]) },
  { name: 'Hohenzollernstraße', pts: S([[1010, 400], [1070, 560], [1140, 730]]) },
  { name: 'Wedekindstraße', pts: S([[690, 830], [850, 800], [1000, 780]]) },
  { name: 'Celler Straße', pts: S([[300, 890], [480, 850], [690, 830]]) },
  { name: 'Rambergstraße', pts: S([[632, 850], [632, 1120]]) },
  { name: 'Große Pfahlstraße', pts: S([[420, 1300], [700, 1240]]) },
  { name: 'Sedanstraße', pts: S([[590, 1480], [612, 1638]]) },
  { name: 'Eichstraße', pts: S([[778, 1520], [800, 1638]]) },
  { name: 'Fritz-Behrens-Allee', pts: [[44.3, -237.4], [125.9, -176.4], [209, -120.6]] },
];

// Stadtwald (Eilenriede): grüne Fläche rechts in der Vorlage, nach Osten und Süden fortgesetzt
// Südrand an der Fritz-Behrens-Allee (OpenStreetMap-Ausschnitt), nicht mehr bis weit in den Süden
const FOREST = [...P([[610, 880], [640, 780], [760, 700], [924, 620]]), [230, 140], [330, 205], [700, 380], [700, -40], [330, -55],
  [209, -117], [125.9, -173], [44.3, -234], ...P([[690, 1520], [715, 1390], [760, 1160], [760, 1060], [640, 1000]])];
const FOREST_PATHS = [
  P([[650, 850], [760, 900], [850, 1000], [924, 1100]]),
  P([[780, 1000], [800, 1200], [870, 1350], [924, 1400]]),
  [[60, -150], [120, -200], [200, -260], [300, -240]],
  [[150, 60], [200, 0], [260, -80], [320, -100]],
];
const PARKS = [
  { pts: P([[430, 330], [500, 330], [500, 470], [430, 470]]) },     // Grün an der Nordstraße
  { pts: P([[0, 340], [210, 340], [210, 410], [0, 410]]) },         // Spielpark im Nordwesten
  { pts: P([[110, 1010], [230, 1010], [230, 1095], [110, 1095]]) }, // Sportplatz der Schule
  { pts: P([[280, 1400], [340, 1400], [340, 1460], [280, 1460]]), pond: P([[310, 1430]])[0] },
];

// Gleise nach dem OpenStreetMap-Ausschnitt: Strecke nach Norden und die breite Hauptstrecke,
// die schräg von Nordwesten durch den Hauptbahnhof nach Südosten läuft
const RAIL = [[-215, 560], [-212, 200], [-209, 34], [-211, -31], [-218, -75], [-198, -128]];
const RAIL2 = [[-300, 10], [-235.6, -65.8], [-197.9, -127.7], [-154.8, -189.1], [-113.1, -234.4], [-83.9, -259], [-38.6, -282.3],
  [28.2, -303.8], [110.7, -318.6], [225.7, -319.7], [420, -322]];
const STATION = { x0: -122, z0: -261, w: 52, d: 18 };       // Hauptbahnhof (Kacheln)
const RASCHPLATZ = { x0: -124, x1: -70, z0: -243, z1: -229 };   // Platz hinter dem Bahnhof, dort beginnt die Lister Meile
const ERNST_AUGUST_PLATZ = { x0: -126, x1: -66, z0: -284, z1: -261 };  // Bahnhofsvorplatz vor der Hauptfassade
const REITER = [-96, -272];                                        // Ernst-August-Denkmal ("unterm Schwanz")
// Lister Platz: Falke-Standuhr an der Ecke Bödeker-/Podbielskistraße, Bushaltestelle an der Podbielskistraße
const FALKE_UHR = [6.5, -3], BUS_STOP = [4, 5.5];
const TOWER = { gx: 124, gz: 76 };                           // Lister Turm (am Waldrand an der Allee)
const LP_PLAZA = 5;
const canalZ = gx => 472 - gx * 0.06 - Math.sin(gx / 70) * 5;      // (schon gespiegelt)

// ---- Spiegeln (siehe oben): alle Vorlagen-Punkte x → −x
{
  const flip = pts => { for (const p of pts) p[0] = -p[0]; };
  for (const r of ROADS) flip(r.pts);
  for (const st of STREETS) flip(st.pts);
  flip(FOREST); FOREST_PATHS.forEach(flip); flip(RAIL); flip(RAIL2);
  for (const pk of PARKS) { flip(pk.pts); if (pk.pond) pk.pond[0] = -pk.pond[0]; }
  for (const l of LANDMARKS) l.x = -l.x;
  STATION.x0 = -(STATION.x0 + STATION.w);
  [RASCHPLATZ.x0, RASCHPLATZ.x1] = [-RASCHPLATZ.x1, -RASCHPLATZ.x0];
  [ERNST_AUGUST_PLATZ.x0, ERNST_AUGUST_PLATZ.x1] = [-ERNST_AUGUST_PLATZ.x1, -ERNST_AUGUST_PLATZ.x0];
  for (const pt of [REITER, FALKE_UHR, BUS_STOP]) pt[0] = -pt[0];
  TOWER.gx = -(TOWER.gx + 3);
}

export const STREET_NAMES = STREETS;
// Name der Straße an einer Weltposition (Meter), wenn man nah genug dran ist
export function streetAt(x, z) {
  let best = null, bd = 2.6;
  for (const st of STREETS) { const d = lineDist(st.pts, x / TILE, z / TILE); if (d < bd) { bd = d; best = st.name; } }
  return best;
}

// Kachelkarte aus dem Satellitenbild (Spielkoordinaten → Entwurf: x gespiegelt)
function gridAt(x, z) {
  const i = Math.floor(-x) - LIST_GRID.x0, j = LIST_GRID.z1 - Math.floor(z);
  if (i < 0 || i >= LIST_GRID.w || j < 0 || j >= LIST_GRID.rows.length) return null;
  return LIST_GRID.rows[j][i];
}

function pointInPoly(pts, x, z) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const inForest = (x, z) => pointInPoly(FOREST, x, z);
const inFactory = (x, z) => x < -240 && x > -420 && z > 200 && z < 300;
const inModern = (x, z) => x < -100 && x > -260 && z > 410 && z < canalZ(x) - 7;
const inStation = (x, z) => x >= STATION.x0 && x < STATION.x0 + STATION.w && z >= STATION.z0 && z < STATION.z0 + STATION.d;

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
function lineDist(pts, x, z) {
  let d = Infinity;
  for (let k = 0; k < pts.length - 1; k++) d = Math.min(d, segDist(x, z, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]));
  return d;
}
// Begrenzungsrahmen je Straße (um pro Chunk nur die nahen Straßen zu prüfen)
for (const r of ROADS) {
  r.box = [Math.min(...r.pts.map(p => p[0])), Math.max(...r.pts.map(p => p[0])), Math.min(...r.pts.map(p => p[1])), Math.max(...r.pts.map(p => p[1]))];
}
let nearRoads = ROADS;

// Zone eines Punktes (bestimmt Bebauung)
function zoneOf(x, z) {
  if (z > canalZ(x) + 7) return 'gardens';
  if (inForest(x, z)) return 'forest';
  if (inFactory(x, z)) return 'factory';
  if (inModern(x, z)) return 'modern';
  if (z > 240) return 'villa';                          // Norden: Einfamilienhäuser
  return 'core';
}

// Kachel-Klassifizierung (rein, ohne Zufall) → { type, biome, zone, road }
function classify(gx, gz) {
  const x = gx + 0.5, z = gz + 0.5;
  const g = gridAt(x, z);
  if (g && g !== '?') return classifyGrid(x, z, g);
  // 1. Straßen aus der Vorlage (auch über Kanal und Gleise – Brücken/Übergänge)
  let minD = Infinity;
  for (const r of nearRoads) {
    const d = lineDist(r.pts, x, z);
    if (d < r.w) return { type: r.kind === 'ped' ? T.PLAZA : T.ROAD, biome: BIOME.CITY, road: r.kind };
    if (d < r.w + r.walk) return { type: T.WALK, biome: BIOME.CITY, road: 'walk', main: r.kind };
    if (d < minD) minD = d;
  }
  // 2a. Ernst-August-Platz vor dem Hauptbahnhof und Raschplatz dahinter
  if (x >= ERNST_AUGUST_PLATZ.x0 && x < ERNST_AUGUST_PLATZ.x1 && z >= ERNST_AUGUST_PLATZ.z0 && z < ERNST_AUGUST_PLATZ.z1) return { type: T.PLAZA, biome: BIOME.CITY, road: 'plaza' };
  if (x >= RASCHPLATZ.x0 && x < RASCHPLATZ.x1 && z >= RASCHPLATZ.z0 && z < RASCHPLATZ.z1) return { type: T.PLAZA, biome: BIOME.CITY, road: 'plaza' };
  // 2. Lister Platz (kleiner gepflasterter Platz an der Kreuzung)
  const lp = Math.hypot(x, z);
  if (lp < LP_PLAZA) return { type: T.PLAZA, biome: BIOME.CITY, road: 'plaza' };
  // 3. Kanal mit Leinpfad
  const cz = canalZ(x);
  if (Math.abs(z - cz) < 5) return { type: T.WATER, biome: BIOME.CITY };
  if (Math.abs(z - cz) < 6.6) return { type: T.WALK, biome: BIOME.CITY, road: 'towpath' };
  // 4. Bahnlinien und Hauptbahnhof
  if (lineDist(RAIL, x, z) < 2.2 || lineDist(RAIL2, x, z) < 3.4) return { type: T.RAIL, biome: BIOME.CITY, rail: true };
  if (inStation(x, z)) return { type: T.LOT, biome: BIOME.CITY, zone: 'station' };
  // 5. Stadtwald mit Wegen
  if (inForest(x, z)) {
    for (const p of FOREST_PATHS) if (lineDist(p, x, z) < 0.9) return { type: T.WALK, biome: BIOME.FOREST, road: 'path', zone: 'forest' };
    return { type: T.GRASS, biome: BIOME.FOREST, zone: 'forest' };
  }
  // 6. Grünflächen aus der Vorlage
  for (const pk of PARKS) {
    if (pointInPoly(pk.pts, x, z)) {
      if (pk.pond && Math.hypot(x - pk.pond[0], z - pk.pond[1]) < 4) return { type: T.WATER, biome: BIOME.CITY, zone: 'park' };
      return { type: T.GRASS, biome: BIOME.CITY, zone: 'park' };
    }
  }
  const zone = zoneOf(x, z);
  // 7. Kleingärten jenseits des Kanals: Wegeraster
  if (zone === 'gardens') {
    if (((gx % 12) + 12) % 12 === 0 || ((gz % 10) + 10) % 10 === 0) return { type: T.WALK, biome: BIOME.CITY, road: 'path', zone };
    return { type: T.GRASS, biome: BIOME.CITY, zone };
  }
  // 8. Nur wo die Vorlage keine Straßen hat (weit weg von allen): ergänzendes Raster
  if (minD > 11) {
    const gzOff = ((gz - 7) % 25 + 25) % 25, gxOff = ((gx - 11) % 28 + 28) % 28;
    if (gxOff < 2 || gzOff < 2) return { type: T.ROAD, biome: BIOME.CITY, road: 'side', zone };
    if (gxOff === 2 || gxOff === 27 || gzOff === 2 || gzOff === 24) return { type: T.WALK, biome: BIOME.CITY, road: 'walk', zone };
  }
  return { type: T.LOT, biome: BIOME.CITY, zone };     // Bauland (wird Gebäude oder Hof)
}

// Kerngebiet: Fußgängerzone und Allee aus der Linien-Vorlage (sie prägen den Ort), sonst die Kachelkarte
function classifyGrid(x, z, g) {
  for (const r of nearRoads) {
    if (r.kind !== 'ped' && r.kind !== 'avenue') continue;
    const d = lineDist(r.pts, x, z);
    if (d < r.w) return { type: r.kind === 'ped' ? T.PLAZA : T.ROAD, biome: BIOME.CITY, road: r.kind };
    if (d < r.w + r.walk) return { type: T.WALK, biome: BIOME.CITY, road: 'walk', main: r.kind };
  }
  if (Math.hypot(x, z) < LP_PLAZA) return { type: T.PLAZA, biome: BIOME.CITY, road: 'plaza' };
  if (g === 'r') return { type: T.ROAD, biome: BIOME.CITY, road: 'side' };
  if (inForest(x, z)) return { type: T.GRASS, biome: BIOME.FOREST, zone: 'forest' };
  if (g === 'g') return { type: T.GRASS, biome: BIOME.CITY, zone: 'park' };
  // Bebauung; direkt an der Fahrbahn ein Gehweg
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (gridAt(x + dx, z + dz) === 'r') return { type: T.WALK, biome: BIOME.CITY, road: 'walk' };
  return { type: T.LOT, biome: BIOME.CITY, zone: zoneOf(x, z) };
}

// Gründerzeit-Putzfassaden in hellen, warmen Tönen (Creme, Sand, Ocker, Lachs, Hellgrau, Altrosa)
const FACADES = [0xefe3c4, 0xe2cfa4, 0xd9b06a, 0xe0a88a, 0xf2efe8, 0xc8d0d4, 0xf0dc9a, 0xe3b8a8];
// Klinker / Backstein (in Oststadt und List typisch: Backsteinbauten mit hellen Fensterfaschen)
const BRICKS = [0xa8503a, 0x9c4630, 0xb35a40, 0x8f3f2c];
// Farben parkender Autos (wie auf deutschen Straßen: viel Silber, Schwarz, Weiß, Grau, dazu ein paar Farbtupfer)
const PARKED = [0xc9ced6, 0x2a2d34, 0xf2f2ee, 0x6b717c, 0x1f3a6b, 0xb02a2a, 0x8a9096, 0x2f5d3a, 0xd8d2c0];
// Stadtbahn-Zugänge (U) an den echten Stationen: Lister Platz und Lister Meile (Entwurfskoordinaten → Spiel: x gespiegelt)
const U_SIGNS = [[8, -6], [-7, 6], [-46.5, -104.5], [-51.5, -109.5]];
const VILLA = [0xf2efe6, 0xe8d9b8, 0xd6e2e6, 0xf0d8c8];

export function hannoverStart() {
  // am Hauptbahnhof: auf dem Ernst-August-Platz vor der Hauptfassade, Blick am Reiterstandbild vorbei die Fassade entlang
  const x = REITER[0] + 9, z = STATION.z0 - 6.5;          // gut 25 m vor der Fassade (Platz für die Menü-Kamera)
  return { x: x * TILE, z: z * TILE, yaw: Math.atan2(REITER[0] - x, 0.0001) };
}

export function generateHannoverChunk(seed, cx, cz) {
  const N = CHUNK * CHUNK, M = 4, E = CHUNK + 2 * M;        // erweitertes Feld für Abstände
  const ox = cx * CHUNK, oz = cz * CHUNK;
  const rand = mulberry32(hash(seed ^ 0x4a4e, cx, cz));
  const at = (i, j) => j * CHUNK + i;

  // Nur Straßen in der Nähe dieses Chunks prüfen (spart Rechenzeit)
  const pad = M + 16;
  nearRoads = ROADS.filter(r => r.box[0] - pad < ox + CHUNK && r.box[1] + pad > ox && r.box[2] - pad < oz + CHUNK && r.box[3] + pad > oz);
  // Klassifizierung inkl. Rand (für "Abstand zur Straße")
  const ext = new Array(E * E);
  for (let j = 0; j < E; j++) for (let i = 0; i < E; i++) ext[j * E + i] = classify(ox + i - M, oz + j - M);
  const roadish = c => c.type === T.ROAD || c.type === T.WALK || c.type === T.PLAZA;
  // Abstand jeder Bauland-Kachel zur nächsten Straße (Schachbrett-Distanz, max. M)
  const nearRoad = (i, j) => {
    for (let r = 1; r <= M; r++) {
      for (let a = -r; a <= r; a++) for (const [di, dj] of [[a, -r], [a, r], [-r, a], [r, a]]) {
        const c = ext[(j + M + dj) * E + (i + M + di)];
        if (c && roadish(c)) return r;
      }
    }
    return M + 1;
  };

  const tiles = new Uint8Array(N), tileBiome = new Uint8Array(N), tileBiome2 = new Uint8Array(N), tileMix = new Float32Array(N);
  const solidAt = new Int16Array(N).fill(-1);
  const solids = [], buildings = [], trees = [], props = [], decor = [], coins = [];
  const zones = new Array(N), dist = new Uint8Array(N), cls = new Array(N);
  const ped = new Uint8Array(N);                    // Fußgängerzone (rotes Pflaster, keine Autos)

  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = ext[(j + M) * E + (i + M)];
    cls[k] = c;
    if (c.road === 'ped') ped[k] = 1;
    tiles[k] = c.type === T.LOT ? T.GRASS : c.type;      // Bauland ohne Haus wird Hof/Garten
    tileBiome[k] = tileBiome2[k] = c.biome;
    zones[k] = c.zone ?? zoneOf(ox + i + 0.5, oz + j + 0.5);
    dist[k] = c.type === T.LOT ? nearRoad(i, j) : 0;
  }

  const start = hannoverStart();
  const nearStart = (x, z) => Math.hypot(x - start.x, z - start.z) < 24;   // frei für die Garagen-Kamera, der Platz ist ohnehin offen
  const addSolid = (minX, maxX, minZ, maxZ, kind) => { solids.push({ minX, maxX, minZ, maxZ, kind }); return solids.length - 1; };

  // ---------------------------------------------------------------- Tankstelle (ab und zu an einer Straße)
  const stations = [];
  const srand = mulberry32(hash(seed ^ 0x7a5c, cx, cz));
  srand();                                                   // erster Wurf = stationAllowed
  if (stationAllowed(seed, cx, cz, 0.17)) {
    const inC = (i, j) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK;
    const st = placeStation({ ox, oz, rand: srand, solids, solidAt, buildings, id: `${cx},${cz}`,
      ok: (i, j) => inC(i, j) && cls[at(i, j)].type === T.LOT && (zones[at(i, j)] === 'core' || zones[at(i, j)] === 'villa') && solidAt[at(i, j)] < 0
        && !nearStart((ox + i) * TILE, (oz + j) * TILE),
      road: (i, j) => inC(i, j) && (tiles[at(i, j)] === T.ROAD || tiles[at(i, j)] === T.WALK) && !ped[at(i, j)],
      mark: (i, j) => { tiles[at(i, j)] = T.PLAZA; cls[at(i, j)] = { ...cls[at(i, j)], type: T.PLAZA, road: 'station' }; } });
    if (st) stations.push(st);
  }

  // ---------------------------------------------------------------- Gebäude
  const cand = (i, j, zone) => i >= 0 && j >= 0 && i < CHUNK && j < CHUNK && cls[at(i, j)].type === T.LOT &&
    solidAt[at(i, j)] < 0 && zones[at(i, j)] === zone && dist[at(i, j)] <= (zone === 'factory' ? 4 : 3);
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), zone = zones[k];
    if (cls[k].type !== T.LOT || solidAt[k] >= 0 || dist[k] > 3 + (zone === 'factory')) continue;
    const x0 = (ox + i) * TILE, z0 = (oz + j) * TILE;
    if (nearStart(x0, z0)) continue;
    let style, maxW = 3, floors = 1;
    // Traufhöhe je Häuserblock gleich (geschlossene Blockrand-Bebauung), nur leicht schwankend
    const blockFloors = 4 + (hash(seed ^ 0x51, Math.floor((ox + i) / 9), Math.floor((oz + j) / 9)) % 2);
    if (zone === 'core') { style = 'altbau'; maxW = 4; floors = blockFloors; }
    else if (zone === 'villa') { if (rand() < 0.45) continue; style = 'villa'; maxW = 2; floors = 2; }
    else if (zone === 'factory') { style = 'factory'; maxW = 4; floors = 3; }
    else if (zone === 'modern') { style = 'modern'; floors = 5 + (rand() < 0.5 ? 1 : 0); }
    else if (zone === 'gardens') { if (rand() > 0.16) continue; style = 'gardenhut'; maxW = 1; }
    else continue;
    // möglichst große Rechtecke aus passenden Kacheln (geschlossene Fassaden)
    let w = 1, d = 1;
    while (w < maxW && cand(i + w, j, zone)) w++;
    outer: while (d < maxW) { for (let a = 0; a < w; a++) if (!cand(i + a, j + d, zone)) break outer; d++; }
    // nichts in den Startbereich bauen (dort kreist die Menü-Kamera)
    { const qx = Math.max(x0, Math.min(start.x, x0 + w * TILE)), qz = Math.max(z0, Math.min(start.z, z0 + d * TILE));
      if (Math.hypot(qx - start.x, qz - start.z) < 22) continue; }
    // Straßenseite: die Seite mit den meisten Gehweg-/Straßenkacheln davor (0 = +z, 1 = −z, 2 = +x, 3 = −x)
    const outside = (a, c) => ext[(c + M) * E + (a + M)];
    const sides = [[0, d, w, 1, 0], [0, -1, w, 1, 1], [w, 0, 1, d, 2], [-1, 0, 1, d, 3]];
    let front = 0, best = -1, shop = false;
    for (const [sa, sc, sw, sd, id] of sides) {
      let n = 0, shopHere = false;
      for (let a = 0; a < sw; a++) for (let c = 0; c < sd; c++) {
        const o = outside(i + sa + a, j + sc + c);
        if (!o) continue;
        if (roadish(o)) n++;
        if (o.road === 'ped' || o.main === 'ped' || o.main === 'avenue' || o.road === 'plaza') shopHere = true;
      }
      if (n > best) { best = n; front = id; shop = shopHere; }
    }
    const brick = style === 'altbau' && rand() < 0.34;
    const palette = style === 'villa' ? VILLA : brick ? BRICKS : FACADES;
    const bd = { x0, z0, w: w * TILE, d: d * TILE, floors, style, color: palette[Math.floor(rand() * palette.length)], roof: rand(), side: front,
      front, shop: style === 'altbau' && shop, brick, seed: rand() };
    const id = addSolid(x0 + 0.2, x0 + bd.w - 0.2, z0 + 0.2, z0 + bd.d - 0.2, 'building');
    buildings.push(bd);
    for (let a = i; a < i + w; a++) for (let c = j; c < j + d; c++) { tiles[at(a, c)] = T.LOT; solidAt[at(a, c)] = id; }
  }

  // Besondere Gebäude: Lister Turm und Hauptbahnhof (in Chunk-Stücke geschnitten, damit sie über Grenzen passen)
  const placeSpecial = (gx0, gz0, w, d, style, color) => {
    const i0 = Math.max(gx0, ox), i1 = Math.min(gx0 + w, ox + CHUNK), j0 = Math.max(gz0, oz), j1 = Math.min(gz0 + d, oz + CHUNK);
    if (i0 >= i1 || j0 >= j1) return;
    const x0 = i0 * TILE, z0 = j0 * TILE;
    const id = addSolid(x0 + 0.2, i1 * TILE - 0.2, z0 + 0.2, j1 * TILE - 0.2, 'building');
    buildings.push({ x0, z0, w: (i1 - i0) * TILE, d: (j1 - j0) * TILE, floors: 2, style, color, roof: 0.5, side: 0, seed: 0.5,
      part: { left: i0 === gx0, right: i1 === gx0 + w, front: j0 === gz0, back: j1 === gz0 + d, mid: (gx0 + w / 2) * TILE,
        full: { x0: gx0 * TILE, z0: gz0 * TILE, w: w * TILE, d: d * TILE } } });
    if (style === 'station' && j0 === gz0) solids[id].minZ -= 3.5;    // Mittelbau und Eckpavillons springen vor
    for (let a = i0; a < i1; a++) for (let c = j0; c < j1; c++) { tiles[at(a - ox, c - oz)] = T.LOT; solidAt[at(a - ox, c - oz)] = id; }
  };
  placeSpecial(TOWER.gx, TOWER.gz, 3, 3, 'tower', 0xb5583e);
  placeSpecial(STATION.x0, STATION.z0, STATION.w, STATION.d, 'station', 0xd8c9a8);

  // ---------------------------------------------------------------- Bäume, Kleinteile, Deko, Münzen
  const walkSide = (i, j) => {                       // Richtung zum Gehweg (Bordstein) neben einer Fahrbahn-Kachel
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = ext[(j + M + dj) * E + (i + M + di)];
      if (c && c.type === T.WALK) return [di, dj];
    }
    return null;
  };
  const freeSpot = (px, pz) => {
    const gx0 = Math.floor(px), gz0 = Math.floor(pz);
    if (gx0 < ox || gx0 >= ox + CHUNK || gz0 < oz || gz0 >= oz + CHUNK) return null;
    for (let r = 0; r <= 3; r++) for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) {
      const i = gx0 - ox + a, j = gz0 - oz + c;
      if (i < 0 || j < 0 || i >= CHUNK || j >= CHUNK) continue;
      const t = tiles[at(i, j)];
      if ((t === T.PLAZA || t === T.WALK) && solidAt[at(i, j)] < 0) return [i, j];
    }
    return null;
  };
  // Ernst-August-Denkmal: Reiterstandbild auf Granitsockel (fest)
  { const sp = freeSpot(REITER[0], REITER[1]);
    if (sp) { const x = (ox + sp[0] + 0.5) * TILE, z = (oz + sp[1] + 0.5) * TILE;
      solidAt[at(sp[0], sp[1])] = addSolid(x - 1.9, x + 1.9, z - 2.0, z + 2.0, 'monument');
      trees.push({ x, z, kind: 'reiter', size: 1, rot: 0 }); } }
  // Falke-Standuhr am Lister Platz (fest, schmal)
  { const sp = freeSpot(FALKE_UHR[0], FALKE_UHR[1]);
    if (sp) { const x = (ox + sp[0] + 0.5) * TILE, z = (oz + sp[1] + 0.5) * TILE;
      solidAt[at(sp[0], sp[1])] = addSolid(x - 0.45, x + 0.45, z - 0.45, z + 0.45, 'clock');
      trees.push({ x, z, kind: 'falkeuhr', size: 1, rot: 0 }); } }
  // Bushaltestelle mit Wartehäuschen an der Podbielskistraße
  { const sp = freeSpot(BUS_STOP[0], BUS_STOP[1]);
    if (sp) props.push({ kind: 'busstop', x: (ox + sp[0] + 0.5) * TILE, z: (oz + sp[1] + 0.5) * TILE, yaw: 0.6, id: `${cx},${cz},b${props.length}` }); }
  for (const [ux, uz] of U_SIGNS) {
    // gespiegelt; auf die nächste freie Pflaster-/Gehweg-Kachel setzen (nicht in ein Haus)
    const gx0 = Math.floor(-ux), gz0 = Math.floor(uz);
    if (gx0 < ox || gx0 >= ox + CHUNK || gz0 < oz || gz0 >= oz + CHUNK) continue;
    let spot = null;
    for (let r = 0; r <= 3 && !spot; r++) for (let a = -r; a <= r && !spot; a++) for (let c = -r; c <= r && !spot; c++) {
      const i = gx0 - ox + a, j = gz0 - oz + c;
      if (i < 0 || j < 0 || i >= CHUNK || j >= CHUNK) continue;
      const t = tiles[at(i, j)];
      if ((t === T.PLAZA || t === T.WALK) && solidAt[at(i, j)] < 0) spot = [ox + i + 0.5, oz + j + 0.5];
    }
    if (spot) props.push({ kind: 'usign', x: spot[0] * TILE, z: spot[1] * TILE, yaw: 0.8, id: `${cx},${cz},u${props.length}` });
  }
  const roadSide = (i, j) => {
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = ext[(j + M + dj) * E + (i + M + di)];
      if (c && (c.type === T.ROAD)) return [di, dj];
    }
    return null;
  };
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const k = at(i, j), c = cls[k], t = tiles[k];
    if (solidAt[k] >= 0) continue;
    const x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE;
    if (nearStart(x, z)) continue;
    const jx = () => (rand() - 0.5) * 2;
    const tree = (kind, chance) => {
      if (rand() > chance) return false;
      const tx = x + jx() * 0.6, tz = z + jx() * 0.6, r = kind === 'beech' ? 0.6 : 0.5;
      solidAt[k] = addSolid(tx - r, tx + r, tz - r, tz + r, kind);
      trees.push({ x: tx, z: tz, kind, size: 0.85 + rand() * 0.4, rot: rand() });
      return true;
    };
    if (c.biome === BIOME.FOREST && t === T.GRASS) { tree(rand() < 0.75 ? 'beech' : 'oak', 0.55); continue; }
    if (t === T.GRASS && c.type === T.LOT) { tree('linden', zones[k] === 'villa' ? 0.25 : 0.18); continue; }        // Höfe/Gärten
    if (t === T.GRASS && c.zone === 'park') {
      if (!tree('linden', 0.22) && rand() < 0.3) decor.push({ kind: 'flowers', x: x + jx(), z: z + jx(), c: rand() });
      continue;
    }
    if (t === T.GRASS && c.zone === 'gardens') { if (rand() < 0.4) decor.push({ kind: 'flowers', x: x + jx(), z: z + jx(), c: rand() }); continue; }
    // Allee- und Fußgängerzonen-Bäume
    if (t === T.WALK && (c.main === 'avenue' || c.main === 'ped') && ((ox + i) + (oz + j)) % 4 === 0) { tree('linden', 0.9); continue; }
    if (t === T.PLAZA && c.road === 'ped' && ((ox + i) * 3 + (oz + j)) % 11 === 0) { tree('linden', 0.9); continue; }
    // Laternen, Bänke, Mülleimer
    // Wohnstraßen (Kerngebiet): Straßenbäume auf dem Gehweg, parkende Autos am Fahrbahnrand
    if (t === T.WALK && c.road === 'walk' && !c.main && gridAt(x, z) && ((ox + i) * 7 + (oz + j) * 3) % 5 === 0) { if (tree('linden', 0.75)) continue; }
    if (t === T.ROAD && c.road === 'side') {
      const curb = walkSide(i, j);
      if (curb && rand() < 0.42) {
        const along = curb[0] ? [0, 1] : [1, 0];                       // Straße verläuft quer zur Bordsteinrichtung
        const ahead = ext[(j + M + along[1]) * E + (i + M + along[0])], back = ext[(j + M - along[1]) * E + (i + M - along[0])];
        if (ahead?.type === T.ROAD && back?.type === T.ROAD) {        // nur auf geraden Stücken, nicht in Kreuzungen
          props.push({ kind: 'parked', x: x + curb[0] * 1.0, z: z + curb[1] * 1.0, yaw: Math.atan2(along[0], along[1]) + (rand() < 0.5 ? Math.PI : 0),
            tint: PARKED[Math.floor(rand() * PARKED.length)], id: `${cx},${cz},p${props.length}` });
          continue;
        }
      }
    }
    if (t === T.WALK) {
      const side = roadSide(i, j);
      const r = rand();
      if (side && r < 0.14) props.push({ kind: 'lamp', x: x + side[0] * 1.3, z: z + side[1] * 1.3, yaw: Math.atan2(side[0], side[1]), id: `${cx},${cz},p${props.length}` });
      else if (r < 0.03) props.push({ kind: 'trash', x, z, yaw: 0, id: `${cx},${cz},p${props.length}` });
    }
    if (ped[k]) {
      // Einfahrt in die Fußgängerzone: Poller zur Straße hin (Autos müssen draußen bleiben)
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const o = ext[(j + M + dj) * E + (i + M + di)];
        if (o?.type === T.ROAD) for (const f of [-0.33, 0.33]) props.push({ kind: 'bollard', x: x + di * 1.7 + (dj ? f * TILE : 0), z: z + dj * 1.7 + (di ? f * TILE : 0), yaw: 0, id: `${cx},${cz},p${props.length}` });
      }
      if (rand() < 0.045) props.push({ kind: 'planter', x: x + jx() * 0.5, z: z + jx() * 0.5, yaw: rand() < 0.5 ? 0 : Math.PI / 2, id: `${cx},${cz},p${props.length}` });
    }
    if (t === T.PLAZA && rand() < 0.05) props.push({ kind: 'bench', x: x + jx(), z: z + jx(), yaw: rand() * 6, id: `${cx},${cz},p${props.length}` });
    // Münzen
    if ((t === T.ROAD || t === T.PLAZA) && rand() < 0.022) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
    if (t === T.WALK && c.road === 'path' && rand() < 0.05) coins.push({ x, z, id: `${cx},${cz},${coins.length}` });
  }
  // Fahrbahnmarkierung (gestrichelt) auf den Hauptstraßen
  for (const r of ROADS) {
    if (r.kind === 'ped' || r.kind === 'forest') continue;
    for (let s = 0; s < r.pts.length - 1; s++) {
      const [ax, az] = r.pts[s], [bx, bz] = r.pts[s + 1];
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len * 2);
      for (let q = 0; q < n; q++) {
        if (q % 6 > 2) continue;
        const gx = ax + (bx - ax) * q / n, gz = az + (bz - az) * q / n;
        if (gx < ox || gx >= ox + CHUNK || gz < oz || gz >= oz + CHUNK) continue;
        if (tiles[at(Math.floor(gx - ox), Math.floor(gz - oz))] !== T.ROAD) continue;
        if (r.kind !== 'avenue' && gridAt(gx, gz)) continue;
        decor.push({ kind: r.kind === 'avenue' ? 'median' : 'dash', x: gx * TILE, z: gz * TILE, c: 0 });
      }
    }
  }
  // Gleise
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    if (tiles[at(i, j)] === T.RAIL) {
      const gx = ox + i + 0.5, gz = oz + j + 0.5;
      if (lineDist(RAIL, gx, gz) < 0.75) decor.push({ kind: 'rails', x: (ox + i) * TILE - 0.4, z: (oz + j) * TILE, c: 0 });
      else if (lineDist(RAIL2, gx, gz) < 0.75) {
        // Abschnitt der Hauptstrecke an dieser Stelle: eher Nord-Süd oder Ost-West?
        let bd = Infinity, horiz = false;
        for (let s2 = 0; s2 < RAIL2.length - 1; s2++) {
          const [ax, az] = RAIL2[s2], [bx, bz] = RAIL2[s2 + 1], d = segDist(gx, gz, ax, az, bx, bz);
          if (d < bd) { bd = d; horiz = Math.abs(bx - ax) > Math.abs(bz - az); }
        }
        decor.push(horiz ? { kind: 'railsX', x: (ox + i) * TILE, z: (oz + j) * TILE - 0.4, c: 0 } : { kind: 'rails', x: (ox + i) * TILE - 0.4, z: (oz + j) * TILE, c: 0 });
      }
    }
  }

  // Turbo-Streifen: ab und zu auf einem geraden Straßenstück
  const boosts = [];
  const brand = mulberry32(hash(seed ^ 0xb005, cx, cz));
  if (brand() < 0.2) {
    for (let tries = 0; tries < 12 && !boosts.length; tries++) {
      const i = 2 + Math.floor(brand() * 12), j = 2 + Math.floor(brand() * 12), k = at(i, j);
      if (tiles[k] !== T.ROAD || solidAt[k] >= 0) continue;
      const x = (ox + i + 0.5) * TILE, z = (oz + j + 0.5) * TILE;
      if (Math.hypot(x - start.x, z - start.z) < 40) continue;
      const rz = tiles[at(i, j - 1)] === T.ROAD && tiles[at(i, j + 1)] === T.ROAD, rx = tiles[at(i - 1, j)] === T.ROAD && tiles[at(i + 1, j)] === T.ROAD;
      if (rz === rx) continue;                       // nur auf geraden Stücken, nicht in Kreuzungen
      boosts.push({ x, z, yaw: rz ? 0 : Math.PI / 2 });
    }
  }

  return { cx, cz, biome: tileBiome[at(8, 8)], boosts, ped, stations, tiles, tileBiome, tileBiome2, tileMix, solidAt, solids, buildings, trees, props, decor, coins, vLines: [], hLines: [] };
}
