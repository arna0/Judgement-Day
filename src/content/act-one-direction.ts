/** Cassette I «Фильтр». Graph IDs map beats to authored camera decisions; there is no RNG in shot choice. */
import {dialogueGraph,type A1Speaker} from './act-one.ts';
import {type CutAction,type CutDirection,type CutFlash,type CutShot} from '../types/contracts.ts';
export type CutLine=Readonly<{speaker:A1Speaker|string;text:string;direction?:string;shot?:CutShot;action?:CutAction;flash?:CutFlash;letterbox?:boolean}>;
export type ActOneCutMode='interview'|'rewind'|'memory'|'world';
export type CutEvidence='signature'|'thermal'|'medical'|'receipt'|'charm';
const cue=(shot:CutShot,action?:CutAction,letterbox=false,flash?:CutFlash):CutDirection=>
  Object.freeze({shot,...action&&{action},...letterbox&&{letterbox},...flash&&{flash}});
const wide=cue('wide_room'),tape=cue('closeup_tape'),hands=cue('closeup_hands'),eye=cue('closeup_eye');
const doc=cue('ots_doctor'),marat=cue('ots_marat'),desk=cue('desk_confrontation'),win=cue('window_reflection');
export const ACT_ONE_SHOTLIST:Readonly<Record<string,readonly CutDirection[]>>=Object.freeze({
  intro:[tape,cue('wide_room','head_down'),cue('closeup_hands','flip_page'),cue('ots_marat','scanner_fault',true),doc,cue('ots_marat','look_away'),cue('closeup_hands','write_note'),eye,cue('ots_doctor','look_at_folder'),desk,cue('ots_doctor','write_note'),win,cue('ots_doctor','adjust_glasses')],
  'interrupt/mine':[cue('desk_confrontation','lean_forward',true),cue('ots_doctor','lean_back',true),tape,cue('closeup_hands','write_note'),marat],
  'interrupt/notMine':[doc,cue('closeup_hands','write_note'),marat,eye,cue('window_reflection','look_away')],
  'interrupt/silence':[cue('ots_marat','look_away'),hands,tape,cue('ots_doctor','look_at_folder')],
  medical:[cue('insert_evidence','flip_page',true),doc,marat,desk,cue('insert_evidence','look_at_folder')],
  news:[tape,eye],
  pack:[hands],
  ada:[wide,marat,hands,doc,win,eye,hands,desk,marat,hands,doc,win,eye,hands,wide],
  'ada/pressure':[desk,hands,doc,eye,marat,wide],
  'ada/promise':[doc,eye,hands,marat,win,hands],
  'ada/family':[cue('ptsd_flash',undefined,true,'backpack'),win,eye,hands,marat,wide],
  'family-echo':[hands],
  service:[wide],
  'rewind/0':[cue('closeup_tape',undefined,true),cue('ots_marat','look_away')],
  'rewind/1':[cue('closeup_tape',undefined,true),cue('closeup_eye','scanner_fault')],
  'rewind/2':[cue('closeup_tape',undefined,true),cue('window_reflection','look_away')],
  'rewind/3':[cue('closeup_tape',undefined,true),cue('ots_marat','rub_temple')],
  'rewind/4':[cue('closeup_tape',undefined,true),cue('closeup_hands','write_note')],
  'rewind/5':[cue('closeup_tape',undefined,true),cue('ots_doctor','lean_back')],
  thermal:[cue('insert_evidence',undefined,true)],
  filter:[hands],
  charm:[cue('insert_evidence',undefined,true)],
  flashback:[cue('ptsd_flash',undefined,true,'negative')],
  escape:[wide,cue('window_reflection',undefined,true,'fire')],
  review:[cue('closeup_hands','close_folder'),desk,tape,cue('ots_marat','look_away'),doc,eye,win,cue('ots_marat','head_down')],
  execution:[cue('ots_doctor','lean_back'),cue('desk_confrontation','slam_table',true),tape,cue('closeup_eye','rub_temple'),cue('closeup_hands','write_note'),doc,marat,eye],
  'execution-log':[cue('insert_evidence',undefined,true),doc,cue('closeup_hands','write_note')],
  discrepancy:[cue('insert_evidence',undefined,true),cue('wide_room','remove_glasses',true),doc,desk,cue('insert_evidence'),marat,win],
  unresolved:[win,eye,hands,doc,marat,eye,cue('closeup_hands','write_note')],
  family:[tape],
  'family-truth':[cue('wide_room','look_at_folder'),win,eye,marat,doc],
  'family-private':[cue('ots_marat','look_away'),hands,win,doc],
  stop:[cue('closeup_tape','press_stop',true)],
  'route-review/open':[cue('closeup_hands','write_note'),cue('ots_doctor','lean_back')],
  'route-review/gallery-upper':[desk,cue('ots_marat','look_away'),doc],
  'route-review/gallery-lower':[desk,hands,cue('ots_doctor','look_at_folder')],
  'route-review/distribution-upper':[cue('desk_confrontation','lean_forward'),marat,doc],
  'route-review/distribution-lower':[doc,cue('ots_marat','look_away'),tape],
  'route-review/close':[cue('window_reflection','head_down'),tape],
  'ada/revisit-archive':[wide,hands],
  'ada/revisit-pressure':[desk,hands,doc],
  'ada/revisit-promise':[doc,hands,marat],
  'ada/revisit-family':[win,eye,hands],
  'gallery-check':[tape,desk,hands,eye,doc,marat],
  'gallery-upper':[hands,marat],
  'gallery-lower':[hands,doc],
  'distribution-check':[tape,eye,hands,desk,marat,doc],
  'distribution-upper':[hands,marat],
  'distribution-lower':[hands,doc],
});
type Entry={dir:CutDirection;prop:CutEvidence};
const byLine=new WeakMap<CutLine,Entry>(),byText=new Map<string,Entry>();
const props:Readonly<Record<string,CutEvidence>>={
  medical:'medical',thermal:'receipt',discrepancy:'receipt','execution-log':'receipt',charm:'charm',
  flashback:'charm',family:'charm','family-truth':'charm','family-private':'charm',
};
const key=(l:CutLine)=>l.speaker+'\0'+l.text;
for(const node of dialogueGraph){
  const list=ACT_ONE_SHOTLIST[node.id];
  node.lines.forEach((line,i)=>{if(list?.[i]){const entry={dir:list[i],prop:props[node.id]??'signature'};byLine.set(line,entry);byText.set(key(line),entry)}});
}
const rhythm=[wide,tape,hands,eye,cue('insert_evidence')];
export function getActOneCutDirection(line:CutLine|undefined,index:number,mode:ActOneCutMode='interview'):CutDirection{
  const position=Math.max(0,Math.trunc(Number.isFinite(index)?index:0));
  if(line?.shot)return cue(line.shot,line.action,line.letterbox,line.flash);
  const authored=line?(byLine.get(line)??byText.get(key(line))):undefined;if(authored)return authored.dir;
  if(line?.direction==='remove-glasses')return cue('wide_room','remove_glasses',true);
  if(line?.direction==='turn-off-recorder')return cue('closeup_tape','press_stop',true);
  if(mode==='rewind'&&position===0)return cue('closeup_tape',undefined,true);
  if(mode==='memory'&&position===0)return cue('ptsd_flash',undefined,true,'backpack');
  return rhythm[position%rhythm.length];
}
export function getActOneCutEvidence(line?:CutLine):CutEvidence{
  const authored=line?(byLine.get(line)??byText.get(key(line))):undefined;if(authored)return authored.prop;
  const text=line?.text??'';
  if(/№\s*88|23:00|накладн/ui.test(text))return 'receipt';
  if(/медкарт|модуль стоял/ui.test(text))return 'medical';
  if(/брелок|красный пластик/ui.test(text))return 'charm';
  // Legacy render probes only; this document is never emitted by the Filter story.
  if(/22:47|термодатч/ui.test(text))return 'thermal';
  return 'signature';
}
