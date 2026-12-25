import type { ActOneAudio, ActOneFxCue } from './act-one-fx.ts';
import type {CombatPlayer} from './act-one-combat.ts';
import {DEEP_COMBAT_TUNING as T} from './types/contracts.ts';

/** A presentation event describing pixels in the fictional world; this layer never edits the combat state. */
export type ActOneEffectEvent = {
  type: string;
  x: number;
  y: number;
  id?: string;
  kind?: string;
  method?: string;
  weapon?:string;combo?:number;
  facing?: number;
  dx?:number;
  dy?:number;
};
type Platform = { x: number; y: number; w: number };
type Brush = CanvasRenderingContext2D;
type Tone = 'caramel'|'ice'|'steam'|'rust'|'brass';
type ImpactKind = 'tell'|'drone-tell'|'shot'|'drone-shot'|'parry'|'emp'|'blast'|'panel'|'block'|'cut'|'slash'|'surge'|'clash'|'breach';
type Impact = { kind:ImpactKind;x:number;y:number;facing:1|-1;dx:number;dy:number;born:number;worldBorn:number;id?:string };
type Stain = { x:number;y:number;w:number;h:number;tone:Tone;dark:boolean };
type Spark = { x:number;y:number;vx:number;vy:number;life:number;total:number;tone:Tone;length:number;gravity:number };
type Case = { x:number;y:number;vx:number;vy:number;r:number;rest:boolean;bounces:number;ring:boolean;born:number };
type Charge = { x:number;y:number;since:number;id?:string };
export type ActOneAftermath = {
  room: number | null;
  timeMs: number;
  worldMs: number;
  lastClock: number | null;
  serial: number;
  floor:number;
  impacts:Impact[];
  marks:Stain[];
  casings:Case[];
  sparks:Spark[];
  shocks:Charge[];
};
export type ActOneAftermathStep = {
  room:number; floor:number; clockMs:number; worldClockMs?:number; chip?:'quiet'|'force';
  events?:readonly ActOneEffectEvent[]; platforms?:readonly Platform[];
  paused?:boolean; reducedMotion?:boolean;
  wallBounds?:{left:number;right:number};
};
export type ActOneAftermathPaint = {
  cameraX:number; clockMs?:number;
  pass:'back'|'front'; reducedMotion?:boolean;
  strike?:{player:Readonly<CombatPlayer>;chip:'quiet'|'force'};
  /** The optional painter uses the identical cel and foot origin as the visible hero. */
  hero?:{x:number;y:number;halfWidth?:number;height?:number;paint?:(scratch:Brush,footX:number,footY:number)=>void};
};

