// Surf-only bathymetry and original Atlantic coast. +z points landward.
import { hash1, fbm1 } from './noise.js';
export const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b,x));
export const smooth = (a,b,x) => {const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const SHORE_DISTANCE = Object.freeze({entspannt:550,standard:650,gross:780,monster:900});
export const CANYON_X = -455;
export function createCoast({preset='standard',startZ=60,seed=7}={}) {
  const Z_SHORE = startZ + (SHORE_DISTANCE[preset] || 650);
  const headlandX = CANYON_X - 170;
  const cliffWeight = x => Math.exp(-(((x-headlandX)/125)**2));
  // A broad crescent, with one projecting sandstone headland; no real-world buildings.
  const shoreAt = x => Z_SHORE + 18*(1-Math.cos(x/185)) - 72*cliffWeight(x) + 10*Math.sin(x/370);
  const distance = (x,z) => shoreAt(x)-z;
  function depth(x,z) {
    const d=Math.max(0,distance(x,z));
    const beach=2+72*smooth(0,650,d);
    const trench=90*Math.exp(-(((x-CANYON_X)/145)**2))*smooth(115,390,d);
    return d===0 ? 0 : (beach+trench)*smooth(0,24,d);
  }
  function shoal(x,z) {
    const d=distance(x,z), canyon=Math.exp(-(((x-CANYON_X)/160)**2));
    return 1+.60*canyon*smooth(490,200,d)*(1-smooth(160,50,d));
  }
  // Smooth transition in the last 120 m: wave energy is dissipated into a foam apron.
  const wash = (x,z) => 1-smooth(0,120,distance(x,z));
  const surface = (h,x,z) => {
    const d=distance(x,z); return h*smooth(0,16,d)-.02*(1-smooth(0,7,d));
  };
  function landHeight(x,z) {
    const s=z-shoreAt(x), c=cliffWeight(x);
    if(s<=0)return s*.15;
    const beach=Math.min(s*.095,6);
    // The landform is a sandstone tableland rather than a Gaussian hill.
    // The sea level and curved shoreline are unchanged; only dry land is shaped.
    const lateral=Math.abs(x-headlandX+8*Math.sin(x*.058));
    const plateau=1-smooth(88,168,lateral);
    const face=smooth(1,12+2.6*Math.sin(x*.05),s);
    const ledges=(2.0*Math.sin(x*.137)+2.5*Math.sin(x*.059+s*.19))*smooth(1,7,s)*(1-smooth(19,31,s));
    const cliff=(82+12*fbm1(x/72+seed)+ledges)*plateau*face;
    const hills=smooth(65,480,s)*(20+55*fbm1(x/420+seed*3)+23*Math.sin(s/180+x/370)**2);
    return beach+cliff+hills;
  }
  return {Z_SHORE,canyonX:CANYON_X,headlandX,shoreAt,distance,depth,shoal,wash,surface,landHeight,cliffWeight};
}
