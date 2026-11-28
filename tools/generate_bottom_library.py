"""Original ARKAVAN bottom patterns. Run from any directory with Python, NumPy and Pillow.
Y up, +Z front, native sample M, metres. Hem and rise correspond to library-bottoms.js.
"""
from io import BytesIO
from math import cos, exp, pi, sin
import numpy as np
from PIL import Image
import generate_tee as glb
from generate_cargo_cap import piping, shell, smooth, trouser, twill_textures

# graded sample lengths and relative ease at hem, ankle, knee, thigh and seat
STYLES = {
    'wide-trousers': ('Form Wide Trousers', 101, [1.42, 1.38, 1.33, 1.16, 1.06]),
    'baggy-denim': ('Archive Baggy Denim', 104, [1.24, 1.34, 1.38, 1.28, 1.12]),
    'jogger': ('Core Jogger', 98, [.64, .88, 1.01, 1.15, 1.02]),
    'chino': ('Studio Chino', 99, [.80, .85, .92, .99, 1.0]),
    'parachute': ('Aero Parachute Pants', 102, [.71, 1.40, 1.51, 1.24, 1.10]),
    'cargo-shorts': ('Terrain Cargo Shorts', 53, [1.24, 1.23, 1.19, 1.13, 1.04]),
    'sweatshorts': ('Core Sweatshorts', 46, [1.10, 1.20, 1.17, 1.11, 1.03])
}
ANGLES = np.linspace(-pi, pi, 37)
T = np.linspace(0, 1, 16)
KNIT = glb.cloth_textures


