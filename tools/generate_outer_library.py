"""Sew ARKAVAN's six original outerwear patterns on the studio shoulder block.

Run with Python, NumPy and Pillow. Coordinates are in metres, front is +Z.
"""
from math import cos, pi, sin
from io import BytesIO
import numpy as np
from PIL import Image

import generate_tee as g
import generate_hoodie as fleece
import generate_jacket as jacket

STYLES = {
    'zip-hoodie': 'District Zip Hoodie', 'bomber': 'Aero Bomber',
    'denim-jacket': 'Archive Denim Jacket', 'windbreaker': 'Storm Windbreaker',
    'cardigan': 'Studio Cardigan', 'vest': 'Modular Utility Vest'
}
SAMPLES = np.linspace(0, 1, 24)
KNIT = g.cloth_textures


def weave(style):
    if style == 'zip-hoodie':
        return KNIT()
    # Directional twill, rib knit, canvas, satin and ripstop use different repeat patterns.
    y, x = np.mgrid[:128, :128] * (2*pi/128)
    if style == 'denim-jacket':
        height = .8*np.sin(24*x+16*y)+.32*np.sin(32*y)
    elif style == 'cardigan':
        height = .7*np.cos(16*x)+.6*np.cos(16*y+.9*np.cos(16*x))
    elif style == 'windbreaker':
        height = .6*(np.cos(4*x)**20+np.cos(4*y)**20)+.12*np.sin(32*x)*np.sin(32*y)
    elif style == 'vest':
        height = np.sin(22*x)*np.sin(22*y)+.3*np.cos(44*y)
    else:
        height = .55*np.sin(34*x+4*y)+.2*np.cos(30*y)
    dx = np.roll(height,-1,1)-np.roll(height,1,1)
    dy = np.roll(height,-1,0)-np.roll(height,1,0)
    normals = np.stack((-.44*dx,.44*dy,np.ones_like(dx)),axis=-1)
    normals /= np.linalg.norm(normals,axis=2)[:,:,None]
    maps = []
    for pixels in [236+8*height,(normals+1)*127.5]:
        output = BytesIO()
        Image.fromarray(np.clip(pixels,0,255).astype('uint8')).save(output,format='PNG',optimize=True)
        maps.append(output.getvalue())
    return maps


