---
name: auto-entwickeln
description: Geführte Auto-Entwicklung in Blockjagd im Frage-Antwort-Stil. Benutzen, wenn der Nutzer ein neues Auto entwickeln, erfinden oder ausdenken will (z. B. „Ich will ein Auto entwickeln“, „Auto mit Skill entwickeln“). Stellt erst Fragen mit Auswahl, wartet auf Fotos und baut dann nach dem Skill auto-bauen.
---

# Auto entwickeln (geführt, mit Fragen)

Antworten auf Deutsch, direkt, ohne Emojis. Fragen immer mit dem Werkzeug `AskUserQuestion` stellen (Auswahl-Knöpfe,
höchstens 4 Fragen pro Runde, „Other“ gibt es automatisch). Antworten genau lesen: Freitext im „Other“-Feld geht vor.
Nicht bauen, bevor die Fragen beantwortet sind und ein angekündigtes Foto da ist.

## Runde 1 – Grundidee
1. **Autogruppe:** Schnell & sportlich · Groß & robust · Alltag & Luxus · Ausgefallen (Hinweis: echtes Vorbild unter „Other“ oder Foto schicken).
   Danach **in einer eigenen Frage die genaue Art** aus der gewählten Gruppe (4 Knöpfe, „Other“ für weitere):
   - Schnell & sportlich: Supersportwagen · Sport-Coupé · Muscle-Car · Rennwagen (weitere: Drift-/Tuning-Auto, Roadster/Cabrio, Rallye-Auto, Elektro-Sportwagen)
   - Groß & robust: SUV · Pick-up · Geländewagen/6x6 · Monstertruck (weitere: Militärfahrzeug, Wüsten-Buggy, LKW/Sattelzug, Panzer)
   - Alltag & Luxus: Luxus-Limousine · Sport-Kombi · Kleinwagen/Stadtflitzer · Van/Bus (weitere: Taxi, Oldtimer, Lowrider, Wohnmobil)
   - Ausgefallen: Einsatzfahrzeug (Polizei, Feuerwehr, Rettung) · Arbeitsfahrzeug (Bagger, Traktor, Müllauto) · Retro-/Zukunftsauto · Fantasie (Hovercraft, Rakete, UFO)
   Diese Unterfrage darf mit Seltenheit/Besonderheit/Farbe in einer Runde stehen (max. 4 Fragen) – dann fällt eine davon in Runde 2.
2. **Seltenheit:** Legendär (4000) · Episch (1500) · Selten (600) · Gewöhnlich (250).
3. **Besonderheit:** Mehr Münzen (`coinMul`) · Münz-Magnet (`magnet`) · Rammbock (`ramPower`, robust) · Keine.
   Freitext wie „geile Beleuchtung“ ernst nehmen und in Runde 2 genauer fragen.
4. **Hauptfarbe:** Mattschwarz · Knallfarbe · Weiß/Silber · Zweifarbig.

## Runde 2 – genauer (an Runde 1 anpassen)
- **Vorbild:** Gibt es schon ein ähnliches Auto in der Garage (`src/entities/garageCars.js`), das sagen und fragen,
  wie sich das neue unterscheiden soll (2–3 passende Stilrichtungen + „Eigenes Vorbild / Foto“).
- **Je nach Besonderheit:** z. B. Licht → welche Lichter (Grill, Unterboden `underglow`, Lichtleisten, Innenraum;
  Mehrfachauswahl) und welche Lichtfarbe; Magnet → Reichweite; Rammbock → wie schwer.
- **Name:** 3 abgewandelte Vorschläge (nie echte Marken-/Modellnamen), Favorit kennzeichnen, „Ich wähle selbst“.
  Eigene Namen des Nutzers übernehmen, solange sie keine echte Marke sind.

## Nachfragen, die sich bewährt haben
- Scheinwerfer in Lichtfarbe oder normal? Rücklichter rot lassen? (Rot ist Standard, nur auf Wunsch ändern.)
- Wenn ein Foto angekündigt ist: kurz bestätigen, was feststeht, und auf das Foto warten (nicht nachfragen, nicht bauen).

