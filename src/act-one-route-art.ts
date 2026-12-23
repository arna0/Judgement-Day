/** The two new playable sectors use the existing industrial palette and native
 * pixel geometry; this only marks truly interactable access equipment. */
import {routeAvailable,routeNodes,routeProgress} from './act-one-route.ts';
import {label} from './act-one-ink.ts';
import type {CombatState} from './act-one-combat.ts';
export function paintRouteEquipment(c:CanvasRenderingContext2D,s:CombatState,camera:number,reduced:boolean){
 const nodes=routeNodes(s);if(!nodes.length)return;
 const prog=routeProgress(s),r=(color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)};
 c.save();c.imageSmoothingEnabled=false;
 if(s.room===5){const x=159-camera;r('#101923',x,89,58,29);r('#627075',x,89,58,1);r('#2c3b44',x+1,90,56,27);
  label(c,'ОТВОД',x+7,96,'#97a69e');label(c,'R-05',x+7,108,'#6f8283');}
 if(s.room===4){const x=85-camera;r('#131822',x,47,44,12);r('#746580',x,47,44,1);label(c,'ГАЛЕРЕЯ',x+6,51,'#b0a6c7');}

 for(const n of nodes){
  const x=Math.round(n.x-camera),y=n.y-28;if(x<-16||x>400)continue;
  const live=routeAvailable(s,n),done=n.phase==='check'?prog.checked:prog.confirmed===n.phase;
  r('#131b25',x-11,y-5,23,25);r('#52616a',x-10,y-4,21,1);r('#33414c',x-10,y-3,21,20);
  r('#101822',x-8,y-1,17,10);r(done?'#739f92':live?'#8cbeac':'#3b5660',x-7,y,15,1);
  for(let i=0;i<3;i++)r(done?'#6a8f83':live?'#557d78':'#354b59',x-6,y+3+i*2,12-i*2,1);
  r('#202b35',x-7,y+12,15,3);r('#80928d',x-5,y+13,3,1);
  r(done?'#a9c4ad':live&&(!reduced?Math.floor(s.worldTime/25)%2===0:true)?'#dfb67c':'#71586b',x+6,y+12,2,2);
  r('#293641',x-2,y+18,5,10);r('#46535c',x-5,n.y-2,11,2);
  const tag=n.phase==='check'?(s.room===5?'ТОК':'К-04'):n.phase==='upper'?'ВЕРХ':'НИЗ';
  r('#19212c',x-tag.length*2-1,y-12,tag.length*4+2,7);label(c,tag,x-tag.length*2,y-11,done?'#91b3a1':live?'#d5b38d':'#637982');
 }
 c.restore();
}
