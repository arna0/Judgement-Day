/** Two cassettes, two storage slots. The old thermal log is never evidence for case 04-16. */
import { COMBAT_ROOMS, createCombat, retryCombat, type CombatChip, type CombatState } from './act-one-combat.ts';

export const OLD_CASSETTE_KEY='judgement-day:cassette-1:v1';
export const FILTER_CASSETTE_KEY='judgement-day:cassette-1:filter:v2';
export const FILTER_CASE_ID='filter-04-16';
export type SavedBeat='street'|'heat'|'escape'|'protocol';
export type FilterCheckpoint={v:2;caseId:typeof FILTER_CASE_ID;chip:CombatChip;chapter:SavedBeat;streetX:number;news:boolean;pack:boolean;ada:boolean;adaRoute:'pressure'|'promise'|'family'|null;honesty:number;truth:boolean;combat:CombatState|null;elapsed:number};
export type ArchiveEntry=Readonly<{chip:CombatChip;chapter:SavedBeat;room:number;cleared:ReadonlyArray<{kills:number;knockouts:number}>;completed:boolean;witnessed:boolean;hadOldLog:boolean;hadOldCharm:boolean}>;
const rec=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const count=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(99999,Math.trunc(n))):0;
const validChip=(x:unknown):x is CombatChip=>x==='quiet'||x==='force';
const validBeat=(x:unknown):x is SavedBeat=>x==='street'||x==='heat'||x==='escape'||x==='protocol';
const parse=(raw:string|null):unknown=>{try{return raw&&raw.length<750000?JSON.parse(raw):null}catch{return null}};
function validCombat(x:unknown):x is CombatState{
 if(!rec(x)||!Number.isInteger(x.room)||Number(x.room)<0||Number(x.room)>=COMBAT_ROOMS.length||!validChip(x.chip))return false;
 if(x.extendedRoute!==undefined&&typeof x.extendedRoute!=='boolean')return false;
 if(Number(x.room)>3&&x.extendedRoute!==true)return false;
 const progress=x.routeProgress;
 if(progress!==undefined&&(!rec(progress)||typeof progress.checked!=='boolean'||!(progress.confirmed===null||progress.confirmed==='upper'||progress.confirmed==='lower')||!progress.checked&&progress.confirmed!==null))return false;
 const p=x.player;
 if(!rec(p)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(p.vx)||!Number.isFinite(p.vy)||!Array.isArray(p.attackTargets)||!Array.isArray(x.guards)||!Array.isArray(x.projectiles)||!Array.isArray(x.seenHints)||!rec(x.hintTicks)||!Array.isArray(x.cleared)||x.cleared.length>COMBAT_ROOMS.length||!rec(x.trial))return false;
 if(x.guards.some(g=>!rec(g)||typeof g.id!=='string'||!Number.isFinite(g.x)||!Number.isFinite(g.y))||x.projectiles.some(b=>!rec(b)||!Number.isFinite(b.x)||!Number.isFinite(b.y)))return false;
 if(!['playing','slip','exit','complete'].includes(String(x.status)))return false;
 return [x.trial,...x.cleared].every(r=>rec(r)&&Number.isFinite(r.kills)&&Number.isFinite(r.knockouts)&&typeof r.evidence==='boolean'&&typeof r.charm==='boolean'&&((r.routeSector===undefined&&r.routeAccess===undefined)||(x.extendedRoute===true&&(r.routeSector===4||r.routeSector===5)&&(r.routeAccess==='upper'||r.routeAccess==='lower'))));
}
export function readFilterCheckpoint(raw:string|null):FilterCheckpoint|null{
 const a=parse(raw);if(!rec(a)||a.v!==2||a.caseId!==FILTER_CASE_ID||!validChip(a.chip)||!validBeat(a.chapter))return null;
 if((a.chapter!=='street'||a.combat!==null)&&(!validCombat(a.combat)||a.combat.chip!==a.chip))return null;
 if(!['streetX','elapsed','honesty'].every(k=>Number.isFinite(a[k]))||!['news','pack','ada','truth'].every(k=>typeof a[k]==='boolean'))return null;
 if(a.adaRoute!==null&&!['pressure','promise','family'].includes(String(a.adaRoute)))return null;
 return a as FilterCheckpoint;
}
export function readArchiveEntry(raw:string|null):ArchiveEntry|null{
 const a=parse(raw);if(!rec(a)||a.v!==1||!validChip(a.chip)||!validBeat(a.chapter))return null;
 if(a.chapter==='street')return {chip:a.chip,chapter:a.chapter,room:0,cleared:[],completed:false,witnessed:a.ada===true,hadOldLog:false,hadOldCharm:false};
 const c=a.combat;if(!validCombat(c)||c.room>3)return null;
 const lines=[...c.cleared,c.trial],completed=a.chapter==='escape'||a.chapter==='protocol';
 return {chip:a.chip,chapter:a.chapter,room:c.room,completed,witnessed:a.ada===true,hadOldLog:lines.some(r=>r.evidence),hadOldCharm:lines.some(r=>r.charm),
  cleared:c.cleared.slice(0,c.room).map(r=>({kills:count(r.kills),knockouts:count(r.knockouts)}))};
}
/** Explicit opt-in: replay at the room entrance. Its current attempt and discoveries are NEVER copied.
 * Committed combat counts survive only for rooms preceding that entrance. The old slot remains intact. */
export function replayArchiveEntrance(a:ArchiveEntry):FilterCheckpoint{
 let c:CombatState|null=null;
 if(a.chapter!=='street'){
  c=createCombat(a.chip);c.room=a.room;c.cleared=Array.from({length:a.room},(_,i)=>({kills:a.cleared[i]?.kills??0,knockouts:a.cleared[i]?.knockouts??0,evidence:false,charm:false}));retryCombat(c);
 }
 return {v:2,caseId:FILTER_CASE_ID,chip:a.chip,chapter:c?'heat':'street',streetX:c?1010:47,news:false,pack:false,ada:!!c,adaRoute:null,honesty:0,truth:false,combat:c,elapsed:0};
}
