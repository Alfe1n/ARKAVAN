"""Generate ARKAVAN's District Hoodie as a textured, open-surface GLB.

Original procedural garment pattern; approximate shape for product preview,
not a manufacturing pattern or simulated cloth/body fit.
"""
from math import cos, pi, sin, sqrt
import numpy as np
import generate_tee as g

def body(u,t,side):
    p=g.body(u,t,side).copy()
    p[0]*=1.06
    p[2]*=1.15
    p[1]=.015+p[1]*.97
    # Elastic hem gathers the lower torso.
    taper=1-.085*np.exp(-((t)/.08)**2)
    p[0]*=taper
    p[2]*=taper
    return p

def sleeve(hand,side,s,q):
    join=body(hand,g.UNDERARM+q*(1-g.UNDERARM),side)
    angle=pi*q
    # Open, elliptical wrist hole slanted along the hanging sleeve.
    cuff=np.array([hand*(.372+.052*(-cos(angle))), .109+.016*cos(angle),
                  -.016+side*.044*sin(angle)])
    p=join*(1-s)+cuff*s
    arch=sin(pi*s)
    p[0]+=hand*arch*(.060+.047*(1-cos(angle))/2+.010*sin(angle))
    p[1]-=.025*arch
    p[2]+=side*arch*sin(angle)*(.023+.006*sin(13*s+3*angle))
    # Fleece's relaxed gathering towards the wrist.
    p[2]+=side*.005*sin(angle)*sin(35*s+5*q)*sin(pi*s)**2
    return p

def outer_hood(a,s,inner=False):
    # Closed back shell, open oval face. Lower edge blends into the neckline.
    shape=cos(pi*s/2)**.75*(1+.28*sin(pi*s))
    w=.121*(1-.11*cos(a))
    if inner: w-=.013
    h=.142-(.010 if inner else 0)
    yc=.831-.047*s
    x=sin(a)*w*shape
    y=yc+cos(a)*h*shape
    front=.101+.024*cos(a)
    z=(front if not inner else front-.003)*(1-s)+(-.207+(.008 if inner else 0))*s
    # Central crown rises into a gentle point.
    y+=.010*sin(pi*s)*(max(0,cos(a))**4)
    z+=.005*sin(4*a+2*s)*sin(pi*s)*shape
    return np.array([x,y,z])

def pocket(u,v):
    width=.184-.048*v
    x=u*width
    y=.145+.160*v+.007*(1-u*u)*v
    # Inverse front panel position approximate, then place pocket just outside.
    ub=x/.255
    t=(y-.015)/.66
    for _ in range(7):
        q=body(ub,t,1)
        ub+=(x-q[0])/.255
        t+=(y-q[1])/.66
    z=body(ub,t,1)[2]+.011+.023*sin(pi*v)*max(0,1-u*u)
    return np.array([x,y,z])

def uv(u,v,p):
    return (p[0]/g.GRAIN,p[1]/g.GRAIN)

def main():
    us=np.unique(np.round(np.concatenate([np.linspace(-1,-g.NECK,22),-g.NECK*np.cos(np.linspace(0,pi,29)),np.linspace(g.NECK,1,22)]),10))
    qs=np.linspace(0,1,27)
    ts=np.r_[np.linspace(0,g.UNDERARM,29)[:-1],g.UNDERARM+(1-g.UNDERARM)*qs]
    ss=np.linspace(0,1,35)
    for side in [1,-1]:
        g.grid(lambda u,t:body(u,t,side),uv,us,ts,flip=side<0)
        for hand in [-1,1]:
            g.grid(lambda s,q:sleeve(hand,side,s,q),lambda s,q,p:(s*3.7,side*q*1.8),ss,qs,flip=side*hand<0)
    def hem(t):
        return [body(u,t,1) for u in us]+[body(u,t,-1) for u in us[-2::-1]]
    # Ribbed band and cuff, with visible sewn seams and folded rims.
    g.trim(hem(0),np.array([0,.025,0]),[(1,0),(.995,-.004),(.975,.001),(.975,.027)],1.2)
    g.welt(hem(.085),.0018)
    g.welt(hem(.029),.001)
    for hand in [-1,1]:
        def arm(s):
            return [sleeve(hand,1,s,q) for q in qs]+[sleeve(hand,-1,s,q) for q in qs[-2::-1]]
        cuff=arm(1)
        if hand<0:cuff=cuff[::-1]
        g.trim(cuff,np.mean(cuff[:-1],axis=0),[(1,0),(.97,-.003),(.91,-.002),(.90,.002),(.96,.008)],.34)
        g.welt(arm(.89),.0016);g.welt(arm(.98),.0008)
        g.welt(arm(0),.0012)
    # Cowl from collar to hood face: panel ring covering the neck.
    angles=np.linspace(0,2*pi,81)
    hood_steps=np.linspace(0,1,28)
    g.grid(lambda a,s:outer_hood(a,s),lambda a,s,p:(a/(2*pi)*4,s*3),angles,hood_steps,flip=True)
    g.grid(lambda a,s:outer_hood(a,s,True),lambda a,s,p:(a/(2*pi)*4,s*3),angles,hood_steps,flip=False)
    g.grid(lambda a,t:outer_hood(a,0)*(1-t)+outer_hood(a,0,True)*t,
           lambda a,t,p:(a/(2*pi)*4,t*.05),angles,[0,1])
    g.welt([outer_hood(a,0) for a in angles],.0020)
    # Back center seam follows the hood shell.
    # Neck collar overlaps the bottom of the raised hood.
    neck_us=us[np.abs(us)<=g.NECK]
    neck=[body(u,1,1) for u in neck_us]+[body(u,1,-1) for u in neck_us[-2::-1]]
    neck_center=np.array([0,.695,0])
    g.trim(neck,neck_center,[(1,0),(1.02,.008),(1.04,.016),(1.01,.021),(.96,.020),(.96,.011)],.58)
    # Kangaroo pouch panel and rounded coverstitch edge.
    pu=np.linspace(-1,1,31);pv=np.linspace(0,1,19)
    g.grid(pocket,uv,pu,pv)
    outline=([pocket(u,0) for u in pu]+[pocket(1,v) for v in pv[1:]]+
             [pocket(u,1) for u in pu[-2::-1]]+[pocket(-1,v) for v in pv[-2::-1]])
    g.welt(outline,.0015)
    g.write_glb(g.ROOT/"dist/assets/district-hoodie.glb","District Hoodie")

if __name__=="__main__":main()
