// One lobby. Players only ever talk to this relay, never to each other, so nobody can see anyone else's IP address.
// It is also the referee: it decides who hosts, which level may be played, who is wounded, and who gets removed.
export const PROTO=2,MAX=8,FIELDS=26;
const LIM={speed:9,rise:9.2,fall:36,reach:1.78,kick:10,decay:.35,tele:3.4};
const enc=new TextEncoder(),dec=new TextDecoder();
export const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export const sha=async s=>b64(await crypto.subtle.digest('SHA-256',enc.encode(s))).slice(0,22);
export const cleanName=s=>String(s??'').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-]/gu,'').replace(/\s+/g,' ').trim().slice(0,16)||'Wanderer';
export const cleanColor=s=>/^#[0-9a-f]{6}$/i.test(s)?s.toLowerCase():'#e0b92e';
// progress is signed here, so an edited save file simply stops being valid
export class Signer{constructor(raw){this.raw=raw;this.k=crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])}
  async make(uid,top,at=Date.now()){const p=b64(enc.encode(JSON.stringify([uid,top,at])));return p+'.'+b64(await crypto.subtle.sign('HMAC',await this.k,enc.encode(p)))}
  async read(tok,uid){try{const [p,s]=String(tok).split('.');if(!await crypto.subtle.verify('HMAC',await this.k,unb64(s),enc.encode(p)))return null;const [u,top,at]=JSON.parse(dec.decode(unb64(p)));return u===uid?{top,at}:null}catch{return null}}
  // solo progress: one level at a time, and never faster than a person could play
  async advance(uid,tok,level){const c=tok?await this.read(tok,uid):{top:0,at:0};if(!c)return{error:'bad token'};if(!Number.isInteger(level)||level<0||level>99||level>c.top)return{error:'locked'};if(level<c.top)return{tok,top:c.top};if(Date.now()-c.at<12000)return{error:'too fast'};const top=Math.min(100,level+1);return{tok:await this.make(uid,top),top}}}
