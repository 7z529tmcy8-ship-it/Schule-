// Startet jede Karte einmal und meldet Zustand und Fehler (Regressionstest).
//   node kartentest.mjs            (alle Karten aus src/world/maps.js)
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8080/?seed=1'); await p.waitForTimeout(700);
const maps = await p.evaluate(async () => (await import('./src/world/maps.js')).MAPS.map(m => m.id));
for (const m of maps) {
  await p.goto('http://localhost:8080/?seed=1'); await p.waitForTimeout(600);
  await p.evaluate(m => { __bj.save.map = m; __bj.newRun(); }, m);
  await p.click('#btnPlay', { force: true }); await p.waitForTimeout(2000);
  console.log(m, JSON.stringify(await p.evaluate(() => [__bj.state, Math.round(__bj.player.hp)])));
}
console.log(errs.length ? 'FEHLER: ' + errs.join(' | ') : 'keine Fehler');
await b.close();