def ripstop():
    y, x = np.mgrid[:128, :128]
    rib = (x % 16 < 2).astype(float) + (y % 16 < 2).astype(float)
    grain = .18 * np.sin(x * pi / 2) + .13 * np.cos(y * pi / 2)
    surface = rib + grain
    noise = np.random.default_rng(312).normal(0, 1, x.shape)
    tone = np.uint8(np.clip(242 - 4*surface + noise, 0, 255))
    dx, dy = (np.roll(surface, 1, axis)-surface for axis in [1, 0])
    normal = np.stack((.18*dx, .18*dy, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    result = []
    for array in [tone, np.uint8((normal+1)*127.5)]:
        stream = BytesIO()
        Image.fromarray(array).save(stream, format='PNG', optimize=True)
        result.append(stream.getvalue())
    return result


def design(key, length, ease):
    hem = 1.05 - length/100
    elastic = key in ('jogger', 'sweatshorts', 'parachute')
    for hand in [-1, 1]:
        def fabric(a, y, lift=0.):
            p = trouser(hand, a, y, lift)
            level = np.interp(y, [hem, hem+(0.73-hem)*.16,
                                   hem+(0.73-hem)*.56, .73, .90, 1.05],
                              [*ease, 1.0])
            turn = smooth(.69, .84, y)
            axis = np.interp(y,[.055,.46,.72,.84],[.110,.108,.095,.090])*(1-turn)
            puff = max(level-1, 0)
            # Place extra ease predominantly on the outer leg to clear the opposite inseam.
            p[0] = hand*(axis + (hand*p[0]-axis)*level + .082*puff*(1-turn))
            p[2] *= level
            if key in ('parachute','baggy-denim','jogger'):
                amplitude = (.010 if key=='parachute' else .006)
                ripple = amplitude*cos(65*(y-hem)+2.3*sin(a))*exp(-((y-hem-.12)/.15)**2)
                p += [hand*ripple*cos(a), 0, ripple*sin(a)]
            if key=='wide-trousers':
                p[2] += .007 * exp(-((a-1.55-.50*turn)/.125)**2) * (1-turn)
            if key=='sweatshorts':
                p[1] += .025*exp(-(a/.32)**2)*exp(-((y-hem)/.045)**2)
            return p

        def edge(angle, y, radius=.0014, lift=.002):
            piping([fabric(angle(t), y(t), lift) for t in T], radius)

        def ring(y, radius=.00115):
            piping([fabric(a, y, .001) for a in ANGLES], radius)

        def patch(center, half_width, low, high, flap=False, peaked=False):
            def panel(u, v):
                base = low + (.024*abs(u) if peaked else 0.)
                y = base + v*(high-base) - (.009*(1-abs(u)) if flap else 0)
                bulge = .012 if flap else .007 + .004*sin(pi*v)*(1-abs(u))
                return fabric(center+half_width*u, y, bulge)
            us = np.linspace(-1,1,13)
            vs = np.linspace(0,1,7)
            shell(panel, us, vs, flip=hand>0)
            for u in [-1,1]:
                piping([panel(u,v) for v in vs], .00145)
            for v in [0,1]:
                piping([panel(u,v) for u in us], .00145)

        ys = np.unique(np.r_[np.linspace(hem,1.05,34), min(.749,hem+.055), .69,.74,.79,.84,.99,1.015])
        glb.grid(fabric, lambda a,y,p:(a*1.5, y*12), ANGLES, ys, flip=hand>0)
        shell(lambda a,y:fabric(a,y,.0022), ANGLES, [1.012,1.05], flip=hand>0)
        ring(1.014)
        ring(1.048)
        cuff = .051 if key=='jogger' else .034 if key=='chino' else .008
        shell(lambda a,y:fabric(a,y,.0026), ANGLES, [hem,hem+cuff], flip=hand>0)
        ring(hem+.002)
        ring(hem+cuff)
        edge(lambda t:0, lambda t:hem+(1.015-hem)*t, .00115)
        if elastic:
            for y in [1.022,1.033,1.041]:
                ring(y,.001)
            # Two draped drawcord ends exit the eyelets beside the centre front.
            eye = fabric(2.94,1.030,.004)
            piping([eye + [hand*(.013*sin(pi*t)+.009*t),-.097*t,.009*sin(pi*t)+.006*t]
                    for t in T],.0024)
        else:
            for angle in [-2.4,-.5,1.8]:
                shell(lambda u,t:fabric(angle+u,1.008+.042*t,.0048),
                      np.linspace(-.073,.073,5),[0,.5,1],flip=hand>0)
            if hand==1:
                edge(lambda t:pi-.27*sin(t*pi/2),lambda t:.85+.175*t,.0017)
        # Front pocket entrances follow different pattern shapes.
        if key=='baggy-denim':
            edge(lambda t:.25+1.86*t, lambda t:.925+.089*t**2, .002)
            if hand==1:
                patch(.67,.38,.949,.986)
            patch(-1.79,.52,.805,.941,peaked=True)
            edge(lambda t:-pi+pi*t, lambda t:.925+.052*t, .002)
            edge(lambda t:.11, lambda t:hem+.91*t, .00135)
        elif key=='cargo-shorts':
            edge(lambda t:.42+1.35*t,lambda t:.916+.104*t)
            patch(.24,.73,hem+.049,.731,peaked=True)
            patch(.24,.77,.697,.755,flap=True)
            edge(lambda t:.24, lambda t:hem+.077+.091*t,.0024,.014)
        elif key=='parachute':
            edge(lambda t:.55+1.38*t,lambda t:.899+.106*t,.002)
            for y in [.426,.509]:
                edge(lambda t:-pi+2*pi*t, lambda t:y+.035*cos(2*pi*t),.0017)
            ring(hem+.026,.0018)
        else:
            edge(lambda t:.31+1.42*t,lambda t:.887+.123*t,.002)
            if key in ('wide-trousers','chino'):
                edge(lambda t:-2.34+1.02*t,lambda t:.941+.004*t,.0027)
            if key=='wide-trousers':
                for angle in [1.55,1.93]:
                    edge(lambda t:angle+.10*t,lambda t:.812+.203*t,.002)
            if key=='jogger':
                for y in np.linspace(hem+.012,hem+.043,5):
                    ring(y,.0013)
            if key=='sweatshorts' and hand==1:
                patch(-1.7,.45,.830,.945)


if __name__ == '__main__':
    for key, (name, length, ease) in STYLES.items():
        glb.positions.clear()
        glb.texcoords.clear()
        glb.faces.clear()
        glb.cloth_textures = KNIT if key in ('jogger','sweatshorts') else (
            ripstop if key in ('parachute','cargo-shorts') else twill_textures)
        design(key, length, ease)
        glb.write_glb(glb.ROOT/'dist/assets'/(key+'.glb'),name)