class Bucket{constructor(rate,cap){this.r=rate;this.c=this.v=cap;this.t=Date.now()}take(n=1){const t=Date.now();this.v=Math.min(this.c,this.v+(t-this.t)/1000*this.r);this.t=t;if(this.v<n)return false;this.v-=n;return true}}
export class Room{
  constructor({code,signer,onChange=()=>{}}){this.code=code;this.signer=signer;this.onChange=onChange;this.P=new Map();this.pub=false;this.lv=-1;this.sd=1;this.sp=null;this.lvAt=Date.now();this.items=new Set();this.bans=new Map();this.host=-1}
  get size(){return this.P.size}
  info(){const h=this.P.get(this.host);return{code:this.code,pub:this.pub,players:this.P.size,max:MAX,lv:this.lv,host:h?.n||''}}
  send(p,o){try{p.sock.send(typeof o==='string'?o:o instanceof Uint8Array?o:JSON.stringify(o))}catch{}}
  all(o,but=null){const s=JSON.stringify(o);for(const p of this.P.values())if(p!==but)this.send(p,s)}
  refuse(sock,why,x={}){try{sock.send(JSON.stringify({k:'no',why,...x}));sock.close(4000,why)}catch{}}
  // sock: {send,close}; net: an opaque per-network key used only for bans and connection limits, never sent to anyone
  async open(sock,hello,{pub=false,net='',fresh=false}={}){
    if(hello?.v!==PROTO)return this.refuse(sock,'version');if(typeof hello.id!=='string'||hello.id.length<20||hello.id.length>80)return this.refuse(sock,'bad hello');
    const uid=await sha(hello.id),now=Date.now();for(const [k,t] of this.bans)if(t<now)this.bans.delete(k);if(this.bans.has(uid)||net&&this.bans.has('n'+net))return this.refuse(sock,'banned');
    if(fresh&&this.P.size)return this.refuse(sock,'taken');if(this.P.size>=MAX)return this.refuse(sock,'full');if(net&&[...this.P.values()].filter(p=>p.net===net).length>=6)return this.refuse(sock,'too many connections');
    for(const p of [...this.P.values()])if(p.uid===uid)this.drop(p.slot,'joined from another window');
    const c=hello.tok?await this.signer.read(hello.tok,uid):null,top=c?.top??0,tok=c?hello.tok:await this.signer.make(uid,0,0);if(this.P.size>=MAX)return this.refuse(sock,'full');if(this.P.size===0){this.pub=!!pub;this.lv=-1;this.items.clear();this.host=-1}if(this.lv>top)return this.refuse(sock,'locked',{lv:this.lv,top});
    let slot=0;while(this.P.has(slot))slot++;const p={slot,uid,sock,net,n:cleanName(hello.n),c:cleanColor(hello.c),b:String(hello.b||'').slice(0,20),top,tok,at:now,pose:null,hp:0,inv:0,score:0,sT:now,why:{},grace:now+9000,ev:new Bucket(8,30),pk:new Bucket(26,90),vo:new Bucket(60,160),votes:new Set(),flags:new Map(),clock:null,downAt:0};
    const h=this.P.get(this.host);if(h&&p.b!==h.b)return this.refuse(sock,'build');
    this.P.set(slot,p);if(!h)this.host=slot;
    this.send(p,{k:'hi',slot,uid,host:this.host,code:this.code,pub:this.pub,lv:this.lv,sd:this.sd,top,tok:p.tok,peers:[...this.P.values()].filter(q=>q!==p).map(q=>this.card(q)),items:[...this.items]});this.all({k:'join',p:this.card(p)},p);this.onChange();return p}
  card(p){return{slot:p.slot,uid:p.uid,n:p.n,c:p.c,top:p.top,hp:p.hp}}
  drop(slot,why='',ban=0){const p=this.P.get(slot);if(!p)return;this.P.delete(slot);if(ban){const t=Date.now()+ban*36e5;this.bans.set(p.uid,t);if(p.net)this.bans.set('n'+p.net,Math.min(t,Date.now()+36e5))}if(why){this.send(p,{k:'no',why});this.all({k:'kick',slot,why,n:p.n})}else this.all({k:'leave',slot});try{p.sock.close(4001,why||'bye')}catch{}
    for(const q of this.P.values()){q.votes.delete(p.uid);q.flags.delete(p.uid)}if(this.host===slot){let b=null;for(const q of this.P.values())if(!b||q.at<b.at)b=q;this.host=b?b.slot:-1;if(b)this.all({k:'host',slot:b.slot})}this.onChange()}
  flag(p,why,w){const now=Date.now();p.score=Math.max(0,p.score-(now-p.sT)/1000*LIM.decay)+w;p.sT=now;p.why[why]=(p.why[why]||0)+1;if(p.score>=LIM.kick)this.drop(p.slot,'cheating: '+Object.entries(p.why).sort((a,b)=>b[1]-a[1])[0][0],6)}
  async message(p,data){if(!this.P.has(p.slot)||this.P.get(p.slot)!==p)return;
    if(typeof data==='string'){if(data.length>6000)return this.flag(p,'malformed data',4);if(!p.ev.take())return this.flag(p,'message flood',.6);let d;try{d=JSON.parse(data)}catch{return this.flag(p,'malformed data',4)}if(!d||typeof d!=='object')return this.flag(p,'malformed data',4);return this.control(p,d)}
    this.binary(p,data instanceof Uint8Array?data:new Uint8Array(data))}
  async control(p,d){const isHost=p.slot===this.host,now=Date.now();switch(d.k){
    case'ping':return this.send(p,{k:'pong',t:d.t});
    case'me':p.n=cleanName(d.n);p.c=cleanColor(d.c);this.all({k:'me',slot:p.slot,n:p.n,c:p.c});return this.onChange();
    case'pub':if(isHost){this.pub=!!d.v;this.all({k:'pub',v:this.pub});this.onChange()}return;
    case'lv':{ // the host starts a level; everybody present must have unlocked it
      if(!isHost)return this.flag(p,'fake host',4);const n=d.n|0;if(n<-1||n>99)return;const sp=Array.isArray(d.sp)&&d.sp.length===3&&d.sp.every(Number.isFinite)?d.sp:null;
      if(n>=0){const low=Math.min(...[...this.P.values()].map(q=>q.top));if(n>low)return this.send(p,{k:'locked',n,low})}
      this.lv=n;this.sd=d.sd>>>0;this.sp=sp;this.lvAt=now;this.items.clear();for(const q of this.P.values()){q.hp=0;q.inv=now+6000;q.grace=now+12000;q.last=null;q.pose=null;q.downAt=0}this.all({k:'lv',n,sd:this.sd});return this.onChange()}
    case'sp':if(isHost&&Array.isArray(d.v)&&d.v.length===3&&d.v.every(Number.isFinite))this.sp=d.v;return;
    case'done':{ // the host reports a level finished: everyone in the room earns the next one
      if(!isHost)return this.flag(p,'fake host',4);if(this.lv<0||now-this.lvAt<12000)return;const nx=Math.min(100,this.lv+1);for(const q of [...this.P.values()])if(q.top<nx&&q.top===this.lv){q.top=nx;q.tok=await this.signer.make(q.uid,nx);this.send(q,{k:'tok',tok:q.tok,top:nx})}this.lvAt=now;return this.all({k:'done',n:this.lv})}
    case'hit':{ // wounds are kept here, not on the player's own machine
      if(!isHost)return this.flag(p,'fake host',4);const t=this.P.get(d.to|0);if(!t||now<t.inv||now<t.grace-9000)return;t.inv=now+3000;if(t.hp===0){t.hp=1;this.all({k:'hp',slot:t.slot,v:1,m:d.m|0})}else{t.hp=0;t.inv=now+7000;t.downAt=now;t.grace=now+6500;this.all({k:'hp',slot:t.slot,v:2,m:d.m|0})}return}
    case'it':{const i=d.i|0;if(i<0||i>11||this.items.has(i)||!p.pose)return;this.items.add(i);p.hp=0;this.all({k:'it',i,slot:p.slot});return this.all({k:'hp',slot:p.slot,v:0})}
    case'down':if(now-p.downAt>3000){p.downAt=now;p.hp=0;p.grace=now+6000;p.inv=now+4000}return;
    case'vote':{const t=this.P.get(d.slot|0);if(!t||t===p)return;t.votes.add(p.uid);if(isHost&&!this.pub||t.votes.size>=2&&t.votes.size>(this.P.size-1)/2)this.drop(t.slot,'voted out',1);return}
    case'flag':{const t=this.P.get(d.slot|0);if(!t||t===p||t.slot===this.host&&this.P.size<3)return;t.flags.set(p.uid,now);let c=0;for(const x of t.flags.values())if(now-x<60000)c++;if(c>=2&&c>=Math.ceil((this.P.size-1)/2))this.drop(t.slot,'cheating: '+String(d.why||'').replace(/[^a-z \-]/gi,'').slice(0,24),6);return}
    case'e':{if(!d.d||typeof d.d!=='object'||typeof d.d.k!=='string')return this.flag(p,'malformed data',2);const o={k:'e',f:p.slot,d:d.d};if(d.to!=null){const t=this.P.get(d.to|0);if(t)this.send(t,o)}else this.all(o,p);return}
    default:return this.flag(p,'malformed data',1)}}
  // binary frames are lists of [type u8][length u16][payload]; type 1 pose, 2 monsters (host), 3 voice
  binary(p,u){if(u.length>9000||!p.pk.take())return this.flag(p,'packet flood',.4);const dv=new DataView(u.buffer,u.byteOffset,u.byteLength),out=[],vo=[];let o=0;while(o+3<=u.length){const t=u[o],l=dv.getUint16(o+1,true);if(o+3+l>u.length)return this.flag(p,'malformed data',3);const body=u.subarray(o+3,o+3+l);
      if(t===1){if(l!==FIELDS*4)return this.flag(p,'malformed data',3);const f=new Float32Array(FIELDS);new Uint8Array(f.buffer).set(body);if(this.pose(p,f))out.push([1,body]);if(!this.P.has(p.slot))return}
      else if(t===2){if(p.slot!==this.host)return this.flag(p,'fake host',3);if(l<=4*(4+12*8))out.push([2,body])}
      else if(t===3){if(l<=700&&p.vo.take())vo.push([3,body])}else return this.flag(p,'malformed data',2);o+=3+l}
    if(!out.length&&!vo.length)return;const A=pack(p.slot,out),B=vo.length?pack(p.slot,[...out,...vo]):A;for(const q of this.P.values()){if(q===p)continue;const hear=vo.length&&(this.lv<0||p.pose&&q.pose&&p.pose[2]===q.pose[2]&&Math.hypot(p.pose[4]-q.pose[4],p.pose[5]-q.pose[5],p.pose[6]-q.pose[6])<26);const m=hear?B:A;if(m.length)this.send(q,m)}}
  pose(p,f){const now=Date.now();for(let i=0;i<FIELDS;i++)if(!Number.isFinite(f[i])||Math.abs(f[i])>1e7){this.flag(p,'malformed data',3);return false}if(f[2]!==this.lv)return false;const h=[f[4],f[5],f[6]];
    const ql=Math.hypot(f[7],f[8],f[9],f[10]);if(ql<.9||ql>1.1){this.flag(p,'malformed data',2);return false}for(const o of [11,18]){const d=Math.hypot(f[o]-h[0],f[o+1]-h[1],f[o+2]-h[2]);if(d>LIM.reach){this.flag(p,'long arms',d>LIM.reach+.6?2:.7);return false}}
    const L=p.last,ok=now<p.grace,atSpawn=!this.sp||Math.hypot(h[0]-this.sp[0],h[1]-this.sp[1],h[2]-this.sp[2])<8;
    const lead=f[1]-now/1000;if(!p.clock||ok)p.clock={from:now,max:lead,prev:null,run:0};else{const k=p.clock;k.max=Math.max(k.max,lead);if(now-k.from>4000){if(k.prev!==null&&k.max-k.prev>.4){if(++k.run>=2)this.flag(p,'speed hack',6)}else k.run=0;k.prev=k.max;k.max=-1e9;k.from=now}}
    if(L){if(f[0]<=L[0])return false;const dt=Math.max(.012,Math.min(1.5,f[1]-L[1])),dx=h[0]-L[4],dy=h[1]-L[5],dz=h[2]-L[6],g=Math.hypot(dx,dz);if(ok){if(g>4.5&&!atSpawn)this.flag(p,'teleport',4)}else{if(g>LIM.tele+LIM.speed*dt){if(!atSpawn){this.flag(p,'teleport',4);p.last=f;return false}}else{if(g>LIM.speed*dt+.38)this.flag(p,'speed',.9);if(dy>LIM.rise*dt+.38)this.flag(p,'super jump',.9)}}}
    if(p.downAt&&now-p.downAt>5500&&this.lv>=0){if(!atSpawn&&now-p.downAt<9000&&L&&!p.back)this.flag(p,'god mode',5);if(atSpawn)p.back=1;if(now-p.downAt>9000){p.downAt=0;p.back=0}}else if(p.downAt&&atSpawn)p.back=1;
    p.last=f;p.pose=f;return true}
}
function pack(slot,a){let n=0;for(const [,b] of a)n+=4+b.length;const u=new Uint8Array(n);let o=0;for(const [t,b] of a){u[o]=t;u[o+1]=slot;u[o+2]=b.length&255;u[o+3]=b.length>>8;u.set(b,o+4);o+=4+b.length}return u}
export class Directory{constructor(){this.m=new Map()}put(i){if(!i.players||!i.pub)this.m.delete(i.code);else this.m.set(i.code,{...i,at:Date.now()})}list(){const t=Date.now();for(const [k,v] of this.m)if(t-v.at>75000)this.m.delete(k);return[...this.m.values()].sort((a,b)=>b.players-a.players).slice(0,40).map(({at,pub,...i})=>i)}}
export const okCode=c=>/^[A-Z0-9]{4,10}$/.test(c);
export const okOrigin=(o,list)=>{if(!o)return false;try{const h=new URL(o);return h.hostname==='localhost'||h.hostname==='127.0.0.1'||String(list||'').split(',').map(s=>s.trim()).filter(Boolean).includes(h.origin)}catch{return false}};
