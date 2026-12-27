import json,os,subprocess,sys,glob
from PIL import Image
S=os.environ['SITE_SHOTS']
APP=os.path.expanduser(os.environ['ZONUS_SRC']+'/rs/target/dist/release/Zonus.app/Contents/PlugIns/ZonusDevices.rust.clap')
def tabs(*p): return dict(kind='tabs',panels=list(p),active=0)
def split(o,ch,r): return dict(kind='split',orientation=o,children=ch,ratios=r)
def layout(root): return dict(windows=[dict(id='main',isMain=True,x=0,y=0,w=1280,h=800,alwaysOnTop=False,root=root)],closedPanels=[])
ALL={}
def shot(name,root,w,h,ui={},proj='demo',**kw): ALL[name]=(root,w,h,ui,proj,kw)
H=os.path.dirname(os.path.abspath(__file__))
exec(open(H+'/shots.py').read())
exe=max(glob.glob(S+'/zsrc/rs/target/release/deps/zonus-*'),key=lambda p:os.path.getmtime(p) if os.access(p,os.X_OK) and not p.endswith('.d') and os.path.isfile(p) else 0)
want=sys.argv[1:] or list(ALL); ps=[]
for n in want:
    root,w,h,ui,proj,kw=ALL[n]; d=f'{S}/set-{n}'; os.makedirs(d,exist_ok=True)
    base=dict(theme='dark',mixerSkin='modern',mixerShowPan=True,mixerShowInserts=True,mixerShowInsertPreviews=True,mixerInsertSlots=4,mixerShowSends=True,mixerSendSlots=2,mixerShowButtons=True,mixerShowReadouts=True,mixerShowRouting=True,mixerMeterStyle=1,mixerMeterScale=2,trackHeaderWidth=230,gridOverClips=True,markerLaneVisible=True,automationLaneVisible=True,dockLayout=layout(root)); base['toolbars']=json.load(open(H+'/toolbars.json')); base['knownToolbarIds']=['main','transport']; base.update(ui)
    json.dump(base,open(d+'/ui.json','w'))
    kw=dict(kw,settings=d,bundle=APP,project=f'{S}/{proj}.zproj',w=w,h=h,out=f'{S}/shots/{n}.ppm')
    open(d+'/shot','w').write('\n'.join(f'{k}={v}' for k,v in kw.items())+'\n')
    ps.append((n,subprocess.Popen([exe,'site_shot','--nocapture'],env=dict(os.environ,ZONUS_SITE_SHOT=d+'/shot'),stdout=open(d+'/log','w'),stderr=subprocess.STDOUT)))
for n,p in ps:
    r=p.wait(); print(n,r)
    if r: print(open(f'{S}/set-{n}/log').read()[-900:]); continue
    i=Image.open(f'{S}/shots/{n}.ppm'); i.save(f'{S}/shots/{n}.png'); i.resize((i.width//2,i.height//2),Image.LANCZOS).save(f'{S}/shots/{n}-s.png')
