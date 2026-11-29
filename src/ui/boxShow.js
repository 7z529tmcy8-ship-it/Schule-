import * as THREE from 'three';
import { icon } from './icons.js';
import { sfx } from '../audio/sfx.js';
import { VEHICLES } from '../entities/vehicleTypes.js';
import { buildVehicleMesh } from '../render/voxelModels.js';

// Die Kisten-Show in echtem 3D (eigene kleine Szene über dem Spiel):
// 1. Eine beschlagene Holzkiste stürzt auf einen Sockel und federt ab.
// 2. 3× antippen: Die Kiste ruckt, Funken sprühen, Fugen und Risse glühen – ab dem 2. Tippen
//    in der Farbe der Seltenheit; seltene Kisten zittern vor dem Öffnen länger.
// 3. Der Deckel fliegt weg, die vier Wände klappen nach außen auf, eine Lichtsäule schießt hoch.
// 4. Das neue Auto steigt aus dem Licht auf und dreht sich auf dem Sockel; darunter die Karte.

const TAPS = 3;
const TIER_LEVEL = { common: 0, rare: 1, epic: 2, legendary: 3 };
const S = 0.25;   // Kisten-Maßstab (Klötzchen → Meter)

// ---------------------------------------------------------------- Kisten-Modell
function makeCrate(mats) {
  const W = 12, H = 10, T = 0.9;            // Breite, Höhe, Plankendicke (Klötzchen)
  const crate = new THREE.Group();
  const add = (parent, mat, x, y, z, w, h, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w * S, h * S, d * S), mat);
    m.position.set(x * S, y * S, z * S);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // Boden
  add(crate, mats.woodDark, 0, 0.5, 0, W, 1, W);

  // Vier Wände – jede an ihrer Unterkante drehbar (zum Aufklappen)
  const walls = [];
  for (let k = 0; k < 4; k++) {
    const hinge = new THREE.Group();
    const ang = k * Math.PI / 2;
    hinge.rotation.y = ang;
    const pivot = new THREE.Group();       // Drehpunkt an der Unterkante außen
    pivot.position.set(0, 1 * S, (W / 2) * S);
    hinge.add(pivot);
    const wall = new THREE.Group();
    wall.position.set(0, 0, -T / 2 * S);
    pivot.add(wall);
    // Planken (abwechselnd hell/dunkel) mit glühenden Fugen dazwischen
    const planks = 4, ph = (H - 1) / planks;
    for (let p = 0; p < planks; p++) {
      add(wall, p % 2 ? mats.wood : mats.woodLight, 0, ph * p + ph / 2, 0, W - 0.4, ph - 0.25, T);
      if (p > 0) add(wall, mats.glow, 0, ph * p, -0.05, W - 1.6, 0.18, T + 0.12);
    }
    // Diagonale Strebe + Metallecken + Nieten
    const brace = add(wall, mats.woodDark, 0, H / 2 - 0.5, T / 2 + 0.15, 1.1, H * 1.05, 0.35);
    brace.rotation.z = Math.atan2(W - 2, H - 2);
    for (const sx of [-1, 1]) {
      add(wall, mats.metal, sx * (W / 2 - 0.6), H / 2 - 0.5, T / 2 + 0.2, 1.3, H - 0.8, 0.3);
      for (const y of [1.2, H - 2.2]) add(wall, mats.gold, sx * (W / 2 - 0.6), y, T / 2 + 0.4, 0.45, 0.45, 0.2);
    }
    // Risse (erscheinen beim Antippen)
    const cracks = [];
    for (let c = 0; c < 3; c++) {
      const g = new THREE.Group();
      g.position.set((c - 1) * 3.2 * S, (3 + c * 1.6) * S, (T / 2 + 0.05) * S);
      for (let s = 0; s < 3; s++) {
        const seg = add(g, mats.glow, s * 0.6, -s * 0.9, 0, 0.25, 1.4, 0.1);
        seg.rotation.z = (s % 2 ? 0.7 : -0.5) + c * 0.3;
      }
      g.visible = false;
      wall.add(g);
      cracks.push(g);
    }
    crate.add(hinge);
    walls.push({ pivot, cracks });
  }

  // Deckel mit Griffen und goldenem Emblem
  const lid = new THREE.Group();
  lid.position.y = H * S;
  add(lid, mats.wood, 0, 0.6, 0, W + 0.6, 1.2, W + 0.6);
  add(lid, mats.woodLight, 0, 1.25, 0, W - 1.2, 0.2, W - 1.2);
  add(lid, mats.metal, 0, 1.3, 0, W + 0.7, 0.35, 1.4);
  add(lid, mats.metal, 0, 1.3, 0, 1.4, 0.35, W + 0.7);
  add(lid, mats.gold, 0, 1.6, 0, 2.6, 0.6, 2.6);
  add(lid, mats.glow, 0, 1.95, 0, 1.4, 0.3, 1.4);
  for (const sx of [-1, 1]) add(lid, mats.metal, sx * (W / 2 - 1.8), 1.8, 0, 0.5, 0.8, 3.2);
  add(lid, mats.glow, 0, 0.05, 0, W + 0.2, 0.15, W + 0.2);                    // Lichtspalt unter dem Deckel
  crate.add(lid);

  // Schloss vorne
  const lock = add(crate, mats.gold, 0, H - 1.5, W / 2 + 0.7, 2.2, 2.4, 0.6);
  add(crate, mats.metal, 0, H - 1.9, W / 2 + 1.05, 0.6, 0.9, 0.15);

  return { crate, walls, lid, lock, height: H * S };
}

