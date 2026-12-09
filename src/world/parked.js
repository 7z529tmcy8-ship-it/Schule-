import * as THREE from 'three';
import { buildVehicleMesh, disposeVehicleMesh } from '../render/voxelModels.js';

// Geparkte Autos auf der Karte (Smashy-Road-Stil): stehen am Strassenrand/auf Plaetzen,
// zu Fuss kann man einsteigen. Ausserdem wird das Auto, aus dem man aussteigt, hier als
// geparkter Eintrag abgelegt, damit man zurueckkann.

export function createParked(scene) {
  let list = [];                 // { type, x, z, yaw, hp, mesh, own }
  const MAX = 6;                 // so viele vorab gesetzte Autos gleichzeitig in der Naehe

  function spawnAt(type, x, z, yaw, hp = type.hp, own = false) {
    const mesh = buildVehicleMesh(type);
    mesh.group.position.set(x, 0, z);
    mesh.group.rotation.y = yaw;
    scene.add(mesh.group);
    const e = { type, x, z, yaw, hp, mesh, own };
    list.push(e);
    return e;
  }

  // Vorab-Autos in der Naehe des Spielers auffuellen (nur echte, befahrbare Stellen).
  function refill(x, z, world, pickType) {
    const ownCount = list.filter(e => e.own).length;
    while (list.length - ownCount < MAX) {
      let placed = false;
      for (let a = 0; a < 14; a++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 26 + Math.random() * 70;
        const px = x + Math.sin(ang) * r, pz = z + Math.cos(ang) * r;
        if (!world.spawnable(px, pz)) continue;
        // nicht zu dicht an anderen geparkten Autos
        if (list.some(e => Math.hypot(e.x - px, e.z - pz) < 7)) continue;
        spawnAt(pickType(), px, pz, Math.random() * Math.PI * 2, undefined, false);
        placed = true; break;
      }
      if (!placed) break;        // gerade kein Platz gefunden -> spaeter erneut
    }
  }

  // Zu weit entfernte Vorab-Autos wieder einsammeln (Performance, Welt bleibt aufgeraeumt).
  function cull(x, z, maxD = 150) {
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (e.own) continue;       // eigene abgestellte Autos bleiben stehen
      if (Math.hypot(e.x - x, e.z - z) > maxD) { disposeVehicleMesh(e.mesh); list.splice(i, 1); }
    }
  }

  // Gestrichelte Wegweiser-Linien zu den naechsten einsteigbaren Autos (nur zu Fuss)
  const guides = [];                 // Pool von Linien
  const GUIDE_N = 3;
  function makeGuide() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    const mat = new THREE.LineDashedMaterial({ color: 0xffe14a, dashSize: 1.3, gapSize: 0.9, transparent: true, opacity: 0.85, depthTest: false });
    const line = new THREE.Line(geo, mat);
    line.renderOrder = 5; line.visible = false; line.frustumCulled = false;
    scene.add(line); guides.push(line); return line;
  }
  function showGuides(x, z) {
    const near = [...list].sort((a, b) => ((a.x - x) ** 2 + (a.z - z) ** 2) - ((b.x - x) ** 2 + (b.z - z) ** 2)).slice(0, GUIDE_N);
    for (let i = 0; i < GUIDE_N; i++) {
      const line = guides[i] || makeGuide();
      const e = near[i];
      if (!e) { line.visible = false; continue; }
      const pos = line.geometry.attributes.position;
      pos.setXYZ(0, x, 0.3, z); pos.setXYZ(1, e.x, 0.3, e.z); pos.needsUpdate = true;
      line.computeLineDistances();
      line.visible = true;
    }
  }
  function hideGuides() { for (const g of guides) g.visible = false; }

  function nearest(x, z, maxD = 4.5) {
    let best = null, bd = maxD;
    for (const e of list) {
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function remove(entry) {
    const i = list.indexOf(entry);
    if (i < 0) return;
    disposeVehicleMesh(entry.mesh);
    list.splice(i, 1);
  }

  function clear() {
    for (const e of list) disposeVehicleMesh(e.mesh);
    list = [];
  }

  return {
    get list() { return list; },
    spawnAt, refill, cull, nearest, remove, clear, showGuides, hideGuides,
  };
}
