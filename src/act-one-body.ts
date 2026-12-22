/** Act I hit reactions. Positions are sole anchors in native room pixels; velocities
 * are per world tick. This module never deals damage, awards a KO, or opens a gate. */
import {COMBAT_ROOMS,type CombatState,type CombatGuard,type CombatEvent} from './act-one-combat.ts';
import {DEEP_COMBAT_TUNING as T,type CombatBodyMotion} from './types/contracts.ts';

type Actor=CombatGuard&{body?:CombatBodyMotion};
type Barrier={x:number;y:number;w:number;h:number};
export type WallMark={x:number;y:number;dir:-1|1;lethal:boolean;born:number};
const HW=6,HEIGHT=13,GRAVITY=.28,AIR_DRAG=.978,SLIDE_FRICTION=.18;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const dir=(v:number):-1|1=>v<0?-1:1;
export function guardBody(g:Actor):CombatBodyMotion{
 return g.body??={state:g.mode==='down'?'down':g.stunTicks>0?'prone':'standing',vx:0,vy:0,age:0,dominoed:[]};
}
/** A downed guard still has a moving body. A temporary stumble never becomes
 * permanent just because the actor hit another guard or was flung into a wall. */
export function applyGuardImpulse(s:CombatState,g:Actor,vx:number,vy:number,
 options:{stun?:number;openShield?:boolean}={}):void{
 if(!Number.isFinite(vx)||!Number.isFinite(vy))return;
 const b=guardBody(g);b.vx=clamp(vx,-10,10);b.vy=clamp(vy,-8,7);b.age=0;b.dominoed=[];
 // Ground-level pushes skim the deck. An aerial impact keeps falling even if it
 // arrives horizontally; downward-directed hits never launch upwards by mistake.
 b.state=(b.vy<-.01||!hasSupport(s,g.x,g.y))?'airborne':'sliding';g.kickX=0;
 if(g.mode==='down')return;
 g.stunTicks=Math.max(g.stunTicks||0,options.stun??0);
 if(g.kind==='warden'&&options.openShield)g.shieldOpenTicks=Math.max(g.shieldOpenTicks||0,options.stun??0);
 g.mode='recovery';g.timer=14;g.plateSpent=false;g.lastX=s.player.x;g.alert=Math.max(g.alert,52);
}
function barriers(s:CombatState):Barrier[]{
 const walls=[...COMBAT_ROOMS[s.room].walls];
 for(const d of s.env.doors)if(d.state==='closed')walls.push({x:d.x-3,y:d.y-d.h,w:6,h:d.h});
 return walls;
}
function hasSupport(s:CombatState,x:number,y:number){
 const r=COMBAT_ROOMS[s.room];return Math.abs(r.floor-y)<.05||r.platforms.some(p=>x>=p.x-1&&x<=p.x+p.w+1&&Math.abs(p.y-y)<.05)
  ||r.walls.some(p=>x>=p.x-HW&&x<=p.x+p.w+HW&&Math.abs(p.y-y)<.05)
  ||r.cover.some(p=>x>=p.x-1&&x<=p.x+p.w+1&&Math.abs(p.y-y)<.05);
}
function landing(s:CombatState,x0:number,y0:number,x1:number,y1:number){
 const r=COMBAT_ROOMS[s.room],dy=y1-y0;if(dy<=0)return null;
 let level:number|null=null;
 const consider=(y:number,lo:number,hi:number)=>{if(y0>y+.001||y1<y||level!==null&&y>=level)return;
  const at=x0+(x1-x0)*clamp((y-y0)/dy,0,1);if(at>=lo&&at<=hi)level=y;};
 consider(r.floor,0,r.width);for(const p of r.platforms)consider(p.y,p.x-1,p.x+p.w+1);
 for(const w of r.walls)consider(w.y,w.x-HW,w.x+w.w+HW);
 for(const c of r.cover)consider(c.y,c.x-1,c.x+c.w+1);
 return level as number|null;
}
/** Clip a sweep to its earliest *forward* face, including the stage sides.
 * Actors can walk behind cover, but a flying body arriving at a crate from
 * outside strikes its rim. Initial overlaps remain free to move out. */
