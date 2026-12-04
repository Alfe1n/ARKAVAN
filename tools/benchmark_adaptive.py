"""Benchmark the same ARKAVAN interaction on an archived revision, local dist, or public URL."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import statistics
import shutil
import subprocess
import tempfile
import threading
import zipfile
from functools import partial

from playwright.sync_api import sync_playwright
from benchmark_resources import ROOT, Handler, Server, working_sets

# The renderer observers retain only weak references. The sample window is bounded
# so the instrumentation does not itself retain a session's complete render history.
PROBE = r"""
window.__THREE_DEVTOOLS__ = new EventTarget();
(() => {
  const renderers = [], frames = [], tasks = [];
  let draws = 0, lcp = null, layoutShifts = [];
  for (const [type, listener] of [
    ['largest-contentful-paint', entry => { lcp = entry.startTime; }],
    ['layout-shift', entry => { if (!entry.hadRecentInput) layoutShifts.push([entry.startTime, entry.value]); }],
    ['longtask', entry => tasks.push([entry.startTime, entry.duration])]
  ]) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
    new PerformanceObserver(list => list.getEntries().forEach(listener)).observe({type, buffered:true});
  }
  let latest;
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail: renderer}) => {
    if (!renderer.isWebGLRenderer) return;
    renderers.push(new WeakRef(renderer));
    const original = renderer.render;
    renderer.render = function (scene, camera) {
      const started = performance.now();
      const result = original.call(this, scene, camera);
      const ended = performance.now();
      draws++;
      frames.push([started, ended - started]);
      if (frames.length > 360) frames.shift();
      latest = new WeakRef(scene);
      return result;
    };
  });
  window.arkBench = {
    frames,
    drawCount: () => draws,
    counts() {
      const all = renderers.map(ref => ref.deref()).filter(r => r && !r.getContext().isContextLost());
      const attached = all.filter(r => r.domElement.isConnected);
      const last = attached.at(-1), info = last?.info, scene = latest?.deref();
      let models = 0;
      if (last && scene) {
        const names = new Set(Object.values(garmentRegistry).map(r => r.name.replace(/\s/g,'_')));
        names.add('Studio_mannequin');
        scene.traverse(object => {
          if (names.has(object.name)) models++;
        });
      }
      return {draws, liveContexts:all.length, attachedContexts:attached.length, renderersCreated:renderers.length,
        drawCalls:info?.render.calls ?? 0, triangles:info?.render.triangles ?? 0,
        textures:info?.memory.textures ?? 0, geometries:info?.memory.geometries ?? 0,
        modelRoots:models, pixels:last ? last.domElement.width*last.domElement.height : 0,
        glbResponses:performance.getEntriesByType('resource').filter(e => /\.glb(?:\?|$)/.test(e.name)).length};
    },
    landing() {
      const resources = [performance.getEntriesByType('navigation')[0], ...performance.getEntriesByType('resource')];
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
      let sessionStart = -Infinity, previous = -Infinity, cls = 0, currentCls = 0;
      for (const [time, score] of layoutShifts) {
        if (time - previous >= 1000 || time - sessionStart >= 5000) {
          sessionStart = time;
          currentCls = 0;
        }
        currentCls += score;
        cls = Math.max(cls, currentCls);
        previous = time;
      }
      return {lcpMs:lcp, cls, fcpMs:fcp,
        blockingMs:fcp == null ? null : tasks.reduce((sum,[start,duration]) => sum + Math.max(0, duration - Math.max(0,fcp-start) - 50),0),
        byteSize:resources.reduce((sum,entry) => sum + entry.encodedBodySize,0),
        transferBytes:resources.reduce((sum,entry) => sum + entry.transferSize,0),
        requests:resources.length,
        viewerRequests:resources.filter(e => /tee-viewer|\.glb/.test(e.name)).length
      };
    }
  };
})();
"""
WAIT_READY = """
selector => new Promise((resolve,reject) => {
  const visual = document.querySelector('#config-visual');
  const before = arkBench.drawCount();
  const started = performance.now();
  let timer;
  function finish() {
    if (visual.dataset.state === 'error') {
      clearTimeout(timer);
      reject(Error('Viewer error: '+document.querySelector('#config-status').textContent));
    } else if (visual.dataset.state === 'ready' && arkBench.drawCount() > before) {
      clearTimeout(timer);
      resolve(performance.now() - started);
    } else {
      requestAnimationFrame(finish);
    }
  }
  timer = setTimeout(() => reject(Error('Viewer did not finish')), 45000);
  document.querySelector(selector).click();
  finish();
})
"""


def archived_dist(revision, work):
    if not revision:
        return Path(shutil.copytree(ROOT / "dist", work / "dist"))
    archive = work / "dist.zip"
    subprocess.run(["git", "archive", "--format=zip", "--output", str(archive), revision, "dist"],
                   check=True, cwd=ROOT)
    with zipfile.ZipFile(archive) as zipped:
        zipped.extractall(work)
    return work / "dist"


def page_click(page, selector):
    page.locator(selector).first.evaluate("element => element.click()")


def frames(page):
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")


def configure_quality(page, quality):
    if not quality:
        return
    group = page.locator("#studio")
    toggle = group.locator(f'[data-quality="{quality}"]').first
    if toggle.count():
        toggle.click()
    elif quality == "eco":
        legacy = group.locator("[data-eco]").first
        if legacy.get_attribute("aria-pressed") != "true":
            legacy.click()
    else:
        raise RuntimeError(f"Cannot select quality {quality}")


def sample_window(page, milliseconds):
    return page.evaluate("""async ms => {
      const start = performance.now(), before = arkBench.drawCount();
      await new Promise(resolve => setTimeout(resolve,ms));
      const now = performance.now(), entries = arkBench.frames.filter(f => f[0] >= start);
      return {elapsedMs:now-start, draws:arkBench.drawCount()-before,
        frameIntervals:entries.slice(1).map((e,i)=>e[0]-entries[i][0]),
        renderSubmitMs:entries.map(e=>e[1]), counters:arkBench.counts()};
    }""", milliseconds)


def snapshot(page, cdp, browser_cdp):
    cdp.send("HeapProfiler.collectGarbage")
    return {**page.evaluate("arkBench.counts()"), "heap": cdp.send("Runtime.getHeapUsage"),
            "workingSets": working_sets(browser_cdp)}


def ready(page, selector):
    return round(page.evaluate(WAIT_READY, selector), 1)


def perf_session(page):
    page.locator("#config-visual").scroll_into_view_if_needed()
    frames(page)
    assert not page.evaluate("arkBench.counts().glbResponses"), "GLB loaded in Photo view"
    live = ready(page, '[data-studio-mode="3d"]')
    idle = sample_window(page, 1500)
    page_click(page, '[data-studio-camera="rotate"]')
    active = sample_window(page, 4500)
    page_click(page, '[data-studio-camera="rotate"]')
    sample_window(page, 350)
    idle_after_rotation = sample_window(page, 1500)
    tryon = ready(page, '[data-studio-mode="tryon"]')
    tryon_idle = sample_window(page, 1000)
    return {"timeToLiveMs": live, "timeToTryOnMs": tryon, "liveIdle": idle,
            "rotation": active, "idleAfterRotation": idle_after_rotation, "tryonIdle": tryon_idle}


def stress_session(page, cdp, browser_cdp, steps):
    catalog = page.evaluate("""Object.values(garmentRegistry).map(e => ({
      id:e.ids[0], color:e.ids.at(-1), size:Object.keys(e.chart).at(-1)
    }))""")
    loads, checkpoints = [], {}
    before = snapshot(page, cdp, browser_cdp)
    for index in range(steps):
        row = catalog[index % len(catalog)]
        mode = "live-studio" if index % 2 == 0 else "open-studio"
        elapsed = ready(page, f'[data-{mode}="{row["id"]}"]')
        page_click(page, f'[data-studio-color="{row["color"]}"]')
        page_click(page, f'[data-studio-size="{row["size"]}"]')
        page_click(page, '[data-studio-view="angle"]')
        frames(page)
        count = page.evaluate("arkBench.counts()")
        assert count["attachedContexts"] == count["liveContexts"] == 1, (index + 1, count)
        loads.append({"step": index + 1, "mode": mode, "timeMs": elapsed, **count})
        if (index + 1) % 10 == 0 or index + 1 == steps:
            page_click(page, '[data-studio-mode="photo"]')
            frames(page)
            idle = page.evaluate("arkBench.counts()")
            assert idle["attachedContexts"] == 0, idle
            # Forced context loss and its asynchronous event are observed after the next tasks.
        if index + 1 in (50, 100, 200, 250) or index + 1 == steps:
            page.wait_for_timeout(150)
            checkpoint = snapshot(page, cdp, browser_cdp)
            assert checkpoint["liveContexts"] == 0, checkpoint
            checkpoints[str(index + 1)] = checkpoint
            print(f"Stress checkpoint {index + 1}/{steps}", flush=True)
    ready(page, '[data-studio-mode="3d"]')
    page.evaluate("scrollTo({top:0,behavior:'instant'})")
    page.wait_for_function("!document.querySelector('#config-stage canvas')")
    page.wait_for_timeout(150)
    after = snapshot(page, cdp, browser_cdp)
    assert after["liveContexts"] == 0
    return {"before": before, "checkpoints": checkpoints, "afterLeaving": after,
            "medianOpenMs": statistics.median(row["timeMs"] for row in loads), "loads": loads}


def execute(args, platform_url):
    options = {"headless": True, "args": ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]}
    if args.edge:
        options["executable_path"] = args.edge
    else:
        options["channel"] = "msedge"
    mobile = args.profile == "mobile-throttled"
    output = {"revision": args.revision or "current", "url": args.url or "localhost archive / dist",
              "profile": args.profile, "quality": args.quality or "default", "samples": []}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(**options)
        output["browser"] = browser.version
        browser_cdp = browser.new_browser_cdp_session()
        for run in range(args.repeats):
            context = browser.new_context(
                viewport={"width":390 if mobile else 1366,"height":844 if mobile else 768},
                is_mobile=mobile, has_touch=mobile, device_scale_factor=2 if mobile else 1,
                reduced_motion="reduce")
            context.add_init_script(PROBE)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            cdp = context.new_cdp_session(page)
            if mobile:
                cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
                cdp.send("Network.enable")
                cdp.send("Network.emulateNetworkConditions",
                         {"offline": False, "latency": 80, "downloadThroughput": 1_000_000,
                          "uploadThroughput": 200_000, "connectionType": "cellular4g"})
            response = page.goto(platform_url, wait_until="load", timeout=45000)
            assert response.ok, f"HTTP {response.status}"
            page.wait_for_timeout(1800)
            landing = page.evaluate("arkBench.landing()")
            assert landing["viewerRequests"] == 0, landing
            configure_quality(page, args.quality)
            perf = perf_session(page) if not args.stress_only else {}
            output["samples"].append({"landing": landing, **perf})
            if args.switches and run == args.repeats - 1:
                page_click(page, '[data-studio-mode="photo"]')
                output["stress"] = stress_session(page, cdp, browser_cdp, args.switches)
            assert not errors, errors
            print(f"{args.profile} sample {run + 1}/{args.repeats}", flush=True)
            context.close()
        browser.close()
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--revision", help="Archive dist from a Git revision")
    source.add_argument("--url", help="HTTPS base URL for a published build")
    parser.add_argument("--edge", default=os.environ.get("EDGE_PATH"))
    parser.add_argument("--profile", choices=["desktop","mobile-throttled"], default="desktop")
    parser.add_argument("--quality", choices=["auto","eco","high"])
    parser.add_argument("--repeats", type=int, default=3)
    parser.add_argument("--switches", type=int, default=0)
    parser.add_argument("--stress-only", action="store_true")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    if args.repeats < 1 or args.switches < 0 or (args.stress_only and not args.switches):
        parser.error("Provide positive repeats and at least one switch for a stress-only run.")
    with tempfile.TemporaryDirectory(prefix="arkavan-adaptive-") as directory:
        server = None
        url = args.url
        if not url:
            dist = archived_dist(args.revision, Path(directory))
            server = Server(("127.0.0.1",0), partial(Handler,directory=str(dist)))
            threading.Thread(target=server.serve_forever,daemon=True).start()
            url = f"http://127.0.0.1:{server.server_port}/"
        try:
            report = execute(args, url)
            if not args.url:
                report["viewerBundleSha256"] = hashlib.sha256((dist / "tee-viewer.min.js").read_bytes()).hexdigest()
            args.out.write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
        finally:
            if server:
                server.shutdown()
                server.server_close()


if __name__ == "__main__":
    main()
