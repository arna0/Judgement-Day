import {atPumpStop,PUMP_STOP_X} from './game.ts';
export const dialogueInput=(visible:number,length:number):'reveal'|'advance'=>visible<length?'reveal':'advance';
export function typeAt(length:number,start:number,now:number,instant:boolean){
 return instant?length:Math.max(0,Math.min(length,Math.floor((now-start)/22)));
}
export function formatTape(ms:number){
 const whole=Math.max(0,Math.floor(ms/1000));
 return [Math.floor(whole/3600),Math.floor(whole/60)%60,whole%60].map(n=>String(n).padStart(2,'0')).join(':');
}
export function placement(room:number,x:number,y:number,_action:string):{x:number;y:number}|null{
 const at=(a:number,d:number)=>Math.abs(a-x)<=d;
 if(room===0&&at(109,25))return {x:109,y:103};
 if(room===1&&at(236,36))return {x:236,y:111};
 if(room===1&&at(340,22)&&(_action==='Забрать квитанцию'||x<354))return {x:340,y:115};
 if(room===2&&atPumpStop(x,y))return {x:PUMP_STOP_X,y:140};
 if(room===3&&at(105,24)&&y>=172)return {x:105,y:113};
 if(room===4){
  if(y!==124&&y!==186)return null;
  for(const lift of [108,315])if(at(lift,16))return {x:lift,y:y===124?74:136};
  if(y===124&&at(228,21))return {x:228,y:78};
  if(y===186&&at(235,21))return {x:235,y:139};
 }
 if(room===5&&at(182,21)&&y>=172)return {x:182,y:119};
 return x>=354?{x:365,y:100}:null;
}
