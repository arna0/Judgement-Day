export type Phase='interview'|'memory'|'rewind'|'review'|'done'
export type Chip='quiet'|'force'
export type Cue='start'|'slip'|'jump'|'receipt'|'door'
export type Route='paper'|'auto'
export const ACT_TWO_TIMESTAMPS=['21:14','21:19'] as const
export type Input={left:boolean;right:boolean;jump:boolean;chrono:boolean}
export const neutral:Input={left:false,right:false,jump:false,chrono:false}
export type Ledger={witness:boolean;receipt:boolean;damage:boolean;slips:string[]}
export type State={
 phase:Phase;room:number;x:number;y:number;vy:number;grounded:boolean;facing:number;
 frame:number;chip:Chip;flash:number;trial:Omit<Ledger,'slips'>;ledger:Ledger;
 drone:boolean;quietFrames:number;pumpStopped:boolean;chronoEnergy:number;simTime:number;coyote:number;buffer:number;jumpHeld:boolean;
 route:Route|null;trialRoute:Route|null;timestamps:boolean;trialTimestamps:boolean;chronoActive:boolean;
 dashTicks:number;dashCooldown:number;dashDirection:1|-1;
 notice:string;cue:Cue|null;revision:number;
}
const ids=['kiosk','service','archive','heat-lane','night-shift','late-register'] as const
const blank=()=>({witness:false,receipt:false,damage:false})
const DASH_TICKS=8,DASH_COOLDOWN=34,DASH_STEP=5.45
export function create():State{
 return {phase:'interview',room:0,x:28,y:186,vy:0,grounded:true,facing:1,
  frame:0,chip:'quiet',flash:0,trial:blank(),ledger:{...blank(),slips:[]},
  route:null,trialRoute:null,timestamps:false,trialTimestamps:false,chronoActive:false,
  dashTicks:0,dashCooldown:0,dashDirection:1,
  drone:true,quietFrames:0,pumpStopped:false,chronoEnergy:155,simTime:0,coyote:0,buffer:0,jumpHeld:false,notice:'',cue:null,revision:0}
}
export function start(s:State){if(s.phase==='interview'){enter(s,s.room===3?3:0);s.cue='start';s.revision++}}
export function startActTwo(s:State){
 if(s.phase==='done'&&s.room===2){enter(s,3);s.phase='interview';s.revision++}
}
export function select(s:State,chip:Chip){if(s.phase==='memory'&&s.room===0){s.chip=chip;s.revision++;s.notice=chip==='quiet'?'Тихий шаг: усыпляет датчик.':'Берсерк-М2: ломает дрон. В протоколе останется запись.'}}
export function requestDash(s:State):boolean{
 if(s.phase!=='memory'||s.dashTicks>0||s.dashCooldown>0)return false;
 s.dashDirection=s.facing<0?-1:1;
 s.dashTicks=DASH_TICKS;s.dashCooldown=DASH_COOLDOWN;
 return true;
}
function clearDash(s:State){s.dashTicks=0;s.dashCooldown=0;s.dashDirection=1}
export function enter(s:State, room:number){
 clearDash(s);
 s.phase='memory';s.room=room;s.x=28;s.y=186;s.vy=0;s.grounded=true;s.facing=1;s.flash=0;s.trial=blank();
 s.trialRoute=null;s.trialTimestamps=false;
 s.drone=true;s.quietFrames=0;s.pumpStopped=false;s.chronoEnergy=155;s.chronoActive=false;s.simTime=0;s.coyote=0;s.buffer=0;s.jumpHeld=false;
 s.notice=[
  'Подойди к стойке или к выходу.','Прыгни через пролёт. У дрона нажми E.','У насоса зажми Shift, чтобы замедлить препятствие.',
  'Тепловой проулок. Можно поговорить с дежурной у батареи или пройти дальше.',
  'Лифт у входа ведёт к бумажному журналу. Внизу терминал автоматики. Первый источник попадёт в дело.',
  'Проверь квитанцию К‑17 в считывателе посередине комнаты.',
 ][room]??'';
}
function rewind(s:State){
 if(s.phase!=='memory') return
 const id=ids[s.room]; if(!id)return
 const first=!s.ledger.slips.includes(id)
 if(first){s.ledger.slips.push(id);s.revision++}
 clearDash(s);
 s.trial=blank();s.trialRoute=null;s.trialTimestamps=false;s.chronoActive=false;s.phase='rewind';s.flash=first?47:26;s.cue='slip';
 s.notice=first?'«Нет. Если я упал, я бы туда не дошёл. Дайте ещё раз.»':'Плёнка назад.';
}
const near=(a:number,b:number,d=20)=>Math.abs(a-b)<=d
export function autoWindowOpen(t:number){return Math.floor(t)%180<78}
function checkActTwo(s:State){
 if(s.room===3&&near(s.x,105,24)&&s.y>=172){
  s.notice='Дежурная у батареи: «Не стучи. Она не спит, она ждёт жетона. Когда дадут тепло, не закрывай дверь».';
  return;
 }
 if(s.room===4){
  const lift=near(s.x,108,16)?108:near(s.x,315,16)?315:null;
  if(lift!==null&&s.grounded){
   s.x=lift;s.y=s.y<150?186:124;s.vy=0;
   s.notice=s.y===124?'Верхний ярус. Бумажный журнал правее.':'Нижний ярус. Автоматика пишет на контрольную ленту.';
   return;
  }
  const paper=s.grounded&&s.y===124&&near(s.x,228,21);
  const auto=s.grounded&&s.y===186&&near(s.x,235,21);
  if(paper||auto){
   if(s.trialRoute){
    s.notice=s.trialRoute==='paper'?'Бумажный журнал уже выбран для сверки.':'Журнал автоматики уже выбран для сверки.';
   }else if(auto&&!s.chronoActive&&!autoWindowOpen(s.simTime)){
    s.notice='Терминал занят. Подожди смены индикатора или удерживай Shift и нажми E.';
   }else{
    s.trialRoute=paper?'paper':'auto';s.cue='receipt';
    s.notice=paper?'Бумажный журнал: выдачу возобновили после паузы. Имена жильцов не копируем.':
     'Журнал автоматики: «Пауза. Выдача возобновлена. К‑17». Кто принял квитанцию, здесь не указано.';
   }
   return;
  }
 }
 if(s.room===5&&near(s.x,182,21)&&s.y>=172){
  if(!s.trialTimestamps)s.cue='receipt';
  s.trialTimestamps=true;
  s.notice=`Квитанция К‑17. Служебная копия: ${ACT_TWO_TIMESTAMPS[0]}. Независимый журнал выдачи: ${ACT_TWO_TIMESTAMPS[1]}.`;
  return;
 }
 if(s.x<354||s.y<172)return;
 if(s.room===4&&!s.trialRoute&&!s.route){
  s.notice='Для сверки нужен один источник. Выбери бумажный журнал наверху или автоматику внизу.';
  return;
 }
 if(s.room===5&&!s.trialTimestamps){
  s.notice='Считыватель ещё не проверил квитанцию. Вернись к отметке «E».';
  return;
 }
 if(s.room===4)s.route??=s.trialRoute;
 if(s.room<5)enter(s,s.room+1);
 else{clearDash(s);s.timestamps=true;s.phase='review';s.notice='';}
 s.cue='door';s.revision++;
}
export const PUMP_STOP_X=183;
export const atPumpStop=(x:number,y:number)=>near(x,PUMP_STOP_X,19)&&y>=158;
export function interact(s:State){
 if(s.phase!=='memory')return
 if(s.room>=3){checkActTwo(s);return}
 if(s.room===0&&near(s.x,109,25)){
  s.trial.witness=true;s.notice=s.chip==='quiet'?'Ада: «Ада. Только без второй “д”, ладно?»':'На бейдже: «ДУБЛИКАТ». На обороте её квитанции: «Ада».';
  return
 }
 if(s.room===1&&s.drone&&!s.quietFrames&&near(s.x,236,36)){
  if(s.chip==='quiet'){s.quietFrames=165;s.notice='Датчик отключён до выхода. Дрон цел.'}
  else{s.drone=false;s.trial.damage=true;s.notice='Дрон сломан. Дело запомнит это только после выхода.'}
  return
 }
 if(s.room===2&&atPumpStop(s.x,s.y)&&!s.pumpStopped){
  s.pumpStopped=true;s.notice='Насос остановлен. Проход свободен.';s.cue='door';return;
 }
 if(s.room===1&&near(s.x,340,22)&&(!s.trial.receipt||s.x<354)){
  if(!s.trial.receipt){s.trial.receipt=true;s.cue='receipt'}
  s.notice='Квитанция: подпись о получении. Донеси документ до выхода.';return
 }
 if(s.x<354)return
 if(s.room===1&&!s.trial.receipt){s.notice='Квитанция ещё в ящике. Шагни влево к отметке «E».';return}
 s.ledger.witness ||= s.trial.witness; s.ledger.receipt ||= s.trial.receipt; s.ledger.damage ||= s.trial.damage
 if(s.room<2) enter(s,s.room+1)
 else{clearDash(s);s.phase='review';s.notice=''}
 s.cue='door';s.revision++
}
export function close(s:State){if(s.phase==='review'){s.phase='done';s.revision++}}
export function pumpY(t:number){return 146+Math.sin(t/26)*32}

