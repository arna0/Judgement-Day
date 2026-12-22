// Import the supplied 8 × 6 sheet at the game's native pixel density. The PNG
// stays untouched. Only the palette and opaque runs ship in the offline game.
import {readFileSync,writeFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import assert from 'node:assert/strict';

const root=new URL('../',import.meta.url);
const {width,height,data}=PNG.sync.read(readFileSync(new URL('assets/marat-movement.png',root)));
assert.deepEqual([width,height],[1280,800]);
const colors=[
 '141922','252938','34393d','42484a','515756','666d6a','78746c','948b77','c2b59d',
 '443839','604b4a','68544f','7d625c','805e5b','865b52','aa7e68','bf8d75','c39778','deb097',
 '30363c','514846','76665b','7f8788','a2a7a3','b2b4a9','83c8c4','405869','373438',
].map(c=>'#'+c);
const palette=colors.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));
const sq=x=>x*x;
function sample(x,y){
 const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2];
 // The source has compression noise. Keep the very dark ink next to the matte.
 if(sq(r-27)+sq(g-37)+sq(b-49)<145)return -1;
 let best=Infinity,result=0;
 for(const [index,[R,G,B]] of palette.entries()){
  const delta=sq(r-R)+sq(g-G)+sq(b-B);
  if(delta<best){best=delta;result=index}
 }
 return result;
}
function pack(index){
 const col=index%8,row=Math.floor(index/8),runs=[];
 // Sample at pixel centers. Keep the original sole pivot and all flight gaps.
 // Row 4 is already left-facing. Normalize it for the renderer's final mirror.
 for(let y=0;y<37;y++){
  let prev=-1,start=0;
  for(let x=0;x<=48;x++){
   const sx=160*col+Math.floor(((row===3?47-x:x)+.5)*10/3);
   const sy=Math.floor((row*40+y+.5)*10/3);
   const ink=x===48?-1:sample(sx,sy);
   if(ink===prev)continue;
   if(prev!==-1)runs.push(start,y,x-start,prev);
   start=x;prev=ink;
  }
 }
 assert.ok(runs.length>200,'empty cel '+index);
 return Buffer.from(runs).toString('base64');
}
const target=new URL('src/content/marat-movement.json',root);
const output=JSON.stringify({colors,frames:Array.from({length:48},(_,i)=>pack(i))},null,2)+'\n';
if(process.argv.includes('--check'))assert.ok(readFileSync(target,'utf8').replaceAll('\r','')===output,'Run npm run sprites');
else writeFileSync(target,output);
