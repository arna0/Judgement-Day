// Cassette I: authored narrative data. No dependency on a renderer, clock, DOM or save.
// The receipt in Act II has its own provenance and its own times; do not merge the records.
export type A1Speaker = 'Воронова' | 'Марат' | 'Ада' | 'Терминал' | 'Кассета' | 'Дочь' | 'Протокол';
export type A1Line = Readonly<{speaker: A1Speaker; text: string; direction?: 'remove-glasses' | 'turn-off-recorder'}>;
const line = (speaker: A1Speaker, text: string, direction?: A1Line['direction']): A1Line =>
  direction ? {speaker, text, direction} : {speaker, text};

export const THERMAL_TIME = '22:47';
export const interruptWindowMs = 3000;
export const sceneTimes = {prologueCardMs:5000, interruptMs:interruptWindowMs, memoryFlashMs:2000, explosionAfterExitMs:3000, escapeMs:10000} as const;
export const prologueCaptions = [
  '2084. ТРИ ГОДА ПОСЛЕ КОРПОРАТИВНОЙ ЗАЧИСТКИ.',
  'РАЙОН-9. КОМЕНДАНТСКИЙ ЧАС.',
  'ПОДОЗРЕВАЕМЫЙ: МАРАТ К. ЭКС-ШТУРМОВИК, 4-Я РОТА.',
  'ОБВИНЕНИЕ: МАССОВОЕ УБИЙСТВО В УЗЛЕ «ТЕПЛО».',
] as const;

// Start the three-second opportunity only on this final line, not while the case is being read.
export const introLines: readonly A1Line[] = [
  line('Воронова','Досудебный опрос. Лея Воронова. «Тепло», девятый район. Мне читать вслух?'),
  line('Марат','Читайте. Если буду читать сам, вы услышите не меня, а бумагу.'),
  line('Воронова','По отчёту «Вектора», в узле убиты трое охранников. Вам вменяют их гибель и поджог котельной. Дроны «Вектора» — охрана объекта, в списке жертв их нет.'),
  line('Марат','Подвиньте лампу. У меня от неё строчка двоится.'),
  line('Воронова','Так лучше? Вот ведомость со смены. Внизу, у самого сгиба.'),
  line('Воронова','Чья это подпись?'),
];
export const interruptChoices = [
  {id:'mine', label:'Перебить: «Моя. Переверните лист».', tone:'red'},
  {id:'notMine', label:'«Не под приказом».', tone:'neutral'},
  {id:'silence', label:'Промолчать', tone:'neutral'},
] as const;
export type InterruptChoice = typeof interruptChoices[number]['id'];
const interrupts: Record<InterruptChoice, readonly A1Line[]> = {
  mine:[
    line('Марат','Моя. Переверните лист. Я расписывался за смену, чтобы долг за тепло закрыли.'),
    line('Воронова','Это копия. Оборота здесь нет. Оставлю для него место.'),
  ],
  notMine:[
    line('Марат','Под приказом я не расписывался. А вот хвост у «К» мой. Остальное я тогда не прочёл.'),
    line('Воронова','Хорошо. «Подпись узнал. Назначение документа оспаривает». Так и оставим.'),
  ],
  silence:[
    line('Воронова','Тишину я не запишу ни как «да», ни как «нет». С чего вы сами хотели бы начать?'),
    line('Марат','С киоска. Там на стекле ладонь не стирали всю зиму.'),
  ],
};
export function interruptLines(id:InterruptChoice):readonly A1Line[] {return interrupts[id];}
export const medicalLead:readonly A1Line[] = [
  line('Воронова','Откройте в папке медкарту. Каким имплантом вы пользовались в ту смену? На кассету пойдёт ваша версия.'),
];
export const implantCards = [
  {id:'quiet',label:'Тихий шаг / Шокер',badge:'НЕЛЕТАЛЬНЫЙ',detail:'Шаг почти не слышен. Основное действие оглушает, не убивая.'},
  {id:'force',label:'Берсерк-М2',badge:'ЛЕТАЛЬНЫЙ',detail:'Старый клинок 4-й роты. Основное действие смертельно. Это останется в протоколе.'},
] as const;

