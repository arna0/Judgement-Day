import test from 'node:test';
import assert from 'node:assert/strict';
import { aimAtPoint, keyboardDirection, pointOnFrame } from '../src/act-one-aim.ts';

test('mouse aim accounts for the 16:9 canvas rect, scroll camera and standing or crouched hand',()=>{
 const rect={left:101,top:37,width:768,height:432};
 const a=pointOnFrame(101+98*2,37+124*2,rect);
 assert.deepEqual(a,{x:98,y:124});
 assert.deepEqual(aimAtPoint(a,210,308,140,false,1),{aimX:1,aimY:0});
 assert.deepEqual(aimAtPoint(a,210,308,155,false,1),{aimX:0,aimY:-1});
 const diagonal=aimAtPoint({x:40,y:190},210,310,139,true,1);
 assert.ok(Math.abs(diagonal.aimX+Math.SQRT1_2)<1e-10);
 assert.ok(Math.abs(diagonal.aimY-Math.SQRT1_2)<1e-10);
});
test('keys aim in both dimensions; neutral or invalid points fall back to actual facing',()=>{
 assert.deepEqual(keyboardDirection(-1,0,1),{aimX:-1,aimY:0});
 assert.deepEqual(keyboardDirection(0,1,-1),{aimX:0,aimY:1});
 assert.deepEqual(keyboardDirection(0,0,-1),{aimX:-1,aimY:0});
 assert.deepEqual(aimAtPoint({x:NaN,y:0},0,10,20,false,-1),{aimX:-1,aimY:0});
 assert.equal(pointOnFrame(4,7,{left:0,top:0,width:0,height:0}),null);
});
