/** A deliberately honest QA input policy, not shipped in the game.
 * Only 60-Hz keyboard buttons; it never writes production state. A matching cloned
 * model may forecast the next button edge for efficient browser input batching.
 */
import {combatInteraction,COMBAT_ROOMS} from '../src/act-one-combat.ts';
export function buttons(c,branch){
 const p=c.player,x=p.x,y=p.y,n=c.room,h=c.held,interaction=combatInteraction(c),r=COMBAT_ROOMS[n],input={right:true};
 const move=(dir)=>{delete input.right;delete input.left;if(dir>0)input.right=true;if(dir<0)input.left=true};
 const walkTo=(to,tol=2)=>move(Math.abs(to-x)<tol?0:Math.sign(to-x));
 const edgeE=()=>{input.interact=!(h&8)};
 const jump=()=>{if(p.grounded&&!(h&1))input.jump=true};
 const w=c.guards.find(g=>g.kind==='warden'&&g.mode!=='down');
 if(n===0){
  if(x>115&&x<278&&c.chip==='quiet')input.crouch=true;
  if(interaction==='open-door')edgeE();
 }
 if(n===1||n===2){
  if(n===2&&[[55,86],[130,155],[253,280],[428,455]].some(([lo,hi])=>x>=lo&&x<=hi))jump();
  if(interaction==='hack'&&!c.panel?.disabled&&n===1){move(0);input.interact=true;}
  if(n===2&&(interaction==='evidence'||interaction==='descend'))edgeE();
 }
 if(n===4||n===5){
  const route=c.routeProgress||{checked:false,confirmed:null},first=n===4?156:140,upper=n===4?620:728,lower=n===4?782:863;
  if(!route.checked){
    walkTo(first);if(interaction==='route-node')edgeE();
  }else if(!route.confirmed){
   if(branch==='lower'){
    walkTo(lower);if(interaction==='route-node')edgeE();
   }else{
    // Reach the low mid platform from the floor, then jump to the adjacent high platform.
    const mid=n===4?430:420,edge=n===4?463:451;
    if(x<mid-4)move(1);
    else if((y>157||!p.grounded&&x<mid+10)&&x<edge+50){walkTo(mid,4);if(Math.abs(x-mid)<4)jump();}
    else if(y>124&&p.grounded&&x>=edge-4&&x<=edge+4){move(1);jump();}
    else if(y>124&&p.grounded&&x>edge+4&&x<upper-40){walkTo(edge,3);}
    else if(n===5&&x>=565&&x<586&&y<129){move(1);jump();}
    else walkTo(upper,3);
    if(interaction==='route-node')edgeE();
   }
  }
 }
 if(n===3&&w){
  // Observe the unique recovery window, pass under fire and strike from behind.
  const d=(x-w.x)*w.facing;
  if(w.mode==='windup'||w.mode==='recovery'&&!w.plateSpent){
   if(d> -16){move(-w.facing);if(d>=-3&&d<=34&&!p.dashCooldown)input.dash=true;}
   else if(d< -21||p.facing!==w.facing)move(w.facing);else{move(0);if(w.mode==='recovery'&&!(h&4))input.attack=true;}
   if(c.charge>3&&d>-15&&w.timer<18&&w.mode==='windup')input.chrono=true;
  }else if(w.mode==='recovery'&&w.plateSpent){if(d< -23)move(w.facing);else if(d>-14)move(-w.facing);else move(0);}
  else if(Math.abs(x-w.x)>48)move(Math.sign(w.x-x));else move(0);
 }
 if(n===3&&!w&&['filter','charm'].includes(interaction))edgeE();
 if(n===5&&interaction==='hack'&&!c.panel?.disabled){move(0);input.interact=true;}
 if(n===5&&x>705&&p.grounded&&input.right&&!p.dashCooldown&&c.projectiles.some(b=>!b.reflected&&!b.friendly&&b.vx<0&&b.x>x+2&&b.x<x+35&&Math.abs(b.y-(p.y-14))<21))input.dash=true;
 if(interaction==='open-door'||interaction==='exit')edgeE();
 if(n!==3){
  const g=c.guards.filter(v=>v.mode!=='down'&&v.kind!=='warden'&&Math.abs(v.y-y)<22&&v.x-x> -3&&v.x-x<=34).sort((a,b)=>a.x-b.x)[0];
  if(g&&!input.crouch&&!(h&4)&&p.attackPhase==='idle')input.attack=true;
  // A quiet bypass is legal, including for a shielded reserve; no route gate counts bodies.
  if(n>=4&&p.x>200&&p.vx>=0&&p.grounded&&c.guards.some(g=>g.kind==='warden'&&g.mode==='windup'&&g.timer<12&&Math.abs(g.x-x)<60)&&!p.dashCooldown)input.dash=true;
 }
 if(process.env.JD_ARSENAL==='1'){
  if(n===0&&!p.weapon&&interaction==='weapon')edgeE();
  if(n<3&&p.weapon&&(n!==0||c.guards.every(g=>g.mode==='down'))){
   const target=c.guards.some(g=>g.mode!=='down'&&g.x>x+12&&g.x<x+115&&Math.abs(g.y-y)<20);
   if(target&&p.weapon.ammo>0&&!p.weapon.cooldown&&!(h&4))input.attack=true;
  }
  if(n===4&&p.weapon&&p.weapon.ammo>0&&!p.weapon.cooldown&&!(h&4)&&c.guards.some(g=>g.mode!=='down'&&g.x>x+12&&g.x<x+123&&Math.abs(g.y-y)<18))input.attack=true;
  if(n===3&&p.weapon){input.throw=!(h&16);}
 }
 return input;
}
