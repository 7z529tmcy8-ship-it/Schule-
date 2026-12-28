# Desert Freestyle

Eigener Spielmodus: ein Lauf über eine feste Parkstrecke voller Kicker, Rails, Drops und einer Halfpipe, mit Punkten, Combos,
dauerhaften Rängen, lokalen Spielerprofilen und Ergebnis-Codes. Alles läuft im Browser; es gibt keinen Server, kein Konto und keine externen Dienste.
Die 4-km-Abfahrt und das Rennen sind unverändert.

## Dateien
| Datei | Inhalt |
|---|---|
| `src/freestyle.js` | Logik ohne Grafik: Trickwertung, Combo, Ränge, Freischaltungen, Profile, Bestenliste, Ergebnis-Codes |
| `src/freestyle-mode.js` | Spielablauf und Oberfläche: Menüzeile, Countdown, HUD, Ziel, Zeitlimit, Neustart, Ergebnis, Rang-Enthüllung, Bestenliste |
| `src/fs-park.js` | Die Parkstrecke: Verlauf (5 Bahnen, 4 Kehren), Gelände, Hindernisse, Lage auf der Strecke, Bremssand |
| `src/terrain-sahara.js` | baut den Park (`PARK`) ins Sahara-Gelände ein, legt die Rails an |
| `src/scenery-sahara.js` | `buildPark`: Holzboxen, Eisenrohre, Start- und Zielbogen, Fahnen, Zelte |
| `tests/freestyle.test.mjs` | 13 Tests: Punkte, Landungen, Wiederholung, Combo, Zeit, Ränge, Profile, Speicher, Codes, Strecke, Physik |

## Strecke
Der Park liegt hinter dem Dünenkamm am Talende, rund 700 m hinter dem Ziel der Abfahrt. Von der Abfahrt aus ist er nicht zu sehen.

- **Eine feste Strecke**, wie ein Weg im Zoo: Sie läuft in Serpentinen eine große Düne hinunter, fünf schräge Bahnen und vier
  Steilkurven (Kehren), zusammen rund 950 m und 130 m Höhenunterschied. Neben jeder Bahn liegt talwärts ein Wall, in jeder Kehre
  eine hohe, geneigte Außenwand. Hinter dem Start steht eine Rückwand, hinter dem Ziel eine Endwand.
- **Hindernisse der Reihe nach**: Wellen, Box, fünf Tables (2,4 bis 6 m hoch), zwei Rails, eine zweite Box, ein Drop und eine
  130 m lange Halfpipe auf der vierten Bahn.
- **Bremssand** vor jeder Kehre: Dort bremst der Sand auf etwa 50 km/h, damit die Steilkurve hält. Sonst bremst der Sand nur über 80 km/h.
- **Ziel**: Mit dem Zielbogen endet der Lauf. Es gibt keine Runden und keine sichtbare Uhr.
- **Zeitlimit**: Wer nach 90 s noch nicht im Ziel ist, dessen Lauf endet einfach (ohne Anzeige vorher). Die Bots brauchen 56 bis 64 s.
- **Sturz, Abkürzung, Stehenbleiben**: Neustart an der nächsten ruhigen Stelle der Strecke (kein Kicker, Drop oder Rail in der Nähe).
  Wer über einen Wall auf eine tiefere Bahn springt oder länger als gut 1 s neben der Bahn fährt, wird zurückgesetzt.
- Der Knopf „Zum Start“ beginnt den Lauf neu.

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
Bot-Fahrer mit echter Physik und echter Wertung, je 5 Läufe über die ganze Strecke (Skript im Arbeitsordner, nicht im Spiel).
Ein Bot dreht und springt nach Plan; Menschen fahren anders, die Werte sind deshalb ein Anhalt.

| Stufe | Punkte | Zeit bis zum Ziel |
|---|---|---|
| Anfänger (180/360, viele Fehler) | 1.600–3.400 | 56–59 s |
| Mittel | 3.200–5.900 | 56–58 s |
| Gut | 7.800–13.700 | 56–64 s |
| Profi | 13.400–22.100 | 58 s |
| Fehlerfrei, größte Tricks | 19.500–31.700 | 58 s |

Daraus die Grenzen: **Bronze 0, Silber 3.000, Gold 7.500, Platin 14.000, Diamant 22.000, Meister 32.000, Legende 45.000.**
Meister und Legende liegen über dem besten Bot: Dafür braucht man lange Combos und abwechslungsreiche Tricks über die ganze Strecke.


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
- Browser (Chromium mit Software-Grafik): Menü, Countdown, Fahrt über die Strecke, Kehren und die Halfpipe, Rail-Erkennung,
  Ergebnis, Rang-Enthüllung, Bestenliste, Spieler, Import mit kaputtem und eigenem Code, Werkstatt-Sperren; iPad quer und Handy hoch, ohne Fehler.
  Behoben dabei: Hintergrund-Düne lag auf dem Park, Startbogen verdeckte den Start, Zeitanzeige auf dem Handy überlappte.
- Die Bildrate auf dem iPad wurde nicht gemessen (nur Software-Grafik im Test). Der Park nutzt nur vorhandene Technik
  (ein zusammengefasstes Modell für alle Teile, nur sichtbar im Park).
