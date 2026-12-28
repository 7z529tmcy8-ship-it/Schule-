// Board-Werkstatt: Designs prüfen, speichern, laden, kopieren, löschen; Physik bleibt unberührt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as BD from '../src/board-design.js';

const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test('Standard-Design entspricht dem bisherigen Board und Outfit', () => {
  const d = BD.sanitize(BD.DEFAULT);
  assert.equal(d.shape, 'klassik'); assert.equal(d.len, 1.56); assert.equal(d.wid, 0.31);
  assert.deepEqual(d.top, { pattern: 'streifen', c1: '#1d3f8f', c2: '#2f6fd6', nose: '#ff7a1a', tail: '#f2f4f6' });
  assert.equal(d.base.pattern, 'pfeile'); assert.equal(d.bind.strap, '#ff7a1a');
  assert.deepEqual(d.rider, { main: '#e6dfd1', accent: '#b85a32', helmet: '#e6dfd1', goggle: '#c8923e' });
});
test('Ungültige Werte werden begrenzt oder auf Standard gesetzt', () => {
  const d = BD.sanitize({ shape: 'rakete', len: 9, wid: -1, top: { c1: 'rot', pattern: 'xyz' }, text: { word: '<script>' }, rider: { main: '#ABCDEF' }, name: '   ' });
  assert.equal(d.shape, 'klassik'); assert.equal(d.len, BD.LEN.max); assert.equal(d.wid, BD.WID.min);
  assert.equal(d.top.c1, BD.DEFAULT.top.c1); assert.equal(d.top.pattern, 'streifen'); assert.equal(d.text.word, 'WHITEOUT');
  assert.equal(d.rider.main, '#abcdef'); assert.equal(d.name, 'Standard');
  assert.ok(BD.sanitize({ name: 'x'.repeat(40) }).name.length <= 18);
});
test('Werte über Pfade setzen', () => {
  let d = BD.sanitize({});
  d = BD.setValue(d, 'top.pattern', 'wellen'); d = BD.setValue(d, 'rider.helmet', '#15161a'); d = BD.setValue(d, 'len', 1.62);
  assert.equal(d.top.pattern, 'wellen'); assert.equal(d.top.c1, BD.DEFAULT.top.c1); assert.equal(d.rider.helmet, '#15161a'); assert.equal(d.len, 1.62);
  assert.equal(BD.getValue(d, 'top.pattern'), 'wellen');
});
test('Mehrere Designs: neu, kopieren, auswählen, löschen, speichern und laden', () => {
  const S = mem(); let st = BD.loadStore(S);
  assert.equal(st.list.length, 1);
  st = BD.add(st); const a = BD.current(st); assert.equal(st.list.length, 2); assert.equal(a.name, 'Mein Board');
  st = BD.update(st, BD.setValue(a, 'top.c1', '#e2482c'));
  st = BD.add(st, BD.current(st)); const b = BD.current(st); assert.equal(b.top.c1, '#e2482c'); assert.notEqual(b.id, a.id); assert.match(b.name, /Kopie/);
  st = BD.select(st, a.id); assert.equal(BD.current(st).id, a.id);
  BD.saveStore(st, S); const back = BD.loadStore(S);
  assert.equal(back.list.length, 3); assert.equal(back.sel, a.id); assert.equal(BD.current(back).top.c1, '#e2482c');
  st = BD.remove(back, a.id); assert.equal(st.list.length, 2); assert.notEqual(st.sel, a.id);
  st = BD.remove(BD.remove(st, st.list[0].id), st.list[1]?.id ?? ''); assert.ok(st.list.length >= 1);
  const one = BD.loadStore(mem()); assert.equal(BD.remove(one, one.sel).list.length, 1, 'letztes Design bleibt');
});
test('Höchstzahl an Designs und doppelte IDs werden abgefangen', () => {
  let st = BD.loadStore(mem()); for (let i = 0; i < 20; i++) st = BD.add(st);
  assert.equal(st.list.length, BD.MAX_DESIGNS);
  const S = mem({ [BD.STORE_KEY]: JSON.stringify({ v: 1, sel: 'x', list: [{ id: 'x' }, { id: 'x' }] }) });
  const l = BD.loadStore(S); assert.equal(new Set(l.list.map((d) => d.id)).size, 2);
});
test('Kaputter oder fehlender Speicher ergibt das Standard-Design, alte Spielstände bleiben unberührt', () => {
  const S = mem({ [BD.STORE_KEY]: '{kaputt', 'gipfelrausch-best': '12345' });
  const st = BD.loadStore(S); assert.equal(BD.current(st).shape, 'klassik');
  BD.saveStore(st, S); assert.equal(S.getItem('gipfelrausch-best'), '12345');
  assert.equal(BD.loadStore(null).list.length, 1);
});
test('Board-Design ist rein optisch: Physik, Rennen und Gelände kennen es nicht', () => {
  for (const f of ['player.js', 'race.js', 'terrain.js', 'terrain-sahara.js', 'chunkgen.js', 'landing.js']) {
    const src = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
    assert.ok(!/board-design|board-look|shop\.js/.test(src), f);
  }
});
test('Alle Texte der Werkstatt sind deutsch und ohne Emojis', () => {
  const all = [BD.SHAPES, BD.TOP_PATTERNS, BD.BASE_PATTERNS, BD.WORDS, BD.FONTS, BD.LOGOS].flatMap((o) => Object.values(o)).join(' ');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(all));
  assert.ok(BD.PALETTE.every((c) => /^#[0-9a-f]{6}$/.test(c)));
});
