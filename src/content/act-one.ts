// Cassette I, case 04-16. Old checkpoint IDs refer to v0.9's separate thermal log.
// Public line.text is always plain text. There is no markup interpreter in the DOM.
import tape from './act1_dialogue.json' with { type: 'json' };

export type A1Speaker='Воронова'|'Марат'|'Ада'|'Терминал'|'Кассета'|'Дочь'|'Протокол';
export type A1Line=Readonly<{speaker:A1Speaker;text:string;mood?:string;kind?:'caption'|'print';direction?:'remove-glasses'|'turn-off-recorder'}>;
export type GraphNode=Readonly<{id:string;lines:readonly A1Line[];next:readonly string[]}>;
export const CASE_ID=tape.caseId;
export const RECEIPT_CUTOFF='23:00';
export const interruptWindowMs=3000;
export const sceneTimes={prologueCardMs:5000,interruptMs:interruptWindowMs,memoryFlashMs:2000,explosionAfterExitMs:3000,escapeMs:10000} as const;
export const prologueCaptions:readonly string[]=tape.prologue;

type Timing=Readonly<{end:number;at:number;glitch:boolean;slow:boolean}>;
type Playback=Readonly<{text:string;complete:boolean;glitch:boolean;slow:boolean}>;
const timelines=new WeakMap<Readonly<{text:string}>,readonly Timing[]>();
const speakers:ReadonlySet<string>=new Set(['Воронова','Марат','Ада','Терминал','Кассета','Дочь','Протокол']);
/**
 * Compile only our five authoring commands. Bracketed archival text such as
 * "[неразборчиво]" is a visible part of the document, not a control sequence.
 */
export function compileDialogueText(raw:string):{text:string;timing:readonly Timing[]} {
  let text='',at=0,slow=false,glitch=false;
  const timing:Timing[]=[];
  for(const chunk of raw.split(/(\[pause=\d+\]|\[\/?slow\]|\[\/?glitch\])/u)){
    if(!chunk)continue;
    if(chunk.startsWith('[pause=')&&/^\[pause=\d+\]$/u.test(chunk)){
      at+=Math.min(Number(chunk.slice(7,-1)),3000);continue;
    }
    if(chunk==='[slow]'||chunk==='[/slow]'){slow=chunk==='[slow]';continue}
    if(chunk==='[glitch]'||chunk==='[/glitch]'){glitch=chunk==='[glitch]';continue}
    for(const ch of chunk){
      text+=ch;
      timing.push({end:text.length,at,slow,glitch});
      at+=slow?58:24;
    }
  }
  return {text,timing};
}
function makeLine(raw:{speaker:string;text:string;mood?:string;direction?:string;kind?:string}):A1Line {
  if(!speakers.has(raw.speaker))throw Error('Неизвестный голос: '+raw.speaker);
  const {text,timing}=compileDialogueText(raw.text);
  const direction=raw.direction==='remove-glasses'||raw.direction==='turn-off-recorder'?raw.direction:undefined;
  const kind=raw.kind==='print'||raw.kind==='caption'?raw.kind:undefined;
  const out:A1Line={speaker:raw.speaker as A1Speaker,text,...raw.mood&&{mood:raw.mood},...kind&&{kind},...direction&&{direction}};
  timelines.set(out,timing);
  return Object.freeze(out);
}
/** Suited to the frame clock: no parsing or DOM effects per frame; log-time lookup while typing. */
export function readDialogueBeat(line:Readonly<{text:string}>,elapsedMs:number,instant=false):Playback {
  if(instant)return {text:line.text,complete:true,slow:false,glitch:false};
  let track=timelines.get(line);
  if(!track){track=compileDialogueText(line.text).timing;timelines.set(line,track)}
  const elapsed=Number.isNaN(elapsedMs)?0:elapsedMs;
  let lo=0,hi=track.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(track[mid].at<=elapsed)lo=mid+1;else hi=mid}
  const char=lo?track[lo-1]:null,complete=lo>=track.length;
  return {text:line.text.slice(0,char?.end??0),complete,slow:!complete&&!!char?.slow,glitch:!complete&&!!char?.glitch};
}

