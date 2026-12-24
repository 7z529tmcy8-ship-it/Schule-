# WHITEOUT 2.0 – Beyond the Peaks: Entwicklungsprotokoll

## 1. Ausgangslage (vor dem Update)

Sicherung: Commit `5939330` auf `main` (lokal zusätzlich Tag `v1-vor-openworld`; das Hochladen des Tags wurde vom Server abgelehnt, der Commit liegt aber in der Versionsgeschichte).

| Bereich | Stand |
|---|---|
| Rendering | Three.js 0.160, eine Szene, Hemisphären- und Sonnenlicht mit Schatten (PCF soft), ACES-Tonemapping, Nebel |
| Gelände | Höhenfunktion entlang einer Talachse s (Alpen, Sahara), 96-m-Chunks mit 64×64 Feldern, grobes Fern-Gelände als Band |
| Kollision | Höhe aus derselben Funktion (Physik = Optik), Kreis-Kollider für Bäume, Felsen, Häuser |
| Physik | fester Schritt 1/120 s, Carven, Sprünge aus dem Gelände, Rails, Tricks, Landewertung |
| Kamera | Verfolger (Board) mit Sichtlinienprüfung, Ego-Sicht (Ski, optional Board) |
| Fahrer | prozedurales Voxel-Modell mit Bein-IK, Gewichtsverlagerung, Landungs-Federung |
| Speicher | localStorage: Rekord, Ausrüstung, Kamera, Karte |
| Karten | Alpen (4,2 km linear), Sahara Surf (4 km linear) |

Leistung im Testbrowser (Software-Rendering ohne Grafikkarte, 1180×820, daher nur relativ aussagekräftig):

| Ort | Zeichenaufrufe | Dreiecke | ms pro Bild |
|---|---|---|---|
| Alpen Start | 266 | 284 k | 164 |
| Alpen Snowpark | 106 | 72 k | 111 |
| Alpen Wald | 72 | 65 k | 100 |
| Sahara Start | 266 | 312 k | 178 |
| Sahara Dorf | 111 | 57 k | 112 |

Budget für 2.0: höchstens 300 Zeichenaufrufe und 450 k Dreiecke im sichtbaren Bild, Chunk-Bau außerhalb des Hauptthreads.

## 2. Masterplan Open World

Fläche 3,5 × 3,9 km (befahrbar etwa 2,6 × 3,2 km), Höhen 1.800 bis 3.600 m, ringsum gestaffelte Hintergrundketten.
Drei Täler nebeneinander, getrennt durch Grate mit Pässen; alle Routen sind talwärts fahrbar, Lifte führen zurück nach oben.

- **Sky Resort (Mitte):** Himmelshorn (3.600 m, dreikantige Pyramide) als Wahrzeichen; Gipfelplateau → Panorama (blau) und Gratabfahrt (rot) → Gravity Snowpark (Slopestyle, Big Air, Superpipe) → Resort Lärchenhof (Hotels, Chalets, Dorfstraße, Dächer-Line) → Talabfahrt.
- **Ice Kingdom (Westen):** Eiskuppel und Eisbruch (Gletscherabbruch in Stufen) als Wahrzeichen; Gletscherpass vom Gipfel → Eisfeld (blau, offen) und Eisschlucht (rot, zwischen Eiswänden) → Moränenweg zurück ins Resort-Tal.
- **The Dam (Osten):** Stausee zwischen Staumassiv (Tafelberg) und Wächter (Zackengipfel), Bogenstaumauer als Wahrzeichen; Ostflanke vom Gipfel → Uferstraße über die Mauerkrone → Kraftwerksweg (mit Lawinengalerie), oder Druckleitung (rot, über den Westsattel) → Flusstal; Kraftwerksstraße verbindet Resort und Damm.
- **Lifte:** Himmelshorn-Gondel (Resort → Gipfel), Park-Sessellift, Gletschergondel (Resort → Gletscherstation), Staumauerbahn (Flusstal → Stausee).
- **Startpunkte / Schnellreise:** Himmelshorn, Gravity Snowpark, Lärchenhof, Gletscherstation, Eisschlucht, Stausee, Staumauer, Flusstal.

## 3. Abschlussbericht (Stand Commit 463d650)

### 3.1 Tatsächlich umgesetzt
- **Open World** als eigene Karte („Open World“ im Menü, Standard für neue Spieler). Alpen Klassik und Sahara Surf bleiben unverändert wählbar.
- **Drei verbundene Regionen** in einem Höhenfeld von etwa 3,5 × 3,9 km:
  - **Sky Resort**: Gipfel-Abfahrt, Panorama, Grat, Dorfstraße, Dächer-Linie, Talabfahrt; Gravity Snowpark mit Slopestyle (3 Tables, 4 Rails, Bank), Big Air und Superpipe. Wahrzeichen: Hotels und Plaza im Dorf, Big-Air-Turm, Gondel.
  - **Ice Kingdom**: Passabfahrt mit Eisbruch, Eisfeld, Eisschlucht mit zwei Eisbrücken und gefrorenen Wasserfällen, Moränenweg. Wahrzeichen: Eisbruch mit Séracs, Forschungsstation. Keine Höhlen, keine Tunnel.
  - **The Dam**: Ostflanke, Uferstraße über die Mauerkrone, Kraftwerksstraße mit Galerie, Druckleitung, Flussabfahrt, Kraftstraße. Wahrzeichen: Bogenstaumauer mit Stausee, Krafthaus, Druckrohre, Hochspannungsleitung.
