import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const extension = 'EXT_meshopt_compression';
const align = size => Math.ceil(size/4)*4;

export function configureModelLoader(loader) {
  return loader.setMeshoptDecoder(MeshoptDecoder);
}

// The compatibility renderer consumes plain accessor arrays. Decode its temporary
// staging buffer only when selected. WebGL reads the extension directly in GLTFLoader.
export async function decodeMeshViews(data, signal) {
  signal.throwIfAborted();
  const header = new DataView(data);
  const jsonLength = header.getUint32(12,true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,jsonLength)));
  if (!json.extensionsUsed?.includes(extension)) return data;
  await MeshoptDecoder.ready;
  signal.throwIfAborted();
  const packedOffset = 28+jsonLength;
  let length = 0;
  const views = json.bufferViews.map(view=>{
    const compressed=view.extensions?.[extension];
    const sourceOffset=packedOffset+(compressed?.byteOffset ?? view.byteOffset ?? 0);
    const offset=length;
    length+=align(view.byteLength);
    view.buffer=0;
    view.byteOffset=offset;
    if (compressed) delete view.extensions[extension];
    if (view.extensions && !Object.keys(view.extensions).length) delete view.extensions;
    return {sourceOffset,compressed,offset,size:view.byteLength};
  });
  json.buffers=[{byteLength:length}];
  for (const key of ['extensionsUsed','extensionsRequired']) {
    json[key]=json[key]?.filter(name=>name!==extension);
    if (!json[key]?.length) delete json[key];
  }
  const metadata=new TextEncoder().encode(JSON.stringify(json));
  const jsonBytes=align(metadata.byteLength);
  const buffer=new ArrayBuffer(28+jsonBytes+length);
  const out=new DataView(buffer);
  out.setUint32(0,0x46546c67,true);out.setUint32(4,2,true);out.setUint32(8,buffer.byteLength,true);
  out.setUint32(12,jsonBytes,true);out.setUint32(16,0x4e4f534a,true);
  const jsonChunk=new Uint8Array(buffer,20,jsonBytes);
  jsonChunk.fill(32);jsonChunk.set(metadata);
  out.setUint32(20+jsonBytes,length,true);out.setUint32(24+jsonBytes,0x004e4942,true);
  for (const {sourceOffset,compressed,offset,size} of views) {
    signal.throwIfAborted();
    const target=new Uint8Array(buffer,28+jsonBytes+offset,size);
    if (compressed) {
      const source=new Uint8Array(data,sourceOffset,compressed.byteLength);
      MeshoptDecoder.decodeGltfBuffer(target,compressed.count,compressed.byteStride,source,compressed.mode,compressed.filter);
    } else {
      target.set(new Uint8Array(data,sourceOffset,size));
    }
  }
  return buffer;
}