export const dialogueGraph:readonly GraphNode[]=tape.nodes.map(n=>({id:n.id,lines:n.lines.map(makeLine),next:n.next}));
const lookup=new Map(dialogueGraph.map(n=>[n.id,n]));
function lines(id:string):readonly A1Line[]{
  const n=lookup.get(id);if(!n)throw Error('Нет узла кассеты: '+id);return n.lines;
}
export const introLines=lines('intro');
export const interruptChoices=tape.choices.intro as readonly {id:'mine'|'notMine'|'silence';label:string;tone:'red'|'neutral'}[];
export type InterruptChoice=typeof interruptChoices[number]['id'];
export function interruptLines(id:InterruptChoice){return lines('interrupt/'+id)}
export const medicalLead=lines('medical');
export const implantCards=[
  {id:'quiet',label:'Тихий шаг / Шокер',badge:'НЕЛЕТАЛЬНЫЙ',detail:'Тихий ход. Разряд оглушает; отражённый импульс обезоруживает. Отметка карандашом.'},
  {id:'force',label:'Берсерк-М2',badge:'ЛЕТАЛЬНЫЙ',detail:'Клинковый контур. Прямое попадание смертельно. Отметка красным карандашом.'},
] as const;
export const interactionLines={
  news:lines('news'),pack:lines('pack'),ada:lines('ada'),log:lines('thermal'),charm:lines('charm'),
  filter:lines('filter'),flashback:lines('flashback'),familyEcho:lines('family-echo'),escape:lines('escape'),
} as const;
export const adaOptions=tape.choices.ada as readonly {id:'pressure'|'promise'|'family';label:string;tone:'red'|'neutral'|'memory'}[];
export type AdaChoice=typeof adaOptions[number]['id'];
export function adaLines(id:AdaChoice){return lines('ada/'+id)}
/** Re-visiting Ada acknowledges the player's own words. No new favour, stat or item. */
export function adaAftermath(route:AdaChoice|null|undefined){return lines('ada/revisit-'+(route??'archive'))}
export const routeBeatIds=['gallery-check','gallery-upper','gallery-lower','distribution-check','distribution-upper','distribution-lower'] as const;
export type A1RouteBeat=typeof routeBeatIds[number];
/** Each beat follows one physical action. Viewing its transcript never sets a switch. */
export function routeLines(id:A1RouteBeat):readonly A1Line[]{return lines(id)}
export function adaOutcome(id:AdaChoice){return {keyCard:true,honesty:id==='family'?1:0,glitch:id==='family',trust:id==='pressure'?'afraid':'willing'} as const}
export const storyMarkers={
  news:{kind:'optional',label:'[E] Вестник',title:'Уличный терминал',record:'Сводка о списанных имплантах 4-й роты.'},
  pack:{kind:'optional',label:'[E] Рюкзак',title:'Армейский рюкзак',record:'На старой ткани видны следы нашивки 4-й роты.'},
  ada:{kind:'witness',label:'[E] Поговорить',title:'Ада, дежурная',record:'Ключ-карта от служебной двери.'},
  door:{kind:'door',label:'[E] Служебная',title:'Служебная дверь',record:'Допуск в «Тепло».'},
  log:{id:'filter:receipt-88',kind:'evidence',label:'[E] Снять квитанцию',title:'Квитанция приёмки №88',record:interactionLines.log[0].text},
  charm:{id:'filter:red-charm',kind:'memory',label:'[E] Осмотреть',title:'Оплавленный красный брелок',record:'Красный пластик. Имени нет. Личная вещь, не улика.'},
  filter:{kind:'goal',label:'[E] Осмотреть ящик',title:'Списанный глазной фильтр',record:'Фильтр в армейском ящике раздавлен сапогом.'},
  exit:{kind:'door',label:'[E] Выход',title:'Задняя дверь',record:'Выход в дождь.'},
} as const;
export const roomHints=[
  {id:'airlock',title:'Шлюз',hints:[
    {id:'crouch',key:'S',label:'Присесть',text:'[S] Тише'},
    {id:'action',key:'ЛКМ / J',label:'Действие импланта',text:'[ЛКМ/J] Имплант'},
    {id:'throw',key:'F',label:'Бросок предмета',text:'[F] Бросить'}]},
  {id:'watch',title:'Коридор наблюдения',hints:[
    {id:'dash',key:'Q',label:'Подкат',text:'[Q] Подкат'},
    {id:'chrono',key:'ПКМ / SPACE',label:'Хроно-синапс',text:'[ПКМ/SPACE] Хроно'}]},
  {id:'gallery',title:'Сервисная галерея',hints:[
    {id:'gallery-file',key:'E',label:'Проверить маршрут ящика',text:'[E] Архив К-04'},
    {id:'gallery-route',key:'E',label:'Подтвердить один путь',text:'Верх: выключить камеры и дроны. Низ: ручной допуск.'}]},
  {id:'switchboard',title:'Щитовая',hints:[
    {id:'drop',key:'S + W',label:'Спуск с мостика',text:'[S+W] Вниз'},
    {id:'evidence',key:'E',label:'Квитанция приёмки',text:storyMarkers.log.label}]},
  {id:'distribution',title:'Распределитель',hints:[
    {id:'distribution-line',key:'E',label:'Проверить отправление К-04',text:'[E] Ремонтная линия'},
    {id:'distribution-route',key:'E',label:'Подтвердить путь к котельной',text:'Верх: выключить камеры и дроны. Низ: ручной допуск.'}]},
  {id:'boiler',title:'Котельная',hints:[
    {id:'core',key:'ЛКМ / J',label:'Обойти щит',text:'Не в лоб'},
    {id:'memory',key:'E',label:'Личная вещь',text:storyMarkers.charm.label}]},
] as const;
export const streetHints=[{id:'move',key:'A / D',text:'[A/D] Проход'},{id:'sprint',key:'SHIFT',text:'[SHIFT] Бег'},{id:'jump',key:'W / ↑',text:'[W/↑] Перешагнуть'},{id:'inspect',key:'E',text:'[E] Осмотреть'}] as const;
export function retryLines(index:number){return lines('rewind/'+(Math.max(0,Math.trunc(Number.isFinite(index)?index:0))%6))}

