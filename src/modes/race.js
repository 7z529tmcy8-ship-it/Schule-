import * as THREE from 'three';

// Checkpoint-Rennen (Zeitfahren): ein Rundkurs aus leuchtenden Toren. Fahr der Reihe nach hindurch –
// jedes Tor bringt Punkte, Zeit und eine Kombo (schnell hintereinander = mehr), eine ganze Runde gibt
// einen Bonus und zählt die Rundenzeit. Die Uhr läuft ab; jedes Tor füllt sie wieder. Die Polizei jagt
// wie immer. Funktioniert auf allen Karten (Tore werden auf befahrbaren Kacheln gesucht), am besten auf
// offenen Karten mit wenig Hindernissen (z. B. Prärie).

const GATES = 8;                 // Tore pro Runde
const RADIUS = 150;              // Radius des Rundkurses um den Start
const PASS = 9;                  // so nah muss man am Tor vorbei, damit es zählt
const START_TIME = 42;           // Startzeit in Sekunden
const GATE_TIME = 5.5;           // Zeitgutschrift pro Tor
const LAP_TIME = 10;             // zusätzliche Zeit für eine volle Runde
const TIME_CAP = 55;            // Zeit kann nicht über diesen Wert steigen
const COMBO_WINDOW = 7;          // so schnell muss das nächste Tor kommen, damit die Kombo steigt
const COMBO_MAX = 9;
const COL = { next: 0xffd23c, soon: 0x2fd3e0, far: 0x33506e };   // gold = nächstes, cyan = übernächstes, blau = später

// Ein Tor: Bodenring, zwei Pfosten, Querbalken (Torbogen) und eine Lichtsäule. Eigene Materialien je Tor,
// damit der Status (nächstes/übernächstes/später) einzeln eingefärbt werden kann.
function makeGate() {
  const g = new THREE.Group();
  const glow = new THREE.MeshBasicMaterial({ color: COL.far, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  const solid = new THREE.MeshBasicMaterial({ color: COL.far });
  const ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.8, 32), glow);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 40, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: COL.far, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  col.position.y = 20;
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 8, 0.7), solid); postL.position.set(-4.6, 4, 0);
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 8, 0.7), solid); postR.position.set(4.6, 4, 0);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(10, 1, 0.7), solid); bar.position.set(0, 8, 0);
  g.add(ring, col, postL, postR, bar);
  g.userData = { glow, solid, colMat: col.material, ring };
  g.visible = false;
  return g;
}

