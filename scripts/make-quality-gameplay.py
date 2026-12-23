"""Assemble the synchronized game audio for the recorded Act I acceptance run.
Inputs are generated with tests/act-one-quality-gameplay.browser.mjs: real frames
from the signed standalone and the game's own Web Audio clock. No stock footage.
"""
from array import array
from pathlib import Path
import hashlib, json, math, subprocess, sys, wave

def assemble(directory:Path,dest:Path):
    m=json.loads((directory/'proof.json').read_text(encoding='utf8'))
    assert not m['errors'] and len(m['sha256'])==64 and m['nframes']>0
    with wave.open(str(directory/'original.wav'),'rb') as f:
        sr=f.getframerate()
        assert sr==48000 and f.getsampwidth()==2 and f.getnchannels()==1
        source=array('h');source.frombytes(f.readframes(f.getnframes()))
    if sys.byteorder!='little': source.byteswap()
    sound=array('h')
    for seg in m['segments']:
        begin=round(sr*seg['start']); size=seg['frames']*(sr//30)
        part=source[begin:begin+size]
        assert len(part)==size,'missing game audio segment'
        # 5 ms only, at cuts. No replacement sounds or backing music.
        for i in range(min(240,len(part)//2)):
            f=i/240;part[i]=round(part[i]*f);part[-i-1]=round(part[-i-1]*f)
        sound.extend(part)
    assert len(sound)==m['nframes']*(sr//30)
    peak=max(abs(v) for v in sound)/32768
    assert peak>.002,'unexpected silence'
    gain=min(16,.84/peak)
    rms=math.sqrt(sum(n*n for n in sound)/len(sound))/32768
    pcm=array('h',(round(n*gain) for n in sound))
    if sys.byteorder!='little':pcm.byteswap()
    with wave.open(str(directory/'edit.wav'),'wb') as f:
        f.setparams((1,2,sr,0,'NONE','not compressed'));f.writeframes(pcm.tobytes())
    dest.parent.mkdir(parents=True,exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(directory/'live.mp4'),'-i',str(directory/'edit.wav'),
      '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart','-metadata','title=Judgement Day | Act I: combat and carry','-metadata','comment=Live gameplay capture, HTML SHA256 '+m['sha256'],str(dest)],check=True)
    prob=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(dest)]))
    video=next(s for s in prob['streams'] if s['codec_type']=='video'); audio=next(s for s in prob['streams'] if s['codec_type']=='audio')
    assert video['codec_name']=='h264' and (video['width'],video['height'])==(1152,648) and video['avg_frame_rate']=='30/1' and int(video['nb_frames'])==m['nframes']
    assert audio['codec_name']=='aac' and abs(float(audio['duration'])-float(video['duration']))<.045
    print(json.dumps({'file':str(dest),'bytes':dest.stat().st_size,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),'build':m['sha256'],'seconds':m['seconds'],'frames':m['nframes'],'sourcePeak':round(peak,4),'sourceRms':round(rms,4),'gain':round(gain,2),'audio':'AAC 48kHz mono','video':'1152x648 H.264 30fps'},ensure_ascii=False))
if __name__=='__main__':
    assemble(Path(sys.argv[1]),Path(sys.argv[2]))
