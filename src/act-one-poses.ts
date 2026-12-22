// Marat's unscaled rig space. Both pairs are ordered far, near.
export type P=readonly [number,number];
export type Limb=readonly [P,P];
export type Rig={hip:P;shoulder:P;legs:readonly [Limb,Limb];arms:readonly [Limb,Limb];arc?:P};
export const l=(x:number,y:number,u:number,v:number):Limb=>[[x,y],[u,v]];
export const k=(hip:P,shoulder:P,legs:Rig['legs'],arms:Rig['arms'],arc?:P):Rig=>({hip,shoulder,legs,arms,arc});

export const STEP_DISTANCE=18;
export const runFrame=(pixels:number)=>Math.floor((pixels%(STEP_DISTANCE*2))*8/STEP_DISTANCE);
// Both street and combat gravity are sampled in pixels per simulation tick.
export function airFrame(vy:number){
 if(vy<-.75)return {pose:'rise' as const,frame:vy<-4.65?0:vy<-3.4?1:vy<-2.1?2:3};
 if(vy>.75)return {pose:'fall' as const,frame:vy<1.8?0:vy<3?1:vy<4.1?2:3};
 return {pose:'apex' as const,frame:vy<-.25?0:vy<.25?1:2};
}
// A low sprint, with one free-flight cel before the next heel lands.
// During support the ankle moves back 2.25 native pixels per sample.
const stride=[
 k([-2,-17],[10,-28],[l(-9,-12,-16,-8),l(7,-11,9,-2)],[l(19,-21,23,-27),l(-4,-26,-10,-20)]),
 k([-2,-15],[10,-27],[l(-8,-11,-17,-11),l(7,-10,6,-2)],[l(19,-20,24,-26),l(-5,-26,-12,-22)]),
 k([-2,-14],[10,-26],[l(-5,-9,-14,-14),l(6,-9,3,-2)],[l(18,-19,23,-23),l(-5,-27,-13,-23)]),
 k([-2,-15],[10,-27],[l(0,-10,-9,-14),l(4,-8,1,-2)],[l(15,-18,21,-20),l(-5,-25,-9,-18)]),
 k([-2,-16],[10,-28],[l(6,-16,-4,-10),l(1,-8,-2,-2)],[l(11,-18,17,-17),l(-3,-21,2,-15)]),
 k([-2,-17],[10,-29],[l(8,-18,1,-11),l(-3,-9,-5,-2)],[l(7,-20,4,-14),l(3,-19,11,-20)]),
 k([-2,-18],[10,-30],[l(9,-20,5,-12),l(-6,-10,-8,-2)],[l(5,-22,-1,-17),l(9,-20,16,-25)]),
 k([-2,-18],[10,-30],[l(9,-17,10,-7),l(-9,-11,-13,-5)],[l(4,-25,-5,-20),l(12,-22,18,-29)]),
];
// Exchange support feet and compensate for the two shoulder sockets.
const across=([[x,y],[u,v]]:Limb,offset:number):Limb=>l(x+offset,y,u+offset,v);
export const runCels=stride.concat(stride.map(r=>k(r.hip,r.shoulder,
 [r.legs[1],r.legs[0]],[across(r.arms[1],6),across(r.arms[0],-6)])));

// Crouching shortens the step to 12 px and keeps one sole down at all times.
const creep=[
 k([-3,-10],[7,-20],[l(-6,-6,-10,-2),l(7,-11,6,-2)],[l(16,-15,18,-19),l(-7,-15,-9,-8)]),
 k([-3,-9],[7,-19],[l(-4,-6,-8,-4),l(6,-10,2,-2)],[l(15,-14,18,-17),l(-6,-14,-6,-7)]),
 k([-3,-10],[7,-20],[l(3,-11,-3,-5),l(5,-8,-1,-2)],[l(13,-13,15,-14),l(-4,-12,1,-7)]),
 k([-3,-11],[7,-21],[l(8,-13,3,-5),l(0,-6,-5,-2)],[l(7,-14,6,-9),l(3,-13,10,-15)]),
];
export const creepCels=creep.concat(creep.map(r=>k(r.hip,r.shoulder,
 [r.legs[1],r.legs[0]],[across(r.arms[1],7),across(r.arms[0],-7)])));
export const creepFrame=(pixels:number)=>Math.floor(pixels/3)%8;

