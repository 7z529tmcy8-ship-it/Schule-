// Werbe-Platz (Anzeige): ein Banner unten im Menü und eine Vollbild-Anzeige,
// die man nach ein paar Sekunden mit X schließen kann. Rein kosmetisch – greift
// nicht ins Spiel ein. Alle Elemente kommen aus index.html.

export function createAdSpot({ els, instagramUrl, delaySec = 3, sfx, onOpen, onClose }) {
  const { full, close, count, media, banner, bannerX } = els;
  let tick = null;
  let bannerDismissed = false;   // für diese Sitzung weggetippt
  if (media && instagramUrl) media.href = instagramUrl;

  function openFull() {
    if (!full.hidden) return;              // läuft schon
    full.hidden = false;
    document.body.classList.add('ad-open');
    sfx?.click?.();
    onOpen?.();
    // X erst nach delaySec Sekunden freischalten (Countdown wie bei echten Spiel-Anzeigen)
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
    if (full.hidden) return;
    if (close.disabled) return;            // vor Ablauf nicht schließbar
    full.hidden = true;
    document.body.classList.remove('ad-open');
    clearInterval(tick);
    sfx?.click?.();
    onClose?.();
  }

  close.addEventListener('click', closeFull);

  // Banner unten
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
