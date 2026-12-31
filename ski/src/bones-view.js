// Darstellung der Knochen: Voxel-Knochen (elfenbein) und goldene Schädel, die sich drehen und leicht schweben,
// mit Lichthof und schwacher Lichtsäule, damit man sie von Weitem sieht. Schon gesammelte zeigen nur einen
// durchsichtigen Umriss. Beim Einsammeln: kurz größer, hoch, verblassen. Nur Knochen in der Nähe werden gezeichnet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { boxG } from './world.js';
import { BONES } from './bones.js';

const IVORY = 0xf1e7cc, GOLD = 0xf2c230, DARK = 0x1a1408;
function boneGeo() {
  const p = [boxG(0.7, 0.13, 0.13, IVORY, 0, -0.065, 0)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(boxG(0.17, 0.17, 0.17, IVORY, sx * 0.4, -0.085, sz * 0.085));
  const g = mergeGeometries(p); g.scale(1.6, 1.6, 1.6); return g;
}
function skullGeo() {
  const g = mergeGeometries([
    boxG(0.62, 0.5, 0.62, GOLD, 0, -0.2, 0), boxG(0.5, 0.14, 0.5, GOLD, 0, 0.3, 0),           // Schädeldecke
    boxG(0.44, 0.2, 0.36, GOLD, 0, -0.38, -0.12),                                                 // Kiefer
    boxG(0.15, 0.13, 0.04, DARK, -0.14, -0.02, -0.31), boxG(0.15, 0.13, 0.04, DARK, 0.14, -0.02, -0.31),   // Augenhöhlen
    boxG(0.07, 0.09, 0.04, DARK, 0, -0.15, -0.31),                                                // Nase
    ...[-0.15, -0.05, 0.05, 0.15].map((x) => boxG(0.05, 0.08, 0.04, DARK, x, -0.33, -0.3)),    // Zähne
  ]); g.scale(1.5, 1.5, 1.5); return g;
}
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.3, 'rgba(255,220,150,0.45)'); g.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function beamTex() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, 'rgba(255,230,170,0.7)'); g.addColorStop(1, 'rgba(255,230,170,0)'); x.fillStyle = g; x.fillRect(0, 0, 16, 128);
  const h = x.createLinearGradient(0, 0, 16, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = h; x.fillRect(0, 0, 16, 128);
  return new THREE.CanvasTexture(c);
}

