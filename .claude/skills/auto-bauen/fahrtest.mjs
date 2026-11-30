// Fährt mit einem Fahrzeug eine kurze Runde und prüft auf Fehler.
//   node fahrtest.mjs <fahrzeug-id> [karte]
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const [id = 'knubbel', map = 'world'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 900, height: 700 } });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8080/?seed=2'); await p.waitForTimeout(700);
await p.evaluate(([id, map]) => { __bj.save.owned.push(id); __bj.save.selected = id; __bj.save.map = map; localStorage.setItem('blockjagd.v1', JSON.stringify(__bj.save)); }, [id, map]);
await p.goto('http://localhost:8080/?seed=2'); await p.waitForTimeout(800);
await p.click('#btnPlay', { force: true }); await p.waitForTimeout(1500);
await p.evaluate(() => __bj.setInput({ steer: 0.6, brake: false })); await p.waitForTimeout(2500);
const r = await p.evaluate(() => [__bj.state, __bj.player.type.name, Math.round(__bj.player.hp), +__bj.player.speed.toFixed(1)]);
console.log(JSON.stringify(r), errs.length ? 'FEHLER: ' + errs.join(' | ') : 'keine Fehler');
await b.close();
