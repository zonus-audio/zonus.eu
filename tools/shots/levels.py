"""Balance the parts by measured loudness: render each alone, then set its gain. Run gen_grieg.py after."""
import os,sys,json,subprocess,numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.io import wavfile
from audio import lufs
S=os.environ['SITE_SHOTS']; H=os.path.dirname(os.path.abspath(__file__)); D=S+'/grieg/'
TARGET={'Melody':-27,'Celesta':-34,'Violin I':-29,'Violin II':-33,'Viola I':-36,'Viola II':-35,'Cello I':-34,'Cello II':-36,'Bass':-32.5,'Triangle':-41,'Strings Pad':-36}
F=D+'levels.json'
if os.path.exists(F): os.remove(F)
def one(n):
    p=D+'solo-'+n.replace(' ','_'); env=dict(os.environ,SOLO=n,EXCERPT='1',ZONUS_RENDER_START='0',ZONUS_RENDER_END='28')
    subprocess.run([sys.executable,H+'/gen_grieg.py',p+'.zproj'],env=env,check=True,stdout=subprocess.DEVNULL)
    subprocess.run([os.environ['ORACLE'],'render',p+'.zproj',p+'.wav'],env=env,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    return n,lufs(wavfile.read(p+'.wav')[1])
with ThreadPoolExecutor(6) as ex: got=dict(ex.map(one,TARGET))
g={n:round(.5*10**((TARGET[n]-v)/20),4) for n,v in got.items()}
for n in g: print(f'{n:12s} {got[n]:6.1f} LUFS  gain {g[n]}')
json.dump(g,open(F,'w'),indent=1)
