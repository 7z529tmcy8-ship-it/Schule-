import * as THREE from 'three';

// Charakter zu Fuss (Smashy-Road-Stil): kleiner Block-Mann, der aus dem Auto aussteigt
// und herumlaeuft, um in ein geparktes Auto einzusteigen. Eigene, einfache Lauf-Physik
// (kein Drift, Sprung, Ramm oder Flug). Pseudo-"Fahrzeugtyp" nur fuer Kamera/Anzeige.

export const WALKER_TYPE = {
  name: 'Zu Fuss', walker: true,
  vMax: 7, hp: 1, mass: 1,
  circles: [[0, 0]], circleRadius: 0.55,   // schlanke Kollision: passt durch Luecken, bleibt nicht am Haus haengen
  wheels: { positions: [] },               // keine Reifenspuren zu Fuss (skidmarks liest type.wheels.positions)
  model: [],                               // kein Fahrzeugmodell (manche Anzeigen lesen type.model)
};

const WALK_SPEED = 9.6;     // m/s zu Fuss (flott)
const TURN_RATE = 3.1;      // Lenkgeschwindigkeit zu Fuss

const matFor = (() => {
  const cache = new Map();
  return hex => {
    let m = cache.get(hex);
    if (!m) { m = new THREE.MeshLambertMaterial({ color: hex }); cache.set(hex, m); }
    return m;
  };
})();

// Ein Koerperteil: Quader mit Ankerpunkt an der Oberkante (fuer Dreh-Gelenke wie Hueften/Schultern)
function limb(w, h, d, hex) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matFor(hex));
  m.position.y = -h / 2;      // haengt unter dem Gelenk
  g.add(m);
  return g;
}

// Baut den Lauf-Charakter. Rueckgabe hat dieselben Felder wie ein Fahrzeug-Mesh
// (group, body, wheels) plus eigene Glieder, damit bestehender Code nicht bricht.
export function buildWalkerMesh(skin = 0xf0b892, outfit = 0x2f6bd6, pants = 0x394049) {
  const group = new THREE.Group();
  const body = new THREE.Group();     // neigt sich leicht beim Laufen
  group.add(body);

  // Beine (Gelenk an der Huefte, y = 0.9)
  const hipY = 0.92, legLen = 0.9;
  const legL = limb(0.34, legLen, 0.34, pants); legL.position.set(-0.22, hipY, 0);
  const legR = limb(0.34, legLen, 0.34, pants); legR.position.set(0.22, hipY, 0);
  body.add(legL, legR);

  // Rumpf
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.92, 0.5), matFor(outfit));
  torso.position.y = hipY + 0.46; body.add(torso);

  // Arme (Gelenk an der Schulter)
  const shY = hipY + 0.86;
  const armL = limb(0.24, 0.8, 0.26, outfit); armL.position.set(-0.54, shY, 0);
  const armR = limb(0.24, 0.8, 0.26, outfit); armR.position.set(0.54, shY, 0);
  body.add(armL, armR);

  // Haende
  for (const [arm, sx] of [[armL, -0.54], [armR, 0.54]]) {
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.28), matFor(skin));
    hand.position.set(0, -0.82, 0); arm.add(hand);
  }

  // Kopf + Muetze
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), matFor(skin));
  head.position.y = shY + 0.5; body.add(head);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.62), matFor(outfit));
  cap.position.y = shY + 0.84; body.add(cap);
  const peak = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.26), matFor(outfit));
  peak.position.set(0, shY + 0.78, 0.42); body.add(peak);

  // Schatten-Fleck unter den Fuessen
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; group.add(shadow);

  return { group, body, wheels: [], legL, legR, armL, armR, torso, head };
}

// Lauf-Physik: wie beim Fahren gibt die Figur selbst "Gas" (geht vorwaerts),
// gelenkt wird mit links/rechts, Bremse = stehen bleiben.
export function stepWalker(v, dt, steerInput, brake) {
  v.prevX = v.x; v.prevZ = v.z; v.prevYaw = v.yaw;
  v.wkSpeed ??= 0;
  const target = brake ? 0 : WALK_SPEED;
  v.wkSpeed += (target - v.wkSpeed) * Math.min(1, dt * 9);
  // nur lenken, wenn man sich bewegt (wie im Stand kaum Lenkung)
  v.yaw -= steerInput * TURN_RATE * dt * Math.min(1, v.wkSpeed / 2 + 0.15);
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  v.x += fx * v.wkSpeed * dt;
  v.z += fz * v.wkSpeed * dt;
  v.vx = fx * v.wkSpeed; v.vz = fz * v.wkSpeed;
  v.speed = v.wkSpeed;
  v.walkPhase = (v.walkPhase ?? 0) + v.wkSpeed * dt * 2.3;
}

// Darstellung: Position/Drehung weich interpolieren und Arme/Beine schwingen lassen.
export function syncWalkerMesh(mesh, v, alpha) {
  const x = v.prevX + (v.x - v.prevX) * alpha;
  const z = v.prevZ + (v.z - v.prevZ) * alpha;
  const yaw = v.prevYaw + (v.yaw - v.prevYaw) * alpha;
  mesh.group.position.set(x, 0, z);
  mesh.group.rotation.y = yaw;
  const sw = Math.sin(v.walkPhase || 0);
  const amp = Math.min(1, (v.wkSpeed || 0) / WALK_SPEED);
  mesh.legL.rotation.x = sw * 0.9 * amp;
  mesh.legR.rotation.x = -sw * 0.9 * amp;
  mesh.armL.rotation.x = -sw * 0.7 * amp;
  mesh.armR.rotation.x = sw * 0.7 * amp;
  // leichtes Auf-und-Ab beim Gehen
  mesh.body.position.y = Math.abs(Math.cos(v.walkPhase || 0)) * 0.08 * amp;
}
