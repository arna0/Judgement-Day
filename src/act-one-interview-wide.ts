/** Act I: a single seated two-shot on the 320x180 stage. No floating portrait layers. */
import { type Pen, type Point, rect as r, line, poly, oval, rnd, mod, label, glow, staticStrip, frame, dap } from './act-one-ink.ts';
import type { ActOneCutOptions } from './act-one-cinematic.ts';

const W=320,H=180,ink='#161923';
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const unit=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>{const p=unit(x);return p*p*(3-2*p)};
const pulse=(t:number,a:number,b:number,d:number)=>t<b?ease((t-a)/(b-a)):1-ease((t-b)/(d-b));
const mix=(a:Point,b:Point,p:number):Point=>[lerp(a[0],b[0],p),lerp(a[1],b[1],p)];
const path=(c:Pen,ink:string,...ps:Point[])=>{for(let i=1;i<ps.length;i++)line(c,ink,...ps[i-1],...ps[i]);};
function link(c:Pen,colour:string,a:Point,b:Point,wa:number,wb:number){const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,u=dx/d,v=dy/d;
 poly(c,colour,[[a[0]-u-v*wa,a[1]-v+u*wa],[b[0]+u-v*wb,b[1]+v+u*wb],[b[0]+u+v*wb,b[1]+v-u*wb],[a[0]-u+v*wa,a[1]-v-u*wa]]);}
