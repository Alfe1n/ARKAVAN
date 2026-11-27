"""Generate the original 175 cm neutral ARKAVAN mannequin (metres, Y up, +Z front).
Requires numpy, scipy, scikit-image and fast-simplification. The mesh is the
zero surface of smoothly joined elliptical anatomical sections.
"""
import json
import struct
from pathlib import Path

import fast_simplification
import numpy as np
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes

ROOT = Path(__file__).resolve().parents[1]
STEP = .004
origin = np.array([-.42, -.008, -.17])
x, y, z = np.ogrid[-.42:.424:STEP, -.008:1.772:STEP, -.17:.226:STEP]
field = np.full((x.size, y.size, z.size), .5, dtype=np.float32)


def union(distance, blend):
    h = np.maximum(blend - np.abs(field - distance), 0)
    field[:] = np.minimum(field, distance) - h*h/(4*blend)


def sections(rows, bilateral=False, blend=.022):
    """Rows specify y, lateral centre, sagittal centre, and ellipse radii."""
    points = np.array(rows)
    yy = np.clip(y, points[0, 0], points[-1, 0])
    cx, cz, rx, rz = [PchipInterpolator(points[:, 0], values)(yy)
                      for values in points[:, 1:].T]
    xx = np.abs(x) if bilateral else x
    radial = (np.hypot((xx-cx)/rx, (z-cz)/rz) - 1) * np.minimum(rx, rz)
    caps = np.maximum(points[0, 0] - y, y - points[-1, 0])
    union(np.maximum(radial, caps), blend)


def build():
    # Pelvis, lumbar hollow, rib cage and gently inclined clavicle line.
    sections([
        (.78,0,-.018,.024,.035),(.815,0,-.015,.106,.089),
        (.865,0,-.019,.16,.114),(.91,0,-.012,.171,.124),
        (1.00,0,.001,.153,.111),(1.045,0,.005,.146,.104),
        (1.12,0,.004,.149,.108),(1.22,0,.003,.169,.12),
        (1.28,0,.004,.174,.119),(1.34,0,-.004,.17,.109),
        (1.40,0,-.01,.173,.087),(1.428,0,-.01,.17,.068),
        (1.449,0,-.012,.142,.058),(1.477,0,-.01,.077,.05),
        (1.485,0,-.01,.025,.025)])
    # Neck, mandible, cheek plane, brow, crown. Facial features are intentionally spare.
    sections([(1.426,0,-.013,.063,.06),(1.49,0,-.008,.052,.053),
              (1.54,0,-.003,.049,.052),(1.58,0,0,.054,.056)])
    sections([(1.526,0,.038,.012,.026),(1.54,0,.021,.043,.063),
              (1.57,0,.006,.061,.085),(1.61,0,-.001,.073,.090),
              (1.647,0,-.005,.074,.089),(1.679,0,-.009,.073,.087),
              (1.707,0,-.012,.068,.081),(1.728,0,-.014,.053,.066),
              (1.745,0,-.015,.027,.035),(1.75,0,-.015,.004,.006)],blend=.01)
    sections([(1.598,0,.081,.007,.004),(1.606,0,.086,.013,.015),
              (1.615,0,.087,.011,.019),(1.642,0,.079,.009,.009),
              (1.652,0,.076,.006,.006)],blend=.008)
    sections([(1.587,.07,-.005,.005,.008),(1.60,.073,-.006,.01,.014),
              (1.626,.073,-.013,.011,.017),(1.642,.071,-.014,.006,.012)],
             True,.006)
    # Adductors join the pelvis, tapering at the knee, gastrocnemius and ankle.
    sections([(.05,.105,-.013,.035,.045),(.095,.105,-.015,.033,.038),
              (.15,.104,-.019,.034,.039),(.24,.101,-.028,.05,.061),
              (.326,.100,-.028,.062,.072),(.39,.10,-.004,.054,.059),
              (.46,.099,.014,.052,.058),(.49,.1,.014,.056,.060),
              (.55,.098,.004,.063,.069),(.65,.095,-.003,.076,.09),
              (.75,.09,-.009,.086,.103),(.826,.085,-.014,.088,.107),
              (.9,.079,-.02,.077,.092),(.946,.075,-.025,.042,.053)],True,.023)
    sections([(.002,.108,.053,.041,.114),(.014,.109,.055,.045,.125),
              (.029,.11,.056,.046,.123),(.043,.109,.04,.045,.108),
              (.06,.108,.012,.041,.08),(.083,.106,-.006,.035,.053),
              (.1,.105,-.012,.03,.039)],True,.01)
    # A-pose deltoid, biceps, elbow, radius and wrist.
    sections([(.883,.348,.026,.027,.025),(.91,.345,.025,.028,.029),
              (.957,.334,.021,.033,.034),(1.036,.318,.012,.045,.046),
              (1.10,.30,.007,.047,.047),(1.145,.285,.004,.040,.043),
              (1.21,.264,.002,.046,.051),(1.292,.235,.001,.054,.058),
              (1.35,.216,-.003,.057,.064),(1.398,.199,-.005,.056,.066),
              (1.429,.186,-.005,.043,.053),(1.448,.179,-.006,.019,.029)],
             True,.026)
    # Palms hang beside thighs, narrow on frontal view. Fingers follow the palm plane.
    sections([(.80,.366,.036,.014,.036),(.823,.363,.035,.02,.041),
              (.853,.357,.03,.023,.044),(.878,.35,.026,.025,.035),
              (.907,.346,.025,.025,.029)],True,.009)
    for dz, length, spread in [(-.028,.062,.003),(-.01,.077,.005),
                               (.009,.081,.004),(.027,.071,0)]:
        sections([(.813-length,.364+spread,.041+dz,.005,.005),
                  (.823-length,.364+spread,.041+dz,.008,.008),
                  (.79,.368,.039+dz,.01,.009),(.818,.365,.034+dz,.011,.011)],
                 True,.0035)
    sections([(.794,.346,.083,.005,.005),(.81,.346,.082,.009,.01),
              (.834,.348,.073,.013,.014),(.862,.349,.055,.015,.017),
              (.878,.349,.045,.011,.016)],True,.005)


