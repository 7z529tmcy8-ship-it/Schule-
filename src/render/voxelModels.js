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

// Materialien je Teil-Art (Farben kommen weiter aus den Vertex-Farben, daher teilen sich alle Autos dieselben):
// Lack glänzt, Scheiben spiegeln das Sonnenlicht, Gummi/Kunststoff bleiben matt, Lichter leuchten selbst.
const material = new THREE.MeshLambertMaterial({ vertexColors: true });                     // matt
const paint = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x4a4a4a });
const glass = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 120, specular: 0xb0b8c4 });
const chrome = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x9aa0a8 });
const lamp = new THREE.MeshBasicMaterial({ vertexColors: true });                            // Scheinwerfer, Leuchtteile
const REAR_DIM = 0.55;                                                                       // Rücklicht ohne Bremsen
const GROUP = { glass: 1, rim: 2, chrome: 2, light: 3, glow: 3, neon: 3, rear: 4,
  tire: 0, under: 0, trim: 0, bumper: 0, frame: 0, track: 0, seat: 0, plate: 0, scoop: 0, pillar: 0, bar: 0, engine: 2 };
const groupOf = key => GROUP[key] ?? 5;                                                      // 5 = Lack

// "Röntgenblick": Steht das Auto hinter einem Haus, wird dort ein dunkler Umriss gezeichnet
// (GreaterDepth = nur wo schon etwas Näheres davor liegt).
// Reihenfolge: Welt (0) → Umriss (1) → Auto selbst (2). So verdeckt sich das Auto nicht selbst.
const xray = new THREE.MeshBasicMaterial({ color: 0x2b3346, depthFunc: THREE.GreaterDepth, depthWrite: false });

// Baut aus der Quader-Liste ein Fahrzeug:
// group (dreht mit yaw) → body (neigt sich in Kurven) + Räder (vordere lenken)
// Wrack-Material: verkohlt
export const charred = new THREE.MeshLambertMaterial({ color: 0x3a3532 });

const geoCache = new WeakMap();   // gleiche Fahrzeugtypen teilen sich die Geometrie

// Rundes Rad (Achse = x): Reifen mit Profilkanten, Felge mit Speichen, damit man das Drehen sieht
function cyl(r, w, color, segs = 14) {
  const g = new THREE.CylinderGeometry(r, r, w, segs, 1);
  g.rotateZ(Math.PI / 2);
  const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g.toNonIndexed();
}
const plain = g => g.index ? g.toNonIndexed() : g;
function wheelGeometry(ww, wh, p) {
  const r = wh / 2 * UNIT, w = ww * UNIT;
  const rimC = new THREE.Color(p.rim), dark = rimC.clone().multiplyScalar(0.55).getHex();
  const tire = mergeGeometries([cyl(r, w, p.tire), cyl(r * 0.86, w + 0.02, 0x15151a)]);   // Flanke etwas dunkler
  const spokes = [];
  for (let a = 0; a < 3; a++) {
    const g = plain(box(0, -0.12 / UNIT / 2, 0, ww + 0.16, 0.12 / UNIT, wh * 0.56, dark));
    g.rotateX(a * Math.PI / 3);
    spokes.push(g);
  }
  const rim = mergeGeometries([cyl(r * 0.6, w + 0.04, p.rim, 12), ...spokes, cyl(r * 0.16, w + 0.1, p.rim, 8)]);
  return mergeGeometries([tire, rim], true);   // Gruppe 0 = Gummi (matt), 1 = Felge (glänzt)
}

// Leuchtfleck unter dem Auto (Neon-Unterbodenbeleuchtung)
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return (glowTex = new THREE.CanvasTexture(c));
}

export function buildVehicleMesh(type, { xrayOutline = true } = {}) {
  type = type.__mesh ?? type.__base ?? type;   // lackiert → eigenes Modell, getunt → Modell des Originals
  const p = type.palette;
  let geos = geoCache.get(type);
  if (!geos) {
    const [ww, wh] = type.wheels.size;
    // Quader nach Material-Art sortieren und als Gruppen zusammenfügen (ein Mesh, wenige Draw-Calls)
    const parts = [[], [], [], [], [], []];
    for (const [x, y, z, w, h, d, c] of type.model) parts[groupOf(c)].push(plain(box(x, y, z, w, h, d, p[c])));
    const used = parts.map((list, i) => [i, list]).filter(([, list]) => list.length);
    geos = {
      body: mergeGeometries(used.map(([, list]) => mergeGeometries(list)), true),
      slots: used.map(([i]) => i),
      wheel: wheelGeometry(ww, wh, p),
    };
    geoCache.set(type, geos);
  }
  const rear = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(REAR_DIM, REAR_DIM, REAR_DIM) });
  const bySlot = [material, glass, chrome, lamp, rear, paint];
  const mats = geos.slots.map(i => bySlot[i]);
  const body = new THREE.Mesh(geos.body, mats);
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
    const wheel = new THREE.Mesh(wheelGeo, [material, chrome]); // rollt (Drehung um x)
    wheel.castShadow = true;
    wheel.renderOrder = 2;
    pivot.add(wheel);
    group.add(pivot);
    return { pivot, wheel, front: z > 0 };
  });

  // Neon-Unterbodenbeleuchtung: weicher Lichtfleck auf dem Boden
  let underglow = null;
  if (type.underglow) {
    const [gw, gl] = type.underglow.size;
    underglow = new THREE.Mesh(new THREE.PlaneGeometry(gw * UNIT, gl * UNIT),
      new THREE.MeshBasicMaterial({ map: glowTexture(), color: type.underglow.color, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false }));
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.04;
    group.add(underglow);
  }

  return { group, body, wheels, sirens, rear, underglow, mats };
}

// Darstellung an den Fahrzeug-Zustand anpassen
export function syncVehicleMesh(mesh, v, alpha) {
  const x = v.prevX + (v.x - v.prevX) * alpha;
  const z = v.prevZ + (v.z - v.prevZ) * alpha;
  const yaw = v.prevYaw + (v.yaw - v.prevYaw) * alpha;
  mesh.group.position.set(x, v.wade ? -0.35 : 0, z);   // im Wasser etwas eingetaucht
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

  // Bremslicht: Rückleuchten werden beim Bremsen hell
  if (mesh.rear) mesh.rear.color.setScalar(v.brake && !v.dead ? 1 : REAR_DIM);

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
  if (mesh.underglow) mesh.underglow.visible = false;
}

export function disposeVehicleMesh(mesh) {
  mesh.group.removeFromParent();
  if (mesh.sirens) { mesh.sirens.red.dispose(); mesh.sirens.blue.dispose(); }
  mesh.rear?.dispose();
  if (mesh.underglow) { mesh.underglow.geometry.dispose(); mesh.underglow.material.dispose(); }
}
