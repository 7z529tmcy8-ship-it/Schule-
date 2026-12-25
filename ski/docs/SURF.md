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

## Schritt 4: Atlantik-Küste und Kite

Der aktuelle Einstieg `/ski/surf/` ist jetzt das Küstenlabor, mit separater Sport- und Wellenauswahl.
Beispiel: `/ski/surf/?welle=gross&sport=kite`. Die isolierten Aufrufe von `createWaveField` und
`createSurfer` ohne die neuen Optionen behalten das bisherige Laborverhalten.

### Kamera
- Die Standardansicht schaut in Weltkoordinaten stets nach +z, landwärts. Ausgangswerte Surf:
  8 m hinter dem Fahrer, +3,5 m Höhe, Zielpunkt +14 m / +0,5 m, x-Verzögerung 1,5 s.
  Der x-Versatz wird begrenzt, damit der Fahrer nicht herausfährt. Die Kamera blickt nie mit der
  Board-Gier mit. Ihre Höhe erhält eine gedämpfte Anpassung und die Sicherheitsgrenze 1,2 m über Wasser.
- Große Wellen erhöhen Höhe und Abstand; der Monster-FOV reagiert auf die Abfahrt. C und der
  Kamera-Knopf schalten zur bisherigen Seitenperspektive.
- Kite-Rückansicht: Ausgangswerte 12 m / +5 m, zusätzliche Bildausschnitt-Anpassung für Schirm und
  Fahrer. Der Abstand kann insbesondere im Hochformat deutlich größer werden. In der optionalen
  Seitenansicht ist der Schirm nicht garantiert vollständig sichtbar.

### Küste und Auslaufen
- `src/coast.js` definiert die gemeinsame gekrümmte Uferlinie, Landhöhe, Tiefe, Canyon, Shoaling
  (1,0–1,6) und Weißwasseranteil. Startabstände 550 / 650 / 780 / 900 m (lokale Krümmung kann
  diese leicht verändern). Wellen werden über der Rinne verstärkt; der Flankengrad wird zur
  Sicherung der zeitlichen Stetigkeit begrenzt.
- Die letzten 120 m bauen die Amplitude ab. Ein eigener Auslaufregler hält den Fahrer auf dem Wasser,
  vermindert Querfahrt und Geschwindigkeit und stoppt ihn 1,5 m vor dem Ufer. Kein befahrbarer Strand.
  Dieser Arcade-Auslauf ist bewusst keine vollständige Simulation der Brandungszone.
- `surf/coast-view.js` erzeugt einen fiktiven atlantischen Ort: Sandsteinklippe, Leuchtturm/Festung,
  Sichelstrand, Ortschaft, Promenade, Boote und grüne Hügel. Zwei zusammengeführte Vertexfarb-Meshes,
  44.822 Dreiecke. Fernwasser reicht bis zur Küste, Shader schneidet Wasser an derselben Uferlinie ab.
  Schaum und Gischt benutzen die bestehende Wasser- und Partikelpipeline. Monster besitzt dunkleren Himmel.

### Kite
- Neues `src/kite.js`: Grundwind 9–14 m/s, stetige Böen bis ±25 %, Richtung etwa 30° gegen +z.
  Punktmodell mit 22-m-Leinen, Azimut ±80°, Höhe 5–85°. Scheinbarer Wind berücksichtigt die Schirm-
  und Fahrerbewegung. Der Zug folgt der Leinenrichtung, ist auf 2700 N begrenzt, pro festem Schritt
  maximal 2,7 % des Höchstwertes geändert. Die Finnenführung und bewegte Wasseroberfläche bleiben aktiv.
- Die Parkhilfe hält ungefähr 45° / ±35°. Ein aktiver Send löst bei gemessenem vertikalem Zug einen
  Absprung aus. Die Starthilfe stellt eine Mindest-Abhebegeschwindigkeit relativ zur Wasseroberfläche
  bereit (6,1–7,2 m/s); Depower begrenzt Dauerauftrieb. Das ist eine spielbare Näherung, keine CFD- oder
  Stoffsimulation. Kite-Zug wirkt auch in der Luft zusätzlich zur Wellenphysik; die relative Landung bleibt.
- Bei Schirmwasserkontakt am Fensterrand: 2 s Zugabbau, danach automatische Wiederaufstieg-Hilfe.
  Extremzug quer zum langsam fahrenden Board kann einen Wipeout auslösen.
- `rider.js` ergänzt nur die Kite-Option: Twintip, Schlaufen, Trapez, Bar und Arme zur Bar per IK.
  `surf/kite-view.js` zeichnet gewölbten Schirm mit fünf Streben und vier dynamisch durchhängenden Leinen.
