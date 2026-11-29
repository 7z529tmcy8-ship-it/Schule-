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
};

// Untergrund-Werte: grip = Haftung, drag = Bremswirkung, speedMul = Anteil vom Höchsttempo
export const GROUND = {
  [T.GRASS]: { grip: 0.8, drag: 5, speedMul: 0.82 },
  [T.ROAD]: { grip: 1, drag: 1, speedMul: 1 },
  [T.WALK]: { grip: 1, drag: 1.3, speedMul: 0.97 },
  [T.LOT]: { grip: 1, drag: 1, speedMul: 1 },
  [T.PLAZA]: { grip: 0.95, drag: 1.3, speedMul: 0.97 },
};

export const GROUND_COLOR = {
  [T.GRASS]: [0x8fcf6a, 0x86c662],   // zwei Töne → leichtes Schachbrett
  [T.ROAD]: [0x5b6170, 0x5b6170],
  [T.WALK]: [0xc9c5bb, 0xc1bdb2],
  [T.LOT]: [0xa8a49a, 0xa8a49a],
  [T.PLAZA]: [0xd9cdb4, 0xd2c5aa],
};
