/** All combat aiming uses the 384 × 216 stage, not browser page coordinates. */
export type AimPoint={x:number;y:number};
type Rect={left:number;top:number;width:number;height:number};
export function pointOnFrame(cx:number,cy:number,rect:Rect):AimPoint|null{
 if(!Number.isFinite(cx+cy+rect.left+rect.top+rect.width+rect.height)||rect.width<=0||rect.height<=0)return null;
 return {x:(cx-rect.left)*384/rect.width,y:(cy-rect.top)*216/rect.height};
}
export function keyboardDirection(x:number,y:number,facing:-1|1){
 const length=Math.hypot(x,y);
 return !Number.isFinite(length)||length<.001?{aimX:facing,aimY:0}:{aimX:x/length,aimY:y/length};
}
export function aimAtPoint(at:AimPoint,cameraX:number,x:number,feetY:number,crouched:boolean,facing:-1|1,originOffsetY=crouched?9:16){
 return keyboardDirection(at.x+cameraX-x,at.y-(feetY-originOffsetY),facing);
}
