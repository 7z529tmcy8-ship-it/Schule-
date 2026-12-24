import * as THREE from '../../lib/three.module.min.js';
import { KITE } from '../src/kite.js';
// One canopy batch with five raised ribs, plus one line batch.
export function createKiteView(scene){
 const group=new THREE.Group(), p=[],col=[];
 const terracotta=new THREE.Color(0xe47857),turq=new THREE.Color(0x40b8b8),cream=new THREE.Color(0xf4d4a3),dark=new THREE.Color(0x345763);
 const point=(u,v)=>[u*4.15,-1.65*u*u+.48*Math.sin(v*Math.PI)*(1-.3*Math.abs(u)),(v-.48)*(2.65-1.10*Math.abs(u))+.25*u*u];
 function tri(a,b,c,co){p.push(...a,...b,...c);for(let j=0;j<3;j++)col.push(co.r,co.g,co.b);}
 function quad(a,b,c,d,co){tri(a,b,c,co);tri(a,c,d,co);}
 const N=36,M=10;
 for(let i=0;i<N;i++)for(let j=0;j<M;j++){
   const u=-1+2*i/N,U=u+2/N,v=j/M,V=v+1/M;
   const panel=Math.floor(i/6),color=j===0?dark:(panel%2===0?turq:terracotta);
   quad(point(u,v),point(u,V),point(U,V),point(U,v),color);
 }
 // Leading tube and five actual diameter ribs, merged into the canopy geometry.
 function tube(a,b,r,co){
   const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),dir=vb.clone().sub(va).normalize(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
   const get=(v,i)=>new THREE.Vector3(Math.cos(i*Math.PI/4)*r,0,Math.sin(i*Math.PI/4)*r).applyQuaternion(q).add(v).toArray();
   for(let i=0;i<8;i++)quad(get(va,i),get(vb,i),get(vb,i+1),get(va,i+1),co);
 }
 for(let i=0;i<36;i++)tube(point(-1+i/18,0),point(-1+(i+1)/18,0),.095,dark);
 for(const u of [-.8,-.4,0,.4,.8])for(let i=0;i<8;i++)tube(point(u,i/8),point(u,(i+1)/8),.065,cream);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
 const wing=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.76,flatShading:true,emissive:0x274551,emissiveIntensity:.23}));group.add(wing);group.name='Kite: canopy';scene.add(group);
 const steps=10, lineArray=new Float32Array(4*steps*2*3), lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.BufferAttribute(lineArray,3).setUsage(THREE.DynamicDrawUsage));
 const lines=new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0xe9ebd9,transparent:true,opacity:.75}));lines.frustumCulled=false;lines.name='Kite: four lines';scene.add(lines);
 const y=new THREE.Vector3(), x=new THREE.Vector3(), z=new THREE.Vector3(),basis=new THREE.Matrix4(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
 const attach=[[-.88,.18],[-.40,.10],[.40,.10],[.88,.18]];
 return {update(P,rider){
   const k=P.kite;if(!k){group.visible=lines.visible=false;return;}
   group.visible=lines.visible=true;
   y.set(...k.offset).normalize();if(y.lengthSq()<.1)y.set(0,.7,.7).normalize();
   x.set(y.z,0,-y.x).normalize();if(x.lengthSq()<.01)x.set(1,0,0);z.crossVectors(x,y).normalize();basis.makeBasis(x,y,z);
   group.quaternion.setFromRotationMatrix(basis);
   group.position.set(P.x+k.offset[0], k.water?P.y+.22:P.y+k.offset[1], P.z+k.offset[2]);group.updateMatrixWorld(true);
   const sag=.9*(1-k.force/KITE.maxForce);
   let i=0;
   for(let l=0;l<4;l++){
     if(rider?.barPoint)rider.barPoint(l<2?-1:1,a);else a.set(P.x,P.y+1.1,P.z);
     b.set(...point(...attach[l])).applyMatrix4(group.matrixWorld);
     for(let j=0;j<steps;j++)for(const u of [j/steps,(j+1)/steps]){
       c.copy(a).lerp(b,u);c.y-=sag*Math.sin(Math.PI*u);lineArray.set(c.toArray(),i);i+=3;
     }
   }
   lg.attributes.position.needsUpdate=true;
 },triangles:p.length/9};
}
