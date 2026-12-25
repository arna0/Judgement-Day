/** Fixed-step locomotion for the Heat rooms only. A sole is the physics origin;
 * the presentation samples this state without mutating the actor or moving a hitbox. */
import {COMBAT_ROOMS,canGuardSee,isHiddenInCover,type CombatPlayer,type CombatRoom,type CombatState,type CombatInput,type CombatEvent,type Facing} from './act-one-combat.ts';
import {isSteamObscured} from './act-one-env.ts';
import {DEEP_COMBAT_TUNING as T,type PlayerMotionState,type CombatWeaponKind} from './types/contracts.ts';
import type {HeavyPose,DeepPoseStyle} from './heavy-marat.ts';
import {airFrame,creepFrame,runFrame,STEP_DISTANCE} from './act-one-poses.ts';

export type ActOneMotion={
 state:PlayerMotionState;age:number;lower:PlayerMotionState;lowerAge:number;gait:number;
 lastDir:number;skid:number;skidFacing:Facing;landing:number;momentum:number;waveEligible:boolean;
 aimX:number;aimY:number;wallJump:number;rest:number;guardHold?:number;shotKick?:number;rebound?:number;creep?:number;
};
const NEW=(p:CombatPlayer):ActOneMotion=>({state:p.grounded?'IDLE':'FALL',age:0,lower:p.grounded?'IDLE':'FALL',lowerAge:0,gait:0,
 lastDir:p.moveTicks&&p.vx?Math.sign(p.vx):0,skid:0,skidFacing:p.facing,landing:0,momentum:0,waveEligible:false,aimX:p.facing,aimY:0,wallJump:0,rest:0});