def export():
    positions, faces, _, _ = marching_cubes(field, 0, spacing=(STEP,)*3,
                                           allow_degenerate=False)
    positions, faces = fast_simplification.simplify(positions + origin, faces,
                                                      target_count=11900, agg=6)
    faces = faces.astype('<u2')
    v = positions[faces]
    if np.einsum('ij,ij->i', v[:, 0],np.cross(v[:, 1],v[:, 2])).sum() < 0:
        faces = faces[:, ::-1].copy()
    positions[:, 1] -= positions[:, 1].min()
    positions[:, 1] *= 1.75/positions[:, 1].max()
    p = positions.astype('<f4')
    v = p[faces]
    area = np.cross(v[:, 1]-v[:, 0],v[:, 2]-v[:, 0])
    normals = np.zeros_like(p)
    for col in faces.T:
        np.add.at(normals,col,area)
    lengths = np.linalg.norm(normals,axis=1)
    normals[lengths == 0] = [0,1,0]
    normals /= np.linalg.norm(normals,axis=1)[:,None]
    binary = bytearray()
    views, attrs = [], []
    for arr, kind, gl_type in [(p,'VEC3',5126),(normals,'VEC3',5126),(faces.ravel(),'SCALAR',5123)]:
        data = arr.tobytes()
        views.append(dict(buffer=0,byteOffset=len(binary),byteLength=len(data)))
        attrs.append(dict(bufferView=len(views)-1,componentType=gl_type,count=len(arr),type=kind))
        binary.extend(data)
        binary.extend(b'\0'*((-len(binary))%4))
    attrs[0].update(min=p.min(axis=0).tolist(),max=p.max(axis=0).tolist())
    model=dict(asset=dict(version='2.0',generator='ARKAVAN anatomical surface'),
               scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name='Studio mannequin')],
               meshes=[dict(primitives=[dict(indices=2,attributes=dict(POSITION=0,NORMAL=1),material=0)])],
               materials=[dict(name='Studio graphite',pbrMetallicRoughness=dict(
                   baseColorFactor=[.26,.26,.25,1],metallicFactor=0,roughnessFactor=.83))],
               buffers=[dict(byteLength=len(binary))],bufferViews=views,accessors=attrs)
    doc=json.dumps(model,separators=(',',':')).encode()
    doc+=b' '*((-len(doc))%4)
    path=ROOT/'dist/assets/studio-mannequin.glb'
    path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(doc)+len(binary))+
                    struct.pack('<I4s',len(doc),b'JSON')+doc+
                    struct.pack('<I4s',len(binary),b'BIN\0')+binary)
    print(f'{len(p)} vertices; {len(faces)} triangles; {path.stat().st_size} bytes')


if __name__ == '__main__':
    build()
    export()
