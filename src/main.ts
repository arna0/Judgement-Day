import './style.css'
import {installExpandedAct} from './act-one-app.ts'
import {getReadability} from './readability.ts'
import {createHeroFxState,stepHeroFx} from './hero-fsm.ts'
import {confirmedVisualStrike} from './visual-strike.ts'
import {cameraOffsetPercent,npcAt,streetLines,panelPercent,type StreetLine} from './street-dialogue.ts'
import {drawWorldPortrait} from './world-portraits.ts'
import {mountPaperDossier} from './paper-dossier.ts'
import {dialogueInput,typeAt,formatTape,placement} from './hud-model.ts'
import {HeldInput} from './held-input.ts'
import {create,start,startActTwo,enter,tick,interact,select,close,pumpY,autoWindowOpen,requestDash,atPumpStop,type Input} from './game.ts'
import {render} from './render.ts'
import {renderActTwo} from './act-two-art.ts'
import {renderNeonInterview} from './neon-interview.ts'
import {resetCharacterEffects} from './characters.ts'
import {interview,nightInterview,recap,recapActTwo,slipLine} from './text.ts'
import {TapeAudio} from './sound.ts'
import {loadSave,writeSave,clearSave,type Persisted} from './save.ts'

function bootLegacy(){
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const game=$('game'), canvas=$<HTMLCanvasElement>('screen'), hud=$('hud'), dossier=$('dossier');
mountPaperDossier(dossier);
const streetRoot=$('street-talk'),streetSpeaker=$('street-speaker'),streetText=$('street-line'),streetCaret=$('street-caret');
const leftPortrait=$<HTMLCanvasElement>('head-marat').getContext('2d'),rightPortrait=$<HTMLCanvasElement>('head-ada').getContext('2d');
const maybeContext=canvas.getContext('2d',{alpha:false});
if(!maybeContext)throw new Error('Canvas 2D недоступен');
const ctx=maybeContext;
const dialogue=$('dialogue'),line=$('line'),speaker=$('speaker'),caret=$('advance-caret'),spoken=$('story-full');
const mission=$('mission'),objective=$('objective'),nearAction=$('near-action'),nearKey=$('near-key'),nearLabel=$('near-label');
const dossierButton=$<HTMLButtonElement>('dossier-toggle'),dossierClose=$<HTMLButtonElement>('dossier-close');
const quiet=$<HTMLButtonElement>('quiet'),force=$<HTMLButtonElement>('force'),slow=$<HTMLButtonElement>('slow');
const controls=$('controls'),energy=$<HTMLProgressElement>('energy'),chronobar=$('chrono'),rewind=$('rewind');
const mute=$<HTMLInputElement>('mute'),reduce=$<HTMLInputElement>('reduce'),gray=$<HTMLInputElement>('gray'),saveStatus=$('save-status');
const recTime=$('timecode'),tapeReel=$('reel'),memoryNote=$('memory-note');
const audio=new TapeAudio(), params=new URLSearchParams(location.search),held=new HeldInput(),input=held.input;
const pref=matchMedia('(prefers-reduced-motion: reduce)');
reduce.checked=pref.matches;gray.checked=params.has('gray');mute.onchange=()=>audio.setMuted(mute.checked);
pref.addEventListener('change',e=>{reduce.checked=e.matches});
let s=create(),reading=0,savedRevision=0,previousPhase=s.phase,previousRoom=s.room,firstSlip=false,paused=false;
let act=1,tapeMs=0,visualMs=0,last=performance.now(),acc=0,objectStamp=-Infinity,noteStamp=-Infinity;
let keyForLine='',fullLine='',letters:string[]=[],visible=0,lineStamp=0,lastGoal='',lastNote='';
let voice:'marat'|'doctor'|'other'|'none'='none';
let focusBefore:HTMLElement|null=null;
let street:readonly StreetLine[]|null=null, streetAt=0, streetStamp=0, streetVisible=0, previousStreet=-1, dismissedNpcNotice='';
let visualAttack=0, heroFx=createHeroFxState();
function sampleHero(){
 return {tick:s.frame,room:s.room,x:s.x,y:s.y,vy:s.vy,facing:s.facing,grounded:s.grounded,
  moving:input.left!==input.right&&(input.left?s.x>9:s.x<375),
  dash:s.dashTicks>0,attackSerial:visualAttack,reduce:reduce.checked}
}
let heroFrame=stepHeroFx(heroFx,sampleHero());
function refreshHero(){heroFrame=stepHeroFx(heroFx,sampleHero())}
function resetHero(){heroFx=createHeroFxState();refreshHero()}
const set=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value};
const talking=()=>s.phase==='interview'||s.phase==='review'||s.phase==='rewind'||s.phase==='done';
const advanceable=()=>s.phase==='interview'||s.phase==='review'||(s.phase==='done'&&s.room===2);
const phaseOf=()=>s.phase;