const W=384,H=216, G=.27;
const LIMITS = { impacts:56, marks:208, casings:84, sparks:240, shocks:16 } as const;
const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
const frac=(v:number)=>clamp(v,0,1);
const help=(n:number,s:number)=>{let x=Math.imul(n+1,0x1e35a7bd)^Math.imul(s+1,0x5f356495);x=Math.imul(x^(x>>>15),0x6c50b47d);return ((x^(x>>>14))>>>0)/4294967296};
const color={caramel:'#e9996e',ice:'#83dee5',steam:'#91a4b2',rust:'#7e3d47',brass:'#bb9663'};
const cut=(n:number,min:number,max:number)=>Math.floor(clamp(n,min,max));
const expel=(value:string|undefined)=>value==='blade'||value==='deflect'||value==='pulse';
const known = (k:string) => Object.hasOwn(LIMITS,k);
function put<K extends 'impacts'|'marks'|'casings'|'sparks'|'shocks'>(s:ActOneAftermath,k:K,value:ActOneAftermath[K][number]){
  const items=s[k] as typeof value[];
  if(known(k)&&items.length>=LIMITS[k])items.shift();items.push(value);
}
export function createActOneAftermath():ActOneAftermath {
  return {room:null,timeMs:0,worldMs:0,lastClock:null,serial:0,floor:184,impacts:[],marks:[],casings:[],sparks:[],shocks:[]};
}
export function resetActOneAftermath(s:ActOneAftermath):void {
  Object.assign(s,createActOneAftermath());
}
function impact(s:ActOneAftermath,e:ActOneEffectEvent,kind:ImpactKind){
  const x=Number.isFinite(e.dx)?e.dx!:(e.facing===-1?-1:1),y=Number.isFinite(e.dy)?e.dy!:0;
  const l=Math.hypot(x,y)||1,d=x<0?-1:1;
  put(s,'impacts',{kind,x:e.x,y:e.y,born:s.timeMs,worldBorn:s.worldMs,facing:d,dx:x/l,dy:y/l,id:e.id});
}
function clearWarning(s:ActOneAftermath,e:ActOneEffectEvent,kind:ImpactKind){
  for(let i=s.impacts.length-1;i>=0;i--)if(s.impacts[i].kind===kind&&s.impacts[i].id===e.id)s.impacts.splice(i,1);
}
function dust(s:ActOneAftermath,e:ActOneEffectEvent,count:number,tone:Tone,seed:number,burst:number){
  const dir=e.facing===-1?-1:1;
  for(let i=0;i<count;i++){
    const r=help(i,seed),q=help(i+57,seed);
    const life=90+Math.floor(help(i+9,seed)*270);
    put(s,'sparks',{x:e.x+(r-.5)*4,y:e.y+(q-.5)*3,vx:burst*(r-.54)+dir*.29,vy:-.36-q*burst*.44,
      life,total:life,length:i%4===0?3:i%3===0?2:1,tone,gravity:tone==='steam'?.021:.17});
  }
}
function markBlood(s:ActOneAftermath,e:ActOneEffectEvent,seed:number){
  // Low-key print-like marks, no body detail. The positions stay on the same part of the set as the camera pans.
  const d=e.facing===-1?-1:1;
  for(let i=0;i<13;i++){
    const a=help(i+52,seed),b=help(i+37,seed),y=e.y+Math.round((b-.45)*19);
    put(s,'marks',{x:e.x+Math.round((a-.42)*28)+d*4,y:Math.min(s.floor-2,y),w:i%5===0?3:i%3===0?2:1,h:i%6===0?2:1,tone:'rust',dark:i%3!==0});
  }
  for(let i=0;i<6;i++)put(s,'marks',{x:e.x-10+Math.round(help(i+11,seed)*23),y:Math.min(s.floor-1,e.y+11+Math.round(help(i+15,seed)*6)),w:2+i%4,h:1,tone:'rust',dark:i%3!==0});
}
function markBurn(s:ActOneAftermath,e:ActOneEffectEvent,seed:number){
  for(let i=0;i<19;i++){
    const u=help(i+59,seed),v=help(i+65,seed);
    put(s,'marks',{x:e.x+Math.round((u-.5)*39),y:Math.round(e.y+6-(v*v)*23),w:2+i%5,h:i%9===0?2:1,tone:'brass',dark:i%5!==0});
  }
}
function shock(s:ActOneAftermath,e:ActOneEffectEvent){
  const old=e.id?s.shocks.find(q=>q.id===e.id):undefined;
  if(old){old.since=s.timeMs;old.x=e.x;old.y=e.y;return;}
  put(s,'shocks',{x:e.x,y:e.y,since:s.timeMs,id:e.id});
}
function spawn(s:ActOneAftermath,e:ActOneEffectEvent,reduce:boolean,chip:'quiet'|'force'){
  if(![e.x,e.y].every(Number.isFinite))return;
  const seed=++s.serial,d=e.facing===-1?-1:1,method=e.method??e.kind;
  switch(e.type){
    case 'stroke':
      for(let i=s.impacts.length-1;i>=0;i--)if(s.impacts[i].kind==='slash'||s.impacts[i].kind==='surge')s.impacts.splice(i,1);
      impact(s,e,chip==='force'?'slash':'surge');return;
    case 'surface-hit': impact(s,e,'block');if(!reduce)dust(s,e,5,'brass',seed,2.8);return;
    case 'clash': impact(s,e,'clash');if(!reduce){dust(s,e,14,'brass',seed,6.2);dust(s,e,8,'ice',seed+3,4.8);}return;
    case 'door-breach': case 'door-impact':
      impact(s,e,'breach');if(!reduce){dust(s,e,e.type==='door-breach'?16:9,'brass',seed,5.4);dust(s,e,6,'steam',seed+5,2.8);}return;
    case 'prop-hit': case 'prop-break':
      impact(s,e,'block');if(!reduce)dust(s,e,10,e.type==='prop-hit'?'brass':'ice',seed,4.2);return;
    case 'wall-jump': case 'wall-slide':
      if(!reduce){dust(s,e,e.type==='wall-jump'?9:4,'brass',seed,2.8);if(e.type==='wall-jump')dust(s,e,5,'steam',seed+7,2.2);}return;
    case 'tell': case 'drone-tell':
      clearWarning(s,e,e.type);impact(s,e,e.type);return;
    case 'weapon-shot': {
      impact(s,e,'shot');if(!reduce){dust(s,e,e.weapon==='shotgun'?14:6,'caramel',seed,e.weapon==='shotgun'?6.2:3.8);dust(s,e,3,'steam',seed+11,2.0);}
      put(s,'casings',{x:e.x-d*3,y:e.y+2,vx:-d*(1.18+help(5,seed)*.72),vy:-1.8-help(9,seed)*1.1,
        r:seed%4,rest:false,bounces:0,ring:false,born:s.timeMs});return;
    }
    case 'weapon-stun': case 'domino': case 'body-wall':
      impact(s,e,'block');if(!reduce)dust(s,e,9,e.type==='body-wall'&&chip==='quiet'?'ice':'brass',seed,4.2);return;
    case 'shot': case 'drone-shot':
      clearWarning(s,e,e.type==='shot'?'tell':'drone-tell');
      impact(s,e,e.type);if(!reduce)dust(s,e,e.type==='shot'?8:7,e.type==='shot'?'caramel':'ice',seed,3.8);
      if(e.type==='shot'){
        put(s,'casings',{x:e.x-d*3,y:Math.min(s.floor-1,e.y+2),vx:-d*(1.25+help(5,seed)*.77),vy:-1.8-help(9,seed)*1.1,
          r:seed%4,rest:false,bounces:0,ring:false,born:s.timeMs});
      }
      return;
    case 'parry': impact(s,e,'parry');if(!reduce){dust(s,e,16,'ice',seed,6.4);dust(s,e,8,'caramel',seed+13,5.2);}return;
    case 'absolute-parry': impact(s,e,'parry');if(!reduce){dust(s,e,22,'caramel',seed,7.2);dust(s,e,16,'ice',seed+17,6.6);}return;
    case 'block':
      if(e.id!=='door'){impact(s,e,'block');if(!reduce)dust(s,e,8,'brass',seed,4.2);}return;
    case 'hit':
      if(e.kind==='kill'){impact(s,e,'cut');markBlood(s,e,seed);if(!reduce){dust(s,e,15,'rust',seed,5.4);dust(s,e,7,'caramel',seed+19,4.6);}}
      else if(e.kind==='ko'||e.kind==='wound'){impact(s,e,'emp');if(e.kind==='ko')shock(s,e);if(!reduce){dust(s,e,14,'ice',seed,4.8);dust(s,e,5,'steam',seed+23,2.8);}}
      else if(e.kind==='plate'){impact(s,e,'block');if(!reduce)dust(s,e,9,'brass',seed,4.4);}
      return;
    case 'drone-down':
      clearWarning(s,e,'drone-tell');impact(s,e,method==='emp'?'emp':'block');if(!reduce)dust(s,e,12,method==='emp'?'ice':'brass',seed,3.9);return;
    case 'drone-crash':
      if(expel(method)){markBurn(s,e,seed);impact(s,e,'blast');if(!reduce){dust(s,e,32,'caramel',seed,7.2);dust(s,e,10,'steam',seed+29,3.5);}}
      else{impact(s,e,'emp');if(!reduce)dust(s,e,10,'ice',seed,3.4);}
      return;
    case 'panel': impact(s,e,'panel');if(!reduce)dust(s,e,8,'ice',seed,2.6);return;
    case 'jump':
      if(!reduce)dust(s,{...e,y:e.y-1},e.id==='rebound'?10:5,e.id==='rebound'?(chip==='quiet'?'ice':'brass'):'steam',seed,e.id==='rebound'?4.2:2.6);return;
    case 'step':
      if(!reduce&&(e.id==='skid'||e.id==='sprint'))dust(s,{...e,y:e.y-1},e.id==='skid'?8:4,'steam',seed,e.id==='skid'?3.8:2.5);return;
    case 'dash': case 'brake': case 'land':
      if(!reduce){
        dust(s,{...e,y:e.y-1},e.type==='land'?12:9,s.room===-1?'ice':'steam',seed,e.type==='land'?4.6:3.8);
        if(e.type==='dash')dust(s,{...e,y:e.y-3},5,chip==='force'?'caramel':'ice',seed+31,3.2);
      }return;
    case 'steam':
      if(!reduce)dust(s,e,12,'steam',seed,2.6);return;
  }
}
const lengths:Record<ImpactKind,number>={cut:145,slash:174,surge:168,clash:218,breach:146,tell:355,'drone-tell':408,shot:133,'drone-shot':132,parry:222,emp:165,blast:1480,panel:590,block:116};
const ageOf=(s:ActOneAftermath,v:Impact)=>v.kind==='tell'||v.kind==='drone-tell'?s.worldMs-v.worldBorn:s.timeMs-v.born;
/** Pass the same unscaled millisecond clock every time. World clock is optional and only sustains telegraphs in Chrono. */
export function stepActOneAftermath(s:ActOneAftermath,o:ActOneAftermathStep):readonly ActOneFxCue[]{
  if(s.room!==o.room){resetActOneAftermath(s);s.room=o.room;}
  if(!Number.isFinite(o.clockMs))return [];
  const dt=s.lastClock===null?0:clamp(o.clockMs-s.lastClock,0,65);
  s.lastClock=o.clockMs;s.floor=Number.isFinite(o.floor)?o.floor:184;
  if(o.paused)return [];
  const oldWorld=s.worldMs;
  s.worldMs=Number.isFinite(o.worldClockMs)?o.worldClockMs!:s.worldMs+dt;
  const worldDt=clamp(s.worldMs-oldWorld,0,dt);
  s.timeMs+=dt;
  const lo=o.wallBounds?.left??0,hi=o.wallBounds?.right??1600;
  const notes:ActOneFxCue[]=[];
  for(let k=s.sparks.length-1;k>=0;k--){
    const p=s.sparks[k],f=worldDt*.06;p.life-=worldDt;
    if(p.life<=0){s.sparks.splice(k,1);continue;}
    p.x+=p.vx*f;p.vy+=p.gravity*f;p.y+=p.vy*f;
    if(p.y>=s.floor-1){p.y=s.floor-1;p.vy*=-.27;p.vx*=.78;}
  }
  for(const p of s.casings){
    if(p.rest)continue;
    let ticks=worldDt*.06;
    while(ticks>0){
      const f=Math.min(1,ticks),last=p.y;ticks-=f;p.r+=p.vx*f*.38;
      p.vy+=G*f;p.y+=p.vy*f;p.x+=p.vx*f;
      if(p.x<lo||p.x>hi){p.x=clamp(p.x,lo,hi);p.vx*=-.46;}
      if(p.vy<0)continue;
      let deck=s.floor-1;
      for(const pl of o.platforms??[])if(p.x>=pl.x&&p.x<pl.x+pl.w&&last<=pl.y&&p.y>=pl.y-1)deck=Math.min(deck,pl.y-1);
      if(p.y<deck)continue;
      p.y=deck;p.bounces++;p.vy*=-.40;p.vx*=.65;
      if(!p.ring){p.ring=true;notes.push('case-ring');}
      if(Math.abs(p.vy)<.70||p.bounces>2){p.rest=true;p.r=0;p.vy=p.vx=0;break;}
    }
  }
  for(let i=s.impacts.length-1;i>=0;i--)if(ageOf(s,s.impacts[i])>=lengths[s.impacts[i].kind])s.impacts.splice(i,1);
  for(let i=s.shocks.length-1;i>=0;i--)if(s.timeMs-s.shocks[i].since>=2000)s.shocks.splice(i,1);
  for(const e of o.events??[])spawn(s,e,!!o.reducedMotion,o.chip??'quiet');
  return notes.length>1?notes.slice(0,1):notes;
}

