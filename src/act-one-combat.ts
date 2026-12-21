/** Кассета I • authored routes and isolated deterministic 60 Hz simulation.
 * World coordinates are native canvas pixels; actors use a sole/foot anchor.
 * The simulation owns no globals, timers, DOM, save slots or render context. */
import type {DroneVisual,DroneDisable,SecurityPanelVisual} from './types/contracts.ts';

export type CombatChip = 'quiet' | 'force';
export type Facing = -1 | 1;
export type CombatInput = {left:boolean;right:boolean;jump:boolean;crouch:boolean;dash:boolean;attack:boolean;chrono:boolean;interact:boolean};
export type HintID='crouch'|'attack'|'dash'|'chrono'|'parry';
export type CombatStatus='playing'|'slip'|'exit'|'complete';
export type GuardKind='guard'|'marksman'|'warden';
export type GuardMode='patrol'|'investigate'|'alert'|'windup'|'recovery'|'down';
export type CombatEventType='step'|'jump'|'land'|'descend'|'dash'|'attack'|'hit'|'parry'|'shot'|'alert'|'evidence'|'charm'|'slip'|'exit'|'clear'|'restart'|'hint'|'hurt'|'block'|'camera'|'tell'|'drone-tell'|'drone-shot'|'drone-down'|'drone-crash'|'panel';
export type CombatEvent={type:CombatEventType;x:number;y:number;id?:string;kind?:'ko'|'kill'|'plate'|'wound'|DroneDisable;method?:DroneDisable;facing?:Facing};
export type GuardSeed={id:string;kind:GuardKind;x:number;y:number;facing:Facing;left:number;right:number;wait:number};
export type DroneSeed={id:string;facing:Facing;waypoints:readonly {x:number;y:number}[]};
export type RoomHint={id:HintID;x:number;y:number;text:string};
export type CombatRoom={id:string;name:string;width:number;floor:number;exitX:number;platforms:readonly {x:number;y:number;w:number}[];
 cover:readonly {x:number;y:number;w:number;h:number}[];guards:readonly GuardSeed[];camera:{x:number;y:number;range:number}|null;
 interactables:readonly {id:'evidence'|'charm';x:number;y:number}[];hints:readonly RoomHint[];
 drones?:readonly DroneSeed[];panel?:{x:number;y:number}};
const floor=184;
const cover=(x:number,w:number,h=23)=>({x,y:floor-h,w,h});
const guard=(id:string,kind:GuardKind,x:number,y:number,facing:Facing,left:number,right:number,wait:number):GuardSeed=>({id,kind,x,y,facing,left,right,wait});
export const COMBAT_ROOMS:readonly CombatRoom[]=[
 {id:'airlock',name:'Шлюз',width:470,floor,exitX:447,
  platforms:[{x:96,y:151,w:76},{x:186,y:124,w:106},{x:317,y:148,w:52}],cover:[cover(127,41),cover(306,38)],
  guards:[guard('lock-01','guard',254,184,1,248,326,270)],camera:null,interactables:[],
  hints:[{id:'crouch',x:130,y:145,text:'[S] Тише'},{id:'attack',x:239,y:141,text:'[J / ЛКМ] Удар'}]},
 {id:'watch',name:'Коридор наблюдения',width:690,floor,exitX:667,
  platforms:[{x:85,y:151,w:75},{x:169,y:120,w:83},{x:280,y:128,w:173},{x:497,y:149,w:71}],
  cover:[cover(139,42),cover(302,42),cover(476,43)],camera:{x:243,y:63,range:36},interactables:[],
  drones:[{id:'sky-watch',facing:1,waypoints:[{x:319,y:111},{x:395,y:106},{x:444,y:114},{x:334,y:115}]}],panel:{x:150,y:164},
  guards:[guard('watch-01','guard',466,184,1,422,532,75),guard('watch-02','marksman',382,128,-1,350,409,155)],
  hints:[{id:'dash',x:209,y:153,text:'[SHIFT] Под камерой'},{id:'chrono',x:285,y:91,text:'[K / ПКМ] Хроно'},{id:'parry',x:397,y:92,text:'Хроно + [J] Отразить'}]},
 {id:'switchboard',name:'Щитовая',width:860,floor,exitX:837,
  platforms:[{x:64,y:151,w:91},{x:154,y:118,w:126},{x:312,y:118,w:144},{x:480,y:118,w:155},{x:658,y:133,w:108},{x:785,y:154,w:43}],
  cover:[cover(107,45),cover(290,45),cover(442,59),cover(672,40)],camera:null,
  guards:[guard('relay-01','guard',249,184,-1,191,285,100),guard('relay-02','marksman',469,184,1,432,521,40),guard('relay-03','guard',667,184,1,620,723,90)],
  interactables:[{id:'evidence',x:557,y:118}],hints:[],
  drones:[{id:'sky-relay',facing:-1,waypoints:[{x:590,y:94},{x:555,y:98},{x:468,y:103},{x:522,y:95}]}],panel:{x:133,y:164}},
 {id:'boiler',name:'Котельная',width:720,floor,exitX:697,
  platforms:[{x:87,y:151,w:96},{x:206,y:124,w:97},{x:439,y:141,w:97}],
  cover:[cover(110,46,24),cover(595,34,29)],camera:null,
  guards:[guard('vector-07','warden',389,184,-1,280,490,70)],interactables:[{id:'charm',x:630,y:184}],hints:[]},
];
export type CombatPlayer={x:number;y:number;vx:number;vy:number;facing:Facing;grounded:boolean;crouched:boolean;hp:number;hurtTicks:number;
 moveTicks:number;stride:number;dashTicks:number;dashCooldown:number;dashFacing:Facing;attackTicks:number;attackFacing:Facing;attackTargets:string[];
 coyote:number;jumpBuffer:number;dropTicks:number;attackBuffer:number;dashBuffer:number};
