# WHITEOUT Tech Demo – Sahara Oasis

Eigenständige grafische Machbarkeitsstudie. **Das Spiel ist nicht verändert**: keine Karte, kein Spielstand und kein System des Spiels wurde angefasst. Die Demo liest nur `src/noise.js` (unverändert) und lädt ihre eigenen Dateien.

- Aufruf: `/ski/demo/` (online: https://schule-one.vercel.app/ski/demo/)
- Parameter:
  - `?p=optimized` startet im günstigen Profil.
  - `?c=1|2|3|follow|free` wählt die Startkamera.
- Tasten:
  - `1`, `2`, `3`: Cinematic-Kameras
  - `F`: Folgen
  - `O`: freie Kamera (Maus oder Finger: drehen, zoomen, verschieben)
  - `P`: Profil wechseln
  - `D`: Tiefenschärfe
  - `H`: alle Anzeigen aus
- Dateien:
  - `ski/demo/index.html`, `demo.js`: Renderer, Effekte, Kameras, Anzeige
  - `scene.js`: Gelände, Fels, Ketten, Himmel, Wasser, Wolken
  - `props.js`: Palmen, Pflanzen, Kasbah, Fußspuren
  - `rider.js`: Fahrer und Board
  - `tex.js`: prozedurale Texturen
  - `land.js`: Geländeform
  - `addons/`: unveränderte Three.js-Erweiterungen r160, MIT-Lizenz

## Szene
- Vordergrund etwa 35 m: Der Fahrer carvt in S-Kurven die Leeseite einer Düne hinab Richtung Oase. Dabei entstehen eine Boardspur, Sandspray und Verwehungen vom Dünenkamm. Fußspuren führen vom Kamm zum Startpunkt.
- Oasenbecken mit türkisfarbenem See, rund 200 Dattelpalmen in Hainen, Grasbüschel, Tamarisken, Agaven.
- Kasbah mit 8 Lehmhäusern, 3 Wohntürmen und Umfassungsmauer mit Tor.
- Rote Sandstein-Tafelberge und ein Felsbogen.
- Vier gestaffelte Ketten bis 8,5 km, die höchsten mit Schnee.
- Kumuluswolken und Staubschleier.

## Verwendete Techniken
| Technik | Umsetzung | Extreme | Optimized |
|---|---|---|---|
| Gelände in drei Stufen | Nahbereich 0,45 m, Becken 2,5 m, Weite 32 m Raster; jede Stufe liegt knapp unter der feineren | 0,45 m / 2,5 m | 1,2 m / 5,8 m |
| Physikalische Materialien | MeshStandard/Physical, Rauheit je Material, Metall für Kanten und Brille | ja | ja |
| Prozedurale Normal- und Rauheitskarten | Sand-Windrippel (asymmetrisch, verzogen), Putz, Fels-Schichten, Wasserwellen; zur Laufzeit erzeugt, kachelbar | ja | ja |
| Großräumige Windmuster | Schleier im Sand-Shader (weltbezogenes Rauschen) | ja | ja |
| Umgebungsbeleuchtung (IBL) | PMREM aus dem physikalischen Himmel, dazu warmer Sandboden als Bodenreflex | ja | ja |
| Physikalischer Himmel | Three.js `Sky` (Rayleigh- und Mie-Streuung), tiefe Nachmittagssonne | ja | ja |
| Weiche Schatten | PCF-Soft, Ausschnitt folgt der Kamera | 4096² | 1024² |
| Ambient Occlusion | GTAO mit Entrauschen; Himmel, Sprites und Durchsichtiges ausgenommen | ja | – |
| Wasser | Echte Spiegelung (`Water`, 1024²) mit Wellen-Normalkarte, halbtransparent über türkisem Grund | Spiegelung | Physical + Klarlack + Umgebungsreflexion |
| Bloom | UnrealBloom, sehr dezent (Stärke 0,18, Schwelle 0,9) | ja | – |
| Tone Mapping | ACES Filmic | ja | ja |
| Farbkorrektur | Sättigung, Kontrast, kühle Schatten und warme Lichter, Vignette | Shader | nur CSS-Vignette |
| Kantenglättung | MSAA 4× im Render-Ziel (HalfFloat) | ja | Browser-AA |
| Tiefenschärfe | Bokeh, Fokus auf Fahrer bzw. Blickpunkt, nur auf Knopfdruck | optional | – |
| Atmosphäre | exponentieller Nebel in Dunstfarbe, Wolken-Sprites mit Licht und Schatten, Staubschleier | ja | ja |
| Wind in der Vegetation | Vertex-Shader: Stamm biegt sich mit der Höhe, Wedel flattern; dieselbe Verformung im Schatten | ja | ja |
| Sandpartikel | Spray an der Boardkante (stärker in Kurven), Verwehungen über den Kamm, mit Bodenkontakt | 3000 | 900 |
| Board- und Fußspuren | Rinne mit hellen Rändern, wird hinter dem Fahrer aufgedeckt; Fußabdrücke als Doppel-Decals | ja | ja |
| Palmen | 12 Stammsegmente mit Ringen, 16 Wedel mit Fiederblättern, trockene Wedel, Datteln | detailliert | einfach (6 Segmente, 9 flache Wedel) |
| Fahrer | Board mit Holzdeck-Textur, Stahlkante, Bindungen mit Highback und Ratschen, Boots mit Schnürung; Kleidung mit Faltenwurf, Halstuch, Kappe, verspiegelte Brille; IK-Beine | ja | ja |

## Messung (Testbrowser: Chromium mit SwiftShader, also ohne Grafikkarte, 960×540)
Kamera „Oase“, Median aus 7 Bildern. Die Werte gelten nur für diesen Software-Renderer und sind deshalb nur **untereinander vergleichbar**. Wie schnell die Demo auf einem iPad oder einer echten Grafikkarte läuft, ist nicht gemessen.

| Einstellung | Framezeit | Draw Calls | Dreiecke (alle Durchgänge) |
|---|---|---|---|
| Optimized | 342 ms | 98 | 422 k |
| Extreme komplett | 1753 ms | 228 | 3280 k |
| Extreme ohne GTAO | 1172 ms (−33 %) | 152 | 2061 k |
| Extreme ohne Bloom | 1410 ms (−20 %) | 215 | 3281 k |
| Extreme ohne Wasserspiegelung | 1125 ms (−36 %) | 191 | 2441 k |
| Extreme mit 1024er statt 4096er Schatten | 1421 ms (−19 %) | 228 | 3282 k |
| Extreme mit grobem Gelände | 1538 ms (−12 %) | 228 | 2472 k |
| Extreme mit einfachen Palmen | 1272 ms (−27 %) | 228 | 2001 k |
| Extreme mit Tiefenschärfe | 1881 ms (+7 %) | 350 | 5338 k |

Die Dreiecke zählen alle Durchgänge zusammen: Bild, Schatten, GTAO-Normalen und die Spiegelung im Wasser. Allein in der Szene sind es im Extreme-Profil etwa 830 k.

## Was am meisten bringt (eigene Einschätzung aus den Vergleichsbildern)
1. **Physikalischer Himmel mit IBL aus demselben Himmel.** Licht, Schatten und Ferne passen farblich zusammen. Das bringt den größten Sprung und kostet fast nichts, denn der Himmel wird einmal beim Start gerechnet.
2. **Wasserspiegelung.** Felsen, Palmen und die Kasbah spiegeln sich im See, das macht die Oase lebendig. Ist aber teuer, weil die Szene ein zweites Mal gezeichnet wird.
3. **Prozedurale Normalkarten (Sandrippel, Putz, Fels).** Nah am Boden wirkt die Oberfläche fein, ohne mehr Dreiecke. Kostet fast nichts.
4. **Gestaffelte Ketten mit Dunst.** Gibt die Tiefe im Panorama, bei wenigen Dreiecken.
5. **GTAO.** Dunkelt Kontaktstellen ab (Palmen am Boden, Hausecken, Fahrer auf dem Sand). Gut sichtbar, aber der teuerste Nachbearbeitungs-Schritt.
6. Bloom und Farbkorrektur sind bewusst dezent. Ohne sie sieht es etwas flacher aus, der Unterschied ist aber klein.

## Was viel Leistung kostet
Wasserspiegelung, GTAO, detaillierte Palmen in großer Zahl, 4096er Schatten. Tiefenschärfe kostet wenig zusätzlich, rendert aber die Tiefe ein weiteres Mal.

## Voraussichtlich geeignet für die großen mobilen Karten
- **Ja, fast ohne Kosten:**
  - Himmel-Shader mit daraus erzeugter Umgebungskarte (einmal beim Start);
  - prozedurale Normal- und Rauheitskarten für Sand, Schnee, Fels und Putz;
  - großräumige Windmuster im Gelände-Shader;
  - Wind in der Vegetation per Vertex-Shader;
  - Board- und Fußspuren als Rinnen-Shader;
  - ACES Tone Mapping;
  - Vignette per CSS.
- **Ja, mit Vorsicht:**
  - Wasser als Physical-Material mit Klarlack und Umgebungsreflexion (das Optimized-Wasser) statt echter Spiegelung;
  - Sandpartikel mit begrenzter Anzahl;
  - Wolken-Sprites mit Licht und Schatten;
  - Palmen in einer mittleren Detailstufe.
- **Eher nicht:** GTAO, echte Wasserspiegelung, 4096er Schatten, MSAA im HalfFloat-Ziel, Bloom. Auf schwachen Geräten kosten sie zu viel. Möglich wären sie höchstens als „Hoch“-Grafikstufe für starke Tablets – dafür müsste man auf echter Hardware messen.

## Bekannte Grenzen der Demo
- GTAO verwendet für die Palmen die unbewegte Form (der Wind fehlt im Normalen-Durchgang). Bei leichtem Wind ist das kaum sichtbar.
- Die Fahrt ist eine feste Linie in Schleife, keine Steuerung.
- Die Felsformationen sind gestapelte Schichtringe; aus der Nähe wirken die Kanten gezackt.
- Die Kasbah ist aus Quadern gebaut (Low-Poly-Stil), ohne Innenräume.
- Die Framezeiten oben stammen aus einem Software-Renderer. Echte Werte braucht ein Test auf dem Zielgerät.
