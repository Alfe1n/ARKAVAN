import {
  AmbientLight, Box3, Group, DirectionalLight, HemisphereLight, MathUtils, Mesh,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial,
  Spherical, Vector3, WebGLRenderer
} from 'three';
import { decodeMeshViews } from './mesh-codec.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadModel, modelBytes, releaseScene, modelCacheBytes } from './model-cache.js';
import { createQualityController, renderPixelRatio, QUALITY_LEVELS } from './adaptive-quality.js';
import { viewerDiagnostics, estimateSceneBytes } from './viewer-diagnostics.js';
import { bindLibraryTop } from './top-library-fit.js';
import { OutfitLayers, gradeRatios } from './outfit-layers.js';
import { bindOuterwear } from './outerwear-fit.js';
import { bindLowerOrCap } from './accessory-bottom-fit.js';

const fitters = {top:bindLibraryTop,outerwear:bindOuterwear,bottom:bindLowerOrCap,cap:bindLowerOrCap};
import { mountSoftwareGarment } from './software-viewer.js';

// Hand off the same device context across consecutive models in one studio.
// An explicit exit, failed load or quality change destroys any pending handoff.
let handoff;
function destroyRenderer(renderer) {
  renderer.dispose();
  renderer.forceContextLoss();
  renderer.domElement.remove();
  renderer.domElement.width=renderer.domElement.height=1;
}
function clearHandoff() {
  if (handoff) destroyRenderer(handoff.renderer);
  handoff=null;
}
window.addEventListener('arkavan:trim-models',clearHandoff);

