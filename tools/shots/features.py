"""The features page's pictures: one per section of features.txt, taken from Zonus's own test host.

features.py shoot [feature...]   takes them (four at a time) and crops them into $SITE_SHOTS/features/png
features.py webp                 serves a page on 127.0.0.1:4174 that turns those into src/img/f-*.webp; stop it when it says done

$SITE_SHOTS/zsrc is a clone of Zonus with features_driver.rs as rs/crates/zonus/src/gui_tests_live.rs, a
`#[path = "gui_tests_live.rs"] mod live;` at the end of gui_tests.rs, and its tests built with
`cargo test --release -p zonus --bin zonus --no-run`. $ZONUS_SRC is a checkout built with rs/scripts/build.sh.
"""
import glob,http.server,json,os,queue,re,shutil,struct,subprocess,sys,threading,time,zlib
HERE=os.path.dirname(os.path.abspath(__file__)); SITE=os.path.join(HERE,'../..'); OUT=os.environ['SITE_SHOTS']+'/features'; PNG=OUT+'/png'
S=OUT+'/Night Signal.zproj'; RAMPS=OUT+'/Ramps.zproj'; RPP=OUT+'/rpp/Night Signal.RPP'; MIDIMAP=OUT+'/surface.midimap'

SHOTS={}
for part in re.split(r'^== ',open(HERE+'/features.txt').read(),flags=re.M)[1:]:
    head,_,steps=part.partition('\n'); name,*box=head.split(); SHOTS[name]=([2*int(v) for v in box],steps)

# --- the layouts -------------------------------------------------------------------------------------
def tabs(*p): return dict(kind='tabs',panels=list(p),active=0)
def split(o,children,ratios): return dict(kind='split',orientation=o,children=children,ratios=ratios)
ARR=tabs('arrangement')
LAYOUTS=dict(arr=([ARR],[1]),arrfx=([split('h',[ARR,tabs('fx')],[.45,.55])],[1]),piano=([ARR,tabs('pianoroll')],[.3,.7]),
    mix=([ARR,tabs('mixer')],[.25,.75]),browser=([split('h',[ARR,tabs('browser')],[.65,.35])],[1]),tempo=([ARR,tabs('tempoTable')],[.7,.3]),
    dock=([split('h',[tabs('inspector'),ARR,tabs('fx')],[.2,.5,.3]),tabs('mixer','pianoroll','tempoTable')],[.5,.5]))
def settings(layout,folder):
    body,ratios=LAYOUTS[layout]; root=split('v',[tabs('toolbar:transport'),tabs('toolbar:main')]+body,[.05,.05]+[r*.9 for r in ratios])
    shutil.rmtree(folder,ignore_errors=True); os.makedirs(folder)
    json.dump(dict(theme='dark',mixerSkin='modern',mixerShowPan=True,mixerShowInserts=True,mixerShowInsertPreviews=True,mixerInsertSlots=4,mixerShowSends=True,
        mixerSendSlots=2,mixerShowButtons=True,mixerShowReadouts=True,mixerShowRouting=True,mixerMeterStyle=1,mixerMeterScale=2,trackHeaderWidth=230,
        gridOverClips=True,markerLaneVisible=True,automationLaneVisible=False,toolbars=json.load(open(HERE+'/toolbars.json')),knownToolbarIds=['main','transport'],
        dockLayout=dict(windows=[dict(id='main',isMain=True,x=0,y=0,w=1280,h=800,alwaysOnTop=False,root=root)],closedPanels=[])),open(folder+'/ui.json','w'))

