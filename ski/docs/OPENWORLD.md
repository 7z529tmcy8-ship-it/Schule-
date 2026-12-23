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
