// Desert Freestyle: Trickwertung, Combos, Ränge, lokale Spielerprofile, Bestenliste und Ergebnis-Codes.
// Reine Logik ohne Grafik (in Node testbar). Die Fahrphysik liefert nur ihre Ereignisse (Landung, Rail, Sturz).

export const TIME = 90;   // Sekunden pro Durchgang

// ---------- Grundpunkte
const SPIN = { 180: 150, 360: 350, 540: 650, 720: 1000, 900: 1500 };
/** Punkte für eine Drehung in Grad (ab 1080 je halbe Drehung +700) */
export function spinPoints(deg) {
  const d = Math.floor(Math.abs(deg) / 180) * 180;
  if (d < 180) return 0;
  return SPIN[d] ?? 1500 + ((Math.min(d, 1440) - 900) / 180) * 700;
}
/** Punkte für Saltos: 1 = 800, 2 = 2.000, jeder weitere +1.600 */
export function flipPoints(n) { n = Math.max(0, Math.floor(n)); return n === 0 ? 0 : n === 1 ? 800 : 2000 + (Math.min(n, 4) - 2) * 1600; }
/** Drehung und Salto in einem Sprung: +25 % auf die Summe */
export const COMBINED = 0.25;
/** Gerade Sprünge ohne Drehung zählen nur ab 1 s Luft als kleiner Trick (hält die Combo, erhöht sie nicht) */
export const AIR = { min: 1.0, pts: 100 };
/** Rails: Grundwert plus Dauer, Eisenrohr schwerer als Holzbox, mit Ollie abspringen +20 % */
export const RAIL = { min: 0.3, base: 60, perS: 260, maxS: 4, kind: { box: 1, rail: 1.2 }, pop: 0.2 };
export function railPoints(time, kind = 'rail', popped = false) {
  if (time < RAIL.min) return 0;
  return Math.round((RAIL.base + RAIL.perS * Math.min(time, RAIL.maxS)) * (RAIL.kind[kind] ?? 1) * (popped ? 1 + RAIL.pop : 1));
}
export const LAND = { perfekt: 1.5, sauber: 1.2, unsicher: 0.7, sturz: 0 };
export const LAND_NAME = { perfekt: 'Perfekt', sauber: 'Sauber', unsicher: 'Wackelig', sturz: 'Sturz' };
/** Wiederholung: jede gleiche Ausführung unter den letzten 10 Tricks kostet 30 %, höchstens bis auf 20 % */
export const REPEAT = { look: 10, k: 0.7, min: 0.2 };
/** Combo: jeder neue, andere Sprung +0,5, ein Rail +0,25 (verbindet Sprünge); höchstens ×5; erlischt nach 4 s am Boden ohne Trick */
export const COMBO = { step: 0.5, railStep: 0.25, max: 5, window: 4 };

