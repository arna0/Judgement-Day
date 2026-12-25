/** Fixed-tick awareness and foot placement for the game's three guard roles.
 * No pathfinding through closed leaves or knowledge of a concealed player. */
import {COMBAT_ROOMS,type CombatState,type CombatGuard,type CombatEvent} from './act-one-combat.ts';
import {doorOccludes} from './act-one-env.ts';
const clamp=(v:number,l:number,h:number)=>Math.max(l,Math.min(h,v));
const toward=(v:number,target:number,step:number)=>v<target?Math.min(v+step,target):Math.max(v-step,target);
export const initialScan=(wait:number)=>Math.min(wait,18+(wait%19));
export function moveSentry(s:CombatState,g:CombatGuard,target:number,amount:number){
 if(amount<=0||!Number.isFinite(target))return;
 const room=COMBAT_ROOMS[s.room],old=g.x;
 const deck=room.platforms.find(p=>Math.abs(p.y-g.y)<1&&g.x>=p.x-1&&g.x<=p.x+p.w+1);
 if(!deck&&Math.abs(g.y-room.floor)>1)return;
 let wanted=toward(old,clamp(target,deck?deck.x+2:9,deck?deck.x+deck.w-2:room.width-9),amount);
 const side=wanted>=old?1:-1;
 // Geometry that people can pass behind is not cover for pedestrians. Actual walls/deck edges are.
 const blocks=[...room.walls,...s.env.doors.filter(d=>d.state==='closed').map(d=>({x:d.x-3,y:d.y-d.h,w:6,h:d.h}))];
 for(const w of blocks){
  if(g.y-2<=w.y||g.y-25>=w.y+w.h)continue;
  if(side>0&&old<=w.x-4&&wanted>w.x-4)wanted=w.x-4;
  if(side<0&&old>=w.x+w.w+4&&wanted<w.x+w.w+4)wanted=w.x+w.w+4;
 }
 g.x=wanted;g.walking=Math.abs(wanted-old)>.025;
}
export function hearWeapon(s:CombatState,e:CombatEvent){
 const range=e.weapon==='shotgun'?231:e.weapon==='smg'?196:173;
 const traces=s.env.noises;if(traces.length>=8)traces.shift();traces.push({x:e.x,y:e.y,age:0,radius:range});
 for(const g of s.guards){
  if(g.mode==='down'||g.stunTicks>0||g.mode==='windup'||g.mode==='recovery')continue;
  const d=Math.hypot(g.x-e.x,g.y-18-e.y),occluded=doorOccludes(s,g.x,g.y-18,e.x,e.y);
  if(d>range*(occluded?.53:1))continue;
  // Act on the last SOUND, not the position the player moved to after firing it.
  g.lastX=e.x;g.facing=e.x<g.x?-1:1;
  if(g.mode!=='alert'){g.mode='investigate';g.alert=Math.max(g.alert,occluded?32:50);g.timer=110;g.lookDelay=3;}
 }
}
/** A radio call gives nearby colleagues the last observed coordinate, not a live target lock. */
export function reportContact(s:CombatState,leader:CombatGuard){
 for(const g of s.guards){
  if(g===leader||g.mode!=='patrol'||g.stunTicks>0||Math.hypot(g.x-leader.x,g.y-leader.y)>137)continue;
  g.mode='investigate';g.alert=Math.max(29,g.alert);g.timer=88;g.lookDelay=7;g.lastX=leader.lastX;
 }
}
export function chooseRelayPost(s:CombatState,g:CombatGuard){
 const away=g.x>=g.targetX?1:-1;
 // Step back after a shot if crowded; otherwise approach the last known line slightly.
 const d=Math.abs(g.x-g.targetX);let target=g.x+(d<87?away*23:-away*12);
 const deck=COMBAT_ROOMS[s.room].platforms.find(p=>Math.abs(p.y-g.y)<1&&g.x>=p.x-1&&g.x<=p.x+p.w+1);
 if(deck){target=clamp(target,deck.x+3,deck.x+deck.w-3);
  if(Math.abs(target-g.x)<5)target=clamp(g.x-away*9,deck.x+3,deck.x+deck.w-3)}
 return target;
}
