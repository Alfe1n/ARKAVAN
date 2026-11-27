"""Generate the original ARKAVAN Core Tee. Requires Python 3, NumPy and Pillow.

All dimensions are in metres. Panel boundaries are shared geometrically. The
hem, neck and cuffs are open, with turnbacks to give their edges thickness.
"""

from io import BytesIO
from pathlib import Path
from math import cos, exp, pi, sin, sqrt
import json
import struct

import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
UNDERARM = 0.56
NECK = 0.40  # Fraction of the top panel half-width.
GRAIN = 0.12  # Physical repeat size of the knitted texture.
positions, texcoords, faces = [], [], []


def body(u, t, side):
    """Evaluate one continuous pattern piece, from hem to shoulder."""
    a = abs(u)
    width = 0.237 + 0.010 * sin(pi*t) + 0.009*t
    x = u * (width + 0.0025*sin(7.2*t + 0.8*u)*sin(pi*t))
    # Collar depth differs front to back, as on a sewn crew-neck.
    if a < NECK:
        arc = sqrt(max(0, 1 - (u/NECK)**2))
        top = 0.729 - (0.071 if side == 1 else 0.019)*arc
        top_z = 0.007 + side*(0.090 if side == 1 else 0.068)*arc
    else:
        shoulder = (a-NECK)/(1-NECK)
        top = 0.729 - 0.116*shoulder**1.42
        top_z = 0.007 - 0.007*shoulder
    hem = 0.007 + 0.004*sin(4.8*u + 0.4) + 0.003*cos(8*u)
    y = hem*(1-t) + top*t
    fullness = max(0, 1-a**3)**0.55
    envelope = (0.084 + 0.027*sin(pi*t))*fullness
    # Long hanging folds diverge slightly from under the rib and from each arm.
    phase = 12.8*u + 1.9*u*t + 0.72*sin(3.1*t+2.4*u) + 0.3*side
    folds = (0.010*sin(phase) + 0.0045*cos(2.05*phase))*(1-0.65*t)
    underarm = 0.008*sin(29*(t-0.59)-11*a)*exp(-((a-0.82)/0.25)**2-((t-0.60)/0.25)**2)
    depth = envelope + fullness*(folds+underarm)
    arm_depth = 0
    if t > UNDERARM:
        q = (t-UNDERARM)/(1-UNDERARM)
        arm_depth = 0.072*sin(pi*q)**0.80
    depth += arm_depth*a**5
    # At the top, front and back sew to one shoulder line beyond the neck.
    shoulder_blend = t**6
    z = side*depth*(1-shoulder_blend) + shoulder_blend*top_z
    return np.array([x, y, z])


def sleeve(hand, side, s, q):
    """Loft an open sleeve from the armscye to a tilted elliptical cuff."""
    join = body(hand, UNDERARM + q*(1-UNDERARM), side)
    angle = pi*q
    across = 0.5 - 0.5*cos(angle)
    cuff = np.array([hand*(0.246+0.140*across), 0.307+0.094*across,
                     -0.008 + side*0.059*sin(angle)])
    p = join*(1-s) + cuff*s
    arch = sin(pi*s)
    p[1] -= 0.004*arch
    p[2] += side*arch*sin(angle)*(0.010 + 0.006*cos(2.7*angle+2*s))
    return p


def grid(point, uv, cols, rows, flip=False):
    start = len(positions)
    for v in rows:
        for u in cols:
            p = point(u, v)
            positions.append(p)
            texcoords.append(uv(u, v, p))
    count = len(cols)
    for j in range(len(rows)-1):
        for i in range(count-1):
            a = start + j*count + i
            for triangle in [(a, a+1, a+count), (a+1, a+count+1, a+count)]:
                faces.append(triangle[::-1] if flip else triangle)


def trim(path, center, profile, uv_length):
    """Revolve a small sewn-edge profile around an arbitrary garment opening."""
    def point(i, j):
        scale, dy = profile[j]
        p = path[i].copy()
        p = center + (p-center)*scale
        p[1] += dy
        return p
    grid(point, lambda i,j,p: (uv_length*i/(len(path)-1)/GRAIN, j*0.025),
         range(len(path)), range(len(profile)))