export async function mountGarment(host, { signal, hex, onContextLost, entry, autoRotate=false, fitting=null, quality='auto' }) {
  if (!entry?.asset) throw new Error('Unknown garment model');
  const eco = quality==='eco';
  const data = await modelBytes(entry.asset, signal, eco);
  signal.throwIfAborted();
  // Reuse the negotiated context for WebGLRenderer; if unavailable the same
  // asset is genuinely rendered in 3D by the CPU compatibility renderer.
  if (handoff && (handoff.quality!==quality || handoff.renderer.getContext().isContextLost())) clearHandoff();
  let renderer=handoff?.renderer;
  handoff=null;
  const webglCanvas = renderer?.domElement ?? document.createElement('canvas');
  let context=renderer?.getContext();
  if (!context) {
    try {context=webglCanvas.getContext('webgl2',{alpha:true,antialias:quality==='high',powerPreference:'low-power'});} catch {}
  }
  if (!context && fitting) throw new Error('Try-On requires WebGL2');
  if (!context) {
    const raw=await decodeMeshViews(data,signal);
    signal.throwIfAborted();
    return mountSoftwareGarment(host,raw,{signal,hex,autoRotate,entry,quality});
  }
  const scene = new Scene();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const controller = createQualityController(quality, navigator.connection?.saveData ||
    (host.clientWidth < 400 && navigator.deviceMemory > 0 && navigator.deviceMemory <= 4));
  const bufferLimit = Math.min(context.getParameter(context.MAX_RENDERBUFFER_SIZE),
    ...context.getParameter(context.MAX_VIEWPORT_DIMS), 4096);
  let controls, observer, visibility, diagnostics, applyQuality;
  let frame=0, fitDistance=4, lastFrame=0, lastActive=0;
  let width=1, height=1, inView=true, ready=false, dirty=true, settling=false, updatingControls=false;
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    visibility?.disconnect();
    document.removeEventListener('visibilitychange', syncVisibility);
    diagnostics?.dispose();
    signal.removeEventListener('abort', dispose);
    controls?.dispose();
    releaseScene(scene);
    if (renderer) {
      renderer.domElement.removeEventListener('webglcontextlost', lost);
      renderer.domElement.remove();
      if (signal.reason==='replace-model' && !context.isContextLost()) {
        renderer.renderLists.dispose();
        renderer.info.reset();
        clearHandoff();
        handoff={renderer,quality};
      } else destroyRenderer(renderer);
    } else {
      context.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }
  function lost(event) {
    event.preventDefault();
    onContextLost();
  }
  function schedule() {
    if (ready && !disposed && !frame && inView && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function invalidate() { dirty=true; schedule(); }
  function syncVisibility() {
    if (document.hidden || !inView) {
      cancelAnimationFrame(frame);
      frame=lastFrame=lastActive=0;
      controller.reset();
      return;
    }
    invalidate();
  }
  function cameraChanged() {
    if (updatingControls) return;
    settling=controls.enableDamping;
    invalidate();
  }
  const camera = new PerspectiveCamera(32, 1, 0.05, 60);
  function draw(now) {
    frame=0;
    if (disposed || !ready || !inView || document.hidden) return;
    const rotating=controls.autoRotate;
    const level=controller.level;
    if (rotating && !dirty && lastFrame && now-lastFrame < 1000/level.fps-1) {
      schedule();
      return;
    }
    const moving=rotating || settling;
    let changed=false;
    if (moving) {
      updatingControls=true;
      changed=controls.update(lastFrame ? Math.min((now-lastFrame)/1000,.10) : 0);
      updatingControls=false;
      settling=controls.enableDamping && changed && !rotating;
    }
    if (dirty || changed || rotating) {
      dirty=false;
      const start=quality==='auto' && moving ? performance.now() : 0;
      renderer.render(scene,camera);
      diagnostics?.frame(now);
      if (start && controller.sample(lastActive ? now-lastActive : 0,performance.now()-start,now)) {
        applyQuality();
        dirty=true;
      }
      lastFrame=now;
    }
    lastActive=moving ? now : 0;
    if (!rotating && !settling && !dirty) { lastFrame=0; controller.reset(); }
    if (rotating || settling || dirty) schedule();
  }

  signal.addEventListener('abort', dispose, { once:true });
  try {
    const garment=await loadModel(data,signal,eco);
    if (signal.aborted) {releaseScene(garment);signal.throwIfAborted();}
    scene.add(garment);
    renderer ??= new WebGLRenderer({ canvas:webglCanvas, context, alpha:true, antialias:quality==='high', powerPreference:'low-power' });
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Model pakaian 3D. Gunakan tombol panah untuk memutar, serta plus dan minus untuk zoom.');
    host.append(canvas);
    canvas.addEventListener('webglcontextlost', lost);
    controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.enableDamping = !reducedMotion && !eco;
    controls.dampingFactor = .32;
    // A vertical one-finger swipe remains a page gesture. Horizontal drag and
    // two-finger zoom stay on the viewer when the browser grants the pointers.
    canvas.style.touchAction='pan-y';
    controls.minPolarAngle = Math.PI * 0.20;
    controls.maxPolarAngle = Math.PI * 0.77;
    controls.autoRotateSpeed = 0.9;

    let updateFit, framingHeight = fitting?.profile.height;
    const bounds = new Box3().setFromObject(garment);
    const size = bounds.getSize(new Vector3());
    const scale = 2 / size.y;
    if (fitting) {
      const { createMannequin } = await import('./mannequin.js');
      signal.throwIfAborted();
      const body = await createMannequin(signal,eco);
      if (signal.aborted) {releaseScene(body.mesh);signal.throwIfAborted();}
      const physicalScene = new Group();
      scene.add(physicalScene);
      const outfit = new OutfitLayers();
      physicalScene.add(body.mesh,outfit);
      outfit.attachGarment(entry,garment);
      signal.throwIfAborted();
      physicalScene.position.y = -fitting.profile.height / 200;
      body.mesh.castShadow = true;
      const fitGarment = fitters[entry.fitType](garment, body.mesh, entry);
      let previousProfile, previousSize;
      updateFit = (profile, size) => {
        const sameBody = previousProfile && Object.keys(profile).filter(k=>k!=='measured').every(key => profile[key] === previousProfile[key]);
        if (sameBody && previousSize === size) return;
        if (!sameBody) body.update(profile);
        if (previousProfile && (profile.height > framingHeight + 3 || profile.height < framingHeight - 15)) {
          framingHeight = profile.height;
          physicalScene.position.y = -framingHeight / 200;
          floor.position.y = physicalScene.position.y - 0.001;
          resize();
        }
        previousProfile = profile;
        previousSize = size;
        fitGarment(profile, size);
        renderer.shadowMap.needsUpdate = true;
        invalidate();
      };
      updateFit(fitting.profile, fitting.size);
      canvas.setAttribute('aria-label', 'Mannequin memakai ' + entry.name + '. Gunakan panah untuk memutar dan plus atau minus untuk zoom.');
    } else {
      const center = bounds.getCenter(new Vector3());
      updateFit = (_, chosenSize) => {
        const [x,y,z]=gradeRatios(entry,chosenSize);
        garment.scale.set(scale*x,scale*y,scale*z);
        garment.position.copy(center).multiply(garment.scale).negate();
        renderer.shadowMap.needsUpdate=true;
        invalidate();
      };
      updateFit(null,'M');
    }
    const cotton = new Set();
    garment.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      for (const material of [].concat(mesh.material)) {
        if (material.name === 'Cotton') { material.roughness = entry.material.roughness; cotton.add(material); }
      }
    });
    function setColor(color) {
      for (const material of cotton) material.color.set(color);
      invalidate();
    }
    setColor(hex);
    scene.add(new HemisphereLight(0xffffff, 0xb0aaa0, 1.4));
    const ambient=new AmbientLight(0xffffff, .35);
    scene.add(ambient);
    const key = new DirectionalLight(0xfff6e9, 2.35);
    key.position.set(-3.5, 5.5, 4);
    key.castShadow = false;
    key.shadow.mapSize.set(256, 256);
    key.shadow.radius = 5;
    key.shadow.blurSamples = 12;
    Object.assign(key.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3 });
    key.shadow.normalBias = 0.01;
    scene.add(key);
    const rim = new DirectionalLight(0xe2e9f3, 1.5);
    rim.position.set(2, 2.5, -3);
    scene.add(rim);
    const floor = new Mesh(new PlaneGeometry(32, 32), new ShadowMaterial({ opacity: 0.11 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = fitting ? -fitting.profile.height / 200 - 0.001 : -1.18;
    floor.receiveShadow = true;
    scene.add(floor);
    applyQuality=()=>{
      const level=controller.level;
      const ratio=renderPixelRatio(level,width,height,window.devicePixelRatio || 1,bufferLimit);
      if (canvas.width!==Math.floor(width*ratio) || canvas.height!==Math.floor(height*ratio)) {
        renderer.setDrawingBufferSize(width,height,ratio);
      }
      ambient.intensity=level===QUALITY_LEVELS[0] ? 0 : .35;
      rim.intensity=level===QUALITY_LEVELS[0] ? 0 : 1.5;
      floor.visible=key.castShadow=renderer.shadowMap.enabled=level.shadows;
      if (level.shadows) renderer.shadowMap.needsUpdate=true;
      else if (key.shadow.map) {
        key.shadow.dispose();
        key.shadow.map=key.shadow.mapPass=null;
      }
    };
    diagnostics=viewerDiagnostics(host,quality,()=>({
      quality:controller.level.name,width:canvas.width,height:canvas.height,dpr:renderer.getPixelRatio(),
      calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
      geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
      models:fitting ? 2 : 1,renderers:1, cacheBytes:modelCacheBytes(),estimatedBytes:estimateSceneBytes(scene)
    }));
    function snapControls() {
      const damped=controls.enableDamping;
      controls.enableDamping=false;
      controls.update(0);
      controls.enableDamping=damped;
    }

    function reset() {
      camera.position.set(0, 0.07, 1).normalize().multiplyScalar(fitDistance);
      controls.target.set(0, 0, 0);
      snapControls();
      invalidate();
    }
    function resize() {
      width=Math.max(1,host.clientWidth);
      height=Math.max(1,host.clientHeight);
      const zoomRatio = controls.getDistance() / fitDistance;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const halfExtent = fitting ? Math.max(framingHeight / 200 + 0.035, 0.48 / camera.aspect) : Math.max(1, size.x * scale / (2 * camera.aspect));
      fitDistance = (fitting ? 1.04 : 1.16) * halfExtent / Math.tan(MathUtils.degToRad(camera.fov / 2)) + (fitting ? 0.14 : size.z * scale / 2);
      controls.minDistance = fitDistance * 0.45;
      controls.maxDistance = fitDistance * 1.8;
      camera.position.setLength(fitDistance * MathUtils.clamp(zoomRatio, 0.45, 1.8));
      applyQuality();
      snapControls();
      invalidate();
    }
    function zoom(factor) {
      camera.position.setLength(MathUtils.clamp(controls.getDistance() * factor, controls.minDistance, controls.maxDistance));
      snapControls();
      invalidate();
    }
    canvas.addEventListener('keydown', event => {
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (direction) {
        const angle = new Spherical().setFromVector3(camera.position);
        angle.theta += direction[0] * 0.18;
        angle.phi = MathUtils.clamp(angle.phi + direction[1] * 0.14, controls.minPolarAngle, controls.maxPolarAngle);
        camera.position.setFromSpherical(angle);
        controls.update(0);
        invalidate();
      } else if (event.key === '+' || event.key === '=') zoom(0.84);
      else if (event.key === '-') zoom(1 / 0.84);
      else return;
      event.preventDefault();
    },{signal});
    resize();
    reset();
    controls.autoRotate = autoRotate && !eco && !reducedMotion;
    controls.addEventListener('change',cameraChanged);
    observer = new ResizeObserver(resize);
    observer.observe(host);
    const rect=host.getBoundingClientRect();
    inView=rect.bottom>0 && rect.right>0 && rect.top<innerHeight && rect.left<innerWidth;
    visibility=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;syncVisibility();});
    visibility.observe(host);
    document.addEventListener('visibilitychange',syncVisibility);
    ready=true;
    if (inView && !document.hidden) draw(performance.now());
    else invalidate();
    function setView(view) {
      const positions={front:[0,.07,1],side:[1,.07,0],back:[0,.07,-1],angle:[.68,.09,1]};
      if (!positions[view]) return;
      controls.autoRotate=false;
      const distance = fitting ? fitDistance : controls.getDistance();
      camera.position.fromArray(positions[view]).normalize().multiplyScalar(distance);
      controls.target.set(0,0,0);
      snapControls();
      invalidate();
    }
    return {
      setColor, zoom, reset, setView, updateFit, rotating: () => controls.autoRotate,
      toggleRotation() { controls.autoRotate = !controls.autoRotate; lastFrame=lastActive=0; controller.reset(); invalidate(); }
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

// Keep the first release's API for the original detail modal.
export function mountTee(host, options) { return mountGarment(host, options); }
