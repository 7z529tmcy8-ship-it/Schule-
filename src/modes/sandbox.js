import * as THREE from 'three';

// Spielplatz-Baumodus: eigene kleine Karte auf begrenzter Fläche bauen.
// Teile liegen auf einem Raster (ein Teil pro Zelle), werden als Mesh dargestellt und als Physik
// (Rampen, Boost-Pads, Prellböcke, Wasser, feste Hindernisse) exportiert. Layout wird gespeichert.
// Teile lassen sich antippen (auswählen), einzeln drehen, verschieben und löschen.

const CELL = 8;                 // Rastergröße in Metern
const AR = 13;                  // Arena: Zellen von -AR..AR (hier 27×27 Zellen ≈ 216 m)
const EDGE = (AR + 0.5) * CELL; // innerer Rand der Begrenzungsmauer
const WALL_T = 3, WALL_H = 7;   // Begrenzungsmauer (hoch genug, dass man sieht, woran man abprallt)

// kind: 'ramp' (Schanze), 'launch' (Katapult), 'boost' (Pad), 'gate' (Boost-Tor),
// 'bumper' (Prellbock), 'water' (Lagune/Fluss), 'solid' (Block/Wand).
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

// Dreiecks-Prisma als Rampe: steigt in +z von 0 auf H. Breite W, Länge L.
function rampPrism(W, L, H) {
  const x = W / 2, z = L / 2;
  const v = [-x, 0, -z, x, 0, -z, x, 0, z, -x, 0, z, -x, H, z, x, H, z];
  const f = [0, 1, 5, 0, 5, 4, 3, 2, 1, 3, 1, 0, 4, 5, 2, 4, 2, 3, 0, 4, 3, 1, 2, 5];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(f); g.computeVertexNormals();
  return g;
}

