import { CFG } from '../config.js';
import { VEHICLES } from '../entities/vehicleTypes.js';
import { createVehicle, stepVehicle } from '../entities/vehicle.js';
import { collideWithWorld, impactDamage } from '../entities/collision.js';
import { buildVehicleMesh, syncVehicleMesh, wreckVehicleMesh, disposeVehicleMesh } from '../render/voxelModels.js';
import { initCopBrain, thinkCop } from './ai.js';

// Verwaltet alle Verfolger: erscheinen lassen, steuern, Wracks, aufräumen.
export function createPolice(scene, hooks) {
  const P = CFG.police, W = CFG.wanted;
  const cops = [];
  let spawnTimer = P.firstSpawn;
  let roadblockTimer = nextRoadblock();
  let tankTimer = 2, yetiTimer = 8, bossTimer = 6, alienTimer = 5;

  function nextRoadblock() { return W.roadblockEvery[0] + Math.random() * (W.roadblockEvery[1] - W.roadblockEvery[0]); }

  // Fahrzeugtyp nach den Wahrscheinlichkeiten der aktuellen Stufe ziehen
  function pickType(mix) {
    let r = Math.random();
    for (const [id, p] of Object.entries(mix)) { if ((r -= p) < 0) return VEHICLES[id]; }
    return VEHICLES.streife;
  }

  // Lackierung der Verfolger je Karte (z. B. Flughafen-Sicherheit): Varianten werden einmal angelegt
  const LIVERIES = {
    airport: { streife: { body: 0xf6f6f2, band: 0xf2c230, stripe: 0x1d3a6e }, transporter: { body: 0xf6f6f2, canvas: 0xf2c230, stripe: 0x1d3a6e } },
    night: { streife: { body: 0x16181e, band: 0x2f7bff, stripe: 0xff2a4a }, transporter: { body: 0x16181e, canvas: 0x1d2230, stripe: 0x2f7bff }, abfang: { body: 0x16181e, band: 0x2f7bff, stripe: 0xff2a4a } },
    military: { streife: { body: 0x55603a, band: 0x3a4228, stripe: 0xd8c84a }, transporter: { body: 0x55603a, canvas: 0x3a4228, stripe: 0xd8c84a }, abfang: { body: 0x4a5232, band: 0x2f3620, stripe: 0xd8c84a } },
    xmas: { streife: { body: 0xc4302f, band: 0xf4f4f0, stripe: 0x2f6b4a }, transporter: { body: 0xc4302f, canvas: 0xf4f4f0, stripe: 0x2f6b4a }, abfang: { body: 0xa8282a, band: 0xf4f4f0, stripe: 0x2f6b4a } },
  };
  let livery = null;
  const variants = new Map();
  function dress(type) {
    if (!livery) return type;
    const id = Object.keys(VEHICLES).find(k => VEHICLES[k] === type), over = LIVERIES[livery]?.[id];
    if (!over) return type;
    const key = livery + ':' + id;
    if (!variants.has(key)) { const t = Object.create(type); t.palette = { ...type.palette, ...over }; variants.set(key, t); }
    return variants.get(key);
  }
  function addCop(type, x, z, yaw, speed) {
    type = dress(type);
    const v = createVehicle(type, x, z, yaw);
    v.vx = Math.sin(yaw) * speed; v.vz = Math.cos(yaw) * speed;
    v.isCop = true;
    initCopBrain(v);
    const mesh = buildVehicleMesh(type, { xrayOutline: false });
    scene.add(mesh.group);
    const c = { v, mesh, wreck: 0 };
    cops.push(c);
    return c;
  }

  // Straßensperre: 2–3 quergestellte Fahrzeuge vor dem Spieler, die erst losfahren, wenn er nah ist
  function tryRoadblock(player, world) {
    const sp = Math.hypot(player.vx, player.vz);
    if (sp < 8) return false;
    const hx = player.vx / sp, hz = player.vz / sp;
    const cx = player.x + hx * W.roadblockAhead, cz = player.z + hz * W.roadblockAhead;
    const px = -hz, pz = hx;                          // quer zur Fahrtrichtung
    const yaw = Math.atan2(px, pz);
    const spots = [-4.5, 0, 4.5].map(o => [cx + px * o, cz + pz * o]).filter(([x, z]) => world.spawnable(x, z));
    if (spots.length < 2) return false;
    for (const [x, z] of spots) {
      const type = Math.random() < 0.35 ? VEHICLES.transporter : VEHICLES.streife;
      const c = addCop(type, x, z, yaw + (Math.random() < 0.5 ? 0 : Math.PI), 0);
      c.v.parked = true;
    }
    hooks.onRoadblock?.();
    return true;
  }

  function trySpawn(player, world, mix) {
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
      addCop(pickType(mix), x, z, yaw, 10);                 // kommt schon angefahren
      return true;
    }
    return false;
  }

  function remove(c) {
    disposeVehicleMesh(c.mesh);
    cops.splice(cops.indexOf(c), 1);
  }

  return {
    setLivery(l) { livery = l ?? null; },
    get list() { return cops; },
    get alive() { return cops.filter(c => !c.v.dead).length; },

    update(dt, player, world, active, level, targets = null) {
      // In Bot-Modi jagt jede Streife ihr nächstes lebendes Ziel (Spieler oder Bot)
      const pickTarget = v => {
        if (!targets || !targets.length) return player;
        let best = player, bd = Infinity;
        for (const t of targets) { if (t.dead || t.out) continue; const tv = t.v ?? t; const d = (tv.x - v.x) ** 2 + (tv.z - v.z) ** 2; if (d < bd) { bd = d; best = tv; } }
        return best;
      };
      // Neue Verfolger je nach Fahndungsstufe
      if (active) {
        const alive = cops.filter(c => !c.v.dead).length;
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = level.spawnEvery;
          if (alive < level.maxCops) trySpawn(player, world, level.mix);
        }
        const tanks = cops.filter(c => !c.v.dead && c.v.type.cannon).length;
        if ((level.tanks ?? 0) > tanks) {
          tankTimer -= dt;
          if (tankTimer <= 0) { tankTimer = 6; trySpawn(player, world, { panzer: 1 }); }
        }
        const yetis = cops.filter(c => !c.v.dead && c.v.type.isYeti).length;
        if ((level.yeti ?? 0) > yetis) {
          yetiTimer -= dt;
          if (yetiTimer <= 0) { yetiTimer = 12; trySpawn(player, world, { yeti: 1 }); }
        }
        const bosses = cops.filter(c => !c.v.dead && c.v.type.isBoss).length;
        if ((level.boss ?? 0) > bosses) {
          bossTimer -= dt;
          if (bossTimer <= 0) { bossTimer = 16; trySpawn(player, world, { babyoel: 1 }); }
        }
        const aliens = cops.filter(c => !c.v.dead && c.v.type.isAlien).length;
        if ((level.aliens ?? 0) > aliens) {
          alienTimer -= dt;
          if (alienTimer <= 0) { alienTimer = 10; trySpawn(player, world, { alien: 1 }); }
        }
        if (level.roadblocks) {
          roadblockTimer -= dt;
          if (roadblockTimer <= 0) {
            roadblockTimer = tryRoadblock(player, world) ? nextRoadblock() : 2;   // klappt's nicht, bald nochmal
          }
        }
      }

      for (const c of [...cops]) {
        const v = c.v;
        if (v.dead) {
          // Wrack rollt aus, brennt, verschwindet nach einer Weile
          v.steerInput = 0; v.brake = true;
          c.wreck += dt;
          if (c.wreck > P.wreckTime) { remove(c); continue; }
        } else if (v.parked) {
          // Straßensperre: warten, bis der Spieler nah ist oder vorbeigefahren
          v.steerInput = 0;
          const dx = v.x - player.x, dz = v.z - player.z;
          const passed = dx * player.vx + dz * player.vz < 0;
          if (!active || Math.hypot(dx, dz) < W.roadblockRelease || passed) v.parked = false;
        } else if (active) {
          thinkCop(v, pickTarget(v), world, dt);
          if (v.type.cannon) {
            v.cannonT = (v.cannonT ?? 2) - dt;
            const d = Math.hypot(player.x - v.x, player.z - v.z);
            if (v.cannonT <= 0 && d < CFG.tank.range && d > 8) { v.cannonT = CFG.tank.fireEvery; hooks.onFire(v); }
          }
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

    // Neue Fahndungsstufe: gibt es jetzt Straßensperren, kommt die erste bald
    onLevelUp(level) {
      if (level.roadblocks) roadblockTimer = Math.min(roadblockTimer, 4);
      if (level.tanks) tankTimer = Math.min(tankTimer, 3);
      if (level.yeti) yetiTimer = Math.min(yetiTimer, 4);
      if (level.boss) bossTimer = Math.min(bossTimer, 3);
      if (level.aliens) alienTimer = Math.min(alienTimer, 3);
    },

    // Ein Verfolger wurde zerstört (egal wodurch)
    markWrecked(v) {
      const c = cops.find(c => c.v === v);
      if (!c) return;
      v.dead = true;
      v.parked = false;
      v.massMul = 2.5;        // Wracks sind schwer zu verschieben → gute Hindernisse
      wreckVehicleMesh(c.mesh);
    },

    // im Eis eingebrochen: versinkt, ohne zu verkohlen
    markSunk(v) {
      const c = cops.find(c => c.v === v);
      if (!c) return;
      v.dead = true;
      v.parked = false;
    },

    render(alpha) {
      for (const c of cops) syncVehicleMesh(c.mesh, c.v, alpha);
    },

    clear() {
      for (const c of [...cops]) remove(c);
      spawnTimer = P.firstSpawn;
      roadblockTimer = nextRoadblock();
      tankTimer = 2; yetiTimer = 8; bossTimer = 6; alienTimer = 5;
    },
  };
}
