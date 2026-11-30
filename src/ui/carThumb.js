// Kleine Vorschaubilder für die Shop-Kacheln: Autos und Kisten (dasselbe 3D-Modell wie beim Öffnen).
// Ein einziger, unsichtbarer Renderer zeichnet jedes Motiv einmal schräg von vorne; das Bild wird zwischengespeichert.
import * as THREE from 'three';
import { buildVehicleMesh } from '../render/voxelModels.js';
import { makeCrate, crateMaterials } from './boxShow.js';

const cache = new Map();
let r = null;

function setup() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(256, 160, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x4a4030, 1.3));
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.2);
  sun.position.set(4, 8, 6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(26, 256 / 160, 0.1, 100);
  r = { renderer, scene, camera };
}

// Zeichnet ein Objekt so, dass es das Bild gut füllt, und gibt die Bild-URL zurück
function snap(obj, fill = 0.62, lift = 0.42) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z) * fill;
  const dist = radius / Math.tan(13 * Math.PI / 180);
  r.camera.position.set(center.x + dist * 0.62, center.y + dist * lift, center.z + dist * 0.66);
  r.camera.lookAt(center);
  r.scene.add(obj);
  r.renderer.render(r.scene, r.camera);
  r.scene.remove(obj);
  return r.renderer.domElement.toDataURL('image/png');
}

// Kiste: kind = 'wood' | 'gold' | 'legend'; mehrere Kisten (n) als kleiner Stapel
export function crateThumb(kind, n = 1) {
  const key = `crate:${kind}:${n}`;
  if (cache.has(key)) return cache.get(key);
  if (!r) setup();
  const mats = crateMaterials(kind, kind === 'legend' ? 0xffb627 : kind === 'gold' ? 0xfff0a0 : 0x9fd8ff);
  const group = new THREE.Group();
  const spots = n === 1 ? [[0, 0, 0, 0]] : [[-1.7, 0, 0.4, 0.25], [1.7, 0, 0.4, -0.2], [0, 2.6, -0.2, 0.1]];
  for (const [x, y, z, ry] of spots.slice(0, Math.max(1, n))) {
    const c = makeCrate(mats).crate;
    c.position.set(x, y, z); c.rotation.y = ry;
    group.add(c);
  }
  const url = snap(group, n === 1 ? 0.95 : 0.85, 0.36);
  for (const m of Object.values(mats)) m.dispose();
  group.traverse(o => o.geometry?.dispose());
  cache.set(key, url);
  return url;
}

// type: Fahrzeugtyp, paint: optionale Lackfarbe (überschreibt "body")
export function carThumb(type, paint = null, key = type.name + ':' + (paint ?? ''), colors = null) {
  if (cache.has(key)) return cache.get(key);
  if (!r) setup();
  const t = colors ? Object.assign(Object.create(type), { palette: { ...type.palette, ...colors } })
    : paint ? Object.assign(Object.create(type), { palette: { ...type.palette, body: paint } }) : type;
  const mesh = buildVehicleMesh(t, { xrayOutline: false });
  // Größe nur aus Karosserie und Rädern (der weiche Bodenschatten ist größer als das Auto)
  mesh.group.updateMatrixWorld(true);
  const box = new THREE.Box3().expandByObject(mesh.body);
  for (const w of mesh.wheels) box.expandByObject(w.pivot);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z) * 0.62;
  const dist = radius / Math.tan(13 * Math.PI / 180);
  r.camera.position.set(center.x + dist * 0.62, center.y + dist * 0.42, center.z + dist * 0.66);
  r.camera.lookAt(center);
  r.scene.add(mesh.group);
  r.renderer.render(r.scene, r.camera);
  const url = r.renderer.domElement.toDataURL('image/png');
  r.scene.remove(mesh.group);
  mesh.rear?.dispose();
  cache.set(key, url);
  return url;
}
