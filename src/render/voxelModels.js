import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

export const UNIT = 0.25;   // 1 Klötzchen = 0,25 m

const plain = g => g.index ? g.toNonIndexed() : g;

// Einen Quader mit Vertex-Farbe erzeugen. Unterkante etwas dunkler, Oberkante etwas heller:
// das wirkt wie weiches Umgebungslicht und gibt den Klötzchen mehr Tiefe.
function box(x, y, z, w, h, d, color, shade = true, rx = 0) {
  const g = new THREE.BoxGeometry(w * UNIT, h * UNIT, d * UNIT);
  if (rx) g.rotateX(rx);                                   // schräges Teil (gekippt um die Querachse)
  g.translate(x * UNIT, (y + h / 2) * UNIT, z * UNIT);
  const c = new THREE.Color(color);
  const pos = g.attributes.position, n = pos.count;
  const col = new Float32Array(n * 3), yMid = (y + h / 2) * UNIT;
  for (let i = 0; i < n; i++) {
    const k = !shade ? 1 : pos.getY(i) < yMid ? (h > 0.6 ? 0.8 : 0.9) : 1.05;
    col[i * 3] = Math.min(1, c.r * k); col[i * 3 + 1] = Math.min(1, c.g * k); col[i * 3 + 2] = Math.min(1, c.b * k);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Lichtreflex auf einer Scheibe: schräger heller Streifen knapp vor der Glasfläche
function glassGlint([x, y, z, w, h, d], color) {
  const thin = Math.min(w, h, d), hi = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.5).getHex();
  const out = [];
  if (thin === d) {          // Front- oder Heckscheibe
    const zz = z + Math.sign(z || 1) * (d / 2 + 0.03);
    out.push(box(x - w * 0.18, y + h * 0.1, zz, w * 0.14, h * 0.8, 0.04, hi, false), box(x + w * 0.02, y + h * 0.25, zz, w * 0.06, h * 0.6, 0.04, hi, false));
  } else if (thin === w) {   // Seitenscheibe
    const xx = x + Math.sign(x || 1) * (w / 2 + 0.03);
    out.push(box(xx, y + h * 0.1, z + d * 0.15, 0.04, h * 0.8, d * 0.12, hi, false));
  } else {                   // Glaskuppel / Dachfenster
    out.push(box(x - w * 0.2, y + h + 0.03, z, w * 0.15, 0.04, d * 0.7, hi, false));
  }
  return out;
}

// Materialien je Teil-Art (Farben kommen weiter aus den Vertex-Farben, daher teilen sich alle Autos dieselben):
// Lack glänzt, Scheiben spiegeln das Sonnenlicht, Gummi/Kunststoff bleiben matt, Lichter leuchten selbst.
const material = new THREE.MeshLambertMaterial({ vertexColors: true });                     // matt
const paint = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x4a4a4a });
const glass = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 120, specular: 0xb0b8c4 });
const chrome = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x9aa0a8 });
const lamp = new THREE.MeshBasicMaterial({ vertexColors: true });                            // Scheinwerfer, Leuchtteile
const REAR_DIM = 0.55;                                                                       // Rücklicht ohne Bremsen
const GROUP = { shade: 0, flare: 0, rivet: 0, num: 0, track: 0, cleat: 0, sprocket: 0, canvas: 0, canvas2: 0, strap: 0, pane2: 1, gold: 2, neon2: 3, lens: 1, matt: 0, clad: 0, skin2: 0, pane: 1, carbon: 0, intake: 0, badge: 2, frame: 0, display2: 3, grille: 0, shut: 0, mask: 0, bellows: 0, skirt: 0, door: 1, display: 3, drl: 3, blink: 3, glass: 1, rim: 2, chrome: 2, light: 3, glow: 3, neon: 3, rear: 4,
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

function wheelGeometry(ww, wh, p, spokeCount = 3, slick = false) {
  const r = wh / 2 * UNIT, w = ww * UNIT;
  const rimC = new THREE.Color(p.rim), dark = rimC.clone().multiplyScalar(0.55).getHex();
  const treads = [];                                                                       // Profilblöcke rundum
  const tc = new THREE.Color(p.tire).multiplyScalar(1.25).getHex();
  for (let i = 0; i < (slick ? 0 : 12); i++) {
    const g = plain(box(0, (wh / 2) - 0.12, 0, ww * 0.92, 0.24, Math.max(0.35, wh * 0.16), tc, false));
    g.rotateX(i * Math.PI / 6);
    treads.push(g);
  }
  const tire = mergeGeometries([cyl(slick ? r : r * 0.97, w, p.tire), cyl(r * 0.86, w + 0.02, 0x15151a), ...treads]);   // Flanke dunkler
  const spokes = [];
  const thin = spokeCount > 3 ? 0.06 : 0.12;                 // viele Speichen = feiner
  for (let a = 0; a < spokeCount; a++) {
    const g = plain(box(0, -thin / UNIT / 2, 0, ww + 0.16, thin / UNIT, wh * (slick ? 0.7 : 0.56), spokeCount > 3 ? p.rim : dark));
    g.rotateX(a * Math.PI / spokeCount);
    spokes.push(g);
  }
  const rimR = slick ? 0.74 : 0.6;                           // Straßenreifen: große Felge, flache Flanke
  const rim = mergeGeometries([cyl(r * rimR, w + 0.04, spokeCount > 3 ? rimC.clone().multiplyScalar(0.72).getHex() : p.rim, 14), ...spokes, cyl(r * 0.16, w + 0.1, p.rim, 8)]);   // feine Speichen: hell auf etwas dunklerem Grund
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

const blobGeo = new THREE.PlaneGeometry(1, 1);
const blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false });
let blobReady = false;

