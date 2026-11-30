"""Build studio catalog WebPs from the 24 supplied photographs in Fashion.zip.

Usage: python tools/generate_catalog_photos.py PATH/TO/Fashion.zip
Requires Python, NumPy, SciPy, Pillow and Node.js. Input never leaves this machine.
Color names and RGB values come directly from the storefront's design registry.
"""
from io import BytesIO
import argparse
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from generate_top_library import archive_print

ROOT = Path(__file__).resolve().parents[1]
# Stable source filename prefixes avoid relying on a ZIP's ordering.
PHOTOS = {
    "tee":"C4Mn", "boxy":"CT5u", "graphic":"Qqo4", "longsleeve":"yK6W",
    "utility-shirt":"BoDV", "polo":"wCcH", "tank":"VsYZ", "henley":"p2jL",
    "hoodie":"OYeu", "zip-hoodie":"W7EZ", "bomber":"oDVG", "jacket":"ubMF",
    "denim-jacket":"NdN9", "windbreaker":"JRNJ", "cardigan":"NbL1", "vest":"4B8x",
    "cargo":"3xxp", "wide-trousers":"lYCJ", "baggy-denim":"TYRg", "jogger":"5QXC",
    "chino":"xaEy", "parachute":"YKLB", "cargo-shorts":"Fw4W", "sweatshorts":"W_T3",
}
LUMA = np.array([.2126,.7152,.0722],dtype=np.float32)
FRAME = (640,800)


def load_registry():
    script = r"""
const fs=require('node:fs'),vm=require('node:vm');
const files=['library-tops','library-outer','library-bottoms','library'];
const code=files.map(name=>fs.readFileSync('dist/'+name+'.js','utf8')).join('\n');
const data=vm.runInNewContext(code+'\n({palette,colors:{...legacyColors,...Object.fromEntries([...libraryTops,...libraryOuter,...libraryBottoms].map(item=>[item.key,item.colors]))}})');
process.stdout.write(JSON.stringify(data));
"""
    return json.loads(subprocess.check_output(["node","-e",script],cwd=ROOT))


def garment_mask(rgb,key):
    # The supplied flat lays have near-neutral light backdrops. Two pale products
    # need chromatic masks to separate the fabric from gray studio shadows.
    if key=="tee":
        score = rgb[:,:,2]-rgb[:,:,0]
        selected = score>2.3
    elif key=="cardigan":
        warmth = rgb[:,:,0]-rgb[:,:,2]
        coarse = ndimage.gaussian_filter(warmth,3.8)>3.7
        selected = ndimage.gaussian_filter(coarse.astype(np.float32),6.2)>.52
    else:
        corners = [rgb[y,x] for y in [2,-3] for x in [2,-3]]
        base = np.median(corners,axis=0)
        delta = np.max(np.abs(rgb-base),axis=2)
        threshold =  {"polo":13,"sweatshorts":13,"chino":16}.get(key,39)
        selected = delta > threshold
    # Retain the garment's connected component. Preserve genuine negative space
    # between legs and under arms while closing isolated holes at hardware.
    selected = ndimage.binary_closing(selected,iterations=2)
    labels,n = ndimage.label(selected)
    sums = np.bincount(labels.ravel())
    sums[0] = 0
    if not n:
        raise ValueError("Cannot find garment in "+key)
    selected = labels==sums.argmax()
    inverse,count = ndimage.label(~selected)
    sizes = np.bincount(inverse.ravel())
    if count:
        selected |= (inverse>0)&(sizes[inverse]<selected.size*.0012)
    return ndimage.gaussian_filter(selected.astype(np.float32),.65)


