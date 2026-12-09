// Alle Zahlen fürs Balancing an einem Ort. Einheiten: Meter, Sekunden, Radiant.
export const CFG = {
  step: 1 / 60,          // fester Physik-Takt
  maxSubSteps: 5,

  camera: {
    fov: 30,
    distance: 70,        // Abstand Kamera → Auto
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

  // Dein Auto hält mehr aus: aller Schaden am Spieler wird damit multipliziert
  playerDamageMul: 0.55,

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
    firstSpawn: 2,         // Sekunden bis zum ersten Streifenwagen
    spawnMin: 45, spawnMax: 60,   // Abstand zum Spieler beim Erscheinen
    despawn: 95,           // weiter weg → verschwindet (und kommt neu)
    thinkEvery: 0.2,       // KI denkt nur alle 0,2 s → reagiert absichtlich etwas träge
    leadMax: 1.2,          // max. Vorhersage in Sekunden
    feelerFront: 10, feelerSide: 7, feelerAngleDeg: 25,
    stuckTime: 1.2, reverseTime: 1.0,
    wreckTime: 6,          // so lange bleibt ein Wrack liegen
  },

  // Fahndung: Hitze steigt mit der Zeit und mit Zerstörung, Stufen ab diesen Hitze-Werten.
  // mix = Wahrscheinlichkeit je Fahrzeugtyp beim Erscheinen
  wanted: {
    perSecond: 1,
    perCop: 8,             // zerstörter Verfolger
    perHeavy: 12,          // zerstörter Transporter / Jeep
    levels: [
      { heat: 0, maxCops: 3, spawnEvery: 2.5, mix: { streife: 1 } },
      { heat: 30, maxCops: 6, spawnEvery: 2.0, mix: { streife: 0.6, abfang: 0.4 } },
      { heat: 80, maxCops: 9, spawnEvery: 1.5, mix: { streife: 0.4, abfang: 0.25, transporter: 0.35 }, roadblocks: true },
      { heat: 150, maxCops: 12, spawnEvery: 1.1, mix: { streife: 0.3, abfang: 0.2, transporter: 0.2, jeep: 0.3 }, roadblocks: true },
      { heat: 250, maxCops: 14, spawnEvery: 1.0, mix: { streife: 0.3, abfang: 0.2, transporter: 0.2, jeep: 0.3 }, roadblocks: true, heli: 1, yeti: 1 },
      { heat: 400, maxCops: 16, spawnEvery: 0.9, mix: { streife: 0.25, abfang: 0.25, transporter: 0.2, jeep: 0.3 }, roadblocks: true, heli: 1, tanks: 2, yeti: 1, crates: true, fastRepair: true },
      // Stufe 7: der Babyöl-Boss jagt mit (hinterlässt eine weiße Spur ohne Schaden)
      { heat: 600, maxCops: 16, spawnEvery: 0.85, mix: { streife: 0.25, abfang: 0.25, transporter: 0.2, jeep: 0.3 }, roadblocks: true, heli: 1, tanks: 2, yeti: 1, boss: 1, crates: true, fastRepair: true },
      // Stufe 8: Aliens – zäh und schwer
      { heat: 850, maxCops: 18, spawnEvery: 0.8, mix: { streife: 0.2, abfang: 0.25, transporter: 0.2, jeep: 0.35 }, roadblocks: true, heli: 1, tanks: 2, yeti: 1, boss: 1, aliens: 2, crates: true, fastRepair: true },
    ],
    perBig: 25,            // Hubschrauber / Panzer zerstört
    roadblockEvery: [12, 18],   // Sekunden (zufällig dazwischen)
    roadblockAhead: 50,         // so weit vor dem Spieler
    roadblockRelease: 16,       // ab diesem Abstand fährt die Sperre los
  },

  score: {
    perSecond: 1,          // × Fahndungsstufe
    perCop: 10,            // × Fahndungsstufe × Kombo
    perHeavy: 20,          // Transporter / Jeep, × Stufe × Kombo
    nearMiss: 5,           // Verfolger crasht, kurz nachdem er dir ganz nah war (ohne dich zu treffen)
    comboWindow: 3,        // Sekunden für die nächste Zerstörung in der Kombo
    comboMax: 5,
    pointsPerBonusCoin: 100,   // Bonus-Münzen am Ende: 1 pro 100 Punkte
  },

  coins: { magnet: 1.5 },

  heli: {
    hp: 60, height: 15, speed: 26, follow: 1.6,
    dropEvery: 6,          // Nagelband alle x Sekunden
    respawn: 20,           // nach Abschuss kommt ein neuer
  },
  spikes: { length: 7, width: 1.2, life: 14, damage: 12, flatTime: 3 },
  tank: {
    fireEvery: 4, range: 50, flight: 1.2,   // Granate fliegt 1,2 s; so lange ist der Warnkreis sichtbar
    blast: { radius: 4.5, push: 18, damage: 55 },
  },
  bigPoints: 100,          // Hubschrauber / Panzer zerstört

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
