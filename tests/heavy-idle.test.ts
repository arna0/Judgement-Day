import test from 'node:test';
import assert from 'node:assert/strict';
import {drawCharacter} from '../src/characters.ts';
import {drawHeavyMarat,type HeavyPose} from '../src/heavy-marat.ts';
import {createHeroFxState,stepHeroFx} from '../src/hero-fsm.ts';
function frame(pose:HeavyPose,facing=1,frame=0,age=0){
 const pixels:{x:number;y:number;color:string}[]=[];
 const c={fillStyle:'',imageSmoothingEnabled:true,fillRect(x:number,y:number,w:number,h:number){for(let i=0;i<w;i++)for(let j=0;j<h;j++)pixels.push({x:x+i,y:y+j,color:this.fillStyle});}};
 drawHeavyMarat(c as unknown as CanvasRenderingContext2D,87,82,{pose,frame,age,facing,chip:'quiet',armed:false,reduce:false});
 const face=pixels.filter(p=>p.color==='#83c8c4');
 const belt=pixels.find(p=>p.color==='#b09d7f');
 const feet=pixels.filter(p=>p.y===81);
 assert.ok(face.length&&belt&&feet.length);
 return {face:face[0].x,belt:belt.x,footCenter:(Math.min(...feet.map(p=>p.x))+Math.max(...feet.map(p=>p.x)))/2,
  silhouette:JSON.stringify(pixels)};
}
test('standing stays upright at all three breathing keys',()=>{
 for(const facing of [-1,1])for(const key of [0,1,2]){
  const upright=frame('idle',facing,key);
  assert.ok(Math.abs(upright.face-upright.footCenter)<=6,JSON.stringify(upright));
 }
})

test('a long movement hold keeps all eight running cels upright and distinct',()=>{
 for(const facing of [-1,1]){
  const fx=createHeroFxState(),cels=new Map<number,string>();
  for(let tick=0;tick<66;tick++){
   const motion=stepHeroFx(fx,{tick,room:0,x:36+facing*tick*1.84,y:186,vy:0,facing,
    grounded:true,moving:tick>0,dash:false,attackSerial:0,reduce:false});
   if(motion.pose!=='run')continue;
   const raster=frame(motion.pose,motion.facing,motion.frame,motion.age);
   const lean=(raster.face-raster.belt)*motion.facing;
   assert.ok(Math.abs(lean)<=3,
    `running cel ${motion.frame} puts the head ${lean}px ahead of the pelvis`);
   cels.set(motion.frame,raster.silhouette);
  }
  assert.equal(cels.size,8);
  assert.equal(new Set(cels.values()).size,8);
 }
});
test('releasing or changing direction does not reintroduce the hinged-hips pose',()=>{
 for(const facing of [-1,1])for(const key of [0,1]){
  const p=frame('brake',facing,key);
  assert.ok(Math.abs(p.face-p.belt)<=2,'the leading foot brakes while the torso stays over the pelvis');
 }
});

test('standing Marat is on Ada’s scale in a fitted vest, with one metal and one warm arm',()=>{
 const capture=(draw:(c:CanvasRenderingContext2D)=>void)=>{
  const pixels:{x:number;y:number;ink:string}[]=[];
  const c={fillStyle:'',imageSmoothingEnabled:true,fillRect(x:number,y:number,w:number,h:number){
   for(let i=0;i<w;i++)for(let j=0;j<h;j++)pixels.push({x:x+i,y:y+j,ink:this.fillStyle});
  }};
  draw(c as unknown as CanvasRenderingContext2D);return pixels;
 };
 const ada=capture(c=>drawCharacter(c,87,82,{kind:'ada',reduce:true}));
 const marat=capture(c=>drawHeavyMarat(c,87,82,{pose:'idle',frame:0,age:0,facing:1,chip:'quiet',armed:false,reduce:true}));
 const height=(p:typeof ada)=>Math.max(...p.map(q=>q.y))-Math.min(...p.map(q=>q.y))+1;
 assert.ok(Math.abs(height(marat)-height(ada))<=2,`Marat ${height(marat)}px; Ada ${height(ada)}px`);
 assert.ok(marat.every(p=>p.x>=77&&p.x<=99),'standing silhouette stays local');
 const vest=marat.filter(p=>['#42484a','#666d6a','#515756'].includes(p.ink));
 assert.ok(vest.length>=20&&vest.every(p=>p.y<=73),'fitted vest remains visible above the waist');
 const limb=(p:typeof marat)=>p.filter(q=>['#7f8788','#a2a7a3','#b2b4a9'].includes(q.ink));
 const reverse=capture(c=>drawHeavyMarat(c,87,82,{pose:'idle',frame:0,age:0,facing:-1,chip:'quiet',armed:false,reduce:true}));
 assert.ok(limb(marat).length>0);
 assert.ok(limb(reverse).length>limb(marat).length,'the same metal arm comes into foreground on the reverse profile');
 assert.ok(marat.some(p=>p.ink==='#aa7e68')&&reverse.some(p=>p.ink==='#aa7e68'),'the other arm remains skin');
});

test('all six walking cels keep the torso upright over the belt',()=>{
 const results=new Set<string>();
 for(const facing of [-1,1])for(let frame=0;frame<6;frame++){
  const pixels:{x:number;y:number;ink:string}[]=[];
  const ctx={fillStyle:'',imageSmoothingEnabled:true,fillRect(x:number,y:number,w:number){
   for(let i=0;i<w;i++)pixels.push({x:x+i,y,ink:this.fillStyle});
  }};
  drawHeavyMarat(ctx as unknown as CanvasRenderingContext2D,87,82,{pose:'walk',frame,age:0,facing,chip:'quiet',armed:false,reduce:false});
  const eye=pixels.find(p=>p.ink==='#83c8c4'),belts=pixels.filter(p=>p.ink==='#b09d7f');
  assert.ok(eye&&belts.length);
  assert.ok(belts.some(p=>Math.abs(p.x-eye.x)<=2),'waist stays below the head on the walking cycle');
  assert.ok(pixels.some(p=>p.y===81),'a boot still contacts the floor');
  results.add(JSON.stringify(pixels));
 }
 assert.equal(results.size,12);
});
