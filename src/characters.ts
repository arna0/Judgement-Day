// Original pixel sprites, with coordinates local to the planted foot line.
type Kind = 'marat' | 'ada';
type Pose = 'idle' | 'run' | 'rise' | 'fall' | 'dash';
type Options = {
  kind:Kind; facing?:number; pose?:Pose; frame?:number; reduce?:boolean;
  tick?:number; trail?:boolean; near?:boolean;
};
type Point = readonly [number,number];
type Limb = readonly [Point,Point];
type Rig = {hip:Point; shoulder:Point; legs:readonly [Limb,Limb]; arms:readonly [Limb,Limb]; wind:number};
type Dab = {x:number;y:number;w:number;ink:string};
type Cell = {dabs:Dab[]; ember?:Point};

const OUT='#141922';
const adaInk={
    cloth:'#535879', lit:'#8b95be', dim:'#333f5b', far:'#33334f',
    pants:'#536681', seam:'#819db1', pantsFar:'#3a4e68', boot:'#353442', bootLit:'#7e7988',
    trim:'#c19358', trimLit:'#ebc68b', collar:'#bd9b76', collarLit:'#e0c69a',
    skin:'#b58268', light:'#e5b893', shadow:'#835b53', hair:'#4d3f43', hairLit:'#6e5551',
  } as const;

const idleAda:Rig={
  hip:[-1,-15],shoulder:[0,-25],
  legs:[[[-3,-8],[-4,-2]],[[2,-8],[3,-2]]],
  arms:[[[3,-20],[2,-16]],[[-4,-20],[-1,-15]]],wind:0,
};
const adaHalfStride:Rig[]=[
  {hip:[-1,-15],shoulder:[2,-25],legs:[[[-6,-9],[-8,-3]],[[5,-8],[7,-2]]],
    arms:[[[3,-21],[7,-23]],[[-4,-20],[-3,-17]]],wind:2},
  {hip:[0,-14],shoulder:[3,-24],legs:[[[5,-9],[0,-6]],[[1,-7],[0,-2]]],
    arms:[[[2,-20],[6,-18]],[[0,-19],[4,-21]]],wind:2},
  {hip:[-1,-16],shoulder:[4,-25],legs:[[[8,-11],[5,-6]],[[-6,-9],[-8,-2]]],
    arms:[[[-3,-21],[-4,-18]],[[5,-21],[10,-24]]],wind:3},
];
// Strike, load, pass, drive. Eight authored weights preserve a different
// near-arm silhouette when the visible boot changes lead.
const cycle=(half:Rig[])=>[
  ...half,...half.map((p):Rig=>({...p,legs:[p.legs[1],p.legs[0]],arms:[p.arms[1],p.arms[0]]})),
];
const rising:Rig={
  hip:[0,-15],shoulder:[0,-25],
  legs:[[[-6,-8],[-6,-2]],[[6,-11],[3,-6]]],
  arms:[[[-5,-20],[-4,-24]],[[5,-20],[8,-24]]],wind:2,
};
const falling:Rig={
  hip:[-1,-16],shoulder:[0,-27],
  legs:[[[4,-10],[5,-4]],[[-4,-10],[-2,-2]]],
  arms:[[[-5,-24],[-8,-24]],[[4,-21],[8,-22]]],wind:1,
};
const dash:Rig={
  hip:[-5,-13],shoulder:[7,-20],
  legs:[[[-10,-8],[-13,-3]],[[2,-8],[4,-2]]],
  arms:[[[6,-17],[4,-15]],[[4,-17],[10,-18]]],wind:3,
};

const adaHead=[
  '....oooo....',
  '..ocCCCCo...',
  '.oCcCCCCo...',
  '.ocCCCCCCo..',
  '.occooooCCo.',
  '..ocCSSSLo..',
  '..osSSeSLSoo',
  '..oHsSSSSoo.',
  '...oossoo...',
];
const adaTurns=[
  '....oooo....',
  '...ocCCCo...',
  '..oCcCCCCo..',
  '..ocCCCCCCo.',
  '.occoooooCCo',
  '..ocCSSLSLo.',
  '..ossSeLeSo.',
  '..oHsSSSSo..',
  '...oossso...',
];