export function ensureMotion(p:CombatPlayer):ActOneMotion{return p.motion??(p.motion=NEW(p))}
/** Queried in the collision phase before the tick's final dashTicks decrement. */
export function slideInvulnerable(p:CombatPlayer){return p.dashTicks>T.slideFrames-T.slideInvulnerableFrames}
export function combatMotionHeight(p:CombatPlayer){return p.dashTicks>0?15:p.crouched?18:29}
const face=(n:number):Facing=>n<0?-1:1;
const toward=(n:number,target:number,amount:number)=>n<target?Math.min(n+amount,target):Math.max(n-amount,target);
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(n,b));
const RUN=2.27,SPRINT_BOOST=1.32,CHRONO_SPEED_BOOST=1.18,SLIDE=5.85,GRAVITY=.25;
type Input=Partial<CombatInput>;
type ActionFrame=(s:CombatState,i:Input,out:CombatEvent[])=>void;
function hint(s:CombatState,id:'crouch'|'dash',out:CombatEvent[]){
 if(s.seenHints.includes(id))return;s.seenHints.push(id);s.hintTicks[id]=s.tick;out.push({type:'hint',x:s.player.x,y:s.player.y,id});
}
function onPlank(p:CombatPlayer,r:CombatRoom){return p.grounded&&!p.dropTicks&&r.platforms.some(t=>Math.abs(t.y-p.y)<.01&&p.x>=t.x-2&&p.x<=t.x+t.w+2)}
function horizontal(p:CombatPlayer,r:CombatRoom,dx:number,direction:number){
 const start=p.x,h= combatMotionHeight(p);let next=clamp(start+dx,8,r.width-8),side:-1|0|1=0;
 for(const b of r.walls){
  if(p.y<=b.y+.01||p.y-h>=b.y+b.h)continue;
  if(start<=b.x-5+.01&&next>=b.x-5){next=b.x-5;if(direction>0)side=1}
  else if(start>=b.x+b.w+5-.01&&next<=b.x+b.w+5){next=b.x+b.w+5;if(direction<0)side=-1}
 }
 if(next<=8&&direction<0)side=-1;else if(next>=r.width-8&&direction>0)side=1;
 p.x=next;return side;
}
function vertical(p:CombatPlayer,r:CombatRoom,dy:number){
 const y=p.y;p.y=Math.max(32,p.y+dy);p.grounded=false;if(p.y===32&&p.vy<0)p.vy=0;
 if(dy<0)return;let surface=r.floor;
 if(!p.dropTicks)for(const pl of r.platforms)if(p.x>=pl.x-2&&p.x<=pl.x+pl.w+2&&y<=pl.y+.01&&p.y>=pl.y)surface=Math.min(surface,pl.y);
 if(p.y>=surface){p.y=surface;p.vy=0;p.grounded=true;p.wallGrace=0;p.wallSide=0}
}
function record(m:ActOneMotion,lower:PlayerMotionState,display:PlayerMotionState){
 m.lowerAge=m.lower===lower?m.lowerAge+1:0;m.lower=lower;
 m.age=m.state===display?m.age+1:0;m.state=display;
}
export function moveActOnePlayer(s:CombatState,i:Input,out:CombatEvent[],actionFrame:ActionFrame){
 const p=s.player,m=ensureMotion(p),r=COMBAT_ROOMS[s.room],dir=Number(!!i.right)-Number(!!i.left);
 const grounded=p.grounded,wall=p.wallSide,priorX=p.x;let launched=false,kicked=false;
 const rebound=grounded?0:m.rebound??0;
 m.rebound=Math.max(0,rebound-1);
 const explicit=Number.isFinite(i.aimX)&&Number.isFinite(i.aimY)&&Math.hypot(i.aimX!,i.aimY!)>.001;
 if(explicit){const n=Math.hypot(i.aimX!,i.aimY!);m.aimX=i.aimX!/n;m.aimY=i.aimY!/n}
 else if(!p.weapon){m.aimX=dir||p.facing;m.aimY=0}
 p.hurtTicks=Math.max(0,p.hurtTicks-1);p.dashCooldown=Math.max(0,p.dashCooldown-1);p.dropTicks=Math.max(0,p.dropTicks-1);
 p.wallKick=Math.max(0,p.wallKick-1);p.wallGrace=Math.max(0,p.wallGrace-1);
 const reversed=dir!==0&&m.lastDir!==0&&dir!==m.lastDir;
 if(grounded&&reversed&&!p.dashTicks&&!p.takedownTicks&&Math.abs(p.vx)>=RUN-.4){
  m.skid=T.skidFrames;m.skidFacing=face(p.vx);out.push({type:'step',id:'skid',x:p.x,y:p.y,dx:m.skidFacing});
 }else if(grounded&&dir===0&&m.lastDir!==0&&Math.abs(p.vx)>=RUN-.2&&!p.dashTicks){
  m.skid=T.skidFrames;m.skidFacing=face(p.vx);out.push({type:'step',id:'skid',x:p.x,y:p.y,dx:m.skidFacing});
 }
 if(dir!==m.lastDir)p.moveTicks=0;p.moveTicks=dir?p.moveTicks+1:0;
 if(dir&&!p.dashTicks&&!p.wallKick)p.facing=face(dir);m.lastDir=dir;
 p.crouched=!!i.crouch&&grounded&&!p.dashTicks;
 if(p.crouched&&(isHiddenInCover(s)||isSteamObscured(s,p.x,p.y-15)||s.guards.some(g=>
  g.mode!=='down'&&Math.abs(p.x-g.x)<=52&&Math.abs(p.y-g.y)<=24&&!canGuardSee(s,g)))){
  s.stealthPass=true;hint(s,'crouch',out);
 }
 if(p.dashBuffer>0&&p.dashCooldown===0&&!p.takedownTicks){
  p.dashTicks=T.slideFrames;p.dashCooldown=T.slideCooldownFrames;p.dashFacing=dir?face(dir):p.facing;
  p.facing=p.dashFacing;p.dashBuffer=0;p.crouched=false;p.wallKick=0;m.wallJump=0;m.skid=0;m.landing=0;m.momentum=0;m.waveEligible=grounded||p.coyote>0;
  out.push({type:'dash',x:p.x,y:p.y,dx:p.dashFacing,dy:0,facing:p.dashFacing});hint(s,'dash',out);
 }
 if(p.jumpBuffer&&!p.takedownTicks){
  if(p.crouched&&!p.dashTicks){
   p.jumpBuffer=0;if(onPlank(p,r)){p.grounded=false;p.crouched=false;p.coyote=0;p.dropTicks=12;p.vy=.65;p.y+=1;m.landing=0}
  }else if(wall&&p.wallGrace>0&&!grounded){
   p.jumpBuffer=0;p.coyote=0;p.wallSide=0;p.wallGrace=0;p.wallKick=8;p.vx=-wall*3.8;p.vy=-5.55;p.facing=face(-wall);p.dashTicks=0;
   m.momentum=0;m.waveEligible=false;m.wallJump=8;m.skid=0;m.landing=0;kicked=true;
   out.push({type:'wall-jump',x:p.x,y:p.y,dx:-wall*.707,dy:-.707,facing:p.facing});
  }else if(rebound>0&&!p.dashTicks){
   // Pressing jump in hit stop spends the contact on the first live frame.
   p.jumpBuffer=0;p.coyote=0;p.wallKick=0;p.vy=-T.reboundSpeed;
   p.vx=dir?dir*RUN*1.45:p.vx*.6;
   m.momentum=0;m.waveEligible=false;m.wallJump=0;m.skid=0;m.landing=0;launched=true;
   out.push({type:'jump',id:'rebound',x:p.x,y:p.y,dx:p.vx,dy:p.vy});
  }else if(grounded||p.coyote>0||p.dashTicks&&m.waveEligible){
   if(p.dashTicks){m.momentum=p.dashFacing*SLIDE;p.vx=m.momentum;p.dashTicks=0}
   p.jumpBuffer=0;p.grounded=false;p.coyote=0;p.vy=-5.45;m.waveEligible=false;m.skid=0;m.landing=0;launched=true;
   out.push({type:'jump',x:p.x,y:p.y,dx:p.vx});
  }
 }
 if(launched||kicked||p.dashTicks)m.rebound=0;
 if(p.takedownTicks)p.vx=0;
 else if(p.dashTicks)p.vx=p.dashFacing*(s.chronoActive?SLIDE*1.08:SLIDE);
 else if(m.momentum&&!p.grounded){
  if(dir&&dir!==face(m.momentum)){m.momentum=0;p.vx=toward(p.vx,RUN*dir*(s.chronoActive?CHRONO_SPEED_BOOST:1),.68)}
  else{p.vx=m.momentum;m.momentum*=.994}
 }else if(!p.wallKick){
  const flowBoost=(s.chain??0)>=2?1.12:(s.chain??0)===1?1.05:1;
  const sprintBoost=i.sprint&&!p.crouched?SPRINT_BOOST:1;
  const chronoBoost=s.chronoActive?CHRONO_SPEED_BOOST:1;
  const accel=m.skid?.82:p.grounded?(s.chronoActive?.86:i.sprint?.78:.68):(s.chronoActive?.44:.34);
  p.vx=toward(p.vx,dir*(p.crouched?.84*chronoBoost:RUN*flowBoost*sprintBoost*chronoBoost),accel);
 }
 p.attackBoost=0;actionFrame(s,i,out);
 // Presentation listens to the shot edge, not weapon cooldown. A restored
 // magazine, dry click or swap never plays the discharge pose.
 const fired=out.find(e=>e.type==='weapon-shot');
 m.shotKick=fired?(fired.weapon==='shotgun'?6:fired.weapon==='smg'?3:5):Math.max(0,(m.shotKick??0)-1);
 m.guardHold=p.attackPhase!=='idle'||p.takedownTicks>0?29:Math.max(0,(m.guardHold??0)-1);
 const lunge=p.attackBoost||0,side=horizontal(p,r,p.vx+p.attackX*lunge,dir||p.vx);
 // Gravity stays in player time; Chrono slows the world, not the controls.
 p.vy=Math.min(6.15,p.vy+GRAVITY);
 if(side&&!p.grounded&&!p.wallKick&&!p.dashTicks){
  p.wallSide=side;p.wallGrace=4;m.momentum=0;
  if(p.vy>=0){p.vy=Math.min(p.vy,.74);if(wall!==side||s.tick%12===0)out.push({type:'wall-slide',x:p.x+side*4,y:p.y-2,dx:-side,dy:0,facing:side})}
 }else if(!p.wallGrace||p.grounded||p.wallKick)p.wallSide=0;
 vertical(p,r,p.vy+p.attackY*lunge);
 if(p.grounded&&!grounded){
  m.landing=2;m.momentum=0;m.waveEligible=false;m.wallJump=0;m.rebound=0;out.push({type:'land',x:p.x,y:p.y});
  // Spend the edge on contact, not a tick later. Otherwise a press in the
  // seventh buffered frame could land successfully yet lose the jump.
  if(p.jumpBuffer>0&&!i.crouch&&!p.takedownTicks){
   p.grounded=false;p.jumpBuffer=0;p.vy=-5.45;p.coyote=0;m.landing=0;launched=true;
   out.push({type:'jump',x:p.x,y:p.y,dx:p.vx});
   if(p.attackPhase==='recovery'){p.attackPhase='idle';p.attackFrame=-1;p.attackTicks=0;p.attackCooldown=0;p.attackBoost=0;p.attackParried=false}
  }
 }
 if(!p.grounded)p.crouched=false;
 p.coyote=p.grounded?T.coyoteFrames:launched||kicked||p.dropTicks||p.vy<0||p.attackY*lunge<0?0:grounded?T.coyoteFrames:Math.max(0,p.coyote-1);
 p.jumpBuffer=Math.max(0,p.jumpBuffer-1);p.dashBuffer=Math.max(0,p.dashBuffer-1);
 let lower:PlayerMotionState;
 if(p.dashTicks)lower='SLIDE_DASH';
 else if(kicked||m.wallJump>0&&!p.grounded)lower='WALL_JUMP';
 else if(launched)lower='ANTICIPATION';
 else if(!p.grounded)lower=side&&p.vy>=0?'WALL_SLIDE':p.vy<-.75?'ASCENT':p.vy>.75?'FALL':'APEX';
 else if(m.landing>0)lower='LAND';
 else if(m.skid>0)lower='SKID';
 else if(dir&&!p.crouched&&Math.abs(p.x-priorX)>.01)lower=p.moveTicks<=T.runStartFrames?'RUN_START':'RUN';
 else lower='IDLE';
 m.creep=p.crouched&&!lunge?(m.creep??0)+Math.abs(p.x-priorX):0;
 if(lower==='RUN'&&!lunge){
  const start=m.lower!=='RUN',prior=m.gait;
  m.gait=start?0:prior+Math.abs(p.x-priorX);
  p.stride=m.gait%STEP_DISTANCE;
  if(start||Math.floor(prior/STEP_DISTANCE)!==Math.floor(m.gait/STEP_DISTANCE))
   out.push({type:'step',id:i.sprint?'sprint':undefined,x:p.x,y:p.y,dx:dir});
 }
 const display=p.takedownTicks?'TAKEDOWN':p.attackPhase==='startup'||p.attackPhase==='active'?'ATTACK':p.attackPhase==='recovery'?'RECOVERY':lower;
 // Activity should wake the idle fidget from frame zero, not from a timer that
 // continued while attacking or crouched.
 m.rest=display==='IDLE'&&!p.crouched&&!dir&&!p.weapon?.cooldown&&!i.attack&&!i.throw&&!i.interact?(m.rest??0)+1:0;
 record(m,lower,display);
 m.landing=Math.max(0,m.landing-1);m.skid=Math.max(0,m.skid-1);m.wallJump=Math.max(0,m.wallJump-1);
}
export type DeepHeroSample={deep:true;pose:HeavyPose;style:DeepPoseStyle;frame:number;age:number;facing:Facing;armed:false;weapon:CombatWeaponKind|null;aimX:number;aimY:number;airborne:boolean;combo:number;recoil:number;crouched:boolean};
export function deepHeroPose(s:CombatState):DeepHeroSample{
 const p=s.player,m=p.motion??NEW(p);let pose:HeavyPose='idle',frame=0,style:DeepPoseStyle='base';
 // When a pickup is held, feet follow locomotion instead of the gun's recovery.
 const state=p.takedownTicks>0?'TAKEDOWN':p.weapon?m.lower:m.state;
 const age=state==='TAKEDOWN'?Math.max(0,T.takedownFrames-p.takedownTicks):state===m.lower?m.lowerAge:m.age;
 let dir=p.facing,aimX=m.aimX,aimY=m.aimY;
 switch(state){
  case 'IDLE':if(p.crouched){pose='anticipation';style=Math.abs(p.vx)>.01?'creep':'low-guard';frame=style==='creep'?creepFrame(m.creep??0):Number((age%130)>84)}else if(!p.weapon&&m.guardHold){style='guard';frame=Number(m.guardHold<10)}else if(m.rest>=300&&(m.rest-300)%450<27)frame=3;break;
  case 'RUN_START':pose='walk';style='start';frame=Math.min(3,age);break;
  case 'RUN':pose='run';if(!p.weapon&&m.guardHold)style='guard-step';frame=runFrame(m.gait);break;
  case 'SKID':pose='brake';frame=age===0?0:age<3?1:2;dir=m.skidFacing;break;
  case 'ANTICIPATION':pose='anticipation';frame=1;break;
  case 'ASCENT':case 'APEX':case 'FALL':({pose,frame}=airFrame(p.vy));break;
  case 'LAND':pose='land';frame=Number(age>0);break;
  case 'WALL_SLIDE':pose='fall';style='wall-slide';dir=p.wallSide||dir;frame=[0,1,2,1][Math.floor(age/5)%4];break;
  case 'WALL_JUMP':pose='rise';style='wall-jump';frame=Math.min(3,age>>1);break;
  case 'SLIDE_DASH':pose='dash';frame=age<2?0:age<4?1:age<T.slideFrames-3?2:3;dir=p.dashFacing;break;
  case 'ATTACK':{
   const pre=p.attackPhase==='startup',at=pre?p.attackFrame:p.attackFrame-T.attackStartupFrames;
   pose=pre?'windup':'strike';frame=Math.min(2,Math.floor(Math.max(0,at)*3/(pre?T.attackStartupFrames:T.attackActiveFrames)));
   style='cqc';dir=p.attackFacing;aimX=p.attackX;aimY=p.attackY;break;}
  case 'RECOVERY':pose='recover';frame=Math.min(2,Math.floor(Math.max(0,p.attackFrame-T.attackStartupFrames-T.attackActiveFrames)*3/T.attackRecoveryFrames));style='cqc';dir=p.attackFacing;aimX=p.attackX;aimY=p.attackY;break;
  case 'TAKEDOWN':pose=age<3?'windup':age<9?'strike':'recover';frame=age<3?0:age<5?1:age<9?2:age<11?3:4;style='takedown';break;
 }
 // Keep the launch low until the lead knee clears the slide. A reversal
 // cancels momentum and immediately rejoins the ordinary jump cycle.
 if(m.momentum&&(state==='ANTICIPATION'||state==='ASCENT'||state==='APEX'||state==='FALL')){
  style='slide-jump';dir=face(m.momentum);
  frame=state==='ANTICIPATION'?0:state==='ASCENT'?(age<4?1:2):state==='APEX'?3:age<6?4:5;
 }
 if(style==='cqc'&&p.attackParried){
  style='parry';pose='strike';frame=state==='RECOVERY'?2:p.attackFrame<2?0:1;
  // Reflections follow raw aim, even if a nearby target attracted the lunge.
  if(p.attackConfirmed){aimX=p.attackAimX;aimY=p.attackAimY;if(Math.abs(aimX)>.08)dir=face(aimX)}
 }
 return {deep:true,pose,style,frame,age,facing:dir,armed:false,weapon:p.weapon?.kind??null,aimX,aimY,airborne:!p.grounded,combo:p.combo??0,recoil:p.weapon?m.shotKick??0:0,crouched:p.crouched};
}
