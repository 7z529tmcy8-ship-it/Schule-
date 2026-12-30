// Grafik-Extras: Himmelslicht (Umgebungskarte aus dem echten Himmel), Bewegungsunschärfe, Sand in der Luft,
// Scheinwerferkegel und Spiegelsee. Alles mit Rücksicht auf Tablets: teure Teile nur in den höheren Grafikstufen.
import * as THREE from 'three';
import { Reflector } from 'three/addons/Reflector.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// ---------- Himmelslicht: der Himmel wird in eine Umgebungskarte gerendert (wie ein HDRI, nur aus unserem eigenen Himmel).
// Dadurch kommt das Licht wirklich aus dem Himmel: oben blau, am Horizont hell, Richtung Sonne warm, von unten Sandreflex.
export function createSkyEnv(renderer, scene, sky, groundColor = 0xd8a060, I = 0.6, hemiK = 0.7) {
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), sky.mesh.material); dome.frustumCulled = false; es.add(dome);
  const gm = new THREE.MeshBasicMaterial({ color: groundColor, side: THREE.DoubleSide }), base = new THREE.Color(groundColor);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(600, 24), gm); ground.rotation.x = -Math.PI / 2; ground.position.y = -8; es.add(ground);
  let rt = null, ver = -1, wait = 0, on = false;
  const bake = () => {
    gm.color.copy(base).multiplyScalar((0.18 + 0.5 * clamp(sky.cur.sunK)) * I);   // Bodenreflex hängt von der Sonne ab
    const u = sky.mesh.material.uniforms.uEnvK; u.value = I; const n = pm.fromScene(es, 0.03, 0.5, 1000); u.value = 1;   // Stärke direkt in der Karte (gilt so auch für später geladene Materialien)
    rt?.dispose(); rt = n; scene.environment = rt.texture; ver = sky.cur.v;
  };
  return {
    /** an: Umgebungskarte benutzen (Halbkugel-Licht wird dafür schwächer) */
    set enabled(v) { on = v; sky.setHemiMul(v ? hemiK : 1); if (v) bake(); else { scene.environment = null; rt?.dispose(); rt = null; } },
    get enabled() { return on; },
    update(dt) { if (!on) return; wait -= dt; if (sky.cur.v !== ver && wait <= 0) { bake(); wait = 0.35; } },
  };
}

