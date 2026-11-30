"""Resize one embedded cloth map on stdin. Output an optimized PNG to stdout."""
import io
import sys
import numpy as np
from PIL import Image

image = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB")
image.thumbnail((128, 128), Image.Resampling.LANCZOS)
if "--normal" in sys.argv:
    vector = np.asarray(image, dtype=np.float32) / 127.5 - 1
    vector /= np.maximum(np.linalg.norm(vector, axis=2, keepdims=True), 1e-6)
    image = Image.fromarray(np.clip(np.rint(127.5 * (vector + 1)), 0, 255).astype("uint8"))
image.save(sys.stdout.buffer, format="PNG", optimize=True)
