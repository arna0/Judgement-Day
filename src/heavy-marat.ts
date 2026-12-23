// Original, integer-pixel hero atlas. Every frame uses the same foot origin.
import type {CombatWeaponKind} from './types/contracts.ts';
import {weaponMuzzle} from './act-one-arsenal.ts';
import {maratSprite} from './marat-sprites.ts';
import {airCels,creepCels,k,l,type Rig,type P,type Limb} from './act-one-poses.ts';
export type DeepPoseStyle='base'|'start'|'creep'|'wall-slide'|'wall-jump'|'slide-jump'|'cqc'|'parry'|'takedown'|'guard'|'guard-step'|'low-guard';
export type HeavyPose='idle'|'walk'|'run'|'brake'|'anticipation'|'rise'|'apex'|'fall'|'land'|'dash'|'windup'|'strike'|'recover';
type Args={pose:HeavyPose;frame:number;age:number;facing:number;chip:string;armed:boolean;reduce:boolean;aimX?:number;aimY?:number;airborne?:boolean;deep?:boolean;style?:DeepPoseStyle;weapon?:CombatWeaponKind|null;combo?:number;recoil?:number;crouched?:boolean};
type Span={x:number;y:number;w:number;c:string};
type Contact='heel'|'flat'|'toe';

const INK='#141922', SHADE='#252938', VEST='#42484a', CLOTH_RIM='#666d6a', CLOTH_PATCH='#515756';
const BRASS='#b09d7f', TROUSER='#604b4a', TROUSER_SHADE='#443839', TROUSER_RIM='#7d625c';
const ALLOY='#7f8788', ALLOY_RIM='#a2a7a3', JOINT='#30363c', WIRE='#865153';
const NATURAL='#aa7e68', NATURAL_DARK='#865b52', NATURAL_LIT='#c39778';
const FACE='#bf8d75', LIT='#deb097', JAW='#805e5b', EYE='#83c8c4';
const COLD='#88dbe5', LIGHT='#d4f8ed';

const poses:Record<HeavyPose,Rig[]>={
  idle:[
    k([0,-18],[0,-33],[l(-5,-9,-6,-2),l(4,-10,5,-2)],[l(6,-24,6,-18),l(-5,-24,-3,-19)]),
    k([0,-18],[0,-34],[l(-5,-9,-6,-2),l(4,-10,5,-2)],[l(6,-25,6,-19),l(-6,-25,-3,-20)]),
    k([0,-18],[0,-33],[l(-5,-9,-6,-2),l(4,-10,5,-2)],[l(6,-23,6,-17),l(-5,-23,-1,-18)]),
    k([0,-18],[0,-33],[l(-5,-9,-6,-2),l(4,-10,5,-2)],[l(6,-23,6,-17),l(-3,-23,1,-37)]),
  ],
  walk:[
    k([0,-18],[0,-33],[l(-5,-9,-7,-2),l(5,-9,8,-2)],[l(5,-24,6,-20),l(-5,-24,-4,-18)]),
    k([0,-17],[1,-31],[l(-4,-9,-4,-5),l(2,-8,3,-2)],[l(4,-22,3,-17),l(-4,-22,-2,-16)]),
    k([0,-18],[0,-33],[l(3,-12,1,-6),l(-2,-9,-5,-2)],[l(2,-24,0,-19),l(-2,-24,2,-19)]),
    k([0,-18],[0,-33],[l(5,-9,8,-2),l(-5,-9,-7,-2)],[l(1,-24,-1,-18),l(-1,-24,4,-20)]),
    k([0,-17],[1,-31],[l(2,-8,3,-2),l(-4,-9,-4,-5)],[l(3,-22,2,-17),l(-2,-22,2,-16)]),
    k([0,-18],[0,-33],[l(-2,-9,-5,-2),l(3,-12,1,-6)],[l(4,-24,5,-19),l(-4,-24,-2,-18)]),
  ],
  run:[
    // Hold, load, pass, drive: cadence comes from the knees, boots and
    // opposing arms. The shoulders stay stacked over the pelvis.
    k([0,-18],[1,-33],[l(-8,-9,-12,-3),l(6,-10,10,-2)],[l(5,-24,7,-22),l(-5,-23,-5,-18)]),
    k([-1,-17],[0,-31],[l(-6,-11,-8,-8),l(4,-8,5,-2)],[l(4,-23,5,-19),l(-4,-21,-2,-16)]),
    k([0,-18],[1,-33],[l(2,-13,-2,-7),l(0,-10,-1,-2)],[l(1,-24,-1,-19),l(-2,-24,3,-21)]),
    k([0,-19],[2,-34],[l(9,-13,5,-7),l(-7,-10,-11,-2)],[l(-1,-25,-3,-20),l(2,-25,7,-24)]),
    k([0,-18],[1,-33],[l(6,-10,10,-2),l(-8,-9,-12,-3)],[l(-1,-24,-4,-19),l(2,-24,7,-22)]),
    k([-1,-17],[0,-31],[l(4,-9,5,-2),l(-7,-10,-8,-8)],[l(1,-22,-1,-17),l(2,-23,5,-18)]),
    k([0,-18],[1,-33],[l(0,-10,-1,-2),l(3,-13,-2,-7)],[l(4,-24,6,-22),l(-4,-23,-2,-18)]),
    k([0,-19],[2,-34],[l(-7,-10,-11,-2),l(9,-13,5,-7)],[l(6,-25,9,-24),l(-4,-24,-3,-19)]),
  ],
  brake:[
    k([0,-17],[-1,-31],[l(-6,-8,-8,-2),l(6,-8,11,-2)],[l(6,-22,7,-18),l(-4,-22,-2,-17)]),
    k([0,-18],[0,-32],[l(-5,-9,-7,-2),l(5,-9,8,-2)],[l(5,-23,6,-18),l(-4,-23,-1,-18)]),
  ],
  anticipation:[
    k([-1,-17],[0,-32],[l(-5,-8,-6,-2),l(4,-9,5,-2)],[l(6,-23,6,-18),l(-5,-23,-3,-18)]),
    k([-2,-16],[1,-30],[l(-6,-7,-6,-2),l(6,-8,5,-2)],[l(6,-22,6,-18),l(-4,-22,0,-18)]),
  ],
  rise:[
    k([-1,-20],[4,-34],[l(-8,-11,-9,-2),l(7,-14,4,-7)],[l(-4,-26,-5,-25),l(5,-26,9,-27)]),
    k([-1,-21],[5,-35],[l(-9,-12,-8,-2),l(8,-14,5,-8)],[l(-4,-26,-6,-25),l(6,-27,10,-28)]),
  ],
  apex:[
    k([-1,-21],[4,-35],[l(-6,-14,-5,-4),l(7,-13,7,-2)],[l(-4,-26,-6,-25),l(5,-26,10,-26)]),
    k([0,-20],[4,-34],[l(-4,-13,-3,-5),l(7,-12,8,-2)],[l(-6,-25,-7,-24),l(5,-25,10,-24)]),
  ],
  fall:[
    k([0,-20],[3,-34],[l(-7,-11,-6,-4),l(6,-11,7,-2)],[l(-6,-27,-9,-25),l(6,-25,10,-23)]),
    k([-1,-19],[2,-33],[l(-6,-10,-7,-2),l(5,-10,6,-3)],[l(-5,-25,-7,-23),l(6,-24,8,-21)]),
  ],
  land:[
    k([-3,-14],[1,-28],[l(-7,-7,-9,-2),l(5,-8,9,-2)],[l(6,-21,7,-17),l(-4,-22,0,-17)]),
    k([-2,-16],[2,-30],[l(-6,-8,-8,-2),l(5,-8,7,-2)],[l(6,-23,7,-18),l(-3,-23,1,-18)]),
  ],
  dash:[
    k([-6,-15],[10,-27],[l(-13,-9,-15,-3),l(4,-8,8,-2)],[l(8,-21,7,-18),l(7,-22,13,-23)]),
    k([-7,-14],[11,-27],[l(-13,-8,-15,-2),l(5,-8,9,-3)],[l(9,-21,8,-18),l(8,-22,14,-23)]),
  ],
  windup:[
    k([-3,-18],[0,-32],[l(-6,-9,-8,-2),l(5,-10,8,-2)],[l(5,-24,8,-22),l(-5,-26,-7,-32)],[-13,-50]),
    k([-4,-17],[-1,-31],[l(-7,-9,-10,-2),l(5,-8,9,-2)],[l(5,-23,8,-21),l(-6,-25,-11,-29)],[-27,-44]),
    k([-4,-16],[0,-30],[l(-7,-8,-10,-2),l(6,-7,10,-2)],[l(6,-22,9,-20),l(-5,-22,-10,-24)],[-33,-33]),
  ],
  strike:[
    k([-4,-16],[6,-29],[l(-8,-8,-11,-2),l(7,-8,11,-2)],[l(4,-21,4,-18),l(10,-26,15,-34)],[31,-48]),
    k([-3,-17],[8,-31],[l(-8,-9,-11,-2),l(8,-8,13,-2)],[l(4,-23,4,-19),l(11,-25,19,-26)],[56,-28]),
    k([-2,-16],[7,-30],[l(-7,-8,-10,-2),l(7,-8,12,-2)],[l(4,-22,4,-18),l(10,-23,17,-18)],[46,-8]),
  ],
  recover:[
    k([-3,-17],[5,-31],[l(-6,-8,-9,-2),l(7,-8,10,-2)],[l(5,-23,6,-18),l(8,-24,12,-20)],[33,-10]),
    k([-1,-18],[3,-33],[l(-5,-9,-7,-2),l(5,-10,7,-2)],[l(6,-24,5,-19),l(5,-26,8,-27)],[24,-24]),
  ],
};
const head=[
  '...oooo...',
  '..ohhhHo..',
  '.ohhhhhso.',
  '.ohSLdSSo.',
  '.ohSeiSSo.',
  '.oHsSLSLoo',
  '..ossSSsoo',
  '...osdso..',
  '....ooo...',
  '.....o....',
];