const SENSOR_X=236,SENSOR_HALF_WIDTH=9,SENSOR_TOP=173
const PUMP_X=219,PUMP_HALF_WIDTH=10,PUMP_HALF_HEIGHT=15,PLAYER_PUMP_OFFSET=12
function guardAt(s:State):boolean{
 if(s.room===1)return s.drone&&!s.quietFrames&&near(s.x,SENSOR_X,SENSOR_HALF_WIDTH)&&s.y>SENSOR_TOP;
 return s.room===2&&!s.pumpStopped&&near(s.x,PUMP_X,PUMP_HALF_WIDTH)&&Math.abs(s.y-PLAYER_PUMP_OFFSET-pumpY(s.simTime))<PUMP_HALF_HEIGHT;
}

// Clip the segment to the exact existing horizontal hitbox, then test the
// vertical interval on the clipped length. Interpolate the moving pump's
// two canonical positions within the tick, rather than granting immunity.
function sweptGuard(s:State,x0:number,y0:number,t0:number):number|null{
 const sensor=s.room===1&&s.drone&&!s.quietFrames;
 if(!sensor&&(s.room!==2||s.pumpStopped))return null;
 const center=sensor?SENSOR_X:PUMP_X, width=sensor?SENSOR_HALF_WIDTH:PUMP_HALF_WIDTH;
 const dx=s.x-x0;
 let enter=0,leave=1;
 if(dx===0){
  if(!near(x0,center,width))return null;
 }else{
  const a=(center-width-x0)/dx,b=(center+width-x0)/dx;
  enter=Math.max(0,Math.min(a,b));leave=Math.min(1,Math.max(a,b));
  if(leave<enter)return null;
 }
 const from=sensor?y0:y0-PLAYER_PUMP_OFFSET-pumpY(t0);
 const to=sensor?s.y:s.y-PLAYER_PUMP_OFFSET-pumpY(s.simTime);
 const delta=to-from;
 const first=from+enter*delta,last=from+leave*delta;
 const low=sensor?SENSOR_TOP:-PUMP_HALF_HEIGHT,high=sensor?Infinity:PUMP_HALF_HEIGHT;
 if(first>low&&first<high)return enter;
 if(first<=low&&last>low)return (low-from)/delta;
 if(first>=high&&last<high)return (high-from)/delta;
 return null;
}

