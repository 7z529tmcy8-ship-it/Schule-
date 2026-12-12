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
// COSTA, GOLF und VINE gibt es nur auf der Küstenkarte (Costa Bonita)
export const BIOME = { SAVANNA: 0, JUNGLE: 1, DESERT: 2, ICE: 3, PRAIRIE: 4, CITY: 5, FOREST: 6, CANYON: 7, COSTA: 8, GOLF: 9, VINE: 10, RIONE: 11, GULF: 12, SWAMP: 13, AIRPORT: 14, TERRA: 15, NIGHT: 16, MILITARY: 17, XMAS: 18, HARBOR: 19 };
export const BIOME_KEY = ['savanna', 'jungle', 'desert', 'ice', 'prairie', 'city', 'forest', 'canyon', 'costa', 'golf', 'vine', 'rione', 'gulf', 'swamp', 'airport', 'terra', 'night', 'military', 'xmas', 'harbor'];
export const BIOME_NAME = ['Savanne', 'Dschungel', 'Wüste', 'Eiswelt', 'Prärie', 'Stadt', 'Stadtwald', 'Canyonland', 'Mittelmeer', 'Golfplatz', 'Weinberg', 'Rione Notte', 'Mangrovenbucht', 'Sumpf', 'Skyport', 'Terra Roxa', 'Neon-Nacht', 'Sperrzone 7', 'Frostheim', 'Marsa Taziri'];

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
export const FAIRWAY = { grip: 0.95, drag: 1.4, speedMul: 0.98 };          // kurz gemähter Golfrasen: schnelle Abkürzung
export const BUNKER = { grip: 0.55, drag: 9, speedMul: 0.5 };              // tiefer Sandbunker: bremst stark
export const MARSH = { grip: 0.85, drag: 2.2, speedMul: 0.93 };            // Sägegras-Marsch: offen und schnell
export const SANDY = { grip: 0.8, drag: 3, speedMul: 0.88 };              // Strand, Dünen, Palmetto-Sand
export const MUD = { grip: 0.7, drag: 4.5, speedMul: 0.78 };               // Matsch im Sumpf und an den Mangroven
export const PASTURE = { grip: 0.88, drag: 2.0, speedMul: 0.94 };          // kurz gefressene Rinderweide: weit und schnell
export const MUDTRACK = { grip: 0.74, drag: 2.6, speedMul: 0.9 };          // matschige Nebenpiste, Furt, Uferschlamm
export const VINEYARD = { grip: 0.8, drag: 3.5, speedMul: 0.86 };          // lockere Erde zwischen den Rebzeilen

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
// Costa Bonita: helle Küstenstadt (Asphalt, cremefarbene Promenade, Gärten, heller Strand, türkises Wasser)
GROUND_COLOR[BIOME.COSTA] = {
  [T.ROAD]: [0x63666c, 0x63666c], [T.WALK]: [0xe8dcc4, 0xe2d5bb], [T.LOT]: [0xd9cdb5, 0xd9cdb5],
  [T.PLAZA]: [0xf0e2c2, 0xe6d6b4], [T.GRASS]: [0x8fbf5a, 0x88b754], [T.WATER]: [0x3cc4cc, 0x38bcc6],
  [T.SAND]: [0xf3e1b0, 0xeedaa6], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x8a8580, 0x837e79],
};
// Golfplatz: gemähte Bahnen (Schachbrett = Mähstreifen), weißer Bunkersand, Teiche
GROUND_COLOR[BIOME.GOLF] = { ...GROUND_COLOR[BIOME.COSTA],
  [T.GRASS]: [0x5cbf48, 0x52b440], [T.SAND]: [0xf7eed4, 0xf2e8cb], [T.WATER]: [0x3aa6c8, 0x369fc0] };
