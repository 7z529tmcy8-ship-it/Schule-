// Board-Werkstatt im Hauptmenü: großes, frei drehbares 3D-Board, Einstellungen nach Kategorien, mehrere eigene Designs.
// Nutzt den Renderer des Spiels (kein zweiter WebGL-Kontext); solange die Werkstatt offen ist, wird die Welt nicht gezeichnet.
import * as THREE from 'three';
import * as BD from './board-design.js';
import { createBoardModel, drawTop, drawBase } from './board-look.js';
import { UNLOCKS, RANKS, unlockRank } from './freestyle.js';
import { createRider } from './rider.js';

const sv = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const TABS = [
  { id: 'form', name: 'Form', view: 'side', icon: sv('<path d="M12 2c2.5 0 3.5 2 3.5 4.5v11C15.5 20 14.5 22 12 22s-3.5-2-3.5-4.5v-11C8.5 4 9.5 2 12 2z"/>') },
  { id: 'top', name: 'Oben', view: 'top', icon: sv('<rect x="8.5" y="2" width="7" height="20" rx="3.5"/><path d="M8.7 9l6.6-3M8.7 15l6.6-3M8.7 21l6.6-3"/>') },
  { id: 'base', name: 'Unten', view: 'base', icon: sv('<rect x="8.5" y="2" width="7" height="20" rx="3.5"/><path d="M10 9l2-2 2 2M10 14l2-2 2 2"/>') },
  { id: 'text', name: 'Schrift', view: 'top', icon: sv('<path d="M5 19l5.5-14h1L17 19M7.4 13.5h7.2"/><path d="M19 19v-5"/>') },
  { id: 'bind', name: 'Bindung', view: 'side', icon: sv('<path d="M4 17h16"/><path d="M7 17v-5a3 3 0 0 1 3-3h1v8M13 17v-5a3 3 0 0 1 3-3h1v8"/>') },
  { id: 'rider', name: 'Fahrer', view: 'rider', icon: sv('<circle cx="12" cy="6.5" r="3"/><path d="M5.5 21v-2a6.5 6.5 0 0 1 13 0v2"/>') },
];
// Steuerelemente je Kategorie: [Art, Pfad, Beschriftung, Liste]
// Steuerelemente je Kategorie. 'colors': eine Farbreihe mit Umschalter, welcher Teil gefärbt wird
const FIELDS = {
  form: [['chips', 'shape', 'Form', BD.SHAPES], ['range', 'len', 'Länge', BD.LEN], ['range', 'wid', 'Breite', BD.WID], ['note', 'Nur Optik: Fahrverhalten und Kollision bleiben gleich.']],
  top: [['thumbs', 'top.pattern', 'Muster', BD.TOP_PATTERNS, 'top'], ['colors', [['top.c1', 'Grund'], ['top.c2', 'Muster'], ['top.nose', 'Spitze'], ['top.tail', 'Ende']]]],
  base: [['thumbs', 'base.pattern', 'Muster', BD.BASE_PATTERNS, 'base'], ['colors', [['base.c1', 'Grund'], ['base.c2', 'Muster'], ['base.tip', 'Spitze']]], ['chips', 'base.word', 'Schriftzug', BD.WORDS]],
  text: [['chips', 'text.word', 'Schriftzug', BD.WORDS], ['chips', 'text.font', 'Schriftart', BD.FONTS], ['chips', 'text.logo', 'Up!Studios-Design', BD.LOGOS], ['colors', [['text.color', 'Schrift'], ['text.logoColor', 'Logo']]]],
  bind: [['colors', [['bind.plate', 'Bindung'], ['bind.strap', 'Riemen']]]],
  rider: [['colors', [['rider.main', 'Jacke'], ['rider.accent', 'Akzent'], ['rider.helmet', 'Helm'], ['rider.goggle', 'Brille']]], ['note', 'Nur die Farben ändern sich, Fahrer und Kleidung bleiben gleich.']],
};
const LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const CHEV_D = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
// Kamera-Ansichten: Ziel, Abstand, Höhenwinkel, Board umgedreht
const VIEWS = {
  top: { t: [0, 0.12, 0], r: 3.2, phi: 0.5, flip: 0 },
  base: { t: [0, 0.12, 0], r: 3.2, phi: 0.5, flip: Math.PI },
  side: { t: [0, 0.16, 0], r: 3.1, phi: 1.2, flip: 0 },
  rider: { t: [0, 0.9, 0], r: 4.6, phi: 1.3, flip: 0 },
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function createShop({ renderer, root, onClose, rank = () => 0, boneRewards = () => ({}) }) {
  // Muster aus „Knochen sammeln“: gesperrt, bis genug Knochen gefunden sind
  const boneLock = (k) => (k === 'knochen' && !boneRewards().muster ? '10 Knochen' : k === 'silbon' && !boneRewards().silbon ? 'Alle Knochen' : '');
  let store = BD.loadStore(), design = BD.current(store), tab = 'top', view = 'top', open = false, popOpen = false;
  const target = {};   // gewählter Farbteil je Kategorie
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
    <div class="sh-top"><div class="sh-title">Board-Werkstatt</div><button class="sh-done" id="shDone">Fertig</button></div>
    <div class="sh-cams seg" id="shCams"><button data-v="top">Oben</button><button data-v="base">Unten</button><button data-v="side">Seite</button><button data-v="rider">Fahrer</button></div>
    <aside class="sh-panel">
      <div class="sh-head">
        <button class="sh-dsel" id="shDsel"><i id="shSw"></i><span id="shDname"></span>${CHEV_D}</button>
        <div class="sh-pop" id="shPop" hidden>
          <input id="shName" maxlength="18" aria-label="Name des Designs">
          <div class="sh-plist" id="shDesigns"></div>
          <div class="sh-pact"><button id="shNew">Neues Design</button><button id="shCopy">Kopieren</button><button id="shDel">Löschen</button></div>
        </div>
      </div>
      <div class="sh-tabs" id="shTabs">${TABS.map((t) => `<button data-t="${t.id}">${t.icon}<span>${t.name}</span></button>`).join('')}</div>
      <div class="sh-body" id="shBody"></div>
    </aside>`;
  const q = (id) => root.querySelector(`#${id}`);

  const swatch = (d) => `linear-gradient(90deg,${d.top.nose} 0 22%,${d.top.c1} 22% 78%,${d.top.tail} 78%)`;
  function renderDesigns() {
    q('shSw').style.background = swatch(design); q('shDname').textContent = design.name;
    q('shDesigns').innerHTML = store.list.map((d) => `<button data-id="${esc(d.id)}" class="${d.id === store.sel ? 'on' : ''}"><i style="background:${swatch(d)}"></i><span>${esc(d.name)}</span></button>`).join('');
    q('shName').value = design.name; q('shNew').disabled = store.list.length >= BD.MAX_DESIGNS;
    q('shDel').disabled = store.list.length <= 1; q('shDel').textContent = 'Löschen'; delArm = 0;
  }
  function setPop(v) { popOpen = v; q('shPop').hidden = !v; q('shDsel').classList.toggle('on', v); }
  // Vorschaubilder der Muster (klein, quer), zwischengespeichert nach Farben
  const thumbCache = new Map();
  function thumb(side, pattern) {
    const d = BD.setValue(BD.setValue(BD.setValue(design, `${side}.pattern`, pattern), 'text.word', 'keins'), 'text.logo', 'keins'), dd = side === 'base' ? BD.setValue(d, 'base.word', 'keins') : d;
    const key = JSON.stringify([side, pattern, dd[side]]); if (thumbCache.has(key)) return thumbCache.get(key);
    const big = document.createElement('canvas'); big.width = 256; big.height = 1024; (side === 'base' ? drawBase : drawTop)(big.getContext('2d'), dd);
    const c = document.createElement('canvas'); c.width = 128; c.height = 40; const x = c.getContext('2d'); x.translate(128, 0); x.rotate(Math.PI / 2); x.drawImage(big, 0, 0, 40, 128);
    const url = c.toDataURL(); if (thumbCache.size > 80) thumbCache.clear(); thumbCache.set(key, url); return url;
  }
  function fmt(path, v) { return path === 'len' ? `${Math.round(v * 100)} cm` : `${(v * 100).toFixed(1).replace('.', ',')} cm`; }
  function swatches(path, v) {
    const rk = UNLOCKS.slice(1).map((U, i) => (i + 1 <= rank() ? `<button data-p="${path}" data-v="${U.color}" style="background:${U.color}" class="rk ${U.color === v ? 'on' : ''}" aria-label="${esc(U.colorName)}"></button>` : `<button class="rk lock" disabled style="background:${U.color}" aria-label="${esc(U.colorName)}, ab ${RANKS[i + 1].name}">${LOCK}</button>`)).join('');
    return `<div class="sh-sw">${BD.PALETTE.map((c) => `<button data-p="${path}" data-v="${c}" style="background:${c}" class="${c === v ? 'on' : ''}" aria-label="Farbe ${c}"></button>`).join('')}${rk}`
      + `<label class="sh-own ${BD.PALETTE.includes(v) || UNLOCKS.some((U) => U?.color === v) ? '' : 'on'}" style="--c:${v}" aria-label="Eigene Farbe"><input type="color" data-p="${path}" value="${v}"></label></div>`;
  }
  function renderBody() {
    root.querySelectorAll('#shTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    q('shBody').innerHTML = FIELDS[tab].map(([kind, path, label, list, side]) => {
      if (kind === 'note') return `<p class="sh-note">${path}</p>`;
      if (kind === 'colors') {
        const parts = path, cur = parts.find(([p]) => p === target[tab]) ?? parts[0];
        const segs = parts.length > 1 ? `<div class="seg sh-tgt">${parts.map(([p, n]) => `<button data-tgt="${p}" class="${p === cur[0] ? 'on' : ''}"><i style="background:${BD.getValue(design, p)}"></i>${n}</button>`).join('')}</div>` : '';
        return `<div class="sh-f"><label>Farbe${parts.length > 1 ? '' : ` · ${cur[1]}`}</label>${segs}${swatches(cur[0], BD.getValue(design, cur[0]))}</div>`;
      }
      const v = BD.getValue(design, path);
      if (kind === 'thumbs') return `<div class="sh-f"><label>${label}<b>${esc(list[v])}</b></label><div class="sh-thumbs">${Object.entries(list).map(([k, n]) => { const lk = side === 'top' ? unlockRank('pattern', k) : 0, bl = side === 'top' ? boneLock(k) : '', locked = (lk > rank() || bl) && k !== v, why = bl || RANKS[lk].name; return locked ? `<button class="lock" disabled aria-label="${esc(n)}, ${bl ? '' : 'ab '}${why}"><img alt="" src="${thumb(side, k)}"><em>${LOCK}${why}</em></button>` : `<button data-p="${path}" data-v="${esc(k)}" class="${k === v ? 'on' : ''}" aria-label="${esc(n)}"><img alt="" src="${thumb(side, k)}"></button>`; }).join('')}</div>${side === 'top' && rank() < UNLOCKS.length - 1 ? '<p class="sh-lockhint">Weitere Muster und Farben gibt es mit höheren Rängen in Desert Freestyle.</p>' : ''}</div>`;
      if (kind === 'chips') return `<div class="sh-f"><label>${label}</label><div class="sh-chips">${Object.entries(list).map(([k, n]) => `<button data-p="${path}" data-v="${esc(k)}" class="${k === v ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div>`;
      return `<div class="sh-f"><label>${label}<b data-out="${path}">${fmt(path, v)}</b></label><input type="range" data-p="${path}" min="${list.min}" max="${list.max}" step="${list.step}" value="${v}"></div>`;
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

  q('shBody').addEventListener('click', (e) => {
    const t = e.target.closest('button[data-tgt]'); if (t) { target[tab] = t.dataset.tgt; renderBody(); return; }
    const b = e.target.closest('button[data-p]'); if (b) change(b.dataset.p, b.dataset.v);
  });
  q('shBody').addEventListener('input', (e) => { const i = e.target; if (!i.dataset.p) return; if (i.type === 'range') change(i.dataset.p, +i.value, false); else if (i.type === 'color') change(i.dataset.p, i.value, false); });
  q('shBody').addEventListener('change', (e) => { if (e.target.type === 'color') renderBody(); });
  q('shTabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (!b) return; tab = b.dataset.t; renderBody(); setView(TABS.find((t) => t.id === tab).view); });
  q('shCams').addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) setView(b.dataset.v); });
  q('shDsel').addEventListener('click', () => setPop(!popOpen));
  q('shDesigns').addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (!b) return; store = BD.select(store, b.dataset.id); useDesign(); setPop(false); });
  q('shNew').addEventListener('click', () => { store = BD.add(store); useDesign(); q('shName').focus(); q('shName').select(); });
  q('shCopy').addEventListener('click', () => { store = BD.add(store, design); useDesign(); });
  q('shView').addEventListener('pointerdown', () => setPop(false));
  q('shTabs').addEventListener('pointerdown', () => setPop(false));
  let delArm = 0;
  q('shDel').addEventListener('click', () => {
    if (store.list.length <= 1) return;
    if (!delArm) { delArm = setTimeout(() => { delArm = 0; q('shDel').textContent = 'Löschen'; }, 3000); q('shDel').textContent = 'Wirklich löschen?'; return; }
    clearTimeout(delArm); store = BD.remove(store, design.id); useDesign(); setPop(false);
  });
  q('shName').addEventListener('input', (e) => { change('name', e.target.value || ' ', false); q('shDname').textContent = design.name; const b = root.querySelector(`#shDesigns button[data-id="${CSS.escape(design.id)}"] span`); if (b) b.textContent = design.name; });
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
    show() { open = true; root.hidden = false; setPop(false); store = BD.loadStore(); design = BD.current(store); model.apply(design); rider.applyDesign(design); renderDesigns(); renderBody(); setView(TABS.find((t) => t.id === tab).view); layout(); addEventListener('resize', layout); },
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
