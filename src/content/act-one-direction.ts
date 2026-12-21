/** A tape cue sheet. Text and translations remain in act-one.ts; each entry here is keyed by node and beat. */
import { dialogueGraph, type A1Speaker } from './act-one.ts';
import { type CutAction, type CutDirection, type CutFlash, type CutShot } from '../types/contracts.ts';
export type CutLine=Readonly<{speaker:A1Speaker|string;text:string;direction?:string;shot?:CutShot;action?:CutAction;flash?:CutFlash;letterbox?:boolean}>;
export type ActOneCutMode='interview'|'rewind'|'memory'|'world';
export type CutEvidence='signature'|'thermal'|'charm';
const cue=(shot:CutShot,action?:CutAction,letterbox=false,flash?:CutFlash):CutDirection=>Object.freeze({shot,...action&&{action},...letterbox&&{letterbox},...flash&&{flash}});
const wide=cue('wide_room'),tape=cue('closeup_tape'),hands=cue('closeup_hands'),eye=cue('closeup_eye');
export const ACT_ONE_SHOTLIST:Readonly<Record<string,readonly CutDirection[]>>=Object.freeze({
 intro:[cue('wide_room','write_note'),tape,cue('closeup_hands','flip_page'),cue('closeup_eye','rub_temple',true),cue('insert_evidence',undefined,true),cue('wide_room','lean_forward',true)],
 'interrupt/mine':[cue('closeup_hands','slam_table',true),cue('wide_room','lean_back',true)],
 'interrupt/notMine':[cue('wide_room','lean_forward'),cue('closeup_hands','write_note')],
 'interrupt/silence':[tape,cue('closeup_eye','look_away')],
 medical:[cue('closeup_hands','flip_page')],
 news:[wide,tape,eye],pack:[wide,hands],ada:[wide,hands,eye,wide],
 'ada/pressure':[wide,hands,tape],'ada/promise':[wide,eye,hands],
 'ada/family':[cue('wide_room',undefined,true,'backpack'),wide,eye,hands],
 'family-echo':[cue('ptsd_flash',undefined,true,'backpack')],
 service:[wide],
 'rewind/0':[cue('closeup_tape',undefined,true),cue('closeup_eye','look_away')],
 'rewind/1':[cue('closeup_tape',undefined,true),cue('closeup_hands','rub_temple')],
 'rewind/2':[cue('closeup_tape',undefined,true),cue('wide_room','look_away')],
 'rewind/3':[cue('closeup_tape',undefined,true),cue('closeup_eye','rub_temple')],
 'rewind/4':[cue('closeup_tape',undefined,true),cue('closeup_hands','write_note')],
 'rewind/5':[cue('closeup_tape',undefined,true),cue('wide_room','lean_back')],
 thermal:[tape,cue('insert_evidence',undefined,true),hands],
 charm:[cue('ptsd_flash',undefined,true,'negative')],
 flashback:[cue('wide_room',undefined,true,'backpack'),hands,eye],
 escape:[wide,eye],
 review:[cue('wide_room','flip_page'),cue('closeup_eye','look_away',true,'fire')],
 execution:[cue('closeup_hands','write_note'),cue('closeup_eye','rub_temple',true),cue('wide_room','lean_back')],
 'execution-log':[cue('insert_evidence',undefined,true)],
 discrepancy:[cue('insert_evidence',undefined,true),cue('wide_room','remove_glasses',true),cue('closeup_hands','write_note')],
 unresolved:[tape,cue('closeup_eye','look_away'),cue('closeup_hands','flip_page')],
 family:[cue('closeup_hands',undefined,true,'backpack')],
 'family-ada':[cue('closeup_tape',undefined,true)],
 'family-truth':[cue('closeup_eye','rub_temple',true,'negative'),cue('wide_room','lean_back',true),cue('closeup_hands','look_away')],
 'family-private':[cue('closeup_eye','look_away'),cue('wide_room','lean_back')],
 stop:[cue('closeup_tape',undefined,true)],
});
const byLine=new WeakMap<CutLine,CutDirection>(),byText=new Map<string,CutDirection>();
for(const node of dialogueGraph){const list=ACT_ONE_SHOTLIST[node.id];for(const [i,line] of node.lines.entries()){if(list?.[i]){byLine.set(line,list[i]);byText.set(line.speaker+'\0'+line.text,list[i]);}}}
const rhythm=[wide,tape,hands,eye,cue('insert_evidence')];
export function getActOneCutDirection(line:CutLine|undefined,index:number,mode:ActOneCutMode='interview'):CutDirection{
 const position=Math.max(0,Math.trunc(Number.isFinite(index)?index:0));
 if(line?.shot)return cue(line.shot,line.action,line.letterbox,line.flash);
 const authored=line?(byLine.get(line)??byText.get(line.speaker+'\0'+line.text)):undefined;if(authored)return authored;
 if(line?.direction==='remove-glasses')return cue('wide_room','remove_glasses',true);
 if(line?.direction==='turn-off-recorder'||(mode==='rewind'&&position===0))return cue('closeup_tape',undefined,true);
 if(mode==='memory'&&position===0)return cue('ptsd_flash',undefined,true,'backpack');
 if(line&&/чья это подпись/i.test(line.text))return cue('insert_evidence',undefined,true);
 return rhythm[position%rhythm.length];
}
export function getActOneCutEvidence(line?:CutLine):CutEvidence{
 const text=line?.text??'';if(/22:47|дистанционн|термодатч/i.test(text))return 'thermal';
 return /брелок|нитк|заяц/i.test(text)?'charm':'signature';
}