// Baut ein Teil-Mesh und sammelt animierbare Teile (anim: {mesh, kind, base}).
function buildMesh(type) {
  const P = PIECES[type], g = new THREE.Group(), anim = [];
  if (P.kind === 'ramp') {
    const body = new THREE.Mesh(rampPrism(P.w, P.len, P.h), new THREE.MeshLambertMaterial({ color: 0xf6c33a }));
    body.castShadow = true; body.receiveShadow = true; g.add(body);
    // helle Pfeile die Rampe hinauf
    const n = Math.max(2, Math.round(P.len / 3));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, y = t * P.h + 0.12, z = -P.len / 2 + t * P.len;
      const ar = new THREE.Mesh(new THREE.ConeGeometry(P.w * 0.18, 1.1, 4), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
      ar.position.set(0, y, z); ar.rotation.set(-Math.atan2(P.h, P.len) + Math.PI / 2, Math.PI / 4, 0);
      g.add(ar);
    }
    for (let i = -1; i <= 1; i++) {   // schwarze Warnstreifen auf der Abriss-Oberkante
      const s = new THREE.Mesh(new THREE.BoxGeometry(P.w / 3.4, 0.14, 0.7), new THREE.MeshLambertMaterial({ color: 0x1a1a1a }));
      s.position.set(i * P.w / 3.2, P.h + 0.03, P.len / 2 - 0.5); g.add(s);
    }
    const lip = new THREE.Mesh(new THREE.BoxGeometry(P.w + 0.3, 0.4, 0.5), new THREE.MeshLambertMaterial({ color: 0xd98a16 }));
    lip.position.set(0, P.h - 0.2, P.len / 2); g.add(lip);
  } else if (P.kind === 'launch') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(P.w / 2, P.w / 2 + 0.4, 0.7, 24), new THREE.MeshLambertMaterial({ color: 0x24262b }));
    base.position.y = 0.35; base.receiveShadow = true; g.add(base);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(P.w / 2 - 0.3, P.w / 2 - 0.1, 0.74, 24), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    ring.position.y = 0.37; g.add(ring);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(P.w / 2 - 1.2, P.w / 2 - 1.2, 0.78, 24), new THREE.MeshLambertMaterial({ color: 0x15161a }));
    inner.position.y = 0.39; g.add(inner);
    const spring = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 1.2), new THREE.MeshLambertMaterial({ color: 0xffb02a }));
    stem.position.y = 1.0; spring.add(stem);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3, 4), new THREE.MeshBasicMaterial({ color: 0xffd21f }));
    cone.position.y = 2.6; cone.rotation.y = Math.PI / 4; spring.add(cone);
    g.add(spring); anim.push({ mesh: spring, kind: 'bob', base: 0.1 });
  } else if (P.kind === 'boost') {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(P.w, 0.3, P.len), new THREE.MeshLambertMaterial({ color: 0x0f2230 }));
    pad.position.y = 0.15; pad.receiveShadow = true; g.add(pad);
    for (let i = 0; i < 3; i++) {
      const ch = chevron(P.w * 0.72);
      ch.position.set(0, 0.2, -P.len / 2 + 1.2 + i * 2.2);
      g.add(ch); anim.push({ mesh: ch, kind: 'chev', base: 0.2, off: i * 0.4 });
    }
  } else if (P.kind === 'gate') {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(P.w - 1.5, 0.3, P.len), new THREE.MeshLambertMaterial({ color: 0x0f2230 }));
    pad.position.y = 0.15; g.add(pad);
    for (let i = 0; i < 2; i++) {
      const ch = chevron(P.w - 3); ch.position.set(0, 0.2, -P.len / 2 + 1.1 + i * 1.8);
      g.add(ch); anim.push({ mesh: ch, kind: 'chev', base: 0.2, off: i * 0.5 });
    }
    const postMat = new THREE.MeshLambertMaterial({ color: 0x1f6f8b });
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, P.h, 0.9), postMat);
      post.position.set(sx * (P.w / 2 - 0.4), P.h / 2, 0); post.castShadow = true; g.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(P.w, 0.9, 0.9), new THREE.MeshBasicMaterial({ color: 0x29e0ff, transparent: true, opacity: 1 }));
    bar.position.y = P.h; g.add(bar); anim.push({ mesh: bar, kind: 'glow', base: 1 });
  } else if (P.kind === 'bumper') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(P.r, P.r + 0.3, 1.6, 20), new THREE.MeshLambertMaterial({ color: 0xff3b30 }));
    body.position.y = 0.8; body.castShadow = true; g.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(P.r + 0.06, P.r + 0.06, 0.5, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    band.position.y = 1.02; g.add(band);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(P.r - 0.35, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffd21f }));
    dome.position.y = 1.6; g.add(dome);
    const star = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    star.position.y = 2.1; g.add(star); anim.push({ mesh: star, kind: 'glow2', base: 1 });
  } else if (P.kind === 'water') {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(P.w + 0.8, 0.34, P.d + 0.8), new THREE.MeshLambertMaterial({ color: 0xe6dcc0 }));
    rim.position.y = 0.04; g.add(rim);
    const deep = new THREE.Mesh(new THREE.BoxGeometry(P.w, 0.3, P.d), new THREE.MeshLambertMaterial({ color: 0x155a85 }));
    deep.position.y = 0.08; g.add(deep);
    const surf = new THREE.Mesh(new THREE.BoxGeometry(P.w - 0.6, 0.3, P.d - 0.6), new THREE.MeshLambertMaterial({ color: 0x33b0e0, transparent: true, opacity: 0.86 }));
    surf.position.y = 0.16; g.add(surf); anim.push({ mesh: surf, kind: 'water', base: 0.16 });
    // ein paar Glitzerpunkte
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.32, 0.8), new THREE.MeshBasicMaterial({ color: 0xcdeefc, transparent: true, opacity: 0.8 }));
      sp.position.set((Math.random() - 0.5) * (P.w - 2), 0.18, (Math.random() - 0.5) * (P.d - 2));
      g.add(sp); anim.push({ mesh: sp, kind: 'glow', base: 0.8, off: i * 0.8 });
    }
  } else {   // solid: Block / Wand
    const col = type === 'wall' ? 0xca6a32 : 0x9aa3ad;
    const box = new THREE.Mesh(new THREE.BoxGeometry(P.w, P.h, P.d), new THREE.MeshLambertMaterial({ color: col }));
    box.position.y = P.h / 2; box.castShadow = true; box.receiveShadow = true; g.add(box);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(P.w + 0.3, 0.35, P.d + 0.3), new THREE.MeshLambertMaterial({ color: type === 'wall' ? 0x7a3d18 : 0x3a3f46 }));
    cap.position.y = P.h; g.add(cap);
    if (type === 'wall') for (let i = -1; i <= 1; i += 2) {   // Reflektoren
      const r = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, P.d + 0.35), new THREE.MeshBasicMaterial({ color: 0xffd21f }));
      r.position.set(i * P.w * 0.28, P.h * 0.6, 0); g.add(r);
    }
  }
  return { group: g, anim };
}

