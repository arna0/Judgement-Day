import './act-one-app.css';
import {drawHeavyMarat,type HeavyPose} from './heavy-marat.ts';
import {drawCharacter} from './characters.ts';
import {drawWorldPortrait} from './world-portraits.ts';
import {ACT1_STREET,paintActOneStreet,paintActOneRoom,paintActOnePrologue} from './act-one-scenes.ts';
import {createCombat,rehydrateCombat,stepCombat,advanceCombatRoom,retryCombat,combatTotals,combatExitHint,combatInteraction,combatWeaponTarget,combatTakedownTarget,combatCameraX,cameraFocusX,combatNoiseRadius,remainingThreats,canExitCombat,COMBAT_ROOMS,type CombatState,type CombatInput} from './act-one-combat.ts';
import {pointOnFrame,aimAtPoint,keyboardDirection,type AimPoint} from './act-one-aim.ts';
import {routeArtIndex,routeGoal,routeNodeTarget,type RouteNodeId} from './act-one-route.ts';
import {paintRouteEquipment} from './act-one-route-art.ts';
import {environmentPrompt} from './act-one-env.ts';
import {deepHeroPose} from './act-one-motion.ts';
import {airFrame,creepFrame,runFrame,STEP_DISTANCE} from './act-one-poses.ts';
import {DEEP_COMBAT_TUNING as DEEP} from './types/contracts.ts';
import {createCombatView,stepCombatView,finishCombatFrame,viewPoint,worldPoint,combatIsBusy,nearKeyGlyph,paintKeyGlyph,paintEmptyStamp,paintLooseWeapon,type KeyTarget} from './act-one-combat-view.ts';
import {paintCombatEnvironment,paintCombatEnvironmentFront} from './act-one-env-art.ts';
import {paintGuard} from './act-one-guard-art.ts';
import {createActOneExposure,resetActOneExposure,paintActOneGhosts,paintActOneTracer} from './act-one-chrono-fx.ts';
import {paintFilterTransition,filterSoundCues,paintFilterConversation,paintFilterTapeIris} from './act-one-filter-staging.ts';
import {readArchiveEntry,readFilterCheckpoint,replayArchiveEntrance,FILTER_CASE_ID,OLD_CASSETTE_KEY as PREF,FILTER_CASSETTE_KEY as KEY,type FilterCheckpoint as Checkpoint,type ArchiveEntry} from './act-one-filter-save.ts';
import * as story from './content/act-one.ts';
import {getActOneCutDirection,getActOneCutEvidence} from './content/act-one-direction.ts';
import {renderActOneCinematic,actOneCutAudio,actOneEvidenceHotspot,type SessionStage,type MoodGrade,type MaratPosture,type DoctorPosture,type DeskEvidenceState} from './act-one-cinematic.ts';
import {paintActOneDrones} from './act-one-drone-art.ts';
import {createActOneAftermath,resetActOneAftermath,stepActOneAftermath,paintActOneAftermath,paintActOneRainContact,actOneAftermathShake,playActOneAftermathAudio} from './act-one-aftermath.ts';
import {paintActOneFx,actOneBlastWarmth,ActOneAudio,isActOneFxCue} from './act-one-fx.ts';

type Chip='quiet'|'force';
type Chapter='prologue'|'intro'|'interrupt'|'implant'|'street'|'talk'|'door'|'heat'|'memory'|'rewind'|'replay'|'escape'|'review'|'protocol';
type Choice={id:string;label:string;tone?:string;pick:()=>void};
type Line=story.A1Line;
type Job='left'|'right'|'jump'|'crouch'|'dash'|'attack'|'chrono'|'interact'|'throw'|'sprint';
const W=384,H=216,dt=1000/60;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const safe=(v:unknown,f:number)=>Number.isFinite(v)?Number(v):f;
const keymap:Record<string,Job>={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'jump',ArrowUp:'jump',KeyS:'crouch',ArrowDown:'crouch',ShiftLeft:'sprint',ShiftRight:'sprint',Space:'chrono',KeyQ:'dash',KeyF:'throw',KeyJ:'attack',KeyK:'chrono',KeyE:'interact'};
const names={prologue:'Пролог',intro:'Допрос',interrupt:'Допрос',implant:'Медкарта',street:'У киоска',talk:'Воспоминание',door:'Служебный вход',heat:'Тепло',memory:'Личная память',rewind:'Перемотка',replay:'Повтор 1×',escape:'Переулок',review:'Сверка',protocol:'Протокол'};
const reduceQuery=matchMedia('(prefers-reduced-motion: reduce)');
const chapterClue=story.storyMarkers.log.title;
const drawRect=(c:CanvasRenderingContext2D,col:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h)};
const sameJSON=<T>(v:T):T=>JSON.parse(JSON.stringify(v)) as T;

