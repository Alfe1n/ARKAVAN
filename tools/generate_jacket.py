"""Generate the Form Utility Jacket from its catalogue silhouette. Units are metres."""
from math import cos, pi, sin
import json
import struct
import numpy as np
import generate_tee as g
from generate_hoodie import body as shell, sleeve, uv

PATH = g.ROOT / 'dist/assets/form-jacket.glb'


def body(u, t, side):
    point = shell(u, t, side)
    # Gather the lower few centimetres into a stitched waistband.
    point[2] += side * .003 * sin(54*u) * (1-t)**12
    return point


def panel(point, n=22, m=16, flip=False):
    g.grid(point, uv, np.linspace(0,1,n), np.linspace(0,1,m), flip=flip)


def front(u,t,offset):
    point=body(u,t,1)
    point[2] += offset
    return point


def ring(point):
    samples=np.linspace(0,1,31)
    return ([point(u,0) for u in samples]+[point(1,v) for v in samples[1:]]
            +[point(u,1) for u in samples[-2::-1]]+[point(0,v) for v in samples[-2::-1]])


def collar(a,v):
    # The collar opens above the zipper; the front ends form two folded points.
    theta=.095+(2*pi-.19)*a
    base=np.array([.093*sin(theta), .719-.043*max(0,cos(theta)), .006+.078*cos(theta)])
    outer=base+np.array([.030*sin(theta),.021,.014*cos(theta)])
    if v<=.33:
        return base+(outer-base)*v/.33
    point=max(0,1-abs(min(a,1-a)-.08)/.08)
    tip=base+np.array([.048*sin(theta),-.025-.060*point,.022*cos(theta)+.009])
    return outer+(tip-outer)*(v-.33)/.67


def split_hardware(first_vertex):
    """Keep chrome fittings independent of the charcoal fabric tint."""
    raw=PATH.read_bytes()
    json_len=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+json_len]); bin_start=28+json_len
    data=bytearray(raw[bin_start:])
    prim=doc['meshes'][0]['primitives'][0]
    idx=doc['accessors'][prim['indices']]; view=doc['bufferViews'][idx['bufferView']]
    triangles=np.frombuffer(data, dtype='<u2', count=idx['count'], offset=view['byteOffset']).reshape(-1,3)
    start=int(np.flatnonzero(triangles[:,0]>=first_vertex)[0])*3
    hardware=dict(idx, byteOffset=start*2,count=idx['count']-start)
    idx['count']=start
    doc['accessors'].append(hardware)
    doc['materials'].append(dict(name='Brushed nickel',doubleSided=True,
        pbrMetallicRoughness=dict(baseColorFactor=[.51,.48,.41,1],metallicFactor=.62,roughnessFactor=.46)))
    doc['meshes'][0]['primitives'].append(dict(prim,indices=len(doc['accessors'])-1,material=1))
    meta=json.dumps(doc,separators=(',',':')).encode()
    meta+=b' '*((-len(meta))%4)
    PATH.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(meta)+len(data))+
        struct.pack('<I4s',len(meta),b'JSON')+meta+struct.pack('<I4s',len(data),b'BIN\0')+data)


def main():
    us=np.unique(np.r_[np.linspace(-1,-g.NECK,20),np.linspace(-g.NECK,g.NECK,25),np.linspace(g.NECK,1,20)])
    ts=np.r_[np.linspace(0,g.UNDERARM,22)[:-1],np.linspace(g.UNDERARM,1,25)]
    qs=np.linspace(0,1,25)
    for side in [1,-1]:
        g.grid(lambda u,t:body(u,t,side),uv,us,ts,flip=side<0)
        for hand in [-1,1]:
            g.grid(lambda s,q:sleeve(hand,side,s,q),uv,np.linspace(0,1,28),qs,flip=side*hand<0)

    for hand in [-1,1]:
        def patch(u,v):
            return front(hand*(.15+.69*u),.115+.31*v,
                         .009+.012*sin(pi*u)*sin(pi*v))
        def flap(u,v):
            return front(hand*(.14+.71*u),.36+.082*v-.019*sin(pi*u)*(1-v),
                         .024+.010*sin(pi*v))
        for detail in [patch,flap]:
            panel(detail,18,12,flip=hand<0)
            g.welt(ring(detail),.0015)
        def cuff(s):
            return ([sleeve(hand,1,s,q) for q in qs]+
                    [sleeve(hand,-1,s,q) for q in qs[-2::-1]])
        opening=cuff(1)
        g.trim(opening,np.mean(opening,axis=0),[(1,0),(.995,-.003),(.93,-.001),(.93,.009)],.32)
        g.welt(cuff(.91),.0018)

    for side in [-1,1]:
        def yoke(u,v):
            return body(2*u-1,.708+.015*v,side)+[0,0,.0025*side]
        panel(yoke,65,4,flip=side<0)
    for t in [.009,.077]:
        hem=[body(u,t,1) for u in us]+[body(u,t,-1) for u in us[-2::-1]]
        g.welt(hem,.002)
    panel(collar,97,13)
    g.welt(ring(collar),.0012)
    panel(lambda u,v:front((2*u-1)*.033,v,.004),7,55)
    first_hardware=len(g.positions)
    # Raised staggered track and visible pull tab.
    panel(lambda u,v:front((2*u-1)*.009+.003*sin(245*pi*v),v,.007),5,242)
    panel(lambda u,v:front((2*u-1)*.019,.93+.062*v,.011+.008*sin(pi*v)),7,11)
    g.write_glb(PATH,'Form Utility Jacket')
    split_hardware(first_hardware)


if __name__=='__main__':
    main()
