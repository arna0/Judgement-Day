import assert from 'node:assert/strict';
import test from 'node:test';
import {filterSoundCues,paintFilterTapeIris} from '../src/act-one-filter-staging.ts';
import {actOneCutAudio,renderActOneCinematic} from '../src/act-one-cinematic.ts';
import {isActOneFxCue} from '../src/act-one-fx.ts';
import {getActOneCutEvidence} from '../src/content/act-one-direction.ts';
import {medicalLead,interactionLines} from '../src/content/act-one.ts';
test('filter prop and cue stay attached to the authored lines; no old boiler readout on the new receipt',()=>{
 assert.equal(getActOneCutEvidence(medicalLead[0]),'medical');
 assert.equal(getActOneCutEvidence(interactionLines.log[0]),'receipt');
 const draw=(prop:'receipt'|'medical'|'charm'|'signature'|'thermal')=>{
  const rows:string[]=[],ctx={canvas:{width:320,height:180},fillStyle:'',globalAlpha:1,save(){},restore(){},translate(){},scale(){},fillRect(x:number,y:number,w:number,h:number){rows.push(this.fillStyle+':'+[x,y,w,h].join(','))}};
  renderActOneCinematic(ctx as unknown as CanvasRenderingContext2D,{direction:{shot:'insert_evidence'},elapsedMs:1200,clockMs:1200,reduced:true,evidence:prop});return rows.join('|');
 };
 const receipt=draw('receipt');assert.equal(draw('thermal'),receipt,'legacy probe must not resurrect superseded paper');
 assert.equal(new Set([receipt,draw('medical'),draw('charm'),draw('signature')]).size,4);
});
test('tape transport, card reader, storm and STOP punctual on the game clock; no repeated SFX while idle',()=>{
 assert.deepEqual(filterSoundCues('prologue',1),['latch']);assert.deepEqual(filterSoundCues('prologue',63),[]);
 assert.deepEqual(filterSoundCues('prologue',64),['rec']);assert.deepEqual(filterSoundCues('door',42),['panel']);
 assert.deepEqual(filterSoundCues('escape',180),['blast']);assert.deepEqual(filterSoundCues('escape',181),[]);
 for(const scene of ['prologue','door','escape'])for(let t=0;t<=900;t++)for(const c of filterSoundCues(scene,t))assert.ok(isActOneFxCue(c));
 const hits=(s:string,c:string)=>Array.from({length:900},(_,i)=>filterSoundCues(s,i).includes(c as never)).filter(Boolean).length;
 assert.equal(hits('escape','blast'),1);assert.equal(hits('escape','stop'),1);
 assert.deepEqual(actOneCutAudio({shot:'closeup_tape',action:'press_stop'}),[{cue:'stop',atMs:420}]);
});
test('CRT opens from one bounded slit and is entirely absent in reduced motion',()=>{
 const rects:number[][]=[];const c={canvas:{width:384,height:216},save(){},restore(){},fillRect(...r:number[]){rects.push(r)}} as unknown as CanvasRenderingContext2D;
 paintFilterTapeIris(c,3,false);assert.ok(rects.length>=3);assert.ok(rects.every(r=>r.every(Number.isInteger)));rects.length=0;
 paintFilterTapeIris(c,25,false);paintFilterTapeIris(c,2,true);assert.equal(rects.length,0);
});
