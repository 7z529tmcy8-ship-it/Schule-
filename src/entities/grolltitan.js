import * as THREE from 'three';

// Grolltitan: ein Kaiju (Reptil-Koloss mit Rückenstacheln und Schwanz), das als Spezialfähigkeit
// des Marschgleiters aus dem Boden aufsteigt, die Polizei mit einem Energiestrahl ausschaltet und
// wieder versinkt. Reines Darstellungs- und Zustandsmodul; das Zerstören der Polizei macht main.js
// über den beim update() übergebenen Rückruf (so bleiben Punkte/Partikel an einer Stelle).

const RISE_DEPTH = 26;          // wie tief es startet (unter dem Boden)
const RISE_TIME = 1.3;          // Aufstieg in Sekunden
const SINK_TIME = 1.2;
const ACTIVE_TIME = 9.0;        // steht länger (Wunsch: länger, dafür seltener)
const FIRE_INT = 1.7;           // Abstand der Strahl-Stöße
const BEAM_TIME = 0.55;         // wie lange ein Strahl sichtbar ist
const RANGE = 58, HALFWIDTH = 6.5;   // Reichweite und halbe Breite des Strahls (Spielfeld-Einheiten)

export function createGrolltitan(scene) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const M = {
    body: new THREE.MeshLambertMaterial({ color: 0x33603a }),       // dunkelgrün
    body2: new THREE.MeshLambertMaterial({ color: 0x294c30 }),      // Schatten-Grün
    belly: new THREE.MeshLambertMaterial({ color: 0x8a9152 }),      // helle Bauchplatten
    spike: new THREE.MeshLambertMaterial({ color: 0x23282f }),      // Rückenstacheln (dunkel)
    claw: new THREE.MeshLambertMaterial({ color: 0xe6e9ee }),       // Krallen/Zähne
    eye: new THREE.MeshBasicMaterial({ color: 0x9af0ff }),          // Augen (leuchtend)
    charge: new THREE.MeshBasicMaterial({ color: 0x9CFF57 }),       // Stacheln glühen beim Feuern
    beam: new THREE.MeshBasicMaterial({ color: 0xaaff66, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  const box = (x, y, z, w, h, d, mat, parent = group, rz = 0, rx = 0) => {
    const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    g.position.set(x, y, z); g.rotation.z = rz; g.rotation.x = rx;
    g.castShadow = true; parent.add(g); return g;
  };

  // ---- Beine und Füße
  for (const s of [-1, 1]) {
    box(s * 3.0, 0.9, 1.4, 3.0, 1.8, 4.2, M.body2);                 // Fuß
    for (let t = -1; t <= 1; t++) box(s * 3.0 + t * 0.9, 0.6, 3.6, 0.7, 0.8, 1.1, M.claw);   // Zehen
    box(s * 3.0, 4.2, 0.6, 3.0, 5.2, 3.4, M.body);                  // Unterschenkel
    box(s * 3.0, 8.4, -0.2, 3.5, 4.2, 3.8, M.body);                 // Oberschenkel
  }
  // ---- Rumpf
  box(0, 10.2, -0.6, 7.2, 4.4, 5.2, M.body);                        // Hüfte
  const torso = box(0, 14.3, 0.2, 7.6, 5.4, 5.2, M.body);          // Brust (atmet)
  box(0, 13.0, 2.7, 5.2, 6.2, 0.7, M.belly);                        // Bauchplatten vorn
  box(0, 16.6, 0.2, 6.6, 2.0, 4.6, M.body);                         // Schultergürtel
  // ---- Arme
  for (const s of [-1, 1]) {
    box(s * 4.6, 15.4, 0.4, 2.4, 2.6, 3.0, M.body);                 // Schulter
    box(s * 4.9, 12.8, 1.1, 1.8, 4.4, 1.9, M.body, group, s * 0.18);   // Oberarm
    box(s * 5.4, 10.1, 2.4, 1.7, 3.6, 1.7, M.body2, group, s * 0.1);   // Unterarm
    for (let t = -1; t <= 1; t++) box(s * 5.5 + t * 0.55, 8.4, 3.3, 0.5, 1.2, 0.8, M.claw);  // Krallen
  }
  // ---- Hals und Kopf (Kopf atmet/öffnet Maul)
  box(0, 17.8, 1.4, 3.2, 3.2, 3.2, M.body);                         // Hals
  const head = new THREE.Group(); head.position.set(0, 19.2, 2.2); group.add(head);
  box(0, 0, 0.4, 3.6, 2.8, 4.2, M.body, head);                      // Schädel
  box(0, -0.3, 2.9, 2.8, 1.7, 2.2, M.body, head);                   // Schnauze (Oberkiefer)
  for (let t = -1; t <= 1; t++) box(t * 0.9, -1.1, 3.4, 0.5, 0.7, 0.5, M.claw, head);   // obere Zähne
  for (const s of [-1, 1]) {
    box(s * 1.25, 0.5, 1.9, 0.8, 0.8, 0.6, M.eye, head);            // Auge
    box(s * 1.3, 1.5, 0.8, 1.0, 0.7, 1.4, M.spike, head, s * 0.4);  // Braue/Horn
  }
  const jaw = new THREE.Group(); jaw.position.set(0, -1.2, 0.9); head.add(jaw);
  box(0, -0.4, 2.0, 2.6, 0.9, 3.4, M.body2, jaw);                   // Unterkiefer
  for (let t = -1; t <= 1; t++) box(t * 0.9, 0.2, 3.3, 0.5, 0.7, 0.5, M.claw, jaw);      // untere Zähne
  // ---- Schwanz (Segmente nach hinten, wedelt)
  const tail = new THREE.Group(); tail.position.set(0, 9.6, -2.8); group.add(tail);
  let tz = 0, ty = 0, tw = 4.2;
  const tailSegs = [];
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group(); seg.position.set(0, i === 0 ? 0 : -0.2, -2.2);
    (i === 0 ? tail : tailSegs[i - 1]).add(seg);
    box(0, 0, -1.1, tw, tw * 0.85, 2.6, i % 2 ? M.body2 : M.body, seg);
    box(0, tw * 0.6, -1.0, 0.5, 1.3, 1.6, M.spike, seg, Math.PI / 4);   // Stachel auf dem Schwanz
    tailSegs.push(seg); tw *= 0.82;
  }
  // ---- Rückenstacheln (Reihe auf Rücken, glühen beim Feuern)
  const spikes = [];
  const spineDef = [[0, 11.5, -2.6, 2.6], [0, 13.2, -1.6, 3.2], [0, 15.0, -1.0, 3.6], [0, 16.6, 0.0, 3.2], [0, 17.2, 1.2, 2.4]];
  for (const [sx, sy, sz, ss] of spineDef) {
    box(sx, sy + 0.3, sz, 0.5, ss, 1.4, M.spike, group, Math.PI / 4);           // Platte (Diamant)
    spikes.push(box(sx, sy + 0.3, sz, 0.42, ss * 0.9, 1.1, M.charge, group, Math.PI / 4));  // Glühkern
  }

  // ---- Energiestrahl (vom Maul nach vorn, leicht nach unten geneigt)
  const beamPivot = new THREE.Group(); beamPivot.position.set(0, 17.4, 4.6); beamPivot.rotation.x = -0.2; group.add(beamPivot);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 1), M.beam);
  beam.position.z = RANGE / 2; beam.scale.z = RANGE; beamPivot.add(beam);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), M.beam); beamPivot.add(muzzle);
  beamPivot.visible = false;

  const S = { on: false, phase: 'idle', t: 0, yBase: -RISE_DEPTH, yaw: 0, aimYaw: 0,
    fireTimer: 0, beamT: 0, followX: 0, followZ: 0 };

  function nearestCop(cops, tx, tz) {
    let best = null, bd = 1e9;
    for (const c of cops) { if (c.dead) continue; const d = (c.x - tx) ** 2 + (c.z - tz) ** 2; if (d < bd) { bd = d; best = c; } }
    return best;
  }

  return {
    get active() { return S.on; },
    get phase() { return S.phase; },
    get t() { return +S.t.toFixed(2); },
    get pos() { return { x: S.followX, z: S.followZ }; },
    summon(x, z, yaw) {
      S.on = true; S.phase = 'rise'; S.t = 0; S.yBase = -RISE_DEPTH;
      S.yaw = yaw; S.aimYaw = yaw; S.fireTimer = FIRE_INT * 0.5; S.beamT = 0;
      S.followX = x; S.followZ = z;
      group.position.set(x, S.yBase, z); group.rotation.y = yaw;
      group.visible = true; beamPivot.visible = false;
    },
    // dt, Spieler (für Mitlaufen), Polizeiliste [{x,z,dead}], destroy(cop)-Rückruf.
    // Gibt Ereignisse zurück: { roar, fired, sank }.
    update(dt, player, cops, destroy) {
      if (!S.on) return null;
      const ev = { roar: false, fired: false, sank: false };
      S.t += dt;
      // Mitlaufen: seitlich versetzt neben dem Spieler bleiben (nicht hinter der Kamera),
      // und eng folgen, damit es auch bei Höchsttempo mithält.
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      const tx = player.x - fx * 4 + fz * 12, tz = player.z - fz * 4 - fx * 12;
      let k = Math.min(1, dt * 5);
      // Wenn es zu weit zurückfällt (z. B. nach dem Aufstieg bei voller Fahrt), schneller aufholen
      if (Math.hypot(tx - S.followX, tz - S.followZ) > 40) k = Math.min(1, dt * 14);
      S.followX += (tx - S.followX) * k; S.followZ += (tz - S.followZ) * k;

      if (S.phase === 'rise') {
        S.yBase += (0 - S.yBase) * Math.min(1, dt / RISE_TIME * 1.4);
        if (S.t >= RISE_TIME) { S.phase = 'active'; S.t = 0; ev.roar = true; }
      } else if (S.phase === 'active') {
        S.yBase += (0 - S.yBase) * Math.min(1, dt * 4);
        // Ziel: nächster lebender Polizist, danach ausrichten
        const target = nearestCop(cops, S.followX, S.followZ);
        if (target) S.aimYaw = Math.atan2(target.x - S.followX, target.z - S.followZ);
        // Strahl takten
        S.fireTimer -= dt;
        if (S.fireTimer <= 0 && S.beamT <= 0) {
          S.fireTimer = FIRE_INT; S.beamT = BEAM_TIME; ev.fired = true;
          const dx = Math.sin(S.aimYaw), dz = Math.cos(S.aimYaw);
          for (const c of cops) {
            if (c.dead) continue;
            const rx = c.x - S.followX, rz = c.z - S.followZ;
            const along = rx * dx + rz * dz, perp = Math.abs(rx * dz - rz * dx);
            if (along > -4 && along < RANGE && perp < HALFWIDTH) destroy(c);
          }
        }
        if (S.t >= ACTIVE_TIME) { S.phase = 'sink'; S.t = 0; }
      } else if (S.phase === 'sink') {
        S.yBase += (-RISE_DEPTH - S.yBase) * Math.min(1, dt / SINK_TIME * 1.4);
        if (S.t >= SINK_TIME) { S.on = false; group.visible = false; ev.sank = true; }
      }

      if (S.beamT > 0) S.beamT = Math.max(0, S.beamT - dt);
      // Ausrichtung weich nachführen
      let d = S.aimYaw - group.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      group.rotation.y += d * Math.min(1, dt * 3);
      group.position.set(S.followX, S.yBase, S.followZ);
      return ev;
    },
    render(t) {
      if (!group.visible) return;
      const breathe = 1 + Math.sin(t * 2.2) * 0.04;
      torso.scale.set(1, breathe, 1);
      head.rotation.x = Math.sin(t * 1.6) * 0.06 - (S.beamT > 0 ? 0.12 : 0);
      jaw.rotation.x = S.beamT > 0 ? 0.6 : 0.08 + Math.sin(t * 1.3) * 0.04;     // Maul auf beim Feuern
      // Schwanz wedeln (jede Folge-Segment etwas mehr)
      let i = 0; for (const seg of tailSegs) { seg.rotation.y = Math.sin(t * 1.4 - i * 0.5) * 0.12; i++; }
      // Rückenstacheln glühen im aktiven Zustand, hell beim Feuern
      const glow = S.phase === 'active' ? (S.beamT > 0 ? 1 : 0.45 + Math.sin(t * 6) * 0.2) : 0.0;
      for (const sp of spikes) sp.scale.setScalar(0.6 + glow * 0.7);
      M.charge.opacity = glow;  M.charge.transparent = true;
      M.eye.color.setHex(S.beamT > 0 ? 0xffffff : 0x9af0ff);
      // Strahl
      const on = S.beamT > 0;
      beamPivot.visible = on;
      if (on) {
        const f = S.beamT / BEAM_TIME;                         // 1 -> 0
        beam.scale.x = 1 + (1 - f) * 0.3; beam.scale.y = 1 + (1 - f) * 0.3;
        M.beam.opacity = 0.5 + f * 0.45;
        muzzle.scale.setScalar(0.7 + Math.sin(t * 40) * 0.15 + (1 - f) * 0.5);
      }
    },
    clear() { S.on = false; group.visible = false; beamPivot.visible = false; },
  };
}
