"""Minimal Standard MIDI File reader: tempo, metre and notes per track."""
import struct
def read(path):
    b=open(path,'rb').read(); assert b[:4]==b'MThd'
    _,nt,div=struct.unpack('>HHH',b[8:14]); p=14; out=[]; tempo=[]; metre=[]
    for _ in range(nt):
        assert b[p:p+4]==b'MTrk'; n=struct.unpack('>I',b[p+4:p+8])[0]; q=p+8; e=q+n; p=e; t=0; st=0; on={}; notes=[]; name=''; prog=None; ccs=[]
        def var():
            nonlocal q
            v=0
            while True:
                c=b[q]; q+=1; v=v<<7|c&127
                if c<128: return v
        while q<e:
            t+=var(); c=b[q]
            if c&128: st=c; q+=1
            if st==0xff:
                k=b[q]; q+=1; L=var(); d=b[q:q+L]; q+=L
                if k==3: name=d.decode('latin1')
                if k==0x51: tempo.append((t,60e6/int.from_bytes(d,'big')))
                if k==0x58: metre.append((t,d[0],2**d[1]))
            elif st in(0xf0,0xf7): q+=var()
            else:
                h=st&0xf0; a=b[q]; q+=1; v=0
                if h not in(0xc0,0xd0): v=b[q]; q+=1
                if h==0x90 and v: on.setdefault(a,[]).append((t,v))
                elif h in(0x80,0x90):
                    if on.get(a): s,w=on[a].pop(0); notes.append((s,t-s,a,w))
                elif h==0xc0: prog=a
                elif h==0xb0: ccs.append((t,a,v))
        out.append(dict(name=name,prog=prog,notes=sorted(notes),cc=ccs))
    return div,tempo,metre,out
