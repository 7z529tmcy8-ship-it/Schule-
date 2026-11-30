import * as THREE from 'three';
import { icon } from './icons.js';
import { sfx } from '../audio/sfx.js';
import { VEHICLES } from '../entities/vehicleTypes.js';
import { buildVehicleMesh } from '../render/voxelModels.js';

// Belohnungs-Show für 1 Stunde Spielzeit (eigene 3D-Szene über dem Spiel):
// 1. Eine große goldene Taschenuhr schwebt herein, beide Zeiger rasen eine volle Stunde herum, das Ticken wird schneller.
// 2. Gong bei 12 Uhr → die Uhr zerspringt in goldene Splitter, Druckwelle, Blitz.
// 3. Lichtsäule in Mythisch-Farben, Münzregen, der Zähler rattert auf 10.000.
// 4. Das exklusive Auto steigt aus dem Licht auf einen goldenen Sockel, Funken kreisen um es.
// 5. Karte mit schimmerndem Rand: MYTHISCH, Name, „1 Stunde Blockjagd“, Knopf „Einsammeln“.
// Antippen spult bis zur Karte vor.

const T_FLY = 0.9, T_SPIN = 4.4, T_BREAK = 4.5, T_CAR = 6.0, T_CARD = 7.7;
const MYTH = [0xff3dbb, 0xb36bff, 0xffc93c, 0x3ef0ff];