export function createBonesView(scene) {
  const hasDoc = typeof document !== 'undefined';
  const geo = { bone: boneGeo(), skull: skullGeo() };
  const mat = {
    bone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: 0x4a3c22, emissiveIntensity: 0.9 }),
    skull: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.65, emissive: 0x6a4800, emissiveIntensity: 0.9 }),
    ghost: new THREE.MeshBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.2, depthWrite: false }),
  };
  const gTex = hasDoc ? glowTex() : null, bTex = hasDoc ? beamTex() : null;
  const haloMat = new THREE.MeshBasicMaterial({ map: gTex, color: 0xffe2a8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 });
  const beamMat = new THREE.MeshBasicMaterial({ map: bTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55, side: THREE.DoubleSide });
  const beamGeo = new THREE.PlaneGeometry(0.7, 14); beamGeo.translate(0, 7, 0);
  const haloGeo = new THREE.PlaneGeometry(1, 1);
  // Alle Knochen teilen sich wenige InstancedMeshes (ein Zeichenaufruf je Sorte statt drei je Knochen).
  // Im Szenengraph stehen nur Platzhalter; ihre Lage wird nach jedem Update in die Instanzen kopiert.
  const root = new THREE.Group(); root.userData.extra = 1; scene.add(root);
  const pools = new Map(), Z0 = new THREE.Matrix4().makeScale(0, 0, 0);
  const slot = (key, g, m, parent, shadow = false) => { const o = new THREE.Object3D(); parent.add(o); if (!pools.has(key)) pools.set(key, { g, m, shadow, list: [], im: null }); pools.get(key).list.push(o); return o; };
  const items = BONES.map((b, i) => {
    const g = new THREE.Group(); g.position.set(b.x, b.y, b.z); root.add(g);
    const sk = b.kind === 'skull', m = slot(b.kind, geo[b.kind], mat[b.kind], g, sk), gh = slot('ghost' + b.kind, geo[b.kind], mat.ghost, g);
    const halo = slot('halo', haloGeo, haloMat, g), beam = slot('beam', beamGeo, beamMat, g); halo.scale.setScalar(sk ? 4.2 : 2.8);
    return { b, g, m, gh, halo, beam, ph: i * 1.7, pop: -1, got: false };
  });
  const shown = (o) => { for (let q = o; q && q !== root; q = q.parent) if (!q.visible) return false; return root.visible; };
  function flush() {
    root.updateMatrixWorld(true);
    for (const P of pools.values()) {
      if (!P.im) { P.im = new THREE.InstancedMesh(P.g, P.m, P.list.length); P.im.castShadow = P.shadow; P.im.frustumCulled = false; P.im.userData.extra = 1; P.im.layers.set(1); scene.add(P.im); }
      let any = false; P.list.forEach((o, i) => { const v = shown(o); any ||= v; P.im.setMatrixAt(i, v ? o.matrixWorld : Z0); });
      P.im.visible = any; P.im.instanceMatrix.needsUpdate = true;
    }
  }
  let on = true;
  function setGot(it, got) { it.got = got; it.m.visible = !got; it.gh.visible = got; it.halo.visible = !got; it.beam.visible = !got; }
  return {
    /** Stand übernehmen (gesammelte als Umriss) */
    setState(st) { for (const it of items) { it.pop = -1; it.g.scale.setScalar(1); setGot(it, st.got.includes(it.b.id)); } },
    set visible(v) { on = v; root.visible = v; if (!v) flush(); }, get visible() { return on; },
    /** Einsammel-Moment für einen Knochen */
    pop(b) { const it = items.find((q) => q.b === b); if (it) { it.pop = 0; it.halo.visible = true; it.beam.visible = false; } },
    /** cam = Kamera (Position für Nähe und Ausrichtung, Drehung für die Lichthöfe) */
    update(dt, time, camera) {
      if (!on) return; const cam = camera.position, cs = -cam.z;
      for (const it of items) {
        const near = Math.abs(it.b.s - cs) < 320; it.g.visible = near; if (!near) continue;
        const sk = it.b.kind === 'skull', M = it.got ? it.gh : it.m;
        it.halo.quaternion.copy(camera.quaternion);
        if (it.pop >= 0) {
          // eingesammelt: größer werden, hochsteigen, schnell drehen, Lichthof blitzt auf und verblasst
          it.pop += dt / 0.55; const k = Math.min(1, it.pop);
          it.g.scale.setScalar(1 + k * 0.9); it.g.position.y = it.b.y + k * 1.4; it.m.rotation.y += dt * 14; it.halo.scale.setScalar((sk ? 4.2 : 2.8) * (1 + k * 1.5) / (1 + k * 0.9)); it.halo.visible = k < 0.9;
          if (k >= 1) { it.pop = -1; it.g.scale.setScalar(1); it.g.position.y = it.b.y; it.halo.scale.setScalar(sk ? 4.2 : 2.8); setGot(it, true); }
          continue;
        }
        // Knochen drehen sich, der Schädel schaut den Fahrer an und wackelt leicht mit dem Kopf
        if (sk) { M.rotation.y = Math.atan2(cam.x - it.b.x, cam.z - it.b.z) + Math.PI + Math.sin(time * 1.3 + it.ph) * 0.35; M.rotation.z = Math.sin(time * 2.1) * 0.08; }
        else { M.rotation.y = time * 1.6 + it.ph; M.rotation.z = 0.5; }
        it.g.position.y = it.b.y + Math.sin(time * 2 + it.ph) * 0.12;
        if (!it.got) { haloMat.opacity = 0.7 + Math.sin(time * 4) * 0.12; it.beam.rotation.y = Math.atan2(cam.x - it.b.x, cam.z - it.b.z); }
      }
      flush();
    },
    items,
  };
}