// Gezeichnete Straße: glattes Band entlang der Punkte, mit Mittellinie.
const ROAD_W = 6;
function buildRoad(pts, w = ROAD_W) {
  const g = new THREE.Group(), half = w / 2, pos = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const px = -dz, pz = dx;   // Querrichtung
    pos.push(pts[i].x + px * half, 0.07, pts[i].z + pz * half, pts[i].x - px * half, 0.07, pts[i].z - pz * half);
  }
  for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const road = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x3b4049, side: THREE.DoubleSide }));
  road.receiveShadow = true; g.add(road);
  // gelbe Mittellinien-Striche in regelmäßigem Abstand
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1]; let dx = b.x - a.x, dz = b.z - a.z; const d = Math.hypot(dx, dz) || 1;
    acc += d;
    if (acc >= 3.5) {
      acc = 0;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 1.8), new THREE.MeshBasicMaterial({ color: 0xffd21f }));
      dash.position.set(mx, 0.12, mz); dash.rotation.y = Math.atan2(dx, dz); g.add(dash);
    }
  }
  return g;
}

// Abstand^2 von Punkt (x,z) zur Strecke a-b
function segDist2(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
  let t = ((x - a.x) * dx + (z - a.z) * dz) / L2; t = Math.max(0, Math.min(1, t));
  const px = a.x + t * dx, pz = a.z + t * dz;
  return (x - px) ** 2 + (z - pz) ** 2;
}

function chevron(w) {
  const m = new THREE.MeshBasicMaterial({ color: 0x3df0ff, transparent: true, opacity: 1 });
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.34, 0.9), m);
    bar.position.set(s * w * 0.22, 0, 0); bar.rotation.y = s * 0.6; g.add(bar);
  }
  g.userData.mat = m;    // gemeinsames Material (Gruppe hat selbst keins)
  return g;
}

