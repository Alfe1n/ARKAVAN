import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The cache holds CPU-side originals for the finite catalogue. Every viewer owns
// mutable geometry, material and GPU textures. Only decoded image sources are shared.
const files = new Map();
const originals = new Map();
export async function modelBytes(asset, signal) {
  if (!files.has(asset)) {
    const response = await fetch(new URL('assets/' + asset, import.meta.url), {signal});
    if (!response.ok) throw new Error('Model unavailable');
    const buffer = await response.arrayBuffer();
    signal.throwIfAborted();
    files.set(asset, buffer);
  }
  return files.get(asset);
}
export async function cloneModel(asset, signal) {
  const bytes = await modelBytes(asset, signal);
  if (!originals.has(asset)) {
    const decoding = new GLTFLoader().parseAsync(bytes, '').then(gltf=>gltf.scene);
    originals.set(asset, decoding);
    decoding.catch(()=>{ originals.delete(asset); files.delete(asset); });
  }
  const base = await originals.get(asset);
  signal.throwIfAborted();
  const result = base.clone(true);
  result.traverse(mesh=>{
    if (!mesh.isMesh) return;
    mesh.geometry = mesh.geometry.clone();
    mesh.material = mesh.material.clone();
    for (const [key,value] of Object.entries(mesh.material)) {
      if (value?.isTexture) mesh.material[key] = value.clone();
    }
  });
  return result;
}