// News, pack and charm are optional. Reading the news or the pack is not evidence.
export const interactionLines = {
  news:[
    line('Терминал','ВЕСТНИК РАЙОНА-9. «Вектор» прекратил пенсионные выплаты бывшим бойцам 4-й роты.'),
    line('Терминал','Бесплатное обслуживание их имплантов закрыто. На экране всё ещё горит пустая кнопка «Записаться».'),
    line('Марат','У меня талон остался. Номер восемь. Семь так и не вызвали.'),
  ],
  pack:[
    line('Марат','Четвёртая рота. Мой мешок так же протирался, ровно там, где тёрся о пряжку.'),
    line('Марат','В боковом кармане фильтр. Дешёвый, бумажный. Хозяин завернул его в носок, чтоб не размок.'),
  ],
  ada:[
    line('Ада','Видишь варежку под кружкой? Уберёшь, она прилипнет к стойке. А сахар у меня один раз уже украли вместе с кружкой.'),
    line('Марат','Ада? Мне бы в «Тепло». Вы сегодня открывали служебную?'),
    line('Ада','С девяти вечера только этим и занималась. Шли «чистые» из «Вектора», с опечатанными ящиками. На каждом написано «Возврат».'),
    line('Ада','Теперь скажи: зачем мне открывать ещё и тебе?'),
  ],
  log:[
    line('Терминал','УЗЕЛ «ТЕПЛО». Независимый регистратор. Строка не помещается на экране; бумага тёплая.'),
    line('Терминал',THERMAL_TIME+' • Дистанционный заряд активирован. Источник команды: не зарегистрирован.'),
    line('Марат','Беру ленту целиком. Не хочу опять остаться с половиной листа.'),
  ],
  charm:[
    line('Марат','Оплавленный брелок. Пластмассовый заяц, ухо из синей нитки. Я знаю, как эта нитка завязана.'),
  ],
  flashback:[
    line('Дочь','Пап, не выключай чайник! Он ещё не засвистел. Мне для школы.'),
    line('Марат','Так я твоим зайцем крышку подпёр. У него сейчас второе ухо отвалится.'),
    line('Дочь','Тише, я пишу!'),
  ],
  familyEcho:[
    line('Кассета','Молния рюкзака заедает. Короткий смешок. Дождь возвращается раньше голоса.'),
  ],
  escape:[
    line('Кассета','Сначала щёлкает задняя дверь. На рукава Марата ложится дождь.'),
    line('Кассета','Потом в тёмном стекле за его спиной вспыхивает котельная. Запись обрывается.'),
  ],
} as const satisfies Record<string,readonly A1Line[]>;

export const adaOptions = [
  {id:'pressure',label:'Перебить: «Ключ. Сейчас».',tone:'red'},
  {id:'promise',label:'Пообещать не шуметь',tone:'neutral'},
  {id:'family',label:'Спросить о девочке с красным рюкзаком',tone:'memory'},
] as const;
export type AdaChoice = typeof adaOptions[number]['id'];
const adaBranches:Record<AdaChoice,readonly A1Line[]> = {
  pressure:[
    line('Марат','Ключ. Сейчас.'),
    line('Ада','Не надо по стеклу. Я слышу. Вот карта. Не говори им, что я тебе дала.'),
    line('Кассета','Карта отскакивает от края стойки. Ада не протягивает руку, чтобы её подхватить.'),
  ],
  promise:[
    line('Марат','Шума не будет. И журнал останется у вас, мне не нужны чужие фамилии.'),
    line('Ада','Смотри же. Днём я могу сказать, что дежурная. Ночью я тут просто Ада.'),
    line('Ада','Лови карту. У служебной справа считыватель ниже ручки.'),
  ],
  family:[
    line('Марат','А девочка с красным рюкзаком? Покажи рукой, какого она была роста.'),
    line('Ада','Не стану придумывать. Я видела рюкзак. Кто его нёс, за ящиками не разглядела.'),
    line('Марат','Спасибо. Лучше так.'),
    line('Ада','Карту держи. Если найдёшь вещь, не делай из неё человека, ладно?'),
  ],
};
export function adaLines(id:AdaChoice):readonly A1Line[] {return adaBranches[id];}
// Apply this reward ONCE on the first committed conversation; reviewing transcript grants nothing.
export function adaOutcome(id:AdaChoice) {
  return {keyCard:true as const,honesty:id==='family'?1:0,glitch:id==='family',trust:id==='pressure'?'afraid':'willing'} as const;
}

