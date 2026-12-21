import test from 'node:test';
import assert from 'node:assert/strict';
import {drawHeavyMarat,type HeavyPose} from '../src/heavy-marat.ts';
import {drawCharacter} from '../src/characters.ts';

type Pixel={x:number;y:number;color:string};
function capture(draw:(ctx:CanvasRenderingContext2D)=>void):Pixel[]{
 const pixels:Pixel[]=[];
 const ctx={
  fillStyle:'',imageSmoothingEnabled:true,globalAlpha:1,globalCompositeOperation:'source-over',
  fillRect(x:number,y:number,w:number,h:number){
   if(this.globalAlpha!==1||this.globalCompositeOperation!=='source-over')return;
   for(let j=0;j<h;j++)for(let i=0;i<w;i++)pixels.push({x:x+i,y:y+j,color:this.fillStyle});
  },
 };
 draw(ctx as unknown as CanvasRenderingContext2D);
 return pixels;
}
function hero(pose:HeavyPose,frame=0,age=0,reduce=false){
 return capture(c=>drawHeavyMarat(c,87,82,{pose,frame,age,reduce,facing:1,chip:'quiet',armed:false}));
}
const xs=(p:Pixel[],y:number)=>p.filter(q=>q.y===y).map(q=>q.x);
test('heel and toe cels touch the same line with visibly different contact edges',()=>{
 const strike=hero('walk',0),push=hero('walk',2),plant=hero('walk',1);
 assert.ok(Math.max(...xs(strike,80))>Math.max(...xs(strike,81)),'lifting toe reveals the heel contact');
 assert.ok(Math.min(...xs(push,81))>Math.min(...xs(push,80)),'heel lifts during the toe push');
 assert.ok(xs(plant,81).length>=6,'loading flattens the sole');
});
test('upright idle has three restrained holds, all with the same boot footprint',()=>{
 const poses=[0,85,119].map(age=>hero('idle',0,age));
 assert.equal(new Set(poses.map(p=>JSON.stringify(p))).size,3);
 for(const q of poses){
  assert.deepEqual(xs(q,81),xs(poses[0],81));
  assert.ok(Math.min(...q.map(p=>p.y))>=46&&Math.min(...q.map(p=>p.y))<=49);
 }
 assert.deepEqual(hero('idle',0,0,true),hero('idle',0,119,true));
});
test('Ada occasionally looks across the street without moving her soles',()=>{
 const ada=(tick:number,reduce=false)=>capture(c=>drawCharacter(c,100,100,{kind:'ada',tick,reduce,near:false}));
 const ordinary=ada(172),glance=ada(184);
 assert.notDeepEqual(ordinary.filter(p=>p.y<75),glance.filter(p=>p.y<75));
 assert.deepEqual(xs(ordinary,99),xs(glance,99));
 assert.deepEqual(ada(172,true),ada(184,true));
});
