"""Isolated Chrome stress runner. Supply --revision 47fd402 for the previous build."""
import argparse
import ctypes
import json
import os
import subprocess
import tempfile
import threading
import zipfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from ctypes import wintypes

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

# Observe Three's own counters without keeping a renderer, scene or mesh alive.
PROBE = """
window.__THREE_DEVTOOLS__=new EventTarget();
let renderers=[],sceneRefs=[],renders=0,peak=0;
__THREE_DEVTOOLS__.addEventListener('observe',({detail:o})=>{
 if(o.isScene)sceneRefs.push(new WeakRef(o));
 if(!o.isWebGLRenderer)return;
 renderers.push(new WeakRef(o));
 const draw=o.render;
 o.render=function(...args){const r=draw.apply(this,args);renders++;return r};
});
window.probe=()=>{
 const live=renderers.map(r=>r.deref()).filter(r=>r&&!r.getContext().isContextLost()&&r.domElement.isConnected);
 const scene=sceneRefs.at(-1)?.deref();
 const buffers=new Set(),images=new Set();
 if(live.length&&scene)scene.traverse(o=>{
   if(!o.isMesh)return;
   for(const a of [...Object.values(o.geometry.attributes),o.geometry.index]){
     const buffer=(a?.array??a?.data?.array)?.buffer;if(buffer)buffers.add(buffer);
   }
   for(const m of [].concat(o.material))for(const t of Object.values(m))if(t?.isTexture&&t.image?.width)images.add(t.image);
 });
 const info=live.at(-1)?.info;
 return {contexts:live.length,geometries:info?.memory.geometries??0,textures:info?.memory.textures??0,
 calls:info?.render.calls??0,triangles:info?.render.triangles??0,renders,peak,
 meshArrayBytes:[...buffers].reduce((n,b)=>n+b.byteLength,0),
 imageRGBABytes:[...images].reduce((n,i)=>n+i.width*i.height*4,0)};
};
setInterval(()=>{peak=Math.max(peak,performance.memory.usedJSHeapSize)},50);
"""

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            # A superseded viewer can abort an HTTP request while the server writes.
            pass

class Server(ThreadingHTTPServer):
    request_queue_size = 100

def size(path):
    return sum(p.stat().st_size for p in path.rglob('*') if p.is_file())

def working_sets(browser_cdp):
    """Windows process working set. Shared pages can appear in multiple processes."""
    if os.name!="nt" or browser_cdp is None:
        return {}
    class MemoryCounters(ctypes.Structure):
        _fields_=[("cb",wintypes.DWORD),("faults",wintypes.DWORD)] + [
            (name,ctypes.c_size_t) for name in ("peak","working","peakPg","pg","peakNp","np","pf","peakPf")]
    kernel=ctypes.WinDLL("kernel32",use_last_error=True)
    kernel.OpenProcess.argtypes=[wintypes.DWORD,wintypes.BOOL,wintypes.DWORD]
    kernel.OpenProcess.restype=wintypes.HANDLE
    kernel.CloseHandle.argtypes=[wintypes.HANDLE]
    read=ctypes.WinDLL("psapi",use_last_error=True).GetProcessMemoryInfo
    read.argtypes=[wintypes.HANDLE,ctypes.POINTER(MemoryCounters),wintypes.DWORD]
    memory={}
    for proc in browser_cdp.send("SystemInfo.getProcessInfo")["processInfo"]:
        kind=proc["type"]
        if kind not in ("renderer","GPU","browser"):continue
        handle=kernel.OpenProcess(0x1000|0x0010,False,proc["id"])
        if handle:
            counters=MemoryCounters();counters.cb=ctypes.sizeof(counters)
            try:
                if read(handle,ctypes.byref(counters),counters.cb):
                    memory[kind]=memory.get(kind,0)+counters.working
            finally:
                kernel.CloseHandle(handle)
    return memory

def heap(cdp):
    data=cdp.send("Runtime.getHeapUsage")
    return {name:data[name] for name in ("usedSize","backingStorageSize") if name in data}

