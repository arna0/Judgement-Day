import {drawCharacter} from './characters.ts';
import {drawHeavyMarat,type HeavyPose} from './heavy-marat.ts';
import {drawHeroFX,drawWetReflection,drawSignReflection} from './hero-vfx.ts';
import type {HeroFrame} from './hero-fsm.ts';
type Scene={room:number;x:number;y:number;facing:number;frame:number;chip:string;grounded?:boolean;vy?:number;moving?:boolean;dashTicks?:number;hero?:HeroFrame};
type Tile={canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D};
const W=176,H=128,AX=87,AY=82;
let hero:Tile|undefined,ghost:Tile|undefined,person:Tile|undefined;
function tile(w:number,h:number):Tile{
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas 2D недоступен');ctx.imageSmoothingEnabled=false;
 return {canvas,ctx}
}
const wet=(room:number)=>room===0||room===1||room===3;
export function paintHeroLayer(c:CanvasRenderingContext2D,s:Scene,reduce:boolean,npcX?:number){
 hero??=tile(W,H);
 const {canvas,ctx}=hero;
 const fallback:HeavyPose=(s.dashTicks??0)>0?'dash':s.grounded===false?(Number(s.vy)<0?'rise':'fall'):s.moving?'run':'idle';
 const pose=s.hero?.pose??fallback,age=s.hero?.age??0,facing=s.hero?.facing??s.facing;
 const frame=s.hero?.frame??Math.floor(s.frame/5),armed=s.room===1;
 const params={pose,age,facing,frame,armed,chip:s.chip,reduce,tick:s.frame};
 const x=Math.round(s.x),y=Math.round(s.y);
 ctx.clearRect(0,0,W,H);
 drawHeavyMarat(ctx,AX,AY,{...params,frame:s.hero?.holdVisual?1:frame});
 if(!reduce)drawHeroFX(ctx,AX,AY,params);
 const slot={x,y,anchorX:AX,anchorY:AY,width:W,height:H,room:s.room,tick:s.frame,reduce};
 if(wet(s.room)){
  drawSignReflection(c,s.room,s.frame,reduce);
  drawWetReflection(c,canvas,slot);
 }
 if(npcX!==undefined){
  person??=tile(62,62);const a=person;
  a.ctx.clearRect(0,0,62,62);
  drawCharacter(a.ctx,31,48,{kind:'ada',facing:s.x<npcX?-1:1,tick:s.frame,near:Math.abs(s.x-npcX)<47,reduce});
  if(wet(s.room))drawWetReflection(c,a.canvas,{...slot,x:npcX,y:186,anchorX:31,anchorY:48,width:62,height:62,alpha:.23});
  c.drawImage(a.canvas,npcX-31,138);
 }
 if(pose==='dash'&&!reduce){
  ghost??=tile(W,H);const t=ghost.ctx;
  t.clearRect(0,0,W,H);t.drawImage(canvas,0,0);
  t.save();t.globalCompositeOperation='source-in';t.fillStyle=s.chip==='force'?'#d45c96':'#39cdf7';t.fillRect(0,0,W,H);t.restore();
  c.save();
  for(let i=4;i>=1;i--){c.globalAlpha=.26-i*.04;c.drawImage(ghost.canvas,x-AX-facing*i*8,y-AY+(i>2?1:0))}
  c.restore();
 }
 c.drawImage(canvas,x-AX,y-AY);
}
