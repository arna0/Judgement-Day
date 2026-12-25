/** Cassette I DP. Native 320 × 180 integer pixels, independently staged from the street camera. */
import type { CutDirection, CutFlash, CutShot } from './types/contracts.ts';
import type { CutEvidence } from './content/act-one-direction.ts';
import { type Pen, type Point, clamp, mod, rnd, rect as r, line, poly, oval, glow, dap, bolt, label, frame, staticStrip } from './act-one-ink.ts';
import { paintActOneInterviewWide } from './act-one-interview-wide.ts';
import {
 paintOtsDoctor, paintOtsMarat, paintDeskConfrontation, paintWindowReflection, paintMoodGrade, paintCutSplice,
 type SessionStage, type MoodGrade, type MaratPosture, type DoctorPosture, type DeskEvidenceState
} from './act-one-cinematic-shots.ts';
export type { SessionStage, MoodGrade, MaratPosture, DoctorPosture, DeskEvidenceState };

export const ACT_ONE_CUT_WIDTH=320,ACT_ONE_CUT_HEIGHT=180;
const W=ACT_ONE_CUT_WIDTH,H=ACT_ONE_CUT_HEIGHT;
const cold='#689eac';
const clamp01=(v:number)=>clamp(Number.isFinite(v)?v:0,0,1);
const here=(v:number)=>Number.isFinite(v)?Math.max(0,v):0;
const ease=(v:number)=>{const t=clamp01(v);return t*t*(3-2*t)};
const out=(v:number)=>1-(1-clamp01(v))**3;
const pulse=(t:number,start:number,peak:number,end:number)=>t<=peak?ease((t-start)/(peak-start)):1-ease((t-peak)/(end-peak));
const snap=(n:number)=>Math.round(n);
export type ActOneCutOptions={direction:CutDirection;elapsedMs:number;clockMs:number;tapeClockMs?:number;speaker?:'marat'|'doctor'|'other'|'none';typing?:boolean;letterTick?:number;recording?:boolean;doctorGlassesOff?:boolean;rewinding?:boolean;reduced?:boolean;targetWidth?:number;targetHeight?:number;previousLetterbox?:boolean;evidence?:CutEvidence;sessionStage?:SessionStage;moodGrade?:MoodGrade;maratPosture?:MaratPosture;doctorPosture?:DoctorPosture;deskEvidence?:DeskEvidenceState;evidenceFocused?:boolean;shotChanged?:boolean;cutSeed?:number};
export type EvidenceHotspot=Readonly<{x:number;y:number;w:number;h:number;tag:string;note:string}>;
export function actOneEvidenceHotspot(evidence:CutEvidence='signature'):EvidenceHotspot{
 if(evidence==='receipt'||evidence==='thermal')return {x:138,y:90,w:66,h:24,tag:'23:00 / №88',note:'Закрыто до 23:00 — без подписи сменщика.'};
 if(evidence==='medical')return {x:224,y:68,w:42,h:34,tag:'КОНТУР 09',note:'Модуль снят с учёта, печать 4-й роты.'};
 if(evidence==='charm')return {x:184,y:76,w:46,h:36,tag:'КРАСНЫЙ ПЛАСТИК',note:'Оплавленный брелок без имени. Личная вещь.'};
 return {x:136,y:78,w:92,h:20,tag:'СТАТЬЯ [ЗАЧЁРКНУТО]',note:'Поле обвинения вымарано чёрным маркером.'};
}
export type ActOneCutSound='table-slam'|'cup-ring'|'paper'|'pen-click'|'glasses'|'ptsd-flash'|'stop'|'latch';
export type ActOneCutAudioCue=Readonly<{cue:ActOneCutSound;atMs:number}>;
const FLASH_AT=620,FLASH_MS=240;
const actionSounds:Partial<Record<NonNullable<CutDirection['action']>,readonly ActOneCutAudioCue[]>>={slam_table:[{cue:'table-slam',atMs:300},{cue:'cup-ring',atMs:395}],flip_page:[{cue:'pen-click',atMs:95},{cue:'paper',atMs:230}],write_note:[{cue:'pen-click',atMs:200}],remove_glasses:[{cue:'glasses',atMs:380}],adjust_glasses:[{cue:'glasses',atMs:285}],close_folder:[{cue:'paper',atMs:470}],press_stop:[{cue:'stop',atMs:420}]};
export function actOneCutActionCue(d:CutDirection):ActOneCutAudioCue|undefined{return d.action?actionSounds[d.action]?.[0]:undefined}
export function actOneCutAudio(d:CutDirection):readonly ActOneCutAudioCue[]{const a=d.action?actionSounds[d.action]??[]:[];return d.flash?[...a,{cue:'ptsd-flash',atMs:FLASH_AT}]:d.shot==='insert_evidence'&&d.action!=='flip_page'?[...a,{cue:'paper',atMs:96}]:a}
export function actOneCutFlashVisible(d:CutDirection,elapsedMs:number,reduced=false):boolean{return !reduced&&!!d.flash&&elapsedMs>=FLASH_AT&&elapsedMs<FLASH_AT+FLASH_MS;}
export function actOneLetterboxHeight(active:boolean,elapsedMs:number,reduced=false,previous=false):number{if(reduced||active===previous)return active?16:0;const p=ease(elapsedMs/272);return snap(16*(active?p:1-p));}

