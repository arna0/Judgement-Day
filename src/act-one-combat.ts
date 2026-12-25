/** Кассета I • authored routes and isolated deterministic 60 Hz simulation.
 * World coordinates are native canvas pixels; actors use a sole/foot anchor.
 * The simulation owns no globals, timers, DOM, save slots or render context. */
import {DEEP_COMBAT_TUNING as T} from './types/contracts.ts';
import {EXTRA_ROOMS,nextActOneRoom,newRouteProgress,routeExitOpen,routeNodeTarget,activateRouteNode,routeGoal,type RouteProgress} from './act-one-route.ts';
import {moveActOnePlayer,ensureMotion,slideInvulnerable,combatMotionHeight,type ActOneMotion} from './act-one-motion.ts';
import {initialScan,moveSentry,hearWeapon,reportContact,chooseRelayPost} from './act-one-sentry.ts';
import {applyGuardImpulse,stepGuardBodies} from './act-one-body.ts';
import {dropGuardWeapon,combatWeaponTarget,pickupWeapon,releaseForProp,tossGun,fireGun,updateLooseWeapons,playerPulseContact,contactParam,type LooseCombatWeapon,type ArsenalEvent} from './act-one-arsenal.ts';
export {combatWeaponTarget};
import type {DroneVisual,DroneDisable,SecurityPanelVisual,CombatAttackPhase,CombatWeapon,CombatWeaponKind,CombatBodyMotion} from './types/contracts.ts';

import {createEnv,envInteraction,envInteract,isSteamObscured,stepEnv,doorOccludes,reserveGuards,type RoomEnv,type EnvironmentEventType,type PropKind} from './act-one-env.ts';

export const COMBAT_TUNING = Object.freeze({
  chronoScale:.25, strideDash:T.slideFrames, missCooldown:T.attackStartupFrames+T.attackActiveFrames+T.attackRecoveryFrames, armedWarning:T.rangedTellFrames, meleeWarning:T.meleeTellFrames,
  hitFreeze:3, downFreeze:4, parryFreeze:5, slideSpeed:5.85, wallSlide:.74,
});
export type CombatChip = 'quiet' | 'force';
export type Facing = -1 | 1;
export type CombatInput = {left:boolean;right:boolean;jump:boolean;crouch:boolean;dash:boolean;attack:boolean;chrono:boolean;interact:boolean;sprint?:boolean;throw?:boolean;aimX?:number;aimY?:number};
export type HintID='crouch'|'attack'|'dash'|'chrono'|'parry'|'throw';
export type CombatStatus='playing'|'slip'|'exit'|'complete';
export type GuardKind='guard'|'marksman'|'warden';
export type GuardMode='patrol'|'investigate'|'alert'|'windup'|'recovery'|'down';
export type CombatEventType='step'|'jump'|'land'|'descend'|'dash'|'attack'|'stroke'|'hit'|'parry'|'absolute-parry'|'shot'|'alert'|'evidence'|'charm'|'filter'|'slip'|'exit'|'clear'|'restart'|'hint'|'hurt'|'block'|'camera'|'tell'|'drone-tell'|'drone-shot'|'drone-down'|'drone-crash'|'panel'|'clash'|'wall-slide'|'wall-jump'|'route-node'|EnvironmentEventType|ArsenalEvent;
export type CombatEvent={type:CombatEventType;x:number;y:number;id?:string;kind?:'ko'|'kill'|'plate'|'wound'|DroneDisable;method?:DroneDisable;facing?:Facing;dx?:number;dy?:number;via?:'melee'|'reflect'|'fire'|'takedown';weapon?:CombatWeaponKind;ammo?:number;combo?:number;pointBlank?:boolean};
export type GuardSeed={id:string;kind:GuardKind;x:number;y:number;facing:Facing;left:number;right:number;wait:number;postRadius?:number};
export type DroneSeed={id:string;facing:Facing;waypoints:readonly {x:number;y:number}[]};
export type RoomHint={id:HintID;x:number;y:number;text:string};
export type CombatRoom={id:string;name:string;width:number;floor:number;exitX:number;platforms:readonly {x:number;y:number;w:number}[];
 walls:readonly {x:number;y:number;w:number;h:number}[];cover:readonly {x:number;y:number;w:number;h:number}[];guards:readonly GuardSeed[];camera:{x:number;y:number;range:number}|null;
 interactables:readonly {id:'evidence'|'charm'|'filter';x:number;y:number}[];hints:readonly RoomHint[];
 drones?:readonly DroneSeed[];panel?:{x:number;y:number}};
const floor=184;
const brokenFilter={id:'filter',x:570,y:floor} as const;
const cover=(x:number,w:number,h=23)=>({x,y:floor-h,w,h});
const guard=(id:string,kind:GuardKind,x:number,y:number,facing:Facing,left:number,right:number,wait:number):GuardSeed=>({id,kind,x,y,facing,left,right,wait});
export const COMBAT_ROOMS:readonly CombatRoom[]=[
 {id:'airlock',name:'Шлюз',width:560,floor,exitX:537,walls:[{x:188,y:125,w:7,h:24}],
  platforms:[{x:96,y:151,w:76},{x:186,y:124,w:122},{x:332,y:148,w:74}],cover:[cover(127,41),cover(306,38),cover(425,38)],
  guards:[
   guard('lock-01','guard',242,184,1,236,296,220),
   guard('lock-02','marksman',328,184,-1,316,396,120),
   guard('lock-03','marksman',268,124,-1,208,298,130),
  ],camera:null,interactables:[],
  hints:[{id:'crouch',x:130,y:145,text:'[S] Тише'},{id:'throw',x:180,y:109,text:'[F] Бросок'},{id:'attack',x:258,y:135,text:'[J / ЛКМ] Удар'}]},
 {id:'watch',name:'Коридор наблюдения',width:700,floor,exitX:677,walls:[{x:250,y:121,w:6,h:28},{x:444,y:129,w:6,h:19}],
  platforms:[{x:85,y:151,w:75},{x:169,y:120,w:83},{x:280,y:128,w:173},{x:497,y:149,w:82}],
  cover:[cover(139,42),cover(302,42),cover(476,43)],camera:{x:243,y:63,range:36},interactables:[],
  drones:[{id:'sky-watch',facing:1,waypoints:[{x:319,y:111},{x:395,y:106},{x:444,y:114},{x:334,y:115}]}],panel:{x:150,y:164},
  guards:[
   guard('watch-01','guard',258,184,-1,226,326,90),
   guard('watch-02','marksman',382,128,-1,342,412,110),
   guard('watch-03','marksman',492,184,-1,458,540,100),
   guard('watch-04','guard',585,184,-1,550,628,85),
  ],
  hints:[{id:'dash',x:209,y:153,text:'[Q] Подкат'},{id:'chrono',x:285,y:91,text:'[Space / ПКМ] Хроно'},{id:'parry',x:397,y:92,text:'[ЛКМ / J] Отразить'}]},
 {id:'switchboard',name:'Щитовая',width:860,floor,exitX:837,walls:[{x:484,y:119,w:7,h:29},{x:657,y:134,w:7,h:15}],
  platforms:[{x:64,y:151,w:91},{x:154,y:118,w:126},{x:312,y:118,w:144},{x:480,y:118,w:155},{x:658,y:133,w:108},{x:785,y:154,w:43}],
  cover:[cover(107,45),cover(290,45),cover(442,59),cover(672,40)],camera:null,
  guards:[
   guard('relay-01','guard',236,184,-1,231,248,140),
   guard('relay-02','marksman',278,184,-1,270,286,130),
   guard('relay-03','marksman',398,118,-1,334,444,105),
   guard('relay-04','guard',520,184,-1,472,584,90),
   guard('relay-05','marksman',695,184,-1,642,746,100),
  ],
  interactables:[{id:'evidence',x:557,y:118}],hints:[],
  drones:[{id:'sky-relay',facing:-1,waypoints:[{x:590,y:94},{x:555,y:98},{x:468,y:103},{x:522,y:95}]}],panel:{x:133,y:164}},
 {id:'boiler',name:'Котельная',width:740,floor,exitX:717,walls:[{x:296,y:125,w:7,h:24}],
  platforms:[{x:87,y:151,w:96},{x:206,y:124,w:97},{x:439,y:141,w:97}],
  cover:[cover(110,46,24),cover(595,34,29)],camera:null,
  guards:[
   guard('boiler-01','marksman',258,124,-1,216,290,85),
   guard('boiler-02','guard',318,184,-1,276,356,65),
   guard('vector-07','warden',412,184,-1,316,506,60),
   guard('boiler-03','marksman',508,141,-1,484,530,90),
  ],interactables:[brokenFilter,{id:'charm',x:630,y:184}],hints:[]},
 ...EXTRA_ROOMS,
];
export type CombatPlayer={x:number;y:number;vx:number;vy:number;facing:Facing;grounded:boolean;crouched:boolean;hp:number;hurtTicks:number;
 moveTicks:number;stride:number;dashTicks:number;dashCooldown:number;dashFacing:Facing;attackTicks:number;attackFacing:Facing;attackTargets:string[];
 coyote:number;jumpBuffer:number;dropTicks:number;attackBuffer:number;dashBuffer:number;
 attackX:number;attackY:number;attackCooldown:number;attackBoost:number;attackOriginX:number;attackOriginY:number;
 pendingAimX:number;pendingAimY:number;pendingExplicit:boolean;attackExplicit:boolean;wallSide:-1|0|1;wallKick:number;wallGrace:number;throwBuffer:number;throwX:number;throwY:number;
 motion?:ActOneMotion;attackPhase:CombatAttackPhase;attackFrame:number;combo:number;comboWindow:number;attackConfirmed:boolean;attackParried:boolean;
 attackAimX:number;attackAimY:number;lungeDistance:number;strokeFromX:number;strokeFromY:number;weapon:CombatWeapon|null;emptySounded:boolean;takedownTicks:number;takedownId:string|null};