function makePedestal(mats) {
  const g = new THREE.Group();
  const ring = (r, h, y, mat) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 8), mat);
    m.position.y = y; m.receiveShadow = true; m.castShadow = true;
    g.add(m);
    return m;
  };
  ring(3.4, 0.5, -0.25, mats.stone);
  ring(3.0, 0.25, 0.12, mats.stoneLight);
  const rim = ring(3.08, 0.08, 0.02, mats.glow);
  return { pedestal: g, rim };
}

export function createBoxShow(root, { onPreview, onFinish, shake }) {
  let res = null, taps = 0, phase = 'idle', t = 0, phaseT = 0, idleTimer = 0;
  let three = null;   // wird beim ersten Öffnen aufgebaut

  function setup() {
    const canvas = document.createElement('canvas');
    canvas.className = 'bx-canvas';
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

    const glowColor = new THREE.Color(0xffffff);
    const mats = {
      wood: new THREE.MeshStandardMaterial({ color: 0x9a6638, roughness: 0.85 }),
      woodLight: new THREE.MeshStandardMaterial({ color: 0xb37a45, roughness: 0.85 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.9 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x8e98a4, metalness: 0.75, roughness: 0.35 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xffc23c, metalness: 0.85, roughness: 0.25, emissive: 0x3a2400 }),
      glow: new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.35 }),
      stone: new THREE.MeshStandardMaterial({ color: 0x2a3348, roughness: 0.7 }),
      stoneLight: new THREE.MeshStandardMaterial({ color: 0x3a4660, roughness: 0.6 }),
    };

    scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a1f2e, 0.9));
    const key = new THREE.DirectionalLight(0xfff2dc, 2.2);
    key.position.set(4, 9, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
    scene.add(key);
    const rimLight = new THREE.PointLight(0xffffff, 0, 14, 1.5);
    rimLight.position.set(0, 2, 0);
    scene.add(rimLight);
    const backLight = new THREE.PointLight(0x6a8cff, 18, 16, 2);
    backLight.position.set(-4, 5, -5);
    scene.add(backLight);

    const { pedestal, rim } = makePedestal(mats);
    scene.add(pedestal);

    // Lichtsäule (beim Öffnen)
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.6, 14, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    beam.position.y = 7;
    scene.add(beam);

    // 3D-Funken / Splitter (kleiner Vorrat)
    const P = 160;
    const sparkGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, P);
    sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sparks.frustumCulled = false;
    const sp = Array.from({ length: P }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, rx: 0, ry: 0, wx: 0, wy: 0, long: 1 }));
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < P; i++) { sparks.setMatrixAt(i, zero); sparks.setColorAt(i, new THREE.Color(0xffffff)); }
    scene.add(sparks);
    let nextSpark = 0;
    const col = new THREE.Color();
    function burst(n, x, y, z, speed, colors, size = 1, long = 1) {
      for (let k = 0; k < n; k++) {
        const p = sp[nextSpark]; sparks.setColorAt(nextSpark, col.set(colors[k % colors.length]));
        nextSpark = (nextSpark + 1) % P;
        const a = Math.random() * Math.PI * 2, e = Math.random() * 0.9 + 0.2;
        Object.assign(p, { life: 0.6 + Math.random() * 0.6, x, y, z, s: size * (0.6 + Math.random() * 0.9),
          vx: Math.cos(a) * Math.cos(e) * speed, vy: Math.sin(e) * speed * 1.3, vz: Math.sin(a) * Math.cos(e) * speed,
          rx: Math.random() * 6, ry: Math.random() * 6, wx: (Math.random() - 0.5) * 22, wy: (Math.random() - 0.5) * 22, long });
      }
      sparks.instanceColor.needsUpdate = true;
    }
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), eu = new THREE.Euler();
    function updateSparks(dt) {
      for (let i = 0; i < P; i++) {
        const p = sp[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) { sparks.setMatrixAt(i, zero); continue; }
        p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; p.wx *= 0.5; p.wy *= 0.5; }
        p.rx += p.wx * dt; p.ry += p.wy * dt;                    // Splitter wirbeln durch die Luft
        const k = Math.min(1, p.life * 2) * p.s;
        q4.setFromEuler(eu.set(p.rx, p.ry, 0));
        m4.compose(v3.set(p.x, p.y, p.z), q4, s3.set(k, k, k * p.long));
        sparks.setMatrixAt(i, m4);
      }
      sparks.instanceMatrix.needsUpdate = true;
    }

    // Druckwellen: flache Ringe, die am Boden auseinanderlaufen
    const rings = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.06; m.visible = false;
      scene.add(m);
      return { m, t: 1, dur: 1, size: 1 };
    });
    function shockwave(color, size, dur = 0.6, y = 0.06) {
      const r = rings.reduce((a, b) => (b.t / b.dur > a.t / a.dur ? b : a));
      Object.assign(r, { t: 0, dur, size });
      r.m.material.color.set(color); r.m.position.y = y; r.m.visible = true;
    }
    function updateRings(dt) {
      for (const r of rings) {
        if (!r.m.visible) continue;
        r.t += dt;
        const k = Math.min(1, r.t / r.dur), e = 1 - Math.pow(1 - k, 3);
        r.m.scale.setScalar(0.3 + e * r.size);
        r.m.material.opacity = (1 - k) * 0.9;
        if (k >= 1) r.m.visible = false;
      }
    }

    root.appendChild(canvas);
    three = { shockwave, updateRings, renderer, scene, camera, mats, glowColor, rimLight, rim, beam, burst, updateSparks, crate: null, car: null, canvas };
    window.addEventListener('resize', resize);
    resize();
  }

  function resize() {
    if (!three) return;
    const w = window.innerWidth, h = window.innerHeight;
    three.renderer.setSize(w, h);
    three.camera.aspect = w / h;
    // Hochformat: weiter weg, damit alles draufpasst
    // Abstand so wählen, dass auch im Hochformat ~7,5 m Breite sichtbar sind (aufgeklappte Kiste)
    three.camera.userData.dist = Math.max(11.5, 3.8 / (Math.tan(16 * Math.PI / 180) * (w / h)));
    three.camera.updateProjectionMatrix();
  }

  function buildCrate() {
    if (three.crate) three.scene.remove(three.crate.crate);
    if (three.car) { three.scene.remove(three.car); three.car = null; }
    three.crate = makeCrate(three.mats);
    three.scene.add(three.crate.crate);
  }

  // ---------------------------------------------------------------- Ablauf
  function setGlow(color, strength) {
    three.glowColor.set(color);
    three.mats.glow.opacity = strength;
    three.rimLight.color.set(color);
    three.rimLight.intensity = strength * 40;
  }

  let jolt = { rx: 0, rz: 0, s: 0 };     // Ruck-Feder beim Antippen
  let carLanded = false, carSquash = 0;
  let lidRattle = 0, rumble = 0;

  let hitstop = 0, punch = 0, slowmo = 0;   // Mini-Freeze, Kamera-Zoom-Ruck, Zeitlupe beim Aufplatzen

  // kleine Welle an der Fingerstelle
  function tapRipple(x, y) {
    const layer = root.querySelector('.bx-fx');
    if (!layer || x == null) return;
    const r = document.createElement('i');
    r.className = 'bx-ripple';
    r.style.left = `${x}px`; r.style.top = `${y}px`;
    layer.appendChild(r);
    setTimeout(() => r.remove(), 500);
  }

  function tap(x, y) {
    if (phase !== 'tap') return;
    clearTimeout(idleTimer);
    taps++;
    hitstop = 0.05 + taps * 0.02;
    punch = 0.6 + taps * 0.25;
    tapRipple(x, y);
    const level = TIER_LEVEL[res.tier];
    const c = three.crate;
    jolt = { rx: (Math.random() - 0.5) * 0.5, rz: (Math.random() - 0.5) * 0.5, s: 0.22 };
    lidRattle = 0.35;
    for (const w of c.walls) w.cracks.forEach((g, i) => { g.visible = i < taps; });
    const color = taps >= 2 ? res.color : '#ffffff';
    setGlow(color, 0.35 + taps * 0.2);
    sfx.crack(taps);
    shake?.(0.2 + taps * 0.12);
    three.burst(10 + taps * 8, 0, 1.6, 0, 3 + taps, taps >= 2 ? [res.color, '#ffffff', '#ffe066'] : ['#ffffff', '#ffe9b0', '#c89060']);
    three.burst(8 + taps * 3, 0, 2.4, 1.6, 3 + taps * 0.6, res.kind === 'gold' ? ['#ffc93c', '#b07a10'] : ['#b37a45', '#6b4426'], 1.3, 3);   // Holzsplitter (länglich, wirbeln)
    three.shockwave(taps >= 2 ? res.color : '#ffffff', 1.6 + taps * 0.4, 0.45);
    root.querySelector('.bx-hint').textContent = taps < TAPS ? `Noch ${TAPS - taps}× tippen!` : '';
    root.dataset.charge = taps;
    if (taps >= 2) root.style.setProperty('--glow', res.color);
    if (taps >= TAPS) {
      phase = 'charge';
      phaseT = 0;
      rumble = 0.6 + level * 0.45;           // seltene Kisten zittern länger
      sfx.riser(rumble);
    } else {
      idleTimer = setTimeout(() => { if (phase === 'tap') lidRattle = 0.25; }, 1500);
    }
  }

  function open() {
    phase = 'open';
    phaseT = 0;
    root.classList.add('burst');
    sfx.burst();
    shake?.(1.0);
    const c = three.crate;
    c.lid.userData.v = { y: 9, rx: -6 + Math.random() * 2, rz: 3 };
    setGlow(res.color, 1);
    three.beam.material.color.set(res.color);
    three.burst(70, 0, 1.8, 0, 7, [res.color, '#ffffff', '#ffe066', res.color], 1.4);
    three.burst(24, 0, 1.2, 0, 6, res.kind === 'gold' ? ['#ffc93c', '#e8a91e', '#b07a10', '#8e98a4'] : ['#b37a45', '#9a6638', '#6b4426', '#8e98a4'], 1.7, 3);
    three.shockwave(res.color, 7, 0.9);
    setTimeout(() => three.shockwave('#ffffff', 5, 0.7), 120);
    slowmo = 0.45;                              // kurz Zeitlupe, dann wieder normal
    punch = 2.2;
    carLanded = false;
    domConfetti(70, [res.color, '#ffffff', '#ffe066', res.color]);
    // Auto vorbereiten (versteckt in der Kiste)
    const mesh = buildVehicleMesh(VEHICLES[res.id], { xrayOutline: false });
    const car = mesh.group;
    const size = Math.max(...VEHICLES[res.id].model.map(([x, y, z, w, h, d]) => Math.max(Math.abs(z) + d / 2, Math.abs(x) + w / 2))) * 0.25;
    car.userData.baseScale = Math.min(1.1, 2.6 / size);
    car.scale.setScalar(car.userData.baseScale * 0.55);
    car.position.y = -2;
    car.traverse(o => { if (o.isMesh) o.castShadow = true; });
    three.scene.add(car);
    three.car = car;
    onPreview(res.id);
  }

  function reveal() {
    phase = 'reveal';
    root.classList.add('revealed');
    sfx.fanfare(TIER_LEVEL[res.tier]);
    const card = root.querySelector('.bx-card');
    card.innerHTML = `
      <div class="bx-ribbon" style="background:${res.color}">${res.tierName}</div>
      <div class="bx-name ${res.tier}">${res.name.split('').map((ch, i) => `<span style="animation-delay:${0.25 + i * 0.035}s">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('')}</div>
      ${res.duplicate
        ? `<div class="bx-dupe">Hast du schon – <b class="bx-count">0</b> ${icon('coin')} zurück</div>`
        : `<div class="bx-stamp">NEU!</div>`}
      <div class="btn-row">
        <button class="big" data-act="drive">${icon('play')} Losfahren</button>
        <button class="big ghost" data-act="close">Weiter</button>
      </div>`;
    card.classList.add('show');
    if (res.duplicate) {
      const el = card.querySelector('.bx-count');
      let n = 0;
      const step = () => { n = Math.min(res.refund, n + 3); el.textContent = n; if (n % 9 === 0) sfx.coin(); if (n < res.refund) requestAnimationFrame(step); };
      setTimeout(step, 700);
    } else {
      setTimeout(() => { sfx.thud(); shake?.(0.4); }, 650);
    }
    if (res.tier === 'legendary') {
      let k = 0;
      const rain = setInterval(() => {
        domConfetti(6, ['#ffc93c', '#fff1b8', '#ff9f1a'], { x: Math.random() * window.innerWidth, y: -10 }, 0.5);
        if (++k > 16) clearInterval(rain);
      }, 120);
    }
  }

  function domConfetti(n, colors, from = null, spread = 1.5) {
    const layer = root.querySelector('.bx-fx');
    const r = from ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.42 };
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'bx-p confetti';
      const a = Math.random() * Math.PI * 2, d = (80 + Math.random() * 260) * spread;
      p.style.left = `${r.x}px`; p.style.top = `${r.y}px`;
      p.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      p.style.setProperty('--dy', `${Math.sin(a) * d - 120 * spread}px`);
      p.style.setProperty('--rot', `${(Math.random() - 0.5) * 900}deg`);
      p.style.setProperty('--dur', `${0.8 + Math.random() * 0.8}s`);
      p.style.background = colors[i % colors.length];
      const s = 6 + Math.random() * 10;
      p.style.width = `${s}px`; p.style.height = `${s * 0.45}px`;
      layer.appendChild(p);
      setTimeout(() => p.remove(), 1800);
    }
  }

  // ---------------------------------------------------------------- Animation pro Bild
  let raf = 0, last = 0, zoomOut = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const cam = three.camera;
    const realDt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    // Hitstop (kurzes Anhalten) und Zeitlupe machen Treffer spürbar
    let dt = realDt;
    if (hitstop > 0) { hitstop -= realDt; dt = realDt * 0.05; }
    else if (slowmo > 0) { slowmo -= realDt; dt = realDt * (0.25 + 0.75 * (1 - Math.max(0, slowmo) / 0.45)); }
    punch *= Math.exp(-realDt * 9);
    cam.fov = 32 - punch * 1.6;
    cam.updateProjectionMatrix();
    t += dt; phaseT += dt;
    const c = three.crate;

    // Kamera: leichtes Schwenken, beim Enthüllen langsames Umkreisen
    // Beim Enthüllen weich zurückfahren, damit das Auto über der Karte steht
    zoomOut += ((phase === 'reveal' ? 1 : 0) - zoomOut) * Math.min(1, dt * 2.5);
    const dist = (cam.userData.dist ?? 11.5) * (1 + zoomOut * 0.35);
    const orbit = phase === 'reveal' || phase === 'open' ? t * 0.35 : Math.sin(t * 0.5) * 0.25;
    cam.position.set(Math.sin(orbit + 0.5) * dist, 4.6 + zoomOut * 1.2, Math.cos(orbit + 0.5) * dist);
    cam.lookAt(0, 1.4 - zoomOut * 2.6, 0);

    if (phase === 'drop') {
      // Fallen mit Drehung, Aufprall mit Stauchen
      const T = 0.55, k = Math.min(1, phaseT / T);
      c.crate.position.y = (1 - k * k) * 9;
      c.crate.rotation.y = (1 - k) * 1.6;
      c.crate.rotation.z = (1 - k) * 0.4;
      if (k >= 1) {
        phase = 'land'; phaseT = 0;
        sfx.thud(); shake?.(0.6);
        three.burst(26, 0, 0.2, 0, 3.5, ['#c9b48a', '#8a7a5c', '#ffffff']);
        three.shockwave('#ffffff', 3.2, 0.5, 0.62);   // Staubring beim Aufprall
        punch = 1;
      }
    } else if (phase === 'land') {
      const k = Math.min(1, phaseT / 0.45);
      const sq = Math.sin(k * Math.PI) * (1 - k) * 0.35;
      c.crate.scale.set(1 + sq, 1 - sq, 1 + sq);
      c.crate.position.y = 0; c.crate.rotation.set(0, 0, 0);
      if (k >= 1) {
        phase = 'tap';
        c.crate.scale.set(1, 1, 1);
        root.querySelector('.bx-hint').textContent = `Tippe ${TAPS}× auf die Kiste!`;
      }
    } else if (phase === 'tap' || phase === 'charge') {
      // Ruck-Feder und Deckel-Klappern
      jolt.rx *= Math.exp(-dt * 7); jolt.rz *= Math.exp(-dt * 7); jolt.s *= Math.exp(-dt * 9);
      const wob = Math.sin(t * 38);
      c.crate.rotation.x = jolt.rx * wob;
      c.crate.rotation.z = jolt.rz * wob;
      c.crate.scale.set(1 + jolt.s * 0.6, 1 - jolt.s, 1 + jolt.s * 0.6);
      lidRattle *= Math.exp(-dt * 6);
      c.lid.position.y = c.height + Math.abs(Math.sin(t * 45)) * lidRattle * 0.35;
      c.lid.rotation.z = Math.sin(t * 31) * lidRattle * 0.06;
      // Leuchten pulsiert
      three.mats.glow.opacity = Math.min(1, 0.3 + taps * 0.22 + Math.sin(t * 6) * 0.08);
      if (phase === 'charge') {
        const r = Math.min(1, phaseT / rumble);
        c.crate.position.x = (Math.random() - 0.5) * 0.12 * (0.4 + r);
        c.crate.position.z = (Math.random() - 0.5) * 0.12 * (0.4 + r);
        c.lid.position.y = c.height + Math.random() * 0.18 * r;
        three.rimLight.intensity = 40 + r * 60;
        if (Math.random() < 0.3) three.burst(2, (Math.random() - 0.5) * 3, 2.6, (Math.random() - 0.5) * 3, 2, [res.color, '#ffffff']);
        if (phaseT >= rumble) { c.crate.position.set(0, 0, 0); open(); }
      }
    } else if (phase === 'open' || phase === 'reveal') {
      // Deckel fliegt, Wände klappen auf, Lichtsäule, Auto steigt auf
      const lv = c.lid.userData.v;
      if (lv) {
        lv.y -= 14 * dt;
        c.lid.position.y += lv.y * dt;
        c.lid.position.x += 1.5 * dt;
        c.lid.rotation.x += lv.rx * dt;
        c.lid.rotation.z += lv.rz * dt;
        if (c.lid.position.y < -6) { c.lid.visible = false; c.lid.userData.v = null; }
      }
      const openK = Math.min(1, phaseT / 0.7);
      const ease = 1 - Math.pow(1 - openK, 3);
      for (const w of c.walls) w.pivot.rotation.x = ease * (Math.PI / 2 + 0.05);
      c.lock.visible = openK < 0.2;
      const beam = three.beam.material;
      beam.opacity = phase === 'open' ? Math.min(0.55, phaseT * 1.5) : 0.25 + Math.sin(t * 3) * 0.06;
      three.beam.rotation.y += dt;
      const car = three.car;
      if (car) {
        // springt aus der Kiste (Wurfparabel über das Ziel hinaus), landet mit Aufprall und federt nach
        const k = Math.min(1, Math.max(0, (phaseT - 0.25) / 0.85));
        const base = car.userData.baseScale;
        if (!carLanded) {
          car.position.y = -2 + k * 2.6 + Math.sin(k * Math.PI) * 2.2;
          car.scale.setScalar(base * (0.55 + 0.45 * Math.min(1, k * 1.6)));
          car.rotation.y += dt * 5 * (1 - k * 0.7);
          if (k >= 1) {
            carLanded = true; carSquash = 1;
            car.position.y = 0.6;
            sfx.land(); shake?.(0.5);
            three.shockwave(res.color, 4.5, 0.6, 0.62);
            three.burst(24, 0, 0.8, 0, 4, [res.color, '#ffffff', '#ffe066']);
          }
        } else {
          carSquash *= Math.exp(-dt * 5);
          const w = Math.sin(t * 22) * carSquash * 0.16;
          car.scale.set(base * (1 + w), base * (1 - w), base * (1 + w));
          car.rotation.y += dt * 0.7;
        }
      }
      three.mats.glow.opacity = 0.8 + Math.sin(t * 5) * 0.15;
      if (phase === 'open' && phaseT > 1.35) reveal();
    }

    three.rim.material.color.copy(three.glowColor);
    three.updateSparks(dt);
    three.updateRings(dt);
    three.renderer.render(three.scene, cam);
  }

  // ---------------------------------------------------------------- Bedienung
  root.addEventListener('pointerdown', e => {
    if (e.target.closest('[data-act]')) return;
    tap(e.clientX, e.clientY);
  });
  root.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act || phase !== 'reveal') return;
    sfx.click();
    close(act);
  });

  function close(act) {
    phase = 'idle';
    cancelAnimationFrame(raf);
    root.hidden = true;
    root.className = 'boxshow';
    onFinish(res, act);
  }

  return {
    open(result) {
      res = result;
      taps = 0; t = 0; phaseT = 0; last = 0; zoomOut = 0;
      jolt = { rx: 0, rz: 0, s: 0 }; lidRattle = 0; hitstop = 0; punch = 0; slowmo = 0; carLanded = false;
      root.className = 'boxshow';
      root.style.setProperty('--glow', '#ffffff');
      root.dataset.charge = 0;
      root.innerHTML = `
        <div class="bx-rays"></div>
        <div class="bx-hint"></div>
        <div class="bx-card"></div>
        <div class="bx-fx"></div>
        <div class="bx-flash"></div>`;
      root.hidden = false;
      if (!three) setup(); else root.prepend(three.canvas);
      root.insertBefore(three.canvas, root.querySelector('.bx-hint'));
      resize();
      // Goldkiste: goldene Planken statt Holz
      const gold = res.kind === 'gold';
      three.mats.wood.color.setHex(gold ? 0xe8a91e : 0x9a6638);
      three.mats.woodLight.color.setHex(gold ? 0xffc93c : 0xb37a45);
      three.mats.woodDark.color.setHex(gold ? 0xb07a10 : 0x6b4426);
      for (const m of [three.mats.wood, three.mats.woodLight, three.mats.woodDark]) { m.metalness = gold ? 0.7 : 0; m.roughness = gold ? 0.3 : 0.85; m.emissive.setHex(gold ? 0x3a2600 : 0x000000); }
      buildCrate();
      setGlow('#ffffff', 0.25);
      three.beam.material.opacity = 0;
      phase = 'drop';
      sfx.whoosh();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },
  };
}