export function installExpandedAct(game:HTMLElement,query:URLSearchParams){
 document.body.classList.add('expanded-cassette');
 game.replaceChildren();
 game.insertAdjacentHTML('afterbegin',`
 <canvas id="a1-screen" width="384" height="216" aria-hidden="true"></canvas>
 <div class="a1-overlay">
  <header class="a1-top" id="a1-top"><div class="a1-tape"><b id="a1-rec">◉ REC</b> TAPE 01 <time id="a1-time">00:00</time></div><button type="button" id="a1-dossier" aria-expanded="false">TAB · ДЕЛО</button></header>
  <p id="a1-room" class="a1-room"></p><p id="a1-goal" class="a1-goal" role="status"></p>
  <div id="a1-charge" class="a1-charge" hidden><span id="a1-charge-name">[Space] ХРОНО</span><progress max="100" value="100" aria-label="Заряд Хроно"></progress></div>
  <p id="a1-chain" class="a1-chain" hidden></p>
  <p id="a1-parry" class="a1-parry" hidden></p>
  <p id="a1-threats" class="a1-threats" hidden></p>
  <div id="a1-thought" class="a1-thought" hidden role="status"><span id="a1-thought-kicker"></span><p id="a1-thought-text"></p></div>
  <p id="a1-mark" class="a1-mark" hidden></p>
  <p id="a1-hand" class="a1-hand" hidden></p>
  <button type="button" id="a1-evidence-tip" class="a1-evidence-tip" hidden></button>
  <p id="a1-vhs-tag" class="a1-vhs-tag" hidden></p>
  <p id="a1-escape-cue" class="a1-escape-cue" hidden>[D / Q] ВЫБЕЖАТЬ ИЗ ПЕРЕУЛКА</p>
  <p id="a1-glyph-label" class="a1-glyph-label" hidden></p>
  <p id="a1-cue" class="a1-cue" hidden><kbd>E</kbd> <span></span></p>
  <span id="a1-action-text" class="a1-sr" role="status"></span>
  <div id="a1-caption" class="a1-caption" hidden><p id="a1-caption-kicker"></p><p id="a1-caption-line"></p><button type="button" id="a1-sound-start" aria-label="Включить звук, не пропуская пролог">◖)) Звук</button><button type="button" id="a1-caption-next">Пропустить · Enter</button></div>
  <section id="a1-dialog" class="a1-dialog" hidden aria-label="Реплика">
   <canvas id="a1-portrait" width="128" height="112" aria-hidden="true" hidden></canvas>
   <div class="a1-dialog-text"><p id="a1-speaker"></p><p id="a1-line" aria-hidden="true"></p><p id="a1-voice" class="a1-sr" aria-live="polite"></p><button type="button" id="a1-next" aria-label="Следующая реплика">▼</button><div id="a1-choices"></div></div>
  </section>
  <div class="a1-touch" id="a1-touch" hidden>
   <div><button data-job="left" aria-label="Влево">◀</button><button data-job="right" aria-label="Вправо">▶</button><button data-job="crouch" aria-label="Присесть">▼</button></div>
   <div><button data-job="jump" aria-label="Прыжок">↑</button><button data-job="dash" aria-label="Подкат (Q)" title="Подкат · Q">⇥<small>Q</small></button><button data-job="attack" aria-label="Действие имплантом">J</button><button data-job="throw" aria-label="Бросить предмет (F)" title="Бросить · F">↗<small>F</small></button><button data-job="chrono" aria-label="Хроно: удерживать (Space)" title="Хроно · удерживай Space или ПКМ">◷<small>Space</small></button><button data-job="interact" aria-label="Взаимодействие">E</button></div>
  </div>
 </div>
 <section id="a1-paper" class="a1-paper" hidden role="dialog" aria-modal="true" aria-labelledby="a1-paper-title">
  <div class="a1-paper-top"><span>АРХИВ / ДЕЛО № 04-16</span><button id="a1-paper-close" type="button" aria-label="Закрыть дело">×</button></div>
  <h1 id="a1-paper-title"></h1><div id="a1-paper-content"></div><div id="a1-paper-buttons"></div>
 </section>`);
 const nodes=new Map([...game.querySelectorAll<HTMLElement>('[id^="a1-"]')].map(node=>[node.id.slice(3),node]));
 const el=<T extends HTMLElement=HTMLElement>(id:string)=>nodes.get(id) as T;
 const setText=(node:HTMLElement,value:string)=>{if(node.textContent!==value)node.textContent=value};
 const setHidden=(node:HTMLElement,value:boolean)=>{if(node.hidden!==value)node.hidden=value};
 const chargeBar=el('charge').querySelector('progress')!,cueText=el('cue').querySelector('span')!,cueKey=el('cue').querySelector('kbd')!;
 const compactFrame=matchMedia('(max-width:480px), (max-height:285px)');
 const c=el<HTMLCanvasElement>('screen').getContext('2d',{alpha:false})!,pc=el<HTMLCanvasElement>('portrait').getContext('2d')!;
 c.imageSmoothingEnabled=pc.imageSmoothingEnabled=false;
 let chapter:Chapter='prologue',tick=0,age=0,elapsed=0,beat=0;
 let chip:Chip='quiet',news=false,pack=false,ada=false,honesty=0,truth=false,combat:CombatState|null=null;
 let x:number=ACT1_STREET.start,y:number=ACT1_STREET.floor,vy=0,facing:1|-1=1,ground=true,moveTicks=0,jumpWas=false,streetBuffer=0,coyote=0;
 let current:readonly Line[]=[],lineAt=0,choices:Choice[]=[],complete:(()=>void)|null=null,dialogueKey='',cutKey='',cutAt=0,lastAudioCut='',cutLetterbox=false,previousLetterbox=false;
 let glassesOff=false,adaRoute:Checkpoint['adaRoute']=null,archive:ArchiveEntry|null=null;
 let lineStart=0,instant=false,readableAt=-1,kioskAt=-1,irisAt=-500,voicePrinted=0,voiceAt=-500;
 let kioskExitAt=-1000,kioskExitVoice:"marat"|"ada"="ada",newsAt=-1000,familyAt=-1000;
 let thoughtUntil=-1,bagBendUntil=-1,streetDash=0,streetDashLock=0,markUntil=-1,lastRetry=-1;
 const lineState=()=>current[lineAt]?story.readDialogueBeat(current[lineAt],(tick-lineStart)*dt,instant||reduced||chapter==='rewind'):{text:'',complete:true,glitch:false,slow:false};
 const expired=(o:Choice)=>o.tone==='red'&&readableAt>=0&&(tick-readableAt)*dt>=story.interruptWindowMs;
 function resetLine(){lineStart=tick;instant=false;readableAt=-1;dialogueKey='';voicePrinted=0;voiceAt=-500;evidenceFocused=false;clearSpliceClip()}
 function applyPosture(action?:string){
  if(!action)return;
  if(action==='head_down'||action==='rub_temple')maratPosture='hunched';
  else if(action==='lean_forward'||action==='slam_table')maratPosture='tense';
  else if(action==='look_away')maratPosture='turned';
  if(action==='write_note'||action==='look_at_folder'||action==='flip_page')doctorPosture='writing';
  else if(action==='adjust_glasses'||action==='remove_glasses')doctorPosture='leaning';
  else if(action==='lean_back')doctorPosture='neutral';
 }
 function sessionStageOf():SessionStage{
  if(chapter==='review'||chapter==='protocol')return 3;
  if(chapter==='rewind')return 2;
  if(chapter==='implant'||(chapter==='intro'&&getActOneCutEvidence(current[lineAt])==='medical'))return 1;
  return 0;
 }
 function moodGradeOf(item:Line|undefined,action?:string):MoodGrade{
  if(tapeStopped())return 'stopped';
  if(action==='slam_table'||item?.mood==='angry'||(chapter==='review'&&statOf().kills>0))return 'crisis';
  if(action==='scanner_fault'||action==='remove_glasses'||(chapter==='review'&&statOf().hasLog))return 'tense';
  return 'cold';
 }
 function deskEvidenceOf():DeskEvidenceState{
  const s=statOf();
  return {
   medical:sessionStageOf()>=1,
   receipt:s.hasLog&&(chapter==='review'||chapter==='protocol'),
   charm:s.hasCharm&&(chapter==='review'||chapter==='protocol'),
   folderOpen:chapter==='review'||chapter==='implant'||(chapter==='intro'&&lineAt>=2),
  };
 }
 function captureReviewClip(sim:CombatState){
  if(!replayBase||replayLog.length<8)return;
  const tag:ReviewClip['tag']=sim.room===2?'gallery':sim.room===4?'distribution':sim.guards.some(g=>g.defeat==='kill')?'lethal':'clear';
  const label=tag==='gallery'?'▶ КАМЕРА К-04 · ГАЛЕРЕЯ':tag==='distribution'?'▶ КАМЕРА К-04 · РАСПРЕДЕЛИТЕЛЬ':tag==='lethal'?'▶ КАМЕРА К-04 · ПРИМЕНЕНИЕ СИЛЫ':'▶ КАМЕРА К-04 · УЗЕЛ ТЕПЛО';
  const clip:ReviewClip={tag,label,base:sameJSON(replayBase),log:replayLog.slice()};
  reviewClips=[...reviewClips.filter(c=>c.tag!==tag),clip];
 }
 function startSpliceClip(clip:ReviewClip){
  const sim=rehydrateCombat(sameJSON(clip.base));
  const skip=Math.max(0,clip.log.length-130);
  for(let k=0;k<skip;k++){
   if(sim.status!=='playing')break;
   stepCombat(sim,clip.log[k]);
  }
  spliceSim=sim;spliceInputs=clip.log;spliceAt=skip;spliceLabel=clip.label;spliceEndTick=tick+130;
  resetActOneAftermath(aftermath);resetActOneExposure(exposure);Object.assign(view,createCombatView());
  sound.play('tape-splice');
 }
 function clearSpliceClip(){
  if(!spliceSim)return;
  spliceSim=null;spliceInputs=[];spliceAt=0;spliceLabel='';spliceEndTick=0;
  sound.play('tape-splice');
 }
 function maybeTriggerReviewSplice(item:Line|undefined){
  if(chapter!=='review'||reduced||!item||!reviewClips.length)return;
  const txt=item.text;
  let want:ReviewClip['tag']|null=null;
  if(/галере/iu.test(txt))want='gallery';
  else if(/распределител/iu.test(txt))want='distribution';
  else if(statOf().kills>0&&/оружи|убит|выстрел|казн|тело|лёг/iu.test(txt))want='lethal';
  else if(lineAt===2)want='clear';
  if(!want||playedSplices.has(want))return;
  const clip=reviewClips.find(c=>c.tag===want)??(want==='clear'?reviewClips.at(-1):undefined);
  if(!clip)return;
  playedSplices.add(want);
  startSpliceClip(clip);
 }
 function thought(kicker:string,text:string,ticks=280){el('thought').classList.remove('a1-broadcast');setText(el('thought-kicker'),kicker);setText(el('thought-text'),text);thoughtUntil=tick+ticks}
 function mark(text:string){el('mark').dataset.chip=chip;setText(el('mark'),text);markUntil=tick+83}
 
 let lock=false, notice='',noticeUntil=0,fxEvent='',fxAt=-1000,muted=false,volume=.82,reduced=reduceQuery.matches;
 let memorySubject:'charm'|'backpack'='charm';
 let previous=performance.now(),acc=0;
 let lastShot='wide_room',prevCutShot='',shotChanged=false,cutSeq=0,evidenceFocused=false;
 let maratPosture:MaratPosture='neutral',doctorPosture:DoctorPosture='neutral';
 let kioskCamX=0,keycardSlideAt=-1000;
 let escapeHeroX=ACT1_STREET.door-(ACT1_STREET.width-W)+4,escapeHeroFacing:1|-1=1,escapeHeroMotion=0,escapeDash=0;
 type ReviewClip={tag:'gallery'|'distribution'|'lethal'|'clear';label:string;base:CombatState;log:Partial<CombatInput>[]};
 let reviewClips:ReviewClip[]=[];
 let spliceSim:CombatState|null=null,spliceInputs:Partial<CombatInput>[]=[],spliceAt=0,spliceLabel='',spliceEndTick=0;
 const playedSplices=new Set<string>();
 let rewindSnap:CombatState|null=null;
 const exposure=createActOneExposure(),view=createCombatView();let lastGlyph:KeyTarget|null=null;
 let replayBase:CombatState|null=null,replayLog:Partial<CombatInput>[]=[],replayState:CombatState|null=null,replayAt=0;
 let chronoAt=-10000,chronoX=0,chronoY=0;
 const sound=new ActOneAudio(),aftermath=createActOneAftermath();let lastChrono=false,chronoBlend=0,lastAmbience='',lastAmbienceTick=-10,idleSince=0,waterAt=-500,streetDir=0;
 let streetGait=0,streetCreep=0,streetBrake=-100,streetLand=-100,streetRunning=false;
 
 const sources=new Map<string|number,Job>(),queued=new Set<Job>();
 // Held aliases remain independent (e.g. D + Right or touch + keyboard).
 // The mouse chooses a point; J deliberately disregards a parked mouse.
 let aimPoint:AimPoint|null=null,pointerLead=false,aimFromPoint=false,mouseReticle=false,swallowRetryMouse=false;
 const aimKeys=new Set<string|number>(),pendingAimKeys=new Set<string|number>();
 const audit=query.has('test')?[] as {type:string;x:number;y:number;id?:string;kind?:string;room:number;at:number;chrono:boolean}[]:null;
 function setActionLead(j:Job,fromPoint:boolean){
  if(j==='attack'||j==='throw')aimFromPoint=fromPoint;
  if(j==='attack')pointerLead=fromPoint;
 }
 const heldUp=()=>aimKeys.size>0||pendingAimKeys.size>0;
 getPreference();sound.setMuted(muted);sound.setVolume(volume);
 function getPreference(){try{muted=localStorage.getItem(PREF+':mute')==='1';const v=localStorage.getItem(PREF+':volume');if(v!==null)volume=clamp(safe(Number(v),.82),0,1);reduced=reduceQuery.matches||localStorage.getItem(PREF+':reduce')==='1'}catch{}}
 reduceQuery.addEventListener('change',getPreference);
 function kioskFaces(options:Parameters<typeof paintFilterConversation>[1]){
  c.save();if(compactFrame.matches)c.translate(0,-28);paintFilterConversation(c,options);c.restore();
 }
 const HELD=()=>Object.fromEntries([...sources.values(),...queued].map(j=>[j,true])) as Partial<CombatInput>;
 function clear(){sources.clear();queued.clear();aimKeys.clear();pendingAimKeys.clear();aimPoint=null;aimFromPoint=pointerLead=mouseReticle=false;jumpWas=false;acc=0}
 function focus(){game.focus({preventScroll:true})}
 function patch(v:Checkpoint){
  chip=v.chip;x=clamp(safe(v.streetX,ACT1_STREET.start),12,ACT1_STREET.width-12);news=v.news===true;pack=v.pack===true;ada=v.ada===true;adaRoute=v.adaRoute;honesty=clamp(safe(v.honesty,0),0,5);truth=v.truth===true;
  combat=v.combat?rehydrateCombat(v.combat):null;elapsed=clamp(safe(v.elapsed,0),0,8640000);chapter=v.chapter;y=ACT1_STREET.floor;
 }
 try{archive=readArchiveEntry(localStorage.getItem(PREF));if(!query.has('fresh')){const v=readFilterCheckpoint(localStorage.getItem(KEY));if(v)patch(v)}}catch{}
 // The fresh marker is a one-shot launch command. Leaving it in the address
 // bar made ordinary F5 ignore newly committed checkpoints.
 if(query.has('fresh'))try{const clean=new URL(location.href);clean.searchParams.delete('fresh');history.replaceState(history.state,'',clean.href)}catch{}

 function store(where:Checkpoint['chapter']){
  const data:Checkpoint={v:2,caseId:FILTER_CASE_ID,chip,chapter:where,streetX:x,news,pack,ada,adaRoute,honesty,truth,combat:combat?sameJSON(combat):null,elapsed};
  try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}
 }
 function jumpTo(next:Chapter){chapter=next;age=0;clear();idleSince=tick;resetLine();clearSpliceClip();if(next==='door'||next==='escape'){noticeUntil=0;}if(next==='escape'){escapeHeroX=ACT1_STREET.door-(ACT1_STREET.width-W)+4;escapeHeroFacing=1;escapeHeroMotion=0;escapeDash=0;}dialogueKey='';if(next!=='protocol'&&!lock)focus()}
 function message(text:string,frames=220){notice=text;noticeUntil=tick+frames}
 function effect(tag:string){fxEvent=tag;fxAt=tick;const actual=tag==='door'?'rec':tag; sound.setMuted(muted);if(isActOneFxCue(actual))sound.play(actual);}
 function show(lines:readonly Line[],end:()=>void,kind:Chapter='talk'){
  current=lines;lineAt=0;choices=[];complete=end;dialogueKey='';jumpTo(kind);
  if(!lines.length){complete=null;end()}
 }
 function ask(prompt:Line,list:Choice[],kind:Chapter='talk'){
  current=[prompt];lineAt=0;choices=list;complete=null;dialogueKey='';jumpTo(kind);
 }
 function advance(){
  if(lock)return;
  if(chapter==='replay'){exitReplay();return}
  if(chapter==='door'){if(age>=18)roomStart();return}
  if(chapter==='rewind'){const minSkip=combat&&combat.slips>2?4:DEEP.rewindSkipFrames;if(age>=minSkip)finishRewind();return}
  if(chapter==='prologue'){startIntro();return}
  if(current[lineAt]&&!lineState().complete){instant=true;return}
  if(choices.length)return;
  if(chapter==='escape'){if(age>=150)startReview();return}
  if(!current.length||!['intro','talk','rewind','review'].includes(chapter))return;
  if(current[lineAt]?.direction==='turn-off-recorder'&&(tick-lineStart)*dt<(reduced?20:460))return;
  if(getActOneCutDirection(current[lineAt],lineAt).action==='remove_glasses')glassesOff=true;
  if(lineAt+1<current.length){lineAt++;resetLine();return}
  const f=complete;complete=null;current=[];f?.();
 }
 function choose(id:string){
  if(lock)return;const opt=choices.find(a=>a.id===id);if(!opt||expired(opt))return;
  // Katana ZERO mid-sentence red interrupt: cutting the speaker off fires tape-brake audio & hiss!
  if(opt.tone==='red'){sound.play('interrupt-cut');effect('hiss')}
  choices=[];current=[];opt.pick();
 }
 function tapeStopped(){return chapter==='protocol'||current[lineAt]?.direction==='turn-off-recorder'&&(reduced||(tick-cutAt)*dt>=420)}
 function startIntro(){
  irisAt=tick;show(story.introLines.slice(0,-1),()=>ask(story.introLines.at(-1)!,story.interruptChoices.map(o=>({id:o.id,label:o.label,tone:o.tone,pick:()=>answer(o.id)})),'interrupt'),'intro');
 }
 function answer(id:string){
  show([...story.interruptLines(id==='mine'||id==='notMine'?id:'silence'),...story.medicalLead],()=>{jumpTo('implant');openPaper(true)},'intro');
 }
 function returnStreet(){if(kioskAt>=0){kioskExitAt=tick;kioskExitVoice=current[lineAt]?.speaker==='Марат'?'marat':'ada'}current=[];choices=[];kioskAt=-1;jumpTo('street');store('street')}
 const seeStreet=()=>{lock=false;el('paper').hidden=true;el('dossier').setAttribute('aria-expanded','false');returnStreet();mark(chip==='quiet'?'✓ ТИХИЙ ШАГ / МЕДКАРТА':'✓ БЕРСЕРК-М2 / МЕДКАРТА');sound.play('paper');effect('rewind')};
 function talkAda(){
  kioskAt=tick;kioskCamX=clamp(x-150,0,ACT1_STREET.width-W);keycardSlideAt=-1000;thoughtUntil=-1;moveTicks=0;
  if(ada){show(story.adaAftermath(adaRoute),returnStreet);return}
  show(story.interactionLines.ada.slice(0,-1),()=>ask(story.interactionLines.ada.at(-1)!,story.adaOptions.map(o=>({id:o.id,label:o.label,tone:o.tone,pick:()=>adaReply(o.id)}))));
 }
 function adaReply(id:string){
  const branch=id==='pressure'||id==='family'?id:'promise';
  const outcome=story.adaOutcome(branch);
  if(!ada)honesty+=outcome.honesty;
  if(outcome.glitch){familyAt=tick;sound.play('ptsd-flash')}
  ada=outcome.keyCard;adaRoute=branch;keycardSlideAt=tick;sound.play('latch');
  show([...story.adaLines(branch),...(branch==='family'?story.interactionLines.familyEcho:[])],()=>{sound.play('latch');message('Ключ-карта у Марата. Служебный вход справа.');returnStreet()});
 }
 function finishRewind(){
  if(chapter!=='rewind'||!combat)return;
  const silent=combat.slips>2;
  current=[];sound.stopRewind();retryCombat(combat);roomStart();
  if(!silent){const [q,r]=story.retryLines(lastRetry);thought(q.text,r.text,220);}
 }
 function startTapeReplay(){
  if(!combat||!replayBase||replayLog.length<5)return;
  replayState=rehydrateCombat(sameJSON(replayBase));replayAt=0;
  resetActOneAftermath(aftermath);resetActOneExposure(exposure);
  Object.assign(view,createCombatView());effect('rec');jumpTo('replay');
 }
 function exitReplay(){
  if(chapter!=='replay')return;
  replayState=null;replayAt=0;resetActOneExposure(exposure);Object.assign(view,createCombatView());
  jumpTo('heat');
 }
 function roomStart(){
  resetActOneAftermath(aftermath);resetActOneExposure(exposure);chronoAt=-10000;chronoBlend=0;
  if(fxEvent==='rewind')fxEvent='';
  replayBase=combat?sameJSON(combat):null;replayLog=[];replayState=null;replayAt=0;
  jumpTo('heat');Object.assign(view,createCombatView());lastGlyph=null;sound.resetCombo();store('heat');if(combat)message(COMBAT_ROOMS[combat.room].name,80);
 }
 type Hot={x:number;y:number;label:string;go:()=>void;alpha?:number};
 function streetHot():Hot|null{
  if(!ground)return null;
  const targets:Hot[]=[
   {x:ACT1_STREET.terminal,y:145,label:news?'Снова прочесть сводку':'Прочесть сводку',go:()=>{news=true;const [ad,reply]=story.interactionLines.news;thought(ad.text,reply.text,510);newsAt=tick;el('thought').classList.add('a1-broadcast');store('street')}},
   {x:ACT1_STREET.bag,y:164,label:pack?'Осмотреть рюкзак снова':'Осмотреть армейский рюкзак',go:()=>{pack=true;bagBendUntil=tick+39;thought('Марат / про себя',story.interactionLines.pack[0].text);store('street')}},
   {x:ACT1_STREET.ada,y:145,label:ada?'Поговорить с Адой':'Поговорить с Адой',go:talkAda},
   {x:ACT1_STREET.door,y:135,label:ada?'Открыть служебный вход':'Нужна ключ-карта Ады',go:()=>{if(ada){combat=createCombat(chip,!(query.has('test')&&query.get('route')==='legacy'));store('heat');jumpTo('door')}else message('Ада у киоска может открыть узел «Тепло».')}},
  ];
  return targets.find(t=>Math.abs(t.x-x)<28)??null;
 }
 function startReview(){
  if(!combat)return;effect('rec');playedSplices.clear();
  const stat=statOf(),route=(sector:4|5)=>combat?.cleared.find(r=>r.routeSector===sector)?.routeAccess??null;
  show([...story.legalReview(stat),...story.routeReview(route(4),route(5))],()=>{
   if(!stat.hasCharm){finishReview([]);return}
   ask(story.familyQuestion[0],story.familyOptions.map(o=>({id:o.id,label:o.label,pick:()=>{
    if(o.truth&&!truth)honesty++;truth=o.truth;finishReview(story.familyReview(statOf(),truth).slice(1));
   }})),'review');
  },'review');
 }
 function finishReview(lines:readonly Line[]){
  const last=story.finalReview(statOf(),truth).at(-1)!;
  show([...lines,last],()=>{jumpTo('protocol');store('protocol');openPaper(false)},'review')
 }
 function statOf(){
  const t=combat?combatTotals(combat):{kills:0,knockouts:0,slips:0,evidence:false,charm:false};
  return {kills:t.kills,stuns:t.knockouts,retries:t.slips,hasLog:t.evidence,hasCharm:t.charm,honesty};
 }
 function button(label:string,callback:()=>void,parent:HTMLElement,id?:string){
  const b=document.createElement('button');b.type='button';b.textContent=label;if(id)b.id=id;b.onclick=callback;parent.append(b);return b;
 }
 function ptext(parent:HTMLElement,label:string,cls=''){const p=document.createElement('p');p.textContent=label;if(cls)p.className=cls;parent.append(p)}
 function goArchive(old=false){
  const next=new URL(location.href);next.search='?act=2&from=tape1';next.searchParams.set('chip',old&&archive?archive.chip:chip);
  if(old?archive?.witnessed:ada)next.searchParams.set('witness','1');
  // Act II's old thermal evidence and the new custody document are distinct.
  if(old&&archive?.hadOldLog)next.searchParams.set('log','1');
  location.href=next.href;
 }
 function showArchive(p:HTMLElement){
  if(!archive)return;
  const a=archive,details=document.createElement('details'),title=document.createElement('summary');
  title.textContent='Архив: прежняя кассета (сохранена отдельно)';details.append(title);
  ptext(details,'Старая запись не изменена. Её находки не являются уликами дела 04-16.');
  if(a.completed)button('Старый протокол → архивный Акт II',()=>goArchive(true),details);
  if(!a.completed)button(a.chapter==='street'?'Перенести на улицу':'Вернуться ко входу: '+COMBAT_ROOMS[a.room].name,()=>{
   details.replaceChildren();ptext(details,'Начать «Фильтр» с этой точки, заменив текущую точку «Фильтра»? Находки прежнего дела не переносятся.');
   button('Да, продолжить отсюда',()=>{const next=replayArchiveEntrance(a);patch(next);current=[];choices=[];complete=null;kioskAt=-1;el('paper').hidden=true;el('dossier').setAttribute('aria-expanded','false');lock=false;next.chapter==='heat'?roomStart():returnStreet()},details);
   button('Отмена',()=>openPaper(),details);
  },details);
  p.append(details);
 }
 function openPaper(required=false){
  clear();lock=true;el('dossier').setAttribute('aria-expanded','true');el('paper').hidden=false;el('paper-close').hidden=required||chapter==='protocol';
  const b=el('paper-buttons'),p=el('paper-content');b.replaceChildren();p.replaceChildren();
  const final=chapter==='protocol';el('paper').classList.toggle('is-protocol',final);el('paper').classList.toggle('is-implant',required&&!final);el('paper-title').textContent=final?'Протокол сеанса №1':required?'Медкарта · стартовый имплант':'Папка дела · Кассета I';
  const stat=statOf();
  if(final){
   const result=story.protocol(stat,truth);
   ptext(p,result.stamp,'a1-stamp a1-stamp-'+result.tone);
   ptext(p,`Убито: ${stat.kills} • Оглушено: ${stat.stuns} • Проговорок: ${stat.retries}`);
   ptext(p,'Документы: '+(stat.hasLog?chapterClue:'нет'));ptext(p,'Личные находки: '+(stat.hasCharm?story.storyMarkers.charm.title:'нет'));
   ptext(p,result.note,'a1-handwritten');
   button(story.protocolActions[0].label,()=>{try{localStorage.removeItem(KEY)}catch{};const url=new URL(location.href);url.search='?fresh';if(query.has('test'))url.searchParams.set('test','expanded');location.href=url.href;},b,'a1-replay');
   button(story.protocolActions[1].label,()=>{},b,'a1-next-tape').disabled=true;
   const archiveButton=button('Архивный прототип · Акт II',()=>goArchive(),b,'a1-act-two');archiveButton.className='a1-archive-link';
  }else{
   if(!required){
    ptext(p,stat.hasLog?chapterClue+' · '+story.storyMarkers.log.record:'Документы: нет.');
    if(stat.hasCharm)ptext(p,'Личная вещь: '+story.storyMarkers.charm.title+'.');
    if(combat?.filterSeen)ptext(p,story.storyMarkers.filter.record);
    if(ada)ptext(p,'Служебная ключ-карта: у Марата.');
    if(lastRetry>=0){const [q,r]=story.retryLines(lastRetry);ptext(p,'На предыдущей перемотке: «'+q.text+'» / «'+r.text+'»','a1-handwritten')}
    if(archive)showArchive(p);
   }
   if(!required&&['street','heat','door','escape','memory','rewind'].includes(chapter))ptext(p,`Активный имплант: ${chip==='quiet'?'Тихий шаг':'Берсерк-М2'}`);
   if(required||chapter==='street'){
    for(const card of story.implantCards)button(card.label+' · '+card.badge,()=>{
     chip=card.id==='force'?'force':'quiet';if(required)seeStreet();else{store('street');openPaper()}
    },b,'a1-chip-'+card.id);
   }
   if(required)for(const card of story.implantCards)ptext(p,card.detail);
   if(!required){
    button(muted?'Включить звук':'Без звука',()=>{muted=!muted;sound.setMuted(muted);try{localStorage.setItem(PREF+':mute',muted?'1':'0')}catch{}openPaper()},b);
    button(reduced?'Обычные эффекты':'Меньше движения',()=>{reduced=!reduced;try{localStorage.setItem(PREF+':reduce',reduced?'1':'0')}catch{}openPaper()},b);
    const label=document.createElement('label');label.textContent='Громкость ';
    const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='1';slider.step='.05';slider.value=String(volume);
    slider.setAttribute('aria-label','Громкость');slider.oninput=()=>{volume=Number(slider.value);sound.setVolume(volume);try{localStorage.setItem(PREF+':volume',String(volume))}catch{}};
    label.append(slider);p.append(label);
    if(combat&&chapter==='heat'){
     const guide=document.createElement('details');
     const title=document.createElement('summary');title.textContent='Памятка: узел «Тепло»';guide.append(title);
     ptext(guide,'ЛКМ — выпад к курсору (с оружием — выстрел). J — по направлению WASD или стрелок. Попал или отбил импульс — цепь +28% Хроно и сброс подката.');
     ptext(guide,'Shift — бег (спринт). Space / ПКМ — Хроно ×¼ + ускорение Марата. W / ↑ — прыжок. Q — подкат. R — мгновенный рестарт. V — повтор 1×.');
     ptext(guide,'Пустой ствол на ЛКМ/J автоматически летит во врага. Огнестрел всегда летален; оружие и предметы переносятся между комнатами.');
     ptext(guide,'E — открыть дверь, проверить терминал, поднять предмет, добить или выйти. F — бросить. Дверь выбивается ударом/подкатом.');
     p.append(guide);
    }
    if(combat&&chapter==='heat')button('Начать комнату заново',()=>{
     const board=el('paper-buttons');board.replaceChildren();
     ptext(board,'Только текущая попытка будет сброшена.');
     button('Да, начать комнату заново',()=>{if(combat){retryCombat(combat);closePaper();roomStart()}},board);
     button('Отмена',()=>openPaper(),board);
    },b);
    if(['street','heat'].includes(chapter))button('Новая кассета I (6 комнат)',()=>{
     b.replaceChildren();ptext(b,'Текущая точка «Фильтра» будет заменена новым прохождением. Архив прежней кассеты останется.');
     button('Да, начать новую кассету',()=>{try{localStorage.removeItem(KEY)}catch{};const url=new URL(location.href);url.search='?fresh';if(query.has('test'))url.searchParams.set('test','expanded');location.href=url.href},b);
     button('Отмена',()=>openPaper(),b);
    },b);
    button('Классическая версия',()=>{const url=new URL(location.href);url.search='?legacy';location.href=url.href},b);
   }
  }
  (b.querySelector('button')??el('paper-close')).focus();
 }
 function closePaper(){
  if(chapter==='implant'||chapter==='protocol')return;
  lock=false;el('paper').hidden=true;el('dossier').setAttribute('aria-expanded','false');clear();focus();
 }
 el('dossier').onclick=()=>openPaper(chapter==='implant');
 el('paper-close').onclick=closePaper;
 el('next').onclick=advance;
 el('caption-next').onclick=advance;
 el('evidence-tip').onclick=()=>{
  if(lock||lastShot!=='insert_evidence')return;
  evidenceFocused=!evidenceFocused;sound.play(evidenceFocused?'pen-click':'paper');focus();
 };
 el('sound-start').onclick=()=>{muted=false;sound.setMuted(false);sound.unlock();sound.play(age<69?'latch':'hiss');el('sound-start').dataset.armed='yes';el('sound-start').hidden=true;focus()};
 if((chapter as Chapter)==='protocol')openPaper();

 const keyDown=(e:KeyboardEvent)=>{
  void sound.unlock();
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const target=e.target as HTMLElement|null;
  if(e.code==='Escape'){e.preventDefault();if(lock)closePaper();else openPaper(chapter==='implant');return}
  if(e.code==='Tab'&&!lock){e.preventDefault();if(!e.repeat)openPaper(chapter==='implant');return}
  if(lock){
   if(e.code==='Tab'){
    const focusables=[...el('paper').querySelectorAll<HTMLElement>('button:not([hidden]):not(:disabled),summary,input')].filter(n=>n.getClientRects().length);
    const i=focusables.indexOf(document.activeElement as HTMLElement);
    if(focusables.length&&(e.shiftKey?i<=0:i===focusables.length-1)){e.preventDefault();focusables[e.shiftKey?focusables.length-1:0].focus()}
   }
   if(chapter==='implant'&&(e.code==='Digit1'||e.code==='Digit2')&&!e.repeat){e.preventDefault();chip=e.code==='Digit2'?'force':'quiet';seeStreet()}
   return;
  }
  if(choices.length){
   if(['Enter','Space'].includes(e.code)&&!target?.closest('button')){e.preventDefault();if(!e.repeat)instant=true;return}
   if(e.code==='ArrowUp'||e.code==='ArrowDown'){
    e.preventDefault();const nodes=[...el('choices').querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const at=nodes.indexOf(document.activeElement as HTMLButtonElement),step=e.code==='ArrowDown'?1:-1;
    nodes[at<0?(step>0?0:nodes.length-1):(at+step+nodes.length)%nodes.length]?.focus();
    return;
   }
   if(/^Digit[123]$/.test(e.code)&&!e.repeat){e.preventDefault();const n=Number(e.code.slice(-1))-1;if(choices[n])choose(choices[n].id)}
   return;
  }
  if(chapter==='replay'){e.preventDefault();if(!e.repeat)exitReplay();return}
  if(e.code==='KeyR'&&!e.repeat&&combat&&(chapter==='heat'||chapter==='rewind')){
   e.preventDefault();sound.stopRewind();effect('rewind');retryCombat(combat);roomStart();return;
  }
  if(e.code==='KeyV'&&!e.repeat&&combat&&chapter==='heat'&&remainingThreats(combat)===0&&replayLog.length>5){
   e.preventDefault();startTapeReplay();return;
  }
  if(e.code==='KeyF'&&!e.repeat&&!lock&&lastShot==='insert_evidence'&&['intro','interrupt','review'].includes(chapter)){
   e.preventDefault();evidenceFocused=!evidenceFocused;sound.play(evidenceFocused?'pen-click':'paper');return;
  }
  if(['prologue','intro','talk','door','escape','review','rewind'].includes(chapter)&&['Enter','Space','KeyE'].includes(e.code)&&!target?.closest('button')){
   e.preventDefault();if(!e.repeat)advance();return;
  }
  const j=keymap[e.code];
  if(j&&(chapter==='heat'||chapter==='street'||chapter==='escape')){
   e.preventDefault();
   if(e.repeat&&!sources.has(e.code))return;
   if(!e.repeat&&!sources.has(e.code)){
    queued.add(j);setActionLead(j,j==='throw'&&pointerLead);
    if(e.code==='KeyW'||e.code==='ArrowUp'){aimKeys.add(e.code);pendingAimKeys.add(e.code)}
   }
   sources.set(e.code,j);
  }
 };
 addEventListener('keydown',keyDown);
 addEventListener('keyup',e=>{sources.delete(e.code);aimKeys.delete(e.code)});
 addEventListener('blur',()=>{clear();swallowRetryMouse=false});
 document.addEventListener('visibilitychange',()=>{clear();previous=performance.now()});
 const rememberPoint=(e:PointerEvent)=>{
  const at=pointOnFrame(e.clientX,e.clientY,c.canvas.getBoundingClientRect());
  if(at){aimPoint=at;pointerLead=true;mouseReticle=e.pointerType==='mouse'}
 };
 game.addEventListener('pointermove',e=>{
  if(chapter==='heat'&&!lock&&e.pointerType==='mouse'&&!(e.target as Element).closest('button'))rememberPoint(e);
 });
 game.addEventListener('pointerleave',()=>{mouseReticle=false});
 game.addEventListener('pointerdown',e=>{
  void sound.unlock();
  if(lock||(e.target as Element).closest('button'))return;
  if(chapter==='rewind'&&e.button===0){e.preventDefault();swallowRetryMouse=e.pointerType==='mouse';advance();return}
  if(chapter==='heat'&&(e.button===0||e.button===2)){
   if(e.pointerType==='mouse')return; // native mouse events below account for overlapping buttons
   e.preventDefault(); // a tap must not also synthesize a second compatibility mouse attack
   const j=e.button===0?'attack':'chrono';
   rememberPoint(e);setActionLead(j,true);sources.set('world:'+e.pointerId+':'+e.button,j);queued.add(j);focus();
  }else if(e.button===0){advance()}
 });
 // Pointer Events report only the first down and final up when two mouse
 // buttons overlap. Native mouse events carry each edge: RMB can stay held
 // while the player repeatedly uses LMB to parry in Chrono.
 game.addEventListener('mousedown',e=>{
  if(swallowRetryMouse||chapter!=='heat'||lock||e.button!==0&&e.button!==2||(e.target as Element).closest('button'))return;
  const j=e.button===0?'attack':'chrono';
  const at=pointOnFrame(e.clientX,e.clientY,c.canvas.getBoundingClientRect());
  if(at){aimPoint=at;pointerLead=mouseReticle=true}
  setActionLead(j,true);sources.set('mouse'+e.button,j);queued.add(j);focus();
 });
 addEventListener('mouseup',e=>{
  if(e.button===0)swallowRetryMouse=false;
  sources.delete('mouse'+e.button);
  for(const k of sources.keys())if(typeof k==='string'&&k.startsWith('world:')&&k.endsWith(':'+e.button))sources.delete(k);
 });
 addEventListener('pointerup',e=>{sources.delete('world:'+e.pointerId+':'+e.button);if(e.pointerType==='mouse'&&e.buttons===0){sources.delete('mouse0');sources.delete('mouse2')}});
 addEventListener('pointercancel',e=>{
  if(e.pointerType==='mouse')swallowRetryMouse=false;
  sources.delete(e.pointerId);aimKeys.delete(e.pointerId);
  for(const k of sources.keys())if(typeof k==='string'&&k.startsWith('world:'+e.pointerId+':'))sources.delete(k);
  if(e.pointerType==='mouse'){sources.delete('mouse0');sources.delete('mouse2')}
 });
 game.addEventListener('contextmenu',e=>{if(chapter==='heat')e.preventDefault()});
 for(const b of game.querySelectorAll<HTMLButtonElement>('[data-job]')){
  b.onpointerdown=e=>{
   if(lock||!['street','heat'].includes(chapter))return;
   e.preventDefault();const j=b.dataset.job as Job;
   void sound.unlock();setActionLead(j,false);
   if(j==='jump'){aimKeys.add(e.pointerId);pendingAimKeys.add(e.pointerId)}
   b.setPointerCapture(e.pointerId);sources.set(e.pointerId,j);queued.add(j);
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{sources.delete(e.pointerId);aimKeys.delete(e.pointerId)};
 }
 function streetStep(i:Partial<CombatInput>){
  if(i.interact&&queued.has('interact')){streetHot()?.go();if(chapter!=='street')return}
  const dir=Number(!!i.right)-Number(!!i.left),wasGrounded=ground;
  if(streetDir!==dir){
   if(streetRunning&&ground){waterAt=tick;sound.play('splash');if(!dir)streetBrake=tick}
   streetDir=dir;moveTicks=0;streetRunning=false;
  }
  if(queued.has('dash')&&!streetDashLock&&ground){streetDash=9;streetDashLock=29;waterAt=tick;sound.play('dash')}
  if(streetDashLock>0)streetDashLock--;
  if(dir){facing=dir>0?1:-1;moveTicks++}else moveTicks=0;
  const priorX=x,sliding=streetDash>0,sprinting=!!i.sprint&&!i.crouch&&dir!==0;
  x=clamp(x+(sliding?facing*4.2:dir*(i.crouch?.8:sprinting?3.05:moveTicks<=4?1.36:2.12)),13,ACT1_STREET.width-13);
  if(x===priorX)moveTicks=0;
  if(streetDash>0)streetDash--;
  coyote=ground?5:Math.max(0,coyote-1);
  streetBuffer=i.jump&&!jumpWas?6:Math.max(0,streetBuffer-1);jumpWas=!!i.jump;
  if(coyote&&streetBuffer){vy=-5.6;ground=false;coyote=streetBuffer=0;}
  vy=Math.min(5,vy+.27);y+=vy;
  if(y>=ACT1_STREET.floor){y=ACT1_STREET.floor;vy=0;ground=true;if(!wasGrounded){streetLand=waterAt=tick;sound.play('splash')}}
  const running=ground&&!sliding&&!i.crouch&&moveTicks>4&&tick-streetLand>=3;
  streetCreep=ground&&!sliding&&i.crouch?streetCreep+Math.abs(x-priorX):0;
  if(running){
   const before=streetGait;
   streetGait=streetRunning?before+Math.abs(x-priorX):0;
   if(!streetRunning||Math.floor(before/STEP_DISTANCE)!==Math.floor(streetGait/STEP_DISTANCE)){
    sound.play('foot-asphalt');waterAt=tick;
   }
  }
  streetRunning=running;
 }
 function heatStep(i:Partial<CombatInput>){
  if(!combat)return;
  if(view.room!==combat.room)stepCombatView(view,combat,tick-1,null,reduced,[]);
  if(i.attack||i.throw||combat.player.weapon){
   const p=combat.player;
   const fromPointer=i.attack||i.throw?aimFromPoint:pointerLead&&mouseReticle;
   const aim=fromPointer&&aimPoint?aimAtPoint(worldPoint(aimPoint,view),0,p.x,p.y,p.crouched,p.facing,p.weapon&&!i.throw?(p.crouched?13:19):undefined):
    keyboardDirection(Number(!!i.right)-Number(!!i.left),Number(!!i.crouch)-Number(heldUp()),p.facing);
   Object.assign(i,aim);
  }
  if(replayLog.length<3600)replayLog.push({...i});
  const events=stepCombat(combat,i);
  stepCombatView(view,combat,tick,mouseReticle&&pointerLead?aimPoint:null,reduced,events);
  if(audit){for(const e of events){audit.push({...e,room:combat.room,at:tick,chrono:combat.chronoActive});if(audit.length>160)audit.shift()}}
  const room=COMBAT_ROOMS[combat.room];
  for(const cue of stepActOneAftermath(aftermath,{room:combat.room,floor:room.floor,clockMs:tick*dt,worldClockMs:combat.worldTime*dt,chip:combat.chip,events,reducedMotion:reduced,wallBounds:{left:0,right:room.width},platforms:room.platforms}))sound.play(cue);
  playActOneAftermathAudio(sound,events);
  const struck=events.some(e=>e.type==='hit');
  for(const e of events){
   switch(e.type){
    case 'dash':effect('dash');break;
    case 'panel':message('Питание снято. Дроны и камера отключены.');break;
    case 'stroke':if(!struck)effect(chip==='quiet'?'stun':'lethal');break;
    case 'hit':if(e.kind!=='plate'){fxEvent=chip==='quiet'?'stun':'lethal';fxAt=tick;sound.playCombo(fxEvent as 'stun'|'lethal',tick)}break;
    case 'parry':{
     fxEvent='deflect';fxAt=tick;
     sound.play('deflect',1+Math.min(5,combat.parryStreak??0)*.085);
     break;
    }
    case 'absolute-parry':{
     fxEvent='deflect';fxAt=tick;
     sound.play('absolute-parry');
     message('✦ АБСОЛЮТНЫЙ ПАРИР · 20 СЕК',130);
     break;
    }
    case 'route-node':{
     effect('evidence');const id=e.id as RouteNodeId;show(story.routeLines(id),()=>{jumpTo('heat');store('heat')});return;
    }
    case 'evidence':effect('evidence');show(story.interactionLines.log,()=>jumpTo('heat'));return;
    case 'filter':thought('Марат / армейский ящик',story.interactionLines.filter[0].text,260);break;
    case 'charm':memorySubject='charm';effect('memory');current=story.interactionLines.flashback;choices=[];lineAt=0;jumpTo('memory');return;
    case 'slip':{
     effect('rewind');
     rewindSnap=sameJSON(combat);
     lastRetry=Math.max(0,combat.slips-1);
     current=combat.slips<=2?[story.retryLines(lastRetry)[0]]:[];
     choices=[];lineAt=0;complete=null;jumpTo('rewind');return;
    }
    case 'exit':
     captureReviewClip(combat);
     if(advanceCombatRoom(combat)){
      jumpTo('escape');store('escape');
     }else{
      // Only held locomotion crosses an ordinary doorway. Rewind, dialogue
      // and attack/interact edges still disarm, so E cannot open two doors.
      const moving=[...sources].filter(([,job])=>job==='left'||job==='right');
      effect('door');roomStart();for(const [source,job] of moving)sources.set(source,job);
     }
     return;
    case 'clear':message('Проход свободен. Проверь помещение перед выходом.');break;
    case 'block':if(e.id==='door')message(combatExitHint(combat)||'Выход пока закрыт.');break;
   }
  }
 }
 function simulation(){
  if(lock)return;
  tick++;age++;elapsed++;
  for(const cue of filterSoundCues(chapter,age))sound.play(cue);
  if(current[lineAt]&&['intro','interrupt','talk','review'].includes(chapter)){
   const spoken=lineState().text;
   if(spoken.length>voicePrinted&&!instant&&!reduced&&tick-voiceAt>=6){
    const latest=spoken.slice(voicePrinted).match(/[а-яёa-z]/iu)?.[0];
    if(latest&&spoken.length<current[lineAt].text.length){sound.syllable(current[lineAt].speaker,latest,spoken.length);voiceAt=tick}
   }
   voicePrinted=spoken.length;
  }
  if(choices.some(o=>o.tone==='red')&&readableAt<0&&(lineState().complete||lineState().text.length>=Math.floor((current[lineAt]?.text.length??0)*.65)))readableAt=tick;
  const i=HELD();
  if(i.left||i.right||i.jump||i.attack||i.dash||!(combat&&chapter==='heat'?combat.player.grounded:ground))idleSince=tick;
  if(chapter==='prologue'){
   const beatLen=85;
   beat=Math.min(story.prologueCaptions.length-1,Math.floor(age/beatLen));
   if(age>=beatLen*story.prologueCaptions.length)startIntro();
  }else if(chapter==='street')streetStep(i);
  else if(chapter==='door'&&age>=115){roomStart();}
  else if(chapter==='heat')heatStep(i);
  else if(chapter==='review'&&spliceSim){
   const steps=spliceSim.chronoActive?4:1;
   for(let k=0;k<steps;k++){
    if(tick>=spliceEndTick||spliceAt>=spliceInputs.length||spliceSim.status!=='playing'){clearSpliceClip();break}
    const re=stepCombat(spliceSim,spliceInputs[spliceAt++]);
    stepCombatView(view,spliceSim,tick,null,reduced,re);
    const rr=COMBAT_ROOMS[spliceSim.room];
    stepActOneAftermath(aftermath,{room:spliceSim.room,floor:rr.floor,clockMs:tick*dt,worldClockMs:spliceSim.worldTime*dt,chip:spliceSim.chip,events:re,reducedMotion:reduced,wallBounds:{left:0,right:rr.width},platforms:rr.platforms});
   }
  }else if(chapter==='replay'&&replayState){
   const steps=replayState.chronoActive?4:1;
   for(let k=0;k<steps;k++){
    if(replayAt>=replayLog.length||replayState.status!=='playing'){exitReplay();break}
    const re=stepCombat(replayState,replayLog[replayAt++]);
    stepCombatView(view,replayState,tick,null,reduced,re);
    const rr=COMBAT_ROOMS[replayState.room];
    stepActOneAftermath(aftermath,{room:replayState.room,floor:rr.floor,clockMs:tick*dt,worldClockMs:replayState.worldTime*dt,chip:replayState.chip,events:re,reducedMotion:reduced,wallBounds:{left:0,right:rr.width},platforms:rr.platforms});
    playActOneAftermathAudio(sound,re);
   }
  }else if(chapter==='memory'&&age*dt>=story.sceneTimes.memoryFlashMs){current=[];jumpTo('heat');thought('Марат / личная вещь',story.interactionLines.charm[0].text,240)}
  else if(chapter==='rewind'&&age>=(combat&&combat.slips>2?DEEP.rewindFastFrames:DEEP.rewindFrames))finishRewind();
  else if(chapter==='escape'){
   if(age===180){fxEvent='blast';fxAt=tick}
   // Playable alley escape: player can sprint/dash right out of the blast zone, with gentle auto-walk fallback.
   const dir=Number(!!i.right)-Number(!!i.left);
   if(queued.has('dash')&&escapeDash<=0){escapeDash=10;sound.play('dash')}
   if(escapeDash>0)escapeDash--;
   if(dir!==0||escapeDash>0){
    if(dir!==0)escapeHeroFacing=dir>0?1:-1;
    const escSpeed=i.sprint?2.85:2.05;
    escapeHeroX=clamp(escapeHeroX+(escapeDash>0?escapeHeroFacing*3.6:dir*escSpeed),ACT1_STREET.door-(ACT1_STREET.width-W)-4,W-16);
    escapeHeroMotion++;
    if(escapeHeroMotion%(i.sprint?12:16)===1)sound.play('foot-asphalt');
   }else if(age>18&&age<110&&escapeHeroX<ACT1_STREET.door-(ACT1_STREET.width-W)+38){
    escapeHeroFacing=1;escapeHeroX+=.42;escapeHeroMotion++;
   }else escapeHeroMotion=0;
   if((age>=230&&escapeHeroX>=W-22)||age*dt>=story.sceneTimes.escapeMs)startReview();
  }
  const chrono=chapter==='heat'&&!!combat?.chronoActive;
  chronoBlend=clamp(chronoBlend+(chrono?.13:-.15),0,1);
  if(chrono!==lastChrono){
   if(chrono&&combat){chronoAt=tick;chronoX=combat.player.x;chronoY=combat.player.y-19}
   lastChrono=chrono;sound.setChrono(chrono);
  }
  queued.clear();pendingAimKeys.clear();
 }
 function model(footX:number,footY:number,dir:1|-1,motion:number,isGround:boolean,airY:number,dash=0,attack=0,crouch=false,armed=false){
  let pose:HeavyPose='idle',frame=0;
  if(dash>0){pose='dash';frame=dash%2}
  else if(attack>0){pose=attack>14?'windup':attack>=11?'strike':'recover';frame=attack%3}
  else if(!isGround){pose=airY<-.8?'rise':airY>.55?'fall':'apex';frame=(tick>>2)%2}
  else if(crouch){pose='anticipation';frame=0}
  else if(motion>20){pose='run';frame=Math.floor(motion/5)%8}
  else if(motion>0){pose='walk';frame=Math.floor(motion/4)%6}
  else if(!reduced&&(chapter==='door'&&age>58&&age<111||tick-idleSince>=300&&(tick-idleSince-300)%450<37))frame=3;
  const armAim=armed&&attack>0&&combat?{aimX:combat.player.attackX,aimY:combat.player.attackY}:{};
  const street=chapter==='street';
  let style:'base'|'start'|'creep'='base';
  if(street){
   if(!isGround)({pose,frame}=airFrame(airY));
   else if(dash>0){pose='dash';frame=dash>6?0:dash>4?1:dash>1?2:3}
   else if(tick-streetLand<3){pose='land';frame=Number(tick>streetLand)}
   else if(crouch){pose='anticipation';style='creep';frame=creepFrame(streetCreep)}
   else if(motion>4){pose='run';frame=runFrame(streetGait)}
   else if(motion>0){pose='walk';style='start';frame=motion-1}
   else if(tick-streetBrake<5){pose='brake';frame=Math.min(2,(tick-streetBrake)>>1)}
  }
  const params:Parameters<typeof drawHeavyMarat>[3]={pose,frame,age:tick,facing:dir,chip,armed,reduce:reduced,airborne:!isGround,deep:street,style,...armAim,...(chapter==='heat'&&combat?deepHeroPose(combat):{})};
  if(chapter==='street'||chapter==='escape'||(chapter==='talk'&&!combat))reflect(footX,footY,params);
  if(chapter==='heat'&&combat){
   const p=combat.player;
   const stroke=!p.attackParried&&(p.attackPhase==='startup'||p.attackPhase==='active');
   paintActOneGhosts(c,exposure,{x:p.x,y:p.y,cameraX:view.camera,tick,chrono:combat.chronoActive,slide:p.dashTicks>0,stroke:stroke?combat.chip:undefined,reducedMotion:reduced,
    paint:(scratch,px,py)=>drawHeavyMarat(scratch,px,py,params)});
  }
  drawHeavyMarat(c,footX,footY,params);
  if(chapter==='escape'&&age>=180){
   const warmth=actOneBlastWarmth((age-180)*dt,reduced);
   if(warmth>.01){
    rc.clearRect(0,0,62,44);drawHeavyMarat(rc,31,43,params);
    rc.save();rc.globalCompositeOperation='source-in';rc.fillStyle='#ed9d64';rc.fillRect(0,0,62,44);rc.restore();
    c.save();c.globalAlpha=.35*warmth;c.drawImage(mirror,Math.round(footX)-31,Math.round(footY)-43);c.restore();
   }
  }
  return params;
 }
 const mirror=document.createElement('canvas');mirror.width=62;mirror.height=44;
 const rc=mirror.getContext('2d')!;
 function reflect(footX:number,footY:number,params:Parameters<typeof drawHeavyMarat>[3]){
  if(footX<0||footX>W||footY<ACT1_STREET.floor-26)return;
  rc.clearRect(0,0,62,44);drawHeavyMarat(rc,31,43,params);
  c.save();c.imageSmoothingEnabled=false;c.globalAlpha=.22;
  const floor=ACT1_STREET.floor+2+Math.floor((ACT1_STREET.floor-footY)*.4);
  for(let a=0;a<14;a++){
   const dx=reduced?0:Math.round(Math.sin((tick/5+a)*.68)*1.6);
   c.globalAlpha=.24-a*.015;
   c.drawImage(mirror,0,42-a*2,62,1,Math.round(footX)-31+dx,floor+a,62,1);
  }
  c.restore();
 }
 function actors(camera:number){
  if(!combat)return;
  const room=COMBAT_ROOMS[combat.room];
  if(room.camera&&!combat.panel?.disabled){
   const q=room.camera;
   const beam=cameraFocusX(combat)-camera;
   if(!reduced){c.save();c.globalAlpha=.22;c.fillStyle='#8c5455';c.beginPath();c.moveTo(q.x-camera,q.y);c.lineTo(beam-q.range,room.floor);c.lineTo(beam+q.range,room.floor);c.closePath();c.fill();c.restore()}
   else{
    // The floor limits are functional stealth information, not a flashing FX.
    for(const k of [-1,1]){const edge=beam+k*q.range;drawRect(c,'#b28287',edge,room.floor-4,1,3);drawRect(c,'#b28287',edge-(k>0?3:0),room.floor-2,4,1)}
   }
   drawRect(c,'#494a55',q.x-camera-5,q.y,10,5);drawRect(c,'#d38070',q.x-camera-2,q.y+4,4,1);
  }
  const player=combat.player, radius=combatNoiseRadius(combat);
  if(!reduced&&radius>0&&player.grounded&&tick%26<12){
   const wave=Math.max(3,Math.round(radius*(tick%26+3)/19));
   c.save();c.globalAlpha=.35*(1-tick%26/13);
   drawRect(c,'#ceaf8c',player.x-camera-wave,player.y+1,5,1);
   drawRect(c,'#ceaf8c',player.x-camera+wave-4,player.y+1,5,1);c.restore();
  }
  if(chapter==='heat')for(const w of combat.weapons)paintLooseWeapon(c,w,camera);
  for(const g of combat.guards)paintGuard(c,g,camera,combat.worldTime,reduced);
  if(chapter!=='heat')for(const q of combat.projectiles)paintActOneTracer(c,{x:q.x-camera,y:q.y,vx:q.vx,vy:q.vy,reflected:q.reflected,chrono:combat.chronoActive,reducedMotion:reduced});
 }
 function combatGlyph(s:CombatState):KeyTarget|null{
  const room=COMBAT_ROOMS[s.room],p=s.player,action=combatInteraction(s);
  const key=(id:string,x:number,y:number,footX:number,footY:number,label:string,k:'E'|'J'='E'):KeyTarget=>({id,x,y,footX,footY,label,key:k});
  const object=room.interactables.find(o=>o.id===action);
  // A player who skipped past the filter can still inspect the closed case from the exit (the
  // existing story fallback). Place the key where E works, never over a crate off-screen.
  if(object&&Math.abs(p.x-object.x)<=28)return key(object.id,object.x,object.y-26,object.x,object.y,
   object.id==='filter'?'Осмотреть ящик':object.id==='evidence'?'Считать квитанцию №88':'Осмотреть брелок');
  if(action==='route-node'){const n=routeNodeTarget(s);if(n)return key(n.id,n.x,n.y-39,n.x,n.y,n.label)}
  if(action==='takedown'){const g=combatTakedownTarget(s);if(g)return key('takedown',g.x,g.y-18,g.x,g.y,'Добивание')}
  if(action==='weapon'){const w=combatWeaponTarget(s);if(w)return key('weapon',w.x,w.y-8,w.x,w.y+2,'Подобрать оружие')}
  if(action==='hack'&&s.panel)return key('hack',s.panel.x,s.panel.y-10,s.panel.x,s.panel.y+16,'Удерживать: отключить охрану');
  if(action==='descend')return key('descend',room.exitX,p.y-31,room.exitX,p.y,'Спуститься к выходу');
  if(action==='exit'||action==='locked'||action==='filter')return key(action,room.exitX,room.floor-35,room.exitX,room.floor,action==='filter'?'Осмотреть ящик':action==='locked'?'Проверить закрытую дверь':'Открыть выход');
  const env=environmentPrompt(s);if(!env)return null;
  const caption=env.label.replace(/^\[[^\]]+\]\s*/,'');
  if(action==='pickup')return key('pickup',env.x,env.y-1,env.x,env.y+13,caption);
  if(action==='open-door'){const d=s.env.doors.find(d=>d.x===env.x&&d.state==='closed');if(d)return key('open-door',d.x,d.y-d.h-2,d.x,d.y,caption);}
  if(env.label.startsWith('[J')){const v=s.env.valves.find(v=>v.x===env.x&&!v.spent);if(v)return key('valve',v.x,v.y-19,v.x,v.y+16,caption,'J')}
  return null;
 }
 function drawWorld(){
  let hot:Hot|null=null,camera=0;
  if(chapter==='prologue'){
   paintActOnePrologue(c,beat,tick,reduced);
   if(age>=235&&age<255){
    renderActOneCinematic(c,{direction:{shot:'wide_room'},elapsedMs:0,clockMs:tick*dt,tapeClockMs:elapsed*dt,recording:true,reduced,sessionStage:0,moodGrade:'cold'});
    paintFilterTapeIris(c,age-235,reduced);
   }
  }else if(chapter==='door'||chapter==='escape'){
   const escProps=chapter==='escape'?{heroX:escapeHeroX,heroFacing:escapeHeroFacing,heroMotion:escapeHeroMotion}:{};
   paintFilterTransition(c,{scene:chapter,age,clock:tick,chip,reduced,...escProps,paintHero:(px,py,dir,motion)=>model(px,py,dir,motion,true,0,chapter==='escape'?escapeDash:0)});
  }else if(chapter==='rewind'&&combat&&combat.slips>=2&&rewindSnap){
   // Non-repetitive rewind after slip #1: scrub visually over the live combat room instead of repeating the tape deck!
   const sim=rewindSnap,savedCombat=combat;combat=sim;
   const room=COMBAT_ROOMS[sim.room],p=sim.player;
   camera=combatCameraX(sim);
   paintActOneRoom(c,routeArtIndex(sim.room),room,camera,Math.max(0,sim.worldTime-age*3),reduced);
   paintCombatEnvironment(c,sim,camera,reduced);paintRouteEquipment(c,sim,camera,reduced);
   paintActOneDrones(c,sim.drones,sim.panel,camera,Math.max(0,sim.worldTime-age*3),reduced);
   actors(camera);
   model(p.x-camera,p.y,p.facing,p.moveTicks,p.grounded,p.vy,p.dashTicks,p.attackTicks,p.crouched,true);
   paintCombatEnvironmentFront(c,sim,camera,reduced);
   combat=savedCombat;
   if(!reduced){
    c.save();c.fillStyle='#241936';c.globalAlpha=.34;c.fillRect(0,0,W,H);
    c.fillStyle='#90cad4';c.globalAlpha=.14;for(let sy=0;sy<H;sy+=4)c.fillRect(0,sy,W,1);
    const barY=((H-age*7)%H+H)%H;c.globalAlpha=.28;c.fillRect(0,barY,W,3);c.restore();
   }
  }else if(chapter==='review'&&spliceSim){
   // Weaponized VHS replay clip inside review: plays the player's own combat footage as evidence!
   const sim=spliceSim,savedCombat=combat;combat=sim;
   const room=COMBAT_ROOMS[sim.room],p=sim.player;
   if(view.room!==sim.room)stepCombatView(view,sim,tick,null,reduced,[]);
   camera=view.camera;
   paintActOneRoom(c,routeArtIndex(sim.room),room,camera,sim.worldTime,reduced);
   paintCombatEnvironment(c,sim,camera,reduced);paintRouteEquipment(c,sim,camera,reduced);
   paintActOneAftermath(c,aftermath,{cameraX:camera,clockMs:tick*dt,reducedMotion:reduced,pass:'back'});
   paintActOneDrones(c,sim.drones,sim.panel,camera,sim.worldTime,reduced);
   actors(camera);
   const livePose=model(p.x-camera,p.y,p.facing,p.moveTicks,p.grounded,p.vy,p.dashTicks,p.attackTicks,p.crouched,true);
   // Rich kinetic & ambient particles: industrial boiler embers/dust, sprint streaks, Chrono speedlines, parry & Absolute Parry aura.
   const px=Math.round(p.x-camera),py=Math.round(p.y-17);
   if(!reduced){
    // Ambient drifting dust motes & warm furnace embers throughout Heat rooms.
    c.save();
    const isBoiler=sim.room===3||sim.room===5;
    for(let k=0;k<18;k++){
     const seed=(k*73+sim.room*31)&255;
     const drift=sim.worldTime*(isBoiler?.22:.11)+seed*7;
     const mx=((seed*19+Math.round(drift*(k%2?.5:-.35))-camera)%W+W)%W;
     const my=isBoiler?((H-28-(Math.round(drift*.65+seed)%148))%H+H)%H:28+((seed*11+Math.round(Math.sin(drift*.03+k)*8))%145);
     c.globalAlpha=isBoiler?(k%3===0?.55:.30):(k%3===0?.28:.16);
     drawRect(c,isBoiler?(k%4===0?'#ffb870':'#cf6f54'):(k%4===0?'#7ec8d4':'#688096'),mx,my,k%5===0?2:1,1);
    }
    // Chrono velocity speedlines & cyan-violet electric sparks trailing off accelerated MC!
    if(sim.chronoActive){
     for(let k=0;k<10;k++){
      const phase=(tick*3+k*11)%28;
      const sx=px-p.facing*(6+phase)+((k*7)%5-2),sy=py-11+(k*5)%24;
      c.globalAlpha=.68*(1-phase/28);
      drawRect(c,k%3===0?'#e2ffff':k%2?'#5ceeff':'#b68cff',sx,sy,k%2?5:3,1);
     }
    }
    // Sprint speed streaks & boot dust kicks while holding Shift!
    if(Math.abs(p.vx)>2.55&&p.grounded&&!p.dashTicks){
     for(let k=0;k<5;k++){
      const ph=(tick*2+k*7)%14;
      c.globalAlpha=.46*(1-ph/14);
      drawRect(c,k%2?'#b9cdd4':'#e6cfad',px-p.facing*(8+ph),p.y-3-(k%3)*4,4,1);
     }
    }
    c.restore();
   }
   if((sim.parrySlowTicks??0)>0&&!reduced){
    const pr=1-clamp((sim.parrySlowTicks??0)/DEEP.parrySlowFrames,0,1);
    const rad=Math.round(11+pr*26);
    c.save();
    c.globalAlpha=.18*(1-pr*.7);drawRect(c,(sim.absoluteParryTicks??0)>0?'#2e2612':'#102b3d',0,0,W,H);
    c.globalAlpha=.42*(1-pr);
    for(let a=0;a<16;a++){
     const ang=a*Math.PI/8+tick*.05;
     drawRect(c,(sim.absoluteParryTicks??0)>0?'#ffe28a':'#8cf4ff',px+Math.cos(ang)*rad,py+Math.sin(ang)*rad,2,2);
    }
    c.restore();
   }
   if((sim.absoluteParryTicks??0)>0){
    c.save();
    const fade=Math.min(1,(sim.absoluteParryTicks??0)/45);
    const points=reduced?10:14;
    for(let a=0;a<points;a++){
     const ang=a*(Math.PI*2/points)+(reduced?0:tick*.11);
     const rx=Math.round(px+Math.cos(ang)*16),ry=Math.round(py+Math.sin(ang)*19);
     c.globalAlpha=(a%2?.78:.52)*fade;
     drawRect(c,a%2?'#ffe084':'#78f0f6',rx,ry,a%2?2:1,a%2?2:1);
    }
    if(!reduced){
     // Subtle golden-cyan screen corner glow while Absolute Parry is active.
     c.globalAlpha=.28*fade;
     for(const [cx,cy,sx,sy] of [[4,24,1,1],[W-5,24,-1,1],[4,H-14,1,-1],[W-5,H-14,-1,-1]] as const){
      drawRect(c,'#ffd978',sx>0?cx:cx-10,cy,11,1);drawRect(c,'#ffd978',cx,sy>0?cy:cy-10,1,11);
     }
    }
    c.restore();
   }
   paintCombatEnvironmentFront(c,sim,camera,reduced);
   paintActOneAftermath(c,aftermath,{cameraX:camera,clockMs:tick*dt,reducedMotion:reduced,strike:{player:p,chip:sim.chip},pass:'front',
    hero:{x:p.x,y:p.y,paint:(scratch,fx,fy)=>drawHeavyMarat(scratch,fx,fy,livePose)}});
   combat=savedCombat;
   if(!reduced){
    c.save();c.fillStyle='#132230';c.globalAlpha=.26;c.fillRect(0,0,W,H);
    c.fillStyle='#96d8e0';c.globalAlpha=.11;for(let sy=0;sy<H;sy+=4)c.fillRect(0,sy,W,1);
    c.globalAlpha=.20;c.fillRect(0,(tick*3)%H,W,2);c.restore();
   }
  }else if(['intro','interrupt','implant','review','protocol','rewind'].includes(chapter)){
   const item=current[lineAt],who=item?.speaker==='Марат'?'marat':'doctor';
   const cue=chapter+'|'+lineAt+'|'+(item?.text??'');
   const direction=getActOneCutDirection(item,lineAt,chapter==='rewind'?'rewind':'interview');lastShot=direction.shot;
   if(cue!==cutKey){
    cutKey=cue;cutAt=tick;lastAudioCut='';previousLetterbox=cutLetterbox;cutLetterbox=!!direction.letterbox;
    shotChanged=prevCutShot!==''&&prevCutShot!==direction.shot;prevCutShot=direction.shot;cutSeq++;
    applyPosture(direction.action);
    if(shotChanged&&!lock&&tick>0&&chapter!=='rewind')sound.play('tape-splice');
    maybeTriggerReviewSplice(item);
   }
   const cutMs=(tick-cutAt)*dt;
   if(direction.action==='remove_glasses'&&(cutMs>=380||reduced))glassesOff=true;
   if(!lock&&tick>0){
    for(const a of actOneCutAudio(direction)){
     if(a.cue==='ptsd-flash'&&reduced)continue;
     if(cutMs>=(reduced&&a.cue==='stop'?0:a.atMs)&&!lastAudioCut.includes(a.cue)){lastAudioCut+=a.cue+';';sound.play(a.cue)}
    }
   }
   renderActOneCinematic(c,{direction,elapsedMs:cutMs,clockMs:tick*dt,tapeClockMs:elapsed*dt,speaker:who,
    typing:!!item&&['Марат','Воронова'].includes(item.speaker)&&!lineState().complete,evidence:getActOneCutEvidence(item),letterTick:lineState().text.length,recording:!tapeStopped(),
    doctorGlassesOff:glassesOff,rewinding:chapter==='rewind',reduced,previousLetterbox,
    sessionStage:sessionStageOf(),moodGrade:moodGradeOf(item,direction.action),maratPosture,doctorPosture,
    deskEvidence:deskEvidenceOf(),evidenceFocused,shotChanged,cutSeed:cutSeq});
   if(chapter==='intro'&&tick-irisAt<25)paintFilterTapeIris(c,tick-irisAt,reduced);
  }else if((chapter==='replay'&&replayState)||(combat&&(chapter==='heat'||chapter==='talk'||chapter==='memory'))){
   const sim=chapter==='replay'&&replayState?replayState:combat!;
   const savedCombat=combat;combat=sim;
   const room=COMBAT_ROOMS[sim.room],p=sim.player;
   const playing=chapter==='heat'||chapter==='replay';if(playing&&view.room!==sim.room)stepCombatView(view,sim,tick,null,reduced,[]);
   camera=playing?view.camera:combatCameraX(sim);
   const [dx,dy]=playing?[0,0]:actOneAftermathShake(aftermath,reduced);
   if(dx||dy)drawRect(c,'#07090e',0,0,W,H);
   c.save();c.translate(dx,dy);paintActOneRoom(c,routeArtIndex(sim.room),room,camera,sim.worldTime,reduced);
   paintCombatEnvironment(c,sim,camera,reduced);paintRouteEquipment(c,sim,camera,reduced);
   paintActOneAftermath(c,aftermath,{cameraX:camera,clockMs:tick*dt,reducedMotion:reduced,pass:'back'});
   paintActOneDrones(c,sim.drones,sim.panel,camera,sim.worldTime,reduced);
   actors(camera);
   const livePose=model(p.x-camera,p.y,p.facing,p.moveTicks,p.grounded,p.vy,p.dashTicks,p.attackTicks,p.crouched,true);
   // Rich kinetic & ambient particles: industrial boiler embers/dust, sprint streaks, Chrono speedlines, parry & Absolute Parry aura.
   const px=Math.round(p.x-camera),py=Math.round(p.y-17);
   if(!reduced){
    // Ambient drifting dust motes & warm furnace embers throughout Heat rooms.
    c.save();
    const isBoiler=sim.room===3||sim.room===5;
    for(let k=0;k<18;k++){
     const seed=(k*73+sim.room*31)&255;
     const drift=sim.worldTime*(isBoiler?.22:.11)+seed*7;
     const mx=((seed*19+Math.round(drift*(k%2?.5:-.35))-camera)%W+W)%W;
     const my=isBoiler?((H-28-(Math.round(drift*.65+seed)%148))%H+H)%H:28+((seed*11+Math.round(Math.sin(drift*.03+k)*8))%145);
     c.globalAlpha=isBoiler?(k%3===0?.55:.30):(k%3===0?.28:.16);
     drawRect(c,isBoiler?(k%4===0?'#ffb870':'#cf6f54'):(k%4===0?'#7ec8d4':'#688096'),mx,my,k%5===0?2:1,1);
    }
    // Chrono velocity speedlines & cyan-violet electric sparks trailing off accelerated MC!
    if(sim.chronoActive){
     for(let k=0;k<10;k++){
      const phase=(tick*3+k*11)%28;
      const sx=px-p.facing*(6+phase)+((k*7)%5-2),sy=py-11+(k*5)%24;
      c.globalAlpha=.68*(1-phase/28);
      drawRect(c,k%3===0?'#e2ffff':k%2?'#5ceeff':'#b68cff',sx,sy,k%2?5:3,1);
     }
    }
    // Sprint speed streaks & boot dust kicks while holding Shift!
    if(Math.abs(p.vx)>2.55&&p.grounded&&!p.dashTicks){
     for(let k=0;k<5;k++){
      const ph=(tick*2+k*7)%14;
      c.globalAlpha=.46*(1-ph/14);
      drawRect(c,k%2?'#b9cdd4':'#e6cfad',px-p.facing*(8+ph),p.y-3-(k%3)*4,4,1);
     }
    }
    c.restore();
   }
   if((sim.parrySlowTicks??0)>0&&!reduced){
    const pr=1-clamp((sim.parrySlowTicks??0)/DEEP.parrySlowFrames,0,1);
    const rad=Math.round(11+pr*26);
    c.save();
    c.globalAlpha=.18*(1-pr*.7);drawRect(c,(sim.absoluteParryTicks??0)>0?'#2e2612':'#102b3d',0,0,W,H);
    c.globalAlpha=.42*(1-pr);
    for(let a=0;a<16;a++){
     const ang=a*Math.PI/8+tick*.05;
     drawRect(c,(sim.absoluteParryTicks??0)>0?'#ffe28a':'#8cf4ff',px+Math.cos(ang)*rad,py+Math.sin(ang)*rad,2,2);
    }
    c.restore();
   }
   if((sim.absoluteParryTicks??0)>0){
    c.save();
    const fade=Math.min(1,(sim.absoluteParryTicks??0)/45);
    const points=reduced?10:14;
    for(let a=0;a<points;a++){
     const ang=a*(Math.PI*2/points)+(reduced?0:tick*.11);
     const rx=Math.round(px+Math.cos(ang)*16),ry=Math.round(py+Math.sin(ang)*19);
     c.globalAlpha=(a%2?.78:.52)*fade;
     drawRect(c,a%2?'#ffe084':'#78f0f6',rx,ry,a%2?2:1,a%2?2:1);
    }
    if(!reduced){
     // Subtle golden-cyan screen corner glow while Absolute Parry is active.
     c.globalAlpha=.28*fade;
     for(const [cx,cy,sx,sy] of [[4,24,1,1],[W-5,24,-1,1],[4,H-14,1,-1],[W-5,H-14,-1,-1]] as const){
      drawRect(c,'#ffd978',sx>0?cx:cx-10,cy,11,1);drawRect(c,'#ffd978',cx,sy>0?cy:cy-10,1,11);
     }
    }
    c.restore();
   }
   paintCombatEnvironmentFront(c,sim,camera,reduced);
   paintActOneAftermath(c,aftermath,{cameraX:camera,clockMs:tick*dt,reducedMotion:reduced,strike:{player:p,chip:sim.chip},pass:'front',
    hero:{x:p.x,y:p.y,paint:(scratch,fx,fy)=>drawHeavyMarat(scratch,fx,fy,livePose)}});
   c.restore();
   combat=savedCombat;

   if(chapter==='heat')lastGlyph=nearKeyGlyph(sim,combatGlyph(sim));
   else lastGlyph=null;
  }else{
   const item=chapter==='talk'?current[lineAt]:undefined;
   // Dynamic kiosk camera framing: gently pans toward the subject/door/terminal by topic instead of freezing.
   let targetCam=x-150;
   if(chapter==='talk'&&kioskAt>=0){
    const txt=item?.text??'';
    const topicBias=/двер|вход|тепл|карт/iu.test(txt)?24:/вестник|рот|имплант|фильтр/iu.test(txt)?-22:item?.speaker==='Марат'?-12:10;
    targetCam=ACT1_STREET.ada-174+topicBias;
    const smooth=reduced?1:1-Math.exp(-0.11);
    kioskCamX=kioskCamX+(clamp(targetCam,0,ACT1_STREET.width-W)-kioskCamX)*smooth;
    camera=Math.floor(kioskCamX);
   }else{
    camera=Math.floor(clamp(targetCam,0,ACT1_STREET.width-W));
   }
   paintActOneStreet(c,camera,tick,reduced,false,ada);
   const ax=ACT1_STREET.ada-camera;
   if(ax> -20&&ax<W+20)drawCharacter(c,ax,ACT1_STREET.floor,{kind:'ada',tick,reduce:reduced,near:Math.abs(ACT1_STREET.ada-x)<25} as Parameters<typeof drawCharacter>[3]);
   model(x-camera,y,facing,moveTicks,ground,vy,streetDash,0,!!HELD().crouch||tick<bagBendUntil&&moveTicks===0);
   paintActOneRainContact(c,{clockMs:tick*dt,x:x-camera,y,uncovered:Math.abs(x-ACT1_STREET.ada)>55,reducedMotion:reduced});
   if(!reduced&&tick-waterAt>=0&&tick-waterAt<12){
    const a=tick-waterAt;
    for(let j=0;j<6;j++)drawRect(c,j%2?'#536771':'#80a3ac',x-camera+(j-3)*(a/3+2),ACT1_STREET.floor-2-Math.max(0,5-Math.abs(a-5))-j%2,1,1);
   }
   hot=streetHot();
   if(chapter==='street'&&tick-kioskExitAt<12&&!reduced){kioskFaces({age:48,exitTicks:tick-kioskExitAt,speaker:kioskExitVoice,talking:false,clock:tick,reduced});hot=null}

  }
  if(chapter==='talk'){
   const item=current[lineAt],key='world|'+lineAt+'|'+(item?.text??'');
   if(key!==cutKey){cutKey=key;cutAt=tick;lastAudioCut=''}
   if(kioskAt>=0)kioskFaces({age:tick-kioskAt,speaker:item?.speaker==='Марат'?'marat':'ada',talking:!!item&&['Марат','Ада'].includes(item.speaker)&&!lineState().complete,clock:tick,reduced,emotion:item?.mood,letterTick:lineState().text.length,beatIndex:lineAt,keycardSlide:keycardSlideAt>=0?clamp((tick-keycardSlideAt)/42,0,1):0});
   const familyTick=tick-familyAt;
   if(familyTick>=0&&familyTick<12&&!reduced){
    // A single held negative, not the separate two-second charm memory or a strobe.
    renderActOneCinematic(c,{direction:{shot:'ptsd_flash',flash:'backpack',letterbox:true},elapsedMs:640+familyTick*dt,clockMs:tick*dt,reduced});
   }
  }
  const cueTag=fxEvent==='door'?'rec':fxEvent;
  const chronoMs=(tick-chronoAt)*dt;
  paintActOneFx(c,{suppressCombatOverlay:chapter==='heat',chronoStart:chapter==='heat'&&chronoMs>=0&&chronoMs<320?{elapsedMs:chronoMs,x:chronoX-camera,y:chronoY}:undefined,clockMs:tick*dt,cue:isActOneFxCue(cueTag)?cueTag:undefined,elapsedMs:(tick-fxAt)*dt,chrono:!!combat?.chronoActive&&chapter==='heat',chronoBlend:chapter==='heat'?chronoBlend:0,reducedMotion:reduced,memorySubject,x:(combat?.player.x??x)-camera,y:combat?.player.y??y,facing:combat?.player.facing??facing});
  if((chapter==='heat'||chapter==='replay')&&!lock&&(chapter==='replay'?replayState:combat)){
   const sim=chapter==='replay'&&replayState?replayState:combat!;
   // Effects and reticle are separate from the legible 11×11 key. Repeated renders do
   // not advance the presentation clock, even when a browser presents faster than 60 Hz.
   for(const q of sim.projectiles)paintActOneTracer(c,{x:q.x-view.camera,y:q.y,vx:q.vx,vy:q.vy,reflected:q.reflected,chrono:sim.chronoActive&&chapter!=='replay',reducedMotion:reduced,readable:true});
   finishCombatFrame(c,view);
   if(chapter==='replay'&&!reduced){
    // Subtle Katana ZERO VHS security-playback scanline bar.
    c.save();c.fillStyle='#96d8e0';c.globalAlpha=.09;for(let sy=0;sy<H;sy+=4)c.fillRect(0,sy,W,1);
    const scanY=(tick*3)%H;c.globalAlpha=.16;c.fillRect(0,scanY,W,2);c.restore();
   }
   if(lastGlyph){const at=viewPoint(lastGlyph,view);paintKeyGlyph(c,at.x,at.y,lastGlyph.key)}
   if(tick<view.emptyUntil){const at=viewPoint({x:sim.player.x,y:sim.player.y-43},view);paintEmptyStamp(c,at.x,at.y)}
  }else lastGlyph=null;
  setText(el('action-text'),lastGlyph?lastGlyph.key+': '+lastGlyph.label:'');
  const gl=el('glyph-label');setHidden(gl,!lastGlyph||chapter!=='heat'||lock);
  if(lastGlyph&&!gl.hidden){
   const at=viewPoint(lastGlyph,view);
   gl.style.left=clamp(at.x/W*100,10,90)+'%';gl.style.top=clamp((at.y-12)/H*100,8,88)+'%';
   setText(gl,lastGlyph.label);
  }
  const sight=chapter==='heat'&&!lock&&mouseReticle&&pointerLead&&!!aimPoint&&aimPoint.x>=5&&aimPoint.x<W-5&&aimPoint.y>=5&&aimPoint.y<H-5;
  game.classList.toggle('a1-sighted',sight);
  if(sight&&aimPoint){
   // Native pixel sight, drawn after grading so it remains legible on either tint.
   const u=Math.round(aimPoint.x),v=Math.round(aimPoint.y),color=chip==='quiet'?'#adf0ea':'#ffd0a8';
   for(const [dx,dy,w,h] of [[-4,0,2,1],[3,0,2,1],[0,-4,1,2],[0,3,1,2]]){
    drawRect(c,'#0d142399',u+dx-1,v+dy-1,w+2,h+2);drawRect(c,color,u+dx,v+dy,w,h);
   }
  }
  const cue=el('cue');cue.hidden=!hot||chapter!=='street'||lock;
  if(hot&&!cue.hidden){
   cue.style.opacity=String(hot.alpha??1);cue.style.left=clamp((hot.x-camera)/W*100,13,87)+'%';cue.style.top=(hot.y/H*100)+'%';
   const hint=hot.label.match(/^\[([^\]]+)\]\s*(.*)$/);
   setText(cueKey,hint?.[1]??'E');setText(cueText,hint?.[2]??hot.label);
  }
 }
 function refresh(){
  const label=chapter==='heat'&&combat?COMBAT_ROOMS[combat.room].name:names[chapter];
  const heat=chapter==='heat'&&!!combat&&!lock;
  game.classList.toggle('a1-in-combat',heat);game.classList.toggle('a1-rewind',chapter==='rewind');
  const cut=['prologue','door','escape','memory'].includes(chapter)||chapter==='talk'&&kioskAt>=0;
  setText(el('rec'),tapeStopped()?'■ STOP':chapter==='rewind'?'◀ REW':chapter==='replay'?'▶ PLAY 1×':'◉ REC');el('rec').classList.toggle('a1-stopped',tapeStopped());
  setText(el('room'),chapter==='replay'?'ПОВТОР 1× · ЛЮБАЯ КЛАВИША':label);setHidden(el('room'),cut);setHidden(el('top'),cut);
  const stopHold=current[lineAt]?.direction==='turn-off-recorder'?Math.max(0,(tick-cutAt)*dt-(reduced?0:420)):0;
  const counterMs=chapter==='rewind'&&!reduced?elapsed*dt-(tick-cutAt)*dt*3:elapsed*dt-stopHold;
  const seconds=Math.floor(Math.max(0,counterMs)/1000);setText(el('time'),String(Math.floor(seconds/3600)).padStart(2,'0')+':'+String(Math.floor(seconds/60)%60).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'));
  const goal=chapter==='street'?(ada?'Найти фильтр: служебный вход в «Тепло».':'Найти Аду. Для глаза нужен фильтр.'):heat?(combat&&routeGoal(combat)||(combat?.filterSeen?'Найти выход из «Тепла».':'Найти списанный глазной фильтр.')):'';
  const note=tick<noticeUntil?notice:goal;
  const busy=heat&&(tick<=view.busyUntil||combatIsBusy(combat!,true));
  setHidden(el('goal'),!note||lock||cut||chapter==='replay'||!!choices.length||busy||heat&&note===label);setText(el('goal'),note);el('goal').classList.toggle('a1-dim',tick>=noticeUntil&&age>240);
  setHidden(el('thought'),tick>=thoughtUntil||lock||busy||!['street','heat'].includes(chapter));setHidden(el('mark'),tick>=markUntil||lock||chapter!=='street');
  if(!el('thought').hidden&&el('thought').classList.contains('a1-broadcast')){
   const feed=el('thought-kicker');feed.classList.toggle('a1-feed-rest',reduced);
   const travel=reduced?0:Math.max(0,Math.min(1,(tick-newsAt-50)/320));
   feed.scrollLeft=Math.round(Math.max(0,feed.scrollWidth-feed.clientWidth)*travel);
  }
  setHidden(el('touch'),(chapter!=='street'&&chapter!=='heat')||lock);
  setHidden(el('charge'),!heat);
  const level=combat?.charge??0;if(chargeBar.value!==level)chargeBar.value=level;
  const active=heat&&!!combat?.chronoActive;
  el('charge').classList.toggle('is-active',active);el('charge').classList.toggle('pulse',active&&!reduced);
  setText(el('charge-name'),active?'ХРОНО ×¼ +':'[Space] ХРОНО');
  const chain=heat?(combat?.chain??0):0;
  setHidden(el('chain'),!heat||chain<2);
  if(chain>=2)setText(el('chain'),`×${chain} ЦЕПЬ`);
  const pStreak=heat?(combat?.parryStreak??0):0,absTicks=heat?(combat?.absoluteParryTicks??0):0;
  const parryEl=el('parry');
  setHidden(parryEl,!heat||(pStreak<=0&&absTicks<=0));
  if(!parryEl.hidden){
   const isAbs=absTicks>0;
   parryEl.classList.toggle('is-absolute',isAbs);
   if(isAbs){
    const sec=(absTicks/60).toFixed(1);
    const pct=Math.round(clamp(absTicks/DEEP.absoluteParryFrames,0,1)*100);
    parryEl.style.setProperty('--parry-fill',pct+'%');
    setText(parryEl,`✦ АБСОЛЮТНЫЙ ПАРИР · ${sec}с`);
   }else{
    const pips='▪'.repeat(pStreak)+'▫'.repeat(Math.max(0,DEEP.absoluteParryThreshold-pStreak));
    setText(parryEl,`ПАРИР ${pStreak}/${DEEP.absoluteParryThreshold} ${pips}`);
   }
  }
  const left=heat&&combat?remainingThreats(combat):0;
  setHidden(el('threats'),!heat);
  if(heat&&combat){
   const unlocked=canExitCombat(combat);
   const txt=left===0?(replayLog.length>5?'ЗАЧИЩЕНО · [V] ПОВТОР · [R] ЗАНОВО':'ЗАЧИЩЕНО · ВЫХОД'):unlocked?`ПРИЗРАК · ЦЕЛЕЙ: ${left} · [R] ЗАНОВО`:`ЦЕЛЕЙ: ${left} · [R] ЗАНОВО`;
   setText(el('threats'),txt);el('threats').classList.toggle('is-clear',left===0||unlocked);
  }
  const carried=combat?.env?.props.find(p=>p.id===combat?.env?.held);
  const weapon=combat?.player.weapon;
  setHidden(el('hand'),!heat||!carried&&!weapon);
  if(weapon)setText(el('hand'),({pistol:'ПСТ',shotgun:'ДРБ',smg:'ПП'}[weapon.kind])+' · '+weapon.ammo+'  [F]');
  else if(carried)setText(el('hand'),'[F] '+({bottle:'БУТЫЛКА',wrench:'КЛЮЧ',pipe:'ТРУБА'}[carried.kind]));
  const caption=el('caption');caption.hidden=chapter!=='prologue'&&chapter!=='escape';
  el('caption-next').hidden=chapter==='escape'&&age<210;setHidden(el('sound-start'),chapter!=='prologue'||el('sound-start').dataset.armed==='yes');
  if(!caption.hidden){
   const intro=chapter==='prologue',beatLen=85,within=age%beatLen;
   const card=intro&&age<235?story.prologueCaptions[beat]:'';
   setText(el('caption-kicker'),'');setText(el('caption-line'),intro?(reduced?card:card.slice(0,Math.max(0,Math.floor((within-4)/1.6)))):'');
   el('caption-line').classList.toggle('a1-leader',intro);
   el('caption-next').classList.toggle('a1-film-skip',true);
  }
  const showEvidenceTip=!lock&&lastShot==='insert_evidence'&&!spliceSim&&['intro','interrupt','review'].includes(chapter);
  const tipEl=el('evidence-tip');setHidden(tipEl,!showEvidenceTip);
  if(showEvidenceTip){
   const spot=actOneEvidenceHotspot(getActOneCutEvidence(current[lineAt]));
   tipEl.classList.toggle('is-focused',evidenceFocused);
   setText(tipEl,evidenceFocused?spot.tag+' — '+spot.note:'[F] Осмотреть: '+spot.tag);
  }
  const vhsEl=el('vhs-tag');setHidden(vhsEl,!(chapter==='review'&&spliceSim&&!lock));
  if(!vhsEl.hidden)setText(vhsEl,spliceLabel);
  setHidden(el('escape-cue'),!(chapter==='escape'&&!lock&&age<240));
  const item=current[lineAt];const live=!!item&&['intro','interrupt','talk','rewind','review','memory'].includes(chapter)&&!lock;
  el('dialog').hidden=!live;const portrait=el<HTMLCanvasElement>('portrait');
  if(live){
   const spKey=item.speaker==='Марат'?'marat':item.speaker==='Воронова'?'doctor':item.speaker==='Ада'?'ada':item.speaker==='Терминал'?'terminal':'other';
   el('dialog').dataset.speaker=spKey;
   const key=chapter+'|'+lineAt+'|'+item.text+'|'+choices.map(x=>x.id).join(',');
   if(key!==dialogueKey){
    dialogueKey=key;setText(el('speaker'),item.speaker);setText(el('voice'),item.speaker+': '+item.text);
    const elChoices=el('choices');elChoices.replaceChildren();
    choices.forEach((a,i)=>{
     const option=button((i+1)+' · '+a.label,()=>choose(a.id),elChoices,'a1-choice-'+a.id);
     if(a.tone)option.dataset.tone=a.tone;
    });
   }
   const printed=lineState();setText(el('line'),printed.text);
   const dirNow=getActOneCutDirection(item,lineAt,chapter==='rewind'?'rewind':'interview');
   el('line').classList.toggle('a1-glitch',!reduced&&printed.glitch);
   el('line').classList.toggle('a1-slow',printed.slow);
   el('line').classList.toggle('a1-tremor',!reduced&&(item.mood==='angry'||dirNow.action==='slam_table'||dirNow.action==='scanner_fault'));
   el('next').hidden=choices.length>0||!printed.complete||chapter==='rewind'||chapter==='memory';
   for(const a of choices){
    if(a.tone!=='red')continue;
    const opt=document.getElementById('a1-choice-'+a.id) as HTMLButtonElement|null;if(!opt)continue;
    const closed=expired(a),sLeft=readableAt<0?3:Math.max(0,Math.ceil((story.interruptWindowMs-(tick-readableAt)*dt)/1000));
    const to=choices.indexOf(a)+1;
    const cutTag=!printed.complete&&!closed?' · ПЕРЕБИТЬ!':closed?' · поздно':' · '+sLeft+' с';
    setText(opt,to+' · '+a.label+cutTag);opt.disabled=closed;
    opt.style.setProperty('--time',readableAt<0?'100%':Math.round(clamp(1-(tick-readableAt)*dt/story.interruptWindowMs,0,1)*100)+'%');
   }
   portrait.hidden=chapter!=='talk'||kioskAt>=0||!['Ада','Марат'].includes(item.speaker);
   if(!portrait.hidden)drawWorldPortrait(pc,{kind:item.speaker==='Ада'?'ada':'marat',talk:printed.complete||reduced?0:Math.floor(printed.text.length/2)%3,tick,ms:tick*dt,reduced});
  }
 }
 function loop(now:number){
  const elapsedMs=Math.min(75,Math.max(0,now-previous));previous=now;
  if(!lock&&!document.hidden){acc+=elapsedMs;while(acc>=dt){acc-=dt;simulation()}}
  const stopped=tapeStopped(),lamp=!stopped&&['intro','interrupt','implant','review','rewind'].includes(chapter);
  const tape=stopped?0:(lamp||chapter==='prologue'&&age>=69)?.65:0;
  const streetAmbience=chapter==='street'||chapter==='talk'&&!combat||chapter==='door'||chapter==='escape'&&age<546;
  const wet=stopped||tick-familyAt<60?0:streetAmbience?.8:lamp?.12:0;
  const drone=chapter==='heat'&&combat?combat.drones.filter(d=>!d.disabled&&Math.abs(d.x-combat!.player.x)<180).length:0;
  const activeSim=chapter==='replay'?replayState:chapter==='heat'?combat:null;
  const leftNow=activeSim?remainingThreats(activeSim):0;
  const combatMusic=!stopped&&activeSim&&leftNow>0?(activeSim.chain&&activeSim.chain>=2?3:activeSim.alarmed||activeSim.guards.some(g=>g.mode==='alert'||g.mode==='windup')?2:1):0;
  const amb=[lamp,drone,tape,wet,combatMusic,lock||document.hidden].join('|');
  if(amb!==lastAmbience||tick-lastAmbienceTick>=(combatMusic>0?2:6)){lastAmbience=amb;lastAmbienceTick=tick;sound.setAmbience({lamp,rain:wet,tape,drone:drone ? .46 : 0,combat:combatMusic,clockMs:tick*dt,paused:lock||document.hidden})}
  drawWorld();refresh();requestAnimationFrame(loop);
 }
 if(query.has('test'))Object.defineProperty(window,'judgementCassette',{get:()=>({chapter,tick,age,x,y,chip,news,pack,ada,adaRoute,honesty,truth,combat,lock,stat:statOf(),memoriesFound:Number(statOf().hasCharm),kiosk:kioskAt>=0,shot:lastShot,stage:sessionStageOf(),maratPosture,doctorPosture,evidenceFocused,spliced:!!spliceSim,clipsCount:reviewClips.length,escapeHeroX,parryStreak:combat?.parryStreak??0,parrySlowTicks:combat?.parrySlowTicks??0,absoluteParryTicks:combat?.absoluteParryTicks??0,events:audit?.slice(),view:chapter==='heat'?{...view,glyph:lastGlyph}:null,effects:{casings:aftermath.casings.length,marks:aftermath.marks.length,shocks:aftermath.shocks.length}})});
 focus();requestAnimationFrame(loop);
}
