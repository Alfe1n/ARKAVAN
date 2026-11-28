"""Generate seven original tops from the ARKAVAN sewn-panel block, in metres.

Run python tools/generate_top_library.py [key ...]. Requires NumPy and Pillow.
No external assets are used. Each silhouette has independently patterned hems,
sleeves or arm openings, neckline construction and surface details.
"""
from io import BytesIO
import json
from math import cos, exp, pi, sin
import struct
import sys

import numpy as np
from PIL import Image

import generate_tee as tee

NAMES = {
    "boxy": "Heavyweight Boxy Tee", "graphic": "Archive Graphic Tee",
    "longsleeve": "Form Longsleeve", "utility-shirt": "Utility Shirt",
    "polo": "Studio Knit Polo", "tank": "Base Rib Tank", "henley": "Essential Henley",
}
LONG = {"longsleeve", "henley"}
NECK = tee.NECK
UNDER = tee.UNDERARM
US = np.unique(np.round(np.r_[np.linspace(-1,-NECK,12), -NECK*np.cos(np.linspace(0,pi,23)),
                             np.linspace(NECK,1,12)], 10))
Q = np.linspace(0,1,15)
TS = np.r_[np.linspace(0,UNDER,17)[:-1], UNDER+(1-UNDER)*Q]
SOURCE_TEXTURE = tee.cloth_textures


def panel(key, u, t, side):
    p = tee.body(u,t,side)
    a = abs(u)
    if key == "boxy":
        p[0] *= 1.10 - .055*t
        p[1] += .044*(1-t)
        p[2] *= 1.04
    elif key == "utility-shirt":
        p[1] -= (.023 if side<0 else .016)*(1-t)**3*(1-1.8*a*a)
        p[2] *= .98
    elif key == "polo":
        p[0] *= .90+.10*sin(pi*t/2)
    elif key == "tank":
        # Scoop both armholes towards narrow straps, retaining closed shoulder seams.
        taper = .27*min(1,max(0,(t-.48)/.52))**.7
        p[0] *= .93-taper*a**1.4-.065*sin(pi*t)
        p[1] -= .08*a**3*t + (.089 if side>0 else .044)*t**3*max(0,1-(a/NECK)**2)**.5
        p[2] *= .82
    elif key in LONG:
        p[0] *= .94+.06*t-.025*sin(pi*t)
    return p


def arm(key, hand, side, s, q):
    join = panel(key,hand,UNDER+q*(1-UNDER),side)
    a = pi*q
    if key in LONG:
        wrist = {"longsleeve":.033,"henley":.036}[key]
        cuff = np.array([hand*(.372-wrist*cos(a)), .109-.015*cos(a),
                         -.006+side*wrist*.85*sin(a)])
        p = (1-s)*join + s*cuff
        p[0] += hand*.073*sin(pi*s)
        p[2] += side*sin(a)*sin(pi*s)*(.014+.006*cos(4*pi*s+a))
        return p
    cuff = tee.sleeve(hand,side,1,q)
    if key == "boxy":
        cuff[0] += hand*(.013-.008*cos(a))
        cuff[1] -= .028
    if key == "utility-shirt":
        cuff[0] += hand*.013
        cuff[1] -= .012
    if key == "polo":
        cuff[0] -= hand*(.013-.020*cos(a))
        cuff[1] += .025
        cuff[2] *= .86
    p = (1-s)*join + s*cuff
    p[2] += side*sin(pi*s)*sin(a)*.009
    return p


def round_edge(path, rise, width, radius):
    center = np.mean(path[:-1],axis=0)
    tee.trim(path,center,[(1,0),(1.006,rise*.15),(1.005,rise*.30),
                          (width,rise),(width-.012,rise*.7)],.55)
    tee.welt(path,radius)


def fabric_shell(key):
    for side in (1,-1):
        tee.grid(lambda u,t: panel(key,u,t,side), lambda u,t,p:(p[0]*side/.12,-p[1]/.12),
                 US,TS,flip=side<0)
        if key != "tank":
            for hand in (-1,1):
                tee.grid(lambda s,q: arm(key,hand,side,s,q),lambda s,q,p:(s*3.1,side*q*1.8),
                         np.linspace(0,1,19),Q,flip=side*hand<0)
    neck_us = US[np.abs(US)<=NECK]
    neck = [panel(key,u,1,1) for u in neck_us]+[panel(key,u,1,-1) for u in neck_us[-2::-1]]
    round_edge(neck,.006 if key=="boxy" else .003,.87 if key=="boxy" else .91,.0011)
    def hem(t):
        return [panel(key,u,t,1) for u in US]+[panel(key,u,t,-1) for u in US[-2::-1]]
    round_edge(hem(0),.006,.985,.0007)
    tee.welt(hem(.047 if key=="polo" else .027),.00085)
    for hand in (-1,1):
        def outline(s):
            return ([arm(key,hand,1,s,q) for q in Q]+
                    [arm(key,hand,-1,s,q) for q in Q[-2::-1]])
        if key == "tank":
            ring = ([panel(key,hand,UNDER+q*(1-UNDER),1) for q in Q]+
                    [panel(key,hand,UNDER+q*(1-UNDER),-1) for q in Q[-2::-1]])
            round_edge(ring,.002,.965,.0018)
        else:
            round_edge(outline(1),.003,.95,.0009)
            tee.welt(outline(.88 if key in LONG else .94),.001)
        if key == "longsleeve":
            for side in (1,-1):
                # Raised flatlock seam runs diagonally from neck to underarm.
                ribbon(key,(hand*.40,.99),(hand*.996,UNDER),.010,side,.0016)