def frame(page):
    page.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")

def run(args,temp):
    if args.revision:
        archive=temp/"source.zip"
        subprocess.run(["git","archive","--format=zip","--output",str(archive),args.revision,"dist"],cwd=ROOT,check=True)
        with zipfile.ZipFile(archive) as z:
            z.extractall(temp)
        dist=temp/"dist"
    else:
        dist=ROOT/"dist"
    server=Server(("127.0.0.1",0),partial(Handler,directory=str(dist)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/"
    profile=temp/"chrome"
    out={"revision":args.revision or "working tree","eco":args.eco,"productionBytes":size(dist),
         "glbBytes":sum(p.stat().st_size for p in dist.rglob('*.glb')),"loads":[],"checkpoints":[]}
    try:
        with sync_playwright() as pw:
            context=pw.chromium.launch_persistent_context(str(profile),executable_path=args.chrome,
                viewport={"width":1280,"height":900},device_scale_factor=1,headless=True,
                args=["--no-first-run","--use-angle=swiftshader","--enable-unsafe-swiftshader","--enable-precise-memory-info"])
            context.add_init_script(PROBE)
            if args.software_only:
                context.add_init_script("""const native=HTMLCanvasElement.prototype.getContext;
                    HTMLCanvasElement.prototype.getContext=function(type,...args){
                      return type.startsWith('webgl')?null:native.call(this,type,...args);
                    }""")
            page=context.pages[0];cdp=context.new_cdp_session(page)
            browser_cdp=context.browser.new_browser_cdp_session() if context.browser else None
            out["browser"]=cdp.send("Browser.getVersion")["product"]
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            requests=[]
            page.on("response",lambda response:requests.append(response.url))
            page.goto(url,wait_until="networkidle");frame(page)
            out["initialBodyBytes"]=page.evaluate("()=>[...performance.getEntriesByType('resource'),...performance.getEntriesByType('navigation')].reduce((s,r)=>s+r.encodedBodySize,0)")
            out["initialGLBRequests"]=sum(u.endswith('.glb') for u in requests)
            page.locator("#config-visual").scroll_into_view_if_needed()
            page.wait_for_timeout(700)
            if args.revision:
                page.wait_for_function("document.querySelector('#config-visual').dataset.state==='ready'")
            out["studioWithoutClick"]=page.evaluate("()=>({viewer:performance.getEntriesByType('resource').some(r=>r.name.includes('tee-viewer')),glbs:performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.glb')).length})")
            if args.eco:
                eco=page.locator(args.eco_selector).first
                if eco.get_attribute("type")=="checkbox":
                    eco.check()
                elif eco.get_attribute("aria-pressed")!="true":
                    eco.click()
            elif not args.revision and args.standard_selector:
                control=page.locator(args.standard_selector).first
                if control.get_attribute("type")=="checkbox":
                    control.uncheck()
                elif control.get_attribute("aria-pressed")=="true":
                    control.click()
            def click(selector):
                page.locator(selector).first.evaluate("el=>el.click()")
            def checkpoint(i,phase):
                cdp.send("HeapProfiler.collectGarbage")
                out["checkpoints"].append({"step":i,"phase":phase,"workingSets":working_sets(browser_cdp),**heap(cdp),**page.evaluate("probe()")})
            if args.software_only:
                click('[data-live-studio="tee-black"]')
                page.wait_for_function("document.querySelector('#config-visual').dataset.state==='ready'")
                click('[data-studio-color="tee-ivory"]')
                click('[data-studio-size="XL"]')
                click('[data-studio-view="angle"]')
                frame(page)
                out["softwareCanvas"]=page.locator("#config-stage canvas").evaluate("""c=>({
                    width:c.width,height:c.height,pixelAndDepthBytes:c.width*c.height*8,
                    twoD:!!c.getContext('2d')})""")
                assert out["softwareCanvas"]["twoD"]
                checkpoint(1,"active")
                click('[data-studio-mode="photo"]')
                frame(page)
                checkpoint(1,"photo")
                assert page.locator("#config-stage canvas").count()==0
                assert not errors,errors
                context.close()
                return out
            rows=page.evaluate("Object.values(garmentRegistry).map(e=>({key:e.key,id:e.ids[0],last:e.ids.at(-1),size:Object.keys(e.chart).at(-1)}))")
            # Scroll to studio and use the same public catalog shortcuts as customers.
            for i in range(args.switches):
                row=rows[i%len(rows)]
                mode="3d" if i%len(rows)%2==0 else "tryon"
                action="live-studio" if mode=="3d" else "open-studio"
                elapsed=page.evaluate("""selector=>new Promise((resolve,reject)=>{
                    const v=document.querySelector('#config-visual'),t=performance.now();
                    const timer=setTimeout(()=>finish(false),45000);
                    function finish(ok){observer.disconnect();clearTimeout(timer);
                      if(ok)resolve(performance.now()-t);else reject(Error('3D readiness '+v.dataset.state))}
                    function check(){if(v.dataset.state==='ready')finish(true);if(v.dataset.state==='error')finish(false)}
                    const observer=new MutationObserver(check);
                    observer.observe(v,{attributes:true,attributeFilter:['data-state']});
                    document.querySelector(selector).click();check();
                })""",f'[data-{action}="{row["id"]}"]')
                click(f'[data-studio-color="{row["last"]}"]')
                click(f'[data-studio-size="{row["size"]}"]')
                click('[data-studio-view="angle"]');frame(page)
                meters=page.evaluate("probe()")
                assert meters["contexts"]==1,(row,meters)
                out["loads"].append({"step":i+1,"key":row["key"],"mode":mode,"loadMs":round(elapsed,1),**meters,**heap(cdp)})
                if i%len(rows)==0:
                    click('[data-studio-camera="rotate"]')
                    sample=page.evaluate("""async()=>{let start=performance.now(),r=probe().renders;
                         await new Promise(done=>setTimeout(done,1500));
                         return (probe().renders-r)*1000/(performance.now()-start)}""")
                    out.setdefault("rotationFPS",[]).append(round(sample,1))
                    click('[data-studio-camera="rotate"]')
                if (i+1)%5==0:
                    checkpoint(i+1,"active")
                    click('[data-studio-mode="photo"]');frame(page)
                    checkpoint(i+1,"photo")
                if (i+1)%10==0:print(f"{i+1}/{args.switches}",flush=True)
            click('[data-live-studio="'+rows[0]["id"]+'"]')
            page.wait_for_function("document.querySelector('#config-visual').dataset.state==='ready'")
            page.evaluate("scrollTo({top:0,behavior:'instant'})")
            page.wait_for_timeout(1000);checkpoint(args.switches,"leaveStudio")
            out["storage"]=page.evaluate("""async()=>({estimate:(await navigator.storage.estimate()).usage,
                cacheStores:await caches.keys(), indexedDB:(await indexedDB.databases()).map(db=>db.name),
                workers:(await navigator.serviceWorker.getRegistrations()).length})""")
            out["errors"]=errors
            assert not errors,errors
            context.close()
            out["chromeHTTPCacheBytes"]=size(profile/"Default"/"Cache")
    finally:
        server.shutdown();server.server_close()
    return out

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--revision");parser.add_argument("--eco",action="store_true")
    parser.add_argument("--eco-selector",default="#studio [data-eco]")
    parser.add_argument("--standard-selector",default="#studio [data-eco]")
    parser.add_argument("--chrome",default=os.getenv("CHROME_PATH"))
    parser.add_argument("--software-only", action="store_true")
    parser.add_argument("--switches",default=75,type=int)
    parser.add_argument("--out",required=True,type=Path)
    args=parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="arkavan-bench-") as folder:
        result=run(args,Path(folder))
        args.out.write_text(json.dumps(result,indent=2),encoding="utf-8")
        print("Wrote",args.out,flush=True)