export type CombatGuard=GuardSeed & {homeX:number;hp:number;maxHp:number;alert:number;mode:GuardMode;timer:number;lookDelay:number;lastX:number;
 targetX:number;targetY:number;plateSpent:boolean;defeat:'ko'|'kill'|null;poseTime:number};
export type CombatDrone=DroneVisual & {vx:number;vy:number;baseY:number;waypoint:number;suspicion:number;lastX:number;
 burstTicks:number;cooldown:number;disabledAt:number|null;crashed:boolean};
export type CombatProjectile={id:number;owner:string;x:number;y:number;vx:number;vy:number;ttl:number;reflected:boolean};
export type RoomRecord={kills:number;knockouts:number;evidence:boolean;charm:boolean};
export type CombatState={chip:CombatChip;room:number;tick:number;worldTime:number;status:CombatStatus;player:CombatPlayer;guards:CombatGuard[];projectiles:CombatProjectile[];
 drones:CombatDrone[];panel:SecurityPanelVisual|null;charge:number;chronoActive:boolean;chronoLatch:boolean;chargeDelay:number;hitStopTicks:number;cameraHeat:number;cameraAlarm:boolean;stealthPass:boolean;slips:number;
 trial:RoomRecord;cleared:RoomRecord[];seenHints:HintID[];hintTicks:Partial<Record<HintID,number>>;lastSlip:string|null;shotId:number;held:number};
const blank=():RoomRecord=>({kills:0,knockouts:0,evidence:false,charm:false});
const newPlayer=(y:number):CombatPlayer=>({x:29,y,vx:0,vy:0,facing:1,grounded:true,crouched:false,hp:2,hurtTicks:0,moveTicks:0,stride:0,
 dashTicks:0,dashCooldown:0,dashFacing:1,attackTicks:0,attackFacing:1,attackTargets:[],coyote:5,jumpBuffer:0,dropTicks:0,attackBuffer:0,dashBuffer:0});
function seedGuard(g:GuardSeed):CombatGuard{return {...g,homeX:g.x,hp:2,maxHp:2,alert:0,mode:'patrol',timer:g.wait,lookDelay:0,lastX:g.x,targetX:g.x,targetY:g.y-12,
 plateSpent:false,defeat:null,poseTime:0}}
function seedDrone(d:DroneSeed):CombatDrone{
 const {x,y}=d.waypoints[0];
 return {id:d.id,x,y,baseY:y,vx:0,vy:0,facing:d.facing,alert:'patrol',laserTicks:0,targetX:x,targetY:y,age:0,
  waypoint:1,suspicion:0,lastX:x,burstTicks:0,cooldown:0,disabledAt:null,crashed:false};
}
function seedPanel(room:CombatRoom):SecurityPanelVisual|null{return room.panel?{...room.panel,progress:0,disabled:false}:null}
/** Augment a pre-drone checkpoint without changing its room, actor or witnesses. */
export function rehydrateCombat(s:CombatState):CombatState{
 const r=COMBAT_ROOMS[s.room];
 if(!Array.isArray(s.drones))s.drones=(r.drones??[]).map(seedDrone);
 if(s.panel===undefined)s.panel=seedPanel(r);
 return s;
}
export function createCombat(chip:CombatChip):CombatState{return {chip,room:0,tick:0,worldTime:0,status:'playing',player:newPlayer(floor),guards:COMBAT_ROOMS[0].guards.map(seedGuard),projectiles:[],drones:[],panel:null,
 charge:100,chronoActive:false,chronoLatch:false,chargeDelay:0,hitStopTicks:0,cameraHeat:0,cameraAlarm:false,stealthPass:false,slips:0,trial:blank(),cleared:[],seenHints:[],hintTicks:{},
 lastSlip:null,shotId:0,held:0}}
