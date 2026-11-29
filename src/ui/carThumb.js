// Kleine Vorschaubilder der Autos für die Shop-Kacheln.
// Ein einziger, unsichtbarer Renderer zeichnet jedes Auto einmal schräg von vorne; das Bild wird zwischengespeichert.
import * as THREE from 'three';
import { buildVehicleMesh } from '../render/voxelModels.js';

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

// type: Fahrzeugtyp, paint: optionale Lackfarbe (überschreibt "body")
export function carThumb(type, paint = null, key = type.name + ':' + (paint ?? '')) {
  if (cache.has(key)) return cache.get(key);
  if (!r) setup();
  const t = paint ? Object.assign(Object.create(type), { palette: { ...type.palette, body: paint } }) : type;
  const mesh = buildVehicleMesh(t, { xrayOutline: false });
  // Größe aus dem Modell, damit große und kleine Autos gleich gut ins Bild passen
  const box = new THREE.Box3().setFromObject(mesh.group);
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