export const storyMarkers = {
  news:{kind:'optional',label:'[E] Вестник',title:'Вестник района-9',record:'Сводка о 4-й роте'},
  pack:{kind:'optional',label:'[E] Рюкзак',title:'Армейский рюкзак',record:'Бумажный фильтр'},
  ada:{kind:'witness',label:'[E] Поговорить',title:'Ада, дежурная',record:'Ключ-карта от служебной двери'},
  door:{kind:'door',label:'[E] Служебная',title:'Служебная дверь',record:'Допуск в «Тепло»'},
  log:{kind:'evidence',label:'[E] Снять ленту',title:'Лог термодатчика',record:THERMAL_TIME+' • Дистанционный заряд активирован. Отправитель не указан.'},
  charm:{kind:'memory',label:'[E] Осмотреть',title:'Оплавленный брелок',record:'Заяц с нитяным ухом. Личная запись, не улика.'},
  exit:{kind:'door',label:'[E] Выход',title:'Задняя дверь',record:'Выход в дождь'},
} as const;
export const roomHints = [
  {id:'airlock',title:'Шлюз',hints:[
    {id:'crouch',key:'S',label:'Присесть',text:'[S] Тише'},
    {id:'action',key:'ЛКМ / J',label:'Действие импланта',text:'[ЛКМ/J] Имплант'},
  ]},
  {id:'watch',title:'Коридор наблюдения',hints:[
    {id:'dash',key:'SHIFT',label:'Подкат',text:'[SHIFT] Подкат'},
    {id:'chrono',key:'ПКМ / K',label:'Хроно-синапс',text:'[ПКМ/K] Хроно'},
  ]},
  {id:'switchboard',title:'Щитовая',hints:[
    {id:'drop',key:'S + SPACE',label:'Спуск с мостика',text:'[S+SPACE] Вниз'},
    {id:'evidence',key:'E',label:'Лента регистратора',text:storyMarkers.log.label},
  ]},
  {id:'boiler',title:'Котельная',hints:[
    {id:'core',key:'ЛКМ / J',label:'Индикатор энергоблока',text:'СБОЙ БЛОКА: ◇ ◇'},
    {id:'memory',key:'E',label:'Личная вещь',text:storyMarkers.charm.label},
  ]},
] as const;
export const streetHints = [
  {id:'move',key:'A / D',text:'[A/D] Проход'},
  {id:'jump',key:'W / SPACE',text:'[W/SPACE] Перешагнуть'},
  {id:'inspect',key:'E',text:'[E] Осмотреть'},
] as const;

// Six different questions and six answers. No judgement about trauma or certainty of memory.
const rewinds:readonly (readonly A1Line[])[] = [
  [line('Воронова','Вы сказали, это был лифт. В узле нет лифта.'),line('Марат','Не лифт. Насос. Я слышал насос.')],
  [line('Воронова','С какой стороны у двери была ручка? Вы дважды потянулись влево.'),line('Марат','Дома она слева. Здесь не поручусь. Дайте до двери дойти ещё раз.')],
  [line('Воронова','Сейчас дождь на вашей куртке высох между двумя словами.'),line('Марат','Куртка была мокрая. Это я кусок пропустил.')],
  [line('Воронова','Вы назвали дежурную по имени. Вы тогда уже знали его?'),line('Марат','На вывеске имени не было. Не пишите, что я его там прочёл.')],
  [line('Воронова','Тихо. Стук сейчас на кассете или у нас в комнате?'),line('Марат','У нас. Ваша ручка о кружку. Положите её на стол, пожалуйста.')],
  [line('Воронова','Вам не обязательно заполнять паузу тем, что могло быть.'),line('Марат','Тогда оставьте паузу. Я начну с последнего, что помню.')],
];
/** Zero-based, deterministic, no immediate repeats at the sixth→first seam. */
export function retryLines(index:number):readonly A1Line[] {
  return rewinds[Math.max(0,Math.trunc(Number.isFinite(index)?index:0)) % rewinds.length];
}

