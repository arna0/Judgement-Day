/** Act I set design. Stage art only: the caller owns actors, prompts, clock, collisions and plot. */
import { type Pen, clamp, mod, rnd, rect as r, line, poly, oval, glow, dap, bolt, label, wire, frame, vent, pipe, sprite, staticStrip } from './act-one-ink.ts';
export { paintActOneRoom } from './act-one-heat-art.ts';
export type { ActOneRoomArt } from './act-one-heat-art.ts';
export const ACT1_STREET=Object.freeze({width:1120,floor:184,start:47,terminal:167,bag:425,ada:675,door:1014});
const W=384,H=216,nearW=ACT1_STREET.width,deep='#090d19',violet='#c26eaa',cold='#92cfcc';

function skyline(c:Pen){
 r(c,'#0a0c19',0,0,616,216);r(c,'#0e1226',0,27,616,133);r(c,'#141a32',0,54,616,128);r(c,'#1b243e',0,83,616,101);r(c,'#272b46',0,107,616,78);r(c,'#30334b',0,128,616,58);
 for(let k=0;k<40;k++){const n=rnd(k,30),v=rnd(k,11);r(c,k%3?'#1c2038':'#252741',n%604,54+v%72,18+n%50,1+(k%3===0?1:0));}
 for(let j=0;j<24;j++){
  const n=rnd(j,83),x=j*28-8,y=62+n%56,w=13+n%16;
  r(c,'#171c32',x,y,w,125-y);r(c,'#282a43',x+1,y,w-2,1);r(c,'#12182a',x+w-4,y+1,4,130-y);
  if(j%4===1){r(c,'#1b2034',x+2,y-5,Math.max(3,w-9),5);r(c,'#33374c',x+4,y-14,1,11);r(c,'#754252',x+4,y-15,1,2);}
  for(let k=0;k<20;k++){const a=rnd(k,j+8);if(a%5<2)r(c,a%11<2?'#5b465e':'#39415d',x+3+a%Math.max(3,w-7),y+4+(a>>>12)%Math.max(3,125-y),2,1);}
 }
 // The corporate heat exchanger's forked chimney: the district has a recognizable horizon.
 for(const x of [61,460]){
  poly(c,'#101427',[[x-21,126],[x-21,55],[x-16,48],[x-14,20],[x-6,17],[x-3,58],[x+3,58],[x+7,16],[x+14,20],[x+16,50],[x+21,56],[x+21,126]]);
  line(c,'#38354a',x-14,20,x-6,17);line(c,'#453950',x+7,16,x+14,20);
  for(let y=29;y<52;y+=5){r(c,'#38334b',x-13,y,6,1);r(c,'#33354b',x+7,y-2,6,1);}r(c,'#a65a64',x-12,18,2,1);r(c,'#713c50',x+9,17,2,1);
  for(let k=0;k<7;k++)r(c,'#262d43',x-17+(k%3)*4,75+k*4,20+(k%2)*5,1);
 }
 line(c,'#2c2f49',122,69,174,82);line(c,'#292e45',174,82,327,63);line(c,'#30344b',412,74,478,70);
}
function window(c:Pen,x:number,y:number,w:number,h:number,seed:number){
 const face=['#202d41','#443b4d','#4f4951','#2e4355','#685550','#1b2439','#29283d'][rnd(seed,31)%7];
 r(c,'#121827',x,y,w,h);r(c,face,x+1,y+1,w-2,h-3);r(c,'#38425b',x-1,y+h-1,w+2,1);
 r(c,'#1c2638',x+Math.floor(w*.55),y+1,1,h-3);
 if(seed%3===1){r(c,'#282b38',x+2,y+2,w-4,2);r(c,'#282b38',x+3,y+3,w-6,2);}
 if(seed%4===1)r(c,'#37394a',x+2,y+h-4,2,2);
}
function buildings(c:Pen){
 const roofs=[80,60,92,44,86,72,52,80,65,94,53];
 for(let i=0;i<12;i++){
  const w=80,x=i*80-16,y=roofs[i%roofs.length];
  r(c,'#101828',x,y,w-4,187-y);r(c,i%2?'#1a2033':'#1e263a',x+2,y+1,w-13,181-y);
  r(c,'#394059',x,y,w-5,1);r(c,'#242d45',x+5,y+4,w-17,2);r(c,'#0f1626',x+w-13,y+3,9,180-y);
  r(c,'#272d43',x+w-9,y+15,1,152-y);r(c,'#232c42',x+5,y+6,1,172-y);
  for(let row=0,wy=y+13;wy<163;wy+=17,row++)for(let k=0;k<4;k++)window(c,x+9+k*14,wy,9,9,i*13+k+row*7);
  if(i%3===0){r(c,'#20283b',x+21,y-8,26,8);r(c,'#3b4256',x+21,y-8,26,1);for(let u=3;u<23;u+=4)r(c,'#111a29',x+22+u,y-6,2,5);}
  if(i%3===1){wire(c,x+20,y-2,87,11,'#1b2033');r(c,'#444359',x+20,y-8,1,13);r(c,'#786070',x+20,y-9,2,1);}
 }
 // Pedestrian bridge; look through its missing wall panels to the city behind it.
 for(const x of [108,470,793]){
  r(c,'#111829',x,70,136,3);r(c,'#454357',x,70,136,1);r(c,'#30394d',x+2,69,130,1);
  r(c,'#30394a',x+5,47,126,2);r(c,'#212939',x+6,50,124,2);
  for(let k=0;k<6;k++){r(c,'#2a3244',x+5+k*24,49,3,19);r(c,'#404154',x+6+k*24,50,1,15);}r(c,'#394254',x,64,136,1);
  for(let q=0;q<20;q++)r(c,'#30384b',x+q*7,65,1,4);
  for(const z of [15,108]){r(c,'#161c2c',x+z,73,6,58);r(c,'#343a4b',x+z,73,1,32);}
 }
}
function road(c:Pen){
 r(c,'#111725',0,180,nearW,36);r(c,'#323749',0,182,nearW,2);r(c,'#4a4954',0,184,nearW,1);
 r(c,'#222936',0,185,nearW,13);r(c,'#171d2b',0,198,nearW,16);r(c,'#0a101d',0,209,nearW,7);
 r(c,'#2c3341',0,206,nearW,1);r(c,'#212a39',0,213,nearW,1);
 for(let x=-24;x<nearW;x+=43){const n=rnd(x,86);line(c,'#111825',x,185,x-6,195);line(c,'#1c2430',x-6,195,x-19,206);r(c,'#292e3d',x+4,197+n%6,24+n%9,1);}
 dap(c,'#3f4251',0,186,nearW,15,435,17);dap(c,'#232b3b',1,200,nearW-1,9,170,9);
 for(const x of [77,263,539,851,1081]){r(c,'#060d17',x,185,24,5);r(c,'#434953',x,185,24,1);for(let k=2;k<23;k+=4)r(c,'#2e3746',x+k,186,2,3);}
}
function puddle(c:Pen,x:number,y:number,rx:number,seed:number){
 const outline: [number,number][]= [[x-rx,y+2],[x-rx+9,y+1],[x-rx+15,y],[x+rx-12,y],[x+rx-6,y+1],[x+rx,y+2],[x+rx-3,y+3],[x+rx-20,y+4],[x-rx+17,y+4]];
 poly(c,'#172535',outline);r(c,'#455166',x-rx+10,y+1,rx/3,1);r(c,'#323b52',x-rx+13,y+4,rx+5,1);
 for(let k=0;k<10;k++){const n=rnd(k,seed);r(c,k%2?'#27354a':'#354059',x-rx+6+n%(rx*2-15),y+1+n%3,2+n%7,1);}
}
function lamp(c:Pen,x:number,y:number,kind:'amber'|'cold'){
 const col=kind==='amber'?'#d6ac79':'#8fb8c6';
 r(c,'#0b111e',x-3,y+13,5,184-y-13);r(c,'#3c4554',x-2,y+13,1,184-y-13);
 r(c,'#111826',x-6,181,10,3);r(c,'#535061',x-5,180,8,1);
 line(c,'#181e2c',x-1,y+14,x+9,y+4);line(c,'#5a5964',x-1,y+12,x+9,y+2);r(c,'#3e4552',x+8,y+2,14,2);
 r(c,'#111726',x+12,y+4,15,4);r(c,col,x+15,y+7,10,2);r(c,kind==='amber'?'#f4d8a8':'#d5e4db',x+17,y+7,6,1);
 glow(c,kind==='amber'?'#d7a362':'#70a3af',x+20,y+8,19,9,.18);
 c.save();c.globalCompositeOperation='lighter';const high=176-y;for(let dy=0;dy<high;dy+=4){const v=dy/high,w=Math.floor(7+v*40);c.globalAlpha=.095*(1-v*.78);r(c,kind==='amber'?'#9a7454':'#536f8a',x+20-w/2,y+9+dy,w,4);}c.restore();
 r(c,'#3c3b43',x+1,183,35,1);
}
function awning(c:Pen,x:number,y:number,w:number,body:string,lit:string){poly(c,'#0c1020',[[x+5,y+3],[x+w-4,y+3],[x+w+4,y+14],[x-1,y+14]]);poly(c,body,[[x+6,y],[x+w-7,y],[x+w,y+8],[x,y+8]]);r(c,lit,x+6,y,w-13,1);r(c,body,x,y+8,w,4);r(c,lit,x,y+8,w,1);r(c,'#0c1220',x+1,y+12,w-2,2);}
function shutter(c:Pen,x:number,y:number,w:number,h:number,face='#283145'){
 frame(c,x,y,w,h,'#111523',face,'#4a4c63');for(let v=4;v<h-3;v+=4){r(c,'#1a2131',x+3,y+v,w-6,1);r(c,'#353d4d',x+3,y+v+1,w-6,1);}r(c,'#151b29',x+3,y+h-4,w-6,4);
}
function terminal(c:Pen){
 const x=167;
 // Municipal broadcast kiosk: a CRT, a narrow newsprinter, a cast-iron foot, an embossed Vector chevron.
 r(c,'#0c1320',x-11,177,23,6);r(c,'#3d4856',x-10,177,21,1);r(c,'#202c3a',x-7,155,14,23);r(c,'#495a63',x-7,154,2,22);r(c,'#121c29',x+4,154,3,23);
 poly(c,'#0b101c',[[x-17,116],[x+14,116],[x+19,121],[x+19,159],[x+14,164],[x-14,164],[x-18,160]]);
 poly(c,'#475364',[[x-16,117],[x+12,117],[x+16,121],[x+16,157],[x+12,161],[x-14,161],[x-16,158]]);
 r(c,'#263542',x-14,119,28,38);r(c,'#5d6b76',x-15,118,24,1);r(c,'#273746',x-14,158,26,2);
 frame(c,x-13,123,25,20,'#121f2e','#23474d','#397276');r(c,'#12404b',x-11,125,21,16);r(c,'#58a8a4',x-11,126,21,2);
 poly(c,'#87c4b8',[[x-9,131],[x-5,131],[x-3,134],[x,131],[x+2,131],[x-3,138]]);
 for(let i=0;i<4;i++)r(c,i%2?'#538987':'#709e98',x+1,130+i*3,8-i,1);
 r(c,'#192332',x-12,147,21,2);r(c,'#b0a490',x-9,149,11,4);r(c,'#59565a',x-8,151,8,1);r(c,'#b37670',x+10,147,2,2);
 label(c,'09',x-7,154,'#77918c');glow(c,'#188b8b',x,131,23,16,.2);
}
function bag(c:Pen){
 const x=425;
 // The rigid refuse hopper is deliberately taller: the strapped, slumped silhouette reads as a separate found object.
 r(c,'#111926',x-33,150,33,28);poly(c,'#293441',[[x-37,149],[x-6,146],[x-1,150],[x-3,178],[x-29,180]]);
 poly(c,'#404857',[[x-38,148],[x-7,145],[x,148],[x-3,151],[x-34,153]]);line(c,'#666271',x-36,149,x-6,147);
 r(c,'#54606b',x-30,154,2,17);r(c,'#374750',x-19,154,2,19);r(c,'#16232f',x-9,153,2,22);r(c,'#111823',x-29,178,4,5);r(c,'#111823',x-8,177,4,5);
 const colors={o:'#111521',s:'#3b3643',m:'#655448',h:'#a28865',l:'#b8a17b',b:'#2e2c35'};
 sprite(c,['....ooo.........','...ohsso........','...oh..so.......','..osmmmmsso.....','.osmmhmmmmso....','.ommmhmmssmso...','osmmhmmomhmmso..','osmshmomshmmso..','ossshsmomhmhso..','.omshmmosmmmsoo.','.ooohsmommsssoo.','..oosshsssmsoo..','...oooooooob....'],colors,x-8,171);
 r(c,'#b39971',x,176,2,2);r(c,'#45494f',x-1,180,3,1);
}
const word=['Г','А','Р','А','Н','Т','И','Я'];
const big:Record<string,readonly string[]>={Г:['11111','10000','10000','10000','10000','10000','10000'],А:['01110','10001','10001','11111','10001','10001','10001'],Р:['11110','10001','10001','11110','10000','10000','10000'],Н:['10001','10001','10001','11111','10001','10001','10001'],Т:['11111','00100','00100','00100','00100','00100','00100'],И:['10001','10001','10011','10101','11001','10001','10001'],Я:['01111','10001','10001','01111','00101','01001','10001']};
function kioskLetter(c:Pen,i:number,ink:string){const rows=big[word[i]];for(let y=0;y<7;y++)for(let x=0;x<5;x++)if(rows[y][x]==='1')r(c,ink,615+i*12+x*2,86+y*2,2,2);}
function kiosk(c:Pen){
 r(c,'#0a101e',591,100,144,84);r(c,'#2a2a41',595,105,134,75);r(c,'#49415b',596,110,1,68);r(c,'#302a3b',718,111,8,68);
 // Plumbing, shelves of cartridges and a copper kettle behind the counter.
 r(c,'#111725',600,112,105,47);r(c,'#293044',603,114,99,41);r(c,'#121a29',607,116,92,35);
 r(c,'#4a3746',610,120,37,15);r(c,'#5f4c54',608,134,40,2);r(c,'#4f484c',608,143,41,2);
 for(let i=0;i<10;i++){const x=611+i%5*7,y=i<5?126:138;r(c,['#69656a','#817567','#66556b','#58585e'][i%4],x,y,4,5);r(c,'#929084',x+1,y-1,2,1);r(c,'#333747',x+1,y+2,3,1);}
 r(c,'#3a3444',650,117,17,24);vent(c,652,118,13,10);r(c,'#48535b',656,137,5,10);r(c,'#9d8670',657,137,2,4);
 r(c,'#182432',679,121,17,21);frame(c,681,124,14,14,'#182635','#346068','#6c9395');r(c,'#72ab9f',683,126,8,2);r(c,'#486d71',683,130,9,1);r(c,'#8c877c',687,135,3,1);
 r(c,'#594754',599,151,104,3);r(c,'#ae8182',600,151,100,1);r(c,'#1b2434',601,154,99,28);r(c,'#383e4f',604,158,90,17);
 for(let i=0;i<3;i++){r(c,'#242b3d',606+i*29,160,26,13);r(c,'#4b485a',607+i*29,160,24,1);}
 r(c,'#1a1b2a',705,109,18,73);shutter(c,707,114,15,40,'#2c2e42');r(c,'#493848',706,155,17,24);
 awning(c,585,101,153,'#4a344c','#a26987');for(let x=592;x<733;x+=13)r(c,'#8a5b76',x,105,4,1);
 r(c,'#0e1322',601,78,120,24);frame(c,603,80,116,23,'#302238','#3d293e','#865571');r(c,'#201724',607,83,108,18);
 for(let i=0;i<word.length;i++)kioskLetter(c,i,'#e893c3');bolt(c,605,82);bolt(c,713,82);glow(c,'#c75094',662,93,72,17,.235);
 r(c,'#4f4150',608,74,2,7);r(c,'#494250',706,74,2,7);wire(c,588,75,136,5,'#25283a');
}
function plant(c:Pen){
 // Masonry and a sawtooth boiler roof establish where the street door goes before it opens.
 poly(c,'#141b2b',[[837,184],[837,102],[858,97],[858,86],[877,80],[877,87],[906,74],[906,84],[936,71],[936,83],[957,73],[957,88],[985,84],[1049,84],[1069,100],[1121,100],[1121,184]]);
 line(c,'#4a4658',839,102,858,97);line(c,'#514958',877,87,906,74);line(c,'#524857',906,85,936,71);line(c,'#524857',936,84,957,73);
 r(c,'#2c2b3b',855,101,257,79);r(c,'#504554',855,101,257,2);r(c,'#211f2f',855,104,257,3);
 for(let row=0;row<11;row++){const y=109+row*6;r(c,'#242634',855,y,251,1);for(let x=858+row%2*11;x<1106;x+=22)r(c,'#242634',x,y-5,1,5);}
 pipe(c,847,110,6,71,true,'rust');pipe(c,1064,108,7,70,true,'rust');pipe(c,857,151,115,5,false,'rust');
 for(const x of [876,901,926]){
  frame(c,x-3,108,23,30,'#0e1625','#44414c','#6b5b61');r(c,'#182333',x,113,18,22);r(c,'#263847',x+1,114,16,19);r(c,'#4a525b',x+1,114,6,1);r(c,'#111b29',x+8,113,2,22);r(c,'#121b29',x,124,18,2);r(c,'#59505a',x-3,137,23,2);
 }
 r(c,'#101722',970,109,18,34);vent(c,972,112,14,22);
 frame(c,991,106,47,78,'#0b1321','#394151','#60606b');frame(c,995,110,38,72,'#141c2b','#283444','#55606c');r(c,'#343f49',997,112,31,39);r(c,'#202c3a',997,153,31,26);
 frame(c,1003,117,19,14,'#111b2b','#304551','#657885');r(c,'#708186',1005,120,14,2);r(c,'#151e2c',1011,118,1,11);r(c,'#252e41',1006,122,14,2);
 r(c,'#141d2b',1022,147,3,11);r(c,'#9b9383',1021,147,5,2);frame(c,1035,138,8,17,'#111923','#465762','#8c8586');r(c,'#a6cdb7',1037,140,4,3);
 frame(c,986,92,53,12,'#0f1724','#392e3b','#775967');label(c,'ТЕПЛО 09',995,95,'#c49382');
 r(c,'#68616a',991,180,44,2);r(c,'#353941',990,182,46,2);vent(c,1079,129,23,19);
}
function streetPlate(c:Pen){
 // Fixed world architecture leaves deliberate alleys (down to the horizon) between larger silhouettes.
 const bays:readonly [number,number,number][]=[[5,113,67],[88,107,119],[238,94,108],[350,123,119],[494,98,74],[732,109,81]];
 for(let i=0;i<bays.length;i++){const [x,y,w]=bays[i];r(c,'#101726',x,y,w,184-y);r(c,['#292d40','#252e40','#292e3c','#303041'][i%4],x+2,y+1,w-5,182-y);r(c,'#4c4659',x-2,y,w+3,2);r(c,'#353747',x-2,y+3,w+3,3);dap(c,'#3e3d4c',x+3,y+9,w-9,Math.max(8,167-y),32,i+114);
  if(i!==1)shutter(c,x+10,y+13,w-21,169-y, i===3?'#303344':'#2c3242');if(i%2===0){pipe(c,x+w-8,y+6,4,174-y,true);r(c,'#353744',x+3,179,w-6,2);}}
 // Start of the block: a partly torn street number, adverts and a terminal that lights the walker.
 frame(c,98,121,36,23,'#171c29','#39414d','#68717a');label(c,'Р-09',106,126,'#a5a5a1');r(c,'#586170',103,136,24,1);
 for(const [x,y,col] of [[107,155,'#716469'],[118,152,'#5c6972'],[95,149,'#5a505c']] as const){r(c,col,x,y,8,12);r(c,'#36394b',x+1,y+3,6,1);r(c,'#36394b',x+1,y+6,4,1);r(c,'#2b3041',x+5,y+10,3,2);}
 pipe(c,93,110,106,3);vent(c,191,131,13,20);terminal(c);
 // Two runs of overhead cable and hand-painted waymarks lead between hotspots without a web interface.
 for(const z of [[16,84,195,14],[211,84,157,10],[358,93,131,12],[474,92,132,9],[699,75,159,21],[850,91,131,7]] as const){wire(c,z[0],z[1],z[2],z[3],'#111625');wire(c,z[0],z[1]+2,z[2],z[3]+2,'#2a2c41');}
 frame(c,249,99,68,12,'#111824','#343240','#555463');label(c,'РЕМОНТ',257,102,'#95848b');r(c,'#474653',291,104,18,1);r(c,'#594a55',291,106,8,1);
 r(c,'#655663',288,137,17,2);r(c,'#655663',295,134,3,8);line(c,'#807080',304,137,299,132);
 frame(c,356,130,15,19,'#171b28','#474354','#62606e');label(c,'4',362,135,'#928b84');bag(c);
 r(c,'#141b29',462,160,19,23);vent(c,463,162,17,13);pipe(c,473,145,3,16,true);
 frame(c,505,103,48,10,'#17212d','#353c49','#686b70');label(c,'ХИМЧИСТКА',512,105,'#89928f');r(c,'#575966',505,162,21,2);
 kiosk(c);vent(c,746,117,25,18);vent(c,779,123,20,15);pipe(c,737,149,64,5,false,'cyan');
 // Distant public walkway → street lights foreground → asphalt.
 plant(c);lamp(c,29,88,'amber');lamp(c,363,94,'cold');lamp(c,782,93,'cold');
 road(c);for(const [x,y,w] of [[54,188,44],[170,192,43],[387,188,25],[426,194,28],[657,189,63],[797,193,32],[912,191,67],[1014,188,31]] as const)puddle(c,x,y,w,x+7);
}
function commuters(c:Pen,camera:number,t:number,reduce:boolean){
 // Walkers are two depth levels behind the player (9-pixel bodies, muted clothes).
 for(const b of [108,470,793]){
  const screen=b-camera*.49;if(screen>388||screen<-140)continue;
  for(let k=0;k<2;k++){const phase=mod(Math.floor(t/(k?8:6))+k*77+b,221);const x=Math.round(screen+10+(reduce?24+k*64:(phase>110?220-phase:phase)));const foot=!reduce&&Math.floor(t/15+k)%2===1?1:0;
   r(c,'#68606c',x,58,2,2);r(c,k?'#434355':'#4d505d',x-1,60,4,5);r(c,'#282e41',x-1-foot,65,2,3);r(c,'#363c4d',x+1+foot,65,2,3);r(c,'#393e50',x-2,64,7,1);}
 }
}
function wetBounce(c:Pen,worldX:number,cam:number,y:number,width:number,color:string,t:number,id:number){const x=worldX-cam;if(x< -width||x>W+width)return;c.save();const alpha=c.globalAlpha;for(let j=0;j<7;j++){const n=rnd(j,id),off=Math.round(Math.sin((t+j*11)/32)*2);c.globalAlpha=alpha*(8-j)/25;r(c,color,x+off-(width-j*2)*.5+(n%9)-4,y+j,Math.max(2,width-j*3-(n%11)),1);}c.restore();}
function steam(c:Pen,x:number,y:number,t:number,n:number){c.save();for(let j=0;j<n;j++){const age=mod(t*.43+j*12,37);const side=Math.round(Math.sin((age+j*8)*.26)*(1+age*.12));c.globalAlpha=Math.max(.045,.19-age/230);r(c,'#9ba8bd',x+side,y-age,2+Math.floor(age/9),1+Math.floor(age/17));}c.restore();}
function rain(c:Pen,cam:number,t:number){
 for(let i=0;i<62;i++){const n=rnd(i,53),d=rnd(i,77),speed=i%3+1,age=t*speed;const x=Math.floor(mod(n%440+cam*-.68-age*.35,423))-17,y=mod(d%257+age,232)-20;if(i%4!==1&&y>174)continue;const ink=i%4===0?'#485367':i%3===0?'#343d52':'#292f42';line(c,ink,x,y,x-1,y+(speed===3?4:2));}
 for(let i=0;i<8;i++){const n=rnd(i,168),age=mod(Math.floor(t)+i*11,36);if(age>10)continue;const x=Math.floor(mod(n+Math.floor(t/36)*17-cam,414))-12,y=186+(n>>>8)%13;
  r(c,'#47566b',x-1-Math.floor(age/4),y,2,1);if(age>2)r(c,'#3a4558',x+Math.floor(age/4),y,2,1);if(age<3)r(c,'#667184',x,y-2,1,1);}
}
export function paintActOneStreet(c:Pen,camera:number,tick:number,reduce:boolean,afterStorm:boolean|number=false,doorReady=false){
 const cam=Math.round(clamp(camera,0,nearW-W)),t=reduce?0:Math.floor(tick),heat=clamp(typeof afterStorm==='number'?afterStorm:afterStorm?1:0,0,1);
 c.save();c.imageSmoothingEnabled=false;
 staticStrip(c,'a1-sky-v1',616,H,Math.round(cam*.19),skyline);staticStrip(c,'a1-blocks-v1',928,H,Math.round(cam*.49),buildings);commuters(c,cam,t,reduce);
 if(!reduce){const x=mod(Math.floor(t*.35)-Math.round(cam*.16),610)-140;const y=54+Math.floor(mod(t,1200)/400);r(c,'#343650',x,y,8,1);r(c,'#65546e',x+2,y-1,5,1);r(c,'#aa6a73',x+7,y,1,1);}
 staticStrip(c,'a1-street-v1',nearW,H,cam,streetPlate);
 // Low-intensity animations are tightly restricted to the actual material that emits the light.
 c.save();c.translate(-cam,0);
 if(cam+W>=1034&&cam<=1045){
  // Lock state is present on the object even with the world prompt hidden.
  r(c,doorReady?'#a7d9b6':'#a66c73',1037,140,4,3);
  r(c,'#202c3d',1036,150,6,3);r(c,'#8f9b99',1037,151,4,1);
  if(doorReady)glow(c,'#6abca1',1039,142,6,5,.22);
 }
 if(!reduce){const phase=mod(t,240);if(phase>=213&&phase<231&&cam+W>697&&cam<711){
  const off=phase<221||phase>=225; c.save();c.globalAlpha=off?.9:.46;kioskLetter(c,7,'#59344f');c.restore();
  if(phase===213||phase===214||phase===225){r(c,'#9bc9d2',708,99,1,2);r(c,'#719da9',710,102,2,1);glow(c,'#68a5c5',708,99,6,5,.25);}
 }if(cam<207){r(c,'#416c73',156,128+mod(Math.floor(t/10),12),9,1);}if(cam+384>462&&cam<480)steam(c,472,146,t,4);if(cam+384>640&&cam<656)steam(c,656,136,t*.6,3);}
 if(heat>0&&cam+W>873){c.save();c.globalAlpha=heat;for(const x of [876,901,926]){r(c,'#885240',x+1,114,16,19);r(c,'#df8e56',x+2,120,14,13);r(c,'#f4b570',x+3,128,12,5);r(c,'#31303a',x+8,113,2,22);r(c,'#38323a',x,124,18,2);glow(c,'#f19043',x+8,126,23,18,.28);}c.restore();}
 c.restore();
 wetBounce(c,48,cam,187,27,'#ae8463',t,5);wetBounce(c,167,cam,190,19,'#599b9b',t,2);wetBounce(c,666,cam,185,68,'#b96496',t,50);wetBounce(c,797,cam,188,17,'#678fa5',t,10);
 if(heat>.01){c.save();c.globalAlpha=heat;for(const x of [885,910,935])wetBounce(c,x,cam,187,23,'#cf8763',t,31);c.restore();}
 if(!reduce)rain(c,cam,t);c.restore();
}
/**
 * A black tape leader, with a few almost-black oxide flecks. The actual
 * typewritten cards are overlaid by the client; no premature REC or title.
 */