function architecture(c:Pen){
 r(c,'#111725',0,0,W,H);poly(c,'#252631',[[0,0],[237,0],[237,111],[0,131]]);poly(c,'#181e2e',[[237,0],[W,22],[W,141],[237,111]]);
 poly(c,'#1c232e',[[0,130],[238,110],[320,140],[320,180],[0,180]]);
 poly(c,'#222833',[[0,134],[236,113],[320,142],[320,155],[247,143],[124,167],[0,166]]);
 for(let i=0;i<9;i++){const x=30+i*34;line(c,'#313038',237+(x-237)*.73,123,x-60,171);}
 for(const y of [140,151,166])line(c,'#28313a',0,y,320,y-6);
 path(c,'#453d43',[0,130],[238,110],[320,140]);path(c,'#161c29',[0,133],[238,112],[320,143]);
 r(c,'#2d2c39',0,9,237,2);r(c,'#292b37',0,13,237,3);r(c,'#181d2c',232,0,4,113);r(c,'#36313b',236,0,1,111);
 for(const x of [117,149,194]){r(c,'#20242f',x,20,1,76);r(c,'#282934',x+1,27,1,62);}
 for(let j=0;j<6;j++){const y=29+j*13;line(c,'#36343d',114,y,222,y-2);line(c,'#22242e',115,y+1,221,y-1);}
 dap(c,'#424049',113,24,107,68,62,181);dap(c,'#303642',8,124,301,42,130,72);
 // The guardroom window is set deep in the single back wall, not on a composited portrait plane.
 frame(c,16,21,91,67,'#0e1524','#354557','#576070');r(c,'#192c46',20,25,83,59);
 poly(c,'#2c4760',[[20,55],[40,44],[83,41],[103,46],[103,84],[20,84]]);poly(c,'#2f3d56',[[20,65],[62,56],[102,53],[102,84],[20,84]]);
 for(let j=0;j<9;j++){const x=21+j*9,n=rnd(j,49),y=50+n%17;r(c,j%2?'#233448':'#1d3047',x,y,8,84-y);r(c,'#496078',x+1,y-1,6,1);if(j%3===2)r(c,'#906675',x+3,y+4,2,1);if(j%5===1)r(c,'#56778a',x+4,y+8,2,1);}
 r(c,'#263443',11,87,102,4);r(c,'#5d6470',13,88,98,1);r(c,'#3b3d4b',11,91,102,2);
 // Service door and a thin blown neon return around the corner.
 poly(c,'#111826',[[251,25],[292,34],[292,123],[251,112]]);poly(c,'#344051',[[254,28],[289,36],[289,120],[254,111]]);
 poly(c,'#202b3b',[[258,34],[285,40],[285,117],[258,109]]);path(c,'#51616b',[255,29],[288,37],[288,118]);
 poly(c,'#3c4655',[[261,48],[281,52],[281,78],[261,73]]);poly(c,'#172335',[[263,50],[279,53],[279,75],[263,72]]);
 r(c,'#797480',278,94,6,2);r(c,'#121c2d',281,59,2,32);
 r(c,'#392d40',297,48,2,50);r(c,'#754f68',298,48,1,40);r(c,'#a86b83',298,50,1,13);glow(c,'#77465d',298,69,11,30,.14);
 r(c,'#292e3a',188,83,26,11);r(c,'#4d4651',188,83,26,1);for(let i=0;i<3;i++)r(c,'#393745',190,85+i*2,22,1);
}
function roomLight(c:Pen,t:number,stage=0,mood?:string,stopped=false){
 const drops=23+stage*7;
 for(let j=0;j<drops;j++){const n=rnd(j,11),y=25+mod((n>>>8)%56+t*.025*(j%3+1),58);r(c,j%4?'#536c81':'#6e8791',22+n%79,y,1,Math.min(5,84-y));}
 for(const x of [40,61,83]){r(c,'#182536',x,25,4,59);r(c,'#526879',x,25,1,60);}r(c,'#1b283c',20,51,83,4);r(c,'#5a6a7c',20,52,82,1);
 const sway=stage>=2?4:3;
 const x=155+Math.round(Math.sin(t/1250)*sway);
 c.save();c.globalCompositeOperation='lighter';
 const outerCol=stopped?'#3e4656':mood==='crisis'?'#a04b3d':mood==='tense'?'#4a7e8a':'#895c3c';
 const innerCol=stopped?'#515c6d':mood==='crisis'?'#c86a46':mood==='tense'?'#6ba6b0':'#b47845';
 c.globalAlpha=stopped?.12:.24;
 poly(c,outerCol,[[x-20,26],[x+19,26],[247,123],[56,133]]);
 c.globalAlpha=stopped?.05:.105;poly(c,innerCol,[[x-11,28],[x+12,28],[213,120],[93,129]]);
 for(let i=0;i<20;i++){const d=mod(rnd(i,81)%84+t*.005,86),u=rnd(i,51)%51-25,s=(u/25)*(9+d*.79);c.globalAlpha=.29-(d*.0015);r(c,'#cdaa87',x+s+Math.sin(t/1800+i),29+d,i%8===1?2:1,1);}
 c.restore();
 line(c,'#68606a',154,0,x,15);line(c,'#292a39',155,0,x+1,15);
 poly(c,'#1b1c29',[[x-12,14],[x+13,14],[x+23,23],[x+22,28],[x-23,28],[x-24,23]]);
 poly(c,'#66504f',[[x-10,15],[x+11,15],[x+19,22],[x-19,22]]);r(c,'#8b6959',x-19,24,40,2);
 r(c,stopped?'#8a929e':'#e2ac77',x-20,26,41,2);r(c,stopped?'#aab3bd':'#f1cf9d',x-14,26,28,1);glow(c,stopped?'#556072':'#9e6540',x,28,35,11,stopped?.10:.22);
}
function chair(c:Pen,x:number,y:number,f:1|-1,far=false){
 const d=far?'#2b303d':'#303b4a',l=far?'#5b5763':'#5c6776',back=far?'#161d28':'#171f2a';
 const p=(a:number,b:number):Point=>[x+f*a,y+b];
 poly(c,back,[p(-4,0),p(16,-3),p(22,1),p(25,29),p(15,37),p(-1,33)]);
 poly(c,d,[p(-2,2),p(16,-1),p(20,2),p(22,28),p(14,34),p(1,32)]);
 path(c,l,p(-2,3),p(17,0),p(20,3),p(23,28));path(c,'#424b58',p(3,10),p(5,23),p(5,29));
 for(const [a,b] of [[1,7],[16,5],[4,26],[18,25]])r(c,l,x+f*a,y+b,2,1);
 link(c,'#121925',p(5,31),p(7,57),2.3,1.7);link(c,'#293744',p(17,31),p(24,57),2.1,1.6);
 poly(c,'#222a36',[p(5,33),p(31,33),p(35,40),p(26,44),p(5,42)]);path(c,l,p(8,34),p(31,34),p(33,39));
 link(c,'#161f2a',p(7,42),p(1,75),2.5,1.8);link(c,'#171f2a',p(28,41),p(28,68),2.5,1.7);
 path(c,'#4b5462',p(6,44),p(1,73));path(c,'#47515d',p(29,43),p(29,67));
}

