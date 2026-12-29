# El Silbón als Fahrer

- Im Menü unter **Fahrer**: „Standard“ (Voxel-Fahrer) oder „El Silbón“. Die Wahl wird im Browser gemerkt (`whiteout-rider`).
- Modell: `ski/assets/el-silbon.glb` (von einer anderen KI erstellt, vor dem Einbau geprüft: reines glTF 2.0 aus Blender,
  eine eingebettete PNG-Textur 1024×1024, keine externen Verweise, 6 827 Dreiecke, Mixamo-Skelett mit 52 Knochen, Sack als eigenes Objekt).
- Lader: `lib/GLTFLoader.js` aus three r160 (passend zu `lib/three.module.min.js`).
- `src/silbon.js` lädt die Datei einmal und gibt jeder Figur eine eigene Kopie. Die Haltung kommt unverändert aus
  `rider.js` (Sandboard, Surf, Kite) und `moto-rider.js` (Motorrad): dieselben Gelenkpunkte (Hüfte, Knie, Knöchel, Schulter,
  Ellbogen, Hand, Hals, Kopf). Die Knochen werden nur auf diese Punkte ausgerichtet, der Voxel-Körper wird ausgeblendet.
- Größe: auf die Beinlänge des Voxel-Fahrers skaliert, dadurch etwa 2 m groß (El Silbón ist in der Sage auffällig groß).
- Renngegner und Board-Werkstatt bleiben beim Voxel-Fahrer.