const WIDTH=44, HEIGHT=43, LEFT=-22, TOP=-43;
class Pixels {
  private readonly colors = Array<string>(WIDTH*HEIGHT).fill('');
  point(x:number,y:number,color:string) {
    const dx=x-LEFT,dy=y-TOP;
    if(dx>=0&&dx<WIDTH&&dy>=0&&dy<HEIGHT)this.colors[dy*WIDTH+dx]=color;
  }
  rect(x:number,y:number,w:number,h:number,col:string) {
    for (let j=y;j<y+h;j++) for(let i=x;i<x+w;i++)this.point(i,j,col);
  }
  poly(p:readonly Point[],col:string) {
    const min=Math.min(...p.map(q=>q[1])),max=Math.max(...p.map(q=>q[1]));
    for(let y=min;y<max;y++){
      const xs:number[]=[];
      for(let i=0;i<p.length;i++){
        const a=p[i],b=p[(i+1)%p.length],at=y+.5;
        if((a[1]<=at&&at<b[1])||(b[1]<=at&&at<a[1]))xs.push(a[0]+(b[0]-a[0])*(at-a[1])/(b[1]-a[1]));
      }
      xs.sort((a,b)=>a-b);
      for(let i=0;i+1<xs.length;i+=2)
        for(let x=Math.ceil(xs[i]-.5);x<Math.ceil(xs[i+1]-.5);x++)this.point(x,y,col);
    }
  }
  line(a:Point,b:Point,r:number,col:string) {
    const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy||1;
    for(let y=Math.floor(Math.min(a[1],b[1])-r);y<=Math.ceil(Math.max(a[1],b[1])+r);y++){
      for(let x=Math.floor(Math.min(a[0],b[0])-r);x<=Math.ceil(Math.max(a[0],b[0])+r);x++){
        const u=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/d));
        if((x-a[0]-u*dx)**2+(y-a[1]-u*dy)**2<=r*r)this.point(x,y,col);
      }
    }
  }
  pattern(rows:string[],x:number,y:number,colors:Record<string,string>) {
    for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
      const color=colors[rows[j][i]];
      if(color)this.point(x+i,y+j,color);
    }
  }
  runs():Dab[] {
    const out:Dab[]=[];
    for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;){
      const col=this.colors[y*WIDTH+x],start=x++;
      while(x<WIDTH&&this.colors[y*WIDTH+x]===col)x++;
      if(col)out.push({x:start+LEFT,y:y+TOP,ink:col,w:x-start});
    }
    return out;
  }
}

