import './act-one-app.css';
import {drawHeavyMarat,type HeavyPose} from './heavy-marat.ts';
import {drawCharacter} from './characters.ts';
import {drawWorldPortrait} from './world-portraits.ts';
import {ACT1_STREET,paintActOneStreet,paintActOneRoom,paintActOnePrologue} from './act-one-scenes.ts';
import {createCombat,rehydrateCombat,stepCombat,advanceCombatRoom,retryCombat,combatTotals,combatHints,combatExitHint,combatInteraction,combatCameraX,cameraFocusX,combatNoiseRadius,COMBAT_ROOMS,type CombatState,type CombatInput} from './act-one-combat.ts';
import {pointOnFrame,aimAtPoint,keyboardDirection,type AimPoint} from './act-one-aim.ts';
import {environmentPrompt} from './act-one-env.ts';
import {paintCombatEnvironment,paintCombatEnvironmentFront} from './act-one-env-art.ts';
import {paintGuard} from './act-one-guard-art.ts';
import {createActOneExposure,resetActOneExposure,paintActOneGhosts,paintActOneTracer} from './act-one-chrono-fx.ts';
import * as story from './content/act-one.ts';
import {getActOneCutDirection,getActOneCutEvidence} from './content/act-one-direction.ts';
import {renderActOneCinematic,actOneCutAudio,actOneCutFlashVisible} from './act-one-cinematic.ts';
import {paintActOneDrones} from './act-one-drone-art.ts';
import {createActOneAftermath,resetActOneAftermath,stepActOneAftermath,paintActOneAftermath,paintActOneRainContact,actOneAftermathShake,playActOneAftermathAudio} from './act-one-aftermath.ts';
import {paintActOneFx,actOneBlastWarmth,ActOneAudio,isActOneFxCue} from './act-one-fx.ts';

type Chip='quiet'|'force';
type Chapter='prologue'|'intro'|'interrupt'|'implant'|'street'|'talk'|'door'|'heat'|'rewind'|'escape'|'review'|'protocol';
type Choice={id:string;label:string;pick:()=>void};
type Line={speaker:string;text:string;direction?:'remove-glasses'|'turn-off-recorder'};
type Job='left'|'right'|'jump'|'crouch'|'dash'|'attack'|'chrono'|'interact'|'throw';
type Checkpoint={v:1;chip:Chip;chapter:'street'|'heat'|'escape'|'protocol';streetX:number;news:boolean;pack:boolean;ada:boolean;honesty:number;truth:boolean;combat:CombatState|null;elapsed:number};
const KEY='judgement-day:cassette-1:v1';
const W=384,H=216,dt=1000/60;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const safe=(v:unknown,f:number)=>Number.isFinite(v)?Number(v):f;
const keymap:Record<string,Job>={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'jump',ArrowUp:'jump',Space:'jump',KeyS:'crouch',ArrowDown:'crouch',ShiftLeft:'dash',ShiftRight:'dash',KeyQ:'throw',KeyJ:'attack',KeyK:'chrono',KeyE:'interact'};
const names={prologue:'Пролог',intro:'Допрос',interrupt:'Допрос',implant:'Медкарта',street:'Гарантия',talk:'Воспоминание',door:'Служебный вход',heat:'Тепло',rewind:'Перемотка',escape:'Переулок',review:'Сверка',protocol:'Протокол'};
const reduceQuery=matchMedia('(prefers-reduced-motion: reduce)');
const chapterClue='Лог термодатчика: 22:47';
const drawRect=(c:CanvasRenderingContext2D,col:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h)};
const reduceBars=(age:number,reduce:boolean)=>reduce?14:Math.round(Math.min(14,age/2.6));
const sameJSON=<T>(v:T):T=>JSON.parse(JSON.stringify(v)) as T;

function checkedCheckpoint(raw:string|null):Checkpoint|null{
 try{
  const a=JSON.parse(raw??'null') as Checkpoint|null;
  if(!a||a.v!==1||!['quiet','force'].includes(a.chip)||!['street','heat','escape','protocol'].includes(a.chapter))return null;
  if(['heat','escape','protocol'].includes(a.chapter)){
   const c=a.combat;
   if(!c||!Number.isInteger(c.room)||c.room<0||c.room>=COMBAT_ROOMS.length||!c.player||!Array.isArray(c.guards)||!Array.isArray(c.projectiles)||!Array.isArray(c.cleared)||!Array.isArray(c.seenHints)||!c.trial||!c.hintTicks||!['playing','slip','exit','complete'].includes(c.status)||!Number.isFinite(c.player.x)||!Number.isFinite(c.player.y))return null;
  }
  return a;
 }catch{return null}
}