const X0=-79,Y0=-75,W=159,H=75;
class Raster {
  private data:string[];
  private rows:number;
  mirrorAround:number|null=null;
  constructor(extra=0){this.rows=H+extra;this.data=Array<string>(W*this.rows).fill('');}
  p(x:number,y:number,c:string) {
    if(this.mirrorAround!==null)x=2*this.mirrorAround-x;
    if(x>=X0&&x<X0+W&&y>=Y0&&y<Y0+this.rows)this.data[(y-Y0)*W+x-X0]=c;
  }
  r(x:number,y:number,w:number,h:number,c:string) {
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)this.p(i,j,c);
  }
  poly(c:string,points:readonly P[]) {
    const lo=Math.floor(Math.min(...points.map(p=>p[1]))),hi=Math.ceil(Math.max(...points.map(p=>p[1])));
    for(let y=lo;y<hi;y++){
      const cross:number[]=[];
      for(let i=0;i<points.length;i++){
        const [x1,y1]=points[i],[x2,y2]=points[(i+1)%points.length],py=y+.5;
        if(y1<=py&&py<y2||y2<=py&&py<y1)cross.push(x1+(x2-x1)*(py-y1)/(y2-y1));
      }
      cross.sort((a,b)=>a-b);
      for(let i=1;i<cross.length;i+=2){
        const x=Math.ceil(cross[i-1]-.5),end=Math.ceil(cross[i]-.5);
        if(end>x)this.r(x,y,end-x,1,c);
      }
    }
  }
  line(a:P,b:P,fat:number,c:string) {
    const [ax,ay]=a,[bx,by]=b,dx=bx-ax,dy=by-ay,ds=dx*dx+dy*dy||1;
    for(let y=Math.floor(Math.min(ay,by)-fat);y<=Math.ceil(Math.max(ay,by)+fat);y++){
      for(let x=Math.floor(Math.min(ax,bx)-fat);x<=Math.ceil(Math.max(ax,bx)+fat);x++){
        const n=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/ds));
        if((x-ax-dx*n)**2+(y-ay-dy*n)**2<=fat*fat)this.p(x,y,c);
      }
    }
  }
  icon(rows:string[],x:number,y:number,inks:Record<string,string>) {
    for(const [j,row] of rows.entries())for(const [i,ch] of [...row].entries())
      if(inks[ch])this.p(x+i,y+j,inks[ch]);
  }
  spans():Span[] {
    const out:Span[]=[];
    for(let y=0;y<this.rows;y++)for(let x=0;x<W;){
      const c=this.data[y*W+x],i=x++;
      while(x<W&&this.data[y*W+x]===c)x++;
      if(c)out.push({x:X0+i,y:Y0+y,w:x-i,c});
    }
    return out;
  }
}
const rigPoint=([x,y]:P):P=>[Math.round(x*.82),Math.round(y*.77)];
const rigLimb=([a,b]:Limb):Limb=>[rigPoint(a),rigPoint(b)];
function compact(r:Rig):Rig {
 return {hip:rigPoint(r.hip),shoulder:rigPoint(r.shoulder),legs:[rigLimb(r.legs[0]),rigLimb(r.legs[1])],
  arms:[rigLimb(r.arms[0]),rigLimb(r.arms[1])],arc:r.arc&&rigPoint(r.arc)};
}
function boot(p:Raster,[x,y]:P,knee:P,near:boolean,contact:Contact) {
 const tuck=knee[0]>x+4&&y<-2, toe=tuck?3:4;
 const sole=near?'#76665b':'#51494a';
 if(contact==='heel'&&y===-2){
  p.poly(INK,[[x-2,y-5],[x+2,y-5],[x+2,y-2],[x+toe,y-1],
    [x+toe,y+1],[x+1,y+2],[x-3,y+2],[x-3,y]]);
  p.r(x+2,y,2,1,sole);p.r(x-2,y+1,3,1,sole);
 }else if(contact==='toe'&&y===-2){
  p.poly(INK,[[x-2,y-5],[x+2,y-5],[x+2,y-2],[x+toe,y-1],
    [x+toe,y+2],[x+1,y+2],[x-3,y+1],[x-3,y-1]]);
  p.r(x-2,y,3,1,sole);p.r(x+1,y+1,2,1,sole);
 }else{
  p.poly(INK,[[x-2,y-5],[x+2,y-5],[x+2,y-2],[x+toe,y-1],[x+toe,y+2],[x-3,y+2],[x-3,y]]);
  p.r(x-2,y,2+toe,1,sole);
 }
 p.r(x-1,y-4,3,1,near?'#81736b':'#625759');
 p.r(x-1,y-3,2,2,near?'#514846':'#373438');
 if(near)p.p(x+toe-1,y-1,'#958273');
}
function leg(p:Raster,hip:P,[q,a]:Limb,near:boolean,contact:Contact) {
 p.line(hip,q,2.55,INK);p.line(q,a,2.05,INK);
 p.line(hip,q,1.78,near?TROUSER:TROUSER_SHADE);p.line(q,a,1.22,near?'#68544f':'#4d4140');
 if(near){
  const [x,y]=q;
  p.r(x-1,y-1,3,2,'#5b4645');
  p.r(x-1,y-1,2,1,TROUSER_RIM);
  p.p(x+1,y,'#6d564d');
 }
 boot(p,a,q,near,contact);
}
function arm(p:Raster,s:P,[el,w]:Limb,near:boolean,metal:boolean) {
 p.line(s,el,2.3,INK);p.line(el,w,1.88,INK);
 p.line(s,el,1.52,metal?ALLOY:near?NATURAL:NATURAL_DARK);
 p.line(el,w,1.12,metal?ALLOY:near?NATURAL_DARK:NATURAL);
 if(metal){
  const edge=near?-1:1;
  p.line([s[0]+edge,s[1]+1],[el[0]+edge,el[1]-1],.45,ALLOY_RIM);
  p.r(el[0]-1,el[1],3,1,JOINT);p.p(el[0]+edge,el[1]+1,WIRE);
  p.line([el[0]+edge,el[1]+1],[w[0]+edge,w[1]-1],.43,ALLOY_RIM);
  if(near)p.p(w[0]-1,w[1]-2,'#b2b4a9');
 }else{
  p.line([s[0]+1,s[1]+1],[el[0]+1,el[1]-1],.55,near?NATURAL_LIT:NATURAL);
  p.p(el[0]+1,el[1],NATURAL);p.p(w[0]+1,w[1]-1,NATURAL);
  p.r(w[0]-1,w[1]-1,2,1,'#62564e');
 }
 p.r(w[0]-1,w[1],3,2,INK);
 p.r(w[0]-1,w[1],2,1,metal?'#656e70':NATURAL_DARK);
 p.p(w[0]+1,w[1],metal?ALLOY_RIM:NATURAL);
}
function torso(p:Raster,r:Rig) {
 const [sx,sy]=r.shoulder,[hx,hy]=r.hip;
 p.poly(INK,[[sx-5,sy-3],[sx-3,sy-4],[sx+3,sy-4],[sx+6,sy-3],[sx+6,sy+1],
  [sx+5,sy+4],[hx+4,hy-3],[hx+5,hy+1],[hx+2,hy+2],[hx-4,hy+2],[hx-5,hy],
  [hx-4,hy-3],[sx-5,sy+3],[sx-6,sy]]);
 p.poly(VEST,[[sx-4,sy-3],[sx-3,sy-3],[sx+3,sy-3],[sx+5,sy-1],
  [sx+4,sy+4],[hx+3,hy-3],[hx+4,hy],[hx-4,hy+1],[hx-4,hy-1],[sx-4,sy+3]]);
 p.poly(CLOTH_PATCH,[[sx-4,sy],[sx-2,sy-2],[hx-1,hy-4],[hx-2,hy-1],[hx-3,hy],[sx-3,sy+3]]);
 p.poly(NATURAL_DARK,[[sx-1,sy-3],[sx+3,sy-3],[sx+2,sy+1],[sx+1,sy+3],[sx,sy+1]]);
 p.line([sx-4,sy-2],[sx-4,sy+2],.44,CLOTH_RIM);
 p.line([sx+4,sy-1],[hx+2,hy-4],.45,'#34393d');
 p.line([sx,sy],[hx+1,hy-4],.4,'#78746c');
 p.p(hx+1,hy-4,'#c2b59d');p.p(hx+2,hy-3,'#948b77');
 p.r(hx-3,hy-4,2,1,'#666253');p.p(hx-3,hy-3,'#8d826e');
 p.r(hx-4,hy,8,1,'#2d2c31');p.p(hx-3,hy+1,'#59605a');
}
function face(p:Raster,x:number,y:number) {
 p.poly(INK,[[x-5,y-4],[x+3,y-4],[x+5,y-1],[x+1,y+1],[x-4,y]]);
 p.poly('#62645e',[[x-4,y-3],[x+3,y-3],[x+3,y-1],[x,y],[x-3,y-1]]);
 p.icon(head,x-4,y-10,{
  o:INK,h:'#404043',H:'#757477',s:JAW,S:FACE,L:LIT,d:'#71524d',e:'#405869',i:EYE,
 });
 p.p(x-2,y-3,'#6d6a65');p.p(x+2,y-2,'#99776e');
}
function field(p:Raster,base:P,tip:P,hot:boolean,force:boolean) {
  // Abstract solid light, drawn as a tapered polygon and a local edge only.
  const [x,y]=base,[u,v]=tip,dx=u-x,dy=v-y,d=Math.max(1,Math.hypot(dx,dy)),nx=-dy/d,ny=dx/d;
  const m:P=[x+dx*.68,y+dy*.68];
  p.poly(force?(hot?'#593036':'#3e313d'):(hot?'#29364f':'#283545'),[
    [x-nx*3,y-ny*3],[m[0]-nx*3,m[1]-ny*3],[u,v],
    [m[0]+nx*3,m[1]+ny*3],[x+nx*3,y+ny*3],
  ]);
  p.poly(force?(hot?'#d56d4a':'#87594b'):(hot?'#4c9aba':'#587787'),[
    [x-nx*1.7,y-ny*1.7],[m[0]-nx*1.9,m[1]-ny*1.9],[u,v],
    [m[0]+nx*1.7,m[1]+ny*1.7],[x+nx*1.7,y+ny*1.7],
  ]);
  p.line(base,[u-dx/d,v-dy/d],hot?.86:.49,force?(hot?'#ffd5a1':'#c58a66'):(hot?LIGHT:'#aad7d5'));
  if(hot)p.p(Math.round(m[0]+nx*3),Math.round(m[1]+ny*3),force?'#f98d57':COLD);
}
function stepContacts(pose:HeavyPose,index:number,sprinting=false):readonly [Contact,Contact] {
  if(sprinting){
    const phase=index%8,plant=phase===0?'heel':phase>=5?'toe':'flat';
    return index<8?['flat',plant]:[plant,'flat'];
  }
  if(pose==='walk'||pose==='run'){
    const half=pose==='walk'?3:4,phase=index%half;
    const plant:Contact=phase===0?'heel':phase===half-1?'toe':'flat';
    return index<half?['flat',plant]:[plant,'flat'];
  }
  return ['flat',(pose==='brake'||pose==='land')&&index===0?'heel':'flat'];
}
// A loose corner of the field vest lifts a beat after each heel strike.
function vestHem(p:Raster,[hx,hy]:P,index:number){
 const lift=[1,2,3,3,2,1,0,0][index%8];
 p.poly(INK,[[hx,hy-5],[hx-6,hy-3],[hx-12,hy-2-lift],[hx-10,hy+2-lift],[hx,hy+2]]);
 p.poly(VEST,[[hx,hy-4],[hx-5,hy-2],[hx-10,hy-1-lift],[hx-9,hy-lift],[hx,hy+1]]);
 p.line([hx-9,hy-lift],[hx-5,hy],.5,CLOTH_RIM);
 p.p(hx-8,hy-1-lift,BRASS);
}
function craft(source:Rig,pose:HeavyPose,index:number,armed:boolean,force:boolean,left:boolean,direction:number,airReach:boolean,leadArm:boolean,groundGait=false):Span[] {
  const p=new Raster(airReach?36:0),r=compact(source),[sx,sy]=r.shoulder,[hx,hy]=r.hip;
  const hot=pose==='strike'||pose==='windup',activated=armed&&r.arc!==undefined;
  let rightArm:Limb=armed&&!activated?l(sx+1,sy+6,sx+4,sy+1):r.arms[1];
  // The shoulder stays connected to exactly the same torso. Aim rotates the wielding
  // arm and blade around that shoulder, never Marat's head, hips, or planted boots.
  if(activated&&direction>0){
    const rad=direction*Math.PI/8,d=Math.cos(rad),n=Math.sin(rad),ox=sx+(left?4:-5),oy=sy+1;
    const turn=([x,y]:P):P=>[Math.round(ox+d*(x-ox)-n*(y-oy)),Math.round(oy+n*(x-ox)+d*(y-oy))];
    rightArm=[turn(rightArm[0]),turn(rightArm[1])];r.arc=turn(r.arc!);
  }
  const shift=([x,y]:P):P=>[x+(left?-6:1),y];
  const farSkin=([x,y]:P):P=>[Math.max(sx+3,Math.min(sx+8,x+6)),y];
  const leftArm:Limb=[shift(r.arms[0][0]),shift(r.arms[0][1])];
  const bare:Limb=left&&!armed?[farSkin(rightArm[0]),farSkin(rightArm[1])]:rightArm;
  const [leftSole,rightSole]=stepContacts(pose,groundGait&&pose==='run'?Math.floor(index/2):index,leadArm&&pose==='run');
  const swap=left&&!leadArm;
  if(armed&&!activated)field(p,rightArm[1],[sx-11,sy-6],false,force);
  // Use anatomical slots. Turning changes which shoulder is in front, rather
  // than changing which arm is metal or which hand owns the energy anchor.
  leg(p,[hx+2,hy-1],r.legs[swap?1:0],false,swap?rightSole:leftSole);
  // During a slide, the forward hand stays clear of the floor and the rear
  // hand braces the body on either facing. Keep the metal on its own side.
  arm(p,[sx+4,sy+1],leadArm?r.arms[0]:left?bare:leftArm,false,!left);
  leg(p,[hx-2,hy-1],r.legs[swap?0:1],true,swap?leftSole:rightSole);
  if(leadArm&&pose==='run')vestHem(p,r.hip,index);
  torso(p,r);
  arm(p,[sx-5,sy+1],leadArm?r.arms[1]:left?leftArm:bare,true,left);
  p.p(hx+1,hy,BRASS);
  face(p,sx+(pose==='idle'?-1:1),sy);
  if(activated){
    const hand=rightArm[1],tip=r.arc!;
    const length=Math.hypot(tip[0]-hand[0],tip[1]-hand[1])||1;
    const base:P=[hand[0]+(tip[0]-hand[0])*2/length,hand[1]+(tip[1]-hand[1])*2/length];
    field(p,base,tip,hot,force);
    p.p(hand[0],hand[1]-1,force?'#f98d57':COLD);
  }
  return p.spans();
}
// Heat-only keys. Ground locomotion keeps the rib cage over the pelvis.
// Speed is read from the stance boot moving backwards *relative* to the moving
// belt while the other heel lifts, passes and swings forwards, not spine shear.
const groundedStart=[
 k([0,-18],[0,-33],[l(-4,-10,-5,-2),l(3,-10,5,-2)],[l(4,-24,6,-19),l(-5,-24,-2,-20)]),
 k([0,-17],[1,-32],[l(-4,-9,-7,-2),l(5,-9,8,-2)],[l(5,-24,7,-21),l(-5,-23,-3,-19)]),
];
const groundedCycle:Rig[]=[
 // right heel / compression / pass / toe, then the opposite leg.
 k([0,-18],[1,-33],[l(-5,-9,-9,-3),l(6,-10,10,-2)],[l(4,-24,7,-21),l(-5,-23,-5,-19)]),
 k([0,-17],[1,-31],[l(-4,-11,-8,-7),l(5,-8,5,-2)],[l(3,-23,5,-19),l(-5,-22,-3,-18)]),
 k([0,-18],[1,-33],[l(4,-12,-3,-6),l(1,-10,0,-2)],[l(1,-23,1,-19),l(-4,-23,1,-20)]),
 k([0,-19],[1,-34],[l(7,-12,4,-5),l(-3,-10,-6,-2)],[l(-1,-24,-3,-20),l(-2,-25,4,-22)]),
 k([0,-18],[1,-33],[l(6,-10,10,-2),l(-5,-9,-9,-3)],[l(-2,-23,-5,-19),l(-1,-24,7,-21)]),
 k([0,-17],[1,-31],[l(5,-8,5,-2),l(-4,-11,-8,-7)],[l(0,-22,-3,-18),l(-2,-23,5,-19)]),
 k([0,-18],[1,-33],[l(1,-10,0,-2),l(4,-12,-3,-6)],[l(3,-23,4,-20),l(-3,-23,-1,-19)]),
 k([0,-19],[1,-34],[l(-3,-10,-6,-2),l(7,-12,4,-5)],[l(5,-25,8,-22),l(-5,-24,-4,-20)]),
];
const guardIdle=[
 k([0,-17],[0,-32],[l(-5,-9,-6,-2),l(5,-9,6,-2)],[l(4,-24,7,-31),l(-5,-24,1,-30)]),
 k([0,-18],[0,-33],[l(-5,-9,-6,-2),l(5,-9,6,-2)],[l(4,-25,7,-31),l(-5,-24,0,-28)]),
];
const guardStep=groundedCycle.map((r,i):Rig=>({...r,arms:[l(4,-23,6,-29+(i%4===1?1:0)),l(-5,-23,1,-27-(i%4===3?1:0))]}));
// Wrist arcs in comboCell supply the upper-body motion. These nine *sole*
// keys supply the independent shift of weight. Knees load; the pelvis does
// not hinge backwards while the entire torso slides forwards.
const punching:Record<'windup'|'strike'|'recover',Rig[]>={
 windup:[
  k([0,-18],[0,-33],[l(-4,-9,-6,-2),l(4,-9,6,-2)],guardIdle[0].arms),
  k([0,-17],[0,-32],[l(-5,-9,-6,-2),l(5,-9,7,-2)],guardIdle[0].arms),
  k([-1,-17],[-1,-32],[l(-6,-9,-7,-2),l(4,-9,7,-2)],guardIdle[0].arms),
 ],strike:[
  k([0,-17],[1,-32],[l(-5,-8,-8,-2),l(5,-9,8,-2)],guardIdle[0].arms),
  k([1,-17],[3,-32],[l(-4,-9,-8,-2),l(7,-9,9,-2)],guardIdle[0].arms),
  k([2,-17],[4,-32],[l(-4,-9,-7,-2),l(8,-9,10,-2)],guardIdle[0].arms),
 ],recover:[
  k([2,-17],[3,-32],[l(-4,-9,-7,-2),l(7,-9,9,-2)],guardIdle[0].arms),
  k([1,-18],[1,-33],[l(-4,-9,-6,-2),l(6,-9,8,-2)],guardIdle[0].arms),
  k([0,-18],[0,-33],[l(-5,-9,-6,-2),l(5,-9,6,-2)],guardIdle[1].arms),
 ],
};

