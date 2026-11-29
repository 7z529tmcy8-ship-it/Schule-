import { icon } from './icons.js';
import { sfx } from '../audio/sfx.js';

// Die Kisten-Show: Kiste fällt herunter → 3× antippen (sie bekommt Risse und leuchtet in der
// Farbe der Seltenheit) → Deckel fliegt weg, Blitz, Konfetti → das neue Auto steht im 3D-Bild,
// darunter eine Karte mit Seltenheit und Name.

const TAPS = 3;
const TIER_LEVEL = { common: 0, rare: 1, epic: 2, legendary: 3 };

function crateSvg() {
  const ink = '#1d2433';
  const lid = `<svg class="crate-lid" viewBox="0 0 120 56" aria-hidden="true">
      <path d="M8 20 60 0l52 20-52 20z" fill="#5b86ff" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M8 20l52 20v10L8 30z" fill="#2f5bd8" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M60 40l52-20v10L60 50z" fill="#2348b0" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M34 10l52 20M86 10 34 30" stroke="#ffc93c" stroke-width="9"/>
      <path d="M34 10l52 20M86 10 34 30" stroke="${ink}" stroke-width="9" stroke-opacity=".12" stroke-dasharray="2 10"/>
      <path d="M60 20c-14-14-26-7-20 0 5 6 20 0 20 0zm0 0c14-14 26-7 20 0-5 6-20 0-20 0z" fill="#ffc93c" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="60" cy="20" r="4.5" fill="#ffe066" stroke="${ink}" stroke-width="3"/>
    </svg>`;
  const body = `<svg class="crate-body" viewBox="0 0 120 72" aria-hidden="true">
      <path d="M8 0l52 20v50L8 50z" fill="#2f5bd8" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M60 20 112 0v50L60 70z" fill="#2348b0" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M30 8.5l8 3v50l-8-3zM82 11.5l8-3v50l-8 3z" fill="#ffc93c" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M14 10l10 4M88 34l14-6" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
      <path class="crack c1" d="M48 22l-6 10 7 6-8 12"/>
      <path class="crack c2" d="M72 30l7 8-6 7 9 10M20 30l8 6-5 8"/>
      <path class="crack c3" d="M98 12l-6 12 8 5-7 13M44 40l-10 4 4 8"/>
    </svg>`;
  return `<div class="crate"><div class="crate-glow"></div>${lid}${body}</div>`;
}