type Surface={canvas:HTMLCanvasElement;g:Pen};
type Stage={canvas?:Surface};
const stages=new WeakMap<Pen,Stage>();
function surface(c:Pen,w:number,h:number):Surface|undefined{const d=c.canvas?.ownerDocument??(typeof document==='undefined'?undefined:document);if(!d)return;const cv=d.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');if(!g)return;g.imageSmoothingEnabled=false;return {canvas:cv,g};}
function seam(c:Pen,col:string,...pts:Point[]){for(let j=1;j<pts.length;j++)line(c,col,...pts[j-1],...pts[j]);}
function tone(c:Pen,col:string,alpha:number,f:()=>void){c.save();c.globalAlpha*=alpha;f();c.restore();}
function prism(c:Pen,col:string,x:number,y:number,w:number,h:number,d:number,tilt=0){poly(c,col,[[x,y],[x+w,y+tilt],[x+w-d,y+h+tilt],[x-d,y+h]]);}
function microBars(c:Pen,y:number,shade:string){for(let x=0;x<W;x+=47){r(c,shade,x,y,18+x%14,1);r(c,shade,x+4,y+2,8+x%9,1);}}
function paper(c:Pen,x:number,y:number,w:number,h:number,slant:number,tilt:number=0){
 prism(c,'#252230',x+3,y+5,w,h,slant,tilt);prism(c,'#ada08a',x,y,w,h,slant,tilt);prism(c,'#d9c4a3',x+1,y+1,w-2,h-3,slant,tilt);line(c,'#ead3ad',x+1,y+1,x+w-2,y+tilt+1);
}
function mug(c:Pen,x:number,y:number,k:number,t:number,steaming=true){
 // Ceramic enamel, chipped rim and a separate shadow. k is the height of the jump in local pixels.
 oval(c,'#392938',x+3,y+11,21,5);y-=k;const rx=19;
 seam(c,'#302632',[x+11,y-19],[x+23,y-18],[x+28,y-13],[x+28,y-2],[x+22,y+4],[x+13,y+4]);
 poly(c,'#946f65',[[x+9,y-19],[x+22,y-18],[x+26,y-13],[x+26,y-3],[x+21,y+1],[x+12,y+1],[x+14,y-3],[x+20,y-3],[x+22,y-7],[x+22,y-14],[x+12,y-15]]);
 poly(c,'#453747',[[x-rx,y-21],[x+rx,y-21],[x+15,y+4],[x+11,y+9],[x-11,y+9],[x-16,y+4]]);
 poly(c,'#8d6a65',[[x-rx+2,y-20],[x+16,y-20],[x+13,y+4],[x+9,y+7],[x-10,y+7],[x-14,y+3]]);
 poly(c,'#b38a73',[[x-rx+4,y-20],[x+1,y-21],[x+2,y+5],[x-8,y+6],[x-13,y+2]]);
 seam(c,'#d7a784',[x-rx+5,y-16],[x-rx+6,y-8],[x-rx+8,y-1]);
 oval(c,'#59404a',x,y-21,19,6);oval(c,'#d8b18f',x,y-22,17,5);oval(c,steaming?'#3b2d37':'#2a222c',x,y-22,14,3);r(c,'#a17868',x-8,y-22,11,1);r(c,'#65535b',x+9,y+3,3,2);
 if(steaming)for(let j=0;j<10;j++){const v=mod(t*.014+j*7,34),s=Math.sin(v*.3+t/1720)*3;const xx=snap(x-2+s-v*.16),yy=snap(y-27-v);tone(c,j%2?'#c9a583':'#a7857d',.22*(1-v/44),()=>r(c,j%2?'#c9a583':'#a7857d',xx,yy,v>14?5:3,1));}
}
function glasses(c:Pen,x:number,y:number,mode:number,width=33){const l=Math.round(width*.43),g=width-l-4,shade=mode<.5?'#7e98a5':'#a3978f';for(const [xx,w] of [[x,l],[x+l+5,g]]){poly(c,'#282536',[[xx,y],[xx+w,y-1],[xx+w-1,y+7],[xx+2,y+9]]);poly(c,'#5c657a',[[xx+2,y+2],[xx+w-2,y+1],[xx+w-3,y+6],[xx+4,y+7]]);line(c,shade,xx,y+1,xx+w,y);line(c,shade,xx+w,y,xx+w-1,y+6);}line(c,'#a4938a',x+l,y+2,x+l+5,y+1);seam(c,shade,[x+width,y],[x+width+6,y-2],[x+width+9,y+2]);}
// A tapered link shares the same elbow and wrist as its neighbour; the extra overlap
// keeps the raster connected even when the joint lands between two pixel rows.
function limbLink(c:Pen,col:string,a:Point,b:Point,from:number,to:number){
 const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy)||1,ux=dx/n,uy=dy/n,nx=-uy,ny=ux;
 poly(c,col,[[a[0]-ux+nx*from,a[1]-uy+ny*from],[b[0]+ux+nx*to,b[1]+uy+ny*to],
  [b[0]+ux-nx*to,b[1]+uy-ny*to],[a[0]-ux-nx*from,a[1]-uy-ny*from]]);
}
const blendPoint=(a:Point,b:Point,u:number):Point=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
function tableGrain(c:Pen,y0=28){
 r(c,'#1d202f',0,0,W,H);r(c,'#332b38',0,y0,W,H-y0);r(c,'#443641',0,y0+10,W,102);
 poly(c,'#533e45',[[0,48],[119,y0],[309,y0+2],[W,y0+7],[W,91],[0,151]]);
 function mark(x:number,y:number,v:number,n:number){line(c,n%4===0?'#5f484c':'#4c3c44',x,y,x+v,y-v*.09);}
 for(let i=0;i<68;i++){const n=rnd(i,105),v=n%40+8;mark(n%W,y0+7+(n>>>8)%(H-y0-5),v,n);}
 seam(c,'#6f5350',[0,149],[116,130],[220,122],[W,108]);line(c,'#26212f',0,153,W,112);line(c,'#3b2d37',0,160,W,118);
 r(c,'#201e2d',0,171,W,9);dap(c,'#77605e',0,y0+4,W,111,114,81);
}
function tapeBase(c:Pen){
 tableGrain(c,30);
 poly(c,'#201d2d',[[38,128],[49,76],[84,37],[249,37],[287,75],[267,141],[166,150]]);
 poly(c,'#171b2b',[[43,110],[67,39],[258,39],[282,71],[267,131],[61,134]]);
 poly(c,'#61505b',[[43,106],[69,36],[252,36],[276,67],[261,119],[64,125]]);
 poly(c,'#79727a',[[47,104],[72,38],[250,38],[272,67],[258,113],[65,120]]);
 poly(c,'#504b58',[[50,105],[72,42],[248,42],[265,67],[252,108],[65,115]]);
 seam(c,'#a89a94',[48,103],[72,39],[248,39],[273,68],[260,116]);
 poly(c,'#323348',[[63,115],[253,108],[259,114],[259,121],[63,127]]);r(c,'#2a2a3b',68,121,163,2);r(c,'#594b62',63,127,178,2);
 poly(c,'#232333',[[67,100],[85,48],[193,47],[213,63],[204,92],[186,105],[85,108]]);
 poly(c,'#75717a',[[70,99],[85,46],[191,46],[209,62],[199,93],[184,102],[84,104]]);
 poly(c,'#343542',[[73,96],[87,49],[190,49],[206,62],[197,91],[181,100],[85,101]]);
 poly(c,'#212b3b',[[87,62],[104,50],[181,50],[201,63],[194,83],[88,87],[79,77]]);
 poly(c,'#385063',[[88,63],[104,53],[180,53],[197,65],[190,81],[90,84],[82,76]]);
 line(c,'#7d8c90',87,63,195,62);r(c,'#1e2938',115,70,48,8);r(c,'#4c4050',119,74,43,2);
 frame(c,111,91,65,10,'#252936','#766367','#aa9290');label(c,'04-16 / I',120,93,'#cfb6a1');
 frame(c,212,57,46,21,'#202333','#49414e','#ad8d82');r(c,'#876c65',216,61,37,12);r(c,'#b59b7a',216,60,37,1);
 for(let j=0;j<6;j++){const x=218+j*6,y=62+Math.round((j-3)**2/2);r(c,j===5?'#a25558':'#e4c994',x,y,1,2);}label(c,'VU',220,68,'#66505c');
 frame(c,211,84,39,11,'#2b2c3c','#1e2836','#8a7277');r(c,'#354751',214,87,27,6);r(c,'#604754',241,86,5,7);
 for(const [x,y] of [[65,106],[74,47],[196,98],[247,46],[259,76],[245,105]] as const)bolt(c,x,y,'#a49592');
 for(let j=0;j<4;j++){poly(c,'#2e2a3b',[[83+j*14,114],[94+j*14,114],[92+j*14,123],[81+j*14,123]]);poly(c,'#665265',[[83+j*14,114],[93+j*14,114],[92+j*14,118],[82+j*14,118]]);r(c,'#8d7580',83+j*14,114,8,1);}
 for(let j=0;j<4;j++)r(c,'#393947',207+j*7,109,3,3);
}
function reel(c:Pen,x:number,y:number,t:number,fill:number){
 oval(c,'#151d2c',x+1,y+1,19,16);oval(c,'#697886',x,y,17,14);oval(c,'#283447',x,y,15,12);oval(c,'#494d5b',x,y,14,11);
 oval(c,'#282c3c',x,y,Math.round(6+fill*8),Math.round(5+fill*5));
 for(let j=0;j<3;j++){
  const phase=t+j*2.094;const vx=Math.cos(phase),vy=Math.sin(phase)*.76;const ax=x+vx*5,ay=y+vy*5,bx=x+vx*13,by=y+vy*13;
  poly(c,'#82919a',[[ax-vy*2,ay+vx*2],[ax+vy*2,ay-vx*2],[bx+vy*2.5,by-vx*2.5],[bx-vy*2.5,by+vx*2.5]]);
  line(c,'#bac0b6',ax-vy*2,ay+vx*2,bx-vy*2,by+vx*2);
 }
 oval(c,'#202937',x,y,5,4);oval(c,'#ab9787',x,y,3,2);r(c,'#d4bc9f',x-1,y-2,2,1);
}
function tapeShot(c:Pen,p:ActOneCutOptions,t:number,dt:number){
 staticStrip(c,'act1-tape-cinematic-01',W,H,0,tapeBase);
 const stop=p.direction.action==='press_stop',down=stop&&(dt>=420||p.reduced);
 // From the click onward sample the same reel angle; it must not pop back to a default.
 const recordingClock=down?Math.max(0,t-Math.max(0,dt-420)):t;
 const live=stop?!down:p.recording!==false,run=p.rewinding?(dt<135?0:-Math.max(0,dt-135)*.015):live||down?recordingClock*.006:0;
 const amp=p.typing===false?.09:.35+((rnd(Math.floor(p.letterTick??t/43),55)%7)*.085);
 const signal=!live&&!p.rewinding?.07:p.reduced?.38:p.rewinding?.67:amp;
 reel(c,103,69,run,.64);reel(c,176,69,run*1.23+1.73,.44);
 const angle=-2.52+signal*1.92;
 line(c,'#5b3c47',234,73,234+Math.cos(angle)*17,73+Math.sin(angle)*12);
 line(c,p.rewinding?'#e2b59a':'#f2b086',234,72,234+Math.cos(angle)*17,72+Math.sin(angle)*12);r(c,'#594b52',233,72,3,2);
 const tag=p.rewinding?(dt<135?'HOLD':'REW'):live?'REC':'STOP',on=p.reduced||mod(t,900)<660;
 if(!p.reduced&&live&&on)glow(c,'#ba5368',244,89,14,7,.23);
 r(c,live&&on&&!p.rewinding?'#ee7e82':p.rewinding?'#be9fad':'#5d636e',244,87,3,3);
 label(c,tag,217,87,p.rewinding?'#ddc5bd':live?'#e7a0a0':'#bdc6bf');
 // The transport's counter uses the same persisted cassette clock as the
 // in-frame VHS HUD. Animation phase still uses the local unpaused render clock.
 const read=p.tapeClockMs===undefined?t:here(p.tapeClockMs);
 const hold=down?Math.max(0,here(p.elapsedMs)-(p.reduced?0:420)):0;
 const seconds=Math.floor(Math.max(0,p.rewinding?(p.reduced?read:read-dt*3):read-hold)/1000);
 const time=String(Math.floor(seconds/60)%60).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 frame(c,154,112,43,9,'#272636','#35343f','#726571');label(c,time,163,114,'#aeb9a5');
 if(p.rewinding&&!p.reduced&&dt>128&&dt<396){const y=78+mod(Math.floor(dt*.14),19);r(c,'#c2a7ad',63,y,8,1);r(c,'#5e5b76',91,y,119,1);r(c,'#8c7889',202,y+3,44,1);}
 if(stop){
  const approach=p.reduced?1:ease((dt-30)/352),press=p.reduced?1:ease((dt-362)/58),release=p.reduced?0:ease((dt-687)/274);
  const off=snap((1-approach+release)*144),drop=snap(press*4);
  c.save();c.translate(off,snap(off*.35));
  // Her sleeve actually enters the frame: one continuous shape through cuff,
  // back of hand, bent knuckle and the index pad on the STOP key.
  limbLink(c,'#222839',[281,181],[152,141],22,12);limbLink(c,'#505c72',[281,181],[151,140],19,10);
  limbLink(c,'#92909d',[161,143],[149,140],11,10);
  poly(c,'#4a3949',[[153,132],[139,124],[127,123],[117,114+drop],[107,109+drop],[96,109+drop],[88,112+drop],[87,116+drop],[91,118+drop],[98,116+drop],[106,117+drop],[113,128],[109,131],[114,139],[125,146],[141,151],[153,149],[157,142]]);
  poly(c,'#b58375',[[152,135],[139,126],[126,126],[116,116+drop],[106,111+drop],[97,111+drop],[90,113+drop],[89,115+drop],[96,114+drop],[107,115+drop],[116,127],[113,132],[118,138],[129,143],[143,147],[151,146],[155,141]]);
  seam(c,'#d9af91',[91,114+drop],[98,112+drop],[106,113+drop],[115,118+drop],[124,126]);
  seam(c,'#8b6768',[118,128],[123,134],[132,138]);seam(c,'#986e6c',[117,134],[125,140],[132,141]);r(c,'#d7b494',90,114+drop,4,1);
  c.restore();
 }
 // The metallic keys depress at STOP and rewinding, rather than lighting a faux HTML control.
 if((!live||p.rewinding)&&!stop){r(c,'#403142',82+(p.rewinding?14:0),117,10,3);r(c,'#a98187',83+(p.rewinding?14:0),117,7,1);}
}

