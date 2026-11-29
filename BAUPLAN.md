# Bauplan: „Blockjagd“ – ein Verfolgungsjagd-Spiel im Stil von Smashy Road

> **Arbeitstitel:** Blockjagd (kann jederzeit geändert werden)
> **Ziel:** ein Browser-Spiel (läuft auf iPad, Handy und PC, auch offline), das so funktioniert wie *Smashy Road: Wanted*. Name, Fahrzeuge, Figuren, Grafik und Sounds sind aber **eigene**.
> **Warum eigen?** Spielmechaniken wie „fliehe vor der Polizei, die immer stärker wird“ darf man nachbauen. Den Namen, die Grafiken, die Musik und die Fahrzeugdesigns des Originals nicht. Deshalb übernehmen wir das **Spielprinzip** und gestalten alles andere selbst.

---

## Inhalt

1. [So funktioniert Smashy Road (Recherche)](#1-so-funktioniert-smashy-road-recherche)
2. [Unser Spiel in einem Satz und die Kernschleife](#2-unser-spiel-in-einem-satz-und-die-kernschleife)
3. [Steuerung](#3-steuerung)
4. [Kamera und Grafikstil](#4-kamera-und-grafikstil)
5. [Die Welt: unendlich, aus Blöcken, zufällig](#5-die-welt-unendlich-aus-blöcken-zufällig)
6. [Fahrphysik](#6-fahrphysik)
7. [Kollisionen und Schaden](#7-kollisionen-und-schaden)
8. [Fahndungssystem (die Sterne)](#8-fahndungssystem-die-sterne)
9. [Künstliche Intelligenz der Verfolger](#9-künstliche-intelligenz-der-verfolger)
10. [Punkte und Münzen](#10-punkte-und-münzen)
11. [Fahrzeuge und Garage](#11-fahrzeuge-und-garage)
12. [Bildschirme und Bedienoberfläche](#12-bildschirme-und-bedienoberfläche)
13. [Sound](#13-sound)
14. [Speichern](#14-speichern)
15. [Technik und Dateistruktur](#15-technik-und-dateistruktur)
16. [Code-Skizzen der wichtigsten Systeme](#16-code-skizzen-der-wichtigsten-systeme)
17. [Fahrplan in Etappen](#17-fahrplan-in-etappen)
18. [Startwerte fürs Balancing](#18-startwerte-fürs-balancing)
19. [Testen](#19-testen)
20. [Risiken und Stolperfallen](#20-risiken-und-stolperfallen)
21. [Quellen](#21-quellen)

---

## 1. So funktioniert Smashy Road (Recherche)

*Smashy Road: Wanted* erschien 2015 für iOS und Android, entwickelt von Bearbit Studios. Später kamen *Smashy Road: Arena* und *Smashy Road: Wanted 2* dazu.

### Was die Quellen sagen

| Bereich | So ist es im Original | Quelle |
|---|---|---|
| **Ziel** | So lange wie möglich überleben und der Polizei entkommen | Common Sense Media, App Store |
| **Steuerung** | Linke Bildschirmhälfte tippen = nach links lenken, rechte = nach rechts. Gas gibt das Auto selbst. | Prima Games, 148Apps |
| **Fahndungsstufe** | Sterne oben auf dem Bildschirm zeigen, wie stark die Polizei jagt. Bis zu **6 Sterne**, ab hohen Stufen kommt die **Armee**. | Fandom-Wiki, Levelwinner |
| **Steigerung (laut einem Guide)** | 1 Stern: wenige Streifenwagen · 2: mehr Streifenwagen · 3: Polizei-Transporter und Straßensperren · 4: Militär-Jeeps, die dein Auto mit einem Treffer zerstören können · höher: Hubschrauber und Panzer | Levelwinner, Windows Central |
| **Punkte** | Die Punkte steigen langsam pro Sekunde. Zerstörte Polizeiautos bringen extra Punkte, und zwar deutlich mehr als bloßes Überleben. | Fandom-Wiki, Levelwinner |
| **Münzen** | Münzen liegen in der Welt (zum Beispiel auf dem Mittelstreifen) und müssen eingesammelt werden | Fandom-Wiki, Prima Games |
| **Fahrzeuge freischalten** | Mit Münzen schaltet man neue Fahrzeuge frei. In späteren Teilen gibt es ein Glücksrad mit den Stufen gewöhnlich, selten und legendär. Wanted 2 hat 90 Fahrzeuge. | App Store, TouchTapPlay |
| **Welt** | Zufällig erzeugte Karte, jede Runde anders. Gebiete wie Land, Stadt und Wüste (Arena: 8 Gebiete). | App Store, Windows Central |
| **Spätere Teile** | Wanted 2: offene Welt, 90 Fahrzeuge, 60 Figuren. Die Verfolgung steigert sich von Polizei über SWAT und Armee bis zu einer „intergalaktischen Polizei“. | App Store, TimesLIVE |

### Was ich nur aus Erinnerung weiß (nicht durch Quellen bestätigt)

- Die Grafik ist **blockig** (Voxel-Stil, wie aus kleinen Würfeln gebaut). Man sieht die Szene **schräg von oben**.
- Das Auto hat einen **Lebensbalken**. Ist er leer, explodiert das Auto, und die Runde ist vorbei.
- Fährt man ins **Wasser**, ist die Runde ebenfalls vorbei.
- Polizeiautos gehen kaputt, wenn sie gegen Gebäude, Bäume oder andere Polizeiautos krachen. So „besiegt“ man sie: Man lockt sie in Hindernisse.

### Was wir daraus lernen (der Spaß-Kern)

1. **Ein Finger reicht.** Durch die einfache Steuerung kann jeder sofort spielen.
2. **Ständige Steigerung.** Die Spannung steigt, weil es immer schlimmer wird.
3. **Chaos.** Viele Gegner krachen ineinander, und das ist lustig anzusehen.
4. **Kurze Runden** von 1 bis 5 Minuten, danach gleich „nochmal“.
5. **Sammeln.** Jede Runde bringt Münzen, und das nächste Auto ist immer in Reichweite.

---

## 2. Unser Spiel in einem Satz und die Kernschleife

**Blockjagd:** Du rast mit einem Klötzchen-Auto durch eine endlose Würfelwelt, lockst immer mehr Verfolger in Hindernisse und überlebst so lange wie möglich.

```
┌─────────────┐   ┌──────────────┐   ┌─────────────────┐   ┌──────────────┐
│ Auto wählen │ → │ Fahren,       │ → │ Auto zerstört   │ → │ Münzen für   │
│ (Garage)    │   │ fliehen,      │   │ → Punkte und    │   │ neue Autos   │
│             │   │ sammeln       │   │   Münzen        │   │ ausgeben     │
└─────────────┘   └──────────────┘   └─────────────────┘   └──────┬───────┘
       ▲                                                          │
       └──────────────────────────────────────────────────────────┘
```

**Innerhalb einer Runde:**
überleben → Hitze steigt → mehr und stärkere Verfolger → Verfolger crashen lassen → mehr Punkte und Münzen → noch mehr Hitze → …

---

## 3. Steuerung

| Gerät | Links | Rechts | Sonstiges |
|---|---|---|---|
| **Touch (iPad/Handy)** | linke Hälfte gedrückt halten | rechte Hälfte gedrückt halten | Beide Hälften gleichzeitig = bremsen bzw. rückwärts (eigene Ergänzung) |
| **Tastatur** | ← oder A | → oder D | ↓ oder S = bremsen, P = Pause |

- **Gas gibt das Auto immer selbst.** Der Spieler entscheidet nur die Richtung.
- **Das Lenken wird weich hochgefahren.** Der Lenkeinschlag steigt in etwa 0,15 s auf 100 % (statt sofort), damit es sich nicht zappelig anfühlt.
- **Multitouch:** Wir merken uns jeden Finger mit seiner `pointerId`, damit Loslassen und Neudrücken sauber funktioniert.

```js
// input.js – Idee
const held = new Map();                    // pointerId → 'L' | 'R'
canvas.addEventListener('pointerdown', e => {
  held.set(e.pointerId, e.clientX < innerWidth / 2 ? 'L' : 'R');
});
['pointerup', 'pointercancel'].forEach(t =>
  canvas.addEventListener(t, e => held.delete(e.pointerId)));
export function steerInput() {             // -1 … +1
  const v = [...held.values()];
  const l = v.includes('L') || keys.ArrowLeft, r = v.includes('R') || keys.ArrowRight;
  return (r ? 1 : 0) - (l ? 1 : 0);
}
```

---

## 4. Kamera und Grafikstil

### Kamera

- **Schräg von oben**, etwa 55° nach unten geneigt und um 45° gedreht (isometrisch wirkend).
- Perspektivische Kamera mit kleinem Sichtwinkel (FOV ≈ 30°) und großem Abstand. Das wirkt fast wie Iso, ist aber einfacher als eine orthografische Kamera.
- Die Kamera **folgt weich**: `cam.pos = lerp(cam.pos, ziel, 1 - exp(-5·dt))`.
- **Vorausschauen:** Das Ziel liegt etwas vor dem Auto, in Fahrtrichtung × Geschwindigkeit × 0,4 s. So sieht man, was kommt.
- **Zoom bei hoher Fahndung** ein wenig herausziehen (Stufe 5/6), damit man mehr Gegner sieht.
- **Wackeln (Screen Shake)** bei Crashs und Explosionen: Stärke abhängig vom Aufprall, klingt in 0,3 s ab.

### Grafikstil („Klötzchen-Welt“)

- **Alles besteht aus Quadern**: Autos, Häuser, Bäume, Kakteen, Zäune. Keine Texturen, nur Farben. Das spart Arbeit und läuft schnell.
- **Eigene Farbpalette** mit je 8–10 Farben pro Gebiet, zum Beispiel:
  - Stadt: Asphaltgrau, Ziegelrot, Glasblau
  - Wüste: Sandgelb, Kakteengrün, Felsbraun
  - Land: Wiesengrün, Holzbraun, Dachrot
  - Schnee: Weiß, Eisblau, Tannengrün
- **Licht:** eine Sonne mit Schatten plus ein weiches Himmelslicht. Der Schatten folgt der Kamera und ist nur so groß wie der sichtbare Bereich.
- **Fahrzeuge als Würfel-Bausätze:** Jedes Auto ist eine kleine Liste von Quadern (siehe Abschnitt 16.6). So kann man neue Autos ohne 3D-Programm bauen.

---

## 5. Die Welt: unendlich, aus Blöcken, zufällig

### Raster

- **Kachel** = 4 × 4 m. Jede Kachel hat einen Typ: Straße, Gras, Sand, Wasser, Gebäude, Baum, Fels, Zaun …
- **Chunk** = 16 × 16 Kacheln (64 × 64 m). Chunks werden **rund um den Spieler erzeugt** und hinter ihm wieder gelöscht.
  - Sichtbar: etwa 5 × 5 Chunks
  - Logik und Kollision: 3 × 3 Chunks

### Zufall, der trotzdem gleich bleibt (Seed)

- Jede Runde bekommt eine **Startzahl (Seed)**.
- Jeder Chunk wird aus `hash(seed, chunkX, chunkZ)` erzeugt.
- Kommt man an eine Stelle zurück, sieht sie **gleich** aus wie vorher.
- Mit demselben Seed lässt sich eine Runde nachspielen (gut zum Testen).

### Biome (Gebiete)

Die Gebiete werden mit **Rauschen** (Value-Noise, geringe Frequenz) gewählt. Dadurch gibt es große zusammenhängende Gebiete mit weichen Übergängen.

| Biom | Hindernisse | Besonderheit |
|---|---|---|
| **Stadt** | Hochhäuser, Laternen, Hydranten, Bänke | viele Straßen im Raster, enge Gassen, ideal zum Crashen-Lassen |
| **Land** | Bäume, Scheunen, Heuballen, Zäune | Felder, wenige Straßen, Teiche (Wasser!) |
| **Wüste** | Kakteen, Felsen, Tankstellen | breite Flächen, Sand bremst etwas |
| **Schnee** (eigene Idee) | Tannen, Schneemänner, Hütten | Eis: weniger Grip, man rutscht |

### Erzeugen eines Chunks (Ablauf)

1. **Straßen:** In jedem Chunk gibt es mit Wahrscheinlichkeit p eine Straße in x- und z-Richtung. Sie liegen an festen Positionen pro Biom, damit sie an den Chunkgrenzen weitergehen.
   - Trick: Straßen hängen von `hash(seed, chunkX)` ab, nicht von `chunkZ`. Dann läuft eine Nord-Süd-Straße durch alle Chunks einer Spalte.
2. **Wasser:** Wo das Rauschen unter einem Schwellwert liegt, wird ein See angelegt, aber nie auf Straßen.
3. **Hindernisse:** Abseits der Straßen werden Gebäude und Bäume mit biomabhängiger Dichte gestreut. Gebäude bekommen eine zufällige Höhe.
4. **Münzen:** in Reihen auf Straßen (Mittelstreifen) und als Belohnung in engen Gassen.
5. **Startbereich:** Rund um den Startpunkt (Radius 3 Kacheln) wird alles freigehalten, damit man nicht sofort crasht.

### Darstellung schnell machen

- Gleiche Objekte (z. B. alle Bäume) als **InstancedMesh** zeichnen: ein Zeichenbefehl statt hunderte.
- Boden pro Chunk als **ein** zusammengefügtes Mesh.
- Zerstörbares (Zäune, Laternen, Hydranten) sind **leichte Objekte**: Sie fliegen weg, statt das Auto zu stoppen (siehe Abschnitt 7).

---

## 6. Fahrphysik

Wir bauen **keine echte Physik-Engine** ein. Wir nutzen eigene **Arcade-Physik** in 2D (x/z-Ebene). Die Höhe ist nur Optik, außer bei Explosionen und Wegfliegen. Das ist einfacher, schneller und lässt sich besser steuern.

### Zustand eines Fahrzeugs

```
pos (x, z)      Position
yaw             Blickrichtung (Winkel)
vel (x, z)      Geschwindigkeit als Vektor (darf von der Blickrichtung abweichen → Driften)
steer           aktueller Lenkeinschlag (−1 … +1, weich)
hp              Lebenspunkte
```

### Pro Physik-Schritt (60-mal pro Sekunde)

```
vorwärts  = (sin yaw, cos yaw)
speed     = vel · vorwärts                    // Tempo in Fahrtrichtung

1. Gas:      speed += accel · dt   (bis vMax)
2. Lenken:   yaw  += steer · turnRate · dt · lenkFaktor(speed)
             lenkFaktor = min(1, |speed| / 6)  // im Stand nicht drehen
3. Grip:     wunsch = vorwärts · speed
             vel    = lerp(vel, wunsch, 1 − exp(−grip · dt))
             // grip hoch = klebt auf der Straße, grip niedrig = driftet
4. Reibung:  vel *= (1 − drag · dt)   (Sand und Gras bremsen mehr)
5. Bewegen:  pos += vel · dt
```

- **Drift-Spuren:** Ist der Winkel zwischen `vel` und `vorwärts` größer als 15°, entstehen Reifenspuren und Rauch.
- **Untergrund:** Die Kachel unter dem Auto bestimmt `grip` und `drag`:
  - Straße: grip ×1,0
  - Gras: grip ×0,85, drag ×1,6
  - Eis: grip ×0,35

---

## 7. Kollisionen und Schaden

### Formen

- **Fahrzeuge** = Kreis (Radius ≈ halbe Breite). Lange Fahrzeuge wie Bus oder Panzer bekommen **zwei Kreise** hintereinander.
- **Statische Hindernisse** = achsenparallele Rechtecke (AABB) aus dem Kachel-Raster. Abgefragt werden nur die Kacheln rund ums Fahrzeug.
- **Leichte Objekte** (Zaun, Laterne, Kaktus, Hydrant): Sie bremsen das Auto nur um 10 %, fliegen davon und geben eventuell +Punkte.

### Fahrzeug gegen Hindernis

1. Kreis aus dem Rechteck **herausschieben** (nächsten Punkt auf dem Rechteck suchen, Normale n).
2. Aufprall-Tempo: `vn = vel · n` (nur der Anteil **in** die Wand zählt).
3. Abprallen: `vel −= (1 + bounce) · vn · n` mit bounce ≈ 0,3.
4. **Schaden** = `max(0, |vn| − 4) · schadensFaktor`.
   - Leichtes Streifen schadet nicht.
   - Frontal mit Vollgas schadet stark.

### Fahrzeug gegen Fahrzeug

- Kreise überlappen → beide entlang der Verbindungslinie auseinanderschieben.
- **Impuls nach Masse verteilen.** Der schwere Panzer schiebt den kleinen Streifenwagen weg, nicht umgekehrt.
- Schaden für **beide**, abhängig von der Relativgeschwindigkeit und der Masse des anderen:
  - Fahrzeug A bekommt `relTempo · masseB / (masseA + masseB) · k`.
- **Polizei gegen Polizei** zählt auch. So entsteht das Chaos, wenn mehrere Verfolger ineinander krachen.

### Zerstörung

- `hp ≤ 0` → **Explosion**: Partikel, Lichtblitz, Wackeln, Druckwelle.
  - Die Druckwelle schiebt Fahrzeuge im Radius 6 m weg und macht etwas Schaden. Es kann also **Kettenreaktionen** geben.
- Zerstörte Polizei bleibt 5 s als **brennendes Wrack** liegen. Das Wrack ist ein Hindernis, in das weitere Verfolger krachen können.
- Spieler zerstört → **Zeitlupe** für 1 s, dann der Game-Over-Bildschirm.
- **Wasser:** Fährt der Spieler ins Wasser, versinkt er mit Blubber-Effekt und die Runde endet. Polizei, die ins Wasser fährt, ist ebenfalls weg (zählt als zerstört).

---

## 8. Fahndungssystem (die Sterne)

Wir benutzen **Blaulicht-Symbole 🚨** statt Sternen. Das ist eigener Stil, die Funktion ist dieselbe.

### Hitze (Heat)

Im Hintergrund läuft ein Hitze-Wert, der nur steigt:

| Ereignis | Hitze |
|---|---|
| pro überlebter Sekunde | +1 |
| Polizeiauto zerstört | +8 |
| Straßensperre durchbrochen | +5 |
| Panzer oder Hubschrauber zerstört | +25 |

Die **Stufe** ergibt sich aus Schwellwerten:

| Stufe | Hitze ab | Wer jagt dich (eigene Fahrzeuge) | Max. gleichzeitig |
|---|---|---|---|
| 🚨 1 | 0 | **Streifenwagen** (normal schnell, wenig hp) | 3 |
| 🚨 2 | 30 | mehr Streifenwagen + **Abfangjäger** (schneller Sportwagen der Polizei) | 6 |
| 🚨 3 | 80 | **Gefangenen-Transporter** (schwer, rammt hart) + **Straßensperren** vor dir | 9 |
| 🚨 4 | 150 | **Gelände-Jeeps** (sehr stark beim Rammen, fast One-Hit) | 12 |
| 🚨 5 | 250 | **Hubschrauber** (fliegt über alles, Suchscheinwerfer, wirft Nagelbänder) | 14 + 1 Heli |
| 🚨 6 | 400 | **Panzer** (langsam, schießt Granaten mit rotem Warnkreis am Boden) | 16 + 2 Panzer |

- **Beim Aufstieg:** großes Banner „Fahndungsstufe 3!“, Sirenen-Sound und kurzes Zoom.
- **Kein Abkühlen** im Grundspiel: Die Hitze sinkt nie, wie beim Original laut Beschreibung. Später als Option möglich: ein „Versteck“ (z. B. eine Garage), das die Hitze senkt.

### Spawner (Gegner erscheinen lassen)

- Neue Verfolger erscheinen **außerhalb des Bildes**, auf einem Ring von 45–60 m um den Spieler.
- Bevorzugt erscheinen sie auf Straßenkacheln, nie im Wasser und nie in Gebäuden.
- **Bevorzugt vor dem Spieler oder seitlich** (60 %), damit sie nicht nur hinterherfahren.
- Verfolger, die weiter als 90 m entfernt sind, werden **gelöscht** (und später neu gespawnt).
- Neue Gegner kommen alle `max(0,6 s; 2,5 s − 0,3 s × Stufe)`, bis die Höchstzahl erreicht ist.
- **Straßensperren** (ab Stufe 3): 2–3 quergestellte Polizeiautos stehen 50 m voraus auf der Straße, in Fahrtrichtung des Spielers.

---

## 9. Künstliche Intelligenz der Verfolger

Jeder Verfolger fährt mit **derselben Fahrphysik** wie der Spieler. Die KI „drückt“ nur virtuell links oder rechts. Dadurch fahren die Verfolger fair und crashen glaubwürdig.

### Verhalten als einfacher Zustandsautomat

```
        ┌──────────┐  Spieler nah (< 12 m)  ┌──────────┐
        │ VERFOLGEN │ ─────────────────────→ │  RAMMEN  │
        └────┬─────┘ ←───────────────────── └──────────┘
             │       Spieler weg / vorbei
             │ steckt fest (> 1,5 s langsam)
             ▼
        ┌──────────┐  nach 1 s
        │ ZURÜCK-  │ ───────→ VERFOLGEN
        │ SETZEN   │
        └──────────┘
```

### Verfolgen mit Vorhersage

- Zielpunkt = `spieler.pos + spieler.vel · t`, mit `t = abstand / eigenesTempo`, begrenzt auf 1,2 s.
- Die Verfolger fahren also dorthin, **wo der Spieler gleich sein wird**. Das schneidet Kurven ab und wirkt schlau.
- **Unterschiedliche Persönlichkeit:** Jeder Verfolger hat einen kleinen **Versatz** (−4 … +4 m seitlich) und einen Vorhersage-Faktor (0,6–1,2). So fahren sie nicht alle in einer Linie und kreisen dich eher ein.

### Ausweichen mit Fühlern

- Drei **Fühler (Strahlen)** nach vorne: Mitte 10 m, links und rechts je 7 m unter ±25°.
- Trifft ein Fühler ein Gebäude, lenkt der Verfolger zur freien Seite.
- **Wichtig für den Spaß:** Die Fühler sind **absichtlich kurz und träge** (Reaktionszeit 0,2 s). Bei hohem Tempo erkennen die Verfolger Hindernisse zu spät und **crashen**. Genau das ist der Kern des Spiels: Man lockt sie in Häuser.

### Lenken

```js
const winkel = winkelDiff(fahrzeug.yaw, richtungZu(fahrzeug.pos, ziel));
fahrzeug.steerInput = clamp(winkel * 2.5 + ausweichen, -1, 1);
```

### Sonderfälle

| Gegner | Verhalten |
|---|---|
| **Hubschrauber** | Ignoriert Hindernisse und fliegt in 15 m Höhe hinter dem Spieler her. Alle 6 s wirft er ein **Nagelband** vor das Auto: Es nimmt Grip und macht Schaden. Kann nur durch Explosionen in der Nähe oder einen speziellen Wasserwerfer zerstört werden. |
| **Panzer** | Fährt langsam. Alle 4 s schießt er eine **Granate auf einem Bogen** dorthin, wo der Spieler gleich ist. Vorher erscheint 1,2 s lang ein **roter Kreis** am Boden, damit man ausweichen kann. Die Granate trifft auch Polizei! |
| **Straßensperre** | Steht still, bis der Spieler vorbei ist, und verfolgt ihn dann. |

---

## 10. Punkte und Münzen

### Punkte (für den Highscore)

| Was | Punkte |
|---|---|
| pro Sekunde überleben | +1 × Stufe |
| Polizeiauto zerstört | +10 × Stufe |
| Panzer/Heli zerstört | +100 |
| zerstörbares Objekt umgefahren | +1 |
| **Beinahe-Treffer** (Gegner crasht < 1 s nachdem er dich fast hatte) | +5 Bonus |
| **Kombo**: mehrere Zerstörungen innerhalb von 3 s | ×2, ×3, … |

### Münzen (zum Freischalten)

- **Liegen in der Welt:** Reihen auf Straßen und in engen Gassen. Riskante Stellen bringen mehr.
- **Magnet-Radius** 1,5 m, damit Einsammeln nicht frustriert.
- **Am Ende der Runde:** eingesammelte Münzen + Bonus (1 Münze pro 20 Punkte).
- Ziel fürs Balancing: In einer guten Runde von etwa 2 Minuten kommen etwa **60–100 Münzen** zusammen. Ein neues Auto kostet anfangs 100.

---

## 11. Fahrzeuge und Garage

### Werte jedes Fahrzeugs

| Wert | Bedeutung |
|---|---|
| `vMax` | Höchstgeschwindigkeit |
| `accel` | Beschleunigung |
| `turnRate` | wie schnell es lenkt |
| `grip` | wie stark es klebt (niedrig = driftet) |
| `mass` | Gewicht (wichtig beim Rammen) |
| `hp` | Lebenspunkte |
| `size` | Größe (groß = trifft mehr, kommt schlechter durch Gassen) |
| `special` | optionale Sonderfähigkeit |

### Startliste (eigene Fahrzeuge, 16 Stück)

| # | Name | Seltenheit | Eigenschaft |
|---|---|---|---|
| 1 | **Knubbel** (Kleinwagen) | Start | ausgewogen, das erste Auto |
| 2 | **Lieferflitzer** (Kastenwagen) | gewöhnlich | robust, langsam |
| 3 | **Pick-up** | gewöhnlich | guter Grip im Gelände |
| 4 | **Taxi** | gewöhnlich | +10 % Münzen |
| 5 | **Eiswagen** | gewöhnlich | spielt Melodie, Verfolger lassen sich leichter ablenken (−10 % Vorhersage) |
| 6 | **Rallye-Kiste** | selten | driftet stark, lenkt schnell |
| 7 | **Sportwagen** | selten | sehr schnell, wenig hp |
| 8 | **Traktor** | selten | langsam, riesige hp, schiebt alles weg |
| 9 | **Rettungswagen** | selten | heilt sich langsam selbst (+2 hp/s) |
| 10 | **Schulbus** | selten | sehr schwer, zwei Kollisionskreise |
| 11 | **Muscle-Car** | episch | Nitro: alle 10 s automatisch 1,5 s Turbo |
| 12 | **Monstertruck** | episch | überfährt Streifenwagen (sie gehen sofort kaputt) |
| 13 | **Feuerwehr** | episch | Wasserwerfer nach hinten schiebt Verfolger weg |
| 14 | **Polizeiauto (geklaut)** | episch | Verfolger zögern 1 s, bevor sie angreifen |
| 15 | **Mini-Panzer** | legendär | schießt automatisch alle 3 s nach vorne |
| 16 | **Hover-Ufo** | legendär | schwebt kurz über Wasser |

Später sind über 50 möglich, da jedes Auto nur eine Quader-Liste ist (Abschnitt 16.6).

### Freischalten: zwei Wege, beide fair

1. **Überraschungs-Kiste** für 100 Münzen. Darin ist ein zufälliges Fahrzeug:
   - gewöhnlich 60 %, selten 28 %, episch 10 %, legendär 2 %
   - **Doppelt erhalten?** Dann gibt es 50 Münzen zurück.
   - **Mitleids-Regel:** Spätestens jede 10. Kiste ist mindestens episch.
2. **Direkt kaufen** in der Garage, teurer, aber planbar:
   - gewöhnlich 250, selten 600, episch 1.500, legendär 4.000 Münzen

> Wichtig: **Nur Spielmünzen, kein Echtgeld, keine Werbung.** Glücks-Kisten können ähnlich wie Glücksspiel wirken. Deshalb gibt es den direkten Kauf als Alternative. Die Wahrscheinlichkeiten stehen offen im Spiel.

### Fortschritt neben den Autos (optional, ab Etappe 9)

- **Missionen:** z. B. „Zerstöre 5 Polizeiautos in einer Runde“ oder „Erreiche Stufe 4 mit dem Taxi“. Belohnung: Münzen.
- **Rekorde pro Fahrzeug:** bester Punktestand und längste Zeit.

---

## 12. Bildschirme und Bedienoberfläche

```
STARTBILDSCHIRM                      IM SPIEL (HUD)
┌──────────────────────────┐          ┌──────────────────────────────┐
│      B L O C K J A G D     │          │ 🚨🚨🚨○○○        1.240   🪙 37 │
│                          │          │ ▓▓▓▓▓▓▓▓░░  (Lebensbalken)    │
│   [ sich drehendes Auto ] │          │                              │
│     ◀   Knubbel   ▶       │          │        (Spielwelt)           │
│                          │          │                              │
│   [   ▶  LOSFAHREN   ]   │          │   ◀ links tippen  rechts ▶   │
│  Garage  Kiste  🪙 120   │          │                       ⏸      │
│  Bestwert: 3.410         │          └──────────────────────────────┘
└──────────────────────────┘

GAME OVER
┌──────────────────────────┐
│        ERWISCHT! 💥        │
│   Punkte      2.180  NEU! │
│   Zeit        2:14        │
│   Zerstört    23 🚓       │
│   Münzen      +84 🪙       │
│  [ Nochmal ]  [ Garage ]  │
└──────────────────────────┘
```

- **HUD als HTML über dem Canvas.** Das ist einfacher als im 3D-Bild und gestochen scharf.
- Beim ersten Start erscheint ein **Tutorial-Hinweis**: „Halte links oder rechts gedrückt“. Er verschwindet nach 3 s Fahren.
- **Pause** schaltet sich automatisch ein, wenn die App in den Hintergrund geht (`visibilitychange`).
- **Optionen:** Ton an/aus, Grafik niedrig/hoch (Schatten, Partikel), Bildschirmwackeln an/aus.

---

## 13. Sound

Alles wird **selbst mit der Web Audio API erzeugt**. So brauchen wir keine fremden Sounddateien und haben keine Lizenzprobleme.

| Sound | Wie erzeugt |
|---|---|
| **Motor** | Sägezahn-Oszillator plus Tiefpass. Die Tonhöhe folgt dem Tempo. |
| **Sirene** | Zwei Töne im Wechsel, lauter je näher der Verfolger. Höchstens 3 Sirenen gleichzeitig hörbar. |
| **Crash** | Kurzes Rauschen plus tiefer „Thump“-Ton, Lautstärke nach Aufprallstärke |
| **Explosion** | Längeres, tiefes Rauschen mit Hall |
| **Münze** | Zwei schnelle hohe Töne (Pling) |
| **Stufe hoch** | Aufsteigender Dreiklang plus Sirene |

**Wichtig für iPhone und iPad:** Ton darf erst nach dem ersten Tippen starten. Deshalb `AudioContext.resume()` im „Losfahren“-Knopf aufrufen.

---

## 14. Speichern

- `localStorage`-Schlüssel `blockjagd.v1`, gespeichert als JSON:

```json
{
  "coins": 120,
  "best": 3410,
  "owned": ["knubbel", "taxi"],
  "selected": "taxi",
  "boxesSincePity": 3,
  "stats": { "runs": 41, "copsDestroyed": 512, "timePlayed": 4820 },
  "settings": { "sound": true, "quality": "high", "shake": true },
  "records": { "taxi": { "best": 2100, "longest": 140 } }
}
```

- **Gespeichert wird** nach jeder Runde und nach jedem Kauf. Nie mitten in der Runde.
- **Versionsnummer** im Schlüssel. Beim Laden fehlende Felder mit Standardwerten auffüllen, damit alte Spielstände nicht kaputtgehen.
- Lesen und Schreiben immer in `try/catch`, denn im privaten Modus kann `localStorage` fehlen.

---

## 15. Technik und Dateistruktur

### Entscheidungen

| Frage | Entscheidung | Warum |
|---|---|---|
| Grafik | **Three.js** (Version fest, z. B. `three@0.160.0` vom CDN jsDelivr) | WebGL ist einfach zu nutzen, InstancedMesh ist schnell, und es gibt viel Doku |
| Physik | **eigene Arcade-Physik in 2D** | volle Kontrolle, schnell, kein zusätzlicher Code |
| Build-Werkzeug | **keins**: ES-Module direkt im Browser plus Import-Map | wie bei Chronothek, läuft direkt auf GitHub Pages |
| Offline | **Service Worker** cacht alle Dateien und die Three.js-Datei | spielbar ohne Internet, installierbar auf dem iPad |
| Takt | **fester Physik-Takt 60 Hz**, Zeichnen so oft wie möglich | gleiche Physik auf jedem Gerät |

### Dateistruktur

```
index.html            Canvas, HUD-HTML, Import-Map, startet src/main.js
style.css             HUD, Menüs, Banner
manifest.json         PWA (Name, Icons, Querformat bevorzugt)
sw.js                 Offline-Cache
icons/                App-Icons (selbst gezeichnet)
src/
  main.js             Start: lädt Spielstand, baut Szene, startet Schleife
  config.js           ALLE Zahlen fürs Balancing an einem Ort
  core/
    loop.js           fester Zeitschritt, Pause, Zeitlupe
    input.js          Touch und Tastatur → steerInput()
    rng.js            Zufall mit Seed (mulberry32) und hash(x, z)
    noise.js          2D-Value-Noise für Biome und Seen
    math.js           lerp, clamp, Winkel-Differenz, Vektoren
  world/
    tiles.js          Kacheltypen (fest, leicht, Wasser, Untergrund-Werte)
    biomes.js         Biom-Definitionen (Farben, Dichte, Objekte)
    chunkGen.js       erzeugt die Daten eines Chunks aus dem Seed
    chunkManager.js   lädt/entlädt Chunks um den Spieler, baut Meshes
    query.js          tileAt(x, z), raycast() für KI-Fühler
  entities/
    vehicle.js        Fahrzeug-Zustand und Fahrphysik-Schritt
    vehicleTypes.js   Werte aller Fahrzeuge (Spieler und Polizei)
    collision.js      Kreis gegen AABB, Kreis gegen Kreis, Schaden
    props.js          zerstörbare Kleinteile (Zäune, Laternen)
    coins.js          Münzen in der Welt und Einsammeln
  police/
    wanted.js         Hitze, Stufen, Banner-Ereignisse
    spawner.js        wann und wo neue Verfolger erscheinen
    ai.js             Verfolgen, Rammen, Zurücksetzen, Fühler
    heli.js           Hubschrauber-Logik
    tank.js           Panzer und Granaten
  fx/
    particles.js      Rauch, Funken, Trümmer, Feuer (Pool, InstancedMesh)
    skidmarks.js      Reifenspuren
    shake.js          Bildschirmwackeln
  render/
    scene.js          Renderer, Licht, Schatten, Nebel
    camera.js         Verfolger-Kamera mit Vorausschau und Zoom
    voxelModels.js    baut ein Mesh aus einer Quader-Liste
  audio/
    sfx.js            Web-Audio-Sounds (Motor, Sirene, Crash …)
  ui/
    hud.js            Punkte, Münzen, Blaulichter, Lebensbalken
    screens.js        Start, Garage, Kiste, Pause, Game Over, Optionen
  meta/
    save.js           Laden und Speichern mit Standardwerten
    garage.js         Besitz, Kauf, Kisten-Ziehung mit Mitleids-Regel
    missions.js       (später) Missionen
  game.js             verbindet alles: Runde starten, Update, Ende
```

### Ablauf eines Frames

```
requestAnimationFrame
  └─ loop: so viele 1/60-s-Schritte wie nötig (max 5)
       ├─ input.steerInput()
       ├─ player.update(dt)                 Fahrphysik
       ├─ police.forEach(ai.think, update)  KI und Fahrphysik
       ├─ collision.resolveAll()            Wände, Fahrzeuge, Kleinteile
       ├─ projectiles.update()              Granaten, Nagelbänder
       ├─ coins.collect(player)
       ├─ wanted.update(dt) → spawner.update(dt)
       ├─ chunkManager.update(player.pos)
       └─ game.checkEnd()
  └─ render: Meshes an Positionen setzen, camera.update, renderer.render
  └─ hud.update (nur wenn sich Werte ändern)
```

### Leistungsziele (iPad ab etwa 2018)

- **60 FPS** bei Stufe 6
- **Unter 150 Zeichenbefehle** (Draw Calls) pro Frame
- Pixel-Dichte begrenzen: `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`
- Bei „Grafik: niedrig“: Pixel-Dichte 1, keine Schatten, halb so viele Partikel
- **Kein Müll pro Frame:** Vektoren wiederverwenden, Partikel aus einem Vorrat (Pool) nehmen

---

## 16. Code-Skizzen der wichtigsten Systeme

> Das sind **Skizzen** zum Verstehen, kein fertiger Code. Beim Bauen gehen wir sie Schritt für Schritt durch.

### 16.1 Fester Zeitschritt (`core/loop.js`)

```js
const STEP = 1 / 60;
let acc = 0, last = performance.now(), timeScale = 1;

export function start(update, render) {
  function frame(now) {
    let dt = Math.min((now - last) / 1000, 0.1);   // nach Pause nicht explodieren
    last = now;
    acc += dt * timeScale;
    let steps = 0;
    while (acc >= STEP && steps++ < 5) { update(STEP); acc -= STEP; }
    render(acc / STEP);                              // Rest für weiche Darstellung
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
export const setTimeScale = s => (timeScale = s);    // Zeitlupe beim Tod
```

### 16.2 Zufall mit Seed (`core/rng.js`)

```js
export function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (seed, x, z) =>
  (Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ seed) >>> 0;
```

### 16.3 Fahrphysik (`entities/vehicle.js`)

```js
export function stepVehicle(v, t, dt, ground) {      // t = Fahrzeugtyp-Werte
  v.steer += (v.steerInput - v.steer) * Math.min(1, dt / 0.15);
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  let speed = v.vx * fx + v.vz * fz;

  speed = Math.min(t.vMax * ground.speedMul, speed + t.accel * dt);
  v.yaw += v.steer * t.turnRate * dt * Math.min(1, Math.abs(speed) / 6);

  const nfx = Math.sin(v.yaw), nfz = Math.cos(v.yaw);
  const g = 1 - Math.exp(-t.grip * ground.grip * dt);
  v.vx += (nfx * speed - v.vx) * g;
  v.vz += (nfz * speed - v.vz) * g;

  const d = 1 - t.drag * ground.drag * dt;
  v.vx *= d; v.vz *= d;
  v.x += v.vx * dt; v.z += v.vz * dt;
}
```

### 16.4 Kreis gegen Rechteck (`entities/collision.js`)

```js
export function circleVsBox(v, r, box, onHit) {
  const cx = clamp(v.x, box.minX, box.maxX), cz = clamp(v.z, box.minZ, box.maxZ);
  let dx = v.x - cx, dz = v.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;
  const d = Math.sqrt(d2) || 0.0001; dx /= d; dz /= d;   // Normale
  v.x += dx * (r - d); v.z += dz * (r - d);              // rausschieben
  const vn = v.vx * dx + v.vz * dz;
  if (vn < 0) {
    v.vx -= (1 + BOUNCE) * vn * dx; v.vz -= (1 + BOUNCE) * vn * dz;
    onHit(Math.max(0, -vn - 4));                         // Schaden
  }
}
```

### 16.5 KI-Denken (`police/ai.js`)

```js
export function think(cop, player, dt) {
  cop.thinkTimer -= dt;
  if (cop.thinkTimer > 0) return;               // nur alle 0,2 s → absichtlich träge
  cop.thinkTimer = 0.2;

  const dist = Math.hypot(player.x - cop.x, player.z - cop.z);
  const lead = Math.min(1.2, dist / Math.max(8, speedOf(cop))) * cop.leadFactor;
  const tx = player.x + player.vx * lead + cop.offsetX;
  const tz = player.z + player.vz * lead + cop.offsetZ;

  let steer = angleDiff(cop.yaw, Math.atan2(tx - cop.x, tz - cop.z)) * 2.5;
  steer += feelers(cop);                        // −1 … +1 vom Ausweichen
  cop.steerInput = clamp(steer, -1, 1);

  if (speedOf(cop) < 2) cop.stuck += 0.2; else cop.stuck = 0;
  if (cop.stuck > 1.5) cop.state = 'reverse';
}
```

### 16.6 Fahrzeug aus Quadern (`render/voxelModels.js`)

```js
// Jeder Eintrag: [x, y, z, breite, höhe, tiefe, farbe] in "Klötzchen" (1 = 0,25 m)
export const KNUBBEL = [
  [0, 1, 0, 6, 2, 10, 'body'],     // Unterteil
  [0, 3, -1, 5, 2, 5, 'body'],     // Kabine
  [0, 3, 1.6, 4.6, 1.6, 0.2, 'glass'], // Frontscheibe
  [-3, 0.5, 3, 1, 1.5, 2, 'tire'], [3, 0.5, 3, 1, 1.5, 2, 'tire'],
  [-3, 0.5, -3, 1, 1.5, 2, 'tire'], [3, 0.5, -3, 1, 1.5, 2, 'tire'],
  [-2, 2, 5, 1, 0.6, 0.2, 'light'], [2, 2, 5, 1, 0.6, 0.2, 'light'],
];
// buildModel(liste, palette) → ein zusammengefügtes Mesh (mergeGeometries)
```

### 16.7 Kisten-Ziehung mit Mitleids-Regel (`meta/garage.js`)

```js
const ODDS = [['common', .60], ['rare', .28], ['epic', .10], ['legendary', .02]];

export function openBox(save, rand = Math.random) {
  let tier;
  if (save.boxesSincePity >= 9) tier = rand() < .83 ? 'epic' : 'legendary';
  else { let r = rand(); tier = ODDS.find(([, p]) => (r -= p) < 0)?.[0] ?? 'common'; }
  save.boxesSincePity = (tier === 'epic' || tier === 'legendary') ? 0 : save.boxesSincePity + 1;

  const pool = VEHICLES.filter(v => v.tier === tier);
  const car = pool[Math.floor(rand() * pool.length)];
  const duplicate = save.owned.includes(car.id);
  if (duplicate) save.coins += 50; else save.owned.push(car.id);
  return { car, duplicate };
}
```

---

## 17. Fahrplan in Etappen

Jede Etappe ist **für sich spielbar** und wird erst abgehakt, wenn ihr Abnahmekriterium erfüllt ist. Danach wird committet. Erst eine Etappe fertig machen, dann die nächste anfangen.

| # | Etappe | Inhalt | Fertig, wenn … |
|---|---|---|---|
| **0** | Grundgerüst | index.html, Import-Map, Three.js-Szene, Boden, Licht, fester Zeitschritt, `config.js` | ein grauer Boden mit Würfel bei 60 FPS auf dem iPad läuft |
| **1** | Fahren | Knubbel aus Quadern, Fahrphysik, Touch- und Tastatursteuerung, Verfolger-Kamera | man auf leerer Fläche flüssig Kreise und Drifts fahren kann |
| **2** | Welt | Kacheln, Chunks, Seed, Stadt-Biom, Straßen, Gebäude, Bäume, Kollision mit Wänden, Schaden | man endlos fahren kann, gegen Häuser kracht und hp verliert |
| **3** | Erste Polizei | Streifenwagen, KI (Verfolgen, Fühler, Zurücksetzen), Fahrzeug-Kollision, Explosion, Game Over | 3 Streifenwagen jagen dich und **crashen glaubwürdig in Häuser** |
| **4** | Fahndung | Hitze, Stufen 1–4, Spawner, Abfangjäger, Transporter, Jeeps, Straßensperren, Stufen-Banner | die Jagd sich spürbar steigert und nach 2–3 Minuten sehr schwer wird |
| **5** | Punkte und HUD | Punkte, Kombos, Münzen in der Welt, HUD, Game-Over-Bildschirm, Bestwert, Speichern | eine komplette Runde mit Ergebnis und gespeichertem Rekord funktioniert |
| **6** | Garage | 16 Fahrzeuge mit Werten und Quader-Modellen, Startbildschirm mit drehendem Auto, Kiste, Direktkauf | man Münzen in neue Autos tauschen kann und sie sich unterschiedlich fahren |
| **7** | Mehr Welt | Biome Land, Wüste, Schnee, Wasser (Spieler versinkt), zerstörbare Kleinteile, Untergrund-Werte | die Welt abwechslungsreich ist und Übergänge natürlich wirken |
| **8** | Großkaliber | Stufen 5–6: Hubschrauber mit Nagelband, Panzer mit Warnkreis-Granaten, Kettenexplosionen | Stufe 6 chaotisch, aber fair wirkt (man stirbt nicht ohne Vorwarnung) |
| **9** | Sonderfähigkeiten | Nitro, Wasserwerfer, Selbstheilung, Panzer-Schuss, Ufo-Schweben, Missionen | jedes epische und legendäre Auto sich besonders anfühlt |
| **10** | Feinschliff | Sound, Partikel, Reifenspuren, Wackeln, Zeitlupe, Tutorial, Optionen, PWA, Icons, Leistungsoptimierung | das Spiel offline auf dem iPad installiert läuft und sich „fertig“ anfühlt |

**Grobe Größe:** Etappe 0–5 ergibt ein spielbares Grundspiel mit etwa 2.000–2.500 Zeilen Code. Bis Etappe 10 etwa das Doppelte.

---

## 18. Startwerte fürs Balancing

Alle Werte stehen in `src/config.js`, damit man sie an einer Stelle anpasst. Einheiten: Meter, Sekunden.

| Fahrzeug | vMax | accel | turnRate | grip | mass | hp | Radius |
|---|---|---|---|---|---|---|---|
| Knubbel (Spieler) | 22 | 18 | 3,2 | 6 | 1,0 | 100 | 1,0 |
| Sportwagen | 28 | 24 | 3,4 | 5 | 0,9 | 70 | 1,0 |
| Traktor | 15 | 10 | 2,4 | 8 | 2,5 | 220 | 1,3 |
| **Streifenwagen** | 21 | 17 | 2,8 | 5 | 1,0 | 30 | 1,0 |
| **Abfangjäger** | 25 | 22 | 3,0 | 5 | 0,9 | 25 | 1,0 |
| **Transporter** | 19 | 12 | 2,2 | 6 | 2,0 | 60 | 1,3 |
| **Gelände-Jeep** | 23 | 18 | 2,8 | 7 | 2,2 | 70 | 1,2 |
| **Panzer** | 10 | 6 | 1,4 | 9 | 6,0 | 300 | 1,8 |

**Faustregeln:**
- Die Polizei ist **etwas langsamer als der Spieler** (Streife 21 gegen 22). Nur der Abfangjäger ist schneller. So kann man entkommen, wird aber ständig eingeholt, wenn man bremst oder crasht.
- Der Spieler soll Stufe 3 nach etwa **1 Minute** erreichen und Stufe 6 nach etwa **3–4 Minuten**, wenn er gut spielt.
- **Schadensfaktor** Wand: 2,0 · Fahrzeug: 1,5 · Jeep rammt: ×3 · Granate: 60 im Radius 4 m

Diese Zahlen sind **erste Schätzungen**. Sie werden beim Testen angepasst, und das ist normal.

---

## 19. Testen

- **Automatische Tests mit Playwright** wie bei Chronothek:
  - Spiel starten
  - X Sekunden lenken simulieren
  - prüfen: keine Fehler in der Konsole, FPS-Messung, Spielstand gespeichert
- **Test-Haken** `window.__bj`: `seed` setzen, `heat` setzen (direkt Stufe 6 testen), `god` (unverwundbar), Zeitsprung.
- **Gleicher Seed = gleiche Welt.** Damit lassen sich Fehler zuverlässig nachstellen.
- **Testen auf dem echten iPad** nach jeder Etappe: Wie fühlt sich Touch an, ist es flüssig, wird es zu heiß?
- **Spaß-Test:** Jemand anderen spielen lassen, ohne etwas zu erklären. Wird die Steuerung sofort verstanden? Wie lange dauert die erste Runde?

---

## 20. Risiken und Stolperfallen

| Risiko | Gegenmittel |
|---|---|
| Polizei ist zu schlau → frustrierend | KI absichtlich träge (0,2 s Denkpause, kurze Fühler), Polizei leicht langsamer |
| Polizei ist zu dumm → langweilig | Vorhersage, seitlicher Versatz, Straßensperren vor dem Spieler |
| Ruckeln auf dem iPad | InstancedMesh, Chunks entladen, Pools, Grafik-Stufe „niedrig“ |
| Tunneln (Auto fliegt bei hohem Tempo durch dünne Wände) | Wände mindestens eine Kachel (4 m) dick, 60-Hz-Physik, bei Bedarf 2 Unterschritte |
| Verfolger bleiben stecken | Zustand „Zurücksetzen“, zu weit entfernte Verfolger löschen und neu spawnen |
| Ton startet nicht auf iOS | AudioContext erst beim ersten Tippen starten |
| Zu ähnlich zum Original | eigener Name, eigene Fahrzeuge, Blaulicht statt Sterne, eigene Farben und Sounds, eigene Extras (Schnee-Biom, Ufo, Mitleids-Regel) |
| Projekt wird zu groß | strikt nach Etappen. Etappe 5 ist schon ein fertiges, spielbares Spiel. |

---

## 21. Quellen

Für Abschnitt 1 recherchiert am 29.11.2026. Die meisten Angaben stammen aus **Fan-Guides und Store-Beschreibungen**, nicht vom Entwickler selbst. Details können also abweichen. Die Seiten selbst konnte ich nicht direkt öffnen, die Angaben stammen aus den Suchergebnissen.

- App Store: [Smashy Road: Wanted](https://apps.apple.com/app/1020119327) · [Smashy Road: Wanted 2](https://apps.apple.com/is/app/id1371501878?l=en-gb) · [Smashy Road: Arena](https://apps.apple.com/ky/app/id1073476012?l=en-gb)
- Smashy Road Fandom-Wiki: [Gameplay](https://smashy-road.fandom.com/wiki/Gameplay)
- Prima Games: [Smashy Road: Wanted Tips and Tricks](https://primagames.com/tips/smashy-road-wanted-tips-and-tricks)
- 148Apps: [Smashy Road guide](https://148apps.com/news/smashy-road-guide-tips-and-tricks-to-help-you-outwit-the-law)
- Levelwinner: [Ultimate Guide – 10 Tips](https://www.levelwinner.com/smashy-road-wanted-ultimate-guide-10-tips-tricks-cheats-for-all-occasions/)
- TouchTapPlay: [Cheats, Tips & Strategy Guide](https://www.touchtapplay.com/smashy-road-wanted-cheats-tips-strategy-guide/)
- Windows Central: [Outrun the police in Smashy Road: Wanted](https://www.windowscentral.com/smashy-road-wanted-windows-phone-game-review)
- Common Sense Media: [Smashy Road: Wanted – Review](https://www.commonsensemedia.org/app-reviews/smashy-road-wanted)
- TimesLIVE: [Smashy Road: Wanted 2, drive till you die](https://www.timeslive.co.za/news/gamers-live/2021-08-16-game-review-smashy-road-wanted-2-drive-till-you-die/)
- TV Tropes: [Smashy Road](https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/SmashyRoad)