export type A1Stats=Readonly<{kills:number;stuns:number;retries:number;hasLog:boolean;hasCharm:boolean;honesty:number}>;
/** Internal routing keys kept for reader compatibility. No judgement appears on Cassette I. */
export type ReviewBranch='execution'|'discrepancy'|'unresolved';
type StationChoice='upper'|'lower'|null;
/** Recall only actions actually committed, independently of evidence or the
 * implant selected. Old four-room cassettes have neither choice to recall. */
export function routeReview(gallery:StationChoice,distribution:StationChoice):readonly A1Line[]{
  if(!gallery&&!distribution)return [];
  return [...lines('route-review/open'),...(gallery?lines('route-review/gallery-'+gallery):[]),
    ...(distribution?lines('route-review/distribution-'+distribution):[]),...lines('route-review/close')];
}
export const familyQuestion=lines('family');
export const familyOptions=tape.choices.family as readonly {id:'truth'|'private';label:string;truth:boolean}[];
export const familyReply=(truth:boolean)=>lines(truth?'family-truth':'family-private');
function branchFor(s:A1Stats):ReviewBranch{return s.kills>0?'execution':s.hasLog?'discrepancy':'unresolved'}
export function legalReview(s:A1Stats):readonly A1Line[]{
  const branch=branchFor(s);
  return [...lines('review'),...lines(branch),...(branch==='execution'&&s.hasLog?lines('execution-log'):[])];
}
export function familyReview(s:A1Stats,truth:boolean){return s.hasCharm?[...familyQuestion,...familyReply(truth)]:[]}
export function finalReview(s:A1Stats,truth=false){return [...legalReview(s),...familyReview(s,truth),...lines('stop')]}
const protocols={
  execution:{stamp:'Сверить показания',tone:'red',note:'Останавливается на поднятом оружии. В следующий раз вернуться к тому, что было перед этим.'},
  discrepancy:{stamp:'Приобщено к делу',tone:'blue',note:'Принесённая накладная меняет порядок вопросов. Сверить время допуска с независимым источником.'},
  unresolved:{stamp:'Оставить открытым',tone:'graphite',note:'О ящике говорит уверенно. Документа на столе нет. Не подменять им этот рассказ.'},
} as const;
export const protocolActions=[{id:'replay',label:'ПЕРЕИГРАТЬ КАССЕТУ I'},{id:'continue',label:'КАССЕТА II (СКОРО)'}] as const;
export function protocol(s:A1Stats,truth=false){
  const branch=branchFor(s),note=protocols[branch],acceptance=s.hasCharm&&truth;
  return {title:'Протокол сеанса №1',subtitle:'КАССЕТА I / ФИЛЬТР',branch,...note,
    // Retained only for hosts predating the handwritten note field. This is not a verdict.
    vector:note.stamp,acceptance,personalVector:acceptance?'Личная запись':null,
    stats:{kills:s.kills,stuns:s.stuns,retries:s.retries,evidence:Number(s.hasLog),memories:Number(s.hasCharm),honesty:s.honesty},
    evidence:s.hasLog?[storyMarkers.log]:[],memories:s.hasCharm?[storyMarkers.charm]:[],actions:protocolActions};
}
