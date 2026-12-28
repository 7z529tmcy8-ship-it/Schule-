# Desert Freestyle

Eigener Spielmodus: 90 Sekunden Tricks in einem kompakten Park, mit Punkten, Combos, dauerhaften Rängen,
lokalen Spielerprofilen und Ergebnis-Codes. Alles läuft im Browser; es gibt keinen Server, kein Konto und keine externen Dienste.
Die 4-km-Abfahrt, das Rennen, die Grafiktechnik und die Fahrphysik (`player.js`) sind unverändert.

## Dateien
| Datei | Inhalt |
|---|---|
| `src/freestyle.js` | Logik ohne Grafik: Trickwertung, Combo, Ränge, Freischaltungen, Profile, Bestenliste, Ergebnis-Codes |
| `src/freestyle-mode.js` | Spielablauf und Oberfläche: Menüzeile, Countdown, HUD, Runden, Neustart nach Sturz, Ergebnis, Rang-Enthüllung, Bestenliste |
| `src/terrain-sahara.js` | Park-Gelände (`FS`, Linien `fs-kicker`, `fs-jib`, `fs-duene`, Halfpipe, Rails) |
| `src/scenery-sahara.js` | `buildPark`: Holzboxen, Eisenrohre, Startbogen, Wegweiser, Fähnchen |
| `tests/freestyle.test.mjs` | 13 Tests: Punkte, Landungen, Wiederholung, Combo, Zeit, Ränge, Profile, Speicher, Codes, Park, Physik |

## Strecke
Der Park liegt hinter dem Dünenkamm am Talende (ab s = 4536, also 500 m hinter dem Ziel). Von der Abfahrt aus ist er nicht zu sehen;
der Kamm davor ist genau so hoch wie bisher. Eine Hintergrund-Düne, die dort lag, steht jetzt weiter hinten.

- **Start** flach, dann eine Rampe, damit man schnell Tempo hat.
- **Kicker-Line** (Mitte): vier Tables S, M, L, XL (Luft etwa 1,1 / 1,6 / 1,8 / 1,9 s).
- **Jib-Line** (links): Box, Kicker, Rail, Kicker, Drop, langes Rail, Box, Kicker. Die Kicker stehen so, dass man mit einem Rail zwei Sprünge verbindet.
- **Dünen-Line** (rechts): Wellen mit Steilkurven, zwei natürliche Windlippen, Drop, Sand-Table. Leichteste Linie.
- **Halfpipe**: alle Linien laufen zusammen, 130 m lang, 4,4 m tief.
- **Runde**: Nach der Halfpipe geht es ohne Halt an den Start zurück (rollend mit 14 m/s). Die Zeit läuft weiter, eine laufende Combo endet.
- **Sturz**: Neustart an der nächsten ruhigen Stelle der Linie (kein Kicker, Drop oder Rail in der Nähe), die Zeit läuft weiter.
- Eine Runde dauert etwa 35 bis 40 s; in 90 s sind das gut zwei Runden. Hindernisse folgen im Abstand von 3 bis 4 s.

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
- Ende: Sturz, wackelige Landung (der Trick zählt noch), 4 s ohne Trick oder Rundenende.
- „Beste Combo“ ist die Summe der Punkte einer Kette.

## Testfahrten und Ranggrenzen
Bot-Fahrer mit echter Physik und echter Wertung, je 5 Durchgänge à 90 s pro Linie (Skript im Arbeitsordner, nicht im Spiel).
Ein Bot dreht und springt nach Plan; Menschen fahren anders, die Werte sind deshalb ein Anhalt.

| Stufe | Kicker-Line | Jib-Line | Dünen-Line |
|---|---|---|---|
| Anfänger (180/360, viele Fehler) | 1.500–3.600 | 5.000–10.400 | 1.500–3.100 |
| Mittel | 5.600–13.300 | 10.900–21.900 | 4.800–9.900 |
| Gut | 8.000–23.500 | 15.200–33.100 | 8.200–13.600 |
| Profi | 19.900–33.300 | 29.000–51.800 | 12.900–16.400 |
| Fehlerfrei, größte Tricks | 40.000–61.300 | 38.400–101.700 | 20.800–29.100 |

