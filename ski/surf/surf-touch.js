// Surf only: one-button-per-half. No moving origin, joystick or touch markers.
export function createSurfTouch(el){
 const pointers=new Map(),keys=new Set();
 const st={steer:0,spinImp:0,flipImp:0,hold:false,mode:'board'};
 const leftCode=new Set(['ArrowLeft','KeyA']),rightCode=new Set(['ArrowRight','KeyD']);
 const isControl=code=>leftCode.has(code)||rightCode.has(code);
 function put(e){
   if(e.button!=null&&e.button!==0)return;
   if(pointers.has(e.pointerId))return;
   const box=el.getBoundingClientRect?.()||{left:0,width:el.clientWidth};
   pointers.set(e.pointerId,e.clientX<box.left+box.width*.5?-1:1);
   try{el.setPointerCapture?.(e.pointerId);}catch{}
   e.preventDefault?.();
 }
 function release(e){pointers.delete(e.pointerId);}
 el.addEventListener('pointerdown',put);
 el.addEventListener('pointerup',release);
 el.addEventListener('pointercancel',release);
 el.addEventListener('lostpointercapture',release);
 addEventListener('keydown',e=>{if(isControl(e.code)){keys.add(e.code);e.preventDefault?.();}});
 addEventListener('keyup',e=>keys.delete(e.code));
 st.reset=()=>{for(const id of pointers.keys()){try{if(el.hasPointerCapture?.(id))el.releasePointerCapture(id);}catch{}}
    pointers.clear();keys.clear();st.steer=0;st.spinImp=st.flipImp=0;st.hold=false;};
 addEventListener('blur',st.reset);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)st.reset();});
 st.update=()=>{
   let left=false,right=false;
   for(const v of pointers.values()){if(v<0)left=true;else right=true;}
   for(const k of keys){if(leftCode.has(k))left=true;else if(rightCode.has(k))right=true;}
   st.steer=Number(right)-Number(left);st.spinImp=st.flipImp=0;st.hold=false;
 };
 st.dots=()=>{}; // intentionally no joystick or finger-point overlays
 return st;
}