// Ada keeps her authored head turn, hand gesture, weight shift and smoke timing.
function adaLeg(p:Pixels,hip:Point,[k,a]:Limb,near:boolean) {
  const c=adaInk,dark=near?c.pants:c.pantsFar;
  p.line(hip,k,2.2,OUT);p.line(k,a,1.8,OUT);
  p.line(hip,k,1.5,dark);p.line(k,a,1.08,dark);
  if(near){
    const mid:Point=[Math.round((hip[0]+k[0])/2),Math.round((hip[1]+k[1])/2)];
    p.line([mid[0]+1,mid[1]],[k[0]+1,k[1]],.52,c.seam);
    p.point(a[0],Math.min(-2,a[1])-2,c.seam);
  }
  const angled=k[0]>a[0]+3&&a[1]<-2,x=a[0],y=Math.min(-2,a[1]);
  p.rect(x-2,y-1,5,2,OUT);p.rect(x-2,y,angled?5:7,2,OUT);
  p.rect(x-1,y,angled?3:5,1,near?c.bootLit:c.boot);
  if(!angled)p.point(x+3,y,near?c.seam:c.pants);
}
function adaArm(p:Pixels,s:Point,[e,w]:Limb,near:boolean) {
  const c=adaInk;
  p.line(s,e,2.28,OUT);p.line(e,w,1.77,OUT);
  p.line(s,e,1.46,near?c.dim:c.far);p.line(e,w,1.02,near?c.cloth:c.far);
  if(near){
    p.line([s[0],s[1]-1],[e[0],e[1]-1],.48,c.lit);
    const q:Point=[Math.round((e[0]+2*w[0])/3),Math.round((e[1]+2*w[1])/3)];
    p.line(q,w,1.05,c.dim);p.point(q[0],q[1]-1,c.lit);
  }
  const bias=w[0]>=e[0]?1:-1;
  p.point(w[0]+bias,w[1],OUT);p.point(w[0]+bias,w[1]+1,OUT);
  p.point(w[0],w[1],near?c.skin:c.shadow);
  if(near)p.point(w[0],w[1]+1,c.shadow);
}
function adaCell(r:Rig,turned=false,smoke=false,blink=false):Cell {
  const p=new Pixels(),c=adaInk,[hx,hy]=r.hip,[sx,sy]=r.shoulder,tail=4;
  adaLeg(p,[hx+1,hy],r.legs[0],false);
  adaArm(p,[sx+2,sy+1],r.arms[0],false);
  adaLeg(p,[hx-1,hy],r.legs[1],true);
  p.poly([[sx-2,sy-3],[sx+3,sy-3],[sx+5,sy],[sx+5,sy+3],[hx+4,hy+2+tail],
    [hx+1,hy+2+tail],[hx,hy+1+tail],[hx-5,hy+3+tail],[hx-6,hy+1+tail],
    [hx-4,hy-6],[sx-4,sy+4],[sx-5,sy]],OUT);
  p.poly([[sx-2,sy-2],[sx+3,sy-2],[sx+4,sy],[sx+3,sy+6],[hx+3,hy+1+tail],
    [hx+1,hy+1+tail],[hx,hy+tail],[hx-5,hy+2+tail],[hx-4,hy-4],
    [sx-3,sy+2],[sx-4,sy]],c.cloth);
  p.poly([[sx-3,sy],[sx,sy],[hx,hy-4],[hx-2,hy+tail],[hx-5,hy+tail],[hx-4,hy-4]],c.dim);
  p.line([sx-2,sy-1],[sx+2,sy-1],.45,c.lit);
  p.line([sx+3,sy+2],[hx+2,hy-1+tail],.41,c.lit);
  p.point(hx+2,hy-2,c.trimLit);p.point(hx+1,hy,c.trim);
  p.rect(sx-1,sy-4,4,3,OUT);p.rect(sx,sy-4,2,3,c.shadow);
  if(r.wind){
    p.poly([[sx-3,sy-2],[sx-4-r.wind,sy-1-r.wind],[sx-8-r.wind,sy-r.wind],
      [sx-5-r.wind,sy+2-r.wind],[sx-2,sy+1]],OUT);
    p.line([sx-6-r.wind,sy-r.wind],[sx-3,sy],.65,c.collar);
  }
  p.poly([[sx-3,sy-2],[sx+3,sy-2],[sx+4,sy],[sx+1,sy+1],[sx-3,sy]],c.collar);
  p.point(sx+1,sy-1,c.collarLit);
  const head=turned?adaTurns:adaHead;
  p.pattern(blink?head.map(row=>row.replaceAll('e','s')):head,sx-5,sy-10,{
    o:OUT,h:c.hair,H:c.trim,s:c.shadow,S:c.skin,L:c.light,e:'#382d36',C:c.trimLit,c:c.trim,
  });
  adaArm(p,[sx-2,sy+1],r.arms[1],true);
  let ember:Point|undefined;
  if(smoke){
    const [wx,wy]=r.arms[1][1];
    p.rect(wx+1,wy-1,2,1,'#a59a89');
    ember=[wx+3,wy-1];
    p.point(ember[0],ember[1],'#ec9a64');
  }
  return {dabs:p.runs(),ember};
}
const adaGestures:Limb[]=[
  [[-4,-20],[-1,-15]], [[-4,-19],[-1,-14]], [[-3,-19],[2,-18]],
  [[-2,-21],[4,-22]], [[0,-21],[5,-26]],
];

function adaRest(breathe:number,weight:number,gesture:number):Rig {
  const r=idleAda,move=([x,y]:Point):Point=>[x+weight,y+breathe],[a,b]=adaGestures[gesture];
  const arms:Rig['arms']=[[move(r.arms[0][0]),move(r.arms[0][1])],[move(a),move(b)]];
  const legs:Rig['legs']=weight?[[[-2,-7],r.legs[0][1]],[[3,-8],r.legs[1][1]]]:r.legs;
  return {...r,shoulder:move(r.shoulder),hip:[r.hip[0]+weight,r.hip[1]],arms,legs};
}
const ada={
  run:cycle(adaHalfStride).map(r=>adaCell(r)),
  rise:adaCell(rising),fall:adaCell(falling),dash:adaCell(dash),
  idle:Array.from({length:adaGestures.length*8},(_,i)=>
    adaCell(adaRest(i&1,(i>>1)&1,i>>3),(i&4)!==0,i>=8)),
  blink:Array.from({length:adaGestures.length*8},(_,i)=>
    adaCell(adaRest(i&1,(i>>1)&1,i>>3),(i&4)!==0,i>=8,true)),
};