/** Motorrad: Freihand-Pose in der Luft (je länger gehalten, desto mehr) */
export function posePoints(pose, time = 0) { return pose ? Math.round((pose === 'Superman' ? 700 : 400) + Math.min(1.5, time) * 400) : 0; }
/** Motorrad: Wheelie am Boden (ab 0,6 s, je Sekunde mehr) */
export function wheeliePoints(time) { return time < 0.6 ? 0 : Math.round(150 + Math.min(6, time) * 160); }
/** Board: Grabs (in der Luft am Board greifen). Grundwert je Griff plus Haltedauer, zählt ab 0,25 s */
export const GRAB = { min: 0.25, perS: 320, maxS: 2, base: { Indy: 250, Melon: 300, Nose: 380, Tail: 380 } };
export function grabPoints(name, time = 0) {
  if (!name || time < GRAB.min) return 0;
  return Math.round((GRAB.base[name] ?? 250) + Math.min(GRAB.maxS, time) * GRAB.perS);
}
/** Name und Schlüssel eines Sprungtricks (Schlüssel = gleiche Ausführung) */
export function trickOf(e) {
  const spins = Math.floor((e.spins ?? 0) / 180) * 180, flips = Math.max(0, Math.round(e.flips ?? 0));
  const fl = flips ? `${flips === 2 ? 'Doppel-' : flips === 3 ? 'Dreifach-' : flips > 3 ? `${flips}× ` : ''}${(e.dir ?? 1) > 0 ? 'Backflip' : 'Frontflip'}` : '';
  const pose = e.pose || '';   // Motorrad: Freihand-Pose (No-Hander, Superman)
  const grab = (e.grabT ?? 0) >= GRAB.min && e.grab ? e.grab : '';   // Board: Grab
  const parts = []; if (pose) parts.push(pose); if (grab) parts.push(grab); if (spins) parts.push(String(spins)); if (fl) parts.push(fl);
  const name = parts.length ? parts.join(' ') : 'Big Air';
  return { name, key: `j${spins}.${flips}.${flips ? Math.sign(e.dir ?? 1) : 0}${pose ? `.${pose}` : ''}${grab ? `.g${grab}` : ''}`, spins, flips, pose, poseT: e.poseT ?? 0, grab, grabT: grab ? e.grabT : 0, air: !parts.length };
}
/** Grundwert eines Sprungs (vor Landung, Wiederholung und Combo) */
export function jumpBase(t, e) {
  if (t.air) return (e.air ?? 0) >= AIR.min ? AIR.pts : 0;
  const s = spinPoints(t.spins), f = flipPoints(t.flips), p = posePoints(t.pose, t.poseT), gr = grabPoints(t.grab, t.grabT), n = (s > 0) + (f > 0) + (p > 0) + (gr > 0);
  return Math.round((s + f + p + gr) * (n > 1 ? 1 + COMBINED + (gr > 0 && n > 2 ? COMBINED : 0) : 1));   // Grab mit Drehung und Salto: noch einmal +25 %
}

// ---------- Ein Durchgang: Punkte, Combo, Statistik
export function createSession({ time = TIME } = {}) {
  const S = {
    left: time, score: 0, mult: 1, chain: 0, chainN: 0, chainT: 0, lastKey: null, recent: [],
    best: { pts: 0, n: 0, mult: 1 }, bestTrick: null,
    stats: { tricks: 0, jumps: 0, rails: 0, perfekt: 0, sauber: 0, unsicher: 0, crashes: 0, flips: 0, maxSpin: 0 },
    over: false,
  };
  const repeatK = (key) => { const n = S.recent.filter((k) => k === key).length; return Math.max(REPEAT.min, REPEAT.k ** n); };
  function endChain() {
    if (S.chain > S.best.pts) S.best = { pts: S.chain, n: S.chainN, mult: S.chainMax ?? S.mult };
    S.mult = 1; S.chain = 0; S.chainN = 0; S.chainMax = 1; S.lastKey = null; S.chainT = 0;
  }
  /** einen gelungenen Trick verbuchen; raise = Combo darf steigen */
  function bank(key, name, base, landK, raise, keep = true, step = COMBO.step) {
    const rep = repeatK(key), m = S.mult, pts = Math.round(base * landK * rep * m);
    S.recent.push(key); if (S.recent.length > REPEAT.look) S.recent.shift();
    S.score += pts; S.chain += pts; S.chainN++; S.stats.tricks++;
    if (!S.bestTrick || pts > S.bestTrick.pts) S.bestTrick = { name, pts };
    if (raise && key !== S.lastKey) S.mult = Math.min(COMBO.max, S.mult + step);
    S.chainMax = Math.max(S.chainMax ?? 1, S.mult);
    S.lastKey = key; S.chainT = COMBO.window;
    const r = { name, pts, base, landK, rep, mult: m, next: S.mult, chain: S.chain };
    if (!keep) endChain();
    return r;
  }
  /** Landung aus der Physik ({ grade, air, spins, flips, dir, sw }); null, wenn es kein Trick war */
  S.land = function (e) {
    if (S.over || !e || e.grade === 'klein') return null;
    if (e.grade === 'sturz') { S.crash(); return null; }
    const t = trickOf(e), base = jumpBase(t, e);
    if (!base) return null;
    S.stats.jumps++; S.stats[e.grade] = (S.stats[e.grade] ?? 0) + 1; S.stats.flips += t.flips; S.stats.maxSpin = Math.max(S.stats.maxSpin, t.spins);
    // saubere Landungen halten die Combo, eine wackelige Landung zählt noch, beendet sie aber
    const r = bank(t.key, t.name, base, LAND[e.grade] ?? 1, !t.air, e.grade !== 'unsicher');
    return { ...r, grade: e.grade, kind: 'jump' };
  };
  /** Rail- oder Boxslide; popped = mit Ollie abgesprungen */
  S.rail = function (time, kind = 'rail', popped = false) {
    if (S.over) return null;
    const base = railPoints(time, kind, popped); if (!base) return null;
    S.stats.rails++;
    const r = bank(`r.${kind}`, kind === 'box' ? 'Boxslide' : 'Railslide', base, 1, true, true, COMBO.railStep);
    return { ...r, kind: 'rail', time, popped };
  };
  /** Motorrad: Wheelie; verbindet Sprünge wie ein Rail */
  S.wheelie = function (time) {
    if (S.over) return null;
    const base = wheeliePoints(time); if (!base) return null;
    const r = bank('w', 'Wheelie', base, 1, true, true, COMBO.railStep);
    return { ...r, kind: 'wheelie', time };
  };
  /** Combo von außen beenden (z. B. bei einem Neustart) */
  S.breakCombo = function () { if (S.chainN) endChain(); };
  /** Sturz: kein Punkt für den Trick, Combo endet */
  S.crash = function () { if (S.over) return; S.stats.crashes++; endChain(); };
  /** Zeit läuft; das Combo-Fenster nur am Boden (in der Luft und auf Rails bleibt es stehen) */
  S.tick = function (dt, onGround = true) {
    if (S.over) return false;
    S.left = Math.max(0, S.left - dt);
    if (S.chainN && onGround) { S.chainT -= dt; if (S.chainT <= 0) endChain(); }
    if (S.left <= 0) { S.over = true; return true; }
    return false;
  };
  /** Ergebnis: Combo-Kette zu Ende rechnen */
  S.finish = function () {
    endChain(); S.over = true;
    return { score: S.score, combo: S.best.pts, comboN: S.best.n, comboMult: S.best.mult, bestTrick: S.bestTrick, ...S.stats };
  };
  S.chainMax = 1;
  return S;
}

