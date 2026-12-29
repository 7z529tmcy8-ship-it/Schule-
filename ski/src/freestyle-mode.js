// Desert Freestyle im Spiel: Menüzeile, Countdown, ein Lauf über die Strecke „Red Dunes“ bis ins Ziel, Neustart am
// letzten Kontrollpunkt nach einem Absturz, HUD, Ergebnisbildschirm, Rang-Enthüllung, Bestenliste, Spielerprofile und
// Ergebnis-Codes. Logik in freestyle.js (getestet). Es gibt keine sichtbare Uhr; nach 90 Sekunden endet der Lauf einfach.
import * as F from './freestyle.js';
import { PARK } from './terrain-sahara.js';
import { PARK_T, TRACK } from './fs-park.js';
import { pisteInfo } from './terrain.js';
import { LANDING } from './landing.js';

const de = (n) => Math.round(n).toLocaleString('de-DE');
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clock = (s) => { const c = Math.round(s); return `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; };

// ---------- Rang-Abzeichen: je Rang eine eigene Form (SVG, ohne Bilddateien)
let gid = 0;
const star = (n, r1, r2, rot = -Math.PI / 2, cx = 50, cy = 50) => Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i * Math.PI) / n, r = i % 2 ? r2 : r1; return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
const poly = (n, r, rot = -Math.PI / 2) => Array.from({ length: n }, (_, i) => { const a = rot + (i * 2 * Math.PI) / n; return `${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
const DUNE = (c, y = 60, w = 1) => `<path d="M${50 - 22 * w} ${y + 6}c8-10 16-14 24-8 6 4 10 4 ${20 * w - 4}-4" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round"/>`;
export function badge(i, cls = '') {
  const id = `fsg${gid++}`, g = (a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const sh = `<linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0.2" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
  const F0 = `url(#${id})`, S0 = `url(#${id}s)`;
  let body;
  switch (i) {
    case 0: body = `${g('#eab07a', '#8a4f22')}${sh}</defs><circle cx="50" cy="50" r="40" fill="${F0}"/><circle cx="50" cy="50" r="31" fill="none" stroke="#5e3316" stroke-opacity=".55" stroke-width="2.5"/><circle cx="50" cy="50" r="40" fill="${S0}"/>${DUNE('#4a2610')}`; break;
    case 1: body = `${g('#f7f9fb', '#8b96a2')}${sh}</defs><polygon points="${poly(6, 42)}" fill="${F0}"/><polygon points="${poly(6, 33)}" fill="none" stroke="#5d6772" stroke-opacity=".6" stroke-width="2.5"/><polygon points="${poly(6, 42)}" fill="${S0}"/><circle cx="62" cy="38" r="5" fill="#5d6772"/>${DUNE('#46505b')}`; break;
    case 2: body = `${g('#ffe38c', '#b3780f')}${sh}</defs><path d="M50 8 86 20v26c0 22-15 38-36 46C29 84 14 68 14 46V20z" fill="${F0}"/><path d="M50 17 78 26v20c0 17-11 30-28 37-17-7-28-20-28-37V26z" fill="none" stroke="#7a4f06" stroke-opacity=".55" stroke-width="2.5"/><path d="M50 8 86 20v26c0 22-15 38-36 46C29 84 14 68 14 46V20z" fill="${S0}"/><circle cx="50" cy="40" r="8" fill="#7a4f06"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const a = (k * Math.PI) / 4; return `<path d="M${(50 + Math.cos(a) * 11).toFixed(1)} ${(40 + Math.sin(a) * 11).toFixed(1)}L${(50 + Math.cos(a) * 15).toFixed(1)} ${(40 + Math.sin(a) * 15).toFixed(1)}" stroke="#7a4f06" stroke-width="2.5" stroke-linecap="round"/>`; }).join('')}${DUNE('#6a4304', 58)}`; break;
    case 3: body = `${g('#ffffff', '#93aab6')}${sh}</defs><polygon points="${star(8, 44, 34)}" fill="${F0}"/><circle cx="50" cy="50" r="25" fill="none" stroke="#4f6875" stroke-opacity=".6" stroke-width="2.5"/><polygon points="${star(8, 44, 34)}" fill="${S0}"/><polygon points="${star(4, 12, 4, -Math.PI / 2, 50, 40)}" fill="#3f5a68"/>${DUNE('#3f5a68', 56, 0.8)}`; break;
    case 4: body = `${g('#d4f7ff', '#1683c9')}${sh}</defs><polygon points="50,90 10,38 26,14 74,14 90,38" fill="${F0}"/><path d="M10 38h80M26 14l12 24 12-24 12 24 12-24M38 38l12 52 12-52" fill="none" stroke="#0d5c8f" stroke-opacity=".55" stroke-width="2.2" stroke-linejoin="round"/><polygon points="50,90 10,38 26,14 74,14 90,38" fill="${S0}"/>`; break;
    case 5: body = `${g('#b57de6', '#3e1468')}<linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#c08a1c"/></linearGradient>${sh}</defs><path d="M50 14 86 26v22c0 21-15 36-36 44C29 84 14 69 14 48V26z" fill="${F0}" stroke="url(#${id}g)" stroke-width="5"/><path d="M30 6l7 10 13-12 13 12 7-10-3 18H33z" fill="url(#${id}g)"/><path d="M50 14 86 26v22c0 21-15 36-36 44C29 84 14 69 14 48V26z" fill="${S0}"/><polygon points="${star(5, 13, 5.5, -Math.PI / 2, 50, 46)}" fill="url(#${id}g)"/>${DUNE('#ffd76a', 64, 0.9)}`; break;
    default: body = `${g('#ffe9a3', '#a86c08')}<linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a30"/><stop offset="1" stop-color="#050506"/></linearGradient>${sh}</defs><polygon points="${star(12, 47, 36)}" fill="${F0}"/><path d="M14 52c-8-4-11-14-9-22 6 6 12 8 18 8M86 52c8-4 11-14 9-22-6 6-12 8-18 8" fill="${F0}"/><circle cx="50" cy="50" r="29" fill="url(#${id}k)" stroke="#ffd76a" stroke-width="2.5"/><polygon points="${star(5, 12, 5, -Math.PI / 2, 50, 43)}" fill="#ffd76a"/>${DUNE('#ffd76a', 58, 0.85)}<polygon points="${star(12, 47, 36)}" fill="${S0}" opacity=".7"/>`;
  }
  return `<svg class="fs-badge ${cls}" viewBox="0 0 100 100" aria-hidden="true"><defs>${body}</svg>`;
}

export function createFreestyleMode({ $, popup, vib = () => {}, sound = {}, onAgain, onMenu, onStore }) {
  let st = F.loadFS(), S = null, count = 0, active = false, stuckT = 0, ended = false, tProg = 0, reached = false, fadeT = 0, mem = {}, maxProg = 0, noScore = 0;
  const save = () => { F.saveFS(st); onStore?.(st); };
  const rankNow = () => F.rankIndex(F.activeProfile(st).best);

  // ---------- Menüzeile (nur sichtbar, wenn der Modus gewählt ist)
  const row = document.createElement('div'); row.id = 'fsRow'; row.className = 'fs-row'; row.hidden = true;
  $('raceRow').after(row);
  function renderRow() {
    const p = F.activeProfile(st), R = F.rankProgress(p.best);
    row.innerHTML = `<button class="fs-player" id="fsPlayer">${badge(R.i, 'sm')}<span><b>${esc(p.name)}</b><small>${recLine(p)}</small></span><svg class="mn-chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`
      + `<div class="fs-quick">${st.profiles.length > 1 ? st.profiles.map((q) => `<button data-fsp="${esc(q.id)}" class="${q.id === p.id ? 'on' : ''}">${esc(q.name)}</button>`).join('') : ''}</div>`;
    row.querySelector('#fsPlayer').onclick = () => openBoard('board');
    row.querySelectorAll('[data-fsp]').forEach((b) => { b.onclick = () => { st = F.selectProfile(st, b.dataset.fsp); save(); renderRow(); }; });
  }
  renderRow();

  // ---------- HUD
  const hud = document.createElement('div'); hud.className = 'fs-hud'; hud.hidden = true;
  hud.innerHTML = '<span id="fsChain"></span>'; $('hud').append(hud);

  // ---------- Bildschirme (Ergebnis, Enthüllung, Bestenliste)
  const over = document.createElement('div'); over.id = 'fsOver'; over.className = 'screen dim fs-over'; over.hidden = true; document.body.append(over);
  const reveal = document.createElement('div'); reveal.id = 'fsReveal'; reveal.className = 'fs-reveal'; reveal.hidden = true; document.body.append(reveal);
  const board = document.createElement('div'); board.id = 'fsBoard'; board.className = 'screen dim fs-boardscr'; board.hidden = true; document.body.append(board);

  // kurzes Abblenden beim Neustart (keine Meldung)
  const fade = document.createElement('div'); fade.className = 'fs-fade'; document.body.append(fade);
  const flash = () => { fade.classList.remove('on'); void fade.offsetWidth; fade.classList.add('on'); };

  // ---------- Park: Start und Kontrollpunkte für den Neustart
  const startPose = () => PARK.pose(PARK_T.start);
  const PI = {};
  const M = {
    get enabled() { return M.on; },
    on: false,
    get active() { return active; },
    get store() { return st; },
    rank: rankNow,
    renderRow,
    /** neuer Durchgang: an den Parkstart, Countdown */
    begin(P) {
      S = F.createSession(); count = 3.4; active = true; ended = false; stuckT = 0; fadeT = 0; mem = {}; tProg = PARK_T.start; maxProg = tProg; noScore = 0; reached = false;
      P.placeAt(startPose(), 0);
      hud.hidden = false; over.hidden = true; $('lives').hidden = true; $('dist').hidden = true;
      $('fsChain').textContent = ''; $('score').textContent = '0'; $('combo').textContent = '';   // Anzeige vom letzten Lauf löschen, schon vor dem Countdown
      popup('3', TRACK.name, 'big');
    },
    frozen() { return active && count > 0; },
    /** Knopf oben: Lauf von vorn */
    toStart(P) { if (!active) return; M.begin(P); },
    /** zurück an den letzten Kontrollpunkt; die laufende Combo verfällt, Punkte gibt es dafür keine */
    respawn(P, faded = false) {
      // was zwischen Kontrollpunkt und dem weitesten Punkt schon gefahren wurde, bringt keine Punkte mehr
      S?.breakCombo(); noScore = Math.max(noScore, maxProg); const c = PARK.checkBefore(tProg); tProg = c.t; mem = {};
      P.placeAt(PARK.pose(c.t), c.v); P.invul = 1.6; if (!faded) flash(); M.respawns++;
    },
    respawns: 0,
    /** nach P.step: Streckenrand (auch in der Luft) */
    bound(P, dt) { if (active && count <= 0 && P.crash <= 0) PARK.bound(P, dt, mem); },
    get progress() { return tProg; },
    /** nur für Tests und Bilder: an Stelle t der Strecke springen */
    warp(P, t, v = 12) { tProg = t; maxProg = t; noScore = 0; mem = {}; P.placeAt(PARK.pose(t), v); },
    /** Ereignis aus der Physik werten; gibt true zurück, wenn es hier behandelt wurde */
    event(e, P, next) {
      if (!active || !S || count > 0) return false;
      if ((e.t === 'land' || e.t === 'rail') && tProg < noScore) return true;   // nach einem Neustart: Stück noch einmal, ohne Punkte
      if (e.t === 'land') {
        const r = S.land(e);
        if (r) {
          const LG = LANDING[r.grade];
          popup(r.name, `+${de(r.pts)}${r.mult > 1 ? `  ×${r.mult.toFixed(1).replace('.', ',')}` : ''}${r.grade === 'unsicher' ? ' · Combo vorbei' : ''}`, '', { text: LG.title, cls: LG.cls });
          sound.trick?.((r.base > 1500 ? 3 : r.base > 600 ? 2 : 1)); vib(r.grade === 'perfekt' ? [12, 40, 12] : 15);
        } else if (e.grade === 'sturz') { /* Ursache zeigt der Sturz selbst */ }
        return true;
      }
      if (e.t === 'rail') {
        const popped = next?.t === 'jump', r = S.rail(e.time, e.kind, popped);
        if (r) popup(r.name, `+${de(r.pts)}${r.mult > 1 ? `  ×${r.mult.toFixed(1).replace('.', ',')}` : ''}`, '', { text: `${e.time.toFixed(1).replace('.', ',')} s${popped ? ' · Ollie raus' : ''}`, cls: 'ok' });
        return true;
      }
      if (e.t === 'wheelie') {
        if (tProg < noScore) return true;
        const r = S.wheelie(e.time);
        if (r) popup(r.name, `+${de(r.pts)}${r.mult > 1 ? `  ×${r.mult.toFixed(1).replace('.', ',')}` : ''}`, '', { text: `${e.time.toFixed(1).replace('.', ',')} s`, cls: 'ok' });
        return true;
      }
      if (e.t === 'crash') { S.crash(); return false; }   // Sturzanzeige (Ursache) übernimmt main.js
      if (e.t === 'respawn') { M.respawn(P); return true; }
      return false;
    },
    /** einmal pro Bild; 'over' im Ziel oder wenn das (unsichtbare) Zeitlimit erreicht ist */
    update(dt, P) {
      if (!active) return null;
      if (count > 0) {
        const b = Math.ceil(count); count -= dt; const n = Math.ceil(count);
        if (n !== b && n > 0) popup(String(n), '', 'big');
        if (count <= 0) { popup('Los!', '', 'big'); P.placeAt(startPose(), PARK_T.v0); }
        return null;
      }
      const done = S.tick(dt, (P.ground && !P.rail) || P.crash > 0);
      // Fortschritt auf der Strecke (die Begrenzung hält den Fahrer auf der Bahn, Sprünge um mehr als 30 m zählen nicht)
      const I = pisteInfo(P.x, -P.z, PI);
      if (fadeT > 0) { fadeT -= dt; if (fadeT <= 0) M.respawn(P, true); }
      else if (P.crash <= 0 && I.p?.park) {
        if (I.t - tProg < 30) tProg = Math.max(tProg, I.t);
        maxProg = Math.max(maxProg, tProg);
        // echter Absturz (in die Schlucht, von der Kante): kurz abblenden, dann am Kontrollpunkt weiter
        if (PARK.fallen(P, tProg)) { fadeT = 0.35; flash(); }
        if (P.ground && P.speed < 1.5) { stuckT += dt; if (stuckT > 2.5) { stuckT = 0; M.respawn(P); } } else stuckT = 0;
      }
      $('fsChain').textContent = S.chainN > 1 ? `Combo ${de(S.chain)}` : '';
      $('score').textContent = de(S.score);
      $('combo').textContent = S.mult > 1 ? `×${S.mult.toFixed(1).replace('.', ',')}` : '';
      if (!ended && tProg >= PARK_T.finish && P.crash <= 0) { ended = true; reached = true; return 'over'; }
      if (done && !ended) { ended = true; return 'over'; }
      return null;
    },
    get score() { return S?.score ?? 0; },
    get session() { return S; },
    /** Lauf vorbei (Ziel oder Zeitlimit): eintragen, Ergebnis zeigen, ggf. Rang enthüllen */
    finish() {
      const sum = { ...S.finish(), reached, time: F.TIME - S.left, track: TRACK.id }, res = F.recordRun(st, sum); st = res.st; save(); active = false; hud.hidden = true;
      showResult(sum, res);
      if (res.rankAfter > res.rankBefore) setTimeout(() => showReveal(res.rankAfter), 1100);
      renderRow();
      return sum;
    },
    stop() { active = false; S = null; hud.hidden = true; over.hidden = true; reveal.hidden = true; $('dist').hidden = false; },
    openBoard: (tab) => openBoard(tab),
  };

  // ---------- Ergebnisbildschirm
  function countUp(el, to, ms = 900) {
    const t0 = performance.now(); const step = (n) => { const k = Math.min(1, (n - t0) / ms), e = 1 - (1 - k) ** 3; el.textContent = de(to * e); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  function showResult(sum, res) {
    const p = F.activeProfile(st), R = F.rankProgress(p.best), land = sum.perfekt + sum.sauber + sum.unsicher;
    const rec = res.newBest ? '<em class="fs-new">Neuer Rekord</em>' : `<span>Rekord ${de(F.trackBest(p))}</span>`;
    const nextTxt = R.next ? `noch ${de(R.need)} bis ${R.next.name}` : 'Höchster Rang erreicht';
    over.innerHTML = `<div class="mn-panel fs-res">
      <div class="fs-res-head"><span>${TRACK.name} · ${sum.reached ? `im Ziel nach ${clock(sum.time)}` : 'Zeit vorbei, Ziel nicht erreicht'}</span><b>${esc(p.name)}</b></div>
      <div class="fs-res-main">${badge(R.i, 'lg')}
        <div class="fs-res-num"><div class="fs-res-score" id="fsResScore">0</div><div class="fs-res-sub">${rec}</div>
          <div class="fs-rank-line"><b>${R.rank.name}</b><span>${nextTxt}</span></div><div class="fs-bar"><i style="transform:scaleX(${R.p.toFixed(3)})"></i></div></div></div>
      <div class="fs-stats">
        <div><span>Beste Combo</span><b>${de(sum.combo)}</b><small>${sum.comboN ? `${sum.comboN} Tricks · ×${sum.comboMult.toFixed(1).replace('.', ',')}` : '–'}</small></div>
        <div><span>Tricks</span><b>${sum.tricks}</b><small>${sum.jumps} Sprünge · ${sum.rails} Rails</small></div>
        <div><span>Landungen</span><b>${land}</b><small>${sum.perfekt} perfekt · ${sum.sauber} sauber · ${sum.unsicher} wackelig</small></div>
        <div><span>Stürze</span><b>${sum.crashes}</b><small>${sum.crashes ? 'keine Punkte für diese Tricks' : 'fehlerfrei'}</small></div>
        <div><span>Bester Trick</span><b class="fs-trick">${sum.bestTrick ? esc(sum.bestTrick.name) : '–'}</b><small>${sum.bestTrick ? `+${de(sum.bestTrick.pts)}` : ''}</small></div>
        <div><span>Bestenliste</span><b>Platz ${res.place}</b><small>von ${res.of} ${res.of === 1 ? 'Spieler' : 'Spielern'} · ${res.runPlace ? `Lauf Nr. ${res.runPlace} deiner Top 10` : 'nicht in deinen Top 10'}</small></div>
      </div>
      <div class="fs-acts"><button class="go" id="fsAgain">Nochmal fahren</button><button class="ghost" id="fsCopy">Ergebnis kopieren</button><button class="ghost" id="fsBoardBtn">Bestenliste</button><button class="ghost" id="fsMenu">Menü</button></div>
    </div>`;
    over.hidden = false; countUp(over.querySelector('#fsResScore'), sum.score);
    over.querySelector('#fsAgain').onclick = () => { over.hidden = true; onAgain?.(); };
    over.querySelector('#fsMenu').onclick = () => { over.hidden = true; onMenu?.(); };
    over.querySelector('#fsBoardBtn').onclick = () => openBoard('board');
    const cb = over.querySelector('#fsCopy');
    cb.onclick = () => copy(F.encodeResult({ name: p.name, score: sum.score, combo: sum.combo }), cb, 'Ergebnis kopieren');
  }
  async function copy(text, btn, label) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } ta.remove();
    }
    btn.textContent = ok ? 'Kopiert' : 'Kopieren nicht möglich'; btn.dataset.code = text;
    setTimeout(() => { btn.textContent = label; }, 1800);
    return ok;
  }

  // ---------- Rangaufstieg: kurzer, überspringbarer Enthüllungsmoment
  function showReveal(i) {
    const R = F.RANKS[i], U = F.UNLOCKS[i];
    reveal.innerHTML = `<div class="fs-rv-glow"></div><div class="fs-rv-card"><div class="fs-rv-kicker">Neuer Rang</div><div class="fs-rv-badge">${badge(i, 'xl')}<i class="fs-rv-shine"></i></div>
      <div class="fs-rv-name">${R.name}</div><div class="fs-rv-sub">ab ${de(R.min)} Punkten</div>
      ${U ? `<div class="fs-rv-unlock"><span>Neu in der Board-Werkstatt</span><b><i style="background:${U.color}"></i>${U.colorName} · Muster ${U.patternName}</b></div>` : ''}
      <div class="fs-rv-tap">Tippen zum Weitermachen</div></div>`;
    reveal.hidden = false; reveal.classList.remove('show'); void reveal.offsetWidth; reveal.classList.add('show'); sound.trick?.(4); vib([20, 60, 20, 60, 40]);
    reveal.onclick = () => { reveal.hidden = true; };
  }

  // ---------- Bestenliste, Spieler, Statistik, Code
  /** Rang und Rekord so, dass beides zusammenpasst: der Rang zählt alle Läufe, der Rekord nur die aktuelle Strecke */
  function recLine(p) {
    const rk = F.RANKS[F.rankIndex(p.best)].name, tb = F.trackBest(p);
    if (tb > 0) return `${rk} · Rekord ${de(tb)}`;
    return p.best > 0 ? `${rk} (alte Strecke) · ${TRACK.name} noch ohne Rekord` : `${rk} · noch kein Rekord`;
  }
  let tab = 'board', delArm = null, editing = null, msg = '';
  function openBoard(t = tab) { tab = t; msg = ''; editing = null; renderBoard(); board.hidden = false; }
  function renderBoard() {
    const p = F.activeProfile(st), R = F.rankProgress(p.best);
    const tabs = [['board', 'Bestenliste'], ['players', 'Spieler'], ['stats', 'Statistik'], ['code', 'Code']];
    let body = '';
    if (tab === 'board') {
      const own = F.leaderboard(st), ext = F.externalBoard(st), old = F.leaderboard(st, F.LEGACY).filter((r) => r.score > 0), oldExt = F.externalBoard(st, F.LEGACY);
      const line = (r, i) => `<div class="fs-lb ${r.id === p.id && !r.ext ? 'me' : ''}"><em>${i + 1}</em>${badge(r.rank, 'sm')}<span><b>${esc(r.name)}</b><small>${F.RANKS[r.rank].name}${r.combo ? ` · Combo ${de(r.combo)}` : ''}${r.ext ? ` · ${r.date.split('-').reverse().join('.')}` : ''}</small></span><strong>${de(r.score)}</strong>${r.ext ? `<button class="fs-x" data-rmx="${esc(r.id)}" aria-label="Entfernen">×</button>` : ''}</div>`;
      body = `<div class="fs-sec">${TRACK.name} · alle Spieler auf diesem Gerät</div>${own.map(line).join('')}`
        + (ext.length ? `<div class="fs-sec">Importiert <span class="fs-ext">extern · nicht verifiziert</span></div>${ext.map(line).join('')}` : '<p class="fs-note">Ergebnisse von anderen Geräten kannst du unter „Code“ einfügen. Sie werden getrennt angezeigt.</p>')
        + (old.length || oldExt.length ? `<div class="fs-sec fs-old">Alte Strecke <span class="fs-ext">nicht vergleichbar</span></div>${[...old, ...oldExt].sort((a, b) => b.score - a.score).map(line).join('')}` : '');
    } else if (tab === 'players') {
      body = st.profiles.map((q) => `<div class="fs-pl ${q.id === p.id ? 'me' : ''}">${editing === q.id ? `<input id="fsName" maxlength="${F.LIMITS.name}" value="${esc(q.name)}"><button class="fs-sm" data-ok="${esc(q.id)}">Fertig</button>`
        : `<button class="fs-pick" data-sel="${esc(q.id)}">${badge(F.rankIndex(q.best), 'sm')}<span><b>${esc(q.name)}</b><small>${recLine(q)} · ${q.stats.runs} Läufe</small></span>${q.id === p.id ? '<i class="fs-on">Aktiv</i>' : ''}</button><button class="fs-sm" data-ren="${esc(q.id)}">Umbenennen</button>${st.profiles.length > 1 ? `<button class="fs-sm fs-del" data-del="${esc(q.id)}">${delArm === q.id ? 'Wirklich?' : 'Löschen'}</button>` : ''}`}</div>`).join('')
        + (st.profiles.length < F.LIMITS.profiles ? '<button class="ghost fs-add" id="fsAdd">Neuer Spieler</button>' : `<p class="fs-note">Höchstens ${F.LIMITS.profiles} Spieler.</p>`);
    } else if (tab === 'stats') {
      const s = p.stats, land = s.perfekt + s.sauber + s.unsicher, mine = p.runs.filter((r) => r.track === F.CURRENT), oldB = F.trackBest(p, F.LEGACY);
      body = `<div class="fs-st-head">${badge(R.i, 'md')}<div><b>${esc(p.name)} · ${R.rank.name}</b><small>${R.next ? `noch ${de(R.need)} bis ${R.next.name}` : 'Höchster Rang'}</small><div class="fs-bar"><i style="transform:scaleX(${R.p.toFixed(3)})"></i></div></div></div>
        <div class="fs-stats sm"><div><span>Rekord ${TRACK.name}</span><b>${de(F.trackBest(p))}</b>${oldB ? `<small>alte Strecke ${de(oldB)}</small>` : ''}</div><div><span>Beste Combo</span><b>${de(s.bestCombo)}</b></div><div><span>Läufe</span><b>${s.runs}</b></div>
        <div><span>Tricks</span><b>${de(s.tricks)}</b></div><div><span>Perfekt gelandet</span><b>${land ? Math.round((s.perfekt / land) * 100) : 0} %</b></div><div><span>Stürze</span><b>${s.crashes}</b></div>
        <div><span>Bester Trick</span><b class="fs-trick">${s.bestTrick ? esc(s.bestTrick) : '–'}</b></div><div><span>Größte Drehung</span><b>${s.maxSpin ? `${s.maxSpin}°` : '–'}</b></div><div><span>Punkte gesamt</span><b>${de(s.total)}</b></div></div>
        <div class="fs-sec">Deine zehn besten Läufe</div>${mine.length ? mine.map((r, i) => `<div class="fs-run"><em>${i + 1}</em><span>${r.date.split('-').reverse().join('.')}</span><small>${r.tricks} Tricks · Combo ${de(r.combo)}</small><strong>${de(r.score)}</strong></div>`).join('') : '<p class="fs-note">Noch keine Läufe.</p>'}`;
    } else {
      const top = p.runs.find((r) => r.track === F.CURRENT), code = top ? F.encodeResult({ name: p.name, score: top.score, combo: top.combo, date: top.date }) : '';
      body = `<div class="fs-sec">Dein bester Lauf als Code</div>${top ? `<div class="fs-code">${code}</div><button class="ghost" id="fsCopyBest">Code kopieren</button>` : '<p class="fs-note">Fahre zuerst einen Durchgang.</p>'}
        <div class="fs-sec">Code von einem anderen Gerät einfügen</div><textarea id="fsIn" rows="3" placeholder="WFS2-…" spellcheck="false"></textarea><button class="go" id="fsImport">Importieren</button>
        <p class="fs-msg ${msg.startsWith('!') ? 'bad' : ''}" id="fsMsg">${esc(msg.replace(/^!/, ''))}</p>
        <p class="fs-note">Codes enthalten Name, Punkte, Rang, beste Combo und Datum. Ohne Server kann niemand prüfen, ob ein Ergebnis echt ist. Importierte Ergebnisse stehen deshalb getrennt und zählen nicht für deinen Rang.</p>`;
    }
    board.innerHTML = `<div class="mn-panel fs-board"><div class="fs-bhead"><b>${TRACK.name}</b><button class="fs-close" id="fsClose" aria-label="Schließen">Fertig</button></div>
      <div class="seg fs-tabs">${tabs.map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div class="fs-bbody">${body}</div></div>`;
    const q = (s) => board.querySelector(s), all = (s, f) => board.querySelectorAll(s).forEach((b) => { b.onclick = () => f(b); });
    q('#fsClose').onclick = () => { board.hidden = true; renderRow(); };
    all('[data-tab]', (b) => { tab = b.dataset.tab; delArm = null; editing = null; msg = ''; renderBoard(); });
    all('[data-sel]', (b) => { st = F.selectProfile(st, b.dataset.sel); save(); renderBoard(); });
    all('[data-ren]', (b) => { editing = b.dataset.ren; renderBoard(); const i = q('#fsName'); i?.focus(); i?.select(); });
    all('[data-ok]', (b) => { st = F.renameProfile(st, b.dataset.ok, q('#fsName').value); editing = null; save(); renderBoard(); });
    q('#fsName')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') q('[data-ok]').click(); });
    all('[data-del]', (b) => { if (delArm !== b.dataset.del) { delArm = b.dataset.del; renderBoard(); return; } st = F.removeProfile(st, b.dataset.del); delArm = null; save(); renderBoard(); });
    all('[data-rmx]', (b) => { st = F.removeImport(st, b.dataset.rmx); save(); renderBoard(); });
    if (q('#fsAdd')) q('#fsAdd').onclick = () => { st = F.addProfile(st, `Spieler ${st.profiles.length + 1}`); editing = st.active; save(); renderBoard(); const i = q('#fsName'); i?.focus(); i?.select(); };
    if (q('#fsCopyBest')) q('#fsCopyBest').onclick = () => copy(q('.fs-code').textContent, q('#fsCopyBest'), 'Code kopieren');
    if (q('#fsImport')) q('#fsImport').onclick = () => { const r = F.importResult(st, q('#fsIn').value); if (r.ok) { st = r.st; save(); msg = `${r.entry.name} mit ${de(r.entry.score)} Punkten importiert.`; } else msg = `!${r.error}`; renderBoard(); };
  }
  return M;
}