- Links auf Touchscreen Schirm horizontal/vertikal ziehen, rechts Board lenken bzw. in der Luft drehen.
  Pfeile = Schirm, A/D = Board, W = kurzer Zugstoß. Die Windanzeige zeigt m/s, Richtung, Winkel und Zug.

### Punkte und Ritt-Ende
- `src/surf-score.js`: Punkte pro Physikschritt für Wellenzeit, Pocket, Weißwassernähe, Cutbacks,
  Airs/Rotation sowie Kite-Höhe. Combo bis ×4, Rücksetzung bei Crash oder Wellenverlust.
- Zeit, Topspeed, Punkte, längste Luftzeit, Sprünge und Bestwert in der Ergebnis-Karte. Bestwert lokal
  nach Sportart und Wellengröße; nach sechs Sekunden oder per Knopf Überblende und nächste Welle.
  `src/ride.js` erstellt die Session und setzt die Wertung beim nächsten Ritt zurück.

### Gemessene Prüfung (Node-Simulation, keine echte iPad-Messung)
- Alle 16 gelieferten bisherigen Surf-Tests und 16 neue Tests: **32/32 bestanden**, keine alte Testschwelle geändert.
- Trimmen bis zum Ufer, Seed 7: Entspannt 79,3 s; Standard 85,8 s; Groß 89,6 s; Monster 90,0 s;
  jeweils genau ein `rideEnd`, kein Sturz. Canyon-Maximum im Monster-Sampling 6,88 m gegenüber 4,39 m
  neben der Rinne (Faktor 1,57). Gemessene Höhenänderungen im Küsten-Sampling unter 0,12 m/Schritt.
- Rückkamera: 0° Gierabweichung beim Cutback, mindestens 1,2 m Wasserfreiheit. Kite-Kamera auf festen
  Fensterextremen und 60 s dynamische Eingaben in Quer-/Hochformat geprüft.
- Kite-Flachwasser: 60 s Fahrt ≥20 km/h, quer zum Wind >50 m nach 30 s. Send-Bot landet mindestens
  fünf Sprünge mit mehr als 1,5 s Luftzeit in 90 s, ohne Sturz; die getesteten langen Sprünge ca. 2,0–2,2 s.
  30/60/144 FPS gleiche Physikbahn, Zugänderung ≤3 %; Wasserfehler und Wiederaufstieg geprüft.
- Szene per Node mit echter Geometrie, aber simuliertem DOM/Renderer initialisiert: zu Stichprobenzeiten
  max. 40 sichtbare Mesh-/Material-/Linien-/Partikel-Batches und 109.784 Dreiecke (ohne GPU-Culling;
  keine am Gerät gemessenen GPU-Draw-Calls). Küsten- und Wassergeometrie zusätzlich im Software-GL-Preview
  geprüft; Wasser-GLSL kompiliert und gelinkt. Vergleich der Mesh-Geometrien des bisherigen
  Snowboard- und Surfboard-Modells unverändert.
- Nicht verfügbar: 65 Tests des Hauptspiels und echtes iPad/Browser-WebGL; keine Vercel-Veröffentlichung.
  `player.js` bleibt unangetastet. Das Höhenfeld ist weiterhin keine befahrbare 3D-Tube.

## Schritt 5: Optik, Performance und aufgeräumtes Spiel (Feedback der Screenshots)

- **Spieloberfläche:** Während des Ritts nur ein kleiner Pause-Knopf, Fahrt-HUD und im Kite-Modus
  der Wind. Wellenauswahl, Sportart, Kameraeinstellung und Steuerungsanleitung liegen im Start-/Pausenmenü.
  FPS/Technikdaten sind beim Laden aus; sie können im Menü oder mit H eingeschaltet werden.
  C wechselt die Kamera; Escape öffnet/schließt das Menü. Der Ritt pausiert vollständig, bis man fortsetzt.
  Die pausierte Szene wird nur bei einer Änderung (Kamera, Auflösung, neues Menü) erneut gerendert.
- **Kamera:** Die landwärts gerichtete Standardkamera sitzt näher und höher, blickt mehr auf die
  abfallende Wasseroberfläche und behält die Küste im Ausschnitt. Ihre Welt-Gier bleibt unverändert.
  Für den Blick auf die steile Vorderseite gibt es die breitere, aus dem Wellental blickende Ansicht
  „Wellenwand“. Die feste Rückansicht kann die abgewandte Vorderwand naturgemäß nicht aus allen Positionen zeigen.
  Der Kite benutzt weiterhin die dynamisch eingepasste Rückkamera.