// ---------- Ränge (Grenzen aus Testfahrten, siehe docs/FREESTYLE.md)
export const RANKS = [
  { id: 'bronze', name: 'Bronze', min: 0 },
  { id: 'silber', name: 'Silber', min: 3000 },
  { id: 'gold', name: 'Gold', min: 7500 },
  { id: 'platin', name: 'Platin', min: 14000 },
  { id: 'diamant', name: 'Diamant', min: 22000 },
  { id: 'meister', name: 'Meister', min: 32000 },
  { id: 'legende', name: 'Legende', min: 45000 },
];
export function rankIndex(score) { let i = 0; while (i + 1 < RANKS.length && score >= RANKS[i + 1].min) i++; return i; }
/** Fortschritt zum nächsten Rang (0..1) und fehlende Punkte */
export function rankProgress(score) {
  const i = rankIndex(score), R = RANKS[i], N = RANKS[i + 1];
  if (!N) return { i, rank: R, next: null, need: 0, p: 1 };
  return { i, rank: R, next: N, need: N.min - score, p: Math.max(0, Math.min(1, (score - R.min) / (N.min - R.min))) };
}
/** Freischaltungen für die Board-Werkstatt (rein optisch) */
export const UNLOCKS = [
  null,
  { color: '#c3c9d1', colorName: 'Silber', pattern: 'raute', patternName: 'Rauten' },
  { color: '#d9a92e', colorName: 'Gold', pattern: 'strahlen', patternName: 'Sonnenstrahlen' },
  { color: '#e4ecef', colorName: 'Platin', pattern: 'kristall', patternName: 'Kristall' },
  { color: '#62d2f5', colorName: 'Diamant', pattern: 'facetten', patternName: 'Facetten' },
  { color: '#6a34a6', colorName: 'Meister-Violett', pattern: 'flammen', patternName: 'Flammen' },
  { color: '#0d0d10', colorName: 'Legenden-Schwarz', pattern: 'legende', patternName: 'Legende' },
];
/** ab welchem Rang ein Muster oder eine Farbe frei ist (0 = immer) */
export function unlockRank(kind, value) { const i = UNLOCKS.findIndex((u) => u && u[kind] === value); return i < 0 ? 0 : i; }

