import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { configureModelLoader } from './mesh-codec.js';

// Only encoded bytes may outlive a scene. A parsed mesh (and each decoded image)
// belongs exclusively to the single preview using it.
const files=new Map();
const MAX_FILES=2, MAX_BYTES=768*1024;
let retained=0;
let decoding=Promise.resolve();
export function modelCacheBytes() { return retained; }
export function clearModelCache() {
  files.clear();
  retained=0;
}
window.addEventListener('arkavan:trim-models',clearModelCache);
export async function modelBytes(asset,signal,eco=false) {
  signal.throwIfAborted();
  if (eco) clearModelCache();
  const hit=files.get(asset);
  if (hit) {
    files.delete(asset);
    files.set(asset,hit);
    return hit;
  }
  const response=await fetch(new URL('assets/'+asset,import.meta.url),{signal,cache:'no-store'});
  if (!response.ok) throw new Error('Model unavailable');
  const bytes=await response.arrayBuffer();
  signal.throwIfAborted();
  if (!eco && bytes.byteLength<=MAX_BYTES) {
    retained-=files.get(asset)?.byteLength ?? 0;
    files.delete(asset);
    files.set(asset,bytes);
    retained+=bytes.byteLength;
    while (files.size>MAX_FILES || retained>MAX_BYTES) {
      const key=files.keys().next().value;
      retained-=files.get(key).byteLength;
      files.delete(key);
    }
  }
  return bytes;
}

export function releaseScene(scene) {
  const textures=new Set(), materials=new Set(), geometries=new Set(), images=new Set(), skeletons=new Set();
  scene.traverse(object=>{
    if (object.geometry) geometries.add(object.geometry);
    object.shadow?.dispose();
    if (object.isSkinnedMesh && object.skeleton) skeletons.add(object.skeleton);
    if (object.isInstancedMesh) object.dispose();
    if (object.material) for (const material of [].concat(object.material)) materials.add(material);
  });
  for (const material of materials) {
    for (const texture of Object.values(material)) if (texture?.isTexture) textures.add(texture);
    material.dispose();
  }
  for (const geometry of geometries) geometry.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
  for (const texture of textures) {
    images.add(texture.source.data);
    texture.dispose();
  }
  for (const image of images) image?.close?.();
  scene.clear();
}

export async function loadModel(bytes,signal,eco) {
  // A native GLB parse already in progress cannot be interrupted. Drain it before
  // starting the next one, discard stale results, and never enqueue an obsolete fetch.
  const parse=decoding.then(()=>parseModel(bytes,signal,eco));
  decoding=parse.then(()=>undefined,()=>undefined);
  return parse;
}

async function parseModel(bytes,signal,eco) {
  signal.throwIfAborted();
  const loader=configureModelLoader(new GLTFLoader());
  if (eco) loader.register(parser=>({
    name:'ARKAVAN_eco_textures',
    beforeRoot() {
      for (const material of parser.json.materials ?? []) delete material.normalTexture;
      if (parser.textureLoader.isImageBitmapLoader) {
        parser.textureLoader.setOptions({...parser.textureLoader.options,resizeWidth:64,resizeHeight:64});
      } else {
        // HTMLImageElement-only loaders cannot request a smaller decoded bitmap.
        for (const material of parser.json.materials ?? []) {
          if (material.pbrMetallicRoughness) delete material.pbrMetallicRoughness.baseColorTexture;
        }
      }
    }
  }));
  const {scene}=await loader.parseAsync(bytes,'');
  if (signal.aborted) {
    releaseScene(scene);
    signal.throwIfAborted();
  }
  return scene;
}
