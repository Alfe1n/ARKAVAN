"""Run a development-only layered outfit with production GLBs in Microsoft Edge."""
import argparse
import json
import os
import threading
from base64 import b64decode
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = b"""<!doctype html><meta charset="utf-8"><title>Outfit layer smoke test</title>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js",
"three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<body style="margin:0;background:#dcd9d0"></body>"""

DATA_FILES = ("fit-profile", "library-tops", "library-outer", "library-bottoms", "library")

EXERCISE = """
async () => {
  const three = await import('three');
  const {OutfitLayers} = await import('/src/outfit-layers.js');
  const {loadModel, releaseScene} = await import('/src/model-cache.js');
  const {createMannequin} = await import('/src/mannequin.js');
  const {bindLibraryTop} = await import('/src/top-library-fit.js');
  const {bindOuterwear} = await import('/src/outerwear-fit.js');
  const {bindLowerOrCap} = await import('/src/accessory-bottom-fit.js');

  function check(condition, description) {
    if (!condition) throw new Error(description);
  }

  const renderer = new three.WebGLRenderer({alpha:true, antialias:true});
  const scene = new three.Scene();
  const signal = new AbortController().signal;
  const outfit = new OutfitLayers();
  const camera = new three.PerspectiveCamera(33, 480 / 640, .05, 10);
  const fill = new three.HemisphereLight(0xffffff, 0x77776b, 2);
  const key = new three.DirectionalLight(0xfff5e2, 2);
  key.position.set(2, 3, 4);
  renderer.setSize(480, 640);
  document.body.append(renderer.domElement);
  camera.position.set(.9, 1, 3.3);
  camera.lookAt(0, .9, 0);
  scene.add(fill, key, outfit);

  const body = await createMannequin(signal, false);
  scene.add(body.mesh);

  const binders = {top:bindLibraryTop, bottom:bindLowerOrCap,
    outerwear:bindOuterwear, cap:bindLowerOrCap};
  const use = [
    ['tee', 'M', 0xeae6da],
    ['cargo', 'M', 0x42423e],
    ['jacket', 'L', 0x374152],
    ['cap', 'One Size', 0xb9a383]
  ];
  const garments = [];
  for (const [id, size, tint] of use) {
    const entry = garmentRegistry[id];
    check(entry.chart[size], 'Unknown size '+size+' for '+id);
    const response = await fetch('/dist/assets/'+entry.asset);
    check(response.ok, 'Missing '+entry.asset);
    const model = await loadModel(await response.arrayBuffer(), signal, false);
    model.traverse(mesh => {
      if (mesh.isMesh && mesh.material.color) mesh.material.color.setHex(tint);
    });
    outfit.attachGarment(entry, model);
    garments.push({id, size, model, entry, update:binders[entry.fitType](model, body.mesh, entry)});
  }

  function applyProfile(height, weight) {
    const profile = estimateProfile(height, weight);
    body.update(profile);
    for (const {id, size, model, update} of garments) {
      update(profile, size);
      const bounds = new three.Box3().setFromObject(model);
      check(!bounds.isEmpty() && [...bounds.min, ...bounds.max].every(Number.isFinite),
        id+' has invalid fitted bounds');
    }
  }
  for (const [height,weight] of [[160,53], [191,83], [175,65]]) applyProfile(height, weight);

  const [tee, cargo,, cap] = garments;
  const spare = new three.Group();
  try {
    outfit.attachGarment({...tee.entry, compatibleLayers:[...tee.entry.compatibleLayers, tee.entry.layerSlot]}, spare);
    throw new Error('Duplicate slot incorrectly mounted');
  } catch (error) {
    check(error.message.startsWith('Garment slot is already occupied'), 'Wrong duplicate-slot error');
  }
  try {
    new OutfitLayers().attachGarment(tee.entry, tee.model);
    throw new Error('Garment was reparented without detaching');
  } catch (error) {
    check(error.message.startsWith('Garment is already attached'), 'Wrong duplicate-model error');
  }
  try {
    outfit.attachGarment({layerSlot:'shoes', compatibleLayers:[]}, spare);
    throw new Error('Incompatible garment incorrectly mounted');
  } catch (error) {
    check(error.message.startsWith('Incompatible garment layers'), 'Wrong compatibility error');
  }
  check(outfit.slots.size===4 && outfit.children.length===4, 'Layer count differs from the mounted scene');

  function info() {
    renderer.render(scene, camera);
    return {...renderer.info.memory, ...renderer.info.render};
  }
  const full = info();
  check(full.calls >= 5 && full.geometries >= 5 && full.textures > 0, 'Missing visual resources');

  const detached = outfit.detachGarment(cargo.entry.layerSlot);
  check(detached===cargo.model && detached.parent===null, 'Detach did not transfer cargo ownership');
  check(cap.model.parent===outfit && tee.model.parent===outfit, 'Detach moved another garment');
  outfit.attachGarment(cargo.entry, detached);
  check(outfit.slots.size===4 && outfit.children.length===4, 'Reattach duplicated a layer');
  const canvas = renderer.domElement;
  info();
  const snapshot = canvas.toDataURL('image/png');
  outfit.detachGarment(cargo.entry.layerSlot);
  releaseScene(detached);
  const remaining = info();
  check(remaining.calls < full.calls && remaining.geometries < full.geometries &&
    remaining.textures < full.textures, 'Removed garment did not release its resources');
  check(outfit.slots.size===3 && outfit.children.length===3, 'Other garment slots were lost');
  releaseScene(scene);
  const cleared = info();
  check(cleared.geometries===0 && cleared.textures===0 && cleared.calls===0, 'Scene resources remain');
  renderer.dispose();
  renderer.forceContextLoss();
  canvas.remove();
  return {full, remaining, cleared, sizes:use.map(([id,size])=>[id,size]), snapshot};
}
"""


class FixtureHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = self.path.partition("?")[0]
        if path == "/":
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(FIXTURE)
            return
        if path.startswith("/src/assets/"):
            path = path.replace("/src/assets/", "/dist/assets/", 1)
        allowed_roots = tuple(ROOT / part for part in ("src", "dist/assets", "node_modules/three"))
        candidate = Path(self.translate_path(path)).resolve()
        if not candidate.is_file() or not any(candidate.is_relative_to(root) for root in allowed_roots):
            self.send_error(404)
            return
        self.path = path
        super().do_GET()

    def log_message(self, *_):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--edge", default=os.environ.get("CHROME_PATH"),
                        help="Microsoft Edge executable path")
    parser.add_argument("--screenshot", type=Path)
    args = parser.parse_args()
    if not args.edge:
        parser.error("Use --edge with the Microsoft Edge executable path.")

    with ThreadingHTTPServer(("127.0.0.1", 0), partial(FixtureHandler, directory=ROOT)) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=args.edge, args=[
                    "--use-angle=swiftshader", "--enable-unsafe-swiftshader"
                ])
                page = browser.new_page()
                page.goto(f"http://127.0.0.1:{server.server_port}/")
                for name in DATA_FILES:
                    page.add_script_tag(path=ROOT / "dist" / f"{name}.js")
                app = (ROOT / "dist" / "app.js").read_text(encoding="utf-8")
                # Reuse the same product seed and chart augmentation as check-sizing.cjs.
                page.add_script_tag(content=app.split("const categories=", 1)[0])
                result = page.evaluate(EXERCISE)
                snapshot = result.pop("snapshot")
                if args.screenshot:
                    args.screenshot.write_bytes(b64decode(snapshot.split(",", 1)[1]))
                print(json.dumps(result, indent=2))
                browser.close()
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    main()