// A held movement key is ordinary travel, not a perpetual lunge. Arms, guns and
// stealth transitions may change, but the sole, pelvis, collar and head have one
// shared anatomical origin. Authored airborne/wall/slide-jump sheet cels remain.
const midPoint=(a:P,b:P):P=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const midLimb=(a:Limb,b:Limb):Limb=>[midPoint(a[0],b[0]),midPoint(a[1],b[1])];
const between=(a:Rig,b:Rig):Rig=>k(midPoint(a.hip,b.hip),midPoint(a.shoulder,b.shoulder),
 [midLimb(a.legs[0],b.legs[0]),midLimb(a.legs[1],b.legs[1])],
 [midLimb(a.arms[0],b.arms[0]),midLimb(a.arms[1],b.arms[1])]);
const phases=(v:Rig[])=>v.flatMap((r,i)=>[r,between(r,v[(i+1)%v.length])]);
const plantedStride=phases(groundedCycle),readyStep=phases(guardStep);
const plantedBrake=[poses.brake[0],between(poses.brake[0],poses.brake[1]),poses.brake[1]];
const plantedStart=[groundedStart[0],between(groundedStart[0],groundedStart[1]),groundedStart[1],between(groundedStart[1],groundedCycle[0])];
const slideCels=[
 // Fold, drive the heel forward, ride low, then draw the foot back to stand.
 k([-3,-13],[8,-23],[l(-9,-6,-13,-2),l(6,-12,10,-2)],[l(16,-17,18,-20),l(-5,-17,-10,-12)]),
 k([-5,-9],[8,-17],[l(-11,-4,-16,-2),l(5,-10,14,-2)],[l(16,-12,21,-13),l(-4,-11,-9,-4)]),
 k([-5,-7],[9,-13],[l(-12,-4,-17,-2),l(6,-8,15,-2)],[l(17,-10,22,-12),l(-4,-9,-10,-3)]),
 k([-3,-10],[8,-21],[l(-9,-4,-12,-2),l(6,-11,9,-2)],[l(15,-14,18,-18),l(-1,-13,3,-5)]),
];
const slideJumpCels=[
 k([-3,-12],[9,-21],[l(-10,-6,-15,-3),l(7,-13,8,-6)],[l(16,-17,19,-21),l(-5,-16,-10,-11)]),
 k([-2,-16],[10,-26],[l(-11,-10,-17,-5),l(8,-19,3,-11)],[l(15,-21,22,-26),l(-4,-20,-12,-18)]),
 k([-1,-19],[10,-30],[l(-10,-14,-18,-11),l(9,-21,6,-13)],[l(17,-25,23,-31),l(-6,-23,-12,-22)]),
 k([-1,-19],[9,-31],[l(-9,-12,-17,-12),l(9,-19,11,-11)],[l(17,-24,21,-27),l(-6,-23,-12,-20)]),
 k([-1,-18],[6,-31],[l(-7,-10,-15,-10),l(8,-15,13,-7)],[l(15,-24,18,-25),l(-8,-24,-12,-19)]),
 k([-1,-18],[4,-32],[l(-6,-9,-13,-6),l(7,-11,11,-2)],[l(13,-24,15,-18),l(-9,-25,-13,-18)]),
];
const landCels=[
 k([-3,-11],[7,-22],[l(-7,-4,-12,-2),l(6,-11,8,-2)],[l(16,-15,19,-10),l(-2,-12,2,-4)]),
 k([-2,-15],[5,-28],[l(-7,-7,-10,-2),l(6,-10,8,-2)],[l(12,-20,16,-18),l(-6,-20,-4,-12)]),
];
const lowGuardCels=[
 k([0,-11],[2,-25],[l(-8,-5,-8,-2),l(7,-7,6,-2)],[l(6,-17,8,-20),l(-3,-17,3,-21)]),
 k([0,-12],[1,-26],[l(-5,-5,-6,-2),l(7,-8,7,-2)],[l(6,-18,7,-21),l(-3,-19,3,-21)]),
];
const grappleCels=[
 k([0,-17],[1,-31],[l(-5,-8,-6,-2),l(5,-9,7,-2)],[l(5,-24,7,-25),l(-2,-24,2,-26)]),
 k([0,-13],[2,-26],[l(-6,-6,-8,-2),l(7,-8,8,-2)],[l(6,-19,10,-16),l(2,-18,7,-17)]),
 k([2,-10],[5,-22],[l(-5,-3,-9,-2),l(9,-7,9,-2)],[l(9,-13,14,-9),l(5,-13,11,-8)]),
 k([2,-12],[4,-24],[l(-5,-5,-8,-2),l(8,-7,9,-2)],[l(8,-16,11,-13),l(3,-16,9,-13)]),
 k([0,-16],[1,-29],[l(-5,-8,-7,-2),l(6,-9,7,-2)],[l(6,-21,8,-22),l(0,-21,4,-23)]),
];
function series(a:Args){
 if(!a.deep)return poses[a.pose];
 if(a.style==='start')return plantedStart;
 if(a.style==='creep')return creepCels;
 if(a.style==='wall-slide')return airCels.wallSlide;
 if(a.style==='wall-jump')return airCels.wallJump;
 if(a.style==='slide-jump')return slideJumpCels;
 if(a.style==='takedown')return grappleCels;
 if(a.style==='low-guard')return lowGuardCels;
 if(a.style==='guard')return guardIdle;
 if(a.style==='guard-step')return readyStep;
 if(a.style==='cqc'&&(a.pose==='windup'||a.pose==='strike'||a.pose==='recover'))return punching[a.pose];
 if(a.pose==='rise'||a.pose==='fall'||a.pose==='apex')return airCels[a.pose];
 if(a.pose==='run')return plantedStride;
 if(a.pose==='dash')return slideCels;
 if(a.pose==='brake')return plantedBrake;
 if(a.pose==='land')return landCels;
 return poses[a.pose];
}
// The three pickup silhouettes are fictional icons made in the game's existing palette.
function propPixel(p:Raster,wrist:P,cs:number,sn:number,kind:CombatWeaponKind){
 const reach=kind==='pistol'?6:kind==='smg'?9:13;
 const at=(d:number,h:number):P=>[Math.round(wrist[0]+d*cs-h*sn),Math.round(wrist[1]+d*sn+h*cs)];
 p.line(at(-1,-1),at(reach,-1),1.35,INK);p.line(at(0,-1),at(reach-1,-1),.68,ALLOY);
 p.line(at(0,0),at(-1,2),.83,JOINT);p.line(at(1,-2),at(Math.min(5,reach-2),-2),.55,ALLOY_RIM);
 if(kind==='shotgun'){p.line(at(3,0),at(7,0),.65,'#805e5b');p.p(...at(reach,-1),CLOTH_RIM)}
 if(kind==='smg'){p.line(at(3,0),at(4,3),.92,INK);p.line(at(-4,0),at(0,0),.75,JOINT)}
}
function carriedCell(source:Rig,pose:HeavyPose,index:number,left:boolean,kind:CombatWeaponKind,bin:number,recoil:number,crouched:boolean):Span[]{
 const p=new Raster(12),r=compact(source),[sx,sy]=r.shoulder,[hx,hy]=r.hip;
 // Lower body is in locomotion space. Independently mirror the upper-body pass about
 // the shoulder for backward aim, keeping both hip sockets and the neck connected.
 const flip=bin>4&&bin<12,bodyLeft=flip?!left:left,rad=bin*Math.PI/8,cs=Math.abs(Math.cos(rad)),sn=Math.sin(rad);
 const [a,b]=stepContacts(pose,pose==='run'?Math.floor(index/2):index);
 leg(p,[hx+2,hy-1],r.legs[left?1:0],false,left?b:a);
 leg(p,[hx-2,hy-1],r.legs[left?0:1],true,left?a:b);
 // Keep the rear edge of the carried vest over the pelvis (no trailing cape).
 if(flip)p.mirrorAround=sx;
 // Feet and facing are independent of aim. In particular a back-facing
 // carrier on a rising/falling gait still fires from the simulated muzzle,
 // not the shoulder of a mirrored drawing. Recoil withdraws to the brace.
 const guide=weaponMuzzle(kind,crouched),barrel=kind==='pistol'?6:kind==='smg'?9:13;
 const mx=flip?2*sx+cs*guide.reach:cs*guide.reach,my=-guide.originOffsetY+sn*guide.reach;
 const d=barrel+recoil, wrist:P=[Math.round(mx-cs*d-sn),Math.round(my-sn*d+cs)];

 const support:P=kind==='pistol'?[wrist[0]-1,wrist[1]+1]:[Math.round(wrist[0]+cs*3),Math.round(wrist[1]+sn*3+1)];
 const bend=(sx_:number,sy_:number,pt:P,low:number):P=>[Math.round((pt[0]+sx_)*.5-(sn<-.5?1:0)),Math.round((pt[1]+sy_)*.5+low)];
 arm(p,[sx+4,sy+1],[bend(sx+4,sy+1,support,2),support],false,!bodyLeft);
 p.mirrorAround=null;torso(p,r);face(p,sx+(pose==='idle'?-1:1),sy);
 if(flip)p.mirrorAround=sx;
 arm(p,[sx-5,sy+1],[bend(sx-5,sy+1,wrist,3),wrist],true,bodyLeft);
 propPixel(p,wrist,cs,sn,kind);p.mirrorAround=null;p.p(hx+1,hy,BRASS);
 const spans=p.spans();return pose==='idle'||pose==='walk'||pose==='run'||pose==='brake'?spans.filter(v=>v.y<0):spans;
}
// Local elbow / wrist paths for three original close-range implant actions:
// a straight, an angled hook, and the other arm's reverse strike. They carry
// readable windup/contact/recovery at native size without redrawing clothing.
const punches:readonly (readonly Limb[])[]=[
 [l(1,5,4,1),l(-2,5,2,0),l(-4,4,-1,-1),
  l(3,4,7,1),l(7,2,13,0),l(7,0,13,-1),
  l(5,3,10,0),l(2,5,6,1),l(0,6,3,2)],
 [l(1,6,4,2),l(-2,4,1,-2),l(-4,2,-1,-5),
  l(4,-2,5,-6),l(9,-3,12,-2),l(10,0,11,3),
  l(6,2,8,3),l(3,5,5,1),l(0,6,3,2)],
 [l(0,5,3,2),l(-2,6,0,5),l(-4,5,-1,6),
  l(4,5,6,4),l(7,3,12,2),l(6,0,13,-2),
  l(4,3,9,-1),l(1,6,5,1),l(0,6,3,2)],
];
function comboCell(source:Rig,pose:HeavyPose,index:number,left:boolean,combo:number,bin:number,air:boolean,force:boolean,reduced:boolean):Span[]{
 const p=new Raster(22),r=compact(source),[sx,sy]=r.shoulder,[hx,hy]=r.hip;
 const angle=bin*Math.PI/8,x=Math.cos(angle),y=Math.sin(angle),active=pose==='strike';
 const at=(o:P,d:number,n:number):P=>[Math.round(o[0]+d*x-n*y),Math.round(o[1]+d*y+n*x)];
 const phase=(pose==='windup'?0:active?3:6)+index;
 const metalS:P=[sx+(left?-5:4),sy+1],skinS:P=[sx+(left?4:-5),sy+1];
 const hand=combo===2?skinS:metalS,brace=combo===2?metalS:skinS;
 const [elbow,knuckles]=punches[combo][phase];
 const lead:Limb=[at(hand,...elbow),at(hand,...knuckles)];
 const guarded:Limb=[at(brace,active?-2:-1,6),at(brace,active?0:2,active?2:0)];
 const metal=combo===2?guarded:lead,natural=combo===2?lead:guarded;
 // A mid-air strike keeps the trailing knee tucked; it never redraws standing
 // boots as if planted on an invisible step.
 const legs=air?compact(poses.rise[index%2]).legs:r.legs;
 leg(p,[hx+2,hy-1],legs[left?1:0],false,'flat');
 arm(p,[sx+4,sy+1],left?natural:metal,false,!left);
 leg(p,[hx-2,hy-1],legs[left?0:1],true,'flat');torso(p,r);face(p,sx+1,sy);
 arm(p,[sx-5,sy+1],left?metal:natural,true,left);
 // A short taper extends from the actual wrist on contact only. It provides
 // the readable leading edge at 1× and does not move the root or tint the body.
 if(active&&!reduced){const v=lead[1],d=force?[4,8,6][index]:[2,4,2][index];
  const tip=at(v,d,index===0?-1:0);p.line(v,tip,force&&index===1?.84:.48,force?'#d56d4a':COLD);
  p.p(tip[0],tip[1],force?'#ffd5a1':LIGHT);}
 p.p(hx+1,hy,BRASS);return p.spans();
}
function linkedComboCell(source:Rig,pose:HeavyPose,index:number,left:boolean,combo:number,bin:number,air:boolean,parry:boolean):Span[]{
 const angle=bin*Math.PI/8,x=Math.cos(angle),y=Math.sin(angle),active=pose==='strike',pre=pose==='windup',beat=index%3;
 const p=new Raster(air?22:0),r=compact(source);
 // Strike cels use native pixels here. Pull the boots off the floor on a
 // horizontal air lunge too, then unfold the knee as the arms recover.
 if(parry){
  r.hip=[-2,-12];r.shoulder=[[-2,1,0][beat],[-23,-24,-25][beat]];
  r.legs=[l(-7,-6,-10,-2),l(5,-8,9,-2)];
 }else if(active&&air){
  r.shoulder=[[4,9,7][beat],[-22,-23,-21][beat]];
  r.legs=[l(-8,-7,-13,-2),l(6,-9,10,-2)];
 }
 if(air){
  r.legs=parry||pre?[l(-8,-8,-11,-5),l(5,-13,2,-6)]:
   active?[l(-10,-9,-16,-7),l(6,-13,0,-8)]:
   index===0?[l(-8,-9,-15,-7),l(6,-12,4,-5)]:[l(-6,-8,-11,-5),l(5,-10,7,-4)];
 }
 const [sx,sy]=r.shoulder,[hx,hy]=r.hip;
 const at=(origin:P,d:number,n:number):P=>[Math.round(origin[0]+d*x-n*y),Math.round(origin[1]+d*y+n*x)];
 const shoulder:P=[sx+(left?-2:3),sy+1],reach=pre?3:active?[10,15,13][beat]:index===0?10:5;
 let metal:Limb,natural:Limb,farLeg:Limb=r.legs[0],nearLeg:Limb=r.legs[1];const naturalS:P=[sx+(left?4:-5),sy+1];
 if(parry){
  // Turn the plated forearm broadside and let the free arm brace it.
  const d=[10,13,8][beat]+(y<-.7?4:0),pivot:P=[sx+1,sy+1];
  metal=[at(pivot,d-2,4),at(pivot,d,-5)];
  natural=[at(naturalS,1,7),at(pivot,d-4,2)];
 }else if(combo===0){
  metal=[at(shoulder,reach*.52,active?-3:2),at(shoulder,reach,active?[-4,0,4][beat]:2)];
  natural=[at(naturalS,-3,5),at(naturalS,active?-8:3,7)];
 }else if(combo===1){
  metal=[at(shoulder,reach*.7,1),at(shoulder,Math.max(1,reach*.7-5),-3)];
  natural=[at(naturalS,-3,4),at(naturalS,-1,8)];
 }else{
  metal=[at(shoulder,4,3),at(shoulder,3,-1)];natural=[at(naturalS,-3,4),at(naturalS,-1,7)];
  if(active){
   const slot:P=[hx,hy],length=air||y<=0?reach+4:Math.min(reach+4,(-hy-2)/y);
   nearLeg=[at(slot,length*.55,-3),at(slot,length,0)];
  }else if(pre||index===0)nearLeg=l(6,-13,2,-6);
 }
 leg(p,[hx+2,hy-1],farLeg,false,'flat');
 arm(p,left?naturalS:shoulder,left?natural:metal,false,!left);
 leg(p,[hx-2,hy-1],nearLeg,true,'flat');torso(p,r);face(p,sx+1,sy);
 arm(p,left?shoulder:naturalS,left?metal:natural,true,left);
 p.p(hx+1,hy,BRASS);return p.spans();
}
const bank=new Map<string,Span[]>();
export function drawHeavyMarat(c:CanvasRenderingContext2D,x:number,y:number,a:Args):void {
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  const frames=series(a),frame=Number.isFinite(a.frame)?Math.floor(a.frame):0;
  const repeat=a.pose==='walk'||a.pose==='run';
  const held=a.deep&&a.pose==='dash'?2:a.deep&&a.style==='slide-jump'?3:a.pose==='strike'||repeat?1:0;
 const rest=Math.max(0,Number.isFinite(a.age)?Math.floor(a.age):0)%152;
 const restCel=rest>=110&&rest<132?2:rest>=77&&rest<110?1:0;
 // Reduced effects are not reduced information. Limit stride keys and remove
 // the implant sweep, but still signal windup, extension and recovery. Classic
 // cassettes and quiet standing keep their original reduced presentation.
 const accessible=a.deep&&a.pose==='run'?Math.floor((((frame%16)+16)%16)/4)*4:
   a.deep&&a.style==='start'?Math.min(1,Math.max(0,frame)):
   a.deep&&a.style==='cqc'?(frame<1?0:2):held;
 const index=a.reduce?accessible:repeat?((frame%frames.length)+frames.length)%frames.length:
   a.pose==='idle'&&frame===0&&a.style!=='guard'?restCel:Math.max(0,Math.min(frames.length-1,frame));
  const force=a.chip==='force',left=a.facing<0;
  const melee=a.deep&&(a.style==='cqc'||a.style==='parry');
  const directed=!!(a.deep&&a.weapon||melee||a.armed&&frames[index].arc);
  const direction=directed&&Number.isFinite(a.aimX)&&Number.isFinite(a.aimY)?
    (Math.round(Math.atan2(a.aimY!,a.aimX!*(left?-1:1))*8/Math.PI)+16)%16:0;
  const airReach=!!a.airborne&&(direction>0||!!melee);
  const recoil=a.weapon?Math.min(3,Math.ceil(Math.max(0,a.recoil??0)/2)):0;
  const deepKey=a.deep?':heat:'+(a.style||'base')+':'+(a.weapon||'bare')+':'+(a.combo||0)+':'+recoil+':'+Number(!!a.crouched)+':'+Number(a.reduce&&a.style==='cqc'):'';
  const key=deepKey+a.pose+':'+index+':'+(a.armed?1:0)+':'+(force?1:0)+':'+(left?1:0)+':'+direction+':'+Number(airReach);
  const planted=frames===plantedStart||frames===plantedStride||frames===plantedBrake||frames===readyStep;
  let cell=(planted?undefined:maratSprite(a,index,left))??bank.get(key);
  if(!cell){cell=a.deep&&a.weapon?carriedCell(frames[index],a.pose,index,left,a.weapon,direction,recoil,!!a.crouched):
    melee&&(a.style==='parry'||!!a.airborne||(a.combo??0)%3>0)?linkedComboCell(frames[index],a.pose,index,left,(a.combo??0)%3,direction,!!a.airborne,a.style==='parry'):
    a.deep&&a.style==='cqc'?comboCell(frames[index],a.pose,index,left,(a.combo??0)%3,direction,!!a.airborne,force,a.reduce):
    craft(frames[index],a.pose,index,a.armed,force,left,direction,airReach,
      !!a.deep&&!planted&&frames!==poses[a.pose]&&frames!==grappleCels&&frames!==guardIdle&&frames!==lowGuardCels,planted);
    bank.set(key,cell);
  }
  const px=Math.floor(x),py=Math.floor(y);
  c.imageSmoothingEnabled=false;
  for(const s of cell){
    c.fillStyle=s.c;
    c.fillRect(px+(left?-s.x-s.w:s.x),py+s.y,s.w,1);
  }
}
