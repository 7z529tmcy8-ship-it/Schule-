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
  const hemi = new THREE.HemisphereLight(0xdff3ff, 0x8a7a5c, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d6, 1.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(CFG.render.shadowSize, CFG.render.shadowSize);
  const s = sun.shadow.camera;
  s.left = -60; s.right = 60; s.top = 60; s.bottom = -60; s.near = 1; s.far = 180;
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

  // Weiches Überblenden von Himmel, Nebel und Licht zwischen den Themenwelten
  const cTmp = new THREE.Color();
  function blendColor(target, hex, k) { target.lerp(cTmp.setHex(hex), k); }

  let pixelRatio = Math.min(window.devicePixelRatio || 1, CFG.render.maxPixelRatio);

  return {
    renderer, scene, camera,
    atmosphere(a, dt) {
      const k = 1 - Math.exp(-dt * 1.2);
      blendColor(scene.background, a.sky, k);
      scene.fog.color.copy(scene.background);
      scene.fog.near += (a.fogNear - scene.fog.near) * k;
      scene.fog.far += (a.fogFar - scene.fog.far) * k;
      blendColor(sun.color, a.sun, k);
      sun.intensity += (a.sunI - sun.intensity) * k;
      blendColor(hemi.color, a.hemiSky, k);
      blendColor(hemi.groundColor, a.hemiGround, k);
      hemi.intensity += (a.hemiI - hemi.intensity) * k;
    },
    // Auflösung anpassen (für flüssige Bildrate auf schwächeren Geräten)
    get pixelRatio() { return pixelRatio; },
    setPixelRatio(r) {
      if (Math.abs(r - pixelRatio) < 0.01) return;
      pixelRatio = r;
      renderer.setPixelRatio(r);
      renderer.setSize(window.innerWidth, window.innerHeight);
    },
    followSun(x, z) {
      // auf ganze Meter runden → Schatten flimmern nicht
      const rx = Math.round(x), rz = Math.round(z);
      sun.position.set(rx + sunOffset.x, sunOffset.y, rz + sunOffset.z);
      sun.target.position.set(rx, 0, rz);
    },
    render() { renderer.render(scene, camera); },
  };
}