export type CombatGuard=GuardSeed & {homeX:number;hp:number;maxHp:number;alert:number;mode:GuardMode;timer:number;lookDelay:number;lastX:number;
 targetX:number;targetY:number;plateSpent:boolean;defeat:'ko'|'kill'|null;poseTime:number;stunTicks:number;shieldOpenTicks:number;kickX:number;body?:CombatBodyMotion;lastBurst?:number;walking?:boolean;postX?:number;guardBroken?:boolean};
export type CombatDrone=DroneVisual & {vx:number;vy:number;baseY:number;waypoint:number;suspicion:number;lastX:number;
 burstTicks:number;cooldown:number;disabledAt:number|null;crashed:boolean};
export type CombatProjectile={id:number;owner:string;x:number;y:number;vx:number;vy:number;ttl:number;reflected:boolean;friendly?:CombatWeaponKind;burst?:number;originX?:number;originY?:number;skipCover?:number};
export type RoomRecord={kills:number;knockouts:number;evidence:boolean;charm:boolean;routeSector?:4|5;routeAccess?:'upper'|'lower'};
export type EntryLoadout={gun:{kind:CombatWeaponKind;ammo:number}|null;prop:{kind:PropKind;id:string}|null};
export type CombatState={extendedRoute?:boolean;routeProgress?:RouteProgress;entryLoadout?:EntryLoadout;filterSeen:boolean;weapons:LooseCombatWeapon[];env:RoomEnv;chip:CombatChip;room:number;tick:number;worldTime:number;status:CombatStatus;player:CombatPlayer;guards:CombatGuard[];projectiles:CombatProjectile[];
 drones:CombatDrone[];panel:SecurityPanelVisual|null;charge:number;chronoActive:boolean;chronoLatch:boolean;chargeDelay:number;hitStopTicks:number;parrySlowTicks?:number;parryStreak?:number;absoluteParryTicks?:number;cameraHeat:number;cameraAlarm:boolean;stealthPass:boolean;alarmed?:boolean;chain?:number;chainTicks?:number;slips:number;
 trial:RoomRecord;cleared:RoomRecord[];seenHints:HintID[];hintTicks:Partial<Record<HintID,number>>;lastSlip:string|null;shotId:number;held:number};
const blank=():RoomRecord=>({kills:0,knockouts:0,evidence:false,charm:false});
const emptyLoadout=():EntryLoadout=>({gun:null,prop:null});
/** Only the held slot crosses the threshold. No mutable room objects are shared:
 * retry always reads the last entrance, not whatever was fired, picked or thrown since. */
function readCarried(s:CombatState):EntryLoadout {
 const w=s.player.weapon,q=s.env.props.find(a=>a.state==='held'&&a.id===s.env.held);
 return {gun:w?{kind:w.kind,ammo:w.ammo}:null,prop:!w&&q?{kind:q.kind,id:q.id}:null};
}
function restoreCarried(s:CombatState,loadout:EntryLoadout){
 const gun=loadout.gun,prop=loadout.prop;
 s.entryLoadout={gun:gun?{...gun}:null,prop:!gun&&prop?{...prop}:null};
 if(gun)s.player.weapon={...gun,cooldown:0};
 else if(prop){
  s.env.props=s.env.props.filter(q=>q.id!==prop.id);
  s.env.props.push({...prop,state:'held',x:s.player.x,y:s.player.y-16,vx:0,vy:0,spin:0,angle:0,age:0,skipCover:-1});
  s.env.held=prop.id;s.env.heldAt=s.tick;
 }
}
const newPlayer=(y:number):CombatPlayer=>({x:29,y,vx:0,vy:0,facing:1,grounded:true,crouched:false,hp:1,hurtTicks:0,moveTicks:0,stride:0,
 dashTicks:0,dashCooldown:0,dashFacing:1,attackTicks:0,attackFacing:1,attackTargets:[],coyote:5,jumpBuffer:0,dropTicks:0,attackBuffer:0,dashBuffer:0,
 attackX:1,attackY:0,attackCooldown:0,attackBoost:0,attackOriginX:29,attackOriginY:y,pendingAimX:1,pendingAimY:0,pendingExplicit:false,attackExplicit:false,
 wallSide:0,wallKick:0,wallGrace:0,throwBuffer:0,throwX:1,throwY:0,motion:undefined,attackPhase:'idle',attackFrame:-1,combo:0,comboWindow:0,attackConfirmed:false,attackParried:false,
 attackAimX:1,attackAimY:0,lungeDistance:T.lungeDistance,strokeFromX:29,strokeFromY:y,weapon:null,emptySounded:false,takedownTicks:0,takedownId:null});
function seedGuard(g:GuardSeed):CombatGuard{return {...g,homeX:g.x,hp:2,maxHp:2,alert:0,mode:'patrol',timer:initialScan(g.wait),lookDelay:0,lastX:g.x,targetX:g.x,targetY:g.y-12,
 plateSpent:false,defeat:null,poseTime:0,stunTicks:0,shieldOpenTicks:0,kickX:0}}
