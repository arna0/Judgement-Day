export type StreetVoice='marat'|'ada';
export type StreetLine={voice:StreetVoice;speaker:string;line:string;emphasis?:boolean};

export function npcAt(room:number,x:number,y:number):boolean{
 return room===0?Math.abs(x-109)<=25:room===3&&y>=172&&Math.abs(x-105)<=24;
}
export function streetLines(room:number,witness:boolean):readonly StreetLine[]{
 if(room===0)return [
  {voice:'marat',speaker:'Марат',line:'На квитанции твоё имя?'},
  {voice:'ada',speaker:'Ада',line:'На обороте. Ада. Только без второй «д», ладно?',emphasis:true},
 ];
 if(room===3)return [
  {voice:'marat',speaker:'Марат',line:'Батарея опять холодная?'},
  {voice:'ada',speaker:witness?'Ада':'Дежурная',line:'Не стучи. Она ждёт жетона. Когда дадут тепло, не закрывай дверь.',emphasis:true},
 ];
 return [];
}
const PANEL_PERCENT=31;
const SILHOUETTE_MARGIN=4.1;
export function panelPercent(_side:StreetVoice,_playerX:number):number{return PANEL_PERCENT}
export function cameraOffsetPercent(side:StreetVoice,playerX:number):number{
 const point=playerX/384*100;
 return side==='marat'?Math.max(0,PANEL_PERCENT+SILHOUETTE_MARGIN-point):
 Math.min(0,100-PANEL_PERCENT-SILHOUETTE_MARGIN-point);
}
