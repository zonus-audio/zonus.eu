"""Loudness, and the matched before and after files. Usage: audio.py DRY.wav WET.wav OUTDIR"""
import sys,json,numpy as np
from scipy.io import wavfile
from scipy.signal import sosfilt
def lufs(x):
    """BS.1770 K-weighted loudness with its gates, at 48 kHz."""
    y=np.atleast_2d(x.astype(np.float64).T).T
    a=[1.53512485958697,-2.69169618940638,1.19839281085285,1,-1.69065929318241,.73248077421585]; b=[1,-2,1,1,-1.99004745483398,.99007225036621]
    y=sosfilt([a,b],y,axis=0)**2; w,h=19200,4800
    if len(y)<w: return -99.
    c=np.vstack([np.zeros(y.shape[1]),np.cumsum(y,0)]); i=np.arange(0,len(y)-w,h); p=((c[i+w]-c[i])/w).sum(1); L=-.691+10*np.log10(p+1e-12)
    p=p[L>-70]
    if not len(p): return -99.
    r=-.691+10*np.log10(p.mean())-10; q=p[-.691+10*np.log10(p)>r]; return float(-.691+10*np.log10(q.mean()))
if __name__=='__main__':
    w={n:wavfile.read(f)[1].astype(np.float64) for n,f in zip(('dry','wet'),sys.argv[1:3])}
    t=min([-15.]+[lufs(x)+20*np.log10(.89/abs(x).max()) for x in w.values()])
    for n,x in w.items():
        print(n,'in',round(lufs(x),2),'peak',round(abs(x).max(),3),end=' | '); x=x*10**((t-lufs(x))/20); e=np.ones(len(x)); e[-48000:]=np.cos(np.linspace(0,np.pi/2,48000))**2; x*=e[:,None]
        print('out',round(lufs(x),2),'peak',round(abs(x).max(),3)); wavfile.write(f'{sys.argv[3]}/{n}-m.wav',48000,(x*32767).astype(np.int16))
        p=np.abs(x).max(1); m=len(p)//240; q=p[:m*240].reshape(240,m).max(1); json.dump([int(v*99) for v in q/q.max()],open(f'{sys.argv[3]}/{n}.json','w'))
