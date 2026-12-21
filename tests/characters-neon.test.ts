import test from 'node:test';
import assert from 'node:assert/strict';
import * as art from '../src/characters.ts';

type Dab = Readonly<[number,number,number,number,string,number,string]>;
type Options = Parameters<typeof art.drawCharacter>[3];
function surface() {
  const dabs:Dab[]=[];
  const ctx={
    fillStyle:'#000000', globalAlpha:1, globalCompositeOperation:'source-over',
    fillRect(x:number,y:number,w:number,h:number) {
      dabs.push([x,y,w,h,this.fillStyle,this.globalAlpha,this.globalCompositeOperation]);
    },
  };
  return {ctx:ctx as unknown as CanvasRenderingContext2D,dabs};
}
function paint(target:ReturnType<typeof surface>,x:number,y:number,options:Options):Dab[] {
  target.dabs.length=0;
  art.drawCharacter(target.ctx,x,y,options);
  return target.dabs.slice();
}
function extents(d:Dab[]) {
  return {
    left:Math.min(...d.map(v=>v[0])),right:Math.max(...d.map(v=>v[0]+v[2])),
    top:Math.min(...d.map(v=>v[1])),feet:Math.max(...d.map(v=>v[1]+v[3])),
  };
}
const marat={kind:'marat'} as const;
const run={...marat,pose:'run'} as const;
test('the four authored walking frames loop and keep the head still and the feet anchored',()=>{
  const t=surface();
  const four=Array.from({length:4},(_,frame)=>paint(t,70,100,{...run,frame}));
  assert.equal(new Set(four.map(cell=>JSON.stringify(cell))).size,4);
  assert.deepEqual(paint(t,70,100,{...run,frame:4}),four[0]);
  const heads=four.map(cell=>cell.filter(([,y])=>y<79));
  for(const [i,cell] of four.entries()){
    assert.equal(extents(cell).feet,100);
    assert.deepEqual(heads[i],heads[0]);
  }
});
test('minimal Marat stays within a 17 by 31 pixel silhouette in every pose',()=>{
  for(const pose of ['idle','run','rise','fall','dash'] as const){
    for(const frame of [0,1,2,3]){
      const {left,right,top,feet}=extents(paint(surface(),100,100,{...marat,pose,frame,tick:86,trail:true}));
      assert.ok(right-left<=17);
      assert.ok(feet-top>=28&&feet-top<=31);
      assert.equal(feet,100);
    }
  }
});
test('Q and Chrono draw one opaque sprite, with no ghost, flutter, or runtime state',()=>{
  const t=surface();
  for(let tick=0;tick<28;tick++)paint(t,38+tick*2,100,{...run,tick,frame:tick,trail:true});
  for(const pose of ['idle','run','rise','fall','dash'] as const){
    const opts={...marat,pose,frame:1};
    const after=paint(t,96,100,{...opts,tick:28,trail:true});
    const fresh=paint(surface(),96,100,opts);
    assert.deepEqual(after,fresh);
    assert.ok(after.every((v)=>v[5]===1&&v[6]==='source-over'));
  }
  art.resetCharacterEffects(t.ctx);
  assert.equal(t.ctx.globalAlpha,1);
  assert.equal(t.ctx.globalCompositeOperation,'source-over');
});
test('both air phases share the restrained pose; a dash lowers it without shifting the foot anchor',()=>{
  const t=surface();
  assert.deepEqual(paint(t,100,100,{...marat,pose:'rise'}),paint(t,100,100,{...marat,pose:'fall'}));
  const idle=extents(paint(t,100,100,marat));
  const dash=extents(paint(t,100,100,{...marat,pose:'dash'}));
  assert.ok(dash.top>idle.top);
  assert.equal(dash.feet,idle.feet);
});
test('reduced mode fixes the walk frame even if tick and direction timing change',()=>{
  const t=surface();
  assert.deepEqual(paint(t,70,100,{...run,frame:0,tick:15,reduce:true,trail:true}),
    paint(t,70,100,{...run,frame:3,tick:59,reduce:true,trail:true}));
});
test('Ada acknowledges proximity, keeps embers local and lowers her hand',()=>{
  const t=surface();
  const far=paint(t,100,100,{kind:'ada',tick:8,near:false});
  const near=paint(t,100,100,{kind:'ada',tick:8,near:true});
  assert.notDeepEqual(near,far);
  const idle=paint(t,100,100,{kind:'ada',tick:115,near:true});
  assert.notDeepEqual(idle,near);
  const glow=idle.filter((v)=>v[6]==='lighter');
  assert.ok(glow.length>0&&glow.every(([x,y,w,h])=>x>=96&&x+w<=116&&y>=50&&y+h<85));
  const upper=idle.find((v)=>v[4]==='#ec9a64');
  const lower=paint(t,100,100,{kind:'ada',tick:153,near:true}).find((v)=>v[4]==='#ec9a64');
  assert.ok(upper&&lower&&lower[1]-upper[1]>=6);
});
