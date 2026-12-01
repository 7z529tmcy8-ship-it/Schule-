// Draufsicht einer Karte als PNG (jede Kachel ein Pixel ×3), um Verteilung und Formen zu prüfen.
//   node draufsicht.mjs <karte-id> <ausgabe.png> [radius-in-kacheln=160]
// Braucht Python mit Pillow (wird über eine JSON-Datei übergeben).
import { execFileSync } from 'child_process';
import fs from 'fs';
const [mapId = 'world', out = 'karte.png', R = '160'] = process.argv.slice(2);
const root = new URL('../../../', import.meta.url).pathname;
const { generateChunk } = await import(root + 'src/world/chunkGen.js');
const { mapById } = await import(root + 'src/world/maps.js');
const map = mapById(mapId), S = +R, rows = [], cache = new Map();
const get = (ci, cj) => { const k = ci + ',' + cj; if (!cache.has(k)) cache.set(k, generateChunk(1, ci, cj, map)); return cache.get(k); };
for (let gz = S; gz >= -S; gz--) { const r = []; for (let gx = -S; gx <= S; gx++) { const ci = Math.floor(gx / 16), cj = Math.floor(gz / 16), c = get(ci, cj), k = (gz - cj * 16) * 16 + (gx - ci * 16); r.push([c.tiles[k], c.tileBiome[k], c.solidAt[k] >= 0 ? 1 : 0, c.paint?.[k] ?? 0]); } rows.push(r); }
fs.writeFileSync(out + '.json', JSON.stringify(rows));
execFileSync('python3', ['-c', `
import json,sys
from PIL import Image
rows=json.load(open(sys.argv[1]))
tile={1:(90,90,95),2:(160,160,150),4:(220,200,150),5:(240,220,160),6:(245,248,252),7:(185,225,245),8:(70,150,210),9:(120,120,120),10:(120,40,20),11:(30,95,160)}
biome={0:(214,196,110),1:(70,150,60),2:(232,206,150),3:(240,246,250),4:(150,190,100),7:(196,105,61),8:(143,191,90),9:(92,191,72),10:(180,138,90),12:(165,178,90),13:(79,90,52),14:(128,170,85)}
im=Image.new('RGB',(len(rows[0]),len(rows)))
for y,r in enumerate(rows):
  for x,(t,b,s,p) in enumerate(r):
    c=(245,236,205) if t==5 and b>=8 else tile[10] if t==10 else (40,40,40) if s else biome.get(b,(255,0,255)) if t in (0,5,6) else tile.get(t,(255,0,255))
    if p and not s: c=((p>>16)&255,(p>>8)&255,p&255)
    im.putpixel((x,y),c)
im.resize((im.width*3,im.height*3),Image.NEAREST).save(sys.argv[2])`, out + '.json', out]);
fs.unlinkSync(out + '.json');
console.log('ok:', out);