function clipSide(s:CombatState,walls:Barrier[],ax:number,ay:number,bx:number,by:number){
 const dx=bx-ax;if(Math.abs(dx)<.0001)return {x:ax,wallX:null as number|null};
 const side=dir(dx),room=COMBAT_ROOMS[s.room];let u=Infinity,wallX:number|null=null;
 const test=(face:number,top:number,bottom:number)=>{
  const edge=face-side*HW,at=(edge-ax)/dx;if(at<-1e-5||at>1||at>=u)return;
  const foot=ay+(by-ay)*Math.max(0,at);if(foot<=top+.05||foot-HEIGHT>=bottom-.05)return;
  u=Math.max(0,at);wallX=face;
 };
 test(side<0?0:room.width,-1000,1000);for(const b of walls)test(side>0?b.x:b.x+b.w,b.y,b.y+b.h);
 return {x:u===Infinity?clamp(bx,HW,room.width-HW):ax+dx*u,wallX};
}
function isBetween(walls:Barrier[],ax:number,bx:number,y:number){
 const left=Math.min(ax,bx),right=Math.max(ax,bx);return walls.some(w=>left<w.x+w.w&&right>w.x&&y>w.y&&y<w.y+w.h);
}
function wallImpact(s:CombatState,g:Actor,x:number,y:number,vx:number,out:CombatEvent[]){
 const side=dir(vx),lethal=g.defeat==='kill';const marks=s.env.wallMarks??=[];
 if(marks.length>=20)marks.shift();marks.push({x:Math.round(x),y:Math.round(y),dir:side,lethal,born:s.worldTime});
 out.push({type:'body-wall',id:g.id,x,y,dx:side,dy:0,facing:side,kind:lethal?'kill':undefined});
 // Only a meaningful impact freezes the game. Resting contact never re-triggers.
 s.hitStopTicks=Math.max(s.hitStopTicks,4);
}
function domino(s:CombatState,walls:Barrier[],g:Actor,b:CombatBodyMotion,ax:number,ay:number,bx:number,by:number,out:CombatEvent[]){
 const dx=bx-ax;if(Math.abs(dx)<.001||Math.abs(b.vx)<1.95)return;
 const side=dir(dx),targets:{g:Actor;t:number}[]=[];
 for(const other of s.guards){
  if(other===g||other.mode==='down'||other.stunTicks>0||guardBody(other).state!=='standing'||b.dominoed.includes(other.id))continue;
  const ahead=(other.x-ax)*side;if(ahead<-1||ahead>Math.abs(dx)+11)continue;
  const t=clamp((ahead-11)/Math.abs(dx),0,1),y=ay+(by-ay)*t-6;
  if(y<other.y-30||y>other.y+2||isBetween(walls,ax,other.x,y))continue;
  targets.push({g:other,t});
 }
 targets.sort((a,b)=>a.t-b.t||a.g.id.localeCompare(b.g.id));
 const first=targets[0]?.g;if(!first)return;
 const inherited=[...b.dominoed,g.id];b.dominoed.push(first.id);
 applyGuardImpulse(s,first,side*Math.max(2.2,Math.abs(b.vx)*.73),-1.25,{stun:T.dominoStunFrames});
 guardBody(first).dominoed=inherited;b.vx*=.63;
 out.push({type:'domino',id:first.id,x:first.x-side*5,y:first.y-14,dx:side,dy:-.2,facing:side});
}
function advance(s:CombatState,walls:Barrier[],g:Actor,dt:number,out:CombatEvent[]){
 const b=guardBody(g);if(b.state==='down')return;
 if(b.state==='standing'){
  if(g.mode==='down')b.state='down';else if(g.stunTicks>0)b.state='prone';return;
 }
 if(b.state==='prone'){
  if(g.mode==='down')b.state='down';else if(g.stunTicks<=0)b.state='standing';return;
 }
 b.age+=dt;const ax=g.x,ay=g.y,vx=b.vx,air=b.state==='airborne';
 let ny=air?ay+b.vy*dt+GRAVITY*dt*dt*.5:ay;
 const sweep=clipSide(s,walls,ax,ay,ax+vx*dt,ny);const nx=sweep.x;
 if(sweep.wallX!==null&&Math.abs(vx)>=2.15)wallImpact(s,g,sweep.wallX,ny-8,vx,out);
 domino(s,walls,g,b,ax,ay,nx,ny,out);
 if(sweep.wallX!==null)b.vx=-vx*.14;
 g.x=nx;
 if(air){
  b.vy=Math.min(7,b.vy+GRAVITY*dt);b.vx*=Math.pow(AIR_DRAG,dt);
  const deck=landing(s,ax,ay,nx,ny);if(deck!==null){ny=deck;b.vy=0;b.state='sliding';}
  else if(ny<13){ny=13;b.vy=Math.max(0,b.vy);}
 }else if(!hasSupport(s,nx,ny)){b.state='airborne';b.vy=.2;}
 else {b.vx=dir(b.vx)*Math.max(0,Math.abs(b.vx)-SLIDE_FRICTION*dt);
  if(Math.abs(b.vx)<.06){b.vx=0;b.vy=0;b.state=g.mode==='down'?'down':g.stunTicks>0?'prone':'standing';}}
 g.y=ny;
}
/** Stable two-sided correction after AI. No impulses on still/pinned corpses,
 * different decks or through a closed partition. Sorted identity breaks exact ties. */
