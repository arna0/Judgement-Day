import sheet from './content/marat-movement.json' with {type:'json'};
import type {DeepPoseStyle,HeavyPose} from './heavy-marat.ts';

type Span={x:number;y:number;w:number;c:string};
type Sample={pose:HeavyPose;style?:DeepPoseStyle;deep?:boolean;armed:boolean;weapon?:string|null};
const cache=new Map<number,Span[]>();

// Source rows: short stride, two halves of the sprint, reverse lead,
// leap, descent and wall poses. The other actions use the articulated rig.
function frameOf(a:Sample,i:number,left:boolean){
 if(!a.deep||a.armed||a.weapon)return;
 switch(a.style){
  case 'start':return left?4+i:i;
  case 'wall-slide':return 43+i;
  case 'wall-jump':return [46,47,34,35][i];
  case 'slide-jump':return [32,33,34,36,38,40][i];
 }
 switch(a.pose){
  case 'run':return left&&i<8?24+i:8+i;
  case 'rise':return 32+i;
  case 'apex':return 36+i;
  case 'fall':return 39+i;
 }
}

// On mirrored frames without their own left-side drawing, exchange the
// forearm materials below the face. Keep the eye, trousers and boots intact.
function reverseArm(ink:number,x:number,y:number){
 if(y<10||y>26||y<15&&x>=29&&x<=37)return ink;
 if(ink===14)return 22;
 if(ink===15||ink===16||ink===17)return 23;
 if(ink===22)return 14;
 if(ink===23||ink===24)return 15;
 return ink;
}
export function maratSprite(a:Sample,i:number,left:boolean):Span[]|undefined{
 const frame=frameOf(a,i,left);
 if(frame===undefined)return;
 const key=frame+(left?48:0),saved=cache.get(key);
 if(saved)return saved;
 const data=atob(sheet.frames[frame]),spans:Span[]=[];
 const reverse=frame>=24&&frame<32;
 const pivot=reverse?25:23;
 // The trailing toe in the first flight drawing sits one pixel too low.
 const floor=frame===15?38:37;
 for(let n=0;n<data.length;n+=4){
  const x=data.charCodeAt(n),y=data.charCodeAt(n+1),w=data.charCodeAt(n+2),ink=data.charCodeAt(n+3);
  const shade=left&&!reverse?reverseArm(ink,x,y):ink;
  spans.push({x:x-pivot,y:y-floor,w,c:sheet.colors[shade]});
 }
 cache.set(key,spans);
 return spans;
}
