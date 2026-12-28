// Board-Werkstatt im Hauptmenü: großes, frei drehbares 3D-Board, Einstellungen nach Kategorien, mehrere eigene Designs.
// Nutzt den Renderer des Spiels (kein zweiter WebGL-Kontext); solange die Werkstatt offen ist, wird die Welt nicht gezeichnet.
import * as THREE from 'three';
import * as BD from './board-design.js';
import { createBoardModel } from './board-look.js';
import { createRider } from './rider.js';

const TABS = [
  { id: 'form', name: 'Form', view: 'side' },
  { id: 'top', name: 'Oberseite', view: 'top' },
  { id: 'base', name: 'Unterseite', view: 'base' },
  { id: 'text', name: 'Schrift', view: 'top' },
  { id: 'bind', name: 'Bindung', view: 'side' },
  { id: 'rider', name: 'Fahrer', view: 'rider' },
];
// Steuerelemente je Kategorie: [Art, Pfad, Beschriftung, Liste]
const FIELDS = {
  form: [['chips', 'shape', 'Boardform', BD.SHAPES], ['range', 'len', 'Länge', BD.LEN], ['range', 'wid', 'Breite', BD.WID], ['note', 'Form und Maße sind nur Optik. Fahrverhalten und Kollision bleiben gleich.']],
  top: [['chips', 'top.pattern', 'Muster', BD.TOP_PATTERNS], ['color', 'top.c1', 'Grundfarbe'], ['color', 'top.c2', 'Musterfarbe'], ['color', 'top.nose', 'Spitze (Nose)'], ['color', 'top.tail', 'Ende (Tail)']],
  base: [['chips', 'base.pattern', 'Muster', BD.BASE_PATTERNS], ['color', 'base.c1', 'Grundfarbe'], ['color', 'base.c2', 'Musterfarbe'], ['color', 'base.tip', 'Spitze'], ['chips', 'base.word', 'Schriftzug unten', BD.WORDS]],
  text: [['chips', 'text.word', 'Schriftzug oben', BD.WORDS], ['chips', 'text.font', 'Schriftart', BD.FONTS], ['color', 'text.color', 'Schriftfarbe'], ['chips', 'text.logo', 'Up!Studios-Design', BD.LOGOS], ['color', 'text.logoColor', 'Logofarbe']],
  bind: [['color', 'bind.plate', 'Bindung'], ['color', 'bind.strap', 'Riemen']],
  rider: [['color', 'rider.main', 'Jacke (Hauptfarbe)'], ['color', 'rider.accent', 'Akzentfarbe'], ['color', 'rider.helmet', 'Helm'], ['color', 'rider.goggle', 'Brille'], ['note', 'Fahrer und Kleidungsform bleiben gleich, nur die Farben ändern sich.']],
};
// Kamera-Ansichten: Ziel, Abstand, Höhenwinkel, Board umgedreht
const VIEWS = {
  top: { t: [0, 0.12, 0], r: 3.2, phi: 0.5, flip: 0 },
  base: { t: [0, 0.12, 0], r: 3.2, phi: 0.5, flip: Math.PI },
  side: { t: [0, 0.16, 0], r: 3.1, phi: 1.2, flip: 0 },
  rider: { t: [0, 0.9, 0], r: 4.6, phi: 1.3, flip: 0 },
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function createShop({ renderer, root, onClose }) {
  let store = BD.loadStore(), design = BD.current(store), tab = 'top', view = 'top', open = false;
  // ---------- 3D-Bühne
  const scene = new THREE.Scene();
  { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#2b3e63'); g.addColorStop(0.55, '#6a7488'); g.addColorStop(1, '#c9a77a'); x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t; }
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0xc9a77a, 1.25));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.6); key.position.set(2.5, 4, 2); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbcd4ff, 1.4); rim.position.set(-3, 2, -3); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe2c4, 0.9); fill.position.set(0, -3, 1); scene.add(fill);   // hellt die Unterseite auf
  { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(255,240,215,0.9)'); g.addColorStop(0.55, 'rgba(214,180,130,0.55)'); g.addColorStop(1, 'rgba(214,180,130,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.32; scene.add(floor); }
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 60);
  const holder = new THREE.Group(); scene.add(holder);
  const model = createBoardModel(design); model.group.rotation.y = Math.PI / 2; model.setBoots(false); holder.add(model.group);   // Board quer vor der Kamera
  const rider = createRider(scene, { design }); rider.root.visible = false; rider.reset();
  const fakeP = { x: 0, y: -0.3, z: 0, yaw: Math.PI / 2, ground: true, nrm: [0, 1, 0], crash: 0, speed: 0, steerS: 0, tuck: 0, landDip: 0, brake: 0, air: 0, rail: null, skidVis: 0, two: true, crashSpin: [0, 0, 0] };
  // Kamera-Kugel (sanft zum Ziel)
  const O = { theta: 0.5, phi: VIEWS.top.phi, r: VIEWS.top.r, t: new THREE.Vector3(...VIEWS.top.t), flip: 0 }, G = { ...O, t: O.t.clone() };
  let idle = 0;

  // ---------- Oberfläche
  root.innerHTML = `
    <div class="sh-view" id="shView"></div>
    <div class="sh-top"><div class="sh-title">Board-Werkstatt<small>Up!Studios</small></div><button class="sh-done" id="shDone">Fertig</button></div>
    <div class="sh-cams" id="shCams"><button data-v="top">Oberseite</button><button data-v="base">Unterseite</button><button data-v="side">Seite</button><button data-v="rider">Fahrer</button></div>
    <div class="sh-hint">Ziehen zum Drehen · Zwei Finger oder Mausrad zum Zoomen</div>
    <aside class="sh-panel">
      <div class="sh-designs" id="shDesigns"></div>
      <div class="sh-name"><input id="shName" maxlength="18" aria-label="Name des Designs"><button id="shCopy">Kopieren</button><button id="shDel">Löschen</button></div>
      <div class="sh-tabs" id="shTabs">${TABS.map((t) => `<button data-t="${t.id}">${t.name}</button>`).join('')}</div>
      <div class="sh-body" id="shBody"></div>
    </aside>`;
  const q = (id) => root.querySelector(`#${id}`);

  function renderDesigns() {
    q('shDesigns').innerHTML = store.list.map((d) => `<button data-id="${esc(d.id)}" class="${d.id === store.sel ? 'on' : ''}"><i style="background:linear-gradient(90deg,${d.top.nose} 0 22%,${d.top.c1} 22% 78%,${d.top.tail} 78%)"></i>${esc(d.name)}</button>`).join('')
      + (store.list.length < BD.MAX_DESIGNS ? '<button data-id="+" class="add">+ Neu</button>' : '');
    q('shName').value = design.name; q('shDel').disabled = store.list.length <= 1; q('shDel').textContent = 'Löschen'; delArm = 0;
  }
  function fmt(path, v) { return path === 'len' ? `${Math.round(v * 100)} cm` : `${(v * 100).toFixed(1).replace('.', ',')} cm`; }
  function renderBody() {
    root.querySelectorAll('#shTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    q('shBody').innerHTML = FIELDS[tab].map(([kind, path, label, list]) => {
      if (kind === 'note') return `<p class="sh-note">${path}</p>`;
      const v = BD.getValue(design, path);
      if (kind === 'chips') return `<div class="sh-f"><label>${label}</label><div class="sh-chips">${Object.entries(list).map(([k, n]) => `<button data-p="${path}" data-v="${esc(k)}" class="${k === v ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div>`;
      if (kind === 'range') return `<div class="sh-f"><label>${label}<b data-out="${path}">${fmt(path, v)}</b></label><input type="range" data-p="${path}" min="${list.min}" max="${list.max}" step="${list.step}" value="${v}"></div>`;
      return `<div class="sh-f"><label>${label}</label><div class="sh-sw">${BD.PALETTE.map((c) => `<button data-p="${path}" data-v="${c}" style="background:${c}" class="${c === v ? 'on' : ''}" aria-label="Farbe ${c}"></button>`).join('')}<label class="sh-own ${BD.PALETTE.includes(v) ? '' : 'on'}" style="--c:${v}">Eigene<input type="color" data-p="${path}" value="${v}"></label></div></div>`;
    }).join('');
  }
  let saveT = 0;
  function change(path, v, rerender = true) {
    design = BD.setValue(design, path, v); store = BD.update(store, design);
    clearTimeout(saveT); saveT = setTimeout(() => BD.saveStore(store), 250);
    model.apply(design); rider.applyDesign(design);
    if (rerender) renderBody(); else { const o = root.querySelector(`[data-out="${path}"]`); if (o) o.textContent = fmt(path, BD.getValue(design, path)); }
    if (path.startsWith('top.')) renderDesigns();
  }
  function useDesign() { design = BD.current(store); model.apply(design); rider.applyDesign(design); BD.saveStore(store); renderDesigns(); renderBody(); }
  function setView(v) { view = v; const V = VIEWS[v]; G.phi = V.phi; G.r = V.r; G.t.set(...V.t); G.flip = V.flip; root.querySelectorAll('#shCams button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); idle = 0; }

  q('shBody').addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (b) change(b.dataset.p, b.dataset.v); });
  q('shBody').addEventListener('input', (e) => { const i = e.target; if (!i.dataset.p) return; if (i.type === 'range') change(i.dataset.p, +i.value, false); else if (i.type === 'color') change(i.dataset.p, i.value, false); });
  q('shBody').addEventListener('change', (e) => { if (e.target.type === 'color') renderBody(); });
  q('shTabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (!b) return; tab = b.dataset.t; renderBody(); setView(TABS.find((t) => t.id === tab).view); });
  q('shCams').addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) setView(b.dataset.v); });
  q('shDesigns').addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (!b) return; store = b.dataset.id === '+' ? BD.add(store) : BD.select(store, b.dataset.id); useDesign(); });
  q('shCopy').addEventListener('click', () => { store = BD.add(store, design); useDesign(); });
  let delArm = 0;
  q('shDel').addEventListener('click', () => {
    if (store.list.length <= 1) return;
    if (!delArm) { delArm = setTimeout(() => { delArm = 0; q('shDel').textContent = 'Löschen'; }, 3000); q('shDel').textContent = 'Wirklich löschen?'; return; }
    clearTimeout(delArm); store = BD.remove(store, design.id); useDesign();
  });
  q('shName').addEventListener('input', (e) => { change('name', e.target.value || ' ', false); const b = root.querySelector(`#shDesigns button[data-id="${CSS.escape(design.id)}"]`); if (b) b.lastChild.textContent = design.name; });
  q('shName').addEventListener('change', () => renderDesigns());
  q('shDone').addEventListener('click', () => close());

  // Drehen (ein Finger / Maus), Zoomen (zwei Finger / Mausrad)
  const pts = new Map(); let pinch = 0;
  const vEl = q('shView');
  vEl.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); vEl.setPointerCapture(e.pointerId); idle = 0; });
  vEl.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return; idle = 0;
    if (pts.size === 1) { G.theta -= (e.clientX - p[0]) * 0.008; G.phi = Math.min(2.6, Math.max(0.12, G.phi - (e.clientY - p[1]) * 0.006)); }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; }
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; };
  vEl.addEventListener('pointerup', up); vEl.addEventListener('pointercancel', up);
  vEl.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  function zoom(k) { const lim = view === 'rider' ? [2.2, 7] : [0.8, 5]; G.r = Math.min(lim[1], Math.max(lim[0], G.r * k)); idle = 0; }

  function layout() {
    const w = innerWidth, h = innerHeight, land = w > h * 1.05, pw = land ? Math.min(380, w * 0.42) : 0, ph = land ? 0 : Math.round(h * 0.5);
    root.classList.toggle('land', land); root.style.setProperty('--pw', `${pw}px`); root.style.setProperty('--ph', `${ph}px`);
    camera.aspect = w / h; camera.setViewOffset(w, h, pw / 2, ph / 2, w, h); camera.updateProjectionMatrix();
  }
  function close() {
    if (!open) return; open = false; root.hidden = true; clearTimeout(saveT); BD.saveStore(store);
    removeEventListener('resize', layout); camera.clearViewOffset(); onClose?.(design);
  }
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  return {
    get open() { return open; },
    get design() { return design; },
    show() { open = true; root.hidden = false; store = BD.loadStore(); design = BD.current(store); model.apply(design); rider.applyDesign(design); renderDesigns(); renderBody(); setView(TABS.find((t) => t.id === tab).view); layout(); addEventListener('resize', layout); },
    close,
    render(dt) {
      idle += dt; if (idle > 4 && !pts.size) G.theta += dt * 0.25;   // ruhiges Drehen, wenn niemand bedient
      const k = 7;
      O.theta = damp(O.theta, G.theta, k, dt); O.phi = damp(O.phi, G.phi, k, dt); O.r = damp(O.r, G.r, k, dt); O.t.lerp(G.t, 1 - Math.exp(-k * dt)); O.flip = damp(O.flip, G.flip, 6, dt);
      const rv = view === 'rider'; holder.visible = !rv; rider.root.visible = rv;
      holder.rotation.set(O.flip, 0, 0); holder.position.y = 0.12;
      if (rv) rider.update(dt, fakeP);
      camera.position.set(O.t.x + O.r * Math.sin(O.phi) * Math.sin(O.theta), O.t.y + O.r * Math.cos(O.phi), O.t.z + O.r * Math.sin(O.phi) * Math.cos(O.theta));
      camera.lookAt(O.t);
      renderer.clear(); renderer.render(scene, camera);
    },
  };
}
