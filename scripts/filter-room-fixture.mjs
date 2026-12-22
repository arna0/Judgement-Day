// Install only at a documented test boundary. Real campaign tests start without this fixture.
import {FILTER_CASSETTE_KEY,FILTER_CASE_ID} from '../src/act-one-filter-save.ts';
export async function installFilterRoom(page,combat,values={}){
 const checkpoint={v:2,caseId:FILTER_CASE_ID,chapter:'heat',chip:combat.chip,streetX:1010,news:false,pack:false,ada:true,adaRoute:'promise',honesty:0,truth:false,combat,elapsed:0,...values};
 await page.addInitScript(([key,value])=>localStorage.setItem(key,value),[FILTER_CASSETTE_KEY,JSON.stringify(checkpoint)]);
}