# --- the projects ------------------------------------------------------------------------------------
def projects():
    if os.path.exists(S): return
    demo=SITE+'/demo/Night Signal.zproj'; shutil.copytree(demo,S); shutil.copytree(demo,RAMPS)
    doc=json.load(open(demo+'/project.json')); boxes=doc['graph']['boxes']; by={b['id']:b for b in boxes}; root=next(b for b in boxes if b['type']=='Root')['props']
    # The same song for a REAPER session: its recordings, without the instruments and the effects.
    rows=[]; tracks=[by[i] for i in root['tracks'] if by[i]['props'].get('clips') or by[i]['props'].get('isFolder')]
    def walk(parent):
        for t in [t for t in tracks if t['props']['parent']==parent]:
            folder=any(k['props']['parent']==t['id'] for k in tracks); rows.append([t['props'],int(folder)]); walk(t['id'])
            if folder: rows[-1][1]-=1
    walk(''); o=['<REAPER_PROJECT 0.1 "7.09/macOS" 1700000000 0','  TEMPO 108 4 4']
    for p,bus in rows:
        o+=['  <TRACK',f'    NAME "{p["name"]}"',f'    ISBUS {"1 1" if bus>0 else "2 -1" if bus<0 else "0 0"}',f'    VOLPAN {p["gain"]} {p["pan"]} -1 -1 1','    NCHAN 2']
        for q in (by[c]['props'] for c in p['clips']):
            o+=['    <ITEM',f'      POSITION {q["startSec"]}',f'      LENGTH {q["lengthSec"]}','      LOOP 1',f'      NAME "{q["name"]}"',f'      SOFFS {q["offsetSec"]}','      <SOURCE WAVE',f'        FILE "media/{q["media"]}"','      >','    >']
        o+=['  >']
    os.makedirs(OUT+'/rpp'); shutil.copytree(S+'/media',OUT+'/rpp/media'); open(RPP,'w').write('\n'.join(o+['>']))
    point=lambda beat,bpm,ramp: dict(beat=float(beat),bpm=float(bpm),ramp=ramp)
    root.update(tempo=80.,tempoPoints=[point(0,80,False),point(16,80,False),point(28,130,True),point(44,130,False),point(56,70,True),point(64,110,True)])
    json.dump(doc,open(RAMPS+'/project.json','w'))
    way=dict(device='',channel=1,value='absolute',button='direct')
    maps=[dict(way,kind='note',number=n,target='command',command=c,takeover='jump') for n,c in ((94,0x2015),(93,0x2016))]
    maps+=[dict(way,kind='cc',number=n+s,target=t,strip=s,takeover='pickup') for n,t,k in ((20,'trackGain',4),(40,'trackPan',3)) for s in range(k)]
    json.dump(dict(name='Control Surface',device='',stripCount=8,mappings=maps),open(MIDIMAP,'w'))

# --- the shots ---------------------------------------------------------------------------------------
def crop(ppm,box,png):
    b=open(ppm,'rb').read(); _,w,h,_=b.split(None,4)[:4]; w,h=int(w),int(h); d=memoryview(b)[len(b)-w*h*3:]; x,y,cw,ch=box
    assert x+cw<=w and y+ch<=h,f'{ppm}: {w}x{h} is too small'
    raw=b''.join(b'\0'+bytes(d[(r*w+x)*3:(r*w+x+cw)*3]) for r in range(y,y+ch)); part=lambda t,v: struct.pack('>I',len(v))+t+v+struct.pack('>I',zlib.crc32(t+v))
    open(png,'wb').write(b'\x89PNG\r\n\x1a\n'+part(b'IHDR',struct.pack('>IIBBBBB',cw,ch,8,2,0,0,0))+part(b'IDAT',zlib.compress(raw,6))+part(b'IEND',b''))
