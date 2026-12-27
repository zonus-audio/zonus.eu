"""The site's demo session: Grieg, Anitra's Dance (Peer Gynt Suite no. 1, op. 46 no. 3).

Notes: Mutopia Project no. 281, typeset by Deborah Lowrey, public domain. Every part plays FM Six.
Usage: gen_grieg.py OUT. DRY=1 bypasses the effects, EXCERPT=1 keeps the audio example's bars,
SOLO=<track> mutes the rest, for levels.py.
"""
import zproj as z, smf
from zproj import *
z.BPM=BPM=160.; z.BEATS=3; z.BEAT=BEAT=60/BPM; z.BAR=BAR=3*BEAT
DRY=os.environ.get('DRY')=='1'; EXCERPT=os.environ.get('EXCERPT')=='1'; SOLO=os.environ.get('SOLO')
SECTIONS=[('Intro',0,2,'grey'),('Theme',2,21,'green'),('Bridge',23,16,'yellow'),('Middle',39,30,'purple'),('Return',69,24,'green')]
if EXCERPT: SECTIONS=SECTIONS[:2]
LEVELS=json.load(open(S+'/grieg/levels.json')) if os.path.exists(S+'/grieg/levels.json') else {}
div,_,_,score=smf.read(S+'/grieg/anitrasdance.mid')
VN1,VN2,VA1,VA2,VC1,VC2,CB,TRI=(score[i]['notes'] for i in range(1,9))

def part(notes,shift=0,early=0.,only=None,to=None,legato=1.,loud=0,seed=1):
    """One clip a section. `early` (seconds) makes up for a slow attack."""
    rnd=random.Random(seed); clips=[]
    for name,bar,bars,_ in SECTIONS:
        a,b=bar*3*div,(bar+bars)*3*div; out=[]
        for s,l,n,v in notes:
            if not a<=s<b or (only and not only(s,l,n)): continue
            t=(s-a)*T//div+round((rnd.gauss(0,.003)-early)/BEAT*T)
            accent=3 if s%(3*div)==0 else -3 if s%div else 0
            out.append(dict(t=max(0,t),len=max(60,int(l*legato*T/div)),n=to if to else n+shift,v=max(20,min(120,round(80+(v-80)*.7)+loud+accent+rnd.randint(-4,4))),ch=1))
        if out: clips.append((name,bar,bars,sorted(out,key=lambda x:x['t'])))
    return clips