function enter(s:CombatState,room:number){const r=COMBAT_ROOMS[room];s.room=room;s.status='playing';s.worldTime=0;s.player=newPlayer(r.floor);s.guards=r.guards.map(seedGuard);
 s.drones=(r.drones??[]).map(seedDrone);s.panel=seedPanel(r);
 s.projectiles=[];s.trial=blank();s.charge=100;s.chronoActive=false;s.chronoLatch=false;s.chargeDelay=0;s.hitStopTicks=0;s.cameraHeat=0;s.cameraAlarm=false;s.stealthPass=false;
 // Keep edge buttons held across the frame boundary: E must not open two doors at once.
}
export function retryCombat(s:CombatState):void{if(s.status==='slip'||s.status==='playing')enter(s,s.room)}
export const restartCombatRoom=retryCombat;
/** A live E press at a legal door requests transition; caller controls fade, then advances once. True only on the final door. */
export function advanceCombatRoom(s:CombatState):boolean{
 if(s.status!=='exit')return false;
 s.cleared.push({...s.trial});s.trial=blank();
 if(s.room===COMBAT_ROOMS.length-1){s.status='complete';s.chronoActive=false;s.projectiles=[];return true}
 enter(s,s.room+1);return false;
}
export function combatTotals(s:CombatState){const v=blank();for(const room of s.cleared){v.kills+=room.kills;v.knockouts+=room.knockouts;v.evidence||=room.evidence;v.charm||=room.charm}
 if(s.status!=='slip'){v.kills+=s.trial.kills;v.knockouts+=s.trial.knockouts;v.evidence||=s.trial.evidence;v.charm||=s.trial.charm}return {...v,slips:s.slips}}
const clamp=(x:number,l:number,r:number)=>Math.max(l,Math.min(r,x));
const face=(x:number,d:Facing):Facing=>x===0?d:x<0?-1:1;
const near=(x:number,y:number,tol:number)=>Math.abs(x-y)<=tol;
const approach=(v:number,to:number,by:number)=>v<to?Math.min(to,v+by):Math.max(to,v-by);
const ev=(type:CombatEventType,x:number,y:number,id?:string,kind?:CombatEvent['kind']):CombatEvent=>({type,x,y,id,kind});
function learn(s:CombatState,id:HintID,out:CombatEvent[]){if(!s.seenHints.includes(id)){s.seenHints.push(id);s.hintTicks[id]=s.tick;out.push(ev('hint',s.player.x,s.player.y,id))}}
export function combatHints(s:CombatState){return COMBAT_ROOMS[s.room].hints.map(h=>({...h,alpha:clamp(1-(s.tick-(s.hintTicks[h.id]??s.tick))/34,0,1)})).filter(h=>h.alpha>0)}
export function combatCameraX(s:CombatState){return Math.floor(clamp(s.player.x-150,0,COMBAT_ROOMS[s.room].width-384))}
export function cameraFocusX(s:CombatState){const cam=COMBAT_ROOMS[s.room].camera;return cam?cam.x+Math.sin(s.worldTime*.015)*26:0}
export function isHiddenInCover(s:CombatState):boolean{const p=s.player;return p.crouched&&p.grounded&&COMBAT_ROOMS[s.room].cover.some(c=>p.x>=c.x-2&&p.x<=c.x+c.w+2&&near(p.y,c.y+c.h,3))}
export function combatNoiseRadius(s:CombatState):number{
 const p=s.player;if(s.chip==='quiet'||p.crouched)return 0;
 if(p.dashTicks>0)return 64;if(p.attackTicks>8)return 47;return p.grounded&&p.moveTicks>21&&Math.abs(p.vx)>.5?59:0;
}
export function canGuardSee(s:CombatState,g:CombatGuard):boolean{const p=s.player,dx=(p.x-g.x)*g.facing;
 if(g.mode==='down'||p.dashTicks>0||dx<-2||isHiddenInCover(s))return false;
 const range=g.kind==='warden'?188:g.kind==='marksman'?152:112,dy=Math.abs((p.y-(p.crouched?9:17))-(g.y-20));return dx<=range&&dy<=14+dx*(g.kind==='marksman'?.46:.33)}