export function createBoxShow(root, { onPreview, onFinish, shake }) {
  let res = null, taps = 0, phase = 'idle', idleTimer = 0;

  function particles(n, colors, { spread = 1, from = null, cls = '' } = {}) {
    const layer = root.querySelector('.bx-fx');
    const r = from ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.45 };
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = `bx-p ${cls}`;
      const a = Math.random() * Math.PI * 2, d = (80 + Math.random() * 260) * spread;
      p.style.left = `${r.x}px`; p.style.top = `${r.y}px`;
      p.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      p.style.setProperty('--dy', `${Math.sin(a) * d - 120 * spread}px`);
      p.style.setProperty('--rot', `${(Math.random() - 0.5) * 900}deg`);
      p.style.setProperty('--dur', `${0.7 + Math.random() * 0.8}s`);
      p.style.background = colors[i % colors.length];
      const s = 6 + Math.random() * 10;
      p.style.width = `${s}px`; p.style.height = `${cls === 'confetti' ? s * 0.45 : s}px`;
      layer.appendChild(p);
      setTimeout(() => p.remove(), 1700);
    }
  }

  function crateCenter() {
    const c = root.querySelector('.crate')?.getBoundingClientRect();
    return c ? { x: c.left + c.width / 2, y: c.top + c.height * 0.45 } : null;
  }

  function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  function tap() {
    if (phase !== 'tap') return;
    clearTimeout(idleTimer);
    taps++;
    const crate = root.querySelector('.crate');
    const level = TIER_LEVEL[res.tier];
    restart(crate, 'hit');
    crate.dataset.taps = taps;
    // Ab dem 2. Tippen verrät das Leuchten die Seltenheit
    if (taps >= 2) root.style.setProperty('--glow', res.color);
    root.dataset.charge = taps;
    sfx.crack(taps);
    shake?.(0.25 + taps * 0.15);
    particles(8 + taps * 4, taps >= 2 ? [res.color, '#fff', '#ffe066'] : ['#fff', '#cfd4dc', '#ffe066'], { from: crateCenter(), spread: 0.6 + taps * 0.2 });
    root.querySelector('.bx-hint').textContent = taps < TAPS ? `Noch ${TAPS - taps}× tippen!` : '';
    if (taps >= TAPS) {
      phase = 'burst';
      // Seltene Kisten zittern vorher noch extra
      const extra = level * 260;
      if (level >= 2) crate.classList.add('rumble');
      setTimeout(burst, 280 + extra);
    } else {
      idleTimer = setTimeout(() => crate.classList.add('wiggle'), 1600);
    }
  }

  function burst() {
    const crate = root.querySelector('.crate');
    crate.classList.remove('rumble', 'wiggle');
    crate.classList.add('open');
    root.classList.add('burst');
    sfx.burst();
    shake?.(1.2);
    const c = crateCenter();
    particles(70, [res.color, '#ffffff', '#ffe066', res.color], { from: c, spread: 1.6, cls: 'confetti' });
    particles(30, [res.color, '#ffffff'], { from: c, spread: 1.1 });
    onPreview(res.id);
    setTimeout(reveal, 420);
  }

  function reveal() {
    phase = 'reveal';
    root.classList.add('revealed');
    sfx.fanfare(TIER_LEVEL[res.tier]);
    const card = root.querySelector('.bx-card');
    card.innerHTML = `
      <div class="bx-ribbon" style="background:${res.color}">${res.tierName}</div>
      <div class="bx-name ${res.tier}">${res.name.split('').map((ch, i) => `<span style="animation-delay:${0.25 + i * 0.035}s">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('')}</div>
      ${res.duplicate
        ? `<div class="bx-dupe">Hast du schon – <b class="bx-count">0</b> ${icon('coin')} zurück</div>`
        : `<div class="bx-stamp">NEU!</div>`}
      <div class="btn-row">
        <button class="big" data-act="drive">${icon('play')} Losfahren</button>
        <button class="big ghost" data-act="close">Weiter</button>
      </div>`;
    card.classList.add('show');
    if (res.duplicate) {
      const el = card.querySelector('.bx-count');
      let n = 0;
      const step = () => { n = Math.min(res.refund, n + 3); el.textContent = n; if (n % 9 === 0) sfx.coin(); if (n < res.refund) requestAnimationFrame(step); };
      setTimeout(step, 700);
    } else {
      setTimeout(() => { sfx.thud(); shake?.(0.5); }, 650);
    }
    // Legendär: goldener Funkenregen
    if (res.tier === 'legendary') {
      let k = 0;
      const rain = setInterval(() => {
        particles(6, ['#ffc93c', '#fff1b8', '#ff9f1a'], { from: { x: Math.random() * window.innerWidth, y: -10 }, spread: 0.5, cls: 'confetti' });
        if (++k > 14) clearInterval(rain);
      }, 120);
    }
  }

  root.addEventListener('pointerdown', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act) return;                    // Knöpfe über click
    tap();
  });
  root.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act || phase !== 'reveal') return;
    sfx.click();
    close(act);
  });

  function close(act) {
    phase = 'idle';
    root.hidden = true;
    root.className = 'boxshow';
    onFinish(res, act);
  }

  return {
    open(result) {
      res = result;
      taps = 0;
      phase = 'drop';
      root.className = 'boxshow';
      root.style.setProperty('--glow', '#ffffff');
      root.dataset.charge = 0;
      root.innerHTML = `
        <div class="bx-rays"></div>
        <div class="bx-stage">${crateSvg()}</div>
        <div class="bx-hint"></div>
        <div class="bx-card"></div>
        <div class="bx-fx"></div>
        <div class="bx-flash"></div>`;
      root.hidden = false;
      sfx.whoosh();
      setTimeout(() => {
        sfx.thud();
        shake?.(0.6);
        particles(14, ['#d9cdb4', '#c1bdb2', '#ffffff'], { from: crateCenter(), spread: 0.5 });
        phase = 'tap';
        root.querySelector('.bx-hint').textContent = `Tippe ${TAPS}× auf die Kiste!`;
      }, 620);
    },
  };
}
