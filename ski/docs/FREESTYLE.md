# Desert Freestyle

Eigener Spielmodus: ein Lauf über eine feste Parkstrecke voller Kicker, Rails, Drops und einer Halfpipe, mit Punkten, Combos,
dauerhaften Rängen, lokalen Spielerprofilen und Ergebnis-Codes. Alles läuft im Browser; es gibt keinen Server, kein Konto und keine externen Dienste.
Die 4-km-Abfahrt und das Rennen sind unverändert.

## Dateien
| Datei | Inhalt |
|---|---|
| `src/freestyle.js` | Logik ohne Grafik: Trickwertung, Combo, Ränge, Freischaltungen, Profile, Rekorde je Strecke, Bestenliste, Ergebnis-Codes |
| `src/freestyle-mode.js` | Spielablauf und Oberfläche: Menüzeile, Countdown, HUD, Ziel, Zeitlimit, Begrenzung, Neustart am Kontrollpunkt, Ergebnis, Bestenliste |
| `src/fs-park.js` | Die Strecke „Red Dunes“: Spline (Lage, Höhe, Richtung, Breite, Neigung, Krümmung), Gelände je Abschnitt, Hindernisse, Gabelung, Brücken, Begrenzung, Kontrollpunkte |
| `src/fs-camera.js` | Verfolgerkamera, die der Strecke folgt (ohne three.js, getestet) |
| `src/terrain-sahara.js` | baut den Park (`PARK`) ins Sahara-Gelände ein: `groundH` (befahrbar) und `groundVis` (sichtbar), Rails |
| `src/scenery-sahara.js` | `buildPark`: Boxen, Rails, Brücken (Deck, Träger, Geländer, Holzböcke), Fahnen, Fackeln, Felsbrocken, Schild an der Gabelung, Tribünen, Start- und Zieltor |
| `tests/freestyle.test.mjs` | Punkte, Landungen, Wiederholung, Combo, Zeit, Ränge, Profile, Speicher, Codes, Rekorde je Strecke |
| `tests/reddunes.test.mjs` | Strecke, Kollisionsfläche, Begrenzung (auch in der Luft), Gabelung, ganze Läufe, Kontrollpunkte, Kamera |

## Strecke „Red Dunes“
Der Park liegt hinter dem Dünenkamm am Talende, rund 700 m hinter dem Ziel der Abfahrt. Von der Abfahrt aus ist er nicht zu sehen.
Eine feste Strecke von 915 m (Start bei 5 m, Ziel bei 920 m), rund 123 m Höhenunterschied. Sie wird aus einer Mittellinie
(Spline) berechnet; Physik, sichtbares Gelände, Begrenzung, Kamera, Hindernisse und Neustart nutzen dieselbe Grundlage.

| Abschnitt | Weg | Inhalt |
|---|---|---|
| Canyon Entrance | 0–182 m | erhöhter Start auf Planken, schmales Starttor, Felswände aus Gesteinsschichten mit Simsen und Buchten, Felsbrocken, kurzes Rail rechts, 2 kleine Kicker, breite Box, kleiner Drop, mittlerer Sprung |
| The Ridge | 182–400 m | offener Grat mit tiefem Abhang links und rechts, großer Drop, 2 größere Kicker, Gabelung um eine Felsinsel: links langes Rail und kleiner Sprung, rechts großer Kicker; beide Wege laufen wieder zusammen |
| Canyon Crossing | 400–664 m | Plateaus, zwei Holzbrücken über Schluchten (die erste mit Rail), versetzte Box, Sprung über eine 10 m breite Lücke zwischen zwei Plateaus, Fackeln |
| Final Arena | 664–960 m | weite Arena, Halfpipe aus Sand mit Seitenwänden, Tribünen und Fahnen, langes Rail, großer Schlusssprung, lange Landung, Zieltor von Up!Studios |

- **Breite**: 12–19 m, in der Gabelung 28 m, in der Arena 32 m.
- **Begrenzung**: Felswände, Sandwälle, Geländer, Abhänge, dazu eine unsichtbare Grenze am Rand der Bahn, die auch in der Luft gilt.
  Kein Abprallen: Die Bewegung nach außen wird weggenommen und das Board dreht am Boden weich zurück. Nur in diesem Modus.
- **Absturz** (in die Lücke): kurz abblenden, Neustart am letzten Kontrollpunkt mit passendem Tempo, ohne Meldung. Die Combo verfällt;
  Sprünge und Rails, die man vor dem Absturz schon gefahren ist, bringen beim zweiten Mal keine Punkte.
- **Kollisionsfläche**: Die Physik nutzt genau das sichtbare Dreiecksnetz (gleiches 1,5-m-Raster wie die Geländestücke). Nur auf den
  Holzdecks (Startplattform, Brücken) und an der Lücke gilt die genaue Fläche, weil dort das Holz bzw. die scharfe Kante sichtbar ist.
  Board und Füße versinken dadurch nirgends im Sand und schweben nicht.