type Actor='marat'|'doctor';
const clothing={
 marat:{outer:'#3c2934',dark:'#67413b',mid:'#a6674e',lit:'#c38663',rim:'#da9e76',lapel:'#57434a',undershirt:'#747077',boot:'#222630'},
 doctor:{outer:'#202330',dark:'#293747',mid:'#46576a',lit:'#647486',rim:'#85929b',lapel:'#253142',undershirt:'#777281',boot:'#212531'}
} as const;
function legs(c:Pen,k:Actor){
 if(k==='marat'){
  oval(c,'#121a25',87,151,31,7);
  link(c,'#21212e',[76,115],[102,122],10,8);link(c,'#242431',[102,122],[93,146],8,4);link(c,'#444052',[79,113],[95,120],7,6);
  link(c,'#34323d',[71,118],[86,128],9,6);link(c,'#433a42',[86,128],[82,151],6,4);line(c,'#62515a',88,130,85,148);
  poly(c,'#1d2430',[[77,145],[85,145],[88,149],[98,151],[100,155],[77,155]]);r(c,'#59606a',87,150,7,2);r(c,'#242d3b',77,155,24,2);
  poly(c,'#212631',[[89,143],[97,142],[99,145],[108,146],[109,150],[90,150]]);r(c,'#444b58',99,146,6,1);
 }else{
  oval(c,'#121a25',231,150,26,6);
  link(c,'#252337',[224,110],[220,124],9,7);link(c,'#303043',[220,124],[227,148],6.8,4);
  link(c,'#363344',[231,112],[234,128],8,6);link(c,'#322f3f',[234,128],[239,145],5.5,3.6);line(c,'#5e5266',236,131,240,144);
  poly(c,'#1f2430',[[224,145],[230,145],[231,148],[224,152],[213,152],[214,149]]);r(c,'#5e5969',218,149,6,1);
  poly(c,'#222532',[[235,143],[241,143],[244,147],[243,150],[231,150],[232,147]]);
 }
}
function trunk(c:Pen,k:Actor,x:number,y:number){
 const a=clothing[k],d=k==='marat'?1:-1;
 const loc=(j:number,k:number):Point=>[x+j*d,y+k],P=(color:string,...q:Point[])=>poly(c,color,q.map(([x,y])=>loc(x,y)));
 const L=(color:string,...q:Point[])=>path(c,color,...q.map(([x,y])=>loc(x,y)));
 k==='marat'?
 P(a.outer,[-4,11],[-12,17],[-22,19],[-28,28],[-25,51],[-20,62],[9,62],[21,52],[24,33],[22,23],[14,17],[7,13]):
 P(a.outer,[-5,12],[-12,17],[-20,19],[-25,24],[-24,41],[-17,60],[15,60],[21,48],[22,28],[18,21],[9,15]);
 P(a.mid,[-4,13],[-14,19],[-21,21],[-25,27],[-21,49],[-18,61],[9,60],[19,53],[22,32],[20,24],[10,18],[7,15]);
 P(a.dark,[-24,28],[-17,24],[-13,31],[-14,45],[-8,61],[-18,60],[-22,49]);
 P(a.lit,[-20,23],[-11,18],[-7,20],[-11,25],[-7,36],[-12,36],[-17,32],[-19,38],[-22,33]);
 P(a.dark,[10,25],[20,24],[21,35],[16,45],[16,54],[9,60],[5,54],[8,45]);
 P(a.lapel,[-9,17],[-4,16],[6,15],[11,19],[10,24],[3,36],[-1,41],[-8,30],[-11,23]);
 P(a.undershirt,[-5,19],[4,19],[8,23],[3,30],[-1,35],[-4,30],[-7,25]);
 L(a.rim,[-11,20],[-8,28],[-2,35],[1,38],[6,32],[11,23]);
 L(a.dark,[-20,43],[-12,46],[-8,46]);L(a.lit,[12,24],[18,26],[21,30]);L(a.lit,[-16,49],[-7,51],[-7,58]);
 if(k==='marat'){
  const [j,b]=loc(-14,35);r(c,'#644c48',j-1,b-1,9,5);r(c,'#c9ac8d',j,b,7,3);r(c,'#a68d77',j+1,b+1,5,1);
  L('#8c5c50',[-15,50],[-12,52],[-10,52]);L('#cb8d67',[-16,53],[-13,55],[-11,54]);
 }else{
  P('#506175',[-13,20],[-9,20],[-7,27],[-2,38],[-12,33],[-10,29]);P('#74828b',[10,18],[13,22],[8,34],[3,36]);
  L('#384657',[11,39],[10,45],[12,51]);const [j,b]=loc(-14,38);r(c,'#9c9a94',j-1,b,4,2);
 }
 // A long enough neck shows between jaw and collar in every lean and turn.
 P(k==='marat'?'#8b5f5b':'#98666a',[-7,6],[5,8],[5,16],[8,21],[3,26],[-2,26],[-7,20],[-9,16]);
 P(k==='marat'?'#b17e66':'#c18d76',[-4,9],[4,9],[3,17],[6,21],[2,23],[-2,24],[-4,20]);
 L(k==='marat'?'#d39d79':'#d7a68a',[3,13],[3,18],[5,21]);
}
function face(c:Pen,k:Actor,x:number,y:number,dir:1|-1,blink:boolean,talk:number,down=false,off=false){
 // Authored in a local 29px wide ¾ grid. The near lid/cheek take most of
 // the image; far lid and lens are foreshortened, not mirrored copies.
 const m=k==='marat',at=(u:number,v:number):Point=>[x+dir*u,y+v];
 const P=(col:string,...p:Point[])=>poly(c,col,p.map(([j,b])=>at(j,b)));
 const L=(col:string,...p:Point[])=>path(c,col,...p.map(([j,b])=>at(j,b)));
 const R=(col:string,u:number,v:number,w=1,h=1)=>{const [j,b]=at(u,v);r(c,col,j-(dir<0?w-1:0),b,w,h);};
 const e=down?1:0;
 if(m){
  // Short, broken hairline and a square but uneven jaw distinguish Marat from the other portraits.
  P(ink,[-14,3],[-14,-6],[-11,-12],[-6,-14],[-2,-14],[-1,-15],[7,-14],[11,-12],[13,-8],[13,-4],[12,-2],[14,2],[14,5],[12,6],[12,10],[10,13],[7,15],[0,15],[-6,13],[-11,10],[-14,7]);
  P('#9d6b64',[-13,2],[-13,-5],[-10,-10],[-5,-12],[3,-13],[8,-12],[11,-10],[12,-6],[11,-3],[12,0],[13,3],[12,5],[10,6],[11,9],[9,12],[6,14],[0,14],[-5,12],[-10,10],[-13,6]);
  P('#be856a',[-9,1],[-8,-6],[-4,-10],[3,-11],[8,-10],[10,-7],[10,-4],[11,-2],[11,1],[13,3],[11,5],[9,5],[10,9],[8,11],[5,13],[-1,12],[-6,9],[-9,7]);
  P('#d5a17d',[-5,-6],[-2,-9],[2,-10],[7,-8],[9,-7],[9,-5],[7,-4],[4,-5],[1,-4],[-2,-3],[-5,-3]);
  P('#a77570',[-8,1],[-3,0],[0,2],[5,3],[7,5],[6,8],[1,9],[-4,8],[-8,6]);
  P('#ca947a',[-5,4],[-1,4],[2,6],[6,6],[5,8],[1,9],[-3,8]);
  P('#98686a',[-5,9],[-2,9],[1,10],[6,10],[9,8],[10,9],[8,12],[5,13],[-1,12]);
  L('#d5a889',[-7,5],[-5,7],[-1,8]);L('#9f6564',[3,6],[2,8],[3,9]);
  // The compact nose has a lit bridge and a shallow, off-centre nostril, not a long hook.
  L('#dfa585',[9,-4],[10,-1],[10,1],[12,3]);R('#e2b08a',11,2,2);L('#865861',[7,4],[9,5],[11,4]);R('#805059',9,4);
  P('#292632',[-14,1],[-14,-6],[-11,-11],[-7,-14],[-4,-13],[-1,-15],[5,-14],[8,-12],[11,-12],[13,-9],[12,-7],[10,-8],[8,-9],[7,-8],[5,-9],[3,-8],[0,-9],[-2,-7],[-4,-8],[-6,-5],[-8,-2],[-9,2],[-11,3]);
  P('#453741',[-13,-5],[-10,-10],[-6,-12],[-1,-13],[5,-12],[8,-11],[11,-10],[12,-8],[8,-9],[5,-10],[1,-11],[-2,-10],[-6,-10],[-9,-8],[-11,-4]);
  L('#725b62',[-11,-8],[-8,-10],[-6,-11],[-3,-11],[-1,-12],[3,-12],[5,-11],[8,-10]);
  L('#7f7983',[-13,-4],[-12,-6],[-10,-8]);R('#9c7471',1,-11,2);R('#655261',-5,-9,2);
  // The same faint temple socket, worn scar and stubble as the main interrogation portrait.
  P('#79535f',[-12,0],[-10,-2],[-8,-1],[-7,2],[-8,5],[-10,7],[-12,4]);
  L('#a47b73',[-11,0],[-10,-1],[-9,1],[-10,3]);R('#4e4c5a',-8,0,3,3);R('#749e9d',-7,1);R('#777c82',-8,2);R('#78646c',-7,3);
  L('#ab7771',[2,-7],[1,-5],[0,-4]);R('#d8a285',2,-6);
  P('#a17372',[-4,2+e],[-1,1+e],[2,2+e],[6,1+e],[8,2+e],[4,4+e],[1,4+e],[-2,3+e]);
  L('#93666a',[-2,2+e],[0,3+e],[3,3+e]);R('#c18d7b',1,4+e,3);
  const beard:Point[]=[[-5,8],[-4,9],[-4,10],[-3,11],[-2,9],[-1,12],[0,10],[1,11],[2,13],[3,11],[4,12],[5,11],[5,13],[7,12],[8,10],[9,9],[-2,11]];
  for(const [i,[j,v]] of beard.entries())R(i%3?'#835861':'#ad786b',j,v);
 }else{
  // The profile keeps the original side sweep tucked into her low twist and small brass earring.
  P(ink,[-19,4],[-18,-2],[-15,-5],[-12,-6],[-12,-9],[-9,-12],[-4,-14],[3,-14],[8,-12],[13,-8],[13,-3],[12,0],[14,3],[13,5],[11,6],[11,10],[8,13],[4,15],[0,15],[-5,12],[-9,9],[-15,11],[-18,8]);
  P('#364254',[-18,3],[-16,-2],[-13,-4],[-10,-3],[-9,3],[-11,7],[-15,10],[-17,7]);
  L('#597084',[-17,3],[-15,0],[-13,-2]);L('#29374b',[-16,7],[-14,3],[-11,1]);
  P('#a77871',[-12,-3],[-11,-8],[-7,-11],[-3,-13],[3,-13],[8,-11],[11,-8],[12,-4],[11,0],[13,3],[11,5],[10,6],[10,10],[7,13],[4,14],[0,14],[-5,11],[-8,8],[-11,5]);
  P('#cc947b',[-8,-2],[-6,-7],[-3,-10],[2,-11],[7,-10],[10,-7],[11,-4],[10,0],[12,3],[10,4],[9,6],[9,9],[6,12],[3,13],[-1,12],[-5,9],[-7,6]);
  P('#e0a684',[-3,-6],[-1,-9],[3,-10],[7,-9],[9,-6],[8,-5],[4,-5],[2,-4],[-1,-4]);
  P('#be8578',[-6,2],[-3,0],[0,2],[4,3],[7,4],[5,7],[2,8],[-3,7],[-5,5]);
  P('#d9a089',[-4,4],[-1,3],[2,4],[5,5],[3,7],[0,7],[-3,6]);
  P('#b88075',[-4,8],[0,9],[4,10],[7,9],[8,10],[5,12],[2,13],[-1,12]);
  L('#e6b291',[9,-2],[10,1],[12,3]);L('#93646a',[8,4],[10,4],[11,3]);
  P('#263143',[-14,0],[-13,-8],[-10,-11],[-7,-13],[-3,-14],[3,-14],[8,-12],[11,-10],[12,-8],[10,-7],[8,-8],[6,-8],[2,-9],[0,-9],[-2,-7],[-5,-4],[-7,1],[-8,4],[-9,6],[-11,5],[-12,3]);
  P('#3e4c61',[-13,-1],[-12,-7],[-8,-11],[-3,-13],[3,-13],[8,-11],[10,-9],[7,-10],[2,-11],[-2,-10],[-5,-7],[-8,-5],[-9,-1],[-11,1]);
  L('#63768a',[-12,-4],[-10,-8],[-6,-11],[-3,-12]);L('#78677b',[-2,-12],[3,-12],[7,-11],[9,-10]);
  L('#4e5e74',[-13,1],[-11,-3],[-8,-5]);P('#a97572',[-10,3],[-8,1],[-6,2],[-6,5],[-8,8],[-10,7]);
  L('#c58f7f',[-9,3],[-8,2],[-7,3],[-8,5]);R('#6a5768',-8,6,2,2);R('#ddbd95',-8,7,1,2);R('#e4c9aa',-7,8);
  L('#997076',[-2,2+e],[1,3+e],[4,3+e],[7,2+e]);R('#e2ab8b',0,4+e,3);
 }
 // The eye nearest the camera has more space, but its pupil still points toward the other actor.
 if(m){L('#604049',[0,-3+e],[3,-4+e],[6,-3+e]);R('#795254',7,-3+e);}
 else L('#74515b',[-1,-2+e],[1,-4+e],[4,-4+e],[7,-3+e],[8,-2+e]);
 L(m?'#67414a':'#835761',[10,-2+e],[11,-3+e],[12,-2+e]);
 if(blink){L(m?'#583b47':'#684653',[0,e],[3,1+e],[6,1+e],[8,e]);R('#77535b',11,e,2);}
 else{
  P(m?'#6e474f':'#784f5a',[-1,0+e],[1,-1+e],[5,-2+e],[8,-1+e],[9,0+e],[6,2+e],[2,2+e]);
  R(m?'#c6a48f':'#d4b29c',1,e,m?5:6);R(m?'#d4ad91':'#e0c6ad',3,e,2);R(m?'#474449':'#354b56',6,-1+e,2,2);
  R(m?'#90a39e':'#8da7a5',6,e);R(m?'#d1b39b':'#d7b9a6',11,e,2);R(m?'#674958':'#48606a',12,e);
 }
 if(!m&&!off){
  // Narrow, separate lens rims still show the two dark irises. Cyan lives at the edges, not as a solid visor stripe.
  L('#778e9b',[-7,1],[0,-1+e],[-1,-2+e],[0,-3+e],[7,-3+e],[9,-2+e]);
  L('#778b97',[-1,-2+e],[-1,1+e],[1,3+e],[6,3+e],[8,2+e],[9,-1+e]);
  L('#8a9ca0',[9,0+e],[10,0+e],[11,-2+e],[12,-2+e]);
  L('#637c8d',[11,-1+e],[11,2+e],[13,2+e],[13,0+e],[12,-2+e]);
  R('#b6b9a9',0,-3+e,2);R('#a4bbc0',7,-3+e);R('#91a8af',12,-2+e);R('#7c9cab',2,2+e);
 }
 const mo=m?8:9;
 if(talk){P(m?'#563944':'#763f54',[4,mo],[8,mo-1],[10,mo],[9,mo+1+Number(talk>1)],[6,mo+2],[4,mo+1]);if(talk>1)R(m?'#bc8878':'#d4a08d',6,mo,2);}
 else{L(m?'#63424b':'#955c6b',[4,mo],[7,mo],[9,mo-1]);R(m?'#b78171':'#ce9582',6,mo+1,2);}
}