// Rotor-Leuchtscheibe (Drohnenmodus): additive blaue Ringfläche + feste Rotorblätter
const rotorRingMat = new THREE.MeshBasicMaterial({ color: 0x3aa0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
let rotorBladeGeo = null, rotorRingGeo = null;
function rotorGeos() {
  if (!rotorBladeGeo) {
    rotorBladeGeo = mergeGeometries([
      plain(box(0, 0, 0, 0.6, 0.5, 0.6, 0x15171c, false)),
      plain(box(0, 0.12, 0, 5.4, 0.12, 0.7, 0x20242e, false)),
      plain(box(0, 0.12, 0, 0.7, 0.12, 5.4, 0x20242e, false)),
      plain(box(2.4, 0.16, 0, 0.5, 0.1, 0.9, 0x3aa0ff, false)), plain(box(-2.4, 0.16, 0, 0.5, 0.1, 0.9, 0x3aa0ff, false)),
      plain(box(0, 0.16, 2.4, 0.9, 0.1, 0.5, 0x3aa0ff, false)), plain(box(0, 0.16, -2.4, 0.9, 0.1, 0.5, 0x3aa0ff, false)),
    ]);
    rotorRingGeo = new THREE.RingGeometry(2.2 * UNIT, 3.0 * UNIT, 28);
  }
  return [rotorBladeGeo, rotorRingGeo];
}

export function buildVehicleMesh(type, { xrayOutline = true } = {}) {
  if (!blobReady) { blobMat.map = glowTexture(); blobMat.needsUpdate = true; blobReady = true; }
  type = type.__mesh ?? type.__base ?? type;   // lackiert → eigenes Modell, getunt → Modell des Originals
  const p = type.palette;
  let geos = geoCache.get(type);
  if (!geos) {
    const [ww, wh] = type.wheels.size;
    // Quader nach Material-Art sortieren und als Gruppen zusammenfügen (ein Mesh, wenige Draw-Calls)
    const merge = model => {
      const parts = [[], [], [], [], [], []];
      for (const [x, y, z, w, h, d, c, rx = 0] of model) {
        parts[groupOf(c)].push(plain(box(x, y, z, w, h, d, p[c], groupOf(c) !== 3 && groupOf(c) !== 4 && !['skin', 'pane', 'pane2', 'clad', 'matt', 'tone'].includes(c), rx)));   // Scheiben-Karosserie: ohne Verlauf, sonst Streifen
        if (c === 'glass' && Math.min(w, h, d) < 0.5) parts[1].push(...glassGlint([x, y, z, w, h, d], p.glass).map(plain));
      }
      const used = parts.map((list, i) => [i, list]).filter(([, list]) => list.length);
      return { geo: mergeGeometries(used.map(([, list]) => mergeGeometries(list)), true), slots: used.map(([i]) => i) };
    };
    // Gelenkfahrzeug: alles hinter dem Gelenk wird ein eigener Teil, der in Kurven abknickt
    const J = type.articulated?.joint;
    const front = merge(J == null ? type.model : type.model.filter(m => m[2] >= J));
    const back = J == null ? null : merge(type.model.filter(m => m[2] < J));
    geos = {
      body: front.geo, slots: front.slots, trailer: back,
      wheel: wheelGeometry(ww, wh, p, type.wheels.spokes, type.wheels.slick),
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
  if (type.meshScale) group.scale.setScalar(type.meshScale);   // z. B. Maibax: insgesamt etwas größer

  // hinterer Wagen am Gelenk (Kind der Karosserie, damit er mitneigt)
  let trailer = null, trailerMesh = null;
  if (geos.trailer) {
    trailer = new THREE.Group();
    trailer.position.z = type.articulated.joint * UNIT;
    trailerMesh = new THREE.Mesh(geos.trailer.geo, geos.trailer.slots.map(i => bySlot[i]));
    trailerMesh.position.z = -type.articulated.joint * UNIT;
    trailerMesh.castShadow = true; trailerMesh.renderOrder = 2;
    if (xrayOutline) { const g = new THREE.Mesh(geos.trailer.geo, xray); g.renderOrder = 1; trailerMesh.add(g); }
    trailer.add(trailerMesh);
    body.add(trailer);
  }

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
  const J = type.articulated?.joint;
  // 4. Wert je Rad (optional): Lenkanteil (1 = lenkt voll, negativ = lenkt gegen, z. B. hintere Achsen beim Sechsrad)
  const wheels = type.wheels.positions.map(([x, z, scale = 1, steerK]) => {
    const pivot = new THREE.Group();                 // lenkt (Drehung um y)
    const onTrailer = trailer && z < J;
    pivot.position.set(x * UNIT, (wh / 2) * scale * UNIT, (onTrailer ? z - J : z) * UNIT);
    pivot.scale.setScalar(scale);
    const wheel = new THREE.Mesh(wheelGeo, [material, chrome]); // rollt (Drehung um x)
    wheel.castShadow = true;
    wheel.renderOrder = 2;
    pivot.add(wheel);
    (onTrailer ? trailer : group).add(pivot);
    return { pivot, wheel, steerK: steerK ?? (z > (type.wheels.steerFrom ?? 0) ? 1 : 0) };
  });

  // Weicher Kontaktschatten unter dem Auto (macht es "schwerer" und verbindet es mit dem Boden)
  let blobRef = null;
  if (!type.hover) {
    let ex = 0, ez = 0;
    for (const [x, , z, w, , d] of type.model) { ex = Math.max(ex, Math.abs(x) + w / 2); ez = Math.max(ez, Math.abs(z) + d / 2); }
    const blob = new THREE.Mesh(blobGeo, blobMat); blobRef = blob;
    blob.scale.set(ex * 2.5 * UNIT, ez * 2.3 * UNIT, 1);
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.025;
    blob.renderOrder = 1;
    group.add(blob);
  }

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

  // Flug-/Drohnenmodus: vier Rotoren an Auslegern (anfangs unsichtbar), erscheinen beim Abheben
  let rotors = null;
  if (type.canFly) {
    const [bladeGeo, ringGeo] = rotorGeos();
    rotors = [];
    const ax = type.rotorArms?.x ?? 4.0, az = type.rotorArms?.z ?? 5.3, ay = type.rotorArms?.y ?? 4.4;
    for (const [rx, rz] of [[ax, az], [-ax, az], [ax, -az], [-ax, -az]]) {
      const pivot = new THREE.Group();
      pivot.position.set(rx * UNIT, ay * UNIT, rz * UNIT);
      const arm = new THREE.Mesh(plain(box(0, -0.6, 0, 0.6, 1.4, 0.6, p.carbon ?? 0x16181c, false)), material);
      const blades = new THREE.Mesh(bladeGeo, material); blades.castShadow = false;
      const ring = new THREE.Mesh(ringGeo, rotorRingMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2 * UNIT;
      pivot.add(arm, blades, ring);
      pivot.visible = false; pivot.scale.setScalar(0.001);
      group.add(pivot);
      rotors.push({ pivot, blades });
    }
  }

  return { group, body, wheels, sirens, rear, underglow, mats, trailer, trailerMesh, rotors, blob: blobRef };
}

// Darstellung an den Fahrzeug-Zustand anpassen
export function syncVehicleMesh(mesh, v, alpha) {
  const x = v.prevX + (v.x - v.prevX) * alpha;
  const z = v.prevZ + (v.z - v.prevZ) * alpha;
  const yaw = v.prevYaw + (v.yaw - v.prevYaw) * alpha;
  mesh.group.position.set(x, v.wade ? -0.35 : 0, z);   // im Wasser etwas eingetaucht
  mesh.group.rotation.y = yaw;

  // Flugmodus (Drohne): abheben, schweben, Räder ausblenden, Rotoren zeigen und drehen
  if (v.flyT != null && mesh.rotors) {
    const f = v.flyT;
    mesh.group.position.y = (v.flyH || 0) + (f > 0.02 ? Math.sin(performance.now() / 320) * 0.14 * f : 0);
    if (mesh.blob) { mesh.blob.visible = f < 0.9; }
    for (const w of mesh.wheels) { w.pivot.visible = f < 0.98; w.pivot.scale.setScalar(Math.max(0.001, 1 - f)); }
    const spin = performance.now() / 1000 * 46;
    for (const r of mesh.rotors) { r.pivot.visible = f > 0.02; r.pivot.scale.setScalar(Math.max(0.001, f)); r.blades.rotation.y = spin; }
  }

  // Neigen: in Kurven nach außen, beim Bremsen nach vorne
  const speedFrac = Math.min(1, Math.abs(v.speed) / v.type.vMax);
  mesh.body.rotation.z = -v.steer * speedFrac * 0.07;
  mesh.body.rotation.x = v.brake && v.speed > 2 ? 0.04 : 0;
  if (v.type.hover) mesh.body.position.y = 0.5 + Math.sin(performance.now() / 300) * 0.15;   // Ufo schwebt
  if (v.sinkT != null) {                                    // im Eis eingebrochen: kippt nach vorne und versinkt
    const k = Math.min(1, v.sinkT / 2.2);
    mesh.group.position.y = -k * 3.4;
    mesh.body.rotation.x = 0.4 * k; mesh.body.rotation.z = 0.15 * k;
  }
  if (v.onBridge) {                                         // Hängebrücke schwankt unter dem Auto
    const t = performance.now() / 1000, k = 0.4 + speedFrac;
    mesh.body.rotation.z += Math.sin(t * 6.5) * 0.05 * k;
    mesh.group.position.y += Math.sin(t * 6.5 + 1.1) * 0.07 * k;
  }
  if (v.type.hydraulic) {                                   // Lowrider: Hydraulik lässt ihn hüpfen und wippen
    const t = performance.now() / 1000, k = 0.35 + 0.65 * speedFrac;
    mesh.body.position.y = Math.abs(Math.sin(t * 5)) * 0.28 * k;
    mesh.body.rotation.x += Math.sin(t * 5 + 1.2) * 0.07 * k;
  }

  if (v.jumpH) {                                           // Stunt-Sprung: Auto steigt, dreht sich (Spin) und hebt die Nase
    mesh.group.position.y += v.jumpH;
    mesh.group.rotation.y = yaw + (v.jumpSpin || 0);       // ganzes Auto dreht sich (Karosserie + Räder zusammen, sonst lösen sich die Reifen)
    mesh.body.rotation.x = -0.16;                          // Nase hebt sich beim Absprung
  }

  if (mesh.trailer) {                                       // Gelenk: hinterer Wagen knickt in Kurven ab (weich nachgeführt)
    const want = v.steer * speedFrac * 0.42 * Math.sign(v.speed || 1);
    mesh.trailer.rotation.y += (want - mesh.trailer.rotation.y) * 0.12;
  }
  for (const w of mesh.wheels) {
    if (w.steerK) w.pivot.rotation.y = -v.steer * 0.45 * w.steerK;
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
  if (mesh.trailerMesh) mesh.trailerMesh.material = charred;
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
