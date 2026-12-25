/** Pixel set for the four Heat workshops. The same state controls occlusion, debris
 * and animation: a bent panel stays on the floor until the room is rewound. */
import {COMBAT_ROOMS,type CombatState} from './act-one-combat.ts';
import type {EnvDoor,EnvProp,EnvValve} from './act-one-env.ts';
import {type Pen,type Point,rect as r,line,poly,oval,rnd,clamp,mod} from './act-one-ink.ts';
import {paintActOneTracer} from './act-one-chrono-fx.ts';

const ink='#121722',slate='#4f6570',rim='#879d9f',oldBrass='#c19c68';
const at=(x:number,lo=-70,hi=454)=>x>=lo&&x<=hi;
function ribs(c:Pen,s:CombatState,camera:number){
 for(const w of COMBAT_ROOMS[s.room].walls??[]){
  const x=Math.round(w.x-camera);if(!at(x)||w.h<2)continue;
  r(c,ink,x,w.y,w.w,w.h);r(c,'#334955',x+1,w.y+1,w.w-2,w.h-1);
  r(c,'#72949b',x,w.y+1,1,w.h-2);r(c,'#526b75',x+w.w-2,w.y+2,1,w.h-3);
  for(let y=w.y+5;y<w.y+w.h-2;y+=7){r(c,'#1b2834',x+1,y,w.w-2,3);r(c,'#a1b3a6',x,y,Math.min(3,w.w),1);}
 }
}
function door(c:Pen,d:EnvDoor,camera:number,reduce:boolean){
 const x=Math.round(d.x-camera),y=d.y;if(!at(x))return;
 const h=d.h,color=d.state==='closed'?'#d7985e':'#75a99d';
 // A small head track and deck threshold remain where the leaf used to be.
 r(c,'#1b2431',x-8,y-h-5,19,6);r(c,slate,x-8,y-h-5,18,1);r(c,'#728384',x-7,y-h-3,2,2);
 r(c,'#283742',x+5,y-h+1,2,h-1);r(c,'#53616a',x+5,y-h+2,1,h-3);
 r(c,'#212634',x-8,y-2,20,3);r(c,'#6c7678',x-8,y-1,20,1);r(c,color,x+5,y-h-3,4,1);
 if(d.state==='open'){
  r(c,'#324651',x+3,y-h+1,3,h-2);r(c,'#63807d',x+5,y-h+3,1,h-6);
  r(c,'#b28e62',x+4,y-11,2,3);return;
 }
 const t=d.state==='broken'?1:d.state==='closed'?0:reduce?(d.age>7?.85:.30):clamp(d.age/16,0,1);
 const angle=t*Math.PI*.5,k=Math.cos(angle),s=Math.sin(angle),side=d.dir;
 const ox=x+side*7*t,oy=y-1-Math.sin(Math.PI*t)*5;
 const P=(a:number,b:number):Point=>[ox+a*k+b*s*side,oy+a*s*side-b*k];
 const quad=(col:string,a:number,b:number,w:number,height:number)=>poly(c,col,[P(a,b),P(a+w,b),P(a+w,b+height),P(a,b+height)]);
 const ln=(col:string,a:number,b:number,aa:number,bb:number)=>line(c,col,...P(a,b),...P(aa,bb));
 quad(ink,-5,0,12,h-1);quad('#586267',-4,1,10,h-3);quad('#45505a',-3,2,8,h-5);
 // Oil-dark wired glass, a white chip in the rim, angled ochre safety bars.
 quad('#252d37',-3,h-16,8,13);quad('#2d4b59',-2,h-14,6,9);ln('#6e969b',-2,h-10,1,h-5);
 ln('#8a9e9c',-4,2,-4,h-3);ln('#737d7f',5,4,5,h-4);quad('#222e37',-3,6,8,10);
 for(let j=0;j<2;j++){ln(oldBrass,-3,7+j*4,3,10+j*4);ln('#937962',-3,8+j*4,3,11+j*4);}
 quad('#171e29',1,17,4,4);quad(color,1,19,3,1);ln('#9b8980',-1,3,2,4);
 if(t>.6){r(c,'#9b896d',x+d.dir*6,y-2,3,1);r(c,'#4a4c57',x-d.dir*4,y-2,4,1);r(c,'#bd9769',x+d.dir*15,y-2,2,1);}
}
function valve(c:Pen,v:EnvValve,camera:number,tick:number){
 const x=Math.round(v.x-camera),y=v.y;if(!at(x))return;
 // Standpipe, drain and pressure gauge lead the eye to the actual active wheel.
 r(c,ink,x-5,y+12,16,6);r(c,'#40464e',x-4,y+12,14,3);
 for(let j=0;j<3;j++)r(c,'#202a33',x-2+j*4,y+14,2,2);
 r(c,'#101925',x-4,y-12,8,26);r(c,'#536874',x-3,y-11,6,25);r(c,'#879195',x-2,y-10,1,24);
 for(const dy of [-9,7]){r(c,'#252d37',x-5,y+dy,10,4);r(c,slate,x-5,y+dy,9,1);}
 r(c,'#333e48',x,y-6,9,3);r(c,'#707d81',x+5,y-13,2,10);
 oval(c,'#151e2b',x+6,y-14,4,4);oval(c,'#a8af9f',x+6,y-14,3,3);
 line(c,'#4f4c58',x+6,y-13,x+5+(v.spent?0:3),y-15);r(c,'#c99b67',x+7,y-15,1,1);
 if(v.spent){r(c,'#b39c85',x-3,y-1,7,2);line(c,'#685459',x-1,y+3,x+3,y+8);return;}
 oval(c,ink,x,y,8,8);oval(c,'#a36b60',x,y,7,7);oval(c,'#36444f',x,y,5,5);
 line(c,'#ba8070',x-5,y-3,x+5,y+3);line(c,'#bc816d',x-3,y+5,x+3,y-5);r(c,'#e3bd88',x-1,y-1,3,2);
 r(c,(Math.floor(tick/36)%2)?'#b88263':'#ce9c74',x-3,y-7,4,1);
}
// Rotate the local pixels, not the canvas. Eight posed orientations stay crisp.
function prop(c:Pen,q:EnvProp,camera:number,tick:number,reduce:boolean){
 const x=Math.round(q.x-camera),y=Math.round(q.y);if(!at(x))return;
 if(q.state==='spent'&&q.kind==='bottle'){
  r(c,'#374e55',x-7,y+1,4,1);r(c,'#7caaa0',x-6,y,2,1);line(c,'#5e8b8c',x+2,y+1,x+4,y-1);r(c,'#baab91',x+7,y+1,2,1);return;
 }
 const loose=q.state==='floor';const raw=loose?(q.kind==='bottle'?-.41:-.18):q.state==='held'?-.8:q.angle;
 const angle=Math.round(raw/(Math.PI/8))*(Math.PI/8),k=Math.cos(angle),s=Math.sin(angle);
 const P=(a:number,b:number):Point=>[Math.round(x+a*k-b*s),Math.round(y+a*s+b*k)];
 const ln=(col:string,a:number,b:number,aa:number,bb:number)=>line(c,col,...P(a,b),...P(aa,bb));
 const quad=(col:string,a:number,b:number,w:number,h:number)=>poly(c,col,[P(a,b),P(a+w,b),P(a+w,b+h),P(a,b+h)]);
 if(loose){r(c,'#17222b',x-7,y+2,14,1);if(!reduce&&mod(tick+q.x,124)<8){r(c,'#c0d8c8',x-3,y-5,3,1);r(c,'#9bbdbb',x-2,y-6,1,3);}}
 if(q.kind==='bottle'){
  quad('#16262d',-6,-3,8,6);quad('#488f82',-5,-2,7,4);quad('#7bb5a1',-4,-2,1,4);quad('#d6c89e',-2,-2,3,4);
  quad('#537e76',2,-1,4,2);ln('#d7aa70',5,-1,5,1);ln('#9dd8bb',-5,-2,-3,-2);
 }else if(q.kind==='wrench'){
  ln('#141b29',-6,1,5,1);ln('#7d929b',-6,0,2,0);ln('#b5bbb0',-5,-1,1,-1);
  ln('#b3baae',2,-1,4,-3);ln('#b3baae',4,-3,6,-3);ln('#889b9f',2,0,5,2);ln('#889b9f',5,2,7,0);
  ln('#586872',-6,0,-6,-1);
 }else{
  quad('#1d2430',-7,-2,14,4);quad('#80645e',-6,-1,12,2);ln('#b18c70',-5,-2,3,-2);
  ln('#bbc1a8',1,-2,1,1);ln('#7a8884',2,-2,2,1);ln('#a79683',6,-2,6,1);ln('#35414b',5,-1,5,1);
 }
}
function mist(c:Pen,v:EnvValve,camera:number,front:boolean,reduce:boolean){
 if(v.steamTicks<=0)return;const x=v.x-camera,y=v.y,age=240-v.steamTicks;if(!at(x))return;
 const strength=Math.min(1,(age+1)/9,v.steamTicks/20),clock=reduce?49:age;
 const a=c.globalAlpha;
 for(let i=0;i<(front?9:15);i++){
  const j=i+(front?27:0),rand=rnd(j,97),s=(rand%2)?1:-1;
  const t=mod(clock*(front?.65:.47)+(rand%67),62)/62,drift=(7+t*36)*s;
  const px=x+3+drift,py=y+2-((rand>>>8)%13)-Math.sin(t*2.8)*13;
  const width=5+Math.round(t*11),h=3+Math.round(t*7),alpha=strength*(1-t*.65)*Math.min(1,t*8);
  c.globalAlpha=a*alpha*(front?.17:.35);
  const col=front?'#bac9cd':(i%2?'#a7bcc0':'#8d9faf');
  r(c,col,px-width*.67,py-h,width*1.4,2);r(c,col,px-width,py-h+2,width*2,h+1);r(c,col,px-width*.65,py+2,width*1.4,2);
 }
 c.globalAlpha=a;
 if(!front){
  c.globalAlpha=a*strength*.64;line(c,'#cfe6dc',x+3,y-1,x+11,y-8);line(c,'#77a9b5',x+3,y-1,x+18,y-4);c.globalAlpha=a;
 }
}
function ring(c:Pen,x:number,y:number,age:number,radius:number,reduce:boolean){
 const a=c.globalAlpha;
 const u=clamp(age/31,0,1),extent=reduce?13:4+u*(radius-4);if(!at(x,-extent,384+extent))return;
 c.globalAlpha=a*(1-u)*.55;
 for(let k=0;k<20;k++){
  const angle=k*Math.PI/10,ex=x+Math.cos(angle)*extent,ey=y+Math.sin(angle)*extent*.37;
  line(c,'#d4bb88',ex,ey,ex-Math.sin(angle)*(reduce?1:3),ey+Math.cos(angle));
 }
 c.globalAlpha=a;
}
/** A few streaks of pipe water on the plate lip, not moving hazards. Shadows stay
 * below the footing so the wet patches never read as holes in the floor. */
