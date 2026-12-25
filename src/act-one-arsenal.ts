/** Bounded, deterministic inventory for the four simulated Heat rooms. A magazine is
 * a carried resource; only the equipped magazine or prop crosses the next door. */
import {COMBAT_ROOMS} from './act-one-combat.ts';
import type {CombatEvent,CombatGuard,CombatProjectile,CombatState,Facing} from './act-one-combat.ts';
import {DEEP_COMBAT_TUNING as T} from './types/contracts.ts';
import type {CombatWeapon,CombatWeaponKind} from './types/contracts.ts';
import {doorOccludes,breachWithPulse,handEmission} from './act-one-env.ts';
import {applyGuardImpulse} from './act-one-body.ts';

export type LooseCombatWeapon={id:string;kind:CombatWeaponKind;ammo:number;state:'loose'|'thrown';x:number;y:number;vx:number;vy:number;spin:number;angle:number;age:number;bounces:number;settled:boolean;skipCover:number};
export type ArsenalEvent='weapon-drop'|'weapon-pickup'|'weapon-throw'|'weapon-stun'|'weapon-shot'|'weapon-empty'|'surface-hit'|'takedown';
const magazines={pistol:7,shotgun:4,smg:15} as const;
const cadence={pistol:8,shotgun:19,smg:4} as const;
const sign=(x:number,d:Facing):Facing=>x<-.0001?-1:x>.0001?1:d;
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
type Box={x:number;y:number;w:number;h:number};
type Vec={x:number;y:number};
/** Earliest contact parameter along an oriented segment; stable ordering blocks
 * picking/shooting through a solid. No lookahead and no engine-side randomness. */
