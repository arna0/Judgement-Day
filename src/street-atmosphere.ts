// Kiosk district decoration. Uses the render clock only; no actors, hitboxes or inputs.
type Canvas=CanvasRenderingContext2D;
const mod=(n:number,k:number)=>((n%k)+k)%k;
const patrol=(t:number,length:number,rate:number)=>{
 const phase=mod(Math.floor(t/rate),length*2+12);
 return phase<=length?phase:phase<=length+6?length:Math.max(0,2*length+6-phase);
};
function r(c:Canvas,ink:string,x:number,y:number,w:number,h:number) {
 if(w<=0||h<=0||x>=384||x+w<=0)return;
 c.fillStyle=ink;c.fillRect(Math.floor(x),Math.floor(y),w,h);
}
const DARK='#0a0c17', EDGE='#2b354a', METAL='#20273a';

function walker(c:Canvas,x:number,y:number,t:number,kind:number,rest:boolean) {
 const key=rest?0:Math.floor(t/10)%4,step=[-2,0,2,0][key];
 const coat=['#414855','#53404f','#344b55'][kind];
 r(c,'#101522',x-3,y-12,6,9);r(c,'#76635f',x-1,y-14,3,3);
 r(c,coat,x-2,y-10,4,6);r(c,'#272936',x-2,y-4,2,3);r(c,'#303545',x+1,y-4,2,3);
 r(c,'#343848',x-2+step,y-1,2,1);r(c,'#3a3c4b',x-step,y-1,2,1);
 r(c,kind===2?'#56646b':'#655365',x-3,y-9+Math.abs(step)/2,1,4);
 if(kind===0){r(c,'#60505d',x-5,y-14,10,1);r(c,'#6a5561',x-3,y-15,6,1);r(c,'#4c4652',x-1,y-13,1,2);}
}
export function paintStreetDepth(c:Canvas,room:number,heroX:number,tick:number,reduced:boolean) {
 if(room!==0)return;
 const t=reduced?0:tick;
 const dx=reduced?0:Math.round((heroX-192)*.05),x=221-dx;
 c.save();
 // Overhead service gallery: the rail is in front of the tiny silhouettes.
 r(c,DARK,x+26,10,162,49);r(c,'#151929',x+29,11,157,47);
 r(c,'#252a3d',x+32,13,128,1);r(c,'#1d2537',x+31,18,154,2);
 for(let j=0;j<8;j++){
  const wx=x+36+j*18;
  r(c,'#0b0e19',wx,22,13,23);r(c,'#292e43',wx,22,13,1);
  if(j===1||j===5||j===7){
   const lit=j===1?'#3f3548':j===5?'#393e3c':'#303f4b';
   r(c,lit,wx+2,25,9,15);
   r(c,'#242c3e',wx+1,32,11,1);r(c,'#222a38',wx+6,23,1,20);
   if(j===7)r(c,'#52636a',wx+3,35-mod(Math.floor(t/14),5),7,1);
  }
 }
 walker(c,x+29+(reduced?24:patrol(t,110,4)),53,t,0,reduced);
 walker(c,x+134-(reduced?15:patrol(t+46,78,5)),53,t+23,2,reduced);
 walker(c,x+152,53,t,1,true);
 r(c,DARK,x,49,184,1);r(c,'#343c51',x,49,184,1);
 for(let j=0;j<17;j++)r(c,'#384153',x+5+j*11,49,1,7);
 r(c,EDGE,x,54,184,2);r(c,METAL,x,56,184,3);
 r(c,'#131b2a',x+3,59,178,4);r(c,'#444755',x+30,56,14,1);
 for(const j of [15,79,139]){
  r(c,DARK,x+j,61,7,26);r(c,'#202839',x+j+1,62,5,23);
  r(c,EDGE,x+j+1,63,1,17);
 }
 // Tiny distant vehicle, with a dark body instead of a brilliant streak.
 if(!reduced){
  const v=-28+Math.floor(mod(t+26,940)*.85);
  if(v<184){
   r(c,'#27223b',v,99,21,3);r(c,'#38334c',v+4,98,11,1);
   r(c,'#645b7a',v+18,99,3,1);r(c,'#724457',v+1,101,2,1);
  }
 }
 c.restore();
}
function cone(c:Canvas,x:number,y:number,h:number,tint:string,alpha:number){
 c.save();c.globalCompositeOperation='lighter';
 for(let row=0;row<h;row+=3){
  const w=7+Math.floor(row*.69);
  c.globalAlpha=alpha*(1-row/(h+7));
  r(c,tint,x-Math.floor(w/2),y+row,w,Math.min(3,h-row));
 }
 c.restore();
}
export function paintStreetPools(c:Canvas,room:number,tick:number,reduced:boolean) {
 if(room!==0)return;
 const t=reduced?0:tick;
 // Amber wash on a dark service wall, away from Ada and tooltip anchors.
 r(c,'#101623',193,101,26,65);r(c,'#19202c',195,104,22,58);
 r(c,EDGE,195,105,20,1);r(c,'#101723',199,114,1,44);
 r(c,'#303240',214,105,1,54);r(c,'#34323a',203,151,8,1);
 r(c,'#0d111a',193,99,24,4);r(c,'#856445',198,103,14,2);
 r(c,'#c59e6e',201,104,8,1);
 cone(c,205,105,69,'#b87731',.18);
 r(c,'#484238',195,181,21,1);r(c,'#2b2c31',192,182,26,1);
 // A dim information panel. Slowly moving only inside its housing.
 r(c,DARK,288,118,30,48);r(c,'#283447',290,121,26,43);
 r(c,'#141c2b',292,123,22,37);r(c,'#203e47',293,125,20,2);
 r(c,'#48636b',295,129,15,1);r(c,'#374e58',295,132,9,1);
 r(c,'#2e4952',295,136,13,1);r(c,'#374952',295,150,12,1);
 const scan=139+Math.floor(t/17)%10;
 r(c,'#294951',294,scan,18,2);r(c,'#59777a',296,scan,8,1);
 r(c,'#253548',294,156,17,1);r(c,'#584653',312,161,2,1);
 cone(c,303,156,23,'#306b7b',.105);
 // Only show raindrops that catch the amber light, without washing out the scene.
 if(!reduced)for(let j=0;j<9;j++){
  const phase=mod(j*19+t*2,65),w=2+Math.floor(phase/4);
  const x=205+mod(j*13-t,2*w)-w;
  r(c,phase<24?'#795d43':'#544b43',x,108+phase,1,2);
 }
}
export function paintLowerTransit(c:Canvas,room:number,tick:number,reduced:boolean) {
 if(room!==0)return;
 r(c,'#080b13',0,207,384,9);r(c,'#192337',0,206,384,1);
 r(c,'#151e2e',0,212,384,1);r(c,'#0d1421',0,215,384,1);
 for(let x=6;x<384;x+=49)r(c,'#222a3a',x,208,2,8);
 if(reduced)return;
 const x=-141+Math.floor(mod(tick,620)*1.54);
 r(c,'#171d2a',x+3,210,128,3);r(c,'#222534',x+11,208,103,3);
 r(c,'#34333c',x+21,209,75,1);r(c,'#25202b',x+6,213,114,2);
 for(const dx of [20,35,51,66,81,96])r(c,'#4c4451',x+dx,211,9,1);
 r(c,'#a97a57',x+124,211,5,1);r(c,'#655042',x+118,212,10,1);
 r(c,'#6b4251',x+5,212,3,1);
}