def welt(path, radius):
    """A fine raised coverstitch running just inside a folded garment edge."""
    points = np.array(path)
    points = points[:-1] if np.linalg.norm(points[-1]-points[0]) < 1e-6 else points
    tangents = np.roll(points, -1, axis=0) - np.roll(points, 1, axis=0)
    tangents /= np.linalg.norm(tangents, axis=1)[:,None]
    # The outline lies predominantly in XY or XZ. Use a stable reference axis.
    axis = np.eye(3)[np.argmin(np.max(np.abs(tangents), axis=0))]
    first = np.cross(tangents, axis)
    first /= np.linalg.norm(first, axis=1)[:,None]
    second = np.cross(tangents, first)
    def point(i, a):
        k = i % len(points)
        return points[k] + radius*(cos(a)*first[k] + sin(a)*second[k])
    grid(point, lambda i,a,p: (i/10, a/(2*pi)),
         range(len(points)+1), np.linspace(0, 2*pi, 6), flip=True)


def garment():
    us = np.unique(np.round(np.concatenate([
        np.linspace(-1,-NECK,17), -NECK*np.cos(np.linspace(0,pi,29)),
        np.linspace(NECK,1,17)]), 10))
    qs = np.linspace(0,1,21)
    ts = np.r_[np.linspace(0,UNDERARM,23)[:-1], UNDERARM+(1-UNDERARM)*qs]
    ss = np.linspace(0,1,17)
    for side in [1,-1]:
        grid(lambda u,t: body(u,t,side),
             lambda u,t,p: (side*p[0]/GRAIN, -p[1]/GRAIN),
             us, ts, flip=side<0)
        for hand in [-1,1]:
            grid(lambda s,q: sleeve(hand,side,s,q),
                 lambda s,q,p: (s*1.9, side*q*1.8), ss, qs, flip=side*hand<0)
    # Neck consists of a folded rib band, with a raised seam on the outer edge.
    neck_us = us[np.abs(us)<=NECK]
    neck = [body(u,1,1) for u in neck_us] + [body(u,1,-1) for u in neck_us[-2::-1]]
    trim(neck, np.array([0,0.729,0.007]),
         [(1.0,0),(.99,.0018),(.88,.005),(.85,.003),(.86,-.001),(.98,-.002)], .52)
    welt(neck,.0011)
    # Follow the actual sleeve and body surfaces for the line of topstitching.
    def hem_loop(t):
        return [body(u,t,1) for u in us]+[body(u,t,-1) for u in us[-2::-1]]
    trim(hem_loop(0), np.array([0,.007,0]), [(1,0),(.995,-.001),(.986,.001),(.985,.012)], 1.15)
    for t in [.027,.033]:
        welt(hem_loop(t),.00058)
    for hand in [-1,1]:
        def arm_loop(s):
            return ([sleeve(hand,1,s,q) for q in qs] +
                    [sleeve(hand,-1,s,q) for q in qs[-2::-1]])
        cuff = arm_loop(1)
        # Wind the cuff according to its outward-facing end.
        if hand<0:
            cuff = cuff[::-1]
        trim(cuff, np.mean(cuff[:-1],axis=0), [(1,0),(.99,-.001),(.97,.002),(.96,.005)], .42)
        for s,r in [(0,.0012),(.92,.00065),(.94,.00055)]:
            welt(arm_loop(s),r)


