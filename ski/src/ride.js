// Fixed-step coastal-session factory; the laboratory without a coast remains unchanged.
import { createWaveField, WAVE_PRESETS } from './wave.js';
import { createSurfer } from './surf.js';
import { createCoast } from './coast.js';
import { createKite } from './kite.js';
import { createRideScore } from './surf-score.js';
export function createCoastalSession({preset='standard',sport='surf',seed=7,holdMode=false}={}) {
  const params=WAVE_PRESETS[preset] || WAVE_PRESETS.standard;
  const bare=createWaveField({preset,seed}), initial=createSurfer(bare,params.surf || {});
  initial.placeAt(0,60);
  const coast=createCoast({preset,startZ:initial.z,seed});
  const F=createWaveField({preset,seed,coast});
  let P, round=0;
  function restart() {
    const kite=sport==='kite'?createKite({seed:seed+round}):null;
    P=createSurfer(F,{...params.surf,...(kite?{kite}:{holdMode})});
    P.z=initial.z; P.placeAt(0,60+round*F.period); P.startWave=P.wave?.i;
    P.rideStart=P.t; round++;
    const score=createRideScore(), step=P.step;
    P.score=score.state;P.summary=score.summary;
    const player=P;
    P.step=(dt,inp)=>{const index=player.events.length;step(dt,inp);score.tick(player,F,dt,player.events.slice(index));};
    return P;
  }
  restart();
  return {F,coast,get P(){return P;},restart,get round(){return round;}};
}
