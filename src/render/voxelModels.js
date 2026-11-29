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
// Wrack-Material: verkohlt
export const charred = new THREE.MeshLambertMaterial({ color: 0x3a3532 });

const geoCache = new WeakMap();   // gleiche Fahrzeugtypen teilen sich die Geometrie

export function buildVehicleMesh(type, { xrayOutline = true } = {}) {
  type = type.__mesh ?? type.__base ?? type;   // lackiert → eigenes Modell, getunt → Modell des Originals
  const p = type.palette;
  let geos = geoCache.get(type);
  if (!geos) {
    const [ww, wh, wd] = type.wheels.size;
    geos = {
      body: mergeGeometries(type.model.map(([x, y, z, w, h, d, c]) => box(x, y, z, w, h, d, p[c]))),
      wheel: mergeGeometries([
        box(0, -wh / 2, 0, ww, wh, wd, p.tire),
        box(0, -wh / 4, 0, ww + 0.1, wh / 2, wd / 2, p.rim),
      ]),
    };
    geoCache.set(type, geos);
  }
  const body = new THREE.Mesh(geos.body, material);
  body.castShadow = true;
  body.renderOrder = 2;
  if (xrayOutline) {
    const ghost = new THREE.Mesh(geos.body, xray);
    ghost.renderOrder = 1;
    body.add(ghost);
  }

  const group = new THREE.Group();
  group.add(body);

  // Blaulicht-Balken: zwei Lampen mit eigenem Material (blinken abwechselnd)
  let sirens = null;
  if (type.siren) {
    const [x, y, z, w, h, d] = type.siren;
    const red = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    const blue = new THREE.MeshBasicMaterial({ color: 0x2a6bff });
    const geo = new THREE.BoxGeometry(w * UNIT, h * UNIT, d * UNIT);
    const l = new THREE.Mesh(geo, red), r = new THREE.Mesh(geo, blue);
    l.position.set((x + w / 2) * UNIT, (y + h / 2) * UNIT, z * UNIT);
    r.position.set((x - w / 2) * UNIT, (y + h / 2) * UNIT, z * UNIT);
    body.add(l, r);
    sirens = { red, blue, phase: Math.random() * 10, on: true };
  }

  const wh = type.wheels.size[1];
  const wheelGeo = geos.wheel;
  const wheels = type.wheels.positions.map(([x, z, scale = 1]) => {
    const pivot = new THREE.Group();                 // lenkt (Drehung um y)
    pivot.position.set(x * UNIT, (wh / 2) * scale * UNIT, z * UNIT);
    pivot.scale.setScalar(scale);
    const wheel = new THREE.Mesh(wheelGeo, material); // rollt (Drehung um x)
    wheel.castShadow = true;
    wheel.renderOrder = 2;
    pivot.add(wheel);
    group.add(pivot);
    return { pivot, wheel, front: z > 0 };
  });

  return { group, body, wheels, sirens };
}

// Darstellung an den Fahrzeug-Zustand anpassen
export function syncVehicleMesh(mesh, v, alpha) {
  const x = v.prevX + (v.x - v.prevX) * alpha;
  const z = v.prevZ + (v.z - v.prevZ) * alpha;
  const yaw = v.prevYaw + (v.yaw - v.prevYaw) * alpha;
  mesh.group.position.set(x, v.sink ? -v.sink : v.wade ? -0.35 : 0, z);   // im Wasser etwas eingetaucht
  mesh.group.rotation.y = yaw;

  // Neigen: in Kurven nach außen, beim Bremsen nach vorne
  const speedFrac = Math.min(1, Math.abs(v.speed) / v.type.vMax);
  mesh.body.rotation.z = -v.steer * speedFrac * 0.07;
  mesh.body.rotation.x = v.brake && v.speed > 2 ? 0.04 : 0;
  if (v.type.hover) mesh.body.position.y = 0.5 + Math.sin(performance.now() / 300) * 0.15;   // Ufo schwebt

  for (const w of mesh.wheels) {
    if (w.front) w.pivot.rotation.y = -v.steer * 0.45;
    w.wheel.rotation.x = v.wheelSpin;
  }

  if (mesh.sirens) {
    const s = mesh.sirens;
    const on = s.on && Math.floor(performance.now() / 180 + s.phase) % 2 === 0;
    s.red.color.setHex(!s.on ? 0x333333 : on ? 0xff2a2a : 0x5a1010);
    s.blue.color.setHex(!s.on ? 0x333333 : on ? 0x10204a : 0x2a6bff);
  }
}

// Wrack: verkohlt, Blaulicht aus
export function wreckVehicleMesh(mesh) {
  mesh.body.material = charred;
  for (const w of mesh.wheels) w.wheel.material = charred;
  if (mesh.sirens) mesh.sirens.on = false;
}

export function disposeVehicleMesh(mesh) {
  mesh.group.removeFromParent();
  if (mesh.sirens) { mesh.sirens.red.dispose(); mesh.sirens.blue.dispose(); }
}