- **Kamera** (hybrid, `src/fs-camera.js`): Die Richtung kommt aus der Strecke voraus (dreht vor Kurven ein, höchstens 1,9 rad/s) und am
  Boden etwas aus der Fahrtrichtung. Die Lage ist ein fester, gedämpfter Abstand hinter dem echten Fahrer, so bleiben Fahrer und Board
  immer ganz im Bild. Danach Grenzen: in der Bahn bleiben, über dem Boden, freie Sicht; wird es eng, rückt sie näher und höher.
  Hochformat: etwas weiter weg, höher, größerer Blickwinkel. Spins und Saltos drehen sie nicht. Ich-Perspektive unverändert.
- **Lenkung**: Fährt der Fahrer auf die Kamera zu (z. B. in der Halfpipe), wird die Lenkung umgedreht, damit links auf dem Bildschirm
  links bleibt (mit Abstand zwischen An und Aus, damit es nicht flattert). Empfindlichkeit unverändert.
- **Punkteanzeige**: Beim Neustart steht sie schon im Countdown auf 0. Der Rang zählt alle Läufe; hat man auf Red Dunes noch keinen
  Rekord, steht dabei „(alte Strecke) · Red Dunes noch ohne Rekord“.
- **Ziel**: Mit dem Zieltor endet der Lauf. Keine Runden, keine sichtbare Uhr. **Zeitlimit** 90 s, ohne Anzeige vorher. Ein Bot braucht 66–68 s.

## Punkte
| Trick | Punkte |
|---|---|
| 180 / 360 / 540 / 720 / 900 | 150 / 350 / 650 / 1.000 / 1.500 (ab 1080: je halbe Drehung +700) |
| Salto / Doppelsalto | 800 / 2.000 (jeder weitere +1.600) |
| Drehung und Salto zusammen | Summe +25 % |
| Big Air (gerade, ab 1 s Luft) | 100, hält die Combo, erhöht sie nicht |
| Rail / Box | 60 + 260 je Sekunde (bis 4 s), Rohr ×1,2, mit Ollie abspringen +20 % |

Landung: perfekt ×1,5, sauber ×1,2, wackelig ×0,7, Sturz 0. Die Landebewertung und die Sturzursache kommen unverändert aus der Physik.
Wiederholung: jede gleiche Ausführung unter den letzten 10 Tricks kostet 30 % (höchstens bis auf 20 %).

## Combo
- Jeder neue, andere Sprung erhöht den Multiplikator um 0,5, ein Rail um 0,25. Höchstens ×5.
- Derselbe Trick direkt hintereinander erhöht nicht.
- Das Fenster beträgt 4 s und läuft nur am Boden, in der Luft und auf dem Rail steht es.
- Ende: Sturz, wackelige Landung (der Trick zählt noch), oder 4 s ohne Trick.
- „Beste Combo“ ist die Summe der Punkte einer Kette.

## Testfahrten und Ranggrenzen
Bot-Fahrer mit echter Physik und echter Wertung, je 5 Läufe über Red Dunes, Weg an der Gabelung zufällig (Skript im Arbeitsordner, nicht im Spiel).
Ein Bot dreht und springt nach Plan; Menschen fahren anders, die Werte sind deshalb ein Anhalt.

| Stufe | Punkte | Zeit bis zum Ziel |
|---|---|---|
| Anfänger | 2.900–4.800 | 61–66 s |
| Mittel | 4.300–10.400 | 61–64 s |
| Gut | 3.700–14.200 | 61–77 s |
| Profi | 12.800–18.500 | 61–62 s |
| Fehlerfrei, größte Tricks | 18.400–31.000 | 61–62 s |

Die Werte liegen nah an denen der alten Strecke, deshalb bleiben die Grenzen: **Bronze 0, Silber 3.000, Gold 7.500, Platin 14.000,
Diamant 22.000, Meister 32.000, Legende 45.000.** Der Rang richtet sich nach dem besten Lauf überhaupt (auch auf der alten Strecke),
damit niemand einen Rang oder eine Freischaltung verliert.

## Ränge und Freischaltungen
Jeder Rang hat ein eigenes Abzeichen (SVG, im Code gezeichnet): Bronze Medaille, Silber Sechseck, Gold Wappen mit Sonne,
Platin Stern, Diamant Edelstein, Meister Wappen mit Krone, Legende Strahlenkranz. Beim Aufstieg erscheint ein kurzer, überspringbarer
Enthüllungsmoment (nur `transform`/`opacity`, bei „Bewegung reduzieren“ sofort sichtbar).
Ab Silber gibt jeder Rang eine Farbe und ein Muster für die Board-Werkstatt frei (Rauten, Sonnenstrahlen, Kristall, Facetten,
Flammen, Legende). Gesperrte Muster und Farben sind in der Werkstatt mit Schloss und Rang zu sehen. Maßgeblich ist der Rang des aktiven Profils.
Nur Optik, keine Vorteile beim Fahren. Die eigene Farbwahl in der Werkstatt bleibt frei.