function standsOnBridge(p:CombatPlayer,r:CombatRoom):boolean{
 return p.grounded&&p.dropTicks===0&&r.platforms.some(pl=>p.x>=pl.x-2&&p.x<=pl.x+pl.w+2&&near(p.y,pl.y,.01));
}
function dropThrough(p:CombatPlayer){
 p.grounded=false;p.crouched=false;p.coyote=0;p.jumpBuffer=0;p.dropTicks=12;p.vy=Math.max(p.vy,.65);p.y+=1;
}
function movePlayer(s:CombatState,i:Partial<CombatInput>,out:CombatEvent[]){const p=s.player,r=COMBAT_ROOMS[s.room],dir=Number(!!i.right)-Number(!!i.left),wasGrounded=p.grounded;
 p.hurtTicks=Math.max(0,p.hurtTicks-1);p.dashCooldown=Math.max(0,p.dashCooldown-1);p.dropTicks=Math.max(0,p.dropTicks-1);
 if(dir!==0&&dir!==p.facing&&p.dashTicks===0){p.moveTicks=0;p.facing=face(dir,p.facing)}
 p.moveTicks=dir===0?0:p.moveTicks+1;p.crouched=!!i.crouch&&p.grounded&&p.dashTicks===0;
 if(p.crouched){const hidden=isHiddenInCover(s)||s.guards.some(g=>g.mode!=='down'&&near(p.x,g.x,52)&&near(p.y,g.y,24)&&!canGuardSee(s,g));
  if(hidden){s.stealthPass=true;learn(s,'crouch',out)}}
 if(p.dashBuffer&&p.dashCooldown===0){p.dashTicks=11;p.dashCooldown=38;p.dashFacing=p.facing;p.dashBuffer=0;p.crouched=false;out.push(ev('dash',p.x,p.y));learn(s,'dash',out)}
 if(p.attackBuffer&&p.attackTicks===0){p.attackTicks=15;p.attackFacing=p.facing;p.attackTargets=[];p.attackBuffer=0;out.push(ev('attack',p.x,p.y));learn(s,'attack',out)}
 if(p.jumpBuffer>0&&p.crouched){p.jumpBuffer=0;if(standsOnBridge(p,r))dropThrough(p)}
 else if(p.jumpBuffer>0&&(p.grounded||p.coyote>0)){p.jumpBuffer=0;p.grounded=false;p.coyote=0;p.vy=-5.45;out.push(ev('jump',p.x,p.y))}
 if(p.dashTicks>0){p.vx=p.dashFacing*5.75}
 else{const speed=p.crouched?.78:p.moveTicks>21?2.27:1.09;p.vx=approach(p.vx,dir*speed,p.grounded?.62:.29)}
 p.x=clamp(p.x+p.vx,8,r.width-8);const oldY=p.y;p.vy=Math.min(6.15,p.vy+.25);p.y+=p.vy;p.grounded=false;
 if(p.vy>=0){let support=r.floor;if(!p.dropTicks)for(const pl of r.platforms){if(p.x>=pl.x-2&&p.x<=pl.x+pl.w+2&&oldY<=pl.y+.01&&p.y>=pl.y&&pl.y<support)support=pl.y}
 if(p.y>=support){p.y=support;p.vy=0;p.grounded=true}}
 if(p.grounded&&!wasGrounded)out.push(ev('land',p.x,p.y));if(!p.grounded)p.crouched=false;
 p.coyote=p.grounded?5:Math.max(0,p.coyote-1);p.jumpBuffer=Math.max(0,p.jumpBuffer-1);p.attackBuffer=Math.max(0,p.attackBuffer-1);p.dashBuffer=Math.max(0,p.dashBuffer-1);
 if(p.grounded&&Math.abs(p.vx)>.3&&!p.crouched&&!p.dashTicks){p.stride+=Math.abs(p.vx);if(p.stride>=20){p.stride%=20;out.push(ev('step',p.x,p.y))}}
}
function hurt(s:CombatState,source:string,out:CombatEvent[]){const p=s.player;
 if(s.status!=='playing'||p.dashTicks>0||p.hurtTicks>0)return;
 p.hp--;p.hurtTicks=49;out.push(ev('hurt',p.x,p.y-15,source));
 if(p.hp===0){s.status='slip';s.slips++;s.lastSlip=source;s.chronoActive=false;out.push(ev('slip',p.x,p.y-15,source))}}
function finishGuard(s:CombatState,g:CombatGuard,out:CombatEvent[]){if(g.mode==='down')return;
 g.mode='down';g.timer=0;g.hp=0;g.alert=0;g.defeat=s.chip==='quiet'?'ko':'kill';
 if(g.defeat==='ko')s.trial.knockouts++;else s.trial.kills++;out.push(ev('hit',g.x,g.y-15,g.id,g.defeat));s.hitStopTicks=3}
function hitGuard(s:CombatState,g:CombatGuard,reflected:boolean,out:CombatEvent[]){if(g.mode==='down')return;
 const behind=(s.player.x-g.x)*g.facing<=-3;
 if(g.kind==='warden'){
  if(reflected||!behind||g.mode!=='recovery'||g.plateSpent){out.push(ev('block',g.x,g.y-22,g.id));s.hitStopTicks=2;return}
  g.plateSpent=true;g.hp--;s.hitStopTicks=3;if(g.hp<=0){finishGuard(s,g,out);return}
  g.timer=Math.min(g.timer,33);out.push(ev('hit',g.x-g.facing*8,g.y-22,g.id,'plate'));return;
 }
 // Quiet means quiet: an undetected back strike is instant; frontal shock takes two touches.
 // An accurately returned pulse can also disable a sentry without adding a fatality.
 g.hp-=s.chip==='force'||reflected||behind?2:1;s.hitStopTicks=3;
 if(g.hp<=0)finishGuard(s,g,out);else{g.mode='recovery';g.timer=37;g.alert=82;g.lastX=s.player.x;out.push(ev('hit',g.x,g.y-15,g.id,'wound'))}}
