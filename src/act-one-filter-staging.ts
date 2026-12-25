/**
 * Cassette I cinematography that needs the world camera (384 × 216). Times are
 * *simulation ticks*; pausing the file freezes every exposure and SFX marker.
 * No movement, input, inventory or hit-test state lives here.
 */
import {type Pen,type Point,clamp,mod,rnd,rect as r,line,poly,glow} from './act-one-ink.ts';
import {ACT1_STREET,paintActOneStreet} from './act-one-scenes.ts';
import {actOneBlastWarmth,type ActOneFxCue} from './act-one-fx.ts';
import {drawWorldPortrait} from './world-portraits.ts';
const W=384,H=216,F=ACT1_STREET.floor,CAM=ACT1_STREET.width-W,DOOR=ACT1_STREET.door-CAM;
const ease=(n:number)=>{const a=clamp(n,0,1);return a*a*(3-2*a);};
const snap=Math.round;
const markers:Record<string,ReadonlyMap<number,readonly ActOneFxCue[]>>={
 prologue:new Map([[1,['latch']],[64,['rec']],[69,['hiss']],[225,['hiss']],[481,['hiss']],[784,['hiss']]]),
 door:new Map([[26,['paper']],[42,['panel']],[62,['latch']],[82,['steam']],[166,['door-thud']]]),
 escape:new Map([[1,['door-tear','rain']],[18,['foot-asphalt']],[42,['foot-asphalt']],[64,['foot-asphalt']],[86,['foot-asphalt']],[180,['blast']],[320,['rain']],[502,['rain']],[551,['hiss']],[588,['stop']]]),
};
const quiet:readonly ActOneFxCue[]=[];
export function filterSoundCues(scene:string,age:number):readonly ActOneFxCue[]{return markers[scene]?.get(age)??quiet;}
export function paintFilterTapeIris(c:Pen,elapsedTicks:number,reduced:boolean):void{
 if(reduced||elapsedTicks<0||elapsedTicks>24)return;
 const e=ease(elapsedTicks/24),a=snap(H*(1-e)/2);
 c.save();r(c,'#04050a',0,0,W,a);r(c,'#04050a',0,H-a,W,a);
 // One narrow, low luminance band, never a full-field flash.
 if(elapsedTicks<=7){const w=snap(70+314*ease(elapsedTicks/7));r(c,'#819097',(W-w)/2,H/2,w,1);}
 if(a>4&&elapsedTicks>4){c.globalAlpha=.36*(1-e);r(c,'#817883',0,a,W,1);r(c,'#4e626e',0,H-a-1,W,1);}
 c.restore();
}
type Transition={scene:'door'|'escape';age:number;clock:number;chip:'quiet'|'force';reduced:boolean;paintHero:(x:number,y:number,facing:1|-1,motion:number)=>void;heroX?:number;heroFacing?:1|-1;heroMotion?:number};
function drawOpenDoor(c:Pen,amount:number,heat:number){
 if(amount<.015)return;
 const x=995-CAM,y=110,w=38,h=70,slit=snap(w*amount);
 r(c,'#0d1120',x,y,slit,h);r(c,'#241f2a',x+1,y+2,Math.max(0,slit-3),h-2);
 // Kept visible around the actor; a foreshortened door panel, not a whole new facade.
 for(let j=0;j<3;j++)r(c,['#4c3439','#69433d','#825645'][j],x+Math.min(2+j,slit-1),y+5,1,61);
 if(slit>9){r(c,'#453339',x+6,y+4,2,60);r(c,'#584241',x+5,y+64,slit-5,2);
 for(let j=0;j<3;j++)r(c,'#43383d',x+8+j*2,y+62-j*3,Math.max(1,slit-11-j*2),1);}
 r(c,'#596068',x+slit-1,y,2,70);r(c,'#24313e',x+slit+1,y,2,68);
 poly(c,'#57403e',[[x+1,180],[x+slit-2,180],[x+slit+10,184],[x+5,184]]);
 if(heat>0){c.save();c.globalAlpha=heat*.48;glow(c,'#c27850',x+slit/2,144,slit+5,39,.4);c.restore();}
}
function breath(c:Pen,x:number,y:number,age:number,reduce:boolean){
 const n=reduce?5:16;
 for(let i=0;i<n;i++){const birth=i*2+66,a=age-birth;if(a<0||a>67)continue;
 const s=rnd(i,16),xx=snap(x-(a*(10+s%18)/68)), yy=snap(y+(s%17)-a*.19+Math.sin((a+i*2)*.1)*2);
 c.save();c.globalAlpha=(1-a/68)*(reduce?.15:.43);r(c,'#9c8d94',xx,yy,2+snap(a/10),2);
 r(c,'#6b6978',xx-3,yy+2,3+snap(a/11),1);c.restore();}
}
function armLine(c:Pen,pts:readonly Point[],col:string,w:number){for(let j=1;j<pts.length;j++){const a=pts[j-1],b=pts[j];for(let i=0;i<w;i++)line(c,col,a[0],a[1]+i,b[0],b[1]+i);}}
function threshold(c:Pen,o:Transition){
 const t=o.age,open=ease((t-59)/30)*(1-ease((t-149)/17));
 drawOpenDoor(c,open,open);
 // Last step up to the real reader; his weight stays over the planted boots.
 const approach=ease(t/32),entry=ease((t-128)/29);
 const hx=snap(DOOR+4+approach*10-entry*10),gone=t>=160;
 if(!gone)o.paintHero(hx,F,1,t<33||t>130&&t<155?1+Math.floor(t/2)%18:0);
 if(!gone&&t>=24&&t<=64){
 const lift=ease((t-24)/12)*(1-ease((t-49)/15)),el:[number,number]=[hx+5,F-16-lift*7],wr:[number,number]=[hx+4+lift*7,F-10-lift*23];
 armLine(c,[[hx+2,F-25],el,wr],'#303643',3);armLine(c,[el,wr],'#96a1a3',1);
 if(lift>.5){r(c,'#6e7d86',wr[0]+1,wr[1]-1,5,3);r(c,'#c4b494',wr[0]+2,wr[1]-1,3,1);}
 }
 if(t>40&&t<151){r(c,'#92c8a2',301,140,4,3);glow(c,'#89cba8',303,141,7,5,.26);}
 if(!gone&&t>=91&&t<134){
 const f=ease((t-91)/14)*(1-ease((t-119)/15)),wx=hx+3,wy=F-17-snap(f*10);
 // Shoulder, bent elbow, grip: his hand plucks the short collar, not a cape.
 armLine(c,[[hx-3,F-24],[hx-3,F-15],[wx,wy]],'#464b58',3);r(c,'#a78070',wx,wy,3,2);
 if(t>102&&t<119){const col=o.chip==='force'?'#cf7166':'#83c7c6';r(c,col,hx+4,F-31,1,1);if(!o.reduced)glow(c,col,hx+4,F-31,4,3,.27);}
 }
 breath(c,DOOR+2,136,t,o.reduced);
 if(t>=164){c.save();c.globalAlpha=ease((t-164)/16);r(c,'#080912',0,0,W,H);c.restore();}
}
function escape(c:Pen,o:Transition,warm:number){
 const t=o.age,open=(1-ease((t-37)/24));drawOpenDoor(c,open,.35);
 const step=ease(t/104);const turn=ease((t-263)/75);const scriptedDir:1|-1=turn<.52?1:-1;
 // Supports both live playable alley sprint (heroX provided) and scripted fallback.
 const px=o.heroX!==undefined?snap(o.heroX):snap(DOOR+3+step*35-turn*2);
 const dir=o.heroFacing??scriptedDir;
 const motion=o.heroMotion!==undefined?o.heroMotion:(t<100?1+Math.floor(t*.62)%19:turn>0&&turn<1?8:0);
 o.paintHero(px,F,dir,motion);
 if(warm>.01&&!o.reduced){
 const a=t-180;
 for(let j=0;j<24;j++){const n=rnd(j,111),d=a-n%17;if(d<0||d>64)continue;
 const x=157+(n>>>12)%58+d*(.36+(n%17)/28),y=115+(n>>>16)%18-d*.68+d*d*.005;
 c.save();c.globalAlpha=warm*(1-d/66);r(c,j%4?'#db9660':'#efbd85',x,y,1+j%2,1);c.restore();}
 }
 if(t>=546){const a=t-546;
 c.save();c.globalAlpha=ease(a/12);r(c,'#131622',0,0,W,H);
 if(!o.reduced&&t<584){const seed=Math.floor(a/3);for(let j=0;j<60;j++){const n=rnd(j,seed+134);c.globalAlpha=(1-ease((a-19)/18))*(.12+(n%4)*.040);r(c,j%4?'#a0a3a7':'#c5c3bc',n%W,(n>>>9)%H,2+n%43,1);}}
 if(t>=584){c.globalAlpha=1;r(c,'#070810',0,0,W,H);}c.restore();}
}
export function paintFilterTransition(c:Pen,o:Transition):void{
 const warm=o.scene==='escape'&&o.age>=180?actOneBlastWarmth((o.age-180)*1000/60,o.reduced):0;
 c.save();c.imageSmoothingEnabled=false;paintActOneStreet(c,CAM,o.clock,o.reduced,warm,o.scene==='escape'||o.age>=42);
 if(o.scene==='door')threshold(c,o);else escape(c,o,warm);
 const b=o.reduced?13:snap(13*ease(o.age/25));r(c,'#050508',0,0,W,b);r(c,'#050508',0,H-b,W,b);c.restore();
}
type Voice='ada'|'marat';
type Conversation={age:number;exitTicks?:number;speaker:Voice;talking:boolean;clock:number;reduced:boolean;emotion?:string;letterTick?:number;keycardSlide?:number;beatIndex?:number};
type Face={canvas:HTMLCanvasElement;brush:Pen;key:string};
const faces=new WeakMap<Pen,Partial<Record<Voice,Face>>>();
function portrait(c:Pen,name:Voice,o:Conversation):Face|undefined{
 const d=c.canvas?.ownerDocument??(typeof document==='undefined'?undefined:document);if(!d)return;
 let both=faces.get(c);if(!both){both={};faces.set(c,both);}
 let face=both[name];if(!face){const cv=d.createElement('canvas');cv.width=128;cv.height=112;const g=cv.getContext('2d');if(!g)return;face={canvas:cv,brush:g,key:''};both[name]=face;}
 const a=o.reduced?0:o.clock*1000/60,n=o.letterTick??Math.floor(o.clock/2),mouth=name===o.speaker&&o.talking&&!o.reduced?1+mod(Math.floor(n/2),3):0;
 // Match the hand-inked renderer's actual quantized poses. Don't re-ink two
 // hundred scanline polygons at 60 Hz when only the cigarette is moving.
 const emotion=name===o.speaker?o.emotion:undefined;
 const key=[emotion,mouth,Number(Math.sin(a/710+(name==='ada'?1.4:0))>.62),name==='ada'?Number(a>0&&mod(a+1560,4980)>4830):Number(a>0&&mod(a+970,4320)>4190),Math.floor(a/125)%3].join(':');
 if(face.key!==key){drawWorldPortrait(face.brush,{kind:name,talk:mouth,tick:n,ms:a,reduced:o.reduced,emotion});face.key=key;}
 return face;
}
/** Cropped live profiles, mirror-symmetric printed copper traces; the centre
 * remains a window on the actual kiosk. Dialogue lives below this composition. */