function seedDrone(d:DroneSeed):CombatDrone{
 const {x,y}=d.waypoints[0];
 return {id:d.id,x,y,baseY:y,vx:0,vy:0,facing:d.facing,alert:'patrol',laserTicks:0,targetX:x,targetY:y,age:0,
  waypoint:1,suspicion:0,lastX:x,burstTicks:0,cooldown:0,disabledAt:null,crashed:false};
}
function seedPanel(room:CombatRoom):SecurityPanelVisual|null{return room.panel?{...room.panel,progress:0,disabled:false}:null}
/** Fill only absent fields when loading a v0.8 cassette; a defeated actor or recorded fact never respawns. */
export function rehydrateCombat(s:CombatState):CombatState{
 const r=COMBAT_ROOMS[s.room];
 if(typeof s.filterSeen!=='boolean')s.filterSeen=false;
 if(!Array.isArray(s.drones))s.drones=(r.drones??[]).map(seedDrone);
 if(s.panel===undefined)s.panel=seedPanel(r);
 if(s.env===undefined){
  s.env=createEnv(s.room);
  // A v0.8 save made at the door has not simulated any actors yet. Seat those fresh
  // guards at the new authored positions; leave already-played attempts untouched.
  if(s.room===2&&s.worldTime===0&&s.status==='playing'){
   for(const seed of r.guards){
    const index=s.guards.findIndex(g=>g.id===seed.id&&g.mode==='patrol'&&g.poseTime===0&&g.alert===0);
    if(index!==-1)s.guards[index]=seedGuard(seed);
   }
  }
 }
 // Pre-carry room entrances were always empty. Preserve live inventory without treating it as a rewind award.
 if(s.entryLoadout===undefined)s.entryLoadout=emptyLoadout();
 const p=s.player;
 if(p.attackX===undefined || p.attackCooldown===undefined){
  p.attackX=p.attackFacing??p.facing;p.attackY=0;p.attackCooldown=Math.max(0,p.attackTicks);p.attackBoost=0;
  p.attackOriginX=p.x;p.attackOriginY=p.y;p.pendingAimX=p.facing;p.pendingAimY=0;p.pendingExplicit=false;p.attackExplicit=false;
  p.wallSide=0;p.wallKick=0;p.wallGrace=0;p.throwBuffer=0;p.throwX=p.facing;p.throwY=0;p.hp=Math.min(p.hp,1);
 }
 if(!Array.isArray(s.weapons))s.weapons=[];
 if(p.attackPhase===undefined){
  // Legacy snapshots used a different 15-tick slash envelope. Do not replay an
  // already committed strike when upgrading an in-flight attempt.
  Object.assign(p,{attackPhase:'idle',attackFrame:-1,combo:0,comboWindow:0,attackConfirmed:false,attackParried:false,
   attackAimX:p.facing,attackAimY:0,lungeDistance:T.lungeDistance,strokeFromX:p.x,strokeFromY:p.y,weapon:null,emptySounded:false,takedownTicks:0,takedownId:null,
   attackTicks:0,attackCooldown:0,attackBoost:0,attackBuffer:0,attackTargets:[]});
 }
 ensureMotion(p);
 if(typeof s.alarmed!=='boolean')s.alarmed=false;
 if(typeof s.chain!=='number')s.chain=0;
 if(typeof s.chainTicks!=='number')s.chainTicks=0;
 if(typeof s.parrySlowTicks!=='number')s.parrySlowTicks=0;
 if(typeof s.parryStreak!=='number')s.parryStreak=0;
 if(typeof s.absoluteParryTicks!=='number')s.absoluteParryTicks=0;
 for(const g of s.guards)if(g.stunTicks===undefined){g.stunTicks=0;g.shieldOpenTicks=0;g.kickX=0;}
 return s;
}
export function createCombat(chip:CombatChip,extendedRoute=false):CombatState{return {chip,extendedRoute,routeProgress:newRouteProgress(),entryLoadout:emptyLoadout(),filterSeen:false,weapons:[],env:createEnv(0),room:0,tick:0,worldTime:0,status:'playing',player:newPlayer(floor),guards:COMBAT_ROOMS[0].guards.map(seedGuard),projectiles:[],drones:[],panel:null,
 charge:100,chronoActive:false,chronoLatch:false,chargeDelay:0,hitStopTicks:0,parrySlowTicks:0,parryStreak:0,absoluteParryTicks:0,cameraHeat:0,cameraAlarm:false,stealthPass:false,alarmed:false,chain:0,chainTicks:0,slips:0,trial:blank(),cleared:[],seenHints:[],hintTicks:{},
 lastSlip:null,shotId:0,held:0}}
function enter(s:CombatState,room:number,loadout:EntryLoadout=s.entryLoadout??emptyLoadout()){const r=COMBAT_ROOMS[room];s.room=room;s.routeProgress=newRouteProgress();s.status='playing';s.worldTime=0;s.player=newPlayer(r.floor);s.guards=r.guards.map(seedGuard);s.env=createEnv(room);s.weapons=[];s.filterSeen=false;restoreCarried(s,loadout);
 s.drones=(r.drones??[]).map(seedDrone);s.panel=seedPanel(r);
 s.projectiles=[];s.trial=blank();s.charge=100;s.chronoActive=false;s.chronoLatch=false;s.chargeDelay=0;s.hitStopTicks=0;s.parrySlowTicks=0;s.cameraHeat=0;s.cameraAlarm=false;s.stealthPass=false;s.alarmed=false;s.chain=0;s.chainTicks=0;
 // Keep edge buttons held across the frame boundary: E must not open two doors at once.
}
export function retryCombat(s:CombatState):void{if(s.status==='slip'||s.status==='playing'){
 const known=s.routeProgress?.checked===true;
 s.parryStreak=0;s.absoluteParryTicks=0;s.parrySlowTicks=0;
 enter(s,s.room);
 if(known&&s.routeProgress)s.routeProgress.checked=true;
}}
export const restartCombatRoom=retryCombat;
/** A live E press at a legal door requests transition; caller controls fade, then advances once. True only on the final door. */
export function advanceCombatRoom(s:CombatState):boolean{
 if(s.status!=='exit')return false;
 const access=s.extendedRoute&&(s.room===4||s.room===5)&&s.routeProgress?.confirmed;
 s.cleared.push({...s.trial,...access?{routeSector:s.room as 4|5,routeAccess:access}:{}});s.trial=blank();
 const next=nextActOneRoom(s);
 if(next===null){s.status='complete';s.chronoActive=false;s.projectiles=[];return true}
 enter(s,next,readCarried(s));return false;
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
 if(p.dashTicks>0)return 64;if(p.attackPhase==='active')return 47;return p.grounded&&p.moveTicks>T.runStartFrames&&Math.abs(p.vx)>.5?59:0;
}
function concealed(s:CombatState){return isHiddenInCover(s)||isSteamObscured(s,s.player.x,s.player.y-15)}
export function canGuardSee(s:CombatState,g:CombatGuard):boolean{const p=s.player,dx=(p.x-g.x)*g.facing;
 if(g.mode==='down'||g.stunTicks>0||dx<-2||concealed(s)||isSteamObscured(s,g.x,g.y-16)||solidInStroke(s,g.x,g.y-19,p.x,p.y-16))return false;
 const range=g.kind==='warden'?210:g.kind==='marksman'?178:132,dy=Math.abs((p.y-(p.crouched?9:17))-(g.y-20));return dx<=range&&dy<=16+dx*(g.kind==='marksman'?.48:.35)}
function standsOnBridge(p:CombatPlayer,r:CombatRoom):boolean{
 return p.grounded&&p.dropTicks===0&&r.platforms.some(pl=>p.x>=pl.x-2&&p.x<=pl.x+pl.w+2&&near(p.y,pl.y,.01));
}
function dropThrough(p:CombatPlayer){
 p.grounded=false;p.crouched=false;p.coyote=0;p.jumpBuffer=0;p.dropTicks=12;p.vy=Math.max(p.vy,.65);p.y+=1;
}
/** Both pointer and keyboard input describe a direction, not a position. Latch it on the
 * physical press (including hit-stop) so releasing/turning during a buffer cannot retarget. */
function aimVector(i:Partial<CombatInput>,facing:Facing){
 const explicit=Number.isFinite(i.aimX)&&Number.isFinite(i.aimY)&&Math.hypot(i.aimX!,i.aimY!)>.001;
 const dx=explicit?i.aimX!:Number(!!i.right)-Number(!!i.left),dy=explicit?i.aimY!:Number(!!i.crouch)-Number(!!i.jump),len=Math.hypot(dx,dy);
 return len>.001?{x:dx/len,y:dy/len,explicit:explicit||dy!==0}:{x:facing,y:0,explicit:false};
}
function impact(s:CombatState,ticks:number){s.hitStopTicks=Math.max(s.hitStopTicks,ticks)}
function triggerParryMomentum(s:CombatState,x:number,y:number,out:CombatEvent[],auto=false){
 s.parrySlowTicks=Math.max(s.parrySlowTicks??0,auto?10:T.parrySlowFrames);
 if(!auto&&(s.absoluteParryTicks??0)<=0){
  s.parryStreak=(s.parryStreak??0)+1;
  if(s.parryStreak>=T.absoluteParryThreshold){
   s.parryStreak=0;
   s.absoluteParryTicks=T.absoluteParryFrames;
   s.parrySlowTicks=Math.max(s.parrySlowTicks??0,26);
   s.charge=100;s.chronoLatch=false;s.player.dashCooldown=0;
   out.push({...ev('absolute-parry',x,y,'absolute-parry'),dx:s.player.facing,dy:0,facing:s.player.facing});
  }
 }
}
function hurt(s:CombatState,source:string,out:CombatEvent[]){const p=s.player;
 if(s.status!=='playing'||slideInvulnerable(p)||p.hurtTicks>0)return;
 // Absolute Parry safety net: while active, nothing can harm Marat — automatically parries!
 if((s.absoluteParryTicks??0)>0){
  rewardFlow(s);
  triggerParryMomentum(s,p.x,p.y-16,out,true);
  out.push({...ev('parry',p.x,p.y-16,source),dx:p.facing,dy:0,facing:p.facing});
  impact(s,3);
  return;
 }
 p.hp=0;p.hurtTicks=49;s.parryStreak=0;s.parrySlowTicks=0;s.absoluteParryTicks=0;out.push(ev('hurt',p.x,p.y-15,source));
 if(p.hp===0){s.status='slip';s.slips++;s.lastSlip=source;s.chronoActive=false;out.push(ev('slip',p.x,p.y-15,source))}}
