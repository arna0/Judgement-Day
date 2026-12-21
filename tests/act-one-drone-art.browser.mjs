// Real native-resolution Canvas pixels. Optional gallery:
// JD_DRONE_OUTPUT=evidence/drone-art node tests/act-one-drone-art.browser.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import ts from 'typescript';

const root= fileURLToPath(new URL('../',import.meta.url));
const origin='http://judgement-day.test/';
const output=process.env.JD_DRONE_OUTPUT;
const executablePath=process.env.CHROMIUM || (existsSync('/tmp/chromium')?'/tmp/chromium':undefined);
const src = new Set(['act-one-drone-art.ts','act-one-heat-art.ts','act-one-ink.ts']);
let browser;
try {
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1190,height:940}});
  await page.route(origin+'**',async route=>{
    const path=new URL(route.request().url()).pathname.slice(1);
    if(path==='')return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ru"><meta charset="utf-8"><title>Judgement Day · дроны</title><body></body></html>'});
    if(!src.has(path))return route.fulfill({status:404});
    let wire;
    try { wire=await readFile(join(root,'src',path),'utf8'); }
    catch { return route.fulfill({status:404}); }
    const {outputText}=ts.transpileModule(wire,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
    return route.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:outputText});
  });
  await page.goto(origin);
  const result=await page.evaluate(async()=>{
    const {paintActOneDrones}=await import('/act-one-drone-art.ts');
    const {paintActOneRoom}=await import('/act-one-heat-art.ts');
    const W=384,H=216;
    const floor=184;
    function canvas(){
      const el=document.createElement('canvas');
      el.width=W;el.height=H;
      return el;
    }
    const blank=[22,23,34,255];
    const drone={id:'vector-watch',x:130,y:65,facing:1,alert:'patrol',laserTicks:0,targetX:214,targetY:139,age:14,vx:.9};
    const panel={x:100,y:165,progress:0,disabled:false};
    const palette=['patrol','suspicious','alert'];
    // All coordinates here are fixture inputs, not pixels copied from the implementation.
    function snap(drones=[],box=null,camera=0,tick=12,reduced=false){
      const el=canvas();
      const ctx=el.getContext('2d',{willReadFrequently:true});
      ctx.fillStyle='#161722';ctx.fillRect(0,0,W,H);
      paintActOneDrones(ctx,drones,box,camera,tick,reduced);
      return {
        pixel:(x,y)=>[...ctx.getImageData(x,y,1,1).data],
        rgba:()=>ctx.getImageData(0,0,W,H).data,
        count:(x,y,w,h,predicate)=>{
          const {data}=ctx.getImageData(x,y,w,h);let total=0;
          for(let i=0;i<data.length;i+=4)if(predicate(data[i],data[i+1],data[i+2]))total++;
          return total;
        },
      };
    }
    function bounds(snap){
      const data=snap.rgba();let minX=W,minY=H,maxX=-1,maxY=-1;
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const i=4*(W*y+x);
        if(data[i]===blank[0]&&data[i+1]===blank[1]&&data[i+2]===blank[2])continue;
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      }
      return {minX,minY,maxX,maxY};
    }
    const samples=palette.map(alert=>snap([{...drone,alert}],null,0,12,true).pixel(154,121));
    const active=snap([drone],null,0,12,true);
    const panned=snap([drone],null,39,12,true);
    const reversed=snap([{...drone,facing:-1}],null,0,12,true);
    const pannedSame= [[130,63],[155,116],[143,140],[138,99]].every(([x,y])=>
      active.pixel(x,y).join()===panned.pixel(x-39,y).join());
    const lock={...drone,alert:'alert',laserTicks:22};
    const unlocked=snap([{...lock,laserTicks:0}]);
    const locked=snap([lock]);
    const softLocked=snap([lock],null,0,47,true);
    const softLockedAgain=snap([lock],null,0,12,true);
    const old={...drone,y:179,alert:'disabled',disabled:'panel',age:200};
    const disabled=snap([{...old}],null,0,1,true);
    const broken=snap([{...old,disabled:'blade',age:30}]);
    const charged=snap([{...old,disabled:'emp',age:30}]);
    const noLaser=snap([{...old,laserTicks:22}],null,0,1,true);
    const offscreen=snap([{...drone,x:-430}],{...panel,x:940},0,12,true);
    const lockedWithQuietScope=snap([lock],null,0,12,false);
    const barRegion=(s)=>s.count(84,139,32,17,(r,g,b)=>g>130&&r>115&&b<120);
    const bars=[0,.18,.52,.82,1].map(progress=>barRegion(snap([],{...panel,progress},0,12,true)));
    const crossed=barRegion(snap([],{...panel,progress:1,disabled:true},0,12,true));
    const previous=canvas().getContext('2d');
    previous.globalCompositeOperation='screen';previous.globalAlpha=.38;previous.imageSmoothingEnabled=true;
    previous.fillStyle='#779988';
    paintActOneDrones(previous,[lock],panel,0,12,false);
    const state=[previous.globalCompositeOperation,previous.globalAlpha,previous.imageSmoothingEnabled,previous.fillStyle];
    const body=bounds(disabled);
    const reducedFrame=softLockedAgain.rgba(), disabledFrame=noLaser.rgba();
    // Optional visual evidence: actual production drawing routines, no fake cones in this fixture.
    document.body.style.cssText='background:#0d0f1b;color:#dddfe6;font:16px monospace';
    document.body.innerHTML='<h1>КАССЕТА I / ДРОНЫ «ВЕКТОРА»</h1><p>Визуальные состояния внутри «Тепла» · нативные пиксели × 1.5</p><main></main>';
    const grid=document.querySelector('main');
    grid.style.cssText='display:grid;grid-template-columns:repeat(2,576px);gap:12px';
    const scene={width:690,floor,exitX:667,platforms:[{x:85,y:151,w:75},{x:169,y:120,w:83},{x:280,y:128,w:173}],cover:[{x:218,y:161,w:42,h:23}]};
    const examples=[
      ['01 / ПАТРУЛЬ И ЩИТОК',[{...drone,x:176,y:80}],{...panel,x:78}],
      ['02 / ПРОВЕРКА ШУМА',[{...drone,x:176,y:80,alert:'suspicious'}],null],
      ['03 / ТРЕВОГА · ЗАРЯДКА',[{...lock,x:181,y:82,targetX:253,targetY:167}],null],
      ['04 / ВЗЛОМ · УДЕРЖИВАНИЕ E',[],{...panel,x:164,progress:.58}],
      ['05 / ТИХИЙ ШАГ · ЭМИ',[{...old,x:181,disabled:'emp',age:30}],null],
      ['06 / СБИТ · ДЫМ И ИСКРЫ',[{...old,x:181,disabled:'blade',age:30}],null],
    ];
    for(const [label,drones,p] of examples){
      const el=canvas();el.style.cssText='display:block;width:576px;height:324px;image-rendering:pixelated';
      const ctx=el.getContext('2d');
      paintActOneRoom(ctx,1,scene,0,12,false);
      paintActOneDrones(ctx,drones,p,0,12,false);
      const item=document.createElement('section');
      const caption=document.createElement('p');
      caption.textContent=label;caption.style.cssText='margin:4px 0 5px;color:#c6e6e3;font-size:15px';
      item.append(caption,el);grid.append(item);
    }
    return {
      samples,offStage:active.pixel(220,185),corner:locked.pixel(10,10),pannedSame,
      mirrored:[active.pixel(181,121),reversed.pixel(181,121),reversed.pixel(79,121),active.pixel(79,121)],
      lock:[unlocked.pixel(214,139),locked.pixel(214,139),softLocked.pixel(214,139)],
      bright:[unlocked,lockedWithQuietScope,softLocked].map(s=>s.count(124,61,25,14,(r,g,b)=>r>235&&g>200&&b>170)),
      reducedStable:softLocked.rgba().every((v,i)=>v===reducedFrame[i]),
      panelOffStable:disabled.rgba().every((v,i)=>v===disabledFrame[i]),
      noOffstagePainting:offscreen.rgba().every((v,i)=>v===blank[i%4]),
      size:[body.maxX-body.minX+1,body.maxY-body.minY+1],
      smoke:broken.count(105,144,45,28,(r,g,b)=>g>23&&r>22),
      emp:charged.count(105,144,45,38,(r,g,b)=>b>120&&b-r>26),
      deadBlue:disabled.count(105,144,45,38,(r,g,b)=>b>120&&b-r>26),
      state,bars,crossed,
    };
  });
  const [cyan,amber,red]=result.samples;
  assert.ok(cyan[1]>cyan[0]+25&&cyan[2]>cyan[0]+25,'patrol: cyan visible across the field');
  assert.ok(amber[0]>amber[2]+24&&amber[1]>amber[2]+12,'investigate: gold instead of cyan');
  assert.ok(red[0]>red[1]+35&&red[0]>red[2]+20,'alert: red instead of gold');
  const dark=[22,23,34,255];
  assert.deepEqual(result.offStage,dark,'scanner clips at the floor');
  assert.deepEqual(result.corner,dark,'no dimming or bloom over entire stage');
  assert.equal(result.pannedSame,true,'camera position is applied to body and field alike');
  assert.deepEqual(result.mirrored[0],result.mirrored[2],'the scanner mirrors around the shared center');
  assert.deepEqual(result.mirrored[1],dark);assert.deepEqual(result.mirrored[3],dark);
  assert.notDeepEqual(result.lock[1],result.lock[0],'telegraph reaches locked position');
  assert.notDeepEqual(result.lock[2],result.lock[0],'reduced motion keeps telegraph visible');
  assert.ok(result.bright[1]>result.bright[0],'brief hard white glint at the emitter');
  assert.ok(result.bright[2]<result.bright[1],'reduced motion omits white burst');
  assert.equal(result.reducedStable,true,'reduced motion keeps a stable frame');
  assert.equal(result.panelOffStable,true,'hardware cut never retains a ghost aim line');
  assert.equal(result.noOffstagePainting,true,'offscreen entities cannot tint the background');
  assert.deepEqual(result.size,[14,10],'native hull footprint');
  assert.ok(result.smoke>5,'crash shows debris or smoke');assert.ok(result.emp>result.deadBlue+4,'EMP makes visible cool arcs');
  assert.deepEqual(result.state,['screen',.38,true,'#779988'],'other actors keep their rendering state');
  assert.ok(result.bars.every((n,i)=>i===0||n>result.bars[i-1]),'progress steps are visible and monotonic');
  assert.ok(result.crossed<result.bars.at(-1),'completed panel removes active progress');
  if(output){
    await mkdir(output,{recursive:true});
    await page.screenshot({path:join(output,'drone-states.png'),fullPage:true});
  }
  console.log('Drone art: scanner palette, camera/mirror, aim line, 14×10 hull, three consequences, reduced motion, backing state, and panel progress verified in Chromium.');
} finally {
  await browser?.close();
}
