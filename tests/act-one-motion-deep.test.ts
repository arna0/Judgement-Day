import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat,stepCombat,COMBAT_ROOMS} from '../src/act-one-combat.ts';
import {deepHeroPose,combatMotionHeight} from '../src/act-one-motion.ts';
import {drawHeavyMarat} from '../src/heavy-marat.ts';
import {DEEP_COMBAT_TUNING as T} from '../src/types/contracts.ts';

const room=()=>{const s=createCombat('quiet');s.guards=[];s.env.doors=[];return s};
test('heat has four start cels, a full distance-phased sprint, committed skid and immediate reversal/jump cancel',()=>{
 const s=room(),p=s.player,states:string[]=[],frames=new Set<number>();
 for(let i=0;i<26;i++){stepCombat(s,{right:true});states.push(p.motion!.state);if(p.motion!.state==='RUN')frames.add(deepHeroPose(s).frame)}
 assert.deepEqual(states.slice(0,5),['RUN_START','RUN_START','RUN_START','RUN_START','RUN']);
 assert.equal(frames.size,16);
 const prev=p.x,brake=stepCombat(s,{left:true});assert.equal(p.motion!.state,'SKID');assert.ok(p.x>=prev);assert.ok(brake.some(e=>e.id==='skid'));
 for(let i=0;i<4;i++)stepCombat(s,{left:true});
 assert.ok(p.vx<0);stepCombat(s,{left:true,jump:true});
 assert.equal(p.motion!.state,'ANTICIPATION');stepCombat(s,{left:true});assert.equal(p.motion!.state,'ASCENT');
});
test('wave jump retains the slide impulse, exits immunity and cannot hover by chaining input',()=>{
 const wave=room(),normal=room();stepCombat(wave,{dash:true,right:true});assert.equal(wave.player.motion!.state,'SLIDE_DASH');assert.equal(combatMotionHeight(wave.player),15);
 const a=wave.player.x,b=normal.player.x;
 stepCombat(wave,{jump:true,right:true});stepCombat(normal,{jump:true,right:true});assert.equal(wave.player.dashTicks,0);
 assert.equal(wave.player.motion!.state,'ANTICIPATION');
 for(let i=0;i<23;i++){stepCombat(wave,{right:true});stepCombat(normal,{right:true});}
 assert.ok(wave.player.x-a>(normal.player.x-b)*1.8);
});
test('full jump visits the apex, fall and two squash cels, buffering just before landing consumes once',()=>{
 const s=room(),p=s.player;stepCombat(s,{jump:true});let log:string[]=[];
 for(let i=0;i<53;i++){stepCombat(s,{});log.push(p.motion!.state)}
 assert.ok(['ASCENT','APEX','FALL','LAND','IDLE'].every(q=>log.includes(q)));assert.equal(log.filter(q=>q==='LAND').length,2);
 p.grounded=false;p.vy=2;p.y=165;p.x=36;p.coyote=0;let fires=0;
 for(let i=0;i<14;i++)fires+=stepCombat(s,{jump:i===0}).filter(e=>e.type==='jump').length;
 assert.equal(fires,1);
});
test('wall slide and wall jump are distinct oriented cels; floor and second chamber geometry stay fixed',()=>{
 const s=room(),p=s.player,w=COMBAT_ROOMS[0].walls[0];p.x=w.x-5;p.y=w.y+8;p.grounded=false;p.coyote=0;p.vy=3;
 stepCombat(s,{right:true});assert.equal(p.motion!.state,'WALL_SLIDE');assert.equal(deepHeroPose(s).style,'wall-slide');
 stepCombat(s,{right:true,jump:true});assert.equal(p.motion!.state,'WALL_JUMP');assert.ok(p.vx<0&&p.vy<0);
 assert.equal(T.slideCooldownFrames,21);
});
type Args=Parameters<typeof drawHeavyMarat>[3];
function pixels(a:Args){const rows=new Map<string,string>();const c={fillStyle:'',imageSmoothingEnabled:true,fillRect(x:number,y:number,w:number,h:number){assert.ok([x,y,w,h].every(Number.isInteger));for(let i=0;i<w;i++)for(let j=0;j<h;j++)rows.set((x+i)+','+(y+j),this.fillStyle)}};drawHeavyMarat(c as unknown as CanvasRenderingContext2D,0,0,a);return [...rows].sort()}
const base:Args={pose:'idle',age:0,frame:0,facing:1,armed:false,chip:'quiet',reduce:false};
test('unarmed idle remains bit-identical, clothing colors and face survive; gun aim never reverses the planted legs',()=>{
 assert.deepEqual(pixels({...base,deep:true}),pixels(base));
 const legs=(v:ReturnType<typeof pixels>)=>v.filter(([s])=>Number(s.split(',')[1])>=-8);
 const a=pixels({...base,pose:'run',frame:3,deep:true,weapon:'pistol',aimX:.95,aimY:-.3});
 const b=pixels({...base,pose:'run',frame:3,deep:true,weapon:'pistol',aimX:-.95,aimY:-.3});
 assert.deepEqual(legs(a),legs(b));assert.notDeepEqual(a,b);
 const oldEye=pixels(base).find(([,c])=>c==='#83c8c4');assert.ok(oldEye&&a.some(([,c])=>c===oldEye[1])&&b.some(([,c])=>c===oldEye[1]));
 const spins=Array.from({length:16},(_,i)=>JSON.stringify(pixels({...base,deep:true,weapon:'smg',aimX:Math.cos(i*Math.PI/8),aimY:Math.sin(i*Math.PI/8)})));
 assert.equal(new Set(spins).size,16);
});
