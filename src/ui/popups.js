import * as THREE from 'three';

// Kurze Text-Einblendungen an einer Stelle in der Welt ("+30 ×2", "+1 Münze" …)
export function createPopups(container, camera) {
  const v = new THREE.Vector3();
  return {
    show(x, z, html, cls = '') {
      v.set(x, 2.5, z).project(camera);
      if (v.z > 1) return;
      const el = document.createElement('div');
      el.className = `popup ${cls}`;
      el.innerHTML = html;
      el.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
      el.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
      container.appendChild(el);
      setTimeout(() => el.remove(), 1200);
    },
  };
}