export function tick(s:State,input:Input){
 ++s.frame;
 if(s.phase==='rewind'){
  if(--s.flash<=0){enter(s,s.room);s.jumpHeld=input.jump}
  return
 }
 if(s.phase!=='memory')return
 const dash=s.dashTicks>0;
 const x0=s.x,y0=s.y,t0=s.simTime;
 if(s.dashCooldown>0)s.dashCooldown--;
 const slow=(s.room===2||s.room===4)&&input.chrono&&s.chronoEnergy>0;
 s.chronoActive=slow;
 s.simTime+=slow?.42:1;if(slow)s.chronoEnergy--;
 // In the service bay a successful quiet shutdown lasts through this attempt.
 if(s.room!==1&&s.quietFrames>0)s.quietFrames--;
 const axis=Number(input.right)-Number(input.left);
 if(dash){
  s.facing=s.dashDirection;
  const next=s.x+s.dashDirection*DASH_STEP;
  s.x=Math.max(9,Math.min(375,next));
  if(next<=9||next>=375)s.dashTicks=0;
  else s.dashTicks--;
 }else if(axis){s.facing=axis;s.x=Math.max(9,Math.min(375,s.x+axis*1.84))}
 if(input.jump&&!s.jumpHeld)s.buffer=7;else if(s.buffer)s.buffer--;
 s.jumpHeld=input.jump;
 const hasFloor=s.room!==1||s.x<154||s.x>=204
 const hasUpper=s.room===4&&s.x>=108&&s.x<=320
 if(s.grounded&&(!hasFloor||s.y<186&&!hasUpper))s.grounded=false
 if(s.grounded)s.coyote=6;else if(s.coyote)s.coyote--;
 if(s.buffer&&s.coyote){s.vy=s.room===4&&s.y===186?-5.72:-5.9;s.grounded=false;s.coyote=0;s.buffer=0;s.cue='jump'}
 const before=s.y;
 if(!s.grounded){s.vy+=.26;s.y+=s.vy}
 if(hasUpper&&s.y>=124&&before<=124&&s.vy>=0){s.y=124;s.vy=0;s.grounded=true}
 else if(hasFloor&&s.y>=186&&before<=186&&s.vy>=0){s.y=186;s.vy=0;s.grounded=true}
 if(dash){
  const hit=sweptGuard(s,x0,y0,t0);
  if(hit!==null){
   s.x=x0+(s.x-x0)*hit;s.y=y0+(s.y-y0)*hit;
   rewind(s);return;
  }
 }
 if(s.y>221){rewind(s);return}
 if(guardAt(s))rewind(s);
}
