// Eigene Symbole als SVG (statt Emojis) – im Klötzchen-Stil: dicke dunkle Umrisse, flache Farben.
// icon('coin') liefert einen SVG-String, der sich wie Text in Zeilen einfügt (1em groß).
const INK = '#1d2433';
const S = `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;

const PATHS = {
  coin: `<circle cx="12" cy="12" r="9.2" fill="#ffc93c" ${S}/>
    <circle cx="12" cy="12" r="5.8" fill="none" stroke="#d99a12" stroke-width="1.6"/>
    <rect x="10.4" y="8.2" width="3.2" height="7.6" rx=".6" fill="#fff1b8"/>`,

  cop: `<path d="M3 15.5v-3.2l2.2-.6 2.4-3.8h8.2l2.6 3.8 2.6.7v3.1z" fill="#f4f6fa" ${S}/>
    <path d="M3.4 13.4h17.2" stroke="#2f5d3a" stroke-width="2"/>
    <path d="M8.4 8.4h7.1l1.8 3H6.6z" fill="#35506e"/>
    <rect x="9.6" y="5.6" width="2.4" height="2" fill="#ff3b3b" stroke="${INK}" stroke-width="1.2"/>
    <rect x="12" y="5.6" width="2.4" height="2" fill="#2f7bff" stroke="${INK}" stroke-width="1.2"/>
    <circle cx="7.4" cy="16" r="2.1" fill="#2b2f38" ${S}/><circle cx="16.6" cy="16" r="2.1" fill="#2b2f38" ${S}/>`,

  siren: `<path d="M6.5 17V12a5.5 5.5 0 0 1 11 0v5z" fill="#ff3b3b" ${S}/>
    <path d="M9 12.4a3 3 0 0 1 2.4-3" stroke="#ffd0c8" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <rect x="4.5" y="17" width="15" height="3.2" rx=".8" fill="#3a3f4b" ${S}/>
    <path d="M12 2.6v2.2M4.6 5.4l1.5 1.5M19.4 5.4l-1.5 1.5M2.4 11.6h2M19.6 11.6h2" stroke="#ff7a1a" stroke-width="1.8" stroke-linecap="round" class="rays"/>`,

  trophy: `<path d="M7 4h10v4.5a5 5 0 0 1-10 0z" fill="#ffc93c" ${S}/>
    <path d="M7 6H4.2v1.4A3.2 3.2 0 0 0 7.4 10.6M17 6h2.8v1.4a3.2 3.2 0 0 1-3.2 3.2" fill="none" ${S}/>
    <path d="M10.6 13.2h2.8v3.2h-2.8z" fill="#e0a420" ${S}/>
    <rect x="7.4" y="16.4" width="9.2" height="3.4" rx=".6" fill="#8b5a2b" ${S}/>
    <path d="M9.4 5.8v2.6" stroke="#fff1b8" stroke-width="1.6" stroke-linecap="round"/>`,

  gift: `<path d="M3.5 8.2 12 4.6l8.5 3.6L12 11.8z" fill="#5b86ff" ${S}/>
    <path d="M3.5 8.2v8.6L12 20.4v-8.6z" fill="#2f5bd8" ${S}/>
    <path d="M20.5 8.2v8.6L12 20.4v-8.6z" fill="#2348b0" ${S}/>
    <path d="M7.6 6.4l8.6 3.7M16.4 6.4l-8.6 3.7M7.8 10v8.6M16.2 10v8.6" stroke="#ffc93c" stroke-width="2.2"/>
    <path d="M12 8.2c-2.6-2.8-5-1.6-3.9-.2 1 1.2 3.9.2 3.9.2zm0 0c2.6-2.8 5-1.6 3.9-.2-1 1.2-3.9.2-3.9.2z" fill="#ffc93c" ${S}/>`,

  clock: `<circle cx="12" cy="12.6" r="8.4" fill="#fff8ec" ${S}/>
    <path d="M12 7.6v5l3.4 2.2" fill="none" ${S}/>
    <path d="M9.6 2.8h4.8" ${S}/>`,

  crash: `<path d="M12 1.8l2.3 5.1 5.1-2.6-1.6 5.5 5.4 1.6-5 2.7 2.8 4.9-5.6-.9-.9 5.6L12 18.8l-3.6 4.1-.9-5.6-5.6.9 2.8-4.9-5-2.7 5.4-1.6-1.6-5.5 5.1 2.6z" fill="#ff7a1a" ${S}/>
    <path d="M12 7.4l1.3 2.9 3-.9-1.4 2.8 2.6 1.7-3.1.4.3 3.1-2.7-1.7-2.7 1.7.3-3.1-3.1-.4 2.6-1.7-1.4-2.8 3 .9z" fill="#ffe066"/>`,



  lock: `<path d="M8 10.4V7.6a4 4 0 0 1 8 0v2.8" fill="none" ${S} stroke-width="2.2"/>
    <rect x="5" y="10.2" width="14" height="10.2" rx="1.6" fill="#ffc93c" ${S}/>
    <path d="M12 13.8v3" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`,

  play: `<path d="M7 4.6v14.8L19.4 12z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>`,
  pause: `<rect x="6" y="4.6" width="4.2" height="14.8" rx="1" fill="currentColor"/><rect x="13.8" y="4.6" width="4.2" height="14.8" rx="1" fill="currentColor"/>`,
  again: `<path d="M18.6 9.4A7.2 7.2 0 1 0 19 14.6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M20.4 4.2v6h-6z" fill="currentColor"/>`,
  left: `<path d="M15.2 4.6 7.8 12l7.4 7.4" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  right: `<path d="M8.8 4.6 16.2 12l-7.4 7.4" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  user: `<circle cx="12" cy="8.2" r="4.2" fill="#ffd9a8" ${S}/>
    <path d="M4 20.6c.6-4.4 3.8-6.8 8-6.8s7.4 2.4 8 6.8z" fill="#2f7bff" ${S}/>`,

  gear: `<path d="M10.2 2.6h3.6l.5 2.4 1.8.8 2-1.4 2.6 2.6-1.4 2 .8 1.8 2.4.5v3.6l-2.4.5-.8 1.8 1.4 2-2.6 2.6-2-1.4-1.8.8-.5 2.4h-3.6l-.5-2.4-1.8-.8-2 1.4-2.6-2.6 1.4-2-.8-1.8-2.4-.5v-3.6l2.4-.5.8-1.8-1.4-2 2.6-2.6 2 1.4 1.8-.8z" fill="#cfd4dc" ${S}/>
    <circle cx="12" cy="12" r="3.2" fill="#fff8ec" ${S}/>`,
  wrench: `<path d="M14.6 3.2a5 5 0 0 0-4.8 6.6l-6.4 6.4a1.9 1.9 0 0 0 2.7 2.7l6.4-6.4a5 5 0 0 0 6.6-4.8l-3 3-2.6-.6-.6-2.6z" fill="#cfd4dc" ${S}/>`,
  bag: `<path d="M5 8.5h14l-1.2 11.2a1.6 1.6 0 0 1-1.6 1.4H7.8a1.6 1.6 0 0 1-1.6-1.4z" fill="#ff6d4f" ${S}/>
    <path d="M8.6 10.6V7.2a3.4 3.4 0 0 1 6.8 0v3.4" fill="none" ${S} stroke-width="2"/>
    <path d="M7.6 12.5h8.8" stroke="#ffd0c8" stroke-width="1.6" stroke-linecap="round"/>`,
  shield: `<path d="M12 2.6 4.6 5.4v5.8c0 4.6 3.1 8.2 7.4 10.2 4.3-2 7.4-5.6 7.4-10.2V5.4z" fill="#2f9d4a" ${S}/>
    <path d="M12 5.2v13.6M7.2 7.4c0 3.8.6 6.6 4.8 9" stroke="#bff0c8" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  magnet: `<path d="M5 4.5h4.4v8a2.6 2.6 0 0 0 5.2 0v-8H19v8a7 7 0 0 1-14 0z" fill="#e53935" ${S}/>
    <path d="M5 4.5h4.4v3.4H5zM14.6 4.5H19v3.4h-4.4z" fill="#cfd4dc" ${S}/>`,
  coin2: `<circle cx="9" cy="13" r="6.6" fill="#e0a420" ${S}/>
    <circle cx="14.6" cy="10.4" r="6.6" fill="#ffc93c" ${S}/>
    <path d="M12.6 7.6h3.2M14.2 7.6v5.8" stroke="#8a5a00" stroke-width="1.8" stroke-linecap="round"/>`,
  drone: `<rect x="9" y="9.5" width="6" height="5" rx="1.4" fill="currentColor" ${S}/>
    <path d="M9 11h-4M15 11h4M12 14.5v3" fill="none" ${S} stroke-width="1.8"/>
    <circle cx="4.5" cy="7.5" r="2.6" fill="none" ${S} stroke-width="1.6"/><circle cx="19.5" cy="7.5" r="2.6" fill="none" ${S} stroke-width="1.6"/>
    <path d="M2.4 7.5h4.2M17.4 7.5h4.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="8" cy="19.5" r="2" fill="none" ${S} stroke-width="1.4"/><circle cx="16" cy="19.5" r="2" fill="none" ${S} stroke-width="1.4"/>`,
  monster: `<path d="M3 20c1-5 3-8 7-9 1-3 3-4 6-4 3 0 5 2 5 5 0 3-2 5-5 5l-2 3-1.5-2.5L11 20l-1.5-2z" fill="currentColor" ${S} stroke-width="1.4"/>
    <path d="M9 7l1.4 2.4M13 6l1 2.6M16.5 6.4l.8 2.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="16.4" cy="11" r="1.1" fill="#9af0ff"/>`,
  parcel: `<path d="M3.6 7.6 12 3.8l8.4 3.8v8.8L12 20.2l-8.4-3.8z" fill="#d9a066" ${S}/>
    <path d="M3.6 7.6 12 11.4l8.4-3.8M12 11.4v8.8" fill="none" ${S}/>
    <path d="M7.8 5.7l8.4 3.8v3" fill="none" stroke="#ffc93c" stroke-width="2.2" stroke-linecap="round"/>`,
  arrow: `<path d="M12 2.8 20 19.4l-8-3.6-8 3.6z" fill="#ffc93c" ${S}/>`,
  star: `<path d="M12 2.4l2.9 6.2 6.7.8-5 4.6 1.4 6.7L12 17.3l-6 3.4 1.4-6.7-5-4.6 6.7-.8z" fill="#ffc93c" ${S}/>`,
  home: `<path d="M4 11 12 4.2 20 11v8.4a1 1 0 0 1-1 1h-4.2v-5.2H9.2v5.2H5a1 1 0 0 1-1-1z" fill="currentColor" ${S}/>
    <path d="M2.8 11.8 12 3.8l9.2 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  map: `<path d="M3.4 6.2 9 4.2l6 2 5.6-2v13.6l-5.6 2-6-2-5.6 2z" fill="currentColor" ${S}/>
    <path d="M9 4.2v15.6M15 6.2v15.6" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".55"/>`,
};

export function icon(name, cls = '') {
  return `<svg class="ic ic-${name} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name] ?? ''}</svg>`;
}

// Alle <i data-icon="…"></i> im HTML durch die Grafik ersetzen
export function hydrateIcons(root = document) {
  for (const el of root.querySelectorAll('[data-icon]')) {
    el.outerHTML = icon(el.dataset.icon, el.className);
  }
}
