// Presentation only: use a paused game clock, not wall time. All coordinates are native 384 × 216 pixels.
export const ACT_ONE_FX_MS = {
  hiss: 1_440, rain: 2_950, rec: 520, stop: 590, rewind: 1_150, memory: 2_000, blast: 1_520,
  'chrono-on': 250, 'chrono-off': 210, dash: 175, lethal: 210, stun: 255, deflect: 180, evidence: 580,
} as const;
export const ACT_ONE_FOLEY = [
  'foot-asphalt','foot-heat','land-heat','splash','steam','table-slam','cup-ring','paper','pen-click',
  'glasses','lamp','ptsd-flash','shot-tell','shot','laser','drone-shot','emp','drone-fall','drone-floor',
  'drone-crash','panel','case-ring','guard-block','door-tear','door-thud','latch','prop-lift','prop-spin','prop-clang','prop-break','clash','boot-scrape','shotgun','smg','pistol','empty-click','tape-splice','interrupt-cut','absolute-parry',
] as const;
export type ActOneSceneCue = keyof typeof ACT_ONE_FX_MS;
export type ActOneFoleyCue = typeof ACT_ONE_FOLEY[number];
export type ActOneFxCue = ActOneSceneCue | ActOneFoleyCue;
const foley = new Set<string>(ACT_ONE_FOLEY);
const sceneCue = (v: unknown):v is ActOneSceneCue => typeof v==='string'&&Object.hasOwn(ACT_ONE_FX_MS,v);
export const isActOneFxCue = (v:unknown):v is ActOneFxCue =>
  sceneCue(v)||(typeof v==='string'&&foley.has(v));
