import test from 'node:test';
import assert from 'node:assert/strict';
import { createRideScore } from '../src/surf-score.js';
const F={info:()=>({w:{i:0,bDir:1},part:.8,bf:0}),breakX:()=>0};
const P={x:20,z:0,t:0,rideT:0,ground:true,onFace:1,speed:14,crash:0,vx:12};
test('Punkte: Pocket, Weißwassernähe, Cutback, Air und Combo-Reset',()=>{
 const s=createRideScore(),p={...P};
 s.tick(p,F,1);const close=s.state.points;
 const far=createRideScore();far.tick({...p,x:80},F,1);assert.ok(close>far.state.points);
 p.vx=-12;s.tick(p,F,1);assert.equal(s.state.cutbacks,1);assert.ok(s.state.combo>1);
 const points=s.state.points;s.tick(p,F,1/120,[{t:'land',air:2,spins:360,grade:'perfekt',kite:true,height:4}]);
 assert.ok(s.state.points>points);assert.equal(s.state.longestAir,2);assert.equal(s.state.jumps,1);
 assert.equal(s.summary().topSpeed,50);assert.ok(s.state.combo>1);
 s.tick(p,F,1/120,[{t:'newWave'}]);assert.equal(s.state.combo,1);
 s.tick(p,F,1/120,[{t:'land',air:1,grade:'sauber'}]);assert.ok(s.state.combo>1);
 s.tick(p,F,1/120,[{t:'crash'}]);assert.equal(s.state.combo,1);
});
test('Punkte und Uhr stoppen nach dem Ritt-Ende',()=>{
 const s=createRideScore(),p={...P};s.tick(p,F,1);p.rideEnded=true;s.tick(p,F,1/120,[{t:'rideEnd'}]);
 const prev=s.summary();s.tick(p,F,50,[]);assert.deepEqual(s.summary(),prev);
});
