/** Act I chamber props. Distances are native canvas pixels; times are 60 Hz world ticks.
 * Plain JSON is the checkpoint format. No timers, random calls or DOM dependencies. */
import {applyGuardImpulse,type WallMark} from './act-one-body.ts';
import {COMBAT_ROOMS} from './act-one-combat.ts';
import type {CombatEvent,CombatGuard,CombatInput,CombatState,Facing,GuardSeed} from './act-one-combat.ts';

export type EnvironmentEventType='door-breach'|'door-impact'|'door-open'|'prop-pickup'|'prop-throw'|'prop-hit'|'prop-break'|'steam'|'body-wall'|'domino';
export type PropKind='bottle'|'wrench'|'pipe';
export type EnvProp={id:string;kind:PropKind;state:'floor'|'held'|'flying'|'spent';x:number;y:number;vx:number;vy:number;angle:number;spin:number;age:number;skipCover:number};
export type EnvDoor={id:string;x:number;y:number;h:number;state:'closed'|'open'|'flying'|'broken';dir:Facing;age:number;victims:string[]};
export type EnvValve={id:string;x:number;y:number;spent:boolean;steamTicks:number};
export type RoomEnv={wallMarks?:WallMark[];doors:EnvDoor[];props:EnvProp[];valves:EnvValve[];held:string|null;heldAt:number;noises:{x:number;y:number;age:number;radius:number}[];previousX:number|null};
type V={x:number;y:number};type Rect=V&{w:number;h:number};
type Layout={door:readonly [number,number];valve:readonly [number,number];props:readonly (readonly [PropKind,number,number])[]};
const SETS:readonly Layout[]=[
 // Airlock: door hides smoking sentry + second marksman behind him; bottle/wrench set up breach chains.
 {door:[219,184],props:[['bottle',78,184],['wrench',181,184],['pipe',346,148]],valve:[194,166]},
 // Watch corridor: upper breachable door, wrench/bottle on floor, pipe on east catwalk.
 {door:[424,128],props:[['wrench',91,184],['bottle',269,184],['pipe',531,149]],valve:[397,166]},
 // Switchboard: lower breach lines up guard + shotgun marksman; upper catwalk holds pipe + receipt.
 {door:[211,184],props:[['bottle',171,184],['wrench',369,184],['pipe',531,118]],valve:[388,166]},
 // Boiler: pipe + bottle lead into front guard & Warden; upper door hides rear sniper.
 {door:[473,141],props:[['pipe',79,184],['bottle',232,184],['wrench',467,141]],valve:[269,166]},
 {door:[260,184],props:[['wrench',95,184],['bottle',425,184],['pipe',521,118]],valve:[470,166]},
 {door:[231,184],props:[['pipe',78,184],['bottle',393,184],['wrench',568,124]],valve:[690,166]},
];
export function createEnv(room:number):RoomEnv{
 const seed=SETS[room];if(!seed)throw new RangeError('Unknown Heat room');
 return {wallMarks:[],doors:[{id:'leaf-'+room,x:seed.door[0],y:seed.door[1],h:39,state:'closed',dir:1,age:0,victims:[]}],
 props:seed.props.map(([kind,x,floor],n)=>({id:'loose-'+room+'-'+n,kind,x,y:floor-3,state:'floor',vx:0,vy:0,angle:0,spin:0,age:0,skipCover:-1})),
 valves:[{id:'steam-'+room,x:seed.valve[0],y:seed.valve[1],spent:false,steamTicks:0}],held:null,heldAt:0,noises:[],previousX:null};
}
/** Reserve has no role on the ordinary two-guard surveillance route. Only a noisy
 * breach of the lower switchboard partition draws him out of the service alcove. */