export type A1Stats = Readonly<{kills:number;stuns:number;retries:number;hasLog:boolean;hasCharm:boolean;honesty:number}>;
export type ReviewBranch = 'execution'|'discrepancy'|'unresolved';
export const familyOptions = [
  {id:'truth',label:'Сказать про дочь',truth:true},
  {id:'private',label:'Оставить это при себе',truth:false},
] as const;
const reviewOpening:readonly A1Line[] = [
  line('Воронова','Вернёмся к задней двери. По отчёту, вы были внутри, когда вспыхнула котельная.'),
  line('Марат','Я уже стоял под дождём. Хорошо помню, как он попал за ворот. Только это моя память, не часы.'),
];
const reviews:Record<ReviewBranch,readonly A1Line[]> = {
  execution:[
    line('Воронова','На этой записи вы лишили человека жизни. По форме «Вектора» это идёт в красную графу «Киберпсихоз».'),
    line('Марат','Они одним словом всё закрывают. Вы про пожар отдельно запишите.'),
    line('Воронова','Отдельно. Штамп обвинения не объясняет ни ваши поступки, ни причину взрыва.'),
  ],
  discrepancy:[
    line('Марат','Вот узкая лента из щитовой. '+THERMAL_TIME+'. Активация дистанционная. Покажите на ленте, где написано моё имя.'),
    line('Воронова','Нигде. И вы не убили никого в этой записи. Почему же отчёт называет вас единственным исполнителем?','remove-glasses'),
    line('Воронова','Приобщаю оригинал. С версией корпорации есть несостыковка. Кто подал команду, придётся установить отдельно.'),
  ],
  unresolved:[
    line('Воронова','В вашей записи никто не погиб. Но время взрыва у нас только с ваших слов.'),
    line('Марат','Я не стану сочинять минуту, только чтобы вам было что подчеркнуть.'),
    line('Воронова','И не нужно. Оставлю графу пустой до независимой сверки.'),
  ],
};
const executionAddendum:readonly A1Line[]=[
  line('Воронова','И ещё: '+THERMAL_TIME+', дистанционная активация. Лента приобщена. Красный штамп не повод выбрасывать эту строку.'),
];
export const familyQuestion:readonly A1Line[]=[
  line('Воронова','Вы всё ещё держите в кулаке брелок. О нём в описи ни слова. Мы можем выключить запись. Хотите рассказать?'),
];
const familyRepeat:readonly A1Line[]=[
  line('Воронова','У киоска вы уже спросили о красном рюкзаке. Я не буду вписывать сюда чьё-то имя по цвету ткани.'),
];
const familyTruthLines:readonly A1Line[]=[
  line('Марат','У моей дочери был такой заяц. Я сам пришивал ему ухо. Узнал нитку и испугался, что назову его её вещью. Я не знаю, её ли он.'),
  line('Воронова','Это не в список улик. Как вы хотите это записать?'),
  line('Марат','Что она всё просила меня не шуметь, когда записывала свой чайник. Я ведь об этом тоже помню.'),
];
const familyPrivate:readonly A1Line[]=[
  line('Марат','Не сегодня. Можно он пока полежит у меня?'),
  line('Воронова','Можно. Опишу только сам предмет. Ваше молчание не довод.'),
];
const stopLines:readonly A1Line[]=[line('Воронова','Сеанс окончен. Вторую кассету запечатаем отдельно.','turn-off-recorder')];
function branchFor(s:A1Stats): ReviewBranch {return s.kills>0?'execution':s.hasLog?'discrepancy':'unresolved';}
/** Legal half for hosts that want to show the optional family choice AFTER the evidence is read. */
export function legalReview(s:A1Stats):readonly A1Line[] {
  const branch=branchFor(s);
  return [...reviewOpening,...reviews[branch],...(branch==='execution' && s.hasLog?executionAddendum:[])];
}
export function familyReview(s:A1Stats,familyTruth:boolean):readonly A1Line[] {
  return !s.hasCharm?[]:[...familyQuestion,...(s.honesty>0?familyRepeat:[]),...(familyTruth?familyTruthLines:familyPrivate)];
}
export function finalReview(s:A1Stats,familyTruth=false):readonly A1Line[] {
  return [...legalReview(s),...familyReview(s,familyTruth),...stopLines];
}
const rulings={
  execution:{stamp:'Киберпсихоз',tone:'red',vector:'Казнь'},
  discrepancy:{stamp:'Несостыковка',tone:'blue',vector:'Оправдание'},
  unresolved:{stamp:'Оставить открытым',tone:'graphite',vector:'Не определён'},
} as const;
export const protocolActions=[{id:'replay',label:'Переиграть кассету I'},{id:'continue',label:'Кассета II →'}] as const;
export function protocol(s:A1Stats,familyTruth=false) {
  const branch=branchFor(s),acceptance=s.hasCharm&&familyTruth;
  return {
    title:'Протокол сеанса №1',subtitle:'КАССЕТА I / ГАРАНТИЯ',branch,...rulings[branch],acceptance,
    personalVector:acceptance?'Принятие':null,
    note:'Направление расследования, не приговор.',
    stats:{kills:s.kills,stuns:s.stuns,retries:s.retries,evidence:Number(s.hasLog),memories:Number(s.hasCharm),honesty:s.honesty},
    evidence:s.hasLog?[storyMarkers.log]:[],memories:s.hasCharm?[storyMarkers.charm]:[],
    actions:protocolActions,
  };
}

