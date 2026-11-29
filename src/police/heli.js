import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { CFG } from '../config.js';
import { colorBox } from '../render/geo.js';
import { damp, lerpAngle } from '../core/math.js';

// Polizei-Hubschrauber (Fahndungsstufe 5+): fliegt über alles hinweg, leuchtet mit dem Suchscheinwerfer
// und wirft Nagelbänder vor den Spieler. Nur Explosionen in der Nähe können ihn beschädigen.
// Nagelbänder: wer drüberfährt, bekommt Schaden und einen Platten (weniger Grip, langsamer).

const mat = new THREE.MeshLambertMaterial({ vertexColors: true });

function buildHeliMesh() {
  const body = mergeGeometries([
    colorBox(0, 0, 0, 2.4, 2.0, 4.2, 0xf4f6fa),
    colorBox(0, 0.9, 1.4, 2.2, 1.0, 1.6, 0x35506e),            // Cockpit-Scheibe
    colorBox(0, 0.6, -3.6, 0.7, 0.7, 4.2, 0x1f2f57),           // Heckausleger
    colorBox(0, 0.6, -5.6, 0.2, 1.8, 0.9, 0x1f2f57),           // Leitwerk
    colorBox(0, 0.15, 0, 2.5, 0.5, 4.3, 0x2357c9),             // blauer Streifen
    colorBox(-1.1, -0.7, 0, 0.15, 0.15, 3.6, 0x333333), colorBox(1.1, -0.7, 0, 0.15, 0.15, 3.6, 0x333333),   // Kufen
    colorBox(-1.1, -0.6, 1, 0.12, 0.6, 0.12, 0x333333), colorBox(1.1, -0.6, 1, 0.12, 0.6, 0.12, 0x333333),
    colorBox(-1.1, -0.6, -1, 0.12, 0.6, 0.12, 0x333333), colorBox(1.1, -0.6, -1, 0.12, 0.6, 0.12, 0x333333),
    colorBox(0, 2.0, 0, 0.3, 0.4, 0.3, 0x333333),              // Rotor-Achse
  ]);
  const group = new THREE.Group();
  const hull = new THREE.Mesh(body, mat);
  hull.castShadow = true;
  group.add(hull);
  const rotor = new THREE.Mesh(mergeGeometries([colorBox(0, 0, 0, 9, 0.12, 0.45, 0x222222), colorBox(0, 0, 0, 0.45, 0.12, 9, 0x222222)]), mat);
  rotor.position.y = 2.4;
  rotor.castShadow = true;
  group.add(rotor);
  const tail = new THREE.Mesh(colorBox(0, -0.9, 0, 0.1, 1.8, 0.3, 0x222222), mat);
  tail.position.set(0.15, 0.6, -5.6);
  group.add(tail);
  return { group, hull, rotor, tail };
}

function buildStripMesh() {
  const S = CFG.spikes;
  const parts = [colorBox(0, 0.02, 0, S.width, 0.1, S.length, 0x2b2b2b)];
  for (let k = -S.length / 2 + 0.4; k < S.length / 2; k += 0.6) {
    parts.push(colorBox(-0.3, 0.1, k, 0.15, 0.25, 0.15, 0xcfd4dc), colorBox(0.3, 0.1, k + 0.3, 0.15, 0.25, 0.15, 0xcfd4dc));
  }
  const m = new THREE.Mesh(mergeGeometries(parts), mat);
  m.receiveShadow = true;
  return m;
}