export function reserveGuards(room:number):GuardSeed[]{
 return room===2?[{id:'relay-shield',kind:'warden',x:341,y:184,facing:-1,left:330,right:361,wait:120,postRadius:94}]:[];
}
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
const sign=(n:number,f:Facing):Facing=>n<0?-1:n>0?1:f;
const near=(a:number,b:number,d:number)=>Math.abs(a-b)<=d;
const heldProp=(s:CombatState)=>s.env.props.find(q=>q.id===s.env.held&&q.state==='held');
const propName:Record<PropKind,string>={bottle:'бутылку',wrench:'ключ',pipe:'обломок трубы'};
/** Earliest continuous segment contact, including boundaries. */
function contact(x:number,y:number,nx:number,ny:number,b:Rect){
 let t0=0,t1=1;
 const clip=(a:number,d:number,l:number,h:number)=>{if(Math.abs(d)<1e-7)return a>=l&&a<=h;
  let u=(l-a)/d,v=(h-a)/d;if(u>v)[u,v]=[v,u];t0=Math.max(t0,u);t1=Math.min(t1,v);return t0<=t1};
 return clip(x,nx-x,b.x,b.x+b.w)&&clip(y,ny-y,b.y,b.y+b.h)?t0:Infinity;
}
const bounds=(d:EnvDoor):Rect=>({x:d.x-3,y:d.y-d.h,w:6,h:d.h});
export function doorOccludes(s:CombatState,x0:number,y0:number,x1:number,y1:number):boolean{
 return !!s.env?.doors.some(d=>d.state==='closed'&&contact(x0,y0,x1,y1,bounds(d))!==Infinity);
}
/** Continuous hand→release sweep for a thrown game prop. A crate is exempt only
 * when the hand itself starts inside it. An offset muzzle is not evidence of that. */