// ---------- Bewegungsunschärfe: das fertige Bild wird kopiert und zum Bildrand hin radial verwischt (Mitte bleibt scharf).
// Kostet nur etwas, wenn man schnell ist: bei kleiner Geschwindigkeit wird gar nichts kopiert.
export function createPost(renderer) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { tD: { value: null }, uK: { value: 0 }, uC: { value: new THREE.Vector2(0.5, 0.47) }, uAsp: { value: 1 } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tD; uniform float uK, uAsp; uniform vec2 uC; varying vec2 vUv;
      void main(){
        vec2 d = vUv - uC; float r = length(d * vec2(uAsp, 1.0));
        float k = uK * smoothstep(0.14, 0.8, r);
        vec3 c = texture2D(tD, vUv).rgb; float ws = 1.0;
        for (int i = 1; i < 9; i++) { float t = float(i) / 8.0, w = 1.0 - t * 0.55; c += texture2D(tD, vUv - d * k * t).rgb * w; ws += w; }
        gl_FragColor = vec4(c / ws, 1.0);
      }`,
  });
  const qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; qs.add(q);
  const sz = new THREE.Vector2(), o = new THREE.Vector2(); let tex = null, on = false;
  const fit = () => {
    renderer.getDrawingBufferSize(sz); if (tex && tex.image.width === sz.x && tex.image.height === sz.y) return;
    tex?.dispose(); tex = new THREE.FramebufferTexture(sz.x, sz.y); tex.minFilter = tex.magFilter = THREE.LinearFilter; mat.uniforms.tD.value = tex;
    mat.uniforms.uAsp.value = sz.x / Math.max(1, sz.y);
  };
  return {
    set enabled(v) { on = v; if (!v) { tex?.dispose(); tex = null; } },
    get enabled() { return on; },
    resize() { if (tex) fit(); },
    /** vor dem Zeichnen der Szene */
    begin() { renderer.clear(); },
    /** k = Stärke der Unschärfe (0 = aus) */
    end(k) {
      if (!on || k < 0.002) return;
      fit(); renderer.copyFramebufferToTexture(o, tex); mat.uniforms.uK.value = k; renderer.render(qs, qc);
    },
  };
}
/** Unschärfe aus der Geschwindigkeit (m/s): ab etwa 55 km/h langsam an, ab 145 km/h voll */
export const blurFor = (speed, air = false) => 0.075 * clamp((speed - 15) / 25) ** 1.3 * (air ? 1.15 : 1);

// ---------- Sand in der Luft: feine Körner um die Kamera, vom Wind getragen. Rechnet komplett auf der Grafikkarte.
// Gegen die Sonne leuchten sie auf (Vorwärtsstreuung), sonst kaum sichtbar.
export function createDust(scene, N = 520, B = 70) {
  const seed = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(seed, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uC: { value: new THREE.Color(0xe9c48f) }, uK: { value: 1 }, uScale: { value: 1 }, uB: { value: B }, uWind: { value: new THREE.Vector2(5.5, 1.2) } },
    vertexShader: `attribute vec4 aS; uniform float uT, uScale, uB; uniform vec3 uCam; uniform vec2 uWind; varying float vA; varying vec3 vD;
      void main(){
        vec3 p = aS.xyz * uB; p.xz += uWind * uT * (0.6 + aS.w * 0.8); p.y = aS.y * 14.0 + sin(uT * (0.7 + aS.w) + aS.x * 30.0) * 0.8;
        p.x += sin(uT * 1.3 + aS.z * 40.0) * 0.6;
        vec3 o = uCam - vec3(uB * 0.5, 4.0, uB * 0.5); p.xz = mod(p.xz - o.xz, uB) + o.xz; p.y += o.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z;
        vD = normalize(p - uCam);
        vA = smoothstep(0.8, 3.0, d) * (1.0 - smoothstep(uB * 0.3, uB * 0.5, d)) * (0.55 + 0.45 * sin(uT * 0.4 + p.x * 0.05 + p.z * 0.03));
        gl_PointSize = clamp((1.0 + aS.w * 1.4) * uScale * 100.0 / d, 1.0, 6.0 * uScale); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uC, uSun; uniform float uK; varying float vA; varying vec3 vD;
      void main(){ vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if (r > 0.25) discard;
        float fw = pow(max(dot(vD, uSun), 0.0), 5.0);
        gl_FragColor = vec4(uC * (0.8 + 1.8 * fw), (1.0 - r * 4.0) * vA * uK * (0.16 + 0.5 * fw)); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  return {
    mat, pts,
    update(dt, cam, sunDir, k) { mat.uniforms.uT.value += dt; mat.uniforms.uCam.value.copy(cam); mat.uniforms.uSun.value.copy(sunDir); mat.uniforms.uK.value = k; },
  };
}

// ---------- Scheinwerfer: echtes Spotlicht (nur abends und nachts an; beim Wechsel der Tageszeit werden die Shader einmal neu übersetzt)
// und ein sichtbarer Lichtkegel, der zum Ende hin ausläuft und am Rand weich wird.
export function createHeadlight(scene) {
  const spot = new THREE.SpotLight(0xfff1d6, 0, 55, 0.42, 0.55, 1.4); spot.castShadow = false; scene.add(spot, spot.target);
  const L = 18, cg = new THREE.CylinderGeometry(0.05, 3.1, L, 28, 1, true); cg.translate(0, -L / 2, 0); cg.rotateX(Math.PI / 2);
  const bm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uK: { value: 0 }, uC: { value: new THREE.Color(0xffe9c4) }, uL: { value: L }, uT: { value: 0 } },
    vertexShader: `uniform float uL; varying float vT; varying vec3 vN; varying vec3 vW; varying vec3 vP;
      void main(){ vT = -position.z / uL; vP = position; vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: `uniform float uK, uT; uniform vec3 uC; varying float vT; varying vec3 vN; varying vec3 vW; varying vec3 vP;
      void main(){
        float e = abs(dot(normalize(vN), normalize(cameraPosition - vW)));      // Mitte des Kegels dichter, Rand weich
        float dust = 0.75 + 0.25 * sin(vP.z * 1.7 + uT * 2.0 + vP.x * 3.0) * sin(vP.z * 0.6 - uT * 1.3);
        float a = uK * pow(e, 1.6) * pow(1.0 - vT, 1.5) * smoothstep(0.0, 0.06, vT) * dust * 0.16;
        gl_FragColor = vec4(uC * a, a); }`,
  });
  const beam = new THREE.Mesh(cg, bm); beam.frustumCulled = false; beam.renderOrder = 3; beam.visible = false; scene.add(beam);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 14), new THREE.MeshBasicMaterial({ color: 0xfff6e0 })); lens.visible = false; scene.add(lens);
  const tq = new THREE.Quaternion(), FW = new THREE.Vector3(0, 0, -1), tv = new THREE.Vector3();
  return {
    spot,
    /** pos/dir = Lampe in Weltkoordinaten; k = Stärke (0 = Tag); showBeam = Kegel zeichnen (Verfolgerkamera) */
    update(dt, pos, dir, k, showBeam) {
      spot.intensity = k * 140; spot.visible = k > 0.02;   // tagsüber ganz aus: spart die Lichtberechnung in jedem Bildpunkt
      spot.position.copy(pos); spot.target.position.copy(pos).addScaledVector(dir, 12); spot.target.updateMatrixWorld();
      beam.visible = lens.visible = showBeam && k > 0.02;
      if (beam.visible) {
        tq.setFromUnitVectors(FW, tv.copy(dir).normalize()); beam.position.copy(pos); beam.quaternion.copy(tq);
        lens.position.copy(pos).addScaledVector(dir, 0.01); lens.quaternion.copy(tq).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
        bm.uniforms.uK.value = k; bm.uniforms.uT.value += dt;
      }
    },
  };
}

// ---------- Spiegelsee: echte Spiegelung (Szene wird gespiegelt gerendert), mit Wellen verzerrt, Fresnel (flach = mehr Spiegel),
// Wasserfarbe nach Tiefe, Sonnenglitzern und durchsichtigem Ufer. Nur in der Nähe aktiv.
export function createMirrorLake(R, wn, opt = {}) {
  const shader = {
    name: 'Spiegelsee',
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tN: { value: wn }, uT: { value: 0 }, uR: { value: R },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(0xfff0d0) }, uLight: { value: 1 },
    }]),
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; varying float vR; uniform float uR;
      #include <fog_pars_vertex>
      void main(){ vUv = textureMatrix * vec4(position, 1.0); vR = length(position.xy) / uR; vW = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mvPosition = viewMatrix * vec4(vW, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D tDiffuse, tN; uniform float uT, uLight; uniform vec3 uSun, uSunC; varying vec4 vUv; varying vec3 vW; varying float vR;
      #include <fog_pars_fragment>
      void main(){
        vec3 n1 = texture2D(tN, vW.xz / 11.0 + vec2(uT * 0.018, uT * 0.011)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(tN, vW.xz / 29.0 - vec2(uT * 0.009, -uT * 0.014)).xyz * 2.0 - 1.0;
        vec2 w = (n1.xy + n2.xy) * 0.5;
        vec4 uv = vUv; uv.xy += w * 0.035 * uv.w;
        vec3 refl = texture2DProj(tDiffuse, uv).rgb;
        vec3 N = normalize(vec3(w.x * 0.22, 1.0, w.y * 0.22)), V = normalize(cameraPosition - vW);
        float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 deep = vec3(0.012, 0.13, 0.14), mid = vec3(0.03, 0.36, 0.33), shal = vec3(0.24, 0.62, 0.52);
        vec3 body = mix(mix(deep, mid, smoothstep(0.35, 0.78, vR)), shal, smoothstep(0.8, 1.0, vR)) * uLight;
        vec3 c = mix(body, refl, clamp(fr * 0.85 + 0.18, 0.0, 0.92));
        vec3 H = normalize(V + uSun); c += uSunC * pow(max(dot(N, H), 0.0), 320.0) * 1.4 * uLight;
        gl_FragColor = vec4(c, mix(0.95, 0.25, smoothstep(0.84, 1.0, vR)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  };
  const g = new THREE.RingGeometry(0, R, 64, 12);
  const m = new Reflector(g, { shader, textureWidth: opt.size ?? 768, textureHeight: opt.size ?? 768, clipBias: 0.02, multisample: 0 });
  m.material.transparent = true; m.material.depthWrite = false; m.material.fog = true;
  // Spiegelbild nur jedes zweite Bild neu zeichnen (halbe Kosten, der Unterschied ist bei Wellen kaum zu sehen)
  const draw = m.onBeforeRender; let f = 0; m.onBeforeRender = (...a) => { if ((f++ & 1) === 0) draw(...a); };
  return m;
}
