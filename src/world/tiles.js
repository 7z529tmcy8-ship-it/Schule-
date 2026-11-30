// Kacheltypen der Welt. Eine Kachel ist TILE × TILE Meter groß, ein Chunk CHUNK × CHUNK Kacheln.
export const TILE = 4;
export const CHUNK = 16;
export const CHUNK_M = TILE * CHUNK;   // 64 m

export const T = {
  GRASS: 0,      // Wiese (Stadt) bzw. Dschungelboden
  ROAD: 1,
  WALK: 2,       // Gehweg / Straßenrand
  LOT: 3,        // Grundstück unter einem Gebäude (fest)
  PLAZA: 4,      // gepflasterter Platz
  SAND: 5,
  SNOW: 6,
  ICE: 7,        // zugefrorener See: sehr rutschig
  WATER: 8,      // flaches Wasser: befahrbar, bremst stark
  RAIL: 9,       // Gleisbett (Schotter mit Schienen)
  CANYON: 10,    // Schlucht (Wüste): tief, nicht befahrbar – nur über Hängebrücken
  SEA: 11,       // tiefes Meer um die Insel: Grenze der Karte, nicht befahrbar
};

// Themenwelten (als Zahl pro Kachel gespeichert)
// CITY und FOREST gibt es nur auf der Stadtkarte (Hannover-List)
export const BIOME = { SAVANNA: 0, JUNGLE: 1, DESERT: 2, ICE: 3, PRAIRIE: 4, CITY: 5, FOREST: 6, CANYON: 7 };
export const BIOME_KEY = ['savanna', 'jungle', 'desert', 'ice', 'prairie', 'city', 'forest', 'canyon'];
export const BIOME_NAME = ['Savanne', 'Dschungel', 'Wüste', 'Eiswelt', 'Prärie', 'Stadt', 'Stadtwald', 'Canyonland'];

// Untergrund-Werte: grip = Haftung, drag = Bremswirkung, speedMul = Anteil vom Höchsttempo
export const GROUND = {
  [T.GRASS]: { grip: 0.8, drag: 5, speedMul: 0.82 },
  [T.ROAD]: { grip: 1, drag: 1, speedMul: 1 },
  [T.WALK]: { grip: 1, drag: 1.3, speedMul: 0.97 },
  [T.LOT]: { grip: 1, drag: 1, speedMul: 1 },
  [T.PLAZA]: { grip: 0.95, drag: 1.3, speedMul: 0.97 },
  [T.SAND]: { grip: 0.75, drag: 6, speedMul: 0.8 },
  [T.SNOW]: { grip: 0.6, drag: 4, speedMul: 0.85 },
  [T.ICE]: { grip: 0.25, drag: 0.5, speedMul: 1 },
  [T.WATER]: { grip: 0.6, drag: 4, speedMul: 0.6, water: true },
  [T.RAIL]: { grip: 0.8, drag: 4, speedMul: 0.8 },
  [T.CANYON]: { grip: 1, drag: 1, speedMul: 1 },
  [T.SEA]: { grip: 0.6, drag: 4, speedMul: 0.6, water: true },
};
// Sonderfälle je Welt
export const ICE_ROAD = { grip: 0.75, drag: 1, speedMul: 1 };              // Straßen in der Eiswelt sind glatt
export const JUNGLE_GROUND = { grip: 0.75, drag: 6, speedMul: 0.78 };     // dichter, matschiger Boden
export const PRAIRIE_GROUND = { grip: 0.85, drag: 2.5, speedMul: 0.92 };  // kurzes Gras: fast so schnell wie die Piste
export const CANYON_GROUND = { grip: 0.85, drag: 2.8, speedMul: 0.9 };    // harter, roter Felsboden

