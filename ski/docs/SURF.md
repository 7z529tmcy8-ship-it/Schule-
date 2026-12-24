# Surfmodus – Schritt 1: Wellenlabor

Aufruf: `/ski/surf/` (eigene Seite, noch nicht im Spielmenü). Erst wenn eine einzelne Welle sicher funktioniert,
folgen Ozean und Küste. Schnee- und Sand-Physik (`src/player.js`) sind unverändert.

## Dateien
- `src/wave.js` – Wellenfeld (ohne Grafik, in Node testbar)
- `src/surf.js` – Surf-Physik mit festem Zeitschritt
- `surf/` – Darstellung (Wasser-Raster nah/fern, Fahrer, Kamera, Anzeige)
- `tests/surf.test.mjs` – 10 Tests

## Wellen
- Asymmetrisches Profil statt Sinus: kurze Flanke vorn, oben am steilsten (Lippe), nach unten hohl auslaufend
  `(1 − t)² (1 + lip·t)`; langer, flacher Rücken `(1 + cos πu) / 2`.
- Jede Welle eigen (Startwert): Höhe 1,7–2,5 m, Flankenbreite, Lippenschärfe, Rückenlänge, Kammbiegung, Sektionen
  entlang des Kamms (hohe Stellen sind steiler, flache zum Carven).
- Keine Sprünge: Wellen wachsen über 20 s an, laufen 95–125 s, klingen über 18 s ab; Formwerte wandern nur langsam.
  Test: höchstens 8 cm Höhenänderung pro Physikschritt, Amplitude ändert sich höchstens 6 cm pro 0,25 s.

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

## Testergebnisse (Simulation ohne Grafik)
- Trimmen allein: über 40 s auf einer Welle, etwa 12–13 m/s.
- Pocket-Carven: mindestens 12 % schneller als Trimmen, gemessen etwa 14–16 m/s gegen 12,4–13,2 m/s.
- Cutbacks in beide Richtungen: mindestens 4 Richtungswechsel, über 35 s auf der Welle, kein Sturz.
- Lippen-Sprünge (3 Wellen-Startwerte, je 80 s): mindestens 6 Sprünge über 0,3 s, alle „perfekt“ oder „sauber“,
  kein Sturz, höchstens 4-mal die Welle verloren.
- 360 in der Luft wird gestanden.
- Fahrer ohne Tempo im Tal: höchstens 7 s ohne Welle, danach über 30 s geritten.
- Bildrate 30, 60 oder 144 FPS: gleiche Schrittzahl und gleiche Bahn.
- Landung: Wer mit der Welle mitfährt, setzt weich auf. Wer stillsteht, prallt härter auf, weil die Flanke entgegenkommt.

## Noch offen / bewusst vereinfacht
- Board und Kleidung kommen noch vom Snowboard-Modell.
- Kein Brechen der Welle und keine Tube, die Lippe ist eine Rampe.
- Gemessen nur im Testbrowser ohne Grafikkarte (dort etwa 10 FPS). Auf dem iPad ist noch nicht gemessen.
