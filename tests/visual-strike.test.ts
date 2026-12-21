import test from 'node:test'
import assert from 'node:assert/strict'
import { confirmedVisualStrike } from '../src/visual-strike.ts'
const active={room:1,phase:'memory',drone:true,quietFrames:0}
test('only a successful existing drone state change starts the visual strike',()=>{
 assert.equal(confirmedVisualStrike(active,{...active,drone:false}),true)
 assert.equal(confirmedVisualStrike(active,{...active,quietFrames:165}),true)
 assert.equal(confirmedVisualStrike(active,active),false)
 assert.equal(confirmedVisualStrike({...active,quietFrames:165},{...active,quietFrames:165}),false)
 assert.equal(confirmedVisualStrike(active,{...active,room:2,drone:false}),false)
 assert.equal(confirmedVisualStrike({...active,room:0},{...active,room:0,drone:false}),false)
 assert.equal(confirmedVisualStrike({...active,phase:'review'},{...active,drone:false}),false)
})
