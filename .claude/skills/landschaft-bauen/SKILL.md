---
name: landschaft-bauen
description: Ablauf für neue Landschaften (Biome), Karten und Welt-Elemente in Blockjagd (z. B. Canyonland, Inselwelt, Tankstellen, Brücken). Benutzen, wenn eine neue Natur-Landschaft, Karte oder ein Objekt in der Welt hinzukommen oder geändert werden soll.
---

# Landschaft bauen (Blockjagd)

Antworten auf Deutsch, direkt, ohne Emojis. Keine Nachbauten bestehender Spielkarten (z. B. Fortnite) – eigene Grundrisse.

## 1. Erst Struktur planen, dann bauen
Kurzer Plan an den Nutzer, bevor Code entsteht:
- **Boden und Farben**, Physik (bremst der Boden?), Stimmung (Himmel/Nebel/Licht), Wetter-Partikel.
- **Große Formen** (z. B. Tafelberge, Seen, Schluchten), **Hindernisse** (Bäume/Felsen), **Gebäude**, **Deko**, **Kleinteile**.
- **Besondere Mechanik** (z. B. Brücken, Eis bricht ein, Turbo-Streifen, Reparatur an Tankstellen).
- **Wo es vorkommt:** eigene Karte (`kind: 'single'`), Weltreise und Inselwelt (Klima-Zuordnung), ggf. Hannover-List.

## 2. Wo was eingetragen wird (neue Landschaft = neue BIOME-Nummer)
- `src/world/tiles.js`: `BIOME`, `BIOME_KEY`, `BIOME_NAME`, `GROUND_COLOR[BIOME.X]`, `ATMOSPHERE` (Index = Nummer),
  ggf. eigene Bodenphysik (z. B. `CANYON_GROUND`).
- `src/world/chunkGen.js`: `CFG[nummer]` (Grundboden, Gebäudestile, Hindernisse), Klima in `climateBiome()`
  (Weltreise + Inselwelt nutzen es), Sonderformen (Schluchten `canyonAt`, Felsbögen …), Kleinteile/Deko im Abschnitt 5.
- `src/world/island.js`: `biomeOf()` und Ortsnamen `NAMES`.
- `src/world/world.js` (`groundAt`), `src/world/worldRender.js` (`BIOME_GROUND`, Gebäude in `BUILD`, Hindernisse in
  `obstacle()`, Deko-Arten), `src/fx/weather.js` (`LOOK`), `src/ui/minimap.js` (`GROUND`), `src/world/maps.js` (Karte).
- Objekte, die mehrere Kacheln brauchen (Tankstelle, Felsbogen): Daten im Generator (`buildings` + `solids` +
  `solidAt`), Darstellung als Gebäudestil. Feste Teile so klein wie möglich (nicht hängenbleiben!).
- Mehrkachel-Grundstücke (Villa mit Pool, Kies, Einfahrt) gibt es als gemeinsames Modul `src/world/villas.js`
  (`placeVillaPlots`) – für Costa Bonita, Weltreise und Inselwelt.
- Alles muss pro Chunk deterministisch sein (gleicher Seed → gleiche Welt), Zufall nur über `mulberry32(hash(...))`.

## 3. Prüfen (immer)
Server im Projektordner: `npx http-server -p 8080 -c-1 -s .` (Hintergrund). Dann:
- Mengen zählen per `node -e` (wie viele Gebäude/Hindernisse/Kacheln je Art) – Ausreißer (z. B. zu viele Windmühlen) beheben.
- `node .claude/skills/landschaft-bauen/draufsicht.mjs <karte> <bild.png>` → Verteilung von oben ansehen.
- Screenshots im Spiel (Playwright, `__bj.teleport`, `__bj.cfg.camera.distance`) an konkreten Stellen, die vorher
  aus den Weltdaten gesucht werden – nicht raten.
- `node .claude/skills/landschaft-bauen/kartentest.mjs` → alle Karten ohne Fehler.
- Leistung: Millisekunden pro Chunk und Dreiecke im Bild vergleichen (vorher/nachher), iPad im Blick behalten.
- Hinweis: Der Testbrowser läuft langsamer als echt – zeitabhängige Dinge (Reparatur 3 s, Eis) länger abwarten.

## 4. Abschluss
README ergänzen, committen (deutsch, Attributionszeilen aus der Sitzung), pushen. Antwort: was gebaut wurde, was
getestet wurde, was angenommen oder nicht belegt ist, und am Ende:
„iPad: Lade die Seite neu. Wenn noch die alte Version erscheint, schließ die App ganz und öffne sie wieder.“

## Qualitätsregeln (vom Nutzer)
Jedes Element braucht einen Zweck; einheitlicher Stil; keine Emojis/Platzhalter/Scheinfunktionen; nichts kaputt machen;
nach dem Einbau Funktion, Handy-Darstellung und Nebenwirkungen prüfen; lieber eine Sache fertig als fünf halb.
