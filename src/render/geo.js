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