// Weinberg: rotbraune Erde zwischen den Rebzeilen
GROUND_COLOR[BIOME.VINE] = { ...GROUND_COLOR[BIOME.COSTA], [T.GRASS]: [0xb48a5a, 0xab8252] };
// Rione Notte: dunkler Asphalt, Basalt-Gehwege, Lavastein-Pflaster in Gassen, Höfen und auf den Piazze
GROUND_COLOR[BIOME.RIONE] = {
  [T.ROAD]: [0x47494d, 0x47494d], [T.WALK]: [0x6f6c67, 0x6a6762], [T.LOT]: [0x5a5752, 0x5a5752],
  [T.PLAZA]: [0x85807a, 0x7e7973], [T.GRASS]: [0x6f7d4a, 0x6a7746], [T.WATER]: [0x4a6a7a, 0x46657a],
  [T.SAND]: [0xb8a88a, 0xb2a284], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x8a8580, 0x837e79],
};
// Mangrovenbucht: türkisgrünes Flachwasser, Marschgras, heller Sand (feinere Farben je Zone über paint)
GROUND_COLOR[BIOME.GULF] = {
  [T.ROAD]: [0xc9b48a, 0xc3ae84], [T.WALK]: [0xd8c8a0, 0xd2c29a], [T.LOT]: [0xb8a888, 0xb8a888],
  [T.PLAZA]: [0x8a6440, 0x83603c], [T.GRASS]: [0xa8b25a, 0xa1ab54], [T.WATER]: [0x45b5b0, 0x42afaa],
  [T.SAND]: [0xe2d2a6, 0xdccca0], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x8a8580, 0x837e79],
};
// Sumpf: dunkler Matsch, dunkles Wasser
GROUND_COLOR[BIOME.SWAMP] = { ...GROUND_COLOR[BIOME.GULF],
  [T.GRASS]: [0x4f5a34, 0x4a5531], [T.WATER]: [0x3d4a32, 0x3a472f], [T.ROAD]: [0x6a5a40, 0x655539] };
