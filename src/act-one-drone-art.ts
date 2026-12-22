/** Кассета I • Canvas-only art for the fictional Vector sentries and their wall panel.
 * All positions are world-space centers. Only the simulation moves bodies or changes state.
 */
import {DEEP_COMBAT_TUNING as T} from './types/contracts.ts';
import type { DroneAlert, DroneVisual, SecurityPanelVisual } from './types/contracts.ts';

type Pen=CanvasRenderingContext2D;
type Ink=Exclude<DroneAlert,'disabled'>;
const floor=184;
const scanDepth=94;
const colors:Readonly<Record<Ink,{beam:string;edge:string;eye:string;badge:string}>>={
 patrol:{beam:'#20c4ef',edge:'#73dcee',eye:'#d0fbf9',badge:'#1c6075'},
 suspicious:{beam:'#ffc037',edge:'#f0c562',eye:'#fff2b1',badge:'#a46d27'},
 alert:{beam:'#fa3044',edge:'#f57277',eye:'#ffded0',badge:'#b44b56'},
};

// Bevel, scraped shoulder and dark lower battery. Exactly 14×10 in native pixels.
const hull=[
 '....oo........',
 '...omooooo....',
 '..ohhhhhhsso..',
 '.ohmmmmdmmsoo.',
 'ohhmmsmdmmhmoo',
 'omomsmdmmoeooo',
 'owomsmmhoeefoo',
 'ooolsdddmsssoo',
 '.o.ossssoo.o..',
 '.....oloo.....',
] as const;
const metal:Readonly<Record<string,string>>={
 o:'#0d121c',m:'#394653',h:'#77838d',s:'#272e3a',d:'#1c2532',
 w:'#8a6450',l:'#667e89',e:'#274b59',f:'#588086',
};
const deadMetal:Readonly<Record<string,string>>={
 o:'#0c111a',m:'#343a43',h:'#62636a',s:'#252832',d:'#1b202c',
 w:'#715648',l:'#4b6268',e:'#263136',f:'#3f4c50',
};
const muzzleX=6,muzzleY=4;
const finite=(x:number,y:number)=>Number.isFinite(x)&&Number.isFinite(y);
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));
const mod=(a:number,b:number)=>((a%b)+b)%b;
function r(c:Pen,ink:string,x:number,y:number,w=1,h=1){
 c.fillStyle=ink;c.fillRect(Math.round(x),Math.round(y),w,h);
}
function showPoint(x:number,y:number,w:number,h:number,pad:number){
 return x>=-pad&&x<w+pad&&y>=-pad&&y<h+pad;
}
type D=Readonly<DroneVisual&{vx?:number;vy?:number}>;
const disabled=(d:D)=>d.alert==='disabled'||d.disabled!==undefined;

function scanner(c:Pen,d:D,camera:number,tick:number,reduced:boolean,w:number,h:number,base:number){
 if(disabled(d))return;
 const x=Math.round(d.x-camera),y=Math.round(d.y);
 const ink=colors[d.alert as Ink];
 const last=Math.min(floor-1,h-1,y+scanDepth);
 if(last<0||y>=last||x<-98||x>w+98)return;
 // The outer band matches the patrol visibility envelope: dx=facing*.43*dy ± (.41*dy+7).
 // Three rect-strip passes give depth while preserving hard pixels on the foreground props.
 const first=Math.max(y+5,0);
 function strips(inside:number,alpha:number,paint:string){
  c.fillStyle=paint;c.globalAlpha=base*alpha;
  for(let py=first;py<=last;py+=2){
   const dy=py-y,cx=x+Math.round(d.facing*.43*dy);
   const half=Math.round((.41*dy+7)*inside);
   if(cx+half<0||cx-half>=w)continue;
   c.fillRect(cx-half,py,half*2+1,Math.min(2,last+1-py));
  }
 }
 c.globalCompositeOperation='lighter';
 strips(1,reduced?.094:.105,ink.beam);
 strips(.69,reduced?.079:.097,ink.beam);
 strips(.26,reduced?.055:.067,ink.edge);
 if(!reduced){
  const t=Math.floor(tick),sweep=15+mod(t+Math.round(d.x/7),62),py=y+sweep;
  if(py>=0&&py+1<=last){
   c.globalAlpha=base*.11;
   const cx=x+Math.round(d.facing*.43*sweep),half=Math.round((.41*sweep+7)*.93);
   r(c,ink.edge,cx-half,py,half*2+1,1);
  }
 }
 c.globalAlpha=base;
 c.globalCompositeOperation='source-over';
}

