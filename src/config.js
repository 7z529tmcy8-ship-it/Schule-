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
    vehicleBounce: 0.3,    // Abprallen bei Fahrzeug gegen Fahrzeug
    vehicleDamageFactor: 1.6,
  },

  police: {
    maxCops: 3,            // Etappe 3: feste Anzahl (ab Etappe 4 je nach Fahndungsstufe)
    firstSpawn: 2,         // Sekunden bis zum ersten Streifenwagen
    spawnEvery: 2.5,
    spawnMin: 45, spawnMax: 60,   // Abstand zum Spieler beim Erscheinen
    despawn: 95,           // weiter weg → verschwindet (und kommt neu)
    thinkEvery: 0.2,       // KI denkt nur alle 0,2 s → reagiert absichtlich etwas träge
    leadMax: 1.2,          // max. Vorhersage in Sekunden
    feelerFront: 10, feelerSide: 7, feelerAngleDeg: 25,
    stuckTime: 1.2, reverseTime: 1.0,
    wreckTime: 6,          // so lange bleibt ein Wrack liegen
  },

  explosion: { radius: 6, push: 14, damage: 18 },

  world: {
    viewRadius: 2,         // Chunks rund um den Spieler (2 → 5×5 Chunks à 64 m)
  },

  render: {
    maxPixelRatio: 2,
    shadowSize: 2048,
    fogNear: 120,
    fogFar: 230,
    skidMarks: 1500,
    particles: 700,
  },
};
