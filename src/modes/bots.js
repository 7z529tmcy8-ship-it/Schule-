import * as THREE from 'three';
import { createVehicle, stepVehicle } from '../entities/vehicle.js';
import { collideWithWorld, impactDamage } from '../entities/collision.js';
import { buildVehicleMesh, syncVehicleMesh, wreckVehicleMesh, disposeVehicleMesh } from '../render/voxelModels.js';
import { initBotBrain, thinkBot } from './botAI.js';

// Verwaltet die lokalen KI-Mitspieler (Bots). Sie fahren mit derselben Physik wie der Spieler und fliehen
// vor der Polizei. Klar als KI erkennbar: eigene Signalfarbe + leuchtendes Fähnchen über dem Dach.

const BOT_COLORS = [0xff4d4d, 0x3aa0ff, 0x3ad06a, 0xffb020, 0xb060ff];
const BOT_NAMES = ['Bot Rot', 'Bot Blau', 'Bot Grün', 'Bot Orange', 'Bot Violett'];

export function createBots(scene) {
  let bots = [];
  let diff = 1;

  function makeType(base, color) {
    const t = Object.create(base);
    t.palette = { ...base.palette, body: color, roof: color };
    return t;
  }
  function addBot(base, x, z, yaw, idx) {
    const color = BOT_COLORS[idx % BOT_COLORS.length];
    const type = makeType(base, color);
    const v = createVehicle(type, x, z, yaw);
    v.isBot = true;
    initBotBrain(v, diff);
    const mesh = buildVehicleMesh(type, { xrayOutline: false });
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 0.18), new THREE.MeshBasicMaterial({ color: 0x222228 }));
    pole.position.set(0, 5.0, 0); mesh.group.add(pole);
    const flag = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.7, 4), new THREE.MeshBasicMaterial({ color }));
    flag.position.set(0, 6.4, 0); flag.rotation.y = Math.PI / 4; mesh.group.add(flag);
    scene.add(mesh.group);
    bots.push({ v, mesh, name: BOT_NAMES[idx % BOT_NAMES.length], color, out: false, flag, pole });
  }
  function markOut(b) {
    if (b.out) return;
    b.out = true; b.v.dead = true; b.v.massMul = 2.5;      // Wrack = gutes Hindernis
    wreckVehicleMesh(b.mesh);
    if (b.flag) b.flag.visible = false;
    if (b.pole) b.pole.visible = false;
  }

  return {
    get list() { return bots; },
    get alive() { return bots.filter(b => !b.out && !b.v.dead).length; },

    spawn(world, player, count, difficulty, baseType) {
      this.clear();
      diff = Math.max(0, Math.min(2, difficulty | 0));
      for (let i = 0; i < count; i++) {
        let sx = player.x + 8, sz = player.z;
        for (let a = 0; a < 40; a++) {
          const ang = Math.random() * Math.PI * 2, r = 10 + Math.random() * 26;
          const x = player.x + Math.sin(ang) * r, z = player.z + Math.cos(ang) * r;
          if (world.spawnable(x, z) && !bots.some(b => Math.hypot(b.v.x - x, b.v.z - z) < 5) && Math.hypot(x - player.x, z - player.z) > 7) { sx = x; sz = z; break; }
        }
        addBot(baseType, sx, sz, player.yaw, i);
      }
    },

    // threats = Verfolger (Polizei-Fahrzeuge). onOut(bot) wird aufgerufen, wenn ein Bot ausscheidet.
    update(dt, threats, world, active, onOut) {
      for (const b of bots) {
        const v = b.v;
        if (b.out) { stepVehicle(v, dt, world.groundAt(v.x, v.z)); v.vx *= 0.96; v.vz *= 0.96; continue; }
        if (active) thinkBot(v, threats, world, dt);
        else { v.steerInput = 0; v.brake = true; }
        stepVehicle(v, dt, world.groundAt(v.x, v.z));
        const impact = collideWithWorld(v, world);
        if (impact > 0) { v.hp -= impactDamage(impact); if (v.hp <= 0) { markOut(b); onOut?.(b); } }
      }
    },

    // Von außen ausscheiden lassen (z. B. von der Polizei gerammt/zerstört)
    eliminate(v, onOut) { const b = bots.find(b => b.v === v); if (b && !b.out) { markOut(b); onOut?.(b); } },
    byVehicle(v) { return bots.find(b => b.v === v); },

    render(alpha) { for (const b of bots) syncVehicleMesh(b.mesh, b.v, alpha); },
    clear() { for (const b of bots) disposeVehicleMesh(b.mesh); bots = []; },
  };
}
