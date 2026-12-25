// WHITEOUT Surf: coastal rides and kite mode, separate from the rest of the game.
import * as THREE from 'three';
import { WAVE_PRESETS } from '../src/wave.js';
import { SURF } from '../src/surf.js';
import { createCoastalSession } from '../src/ride.js';
import { createRider } from '../src/rider.js';
import { createSurfTouch } from './surf-touch.js';
import { createWaterView } from './water-view.js';
import { createCoastView } from './coast-view.js';
import { createCameraState, updateCameraState } from './camera-view.js';
import { createKiteView } from './kite-view.js';
import { createKiteInput } from './kite-input.js';
import { createGraphicsQuality } from './graphics-quality.js';

const $ = (id) => document.getElementById(id);
const query=new URLSearchParams(location.search),PRESET=query.get('welle'),PK=WAVE_PRESETS[PRESET]?PRESET:'standard',MENU=!WAVE_PRESETS[PRESET];
const SPORT=query.get('sport')==='kite'?'kite':'surf', KITEM=SPORT==='kite', STORM=PK==='monster';

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
let storedQuality='auto';try{storedQuality=localStorage.getItem('whiteout-surf-quality')||'auto';}catch{}
const quality=createGraphicsQuality(devicePixelRatio,storedQuality);
renderer.setPixelRatio(quality.state.ratio); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.outputColorSpace = THREE.SRGBColorSpace;
// Der Wasser-Shader zeichnet Kontaktabdunklung und Boardspur selbst; kein teurer Schattenpass.
renderer.shadowMap.enabled = false; renderer.info.autoReset = false;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.1, 2500);
const SKY_H = new THREE.Color(STORM?0x9caeb7:0xd9e6e9), SKY_Z = new THREE.Color(STORM?0x425d70:0x558db4);
scene.fog = new THREE.Fog(STORM?0xa0b2bd:0xbacfd6, 230, 1950);