type HandTone='marat'|'metal'|'doctor';
function arm(c:Pen,x:number,y:number,side:number,kind:HandTone,grip:number,shoulder:Point,elbow:Point){
 const f=clamp01(grip),metal=kind==='metal',court=kind==='doctor';
 const outline=metal?'#1a2330':'#3d2636',base=metal?'#626c79':court?'#bc8b78':'#aa735f',high=metal?'#9ca9a8':court?'#e7bc98':'#d29c78',shadow=metal?'#444c5b':court?'#92666a':'#875a57';
 const main=court?'#4d596e':metal?'#835047':'#9e634e',lit=court?'#758396':metal?'#b27962':'#c27e5e',dark=court?'#242b40':'#543944';
 const flip=(p:readonly Point[])=>p.map(([u,v])=>[x+u*side,y+v] as Point);
 const P=(col:string,...pts:Point[])=>poly(c,col,flip(pts));
 const L=(col:string,...pts:Point[])=>seam(c,col,...flip(pts));
 const wrist:Point=[x-10*side,y+2],cuff:Point=blendPoint(elbow,wrist,metal?.44:.79);
 // Upper garment starts beyond a fixed edge. The cloth and forearm share the
 // elbow, and the final link extends INTO the palm instead of abutting it.
 limbLink(c,dark,shoulder,elbow,17,12);limbLink(c,dark,elbow,wrist,12,10);
 oval(c,dark,elbow[0],elbow[1],11,10);limbLink(c,main,shoulder,elbow,14,10);
 limbLink(c,main,elbow,cuff,10,8);oval(c,main,elbow[0],elbow[1],9,8);
 seam(c,lit,[shoulder[0],shoulder[1]-10],[elbow[0]+side,elbow[1]-8],[cuff[0],cuff[1]-6]);
 seam(c,dark,[elbow[0]-side*5,elbow[1]+3],[elbow[0]+side*2,elbow[1]+1],[elbow[0]+side*5,elbow[1]+3]);
 if(metal){
  limbLink(c,'#303a47',cuff,wrist,7.8,8.5);limbLink(c,'#6f7a83',cuff,wrist,6,6.9);
  seam(c,'#929c98',[cuff[0]+side,cuff[1]-5],[wrist[0]-side*3,wrist[1]-5]);
  seam(c,'#383f4e',[cuff[0],cuff[1]+3],[wrist[0]-side*4,wrist[1]+4]);
 }else limbLink(c,court?'#91909d':'#88594c',cuff,wrist,8.4,8.3);
 P(outline,[-22,-5],[-18,-7],[-10,-7],[-7,11],[-19,13],[-23,9]);
 P(metal?'#677480':court?'#b18c7e':'#a46e5d',[-19,-5],[-10,-6],[-7,10],[-17,11],[-21,8]);
 L(metal?'#96a19f':court?'#b3a7a5':'#c58b69',[-23,-6],[-20,-5],[-18,0]);
 P(outline,[-15,-7],[-5,-10],[8,-9],[18,-5],[20,5],[13,14],[-2,16],[-16,13]);
 P(base,[-14,-5],[-5,-8],[7,-7],[16,-4],[18,5],[12,12],[-3,14],[-14,12]);
 P(high,[-12,-5],[-4,-7],[7,-6],[14,-3],[10,3],[-2,5],[-8,1]);
 P(shadow,[-12,7],[-4,5],[1,9],[13,8],[10,12],[-4,14],[-13,11]);
 // Four staged finger lengths: in a fist the ring and little finger curl first, not in unison.
 for(let k=0;k<4;k++){
  const u=10+k*2,v=-7+k*4,reach=snap([19,25,22,17][k]*(1-f*.67)),bend=snap((.4+k*.6)*f*4);
  P(outline,[u,v],[u+reach-2,v+Math.floor(k/2)+bend],[u+reach,v+2+bend],[u+reach-2,v+5+bend],[u,v+4]);
  P(k===0?high:base,[u,v+1],[u+reach-2,v+1+bend],[u+reach-1,v+3+bend],[u+reach-3,v+4+bend],[u,v+3]);
  L(shadow,[u+reach-4,v+2+bend],[u+reach-4,v+3+bend]);
 }
 P(shadow,[-1,6],[3,6],[11,11],[19-snap(f*6),12],[18-snap(f*6),17],[8,16],[2,13]);L(high,[1,7],[8,12],[17-snap(f*6),13]);
 if(metal){L('#364150',[-11,-1],[-6,0],[-4,3],[5,6]);L('#b5bdb5',[3,-5],[8,-4],[10,-2]);L('#7d7a89',[-8,7],[-3,8]);}
 else{L(shadow,[-4,-4],[0,-3],[2,-2]);L(shadow,[-8,3],[-5,4],[-2,4]);if(!court)L('#d59879',[2,-5],[4,-3],[3,-1]);}
}
function handsBase(c:Pen){
 tableGrain(c,18);
 // Shadow spill across the left end of the same table; diagonal scratches, one dry mug ring.
 poly(c,'#282331',[[0,15],[97,15],[119,66],[82,108],[0,118]]);oval(c,'#4b3844',102,101,29,12);oval(c,'#5a4145',104,100,27,10);oval(c,'#4e3b43',104,100,25,8);
 for(const [x,y,w] of [[113,80,21],[130,85,13],[103,94,11],[85,109,28],[139,103,14],[101,105,12]] as const){line(c,'#926e61',x,y,x+w,y-2);line(c,'#412e38',x,y+1,x+w,y-1);}
 prism(c,'#282633',139,58,103,60,9,-10);prism(c,'#665454',143,51,91,61,8,-9);prism(c,'#7d645f',144,50,91,56,8,-9);
}
function handsShot(c:Pen,p:ActOneCutOptions,t:number,dt:number){
 staticStrip(c,'act1-hands-cinematic-01',W,H,0,handsBase);
 const active=p.direction.action,jump=active==='slam_table'?snap(pulse(dt,300,385,559)*14):0;
 const knot=active==='slam_table'?pulse(dt,45,230,600):active==='rub_temple'?pulse(dt,120,520,2130):.29+(p.reduced?0:(Math.sin(t/1530)+1)*.11);
 const strike=active==='slam_table'?(dt<300?pulse(dt,40,235,310)*28:pulse(dt,300,325,420)*7):0;
 const jitter=p.reduced?0:Math.sin(t/59)>.64?1:0;
 // The hot mug, filing sheet and right side hand all have distinct silhouettes and one source of warmth.
 mug(c,250,63,jump,t,(p.sessionStage??0)<3);
 if(p.deskEvidence?.receipt){paper(c,76,120,46,24,4,-3);r(c,'#8d5b59',104,124,10,4);}
 if(p.deskEvidence?.charm){poly(c,'#bfb1a5',[[226,112],[268,108],[272,130],[228,134]]);r(c,'#a14c5b',245,117,9,8);}
 paper(c,142,50,92,55,9,-9);label(c,'СВЕРКА',153,54,'#927368');r(c,'#a99079',148,63,64,1);r(c,'#ac927d',147,68,60,1);r(c,'#ba9d85',147,78,65,1);r(c,'#978579',147,88,57,1);
 if(active==='flip_page'){
  const q=pulse(dt,80,245,530);poly(c,'#a5907b',[[143,50],[221,42-snap(19*q)],[224,102],[134,104]]);
  poly(c,'#c9b49a',[[143,49],[219,42-snap(21*q)],[210,86],[134,103]]);line(c,'#e2cbaa',143,50,219,42-snap(21*q));
 }
 if(p.doctorGlassesOff||active==='remove_glasses'&&dt>=380)glasses(c,196,107,1);
 // Hints of the shoulders frame this insert. Each jacket has a different cut
 // and its far edge leaves the screen BEFORE the change into forearm/hand.
 poly(c,'#513744',[[-8,45],[4,52],[17,61],[20,77],[13,92],[26,117],[22,144],[10,157],[-8,163]]);
 poly(c,'#6e4948',[[-8,56],[4,62],[12,73],[7,90],[18,118],[14,142],[5,151],[-8,157]]);
 poly(c,'#252a3e',[[W+8,57],[309,61],[300,70],[294,87],[298,114],[314,133],[W+9,142]]);
 seam(c,'#48546a',[W+4,59],[309,63],[300,72],[295,86]);
 arm(c,74,77+jitter,1,'metal',.17,[-20,67],[25,76]);
 arm(c,87+snap(strike*.35),106-snap(strike),1,'marat',knot,[-18,141],[29,119-snap(strike*.41)]);
 const write=active==='write_note',stroke=write?ease((dt-205)/1040):0;
 const closing=active==='close_folder'?ease((dt-140)/650):0;
 const penX=write?153+snap(stroke*38):180,penY=write?77+snap(stroke*12)+jitter:83;
 for(let i=0;i<Math.floor(stroke*10);i++){const yy=78+Math.floor(i/6)*8,xx=148+(i%6)*7;line(c,'#775e63',xx,yy,xx+3,yy-1);}
 if(active==='close_folder'){
  const edgeX=145+snap(84*closing),topY=50-snap(Math.sin(closing*Math.PI)*27);
  // The hinged cover narrows to its spine, then falls over the sheets. Four
  // punched holes and the marker ink stay on the cardboard rather than floating.
  poly(c,'#4e3a40',[[143,48],[edgeX,topY-4],[edgeX-9,topY+54],[133,105]]);
  poly(c,'#9d7964',[[143,49],[edgeX,topY-3],[edgeX-10,topY+51],[135,103]]);
  seam(c,'#c29b7b',[136,103],[143,49],[edgeX-1,topY-3]);if(closing>.74){
   label(c,'04-16',150,57,'#4c3e47');label(c,'СТАТЬЯ',149,70,'#604d4f');seam(c,'#302c36',[149,82],[167,81],[195,79]);
   seam(c,'#302c36',[149,83],[175,82],[198,80]);r(c,'#5b4b49',149,91,24,1);
  }
  const wX=Math.min(240,edgeX+10);
  arm(c,wX+15,topY+17,-1,'doctor',.74,[W+14,96],[279,84]);
 }else{
  line(c,'#312d40',penX+26,penY-20,penX,penY);line(c,'#6f7384',penX+25,penY-19,penX+1,penY);r(c,'#c7ab92',penX,penY,2,1);
  arm(c,penX+27,penY-7,-1,'doctor',write?.69:.45,[W+14,96],[280,91]);
 }
 if(active==='slam_table'&&dt>300&&dt<384&&!p.reduced){for(let i=0;i<4;i++)r(c,'#ba9280',130+i*4,104+i%2+snap((dt-300)/33),i%2+1,1);}
}