type HitInfo={via:'melee'|'reflect'|'fire'|'takedown';weapon?:CombatWeaponKind;pointBlank?:boolean};
function confirmContact(p:CombatPlayer){
 p.attackConfirmed=true;p.attackCooldown=0;
 if(!p.grounded)ensureMotion(p).rebound=T.reboundFrames;
}
function rewardFlow(s:CombatState){
 s.chain=Math.min(9,(s.chain??0)+1);s.chainTicks=T.flowWindowFrames;
 s.charge=Math.min(100,s.charge+T.flowChronoRefill);s.chargeDelay=0;s.chronoLatch=false;
 s.player.dashCooldown=0;
}
function propagateAlert(s:CombatState,x:number,y:number,radius:number,out:CombatEvent[]){
 for(const g of s.guards){
  if(g.mode==='down'||g.stunTicks>0)continue;
  if(Math.hypot(g.x-x,(g.y-16-y)*1.25)<=radius){
   if(g.mode==='patrol'||g.mode==='investigate')alarm(s,g,out);
   else g.lastX=s.player.x;
  }
 }
}
function finishGuard(s:CombatState,g:CombatGuard,dx:number,dy:number,hit:HitInfo,out:CombatEvent[]){
 if(g.mode==='down')return;
 g.mode='down';g.timer=0;g.hp=0;g.alert=0;g.stunTicks=0;
 // Real firearms are always lethal; quiet restraint requires shocker CQC, props, throws, or reflected disarms.
 g.defeat=(hit.via==='fire'||s.chip==='force')?'kill':'ko';
 const p=s.player;p.attackCooldown=0;
 if(hit.via==='melee'){confirmContact(p);p.comboWindow=32}
 rewardFlow(s);
 if(g.defeat==='ko')s.trial.knockouts++;else s.trial.kills++;
 // Preserve sole location for the first cinematic contact, then simulate the body
 // independently. Bodies are never counted by the environment / impulse system.
 const forceBoost=s.chip==='force'?1.22:1;
 const power=(hit.weapon==='shotgun'?6.8:hit.via==='takedown'?1.8:hit.via==='melee'?4.3+.55*p.combo:3.9)*forceBoost;
 applyGuardImpulse(s,g,dx*power,dy>0?dy*power-1.4:dy*power-2.2);
 dropGuardWeapon(s,g,dx,out);
 out.push({...ev('hit',g.x,g.y-15,g.id,g.defeat),dx,dy,...hit,combo:hit.via==='melee'?p.combo:undefined,facing:face(dx,g.facing)});
 impact(s,hit.pointBlank||hit.via==='takedown'||hit.via==='melee'&&p.combo===2?T.parryFreezeFrames:COMBAT_TUNING.downFreeze);
 // Nearby allies on the same sightline immediately react to an ally dropping.
 for(const other of s.guards){
  if(other===g||other.mode==='down'||other.stunTicks>0)continue;
  if(Math.abs(other.x-g.x)<140&&Math.abs(other.y-g.y)<24&&!doorOccludes(s,other.x,other.y-18,g.x,g.y-16)){
   if((g.x-other.x)*other.facing>-14)alarm(s,other,out);
  }
 }
}
function recoilFromGuard(s:CombatState,g:CombatGuard,dx:number){
 const p=s.player;p.attackBoost=0;p.attackParried=true;const side=face(p.attackOriginX-g.x,-g.facing as Facing);
 // A swept attack may have crossed the guard's X this very frame. Resolve to the
 // originating side only on a genuine block, never on a clean pass-through.
 if((p.x-g.x)*side<8)p.x=clamp(approach(p.x,g.x+side*8,2.2),8,COMBAT_ROOMS[s.room].width-8);
 p.vx=-dx*2.6;return side;
}
function hitGuard(s:CombatState,g:CombatGuard,dx:number,dy:number,hit:HitInfo,out:CombatEvent[]){
 if(g.mode==='down')return;const p=s.player,melee=hit.via==='melee';
 const behind=melee?(p.attackOriginX-g.x)*g.facing< -2:dx*g.facing>.12;
 const overhead=dy>.32&&(!melee||p.attackOriginY<=g.y-18);
 if(g.kind==='warden'){
  const shell=hit.weapon==='shotgun',exposed=shell||g.shieldOpenTicks>0||overhead||behind;
  if(!exposed){
   out.push({...ev('block',g.x+g.facing*7,g.y-20,g.id),dx,dy,...hit,facing:g.facing});
   if(melee)recoilFromGuard(s,g,dx);impact(s,COMBAT_TUNING.hitFreeze);return;
  }
  g.hp--;if(melee){confirmContact(p);p.comboWindow=32}
  if(g.hp<=0){finishGuard(s,g,dx,dy,hit,out);return}
  g.plateSpent=true;g.mode='recovery';g.timer=14;g.kickX=dx*.95;
  rewardFlow(s);
  if(shell)applyGuardImpulse(s,g,dx*4.1,-1.7,{stun:27,openShield:true});
  out.push({...ev('hit',g.x-g.facing*7,g.y-22,g.id,'plate'),dx,dy,...hit,combo:melee?p.combo:undefined,facing:face(dx,g.facing)});
  impact(s,hit.pointBlank?T.parryFreezeFrames:COMBAT_TUNING.hitFreeze);return;
 }
 if(melee&&g.kind==='guard'&&g.mode==='windup'&&g.stunTicks<=0&&!behind&&!overhead&&g.timer<=7){
  const side=recoilFromGuard(s,g,dx);p.vx=side*3.3;g.kickX=-side*2.3;g.mode='recovery';g.timer=22;p.attackCooldown=0;
  rewardFlow(s);
  const mx=(p.x+g.x)/2,my=g.y-17;
  out.push({...ev('clash',mx,my,g.id),dx,dy,facing:p.attackFacing});
  triggerParryMomentum(s,mx,my,out,false);
  impact(s,T.clashFreezeFrames);return;
 }
 // A ready baton meets an early frontal strike. The opened stance rewards
 // a follow-up, getting behind them, or a well-timed interruption instead of HP grinding.
 if(melee&&g.kind==='guard'&&!behind&&!overhead&&!g.guardBroken&&g.stunTicks<=0&&
     (g.mode==='alert'||g.mode==='windup')&&g.alert>=76){
  g.guardBroken=true;g.mode='recovery';g.timer=30;g.kickX=dx*.77;g.hp=Math.max(1,g.hp-1);
  p.attackConfirmed=true;p.attackCooldown=0;p.comboWindow=32;
  out.push({...ev('block',g.x+g.facing*4,g.y-19,g.id),dx,dy,via:'melee',facing:g.facing});impact(s,2);return;
 }
 finishGuard(s,g,dx,dy,hit,out);
}
export function combatTakedownTarget(s:CombatState):CombatGuard|undefined{
 const p=s.player;if(!p.grounded||p.dashTicks||p.takedownTicks)return;
 let closest:CombatGuard|undefined,best=22;
 for(const g of s.guards){
  if(g.mode==='down'||g.stunTicks<=0||g.body?.state==='airborne'||Math.abs(p.y-g.y)>10)continue;
  const d=Math.abs(p.x-g.x);
  if(d<best&&!solidInStroke(s,p.x,p.y-7,g.x,g.y-5)){best=d;closest=g}
 }
 return closest;
}
function clearSwing(p:CombatPlayer){
 p.attackTicks=0;p.attackFrame=-1;p.attackPhase='idle';p.attackCooldown=0;p.attackBoost=0;p.attackParried=false;p.attackConfirmed=false;
}
function startTakedown(s:CombatState,g:CombatGuard,out:CombatEvent[]){
 const p=s.player;clearSwing(p);p.takedownTicks=T.takedownFrames;p.takedownId=g.id;p.attackBuffer=0;p.dashTicks=0;
 p.attackConfirmed=false;p.comboWindow=0;p.vx=0;p.facing=face(g.x-p.x,p.facing);g.stunTicks=Math.max(g.stunTicks,T.takedownFrames+1);
 if(g.body){g.body.vx=g.body.vy=0;g.body.state='prone'}
 out.push({...ev('takedown',g.x,g.y-8,g.id),dx:p.facing,dy:0,facing:p.facing,via:'takedown',kind:s.chip==='quiet'?'ko':'kill'});
}
function solidInStroke(s:CombatState,x:number,y:number,nx:number,ny:number):boolean{
 return doorOccludes(s,x,y,nx,ny)||COMBAT_ROOMS[s.room].walls.some(w=>contactParam(x,y,nx,ny,w)!==Infinity);
}
function solveLunge(s:CombatState){
 const p=s.player,x=p.x,y=p.y-(p.crouched?9:16),ax=p.pendingAimX,ay=p.pendingAimY;
 let best=Infinity,target:null|{dx:number;dy:number;d:number}=null;
 for(const g of s.guards){
  if(g.mode==='down'||g.stunTicks>0)continue;
  const dx=g.x-x,dy=g.y-16-y,d=Math.hypot(dx,dy);if(d<T.lungeAssistMin||d>T.lungeAssistMax||d>=best)continue;
  if((dx*ax+dy*ay)/d<Math.cos(T.lungeAssistAngle*Math.PI/180)||solidInStroke(s,x,y,g.x,g.y-16))continue;
  best=d;target={dx:dx/d,dy:dy/d,d};
 }
 p.attackX=target?.dx??ax;p.attackY=target?.dy??ay;p.lungeDistance=target?clamp(target.d-13,0,T.lungeDistance):T.lungeDistance;
}
function actionFrame(s:CombatState,i:Partial<CombatInput>,out:CombatEvent[]){
 const p=s.player;
 if(p.weapon)p.weapon.cooldown=Math.max(0,p.weapon.cooldown-1);
 p.attackCooldown=Math.max(0,p.attackCooldown-1);p.comboWindow=Math.max(0,p.comboWindow-1);
 p.strokeFromX=p.x;p.strokeFromY=p.y-(p.crouched?9:16);
 if(p.takedownTicks>0){
  p.attackBuffer=0;p.throwBuffer=0;p.vx=0;
  if(--p.takedownTicks===0){
   const g=s.guards.find(v=>v.id===p.takedownId);p.takedownId=null;
   if(g&&g.mode!=='down')finishGuard(s,g,p.facing,0,{via:'takedown'},out);
  }
  return;
 }
 if(p.attackPhase!=='idle'){
  ++p.attackFrame;const t=p.attackFrame;
  if(t>=COMBAT_TUNING.missCooldown)clearSwing(p);
  else {p.attackPhase=t<T.attackStartupFrames?'startup':t<T.attackStartupFrames+T.attackActiveFrames?'active':'recovery';p.attackTicks=COMBAT_TUNING.missCooldown-t}
 }
 const recovered=p.attackPhase==='recovery',recoveryAge=p.attackFrame-T.attackStartupFrames-T.attackActiveFrames,pressedOther=p.throwBuffer&&!!(p.weapon||s.env.held)||out.some(e=>e.type==='jump'||e.type==='wall-jump'||e.type==='dash');
 if((recovered||p.attackConfirmed)&&pressedOther)clearSwing(p);
 if(p.throwBuffer&&p.weapon){clearSwing(p);tossGun(s,p.throwX,p.throwY,out);p.throwBuffer=0;learn(s,'throw',out);return}
 if(p.weapon){
  const edge=p.attackBuffer>0,automatic=p.weapon.kind==='smg'&&!!i.attack;
  if(!i.attack&&!edge)p.emptySounded=false;
  if(edge&&!p.weapon.ammo){
   // Clicking attack on an empty weapon auto-hurls it at your cursor instead of locking out melee/parry.
   const a={x:p.pendingAimX,y:p.pendingAimY};
   out.push({type:'weapon-empty',x:p.x,y:p.y-22,weapon:p.weapon.kind,ammo:0});
   clearSwing(p);tossGun(s,a.x,a.y,out);p.attackBuffer=0;learn(s,'throw',out);return;
  }
  // A loaded firearm always fires along aim; E handles deliberate contextual takedowns.
  if((edge||automatic)&&!p.weapon.cooldown){
   const a=edge?{x:p.pendingAimX,y:p.pendingAimY}:aimVector(i,p.facing);
   const before=p.weapon.ammo;
   fireGun(s,p.weapon,a,out);p.attackBuffer=0;
   if(p.weapon.ammo<before)propagateAlert(s,p.x,p.y-16,260,out);
  }
 }else if(p.attackBuffer>0&&(p.attackPhase==='idle'||recovered&&recoveryAge>=(p.attackConfirmed?2:4))){
  const t=combatTakedownTarget(s);if(t){startTakedown(s,t,out);return}
  p.combo=p.comboWindow>0?(p.combo+1)%3:0;p.comboWindow=28;p.attackConfirmed=false;p.attackParried=false;
  ensureMotion(p).rebound=0;
  p.attackPhase='startup';p.attackFrame=0;p.attackTicks=COMBAT_TUNING.missCooldown;p.attackCooldown=COMBAT_TUNING.missCooldown;p.attackTargets=[];p.attackBuffer=0;
  p.attackAimX=p.pendingAimX;p.attackAimY=p.pendingAimY;solveLunge(s);p.attackExplicit=p.pendingExplicit;p.attackFacing=face(Math.abs(p.attackX)>.08?p.attackX:0,p.facing);
  p.facing=p.attackFacing;p.attackOriginX=p.x;p.attackOriginY=p.y;
  out.push({...ev('attack',p.x,p.y),facing:p.facing,dx:p.attackX,dy:p.attackY,combo:p.combo});learn(s,'attack',out);
 }
 if(p.attackPhase==='active'&&!p.attackParried){
  if(p.attackFrame===T.attackStartupFrames)out.push({...ev('stroke',p.x,p.y),facing:p.attackFacing,dx:p.attackX,dy:p.attackY,combo:p.combo});
  p.attackBoost=p.lungeDistance*[.08,.15,.245,.245,.18,.10][p.attackFrame-T.attackStartupFrames];
  if(p.attackY<-.05){p.grounded=false;p.coyote=0}
 }
 p.attackBuffer=Math.max(0,p.attackBuffer-1);
}
function inStroke(p:CombatPlayer,tx:number,ty:number,pad:number,reach:number){
 const x=tx-p.strokeFromX,y=ty-p.strokeFromY,ax=p.attackX,ay=p.attackY;
 const advanced=Math.max(0,(p.x-p.strokeFromX)*ax+(p.y-(p.crouched?9:16)-p.strokeFromY)*ay);
 return x*ax+y*ay>=-4&&x*ax+y*ay<=advanced+reach&&Math.abs(x*ay-y*ax)<=pad;
}
function swing(s:CombatState,out:CombatEvent[]){
 const p=s.player;if(p.attackParried||p.attackPhase!=='active'&&p.attackPhase!=='startup')return;
 const dx=p.attackX,dy=p.attackY,start=p.attackPhase==='startup';
 for(const g of s.guards){if(g.mode==='down'||p.attackTargets.includes(g.id))continue;
  // The windup is defensive only: a contact-frame clash remains possible; it
  // never inflicts a normal hit one frame too early.
  if(start&&!(g.kind==='guard'&&g.mode==='windup'&&g.timer<=2&&g.timer>0&&
    (p.attackOriginX-g.x)*g.facing>=-2&&!(dy>.32&&p.attackOriginY<=g.y-18)))continue;
  const prone=g.stunTicks>0&&g.body?.state!=='airborne',center=g.y-(prone?4:16);
  if(inStroke(p,g.x,center,prone?4:14,start?24:25)&&!solidInStroke(s,p.strokeFromX,p.strokeFromY,g.x,center)){
   p.attackTargets.push(g.id);hitGuard(s,g,dx,dy,{via:'melee'},out);
  }
 }
 if(start)return;
 for(const d of s.drones){if(d.alert==='disabled'||p.attackTargets.includes(d.id))continue;
  const fromAbove=s.chip==='quiet'&&!p.attackExplicit&&Math.abs(p.strokeFromX-d.x)<16&&d.y>=p.attackOriginY-6&&d.y<=p.attackOriginY+18&&p.vy>=-1;
  if((inStroke(p,d.x,d.y,14,22)||fromAbove)&&!solidInStroke(s,p.strokeFromX,p.strokeFromY,d.x,d.y)){
   p.attackTargets.push(d.id);disableDrone(s,d,s.chip==='force'?'blade':'emp',out);confirmContact(p);rewardFlow(s);impact(s,COMBAT_TUNING.hitFreeze);
  }
 }
}
function alarm(s:CombatState,g:CombatGuard,out:CombatEvent[]){if(g.mode==='patrol'||g.mode==='investigate'){g.mode='alert';g.timer=0;g.alert=100;g.lastX=s.player.x;s.alarmed=true;reportContact(s,g);out.push(ev('alert',g.x,g.y-30,g.id))}}
function lockedAim(s:CombatState,g:CombatGuard){g.targetX=s.player.x;g.targetY=s.player.y-(s.player.crouched?8:15);g.facing=face(g.targetX-g.x,g.facing)}
function guardTell(g:CombatGuard):CombatEvent{
 const x=g.x+g.facing*8,y=g.y-(g.kind==='guard'?17:22),dx=g.targetX-x,dy=g.targetY-y,len=Math.hypot(dx,dy)||1;
 return {...ev('tell',x,y,g.id),facing:g.facing,dx:dx/len,dy:dy/len};
}
function shoot(s:CombatState,g:CombatGuard,out:CombatEvent[]){
 // Stylized memory-pulses travel toward the telegraphed point, not homing after release.
 const speed=g.kind==='warden'?3.65:3.35,ox=g.x+g.facing*10,oy=g.y-(g.kind==='warden'?24:19),dx=g.targetX-ox,dy=g.targetY-oy;
 const angle=Math.atan2(dy,Math.abs(dx)<.01?g.facing*.01:dx),fan=g.kind==='warden'?[-.13,0,.13]:[0];
 const skipCover=COMBAT_ROOMS[s.room].cover.findIndex(b=>ox>=b.x-1&&ox<=b.x+b.w+1&&oy>=b.y-1&&oy<=b.y+b.h+1);
 for(const d of fan)s.projectiles.push({id:++s.shotId,owner:g.id,x:ox,y:oy,vx:Math.cos(angle+d)*speed,vy:Math.sin(angle+d)*speed,ttl:145,reflected:false,skipCover});
 out.push({...ev('shot',ox,oy,g.id),facing:g.facing,dx:Math.cos(angle),dy:Math.sin(angle)});
 propagateAlert(s,ox,oy,220,out);
}
function updateCamera(s:CombatState,dt:number,out:CombatEvent[]){const c=COMBAT_ROOMS[s.room].camera;if(!c||s.panel?.disabled)return;const p=s.player;
 const tt=clamp((p.y-13-c.y)/(floor-c.y),0,1),center=c.x+(cameraFocusX(s)-c.x)*tt;
 const spotted=p.y>c.y+12&&near(p.x,center,c.range*tt+4)&&!concealed(s);
 s.cameraHeat=clamp(s.cameraHeat+(spotted?3.8:-1.5)*dt,0,100);
 if(s.cameraHeat>=100&&!s.cameraAlarm){s.cameraAlarm=true;s.alarmed=true;out.push(ev('camera',c.x,c.y));for(const g of s.guards)alarm(s,g,out)}
 if(s.cameraHeat<12)s.cameraAlarm=false;
}
function updateGuard(s:CombatState,g:CombatGuard,dt:number,out:CombatEvent[]){
 if((!g.body||g.body.state==='standing')&&Math.abs(g.kickX)>.035){
  const room=COMBAT_ROOMS[s.room],platform=room.platforms.find(v=>Math.abs(v.y-g.y)<1&&g.x>=v.x-2&&g.x<=v.x+v.w+2);
  g.x=clamp(g.x+g.kickX*dt,platform?.x??8,platform?platform.x+platform.w:room.width-8);g.kickX*=Math.pow(.77,dt);
 }
 if(g.mode==='down')return;
 g.walking=false;g.poseTime+=dt;g.shieldOpenTicks=Math.max(0,g.shieldOpenTicks-dt);
 if(g.stunTicks>0){g.stunTicks=Math.max(0,g.stunTicks-dt);return}
 if(g.body&&g.body.state!=='standing')return;
 if(isSteamObscured(s,g.x,g.y-15)){if(g.mode==='windup'||g.mode==='alert'){g.mode='investigate';g.timer=48;g.lookDelay=12}return}
 const p=s.player,distance=Math.abs(p.x-g.x);
 if(g.mode==='windup'){
  // After the warning starts the facing/aim stays locked, including the entire recovery.
  const before=g.timer;g.timer-=dt;
  if(g.kind==='guard'&&g.timer<=6&&g.timer>0&&Math.abs(g.x-g.targetX)>13)moveSentry(s,g,g.targetX,g.facing*(g.targetX-g.x)>0?.70*dt:0);
  if(g.kind==='warden'&&before>COMBAT_TUNING.armedWarning&&g.timer<=COMBAT_TUNING.armedWarning)out.push(guardTell(g));
  if(g.timer<=0){if(g.kind==='guard'){
   const ahead=(p.x-g.x)*g.facing;
   if(ahead>=-2&&ahead<=28&&near(p.y,g.y,22)&&!concealed(s)&&!solidInStroke(s,g.x,g.y-16,p.x,p.y-16)){
    if((s.absoluteParryTicks??0)>0){
     // Absolute Parry auto-counters incoming melee strikes, staggering the attacker!
     const away:Facing=g.x>=p.x?1:-1;p.facing=away;g.kickX=away*3.4;g.stunTicks=Math.max(g.stunTicks,55);g.guardBroken=true;
     const mx=(p.x+g.x)/2,my=g.y-17;
     rewardFlow(s);
     out.push({...ev('clash',mx,my,g.id),dx:away,dy:0,facing:away},{...ev('parry',mx,my,g.id),dx:away,dy:0,facing:away});
     triggerParryMomentum(s,mx,my,out,true);
     impact(s,4);
    }else hurt(s,g.id,out);
   }
  }else{shoot(s,g,out);if(g.kind==='marksman')g.postX=chooseRelayPost(s,g)}
   g.mode='recovery';g.timer=g.kind==='warden'?46:g.kind==='marksman'?34:22;g.plateSpent=false}return;
 }
 if(g.mode==='recovery'){
  g.timer-=dt;
  if(g.kind==='marksman'&&g.postX!==undefined&&g.timer<29&&g.timer>6)moveSentry(s,g,g.postX,.92*dt);
  if(g.timer<=0){g.mode='alert';g.timer=g.kind==='warden'?6:4;g.postX=undefined}
  return;
 }
 if(g.kind==='warden'){
  const saw=canGuardSee(s,g),nearby=distance<113&&near(p.y,g.y,40)&&!concealed(s)&&!solidInStroke(s,g.x,g.y-16,p.x,p.y-16);
  if((g.mode==='patrol'||g.mode==='investigate')&&(saw||nearby))alarm(s,g,out);
  if(g.mode==='alert'){g.timer-=dt;if(g.timer>0)return;g.facing=face(p.x-g.x,g.facing);
   if(!g.postRadius&&distance>145&&(saw||nearby))moveSentry(s,g,g.lastX=p.x,.88*dt);
   if(distance<=(g.postRadius??210)&&(saw||nearby)){lockedAim(s,g);g.mode='windup';g.timer=g.hp===1?24:31;g.plateSpent=false}}
  return;
 }
 if(g.mode==='alert'){
  g.timer-=dt;const spotted=canGuardSee(s,g),hidden=concealed(s),close=distance<34&&near(p.y,g.y,25)&&!hidden&&!solidInStroke(s,g.x,g.y-16,p.x,p.y-16);
  if(spotted||close)g.lastX=p.x;
  // Losing the player at a crate lets suspicion cool down instead of tracking through cover.
  if(!spotted&&!close){g.alert=clamp(g.alert-.32*dt,0,100);if(g.alert<=28){g.mode='investigate';g.timer=74;g.lookDelay=13;return}}
  else g.alert=100;
  g.facing=face(g.lastX-g.x,g.facing);
  if(g.kind==='marksman'){
   if(!spotted&&!hidden&&Math.abs(g.lastX-g.x)>18)moveSentry(s,g,g.lastX,.58*dt);
   else if(!spotted&&hidden&&Math.abs(g.lastX-g.x)>30)moveSentry(s,g,g.lastX,.37*dt);
   if(g.timer<=0&&spotted){lockedAim(s,g);g.mode='windup';g.timer=COMBAT_TUNING.armedWarning;out.push(guardTell(g))}
  }else if(g.timer<=0&&close){lockedAim(s,g);g.mode='windup';g.timer=COMBAT_TUNING.meleeWarning;out.push(guardTell(g))}
  else if(Math.abs(g.lastX-g.x)>14){
   // Alert melee guards push open closed doors once they physically reach them in pursuit.
   for(const d of s.env.doors)if(d.state==='closed'&&near(g.y,d.y,12)&&Math.abs(d.x-g.x)<=11&&(d.x-g.x)*g.facing>0){d.state='open';d.dir=g.facing;out.push(ev('door-open',d.x,d.y-18,d.id))}
   moveSentry(s,g,g.lastX,(spotted?2.05:1.15)*dt);
  }
  return;
 }
 const seen=canGuardSee(s,g),heard=distance<combatNoiseRadius(s)&&near(p.y,g.y,34);
 if(seen||heard){
  const closeMult=seen&&distance<85?2.2:1.35;
  g.alert=clamp(g.alert+(seen?(p.crouched?1.45:4.2)*closeMult:2.7)*dt,0,100);g.lastX=p.x;
 }
 else g.alert=clamp(g.alert-.39*dt,0,100);
 if(g.alert>=72){alarm(s,g,out);return}
 if(g.mode==='patrol'&&g.alert>=20){g.mode='investigate';g.timer=89;g.lookDelay=12;return}
 if(g.mode==='investigate'){
  g.lookDelay-=dt;g.timer-=dt;if(g.lookDelay<=0){g.facing=face(g.lastX-g.x,g.facing);if(Math.abs(g.lastX-g.x)>17)moveSentry(s,g,g.lastX,.66*dt)}
  if(g.timer<=0&&g.alert<13){g.mode='patrol';g.timer=31}return;
 }
 if(g.timer>0){g.timer-=dt;return}if(g.x<g.left-.5||g.x>g.right+.5){const to=clamp(g.x,g.left,g.right);g.facing=face(to-g.x,g.facing);moveSentry(s,g,to,.58*dt);return}moveSentry(s,g,g.facing===1?g.right:g.left,(g.kind==='marksman'?.40:.53)*dt);
 if(g.x<=g.left||g.x>=g.right){g.x=clamp(g.x,g.left,g.right);g.facing=g.facing===1?-1:1;g.timer=g.kind==='marksman'?39:27}
}
export const DRONE_SCAN_DEPTH=94;
const DRONE_TELL=T.rangedTellFrames, DRONE_BURST_GAP=8, HACK_TICKS=60;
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
 if(concealed(s)||isSteamObscured(s,d.x,d.y))return false;
 const dy=p.y-(p.crouched?8:15)-d.y;
 return dy>=4&&dy<=DRONE_SCAN_DEPTH&&near(p.x,d.x+d.facing*.43*dy,.41*dy+7);
}
function launchDronePulse(s:CombatState,d:CombatDrone,out:CombatEvent[],second=false){
 const x=d.x+d.facing*6,y=d.y+4;
 const theta=Math.atan2(d.targetY-y,d.targetX-x)+(second?d.facing*.035:0),speed=3.05;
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
   if(d.disabled==='blade'||d.disabled==='deflect'||d.disabled==='pulse')crashNoise(s,d);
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
 d.suspicion=clamp(d.suspicion+(seen?(p.crouched?1.2:3.6):heard?1.45:-.76)*dt,0,100);
 if(d.alert==='alert'){
  if(d.suspicion<27)d.alert='suspicious';
 }else if(d.suspicion>=64){d.alert='alert';s.alarmed=true}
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
  if(b.ttl<=0)continue;
  if(b.friendly){
   if(!playerPulseContact(s,b,x0,y0,out,(g,dx,dy,pointBlank)=>hitGuard(s,g,dx,dy,{via:'fire',weapon:b.friendly,pointBlank},out),idx=>disableDrone(s,s.drones[idx],'pulse',out)))alive.push(b);
   continue;
  }
  if(b.x<0||b.x>r.width||b.y<14||b.y>r.floor+1)continue;
  if(doorOccludes(s,x0,y0,b.x,b.y)||r.walls.some(w=>intersects(x0,y0,b.x,b.y,w.x,w.y,w.w,w.h)))continue;
  // Absolute Parry: for 20s automatically reflects every incoming projectile back at its shooter!
  const hhParry=combatMotionHeight(p);
  if(!b.reflected&&(s.absoluteParryTicks??0)>0&&intersects(x0,y0,b.x,b.y,p.x-22,p.y-hhParry-8,44,hhParry+14)){
   const g=s.guards.find(v=>v.id===b.owner&&v.mode!=='down'),d=s.drones.find(v=>v.id===b.owner&&v.alert!=='disabled');
   const tx=g?.x??d?.x,ty=g?g.y-17:d?.y;
   let dx=-b.vx,dy=-b.vy;
   if(tx!==undefined&&ty!==undefined){dx=tx-b.x;dy=ty-b.y}
   const len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;
   b.vx=dx*6.8;b.vy=dy*6.8;b.reflected=true;b.ttl=140;p.facing=face(dx,p.facing);
   rewardFlow(s);
   out.push({...ev('parry',b.x,b.y,b.owner),dx,dy,facing:p.facing});
   triggerParryMomentum(s,b.x,b.y,out,true);
   impact(s,3);alive.push(b);continue;
  }
  // Rotate the swept segment into the stroke's reference frame: the same deflect
  // volume works for a low return, directly overhead and every diagonal.
  const quietParry=s.chip==='quiet'?2:0;
  const inWindow=!p.weapon&&(p.attackPhase==='startup'||p.attackPhase==='active'||(s.chronoActive||quietParry>0)&&p.attackPhase==='recovery'&&p.attackFrame<=(s.chronoActive?T.attackStartupFrames+T.attackActiveFrames+3+quietParry:T.attackStartupFrames+T.attackActiveFrames-1+quietParry));
  if(!b.reflected&&inWindow&&(p.attackAimX*b.vx+p.attackAimY*b.vy)<-.12){
   const cx=p.strokeFromX,cy=p.strokeFromY,ax=p.attackAimX,ay=p.attackAimY;
   const extended=Math.max(0,(p.x-cx)*ax+(p.y-(p.crouched?9:16)-cy)*ay);
   const bx0=x0-cx,by0=y0-cy,bx1=b.x-cx,by1=b.y-cy,w=s.chronoActive?13:9;
   if(intersects(bx0*ax+by0*ay,by0*ax-bx0*ay,bx1*ax+by1*ay,by1*ax-bx1*ay,-1,-w,(s.chronoActive?35:29)+extended,2*w)){
    let dx=ax,dy=ay;
    if(!p.attackExplicit){
     const g=s.guards.find(v=>v.id===b.owner),d=s.drones.find(v=>v.id===b.owner),tx=g?.x??d?.x,ty=g?g.y-17:d?.y;
     if(tx!==undefined&&ty!==undefined){const vx=tx-b.x,vy=ty-b.y,len=Math.hypot(vx,vy);if(len>.01&&(vx*ax+vy*ay)/len>.48){dx=vx/len;dy=vy/len}}
    }
    b.vx=dx*6.2;b.vy=dy*6.2;b.reflected=true;b.ttl=140;confirmContact(p);p.attackParried=true;
    // A real return fuels the flow chain, refills Chrono, triggers parry slow-mo & streak toward Absolute Parry.
    rewardFlow(s);
    out.push({...ev('parry',b.x,b.y,b.owner),dx,dy,facing:face(dx,p.facing)});learn(s,'parry',out);
    triggerParryMomentum(s,b.x,b.y,out,false);
    impact(s,COMBAT_TUNING.parryFreeze);alive.push(b);continue;
   }
  }
  if(b.reflected){
   const drone=s.drones.find(d=>d.alert!=='disabled'&&intersects(x0,y0,b.x,b.y,d.x-8,d.y-5,16,10));
   if(drone){disableDrone(s,drone,'deflect',out);impact(s,3);continue}
   const hit=s.guards.find(g=>{if(g.mode==='down')return false;const prone=g.stunTicks>0&&g.body?.state!=='airborne',h=prone?7:29,w=prone?20:12;return intersects(x0,y0,b.x,b.y,g.x-w/2,g.y-h,w,h)});if(hit){const len=Math.hypot(b.vx,b.vy)||1;hitGuard(s,hit,b.vx/len,b.vy/len,{via:'reflect'},out);continue}
  }
  else{
   // Foreground cover intercepts pulse traces (ignoring only the shooter's own starting crate until cleared).
   if(r.cover.some((c,idx)=>idx!==b.skipCover&&intersects(x0,y0,b.x,b.y,c.x,c.y,c.w,c.h)))continue;
   if(b.skipCover!==undefined&&b.skipCover>=0){const c=r.cover[b.skipCover];if(!c||b.x<c.x-1||b.x>c.x+c.w+1||b.y<c.y-1||b.y>c.y+c.h+1)b.skipCover=-1}
   const hh=combatMotionHeight(p);if(!slideInvulnerable(p)&&intersects(x0,y0,b.x,b.y,p.x-5,p.y-hh,10,hh)){hurt(s,b.owner,out);continue}
  }
  alive.push(b)
 }s.projectiles=alive;
}
export function remainingThreats(s:CombatState):number{
 return s.guards.filter(g=>g.id!=='relay-shield'&&g.mode!=='down').length;
}
export function canExitCombat(s:CombatState):boolean{
 if(!routeExitOpen(s))return false;
 const cleared=remainingThreats(s)===0;
 if(cleared)return true;
 // Non-boss rooms allow a true Ghost Stealth clear (zero alarms), never slide-spamming alerts.
 if(s.room!==3&&!s.alarmed)return s.room===0?s.stealthPass:true;
 return false;
}
export function combatExitHint(s:CombatState):string|null{
 if(canExitCombat(s))return null;
 const goal=routeGoal(s);if(goal&&!routeExitOpen(s))return goal;
 const left=remainingThreats(s);
 if(s.room===3)return `Зачисти котельную (${left}). Щит пробивай с тыла, сверху, дробовиком или броском.`;
 return s.alarmed?`Тревога! Выход заблокирован — устрани охрану (${left}).`:'Пройди незамеченным [S] или зачисти комнату.';
}
export function combatInteraction(s:CombatState):'evidence'|'charm'|'filter'|'exit'|'locked'|'descend'|'hack'|'pickup'|'open-door'|'weapon'|'takedown'|'route-node'|null{
 const p=s.player,r=COMBAT_ROOMS[s.room];
 for(const item of r.interactables){
  if(item.id==='charm'&&!s.filterSeen)continue;
  if(!near(p.x,item.x,23)||!near(p.y,item.y,16))continue;
  if(item.id==='filter'){if(!s.filterSeen&&canExitCombat(s))return 'filter'}else if(!s.trial[item.id])return item.id;
 }
 if(routeNodeTarget(s))return 'route-node';
 if(nearPanel(s))return 'hack';
 // The rightmost bridge ends above the switchboard door; do not offer a door while still on it.
 const exitReach=s.room===2?36:26;
 // Every position that advertises E above this door also accepts a new E below.
 if(s.room===2&&p.y!==r.floor&&near(p.x,r.exitX,exitReach))return standsOnBridge(p,r)?'descend':null;
 if(near(p.x,r.exitX,exitReach)&&near(p.y,r.floor,20)){
  if(!canExitCombat(s))return combatTakedownTarget(s)?'takedown':'locked';
  return s.room===3&&!s.filterSeen?'filter':'exit';
 }
 if(combatTakedownTarget(s))return 'takedown';
 if(combatWeaponTarget(s))return 'weapon';
 return envInteraction(s);
}
// The crushed filter is the purpose of this trip, not a collectible. Stop once for
// the case, even after a long jump or when resuming a checkpoint already at the exit.
function seeFilter(s:CombatState,out:CombatEvent[]){
 if(s.room!==3||s.filterSeen)return;
 s.filterSeen=true;out.push(ev('filter',brokenFilter.x,brokenFilter.y-20,'filter'));
}
function interact(s:CombatState,out:CombatEvent[]){const action=combatInteraction(s),p=s.player;if(action==='locked'){out.push(ev('block',p.x,p.y,'door'));return}
 if(p.takedownTicks)return;
 if(action==='route-node'){
 const n=activateRouteNode(s);if(!n)return;
 // The network-access route is higher/costlier to reach and shuts down local
 // surveillance; manual authorization simply opens the sector's exit.
 if(n.phase==='upper'&&s.panel&&!s.panel.disabled){s.panel.disabled=true;s.panel.progress=1;s.cameraHeat=0;s.cameraAlarm=false;
  for(const d of s.drones)disableDrone(s,d,'panel',out);
  s.projectiles=s.projectiles.filter(b=>!s.drones.some(d=>d.id===b.owner));
 }
 out.push(ev('route-node',n.x,n.y-20,n.id));return;
 }
 if(action==='weapon'){pickupWeapon(s,out);return}
 if(action==='takedown'){const g=combatTakedownTarget(s);if(g)startTakedown(s,g,out);return}
 if(action==='pickup'||action==='open-door'){if(action==='pickup'&&p.weapon)releaseForProp(s,out);envInteract(s,action,out);return}
 if(action==='filter'){seeFilter(s,out);return}
 if(action==='descend'){dropThrough(p);out.push(ev('descend',p.x,p.y));return}
 if(action==='exit'){s.status='exit';s.chronoActive=false;out.push(ev('clear',p.x,p.y,COMBAT_ROOMS[s.room].id),ev('exit',p.x,p.y));return}
 if(action==='evidence'||action==='charm'){s.trial[action]=true;out.push(ev(action,p.x,p.y-20,action))}}
