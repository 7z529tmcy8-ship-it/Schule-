// Alle Zahlen fürs Balancing an einem Ort. Einheiten: Meter, Sekunden, Radiant.
export const CFG = {
  step: 1 / 60,          // fester Physik-Takt
  maxSubSteps: 5,

  camera: {
    fov: 30,
    distance: 58,        // Abstand Kamera → Auto
    pitchDeg: 55,        // Neigung nach unten
    yawDeg: 45,          // Drehung (schräge Iso-Ansicht)
    lookAhead: 0.45,     // Sekunden Vorausschau
    follow: 5,           // wie schnell die Kamera folgt (höher = straffer)
    zoomBySpeed: 0.25,   // bei hohem Tempo ein Stück herauszoomen (Anteil)
  },

  drive: {
    steerRamp: 0.15,     // Sekunden bis voller Lenkeinschlag
    steerMinSpeed: 6,    // darunter wird die Lenkung schwächer
    brake: 34,           // Bremsverzögerung
    reverseMax: 7,       // Rückwärts-Höchsttempo
    slideToForward: 0.6, // Anteil des Rutsch-Tempos, der beim Abfangen erhalten bleibt
    driftAngleDeg: 15,   // ab diesem Rutschwinkel entstehen Reifenspuren
  },

  ground: { grip: 1, drag: 1, speedMul: 1 },   // Untergrund (ab Etappe 2 pro Kachel)

  render: {
    maxPixelRatio: 2,
    shadowSize: 2048,
    fogNear: 110,
    fogFar: 260,
    skidMarks: 700,
  },
};
