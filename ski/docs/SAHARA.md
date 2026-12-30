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

## Dune & Board Update
Drei Teile. Physik, Landeschwellen, Lebenspunkte und Sturzbedingungen sind unverändert.

**1. Board-Werkstatt** (Hauptmenü, `src/shop.js`, `src/board-design.js`, `src/board-look.js`)
- Kategorien: Form, Oberseite, Unterseite, Schrift, Bindung, Fahrer.
- Form, Länge und Breite ändern nur die Optik. Physik und Kollision nutzen die Boardmaße nicht. Ein Test prüft, dass `player.js`, `race.js`, Gelände und `landing.js` die Board-Module nicht importieren.
- Ansicht: großes 3D-Board, frei drehbar, mit Zoom und den Ansichten Oberseite, Unterseite, Seite und Fahrer.
- Bis zu 12 Designs: neu, kopieren, umbenennen, löschen (mindestens eins bleibt). Gespeichert unter `whiteout-boards` in localStorage. Alte Spielstände bleiben gültig; ohne gespeicherte Designs gilt der alte Look.
- Fahrer: Nur die Farben von Jacke, Akzent, Helm und Brille ändern sich, Modell und Kleidungsform bleiben gleich.
- Das Design gilt in der dritten Person, in der Ich-Ansicht (Board und Ärmel) und im Rennen.

**2. Dune Line** (nur s < 1120, `src/terrain-sahara.js`)
- Neue schwarze Linie **Sichelkamm**:
  - Zweigt bei s ≈ 170 vom Dünenkamm nach links ab und läuft als langer Grat 13–17 m über dem Dünental.
  - Vier Windlippen als natürliche Kicker, darunter die Abbruchkante bei s ≈ 878: Drop mit rund 2 s Airtime auf die steile Leeseite.
  - Mündet bei s ≈ 1050 wieder in den Dünenkamm.
- Neue rote Linie **Flankenschwung**:
  - Verlässt den Grat bei s ≈ 390 und schwingt diagonal die lange Flanke hinunter.
  - Im Dünental folgen Steilkurven und Roller.
  - Mündet bei s ≈ 900 in den Dünenkamm.
- Abseits der Linien liegen fünf Sicheldünen (Barchane mit ausgehöhlter Leeseite) und eine Sterndüne. Sie sind befahrbar.
- Wo zwei Linien ineinander übergehen, gleichen sich Dünenhöhe und Steilkurve an. So entsteht keine Stufe.
- Wegweiser stehen an beiden Abzweigungen.
- Unverändert: Dünenwelle (Bot-Hauptlinie), Große Düne, Dünenkamm-Verlauf, Canyon, Dorf, Oase, Tal.

**3. Landebewertung** (`src/landing.js`)
- Landungen werden mit Perfekt, Sauber oder Wackelig bewertet.
- Ein Sturz bekommt seine wirkliche Ursache: Unterdreht, Überdreht, Verkanten, Spitze eingegraben, Hecklandung, Harte Bruchlandung oder Kollision (mit dem getroffenen Hindernis).
- Die Ursache kommt aus derselben Fehlerrechnung, die auch über den Sturz entscheidet. Es gibt keinen Zufall und keine neuen Schwellen.

**Prüfung**
- Tests: 93 von 93 bestanden (vorher 71). Neu sind `landing` (9), `board` (8) und `dune` (5).
- Bot-Zeiten in allen drei Stufen sekundengenau gleich wie vorher, alle ohne Sturz.
- Geländescan (s 100–1150, ±250 m, Raster 0,5 m): Gegenüber vorher gibt es keine neue steile Stelle.
- Die Grafik ist nicht verändert. Leistung: nur ein paar zusätzliche Rechenschritte pro Geländepunkt, keine neuen Meshes außer zwei Wegweisern. Das ist nicht auf echtem iPhone oder iPad gemessen.

## Grafik-Update (11 Techniken, auf Sand übertragen)
Die Wunschliste war für Schnee formuliert. Sie wurde auf die Sahara übertragen.

