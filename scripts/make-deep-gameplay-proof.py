"""Assemble actual v0.11 gameplay recordings at original speed, with their synchronized game mix.
Usage: python scripts/make-deep-gameplay-proof.py AIRLOCK.mp4 BOTH-CHIPS.mp4 BOILER.mp4 OUTPUT.mp4
The dual-route capture comes from check-act-one-combo.mjs; the other two from check-deep-boiler.mjs.
"""
from pathlib import Path
from subprocess import run,check_output
import json,sys
def probe(p):return json.loads(check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(p)]))
def duration(p):
 j=probe(p);assert {x['codec_type'] for x in j['streams']}=={'video','audio'}
 v=next(x for x in j['streams'] if x['codec_type']=='video')
 assert (v['width'],v['height'],v['r_frame_rate'])==(1152,648,'30/1');return float(v['duration'])
mob,both,boiler,out=map(Path,sys.argv[1:]);m,q,b=map(duration,(mob,both,boiler));half=round(q*15)/30
assert m>3 and 6<=half<=10 and b>4
# The second chip steers through the same corridor. Cut only its repeated opening walk;
# leave both the approach to its parry and its consequence in the film.
parts=[(mob,0,m,'ШЛЮЗ  /  ДВИЖЕНИЕ'),(both,0,half,''),(both,half+1.9,q-half-1.9,''),(boiler,0,b-.14,'КОТЕЛЬНАЯ  /  БЕРСЕРК-М2')]
font='/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf';cmd=['ffmpeg','-hide_banner','-v','error','-y'];flt=[]
for i,(path,start,dur,title) in enumerate(parts):
 cmd+=['-i',str(path)]
 base=f'trim=start={start:.5f}:duration={dur:.5f},setpts=PTS-STARTPTS'
 if title:base+=f",drawtext=fontfile={font}:text='{title}':fontsize=17:fontcolor=0xe8d0b0:box=1:boxcolor=0x07101b@0.83:boxborderw=6:x=(w-text_w)/2:y=22:enable='lt(t,1.55)'"
 if i==len(parts)-1:base+=f',fade=t=out:st={dur-.16:.5f}:d=0.16'
 flt+=[f'[{i}:v]{base},format=yuv420p[v{i}]',f'[{i}:a]atrim=start={start:.5f}:duration={dur:.5f},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={dur-.035:.5f}:d=0.035[a{i}]']
flt+=[''.join(f'[v{i}][a{i}]' for i in range(4))+'concat=n=4:v=1:a=1[v][a]']
out.parent.mkdir(parents=True,exist_ok=True)
run([*cmd,'-filter_complex_threads','2','-filter_complex',';'.join(flt),'-map','[v]','-map','[a]','-c:v','libx264','-profile:v','high','-crf','18','-preset','fast','-threads','2','-c:a','aac','-b:a','128k','-movflags','+faststart',str(out)],check=True)
run(['ffmpeg','-v','error','-i',str(out),'-f','null','-'],check=True);print(f'{duration(out):.2f}s, {out.stat().st_size} bytes; decoded H.264 and AAC.')
