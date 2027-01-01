// Who copies whose voice, and when. The host asks for a line once somebody has spoken often enough; one device in the lobby that can
// manage it makes the line; the line goes to everybody as ordinary voice packets. All of it is dropped when the match ends.
import {unpack,pack,canOpus} from './voice.js';import {LINES} from './lines.js';
export const TIMES=3,SECONDS=4,MOST=7;
export class Impostor{
  // a: {net, mem, key(slot), may(slot), standalone, frame() ms, on(why)}
  constructor(a){this.a=a;this.w=null;this.caps=new Map();this.bad=new Map();this.job=null;this.fails=new Map();this.prints=new Map();this.t=2;this.mine=null;this.log=[];this.power()}
  // 2: a computer drives this headset, 1: a headset on its own, 0: cannot
  async power(){if(this.mine!=null)return this.mine;let n=0;try{const ok=typeof WebAssembly==='object'&&typeof Worker==='function'&&(navigator.deviceMemory??8)>=4&&WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));if(ok)n=this.a.standalone?1:2;if(!await canOpus)n=n?-1:0}catch{}return this.mine=n}
  // enough to go on? spoken at least three times, and long enough in all
  heard(slot){const m=this.a.mem.of(this.a.key(slot));return{n:m.cnt||0,s:m.said.reduce((a,u)=>a+u.length,0)*.04,made:m.made}}
  ready(slot){if(!this.a.may(slot))return false;const h=this.heard(slot);return h.n>=TIMES&&h.s>=SECONDS}
  // the host: one line at a time, for whoever is being imitated
  tick(dt,who){if((this.t-=dt)>0)return;this.t=1;this.guard();const j=this.job;if(j){if(performance.now()-j.at>75000){this.fail(j.maker,j.slot,j.line,'no answer')}return}
    for(const slot of who){if(!this.ready(slot)||(this.fails.get(slot)||0)>=5)continue;const have=this.heard(slot).made,want=LINES.map((l,i)=>[l,i]).filter(([,i])=>!have.has(i)&&!this.bad.has(slot+':'+i));if(have.size>=MOST||!want.length)continue;
      // first something to lure with, then something for when it stops pretending, then small talk
      const count=k=>[...have.keys()].filter(i=>LINES[i].k===k).length,k=count('lure')<2?'lure':!count('rage')?'rage':count('near')<1?'near':count('lure')<4?'lure':'near',L=want.filter(([l])=>l.k===k),[,line]=(L.length?L:want)[Math.random()*(L.length||want.length)|0],maker=this.maker();if(maker==null)return;
      this.job={slot,line,maker,at:performance.now()};if(maker===this.me())this.make(slot,line);else{this.a.net.send({k:'mk',slot:maker});this.a.net.event({k:'vm',s:maker});this.a.net.event({k:'vg',s:slot,l:line},maker)}return}}
  me(){return this.a.net.on?this.a.net.slot:0}
  maker(){const on=this.a.net.on&&this.a.net.peers.size,L=[[this.me(),this.mine||0],...[...this.a.net.peers.keys()].map(s=>[s,this.caps.get(s)||0])].filter(([s,c])=>c>0&&!this.bad.has('m'+s)||c===-1&&!on&&s===this.me()&&!this.bad.has('m'+s));L.sort((a,b)=>b[1]-a[1]||(a[0]===this.me()?-1:1));return L[0]?.[0]??null}
  hello(){this.power().then(c=>this.a.net.event({k:'vc',c}))}
  fail(maker,slot,line,why){this.log.push(why);this.job=null;if(/no answer|slow|dead|little/.test(why))this.bad.set('m'+maker,1);else{this.bad.set(slot+':'+line,1);this.fails.set(slot,(this.fails.get(slot)||0)+1)}this.t=2}
  done(slot,line){if(this.job?.slot===slot&&this.job.line===line)this.job=null;this.t=this.a.standalone?6:2.5}
  // ---- the device that does the work
  worker(){if(this.w)return this.w;const w=this.w=new Worker(new URL('./voiceworker.js',import.meta.url),{type:'module'});w.onmessage=({data:d})=>{if(w===this.w)this.back(d)};w.onerror=e=>{if(w===this.w)this.back({k:'dead',why:e.message||'worker'})};if(this.a.standalone)w.postMessage({k:'rest',v:22});return w}
  async make(slot,line){if(this.busy||!this.a.may(slot))return;const m=this.a.mem.of(this.a.key(slot)),id=this.turn=(this.turn||0)+1;let n=0;const use=[];for(const u of [...m.said].sort((a,b)=>b.length-a.length)){if(n>200)break;use.push(u);n+=u.length}if(n*.04<SECONDS)return this.say('no',slot,line,'too little heard');this.busy={slot,line,base:this.a.frame(),at:performance.now(),slow:0};
    try{const old=this.prints.get(slot)||0;if(!old||n*.04>old+3){const pcm=await unpack(use.flat());if(this.turn!==id||!this.busy)return;this.prints.set(slot,n*.04);this.worker().postMessage({k:'print',who:slot,pcm},[pcm.buffer])}this.worker().postMessage({k:'say',who:slot,line})}catch(e){this.back({k:'dead',why:String(e.message||e)})}}
  async back(d){const b=this.busy;if(d.k==='printed'){this.ms=d.ms;return}if(d.k==='said'){this.busy=null;if(!this.a.may(d.who))return;const u=await pack(d.pcm);this.took=d.ms;if(!this.w||!this.a.may(d.who))return;this.keep(d.who,d.line,u);this.share(d.who,d.line,u);this.say('ok',d.who,d.line)}else if(d.k==='no'||d.k==='dead'){this.busy=null;if(d.k==='dead'){this.end();this.mine=0}this.say('no',d.who??b?.slot,d.line??b?.line,d.k==='dead'?'dead '+d.why:d.why)}}
  say(k,slot,line,why=''){const n=this.a.net;if(n.isHost)k==='ok'?this.done(slot,line):this.fail(this.me(),slot,line,why);else n.event({k:k==='ok'?'vy':'vn',s:slot,l:line,w:String(why).slice(0,60)},n.host)}
  // the picture in the headset comes first: a device that starts to stutter stops, and is not asked again
  guard(){const b=this.busy;if(!b||performance.now()-b.at<1500)return;const f=this.a.frame();b.slow=f>14.6&&f>b.base*1.3?b.slow+1:0;if(b.slow>=3){this.w?.postMessage({k:'stop'});this.busy=null;this.end();this.mine=0;this.say('no',b.slot,b.line,'slow')}}
  keep(slot,line,u){const m=this.a.mem.of(this.a.key(slot));if(m.made.size<LINES.length)m.made.set(line,u)}
  share(slot,line,u){const n=this.a.net;if(!n.on||!n.peers.size)return;const l=3+u.reduce((a,x)=>a+2+x.length,0);if(l>6900||u.length>250)return;const o=new Uint8Array(l);o[0]=slot;o[1]=line;o[2]=u.length;let k=3;for(const x of u){o[k]=x.length&255;o[k+1]=x.length>>8;o.set(x,k+2);k+=2+x.length}n.line(o)}
  take(b){const slot=b[0],line=b[1],n=b[2],u=[];if(!LINES[line]||!this.a.may(slot))return;let k=3;for(let i=0;i<n;i++){if(k+2>b.length)return;const l=b[k]|b[k+1]<<8;if(k+2+l>b.length||l<2)return;u.push(b.slice(k+2,k+2+l));k+=2+l}this.keep(slot,line,u)}
  event(d,p,host){switch(d.k){case'vc':this.caps.set(p.slot,d.c|0);return true;case'vm':if(host)this.a.net.maker=d.s|0;return true;case'vg':if(host)this.make(d.s|0,d.l|0);return true;case'vy':if(this.a.net.isHost&&this.job?.maker===p.slot)this.done(d.s|0,d.l|0);return true;case'vn':if(this.a.net.isHost&&this.job?.maker===p.slot)this.fail(p.slot,d.s|0,d.l|0,String(d.w||''));return true}return false}
  gone(slot){this.caps.delete(slot);this.prints.delete(slot);this.fails.delete(slot);for(const k of [...this.bad.keys()])if(k.startsWith(slot+':')||k==='m'+slot)this.bad.delete(k);if(this.job&&(this.job.slot===slot||this.job.maker===slot))this.job=null}
  // the match is over: the worker dies, and with it every voice print
  end(){this.w?.terminate();this.w=null;this.busy=null;this.job=null;this.prints.clear();this.turn=(this.turn||0)+1}
  wipe(){this.end();this.bad.clear();this.fails.clear()}
}
