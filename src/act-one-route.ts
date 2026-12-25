/** Two playable service sectors for the expanded Filter cassette.
 * Existing room IDs 0..3 remain stable for saved cassettes. No real-time gates,
 * forced kills, or changes to the old evidence ledger. */
import type {CombatRoom,CombatState,GuardSeed} from './act-one-combat.ts';
const floor=184;
const crate=(x:number,w:number,h=23)=>({x,y:floor-h,w,h});
const guard=(id:string,kind:GuardSeed['kind'],x:number,y:number,facing:GuardSeed['facing'],left:number,right:number,wait=24):GuardSeed=>({id,kind,x,y,facing,left,right,wait});
export const EXTRA_ROOMS:readonly CombatRoom[]=[
 {id:'gallery',name:'Сервисная галерея',width:940,floor,exitX:917,
  platforms:[{x:100,y:150,w:106},{x:222,y:120,w:132},{x:370,y:146,w:108},{x:501,y:118,w:173},{x:690,y:150,w:108}],
  walls:[{x:355,y:120,w:6,h:24},{x:674,y:118,w:6,h:21}],
  cover:[crate(237,45),crate(380,42),crate(569,51),crate(816,35)],
  guards:[guard('gallery-patrol','guard',324,184,-1,280,410),guard('gallery-lookout','marksman',538,118,-1,510,662,31),guard('gallery-service','guard',748,184,-1,710,825,15)],
  camera:{x:400,y:64,range:38},panel:{x:467,y:164},interactables:[],hints:[]},
 {id:'distribution',name:'Распределитель',width:1010,floor,exitX:987,
  platforms:[{x:84,y:151,w:104},{x:220,y:122,w:126},{x:369,y:150,w:94},{x:482,y:124,w:105},{x:609,y:124,w:164},{x:795,y:151,w:112}],
  walls:[{x:348,y:125,w:6,h:22},{x:773,y:124,w:6,h:23}],
  cover:[crate(200,38),crate(403,53),crate(645,47),crate(900,32)],
  guards:[guard('distribution-entry','guard',293,184,-1,258,358,18),guard('distribution-radio','marksman',648,124,-1,620,755,48),guard('distribution-shield','warden',827,184,-1,765,894,28)],
  drones:[{id:'distribution-eye',facing:-1,waypoints:[{x:493,y:104},{x:574,y:89},{x:650,y:99},{x:508,y:109}]}],panel:{x:356,y:164},
  camera:null,interactables:[],hints:[]},
];
export type RouteNodeId='gallery-check'|'gallery-upper'|'gallery-lower'|'distribution-check'|'distribution-upper'|'distribution-lower';
export type RouteProgress={checked:boolean;confirmed:'upper'|'lower'|null};
export type RouteNode={id:RouteNodeId;x:number;y:number;label:string;phase:'check'|'upper'|'lower'};
const NODES:Readonly<Record<number,readonly RouteNode[]>>={
 4:[{id:'gallery-check',x:156,y:184,label:'Прочитать маршрут ящика К-04',phase:'check'},{id:'gallery-upper',x:620,y:118,label:'Подтвердить верхний допуск',phase:'upper'},{id:'gallery-lower',x:782,y:184,label:'Подтвердить ручной допуск',phase:'lower'}],
 5:[{id:'distribution-check',x:140,y:184,label:'Проверить питание котельной',phase:'check'},{id:'distribution-upper',x:728,y:124,label:'Пустить ток по верхней линии',phase:'upper'},{id:'distribution-lower',x:863,y:184,label:'Переключить нижний отвод',phase:'lower'}]
};
export const newRouteProgress=():RouteProgress=>({checked:false,confirmed:null});
export const routeArtIndex=(room:number)=>room===4?1:room===5?0:room;
export function nextActOneRoom(s:Pick<CombatState,'room'|'extendedRoute'>):number|null{
 const order=s.extendedRoute?[0,1,4,2,5,3]:[0,1,2,3];
 const i=order.indexOf(s.room);return i<0||i+1===order.length?null:order[i+1];
}
export function routeNodes(s:CombatState):readonly RouteNode[]{return s.extendedRoute?NODES[s.room]??[]:[]}
export function routeProgress(s:CombatState):RouteProgress{
 return s.routeProgress??(s.routeProgress=newRouteProgress());
}
export function routeAvailable(s:CombatState,n:RouteNode):boolean{
 const p=routeProgress(s);
 return n.phase==='check'?!p.checked:p.checked&&!p.confirmed;
}
export function routeNodeTarget(s:CombatState):RouteNode|null{
 if(!s.player.grounded)return null;
 return routeNodes(s).find(n=>routeAvailable(s,n)&&Math.abs(n.x-s.player.x)<=23&&Math.abs(n.y-s.player.y)<=12)??null;
}
export function activateRouteNode(s:CombatState):RouteNode|null{
 const n=routeNodeTarget(s);if(!n)return null;
 const p=routeProgress(s);if(n.phase==='check')p.checked=true;else p.confirmed=n.phase;
 return n;
}
export function routeExitOpen(s:CombatState):boolean{return !routeNodes(s).length||!!routeProgress(s).confirmed}
export function routeGoal(s:CombatState):string|null{
 if(!routeNodes(s).length)return null;
 const p=routeProgress(s);
 if(p.confirmed)return 'Допуск подтверждён. Выход справа.';
 if(!p.checked)return s.room===4?'Найти диспетчерский терминал К-04.':'Проверить распределение питания.';
 return s.room===4?'Верхний считыватель или нижний ручной допуск.':'Подать ток: верхняя линия или нижний отвод.';
}