- **Küste:** Die Landhöhe der Landspitze wurde zum schroffen Sandsteinplateau mit lokalen Felsrippen
  und steilem Meeresabbruch umgeformt. Uferlinie, Tiefe, Canyon, Shoaling und Wasserphysik bleiben identisch.
  Die Küste bleibt in zwei zusammengeführten Meshes; einfache Lambert-Beleuchtung statt PBR.
- **Wasser:** Unregelmäßige, entfernungsgefilterte Noise-Strukturen statt gleichförmiger Sinus-Rillen;
  differenzierte Kamm-/Flankenfarben, zusätzliche Weißwasserdetails und Gischt am hohen Monster-Kamm.
  Detailstruktur nur im Nahradius; der Shader verwendet einen arithmetischen Hash statt vieler Sinus-Hashes.
  Wolken sind ebenfalls unregelmäßig. Fahrer und Kite sind durch helleren Himmel-/Sonnenanteil besser ausgeleuchtet.
- **Grafikqualität:** Automatisch, sparsam oder scharf. Im Auto-Modus sinkt die interne Auflösung bei
  anhaltend langsamen Frames stufenweise bis DPR 0,65; nach stabil schnellen Frames steigt sie wieder.
  Auflösung ist bei DPR 1,5 begrenzt; MSAA aus. Die Qualität wirkt ausschließlich auf die Darstellung.
  Im Küstenmodus bleibt das feine Raster um den Fahrer bei 2,1 m × 0,36 m, sein Bereich ist aber kleiner.
  Nahe und ferne Wasserraster zusammen: 43.008 statt 58.736 Dreiecke. Das gesamte Szenenbudget sank
  in den gleichen Stichproben auf maximal rund 97.000 Dreiecke (Node-Geometriezählung, keine GPU-Messung).

### Prüfung, aktueller Stand
- 36/36 verfügbare Surf-/Kite-/Darstellungstests grün (vier zusätzliche Tests für Grafikautomatik,
  Felsplateau, Rastergenauigkeit und Kamerabildausschnitt; keine alten Testschwellen geändert).
- Node-Szenencheck: Pause, Fortsetzen, Einstellungen und Ritt-Ende für beide Sportarten geprüft.
  Geometrie im vollständigen Szenencheck: Surf 94.903, Kite 96.904 Dreiecke am geprüften 12-s-Punkt.
  37 bzw. 40 Batches; die tatsächliche GPU-Zahl kann abweichen. Kein neues `player.js`, `surf.js`,
  `wave.js`, `kite.js`, `ride.js` oder `rider.js` gegenüber der vorherigen Atlantik-Fassung verändert.
- Wasser- und Himmel-GLSL in Software-GL kompiliert und gelinkt, Küsten-/Wasser-Vorschau intern geprüft.
- Nicht am echten iPad getestet; keine Aussage über erreichte FPS. 65 Hauptspieltests fehlen weiterhin.
  Keine Veröffentlichung auf Vercel.

## Schritt 6: Zwei-Hälften-Steuerung und Wellenfahrt (Arcade-Prototyp)

Nach dem Hochformat-Video wurde die Surf-Steuerung getrennt von Schnee/Sand und Kite erneuert.
Die spielbare Surf-Seite aktiviert `holdMode:true`; die bisherigen API-Tests ohne diese Option laufen
weiterhin mit ihrer alten Steuerung. Kitesurfen nutzt dieselbe vorherige Kite-Physik und -Eingabe.

### Bedienung
- Linke Hälfte des Displays halten = in Bildschirmrichtung links fahren; rechte Hälfte = rechts.
- Berührung bestimmt einmal die Seite, bleibt bis zum Loslassen dort. Kein Drag, kein Joystick,
  keine Kreise oder Fingerpunkte. Beide Seiten gleichzeitig oder Loslassen = aktuelle Linie halten.
  A/D und Pfeiltasten funktionieren ebenfalls. In der Luft geben die Tasten Drehimpulse.
- Die Steuerung wird beim Pausieren, Fingerabbruch, Fokusverlust und Tab-Wechsel zurückgesetzt.
  Die Anleitung bleibt ausschließlich im Menü. Die optionale landwärts gerichtete Kamera kehrt die
  Zuordnung der Welt-x-Richtung um, damit links/rechts auch dort Bildschirmrichtungen bleiben.