/** One display-independent 60 Hz tick. The actor, buffered controls and chrono resource
 * run in player time; projectiles, adversaries, thrown props and steam run in world time. */
export function stepCombat(s:CombatState,i:Partial<CombatInput>={}):CombatEvent[]{
 const out:CombatEvent[]=[];rehydrateCombat(s);
 const held=(i.jump?1:0)|(i.dash?2:0)|(i.attack?4:0)|(i.interact?8:0)|(i.throw?16:0),pressed=held&~s.held;s.held=held;
 if(s.status!=='playing')return out;s.tick++;const p=s.player;
 if(pressed&1)p.jumpBuffer=T.jumpBufferFrames;if(pressed&2)p.dashBuffer=5;
 if(pressed&4){const a=aimVector(i,p.facing);p.pendingAimX=a.x;p.pendingAimY=a.y;p.pendingExplicit=a.explicit;p.attackBuffer=p.weapon?9:8}
 if(pressed&16){const a=aimVector(i,p.facing);p.throwX=a.x;p.throwY=a.y;p.throwBuffer=1}
 if(s.hitStopTicks>0){s.hitStopTicks--;if(pressed&8)interact(s,out);return out}
 if((s.parrySlowTicks??0)>0)s.parrySlowTicks=Math.max(0,(s.parrySlowTicks??0)-1);
 if((s.absoluteParryTicks??0)>0)s.absoluteParryTicks=Math.max(0,(s.absoluteParryTicks??0)-1);
 if((s.chainTicks??0)>0){s.chainTicks=Math.max(0,(s.chainTicks??0)-1);if(s.chainTicks===0)s.chain=0}
 if(!i.chrono)s.chronoLatch=false;
 s.chronoActive=!!i.chrono&&!s.chronoLatch&&s.charge>=.64;
 if(s.chronoActive){s.charge=Math.max(0,s.charge-.64);s.chargeDelay=27;learn(s,'chrono',out);if(s.charge<.64)s.chronoLatch=true}
 else if(s.chargeDelay>0)s.chargeDelay--;else s.charge=Math.min(100,s.charge+.39);
 const dt=s.chronoActive?COMBAT_TUNING.chronoScale:(s.parrySlowTicks??0)>0?T.parrySlowScale:1;s.worldTime+=dt;
 moveActOnePlayer(s,i,out,actionFrame);
 stepEnv(s,p.throwBuffer?{...i,aimX:p.throwX,aimY:p.throwY}:i,p.throwBuffer>0,dt,out);p.throwBuffer=0;
 if(out.some(e=>e.type==='prop-throw'))learn(s,'throw',out);
 updateLooseWeapons(s,dt,out);
 for(const e of out)if(e.type==='weapon-shot')hearWeapon(s,e);
 swing(s,out);updatePanel(s,!!i.interact,out);updateCamera(s,dt,out);
 for(const g of s.guards){if(s.status!=='playing')break;updateGuard(s,g,dt,out)}
 if(s.status==='playing')stepGuardBodies(s,dt,out);
 if(s.status==='playing')for(const d of s.drones)updateDrone(s,d,dt,out);
 if(s.status==='playing')updateShots(s,dt,out);
 if(s.room===2&&out.some(e=>e.type==='door-breach')){
  for(const seed of reserveGuards(s.room))if(!s.guards.some(g=>g.id===seed.id))s.guards.push(seedGuard(seed));
 }
 if(s.status==='playing'){
  const table=s.room===3&&!s.filterSeen&&canExitCombat(s)?brokenFilter:null;
  // Aiming for the visible crate allows E immediately. Crossing its far edge
  // notices it automatically; never also pick up the hidden charm or open the gate.
  if(table&&p.grounded&&near(p.y,table.y,2)&&p.x>=table.x+12)seeFilter(s,out);
  else if(pressed&8)interact(s,out);
 }
 p.dashTicks=Math.max(0,p.dashTicks-1);return out;
}