export type ActOneFxOptions = {
  clockMs: number;
  cue?: ActOneFxCue | null;
  elapsedMs?: number;
  chrono?: boolean;
  chronoBlend?: number; // optional short external ease-in/out, 0–1
  chronoStart?:{elapsedMs:number;x:number;y:number}|null; // world anchor already projected through the current camera
  suppressCombatOverlay?:boolean; // directed, world-space aftermath owns attack drawing
  reducedMotion?: boolean;
  x?: number;
  y?: number;
  facing?: number;
  memorySubject?: 'charm'|'backpack';
};
type Brush = CanvasRenderingContext2D;
const W=384, H=216, clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
const clamp01=(n:number)=>clamp(n,0,1);
function smooth(x:number):number {const p=clamp01(x);return p*p*(3-2*p)}
function pulse(ms:number,rise:number,fallStart:number,end:number):number {
  if(!Number.isFinite(ms)||ms<0||ms>=end)return 0;
  return smooth(ms/rise)*(1-smooth((ms-fallStart)/(end-fallStart)));
}
// Hand the exterior renderer a single smooth pulse. Its mullioned windows and asphalt reflection share this value.
export function actOneBlastWarmth(elapsedMs:number,reducedMotion=false):number {
  return reducedMotion?.30*pulse(elapsedMs,270,560,1390):pulse(elapsedMs,120,360,1480);
}
function hash(i:number,seed:number){let v=Math.imul(i+1,0x1e35a7bd)^Math.imul(seed+1,0x5f356495);v=Math.imul(v^(v>>>15),0x6c50b47d);return (v^(v>>>15))>>>0}
function rect(c:Brush,ink:string,a:number,x:number,y:number,w:number,h:number):void {
  if(a<=.001||!Number.isFinite(x+y+w+h+a))return;
  const l=Math.max(0,Math.round(x)),t=Math.max(0,Math.round(y));
  const r=Math.min(W,Math.round(x+w)),b=Math.min(H,Math.round(y+h));
  if(l>=r||t>=b)return;
  c.fillStyle=ink;c.globalAlpha=clamp01(a);c.fillRect(l,t,r-l,b-t);
}
function run(c:Brush,ink:string,a:number,x:number,y:number,dx:number,dy:number,width=1):void {
  const count=Math.max(1,Math.abs(Math.round(dx)),Math.abs(Math.round(dy)));
  for(let i=0;i<=count;i++)rect(c,ink,a,x+dx*i/count,y+dy*i/count,width,1);
}
function strip(c:Brush,base:number,y:number,height:number,offset:number):void {
  if(!offset||!c.canvas||base<=.001)return;
  const sx=offset<0?-offset:0,dx=offset>0?offset:0,width=W-Math.abs(offset);
  c.globalAlpha=clamp01(base);
  c.drawImage(c.canvas,sx,y,width,height,dx,y,width,height);
}
function corner(c:Brush,x:number,y:number,dx:number,dy:number,col:string,a:number,size:number):void{
  rect(c,col,a,dx<0?x-size+1:x,y,size,1);rect(c,col,a,x,dy<0?y-size+1:y,1,size);
}
function tracking(c:Brush,opacity:number,step:number,density:number) {
  for(let i=0;i<density;i++){
    const n=hash(i,step),px=4+((n>>>7)%(W-44)),py=23+((n>>>16)%(H-51));
    rect(c,i%3===0?'#c9bdc7':'#7188a8',opacity*(.09+(n%8)*.015),px,py,2+(n%22),1);
  }
}
function rewind(c:Brush,age:number,base:number,reduce:boolean) {
  const a=base*pulse(age,95,775,ACT_ONE_FX_MS.rewind), phase=reduce?0:Math.floor(age/94);
  rect(c,'#23162e',a*(reduce?.14:.24),0,0,W,H);
  // Tape transport guide rails and the double chevron are legible even in reduced motion.
  for(let rail=0;rail<2;rail++){
    const y=rail===0?33:183;
    rect(c,'#67657e',a*.40,11,y,W-22,1);
    rect(c,'#a590ab',a*.68,reduce?39:15+(phase*31)%290,y,25,1);
  }
  for(const x of [47,54])for(let i=0;i<4;i++){
    rect(c,'#b2c6ce',a*.82,x-i,167+i,2,1);rect(c,'#b2c6ce',a*.82,x-i,173-i,2,1);
  }
  if(!reduce){
    const cut1=47+(phase*29)%93, cut2=147+(phase*11)%20;
    strip(c,a*.38,cut1,3,phase%2?-3:3);strip(c,a*.24,cut2,2,phase%2?4:-4);
    rect(c,'#ceb2bd',a*.14,0,cut1,W,1);tracking(c,a,phase,16);
  }
}
// A key-ring at one corner of a melted red tag. The object's old outline
// has been lost: no animal face, label or identifying name survives.
const CHARM=['..mmm..........','.m...m.........','.m...m.........','..mmm.c..bbbb..','....accbrrrahb.','.....abrrrahrrb','......brmrrrrrb','......brrrrrrdb','......brrrdrdb.','.......brrddb..','.......bddb.b..','........bb.....'];
const PACK=['....aaa......','...a...a.....','...a...a.....','..brrrrrb....','.brrrrrrrb...','.brrrddrrb...','abrrrrrrrba..','abdbbbddrba..','abdrddrdrba..','abdrddrdrba..','.bdbbbddrb...','..bbbbbbb....'];
const MEMORY_INK:Readonly<Record<string,string>>={m:'#c1b2b2',a:'#b59075',b:'#a583a3',r:'#ac5669',d:'#4d3749',c:'#72a3b1',h:'#ce7e79'};
function memory(c:Brush,o:ActOneFxOptions,age:number,base:number,reduce:boolean){
  const e=pulse(age,reduce?360:200,1350,ACT_ONE_FX_MS.memory)*base;
  if(e<=.001)return;
  // A single unfolding negative exposure rather than alternating inverse frames.
  if(!reduce){
    c.globalCompositeOperation='difference';rect(c,'#89799a',e*.42,0,0,W,H);
    c.globalCompositeOperation='source-over';
  }
  rect(c,'#1a1229',e*(reduce?.26:.44),0,0,W,H);
  const l=149,t=53,w=86,h=87;
  rect(c,'#100f20',e*.92,l,t,w,h);rect(c,'#31253e',e,l+3,t+3,w-6,h-6);
  rect(c,'#453449',e,l+7,t+7,w-14,h-15);
  for(let i=0;i<14;i++){
    const n=hash(i,7);rect(c,'#a79299',e*.19,l+9+(n%53),t+9+((n>>>12)%65),2+((n>>>24)%10),1);
  }
  for(const [x,y,dx,dy] of [[l,t,1,1],[l+w-1,t,-1,1],[l,t+h-1,1,-1],[l+w-1,t+h-1,-1,-1]])corner(c,x,y,dx,dy,'#bd9cad',e*.9,6);
  const pic=o.memorySubject==='backpack'?PACK:CHARM;
  const startX=173,startY=76;
  for(let y=0;y<pic.length;y++){
    const row=pic[y];
    for(let x=0;x<row.length;){
      const k=row[x],s=x++;while(x<row.length&&row[x]===k)x++;
      if(MEMORY_INK[k])rect(c,MEMORY_INK[k],e,startX+s*3,startY+y*3,(x-s)*3,3);
    }
  }
  if(!reduce){
    const phase=Math.floor(age/143);
    if(phase===2||phase===6||phase===10){const y=t+15+(phase*3)%39;strip(c,e*.34,y,2,phase%4===2?3:-2);}
    tracking(c,e*.70,phase,6);
  }
}
// A time exposure is a change of photographic stock, not a full-screen white flash.
// Cache the lens fall-off; the native world and original geometry are still sampled at 1:1.
const lenses=new WeakMap<Brush,HTMLCanvasElement>();
function chronoscope(c:Brush,base:number,clock:number,reduce:boolean) {
  c.globalCompositeOperation='multiply';
  rect(c,'#8698e8',base*(reduce?.60:.82),0,0,W,H);
  c.globalCompositeOperation='screen';
  rect(c,'#062030',base*(reduce?.76:.98),0,0,W,H);
  c.globalCompositeOperation='source-over';
  const doc=c.canvas?.ownerDocument;
  let plate=lenses.get(c);
  if(doc&&!plate){
    plate=doc.createElement('canvas');plate.width=W;plate.height=H;
    const q=plate.getContext('2d');
    if(q){q.scale(W/2,H/2);
      const lens=q.createRadialGradient(.99,.99,.17,.99,.99,1.39);
      lens.addColorStop(0,'rgba(10,22,46,0)');lens.addColorStop(.56,'rgba(34,13,73,.07)');
      lens.addColorStop(.82,'rgba(24,9,61,.35)');lens.addColorStop(1,'rgba(7,5,28,.86)');
      q.fillStyle=lens;q.fillRect(0,0,2,2);lenses.set(c,plate);
    }else plate=undefined;
  }
  if(plate){c.globalAlpha=base*(reduce?.64:1);c.drawImage(plate,0,0);}
  else for(let j=0;j<10;j++){
    const a=base*(1-j/10)**1.5*(reduce?.28:.50),x=j*4,y=j*3;
    rect(c,'#0b0827',a,x,y,W-2*x,3);rect(c,'#0b0827',a,x,H-y-3,W-2*x,3);
    rect(c,'#0b0827',a,x,y+3,4,H-2*y-6);rect(c,'#0b0827',a,W-x-4,y+3,4,H-2*y-6);
  }
  for(const [x,y,sx,sy] of [[6,27,1,1],[W-7,27,-1,1],[6,H-17,1,-1],[W-7,H-17,-1,-1]]){
    corner(c,x+sx, y, sx,sy,'#8653af',base*.74,12);
    corner(c,x,y,sx,sy,'#53dfec',base*(reduce?.44:.83),9);
  }
  for(let j=0;j<5;j++){
    const y=92+j*6;
    rect(c,'#75dfe2',base*.62,8,y,j%2===0?4:2,1);
    rect(c,'#a78bdd',base*.50,W-9-(j%2===0?3:1),y,j%2===0?4:2,1);
  }
  if(!reduce){const k=Math.floor(clock/185)%5;rect(c,'#d3fbec',base*.88,8,92+k*6,5,1);}
}
const glassCopies=new WeakMap<Brush,HTMLCanvasElement>();
function phaseFront(c:Brush,o:NonNullable<ActOneFxOptions['chronoStart']>,base:number,reduce:boolean){
  const age=o.elapsedMs;
  if(reduce||age<0||age>=300||!Number.isFinite(o.x+o.y+age))return;
  const x=Math.round(o.x),y=Math.round(o.y),t=age/300;
  const rad=Math.round(6+325*(1-(1-t)**1.48)), a=base*(1-t)**.66;
  // Two separated coloured edges and a few displaced slivers of the *actual* scene.
  // Capture the source only once; self-copy per ray would repeatedly read back the framebuffer.
  const doc=c.canvas?.ownerDocument;
  let glass=glassCopies.get(c);
  if(doc&&!glass){glass=doc.createElement('canvas');glass.width=W;glass.height=H;glassCopies.set(c,glass);}
  const g=glass?.getContext('2d');
  if(g){g.globalCompositeOperation='copy';g.drawImage(c.canvas,0,0);g.globalCompositeOperation='source-over';}
  const y0=Math.max(0,y-rad),y1=Math.min(H-1,y+rad);
  const reach=(v:number)=>Math.round(Math.sqrt(Math.max(0,rad*rad-v*v)));
  for(let yy=y0;yy<=y1;yy+=2){
    const r=reach(yy-y),s=reach(Math.min(y1,yy+1)-y),d=Math.min(12,Math.abs(s-r))+1;
    for(const side of [-1,1]){
      const edge=x+side*r,left=edge-(side>0?d:0);
      if(left>W+1||left+d<0)continue;
      if(glass&&g&&yy%8<2){
        const from=clamp(edge-5,0,W-10);
        c.globalAlpha=a*.8;c.drawImage(glass,from,yy,9,Math.min(2,H-yy),from+side*3,yy,9,Math.min(2,H-yy));
      }
      rect(c,'#ae5de9',a*.52,left+side*2,yy,d+1,2);
      rect(c,'#76f1f1',a*.80,left,yy,d,2);
    }
  }
}
function local(c:Brush,cue:ActOneSceneCue,o:ActOneFxOptions,age:number,base:number,reduce:boolean) {
  const x=Number.isFinite(o.x)?Math.round(o.x!):192, y=Number.isFinite(o.y)?Math.round(o.y!):164;
  const d=(o.facing??1)<0?-1:1, t=clamp01(age/ACT_ONE_FX_MS[cue]),p=reduce?.32:t;
  const a=base*pulse(age,Math.min(32,ACT_ONE_FX_MS[cue]*.13),ACT_ONE_FX_MS[cue]*.34,ACT_ONE_FX_MS[cue]);
  if(cue==='evidence'){
    for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])corner(c,x+sx*(8+Math.round(2*p)),y+sy*7,-sx,-sy,'#f0c780',a*.75,3);return;
  }
  const cy=y-18;
  if(cue==='dash'){
    for(let i=0;i<(reduce?1:4);i++){
      const len=(3-i)*3+6,off=5+i*4+Math.round(p*7),dx=x-d*off;
      rect(c,i%2?'#94678f':'#6cb6be',a*(reduce?.19:.27),d>0?dx-len:dx,y-5-i*2,len,1);
    }return;
  }
  const cx=x+d*13, ink=cue==='lethal'?'#cf805e':cue==='stun'?'#6fb9ca':'#e3b27b';
  if(reduce){rect(c,ink,a*.68,cx-2,cy,5,1);return;}
  if(cue==='stun'){
    const spread=3+Math.round(p*3);
    run(c,ink,a*.82,cx-d*spread,cy+2,d*spread,-5);run(c,ink,a*.80,cx,cy-3,d*3,6);run(c,'#d0dcd4',a*.72,cx+d*3,cy+3,d*4,-6);
  }else if(cue==='lethal'){
    const move=Math.round(p*5);
    run(c,ink,a*.80,cx+d*move,cy+2,d*9,-5);run(c,'#f2bc81',a*.60,cx+d*(move+9),cy-3,d*4,-1);
  }
  const steps=cue==='deflect'?6:3;
  for(let i=0;i<steps;i++){
    const k=hash(i,35), vx=((k%14)+3)*d, vy=-((k>>>8)%14)+3;
    rect(c,ink,a*(.46+(i%3)*.12),cx+vx*(.3+p),cy+vy*(.3+p)+p*p*3,i%3+1,1);
  }
}
/** World → this overlay → text/HUD. Do not pass CPU simulation seconds in place of milliseconds. */
export function paintActOneFx(c:Brush,o:ActOneFxOptions):void {
  const cue=o.cue,age=o.elapsedMs??0;
  const active=sceneCue(cue)&&Number.isFinite(age)&&age>=0&&age<ACT_ONE_FX_MS[cue];
  const strength=Number.isFinite(o.chronoBlend)?clamp01(o.chronoBlend!):o.chrono?1:0;
  if(strength<=.001&&!active&&!o.chronoStart)return;
  const base=c.globalAlpha,reduce=!!o.reducedMotion, clock=Number.isFinite(o.clockMs)?Math.max(0,o.clockMs):0;
  c.save();
  try{
    c.imageSmoothingEnabled=false;c.globalCompositeOperation='source-over';
    if(strength>.001)chronoscope(c,base*strength,clock,reduce);
    if(o.chronoStart)phaseFront(c,o.chronoStart,base,reduce);
    if(!active||!cue)return;
    if(cue==='rewind'){rewind(c,age,base,reduce);return;}
    if(cue==='memory'){memory(c,o,age,base,reduce);return;}
    if(cue==='blast'){
      const strength=actOneBlastWarmth(age,reduce)*base;
      if(!reduce){
        // The street renderer itself lights the panes at x≈140–208. Loose soot catches their light.
        for(let i=0;i<13;i++){const n=hash(i,44);rect(c,'#c8a187',strength*.36,139+(n%72)+age*.006,119+((n>>>9)%26)+age*.011,1,1);}
        const v=base*pulse(age-680,110,410,660);
        if(v>0){const p=Math.floor((age-680)/128);strip(c,v*.30,60+p*8,3,p%2===0?3:-3);tracking(c,v,p,10);}
      }
      return;
    }
    if(cue==='rec'||cue==='stop'){
      const start=cue==='rec';const e=pulse(age,75,start?190:270,ACT_ONE_FX_MS[cue])*base;
      // REC is an iris opening from near-black; STOP drops only its transport bars.
      if(start)rect(c,'#080914',base*(1-smooth(age/465))*(reduce?.36:.81),0,0,W,H);
      else{rect(c,'#0c0a16',e*.46,0,0,W,6);rect(c,'#0c0a16',e*.46,0,H-6,W,6);}
      rect(c,start?'#d47082':'#b9b5b7',e*.72,17,27,start?5:6,start?3:5);
      if(start){rect(c,'#d47082',e*.70,18,26,3,5);}
      return;
    }
    if(cue==='hiss'){if(!reduce)tracking(c,base*.46,Math.floor(age/180),4);return;}
    if(cue==='rain')return; // the street owns its animated rain field; this cue is audio-only.
    if(cue==='chrono-on'||cue==='chrono-off'){
      const e=pulse(age,43,80,ACT_ONE_FX_MS[cue])*base;
      if(!reduce)for(const x of [4,W-5])rect(c,'#8ed2d7',e*.25,x,57,1,102);
      return;
    }
    if(!o.suppressCombatOverlay||!['lethal','stun','deflect'].includes(cue))local(c,cue,o,age,base,reduce);
  }finally{c.restore();}
}

