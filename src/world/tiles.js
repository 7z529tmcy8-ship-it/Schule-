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
  WATER: 8,      // Spieler versinkt!
};

// Themenwelten (als Zahl pro Kachel gespeichert)
export const BIOME = { CITY: 0, JUNGLE: 1, DESERT: 2, ICE: 3 };
export const BIOME_KEY = ['city', 'jungle', 'desert', 'ice'];
export const BIOME_NAME = ['Stadt', 'Dschungel', 'Wüste', 'Eiswelt'];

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
  [T.WATER]: { grip: 0.5, drag: 8, speedMul: 0.5 },
};
// Sonderfälle je Welt
export const ICE_ROAD = { grip: 0.75, drag: 1, speedMul: 1 };              // Straßen in der Eiswelt sind glatt
export const JUNGLE_GROUND = { grip: 0.75, drag: 6, speedMul: 0.78 };     // dichter, matschiger Boden

// Bodenfarben je Welt [Ton A, Ton B] (leichtes Schachbrett)
export const GROUND_COLOR = [
  // Stadt
  {
    [T.ROAD]: [0x5b6170, 0x5b6170], [T.WALK]: [0xc9c5bb, 0xc1bdb2], [T.LOT]: [0xa8a49a, 0xa8a49a],
    [T.PLAZA]: [0xd9cdb4, 0xd2c5aa], [T.GRASS]: [0x8fcf6a, 0x86c662], [T.WATER]: [0x3d8fd6, 0x3a89cf],
    [T.SAND]: [0xeed39a, 0xe8cb8e], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0],
  },
  // Dschungel
  {
    [T.ROAD]: [0x5d5a4e, 0x5d5a4e], [T.WALK]: [0x8a6f48, 0x826842], [T.LOT]: [0x7c6a4a, 0x7c6a4a],
    [T.PLAZA]: [0x9c9378, 0x948b70], [T.GRASS]: [0x3f8f3a, 0x3a8735], [T.WATER]: [0x2f8c86, 0x2c857f],
    [T.SAND]: [0xc9b07a, 0xc1a872], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0],
  },
  // Wüste
  {
    [T.ROAD]: [0x6b6560, 0x6b6560], [T.WALK]: [0xd8bd88, 0xd2b680], [T.LOT]: [0xc9a46e, 0xc9a46e],
    [T.PLAZA]: [0xe0c896, 0xd9c08e], [T.GRASS]: [0x9bbf5a, 0x93b752], [T.WATER]: [0x2fa3c9, 0x2c9cc1],
    [T.SAND]: [0xf0d49a, 0xebcd90], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0],
  },
  // Eiswelt
  {
    [T.ROAD]: [0x6a7080, 0x6a7080], [T.WALK]: [0xdfe6ec, 0xd8e0e7], [T.LOT]: [0xcfd9e2, 0xcfd9e2],
    [T.PLAZA]: [0xe6edf3, 0xdee7ee], [T.GRASS]: [0xe9f1f6, 0xe2ebf1], [T.WATER]: [0x2f6fa8, 0x2c69a0],
    [T.SAND]: [0xeed39a, 0xe8cb8e], [T.SNOW]: [0xf6fafc, 0xedf3f7], [T.ICE]: [0xa9dcf2, 0x9fd5ee],
  },
];

// Himmel, Nebel und Licht je Welt (wird beim Fahren weich überblendet)
export const ATMOSPHERE = [
  { sky: 0x7ec8e3, sun: 0xfff2d6, sunI: 1.9, hemiSky: 0xdff3ff, hemiGround: 0x8a7a5c, hemiI: 1.15, fogNear: 120, fogFar: 230 },   // Stadt
  { sky: 0x8fcfa8, sun: 0xfff6c8, sunI: 1.6, hemiSky: 0xd8ffe0, hemiGround: 0x3f5a2a, hemiI: 1.2, fogNear: 85, fogFar: 200 },    // Dschungel
  { sky: 0xf3d3a0, sun: 0xffe2b0, sunI: 2.2, hemiSky: 0xfff0d6, hemiGround: 0xb08850, hemiI: 1.1, fogNear: 110, fogFar: 230 },   // Wüste
  { sky: 0xcfe4f2, sun: 0xf2f7ff, sunI: 1.7, hemiSky: 0xf2f8ff, hemiGround: 0x8aa0b4, hemiI: 1.3, fogNear: 80, fogFar: 200 },    // Eiswelt
];
