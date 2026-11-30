---
name: auto-bauen
description: Ablauf für neue Autos und Umbauten bestehender Autos in Blockjagd (Garage, Kisten, Shop). Immer benutzen, wenn ein Fahrzeug hinzugefügt, nach Foto nachgebaut, detaillierter, größer/kleiner oder umgefärbt werden soll.
---

# Auto bauen (Blockjagd)

Will der Nutzer ein Auto erst *entwickeln* (Ideen, Fragen mit Auswahl), zuerst den Skill **auto-entwickeln** nutzen;
danach geht es hier weiter.

So arbeiten wir bei jedem Fahrzeug. Antworten an den Nutzer auf Deutsch, direkt, ohne Emojis.

## 1. Vorher klären (kurzer Plan, bevor gebaut wird)
- **Name:** nie echte Marken- oder Modellnamen. Abgewandelt, mit Bezug zum Vorbild (z. B. Maybach → „Maibax XXL“,
  Lamborghini/MontanaBlack → „Montes Mambo“, Cybertruck → „Stahlkeil“). Wenn der Nutzer keinen wählt: 2–3 Vorschläge,
  Favorit nennen, bei fehlender Antwort den Favoriten nehmen und das sagen.
- **Seltenheit:** `common` (250), `rare` (600), `epic` (1500), `legendary` (4000) – wie vom Nutzer gewünscht.
- **Vorbild:** Gibt es ein Foto vom Nutzer, ist es die Grundlage. Sonst im Netz nach Merkmalen suchen und ehrlich sagen,
  was belegt ist und was angenommen wurde. Nichts erfinden.
- **Kurzer Plan an den Nutzer:** Form, typische Merkmale, Farben, Fahrwerte, Besonderheit (z. B. +25 % Münzen, Magnet,
  geländegängig, Gelenk). Bei Foto: erst die erkennbaren Merkmale aufzählen, dann bauen.

## 2. Bauen
Dateien: `src/entities/garageCars.js` (Modelle + Werte), `src/meta/garage.js` (`GARAGE_ORDER`), `src/render/voxelModels.js`
(Darstellung), `README.md` (Liste der Autos, Anzahl).

- **Eigenes Modell** als Funktion (`xxxModel()`), nicht nur `car({...})`. Maßstab: 1 Klötzchen = 0,25 m, +z = vorne.
  Modell-Eintrag: `[x, y, z, breite, höhe, tiefe, farbschlüssel, kippung?]` – y = Unterkante, `kippung` (rad, um die
  Querachse) für schräge Teile (z. B. Radlauf-Flanken).
- **Fließende Formen** (Sportwagen, Keile): Karosserie aus Querscheiben entlang einer Seitenlinie `top(z)`; Scheiben
  überlappen (`D * 1.5`), sonst Haarrisse. Farbschlüssel `skin`/`pane` = ohne Verlauf (sonst Streifen).
- **Teile außen auf die Oberfläche setzen** (Lichter, Gitter, Heckblende) – sonst verdecken die Scheiben sie.
- **Räder nicht herausstehen lassen**, Radläufe/Kotflügel decken sie ab. Radlauf-Verkleidungen als durchgehende
  (ggf. schräge) Leisten, nicht als Treppe aus Klötzchen.
- **Farbschlüssel**: neue Schlüssel in der Palette anlegen; Material-Gruppe in `GROUP` in `voxelModels.js` eintragen
  (0 matt, 1 Glas, 2 Chrom, 3 leuchtend, 4 Rücklicht, sonst Lack).
- Mehr als zwei Achsen / Allradlenkung: `wheels.positions` mit 4. Wert je Rad = Lenkanteil (1 voll, negativ = gegenläufig), siehe `goldstunde`.
- Optionen am Fahrzeugtyp: `meshScale`, `articulated: { joint }`, `wheels.spokes`, `wheels.slick`, `wheels.steerFrom`,
  `offroad`, `ramPower`, `coinMul`, `magnet`, `hydraulic`, `underglow`.
- Gratis-Zweifarblackierungen für Besitzer: `SCHEMES` in `src/meta/garage.js`.

## 3. Prüfen (immer, vor dem Commit)
Lokalen Server starten (`npx http-server -p 8080 -c-1 -s .` im Projektordner, im Hintergrund), dann:
- `node .claude/skills/auto-bauen/render-fahrzeug.mjs <id> <ordner>` → drei Ansichten ansehen und mit Foto vergleichen.
  Auffälliges sofort beheben (verdeckte Teile, Lücken, herausstehende Räder, falsche Proportionen) und neu rendern.
- `node .claude/skills/auto-bauen/fahrtest.mjs <id>` → Zustand `play`, richtige Leben, keine Fehler.
- `node .claude/skills/auto-bauen/entwickler-test.mjs <id> <ordner> [karte]` → Test wie beim Nutzer: Login im
  Hauptmenü mit dem Entwickler-Code, Auto in der Garage aufrufen (Bild `<id>-garage.png` in iPad-Größe: Name,
  Seltenheit, Werte, Modell im Garagenlicht), aus der Garage losfahren (Bild `<id>-fahrt.png`). Erwartet:
  `dev: true`, `freigeschaltet: true`, Zustand `play`, keine Fehler.
- `node .claude/skills/landschaft-bauen/kartentest.mjs` → alle Karten ohne Fehler.

## Entwickler-Account (zum Ausprobieren)
- Im Hauptmenü „Anmelden“ → Code `musti` → alle Autos frei, auch neu hinzugefügte (`ensureGarage` gleicht beim
  Laden ab). Abmelden stellt die Autos von vorher wieder her. Code und Logik: `src/meta/garage.js`
  (`accountLogin`, `accountLogout`, `isDev`), Speicherfeld `devPrev` in `src/meta/save.js`.
- Dem Nutzer nach einem neuen Auto sagen: Mit dem Entwickler-Account ist es sofort in der Garage.
- Den Code nirgends sichtbar im Spiel oder im README nennen (Wunsch des Nutzers).

## 4. Abschluss
- README-Zeile ergänzen (Anzahl Fahrzeuge erhöhen), committen (Commit-Text auf Deutsch, Attributionszeilen aus der
  Sitzung), auf `main` pushen.
- Antwort an den Nutzer: was gebaut wurde (nach Bereichen: Form, Front, Seite, Heck, Fahren), was getestet wurde,
  ehrlich was nicht geht (Klötzchen-Stil: Rundungen nur in Stufen), und am Ende immer:
  „iPad: Lade die Seite neu. Wenn noch die alte Version erscheint, schließ die App ganz und öffne sie wieder.“

## Qualitätsregeln (vom Nutzer)
Jedes Element braucht einen Zweck; einheitlicher Stil; keine Emojis, Platzhalter oder Scheinfunktionen; nichts
Bestehendes kaputt machen; nach dem Einbau Funktion, Handy-Darstellung und Nebenwirkungen prüfen; lieber eine Sache
richtig fertig als fünf halb. Keine 1:1-Kopien geschützter Spiele/Marken.
