// Menü-Juice im Brawl-Stars-Stil: fünf übertriebene, aber performante Effekte für das Hauptmenü.
// Alles ohne Fremdbibliotheken, mit Rücksicht auf "prefers-reduced-motion" (dann ruhiger).
//
// 1) Funken-Partikel  – bunte Funken steigen dauerhaft im Hintergrund auf
// 2) Tap-Burst        – beim Antippen einer Kachel explodieren Sternchen am Finger, Kachel staucht
// 3) Konfetti         – beim Betreten des Menüs regnet kurz Konfetti
// 4) Münz-Count-up    – der Münzstand zählt beim Öffnen hoch und wackelt
// 5) (CSS) Aurora + Glanz-Sweep + Kachel-Bounce – siehe style.css
//
// Die Aurora, der Glanz-Sweep über der Spielen-Kachel und das federnde Einfliegen der Kacheln
// stecken rein im CSS; dieses Modul steuert die ereignisgebundenen Effekte.

const COLORS = ['#ff5a3c', '#2f7bff', '#ffc93c', '#2f9d6a', '#ff3dbb', '#29e0ff'];

export function createMenuFx({ root, sparksEl, burstEl, flashEl, coinValId, fmt = n => String(Math.floor(n)) }) {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1) Funken-Partikel (einmal anlegen, laufen dauerhaft per CSS)
  if (sparksEl && !reduce) {
    for (let i = 0; i < 20; i++) {
      const s = document.createElement('i');
      const size = 3 + Math.random() * 5;
      s.className = 'spark';
      s.style.left = (Math.random() * 100) + '%';
      s.style.width = s.style.height = size.toFixed(1) + 'px';
      s.style.background = COLORS[i % COLORS.length];
      s.style.animationDuration = (4 + Math.random() * 5).toFixed(2) + 's';
      s.style.animationDelay = (-Math.random() * 9).toFixed(2) + 's';
      s.style.setProperty('--drift', (Math.random() * 44 - 22).toFixed(0) + 'px');
      sparksEl.appendChild(s);
    }
  }

  // 2) Stern-Explosion an einer Stelle (relativ zum Host-Element)
  function burst(x, y, n = 10, host = burstEl, spread = 1) {
    if (!host || reduce) return;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      const ang = Math.random() * Math.PI * 2, dist = (28 + Math.random() * 64) * spread;
      p.className = 'burst-star';
      p.style.left = x + 'px'; p.style.top = y + 'px';
      p.style.background = COLORS[(i + (Math.random() * 6 | 0)) % COLORS.length];
      p.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(0) + 'px');
      p.style.setProperty('--dy', (Math.sin(ang) * dist - 24 * spread).toFixed(0) + 'px');
      p.style.setProperty('--rot', (Math.random() * 360 | 0) + 'deg');
      host.appendChild(p);
      setTimeout(() => p.remove(), 760);
    }
  }

  // Start-Blitz: weißer Flash + Schockwelle + großer Sternenregen aus der Bildmitte
  function launch() {
    if (flashEl) { flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on'); }
    if (!reduce) burst(innerWidth / 2, innerHeight * 0.56, 22, flashEl || burstEl, 2.4);
  }

  // Tap-Burst + Stauchen an jeder Menü-Kachel (Stauchung per Web-Animations-API,
  // damit sie die Dauer-Animationen der Kachel nicht blockiert)
  if (root) {
    root.addEventListener('pointerdown', e => {
      const t = e.target.closest('.fifa-tile');
      if (!t) return;
      const r = root.getBoundingClientRect();
      burst(e.clientX - r.left, e.clientY - r.top, 9);
      if (!reduce && t.animate) {
        t.animate([{ transform: 'scale(.93)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }],
          { duration: 320, easing: 'cubic-bezier(.2,1.6,.4,1)' });
      }
    });
  }

  // 3) Konfetti-Regen von oben
  function confetti(n = 28) {
    if (!burstEl || reduce) return;
    const w = burstEl.clientWidth || 800;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'confetti';
      p.style.left = (Math.random() * w).toFixed(0) + 'px';
      p.style.top = (-20 - Math.random() * 40).toFixed(0) + 'px';
      p.style.background = COLORS[i % COLORS.length];
      p.style.width = (5 + Math.random() * 5).toFixed(0) + 'px';
      p.style.height = (8 + Math.random() * 6).toFixed(0) + 'px';
      p.style.borderRadius = Math.random() < 0.4 ? '50%' : '2px';
      p.style.setProperty('--dx', (Math.random() * 90 - 45).toFixed(0) + 'px');
      p.style.setProperty('--dur', (1.1 + Math.random() * 0.9).toFixed(2) + 's');
      p.style.animationDelay = (Math.random() * 0.25).toFixed(2) + 's';
      burstEl.appendChild(p);
      setTimeout(() => p.remove(), 2600);
    }
  }

  // 4) Münzstand hochzählen (und wackeln)
  let coinRAF = 0;
  function countCoins(to) {
    const el = coinValId && document.getElementById(coinValId);
    if (!el) return;
    if (reduce) { el.textContent = fmt(to); return; }
    cancelAnimationFrame(coinRAF);
    const from = Math.max(0, Math.floor(to * 0.7));
    const t0 = performance.now(), dur = 620;
    el.classList.add('coin-bump');
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.floor(from + (to - from) * e));
      if (k < 1) coinRAF = requestAnimationFrame(step);
      else { el.textContent = fmt(to); setTimeout(() => el.classList.remove('coin-bump'), 220); }
    };
    coinRAF = requestAnimationFrame(step);
  }

  // Beim Betreten des Menüs: Konfetti + Münzen hochzählen
  return {
    enter(coins) { confetti(); countCoins(coins); },
    burst,
    launch,
  };
}
