"""The Night Signal session, kept for the pictures of takes and warp, which need recordings."""
from zproj import *
V=[(40,[52,59,64,67,71]),(36,[48,55,60,64,71]),(43,[55,59,62,67,74]),(38,[50,57,62,66,74])]
C=[(36,[48,55,60,64,67]),(38,[50,57,62,66,69]),(40,[52,59,64,67,71]),(43,[55,59,62,67,71])]
def keys(prog,busy):
    n=[]
    for b in range(8):
        ch=[x+12 for x in prog[b%4][1][1:]]
        for p,d,v in ([(0,1.4,92),(1.5,.9,70),(3,.8,78)] if busy else [(0,2.6,84),(2.75,1.1,66)]):
            for i,m in enumerate(ch): n.append(dict(t=int((b*4+p)*T)+i*14,len=int(d*T),n=m,v=max(30,v-i*5+random.randint(-7,7)),ch=1))
        for j,(p,o) in enumerate([(2,3),(2.5,2),(3.5,3)] if b%2 else [(3.5,2),(3.75,3)]):
            n.append(dict(t=int((b*4+p)*T),len=int(.45*T),n=ch[o]+12,v=58+9*j+random.randint(-5,5),ch=1))
    return sorted(n,key=lambda x:x['t'])
def pad(prog,bars=8): return [dict(t=b*4*T,len=4*T-40,n=m,v=66,ch=1) for b in range(bars) for m in prog[b%4][1][:4]]
X=os.environ.get('EXPAND')=='1'
W={}
if os.environ.get('WARP')=='1':
    q=[(0,0,1),(2,2,0),(3.5,3.62,0),(5,5,0),(7,6.86,0),(8,8,0),(10,10.2,0),(12,12,0),(14,13.88,0),(16,16,0),(32,32,1)]
    W=dict(followTempo=True,followBeats=32.,stretchRatio=1.,warpMarkers=[dict(srcSec=a*BEAT,dstSec=b*BEAT,beat=float(b),**({'auto':True} if z else {})) for a,b,z in q])
plate,echo=nid(),nid()
drum=track('DRUMS','red',fx=[dev('compressor','Gentle Glue'),dev('saturation','Tape Glue')],gain=.86,h=58,isFolder=True)
sec=[('verse',8),('chorus',16),('verse',24),('chorus',32)]
dr=lambda n,**k:[clip(f'{n}-{s}',n.capitalize(),b,8) for s,b in sec]
track('Kick','red',dr('kick'),parent=drum,fx=[dev('eq','Bass Boost'),dev('gate','Gate')],gain=.9,h=50)
track('Snare','red',dr('snare'),parent=drum,fx=[dev('compressor','Drum Punch')],gain=.62,sends=[(plate,.28)],h=50)
track('Hats','red',dr('hats'),parent=drum,fx=[dev('eq','Low Cut')],gain=.42,pan=.22,h=50)
track('Room','red',dr('room'),parent=drum,fx=[dev('compressor','Parallel Crush')],gain=.20,h=50)
track('Bass','yellow',[clip(f'bass-{s}','Bass '+s,b,8) for s,b in sec],fx=[dev('compressor','Bass Tighten'),dev('saturation','Tube Warmth')],gain=.62,h=58)
gtr=track('GUITARS','green',fx=[dev('eq','Air')],gain=.9,h=50,isFolder=True)
arp=track('Gtr Arp','green',[clip('gtr-intro','Arp intro',0,8,fi=.4),clip('gtr-verse','Arp verse',8,8,**W),clip('gtr-verse','Arp verse',24,8),clip('gtr-intro','Arp outro',40,4,fo=3.5)],parent=gtr,
  fx=[dev('compressor','Gentle Glue'),('p',[dev('shunt'),('s',[dev('delay','Dotted 1/8',mix=.55,dry=True),dev('chorus','Lush')]),dev('shimmer','Octave Shimmer',mix=.6,dry=True)]),dev('dimension','Wide')],gain=.5,h=70)