type ArmPose={shoulder:Point;elbow:Point;wrist:Point;vector:Point};
function arm(c:Pen,k:Actor,p:ArmPose,far=false,metal=false){
 const f=clothing[k],{shoulder:a,elbow:b,wrist:d}=p,depth=far?.76:1;
 const upper=far?f.dark:f.mid,lit=far?f.mid:f.lit,low=f.outer;
 link(c,low,a,b,7.1*depth,6.0*depth);link(c,low,b,d,5.8*depth,3.7*depth);oval(c,low,b[0],b[1],5,4);
 link(c,upper,a,b,5.9*depth,4.9*depth);link(c,metal?'#536473':upper,b,d,4.9*depth,2.8*depth);
 oval(c,upper,b[0],b[1],4,3);path(c,lit,[a[0],a[1]-3],[b[0],b[1]-3]);
 path(c,metal?'#8e9da2':lit,[b[0]+1,b[1]-2],[d[0]-1,d[1]-2]);
 if(k==='doctor'){const u=mix(b,d,.84);link(c,'#a19a9a',u,d,2.8,2.6);}
 const [x,y]=d,[vx,vy]=p.vector,n=Math.hypot(vx,vy)||1,u=vx/n,v=vy/n;
 const offset=(f:number,j:number):Point=>[x+u*f-v*j,y+v*f+u*j];
 poly(c,metal?'#314352':'#67434b',[offset(-1,-2.4),offset(3,-3.1),offset(7.3,-1.5),offset(8.9,-.1),offset(7,2.3),offset(2,3),offset(-2,1.6)]);
 poly(c,metal?'#818d93':far?'#b1806c':'#bf8a76',[offset(-1,-1.8),offset(3,-2.5),offset(7,-1.4),offset(7.9,-.1),offset(6.2,1.5),offset(2,2.1),offset(-1,1.2)]);
 path(c,metal?'#a3acaa':far?'#c69274':'#e0ab83',offset(0,-1.7),offset(3,-2.1),offset(7,-1.3));
 if(!far)line(c,metal?'#515d67':'#9a635c',...offset(4,0),...offset(7.2,0));
}
function desk(c:Pen){
 // Those are the same four corners for the steel apron, walnut board, shadows and legs.
 oval(c,'#141b27',163,146,81,13);
 link(c,'#111a26',[99,122],[91,152],4.7,3.1);link(c,'#17212e',[233,120],[240,145],4.1,2.7);
 path(c,'#4b444e',[98,124],[91,150]);path(c,'#4b4149',[234,122],[241,143]);
 link(c,'#20232e',[119,110],[124,134],3.1,2.4);link(c,'#202631',[209,101],[209,130],3.2,2.4);
 poly(c,'#28212e',[[100,97],[217,91],[253,112],[251,124],[87,136],[78,126],[80,120]]);
 poly(c,'#694e4f',[[102,97],[217,91],[250,112],[249,118],[87,130],[79,125]]);
 poly(c,'#785853',[[105,98],[216,92],[247,112],[91,124],[83,124]]);
 poly(c,'#8b6457',[[105,101],[149,96],[192,95],[220,98],[230,105],[173,112],[112,116],[93,120]]);
 poly(c,'#493747',[[81,125],[248,114],[248,121],[86,133]]);
 path(c,'#ae876e',[81,124],[103,98],[217,92],[247,112]);path(c,'#947460',[83,125],[108,124],[190,118],[247,114]);
 path(c,'#5d4952',[88,131],[156,127],[210,123],[248,120]);
 for(let j=0;j<14;j++){const n=rnd(j,50),x=106+n%111,y=102+(n>>>13)%13;line(c,j%4?'#926c5d':'#644b4a',x,y,x+4+n%11,y-1);}
 for(const x of [100,192,229])r(c,'#9d7b6e',x,129-Math.floor((x-96)/15),2,1);
}
function folio(c:Pen,flip:number,mark:number){
 poly(c,'#342735',[[177,95],[211,92],[225,105],[191,110],[171,104]]);
 poly(c,'#a48374',[[175,94],[211,91],[222,103],[190,108],[171,102]]);
 poly(c,'#c9ad8f',[[178,94],[209,92],[219,102],[190,106],[174,102]]);
 path(c,'#d5bd9c',[177,95],[205,93],[211,94]);label(c,'04-16',184,95,'#836962');
 // The charge is the one field crossed out. At this scale it is a thick
 // marker stroke; its expanded counterpart carries the readable «СТАТЬЯ».
 line(c,'#302c36',186,102,206,100);line(c,'#38303a',186,103,207,101);
 for(let j=0;j<5;j++)line(c,j<mark?'#795c66':'#ab8d7f',185+j*3,103-j*.33,188+j*3,103-j*.33);
 if(flip>.01){const h=flip*11;poly(c,'#776064',[[184,94],[214,94-h*.44],[213,99-h],[195,105],[177,103]]);poly(c,'#e2c7a0',[[184,93],[214,93-h*.44],[213,98-h],[194,104],[177,102]]);line(c,'#b89179',186,94,211,94-h*.48);}
}
function recorder(c:Pen,t:number,on:boolean){
 poly(c,'#433343',[[139,108],[144,100],[167,100],[177,106],[176,113],[144,116]]);poly(c,'#292f40',[[139,108],[145,100],[169,99],[177,105],[174,110],[143,113]]);
 poly(c,'#73717b',[[141,107],[147,100],[169,100],[175,105],[172,108],[143,111]]);poly(c,'#2f3b4b',[[147,105],[151,101],[168,101],[172,104],[167,107],[149,108]]);
 for(const x of [153,164]){r(c,'#647681',x-1,103,4,3);r(c,'#b09e8c',x+(t>0&&on?Math.round(Math.sin(t/96+x)):0),104,1,1);}
 r(c,'#322f40',146,110,23,2);r(c,on?'#e08281':'#778791',171,108,2,2);if(on)glow(c,'#b94b64',171,109,5,3,.14);
}
function cup(c:Pen,t:number,jump:number,steaming=true){
 oval(c,'#503b46',228,111,10,4);const y=102-jump;
 poly(c,'#8c695e',[[231,y-3],[236,y-4],[239,y-2],[239,y+2],[235,y+5],[231,y+5],[232,y+3],[236,y+2],[237,y],[236,y-2],[231,y-1]]);
 poly(c,'#997463',[[219,y-5],[233,y-5],[232,y+5],[229,y+8],[222,y+7],[220,y+5]]);
 poly(c,'#c29374',[[220,y-5],[226,y-6],[226,y+6],[222,y+6]]);oval(c,'#c3a890',226,y-5,7,2);oval(c,steaming?'#503944':'#2f242c',226,y-5,5,1);
 if(steaming){c.save();for(let i=0;i<7;i++){const s=mod(i*3+t*.009,20);c.globalAlpha=.28-s*.011;r(c,'#dbb389',224+Math.round(Math.sin(s*.5+t/1018)*2-s*.095),y-8-s,3-s%2,1);}c.restore();}
}
function glassesOnDesk(c:Pen,x:number,y:number,rest:boolean){
 const [a,b]=rest?[5,6]:[4,5];path(c,'#b6a596',[x-a,y],[x-1,y-1],[x+1,y],[x+b,y-2],[x+b+2,y],[x+b-1,y+2]);
 path(c,'#4e5d6d',[x-a,y],[x-a+1,y+2],[x-1,y+2],[x+1,y],[x+2,y+2],[x+b-1,y+2]);r(c,'#6f7885',x+2,y-1,2,1);
}

