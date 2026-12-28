# Sahara Rally – Rennen gegen Bots

Nur in der Karte „Sahara Surf“. Im Menü wählst du unter **Modus** „Freie Abfahrt“ oder „Rennen“. Für das Rennen gibt es dazu
**Gegner** (Leicht, Mittel, Schwer) und **Geist** (an oder aus).

## Strecke
Die Strecke besteht aus vorhandenen Sahara-Linien. Ihre Übergänge werden weich überblendet, die Linie macht keine Sprünge.

| Abschnitt | Linie | s (m) |
|---|---|---|
| Start | Große Düne | 8 bis 150 |
| Dünen | Dünenwelle | 150 bis 1075 |
| Canyon | Canyon-Tor, dann Plateaus | 1075 bis 1955 |
| Dorf | Dorfeingang, dann Hauptgasse | 1955 bis 2640 |
| Oase | Oasenweg | 2640 bis 3240, **Ziel** |

Andere Linien, etwa Dünenkamm, Schlucht oder Dächer, darfst du auch fahren. Gewertet wird nur, wer zuerst über die Ziellinie kommt.

## Bots
- Drei Gegner: **Amar** (rot, sauber), **Lina** (blau, riskant) und **Yuki** (gelb, schnell, macht Fehler).
- Sie fahren mit **derselben Fahrphysik** wie du (`player.js`, unverändert). Statt Fingereingaben bekommen sie eine Steuerung, die der Rennlinie folgt. Jeder hat eine eigene Spur, Schlangenlinie und Fehlerrate.
- Die Stufen unterscheiden sich in Lenkgenauigkeit, Fehlerhäufigkeit und einem kleinen Leistungsfaktor, also etwas mehr Fahrwiderstand.
  - Leicht: 95,5 %
  - Mittel: 98,2 %
  - Schwer: 100 %, ohne Abzug
- Stürzen Bots, stehen sie nach dem Sturz wieder auf. Stecken sie in einer Düne fest, werden sie wie du auf die Linie zurückgesetzt.

## Ablauf
- Startaufstellung nebeneinander vor dem Startbogen, Countdown 3-2-1, Los.
- Oben steht **Platz x/4**, die Rennzeit und der Abstand zum Vordermann.
- Im Rennen gibt es keine Leben, ein Sturz kostet nur Zeit. „Zurück zum Gipfel“ ist ausgeblendet.
- Im Ziel erscheint eine Ergebnisliste. Noch nicht angekommene Bots bekommen eine geschätzte Zeit nach ihrem bisherigen Schnitt.
  Die **Bestzeit pro Stufe** und der **Geist** werden im Browser gespeichert.
- Der Geist ist eine durchsichtige Wiederholung deiner Bestzeit-Fahrt.

## Gemessen (Simulation ohne Grafik, dieselbe Physik)

| Stufe | Bot-Zeiten bis zum Ziel |
|---|---|
| Leicht | 4:11 – 4:40 |
| Mittel | 3:33 – 3:42 |
| Schwer | 3:10 – 3:12 |

- Es gab keinen einzigen Sturz, auch nicht im Browser mit den echten Hindernissen (Palmen, Felsen, Häuser) in der Nähe des Spielers.
- Ein Fahrer auf der Ideallinie ohne Leistungsabzug war im Browsertest auf Mittel vorne.

## Leistung
- Jeder volle Fahrer besteht aus etwa 45 Teilen. Am Start stehen alle nebeneinander, das sind etwa 150 zusätzliche Zeichenaufrufe (gemessen 370 statt 223).
- Gegner, die weiter als 40 m entfernt sind, werden als einfache Blockfigur gezeichnet: alle zusammen 3 Aufrufe.
  Über 400 m werden sie ausgeblendet. Nur Gegner in der Nähe werfen Schatten.
