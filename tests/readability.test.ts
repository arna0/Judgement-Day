import test from 'node:test'
import assert from 'node:assert/strict'
import {getReadability} from '../src/readability.ts'
import {autoWindowOpen,create,enter} from '../src/game.ts'

test('gallery describes both paths and names only the target on the player’s current level',()=>{
 const s=create();enter(s,4)
 assert.match(getReadability(s).objective,/источник/i)
 assert.equal(getReadability(s).near,null)
 s.x=108
 assert.match(getReadability(s).near!,/подняться/i)
 s.y=124
 assert.match(getReadability(s).near!,/спуститься/i)
 s.x=232
 assert.match(getReadability(s).near!,/журнал/i)
 s.y=186;s.simTime=0
 assert.equal(autoWindowOpen(s.simTime),true)
 assert.match(getReadability(s).near!,/терминал/i)
 s.simTime=110
 assert.match(getReadability(s).near!,/занят/i)
 s.chronoActive=true
 assert.match(getReadability(s).near!,/терминал/i)
})
test('exit distinguishes a missing clue from a path that has opened',()=>{
 const s=create();enter(s,1);s.x=367
 assert.match(getReadability(s).near!,/нужна квитанция/i)
 s.trial.receipt=true
 assert.match(getReadability(s).near!,/выйти/i)
 enter(s,5);s.x=367
 assert.match(getReadability(s).near!,/нужно сверить/i)
 s.trialTimestamps=true
 assert.match(getReadability(s).near!,/вернуться/i)
})
test('clue labels are absent in dialogue or rewind; no scene state changes',()=>{
 const s=create();assert.equal(getReadability(s).near,null)
 enter(s,0);s.x=109
 const old=JSON.stringify(s)
 assert.match(getReadability(s).near!,/дежурной/i)
 assert.equal(old,JSON.stringify(s))
 s.phase='rewind'
 assert.equal(getReadability(s).near,null)
})
