// Surf-only renderer. Physics remains a height field; surface samples are never exaggerated.
// The curling ribbon represents the moving breaking lip, not an additional collision surface.
import * as THREE from '../../lib/three.module.min.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const vertex = /* glsl */ `
  attribute float aFoam, aCrest;
  varying vec3 vWorld, vN;
  varying float vFoam, vCrest;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vFoam = aFoam; vCrest = aCrest;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;
const fragment = /* glsl */ `
  varying vec3 vWorld, vN;
  varying float vFoam, vCrest;
  uniform float uTime, uGround, uCurl, uCoast, uShore, uHeadland;
  uniform vec3 uSun, uRider;
  uniform vec2 uDir;
  uniform vec4 uHole;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  void main() {
    if (vWorld.x > uHole.x && vWorld.x < uHole.z && vWorld.z > uHole.y && vWorld.z < uHole.w) discard;
    vec2 p = vWorld.xz;
    float shoreDist=10000.;
    if(uCoast>.5){
      float a=(p.x-uHeadland)/125.;
      float shore=uShore+18.*(1.-cos(p.x/185.))-72.*exp(-a*a)+10.*sin(p.x/370.);
      shoreDist=shore-p.y;
      if(shoreDist<0.) discard;
    }
    float dist = length(cameraPosition - vWorld);
    float detail = 1.0-smoothstep(22.0,95.0,dist);
    vec3 n0 = normalize(vN);
    // Small travelling capillary ripples: shading only, no false change to collision height.
    float warp = 3.2*noise(p*.43+vec2(uTime*.09,-uTime*.13));
    float w1 = sin(dot(p,vec2(3.2,6.6))-uTime*4.2+warp*2.7);
    float w2 = sin(dot(p,vec2(-5.3,4.7))+uTime*2.7+sin(p.y*.7)*2.1-warp*1.6);
    float w3 = sin(dot(p,vec2(11.1,2.4))-uTime*3.1+warp*3.1);
    vec3 n = normalize(n0 + detail*vec3(w1*.024+w2*.019+w3*.009,0.,w1*.038-w2*.021+w3*.008));
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition-vWorld);
    float steep = smoothstep(.06,.61,max(0.,n0.z));
    float high = smoothstep(.2,2.8,vWorld.y);
    // Dark trough, lighter water inside the rising face, bright translucent upper face.
    vec3 base = mix(vec3(.003,.040,.075),vec3(.007,.15,.18),high);
    base = mix(base,vec3(.008,.37,.27),steep*(.38+.62*high));
    float longRip = sin(dot(p,vec2(.58,2.4))-uTime*1.6+sin(p.x*.31)*1.5);
    float filigree = noise(p*vec2(1.7,3.1)+vec2(-uTime*.22,uTime*.37));
    base *= .93 + .07*longRip*detail + .13*(filigree-.5)*detail;
    float fr = .025+.42*pow(1.0-max(0.,dot(n,v)),4.0);
    vec3 reflected = reflect(-v,n);
    vec3 sky = mix(vec3(.20,.39,.49),vec3(.065,.25,.43),clamp(reflected.y,0.,1.));
    base = mix(base,vec3(.029,.47,.34),vCrest*.68);
    vec3 c = mix(base,sky,fr);
    float sun = max(0.,dot(n,normalize(uSun+v)));
    c += vec3(1.,.90,.69)*(pow(sun,95.)*.36+pow(sun,18.)*.047);
    // Broken water follows the simulated peeling front; fine lace erodes the edge of the foam.
    float lace = noise(p*vec2(2.4,4.1)+vec2(uTime*.24,-uTime*1.4));
    float ropes = noise(p*vec2(.63,1.8)+vec2(-uTime*.15,-uTime*.7));
    float pattern = mix(.70, smoothstep(.25,.72,lace*.67+ropes*.33),detail);
    float foam = clamp(vFoam*(.48+.85*pattern),0.,.98);
    foam = max(foam, vCrest * smoothstep(.72,.93,lace) * .14);
    if(uCoast>.5){
      // A thin advancing/receding foam edge aligned to the actual curved beach.
      float run=shoreDist-(2.4+1.6*sin(uTime*1.1+p.x*.027));
      float ribbon=exp(-run*run/.48);
      float wash=(1.-smoothstep(8.,34.,shoreDist))*(.25+.23*sin(shoreDist*.6+uTime*1.7));
      foam=max(foam,clamp((ribbon*.87+wash)*(.68+.32*pattern),0.,.94));
    }
    // Short, connected board trail and contact darkening only while in contact.
    vec2 r = p-uRider.xz;
    float back = -dot(r,uDir), across = abs(dot(r,vec2(-uDir.y,uDir.x)));
    float wake = smoothstep(-.1,.4,back)*(1.-smoothstep(2.4,5.5,back));
    float trailWidth = .12 + max(0.,back)*.065;
    float wakeEdge = exp(-pow((across-trailWidth)/.065,2.));
    float wakeCenter = 1.-smoothstep(.05,trailWidth,across);
    foam = max(foam,wake*uGround*(.48*wakeEdge+.16*wakeCenter)*(.34+.66*pattern));
    float contact = exp(-dot(r,r)*3.1)*uGround*(1.-uCurl);
    c *= 1.-contact*.20;
    c = mix(c,vec3(.80,.91,.93),foam);
    // The overturning edge has a thin green, back-lit body and an opaque aerated tip.
    if (uCurl > .5) c = mix(c,vec3(.06,.32,.27),.13*(1.-foam));
    vec3 fog = vec3(.35,.56,.64);
    c = mix(c,fog,smoothstep(190.,1800.,dist));
    gl_FragColor = vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
function material(sun, curl = false, coast=null) {
  return new THREE.ShaderMaterial({
    side: curl ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      uTime: {value:0}, uGround: {value:0}, uCurl: {value:curl ? 1 : 0},
      uCoast:{value:coast?1:0},uShore:{value:coast?.Z_SHORE||0},uHeadland:{value:coast?.headlandX||0},
      uSun: {value:sun}, uRider: {value:new THREE.Vector3()}, uDir: {value:new THREE.Vector2(1,0)},
      uHole: {value:new THREE.Vector4(1e9,1e9,-1e9,-1e9)}
    }, vertexShader:vertex, fragmentShader:fragment,
  });
}
function mesh(scene, nx, nz, mat, winding = 1) {
  const size = (nx + 1) * (nz + 1), g = new THREE.BufferGeometry();
  const pos = new Float32Array(size*3), normal = new Float32Array(size*3), foam = new Float32Array(size), crest = new Float32Array(size);
  const index = new Uint16Array(nx*nz*6);
  let k=0;
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){
    const a=j*(nx+1)+i, b=a+nx+1;
    const ids=winding===1?[a,b,a+1,a+1,b,b+1]:[a,a+1,b,a+1,b+1,b];
    index.set(ids,k);k+=6;
  }
  g.setIndex(new THREE.BufferAttribute(index,1));
  g.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal',new THREE.BufferAttribute(normal,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aFoam',new THREE.BufferAttribute(foam,1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aCrest',new THREE.BufferAttribute(crest,1).setUsage(THREE.DynamicDrawUsage));
  const m=new THREE.Mesh(g,mat);m.frustumCulled=false;scene.add(m);
  return {m,g,pos,normal,foam,crest,mat,dirty(){
    for(const name of ['position','normal','aFoam','aCrest'])g.attributes[name].needsUpdate=true;
  }};
}
function grid(scene,F,sun,nx,nz,dx,dz,sink) {
  const mat=material(sun,false,F.coast), o=mesh(scene,nx,nz,mat), H=new Float32Array((nx+1)*(nz+1));
  const stride=nx+1;
  o.m.name = sink ? "Surf: Fernraster" : "Surf: Nahraster";
  return { mat, rect:null, update(cx,cz,t) {
    const ox=Math.round(cx/dx)*dx-nx*.5*dx, oz=Math.round(cz/dz)*dz-nz*.5*dz;
    this.rect=[ox,oz,ox+nx*dx,oz+nz*dz];
    for(let i=0;i<=nx;i++)F.sampleColumn(ox+i*dx,oz,dz,nz+1,t,H,o.foam,i,stride,o.crest);
    const {pos,normal}=o;
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const k=j*stride+i, a=k*3;
      pos[a]=ox+i*dx;pos[a+1]=H[k]-sink;pos[a+2]=oz+j*dz;
      const gx=(H[i<nx?k+1:k]-H[i>0?k-1:k])/((i>0&&i<nx?2:1)*dx);
      const gz=(H[j<nz?k+stride:k]-H[j>0?k-stride:k])/((j>0&&j<nz?2:1)*dz);
      const inv=1/Math.hypot(gx,1,gz);
      normal[a]=-gx*inv;normal[a+1]=inv;normal[a+2]=-gz*inv;
    }
    o.dirty();
  }};
}
function breakingLip(scene,F,sun) {
  const nx=52,nz=13, o=mesh(scene,nx,nz,material(sun,true,F.coast)), L={};
  o.m.name = "Surf: bewegte Bruchlippe";
  return {mat:o.mat, update(P) {
    const w=P.wave;
    const front=w?F.breakX(w.i,P.t):null;
    const age=w?P.t-w.t0-w.bA:0;
    o.m.visible=false;
    if(front===null||age<=0||Math.abs(P.x-front)>125)return;
    const grow=smooth(0,8,age);
    // A curling ribbon behind the peeling point; taper to zero at both ends.
    // The rest of the wave is the exact physical surface.
    for(let i=0;i<=nx;i++){
      const s=i/nx, x=front+w.bDir*(3-34*s);
      F.localAt(w.i,x,P.t,L);
      const taper=grow*smooth(0,.14,s)*(1-smooth(.62,1,s))*(1-(L.shore||0));

      const startZ=L.zc-.28;
      const startY=F.height(x,startZ,P.t);
      const radius=L.A*.43*taper;
      for(let j=0;j<=nz;j++){
        const u=j/nz, a=u*Math.PI*.91, k=j*(nx+1)+i;
        const z=startZ+radius*Math.sin(a)+radius*.72*u;
        const y=startY+.018*taper+radius*(Math.sin(a)*.62-(1-Math.cos(a))*.55);
        o.pos.set([x,y,z],k*3);
        o.foam[k]=taper*(.12+.86*smooth(.50,1,u));
        o.crest[k]=taper*(1-smooth(.4,.9,u));
      }
    }
    o.g.computeVertexNormals();o.dirty();o.m.visible=true;
  }};
}
export function createWaterView(scene,F,sun) {
  const near=grid(scene,F,sun,112,164,2.1,.36,0);
  const far=F.coast?grid(scene,F,sun,100,110,26,12,.11):grid(scene,F,sun,88,100,8,5,.11);
  const lip=breakingLip(scene,F,sun);
  const mats=[near.mat,far.mat,lip.mat];
  const dir=new THREE.Vector2(1,0);
  return {update(P,camera){
    near.update(P.x-(P.wave?.bDir || 0)*33,P.z+2,P.t);
    far.update(camera.position.x,camera.position.z+(F.coast?420:0),P.t);
    const r=near.rect;
    far.mat.uniforms.uHole.value.set(r[0]+1.0,r[1]+.65,r[2]-1.0,r[3]-.65);
    const rx=P.vx,rz=P.vz-F.c*.65;
    if(Math.hypot(rx,rz)>.4)dir.set(rx,rz).normalize();
    for(const m of mats){
      m.uniforms.uTime.value=P.t;
      m.uniforms.uRider.value.set(P.x,P.y,P.z);
      m.uniforms.uDir.value.copy(dir);
      m.uniforms.uGround.value=P.ground&&P.crash<=0?1:0;
    }
    lip.update(P);
  }};
}
