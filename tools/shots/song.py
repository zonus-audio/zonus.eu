"""Original demo piece 'Night Signal' (E minor, 108 BPM), synthesised from scratch."""
import numpy as np, sys, json
from scipy.signal import butter, sosfilt, lfilter
from scipy.io import wavfile
SR=48000; BPM=108.0; BEAT=60/BPM; BAR=4*BEAT
OUT=sys.argv[1]
rng=np.random.default_rng(7)
def f(m): return 440*2**((m-69)/12)
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo,min(hi,SR/2-100)],'band',fs=SR,output='sos'),x)
def lp(x,c,o=2): return sosfilt(butter(o,c,'low',fs=SR,output='sos'),x)
def hp(x,c,o=2): return sosfilt(butter(o,c,'high',fs=SR,output='sos'),x)
def buf(bars): return np.zeros(int(bars*BAR*SR)+SR//10)
def add(b,x,t):
    i=int(max(0,t)*SR); n=min(len(x),len(b)-i)
    if n>0: b[i:i+n]+=x[:n]
def save(name,x,peak=.7):
    m=np.max(np.abs(x)) or 1; x=x/m*peak
    wavfile.write(f'{OUT}/{name}.wav',SR,(x*32767).astype(np.int16) if x.ndim==1 else (x*32767).astype(np.int16))
# --- drums
def kick():
    t=np.arange(int(.38*SR))/SR; fr=47+120*np.exp(-t*38)
    return np.sin(2*np.pi*np.cumsum(fr)/SR)*np.exp(-t*8.5)+.35*hp(rng.normal(size=len(t)),2500)*np.exp(-t*260)
def snare(v=1):
    t=np.arange(int(.30*SR))/SR
    return v*(.6*np.sin(2*np.pi*(188+45*np.exp(-t*45))*t)*np.exp(-t*19)+.55*bp(rng.normal(size=len(t)),900,9500)*np.exp(-t*17))
def hat(d=.05,v=1):
    t=np.arange(int(d*5*SR))/SR; return v*hp(rng.normal(size=len(t)),7500,4)*np.exp(-t/d)
def crash():
    t=np.arange(int(2.6*SR))/SR; return hp(rng.normal(size=len(t)),4200,3)*np.exp(-t*1.7)
def drums(name,bars,kp,sp,hats,opens=(),fill=False,crash0=False):
    k,s,h=buf(bars),buf(bars),buf(bars)
    for b in range(bars):
        last=fill and b==bars-1
        for p in kp[b%len(kp)]: add(k,kick()*rng.uniform(.9,1),b*BAR+p*BEAT)
        for p in sp: 
            if not(last and p>2.9): add(s,snare(rng.uniform(.9,1)),b*BAR+p*BEAT+rng.normal(0,.002))
        if last:
            for i,p in enumerate(np.arange(2.5,4,.25)): add(s,snare(.45+.1*i),b*BAR+p*BEAT)
        for i in range(int(4/hats)):
            p=i*hats; v=(1 if i%2==0 else .55)*rng.uniform(.8,1)
            add(h,hat(.16 if p in opens else .03,v*.8),b*BAR+p*BEAT+rng.normal(0,.0015))
    if crash0: add(h,crash()*.8,0)
    save(f'kick-{name}',k,.85); save(f'snare-{name}',s,.75); save(f'hats-{name}',h,.45)
    def verb(x):
        ir=rng.normal(size=int(.55*SR))*np.exp(-np.arange(int(.55*SR))/SR*8.5); n=len(x)+len(ir)
        return np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n)[:len(x)]
    d=k*.8+s+h*.4
    save(f'room-{name}',lp(np.stack([verb(d),verb(d)],1).T,6500).T,.5)
