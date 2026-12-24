# Surfmodus – Wellenlabor

Aufruf: `/ski/surf/` (eigene Seite, noch nicht im Spielmenü). Erst wenn eine einzelne Welle sicher funktioniert,
folgen Ozean und Küste. Schnee- und Sand-Physik (`src/player.js`) sind unverändert.

## Dateien
- `src/wave.js` – Wellenfeld (ohne Grafik, in Node testbar)
- `src/surf.js` – Surf-Physik mit festem Zeitschritt
- `surf/surf-main.js` – Fahrer, Kamera, Anzeige und Eingabe
- `surf/water-view.js` – Wasser-Raster, Wassershader und überrollende Bruchlippe
- `tests/surf.test.mjs` – 14 Physik-/Höhenfeld-Tests
- `tests/surf-view.test.mjs` – Mesh-Regressionstest (mit vorhandener Three.js-Datei)

## Wellen
- Asymmetrisches Profil statt Sinus: kurze Flanke vorn, oben am steilsten (Lippe), nach unten hohl auslaufend
  `(1 − t)² (1 + lip·t)`; langer, flacher Rücken `(1 + cos πu) / 2`.
- Jede Welle eigen (Startwert): Grundhöhe 2,7–3,5 m, Flankenbreite, Lippenschärfe, Rückenlänge, Kammbiegung, Sektionen
  entlang des Kamms (hohe Stellen sind steiler, flache zum Carven).
- Keine Sprünge: Wellen wachsen über 20 s an, laufen 95–125 s, klingen über 18 s ab; Formwerte wandern nur langsam.
  Test: höchstens 8 cm Höhenänderung pro Physikschritt, Amplitude ändert sich testweise höchstens 10 cm pro 0,25 s.

## Physik (vereinfachtes Wave-Energy-System)
- Fester Schritt 1/120 s über einen Akkumulator (`advance`), unabhängig von der Bildrate.
- Die bewegte Oberfläche hebt den Fahrer an (Energiequelle). Unter dem Kamm strömt das Wasser vorwärts.
  Die Finne führt seitlich relativ zum Wasser, der Widerstand wirkt längs.
- Carven lenkt seitliche Bewegungsenergie in Vorwärtsfahrt um. Dabei entsteht keine Energie.
- Pumpen: Aktives Carven in der steilen oberen Flanke (Pocket) holt zusätzliche Energie.
- Ohne Lenkeingabe dreht das Board sanft auf die Trimmlinie. Das ist eine Hilfe wie die Landehilfe beim Snowboard.
- Kontakt, Absprung und Landung rechnen mit der Geschwindigkeit relativ zur bewegten Oberfläche.
- Sprünge entstehen nur physikalisch an der Lippe. Es gibt keinen Sprung per Tippen.
- Kein Steckenbleiben im Tal: Kommt eine Flanke an und der Fahrer ist langsamer als die Welle, hilft das
  Anpaddeln. Nach 6 s ohne Welle wird er auf die nächste gute Welle gesetzt.

## Frühere Testergebnisse (Ausgangsstand, Simulation ohne Grafik)
- Trimmen allein: über 40 s auf einer Welle, etwa 12–13 m/s.
- Pocket-Carven: mindestens 12 % schneller als Trimmen, gemessen etwa 14–16 m/s gegen 12,4–13,2 m/s.
- Cutbacks in beide Richtungen: mindestens 4 Richtungswechsel, über 35 s auf der Welle, kein Sturz.
- Lippen-Sprünge (3 Wellen-Startwerte, je 80 s): mindestens 6 Sprünge über 0,3 s, alle „perfekt“ oder „sauber“,
  kein Sturz, höchstens 4-mal die Welle verloren.
- 360 in der Luft wird gestanden.
- Fahrer ohne Tempo im Tal: höchstens 7 s ohne Welle, danach über 30 s geritten.
- Bildrate 30, 60 oder 144 FPS: gleiche Schrittzahl und gleiche Bahn.
- Landung: Wer mit der Welle mitfährt, setzt weich auf. Wer stillsteht, prallt härter auf, weil die Flanke entgegenkommt.

## Schritt 2: Surfboard, Kamera, brechende Wellen
- Surfboard: spitze Nose, Squash-Tail, Rocker und drei Finnen. Dazu Neopren, barfuß, ohne Helm und Brille.
  Das ist eine Option im Fahrer-Modell, das Spiel selbst bleibt unverändert.
- Kamera: Die Seitenkamera steht tief im Tal vor der Welle und blickt schräg zurück auf Fahrer, Wand und Bruchstelle.
  C schaltet auf die Kamera hinter dem Fahrer um.
