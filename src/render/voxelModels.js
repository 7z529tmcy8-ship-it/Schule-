import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

export const UNIT = 0.25;   // 1 Klötzchen = 0,25 m

// Einen Quader mit Vertex-Farbe erzeugen
function box(x, y, z, w, h, d, color) {
  const g = new THREE.BoxGeometry(w * UNIT, h * UNIT, d * UNIT);
  g.translate(x * UNIT, (y + h / 2) * UNIT, z * UNIT);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

const material = new THREE.MeshLambertMaterial({ vertexColors: true });

// "Röntgenblick": Steht das Auto hinter einem Haus, wird dort ein dunkler Umriss gezeichnet
// (GreaterDepth = nur wo schon etwas Näheres davor liegt).
// Reihenfolge: Welt (0) → Umriss (1) → Auto selbst (2). So verdeckt sich das Auto nicht selbst.
const xray = new THREE.MeshBasicMaterial({ color: 0x2b3346, depthFunc: THREE.GreaterDepth, depthWrite: false });

// Baut aus der Quader-Liste ein Fahrzeug:
// group (dreht mit yaw) → body (neigt sich in Kurven) + Räder (vordere lenken)
export function buildVehicleMesh(type) {
  const p = type.palette;
  const bodyGeo = mergeGeometries(type.model.map(([x, y, z, w, h, d, c]) => box(x, y, z, w, h, d, p[c])));
  const body = new THREE.Mesh(bodyGeo, material);
  body.castShadow = true;
  body.renderOrder = 2;
  const ghost = new THREE.Mesh(bodyGeo, xray);
  ghost.renderOrder = 1;
  body.add(ghost);

  const group = new THREE.Group();
  group.add(body);

  const [ww, wh, wd] = type.wheels.size;
  const wheelGeo = mergeGeometries([
    box(0, -wh / 2, 0, ww, wh, wd, p.tire),
    box(0, -wh / 4, 0, ww + 0.1, wh / 2, wd / 2, p.rim),
  ]);
  const wheels = type.wheels.positions.map(([x, z]) => {
    const pivot = new THREE.Group();                 // lenkt (Drehung um y)
    pivot.position.set(x * UNIT, (wh / 2) * UNIT, z * UNIT);
    const wheel = new THREE.Mesh(wheelGeo, material); // rollt (Drehung um x)
    wheel.castShadow = true;
    wheel.renderOrder = 2;
    pivot.add(wheel);
    group.add(pivot);
    return { pivot, wheel, front: z > 0 };
  });

  return { group, body, wheels };
}

// Darstellung an den Fahrzeug-Zustand anpassen
export function syncVehicleMesh(mesh, v, alpha) {
  const x = v.prevX + (v.x - v.prevX) * alpha;
  const z = v.prevZ + (v.z - v.prevZ) * alpha;
  const yaw = v.prevYaw + (v.yaw - v.prevYaw) * alpha;
  mesh.group.position.set(x, 0, z);
  mesh.group.rotation.y = yaw;

  // Neigen: in Kurven nach außen, beim Bremsen nach vorne
  const speedFrac = Math.min(1, Math.abs(v.speed) / v.type.vMax);
  mesh.body.rotation.z = -v.steer * speedFrac * 0.07;
  mesh.body.rotation.x = v.brake && v.speed > 2 ? 0.04 : 0;

  for (const w of mesh.wheels) {
    if (w.front) w.pivot.rotation.y = -v.steer * 0.45;
    w.wheel.rotation.x = v.wheelSpin;
  }
}
