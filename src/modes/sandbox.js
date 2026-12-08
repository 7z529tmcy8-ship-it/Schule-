import * as THREE from 'three';

// Spielplatz-Baumodus: eigene kleine Karte auf begrenzter Fläche bauen.
// Teile werden auf ein Raster gesetzt (ein Teil pro Zelle), als Mesh dargestellt und als Physik
// (Rampen, Boost-Pads, feste Hindernisse) exportiert. Das Layout wird im Spielstand gespeichert.

const CELL = 8;                 // Rastergröße in Metern
const AR = 9;                   // Arena: Zellen von -AR..AR (hier 19×19 Zellen ≈ 152 m)
const EDGE = (AR + 0.5) * CELL; // innerer Rand der Begrenzungsmauer
const WALL_T = 3, WALL_H = 4;   // Begrenzungsmauer

// Teile-Katalog. kind: 'ramp' (Sprungschanze), 'boost' (Turbo-Pad), 'solid' (festes Hindernis).
export const PIECES = {
  rampS: { kind: 'ramp', label: 'Schanze', power: 0.9, w: 6, len: 7, h: 2.2 },
  rampM: { kind: 'ramp', label: 'Schanze+', power: 1.15, w: 6.5, len: 9, h: 3.4 },
  rampL: { kind: 'ramp', label: 'Mega', power: 1.5, w: 7, len: 12, h: 5.2 },
  boost: { kind: 'boost', label: 'Boost', w: 4, len: 7 },
  block: { kind: 'solid', label: 'Block', w: 6, d: 6, h: 3 },
  wall: { kind: 'solid', label: 'Wand', w: 11, d: 1.4, h: 3 },
};
export const PIECE_ORDER = ['rampS', 'rampM', 'rampL', 'boost', 'block', 'wall'];

// Dreiecks-Prisma als Rampe: steigt in +z von 0 auf H (vor dem Drehen). Breite W, Länge L.
function rampPrism(W, L, H) {
  const x = W / 2, z = L / 2;
  const v = [
    -x, 0, -z, x, 0, -z, x, 0, z, -x, 0, z,   // 0-3 Boden
    -x, H, z, x, H, z,                          // 4-5 Abriss-Oberkante (bei +z)
  ];
  const f = [
    0, 1, 5, 0, 5, 4,     // Fahrfläche (schräg)
    3, 2, 1, 3, 1, 0,     // Boden
    4, 5, 2, 4, 2, 3,     // Rückwand (senkrecht, bei +z)
    0, 4, 3,              // linke Dreiecksseite
    1, 2, 5,              // rechte Dreiecksseite
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(f);
  g.computeVertexNormals();
  return g;
}

function buildMesh(type) {
  const P = PIECES[type], g = new THREE.Group();
  if (P.kind === 'ramp') {
    const body = new THREE.Mesh(rampPrism(P.w, P.len, P.h), new THREE.MeshLambertMaterial({ color: 0xf2b42a }));
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    // schwarze Warnstreifen auf der Abriss-Oberkante
    for (let i = -1; i <= 1; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(P.w / 3.4, 0.12, 0.7), new THREE.MeshLambertMaterial({ color: 0x1a1a1a }));
      s.position.set(i * P.w / 3.2, P.h + 0.02, P.len / 2 - 0.5);
      g.add(s);
    }
  } else if (P.kind === 'boost') {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(P.w, 0.3, P.len), new THREE.MeshBasicMaterial({ color: 0x14202e }));
    pad.position.y = 0.15; g.add(pad);
    for (let i = 0; i < 3; i++) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(P.w * 0.7, 0.34, 1), new THREE.MeshBasicMaterial({ color: 0x29e0ff }));
      ch.position.set(0, 0.17, -P.len / 2 + 1.2 + i * 2.2); g.add(ch);
    }
  } else {                       // solid: Block oder Wand
    const col = type === 'wall' ? 0xca6a32 : 0x9aa3ad;
    const box = new THREE.Mesh(new THREE.BoxGeometry(P.w, P.h, P.d), new THREE.MeshLambertMaterial({ color: col }));
    box.position.y = P.h / 2; box.castShadow = true; box.receiveShadow = true; g.add(box);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(P.w + 0.2, 0.3, P.d + 0.2), new THREE.MeshLambertMaterial({ color: 0x3a3f46 }));
    cap.position.y = P.h; g.add(cap);
  }
  return g;
}

