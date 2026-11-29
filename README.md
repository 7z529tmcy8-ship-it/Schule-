# Blockjagd 🚓 (in Arbeit)

Hier entsteht ein Verfolgungsjagd-Spiel für den Browser (iPad, Handy, PC): Mit einem Klötzchen-Auto durch eine endlose Würfelwelt rasen und immer mehr Verfolger in Hindernisse locken. Das Spielprinzip orientiert sich an *Smashy Road: Wanted*; Name, Fahrzeuge, Grafik und Sounds sind eigene.

## Stand

- ✅ **Etappe 0 – Grundgerüst:** 3D-Szene (Three.js 0.160, liegt in `lib/`), Licht und Schatten, fester Physik-Takt 60 Hz
- ✅ **Etappe 1 – Fahren:** Klötzchen-Auto „Knubbel“, Arcade-Fahrphysik mit Driften, Reifenspuren, Touch- und Tastatursteuerung, Verfolger-Kamera
- ✅ **Etappe 2 – Welt:** endlose Klötzchen-Stadt aus Chunks (64 × 64 m, mit Seed), Straßenraster mit Gehwegen, Häusern, Parks und Bäumen; Zusammenstöße mit Schaden, Lebensbalken, Totalschaden; Gras bremst; Umriss des Autos hinter Häusern
- ✅ **Etappe 3 – Erste Polizei:** bis zu 3 Streifenwagen mit Blaulicht jagen dich (KI mit Vorhersage, Fühlern und Zurücksetzen), rammen dich, krachen in Häuser und explodieren; Druckwelle mit Kettenreaktion, brennende Wracks, Funken, Rauch bei Schaden, Zähler für zerstörte Polizeiautos
- ✅ **Etappe 4 – Fahndungsstufen:** Hitze steigt mit Zeit und Zerstörung; Stufe 1 Streifenwagen · 2 + Abfangjäger · 3 + Gefangenen-Transporter und Straßensperren · 4 + Gelände-Jeeps (rammen fast tödlich); Blaulicht-Anzeige mit Fortschrittsbalken und Stufen-Banner
- ✅ **Etappe 5 – Punkte und Münzen:** Punkte fürs Überleben (× Stufe) und für Zerstörungen (× Stufe × Kombo bis ×5), „Knapp!“-Bonus, Münzen auf dem Mittelstreifen und in engen Gassen, Bonus-Münzen am Ende, Ergebnis-Bildschirm mit Bestwert, Speichern im Browser
- ✅ **Etappe 6 – Garage:** 16 Fahrzeuge (Start, Gewöhnlich, Selten, Episch, Legendär) mit eigenen Werten und Klötzchen-Modellen, Startbildschirm mit kreisender Kamera, Direktkauf (250/600/1.500/4.000 🪙) und Überraschungs-Kiste (100 🪙, offene Wahrscheinlichkeiten, Mitleids-Regel, Doppelte = 50 🪙 zurück); erste Extras: Gelände (Gras egal), Rammkraft, Selbstreparatur, Taxi +10 % Münzen
- ✅ **Etappe 7 – Mehr Welt:** 4 Gebiete (Stadt, Land, Wüste, Schnee) über großflächiges Rauschen, eigene Häuser (Scheunen, Lehmhäuser, Holzhütten) und Hindernisse (Bäume, Tannen, Kakteen, Felsen); Seen: Wasser lässt dich versinken (auch die Polizei), Eis ist spiegelglatt, Straßen im Schnee rutschig; zerstörbare Kleinteile (Laternen, Hydranten, Bänke, Zäune, Heuballen, Kakteen, Schneemänner) mit Trümmern und +1 Punkt
- ✅ **Etappe 8 – Großkaliber:** Stufe 5: Polizei-Hubschrauber mit Suchscheinwerfer wirft Nagelbänder (Schaden + Platten); nur Explosionen holen ihn runter. Stufe 6: Armee-Panzer schießen Granaten im Bogen, ein roter Warnkreis zeigt 1,2 s vorher den Einschlag; Granaten treffen auch die Polizei, Kettenexplosionen
- ✅ **Eigene Grafiken statt Emojis:** alle Symbole (Münze, Polizeiauto, Blaulicht, Pokal, Kiste, Uhr, Explosion, Welle, Reifen, Schloss, Knöpfe) als selbst gezeichnete SVGs in `src/ui/icons.js`
- ✅ **Kisten-Show:** Kiste fällt herunter, 3× antippen (Risse, Leuchten in der Farbe der Seltenheit, seltene Kisten zittern länger), Deckel fliegt weg, Blitz, Konfetti, neues Auto im 3D-Bild mit Seltenheits-Band, „NEU!“-Stempel oder Münz-Rückzähler, goldener Funkenregen bei Legendär; Soundeffekte per Web Audio
- ✅ **Themenwelten neu:** Stadt, Dschungel, Wüste und Eiswelt – etwa 4× größere Gebiete mit ausgefransten, natürlichen Übergängen (Welt pro Kachel statt pro Chunk). Dschungel: Urwaldriesen mit Lianen, Palmen, Tempelruinen, Pfahlhütten, gewundene Flüsse mit Seerosen. Wüste: Tafelberge, Lehmhäuser, Kakteen, Oasen mit Palmen, Sandverwehungen. Eiswelt: Iglus, Eiskristalle, verschneite Tannen, zugefrorene Seen mit gefährlichen Eislöchern. Himmel, Licht und Nebel blenden je Welt weich über; Schnee, Sandstaub und Glühwürmchen als Wetter
- ✅ **Flüssiger:** Welt-Grafik mit schnellem Quader-Sammler (ein Chunk ≈ 2–4 ms), höchstens ein neuer Chunk pro Bild, automatische Auflösungs-Anpassung bei zu wenig Bildern pro Sekunde (`?hd` schaltet sie ab)
- ✅ **Autos überarbeitet:** mehr Details (Unterboden, Kühlergrill, Nummernschilder, Spiegel, Schweller); neu: Dünenbuggy, Safari-Jeep, Schneepflug; entfernt: Lieferflitzer, Eiswagen, Traktor (Kaufpreis wird erstattet)
- ✅ **Natur statt Stadt:** Stadt entfernt, neue Savanne (goldenes Gras, Schirmakazien, Baobabs, Termitenhügel, Felsgruppen, Rundhütten, Lodges, Wasserlöcher). Dschungel und Savanne sind die Hauptwelten, Wüste und Eiswelt seltener. Erdpisten mit Reifenspuren statt Asphalt. Kamera etwas weiter herausgezoomt
- ✅ **Ranger statt Polizei:** Verfolger sind jetzt kantige Luxus-Geländewagen (Ranger-SUV, Sport-SUV) und ein 6-rädriger Ranger-Truck mit Plane – alle geländegängig; Hubschrauber in Ranger-Farben
- ✅ **Ruhigeres Bild & mehr Natur:** keine Text-Einblendungen mehr (Punkte, Kombo, „Knapp!“, Münzen) – gezählt wird weiter im Hintergrund; Gebiete doppelt so groß (Savanne und Dschungel überwiegen); Pisten schlängeln sich in Kurven; Wasser ist überall befahrbar (bremst, spritzt, Auto taucht ein); im Dschungel türkise Lagunen und Flüsse mit Sandstränden und Palmen
- ✅ **Feinschliff & größere Sammlung:** kein Fahndungsstufen-Banner mehr (die Blaulicht-Anzeige blinkt kurz), kein weißer Rand ums Wasser; 8 neue Fahrzeuge (Quad, Tuk-Tuk, Camper-Bus, Hot Rod, Expeditions-Truck, Luftkissenboot, Rennwagen, Raketenauto) → 24 insgesamt; Sammlungs-Leiste in der Garage zum direkten Hinspringen
- ✅ **3D-Kiste, weiche Übergänge, robustere Autos:** Die Kiste ist jetzt ein echtes 3D-Modell (Holzplanken, Metallbeschläge, Goldschloss) auf einem Sockel: Sie stürzt herab, ruckt bei jedem Tippen, Risse und Fugen glühen in der Seltenheitsfarbe, der Deckel fliegt weg, die Wände klappen auf, eine Lichtsäule schießt hoch und das Auto steigt auf. Welten gehen über eine Übergangszone weich ineinander über (Bodenfarben gemischt, Pflanzen beider Welten). Dein Auto nimmt nur noch 55 % Schaden
- ⏳ Etappe 9 – Sonderfähigkeiten der Fahrzeuge, Missionen

**Steuerung:** linke/rechte Bildschirmhälfte gedrückt halten (oder ← →), beide Seiten bzw. ↓ = bremsen/rückwärts, P = Pause. `?debug` an die Adresse hängen zeigt die FPS, `?seed=123` erzeugt immer dieselbe Stadt.

➡️ **Der komplette Bauplan steht in [BAUPLAN.md](BAUPLAN.md).**

Das frühere Spiel *Chronothek* wurde entfernt. Es ist im Git-Verlauf noch vorhanden (letzter Stand: Commit `56c8c1b`).