function swing(s:CombatState,out:CombatEvent[]){const p=s.player;if(p.attackTicks<10||p.attackTicks>13)return;
 for(const g of s.guards){if(g.mode==='down'||p.attackTargets.includes(g.id))continue;
 const forward=(g.x-p.x)*p.attackFacing,reach=s.chip==='force'?33:28;
 if(forward>=-3&&forward<=reach&&Math.abs((p.y-(p.crouched?10:13))-(g.y-14))<=21){p.attackTargets.push(g.id);hitGuard(s,g,false,out)}}
 for(const d of s.drones){
  if(d.alert==='disabled'||p.attackTargets.includes(d.id))continue;
  const dx=d.x-p.x,bodyY=p.y-(p.crouched?8:13),fromAbove=near(dx,0,17)&&d.y-p.y>=-8&&d.y-p.y<=20&&p.vy>=-1;
  const inReach=s.chip==='force'?dx*p.attackFacing>=-5&&dx*p.attackFacing<=34&&near(bodyY,d.y,20):
    fromAbove||(near(dx,0,18)&&near(bodyY,d.y,15));
  if(inReach){p.attackTargets.push(d.id);disableDrone(s,d,s.chip==='force'?'blade':'emp',out);s.hitStopTicks=3}
 }
}
function alarm(s:CombatState,g:CombatGuard,out:CombatEvent[]){if(g.mode==='patrol'||g.mode==='investigate'){g.mode='alert';g.timer=0;g.alert=100;g.lastX=s.player.x;out.push(ev('alert',g.x,g.y-30,g.id))}}
function lockedAim(s:CombatState,g:CombatGuard){g.targetX=s.player.x;g.targetY=s.player.y-(s.player.crouched?8:15);g.facing=face(g.targetX-g.x,g.facing)}
function shoot(s:CombatState,g:CombatGuard,out:CombatEvent[]){
 // Stylized memory-pulses travel toward the telegraphed point, not homing after release.
 const speed=g.kind==='warden'?2.83:2.45,ox=g.x+g.facing*10,oy=g.y-(g.kind==='warden'?24:19),dx=g.targetX-ox,dy=g.targetY-oy;
 const angle=Math.atan2(dy,Math.abs(dx)<.01?g.facing*.01:dx),fan=g.kind==='warden'?[-.12,0,.12]:[0];
 for(const d of fan)s.projectiles.push({id:++s.shotId,owner:g.id,x:ox,y:oy,vx:Math.cos(angle+d)*speed,vy:Math.sin(angle+d)*speed,ttl:145,reflected:false});
 out.push({...ev('shot',ox,oy,g.id),facing:g.facing})}
