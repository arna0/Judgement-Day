// Run directly with Node 22+: node --experimental-strip-types tests/validate_content.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  adaLines, adaOptions, adaOutcome, dialogueGraph, finalReview, implantCards,
  interactionLines, introLines, interruptChoices, interruptLines, interruptWindowMs,
  protocol, prologueCaptions, retryLines, roomHints, storyMarkers, THERMAL_TIME,
  type A1Stats, type A1Line, type GraphNode,
} from '../src/content/act-one.ts';

const base: A1Stats = {kills: 0, stuns: 0, retries: 0, hasLog: false, hasCharm: false, honesty: 0};
const words = (lines: readonly A1Line[]) => lines.map(line=>line.text).join(' ');

test('graph: all node IDs are unique, all links resolve, every leaf can be reached', () => {
  const ids = new Set(dialogueGraph.map(node=>node.id));
  assert.equal(ids.size, dialogueGraph.length);
  const byId = new Map<string,GraphNode>(dialogueGraph.map(node=>[node.id,node]));
  const reached = new Set<string>();
  function visit(id: string) {
    if (reached.has(id)) return;
    const node = byId.get(id);
    assert.ok(node, 'Broken dialogue link: ' + id);
    reached.add(id);
    assert.ok(node.lines.length>0, 'Empty dialogue: ' + id);
    for (const line of node.lines) {
      assert.ok(line.speaker.trim()&&line.text.trim(), 'Empty line: '+id);
      assert.ok(!/[{}]|undefined|null/.test(line.text), 'Unresolved placeholder in '+id);
    }
    for (const next of node.next) visit(next);
  }
  visit('intro');
  assert.deepEqual([...reached].sort(), [...ids].sort(), 'Orphaned dialogue node');
  assert.deepEqual(dialogueGraph.filter(n=>n.next.length===0).map(n=>n.id),['stop']);
  const canFinish=new Set<string>(['stop']);
  for(let pass=0;pass<ids.size;pass++)
    for(const n of dialogueGraph) if(n.next.some(target=>canFinish.has(target))) canFinish.add(n.id);
  assert.deepEqual([...canFinish].sort(),[...ids].sort(),'Dialogue loop without an exit');
});

test('four prologue cards; timed question is last; default silence is a full response', () => {
  assert.equal(prologueCaptions.length,4);
  for(const token of ['2084','ТРИ ГОДА','РАЙОН-9','КОМЕНДАНТСКИЙ','4-Я РОТА','УБИЙСТВО','ТЕПЛО'])
    assert.ok(prologueCaptions.join(' ').includes(token));
  assert.equal(introLines.at(-1)?.text,'Чья это подпись?');
  assert.equal(interruptWindowMs,3000);
  assert.deepEqual(interruptChoices.map(c=>c.id),['mine','notMine','silence']);
  assert.equal(interruptChoices[0].tone,'red');
  for(const choice of interruptChoices) assert.ok(interruptLines(choice.id).length>=2);
  assert.deepEqual(implantCards.map(c=>c.id).sort(),['force','quiet']);
});

test('all three kiosk branches give the key; only the family question gives an honesty point', () => {
  assert.deepEqual(adaOptions.map(c=>c.id),['pressure','promise','family']);
  for(const {id,label} of adaOptions){
    assert.ok(label.trim()&&adaLines(id).length);
    assert.equal(adaOutcome(id).keyCard,true); assert.equal(adaOutcome(id).honesty,id==='family'?1:0);
    assert.equal(adaOutcome(id).glitch,id==='family');
  }
  assert.notEqual(words(adaLines('pressure')),words(adaLines('promise')));
  for(const key of ['news','pack','ada','log','charm','flashback','escape'] as const) assert.ok(interactionLines[key].length);
  assert.ok(words(interactionLines.news).includes('Вектор'));
  assert.ok(words(interactionLines.pack).toLowerCase().includes('фильтр'));
});

