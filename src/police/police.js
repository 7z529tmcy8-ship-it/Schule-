import { CFG } from '../config.js';
import { VEHICLES } from '../entities/vehicleTypes.js';
import { createVehicle, stepVehicle } from '../entities/vehicle.js';
import { collideWithWorld, impactDamage } from '../entities/collision.js';
import { buildVehicleMesh, syncVehicleMesh, wreckVehicleMesh, disposeVehicleMesh } from '../render/voxelModels.js';
import { initCopBrain, thinkCop } from './ai.js';

// Verwaltet alle Verfolger: erscheinen lassen, steuern, Wracks, aufräumen.
export function createPolice(scene, hooks) {
  const P = CFG.police;
  const cops = [];
  let spawnTimer = P.firstSpawn;

  function trySpawn(player, world) {
    // Bevorzugt vor oder seitlich vom Spieler (60 %), sonst irgendwo im Ring
    const heading = Math.atan2(player.vx, player.vz) || player.yaw;
    for (let attempt = 0; attempt < 16; attempt++) {
      const ahead = Math.random() < 0.6;
      const ang = ahead ? heading + (Math.random() - 0.5) * 2.4 : Math.random() * Math.PI * 2;
      const r = P.spawnMin + Math.random() * (P.spawnMax - P.spawnMin);
      const x = player.x + Math.sin(ang) * r, z = player.z + Math.cos(ang) * r;
      if (!world.spawnable(x, z)) continue;
      if (cops.some(c => Math.hypot(c.v.x - x, c.v.z - z) < 6)) continue;
      const yaw = Math.atan2(player.x - x, player.z - z);    // schaut zum Spieler
      const v = createVehicle(VEHICLES.streife, x, z, yaw);
      v.vx = Math.sin(yaw) * 10; v.vz = Math.cos(yaw) * 10;  // kommt schon angefahren
      v.isCop = true;
      initCopBrain(v);
      const mesh = buildVehicleMesh(v.type, { xrayOutline: false });
      scene.add(mesh.group);
      cops.push({ v, mesh, wreck: 0 });
      return true;
    }
    return false;
  }

  function remove(c) {
    disposeVehicleMesh(c.mesh);
    cops.splice(cops.indexOf(c), 1);
  }

  return {
    get list() { return cops; },
    get alive() { return cops.filter(c => !c.v.dead).length; },

    update(dt, player, world, active) {
      // Neue Verfolger
      if (active) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = P.spawnEvery;
          if (cops.filter(c => !c.v.dead).length < P.maxCops) trySpawn(player, world);
        }
      }

      for (const c of [...cops]) {
        const v = c.v;
        if (v.dead) {
          // Wrack rollt aus, brennt, verschwindet nach einer Weile
          v.steerInput = 0; v.brake = true;
          c.wreck += dt;
          if (c.wreck > P.wreckTime) { remove(c); continue; }
        } else if (active) {
          thinkCop(v, player, world, dt);
        } else {
          v.steerInput = 0; v.brake = true;    // Spieler kaputt → Polizei hält an
        }
        stepVehicle(v, dt, world.groundAt(v.x, v.z));
        if (v.dead) { v.vx *= 0.96; v.vz *= 0.96; }   // Wrack rollt schnell aus
        const impact = collideWithWorld(v, world);
        if (impact > 0) hooks.onWallHit(v, impact);
        if (!v.dead && impact > 0) {
          v.hp -= impactDamage(impact);
          if (v.hp <= 0) hooks.onDestroyed(v);
        }
        // zu weit weg → verschwinden (kommt später neu)
        if (Math.hypot(v.x - player.x, v.z - player.z) > P.despawn) remove(c);
      }
    },

    // Ein Verfolger wurde zerstört (egal wodurch)
    markWrecked(v) {
      const c = cops.find(c => c.v === v);
      if (!c) return;
      v.dead = true;
      v.massMul = 2.5;        // Wracks sind schwer zu verschieben → gute Hindernisse
      wreckVehicleMesh(c.mesh);
    },

    render(alpha) {
      for (const c of cops) syncVehicleMesh(c.mesh, c.v, alpha);
    },

    clear() {
      for (const c of [...cops]) remove(c);
      spawnTimer = P.firstSpawn;
    },
  };
}
