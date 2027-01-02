// Voxel-Snowboarder für die Verfolgerkamera: Board, Beine mit Kniebeugung, Oberkörper mit Gewichtsverlagerung,
// Arme zum Ausbalancieren, Grab in der Luft, Sturz-Purzeln. Physik bleibt in player.js – hier nur Darstellung.
import * as THREE from 'three';
import { heightAt } from './terrain.js';
import { THEME } from './theme.js';
import { createBoardModel } from './board-look.js';
import { sanitize } from './board-design.js';
import { attachSilbon } from './silbon.js';
import { createArmSim } from './arm-sim.js';
import { createBodyDyn } from './bodydyn.js';

const Y = new THREE.Vector3(0, 1, 0);
const M = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; return m; }
/** Weites, leicht konisches Glied (Baggy-Hose, Jackenärmel): Pivot unten, Einheitslänge, achteckig */
function tlimb(r0, r1, mat, sx = 1, sz = 1) { const g = new THREE.CylinderGeometry(r1, r0, 1, 8, 2); g.translate(0, 0.5, 0); g.scale(sx, 1, sz); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.3 && y < 0.7) { p.setX(i, p.getX(i) * 1.06); p.setZ(i, p.getZ(i) * 1.06); } } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }
/** Glied mit Einheitslänge (Pivot unten), wird zwischen zwei Punkte gespannt */
function limb(w, d, mat) { const g = new THREE.BoxGeometry(w, 1, d); g.translate(0, 0.5, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }
const tv = new THREE.Vector3();
function span(m, a, b) { tv.subVectors(b, a); const L = tv.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(Y, tv.normalize()); m.scale.y = L; }
/** Zwei-Glied-IK: Gelenk zwischen a und b, Beugung Richtung dir */
function joint(a, b, L1, L2, dir, out) {
  const ab = tv.subVectors(b, a), d = Math.min(ab.length(), L1 + L2 - 0.001), ax = ab.clone().normalize();
  const bend = dir.clone().addScaledVector(ax, -dir.dot(ax)).normalize();
  const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  return out.copy(a).addScaledVector(ax, x).addScaledVector(bend, h);
}
/** Board als Gitter: Taille, runde Spitzen, Nose/Tail hochgebogen. Gruppen: 0 Oberseite, 1 Unterseite, 2 Kante */
function boardGeo(L, W, T, surf = false, kite = false) {
  const nu = 6, nv = 40, pos = [], uv = [], idx = [], groups = [];
  let hw = (v) => { const a = Math.abs(v), e = 0.8; if (a <= e) return W / 2 * (1 - 0.06 * Math.cos(Math.PI * a / (2 * e))); const q = (a - e) / (1 - e); return W / 2 * 0.94 * Math.sqrt(Math.max(0, 1 - q * q)) + 0.004; };
  let yb = (v) => { const a = Math.abs(v); return a > 0.68 ? ((a - 0.68) / 0.32) ** 2 * 0.1 : 0; };
  if (surf) {
    // Surfboard: spitze Nose vorn (v = -1), breiteste Stelle knapp vor der Mitte, Squash-Tail; Nose-Rocker und leichter Tail-Kick
    hw = (v) => { const q = (v + 1) / 2; const w = q < 0.52 ? Math.max(0, 1 - ((0.52 - q) / 0.52) ** 2) ** 0.75 : 1 - 0.42 * ((q - 0.52) / 0.48) ** 2; return W / 2 * w + 0.004; };
    yb = (v) => { const q = (v + 1) / 2; return (q < 0.3 ? ((0.3 - q) / 0.3) ** 2 * 0.16 : 0) + (q > 0.86 ? ((q - 0.86) / 0.14) ** 2 * 0.04 : 0); };
  }
  if (kite) { // short symmetrical twintip, squared tips and symmetric rocker
    hw = v => W/2*(1-.12*Math.abs(v)**8)+.004;
    yb = v => Math.max(0,Math.abs(v)-.68)**2*.55;
  }
  const P = (u, v, top) => { const x = u * hw(v), z = v * L / 2; pos.push(x, yb(v) + (top ? T : 0), z); uv.push(u * 0.5 + 0.5, 0.5 - v * 0.5); return pos.length / 3 - 1; };
  for (const top of [1, 0]) {
    const base = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P(-1 + (2 * i) / nu, -1 + (2 * j) / nv, top);
    const start = idx.length;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (top) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
    groups.push([start, idx.length - start, top ? 0 : 1]);
  }
  const s0 = idx.length;
  for (const side of [-1, 1]) for (let j = 0; j < nv; j++) {
    const a = P(side, -1 + (2 * j) / nv, 1), b = P(side, -1 + (2 * (j + 1)) / nv, 1), c = P(side, -1 + (2 * j) / nv, 0), d = P(side, -1 + (2 * (j + 1)) / nv, 0);
    if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  groups.push([s0, idx.length - s0, 2]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  for (const [s, c, m] of groups) g.addGroup(s, c, m);
  g.computeVertexNormals(); return g;
}
/** Board-Design: Oberseite mit Streifen und Logo, Nose klar erkennbar; Unterseite mit großem Pfeil zur Nose */
function deckTex(base, surf = false, kite = false) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const x = c.getContext('2d');
  if(kite){
    x.fillStyle=base?'#247e87':'#e9dfce';x.fillRect(0,0,128,512);
    x.fillStyle='#be593c';x.fillRect(0,0,128,100);x.fillRect(0,412,128,100);
    x.fillStyle='#2aa99f';x.fillRect(10,125,108,14);x.fillRect(10,373,108,14);
    if(!base){x.fillStyle='#35464b';x.fillRect(18,162,92,55);x.fillRect(18,295,92,55);}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
  }
  if (surf) {
    // Surfboard: warmes Weiß, Holz-Stringer in der Mitte, türkiser Streifen, Pad am Tail; unten türkis mit weißem Band
    x.fillStyle = base ? '#2fb3a8' : '#f3efe6'; x.fillRect(0, 0, 128, 512);
    if (!base) { x.fillStyle = '#b07a48'; x.fillRect(62, 0, 4, 512); x.fillStyle = '#2fb3a8'; x.fillRect(0, 150, 128, 16); x.fillStyle = '#e07a3a'; x.fillRect(0, 168, 128, 6);
      x.fillStyle = '#2a2f33'; x.fillRect(14, 30, 100, 90); x.fillStyle = '#3b4248'; for (let k = 0; k < 6; k++) x.fillRect(14, 36 + k * 14, 100, 5);
      x.fillStyle = '#1f3a44'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(64, 330); x.rotate(-Math.PI / 2); x.fillText('WHITEOUT', 0, 0); x.restore(); }
    else { x.fillStyle = '#f3efe6'; x.fillRect(0, 230, 128, 40); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  if (!base) {
    x.fillStyle = '#1d3f8f'; x.fillRect(0, 0, 128, 512);
    x.fillStyle = '#2f6fd6'; for (let i = -4; i < 12; i++) { x.save(); x.translate(0, i * 60); x.rotate(-0.5); x.fillRect(-40, 0, 260, 18); x.restore(); }
    x.fillStyle = '#ff7a1a'; x.fillRect(0, 0, 128, 70);                       // Nose orange
    x.fillStyle = '#f2f4f6'; x.fillRect(0, 442, 128, 70);                     // Tail hell
    x.fillStyle = '#ffffff'; x.font = 'bold 40px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(64, 256); x.rotate(-Math.PI / 2); x.fillText('WHITEOUT', 0, 0); x.restore();
  } else {
    x.fillStyle = '#15161a'; x.fillRect(0, 0, 128, 512);
    x.fillStyle = '#ff7a1a'; for (let k = 0; k < 4; k++) { const y = 90 + k * 90; x.beginPath(); x.moveTo(10, y + 50); x.lineTo(64, y); x.lineTo(118, y + 50); x.lineTo(118, y + 72); x.lineTo(64, y + 22); x.lineTo(10, y + 72); x.fill(); }
    x.fillStyle = '#f2c230'; x.fillRect(0, 0, 128, 40);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
const sm = (x) => x * x * (3 - 2 * x);

// Griffe (lokal: x = Zehenkante, y = hoch, z = Boardlänge, Nose bei -z): Hand 0 = vordere, 1 = hintere Hand
const GRAB_POSE = {
  Indy: { hand: 1, p: [0.2, 0.22, 0.06], lean: 0.5, tz: 0.05 },
  Melon: { hand: 0, p: [-0.16, 0.22, -0.06], lean: 0.32, tz: -0.08 },
  Nose: { hand: 0, p: [0.06, 0.2, -0.72], lean: 0.45, tz: -0.62 },
  Tail: { hand: 1, p: [0.06, 0.2, 0.72], lean: 0.45, tz: 0.62 },
};
export function createRider(scene, opts = {}) {
  const KITM=!!opts.kite, SURFM = !!opts.surf || KITM;   // Surfmodus: Surfboard, Neopren, barfuß, ohne Helm/Brille
  const root = new THREE.Group(), pivot = new THREE.Group(), lean = new THREE.Group();
  root.add(pivot); pivot.position.y = 0.85; pivot.add(lean); lean.position.y = -0.85;
  scene.add(root);
  // ---- Board (≈ 88 % der Körpergröße): Taille, runde Spitzen, hochgebogen; Ober- und Unterseite mit eigenem Design
  const board = new THREE.Group(); lean.add(board);
  // Sandboard: Form, Design und Bindungen aus der Board-Werkstatt (rein optisch)
  const BMOD = SURFM ? null : createBoardModel(opts.design);
  let bm;
  if (BMOD) { board.add(BMOD.group); bm = BMOD.deck; }
  else {
    const deck = KITM ? boardGeo(1.42,.43,.045,false,true) : boardGeo(2.05, 0.52, 0.065, true);
    const topMat = new THREE.MeshStandardMaterial({ map: deckTex(false, SURFM,KITM), roughness: 0.3, metalness: 0.05 }), baseMat = new THREE.MeshStandardMaterial({ map: deckTex(true, SURFM,KITM), roughness: 0.5 }), edgeMat = M(0xf3efe6, 0.35);
    bm = new THREE.Mesh(deck, [topMat, baseMat, edgeMat]); bm.castShadow = true; board.add(bm);
  }
  if (SURFM && !KITM) {
    bm.position.z = -0.2;   // Nose weiter vorn, hinterer Fuß nahe am Tail
    // drei Finnen unter dem Tail, Leash zum hinteren Fuß
    const finM = M(0x1f3a44, 0.4);
    for (const [fx, fz, sc] of [[0, 0.86, 1], [-0.15, 0.74, 0.8], [0.15, 0.74, 0.8]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.08 * sc, 0, 0, 0.06 * sc, 0, -0.12 * sc, 0.07 * sc], 3)); g.computeVertexNormals(); const f = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x1f3a44, roughness: 0.4, side: THREE.DoubleSide })); f.position.set(fx, 0.005, fz - 0.2); board.add(f); void finM; }
  }
  // Bindungen: Grundplatte, Highback hinter der Ferse, zwei Riemen; Boots fest darin
  const bind = M(0x22252b, 0.5);   // Kite: Fußschlaufe
  const feet = [-0.26, 0.26];
  // Duck-Stance: vordere Bindung +15°, hintere -12° gedreht; Grundplatte mit Drehscheibe
  for (const z of feet) {
    if (!SURFM) continue;   // Sandboard: Bindungen und Boots kommen mit dem Board-Modell
    {   // barfuß auf dem Deck, Füße quer zum Board
      const fg = new THREE.Group(); fg.position.z = z; fg.rotation.y = z < 0 ? -0.15 : 0.2; board.add(fg);
      const skinF = M(0xc98e68, 0.7); fg.add(box(0.26, 0.06, 0.1, skinF, 0.01, 0.095, 0), box(0.1, 0.1, 0.09, skinF, -0.06, 0.15, 0));
      if(KITM)fg.add(box(.095,.06,.145,bind,.045,.15,0));
    }
  }
  // ---- Körper: weite Jacke, Baggy-Hose, Helm mit Brille, Handschuhe
  const F = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, flatShading: true });
  // Sahara: helle, lockere Leinenkleidung, Halstuch, Sonnenkappe statt Helm; sonst Winterjacke und Helm
  const SAND = THEME.id === 'sahara' && !SURFM;
  // opts.jacket: eigene Jackenfarbe (z. B. für Renngegner), sonst wie bisher
  const jacket = opts.jacket != null ? F(opts.jacket, 0.85) : SURFM ? F(0x1f3a44, 0.75) : F(SAND ? 0xe6dfd1 : 0xff5a1a, 0.85), jacketD = opts.jacket != null ? F(0x2b3340, 0.85) : SURFM ? F(0x2fb3a8, 0.7) : F(SAND ? 0xb85a32 : 0x2b3340, 0.85), pants = SURFM ? F(0x1f3a44, 0.75) : F(SAND ? 0x4b5b64 : 0x56606e, 0.9), pantsD = SURFM ? F(0xc98e68, 0.7) : F(SAND ? 0x3e4c54 : 0x3c444f, 0.92), helmet = SURFM ? F(0x3b2a1e, 0.9) : F(SAND ? 0xe6dfd1 : 0xf0f2f4, 0.6, 0), goggle = SAND ? F(0xc8923e, 0.14, 0.55) : F(0xff9a2a, 0.08, 0.9), frame = F(0x15161a, 0.5), glove = SURFM ? F(0xc98e68, 0.7) : F(SAND ? 0x3a4046 : 0x1b1d22, 0.85), skin = F(0xe2a97f, 0.7);
  // Baggy-Hose: weite, nach unten ausgestellte Beine, Stoff staucht sich über den Boots
  const thigh = [tlimb(0.135, 0.125, pants), tlimb(0.135, 0.125, pants)], shin = [tlimb(0.13, 0.15, pants), tlimb(0.13, 0.15, pants)];
  const cuffs = [new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.12, 8), pantsD), new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.12, 8), pantsD)];
  for (const c of cuffs) c.castShadow = true;
  const pelvis = box(0.3, 0.24, 0.44, pants);
  const torso = new THREE.Group();   // weite Jacke bis über die Hüfte, Kapuze, Reißverschluss, abgesetzte Schultern
  { const g = new THREE.CylinderGeometry(0.2, 0.235, 0.66, 8, 2); g.translate(0, 0.25, 0); g.scale(0.85, 1, 1.18); const j = new THREE.Mesh(g, jacket); j.castShadow = true; torso.add(j);
    const yoke = new THREE.CylinderGeometry(0.205, 0.2, 0.16, 8); yoke.translate(0, 0.5, 0); yoke.scale(0.88, 1, 1.2); torso.add(new THREE.Mesh(yoke, jacketD));
    torso.add(box(0.42, 0.07, 0.56, jacketD, 0, -0.07, 0));                 // Bund
    torso.add(box(0.02, 0.5, 0.04, jacketD, 0.185, 0.25, 0.0));              // Reißverschluss
    const hood = new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6); hood.scale(0.8, 0.7, 1.3); hood.translate(-0.12, 0.56, 0); if (!SURFM) torso.add(new THREE.Mesh(hood, jacket));
    torso.add(box(0.24, 0.1, 0.32, jacketD, 0.03, 0.6, 0)); }            // Kragen
  if(KITM)torso.add(box(.42,.17,.48,F(0xb65a40),0,.06,0)); // hip harness
  const head = new THREE.Group();
  head.add(box(0.2, 0.13, 0.19, skin, 0.02, -0.01, 0));
  { const hg = new THREE.SphereGeometry(0.165, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62); hg.scale(1.05, 1, 0.98); hg.translate(-0.01, 0.06, 0); const hm = new THREE.Mesh(hg, helmet); hm.castShadow = true; head.add(hm);
    if (!SURFM) head.add(box(0.06, 0.035, 0.24, helmet, 0.15, 0.07, 0));                // Schirmkante
    const band = new THREE.CylinderGeometry(0.172, 0.172, 0.07, 12, 1, true); band.translate(0, 0.06, 0); if (!SURFM) head.add(new THREE.Mesh(band, frame));   // Brillenband
    const lens = new THREE.CylinderGeometry(0.178, 0.178, 0.085, 12, 1, true, -0.95, 1.9); lens.rotateY(Math.PI / 2); lens.translate(0.002, 0.065, 0); if (!SURFM) head.add(new THREE.Mesh(lens, goggle)); }
  const upper = [tlimb(0.085, 0.08, jacket), tlimb(0.085, 0.08, jacket)], fore = [tlimb(0.08, 0.085, jacket), tlimb(0.08, 0.085, jacket)];
  const hands = [box(0.13, 0.13, 0.13, glove), box(0.13, 0.13, 0.13, glove)];
  lean.add(...thigh, ...shin, ...cuffs, pelvis, torso, head, ...upper, ...fore, ...hands);
  // El Silbón (im Menü wählbar): GLB-Figur folgt denselben Gelenkpunkten, der Voxel-Körper wird ausgeblendet
  const body = [...thigh, ...shin, ...cuffs, pelvis, torso, head, ...upper, ...fore, ...hands];
  const V = () => new THREE.Vector3(), PT = { handW: [0, 0], hip: V(), neck: V(), head: V(), hips: [V(), V()], knees: [V(), V()], ankles: [V(), V()], shoulders: [V(), V()], elbows: [V(), V()], hands: [V(), V()], headYaw: 0 };
  // je Skin eine eigene GLB-Figur (wird beim ersten Wählen geladen); silb ist die gerade gezeigte
  const figs = {}; let silb = null, skinOn = false;
  const showSkin = () => { const on = skinOn && !!silb?.ready; for (const m of body) m.visible = !on; for (const f of Object.values(figs)) f.holder.visible = on && f === silb; };
  function setSkin(v) { skinOn = !!v; if (skinOn) silb = figs[v] ??= attachSilbon(lean, { face: Math.PI / 2, leg: 0.9, onReady: showSkin, skin: v }); showSkin(); }
  if (opts.skin) setSkin(opts.skin);

  const bar=KITM?new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.59,8),M(0xe4cabb,.45)):null;
  const barAxis=new THREE.Vector3(0,0,1), barPos=new THREE.Vector3(.35,1.3,0);
  if(bar)lean.add(bar);
  const localPull=new THREE.Vector3(), qWorld=new THREE.Quaternion();
  const S = { crouch: 0.2, edge: 0, brake: 0, visFlip: 0, sw: false, up: new THREE.Vector3(0, 1, 0), grab: 0, armT: 0, crashR: [0, 0, 0], airT: 0, airPitch: 0, cv: 0, pre: 0, landLean: 0, armDrop: 0, armUp: 0, wobT: 0, wasAir: false };
  const qUp = new THREE.Quaternion(), qYaw = new THREE.Quaternion(), n = new THREE.Vector3();
  const A = new THREE.Vector3(), H = new THREE.Vector3(), K = new THREE.Vector3(), hip = new THREE.Vector3(), top = new THREE.Vector3(), sh = new THREE.Vector3(), el = new THREE.Vector3(), hd = new THREE.Vector3();
  const toe = new THREE.Vector3(1, 0, 0), down = new THREE.Vector3(0.3, -1, 0);
  let t = 0;
  const DYN = createBodyDyn(), tq0 = new THREE.Quaternion();
  // Arm-Physik: beide Hände hängen als gedämpfte Federn an den Schultern (Weltkoordinaten, siehe arm-sim.js)
  const armSim = [createArmSim(), createArmSim()], shW = [0, 0, 0], tgW = [0, 0, 0], aw = new THREE.Vector3(), exact = new THREE.Vector3();
  // Ellbogen zeigen nach außen, unten und etwas nach hinten (statt alle gerade nach unten)
  const elbowDir = [new THREE.Vector3(-0.35, -1, -0.5).normalize(), new THREE.Vector3(-0.35, -1, 0.5).normalize()];

  /** Werkstatt-Design: Board, Bindungen und Farben von Jacke, Akzent, Kappe/Helm und Brille (Formen bleiben gleich) */
  function applyDesign(dIn) {
    if (SURFM) return; const d = sanitize(dIn); BMOD.apply(d);
    if (opts.jacket == null) { jacket.color.set(d.rider.main); jacketD.color.set(d.rider.accent); }
    helmet.color.set(d.rider.helmet); goggle.color.set(d.rider.goggle);
  }
  if (opts.design) applyDesign(opts.design);
  return {
    root, applyDesign, setSkin,
    /** Schatten an/aus (z. B. für weit entfernte Renngegner, spart einen Zeichendurchgang je Teil) */
    setShadow(v) { if (root.userData.sh === v) return; root.userData.sh = v; root.traverse((o) => { if (o.isMesh) o.castShadow = v; }); },
    get position() { return root.position; },
    /** Geist (Bestzeit-Wiederholung): durchscheinend, wirft keinen Schatten */
    makeGhost(opacity = 0.38) { root.traverse((o) => { if (!o.isMesh) return; o.castShadow = false; const ms = Array.isArray(o.material) ? o.material : [o.material]; o.material = ms.map((m) => { const c = m.clone(); c.transparent = true; c.opacity = opacity; c.depthWrite = false; return c; }); if (o.material.length === 1) o.material = o.material[0]; }); },
    set visible(v) { root.visible = v; },
    get visible() { return root.visible; },
    reset() { S.sw = false; S.visFlip = 0; S.crashR = [0, 0, 0]; DYN.reset(); armSim[0].reset(); armSim[1].reset(); },
    onLand(e) {
      if (e.sw) S.sw = !S.sw; S.visFlip = wrap(S.visFlip);
      // Landung: in die Knie federn (je härter, desto tiefer), Oberkörper nickt nach vorn, Arme schwingen runter
      const h = e.hard ?? 0, air = e.air ?? 0;
      if (air > 0.2) { S.cv = (S.cv ?? 0) + Math.min(9, 2.5 + h * 0.4); S.landLean = Math.min(0.55, 0.08 + h * 0.025); const kd = -Math.min(1.6, 0.4 + h * 0.06); armSim[0].kick(0, kd, 0); armSim[1].kick(0, kd * 0.85, 0); }
      if (e.wobbly || e.grade === 'unsicher') S.wobT = 1;
    },
    update(dt, P) {
      t += dt;
      const air = !P.ground && P.crash <= 0 && !P.rail, crash = P.crash > 0, sf = Math.min(1, P.speed / 12);
      // Ausrichtung: am Boden nach der Hangneigung, in der Luft nach oben
      if (P.ground && P.nrm) n.set(P.nrm[0], P.nrm[1], P.nrm[2]);   // Surfmodus: Normale der bewegten Wasseroberfläche
      else if (P.ground) { const e = 0.6, hx = heightAt(P.x + e, P.z) - heightAt(P.x - e, P.z), hz = heightAt(P.x, P.z + e) - heightAt(P.x, P.z - e); n.set(-hx, 2 * e, -hz).normalize(); } else n.set(0, 1, 0);
      S.up.lerp(n, 1 - Math.exp(-(P.ground ? 14 : 4) * dt)).normalize();
      qUp.setFromUnitVectors(Y, S.up); qYaw.setFromAxisAngle(Y, P.yaw + (S.sw ? Math.PI : 0));
      root.position.set(P.x, P.y, P.z); root.quaternion.multiplyQuaternions(qUp, qYaw);
      // Salto um die Querachse, nach der Landung weich zurück
      if (air) S.visFlip = P.flip; else S.visFlip = damp(S.visFlip, 0, 10, dt);
      // Haltung: Hocke bei Tempo/Landung, Kantengewicht in Kurven, Rutschen beim Bremsen
      const side = S.sw ? -1 : 1;
      const tc = crash ? (P.crash < 0.75 ? 0.95 - (0.75 - P.crash) * 0.9 : 0.5 + 0.4 * Math.abs(Math.sin(t * 6.5)) * Math.min(1, (Math.abs(P.crashSpin[0]) + Math.abs(P.crashSpin[2])) / 8)) : air ? 0.55 + Math.min(0.35, P.air * 0.5) : 0.18 + P.tuck * 0.45 + P.landDip * 1.4 + P.brake * 0.25;
      // Sprungablauf: Absprung (Beine strecken), in der Luft Knie anziehen, kurz vor dem Boden Beine zum Boden strecken
      if (air && !S.wasAir) { S.airT = 0; S.cv = (S.cv ?? 0) - 3.2; }
      S.wasAir = air; if (air) S.airT += dt;
      let tgt = Math.min(1, tc), pre = 0;
      if (air && !P.rail) {
        const gh = heightAt(P.x, P.z), tg = P.vy < 0 ? (P.y - gh) / Math.max(0.5, -P.vy) : 9;
        pre = tg < 0.32 ? sm(1 - tg / 0.32) : 0;
        const tuckA = sm(Math.min(1, Math.max(0, (S.airT - 0.06) / 0.3)));
        tgt = 0.3 + (0.45 + Math.min(0.25, P.air * 0.2)) * tuckA;   // Knie hoch
        S.tuckA = tuckA * (1 - pre);
        tgt += (0.32 - tgt) * pre;                                   // zur Landung strecken
        // Board folgt der Flugkurve, vor der Landung passt es sich dem Hang an
        const hv = Math.hypot(P.vx, P.vz), ap = Math.max(-0.35, Math.min(0.35, Math.atan2(P.vy, Math.max(4, hv)) * 0.55));
        const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), sl = Math.atan2(heightAt(P.x + fx * 1.2, P.z + fz * 1.2) - heightAt(P.x - fx * 1.2, P.z - fz * 1.2), 2.4);
        const want = Math.abs(P.flip) > 0.6 ? 0 : ap + (sl - ap) * pre;
        S.airPitch = damp(S.airPitch ?? 0, want, 6, dt);
      } else { S.airPitch = damp(S.airPitch ?? 0, 0, 14, dt); S.tuckA = 0; }
      S.pre = pre;
      // Hocke als Feder: federt bei Absprung und Landung über und schwingt aus
      const kS = 100, cS = 2 * Math.sqrt(kS) * 0.45;
      S.cv = (S.cv ?? 0) + ((tgt - S.crouch) * kS - S.cv * cS) * dt; S.crouch = Math.max(0, Math.min(1.15, S.crouch + S.cv * dt));
      S.landLean = damp(S.landLean ?? 0, 0, 4, dt); S.armDrop = damp(S.armDrop ?? 0, 0, 5, dt); S.armUp = damp(S.armUp ?? 0, 0, 3, dt);
      S.wobT = Math.max(0, (S.wobT ?? 0) - dt * 1.2);
      S.edge = damp(S.edge, air || crash ? 0 : P.steerS * 0.4 * sf * side + P.brake * -0.22 + (KITM && P.kite ? -Math.max(-.25,Math.min(.25,(P.kite.ax*Math.cos(P.yaw)-P.kite.az*Math.sin(P.yaw))*.035)):0), 8, dt);
      S.brake = damp(S.brake, P.brake, 6, dt);
      // Grab: echter Griff ans Board (zweiter Finger); Griff-Art bleibt beim Loslassen stehen, bis die Hand zurück ist
      if (air && P.grab > 0.3 && P.grabName) S.gType = P.grabName;
      S.grab = damp(S.grab, air && P.grab > 0.3 && !P.rail ? 1 : 0, 14, dt);
      const G0 = GRAB_POSE[S.gType] ?? GRAB_POSE.Indy, gk = S.grab;
      // Retten: Arme rudern, Oberkörper wackelt
      S.save = damp(S.save ?? 0, P.save ? 1 : 0, 16, dt);
      S.rail = damp(S.rail ?? 0, P.rail ? 1 : 0, 12, dt);
      lean.rotation.set(0, (P.two ? P.skidVis : S.brake * 0.9) + S.rail * 1.45, -S.edge + S.save * Math.sin(t * 21) * 0.28 + S.wobT * Math.sin(t * 13) * 0.22);
      // Sturz in drei Phasen: überschlagen (Drehung aus der Physik), flach liegen bleiben, aufstehen
      let getUp = 0, tumble = 0;
      if (crash) {
        const sp = P.crashSpin, mot = Math.abs(sp[0]) + Math.abs(sp[1]) + Math.abs(sp[2]);
        tumble = Math.min(1, mot / 9); getUp = Math.max(0, Math.min(1, (0.75 - P.crash) / 0.75));
        if (!S.crashing) { S.crashing = true; S.crashR = [0, 0, 0]; S.upTurn = false; }
        for (let i = 0; i < 3; i++) S.crashR[i] += sp[i] * dt * 0.6;
        if (getUp <= 0) {
          // wenn der Schwung nachlässt: Körper legt sich flach in den Sand (Rücken, Bauch oder Seite – was am nächsten liegt)
          const k = (1 - tumble) * (1 - Math.exp(-5 * dt)), HP = Math.PI / 2;
          const rx = S.crashR[0], rz = S.crashR[2], lieX = Math.round((rx - HP) / Math.PI) * Math.PI + HP, lieZ = Math.round(rz / Math.PI) * Math.PI;
          const sideLie = Math.abs(wrap(rz)) > 0.9 && Math.abs(wrap(rz)) < 2.3;
          if (sideLie) { S.crashR[2] += ((Math.round((rz - HP) / Math.PI) * Math.PI + HP) - rz) * k; S.crashR[0] += (Math.round(rx / Math.PI) * Math.PI - rx) * k; }
          else { S.crashR[0] += (lieX - rx) * k; S.crashR[2] += (lieZ - rz) * k; }
        } else if (!S.upTurn) { S.upTurn = true; S.crashR = S.crashR.map(wrap); S.upFrom = S.crashR.slice(); }
        const e = getUp > 0 ? sm(getUp) : 0, R0 = getUp > 0 ? S.upFrom : S.crashR;
        pivot.rotation.set(R0[0] * (1 - e), R0[1] * (1 - e), R0[2] * (1 - e));
        // Körper liegt auf dem Boden statt in Hüfthöhe zu schweben: absenken, je flacher er liegt
        const q = pivot.quaternion, upY = 1 - 2 * (q.x * q.x + q.z * q.z);
        pivot.position.y = 0.85 - 0.6 * Math.min(1, 1 - upY) - 0.12 * Math.max(0, -upY);
      } else { S.crashing = false; S.crashR = [0, 0, 0]; pivot.rotation.set(S.visFlip + S.airPitch, 0, 0); pivot.position.y = 0.85; }
      // Beine (IK)
      // Körperdynamik: Trägheit aus der echten Beschleunigung (Landen, Bremsen, Kurven, Bodenwellen, freier Fall)
      const D = DYN.update(dt, P, tq0.copy(root.quaternion));
      const c = Math.max(0, Math.min(1, S.crouch - D.hip.y * 2.4)), hipH = 0.82 - c * 0.34 - Math.max(gk * 0.3, (S.tuckA ?? 0) * 0.16), hx = -0.06 * c + S.edge * 0.12 + D.hip.x * 0.8, hz = D.hip.z * 0.8;
      hip.set(hx, 0.2 + hipH, hz);
      for (let i = 0; i < 2; i++) {
        A.set(-0.03, 0.24, feet[i]); H.set(hx, hip.y, feet[i] * 0.55 + hz);
        joint(A, H, 0.45, 0.45, toe, K); span(shin[i], A, K); span(thigh[i], K, H);
        PT.ankles[i].copy(A); PT.knees[i].copy(K); PT.hips[i].copy(H);
        cuffs[i].position.set(A.x, A.y - 0.06, A.z);
      }
      pelvis.position.copy(hip); pelvis.position.y -= 0.08; pelvis.rotation.set(0, 0, 0);
      // Oberkörper nach vorne/zur Kante geneigt
      const lf = 0.2 + c * 0.36 + S.edge * 0.3 + gk * G0.lean + S.landLean + S.pre * 0.12;
      // Oberkörper hängt weicher an der Hüfte als die Beine: er schwingt bei Ruck, Kurve und Landung nach und fängt sich
      top.set(Math.sin(lf) * 0.56 + D.torso.x * 1.1, Math.cos(lf) * 0.56 + D.torso.y * 0.5 + D.breathe * 0.004, D.torso.z * 1.3 + gk * G0.tz).setLength(0.56).add(hip);
      torso.position.copy(hip); torso.quaternion.setFromUnitVectors(Y, tv.copy(top).sub(hip).normalize());
      // Kopf bleibt ruhiger als der Rumpf (Blick stabil zum Horizont)
      hd.copy(top).addScaledVector(tv.set(Math.sin(lf * 0.6), Math.cos(lf * 0.6), 0), 0.1).addScaledVector(tv.set(D.torso.x, 0, D.torso.z), -0.35);
      head.position.copy(hd); head.rotation.set(0, 1.15 - S.brake * 0.4, -lf * 0.5);
      PT.hip.copy(hip); PT.neck.copy(top); PT.head.copy(hd); PT.headYaw = 1.15 - S.brake * 0.4;
      // Arme: Balance, beim Carven mitgehen, in der Luft Grab an der Kante
      const wob = Math.sin(t * 2.3) * 0.04 * sf;
      if(bar){
        barPos.set(top.x+.32,top.y-.20,0);
        if(P.kite){lean.getWorldQuaternion(qWorld).invert();localPull.set(...P.kite.offset).applyQuaternion(qWorld);
          barAxis.set(-localPull.z,0,localPull.x).normalize();if(barAxis.z<0)barAxis.negate();if(barAxis.lengthSq()<.01)barAxis.set(0,0,1);}
        bar.position.copy(barPos);bar.quaternion.setFromUnitVectors(Y,barAxis);
      }
      for (let i = 0; i < 2; i++) {
        const z = i ? 0.25 : -0.25, f = i ? 1 : -1;
        sh.set(top.x - 0.05, top.y - 0.08, z);
        // Balance-Arme (Sandboard-Haltung): vordere Hand zeigt leicht Richtung Nose, hintere hängt locker an der Hüfte.
        // Tiefer in der Hocke gehen sie nach vorn, beim Kanten auf die Gegenseite, in der Luft weit nach außen und oben
        // (Gleichgewicht), kurz vor der Landung nach vorn. Bei schnellen Drehungen werden sie angezogen.
        // Nachschwingen, Durchsacken und Hochreißen macht danach die Feder-Physik (armSim).
        const tuck = 1 - Math.min(0.55, Math.abs(D.yawRate) * 0.07), airK = air ? 1 : 0, osc = air ? Math.sin(S.airT * 3.1 + i * 1.3) * 0.07 : 0;
        const bal = new THREE.Vector3(
          0.16 + c * 0.12 + S.edge * 0.35 + S.pre * 0.2 + (i ? -0.06 : 0.06) + airK * 0.04,
          -0.46 + c * 0.08 + Math.abs(S.edge) * 0.18 + airK * (0.3 + osc) + S.pre * 0.08 + S.wobT * (0.25 + Math.sin(t * 15 + i * 2.5) * 0.3) + wob,
          (i ? 0.16 : -0.18) * tuck + f * (Math.abs(S.edge) * 0.12 + airK * (0.2 - S.pre * 0.1)) * tuck);
        hd.copy(sh).add(bal);
        if (gk > 0.01) {
          // greifende Hand ans Board, die andere Hand weit nach oben/außen (Stil)
          if (i === G0.hand) hd.lerp(tv.set(G0.p[0], G0.p[1], G0.p[2]), gk);
          else hd.lerp(tv.set(sh.x - 0.22, sh.y + 0.52, z * 1.7), gk * 0.9);
        }
        if (S.save > 0.05) hd.lerp(tv.set(sh.x + 0.1, sh.y + 0.25 + Math.sin(t * 17 + i * 2) * 0.25, z * 2.4), S.save);
        if(bar && !crash)hd.copy(barPos).addScaledVector(barAxis,f*.27);
        if (crash) {
          // Arme rudern beim Überschlagen, liegen dann ausgebreitet im Sand; beim Aufstehen stützen sie sich ab
          const ph = t * (8.5 + i * 1.9) + i * 2.1, amp = 0.12 + 0.38 * tumble;
          tv.set(sh.x + 0.1 + Math.sin(ph) * amp * 0.7, sh.y - 0.05 + Math.cos(ph * 0.8) * amp * 1.2 - (1 - tumble) * 0.18, z * (2.1 - (1 - tumble) * 0.2) + f * Math.sin(ph * 1.3) * amp * 0.4);
          if (getUp > 0) { const g2 = sm(getUp); const push = Math.sin(Math.min(1, getUp * 1.6) * Math.PI); tv.lerp(hd, g2); tv.y -= push * 0.35; tv.x += push * 0.15; }
          hd.copy(tv);
        }
        // Feder-Physik in Weltkoordinaten; die greifende Hand (Grab) und die Kite-Stange bleiben exakt am Ziel
        exact.copy(hd);
        if (i === 0) lean.updateWorldMatrix(true, false);
        aw.copy(sh).applyMatrix4(lean.matrixWorld); shW[0] = aw.x; shW[1] = aw.y; shW[2] = aw.z;
        aw.copy(hd).applyMatrix4(lean.matrixWorld); tgW[0] = aw.x; tgW[1] = aw.y; tgW[2] = aw.z;
        const pw = armSim[i].step(dt, shW, tgW, crash ? 1 : 0);
        hd.copy(lean.worldToLocal(aw.set(pw[0], pw[1], pw[2])));
        if (bar && !crash) hd.copy(exact); else if (i === G0.hand && gk > 0.01) hd.lerp(exact, gk);
        joint(sh, hd, 0.31, 0.3, elbowDir[i], el); span(upper[i], sh, el); span(fore[i], el, hd); hands[i].position.copy(hd);
        PT.shoulders[i].copy(sh); PT.elbows[i].copy(el); PT.hands[i].copy(hd);
        PT.handW[i] = i === G0.hand ? gk : 0;   // nur die greifende Hand muss genau ans Board
      }
      if (skinOn && silb?.ready) silb.pose(PT);
    },
    barPoint(side,out) { return lean.localToWorld(out.copy(barPos).addScaledVector(barAxis,side*.25)); },
    /** Weltposition eines Punktes am Board (lokal: x = Kante, z = Länge) */
    boardPoint(x, z, out) { return lean.localToWorld(out.set(x, 0.01, z)); },
    /** Gelenkpunkte (zum Prüfen) */
    get pose() { return PT; },
    /** Körperdynamik (zum Prüfen) */
    get dyn() { return DYN.out; },
    get edge() { return S.edge; },
    get sw() { return S.sw; },
  };
}
