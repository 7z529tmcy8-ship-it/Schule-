import * as THREE from 'three';

// Quader mit Vertex-Farbe. cx/cz = Mitte, y0 = Unterkante, Maße in Metern.
export function colorBox(cx, y0, cz, w, h, d, color) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(cx, y0 + h / 2, cz);
  paint(g, color);
  return g;
}

// Ganze Geometrie einfärben
export function paint(g, color) {
  const c = color instanceof THREE.Color ? color : new THREE.Color(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Sammelt flache Rechtecke (Boden) in einem einzigen Puffer – viel schneller als einzelne Meshes.
export function createQuadBuilder() {
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  return {
    quad(x0, z0, x1, z1, y, color) {
      c.set(color);
      const i = pos.length / 3;
      pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0);
      for (let k = 0; k < 4; k++) col.push(c.r, c.g, c.b);
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const n = new Float32Array(pos.length);
      for (let k = 1; k < n.length; k += 3) n[k] = 1;
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
      g.setIndex(idx);
      return g;
    },
  };
}

// Schneller Quader-Sammler: schreibt Ecken, Normalen und Farben direkt in Arrays
// (viel schneller als viele BoxGeometry-Objekte zu erzeugen und danach zu verschmelzen).
// Die Unterseite wird weggelassen, sie ist nie zu sehen.
const FACES = [
  // Normale, dann 4 Ecken als Faktoren (−0.5/+0.5) für x, y, z
  [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]],
  [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
  [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
];

export function createBoxBuilder() {
  const pos = [], nrm = [], col = [], idx = [];
  const c = new THREE.Color();
  let lastHex = -1;
  return {
    // cx/cz = Mitte, y0 = Unterkante; color = Hex-Zahl oder THREE.Color
    box(cx, y0, cz, w, h, d, color) {
      if (typeof color === 'number') { if (color !== lastHex) { c.setHex(color); lastHex = color; } }
      else { c.copy(color); lastHex = -1; }
      const x0 = cx - w / 2, z0 = cz - d / 2;
      for (const [n, corners] of FACES) {
        const base = pos.length / 3;
        for (const [fx, fy, fz] of corners) {
          pos.push(x0 + fx * w, y0 + fy * h, z0 + fz * d);
          nrm.push(n[0], n[1], n[2]);
          col.push(c.r, c.g, c.b);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    },
    // nur eine Seite eines Quaders (fi = Index in FACES: 0 +x, 1 −x, 2 oben, 3 +z, 4 −z) –
    // für flache Teile an Wänden (Fenster, Rahmen, Türen), deren übrige Seiten man nicht sieht
    face(cx, y0, cz, w, h, d, color, fi) {
      if (typeof color === 'number') { if (color !== lastHex) { c.setHex(color); lastHex = color; } } else { c.copy(color); lastHex = -1; }
      const x0 = cx - w / 2, z0 = cz - d / 2, [n, corners] = FACES[fi], base = pos.length / 3;
      for (const [fx, fy, fz] of corners) {
        pos.push(x0 + fx * w, y0 + fy * h, z0 + fz * d);
        nrm.push(n[0], n[1], n[2]);
        col.push(c.r, c.g, c.b);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    },
    // flaches Rechteck am Boden (nur Oberseite)
    quad(x0, z0, x1, z1, y, color) {
      if (typeof color === 'number') { if (color !== lastHex) { c.setHex(color); lastHex = color; } } else { c.copy(color); lastHex = -1; }
      const base = pos.length / 3;
      pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0);
      for (let k = 0; k < 4; k++) { nrm.push(0, 1, 0); col.push(c.r, c.g, c.b); }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    },
    get empty() { return pos.length === 0; },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      return g;
    },
  };
}