### Neue Fahrphysik (`src/surf-hold.js`, `holdMode`)
- Die gewünschte Seite gibt eine Zielrichtung entlang des Kamms vor, keinen unbegrenzt aufsummierten
  Gierwinkel. Die Geschwindigkeit wird auf der lokalen Tangentialebene umgelenkt. Drehrate
  geschwindigkeitsabhängig 0,72–1,65 rad/s (max. ca. 95°/s), mit weicher An-/Absteuerung.
- Geschwindigkeit bleibt bei einer Kurve vor expliziter Reibung/Schub erhalten. Der kleine Pumpterm
  greift nur bei echter Kurve in der steilen Pocket, nicht für das bloße Halten eines Buttons.
  Eine begrenzte Trimmhilfe hält die Linie zur Welle; bei Richtungswechsel kann der Fahrer bewusst
  wieder zur Bruchstelle gelangen und dort stürzen. Lippe, Luftphysik und bewegter Wasserkontakt
  gelten weiter; keine manuelle Sprungtaste oder zusätzliche Achse.
- Im 120-m-Auslauf kann man seitlich weiter lenken, während die landwärts gerichtete Auslaufhilfe
  sanft abbremst. Auf Flachwasser keine dauerhafte Beschleunigung durch gehaltene Taste.

### Kamera
- Surf-Standard „Wellenfahrt“: schräg vom Wellental auf die Wellenwand, seitlicher Versatz folgt
  gedämpft dem Fahrtempo, kein Mitdrehen um 180° bei Cutbacks. Kamera folgt der Spielerposition
  direkt und dämpft nur ihre relativen Offsets. Das hält sie auch im Hochformat stabil.
- Neun Höhenfeld-Samples entlang der Sichtlinie zum Board schützen gegen Wasserverdeckung.
  Das ist eine Kontrolle der physischen Fläche, nicht der separat gezeichneten, überrollenden Lippe.
- Im Menü oder mit C kann weiterhin auf „Küstenblick“ gewechselt werden. In der Wellenfahrt-Ansicht
  ist die Küste nicht stets sichtbar, dafür die Vorderseite der Welle. Kite-Kameras unverändert.

### Prüfung
- 42/42 verfügbare Tests bestanden. Sechs neue Tests: Touch-Link/Rechts/Release und Abbruch, Richtungswechsel
  auf ungebrochener Welle, keine Kreisdrehung/Beschleunigung auf Flachwasser, vier Küstenritten,
  Hochformat-Sichtlinie und Bildratenunabhängigkeit. Alle 36 vorherigen Tests bleiben unverändert grün.
- Ungebrochene Standardwelle mit wechselnden 2,5-s-Hold-Eingaben: Mindesttempo >35 km/h;
  nach zwei Sekunden liegt die Fahrtrichtung auf der gewünschten Seite. Vier Trimm-Ritte ohne Sturz
  in 78,6–89,9 s bis zum Ufer. Bewusst gegen die Bruchrichtung lenken kann weiterhin zum Wipeout führen.
- Node-Szenenadapter prüfte Rechte-Hälfte-Touch, keine Kreise, Standardkamera, Pause und Ende für Surf,
  sowie den unveränderten Kite-Pfad. Software-GL-Vorschau für Wasser und neuen Hochformat-Blick geprüft.
- Grenzen: echte Touch-Latenz und Spielgefühl auf dem Smartphone müssen erneut ausprobiert werden;
  65 Hauptspiel-Tests nicht vorhanden. Keine Veröffentlichung auf Vercel.

## Steuerung überarbeitet (nach Rückmeldung)
- **Lenken wie beim Snowboard:** Halten dreht das Board weiter, solange gehalten wird. Rechts halten ist eine Rechtskurve.
  Vorher stoppte die Drehung, sobald die gewählte Seite erreicht war.
  Loslassen bedeutet geradeaus. Die Pocket-Hilfe ändert dann nur noch, wie steil man fährt, nie die Seite.
- **Start gerade Richtung Küste:** Es geht nicht mehr automatisch nach rechts, der Spieler wählt die Seite.
- **Kein Wipeout mehr durch Weißwasser am Kamm** (Haltemodus). Weißwasser bremst und schiebt Richtung Ufer, danach kann man die nächste Welle nehmen.
  Das automatische Neusetzen auf eine Welle kommt erst nach 25 s statt nach 6 s ohne Welle.
- **Tests angepasst** (`hold-ride.test.mjs`):
  - Lenkung stoppt nicht, keine Energie aus dem Nichts.
  - Cutback hin und zurück, alle vier Wellen erreichen nach einer Kurve das Ufer.
  - Ohne Eingabe kein Sturz.
  - Mindesttempo beim 180°-Cutback ist 15 km/h (gemessen 17 km/h).
