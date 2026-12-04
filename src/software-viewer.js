import { viewerDiagnostics } from './viewer-diagnostics.js';
import { gradeRatios } from './outfit-layers.js';
// Geometry-based Canvas2D fallback. It renders the actual GLB mesh with a CPU
// depth buffer when the device cannot create WebGL2, not a sprite turntable.
const clamp = (n, min, max) => Math.max(min, Math.min(max,n));
const RAD = Math.PI / 180;
function readMesh(data) {
  const view = new DataView(data);
  if (view.getUint32(0,true) !== 0x46546c67) throw Error('Invalid GLB');
  const jsonLen = view.getUint32(12,true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,jsonLen)));
  const bin = 20+jsonLen+8;

  function accessor(index) {
    const a=gltf.accessors[index], v=gltf.bufferViews[a.bufferView];
    const offset = bin+(v.byteOffset||0)+(a.byteOffset||0);
    const count = a.count*(a.type==='VEC3'?3:1);
    if(a.componentType===5126)return new Float32Array(data,offset,count);
    if(a.componentType===5123)return new Uint16Array(data,offset,count);
    if(a.componentType===5125)return new Uint32Array(data,offset,count);
    throw Error('Unsupported mesh');
  }
  const parts=gltf.meshes[0].primitives.map(p=>({
    pos:accessor(p.attributes.POSITION), normal:accessor(p.attributes.NORMAL),
    indices:accessor(p.indices), material:p.material ?? 0,
    bounds:gltf.accessors[p.attributes.POSITION]
  }));
  const lower=[0,1,2].map(axis=>Math.min(...parts.map(p=>p.bounds.min[axis])));
  const upper=[0,1,2].map(axis=>Math.max(...parts.map(p=>p.bounds.max[axis])));
  const center=lower.map((value,axis)=>(value+upper[axis])/2);
  const scale=2/(upper[1]-lower[1]);
  const position=new Float32Array(parts.reduce((n,p)=>n+p.pos.length,0));
  const normal=new Float32Array(position.length);
  const indices=new Uint32Array(parts.reduce((n,p)=>n+p.indices.length,0));
  const materials=new Uint8Array(indices.length/3);
  const colors=gltf.materials.map(m=>m.name==='Cotton'?null:(m.pbrMetallicRoughness?.baseColorFactor ?? [1,1,1]).slice(0,3).map(v=>Math.round(255*Math.pow(v,1/2.2))));
  let offset=0,triangleIndex=0;
  for (const part of parts) {
    for(let i=0;i<part.pos.length;i++) position[offset+i]=(part.pos[i]-center[i%3])*scale;
    normal.set(part.normal,offset);
    for(let i=0;i<part.indices.length;i++) indices[triangleIndex+i]=part.indices[i]+offset/3;
    materials.fill(part.material,triangleIndex/3,(triangleIndex+part.indices.length)/3);
    offset+=part.pos.length;triangleIndex+=part.indices.length;
  }
  return {position,normal,indices,materials,colors,width:(upper[0]-lower[0])*scale,depth:(upper[2]-lower[2])*scale};
}
export function mountSoftwareGarment(host, data, {signal,hex,autoRotate=false,entry,quality='auto'}) {
  signal.throwIfAborted();
  const eco=quality!=='high';
  const mesh=readMesh(data);
  const canvas=document.createElement('canvas');
  canvas.tabIndex=0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label','Model pakaian 3D. Gunakan tombol panah untuk memutar, plus dan minus untuk zoom.');
  canvas.style.touchAction='pan-y';
  const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)throw Error('Canvas unavailable');
  host.append(canvas);
  const {position,normal,indices}=mesh, count=position.length/3;
  const xs=new Float32Array(count),ys=new Float32Array(count),zs=new Float32Array(count),shades=new Float32Array(count),reverseShade=new Float32Array(count);
  let width=1,height=1,image,depthBuffer,fit=4,distance=4,yaw=0,pitch=.07;
  let color=[65,65,62],frame=0,last=0,disposed=false,visible=true,rotate=autoRotate&&quality!=='eco'&&!matchMedia('(prefers-reduced-motion: reduce)').matches,drag=new Map(),pinch=0;
  const diagnostics=viewerDiagnostics(host,quality,()=>({
    quality:'Canvas2D',width,height,dpr:width/Math.max(host.clientWidth,1),
    calls:0,triangles:indices.length/3,geometries:1,textures:0,models:1,renderers:0,cacheBytes:0,
    estimatedBytes:position.byteLength+normal.byteLength+indices.byteLength+5*xs.byteLength+
      (image?.data.byteLength ?? 0)+(depthBuffer?.byteLength ?? 0)
  }));
  let grading=[1,1,1];
  function updateFit(_,size){grading=gradeRatios(entry,size);invalidate()}
  function setColor(value){
    const rgb=parseInt(value.replace('#',''),16);
    color=[rgb>>16&255,rgb>>8&255,rgb&255];invalidate();
  }
  let dirty=true;
  function schedule(){if(!frame&&!disposed&&visible&&!document.hidden)frame=requestAnimationFrame(render)}
  function invalidate(){dirty=true;schedule()}
  function syncVisibility(){if(!visible||document.hidden){cancelAnimationFrame(frame);frame=last=0}else invalidate()}
  function render(now){
    frame=0;
    if(disposed||!visible||document.hidden){last=0;return}
    if(rotate&&last&&now-last<31&&!dirty){schedule();return}
    dirty=false;
    if(rotate&&last)yaw+=Math.min(.05,(now-last)/1000)*.48;
    last=now;
    const cosY=Math.cos(yaw),sinY=Math.sin(yaw),cosP=Math.cos(pitch),sinP=Math.sin(pitch);
    const vx=sinY*cosP,vy=sinP,vz=cosY*cosP;
    const upx=-sinY*sinP,upy=cosP,upz=-cosY*sinP;
    const focal=height/(2*Math.tan(16*RAD)), cx=width/2,cy=height/2;
    const pixels=image.data;pixels.fill(0);depthBuffer.fill(0);
    for(let i=0,j=0;i<count;i++,j+=3){
      const x=position[j]*grading[0],y=position[j+1]*grading[1],z=position[j+2]*grading[2];
      const dep=Math.max(.03,distance-(vx*x+vy*y+vz*z)), inv=1/dep;
      xs[i]=cx+focal*(cosY*x-sinY*z)*inv;
      ys[i]=cy-focal*(upx*x+upy*y+upz*z)*inv;
      zs[i]=inv;
      const nx=normal[j],ny=normal[j+1],nz=normal[j+2];
      const key=-.48*nx+.75*ny+.46*nz, fill=.60*nx+.40*ny-.60*nz;
      const hemi=.10*(ny+1);
      shades[i]=.61+hemi+Math.max(0,key)*.58+Math.max(0,fill)*.26;
      reverseShade[i]=.61+.10*(1-ny)+Math.max(0,-key)*.58+Math.max(0,-fill)*.26;
    }
    // Rasterize with inverse depth interpolation and Gouraud shading. The depth
    // test resolves occluded surfaces even inside the sleeves and hoodie.
    for(let k=0;k<indices.length;k+=3){
      const tint=mesh.colors[mesh.materials[k/3]] ?? color;
      const ia=indices[k],ib=indices[k+1],ic=indices[k+2];
      const ax=xs[ia],ay=ys[ia],bx=xs[ib],by=ys[ib],cx=xs[ic],cy=ys[ic];
      const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(den)<.00001)continue;
      const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)));
      const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));
      if(x0>x1||y0>y1)continue;
      const shader=den<0?shades:reverseShade;
      const va=shader[ia],vb=shader[ib],vc=shader[ic],za=zs[ia],zb=zs[ib],zc=zs[ic],invDen=1/den;
      for(let py=y0;py<=y1;py++){
        const yy=py+.5;
        for(let px=x0;px<=x1;px++){
          const xx=px+.5;
          const a=((by-cy)*(xx-cx)+(cx-bx)*(yy-cy))*invDen;
          const b=((cy-ay)*(xx-cx)+(ax-cx)*(yy-cy))*invDen;
          const c=1-a-b;
          if(a<0||b<0||c<0)continue;
          const invZ=a*za+b*zb+c*zc, index=py*width+px;
          if(invZ<=depthBuffer[index])continue;
          depthBuffer[index]=invZ;
          const light=Math.min(1.08,a*va+b*vb+c*vc);
          const grain=(((px*73856093^py*19349663)>>>0)&7)-3;
          const n=index*4;
          pixels[n]=clamp(tint[0]*light+grain,0,255);
          pixels[n+1]=clamp(tint[1]*light+grain,0,255);
          pixels[n+2]=clamp(tint[2]*light+grain,0,255);
          pixels[n+3]=255;
        }
      }
    }
    ctx.putImageData(image,0,0);
    // A subtle elliptical studio contact shadow behind the transparent model.
    ctx.save();ctx.globalCompositeOperation='destination-over';
    ctx.translate(width*.5,height*.858);ctx.scale(1,.18);
    const r=width*.26, shadow=ctx.createRadialGradient(0,0,0,0,0,r);
    shadow.addColorStop(0,'rgba(22,26,19,.15)');shadow.addColorStop(1,'rgba(22,26,19,0)');
    ctx.fillStyle=shadow;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore();
    diagnostics?.frame(now);
    if(rotate)schedule();
  }
  function resize(){
    const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
    const zoomRatio=distance/fit, scale=Math.min(1,(eco?320:480)/Math.max(w,h));
    width=Math.max(1,Math.round(w*scale));height=Math.max(1,Math.round(h*scale));
    if (image && canvas.width===width && canvas.height===height) return;
    canvas.width=width;canvas.height=height;
    image=ctx.createImageData(width,height);depthBuffer=new Float32Array(width*height);
    fit=1.16*Math.max(1,mesh.width/(2*w/h))/Math.tan(16*RAD)+mesh.depth/2;
    distance=fit*clamp(zoomRatio,.45,1.8);invalidate();
  }
  function reset(){yaw=0;pitch=.07;distance=fit;invalidate()}
  function zoom(factor){distance=clamp(distance*factor,fit*.45,fit*1.8);invalidate()}
  function setView(view){const values={front:0,side:Math.PI/2,back:Math.PI,angle:.62};if(!(view in values))return;rotate=false;yaw=values[view];pitch=.07;invalidate()}
  function handlePointerDown(e){canvas.setPointerCapture?.(e.pointerId);drag.set(e.pointerId,{x:e.clientX,y:e.clientY});if(drag.size===2){const [a,b]=[...drag.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)}}
  function handlePointerMove(e){
    const prev=drag.get(e.pointerId);if(!prev)return;
    drag.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(drag.size===2){const [a,b]=[...drag.values()],next=Math.hypot(a.x-b.x,a.y-b.y);if(pinch&&next)zoom(pinch/next);pinch=next;return}
    yaw-=(e.clientX-prev.x)*.012;pitch=clamp(pitch+(e.clientY-prev.y)*.012,-.53,.92);invalidate();
  }
  function release(e){drag.delete(e.pointerId);pinch=0}
  function wheel(e){e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-100,100)*.003))}
  function keys(e){
    if(e.key==='ArrowLeft')yaw-=.18;else if(e.key==='ArrowRight')yaw+=.18;
    else if(e.key==='ArrowUp')pitch=clamp(pitch+.14,-.53,.92);else if(e.key==='ArrowDown')pitch=clamp(pitch-.14,-.53,.92);
    else if(e.key==='+'||e.key==='=')zoom(.84);else if(e.key==='-')zoom(1/.84);else return;
    e.preventDefault();invalidate();
  }
  canvas.addEventListener('pointerdown',handlePointerDown);
  canvas.addEventListener('pointermove',handlePointerMove);
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('wheel',wheel,{passive:false});
  canvas.addEventListener('keydown',keys);
  const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
  const intersection=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;syncVisibility()});intersection.observe(host);
  document.addEventListener('visibilitychange',syncVisibility);
  function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(frame);resizeObserver.disconnect();intersection.disconnect();document.removeEventListener('visibilitychange',syncVisibility);diagnostics?.dispose();canvas.remove();canvas.width=canvas.height=1;image=null;depthBuffer=null;drag.clear()}
  signal.addEventListener('abort',dispose,{once:true});
  resize();reset();setColor(hex);invalidate();
  return {setColor,zoom,reset,setView,updateFit,rotating:()=>rotate,toggleRotation(){rotate=!rotate;last=0;invalidate()},compatibility:true};
}
