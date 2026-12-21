import {pumpY} from './game.ts';
import {paintHeroLayer} from './hero-layer.ts';
import type {HeroFrame} from './hero-fsm.ts';
import {drawWayfinding} from './wayfinding.ts';
import {worldSky,worldUnder,worldOver} from './neon-world.ts';

type Flags = { receipt: boolean; witness: boolean };
type Scene = {
  hero?:HeroFrame;
  phase: string; room: number; x: number; y: number; facing: number;
  frame: number; chip: string; flash: number; trial: Flags; ledger: Flags; drone: boolean;
  quietFrames?: number; simTime?: number; grounded?: boolean; vy?:number; moving?: boolean; pumpStopped?:boolean; dashTicks?:number; chronoActive?:boolean; speakerRole?:'marat'|'other'|'none';
};
type Ink = CanvasRenderingContext2D;
const ink = '#121a1d', deep = '#20292b', steel = '#3d4b4a', ash = '#69766d';
const paper = '#dfcea5', pale = '#b3b59a', brass = '#e3ad61', rust = '#a16749';
const lamp = '#f8d489', coal = '#191b1a';
function b(c:Ink,col:string,x:number,y:number,w:number,h:number) {
  c.fillStyle=col; c.fillRect(Math.floor(x),Math.floor(y),w,h);
}
function bolts(c:Ink,x:number,y:number,w:number,h:number) {
  for (const dx of [2,w-4]) for (const dy of [2,h-4]) b(c,pale,x+dx,y+dy,2,2);
}
function sign(c:Ink,x:number,y:number,w:number,h:number) {
  b(c,ink,x+2,y+3,w,h); b(c,ash,x,y,w,h);
  b(c,'#808777',x,y,w,2); b(c,'#565f55',x,y+h-2,w,2); bolts(c,x,y,w,h);
}
function pixels(c:Ink,map:string[], colors:Record<string,string>,x:number,y:number,size=1,flip=false) {
  for(let row=0;row<map.length;row++) {
    const line=map[row];
    for(let i=0;i<line.length;) {
      const a=i++, key=line[a]; while(i<line.length&&line[i]===key)i++;
      const col=colors[key];
      if (col) b(c,col,x+(flip?line.length-i:a)*size,y+row*size,(i-a)*size,size);
    }
  }
}
function grit(c:Ink,col:string,n:number,left:number,top:number,w:number,h:number,mod:number) {
  for(let i=0;i<n;i++) {
    const u=(i*i*17+i*53+mod*43)%w, v=(i*41+i*i*13+mod*17)%h;
    b(c,col,left+u,top+v,i%5===0?3:1,1);
  }
}
function skyline(c:Ink,room:number,t:number) {
  b(c,'#4a514c',0,0,384,216);
  b(c,'#535b51',0,55,384,77);
  b(c,'#646b58',0,108,384,39);
  b(c,'#77775e',0,131,384,35);
  if(room!==2) {
    const cloud= t?Math.floor(t/45)%13:0;
    b(c,'#596154',37+cloud,91,234,2); b(c,'#596154',70+cloud,98,222,1);
    b(c,'#596154',3+cloud,103,149,2); b(c,'#636953',229+cloud,115,147,3);
    for(let i=0;i<14;i++){
      const x=i*29-7, y=118-((17+i*31+room*27)%43), w=20+(i%3)*4;
      b(c,'#46544d',x,y,w,75); b(c,'#515f54',x+1,y,w-2,2);
      if(i%3===0){b(c,'#46544d',x+12,y-9,1,9);b(c,'#46544d',x+7,y-5,12,1);}
      for(let q=0;q<5;q++) if((i+q)%3===0) b(c,'#657160',x+4+q*3,y+5,1,3);
    }
  }
}
function cable(c:Ink,x:number,y:number,w:number,sag:number,col:string) {
  for(let q=0;q<w;q+=3){
    const u=q/w;
    b(c,col,x+q,y+4*sag*u*(1-u),Math.min(3,w-q),1);
  }
}
function stone(c:Ink,x:number,w:number) {
  b(c,deep,x,186,w,30); b(c,ash,x,186,w,2); b(c,steel,x,188,w,4);
  for(let u=x+13;u<x+w-6;u+=31) {
    b(c,ink,u,192,1,16); b(c,'#2e3836',u+1,199,22,2);
    if(u%3===1)b(c,ash,u+6,190,3,1);
  }
  grit(c,'#48514a',30,x,191,w,24,x);
  b(c,'#101818',x,211,w,5);
}
function hatch(c:Ink,x:number,open:boolean) {
  b(c,ink,x-8,112,33,74); b(c,'#65796b',x-6,113,29,73);
  b(c,deep,x-4,117,25,69); b(c,open?'#182627':'#49584e',x-2,120,21,66);
  b(c,open?'#42594b':'#56685a',x+1,124,15,2);
  b(c,open?'#4c584e':'#3a473d',x+1,128,15,51);
  b(c,ink,x+13,152,4,10); b(c,open?brass:ash,x+14,153,2,5);
  b(c,ink,x-1,180,20,3); b(c,open?lamp:pale,x+4,108,11,2);
  for(let q=0;q<5;q++)b(c,open?brass:rust,x-7+q*6,114,3,2);
}
function dwelling(c:Ink,x:number,y:number,w:number,h:number,variant:number) {
  b(c,'#273632',x,y,w,h); b(c,'#304038',x+2,y+2,w-4,h-2);
  b(c,'#34483d',x+4,y+7,w-10,h-7); b(c,'#546457',x,y,w,2);
  b(c,'#20322d',x+w-5,y+4,5,h-4);
  for(let i=x+8;i<x+w-8;i+=14) for(let yy=y+12;yy<y+h-6;yy+=16) {
    b(c,'#212d27',i,yy,8,9); b(c,'#465347',i+1,yy+1,6,1);
    if((i+yy+variant)%9<2)b(c,'#8b8261',i+2,yy+2,4,5);
    else b(c,'#293b31',i+2,yy+2,4,5);
    b(c,'#202c25',i+4,yy+2,1,6);
  }
}
const warranty = [
  '111 .1. 11. .1. 1.1 111 1..1 .11',
  '1.. 1.1 1.1 1.1 1.1 .1. 1.11 1.1',
  '1.. 111 11. 111 111 .1. 11.1 .11',
  '1.. 1.1 1.. 1.1 1.1 .1. 1..1 1.1',
  '1.. 1.1 1.. 1.1 1.1 .1. 1..1 1.1',
];
function station(c:Ink,t:number,witness:boolean) {
  dwelling(c,-20,87,95,99,0); dwelling(c,177,101,100,85,1); dwelling(c,275,91,93,95,2);
  // Draw playable street furniture in front of the quieter skyline.
  b(c,'#18242656',0,0,384,186);
  cable(c,0,62,330,29,'#26332c'); cable(c,0,68,384,26,'#344039');
  b(c,'#212c27',28,58,4,128); b(c,ash,29,59,1,127);
  b(c,'#343f33',22,65,16,3); b(c,'#6b705a',34,65,2,3);
  // Improvised shelter: the folded edge of an old corporate panel, leaking into a pail.
  b(c,ink,48,122,139,13); b(c,'#405240',54,113,137,11);
  for(let x=48;x<187;x+=8) b(c,'#65705a',x,116+((x/8)%3===0?1:0),6,2);
  b(c,'#a3a28a',52,121,138,3); b(c,'#57654f',51,124,131,8);
  pixels(c,warranty,{'1':'#c3ae87'},67,125);
  b(c,'#777858',86,126,3,1); b(c,'#7e7c61',89,128,3,1);
  b(c,'#485b4c',112,126,19,4); b(c,'#839077',114,126,12,1);
  b(c,'#809283',140,118,18,4); b(c,'#ad8763',154,120,9,2);
  b(c,'#24352c',52,132,3,54); b(c,'#596855',53,134,1,50);
  b(c,'#34483b',179,131,3,55);
  sign(c,69,135,60,22);
  b(c,'#29372f',74,141,20,11); b(c,witness?pale:'#977552',76,143,16,4);
  b(c,'#a9986b',101,143,18,1); b(c,'#a9986b',101,146,11,1);
  b(c,ink,71,157,85,12); b(c,'#745741',71,156,86,4);
  b(c,'#455849',76,169,3,17); b(c,'#455849',147,169,3,17);
  b(c,'#b39d6f',135,150,8,6); b(c,'#8d694c',135,154,8,2);
  b(c,'#4c6654',161,174,8,12); b(c,'#829486',160,174,10,2); b(c,ink,162,176,6,1);
  b(c,'#354e55',155,184,20,2);
  if(t) b(c,'#92a8a2',164,134+(Math.floor(t/3)%34),1,3);
  b(c,'#252b26',224,147,31,39); b(c,'#5a5946',226,149,27,35);
  for(let yy=153;yy<184;yy+=6)b(c,'#3e4b3c',228,yy,23,1);
  b(c,'#494d3d',255,174,9,12); b(c,ash,256,176,4,1);
  hatch(c,357,true); stone(c,0,384);
  if(witness){ b(c,deep,100,134,17,9); b(c,pale,102,136,13,5); b(c,deep,105,138,6,1); }
}
function hazard(c:Ink,x:number,w:number) {
  for(let i=0;i<w;i+=6) {
    b(c,'#1a2926',x+i,184,6,2);
    b(c,'#b89256',x+i,184,3,2);
  }
}
function span(c:Ink,t:number,drone:boolean,quiet:boolean,receipt:boolean) {
  dwelling(c,-14,115,126,71,4); dwelling(c,229,99,161,87,8);
  b(c,'#1b26294e',0,0,384,186);
  b(c,'#202c29',14,89,5,97); b(c,ash,14,90,1,96);
  b(c,'#283931',328,74,3,112); b(c,ash,328,75,1,111);
  cable(c,14,96,315,26,ink); cable(c,14,100,315,22,steel);
  b(c,'#44554a',64,144,74,34);
  for(let i=0;i<7;i++)b(c,'#627160',68+i*10,148,2,24);
  b(c,'#60705e',64,144,74,2); b(c,ink,64,174,74,3);
  b(c,'#243434',154,172,50,44); b(c,'#33423f',155,189,48,27);
  for(let q=0;q<5;q++)b(c,q%2===0?'#40504b':'#33443f',156+q*9,194-q*2,5,22+q*2);
  b(c,'#212f30',157,204,44,12); b(c,'#586a5d',166,207,26,1);
  stone(c,0,154); stone(c,204,180); hazard(c,136,18); hazard(c,204,18);
  hatch(c,357,true);
  sign(c,317,143,25,43); b(c,'#29362c',319,147,21,34);
  b(c,'#34453a',321,151,17,21); b(c,ash,323,175,13,2);
  if(!receipt){
    b(c,'#272a22',329,154,14,20); b(c,paper,331,151,13,19);
    b(c,brass,340,151,4,4); b(c,rust,334,157,7,1);
    b(c,rust,334,160,7,1); b(c,rust,334,164,5,2);
  } else {
    b(c,pale,326,155,11,7); b(c,deep,329,157,5,3);
  }
  const dy=t===0?0:[0,-1,-2,-1,0,1,2,1][Math.floor(t/8)%8];
  const y=(drone?(quiet?170:154):180)+dy;
  if(!drone){
    b(c,'#3c5149',226,y-6,12,5); b(c,'#314039',224,y-3,17,6);
    b(c,'#698478',229,y-2,5,2); b(c,deep,222,y+4,23,1);
    b(c,ash,244,y+2,4,2); b(c,steel,241,y+5,2,1);
  } else {
    b(c,'#6c5c40',229,y+5,11,5); b(c,'#534b36',227,y+10,17,6);
    b(c,'#3f4c3e',223,y-7,22,12); b(c,'#899378',225,y-8,18,3);
    b(c,ink,229,y-5,18,8); b(c,'#7a7148',231,y-3,9,4);
    b(c,quiet?ash:lamp,236,y-3,4,quiet?1:4); b(c,ash,222,y-1,4,3);
    b(c,quiet?ash:brass,226,y+4,15,1);
  }
}
function archives(c:Ink,t:number,flags:Flags,simTime:number,stopped:boolean) {
  b(c,'#45534b',0,45,384,141);
  for(let x=8;x<384;x+=31) b(c,'#3a4840',x,45,2,142);
  b(c,'#283933',0,43,384,6); b(c,'#79806b',0,49,384,2);
  b(c,'#687b68',0,176,384,10);
  for(const x of [11,81,278,344]) {
    b(c,ink,x,74,53,112); b(c,'#65705b',x+2,74,48,110);
    for(let y=79;y<177;y+=19) {
      b(c,'#3d4a3b',x+4,y,44,16); b(c,'#79816a',x+5,y+1,42,1);
      b(c,'#2c392d',x+17,y+6,18,6); b(c,pale,x+19,y+6,14,2);
      b(c,'#a39162',x+20,y+9,12,1);
    }
  }
  b(c,'#222e29',152,62,102,96); b(c,'#7b806a',154,64,98,88);
  b(c,'#34423a',158,68,90,81);
  for(let i=0;i<4;i++)b(c,'#495b4e',164,82+i*14,77,1);
  b(c,'#6d785e',179,87,42,25); b(c,paper,181,88,38,2);
  b(c,'#66654d',186,95,28,2); b(c,'#66654d',186,101,23,2);
  b(c,deep,143,153,121,7); b(c,'#6a624b',140,150,126,4);
  b(c,'#1d2b25',145,160,6,26); b(c,'#25332c',253,156,7,30);
  for(const [i,on] of [flags.receipt,flags.witness].entries()){
    b(c,ink,174+i*23,123,13,12);
    b(c,on?paper:'#617260',176+i*23,125,9,8);
    if(on){ b(c,rust,178+i*23,130,5,1); b(c,rust,179+i*23,127,4,1); }
  }
  b(c,'#1c292940',0,0,384,186);
  // Vertical salvage hoist: the striped carriage is the only moving obstacle.
  b(c,'#253731',206,57,26,129); b(c,'#435e51',208,59,22,125);
  b(c,'#293d35',210,61,19,123); b(c,'#556d5a',210,62,2,119);
  b(c,'#526653',225,62,2,119); b(c,ash,218,72,2,110);
  b(c,'#5d614a',207,64,24,12); b(c,rust,208,64,22,3);
  b(c,'#bb9962',211,68,16,4); b(c,deep,209,181,20,5);
  const py=stopped?109:Math.round(pumpY(simTime));
  b(c,deep,209,py-8,20,16); b(c,brass,211,py-7,16,14);
  b(c,'#644733',213,py-5,12,10); b(c,lamp,216,py-5,6,6);
  b(c,ink,219,py-4,1,4); b(c,'#a97a49',211,py+4,16,2);
  b(c,'#18212d',174,151,19,34); b(c,'#56616d',176,152,15,30);
  b(c,'#242934',178,155,11,12); b(c,stopped?'#7fd1bc':'#e3a368',180,156,7,3);
  b(c,'#1f2634',179,168,9,8); b(c,stopped?'#7abaaf':'#efac79',182,stopped?173:168,3,4);
  stone(c,0,384);
  hatch(c,357,true);
  if(t) b(c,'#8f9372',196+(Math.floor(t/5)%5),115,1,1);
}
const subject = [
 '..........kkkkkkkkk.........',
 '........kkdddddddddkk.......',
 '.......kddddhhhhdddddk......',
 '......kddhhhhhhhhdddddk.....',
 '.....kddhhhsssshhhhhdddk....',
 '.....kddhhsssssshhhhhddk....',
 '....kddhhsssllllssshhdddk...',
 '....kddhssllllllllszhhddk...',
 '....kddhsslllslllllzhhddk...',
 '....kdhhsllgdsssgdlszhddk...',
 '....kdhsllslplldplsshdddk...',
 '....kdhsslllllllsllshdddk...',
 '....ksshslllllsshlsshssk....',
 '.....kslsllllslsssshksk.....',
 '.....ksssllllshsssshdk......',
 '......khslllhddhsshhdk......',
 '.......khsllsllllshhdk......',
 '.......kdhsssssshhddk.......',
 '........kdhhhhhhddkk........',
 '.........kdhhhdddk..........',
 '........kkdhhhhddkk.........',
 '......kkGGkslhhdkGGkk.......',
 '....kkgGGGgkkdkkgGGGgkk.....',
 '..kkggGGGggBGgBGggGGGggkk...',
 '.kggGGGggggBGgBGggggGGGggk..',
 'kggGGggggggBGgBGggggggggggk.',
];
const examiner = [
 '...........kkkkkkk..........',
 '.........kkddhddddkk........',
 '........kdhhhhhhddddk.......',
 '.......kdhhhhhhhsddddk......',
 '......kdhhhhssssshhdddk.....',
 '......kdhhsssssshhddddk.....',
 '.....kdhhssslllllshddddk....',
 '.....kdhslllllllllshdddk....',
 '.....kdhsllllllsllshdddk....',
 '.....kdhglglllglglshdddk....',
 '.....kdhglplgplgglshdddk....',
 '.....kssgllllllsglshssdk....',
 '......khsllllllsllsskdk.....',
 '......khlssllllsshhdkdk.....',
 '.......khlsllllsshhdkdk.....',
 '........khlsllhshddkdkk.....',
 '.........khhsllshddkk.......',
 '.........kdhhhhdddk.........',
 '..........kdhdhddk..........',
 '.........kkdlhddkk..........',
 '........kGGksllkGGk.........',
 '......kkgGGGkkkgGGGkk.......',
 '....kkgGGGgB1BGBgGGGGgkk....',
 '..kkgGGGgggB1BBgggGGGGGgkk..',
 '.kggGGGggggB1BggggggGGGGggk.',
 'kggGGGgggggB1BggggggggGGGggk',
];
function portraits(c:Ink,t:number,speaker:Scene['speakerRole']) {
  const left={k:'#171b19',d:'#372e28',h:'#725243',s:'#9a7054',l:'#bf9470',z:'#5c463c',g:'#443c32',G:'#6c5640',B:'#aa7b4b',p:'#e1c69c'};
  const right={k:'#1c2320',d:'#343e37',h:'#665a47',s:'#938363',l:'#bfa482',g:'#534e42',G:'#607163',B:'#4c564c','1':'#b9ad80',p:'#dfd0ad'};
  for(const x of [22,254]){
    b(c,'#27322f',x,51,109,103); b(c,'#353f36',x+3,52,103,95); b(c,'#44493b',x+7,56,95,87);
    for(let j=0;j<5;j++)b(c,'#3f4639',x+13+j*16,58,1,84);
  }
  const chosen=speaker==='marat'?22:speaker==='other'?254:null;
  if(chosen!==null){b(c,chosen===22?'#563b38':'#385951',chosen+4,53,100,92);b(c,chosen===22?'#b78864':'#72a79b',chosen+4,53,100,2)}
  pixels(c,subject,left,36,58,3);
  pixels(c,examiner,right,265,58,3,true);
  if(t>0 && t%181>174) {
    b(c,left.s,66,87,6,3); b(c,right.s,310,88,6,2);
  }
  if(chosen!==null)b(c,'#12171b53',chosen===22?255:23,52,107,99);
  b(c,'#baaa7a',48,137,19,2); b(c,'#657963',309,137,19,2);
}
function cassette(c:Ink,t:number,rolling:boolean) {
  b(c,coal,153,136,78,24); b(c,'#536054',154,137,72,17);
  b(c,'#8a8d75',155,137,71,2); b(c,'#304139',156,151,66,2);
  b(c,'#232c26',163,140,43,11); b(c,'#797d64',165,141,39,8);
  b(c,'#c6b686',177,142,15,5);
  for (const x of [168,196]) {
    b(c,ink,x,142,6,6);
    b(c,pale,x+(t&&rolling?Math.floor(t/4)%3:1),144,2,2);
    b(c,pale,x+4,145,1,1);
  }
  b(c,'#b29a70',211,141,4,4); b(c,rolling?brass:'#55594b',212,141,2,2);
  for(let i=0;i<3;i++)b(c,i===0&&rolling?brass:ash,211+i*4,147,3,3);
  b(c,'#25362d',155,154,73,3); b(c,'#7e7457',160,155,15,1);
}
function interview(c:Ink,t:number,phase:string,flags:Flags,speaker:Scene['speakerRole']) {
  b(c,'#222a27',0,0,384,216); b(c,'#343c35',8,31,368,146);
  b(c,'#535749',10,35,364,5); b(c,'#2c342e',8,104,368,2);
  b(c,'#28352e',0,147,384,69);
  b(c,'#464739',160,44,65,74); b(c,'#344139',164,45,57,69);
  b(c,ink,167,51,51,56); b(c,'#586555',169,53,47,52);
  for(let x=173;x<212;x+=6)b(c,'#49584a',x,54,1,51);
  b(c,'#2c352d',169,73,47,2); b(c,'#424c3f',169,75,47,6);
  b(c,'#2d372d',191,0,2,30); b(c,'#15211b',174,30,35,7);
  b(c,'#42493a',168,36,47,7); b(c,'#76816b',165,41,53,4);
  b(c,lamp,172,45,39,2);
  b(c,'#687063',234,37,2,92); b(c,'#4c6051',237,37,1,92);
  grit(c,'#51584a',60,2,39,378,96,5);
  portraits(c,t,speaker);
  b(c,'#392f25',0,154,384,11); b(c,'#7c6b4b',0,149,384,5);
  b(c,'#524737',0,154,384,7); b(c,'#211f1b',0,160,384,4);
  b(c,'#8c7350',6,150,107,1); b(c,'#967f57',269,151,96,1);
  pixels(c,warranty.map(row=>row.slice(11)),{'1':'#77614a'},131,154);
  b(c,'#2d2a22',31,163,4,53); b(c,'#312b22',349,163,4,53);
  cassette(c,t,phase!=='review');
  b(c,'#aa9470',256,144,38,6); b(c,'#d6bf94',257,144,29,3); b(c,'#866d4c',266,146,12,1);
  b(c,'#4f4535',87,144,19,5); b(c,'#ac9676',90,133,12,12);
  b(c,'#e0c9a1',91,133,9,2); b(c,'#cfb790',92,135,3,8);
  b(c,'#967d5c',102,136,3,5);
  if(phase==='review'){
    b(c,'#433b2e',228,146,27,7);
    for(const [i,on] of [flags.receipt,flags.witness].entries()){
      b(c,on?paper:'#65705b',231+10*i,144,8,7);
      b(c,on?rust:deep,233+10*i,146,4,1); b(c,on?rust:deep,233+10*i,148,3,1);
    }
  }
}
export function render(ctx:Ink,s:Scene,reduce:boolean):void {
  ctx.imageSmoothingEnabled=false;
  const t=reduce?0:Math.max(0,Math.floor(s.frame || 0));
  if(s.phase==='interview'||s.phase==='review'||s.phase==='done'){
    interview(ctx,t,s.phase==='interview'?'interview':'review',s.ledger,s.speakerRole); return;
  }
  worldSky(ctx,s,reduce);
  if(s.room===0) station(ctx,t,s.trial.witness);
  else if(s.room===1) span(ctx,t,s.drone,(s.quietFrames??0)>0,s.trial.receipt);
  else archives(ctx,t,s.ledger,s.simTime??0,!!s.pumpStopped);
  worldUnder(ctx,s,reduce);
  drawWayfinding(ctx,{...s,simTime:s.simTime??0},false);
  paintHeroLayer(ctx,s,reduce,s.room===0?109:undefined);
  worldOver(ctx,s,reduce);
  // A constant edge in reduced-motion mode; never flash the playfield.
  if(s.phase==='rewind'||(!reduce&&s.flash>0)) {
    b(ctx,'#a78d5f',0,0,2,216); b(ctx,'#a78d5f',382,0,2,216);
  }
}
