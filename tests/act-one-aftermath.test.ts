import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createActOneAftermath,resetActOneAftermath,stepActOneAftermath,paintActOneAftermath,
  actOneAftermathShake,playActOneAftermathAudio,paintActOneRainContact,
  type ActOneAftermath,type ActOneAftermathStep,type ActOneEffectEvent,
} from '../src/act-one-aftermath.ts';
import type { ActOneFxCue } from '../src/act-one-fx.ts';
const base={room:2,floor:184,clockMs:0};
const e=(type:string,x:number,y:number,more:Partial<ActOneEffectEvent>={})=>({type,x,y,...more});
const tick=(s:ActOneAftermath,patch:Partial<ActOneAftermathStep>={})=>stepActOneAftermath(s,{...base,...patch});
const simulate=(s:ActOneAftermath,to:number,patch:Partial<ActOneAftermathStep>={})=>{
 let at=(s.lastClock??0)+16.667;const notes:string[]=[];
 for(;at<=to;at+=16.667)notes.push(...tick(s,{...patch,clockMs:at}));
 return notes;
};
type Draw={ink:string;xy:number[];a:number;op:'rect'|'copy';composition:string};
class Pen{
 globalAlpha=.82; imageSmoothingEnabled=true; globalCompositeOperation='source-over';fillStyle='violet';canvas={};
 draws:Draw[]=[]; stack:[number,boolean,string,string][]=[];
 save(){this.stack.push([this.globalAlpha,this.imageSmoothingEnabled,this.globalCompositeOperation,this.fillStyle]);}
 restore(){[this.globalAlpha,this.imageSmoothingEnabled,this.globalCompositeOperation,this.fillStyle]=this.stack.pop()!;}
 fillRect(...xy:number[]){this.draws.push({ink:this.fillStyle,xy,a:this.globalAlpha,op:'rect',composition:this.globalCompositeOperation})}
 drawImage(_src:unknown,...xy:number[]){this.draws.push({ink:this.fillStyle,xy,a:this.globalAlpha,op:'copy',composition:this.globalCompositeOperation})}
 as(){return this as unknown as CanvasRenderingContext2D;}
 render(s:ActOneAftermath,pass:'back'|'front',cameraX:number,reducedMotion=false){
  paintActOneAftermath(this.as(),s,{cameraX,pass,reducedMotion});
  assert.equal(this.globalAlpha,.82);assert.equal(this.globalCompositeOperation,'source-over');assert.equal(this.imageSmoothingEnabled,true);
  assert.equal(this.fillStyle,'violet');assert.equal(this.stack.length,0);return this.draws;
 }
}
test('brass casing falls onto the actual bridge, makes exactly one ping, then rests until retry',()=>{
 const s=createActOneAftermath(),platforms=[{x:10,y:132,w:210}];
 const shot=Object.freeze(e('shot',143,95,{id:'guard',facing:1}));
 tick(s,{platforms,events:[shot]});
 assert.equal(s.casings.length,1);assert.equal(s.casings[0].x,140);assert.ok(s.casings[0].vx<0);
 const initial=new Pen().render(s,'back',0);
 assert.ok(initial.some(q=>q.ink==='#cb9f63'));
 const notes=simulate(s,1670,{platforms});
 assert.deepEqual(notes,['case-ring']);
 assert.equal(s.casings[0].y,131);assert.ok(s.casings[0].rest);
 const settled=new Pen().render(s,'back',20);
 assert.ok(settled.some(q=>q.ink==='#a88b61'&&q.xy[0]===Math.round(s.casings[0].x-20)));
 simulate(s,15000,{platforms});assert.equal(s.casings.length,1);
 resetActOneAftermath(s);assert.equal(s.casings.length,0);assert.equal(s.room,null);
});
test('corpse shock fades after two seconds, while minor stains survive a pan but not a room change',()=>{
 const s=createActOneAftermath();
 tick(s,{events:[
  e('hit',157,166,{kind:'kill',id:'s1'}),e('hit',181,169,{kind:'ko',id:'s2'}),
  e('drone-crash',236,179,{id:'bad',method:'blade'}),e('drone-crash',291,179,{id:'good',method:'panel'}),
 ]});
 assert.equal(s.shocks.length,1);
 assert.ok(s.marks.some(m=>m.tone==='rust'&&m.x<190));
 assert.ok(s.marks.some(m=>m.tone==='brass'&&m.x>=204&&m.x<=268));
 assert.ok(s.marks.every(m=>m.x<269),'panel disables do not make burn marks');
 assert.notDeepEqual(new Pen().render(s,'back',0),new Pen().render(s,'back',73));
 simulate(s,1790);assert.equal(s.shocks.length,1);
 simulate(s,2200);assert.equal(s.shocks.length,0);assert.ok(s.marks.length>=25);
 tick(s,{room:3,clockMs:2400});assert.deepEqual(s.marks,[]);assert.deepEqual(s.sparks,[]);
});
test('blast lights only its surroundings for 2–3 frames, and reduced motion removes camera shifts',()=>{
 const s=createActOneAftermath();
 tick(s,{events:[e('drone-crash',160,179,{method:'deflect'})]});
 const back=new Pen().render(s,'back',0),light=back.filter(d=>d.composition==='lighter');
 assert.ok(light.length>0);assert.ok(light.every(d=>d.xy[0]>=55&&d.xy[0]+d.xy[2]<=266&&d.a<.1));
 assert.notDeepEqual(actOneAftermathShake(s),[0,0]);assert.deepEqual(actOneAftermathShake(s,true),[0,0]);
 simulate(s,74);assert.ok(new Pen().render(s,'back',0).every(d=>d.composition==='source-over'));assert.deepEqual(actOneAftermathShake(s),[0,0]);
});
test('warning follows slowed world time, and parry never tears the picture in reduced motion',()=>{
 const s=createActOneAftermath(),q=e('drone-tell',150,160,{id:'d',facing:-1});
 tick(s,{worldClockMs:0,events:[q]});
 simulate(s,670,{worldClockMs:200});assert.ok(s.impacts.some(z=>z.kind==='drone-tell'));
 const old=new Pen().render(s,'front',0);assert.ok(old.some(v=>v.ink==='#eeddd0'));
 tick(s,{clockMs:690,worldClockMs:217,events:[e('drone-shot',150,160,{id:'d'}),e('parry',169,162)]});
 assert.ok(s.impacts.every(z=>z.kind!=='drone-tell'));
 assert.ok(new Pen().render(s,'front',0).some(r=>r.op==='copy'));
 assert.ok(new Pen().render(s,'front',0,true).every(r=>r.op!=='copy'));
 const snapshot=JSON.stringify(s.impacts);
 tick(s,{clockMs:800,worldClockMs:217,paused:true,events:[e('shot',199,180)]});
 assert.equal(JSON.stringify(s.impacts),snapshot);
});
test('saturated yet deterministic, bounded effects do not escape the native viewport',()=>{
 const a=createActOneAftermath(),b=createActOneAftermath();
 const events=Array.from({length:70},(_,i)=>e(i%3?'hit':'shot',326+i*2,137+i%11,{kind:i%2?'kill':'ko',facing:i%2?-1:1}));
 for(const s of [a,b]){tick(s,{events});simulate(s,129);}
 assert.deepEqual(a,b);assert.ok(a.marks.length<=208&&a.sparks.length<=124&&a.impacts.length<=36&&a.casings.length<=84);
 for(const pass of ['front','back'] as const){
  const p=new Pen().render(a,pass,25);
  assert.ok(p.every(q=>q.xy.every(Number.isInteger)));
  assert.ok(p.filter(q=>q.op==='rect').every(q=>q.xy[0]>=0&&q.xy[1]>=0&&q.xy[0]+q.xy[2]<=384&&q.xy[1]+q.xy[3]<=216));
 }
 const normal=new Pen(),reduced=new Pen();
 paintActOneRainContact(normal.as(),{clockMs:21,x:151,y:184});
 paintActOneRainContact(reduced.as(),{clockMs:21,x:151,y:184,reducedMotion:true});
 assert.ok(normal.draws.length>0&&normal.draws.every(q=>q.xy[0]>=140&&q.xy[0]<=166&&q.xy[1]<161));assert.deepEqual(reduced.draws,[]);
});
test('a disabled drone routes to one relevant effect; opt-in individual Foley is capped per tick',()=>{
 const seen:ActOneFxCue[]=[],audio={play(c:ActOneFxCue){seen.push(c);}};
 playActOneAftermathAudio(audio,[
  e('drone-tell',30,114),e('drone-down',32,158,{method:'emp'}),e('panel',37,160),
  e('drone-crash',32,180,{method:'panel'}),e('shot',180,150),
 ]);
 assert.deepEqual(seen,['laser','emp','panel','drone-floor']);
 seen.length=0;playActOneAftermathAudio(audio,[e('drone-crash',14,180,{method:'blade'}),e('block',2,183,{id:'door'})]);
 assert.deepEqual(seen,['drone-crash']);
});