- Im Rennen mit Abstand zwischen den Fahrern wurden 197 Aufrufe gemessen.
- Das alles ist im Testbrowser ohne Grafikkarte gemessen, **nicht auf dem iPad**.

## Grenzen
- Kein Rempeln zwischen Fahrern, alle fahren durcheinander durch.
- Hindernisse wie Bäume und Felsen gibt es nur in den geladenen Kartenteilen um den Spieler. Weit entfernte Bots fahren dort ohne sie.
- Der Countdown läuft über die Spielzeit. Auf sehr langsamen Geräten dauert er deshalb etwas länger.

## Dateien
- `src/race.js` – Strecke, Bots, Stufen, Platzierung (getestet in `tests/race.test.mjs`)
- `src/race-mode.js` – Menü, Countdown, Darstellung, Geist, Start- und Zielbogen, Ergebnis
- `src/rider.js` – neue Optionen: eigene Jackenfarbe, Geist, Schatten an und aus

## Update: spannendere Rennen
**Bots mit Charakter**
- **Amar:** fährt sauber auf der Hauptlinie. Fährt er knapp vor dir, macht er die Linie zu (ohne Rempeln).
- **Lina:** nimmt die Profi-Route über Sichelkamm (mit Drop), Schlucht und Dächer-Line.
- **Yuki:** dreht an größeren Sprüngen 180 oder 360. Auf leichteren Stufen verzieht sie öfter. Ob die Landung klappt, entscheidet die echte Physik, also dieselbe Landebewertung wie bei dir.
- **Alle:** Wer knapp hinter dir ist, wechselt zum Überholen die Seite. Boost-Pads steuern sie an, je nach Stufe mehr oder weniger zuverlässig.
- **Zurücksetzen:** Wer weit von seiner Route abkommt (z. B. nach einer wackligen Landung vom Plateau gerutscht), wird nach 1,5 s auf die Route zurückgesetzt.

**Boost-Pads**
- 16 orange Platten mit laufenden Pfeilen: 11 auf der Hauptlinie, 5 auf der Profi-Route.
- Sie liegen absichtlich etwas neben der Ideallinie.
- Wirkung: 1 s Schub (3,5 m/s²) bis höchstens 100 km/h, dazu breiteres Sichtfeld, Sandfontäne und ein kurzer Ton.
- Nur im Rennen.

**Enges Feld** (Menü „Feld: Eng / Normal“, Standard Eng)
- Ab 25 m Abstand zu dir:
  - Wer weit vorn liegt, fährt mit etwas mehr Widerstand.
  - Wer weit hinten liegt, bekommt einen kleinen Schub.
- Im Schlussspurt (letzte 400 m) wirkt das nur halb. Dort fällt auch der Leistungsabzug der leichten Stufen zur Hälfte weg.
- Ohne Spieler (reine Bot-Simulation) wirkt das enge Feld nicht.
- Die Meldung „Überholt!“ ist entfernt. Es gibt keine neuen Meldungen.

**Faire Landung** (gilt überall)
- Gestürzt wird nur noch, wenn das Board schief aufkommt: Drehung, Salto, Spitze oder Heck, verkantet.
- Wer gerade aus großer Höhe landet (Aufprall über 21 m/s), bekommt „Harte Landung“: 15 % Tempo weg und tiefer in die Knie, aber kein Sturz.

**Gemessen** (Simulation; der „Spieler“ ist ein Bot ohne Pad-Suche)
- Bot-Zeiten ohne Spieler:
  - Leicht 220–242 s (vorher 251–280)
  - Mittel 184–190 s (vorher 213–222)
  - Schwer 158–175 s (vorher 190–192)
  - Schneller vor allem wegen der Pads.
- Abstand Bots zum Spieler im Schnitt (bei gleicher Stufe): mit engem Feld 58–74 m, ohne 129–172 m.
- Zielabstand bei gleicher Stufe: mit engem Feld 1–7 s auf Mittel und Schwer, ohne bis 28 s.