export function createSandbox(scene) {
  const group = new THREE.Group();
  const piecesLayer = new THREE.Group();
  const buildLayer = new THREE.Group();             // Raster + Rand-Hervorhebung, nur im Baumodus sichtbar
  group.add(piecesLayer, buildLayer);
  scene.add(group);
  group.visible = false;

  let pieces = [];                                   // { type, cx, cz, rot }
  const meshByKey = new Map();                       // "cx,cz" -> mesh (für schnelles Entfernen)
  const physics = { ramps: [], boosts: [], solids: [] };

  // Begrenzungsmauer (Mesh + Physik)
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x4a5560 });
  const boundSolids = [
    { minX: -EDGE - WALL_T, maxX: -EDGE, minZ: -EDGE - WALL_T, maxZ: EDGE + WALL_T },
    { minX: EDGE, maxX: EDGE + WALL_T, minZ: -EDGE - WALL_T, maxZ: EDGE + WALL_T },
    { minX: -EDGE, maxX: EDGE, minZ: -EDGE - WALL_T, maxZ: -EDGE },
    { minX: -EDGE, maxX: EDGE, minZ: EDGE, maxZ: EDGE + WALL_T },
  ];
  for (const s of boundSolids) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(s.maxX - s.minX, WALL_H, s.maxZ - s.minZ), wallMat);
    w.position.set((s.minX + s.maxX) / 2, WALL_H / 2, (s.minZ + s.maxZ) / 2);
    w.receiveShadow = true; group.add(w);
  }

  // Bau-Raster (dünne Linien) im Baumodus
  const gridMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 });
  const gpts = [];
  for (let i = -AR; i <= AR + 1; i++) {
    const a = (i - 0.5) * CELL;
    gpts.push(a, 0.05, -EDGE, a, 0.05, EDGE, -EDGE, 0.05, a, EDGE, 0.05, a);
  }
  const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gpts, 3)), gridMat);
  buildLayer.add(grid);

  const keyOf = (cx, cz) => `${cx},${cz}`;
  const inArena = (cx, cz) => cx >= -AR && cx <= AR && cz >= -AR && cz <= AR;

  function addMesh(p) {
    const m = buildMesh(p.type);
    m.position.set(p.cx * CELL, 0, p.cz * CELL);
    m.rotation.y = p.rot * Math.PI / 2;
    piecesLayer.add(m);
    meshByKey.set(keyOf(p.cx, p.cz), m);
  }

  // Physik-Arrays aus den Teilen neu aufbauen (Rampen/Boosts/Hindernisse); Begrenzungsmauer bleibt immer dabei.
  function rebuildPhysics() {
    physics.ramps.length = 0; physics.boosts.length = 0; physics.solids.length = 0;
    for (const s of boundSolids) physics.solids.push(s);
    for (const p of pieces) {
      const P = PIECES[p.type], x = p.cx * CELL, z = p.cz * CELL, yaw = p.rot * Math.PI / 2;
      if (P.kind === 'ramp') physics.ramps.push({ x, z, yaw, power: P.power });
      else if (P.kind === 'boost') physics.boosts.push({ x, z, yaw });
      else {
        const horiz = p.rot % 2 === 0, w = (horiz ? P.w : P.d) / 2, d = (horiz ? P.d : P.w) / 2;
        physics.solids.push({ minX: x - w, maxX: x + w, minZ: z - d, maxZ: z + d });
      }
    }
  }

  function rebuildAll() {
    piecesLayer.clear(); meshByKey.clear();
    for (const p of pieces) addMesh(p);
    rebuildPhysics();
  }

  return {
    get physics() { return physics; },
    CELL, AR, EDGE,
    // Welt-Position (Meter) -> Rasterzelle
    cellAt(x, z) { return { cx: Math.round(x / CELL), cz: Math.round(z / CELL) }; },
    load(save) {
      const data = save.sandbox && Array.isArray(save.sandbox.pieces) ? save.sandbox.pieces : null;
      pieces = (data ?? defaultLayout()).filter(p => PIECES[p.type] && inArena(p.cx, p.cz)).map(p => ({ type: p.type, cx: p.cx | 0, cz: p.cz | 0, rot: (p.rot | 0) % 4 }));
      rebuildAll();
    },
    store(save) { save.sandbox = { pieces: pieces.map(p => ({ type: p.type, cx: p.cx, cz: p.cz, rot: p.rot })) }; },
    show() { group.visible = true; },
    hide() { group.visible = false; },
    setBuildView(on) { buildLayer.visible = on; },
    // Teil setzen (oder vorhandenes in derselben Zelle ersetzen). Gibt true zurück, wenn etwas geändert wurde.
    place(type, cx, cz, rot) {
      if (!PIECES[type] || !inArena(cx, cz)) return false;
      this.removeCell(cx, cz);
      const p = { type, cx, cz, rot: (rot | 0) % 4 };
      pieces.push(p); addMesh(p); rebuildPhysics();
      return true;
    },
    removeCell(cx, cz) {
      const k = keyOf(cx, cz), m = meshByKey.get(k);
      if (!m) return false;
      piecesLayer.remove(m); meshByKey.delete(k);
      pieces = pieces.filter(p => !(p.cx === cx && p.cz === cz));
      rebuildPhysics();
      return true;
    },
    hasCell(cx, cz) { return meshByKey.has(keyOf(cx, cz)); },
    clearAll() { pieces = []; rebuildAll(); },
    count() { return pieces.length; },
    render() {},
  };
}

// Eine kleine Beispiel-Strecke beim allerersten Mal (damit man gleich etwas zum Fahren hat).
function defaultLayout() {
  return [
    { type: 'boost', cx: 0, cz: -4, rot: 0 },
    { type: 'rampM', cx: 0, cz: -1, rot: 0 },
    { type: 'block', cx: 0, cz: 2, rot: 0 },
    { type: 'rampL', cx: -4, cz: 2, rot: 1 },
    { type: 'wall', cx: 4, cz: 0, rot: 1 },
    { type: 'boost', cx: -6, cz: 2, rot: 1 },
  ];
}