test('thermal log has its own time, distinct from the Act II receipt; memory is not court evidence', () => {
  assert.equal(THERMAL_TIME,'22:47'); assert.match(words(interactionLines.log),/22:47/);
  assert.doesNotMatch(words(interactionLines.log),/21:14|21:19/); assert.match(words(interactionLines.log),/дистанцион/i);
  assert.equal(storyMarkers.log.kind,'evidence'); assert.equal(storyMarkers.charm.kind,'memory');
  assert.deepEqual(roomHints.map(r=>r.title),['Шлюз','Коридор наблюдения','Щитовая','Котельная']);
  const hintIds=roomHints.flatMap(r=>r.hints.map(h=>h.id));assert.equal(new Set(hintIds).size,hintIds.length);
  const keys=roomHints.flatMap(r=>r.hints.map(h=>h.key)).join(' ');
  for(const key of ['S','ЛКМ','SHIFT','ПКМ','E']) assert.ok(keys.includes(key));
});

test('six rewind interventions are distinct; wrap does not repeat across cycle boundary', () => {
  const six=Array.from({length:6},(_,i)=>retryLines(i));
  assert.deepEqual(six.map(lines=>lines[0].speaker),Array(6).fill('Воронова'));
  assert.equal(new Set(six.map(lines=>lines[0].text)).size,6);
  for(const lines of six) assert.equal(lines[1].speaker,'Марат');
  assert.deepEqual(retryLines(6),six[0]); assert.notDeepEqual(retryLines(5),retryLines(6));
  assert.deepEqual(retryLines(-1),six[0]);
});

test('all outcomes are defined, memory is orthogonal to legal direction and no ending is a verdict', () => {
  for(const kills of [0,1,7]) for(const hasLog of [false,true]) for(const hasCharm of [false,true])
  for(const familyTruth of [false,true]) for(const honesty of [0,1]) {
    const s={...base,kills,stuns:2,retries:3,hasLog,hasCharm,honesty};
    const before={...s};const p=protocol(s,familyTruth);const lines=finalReview(s,familyTruth);
    const branch=kills?'execution':hasLog?'discrepancy':'unresolved';
    assert.equal(p.branch,branch);
    assert.equal(p.vector,branch==='execution'?'Казнь':branch==='discrepancy'?'Оправдание':'Не определён');
    assert.equal(p.acceptance,hasCharm&&familyTruth);
    assert.equal(p.stats.evidence,Number(hasLog)); assert.equal(p.stats.memories,Number(hasCharm));
    assert.equal(p.stats.kills,kills);assert.equal(p.stats.stuns,2);assert.equal(p.stats.retries,3);
    assert.equal(p.stamp,branch==='execution'?'Киберпсихоз':branch==='discrepancy'?'Несостыковка':'Оставить открытым');
    assert.ok(lines.length>=3);assert.equal(words(lines).includes(THERMAL_TIME),hasLog);
    assert.equal(words(lines).includes('брелок'),hasCharm);
    assert.match(p.note,/не приговор/i); assert.deepEqual(s,before,'content must never mutate gameplay');
  }
});

import {CUT_SHOTS,CUT_ACTIONS} from '../src/types/contracts.ts';
import {ACT_ONE_SHOTLIST,getActOneCutDirection,getActOneCutEvidence} from '../src/content/act-one-direction.ts';
test('cinematic cue sheet covers dialogue nodes and all shot types without stalling on one framing',()=>{
 const seenShots=new Set<string>(),seenActions=new Set<string>();
 for(const node of dialogueGraph){
  assert.equal(ACT_ONE_SHOTLIST[node.id]?.length,node.lines.length,'every beat tagged: '+node.id);
  let last='',run=0;
  node.lines.forEach((line,i)=>{
   const d=getActOneCutDirection(line,i);
   assert.ok(CUT_SHOTS.includes(d.shot));
   if(d.action){assert.ok(CUT_ACTIONS.includes(d.action));seenActions.add(d.action)}
   if(d.flash)assert.ok(['fire','backpack','negative'].includes(d.flash));
   run=d.shot===last?run+1:1;assert.ok(run<=3,node.id);last=d.shot;seenShots.add(d.shot);
  });
 }
 assert.deepEqual([...seenShots].sort(),[...CUT_SHOTS].sort());
 assert.deepEqual([...seenActions].sort(),[...CUT_ACTIONS].sort());
 assert.equal(getActOneCutEvidence(introLines.at(-1)),'signature');
 assert.equal(getActOneCutEvidence(interactionLines.log[1]),'thermal');
});