function updateCamera(s:CombatState,dt:number,out:CombatEvent[]){const c=COMBAT_ROOMS[s.room].camera;if(!c||s.panel?.disabled)return;const p=s.player;
 const tt=clamp((p.y-13-c.y)/(floor-c.y),0,1),center=c.x+(cameraFocusX(s)-c.x)*tt;
 const spotted=p.y>c.y+12&&near(p.x,center,c.range*tt+4)&&!p.dashTicks&&!isHiddenInCover(s);
 s.cameraHeat=clamp(s.cameraHeat+(spotted?2.7:-1.65)*dt,0,100);
 if(s.cameraHeat>=100&&!s.cameraAlarm){s.cameraAlarm=true;out.push(ev('camera',c.x,c.y));for(const g of s.guards)alarm(s,g,out)}
 if(s.cameraHeat<12)s.cameraAlarm=false;
}
function updateGuard(s:CombatState,g:CombatGuard,dt:number,out:CombatEvent[]){if(g.mode==='down')return;g.poseTime+=dt;const p=s.player,distance=Math.abs(p.x-g.x);
 if(g.mode==='windup'){
  // After the warning starts the facing/aim stays locked, including the entire recovery.
  const before=g.timer;g.timer-=dt;
  if(before>18&&g.timer<=18)out.push({...ev('tell',g.x+g.facing*8,g.y-(g.kind==='guard'?17:22),g.id),facing:g.facing});
  if(g.timer<=0){if(g.kind==='guard'){
   const ahead=(p.x-g.x)*g.facing;if(ahead>=-2&&ahead<=26&&near(p.y,g.y,22))hurt(s,g.id,out);
  }else shoot(s,g,out);
   g.mode='recovery';g.timer=g.kind==='warden'?88:g.kind==='marksman'?48:34;g.plateSpent=false}return;
 }
 if(g.mode==='recovery'){g.timer-=dt;if(g.timer<=0){g.mode='alert';g.timer=g.kind==='warden'?13:6}return}
 if(g.kind==='warden'){
  const saw=canGuardSee(s,g);if(g.mode==='patrol'&&(saw||(distance<113&&near(p.y,g.y,48))))alarm(s,g,out);
  if(g.mode==='alert'){g.timer-=dt;if(g.timer>0)return;g.facing=face(p.x-g.x,g.facing);
   if(distance>153){g.x=clamp(g.x+g.facing*.54*dt,58,COMBAT_ROOMS[s.room].width-60)}
   if(distance<=187){lockedAim(s,g);g.mode='windup';g.timer=39;g.plateSpent=true}}
  return;
 }
 if(g.mode==='alert'){
  g.timer-=dt;const spotted=canGuardSee(s,g),hidden=isHiddenInCover(s),close=distance<32&&near(p.y,g.y,25)&&!hidden;
  if(spotted||close)g.lastX=p.x;
  // Losing the player at a crate lets suspicion cool down instead of tracking through cover.
  if(!spotted&&!close){g.alert=clamp(g.alert-.35*dt,0,100);if(g.alert<=28){g.mode='investigate';g.timer=74;g.lookDelay=13;return}}
  else g.alert=100;
  g.facing=face(g.lastX-g.x,g.facing);
  if(g.kind==='marksman'){
   if(g.timer<=0&&spotted){lockedAim(s,g);g.mode='windup';g.timer=28}
  }else if(g.timer<=0&&close){lockedAim(s,g);g.mode='windup';g.timer=21}
  else if(Math.abs(g.lastX-g.x)>15)g.x=clamp(g.x+g.facing*.81*dt,Math.max(10,g.left-94),Math.min(COMBAT_ROOMS[s.room].width-10,g.right+94));
  return;
 }
 const seen=canGuardSee(s,g),heard=distance<combatNoiseRadius(s)&&near(p.y,g.y,34);
 if(seen||heard){g.alert=clamp(g.alert+(seen?(p.crouched?1.05:3.2):1.55)*dt,0,100);g.lastX=p.x}
 else g.alert=clamp(g.alert-.39*dt,0,100);
 if(g.alert>=76){alarm(s,g,out);return}
 if(g.mode==='patrol'&&g.alert>=20){g.mode='investigate';g.timer=89;g.lookDelay=15;return}
 if(g.mode==='investigate'){
  g.lookDelay-=dt;g.timer-=dt;if(g.lookDelay<=0){g.facing=face(g.lastX-g.x,g.facing);if(Math.abs(g.lastX-g.x)>17)g.x=clamp(g.x+g.facing*.33*dt,g.left,g.right)}
  if(g.timer<=0&&g.alert<13){g.mode='patrol';g.timer=31}return;
 }
 if(g.timer>0){g.timer-=dt;return}g.x+=g.facing*(g.kind==='marksman'?.19:.31)*dt;
 if(g.x<=g.left||g.x>=g.right){g.x=clamp(g.x,g.left,g.right);g.facing=g.facing===1?-1:1;g.timer=g.kind==='marksman'?95:55}
}
export const DRONE_SCAN_DEPTH=94;
const DRONE_TELL=24, DRONE_BURST_GAP=8, HACK_TICKS=60;
function droneEvent(type:CombatEventType,d:CombatDrone,x=d.x,y=d.y):CombatEvent{
 return {type,x,y,id:d.id,kind:d.disabled,method:d.disabled,facing:d.facing};
}
function disableDrone(s:CombatState,d:CombatDrone,method:DroneDisable,out:CombatEvent[]){
 if(d.alert==='disabled')return;
 d.alert='disabled';d.disabled=method;d.disabledAt=s.worldTime;d.age=0;d.laserTicks=0;d.burstTicks=0;d.vy=.42;
 out.push(droneEvent('drone-down',d));
}
function crashNoise(s:CombatState,d:CombatDrone){
 let closest:CombatGuard|undefined,dist=123;
 for(const g of s.guards){
  if(g.mode==='down')continue;
  const delta=Math.hypot(g.x-d.x,(g.y-d.y)*1.25);
  if(delta<dist){closest=g;dist=delta}
 }
 if(closest&&(closest.mode==='patrol'||closest.mode==='investigate')){
  closest.mode='investigate';closest.alert=Math.max(closest.alert,38);closest.lastX=d.x;closest.timer=104;closest.lookDelay=9;
 }
}
function droneSees(s:CombatState,d:CombatDrone){
 const p=s.player;
 if(p.dashTicks>0||isHiddenInCover(s))return false;
 const dy=p.y-(p.crouched?8:15)-d.y;
 return dy>=4&&dy<=DRONE_SCAN_DEPTH&&near(p.x,d.x+d.facing*.43*dy,.41*dy+7);
}
function launchDronePulse(s:CombatState,d:CombatDrone,out:CombatEvent[],second=false){
 const x=d.x+d.facing*6,y=d.y+4;
 const theta=Math.atan2(d.targetY-y,d.targetX-x)+(second?d.facing*.035:0),speed=2.42;
 s.projectiles.push({id:++s.shotId,owner:d.id,x,y,vx:Math.cos(theta)*speed,vy:Math.sin(theta)*speed,ttl:130,reflected:false});
 out.push(droneEvent('drone-shot',d,x,y));
}
function updateDrone(s:CombatState,d:CombatDrone,dt:number,out:CombatEvent[]){
 const r=COMBAT_ROOMS[s.room],p=s.player;
 d.age+=dt;
 if(d.alert==='disabled'){
  if(d.crashed)return;
  d.vy=Math.min(4.8,d.vy+.22*dt);
  d.x=clamp(d.x+d.vx*dt,8,r.width-8);d.y+=d.vy*dt;d.vx*=Math.pow(.90,dt);
  if(d.y>=r.floor-5){d.y=r.floor-5;d.vx=d.vy=0;d.crashed=true;
   if(d.disabled==='blade'||d.disabled==='deflect')crashNoise(s,d);
   out.push(droneEvent('drone-crash',d));
  }
  return;
 }
 const seen=droneSees(s,d),heard=Math.abs(p.x-d.x)<combatNoiseRadius(s)&&Math.abs(p.y-d.y)<92;
 if(seen||heard)d.lastX=p.x;
 d.cooldown=Math.max(0,d.cooldown-dt);
 if(d.laserTicks>0){
  d.laserTicks=Math.max(0,d.laserTicks-dt);d.vx=0;
  if(d.laserTicks<1e-6){d.laserTicks=0;launchDronePulse(s,d,out);d.burstTicks=DRONE_BURST_GAP}
  return;
 }
 if(d.burstTicks>0){
  d.burstTicks=Math.max(0,d.burstTicks-dt);
  if(d.burstTicks<1e-6){d.burstTicks=0;launchDronePulse(s,d,out,true);d.cooldown=81}
  return;
 }
 d.suspicion=clamp(d.suspicion+(seen?(p.crouched?.92:2.65):heard?1.15:-.76)*dt,0,100);
 if(d.alert==='alert'){
  if(d.suspicion<27)d.alert='suspicious';
 }else if(d.suspicion>=69){d.alert='alert'}
 else if(d.alert==='patrol'&&d.suspicion>=20)d.alert='suspicious';
 else if(d.alert==='suspicious'&&d.suspicion<10)d.alert='patrol';
 if(d.alert==='alert'&&d.cooldown<=0&&seen){
  d.targetX=p.x;d.targetY=p.y-(p.crouched?8:15);d.facing=face(d.targetX-d.x,d.facing);
  d.laserTicks=DRONE_TELL;d.vx=0;out.push(droneEvent('drone-tell',d));return;
 }
 const seed=r.drones?.find(x=>x.id===d.id);if(!seed)return;
 const x0=d.x,point=seed.waypoints[d.waypoint];
 if(d.alert==='patrol'){
  d.x=approach(d.x,point.x,.48*dt);d.baseY=approach(d.baseY,point.y,.23*dt);
  if(near(d.x,point.x,.29)&&near(d.baseY,point.y,.29))d.waypoint=(d.waypoint+1)%seed.waypoints.length;
 }else{
  const offset=face(d.lastX-d.x,d.facing)*28;
  const lo=Math.min(...seed.waypoints.map(w=>w.x))-48,hi=Math.max(...seed.waypoints.map(w=>w.x))+48;
  d.x=approach(d.x,clamp(d.lastX-offset,lo,hi),.68*dt);
  d.baseY=approach(d.baseY,p.y<145?91:112,.21*dt);
 }
 d.vx=(d.x-x0)/dt;
 if(d.alert!=='patrol')d.facing=face(d.lastX-d.x,d.facing);
 else if(Math.abs(d.vx)>.035)d.facing=face(d.vx,d.facing);
 d.y=d.baseY+Math.sin(d.age*.086+(s.room-1)*1.64)*2.65;
}
function nearPanel(s:CombatState){
 const h=s.panel,p=s.player;
 return !!h&&!h.disabled&&p.grounded&&!p.dashTicks&&near(p.x,h.x,23)&&near(p.y-13,h.y,21);
}
function updatePanel(s:CombatState,held:boolean,out:CombatEvent[]){
 const h=s.panel;if(!h||h.disabled)return;
 if(!held||!nearPanel(s)){h.progress=0;return}
 const ticks=Math.round(h.progress*HACK_TICKS)+1;
 h.progress=Math.min(1,ticks/HACK_TICKS);
 if(ticks<HACK_TICKS)return;
 h.disabled=true;s.cameraHeat=0;s.cameraAlarm=false;
 for(const d of s.drones)disableDrone(s,d,'panel',out);
 s.projectiles=s.projectiles.filter(b=>!s.drones.some(d=>d.id===b.owner));
 out.push(ev('panel',h.x,h.y));
}
// Continuous segment–box intersection avoids crossing a one-pixel target during a fast tick.
function intersects(x0:number,y0:number,x1:number,y1:number,x:number,y:number,w:number,h:number){let lo=0,hi=1;
 const clip=(v:number,d:number,a:number,b:number)=>{if(Math.abs(d)<1e-7)return v>=a&&v<=b;const t=(a-v)/d,u=(b-v)/d;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));return lo<=hi};
 return clip(x0,x1-x0,x,x+w)&&clip(y0,y1-y0,y,y+h)}
