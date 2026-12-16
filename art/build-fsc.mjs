// Offline only. From the repository root, export art/fsc-garden.py in Blender, then
// npm install --no-save --package-lock=false three@0.180.0 esbuild@0.25.12 meshoptimizer@0.24.0
// node art/build-fsc.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { MeshoptEncoder } from 'meshoptimizer/meshopt_encoder.module.js';

const dst = new URL('../assets/fsc/', import.meta.url);
const src = readFileSync(new URL('miroku.glb', dst));
const end = 20 + src.readUInt32LE(12);
const scene = JSON.parse(src.subarray(20, end));
const data = src.subarray(end + 8);
const ext = 'EXT_meshopt_compression';
scene.extensionsUsed.push(ext);
scene.extensionsRequired.push(ext);
scene.buffers[1] = { byteLength:data.length, extensions:{ [ext]:{ fallback:true } } };
let offset=0;
const chunks=[];
await MeshoptEncoder.ready;
for (const [i,view] of scene.bufferViews.entries()) {
  const input=data.subarray(view.byteOffset,view.byteOffset+view.byteLength);
  const count=scene.accessors[i].count;
  const byteStride=view.byteStride || 2;
  const mode=view.target===34963 ? 'TRIANGLES' : 'ATTRIBUTES';
  const bytes=MeshoptEncoder.encodeGltfBuffer(input,count,byteStride,mode);
  const pad=Buffer.alloc((-bytes.length)&3);
  view.buffer=1;
  view.extensions={ [ext]:{ buffer:0, byteOffset:offset, byteLength:bytes.length, byteStride, mode, count } };
  chunks.push(bytes,pad);
  offset+=bytes.length+pad.length;
}
scene.buffers[0].byteLength=offset;
const doc=Buffer.from(JSON.stringify(scene));
const text=Buffer.concat([doc,Buffer.alloc((-doc.length)&3,32)]);
const header=Buffer.from(src.subarray(0,20));
header.writeUInt32LE(28+text.length+offset,8);
header.writeUInt32LE(text.length,12);
const bin=Buffer.from(src.subarray(end,end+8));
bin.writeUInt32LE(offset);
const packed=gzipSync(Buffer.concat([header,text,bin,...chunks]),{level:9});
writeFileSync(new URL('miroku.glb.gz',dst),packed);
console.log('FSC glTF',src.length,'to',packed.length,'bytes');

// A local ES module keeps the garden independent of CDNs.
const root=fileURLToPath(new URL('../',import.meta.url));
const license=['three/LICENSE','meshoptimizer/LICENSE.md'].map(f=>
  readFileSync(root+'node_modules/'+f,'utf8')).join('\n');
await build({
  stdin:{ contents:`
    export {WebGLRenderer,Scene,OrthographicCamera,ShaderMaterial,Mesh,DoubleSide,
      Group,Vector2,Vector3,PlaneGeometry,CanvasTexture,DataTexture,RGBAFormat,
      LinearFilter,WebGLRenderTarget} from 'three';
    export {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
    export {MeshoptDecoder} from 'meshoptimizer/meshopt_decoder.module.js';
  `, resolveDir:root },
  banner:{js:'/*! Three.js r180 + meshoptimizer 0.24.0 · see art/build-fsc.mjs\n'+license+'\n*/'},
  bundle:true,format:'esm',minify:true,legalComments:'inline',target:'es2020',
  outfile:fileURLToPath(new URL('three.module.js',dst))
});
