/** The three utility uniforms share a cut, but read by profile instead of color alone.
 * All joints connect to the same foot-anchored, integer pixel drawing. */
import {DEEP_COMBAT_TUNING as T} from './types/contracts.ts';
import type {CombatGuard} from './act-one-combat.ts';
import {line,poly,rect as r,type Pen,type Point} from './act-one-ink.ts';

const ink='#10121d',crease='#222738',steel='#687782',amber='#edb764';
const palettes={
 guard:{shell:'#44535a',lift:'#63737a',back:'#2a3745',edge:'#9aa5a1',skin:'#906a57',hi:'#c59a7f',mark:'#db9e50'},
 marksman:{shell:'#374a63',lift:'#586c88',back:'#283246',edge:'#96a8bd',skin:'#846664',hi:'#ba9382',mark:'#dd6575'},
 warden:{shell:'#47515c',lift:'#697880',back:'#2d3542',edge:'#a9b8b7',skin:'#987d70',hi:'#c0a398',mark:'#d9b981'},
};
type Uniform=typeof palettes.guard;
function seg(c:Pen,col:string,a:Point,b:Point,n:number){for(let i=0;i<n;i++)line(c,col,a[0]+i,a[1],b[0]+i,b[1])}
function leg(c:Pen,h:Point,k:Point,f:Point,p:Uniform,back:boolean){
 seg(c,ink,[h[0]-2,h[1]],[k[0]-2,k[1]],5);seg(c,ink,[k[0]-2,k[1]],[f[0]-2,f[1]-1],5);
 seg(c,back?p.back:p.shell,[h[0]-1,h[1]],[k[0]-1,k[1]],3);seg(c,back?'#343a49':'#555861',[k[0]-1,k[1]],[f[0]-1,f[1]-2],2);
 if(!back){r(c,p.lift,k[0],k[1],2,1);r(c,p.edge,f[0],f[1]-2,2,1)}
 r(c,ink,f[0]-2,f[1]-1,7,2);r(c,back?'#303541':'#454854',f[0]+1,f[1]-2,3,2);
}
function arm(c:Pen,s:Point,e:Point,h:Point,p:Uniform,back=false){
 seg(c,ink,[s[0]-2,s[1]],[e[0]-2,e[1]],5);seg(c,ink,[e[0]-1,e[1]],[h[0]-1,h[1]],4);
 seg(c,back?p.back:p.shell,[s[0]-1,s[1]],[e[0]-1,e[1]],3);seg(c,back?'#364357':p.lift,e,h,2);
 r(c,p.back,e[0],e[1]-1,2,2);r(c,back?'#584b50':p.skin,h[0],h[1],2,2);
}
function head(c:Pen,x:number,y:number,p:Uniform,key:CombatGuard['kind']){
 r(c,ink,x-1,y+5,6,4);r(c,p.skin,x+1,y+6,3,3);
 poly(c,ink,[[x-4,y-3],[x+2,y-5],[x+5,y-2],[x+5,y+2],[x+7,y+3],[x+6,y+5],[x+4,y+5],[x+4,y+7],[x,y+7],[x-4,y+4]]);
 poly(c,p.skin,[[x-2,y-1],[x+4,y-1],[x+4,y+2],[x+6,y+3],[x+4,y+4],[x+3,y+6],[x,y+6],[x-2,y+3]]);
 r(c,p.hi,x+2,y+3,3,1);r(c,'#554554',x+1,y+5,3,1);
 if(key==='marksman'){
  poly(c,p.back,[[x-5,y-2],[x-3,y-5],[x+2,y-5],[x+5,y-2],[x+7,y-1],[x+6,y],[x-4,y]]);
  line(c,p.edge,x-3,y-4,x+2,y-4);r(c,ink,x-4,y,2,4);r(c,steel,x-4,y+1,2,2);
  r(c,'#63394c',x+1,y,5,2);r(c,'#ffa49f',x+4,y,2,1);r(c,p.edge,x-1,y,2,1);
 }else if(key==='guard'){
  poly(c,p.back,[[x-5,y-2],[x-2,y-5],[x+2,y-5],[x+5,y-2],[x+4,y],[x-4,y+1]]);
  r(c,p.lift,x-2,y-4,4,2);r(c,p.mark,x+1,y-2,3,1);r(c,ink,x+2,y+1,3,1);r(c,'#75624f',x-3,y+2,2,2);
 }else{
  poly(c,ink,[[x-6,y],[x-4,y-4],[x+1,y-5],[x+5,y-3],[x+6,y-1],[x+6,y+2],[x+1,y+2],[x-2,y+4],[x-5,y+3]]);
  poly(c,p.lift,[[x-5,y],[x-3,y-3],[x+1,y-4],[x+5,y-2],[x+5,y],[x,y],[x-2,y+2]]);
  r(c,p.edge,x-2,y-3,4,1);r(c,'#dbbb83',x+2,y+1,4,1);r(c,p.back,x-3,y+3,3,3);
 }
}
function coat(c:Pen,p:Uniform,key:CombatGuard['kind'],sx:number,sy:number){
 const rear=key==='warden'?-8:-6,front=key==='warden'?7:5;
 c.save();c.translate(sx,sy);
 poly(c,ink,[[rear-2,0],[rear+1,-3],[0,-5],[front-1,-4],[front+2,-1],[front+2,4],[front,8],[front+1,11],[rear+1,12],[rear+1,8],[rear-2,6]]);
 poly(c,p.shell,[[rear-1,0],[rear+2,-2],[0,-3],[front-1,-3],[front+1,0],[front,5],[front-1,8],[front,10],[rear+2,10],[rear+1,6]]);
 poly(c,p.back,[[rear,0],[rear+3,-1],[-1,2],[-2,8],[rear+2,10]]);
 r(c,p.lift,rear+2,-1,4,2);r(c,p.edge,rear+2,-1,3,1);r(c,crease,0,-3,front+1,3);r(c,p.edge,2,-3,3,1);
 r(c,ink,rear+2,8,front-rear-2,2);r(c,'#8c8070',2,8,2,1);
 if(key==='warden'){r(c,p.lift,-3,1,8,3);r(c,p.back,-2,4,7,2);r(c,p.edge,-2,1,5,1);r(c,p.mark,-6,3,2,4);r(c,ink,-6,4,2,1)}
 else if(key==='marksman'){line(c,p.lift,-4,-1,4,7);r(c,p.mark,2,3,2,1)}
 else{r(c,'#7d7360',-4,3,4,3);r(c,p.mark,-4,3,4,1);r(c,p.back,-1,7,4,1)}
 c.restore();
}
function down(c:Pen,g:CombatGuard,p:Uniform,x:number,y:number,temporary:boolean){
 c.save();c.translate(x,y);c.scale(g.facing,1);
 poly(c,ink,[[-14,0],[-13,-3],[-6,-4],[-2,-6],[5,-5],[9,-7],[14,-6],[15,-2],[12,0]]);
 r(c,p.back,-12,-3,8,2);r(c,p.shell,-4,-4,10,3);r(c,p.lift,0,-5,4,2);r(c,p.skin,10,-4,4,2);r(c,steel,8,-6,5,2);r(c,p.mark,-2,-3,2,1);
 if(g.kind==='warden'){r(c,ink,-12,-2,15,2);r(c,p.edge,-11,-3,13,1)}
 if(temporary){r(c,'#69c6d4',2,-8,2,1);r(c,'#b1ece7',5,-9,1,1)}
 c.restore();
}
// Same uniform, cap, face and shield. Only the joint poses change. The quarter
// turn is integer-orthogonal, so the native pixel silhouette stays razor sharp.
function airborne(c:Pen,g:CombatGuard,p:Uniform,x:number,y:number,reduced:boolean){
 const b=g.body!,roll=b.vx<0?-g.facing:g.facing,turn=b.age>=4||reduced;
 c.save();c.translate(x,y-(turn?8:2));c.scale(g.facing,1);
 if(turn){c.transform(0,roll,-roll,0,0,0);c.translate(0,15);}
 const lean=turn?0:roll*3,gy=g.kind==='warden'?-22:-21;
 leg(c,[1,-13],[7,-10],[4,-5],p,true);leg(c,[-2,-13],[-8,-9],[-7,-2],p,false);
 arm(c,[lean+2,gy],[lean+7,gy+3],[lean+6,gy-2],p,true);
 coat(c,p,g.kind,lean,gy);head(c,lean,gy-(g.kind==='warden'?9:8),p,g.kind);
 arm(c,[lean-3,gy],[lean-8,gy+4],[lean-5,gy+8],p);
 if(g.kind==='warden'){
  const sx=lean-8,sy=gy+4;
  poly(c,ink,[[sx-2,sy+1],[sx+1,sy-1],[sx+6,sy],[sx+7,sy+4],[sx+6,sy+17],[sx+3,sy+20],[sx-2,sy+18]]);
  r(c,p.back,sx-1,sy+2,7,15);r(c,p.lift,sx+2,sy+1,3,16);r(c,p.edge,sx+5,sy+3,1,13);r(c,p.mark,sx+1,sy+4,4,1);
 }
 c.restore();
}
export function paintGuard(c:Pen,g:CombatGuard,camera:number,worldTick:number,reduced:boolean){
 const x=Math.round(g.x-camera),y=Math.round(g.y),p=palettes[g.kind],dir=g.facing;
 const heavy=g.kind==='warden',baton=g.kind==='guard',warning=g.mode==='windup'&&!(g.stunTicks>0);
 // Tell beams remain visible when their emitter is just offscreen. They mark locked aim.
 if(warning&&!baton&&g.timer<=T.rangedTellFrames){
  const sx=x+dir*10,sy=y-(heavy?24:19),ex=g.targetX-camera,ey=g.targetY;
  const steps=Math.max(1,Math.ceil(Math.hypot(ex-sx,ey-sy)/2));c.save();c.globalAlpha=heavy?.63:.88;
  for(let i=0;i<=steps;i++){if((i+1)%3===0)continue;const u=i/steps,xx=Math.round(sx+(ex-sx)*u);if(xx>=0&&xx<384)r(c,heavy?'#e9887b':'#fd566a',xx,sy+(ey-sy)*u,i%6===0?2:1,1)}
  if(g.timer>T.rangedTellFrames-4){r(c,'#fe7479',sx-3,sy,7,1);r(c,'#f97677',sx,sy-2,1,5);}
  r(c,'#fff6e1',sx-1,sy-1,3,2);r(c,'#fc7f87',ex-2,ey,5,1);r(c,'#fc7f87',ex,ey-2,1,5);c.restore();
 }
 if(x< -29||x>414)return;
 if(g.body?.state==='airborne'){airborne(c,g,p,x,y,reduced);return;}
 if(g.mode==='down'||g.stunTicks>0||g.body?.state==='sliding'||g.body?.state==='prone'){down(c,g,p,x,y,g.mode!=='down');return}
 const moving=g.walking===true||(g.mode==='patrol'&&g.timer<=0)||(g.mode==='investigate'&&g.lookDelay<=0&&Math.abs(g.lastX-g.x)>12)||(g.mode==='alert'&&baton&&Math.abs(g.lastX-g.x)>16);
 const t=reduced?0:Math.floor(g.poseTime/(g.mode==='alert'?4:8))%6;
 const stride=moving?[-2,-1,1,2,1,-1][t]:0,lift=moving&&!reduced&&(t===1||t===4)?1:0;
 const gy=(heavy?-22:-21)+(moving&&(t===2||t===5)?1:0),lean=warning&&baton?2:0;
 c.save();c.translate(x,y);c.scale(dir,1);r(c,'#19212b',-9,0,18,1);
 if(g.mode==='patrol'||g.mode==='investigate'){
  const range=heavy?105:baton?62:85;c.save();c.globalAlpha=g.mode==='investigate'?.12:.045;
  poly(c,g.mode==='investigate'?amber:'#a4c6cd',[[6,gy-6],[range,gy-15],[range,-3]]);c.restore();
 }
 leg(c,[2,-13],[4-stride,-7],[5-stride,-1-(stride>0?lift:0)],p,true);
 leg(c,[-2,-13],[-5+stride,-7],[-5+stride,-1-(stride<0?lift:0)],p,false);
 arm(c,[2+lean,gy],[5+lean,gy+4],[2+lean,gy+7],p,true);
 coat(c,p,g.kind,lean,gy);head(c,lean+1,gy-(heavy?9:8),p,g.kind);
 if(heavy){
  const lowered=g.shieldOpenTicks>0||g.mode==='recovery'&&!g.plateSpent;
  arm(c,[-3,gy],[2,gy+3],[7,gy+1],p);r(c,ink,4,gy-2,12,4);r(c,steel,6,gy-1,10,1);
  const sx=lowered?6:8,sy=lowered?gy+5:gy-5;
  poly(c,ink,[[sx-2,sy+2],[sx+1,sy-1],[sx+6,sy],[sx+7,sy+4],[sx+6,sy+18],[sx+3,sy+22],[sx-2,sy+19]]);
  poly(c,p.back,[[sx-1,sy+3],[sx+2,sy],[sx+5,sy+1],[sx+6,sy+5],[sx+5,sy+17],[sx+3,sy+20],[sx-1,sy+18]]);
  r(c,p.lift,sx+2,sy+1,3,17);r(c,p.edge,sx+5,sy+3,1,14);r(c,ink,sx,sy+4,6,3);r(c,p.mark,sx+1,sy+4,4,1);
  r(c,'#b89971',sx+1,sy+14,2,3);r(c,p.back,sx,sy+16,5,1);r(c,'#eeb877',-8,gy+2,2,3);
 }else if(baton){
  const hx=warning?1:3,hy=warning?gy-7:gy+7,tx=warning?-5:10,ty=warning?gy-13:gy+12;
  arm(c,[-4+lean,gy],[warning?-4:-5,gy+3],[hx,hy],p);
  seg(c,ink,[hx-1,hy],[tx-1,ty],3);line(c,warning?'#ffd889':'#88968d',hx,hy,tx,ty);r(c,warning?'#ffeab8':p.mark,tx-1,ty-1,3,2);
  if(warning){line(c,amber,tx-5,ty-1,tx-3,ty-1);r(c,'#fce3a8',tx,ty-4,1,2)}
 }else{
  const up=warning||g.mode==='alert'||g.mode==='recovery',hx=up?7:5,hy=up?gy+2:gy+7;
  arm(c,[-4,gy],[-2,gy+6],[hx,hy],p);poly(c,ink,[[hx-1,hy-2],[hx+7,hy-2],[hx+8,hy-1],[hx+7,hy+1],[hx+2,hy+1],[hx+1,hy+4],[hx-1,hy+3]]);
  r(c,steel,hx,hy-2,7,1);r(c,warning?'#fff3dd':p.mark,hx+6,hy-1,2,1);
 }
 if(g.mode==='investigate'){const k=reduced?0:Math.floor(worldTick/24)%2;r(c,'#dec18c',-2,-40-k,3,1);r(c,'#dec18c',0,-39-k,1,1);r(c,'#dec18c',-1,-37-k,1,1)}
 else if(warning||g.mode==='alert'){
  const bob=reduced?0:Math.floor(worldTick/10)%2,col=warning?'#ff5c6c':'#f4be6a';
  r(c,'#0d101c',-2,-43-bob,4,7);r(c,col,-1,-42-bob,2,3);r(c,col,-1,-38-bob,2,1);
 }
 c.restore();
}
