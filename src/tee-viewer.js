import {
  AmbientLight, Box3, Group, DirectionalLight, HemisphereLight, MathUtils, Mesh,
  VSMShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial,
  Spherical, Vector3, WebGLRenderer
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { cloneModel, modelBytes } from './model-cache.js';
import { bindLibraryTop } from './top-library-fit.js';
import { OutfitLayers, gradeRatios } from './outfit-layers.js';
import { bindOuterwear } from './outerwear-fit.js';
import { bindLowerOrCap } from './accessory-bottom-fit.js';

const fitters = {top:bindLibraryTop,outerwear:bindOuterwear,bottom:bindLowerOrCap,cap:bindLowerOrCap};
import { mountSoftwareGarment } from './software-viewer.js';

function releaseScene(scene) {
  const textures = new Set();
  const materials = new Set();
  scene.traverse(object => {
    object.geometry?.dispose();
    if (object.shadow) object.shadow.dispose();
    if (object.material) {
      for (const material of [].concat(object.material)) materials.add(material);
    }
  });
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value?.isTexture) textures.add(value);
    }
    material.dispose();
  }
  for (const texture of textures) {
    texture.dispose();
  }
}

export async function mountGarment(host, { signal, hex, onContextLost, entry, autoRotate=true, fitting=null }) {
  if (!entry?.asset) throw new Error('Unknown garment model');
  const data = await modelBytes(entry.asset, signal);
  signal.throwIfAborted();
  // Reuse the negotiated context for WebGLRenderer; if unavailable the same
  // asset is genuinely rendered in 3D by the CPU compatibility renderer.
  const webglCanvas = document.createElement('canvas');
  let context;
  try { context = webglCanvas.getContext('webgl2', {alpha:true, antialias:true, powerPreference:'low-power'}); } catch {}
  if (!context && fitting) throw new Error('Try-On requires WebGL2');
  if (!context) return mountSoftwareGarment(host,data,{signal,hex,autoRotate,entry});
  const garment = await cloneModel(entry.asset, signal);
  if (signal.aborted) {
    releaseScene(garment);
    signal.throwIfAborted();
  }

  const scene = new Scene();
  scene.add(garment);
  let renderer, controls, observer, visibility;
  let frame = 0, previous = 0, inView = true, fitDistance = 4;
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    visibility?.disconnect();
    document.removeEventListener('visibilitychange', invalidate);
    signal.removeEventListener('abort', dispose);
    controls?.dispose();
    releaseScene(scene);
    if (renderer) {
      renderer.domElement.removeEventListener('webglcontextlost', lost);
      renderer.domElement.remove();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  }
  function lost(event) {
    event.preventDefault();
    onContextLost();
  }
  function invalidate() {
    if (!disposed && !frame && inView && !document.hidden) frame = requestAnimationFrame(draw);
  }
  const camera = new PerspectiveCamera(32, 1, 0.05, 60);
  function draw(now) {
    frame = 0;
    if (disposed || !inView || document.hidden) { previous = 0; return; }
    const delta = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
    previous = now;
    if (controls.autoRotate) controls.update(delta);
    renderer.render(scene, camera);
    if (controls.autoRotate) invalidate();
  }

  try {
    renderer = new WebGLRenderer({ canvas:webglCanvas, context, alpha:true, antialias:true, powerPreference:'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = VSMShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Model pakaian 3D. Gunakan tombol panah untuk memutar, serta plus dan minus untuk zoom.');
    host.append(canvas);
    canvas.addEventListener('webglcontextlost', lost);
    controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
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
      const body = await createMannequin(signal);
      const physicalScene = new Group();
      scene.add(physicalScene);
      const outfit = new OutfitLayers();
      physicalScene.add(body.mesh, outfit);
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
    scene.add(new AmbientLight(0xffffff, 0.35));
    const key = new DirectionalLight(0xfff6e9, 2.35);
    key.position.set(-3.5, 5.5, 4);
    key.castShadow = true;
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

    function reset() {
      camera.position.set(0, 0.07, 1).normalize().multiplyScalar(fitDistance);
      controls.target.set(0, 0, 0);
      controls.update(0);
      invalidate();
    }
    function resize() {
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      const zoomRatio = controls.getDistance() / fitDistance;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const halfExtent = fitting ? Math.max(framingHeight / 200 + 0.035, 0.48 / camera.aspect) : Math.max(1, size.x * scale / (2 * camera.aspect));
      fitDistance = (fitting ? 1.04 : 1.16) * halfExtent / Math.tan(MathUtils.degToRad(camera.fov / 2)) + (fitting ? 0.14 : size.z * scale / 2);
      controls.minDistance = fitDistance * 0.45;
      controls.maxDistance = fitDistance * 1.8;
      camera.position.setLength(fitDistance * MathUtils.clamp(zoomRatio, 0.45, 1.8));
      renderer.setSize(width, height, false);
      controls.update(0);
      invalidate();
    }
    function zoom(factor) {
      camera.position.setLength(MathUtils.clamp(controls.getDistance() * factor, controls.minDistance, controls.maxDistance));
      controls.update(0);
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
    });
    resize();
    reset();
    controls.autoRotate = autoRotate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    controls.addEventListener('change', invalidate);
    observer = new ResizeObserver(resize);
    observer.observe(host);
    visibility = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; invalidate(); });
    visibility.observe(host);
    document.addEventListener('visibilitychange', invalidate);
    signal.addEventListener('abort', dispose, { once: true });
    renderer.render(scene, camera);
    function setView(view) {
      const positions={front:[0,.07,1],side:[1,.07,0],back:[0,.07,-1],angle:[.68,.09,1]};
      if (!positions[view]) return;
      controls.autoRotate=false;
      const distance = fitting ? fitDistance : controls.getDistance();
      camera.position.fromArray(positions[view]).normalize().multiplyScalar(distance);
      controls.target.set(0,0,0);
      controls.update(0);
      invalidate();
    }
    return {
      setColor, zoom, reset, setView, updateFit, rotating: () => controls.autoRotate,
      toggleRotation() { controls.autoRotate = !controls.autoRotate; previous = 0; invalidate(); }
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

// Keep the first release's API for the original detail modal.
export function mountTee(host, options) { return mountGarment(host, options); }