function dot(c:Brush,ink:string,a:number,x:number,y:number,w=1,h=1){
  if(a<=.001||!Number.isFinite(x+y+w+h))return;
  const l=Math.max(0,Math.round(x)),t=Math.max(0,Math.round(y)),r=Math.min(W,Math.round(x+w)),b=Math.min(H,Math.round(y+h));
  if(l<r&&t<b){c.globalAlpha=frac(a);c.fillStyle=ink;c.fillRect(l,t,r-l,b-t);}
}
function stroke(c:Brush,ink:string,a:number,sx:number,sy:number,dx:number,dy:number){
  const n=Math.max(1,Math.floor(Math.max(Math.abs(dx),Math.abs(dy))));
  for(let i=0;i<=n;i++)dot(c,ink,a,sx+dx*i/n,sy+dy*i/n);
}
function ring(c:Brush,ink:string,a:number,x:number,y:number,w:number){
  for(let row=-w;row<=w;row++){
    const t=Math.abs(row),r=w-(t>w/2?Math.round((t-w/2)*.73):0);
    if(t===w)dot(c,ink,a,x-r,y+row,2*r+1,1);
    else{dot(c,ink,a,x-r,y+row);dot(c,ink,a,x+r,y+row);}
  }
}
function split(c:Brush,a:number,x:number,y:number){
  const l=cut(x-16,4,W-32),t=cut(y-8,0,H-16);
  if(a<=.001||!c.canvas)return;
  for(const [dy,d] of [[1,-2],[7,2],[13,-1]]){
    c.globalAlpha=a;c.drawImage(c.canvas,l,t+dy,28,1,l+d,t+dy,28,1);
    dot(c,d>0?'#97cbdb':'#bf8bab',a*.70,l+d,t+dy,4,1);
  }
}
type Flash = { rgb:string;x:number;y:number;gain:number;range:number };
function flash(s:ActOneAftermath,v:Impact,reduce:boolean):Flash|null {
  const a=ageOf(s,v);if(a<0)return null;
  const k=v.kind;
  if(k==='tell'||k==='drone-tell'||k==='panel'||k==='slash'||k==='surge')return null;
  const duration=k==='blast'?58:k==='parry'?55:k==='shot'||k==='drone-shot'?47:38;
  if(a>=duration)return null;
  const cold=k==='emp'||k==='parry'||k==='drone-shot';
  const range=k==='blast'?105:k==='parry'?59:k==='emp'?41:50;
  const gain=(1-a/duration)* (reduce?.30:1)*(k==='blast'?.47:k==='parry'?.35:.28);
  return {rgb:cold?'#6ecbde':'#ed9c69',x:v.x+(k==='shot'?v.facing*5:0),y:v.y,gain,range};
}
function wallLight(c:Brush,v:Flash,camera:number,a:number,reduce:boolean){
  const sx=v.x-camera,sy=v.y,r=v.range;
  if(sx+r<0||sx-r>W)return;
  c.globalCompositeOperation='lighter';
  // Stepped pools are diffusion only: no canvas blur, pixel geometry stays intact.
  const layers=reduce?2:4;
  for(let i=0;i<layers;i++){
    const p=1-i*.19,rx=Math.round(r*p),ry=Math.round(r*.53*p);
    for(let dy=-ry;dy<ry;dy+=3){
      const w=Math.round(rx*Math.sqrt(Math.max(0,1-((dy+1.5)/ry)**2)));
      dot(c,v.rgb,a*v.gain*(i===0?.11:.086),sx-w,sy+dy,w*2+1,3);
    }
  }
  c.globalCompositeOperation='source-over';
}
const heroScratch=new WeakMap<Brush,{surface:HTMLCanvasElement;pen:Brush}>();
function lightHero(c:Brush,hero:NonNullable<ActOneAftermathPaint['hero']>,camera:number,flashes:readonly Flash[],a:number){
  const hw=Math.max(2,hero.halfWidth??10),height=Math.max(4,hero.height??38);
  const lit=flashes.map(v=>({v,d:Math.max(0,Math.hypot(v.x-hero.x,(v.y-(hero.y-height*.52))*1.24)-hw)})).filter(({v,d})=>d<v.range);
  if(!lit.length)return;
  if(!hero.paint||!c.canvas?.ownerDocument){
    for(const {v,d} of lit)dot(c,v.rgb,a*v.gain*.28*(1-d/v.range),hero.x-camera-hw,hero.y-1,hw*2,1);
    return;
  }
  let surface=heroScratch.get(c);
  if(!surface){
    const source=c.canvas.ownerDocument.createElement('canvas');source.width=104;source.height=82;
    const pen=source.getContext('2d');if(!pen)return;surface={surface:source,pen};heroScratch.set(c,surface);
  }
  const {surface:paper,pen}=surface,ox=52,oy=62;
  pen.globalAlpha=1;pen.globalCompositeOperation='source-over';pen.imageSmoothingEnabled=false;
  pen.clearRect(0,0,paper.width,paper.height);hero.paint(pen,ox,oy);
  // Keep the exact alpha of the pose but replace its color with the short hit of light.
  const main=lit.reduce((best,q)=>q.v.gain*(1-q.d/q.v.range)>best.v.gain*(1-best.d/best.v.range)?q:best);
  pen.globalCompositeOperation='source-in';pen.fillStyle=main.v.rgb;pen.fillRect(0,0,paper.width,paper.height);
  pen.globalCompositeOperation='source-over';
  c.globalAlpha=a*main.v.gain*.82*(1-main.d/main.v.range);
  c.globalCompositeOperation='lighter';c.drawImage(paper,Math.floor(hero.x-camera)-ox,Math.floor(hero.y)-oy);
  c.globalCompositeOperation='source-over';
}
const warmSwipe=['#943444','#ec5b47','#ffa65d','#ffe4b0'];
const blueSwipe=['#455092','#3b9fbb','#59e5ed','#e0fff0'];
/** Project a compact light shape onto the attack axis, snapping to the native grid. */
function strikeCel(c:Brush,v:Impact,x:number,y:number,age:number,a:number,reduce:boolean){
  const t=frac(age/lengths[v.kind]),d=v.dx,n=v.dy;
  const opacity=a*(1-t*t)*(reduce?.64:1),ic=v.kind==='slash'?warmSwipe:blueSwipe;
  const path=(ink:string,alpha:number,u:number,w:number,U:number,Y:number)=>{
    stroke(c,ink,opacity*alpha,x+d*u-n*w,y+n*u+d*w,d*(U-u)-n*(Y-w),n*(U-u)+d*(Y-w));
  };
  if(reduce){path(ic[2],.8,6,0,22,0);return;}
  if(v.kind==='slash'){
    const growth=Math.max(.30,Math.min(1,age/46)),r=23+(1-(1-t)**2)*12;
    const end=-1.03+2.32*growth,start=end-(1.42-.85*t);
    for(let j=0;j<31;j++){
      const k=j/30,phi=start+(end-start)*k,rad=(r-(1-k)*8),width=.35+5*Math.sin(k*Math.PI);
      const u=5+rad*Math.cos(phi),w=rad*Math.sin(phi);
      path(ic[0],.82,u-1.9,w,u-width-1,w);
      path(ic[1],.95,u,w,u-width,w);
      if(k>.24)path(ic[2],1,u+.5,w,u-width*.32,w);
      if(k>.65)path(ic[3],.93,u+.65,w,u+.1,w);
    }
    if(t>.14){path(ic[1],.64,36,2,41,0);path(ic[2],.56,25,-21,29,-25);}
  }else{
    const l=11+Math.min(1,age/42)*25;
    const beam=[[.13,2],[.35,-2],[.48,2],[.68,-4],[.77,-1],[1.04,-2]];
    for(let j=1;j<beam.length;j++){const [u,w]=beam[j-1],[U,Y]=beam[j];
      path(ic[0],.85,u*l-1,w+2,U*l-1,Y+2);path(ic[1],.97,u*l,w+1,U*l,Y+1);path(ic[3],.98,u*l,w,U*l,Y);
    }
    path(ic[2],.90,l*.37,0,l*.55,5);path(ic[2],.74,l*.55,5,l*.78,3);
    path(ic[1],.73,l*.52,-1,l*.61,-7);path(ic[2],.91,l*.61,-7,l*.75,-8);
  }
}
/** Draw the implant on the same simulation frame as the fist. Contact holds the
 * contour still while sparks disperse on their own clock. Cancels cut it cleanly. */
