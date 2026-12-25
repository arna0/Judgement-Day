/** Four Heat utility sets. Walkable silhouettes are taken directly from simulation geometry. No gameplay state here. */
import {type Pen,clamp,mod,rnd,rect as r,line,poly,oval,glow,dap,bolt,label,wire,frame,vent,pipe,staticStrip} from './act-one-ink.ts';
export type ActOneRoomArt={width:number;floor:number;exitX:number;platforms:readonly {x:number;y:number;w:number}[];cover:readonly {x:number;y:number;w:number;h:number}[]};
const rooms=[
 {deep:'#101927',wall:'#25313f',face:'#334650',rim:'#74858a',light:'#9ac9be',trim:'#456d71',name:'ШЛЮЗ'},
 {deep:'#151527',wall:'#2c2a40',face:'#3b3651',rim:'#837892',light:'#b0a6c7',trim:'#746580',name:'ДОЗОР'},
 {deep:'#121c27',wall:'#26363d',face:'#35494a',rim:'#7f8c7d',light:'#d6af76',trim:'#938467',name:'ЩИТ 3'},
 {deep:'#1b1926',wall:'#3f3038',face:'#544047',rim:'#958078',light:'#df9d73',trim:'#93635a',name:'КОТЕЛ'},
] as const;
const ink='#101520';
type Palette=typeof rooms[number];
function stencilled(c:Pen,x:number,y:number,text:string,p:Palette){frame(c,x,y,text.length*4+12,12,'#131822',p.face,p.trim);label(c,text,x+6,y+4,p.rim);}
function valve(c:Pen,x:number,y:number,rx:number,color:string){oval(c,'#141c28',x+1,y+1,rx+2,rx+2);oval(c,color,x,y,rx,rx);oval(c,'#273440',x,y,Math.max(1,rx-2),Math.max(1,rx-2));line(c,color,x-rx+1,y,x+rx-1,y);line(c,color,x,y-rx+1,x,y+rx-1);r(c,'#bc9a81',x-1,y-1,3,3);}
function lamp(c:Pen,x:number,y:number,w:number,col:string,tint:string){r(c,'#101420',x-3,y-4,w+6,7);r(c,'#4a4855',x-2,y-4,w+4,1);r(c,col,x,y,w,2);for(let i=4;i<w;i+=9)r(c,'#46505a',x+i,y,1,2);glow(c,tint,x+w/2,y+2,w*.8,13,.19);}
function beam(c:Pen,x:number,y:number,w:number,h:number,col:string){c.save();c.globalCompositeOperation='lighter';for(let k=0;k<h;k+=3){const p=k/h,len=Math.round(w*(.36+p*.7));c.globalAlpha=.096*(1-p*.8);r(c,col,x-len/2,y+k,len,3);}c.restore();}
function pillar(c:Pen,x:number,y:number,h:number,p:Palette){r(c,'#101722',x+2,y+1,14,h);r(c,p.face,x,y,10,h);r(c,p.trim,x+1,y,2,h);r(c,'#242936',x+6,y,2,h);for(let d=9;d<h-4;d+=35){r(c,'#202632',x-2,y+d,15,3);r(c,p.trim,x-2,y+d,15,1);bolt(c,x+2,y+d+4);}}
function bricks(c:Pen,x:number,y:number,w:number,h:number,base:string,mortar:string){r(c,base,x,y,w,h);for(let row=0;row<h/6;row++){const at=y+row*6;r(c,mortar,x,at,w,1);for(let q=15+(row%2)*9;q<w;q+=22)r(c,mortar,x+q,at+1,1,Math.min(5,y+h-at-1));}}
function backdrop(c:Pen,w:number,p:Palette){
 r(c,p.deep,0,0,w,216);r(c,'#101320',0,0,w,25);r(c,'#191d2b',0,24,w,12);r(c,p.wall,0,37,w,146);
 for(let x=-12,i=0;x<w;x+=64,i++){
  r(c,p.face,x,39,58,3);r(c,'#202432',x+4,47,55,97);r(c,p.wall,x+5,48,53,95);r(c,'#202632',x+3,153,58,26);
  r(c,'#242b36',x+62,40,2,139);for(const yy of [48,143,177]){r(c,p.face,x+6,yy,2,1);r(c,'#1a222e',x+55,yy,2,1);}
  dap(c,p.face,x+7,54,46,80,15,i*7+63);
 }
 r(c,'#101621',0,23,w,5);r(c,'#393948',0,23,w,1);r(c,'#0c131f',0,177,w,7);r(c,'#5a535b',0,179,w,1);
}
function floor(c:Pen,w:number,y:number,p:Palette,id:number){
 r(c,'#101621',0,y,w,32);r(c,p.rim,0,y,w,1);r(c,'#444550',0,y+1,w,2);r(c,'#242b37',0,y+3,w,5);r(c,'#333946',0,y+8,w,2);r(c,'#131a26',0,y+10,w,13);
 for(let x=0;x<w;x+=21){r(c,'#141c27',x+2,y+3,13,2);r(c,'#384250',x+1,y+5,15,1);r(c,'#525260',x+1,y+1,2,1);}
 pipe(c,0,y+19,w,7,false,id===3?'rust':'steel');
 for(let x=8;x<w;x+=78){r(c,'#0b111b',x,y+11,36,5);r(c,'#343844',x,y+11,36,1);for(let j=3;j<34;j+=5)r(c,'#353e4a',x+j,y+12,1,3);}
}
function hatch(c:Pen,x:number,y:number,p:Palette,index:number){const top=y-64;
 // Offset bevels cut the corners of a chunky pressure door, not another floating HUD label.
 poly(c,'#111622',[[x-22,top+7],[x-14,top],[x+13,top],[x+21,top+7],[x+21,y],[x-22,y]]);
 poly(c,p.face,[[x-19,top+9],[x-13,top+3],[x+11,top+3],[x+18,top+8],[x+18,y-1],[x-19,y-1]]);
 poly(c,'#202936',[[x-14,top+12],[x-10,top+7],[x+9,top+7],[x+13,top+11],[x+13,y-2],[x-14,y-2]]);
 r(c,p.rim,x-12,top+8,22,1);r(c,'#383d48',x-12,top+13,22,43);r(c,'#222b37',x-10,top+17,18,35);r(c,p.face,x-9,top+19,15,4);r(c,p.trim,x-15,top+15,1,27);r(c,p.trim,x+12,top+15,1,27);
 r(c,p.light,x-6,top-2,13,2);glow(c,p.light,x,top-1,14,6,.12);r(c,'#171f2b',x+5,top+37,3,9);r(c,'#918880',x+5,top+38,4,2);
 r(c,'#6b6268',x-15,y-3,30,2);r(c,'#979081',x-17,y-1,33,1);label(c,String(index+1).padStart(2,'0'),x-4,top+25,'#777987');
}
function ducts(c:Pen,w:number,p:Palette){for(let x=0;x<w;x+=69){r(c,'#121a25',x,31,66,12);r(c,'#37414b',x+1,32,64,9);r(c,p.trim,x+1,32,64,1);r(c,'#29343e',x+1,39,64,2);r(c,'#202733',x+64,31,3,12);}}
function sluice(c:Pen,w:number,p:Palette){
 ducts(c,w,p);pipe(c,0,52,w-30,6,false,'cyan');pipe(c,33,57,8,120,true,'cyan');pipe(c,0,72,99,6);pipe(c,89,73,7,57,true);
 // An iris access bulkhead and a puddled wash station. Visually a short, tightly packed airlock.
 for(const x of [69,327]){poly(c,'#121c29',[[x-23,91],[x-12,80],[x+12,80],[x+24,92],[x+24,131],[x+12,141],[x-12,141],[x-23,130]]);
  poly(c,'#42505b',[[x-21,93],[x-10,83],[x+10,83],[x+21,93],[x+21,128],[x+9,138],[x-10,138],[x-21,127]]);oval(c,'#1c2c39',x,111,16,19);oval(c,'#30434b',x,110,11,13);
  line(c,'#566971',x-11,102,x+4,117);line(c,'#22333f',x+10,99,x-10,122);r(c,'#718080',x-5,105,4,1);bolt(c,x-16,89);bolt(c,x+13,130);
 }
 pipe(c,121,70,130,10,false,'rust');pipe(c,121,74,8,62,true,'rust');pipe(c,240,72,8,101,true,'rust');valve(c,244,130,8,'#866469');
 pipe(c,127,142,78,5,false,'cyan');pipe(c,191,144,5,25,true,'cyan');r(c,'#688491',186,167,12,2);
 frame(c,159,89,58,29,'#101923','#2c3b44','#627075');label(c,'ШЛЮЗ',165,95,'#97a69e');label(c,'L-01',165,106,'#6f8283');vent(c,187,93,22,19);
 for(const x of [86,282,397]){lamp(c,x,45,25,'#9fbeb5','#528581');beam(c,x+13,47,57,107,'#46706e');}
 pillar(c,376,55,117,p);vent(c,272,87,27,23);stencilled(c,10,145,'09',p);
}
function monitor(c:Pen,x:number,y:number,w:number,h:number,idx:number){frame(c,x,y,w,h,'#0c1420','#383d4f','#6b687d');r(c,'#142434',x+3,y+3,w-6,h-6);r(c,idx%2?'#293f52':'#2a3c47',x+4,y+4,w-8,h-8);
 const display=idx%3;if(display===0){line(c,'#4c6473',x+5,y+h-7,x+w*.5,y+6);line(c,'#425a69',x+w-6,y+h-7,x+w*.6,y+6);r(c,'#192b38',x+w*.5,y+9,3,h-15);}
 else if(display===1){for(let j=0;j<3;j++){r(c,'#577076',x+6,y+7+4*j,w-13-j*2,1);}r(c,'#8f8f83',x+w-8,y+h-6,2,1);}
 else{for(let j=0;j<10;j++){const n=rnd(j,69);r(c,'#4d6575',x+6+n%Math.max(1,w-14),y+6+(n>>>12)%Math.max(1,h-13),3,1);}}
 r(c,'#7a6b72',x+w-6,y+h-3,2,1);
}
function watch(c:Pen,w:number,p:Palette){
 pipe(c,0,40,w,5);wire(c,56,49,191,23,'#1a1d2e');wire(c,54,49,194,20,'#4b4056');wire(c,244,53,175,13,'#262336');
 // This is a wall of active glass looking into adjacent surveillance booths, not a second walkable tier.
 for(let k=0;k<4;k++){const x=25+k*157;frame(c,x,63,132,55,'#141724','#3c384d','#696278');r(c,'#1c2336',x+4,68,124,45);
  for(let j=0;j<3;j++){monitor(c,x+8+j*39,75,34,23,k*3+j);r(c,'#4a4055',x+10+j*39,104,29,3);r(c,'#2e3042',x+13+j*39,108,23,3);}
  for(let j=0;j<3;j++)r(c,'#353746',x+j*41+3,69,2,44);
  r(c,'#515265',x+4,112,122,1);r(c,'#2a293c',x+4,114,124,3);
 }
 for(let x=33;x<w-50;x+=104){vent(c,x,135,28,18);r(c,'#333143',x+33,137,13,32);r(c,'#65576d',x+36,142,7,1);}
 stencilled(c,85,47,'ДОЗОР 02',p);for(const x of [62,320,545]){lamp(c,x,47,18,'#a7a4ba','#77618e');beam(c,x+9,50,48,96,'#6b5878');}pillar(c,489,44,130,p);
}
function cabinet(c:Pen,x:number,y:number,w:number,h:number,p:Palette,k:number){frame(c,x,y,w,h,'#111c26',p.face,p.trim);r(c,'#29373c',x+3,y+4,w-6,h-8);r(c,'#1c2932',x+5,y+6,w-10,16);r(c,'#4b5555',x+7,y+8,w-15,12);
 // Dial arc / breaker; a vertical column of old Bakelite fuses beneath it.
 oval(c,'#b0a992',x+12,y+13,5,4);line(c,'#51484c',x+12,y+15,x+14-(k%4),y+11);
 for(let yy=26;yy<h-8;yy+=9){r(c,'#1c2a32',x+5,y+yy,w-10,6);for(let d=0;d<3;d++){r(c,d===k%3?'#6b776f':'#535e5b',x+7+d*5,y+yy+1,3,3);r(c,'#899082',x+7+d*5,y+yy+1,2,1);}}
 r(c,'#18252d',x+w-6,y+23,2,11);r(c,'#919082',x+w-6,y+22,2,3);
}
function switchroom(c:Pen,w:number,p:Palette){
 ducts(c,w,p);for(let x=22;x<w-40;x+=154){pipe(c,x,46,109,4,false,'cyan');pipe(c,x+104,46,5,24,true,'cyan');}
 for(let k=0;k<12;k++){const x=20+k*68;cabinet(c,x,71,28,96,p,k);cabinet(c,x+30,80,27,87,p,k+2);if(k%3===1)stencilled(c,x,59,`Ш-${String(k).padStart(2,'0')}`,p);}
 for(const x of [85,312,622]){lamp(c,x,47,28,'#bfc1a5','#739386');beam(c,x+14,49,55,117,'#65776a');}pillar(c,380,53,126,p);
 // Amber index glass and mechanical printer: the upper path leads to a
 // specific signed receipt, not a generic glowing security terminal.
 const x=557,y=118;pipe(c,x-4,y-19,6,18,true);pipe(c,x+10,y-14,4,11,true,'rust');
 r(c,'#131b25',x-18,y-34,40,24);frame(c,x-19,y-35,40,23,'#181c23','#776650','#c5a576');
 frame(c,x-17,y-33,24,15,'#302a29','#bb8c48','#ecc579');r(c,'#d5a659',x-15,y-30,20,8);
 label(c,'23:00',x-14,y-29,'#48332c');r(c,'#6d593e',x-16,y-20,21,1);
 r(c,'#4c4944',x+9,y-31,9,10);label(c,'88',x+10,y-29,'#e0ca97');
 r(c,'#2c2a2e',x-17,y-16,32,3);r(c,'#bc9c6d',x-16,y-16,11,1);r(c,'#22242b',x+7,y-17,12,4);
 r(c,'#95816c',x-12,y-11,24,2);glow(c,'#b58943',x-4,y-25,20,14,.19);
 // A shutter below the switchboard has a legitimate service alcove behind it.
 frame(c,324,141,34,43,'#121925','#33424a','#647679');r(c,'#18232f',327,145,28,38);
 label(c,'ДЕЖ',330,136,'#90927d');
}
function furnace(c:Pen,x:number,y:number,w:number,h:number,k:number){
 // Curved riveted pressure body with a sight glass and large insulated feed pipes.
 const side=y+h*.2,base=y+h;
 poly(c,'#141823',[[x+5,base],[x,side+5],[x+4,y+12],[x+12,y+4],[x+w*.4,y],[x+w*.7,y+2],[x+w-8,y+9],[x+w-1,side],[x+w-2,base]]);
 poly(c,'#574047',[[x+5,base-1],[x+3,side+4],[x+7,y+12],[x+13,y+7],[x+w*.42,y+3],[x+w*.65,y+5],[x+w-10,y+10],[x+w-5,side],[x+w-6,base-1]]);
 r(c,'#40323e',x+5,side,w-12,base-side);r(c,'#593e45',x+10,side+1,w*.38,base-side-1);r(c,'#63474a',x+13,side+2,w*.15,base-side-3);r(c,'#372d38',x+w-16,side,7,base-side);
 for(let row=0;row<3;row++){const yy=Math.round(side+4+row*(base-side-12)/3);r(c,'#292631',x+4,yy,w-9,3);r(c,'#776059',x+4,yy,w-10,1);for(let xx=x+8;xx<x+w-7;xx+=10)r(c,'#856e65',xx,yy+1,2,1);}
 const px=x+Math.round(w*.55),py=y+Math.round(h*.5);oval(c,'#231e2a',px,py,11,13);oval(c,'#746159',px,py,9,11);oval(c,'#332b35',px,py,7,9);oval(c,'#9d674e',px,py+1,4,7);r(c,'#dda279',px-1,py+1,3,6);r(c,'#382e37',px-5,py,11,2);glow(c,'#9e553d',px,py,15,17,.17);
 pipe(c,x+Math.round(w*.25),y-11,9,18,true,'rust');r(c,'#302934',x+6,base-1,16,4);r(c,'#302934',x+w-24,base-1,16,4);
 label(c,`K-${k+1}`,x+14,Math.round(base)-12,'#b28b77');
}
function boiler(c:Pen,w:number,p:Palette){
 bricks(c,0,48,w,130,'#322b34','#2a2630');pipe(c,0,44,w,10,false,'rust');pipe(c,0,65,w,4,false,'rust');
 for(const [x,y,sw,sh,k] of [[20,82,65,87,0],[117,73,74,94,1],[229,83,74,83,2],[331,65,85,106,3],[468,79,72,88,4],[559,79,56,87,5]] as const)furnace(c,x,y,sw,sh,k);
 for(const x of [93,213,446]){pipe(c,x,57,9,102,true,'rust');pipe(c,x-10,101,23,5,false,'rust');valve(c,x+5,108,6,'#927372');}
 r(c,'#151a25',618,74,36,106);pipe(c,640,65,10,110,true,'rust');pipe(c,617,157,10,21,true,'rust');pipe(c,618,156,27,6,false,'rust');
 // A packing bench, open ribbed military transit case and displaced foam.
 // Two frames of dented copper and a forked blue fracture have the same
 // silhouette as the close-up. A boot heel left black tread across the insert.
 const bx=570,by=166;
 r(c,'#171b24',bx-28,by+1,53,4);r(c,'#7e6960',bx-27,by,51,2);r(c,'#4a4547',bx-26,by+2,49,2);
 for(const leg of [bx-23,bx+20]){r(c,'#1c202a',leg,by+4,4,14);r(c,'#5c5757',leg+1,by+4,1,13);r(c,'#82716b',leg-1,by+16,6,1);}
 line(c,'#41424a',bx-22,by+13,bx+19,by+11);
 poly(c,'#141a23',[[bx-21,by-11],[bx-23,by-24],[bx-20,by-27],[bx+11,by-27],[bx+15,by-14],[bx+12,by-9]]);
 poly(c,'#706e60',[[bx-20,by-11],[bx-21,by-23],[bx-19,by-25],[bx+10,by-25],[bx+12,by-14],[bx+10,by-11]]);
 poly(c,'#383c3c',[[bx-18,by-13],[bx-20,by-22],[bx+9,by-22],[bx+10,by-15],[bx+8,by-13]]);
 for(let k=0;k<4;k++)line(c,'#51534f',bx-16+k*6,by-21,bx-15+k*6,by-14);
 r(c,'#ada084',bx-20,by-25,29,1);r(c,'#a49379',bx+8,by-22,2,3);
 poly(c,'#181c25',[[bx-19,by-12],[bx+12,by-12],[bx+20,by-8],[bx+17,by],[bx-20,by],[bx-23,by-5]]);
 poly(c,'#828173',[[bx-18,by-12],[bx+11,by-12],[bx+18,by-8],[bx-19,by-7],[bx-21,by-8]]);
 r(c,'#272d30',bx-18,by-10,29,3);r(c,'#4c514a',bx-20,by-6,37,5);r(c,'#a59a80',bx-19,by-7,35,1);
 for(const dx of [-15,10]){r(c,'#2c3237',bx+dx,by-5,3,5);r(c,'#c2ac84',bx+dx,by-4,3,1);}
 // Broken optical ring folded into opposing halves. Boot marks run across both.
 poly(c,'#713f3b',[[bx-12,by-15],[bx-7,by-17],[bx-1,by-15],[bx+1,by-11],[bx-8,by-9],[bx-13,by-11]]);
 line(c,'#c99263',bx-12,by-14,bx-7,by-16);line(c,'#c99263',bx-7,by-16,bx-4,by-15);
 r(c,'#51717a',bx-10,by-14,6,3);line(c,'#bbd3c2',bx-10,by-14,bx-6,by-13);
 r(c,'#1e2831',bx-8,by-14,1,3);line(c,'#cea17a',bx+1,by-10,bx+5,by-13);r(c,'#759fa1',bx+2,by-12,3,1);
 for(let t=0;t<3;t++){r(c,'#303133',bx-3+t*3,by-14+t,2,2);r(c,'#262a2a',bx+t*3,by-14+t,2,1);}
 r(c,'#aab9a9',bx+12,by-9,2,1);r(c,'#5a676d',bx+22,by-2,2,1);
 stencilled(c,266,55,'ТЕПЛО 09',p);for(const x of [55,342,559]){lamp(c,x,47,16,'#d2aa88','#ad6f51');beam(c,x+9,54,53,99,'#935a43');}
}
function platform(c:Pen,q:{x:number;y:number;w:number},p:Palette,k:number){
 const {x,y,w}=q;
 // Only these catwalk lips have uninterrupted bright tops; decorative grids are darker.
 r(c,'#121824',x-1,y,w+2,8);r(c,p.rim,x,y,w,2);r(c,'#45505b',x,y+2,w,2);r(c,'#2b3341',x+2,y+4,w-4,2);
 for(let j=3;j<w-5;j+=7){r(c,'#26303a',x+j,y+1,4,1);r(c,'#656971',x+j,y+3,2,1);}
 for(let j=5;j<w-10;j+=28){line(c,'#394552',x+j,y+10,x+j+7,y+5);line(c,'#394552',x+j+7,y+5,x+j+13,y+10);r(c,'#26313e',x+j,y+10,14,1);}
 if(w>60&&k!==3){for(const xx of [x+9,x+w-11]){r(c,'#414a54',xx,y-9,2,9);r(c,'#2e3743',xx+1,y-8,1,7);}r(c,'#49505c',x+9,y-10,w-18,1);}
}
function crate(c:Pen,b:{x:number;y:number;w:number;h:number},p:Palette,i:number){const {x,y,w,h}=b;frame(c,x,y,w,h,'#11151e','#39414b',p.rim);r(c,'#2a333d',x+3,y+3,w-6,h-7);r(c,'#4b5259',x+4,y+4,w-8,2);
 // Recessed, stamped X bracing. Side straps bend around real cover bounds.
 line(c,'#404953',x+4,y+6,x+w-6,y+h-6);line(c,'#444a54',x+w-5,y+6,x+5,y+h-6);
 for(const dx of [5,w-9]){r(c,'#565963',x+dx,y+2,2,h-4);r(c,'#252a34',x+dx+2,y+4,1,h-7);}
 r(c,'#131a23',x+4,y+h-4,w-8,3);r(c,'#716b66',x+w/2-4,y+5,8,3);r(c,i%2?'#a19a83':'#969a90',x+w/2-3,y+5,4,1);
}
function steam(c:Pen,x:number,y:number,t:number){c.save();for(let j=0;j<6;j++){const age=mod(t*.34+j*11,41),dx=Math.sin((age+j*3)*.25)*(2+age*.09);c.globalAlpha=.20*(1-age/43);r(c,'#b6b5c1',x+dx,y-age,2+Math.floor(age*.14),2+Math.floor(age*.06));}c.restore();}
export function paintActOneRoom(c:Pen,index:number,room:ActOneRoomArt,camera:number,tick:number,reduce:boolean){
 const id=Math.round(clamp(index,0,3)),p=rooms[id],w=Math.max(384,Math.round(room.width)),cam=Math.round(clamp(camera,0,w-384)),t=reduce?0:Math.floor(tick);
 c.save();c.imageSmoothingEnabled=false;
 // Caveat: dimensions/exit are part of the cache key so an editor can move the door without stale art.
 staticStrip(c,`a1-heat-${id}:${w}:${room.floor}:${room.exitX}`,w,216,cam,g=>{backdrop(g,w,p);[sluice,watch,switchroom,boiler][id](g,w,p);g.save();g.globalAlpha=.24;r(g,'#070a14',0,25,w,room.floor-25);g.restore();hatch(g,room.exitX,room.floor,p,id);floor(g,w,room.floor,p,id);});
 c.translate(-cam,0);
 if(!reduce){if(id===0){steam(c,191,166,t);steam(c,95,125,t*.8+5);}if(id===3)steam(c,447,113,t*.7);if(id===1){for(let j=0;j<4;j++){const x=34+j*157;if(x+35<cam||x>cam+384)continue;r(c,'#41586b',x+3,80+mod(Math.floor(t/11)+j*3,11),18,1);}}}
 for(let i=0;i<room.platforms.length;i++){const q=room.platforms[i];if(q.x+q.w>=cam-3&&q.x<cam+386)platform(c,q,p,i);}
 for(let i=0;i<room.cover.length;i++){const b=room.cover[i];if(b.x+b.w>=cam-3&&b.x<cam+386)crate(c,b,p,i);}
 c.restore();
}
