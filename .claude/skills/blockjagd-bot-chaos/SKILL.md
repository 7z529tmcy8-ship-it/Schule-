---
name: blockjagd-bot-chaos
description: Implementiert lokale KI-Mitspieler, zwei Bot-Spielmodi, bessere Jumppads, Fahrphysik und Polizei sowie persönliche Rekorde und CHRONOS nach drei Stunden Spielzeit. Kein Online-Multiplayer, UI-Redesign oder neue Power-ups.
---
# BLOCKJAGD – BOT CHAOS: Gameplay Overhaul

## Auftrag und Grenzen
Bearbeite das bestehende Spiel direkt. Lies Projektanweisungen, Git-Status, relevante Dateien und vorhandene Skills gezielt. Verwende den Auto-Skill für CHRONOS. Keine langen Chat-Ausgaben, wiederholten Vollanalysen, unnötigen Abhängigkeiten oder Refactorings. Halte BOT_CHAOS_PROGRESS.md mit erledigten Aufgaben, Dateipfaden, Tests und Blockern aktuell; bei Wiederaufnahme zuerst lesen. Bewahre Nutzeränderungen. Keine destruktiven Migrationen oder Produktionsdeployments ohne Freigabe.

Ausgeschlossen: echter Online-Multiplayer, Netzwerkserver, Fake-Matchmaking, UI-/HUD-Redesign, neue Power-ups, Pickups, Boosts, Schilde, Combo-Systeme, neue Missionen, tägliche Herausforderungen, neue Bonusereignisse, Battle Pass und zusätzliche Belohnungssysteme. Bestehende Features dieser Art unverändert lassen. Keine Neugestaltung von Menü, Garage, Shop oder mobiler Oberfläche. Ausschließlich notwendige Bedienelemente für die neuen Modi, Rekorde und CHRONOS im vorhandenen Stil ergänzen. Bestehende Accounts, Speicherstände, Modi, Karten und Cloud-Speicherung erhalten. Keine kostenpflichtigen Dienste hinzufügen.

## Phase 1 – Grundlagen
Identifiziere Spielschleife, Eingaben, Fahrzeugphysik, Karten, KI, Kollisionen und Speicherung. Verwende eine kleine gemeinsame Schnittstelle für menschliche und KI-Eingaben und lokalen Match-Zustand. Bots später wiederverwendbar gestalten, aber keine Netzwerkarchitektur vorab bauen. Neue Modi modular und bei Bedarf hinter Feature-Flag integrieren.

## Phase 2 – KI-Mitspieler
1 menschlicher Spieler und 1–3 klar als KI gekennzeichnete Bots. Nutze dieselbe Fahrzeugphysik und Kartenregeln. Bots fahren, weichen Hindernissen aus, fliehen vor Polizei, verfolgen Ziele und lösen Feststecken kontrolliert. Unterschiedliche Fahrstile und drei Schwierigkeitsgrade durch Reaktionszeit, Planung und Fehlerquote statt unfairer Geschwindigkeitsboni. Keine sichtbaren Teleports. Sichere Spawnpositionen und begrenztes KI-Rechenbudget. Teste Engstellen, Kollisionen und Ausscheiden.

## Phase 3 – Lokale Bot-Modi
Ergänze ausschließlich notwendige Auswahlmöglichkeiten im vorhandenen Menü: Bot-Anzahl, Schwierigkeit, Karte, Fahrzeug und Modus. Keine vorgetäuschten Online-Spieler oder Ping-Anzeige.
- Team-Verfolgung: gemeinsam mit Bots vor Polizei fliehen; Bots wählen sinnvolle Fluchtrouten; Runde endet beim Ausscheiden aller Teilnehmer oder Erreichen des bestehenden bzw. klar definierten Rundenziels.
- Last Car Standing: alle Teilnehmer fliehen vor Polizei; letzter Überlebender gewinnt; bei Zeitlimit eindeutige faire Wertung. Nach Ausscheiden Ergebnis oder Zuschauen; Revanche ermöglichen.
Keine weiteren neuen Modi in diesem Update.

