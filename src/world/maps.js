import { BIOME } from './tiles.js';

// Spielbare Karten. "mix" = alle Natur-Welten mit Übergängen, "single" = nur eine Welt,
// "hannover" = handgebaute Stadtkarte nach dem Vorbild des Stadtteils List.
export const MAPS = [
  { id: 'world', name: 'Weltreise', desc: 'Alle Welten mit weichen Übergängen', kind: 'mix', colors: ['#d8c068', '#3f8f3a', '#f0d49a', '#e9f1f6'] },
  { id: 'savanna', name: 'Savanne', desc: 'Goldenes Gras, Akazien, Wasserlöcher', kind: 'single', biome: BIOME.SAVANNA, colors: ['#d8c068', '#b06d44'] },
  { id: 'jungle', name: 'Dschungel', desc: 'Urwald, Lagunen und Tempelruinen', kind: 'single', biome: BIOME.JUNGLE, colors: ['#3f8f3a', '#36c0c2'] },
  { id: 'desert', name: 'Wüste', desc: 'Tafelberge, Kakteen und Oasen', kind: 'single', biome: BIOME.DESERT, colors: ['#f0d49a', '#c0623a'] },
  { id: 'ice', name: 'Eiswelt', desc: 'Iglus, Kristalle und glatte Seen', kind: 'single', biome: BIOME.ICE, colors: ['#f6fafc', '#a9dcf2'] },
  { id: 'canyon', name: 'Canyonland', desc: 'Rote Tafelberge, Schluchten, Felsbögen', kind: 'single', biome: BIOME.CANYON, colors: ['#c4693d', '#e8a27a'] },
  { id: 'prairie', name: 'Prärie', desc: 'Weites Grasland mit Windrädern', kind: 'single', biome: BIOME.PRAIRIE, colors: ['#a9c46a', '#9c7a50'] },
  { id: 'insel', name: 'Inselwelt', desc: 'Große Insel: Schneeberge, Wiesen, Dschungel, Wüste, Seen und Flüsse', kind: 'island', start: 'Inselmitte', colors: ['#f2f6fa', '#4f9a3f', '#e8cf98', '#2f7fc0'] },
  { id: 'costa', name: 'Costa Bonita', desc: 'Sonnenküste: Strand, Promenade, Golfplatz, Weinhänge und Villen am Berg', kind: 'costa', start: 'Strandpromenade', colors: ['#3cc4cc', '#f3e1b0', '#f6f4ee', '#5cbf48'] },
  { id: 'bucht', name: 'Mangrovenbucht', desc: 'Reine Natur an der Golfküste: Bucht, Strände, Mangroven, Sumpf und Marsch – kaum Hindernisse', kind: 'bay', start: 'Damm', colors: ['#2f9fa8', '#f6f1e2', '#4f5a34', '#a8b25a'] },
  { id: 'skyport', name: 'Skyport', desc: 'Großer Flughafen mit Startbahnen, Terminal, Hangars, Fracht, Autobahnkreuz und Umland – viel Platz zum Fahren', kind: 'airport', start: 'Terminal', police: 'airport', colors: ['#3a3d42', '#b0b2b0', '#f2c230', '#86b05a'] },
  { id: 'terra', name: 'Terra Roxa', desc: 'Weites Grenzland am Amazonas: Rinderweiden, rote Pisten, braune Flüsse, Fazendas, Dörfer und Buschpisten – flach und offen für Vollgas', kind: 'terra', start: 'Estrada', colors: ['#b4582f', '#86b84a', '#9c7a4e', '#3f7a32'] },
  { id: 'neon', name: 'Neon-Nacht', desc: 'Riesige Großstadt bei Nacht: Neon-Hochhäuser, Leuchtgassen, Hafen, Hochstraße und nasse, spiegelnde Straßen', kind: 'night', start: 'Avenue', police: 'night', colors: ['#0b0e1a', '#ff3d8b', '#2fd3e0', '#ffd21f'] },
  { id: 'rione', name: 'Rione Notte', desc: 'Raue Hafenstadt im Süden: breite Corsi, enge Gassen, Hinterhöfe, Streetrace-Treffpunkte', kind: 'rione', start: 'Corso', colors: ['#47494d', '#d9a95e', '#c77a5a', '#85807a'] },
  { id: 'sperrzone', name: 'Sperrzone 7', desc: 'Riesiges Militär-Sperrgebiet: Luftwaffenbasis mit Startbahnen, Hangars, Kasernen, Radartürmen, Bunkern, Checkpoints – drumherum Wälder, Berge, Felder und Fluchtwege', kind: 'military', start: 'Südtor', police: 'military', colors: ['#5a6240', '#9ea09c', '#3a3d42', '#4a6433'] },
  { id: 'frostheim', name: 'Frostheim', desc: 'Verschneites Weihnachtsdorf: Marktplatz mit riesigem geschmücktem Baum und Buden, Lebkuchenhäuser, Tannenwald, zugefrorener Teich, Lichterketten und Schneefall', kind: 'xmas', start: 'Marktplatz', police: 'xmas', colors: ['#eef4fb', '#b5542f', '#2f6b4a', '#cfeefb'] },
  { id: 'marokko', name: 'Rif & Küste', desc: 'Grünes Rif-Hinterland an der marokkanischen Mittelmeerküste: geschwungene rote Erdpisten, grüne Cannabis-Plantagen und Olivenhaine, Lehm-Dörfer mit Minarett, einsame Gehöfte und verlassene Lagerhallen, Flüsse mit Holzbrücken, dazu türkises Meer mit felsiger Küste und einem kleinen Fischerhafen', kind: 'marokko', start: 'Küstenpiste', colors: ['#74a442', '#b0683c', '#3fa8b0', '#cbb085'] },
  { id: 'list', name: 'Hannover-List', desc: 'Gründerzeit-Viertel, Stadtwald und Kanal', kind: 'hannover', start: 'Hauptbahnhof', colors: ['#c9c5bb', '#4f7a3a', '#3d8fd6'] },
  { id: 'sandbox', name: 'Spielplatz', desc: 'Deine eigene Karte: Schanzen, Boost-Pads, Blöcke und Wände auf einer begrenzten Fläche bauen und gleich befahren', kind: 'sandbox', start: 'Mitte', colors: ['#7fae4e', '#f2b42a', '#29e0ff', '#9aa3ad'] },
];

export const mapById = id => MAPS.find(m => m.id === id) ?? MAPS[0];

// Wochen-Karte: Die Weltreise ist immer spielbar, dazu jede Woche (Wechsel montags 0 Uhr Ortszeit) genau eine weitere Karte.
// Reihenfolge fest, damit alle Spieler dieselbe Karte haben. In der Woche ab 30.11.2026 ist es die Wüste.
export const ALWAYS_MAP = 'world';
const ROTATION = ['desert', 'neon', 'skyport', 'costa', 'jungle', 'marokko', 'terra', 'ice', 'rione', 'canyon', 'bucht', 'savanna', 'list', 'prairie', 'insel'];
const DAY = 86400000;
const weekNo = now => Math.floor((Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / DAY) + 3) / 7);
const START_WEEK = weekNo(new Date(2026, 10, 30, 12).getTime());
export const weeklyMapId = (now = Date.now()) => ROTATION[(((weekNo(now) - START_WEEK) % ROTATION.length) + ROTATION.length) % ROTATION.length];
export const nextWeeklyMapId = (now = Date.now()) => weeklyMapId(now + 7 * DAY);
// Alle Karten sind frei spielbar (keine Wochen-Sperre mehr).
export const mapOpen = () => true;