export function createHeli(scene, particles, hooks) {
  const H = CFG.heli, S = CFG.spikes;
  const mesh = buildHeliMesh();
  mesh.group.visible = false;
  scene.add(mesh.group);

  // Suchscheinwerfer-Kegel als heller Fleck am Boden
  const spot = new THREE.Mesh(new THREE.CircleGeometry(4, 24), new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: 0.28, depthWrite: false }));
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = 0.06;
  spot.renderOrder = 1;
  spot.visible = false;
  scene.add(spot);

  const stripGeoMesh = buildStripMesh();
  const strips = [];   // { x, z, yaw, life, mesh, hit:Set }

  const h = { alive: false, x: 0, z: 0, y: H.height, yaw: 0, hp: H.hp, dropT: 3, crashing: false, vy: 0, cooldown: 0, spotX: 0, spotZ: 0 };

  function spawn(player) {
    const sp = Math.hypot(player.vx, player.vz) || 1;
    Object.assign(h, {
      alive: true, crashing: false, hp: H.hp, y: H.height, vy: 0, dropT: 4,
      x: player.x - (player.vx / sp) * 70, z: player.z - (player.vz / sp) * 70,
      spotX: player.x, spotZ: player.z,
    });
    mesh.group.visible = true;
    mesh.group.rotation.set(0, 0, 0);
    spot.visible = true;
    hooks.onHeliArrives?.();
  }

  function dropStrip(player) {
    const sp = Math.hypot(player.vx, player.vz);
    if (sp < 6) return;
    const lead = 1.1;
    const x = player.x + player.vx * lead, z = player.z + player.vz * lead;
    const yaw = Math.atan2(player.vx, player.vz) + Math.PI / 2;   // quer zur Fahrtrichtung
    const m = stripGeoMesh.clone();
    m.position.set(x, 0, z);
    m.rotation.y = yaw;
    scene.add(m);
    strips.push({ x, z, yaw, life: S.life, mesh: m, hit: new Set() });
    particles.debris(x, z, [0x9a9aa2, 0xcfd4dc], 6);
  }

  return {
    get alive() { return h.alive && !h.crashing; },
    get pos() { return h; },

    update(dt, player, active, level) {
      // Erscheinen / Wiederkommen
      if (!h.alive) {
        h.cooldown -= dt;
        if (active && level.heli && h.cooldown <= 0) spawn(player);
      } else if (h.crashing) {
        // Absturz: trudelt und schlägt auf
        h.vy -= 18 * dt;
        h.y += h.vy * dt;
        h.yaw += dt * 6;
        if (Math.random() < 0.6) particles.smoke(h.x, h.z, true);
        if (h.y <= 0.5) {
          h.alive = false;
          h.cooldown = H.respawn;
          mesh.group.visible = false;
          spot.visible = false;
          hooks.onHeliCrash(h.x, h.z);
        }
      } else {
        // Hinter dem Spieler herfliegen (leicht versetzt, damit man ihn sieht)
        const tx = player.x - player.vx * 0.4 + 6, tz = player.z - player.vz * 0.4 - 6;
        const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz);
        const step = Math.min(d, H.speed * dt);
        if (d > 0.01) { h.x += (dx / d) * step; h.z += (dz / d) * step; }
        if (d > 2) h.yaw = lerpAngle(h.yaw, Math.atan2(dx, dz), Math.min(1, dt * 3));
        h.spotX = damp(h.spotX, player.x, H.follow, dt);
        h.spotZ = damp(h.spotZ, player.z, H.follow, dt);
        if (active) {
          h.dropT -= dt;
          if (h.dropT <= 0) { h.dropT = H.dropEvery; dropStrip(player); }
        }
        if (!level.heli && !active) { /* bleibt einfach */ }
      }

      // Nagelbänder altern
      for (const s of [...strips]) {
        s.life -= dt;
        if (s.life <= 0) { s.mesh.removeFromParent(); strips.splice(strips.indexOf(s), 1); }
      }
    },

    // Fahrzeuge auf Nagelbändern
    checkStrips(vehicles, onHit) {
      for (const s of strips) {
        const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw);
        for (const v of vehicles) {
          if (v.dead || s.hit.has(v)) continue;
          const dx = v.x - s.x, dz = v.z - s.z;
          // in lokale Koordinaten des Bandes (z = entlang, x = quer)
          const along = dx * sn + dz * cs, across = dx * cs - dz * sn;
          const r = v.type.circleRadius;
          if (Math.abs(along) < S.length / 2 + r * 0.5 && Math.abs(across) < S.width / 2 + r) {
            s.hit.add(v);
            v.flatT = S.flatTime;
            onHit(v, S.damage);
          }
        }
      }
    },

    // Explosion in der Nähe (x/z-Ebene) beschädigt den Hubschrauber
    blast(x, z, radius, damage) {
      if (!h.alive || h.crashing) return false;
      const d = Math.hypot(h.x - x, h.z - z);
      if (d > radius * 1.6) return false;
      h.hp -= damage * (1 - d / (radius * 1.6)) * 1.5;
      particles.sparks(h.x, h.z, 6);
      if (h.hp <= 0) { h.crashing = true; h.vy = 2; return true; }
      return false;
    },

    render(dt) {
      if (!h.alive) return;
      mesh.group.position.set(h.x, h.y, h.z);
      mesh.group.rotation.y = h.yaw;
      mesh.group.rotation.x = h.crashing ? 0.5 : 0.12;   // leicht nach vorne geneigt
      mesh.rotor.rotation.y += dt * 30;
      mesh.tail.rotation.x += dt * 40;
      spot.position.x = h.spotX; spot.position.z = h.spotZ;
      spot.material.opacity = 0.22 + Math.sin(performance.now() / 120) * 0.05;
    },

    clear() {
      h.alive = false; h.crashing = false; h.cooldown = 0;
      mesh.group.visible = false; spot.visible = false;
      for (const s of strips) s.mesh.removeFromParent();
      strips.length = 0;
    },
  };
}