def surface(key,u,t,side=1,offset=.002):
    p = panel(key,u,t,side)
    p[2] += side*offset
    return p


def patch(key,point,cols=10,rows=9):
    tee.grid(point,lambda u,t,p:(p[0]/.12,-p[1]/.12),np.linspace(0,1,cols),np.linspace(0,1,rows))


def ribbon(key,start,end,width,side=1,offset=.003):
    a,b = np.array(start),np.array(end)
    delta = b-a
    # Source panel is about three times as tall as its half-width.
    metric = (np.array([delta[0]*.246,delta[1]*.69]))
    if np.linalg.norm(metric) < 1e-7:
        return
    unit = np.array([-metric[1],metric[0]]) / np.linalg.norm(metric)
    normal = unit*np.array([1, .246/.69])*width
    def point(v,t):
        u,h = a + delta*t + normal*(v-.5)
        return surface(key,u,h,side,offset)
    patch(key,point,2,max(3,int(np.linalg.norm(delta)*35)))


def button(key,t,radius):
    def point(a,r):
        # Slightly domed four-ring disc.
        return surface(key,cos(a)*radius*r,t+sin(a)*radius*.36*r,
                       offset=.0065+.0022*(1-r*r))
    tee.grid(point,lambda a,r,p: (cos(a)*r,sin(a)*r),
             np.linspace(0,2*pi,17),[0,.55,.91,1],flip=True)


def lapel(key,hand):
    # Two-piece convertible collar, each panel goes from front opening to nape.
    def point(v,w):
        angle = v*pi
        u = hand*NECK*sin(angle)
        side = 1 if v<=.5 else -1
        top = panel(key,u,1,side)
        outer = top.copy()
        outer[0] += hand*(.038*sin(angle)+.050*exp(-((v-.19)/.13)**2))
        outer[1] += .010-.034*sin(angle)-.073*exp(-((v-.17)/.14)**2)
        outer[2] += side*(.012+(.039 if side==1 else .016)*abs(cos(angle)))
        # Give the front fold points sufficient clearance above the chest.
        if v<.5:
            outer[2] = max(outer[2],.031+.086*abs(cos(angle))**.5)
        return (1-w)*top+w*outer+np.array([0,.006*sin(pi*w),0])
    patch(key,point,35,7)


def construction(key):
    if key in {"utility-shirt","polo","henley"}:
        low = {"utility-shirt":.015,"polo":.729,"henley":.695}[key]
        patch(key,lambda u,t:surface(key,(u-.5)*.094, low+(1-low)*t, offset=.003),5,24)
        if key != "henley":
            for hand in (-1,1):
                lapel(key,hand)
    if key == "utility-shirt":
        for hand in (-1,1):
            def pocket(u,t):
                bottom = .488+.037*abs(2*u-1)
                return surface(key,hand*(.18+.49*u),bottom+(.725-bottom)*t,
                               offset=.003+.0028*sin(pi*u)*sin(pi*t))
            patch(key,pocket)
            if hand < 0:
                patch(key,lambda u,t:surface(key,hand*(.168+.515*u),
                      .692+.043*t-.025*(1-t)*(1-abs(2*u-1)),offset=.009))
    if key == "boxy":
        # Small woven tab on the lower front panel.
        patch(key,lambda u,t:surface(key,.65+.15*u,.067+.026*t),5,3)


def archive_print():
    # Original screenprint: staggered topographic ellipses and a stencil monogram.
    for ring in range(6):
        path = []
        for a in np.linspace(0,2*pi,65):
            rx,ry = .56-ring*.061,.093-ring*.011
            path.append((rx*cos(a)+.028*sin(3*a)+.030*sin(2*a),
                         .638+ry*sin(a)+.016*cos(a)+.013*cos(3*a+ring*.18)))
        for a,b in zip(path,path[1:]):
            yield a,b,.009
    glyphs = [[(0,0),(.5,1),(1,0)],[(.20,.38),(.78,.38)],
              [(1.3,0),(1.3,1),(1.98,1),(2.18,.79),(1.99,.54),(1.3,.54)],
              [(1.71,.54),(2.20,0)],[(2.56,0),(2.56,1)],
              [(3.44,1),(2.56,.46),(3.49,0)]]
    for path in glyphs:
        mapped = [(-.54+x*.31,.79+y*.074) for x,y in path]
        for a,b in zip(mapped,mapped[1:]):
            yield a,b,.038
    for i in range(14):
        yield (-.58+i*.032,.464),(-.58+i*.032,.486 if i%3==0 else .478),.010
    yield (.14,.475),(.54,.475),.012


