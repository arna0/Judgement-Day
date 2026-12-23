from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
# After recording tests/act-one-quality-motion.browser.mjs against both builds,
# place their unmodified 52x41 native captures in baseline/ and final/.
import sys
p=Path(sys.argv[1]) if len(sys.argv)>1 else Path('evidence/quality-motion');bg='#0a1019';fg='#e0e7df';sub='#a5b4ba'
def f(size,b=False,mono=False):
 name='DejaVuSansMono' if mono else 'DejaVuSans';return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/'+name+('-Bold'if b else '')+'.ttf',size)
im=Image.new('RGB',(1088,558),bg);d=ImageDraw.Draw(im)
d.text((20,10),'МАРАТ    /    ПЕРВЫЙ АКТ',font=f(22,True),fill=fg)
d.text((21,43),'Один участок шлюза и одинаковый ввод в обеих версиях. Увеличение ровно в 3 раза.',font=f(15),fill=sub)
def row(y,title,source,files,labels=None):
 d.text((20,y),title,font=f(16,True),fill=fg)
 for i,file in enumerate(files):
  tile=Image.open(p/source/(file+'.png')).convert('RGB').crop((3,1,46,40)).resize((129,117),Image.Resampling.NEAREST)
  x=20+i*132;im.paste(tile,(x,y+26))
  if labels:d.text((x+2,y+148),labels[i],font=f(12,False,True),fill=sub)
keys=['walk-'+str(x) for x in range(8)]
row(75,'Было   /   корпус уходил вперёд, таз оставался сзади','baseline',keys)
row(228,'Стало   /   вес переносится с ноги на ногу, корпус остаётся над ремнём','final',keys)
row(382,'Удар    /   6 кадров замаха, 6 контакта, 9 возврата при 60 Гц','final',
 ['hit-00','hit-02','hit-04','hit-06','hit-08','hit-10','hit-12','hit-18'],
 ['замах 01','замах 03','замах 05','контакт 07','контакт 09','контакт 11','возврат 13','возврат 19'])
im.save(p/'Judgement-Day-Marat-Before-After.png',optimize=True)
