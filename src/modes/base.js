import * as THREE from 'three';

// "Deine Basis" – ein fahrbares Hub-Gelände. Kein Rennen: keine Polizei, kein Schaden, kein Game-Over.
// Rundherum stehen Gebäude; fährt man zu einem heran, lässt sich die passende Seite öffnen (Garage, Shop, Reise, Steckbrief).
// Das Modul baut nur die Szene und liefert Physik (feste Rechtecke) und Stationen (Näherungszonen). Der Boden kommt aus der Welt.

const EDGE = 74;                 // halber Innenmaß der Begrenzungsmauer (~148 m Hof)
const WALL_T = 3, WALL_H = 7;

// Schild mit Text (Canvas-Textur), damit man sofort sieht, was welches Gebäude ist.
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
  const solids = [];           // feste Rechtecke { minX, maxX, minZ, maxZ }
  const stations = [];         // { id, label, screen, x, z, r }
  const anim = [];             // { mesh, phase } – pulsierende Leuchtteile
  const podiumMounts = [];     // leere Gruppen, in die main.js die Ausstellungs-Autos hängt
  const podiumPlates = [];     // Namensschilder der Podeste (Textur wird ausgetauscht)
  const PODIUMS = [            // Ausstellung im Nordwesten; i0 = Hero (dreht), i1/i2 seitlich
    { x: -28, z: -28 }, { x: -44, z: -14 }, { x: -14, z: -44 },
  ];
  let built = false;

  const addSolid = (x, z, w, d) => solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

  function build() {
    if (built) return; built = true;

    // ---- Boden-Plaza über dem Gras (heller Beton) mit Randstreifen und Mittelkreis
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2 * EDGE, 0.3, 2 * EDGE), new THREE.MeshLambertMaterial({ color: 0x9aa0a8 }));
    slab.position.y = 0.05; slab.receiveShadow = true; group.add(slab);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(2 * EDGE - 14, 0.3, 2 * EDGE - 14), new THREE.MeshLambertMaterial({ color: 0x868d96 }));
    inner.position.y = 0.09; inner.receiveShadow = true; group.add(inner);
    // gelbe Randleisten (Curb) innen an der Mauer
    const curbMat = new THREE.MeshLambertMaterial({ color: 0xf2b42a });
    for (const [w, d, x, z] of [[2 * EDGE, 1.4, 0, -EDGE + 0.8], [2 * EDGE, 1.4, 0, EDGE - 0.8], [1.4, 2 * EDGE, -EDGE + 0.8, 0], [1.4, 2 * EDGE, EDGE - 0.8, 0]]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, d), curbMat); l.position.set(x, 0.21, z); group.add(l);
    }
    // Mittelkreis mit Emblem-Ring
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 0.32, 40), new THREE.MeshLambertMaterial({ color: 0x7e858e }));
    disc.position.y = 0.12; group.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.6, 10, 44), new THREE.MeshBasicMaterial({ color: 0xff5a3c }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.22; group.add(ring);
    const star = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.5, 8, 36), new THREE.MeshBasicMaterial({ color: 0x2f7bff }));
    star.rotation.x = Math.PI / 2; star.position.y = 0.22; group.add(star);
    // Fahrspur-Striche als Ring (Orientierung)
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf4f4ee });
    for (let a = 0; a < 40; a++) {
      const r = 30, an = a / 40 * Math.PI * 2;
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 2.2), dashMat);
      d.position.set(Math.cos(an) * r, 0.14, Math.sin(an) * r); d.rotation.y = -an; group.add(d);
    }

    // ---- Begrenzungsmauer (Mesh + Physik)
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x4a5560 });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xd8dde3 });
    const segs = [
      [-EDGE - WALL_T / 2, 0, WALL_T, 2 * EDGE + 2 * WALL_T], [EDGE + WALL_T / 2, 0, WALL_T, 2 * EDGE + 2 * WALL_T],
      [0, -EDGE - WALL_T / 2, 2 * EDGE, WALL_T], [0, EDGE + WALL_T / 2, 2 * EDGE, WALL_T],
    ];
    for (const [x, z, w, d] of segs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, d), wallMat);
      m.position.set(x, WALL_H / 2, z); m.receiveShadow = true; group.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.6, d + 0.4), capMat); cap.position.set(x, WALL_H, z); group.add(cap);
      addSolid(x, z, w, d);
    }

    // ---- Gebäude-Helfer
    const addBuilding = (x, z, w, d, h, color, roofCol) => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
      body.position.set(x, h / 2, z); body.castShadow = true; body.receiveShadow = true; group.add(body);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 1.3, d + 1.6), new THREE.MeshLambertMaterial({ color: roofCol }));
      roof.position.set(x, h + 0.65, z); roof.castShadow = true; group.add(roof);
      addSolid(x, z, w, d);
      return body;
    };
    const door = (x, y, z, w, h, rotY = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), new THREE.MeshLambertMaterial({ color: 0x20242c }));
      m.position.set(x, y, z); m.rotation.y = rotY; group.add(m);
    };
    const window2 = (x, y, z, w, h, rotY = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), new THREE.MeshLambertMaterial({ color: 0x8fd3ea }));
      m.position.set(x, y, z); m.rotation.y = rotY; group.add(m);
    };

    // ---- GARAGE (Nord): breite Halle mit Rolltor, Schild zum Hof (Richtung +z)
    addBuilding(0, -60, 44, 18, 11, 0xca6a32, 0x7a3d18);
    for (const sx of [-13, 0, 13]) door(sx, 4.6, -51.0, 11, 9.2);          // drei Rolltore
    for (const sx of [-13, 0, 13]) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.8, 0.5), new THREE.MeshLambertMaterial({ color: 0x20242c }));
      lintel.position.set(sx, 9.4, -51.0); group.add(lintel);
    }
    const gSign = signMesh('GARAGE', 20, '#1d2433', '#ffd21f'); gSign.position.set(0, 13.0, -51.2); group.add(gSign);

    // ---- SHOP (Ost): Glasfront zum Hof (Richtung -x)
    addBuilding(60, 0, 18, 30, 9, 0x2f7bff, 0x16407a);
    for (const sz of [-9, 0, 9]) window2(51.1, 4.6, sz, 0.3, 6, Math.PI / 2);
    door(51.1, 3.8, -4.5, 0.3, 7.6, Math.PI / 2);
    const sSign = signMesh('SHOP', 16, '#0e2a52', '#ffd21f'); sSign.position.set(51.3, 11.5, 0); sSign.rotation.y = -Math.PI / 2; group.add(sSign);

    // ---- STECKBRIEF (West): Behörden-Pavillon zum Hof (Richtung +x)
    addBuilding(-60, 0, 18, 30, 8.5, 0x5a6472, 0x343c47);
    for (const sz of [-9, 0, 9]) window2(-51.1, 4.4, sz, 0.3, 5.4, Math.PI / 2);
    door(-51.1, 3.8, 4.5, 0.3, 7.6, Math.PI / 2);
    const bSign = signMesh('STECKBRIEF', 16, '#20242c', '#ff5a3c'); bSign.position.set(-51.3, 11.0, 0); bSign.rotation.y = Math.PI / 2; group.add(bSign);

    // ---- REISE-TOR (Süd): Torbogen zum Durchfahren, Schild zum Hof (Richtung -z)
    const pillarMat = new THREE.MeshLambertMaterial({ color: 0x2f9d6a });
    for (const sx of [-11, 11]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(5, 13, 5), pillarMat);
      p.position.set(sx, 6.5, 60); p.castShadow = true; group.add(p);
      addSolid(sx, 60, 5, 5);
    }
    const arch = new THREE.Mesh(new THREE.BoxGeometry(32, 3.4, 5), pillarMat); arch.position.set(0, 14.7, 60); group.add(arch);
    const rSign = signMesh('REISE', 22, '#0d3a26', '#eafff2'); rSign.position.set(0, 14.7, 57.4); rSign.rotation.y = Math.PI; group.add(rSign);
    // leuchtendes Tor-Feld unter dem Bogen
    const portal = new THREE.Mesh(new THREE.BoxGeometry(17, 11, 0.5), new THREE.MeshBasicMaterial({ color: 0x3df0ff, transparent: true, opacity: 0.5 }));
    portal.position.set(0, 6.5, 60); group.add(portal); anim.push({ mesh: portal, phase: 0 });

    // ---- Deko: Laternen in den Ecken, Pflanzkübel am Mittelkreis
    const lampMat = new THREE.MeshLambertMaterial({ color: 0x2b2f38 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
    for (const [x, z] of [[-56, -56], [56, -56], [-56, 56], [56, 56]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 11, 8), lampMat);
      pole.position.set(x, 5.5, z); group.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 2.2), glowMat); head.position.set(x, 11, z); group.add(head);
      addSolid(x, z, 1.4, 1.4);
    }
    const plantMat = new THREE.MeshLambertMaterial({ color: 0x3f8f3a }), potMat = new THREE.MeshLambertMaterial({ color: 0x8a5a36 });
    for (let a = 0; a < 6; a++) {
      const an = a / 6 * Math.PI * 2, r = 17, x = Math.cos(an) * r, z = Math.sin(an) * r;
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.1, 1.4, 10), potMat); pot.position.set(x, 0.7, z); group.add(pot);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 8), plantMat); bush.position.set(x, 2.6, z); group.add(bush);
      addSolid(x, z, 2.6, 2.6);
    }

    // ---- Autosammlung: Ausstellungs-Podeste im Nordwesten (main.js hängt die Autos ein)
    const discTop = new THREE.MeshLambertMaterial({ color: 0x3a3f49 });
    const discBase = new THREE.MeshLambertMaterial({ color: 0x24282f });
    const spotMat = new THREE.MeshBasicMaterial({ color: 0xbfe6ff });
    PODIUMS.forEach((pd, i) => {
      const hero = i === 0, R = hero ? 5.8 : 4.6, H = hero ? 0.9 : 0.7;
      const toCenter = Math.atan2(-pd.x, -pd.z);                 // Blick (Auto-Front +z) zur Hofmitte
      const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.8, R + 1.3, 0.5, 28), discBase);
      base.position.set(pd.x, 0.25, pd.z); group.add(base);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 28), discTop);
      disc.position.set(pd.x, 0.25 + H / 2, pd.z); disc.receiveShadow = true; group.add(disc);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R - 0.2, 0.28, 8, 30), new THREE.MeshBasicMaterial({ color: hero ? 0xff5a3c : 0x2f7bff }));
      ring.rotation.x = Math.PI / 2; ring.position.set(pd.x, 0.25 + H + 0.08, pd.z); group.add(ring);
      anim.push({ mesh: ring, phase: i * 1.3, glow: true, baseCol: hero ? 0xff5a3c : 0x2f7bff });
      // zwei Scheinwerfer-Masten hinter dem Podest
      for (const sgn of [-1, 1]) {
        const lx = pd.x - Math.sin(toCenter) * (R + 2.4) + Math.cos(toCenter) * sgn * (R + 1.2);
        const lz = pd.z - Math.cos(toCenter) * (R + 2.4) - Math.sin(toCenter) * sgn * (R + 1.2);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 8, 6), discBase);
        pole.position.set(lx, 4, lz); group.add(pole);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.7), spotMat); lamp.position.set(lx, 8, lz); group.add(lamp);
      }
      // Namensschild an der Vorderkante, zur Mitte gedreht
      const plate = signMesh('—', hero ? 9 : 7, '#12151c', '#eaf2ff');
      plate.position.set(pd.x + Math.sin(toCenter) * (R + 0.3), 1.5, pd.z + Math.cos(toCenter) * (R + 0.3));
      plate.rotation.y = toCenter; group.add(plate); podiumPlates.push(plate);
      // Mount-Gruppe: hier hängt main.js das Auto ein (Front zur Mitte)
      const mount = new THREE.Group();
      mount.position.set(pd.x, 0.25 + H, pd.z); mount.rotation.y = toCenter;
      group.add(mount); podiumMounts.push(mount);
      addSolid(pd.x, pd.z, (R + 1) * 2, (R + 1) * 2);
    });
    // "AUSSTELLUNG"-Schild auf einem Pfosten über den Podesten
    const aPost = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 13, 6), discBase);
    aPost.position.set(-40, 6.5, -40); group.add(aPost);
    const aSign = signMesh('AUSSTELLUNG', 20, '#12151c', '#ffd21f'); aSign.position.set(-36, 11.5, -36); aSign.rotation.y = Math.atan2(36, 36); group.add(aSign);

    // ---- Stationen (Näherungszonen vor den Türen)
    stations.push(
      { id: 'garage', label: 'Garage öffnen', screen: 'garage', x: 0, z: -44, r: 11 },
      { id: 'shop', label: 'Shop öffnen', screen: 'shop', x: 45, z: 0, r: 11 },
      { id: 'steckbrief', label: 'Steckbrief ansehen', screen: 'settings', x: -45, z: 0, r: 11 },
      { id: 'reise', label: 'Losfahren (Karte wählen)', screen: 'maps', x: 0, z: 46, r: 12 },
    );
  }

  return {
    EDGE,
    get physics() { return { ramps: [], boosts: [], solids, bumpers: [], waters: [], roads: [] }; },
    get stations() { return stations; },
    get podiumCount() { return PODIUMS.length; },
    spawn: { x: 0, z: 6, yaw: 0 },
    load() { build(); },
    show() { build(); group.visible = true; },
    hide() { group.visible = false; },
    // Ausstellung: Mount-Gruppe eines Podests (zum Einhängen eines Auto-Meshes)
    podiumMount(i) { build(); return podiumMounts[i] ?? null; },
    // Namensschild eines Podests neu beschriften
    setPlate(i, text) {
      const plate = podiumPlates[i]; if (!plate) return;
      const old = plate.material.map;
      plate.material.map = signTexture(text || '—', '#12151c', i === 0 ? '#ffd21f' : '#eaf2ff');
      plate.material.needsUpdate = true; old?.dispose();
    },
    // nächste Station im Umkreis (oder null)
    nearest(x, z) {
      let best = null, bd = Infinity;
      for (const s of stations) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < s.r && d < bd) { bd = d; best = s; }
      }
      return best;
    },
    render(t) {
      for (const a of anim) {
        if (a.glow) a.mesh.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2 + a.phase));   // Podest-Ring pulsiert leicht
        else a.mesh.material.opacity = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.4 + a.phase));
      }
      // Hero-Podest (i0) dreht das Auto langsam
      if (podiumMounts[0]) podiumMounts[0].rotation.y = t * 0.5;
    },
  };
}
