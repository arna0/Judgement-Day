/** Act I real-time presentation only. No camera/FX value is serialized into the encounter.
 * Integer world translation is shared by input, sprites, retrospective cels and markers. */
import {COMBAT_ROOMS,combatCameraX,type CombatState} from './act-one-combat.ts';
import {DEEP_COMBAT_TUNING as T,type CombatWeaponKind} from './types/contracts.ts';
import {chronoRaster} from './act-one-chrono-fx.ts';
type Pen=CanvasRenderingContext2D;
type Pt={x:number;y:number};
type Hit=Pt&{type:string;dx?:number;dy?:number;combo?:number;weapon?:CombatWeaponKind;pointBlank?:boolean;via?:string;kind?:string};
const W=384,H=216,clamp=(x:number,l:number,h:number)=>Math.min(h,Math.max(l,x));
export type CombatView={room:number;lead:number;camera:number;width:number;height:number;left:number;top:number;zoomAt:number;parryZoom:number;absoluteZoomAt:number;flashAt:number;lastFlash:number;flash:boolean;contact?:Pt;recoilAt:number;busyUntil:number;rx:number;ry:number;emptyUntil:number;tick:number};
export const createCombatView=():CombatView=>({room:-1,lead:0,camera:0,width:W,height:H,left:0,top:0,zoomAt:-999,parryZoom:1,absoluteZoomAt:-999,flashAt:-999,lastFlash:-999,flash:false,recoilAt:-999,busyUntil:-999,rx:0,ry:0,emptyUntil:-999,tick:-1});
/** Mouse coordinates are undo-projected through exactly the last image the player saw. */
export function viewPoint(p:Pt,v:CombatView):Pt{return {x:(p.x-v.camera)*v.width/W+v.left,y:p.y*v.height/H+v.top}}
export function worldPoint(p:Pt,v:CombatView):Pt{return {x:(p.x-v.left)*W/v.width+v.camera,y:(p.y-v.top)*H/v.height}}
export function stepCombatView(v:CombatView,s:CombatState,tick:number,cursor:Pt|null,reduced:boolean,events:readonly Hit[]){
 if(v.room!==s.room||tick<v.tick){Object.assign(v,createCombatView());v.room=s.room}
 const p=s.player,r=COMBAT_ROOMS[s.room],base=combatCameraX(s);
 if(combatIsBusy(s,true))v.busyUntil=tick+18;
 if(v.tick!==tick){
  const relative=cursor?cursor.x-(p.x-base):0;
  const target=reduced?0:Math.sign(relative)*Math.min(40,Math.max(0,Math.abs(relative)-12)*.40);
  v.lead=reduced?0:v.lead+(target-v.lead)*.14;
  v.camera=Math.round(clamp(base+v.lead,0,Math.max(0,r.width-W)));v.tick=tick;
 }
 for(const e of events){
  const heavy=e.type==='parry'||e.type==='absolute-parry'||e.type==='body-wall'||e.type==='hit'&&(e.combo===2||e.pointBlank===true||e.via==='takedown');
  if(!reduced&&heavy&&s.hitStopTicks>0&&tick-v.lastFlash>=30){
   v.flashAt=v.lastFlash=tick;v.contact={x:e.x,y:e.y};
  }
  if(e.type==='parry'||e.type==='clash'||e.type==='takedown')v.zoomAt=tick;
  if(e.type==='absolute-parry')v.absoluteZoomAt=tick;
  if(e.type==='weapon-empty')v.emptyUntil=tick+24;
  const n=e.type==='absolute-parry'?4:e.type==='body-wall'||e.type==='parry'||e.type==='clash'||e.pointBlank?3:e.type==='hit'||e.type==='door-impact'?2:e.type==='weapon-shot'?(e.weapon==='shotgun'?3:1):e.type==='shot'&&Math.abs(e.x-p.x)<115?1:0;
  if(n&&(!events.some(x=>x.type==='parry'||x.type==='absolute-parry'||x.type==='body-wall')||heavy)){
   const [x,y]=[e.dx??p.facing,e.dy??0],l=Math.hypot(x,y)||1;
   v.recoilAt=tick;v.rx=x*n/l;v.ry=y*n/l;
  }
 }
 v.flash=!reduced&&s.hitStopTicks>0&&tick-v.flashAt>=0&&tick-v.flashAt<2;
 const baseZ=reduced?1:1+.06*Math.max(0,1-(tick-v.zoomAt)/7.2);
 const slowTicks=s.parrySlowTicks??0;
 const absAge=tick-v.absoluteZoomAt;
 const absBoost=!reduced&&absAge>=0&&absAge<=26?.22*(1-absAge/26):0;
 const slowBoost=!reduced&&slowTicks>0?.14*Math.min(1,slowTicks/7):0;
 const targetBoost=Math.max(absBoost,slowBoost);
 let z=baseZ;
 if(!reduced&&(targetBoost>0||v.parryZoom>1.002)){
  const goal=Math.max(baseZ,1+targetBoost);
  v.parryZoom=v.parryZoom+(goal-v.parryZoom)*(goal>v.parryZoom?.42:.22);
  if(targetBoost===0&&baseZ<=1&&v.parryZoom<1.004)v.parryZoom=1;
  z=Math.max(baseZ,v.parryZoom);
 }else v.parryZoom=1;
 v.width=Math.round(W*z);v.height=Math.round(H*z);
 const a=tick-v.recoilAt,amplitude=reduced||a<0||a>4?0:[1,-.55,.26,-.11,0][a]??0;
 if(v.parryZoom>1.004&&v.width>W){
  const fx=clamp(p.x-v.camera,0,W)/W,fy=clamp(p.y-18,0,H)/H;
  const cx=clamp(Math.round((W-v.width)*fx),W-v.width,0);
  const cy=clamp(Math.round((H-v.height)*fy),H-v.height,0);
  v.left=Math.round(cx+v.rx*amplitude);v.top=Math.round(cy+v.ry*amplitude);
 }else{
  v.left=Math.round((W-v.width)/2+v.rx*amplitude);v.top=Math.round((H-v.height)/2+v.ry*amplitude);
 }
}
const surfaces=new WeakMap<Pen,{canvas:HTMLCanvasElement;ctx:Pen}>();
function backing(c:Pen){
 let surface=surfaces.get(c);if(surface)return surface;
 const canvas=c.canvas.ownerDocument.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)return;
 ctx.imageSmoothingEnabled=false;surface={canvas,ctx};surfaces.set(c,surface);return surface;
}
/** Snap the two-frame exposure to the actual point of contact, including the
 * recoil transform. Keep the level and the HUD readable around it. */
