import * as THREE from 'three';

// "Deine Basis" – deine eigene tropische Insel und zugleich das Menü des Spiels.
// Kein Rennen: keine Polizei, kein Schaden, kein Game-Over. Du fährst über die Insel und an den
// Hütten öffnen sich Garage, Shop, Steckbrief; durch das Reise-Tor wählst du Karte + Modus und startest eine Jagd.
// Das Modul baut nur die Szene und liefert Physik (feste Rechtecke) und Stationen (Näherungszonen).

const EDGE = 60;                 // harte Fahrgrenze (Strand); dahinter nur noch Wasser (Deko)

function signTexture(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 136;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 136);
  g.fillStyle = fg; g.font = '900 78px system-ui, -apple-system, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 74);
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4; return tex;
}
function signMesh(text, w, bg = '#1d2433', fg = '#fff8ec') {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.265), new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg) }));
}

export function createBase(scene) {
  const group = new THREE.Group();
  scene.add(group);
  group.visible = false;
  const solids = [];
  const stations = [];
  const anim = [];                 // { mesh, phase, glow? } – pulsierende Leucht-/Wasserteile
  const podiumMounts = [];
  const podiumPlates = [];
  const PODIUMS = [{ x: -26, z: -22 }, { x: -40, z: -8 }, { x: -10, z: -38 }];
  let built = false;

  const addSolid = (x, z, w, d) => solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

  // ---- gemeinsame Materialien & Geometrien (einmal je Insel)
  const M = {
    water: new THREE.MeshLambertMaterial({ color: 0x27b4d6 }),
    waterDeep: new THREE.MeshLambertMaterial({ color: 0x1787ab }),
    lagoon: new THREE.MeshLambertMaterial({ color: 0x46d0e0 }),
    sand: new THREE.MeshLambertMaterial({ color: 0xf2e1ac }),
    grass: new THREE.MeshLambertMaterial({ color: 0x59c24b }),
    grass2: new THREE.MeshLambertMaterial({ color: 0x49ad3e }),
    path: new THREE.MeshLambertMaterial({ color: 0xe9cf8c }),
    plaza: new THREE.MeshLambertMaterial({ color: 0xf5ecd2 }),
    trunk: new THREE.MeshLambertMaterial({ color: 0x8a5a33 }),
    frond: new THREE.MeshLambertMaterial({ color: 0x37a83a }),
    frond2: new THREE.MeshLambertMaterial({ color: 0x2c8c33 }),
    rock: new THREE.MeshLambertMaterial({ color: 0x9aa0a6 }),
    wood: new THREE.MeshLambertMaterial({ color: 0xcd8a4a }),
    woodDark: new THREE.MeshLambertMaterial({ color: 0x8a5a2e }),
    thatch: new THREE.MeshLambertMaterial({ color: 0xd8a94e }),
    thatchDark: new THREE.MeshLambertMaterial({ color: 0xb5812f }),
    glass: new THREE.MeshLambertMaterial({ color: 0x8fe0ea }),
    stone: new THREE.MeshLambertMaterial({ color: 0xe5dcc2 }),
  };
  const G = {
    frond: new THREE.BoxGeometry(5, 0.3, 1.4),
    coco: new THREE.SphereGeometry(0.4, 6, 5),
    stem: new THREE.CylinderGeometry(0.08, 0.08, 0.8, 4),
    flower: new THREE.SphereGeometry(0.42, 6, 5),
    rock: new THREE.DodecahedronGeometry(1),
  };
  const FLOWER_MATS = [0xff5a3c, 0xffd21f, 0xff7fb0, 0xfff1dd, 0xb57bff].map(c => new THREE.MeshLambertMaterial({ color: c }));

  // Palme: leicht geneigter Stamm, Krone aus Wedeln, Kokosnüsse
  function palm(x, z, s = 1, solid = false) {
    const g = new THREE.Group();
    const dir = Math.random() * Math.PI * 2, lean = 0.06 + Math.random() * 0.08;
    g.position.set(x, 0, z);
    g.rotation.set(Math.cos(dir) * lean, Math.random() * 6.28, Math.sin(dir) * lean);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.55 * s, 7 * s, 7), M.trunk);
    trunk.position.y = 3.5 * s; trunk.castShadow = true; g.add(trunk);
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2;
      const fr = new THREE.Mesh(G.frond, k % 2 ? M.frond : M.frond2);
      fr.position.set(Math.cos(a) * 2.5 * s, 6.9 * s, Math.sin(a) * 2.5 * s);
      fr.rotation.y = -a; fr.rotation.z = 0.5; fr.scale.setScalar(s); fr.castShadow = true; g.add(fr);
    }
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(G.coco, M.trunk); c.position.set(Math.cos(k * 2.1) * 0.7 * s, 6.3 * s, Math.sin(k * 2.1) * 0.7 * s); g.add(c); }
    group.add(g);
    if (solid) addSolid(x, z, 1.6 * s, 1.6 * s);
  }

  function flowers(x, z, n = 7, r = 2.4) {
    for (let k = 0; k < n; k++) {
      const fx = x + (Math.random() - 0.5) * 2 * r, fz = z + (Math.random() - 0.5) * 2 * r;
      const stem = new THREE.Mesh(G.stem, M.frond2); stem.position.set(fx, 0.5, fz); group.add(stem);
      const head = new THREE.Mesh(G.flower, FLOWER_MATS[(Math.random() * FLOWER_MATS.length) | 0]); head.position.set(fx, 0.95, fz); group.add(head);
    }
  }

  function rock(x, z, s = 1, solid = true) {
    const m = new THREE.Mesh(G.rock, M.rock); m.position.set(x, 0.2 * s, z); m.scale.set(s, s * 0.7, s); m.rotation.y = Math.random() * 6.28; m.castShadow = true; group.add(m);
    if (solid) addSolid(x, z, 1.7 * s, 1.7 * s);
  }

  // flache, runde Scheibe (Boden/Wasser/Weg)
  function disc(r, y, mat, seg = 40) { const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, seg), mat); d.position.y = y; d.receiveShadow = true; group.add(d); return d; }

  function build() {
    if (built) return; built = true;

    // ---- Meer ringsum, Insel aus Sand und Gras, Plaza in der Mitte
    const sea = new THREE.Mesh(new THREE.BoxGeometry(260, 0.3, 260), M.water); sea.position.y = -0.02; group.add(sea);
    disc(66, 0.03, M.waterDeep, 48);          // Riff-Saum (etwas dunkler) unter dem Strand
    disc(61, 0.07, M.sand, 48);               // Strand
    disc(53, 0.12, M.grass, 48);              // Wiese
    // ein paar Grasflecken für Struktur
    for (const [x, z, r] of [[22, 20, 10], [-18, 26, 9], [26, -20, 8], [-24, -26, 8]]) { const d2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 20), M.grass2); d2.position.set(x, 0.14, z); group.add(d2); }
    // Plaza (heller Stein) mit Emblem-Ringen
    disc(15, 0.17, M.plaza, 40);
    const ringR = new THREE.Mesh(new THREE.TorusGeometry(12, 0.5, 8, 44), new THREE.MeshBasicMaterial({ color: 0xff7a3c })); ringR.rotation.x = Math.PI / 2; ringR.position.y = 0.33; group.add(ringR);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.45, 8, 40), new THREE.MeshBasicMaterial({ color: 0x2fb6d6 })); ringB.rotation.x = Math.PI / 2; ringB.position.y = 0.33; group.add(ringB);

    // Sand-Wege von der Plaza zu den vier Hütten
    const pathTo = (ang, len) => { const p = new THREE.Mesh(new THREE.BoxGeometry(8, 0.26, len), M.path); p.position.set(Math.sin(ang) * (12 + len / 2), 0.16, Math.cos(ang) * (12 + len / 2)); p.rotation.y = ang; group.add(p); };
    pathTo(0, 34); pathTo(Math.PI, 34); pathTo(Math.PI / 2, 34); pathTo(-Math.PI / 2, 34);

    // ---- Lazy River: ein geschwungener Wasserlauf im Nordosten, mit Brücke und Ufer
    const riverPts = [[16, -30], [26, -22], [32, -10], [34, 4], [30, 16]];
    for (let i = 0; i < riverPts.length - 1; i++) {
      const [ax, az] = riverPts[i], [bx, bz] = riverPts[i + 1];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az) + 5, ang = Math.atan2(bx - ax, bz - az);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(7, 0.22, len), M.lagoon); seg.position.set(mx, 0.15, mz); seg.rotation.y = ang; group.add(seg);
      anim.push({ mesh: seg, phase: i, river: true, baseY: 0.15 });
    }
    // kleine Holzbrücke über den Fluss (auf Höhe des Ost-Wegs)
    for (const [bx, bz] of [[34, 4]]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 9), M.wood); deck.position.set(bx, 0.55, bz); group.add(deck);
      for (const sx of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 9), M.woodDark); rail.position.set(bx + sx * 5.2, 1.1, bz); group.add(rail); }
    }
    // Ufer-Deko am Fluss
    for (const [rx, rz] of riverPts) { palm(rx - 5, rz - 2, 0.9 + Math.random() * 0.3, true); if (Math.random() < 0.6) rock(rx + 4, rz + 2, 0.8 + Math.random() * 0.5); flowers(rx + 3, rz - 4, 4, 2); }

    // ---- Hütten-Helfer (Tropen: Holz + Strohdach)
    const hut = (x, z, w, d, h, bodyMat) => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat); body.position.set(x, h / 2, z); body.castShadow = true; body.receiveShadow = true; group.add(body);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 2.4, 1.4, d + 2.4), M.thatch); roof.position.set(x, h + 0.7, z); roof.castShadow = true; group.add(roof);
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + 2.8, 0.7, 2.2), M.thatchDark); ridge.position.set(x, h + 1.5, z); group.add(ridge);
      addSolid(x, z, w, d);
      return body;
    };
    const door = (x, y, z, w, h, rotY = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), M.woodDark); m.position.set(x, y, z); m.rotation.y = rotY; group.add(m); };
    const win = (x, y, z, w, h, rotY = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), M.glass); m.position.set(x, y, z); m.rotation.y = rotY; group.add(m); };

    // GARAGE (Nord)
    hut(0, -48, 40, 16, 10, M.wood);
    for (const sx of [-12, 0, 12]) door(sx, 4.4, -40.0, 10, 8.6);
    const gSign = signMesh('GARAGE', 20, '#2a1a08', '#ffe08a'); gSign.position.set(0, 12.2, -40.2); group.add(gSign);
    // SHOP (Ost)
    hut(48, 0, 16, 26, 9, new THREE.MeshLambertMaterial({ color: 0x29b0c7 }));
    for (const sz of [-8, 0, 8]) win(39.1, 4.4, sz, 0.3, 5.6, Math.PI / 2);
    door(39.1, 3.8, -4, 0.3, 7, Math.PI / 2);
    const sSign = signMesh('SHOP', 15, '#06313a', '#ffe08a'); sSign.position.set(39.3, 11, 0); sSign.rotation.y = -Math.PI / 2; group.add(sSign);
    // STECKBRIEF (West)
    hut(-48, 0, 16, 26, 9, new THREE.MeshLambertMaterial({ color: 0xcf7a4a }));
    for (const sz of [-8, 0, 8]) win(-39.1, 4.4, sz, 0.3, 5.2, Math.PI / 2);
    door(-39.1, 3.8, 4, 0.3, 7, Math.PI / 2);
    const bSign = signMesh('STECKBRIEF', 16, '#2a1405', '#ffd0a0'); bSign.position.set(-39.3, 10.8, 0); bSign.rotation.y = Math.PI / 2; group.add(bSign);

    // REISE-TOR (Süd): Bambus-Tor zum Durchfahren mit leuchtendem Feld
    for (const sx of [-10, 10]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 13, 8), M.woodDark); p.position.set(sx, 6.5, 48); p.castShadow = true; group.add(p); addSolid(sx, 48, 3.4, 3.4); }
    const arch = new THREE.Mesh(new THREE.BoxGeometry(26, 2.8, 4), M.thatch); arch.position.set(0, 13.6, 48); group.add(arch);
    const rSign = signMesh('REISE', 20, '#06313a', '#eafff6'); rSign.position.set(0, 13.6, 45.9); rSign.rotation.y = Math.PI; group.add(rSign);
    const portal = new THREE.Mesh(new THREE.BoxGeometry(15, 10, 0.5), new THREE.MeshBasicMaterial({ color: 0x45f0d8, transparent: true, opacity: 0.5 })); portal.position.set(0, 6, 48); group.add(portal); anim.push({ mesh: portal, phase: 0 });

    // ---- Springbrunnen in der Mitte
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 1.0, 24), M.stone); basin.position.y = 0.5; group.add(basin);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.4, 24), M.lagoon); pool.position.y = 0.95; group.add(pool); anim.push({ mesh: pool, phase: 2, river: true, baseY: 0.95 });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 2.4, 12), M.stone); col.position.y = 1.9; group.add(col);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.4, 16), M.lagoon); top.position.y = 3.2; group.add(top);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.8, 8), new THREE.MeshBasicMaterial({ color: 0xcdf3ff, transparent: true, opacity: 0.8 })); jet.position.y = 4.1; group.add(jet); anim.push({ mesh: jet, phase: 1, jet: true });
    addSolid(0, 0, 10, 10);

    // ---- Autosammlung: Podeste im Nordwesten (main.js hängt die Autos ein)
    const discBase = new THREE.MeshLambertMaterial({ color: 0x6b4a2a });
    const discTop = new THREE.MeshLambertMaterial({ color: 0xe9cf8c });
    const spotMat = new THREE.MeshBasicMaterial({ color: 0xbfe6ff });
    PODIUMS.forEach((pd, i) => {
      const hero = i === 0, R = hero ? 5.6 : 4.4, H = hero ? 0.9 : 0.7;
      const toCenter = Math.atan2(-pd.x, -pd.z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.8, R + 1.3, 0.5, 26), discBase); base.position.set(pd.x, 0.3, pd.z); group.add(base);
      const d = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 26), discTop); d.position.set(pd.x, 0.3 + H / 2, pd.z); d.receiveShadow = true; group.add(d);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R - 0.2, 0.26, 8, 28), new THREE.MeshBasicMaterial({ color: hero ? 0xff7a3c : 0x2fb6d6 })); ring.rotation.x = Math.PI / 2; ring.position.set(pd.x, 0.3 + H + 0.08, pd.z); group.add(ring);
      anim.push({ mesh: ring, phase: i * 1.3, glow: true });
      for (const sgn of [-1, 1]) {
        const lx = pd.x - Math.sin(toCenter) * (R + 2.2) + Math.cos(toCenter) * sgn * (R + 1);
        const lz = pd.z - Math.cos(toCenter) * (R + 2.2) - Math.sin(toCenter) * sgn * (R + 1);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 7, 6), M.woodDark); pole.position.set(lx, 3.5, lz); group.add(pole);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 0.7), spotMat); lamp.position.set(lx, 7, lz); group.add(lamp);
      }
      const plate = signMesh('—', hero ? 9 : 7, '#2a1a08', hero ? '#ffe08a' : '#eaf7ff');
      plate.position.set(pd.x + Math.sin(toCenter) * (R + 0.3), 1.5, pd.z + Math.cos(toCenter) * (R + 0.3)); plate.rotation.y = toCenter; group.add(plate); podiumPlates.push(plate);
      const mount = new THREE.Group(); mount.position.set(pd.x, 0.3 + H, pd.z); mount.rotation.y = toCenter; group.add(mount); podiumMounts.push(mount);
      addSolid(pd.x, pd.z, (R + 1) * 2, (R + 1) * 2);
    });
    const aPost = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 11, 6), M.woodDark); aPost.position.set(-38, 5.5, -34); group.add(aPost);
    const aSign = signMesh('FUHRPARK', 18, '#2a1a08', '#ffe08a'); aSign.position.set(-34, 10, -30); aSign.rotation.y = Math.atan2(34, 30); group.add(aSign);

    // ---- Palmen, Felsen, Blumen über die Insel verteilt (Strand dicht, Mitte offen)
    for (let a = 0; a < 26; a++) {                        // Strandgürtel
      const an = a / 26 * Math.PI * 2, r = 55 + Math.random() * 4;
      palm(Math.cos(an) * r, Math.sin(an) * r, 0.9 + Math.random() * 0.5, false);
      if (a % 3 === 0) rock(Math.cos(an) * (r - 3), Math.sin(an) * (r - 3), 0.8 + Math.random() * 0.6, false);
    }
    // Akzent-Palmen und Blumen an den Hütten und Wegen (mit Kollision im Inneren)
    for (const [x, z] of [[-20, -44], [20, -44], [-40, 14], [40, 14], [-40, -16], [40, -16], [-22, 40], [22, 40]]) { palm(x, z, 1 + Math.random() * 0.3, true); flowers(x + 3, z + 2, 6, 2.6); }
    for (const [x, z] of [[-14, 10], [14, 10], [0, 20], [-16, -8], [16, -8]]) flowers(x, z, 8, 3);
    flowers(0, -16, 10, 5); flowers(0, 16, 10, 5);

    // ---- Stationen (Näherungszonen vor den Hütten)
    stations.push(
      { id: 'garage', label: 'Garage öffnen', screen: 'garage', x: 0, z: -34, r: 11 },
      { id: 'shop', label: 'Shop öffnen', screen: 'shop', x: 34, z: 0, r: 11 },
      { id: 'steckbrief', label: 'Steckbrief & Optionen', screen: 'settings', x: -34, z: 0, r: 11 },
      { id: 'reise', label: 'Reise: Karte & Modus', screen: 'maps', x: 0, z: 38, r: 12 },
    );
  }

  return {
    EDGE,
    get physics() { return { ramps: [], boosts: [], solids, bumpers: [], waters: [], roads: [] }; },
    get stations() { return stations; },
    get podiumCount() { return PODIUMS.length; },
    spawn: { x: 0, z: 10, yaw: 0 },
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
        if (a.glow) a.mesh.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2 + a.phase));
        else if (a.jet) { a.mesh.scale.y = 1 + 0.25 * Math.sin(t * 5 + a.phase); a.mesh.material.opacity = 0.6 + 0.3 * (0.5 + 0.5 * Math.sin(t * 5 + a.phase)); }
        else if (a.river) a.mesh.position.y = a.baseY + 0.05 * Math.sin(t * 1.6 + a.phase);   // Wasser wogt leicht
        else a.mesh.material.opacity = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.4 + a.phase));
      }
      if (podiumMounts[0]) podiumMounts[0].rotation.y = t * 0.5;
    },
  };
}
