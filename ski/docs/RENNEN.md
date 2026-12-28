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