function impactFrame(c:Pen,v:CombatView){
 if(!v.contact)return;
 const {x,y}=viewPoint(v.contact,v),first=v.tick===v.flashAt;
 const length=first?36:23;
 const mag=Math.hypot(v.rx,v.ry)||1,dx=v.rx/mag,dy=v.ry/mag;
 c.fillStyle='#060e21';c.globalAlpha=first?.56:.32;c.fillRect(0,0,W,H);
 c.globalCompositeOperation='difference';
 chronoRaster(c,'#badbea',.78,x-dx*length,y-dy*length-1,x+dx*length,y+dy*length-1,3);
 c.globalCompositeOperation='source-over';
 chronoRaster(c,'#f9ffee',1,x-dx*length*.48,y-dy*length*.48,x+dx*length*1.25,y+dy*length*1.25);
 chronoRaster(c,'#95e4ee',.93,x-dy*12,y+dx*12,x+dy*12,y-dx*12);
 chronoRaster(c,'#fffade',1,x-3,y-3,x+3,y+3,2);
 chronoRaster(c,'#fffade',1,x+3,y-3,x-3,y+3,2);
}
/** Nearest-neighbor transform after native rasterization keeps pixel edges crisp. */
export function finishCombatFrame(c:Pen,v:CombatView){
 if(!v.flash&&v.left===0&&v.top===0&&v.width===W&&v.height===H)return;
 const b=backing(c);if(!b)return;b.ctx.drawImage(c.canvas,0,0);
 c.save();c.imageSmoothingEnabled=false;c.fillStyle='#070811';c.fillRect(0,0,W,H);
 c.drawImage(b.canvas,v.left,v.top,v.width,v.height);
 if(v.flash)impactFrame(c,v);
 c.restore();
}
export type KeyTarget=Pt&{id:string;key:'E'|'J';label:string;footX:number;footY:number};
export function combatIsBusy(s:CombatState,threats=false){
 const p=s.player;
 if(p.dashTicks>0||p.attackTicks>0||p.takedownTicks>0||s.hitStopTicks>0)return true;
 if(s.projectiles.some(b=>Math.hypot(b.x-p.x,b.y-(p.y-(p.crouched?9:16)))<=63))return true;
 return threats&&(s.guards.some(g=>(g.mode==='windup'||g.mode==='alert')&&g.stunTicks<=0&&Math.abs(g.x-p.x)<132)||s.drones.some(d=>!d.disabled&&d.laserTicks>0&&Math.abs(d.x-p.x)<150));
}
export function nearKeyGlyph(s:CombatState,target:KeyTarget|null):KeyTarget|null{
 if(!target||combatIsBusy(s)||Math.hypot(s.player.x-target.footX,s.player.y-target.footY)>T.interactGlyphRange)return null;
 return target;
}
const font:Record<string,string[]>={
 E:['111','100','110','100','111'],J:['011','001','001','101','010'],
 П:['111','101','101','101','101'],У:['101','101','011','001','110'],С:['111','100','100','100','111'],Т:['111','010','010','010','010'],О:['111','101','101','101','111'],
};
function inkText(c:Pen,label:string,x:number,y:number,col:string){
 c.fillStyle=col;for(const ch of label){const rows=font[ch];if(rows)for(let j=0;j<5;j++)for(let i=0;i<3;i++)if(rows[j][i]==='1')c.fillRect(x+i,y+j,1,1);x+=4}
}
export function paintKeyGlyph(c:Pen,x:number,y:number,key:'E'|'J'){
 const n=T.interactGlyphSize,l=Math.round(x)-5,t=Math.round(y)-10;
 c.save();c.fillStyle='#363447';c.fillRect(l+1,t,n-2,n);c.fillRect(l,t+1,n,n-2);
 c.fillStyle='#13202a';c.fillRect(l+1,t+1,n-2,n-2);c.fillStyle='#c9bba5';c.fillRect(l+2,t,n-4,1);
 inkText(c,key,l+4,t+3,'#ffe0b1');c.restore();
}
export function paintEmptyStamp(c:Pen,x:number,y:number){const l=Math.round(x)-9,t=Math.round(y);c.save();inkText(c,'ПУСТО',l+1,t+1,'#111923');inkText(c,'ПУСТО',l,t,'#edd1a0');c.restore()}
type LooseWeapon=Pt&{kind:CombatWeaponKind;state:string;angle:number};
/** Silhouettes are tiny native sprites, rotated only while the loose item is in flight. */
export function paintLooseWeapon(c:Pen,w:LooseWeapon,camera:number){
 const x=Math.round(w.x-camera),y=Math.round(w.y);if(x< -16||x>400)return;
 const a=w.state==='thrown'||Math.abs(w.angle)>.01?w.angle:0,dx=Math.cos(a),dy=Math.sin(a);
 const line=(col:string,u:number,v:number,U:number,V:number,n=1)=>chronoRaster(c,col,1,x+dx*u-dy*v,y+dy*u+dx*v,x+dx*U-dy*V,y+dy*U+dx*V,n);
 c.save();const length=w.kind==='pistol'?4:w.kind==='shotgun'?8:6;
 if(w.state==='loose'){
  c.fillStyle='#f6d48f';c.globalAlpha=.32;c.fillRect(x-length-1,y-2,length*2+3,5);c.globalAlpha=1;
 }
 line('#0f1423',-length,0,length,0,3);line('#b4c8d1',-length,0,length,0);
 line('#4c5767',-1,1,-2,3,2);line('#c59f7e',-2,1,-3,3);
 if(w.kind==='shotgun')line('#e3be8f',0,1,4,1);else if(w.kind==='smg')line('#9cb5cc',1,1,2,4);
 c.restore();
}
