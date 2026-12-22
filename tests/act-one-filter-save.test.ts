import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat,advanceCombatRoom} from '../src/act-one-combat.ts';
import {FILTER_CASSETTE_KEY,OLD_CASSETTE_KEY,readFilterCheckpoint,readArchiveEntry,replayArchiveEntrance} from '../src/act-one-filter-save.ts';
test('old log, charm and acceptance never appear in the independent Filter case',()=>{
 const c=createCombat('quiet');
 for(let i=0;i<3;i++){c.trial.evidence=i===2;c.trial.knockouts=1;c.status='exit';advanceCombatRoom(c)}
 c.trial.charm=true;const raw=JSON.stringify({v:1,chip:'quiet',chapter:'heat',combat:c,honesty:4,truth:true});
 const archive=readArchiveEntry(raw)!;assert.ok(archive.hadOldLog&&archive.hadOldCharm);assert.equal(readFilterCheckpoint(raw),null);assert.notEqual(String(FILTER_CASSETTE_KEY),String(OLD_CASSETTE_KEY));
 const resumed=replayArchiveEntrance(archive);
 assert.equal(resumed.caseId,'filter-04-16');assert.equal(resumed.chapter,'heat');assert.equal(resumed.combat!.room,3);assert.equal(resumed.combat!.player.x,29);
 assert.equal(resumed.combat!.cleared.reduce((n,r)=>n+r.knockouts,0),3);
 assert(resumed.combat!.cleared.every(r=>!r.evidence&&!r.charm));assert(!resumed.combat!.trial.charm);assert(!resumed.truth);assert.equal(resumed.honesty,0);assert.equal(readFilterCheckpoint(JSON.stringify(resumed))?.chapter,'heat');
 assert.equal(readArchiveEntry(raw)!.hadOldLog,true); // pure read does not modify the original
});
test('missing, malformed, unsupported and differently-labelled reels are rejected',()=>{
 const base=replayArchiveEntrance({chip:'force',chapter:'street',room:0,cleared:[],completed:false,witnessed:false,hadOldLog:false,hadOldCharm:false});
 assert.equal(readFilterCheckpoint(JSON.stringify(base))?.chip,'force');
 for(const x of [null,'{}','{',JSON.stringify({...base,caseId:'wrong'}),JSON.stringify({...base,v:4}),JSON.stringify({...base,chapter:'heat'}),JSON.stringify({...base,adaRoute:'impossible'})])assert.equal(readFilterCheckpoint(x),null);
 assert.equal(readArchiveEntry(JSON.stringify(base)),null);
});
test('old archive carries only the explicitly recorded Ada witness flag into its own Act II handoff',()=>{
 const c=createCombat('quiet');
 for(let i=0;i<4;i++){c.status='exit';advanceCombatRoom(c)}
 const archive=(ada?:boolean)=>readArchiveEntry(JSON.stringify({v:1,chip:'quiet',chapter:'protocol',combat:c,...ada!==undefined&&{ada}}));
 assert.equal(archive(true)?.witnessed,true);
 assert.equal(archive(false)?.witnessed,false);
 assert.equal(archive()?.witnessed,false);
});
