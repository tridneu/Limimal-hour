// The voice model, kept away from the game's own thread. It is given pieces of somebody's speech and a line number, and gives back
// that line in their voice. It ends with the match, and everything it knew ends with it.
import * as ort from '../vendor/ort/ort.wasm.min.mjs';import {VoiceBox} from './voicebox.js';
const A=new URL('../assets/voice/',import.meta.url);ort.env.wasm.wasmPaths=new URL('../vendor/ort/',import.meta.url).href;ort.env.wasm.numThreads=1;ort.env.logLevel='error';
// the model files are public and the same for everybody, so they may stay in the browser's cache between visits. Voices never do
async function file(n){const u=new URL(n,A).href;try{const c=await caches.open('voice-model-1'),h=await c.match(u);if(h)return new Uint8Array(await h.arrayBuffer());const r=await fetch(u);if(!r.ok)throw Error(n+' '+r.status);await c.put(u,r.clone()).catch(()=>{});return new Uint8Array(await r.arrayBuffer())}catch(e){const r=await fetch(u);if(!r.ok)throw Error(n+' '+r.status);return new Uint8Array(await r.arrayBuffer())}}
let box=null,L=null,E=null,stop=false,rest=0;const prints=new Map();
async function open(){if(box)return;const [s,l,e]=await Promise.all([file('shapes.json'),file('lines.json'),file('lines.bin')]);L=JSON.parse(new TextDecoder().decode(l));E=new Float32Array(e.buffer);box=new VoiceBox(ort,file,JSON.parse(new TextDecoder().decode(s)))}
const breathe=()=>new Promise(r=>setTimeout(r,rest));
// 48 to 24 kHz, and back again, through a small low-pass
const down=x=>{const o=new Float32Array(x.length>>1);for(let i=0;i<o.length;i++){const j=i*2;o[i]=.5*x[j]+.25*((x[j-1]||0)+(x[j+1]||0))}return o},up=x=>{const o=new Float32Array(x.length*2);for(let i=0;i<x.length;i++){const a=x[i],b=x[i+1]??a,p=x[i-1]??a,n=x[i+2]??b;o[i*2]=a;o[i*2+1]=.5625*(a+b)-.0625*(p+n)}return o};
// a take is only good when it sounds like a person saying one short line: not silence, not a buzz that never ends, not clipped
export function good(w,t){const s=w.length/24000,c=t.length;if(s<.28||s>.5+c*.13)return'length '+s.toFixed(2);let pk=0,e=0;for(const x of w){const a=Math.abs(x);if(a>pk)pk=a;e+=x*x}if(pk<.06)return'too quiet';if(pk>1.35)return'too loud';const F=480,L=[];for(let i=0;i+F<=w.length;i+=F){let q=0;for(let j=0;j<F;j++)q+=w[i+j]**2;L.push(Math.sqrt(q/F))}const m=Math.max(...L),on=L.filter(x=>x>m*.18).length/L.length;return on<.25?'mostly silence':Math.sqrt(e/w.length)<.008?'too quiet':''}
let queue=Promise.resolve();
// one job after the other: a line can only be made once the voice print it needs is ready
self.onmessage=({data:d})=>{if(d.k==='stop'){stop=true;return}if(d.k==='rest'){rest=d.v;return}queue=queue.then(()=>job(d))};
async function job(d){try{
  if(d.k==='print'){stop=false;const t=performance.now();await open();prints.set(d.who,await box.print(down(d.pcm)));return self.postMessage({k:'printed',who:d.who,ms:performance.now()-t})}
  if(d.k==='say'){stop=false;await open();const l=L[d.line],v=prints.get(d.who);if(!l||!v)return self.postMessage({...d,k:'no',why:'nothing to go on'});let why='';const t=performance.now();for(let n=0;n<3;n++){const w=await box.say(v,{d:E.slice(l.at*1024,(l.at+l.n)*1024),n:l.n},{breathe,stop:()=>stop});if(!w)return self.postMessage({k:'no',why:'stopped',who:d.who,line:d.line});why=good(w,l.t);if(!why){let pk=0;for(const x of w)pk=Math.max(pk,Math.abs(x));const g=Math.min(3,.62/pk),f=w.length,a=240;for(let i=0;i<f;i++)w[i]*=g*Math.min(1,i/a,(f-i)/a/4);const o=up(w);return self.postMessage({k:'said',who:d.who,line:d.line,pcm:o,ms:performance.now()-t,takes:n+1},[o.buffer])}}self.postMessage({k:'no',why,who:d.who,line:d.line})}
}catch(e){self.postMessage({k:'dead',why:String(e?.message||e)})}}
