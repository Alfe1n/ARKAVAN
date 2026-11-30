"""Windows working-set control run with a fresh Chrome profile and no DevTools connection."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading

ROOT=Path(__file__).resolve().parents[1]
DRIVE="""
(async()=>{
  const click=s=>document.querySelector(s).click();
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const post=data=>fetch('/__sample',{method:'POST',body:JSON.stringify(data)});
  const designs=Object.values(garmentRegistry);
  const visual=document.querySelector('#config-visual');
  const waitReady=async()=>{
    const deadline=performance.now()+45000;
    while(visual.dataset.state!=='ready'){
      if(visual.dataset.state==='error'||performance.now()>deadline)throw Error('Viewer '+visual.dataset.state);
      await new Promise(resolve=>setTimeout(resolve,25));
    }
  };
  try {
    const eco=document.querySelector('#studio [data-eco]');
    if(eco.getAttribute('aria-pressed')==='true')eco.click();
    for(let i=0;i<SWITCH_COUNT;i++){
      const design=designs[i%designs.length],id=design.ids[0];
      const action=(i%designs.length)%2===0?'data-live-studio':'data-open-studio';
      click('['+action+'="'+id+'"]');
      await waitReady();
      click('[data-studio-color="'+design.ids.at(-1)+'"]');
      click('[data-studio-size="'+Object.keys(design.chart).at(-1)+'"]');
      click('[data-studio-view="angle"]');
      await frame();
      if((i+1)%5===0){click('[data-studio-mode="photo"]');await frame();window.gc();await frame();}
      if((i+1)%25===0) await post({step:i+1,heap:performance.memory.usedJSHeapSize,canvas:document.querySelectorAll('canvas').length});
    }
    await post({done:true});
  }catch(err){await post({error:String(err)});}
})();
"""

def working_sets(profile_name):
    # Match the unique temporary QA profile, without querying browser APIs or attaching a debugger.
    command = """
    $rows = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*PROFILE_NAME*' }
    $rows | ForEach-Object {
      $kind = if ($_.CommandLine -match '--type=renderer') {'renderer'} elseif ($_.CommandLine -match '--type=gpu-process') {'GPU'} elseif ($_.CommandLine -notmatch '--type=') {'browser'}
      if ($kind) {[PSCustomObject]@{kind=$kind;bytes=[long]$_.WorkingSetSize}}
    } | ConvertTo-Json -Compress
    """.replace("PROFILE_NAME",profile_name)
    output=subprocess.check_output(["powershell","-NoProfile","-Command",command],text=True).strip()
    rows=json.loads(output or "[]")
    sizes={}
    for row in rows if isinstance(rows,list) else [rows]:
        sizes[row["kind"]]=sizes.get(row["kind"],0)+row["bytes"]
    return sizes

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome",default=os.environ.get("CHROME_PATH"))
    parser.add_argument("--switches",type=int,default=250)
    parser.add_argument("--out",type=Path,required=True)
    args=parser.parse_args()
    samples=[]
    done=threading.Event()
    with tempfile.TemporaryDirectory(prefix="arkavan-native-") as folder:
        profile_name=Path(folder).name
        class Handler(SimpleHTTPRequestHandler):
            def log_message(self,*_):
                pass
            def copyfile(self,source,target):
                try:
                    super().copyfile(source,target)
                except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError):
                    pass  # Chromium can cancel a superseded photo request.
            def do_GET(self):
                if self.path not in ["/","/__drive.js"]:
                    return super().do_GET()
                if self.path=="/":
                    body=(ROOT/"dist/index.html").read_text(encoding="utf-8").replace("</head>",'<script defer src="/__drive.js"></script></head>')
                    mime="text/html; charset=utf-8"
                else:
                    body=DRIVE.replace("SWITCH_COUNT",str(args.switches))
                    mime="text/javascript"
                self.send_response(200)
                self.send_header("Content-Type",mime)
                self.end_headers()
                self.wfile.write(body.encode("utf-8"))
            def do_POST(self):
                if self.path!="/__sample":
                    return self.send_error(404)
                sample=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                if "step" in sample:
                    sample["workingSets"]=working_sets(profile_name)
                    print(sample,flush=True)
                samples.append(sample)
                self.send_response(204)
                self.end_headers()
                if "done" in sample or "error" in sample:
                    done.set()
        class Server(ThreadingHTTPServer):
            request_queue_size=100
        server=Server(("127.0.0.1",0),partial(Handler,directory=str(ROOT/"dist")))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        with subprocess.Popen([args.chrome,"--headless=new","--no-first-run","--disable-extensions","--use-angle=swiftshader",
                "--enable-unsafe-swiftshader","--enable-precise-memory-info","--js-flags=--expose-gc",
                "--window-size=1280,900","--user-data-dir="+folder,"http://127.0.0.1:"+str(server.server_port)+"/"],
                stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL) as chrome:
            try:
                if not done.wait(1200):raise TimeoutError("Chrome control run")
                if samples[-1].get("error"):raise RuntimeError(samples[-1]["error"])
                args.out.write_text(json.dumps(samples,indent=2),encoding="utf-8")
            finally:
                chrome.terminate()
                chrome.wait()
                server.shutdown()
                server.server_close()

if __name__=="__main__":
    main()
