import * as THREE from 'three';

// Spielplatz-Baumodus: eigene kleine Karte auf begrenzter Fläche bauen.
// Teile liegen auf einem Raster (ein Teil pro Zelle), werden als Mesh dargestellt und als Physik
// (Rampen, Boost-Pads, Prellböcke, feste Hindernisse) exportiert. Das Layout wird im Spielstand gespeichert.
// Teile lassen sich antippen (auswählen), einzeln drehen, verschieben und löschen.

const CELL = 8;                 // Rastergröße in Metern
const AR = 9;                   // Arena: Zellen von -AR..AR (hier 19×19 Zellen ≈ 152 m)
const EDGE = (AR + 0.5) * CELL; // innerer Rand der Begrenzungsmauer
const WALL_T = 3, WALL_H = 4;   // Begrenzungsmauer

// Teile-Katalog. kind: 'ramp' (Schanze), 'launch' (Katapult, senkrecht), 'boost' (Pad),
// 'gate' (Boost-Tor zum Durchfahren), 'bumper' (Prellbock), 'solid' (festes Hindernis).
export const PIECES = {
  rampS: { kind: 'ramp', label: 'Schanze', power: 0.9, w: 6, len: 7, h: 2.2 },
  rampM: { kind: 'ramp', label: 'Schanze+', power: 1.15, w: 6.5, len: 9, h: 3.4 },
  rampL: { kind: 'ramp', label: 'Mega', power: 1.5, w: 7, len: 12, h: 5.2 },
  rampXL: { kind: 'ramp', label: 'Super', power: 2.1, w: 7.5, len: 16, h: 7.6 },
  katapult: { kind: 'launch', label: 'Katapult', power: 1.4, w: 6, len: 6 },
  boost: { kind: 'boost', label: 'Boost', w: 4, len: 7 },
  gate: { kind: 'gate', label: 'Boost-Tor', w: 8, len: 4, h: 5.4 },
  bumper: { kind: 'bumper', label: 'Prellbock', r: 2.8 },
  lagune: { kind: 'water', label: 'Lagune', w: 8, d: 8 },
  fluss: { kind: 'water', label: 'Fluss', w: 24, d: 8 },
  block: { kind: 'solid', label: 'Block', w: 6, d: 6, h: 3 },
  wall: { kind: 'solid', label: 'Wand', w: 11, d: 1.4, h: 3 },
};
export const PIECE_ORDER = ['rampS', 'rampM', 'rampL', 'rampXL', 'katapult', 'boost', 'gate', 'bumper', 'lagune', 'fluss', 'block', 'wall'];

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
    for (let i = -1; i <= 1; i++) {   // schwarze Warnstreifen auf der Abriss-Oberkante
      const s = new THREE.Mesh(new THREE.BoxGeometry(P.w / 3.4, 0.12, 0.7), new THREE.MeshLambertMaterial({ color: 0x1a1a1a }));
      s.position.set(i * P.w / 3.2, P.h + 0.02, P.len / 2 - 0.5);
      g.add(s);
    }
  } else if (P.kind === 'launch') {
    // Katapult: dunkle Platte mit rot-weißem Rand und großem Pfeil nach oben (senkrechter Absprung)
    const base = new THREE.Mesh(new THREE.BoxGeometry(P.w, 0.5, P.len), new THREE.MeshLambertMaterial({ color: 0x24262b }));
    base.position.y = 0.25; base.receiveShadow = true; g.add(base);
    const ring = new THREE.Mesh(new THREE.BoxGeometry(P.w - 0.8, 0.54, P.len - 0.8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    ring.position.y = 0.26; g.add(ring);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(P.w - 2, 0.58, P.len - 2), new THREE.MeshBasicMaterial({ color: 0x24262b }));
    inner.position.y = 0.27; g.add(inner);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3, 4), new THREE.MeshBasicMaterial({ color: 0xffd21f }));
    cone.position.y = 2.1; cone.rotation.y = Math.PI / 4; g.add(cone);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 1.1), new THREE.MeshBasicMaterial({ color: 0xffd21f }));
    stem.position.y = 0.9; g.add(stem);
  } else if (P.kind === 'boost') {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(P.w, 0.3, P.len), new THREE.MeshBasicMaterial({ color: 0x14202e }));
    pad.position.y = 0.15; g.add(pad);
    for (let i = 0; i < 3; i++) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(P.w * 0.7, 0.34, 1), new THREE.MeshBasicMaterial({ color: 0x29e0ff }));
      ch.position.set(0, 0.17, -P.len / 2 + 1.2 + i * 2.2); g.add(ch);
    }
  } else if (P.kind === 'gate') {
    // Boost-Tor: Bogen zum Durchfahren (nur Optik, blockiert nicht) über einem Turbo-Pad
    const pad = new THREE.Mesh(new THREE.BoxGeometry(P.w - 1.5, 0.3, P.len), new THREE.MeshBasicMaterial({ color: 0x14202e }));
    pad.position.y = 0.15; g.add(pad);
    for (let i = 0; i < 2; i++) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(P.w - 3, 0.34, 1), new THREE.MeshBasicMaterial({ color: 0x29e0ff }));
      ch.position.set(0, 0.17, -P.len / 2 + 1.1 + i * 1.8); g.add(ch);
    }
    const postMat = new THREE.MeshLambertMaterial({ color: 0x1f6f8b });
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, P.h, 0.8), postMat);
      post.position.set(sx * (P.w / 2 - 0.4), P.h / 2, 0); post.castShadow = true; g.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(P.w, 0.8, 0.8), new THREE.MeshBasicMaterial({ color: 0x29e0ff }));
    bar.position.y = P.h; g.add(bar);
  } else if (P.kind === 'bumper') {
    // Prellbock: Pinball-Bumper (rot-weiß), schleudert das Auto weg
    const body = new THREE.Mesh(new THREE.CylinderGeometry(P.r, P.r + 0.3, 1.6, 16), new THREE.MeshLambertMaterial({ color: 0xff3b30 }));
    body.position.y = 0.8; body.castShadow = true; g.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(P.r + 0.05, P.r + 0.05, 0.5, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    band.position.y = 1.0; g.add(band);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(P.r - 0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffd21f }));
    dome.position.y = 1.6; g.add(dome);
  } else if (P.kind === 'water') {
    // Lagune / Fluss: flaches Wasser zum Drüberspringen (blockiert nicht, aber reinfallen = Reset)
    const water = new THREE.Mesh(new THREE.BoxGeometry(P.w, 0.5, P.d), new THREE.MeshLambertMaterial({ color: 0x2aa6d6 }));
    water.position.y = 0.05; g.add(water);
    const deep = new THREE.Mesh(new THREE.BoxGeometry(P.w - 1.4, 0.54, P.d - 1.4), new THREE.MeshLambertMaterial({ color: 0x1b6f9e }));
    deep.position.y = 0.06; g.add(deep);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(P.w + 0.6, 0.3, P.d + 0.6), new THREE.MeshLambertMaterial({ color: 0xe6dcc0 }));
    rim.position.y = 0.02; g.add(rim);
    water.renderOrder = 1; deep.renderOrder = 2;
  } else {   // solid: Block oder Wand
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
  const buildLayer = new THREE.Group();             // Raster + Auswahl-Ring, nur im Baumodus sichtbar
  group.add(piecesLayer, buildLayer);
  scene.add(group);
  group.visible = false;

  let pieces = [];                                   // { type, cx, cz, rot, mesh }
  const cells = new Map();                           // "cx,cz" -> piece
  const physics = { ramps: [], boosts: [], solids: [], bumpers: [], waters: [] };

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

  // Bau-Raster (dünne Linien)
  const gridMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 });
  const gpts = [];
  for (let i = -AR; i <= AR + 1; i++) {
    const a = (i - 0.5) * CELL;
    gpts.push(a, 0.05, -EDGE, a, 0.05, EDGE, -EDGE, 0.05, a, EDGE, 0.05, a);
  }
  buildLayer.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gpts, 3)), gridMat));

  // Auswahl-Ring (liegt flach, leuchtet)
  const ring = new THREE.Mesh(new THREE.RingGeometry(CELL * 0.46, CELL * 0.6, 24), new THREE.MeshBasicMaterial({ color: 0xffd21f, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; ring.visible = false;
  buildLayer.add(ring);

  const keyOf = (cx, cz) => `${cx},${cz}`;
  const inArena = (cx, cz) => cx >= -AR && cx <= AR && cz >= -AR && cz <= AR;

  function addMesh(p) {
    const m = buildMesh(p.type);
    m.position.set(p.cx * CELL, 0, p.cz * CELL);
    m.rotation.y = p.rot * Math.PI / 2;
    piecesLayer.add(m);
    p.mesh = m;
    cells.set(keyOf(p.cx, p.cz), p);
  }

  // Physik-Arrays neu aufbauen; Begrenzungsmauer bleibt immer dabei.
  function rebuildPhysics() {
    physics.ramps.length = 0; physics.boosts.length = 0; physics.solids.length = 0; physics.bumpers.length = 0; physics.waters.length = 0;
    for (const s of boundSolids) physics.solids.push(s);
    for (const p of pieces) {
      const P = PIECES[p.type], x = p.cx * CELL, z = p.cz * CELL, yaw = p.rot * Math.PI / 2;
      if (P.kind === 'ramp') physics.ramps.push({ x, z, yaw, power: P.power });
      else if (P.kind === 'launch') physics.ramps.push({ x, z, yaw, power: P.power, launch: true });
      else if (P.kind === 'boost' || P.kind === 'gate') physics.boosts.push({ x, z, yaw });
      else if (P.kind === 'bumper') physics.bumpers.push({ x, z, r: P.r });
      else if (P.kind === 'water') {
        const horiz = p.rot % 2 === 0, w = (horiz ? P.w : P.d) / 2, d = (horiz ? P.d : P.w) / 2;
        physics.waters.push({ minX: x - w, maxX: x + w, minZ: z - d, maxZ: z + d });
      } else {
        const horiz = p.rot % 2 === 0, w = (horiz ? P.w : P.d) / 2, d = (horiz ? P.d : P.w) / 2;
        physics.solids.push({ minX: x - w, maxX: x + w, minZ: z - d, maxZ: z + d });
      }
    }
  }

  function rebuildAll() {
    piecesLayer.clear(); cells.clear();
    for (const p of pieces) addMesh(p);
    rebuildPhysics();
  }

  function moveRing(p) {
    if (!p) { ring.visible = false; return; }
    ring.position.set(p.cx * CELL, 0.12, p.cz * CELL); ring.visible = true;
  }

  return {
    get physics() { return physics; },
    CELL, AR, EDGE,
    cellAt(x, z) { return { cx: Math.round(x / CELL), cz: Math.round(z / CELL) }; },
    inArena,
    load(save) {
      const data = save.sandbox && Array.isArray(save.sandbox.pieces) ? save.sandbox.pieces : null;
      pieces = (data ?? defaultLayout()).filter(p => PIECES[p.type] && inArena(p.cx, p.cz)).map(p => ({ type: p.type, cx: p.cx | 0, cz: p.cz | 0, rot: (p.rot | 0) % 4 }));
      rebuildAll();
    },
    store(save) { save.sandbox = { pieces: pieces.map(p => ({ type: p.type, cx: p.cx, cz: p.cz, rot: p.rot })) }; },
    show() { group.visible = true; },
    hide() { group.visible = false; },
    setBuildView(on) { buildLayer.visible = on; if (!on) ring.visible = false; },
    pieceAt(cx, cz) { return cells.get(keyOf(cx, cz)) ?? null; },
    cellFree(cx, cz) { return inArena(cx, cz) && !cells.has(keyOf(cx, cz)); },
    // Teil setzen (freie Zelle). Gibt das Teil zurück oder null.
    place(type, cx, cz, rot) {
      if (!PIECES[type] || !this.cellFree(cx, cz)) return null;
      const p = { type, cx, cz, rot: (rot | 0) % 4 };
      pieces.push(p); addMesh(p); rebuildPhysics();
      return p;
    },
    rotatePiece(p) { p.rot = (p.rot + 1) % 4; p.mesh.rotation.y = p.rot * Math.PI / 2; rebuildPhysics(); },
    // Teil auf eine freie Zelle verschieben. true bei Erfolg.
    movePiece(p, cx, cz) {
      if (!this.cellFree(cx, cz)) return false;
      cells.delete(keyOf(p.cx, p.cz));
      p.cx = cx; p.cz = cz;
      p.mesh.position.set(cx * CELL, 0, cz * CELL);
      cells.set(keyOf(cx, cz), p);
      rebuildPhysics(); moveRing(p);
      return true;
    },
    removePiece(p) {
      piecesLayer.remove(p.mesh); cells.delete(keyOf(p.cx, p.cz));
      pieces = pieces.filter(q => q !== p);
      rebuildPhysics(); ring.visible = false;
    },
    highlight(p) { moveRing(p); },
    clearAll() { pieces = []; rebuildAll(); ring.visible = false; },
    count() { return pieces.length; },
    render() {},
  };
}

// Kleine Beispiel-Strecke beim allerersten Mal (zeigt die neuen Teile).
function defaultLayout() {
  return [
    { type: 'boost', cx: 0, cz: -6, rot: 0 },
    { type: 'rampXL', cx: 0, cz: -3, rot: 0 },
    { type: 'fluss', cx: 0, cz: 1, rot: 0 },
    { type: 'bumper', cx: 4, cz: 3, rot: 0 },
    { type: 'bumper', cx: -4, cz: 3, rot: 0 },
    { type: 'gate', cx: 0, cz: 5, rot: 0 },
    { type: 'katapult', cx: 0, cz: 8, rot: 0 },
    { type: 'wall', cx: 7, cz: 0, rot: 1 },
    { type: 'wall', cx: -7, cz: 0, rot: 1 },
  ];
}