def cloth_textures():
    """Seamlessly tiled, deterministic knitted loops and washed-yarn variation."""
    size = 256
    y,x = np.mgrid[:size,:size]/size
    knit_x,knit_y = x*40, y*40
    ribs = np.cos(2*pi*(knit_y + .40*np.cos(2*pi*knit_x)))
    loops = .5*ribs + .28*np.cos(2*pi*knit_x) + .14*np.cos(4*pi*knit_y)
    rng = np.random.default_rng(24)
    wash = np.zeros_like(x)
    for harmonic in (1,2,3,5,8,13):
        wash += np.sin(2*pi*(harmonic*x+rng.integers(1,9)*y)+rng.uniform(0,2*pi))/sqrt(harmonic)
    grain = rng.normal(0,1,x.shape)
    color = np.uint8(np.clip(238+3.1*wash+3.8*loops+1.3*grain,0,255))
    height = loops+.17*grain
    dx = np.roll(height,-1,axis=1) - np.roll(height,1,axis=1)
    dy = np.roll(height,-1,axis=0) - np.roll(height,1,axis=0)
    normal = np.stack((-.37*dx,.37*dy,np.ones_like(dx)),axis=-1)
    normal /= np.linalg.norm(normal,axis=2)[:,:,None]
    images = [Image.fromarray(color),Image.fromarray(np.uint8((normal+1)*127.5))]
    result = []
    for image in images:
        data = BytesIO()
        image.save(data,format="PNG",optimize=True)
        result.append(data.getvalue())
    return result


def write_glb(path=None, name="Core Oversized Tee"):
    p = np.asarray(positions, dtype="<f4")
    triangles = np.asarray(faces)
    # Weld normals across pattern/UV seams while retaining independent UVs.
    _,group = np.unique(np.round(p,6), axis=0, return_inverse=True)
    area = np.cross(p[triangles[:,1]]-p[triangles[:,0]], p[triangles[:,2]]-p[triangles[:,0]])
    keep = np.linalg.norm(area,axis=1)>1e-12
    triangles,area = triangles[keep],area[keep]
    normals = np.zeros((group.max()+1,3))
    for corner in range(3):
        np.add.at(normals,group[triangles[:,corner]],area)
    normals /= np.maximum(np.linalg.norm(normals,axis=1)[:,None],1e-12)
    n = normals[group].astype("<f4")
    # Vertices of trimmed degenerate triangles still require valid unit normals.
    n[np.linalg.norm(n,axis=1)<.5] = [0,1,0]
    assert len(p)<65536
    arrays = [p,n,np.asarray(texcoords,dtype="<f4"),triangles.astype("<u2").ravel()]
    binary = bytearray()
    views = []
    def view(data, target=None):
        binary.extend(b"\0"*((-len(binary))%4))
        item = dict(buffer=0,byteOffset=len(binary),byteLength=len(data))
        if target:
            item["target"] = target
        views.append(item)
        binary.extend(data)
        return len(views)-1
    accessors = []
    for a,kind in zip(arrays,["VEC3","VEC3","VEC2","SCALAR"]):
        index = kind=="SCALAR"
        accessors.append(dict(bufferView=view(a.tobytes(),34963 if index else 34962),
                              componentType=5123 if index else 5126,count=len(a),type=kind))
    accessors[0].update(min=p.min(axis=0).tolist(), max=p.max(axis=0).tolist())
    images = [dict(bufferView=view(data),mimeType="image/png") for data in cloth_textures()]
    gltf = dict(asset=dict(version="2.0",generator="ARKAVAN procedural garment"),
                scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0,name=name)],
                meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),
                                              indices=3, material=0)])],
                materials=[dict(name="Cotton", doubleSided=True, normalTexture=dict(index=1,scale=.42),
                                pbrMetallicRoughness=dict(baseColorFactor=[.055,.055,.050,1],
                                    metallicFactor=0,roughnessFactor=.91,baseColorTexture=dict(index=0)))],
                textures=[dict(source=i,sampler=0) for i in range(2)], images=images,
                samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)],
                buffers=[dict(byteLength=len(binary))],bufferViews=views,accessors=accessors)
    metadata=json.dumps(gltf,separators=(",",":")).encode()
    metadata += b" "*((-len(metadata))%4)
    binary.extend(b"\0"*((-len(binary))%4))
    total=28+len(metadata)+len(binary)
    path=path or ROOT/"dist/assets/core-tee.glb"
    path.write_bytes(struct.pack("<4sII",b"glTF",2,total)
                     +struct.pack("<I4s",len(metadata),b"JSON")+metadata
                     +struct.pack("<I4s",len(binary),b"BIN\0")+binary)
    print(f"{path.name}: {len(p):,} vertices, {len(triangles):,} triangles, {total:,} bytes")


if __name__=="__main__":
    garment()
    write_glb()