export function paintActOnePrologue(c:Pen,beat:number,tick:number,reduce:boolean){
 c.save();c.imageSmoothingEnabled=false;r(c,'#05060b',0,0,W,H);
 // Subtle dark steel tape-deck deck housing at top & bottom framing the archival leader.
 r(c,'#0b0d16',0,0,W,26);r(c,'#1a2130',0,26,W,1);
 r(c,'#0b0d16',0,H-26,W,26);r(c,'#1a2130',0,H-27,W,1);
 // Film grain + occasional VHS hairline
 if(!reduce){
  const phase=Math.floor(tick/6);
  for(let i=0;i<36;i++){
   const n=rnd(i,phase+71);r(c,i%4?'#0c0e17':'#141825',n%W,27+(n>>>12)%(H-54),1+(n%5===0?1:0),1);
  }
  if(phase%29===11){const n=rnd(phase,19);r(c,'#202838',n%258,30+(n>>>10)%(H-60),14+n%42,1);}
 }
 // Diegetic 3-beat tape-deck boot sequence (all integer pixels, deterministic under reduced motion).
 if(beat<=0){
  // Beat 0: cassette shell seating downward into the dark bay + standby cyan slit.
  const drop=reduce?0:Math.max(0,18-Math.floor(tick/2));
  r(c,'#111521',122,34+drop,140,20);r(c,'#252f42',124,36+drop,136,16);
  r(c,'#151b29',138,40+drop,108,8);r(c,'#6e8794',152,43+drop,80,2);
  r(c,'#549aa6',18,10,6,3);r(c,'#2a3b48',26,10,24,3);
 }else if(beat===1){
  // Beat 1: dual magnetic reels spinning up symmetrically + live VU meter segments along bottom.
  const spin=reduce?0:Math.floor(tick/3);
  for(const rx of [68,W-68]){
   r(c,'#141926',rx-16,H/2-16,32,32);r(c,'#242e40',rx-13,H/2-13,26,26);r(c,'#0d111b',rx-7,H/2-7,14,14);
   const spoke=spin%4;
   r(c,'#586e7d',spoke%2?rx-11:rx-1,spoke%2?H/2-1:H/2-11,spoke%2?22:2,spoke%2?2:22);
   r(c,'#8aa0aa',rx-2,H/2-2,4,4);
  }
  const bars=reduce?6:4+((Math.floor(tick/4)*5+rnd(tick>>2,13))%9);
  for(let b=0;b<12;b++){
   const lit=b<bars;
   r(c,lit?(b>=9?'#c85f6b':'#66a8b2'):'#182030',132+b*10,H-17,7,5);
  }
 }else{
  // Beat 2: REC tally lamp flaring + warm amber interrogation lamp bleed awakening at center.
  const pulseOn=reduce||tick%24<16;
  r(c,pulseOn?'#e06878':'#4f2732',18,9,7,5);r(c,'#b87c86',29,10,18,3);
  const warmH=reduce?36:Math.min(54,10+Math.floor((tick%160)*0.7));
  c.save();c.globalAlpha=0.14;
  r(c,'#8a593a',W/2-76,H/2-Math.floor(warmH/2),152,warmH);
  c.globalAlpha=0.09;
  r(c,'#c78858',W/2-42,H/2-Math.floor(warmH/3),84,Math.floor(warmH*2/3));
  c.restore();
  for(let b=0;b<12;b++){
   const lit=b<(reduce?8:7+(tick>>2)%4);
   r(c,lit?(b>=9?'#d66a74':'#84b8be'):'#182030',132+b*10,H-17,7,5);
  }
 }
 c.restore();
}
