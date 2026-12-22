import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_ONE_FX_MS,ActOneAudio,paintActOneFx,actOneBlastWarmth,type ActOneFxCue } from '../src/act-one-fx.ts';

type Draw={ink:string;a:number;mode:string;xy:number[];op:'rect'|'copy'};
class Pen {
  globalAlpha=.83; globalCompositeOperation='source-over'; imageSmoothingEnabled=true;fillStyle='plum';canvas={};
  private stack:[number,string,boolean,string][]=[]; readonly draws:Draw[]=[];
  save(){this.stack.push([this.globalAlpha,this.globalCompositeOperation,this.imageSmoothingEnabled,this.fillStyle])}
  restore(){[this.globalAlpha,this.globalCompositeOperation,this.imageSmoothingEnabled,this.fillStyle]=this.stack.pop()!}
  fillRect(...xy:number[]){this.draws.push({ink:this.fillStyle,a:this.globalAlpha,mode:this.globalCompositeOperation,xy,op:'rect'})}
  drawImage(source:unknown,...xy:number[]){assert.equal(source,this.canvas);this.draws.push({ink:'--',a:this.globalAlpha,mode:this.globalCompositeOperation,xy,op:'copy'})}
  render(args:Parameters<typeof paintActOneFx>[1]){
    paintActOneFx(this as unknown as CanvasRenderingContext2D,args);
    assert.equal(this.globalAlpha,.83);assert.equal(this.globalCompositeOperation,'source-over');assert.equal(this.imageSmoothingEnabled,true);
    assert.equal(this.fillStyle,'plum');assert.equal(this.stack.length,0);return this.draws;
  }
}
const cues=Object.keys(ACT_ONE_FX_MS) as ActOneFxCue[];
test('native FX stay deterministic, clipped and integer aligned; never leak canvas state',()=>{
 for(const cue of cues)for(const age of [17,96,250,440,709,1370]){
  const args={cue,clockMs:8011.87,elapsedMs:age,x:-2.33,y:205.79,facing:-1};
  const left=new Pen().render(args),right=new Pen().render(args);assert.deepEqual(left,right);
  for(const d of left){
   assert.ok(d.xy.every(Number.isInteger));assert.ok(d.a>=0&&d.a<=.83);
   if(d.op==='rect'){const [x,y,w,h]=d.xy;assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=384&&y+h<=216)}
  }
 }
});
test('2s memory has independent motif, single inverse exposure, zero inverse or tearing when reduced',()=>{
 assert.equal(ACT_ONE_FX_MS.memory,2000);
 const read=(age:number,reducedMotion=false,memorySubject:'charm'|'backpack'='charm')=>new Pen().render({cue:'memory',clockMs:0,elapsedMs:age,reducedMotion,memorySubject});
 const standard=read(372),reduced=read(372,true);
 assert.ok(standard.some(d=>d.mode==='difference'));assert.ok(standard.some(d=>d.op==='copy'));
 assert.ok(standard.some(d=>d.ink==='#72a3b1'));assert.notDeepEqual(standard,read(372,false,'backpack'));
 assert.ok(reduced.length>0);assert.ok(reduced.every(d=>d.mode==='source-over'&&d.op!=='copy'));
 assert.deepEqual(read(2000),[]);assert.deepEqual(read(-1),[]);
 const frozen=new Pen().render({clockMs:1,chrono:true,reducedMotion:true});
 assert.deepEqual(frozen,new Pen().render({clockMs:8001,chrono:true,reducedMotion:true}));
 assert.deepEqual(new Pen().render({clockMs:300}),[]);assert.ok(frozen.length>0);
});
test('alley blast has a bounded, single continuous window glow; reduced mode never stutters',()=>{
 for(const reduce of [true,false]){
  const values=Array.from({length:170},(_,i)=>actOneBlastWarmth(i*10,reduce));
  const top=values.indexOf(Math.max(...values));
  assert.equal(values[0],0);assert.equal(values.at(-1),0);assert.ok(values.every((n,i)=>n>=0&&n<=(reduce?.3:1)&&(i<1||i<=top?true:n<=values[i-1])));
  assert.ok(values.slice(1,top+1).every((n,i)=>n>=values[i]));
 }
 assert.equal(actOneBlastWarmth(NaN),0);assert.equal(actOneBlastWarmth(-1),0);
 assert.deepEqual(new Pen().render({cue:'blast',elapsedMs:740,clockMs:740,reducedMotion:true}),[]);
});
test('rewind retains legible static transport in reduced mode; all transients end exactly',()=>{
 for(const cue of cues){assert.deepEqual(new Pen().render({cue,clockMs:9000,elapsedMs:ACT_ONE_FX_MS[cue]}),[]);}
 const low=new Pen().render({cue:'rewind',clockMs:200,elapsedMs:200,reducedMotion:true});
 assert.ok(low.length>8);assert.ok(low.every(d=>d.op==='rect'));assert.deepEqual(low,new Pen().render({cue:'rewind',clockMs:600,elapsedMs:600,reducedMotion:true}));
 assert.ok(new Pen().render({cue:'rewind',clockMs:280,elapsedMs:280}).some(d=>d.op==='copy'));
});
class Param{
 value=1;last=-1;
 setValueAtTime(v:number){this.last=v;} exponentialRampToValueAtTime(v:number){this.last=v;} setTargetAtTime(v:number){this.last=v;}
}
class Node{
 gain=new Param();Q=new Param();frequency=new Param();onended:null|(()=>void)=null;
 started=false;disconnected=false;stopped=false;
 connect(){}disconnect(){this.disconnected=true}start(){this.started=true}stop(){this.stopped=true}
}
class Context{
 state:'running'|'closed'='running';sampleRate=800;currentTime=0;destination={};nodes:Node[]=[];
 static made:Context[]=[];
 constructor(){Context.made.push(this)}
 node(){const n=new Node();this.nodes.push(n);return n}
 createGain(){return this.node()}createBiquadFilter(){return this.node()}createBufferSource(){return this.node()}createOscillator(){return this.node()}
 createBuffer(_channels:number,count:number){const sample=new Float32Array(count);return{getChannelData:()=>sample};}
 async resume(){}async close(){this.state='closed';}
}
test('synth stays silent before gesture and when opted out; chrono filters sound; dispose frees voices',t=>{
 const prior=Object.getOwnPropertyDescriptor(globalThis,'AudioContext');
 Object.defineProperty(globalThis,'AudioContext',{configurable:true,writable:true,value:Context});t.after(()=>{if(prior)Object.defineProperty(globalThis,'AudioContext',prior);else Reflect.deleteProperty(globalThis,'AudioContext')});
 const snd=new ActOneAudio();snd.play('rec');assert.equal(Context.made.length,0);snd.setMuted(true);snd.unlock();assert.equal(Context.made.length,0);
 snd.setMuted(false);snd.unlock();const c=Context.made[0];assert.ok(c);assert.equal(c.nodes.length,2);
 snd.play('blast');assert.equal(c.nodes.filter(n=>n.started).length,3);snd.setChrono(true);assert.equal(c.nodes[0].frequency.last,400);
 snd.setChrono(false);assert.equal(c.nodes[0].frequency.last,5000);
 snd.setMuted(true);assert.ok(c.nodes.filter(n=>n.started).every(n=>n.stopped&&n.disconnected));
 const n=c.nodes.length;snd.play('memory');assert.equal(c.nodes.length,n);
 snd.setMuted(false);snd.setVolume(0);snd.play('stop');assert.equal(c.nodes.length,n);
 snd.setVolume(.5);snd.play('rec');assert.ok(c.nodes.length>n);snd.dispose();assert.equal(c.state,'closed');assert.ok(c.nodes.filter(n=>n.started).every(n=>n.disconnected));
});
test('heart only repeats on game clock during Chrono; mute and pause suspend all rooms',t=>{
 const keep=Object.getOwnPropertyDescriptor(globalThis,'AudioContext');
 Object.defineProperty(globalThis,'AudioContext',{configurable:true,writable:true,value:Context});
 t.after(()=>{if(keep)Object.defineProperty(globalThis,'AudioContext',keep);else Reflect.deleteProperty(globalThis,'AudioContext')});
 const audio=new ActOneAudio();
 audio.setAmbience({lamp:true,drone:.8,clockMs:100});
 const previous=Context.made.length;
 assert.equal(Context.made.length,previous);audio.unlock();
 const c=Context.made.at(-1)!;
 assert.equal(c.nodes.filter(n=>n.started).length,2,'two light ambient motors');
 audio.setChrono(true);const engaged=c.nodes.filter(n=>n.started).length;
 assert.equal(engaged,8,'two motors, synapse hum, 3-voice intake and dual heartbeat');
 audio.setChrono(true);audio.setAmbience({lamp:true,drone:.77,clockMs:905});assert.equal(c.nodes.filter(n=>n.started).length,engaged,'holding does not retrigger');
 audio.setAmbience({lamp:true,drone:.8,clockMs:965});assert.equal(c.nodes.filter(n=>n.started).length,engaged+2,'exactly one heartbeat pair on next cadence');
 audio.setAmbience({lamp:true,drone:.8,clockMs:1200,paused:true});
 assert.ok(c.nodes.filter(n=>n.started).every(n=>n.stopped&&n.disconnected));
 audio.play('paper');assert.equal(c.nodes.filter(n=>n.started).length,engaged+2);
 audio.setAmbience({lamp:true,drone:0,clockMs:1300});
 assert.equal(c.nodes.filter(n=>n.started).length,engaged+4,'lamp and implant beds only');
 audio.setMuted(true);assert.ok(c.nodes.filter(n=>n.started).every(n=>n.stopped&&n.disconnected));
 audio.setAmbience({lamp:true,drone:.92,clockMs:3000});
 assert.equal(c.nodes.filter(n=>n.started).length,engaged+4);
 audio.dispose();assert.equal(c.state,'closed');
});

