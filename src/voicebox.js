// Makes an approved line sound like somebody who is playing. Runs the open voice model "Pocket TTS" (Kyutai, CC BY 4.0) right here on a
// player's own device, off to the side of the game. Nothing is sent to any outside service, and nothing outlives the match:
// the voice print and everything spoken live in this worker's memory and die with it.
const FR=32,DIM=1024,CAP=280,zeros=(ort,names,meta,fix)=>{const o={};for(const n of names){const m=meta[n],d=m.shape.map(x=>typeof x==='string'?CAP:x),N=d.reduce((a,b)=>a*b,1);o[n]=m.type==='bool'?new ort.Tensor('bool',new Uint8Array(N),d):m.type==='int64'?new ort.Tensor('int64',new BigInt64Array(N),d):new ort.Tensor('float32',new Float32Array(N),d)}return o};
const gauss=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.283185*Math.random());
export class VoiceBox{
  // get(name) gives the bytes of a model file; shapes describes what each model remembers between steps
  constructor(ort,get,shapes){Object.assign(this,{ort,get,shapes});this.s={};this.opt={executionProviders:['wasm'],graphOptimizationLevel:'all',enableMemPattern:true}}
  async open(n){return this.s[n]??=await this.ort.InferenceSession.create(await this.get(n+'.onnx'),this.opt)}
  async close(n){const s=this.s[n];delete this.s[n];await s?.release?.()}
  // a few seconds of someone talking, 24 kHz -> what makes their voice theirs
  async print(pcm){const e=await this.open('encoder'),max=24000*10,a=pcm.length>max?pcm.slice(0,max):pcm;let pk=.01;for(const x of a)pk=Math.max(pk,Math.abs(x));const g=Math.min(6,.7/pk),b=Float32Array.from(a,x=>x*g);const r=(await e.run({audio:new this.ort.Tensor('float32',b,[1,1,b.length])})).latents;const out={d:Float32Array.from(r.data),n:r.dims[1]};await this.close('encoder');return out}
  step(st,r){for(const k in st)st[k]=r['out_'+k]}
  // voice print and a line (n x 1024 numbers) -> sound at 24 kHz. breathe() is awaited between steps so that the game comes first
  async say(voice,line,{steps=2,temp=.6,tail=3,most=75,breathe=null,stop=()=>false}={}){const T=this.ort.Tensor,M=await this.open('lm_main'),F=await this.open('lm_flow'),D=await this.open('decoder'),f=(d,s)=>new T('float32',d,s),none=()=>f(new Float32Array(0),[1,0,FR]),quiet=()=>f(new Float32Array(0),[1,0,DIM]);
    let st=zeros(this.ort,Object.keys(this.shapes.lm_main),this.shapes.lm_main);this.step(st,await M.run({sequence:none(),text_embeddings:f(voice.d,[1,voice.n,DIM]),...st}));this.step(st,await M.run({sequence:none(),text_embeddings:f(line.d,[1,line.n,DIM]),...st}));
    let cur=new Float32Array(FR).fill(NaN),end=-1;const L=[],sd=Math.sqrt(temp);for(let i=0;i<most;i++){if(stop())return null;const r=await M.run({sequence:f(cur,[1,1,FR]),text_embeddings:quiet(),...st});this.step(st,r);if(end<0&&i>1&&r.eos_logit.data[0]>-4)end=i;if(end>=0&&i>=end+tail)break;const x=Float32Array.from({length:FR},()=>gauss()*sd);for(let k=0;k<steps;k++){const o=(await F.run({c:f(r.conditioning.data,[1,DIM]),s:f(new Float32Array([k/steps]),[1,1]),t:f(new Float32Array([(k+1)/steps]),[1,1]),x:f(x,[1,FR])})).flow_dir.data;for(let j=0;j<FR;j++)x[j]+=o[j]/steps}cur=x;L.push(x);if(breathe)await breathe()}
    let ds=zeros(this.ort,Object.keys(this.shapes.decoder),this.shapes.decoder);const out=[];for(let i=0;i<L.length;i+=6){if(stop())return null;const c=L.slice(i,i+6),b=new Float32Array(c.length*FR);c.forEach((x,j)=>b.set(x,j*FR));const r=await D.run({latent:f(b,[1,c.length,FR]),...ds});this.step(ds,r);out.push(Float32Array.from(r.audio_frame.data));if(breathe)await breathe()}
    const n=out.reduce((a,b)=>a+b.length,0),w=new Float32Array(n);let k=0;for(const o of out){w.set(o,k);k+=o.length}return w}
}
