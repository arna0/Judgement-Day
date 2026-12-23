import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dialogueGraph,adaLines,adaOptions,adaAftermath,routeLines,interruptChoices,interruptLines,medicalLead,introLines,interactionLines,legalReview,readDialogueBeat,type A1Line,type A1Stats} from '../src/content/act-one.ts';
import {getActOneCutDirection} from '../src/content/act-one-direction.ts';
const base:A1Stats={kills:0,stuns:0,retries:0,hasLog:false,hasCharm:false,honesty:0};
const words=(lines:readonly A1Line[])=>lines.reduce((sum,l)=>sum+(l.text.match(/[\p{L}\d]+(?:[-’'][\p{L}\d]+)*/gu)?.length??0),0);
test('the playable mandatory route sustains three distinct conversations, not a longer typewriter delay',()=>{
 for(const {id} of interruptChoices)for(const reply of adaOptions)for(const result of [base,{...base,kills:1},{...base,hasLog:true}]){
  const opening=[...introLines,...interruptLines(id),...medicalLead],kiosk=[...interactionLines.ada,...adaLines(reply.id)],closing=legalReview(result);
  assert.ok(opening.length>=17&&kiosk.length>=16&&closing.length>=12);
  for(const exchange of [opening,kiosk,closing]){
   const changes=exchange.filter((l,i)=>i>0&&l.speaker!==exchange[i-1].speaker);
   assert.ok(changes.length>=8,'speakers answer one another');
  }
  assert.ok(words([...opening,...kiosk,...closing])>=395,'even the shortest no-loot route must have a full story');
 }
});
test('acting comes from short performable beats and authored reactions; every line can still be revealed instantly',()=>{
 for(const id of ['intro','ada','review','execution','discrepancy','unresolved']){
  const lines=dialogueGraph.find(n=>n.id===id)!.lines;
  assert.ok(new Set(lines.map((l,i)=>getActOneCutDirection(l,i).shot)).size>=3);
  for(const l of lines){assert.ok(l.text.length<=133,id+' / '+l.text);assert.equal(readDialogueBeat(l,0,true).text,l.text);}
 }
});
test('choosing silence does not put a confession or any spoken reply in Marat’s mouth',()=>{
 assert.equal(interruptLines('silence').some(l=>l.speaker==='Марат'),false);
 assert.match(interruptLines('silence').map(l=>l.text).join(' '),/медкарту/iu);
});

test('the optional return to Ada is specific to the prior answer and is safe for older saves',()=>{
 const lines=adaOptions.map(({id})=>adaAftermath(id).map(l=>l.text).join(' '));assert.equal(new Set(lines).size,3);
 for(const id of ['pressure','promise','family'] as const){assert.ok(adaAftermath(id).length>=3);assert.ok(adaAftermath(id).every(l=>l.speaker==='Ада'||l.speaker==='Марат'));}
 assert.notDeepEqual(adaAftermath(null),adaAftermath('promise'),'do not invent a promise when the old save has no branch');
});
test('both route checks distinguish a powered maintenance line from live local surveillance and never invent a receipt',()=>{
 for(const room of ['gallery','distribution'] as const){
  const opening=routeLines(`${room}-check`),top=routeLines(`${room}-upper`),bottom=routeLines(`${room}-lower`);
  assert.ok(opening.length>=6&&top.length>=2&&bottom.length>=2);
  const x=(rows:readonly A1Line[])=>rows.map(l=>l.text).join(' ');
  for(const set of [opening,top,bottom]){assert.match(x(set),/К-04/u);assert.doesNotMatch(x(set),/№88|брелок|23:00/u);}
  assert.match(x(top),/обесточена|отключена/u);assert.match(x(bottom),/продолжает работу|охрана действует/u);
 }
});

test('even no-loot first-time readers get the same core story on the full route without artificial waits',()=>{
 const count=(s:A1Stats,resp:'pressure'|'promise'|'family',r:'upper'|'lower')=>{
  const text=[...introLines,...interruptLines('silence'),...medicalLead,...interactionLines.ada,...adaLines(resp),
    ...routeLines('gallery-check'),...routeLines(`gallery-${r}`),...routeLines('distribution-check'),...routeLines(`distribution-${r}`),...legalReview(s)];
  return words(text);
 };
 for(const r of ['upper','lower'] as const)for(const a of adaOptions)for(const s of [base,{...base,kills:1},{...base,hasLog:true}])
  assert.ok(count(s,a.id,r)>800,'the estimate must be for a single real path, not the union of mutually exclusive branches');
});

test('closing arguments recall the actions the player chose, not a free witness or imaginary route in an archived save',async()=>{
 const {routeReview}=await import('../src/content/act-one.ts');
 assert.deepEqual(routeReview(null,null),[]);
 for(const g of [null,'upper','lower'] as const)for(const d of [null,'upper','lower'] as const){
  const rows=routeReview(g,d),text=rows.map(l=>l.text).join(' ');
  if(!g&&!d)continue;
  assert.equal(/галере/iu.test(text),g!==null);
  assert.equal(/распределител/iu.test(text),d!==null);
  assert.doesNotMatch(text,/№88|брелок|казнь|приговор|дочь|виновен|оправдан/iu);
  assert.ok(rows.every(l=>l.speaker==='Марат'||l.speaker==='Воронова'));
  if(g&&d){assert.ok(rows.length>=8&&rows.length<=12);assert.ok(words(rows)>=130&&words(rows)<=180,'skippable 130–180 spoken words per branch');}
 }
 const sig=(g:'upper'|'lower',d:'upper'|'lower')=>routeReview(g,d).map(l=>l.text).join(' ');
 assert.equal(new Set([sig('upper','upper'),sig('upper','lower'),sig('lower','upper'),sig('lower','lower')]).size,4);
});
