import * as THREE from 'three';
import { createBoxBuilder } from '../render/geo.js';
import { CHUNK_M } from './tiles.js';

// Zerstörbare Kleinteile (hohes Gras, Pfähle, Farne, Kisten, Fässer, Kakteen, Schneemänner, Eisblöcke,
// in der Stadt auch Laternen, Bänke, U-Bahn-Schilder und parkende Autos).
// Sie halten Fahrzeuge kaum auf: Beim Treffen zerbrechen sie in Trümmer.
// Grafik: pro Art ein InstancedMesh (ein Zeichenbefehl je Art).

const KINDS = {
  // Parkendes Auto: Lack-Teile weiß gezeichnet, die echte Farbe kommt pro Exemplar (tint) dazu
  parked: {
    r: 1.3, heavy: true, colors: [0xc9ced6, 0x2a2f38],
    draw: q => {
      q.box(0, 0.3, 0, 1.75, 0.75, 4.1, 0xffffff);                  // Karosserie
      q.box(0, 1.05, -0.25, 1.55, 0.6, 2.2, 0xffffff);              // Dachkabine
      q.box(0, 1.1, 0.88, 1.4, 0.5, 0.06, 0x2a3442);                 // Frontscheibe
      q.box(0, 1.1, -1.38, 1.4, 0.45, 0.06, 0x2a3442);               // Heckscheibe
      q.box(0.79, 1.12, -0.25, 0.04, 0.42, 1.9, 0x2a3442); q.box(-0.79, 1.12, -0.25, 0.04, 0.42, 1.9, 0x2a3442);
      for (const [x, z] of [[0.82, 1.3], [-0.82, 1.3], [0.82, -1.3], [-0.82, -1.3]]) q.box(x, 0, z, 0.25, 0.62, 0.62, 0x1e1e24);
      q.box(-0.55, 0.6, 2.06, 0.35, 0.16, 0.04, 0xfff2c0); q.box(0.55, 0.6, 2.06, 0.35, 0.16, 0.04, 0xfff2c0);
      q.box(-0.55, 0.6, -2.06, 0.35, 0.16, 0.04, 0xb02020); q.box(0.55, 0.6, -2.06, 0.35, 0.16, 0.04, 0xb02020);
    },
  },
  // Stadtbahn-Zugang: Treppenabgang mit Geländer und blauem Schild mit weißem U
  usign: {
    r: 0.6, colors: [0x1f4fa8, 0xffffff],
    draw: q => {
      q.box(0, 0, 0, 0.18, 3.4, 0.18, 0x5a606b);
      q.box(0, 3.2, 0, 0.95, 0.95, 0.14, 0x1f4fa8);
      q.box(-0.22, 3.38, 0.08, 0.13, 0.6, 0.04, 0xffffff); q.box(0.22, 3.38, 0.08, 0.13, 0.6, 0.04, 0xffffff); q.box(0, 3.33, 0.08, 0.5, 0.13, 0.04, 0xffffff);
      q.box(1.6, 0, -0.2, 2.0, 0.05, 3.2, 0x3a3f4b);                 // Treppenöffnung
      q.box(0.62, 0, -0.2, 0.08, 1.0, 3.2, 0xc0c6cf); q.box(2.58, 0, -0.2, 0.08, 1.0, 3.2, 0xc0c6cf); q.box(1.6, 0, -1.78, 2.0, 1.0, 0.08, 0xc0c6cf);
    },
  },
  // Bushaltestelle: Wartehäuschen aus Glas mit Dach, Bank und Haltestellenschild (H)
  busstop: {
    r: 1.2, colors: [0xcfe3ee, 0x3a3f4b],
    draw: q => {
      q.box(0, 0, -0.75, 3.2, 2.5, 0.06, 0xcfe3ee); q.box(-1.58, 0, 0, 0.06, 2.5, 1.5, 0xcfe3ee); q.box(1.58, 0, 0, 0.06, 2.5, 1.5, 0xcfe3ee);
      for (const x of [-1.58, 1.58]) for (const zz of [-0.75, 0.75]) q.box(x, 0, zz, 0.1, 2.6, 0.1, 0x3a3f4b);
      q.box(0, 2.55, 0, 3.4, 0.14, 1.7, 0x3a3f4b);
      q.box(0, 0.45, -0.55, 2.6, 0.1, 0.4, 0x8b5a2b);
      q.box(2.2, 0, 0.7, 0.1, 2.9, 0.1, 0x8a9096);
      q.box(2.2, 2.6, 0.7, 0.6, 0.6, 0.06, 0x2f9d4a); q.box(2.2, 2.66, 0.74, 0.36, 0.44, 0.04, 0xffd21f);   // H-Schild
    },
  },
  // Poller an der Einfahrt zur Fußgängerzone (grau mit rot-weißem Reflektor)
  bollard: {
    r: 0.3, colors: [0x8a9096, 0xd23a2a],
    draw: q => { q.box(0, 0, 0, 0.26, 0.95, 0.26, 0x8a9096); q.box(0, 0.62, 0, 0.28, 0.12, 0.28, 0xd23a2a); q.box(0, 0.74, 0, 0.28, 0.08, 0.28, 0xf2f2ee); q.box(0, 0.95, 0, 0.3, 0.06, 0.3, 0x6b717c); },
  },
  // Pflanzkübel aus Beton mit Blumen
  planter: {
    r: 0.8, colors: [0xb8b4ac, 0x4f9d4a],
    draw: q => {
      q.box(0, 0, 0, 1.8, 0.7, 1.0, 0xb8b4ac); q.box(0, 0.7, 0, 1.6, 0.12, 0.8, 0x5a4636);
      q.box(-0.4, 0.82, 0, 0.6, 0.4, 0.55, 0x4f9d4a); q.box(0.35, 0.82, 0.05, 0.6, 0.5, 0.5, 0x5aad54);
      q.box(-0.5, 1.2, -0.1, 0.2, 0.15, 0.2, 0xff6fa0); q.box(0.3, 1.3, 0.15, 0.2, 0.15, 0.2, 0xffd21f); q.box(0.05, 1.15, -0.2, 0.2, 0.15, 0.2, 0xffffff);
    },
  },
  // Skyport: Gepäckwagen, Flugzeugschlepper, Leitkegel
  baggage: {
    r: 0.8, colors: [0x5a6068, 0xf2b134],
    draw: q => { q.box(0, 0.3, 0, 1.4, 0.15, 2.4, 0x5a6068); for (const [x, z] of [[0.6, 0.9], [-0.6, 0.9], [0.6, -0.9], [-0.6, -0.9]]) q.box(x, 0, z, 0.2, 0.35, 0.35, 0x1e1e24); q.box(0, 0.45, 0, 1.2, 0.9, 2.0, 0x8a6a4a); q.box(0, 1.35, 0, 1.3, 0.1, 2.1, 0xf2b134); },
  },
  tug: {
    r: 1.0, heavy: true, colors: [0xf2b134, 0x2a2d31],
    draw: q => { q.box(0, 0.3, 0, 1.8, 0.8, 3.0, 0xf2b134); q.box(0, 1.1, -0.6, 1.4, 0.8, 1.0, 0x2a3a48); for (const [x, z] of [[0.8, 1.0], [-0.8, 1.0], [0.8, -1.0], [-0.8, -1.0]]) q.box(x, 0, z, 0.3, 0.6, 0.6, 0x1e1e24); q.box(0, 1.9, -0.6, 0.3, 0.2, 0.3, 0xff8a1a); },
  },
  cone: {
    r: 0.3, colors: [0xff6a1a, 0xffffff],
    draw: q => { q.box(0, 0, 0, 0.5, 0.08, 0.5, 0xff6a1a); q.box(0, 0.08, 0, 0.32, 0.3, 0.32, 0xff6a1a); q.box(0, 0.38, 0, 0.24, 0.12, 0.24, 0xffffff); q.box(0, 0.5, 0, 0.16, 0.2, 0.16, 0xff6a1a); },
  },
  // Mangrovenbucht: zerbrechliche Pflanzen (bremsen kaum, beschädigen das Auto nicht)
  mangrove: {
    r: 0.9, colors: [0x3f6a34, 0x6a5240],
    draw: q => {
      for (const [x, z] of [[0.5, 0.4], [-0.5, 0.3], [0.2, -0.5], [-0.3, -0.4]]) q.box(x, 0, z, 0.14, 1.0, 0.14, 0x6a5240);   // Stelzwurzeln
      q.box(0, 0.9, 0, 0.3, 1.0, 0.3, 0x6a5240);
      q.box(0, 1.7, 0, 2.2, 0.9, 2.0, 0x3f6a34); q.box(0.3, 2.4, -0.2, 1.4, 0.6, 1.4, 0x4f7a3c);
    },
  },
  palmetto: {
    r: 0.7, colors: [0x6a8a3a, 0x4f6f2e],
    draw: q => {
      q.box(0, 0, 0, 0.35, 0.5, 0.35, 0x7a6a48);
      for (const [x, z, w, d] of [[0.7, 0, 1.4, 0.4], [-0.7, 0, 1.4, 0.4], [0, 0.7, 0.4, 1.4], [0, -0.7, 0.4, 1.4], [0.5, 0.5, 0.8, 0.8]])
        q.box(x, 0.5, z, w, 0.12, d, 0x6a8a3a);
    },
  },
  sawgrass: {
    r: 0.5, colors: [0xc8b860, 0x9aa84a],
    draw: q => { for (const [x, z, h] of [[0, 0, 1.2], [0.3, 0.2, 0.9], [-0.3, 0.1, 1.0], [0.1, -0.3, 0.8]]) q.box(x, 0, z, 0.12, h, 0.12, h > 1 ? 0xc8b860 : 0x9aa84a); },
  },
  seaoats: {
    r: 0.5, colors: [0xd8c890, 0x9aa870],
    draw: q => { for (const [x, z] of [[0, 0], [0.35, 0.2], [-0.3, -0.2]]) { q.box(x, 0, z, 0.08, 1.1, 0.08, 0x9aa870); q.box(x, 1.0, z, 0.18, 0.3, 0.18, 0xd8c890); } },
  },
  // Rione Notte: Motorroller und getunte Autos (Titan-Endrohre, blau-violett angelaufen)
  scooter: {
    r: 0.6, colors: [0xd9d9d4, 0x1d1d20],
    draw: q => {
      for (const z of [0.55, -0.55]) q.box(0, 0, z, 0.14, 0.42, 0.42, 0x1d1d20);                 // Räder
      q.box(0, 0.2, -0.15, 0.36, 0.38, 0.9, 0xd9d9d4); q.box(0, 0.58, -0.25, 0.3, 0.12, 0.6, 0x2a2a2c);   // Heck, Sitz
      q.box(0, 0.2, 0.5, 0.3, 0.7, 0.18, 0xd9d9d4); q.box(0, 0.9, 0.5, 0.6, 0.06, 0.06, 0x3a3a3e);    // Front, Lenker
      q.box(0.18, 0.2, -0.45, 0.08, 0.08, 0.35, 0x6a7fc0);                                          // Titan-Auspuff
    },
  },
  tuned: {
    r: 1.3, heavy: true, colors: [0xc9ced6, 0x6a7fc0],
    draw: q => {
      q.box(0, 0.15, 0, 1.85, 0.65, 4.2, 0xffffff);                                                  // tiefergelegt
      q.box(0, 0.8, -0.35, 1.55, 0.5, 2.0, 0xffffff);
      q.box(0, 0.85, 0.66, 1.4, 0.42, 0.06, 0x1c2128); q.box(0, 0.85, -1.36, 1.4, 0.4, 0.06, 0x1c2128);
      q.box(0, 1.15, -2.0, 1.8, 0.08, 0.4, 0x151517); for (const x of [-0.7, 0.7]) q.box(x, 0.8, -2.0, 0.08, 0.36, 0.2, 0x151517);   // Flügel
      for (const [x, z] of [[0.86, 1.3], [-0.86, 1.3], [0.86, -1.3], [-0.86, -1.3]]) q.box(x, 0, z, 0.24, 0.6, 0.6, 0x16161a);
      q.box(0, 0.05, 2.12, 1.7, 0.2, 0.1, 0x151517);                                                // Frontlippe
      for (const x of [-0.6, -0.42, 0.42, 0.6]) q.box(x, 0.22, -2.14, 0.14, 0.14, 0.12, 0x6a7fc0);  // vier Titan-Endrohre
      q.box(-0.6, 0.55, 2.1, 0.4, 0.12, 0.04, 0xe8f0ff); q.box(0.6, 0.55, 2.1, 0.4, 0.12, 0.04, 0xe8f0ff);
      q.box(0, 0.62, -2.11, 1.5, 0.08, 0.04, 0xd01818);                                              // durchgehendes Rücklicht
    },
  },
  // Strand und Golfplatz (Costa Bonita)
  parasol: {
    r: 0.5, colors: [0xf2f2ee, 0x2f8fc4],
    draw: q => {
      q.box(0, 0, 0, 0.12, 2.4, 0.12, 0xe8e2d0);
      q.box(0, 2.3, 0, 2.6, 0.18, 2.6, 0xf2f2ee); q.box(0, 2.48, 0, 1.8, 0.16, 1.8, 0x2f8fc4); q.box(0, 2.64, 0, 0.8, 0.14, 0.8, 0xf2f2ee);
    },
  },
  lounger: {
    r: 0.6, colors: [0xffffff, 0x8a6a4a],
    draw: q => { q.box(0, 0.25, 0, 0.7, 0.12, 1.8, 0xf6f6f2); q.box(0, 0.35, -0.75, 0.7, 0.5, 0.12, 0xf6f6f2); q.box(0, 0, 0, 0.6, 0.25, 1.6, 0x8a6a4a); },
  },
  golfcart: {
    r: 1.0, colors: [0xf2f2ee, 0x2f6b3a],
    draw: q => {
      q.box(0, 0.35, 0, 1.2, 0.5, 2.2, 0xf2f2ee); q.box(0, 0.85, -0.2, 1.1, 0.35, 0.7, 0x2f6b3a);   // Sitz
      for (const [x, z] of [[0.5, 0.8], [-0.5, 0.8]]) q.box(x, 0.85, z, 0.08, 1.2, 0.08, 0xcfd4dc);
      q.box(0, 2.05, 0.1, 1.3, 0.1, 1.8, 0x2f6b3a);                                                  // Dach
      for (const [x, z] of [[0.55, 0.7], [-0.55, 0.7], [0.55, -0.7], [-0.55, -0.7]]) q.box(x, 0, z, 0.2, 0.4, 0.4, 0x1e1e24);
      q.box(0, 0.85, -1.0, 0.8, 0.7, 0.4, 0x6b4a2a);                                                 // Golftasche
    },
  },
  flag: {
    r: 0.3, colors: [0xffffff, 0xe53935],
    draw: q => { q.box(0, 0, 0, 0.08, 2.6, 0.08, 0xf4f4ee); q.box(0.4, 2.0, 0, 0.75, 0.5, 0.05, 0xe53935); },
  },
  lamp: {
    r: 0.45, colors: [0x3a3f4b, 0xfff2b0],
    draw: q => { q.box(0, 0, 0, 0.25, 4.4, 0.25, 0x2f4a3a); q.box(0, 4.2, 0.5, 0.2, 0.2, 1.1, 0x2f4a3a); q.box(0, 3.9, 1.0, 0.6, 0.35, 0.6, 0xfff2b0); },
  },
  bench: {
    r: 0.8, colors: [0x8b5a2b, 0x3a3f4b],
    draw: q => {
      q.box(0, 0.45, 0, 1.8, 0.15, 0.55, 0x8b5a2b); q.box(0, 0.6, -0.3, 1.8, 0.5, 0.12, 0x8b5a2b);
      q.box(-0.75, 0, 0, 0.15, 0.45, 0.5, 0x3a3f4b); q.box(0.75, 0, 0, 0.15, 0.45, 0.5, 0x3a3f4b);
    },
  },
  trash: {
    r: 0.45, colors: [0xe8742a, 0x3a3f4b],
    draw: q => { q.box(0, 0, 0, 0.6, 0.95, 0.6, 0xe8742a); q.box(0, 0.95, 0, 0.66, 0.12, 0.66, 0x3a3f4b); },
  },
  fence: {
    r: 1.1, colors: [0xc9a46a, 0xa8834f],
    draw: q => {
      q.box(0, 0, -1.7, 0.2, 1.2, 0.2, 0xa8834f); q.box(0, 0, 0, 0.2, 1.2, 0.2, 0xa8834f); q.box(0, 0, 1.7, 0.2, 1.2, 0.2, 0xa8834f);
      q.box(0, 0.4, 0, 0.12, 0.15, 3.8, 0xc9a46a); q.box(0, 0.85, 0, 0.12, 0.15, 3.8, 0xc9a46a);
    },
  },
  hay: {
    r: 0.8, colors: [0xe8c547, 0xd4ad34],
    draw: q => { q.box(0, 0, 0, 1.4, 1.2, 1.4, 0xe8c547); q.box(0, 0.5, 0, 1.42, 0.14, 1.42, 0xc99a2e); q.box(0, 0, 0, 0.14, 1.22, 1.42, 0xc99a2e); },
  },
  tallgrass: {
    r: 0.6, colors: [0xd8c068, 0xb8a050],
    draw: q => {
      q.box(0, 0, 0, 0.25, 1.3, 0.25, 0xd8c068); q.box(0.3, 0, 0.1, 0.22, 1.0, 0.22, 0xc9b05a);
      q.box(-0.25, 0, -0.15, 0.22, 1.1, 0.22, 0xe2cc7a); q.box(0.05, 0, 0.35, 0.2, 0.8, 0.2, 0xb8a050);
    },
  },
  post: {
    r: 0.45, colors: [0x8b6a3a, 0xe8e2d0],
    draw: q => { q.box(0, 0, 0, 0.3, 1.4, 0.3, 0x8b6a3a); q.box(0, 1.0, 0.16, 0.5, 0.3, 0.06, 0xe8e2d0); },
  },
  fern: {
    r: 0.7, colors: [0x3d9a36, 0x2f7a2c],
    draw: q => {
      q.box(0, 0, 0, 0.5, 0.5, 0.5, 0x2f7a2c);
      q.box(0.6, 0.3, 0, 1.2, 0.18, 0.35, 0x3d9a36); q.box(-0.6, 0.35, 0, 1.2, 0.18, 0.35, 0x4fb244);
      q.box(0, 0.4, 0.6, 0.35, 0.18, 1.2, 0x3d9a36); q.box(0, 0.3, -0.6, 0.35, 0.18, 1.2, 0x4fb244);
    },
  },
  crate: {
    r: 0.6, colors: [0xb08a52, 0x7a5a32],
    draw: q => { q.box(0, 0, 0, 1.1, 1.1, 1.1, 0xb08a52); q.box(0, 0.45, 0, 1.14, 0.15, 1.14, 0x7a5a32); q.box(0, 0, 0, 0.15, 1.12, 1.14, 0x7a5a32); },
  },
  barrel: {
    r: 0.5, colors: [0xd64535, 0x3a3f4b],
    draw: q => { q.box(0, 0, 0, 0.8, 1.2, 0.8, 0xd64535); q.box(0, 0.3, 0, 0.84, 0.1, 0.84, 0x3a3f4b); q.box(0, 0.85, 0, 0.84, 0.1, 0.84, 0x3a3f4b); },
  },
  cactusS: {
    r: 0.5, colors: [0x4f9d4a, 0x5aad54],
    draw: q => { q.box(0, 0, 0, 0.5, 1.4, 0.5, 0x4f9d4a); q.box(0.35, 0.6, 0, 0.3, 0.6, 0.3, 0x5aad54); },
  },
  // Terra Roxa: weißes Zebu-Rind (Buckel, Hängeohren), Farbe pro Tier (tint); Termitenhügel; Holzstapel; Bananenstaude
  cow: {
    r: 1.0, colors: [0xf4f1ea, 0x2a2420],
    draw: q => {
      for (const [x, z] of [[0.3, 0.7], [-0.3, 0.7], [0.3, -0.7], [-0.3, -0.7]]) q.box(x, 0, z, 0.2, 0.65, 0.2, 0xffffff);
      for (const [x, z] of [[0.3, 0.7], [-0.3, 0.7], [0.3, -0.7], [-0.3, -0.7]]) q.box(x, 0, z, 0.22, 0.12, 0.22, 0x2a2420);   // Hufe
      q.box(0, 0.6, 0, 0.8, 0.75, 1.9, 0xffffff);                                    // Körper
      q.box(0, 1.3, 0.55, 0.45, 0.35, 0.5, 0xffffff);                                // Buckel
      q.box(0, 0.45, 0.35, 0.3, 0.35, 0.6, 0xffffff);                                // Wamme
      q.box(0, 0.95, 1.15, 0.42, 0.5, 0.55, 0xffffff);                               // Kopf
      q.box(0, 0.95, 1.43, 0.3, 0.22, 0.04, 0x3a302a);                               // Maul
      for (const x of [-0.29, 0.29]) { q.box(x, 0.95, 1.05, 0.14, 0.32, 0.12, 0xffffff); q.box(x * 0.6, 1.45, 1.1, 0.08, 0.14, 0.08, 0x3a302a); }   // Hängeohren, Hörner
      q.box(0, 0.6, -1.0, 0.08, 0.6, 0.08, 0x2a2420);                                // Schwanz
    },
  },
  cupim: {
    r: 0.7, colors: [0xb0603a, 0x8a4a2e],
    draw: q => { q.box(0, 0, 0, 1.3, 0.7, 1.1, 0xa85a36); q.box(0.1, 0.7, 0, 0.9, 0.6, 0.8, 0xb0603a); q.box(-0.05, 1.3, 0.05, 0.5, 0.4, 0.5, 0xa85a36); },
  },
  logs: {
    r: 1.1, colors: [0x8a6a44, 0xc9a46a],
    draw: q => {
      for (const [x, y] of [[-0.4, 0], [0.4, 0], [0, 0.5]]) { q.box(x, y, 0, 0.5, 0.5, 3.4, 0x7a5a3a); q.box(x, y + 0.08, 1.71, 0.36, 0.36, 0.02, 0xc9a46a); q.box(x, y + 0.08, -1.71, 0.36, 0.36, 0.02, 0xc9a46a); }
    },
  },
  banana: {
    r: 0.6, colors: [0x6ab84a, 0x4a8a34],
    draw: q => {
      q.box(0, 0, 0, 0.3, 1.8, 0.3, 0x7a8a4a);
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { q.box(x * 0.6, 1.7, z * 0.6, x ? 1.2 : 0.5, 0.12, z ? 1.2 : 0.5, 0x6ab84a); q.box(x * 1.2, 1.45, z * 1.2, x ? 0.6 : 0.45, 0.12, z ? 0.6 : 0.45, 0x5aa840); }
      q.box(0.25, 1.1, 0, 0.3, 0.45, 0.3, 0xc8c43a);                                 // Bananenbüschel
    },
  },
  capim: {
    r: 0.6, colors: [0x7ab040, 0x9ac04a],
    draw: q => {
      q.box(0, 0, 0, 0.22, 1.2, 0.22, 0x7ab040); q.box(0.3, 0, 0.12, 0.2, 0.95, 0.2, 0x8aba48);
      q.box(-0.28, 0, -0.1, 0.2, 1.05, 0.2, 0x6aa038); q.box(0.05, 0, 0.32, 0.18, 0.8, 0.18, 0x9ac04a);
      q.box(0.02, 1.15, 0, 0.12, 0.3, 0.12, 0xc8b070);                               // Rispe
    },
  },
  arbusto: {
    r: 0.8, colors: [0x4f8a34, 0x5f9a3c],
    draw: q => { q.box(0, 0, 0, 1.5, 0.8, 1.3, 0x4f8a34); q.box(0.2, 0.7, -0.1, 1.0, 0.5, 0.9, 0x5f9a3c); q.box(-0.4, 0.6, 0.4, 0.25, 0.25, 0.25, 0xf2f0e0); },
  },
  heliconia: {
    r: 0.6, colors: [0x3f8a34, 0xe8402a],
    draw: q => {
      for (const [x, z] of [[0, 0], [0.4, 0.2], [-0.3, 0.3]]) { q.box(x, 0, z, 0.12, 1.4, 0.12, 0x3f7a2c); q.box(x + 0.25, 1.0, z, 0.5, 0.9, 0.1, 0x4f9a38); }
      for (let k = 0; k < 4; k++) q.box(0.05, 0.9 + k * 0.18, 0.05 + (k % 2) * 0.12, 0.3, 0.12, 0.12, k % 2 ? 0xf2c230 : 0xe8402a);   // Hummerschere-Blüte
    },
  },
  // Wüste: Agave (blaugrüne Rosette), trockener Dornbusch, Kamel (Farbe je Tier)
  agave: {
    r: 0.6, colors: [0x6f9a8a, 0x8ab0a0],
    draw: q => {
      q.box(0, 0, 0, 0.5, 0.4, 0.5, 0x6f9a8a);
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.box(x * 0.4, 0.15, z * 0.4, x ? 0.7 : 0.22, 0.55, z ? 0.7 : 0.22, 0x7ea898);
      for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) q.box(x * 0.3, 0.2, z * 0.3, 0.2, 0.7, 0.2, 0x8ab0a0);
      q.box(0, 0.4, 0, 0.12, 1.3, 0.12, 0x8a7a4a); q.box(0, 1.6, 0, 0.3, 0.2, 0.3, 0xe8c040);     // Blütenstängel
    },
  },
  dryshrub: {
    r: 0.6, colors: [0x9a8a5a, 0x7a6a44],
    draw: q => { q.box(0, 0, 0, 1.2, 0.6, 1.0, 0x8a7a4e); q.box(0.2, 0.5, -0.1, 0.8, 0.35, 0.7, 0x9a8a5a); q.box(-0.4, 0.4, 0.3, 0.3, 0.3, 0.3, 0x6f8a4a); },
  },
  camel: {
    r: 1.0, colors: [0xc89a62, 0x8a6a44],
    draw: q => {
      for (const [x, z] of [[0.28, 0.6], [-0.28, 0.6], [0.28, -0.6], [-0.28, -0.6]]) q.box(x, 0, z, 0.18, 1.2, 0.18, 0xc89a62);
      q.box(0, 1.15, 0, 0.7, 0.6, 1.6, 0xc89a62);                                   // Körper
      q.box(0, 1.75, -0.05, 0.5, 0.45, 0.6, 0xd0a46c);                              // Höcker
      q.box(0, 1.45, 0.95, 0.3, 0.9, 0.3, 0xc89a62);                                // Hals
      q.box(0, 2.25, 1.1, 0.32, 0.3, 0.55, 0xc89a62); q.box(0, 2.3, 1.38, 0.2, 0.15, 0.06, 0x3a2a1a);   // Kopf
      q.box(0, 1.5, 0, 0.74, 0.12, 0.8, 0xb8302a); q.box(0, 1.35, 0, 0.76, 0.1, 0.5, 0xf2c230);   // Satteldecke
      q.box(0, 0.9, -0.85, 0.08, 0.5, 0.08, 0x8a6a44);
    },
  },
  snowman: {
    r: 0.6, colors: [0xffffff, 0xff8a1a],
    draw: q => {
      q.box(0, 0, 0, 1.1, 0.9, 1.1, 0xffffff); q.box(0, 0.9, 0, 0.8, 0.7, 0.8, 0xf6f9fb); q.box(0, 1.6, 0, 0.55, 0.55, 0.55, 0xffffff);
      q.box(0, 1.8, 0.35, 0.12, 0.12, 0.35, 0xff8a1a); q.box(0, 2.15, 0, 0.6, 0.12, 0.6, 0x222222); q.box(0, 2.27, 0, 0.4, 0.35, 0.4, 0x222222);
    },
  },
  iceblock: {
    r: 0.6, colors: [0xbfeaff, 0xe8fbff],
    draw: q => { q.box(0, 0, 0, 1.0, 0.8, 1.0, 0xbfeaff); q.box(0.2, 0.8, -0.1, 0.6, 0.5, 0.6, 0xe0f6ff); },
  },
};

