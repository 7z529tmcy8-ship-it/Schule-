// Hintergrund-Rechner für Gelände-Stücke: hält den Hauptthread frei, damit schnelle Abfahrten nicht ruckeln.
import { computeChunk, computeFar, transferList } from './chunkgen.js';
self.onmessage = (e) => {
  const m = e.data;
  if (m.far) { const f = computeFar(); self.postMessage({ far: f }, [f.pos.buffer, f.col.buffer]); return; }
  const d = computeChunk(m.cx, m.cz); self.postMessage({ chunk: d }, transferList(d));
};
