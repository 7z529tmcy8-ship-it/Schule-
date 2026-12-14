// Werbe-Platz (Anzeige): ein Banner unten im Menü und eine Vollbild-Anzeige,
// die man nach ein paar Sekunden mit X schließen kann. Mehrere Anzeigen wechseln
// sich ab. Rein kosmetisch – greift nicht ins Spiel ein. Elemente aus index.html.

export function createAdSpot({ els, ads, delaySec = 3, sfx, onOpen, onClose }) {
  const { full, close, count, media, fullImg, banner, bannerX, thumbImg, tag, title } = els;
  let tick = null;
  let i = 0;                       // aktuelle Anzeige (wechselt nach jedem Öffnen)
  let bannerDismissed = false;     // für diese Sitzung weggetippt

  function applyAd() {
    const a = ads[i];
    if (thumbImg) { thumbImg.src = a.image; thumbImg.style.objectPosition = a.thumbPos || 'center'; }
    if (tag) tag.textContent = 'Anzeige · ' + a.name;
    if (title) title.textContent = a.title;
    if (fullImg) fullImg.src = a.image;
    if (media) media.href = a.link;
    if (full) full.style.background = a.bg || '#0c0c0e';
  }
  applyAd();

  function openFull() {
    if (!full.hidden) return;              // läuft schon
    full.hidden = false;
    document.body.classList.add('ad-open');
    sfx?.click?.();
    onOpen?.();
    let n = delaySec;
    close.disabled = true;
    close.classList.remove('ready');
    count.textContent = n;
    clearInterval(tick);
    tick = setInterval(() => {
      n -= 1;
      if (n > 0) { count.textContent = n; return; }
      clearInterval(tick);
      close.disabled = false;
      close.classList.add('ready');
      count.textContent = '✕';        // ✕
    }, 1000);
  }

  function closeFull() {
    if (full.hidden || close.disabled) return;   // vor Ablauf nicht schließbar
    full.hidden = true;
    document.body.classList.remove('ad-open');
    clearInterval(tick);
    sfx?.click?.();
    i = (i + 1) % ads.length;              // nächste Anzeige vorbereiten
    applyAd();
    onClose?.();
  }

  close.addEventListener('click', closeFull);
  banner.addEventListener('click', openFull);
  bannerX.addEventListener('click', (e) => {
    e.stopPropagation();
    banner.hidden = true;
    bannerDismissed = true;
    sfx?.click?.();
  });

  function showBanner() { if (!bannerDismissed) banner.hidden = false; }
  function hideBanner() { banner.hidden = true; }

  return { openFull, closeFull, showBanner, hideBanner };
}