// Marat: one short jacket, a fixed profile, and four small footfalls.
const jacket=[
  '...okko....','..orjjjo...','.orjjjjdo..','.odjjjjdoo.','.odjjjjjdo.',
  '.odjjjjjdo.','.odjjjjjdo.','.odjjjjjdo.','..odjjjoo..','...oooo....',
];
const faceMap=[
  '..ooooo...','.ohhhhho..','.ohhSSSo..','.ohsSLSo..','.ohsSiso..','.osSSSSoo.','..osSSSo..','...oooo...',
];
const heroColor={
  o:'#171b22',h:'#514740',S:'#be967b',L:'#dfb395',s:'#906b58',i:'#83a09a',
  k:'#817263',r:'#879089',j:'#5d6966',d:'#444e4e',
};
type Footfall = {legs:readonly [Limb,Limb]; arm:number};
const standing:Footfall={legs:[[[-2,-7],[-3,-2]],[[2,-7],[2,-2]]],arm:0};
const walking:Footfall[]=[
  {legs:[[[-3,-7],[-6,-2]],[[3,-7],[4,-2]]],arm:-1},
  {legs:[[[-1,-7],[1,-4]],[[1,-7],[-1,-2]]],arm:0},
  {legs:[[[3,-7],[4,-2]],[[-3,-7],[-6,-2]]],arm:1},
  {legs:[[[1,-7],[-1,-2]],[[-1,-7],[1,-4]]],arm:0},
];
const air:Footfall={legs:[[[-2,-7],[-4,-4]],[[2,-7],[2,-2]]],arm:0};
const burst:Footfall={legs:[[[-3,-7],[-5,-2]],[[3,-6],[4,-2]]],arm:1};

function boot(p:Pixels,[k,a]:Limb,near:boolean) {
  const skin=heroColor.o, x=a[0],y=a[1],hip:Point=near?[1,-12]:[-1,-12];
  const cloth=near?'#4d5559':'#354047';
  p.line(hip,k,1.6,skin);p.line(k,a,1.4,skin);
  p.line(hip,k,.9,cloth);p.line(k,a,.72,cloth);
  p.rect(x-1,y-1,3,2,skin);
  p.rect(x-1,y,5,2,skin);
  p.rect(x,y,3,1,near?'#6a645b':'#535450');
}
function maratCell(f:Footfall,low=false):Dab[] {
  const p=new Pixels(),dy=low?2:0,dx=low?1:0;
  boot(p,f.legs[0],false);
  boot(p,f.legs[1],true);
  p.rect(3+dx,-18+dy,2,6,heroColor.o);p.rect(4+dx,-17+dy,1,4,heroColor.d);
  p.pattern(jacket,-5+dx,-21+dy,heroColor);
  p.rect(-4+dx,-19+dy,2,6,heroColor.d);
  p.rect(-4+dx,-17+dy,1,2,'#8a8269');
  p.point(-3+dx,-14+dy+f.arm,heroColor.s);
  p.point(-2+dx,-14+dy+f.arm,heroColor.S);
  p.rect(-1+dx,-23+dy,3,3,heroColor.o);
  p.rect(dx,-22+dy,1,1,heroColor.s);
  p.pattern(faceMap,-4+dx,-30+dy,heroColor);
  return p.runs();
}
const marat={idle:maratCell(standing),run:walking.map(f=>maratCell(f)),air:maratCell(air),dash:maratCell(burst,true)};
type Facing=-1|1;
const flip=(dx:number,face:Facing,w=1)=>face<0?-dx-w:dx;
function paintCell(ctx:CanvasRenderingContext2D,dabs:Dab[],x:number,y:number,face:Facing) {
  for(const d of dabs){
    ctx.fillStyle=d.ink;
    ctx.fillRect(x+flip(d.x,face,d.w),y+d.y,d.w,1);
  }
}
function withInk(ctx:CanvasRenderingContext2D,alpha:number,blend:GlobalCompositeOperation,f:()=>void){
  const oldAlpha=ctx.globalAlpha,oldBlend=ctx.globalCompositeOperation;
  ctx.globalAlpha=(Number.isFinite(oldAlpha)?oldAlpha:1)*alpha;
  ctx.globalCompositeOperation=blend;
  try{f();}finally{ctx.globalAlpha=oldAlpha;ctx.globalCompositeOperation=oldBlend;}
}
function glow(ctx:CanvasRenderingContext2D,x:number,y:number,col:string,alpha:number) {
  withInk(ctx,alpha,'lighter',()=>{
    ctx.fillStyle=col;
    ctx.fillRect(x-1,y,3,1);
    ctx.fillRect(x,y-1,1,3);
  });
}
function vapor(ctx:CanvasRenderingContext2D,x:number,y:number,face:Facing,tick:number,raised:boolean) {
  glow(ctx,x,y,'#ef9c62',raised?.24:.14);
  for(let i=0;i<(raised?3:2);i++){
    const age=(tick+i*7)%24,u=Math.floor(age/5);
    withInk(ctx,.32-age*.008,'source-over',()=>{
      ctx.fillStyle=i%2===0?'#8aabc7':'#aaa1b3';
      ctx.fillRect(x+face*(Math.floor(age/11)+((u+i)%3)-1),y-2-u,1,1);
    });
  }
}
function sigh(ctx:CanvasRenderingContext2D,x:number,y:number,face:Facing,t:number) {
  for(let i=0;i<3;i++){
    const age=t-i*5;
    if(age<0||age>18)continue;
    withInk(ctx,.25-age*.008,'source-over',()=>{
      ctx.fillStyle='#a3adb9';
      ctx.fillRect(x+face*Math.floor(age/4),y-2-Math.floor(age/3),i===1&&age<10?2:1,1);
    });
  }
}
function adaActivity(tick:number):number {
  const t=tick%236;
  if(t<70||t>=145)return 1;
  if(t<81||t>=134)return 2;
  if(t<94||t>=122)return 3;
  return 4;
}


