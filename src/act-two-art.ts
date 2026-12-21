import {ACT_TWO_TIMESTAMPS, autoWindowOpen} from './game.ts';
import {paintHeroLayer} from './hero-layer.ts';
import type {HeroFrame} from './hero-fsm.ts';
import {drawWayfinding} from './wayfinding.ts';
import {worldSky,worldUnder,worldOver} from './neon-world.ts';

type Canvas = CanvasRenderingContext2D;
type Flags = {receipt:boolean; witness:boolean};
type Scene = {
  hero?:HeroFrame;
  phase:string; room:number; x:number; y:number; facing:number; frame:number;
  chip:string; flash:number; route?:string|null; trialRoute?:string|null; simTime:number;
  trial:Flags; ledger:Flags; timestamps?:boolean; trialTimestamps?:boolean;
  chronoActive?:boolean; grounded?:boolean; drone?:boolean; vy?:number; moving?:boolean; dashTicks?:number; speakerRole?:'marat'|'other'|'none';
};
type Pt = readonly [number,number];

const S = '#0a111b', O = '#151221', C = '#95ded6', W = '#f5d799', TXT = '#f4e5bc';
function box(c:Canvas,color:string,x:number,y:number,w:number,h:number) {
  if(w<=0||h<=0)return;
  c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),Math.round(w),Math.round(h));
}
function geom(c:Canvas,color:string,p:readonly Pt[]) {
  const y0=Math.min(...p.map((a)=>a[1])),y1=Math.max(...p.map((a)=>a[1]));
  for(let y=y0;y<y1;y++){
    const xs:number[]=[];
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length],scan=y+.5;
      if((a[1]<=scan&&scan<b[1])||(b[1]<=scan&&scan<a[1]))xs.push(a[0]+(b[0]-a[0])*(scan-a[1])/(b[1]-a[1]));
    }
    xs.sort((a,b)=>a-b);
    for(let i=0;i+1<xs.length;i+=2)box(c,color,Math.ceil(xs[i]),y,Math.ceil(xs[i+1])-Math.ceil(xs[i]),1);
  }
}
function glyph(c:Canvas,lines:string[],pal:Record<string,string>,left:number,top:number,scale=1,flip=false) {
  const width=Math.max(...lines.map(r=>r.length));
  for(const [j,row] of lines.entries())for(let i=0;i<row.length;){
    const k=row[i],a=i++;
    while(i<row.length&&row[i]===k)i++;
    if(pal[k])box(c,pal[k],left+(flip?width-i:a)*scale,top+j*scale,(i-a)*scale,scale);
  }
}
function dot(c:Canvas,color:string,x:number,y:number){box(c,color,x,y,1,1)}
function grain(c:Canvas,col:string,n:number,x:number,y:number,w:number,h:number,seed:number) {
  for(let i=0;i<n;i++){
    const u=(i*i*29+i*31+seed*73)%w,v=(i*i*7+i*19+seed*53)%h;
    box(c,col,x+u,y+v,i%9===0?3:1,1);
  }
}
function bolt(c:Canvas,x:number,y:number,ink:string='#828680'){box(c,ink,x,y,2,2);dot(c,S,x+1,y+1)}
function arrow(c:Canvas,x:number,y:number,color:string,up:boolean){
  glyph(c,up?['..1..','.111.','11111','..1..','..1..']:['..1..','..1..','11111','.111.','..1..'],{1:color},x,y,1);
}
function door(c:Canvas,mode:'blue'|'magenta'|'archive',near:boolean,ready=true) {
  const plate=mode==='blue'?'#3d5275':mode==='magenta'?'#664660':'#4d615d';
  const edge=mode==='blue'?'#506a8c':mode==='magenta'?'#9c627a':'#6b8374';
  const light=ready?W:'#969ba2';
  box(c,S,349,107,34,79);box(c,plate,351,109,31,77);box(c,edge,352,110,29,4);
  box(c,'#151f2d',355,116,23,70);box(c,plate,358,119,17,65);
  box(c,'#263343',359,122,15,26);box(c,edge,360,122,13,2);
  box(c,'#242838',359,151,15,31);box(c,light,369,153,3,9);
  box(c,light,358,111,15,2);box(c,O,352,181,30,5);box(c,edge,354,183,25,1);

}
function walkway(c:Canvas,kind:'blue'|'violet'|'gray') {
  const colors=kind==='blue'?['#131b2f','#304668','#314b73','#243655','#1c2a43']:
      kind==='violet'?['#231e31','#593d62','#776278','#44324a','#36283f']:
      ['#212a2e','#4f5e5e','#6c8580','#384950','#293942'];
  box(c,colors[0],0,186,384,30);box(c,colors[2],0,186,384,2);
  box(c,colors[3],0,188,384,3);box(c,colors[1],0,191,384,2);
  for(let x=6;x<384;x+=24){
    box(c,colors[4],x,193,17,10);box(c,S,x+17,193,2,16);
    box(c,colors[3],x+2,196,9+(x%7),1);dot(c,colors[2],x+3,194);
    box(c,colors[3],x+3,203,10,1);
  }
  box(c,S,0,211,384,5);
  grain(c,colors[1],54,0,194,384,16,7);
}
function lane(c:Canvas,s:Scene,animate:boolean) {
  worldSky(c,s,!animate);
  for(let i=0;i<15;i++){
    const x=i*29-13,y=108+(i*37)%34,w=22+i%5;
    box(c,'#172845',x,y,w,54);box(c,'#203451',x,y,w,2);
    if(i%4===1){box(c,'#233952',x+10,y-9,2,9);box(c,'#2b4157',x+8,y-3,7,1);}
    for(let j=1;j<7;j++) if((i*7+j*13)%5===0)box(c,i%4===0?'#806957':'#345473',x+j*3,y+7+j%3*8,1,3);
  }
  box(c,'#1b2d46',0,157,384,24);
  for(let q=0;q<29;q++) {
    const x=(q*q*13+q*29+(animate?Math.floor(s.frame/37):0))%384,y=158+(q*23)%25;
    box(c,q%7===0?'#526682':'#283e5d',x,y,4+q%13,1);
  }
  geom(c,'#141f32',[[0,140],[45,126],[65,126],[65,186],[0,186]]);
  box(c,'#192945',1,150,61,4);box(c,'#131e33',0,168,68,18);
  box(c,'#263a55',5,139,52,4);box(c,'#374c68',14,137,45,2);
  for(let x=15;x<384;x+=34){
    box(c,'#162236',x,164,3,22);box(c,'#31445d',x,164,1,21);
    box(c,'#17283f',x,167,32,2);
  }
  box(c,'#354969',0,163,384,2);
  walkway(c,'blue');
  for(const [x,high] of [[48,123],[105,111],[218,127],[335,115]] as const) {
    const span=x===105?28:18;
    geom(c,x===105?'#414661':'#263854',[[x-5,high+6],[x+3,high+6],[x+span,186],[x-span,186]]);
    if(x===105){
      geom(c,'#5e5365',[[x-2,high+6],[x+2,high+6],[x+15,186],[x-15,186]]);
      geom(c,'#685969',[[x-6,183],[x+7,183],[x+28,190],[x-29,190]]);
      box(c,'#86706d',x-24,186,48,2);
      box(c,'#bf9975',x-15,186,30,1);
      box(c,'#5d5661',x-19,192,41,1);
      box(c,'#716168',x-4,196,26,1);
      box(c,'#4e495b',x-16,201,30,1);
    }else box(c,'#3a5069',x-span,186,span*2,2);
    box(c,'#161f31',x-2,high,4,66);
    box(c,'#5d6374',x-1,high,1,61);
    box(c,S,x-9,high-3,17,7);box(c,'#916e57',x-7,high-2,13,2);
    box(c,'#b48a62',x-7,high,13,2);box(c,x===105?W:'#dbab7b',x-5,high+2,9,2);
    box(c,'#172334',x-4,183,8,3);
  }
  // A patched pay-as-you-heat radiator: taped pipe, coin slot, missing fin.
  box(c,'#21314b',119,169,30,17);box(c,'#59667b',120,169,28,12);
  for(const x of [122,126,130,138,142])box(c,'#89908d',x,171,2,9);
  box(c,'#8b786e',120,167,28,2);box(c,'#b5aa8a',124,167,7,2);
  box(c,'#27354a',131,165,10,4);box(c,'#d3ab7a',132,165,8,1);
  box(c,'#423f4f',134,167,4,1);box(c,'#534f61',148,172,9,4);
  box(c,'#a8a192',153,172,3,4);
  box(c,'#1c2a3b',289,166,34,20);box(c,'#364e64',291,166,31,3);
  box(c,'#536579',294,169,3,17);box(c,'#536579',315,169,3,17);
  box(c,'#1b2c40',167,177,24,9);box(c,'#5c625e',170,177,16,2);box(c,'#92806c',175,179,6,2);

  door(c,'blue',s.x>349);
}
function unit(c:Canvas,x:number,y:number,w:number,h:number,n:number,rosy:boolean) {
  box(c,rosy?'#34253d':'#213142',x,y,w,h);
  box(c,rosy?'#49354c':'#293c50',x+2,y+2,w-4,h-3);
  box(c,rosy?'#634356':'#3a4f63',x+2,y+2,w-4,2);
  box(c,rosy?'#261d32':'#192335',x+w-3,y+3,2,h-3);
  for(let v=y+9;v<y+h-5;v+=8) {
    const k=Math.min(14,w-10);
    box(c,'#1f2437',x+4,v,k,3);
    box(c,(v+n)%3===1?'#a17683':rosy?'#57405a':'#46617a',x+5,v,k-2,1);
    if((v+n)%3===1)box(c,'#a86d8b',x+w-8,v,2,2);
  }
  bolt(c,x+2,y+3,rosy?'#946078':'#58758d');
  bolt(c,x+w-4,y+3,rosy?'#946078':'#58758d');
}
function duct(c:Canvas,x:number,y:number,w:number,colors:string[]) {
  box(c,colors[0],x,y,w,9);box(c,colors[1],x,y+1,w,2);box(c,colors[2],x,y+4,w,2);
  for(let u=x+6;u<x+w;u+=21){box(c,colors[0],u,y-1,3,12);box(c,colors[1],u,y,1,10);}
}
function lift(c:Canvas,x:number,s:Scene,up:boolean) {
  const near=Math.abs(s.x-x)<23, at=up?124:186;
  box(c,'#242539',x-12,67,24,117);box(c,'#33283e',x-10,70,20,112);
  box(c,'#65576f',x-9,73,2,111);box(c,'#62536a',x+8,73,2,111);
  for(let y=77;y<178;y+=9)box(c,'#3d3549',x-6,y,13,2);
  box(c,'#775772',x-13,72,26,6);box(c,'#b58caa',x-12,73,24,1);
  for(const z of [122,183]) {
    box(c,'#262b3d',x-11,z-2,22,3);box(c,'#9c879b',x-9,z,18,2);
    bolt(c,x-8,z-2,'#8b7593');bolt(c,x+6,z-2,'#8b7593');
  }
  box(c,'#422d37',x-5,at-18,10,5);
  box(c,near?W:'#99c0be',x-3,at-17,3,2);
  box(c,'#706477',x+1,at-17,2,2);
}
function terminal(c:Canvas,x:number,y:number,paper:boolean,available:boolean,used:boolean) {
  const edge=paper?'#879b91':'#965d89', panel=paper?'#334e51':'#46374e';
  box(c,O,x-17,y-23,35,23);box(c,edge,x-15,y-23,31,4);box(c,panel,x-14,y-19,29,18);
  box(c,'#182237',x-10,y-16,20,10);
  if(paper) {
    box(c,available?TXT:'#a2aa9e',x-6,y-15,12,10);box(c,'#7c6360',x-4,y-13,7,1);
    box(c,'#7c6360',x-4,y-10,6,1);
  } else {
    const color=available?C:'#d28b86';
    if(available) {
      box(c,color,x-7,y-13,14,1);box(c,color,x-5,y-10,10,1);
    } else {
      glyph(c,['1...1','.1.1.','..1..','.1.1.','1...1'],{1:color},x-2,y-14);
    }
  }
  box(c,used?TXT:edge,x+11,y-18,2,6);box(c,'#698078',x-15,y-3,31,2);
}
function gallery(c:Canvas,s:Scene,animate:boolean) {
  box(c,'#181522',0,0,384,216);
  box(c,'#282135',0,25,384,160);box(c,'#30263e',0,47,384,139);
  box(c,'#3f2c47',0,82,384,4);box(c,'#251e31',0,86,384,4);
  for(let x=-4;x<384;x+=47){box(c,'#211d30',x,28,5,158);box(c,'#493550',x+6,30,2,154);}
  for(let y=24;y<180;y+=38){box(c,'#201b2d',0,y,384,3);box(c,'#493951',0,y+4,384,1);}
  box(c,'#352741',0,5,384,13);box(c,'#20192b',0,7,384,4);
  for(let x=0;x<384;x+=24){box(c,'#4c3850',x,3,8,13);box(c,'#624453',x,15,9,1);}
  duct(c,4,34,154,['#2d263b','#825467','#513e57']);
  duct(c,226,39,153,['#312938','#885664','#59405a']);
  duct(c,17,144,352,['#262334','#66485a','#40364e']);
  for(const a of [[12,56,35,75],[55,43,43,80],[126,57,32,53],[171,50,33,52],[254,54,44,56],[333,49,43,54],
      [13,155,47,31],[133,156,41,30],[284,150,23,36],[331,151,15,35]] as const)
    unit(c,...a.slice(0,4) as [number,number,number,number],a[0],a[0]%2===1);
  box(c,'#191929',160,66,89,21);box(c,'#3c2e44',162,63,87,22);
  box(c,'#83536d',164,65,83,2);
  glyph(c,['111 111 111 .11 .1.','.1. 1.. 1.1 .11 1.1','.1. 11. 1.1 .11 1.1','.1. 1.. 1.1 1.1 1.1','.1. 111 1.1 1.1 .1.'],{1:'#e59abb'},183,69,2);
  for(let i=0;i<4;i++){box(c,'#703e59',175+i*19,90,13,2);box(c,'#4a354b',175+i*19,92,13,2);}
  grain(c,'#594057',93,0,24,384,158,9);
  for(const x of [37,146,271,351]) {
    box(c,'#1a1727',x,16,3,7);box(c,'#a65684',x-3,23,11,3);
    box(c,'#d37aa3',x-1,24,7,2);box(c,'#6e4666',x-2,26,9,2);
  }
  for(const [x,w] of [[0,70],[77,26],[127,37],[252,48],[331,53]] as const){
    box(c,'#442c46',x,133,w,6);box(c,'#67415c',x,133,w,1);
  }
  // A lower-value far wall separates conduits from the climbing plane.
  box(c,'#120d2454',0,0,384,186);
  geom(c,'#64364b37',[[328,34],[360,34],[339,183],[256,183]]);
  walkway(c,'violet');
  const up=s.y<=124;
  lift(c,108,s,up);lift(c,315,s,up);
  // Steel above and open footroom below are deliberately separated by value.
  box(c,'#242534',108,124,213,11);box(c,'#76999a',108,124,213,2);
  box(c,'#495471',108,126,213,4);box(c,'#354154',108,130,213,3);box(c,'#272838',108,133,213,2);
  for(let x=112;x<320;x+=14){
    box(c,'#94bfbb',x,126,9,1);box(c,'#384d66',x+1,129,8,1);
  }
  for(const x of [125,164,204,243,279,305]){
    box(c,'#33283f',x,108,2,15);box(c,'#645468',x,108,1,11);
  }
  box(c,'#625167',122,107,184,2);box(c,'#34283e',124,109,180,1);
  const paper=s.trialRoute==='paper'||s.route==='paper';
  const auto=s.trialRoute==='auto'||s.route==='auto';
  const slot=autoWindowOpen(s.simTime)||s.chronoActive===true;
  terminal(c,228,124,true,true,paper);terminal(c,235,186,false,slot,auto);
  if(animate&&slot){
    box(c,'#8ebcb7',228+(Math.floor(s.frame/8)%10),174,2,1);
  }
  door(c,'magenta',!up&&s.x>349,paper||auto);
}
function archive(c:Canvas,s:Scene,animate:boolean) {
  box(c,'#121c23',0,0,384,216);
  box(c,'#23333c',0,49,384,137);box(c,'#2c3d43',0,54,384,132);
  box(c,'#43565b',0,64,384,3);box(c,'#30434a',0,67,384,4);
  for(let x=3;x<384;x+=64){box(c,'#253943',x,52,4,132);box(c,'#42545a',x+4,55,1,127);}
  duct(c,0,36,384,['#1c2d36','#506263','#304446']);
  for(const x of [12,61,117,232,284]){
    box(c,'#141e28',x,81,43,105);box(c,'#526063',x+2,83,39,101);
    box(c,'#3b4b50',x+3,86,37,97);
    for(let j=0;j<5;j++){
      const y=89+j*18;
      box(c,'#222d35',x+5,y,33,16);box(c,'#576769',x+6,y+1,31,11);
      box(c,'#89958c',x+9,y+4,13+(j%4),2);box(c,'#30404a',x+10,y+8,18,2);
      box(c,'#717669',x+25,y+4+(j%3),8,3);
      bolt(c,x+34,y+2,'#6e7e7b');
    }
  }
  box(c,'#0e202946',0,0,384,186);
  geom(c,'#3d4e50',[[157,102],[203,102],[223,186],[141,186]]);
  geom(c,'#34434a',[[158,115],[203,115],[216,182],[147,182]]);
  box(c,'#192d36',157,113,51,69);box(c,'#496168',161,114,44,3);
  box(c,'#2d434c',160,118,46,63);box(c,'#536166',168,148,28,34);
  box(c,'#182832',160,96,45,15);box(c,'#718582',161,96,43,1);
  glyph(c,['1.1 ..... .1. 111','11. ..... 11. ..1','1.. .111. .1. .1.','11. ..... .1. .1.','1.1 ..... 111 .1.'],{1:'#cbba8b'},165,100,1);
  terminal(c,182,166,false,true,s.timestamps||s.trialTimestamps||false);
  box(c,'#304148',166,167,32,2);box(c,'#75857b',170,169,22,3);
  box(c,'#aa946c',174,171,16,2);box(c,'#333d41',172,155,19,3);
  if(animate)box(c,'#d4c392',174+(Math.floor(s.frame/7)%13),151,2,1);
  walkway(c,'gray');
  door(c,'archive',s.x>349,s.timestamps===true||s.trialTimestamps===true);
}
const heroProfile=[
'..............dddddddddd..........','...........dddmmmmmmmmmmddd.......','.........ddmmmmmmmmmmmmmmmmmdd....',
'........dmmmmmmmmmmmmmmmmmmmmmd...','.......dmmmmhhhhhhhhhhmmmmmhmmd...','......dmmmhhhhhhhhhhhhhmmmmhmd....',
'.....dmmmhhhhhhhhssssssshhhmd.....','....dmmmhhhhhhhsssssssssllshd.....','....dmmhhhhhhsssslllllllslsd......',
'...dmmhhhhhhsssllllllllllssd......','...dmmhhhhhsssslllllllgglld.......','...dmhhhhhhssssllllllpllllld......',
'..dmmhhhhhhsssslllllllsllllld.....','..dmmhhhhhhsssslllllllssllllld....','..dmmhhhhhsssslllllllsdhslllld....',
'..dmmhsshhsssslllllllsshhhhddd....','..dmmhsshssssllllllsshshhd........','.dmmhhssssssssllllsshddhhd........',
'.dmmhhhssssssssssssssshhhd........','.dmhhhhhhhhssssssllllsshhd........','.dmhhhhhhhhhsssssssssllshd........',
'..dmmhhhhhhhhhhsssssshhd..........','..dmmhhhhhhhhhhhhhdddddd..........','...dmmhhhhhhhhhhhhhd..............',
'....ddddhhhhhhhhhhhhd.............','......ddmhhhhhhhhhhd..............','.....ddccdhhhhhhhhhhd.............',
'...ddccccddhhhhhhhhhhd............','.ddcccccccddhhhhhhdddccdd.........','dccccccccccccddddddccccccd........',
'dcccccccccccccccrrrrrrrrrcd.......','cccccccccccccccccccrrrrrrccd......','ccccccccccccccccccccccccccccd.....',
];
const doctorProfile=[
'............ddddddddddd...........','..........ddmmmmmmmmmmmddd........','........ddmmmmmmmmmmmmmmmmddd.....',
'.......dmmmmmmmmmmmmmmmmmmmmdd....','......dmmmmhhhhhhhhhhmmmmmmmmd....','......dmmmhhhhhhhhhhhmmmmmmmmdd...',
'.....dmmmhhhhhhhhhhhhhhmmmmmmmd...','....dmmmhhhhhhhssssssshhmmmmmmmdd.','....dmmhhhhhhhssssssssssshmmmmmdm.',
'...dmmhhhhhhssssllllllllshmmmmmdm.','..dmmhhhhhhsssslllllgglllhmmmmmmm.','..dmhhhhhhssssllllllpldllsmmmmmmm.',
'..dmhhhhhhssssslllllllssllsmmmmmm.','..dmhhhhhhsssslllllllssssslsmmmmm.','.dmmhhhhhhsssssllllllsshssldmmmmm.',
'.dmhhhhsssissssslllllllllsdmmmmmm.','.dmhhhhhssshsssslllllllsssdmmmmmm.','.dmhhhhhhhhhsssssssssllshdmmmmmmm.',
'.dmhhhhhhhhhssssssssssshhdmmmmmmm.','.dmhhhhhhhhhsssssssllshhdmmmmmmm..','..dmhhhhhhhhhhsssssllshdmmmmmmmm..',
'..dmmhhhhhhhhhhsshhhhdddmmmmmmmm..','...dmmhhhhhhhhhhhddd..dmmmmmmmmm..','...dmmhhhhhhhhd.......dmmmmmmmmm..',
'....dmmhhhhhhhhd.......dmmmmmmmm..','.....dmmhhhhhhhhd.......dmmmmmm...','....dccdhhhhhhhhhdccdd..dmmmmdd...',
'..ddcccrdhhhhhhhdrrcccdd...ddd....','ddcccrrrrdhhhhhddrrrccccdd........',
'dccrrrrrrrdhhhddrrrrrrccccdd......','ccrrrrrrrrrdddddrrrrrrrrccccd.....','crrrrrrrrrrrrddrrrrrrrrrrccccd....',
];
const numerals:Record<string,string[]> = {
  '1':['.1.','11.','.1.','.1.','111'], '2':['11.','..1','.1.','1..','111'],
  '4':['1.1','1.1','111','..1','..1'], '9':['111','1.1','111','..1','..1'],
  ':':['.','.','1','.','1'],
};
function digits(c:Canvas,label:string,x:number,y:number,col:string) {
  for(const ch of label) {
    if(numerals[ch])glyph(c,numerals[ch],{1:col},x,y);
    x+=ch===':'?2:4;
  }
}
function cassette(c:Canvas,t:number,playing:boolean) {
  geom(c,'#141921',[[143,156],[214,138],[261,151],[258,176],[186,196],[141,180]]);
  geom(c,'#394a4b',[[143,155],[214,136],[257,149],[185,169]]);
  geom(c,'#788578',[[146,155],[214,138],[251,149],[184,166]]);
  geom(c,'#4e675e',[[148,156],[213,140],[245,149],[184,165]]);
  geom(c,'#323b36',[[146,158],[185,170],[254,151],[254,174],[185,191],[146,179]]);
  geom(c,'#191d27',[[163,153],[211,140],[234,146],[187,160]]);
  geom(c,'#b6ae8c',[[165,153],[211,142],[230,146],[186,158]]);
  geom(c,'#544e3d',[[189,151],[207,146],[214,149],[196,154]]);
  for(const [x,y] of [[178,153],[218,146]] as const) {
    box(c,S,x-3,y-3,6,5);
    box(c,'#999375',x+(t>0&&playing?Math.floor(t/4)%3-1:0),y-2,2,3);
  }
  const signal=playing?'#f3b887':'#99aa92';
  box(c,signal,240,154,4,3);box(c,'#a69575',248,152,3,2);
  box(c,'#514b3f',150,170,22,1);box(c,'#878572',153,171,13,1);
  bolt(c,150,157,'#a9a089');bolt(c,246,151,'#a9a089');
}
function dossier(c:Canvas,s:Scene,animate:boolean) {
  box(c,'#191a26',0,0,384,216);box(c,'#232634',0,36,384,139);
  geom(c,'#2d303b',[[0,123],[238,0],[384,0],[384,116],[188,216],[0,216]]);
  geom(c,'#34383c',[[188,0],[255,0],[128,149],[0,185],[0,164]]);
  geom(c,'#212d35',[[263,0],[384,0],[384,154],[180,168]]);
  geom(c,'#405051',[[330,0],[384,0],[384,124],[209,157]]);
  geom(c,'#32352e',[[7,54],[135,0],[185,0],[109,110],[0,174]]);
  if(s.speakerRole==='marat'){geom(c,'#614052',[[0,0],[207,0],[153,135],[0,155]]);geom(c,'#8e5367',[[204,0],[207,0],[153,135],[150,135]]);}
  if(s.speakerRole==='other'){geom(c,'#40586b',[[248,0],[384,0],[384,156],[192,129]]);geom(c,'#6f97a7',[[248,0],[251,0],[195,130],[192,129]]);}
  c.save();if(s.speakerRole==='other')c.globalAlpha=.64;
  glyph(c,heroProfile,{d:'#242127',m:'#534038',h:'#8d6852',s:'#ad7f63',l:'#d29f79',g:'#675449',p:'#f4d3a7',c:'#463b3d',r:'#b38157'},8,15,4);
  c.restore();c.save();if(s.speakerRole==='marat')c.globalAlpha=.64;
  glyph(c,doctorProfile,{d:'#192229',m:'#414a43',h:'#686251',s:'#98876a',l:'#bda682',g:'#344b49',p:'#efdab2',i:'#bfa572',c:'#365048',r:'#60756a'},238,15,4,true);
  c.restore();
  box(c,'#57453a',59,67,8,18);box(c,'#83725a',61,67,6,14);
  box(c,'#ac936a',61,67,6,3);box(c,'#658076',65,71,2,4);
  box(c,'#624d3f',60,81,5,8);box(c,'#c99169',58,89,5,4);
  geom(c,'#4f483c',[[0,158],[280,125],[384,142],[384,216],[0,216]]);
  geom(c,'#6e5a44',[[0,159],[278,124],[384,141],[384,148],[0,168]]);
  geom(c,'#40382f',[[0,184],[384,139],[384,216],[0,216]]);
  geom(c,'#695943',[[30,192],[78,163],[155,168],[109,207]]);
  geom(c,'#a79571',[[34,189],[79,162],[154,166],[109,204]]);
  geom(c,'#c9b58d',[[41,187],[81,164],[148,167],[106,200]]);
  for(let i=0;i<6;i++)box(c,'#957d61',68+i*4,174+i*3,33-i*3,1);
  box(c,'#83634d',84,169,23,2);
  for(const [i,known] of [s.ledger.receipt,s.ledger.witness,s.timestamps===true].entries()){
    box(c,known?W:'#bcac8b',118-i*6,177+i*5,9,4);
    if(known)box(c,'#77594c',121-i*6,178+i*5,3,2);
  }
  cassette(c,animate?s.frame:0,s.phase==='interview');
  geom(c,'#473f36',[[280,173],[347,154],[382,181],[333,209]]);
  geom(c,'#7e7258',[[286,171],[345,155],[374,179],[330,204]]);
  geom(c,'#bdab83',[[290,170],[344,157],[370,178],[329,201]]);
  geom(c,'#63594b',[[305,177],[355,164],[357,168],[308,181]]);
  if(s.timestamps){
    digits(c,ACT_TWO_TIMESTAMPS[0],320,178,'#594d3e');
    digits(c,ACT_TWO_TIMESTAMPS[1],325,185,'#594d3e');
  }else{
    box(c,'#675c4c',329,185,28,1);box(c,'#6f634f',326,187,13,1);
  }
  grain(c,'#6c6051',38,0,171,382,43,13);
  box(c,'#2d2b31',0,210,384,6);
}
export function renderActTwo(c:Canvas,s:Scene,reduce:boolean):void {
  c.imageSmoothingEnabled=false;
  const animate=!reduce;
  if(s.phase==='interview'||s.phase==='review'||s.phase==='done') {
    dossier(c,s,animate);return;
  }
  if(s.room===3)lane(c,s,animate);
  else if(s.room===4)gallery(c,s,animate);
  else archive(c,s,animate);
  worldUnder(c,s,reduce);
  drawWayfinding(c,{...s,drone:s.drone??true},false);
  paintHeroLayer(c,s,reduce,s.room===3?105:undefined);
  worldOver(c,s,reduce);
  if(s.phase==='rewind'){
    box(c,'#9d6883',0,0,2,216);box(c,'#9d6883',382,0,2,216);
  }
}