## Phase 4 – Jump Pad Overhaul
Reproduziere bestehende Fehler und verbessere die vorhandene Physik statt eine neue Engine einzuführen. Absprungimpuls sinnvoll auf Geschwindigkeit, Fahrtrichtung und Pad-Typ abstimmen, mit begrenzter Luftsteuerung. Stabile Flugbahn und Landung; keine ungewollten Überschläge, abrupten Richtungswechsel, Durchdringung oder Feststecken. Kontakt-/Cooldown-Logik verhindert mehrfachen Impuls, erlaubt legitime Wiederverwendung. Bestehende Pads auf faire Fluchtrouten prüfen. Dezentes Absprung- und Landefeedback über vorhandene Effekt-/Soundsysteme, falls geeignet; kein UI-Umbau. Bots und Polizei behandeln Pads sinnvoll. Teste langsame, schnelle und schräge Anfahrt, Kantenkontakt, Wiederholung, Kollisionen, Landung und mobile Eingaben.

## Phase 5 – Gameplay Enhancements und Polizei
Verbessere gezielt Beschleunigung, Bremsen, Lenkreaktion, Drift, Bodenhaftung und Kollisionsverhalten; erhalte unterschiedliche Fahrzeugeigenschaften. Teste Tastatur und Touch ohne Redesign der Steuerungsoberfläche. Nutze vorhandene dezente Fahr-, Treffer- und Landeeffekte; keine übermäßigen Partikel oder Kameraeffekte. Verbessere Polizeifahrwege, Hindernisvermeidung, Verfolgung, Spawnregeln und fair ansteigende Schwierigkeit innerhalb bestehender Runden. Keine zusätzlichen Spezialgegner, Bosskämpfe oder neuen Ereignissysteme. Vermeide unfairen Spawn und Teleports. Optimiere KI und Physik nur bei erkennbaren Problemen; prüfe Leistung und Regressionen.

## Phase 6 – Persönliche Rekorde
Speichere persönliche Bestleistungen pro Modus und bei sinnvoller bestehender Kartenidentifikation pro Karte: längste Überlebenszeit, höchste Punktzahl, gegebenenfalls Kurier-Bestleistung sowie Bot-Siege und längste Überlebenszeit in Bot-Modi. Trenne unterschiedliche Modi und bei relevanten Unterschieden Schwierigkeitsgrade. Verwende bestehende Statistik- und Cloud-Speicherung; keine neue Bestenlisten-Infrastruktur. Bestehende Rekorde erhalten, nur bessere gültige Ergebnisse übernehmen; keine doppelten Einträge bei Reload. Kurze Meldung bei neuem Rekord in der vorhandenen Ergebnisanzeige, kein Redesign. Keine zusätzlichen Währungen, Preise oder Missionen für Rekorde.

## Phase 7 – CHRONOS
Vorhandenen Auto-Skill verwenden. Exklusiver schwarz-violetter Low-Poly-Sportwagen, ausgewogene Werte, nicht kaufbar. Automatische kostenlose Freischaltung nach 10.800 Sekunden (180 Minuten) kumulierter aktiver Spielzeit in allen spielbaren Modi. Alte Spielzeit nur übernehmen, wenn zuverlässig gespeichert. Menüs, Pause, AFK und Hintergrundtabs ausschließen. Reloads und parallele Tabs berücksichtigen; bestehende Cloud-Logik und vorhandene Backend-Validierung nutzen. Idempotente Freischaltung, keine doppelte Vergabe; Grenzen der Manipulationssicherheit dokumentieren. Gesperrte Vorschau und Fortschritt über vorhandene Garagenelemente, einmalige Freischaltungsmeldung ohne neue Oberfläche. Teste Schwelle, Reload und bestehende Accounts.

## Phase 8 – Tests und Abschluss
Teste beide Bot-Modi mit 1–3 Bots, unterschiedliche Karten, Schwierigkeit, Ergebnisse, Revanche, Desktop/Mobil, Jumppad-Physik, Fahrgefühl, Polizeiverhalten, Rekordpersistenz, CHRONOS-Freischaltung und bisherige Singleplayer-/Kuriermodi. Prüfe Build, Speicherstände und Performance mit vorhandenen Testwerkzeugen. Kennzeichne nicht ausgeführte Tests und offene Blocker ehrlich. Keine optionalen Zusatzfeatures. Abschließend nur kompakt: Änderungen, Tests, offene Probleme, manuelle Prüfschritte und gegebenenfalls Deployment-Hinweise.

## Definition of Done
Zwei spielbare lokale Bot-Modi, verbesserte Jumppads und Fahrphysik, fairere Polizei, dauerhaft gespeicherte persönliche Rekorde, CHRONOS nach drei Stunden, weiterhin funktionierende bisherige Modi und erfolgreicher Build. Keine UI-Neugestaltung, Power-ups oder Online-Infrastruktur. Bei Blockern funktionierende Teilumsetzung priorisieren und dokumentieren.