def shoot(names):
    # Only the bundle the app packages: old ones, with other devices, may lie beside it.
    dist=os.environ['ZONUS_SRC']+'/rs/target/dist/release/'; bundle=next((p for p in (dist+'Zonus.app/Contents/PlugIns/ZonusDevices.rust.clap',dist+'zonus/ZonusDevices.rust.clap') if os.path.exists(p)),None) or sys.exit('no device bundle in '+dist)
    host=max((p for p in glob.glob(os.environ['SITE_SHOTS']+'/zsrc/rs/target/release/deps/zonus-*') if '.' not in os.path.basename(p) and os.access(p,os.X_OK)),key=os.path.getmtime)
    os.makedirs(PNG,exist_ok=True); projects(); todo=queue.Queue(); failed=[]
    for n in names: todo.put(n)
    def work(i):
        live=f'{OUT}/live/{i}'; shutil.rmtree(live,ignore_errors=True); os.makedirs(live)
        p=subprocess.Popen([host,'site_live','--nocapture'],cwd=os.environ['SITE_SHOTS']+'/zsrc/rs/crates/zonus',env=dict(os.environ,ZONUS_SITE_LIVE=live),stdout=open(live+'/log','w'),stderr=subprocess.STDOUT)
        while True:
            try: n=todo.get_nowait()
            except queue.Empty: break
            box,steps=SHOTS[n]; layout=re.search(r'^open (\w+)\|',steps,re.M)[1]; settings(layout,f'{live}/{n}')
            t=re.sub(r'^open \w+\|',lambda _: f'open {live}/{n}|{bundle}|',steps,flags=re.M)
            for k,v in (('$RAMPS',RAMPS),('$RPP',RPP),('$MIDIMAP',MIDIMAP),('$S',S)): t=t.replace(k,v)
            open(live+'/in.tmp','w').write(f'{t}shot {live}/shot.ppm\n'); os.path.exists(live+'/out') and os.remove(live+'/out'); os.rename(live+'/in.tmp',live+'/in'); end=time.time()+90
            while not os.path.exists(live+'/out') and time.time()<end and p.poll() is None: time.sleep(.05)
            said=open(live+'/out').read() if os.path.exists(live+'/out') else 'no answer'
            if re.search('PANIC|NO NODE|no answer|unknown',said): failed.append(n); print(n,said,flush=True); continue
            crop(live+'/shot.ppm',box,f'{PNG}/{n}.png'); print(n,flush=True)
        open(live+'/in','w').write('quit'); p.wait(10)
    threads=[threading.Thread(target=work,args=(i,)) for i in range(4)]; [t.start() for t in threads]; [t.join() for t in threads]
    if failed: sys.exit('failed: '+' '.join(failed))

# --- the WebP files: a browser writes them -----------------------------------------------------------
PAGE='''<!doctype html><title>webp</title><pre id="o">...</pre><script>
(async()=>{let bytes=0;const list=await(await fetch('list.json')).json();
for(const[name,w]of list)for(const s of(w>1300?[w,w/2]:[w])){const i=await createImageBitmap(await(await fetch(name+'.png')).blob(),{resizeWidth:s,resizeQuality:'high'}),c=document.createElement('canvas');
c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);const b=await new Promise(r=>c.toBlob(r,'image/webp',.86));bytes+=b.size;await fetch(`f-${name}-${s}.webp`,{method:'POST',body:b})}
o.textContent=`done: ${list.length} pictures, ${bytes} bytes`})()</script>'''
class Page(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a): super().__init__(*a,directory=PNG)
    def log_message(s,*a): pass
    def do_POST(s):
        n=s.path[1:]; assert re.fullmatch(r'f-[a-z-]+-\d+\.webp',n)
        open(f'{SITE}/src/img/{n}','wb').write(s.rfile.read(int(s.headers['Content-Length']))); s.send_response(204); s.end_headers()

if sys.argv[1:2]==['shoot']: shoot(sys.argv[2:] or list(SHOTS))
elif sys.argv[1:]==['webp']:
    json.dump([[n,b[2]] for n,(b,_) in SHOTS.items()],open(PNG+'/list.json','w')); open(PNG+'/index.html','w').write(PAGE)
    print('open http://127.0.0.1:4174/',flush=True); http.server.ThreadingHTTPServer(('127.0.0.1',4174),Page).serve_forever()
else: sys.exit(__doc__)
