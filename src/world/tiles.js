// Kacheltypen der Welt. Eine Kachel ist TILE × TILE Meter groß, ein Chunk CHUNK × CHUNK Kacheln.
export const TILE = 4;
export const CHUNK = 16;
export const CHUNK_M = TILE * CHUNK;   // 64 m

export const T = {
  GRASS: 0,
  ROAD: 1,
  WALK: 2,       // Gehweg
  LOT: 3,        // Grundstück unter einem Gebäude (fest)
  PLAZA: 4,      // gepflasterter Platz
  SAND: 5,
  SNOW: 6,
  ICE: 7,        // zugefrorener See: sehr rutschig
  WATER: 8,      // Spieler versinkt!
};

export const BIOME = { CITY: 'city', LAND: 'land', DESERT: 'desert', SNOW: 'snow' };
export const BIOME_NAME = { city: 'Stadt', land: 'Land', desert: 'Wüste', snow: 'Schnee' };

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
// Straßen im Schnee sind glatter
export const SNOW_ROAD = { grip: 0.75, drag: 1, speedMul: 1 };

// Bodenfarben je Gebiet [Ton A, Ton B] (Schachbrett)
const base = {
  [T.ROAD]: [0x5b6170, 0x5b6170],
  [T.WALK]: [0xc9c5bb, 0xc1bdb2],
  [T.LOT]: [0xa8a49a, 0xa8a49a],
  [T.PLAZA]: [0xd9cdb4, 0xd2c5aa],
  [T.GRASS]: [0x8fcf6a, 0x86c662],
  [T.SAND]: [0xeed39a, 0xe8cb8e],
  [T.SNOW]: [0xf4f8fb, 0xe9f0f5],
  [T.ICE]: [0xbfe6f5, 0xb3def0],
  [T.WATER]: [0x3d8fd6, 0x3a89cf],
};
export const GROUND_COLOR = {
  city: base,
  land: { ...base, [T.GRASS]: [0x9bd66f, 0x92cf66], [T.WALK]: [0xb9ad8e, 0xb1a585] },
  desert: { ...base, [T.ROAD]: [0x6b6560, 0x6b6560], [T.WALK]: [0xd8c08e, 0xd2b986] },
  snow: { ...base, [T.ROAD]: [0x6a7080, 0x6a7080], [T.WALK]: [0xdfe6ec, 0xd8e0e7] },
};
