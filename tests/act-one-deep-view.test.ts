import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat} from '../src/act-one-combat.ts';
import {createCombatView,stepCombatView,viewPoint,worldPoint,combatIsBusy,nearKeyGlyph,paintKeyGlyph} from '../src/act-one-combat-view.ts';

test('cursor lead eases to 40 native pixels and the input transform exactly inverts the rendered stage',()=>{
 const s=createCombat('quiet');s.room=2;s.player.x=320;
 const v=createCombatView();
 for(let k=1;k<=120;k++)stepCombatView(v,s,k,{x:380,y:160},false,[]);
 assert.equal(v.camera,210);
 s.hitStopTicks=5;stepCombatView(v,s,121,{x:380,y:160},false,[{type:'parry',x:360,y:135,dx:.6,dy:-.8}]);
 assert.ok(v.width>384&&v.width<=408);assert.ok(v.flash);
 const at={x:353.5,y:133.75},p=worldPoint(viewPoint(at,v),v);assert.ok(Math.abs(at.x-p.x)+Math.abs(at.y-p.y)<1e-7);
 for(let k=122;k<132;k++){stepCombatView(v,s,k,null,false,[]);if(k>=123)assert.equal(v.flash,false)}
 assert.equal(v.width,384);
 stepCombatView(v,s,133,{x:0,y:190},true,[{type:'parry',x:340,y:140,dx:-1,dy:0}]);
 assert.equal(v.flash,false);assert.equal(v.camera,170);assert.equal(v.width,384);
});
test('the impact cut never escapes hit stop or reduced-motion mode; repeated hits cannot strobe',()=>{
 const s=createCombat('force'),v=createCombatView(),hit={type:'body-wall',x:70,y:153,dx:1,dy:0};
 stepCombatView(v,s,1,null,false,[hit]);assert.equal(v.flash,false);
 s.hitStopTicks=4;stepCombatView(v,s,20,null,false,[hit]);assert.equal(v.flash,true);
 s.hitStopTicks=0;stepCombatView(v,s,21,null,false,[]);assert.equal(v.flash,false);
 s.hitStopTicks=5;stepCombatView(v,s,28,null,false,[hit]);assert.equal(v.flash,false);
 stepCombatView(v,s,66,null,false,[hit]);assert.equal(v.flash,true);
});
test('glyph has 11x11 native bounds and uses interaction anchor, not the elevated label or stale DOM target',()=>{
 const s=createCombat('force'),p=s.player,target={id:'bottle',key:'E' as const,label:'Поднять бутылку',x:89,y:181,footX:89,footY:184};
 p.x=60;p.y=184;assert.equal(nearKeyGlyph(s,target),null);p.x=61;assert.equal(nearKeyGlyph(s,target),target);
 p.x=89;p.y=122;assert.equal(nearKeyGlyph(s,target),null);p.y=184;
 p.dashTicks=4;assert.equal(nearKeyGlyph(s,target),null);p.dashTicks=0;
 p.attackTicks=3;assert.equal(nearKeyGlyph(s,target),null);p.attackTicks=0;
 s.projectiles.push({id:7,owner:'guard',x:97,y:167,vx:-5,vy:0,ttl:45,reflected:false});assert(combatIsBusy(s));assert.equal(nearKeyGlyph(s,target),null);
 s.projectiles=[];const rects:number[][]=[];const pen={fillRect(...r:number[]){rects.push(r)},save(){},restore(){}};
 paintKeyGlyph(pen as unknown as CanvasRenderingContext2D,100,100,'E');
 assert.ok(rects.length>4);assert.equal(Math.max(...rects.map(r=>r[0]+r[2]))-Math.min(...rects.map(r=>r[0])),11);
 assert.equal(Math.max(...rects.map(r=>r[1]+r[3]))-Math.min(...rects.map(r=>r[1])),11);
});

import {paintActOneTracer} from '../src/act-one-chrono-fx.ts';
import {ActOneAudio} from '../src/act-one-fx.ts';
test('every gameplay round has a 4x2 white head and a persistent 18–24px wake at normal and quarter speed',()=>{
 for(const reducedMotion of [false,true])for(const chrono of [false,true])for(const facing of [-1,1]){
  const rects:{x:number;y:number;w:number;h:number;color:string}[]=[];
  const pen={fillStyle:'',globalAlpha:1,fillRect(x:number,y:number,w:number,h:number){rects.push({x,y,w,h,color:this.fillStyle})},save(){},restore(){}};
  paintActOneTracer(pen as unknown as CanvasRenderingContext2D,{x:100,y:100,vx:facing*4,vy:0,chrono,reducedMotion,readable:true});
  assert.ok(rects.some(r=>r.color==='#fff9ed'&&r.w===4&&r.h===2));
  const edge=rects.filter(r=>r.color==='#b64135'),rear=facing===1?100-Math.min(...edge.map(r=>r.x)):Math.max(...edge.map(r=>r.x+r.w))-100;
  assert.ok(rear>=18&&rear<=25);assert.ok(rects.every(r=>[r.x,r.y,r.w,r.h].every(Number.isInteger)));
 }
});
test('combo impact pitch climbs with fast real contacts (never twice in one tick) and resets independently of story audio',()=>{
 const audio=new ActOneAudio(),pitches:number[]=[];audio.play=(_cue,pitch=1)=>{pitches.push(pitch)};
 [10,15,15,29,39,49,59,120].forEach(t=>audio.playCombo('stun',t));
 assert.equal(pitches.length,7);assert.deepEqual(pitches.slice(0,5),[0,.85,1.7,2.55,3.4].map(x=>2**(x/12)));
 assert.equal(pitches[5],pitches[4]);assert.equal(pitches[6],1);audio.resetCombo();audio.playCombo('lethal',121);assert.equal(pitches[7],1);
});