// Graph checked in tests/validate_content.ts. Nodes reuse the exact text arrays executed above;
// possible menu and evidence edges are explicit so missing lines fail validation before bundling.
export type GraphNode = Readonly<{id:string;lines:readonly A1Line[];next:readonly string[]}>;
const node=(id:string,lines:readonly A1Line[],next:readonly string[]=[]):GraphNode=>({id,lines,next});
const interruptIds=interruptChoices.map(c=>'interrupt/'+c.id),adaIds=adaOptions.map(c=>'ada/'+c.id);
const rewindIds=rewinds.map((_,i)=>'rewind/'+i);
export const dialogueGraph:readonly GraphNode[]=[
  node('intro',introLines,interruptIds),
  ...interruptChoices.map(c=>node('interrupt/'+c.id,interruptLines(c.id),['medical'])),
  node('medical',medicalLead,['news','pack','ada']),
  node('news',interactionLines.news,['pack','ada']), node('pack',interactionLines.pack,['news','ada']),
  node('ada',interactionLines.ada,adaIds),
  ...adaOptions.map(c=>node('ada/'+c.id,adaLines(c.id),c.id==='family'?['family-echo']:['service'])),
  node('family-echo',interactionLines.familyEcho,['service']),
  node('service',[line('Протокол','Служебный узел «Тепло». Заявленная последовательность восстановлена на отдельной дорожке.')],['thermal','charm','escape',...rewindIds]),
  ...rewinds.map((lines,i)=>node('rewind/'+i,lines,['service'])),
  node('thermal',interactionLines.log,['charm','escape']),
  node('charm',interactionLines.charm,['flashback']),node('flashback',interactionLines.flashback,['escape']),
  node('escape',interactionLines.escape,['review']),
  node('review',reviewOpening,['execution','discrepancy','unresolved']),
  node('execution',reviews.execution,['execution-log','family','stop']),
  node('execution-log',executionAddendum,['family','stop']),
  node('discrepancy',reviews.discrepancy,['family','stop']),node('unresolved',reviews.unresolved,['family','stop']),
  node('family',familyQuestion,['family-ada','family-truth','family-private']),
  node('family-ada',familyRepeat,['family-truth','family-private']),
  node('family-truth',familyTruthLines,['stop']),node('family-private',familyPrivate,['stop']),node('stop',stopLines),
];