drums('verse',8,[[0,2.5],[0,1.75,2.5]],[1,3],.5,(3.5,),fill=True)
drums('chorus',8,[[0,.75,2,2.75],[0,1.5,2,2.5]],[1,3],.25,(1.5,3.5),fill=True,crash0=True)
# --- harmony: Em  C  G  D  | chorus C D Em G
V=[(40,[52,59,64,67,71]),(36,[48,55,60,64,71]),(43,[55,59,62,67,74]),(38,[50,57,62,66,74])]
C=[(36,[48,55,60,64,67]),(38,[50,57,62,66,69]),(40,[52,59,64,67,71]),(43,[55,59,62,67,71])]
def saw(fr,n,ph=0):
    p=(np.cumsum(np.full(n,fr) if np.isscalar(fr) else fr)/SR+ph)%1
    dt=(fr if np.isscalar(fr) else fr)/SR; y=2*p-1
    m=p<dt; x=p/dt; y=np.where(m,y-(2*x-x*x-1),y); m=p>1-dt; x=(p-1)/dt; y=np.where(m,y-(x*x+2*x+1),y); return y
def bassn(m,d):
    n=int(d*SR); t=np.arange(n)/SR; x=.6*saw(f(m),n)+.7*np.sin(2*np.pi*f(m)*t)
    e=np.minimum(1,t*300)*np.exp(-t*1.8)*np.minimum(1,(d-t)*60)
    return (lp(x,260+0*t[0],2)*1.2+.35*bp(x,500,1500)*np.exp(-t*9))*e
def bass(name,prog,pat):
    b=buf(8)
    for i in range(8):
        r=prog[i%4][0]
        for p,d,o in pat: add(b,bassn(r+o,d*BEAT*.95)*rng.uniform(.88,1),i*BAR+p*BEAT)
    save(name,b,.75)
bass('bass-verse',V,[(0,1.4,0),(1.5,.5,0),(2.5,.9,0),(3.5,.5,7)])
bass('bass-chorus',C,[(i*.5,.48,12 if i in(3,7) else 0) for i in range(8)])
# --- guitars: Karplus-Strong
def ks(m,d,br=.5,pk=.18):
    N=SR/f(m); L=int(N); n=int(d*SR); ex=np.zeros(n); burst=lp(rng.uniform(-1,1,L),2200+5200*br)
    c=burst.copy(); s=int(L*pk); c[s:]-=.9*burst[:-s]; ex[:L]=c
    fr=N-.5-L
    if fr<0: L-=1; fr+=1
    g=.9965-.0006*(m-52)/12; h=np.array([.5*(1-fr),.5,.5*fr])*g  # averaging + fractional delay
    a=np.zeros(L+3); a[0]=1; a[L:L+3]-=h
    return lfilter([1],a,ex)*np.minimum(1,(d-np.arange(n)/SR)*30)
def arp(name,prog,order,seed,bars=8,step=.5):
    b=buf(bars)
    for i in range(bars):
        ch=prog[i%4][1]
        for j in range(int(4/step)):
            k=order[j%len(order)]; add(b,ks(ch[k]+(0),min(2.2,BEAT*2.2),.55 if j%2 else .8)*(1 if j%4==0 else .72)*rng.uniform(.9,1),i*BAR+j*step*BEAT+rng.normal(0,.003))
    save(name,hp(b,90),.7)
def strum(name,prog,bars=8):
    b=buf(bars)
    for i in range(bars):
        ch=prog[i%4][1]
        for p,d,v in [(0,1.6,1),(1.5,1,.7),(2.5,.9,.8),(3.5,.5,.6)]:
            for s,m in enumerate(ch): add(b,ks(m,d*BEAT*1.6,.75)*v*rng.uniform(.85,1),i*BAR+p*BEAT+s*.009+rng.normal(0,.002))
    x=np.tanh(hp(b,110)/np.max(np.abs(b))*4); save(name,lp(x,5200)*np.clip(1,0,1),.6)