function paintStroke(c:Brush,p:Readonly<CombatPlayer>,force:boolean,camera:number,a:number,reduce:boolean){
  if(p.weapon||p.attackParried||p.attackPhase==='idle'||p.takedownTicks)return;
  const k=p.attackFrame-T.attackStartupFrames;
  if(k<0||k>=T.attackActiveFrames+2)return;
  const ink=force?warmSwipe:blueSwipe,dx=p.attackX,dy=p.attackY;
  const x=p.x-camera,y=p.y-(p.combo===2?12:19),side=p.attackFacing*(p.combo===1?-1:1);
  const line=(i:number,alpha:number,u:number,v:number,U:number,V:number)=>{
    const b=side*v,d=side*(V-v);
    stroke(c,ink[i],a*alpha,x+dx*u-dy*b,y+dy*u+dx*b,dx*(U-u)-dy*d,dy*(U-u)+dx*d);
  };
  if(reduce){if(p.attackPhase==='active')line(2,.75,10,0,20,0);return}
  // Leave a fine filament along the distance actually covered, even when a
  // wall shortened the lunge. Let the body break the line in the middle.
  const travel=(p.x-p.attackOriginX)*dx+(p.y-p.attackOriginY)*dy;
  if(travel>15){
    const tail=Math.min(travel,48),fade=k<T.attackActiveFrames?1:.35;
    line(1,.62*fade,-tail,-1,-9,-1);
    line(3,.86*fade,-tail*.72,0,-7,0);
    line(2,.57*fade,-tail+2,4,-tail*.65,4);
  }
  const foot=p.combo===2;
  if(k>=T.attackActiveFrames){
    // The last few chips separate from the outer edge on the two settling cels.
    const gap=k-T.attackActiveFrames;
    for(let i=0;i<5;i++){
      const u=18+gap*3-i*i*.45,v=(i-1)*(4+gap);
      line(i%2?2:3,gap?.35:.7,u,v,u+2,v+1);
    }
    return;
  }
  // A hook sweeps down, an elbow cuts upward, a kick drives straight through.
  const beat=Math.min(2,Math.floor(k*3/T.attackActiveFrames));
  const length=(foot?24:p.combo===1?17:21)+[0,4,1][beat];
  const end=foot?.74:[.14,.75,1.1][beat],begin=foot?-.74:[-1.04,-.98,-.32][beat];
  for(let j=0;j<=38;j++){
    const t=j/38,angle=begin+(end-begin)*t;
    const u=length*Math.cos(angle)-5*(1-t),v=Math.sin(angle)*(foot?10:18);
    const thickness=Math.sin(t*Math.PI)*(foot?5:3.6);
    line(0,.7,u-thickness-2,v,u-1,v);
    line(1,.94,u-thickness,v,u,v);
    if(t>.14)line(2,1,u-thickness*.52,v,u,v);
    if(t>.46)line(3,1,u,v,u+1,v);
  }
  if(foot)line(3,.9,8,0,length+5,0);
  else line(2,.85,6,-8,15,-9);
}
function paintImpact(c:Brush,v:Impact,age:number,a:number,camera:number,reduce:boolean,hero?:ActOneAftermathPaint['hero']){
  if(age<0)return;
  const x=v.x-camera,y=v.y,d=v.facing;
  if(x< -60||x>W+60)return;
  switch(v.kind){
    case 'tell': case 'drone-tell': {
      const warm=v.kind==='tell',e=reduce?.54:.45+.27*frac(Math.min(age/105,(lengths[v.kind]-age)/62));
      dot(c,warm?'#ffb69e':'#ffb18d',a*e,x-3,y,7,1);
      dot(c,'#eeddd0',a*e,x,y-2,1,5);
      if(!reduce){dot(c,'#c55f63',a*e*.7,x-2,y-2,5,1);dot(c,'#fce9dd',a*e,x,y,2,1);}return;
    }
    case 'shot': case 'drone-shot': {
      const warm=v.kind==='shot',e=(1-frac(age/135))*a*(reduce?.56:1);
      if(age<54){dot(c,warm?'#ffe1b8':'#d7f4f4',e,x-2,y-1,5,3);dot(c,warm?'#df976d':'#71d1dd',e*.83,d>0?x:x-8,y,8,1);
        if(!reduce){stroke(c,color[warm?'caramel':'ice'],e*.8,x,y,d*5,-4);stroke(c,color[warm?'caramel':'ice'],e*.72,x,y,d*5,3);}}
      return;
    }
    case 'parry': case 'clash': {
      const f=1-frac(age/lengths[v.kind]);
      if(reduce){dot(c,'#e0e9ec',f*a*.55,x-2,y,5,1);dot(c,'#e0e9ec',f*a*.55,x,y-2,1,5);return;}
      if(age<55){dot(c,'#fff0e4',a*f*.95,x-4,y-1,9,3);dot(c,'#fff0e4',a*f*.89,x-1,y-4,3,9);split(c,a*f*.20,x,y);}
      ring(c,v.kind==='clash'?'#ffc784':'#94e6e8',a*f*.65,x,y,4+Math.floor(age*.074));
      if(age>31)ring(c,'#8c78a9',a*f*.37,x,y,Math.max(2,Math.floor(age*.052)));
      return;
    }
    case 'surge': case 'slash':
      strikeCel(c,v,hero?hero.x-camera:x,hero?hero.y-18:y-18,age,a,reduce);return;
    case 'cut': case 'breach': {
      const t=age/lengths[v.kind],f=(1-t)*a;
      if(t<.4)dot(c,v.kind==='cut'?'#ffe2ac':'#d6c2aa',f*.72,x-2,y-1,5,2);
      if(!reduce)stroke(c,'#e89069',f*.69,x+v.dx*3,y+v.dy*3,v.dx*13*t,v.dy*13*t);
      return;
    }
    case 'emp': case 'block': {
      const e=(1-frac(age/lengths[v.kind]))*a,ink=v.kind==='emp'?'#9ce8ec':'#e0c885';
      dot(c,ink,e*.67,x-2,y,5,1);
      if(!reduce){
        stroke(c,ink,e*.59,x-6,y+3,5,-4);stroke(c,ink,e*.70,x-1,y-1,2,3);stroke(c,ink,e*.46,x+1,y+2,6,-6);
      }return;
    }
    case 'panel': {
      const e=a*(1-frac(age/lengths.panel))*.55,k=reduce?0:Math.floor(age/125);
      dot(c,'#a39271',e,x-5,y-2,11,1);dot(c,'#769ba1',e,x-3,y+3+k,6,1);return;
    }
    case 'blast': {
      const f=1-frac(age/690);
      if(age<72){dot(c,'#eac4a9',a*(reduce?.44:.86)*f,x-4,y-3,9,5);}
      if(!reduce&&f>0)ring(c,'#d9a08c',a*f*.34,x,y-5,3+Math.floor(age*.038));
      // Cooling soot keeps climbing after the local light is out.
      for(let i=0;i<(reduce?2:6);i++){
        const e=1-frac((age-i*73)/840),t=Math.max(0,age-i*73);
        if(age<i*73)continue;
        dot(c,i%2?'#414149':'#4b4650',a*e*.38,x-3+i*2+help(i,55)*4+(reduce?0:t*.008),y-5-i*4-(reduce?0:t*.028),4+(i%3),2+(i%2));
      }return;
    }
  }
}
function paintShocks(c:Brush,s:ActOneAftermath,o:ActOneAftermathPaint,a:number) {
  for(const v of s.shocks){
    const age=s.timeMs-v.since,phase=o.reducedMotion?0:Math.floor(age/109),x=v.x-o.cameraX,y=Math.min(s.floor-4,v.y+11);
    const opacity=(1-frac(age/2000))*a;
    if(x< -20||x>W+20)continue;
    if(o.reducedMotion){dot(c,'#73acb3',opacity*.42,x-3,y,7,1);continue;}
    for(let i=0;i<4;i++){
      const px=x-12+Math.round(help(i,phase+7)*21),py=y+Math.round(help(i+3,phase+3)*8);
      stroke(c,'#417390',opacity*.57,px,py,3,-3);stroke(c,'#8adbdc',opacity*.83,px+3,py-3,3,2);
    }
  }
}
/** Call back after the set, front after actors and before the HUD/CRT. Camera must match world rendering. */
export function paintActOneAftermath(c:Brush,s:ActOneAftermath,o:ActOneAftermathPaint):void{
  if(!Number.isFinite(o.cameraX)||s.room===null)return;
  const a=c.globalAlpha,reduce=!!o.reducedMotion,camera=Math.round(o.cameraX);
  c.save();
  try{
    c.imageSmoothingEnabled=false;c.globalCompositeOperation='source-over';
    const lights:Flash[]=[];
    for(const p of s.impacts){const f=flash(s,p,reduce);if(f)lights.push(f);}
    if(o.pass==='back'){
      for(const m of s.marks)dot(c,m.tone==='rust'?(m.dark?'#512b39':'#873c48'):(m.dark?'#292025':'#50434a'),a*(m.dark?.90:.73),m.x-camera,m.y,m.w,m.h);
      for(const p of s.casings){
        const x=p.x-camera,y=p.y;
        const k=(Math.abs(Math.round(p.r))%3===1&&!p.rest&&!reduce)?1:0;
        const fade=p.rest?clamp(.86-(s.timeMs-p.born)*.000018,.40,.86):.96;
        dot(c,'#4b3733',a*.70,x-1,y+1,3,1);dot(c,p.rest?'#a88b61':'#cb9f63',a*fade,x,y,2-k,k+1);
        if(!k&&!p.rest)dot(c,'#edd097',a*.62,x,y,1,1);
      }
      for(const f of lights)wallLight(c,f,camera,a,reduce);
    }else{
      if(lights.length&&o.hero)lightHero(c,o.hero,camera,lights,a);
      paintShocks(c,s,o,a);
      if(o.strike)paintStroke(c,o.strike.player,o.strike.chip==='force',camera,a,reduce);
      for(const v of s.impacts){
        if(o.strike&&(v.kind==='slash'||v.kind==='surge'))continue;
        paintImpact(c,v,ageOf(s,v),a,camera,reduce,o.hero);
      }
      if(!reduce)for(const p of s.sparks){
        const x=p.x-camera,y=p.y,fade=frac(p.life/p.total);
        dot(c,color[p.tone],a*fade*(p.tone==='steam'?.43:.84),x,y,p.length,1);
      }
    }
  }finally{c.restore();}
}
export function actOneAftermathShake(s:ActOneAftermath,reduce=false):readonly [number,number]{
  if(reduce)return [0,0];
  let dx=0,dy=0,weight=0;
  for(let i=s.impacts.length-1;i>=0;i--){
    const v=s.impacts[i],age=s.timeMs-v.born;
    const peak=v.kind==='parry'||v.kind==='clash'?3:v.kind==='cut'||v.kind==='emp'||v.kind==='blast'||v.kind==='breach'?2:v.kind==='block'||v.kind==='shot'?1:0;
    if(!peak||age<0||age>=54)continue;
    const drive=peak*(1-age/55);if(drive<=weight)continue;
    weight=drive;const value=age<17?drive:age<35?-drive:drive*.72;
    dx=Math.round(v.dx*value)||0;dy=Math.round(v.dy*value)||0;
  }
  return [dx,dy];
}
/** Sloping rain only occasionally contacts the exposed shoulders; no particle array, no full-frame shimmer. */
export function paintActOneRainContact(c:Brush,o:{clockMs:number;x:number;y:number;uncovered?:boolean;reducedMotion?:boolean}):void{
  if(o.reducedMotion||o.uncovered===false||![o.clockMs,o.x,o.y].every(Number.isFinite))return;
  const frame=Math.floor(o.clockMs/16.667),a=c.globalAlpha;c.save();
  try{
    for(let i=0;i<2;i++){
      const t=(frame+i*12)%22;if(t>6)continue;
      const x=o.x+(i===0?-7:5)+Math.round(help((frame/22)|0,51+i)*4),y=o.y-29+i*2;
      if(t<3)dot(c,'#87a8bb',a*.45,x+2-t,y-3+t,1,2);
      else{dot(c,'#8bb7c4',a*.50*(1-(t-3)/5),x-1-(t-3),y-1,2,1);dot(c,'#648d9f',a*.39,x+2+(t-3),y-2,1,1);}
    }
  }finally{c.restore();}
}
/** Plays only event-specific foley. Cue timestamps, story and character movement remain with the caller. */
export function playActOneAftermathAudio(audio:Pick<ActOneAudio,'play'>,events:readonly ActOneEffectEvent[]){
  let asked=0;
  for(const e of events){
    let cue:ActOneFxCue|undefined;
    const method=e.method??e.kind;
    switch(e.type){
      case 'clash':cue='clash';break;
      case 'door-breach':cue='door-tear';break;
      case 'door-impact':cue='door-thud';break;
      case 'door-open':cue='latch';break;
      case 'prop-pickup':cue='prop-lift';break;
      case 'prop-throw':cue='prop-spin';break;
      case 'prop-hit':cue='prop-clang';break;
      case 'prop-break':cue='prop-break';break;
      case 'jump':if(e.id==='rebound')cue='boot-scrape';break;
      case 'wall-jump':cue='boot-scrape';break;
      case 'step': cue='foot-heat';break;
      case 'brake': case 'land': cue='land-heat';break;
      case 'tell': cue='shot-tell';break;
      case 'shot': cue='shot';break;
      case 'weapon-shot':cue=e.weapon==='shotgun'?'shotgun':e.weapon==='smg'?'smg':'pistol';break;
      case 'weapon-empty':cue='empty-click';break;
      case 'weapon-pickup':cue='prop-lift';break;
      case 'weapon-throw':cue='prop-spin';break;
      case 'weapon-stun':cue='prop-clang';break;
      case 'body-wall':case 'domino':cue='door-thud';break;
      case 'drone-tell': cue='laser';break;
      case 'drone-shot': cue='drone-shot';break;
      case 'drone-down': if(method==='emp')cue='emp';else if(expel(method))cue='drone-fall';break;
      case 'drone-crash': if(expel(method))cue='drone-crash';else cue='drone-floor';break;
      case 'panel': cue='panel';break;
      case 'steam': cue='steam';break;
      case 'block': if(e.id!=='door')cue='guard-block';break;
    }
    if(cue&&(asked++<4))audio.play(cue);
  }
}
