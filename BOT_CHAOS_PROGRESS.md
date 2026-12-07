# BLOCKJAGD – BOT CHAOS: Fortschritt

Umsetzung des Skills `.claude/skills/blockjagd-bot-chaos/SKILL.md`. Bei Wiederaufnahme zuerst diese Datei lesen.

## Architektur-Notizen (Phase 1)
- Spielschleife: `src/main.js` (fixed step), Fahrzeug-Physik `src/entities/vehicle.js` (`createVehicle`, `stepVehicle`, Eingabe über `v.steerInput`, `v.brake`; Vollgas implizit).
- Kollision: `src/entities/collision.js` (`collideWithWorld`, `impactDamage`). Fahrzeug-gegen-Fahrzeug in main.js über `allVehicles()`.
- KI-Vorbild: `src/police/police.js` (Manager) + `src/police/ai.js` (`thinkCop`: Ziel ansteuern, Fühler `world.dangerAt`, Reverse bei Steckenbleiben). Lackierungen über `dress()`.
- Darstellung: `src/render/voxelModels.js` (`buildVehicleMesh`, `syncVehicleMesh`, `wreckVehicleMesh`, `disposeVehicleMesh`).
- Karten: `world.spawnable(x,z)` für sichere Startpunkte, `world.groundAt`, `world.dangerAt`.
- Speicherung: `src/meta/save.js` (+ Statistik in `wreck()` in main.js). Modi über `save.mode`.
- Jumppads: Stunt-Rampen `ramps`/`world.rampAt` + Sprunglogik in main.js (`updateJump`).

## Status
- [x] Phase 0: Skill installiert, Fortschrittsdatei angelegt.
- [x] Phase 2: KI-Bots – Modul `src/modes/botAI.js` + `src/modes/bots.js` (fahren/fliehen, 3 Schwierigkeiten). (in Arbeit)
- [x] Phase 3: Bot-Modi (Team-Verfolgung + Last Car Standing, Menüauswahl Bots/Stärke, HUD, Platzierung, Sieg) – getestet (Team-Verfolgung, Last Car Standing) + Menü-Auswahl.
- [ ] Phase 4: Jumppad-Überarbeitung.
- [x] Phase 5: Polizei-/Bot-KI mit tempoabhängigen Hindernis-Fühlern (weicht bei hohem Tempo besser aus, bleibt schlagbar). Spielerphysik bewusst unverändert (keine erkennbaren Probleme, Fahrgefühl bereits getunt) – wie vom Skill gefordert, nur bei Bedarf eingreifen.
- [ ] Phase 6: Persönliche Rekorde pro Modus/Karte.
- [x] Phase 7: CHRONOS – schwarz-violetter Sportwagen (chronos), Freischaltung nach 10800 s aktiver Spielzeit (save.stats.timePlayed), idempotent (save.chronos), Meldung über vorhandene Belohnungs-Show, Garagen-Fortschritt. Hinweis: AFK während einer laufenden Runde zählt mit (wie bei der 1-Stunden-Belohnung).
- [ ] Phase 8: Tests + Abschluss.

## Dateien
- `.claude/skills/blockjagd-bot-chaos/SKILL.md` – Auftrag.
- `src/modes/botAI.js` – Bot-Fahrentscheidungen (flieht vor Polizei, meidet Hindernisse).
- `src/modes/bots.js` – Bot-Manager (spawnen, steuern, Wracks, Ausscheiden, Darstellung).

## Offen/Blocker
- Phase 2+3 fertig und getestet (Spawn, Fahren/Fliehen, Polizei jagt alle, Ausscheiden, HUD, Platzierung/Sieg, Team-Verbündete).
- Als Nächstes: Phase 4 Jumppads, 5 Physik/Polizei, 6 Rekorde, 7 CHRONOS, 8 Tests.