export function handEmission(s:CombatState,x:number,y:number,dx:number,dy:number,distance:number){
 const room=COMBAT_ROOMS[s.room],nx=x+dx*distance,ny=y+dy*distance;
 const skipCover=room.cover.findIndex(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
 let nearest=Infinity;
 for(const w of room.walls)nearest=Math.min(nearest,contact(x,y,nx,ny,w));
 for(let k=0;k<room.cover.length;k++)if(k!==skipCover)nearest=Math.min(nearest,contact(x,y,nx,ny,room.cover[k]));
 for(const d of s.env.doors)if(d.state==='closed')nearest=Math.min(nearest,contact(x,y,nx,ny,bounds(d)));
 for(const g of s.guards)if(g.mode!=='down'){
  const h=g.stunTicks>0&&g.body?.state!=='airborne'?10:30;
  nearest=Math.min(nearest,contact(x,y,nx,ny,{x:g.x-7,y:g.y-h,w:14,h}));
 }
 return {reach:nearest===Infinity?distance:Math.max(0,nearest*distance-.1),skipCover};
}
function nearDoor(s:CombatState){const p=s.player;return s.env.doors.find(d=>d.state==='closed'&&near(d.x,p.x,22)&&p.y>=d.y-d.h+6&&p.y-(p.crouched?12:26)<=d.y-2);}
function nearProp(s:CombatState){if(s.env.held)return;const p=s.player;return s.env.props.find(q=>q.state==='floor'&&near(q.x,p.x,17)&&near(q.y,p.y-3,15)&&!doorOccludes(s,p.x,p.y-8,q.x,q.y));}
export function envInteraction(s:CombatState):'pickup'|'open-door'|null{
 const q=nearProp(s),d=nearDoor(s);
 if(q&&(!d||Math.abs(s.player.x-q.x)<Math.abs(s.player.x-d.x)))return 'pickup';
 return d?'open-door':null;
}
export function environmentPrompt(s:CombatState):{x:number;y:number;label:string}|null{
 const action=envInteraction(s),q=action==='pickup'?nearProp(s):null,d=action==='open-door'?nearDoor(s):null;
 if(q)return {x:q.x,y:q.y-10,label:'[E] Поднять '+propName[q.kind]};
 if(d)return {x:d.x,y:d.y-d.h-2,label:'[E] Тихо открыть · [Q] Выбить'};
 const p=s.player,v=s.env.valves.find(v=>!v.spent&&near(v.x,p.x,32)&&near(v.y,p.y-16,23));
 if(v)return {x:v.x,y:v.y-18,label:'[J / ЛКМ] Сорвать вентиль'};
 const held=heldProp(s);if(held&&s.tick-s.env.heldAt<115)return {x:p.x,y:p.y-42,label:'[F] Бросить '+propName[held.kind]};
 return null;
}
export function envInteract(s:CombatState,action:'pickup'|'open-door',out:CombatEvent[]):void{
 if(action==='pickup'){const q=nearProp(s);if(!q)return;q.state='held';s.env.held=q.id;s.env.heldAt=s.tick;out.push({type:'prop-pickup',x:q.x,y:q.y,id:q.id});return;}
 const d=nearDoor(s);if(!d)return;d.state='open';d.dir=sign(d.x-s.player.x,s.player.facing);out.push({type:'door-open',x:d.x,y:d.y-18,id:d.id,facing:d.dir});
}
const STEAM_LIFE=240;
export function isSteamObscured(s:CombatState,x:number,y:number):boolean{
 return !!s.env?.valves.some(v=>v.steamTicks>0&&((x-v.x-3)/46)**2+((y-v.y+6)/32)**2<=1);
}
function noise(s:CombatState,x:number,y:number,radius:number,alarming=false){
 const n=s.env.noises;if(n.length>=8)n.shift();n.push({x,y,age:0,radius});
 let best:CombatGuard|undefined,dist=radius;
 for(const g of s.guards){
  if(g.mode==='down'||g.stunTicks>0)continue;
  const d=Math.hypot(g.x-x,g.y-13-y);
  if(d>=radius)continue;
  if(alarming&&(g.mode==='patrol'||g.mode==='investigate')&&d<radius*.78){
   g.mode='alert';g.lastX=x;g.facing=sign(x-g.x,g.facing);g.alert=100;g.timer=6;
   s.alarmed=true;
   continue;
  }
  if((g.mode==='patrol'||g.mode==='investigate')&&d<dist){best=g;dist=d}
 }
 if(best){best.mode='investigate';best.lastX=x;best.facing=sign(x-best.x,best.facing);best.alert=Math.max(best.alert,45);best.lookDelay=6;best.timer=105;}
}
function swingTouches(s:CombatState,x:number,y:number,radius:number){
 const p=s.player,live=p.attackPhase==='active';
 // Accept a still-pending old swing when replaying a v0.10 cassette.
 if(!live&&!(p.attackTicks>=11&&(p.attackPhase===undefined||p.attackPhase==='idle')))return false;
 const ax=p.attackX,ay=p.attackY,px=live?p.strokeFromX:p.x,py=live?p.strokeFromY:p.y-(p.crouched?10:16);
 const dx=x-px,dy=y-py,advance=live?Math.max(0,(p.x-px)*ax+(p.y-(p.crouched?10:16)-py)*ay):0;
 const t=clamp(dx*ax+dy*ay,0,live?advance+12:32);
 return Math.hypot(dx-t*ax,dy-t*ay)<=radius;
}
function releaseProp(s:CombatState,i:Partial<CombatInput>,out:CombatEvent[]){
 const q=heldProp(s);if(!q)return;const p=s.player;
 let dx=Number.isFinite(i.aimX)?Number(i.aimX):p.facing,dy=Number.isFinite(i.aimY)?Number(i.aimY):0;
 const len=Math.hypot(dx,dy);if(len>.01){dx/=len;dy/=len}else{dx=p.facing;dy=0}
 const x=p.x,y=p.y-(p.crouched?12:22),speed=q.kind==='bottle'?5.7:q.kind==='wrench'?5.15:4.85;
 const {reach,skipCover}=handEmission(s,x,y,dx,dy,7);
 q.x=x+dx*reach;q.y=y+dy*reach;q.vx=dx*speed;q.vy=dy*speed-.12;q.spin=(dx<0?-1:1)*(q.kind==='pipe'?.095:.137);q.angle=Math.atan2(dy,dx);
 q.age=0;q.state='flying';q.skipCover=skipCover;
 s.env.held=null;out.push({type:'prop-throw',x:q.x,y:q.y,id:q.id,dx,dy,facing:sign(dx,p.facing)});
}
function propImpact(s:CombatState,q:EnvProp,dt:number,out:CombatEvent[]){
 const r=COMBAT_ROOMS[s.room],fromX=q.x,fromY=q.y;
 const nx=q.x+q.vx*dt,ny=q.y+q.vy*dt+.5*.070*dt*dt,dx=nx-fromX,dy=ny-fromY;
 let t=Infinity,guard:CombatGuard|undefined,restY=r.floor-2;
 // Order by contact distance: two close actors cannot be struck through a door.
 const hit=(v:number,g?:CombatGuard,base=r.floor-2)=>{if(v>=0&&v<=1&&v<t){t=v;guard=g;restY=base;}};
 if(dx<0&&nx<=3)hit((3-fromX)/dx);if(dx>0&&nx>=r.width-3)hit((r.width-3-fromX)/dx);
 if(dy<0&&ny<=14)hit((14-fromY)/dy);if(dy>0&&ny>=r.floor-2)hit((r.floor-2-fromY)/dy);
 for(const d of s.env.doors)if(d.state==='closed')hit(contact(fromX,fromY,nx,ny,bounds(d)),undefined,d.y-2);
 for(const wall of r.walls??[])hit(contact(fromX,fromY,nx,ny,wall));
 for(let k=0;k<r.cover.length;k++){
  const b=r.cover[k];if(k===q.skipCover){if(nx<b.x-1||nx>b.x+b.w+1||ny<b.y-1||ny>b.y+b.h+1)q.skipCover=-1;continue;}
  hit(contact(fromX,fromY,nx,ny,b),undefined,r.floor-2);
 }
 if(dy>0)for(const pl of r.platforms){const u=(pl.y-2-fromY)/dy,at=fromX+dx*u;if(at>=pl.x&&at<=pl.x+pl.w)hit(u,undefined,pl.y-2);}
 for(const g of s.guards){if(g.mode==='down')continue;const hh=g.stunTicks>0?12:g.kind==='warden'?34:31;hit(contact(fromX,fromY,nx,ny,{x:g.x-7,y:g.y-hh,w:14,h:hh}),g);}
 q.age+=dt;q.angle+=q.spin*dt;
 if(t!==Infinity){
  const x=fromX+dx*t,y=fromY+dy*t,dir=sign(q.vx,s.player.facing);
  q.x=clamp(x,3,r.width-3);q.y=Math.min(y,restY);q.state='spent';q.age=0;q.vx=dir*.85;q.vy=-.6;q.skipCover=-1;
  if(guard){
   const block=guard.kind==='warden'&&guard.facing===-dir&&y>guard.y-18&&guard.shieldOpenTicks<=0;
   if(block)out.push({type:'block',id:guard.id,x,y,dx:dir,dy:0,facing:dir});
   else{
    const stun=s.chip==='quiet'?150:120;
    applyGuardImpulse(s,guard,dir*2.75,-1.8,{stun,openShield:true});
    out.push({type:'prop-hit',x,y,id:guard.id,dx:dir,dy:0,facing:dir});
   }
  }
  out.push({type:'prop-break',x,y,id:q.id,facing:dir});noise(s,x,y,q.kind==='bottle'?136:120,false);
 }else{q.x=nx;q.y=ny;q.vy+=.070*dt;}
}
function settleProp(s:CombatState,q:EnvProp,dt:number){
 if(q.vx===0&&q.vy===0)return;
 const r=COMBAT_ROOMS[s.room],oldY=q.y,nx=clamp(q.x+q.vx*dt,3,r.width-3);
 q.vy=Math.min(3.5,q.vy+.25*dt);q.x=nx;q.y+=q.vy*dt;q.angle+=q.spin*dt;q.age+=dt;let support=r.floor-2;
 if(q.vy>=0)for(const pl of r.platforms)if(nx>=pl.x&&nx<=pl.x+pl.w&&oldY<=pl.y-2+.02&&q.y>=pl.y-2)support=Math.min(support,pl.y-2);
 if(q.y>=support){q.y=support;q.vx=q.vy=0;q.angle=0;}
}
function launchDoor(s:CombatState,d:EnvDoor,side:Facing,out:CombatEvent[]){
 d.state='flying';d.dir=side;d.age=0;
 out.push({type:'door-breach',x:d.x,y:d.y-18,id:d.id,facing:side,dx:side,dy:0});noise(s,d.x,d.y-14,175,true);
}
/** A heavy pulse may tear down a closed leaf, never a door behind a nearer
 * crate, solid wall or actor. Pellets hitting the same leaf emit one breach. */
export function breachWithPulse(s:CombatState,ax:number,ay:number,bx:number,by:number,out:CombatEvent[]):boolean{
 if(!Number.isFinite(ax+ay+bx+by)||Math.abs(bx-ax)<.001)return false;
 let first=Infinity,leaf:EnvDoor|undefined;
 for(const d of s.env.doors){if(d.state!=='closed')continue;const t=contact(ax,ay,bx,by,bounds(d));if(t<first){first=t;leaf=d;}}
 if(!leaf)return false;const r=COMBAT_ROOMS[s.room];
 for(const solid of [...r.walls,...r.cover])if(contact(ax,ay,bx,by,solid)<first)return false;
 for(const g of s.guards){if(g.mode==='down')continue;const prone=g.stunTicks>0,h=prone?9:30,w=prone?20:12;
  if(contact(ax,ay,bx,by,{x:g.x-w/2,y:g.y-h,w,h})<first)return false;}
 launchDoor(s,leaf,sign(bx-ax,1),out);return true;
}
function updateDoors(s:CombatState,prev:number,dt:number,out:CombatEvent[]){
 const p=s.player;
 for(const d of s.env.doors){
  if(d.state==='closed'){
   const across=p.y>=d.y-d.h+1&&p.y-(p.crouched?13:27)<=d.y-1;
   const side:Facing=prev<=d.x?1:-1,target=d.x-side*8;
   const touch=across&&(side===1?p.x>=target:p.x<=target);
   const slide=touch&&p.dashTicks>0&&p.dashFacing===side&&Math.abs(d.x-p.x)<18;
   const aimed=across&&(swingTouches(s,d.x,clamp(p.y-15,d.y-d.h+3,d.y-2),6)||swingTouches(s,d.x,d.y-d.h*.75,5));
   if(slide||aimed){
    launchDoor(s,d,side,out);
   }else if(touch){p.x=target;p.vx=0;}
  }
  if(d.state!=='flying')continue;d.age+=dt;
  const reach=Math.min(43,23+3.4*d.age);
  for(const g of s.guards){
   if(g.mode==='down'||d.victims.includes(g.id)||!near(g.y,d.y,19))continue;
   const dist=(g.x-d.x)*d.dir;if(dist<1||dist>reach+4)continue;
   d.victims.push(g.id);applyGuardImpulse(s,g,d.dir*3.15,-2.15,{stun:122});
   out.push({type:'door-impact',x:g.x,y:g.y-14,id:g.id,facing:d.dir,dx:d.dir,dy:0});
  }
  if(d.age>=16){d.state='broken';d.age=16;}
 }
}
export function stepEnv(s:CombatState,i:Partial<CombatInput>,pressedThrow:boolean,dt:number,out:CombatEvent[]):void{
 const e=s.env,p=s.player;if(!e||!Number.isFinite(dt)||dt<=0)return;
 // A lunge can span more than one door width in a single frame. Test
 // from its real previous sole, not the far side of the closed partition.
 const prev=e.previousX!==null&&Math.abs(e.previousX-p.x)<80?e.previousX:p.x-p.vx;
 updateDoors(s,prev,dt,out);e.previousX=p.x;
 for(const n of e.noises)n.age+=dt;
 if(e.noises.length)e.noises=e.noises.filter(n=>n.age<31);
 for(const v of e.valves){
  if(!v.spent&&swingTouches(s,v.x,v.y,9)){
   v.spent=true;v.steamTicks=STEAM_LIFE;out.push({type:'steam',x:v.x,y:v.y,id:v.id});noise(s,v.x,v.y,81);
   for(const g of s.guards)if(g.mode==='windup'&&isSteamObscured(s,g.x,g.y-15)){
    g.mode='investigate';g.timer=76;g.lookDelay=16;g.alert=40;g.lastX=v.x;
   }
  }else if(v.steamTicks>0)v.steamTicks=Math.max(0,v.steamTicks-dt);
 }
 if(pressedThrow)releaseProp(s,i,out);
 for(const q of e.props){
  if(q.state==='flying')propImpact(s,q,dt,out);
  else if(q.state==='spent')settleProp(s,q,dt);
  else if(q.state==='held'){q.x=p.x+p.facing*5;q.y=p.y-(p.crouched?10:19);}
 }
}
