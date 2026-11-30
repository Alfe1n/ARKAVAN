// Run on freshly generated GLBs. In-place reruns skip assets already optimized.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const extension='EXT_meshopt_compression';
const align=n=>Math.ceil(n/4)*4;
const root=fileURLToPath(new URL('../',import.meta.url));
const [inputDir=path.join(root,'dist/assets'),outputDir=inputDir]=process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready,MeshoptSimplifier.ready,MeshoptDecoder.ready]);
const images=new Map();
const stats=[];
fs.mkdirSync(outputDir,{recursive:true});

function clothMap(bytes,normal) {
  // ARKAVAN's generators embed only PNGs; tiny weave maps are left bit-identical.
  if (bytes.readUInt32BE(16)<=128 && bytes.readUInt32BE(20)<=128) return bytes;
  const key=createHash('sha256').update(bytes).digest('hex')+normal;
  if (!images.has(key)) {
    const args=[path.join(root,'tools/resize_fabric.py')];
    if (normal) args.push('--normal');
    images.set(key,execFileSync('python',args,{input:bytes}));
  }
  return images.get(key);
}

function optimize(file,name) {
  const jsonLength=file.readUInt32LE(12);
  const doc=JSON.parse(file.subarray(20,20+jsonLength));
  if (doc.extensionsUsed?.includes(extension)) return null;
  const source=file.subarray(28+jsonLength);
  const views=doc.bufferViews,accessors=doc.accessors;
  const bytesOf=id=>{
    const v=views[id], offset=v.byteOffset ?? 0;
    return source.subarray(offset,offset+v.byteLength);
  };
  const columns={SCALAR:1,VEC2:2,VEC3:3};
  const types={5126:Float32Array,5123:Uint16Array,5125:Uint32Array};
  function read(id) {
    const a=accessors[id],v=views[a.bufferView],type=types[a.componentType];
    if (v.byteStride) throw new Error('Expected packed authoring attributes');
    return new type(source.buffer,source.byteOffset+(v.byteOffset??0)+(a.byteOffset??0),a.count*columns[a.type]);
  }
  const oldImageBytes=(doc.images??[]).reduce((n,i)=>n+bytesOf(i.bufferView).length,0);
  let oldTexels=0,newTexels=0,geometryBefore=0,geometryAfter=0,compressedBytes=0,decodeMs=0,virtualOffset=0;
  let trianglesBefore=0,trianglesAfter=0,maxError=0;
  const binary=[];
  let offset=0;
  doc.bufferViews=[];doc.accessors=[];
  function append(buffer) {
    const start=offset;
    const bytes=Buffer.from(buffer.buffer,buffer.byteOffset,buffer.byteLength);
    binary.push(bytes,Buffer.alloc(align(bytes.length)-bytes.length));
    offset+=align(bytes.length);
    return start;
  }
  function addAccessor(array,type,componentType,mode,bounds) {
    const count=array.length/columns[type],stride=array.BYTES_PER_ELEMENT*columns[type];
    const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
    const encoded=MeshoptEncoder.encodeGltfBuffer(bytes,count,stride,mode);
    const decoded=new Uint8Array(bytes.byteLength);
    const started=performance.now();
    for (let i=0;i<5;i++) MeshoptDecoder.decodeGltfBuffer(decoded,count,stride,encoded,mode);
    decodeMs+=(performance.now()-started)/5;
    if (mode==='ATTRIBUTES' && !Buffer.from(decoded).equals(Buffer.from(bytes))) throw Error('Vertex codec mismatch');
    if (mode==='TRIANGLES') {
      const restored=new Uint16Array(decoded.buffer);
      for(let i=0;i<array.length;i+=3) {
        const j=[0,1,2].find(k=>restored[i]===array[i+k] && restored[i+1]===array[i+(k+1)%3] && restored[i+2]===array[i+(k+2)%3]);
        if (j===undefined) throw Error('Triangle codec mismatch');
      }
    }
    geometryAfter+=bytes.byteLength;
    compressedBytes+=encoded.byteLength;
    const packed=append(encoded);
    const view={buffer:1,byteOffset:virtualOffset,byteLength:bytes.byteLength,target:mode==='ATTRIBUTES'?34962:34963};
    view.extensions={[extension]:{buffer:0,byteOffset:packed,byteLength:encoded.byteLength,byteStride:stride,count,mode}};
    virtualOffset+=align(bytes.byteLength);
    const bufferView=doc.bufferViews.push(view)-1;
    return doc.accessors.push({bufferView,componentType,count,type,...bounds})-1;
  }
  for(const view of new Set(accessors.map(a=>a.bufferView))) geometryBefore+=bytesOf(view).byteLength;
  for(const mesh of doc.meshes) for(const prim of mesh.primitives) {
    const attrs=Object.fromEntries(Object.entries(prim.attributes).map(([semantic,id])=>[semantic,read(id)]));
    const pos=attrs.POSITION,norm=attrs.NORMAL,original=new Uint32Array(read(prim.indices));
    trianglesBefore+=original.length/3;
    let indices=original;
    // Retain all material trim and lock open seam boundaries. Error budget uses
    // metres, with normals as additional constraints. Keep extrema for framing.
    if (original.length>=3000) {
      const locked=new Uint8Array(pos.length/3);
      for (let axis=0;axis<3;axis++) {
        let min=axis,max=axis;
        for(let i=axis;i<pos.length;i+=3){if(pos[i]<pos[min])min=i;if(pos[i]>pos[max])max=i;}
        locked[Math.floor(min/3)]=1;locked[Math.floor(max/3)]=1;
      }
      const mannequin=name==='studio-mannequin.glb';
      const target=Math.floor(original.length*(mannequin ? .78 : .55)/3)*3;
      const [simplified,error]=MeshoptSimplifier.simplifyWithAttributes(original,pos,3,norm,3,[.04,.04,.04],locked,target,mannequin ? .00065 : .0014,['LockBorder','ErrorAbsolute']);
      indices=simplified;maxError=Math.max(error,maxError);
    }
    trianglesAfter+=indices.length/3;
    const [remap,vertexCount]=MeshoptEncoder.reorderMesh(indices,true,true);
    if(vertexCount>65535) throw Error('Asset exceeds 16-bit index budget');
    for (const [semantic,values] of Object.entries(attrs)) {
      const size=semantic==='TEXCOORD_0'?2:3;
      const compact=new Float32Array(vertexCount*size);
      const factor=semantic==='POSITION'?100000:16384;
      const min=Array(size).fill(Infinity),max=Array(size).fill(-Infinity);
      for(let old=0;old<remap.length;old++) {
        const index=remap[old];
        if(index>=vertexCount) continue;
        for(let axis=0;axis<size;axis++) {
          const value=Math.round(values[old*size+axis]*factor)/factor;
          compact[index*size+axis]=value;
          const actual=compact[index*size+axis];
          min[axis]=Math.min(min[axis],actual);max[axis]=Math.max(max[axis],actual);
        }
      }
      prim.attributes[semantic]=addAccessor(compact,'VEC'+size,5126,'ATTRIBUTES',semantic==='POSITION'?{min,max}:{});
    }
    prim.indices=addAccessor(Uint16Array.from(indices),'SCALAR',5123,'TRIANGLES');
  }
  const normalMaps=new Set(doc.materials.filter(m=>m.normalTexture).map(m=>doc.textures[m.normalTexture.index].source));
  for (const [index,image] of (doc.images??[]).entries()) {
    const original=bytesOf(image.bufferView);
    const bytes=clothMap(original,normalMaps.has(index));
    oldTexels+=original.readUInt32BE(16)*original.readUInt32BE(20);
    newTexels+=bytes.readUInt32BE(16)*bytes.readUInt32BE(20);
    image.bufferView=doc.bufferViews.push({buffer:0,byteOffset:append(bytes),byteLength:bytes.byteLength})-1;
  }
  doc.extensionsUsed=[...(doc.extensionsUsed??[]),extension];
  doc.extensionsRequired=[...(doc.extensionsRequired??[]),extension];
  doc.buffers=[{byteLength:offset},{byteLength:virtualOffset,extensions:{[extension]:{fallback:true}}}];
  const metadata=Buffer.from(JSON.stringify(doc));
  const jsonBytes=align(metadata.length),out=Buffer.alloc(28+jsonBytes+offset);
  out.write('glTF');out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);
  out.writeUInt32LE(jsonBytes,12);out.write('JSON',16);out.fill(32,20,20+jsonBytes);metadata.copy(out,20);
  out.writeUInt32LE(offset,20+jsonBytes);out.writeUInt32LE(0x004e4942,24+jsonBytes);
  Buffer.concat(binary,offset).copy(out,28+jsonBytes);
  return {out,stats:{name,before:file.length,after:out.length,geometryBefore,geometryAfter,compressedBytes,trianglesBefore,trianglesAfter,oldTexels,newTexels,oldImageBytes,decodeMs,maxError}};
}
for (const name of fs.readdirSync(inputDir).filter(n=>n.endsWith('.glb')).sort()) {
  const file=fs.readFileSync(path.join(inputDir,name));
  const result=optimize(file,name);
  if(!result) continue;
  fs.writeFileSync(path.join(outputDir,name),result.out);
  stats.push(result.stats);
}
console.log(JSON.stringify(stats,null,2));
