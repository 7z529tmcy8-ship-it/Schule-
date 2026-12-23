// Schnee-Effekte: Spray beim Carven und Landen, fallende Flocken, Speed-Linien.
import * as THREE from 'three';

const spriteMat = (size) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uScale: { value: 1 }, uColor: { value: new THREE.Color(0xffffff) } },
  vertexShader: `attribute float aLife; attribute float aSize; varying float vL; uniform float uScale;
    void main(){ vL = aLife; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = min(aSize * uScale * ${size.toFixed(1)} / -mv.z, 40.0 * uScale); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vL; uniform vec3 uColor; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c,c); if (d > 0.25) discard; gl_FragColor = vec4(uColor, (1.0 - d * 4.0) * vL); }`,
});

export function createSpray(scene, N = 700) {
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), size = new Float32Array(N), max = new Float32Array(N);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aLife', new THREE.BufferAttribute(life, 1)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = spriteMat(300), pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  let head = 0;
  return {
    mat,
    emit(x, y, z, vx, vy, vz, spread, n, sz = 1, lt = 0.9) {
      for (let k = 0; k < n; k++) {
        const i = head; head = (head + 1) % N;
        pos[i * 3] = x + (Math.random() - 0.5) * 0.4; pos[i * 3 + 1] = y + Math.random() * 0.2; pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
        vel[i * 3] = vx + (Math.random() - 0.5) * spread; vel[i * 3 + 1] = vy + Math.random() * spread * 0.7; vel[i * 3 + 2] = vz + (Math.random() - 0.5) * spread;
        max[i] = lt * (0.6 + Math.random() * 0.6); life[i] = 1; size[i] = sz * (0.5 + Math.random());
        life[i] = max[i];
      }
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt; const k = Math.exp(-2.4 * dt);
        vel[i * 3] *= k; vel[i * 3 + 2] *= k; vel[i * 3 + 1] = vel[i * 3 + 1] * k - 6 * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        size[i] += dt * 1.6;
      }
      // aLife als Deckkraft 0..1
      const a = g.attributes.aLife; for (let i = 0; i < N; i++) a.array[i] = Math.max(0, life[i] / (max[i] || 1)) * 0.6;
      g.attributes.position.needsUpdate = true; a.needsUpdate = true; g.attributes.aSize.needsUpdate = true;
    },
  };
}

export function createFlakes(scene, N = 1400) {
  const B = 70, H = 36, pos = new Float32Array(N * 3), life = new Float32Array(N).fill(0.8), size = new Float32Array(N), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = Math.random() * B; pos[i * 3 + 1] = Math.random() * H; pos[i * 3 + 2] = Math.random() * B; size[i] = 0.25 + Math.random() * 0.35; seed[i] = Math.random() * 100; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aLife', new THREE.BufferAttribute(life, 1)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = spriteMat(300), pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  const w = [0, 0, 0]; let t = 0;
  return {
    mat,
    update(dt, cam) {
      t += dt;
      for (let i = 0; i < N; i++) {
        let x = pos[i * 3] + (Math.sin(t * 0.7 + seed[i]) * 0.6 + 1.2) * dt, y = pos[i * 3 + 1] - (1.1 + size[i]) * dt, z = pos[i * 3 + 2] + Math.cos(t * 0.5 + seed[i]) * 0.4 * dt;
        const ox = cam.x - B / 2, oy = cam.y - H / 2, oz = cam.z - B / 2;
        x = ox + ((((x - ox) % B) + B) % B); y = oy + ((((y - oy) % H) + H) % H); z = oz + ((((z - oz) % B) + B) % B);
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      }
      g.attributes.position.needsUpdate = true;
    },
  };
}

/** Speed-Linien und Rand-Abdunklung als 2D-Ebene über dem Bild */
export function createSpeedLines(canvas) {
  const ctx = canvas.getContext('2d'), L = Array.from({ length: 46 }, () => ({ a: Math.random() * Math.PI * 2, r: Math.random(), s: 0.5 + Math.random() }));
  return {
    draw(dt, speed, flash) {
      const W = canvas.width = canvas.clientWidth * 0.5, H = canvas.height = canvas.clientHeight * 0.5;
      ctx.clearRect(0, 0, W, H);
      const k = Math.max(0, Math.min(1, (speed - 19) / 22));
      if (k > 0) {
        const cx = W / 2, cy = H * 0.46, R = Math.hypot(W, H) / 2;
        ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
        for (const l of L) {
          l.r += dt * l.s * (1.2 + k * 2.4); if (l.r > 1) { l.r = 0.25 + Math.random() * 0.2; l.a = Math.random() * Math.PI * 2; }
          const r0 = R * (0.35 + l.r * 0.7), r1 = r0 + R * (0.05 + k * 0.16) * l.s;
          ctx.globalAlpha = k * 0.35 * l.r; ctx.lineWidth = 1 + l.s * 1.2;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(l.a) * r0, cy + Math.sin(l.a) * r0 * 0.8); ctx.lineTo(cx + Math.cos(l.a) * r1, cy + Math.sin(l.a) * r1 * 0.8); ctx.stroke();
        }
      }
      if (flash > 0) { ctx.globalAlpha = Math.min(1, flash); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); }
      ctx.globalAlpha = 1;
    },
  };
}

/** Vom Wind über die Oberfläche geblasener Schnee: flache Schlieren knapp über dem Boden rund um die Kamera */
export function createDrift(scene, heightAt, N = 220, opt = {}) {
  const wind = opt.wind ?? 1, alpha = opt.alpha ?? 1, lift = opt.lift ?? 0.25;
  const B = 60, pos = new Float32Array(N * 3), life = new Float32Array(N), size = new Float32Array(N), ph = new Float32Array(N), sp = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = Math.random() * B; pos[i * 3 + 2] = Math.random() * B; ph[i] = Math.random() * 6.28; sp[i] = 3 + Math.random() * 4; size[i] = 0.35 + Math.random() * 0.5; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aLife', new THREE.BufferAttribute(life, 1)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = spriteMat(300), pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  if (opt.color != null) mat.uniforms.uColor.value.set(opt.color);
  let t = 0, k = 0;
  return {
    mat,
    update(dt, cam) {
      t += dt; k = (k + 1) % 2;
      for (let i = k; i < N; i += 2) {   // jedes zweite Bild die Hälfte: spart Rechenzeit
        let x = pos[i * 3] + sp[i] * dt * 2 * wind, z = pos[i * 3 + 2] + Math.sin(t * 0.8 + ph[i]) * dt * 2;
        const ox = cam.x - B / 2, oz = cam.z - B / 2;
        if (x - ox > B || x < ox || z < oz || z - oz > B) { x = ox + ((((x - ox) % B) + B) % B); z = oz + ((((z - oz) % B) + B) % B); }
        pos[i * 3] = x; pos[i * 3 + 2] = z; pos[i * 3 + 1] = heightAt(x, z) + 0.12 + Math.abs(Math.sin(t * 2 + ph[i])) * lift;
        life[i] = (0.18 + 0.22 * Math.max(0, Math.sin(t * 0.6 + ph[i] * 3))) * alpha;
      }
      g.attributes.position.needsUpdate = true; g.attributes.aLife.needsUpdate = true;
    },
  };
}
