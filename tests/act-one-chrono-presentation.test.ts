import {DEEP_COMBAT_TUNING as T} from '../src/types/contracts.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createActOneExposure,paintActOneGhosts,paintActOneTracer,resetActOneExposure} from '../src/act-one-chrono-fx.ts';
import {createActOneAftermath,stepActOneAftermath,actOneAftermathShake,paintActOneAftermath} from '../src/act-one-aftermath.ts';
import {drawHeavyMarat,type HeavyPose} from '../src/heavy-marat.ts';
import {createCombat,stepCombat} from '../src/act-one-combat.ts';

class Pen{
 globalAlpha=1;globalCompositeOperation='source-over';imageSmoothingEnabled=false;fillStyle='';
 blobs:{x:number;y:number;w:number;h:number;col:string}[]=[];
 copies:number[][]=[];canvas:{ownerDocument?:unknown}={};
 st:[number,string,string][]=[];
 save(){this.st.push([this.globalAlpha,this.globalCompositeOperation,this.fillStyle]);}
 restore(){[this.globalAlpha,this.globalCompositeOperation,this.fillStyle]=this.st.pop()!;}
 clearRect(){}
 fillRect(x:number,y:number,w:number,h:number){this.blobs.push({x,y,w,h,col:this.fillStyle});}
 drawImage(_:unknown,...pos:number[]){this.copies.push(pos);}
 as(){return this as unknown as CanvasRenderingContext2D;}
}
test('the implant contour starts on contact, survives hit stop and disappears on cancel',()=>{
 const s=createCombat('quiet'),p=s.player,fx=createActOneAftermath();
 stepActOneAftermath(fx,{room:s.room,floor:p.y,clockMs:0});
 s.guards[0].x=p.x+23;
 const draw=(reducedMotion=false)=>{
  const c=new Pen();
  paintActOneAftermath(c.as(),fx,{pass:'front',cameraX:0,strike:{player:p,chip:s.chip},reducedMotion});
  return c.blobs;
 };
 stepCombat(s,{attack:true});assert.equal(draw().length,0);
 for(let i=0;i<T.attackStartupFrames;i++)stepCombat(s);assert.ok(s.hitStopTicks>0);
 const ink=draw();assert.ok(ink.length>draw(true).length&&draw(true).length>0);
 while(s.hitStopTicks){stepCombat(s);assert.deepEqual(draw(),ink)}
 stepCombat(s,{dash:true});assert.equal(draw().length,0);
});
test('a lunge leaves short world-anchored impressions, then fades after recovery',()=>{
 const c=new Pen(),exp=createActOneExposure();
 c.canvas.ownerDocument={createElement:()=>({getContext:()=>new Pen()})};
 const show=(tick:number,x:number,stroke?:'force')=>{
  c.copies=[];
  paintActOneGhosts(c.as(),exp,{tick,x,y:150,cameraX:20,chrono:false,stroke,paint:()=>{}});
  return c.copies.length;
 };
 assert.equal(show(1,60,'force'),0);assert.equal(show(2,80,'force'),1);
 assert.equal(show(3,96,'force'),2);assert.equal(show(4,108),3);
 assert.equal(show(10,108),0);
});
test('six actual timed cels survive a camera pan and turn, but not a retry or reduced-motion toggle',()=>{
 const c=new Pen(),exp=createActOneExposure();let allocations=0,poses=0;
 c.canvas.ownerDocument={createElement(){allocations++;const q=new Pen();return {getContext:()=>q}}};
 const draw=(tick:number,x:number,cam=0,rm=false)=>paintActOneGhosts(c.as(),exp,{tick,x,y:159,cameraX:cam,chrono:true,reducedMotion:rm,
  paint:(ctx,ox,oy)=>{poses++;ctx.fillRect(ox-4+(tick%2),oy-29,8,29);}});
 for(let i=0;i<=18;i++)draw(i,70+i*2);
 assert.equal(exp.size,6);assert.equal(allocations,6);assert.equal(poses,7);
 c.copies=[];draw(20,108,50);const right=c.copies.map(q=>q[0]);assert.equal(right.length,6);
 c.copies=[];draw(20,108,60);assert.deepEqual(c.copies.map(q=>q[0]),right.map(x=>x-10));assert.equal(poses,7,'rendering twice does not record twice');
 draw(21,102,60);assert.equal(poses,8);draw(22,100,60,true);assert.equal(exp.size,0);
 resetActOneExposure(exp);draw(0,3);assert.equal(allocations,6,'reuse existing surfaces after retry');
});
test('thrown and reflected tracers follow measured travel vector, not actor facing or camera motion',()=>{
 function trace(vx:number,vy:number,chrono:boolean,thrown=false){const c=new Pen();paintActOneTracer(c.as(),{x:88,y:90,vx,vy,chrono,thrown,reflected:true});return c.blobs;}
 const up=trace(0,-4,true),left=trace(-4,0,true),normal=trace(0,-4,false),thrown=trace(3,4,true,true);
 assert.ok(Math.max(...up.map(b=>b.y))>114);assert.ok(Math.max(...left.map(b=>b.x+b.w))>111);
 assert.ok(Math.max(...normal.map(b=>b.y))<100);
 assert.ok(thrown.some(b=>b.x<82&&b.y<83));assert.ok([...up,...left,...thrown].every(b=>Number.isInteger(b.x)&&Number.isInteger(b.y)));
});
test('upward parry shakes upward and quiet arcs contain no lethal smear colours',()=>{
 for(const chip of ['force','quiet'] as const){
  const s=createActOneAftermath();stepActOneAftermath(s,{room:2,floor:184,clockMs:0,chip,events:[{type:'stroke',x:120,y:160,dx:0,dy:-1},{type:'parry',x:120,y:111,dx:0,dy:-1}]});
  assert.deepEqual(actOneAftermathShake(s),[0,-3]);assert.deepEqual(actOneAftermathShake(s,true),[0,0]);
  stepActOneAftermath(s,{room:2,floor:184,clockMs:48,chip});
  const c=new Pen();paintActOneAftermath(c.as(),s,{cameraX:5,pass:'front',hero:{x:123,y:150}});
  const outer=c.blobs.filter(b=>b.col===(chip==='quiet'?'#e0fff0':'#ffa65d'));
  assert.ok(outer.length>0&&outer.some(b=>b.y<110),'directional art follows moving shoulder');
  assert.ok(!c.blobs.some(b=>b.col===(chip==='quiet'?'#ec5b47':'#59e5ed')));
 }
});
test('brass travels one quarter as far in quarter-time and freezes completely in hit-stop',()=>{
 const a=createActOneAftermath(),b=createActOneAftermath();
 for(const s of [a,b])stepActOneAftermath(s,{room:1,floor:184,clockMs:0,worldClockMs:0,events:[{type:'shot',x:110,y:100,facing:-1}]});
 const x=a.casings[0].x;
 for(let i=1;i<=4;i++){
  stepActOneAftermath(a,{room:1,floor:184,clockMs:i*16,worldClockMs:i*16});
  stepActOneAftermath(b,{room:1,floor:184,clockMs:i*16,worldClockMs:i*4});
 }
 assert.ok(Math.abs((a.casings[0].x-x)/(b.casings[0].x-x)-4)<.0001);
 const held=b.casings[0].x;stepActOneAftermath(b,{room:1,floor:184,clockMs:80,worldClockMs:16});assert.equal(b.casings[0].x,held);
});
test('blade and wielding arm actually turn up/down; aim cannot change idle or walking cels',()=>{
 const draw=(pose:HeavyPose,ax?:number,ay?:number,grounded=false)=>{
  const p=new Pen();drawHeavyMarat(p.as(),80,80,{pose,frame:1,age:10,armed:true,chip:'force',reduce:false,facing:1,aimX:ax,aimY:ay,airborne:!grounded});return p.blobs;
 };
 for(const pose of ['idle','walk','run'] as const)assert.deepEqual(draw(pose,0,-1),draw(pose),'standing and walking remain unchanged');
 const blade=(ax:number,ay:number,grounded=false)=>draw('strike',ax,ay,grounded).filter(p=>p.col==='#ffd5a1');
 assert.ok(Math.max(...blade(1,0).map(v=>v.x+v.w))>118);
 assert.ok(Math.min(...blade(0,-1).map(v=>v.y))<25);
 assert.ok(Math.max(...blade(0,1).map(v=>v.y))>88);
 assert.ok(Math.max(...blade(0,1,true).map(v=>v.y))<80,'a downward grounded strike is clipped by the floor');
});
