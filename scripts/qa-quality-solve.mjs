/** Controller development / route reachability smoke. No browser claims from this file. */
import {createCombat,stepCombat,advanceCombatRoom,retryCombat} from '../src/act-one-combat.ts';
import {buttons} from './qa-quality-player.mjs';
for(const chip of ['quiet','force']) for(const br of ['upper','lower']){const c=createCombat(chip,true);let prev=c.room,steps=0,count=0,m=[];
 for(let t=0;t<12000;t++){const ev=stepCombat(c,buttons(c,br));if(c.status==='slip'){if(++count>=2){m.push([c.room,'LOST',c.lastSlip,Math.round(c.player.x),c.guards.map(g=>[g.id,g.mode,Math.round(g.x),g.timer])]);break}retryCombat(c)}
 if(c.status==='exit'){m.push([prev,t-steps]);if(advanceCombatRoom(c))break;prev=c.room;steps=t}
 if(t-steps>1500){m.push([prev,'STUCK',Math.round(c.player.x),Math.round(c.player.y),c.player.attackPhase,buttons(c,br),c.routeProgress,c.guards.map(g=>[g.kind,g.mode,g.hp,Math.round(g.x)])]);break}}
 console.log(chip,br,count,JSON.stringify(m))}