test('rain and tape are separate optional noise loops, silent before gesture and actually stopped with the cassette',t=>{
 const keep=Object.getOwnPropertyDescriptor(globalThis,'AudioContext');
 Object.defineProperty(globalThis,'AudioContext',{configurable:true,writable:true,value:Context});
 t.after(()=>{if(keep)Object.defineProperty(globalThis,'AudioContext',keep);else Reflect.deleteProperty(globalThis,'AudioContext')});
 const audio=new ActOneAudio(),prior=Context.made.length;
 audio.setAmbience({rain:.8,tape:.65,clockMs:0});assert.equal(Context.made.length,prior);
 audio.unlock();const c=Context.made.at(-1)!;
 const active=()=>c.nodes.filter(n=>n.started&&!n.stopped);
 assert.equal(active().length,2);
 audio.setAmbience({rain:.12,tape:.65,clockMs:120});assert.equal(active().length,2);
 audio.setAmbience({rain:.12,tape:0,clockMs:420});assert.equal(active().length,1);
 audio.setAmbience({rain:.12,tape:0,clockMs:420,paused:true});assert.equal(active().length,0);
 audio.setAmbience({rain:.8,tape:.65,clockMs:1600});assert.equal(active().length,2);
 audio.dispose();assert.equal(active().length,0);
});
