import test from 'node:test';
import assert from 'node:assert/strict';
import {paintStreetDepth,paintStreetPools,paintLowerTransit} from '../src/street-atmosphere.ts';

type Mark={x:number;y:number;w:number;h:number;ink:string;alpha:number};
function raster(fn:(c:CanvasRenderingContext2D)=>void):Mark[]{
 const marks:Mark[]=[];
 const mock={fillStyle:'',globalAlpha:1,globalCompositeOperation:'source-over',
  save(){},restore(){},fillRect(x:number,y:number,w:number,h:number){
   marks.push({x,y,w,h,ink:this.fillStyle,alpha:this.globalAlpha});
  }};
 fn(mock as unknown as CanvasRenderingContext2D);return marks;
}
test('street layers have ambient movement but no temporal or camera drift in reduced motion',()=>{
 const sample=(t:number,x:number,reduce:boolean)=>raster(c=>paintStreetDepth(c,0,x,t,reduce));
 assert.notDeepEqual(sample(22,80,false),sample(138,122,false));
 assert.deepEqual(sample(22,80,true),sample(138,122,true));
 assert.deepEqual(raster(c=>paintStreetPools(c,2,81,false)),[]);
});
test('moving transit is decorative and remains below the playable sidewalk',()=>{
 const visible=raster(c=>paintLowerTransit(c,0,162,false));
 assert.ok(visible.length>8);
 assert.ok(visible.every(p=>p.y>=206&&p.y+p.h<=216));
 assert.notDeepEqual(visible,raster(c=>paintLowerTransit(c,0,176,false)));
 assert.deepEqual(raster(c=>paintLowerTransit(c,0,162,true)),raster(c=>paintLowerTransit(c,0,176,true)));
 assert.deepEqual(raster(c=>paintLowerTransit(c,1,162,false)),[]);
});