// ---------- Himmel, Licht
const SUN = new THREE.Vector3(-0.65, 0.62, -0.43).normalize();
{ const g = new THREE.SphereGeometry(2000, 32, 16), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uH: { value: SKY_H }, uZ: { value: SKY_Z }, uS: { value: SUN }, uStorm:{value:STORM?1:0} },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 uH,uZ,uS; uniform float uStorm; varying vec3 vD;
      float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 d=normalize(vD);float h=max(d.y,0.);vec3 c=mix(uH,uZ,pow(h,.55));float s=max(dot(d,uS),0.);
      vec2 uv=d.xz/max(.17,h+.21)*2.1;
      float cloud=.68*n2(uv)+.32*n2(uv*2.7+vec2(7.5,2.1));
      float mask=smoothstep(.46-.09*uStorm,.74,cloud)*smoothstep(.02,.15,h);
      c=mix(c,mix(vec3(.84,.88,.90),vec3(.25,.32,.38),uStorm),mask*(.32+.36*uStorm));
      c+=vec3(1.,.88,.65)*(pow(s,630.)*1.6+pow(s,18.)*.23)*(1.-uStorm*.6);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` });
  const sky = new THREE.Mesh(g, m); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky); scene.userData.sky = sky; }
scene.add(new THREE.HemisphereLight(0xe4f3fa, 0x7d9690, STORM?1.55:1.65));
const sun = new THREE.DirectionalLight(0xfff1dc, STORM?2.45:2.7);
scene.add(sun, sun.target);

// ---------- Ride, bathymetry and the two-batch coast
const session=createCoastalSession({preset:PK,sport:SPORT,seed:7,holdMode:!KITEM}),F=session.F,C=session.coast;
let P=session.P;
const water=createWaterView(scene,F,SUN), coastView=createCoastView(scene,C);
const kiteView=KITEM?createKiteView(scene):null;

// ---------- Spritzwasser beim Carven
const spray = (() => {
  const N = STORM?1400:900, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N); let k = 0; pos.fill(-99);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const texels = new Uint8Array(16 * 16 * 4);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const k = (j * 16 + i) * 4, r = Math.hypot((i - 7.5) / 7.5, (j - 7.5) / 7.5);
    texels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - r * r) ** 2)], k);
  }
  const dot = new THREE.DataTexture(texels, 16, 16); dot.needsUpdate = true; dot.magFilter = THREE.LinearFilter; dot.minFilter = THREE.LinearFilter;
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, map: dot, size: 0.14, transparent: true, opacity: 0.88, depthWrite: false, alphaTest: .015 })); m.frustumCulled = false; scene.add(m);
  return {
    emit(x, y, z, vx, vy, vz, n) { for (let i = 0; i < n; i++) { const q = k++ % N; pos.set([x, y, z], q * 3); vel.set([vx + (Math.random() - 0.5) * 2, vy + Math.random() * 2, vz + (Math.random() - 0.5) * 2], q * 3); life[q] = 0.4 + Math.random() * 0.55; } },
    update(dt) { for (let q = 0; q < N; q++) { if (life[q] <= 0) { pos[q * 3 + 1] = -99; continue; } life[q] -= dt; vel[q * 3 + 1] -= 9.81 * dt; for (let a = 0; a < 3; a++) pos[q * 3 + a] += vel[q * 3 + a] * dt; } g.attributes.position.needsUpdate = true; },
  };
})();

// ---------- Fahrer, input and menu
let selectedSport=SPORT, input=null, inp=null, debugShown=false, menuDirty=true;
const inMenu=()=>$('menu').classList.contains('open');
const setDebug=(show)=>{debugShown=!!show;$('perf').hidden=!debugShown;$('menu-debug').checked=debugShown;
  if(debugShown)document.body.classList.add('debug-visible');else document.body.classList.remove('debug-visible');};
function setMenu(open){
  menuDirty=true;
  if(open){$('menu').classList.add('open');document.body.classList.add('menu-open');}
  else{$('menu').classList.remove('open');document.body.classList.remove('menu-open');}
  input?.reset?.();if(inp){inp.steer=inp.spinImp=inp.flipImp=inp.kiteEl=inp.kiteAz=0;inp.hold=inp.kiteBoost=false;}
  $('dots').innerHTML='';$('pause-btn').setAttribute('aria-expanded',String(open));
  (open?$('menu-close'):$('pause-btn')).focus?.({preventScroll:true});
}
const openMenu=()=>setMenu(true);
const rider=createRider(scene,KITEM?{kite:true}:{surf:true});rider.reset();
input=KITEM?createKiteInput(renderer.domElement):createSurfTouch(renderer.domElement);input.mode='board';
inp={steer:0,spinImp:0,flipImp:0,hold:false,kiteEl:0,kiteAz:0,kiteBoost:false};
{
  const list=$('menu-list'),sportButtons=[...document.querySelectorAll('[data-sport]')];
  const choose=(sport)=>{selectedSport=sport;for(const b of sportButtons)b.setAttribute('aria-pressed',String(b.dataset.sport===sport));
    $('help').textContent=sport==='kite'?'Touch: links Schirm lenken, rechts Board carven. Tastatur: Pfeile für den Kite, A/D fürs Board, W für Zugstoß. In der Luft wischen oder A/D zum Drehen.':'Linke Hälfte halten = Linkskurve, rechte Hälfte halten = Rechtskurve (dreht, solange du hältst). Loslassen = geradeaus. Start: gerade zur Küste, du wählst die Seite. In der Luft links/rechts halten zum Drehen. Tastatur: A/D oder Pfeile. Weißwasser bremst nur, danach die nächste Welle nehmen.';
    $('help').textContent+=' C: Kamera, H: Technikdaten, Esc: Pause.';
  };
  choose(SPORT);for(const b of sportButtons)b.addEventListener('click',()=>choose(b.dataset.sport));
  const select=(k)=>{location.search='?welle='+k+'&sport='+selectedSport;};
  for(const [k,W] of Object.entries(WAVE_PRESETS)){
    const b=document.createElement('button');b.type='button';b.className='wave-card'+(k==='monster'?' hot':'');
    b.innerHTML=`<b>${W.name}</b><span>${W.info}</span><i style="--h:${Math.round(W.A[0]*6+16)}px"></i>`;
    if(k===PK)b.setAttribute('aria-current','true');b.addEventListener('click',()=>select(k));list.append(b);
  }
  if(MENU){openMenu();$('menu-close').textContent='Standard starten';}
  $('pause-btn').addEventListener('click',openMenu);
  const resume=()=>{if(MENU||selectedSport!==SPORT)select(PK);else setMenu(false);};
  $('menu-close').addEventListener('click',resume);
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.repeat){if(inMenu())resume();else openMenu();}});
  $('graphics').value=quality.state.mode;
  $('graphics').addEventListener('change',()=>{renderer.setPixelRatio(quality.setMode($('graphics').value));menuDirty=true;try{localStorage.setItem('whiteout-surf-quality',quality.state.mode);}catch{}});
  $('menu-debug').addEventListener('change',()=>setDebug($('menu-debug').checked));
  setDebug(false);
}
$('wind').hidden=!KITEM;

// ---------- Landward camera, optional side view
// Standard: von hinten Richtung Küste (Wunsch); „Wellenfahrt“ aus dem Tal bleibt im Menü wählbar
const cam=createCameraState('hinten');
$('cam-toggle').textContent=KITEM?'Hinten':'Küstenblick';
function updateCamera(dt){
  updateCameraState(cam,P,F,dt,camera.aspect);
  camera.position.set(cam.pos.x,cam.pos.y,cam.pos.z);
  camera.lookAt(cam.look.x,cam.look.y,cam.look.z);
  if(Math.abs(camera.fov-cam.fov)>.02){camera.fov=cam.fov;camera.updateProjectionMatrix();}
}
function toggleCamera(){cam.mode=KITEM?(cam.mode==='seite'?'hinten':'seite'):(cam.mode==='fahrt'?'hinten':'fahrt');cam.init=false;$('cam-toggle').textContent=cam.mode==='fahrt'?'Wellenfahrt':cam.mode==='seite'?'Wellenwand':KITEM?'Hinten':'Küstenblick';}
addEventListener('keydown',e=>{if(e.key.toLowerCase()==='c'&&!e.repeat)toggleCamera();});
$('cam-toggle').addEventListener('click',toggleCamera);

// ---------- Ride results and fading restart
let endT=0,transition=false;
const bestKey='whiteout-surf-best:'+PK+':'+SPORT;
function endRide(){
  if(endT>0||transition)return;
  const s=P.summary();let best=s.points;
  try{best=Math.max(s.points,Number(localStorage.getItem(bestKey))||0);localStorage.setItem(bestKey,String(best));}catch{}
  $('result-points').textContent=s.points.toLocaleString('de-DE');$('result-time').textContent=s.elapsed.toFixed(1)+' s';
  $('result-speed').textContent=s.topSpeed+' km/h';$('result-air').textContent=s.longestAir.toFixed(1)+' s';
  $('result-jumps').textContent=String(s.jumps);$('result-best').textContent=best.toLocaleString('de-DE');
  $('result').classList.add('open');endT=6;
}
function restart(){
  if(transition)return;transition=true;endT=0;$('fade').classList.add('show');
  setTimeout(()=>{P=session.restart();input.reset?.();inp.steer=inp.spinImp=inp.flipImp=inp.kiteEl=inp.kiteAz=0;inp.hold=inp.kiteBoost=false;rideShown=-1;
    cam.init=false;rider.reset();$('result').classList.remove('open');$('fade').classList.remove('show');transition=false;},420);
}
$('result-next').addEventListener('click',restart);

// ---------- Meldungen
let msgT = 0;
function msg(a, b = '') { const el = $('msg'); el.innerHTML = a + (b ? `<small>${b}</small>` : ''); el.style.opacity = 1; msgT = 1.6; }
function onEvents() {
  for (const e of P.events.splice(0)) {
    if (e.t === 'land' && e.air > 0.3) { rider.onLand(e); const tr = [e.spins ? `${e.spins}°` : '', e.flips ? `${e.flips}× ${e.dir > 0 ? 'Front' : 'Back'}flip` : ''].filter(Boolean).join(' + '); msg(tr || 'Air', `${e.grade === 'perfekt' ? 'Perfekt' : e.grade === 'sauber' ? 'Sauber' : 'Wackelig'} · ${e.air.toFixed(1)} s Luft`); }
    else if (e.t === 'land') rider.onLand(e);
    else if (e.t === 'crash') msg('Wipeout!', e.why);
    else if (e.t === 'newWave') { cam.init = false; msg('Neue Welle', 'Zurück auf die Flanke'); }
    else if (e.t === 'respawn') cam.init = false;
    else if (e.t === 'switch') rider.onLand({ sw: true });
    else if(e.t==='rideEnd')endRide();
  }
}

// ---------- Schleife
let carveCarry = 0, lipCarry = 0, cliffCarry=0, mistCarry=0;
let last = performance.now(), fpsT = 0, fpsN = 0, fps = 0, ms = 0, rideShown = 0;
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h'&&!e.repeat) setDebug(!debugShown); });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();menuDirty=true; });
const DBG = { freeze: false };
function frame(now) {
  const elapsed = Math.max(0, (now - last) / 1000), paused=inMenu(), dt = paused?0:Math.min(0.1, elapsed); last = now;
  // Frozen pause backdrop: do not resample thousands of water vertices each frame.
  if(paused&&!menuDirty&&cam.init){requestAnimationFrame(frame);return;}menuDirty=false;
  if(!paused){fpsT += elapsed; fpsN++; ms += (elapsed * 1000 - ms) * 0.1;}
  if (fpsT > 0.5) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
  if(!paused&&!DBG.freeze&&!transition&&!P.rideEnded&&quality.sample(elapsed))renderer.setPixelRatio(quality.state.ratio);
  if(endT>0&&!$('menu').classList.contains('open')){endT-=elapsed;if(endT<=0)restart();}
  if (!DBG.freeze && !transition && !P.rideEnded && !$('menu').classList.contains('open')) {
    input.update(!P.ground, dt); inp.steer=input.steer;   // rechts halten = Rechtskurve des Fahrers (unabhängig von der Kamera)inp.spinImp+=input.spinImp;inp.flipImp+=input.flipImp;inp.hold=input.hold;
    inp.kiteAz=input.kiteAz||0;inp.kiteEl=input.kiteEl||0;inp.kiteBoost=!!input.kiteBoost;
    P.advance(dt, inp); onEvents();
    if (P.ground && P.crash <= 0 && (Math.abs(P.steerS) > 0.35 || P.side > 2) && P.speed > 6) { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), s = Math.sign(P.steerS || 1); carveCarry += dt * 85; const n = Math.floor(carveCarry); carveCarry -= n; spray.emit(P.x + fz * 0.3 * s, P.y + 0.1, P.z - fx * 0.3 * s, P.vx * 0.3 - fz * s * 3, 2.5, P.vz * 0.3 + fx * s * 3, n); }
  }
  // Gischt an der rollenden Kante (mit der Zeit, nicht mit der Bildrate).
  if (!DBG.freeze || DBG.fx) {
    lipCarry += dt * (STORM?245:170); const n = Math.floor(lipCarry); lipCarry -= n;
    const w = P.wave, fr = w ? F.breakX(w.i, P.t) : null;
    if (fr != null && Math.abs(fr - P.x) < 100) {
      const age = P.t - w.t0 - w.bA;
      for (let j = 0; j < n && age > 0; j++) {
        const x = fr - w.bDir * (3 + Math.random() * 19), L = F.localAt(w.i, x, P.t);
        if (L.A < .4 || Math.random() > Math.min(1, age / 8)) continue;
        spray.emit(x, F.height(x, L.zc, P.t) + .12, L.zc + .18, -w.bDir * 1.0, 1.3 + L.A * .56, F.c * .85, 1);
      }
    }
  }
  // Wind tears small wisps from the actual high crest near the rider.
  if(!DBG.freeze&&STORM&&P.wave&&P.onFace>.3){
    mistCarry+=dt*45;const n=Math.floor(mistCarry);mistCarry-=n;
    for(let j=0;j<n;j++){const x=P.x+(Math.random()-.5)*18,L=F.localAt(P.wave.i,x,P.t);
      if(L.A>2.8&&L.shore<.4){const z=L.zc+.10;spray.emit(x,F.height(x,z,P.t)+.10,z,1.4,1.6+Math.random()*1.7,-2.8,1);}}
  }
  // Cliff impact spray reuses the same particle pool; no additional draw call.
  if(!DBG.freeze&&Math.abs(P.x-C.headlandX)<240&&C.distance(P.x,P.z)<220){
    cliffCarry+=dt*(STORM?48:20);const n=Math.floor(cliffCarry);cliffCarry-=n;
    for(let j=0;j<n;j++){const x=C.headlandX+(Math.random()-.5)*140,z=C.shoreAt(x)-2;
      spray.emit(x,Math.max(0,F.height(x,z,P.t))+.6,z,0,3.8+(STORM?4:1)*Math.random(),-1.6,1);}
  }
  spray.update(dt);
  rider.update(dt, P);if(kiteView)kiteView.update(P,rider);updateCamera(dt);
  // Wasser um den Fahrer und Kamera; Sonne behält ihre Richtung.
  water.update(P, camera);
  sun.position.set(P.x, P.y, P.z).addScaledVector(SUN, 150); sun.target.position.set(P.x, P.y, P.z);
  scene.userData.sky.position.copy(camera.position);
  // Anzeige
  const kmh = Math.round(P.speed * 3.6); $('spd').innerHTML = `${kmh}<small>km/h</small>`;
  if (Math.abs(P.rideT - rideShown) > 0.25) { rideShown = P.rideT; $('ride').textContent = `Auf der Welle: ${P.rideT.toFixed(0)} s`; }
  $('energy').firstChild.style.width = `${Math.round(Math.min(1, P.onFace * 0.6 + (P.pump || 0) / SURF.pump * 0.6) * 100)}%`;
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').style.opacity = 0; }
  if(!paused)input.dots($('dots'),P.kite);
  $('shore').textContent=P.rideEnded?'Ufer erreicht':Math.round(Math.max(0,C.distance(P.x,P.z)))+' m bis zur Küste';
  $('score').textContent=Math.round(P.score.points).toLocaleString('de-DE')+' P · ×'+P.score.combo.toFixed(2).replace(/0+$/,'').replace(/\.$/,'');
  if(P.kite){$('wind-speed').textContent=P.kite.wind.speed.toFixed(1)+' m/s';$('wind-arrow').style.transform='rotate('+P.kite.wind.angle*180/Math.PI+'deg)';$('kite-status').textContent=P.kite.water?'Kite im Wasser':Math.round(P.kite.theta*180/Math.PI)+'° · '+Math.round(P.kite.force)+' N';}

  renderer.info.reset(); renderer.render(scene, camera);
  const i = renderer.info.render; if(debugShown)$('perf').textContent = `${fps.toFixed(0)} FPS · ${ms.toFixed(1)} ms · DPR ${quality.state.ratio.toFixed(2)}\n${i.calls} Calls · ${Math.round(i.triangles / 1000)} k Dreiecke\nPhysik: fester Schritt 1/120 s\nWelle ${P.wave ? P.wave.i : '–'} · Lage ${P.xi.toFixed(1)} m`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__surf = { get P(){return P;}, F, C, session, DBG, camera, renderer, quality, inMenu, setMenu, SURF, coastView, step(n, steer = 0) { for (let k = 0; k < n; k++) P.step(SURF.step, { steer }); onEvents(); }, cam };
