"""Zonus project boxes, shared by the session scripts. A script may set BEAT, BAR and BEATS first."""
import json,uuid,sys,shutil,os,random
S=os.environ['SITE_SHOTS']
B=os.path.expanduser(os.environ['ZONUS_SRC']+'/devices/resources/presets/')
random.seed(3)
BPM=108.;BEATS=4;BEAT=60/BPM;BAR=BEATS*BEAT;T=960
def i32(c): c|=0xff000000; return c-(1<<32)
COL=dict(blue=0x5b8def,green=0x43c59e,yellow=0xe6b800,red=0xe06c4f,purple=0xb56cd6,cyan=0x6cc6e0,pink=0xd6708f,grey=0x8a939b)
boxes=[]; tracks=[]
def nid(): return uuid.UUID(int=random.getrandbits(128)).hex
def box(t,p,id=None): id=id or nid(); boxes.append(dict(id=id,type=t,props=p)); return id
_p={}
def dev(i,preset=None,mix=1.,dry=False,auto=None,wetonly=False,**kw):
    p=dict(bypass=(os.environ.get('DRY')=='1' and i!='fmsix'),deviceId=i,dryMute=dry,mix=mix,muted=False,soloed=False)
    if preset:
        if i not in _p:
            d=json.load(open(B+('fmsix.rust' if i=='fmsix' else i)+'.json')); _p[i]=d if isinstance(d,list) else d['presets']
        for k,v in next(x for x in _p[i] if x['name']==preset)['params'].items(): p['param.'+k]=float(v)
        p['presetName']=preset
    for k,v in kw.items(): p['param.'+k]=float(v)
    if wetonly: p['param.mix']=1.  # for a return track: no dry signal
    if auto: p['automation']=[lane(*auto)]
    return box('Device',p)
def lane(key,pts,colour=None,show=True):
    p=dict(autoKey=key,points=[dict(posSec=a*BAR,value=v) for a,v in pts],viewLaneVisible=show)
    if colour: p['colour']=i32(COL[colour])
    return box('Automation',p)
def tree(chain):
    ids=[]
    def node(x):
        if isinstance(x,str): ids.append(x); return dict(k=0,d=x)
        kind,ch=x; return dict(k=1 if kind=='s' else 2,c=[node(c) for c in ch])
    t=node(('s',chain))
    p=dict(enabled=True,fx=ids,tap=0,wet=1.0); p['return']=0
    if ids: p['fxTree']=t
    return box('FxTree',p)
def clip(media,name,bar,bars,fi=0.,fo=.01,gain=1.,**kw):
    p=dict(colour=0,fadeInCurve=1,fadeInSec=fi,fadeInXfade=False,fadeOutCurve=1,fadeOutSec=fo,fadeOutXfade=False,gain=gain,lengthSec=bars*BAR,loopEnabled=False,media=media+'.wav',muted=False,name=name,offsetSec=0.,phaseInvert=False,reversed=False,startSec=bar*BAR); p.update(kw)
    return box('AudioClip',p)
def midi(notes,name,bar,bars,events=()):
    return box('MidiClip',dict(name=name,events=list(events),fadeInCurve=1,fadeInTicks=0,fadeOutCurve=1,fadeOutTicks=0,gain=1.,loopEnabled=False,loopLengthTicks=0,muted=False,reversed=False,notes=notes,timelineTick=int(bar*BEATS*T),windowLengthTick=int(bars*BEATS*T),windowOffsetTick=0))
def track(name,colour,clips=(),mid=(),comps=(),fx=(),gain=1.,pan=0.,parent='',sends=(),h=62,auto=(),id=None,**kw):
    p=dict(armed=False,clips=list(clips),compGroups=list(comps),fxTrees=[tree(list(fx))],gain=gain,heightPx=h,hwSends=[],inputBus='(none)',midiInput='(none)',monitoring=False,muted=False,name=name,pan=pan,parent=parent,phaseInvert=False,sends=[dict(target=t,gain=g,pan=0.,tap=0,mute=False,phase=False) for t,g in (() if os.environ.get('DRY')=='1' else sends)],soloSafe=False,soloed=False,width=1.,colour=i32(COL[colour]))
    if mid: p['midiClips']=list(mid)
    if auto: p['automation']=list(auto)
    p.update(kw); id=box('Track',p,id); tracks.append(id); return id
def save(out,media=''):
    """Write the project; `media` is a folder of WAV files linked into it."""
    shutil.rmtree(out,ignore_errors=True); os.makedirs(out+'/media')
    for f in os.listdir(media) if media else ():
        if f.endswith('.wav'): os.link(f'{media}/{f}',f'{out}/media/{f}')
    json.dump(dict(format='zonus-project',formatVersion=4,writtenBy='1.0.0',sampleRate=48000.,graph=dict(boxes=boxes)),open(out+'/project.json','w'),indent=1)
    print(len(boxes),'boxes',len(tracks),'tracks')
