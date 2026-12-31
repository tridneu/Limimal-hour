// Builds levels without a browser, for the tests.
import fs from 'node:fs';
const ctx=()=>new Proxy({},{get:(t,k)=>k==='measureText'?s=>({width:s.length*18}):/create.*Gradient/.test(k)?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.document={createElement:()=>({getContext:ctx,width:1,height:1}),createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}})};globalThis.self=globalThis;
const {fetch:web}=globalThis;globalThis.fetch=async u=>{u=String(u);if(!u.startsWith('file:'))return web(u);const f=new URL(u);if(!fs.existsSync(f))return{ok:false,status:404};const b=fs.readFileSync(f);return{ok:true,arrayBuffer:async()=>Uint8Array.from(b).buffer,text:async()=>b.toString()}};
const {buildLevel}=await import('../src/level.js');export const THREE=await import('../vendor/three.module.js'),V=THREE.Vector3;
export const level=(n,seed,o={})=>buildLevel(n,seed,{fast:1,...o});