export function createHourShow(root, { onFinish, shake }) {
  let three = null, res = null, t = 0, raf = 0, last = 0, ticks = 0, broke = false, coinsShown = 0, cardShown = false;

  function setup() {
    const canvas = document.createElement('canvas');
    canvas.className = 'bx-canvas';
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0xffe6ff, 0x1a1030, 1.0));
    const key = new THREE.DirectionalLight(0xfff2dc, 2.4); key.position.set(3, 8, 7); scene.add(key);
    const glow = new THREE.PointLight(0xff3dbb, 0, 18, 1.5); glow.position.set(0, 3, 1); scene.add(glow);

    const gold = new THREE.MeshStandardMaterial({ color: 0xe8b23a, metalness: 0.9, roughness: 0.25 });
    const goldDark = new THREE.MeshStandardMaterial({ color: 0xb07a10, metalness: 0.9, roughness: 0.35 });
    const ivory = new THREE.MeshStandardMaterial({ color: 0xfaf3e0, roughness: 0.6 });
    const ink = new THREE.MeshStandardMaterial({ color: 0x1d2433, roughness: 0.5 });

    // ---- Taschenuhr (Zifferblatt zur Kamera)
    const watch = new THREE.Group();
    const face = new THREE.Group(); face.rotation.x = Math.PI / 2; watch.add(face);
    const cyl = (r, h, mat, y = 0, segs = 40) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, segs), mat); m.position.y = y; face.add(m); return m; };
    cyl(2.25, 0.45, gold); cyl(2.05, 0.5, goldDark, 0.02); cyl(1.92, 0.52, ivory, 0.03);
    for (let h = 0; h < 12; h++) {                                     // Stundenmarken
      const a = h / 12 * Math.PI * 2, big = h % 3 === 0;
      const mk = new THREE.Mesh(new THREE.BoxGeometry(big ? 0.16 : 0.09, 0.05, big ? 0.42 : 0.26), ink);
      mk.position.set(Math.sin(a) * 1.6, 0.3, -Math.cos(a) * 1.6); mk.rotation.y = -a; face.add(mk);
    }
    const hand = (len, w, mat) => {
      const p = new THREE.Group(); p.position.y = 0.33;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, len), mat); m.position.z = -len / 2 + 0.15; p.add(m);
      face.add(p); return p;
    };
    const hourHand = hand(1.0, 0.16, ink), minHand = hand(1.55, 0.1, ink);
    cyl(0.14, 0.62, gold, 0.06);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 16), gold); crown.position.set(0, 2.45, 0); watch.add(crown);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 24), gold); bow.position.set(0, 2.95, 0); watch.add(bow);
    watch.position.y = 3.2;
    scene.add(watch);

    // ---- Goldener Sockel
    const pedestal = new THREE.Group();
    for (const [r, h, y, m] of [[3.2, 0.5, -0.25, goldDark], [2.8, 0.25, 0.12, gold]]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 10), m); c.position.y = y; pedestal.add(c);
    }
    scene.add(pedestal);

    // ---- Lichtsäule
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, 16, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff3dbb, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.position.y = 8; scene.add(beam);

    // ---- Splitter / Funken
    const P = 200, sp = Array.from({ length: P }, () => ({ life: 0 }));
    const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }), P);
    sparks.frustumCulled = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color();
    for (let i = 0; i < P; i++) { sparks.setMatrixAt(i, zero); sparks.setColorAt(i, col.set(0xffffff)); }
    scene.add(sparks);
    let next = 0;
    const burst = (n, x, y, z, speed, colors, size = 1) => {
      for (let k = 0; k < n; k++) {
        const p = sp[next]; sparks.setColorAt(next, col.set(colors[k % colors.length])); next = (next + 1) % P;
        const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2 - 0.3;
        Object.assign(p, { life: 0.9 + Math.random() * 0.8, x, y, z, s: size * (0.6 + Math.random()), vx: Math.cos(a) * Math.cos(e) * speed,
          vy: Math.sin(e) * speed + 2, vz: Math.sin(a) * Math.cos(e) * speed * 0.6 + 1.5, rx: 0, ry: 0, wx: (Math.random() - 0.5) * 20, wy: (Math.random() - 0.5) * 20 });
      }
      sparks.instanceColor.needsUpdate = true;
    };

    // ---- Münzregen
    const C = 70, coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.8, roughness: 0.25 }), C);
    coins.frustumCulled = false;
    const cs = Array.from({ length: C }, () => ({ on: false }));
    for (let i = 0; i < C; i++) coins.setMatrixAt(i, zero);
    scene.add(coins);

    // ---- kreisende Funken um das Auto
    const O = 24, orbit = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff }), O);
    orbit.frustumCulled = false;
    for (let i = 0; i < O; i++) { orbit.setMatrixAt(i, zero); orbit.setColorAt(i, col.set(MYTH[i % MYTH.length])); }
    scene.add(orbit);

    // ---- Druckwelle
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.position.set(0, 3.2, 0.2); scene.add(ring);

    root.appendChild(canvas);
    three = { renderer, scene, camera, canvas, watch, minHand, hourHand, beam, glow, sparks, sp, burst, coins, cs, orbit, ring, zero, car: null };
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!three) return;
    const w = window.innerWidth, h = window.innerHeight;
    three.renderer.setSize(w, h);
    three.camera.aspect = w / h;
    three.camera.userData.dist = Math.max(17, 4.6 / (Math.tan(17 * Math.PI / 180) * (w / h)));
    three.camera.updateProjectionMatrix();
  }

  const ease = k => k * k * k;                                         // Zeiger: erst langsam, dann rasend schnell
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), eu = new THREE.Euler();

  function breakWatch() {
    broke = true;
    sfx.thud(); sfx.burst(); sfx.fanfare(3);
    shake?.(0.8);
    three.watch.visible = false;
    three.burst(140, 0, 3.2, 0, 7, [0xffc93c, 0xe8b23a, 0xfff0b0, 0xb07a10], 1.3);
    three.burst(40, 0, 3.2, 0, 5, MYTH, 1);
    root.classList.add('burst');
    setTimeout(() => root.classList.remove('burst'), 600);
    const car = buildVehicleMesh(VEHICLES[res.car], { xrayOutline: false }).group;
    const size = Math.max(...VEHICLES[res.car].model.map(([x, , z, w, , d]) => Math.max(Math.abs(z) + d / 2, Math.abs(x) + w / 2))) * 0.25;
    car.userData.scale = Math.min(1.1, 2.6 / size);
    car.scale.setScalar(0.01); car.position.y = -2;
    three.scene.add(car); three.car = car;
  }

  function showCard() {
    cardShown = true;
    const card = root.querySelector('.hs-card');
    card.innerHTML = `
      <div class="bx-ribbon hs-ribbon">Mythisch</div>
      <div class="hs-sub">1 Stunde Blockjagd</div>
      <div class="bx-name hs-name">${res.name.split('').map((ch, i) => `<span style="animation-delay:${0.2 + i * 0.04}s">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('')}</div>
      <div class="hs-loot"><span>${icon('coin')} <b>+${res.coins.toLocaleString('de-DE')}</b></span><span>${icon('star')} Titel <b>${res.title}</b></span></div>
      <button class="big" data-act="claim">${icon('gift')} Einsammeln</button>`;
    card.classList.add('show');
  }

  function skip() {                                                     // Antippen: bis zur Karte vorspulen
    if (cardShown) return;
    if (!broke) breakWatch();
    t = T_CARD;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.12, last ? (now - last) / 1000 : 0.016); last = now;   // auch bei wenigen Bildern pro Sekunde im Zeitplan
    t += dt;
    const th = three, cam = th.camera, d = cam.userData.dist;
    const lowCam = Math.min(1, Math.max(0, (t - T_CAR) / 1.2));
    cam.position.set(Math.sin(t * 0.15) * 1.2, 4.2 - lowCam * 0.6, d);
    cam.lookAt(0, 3.1 - lowCam * 1.9, 0);
    // 1. Uhr fliegt herein, Zeiger rasen
    if (!broke) {
      const k = Math.min(1, t / T_FLY), fly = 1 - Math.pow(1 - k, 3);
      th.watch.position.z = (1 - fly) * -30;
      th.watch.rotation.y = Math.sin(t * 2) * 0.12 * (1 - fly * 0.6);
      th.watch.rotation.z = Math.sin(t * 1.3) * 0.05;
      const s = Math.max(0, Math.min(1, (t - T_FLY) / (T_SPIN - T_FLY))), turn = ease(s) * Math.PI * 2;
      th.minHand.rotation.y = -turn; th.hourHand.rotation.y = -turn / 12;
      const tickNow = Math.floor(ease(s) * 12);                       // je 5 Minuten ein Tick – wird immer schneller
      while (ticks < tickNow) { ticks++; sfx.click(); }
      if (s > 0.6) th.watch.position.x = (Math.random() - 0.5) * 0.08 * (s - 0.6) * 10;   // zittert vor dem Zerspringen
      th.glow.intensity = s * 30;
      if (t >= T_BREAK) breakWatch();
    }
    // 2./3. Lichtsäule, Münzen, Zähler
    if (broke) {
      const b = Math.min(1, (t - T_BREAK) / 0.6);
      th.beam.material.opacity = b * (0.5 + Math.sin(t * 6) * 0.1);
      th.beam.material.color.setHSL(0.86 + Math.sin(t * 1.5) * 0.07, 0.9, 0.62);              // zwischen Violett und Pink
      th.glow.color.copy(th.beam.material.color); th.glow.intensity = 40;
      const rk = Math.min(1, (t - T_BREAK) / 0.8);
      th.ring.material.opacity = (1 - rk) * 0.9; th.ring.scale.setScalar(0.5 + rk * 9);
      // Münzen fallen
      for (let i = 0; i < th.cs.length; i++) {
        const c = th.cs[i];
        if (!c.on && t > T_BREAK + i * 0.04 && t < T_BREAK + 3.5) Object.assign(c, { on: true, x: (Math.random() - 0.5) * 9, y: 9 + Math.random() * 3, z: (Math.random() - 0.5) * 4, vy: 0, r: Math.random() * 6, w: 4 + Math.random() * 8 });
        if (!c.on) continue;
        c.vy -= 14 * dt; c.y += c.vy * dt; c.r += c.w * dt;
        if (c.y < 0.1) { c.y = 0.1; c.vy *= -0.3; c.w *= 0.9; }
        q4.setFromEuler(eu.set(c.r, c.r * 0.6, 0));
        th.coins.setMatrixAt(i, m4.compose(v3.set(c.x, c.y, c.z), q4, s3.set(1, 1, 1)));
      }
      th.coins.instanceMatrix.needsUpdate = true;
      const target = Math.round(res.coins * Math.min(1, Math.max(0, (t - T_BREAK - 0.3) / 2.4)));
      if (target !== coinsShown) {
        if (Math.floor(target / 400) !== Math.floor(coinsShown / 400)) sfx.coin();
        coinsShown = target;
        root.querySelector('.hs-counter').innerHTML = `${icon('coin')} ${coinsShown.toLocaleString('de-DE')}`;
      }
    }
    // 4. Auto steigt auf und dreht sich, Funken kreisen
    if (th.car) {
      const k = Math.min(1, Math.max(0, (t - T_CAR) / 1.4)), e = 1 - Math.pow(1 - k, 3);
      th.car.position.y = -2 + e * 2.45;
      th.car.scale.setScalar(Math.max(0.01, th.car.userData.scale * e));
      th.car.rotation.y = t * 0.8;
      for (let i = 0; i < 24; i++) {
        const a = t * 1.6 + i / 24 * Math.PI * 2, r = 3.2 + Math.sin(t * 2 + i) * 0.3;
        th.orbit.setMatrixAt(i, k > 0 ? m4.compose(v3.set(Math.cos(a) * r, 0.6 + (i % 4) * 0.5 + Math.sin(a * 2) * 0.3, Math.sin(a) * r), q4.identity(), s3.set(1, 1, 1)) : th.zero);
      }
      th.orbit.instanceMatrix.needsUpdate = true;
    }
    if (t >= T_CARD && !cardShown) showCard();
    // Splitter
    for (let i = 0; i < th.sp.length; i++) {
      const p = th.sp[i];
      if (!(p.life > 0)) continue;
      p.life -= dt;
      if (p.life <= 0) { th.sparks.setMatrixAt(i, th.zero); continue; }
      p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.ry += p.wy * dt;
      if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3; }
      const s = Math.min(1, p.life * 2) * p.s;
      th.sparks.setMatrixAt(i, m4.compose(v3.set(p.x, p.y, p.z), q4.setFromEuler(eu.set(p.rx, p.ry, 0)), s3.set(s, s, s)));
    }
    th.sparks.instanceMatrix.needsUpdate = true;
    th.renderer.render(th.scene, cam);
  }

  root.addEventListener('pointerdown', e => { if (!e.target.closest('[data-act]')) skip(); });
  root.addEventListener('click', e => {
    if (e.target.closest('[data-act]')?.dataset.act !== 'claim') return;
    sfx.click();
    cancelAnimationFrame(raf);
    root.hidden = true;
    if (three.car) { three.scene.remove(three.car); three.car = null; }
    onFinish(res);
  });

  return {
    // reward: { car, name, coins, title }
    open(reward) {
      res = reward; t = 0; last = 0; ticks = 0; broke = false; coinsShown = 0; cardShown = false;
      root.className = 'boxshow hourshow';
      root.innerHTML = `
        <div class="bx-rays"></div>
        <div class="hs-title">Eine Stunde Vollgas</div>
        <div class="hs-counter"></div>
        <div class="bx-card hs-card"></div>
        <div class="bx-flash"></div>`;
      root.hidden = false;
      if (!three) setup();
      root.insertBefore(three.canvas, root.querySelector('.hs-title'));
      resize();
      three.watch.visible = true; three.watch.position.set(0, 3.2, -30);
      three.beam.material.opacity = 0; three.ring.material.opacity = 0; three.glow.intensity = 0;
      for (const c of three.cs) c.on = false;
      for (let i = 0; i < three.cs.length; i++) three.coins.setMatrixAt(i, three.zero);
      for (let i = 0; i < 24; i++) three.orbit.setMatrixAt(i, three.zero);
      three.coins.instanceMatrix.needsUpdate = three.orbit.instanceMatrix.needsUpdate = true;
      sfx.whoosh();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },
  };
}