export function paintFilterConversation(c:Pen,o:Conversation):void{
 const entering=o.reduced?1:ease(o.age/12),exiting=o.exitTicks===undefined?0:o.reduced?1:ease(o.exitTicks/12);
 const travel=snap((1-entering+exiting)*130),top=31,bottom=143,delta=21;
 // Ambient street life through the center kiosk window: sweeping distant patrol headlight + keycard slide handoff!
 if(!o.reduced&&exiting<.5){
  const sweep=mod(o.clock*1.3,520);
  if(sweep<180){
   const sx=snap(106+(sweep/180)*172);
   c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.14*Math.sin((sweep/180)*Math.PI);
   glow(c,o.emotion==='angry'?'#d4697b':'#77b4c2',sx,96,42,36,.42);
   c.restore();
  }
 }
 if((o.keycardSlide??0)>0&&exiting<.5){
  const p=ease(o.keycardSlide!);
  const kx=snap(246-p*88),ky=126;
  c.save();
  r(c,'#0c1220',kx-2,ky-2,24,13);r(c,'#6e8a94',kx,ky,20,9);r(c,'#d9c59c',kx+2,ky+2,8,3);r(c,'#8ce0c4',kx+13,ky+2,5,5);
  if(!o.reduced)glow(c,'#8ce0c4',kx+10,ky+4,16,8,.28);
  c.restore();
 }
 for(const name of ['marat','ada'] as const){
 const left=name==='marat',active=o.speaker===name;
 // Active speaker leans subtly inward (+4 px) while listener recedes, breaking visual-novel stiffness.
 const lean=o.reduced?0:(active?4:-2);
 const ox=left?-travel+lean:W+travel-lean,side=left?1:-1,face=portrait(c,name,o);
 const screen=(x:number,y:number):Point=>[ox+side*x,y];
 const path:Point[]=[screen(0,top),screen(117,top),screen(117-delta,bottom),screen(0,bottom)];
 const cold=left?'#719d9f':'#a6698e',edge=left?'#62bcbd':'#d27ca6',dim=left?'#243846':'#41283e';
 c.save();c.beginPath();for(let j=0;j<path.length;j++){const [x,y]=path[j];if(j)c.lineTo(x,y);else c.moveTo(x,y);}c.closePath();c.clip();
 r(c,left?'#10202d':'#281c30',ox-(left?0:123),top,123,bottom-top);
 for(let j=0;j<11;j++)line(c,dim,...screen(4+j*13,top+3),...screen(-20+j*13,bottom));
 for(let j=0;j<2;j++){const yy=top+14+j*81;line(c,cold,...screen(0,yy),...screen(12,yy));line(c,dim,...screen(10,yy),...screen(19,yy-7));}
 const shift=!o.reduced&&!left&&o.emotion==='angry'&&active?3:0;
 const bob=!o.reduced&&active&&o.talking?Math.round(Math.sin(o.clock*.35)):0;
 // Marat already looks right, Ada left. Never mirror their facial implants.
 const fx=left?ox-7:ox-119+shift,fy=top+2+bob;
 if(face)c.drawImage(face.canvas,fx,fy);
 if(name==='ada'){
 const lip=fx+38,yp=fy+74,ember=lip-11;
 line(c,'#aaa197',lip,yp,ember+1,yp-2);r(c,'#e69d73',ember,yp-3,2,2);
 if(!o.reduced)for(let k=0;k<6;k++){const ph=mod(k*4+o.clock*.24,25);c.globalAlpha=.30*(1-ph/29);
 r(c,'#b4a6b5',ember-2+Math.sin(ph*.26+o.clock*.03)*2,yp-5-ph,2+ph/10,1);}c.globalAlpha=1;
 }
 if(!active){c.globalAlpha=.43;r(c,'#121724',ox-(left?0:123),top,123,bottom-top);c.globalAlpha=1;}
 c.restore();
 c.save();line(c,cold,...path[0],...path[1]);line(c,active?edge:cold,...path[1],...path[2]);line(c,cold,...path[2],...path[3]);
 line(c,edge,...screen(3,bottom-2),...screen(18,bottom-2));
 if(active)line(c,edge,...screen(115,top+1),...screen(115-delta,bottom-1));
 c.restore();
 }
}
