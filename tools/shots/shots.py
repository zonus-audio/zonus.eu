bar=[tabs('toolbar:transport'),tabs('toolbar:main')]
arr=tabs('arrangement'); mix=tabs('mixer'); fx=tabs('fx')
BAR=240/108  # Night Signal, kept for the takes and the warp picture
G=1.125  # one bar of Anitra's Dance
shot('hero',split('v',bar+[split('h',[arr,fx],[.77,.23]),mix],[.03,.03,.52,.42]),1920,1280,proj='grieg',track='Melody',zoom=.156,play=12.2*G,blocks=500)
shot('mixer',split('v',bar+[arr,mix],[.03,.03,.12,.82]),1920,1000,proj='grieg',track='Melody',zoom=.175,play=12.2*G,blocks=500)
for k in ('consoleE','vintage73','punch'): shot('mixer-'+k,split('v',bar+[arr,mix],[.03,.03,.12,.82]),1920,1000,dict(mixerSkin=k),proj='grieg',track='Melody',zoom=.175,play=12.2*G,blocks=500)
shot('fx',split('v',bar+[split('h',[arr,fx],[.45,.55])],[.03,.03,.94]),1500,720,proj='grieg',track='Melody',zoom=.3,play=9*G)
shot('comp',split('v',bar+[arr],[.03,.03,.94]),1500,760,proj='demox',track='Lead Vox',zoom=1.3,play=10.3*BAR,scrollx=8*112*1.3-20,scrolly=840)
shot('warp',split('v',bar+[arr],[.03,.03,.94]),1500,640,proj='demow',clip_of='Gtr Arp',clip_index=1,zoom=2.5,zoomy=2.2,scrollx=8*112*2.5-20,scrolly=790)
shot('midi',split('v',bar+[arr,tabs('pianoroll')],[.03,.03,.28,.66]),1500,860,proj='grieg',midi=1,lane_cc=1,clip_of='Melody',clip_index=1,zoom=.5,scrolly=0,scrollx=0)
shot('auto',split('v',bar+[arr],[.03,.03,.94]),1500,640,proj='grieg',track='Strings Pad',zoom=.25,scrolly=560,play=20*G)
