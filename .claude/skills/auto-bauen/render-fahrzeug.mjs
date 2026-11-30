// Rendert ein Fahrzeug aus drei Blickwinkeln (vorne schräg, hinten schräg, Seite) als PNG.
// Aufruf (Spiel muss lokal laufen: npx http-server -p 8080 -c-1 -s . im Projektordner):
//   node render-fahrzeug.mjs <fahrzeug-id> <ausgabe-ordner>
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'fs';
const [id = 'knubbel', out = '.'] = process.argv.slice(2);
const views = { vorne: [[-6.5, 2.4, 8], [0, 0.8, 0.6]], hinten: [[6.5, 3, -8], [0, 0.8, -0.6]], seite: [[-11, 1.4, 0.3], [0, 0.8, 0.2]] };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 900, height: 700 } });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8080/?seed=3'); await p.waitForTimeout(800);
for (const [name, [cam, look]] of Object.entries(views)) {
  const url = await p.evaluate(async ([id, cam, look]) => {
    const THREE = await import('three');
    const { buildVehicleMesh } = await import('./src/render/voxelModels.js');
    const { VEHICLES } = await import('./src/entities/vehicleTypes.js');
    const c = document.createElement('canvas');
    const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
    r.setSize(900, 560, false); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0xd9c2a0);
    const s = new THREE.Scene();
    s.add(new THREE.HemisphereLight(0xeaf4ff, 0x4a4030, 1.3));
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.2); sun.position.set(4, 8, 6); s.add(sun);
    const cm = new THREE.PerspectiveCamera(28, 900 / 560, 0.1, 100);
    s.add(buildVehicleMesh(VEHICLES[id], { xrayOutline: false }).group);
    cm.position.set(...cam); cm.lookAt(...look); r.render(s, cm);
    return c.toDataURL('image/png');
  }, [id, cam, look]);
  fs.writeFileSync(`${out}/${id}-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
console.log(errs.length ? 'FEHLER: ' + errs.join(' | ') : `ok: ${out}/${id}-{vorne,hinten,seite}.png`);
await b.close();