/** Retained for scene callers. Sprites no longer keep cross-frame visual state. */
export function resetCharacterEffects(_ctx:CanvasRenderingContext2D):void {}

export function drawCharacter(ctx:CanvasRenderingContext2D,x:number,y:number,options:Options):void {
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  const {kind,facing=1,pose='idle',frame=0,reduce=false,near=false}=options;
  const xx=Math.floor(x),yy=Math.floor(y),face:Facing=facing<0?-1:1;
  const safe=Number.isFinite(frame)?Math.floor(frame):0;
  if(kind==='marat'){
    const index=reduce?1:((safe%4)+4)%4;
    const cel=pose==='run'?marat.run[index]:pose==='dash'?marat.dash:
      pose==='rise'||pose==='fall'?marat.air:marat.idle;
    // Input and movement effects are game state; the hero is always one sprite.
    paintCell(ctx,cel,xx,yy,face);
    return;
  }
  const tick=!reduce&&Number.isFinite(options.tick)?Math.max(0,Math.floor(options.tick!)):null;
  const length=ada.run.length,index=reduce?1:((safe%length)+length)%length;
  const breath=tick!==null&&tick%96>=62&&tick%96<91?1:0;
  const shift=tick!==null&&tick%236>=117&&tick%236<208?2:0;
  // A slow street check at the end of the gesture loop. Only the head turns;
  // the coat, planted boots and usual facing stay put.
  const street=tick===null?-1:tick%236;
  const turn=near||(street>=178&&street<195)?4:0;
  const blink=street>=174&&street<178;
  const gesture=pose==='idle'&&tick!==null?adaActivity(tick):0;
  const cel=pose==='run'?ada.run[index]:pose==='rise'?ada.rise:pose==='fall'?ada.fall:
    pose==='dash'?ada.dash:(blink?ada.blink:ada.idle)[breath|shift|turn|(gesture<<3)];
  paintCell(ctx,cel.dabs,xx,yy,face);
  if(tick!==null&&cel.ember){
    vapor(ctx,xx+flip(cel.ember[0],face),yy+cel.ember[1],face,tick,gesture>=3);
    const mouth=ada.idle[breath|shift|turn|(4<<3)].ember!;
    sigh(ctx,xx+flip(mouth[0],face),yy+mouth[1],face,tick%236-107);
  }
}
