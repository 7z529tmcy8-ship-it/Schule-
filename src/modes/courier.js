import * as THREE from 'three';

// Kurier-Modus: Paket an einer Lichtsäule abholen, zum Ziel bringen, bevor die Zeit abläuft – die Polizei jagt dich
// dabei wie immer. Jede Lieferung bringt Münzen und Punkte, macht die Polizei aber wütender.
// Wertvolle Pakete (lila) bringen dreifach Münzen, halten aber nur drei harte Stöße aus.
// Funktioniert auf allen Karten: Ziele werden auf befahrbaren, freien Kacheln in 180–420 m Entfernung gesucht.

const COL = { pickup: 0xffc93c, deliver: 0x2fd07a, fragile: 0xb36bff };
const FRAGILE_HP = 3, FRAGILE_HIT = 7;          // Stöße ab dieser Aufprall-Stärke zählen

export function createCourier(scene) {
  // ---- Lichtsäule mit Bodenring und schwebendem Paket
  const group = new THREE.Group();
  const colMat = new THREE.MeshBasicMaterial({ color: COL.pickup, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
  const column = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 70, 18, 1, true), colMat);
  column.position.y = 35;
  const ringMat = new THREE.MeshBasicMaterial({ color: COL.pickup, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(4.4, 5.4, 36), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
  const inner = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.5, 28), ringMat);
  inner.rotation.x = -Math.PI / 2; inner.position.y = 0.08;
  const crate = new THREE.Group();
  const boxMat = new THREE.MeshLambertMaterial({ color: 0xc8925a });
  crate.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), boxMat));
  const tapeMat = new THREE.MeshLambertMaterial({ color: COL.pickup });
  crate.add(new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.4, 1.84), tapeMat));
  crate.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.84, 1.84), tapeMat));
  crate.position.y = 3.2;
  group.add(column, ring, inner, crate);
  group.visible = false;
  scene.add(group);

  const S = { on: false, phase: 'pickup', tx: 0, tz: 0, time: 0, leg: 0, dist: 0, deliveries: 0, fragile: false, cargo: 0, earned: 0, hitCool: 0 };

  function paint() {
    const c = S.phase === 'pickup' ? COL.pickup : S.fragile ? COL.fragile : COL.deliver;
    colMat.color.setHex(c); ringMat.color.setHex(c); tapeMat.color.setHex(S.phase === 'pickup' ? COL.pickup : c);
    crate.visible = S.phase === 'pickup';                // beim Abholen schwebt das Paket, beim Ziel nur Säule und Ring
  }

  // Freies, befahrbares Ziel suchen (Straße/Weg/Platz, nichts Festes in der Nähe); notfalls jede freie Kachel ohne Wasser
  function pickTarget(world, px, pz, rand = Math.random) {
    for (const strict of [true, false]) for (let t = 0; t < 80; t++) {
      const a = rand() * Math.PI * 2, r = 180 + rand() * 240, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      if (strict ? world.spawnable(x, z) : (!world.blockedAt(x, z) && world.solidsNear(x, z, 3).length === 0 && ![world.T.SEA, world.T.WATER, world.T.CANYON, world.T.ICE].includes(world.tileAt(x, z)))) return { x, z, r };
    }
    return { x: px + 120, z: pz, r: 120 };
  }

  function newLeg(world, px, pz, phase) {
    S.phase = phase;
    const t = pickTarget(world, px, pz);
    S.tx = t.x; S.tz = t.z; S.dist = t.r;
    S.leg = Math.round(t.r / 12 + 15);                   // großzügig: ~43 km/h Schnitt + 15 s Puffer
    S.time = S.leg;
    group.position.set(S.tx, 0, S.tz);
    group.visible = true;
    paint();
  }

  return {
    get state() { return S; },
    get active() { return S.on; },
    start(world, player) {
      Object.assign(S, { on: true, deliveries: 0, earned: 0, fragile: false, cargo: 0, hitCool: 0 });
      newLeg(world, player.x, player.z, 'pickup');
    },
    stop() { S.on = false; group.visible = false; },
    // Ein Schritt der Spiellogik. Rückgabe: Ereignis oder null
    update(dt, player, world) {
      if (!S.on) return null;
      S.time -= dt; S.hitCool -= dt;
      if (S.time <= 0) { S.time = 0; S.on = false; group.visible = false; return { type: 'timeout' }; }
      if (Math.hypot(player.x - S.tx, player.z - S.tz) < 6) {
        if (S.phase === 'pickup') {
          S.fragile = Math.random() < 0.3;
          S.cargo = S.fragile ? FRAGILE_HP : 0;
          newLeg(world, player.x, player.z, 'deliver');
          return { type: 'pickup', fragile: S.fragile };
        }
        const coins = Math.round((15 + S.dist / 25) * (S.fragile ? 3 : 1));
        S.deliveries++; S.earned += coins;
        const ev = { type: 'deliver', coins, fragile: S.fragile, n: S.deliveries };
        S.fragile = false; S.cargo = 0;
        newLeg(world, player.x, player.z, 'pickup');
        return ev;
      }
      return null;
    },
    // Harter Stoß: wertvolle Ladung nimmt Schaden (kurze Sperre, damit ein Aufprall nur einmal zählt)
    bump(impact, world, player) {
      if (!S.on || !S.fragile || S.phase !== 'deliver' || impact < FRAGILE_HIT || S.hitCool > 0) return null;
      S.hitCool = 0.6;
      S.cargo--;
      if (S.cargo > 0) return { type: 'crack', left: S.cargo };
      S.fragile = false;
      newLeg(world, player.x, player.z, 'pickup');            // Paket kaputt → neues holen
      return { type: 'broken' };
    },
    render(t) {
      if (!group.visible) return;
      crate.rotation.y = t * 1.4; crate.position.y = 3.2 + Math.sin(t * 2.2) * 0.4;
      const p = 0.5 + 0.5 * Math.sin(t * 3);
      colMat.opacity = 0.22 + p * 0.16;
      ring.scale.setScalar(1 + p * 0.08);
    },
    clear() { S.on = false; group.visible = false; },
    FRAGILE_HP,
  };
}
