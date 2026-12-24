// Surf-only two-thumb input; the shared snow/board controls are not modified.
const clamp=(v)=>Math.max(-1,Math.min(1,v));
export function createKiteInput(el){
 const pointers=new Map(),keys=new Set(),st={steer:0,spinImp:0,flipImp:0,hold:false,kiteEl:0,kiteAz:0,kiteBoost:false};
 const unit=()=>Math.min(el.clientWidth,el.clientHeight)*.15;
 function get(role){return [...pointers.values()].find(p=>p.role===role);}
 el.addEventListener('pointerdown',e=>{
   const role=e.clientX<el.clientWidth/2?'kite':'board';if(get(role))return;
   pointers.set(e.pointerId,{role,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,px:e.clientX,py:e.clientY,still:0});
   el.setPointerCapture?.(e.pointerId);
 });
 el.addEventListener('pointermove',e=>{const p=pointers.get(e.pointerId);if(p){p.x=e.clientX;p.y=e.clientY;}});
 const up=e=>pointers.delete(e.pointerId);
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);
 addEventListener('keydown',e=>{keys.add(e.code);if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();});
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();pointers.clear();});
 st.reset=()=>{pointers.clear();keys.clear();};
 st.update=(air,dt)=>{
   const a=get('kite'),b=get('board'),u=Math.max(1,unit());
   const key=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
   st.kiteAz=clamp(key('ArrowRight','ArrowLeft')+(a?(a.x-a.x0)/u:0));
   st.kiteEl=clamp(key('ArrowUp','ArrowDown')+(a?(a.y0-a.y)/u:0));
   st.kiteBoost=keys.has('KeyW');
   st.steer=clamp(key('KeyD','KeyA')+(b?(b.x-b.x0)/(u*1.25):0));
   let dx=0,dy=0;if(b){dx=(b.x-b.px)/u;dy=(b.y-b.py)/u;b.px=b.x;b.py=b.y;b.still=Math.hypot(dx,dy)<.012?b.still+dt:0;}
   st.hold=!!b&&b.still>.08;st.spinImp=air?dx*.4+key('KeyD','KeyA')*dt*1.8:0;st.flipImp=air?dy*.4:0;
 };
 st.dots=(layer,kite)=>{
   if(!layer)return;const a=get('kite'),b=get('board');
   // The window marker shows actual (not requested) position relative to the touch origin.
   const k=a&&kite?'<span class="kite-window" style="left:'+a.x0+'px;top:'+a.y0+'px"><em style="left:'+(50+42*kite.phi/(80*Math.PI/180))+'%;top:'+(92-82*(kite.theta-5*Math.PI/180)/(80*Math.PI/180))+'%"></em></span>':'';
   layer.innerHTML=k+(b?'<b style="transform:translate('+b.x0+'px,'+b.y+'px)"></b><i style="transform:translate('+b.x+'px,'+b.y+'px)"></i>':'');
 };
 return st;
}