- **Übergänge**: Routen gehen ineinander über (20 Routen, Anschlüsse werden beim Laden in der Höhe angeglichen), Regions-Tore und Einblendungen beim Wechsel.
- **Reset und Schnellreise**: „Zum Gipfel“ führt zur Spitze der aktuellen Region; Pausenmenü mit gefundenen Startpunkten; Weltkarte mit Höhenschattierung, Routen und Liften, antippen = hinreisen.
- **Lifte**: 4 befahrbare Lifte (Sky-Gondel, Parklift, Eis-Gondel, Damm-Gondel) mit Fahrt-Ansicht, überspringbar.
- **Tageszeit** (Tag, Abend, Nacht mit Sternen, Laternen und Lichtern) und **Wetter** (klar, Schneefall, Nebel) in den Einstellungen.
- **Grafikstufen** (Pixeldichte, Schatten, Baumdichte), Fotomodus (drehen, zoomen, Brennweite, Tageszeit), Leben am Berg (26 Fahrer, Leute an Gebäuden, Pistenraupe), Untergrund-Sound (Pulver, Eis, Hall in der Galerie).
- **Physik = Optik**: Mauerkrone, Seeufer, Flussbett und Plätze sind Teil des Höhenfelds. Eis verringert Grip und Reibung.
- **Technik**: Chunks werden in einem Web Worker gerechnet (mit Ausweich-Variante ohne Worker), ferne Chunks mit gröberem Netz, Bäume mit Detailstufen.
- **Rekorde** (Tempo, Airtime) und gefundene Startpunkte werden im Browser gespeichert. Alte Spielstände bleiben gültig (neue Schlüssel, alte unverändert).

### 3.2 Grafik-Änderungen
Eigenes Gelände-Shading mit Schnee, präparierter Piste, Windkruste, Fels mit Streifen, Gletschereis, Beton und Ufer; Bergmassiv außerhalb der Welt; neue Baumarten mit Varianten; Materialien für Metall, Glas, Wasser, Eis und Lampen; Himmel mit drei Tageszeiten und Sternen; Talnebel; Kamera weicht Gebäuden aus und hat eigene Einstellungen für Pipe und Galerie.

### 3.3 Durchgeführte Tests
- Automatische Tests (`node --test tests/*.test.mjs`): 65 bestanden, 0 fehlgeschlagen (input 5, sim 16, sahara 17, world 27).
- `world.test.mjs` prüft u. a.: keine Stufen oder Löcher im Gelände, Snowboard fährt alle 20 Routen durch, Ski fährt die Hauptrouten, Airtime im Park, Höhe der Mauerkrone, Seetiefe, Reset und Schnellreise landen auf einer Route, Gebäude stehen neben den Routen.
- Browser-Tests mit Playwright (Chromium ohne Grafikkarte, Software-Rendering): Spielstart ohne Fehler in der Konsole, Liftfahrt, Pausenmenü, Weltkarte, Fotomodus, Screenshots aller Regionen bei Tag, Abend und Nacht.

### 3.4 Gemessene Leistung und Testumgebung
Gemessen nur im Testbrowser (Chromium mit Software-Rendering „SwiftShader“, keine Grafikkarte). Dort liegen alle Karten bei etwa 20 Bildern pro Sekunde, auch die alten. Das sagt **nichts** über ein iPad aus.

| Stelle | Draw Calls | Dreiecke |
|---|---|---|
| Alpen Klassik Start (vorher, Vergleich) | 266 | 284 000 |
| Sahara Start (vorher, Vergleich) | 266 | 312 000 |
| Panorama | ca. 280 | 275 000–300 000 |
| Eisfeld | ca. 186 | ca. 280 000 |
| Uferstraße | ca. 170 | ca. 310 000 |
| Druckleitung (teuerste Stelle) | 250–284 | 410 000–434 000 |

**Nicht getestet:** echtes iPad oder Handy. Erwartet wird, dass die Open World etwa so läuft wie die alten Karten, an der Druckleitung etwas schwerer. Falls es ruckelt: Grafikstufe in den Einstellungen senken.

### 3.5 Vereinfachungen
Lifte haben keine Warteschlangen; NPCs fahren feste Linien und reagieren nicht auf den Spieler; Wasser ist eine flache Fläche ohne Wellen; Wetter ändert sich nur über die Einstellungen; das Bergmassiv außerhalb ist nicht befahrbar.

### 3.6 Bekannte Fehler
- Die Fußgängerbrücke im Dorf ist nicht an die Häuser angeschlossen.
- Restaurant „Kanzel“ und die Dächer-Häuser sind teils von Bäumen verdeckt.
- An den Grenzen zwischen nahen und fernen Chunks können kleine Risse sichtbar sein.
- Das Massiv außerhalb der Welt wirkt etwas dunkel und hoch.
- Der Eisrand am Stausee wurde nicht genau geprüft.
- Beim schnellen Kamerawechsel (Schnellreise) fährt die Kamera kurz durch die Landschaft nach.

### 3.7 Nicht umgesetzt
Alle P2-Punkte (bewusst, da P0 Vorrang hatte); neue Fahrer-Animationen (die vorhandenen bleiben); Rekordbuch als eigene Seite (Rekorde stehen im Pausenmenü); Zeitlupe (nur auf ausdrücklichen Wunsch vorgesehen).

### 3.8 Gesicherter Stand
- Letzter Stand vor dem Update: Commit `5939330` (dorthin kann man zurück).
- Open-World-Commits: `673309e` (Blockout), `80d05d2` (Massiv, Materialien), `9c83b3d` (Tageszeit, Wetter, Lifte, Karte, Fotomodus, Leben), `463d650` (im Menü freigeschaltet, Detailstufen, Sound).
- Alles ist auf `main` gepusht und wird über Vercel unter `/ski/` ausgeliefert.
