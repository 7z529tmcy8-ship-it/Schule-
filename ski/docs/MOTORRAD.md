# Motorrad

Zweites Fahrzeug neben dem Sandboard, im Menü unter „Fahrzeug“ wählbar (gemerkt im Browser). Gilt für alle Modi: freie Abfahrt,
Rennen (alle Bots fahren dann auch Motorrad) und Desert Freestyle. Sandboard, alte Spielstände und Bot-Zeiten mit dem Board bleiben gleich.

| Datei | Inhalt |
|---|---|
| `src/player.js` | `GEAR.moto`: Gas (zieht bis 24 m/s, oben schwächer), Bremse, Wheelie, Freihand-Posen, keine Rails, Landung nur vorwärts, 360er statt 180er |
| `src/moto-rider.js` | Maschine und Fahrer: Federung, Lenkung, Schräglage, Wheelie, Salto, No-Hander, Superman, Sturz |
| `src/input.js` | Tastatur und Touch-Knöpfe (Gas, Bremse, Trick) |
| `src/audio.js` | Motorgeräusch nach Tempo und Gas |
| `src/freestyle.js` | Punkte für Wheelie und Posen |
| `tests/moto.test.mjs` | Gas, Bremse, Wheelie, Pose, ganze Red-Dunes-Fahrt, Motorrad-Rennen |

## Steuerung
- Tastatur: Pfeil hoch/W = Gas, Pfeil runter/S = Bremse, links/rechts = lenken, Leertaste oder Umschalt = Trick.
  In der Luft: links/rechts drehen, hoch/runter Salto (nur wenn die Taste erst in der Luft gedrückt wird, damit gehaltenes Gas keinen Salto auslöst).
- Touch: ein Finger irgendwo lenkt wie beim Board, unten rechts Gas und Trick, unten links Bremse. In der Luft wischen = drehen und Salto.
- Trick am Boden mit Gas = Wheelie. Trick in der Luft = No-Hander, länger gehalten Superman. Vor der Landung loslassen, sonst „Abgeworfen“.

## Prüfung
- Tests: 126 bestanden (6 neue). Board-Rennzeiten unverändert. Motorrad-Rennen: Bots 135–154 s, alle im Ziel.
- Red Dunes mit Vollgas: 54 s, alle Sprünge sauber, Lücke geschafft.
- Browser: Menü, Freestyle, Wheelie, Superman-Sprung (Punkte), Rennen, Ego-Sicht, Handy mit Knöpfen, keine Konsolenfehler.
- Bildrate auf dem iPad nicht gemessen. Die Maschine braucht 7 Zeichenaufrufe, der Fahrer etwa 20.