track('Gtr L','green',[clip('gtr-chorus-l','Strum L',b,8) for b in(16,32)],parent=gtr,fx=[dev('amp','Clean-ish (edge of breakup)'),dev('cab','57 on the cap, vintage')],gain=.42,pan=-.75,h=50)
track('Gtr R','green',[clip('gtr-chorus-r','Strum R',b,8) for b in(16,32)],parent=gtr,fx=[dev('amp','Clean-ish (edge of breakup)'),dev('cab','57 and ribbon, the pair')],gain=.42,pan=.75,h=50)
k=track('Keys','purple',mid=[midi(keys(V,False),'Keys verse',8,8),midi(keys(C,True),'Keys chorus',16,8),midi(keys(V,False),'Keys verse',24,8),midi(keys(C,True),'Keys chorus',32,8)],fx=[dev('fmsix','Tine Electric Piano'),dev('tremolo','Amp Tremolo'),dev('plate','Short Ambience')],gain=.34,h=66)
track('Pad','cyan',mid=[midi(pad(V),'Pad',0,8),midi(pad(C),'Pad lift',16,8),midi(pad(C),'Pad lift',32,8),midi(pad(V,4),'Pad out',40,4)],fx=[dev('fmsix','Warm Strata'),dev('filter',None,mix=1.),dev('plexdelay','Plex Ambience')],gain=.2,h=60,
  auto=[lane('gain',[(0,.02),(4,.5),(6,.2),(8,.9),(15.9,.9),(16,.3),(18,.75),(20,.35),(22,.8),(24,.2),(31,.2),(32,.8),(40,.7),(43.5,0)],'cyan')])
def comp(bar,segs,expanded):
    tk=[clip(f'vox-verse-take{i+1}',f'Take {i+1}',0,8,rating=r,takeLane=i,takeSlideSec=0.,takeTrimLSec=0.,takeTrimRSec=0.) for i,r in enumerate([1,0,1,0])]
    s=[dict(fromSec=(bar+a)*BAR,toSec=(bar+b)*BAR,take=t) for a,b,t in segs]
    alt=[dict(fromSec=bar*BAR,toSec=(bar+4)*BAR,take=0),dict(fromSec=(bar+4)*BAR,toSec=(bar+8)*BAR,take=2)]
    return box('CompGroup',dict(name='Verse',activeComp=0,activeTake=0,compExpanded=expanded,comps=[dict(name='Comp A',comp=s,xfadeSec=.02),dict(name='Comp B',comp=alt,xfadeSec=.02)],fadeInCurve=1,fadeInSec=.02,fadeInXfade=False,fadeOutCurve=1,fadeOutSec=.05,gain=1.,loopLengthSec=8*BAR,startSec=bar*BAR,takeRowH=0,takes=tk))
vx=track('Lead Vox','pink',[clip('vox-chorus','Vox chorus',b,8) for b in(16,32)],comps=[comp(8,[(0,1.2,0),(1.2,2.9,2),(2.9,4,1),(4,5.9,0),(5.9,7,3),(7,8,2)],X),comp(24,[(0,2.9,2),(2.9,5.2,0),(5.2,8,2)],False)],fx=[dev('eq','Vocal Presence'),dev('compressor','Vocal Smooth'),dev('saturation','Vocal Thicken')],gain=.62,sends=[(plate,.34),(echo,.22)],h=72)
track('Vox Double','pink',[clip('vox-double','Double',b,8) for b in(16,32)],fx=[dev('doubler','Two Guitars')],gain=.3,pan=-.18,sends=[(plate,.3)],h=50)
track('Riser','grey',[clip('riser','Riser',12,4),clip('riser','Riser',28,4)],gain=.22,h=46)
track('Plate','blue',fx=[dev('plate','Vocal Plate',mix=1.,)],gain=.8,h=46,id=plate)
track('Echo','blue',fx=[dev('delay','Ping-Pong 1/8'),dev('filter',None)],gain=.7,h=46,id=echo)
m=box('Track',dict(armed=False,clips=[],compGroups=[],fxTrees=[tree([dev('eq','Bright Mix'),dev('compressor','Bus Master'),dev('limiter','Safety Ceiling')])],gain=1.,heightPx=70,hwSends=[],inputBus='(none)',isMaster=True,masterSend=False,midiInput='(none)',monitoring=False,muted=False,name='Master',pan=0.,parent='',phaseInvert=False,sends=[],soloSafe=False,soloed=False,width=1.))
mk=[('Intro',0,8,'grey'),('Verse 1',8,8,'green'),('Chorus',16,8,'yellow'),('Verse 2',24,8,'green'),('Chorus',32,8,'yellow'),('Outro',40,4,'grey')]
box('Root',dict(compXfadeCurve=1,compXfadeMs=10.,gridBeatOffset=0.,inputBusLayout=[],markers=[dict(startSec=a*BAR,lengthSec=b*BAR,name=n,colour=i32(COL[c])) for n,a,b,c in mk],masterOutputBus='',meterPoints=[dict(bar=0,num=4,den=4)],name='Night Signal',outputBusLayout=[],panLaw=1,recordBitDepth=24,sampleRate=48000.,tempo=BPM,tempoPoints=[dict(beat=0.,bpm=BPM,ramp=False)],tracks=[m]+tracks))
save(sys.argv[1],S+'/media')
