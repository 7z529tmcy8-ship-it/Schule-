// Prüft ein Fahrzeug so, wie der Nutzer es sieht: über den Entwickler-Account (Code im Hauptmenü),
// Garage-Ansicht auf dem iPad, dann eine Runde fahren. Jeder Lauf hat einen frischen Browser-Spielstand.
//   node entwickler-test.mjs <fahrzeug-id> <bild-ordner> [karte]
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const [id, dir = '.', map = 'world'] = process.argv.slice(2);
if (!id) { console.log('Aufruf: node entwickler-test.mjs <fahrzeug-id> <bild-ordner> [karte]'); process.exit(1); }
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ ...devices['iPad (gen 7) landscape'] });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8080/?seed=2'); await p.waitForTimeout(1200);
// 0. Parodie-Startbildschirm wegtippen (5× tippen), falls vorhanden
for (let i = 0; i < 6; i++) { if (!(await p.$('#introGate'))) break; await p.mouse.click(400, 300); await p.waitForTimeout(150); }
await p.waitForTimeout(300);
// 1. Einloggen über das Menü
await p.fill('#accCode', 'musti'); await p.click('#btnLogin'); await p.waitForTimeout(1500);   // Vela.ID-Login kommt beim Start automatisch
const login = await p.evaluate(() => ({ dev: Array.isArray(__bj.save.devPrev), owned: __bj.save.owned.length }));
await p.click('#btnAccountClose');
// 2. Garage: zum Fahrzeug blättern
await p.click('#btnGarage'); await p.waitForTimeout(300);
const idx = await p.evaluate(async id => (await import('/src/meta/garage.js')).GARAGE_ORDER.indexOf(id), id);
if (idx < 0) { console.log('Fahrzeug nicht in der Garage gefunden:', id); await b.close(); process.exit(1); }
await p.evaluate(i => { const t = document.querySelector(`.g-tile[data-i="${i}"]`); t?.scrollIntoView({ block: 'center' }); t?.click(); }, idx); await p.waitForTimeout(1500);
await p.screenshot({ path: `${dir}/${id}-garage.png` });
const owned = await p.evaluate(id => __bj.save.owned.includes(id), id);
// 3. Fahren
await p.evaluate(map => { __bj.save.map = map; }, map);
await p.keyboard.press('Enter'); await p.waitForTimeout(1500);             // aus der Garage losfahren (geht nur, wenn freigeschaltet)
await p.evaluate(() => __bj.setInput({ steer: 0.6, brake: false })); await p.waitForTimeout(2500);
await p.screenshot({ path: `${dir}/${id}-fahrt.png` });
const r = await p.evaluate(() => [__bj.state, __bj.player.type.name, Math.round(__bj.player.hp)]);
console.log(JSON.stringify({ login, freigeschaltet: owned, fahrt: r }), errs.length ? 'FEHLER: ' + errs.join(' | ') : 'keine Fehler');
await b.close();
