// Alle Zahlen fürs Balancing an einem Ort. Einheiten: Meter, Sekunden, Radiant.
export const CFG = {
  step: 1 / 60,          // fester Physik-Takt
  maxSubSteps: 5,

  camera: {
    fov: 30,
    distance: 58,        // Abstand Kamera → Auto
    pitchDeg: 60,        // Neigung nach unten
    yawDeg: 45,          // Drehung (schräge Iso-Ansicht)
    lookAhead: 0.45,     // Sekunden Vorausschau
    follow: 5,           // wie schnell die Kamera folgt (höher = straffer)
    zoomBySpeed: 0.25,   // bei hohem Tempo ein Stück herauszoomen (Anteil)
  },

  drive: {
    steerRamp: 0.15,     // Sekunden bis voller Lenkeinschlag
    steerMinSpeed: 6,    // darunter wird die Lenkung schwächer
    steerMinFactor: 0.3, // … aber nie ganz null (sonst steckt man an der Wand fest)
    brake: 34,           // Bremsverzögerung
    reverseMax: 7,       // Rückwärts-Höchsttempo
    slideToForward: 0.6, // Anteil des Rutsch-Tempos, der beim Abfangen erhalten bleibt
    driftAngleDeg: 15,   // ab diesem Rutschwinkel entstehen Reifenspuren
  },

  ground: { grip: 1, drag: 1, speedMul: 1 },   // Standard-Untergrund (sonst pro Kachel, siehe world/tiles.js)

  collision: {
    bounce: 0.25,          // wie stark man von Wänden abprallt
    wallFriction: 0.04,    // Bremswirkung beim Entlangschrammen
    deflect: 0.35,         // wie stark sich das Auto an der Wand entlangdreht
    damageThreshold: 4,    // Aufprall-Tempo (m/s), ab dem es Schaden gibt
    damageFactor: 2,       // Schaden pro m/s darüber
  },

  world: {
    viewRadius: 2,         // Chunks rund um den Spieler (2 → 5×5 Chunks à 64 m)
  },

  render: {
    maxPixelRatio: 2,
    shadowSize: 2048,
    fogNear: 120,
    fogFar: 230,
    skidMarks: 700,
  },
};
