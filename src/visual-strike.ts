type DroneView={room:number;phase:string;drone:boolean;quietFrames:number};
export function confirmedVisualStrike(before:DroneView,after:DroneView):boolean{
 return before.phase==='memory'&&after.phase==='memory'&&before.room===1&&after.room===1&&before.drone&&
  (!after.drone||after.quietFrames>before.quietFrames);
}