export const PROP_POINTS = 1;

export function createProps(scene, getWorld, { max = 600, radius = 2 } = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const meshes = {};
  for (const [kind, k] of Object.entries(KINDS)) {
    const q = createBoxBuilder();
    k.draw(q);
    const m = new THREE.InstancedMesh(q.build(), mat, max);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    m.setColorAt(0, new THREE.Color(0xffffff));            // Farbe je Exemplar (parkende Autos), sonst weiß
    scene.add(m);
    meshes[kind] = m;
  }

  const broken = new Set();
  let version = 0, drawnKey = '';
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0), white = new THREE.Color(0xffffff), tint = new THREE.Color();

  function* nearby(x, z, r) {
    const cx = Math.floor(x / CHUNK_M), cz = Math.floor(z / CHUNK_M);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      for (const pr of getWorld().chunk(cx + i, cz + j).props) if (!broken.has(pr.id)) yield pr;
    }
  }

  return {
    // Fahrzeug fährt durch Kleinteile: Rückgabe = zerbrochene Teile (mit Farben für Trümmer)
    hit(v) {
      const got = [];
      const reach0 = v.type.circleRadius + 0.6;
      for (const pr of nearby(v.x, v.z, 1)) {
        const k = KINDS[pr.kind];
        const reach = reach0 + k.r;
        if (Math.abs(pr.x - v.x) > reach || Math.abs(pr.z - v.z) > reach) continue;
        if (Math.hypot(pr.x - v.x, pr.z - v.z) > reach) continue;
        broken.add(pr.id);
        version++;
        got.push({ ...pr, colors: pr.tint != null ? [pr.tint, ...k.colors.slice(1)] : k.colors, heavy: !!k.heavy });
      }
      return got;
    },

    render(x, z) {
      const key = `${Math.floor(x / CHUNK_M)},${Math.floor(z / CHUNK_M)},${version}`;
      if (key === drawnKey) return;               // nur neu aufbauen, wenn sich etwas geändert hat
      drawnKey = key;
      const n = {};
      for (const kind in meshes) n[kind] = 0;
      for (const pr of nearby(x, z, radius)) {
        const m = meshes[pr.kind];
        if (n[pr.kind] >= max) continue;
        q.setFromAxisAngle(up, pr.yaw || 0);
        mtx.compose(p.set(pr.x, 0, pr.z), q, one);
        m.setColorAt(n[pr.kind], pr.tint != null ? tint.setHex(pr.tint) : white);
        m.setMatrixAt(n[pr.kind]++, mtx);
      }
      for (const kind in meshes) {
        const m = meshes[kind];
        m.count = n[kind]; m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },

    reset() { broken.clear(); version++; drawnKey = ''; },
  };
}