export function installExpandedAct(game:HTMLElement,query:URLSearchParams){
 document.body.classList.add('expanded-cassette');
 game.replaceChildren();
 game.insertAdjacentHTML('afterbegin',`
 <canvas id="a1-screen" width="384" height="216" aria-hidden="true"></canvas>
 <div class="a1-overlay">
  <header class="a1-top" id="a1-top"><div class="a1-tape"><b>◉ REC</b> TAPE 01 <time id="a1-time">00:00</time></div><button type="button" id="a1-dossier" aria-expanded="false">TAB · ДЕЛО</button></header>
  <p id="a1-room" class="a1-room"></p><p id="a1-goal" class="a1-goal" role="status"></p>
  <div id="a1-charge" class="a1-charge" hidden><span id="a1-charge-name">ХРОНО</span><progress max="100" value="100" aria-label="Заряд Хроно"></progress></div>
  <p id="a1-hand" class="a1-hand" hidden></p>
  <p id="a1-cue" class="a1-cue" hidden><kbd>E</kbd> <span></span></p>
  <div id="a1-caption" class="a1-caption" hidden><p id="a1-caption-kicker"></p><p id="a1-caption-line"></p><button type="button" id="a1-caption-next">Пропустить · Enter</button></div>
  <section id="a1-dialog" class="a1-dialog" hidden aria-label="Реплика">
   <canvas id="a1-portrait" width="128" height="112" aria-hidden="true" hidden></canvas>
   <div class="a1-dialog-text"><p id="a1-speaker"></p><p id="a1-line" aria-live="polite"></p><button type="button" id="a1-next" aria-label="Следующая реплика">▼</button><div id="a1-choices"></div></div>
  </section>
  <div class="a1-touch" id="a1-touch" hidden>
   <div><button data-job="left" aria-label="Влево">◀</button><button data-job="right" aria-label="Вправо">▶</button><button data-job="crouch" aria-label="Присесть">▼</button></div>
   <div><button data-job="jump" aria-label="Прыжок">↑</button><button data-job="dash" aria-label="Рывок">⇥</button><button data-job="attack" aria-label="Действие имплантом">J</button><button data-job="throw" aria-label="Бросить предмет">Q</button><button data-job="chrono" aria-label="Хроно">◷</button><button data-job="interact" aria-label="Взаимодействие">E</button></div>
  </div>
 </div>
 <section id="a1-paper" class="a1-paper" hidden role="dialog" aria-modal="true" aria-labelledby="a1-paper-title">
  <div class="a1-paper-top"><span>РАЙОН 09 / ДЕЛО МАРАТА К.</span><button id="a1-paper-close" type="button" aria-label="Закрыть дело">×</button></div>
  <h1 id="a1-paper-title"></h1><div id="a1-paper-content"></div><div id="a1-paper-buttons"></div>
 </section>`);
 const nodes=new Map([...game.querySelectorAll<HTMLElement>('[id^="a1-"]')].map(node=>[node.id.slice(3),node]));
 const el=<T extends HTMLElement=HTMLElement>(id:string)=>nodes.get(id) as T;
 const setText=(node:HTMLElement,value:string)=>{if(node.textContent!==value)node.textContent=value};
 const setHidden=(node:HTMLElement,value:boolean)=>{if(node.hidden!==value)node.hidden=value};
 const chargeBar=el('charge').querySelector('progress')!,cueText=el('cue').querySelector('span')!,cueKey=el('cue').querySelector('kbd')!;
 const c=el<HTMLCanvasElement>('screen').getContext('2d',{alpha:false})!,pc=el<HTMLCanvasElement>('portrait').getContext('2d')!;
 c.imageSmoothingEnabled=pc.imageSmoothingEnabled=false;
 let chapter:Chapter='prologue',tick=0,age=0,elapsed=0,beat=0;
 let chip:Chip='quiet',news=false,pack=false,ada=false,honesty=0,truth=false,combat:CombatState|null=null;
 let x:number=ACT1_STREET.start,y:number=ACT1_STREET.floor,vy=0,facing:1|-1=1,ground=true,moveTicks=0,jumpWas=false,streetBuffer=0,coyote=0;
 let current:readonly Line[]=[],lineAt=0,choices:Choice[]=[],complete:(()=>void)|null=null,dialogueKey='',cutKey='',cutAt=0,lastAudioCut='',cutLetterbox=false,previousLetterbox=false;
 let glassesOff=false;
 let lock=false, notice='',noticeUntil=0,fxEvent='',fxAt=-1000,muted=false,volume=.82,reduced=reduceQuery.matches;
 let memorySubject:'charm'|'backpack'='charm';
 let previous=performance.now(),acc=0;
 let lastShot='wide_room';
 const exposure=createActOneExposure();
 let chronoAt=-10000,chronoX=0,chronoY=0;
 const sound=new ActOneAudio(),aftermath=createActOneAftermath();let lastChrono=false,chronoBlend=0,lastStepBook=0,lastAmbience='',lastAmbienceTick=-10,idleSince=0,waterAt=-500,streetDir=0;
 
 const sources=new Map<string|number,Job>(),queued=new Set<Job>();
 // Held aliases remain independent (e.g. D + Right or touch + keyboard).
 // The mouse chooses a point; J deliberately disregards a parked mouse.
 let aimPoint:AimPoint|null=null,pointerLead=false,aimFromPoint=false,mouseReticle=false;
 const aimKeys=new Set<string|number>(),pendingAimKeys=new Set<string|number>();
 const audit=query.has('test')?[] as {type:string;x:number;y:number;id?:string;kind?:string;room:number;at:number;chrono:boolean}[]:null;
 function setActionLead(j:Job,fromPoint:boolean){
  if(j==='attack'||j==='throw')aimFromPoint=fromPoint;
  if(j==='attack')pointerLead=fromPoint;
 }
 const heldUp=()=>aimKeys.size>0||pendingAimKeys.size>0;
 getPreference();sound.setMuted(muted);sound.setVolume(volume);
 function getPreference(){try{muted=localStorage.getItem(KEY+':mute')==='1';const v=localStorage.getItem(KEY+':volume');if(v!==null)volume=clamp(safe(Number(v),.82),0,1);reduced=reduceQuery.matches||localStorage.getItem(KEY+':reduce')==='1'}catch{}}
 reduceQuery.addEventListener('change',getPreference);
 const HELD=()=>Object.fromEntries([...sources.values(),...queued].map(j=>[j,true])) as Partial<CombatInput>;
 function clear(){sources.clear();queued.clear();aimKeys.clear();pendingAimKeys.clear();aimPoint=null;aimFromPoint=pointerLead=mouseReticle=false;jumpWas=false;acc=0}
 function focus(){game.focus({preventScroll:true})}
 function patch(v:Checkpoint){
  chip=v.chip;x=clamp(safe(v.streetX,ACT1_STREET.start),12,ACT1_STREET.width-12);news=v.news===true;pack=v.pack===true;ada=v.ada===true;honesty=clamp(safe(v.honesty,0),0,5);truth=v.truth===true;
  combat=v.combat?rehydrateCombat(v.combat):null;elapsed=clamp(safe(v.elapsed,0),0,8640000);chapter=v.chapter;y=ACT1_STREET.floor;
 }
 if(!query.has('fresh'))try{const v=checkedCheckpoint(localStorage.getItem(KEY));if(v)patch(v)}catch{}
 function store(where:Checkpoint['chapter']){
  const data:Checkpoint={v:1,chip,chapter:where,streetX:x,news,pack,ada,honesty,truth,combat:combat?sameJSON(combat):null,elapsed};
  try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}
 }
 function jumpTo(next:Chapter){chapter=next;age=0;clear();idleSince=tick;if(next==='door'||next==='escape'){noticeUntil=0;}dialogueKey='';if(next!=='protocol'&&!lock)focus()}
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
  if(lock||chapter==='rewind')return;
  if(chapter==='prologue'){startIntro();return}
  if(choices.length)return;
  if(chapter==='escape'){if(age>=210)startReview();return}
  if(!current.length||!['intro','talk','rewind','review'].includes(chapter))return;
  if(lineAt+1<current.length){lineAt++;dialogueKey='';return}
  const f=complete;complete=null;current=[];f?.();
 }
 function choose(id:string){
  if(lock)return;const opt=choices.find(a=>a.id===id);if(!opt)return;
  choices=[];current=[];opt.pick();
 }
 function startIntro(){
  effect('rec');show(story.introLines.slice(0,-1),()=>ask(story.introLines.at(-1)!,story.interruptChoices.map(o=>({id:o.id,label:o.label,pick:()=>answer(o.id)})),'interrupt'),'intro');
 }
 function answer(id:string){
  if(id==='notMine')honesty++;
  show([...story.interruptLines(id==='mine'||id==='notMine'?id:'silence'),...story.medicalLead],()=>{jumpTo('implant');openPaper(true)},'intro');
 }
 function returnStreet(){current=[];choices=[];jumpTo('street');store('street')}
 const seeStreet=()=>{lock=false;el('paper').hidden=true;returnStreet()};
 function talkAda(){
  show(story.interactionLines.ada.slice(0,-1),()=>ask(story.interactionLines.ada.at(-1)!,story.adaOptions.map(o=>({id:o.id,label:o.label,pick:()=>adaReply(o.id)}))));
 }
 function adaReply(id:string){
  const branch=id==='pressure'||id==='family'?id:'promise';
  const outcome=story.adaOutcome(branch);
  if(!ada)honesty+=outcome.honesty;
  if(outcome.glitch){memorySubject='backpack';effect('memory')}
  ada=outcome.keyCard;
  show([...story.adaLines(branch),...(branch==='family'?story.interactionLines.familyEcho:[])],()=>{message('Ключ-карта у Марата. Служебный вход справа.');returnStreet()});
 }
 function roomStart(){
  resetActOneAftermath(aftermath);resetActOneExposure(exposure);chronoAt=-10000;chronoBlend=0;
  if(fxEvent==='rewind')fxEvent='';
  jumpTo('heat');store('heat');if(combat)message(COMBAT_ROOMS[combat.room].name,80);
 }
 type Hot={x:number;y:number;label:string;go:()=>void;alpha?:number};
 function streetHot():Hot|null{
  if(!ground)return null;
  const targets:Hot[]=[
   {x:ACT1_STREET.terminal,y:145,label:news?'Снова прочесть сводку':'Прочесть сводку',go:()=>{news=true;show(story.interactionLines.news,returnStreet)}},
   {x:ACT1_STREET.bag,y:164,label:pack?'Осмотреть рюкзак снова':'Осмотреть армейский рюкзак',go:()=>{pack=true;show(story.interactionLines.pack,returnStreet)}},
   {x:ACT1_STREET.ada,y:145,label:ada?'Поговорить с Адой':'Поговорить с Адой',go:talkAda},
   {x:ACT1_STREET.door,y:135,label:ada?'Открыть служебный вход':'Нужна ключ-карта Ады',go:()=>{if(ada){combat=createCombat(chip);effect('rain');store('heat');jumpTo('door')}else message('Ада у киоска может открыть узел «Тепло».')}},
  ];
  return targets.find(t=>Math.abs(t.x-x)<28)??null;
 }
 function startReview(){
  if(!combat)return;effect('rec');
  const stat=statOf();
  show(story.legalReview(stat),()=>{
   if(!stat.hasCharm){finishReview([]);return}
   ask(story.familyQuestion[0],story.familyOptions.map(o=>({id:o.id,label:o.label,pick:()=>{
    truth=o.truth;if(truth)honesty++;finishReview(story.familyReview(statOf(),truth).slice(1));
   }})),'review');
  },'review');
 }
 function finishReview(lines:readonly Line[]){
  const last=story.finalReview(statOf(),truth).at(-1)!;
  show([...lines,last],()=>{effect('stop');jumpTo('protocol');store('protocol');openPaper(false)},'review')
 }
 function statOf(){
  const t=combat?combatTotals(combat):{kills:0,knockouts:0,slips:0,evidence:false,charm:false};
  return {kills:t.kills,stuns:t.knockouts,retries:t.slips,hasLog:t.evidence,hasCharm:t.charm,honesty};
 }
 function button(label:string,callback:()=>void,parent:HTMLElement,id?:string){
  const b=document.createElement('button');b.type='button';b.textContent=label;if(id)b.id=id;b.onclick=callback;parent.append(b);return b;
 }
 function ptext(parent:HTMLElement,label:string,cls=''){const p=document.createElement('p');p.textContent=label;if(cls)p.className=cls;parent.append(p)}
 function openPaper(required=false){
  clear();lock=true;el('dossier').setAttribute('aria-expanded','true');el('paper').hidden=false;el('paper-close').hidden=required||chapter==='protocol';
  const b=el('paper-buttons'),p=el('paper-content');b.replaceChildren();p.replaceChildren();
  const final=chapter==='protocol';el('paper-title').textContent=final?'Протокол сеанса №1':required?'Медкарта · стартовый имплант':'Папка дела · Кассета I';
  const stat=statOf();
  if(final){
   const result=story.protocol(stat,truth);
   ptext(p,result.stamp,'a1-stamp a1-stamp-'+result.tone);ptext(p,'Вектор: '+result.vector);
   ptext(p,`Убито: ${stat.kills} • Оглушено: ${stat.stuns} • Проговорок: ${stat.retries}`);
   ptext(p,'Дроны и камера не входят в счёт жертв.');
   ptext(p,stat.hasLog?chapterClue:'Лог термодатчика не приобщён.');
   if(stat.hasCharm)ptext(p,'Личная вещь: оплавленный брелок.');
   if(result.personalVector)ptext(p,'Личная линия: '+result.personalVector);
   button('Перейти к Акту II',()=>{
    const next=new URL(location.href);next.search='?act=2&from=tape1';next.searchParams.set('chip',chip);
    if(ada)next.searchParams.set('witness','1');if(stat.hasLog)next.searchParams.set('log','1');location.href=next.href;
   },b,'a1-act-two');
   button('Переиграть кассету',()=>{try{localStorage.removeItem(KEY)}catch{};const url=new URL(location.href);url.search='?fresh';if(query.has('test'))url.searchParams.set('test','expanded');location.href=url.href;},b,'a1-replay');
  }else{
   ptext(p,stat.hasLog?chapterClue:'Вещдок: журнал пока не приобщён.');
   if(stat.hasCharm)ptext(p,'Воспоминание: оплавленный брелок.');
   ptext(p,`Активный имплант: ${chip==='quiet'?'Тихий шаг':'Берсерк-М2'}`);
   if(required||chapter==='street'){
    for(const card of story.implantCards)button(card.label+' · '+card.badge,()=>{
     chip=card.id==='force'?'force':'quiet';if(required)seeStreet();else{store('street');openPaper()}
    },b,'a1-chip-'+card.id);
   }
   if(required)for(const card of story.implantCards)ptext(p,card.detail);
   if(!required){
    button(muted?'Включить звук':'Без звука',()=>{muted=!muted;sound.setMuted(muted);try{localStorage.setItem(KEY+':mute',muted?'1':'0')}catch{}openPaper()},b);
    button(reduced?'Обычные эффекты':'Меньше движения',()=>{reduced=!reduced;try{localStorage.setItem(KEY+':reduce',reduced?'1':'0')}catch{}openPaper()},b);
    const label=document.createElement('label');label.textContent='Громкость ';
    const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='1';slider.step='.05';slider.value=String(volume);
    slider.setAttribute('aria-label','Громкость');slider.oninput=()=>{volume=Number(slider.value);sound.setVolume(volume);try{localStorage.setItem(KEY+':volume',String(volume))}catch{}};
    label.append(slider);p.append(label);
    if(combat&&chapter==='heat'){
     const guide=document.createElement('details');
     const title=document.createElement('summary');title.textContent='Памятка: узел «Тепло»';guide.append(title);
     ptext(guide,'ЛКМ — выпад к курсору. J — по направлению WASD или стрелок. Попал или отбил импульс — следующий удар готов сразу.');
     ptext(guide,'ПКМ / K — удерживай для Хроно ×¼. Shift — подкат. На стене нажми прыжок повторно, чтобы оттолкнуться.');
     ptext(guide,'E — открыть дверь или поднять предмет. Q — бросить. Дверь можно выбить ударом или подкатом, а поворотный вентиль открывается ударом.');
     p.append(guide);
    }
    if(combat&&chapter==='heat')button('Начать комнату заново',()=>{
     const board=el('paper-buttons');board.replaceChildren();
     ptext(board,'Только текущая попытка будет сброшена.');
     button('Да, начать комнату заново',()=>{if(combat){retryCombat(combat);closePaper();roomStart()}},board);
     button('Отмена',()=>openPaper(),board);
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
 if((chapter as Chapter)==='protocol')openPaper();

 const keyDown=(e:KeyboardEvent)=>{
  void sound.unlock();
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const target=e.target as HTMLElement|null;
  if(e.code==='Escape'){e.preventDefault();if(lock)closePaper();else openPaper(chapter==='implant');return}
  if(e.code==='Tab'&&!lock){e.preventDefault();if(!e.repeat)openPaper(chapter==='implant');return}
  if(lock){
   if(e.code==='Tab'){
    const focusables=[...el('paper').querySelectorAll<HTMLButtonElement>('button:not([hidden])')];
    const i=focusables.indexOf(document.activeElement as HTMLButtonElement);
    if(focusables.length&&(e.shiftKey?i<=0:i===focusables.length-1)){e.preventDefault();focusables[e.shiftKey?focusables.length-1:0].focus()}
   }
   if(chapter==='implant'&&(e.code==='Digit1'||e.code==='Digit2')&&!e.repeat){e.preventDefault();chip=e.code==='Digit2'?'force':'quiet';seeStreet()}
   return;
  }
  if(choices.length){
   if(e.code==='ArrowUp'||e.code==='ArrowDown'){
    e.preventDefault();const nodes=[...el('choices').querySelectorAll('button')];
    const at=nodes.indexOf(document.activeElement as HTMLButtonElement),step=e.code==='ArrowDown'?1:-1;
    nodes[at<0?(step>0?0:nodes.length-1):(at+step+nodes.length)%nodes.length]?.focus();
    return;
   }
   if(/^Digit[123]$/.test(e.code)&&!e.repeat){e.preventDefault();const n=Number(e.code.slice(-1))-1;if(choices[n])choose(choices[n].id)}
   return;
  }
  if(['prologue','intro','talk','escape','review','rewind'].includes(chapter)&&['Enter','Space','KeyE'].includes(e.code)&&!target?.closest('button')){
   e.preventDefault();if(!e.repeat)advance();return;
  }
  const j=keymap[e.code];
  if(j&&(chapter==='heat'||chapter==='street')){
   e.preventDefault();
   if(!e.repeat&&!sources.has(e.code)){
    queued.add(j);setActionLead(j,j==='throw'&&pointerLead);
    if(e.code==='KeyW'||e.code==='ArrowUp'){aimKeys.add(e.code);pendingAimKeys.add(e.code)}
   }
   sources.set(e.code,j);
  }
 };
 addEventListener('keydown',keyDown);
 addEventListener('keyup',e=>{sources.delete(e.code);aimKeys.delete(e.code)});
 addEventListener('blur',clear);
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
  if(chapter==='heat'&&(e.button===0||e.button===2)){
   if(e.pointerType==='mouse')return; // native mouse events below account for overlapping buttons
   e.preventDefault(); // a tap must not also synthesize a second compatibility mouse attack
   const j=e.button===0?'attack':'chrono';
   rememberPoint(e);setActionLead(j,true);sources.set('world:'+e.pointerId+':'+e.button,j);queued.add(j);focus();
  }else if(e.button===0&&!choices.length){advance()}
 });
 // Pointer Events report only the first down and final up when two mouse
 // buttons overlap. Native mouse events carry each edge: RMB can stay held
 // while the player repeatedly uses LMB to parry in Chrono.
 game.addEventListener('mousedown',e=>{
  if(chapter!=='heat'||lock||e.button!==0&&e.button!==2||(e.target as Element).closest('button'))return;
  const j=e.button===0?'attack':'chrono';
  const at=pointOnFrame(e.clientX,e.clientY,c.canvas.getBoundingClientRect());
  if(at){aimPoint=at;pointerLead=mouseReticle=true}
  setActionLead(j,true);sources.set('mouse'+e.button,j);queued.add(j);focus();
 });
 addEventListener('mouseup',e=>{
  sources.delete('mouse'+e.button);
  for(const k of sources.keys())if(typeof k==='string'&&k.startsWith('world:')&&k.endsWith(':'+e.button))sources.delete(k);
 });
 addEventListener('pointerup',e=>{sources.delete('world:'+e.pointerId+':'+e.button);if(e.pointerType==='mouse'&&e.buttons===0){sources.delete('mouse0');sources.delete('mouse2')}});
 addEventListener('pointercancel',e=>{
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
  if(streetDir!==0&&streetDir!==dir&&ground){waterAt=tick;sound.play('splash')}streetDir=dir;
  if(dir){facing=dir>0?1:-1;moveTicks++;if(ground&&tick-lastStepBook>14){sound.play('foot-asphalt');lastStepBook=tick}}else moveTicks=0;
  x=clamp(x+dir*(i.crouch?.8:moveTicks<21?1.36:2.12),13,ACT1_STREET.width-13);
  coyote=ground?5:Math.max(0,coyote-1);
  streetBuffer=i.jump&&!jumpWas?6:Math.max(0,streetBuffer-1);jumpWas=!!i.jump;
  if(coyote&&streetBuffer){vy=-5.6;ground=false;coyote=streetBuffer=0;}
  vy=Math.min(5,vy+.27);y+=vy;
  if(y>=ACT1_STREET.floor){y=ACT1_STREET.floor;vy=0;ground=true;if(!wasGrounded){waterAt=tick;sound.play('splash')}}
 }
 function heatStep(i:Partial<CombatInput>){
  if(!combat)return;
  if(i.attack||i.throw){
   const p=combat.player;
   const aim=aimFromPoint&&aimPoint?aimAtPoint(aimPoint,combatCameraX(combat),p.x,p.y,p.crouched,p.facing):
    keyboardDirection(Number(!!i.right)-Number(!!i.left),Number(!!i.crouch)-Number(heldUp()),p.facing);
   Object.assign(i,aim);
  }
  const events=stepCombat(combat,i);
  if(audit){for(const e of events){audit.push({...e,room:combat.room,at:tick,chrono:combat.chronoActive});if(audit.length>160)audit.shift()}}
  const room=COMBAT_ROOMS[combat.room];
  for(const cue of stepActOneAftermath(aftermath,{room:combat.room,floor:room.floor,clockMs:tick*dt,worldClockMs:combat.worldTime*dt,chip:combat.chip,events,reducedMotion:reduced,wallBounds:{left:0,right:room.width},platforms:room.platforms}))sound.play(cue);
  playActOneAftermathAudio(sound,events);
  const struck=events.some(e=>e.type==='hit');
  for(const e of events){
   switch(e.type){
    case 'dash':effect('dash');break;
    case 'panel':message('Питание снято. Дроны и камера отключены.');break;
    case 'attack':if(!struck)effect(chip==='quiet'?'stun':'lethal');break;
    case 'hit':effect(chip==='quiet'?'stun':'lethal');break;
    case 'parry':effect('deflect');break;
    case 'evidence':effect('evidence');show(story.interactionLines.log,()=>jumpTo('heat'));return;
    case 'charm':memorySubject='charm';effect('memory');show([...story.interactionLines.charm,...story.interactionLines.flashback],()=>jumpTo('heat'));return;
    case 'slip':{
     effect('rewind');
     const remarks=['Ещё раз.','Не этот кадр.','До двери.','С самого звука.','Здесь пропуск.','Вернёмся.'];
     current=[{speaker:'Воронова',text:remarks[(combat.slips-1)%remarks.length]}];
     choices=[];lineAt=0;complete=null;jumpTo('rewind');return;
    }
    case 'exit':
     if(advanceCombatRoom(combat)){
      effect('rain');jumpTo('escape');store('escape');
     }else{effect('door');roomStart()}
     return;
    case 'clear':message('Проход свободен. Проверь помещение перед выходом.');break;
    case 'block':if(e.id==='door')message(combatExitHint(combat)||'Выход пока закрыт.');break;
   }
  }
 }
 function simulation(){
  if(lock)return;
  tick++;age++;elapsed++;
  const i=HELD();
  if(i.left||i.right||i.jump||i.attack||i.dash||!(combat&&chapter==='heat'?combat.player.grounded:ground))idleSince=tick;
  if(chapter==='prologue'){
   beat=Math.min(story.prologueCaptions.length-1,Math.floor(age/300));
   if(age>=300*story.prologueCaptions.length)startIntro();
  }else if(chapter==='interrupt'&&age*dt>=story.interruptWindowMs)answer('silence');
  else if(chapter==='street')streetStep(i);
  else if(chapter==='door'&&age>=180){effect('door');roomStart();}
  else if(chapter==='heat')heatStep(i);
  else if(chapter==='rewind'&&age>=36&&combat){current=[];retryCombat(combat);roomStart()}
  else if(chapter==='escape'){if(age===180)effect('blast');if(age>=260)startReview()}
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
  const params={pose,frame,age:tick,facing:dir,chip,armed,reduce:reduced,airborne:!isGround,...armAim};
  if(chapter==='street'||chapter==='escape'||(chapter==='talk'&&!combat))reflect(footX,footY,params);
  if(chapter==='heat'&&combat){
   const p=combat.player;
   paintActOneGhosts(c,exposure,{x:p.x,y:p.y,cameraX:combatCameraX(combat),tick,chrono:combat.chronoActive,reducedMotion:reduced,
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
  for(const g of combat.guards)paintGuard(c,g,camera,combat.worldTime,reduced);
  for(const q of combat.projectiles)paintActOneTracer(c,{x:q.x-camera,y:q.y,vx:q.vx,vy:q.vy,reflected:q.reflected,chrono:combat.chronoActive,reducedMotion:reduced});
 }
 function drawWorld(){
  let hot:Hot|null=null,camera=0;
  if(chapter==='prologue'){
   paintActOnePrologue(c,beat,tick,reduced);
  }else if(chapter==='door'||chapter==='escape'){
   const warm=chapter==='escape'&&age>=180?actOneBlastWarmth((age-180)*dt,reduced):0;
   const sceneCam=ACT1_STREET.width-W;
   paintActOneStreet(c,sceneCam,tick,reduced,warm);
   if(chapter==='door'){
    const px=ACT1_STREET.door-sceneCam-19;
    model(px,ACT1_STREET.floor,1,0,true,0);
    if(age>84&&age<116)drawRect(c,'#8ad7d7',px+2,ACT1_STREET.floor-29,1,1);
    if(age>144&&age<178){
     c.save();c.globalAlpha=reduced?.26:(age-144)/49;
     drawRect(c,'#0a111f',0,0,W,H);c.restore();
    }
   }else model(W-100+clamp(age/7,0,36),ACT1_STREET.floor,1,age<212?age:0,true,0);
   const enterBars=reduceBars(age,reduced);
   drawRect(c,'#050508',0,0,W,enterBars);drawRect(c,'#050508',0,H-enterBars,W,enterBars);
  }else if(['intro','interrupt','implant','review','protocol','rewind'].includes(chapter)){
   const item=current[lineAt],who=item?.speaker==='Марат'?'marat':'doctor';
   const cue=chapter+'|'+lineAt+'|'+(item?.text??'');
   const direction=getActOneCutDirection(item,lineAt,chapter==='rewind'?'rewind':'interview');lastShot=direction.shot;
   if(cue!==cutKey){cutKey=cue;cutAt=tick;lastAudioCut='';previousLetterbox=cutLetterbox;cutLetterbox=!!direction.letterbox}
   const cutMs=(tick-cutAt)*dt;
   if(item?.direction==='remove-glasses'&&(cutMs>=380||reduced))glassesOff=true;
   if(!lock&&tick>0){
    for(const a of actOneCutAudio(direction)){
     if(a.cue==='ptsd-flash'&&reduced)continue;
     if(cutMs>=a.atMs&&!lastAudioCut.includes(a.cue)){lastAudioCut+=a.cue+';';sound.play(a.cue)}
    }
   }
   renderActOneCinematic(c,{direction,elapsedMs:cutMs,clockMs:tick*dt,speaker:who,
    typing:!reduced&&!!item&&cutMs<(item.text.length*22),evidence:getActOneCutEvidence(item),letterTick:Math.min(item?.text.length??0,Math.floor(cutMs/22)),recording:chapter!=='protocol'&&item?.direction!=='turn-off-recorder',
    doctorGlassesOff:glassesOff,rewinding:chapter==='rewind',reduced,previousLetterbox});
  }else if(combat&&(chapter==='heat'||chapter==='talk')){
   const room=COMBAT_ROOMS[combat.room],p=combat.player;
   camera=Math.floor(clamp(p.x-150,0,room.width-W));
   const [dx,dy]=actOneAftermathShake(aftermath,reduced);
   if(dx||dy)drawRect(c,'#07090e',0,0,W,H);
   c.save();c.translate(dx,dy);paintActOneRoom(c,combat.room,room,camera,combat.worldTime,reduced);
   paintCombatEnvironment(c,combat,camera,reduced);
   paintActOneAftermath(c,aftermath,{cameraX:camera,clockMs:tick*dt,reducedMotion:reduced,pass:'back'});
   paintActOneDrones(c,combat.drones,combat.panel,camera,combat.worldTime,reduced);
   actors(camera);
   const livePose=model(p.x-camera,p.y,p.facing,p.moveTicks,p.grounded,p.vy,p.dashTicks,p.attackTicks,p.crouched,true);
   paintCombatEnvironmentFront(c,combat,camera,reduced);
   paintActOneAftermath(c,aftermath,{cameraX:camera,clockMs:tick*dt,reducedMotion:reduced,pass:'front',
    hero:{x:p.x,y:p.y,paint:(scratch,fx,fy)=>drawHeavyMarat(scratch,fx,fy,livePose)}});
   c.restore();

   const action=combatInteraction(combat);
   const object=room.interactables.find(o=>o.id===action);
   if(object){
    hot={x:object.x,y:object.y-17,label:object.id==='evidence'?'Прочесть лог':'Осмотреть брелок',go:()=>{}};
   }else if(action==='hack'&&combat.panel){
    hot={x:combat.panel.x,y:combat.panel.y-20,label:'Отключить охрану · удерживать',go:()=>{}};
   }else if(action==='descend'){
    hot={x:room.exitX,y:p.y-40,label:'Спуститься к выходу',go:()=>{}};
   }else if(action==='exit'||action==='locked'){
    hot={x:room.exitX,y:141,label:action==='locked'?'Проверить закрытую дверь':'Открыть выход',go:()=>{}};
   }
   else{
    const prompt=environmentPrompt(combat);
    if(prompt)hot={...prompt,go:()=>{}};
    const h=(!hot||prompt?.label.startsWith('[Q]'))&&combatHints(combat).find(item=>Math.abs(p.x-item.x)<110);
    if(h){
     const ax=h.x;
     if(Math.abs(p.x-ax)<108)hot={x:ax,y:h.id==='dash'?h.y-14:h.y,label:h.text,go:()=>{},alpha:h.alpha};
    }
   }
  }else{
   camera=Math.floor(clamp(x-150,0,ACT1_STREET.width-W));
   paintActOneStreet(c,camera,tick,reduced);
   const ax=ACT1_STREET.ada-camera;
   if(ax> -20&&ax<W+20)drawCharacter(c,ax,ACT1_STREET.floor,{kind:'ada',tick,reduce:reduced,near:Math.abs(ACT1_STREET.ada-x)<25} as Parameters<typeof drawCharacter>[3]);
   model(x-camera,y,facing,moveTicks,ground,vy,0,0,!!HELD().crouch);
   paintActOneRainContact(c,{clockMs:tick*dt,x:x-camera,y,uncovered:Math.abs(x-ACT1_STREET.ada)>55,reducedMotion:reduced});
   if(!reduced&&tick-waterAt>=0&&tick-waterAt<12){
    const a=tick-waterAt;
    for(let j=0;j<6;j++)drawRect(c,j%2?'#536771':'#80a3ac',x-camera+(j-3)*(a/3+2),ACT1_STREET.floor-2-Math.max(0,5-Math.abs(a-5))-j%2,1,1);
   }
   hot=streetHot();
  }
  if(chapter==='talk'){
   const item=current[lineAt],key='world|'+lineAt+'|'+(item?.text??'');
   if(key!==cutKey){cutKey=key;cutAt=tick;lastAudioCut=''}
   const direction=getActOneCutDirection(item,lineAt,'world'),cutMs=(tick-cutAt)*dt;
   if(actOneCutFlashVisible(direction,cutMs,reduced)){
    if(!lastAudioCut){sound.play('ptsd-flash');lastAudioCut='flash'}
    renderActOneCinematic(c,{direction:{...direction,shot:'ptsd_flash'},elapsedMs:cutMs,clockMs:tick*dt,reduced});
   }
  }
  const cueTag=fxEvent==='door'?'rec':fxEvent;
  const chronoMs=(tick-chronoAt)*dt;
  paintActOneFx(c,{suppressCombatOverlay:chapter==='heat',chronoStart:chapter==='heat'&&chronoMs>=0&&chronoMs<320?{elapsedMs:chronoMs,x:chronoX-camera,y:chronoY}:undefined,clockMs:tick*dt,cue:isActOneFxCue(cueTag)?cueTag:undefined,elapsedMs:(tick-fxAt)*dt,chrono:!!combat?.chronoActive&&chapter==='heat',chronoBlend:chapter==='heat'?chronoBlend:0,reducedMotion:reduced,memorySubject,x:(combat?.player.x??x)-camera,y:combat?.player.y??y,facing:combat?.player.facing??facing});
  const sight=chapter==='heat'&&!lock&&mouseReticle&&pointerLead&&!!aimPoint&&aimPoint.x>=5&&aimPoint.x<W-5&&aimPoint.y>=5&&aimPoint.y<H-5;
  game.classList.toggle('a1-sighted',sight);
  if(sight&&aimPoint){
   // Native pixel sight, drawn after grading so it remains legible on either tint.
   const u=Math.round(aimPoint.x),v=Math.round(aimPoint.y),color=chip==='quiet'?'#adf0ea':'#ffd0a8';
   for(const [dx,dy,w,h] of [[-4,0,2,1],[3,0,2,1],[0,-4,1,2],[0,3,1,2]]){
    drawRect(c,'#0d142399',u+dx-1,v+dy-1,w+2,h+2);drawRect(c,color,u+dx,v+dy,w,h);
   }
  }
  const cue=el('cue');cue.hidden=!hot||chapter==='talk'||lock;
  if(hot&&!cue.hidden){
   if(chapter==='heat'&&combat&&Math.abs(hot.x-combat.player.x)<48){
    const foot=combat.player.y;
    if(hot.y>foot-44&&hot.y<=foot+6)hot={...hot,y:foot-47};
   }
   cue.style.opacity=String(hot.alpha??1);cue.style.left=clamp((hot.x-camera)/W*100,13,87)+'%';cue.style.top=(hot.y/H*100)+'%';
   const hint=hot.label.match(/^\[([^\]]+)\]\s*(.*)$/);
   setText(cueKey,hint?.[1]??'E');setText(cueText,hint?.[2]??hot.label);
  }
 }
 function refresh(){
  const label=chapter==='heat'&&combat?COMBAT_ROOMS[combat.room].name:names[chapter];
  const heat=chapter==='heat'&&!!combat&&!lock;
  game.classList.toggle('a1-in-combat',heat);game.classList.toggle('a1-rewind',chapter==='rewind');
  setText(el('room'),label);setHidden(el('room'),chapter==='door');setHidden(el('top'),chapter==='door');
  const seconds=Math.floor(elapsed/60);setText(el('time'),String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'));
  setHidden(el('goal'),tick>=noticeUntil||lock);setText(el('goal'),notice);
  setHidden(el('touch'),(chapter!=='street'&&chapter!=='heat')||lock);
  setHidden(el('charge'),!heat);
  const level=combat?.charge??0;if(chargeBar.value!==level)chargeBar.value=level;
  const active=heat&&!!combat?.chronoActive;
  el('charge').classList.toggle('is-active',active);el('charge').classList.toggle('pulse',active&&!reduced);
  setText(el('charge-name'),active?'ХРОНО ×¼':'ХРОНО');
  const carried=combat?.env?.props.find(p=>p.id===combat?.env?.held);
  setHidden(el('hand'),!heat||!carried);
  if(carried)setText(el('hand'),'[Q] '+({bottle:'БУТЫЛКА',wrench:'КЛЮЧ',pipe:'ТРУБА'}[carried.kind]));
  const caption=el('caption');caption.hidden=chapter!=='prologue'&&chapter!=='escape';
  el('caption-next').hidden=chapter==='escape'&&age<210;
  if(!caption.hidden){el('caption-kicker').textContent=chapter==='prologue'?'JUDGEMENT DAY / КАССЕТА I':'ХРОНОЛОГИЯ / ПОСЛЕ ВЫХОДА';el('caption-line').textContent=chapter==='prologue'?story.prologueCaptions[beat]:age>=180?'Узел «Тепло» остался за спиной.':''}
  const item=current[lineAt];const live=!!item&&['intro','interrupt','talk','rewind','review'].includes(chapter)&&!lock;
  el('dialog').hidden=!live;const portrait=el<HTMLCanvasElement>('portrait');
  if(live){
   const key=chapter+'|'+lineAt+'|'+item.text+'|'+choices.map(x=>x.id).join(',');
   if(key!==dialogueKey){
    dialogueKey=key;el('speaker').textContent=item.speaker;el('line').textContent=item.text;
    const elChoices=el('choices');elChoices.replaceChildren();
    choices.forEach((a,i)=>button((i+1)+' · '+a.label,()=>choose(a.id),elChoices,'a1-choice-'+a.id));
    el('next').hidden=choices.length>0||chapter==='rewind';
   }
   if(chapter==='interrupt')el('speaker').textContent=item.speaker+' · '+Math.max(1,Math.ceil((story.interruptWindowMs-age*dt)/1000))+' с';
   portrait.hidden=chapter!=='talk'||!['Ада','Марат'].includes(item.speaker);
   if(!portrait.hidden)drawWorldPortrait(pc,{kind:item.speaker==='Ада'?'ada':'marat',talk:reduced?0:Math.floor(tick/6)%3,tick,ms:tick*dt,reduced});
  }
 }
 function loop(now:number){
  const elapsedMs=Math.min(75,Math.max(0,now-previous));previous=now;
  if(!lock&&!document.hidden){acc+=elapsedMs;while(acc>=dt){acc-=dt;simulation()}}
  const lamp=['intro','interrupt','implant','review','protocol','rewind'].includes(chapter);
  const drone=chapter==='heat'&&combat?combat.drones.filter(d=>!d.disabled&&Math.abs(d.x-combat!.player.x)<180).length:0;
  const amb=String(lamp)+'|'+drone+'|'+String(lock||document.hidden);
  if(amb!==lastAmbience||tick-lastAmbienceTick>=6){lastAmbience=amb;lastAmbienceTick=tick;sound.setAmbience({lamp,drone:drone ? .46 : 0,clockMs:tick*dt,paused:lock||document.hidden})}
  drawWorld();refresh();requestAnimationFrame(loop);
 }
 if(query.has('test'))Object.defineProperty(window,'judgementCassette',{get:()=>({chapter,tick,age,x,y,chip,news,pack,ada,honesty,truth,combat,lock,stat:statOf(),shot:lastShot,events:audit?.slice(),effects:{casings:aftermath.casings.length,marks:aftermath.marks.length,shocks:aftermath.shocks.length}})});
 focus();requestAnimationFrame(loop);
}
