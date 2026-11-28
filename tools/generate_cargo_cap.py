"""Generate the Transit Cargo and Field 6-Panel Cap. Units are metres, Y up, front +Z.
Uses the storefront's existing GLB writer; each design has a single CPU-compatible primitive.
"""
from math import cos, sin, pi, sqrt
from io import BytesIO
import numpy as np
from PIL import Image
import generate_tee as glb


def smooth(low, high, x):
    t = np.clip((x - low) / (high - low), 0., 1.)
    return t * t * (3 - 2 * t)


def shell(point, us, vs, flip=False):
    glb.grid(point, lambda u,v,p:(u,v), us, vs, flip)


def piping(points, r):
    """Open raised seam. Transport the cross-section perpendicular to the stitch path."""
    centers = np.array(points)
    tangent = np.gradient(centers, axis=0)
    tangent /= np.maximum(1e-12, np.linalg.norm(tangent, axis=1)[:,None])
    axis = np.eye(3)[np.argmin(np.max(np.abs(tangent),axis=0))]
    normal = np.cross(tangent, axis)
    normal /= np.maximum(1e-12, np.linalg.norm(normal,axis=1)[:,None])
    other = np.cross(tangent, normal)
    def point(i, a):
        return centers[i]+r*(cos(a)*normal[i]+sin(a)*other[i])
    shell(point, range(len(centers)), np.linspace(0,2*pi,6))


def trouser(hand, angle, y, offset=0.):
    # One pattern piece per leg; their inner edges meet at the fly and back rise.
    turn = smooth(.69,.84,y)
    center = np.interp(y,[.055,.46,.72,.84],[.110,.108,.095,.090])
    rx = np.interp(y,[.055,.32,.47,.70,.84],[.096,.093,.091,.096,.100])
    rz = np.interp(y,[.055,.33,.46,.72,.84],[.089,.091,.087,.113,.121])
    outer = np.interp(y,[.69,.82,.91,.98,1.05],[.192,.196,.195,.181,.166])
    seat = np.interp(y,[.69,.82,.91,.98,1.05],[.124,.142,.142,.130,.118])
    folds = (.0025*sin(6*angle+y*3)+.002*cos(4*angle-y*5))*(1-.7*turn)
    outer_leg = center + (rx+folds+offset)*cos(angle)
    panel = (outer+folds+offset)*cos(angle/2)
    z = (1-turn)*(rz+folds+offset)*sin(angle) + turn*(seat+offset)*sin(angle/2)
    drift = np.interp(y,[.055,.34,.48,.91,1.05],[.008,-.020,.005,-.012,0])
    return np.array([hand*((1-turn)*outer_leg+turn*panel),y,z+drift])


def cargo():
    angles=np.linspace(-pi,pi,61)
    heights=np.linspace(.055,1.05,49)
    for hand in (-1,1):
        def surface(a,y): return trouser(hand,a,y)
        glb.grid(surface,lambda a,y,p:(a*1.4,y*13),angles,heights,flip=hand>0)
        # Reinforced hem, knee seam, waistband and outseam.
        for y in [.061,.076,.454,1.012,1.048]:
            piping([trouser(hand,a,y,.001) for a in angles], .00095)
        shell(lambda a,y:trouser(hand,a,y,.002),angles,[1.012,1.05],flip=hand>0)
        piping([trouser(hand,.03,y,.001) for y in heights],.0011)
        # Two practical front entry pockets and belt loops.
        piping([trouser(hand,.59+.88*t,.913+.105*t,.0018)
                for t in np.linspace(0,1,30)],.0021)
        for a in [-2.45,-.75,1.9]:
            shell(lambda u,v:trouser(hand,a+u,1.009+v*.041,.0045),
                  np.linspace(-.054,.054,5),np.linspace(0,1,8),flip=hand>0)
        # Gusseted thigh patch pockets, slanted flaps and center box pleat.
        def pocket(u,v,flap=False):
            a=.68+.87*u
            y=(.66+.055*v if flap else .515+.174*v) + .005*u
            depth=(.016+.002*v if flap else .009+.005*sin(pi*v)+.005*(1-abs(u)))
            return trouser(hand,a,y,depth)
        for flap in [False,True]:
            shell(lambda u,v:pocket(u,v,flap),np.linspace(-1,1,20),np.linspace(0,1,10),flip=hand>0)
            for v in [0.,1.]:
                piping([pocket(u,v,flap) for u in np.linspace(-1,1,20)],.00145)
            for u in [-1.,1.]:
                piping([pocket(u,v,flap) for v in np.linspace(0,1,10)],.0014)
        piping([pocket(0,v) for v in np.linspace(0,1,15)],.0019)
    # Fly stitching running down the right front.
    piping([trouser(1,pi-.25*sin(t*pi/2),.867+.177*t,.0025)
            for t in np.linspace(0,1,25)],.0016)
    center=trouser(1,pi,1.030,.004)
    shell(lambda a,t:center+np.array([.008*sin(t)*cos(a),.008*sin(t)*sin(a),.003*cos(t)]),
          np.linspace(0,2*pi,17),np.linspace(0,pi,9))


