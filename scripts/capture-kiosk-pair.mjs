import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const [file,output]=process.argv.slice(2);
if(!file||!output)throw Error('Usage: node scripts/capture-kiosk-pair.mjs input.html output.png');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1152,height:648},reducedMotion:'reduce',offline:true});
 await page.goto(pathToFileURL(resolve(file)).href+'?test&fresh');
 for(let i=0;i<8&&await page.evaluate(()=>window.jd.state.phase==='interview');i++){
  await page.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);
  await page.keyboard.press('Enter');
 }
 await page.waitForFunction(()=>window.jd.state.phase==='memory'&&window.jd.state.room===0);
 await page.keyboard.down('KeyD');
 await page.waitForFunction(()=>window.jd.state.x>=75);
 await page.keyboard.up('KeyD');
 await page.waitForFunction(()=>window.jd.state.grounded&&window.jd.hero.pose==='idle');
 const {x,facing,data}=await page.evaluate(()=>({x:window.jd.state.x,facing:window.jd.state.facing,
  data:document.querySelector('#screen').toDataURL('image/png')}));
 assert.ok(x>=75&&x<91&&facing>0,'Marat must be standing left of Ada and facing her');
 await writeFile(output,Buffer.from(data.split(',')[1],'base64'));
}finally{await browser.close()}