export function contactParam(x:number,y:number,nx:number,ny:number,b:Box):number{
 let lo=0,hi=1;
 for(const [pos,delta,l,r] of [[x,nx-x,b.x,b.x+b.w],[y,ny-y,b.y,b.y+b.h]]){
  if(Math.abs(delta)<1e-7){if(pos<l||pos>r)return Infinity;continue}
  const a=(l-pos)/delta,c=(r-pos)/delta;lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));if(lo>hi)return Infinity;
 }
 return lo;
}
const mkDrop=(s:CombatState,kind:CombatWeaponKind,ammo:number,x:number,y:number,vx:number,vy:number,state:LooseCombatWeapon['state']):LooseCombatWeapon=>{
 const q:LooseCombatWeapon={id:'arm-'+s.room+'-'+(++s.shotId),kind,ammo,state,x,y,vx,vy,spin:sign(vx,1)*.23,angle:0,age:0,bounces:0,settled:false,
  skipCover:COMBAT_ROOMS[s.room].cover.findIndex(b=>x>=b.x-2&&x<=b.x+b.w+2&&y>=b.y-2&&y<=b.y+b.h+2)};
 s.weapons.push(q);return q;
};
// Marksmen carry heavy punchy pickups: taking a shotgun or SMG mid-fight
// lets you breach doors, shatter shields, and carry momentum into the next room.
export const guardArmament=(g:CombatGuard):CombatWeaponKind=>g.kind==='warden'||g.id==='relay-02'||g.id==='boiler-03'?'shotgun':g.kind==='marksman'?'smg':'pistol';
export function dropGuardWeapon(s:CombatState,g:CombatGuard,dx:number,out:CombatEvent[]){
 // Only finishGuard invokes this, on the alive → terminal edge. No duplication on restore.
 const kind=guardArmament(g);
 const q=mkDrop(s,kind,magazines[kind],g.x,g.y-12,sign(dx,g.facing)*1.25,-2.2,'loose');
 out.push({type:'weapon-drop',id:q.id,x:q.x,y:q.y,weapon:kind,ammo:q.ammo});
}
export function combatWeaponTarget(s:CombatState):LooseCombatWeapon|undefined{
 const p=s.player;let best:LooseCombatWeapon|undefined,rank=Infinity;
 for(const q of s.weapons??[]){if(q.state!=='loose')continue;
  const dy=Math.max(0,p.y-23-q.y,q.y-p.y+1),d=Math.hypot(q.x-p.x,dy);const score=d+(!p.weapon?.ammo&&q.ammo===0?30:0);if(d>22||score>=rank||doorOccludes(s,p.x,p.y-10,q.x,q.y))continue;
  best=q;rank=score;
 }
 return best;
}
export function pickupWeapon(s:CombatState,out:CombatEvent[]):void{
 const q=combatWeaponTarget(s);if(!q)return;
 const p=s.player,old=p.weapon;
 // Inventory is one hand. Leave an old gun or an ordinary prop at the player's feet;
 // never silently delete remaining ammunition or force a stop to exchange equipment.
 const ordinary=s.env.props.find(v=>v.state==='held'&&v.id===s.env.held);
 if(ordinary){ordinary.state='floor';ordinary.x=p.x-p.facing*4;ordinary.y=p.y-3;ordinary.vx=ordinary.vy=0;s.env.held=null;}
 s.weapons.splice(s.weapons.indexOf(q),1);
 if(old)mkDrop(s,old.kind,old.ammo,p.x-p.facing*6,p.y-6,-p.facing*.6,-1.25,'loose');
 p.weapon={kind:q.kind,ammo:q.ammo,cooldown:0};p.emptySounded=false;p.attackBuffer=0;
 out.push({type:'weapon-pickup',id:q.id,x:q.x,y:q.y,weapon:q.kind,ammo:q.ammo});
}
export function releaseForProp(s:CombatState,out:CombatEvent[]){
 const p=s.player,w=p.weapon;if(!w)return;
 const q=mkDrop(s,w.kind,w.ammo,p.x-p.facing*6,p.y-6,-p.facing*.7,-1.2,'loose');p.weapon=null;
 out.push({type:'weapon-drop',id:q.id,x:q.x,y:q.y,weapon:q.kind,ammo:q.ammo});
}
export function tossGun(s:CombatState,dx:number,dy:number,out:CombatEvent[]):boolean{
 const p=s.player,w=p.weapon;if(!w)return false;p.weapon=null;p.emptySounded=false;p.attackBuffer=0;
 const cy=p.y-(p.crouched?10:17),{reach,skipCover}=handEmission(s,p.x,cy,dx,dy,6);
 const q=mkDrop(s,w.kind,w.ammo,p.x+dx*reach,cy+dy*reach,dx*8,dy*8-.28,'thrown');q.skipCover=skipCover;q.spin=sign(dx,p.facing)*.48;
 out.push({type:'weapon-throw',id:q.id,x:q.x,y:q.y,dx,dy,weapon:w.kind,ammo:w.ammo,facing:sign(dx,p.facing)});return true;
}
export function weaponMuzzle(kind:CombatWeaponKind,crouched:boolean){return {originOffsetY:crouched?13:19,reach:kind==='pistol'?13:kind==='smg'?15:18}}
export function fireGun(s:CombatState,w:CombatWeapon,a:Vec,out:CombatEvent[]):void{
 const p=s.player;if(w.cooldown>0)return;
 if(!w.ammo){if(!p.emptySounded)out.push({type:'weapon-empty',x:p.x,y:p.y-22,weapon:w.kind,ammo:0});p.emptySounded=true;return}
 w.ammo--;w.cooldown=cadence[w.kind];p.emptySounded=false;
 const base=Math.atan2(a.y,a.x),spread=w.kind==='shotgun'?[-.16,-.08,0,.08,.16]:w.kind==='smg'?[[0,-.046,.031,-.018,.052][w.ammo%5]]:[0];
 const anchor=weaponMuzzle(w.kind,p.crouched),cy=p.y-anchor.originOffsetY;
 const inCover=COMBAT_ROOMS[s.room].cover.findIndex(b=>p.x>=b.x&&p.x<=b.x+b.w&&cy>=b.y&&cy<=b.y+b.h);
 const leading=firstObstacle(s,p.x,cy,p.x+a.x*anchor.reach,cy+a.y*anchor.reach,inCover,true);
 // No muzzle beyond a nearer body/partition: the travel ray starts just before the first contact.
 const reach=Number.isFinite(leading.t)?Math.max(0,leading.t*anchor.reach-.1):anchor.reach;
 const x=p.x+a.x*reach,y=cy+a.y*reach,speed=w.kind==='shotgun'?7.7:w.kind==='smg'?8.6:9.3,burst=++s.shotId;
 for(const offset of spread){const dir=base+offset;s.projectiles.push({id:++s.shotId,owner:'marat',x,y,vx:Math.cos(dir)*speed,vy:Math.sin(dir)*speed,
   ttl:w.kind==='shotgun'?30:67,reflected:false,friendly:w.kind,burst,originX:p.x,originY:cy,
   skipCover:inCover});
 }
 if(w.kind==='shotgun'){
  p.vx=clamp(p.vx-a.x*3.45,-8,8);p.vy=clamp(p.vy-a.y*4.1,-7.6,7);if(a.y>.15){p.grounded=false;p.coyote=0;}
 }
 out.push({type:'weapon-shot',x,y,dx:a.x,dy:a.y,facing:sign(a.x,p.facing),weapon:w.kind,ammo:w.ammo});
}
type Contact={t:number;kind:'wall'|'door'|'guard'|'drone';index:number};
function firstObstacle(s:CombatState,x:number,y:number,nx:number,ny:number,ignoreCover:number,includeDrones:boolean):Contact{
 let best:Contact={t:Infinity,kind:'wall',index:-1};
 const pick=(t:number,kind:Contact['kind'],index:number)=>{if(t<best.t)best={t,kind,index}};
 const r=COMBAT_ROOMS[s.room];
 if(includeDrones){
  // Outside edges terminate the swept segment AFTER checking nearer targets; even a
  // steep game pulse cannot skip a floor-level target on its last sub-segment.
  if(nx<0&&nx<x)pick((0-x)/(nx-x),'wall',-1);
  if(nx>r.width&&nx>x)pick((r.width-x)/(nx-x),'wall',-1);
  if(ny<14&&ny<y)pick((14-y)/(ny-y),'wall',-1);
  if(ny>r.floor&&ny>y)pick((r.floor-y)/(ny-y),'wall',-1);
 }
 for(const w of r.walls)pick(contactParam(x,y,nx,ny,w),'wall',0);
 for(const [k,b] of r.cover.entries())if(k!==ignoreCover)pick(contactParam(x,y,nx,ny,b),'wall',k);
 for(const [k,d] of s.env.doors.entries())if(d.state==='closed')pick(contactParam(x,y,nx,ny,{x:d.x-3,y:d.y-d.h,w:6,h:d.h}),'door',k);
 for(const [k,g] of s.guards.entries())if(g.mode!=='down'){
  const low=g.stunTicks>0&&g.body?.state!=='airborne';const h=low?9:30,w=low?19:12;
  pick(contactParam(x,y,nx,ny,{x:g.x-w/2,y:g.y-h,w,h}),'guard',k);
 }
 if(includeDrones)for(const [k,d] of s.drones.entries())if(d.alert!=='disabled'){
  pick(contactParam(x,y,nx,ny,{x:d.x-8,y:d.y-5,w:16,h:10}),'drone',k);
 }
 return best;
}
function clearCover(s:CombatState,q:{skipCover?:number},x:number,y:number){
 if(q.skipCover===undefined||q.skipCover<0)return;const c=COMBAT_ROOMS[s.room].cover[q.skipCover];
 if(!c||x<c.x-1||x>c.x+c.w+1||y<c.y-1||y>c.y+c.h+1)q.skipCover=-1;
}
export function updateLooseWeapons(s:CombatState,dt:number,out:CombatEvent[]){
 const r=COMBAT_ROOMS[s.room];
 for(const q of s.weapons){
  if(q.settled)continue;const x=q.x,y=q.y;
  q.age+=dt;const thrown=q.state==='thrown';q.vy+=dt*(thrown?.12:.24);
  let nx=x+q.vx*dt,ny=y+q.vy*dt;const contact=thrown?firstObstacle(s,x,y,nx,ny,q.skipCover,false):null;
  let floor=r.floor-3;if(q.vy>=0)for(const pl of r.platforms){const u=(pl.y-3-y)/(ny-y||1),ax=x+(nx-x)*u;
   if(u>=0&&u<=1&&ax>=pl.x&&ax<=pl.x+pl.w)floor=Math.min(floor,pl.y-3);}
  const floorT=ny>=floor&&q.vy>=0?clamp((floor-y)/(ny-y||1),0,1):Infinity;
  if(contact&&contact.t<Infinity&&contact.t<=floorT){nx=x+(nx-x)*contact.t;ny=y+(ny-y)*contact.t;
   if(contact.kind==='guard'){const g=s.guards[contact.index],d=sign(q.vx,s.player.facing);
    applyGuardImpulse(s,g,d*3.2,-2.15,{stun:T.throwWeaponStunFrames,openShield:true});
    out.push({type:'weapon-stun',x:nx,y:ny,id:g.id,weapon:q.kind,dx:d,dy:-.25,facing:d});
   }
   q.state='loose';q.vx*=contact.kind==='guard'?.12:-.19;q.vy=-1.25;
  }else if(floorT<Infinity){
   ny=floor;q.state='loose';q.bounces++;q.vy=-Math.abs(q.vy)*.34;q.vx*=.56;q.spin*=.55;
   if(q.bounces>=3||Math.abs(q.vy)<.43){q.settled=true;q.vx=q.vy=q.spin=q.angle=0;}
  }
  if(nx<4||nx>r.width-4){nx=clamp(nx,4,r.width-4);q.vx*=-.26;q.state='loose';}
  if(ny<10){ny=10;q.vy=Math.abs(q.vy)*.2;q.state='loose';}
  q.x=nx;q.y=ny;q.angle+=q.spin*dt;clearCover(s,q,nx,ny);
 }
}
export function playerPulseContact(s:CombatState,b:CombatProjectile,x:number,y:number,out:CombatEvent[],
 onGuard:(g:CombatGuard,dx:number,dy:number,pointBlank:boolean)=>void,onDrone:(id:number)=>void):boolean{
 const hit=firstObstacle(s,x,y,b.x,b.y,b.skipCover??-1,true);clearCover(s,b,b.x,b.y);if(hit.t===Infinity)return false;
 if(hit.kind==='wall'||hit.kind==='door'){
  const id='surface-'+b.burst;
  if(!out.some(e=>e.type==='surface-hit'&&e.id===id))out.push({type:'surface-hit',id,x:x+(b.x-x)*hit.t,y:y+(b.y-y)*hit.t,dx:-b.vx,dy:-b.vy,facing:b.vx>0?-1:1,weapon:b.friendly});
  if(hit.kind==='door'&&b.friendly==='shotgun')breachWithPulse(s,x,y,b.x,b.y,out);
 }
 if(hit.kind==='drone')onDrone(hit.index);
 if(hit.kind==='guard'){
  const g=s.guards[hit.index];if(g.lastBurst!==b.burst){g.lastBurst=b.burst;
   const len=Math.hypot(b.vx,b.vy)||1;
   onGuard(g,b.vx/len,b.vy/len,b.friendly==='shotgun'&&Math.hypot(g.x-(b.originX??x),g.y-16-(b.originY??y))<=32);
  }
 }
 return true;
}
