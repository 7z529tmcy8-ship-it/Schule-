// Original low-poly Atlantic coast. Two merged batches: terrain and town/landmark.
import * as THREE from '../../lib/three.module.min.js';
import { hash1, fbm1 } from '../src/noise.js';
import { smooth } from '../src/coast.js';
const rgb = n => new THREE.Color(n);
const mix=(a,b,t)=>a.clone().lerp(b,t);
class Batch {
  constructor(){this.p=[];this.c=[];}
  triangle(a,b,c,ca,cb=ca,cc=ca){this.p.push(...a,...b,...c);for(const q of [ca,cb,cc])this.c.push(q.r,q.g,q.b);}
  quad(a,b,c,d,ca,cb=ca,cc=ca,cd=ca){this.triangle(a,b,c,ca,cb,cc);this.triangle(a,c,d,ca,cc,cd);}
  geo(g,color,x,y,z,ry=0){
    const a=g.attributes.position, ix=g.index, cs=Math.cos(ry),sn=Math.sin(ry);
    const get=i=>[x+a.getX(i)*cs+a.getZ(i)*sn,y+a.getY(i),z-a.getX(i)*sn+a.getZ(i)*cs];
    for(let i=0;i<(ix?ix.count:a.count);i+=3)this.triangle(get(ix?ix.getX(i):i),get(ix?ix.getX(i+1):i+1),get(ix?ix.getX(i+2):i+2),color);
    g.dispose();
  }
  box(w,h,d,x,y,z,col,ry=0){this.geo(new THREE.BoxGeometry(w,h,d),col,x,y,z,ry);}
  cylinder(r1,r2,h,x,y,z,col,n=10){this.geo(new THREE.CylinderGeometry(r1,r2,h,n),col,x,y,z);}
  mesh(scene,name){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.computeVertexNormals();g.computeBoundingSphere();const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));m.name=name;scene.add(m);return m;}
}
export function createCoastView(scene,C,{seed=7}={}){
 const b=new Batch(), town=new Batch();
 const wet=rgb(0x9a8364), sand=rgb(0xe4c89d), stone=rgb(0xe4ccaa), rock=rgb(0x947452), grass=rgb(0x73934d), hill=rgb(0x507547), paving=rgb(0x8e9a98);
 const r=(i)=>hash1(seed*971+i*131);
 function color(x,s,h){
   if(s<3)return mix(wet,sand,smooth(-5,3,s));
   const cliff=C.cliffWeight(x), v=fbm1(x/40+s/27+seed);
   if(cliff>.18 && h>3 && s<30){
     const strata=.50+.31*Math.sin(h*.36+v*2.6)+.14*Math.sin(h*.93+x*.046);
     return mix(stone,rock,Math.max(0,Math.min(.93,strata)));
   }
   if(cliff>.2&&h>15&&s<52)return mix(grass,stone,(1-smooth(20,46,s))*.65);
   if(s<45 && h<7)return mix(sand,grass,smooth(24,52,s)*(.4+.6*v));
   return mix(grass,hill,v*.64+smooth(230,800,s)*.25);
 }
 // Each cross-section follows the curved shoreline. Dense rows at the cliff face
 // and promenade, wide rows in the hills; no per-building draw calls.
 const xs=[];for(let x=-2400;x<=2400;){xs.push(x);x+=Math.abs(x-C.headlandX)<200?5:18;}if(xs.at(-1)<2400)xs.push(2400);
 const ds=[-65,-34,-15,-6,0,1.5,3,5,7,9,12,15,20,25,34,44,55,70,88,108,130,155,185,220,260,305,355,410,470,540,620,710,820,950,1100,1280,1480];
 const pts=xs.map(x=>ds.map(s=>{const z=C.shoreAt(x)+s,h=C.landHeight(x,z);return {p:[x,h,z],c:color(x,s,h)};}));
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<ds.length-1;j++){
   const a=pts[i][j],d=pts[i+1][j],c=pts[i+1][j+1],e=pts[i][j+1];b.quad(a.p,e.p,c.p,d.p,a.c,e.c,c.c,d.c);
 }
 b.mesh(scene,'Küste: Strand, Sandstein und Hügelland');
 // Promenade follows beach; no road across the steep headland.
 for(let x=-1740;x<1740;x+=16){
   if(C.cliffWeight(x)>.23||C.cliffWeight(x+16)>.23)continue;
   const q=(x,s)=>{const z=C.shoreAt(x)+s;return [x,C.landHeight(x,z)+.13,z];};
   town.quad(q(x,35),q(x,43),q(x+16,43),q(x+16,35),paving);
   const p=q(x,34.8);town.box(.5,.8,.5,p[0],p[1]+.4,p[2],stone);
 }
 const white=rgb(0xfff4df), white2=rgb(0xe8ddd0), roof=rgb(0xb6482e), roof2=rgb(0x8b392e), window=rgb(0x213d4a);
 function house(x,z,w,d,h,k){
   const y=C.landHeight(x,z)+h*.50;
   town.box(w,h,d,x,y,z,mix(white,white2,r(k)*.7));
   const y0=y+h*.5,y1=y0+h*.29+1.2,xa=x-w*.55,xb=x+w*.55,za=z-d*.56,zb=z+d*.56,rc=mix(roof,roof2,r(k+1)*.65);
   town.quad([xa,y0,za],[xa,y0,zb],[x,y1,zb],[x,y1,za],rc);
   town.quad([x,y1,za],[x,y1,zb],[xb,y0,zb],[xb,y0,za],rc);
   town.triangle([xa,y0,za],[x,y1,za],[xb,y0,za],white);
   town.triangle([xb,y0,zb],[x,y1,zb],[xa,y0,zb],white2);
   for(let floor=0;floor<Math.round(h/3.3);floor++){
     const wy=y-h*.5+1.5+floor*3.1;
     for(let q of [-1,1])town.box(.65+ w*.035,.95,.08,x+q*w*.23,wy,z-d*.5-.045,window);
   }
 }
 // Two original hillside settlements, irregular roofscape, clear of the headland.
 let k=0;
 for(let row=0;row<8;row++){
   for(let x=-1500;x<1280;x+=34+row*2){
     const id=k++, cx=x+(r(id*9)-.5)*16;
     const cluster=Math.max(Math.exp(-(((cx+150)/540)**2)),.72*Math.exp(-(((cx+1060)/310)**2)),.45*Math.exp(-(((cx-1050)/270)**2)));
     if(C.cliffWeight(cx)>.20 || r(id*9+1)>cluster*(1-row*.064))continue;
     const d=57+row*25+8*r(id*9+2),z=C.shoreAt(cx)+d;
     house(cx,z,9+r(id*9+3)*11,8+r(id*9+4)*8,6+r(id*9+5)*9,id*9+6);
   }
 }
 // Fort overlooking the canyon; squat sandstone walls and original red beacon.
 const fx=C.headlandX, fz=C.shoreAt(fx)+34, fy=C.landHeight(fx,fz), fort=rgb(0xc3a980), dark=rgb(0x8c785f), red=rgb(0xca4938);
 town.box(32,3,25,fx,fy+1.2,fz,fort);
 for(const side of [-1,1]){
   town.box(33,6,2.4,fx,fy+4,fz+side*12,fort);
   town.box(2.4,6,25,fx+side*15.3,fy+4,fz,fort);
   for(let i=-13;i<=13;i+=5){town.box(2.7,1.8,2.8,fx+i,fy+7.7,fz+side*12,fort);}
 }
 town.box(8.5,8,7.5,fx+10,fy+4.5,fz+8,dark);
 town.cylinder(2.4,3.8,13,fx+10,fy+13,fz+8,red);
 town.cylinder(2.45,2.45,2.5,fx+10,fy+18.5,fz+8,white);
 town.cylinder(2.7,2.7,2.6,fx+10,fy+21,fz+8,rgb(0x254652));
 town.cylinder(0,3.3,2.9,fx+10,fy+23.4,fz+8,red);
 // Small fishing boats with painted pointed hulls, no exact real-world vessel.
 const colors=[rgb(0xd35233),rgb(0x247c87),rgb(0xd8ad3d),rgb(0x365a87)];
 for(let i=0;i<24;i++){
   const x=-330+i*28+(r(900+i)-.5)*8,z=C.shoreAt(x)+17+r(940+i)*8;
   if(C.cliffWeight(x)>.22)continue;
   const y=C.landHeight(x,z)+.58,w=2.2+r(950+i),l=7+r(970+i)*4,c=colors[i%4];
   const p=[x,y+.2,z-l*.56],a=[x-w*.5,y+.2,z-l*.18],b0=[x+w*.5,y+.2,z-l*.18],e=[x-w*.44,y+.2,z+l*.45],f=[x+w*.44,y+.2,z+l*.45],lo=[x,y-.45,z];
   town.triangle(p,a,b0,c);town.quad(a,e,f,b0,c);for(const [v,u] of [[p,a],[a,e],[e,f],[f,b0],[b0,p]])town.triangle(v,u,lo,c);
   town.box(w*.66,1.2,l*.25,x,y+.55,z+l*.14,white);
 }
 // Green patches and low shrubs along the cliff top.
 for(let i=0;i<45;i++){
   const x=fx+(r(1200+i*3)-.5)*210,z=C.shoreAt(x)+27+r(1201+i*3)*37;
   const y=C.landHeight(x,z),rr=1.5+r(1202+i*3)*2.1;
   town.geo(new THREE.IcosahedronGeometry(rr,0),mix(grass,hill,r(1300+i)),x,y+rr*.45,z);
 }
 town.mesh(scene,'Küste: Ort, Hafenboote und Leuchtturm');
 return {meshCount:2,triangles:(b.p.length+town.p.length)/9};
}
