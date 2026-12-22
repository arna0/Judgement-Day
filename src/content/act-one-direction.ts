/** Cassette I «Фильтр». Graph IDs map beats to authored camera decisions; there is no RNG in shot choice. */
import {dialogueGraph,type A1Speaker} from './act-one.ts';
import {type CutAction,type CutDirection,type CutFlash,type CutShot} from '../types/contracts.ts';
export type CutLine=Readonly<{speaker:A1Speaker|string;text:string;direction?:string;shot?:CutShot;action?:CutAction;flash?:CutFlash;letterbox?:boolean}>;
export type ActOneCutMode='interview'|'rewind'|'memory'|'world';
export type CutEvidence='signature'|'thermal'|'medical'|'receipt'|'charm';
const cue=(shot:CutShot,action?:CutAction,letterbox=false,flash?:CutFlash):CutDirection=>
  Object.freeze({shot,...action&&{action},...letterbox&&{letterbox},...flash&&{flash}});
const wide=cue('wide_room'),tape=cue('closeup_tape'),hands=cue('closeup_hands'),eye=cue('closeup_eye');
export const ACT_ONE_SHOTLIST:Readonly<Record<string,readonly CutDirection[]>>=Object.freeze({
  intro:[tape,cue('wide_room','head_down'),cue('closeup_hands','flip_page'),cue('closeup_eye','scanner_fault',true),cue('wide_room','adjust_glasses')],
  'interrupt/mine':[cue('wide_room','lean_forward',true),cue('wide_room','lean_back',true)],
  'interrupt/notMine':[wide,cue('closeup_hands','write_note')],
  'interrupt/silence':[cue('wide_room','look_away')],
  medical:[cue('insert_evidence','flip_page',true)],
  news:[tape,eye],pack:[hands],ada:[wide,eye,hands,eye,wide],
  'ada/pressure':[wide,hands],'ada/promise':[wide,eye],'ada/family':[cue('ptsd_flash',undefined,true,'backpack'),wide],
  'family-echo':[hands],service:[wide],
  'rewind/0':[cue('closeup_tape',undefined,true),cue('closeup_eye','look_away')],
  'rewind/1':[cue('closeup_tape',undefined,true),cue('closeup_eye','scanner_fault')],
  'rewind/2':[cue('closeup_tape',undefined,true),cue('wide_room','look_away')],
  'rewind/3':[cue('closeup_tape',undefined,true),cue('closeup_eye','rub_temple')],
  'rewind/4':[cue('closeup_tape',undefined,true),cue('closeup_hands','write_note')],
  'rewind/5':[cue('closeup_tape',undefined,true),cue('wide_room','lean_back')],
  thermal:[cue('insert_evidence',undefined,true)],filter:[hands],charm:[cue('insert_evidence',undefined,true)],
  flashback:[cue('ptsd_flash',undefined,true,'negative')],escape:[wide,cue('wide_room',undefined,true,'fire')],
  review:[cue('closeup_hands','close_folder')],
  execution:[cue('wide_room','lean_back'),cue('wide_room','slam_table',true),tape,cue('closeup_eye','rub_temple')],
  'execution-log':[cue('insert_evidence',undefined,true)],
  discrepancy:[cue('insert_evidence',undefined,true),cue('wide_room','remove_glasses',true),wide],
  unresolved:[wide,eye,cue('closeup_hands','write_note')],
  family:[tape],'family-truth':[cue('wide_room','look_at_folder')],'family-private':[cue('wide_room','look_away')],
  stop:[cue('closeup_tape','press_stop',true)],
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
