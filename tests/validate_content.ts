// Pure data/continuity contract for the current cassette. This is deliberately independent of browser input.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  CASE_ID,RECEIPT_CUTOFF,adaLines,adaOptions,adaOutcome,compileDialogueText,dialogueGraph,
  familyReview,finalReview,implantCards,interactionLines,introLines,interruptChoices,interruptLines,
  interruptWindowMs,medicalLead,protocol,prologueCaptions,readDialogueBeat,retryLines,roomHints,
  sceneTimes,storyMarkers,type A1Stats,type A1Line,type GraphNode,
} from '../src/content/act-one.ts';
import {CUT_ACTIONS,CUT_SHOTS} from '../src/types/contracts.ts';
import {ACT_ONE_SHOTLIST,getActOneCutDirection,getActOneCutEvidence} from '../src/content/act-one-direction.ts';

const base:A1Stats={kills:0,stuns:0,retries:0,hasLog:false,hasCharm:false,honesty:0};
const words=(l:readonly A1Line[])=>l.map(x=>x.text).join(' ');
const oldVerdict=/массов\S* убийств|смертн\S* казн|расстрел|киберпсихоз|экс-штурмовик|вам вменяют|оправдание|приговор|казнь/iu;

test('Filter dialogue graph is connected, every beat has clean printable text and every path can finish',()=>{
  const byId=new Map<string,GraphNode>(dialogueGraph.map(n=>[n.id,n]));
  assert.equal(byId.size,dialogueGraph.length);
  const reached=new Set<string>();
  function visit(id:string){
    if(reached.has(id))return;
    const n=byId.get(id);assert.ok(n,'Missing target '+id);reached.add(id);assert.ok(n.lines.length,id);
    for(const l of n.lines){
      assert.ok(l.speaker.trim()&&l.text.trim());
      assert.doesNotMatch(l.text,/\[(?:\/?(?:slow|glitch)|pause=)|[{}]|undefined|null/u,'direction leaked into speech: '+id);
      assert.doesNotMatch(l.text,oldVerdict,id);
    }
    n.next.forEach(visit);
  }
  visit('intro');assert.equal(reached.size,byId.size);
  assert.deepEqual(dialogueGraph.filter(n=>!n.next.length).map(n=>n.id),['stop']);
  const canEnd=new Set(['stop']);
  for(let i=0;i<byId.size;i++)for(const n of dialogueGraph)if(n.next.some(id=>canEnd.has(id)))canEnd.add(n.id);
  assert.equal(canEnd.size,byId.size,'stranded dialogue loop');
});

test('the opening names the archive and establishes the failing eye, not the charge or former role',()=>{
  assert.equal(CASE_ID,'filter-04-16');
  assert.deepEqual(prologueCaptions,['АРХИВ // ДЕЛО № 04-16','КАССЕТА I — ПЕРВИЧНАЯ БЕСЕДА','ЗАПИСЬ НАЧАТА']);
  assert.equal(prologueCaptions.length*sceneTimes.prologueCardMs,15_000);
  assert.equal(introLines.length,13);assert.match(introLines.at(-1)!.text,/комендантский час/iu);
  assert.match(words(introLines),/три месячных пайка/iu);
  assert.doesNotMatch([...prologueCaptions,words(introLines)].join(' '),oldVerdict);
  assert.equal(interruptWindowMs,3000);assert.deepEqual(interruptChoices.map(c=>c.id),['mine','notMine','silence']);
  assert.deepEqual(interruptChoices.map(c=>c.tone),['red','neutral','neutral']);
  assert.match(words(interruptLines('notMine')), /списанный армейский фильтр/iu);
  assert.match(words(interruptLines('silence')), /медкарту/iu);
  assert.deepEqual(implantCards.map(c=>c.id).sort(),['force','quiet']);
  assert.equal(medicalLead.length,5);
});

test('author pacing hides control syntax, preserves archive brackets, and honours exact pause / slow holds',()=>{
  const track=compileDialogueText('А[pause=300][slow]БВ[/slow][glitch]Г[/glitch].');
  assert.equal(track.text,'АБВГ.');
  assert.deepEqual(track.timing.map(x=>x.at),[0,324,382,440,464]);
  assert.deepEqual(track.timing.map(x=>[x.slow,x.glitch]),[[false,false],[true,false],[true,false],[false,true],[false,false]]);
  const first=introLines[0],prefix='Вторник, восемнадцатое. Сеанс первый. ';
  assert.equal(readDialogueBeat(first,prefix.length*24+299).text,prefix);
  assert.equal(readDialogueBeat(first,prefix.length*24+300).text,prefix+'М');
  assert.equal(readDialogueBeat(introLines[3],0).glitch,true);
  assert.equal(readDialogueBeat(introLines[3],Infinity).complete,true);
  assert.deepEqual(readDialogueBeat(first,0,true),{text:first.text,complete:true,slow:false,glitch:false});
  assert.match(interactionLines.log[0].text,/\[неразборчиво\]/u);
  assert.equal(compileDialogueText('№88: [неразборчиво]').text,'№88: [неразборчиво]');
  const unicode=compileDialogueText('А🌧Б');
  assert.deepEqual(unicode.timing.map(x=>x.end),[1,3,4],'UTF-16 clipping never splits an astral character');
});

test('street objects support the filter goal; the pack does not give away the item prematurely',()=>{
  assert.match(words(interactionLines.news),/добровольной сдаче/iu);
  assert.match(words(interactionLines.news),/вместе с черепом/iu);
  assert.match(words(interactionLines.pack),/Ткань 4-й роты/u);
  assert.doesNotMatch(words(interactionLines.pack),/фильтр/iu);
  assert.match(words(interactionLines.ada),/нужен фильтр/iu);
  assert.equal(words(interactionLines.filter),'Пусто. Зря шёл.');
  assert.match(storyMarkers.filter.record,/раздавлен/iu);
  assert.deepEqual(adaOptions.map(c=>c.id),['pressure','promise','family']);
  for(const {id} of adaOptions){
    assert.equal(adaOutcome(id).keyCard,true);
    assert.equal(adaOutcome(id).honesty,id==='family'?1:0);assert.equal(adaOutcome(id).glitch,id==='family');
    assert.ok(adaLines(id).length>=2);
  }
  assert.match(words(adaLines('family')), /три года/iu);
  assert.equal(sceneTimes.memoryFlashMs,2_000);assert.equal(sceneTimes.explosionAfterExitMs,3_000);
});

test('receipt, time of access and personal memory cannot masquerade as the former thermal log or Act II evidence',()=>{
  assert.equal(RECEIPT_CUTOFF,'23:00');assert.match(interactionLines.log[0].text,/№88: груз опечатан, доступ закрыт до 23:00/u);
  assert.doesNotMatch(words(interactionLines.log),/22:47|21:14|21:19|К.?17|активац|дистанцион/ui);
  assert.equal(storyMarkers.log.kind,'evidence');assert.equal(storyMarkers.charm.kind,'memory');assert.notEqual(storyMarkers.log.id,storyMarkers.charm.id);
  assert.match(storyMarkers.charm.title,/красный брелок/iu);
  assert.deepEqual(roomHints.map(r=>r.title),['Шлюз','Коридор наблюдения','Сервисная галерея','Щитовая','Распределитель','Котельная']);
  const hints=roomHints.flatMap(r=>r.hints);assert.equal(new Set(hints.map(h=>h.id)).size,hints.length);
  assert.equal(hints.find(h=>h.id==='dash')?.key,'Q');assert.equal(hints.find(h=>h.id==='throw')?.key,'F');
  assert.match(hints.find(h=>h.id==='chrono')!.key,/SHIFT/u);
});

test('six rewind interventions are distinct; the seam and malformed indices remain safe',()=>{
  const six=Array.from({length:6},(_,i)=>retryLines(i));
  assert.equal(new Set(six.map(l=>l[0].text)).size,6);
  six.forEach(l=>assert.deepEqual(l.map(x=>x.speaker),['Воронова','Марат']));
  assert.deepEqual(retryLines(6),six[0]);assert.notDeepEqual(retryLines(5),retryLines(6));
  for(const i of [-1,NaN,Infinity])assert.deepEqual(retryLines(i),six[0]);
});

test('all review combinations: independent physical evidence, personal acknowledgement, no early verdict',()=>{
  for(const kills of [0,1,7])for(const hasLog of [false,true])for(const hasCharm of [false,true])
  for(const truth of [false,true])for(const honesty of [0,1,2]){
    const s={...base,kills,stuns:2,retries:3,hasLog,hasCharm,honesty};
    const before={...s},p=protocol(s,truth),l=words(finalReview(s,truth));
    const branch=kills?'execution':hasLog?'discrepancy':'unresolved';
    assert.equal(p.branch,branch);assert.equal(p.acceptance,hasCharm&&truth);
    assert.equal(p.evidence.length,Number(hasLog));assert.equal(p.memories.length,Number(hasCharm));
    assert.equal(p.stats.evidence,Number(hasLog));assert.equal(p.stats.memories,Number(hasCharm));
    assert.equal(p.stats.kills,kills);assert.equal(p.stats.stuns,2);assert.equal(p.stats.retries,3);
    assert.equal(/накладн|№88/iu.test(l),hasLog);assert.equal(/брелок/iu.test(l),hasCharm);
    assert.equal(/не любила красный/iu.test(l),hasCharm&&truth);assert.equal(/Мусор с пола/iu.test(l),hasCharm&&!truth);
    assert.equal(familyReview(s,truth).length,hasCharm?(truth?6:5):0);
    if(!kills&&!hasLog)assert.match(l,/останется прочерк/iu);
    if(kills)assert.match(l,/А она закончилась\?/u);
    assert.match(p.subtitle,/ФИЛЬТР/u);assert.doesNotMatch([p.stamp,p.vector,p.note,l].join(' '),oldVerdict);
    assert.deepEqual(s,before);
  }
});

test('shot sheet is complete and frame information follows authored lines even when the host copies a line',()=>{
  const shots=new Set<string>(),actions=new Set<string>();
  for(const n of dialogueGraph){
    assert.equal(ACT_ONE_SHOTLIST[n.id]?.length,n.lines.length,n.id);
    n.lines.forEach((l,i)=>{
      const dir=getActOneCutDirection(l,i),copy=getActOneCutDirection({...l},i);
      assert.deepEqual(copy,dir);assert.ok(CUT_SHOTS.includes(dir.shot));shots.add(dir.shot);
      if(dir.action){assert.ok(CUT_ACTIONS.includes(dir.action));actions.add(dir.action)}
    });
  }
  assert.deepEqual([...shots].sort(),[...CUT_SHOTS].sort());assert.deepEqual([...actions].sort(),[...CUT_ACTIONS].sort());
  assert.equal(getActOneCutEvidence(introLines.at(-1)),'signature');
  assert.equal(getActOneCutEvidence(medicalLead[0]),'medical');
  assert.equal(getActOneCutEvidence(interactionLines.log[0]),'receipt');
  assert.equal(getActOneCutEvidence(interactionLines.charm[0]),'charm');
  assert.deepEqual(getActOneCutDirection(familyReview({...base,hasCharm:true},true)[1],1),{shot:'wide_room',action:'look_at_folder'});
});
