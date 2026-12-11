import * as THREE from 'three';

// "Deine Basis" – deine eigene Florida-Keys-Insel und zugleich das Zuhause (Menü) des Spiels.
// Kein Rennen: keine Polizei, kein Schaden, kein Game-Over. Du fährst frei über die Insel; fährst du in
// eine Station (Garage/Shop/Steckbrief/Reise-Tor), öffnet sich die Seite automatisch – wie durch ein Portal.
//
// Höhen-Konvention: Der echte Weltboden (flaches Gras der Basis-Karte) liegt bei y=0. Alle Deko-Flächen
// liegen in winzigen Stufen knapp darüber, damit das Auto sauber obenauf fährt und nichts z-flimmert.

const EDGE = 62;                 // harte Fahrgrenze (am Strand); dahinter nur noch Meer bis zum Horizont

// ---- Schilder (Canvas-Textur, gerundete Tafel)
function signTexture(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 150;
  const g = c.getContext('2d');
  const r = 26; g.fillStyle = bg;
  g.beginPath(); g.moveTo(r, 6); g.arcTo(506, 6, 506, 144, r); g.arcTo(506, 144, 6, 144, r); g.arcTo(6, 144, 6, 6, r); g.arcTo(6, 6, 506, 6, r); g.fill();
  g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke();
  g.fillStyle = fg; g.font = '900 74px system-ui, -apple-system, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 80);
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4; return tex;
}
function signMesh(text, w, bg = '#15323f', fg = '#fff8ec') {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.293), new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg), transparent: true }));
  return m;
}