function eyeBase(c:Pen){
 r(c,'#111725',0,0,W,H);
 poly(c,'#82575d',[[5,180],[7,122],[27,76],[44,37],[83,16],[133,5],[188,9],[236,24],[267,51],[286,77],[310,96],[320,121],[320,180]]);
 poly(c,'#ae7968',[[24,180],[17,140],[36,101],[45,60],[83,36],[122,23],[180,24],[219,37],[247,55],[269,86],[274,113],[293,139],[297,180]]);
 poly(c,'#c58c70',[[44,180],[40,150],[49,102],[81,73],[101,47],[161,32],[206,43],[233,64],[258,91],[264,109],[240,128],[247,157],[254,180]]);
 poly(c,'#d7a082',[[71,173],[76,130],[109,119],[144,120],[169,110],[205,110],[229,107],[228,120],[208,158],[178,167],[135,164]]);
 poly(c,'#ce987c',[[124,45],[148,32],[189,33],[220,48],[235,62],[247,62],[234,76],[206,76],[188,65],[159,67],[132,62]]);
 poly(c,'#9d6871',[[46,127],[64,107],[81,107],[103,127],[126,136],[162,140],[148,152],[112,155],[74,151],[54,149]]);
 poly(c,'#966672',[[194,113],[216,103],[235,95],[255,113],[258,132],[237,151],[209,154],[180,145],[169,136]]);
 // Nose bridge exits frame and the outer temple is cut by cold rim light; this is one eye of a human face.
 poly(c,'#d2a086',[[230,52],[268,74],[287,104],[299,113],[320,123],[320,165],[295,162],[266,145],[251,127],[249,97],[242,78]]);
 poly(c,'#a97672',[[259,72],[272,80],[288,105],[301,115],[320,124],[320,139],[296,131],[275,110]]);
 poly(c,'#8a5b66',[[277,150],[289,155],[307,156],[320,155],[320,180],[295,180],[288,166]]);
 poly(c,'#2a2938',[[0,0],[145,0],[117,13],[88,37],[70,51],[55,60],[47,82],[33,93],[32,120],[18,145],[16,180],[0,180]]);
 poly(c,'#41353e',[[4,16],[68,6],[112,7],[91,15],[74,34],[62,49],[43,54],[35,82],[23,99],[24,120],[17,128],[13,158],[8,166]]);
 seam(c,'#637485',[12,166],[22,140],[23,121],[31,97],[42,87],[48,68]);seam(c,'#78646c',[21,79],[43,48],[56,44],[66,31],[84,27]);
 // Jagged brow with a healed cut interrupted by hair and warm key light.
 poly(c,'#513942',[[63,79],[78,65],[106,60],[134,61],[159,58],[183,61],[210,63],[229,72],[229,80],[216,81],[200,76],[177,75],[143,74],[115,77],[83,81]]);
 seam(c,'#75535a',[69,76],[91,66],[108,65],[135,67],[160,63],[184,66],[205,67],[223,75]);
 seam(c,'#9b6664',[105,53],[109,62],[105,70],[99,79],[101,84]);seam(c,'#d0a08b',[108,56],[111,62],[109,67]);
 seam(c,'#89656d',[68,111],[84,117],[105,124],[136,129],[169,126],[191,122],[208,113]);
 seam(c,'#b88177',[94,128],[113,135],[142,136],[161,133]);seam(c,'#e2ac85',[120,142],[138,143],[156,140]);
 // Discreet contact under a scuffed housing at the temple, matching the portrait, not a full mechanical skull.
 poly(c,'#3d3f52',[[45,81],[50,79],[57,85],[61,95],[60,102],[54,106],[47,102],[45,91]]);
 poly(c,'#68717b',[[46,84],[49,82],[55,86],[59,95],[57,102],[53,102],[48,97]]);seam(c,'#537f87',[49,83],[52,85],[55,89]);r(c,'#9da6a0',49,87,3,2);r(c,'#6aa2ae',53,92,3,2);r(c,'#726575',50,98,3,1);
 for(let j=0;j<68;j++){const n=rnd(j,71),x=45+n%207,y=41+(n>>>9)%116;if(x>62&&y>61&&y<117)continue;r(c,j%3?'#b07e71':'#e2ad8a',x,y,j%4===0?2:1,1);}
}
function iris(c:Pen,x:number,y:number,t:number,focus:number,letCount:number){
 const rr=15+Math.round(focus*3);
 oval(c,'#444955',x,y,22,21);oval(c,'#82a197',x,y,20,19);oval(c,'#46595c',x,y,17,16);oval(c,'#47686a',x,y,rr,rr-1);
 for(let j=0;j<22;j++){
  const a=j*Math.PI/11+t*.0007;const cos=Math.cos(a),sin=Math.sin(a);const b=rr-(j%5===1?6:2);line(c,j%3===1?'#789895':'#587e7c',x+cos*b,y+sin*b,x+cos*(rr-1),y+sin*(rr-1));
 }
 const pupil=7-Math.round(focus*3);oval(c,'#263241',x,y,pupil+2,pupil+2);oval(c,'#1b2332',x,y,pupil,pupil);r(c,'#c9dfd1',x-7,y-7,4,3);r(c,'#729eae',x+7,y+7,3,1);
 const gridY=y-12+mod(Math.floor(t/73)+letCount,20);tone(c,'#74b6ba',.37,()=>{for(let u=-12;u<=12;u+=4)r(c,'#6cbbb9',x+u,gridY,2,1);for(let j=-8;j<=8;j+=4)r(c,'#5ba1a8',x+9,y+j,1,2);});
 if(t>0&&mod(t,6320)>6070&&mod(t,6320)<6148){r(c,'#839fac',x-11,y-3,17,1);r(c,'#475e74',x+4,y+2,13,2);}
}
function eyeShot(c:Pen,p:ActOneCutOptions,t:number,dt:number){
 staticStrip(c,'act1-eye-cinematic-01',W,H,0,eyeBase);
 const closed=t>0&&mod(t+565,4320)>4194;
 const look=p.direction.action==='look_away'?14*ease(dt/370):0;
 const x=143-snap(look)+(!p.reduced&&p.typing&&Math.sin(t/211)>.72?1:0),y=95;
 if(closed){poly(c,'#995f67',[[67,93],[85,88],[112,87],[139,87],[164,90],[193,96],[215,101],[189,114],[160,120],[130,119],[99,116],[84,111]]);seam(c,'#5d3d4d',[72,96],[109,104],[143,109],[174,109],[209,102]);}
 else{
  poly(c,'#5a3f4b',[[66,95],[81,83],[111,76],[143,75],[174,79],[197,88],[218,100],[198,109],[171,120],[139,122],[108,118],[81,109]]);
  poly(c,'#987b78',[[76,96],[91,87],[121,81],[143,82],[171,83],[198,92],[210,100],[194,107],[164,115],[137,117],[109,113],[89,106]]);
  poly(c,'#c4a79a',[[80,96],[99,89],[123,85],[143,86],[170,87],[197,94],[205,99],[190,103],[167,112],[140,115],[108,109],[91,104]]);
  iris(c,x,y,p.reduced?0:t,.36+(p.reduced?0:(Math.sin(t/401)+1)*.21),p.reduced?0:Math.floor(p.letterTick??0));
  // Iris is an inset. Both lid shapes clip it as the camera and the implanted subject settle.
  poly(c,'#b27e70',[[76,88],[92,80],[110,77],[139,75],[169,78],[193,86],[201,91],[181,87],[168,86],[139,83],[112,84],[88,90]]);
  poly(c,'#b48274',[[97,108],[115,112],[138,114],[169,111],[189,103],[212,100],[193,110],[175,117],[151,121],[128,119],[110,115]]);
  seam(c,'#422b3a',[69,95],[79,91],[96,86],[115,83],[145,82],[172,85],[196,92],[214,101]);
  seam(c,'#885860',[76,101],[91,108],[118,115],[149,117],[176,112],[207,102]);
  seam(c,'#d5a18a',[73,91],[83,87],[101,83],[117,81]);r(c,'#a87978',199,98,6,2);
 }
 if(p.direction.action==='scanner_fault'&&!p.reduced&&dt<575){
  const f=dt<260?.44:.44*(1-ease((dt-260)/315)),off=dt>225&&dt<289?3:0;
  c.save();c.globalAlpha=f;for(let j=-2;j<=2;j++){line(c,'#62c2ce',x-18+off,y+j*5,x+17+off,y+j*5);
   line(c,'#57adbb',x+j*6+off,y-12,x+j*6+off,y+11);}if(off){r(c,'#478a9b',x-25,y+2,55,2);}
  c.restore();
 }
 if(p.direction.action==='rub_temple'){
  const a=ease((dt-90)/390),f=p.reduced?0:Math.round(Math.sin(t/144)*2),yy=(1-a)*72;
  if(a>.12){
   // The forearm enters from the cropped shoulder below the letterbox and
   // overlaps a sleeve cuff throughout the lift; only the fingers tremble.
   const cuff:Point=[18,143+yy],root:Point=[-9,190];
   limbLink(c,'#3d2c39',root,cuff,20,13);limbLink(c,'#8f574c',root,cuff,16,10);
   seam(c,'#b57a5d',[1,181],[14,159+yy*.6],[22,145+yy]);
   poly(c,'#49333e',[[5,150+yy],[9,126+yy],[19,104+yy],[34,96+yy],[45,89+yy],[54,90+yy+f],[55,95+yy+f],[39,107+yy],[30,122+yy],[29,147+yy],[23,155+yy],[9,156+yy]]);
   poly(c,'#bc856e',[[8,149+yy],[13,123+yy],[23,105+yy],[36,100+yy],[47,92+yy+f],[52,92+yy+f],[53,95+yy+f],[37,109+yy],[32,123+yy],[27,145+yy],[21,151+yy],[12,152+yy]]);
   seam(c,'#d9a184',[15,120+yy],[24,107+yy],[36,102+yy],[48,93+yy+f]);seam(c,'#a46e68',[21,137+yy],[24,121+yy],[31,113+yy],[45,108+yy]);
   limbLink(c,'#855149',[12,150+yy],[24,152+yy],2.6,2.6);
  }
 }
 tone(c,cold,.12,()=>r(c,'#477284',54,91,10,4));
}

