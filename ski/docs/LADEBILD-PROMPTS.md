# Ladebild WHITEOUT Sahara – Prompts für eine Bild-KI

> Stand: Die fertigen KI-Bilder (mit Logo im Bild) sind eingebaut. Das Spiel legt kein eigenes Logo mehr darüber. Auf schmaleren Bildschirmen wird das Bild ganz gezeigt und oben mit Himmelsblau aufgefüllt, damit nichts abgeschnitten wird.

Es gibt **zwei Bilder**. Das Spiel nimmt automatisch das passende:

| Datei | Wann | Format | Größe |
|---|---|---|---|
| `ski/assets/loading-quer.jpg` | iPad oder Handy quer | 16:9 | 2560 × 1440 px (mindestens 1920 × 1080) |
| `ski/assets/loading-hoch.jpg` | iPad oder Handy hoch | 9:16 | 1440 × 2560 px (mindestens 1080 × 1920) |

## Was das Spiel über das Bild legt
- Das Bild füllt den ganzen Bildschirm und wird dafür zugeschnitten.
  - Auf dem iPad (4:3 quer, 3:4 hoch) fallen links und rechts bzw. oben und unten Ränder weg.
  - **Darum muss alles Wichtige in der Mitte stehen.**
- **Logo „WHITEOUT · Up!Studios“** setzt das Spiel selbst als Schrift darauf. Quer steht es oben links, hoch oben mittig.
  **Das Bild soll keine Schrift enthalten.** Bild-KIs schreiben Wörter oft falsch.
- **Ladebalken und „Lädt …“** stehen unten in der Mitte, in Weiß und Orange.
  Das untere Achtel soll ruhig sein (Sand, kein wichtiges Detail).

Die Prompts sind auf Englisch, weil die meisten Bild-KIs damit genauer arbeiten. Darunter steht jeweils, was sie auf Deutsch bedeuten.

---

## Prompt 1 – Querformat (16:9)

```
Wide 16:9 video game key art, stylized low-poly 3D render, clean flat shading, soft global illumination.
A sandboarder in mid-air jump over a huge golden Sahara sand dune, seen from slightly below and to the side,
placed in the RIGHT third of the image. Blocky low-poly character: white helmet with dark goggles, rust-orange
scarf flying in the wind, light sand-colored jacket, dark navy pants, chunky boots, blue sandboard with an
orange stripe. A spray of fine sand trails behind the board, glowing in the sunlight.
Background: rolling sand dunes with sharp wind-carved crests, a red sandstone canyon with flat-topped mesas on
the left, a small mud-brick desert village with square towers and a green palm oasis far in the distance.
Warm late-afternoon light, sun low from the left, long soft shadows, deep blue sky fading to pale hazy horizon.
The LEFT upper third is calm open sky (space for a logo). The bottom eighth is smooth sand without details.
Important subject inside the central 4:3 area. No text, no letters, no logos, no watermark, no real brands,
no people's faces in detail, no snow.
```

Auf Deutsch: Ein Sandboarder springt rechts im Bild über eine Riesendüne. Links sieht man einen roten Canyon, weit hinten ein Lehmdorf und eine Oase. Es ist warmes Nachmittagslicht. Oben links bleibt freier Himmel für das Logo, unten ist ruhiger Sand.

---

## Prompt 2 – Hochformat (9:16)

```
Tall 9:16 vertical video game key art, stylized low-poly 3D render, clean flat shading, soft global illumination.
A sandboarder carving down the steep face of a giant golden Sahara sand dune, seen from behind and slightly
above, placed in the CENTER of the image at about 55 to 70 percent of the height. Blocky low-poly character:
white helmet with dark goggles, rust-orange scarf flying in the wind, light sand-colored jacket, dark navy pants,
chunky boots, blue sandboard with an orange stripe. A big curved fan of sand spray behind the board, backlit.
The dune ridge leads the eye down into a valley: red sandstone canyon walls, a small mud-brick village with
square towers and a palm oasis with blue water far below.
Warm late-afternoon light, sun low and slightly behind, long shadows, deep blue sky at the top fading to a warm
hazy horizon. The TOP quarter is calm open sky (space for a logo). The bottom eighth is smooth sand without
details. Important subject inside the central 3:4 area. No text, no letters, no logos, no watermark, no real
brands, no people's faces in detail, no snow.
```

Auf Deutsch: Der Fahrer fährt von hinten gesehen die steile Düne hinab, mittig im Bild und etwas unter der Mitte. Unten im Tal liegen Canyon, Dorf und Oase. Das obere Viertel ist freier Himmel für das Logo, unten ist ruhiger Sand.

---

## Falls die KI ein „Negativ-Prompt“-Feld hat
```
text, letters, words, logo, watermark, signature, snow, ice, skis, ski poles, realistic photo, blurry,
extra limbs, deformed hands, brand names, frame, border
```

## Tipps
- Bei Midjourney hängst du das Format an: ` --ar 16:9` bzw. ` --ar 9:16`. Bei anderen KIs stellst du das Format im Menü ein.
- Sieht der Fahrer zu echt aus, schreib dazu: `chunky blocky voxel-like proportions, like a stylized mobile game`.
- Das Bild ist als JPG mit 80–85 % Qualität am besten. Unter 400 KB lädt es schnell.
- Die fertigen Bilder einfach mit genau diesen Dateinamen in `ski/assets/` legen (oder mir schicken). Am Code muss nichts geändert werden.
- Bis dahin liegen dort Spielszenen als Übergang.