// Bodenfarben je Welt [Ton A, Ton B] (leichtes Schachbrett)
export const GROUND_COLOR = [
  // Savanne: goldenes Trockengras, rote Erdpisten
  {
    [T.ROAD]: [0xb06d44, 0xb06d44], [T.WALK]: [0xcdb262, 0xc6ab5a], [T.LOT]: [0xb88a5a, 0xb88a5a],
    [T.PLAZA]: [0xc9a46a, 0xc29d62], [T.GRASS]: [0xd8c068, 0xcfb75e], [T.WATER]: [0x4f8fb0, 0x4b89a9],
    [T.SAND]: [0xeed39a, 0xe8cb8e], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0],
  },
  // Dschungel: dunkle, matschige Pisten
  {
    [T.ROAD]: [0x7a5a3a, 0x7a5a3a], [T.WALK]: [0x5f7a34, 0x58732f], [T.LOT]: [0x7c6a4a, 0x7c6a4a],
    [T.PLAZA]: [0x9c9378, 0x948b70], [T.GRASS]: [0x3f8f3a, 0x3a8735], [T.WATER]: [0x36c0c2, 0x32b8ba],
    [T.SAND]: [0xf2dfa6, 0xecd79c], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0],
  },
  // Wüste
  {
    [T.ROAD]: [0xc4945c, 0xc4945c], [T.WALK]: [0xd8bd88, 0xd2b680], [T.LOT]: [0xc9a46e, 0xc9a46e],
    [T.PLAZA]: [0xe0c896, 0xd9c08e], [T.GRASS]: [0x9bbf5a, 0x93b752], [T.WATER]: [0x2fa3c9, 0x2c9cc1],
    [T.SAND]: [0xf0d49a, 0xebcd90], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0],
  },
  // Eiswelt: festgefahrene Schneepiste
  {
    [T.ROAD]: [0xb8c6d3, 0xb8c6d3], [T.WALK]: [0xdfe6ec, 0xd8e0e7], [T.LOT]: [0xcfd9e2, 0xcfd9e2],
    [T.PLAZA]: [0xe6edf3, 0xdee7ee], [T.GRASS]: [0xe9f1f6, 0xe2ebf1], [T.WATER]: [0x2f6fa8, 0x2c69a0],
    [T.SAND]: [0xeed39a, 0xe8cb8e], [T.SNOW]: [0xf6fafc, 0xedf3f7], [T.ICE]: [0xa9dcf2, 0x9fd5ee],
  },
  // Prärie: grün-goldenes Grasland, helle Erdpisten
  {
    [T.ROAD]: [0x9c7a50, 0x9c7a50], [T.WALK]: [0xb4b86e, 0xadb166], [T.LOT]: [0x9a8a64, 0x9a8a64],
    [T.PLAZA]: [0xb8a878, 0xb0a070], [T.GRASS]: [0xa9c46a, 0xa1bc62], [T.WATER]: [0x4f9fc9, 0x4b98c1],
    [T.SAND]: [0xd9c48a, 0xd2bd82], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0],
  },
  // Stadt (Hannover-List): Asphalt, helle Gehwege, Pflaster in der Fußgängerzone, Parkrasen
  {
    [T.ROAD]: [0x585e6b, 0x585e6b], [T.WALK]: [0xc9c5bb, 0xc2beb3], [T.LOT]: [0x9e9a90, 0x9e9a90],
    [T.PLAZA]: [0xd6c9ad, 0xcfc2a5], [T.GRASS]: [0x7fbf5c, 0x78b755], [T.WATER]: [0x4f8fb8, 0x4b89b0],
    [T.SAND]: [0xe2d3a8, 0xdccca0], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x8a8580, 0x837e79],
  },
  // Stadtwald (Eilenriede): dunkler Waldboden, sandige Wege
  {
    [T.ROAD]: [0x585e6b, 0x585e6b], [T.WALK]: [0xb59a6a, 0xad9262], [T.LOT]: [0x9e9a90, 0x9e9a90],
    [T.PLAZA]: [0xc4b48e, 0xbcac86], [T.GRASS]: [0x4c7a38, 0x477334], [T.WATER]: [0x3f7fa0, 0x3b7898],
    [T.SAND]: [0xd8c48a, 0xd2bd82], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x8a8580, 0x837e79],
  },
];

// Canyonland: rostroter Felsboden, ockerfarbene Pisten, hellere Wege
GROUND_COLOR[BIOME.CANYON] = {
  [T.ROAD]: [0x5f5a56, 0x5f5a56], [T.WALK]: [0xddb68a, 0xd8b085], [T.LOT]: [0xb06a44, 0xb06a44],   // Asphalt-Highway, heller Seitenstreifen
  [T.PLAZA]: [0xd8a878, 0xd2a170], [T.GRASS]: [0xbf6a40, 0xb8633a], [T.WATER]: [0x3f8fa8, 0x3b89a1],
  [T.SAND]: [0xc4693d, 0xbd6237], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x8a8580, 0x837e79],
};
// Tiefes Meer (nur Inselwelt), für alle Welten gleich
for (const g of GROUND_COLOR) g[T.SEA] = [0x1f63a4, 0x1d5e9c];

// Himmel, Nebel und Licht je Welt (wird beim Fahren weich überblendet)
export const ATMOSPHERE = [
  { sky: 0xeedb9c, sun: 0xffe6b8, sunI: 2.0, hemiSky: 0xfff3d0, hemiGround: 0x9a7a40, hemiI: 1.15, fogNear: 130, fogFar: 260 },  // Savanne
  { sky: 0x8fcfa8, sun: 0xfff6c8, sunI: 1.6, hemiSky: 0xd8ffe0, hemiGround: 0x3f5a2a, hemiI: 1.2, fogNear: 105, fogFar: 230 },   // Dschungel
  { sky: 0xf7c98c, sun: 0xffdca0, sunI: 2.2, hemiSky: 0xfff0d6, hemiGround: 0xb08850, hemiI: 1.1, fogNear: 125, fogFar: 260 },   // Wüste
  { sky: 0xcfe4f2, sun: 0xf2f7ff, sunI: 1.7, hemiSky: 0xf2f8ff, hemiGround: 0x8aa0b4, hemiI: 1.3, fogNear: 100, fogFar: 230 },   // Eiswelt
  { sky: 0x9fd2f2, sun: 0xfff6e0, sunI: 2.0, hemiSky: 0xe6f6ff, hemiGround: 0x7a8a4a, hemiI: 1.15, fogNear: 140, fogFar: 280 },  // Prärie
  { sky: 0xa8cfe8, sun: 0xfff2dc, sunI: 1.9, hemiSky: 0xe8f2ff, hemiGround: 0x8a8478, hemiI: 1.15, fogNear: 130, fogFar: 260 },  // Stadt
  { sky: 0x9cc9b0, sun: 0xfff2d0, sunI: 1.6, hemiSky: 0xdff5e6, hemiGround: 0x3f5a2a, hemiI: 1.2, fogNear: 100, fogFar: 230 },   // Stadtwald
  { sky: 0xf2b98a, sun: 0xffd6a0, sunI: 2.2, hemiSky: 0xffe6cc, hemiGround: 0x9a4a28, hemiI: 1.1, fogNear: 120, fogFar: 250 },   // Canyonland
];