type Source = AudioBufferSourceNode|OscillatorNode;
type RunningVoice = {source:Source; envelope:GainNode; tone?:BiquadFilterNode;rewind?:boolean};
const MASTER=.32;
type BedMotor={wave:OscillatorNode;gain:GainNode;step:number};
export type ActOneAmbience={lamp?:boolean;drone?:number;rain?:number;tape?:number;combat?:number;paused?:boolean;clockMs?:number};
const BEDS={lamp:{type:'triangle',hz:51,volume:.048},drone:{type:'sine',hz:104,volume:.092},synapse:{type:'triangle',hz:91,volume:.050}} as const;
// 128 BPM dark synth bassline (D minor industrial pulse, 16th-note grid).
const SYNTH_BASS=[73.42,73.42,87.31,73.42,98.0,87.31,110.0,98.0,73.42,73.42,58.27,65.41,73.42,87.31,82.41,65.41] as const;
const SYNTH_LEAD=[293.66,0,349.23,0,329.63,0,261.63,293.66,293.66,0,440.0,0,392.0,349.23,329.63,0] as const;
const SYNTH_STEP_MS=60_000/128/4;
const audioFinite=(v:number)=>Number.isFinite(v)?clamp01(v):0;
/** Restrained text cadence: distinct per-speaker voice envelopes (*Undertale*-style timbre).
 * Punctuation (and therefore authored silent pauses) never makes a sound. */
