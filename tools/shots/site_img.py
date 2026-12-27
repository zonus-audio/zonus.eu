from PIL import Image; import glob,re,os
S=os.environ['SITE_SHOTS']+'/'; fs=sorted(glob.glob(S+'dev/*.ppm'))
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/img/devices/'); os.makedirs(O,exist_ok=True)
M=dict(amp=0,cab=1,bitcrusher=2,dimension=3,enhancer=4,saturation=5,compressor=6,dyndist=7,multiband=12,crossover=13,filter=14,eq=15,graphiceq=16,tonematch=17,formant=18,vocoder=19,irplayer=30,chord=32,loudness=33,rta=34,tone=36,tuner=38,arp=40,metronome=42,tremolo=43,phaser=44,flanger=45,chorus=46,detune=47,harmoniser=48,octaver=50,whammy=51,ringmod=52,rotary=54,surroundpan=56,gain=57,delay=58,multitap=59,plexdelay=60,reverb=61,plate=62,shimmer=63,doubler=64,resonator=66,fmsix=21,limiter=11)
M.update(gate=10,expander=9,ducker=8)
for k,i in M.items():
    im=Image.open(fs[i]); w=1100 if k!='fmsix' else 1800
    if im.width>w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    im.save(O+k+'.webp',quality=86,method=6)
print(len(M), sum(os.path.getsize(f) for f in glob.glob(O+'*'))//1024,'KB')