def accent(key):
    if key in {"utility-shirt","polo","henley"}:
        buttons = {"utility-shirt":np.linspace(.09,.963,7),"polo":[.774,.862,.949],
                   "henley":[.735,.805,.878,.952]}[key]
        for t in buttons:
            button(key,t,.023)
    if key == "graphic":
        for a,b,width in archive_print():
            ribbon(key,a,b,width,offset=.004)
    if key == "boxy":
        for i in range(3):
            ribbon(key,(.674+i*.025,.073),(.69+i*.025,.085),.009,offset=.0045)


def fabric_texture(key):
    if key in {"graphic","boxy","longsleeve"}:
        return SOURCE_TEXTURE()
    y,x = np.mgrid[:192,:192]/192
    if key=="tank":
        h = .85*np.cos(2*pi*18*x)+.20*np.cos(2*pi*(46*y+.24*np.cos(2*pi*18*x)))
    elif key=="utility-shirt":
        h = .34*np.cos(2*pi*32*(x-y))+.19*np.cos(2*pi*38*y)
    elif key=="henley":
        h = (.5+.5*np.cos(2*pi*19*x))*(.5+.5*np.cos(2*pi*22*y))*1.8
    else:
        h = .63*np.cos(2*pi*(22*y+.44*np.cos(2*pi*23*x)))+.29*np.cos(2*pi*23*x)
    dx = np.roll(h,-1,axis=1)-np.roll(h,1,axis=1)
    dy = np.roll(h,-1,axis=0)-np.roll(h,1,axis=0)
    n = np.stack([-.64*dx,.64*dy,np.ones_like(dx)],axis=-1)
    n /= np.linalg.norm(n,axis=2)[:,:,None]
    result = []
    for data in [238+9*h,(n+1)*127.5]:
        output = BytesIO()
        Image.fromarray(np.uint8(np.clip(data,0,255))).save(output,format="PNG",optimize=True)
        result.append(output.getvalue())
    return result


def separate_trim(path,key,boundary):
    # Keep the base fabric tintable while print and hardware retain their color.
    p = np.asarray(tee.positions,dtype="<f4")
    indices = np.asarray(tee.faces[:boundary])
    areas = np.cross(p[indices[:,1]]-p[indices[:,0]],p[indices[:,2]]-p[indices[:,0]])
    base_count = int(3*np.count_nonzero(np.linalg.norm(areas,axis=1)>1e-12))
    raw = path.read_bytes()
    size = struct.unpack_from("<I",raw,12)[0]
    doc = json.loads(raw[20:20+size])
    tail = raw[20+size:]
    first = doc["meshes"][0]["primitives"][0]
    index = doc["accessors"][first["indices"]]
    if base_count<index["count"]:
        trim_index = dict(index,byteOffset=base_count*2,count=index["count"]-base_count)
        index["count"] = base_count
        doc["accessors"].append(trim_index)
        print_ink = key in {"graphic","boxy"}
        doc["materials"].append(dict(name="ArchiveInk" if print_ink else "Buttons",doubleSided=True,
            pbrMetallicRoughness=dict(baseColorFactor=([.77,.76,.60,1] if print_ink else [.13,.11,.09,1]),
                                     metallicFactor=0,roughnessFactor=.76 if print_ink else .48)))
        doc["meshes"][0]["primitives"].append(dict(first,indices=len(doc["accessors"])-1,material=1))
        meta = json.dumps(doc,separators=(",",":")).encode()
        meta += b" "*((-len(meta))%4)
        path.write_bytes(struct.pack("<4sII",b"glTF",2,20+len(meta)+len(tail))+
                         struct.pack("<I4s",len(meta),b"JSON")+meta+tail)


def build(key):
    tee.positions.clear()
    tee.texcoords.clear()
    tee.faces.clear()
    fabric_shell(key)
    construction(key)
    boundary = len(tee.faces)
    accent(key)
    path = tee.ROOT / "dist" / "assets" / (key+".glb")
    tee.cloth_textures = lambda: fabric_texture(key)
    tee.write_glb(path,NAMES[key])
    separate_trim(path,key,boundary)


if __name__ == "__main__":
    for key in sys.argv[1:] or NAMES:
        build(key)