## Plan zusammenfassen
Vor dem Bauen eine kurze Liste: Name, Art/Vorbild, Seltenheit, Farbe, Licht/Besonderheit, Fahrwerte (grob),
offene Punkte. Bei Foto: erst die erkennbaren Merkmale nach Bereichen aufzählen (Form, Front, Seite, Heck),
dann direkt bauen.

## Konturen zuerst (wichtig, Nutzer achtet darauf)
Vor dem Code die **Silhouette** aus dem Foto ablesen und aufschreiben, nicht nur Details:
- Seitenlinie: Wo beginnt die Frontscheibe (über welchem Rad-Teil)? Ist das Dach ein Bogen oder flach? Wie fällt das Heck?
- Querschnitt: Wie schmal ist die Kabine im Vergleich zu den Schultern? Stehen Kotflügel höher als die Haube (Mulde)?
- Front von vorn: Wo sitzen die Scheinwerfer (auf den Kotflügeln, in einer Maske)? Wie tief ist die Nase?
- Heck: Hüfte überm Hinterrad? Wo sitzt das Leuchtband (unter der Abrisskante)?
Nach dem ersten Rendern die drei Ansichten gezielt mit dem Foto vergleichen (Kontur für Kontur) und erst dann zeigen.
**Große Flächen durchgehend** (Nutzer will keine „Pixel-Dellen“): Haube, Kotflügel-Oberkanten, Scheiben, Dach, Deck
als schräge Platten entlang einer Linie bauen (`plate()`/`plates()` in `bonnieModel()`, Kippung `rx`); die Querscheiben
nur für die Seiten und knapp unter den Platten enden lassen. Zierleisten (Fensterchrom) ebenfalls als Platten.
Frontscheibe nach oben schmaler werden lassen, sonst steht sie seitlich über. Stufen nur, wo sie Rundungen andeuten.
Scheinwerfer als **geschlossene** Flächen bauen, nicht aus einzeln versetzten Klötzen (wirkt verstreut).

## Bauen und prüfen
Ab hier gilt der Skill **auto-bauen** (Modell, Farbschlüssel, Rendern, Entwickler-Test, Kartentest, README,
Commit, Push). Erfahrungen:
- Mattschwarz: Schlüssel `matt` (matt, ohne Verlauf); nicht ganz schwarz wählen (ca. `0x3a3d42`), sonst ist die
  Form im Spiel nicht zu erkennen. Scheiben deutlich dunkler, Chromleisten an den Fenstern für Kontrast.
- Dunkle Felgen mit vielen Speichen: Felgenfarbe nicht zu dunkel (ca. `0x5a5e66`), sonst sieht man die Speichen nicht.
- Werte an der Seltenheit ausrichten: episch langsamer als die legendären Sportwagen (`toro`: vMax 31).
- Scheiben-Karosserie: Front- und Heckteile an der **echten Außenfläche** ausrichten (letzte Scheibe + halbe Tiefe,
  siehe `FZ`/`RZ` in `barberModel()`), nicht an `ZF`/`ZR` – sonst verschwinden Grill und Lichter in der Karosserie.
- Zweifarbig mit Scheiben: unten `tone`, oben `skin` (beide ohne Verlauf), Trennhöhe als Konstante (`SPLIT`).
- Scheinwerfer im Stil deutscher Sportwagen: ovale Einheit (Rand `clad`, Glas `lens` = Glas-Gruppe), Leuchtpunkte klein und dezent, nicht als einzelne helle Klötze.
- Runde Teile (Scheinwerfer) als Kreuz aus zwei Quadern (`round()` in `barberModel()`).
- Heck-Leuchtbänder unterhalb der Oberkante am Heckende setzen (`top(ZR)` prüfen), sonst schweben sie über dem Auto.
- Bremssättel gehen nicht (Räder drehen als Ganzes) – ehrlich sagen.

## Abschluss
Bilder schicken (Garage + vorne), kurz nach Bereichen berichten, ehrlich sagen, was vom Foto abweicht, anbieten,
was geändert werden kann. Am Ende immer:
„iPad: Lade die Seite neu. Wenn noch die alte Version erscheint, schließ die App ganz und öffne sie wieder.“
