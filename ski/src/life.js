// Leben auf der Strecke (Sahara): Kamelkarawanen, die zweimal quer über die Strecke ziehen (treffen = Sturz,
// knapp vorbei = Bonus, drüberspringen geht), Geier über Canyon und Dorf (kreisen nach einem Sturz tief über dem
// Fahrer, fliegen weg, wenn man ihnen nahe kommt), Wüstenfüchse, die aus dem Weg springen, Staubwirbel mit Schub
// nach vorn und ein Zeltlager an der Oase, dessen Leute bei Tricks jubeln.
// Alles bewegt sich nur in der Nähe des Fahrers; weit entfernte Tiere werden nicht gezeichnet und nicht gerechnet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { boxG, propMat } from './world.js';
import { groundH, pathX, pathById } from './terrain-sahara.js';
import { CARAVAN_SPEC, caravanAt, caravanMember, CAMP, campX, cheers } from './life-plan.js';

const NEAR = 320;   // weiter weg als das (entlang der Strecke) wird nichts animiert
const sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// ---------- Modelle (Voxel, wie der Rest der Welt)
function camelBody() {
  const c = 0xc79a5e;
  return mergeGeometries([boxG(0.75, 0.75, 1.9, c, 0, 1.55), boxG(0.6, 0.55, 0.8, c, 0, 2.25, -0.05), boxG(0.32, 1.0, 0.32, c, 0, 1.85, 1.05), boxG(0.32, 0.32, 0.62, c, 0, 2.75, 1.25),
    boxG(0.8, 0.12, 0.9, 0xb8342a, 0, 2.22, -0.05), boxG(0.84, 0.36, 0.5, 0x6b4a2a, 0, 1.75, -0.65), boxG(0.1, 0.18, 0.1, 0xd9a92e, 0, 1.55, 1.05)]);   // Satteltaschen, Glocke
}
function legPair() { const d = 0xa97c45; return mergeGeometries([boxG(0.16, 1.45, 0.18, d, -0.25, -1.45, 0), boxG(0.16, 1.45, 0.18, d, 0.25, -1.45, 0)]); }
function personBody(robe, cloth) {
  return mergeGeometries([boxG(0.5, 1.15, 0.34, robe, 0, 0.05, 0), boxG(0.56, 0.12, 0.38, cloth, 0, 0.75, 0), boxG(0.24, 0.26, 0.24, 0x8a5a3a, 0, 1.2, 0),
    boxG(0.3, 0.16, 0.3, cloth, 0, 1.42, 0), boxG(0.26, 0.12, 0.06, cloth, 0, 1.2, 0.12)]);   // Turban mit Gesichtstuch
}
function personArms(robe) { return mergeGeometries([boxG(0.13, 0.55, 0.13, robe, -0.32, -0.55, 0), boxG(0.13, 0.55, 0.13, robe, 0.32, -0.55, 0)]); }
function vultureBody() {
  return mergeGeometries([boxG(0.4, 0.32, 1.0, 0x3a2e26, 0, -0.16, 0), boxG(0.32, 0.14, 0.22, 0xe8e0d0, 0, 0.0, 0.4), boxG(0.16, 0.16, 0.26, 0xc9a08a, 0, 0.02, 0.6),
    boxG(0.08, 0.06, 0.1, 0xd9c070, 0, 0.0, 0.76), boxG(0.5, 0.06, 0.4, 0x2a221c, 0, -0.1, -0.62)]);
}
function wing(side) { return mergeGeometries([boxG(1.25, 0.06, 0.72, 0x332821, side * 0.62, -0.03, 0), boxG(0.7, 0.05, 0.55, 0x1e1813, side * 1.6, -0.03, -0.05)]); }
function foxGeo() {
  // Wüstenfuchs (Fennek): klein, sandfarben, riesige Ohren, buschiger Schwanz mit dunkler Spitze
  const f = 0xe0b878, w = 0xf4ead4, d = 0x6a4a2a;
  return mergeGeometries([boxG(0.2, 0.17, 0.48, f, 0, 0.11, 0), boxG(0.18, 0.16, 0.18, f, 0, 0.2, 0.3), boxG(0.08, 0.06, 0.12, w, 0, 0.21, 0.44), boxG(0.04, 0.04, 0.03, d, 0, 0.24, 0.5),
    boxG(0.09, 0.2, 0.03, f, -0.08, 0.34, 0.28), boxG(0.09, 0.2, 0.03, f, 0.08, 0.34, 0.28), boxG(0.05, 0.14, 0.02, 0xd99a8a, -0.08, 0.36, 0.295), boxG(0.05, 0.14, 0.02, 0xd99a8a, 0.08, 0.36, 0.295),
    boxG(0.13, 0.13, 0.36, f, 0, 0.13, -0.38), boxG(0.11, 0.11, 0.11, d, 0, 0.14, -0.6),
    ...[[-0.06, 0.15], [0.06, 0.15], [-0.06, -0.15], [0.06, -0.15]].map(([x, z]) => boxG(0.05, 0.11, 0.05, f, x, 0, z))]);
}
function tentGeo(c1, c2) {
  const p = []; for (let i = 0; i < 5; i++) p.push(boxG(1.2, 2.6 - Math.abs(i - 2) * 0.55, 5, i % 2 ? c1 : c2, (i - 2) * 1.2, 0, 0));
  p.push(boxG(0.9, 1.6, 0.1, 0x3a2414, 0, 0, -2.55)); return mergeGeometries(p);
}
function devilTex() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(255,240,215,${0.15 + Math.random() * 0.5})`; x.lineWidth = 2 + Math.random() * 6; x.beginPath(); const y = Math.random() * 160 - 16; x.moveTo(-10, y); x.lineTo(74, y - 30 - Math.random() * 30); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x2a1a08, transparent: true, opacity: 0.12, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

export function createLife(scene, colliders) {
  const root = new THREE.Group(); root.userData.extra = 1; scene.add(root);
  const G = { camel: camelBody(), legs: legPair(), vult: vultureBody(), wl: wing(-1), wr: wing(1), fox: foxGeo(), shadow: new THREE.CircleGeometry(1.5, 14).rotateX(-Math.PI / 2) };
  // Gleiche Tiere teilen sich ein InstancedMesh (ein Zeichenaufruf für alle Kamele, alle Beine, alle Geier ...).
  // Im Szenengraph stehen nur leere Platzhalter; ihre Lage wird nach jedem Update in die Instanzen kopiert.
  const pools = new Map();
  const inst = (g, parent = root, m = propMat, shadow = true) => {
    const o = new THREE.Object3D(); parent.add(o);
    if (!pools.has(g)) pools.set(g, { g, m, shadow, list: [], im: null }); pools.get(g).list.push(o); return o;
  };
  const mesh = (g, m = propMat, parent = root) => { const o = new THREE.Mesh(g, m); parent.add(o); return o; };   // Einzelstücke, ohne Schatten
  const Z0 = new THREE.Matrix4().makeScale(0, 0, 0);
  const shown = (o) => { for (let q = o; q && q !== root; q = q.parent) if (!q.visible) return false; return true; };
  function flush() {
    root.updateMatrixWorld(true);
    for (const P of pools.values()) {
      if (!P.im) { P.im = new THREE.InstancedMesh(P.g, P.m, P.list.length); P.im.castShadow = P.shadow; P.im.frustumCulled = false; P.im.userData.extra = 1; P.im.layers.set(1); scene.add(P.im); }
      let any = false; P.list.forEach((o, i) => { const v = shown(o); any ||= v; P.im.setMatrixAt(i, v ? o.matrixWorld : Z0); });
      P.im.visible = any; P.im.instanceMatrix.needsUpdate = true;
    }
  }

  // ---------- Kamelkarawanen: Treiber vorne, vier Kamele dahinter, ziehen quer über die Linie, ruhen am Rand
  const CARAVANS = CARAVAN_SPEC.map((C) => {
    const p = pathById(C.p), cx = pathX(p, C.s), robe = 0x2a3a7a;
    const drv = new THREE.Group(); root.add(drv); mesh(personBody(robe, 0x1c2550), propMat, drv); const arms = mesh(personArms(robe), propMat, drv); arms.position.y = 0.98;
    const camels = [0, 1, 2, 3].map(() => { const g = new THREE.Group(); root.add(g); inst(G.camel, g); const lf = inst(G.legs, g), lb = inst(G.legs, g); lf.position.set(0, 1.55, 0.7); lb.position.set(0, 1.55, -0.7); return { g, lf, lb }; });
    const col = [drv, ...camels.map((c) => c.g)].map((o, i) => { const q = { x: 0, z: -C.s, r: i ? 1.15 : 0.5, top: 0, kind: 'camel', msg: i ? 'Kamel!' : 'Kameltreiber!' }; colliders.push(q); return q; });
    return { ...C, cx, drv, arms, camels, col, bellT: Math.random() };
  });
  // ---------- Geier: kleine Schwärme, kreisen hoch über Canyon und Dorf
  const FLOCKS = [{ s: 1480, n: 3 }, { s: 1800, n: 2 }, { s: 2360, n: 2 }].map((F) => {
    const home = { x: pathX(pathById(F.s > 2000 ? 'gasse' : 'schlucht'), F.s), z: -F.s };
    home.y = groundH(home.x, home.z) + 30;
    const birds = Array.from({ length: F.n }, (_, i) => {
      const g = new THREE.Group(); root.add(g); g.scale.setScalar(1.25); inst(G.vult, g, propMat, false); const wl = inst(G.wl, g, propMat, false), wr = inst(G.wr, g, propMat, false);
      const sh = inst(G.shadow, root, shadowMat, false);
      return { g, wl, wr, sh, a: (i / F.n) * Math.PI * 2, R: 22 + i * 7, h: i * 5, w: 0.22 + i * 0.03, flap: 0, flee: 0, fv: new THREE.Vector3() };
    });
    return { ...F, home, c: { ...home }, target: home, low: 0, birds };
  });

  // ---------- Wüstenfüchse: tauchen vor dem Fahrer auf, springen weg, verschwinden hinter der Düne
  const FOX_ZONES = [[80, 1100], [3260, 3900]];
  const foxes = [0, 1, 2].map(() => { const m = inst(G.fox, root, propMat, false); m.visible = false; return { m, st: 'off', t: 0, cd: 2 + Math.random() * 4, x: 0, z: 0, y: 0, vx: 0, vz: 0 }; });

  // ---------- Staubwirbel: wandern langsam über die Linien, geben beim Durchfahren Schub
  const dTex = devilTex();
  const devilMat = new THREE.MeshBasicMaterial({ color: 0xa0703e, map: dTex, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  const devilGeo = new THREE.CylinderGeometry(3.2, 0.7, 13, 16, 1, true).translate(0, 6.5, 0), devilGeo2 = new THREE.CylinderGeometry(1.6, 0.4, 6, 12, 1, true).translate(0, 3, 0);
  const skirtGeo = new THREE.CylinderGeometry(1.2, 2.8, 1.8, 16, 1, true).translate(0, 0.9, 0);   // aufgewirbelter Sand am Boden
  const DEVILS = [['kamm', 470], ['welle', 760], ['kamm', 980], ['tal', 3510], ['tal', 3690]].map(([pid, s], i) => {
    const g = new THREE.Group(); root.add(g); const a = new THREE.Mesh(devilGeo, devilMat), b = new THREE.Mesh(devilGeo2, devilMat), c = new THREE.Mesh(skirtGeo, devilMat); g.add(a, b, c);
    return { g, a, b, p: pathById(pid), s, ph: i * 2.3, cd: 0, x: 0, y: 0, z: -s };
  });

  // ---------- Zeltlager an der Oase mit Leuten, die bei Tricks jubeln
  const camp = CAMP;
  const tents = [];
  for (const [s, u, yaw, c1] of [[2712, 31, 0.4, 0xb8342a], [2734, 37, -0.3, 0x2a5a8a], [2752, 30, 0.2, 0xd9a92e]]) {
    const x = campX(s, u), z = -s, y = groundH(x, z), t = tentGeo(c1, 0xf0e2c4); t.rotateY(yaw); t.translate(x, y - 0.2, z); tents.push(t);
    colliders.push({ x, z, r: 3.4, top: y + 3, kind: 'haus', msg: 'Zelt!' });
  }
  const tentMesh = new THREE.Mesh(mergeGeometries(tents), propMat); tentMesh.castShadow = true; tentMesh.receiveShadow = true; root.add(tentMesh);
  const people = [[2716, 21, 0x2a3a7a, 0x1c2550], [2722, 23, 0xe8dcc0, 0x2a3a7a], [2729, 21.5, 0x7a2a2a, 0xe8dcc0], [2736, 23.5, 0x2a6a4a, 0x1c2550], [2744, 21, 0xe8dcc0, 0x7a2a2a]].map(([s, u, robe, cloth], i) => {
    const g = new THREE.Group(), x = campX(s, u), z = -s; g.position.set(x, groundH(x, z) + 0.05, z); g.rotation.y = -Math.PI / 2 + (Math.random() - 0.5) * 0.6; root.add(g);
    mesh(personBody(robe, cloth), propMat, g); const arms = mesh(personArms(robe), propMat, g); arms.position.y = 0.98;
    colliders.push({ x, z, r: 0.45, top: g.position.y + 1.6, kind: 'haus', msg: 'Zuschauer!' });
    return { g, arms, y0: g.position.y, ph: i * 1.3 };
  });
  let cheerT = 0;

  const tv = new THREE.Vector3();
  return {
    root,
    reset() { cheerT = 0; for (const F of FLOCKS) { F.target = F.home; F.low = 0; for (const b of F.birds) b.flee = 0; } for (const f of foxes) { f.st = 'off'; f.m.visible = false; f.cd = 2 + Math.random() * 4; } },
    /** Sturz: der nächste Geierschwarm kommt und kreist tief über dem Fahrer */
    onCrash(P) { let best = null, bd = 450; for (const F of FLOCKS) { const d = Math.abs(F.home.z - P.z); if (d < bd) { bd = d; best = F; } } if (best) { best.target = { x: P.x, z: P.z, y: groundH(P.x, P.z) + 11 }; best.low = 10; } },
    /** Trick gelandet: in der Nähe des Zeltlagers jubeln die Leute. Gibt true zurück, wenn gejubelt wird. */
    onTrick(P, grade) { if (cheerT > 0.5 || !cheers(P, grade)) return false; cheerT = 2.2; return true; },
    /** Spiel-Teil (nur während der Fahrt): Glocken, Schub aus den Staubwirbeln */
    step(dt, time, P, ctx) {
      for (const C of CARAVANS) {
        if (Math.abs(-C.s - P.z) > 90 || (C.bellT -= dt) > 0) continue;
        C.bellT = 1.0 + Math.random() * 0.5; const c = C.col[1], d = Math.hypot(c.x - P.x, c.z - P.z);
        if (d < 80) ctx.audio.bell(0.12 * (1 - d / 80) ** 1.5, Math.max(-1, Math.min(1, (c.x - P.x) / 30)));
      }
      for (const D of DEVILS) {
        if (ctx.spray && Math.abs(D.z - P.z) < 150 && Math.random() < dt * 5) ctx.spray.emit(D.x, D.y + 0.2, D.z, Math.cos(time * 5) * 2, 1.2, Math.sin(time * 5) * 2, 2.5, 2, 1.6, 1.4);
        D.cd -= dt; if (D.cd > 0 || !P.ground || P.crash > 0 || Math.abs(D.z - P.z) > 4) continue;
        if (Math.hypot(D.x - P.x, D.z - P.z) < 3.2) {
          const hv = Math.hypot(P.vx, P.vz) || 1, add = Math.min(3.5, Math.max(0, 34 - hv)); P.vx += (P.vx / hv) * add; P.vz += (P.vz / hv) * add; D.cd = 4;
          ctx.onBoost?.(add);
        }
      }
      if (cheerT > 0) cheerT -= dt;
    },
    /** Darstellung (jedes Bild): Positionen, Laufbewegung, Flügelschlag; Hindernisse der Karawane mitbewegen */
    update(dt, time, cam, P) {
      const cs = -cam.z;
      // Karawanen
      for (const C of CARAVANS) {
        const near = Math.abs(C.s - cs) < NEAR; C.drv.visible = near; for (const c of C.camels) c.g.visible = near;
        const S = caravanAt(C, time);
        const all = [C.drv, ...C.camels.map((c) => c.g)];
        all.forEach((o, i) => {
          const M = caravanMember(C, S, i), u = M.u, x = M.x, y = M.y, z = M.z;
          const q = C.col[i]; q.x = x; q.z = z; q.top = M.top;
          if (!near) return;
          const walk = S.moving ? (u * 1.9) : time * 0.6;
          o.position.set(x, y + (S.moving ? Math.abs(Math.sin(walk)) * (i ? 0.06 : 0.04) : 0), z); o.rotation.y = S.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          if (i) { const c = C.camels[i - 1], k = S.moving ? Math.sin(walk) * 0.38 : 0; c.lf.rotation.x = k; c.lb.rotation.x = -k; c.g.children[0].rotation.x = S.moving ? 0 : Math.sin(time * 0.8 + i) * 0.02; }
          else C.arms.rotation.x = S.moving ? -0.5 + Math.sin(walk) * 0.15 : Math.sin(time) * 0.05;
        });
        // nach jedem Hin- oder Rückweg darf der „Knapp!“-Bonus wieder kommen
        if (!S.moving) for (const q of C.col) q.missed = false;
      }
      // Geier
      for (const F of FLOCKS) {
        const near = Math.abs(-F.home.z - cs) < NEAR + 150 || Math.abs(-F.c.z - cs) < NEAR; for (const b of F.birds) { b.g.visible = near; b.sh.visible = near; }
        if (F.low > 0) { F.low -= dt; if (F.low <= 0) F.target = F.home; }
        const k = 1 - Math.exp(-dt * 0.5); F.c.x += (F.target.x - F.c.x) * k; F.c.z += (F.target.z - F.c.z) * k; F.c.y += (F.target.y - F.c.y) * k;
        if (!near) continue;
        for (const b of F.birds) {
          b.a += b.w * dt * (F.low > 0 ? 1.4 : 1);
          let x = F.c.x + Math.cos(b.a) * b.R * (F.low > 0 ? 0.45 : 1), z = F.c.z + Math.sin(b.a) * b.R * (F.low > 0 ? 0.45 : 1), y = F.c.y + b.h * (F.low > 0 ? 0.3 : 1) + Math.sin(time * 0.3 + b.R) * 1.5;
          // Fahrer kommt nah: Geier fliegt erschrocken weg (hoch und zur Seite) und kommt später zurück
          if (P && b.flee <= 0 && Math.hypot(P.x - b.g.position.x, P.y - b.g.position.y, P.z - b.g.position.z) < 11) { b.flee = 6; b.fv.set(b.g.position.x - P.x, 6, b.g.position.z - P.z).normalize().multiplyScalar(13); }
          if (b.flee > 0) { b.flee -= dt; const e = sm(b.flee / 6) * sm((6 - b.flee) / 0.4); b.off = b.off ?? new THREE.Vector3(); b.off.addScaledVector(b.fv, dt * e); b.flap = 1; }
          else if (b.off) { b.off.multiplyScalar(1 - Math.min(1, dt * 0.4)); }
          if (b.off) { x += b.off.x; y += b.off.y; z += b.off.z; }
          const px = b.g.position.x, pz = b.g.position.z; b.g.position.set(x, y, z);
          const hd = Math.atan2(x - px, z - pz); if (Number.isFinite(hd) && (x !== px || z !== pz)) b.g.rotation.set(0, hd, -0.35, 'YXZ');
          b.flap = Math.max(b.flee > 0 ? 1 : 0, b.flap - dt * 0.5); if (b.flee <= 0 && Math.sin(time * 0.37 + b.R) > 0.93) b.flap = 1;
          const wa = 0.14 + b.flap * Math.sin(time * 9 + b.R) * 0.55; b.wl.rotation.z = wa; b.wr.rotation.z = -wa;
          const gy = groundH(x, z); b.sh.position.set(x, gy + 0.08, z); b.sh.visible = y - gy < 60;
          b.sh.scale.set(1.2, 1, 0.7); b.sh.rotation.y = hd || 0;
        }
      }
      // Füchse (nur wenn ein Fahrer da ist)
      for (const f of foxes) {
        if (!P) { f.m.visible = false; continue; }
        const ps = -P.z, inZone = FOX_ZONES.some(([a, b]) => ps > a && ps < b - 90);
        if (f.st === 'off') {
          f.cd -= dt; if (f.cd > 0 || !inZone || P.speed < 6 || foxes.some((o) => o !== f && o.st !== 'off' && o.t < 1.5)) continue;
          const hv = Math.hypot(P.vx, P.vz) || 1, fx = P.vx / hv, fz = P.vz / hv, side = Math.random() < 0.5 ? -1 : 1, ahead = 55 + Math.random() * 30, lat = side * (4 + Math.random() * 7);
          f.x = P.x + fx * ahead - fz * lat; f.z = P.z + fz * ahead + fx * lat; f.y = groundH(f.x, f.z); f.side = side; f.fx = fx; f.fz = fz; f.st = 'sit'; f.t = 0; f.m.visible = true;
        }
        f.t += dt; const d = Math.hypot(P.x - f.x, P.z - f.z);
        if (f.st === 'sit') {
          f.m.position.set(f.x, f.y, f.z); f.m.rotation.set(0, Math.atan2(P.x - f.x, P.z - f.z), 0); f.m.scale.y = 1 + Math.sin(time * 6) * 0.03;
          if (d < 17) { f.st = 'run'; f.t = 0; f.vx = -f.fz * f.side * 8; f.vz = f.fx * f.side * 8; }
          if (d > 140 || f.t > 25) { f.st = 'off'; f.m.visible = false; f.cd = 4 + Math.random() * 6; }
        } else if (f.st === 'run') {
          f.x += f.vx * dt; f.z += f.vz * dt; const g = groundH(f.x, f.z), hop = Math.abs(Math.sin(f.t * 9)) * 0.45;
          f.m.position.set(f.x, g + hop - (f.t > 1.3 ? (f.t - 1.3) * 1.6 : 0), f.z); f.m.rotation.set(-Math.cos(f.t * 9) * 0.25, Math.atan2(f.vx, f.vz), 0); f.m.scale.y = 1;
          if (f.t > 1.75) { f.st = 'off'; f.m.visible = false; f.cd = 5 + Math.random() * 8; }
        }
      }
      // Staubwirbel
      for (const D of DEVILS) {
        const near = Math.abs(D.s - cs) < NEAR; D.g.visible = near; const w = D.p.w(D.s);
        D.s0 = D.s0 ?? D.s; const s = D.s0 + Math.sin(time * 0.05 + D.ph) * 30;
        D.x = pathX(D.p, s) + Math.sin(time * 0.11 + D.ph) * w * 0.45; D.z = -s; D.y = groundH(D.x, D.z);
        if (!near) continue;
        D.g.position.set(D.x + Math.sin(time * 1.7 + D.ph) * 0.4, D.y - 0.3, D.z); D.a.rotation.y = time * 5 + D.ph; D.b.rotation.y = -time * 7;
        D.g.scale.set(1, 0.9 + Math.sin(time * 0.7 + D.ph) * 0.1, 1); if (dTex) dTex.offset.y = -time * 0.6;
      }
      // Zeltlager
      const campNear = Math.abs(camp.s - cs) < NEAR; tentMesh.visible = campNear;
      for (const pp of people) {
        pp.g.visible = campNear; if (!campNear) continue;
        if (cheerT > 0) { const j = Math.abs(Math.sin(time * 9 + pp.ph)); pp.g.position.y = pp.y0 + j * 0.35; pp.arms.rotation.x = -2.6 + Math.sin(time * 11 + pp.ph) * 0.3; }
        else { pp.g.position.y = pp.y0; pp.arms.rotation.x = Math.sin(time * 0.9 + pp.ph) * 0.06; if (P) { tv.set(P.x - pp.g.position.x, 0, P.z - pp.g.position.z); if (tv.lengthSq() < 120 * 120) { const da = Math.atan2(tv.x, tv.z) - pp.g.rotation.y; pp.g.rotation.y += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 2); } } }
      }
      flush();
    },
    // für Tests und den Testzugang
    caravanAt, CARAVANS, FLOCKS, DEVILS, foxes, people, camp,
  };
}