def crown(a,t,offset=0.):
    # Six lightly crowned panels meet under the button. Base ring conforms to forehead.
    radius=cos(t*pi/2)**.72
    panel=1-.009*cos(6*a)*(sin(pi*t)**.5)
    x=(.084+offset)*sin(a)*radius*panel
    z=(.102+offset)*cos(a)*radius*panel-.008-.007*t
    y=1.634+.134*sin(t*pi/2)+.006*cos(a)*(1-t)
    return np.array([x,y,z])


def bill(u,t):
    # Horseshoe front brim, curved down at its lateral edges with rounded front corners.
    a=u*1.38
    p=crown(a,0.)
    widen=.008*sin(pi*t/2)*u
    length=.077*max(0.,1-u*u)**.54+.008
    return p+np.array([widen,-.005-.008*t-.009*u*u*t+.004*t*t,length*t])


def cap():
    for i in range(6):
        aa=np.linspace((i-.5)*pi/3,(i+.5)*pi/3,17)
        tt=np.linspace(0,1,22)
        glb.grid(crown,lambda a,t,p:(a*1.7,t*2.5),aa,tt)
        piping([crown(aa[0]-.013,t,.0006) for t in tt[:-1]],.00072)
        piping([crown(aa[0]+.013,t,.0006) for t in tt[:-1]],.00072)
        # Embroidered eyelets on each crown panel.
        center_angle=i*pi/3
        path=[crown(center_angle+.042*cos(a),.53+.016*sin(a),.0008) for a in np.linspace(0,2*pi,18)]
        piping(path,.00105)
    aa=np.linspace(-pi,pi,97)
    piping([crown(a,0.) for a in aa],.0017)
    shell(lambda a,t:crown(a,0.)+np.array([-.002*t*sin(a),.007*t,-.002*t*cos(a)]),aa,[0,1],True)
    us=np.linspace(-1,1,46); ts=np.linspace(0,1,14)
    glb.grid(bill,lambda u,t,p:(u*2,t*2),us,ts,True)
    shell(lambda u,t:bill(u,t)-[0,.003,0],us,ts)
    for t in [1,.88,.76,.64,.52]:
        piping([bill(u,t)+[0,.00045,0] for u in us],.00065 if t<1 else .0018)
    center=crown(0,1)
    shell(lambda a,t:center+np.array([.008*cos(a)*sin(t),.005*cos(t),.008*sin(a)*sin(t)]),
          np.linspace(0,2*pi,20),np.linspace(0,pi,10),True)


def twill_textures():
    y,x=np.mgrid[:128,:128]
    yarn=np.sin(2*pi*(x-y*2)/8)+.38*np.sin(2*pi*y/4)
    noise=np.random.default_rng(87).normal(0,1,x.shape)
    color=(239+3*yarn+noise).clip(0,255).astype('uint8')
    dx=np.roll(yarn,1,1)-yarn
    dy=np.roll(yarn,1,0)-yarn
    normals=np.stack([dx*.22,dy*.22,np.ones_like(dx)],axis=-1)
    normals/=np.linalg.norm(normals,axis=-1)[:,:,None]
    pngs=[]
    for im in [color,((normals+1)*127.5).astype('uint8')]:
        b=BytesIO()
        Image.fromarray(im).save(b,format='PNG',optimize=True)
        pngs.append(b.getvalue())
    return pngs


if __name__ == '__main__':
    glb.cloth_textures=twill_textures
    for build,name,filename in [(cargo,'Transit Cargo Pants','cargo-pants.glb'),(cap,'Field 6-Panel Cap','field-cap.glb')]:
        glb.positions.clear(); glb.texcoords.clear(); glb.faces.clear()
        build()
        glb.write_glb(glb.ROOT/'dist/assets'/filename,name)