export function dialogueCadence(speaker:string,letter:string,index:number){
 if(!/[а-яёa-z]/iu.test(letter))return null;
 const base=speaker==='Марат'?107:speaker==='Воронова'?167:speaker==='Ада'?193:speaker==='Терминал'?374:speaker==='Дочь'?252:142;
 const wave:OscillatorType=speaker==='Марат'?'sawtooth':speaker==='Ада'||speaker==='Дочь'?'sine':speaker==='Терминал'?'square':'triangle';
 const glide=speaker==='Марат'?.82:speaker==='Ада'?1.05:speaker==='Терминал'?1.0:speaker==='Воронова'?.93:.90;
 const variation=1+((index%7)-3)*.018;
 return {frequency:base*variation,gain:speaker==='Терминал'?.029:speaker==='Марат'?.032:.038,length:speaker==='Терминал'?.027:speaker==='Воронова'?.039:.046,wave,glide};
}
/** Entirely local synthesized cassette foley. No fetch, no ambient autoplay and no effect on gameplay. */
export class ActOneAudio {
  private context:AudioContext|null=null;
  private master:GainNode|null=null;
  private mix:BiquadFilterNode|null=null;
  private noise:AudioBuffer|null=null;
  private voices=new Set<RunningVoice>();
  private muted=false;
  private volume=1;
  private slowed=false;
  private paused=false;
  private sceneClock=0;
  private nextBeat=0;
  private combatLevel=0;
  private synthNext=0;
  private synthStep=0;
  private comboTick=-1000;
  private comboRun=0;
  private levels={lamp:0,drone:0,synapse:0,rain:0,tape:0};
  private textureBeds:Partial<Record<'rain'|'tape',{source:AudioBufferSourceNode;tone:BiquadFilterNode;gain:GainNode;level:number}>>={};
  private beds:Partial<Record<keyof typeof BEDS,BedMotor>>={};
  private opening:Promise<void>|null=null;
  private queued:{cue:ActOneFxCue;at:number}|null=null;
  private armed=false;
  unlock():void{
    if(this.muted||this.volume<=0)return;
    try{
      if(!this.context||this.context.state==='closed'){
        const host=globalThis as typeof globalThis&{webkitAudioContext?:typeof AudioContext};
        const Audio=host.AudioContext??host.webkitAudioContext;if(!Audio)return;
        const ctx=new Audio();this.context=ctx;this.noise=null;
        const mix=ctx.createBiquadFilter(),master=ctx.createGain();
        mix.type='lowpass';mix.Q.value=.65;mix.frequency.value=this.slowed?400:5000;
        master.gain.value=this.paused?0:this.volume*MASTER*(this.slowed?.68:1);
        mix.connect(master);master.connect(ctx.destination);this.mix=mix;this.master=master;
      }
      this.armed=true;
      const ctx=this.context;
      if(ctx.state==='running'){this.updateBeds();return;}
      if(this.opening)return;
      const promise=Promise.resolve(ctx.resume());this.opening=promise;
      void promise.then(()=>{
        if(this.opening!==promise)return;
        this.opening=null;const pending=this.queued;this.queued=null;
        if(this.context===ctx&&ctx.state==='running'){
          this.updateBeds();
          if(pending&&performance.now()-pending.at<460)this.play(pending.cue);
        }
      },()=>{if(this.opening===promise){this.opening=null;this.queued=null}});
    }catch{this.dispose();}
  }
  setMuted(muted:boolean):void{
    if(this.muted===!!muted)return;
    this.muted=!!muted;
    if(this.muted){this.queued=null;this.silence();}
    this.remix();this.updateBeds();
  }
  setVolume(value:number):void{
    const v=audioFinite(value);if(this.volume===v)return;
    this.volume=v;if(this.volume===0){this.queued=null;this.silence();}
    this.remix();this.updateBeds();
  }
  setChrono(active:boolean):void{
    if(this.slowed===!!active)return;
    this.slowed=!!active;this.nextBeat=this.sceneClock;
    this.levels.synapse=this.slowed?1:0;
    this.remix();this.updateBeds();
    if(this.slowed){this.play('chrono-on');this.heart();}
    else this.play('chrono-off');
  }
  /** Call with the fixed presentation clock, not real time; no timer can play through pause. */
  setAmbience(o:ActOneAmbience):void{
    const pause=!!o.paused;
    if(pause!==this.paused){this.paused=pause;
      if(pause){this.queued=null;this.silence();}this.remix();
    }
    if(Number.isFinite(o.clockMs)){
      if(o.clockMs!<this.sceneClock){this.nextBeat=o.clockMs!;this.synthNext=o.clockMs!;}
      this.sceneClock=o.clockMs!;
    }
    const nextCombat=Number.isFinite(o.combat)?clamp(Math.round(o.combat!),0,3):0;
    if(nextCombat>0&&this.combatLevel===0){this.synthNext=this.sceneClock;this.synthStep=0;}
    this.combatLevel=nextCombat;
    this.levels.lamp=o.lamp?1:0;this.levels.drone=audioFinite(o.drone??0);
    this.levels.rain=audioFinite(o.rain??0);this.levels.tape=audioFinite(o.tape??0);
    this.updateBeds();this.heart();this.pulseSynth();
  }
  private pulseSynth():void{
    if(this.combatLevel<=0||this.sceneClock<this.synthNext||!this.armed||!this.context||!this.mix||
      this.context.state!=='running'||this.muted||this.paused||this.volume<=0||this.voices.size>14)return;
    const stepMs=this.slowed?SYNTH_STEP_MS*2.1:SYNTH_STEP_MS;
    this.synthNext=this.sceneClock+stepMs;
    const i=this.synthStep++&15,intense=this.combatLevel>=2,peak=this.combatLevel>=3;
    const pitch=this.slowed?.75:1;
    try{
      // Driving sub-bassline on 8ths (stalking) or 16ths (alert/chain).
      if(intense||i%2===0){
        const hz=SYNTH_BASS[i]*pitch;
        this.sound(0,intense?.095:.14,intense?.078:.058,hz*1.01,hz*.99,'sawtooth',.005);
      }
      // Four-on-the-floor punchy industrial kick.
      if(i%4===0)this.sound(0,.11,intense?.125:.085,126*pitch,41*pitch,'sine',.003);
      // Filtered hat ticks on offbeats; crisp snare snap on beats 2 & 4 during heat.
      if(intense&&i%2===1)this.sound(0,.032,.036,5200,2600,'noise',.002);
      if(intense&&(i===4||i===12))this.sound(0,.075,.075,1800,520,'noise',.003);
      // Gritty synthwave lead arp when chaining kills/parries!
      if(peak&&SYNTH_LEAD[i]>0){
        const lhz=SYNTH_LEAD[i]*pitch;
        this.sound(0,.105,.046,lhz,lhz*.996,'triangle',.006);
      }
    }catch{/* optional physical output */}
  }
  private heart():void{
    if(!this.slowed||this.sceneClock<this.nextBeat||!this.armed||!this.context||!this.mix||
      this.context.state!=='running'||this.muted||this.paused||this.volume<=0)return;
    this.nextBeat=this.sceneClock+830;
    try{
      this.sound(0,.15,.30,94,47,'sine',.014,true);
      this.sound(.155,.14,.18,108,53,'triangle',.014,true);
    }catch{/* optional physical output */}
  }
  private updateBeds(){
    const c=this.context,mix=this.mix;
    if(!c||!mix||c.state!=='running'||!this.armed)return;
    const enabled=!this.paused&&!this.muted&&this.volume>0;
    for(const key of ['lamp','drone','synapse'] as const){
      const p=BEDS[key],level=enabled?Math.round(this.levels[key]*16)/16:0,old=this.beds[key];
      try{
        if(!level){
          if(old){old.wave.stop();old.wave.disconnect();old.gain.disconnect();delete this.beds[key];}
          continue;
        }
        if(!old){
          const wave=c.createOscillator(),gain=c.createGain();wave.type=p.type;wave.frequency.value=p.hz;
          gain.gain.value=0;gain.gain.setTargetAtTime(level*p.volume,c.currentTime,.045);
          wave.connect(gain);gain.connect(mix);wave.start();this.beds[key]={wave,gain,step:level};
        }else if(level!==old.step){
          old.gain.gain.setTargetAtTime(level*p.volume,c.currentTime,.090);
          if(key==='drone')old.wave.frequency.setTargetAtTime(p.hz+level*21,c.currentTime,.10);
          old.step=level;
        }
      }catch{/* not every browser exposes steady oscillators */}
    }
    // Material textures use the same locally seeded noise buffer, but very
    // different frequency bands. Both sources are silent until a gesture,
    // and cease immediately on the physical STOP, mute, pause or disposal.
    for(const key of ['rain','tape'] as const){
      const level=enabled?Math.round(this.levels[key]*32)/32:0,old=this.textureBeds[key];
      try{
        if(!level){if(old){old.source.stop();old.source.disconnect();old.tone.disconnect();old.gain.disconnect();delete this.textureBeds[key];}continue;}
        const volume=key==='rain'?.125:.037;
        if(old){if(old.level!==level){old.gain.gain.setTargetAtTime(level*volume,c.currentTime,.1);old.level=level;}continue;}
        const source=c.createBufferSource(),tone=c.createBiquadFilter(),gain=c.createGain();
        source.buffer=this.bed();source.loop=true;
        tone.type=key==='rain'?'lowpass':'highpass';tone.frequency.value=key==='rain'?1520:2370;tone.Q.value=key==='rain'?.55:.66;
        gain.gain.value=0;gain.gain.setTargetAtTime(level*volume,c.currentTime,.08);
        source.connect(tone);tone.connect(gain);gain.connect(mix);source.start();this.textureBeds[key]={source,tone,gain,level};
      }catch{/* absent or interrupted output never blocks the reel */}
    }

  }
  private remix():void{
    if(!this.context||!this.mix||!this.master)return;
    const now=this.context.currentTime;
    try{
      this.mix.frequency.setTargetAtTime(this.slowed?400:5000,now,this.slowed?.017:.042);
      this.master.gain.setTargetAtTime(this.muted||this.paused?0:this.volume*MASTER*(this.slowed?.68:1),now,.025);
    }catch{/* closing a context is safe and silent */}
  }
  private bed():AudioBuffer{
    if(this.noise)return this.noise;
    const c=this.context!, n=Math.ceil(c.sampleRate*1.25),b=c.createBuffer(1,n,c.sampleRate),v=b.getChannelData(0);
    let state=91558677;
    for(let i=0;i<n;i++){state=(Math.imul(1664525,state)+1013904223)>>>0;v[i]=(state/2147483648-1)*.88;}
    return this.noise=b;
  }
  private sound(offset:number,len:number,volume:number,from:number,to:number,kind:OscillatorType|'noise',rise=.012,internal=false,rewind=false):void{
    const c=this.context!,at=c.currentTime+offset,env=c.createGain();let tone:BiquadFilterNode|undefined;
    let source:Source;
    if(kind==='noise'){
      const n=c.createBufferSource();n.buffer=this.bed();n.loop=true;source=n;
      tone=c.createBiquadFilter();tone.type='lowpass';tone.Q.value=.6;
      tone.frequency.setValueAtTime(from,at);tone.frequency.exponentialRampToValueAtTime(to,at+len);
      n.connect(tone);tone.connect(env);
    }else{
      const osc=c.createOscillator();osc.type=kind;osc.frequency.setValueAtTime(from,at);
      osc.frequency.exponentialRampToValueAtTime(to,at+len);source=osc;osc.connect(env);
    }
    env.gain.setValueAtTime(.0001,at);
    env.gain.exponentialRampToValueAtTime(volume,at+Math.min(rise,len*.82));
    env.gain.exponentialRampToValueAtTime(.0001,at+len);
    // Body-conducted implant/heartbeat bypasses only the world filter; mute, pause and master volume still apply.
    env.connect(internal?this.master!:this.mix!);
    const voice={source,envelope:env,tone,rewind};this.voices.add(voice);
    source.onended=()=>this.release(voice);
    try{source.start(at);source.stop(at+len+.008);}catch{this.release(voice);}
  }
  private release(v:RunningVoice):void{
    if(!this.voices.delete(v))return;
    v.source.onended=null;
    for(const node of [v.source,v.envelope,v.tone]){try{node?.disconnect()}catch{/* already disconnected */}}
  }
  private silence():void{
    for(const voice of this.voices){
      try{voice.source.stop();}catch{/* ended or never scheduled */}
      this.release(voice);
    }
  }
  syllable(speaker:string,letter:string,index:number):void{
    const c=this.context,v=dialogueCadence(speaker,letter,index);
    if(!v||!this.armed||!c||!this.mix||c.state!=='running'||this.muted||this.paused||this.volume<=0||this.voices.size>7)return;
    try{this.sound(0,v.length,v.gain,v.frequency,v.frequency*v.glide,v.wave,.005)}catch{/* optional audio */}
  }
  resetCombo():void{this.comboTick=-1000;this.comboRun=0}
  /** This accent belongs to combat contacts only, never the next cinematic cue. */
  playCombo(cue:'stun'|'lethal',tick:number):void{
    if(tick===this.comboTick)return;
    this.comboRun=tick>this.comboTick&&tick-this.comboTick<=41?Math.min(4,this.comboRun+1):0;
    this.comboTick=tick;this.play(cue,2**(this.comboRun*.85/12));
  }
  stopRewind():void{
    if(this.queued?.cue==='rewind')this.queued=null;
    for(const v of this.voices)if(v.rewind){try{v.source.stop()}catch{}this.release(v)}
  }
  play(cue:ActOneFxCue,pitch=1):void{
    const c=this.context;
    if(!this.armed||!c||!this.mix||this.muted||this.paused||this.volume<=0||!isActOneFxCue(cue))return;
    if(c.state!=='running'){if(this.opening)this.queued={cue,at:performance.now()};return;}
    if(this.voices.size>19)return; // a key repeat or rapid changes never accumulate unbounded nodes
    try{
      switch(cue){
        case 'hiss':this.sound(0,1.28,.074,2060,1500,'noise',.11);break;
        case 'rain':this.sound(0,2.8,.12,890,550,'noise',.37);this.sound(.03,2.4,.035,86,65,'sine',.50);break;
        case 'rec':this.sound(0,.038,.21,2150,480,'noise',.003);this.sound(.036,.081,.14,240,131,'triangle');break;
        case 'stop':this.sound(0,.057,.20,690,265,'noise',.004);this.sound(.047,.135,.18,126,71,'triangle');break;
        case 'rewind':this.sound(0,.78,.18,2300,380,'noise',.11,false,true);this.sound(.018,.57,.073,405,782,'triangle',.04,false,true);
          this.sound(.36,.47,.067,740,152,'sine',.07,false,true);break;
        case 'memory':
          // Distant two-note, breathy recollection (not a literal child's
          // recording), severed by a single descending alarm beyond the wall.
          this.sound(0,1.55,.084,330,215,'noise',.20);
          this.sound(.16,.14,.070,533,617,'triangle',.05);this.sound(.33,.18,.060,653,547,'triangle',.05);
          this.sound(.63,.12,.038,478,553,'sine',.04);this.sound(.84,1.06,.061,688,532,'sine',.15);
          this.sound(.85,1.07,.038,693,539,'sine',.17);break;
        case 'blast':this.sound(0,1.17,.31,410,95,'noise',.073);this.sound(.027,1.23,.27,103,36,'sine',.061);
          this.sound(.27,.73,.060,1250,450,'noise',.11);break;
        case 'chrono-on':
          this.sound(0,.18,.21,220,2100,'noise',.145,true);
          this.sound(.026,.17,.12,151,422,'sine',.113,true);
          this.sound(.15,.15,.16,132,48,'sine',.005,true);break;
        case 'chrono-off':this.sound(0,.12,.10,207,486,'triangle',.013,true);break;
        case 'dash':this.sound(0,.15,.12,930,370,'noise');break;
        case 'lethal':this.sound(0,.13,.16,1380*pitch,240*pitch,'noise');this.sound(.015,.13,.14,161*pitch,67*pitch,'triangle');break;
        case 'stun':this.sound(0,.12,.092,428*pitch,184*pitch,'triangle');this.sound(.030,.12,.09,435*pitch,782*pitch,'sine');break;
        case 'deflect':this.sound(0,.16,.17,1150*pitch,640*pitch,'triangle',.003);this.sound(.012,.18,.12,1880*pitch,1380*pitch,'sine',.004);
          this.sound(0,.13,.16,510*pitch,312*pitch,'sine',.004,this.slowed);break;
        case 'absolute-parry':
          this.sound(0,.34,.22,220,110,'sine',.008,true);
          this.sound(.01,.42,.17,587.3,880,'triangle',.006,true);
          this.sound(.05,.46,.15,880,1174.6,'sine',.01,true);
          this.sound(.09,.52,.13,1174.6,1760,'sine',.012,true);
          this.sound(0,.22,.14,2400,620,'noise',.004,true);break;
        case 'evidence':this.sound(0,.17,.10,392,405,'sine');this.sound(.11,.25,.084,594,587,'triangle');break;
        case 'door-tear':this.sound(0,.14,.22,1630,310,'noise',.003);this.sound(.012,.22,.22,154,51,'triangle',.005);break;
        case 'door-thud':this.sound(0,.17,.23,109,49,'sine',.005);this.sound(.006,.11,.20,780,174,'noise',.003);break;
        case 'latch':this.sound(0,.075,.11,590,164,'triangle',.004);break;
        case 'prop-lift':this.sound(0,.063,.079,950,743,'sine',.004);break;
        case 'prop-spin':this.sound(0,.118,.111,780,1450,'noise',.06);break;
        case 'prop-clang':this.sound(0,.10,.17,980,408,'triangle',.003);this.sound(.03,.12,.06,1166,902,'sine',.005);break;
        case 'prop-break':this.sound(0,.078,.14,2210,428,'noise',.003);this.sound(.032,.095,.077,1288,770,'triangle',.004);break;
        case 'clash':this.sound(0,.17,.20,1110,625,'triangle',.003);this.sound(.014,.22,.15,1504,990,'sine',.004);this.sound(.01,.13,.15,330,216,'sine',.003);break;
        case 'boot-scrape':this.sound(0,.10,.06,720,240,'noise',.01);break;
        case 'foot-asphalt':this.sound(0,.062,.071,754,198,'noise',.004);this.sound(.012,.081,.047,1470,340,'noise');break;
        case 'foot-heat':this.sound(0,.061,.067,352,104,'noise',.004);this.sound(.007,.11,.049,428,159,'triangle',.006);break;
        case 'land-heat':this.sound(0,.10,.11,570,110,'noise',.004);this.sound(.014,.13,.089,134,57,'triangle',.008);break;
        case 'splash':this.sound(0,.17,.098,1750,305,'noise',.018);break;
        case 'steam':this.sound(0,.61,.075,1710,770,'noise',.13);break;
        case 'table-slam':this.sound(0,.20,.249,263,75,'noise',.009);this.sound(0,.18,.22,90,41,'sine',.007);break;
        case 'cup-ring':this.sound(0,.23,.086,704,683,'sine',.005);this.sound(.029,.17,.043,1270,1170,'triangle',.007);break;
        case 'paper':this.sound(0,.23,.094,1400,480,'noise',.031);this.sound(.103,.16,.061,2020,970,'noise',.027);break;
        case 'pen-click':this.sound(0,.055,.135,780,302,'noise',.005);this.sound(.022,.048,.085,595,504,'sine',.006);break;
        case 'glasses':this.sound(0,.12,.071,1067,732,'sine',.020);this.sound(.052,.068,.068,715,317,'noise',.006);break;
        case 'lamp':this.sound(0,.77,.048,56,50,'triangle',.17);break;
        case 'ptsd-flash':this.sound(0,.34,.21,68,41,'sine',.027);this.sound(.014,.22,.106,260,153,'noise',.031);break;
        case 'shot-tell':this.sound(0,.043,.152,2070,860,'noise',.003);this.sound(.027,.069,.087,476,834,'sine',.006);break;
        case 'shotgun':this.sound(0,.19,.24,1450,108,'noise',.003);this.sound(.005,.22,.20,119,47,'sine',.004);this.sound(.026,.11,.1,690,142,'triangle',.005);break;
        case 'pistol':this.sound(0,.093,.19,1720,240,'noise',.003);this.sound(.009,.083,.12,208,91,'triangle',.003);break;
        case 'smg':this.sound(0,.065,.15,1430,280,'noise',.003);this.sound(.002,.073,.08,181,88,'triangle',.003);break;
        case 'empty-click':this.sound(0,.027,.087,1235,640,'triangle',.003);break;
        case 'shot':this.sound(0,.11,.24,1220,121,'noise',.004);this.sound(.008,.15,.122,151,62,'triangle',.008);break;
        case 'laser':this.sound(0,.38,.105,341,977,'triangle',.065);this.sound(.27,.10,.065,820,1120,'sine',.025);break;
        case 'drone-shot':this.sound(0,.10,.125,655,280,'triangle',.010);this.sound(.012,.068,.088,1830,1330,'noise',.012);break;
        case 'emp':this.sound(0,.20,.12,1140,352,'noise',.011);this.sound(.02,.23,.120,720,146,'sine',.027);break;
        case 'drone-fall':this.sound(0,.51,.083,580,142,'triangle',.033);break;
        case 'drone-floor':this.sound(0,.14,.12,723,240,'noise',.007);this.sound(.04,.13,.073,368,260,'triangle');break;
        case 'drone-crash':this.sound(0,.54,.17,535,117,'noise',.019);this.sound(.013,.39,.18,108,41,'sine',.021);break;
        case 'panel':this.sound(0,.13,.082,424,308,'sine',.019);this.sound(.12,.30,.086,258,119,'triangle',.035);break;
        case 'case-ring':this.sound(0,.09,.049,1310,1270,'sine',.004);this.sound(.047,.064,.036,1479,1041,'triangle',.007);break;
        case 'guard-block':this.sound(0,.18,.095,730,314,'triangle',.007);this.sound(0,.065,.091,1940,608,'noise',.006);break;
        case 'tape-splice':this.sound(0,.032,.075,2600,820,'noise',.002);this.sound(.008,.045,.048,290,145,'triangle',.004);break;
        case 'interrupt-cut':this.sound(0,.095,.19,1920,240,'noise',.003);this.sound(.01,.14,.16,320,86,'sawtooth',.005);break;
      }
    }catch{/* Audio output is optional, even if a driver or the browser stops providing it. */}
  }
  dispose():void{
    this.silence();
    for(const q of Object.values(this.beds))try{q.wave.stop();q.wave.disconnect();q.gain.disconnect();}catch{/* closed context */}
    for(const q of Object.values(this.textureBeds))try{q.source.stop();q.source.disconnect();q.tone.disconnect();q.gain.disconnect();}catch{/* closed context */}
    this.textureBeds={};this.beds={};this.armed=false;this.opening=null;this.queued=null;this.noise=null;
    for(const node of [this.mix,this.master]){try{node?.disconnect()}catch{/* no audio device */}}
    const c=this.context;this.context=null;this.mix=null;this.master=null;
    try{if(c&&c.state!=='closed')void c.close().catch(()=>{});}catch{/* no device */}
  }
}