def swell(notes,bar,bars):
    """Mod wheel that follows the written dynamics, one point an eighth, smoothed."""
    pts=[]; lv=None
    for i in range(bars*6):
        t=(bar*3+i/2)*div; now=[v for s,l,_,v in notes if s<=t<s+l]
        target=(max(now)-60)*2.1 if now else 12
        lv=target if lv is None else lv+(target-lv)*.42
        pts.append(dict(t=i*T//2,type='cc',ch=1,a=1,b=round(max(4,min(118,lv)))))
    return pts
def clips(p,cc=None): return [midi(n,name,bar,bars,swell(cc,bar,bars) if cc else ()) for name,bar,bars,n in p]
def lv(n,default=.5): return LEVELS.get(n,default)
def tr(name,colour,notes,fx,**kw):
    return track(name,colour,mid=notes,fx=fx,gain=lv(name),muted=bool(SOLO and SOLO!=name),**kw)

hall,echo=nid(),nid()
vio=track('VIOLINS','green',fx=[dev('eq','Air'),dev('compressor','Gentle Glue')],gain=1.,h=50,isFolder=True)
tr('Melody','green',clips(part(VN1,seed=1),VN1),[dev('fmsix','Nylon Guitar'),dev('compressor','Gentle Glue'),
    ('p',[dev('shunt'),('s',[dev('delay','Dotted 1/8',mix=.4,dry=True),dev('chorus','Lush')]),dev('shimmer','Octave Shimmer',mix=.35,dry=True)]),dev('dimension','Default')],parent=vio,sends=[(hall,0.42)],h=74)
tr('Celesta','green',clips(part(VN1,loud=-8,seed=2)),[dev('fmsix','Celesta'),dev('delay','Ping-Pong 1/8',mix=.25)],parent=vio,pan=.25,sends=[(hall,0.56)],h=54)
tr('Violin I','green',clips(part(VN1,early=.045,legato=1.05,seed=3),VN1),[dev('fmsix','Saw Strings'),dev('eq','Low Cut'),dev('chorus','Subtle Widen')],parent=vio,pan=-.2,sends=[(hall,0.63)],h=54)
tr('Violin II','green',clips(part(VN2,seed=4)),[dev('fmsix','Pizzicato'),dev('saturation','Warm Tape')],parent=vio,pan=.35,sends=[(hall,0.49)],h=54)
low=track('LOW STRINGS','yellow',fx=[dev('compressor','Gentle Glue'),dev('saturation','Tape Glue')],gain=1.,h=50,isFolder=True)
tr('Viola I','yellow',clips(part(VA1,seed=5)),[dev('fmsix','Harp Run'),dev('dimension','Default')],parent=low,pan=-.4,sends=[(hall,0.49)],h=54)
tr('Viola II','yellow',clips(part(VA2,early=.045,legato=1.05,seed=6),VA2),[dev('fmsix','Saw Strings'),dev('filter','Low Pass Tone'),dev('chorus','Lush')],parent=low,pan=.15,sends=[(hall,0.56)],h=54)
tr('Cello I','yellow',clips(part(VC1,seed=7)),[dev('fmsix','Dulcimer'),dev('saturation','Tube Warmth')],parent=low,pan=-.15,sends=[(hall,0.35)],h=54)
tr('Cello II','yellow',clips(part(VC2,seed=8)),[dev('fmsix','Nylon Guitar'),dev('compressor','Gentle Glue')],parent=low,pan=.1,sends=[(hall,0.28)],h=54)
tr('Bass','red',clips(part(CB,seed=9)),[dev('fmsix','Electric Bass Warm'),dev('compressor','Bass Tighten'),dev('saturation','Tube Warmth')],h=62)
tr('Triangle','cyan',clips(part(TRI,to=88,seed=10)),[dev('fmsix','Glockenspiel Sparkle'),dev('eq','Low Cut')],pan=-.3,sends=[(hall,0.7),(echo,.35)],h=50)
tr('Strings Pad','purple',clips(part(VA2,early=.08,legato=1.,seed=11)),[dev('fmsix','Ensemble Strings'),dev('plexdelay','Plex Ambience'),dev('dimension','Default')],sends=[(hall,0.7)],h=66,
    auto=[lane('gain',[(0,.3),(2,.3),(10,.55),(17,.9),(23,.4),(31,.8),(39,.35),(53,.9),(57,.6),(65,.95),(69,.4),(81,.9),(93,.3)] if not EXCERPT else [(0,.3),(2,.3),(10,.55),(17,.9),(24,.7)],'purple')])
track('Hall','blue',fx=[dev('plate','Dark Hall',wetonly=True),dev('eq','Low Cut')],gain=1.,h=46,id=hall)
track('Echo','blue',fx=[dev('delay','Ping-Pong 1/8',wetonly=True),dev('filter','Low Pass Tone')],gain=.6,h=46,id=echo)
m=box('Track',dict(armed=False,clips=[],compGroups=[],fxTrees=[tree([dev('eq','Bright Mix'),dev('compressor','Bus Master'),dev('limiter','Safety Ceiling')])],gain=1.,heightPx=70,hwSends=[],inputBus='(none)',isMaster=True,masterSend=False,midiInput='(none)',monitoring=False,muted=False,name='Master',pan=0.,parent='',phaseInvert=False,sends=[],soloSafe=False,soloed=False,width=1.))
box('Root',dict(compXfadeCurve=1,compXfadeMs=10.,gridBeatOffset=0.,inputBusLayout=[],markers=[dict(startSec=a*BAR,lengthSec=b*BAR,name=n,colour=i32(COL[c])) for n,a,b,c in SECTIONS],masterOutputBus='',meterPoints=[dict(bar=0,num=3,den=4)],name="Anitra's Dance",outputBusLayout=[],panLaw=1,recordBitDepth=24,sampleRate=48000.,tempo=BPM,tempoPoints=[dict(beat=0.,bpm=BPM,ramp=False)],tracks=[m]+tracks))
save(sys.argv[1])