function evidenceRoom(c:Pen){
 tableGrain(c,22);poly(c,'#232333',[[0,0],[170,0],[182,22],[114,43],[0,47]]);r(c,'#34364b',0,46,59,1);
 oval(c,'#503b45',264,87,30,11);oval(c,'#655059',264,87,27,9);oval(c,'#473648',264,86,25,7);
 prism(c,'#2e2839',52,62,137,71,11,5);prism(c,'#82675b',52,59,134,70,10,5);
 prism(c,'#695560',53,64,126,7,1,4);line(c,'#b08b74',52,59,180,65);
 for(const y of [72,77,82])r(c,'#4e4353',61,y,63,1);
 // Scrap of carbon paper as a visual anchor before the new insert settles into frame.
 prism(c,'#706274',32,98,67,14,8,5);prism(c,'#5d4f61',34,99,63,13,7,4);line(c,'#947886',32,98,97,103);
}
function receipt(c:Pen,x:number,y:number){
 // A physically perforated counterfoil: receipt and time remain readable at
 // native resolution. The missing signature is ink drag, not a character name.
 prism(c,'#504650',x+3,y+6,146,70,9,-6);prism(c,'#c7b292',x,y,145,69,9,-6);
 prism(c,'#ddc9a7',x+2,y+2,139,63,8,-5);line(c,'#eed8b4',x+2,y+1,x+141,y-5);
 for(let i=0;i<21;i++)r(c,'#66565b',x-7+i*7,y+66-Math.floor(i*.26),3,1);
 label(c,'КВИТАНЦИЯ',x+8,y+7,'#665b5d');
 // A hand-cut № glyph; the tiny bitmap alphabet has no number sign.
 r(c,'#403e48',x+7,y+17,2,10);r(c,'#403e48',x+14,y+17,2,10);line(c,'#403e48',x+9,y+18,x+14,y+25);
 r(c,'#403e48',x+17,y+17,4,1);r(c,'#403e48',x+16,y+18,1,2);r(c,'#403e48',x+21,y+18,1,2);r(c,'#403e48',x+17,y+20,4,1);r(c,'#403e48',x+17,y+23,5,1);
 label(c,'88',x+26,y+17,'#403e48',2);
 label(c,'ЗАКРЫТО ДО',x+8,y+33,'#716363');label(c,'23:00',x+7,y+43,'#443f47',2);
 frame(c,x+79,y+7,52,19,'#906b64','#d6bd99','#a67a6e');label(c,'ОПЕЧАТАНО',x+84,y+13,'#835f5c');
 for(let j=0;j<14;j++)r(c,'#786760',x+79+j*3,y+32,1+(j%3?0:1),9+j%3);
 line(c,'#9e8776',x+76,y+48,x+124,y+45);seam(c,'#73626c',[x+79,y+52],[x+93,y+46],[x+89,y+53],[x+103,y+48],[x+115,y+49]);
}
function medicalCard(c:Pen,x:number,y:number){
 paper(c,x,y,145,74,13,-8);r(c,'#9e8272',x+4,y+14,119,1);
 label(c,'МЕДКАРТА',x+6,y+2,'#514952',2);label(c,'04-16 / М. А.',x+8,y+20,'#786361');
 for(let j=0;j<4;j++)line(c,'#ab9784',x+7-j,y+32+j*6,x+72-j*2,y+27+j*6);
 label(c,'КОНТУР',x+4,y+58,'#7e6464');r(c,'#887469',x+35,y+60,26,1);
 // Hand-pressed irregular red stamp with the serial number visible inside.
 const cx=x+111,cy=y+34;oval(c,'#a56561',cx,cy,16,13);oval(c,'#d5bc9b',cx,cy,14,11);
 oval(c,'#a96e66',cx,cy,12,9);oval(c,'#d5bc9b',cx,cy,11,8);
 label(c,'09',cx-4,cy-2,'#98625e');r(c,'#c6ad94',cx-13,cy+4,4,2);
 r(c,'#c5ab91',cx+7,cy-8,4,2);r(c,'#8f706a',x+130,y-2,2,2);
}
function charmBag(c:Pen,x:number,y:number){
 paper(c,x-8,y-3,134,74,9,-4);label(c,'ОПИСЬ / 04-16',x+1,y+1,'#746265');
 poly(c,'#aa9c99',[[x+16,y+14],[x+104,y+10],[x+112,y+52],[x+107,y+60],[x+10,y+65]]);
 poly(c,'#bfb1a5',[[x+18,y+16],[x+102,y+12],[x+108,y+52],[x+103,y+57],[x+16,y+62]]);
 seam(c,'#ded0b7',[x+17,y+18],[x+74,y+13],[x+99,y+14]);seam(c,'#dcceb5',[x+17,y+58],[x+35,y+57],[x+49,y+59]);
 oval(c,'#554e5a',x+48,y+30,8,6);oval(c,'#d4c2a8',x+48,y+30,6,4);
 seam(c,'#77717a',[x+52,y+33],[x+58,y+39],[x+62,y+38]);
 const pts:Point[]=[[x+58,y+33],[x+76,y+27],[x+84,y+32],[x+87,y+41],[x+83,y+44],[x+80,y+43],[x+78,y+48],[x+74,y+47],[x+70,y+53],[x+63,y+50],[x+57,y+43]];
 poly(c,'#513e4c',pts);poly(c,'#9f4d5b',[[x+59,y+34],[x+75,y+29],[x+82,y+33],[x+84,y+39],[x+79,y+41],[x+77,y+46],[x+74,y+43],[x+69,y+48],[x+64,y+47],[x+59,y+42]]);
 seam(c,'#c27a75',[x+60,y+35],[x+74,y+31],[x+79,y+32]);r(c,'#59434f',x+62,y+36,3,2);
}
function redactedFolder(c:Pen,x:number,y:number){
 paper(c,x-3,y+9,137,61,13,-6);prism(c,'#a8866b',x,y,139,66,12,-7);
 label(c,'ДЕЛО 04-16',x+9,y+7,'#56494d');label(c,'СТАТЬЯ',x+7,y+22,'#604d4d');
 for(let i=0;i<5;i++)line(c,'#282a35',x+7-i%2,y+33+i,x+88+i%4,y+29+i);
 r(c,'#7e685e',x+7,y+49,45,1);r(c,'#8f786b',x+4,y+54,61,1);r(c,'#5b5354',x+111,y+8,3,2);
}
function evidenceShot(c:Pen,p:ActOneCutOptions,t:number,dt:number){
 staticStrip(c,'act1-evidence-cinematic-01',W,H,0,evidenceRoom);
 const slide=p.reduced?0:Math.round((1-out(dt/579))*237-pulse(dt,440,545,784)*11),micro=p.reduced?0:snap(pulse(dt,480,549,752)*3);
 const x=134+slide,y=52+micro;
 if(p.evidence==='receipt'||p.evidence==='thermal')receipt(c,x,y);
 else if(p.evidence==='charm')charmBag(c,x,y);
 else if(p.evidence==='medical')medicalCard(c,x,y);
 else redactedFolder(c,x,y);
 // Follow the sheet with an actual reaching forearm, then let the sleeve
 // withdraw beyond the top-right edge. No detached wedge riding the corner.
 if(!p.reduced&&dt<670){
  const retreat=ease((dt-437)/218),pos=x+139+snap(retreat*65),fingerY=y-1-snap(retreat*22);
  if(pos<362)arm(c,pos,fingerY,-1,'doctor',.75,[W+15,13],[309,33]);
 }
 if(t>0&&mod(t,3600)<90)r(c,'#b39581',86,99,3,1);
 // Diegetic forensic callout bracket on settled evidence; intensifies when player focuses clue [F]/click.
 if(p.reduced||dt>=560){
  const spot=actOneEvidenceHotspot(p.evidence);
  const focused=!!p.evidenceFocused;
  const col=focused?'#f6cf8a':'#c59b6d',len=focused?7:5;
  const bx=spot.x-(focused?2:0),by=spot.y-(focused?2:0),bw=spot.w+(focused?4:0),bh=spot.h+(focused?4:0);
  if(focused){tone(c,'#f2c57c',.14,()=>r(c,'#f2c57c',bx,by,bw,bh));}
  r(c,col,bx,by,len,1);r(c,col,bx,by,1,len);
  r(c,col,bx+bw-len,by,len,1);r(c,col,bx+bw-1,by,1,len);
  r(c,col,bx,by+bh-1,len,1);r(c,col,bx,by+bh-len,1,len);
  r(c,col,bx+bw-len,by+bh-1,len,1);r(c,col,bx+bw-1,by+bh-len,1,len);
 }
}
function backpack(c:Pen,x:number,y:number){
 oval(c,'#201e2c',x,y+66,48,8);
 poly(c,'#282234',[[x-1,y-13],[x+9,y-12],[x+17,y-6],[x+22,y+6],[x+36,y+21],[x+38,y+47],[x+32,y+61],[x+19,y+68],[x-28,y+66],[x-38,y+58],[x-35,y+34],[x-31,y+18],[x-19,y+5],[x-13,y-7]]);
 seam(c,'#883d54',[x-11,y+5],[x-10,y-5],[x-4,y-9],[x+7,y-10],[x+12,y-5],[x+15,y+5]);seam(c,'#a35b63',[x-11,y-2],[x-3,y-8],[x+7,y-7],[x+12,y-2]);
 poly(c,'#8d3e52',[[x-32,y+56],[x-29,y+26],[x-19,y+15],[x-11,y+1],[x+13,y+1],[x+25,y+13],[x+35,y+31],[x+33,y+56],[x+22,y+64],[x-24,y+64]]);
 poly(c,'#ad4857',[[x-29,y+45],[x-26,y+25],[x-16,y+16],[x-7,y+5],[x+11,y+5],[x+21,y+13],[x+26,y+28],[x+21,y+47],[x+11,y+60],[x-19,y+57]]);
 poly(c,'#bd5b60',[[x-19,y+25],[x-13,y+17],[x-6,y+7],[x+10,y+7],[x+19,y+15],[x+22,y+28],[x+9,y+34],[x-14,y+32]]);
 poly(c,'#662f49',[[x-29,y+38],[x-19,y+33],[x+13,y+33],[x+28,y+38],[x+28,y+53],[x+18,y+60],[x-23,y+59]]);
 poly(c,'#9a4555',[[x-26,y+40],[x-17,y+36],[x+13,y+36],[x+25,y+41],[x+24,y+52],[x+19,y+57],[x-22,y+57]]);
 seam(c,'#c07d74',[x-26,y+43],[x-17,y+37],[x+12,y+37],[x+21,y+41]);seam(c,'#58404e',[x-24,y+45],[x-10,y+42],[x+10,y+43],[x+21,y+46]);r(c,'#e0ad87',x+17,y+43,4,3);
 r(c,'#75566a',x+8,y+22,7,7);r(c,'#c58c76',x+9,y+23,5,5);r(c,'#8e6271',x+10,y+25,3,1);
 seam(c,'#443345',[x+30,y+56],[x+44,y+60],[x+48,y+68],[x+42,y+71],[x+26,y+68]);
}
function memoryPlate(c:Pen,kind:CutFlash){
 r(c,kind==='negative'?'#393344':'#211d2c',0,0,W,H);
 poly(c,kind==='negative'?'#524356':'#442c37',[[0,43],[44,38],[106,53],[151,22],[208,42],[271,34],[320,41],[320,144],[0,144]]);
 for(let j=0;j<11;j++){
  const x=j*34-13,n=rnd(j,35),y=37+n%58,w=18+n%16;
  poly(c,kind==='negative'?'#706170':'#292936',[[x,y+4],[x+w/2,y],[x+w,y+3],[x+w+5,128],[x-5,130]]);
  r(c,kind==='negative'?'#514a5e':'#673e46',x+4,y+14,w-7,2);if(j%3===1){r(c,'#41343f',x+7,y+17,6,36);r(c,'#84504e',x+6,y+17,2,16);}
 }
 poly(c,'#292737',[[0,125],[65,119],[127,123],[203,113],[278,129],[320,124],[320,180],[0,180]]);
 for(let j=0;j<10;j++){const n=rnd(j,77);line(c,j%2?'#444154':'#694850',n%312,130+(n>>>13)%24,n%312+12+n%26,131+(n>>>13)%24);}
}
function memoryShot(c:Pen,kind:CutFlash,t:number,reduced:boolean){
 staticStrip(c,`act1-memory-cinematic-${kind}-01`,W,H,0,g=>memoryPlate(g,kind));
 if(kind==='fire'){
  // A boiler doorway appears for a single insert: ember colors, not a full-screen white inversion.
  const points:Point[]=[[52,125],[49,98],[66,86],[63,65],[81,78],[88,58],[103,64],[111,78],[106,96],[119,88],[126,73],[138,84],[132,114],[153,125]];
  poly(c,'#743c47',points);poly(c,'#a96153',[[65,126],[61,102],[78,93],[80,76],[92,84],[100,64],[105,91],[117,103],[121,91],[128,103],[126,123]]);
  poly(c,'#d18462',[[79,125],[75,107],[82,99],[88,106],[97,81],[105,108],[119,99],[117,118],[129,126]]);glow(c,'#ba744f',98,115,57,31,.19);
  if(!reduced)for(let i=0;i<17;i++){const n=rnd(i,29),dy=mod(n%48+t*.19,63);r(c,i%4?'#b9705c':'#e9a76f',52+n%93+Math.round(Math.sin(dy*.09)*5),115-dy,i%6===1?2:1,1);}
  backpack(c,184,65);
 }else if(kind==='backpack'){backpack(c,157,53);glow(c,'#c07260',155,90,58,49,.12);}
 else{
  // The same unidentifiable melted fob as the evidence bag; inverted stock, no figurative face.
  oval(c,'#b4a69f',125,72,19,14);oval(c,'#59556c',125,72,15,10);
  seam(c,'#c1aca5',[138,81],[147,91],[157,88]);
  poly(c,'#978393',[[145,78],[174,65],[188,68],[200,85],[196,99],[189,100],[184,108],[180,105],[172,121],[157,119],[144,108],[139,92]]);
  poly(c,'#c0afb0',[[148,80],[174,70],[185,73],[193,86],[190,95],[181,98],[181,102],[174,100],[168,111],[160,113],[149,103],[144,90]]);
  r(c,'#665c70',149,84,6,4);seam(c,'#938398',[161,101],[169,96],[181,92],[187,87]);
 }
 if(!reduced){
  // A few spatially bounded bands, once per cue. No full-field strobe between variants.
  const tt=Math.floor(t*2);
  for(let j=0;j<3;j++){const n=rnd(j+tt,37),x=n%160,y=41+(n>>>14)%72;r(c,j%2?'#6b596f':'#555165',x,y,35+n%81,1);r(c,'#766677',x+n%21,y+3,9+n%29,1);}
  microBars(c,149+mod(Math.floor(t/24),4),'#493d53');
 }
}