| Technik | Umsetzung |
|---|---|
| Prozedurales Rauschen | Sandfarbe in drei Lagen: große Flecken, mittlere Wolken, feines Korn nah an der Kamera, dazu rötliche Flecken. Die groben Lagen werden pro Eckpunkt gerechnet. |
| Normalkarte für Spuren | Die Boardspur hat ein Rinnenprofil (Mitte eingedrückt, Ränder aufgeworfen) und wird mit der echten Sonnenrichtung beleuchtet. Die Motorradspur hat zusätzlich Reifenstollen. |
| Rauheit | Nasser Sand am Seeufer ist dunkler und glänzt, trockener Sand bleibt matt. Wasser glänzt. |
| Umgebungsverdeckung (AO) | Weicher Kontaktschatten im Sand unter Palmenkronen und um Felsbrocken. Er ist in die Geländefarben eingebacken (kostet nichts beim Fahren) und reicht auch über Chunk-Grenzen. Unter Häusern gibt es ihn nicht. |
| Himmelslicht (statt HDRI-Datei) | Der eigene Himmel wird in eine Umgebungskarte gerendert. Das Licht kommt damit von oben blau, vom Horizont hell, von der Sonne warm und vom Sand von unten. Die Karte wird bei Tageszeitwechseln neu erzeugt. Eine echte HDRI-Fotodatei ist es nicht. |
| Weiche Schatten | PCF-Schatten mit Weichzeichner-Radius je Grafikstufe (1 / 2,5 / 3,5). |
| Spiegelsee | Der Oasen-See spiegelt die Szene wirklich (Palmen, Dünen, Himmel), mit Wellen, Fresnel und Sonnenglitzern. Nur in „Schön“ und nur in der Nähe; das Spiegelbild wird jedes zweite Bild neu gezeichnet. |
| Lichtstreuung im Sand (statt Subsurface Scattering) | Ein nachgemachter Effekt: dünne Dünenkämme glühen warm, wenn man gegen die Sonne schaut. |
| Partikel | Feiner Sand in der Luft um die Kamera. Er bewegt sich mit dem Wind und leuchtet im Gegenlicht auf. Er wird komplett auf der Grafikkarte gerechnet. |
| Lichtkegel | Das Motorrad hat einen Scheinwerfer (Spotlicht und sichtbarer Kegel), der abends und nachts an ist. Beim Board gibt es nachts eine Stirnlampe ohne sichtbaren Kegel. |
| Bewegungsunschärfe | Radiale Unschärfe zum Bildrand hin, ab etwa 55 km/h, voll ab 145 km/h; die Mitte bleibt scharf. Unter etwa 55 km/h kostet sie nichts. Sie lässt sich in der Pause unter „Unschärfe“ abschalten. |

**Neu im Menü:** Tageszeit (Tag, Abend, Nacht) für den Scheinwerfer und lange Abendschatten. In der Pause gibt es zusätzlich „Unschärfe an/aus“.

**Grafikstufen:**
- Leicht: wie vorher, ohne Extras.
- Normal: Himmelslicht und Unschärfe.
- Schön: zusätzlich der Spiegelsee.

**Leistung (Testbrowser mit Software-Rendering, nur relativ, kein iPad-Wert):**
- Schön bei 108 km/h: etwa halbe Bildrate (6,2 → 3,1 fps an der Düne, Oase 3,7 → 1,5).
- Normal: 3,6 fps an der Düne, Oase 2,5.
- Größter Einzelposten ist das Himmelslicht, das im Software-Renderer etwa 25 % kostet.

Auf einer echten Grafikkarte dürfte der Unterschied deutlich kleiner sein. Das ist aber nicht gemessen.

## Körperdynamik der Fahrer (`src/bodydyn.js`)
Gilt für den Voxel-Fahrer und für El Silbón, auf dem Board und auf dem Motorrad.
- Aus der echten Beschleunigung des Fahrers wird eine Trägheitskraft berechnet.
- Hüfte, Oberkörper und Arme hängen an Federn mit Dämpfer. Die Beine sind am härtesten, der Oberkörper weicher, die Arme am lockersten.
- Landungen und Bodenwellen drücken in die Knie.
- Beim Bremsen kippt der Oberkörper nach vorn, beim Gasgeben fällt er zurück.
- In Kurven schwingt der Körper nach außen und fängt sich wieder.
- In der Luft heben Arme und Oberkörper leicht ab. Bei schnellen Drehungen werden die Arme angezogen.
- Der Kopf bleibt ruhiger als der Rumpf. Dazu kommt leichtes Atmen.
- Die Federn rechnen in kleinen Teilschritten, damit sie auch bei wenigen Bildern pro Sekunde nicht aufschwingen.