function updateShots(s:CombatState,dt:number,out:CombatEvent[]){const p=s.player,r=COMBAT_ROOMS[s.room],alive:CombatProjectile[]=[];
 for(const b of s.projectiles){if(s.status!=='playing')break;const x0=b.x,y0=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;b.ttl-=dt;
  if(b.ttl<=0||b.x<0||b.x>r.width||b.y<14||b.y>r.floor+1)continue;
  if(!b.reflected&&s.chronoActive&&p.attackTicks>=10&&p.attackTicks<=13&&p.attackFacing*b.vx<0){const left=p.x+(p.attackFacing<0?-24:0),top=p.y-(p.crouched?22:35);
   if(intersects(x0,y0,b.x,b.y,left,top,24,p.y-top-2)){
    const owner=s.guards.find(g=>g.id===b.owner),drone=s.drones.find(d=>d.id===b.owner);
    const tx=owner?.x??drone?.x??(p.x+p.attackFacing*130),ty=owner?owner.y-17:drone?.y??b.y;
    const dx=tx-b.x,dy=ty-b.y,len=Math.hypot(dx,dy)||1;b.vx=dx/len*4.4;b.vy=dy/len*4.4;b.reflected=true;b.ttl=140;
    out.push(ev('parry',b.x,b.y,b.owner));learn(s,'parry',out);s.hitStopTicks=4;alive.push(b);continue;
   }}
  if(b.reflected){
   const drone=s.drones.find(d=>d.alert!=='disabled'&&intersects(x0,y0,b.x,b.y,d.x-8,d.y-5,16,10));
   if(drone){disableDrone(s,drone,'deflect',out);s.hitStopTicks=3;continue}
   const hit=s.guards.find(g=>g.mode!=='down'&&intersects(x0,y0,b.x,b.y,g.x-6,g.y-29,12,29));if(hit){hitGuard(s,hit,true,out);continue}
  }
  else{
   // Foreground cover intercepts pulse traces. Neither a crouched body in cover nor a dash is punished behind it.
   if(r.cover.some(c=>intersects(x0,y0,b.x,b.y,c.x,c.y,c.w,c.h)))continue;
   const hh=p.crouched?16:31;if(!p.dashTicks&&intersects(x0,y0,b.x,b.y,p.x-5,p.y-hh,10,hh)){hurt(s,b.owner,out);continue}
  }
  alive.push(b)
 }s.projectiles=alive;
}
export function canExitCombat(s:CombatState):boolean{
 if(s.room===0)return s.stealthPass||s.guards.every(g=>g.mode==='down');
 return s.room!==3||s.guards.every(g=>g.kind!=='warden'||g.mode==='down');
}
export function combatExitHint(s:CombatState):string|null{return canExitCombat(s)?null:s.room===0?'Спрячься за ящиком [S] или выведи дозорного из строя.':'Дверь на запоре. Обойди оперативника после залпа.'}
export function combatInteraction(s:CombatState):'evidence'|'charm'|'exit'|'locked'|'descend'|'hack'|null{
 const p=s.player,r=COMBAT_ROOMS[s.room];
 for(const item of r.interactables){if(!s.trial[item.id]&&near(p.x,item.x,23)&&near(p.y,item.y,16))return item.id}
 if(nearPanel(s))return 'hack';
 // The rightmost bridge ends above the switchboard door; do not offer a door while still on it.
 if(s.room===2&&p.y!==r.floor){return near(p.x,r.exitX,36)&&standsOnBridge(p,r)?'descend':null}
 if(near(p.x,r.exitX,26)&&near(p.y,r.floor,20))return canExitCombat(s)?'exit':'locked';
 return null;
}
function interact(s:CombatState,out:CombatEvent[]){const action=combatInteraction(s),p=s.player;if(action==='locked'){out.push(ev('block',p.x,p.y,'door'));return}
 if(action==='descend'){dropThrough(p);out.push(ev('descend',p.x,p.y));return}
 if(action==='exit'){s.status='exit';s.chronoActive=false;out.push(ev('clear',p.x,p.y,COMBAT_ROOMS[s.room].id),ev('exit',p.x,p.y));return}
 if(action==='evidence'||action==='charm'){s.trial[action]=true;out.push(ev(action,p.x,p.y-20,action))}}
