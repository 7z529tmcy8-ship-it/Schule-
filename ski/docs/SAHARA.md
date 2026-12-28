# SAHARA SURF – Map-Redesign

> Hinweis (später): Alpen, Open World und die Ausrüstung „Ski“ wurden danach komplett aus dem Code gelöscht. Erwähnungen unten beschreiben den Stand zur Zeit des Redesigns.

Steuerung, Fahrphysik, Strecken und Spielstände sind unverändert. Es gibt keine neuen Spielsysteme. Vorher-Stand: Commit `e7b14d3`.

## Umgesetzt
**Dünen**
- Hintergrund: Statt spitzer Pyramiden stehen jetzt zwei Reihen geschwungener Riesendünen (weiche Luvseite, scharfer Kamm, steile Leeseite) und dahinter geschichtete Sandstein-Tafelberge.
- Neben den Fahrlinien liegen im Dünengebirge und im Tal Riesendünen bis ca. 36 m Höhe als Teil des Geländes, also befahrbar. Die Linien selbst bleiben unverändert.
- Windrippel unregelmäßig: verzogen, Stärke wechselt.

**Roter Canyon**
- Wände in Felsstufen (Simse). Die Wandhöhe wechselt entlang der Strecke (enge Passagen und offene Stellen), seitliche Kerben wirken wie Nebenschluchten.
- Sandsteinschichten in sieben Rot-, Orange- und Brauntönen. Auf den Plateaus liegt blanker Fels mit Sandflecken.
- Steinbögen neu: dicker, unregelmäßiger Querschnitt, breite Füße, Schichtfarben.
- Weniger und tiefer eingesunkene Felsbrocken, vor allem am Wandfuß statt mitten in der Wand.

**Kasbah-Dorf**
- Lehmbauten mit eingezogenem Oberteil, Brüstung und gestuften Zinnen.
- Holzbalken-Köpfe, Zierband, Bogentüren in Blau, Grün und Braun, kleine Fenster mit Holzgittern.
- Dachterrassen mit Teppich, Pflanzkübel und Sonnensegel.
- Hofmauern mit Toren schließen die Gassenfront.
- Drei verjüngte Kasbah-Türme.
- Marktstände an der Hauptgasse: gestreiftes Stoffdach, Gewürzkegel, Töpfe. Der Abstand zwischen Gasse und Häusern ist dafür von 1,2 m auf 3,6 m vergrößert.
- Dachsprünge und die halb im Sand versunkenen Häuser bleiben.

**Oase**
- Größerer türkisfarbener See (Radius 58 statt 44 m).
- Dichtere Palmenhaine in natürlichen Gruppen mit Lichtungen.
- Lehmhäuser am Ufer, ein Holzsteg und geparkte Geländewagen.

**Grafik und Atmosphäre**
- Klarer blauer Himmel statt grauviolett, wärmeres Licht, wärmere Schatten.
- Weitere Sicht (Nebel 700–8500 m). Das Horizontband ist entfernt.
- Boardspur als Rinne mit dunklen Rändern statt eines geraden Streifens. Das gilt auf allen Karten.
- Dichtere Sandwolken beim harten Carven.
- Sandboard-Outfit: helle Leinenjacke, sandfarbene Hose, rotes Halstuch, helle Kappe, blaue Brille.

**Technik**
- Canyon, Dorf und Oase werden nur gezeichnet, wenn sie in Reichweite liegen.
- Fehler behoben: Leere Plätze im Spur-Puffer erzeugten eine dünne Linie zum Weltursprung.

## Tests
- `node --test`: input 5, sim 16, sahara 17, world 27 – alle bestanden. Die Sahara-Tests fahren die Hauptlinie mit Ski und Board, prüfen Dünenkämme, Drops und Kicker und ob der See überläuft.
- Hindernis-Prüfung im Browser:
  - 812 Hindernisse sind gesetzt.
  - Neue Hofmauern ragten zuerst in die Seitengasse; behoben (jetzt kleine Kreise entlang der Mauer).
  - 8 Zelte und Geländewagen stehen im breiten Start- und Zielbereich, so war es schon vorher.
- Browser (Chromium mit Software-Rendering): Sahara, Open World und Alpen starten ohne Fehler.
- Die Hindernis-Prüfung kontrolliert nur, ob ein Hindernis in eine Fahrlinie ragt. Ob die neuen Häuser, Stände und Mauern mitten in der Fahrt sauber kollidieren, ist nicht automatisch getestet (die Fahrtests laufen ohne Hindernisse).

## Leistung (Testbrowser mit Software-Rendering, kein iPad)
| Stelle | vorher | nachher |
|---|---|---|
| Start | 264–266 Calls / 305–312 k Dreiecke | 188–211 Calls / 278–302 k |
| Dünenkamm | – | 182 / 354 k |
| Canyon | – | 183–192 / 375–406 k |
| Dorf | – | 172–178 / 409–448 k |
| Oase | – | 162 / 411 k |
| Tal | – | 99 / 257 k |

Für die einzelnen Stellen gibt es keine Vorher-Messung. Im Dorf liegt die Zahl der Dreiecke etwa auf der Höhe der teuersten Stelle der Open World (ca. 430 k), die Zahl der Draw Calls ist niedriger. Auf einem echten iPad ist nichts gemessen.

## Grenzen
- Die Steinbögen sind immer noch Bögen aus einem Stück, kein frei geformter Fels.
- Die Plateau-Linie im Canyon hat scharfe Abbruchkanten (das sind die Drops).
- Die Häuser sind aus Quadern gebaut (Low-Poly), ohne Innenräume. Die Innenhöfe sind nur angedeutet (Hofmauern mit Tor).
- Die Sandwolken nutzen dieselben Partikel wie der Schnee-Spray.
- Die Fernsicht wirkt am Horizont etwas milchig.

## Optik-Update v2 (aus der Tech-Demo übernommen)

Nur SAHARA SURF; Alpen und Open World unverändert. Steuerung, Physik, Gelände- und Dünenform, Strecken und Kollisionen unverändert.

- Sand: feine Windrippel als Normalkarte in Weltkoordinaten (ein Texturzugriff, ohne anisotrope Filterung, nur bis 160 m),
  Kachelung durch großräumig verschobene Koordinaten aufgelöst, fleckige Stärke; die alten Farbstreifen-Rippel sind entfernt;
  warmes Streulicht vom Sand gegen oliv wirkende Schattenseiten (`src/world.js`, `src/sandtex.js`).
- Schatten: Mitte im Lichtraum auf ganze Texel eingerastet, Normal-Bias passend zur Texelgröße (`src/sky.js`).
- Wasser: See mit Tiefenfarbe (Ufer hell und durchscheinend, Mitte dunkel), nicht metallisch, sanfte, langsame Wellen; Kanäle ebenfalls nicht metallisch.
- Fahrer: warmes Weiß, Schiefergrau, Terrakotta-Akzent, bronzene Brille.
- Lehmhäuser natürlichere Ocker-/Lehmtöne, Sandsteinschichten gedämpft.

Messung (SwiftShader, 1180×820, abwechselnd je zweimal, Median-Bildzeit): Oase alt 441/502 ms, neu 397/491 ms;
Markt alt 411/438, neu 436/367; Düne nah alt 207/261, neu 255/245 → im Rahmen der Messschwankung gleich.
Ein erster Versuch mit anisotroper Filterung war ca. 40 % langsamer und wurde verworfen. Auf echtem iPad nicht gemessen.