export function createBase(scene) {
  const group = new THREE.Group();
  scene.add(group);
  group.visible = false;
  const solids = [];
  const stations = [];
  const anim = [];                 // bewegte Teile: { mesh, kind, phase, ... }
  const podiumMounts = [];
  const podiumPlates = [];
  const PODIUMS = [{ x: -30, z: -20 }, { x: -44, z: -6 }, { x: -16, z: -34 }];
  let built = false;

  const addSolid = (x, z, w, d) => solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---- Florida-Palette ---------------------------------------------------
  const M = {
    sea:     new THREE.MeshLambertMaterial({ color: 0x1ab6d6 }),
    seaDeep: new THREE.MeshLambertMaterial({ color: 0x0e8aa8 }),
    shallow: new THREE.MeshLambertMaterial({ color: 0x59d9e0 }),
    lagoon:  new THREE.MeshLambertMaterial({ color: 0x45d2dd }),
    foam:    new THREE.MeshBasicMaterial({ color: 0xeafcff, transparent: true, opacity: 0.55 }),
    sand:    new THREE.MeshLambertMaterial({ color: 0xf6ecc9 }),
    sandDark:new THREE.MeshLambertMaterial({ color: 0xe9d9a6 }),
    grass:   new THREE.MeshLambertMaterial({ color: 0x57c24d }),
    grass2:  new THREE.MeshLambertMaterial({ color: 0x47ab3f }),
    path:    new THREE.MeshLambertMaterial({ color: 0xeaD8a0 }),
    plaza:   new THREE.MeshLambertMaterial({ color: 0xf3ead0 }),
    trunk:   new THREE.MeshLambertMaterial({ color: 0x9c6a3c }),
    trunkD:  new THREE.MeshLambertMaterial({ color: 0x7c5230 }),
    frond:   new THREE.MeshLambertMaterial({ color: 0x3faa46 }),
    frond2:  new THREE.MeshLambertMaterial({ color: 0x2f8f39 }),
    mang:    new THREE.MeshLambertMaterial({ color: 0x2f8a40 }),
    mangD:   new THREE.MeshLambertMaterial({ color: 0x236a31 }),
    rock:    new THREE.MeshLambertMaterial({ color: 0xa7a59a }),
    rockD:   new THREE.MeshLambertMaterial({ color: 0x8a887d }),
    wood:    new THREE.MeshLambertMaterial({ color: 0xcf9a55 }),
    woodD:   new THREE.MeshLambertMaterial({ color: 0x9c6c38 }),
    white:   new THREE.MeshLambertMaterial({ color: 0xfbf7ee }),
    tin:     new THREE.MeshLambertMaterial({ color: 0xcfd6d8 }),
    glass:   new THREE.MeshLambertMaterial({ color: 0x8fe0ea }),
    stone:   new THREE.MeshLambertMaterial({ color: 0xeee4c8 }),
    stoneD:  new THREE.MeshLambertMaterial({ color: 0xd8cba6 }),
    coral:   new THREE.MeshLambertMaterial({ color: 0xff8a6b }),
    mint:    new THREE.MeshLambertMaterial({ color: 0x8fe0c0 }),
    aqua:    new THREE.MeshLambertMaterial({ color: 0x79cfe6 }),
    flamingo:new THREE.MeshLambertMaterial({ color: 0xff86b0 }),
    flamDark:new THREE.MeshLambertMaterial({ color: 0xee6f9c }),
    heron:   new THREE.MeshLambertMaterial({ color: 0xf4f4ea }),
    beak:    new THREE.MeshLambertMaterial({ color: 0x2a2f36 }),
    sea_oat: new THREE.MeshLambertMaterial({ color: 0xcaa85a }),
  };
  const FLOWERS = [0xff5a3c, 0xff3d8b, 0xffd21f, 0xff7fb0, 0xb463ff, 0xffffff].map(c => new THREE.MeshLambertMaterial({ color: c }));
  const RINGC = [0xff5a3c, 0x2fd0e0, 0xffd21f].map(c => new THREE.MeshBasicMaterial({ color: c }));

  // ---- geteilte Geometrien ----------------------------------------------
  const G = {
    frond: new THREE.BoxGeometry(5.4, 0.28, 1.5),
    coco:  new THREE.SphereGeometry(0.4, 6, 5),
    stem:  new THREE.CylinderGeometry(0.07, 0.07, 0.8, 4),
    flower:new THREE.SphereGeometry(0.4, 6, 5),
    bush:  new THREE.SphereGeometry(1, 6, 5),
    rock:  new THREE.DodecahedronGeometry(1),
    oat:   new THREE.BoxGeometry(0.1, 1.5, 0.1),
    tube:  new THREE.TorusGeometry(1.05, 0.4, 7, 14),
  };

  function disc(r, topY, mat, seg = 44) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.6, seg), mat);
    d.position.y = topY - 0.3; d.receiveShadow = true; group.add(d); return d;
  }
  function slab(x, z, w, d, topY, mat, rotY = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d), mat);
    m.position.set(x, topY - 0.2, z); m.rotation.y = rotY; m.receiveShadow = true; group.add(m); return m;
  }

  // ---- Kokospalme: leicht geschwungener Stamm, Krone wiegt im Wind -------
  function palm(x, z, s = 1, solid = false) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const dir = Math.random() * Math.PI * 2, lean = rnd(0.05, 0.12);
    g.rotation.set(Math.cos(dir) * lean, Math.random() * 6.28, Math.sin(dir) * lean);
    // Stamm aus 4 Segmenten, die sich leicht biegen
    let px = 0, pz = 0;
    for (let k = 0; k < 4; k++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry((0.26 - k * 0.03) * s, (0.32 - k * 0.03) * s, 1.9 * s, 7), k ? M.trunk : M.trunkD);
      const bend = k * 0.12 * s;
      seg.position.set(px + bend * 0.5, (0.95 + k * 1.85) * s, pz);
      seg.rotation.z = -0.06 * k; seg.castShadow = true; g.add(seg); px += bend;
    }
    const crown = new THREE.Group(); crown.position.set(px + 0.3 * s, 7.4 * s, pz); g.add(crown);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2;
      const fr = new THREE.Mesh(G.frond, k % 2 ? M.frond : M.frond2);
      fr.position.set(Math.cos(a) * 2.6 * s, 0, Math.sin(a) * 2.6 * s);
      fr.rotation.y = -a; fr.rotation.z = 0.46; fr.scale.setScalar(s); fr.castShadow = true; crown.add(fr);
    }
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(G.coco, M.trunkD); c.position.set(Math.cos(k * 2.1) * 0.6 * s, -0.5 * s, Math.sin(k * 2.1) * 0.6 * s); crown.add(c); }
    group.add(g);
    anim.push({ mesh: crown, kind: 'sway', phase: Math.random() * 6.28, amp: rnd(0.03, 0.06) });
    if (solid) addSolid(x, z, 1.4 * s, 1.4 * s);
  }

  // ---- Mangrove: buschige Krone auf Stelzwurzeln am Wassersaum -----------
  function mangrove(x, z, s = 1) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.random() * 6.28;
    for (let k = 0; k < 5; k++) {         // Stelzwurzeln
      const a = k / 5 * Math.PI * 2;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.16 * s, 1.5 * s, 4), M.trunkD);
      root.position.set(Math.cos(a) * 0.9 * s, 0.6 * s, Math.sin(a) * 0.9 * s);
      root.rotation.z = Math.cos(a) * 0.5; root.rotation.x = -Math.sin(a) * 0.5; g.add(root);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.28 * s, 1.8 * s, 6), M.trunk); stem.position.y = 1.5 * s; g.add(stem);
    for (const [ox, oy, oz, r] of [[0, 2.7, 0, 1.5], [0.9, 2.3, 0.3, 1.0], [-0.7, 2.4, -0.5, 0.95], [0.2, 2.2, -0.9, 0.9]]) {
      const b = new THREE.Mesh(G.bush, Math.random() < 0.5 ? M.mang : M.mangD);
      b.position.set(ox * s, oy * s, oz * s); b.scale.setScalar(r * s); b.castShadow = true; g.add(b);
    }
    group.add(g);
    addSolid(x, z, 1.6 * s, 1.6 * s);
  }

  function hibiscus(x, z, n = 6, r = 2.4) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const b = new THREE.Mesh(G.bush, M.frond2); b.position.y = 0.6; b.scale.set(r * 0.8, 0.7, r * 0.8); g.add(b);
    for (let k = 0; k < n; k++) {
      const head = new THREE.Mesh(G.flower, FLOWERS[(Math.random() * FLOWERS.length) | 0]);
      head.position.set(rnd(-r, r) * 0.7, rnd(0.6, 1.1), rnd(-r, r) * 0.7); head.scale.setScalar(rnd(0.7, 1.1)); g.add(head);
    }
    group.add(g);
  }

  function seaOats(x, z, n = 5) {
    for (let k = 0; k < n; k++) {
      const o = new THREE.Mesh(G.oat, M.sea_oat);
      o.position.set(x + rnd(-0.8, 0.8), 0.75, z + rnd(-0.8, 0.8));
      o.rotation.z = rnd(-0.2, 0.2); o.scale.y = rnd(0.7, 1.3); group.add(o);
    }
  }

  function rock(x, z, s = 1, solid = true) {
    const m = new THREE.Mesh(G.rock, Math.random() < 0.5 ? M.rock : M.rockD);
    m.position.set(x, 0.2 * s, z); m.scale.set(s, s * 0.7, s); m.rotation.y = Math.random() * 6.28; m.castShadow = true; group.add(m);
    if (solid) addSolid(x, z, 1.6 * s, 1.6 * s);
  }

  // ---- Flamingo: rosa, langer Hals, wiegt sich leicht --------------------
  function flamingo(x, z, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 5), M.flamDark); leg.position.y = 0.8; g.add(leg);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 7), M.flamingo); body.position.y = 1.9; body.scale.set(1, 0.85, 1.3); body.castShadow = true; g.add(body);
    const neck = new THREE.Group(); neck.position.set(0.1, 2.3, 0.4); g.add(neck);
    const n1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.2, 5), M.flamingo); n1.position.y = 0.5; n1.rotation.x = -0.2; neck.add(n1);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 7, 6), M.flamingo); head.position.set(0, 1.0, 0.25); neck.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 5), M.beak); beak.position.set(0, 0.92, 0.5); beak.rotation.x = 1.4; neck.add(beak);
    group.add(g);
    anim.push({ mesh: neck, kind: 'bob', phase: Math.random() * 6.28, base: 0, amp: 0.18 });
  }

  function heron(x, z, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    for (const sx of [-0.12, 0.12]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 5), M.sea_oat); leg.position.set(sx, 0.65, 0); g.add(leg); }
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 7), M.heron); body.position.y = 1.55; body.scale.set(1, 0.8, 1.4); g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.1, 5), M.heron); neck.position.set(0, 2.2, 0.25); neck.rotation.x = -0.25; g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 6), M.heron); head.position.set(0, 2.75, 0.5); g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 5), M.sea_oat); beak.position.set(0, 2.72, 0.85); beak.rotation.x = 1.5; g.add(beak);
    group.add(g);
  }

  // ---- geneigtes Blech-Giebeldach (Key-West-Stil) ------------------------
  function gableRoof(cx, cz, w, d, eaveY, mat) {
    const alongX = w >= d;                     // First läuft entlang der längeren Seite
    const S = (alongX ? d : w) + 1.4;          // Spannweite der geneigten Richtung (inkl. Überstand)
    const Lg = (alongX ? w : d) + 1.4;         // Firstlänge (inkl. Überstand)
    const th = 0.46, half = S / 2;
    const ridgeH = half * Math.tan(th), slabLen = half / Math.cos(th);
    for (const sgn of [-1, 1]) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(alongX ? Lg : slabLen, 0.32, alongX ? slabLen : Lg), mat);
      if (alongX) { slab.rotation.x = sgn * th; slab.position.set(cx, eaveY + ridgeH / 2, cz + sgn * half / 2); }
      else { slab.rotation.z = -sgn * th; slab.position.set(cx + sgn * half / 2, eaveY + ridgeH / 2, cz); }
      slab.castShadow = true; group.add(slab);
    }
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(alongX ? Lg : 0.5, 0.5, alongX ? 0.5 : Lg), M.white);
    ridge.position.set(cx, eaveY + ridgeH, cz); group.add(ridge);
  }

  // ---- Key-West-Hütte: Pastellholz, weiße Ecken, Giebel-Blechdach --------
  function keyHouse(x, z, w, d, h, bodyMat) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    body.position.set(x, h / 2 + 0.05, z); body.castShadow = true; body.receiveShadow = true; group.add(body);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, h + 0.1, 0.5), M.white);
      c.position.set(x + sx * (w / 2 - 0.25), h / 2 + 0.05, z + sz * (d / 2 - 0.25)); group.add(c);
    }
    const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 1.3, 0.4, d + 1.3), M.white); eave.position.set(x, h + 0.05, z); group.add(eave);
    gableRoof(x, z, w, d, h + 0.25, M.tin);
    return body;
  }

  function build() {
    if (built) return; built = true;

    // ===== Meer bis zum Horizont, Riffsaum, Strand, Lagune, Wiese =========
    disc(240, 0.02, M.sea, 56);                       // Ozean (vom Nebel am Horizont verschluckt)
    disc(74, 0.03, M.seaDeep, 52);                    // tieferes Blau um die Insel
    disc(66, 0.04, M.shallow, 52);                    // türkises Flachwasser
    disc(61, 0.05, M.sand, 52);                       // weißer Strand
    disc(58, 0.055, M.sandDark, 52);                  // feuchter Sand
    disc(53, 0.07, M.grass, 48);                      // Wiese
    for (const [x, z, r] of [[24, 18, 10], [-20, 24, 9], [26, -22, 8], [-26, -28, 8], [8, 34, 7]])
      disc(r, 0.08, M.grass2, 18).position.set(x, 0.08 - 0.3, z);

    // ===== zentraler Platz mit Emblem-Ringen =============================
    disc(15, 0.095, M.plaza, 40);
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(12 - i * 4.5, 0.5, 8, 46), RINGC[i]);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; group.add(ring);
      anim.push({ mesh: ring, kind: 'glow', phase: i * 1.6 });
    }

    // Sandwege vom Platz zu den vier Stationen
    const pathTo = (ang, len) => slab(Math.sin(ang) * (13 + len / 2), Math.cos(ang) * (13 + len / 2), 8, len, 0.085, M.path, ang);
    pathTo(0, 32); pathTo(Math.PI, 32); pathTo(Math.PI / 2, 32); pathTo(-Math.PI / 2, 30);

    // ===== Lazy River: türkiser Rundkurs mit Brücken, Floats, Ufer ========
    const RP = [[30, 8], [34, 24], [24, 36], [6, 40], [-14, 36], [-26, 24], [-30, 6], [-24, -12], [-30, -26]];
    for (let i = 0; i < RP.length - 1; i++) {
      const [ax, az] = RP[i], [bx, bz] = RP[i + 1];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az) + 5, ang = Math.atan2(bx - ax, bz - az);
      const seg = slab(mx, mz, 7, len, 0.1, M.lagoon, ang);
      anim.push({ mesh: seg, kind: 'water', phase: i * 0.7, baseY: seg.position.y });
    }
    // drei bunte Schwimmreifen treiben im Fluss
    const tubeCols = [0xff5a3c, 0xffd21f, 0xff3d8b];
    RP.slice(0, 3).forEach((p, i) => {
      const t = new THREE.Mesh(G.tube, new THREE.MeshLambertMaterial({ color: tubeCols[i] }));
      t.rotation.x = Math.PI / 2; t.position.set(p[0], 0.45, p[1]); group.add(t);
      anim.push({ mesh: t, kind: 'float', phase: i * 2, pts: RP, t: i * 2.5 });
    });
    // Brücken über den Fluss (an den Wegkreuzungen Ost und West)
    for (const [bx, bz, rot] of [[31, 16, 0.3], [-30, 15, -0.3]]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 8.5), M.wood); deck.position.set(bx, 0.6, bz); deck.rotation.y = rot; group.add(deck);
      for (const sx of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 8.5), M.woodD); rail.position.set(bx + sx * 5, 1.1, bz); rail.rotation.y = rot; group.add(rail); }
    }
    // Ufer-Leben am Fluss
    for (const [rx, rz] of RP) { if (Math.random() < 0.7) palm(rx + rnd(-5, -3), rz + rnd(-2, 2), rnd(0.8, 1.1), true); if (Math.random() < 0.5) rock(rx + rnd(3, 5), rz + rnd(-2, 2), rnd(0.7, 1.1)); hibiscus(rx + rnd(2, 4), rz + rnd(-3, 3), 5, 2); }
    flamingo(RP[3][0] - 3, RP[3][1] - 2, 1.2); flamingo(RP[4][0] + 2, RP[4][1] + 1, -0.6); heron(RP[1][0] - 4, RP[1][1] + 1, 2.4);

    // ===== Springbrunnen in der Platzmitte ================================
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 1.0, 24), M.stone); basin.position.y = 0.6; basin.castShadow = true; group.add(basin);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.4, 24), M.lagoon); pool.position.y = 1.0; group.add(pool); anim.push({ mesh: pool, kind: 'water', phase: 2, baseY: 1.0 });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 2.4, 12), M.stoneD); col.position.y = 2.0; group.add(col);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.4, 16), M.lagoon); dish.position.y = 3.3; group.add(dish);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.0, 8), M.foam); jet.position.y = 4.3; group.add(jet); anim.push({ mesh: jet, kind: 'jet', phase: 1 });
    addSolid(0, 0, 10, 10);

    // ===== Stationen (Key-West-Hütten + Reise-Steg) =======================
    // GARAGE (Nord)
    keyHouse(0, -47, 22, 14, 9, M.coral, 1);
    for (const sx of [-6.5, 6.5]) { const door = new THREE.Mesh(new THREE.BoxGeometry(9, 7.6, 0.4), M.woodD); door.position.set(sx, 3.9, -40.1); group.add(door); const win = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 0.2), M.glass); win.position.set(sx, 7, -40.0); group.add(win); }
    group.add(sign('GARAGE', 13, 0, 11.5, -39.8, 0, '#6b1f12', '#ffe3a0'));
    // SHOP (Ost)
    keyHouse(47, 0, 14, 22, 9, M.mint, 0);
    for (const sz of [-6.8, 0, 6.8]) { const win = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.6, 4), M.glass); win.position.set(40.0, 4.6, sz); group.add(win); }
    group.add(sign('SHOP', 11, 40.1, 11.5, 0, -Math.PI / 2, '#0b5248', '#ffe3a0'));
    // STECKBRIEF (West)
    keyHouse(-47, 0, 14, 22, 9, M.aqua, 0);
    for (const sz of [-6.5, 6.5]) { const win = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.4, 4), M.glass); win.position.set(-40.0, 4.4, sz); group.add(win); }
    const bDoor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7, 4), M.woodD); bDoor.position.set(-40.0, 3.6, 0); group.add(bDoor);
    group.add(sign('STECKBRIEF', 14, -40.1, 11.5, 0, Math.PI / 2, '#0b3a52', '#ffe3a0'));

    // REISE-TOR (Süd): hölzerner Steg ins Meer mit leuchtendem Durchfahr-Portal
    for (let i = 0; i < 4; i++) { const plank = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 5), M.wood); plank.position.set(0, 0.25, 44 + i * 5); group.add(plank); for (const sx of [-5.5, 5.5]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.2, 6), M.woodD); post.position.set(sx, -0.3, 44 + i * 5); group.add(post); } }
    for (const sx of [-6, 6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 13, 8), M.woodD); p.position.set(sx, 6.3, 42); p.castShadow = true; group.add(p); addSolid(sx, 42, 2.2, 2.2); }
    const arch = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.4, 2.2), M.wood); arch.position.set(0, 12.8, 42); group.add(arch);
    group.add(sign('REISE', 13, 0, 12.8, 40.8, Math.PI, '#0b4a56', '#eafff8'));
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(12, 11), new THREE.MeshBasicMaterial({ color: 0x4ff0d8, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
    portal.position.set(0, 6, 42); group.add(portal); anim.push({ mesh: portal, kind: 'portal', phase: 0 });

    // ===== Fuhrpark-Podeste (Nordwesten) =================================
    buildPodiums();
    const aPost = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 10, 6), M.woodD); aPost.position.set(-40, 5, -34); group.add(aPost);
    group.add(sign('FUHRPARK', 15, -34.5, 9.5, -30, Math.atan2(34.5, 30), '#2a1a08', '#ffe08a'));

    // ===== Strandgürtel: Palmen, Mangroven, Seaoats, Felsen ==============
    for (let a = 0; a < 30; a++) {
      const an = a / 30 * Math.PI * 2, r = 55 + Math.random() * 3;
      palm(Math.cos(an) * r, Math.sin(an) * r, rnd(0.85, 1.35), false);
      if (a % 4 === 0) rock(Math.cos(an) * (r + 3.5), Math.sin(an) * (r + 3.5), rnd(0.7, 1.1), false);
      if (a % 3 === 1) seaOats(Math.cos(an) * (r + 1.5), Math.sin(an) * (r + 1.5), 6);
    }
    for (let a = 0; a < 14; a++) { const an = a / 14 * Math.PI * 2 + 0.3, r = 60 + Math.random() * 2; mangrove(Math.cos(an) * r, Math.sin(an) * r, rnd(0.9, 1.3)); }
    // Akzente an den Hütten
    for (const [x, z] of [[-18, -42], [18, -42], [-40, 14], [40, 14], [-40, -16], [40, -16]]) { palm(x, z, rnd(1, 1.3), true); hibiscus(x + 3, z + 2, 6, 2.6); }
    for (const [x, z] of [[-12, 12], [12, 12], [0, 24], [-18, -6], [18, -6], [-8, 30]]) hibiscus(x, z, 7, 3);

    // ===== Stationen (Näherungszonen) ====================================
    stations.push(
      { id: 'garage', label: 'Garage', screen: 'garage', x: 0, z: -34, r: 13 },
      { id: 'shop', label: 'Shop', screen: 'shop', x: 34, z: 0, r: 13 },
      { id: 'steckbrief', label: 'Steckbrief & Optionen', screen: 'settings', x: -34, z: 0, r: 13 },
      { id: 'reise', label: 'Reise: Karte & Modus', screen: 'maps', x: 0, z: 40, r: 13 },
    );
  }

  // Schild als freistehende Tafel (gibt ein Mesh zurück, das build() einhängt)
  function sign(text, w, x, y, z, rotY, bg, fg) {
    const m = signMesh(text, w, bg, fg); m.position.set(x, y, z); m.rotation.y = rotY; return m;
  }

  function buildPodiums() {
    const discBase = new THREE.MeshLambertMaterial({ color: 0x6b4a2a });
    const discTop = new THREE.MeshLambertMaterial({ color: 0xf0dca0 });
    const spotMat = new THREE.MeshBasicMaterial({ color: 0xcdeeff });
    PODIUMS.forEach((pd, i) => {
      const hero = i === 0, R = hero ? 5.6 : 4.4, H = hero ? 0.9 : 0.7;
      const toC = Math.atan2(-pd.x, -pd.z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.8, R + 1.3, 0.5, 26), discBase); base.position.set(pd.x, 0.3, pd.z); base.castShadow = true; group.add(base);
      const d = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 26), discTop); d.position.set(pd.x, 0.3 + H / 2, pd.z); d.receiveShadow = true; group.add(d);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R - 0.2, 0.26, 8, 28), new THREE.MeshBasicMaterial({ color: hero ? 0xff7a3c : 0x2fd0e0 })); ring.rotation.x = Math.PI / 2; ring.position.set(pd.x, 0.3 + H + 0.08, pd.z); group.add(ring);
      anim.push({ mesh: ring, kind: 'glow', phase: i * 1.3 });
      for (const sgn of [-1, 1]) {
        const lx = pd.x - Math.sin(toC) * (R + 2.2) + Math.cos(toC) * sgn * (R + 1);
        const lz = pd.z - Math.cos(toC) * (R + 2.2) - Math.sin(toC) * sgn * (R + 1);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 7, 6), M.woodD); pole.position.set(lx, 3.5, lz); group.add(pole);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 0.7), spotMat); lamp.position.set(lx, 7, lz); group.add(lamp);
      }
      const plate = signMesh('—', hero ? 9 : 7, '#2a1a08', hero ? '#ffe08a' : '#eaf7ff');
      plate.position.set(pd.x + Math.sin(toC) * (R + 0.3), 1.6, pd.z + Math.cos(toC) * (R + 0.3)); plate.rotation.y = toC; group.add(plate); podiumPlates.push(plate);
      const mount = new THREE.Group(); mount.position.set(pd.x, 0.3 + H, pd.z); mount.rotation.y = toC; group.add(mount); podiumMounts.push(mount);
      addSolid(pd.x, pd.z, (R + 1) * 2, (R + 1) * 2);
    });
  }

  // kürzester Punkt auf dem Fluss-Polygonzug (für treibende Reifen)
  function riverPoint(pts, t) {
    const n = pts.length - 1, f = ((t % n) + n) % n, i = Math.floor(f), k = f - i;
    const a = pts[i], b = pts[(i + 1) % pts.length];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  }

  return {
    EDGE,
    get physics() { return { ramps: [], boosts: [], solids, bumpers: [], waters: [], roads: [] }; },
    get stations() { return stations; },
    get podiumCount() { return PODIUMS.length; },
    spawn: { x: 18, z: 22, yaw: 0 },   // Startet östlich des Platzes, Blick über die Insel (freie Bahn nach Norden)
    load() { build(); },
    show() { build(); group.visible = true; },
    hide() { group.visible = false; },
    podiumMount(i) { build(); return podiumMounts[i] ?? null; },
    setPlate(i, text) {
      const plate = podiumPlates[i]; if (!plate) return;
      const old = plate.material.map;
      plate.material.map = signTexture(text || '—', '#2a1a08', i === 0 ? '#ffe08a' : '#eaf7ff');
      plate.material.needsUpdate = true; old?.dispose();
    },
    nearest(x, z) {
      let best = null, bd = Infinity;
      for (const s of stations) { const d = Math.hypot(x - s.x, z - s.z); if (d < s.r && d < bd) { bd = d; best = s; } }
      return best;
    },
    render(t) {
      for (const a of anim) {
        switch (a.kind) {
          case 'sway':  a.mesh.rotation.z = a.amp * Math.sin(t * 1.1 + a.phase); a.mesh.rotation.x = a.amp * 0.6 * Math.cos(t * 0.9 + a.phase); break;
          case 'glow':  a.mesh.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2 + a.phase)); break;
          case 'water': a.mesh.position.y = a.baseY + 0.05 * Math.sin(t * 1.6 + a.phase); break;
          case 'jet':   a.mesh.scale.y = 1 + 0.25 * Math.sin(t * 5 + a.phase); a.mesh.material.opacity = 0.5 + 0.3 * (0.5 + 0.5 * Math.sin(t * 5 + a.phase)); break;
          case 'bob':   a.mesh.rotation.x = a.amp * Math.sin(t * 1.3 + a.phase); break;
          case 'portal':a.mesh.material.opacity = 0.32 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2.4 + a.phase)); break;
          case 'float': { a.t += 0.02; const [px, pz] = riverPoint(a.pts, a.t); a.mesh.position.x = px; a.mesh.position.z = pz; a.mesh.position.y = 0.45 + 0.08 * Math.sin(t * 2 + a.phase); a.mesh.rotation.z = t * 0.6 + a.phase; break; }
        }
      }
      if (podiumMounts[0]) podiumMounts[0].rotation.y = t * 0.5;
    },
  };
}