export function createRace(scene) {
  const gates = Array.from({ length: GATES }, makeGate);
  for (const g of gates) scene.add(g);

  const S = { on: false, idx: 0, lap: 1, time: START_TIME, total: 0, combo: 0, comboT: 0,
    lapT: 0, bestLap: 0, pts: [] };

  // Eine befahrbare Stelle nahe (x,z) suchen (wie beim Kurier): erst streng (spawnbar), sonst locker.
  function freeSpot(world, x, z, rand) {
    for (const strict of [true, false]) for (let t = 0; t < 60; t++) {
      const dx = t === 0 ? 0 : (rand() * 2 - 1) * 30, dz = t === 0 ? 0 : (rand() * 2 - 1) * 30;
      const X = x + dx, Z = z + dz;
      const ok = strict ? world.spawnable(X, Z)
        : (!world.blockedAt(X, Z) && world.solidsNear(X, Z, 3).length === 0 &&
           ![world.T.SEA, world.T.WATER, world.T.CANYON, world.T.ICE].includes(world.tileAt(X, Z)));
      if (ok) return { x: X, z: Z };
    }
    return { x, z };
  }

  // Rundkurs bauen: GATES Tore ringförmig um den Start, jeweils auf eine freie Stelle gefangen.
  function buildCircuit(world, player, rand = Math.random) {
    const cx = player.x, cz = player.z, a0 = rand() * Math.PI * 2;
    S.pts = [];
    for (let i = 0; i < GATES; i++) {
      const a = a0 + (i / GATES) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const r = RADIUS * (0.82 + rand() * 0.36);
      const spot = freeSpot(world, cx + Math.cos(a) * r, cz + Math.sin(a) * r, rand);
      S.pts.push(spot);
      gates[i].position.set(spot.x, 0, spot.z);
      // Tor quer zur Fahrtrichtung (zeigt zum nächsten Tor) ausrichten
    }
    for (let i = 0; i < GATES; i++) {
      const nx = S.pts[(i + 1) % GATES], p = S.pts[i];
      gates[i].rotation.y = Math.atan2(nx.x - p.x, nx.z - p.z);
      gates[i].visible = true;
    }
    paint();
  }

  // Tore nach Status einfärben: nächstes = gold (hell), übernächstes = cyan, Rest = blau (dezent).
  function paint() {
    for (let i = 0; i < GATES; i++) {
      const rel = (i - S.idx + GATES) % GATES;
      const c = rel === 0 ? COL.next : rel === 1 ? COL.soon : COL.far;
      const d = gates[i].userData;
      d.glow.color.setHex(c); d.solid.color.setHex(c); d.colMat.color.setHex(c);
      d.glow.opacity = rel === 0 ? 0.95 : rel === 1 ? 0.7 : 0.45;
      d.colMat.opacity = rel === 0 ? 0.18 : rel === 1 ? 0.1 : 0.05;
    }
  }

  return {
    get state() { return S; },
    get active() { return S.on; },
    GATES,
    start(world, player) {
      Object.assign(S, { on: true, idx: 0, lap: 1, time: START_TIME, total: 0, combo: 0, comboT: 0, lapT: 0, bestLap: 0 });
      buildCircuit(world, player);
    },
    stop() { S.on = false; for (const g of gates) g.visible = false; },
    clear() { S.on = false; for (const g of gates) g.visible = false; },
    // Ziel des nächsten Tors (für HUD-Pfeil und Entfernung)
    get target() { return S.pts[S.idx] ?? null; },
    update(dt, player) {
      if (!S.on) return null;
      S.time -= dt; S.total += dt; S.lapT += dt; S.comboT -= dt;
      if (S.comboT <= 0) S.combo = 0;
      if (S.time <= 0) { S.time = 0; S.on = false; for (const g of gates) g.visible = false; return { type: 'timeout' }; }
      const g = S.pts[S.idx];
      if (g && Math.hypot(player.x - g.x, player.z - g.z) < PASS) {
        S.combo = S.comboT > 0 ? Math.min(COMBO_MAX, S.combo + 1) : 1;
        S.comboT = COMBO_WINDOW;
        S.time = Math.min(TIME_CAP, S.time + GATE_TIME);
        S.idx++;
        if (S.idx >= GATES) {                                  // Runde voll
          S.idx = 0;
          const lap = S.lapT, first = S.bestLap === 0, best = first || lap < S.bestLap;
          if (best) S.bestLap = lap;
          S.lapT = 0;
          const done = S.lap;
          S.lap++;
          S.time = Math.min(TIME_CAP, S.time + LAP_TIME);
          paint();
          return { type: 'lap', lap: done, lapTime: lap, bestLap: S.bestLap, newBest: best && !first, combo: S.combo };
        }
        paint();
        return { type: 'gate', idx: S.idx, combo: S.combo, lap: S.lap };
      }
      return null;
    },
    render(t) {
      if (!S.on) return;
      const p = 0.5 + 0.5 * Math.sin(t * 3);
      for (let i = 0; i < GATES; i++) {
        if (!gates[i].visible) continue;
        const rel = (i - S.idx + GATES) % GATES;
        gates[i].userData.ring.scale.setScalar(1 + (rel === 0 ? p * 0.12 : 0.02));
      }
    },
  };
}