function leaks(c:Pen,s:CombatState,cam:number,reduced:boolean){
 const floor=COMBAT_ROOMS[s.room].floor,age=reduced?14:s.worldTime,worldXs=[[95,377],[276,487],[350,702],[95,447],[276,740],[95,702]][s.room];
 for(const x of worldXs){const sx=x-cam;if(!at(sx,-20,404))continue;
  const t=mod(age+x,119),h=s.room===3?42:49;
  r(c,'#293a47',sx-12,floor+3,25,1);r(c,'#43545d',sx-7,floor+4,10,1);r(c,'#58616a',sx+6,floor+4,4,1);
  if(t<37){const yy=floor-h+Math.round(h*t*t/(37*37));r(c,'#73929a',sx,yy,1,2);}
  else if(t<54){const dx=1+Math.floor((t-37)/3);r(c,'#607681',sx-dx,floor+2,3,1);r(c,'#7b8686',sx+dx-1,floor+2,2,1);}
 }
}
function looseReceipt(c:Pen,s:CombatState,cam:number,reduced:boolean){
 const x=557-cam,y=118;if(!at(x))return;
 if(s.trial.evidence){r(c,'#839485',x+15,y-18,2,1);return;}
 // The curled corner under the printer disappears permanently for this room once collected.
 r(c,'#27262b',x+9,y-14,10,8);r(c,'#c9b88f',x+9,y-14,9,5);r(c,'#e1cf9d',x+10,y-12,7,1);
 r(c,'#766555',x+10,y-13,5,1);r(c,'#766555',x+11,y-11,3,1);r(c,'#aa987b',x+10,y-9,8,1);
 const phase=reduced?0:Math.floor(s.worldTime/36)%3;r(c,phase===1?'#edc483':'#bb9865',x+15,y-19,2,1);
}
function relayShutter(c:Pen,s:CombatState,cam:number,front:boolean,reduced:boolean){
 const x=328-cam;if(!at(x))return;
 const heavy=s.guards.find(g=>g.id==='relay-shield'),h=heavy?Math.max(0,37-Math.floor((reduced?14:heavy.poseTime)*3)):37;
 // Closed scenery belongs behind the cast. The lifting grille briefly masks a
 // responding guard's arrival; no phantom barricade intersects the playable deck.
 if((!heavy&&front)||(heavy&&!front)||h<=0)return;
 r(c,'#303d44',x,146,26,h);
 for(let k=1;k<h;k+=4){r(c,'#536065',x,146+k,26,1);if(k+1<h)r(c,'#222e37',x,147+k,26,1);}
 r(c,'#766c5e',x,145+h,26,1);if(h>=17){r(c,'#292d33',x+7,146+h-13,12,3);r(c,'#998868',x+10,146+h-12,7,1);}
}
function keepsake(c:Pen,s:CombatState,cam:number,reduced:boolean){
 const x=630-cam,y=181;if(!at(x))return;
 if(!s.trial.charm){
  // Frayed ring on the upper left, asymmetrical red plastic, cindered bottom.
  r(c,'#786774',x-3,y-4,4,1);r(c,'#8d8283',x-4,y-3,1,2);r(c,'#8c7175',x,y-3,1,2);r(c,'#503e48',x-3,y-1,3,1);
  line(c,'#a46065',x,y-2,x+2,y-1);r(c,'#8c3847',x+1,y-1,5,2);r(c,'#ac4f55',x+2,y,5,1);r(c,'#5f303b',x+2,y+1,6,1);
  r(c,'#291f2a',x+4,y+2,3,1);r(c,'#39303c',x+8,y+1,1,1);
  const tick=mod(s.worldTime,151);if(!reduced&&tick>=25&&tick<34){r(c,'#b991b4',x-3,y-4,2,1);if(tick<29)r(c,'#856f9c',x+6,y-3,2,1);}
 }
 // The hook lies behind this shallow pipe cuff, not painted over the foreground.
 r(c,'#28242f',x-7,y-6,6,6);r(c,'#6d5654',x-7,y-6,6,1);r(c,'#463944',x-6,y-5,4,5);
}
function ember(c:Pen,s:CombatState,cam:number,reduced:boolean){
 const g=s.guards.find(g=>g.id==='lock-01');if(!g||g.mode!=='patrol'||g.timer<=0||g.stunTicks>0||!at(g.x-cam))return;
 // The stub stays tucked at the corner of the guard's mouth. Suspicion makes him drop it.
 const dir=g.facing,x=Math.round(g.x)-cam+dir*5,y=g.y-24,tick=reduced?42:Math.floor(g.poseTime);
 line(c,'#c0b195',x,y,x+dir*4,y-1);r(c,mod(tick,91)<18?'#ffc48b':'#bc785c',x+dir*4,y-1,1,1);
 if(reduced)return;
 const a=c.globalAlpha;for(let i=0;i<4;i++){const t=mod(tick+i*12,56)/56,drift=Math.sin(t*5+i)*2+t*4;
  c.globalAlpha=a*.36*(1-t);r(c,'#a7a5ae',x+dir*(4+drift),y-2-t*13,t>.5?2:1,2);
 }c.globalAlpha=a;
}
// Authored walls retain their exact design. A collision lays down a native
// 3–6px scuff on that specific wall for the current attempt, never on the HUD.
function wallMarks(c:Pen,s:CombatState,cam:number,reduced:boolean){
 for(const m of s.env.wallMarks??[]){
  const x=m.x-cam,v=-m.dir,age=Math.max(0,s.worldTime-m.born);if(!at(x,-8,392))continue;
  const dark=m.lethal?'#572d40':'#37495b',light=m.lethal?'#ad5e60':'#75a6ad';
  line(c,dark,x,m.y-3,x+v,m.y);line(c,dark,x+v,m.y,x+v*2,m.y+3);r(c,light,x+v,m.y-1,1,2);
  r(c,dark,x+v*2,m.y+4,1,1);
  if(age<11&&!reduced){
   const bright=m.lethal?'#d88778':'#b4e9e7',dx=1+Math.floor(age*.63),spread=Math.floor(age*.29);
   r(c,bright,x+v*dx,m.y-2-spread,2,1);r(c,light,x+v*(dx+2),m.y+1+spread,1,1);
  }
 }
}
export function paintCombatEnvironment(c:Pen,s:CombatState,camera:number,reduced=false):void{
 if(!s.env)return;const cam=Math.round(camera);
 c.save();try{
  c.imageSmoothingEnabled=false;ribs(c,s,cam);leaks(c,s,cam,reduced);wallMarks(c,s,cam,reduced);
  if(s.room===2){relayShutter(c,s,cam,false,reduced);looseReceipt(c,s,cam,reduced);}
  if(s.room===3)keepsake(c,s,cam,reduced);
  for(const v of s.env.valves){valve(c,v,cam,reduced?0:s.worldTime);mist(c,v,cam,false,reduced);}
  for(const d of s.env.doors)door(c,d,cam,reduced);
  for(const q of s.env.props)if(q.state!=='held'&&q.state!=='flying')prop(c,q,cam,s.worldTime,reduced);
 }finally{c.restore();}
}
export function paintCombatEnvironmentFront(c:Pen,s:CombatState,camera:number,reduced=false):void{
 if(!s.env)return;const cam=Math.round(camera);
 c.save();try{
  c.imageSmoothingEnabled=false;if(s.room===0)ember(c,s,cam,reduced);if(s.room===2)relayShutter(c,s,cam,true,reduced);
  for(const q of s.env.props)if(q.state==='held'||q.state==='flying'){
   if(q.state==='flying'&&s.chronoActive)paintActOneTracer(c,{x:q.x-cam,y:q.y,vx:q.vx,vy:q.vy,thrown:true,chrono:true,reducedMotion:reduced});
   prop(c,q,cam,s.worldTime,reduced);
  }
  for(const v of s.env.valves)mist(c,v,cam,true,reduced);
  for(const n of s.env.noises)ring(c,n.x-cam,n.y,n.age,n.radius,reduced);
  for(const g of s.guards)if(g.stunTicks>0&&g.mode!=='down'&&at(g.x-cam)){
   const x=Math.round(g.x-cam),y=g.y-(g.body?.state==='airborne'?22:14),phase=reduced?0:Math.floor(mod(s.worldTime/6,4));r(c,'#a6ccc6',x-5+phase,y,2,1);r(c,'#e3c286',x+4-phase,y-3,2,1);
  }
 }finally{c.restore();}
}