function checkpoint():Persisted{
 const data:Persisted={phase:s.phase==='rewind'?'memory':s.phase,room:s.room,chip:s.chip,ledger:{...s.ledger,slips:[...s.ledger.slips]}};
 if(s.route)data.route=s.route;
 if(s.timestamps)data.timestamps=true;
 return data;
}
function load(){
 try{
  const old=loadSave(localStorage);if(!old)return;
  s.chip=old.chip;s.ledger={...old.ledger,slips:[...old.ledger.slips]};
  s.route=old.route??null;s.timestamps=old.timestamps??false;
  if(old.phase==='memory')enter(s,old.room);else{s.phase=old.phase;s.room=old.room}
 }catch{set(saveStatus,'Сохранение недоступно: только эта сессия.')}
}
function flush(){
 if(savedRevision===s.revision)return;
 savedRevision=s.revision;
 try{if(!writeSave(localStorage,checkpoint()))throw Error('save');set(saveStatus,'')}
 catch{set(saveStatus,'Сохранение недоступно: только эта сессия.')}
}
if(!params.has('fresh'))load();
else if(params.has('test')&&params.get('act')==='2'){s.phase='done';s.room=2;s.ledger.receipt=true;startActTwo(s)}
if(params.get('act')==='2'&&params.get('from')==='tape1'&&s.room<3){s.phase='done';s.room=2;s.chip=params.get('chip')==='force'?'force':'quiet';s.ledger.receipt=true;s.ledger.witness=params.get('witness')==='1';startActTwo(s);flush()}
function interviewLines(){return s.room>=3?nightInterview:interview}
function reviewLines(){return s.room>=3?recapActTwo(s.ledger.witness,s.route):recap(s.ledger.witness,s.ledger.damage,s.ledger.slips.length>0)}
function currentLine(){
 if(s.phase==='rewind')return {speaker:firstSlip?'Марат':'Кассета',line:firstSlip?(s.room>=3?'Я запомнил стрелку. Часы были за стеклом.':slipLine):s.notice};
 if(s.phase==='done')return s.room===2?{speaker:'Конец акта I',line:'Копия в деле. Оригинал пока на столе.'}:{speaker:'Конец акта II',line:'Обе отметки в деле. Расхождение осталось открытым.'};
 return (s.phase==='review'?reviewLines():interviewLines())[reading]??{speaker:'',line:''};
}
function updateDialogue(){
 dialogue.hidden=!talking()
 if(!talking()){keyForLine='';voice='none';return}
 const item=currentLine(),key=s.phase+'|'+s.room+'|'+reading+'|'+item.line;
 if(key!==keyForLine){
  keyForLine=key;fullLine=item.line;letters=Array.from(fullLine);visible=0;lineStamp=visualMs;
  set(speaker,item.speaker);set(spoken,item.speaker+'. '+fullLine)
 }
 const name=item.speaker.toLocaleLowerCase();
 voice=name==='марат'?'marat':name==='воронова'?'doctor':name==='ада'?'other':'none';
 dialogue.dataset.voice=voice;
 visible=Math.max(visible,typeAt(letters.length,lineStamp,visualMs,reduce.checked||s.phase==='rewind'||s.phase==='done'));
 set(line,visible>=letters.length?fullLine:letters.slice(0,visible).join(''));
 caret.hidden=!advanceable()||visible<letters.length;
}
function advanceDialogue(){
 if(paused||!advanceable())return;
 audio.unlock();updateDialogue();
 if(dialogueInput(visible,letters.length)==='reveal'){
  visible=letters.length;updateDialogue();return
 }
 if(s.phase==='interview'){
  if(reading<interviewLines().length-1)reading++;else{reading=0;start(s)}
 }else if(s.phase==='review'){
  if(reading<reviewLines().length-1)reading++;else{close(s);reading=0}
 }else{reading=0;resetInput();startActTwo(s)}
 updateHud();flush()
}
function startStreet(lines:readonly StreetLine[]){
 if(!lines.length)return;
 street=lines;streetAt=0;previousStreet=-1;dismissedNpcNotice=s.notice;resetInput();acc=0;
}
function advanceStreet(){
 if(paused||!street)return;
 audio.unlock();
 const entry=street[streetAt], length=Array.from(entry.line).length;
 if(dialogueInput(streetVisible,length)==='reveal'){streetVisible=length;updateStreet();return}
 if(streetAt+1<street.length){streetAt++;updateStreet()}
 else{street=null;previousStreet=-1;resetInput();updateHud()}
}
function updateStreet(){
 streetRoot.dataset.active=String(street!==null);
 streetRoot.setAttribute('aria-hidden',String(street===null));
 document.body.dataset.street=String(street!==null);
 if(!street){canvas.style.removeProperty('--street-camera-x');return}
 const entry=street[streetAt], letters=Array.from(entry.line);
 if(previousStreet!==streetAt){
  previousStreet=streetAt;streetStamp=visualMs;streetVisible=0;
  set(streetSpeaker,entry.speaker);set(spoken,entry.speaker+'. '+entry.line)
 }
 streetRoot.dataset.side=entry.voice;
 const width=panelPercent(entry.voice,s.x)+'%';
 if(streetRoot.style.getPropertyValue('--side-width')!==width)streetRoot.style.setProperty('--side-width',width);
 const shift=cameraOffsetPercent(entry.voice,s.x).toFixed(3)+'%';
 if(canvas.style.getPropertyValue('--street-camera-x')!==shift)canvas.style.setProperty('--street-camera-x',shift);
 streetVisible=Math.max(streetVisible,typeAt(letters.length,streetStamp,visualMs,reduce.checked));
 set(streetText,letters.slice(0,streetVisible).join(''));streetCaret.hidden=streetVisible<letters.length;
 const context=entry.voice==='marat'?leftPortrait:rightPortrait;
 if(context){
  context.imageSmoothingEnabled=false;
  drawWorldPortrait(context,{kind:entry.voice,talk:streetVisible>0&&streetVisible<letters.length?1+streetVisible%3:0,
   tick:streetVisible,ms:visualMs,reduced:reduce.checked,emphasis:entry.emphasis});
 }
}
function action(){
 if(paused||street||s.phase!=='memory')return;
 audio.unlock();
 s.chronoActive=s.room===4&&input.chrono&&s.chronoEnergy>0;
 const person=npcAt(s.room,s.x,s.y), room=s.room;
 const before={room,phase:s.phase,drone:s.drone,quietFrames:s.quietFrames};
 interact(s);
 if(confirmedVisualStrike(before,s)){visualAttack++;refreshHero()}
 if(person)startStreet(streetLines(room,s.ledger.witness));
 if(phaseOf()==='review')reading=0;
 updateHud();flush()
}
function resetInput(){held.reset()}
function terminal(){
 const facts=[s.ledger.receipt?'Оборот квитанции':'Квитанция не подтверждена',s.ledger.witness?'Ада опознана':'Имя дежурной не записано',s.timestamps?'К‑17: 21:14 / 21:19':null].filter(Boolean);
 set($('dossier-summary'),$('paper-time')?'':facts.join(' · '));
 set($('dossier-route'),s.route==='paper'?'Источник: бумажный журнал':s.route==='auto'?'Источник: журнал автоматики':'Источник не зафиксирован.');
 if($('paper-time'))set($('paper-time'),s.timestamps?'К-17: копия 21:14 / журнал 21:19':'Не сверено.');
 if($('paper-witness'))set($('paper-witness'),s.ledger.witness?'Свидетель: Ада, дежурная':'Личность дежурной не установлена');
 if($('paper-exhibit'))set($('paper-exhibit'),s.ledger.receipt?'Оборот квитанции приобщён':'Квитанция не приобщена');
 if($('paper-chip'))set($('paper-chip'),s.chip==='quiet'?'Тихий шаг':'Берсерк-М2');
 const allowed=s.phase==='memory'&&s.room===0;
 quiet.disabled=force.disabled=!allowed;
 quiet.setAttribute('aria-pressed',String(s.chip==='quiet'));force.setAttribute('aria-pressed',String(s.chip==='force'));
 set($('implant-note'),(s.chip==='quiet'?'Активен: Тихий шаг.':'Активен: Берсерк-М2.')+(allowed?' Выбери чип здесь или клавишами 1/2.':' Менять чип можно только у первого киоска.'))
}
const resetConfirm=$('reset-confirm');
function setDossier(open:boolean){
 if(open===paused)return;
 paused=open;resetInput();acc=0;
 dossier.hidden=!open;hud.inert=open;dossierButton.setAttribute('aria-expanded',String(open));
 if(open){focusBefore=document.activeElement instanceof HTMLElement?document.activeElement:null;terminal();dossierClose.focus()}
 else{resetConfirm.hidden=true;(focusBefore===dossierButton?dossierButton:game).focus()}
}
function serviceShortcut(){return !paused&&!street&&s.phase==='memory'&&(s.room===1&&s.drone&&!s.quietFrames&&Math.abs(s.x-236)<=36||s.room===2&&!s.pumpStopped&&atPumpStop(s.x,s.y))}
game.onclick=(event)=>{
 if((event.target as Element|null)?.closest('button,input,label,#dossier'))return;
 if(serviceShortcut()){action();return}
 if(paused||(!talking()&&!street))return;
 game.focus({preventScroll:true});if(street)advanceStreet();else advanceDialogue()
};
$('act').onclick=action;
$('dash').onclick=()=>{if(!paused&&!street&&requestDash(s))audio.unlock()};
dossierButton.onclick=()=>setDossier(true);
dossierClose.onclick=()=>setDossier(false);
quiet.onclick=()=>{audio.unlock();select(s,'quiet');flush();terminal()};
force.onclick=()=>{audio.unlock();select(s,'force');flush();terminal()};
$('reset').onclick=()=>{resetConfirm.hidden=false;$('cancel-reset').focus()};
$('cancel-reset').onclick=()=>{resetConfirm.hidden=true;$('reset').focus()};
$('erase').onclick=()=>{
 try{if(!clearSave(localStorage))throw Error('save');set(saveStatus,'')}
 catch{set(saveStatus,'Сохранение удалить не удалось.');return}
 s=create();reading=0;savedRevision=0;tapeMs=0;visualMs=0;keyForLine='';lastGoal='';lastNote='';street=null;dismissedNpcNotice='';
 resetCharacterEffects(ctx);resetHero();setDossier(false);game.focus();updateHud();
}
const keys:Record<string,keyof Input>={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',ShiftLeft:'chrono',ShiftRight:'chrono'};
addEventListener('blur',resetInput)
document.addEventListener('visibilitychange',()=>{resetInput();acc=0;last=performance.now()});
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(paused){
  if(e.code==='Escape'){e.preventDefault();setDossier(false);return}
  if(e.code==='Tab'){
   const list=[...dossier.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),[tabindex="0"]')].filter(e=>e.tabIndex>=0&&!e.closest('[hidden]'));
   const at=list.indexOf(document.activeElement as HTMLElement);
   if(list.length&&(at===-1||(e.shiftKey?at===0:at===list.length-1))){
    e.preventDefault();list[e.shiftKey?list.length-1:0].focus();
   }
  }
  return
 }
 if(e.code==='Tab'){e.preventDefault();if(!e.repeat)setDossier(true);return}
 if(e.code==='Escape'){
  if(street){e.preventDefault();street=null;previousStreet=-1;resetInput();updateHud()}
  return
 }
 if(street){
  if(e.code==='Enter'||e.code==='Space'||e.code==='KeyE'){e.preventDefault();if(!e.repeat)advanceStreet()}
  return
 }
 if(e.target instanceof HTMLInputElement)return;
 if(e.target instanceof HTMLButtonElement&&(e.code==='Enter'||e.code==='Space')){
  if(e.repeat)e.preventDefault();return
 }
 if(talking()&&(e.code==='Enter'||e.code==='Space')){
  e.preventDefault();if(!e.repeat)advanceDialogue();return
 }
 const id=keys[e.code];if(id&&s.phase==='memory'){e.preventDefault();audio.unlock();held.press(e.code,id);}
 if(e.repeat)return;
 if(e.code==='KeyE'||e.code==='Enter'||e.code==='KeyJ'&&serviceShortcut()){e.preventDefault();action()}
 if(e.code==='KeyQ'&&requestDash(s)){e.preventDefault();audio.unlock()}
 if(e.code==='Digit1'){select(s,'quiet');flush()}if(e.code==='Digit2'){select(s,'force');flush()}
})
addEventListener('keyup',e=>held.release(e.code))
for(const btn of document.querySelectorAll<HTMLButtonElement>('[data-hold]')){
 const id=btn.dataset.hold as keyof Input;
 btn.onpointerdown=e=>{
  if(paused||street||s.phase!=='memory')return;
  btn.setPointerCapture(e.pointerId);audio.unlock();held.press(e.pointerId,id);
 };
 btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=e=>held.release(e.pointerId);
}
function updateHud(){
 const mem=s.phase==='memory',rew=s.phase==='rewind',actTwo=s.room>=3;
 if(act!==(actTwo?2:1)){act=actTwo?2:1;tapeMs=0;}
 document.body.dataset.phase=s.phase;document.body.dataset.room=String(s.room);document.body.dataset.act=String(act);document.body.dataset.reduced=String(reduce.checked);
 set(tapeReel,actTwo?'TAPE 02':'TAPE 01');set(recTime,formatTape(tapeMs));
 const g=getReadability(s);
 const cinematic=street!==null;
 if(g.objective!==lastGoal){lastGoal=g.objective;objectStamp=visualMs;set(objective,g.objective)}
 mission.hidden=!g.objective; mission.classList.toggle('lit',visualMs-objectStamp<4000);
 const pos=g.near?placement(s.room,s.x,s.y,g.near):null;
 nearAction.hidden=!pos||cinematic;
 if(pos){
  // Keep the text within the captured frame, while its object marker sits in the world.
  const label=g.near??'',blocked=/закрыт|занят|сначала|нужно|уже/i.test(label);
  const cueX=(Math.min(327,Math.max(57,pos.x))/384*100)+'%';
  nearAction.style.left=cueX;
  if(hud.style.getPropertyValue('--cue-x')!==cueX)hud.style.setProperty('--cue-x',cueX);
  const noteSide=pos.x<192?'right':'left';
  if(hud.dataset.noteSide!==noteSide)hud.dataset.noteSide=noteSide;
  nearAction.style.top=(pos.y/216*100)+'%';
  nearKey.hidden=blocked;nearAction.classList.toggle('blocked',blocked);set(nearLabel,label);
 }
 const notice=mem&&s.notice!==dismissedNpcNotice?s.notice:'';
 if(notice!==lastNote){lastNote=notice;noteStamp=visualMs;set(memoryNote,notice)}
 memoryNote.hidden=cinematic||!notice||visualMs-noteStamp>5500;
 rewind.hidden=!rew;controls.hidden=!mem||cinematic;
 chronobar.hidden=!(mem&&(s.room===2||s.room===4));slow.hidden=chronobar.hidden;
 if(!chronobar.hidden)energy.value=s.chronoEnergy;
 updateDialogue();updateStreet();
}
function block(x:number,y:number,w:number,h:number,c:string){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function graybox(){
 block(0,0,384,216,'#222729');
 block(0,186,s.room===1?154:384,30,'#87918b');
 if(s.room===1){block(204,186,180,30,'#87918b');if(s.drone)block(227,170,18,16,s.quietFrames?'#788c86':'#b99978');block(335,174,10,8,'#f2d9ab')}
 if(s.room===0)block(104,163,10,23,'#b9b39d');if(s.room===2){block(214,(s.pumpStopped?109:pumpY(s.simTime))-9,10,18,'#b0a18c');block(180,154,6,24,s.pumpStopped?'#8ac7b6':'#efac79');}
 if(s.room===3)block(99,163,10,23,'#b9b39d');
 if(s.room===4){
  block(108,124,212,6,'#87918b');
  block(106,124,4,62,'#b9b39d');block(314,124,4,62,'#b9b39d');
  block(220,106,16,18,'#c9bf9b');block(227,169,16,17,'#c9bf9b');
  if(autoWindowOpen(s.simTime)||s.chronoActive)block(233,171,4,4,'#252525');
 }
 if(s.room===5)block(175,162,14,24,'#b9b39d');
 block(358,150,18,36,'#d2c0a8');block(Math.round(s.x)-6,Math.round(s.y)-21,12,21,'#f2eddc')
}

const frameDelays:number[]=[];
let ring=0;
if(params.has('test'))Object.defineProperty(window,'jd',{get:()=>({state:s,hero:heroFrame,paused,visible,fullLine,street:street?street[streetAt]:null,streetVisible,frames:[...frameDelays]}),configurable:false});
function loop(t:number){
 const elapsed=t-last;last=t;
 const dt=Math.min(80,Math.max(0,elapsed));
 if(params.has('test')&&elapsed>0){frameDelays[ring%240]=elapsed;ring++}
 if(!paused){
  visualMs+=dt;tapeMs+=dt;
  if(!street){
   acc+=dt;
   while(acc>=1000/60){
    const room=s.room,phase=s.phase;tick(s,input);acc-=1000/60;
    if(s.room!==room||(s.phase!==phase&&(phase==='rewind'||s.phase==='rewind')))resetHero();
    else refreshHero();
   }
  }else acc=0;
  if(previousRoom!==s.room){resetCharacterEffects(ctx);resetHero();dismissedNpcNotice='';previousRoom=s.room}
  if(previousPhase!==s.phase){
   if(s.phase==='rewind')firstSlip=s.flash>28;
   previousPhase=s.phase
  }
  if(s.cue){audio.play(s.cue);s.cue=null}
  flush();updateHud();
  ctx.imageSmoothingEnabled=false;
  const moving=input.left!==input.right&&(input.left?s.x>9:s.x<375),visual={...s,moving,hero:heroFrame} as const;
  if(talking())renderNeonInterview(ctx,{act,speaker:voice,talk:visible<letters.length&&visible>0?1+visible%3:0,letterTick:visible,ms:visualMs,recording:s.phase==='interview',reduced:reduce.checked});
  else if(gray.checked)graybox();
  else if(s.room>=3)renderActTwo(ctx,visual,reduce.checked);
  else render(ctx,visual,reduce.checked);
 }
 requestAnimationFrame(loop)
}
game.focus({preventScroll:true});updateHud();requestAnimationFrame(loop);

}
const bootQuery=new URLSearchParams(location.search);
if(bootQuery.has('legacy')||bootQuery.get('act')==='2'||(bootQuery.has('test')&&bootQuery.get('test')!=='expanded'&&!bootQuery.has('expanded')))bootLegacy();
else installExpandedAct(document.getElementById('game')!,bootQuery);
