import * as THREE from 'three';
import { CFG } from '../config.js';

const SKY = 0x7ec8e3;

export function createScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CFG.render.maxPixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, CFG.render.fogNear, CFG.render.fogFar);

  // Licht: weiches Himmelslicht + Sonne mit Schatten, die der Kamera folgt
  scene.add(new THREE.HemisphereLight(0xdff3ff, 0x8a7a5c, 1.15));
  const sun = new THREE.DirectionalLight(0xfff2d6, 1.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(CFG.render.shadowSize, CFG.render.shadowSize);
  const s = sun.shadow.camera;
  s.left = -45; s.right = 45; s.top = 45; s.bottom = -45; s.near = 1; s.far = 160;
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  const sunOffset = new THREE.Vector3(-30, 60, 18);

  const camera = new THREE.PerspectiveCamera(CFG.camera.fov, window.innerWidth / window.innerHeight, 1, 400);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  return {
    renderer, scene, camera,
    followSun(x, z) {
      // auf ganze Meter runden → Schatten flimmern nicht
      const rx = Math.round(x), rz = Math.round(z);
      sun.position.set(rx + sunOffset.x, sunOffset.y, rz + sunOffset.z);
      sun.target.position.set(rx, 0, rz);
    },
    render() { renderer.render(scene, camera); },
  };
}
