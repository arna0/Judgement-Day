/** Retinal exposures of actual cels, in world coordinates. A slide through a right-hand
 * turn therefore leaves the old facing and the old pose behind, even during a camera pan. */
type Pen=CanvasRenderingContext2D;
type Cel={paper:HTMLCanvasElement;pen:Pen;x:number;y:number;at:number;life:number;alpha:number};
export type ActOneExposure={slots:Cel[];write:number;size:number;lastTick:number};
export const createActOneExposure=():ActOneExposure=>({slots:[],write:0,size:0,lastTick:-100});
export function resetActOneExposure(s:ActOneExposure){s.write=s.size=0;s.lastTick=-100}
type GhostFrame={x:number;y:number;cameraX:number;tick:number;chrono:boolean;slide?:boolean;stroke?:'quiet'|'force';reducedMotion?:boolean;
  paint:(scratch:Pen,x:number,y:number)=>void};
const N=6, W=88,H=72,AX=44,AY=54;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
function alloc(c:Pen):Cel|null {
  const doc=c.canvas?.ownerDocument;if(!doc)return null;
  const paper=doc.createElement('canvas');paper.width=W;paper.height=H;
  const pen=paper.getContext('2d');if(!pen)return null;
  pen.imageSmoothingEnabled=false;return {paper,pen,x:0,y:0,at:0,life:0,alpha:0};
}
export function paintActOneGhosts(c:Pen,s:ActOneExposure,f:GhostFrame):void{
  if(f.reducedMotion){if(s.size)resetActOneExposure(s);return}
  if(!Number.isFinite(f.x+f.y+f.cameraX+f.tick))return;
  if(f.tick<s.lastTick)resetActOneExposure(s);
  const recording=f.stroke||f.slide||f.chrono;
  if(!recording&&(!s.size||f.tick-s.lastTick>=22)){if(s.size)resetActOneExposure(s);return}
  const x=Math.round(f.x),y=Math.round(f.y),cam=Math.round(f.cameraX),a=c.globalAlpha;
  const prev=s.size?s.slots[(s.write+N-1)%N]:null;
  // On stationary frames, no accumulation: six identical blue silhouettes would obscure the actor.
  const moved=!prev||Math.abs(prev.x-x)+Math.abs(prev.y-y)>1;
  c.save();c.imageSmoothingEnabled=false;
  try{
    for(let back=s.size;back>0;back--){
      const p=s.slots[(s.write+N-back)%N],age=f.tick-p.at;
      if(age<1||age>=p.life||(p.x===x&&p.y===y))continue;
      c.globalAlpha=a*(1-age/p.life)*p.alpha;
      c.drawImage(p.paper,p.x-cam-AX,p.y-AY);
    }
    if(!recording||!moved||f.tick-s.lastTick<(f.stroke?1:f.chrono?3:2))return;
    const p=s.slots[s.write]??alloc(c);if(!p)return;
    const n=p.pen;n.save();
    try{
      n.clearRect(0,0,W,H);n.imageSmoothingEnabled=false;n.globalAlpha=1;
      n.globalCompositeOperation='source-over';f.paint(n,AX,AY);
      n.globalCompositeOperation='source-in';
      n.fillStyle=f.stroke==='force'?'#ff704d':f.stroke?'#57dfec':s.write%3===0?'#9465fa':'#30e5f1';
      n.fillRect(0,0,W,H);
    }finally{n.restore()}
    p.x=x;p.y=y;p.at=f.tick;s.slots[s.write]=p;
    // Sample each fast lunge cel. Let it dissolve in world space after a cancel.
    p.life=f.stroke?7:f.chrono?22:10;
    p.alpha=f.stroke?.39:f.chrono?.58:.36;
    s.write=(s.write+1)%N;s.size=Math.min(N,s.size+1);s.lastTick=f.tick;
  }finally{c.restore()}
}
type Tracer={x:number;y:number;vx:number;vy:number;reflected?:boolean;thrown?:boolean;chrono:boolean;reducedMotion?:boolean;readable?:boolean};
/** Native run-length raster (no 2D stroke antialiasing, no per-pixel colour allocations). */
export function chronoRaster(c:Pen,ink:string,alpha:number,x0:number,y0:number,x1:number,y1:number,width=1){
  let x=Math.round(x0),y=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
  const dx=Math.abs(x1-x),dy=Math.abs(y1-y),sx=x<x1?1:-1,sy=y<y1?1:-1;
  let err=dx-dy,start=x;
  c.fillStyle=ink;c.globalAlpha=alpha;
  for(;;){
    if(x===x1&&y===y1){c.fillRect(Math.min(start,x),y,Math.abs(start-x)+1,width);break}
    const e=err*2,changeX=e> -dy,changeY=e<dx;
    if(changeY)c.fillRect(Math.min(start,x),y,Math.abs(start-x)+1,width);
    if(changeX){err-=dy;x+=sx}
    if(changeY){err+=dx;y+=sy;start=x}
  }
}
export function paintActOneTracer(c:Pen,o:Tracer):void{
  if(!Number.isFinite(o.x+o.y+o.vx+o.vy)||o.x< -50||o.x>434||o.y< -50||o.y>266)return;
  const a=c.globalAlpha,x=Math.round(o.x),y=Math.round(o.y),v=Math.hypot(o.vx,o.vy);
  const dx=v?o.vx/v:1,dy=v?o.vy/v:0;
  if(o.readable&&!o.thrown){
    const length=Math.round(clamp(18+v*.75,18,24));
    // A continuous warm wake points backwards; transferred rounds have a cool return.
    // Reduced motion retains the exact direction and the white head but drops the soft glow.
    const cold=!!o.reflected,outer=cold?'#346fa1':'#b64135',inner=cold?'#64cfdf':'#ff8151';
    c.save();
    if(!o.reducedMotion){c.globalCompositeOperation='lighter';chronoRaster(c,outer,a*.28,x-dx*length,y-dy*length-1,x,y-1,3);}
    c.globalCompositeOperation='source-over';
    chronoRaster(c,outer,a*.86,x-dx*length,y-dy*length,x,y,2);
    chronoRaster(c,inner,a,x-dx*(length*.77),y-dy*(length*.77),x,y);
    c.fillStyle='#fff9ed';c.globalAlpha=a;c.fillRect(x-2,y-1,4,2);c.restore();return;
  }
  const length=o.chrono?(o.reducedMotion?11:o.thrown?26:clamp(19+v*2,22,39)):(o.thrown?0:5);
  const cold=o.reflected||o.thrown,edge=cold?'#4164a8':'#a04376',mid=cold?'#599dd8':'#f27e9b',tip=cold?'#86fcfa':'#ffc291';
  c.save();
  if(length){
    chronoRaster(c,edge,a*.56,x-dx*length,y-dy*length,x,y,2);
    chronoRaster(c,mid,a*.82,x-dx*length*.73,y-dy*length*.73,x,y);
    chronoRaster(c,tip,a,x-dx*length*.30,y-dy*length*.30,x,y);
  }
  if(!o.thrown){
    c.fillStyle=o.chrono?'#fff6d7':tip;c.globalAlpha=a;
    c.fillRect(x-1,y-1,3,2);
    if(o.chrono&&!o.reducedMotion){c.fillStyle=mid;c.globalAlpha=a*.68;c.fillRect(x,y-2,1,4)}
  }
  c.restore();
}