- Brechen: Jede Welle bricht 26–36 s nach ihrem Entstehen an ihrer Spitze. Die Bruchstelle läuft dann mit
  7–9 m/s in eine Richtung am Kamm entlang.
  - Dahinter liegt Weißwasser: niedriger, flacher, ohne Lippe, mit Schaumstreifen und Gischt an der Bruchstelle.
  - Der Übergang ist weich, über 40 m und 10 s.
- Schulter: Je weiter vor der Bruchstelle, desto flacher. Die beste Stelle liegt also nah am Curl.
  Wer nur trimmt, hält etwa 40 m Abstand. Wer pumpt, kommt weiter voraus.
- Weißwasser bremst stark. Tief darin auf der oberen Flanke gibt es einen Wipeout („Von der Lippe erwischt!“).
  Am Rand prallt man nur ab.
- Neue Tests: Die Bruchstelle läuft stetig, wer hineinfährt, wird erwischt, und wer carvt, hält mehr Vorsprung.
  Das Carving-Plus allein wird jetzt auf einer Welle ohne Brechen gemessen, weil der gute Fahrer sein Tempo
  sonst in Vorsprung umsetzt: mindestens 15 % schneller.
- Geänderte Schwellen in den Tests, ehrlich vermerkt:
  - Die Wellenhöhe an einem festen Punkt ändert sich jetzt bis 0,4 m/s statt 0,24 m/s, weil die Welle vor dem Brechen aufsteilt.
  - Die Grenze von 8 cm pro Physikschritt bleibt.
  - Der Sprungtest verlangt mindestens 5 statt 6 Sprünge in 80 s, weil der Test-Bot nur mit Vorsprung springt.

## Noch offen / bewusst vereinfacht
- Es gibt noch keine spielbare Tube. Die Bruchlippe rollt sich als sichtbares Mesh nach vorn, aber die Kontaktphysik bleibt ein Höhenfeld.
- Bisheriger Stand: etwa 10 FPS im Testbrowser ohne Grafikkarte. Für die neue Version liegt noch kein Browser-/iPad-FPS-Wert vor.

## Schritt 3: sichtbare Wellenwand, Wasseroptik und Curl
- Grundhöhe 2,7–3,5 m statt 1,7–2,5 m und weniger verbreiterte Schulter.
- Die Schulter fällt weiterhin ab, wird aber im oberen Viertel durch ein monotones, stetiges
  Profil deutlich hohler. Profil, Kontakt, Sprünge und Landungen benutzen dieselbe Höhenfunktion.
- Weißwasser blendet über 55 m / 12 s ein (statt 40 m / 10 s), damit die höhere Welle
  die bisherige Stetigkeitsgrenze von 8 cm/Physikschritt einhält.
- Sekundäre Bruchlippe: räumliches, mit der Bruchstelle wanderndes Curl-Mesh, das am Kamm beginnt
  und sich nach vorn überrollt. Nur Darstellung, noch keine separate Kollisionsfläche/Tube.
- Wasser-Shader: animierte kleinräumige Normalen, Blickwinkelreflexion, grün-türkiser Kamm,
  Schaum nach Bruchgrad, feine Boardspur und runde Spritzwasserpartikel. Durchscheinende
  Farbe ist ein Shader-Effekt, kein refraktives Volumenwasser.
- Seitenkamera aus der unteren Vorderseite der Welle, stabilisierte Richtung, echte
  Wasserfreiheit. C bzw. der Touch-Button schaltet zur Verfolgerperspektive.
- Höhe für jedes Raster spaltenweise aus demselben Wellenfeld; keine vereinfachte
  Kollisionsgeometrie. Fernraster bleibt im Nahbereich ausgespart. Schattenpass im Wellenlabor
  deaktiviert, durch Kontaktabdunklung ersetzt. FPS-Anzeige nutzt die echte Framezeit (bisher
  war sie durch den Physik-Zeitschrittkappungswert bei sehr langsamen Bildern verfälscht).

### Prüfung
```sh
cd ski
node --test tests/surf.test.mjs tests/surf-view.test.mjs
```
15/15 grün im Test mit der vom veröffentlichten Projekt stammenden Original-`noise.js` und Three.js r160.
Alle 12 ursprünglichen Tests bleiben unverändert, drei zusätzliche prüfen Rastergenauigkeit, steile obere Wand
nach 38 s und Geometrie der sich überrollenden Lippe. Bei Seed 7 nach 38 s: Kamm ca. 1,4 m über dem Fahrer,
obere Neigung bei 0,6 m vor Kamm ca. 0,60 m/m. Der Wasser-Shader kompiliert und linkt unter
OpenGL ES; Wasser-Mesh und Shader wurden dort gerendert. Kein vollständiger End-to-End-Browser- oder
iPad-Test möglich. `src/surf.js` und `src/player.js` nicht verändert.