export const startCels=[
 k([-3,-15],[2,-28],[l(-7,-8,-8,-2),l(5,-9,7,-2)],[l(11,-20,14,-24),l(-10,-20,-9,-13)]),
 k([-4,-13],[5,-25],[l(-10,-7,-12,-2),l(5,-9,5,-2)],[l(14,-19,18,-24),l(-9,-20,-15,-15)]),
 k([-3,-15],[8,-26],[l(-10,-9,-15,-3),l(7,-14,5,-6)],[l(17,-20,21,-25),l(-6,-22,-14,-20)]),
 k([-2,-17],[10,-28],[l(-9,-11,-16,-6),l(8,-14,10,-5)],[l(19,-21,23,-27),l(-4,-24,-12,-21)]),
];

export const airCels={
 // Push through the rear foot, lead with the opposite knee and forearm.
 rise:[
  k([-2,-17],[6,-30],[l(-8,-10,-11,-2),l(6,-13,5,-5)],[l(14,-21,19,-25),l(-6,-23,-8,-16)]),
  k([-1,-20],[6,-34],[l(-7,-12,-11,-4),l(8,-17,4,-9)],[l(16,-28,20,-34),l(-7,-27,-12,-21)]),
  k([-1,-21],[5,-35],[l(-6,-13,-14,-8),l(9,-21,3,-13)],[l(17,-31,19,-38),l(-8,-28,-14,-26)]),
  k([-1,-20],[6,-33],[l(-5,-12,-14,-11),l(8,-22,1,-15)],[l(18,-30,20,-37),l(-7,-27,-14,-27)]),
 ],
 // Gather the knees, open the arms and let the lead boot swing through.
 apex:[
  k([-1,-19],[7,-31],[l(-4,-11,-13,-12),l(8,-22,2,-14)],[l(18,-27,22,-33),l(-6,-25,-13,-27)]),
  k([-1,-18],[7,-30],[l(-3,-10,-12,-12),l(8,-21,5,-13)],[l(18,-25,23,-29),l(-6,-25,-13,-28)]),
  k([-1,-18],[6,-31],[l(-4,-10,-13,-12),l(9,-19,9,-11)],[l(17,-25,23,-26),l(-8,-26,-15,-29)]),
 ],
 fall:[
  k([-1,-18],[5,-32],[l(-5,-10,-14,-11),l(8,-16,12,-9)],[l(16,-27,23,-25),l(-9,-28,-16,-30)]),
  k([-1,-19],[3,-33],[l(-6,-11,-14,-9),l(7,-14,12,-6)],[l(15,-30,22,-28),l(-10,-31,-17,-34)]),
  k([-1,-19],[2,-34],[l(-6,-11,-13,-6),l(7,-13,11,-4)],[l(15,-30,21,-26),l(-11,-31,-18,-32)]),
  k([-1,-18],[4,-32],[l(-7,-10,-12,-4),l(7,-11,9,-2)],[l(15,-25,19,-19),l(-9,-26,-14,-21)]),
 ],
 // Wall is five pixels ahead after compaction. Keep the palm and toe
 // anchored as the hip sinks, then turn the chest into the rebound.
 wallSlide:[
  k([-6,-18],[-4,-32],[l(-11,-10,-8,-3),l(1,-15,2,-7)],[l(3,-25,5,-34),l(-5,-23,3,-21)]),
  k([-7,-16],[-5,-30],[l(-12,-9,-9,-3),l(1,-14,2,-6)],[l(2,-24,5,-33),l(-5,-21,3,-19)]),
  k([-6,-17],[-4,-31],[l(-11,-9,-8,-3),l(1,-13,2,-5)],[l(3,-24,5,-33),l(-5,-22,3,-20)]),
 ],
 wallJump:[
  k([0,-16],[7,-29],[l(-5,-9,-8,-16),l(9,-15,4,-8)],[l(17,-25,21,-30),l(-6,-24,-8,-31)]),
  k([0,-18],[10,-29],[l(-8,-13,-16,-15),l(9,-18,4,-10)],[l(20,-27,24,-33),l(-4,-25,-11,-29)]),
  k([-1,-20],[9,-31],[l(-9,-15,-17,-14),l(9,-21,3,-13)],[l(20,-30,24,-36),l(-5,-27,-12,-29)]),
  k([-1,-21],[7,-34],[l(-7,-14,-15,-11),l(9,-21,3,-13)],[l(18,-30,21,-37),l(-7,-28,-14,-27)]),
 ],
};
