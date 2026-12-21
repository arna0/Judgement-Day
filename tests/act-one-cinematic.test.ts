import assert from 'node:assert/strict';
import test from 'node:test';
import { CUT_ACTIONS, CUT_SHOTS } from '../src/types/contracts.ts';
import { dialogueGraph, introLines, retryLines } from '../src/content/act-one.ts';
import { ACT_ONE_SHOTLIST, getActOneCutDirection, getActOneCutEvidence } from '../src/content/act-one-direction.ts';
import { ACT_ONE_CUT_WIDTH, ACT_ONE_CUT_HEIGHT, actOneCutAudio, actOneCutFlashVisible, actOneLetterboxHeight, renderActOneCinematic } from '../src/act-one-cinematic.ts';

test('story nodes have an authored, valid and varied shot list',()=>{
 const shots=new Set<string>(),acts=new Set<string>(),flashes=new Set<string>();
 assert.deepEqual(Object.keys(ACT_ONE_SHOTLIST).sort(),dialogueGraph.map(n=>n.id).sort());
 for(const node of dialogueGraph){
  assert.equal(ACT_ONE_SHOTLIST[node.id].length,node.lines.length,node.id);
  let previous='',run=0;
  node.lines.forEach((line,i)=>{
   const d=getActOneCutDirection(line,i);assert.equal(d,ACT_ONE_SHOTLIST[node.id][i]);
   assert.ok(CUT_SHOTS.includes(d.shot));shots.add(d.shot);if(d.action){assert.ok(CUT_ACTIONS.includes(d.action));acts.add(d.action)}if(d.flash)flashes.add(d.flash);
   run=previous===d.shot?run+1:1;assert.ok(run<=3,node.id);previous=d.shot;
  });
 }
 assert.equal(shots.size,CUT_SHOTS.length);assert.equal(acts.size,CUT_ACTIONS.length);assert.deepEqual([...flashes].sort(),['backpack','fire','negative']);
 assert.equal(getActOneCutDirection(retryLines(3)[0],0,'rewind').shot,'closeup_tape');
 assert.equal(getActOneCutEvidence(introLines[4]),'signature');
 assert.equal(getActOneCutEvidence({speaker:'Марат',text:'Вот лента. 22:47.'}),'thermal');
});

test('director places a single short, non-repeating flash and discrete sound cues',()=>{
 const d={shot:'closeup_eye',flash:'backpack'} as const;
 assert.equal(actOneCutFlashVisible(d,619),false);assert.equal(actOneCutFlashVisible(d,620),true);
 assert.equal(actOneCutFlashVisible(d,859),true);assert.equal(actOneCutFlashVisible(d,860),false);
 assert.equal(actOneCutFlashVisible(d,710,true),false);assert.equal(actOneCutFlashVisible(d,8620),false);
 assert.deepEqual(actOneCutAudio({shot:'closeup_hands',action:'slam_table'}).map(x=>[x.cue,x.atMs]),[['table-slam',300],['cup-ring',395]]);
 assert.deepEqual(actOneCutAudio(d).map(x=>[x.cue,x.atMs]),[['ptsd-flash',620]]);
 assert.equal(actOneLetterboxHeight(true,0),0);assert.equal(actOneLetterboxHeight(true,288),16);
 assert.equal(actOneLetterboxHeight(false,0,false,true),16);assert.equal(actOneLetterboxHeight(false,288,false,true),0);
 assert.equal(actOneLetterboxHeight(true,0,true),16);
});

test('all six shots render integer native pixels and obey reduced motion',()=>{
 assert.deepEqual([ACT_ONE_CUT_WIDTH,ACT_ONE_CUT_HEIGHT],[320,180]);
 const draw=(shot:typeof CUT_SHOTS[number],clockMs:number)=>{
  const output:string[]=[],ctx={canvas:{width:320,height:180},fillStyle:'',globalAlpha:1,save(){},restore(){},translate(){},scale(){},fillRect(x:number,y:number,w:number,h:number){assert.ok([x,y,w,h].every(Number.isInteger));output.push([this.fillStyle,x,y,w,h].join(':'));}};
  renderActOneCinematic(ctx as unknown as CanvasRenderingContext2D,{direction:{shot,letterbox:true},clockMs,elapsedMs:clockMs,reduced:true});return output;
 };
 const drawn=CUT_SHOTS.map(shot=>{const a=draw(shot,0),b=draw(shot,5300);assert.deepEqual(a,b,shot);assert.ok(a.length>120,shot);return a.join(',')});
 assert.equal(new Set(drawn).size,CUT_SHOTS.length);
});