export function paintActOneInterviewWide(c:Pen,p:ActOneCutOptions,t:number,dt:number){
 const stage=p.sessionStage??0,stopped=p.recording===false;
 staticStrip(c,'act1-wide-cinematic-seated',W,H,0,architecture);roomLight(c,t,stage,p.moodGrade,stopped);
 chair(c,49,73,1);chair(c,263,67,-1,true);legs(c,'marat');legs(c,'doctor');
 const a=p.direction.action,idle=p.reduced?0:Number(Math.sin(t/1270)>.63);
 // Persistent posture carries between beats so characters never snap-teleport back to neutral.
 const lean=a==='lean_forward'?ease(dt/400):p.maratPosture==='tense'?.65:0;
 const turn=a==='look_away'?ease(dt/400):p.maratPosture==='turned'?.75:0;
 const back=a==='lean_back'?ease(dt/510):0;
 const dLean=p.doctorPosture==='leaning'&&!back?3:0;
 const bowed=a==='head_down'?1:p.maratPosture==='hunched'?1:0;
 const mx=90+Math.round(lean*7-turn*2)+bowed,my=58+Math.round(lean*3)-idle+bowed,dx=219+Math.round(back*7)-dLean,dy=51-Math.round(back*3)+(dLean?1:0);
 trunk(c,'marat',mx,my);trunk(c,'doctor',dx,dy);
 const talking=p.typing!==false&&!p.reduced?1+mod(Math.floor(p.letterTick??t/55),3):0,
  blinkMarat=t>0&&mod(t+491,4110)>4006,blinkDoctor=t>0&&mod(t+1357,4820)>4690;
 const off=a==='remove_glasses'?p.reduced||dt>=380:!!p.doctorGlassesOff;
 face(c,'marat',mx+(turn>.6?-2:0),my+bowed*3,turn>.6?-1:1,blinkMarat,p.speaker==='marat'?talking:0,!!lean||!!bowed);
 if(bowed&&!p.reduced&&mod(t+90,1900)<128){r(c,'#8cb9b6',mx-7,my+5,1,1);glow(c,'#70999f',mx-7,my+5,3,2,.21);}
 const glance=a==='look_at_folder'?ease((dt-120)/600):p.doctorPosture==='writing'?.45:0;
 face(c,'doctor',dx-Math.round(glance),dy+Math.round(glance*2),-1,blinkDoctor,p.speaker==='doctor'?talking:0,a==='write_note'||glance>.42,off);
 desk(c);
 const writing=a==='write_note',write=writing?ease((dt-197)/900):0,flipping=a==='flip_page',fl=flipping?pulse(dt,97,242,564):0;
 folio(c,fl,Math.floor(write*5));
 // Accumulating physical desk evidence as Cassette I progresses.
 if(p.deskEvidence?.medical||stage>=1){
  poly(c,'#d5be9c',[[172,110],[194,108],[198,116],[174,118]]);r(c,'#a76460',188,111,4,3);
 }
 if(p.deskEvidence?.receipt){
  poly(c,'#e0cca9',[[116,108],[139,106],[136,116],[112,118]]);r(c,'#8b5c5b',129,109,5,3);
 }
 if(p.deskEvidence?.charm){
  poly(c,'#c2b5a9',[[150,115],[170,113],[172,121],[152,123]]);r(c,'#a44b5b',159,116,5,4);
 }
 recorder(c,t,!stopped);cup(c,t,a==='slam_table'?Math.round(pulse(dt,300,385,558)*8):0,stage<3&&!stopped);
 // Marat's near arm leans on the near edge. His far prosthetic is half lost to shadow.
 const rub=a==='rub_temple'?ease((dt-60)/445):0,slam=a==='slam_table'?pulse(dt,37,232,310):0;
 arm(c,'marat',{shoulder:[mx+14,my+25],elbow:[108,93],wrist:[118,100],vector:[1,.04]},true,true);
 const mw=mix([123+lean*5,111-slam*11],[mx-10,my+3],rub),me=mix([99+lean*4,112],[mx-19,104],rub);
 arm(c,'marat',{shoulder:[mx-15,my+26],elbow:me,wrist:mw,vector:[1-rub*.35,-.14-rub*.95]});
 // The folder is supported by the far hand. The near wrist writes, turns the sheet or reaches for her glasses.
 const dw0:Point=writing?[201-write*8,105-write*2]:flipping?[198-fl*3,104-fl*11]:[199,108];
 const handY=mix([196,97],[203,98],back);
 arm(c,'doctor',{shoulder:[dx-10,dy+24],elbow:[207+back*2,92-back*2],wrist:handY,vector:[-1,.17]},true);
 let dw=dw0,de:Point=[dx+2,108],direction:Point=[-1,-.06];
 if(a==='adjust_glasses'){
  // The bridge stays on her nose; the index finger lifts and leaves the rim.
  const touch=pulse(dt,60,287,645);
  dw=mix(dw0,[dx-7,dy+3],touch);de=mix([dx+2,108],[dx+13,dy+32],touch);
  direction=[-1+touch*.30,-.06-touch*.86];
  if(!p.reduced&&dt>254&&dt<433){const s=1+Math.floor((dt-254)/28);r(c,'#b1cfcb',dx-s,dy-2,2,1);}
 }else if(a==='remove_glasses'){
  const reach=ease((dt-28)/330),lower=ease((dt-378)/400),release=ease((dt-788)/264);
  const temple:Point=[dx+4,dy+1],tray:Point=[195,107];
  dw=mix(mix(mix(dw0,temple,reach),tray,lower),dw0,release);de=mix([dx+2,108],[dx+21,dy+33],reach*(1-lower));
  direction=[-1+reach*(1-lower)*.31,-.06-reach*(1-lower)*.73];
  if(off){const g=lower>.99?tray:dw;glassesOnDesk(c,g[0]-5,g[1],lower>.99);}
 }else if(off)glassesOnDesk(c,190,108,true);
 if(writing){line(c,'#473642',dw[0]+1,dw[1]-4,dw[0]-10,dw[1]+2);line(c,'#cbb093',dw[0]-5,dw[1],dw[0]-10,dw[1]+2);}
 arm(c,'doctor',{shoulder:[dx+14,dy+25],elbow:de,wrist:dw,vector:direction});
}