## Profile, Bestenliste, Codes
- Speicher `whiteout-freestyle` (Version 2; Version 1 wird beim Laden übernommen). Beim Laden wird alles geprüft: Zahlen begrenzt, Namen gekürzt und ohne Steuerzeichen,
  höchstens 8 Profile, 10 Läufe je Profil, 40 Importe. Kaputte Daten führen zu einem leeren, gültigen Speicher. Andere Spielstände bleiben unberührt.
- **Rekorde je Strecke**: Jeder Lauf merkt sich seine Strecke. Alte Läufe gehören zur „alten Strecke“, sie bleiben erhalten,
  stehen in der Bestenliste aber getrennt („nicht vergleichbar“). Rekord, Platz und „Neuer Rekord“ zählen nur für Red Dunes.
- Je Profil: Rekord je Strecke, Rang, zehn beste Läufe je Strecke, beste Combo, Statistik (Läufe, Tricks, Landungen, Stürze, bester Trick, größte Drehung, Punkte gesamt).
- Lokale Bestenliste: alle Profile auf dem Gerät. Spielerwechsel direkt im Menü.
- **Ergebnis-Code** `WFS2-…-…`: Name, Punkte, Rang, beste Combo, Datum, Strecke (alte `WFS1`-Codes gehören zur alten Strecke), mit Prüfsumme gegen Tippfehler. Rang und Punkte müssen
  zusammenpassen. Importierte Ergebnisse stehen getrennt als „extern · nicht verifiziert“ und zählen nicht für den eigenen Rang.
  Ehrlich gesagt: Ohne Server kann ein Code nicht beweisen, dass ein Ergebnis echt ist.

## Höhenprofil
- Der Start ist der höchste Punkt, das Ziel der tiefste. Grundgefälle überall mindestens 8,5 %, meist 9–13 %, im Mittel rund 13 %
  (dazu kurze steile Drops). Auch Startplattform, Kurven, Brücken, Plateaus und Verbindungen fallen ab.
- Gegenanstiege gibt es nur an Kickern, an der Lücke und in der Halfpipe. Am Ausgang der Halfpipe steigt der Boden nicht mehr an:
  Die Strecke liegt danach um die Tiefe der Pipe tiefer.
- Kurvenneigung und Rinne wachsen langsamer an, damit die Randspuren nicht bergauf führen.
- Start aus dem Stand (0 m/s): Das Tempo kommt nur aus dem Gefälle, ohne Anschub. Ein Bot ist nach dem Start nie unter 9,8 m/s
  und höchstens 19 m/s schnell (über 16,5 m/s bremst der Sand wie bisher).
- Geprüft im Test „Höhenprofil“: Start oben, Ziel unten, Grundgefälle je 10 m mindestens 8,5 %, auf fünf Spuren keine Gegenanstiege
  außer an Hindernissen, auf der Fahrlinie je 5 m mindestens 5 % bergab.

## Prüfung (Fehlerbehebung Dezember 2026)
- Alle Tests: 119 bestanden (neu: Kamera hält den Fahrer quer und hochkant nah der Bildmitte, Lenkung dreht beim Fahren auf die
  Kamera zu; Kollisionstest prüft jetzt Physik = sichtbares Netz).
- Browser: ganze Fahrt quer und hochkant bis ins Ziel, 3 Neustarts hintereinander (Punkte im Countdown jeweils 0), voll links und
  rechts lenken bei 14–20 m/s in Canyon, Grat und Plateau (Überstand über die Grenze 0,00 m), Sprung schräg nach außen an der Kante
  (höchstens 0,0 m Überstand), Halfpipe, Absturz in die Lücke (Neustart ohne Fenster), Ergebnis und „Nochmal fahren“, Lenkung auf
  dem Bildschirm vorwärts und auf die Kamera zu. Keine Konsolenfehler.
- Aufwand im Park unverändert: 96–121 Zeichenaufrufe, 268–301 Tausend Dreiecke. Abfahrt: 243 Aufrufe, 308 Tausend.

## Prüfung (erste Fassung)
- Alle Tests: 118 bestanden (darunter 7 neue für Red Dunes und 1 für Rekorde je Strecke; die 2 alten Park-Tests sind ersetzt).
- Rennen: Bot-Zeiten unverändert (leicht 220–242 s, mittel 184–190 s, schwer 158–175 s). Physik in `player.js` unverändert.
- Browser (Chromium mit Software-Grafik): Menü, Countdown, ganze Fahrt mit Tastatur bis ins Ziel (57 s), Ergebnis, Bestenliste mit
  alter Strecke, alle vier Abschnitte aus Fahrersicht auf iPad quer und Handy quer, ohne Konsolenfehler.
- Aufwand im Park: 102–121 Zeichenaufrufe und 260–300 Tausend Dreiecke (normale Abfahrt zum Vergleich: 243 Aufrufe, 308 Tausend).
  Die Bildrate auf dem iPad wurde nicht gemessen (nur Software-Grafik im Test).