def archive_photo(rgb):
    # Remove just the old screen ink inside the original print and reuse the
    # studio shot's adjacent knit as a local fabric sample. Project the same
    # normalized stencil curves used by the authored 3D garment.
    result = rgb.copy()
    h,w = rgb.shape[:2]
    a,b,c,d = [int(n*v) for n,v in [(w,.335),(w,.662),(h,.272),(h,.837)]]
    panel = rgb[c:d,a:b]
    luma = panel @ LUMA
    yy,xx = np.indices(luma.shape)
    side = rgb[c:d,int(w*.302):int(w*.329)]
    yarn = side[yy,(xx+yy//4)%side.shape[1]]
    ink = np.clip((luma-56)/13,0,1)[:,:,None]
    result[c:d,a:b] = panel*(1-ink)+yarn*ink
    stencil = Image.new("L",(w,h))
    draw = ImageDraw.Draw(stencil)
    def project(point):
        u,t = point
        return ((.508+.221*u)*w,(.872-.668*t)*h)
    for start,end,width in archive_print():
        draw.line([project(start),project(end)],fill=255,width=max(1,round(w*.221*width)))
    return result,np.array(stencil,dtype=np.float32)[:,:,None]/255


def frame(source,alpha):
    y,x = np.where(alpha>.5)
    cx,cy = (x.min()+x.max())/2,(y.min()+y.max())/2
    scale = min(FRAME[0]*.88/(np.ptp(x)+1),FRAME[1]*.84/(np.ptp(y)+1))
    w,h = (round(n/scale) for n in FRAME)
    left,top = round(cx-w/2),round(cy-h/2)
    # Extend the background tone along each source edge into the missing margins.
    padding = ((max(0,-top),max(0,top+h-source.shape[0])),
               (max(0,-left),max(0,left+w-source.shape[1])))
    canvas = np.pad(source,padding+((0,0),),mode="edge")
    # Edge-to-edge originals occasionally cut the side of a garment. Continue
    # only the surrounding paper into the frame, avoiding stretched garment pixels.
    outer = np.pad(np.zeros(alpha.shape,dtype=bool),padding,constant_values=True)
    extrapolated_garment = np.pad(alpha,padding,mode="edge")>.13
    if np.any(outer & extrapolated_garment):
        corners = np.array([source[y,x] for y in [0,-1] for x in [0,-1]])
        canvas[outer & extrapolated_garment] = np.median(corners,axis=0)
    px,py = max(left,0),max(top,0)
    return Image.fromarray(canvas[py:py+h,px:px+w]).resize(FRAME,Image.Resampling.LANCZOS)


def produce(key,image,colors,palette,out):
    image.thumbnail((900,1000),Image.Resampling.LANCZOS)
    rgb = np.asarray(image,dtype=np.float32)
    alpha = garment_mask(rgb,key)
    if not (.025<alpha.mean()<.91):
        raise ValueError(f"Invalid foreground area for {key}: {alpha.mean():.3f}")
    overlay = None
    if key=="graphic":
        rgb,overlay = archive_photo(rgb)
    cloth = rgb @ LUMA
    median = np.median(cloth[alpha>.92])
    # Recover source luminance variation, retaining weave, wash and drape.
    reflectance = np.maximum((cloth+8)/(median+8),.001)
    for color in colors:
        tone = np.array(list(bytes.fromhex(palette[color][1:])),dtype=np.float32)
        # Keep highlight detail on pale colourways through a soft shoulder.
        # Preserve shadow detail when shifting between pale and dark cloth.
        exponent = .85*np.clip((median/max(tone@LUMA,1))**.48,.55,2.65)
        relative = (reflectance**exponent-1)[:,:,None]
        darker = tone*(1+relative)
        lighter = tone+(255-tone)*(1-np.exp(-np.maximum(relative,0)*np.maximum(tone,50)/(285-tone)))
        dressed = np.where(relative<0,darker,lighter)
        if overlay is not None:
            dressed = dressed*(1-overlay)+np.array([210,208,180])*overlay
        composite = np.uint8(np.clip(rgb*(1-alpha[:,:,None])+dressed*alpha[:,:,None],0,255))
        framed = frame(composite,alpha)
        slug = color.lower().replace(" ","-")
        framed.save(out/f"{key}-{slug}.webp",quality=84,method=6)


def build_thumb(key, photo, assets):
    target=assets/"thumbs"
    target.mkdir(exist_ok=True)
    with Image.open(photo) as thumb:
        thumb.thumbnail((80,100),Image.Resampling.LANCZOS)
        thumb.save(target/(key+".webp"),quality=76,method=6)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive",type=Path)
    parser.add_argument("keys",nargs="*",help="Only rebuild selected design keys")
    args = parser.parse_args()
    out = ROOT/"dist"/"assets"/"catalog"
    out.mkdir(parents=True,exist_ok=True)
    build_thumb("cap",out.parent/"cap-sand.webp",out.parent)
    registry = load_registry()
    with ZipFile(args.archive) as archive:
        for key in args.keys or PHOTOS:
            matching = [name for name in archive.namelist() if Path(name).name.startswith(PHOTOS[key])]
            if len(matching)!=1:
                raise ValueError(f"Expected one source image for {key}, found {len(matching)}")
            with archive.open(matching[0]) as input_file:
                image = Image.open(BytesIO(input_file.read())).convert("RGB")
            colors = registry["colors"][key]
            produce(key,image,colors,registry["palette"],out)
            first=colors[0].lower().replace(" ","-")
            build_thumb(key,out/f"{key}-{first}.webp",out.parent)
            print(key,":",", ".join(colors),flush=True)


if __name__=="__main__":
    main()
