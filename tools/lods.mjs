// A second, much lighter set of triangles for every scanned prop, over the same points, for when it stands further away.
// Writes assets/props/lod.bin (all index lists end to end) and assets/props/lod.js (where each one starts). NODE_DEPS=<folder with meshoptimizer> node tools/lods.mjs
import fs from 'node:fs';import {createRequire} from 'node:module';const {MeshoptSimplifier:S}=createRequire((process.env.NODE_DEPS||process.cwd())+'/')('meshoptimizer');await S.ready;
const dir=new URL('../assets/props/',import.meta.url).pathname,MAN=(await import('../assets/props/index.js')).default,out={},parts=[];let at=0,a=0,b=0;
for(const [n,M] of Object.entries(MAN)){if(!fs.existsSync(dir+n+'.bin')){console.log('no file for',n);continue}const f=fs.readFileSync(dir+n+'.bin'),D=new DataView(f.buffer,f.byteOffset,f.length),p=new Float32Array(M.v*3),I=new Uint32Array(M.i);for(let i=0;i<M.v;i++)for(let k=0;k<3;k++)p[i*3+k]=M.lo[k]+(M.hi[k]-M.lo[k])*D.getUint16(i*16+k*2,true)/65535;for(let i=0;i<M.i;i++)I[i]=D.getUint16(M.v*16+i*2,true);
  const want=Math.max(180,Math.round(M.i*.2/3)*3);let L=I;
  if(M.al){// leaves: keep whole cards, fewer of them
    const par=new Int32Array(M.v).map((_,i)=>i),find=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x};for(let i=0;i<M.i;i+=3){par[find(I[i])]=find(I[i+1]);par[find(I[i+1])]=find(I[i+2])}const C=new Map();for(let i=0;i<M.i;i+=3){const c=find(I[i]);(C.get(c)||C.set(c,[]).get(c)).push(I[i],I[i+1],I[i+2])}
    const cs=[...C.values()];if(cs.length>24){const o=[];cs.forEach((c,i)=>{if(i*2654435761%100/100<.45||c.length>600)o.push(...c)});L=Uint32Array.from(o)}}
  else if(M.i>240){L=S.simplify(I,p,3,want,.05)[0];if(L.length>want*2.2)L=S.simplifySloppy(I,p,3,null,want,.05)[0];if(L.length<60)L=S.simplify(I,p,3,want,.02)[0]}
  if(L.length>M.i*.8||!L.length)continue;out[n]=[at,L.length];const u=Uint16Array.from(L);parts.push(Buffer.from(u.buffer));at+=L.length;a+=M.i/3;b+=L.length/3}
fs.writeFileSync(dir+'lod.bin',Buffer.concat(parts));fs.writeFileSync(dir+'lod.js','// where each lighter triangle list starts in lod.bin and how long it is; written by tools/lods.mjs\nexport default '+JSON.stringify(out)+'\n');console.log(Object.keys(out).length,'of',Object.keys(MAN).length,'props',a|0,'->',b|0,'triangles',(at*2/1024|0)+' KB');