Daraus die Grenzen: **Bronze 0, Silber 5.000, Gold 12.000, Platin 25.000, Diamant 45.000, Meister 70.000, Legende 100.000.**
Diamant, Meister und Legende sind gegenüber dem Vorschlag (50.000 / 80.000 / 120.000) etwas gesenkt, weil selbst fehlerfreie Bots
nur auf der besten Linie über 100.000 kommen. Die Jib-Line bringt am meisten, wenn man die Rails trifft; die Bots treffen sie
zu genau, im echten Spiel (0,6 m Spielraum) ist das schwerer.

## Ränge und Freischaltungen
Jeder Rang hat ein eigenes Abzeichen (SVG, im Code gezeichnet): Bronze Medaille, Silber Sechseck, Gold Wappen mit Sonne,
Platin Stern, Diamant Edelstein, Meister Wappen mit Krone, Legende Strahlenkranz. Beim Aufstieg erscheint ein kurzer, überspringbarer
Enthüllungsmoment (nur `transform`/`opacity`, bei „Bewegung reduzieren“ sofort sichtbar).
Ab Silber gibt jeder Rang eine Farbe und ein Muster für die Board-Werkstatt frei (Rauten, Sonnenstrahlen, Kristall, Facetten,
Flammen, Legende). Gesperrte Muster und Farben sind in der Werkstatt mit Schloss und Rang zu sehen. Maßgeblich ist der Rang des aktiven Profils.
Nur Optik, keine Vorteile beim Fahren. Die eigene Farbwahl in der Werkstatt bleibt frei.

## Profile, Bestenliste, Codes
- Speicher `whiteout-freestyle` (Version 1). Beim Laden wird alles geprüft: Zahlen begrenzt, Namen gekürzt und ohne Steuerzeichen,
  höchstens 8 Profile, 10 Läufe je Profil, 40 Importe. Kaputte Daten führen zu einem leeren, gültigen Speicher. Andere Spielstände bleiben unberührt.
- Je Profil: Rekord, Rang, zehn beste Läufe, beste Combo, Statistik (Läufe, Tricks, Landungen, Stürze, bester Trick, größte Drehung, Punkte gesamt).
- Lokale Bestenliste: alle Profile auf dem Gerät. Spielerwechsel direkt im Menü.
- **Ergebnis-Code** `WFS1-…-…`: Name, Punkte, Rang, beste Combo, Datum, mit Prüfsumme gegen Tippfehler. Rang und Punkte müssen
  zusammenpassen. Importierte Ergebnisse stehen getrennt als „extern · nicht verifiziert“ und zählen nicht für den eigenen Rang.
  Ehrlich gesagt: Ohne Server kann ein Code nicht beweisen, dass ein Ergebnis echt ist.

## Prüfung
- Alle Tests: 112 bestanden (99 bisherige, 13 neue).
- Rennen: Bot-Zeiten unverändert (leicht 220–242 s, mittel 184–190 s, schwer 158–175 s).
- Browser (Chromium mit Software-Grafik): Menü, Countdown, Fahrt durch alle Linien und die Halfpipe, Rail-Erkennung,
  Ergebnis, Rang-Enthüllung, Bestenliste, Spieler, Import mit kaputtem und eigenem Code, Werkstatt-Sperren; iPad quer und Handy hoch, ohne Fehler.
  Behoben dabei: Hintergrund-Düne lag auf dem Park, Startbogen verdeckte den Start, Zeitanzeige auf dem Handy überlappte.
- Die Bildrate auf dem iPad wurde nicht gemessen (nur Software-Grafik im Test). Der Park nutzt nur vorhandene Technik
  (ein zusammengefasstes Modell für alle Teile, nur sichtbar im Park).