export function createSandbox(scene) {
  const group = new THREE.Group();
  const piecesLayer = new THREE.Group();
  const buildLayer = new THREE.Group();             // Raster + Umriss + Auswahl-Ring, nur im Baumodus
  group.add(piecesLayer, buildLayer);
  scene.add(group);
  group.visible = false;

  let pieces = [];                                   // { type, cx, cz, rot, mesh }
  let roads = [];                                    // gezeichnete Straßen: { pts:[{x,z}], mesh }
  const cells = new Map();                           // "cx,cz" -> piece
  let animParts = [];                                // { mesh, kind, base, off, owner, phase }
  const roadsLayer = new THREE.Group();              // unter den Teilen
  group.add(roadsLayer);
  const physics = { ramps: [], boosts: [], solids: [], bumpers: [], waters: [], roads: [] };

  // Begrenzungsmauer (Mesh + Physik) – mit rot-weißem Rand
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
    const cap = new THREE.Mesh(new THREE.BoxGeometry(s.maxX - s.minX + 0.4, 0.6, s.maxZ - s.minZ + 0.4), new THREE.MeshLambertMaterial({ color: 0xd8dde3 }));
    cap.position.set((s.minX + s.maxX) / 2, WALL_H, (s.minZ + s.maxZ) / 2); group.add(cap);
  }
  // farbiger Randstreifen (Curb) innen an der Mauer
  const curbMat = new THREE.MeshLambertMaterial({ color: 0xf2b42a });
  const curb = new THREE.Mesh(new THREE.BoxGeometry(2 * EDGE, 0.4, 2 * EDGE), curbMat);
  // nur als dünner Rahmen: vier flache Leisten
  for (const [w, d, x, z] of [[2 * EDGE, 1.2, 0, -EDGE + 0.6], [2 * EDGE, 1.2, 0, EDGE - 0.6], [1.2, 2 * EDGE, -EDGE + 0.6, 0], [1.2, 2 * EDGE, EDGE - 0.6, 0]]) {
    const leiste = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d), curbMat);
    leiste.position.set(x, 0.2, z); group.add(leiste);
  }

  // Bau-Raster + heller Arena-Umriss
  const gridMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 });
  const gpts = [];
  for (let i = -AR; i <= AR + 1; i++) {
    const a = (i - 0.5) * CELL;
    gpts.push(a, 0.05, -EDGE, a, 0.05, EDGE, -EDGE, 0.05, a, EDGE, 0.05, a);
  }
  buildLayer.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gpts, 3)), gridMat));
  const outlineMat = new THREE.LineBasicMaterial({ color: 0x9ad1ff, transparent: true, opacity: 0.6 });
  const o = EDGE;
  buildLayer.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-o, 0.06, -o, o, 0.06, -o, o, 0.06, -o, o, 0.06, o, o, 0.06, o, -o, 0.06, o, -o, 0.06, o, -o, 0.06, -o], 3)), outlineMat));

  // Auswahl-Ring (pulsiert)
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd21f, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(CELL * 0.46, CELL * 0.62, 28), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.14; ring.visible = false;
  buildLayer.add(ring);

  // Stift-Vorschau beim Zeichnen
  const preview = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffd21f }));
  preview.visible = false; buildLayer.add(preview);

  // Spiegel-Mittelachse (x = 0), nur sichtbar wenn Achsenspiegelung an ist
  const axisMat = new THREE.LineBasicMaterial({ color: 0xff57b4, transparent: true, opacity: 0.85 });
  const axis = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',
    new THREE.Float32BufferAttribute([0, 0.12, -EDGE, 0, 0.12, EDGE], 3)), axisMat);
  axis.visible = false; buildLayer.add(axis);
  const ce = v => Math.max(-EDGE + 1, Math.min(EDGE - 1, v));

  function rebuildRoads() {
    roadsLayer.clear(); physics.roads.length = 0;
    for (const r of roads) {
      r.mesh = buildRoad(r.pts); roadsLayer.add(r.mesh);
      for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1]; physics.roads.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, w: ROAD_W }); }
    }
  }

  const keyOf = (cx, cz) => `${cx},${cz}`;
  const inArena = (cx, cz) => cx >= -AR && cx <= AR && cz >= -AR && cz <= AR;

  function addMesh(p) {
    const { group: m, anim } = buildMesh(p.type);
    m.position.set(p.cx * CELL, 0, p.cz * CELL);
    m.rotation.y = p.rot * Math.PI / 2;
    piecesLayer.add(m); p.mesh = m;
    cells.set(keyOf(p.cx, p.cz), p);
    for (const a of anim) animParts.push({ ...a, owner: p, phase: Math.random() * 6.283 });
  }

  function rebuildPhysics() {
    physics.ramps.length = 0; physics.boosts.length = 0; physics.solids.length = 0; physics.bumpers.length = 0; physics.waters.length = 0;
    for (const s of boundSolids) physics.solids.push(s);
    for (const p of pieces) {
      const P = PIECES[p.type], x = p.cx * CELL, z = p.cz * CELL, yaw = p.rot * Math.PI / 2;
      if (P.kind === 'ramp') physics.ramps.push({ x, z, yaw, power: P.power });
      else if (P.kind === 'launch') physics.ramps.push({ x, z, yaw, power: P.power, launch: true });
      else if (P.kind === 'boost' || P.kind === 'gate') physics.boosts.push({ x, z, yaw });
      else if (P.kind === 'bumper') physics.bumpers.push({ x, z, r: P.r });
      else {
        const horiz = p.rot % 2 === 0, w = (horiz ? P.w : P.d) / 2, d = (horiz ? P.d : P.w) / 2;
        const rect = { minX: x - w, maxX: x + w, minZ: z - d, maxZ: z + d };
        (P.kind === 'water' ? physics.waters : physics.solids).push(rect);
      }
    }
  }

  function rebuildAll() {
    piecesLayer.clear(); cells.clear(); animParts = [];
    for (const p of pieces) addMesh(p);
    rebuildPhysics(); rebuildRoads();
  }

  function moveRing(p) {
    if (!p) { ring.visible = false; return; }
    ring.position.set(p.cx * CELL, 0.14, p.cz * CELL); ring.visible = true;
  }

  return {
    get physics() { return physics; },
    CELL, AR, EDGE,
    cellAt(x, z) { return { cx: Math.round(x / CELL), cz: Math.round(z / CELL) }; },
    inArena,
    load(save) {
      const data = save.sandbox && Array.isArray(save.sandbox.pieces) ? save.sandbox.pieces : null;
      pieces = (data ?? defaultLayout()).filter(p => PIECES[p.type] && inArena(p.cx, p.cz)).map(p => ({ type: p.type, cx: p.cx | 0, cz: p.cz | 0, rot: (p.rot | 0) % 4 }));
      const rd = save.sandbox && Array.isArray(save.sandbox.roads) ? save.sandbox.roads : [];
      roads = rd.map(r => ({ pts: (r.pts || []).map(q => ({ x: ce(q[0]), z: ce(q[1]) })) })).filter(r => r.pts.length >= 2);
      rebuildAll();
    },
    store(save) {
      save.sandbox = {
        pieces: pieces.map(p => ({ type: p.type, cx: p.cx, cz: p.cz, rot: p.rot })),
        roads: roads.map(r => ({ pts: r.pts.map(q => [Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10]) })),
      };
    },
    show() { group.visible = true; },
    hide() { group.visible = false; },
    setBuildView(on) { buildLayer.visible = on; if (!on) { ring.visible = false; axis.visible = false; } },
    showAxis(on) { axis.visible = !!on; },
    pieceAt(cx, cz) { return cells.get(keyOf(cx, cz)) ?? null; },
    cellFree(cx, cz) { return inArena(cx, cz) && !cells.has(keyOf(cx, cz)); },
    place(type, cx, cz, rot) {
      if (!PIECES[type] || !this.cellFree(cx, cz)) return null;
      const p = { type, cx, cz, rot: (rot | 0) % 4 };
      pieces.push(p); addMesh(p); rebuildPhysics();
      return p;
    },
    rotatePiece(p) { p.rot = (p.rot + 1) % 4; p.mesh.rotation.y = p.rot * Math.PI / 2; rebuildPhysics(); },
    movePiece(p, cx, cz) {
      if (!this.cellFree(cx, cz)) return false;
      cells.delete(keyOf(p.cx, p.cz));
      p.cx = cx; p.cz = cz; p.mesh.position.set(cx * CELL, 0, cz * CELL);
      cells.set(keyOf(cx, cz), p);
      rebuildPhysics(); moveRing(p);
      return true;
    },
    removePiece(p) {
      piecesLayer.remove(p.mesh); cells.delete(keyOf(p.cx, p.cz));
      pieces = pieces.filter(q => q !== p);
      animParts = animParts.filter(a => a.owner !== p);
      rebuildPhysics(); ring.visible = false;
    },
    highlight(p) { moveRing(p); },
    clearAll() { pieces = []; roads = []; rebuildAll(); ring.visible = false; },
    count() { return pieces.length; },
    roadCount() { return roads.length; },
    // Stift: gezeichnete Straße hinzufügen (Rohpunkte in Weltmetern)
    addRoad(rawPts) {
      const pts = [];
      for (const p of rawPts) {
        const q = { x: ce(p.x), z: ce(p.z) }, last = pts[pts.length - 1];
        if (!last || Math.hypot(q.x - last.x, q.z - last.z) > 1.4) pts.push(q);
      }
      if (pts.length < 2) return false;
      const r = { pts }; roads.push(r);
      r.mesh = buildRoad(pts); roadsLayer.add(r.mesh);
      for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; physics.roads.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, w: ROAD_W }); }
      return true;
    },
    // Straße unter dem Punkt entfernen
    removeRoadAt(x, z) {
      for (let k = roads.length - 1; k >= 0; k--) {
        const r = roads[k];
        for (let i = 0; i < r.pts.length - 1; i++) {
          if (segDist2(x, z, r.pts[i], r.pts[i + 1]) < (ROAD_W / 2 + 1.5) ** 2) { roadsLayer.remove(r.mesh); roads.splice(k, 1); rebuildRoads(); return true; }
        }
      }
      return false;
    },
    setPreview(pts) {
      if (!pts || pts.length < 2) { preview.visible = false; return; }
      const a = []; for (const p of pts) a.push(p.x, 0.25, p.z);
      preview.geometry.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
      preview.visible = true;
    },
    clearPreview() { preview.visible = false; },
    render(t) {
      for (const a of animParts) {
        const s = Math.sin(t * 3 + a.phase + (a.off ?? 0));
        if (a.kind === 'chev') { a.mesh.userData.mat.opacity = 0.5 + 0.5 * (0.5 + 0.5 * s); a.mesh.position.y = a.base + 0.06 * (0.5 + 0.5 * s); }
        else if (a.kind === 'glow') a.mesh.material.opacity = 0.45 + 0.55 * (0.5 + 0.5 * s);
        else if (a.kind === 'glow2') { a.mesh.material.opacity = 0.5 + 0.5 * (0.5 + 0.5 * s); a.mesh.scale.setScalar(0.8 + 0.4 * (0.5 + 0.5 * s)); }
        else if (a.kind === 'bob') a.mesh.position.y = a.base + 0.25 * (0.5 + 0.5 * s);
        else if (a.kind === 'water') { a.mesh.position.y = a.base + 0.05 * s; a.mesh.material.opacity = 0.78 + 0.1 * (0.5 + 0.5 * s); }
      }
      if (ring.visible) { ring.material.opacity = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 5)); ring.rotation.z = t * 0.8; }
    },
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