/** Bounded, pixel-aligned drawing of a purely visual aim trace supplied by the game state. */
function trace(c:Pen,x:number,y:number,tx:number,ty:number,ink:string,skip:number,w:number,h:number){
 const dx=tx-x,dy=ty-y,total=Math.min(900,Math.round(Math.max(Math.abs(dx),Math.abs(dy))));
 if(!total)return;
 c.fillStyle=ink;
 const xmin=Math.max(-4,Math.min(w+4,x)),xmax=Math.max(-4,Math.min(w+4,tx));
 const ymin=Math.max(-4,Math.min(h+4,y)),ymax=Math.max(-4,Math.min(h+4,ty));
 if((xmax===xmin&&(xmin===-4||xmin===w+4))||(ymax===ymin&&(ymin===-4||ymin===h+4)))return;
 for(let i=0;i<=total;i++){
  if(skip&&i%skip===skip-1)continue;
  const p=i/total,px=x+Math.round(dx*p),py=y+Math.round(dy*p);
  if(px>=0&&px<w&&py>=0&&py<h)c.fillRect(px,py,1,1);
 }
}
function aim(c:Pen,d:D,camera:number,reduced:boolean,w:number,h:number,base:number){
 if(disabled(d)||d.alert!=='alert'||d.laserTicks<=0||!finite(d.targetX,d.targetY))return;
 const x=Math.round(d.x-camera)+d.facing*muzzleX,y=Math.round(d.y)+muzzleY;
 const tx=Math.round(d.targetX-camera),ty=Math.round(d.targetY);
 let lock=1-clamp(d.laserTicks/T.rangedTellFrames,0,1);
 if(reduced)lock=.56;
 c.globalCompositeOperation='lighter';
 c.globalAlpha=base*(.38+lock*.3);
 trace(c,x,y,tx,ty,'#e96168',reduced?0:4,w,h);
 if(showPoint(tx,ty,w,h,4)){
  r(c,'#ff8d83',tx-4,ty,2,1);r(c,'#ff8d83',tx+3,ty,2,1);
  r(c,'#ff8d83',tx,ty-4,1,2);r(c,'#ff8d83',tx,ty+3,1,2);r(c,'#ffaaa0',tx,ty);
 }
 c.globalCompositeOperation='source-over';
 c.globalAlpha=base;
}
function alertBadge(c:Pen,ink:Ink,x:number,y:number){
 if(ink==='patrol')return;
 r(c,'#131621',x-3,y-14,7,8);r(c,colors[ink].badge,x-3,y-14,7,1);
 const fg=colors[ink].eye;
 if(ink==='suspicious'){
  r(c,fg,x-1,y-12,2,1);r(c,fg,x+1,y-11);r(c,fg,x,y-10);r(c,fg,x,y-8);
 }else{
  r(c,fg,x,y-12,1,3);r(c,fg,x,y-8);
 }
}
function wreck(c:Pen,d:D,x:number,y:number,tick:number,reduce:boolean,base:number){
 const age=Math.max(0,Math.floor(d.age));
 if(d.disabled==='emp'){
  if(age>=120)return;
  // Short, angular arcs at the battery, rather than an opaque flash.
  c.globalAlpha=base*clamp(1-age/149,.20,1)*.92;
  const phase=reduce?0:Math.floor(tick/5)%3;
  for(let i=0;i<3;i++){
   const side=i%2===0?-1:1, py=y-5+i*4-phase;
   const px=x+side*(5+i+(phase+i)%3);
   r(c,'#5994ec',px,py,3,1);r(c,'#8cddf3',px+1,py-2,1,2);
   r(c,'#c4f5ff',px+2,py-3,2,1);
  }
 }else if(d.disabled==='blade'||d.disabled==='deflect'||d.disabled==='pulse'){
  // The combat effects layer owns the impact and room illumination; only wreckage lives here.
  for(let i=0;i<4;i++){
   const t=reduce?8+i*6:mod(age+11+i*13,46),dy=3+Math.round(t*.44);
   if(!reduce&&age<11&&i>2)break;
   const sx=x+Math.round(Math.sin(t*.21+i)*3+dy*d.facing*.21);
   c.globalAlpha=base*(.42-.006*t);
   r(c,i%2?'#53455b':'#606877',sx,y-dy,1+Math.floor(t/19),2);
   if(i>0)r(c,'#444256',sx+1,y-dy+2,2,1);
  }
  if(!reduce){
   const t=mod(age,24);
   if(t<14)for(let i=0;i<3;i++){
    c.globalAlpha=base*(1-t/18);
    const side=i%2===0?-1:1,sx=x+side*Math.round(3+t*(.46+i*.13));
    const sy=Math.min(floor-1,y-2-Math.round(t*(.83-i*.15)-t*t*.044));
    r(c,i===1?'#ffc673':'#e98252',sx,sy,i===1?2:1,1);
   }
  }else r(c,'#ce8856',x+3*d.facing,y+1);
 }else if(d.disabled==='panel'&&age<18){
  // Power cut has its own dead, rectangular status; no fire or electric halo.
  c.globalAlpha=base*.65;r(c,'#72968a',x-1,y-7,3,1);r(c,'#516e66',x-2,y-7);
 }
 c.globalAlpha=base;
}
function paintBody(c:Pen,d:D,camera:number,tick:number,reduced:boolean,w:number,h:number,base:number){
 const x=Math.round(d.x-camera),y=Math.round(d.y);
 if(!showPoint(x,y,w,h,27))return;
 const dead=disabled(d),bank=!reduced&&Math.abs(d.vx??0)>.48?Math.sign(d.vx??0):0;
 const palette=dead?deadMetal:metal;
 if(dead)wreck(c,d,x,y,tick,reduced,base);
 for(let row=0;row<hull.length;row++)for(let col=0;col<14;col++){
  const shade=hull[row][col];
  if(shade==='.')continue;
  const shift=row<3?bank:row>7?-bank:0;
  const px=clamp((d.facing>0?col:13-col)+shift,0,13);
  r(c,palette[shade]??palette.o,x+px-7,y+row-5);
 }
 const look=d.facing,mx=x+look*muzzleX,my=y+muzzleY,ey=y+1;
 if(dead){
  if(d.disabled==='emp')r(c,'#5175ab',mx-look,ey);
  if(d.disabled==='blade'||d.disabled==='deflect'||d.disabled==='pulse')r(c,'#704930',mx-look,ey);
  return;
 }
 const ink=colors[d.alert as Ink],twinkle=reduced||mod(Math.floor(tick)+Math.round(d.x),54)<39;
 r(c,ink.badge,mx-look,ey-1,look===1?2:1,1);
 r(c,twinkle?ink.eye:ink.edge,mx,ey);
 r(c,ink.edge,mx-look,ey);
 r(c,'#202a39',mx-look*2,my-2);
 r(c,'#536576',Math.min(mx,mx-look*2),my-1,3,1);
 r(c,'#111925',mx,my);
 alertBadge(c,d.alert as Ink,x,y);
 if(d.alert==='alert'&&d.laserTicks>0){
  // One hard opening glint + small locked emitter. No full-frame flash, no camera shake here.
  const flash=!reduced&&d.laserTicks>=T.rangedTellFrames-3;
  r(c,flash?'#fff6e6':'#f9aaa1',mx,my);
  if(flash){
   r(c,'#ffdfcc',mx-2,my,5,1);r(c,'#ffdfcc',mx,my-2,1,5);
   r(c,'#fff6e6',mx-1,my-1,2,2);
   c.globalCompositeOperation='lighter';c.globalAlpha=base*.14;
   r(c,'#ec3c49',mx-3,my-2,7,5);
   c.globalCompositeOperation='source-over';c.globalAlpha=base;
  }
 }
}
function paintPanel(c:Pen,p:Readonly<SecurityPanelVisual>,camera:number,tick:number,reduced:boolean,w:number,h:number,base:number){
 if(!finite(p.x,p.y))return;
 const x=Math.round(p.x-camera),y=Math.round(p.y);
 if(!showPoint(x,y,w,h,22))return;
 const progress=clamp(Number.isFinite(p.progress)?p.progress:0,0,1);
 const active=!p.disabled&&progress>0;
 const blink=reduced||mod(Math.floor(tick),56)<40;
 const green=p.disabled?'#394b4a':active?(blink?'#f4bc63':'#bd8a52'):(blink?'#7ee6b7':'#65ad97');
 // Mount, seams, screws, grate and inset screen. All controls sit inside the wall plate.
 r(c,'#191c28',x-10,y+5,3,14);r(c,'#4d5560',x-9,y+6,1,13);
 r(c,'#101620',x-9,y-8,18,18);r(c,'#293641',x-8,y-7,16,16);
 r(c,'#788088',x-8,y-7,15,1);r(c,'#586571',x-8,y-6,1,13);
 r(c,'#19222e',x+7,y-6,1,14);r(c,'#28313c',x-7,y+8,13,1);
 r(c,'#56626c',x-6,y-5);r(c,'#56626c',x+5,y+6);
 r(c,'#141e29',x-5,y-4,10,5);r(c,p.disabled?'#243036':'#223b3e',x-4,y-3,8,3);
 r(c,'#17222d',x-4,y+3,8,4);r(c,'#54646c',x-3,y+4,4,1);
 r(c,p.disabled?'#415454':'#667b77',x-3,y+5,2,1);
 r(c,green,x+3,y-3,2,1);
 if(!p.disabled){
  c.globalCompositeOperation='lighter';c.globalAlpha=base*(active?.23:.14);
  r(c,green,x+1,y-4,5,3);c.globalCompositeOperation='source-over';c.globalAlpha=base;
 }else{
  r(c,'#81b3a4',x-3,y-2,1,1);r(c,'#81b3a4',x-2,y-1,2,1);
  r(c,'#81b3a4',x,y-2,2,1);r(c,'#81b3a4',x+1,y-3,1,1);
 }
 if(active){
  r(c,'#111722',x-12,y-15,24,5);r(c,'#777d74',x-12,y-15,24,1);
  r(c,'#474641',x-11,y-11,22,1);
  const lit=Math.max(1,Math.min(20,Math.floor(progress*20)));
  for(let i=0;i<20;i++){
   if(i%4===3&&i>=lit-1)continue;
   r(c,i<lit?'#f0be73':'#49504f',x-10+i,y-13,1,2);
   if(i%4===3&&i<lit-1)r(c,'#a27e57',x-10+i,y-13,1,2);
  }
 }
}

/** Call after the set and before actors. Canvas state is restored; no screen-space dim layer. */
export function paintActOneDrones(
 c:Pen,drones:readonly D[],panel:Readonly<SecurityPanelVisual>|null|undefined,
 camera:number,tick:number,reduced:boolean,
):void{
 if(drones.length===0&&!panel)return;
 const w=c.canvas.width,h=c.canvas.height,base=c.globalAlpha;
 c.save();
 try{
  c.globalCompositeOperation='source-over';c.imageSmoothingEnabled=false;
  for(const d of drones)if(finite(d.x,d.y))scanner(c,d,camera,tick,reduced,w,h,base);
  if(panel)paintPanel(c,panel,camera,tick,reduced,w,h,base);
  for(const d of drones)if(finite(d.x,d.y))aim(c,d,camera,reduced,w,h,base);
  for(const d of drones)if(finite(d.x,d.y))paintBody(c,d,camera,tick,reduced,w,h,base);
 }finally{c.restore();}
}
