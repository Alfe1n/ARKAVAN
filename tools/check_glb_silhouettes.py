"""Compare rest-pose outlines at 256 px for four orbit angles, same physical bounds.
Usage: python tools/check_glb_silhouettes.py path/to/uncompressed-originals dist/assets
Requires NumPy, Pillow, Node.js and the project's npm dependencies.
"""
import json
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]

def read_meshes(path):
    data = path.read_bytes()
    length = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20 + length])
    def array(index):
        a = doc["accessors"][index]
        view = doc["bufferViews"][a["bufferView"]]
        dtype = {5126: "<f4", 5123: "<u2", 5125: "<u4"}[a["componentType"]]
        dimensions = {"VEC3": 3, "SCALAR": 1}[a["type"]]
        start = 28 + length + view.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(data, dtype=dtype, count=a["count"] * dimensions,
                             offset=start).reshape(-1, dimensions)
    return [(array(p["attributes"]["POSITION"]), array(p["indices"]).reshape(-1, 3))
            for mesh in doc["meshes"] for p in mesh["primitives"]]

def outline(parts, bounds, angle):
    # Match front, side and angled product cameras with a slight elevation.
    c, s = np.cos(angle), np.sin(angle)
    center, scale = bounds
    image = Image.new("1", (256, 256))
    draw = ImageDraw.Draw(image)
    for positions, triangles in parts:
        x, y, z = (positions-center).T
        px = (x*c + z*s) * scale + 128
        py = -(y*.995 + (x*s-z*c)*.10) * scale + 128
        xy = np.rint(np.column_stack((px, py))).astype(np.int32)
        for points in xy[triangles].reshape(-1, 6).tolist():
            draw.polygon(points, fill=1)
    return np.asarray(image)

def main():
    original, optimized = (Path(v).resolve() for v in sys.argv[1:3])
    unpack = """
      import fs from 'node:fs'; import path from 'node:path';
      import { decodeMeshViews } from './src/mesh-codec.js';
      const [input,output]=process.argv.slice(1);
      for(const file of fs.readdirSync(input).filter(n=>n.endsWith('.glb'))) {
        const b=fs.readFileSync(path.join(input,file));
        const data=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
        fs.writeFileSync(path.join(output,file),Buffer.from(await decodeMeshViews(data,new AbortController().signal)));
      }
    """
    with TemporaryDirectory() as tmp:
        subprocess.run(["node","--input-type=module","-e",
                        unpack,str(optimized),tmp],cwd=ROOT,check=True)
        for source in sorted(original.glob("*.glb")):
            a = read_meshes(source)
            b = read_meshes(Path(tmp) / source.name)
            points = np.concatenate([v[0] for v in a])
            lo, hi = points.min(axis=0), points.max(axis=0)
            scale = 216/max(np.linalg.norm((hi-lo)[[0,2]]),hi[1]-lo[1])
            bounds = ((lo+hi)*.5,scale)
            scores = []
            for angle in np.deg2rad([0,45,90,180]):
                before,after = outline(a,bounds,angle),outline(b,bounds,angle)
                scores.append(np.count_nonzero(before&after)/np.count_nonzero(before|after))
            print(source.name,*(f"{score:.5f}" for score in scores))
            if min(scores)<.98:
                raise AssertionError(f"Silhouette regression in {source.name}")

if __name__ == "__main__":
    main()