arp('gtr-verse',V,[0,2,3,4,3,2,1,2],1); arp('gtr-intro',V,[0,3,4,3],2,8,1)
strum('gtr-chorus-l',C); strum('gtr-chorus-r',C)
# --- lead voice: glottal pulse through moving formants, one pass per take
VOW={'a':(760,1220,2600,3400),'o':(480,860,2450,3300),'e':(460,1900,2600,3500),'u':(340,780,2300,3200),'i':(300,2200,2950,3600)}
def voice(notes,bars,cents=0,late=0,vib=5.3,breath=.02,skip=()):
    n=int(bars*BAR*SR)+SR//10; out=np.zeros(n)
    for q,(p,d,m,vw,nx) in enumerate(notes):
        if q in skip: continue
        d*=BEAT; N=int((d+.12)*SR); t=np.arange(N)/SR
        fr=f(m)*2**((cents*np.sin(q*2.1)+22*np.sin(2*np.pi*vib*t)*np.clip((t-.22)*3,0,1)-110*np.exp(-t*24))/1200)
        src=lp(saw(fr,N),3200,1)+breath*rng.normal(size=N)*4
        y=np.zeros(N); a,b=VOW[vw],VOW[nx]; w=np.clip(t/d*1.6-.4,0,1)
        for k,g in enumerate((1,.62,.30,.16)):
            bw=(80,100,140,190)[k]
            y+=g*(1-w)*bp(src,a[k]-bw/2,a[k]+bw/2,1)+g*w*bp(src,b[k]-bw/2,b[k]+bw/2,1)
        e=np.clip(t/.045,0,1)*np.clip((d+.1-t)/.11,0,1)*(.82+.18*np.exp(-t*2))
        cons=bp(rng.normal(size=N),2500,7500)*np.exp(-((t-.018)/.013)**2)*.12
        st=int((p*BEAT+late*np.cos(q*1.7)+.02)*SR); L=min(N,n-st); out[st:st+L]+=(y*e+cons)[:L]
    return out
MV=[(0,1,71,'a','o'),(1,.5,69,'e','i'),(1.5,2,67,'o','u'),(4,1,67,'a','e'),(5,.5,69,'o','o'),(5.5,2,71,'i','e'),(8,1,74,'a','a'),(9,.5,71,'e','e'),(9.5,2.2,69,'o','u'),(12.5,.5,66,'a','e'),(13,2.4,69,'o','a'),
    (16,1,71,'a','o'),(17,.5,69,'e','i'),(17.5,2,67,'o','u'),(20,.75,64,'a','e'),(20.75,.75,67,'o','o'),(21.5,2.2,72,'i','e'),(24,1,74,'a','a'),(25,.5,76,'e','e'),(25.5,2.2,74,'o','u'),(28.5,.5,71,'a','e'),(29,2.6,69,'o','a')]
MC=[(0,1.5,76,'a','a'),(1.5,.5,74,'e','e'),(2,1.8,72,'o','u'),(4,1.5,74,'a','a'),(5.5,.5,72,'e','i'),(6,1.8,69,'o','o'),(8,1,71,'a','e'),(9,1,74,'i','e'),(10,1.8,79,'a','a'),(12,1.5,78,'o','o'),(13.5,.5,76,'e','e'),(14,1.8,74,'u','o'),
    (16,1.5,76,'a','a'),(17.5,.5,74,'e','e'),(18,1.8,72,'o','u'),(20,1.5,74,'a','a'),(21.5,.5,76,'e','i'),(22,1.8,78,'o','o'),(24,3.4,79,'a','o'),(28,3.6,76,'o','a')]
for i,(c,l,v,sk) in enumerate([(3,.004,5.3,()),(14,.02,5.8,(9,)),(9,-.012,4.9,(3,)),(20,.028,6.1,())]):
    save(f'vox-verse-take{i+1}',voice(MV,8,c,l,v,.02+.01*i,sk),[.66,.55,.62,.5][i])
save('vox-chorus',voice(MC,8,3,.004),.7)
save('vox-double',voice([(p,d,m-(3 if m in(76,79) else 4),a,b) for p,d,m,a,b in MC],8,11,.013,5.7),.55)
# riser
n=int(4*BAR*SR); t=np.linspace(0,1,n); x=rng.normal(size=n); y=np.zeros(n)
for i,c in enumerate(np.geomspace(400,7000,14)): y+=bp(x,c*.8,c*1.2)*np.exp(-((t-(i+.5)/14)/.07)**2)
save('riser',y*t**1.8,.5)
json.dump({'V':V,'C':C,'BAR':BAR,'BEAT':BEAT},open(f'{OUT}/song.json','w'))
