"""Crop and scale the shots into src/img. Usage: pictures.py [shot names]"""
import os,sys
from PIL import Image
S=os.environ['SITE_SHOTS']+'/shots/'; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/img/')
W=(2000,1100)
# shot, picture, crop in points (the shots have two pixels a point), widths
P=[('hero','session',None,(2880,1600)),('hero','session-m',(230,80,900,730),(1100,)),
   *((a,'mixer-'+b,(0,202,1920,980),(2600,1300)) for a,b in(('mixer','modern'),('mixer-consoleE','console-e'),('mixer-vintage73','vintage-73'),('mixer-punch','punch'))),
   ('comp','comping',(0,80,1500,680),W),('warp','warp',(0,80,1500,500),W),('midi','midi',(0,234,1500,837.5),W),('fx','fx',(676,82,1500,700),W),('auto','automation',(0,80,1500,620),W)]
for shot,name,box,widths in P:
    if sys.argv[1:] and shot not in sys.argv[1:]: continue
    im=Image.open(S+shot+'.png').convert('RGB')
    if box: im=im.crop([round(v*2) for v in box])
    for w in widths: im.resize((w,round(im.height*w/im.width)),Image.LANCZOS).save(f'{O}{name}-{w}.webp',quality=84,method=6)
    print(name,im.size)
    if name=='session':
        og=Image.new('RGB',(1200,630),(239,231,218)); og.paste(im.resize((1080,720),Image.LANCZOS),(60,70)); og.save(O+'og.jpg',quality=88)
