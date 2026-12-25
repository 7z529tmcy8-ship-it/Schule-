import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../lib/three.module.min.js';
import { createSurfTouch } from '../surf/surf-touch.js';
import { createWaveField } from '../src/wave.js';
import { createSurfer, SURF } from '../src/surf.js';
import { createCoastalSession } from '../src/ride.js';
import { steerHold } from '../src/surf-hold.js';
import { createCameraState,updateCameraState } from '../surf/camera-view.js';
const H=1/120;

test('Surf-Touch: links/rechts halten, loslassen, beide Seiten, kein Kreis, kein Wischen nötig',()=>{
 const events=new Map(),windowEvents=new Map(),docEvents=new Map(),oldAdd=globalThis.addEventListener,oldDoc=globalThis.document;
 const on=(m,k,f)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(f);};
 const emit=(m,k,e)=>{for(const f of m.get(k)||[])f(e);};
 globalThis.addEventListener=(k,f)=>on(windowEvents,k,f);globalThis.document={hidden:false,addEventListener:(k,f)=>on(docEvents,k,f)};
 try{
  const el={clientWidth:400,getBoundingClientRect:()=>({left:10,width:400}),addEventListener:(k,f)=>on(events,k,f),setPointerCapture(){}};
  const s=createSurfTouch(el),read=()=>{s.update();return s.steer;};
  emit(events,'pointerdown',{pointerId:1,clientX:80});assert.equal(read(),-1);
  emit(events,'pointermove',{pointerId:1,clientX:390});assert.equal(read(),-1); // latched until lift
  emit(events,'pointerdown',{pointerId:2,clientX:340});assert.equal(read(),0);
  emit(events,'pointerup',{pointerId:1});assert.equal(read(),1);
  emit(events,'pointercancel',{pointerId:2});assert.equal(read(),0);
  emit(windowEvents,'keydown',{code:'KeyA'});assert.equal(read(),-1);
  emit(windowEvents,'keyup',{code:'KeyA'});assert.equal(read(),0);
  emit(events,'pointerdown',{pointerId:3,clientX:330});assert.equal(read(),1);
  emit(windowEvents,'blur',{});assert.equal(read(),0);
  const layer={innerHTML:'unberührt'};s.dots(layer);assert.equal(layer.innerHTML,'unberührt');
 }finally{globalThis.addEventListener=oldAdd;globalThis.document=oldDoc;}
});
test('Lenken wie Snowboard: Start gerade zur Küste, rechts = Rechtskurve, loslassen = Linie halten, Cutback zurück',()=>{
 const F=createWaveField({breaking:false}),P=createSurfer(F,{holdMode:true});P.placeAt(0,60);
 assert.ok(Math.abs(P.vx)<.01,'Start fährt nicht von allein zur Seite');
 const ev=[];let min=Infinity;
 const run=(s,t)=>{for(let k=0;k<t/H;k++){P.step(H,{steer:s});min=Math.min(min,P.speed*3.6);ev.push(...P.events.splice(0));}};
 run(0,1);assert.ok(Math.abs(P.vx)<1,`ohne Eingabe seitlich ${P.vx}`);
 run(1,1.1);assert.ok(P.vx<-4,`Rechtskurve (von hinten gesehen nach rechts = -x): ${P.vx}`);
 run(0,3);assert.ok(P.vx<-4,'losgelassen bleibt die Linie');
 run(-1,3);assert.ok(P.vx>3,`Cutback nach links: ${P.vx}`);
 run(0,2);assert.ok(P.vx>3);
 assert.ok(min>15,`min ${min} km/h`);   // 180°-Cutback die Flanke hinauf kostet kurz Tempoassert.ok(!ev.some(e=>['crash','newWave'].includes(e.t)));
});
test('Gehaltene Taste: das Board dreht weiter (Lenkung stoppt nicht) und erzeugt keine Energie',()=>{
 const P={vx:-11,vz:0,vy:0,yaw:Math.PI/2,rideDir:-1,turnRate:0};
 const F={c:0},I={w:null},S={U:0,hx:0,hz:0,ht:0};let last=11,turned=0,prev=Math.atan2(P.vz,P.vx);
 for(let k=0;k<8/H;k++){
  steerHold(P,F,I,S,SURF,H,{steer:1});const speed=Math.hypot(P.vx,P.vz);assert.ok(speed<=last+1e-8);last=speed;
  const a=Math.atan2(P.vz,P.vx);turned+=Math.atan2(Math.sin(a-prev),Math.cos(a-prev));prev=a;
  if(k>1/H)assert.ok(Math.abs(P.turnRate)>.8,`Drehrate fällt ab: ${P.turnRate}`);
 }
 assert.ok(turned>6,`in 8 s nur ${turned.toFixed(1)} rad gedreht`);
 assert.equal(P.pump,0);
});
test('Neue Surf-Steuerung: alle vier Wellengrößen erreichen nach einer Kurve das Ufer, Weißwasser ohne Sturz',()=>{
 for(const preset of ['entspannt','standard','gross','monster']){
  const {P,coast}=createCoastalSession({preset,holdMode:true});let ev=[];
  for(let k=0;k<150/H&&!P.rideEnded;k++){P.step(H,{steer:k*H<1?1:0});ev.push(...P.events.splice(0));assert.ok(coast.distance(P.x,P.z)>0);}
  assert.ok(P.rideEnded,preset);assert.ok(!ev.some(e=>e.t==='crash'),preset);assert.equal(ev.filter(e=>e.t==='rideEnd').length,1);
 }
 // ohne jede Eingabe: die Welle bricht über den Fahrer, er treibt im Weißwasser – kein Sturz
 const {P}=createCoastalSession({preset:'monster',holdMode:true});const ev=[];
 for(let k=0;k<90/H;k++){P.step(H,{steer:0});ev.push(...P.events.splice(0));}
 assert.ok(!ev.some(e=>e.t==='crash'));
});
test('Neue Wellenkamera: Board und Kopf bleiben bei Cutbacks im iPhone-Hochformat und Sichtstrahl frei',()=>{
 for(const aspect of [.46,.65,1.55]){
  const {P,F}=createCoastalSession({preset:'monster',holdMode:true}),S=createCameraState('fahrt'),c=new THREE.PerspectiveCamera();
  for(let f=0;f<45*30;f++){
   P.advance(1/30,{steer:Math.floor(f/60)%2?1:-1});if(P.events.some(e=>e.t==='respawn'||e.t==='newWave'))S.init=false;P.events.length=0;
   if(P.crash>0)continue;updateCameraState(S,P,F,1/30,aspect);c.aspect=aspect;c.fov=S.fov;c.position.set(S.pos.x,S.pos.y,S.pos.z);c.lookAt(S.look.x,S.look.y,S.look.z);c.updateProjectionMatrix();c.updateMatrixWorld();
   for(const h of [.13,1.7]){const q=new THREE.Vector3(P.x,P.y+h,P.z).project(c);assert.ok(Math.abs(q.x)<.65&&Math.abs(q.y)<.8,`${aspect}: ${q.toArray()}`);}
   for(let j=1;j<=9;j++){const t=j/10,x=S.pos.x+(P.x-S.pos.x)*t,z=S.pos.z+(P.z-S.pos.z)*t,y=S.pos.y+(P.y+.13-S.pos.y)*t;assert.ok(F.height(x,z,P.t)<=y+1e-6);}
   assert.ok(S.look.z<S.pos.z);
  }
 }
});
test('Fester Schritt: neue Steuerung liefert bei 30/60/144 FPS gleiche Bahn',()=>{
 const run=fps=>{const F=createWaveField({breaking:false}),P=createSurfer(F,{holdMode:true});P.placeAt(0,60);let n=0;for(let i=0;i<8*fps;i++)n+=P.advance(1/fps,{steer:1});return {n,x:P.x,z:P.z,t:P.t};};
 const a=run(30);for (const b of [run(60),run(144)]){assert.equal(b.n,a.n);assert.ok(Math.hypot(b.x-a.x,b.z-a.z)<1e-7);}
});