/** One display-independent fixed tick. Provide held keyboard/pointer state; edges and buffers live in s. */
export function stepCombat(s:CombatState,i:Partial<CombatInput>={}):CombatEvent[]{const out:CombatEvent[]=[];rehydrateCombat(s);
 const held=(i.jump?1:0)|(i.dash?2:0)|(i.attack?4:0)|(i.interact?8:0),pressed=held&~s.held;s.held=held;
 if(s.status!=='playing')return out;s.tick++;const p=s.player;
 if(pressed&1)p.jumpBuffer=6;if(pressed&2)p.dashBuffer=5;if(pressed&4)p.attackBuffer=6;
 if(s.hitStopTicks>0){s.hitStopTicks--;if(pressed&8)interact(s,out);return out}
 if(!i.chrono)s.chronoLatch=false;
 s.chronoActive=!!i.chrono&&!s.chronoLatch&&s.charge>=.64;
 if(s.chronoActive){s.charge=Math.max(0,s.charge-.64);s.chargeDelay=27;learn(s,'chrono',out);if(s.charge<.64)s.chronoLatch=true}
 else if(s.chargeDelay>0)s.chargeDelay--;else s.charge=Math.min(100,s.charge+.39);
 const dt=s.chronoActive?.3:1;s.worldTime+=dt;movePlayer(s,i,out);swing(s,out);updatePanel(s,!!i.interact,out);updateCamera(s,dt,out);
 for(const g of s.guards){if(s.status!=='playing')break;updateGuard(s,g,dt,out)}
 if(s.status==='playing')for(const d of s.drones)updateDrone(s,d,dt,out);
 if(s.status==='playing')updateShots(s,dt,out);if(s.status==='playing'&&(pressed&8))interact(s,out);
 p.dashTicks=Math.max(0,p.dashTicks-1);p.attackTicks=Math.max(0,p.attackTicks-1);return out;
}