def generate(style):
    for buffer in (g.positions,g.texcoords,g.faces):
        buffer.clear()
    def gap(t):
        if style == 'cardigan':
            return .014+.36*max(0,(t-.57)/.43)
        if style == 'windbreaker':
            return .012*min(1,max(0,(t-.49)/.03))
        if style in ('denim-jacket','cardigan'):
            return 0
        return .012

    def body(u,t,side):
        p = fleece.body(u,t,side)
        if style == 'bomber':
            p[0] *= 1+.12*sin(pi*t)**.8
            p[2] *= 1+.19*sin(pi*t)
            p[1] += .048*(1-t)
        elif style == 'vest':
            p[0] *= 1-.15*max(0,(t-g.UNDERARM)/(1-g.UNDERARM))
            p[1] += .03*(1-t)
        elif style == 'windbreaker':
            p[1] -= .022*(1-t)*(1-side)/2
        elif style == 'cardigan':
            p[1] -= .031*(1-t)
        return p

    def front(u,t,offset=0):
        return body(u,t,1)+[0,0,offset]

    def arm(hand,side,s,q):
        p = fleece.sleeve(hand,side,s,q)
        t = g.UNDERARM+q*(1-g.UNDERARM)
        p += (1-s)*(body(hand,t,side)-fleece.body(hand,t,side))
        if style == 'bomber':
            p[0] += hand*.037*sin(pi*s)*(-cos(pi*q))
            p[2] += side*.025*sin(pi*s)*sin(pi*q)
        return p

    def draw(point,n=15,m=9,flip=False):
        jacket.panel(point,n,m,flip)

    ts = np.unique(np.r_[np.linspace(0,g.UNDERARM,18),np.linspace(g.UNDERARM,1,17)])
    us = np.unique(np.r_[np.linspace(0,g.NECK,13),np.linspace(g.NECK,1,18)])
    for hand in [-1,1]:
        for side in [1,-1]:
            g.grid(lambda u,t:body(hand*(u+(gap(t)*(1-u) if side==1 else 0)),t,side),
                   fleece.uv,us,ts,flip=hand*side<0)
            if style != 'vest':
                g.grid(lambda s,q:arm(hand,side,s,q),fleece.uv,SAMPLES,SAMPLES,flip=side*hand<0)
        if style == 'vest':
            def opening(q,side):
                return body(hand,g.UNDERARM+q*(1-g.UNDERARM),side)
            path = [opening(q,1) for q in SAMPLES]+[opening(q,-1) for q in SAMPLES[-2::-1]]
            g.welt(path,.0038)
        else:
            for station in (1,.865 if style in ('cardigan','bomber','zip-hoodie') else .961):
                path = [arm(hand,1,station,q) for q in SAMPLES]+[arm(hand,-1,station,q) for q in SAMPLES[-2::-1]]
                g.welt(path,.0024)
        if style == 'bomber':
            # Elastic knit inserts have longitudinal ribs across the cuff and waist.
            for side in [1,-1]:
                def cuff_rib(q,v):
                    p = arm(hand,side,.865+.135*v,q)
                    rib = .0025+.0015*cos(28*pi*q)
                    p[0] -= hand*rib*cos(pi*q)
                    p[2] += side*rib*sin(pi*q)
                    return p
                draw(cuff_rib,61,4,side*hand>0)
                def waistband(u,v):
                    t = .016+.092*v
                    across = gap(t)+(1-gap(t))*u if side==1 else u
                    p = body(hand*across,t,side)
                    radial = np.array([p[0],0,p[2]])
                    return p+(.0029+.0019*cos(48*pi*u))*radial/np.linalg.norm(radial)
                draw(waistband,99,5,hand*side<0)
        # Patch seams, plackets and facings follow the front surface.
        width = .088 if style == 'cardigan' else .037
        draw(lambda u,v:front(hand*(gap(v)+width*u),v,.004),5,42,hand<0)
        def pocket(x,t,w,h,kind):
            def shape(u,v):
                cut = .33*v if kind=='slant' else 0
                y = t+h*v
                if kind=='point':
                    y += .05*abs(2*u-1)*(1-v)
                return front(hand*(x+w*(u+cut*(1-u))), y,
                             .009+.013*sin(pi*v)*sin(pi*u))
            draw(shape,14,9,hand<0)
            g.welt(jacket.ring(shape)[::2],.0015)
        if style == 'zip-hoodie':
            pocket(.046,.11,.7,.30,'slant')
        elif style == 'cardigan':
            pocket(.19,.12,.49,.24,'patch')
        elif style == 'denim-jacket':
            pocket(.18,.48,.53,.215,'point')
            pocket(.17,.64,.55,.075,'point')
            draw(lambda u,v:front(hand*(.04+.95*u),.74+.065*u+.016*v,.006),24,3,hand<0)
            draw(lambda u,v:front(hand*(.21+.25*v+.014*u),.076+.39*v,.007),3,20,hand<0)
        elif style == 'vest':
            pocket(.09,.13,.40,.25,'patch')
            pocket(.52,.15,.32,.23,'patch')
            pocket(.12,.50,.59,.16,'patch')
            for level in [.36,.49,.58,.65]:
                draw(lambda u,v:front(hand*(.09+.71*u),level+.034*v,.017+.004*cos(6*pi*u)),24,4,hand<0)
        else:
            draw(lambda u,v:front(hand*(.37+.32*v+.085*u),.16+.22*v,.010+.005*sin(pi*u)),6,19,hand<0)
        if style == 'windbreaker':
            # Raised storm yoke crosses the chest and continues over the back.
            for side in [1,-1]:
                draw(lambda u,v:body(hand*(.025+.975*u),.49+.22*u+.08*v,side)+[0,0,side*(.011-.006*v)],24,5,side*hand<0)
        for level in (.015,.108 if style=='bomber' else .052):
            draw(lambda u,v:front(hand*(gap(level)+(1-gap(level))*u),level+.008*v,.0025),25,3,hand<0)

    if style == 'zip-hoodie':
        for inner in (False, True):
            draw(lambda u,v:fleece.outer_hood(2*pi*u,v,inner),48,21,not inner)
        draw(lambda u,v:(1-v)*fleece.outer_hood(2*pi*u,0)+v*fleece.outer_hood(2*pi*u,0,True),48,2)
        g.welt([fleece.outer_hood(2*pi*u,0) for u in np.linspace(0,1,49)],.0024)
        for hand in [-1,1]:
            draw(lambda u,v:front(hand*(.11+.13*(1-v)+.014*cos(2*pi*u)),.78+.215*v,.016+.003*sin(2*pi*u)),9,15)
    elif style == 'denim-jacket':
        draw(jacket.collar,60,13)
    elif style != 'cardigan':
        rise = {'bomber':.030,'windbreaker':.094,'vest':.054}[style]
        def neck(u,v):
            a = .14+(2*pi-.28)*u
            return np.array([(.092+.009*v)*sin(a), .713-.046*max(0,cos(a))+rise*v,
                             .006+(.087+.013*v)*cos(a)])
        draw(neck,48,7)
        g.welt(jacket.ring(neck)[::2],.002)

    metal_start = len(g.positions)
    if style in ('cardigan','denim-jacket'):
        levels = np.linspace(.12,.54,4) if style=='cardigan' else np.linspace(.11,.96,7)
        # Choose domed metal snaps with a circular stamped rim.
        for v in levels:
            center = front(0,v,.013)
            draw(lambda a,r:center+[.009*r*sin(2*pi*a),.009*r*cos(2*pi*a),.003*(1-r*r)],15,4)
    else:
        lower = .50 if style=='windbreaker' else .006
        draw(lambda u,v:front((2*u-1)*.016+.0025*sin(150*pi*v),lower+(1-lower)*v,.010),5,155)
        draw(lambda u,v:front(.035*(u-.5),.895+.081*v,.014+.007*sin(pi*v)),6,12)
    path = g.ROOT/'dist/assets'/f'{style}.glb'
    g.cloth_textures = lambda:weave(style)
    g.write_glb(path,STYLES[style])
    jacket.PATH = path
    jacket.split_hardware(metal_start)


if __name__=='__main__':
    for key in STYLES:
        generate(key)