// ---------- Lokale Profile und Bestenliste (localStorage, versioniert und geprüft)
export const FS_KEY = 'whiteout-freestyle';
export const FS_VERSION = 2;
// Rekorde gehören zu einer Strecke: neue Läufe zählen für Red Dunes, alte Läufe bleiben als „alte Strecke“ erhalten
export const TRACKS = { 'red-dunes': 'Red Dunes', alt: 'Alte Strecke' };
export const CURRENT = 'red-dunes', LEGACY = 'alt';
const trk = (v) => (typeof v === 'string' && TRACKS[v] ? v : LEGACY);
export const LIMITS = { profiles: 8, imports: 40, runs: 10, name: 16, score: 9999999 };
const int = (v, max = LIMITS.score) => (Number.isFinite(+v) ? Math.max(0, Math.min(max, Math.round(+v))) : 0);
const str = (v, n, d = '') => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n) : d);
const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '2026-01-01');
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
let idN = 0;
const newId = (p = 'p') => `${p}${Date.now().toString(36)}${(idN++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
const blankStats = () => ({ runs: 0, tricks: 0, perfekt: 0, sauber: 0, unsicher: 0, crashes: 0, rails: 0, flips: 0, total: 0, bestCombo: 0, bestTrick: '', bestTrickPts: 0, maxSpin: 0 });
function cleanRun(r) { return { score: int(r?.score), combo: int(r?.combo), tricks: int(r?.tricks, 9999), date: day(r?.date), track: trk(r?.track) }; }
/** je Strecke höchstens LIMITS.runs Läufe, beste zuerst */
function topRuns(list) {
  const out = []; for (const k of Object.keys(TRACKS)) out.push(...list.filter((r) => r.track === k).sort((a, c) => c.score - a.score).slice(0, LIMITS.runs));
  return out.sort((a, c) => c.score - a.score);
}
function cleanProfile(p, i) {
  const st = p?.stats ?? {}, b = blankStats(), stats = {};
  for (const k of Object.keys(b)) stats[k] = typeof b[k] === 'string' ? str(st[k], 40) : int(st[k]);
  const runs = topRuns((Array.isArray(p?.runs) ? p.runs : []).map(cleanRun));
  const best = Math.max(int(p?.best), runs[0]?.score ?? 0), tb = {};
  // ohne Angaben je Strecke (alter Speicherstand): der bisherige Rekord gehört zur alten Strecke
  const raw = p?.trackBest && typeof p.trackBest === 'object' ? p.trackBest : { [LEGACY]: best };
  for (const k of Object.keys(TRACKS)) { const v = Math.max(int(raw[k]), ...runs.filter((r) => r.track === k).map((r) => r.score), 0); if (v > 0) tb[k] = v; }
  return { id: str(p?.id, 24) || newId(), name: str(p?.name, LIMITS.name) || `Spieler ${i + 1}`, best, trackBest: tb, runs, stats };
}
function cleanExt(e) { return { id: str(e?.id, 24) || newId('x'), name: str(e?.name, LIMITS.name) || 'Unbekannt', score: int(e?.score), rank: rankIndex(int(e?.score)), combo: int(e?.combo), date: day(e?.date), track: trk(e?.track), ext: true }; }
/** Rohdaten prüfen; alles Unbekannte fällt weg, fehlende Teile werden ergänzt */
export function sanitizeStore(raw) {
  const profiles = (Array.isArray(raw?.profiles) ? raw.profiles : []).slice(0, LIMITS.profiles).map(cleanProfile);
  const seen = new Set(); for (const p of profiles) { if (seen.has(p.id)) p.id = newId(); seen.add(p.id); }
  if (!profiles.length) profiles.push(cleanProfile({ name: 'Spieler 1' }, 0));
  const ext = (Array.isArray(raw?.ext) ? raw.ext : []).slice(0, LIMITS.imports).map(cleanExt);
  return { v: FS_VERSION, active: profiles.some((p) => p.id === raw?.active) ? raw.active : profiles[0].id, profiles, ext };
}
export function loadFS(storage = globalThis.localStorage) {
  let raw = null; try { raw = JSON.parse(storage?.getItem(FS_KEY) ?? 'null'); } catch { raw = null; }
  if (raw && typeof raw.v === 'number' && raw.v > FS_VERSION) raw = { ...raw };   // neuere Version: lesen, was bekannt ist
  return sanitizeStore(raw);
}
export function saveFS(st, storage = globalThis.localStorage) { try { storage?.setItem(FS_KEY, JSON.stringify(st)); return true; } catch { return false; } }
export const activeProfile = (st) => st.profiles.find((p) => p.id === st.active) ?? st.profiles[0];
export function addProfile(st, name) {
  if (st.profiles.length >= LIMITS.profiles) return st;
  const names = new Set(st.profiles.map((p) => p.name.toLowerCase()));
  let n = str(name, LIMITS.name) || 'Spieler', k = 2; const root = n.slice(0, LIMITS.name - 3);
  while (names.has(n.toLowerCase())) n = `${root} ${k++}`;
  const p = cleanProfile({ id: newId(), name: n }, st.profiles.length);
  return { ...st, profiles: [...st.profiles, p], active: p.id };
}
export function renameProfile(st, id, name) { const n = str(name, LIMITS.name); if (!n) return st; return { ...st, profiles: st.profiles.map((p) => (p.id === id ? { ...p, name: n } : p)) }; }
export function selectProfile(st, id) { return st.profiles.some((p) => p.id === id) ? { ...st, active: id } : st; }
export function removeProfile(st, id) {
  if (st.profiles.length <= 1) return st;
  const profiles = st.profiles.filter((p) => p.id !== id); if (profiles.length === st.profiles.length) return st;
  return { ...st, profiles, active: st.active === id ? profiles[0].id : st.active };
}
/** Rekord eines Profils auf einer Strecke */
export const trackBest = (p, track = CURRENT) => p.trackBest?.[track] ?? 0;
/** Lokale Bestenliste einer Strecke: alle Profile auf diesem Gerät, nach Rekord sortiert (importierte stehen getrennt) */
export function leaderboard(st, track = CURRENT) {
  return st.profiles.map((p) => ({ id: p.id, name: p.name, score: trackBest(p, track), rank: rankIndex(p.best), combo: p.stats.bestCombo, ext: false })).sort((a, b) => b.score - a.score);
}
/** Importierte Ergebnisse einer Strecke (extern, nicht verifiziert), nach Punkten sortiert */
export const externalBoard = (st, track = CURRENT) => st.ext.filter((e) => e.track === track).sort((a, b) => b.score - a.score);
/** Durchgang beim aktiven Profil eintragen */
export function recordRun(st, sum, date = today()) {
  const track = trk(sum.track ?? CURRENT), p0 = activeProfile(st), before = rankIndex(p0.best), run = cleanRun({ score: sum.score, combo: sum.combo, tricks: sum.tricks, date, track });
  const runs = topRuns([...p0.runs, run]);
  const s = { ...p0.stats };
  s.runs++; s.total = int(s.total + sum.score); s.tricks += int(sum.tricks, 9999); s.crashes += int(sum.crashes, 9999); s.rails += int(sum.rails, 9999); s.flips += int(sum.flips, 9999);
  for (const k of ['perfekt', 'sauber', 'unsicher']) s[k] += int(sum[k], 9999);
  s.bestCombo = Math.max(s.bestCombo, int(sum.combo)); s.maxSpin = Math.max(s.maxSpin, int(sum.maxSpin, 3600));
  if (sum.bestTrick && sum.bestTrick.pts > s.bestTrickPts) { s.bestTrick = str(sum.bestTrick.name, 40); s.bestTrickPts = int(sum.bestTrick.pts); }
  const prev = trackBest(p0, track), newBest = run.score > prev;
  const p = { ...p0, best: Math.max(p0.best, run.score), trackBest: { ...p0.trackBest, [track]: Math.max(prev, run.score) }, runs, stats: s };
  const next = { ...st, profiles: st.profiles.map((x) => (x.id === p.id ? p : x)) };
  const board = leaderboard(next, track), place = board.findIndex((r) => r.id === p.id) + 1, mine = runs.filter((r) => r.track === track);
  return { st: next, newBest, rankBefore: before, rankAfter: rankIndex(p.best), place, of: board.length, runPlace: mine.indexOf(run) + 1, prevBest: prev, track };
}

// ---------- Ergebnis-Code zum Kopieren und Einfügen (nicht serverseitig geprüft, nur gegen Tippfehler gesichert)
const PREFIX = 'WFS2', OLD = 'WFS1';
function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36).padStart(7, '0').slice(-7); }
const b64e = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
export function encodeResult({ name, score, combo, date = today(), track = CURRENT }) {
  const n = str(name, LIMITS.name) || 'Spieler', sc = int(score), body = b64e(JSON.stringify([n, sc, rankIndex(sc), int(combo), day(date), trk(track)]));
  return `${PREFIX}-${body}-${fnv(PREFIX + body)}`;
}
/** Code lesen; { ok, entry } oder { ok: false, error } */
export function decodeResult(code) {
  const c = String(code ?? '').trim().replace(/\s+/g, '');
  // WFS2 enthält die Strecke; ältere WFS1-Codes gehören zur alten Strecke
  const m = /^(WFS[12])-([A-Za-z0-9_-]{8,200})-([0-9a-z]{7})$/.exec(c);
  if (!m) return { ok: false, error: 'Das ist kein Ergebnis-Code.' };
  if (fnv(m[1] + m[2]) !== m[3]) return { ok: false, error: 'Der Code ist unvollständig oder verändert.' };
  let a; try { a = JSON.parse(b64d(m[2])); } catch { return { ok: false, error: 'Der Code ist beschädigt.' }; }
  if (!Array.isArray(a) || a.length !== (m[1] === OLD ? 5 : 6)) return { ok: false, error: 'Der Code ist beschädigt.' };
  const [name, score, rank, combo, date] = a, track = m[1] === OLD ? LEGACY : a[5];
  if (!TRACKS[track]) return { ok: false, error: 'Der Code gehört zu einer unbekannten Strecke.' };
  if (typeof name !== 'string' || !Number.isInteger(score) || score < 0 || score > LIMITS.score || !Number.isInteger(combo) || combo < 0 || combo > score + 1) return { ok: false, error: 'Der Code enthält ungültige Werte.' };
  if (rank !== rankIndex(score)) return { ok: false, error: 'Rang und Punkte passen nicht zusammen.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Der Code enthält ein ungültiges Datum.' };
  return { ok: true, entry: cleanExt({ name, score, combo, date, track }) };
}
/** Importierten Eintrag getrennt vom eigenen Fortschritt ablegen (doppelte werden erkannt) */
export function importResult(st, code) {
  const r = decodeResult(code); if (!r.ok) return { st, ...r };
  const e = r.entry, dup = st.ext.some((x) => x.name === e.name && x.score === e.score && x.date === e.date && x.track === e.track);
  if (dup) return { st, ok: false, error: 'Dieses Ergebnis ist schon importiert.' };
  if (st.profiles.some((p) => p.name === e.name && p.runs.some((r) => r.score === e.score && r.date === e.date))) return { st, ok: false, error: 'Das ist ein Ergebnis von diesem Gerät.' };
  const ext = [...st.ext, { ...e, id: newId('x') }].sort((a, b) => b.score - a.score).slice(0, LIMITS.imports);
  return { st: { ...st, ext }, ok: true, entry: e };
}
export function removeImport(st, id) { return { ...st, ext: st.ext.filter((e) => e.id !== id) }; }
