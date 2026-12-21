import {autoWindowOpen,atPumpStop,type State} from './game.ts';
export type Readability={objective:string;legend:readonly string[];near:string|null};
const near=(x:number,target:number,r:number)=>Math.abs(x-target)<=r;
export function getReadability(s:State):Readability {
 const make=(objective:string,legend:readonly string[],action:string|null=null):Readability=>({objective,legend,near:action});
 if(s.phase!=='memory')return make('',[]);
 if(s.room===0)return make('Найди служебный проход', ['Дежурная — у стойки','Выход — справа'],
  near(s.x,109,25)?'Поговорить с дежурной':s.x>=354?'Выйти в служебный проход':null);
 if(s.room===1)return make(s.trial.receipt?'Донеси квитанцию до выхода':'Перепрыгни пролёт и забери квитанцию',
  ['Пролёт — разрыв пола','Квитанция — в ящике справа'],
  s.drone&&!s.quietFrames&&near(s.x,236,36)?(s.chip==='quiet'?'Отключить датчик':'Отключить дрон'):
  near(s.x,340,22)&&(!s.trial.receipt||s.x<354)?(s.trial.receipt?'Квитанция уже у тебя':'Забрать квитанцию'):
  s.x>=354?(s.trial.receipt?'Выйти в насосную':'Выход закрыт: нужна квитанция'):null);
 if(s.room===2)return make(s.pumpStopped?'Насос остановлен. Иди к выходу':'Останови насос рубильником или пройди на Хроно', ['Рубильник — слева от каретки','Выход — справа'],
  !s.pumpStopped&&atPumpStop(s.x,s.y)?'Остановить насос':s.x>=354?'Вернуться к протоколу':null);
 if(s.room===3)return make('Дойди до галереи', ['Дежурная — у батареи','Галерея — дверь справа'],
  s.y>=172&&near(s.x,105,24)?'Поговорить с дежурной':s.x>=354?'Войти в галерею':null);
 if(s.room===4){
  const picked=s.trialRoute??s.route;
  const upper=s.y<150, lift=s.grounded&&(near(s.x,108,16)||near(s.x,315,16));
  const paper=s.grounded&&s.y===124&&near(s.x,228,21);
  const auto=s.grounded&&s.y===186&&near(s.x,235,21);
  const action=lift?(upper?'Спуститься на лифте':'Подняться на лифте'):
    paper?(picked?'Источник уже выбран':'Прочитать бумажный журнал'):
    auto?(picked?'Источник уже выбран':autoWindowOpen(s.simTime)||s.chronoActive?'Читать терминал':'Терминал занят: подожди или удерживай Shift'):
    s.x>=354&&s.y>=172?(picked?'Войти в архив':'Сначала выбери источник'):null;
  return make(picked?'Отнеси выбранный источник в архив':'Выбери один источник для протокола',
   ['Верх · бумажный журнал','Низ · терминал автоматики','Лифты · по краям'],action)
 }
 if(s.room===5)return make(s.trialTimestamps?'Вернись к психологу':'Сверь обе отметки времени',
  ['Считыватель — в центре','Выход — справа'],near(s.x,182,21)&&s.y>=172?'Сверить квитанцию К‑17':
  s.x>=354&&s.y>=172?(s.trialTimestamps?'Вернуться к протоколу':'Нужно сверить квитанцию'):null);
 return make('',[]);
}