export function renderActOneCinematic(c:Pen,p:ActOneCutOptions):void{
 const reduced=!!p.reduced,dt=here(p.elapsedMs),t=reduced?0:here(p.clockMs),active=p.direction.action;
 // Keep narrative end poses accessible without waiting, and disable time-sensitive screen movement.
 const actAt=reduced?960:dt;
 const flash=actOneCutFlashVisible(p.direction,dt,reduced);
 const explicitFlash=p.direction.shot==='ptsd_flash'&&p.direction.flash===undefined;
 const shot:CutShot=flash||explicitFlash?'ptsd_flash':p.direction.shot==='ptsd_flash'?'closeup_eye':p.direction.shot;
 const kind=p.direction.flash??'backpack';
 let stash=stages.get(c);if(!stash){stash={};stages.set(c,stash);}stash.canvas??=surface(c,W,H);
 const g=stash.canvas?.g??c;
 const tw=p.targetWidth??c.canvas?.width??W,th=p.targetHeight??c.canvas?.height??H;
 g.save();g.imageSmoothingEnabled=false;g.globalAlpha=1;g.globalCompositeOperation='source-over';
 if(!stash.canvas&&(tw!==W||th!==H))g.scale(tw/W,th/H);
 r(g,'#111322',0,0,W,H);
 // Fill edge pixels before slight camera movement, so the image breathes without exposing an old frame.
 const shake=active==='slam_table'&&!reduced&&dt>=300&&dt<488?snap(Math.cos((dt-300)*.078)*4*(1-(dt-300)/188)):0;
 const dx=reduced||shot==='ptsd_flash'?0:snap(Math.sin(t/1713)*1.15),dy=reduced||shot==='ptsd_flash'?0:snap(Math.sin(t/1290)*.83);
 g.save();g.translate(dx+shake,dy-(shake?Math.min(2,Math.abs(shake)):0));
 const frameTime=shot==='ptsd_flash'?Math.max(0,(dt-FLASH_AT)/16.666):t;
 if(shot==='wide_room')paintActOneInterviewWide(g,p,t,actAt);
 else if(shot==='closeup_tape')tapeShot(g,p,t,actAt);
 else if(shot==='closeup_hands')handsShot(g,p,t,actAt);
 else if(shot==='closeup_eye')eyeShot(g,p,t,actAt);
 else if(shot==='insert_evidence')evidenceShot(g,p,t,actAt);
 else if(shot==='ots_doctor')paintOtsDoctor(g,p,t,actAt);
 else if(shot==='ots_marat')paintOtsMarat(g,p,t,actAt);
 else if(shot==='desk_confrontation')paintDeskConfrontation(g,p,t,actAt);
 else if(shot==='window_reflection')paintWindowReflection(g,p,t,actAt);
 else memoryShot(g,kind,frameTime,reduced);
 if(shot==='closeup_tape'||shot==='closeup_hands'||shot==='closeup_eye'||shot==='insert_evidence'){
  paintMoodGrade(g,p.moodGrade,p.sessionStage??0,p.recording===false);
 }
 g.restore();
 if(p.shotChanged)paintCutSplice(g,dt,reduced,p.cutSeed??0);
 const bar=actOneLetterboxHeight(flash||!!p.direction.letterbox,dt,reduced,!!p.previousLetterbox);
 if(bar>0){r(g,'#080912',0,0,W,bar);r(g,'#080912',0,H-bar,W,bar);}
 g.restore();
 if(stash.canvas){c.save();c.imageSmoothingEnabled=false;c.drawImage(stash.canvas.canvas,0,0,W,H,0,0,Math.round(tw),Math.round(th));c.restore();}
}