function separate(s:CombatState,walls:Barrier[],dt:number){
 const live=s.guards.filter(g=>g.mode!=='down'&&g.stunTicks<=0&&guardBody(g).state==='standing').sort((a,b)=>a.x-b.x||a.id.localeCompare(b.id));
 for(let i=0;i<live.length-1;i++)for(let j=i+1;j<live.length;j++){
  const a=live[i],b=live[j],space=(a.kind==='warden'?10:8)+(b.kind==='warden'?10:8),gap=b.x-a.x;
  if(gap>=space)break;if(Math.abs(a.y-b.y)>12||isBetween(walls,a.x,b.x,(a.y+b.y)/2-10))continue;
  let correction=Math.min((space-gap)*.5,1.15*dt);
  const safe=(g:Actor,x:number)=>{const clipped=clipSide(s,walls,g.x,g.y,x,g.y).x;return hasSupport(s,g.x,g.y)&&!hasSupport(s,clipped,g.y)?g.x:clipped;};
  // Use the free side when the nearer silhouette is pinned by an edge.
  const old=a.x;a.x=safe(a,a.x-correction);correction+=Math.max(0,correction-(old-a.x));
  b.x=safe(b,b.x+correction);
 }
}
export function stepGuardBodies(s:CombatState,dt:number,out:CombatEvent[]){
 if(!Number.isFinite(dt)||dt<=0||!s.guards.length)return;
 const walls=barriers(s),motionWalls=[...walls,...COMBAT_ROOMS[s.room].cover];
 // A guard may recover on a different catwalk or crate after a domino. If
 // its AI then walks over that lip it falls, rather than walking on the air.
 for(const g of s.guards){const b=guardBody(g);if(b.state==='standing'&&g.mode!=='down'&&!hasSupport(s,g.x,g.y)){
  b.state='airborne';b.age=0;b.vx=g.facing*.35;b.vy=.2;b.dominoed=[];
 }}
 // Set newly created domino victims moving on the *next* world step regardless
 // of array order. This makes a JSON checkpoint mid-collision deterministic.
 const bodies=s.guards.filter(g=>{const b=guardBody(g);return b.state!=='standing'||g.mode==='down'||g.stunTicks>0;})
  .sort((a,b)=>a.id.localeCompare(b.id));
 for(const g of bodies)advance(s,motionWalls,g,dt,out);
 separate(s,walls,dt);
}