// Skyport: Asphalt, Beton, gepflegter Rasen (Feinfarben je Zone über paint)
GROUND_COLOR[BIOME.AIRPORT] = {
  [T.ROAD]: [0x4e5156, 0x4e5156], [T.WALK]: [0xb8b8b2, 0xb2b2ac], [T.LOT]: [0x8a8c8e, 0x8a8c8e],
  [T.PLAZA]: [0xb0b2b0, 0xaaacaa], [T.GRASS]: [0x86b05a, 0x80aa55], [T.WATER]: [0x4f8fb8, 0x4b89b0],
  [T.SAND]: [0xd8c48a, 0xd2bd82], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x8a8580, 0x837e79],
};
// Terra Roxa: rote Erdpisten, Weide, braune Flüsse (Feinfarben je Zone über paint)
GROUND_COLOR[BIOME.TERRA] = {
  [T.ROAD]: [0xb4582f, 0xb4582f], [T.WALK]: [0xc48c5c, 0xbe8758], [T.LOT]: [0xa87a52, 0xa87a52],
  [T.PLAZA]: [0xcc935f, 0xc68e5b], [T.GRASS]: [0x86b84a, 0x81b247], [T.WATER]: [0x9c7a4e, 0x97764b],
  [T.SAND]: [0x7e4c2e, 0x78482b], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x8a8580, 0x837e79],
};
// Neon-Nacht: dunkle, nasse Großstadt (Feinfarben je Zone über paint)
GROUND_COLOR[BIOME.NIGHT] = {
  [T.ROAD]: [0x565a66, 0x515560], [T.WALK]: [0x686c78, 0x636774], [T.LOT]: [0x3a3d47, 0x3a3d47],
  [T.PLAZA]: [0x5c606c, 0x575b66], [T.GRASS]: [0x3a5a44, 0x36543f], [T.WATER]: [0x203c58, 0x1c3650],
  [T.SAND]: [0x5a5a64, 0x565660], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x5a5c66, 0x565862],
};
// Sperrzone 7 (Militär): olivgrünes Gelände, grauer Beton, dunkler Asphalt, Schotter
GROUND_COLOR[BIOME.MILITARY] = {
  [T.ROAD]: [0x44474c, 0x42454a], [T.WALK]: [0x9a9c98, 0x949690], [T.LOT]: [0x7c7e80, 0x787a7c],
  [T.PLAZA]: [0x9ea09c, 0x989a96], [T.GRASS]: [0x6f8a46, 0x6a8442], [T.WATER]: [0x4a7a86, 0x467480],
  [T.SAND]: [0xb6a878, 0xb0a272], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x8a8580, 0x837e79],
};
// Frostheim (Weihnachtsdorf): Schnee, festgefahrene Schneestraßen, Marktplatz-Pflaster, zugefrorener Teich
GROUND_COLOR[BIOME.XMAS] = {
  [T.ROAD]: [0xcdd6e2, 0xc6cfdc], [T.WALK]: [0xe6ecf4, 0xdfe6f0], [T.LOT]: [0xb8c2d0, 0xb2bccb],
  [T.PLAZA]: [0xd0c3b0, 0xc9bca9], [T.GRASS]: [0xeef4fb, 0xe6eef7], [T.WATER]: [0xbfe6f5, 0xb3def0],
  [T.SAND]: [0xe8eef6, 0xe0e8f2], [T.SNOW]: [0xf6fafd, 0xedf3f9], [T.ICE]: [0xcfeefb, 0xc2e6f6], [T.RAIL]: [0x8a8580, 0x837e79],
};
// Marsa Taziri (Containerhafen in der Wüste): Hafenbeton, staubiger Asphalt, Sand, hafenblaues Becken
GROUND_COLOR[BIOME.HARBOR] = {
  [T.ROAD]: [0xbd904f, 0xb88a48], [T.WALK]: [0xd2bf92, 0xcbb88b], [T.LOT]: [0xa89a84, 0xa89a84],
  [T.PLAZA]: [0xcbbd9c, 0xc4b695], [T.GRASS]: [0x8fb84e, 0x88b149], [T.WATER]: [0x2f93b8, 0x2c8cb0],
  [T.SAND]: [0xe8cf92, 0xe2c888], [T.SNOW]: [0xf4f8fb, 0xe9f0f5], [T.ICE]: [0xbfe6f5, 0xb3def0], [T.RAIL]: [0x8a8580, 0x837e79],
};
// Tiefes Meer (Inselwelt, Küste), für alle Welten gleich; an der Costa türkisblau
for (const g of GROUND_COLOR) g[T.SEA] = [0x1f63a4, 0x1d5e9c];
GROUND_COLOR[BIOME.HARBOR][T.SEA] = [0x1d6fa4, 0x1a689a];
GROUND_COLOR[BIOME.COSTA][T.SEA] = [0x2a93c6, 0x288cbe];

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
  { sky: 0x8fd0f5, sun: 0xfff4dc, sunI: 2.15, hemiSky: 0xeaf7ff, hemiGround: 0x9a8a5a, hemiI: 1.2, fogNear: 150, fogFar: 300 },   // Küste
  { sky: 0x8fd0f5, sun: 0xfff4dc, sunI: 2.15, hemiSky: 0xeaf7ff, hemiGround: 0x7a9a4a, hemiI: 1.2, fogNear: 150, fogFar: 300 },   // Golfplatz
  { sky: 0x92cff0, sun: 0xfff0d4, sunI: 2.15, hemiSky: 0xeef6ff, hemiGround: 0x9a7a4a, hemiI: 1.2, fogNear: 150, fogFar: 300 },   // Weinberg
  { sky: 0xaab2ba, sun: 0xe4e6e8, sunI: 1.35, hemiSky: 0xd2d8de, hemiGround: 0x5e5a55, hemiI: 1.25, fogNear: 95, fogFar: 220 },   // Rione Notte: grauer, bewölkter Tag
  { sky: 0xa8d8e8, sun: 0xfff0d2, sunI: 2.1, hemiSky: 0xeaf6f6, hemiGround: 0x7a8a5a, hemiI: 1.2, fogNear: 130, fogFar: 270 },   // Mangrovenbucht: schwül, warmes Licht
  { sky: 0x9ec2b2, sun: 0xf6ecd0, sunI: 1.7, hemiSky: 0xdcece2, hemiGround: 0x3f4a2a, hemiI: 1.2, fogNear: 90, fogFar: 200 },    // Sumpf: dunstiger
  { sky: 0x9fcdf0, sun: 0xfff6e4, sunI: 2.0, hemiSky: 0xe8f4ff, hemiGround: 0x7a8a5a, hemiI: 1.2, fogNear: 170, fogFar: 330 },   // Skyport: heller Tag, weite Sicht
  { sky: 0xa6d4ee, sun: 0xfff0c8, sunI: 2.25, hemiSky: 0xf2f6e8, hemiGround: 0x9a6a40, hemiI: 1.15, fogNear: 170, fogFar: 340 },   // Terra Roxa: warmer, sonniger Tropentag, weite Sicht
  { sky: 0x16223e, sun: 0x8a97c8, sunI: 1.15, hemiSky: 0x5267a0, hemiGround: 0x30384c, hemiI: 1.7, fogNear: 140, fogFar: 320 },   // Neon-Nacht: helle Großstadtnacht (gut sichtbar), Neon leuchtet selbst
  { sky: 0x9fb0b8, sun: 0xeef0ea, sunI: 1.7, hemiSky: 0xd6e0e2, hemiGround: 0x5a6246, hemiI: 1.2, fogNear: 150, fogFar: 320 },    // Sperrzone 7: kühler, leicht diesiger Tag, weite Sicht
  { sky: 0x3a4a72, sun: 0xdfe6ff, sunI: 1.3, hemiSky: 0xafc0e6, hemiGround: 0x7a86a0, hemiI: 1.55, fogNear: 95, fogFar: 210 },    // Frostheim: blaue Winterdämmerung, dichter Schneefall, warmes Licht leuchtet selbst
  { sky: 0xf0cf94, sun: 0xffe0a8, sunI: 2.25, hemiSky: 0xfff0d2, hemiGround: 0xb08850, hemiI: 1.12, fogNear: 150, fogFar: 330 },  // Marsa Taziri: heißer Küstentag, leichter Dunst über dem Hafen, weite Sicht
];
