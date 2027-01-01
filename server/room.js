// One lobby. Players only ever talk to this relay, never to each other, so nobody can see anyone else's IP address.
// It is also the referee: it decides who hosts, which level may be played, who is wounded, and who gets removed.
// levels 0 to LAST; having finished them all counts as DONE
export const PROTO=2,MAX=8,FIELDS=26,LAST=10,DONE=LAST+1;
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
  async progress(tok,uid){const c=await this.read(tok,uid);return c&&Number.isInteger(c.top)?{...c,top:Math.min(DONE,c.top)}:null}
  // solo progress: one level at a time, and never faster than a person could play
  async advance(uid,tok,level){const c=tok?await this.progress(tok,uid):{top:0,at:0};if(!c)return{error:'bad token'};if(!Number.isInteger(level)||level<0||level>LAST||level>c.top)return{error:'locked'};if(level<c.top)return{tok,top:c.top};if(Date.now()-c.at<12000)return{error:'too fast'};const top=Math.min(DONE,level+1);return{tok:await this.make(uid,top),top}}}
// Who owns the game, and who is banned from it. store: {get,put,delete,list(prefix) -> Map}
// The owner's code itself is never written down here, only its fingerprint. Each code works once, for one account.
const FOREVER=8e15;
export class Registry{constructor(store,signer,hash){this.s=store;this.g=signer;this.h=[].concat(hash||[]).flatMap(x=>String(x).split(',')).filter(Boolean);this.k='own:'+this.h.map(x=>x.slice(0,6)).join('');this.tries=new Bucket(.5,20)}
  async claim(id,code,tok){if(typeof id!=='string'||id.length<20||id.length>80||!this.h.length)return{error:'no'};const uid=await sha(id);if(tok)return await this.isOwner(uid,tok)?{tok}:{error:'no'};if(!this.tries.take())return{error:'slow down'};const c=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length<16||c.length>40)return{error:'no'};const f=await sha('owner:'+c);if(!this.h.includes(f))return{error:'no'};const t={tok:await this.g.make(uid,this.k)};
    // one code, one account, once
    const by=await this.s.get('once:'+f);if(by&&by!==uid)return{error:'used'};const l=await this.s.get(this.k)||[];if(!by)await this.s.put('once:'+f,uid);if(!l.includes(uid)){l.push(uid);await this.s.put(this.k,l)}return t}
  async isOwner(uid,tok){if(!tok||!this.h.length)return false;const k=this.k,c=await this.g.read(tok,uid);return c?.top===k&&(await this.s.get(k)||[]).includes(uid)}
  // network fingerprints are scrambled again with the server's private key before they are stored, and expire after a day
  async net(n){return n?await sha(b64(this.g.raw)+n):''}
  async banned(uid,net){const now=Date.now(),b=await this.s.get('ban:'+uid);if(b){if(b.until>now)return true;await this.s.delete('ban:'+uid)}const k='bnet:'+await this.net(net),n=net&&await this.s.get(k);if(n){if(n.until>now)return true;await this.s.delete(k)}return false}
  async ban({uid,net,n,hours}){const now=Date.now(),until=hours?now+Math.min(8760,Math.max(1,hours))*36e5:FOREVER;await this.s.put('ban:'+uid,{n,until,at:now,net:await this.net(net)});if(net)await this.s.put('bnet:'+await this.net(net),{until:Math.min(until,now+864e5)})}
  async unban(uid){const b=await this.s.get('ban:'+uid);await this.s.delete('ban:'+uid);if(b?.net)await this.s.delete('bnet:'+b.net)}
  async bans(){const now=Date.now(),o=[];for(const [k,b] of await this.s.list('ban:'))if(b.until>now)o.push({uid:k.slice(4),n:b.n,left:b.until>=FOREVER?0:Math.ceil((b.until-now)/36e5),at:b.at});return o.sort((a,b)=>b.at-a.at).slice(0,40)}
  async call(op,a){const f={claim:'claim',isOwner:'isOwner',banned:'banned',ban:'ban',unban:'unban',bans:'bans'}[op];return f?this[f](...a):null}}
// what the owner may change about how a player looks or sounds, and about the level itself: name -> highest value allowed
const FX={god:1,hide:1,morph:1,big:1,size:3,hat:8,suit:5,pitch:3,glow:1},SELF=['god','hide','morph','size','hat','suit','glow'];
const WORLD={grav:2,light:4,wx:10,fog:3,mspd:4,msize:2,slow:1,mus:16,mfree:1};
export const cleanSay=s=>String(s??'').normalize('NFKC').replace(/[^\p{L}\p{N} .,!?'":;()+=\-]/gu,'').replace(/\s+/g,' ').trim().slice(0,80);
const within=(v,max)=>{v|=0;return v>=0&&v<=max?v:0};
const NOREG={isOwner:async()=>false,banned:async()=>false,ban:async()=>{},unban:async()=>{},bans:async()=>[]};
class Bucket{constructor(rate,cap){this.r=rate;this.c=this.v=cap;this.t=Date.now()}take(n=1){const t=Date.now();this.v=Math.min(this.c,this.v+(t-this.t)/1000*this.r);this.t=t;if(this.v<n)return false;this.v-=n;return true}}
export class Room{
  constructor({code,signer,reg=NOREG,onChange=()=>{}}){this.reg=reg;this.mutes=new Map();this.moon=false;this.w={};this.shut=false;this.code=code;this.signer=signer;this.onChange=onChange;this.P=new Map();this.pub=false;this.lv=-1;this.sd=1;this.sp=null;this.lvAt=Date.now();this.items=new Set();this.bans=new Map();this.host=-1}
  get size(){return this.P.size}
  info(){const h=this.P.get(this.host);return{code:this.code,pub:this.pub,players:this.P.size,max:MAX,lv:this.lv,host:h?.n||''}}
  send(p,o){try{p.sock.send(typeof o==='string'?o:o instanceof Uint8Array?o:JSON.stringify(o))}catch{}}
  all(o,but=null){const s=JSON.stringify(o);for(const p of this.P.values())if(p!==but)this.send(p,s)}
  refuse(sock,why,x={}){try{sock.send(JSON.stringify({k:'no',why,...x}));sock.close(4000,why)}catch{}}
  // sock: {send,close}; net: an opaque per-network key used only for bans and connection limits, never sent to anyone
  async open(sock,hello,{pub=false,net='',fresh=false}={}){
    if(hello?.v!==PROTO)return this.refuse(sock,'version');if(typeof hello.id!=='string'||hello.id.length<20||hello.id.length>80)return this.refuse(sock,'bad hello');
    const uid=await sha(hello.id),now=Date.now();for(const [k,t] of this.bans)if(t<now)this.bans.delete(k);const own=!!hello.own&&await this.reg.isOwner(uid,hello.own);if(!own&&(this.bans.has(uid)||net&&this.bans.has('n'+net)||await this.reg.banned(uid,net)))return this.refuse(sock,'banned');
    if(this.shut&&this.P.size&&!own)return this.refuse(sock,'shut');if(fresh&&this.P.size)return this.refuse(sock,'taken');if(this.P.size>=MAX)return this.refuse(sock,'full');if(net&&[...this.P.values()].filter(p=>p.net===net).length>=6)return this.refuse(sock,'too many connections');
    for(const p of [...this.P.values()])if(p.uid===uid)this.drop(p.slot,'joined from another window');
    const c=hello.tok?await this.signer.progress(hello.tok,uid):null,top=c?.top??0,tok=c?hello.tok:await this.signer.make(uid,0,0);if(this.P.size>=MAX)return this.refuse(sock,'full');if(this.P.size===0){this.shut=false;this.w={};this.pub=!!pub;this.lv=-1;this.items.clear();this.host=-1}if(this.lv>top&&!own)return this.refuse(sock,'locked',{lv:this.lv,top});
    let slot=0;while(this.P.has(slot))slot++;const p={slot,uid,sock,net,n:cleanName(hello.n),c:cleanColor(hello.c),b:String(hello.b||'').slice(0,20),top,tok,at:now,pose:null,hp:0,inv:0,score:0,sT:now,why:{},grace:now+9000,ev:new Bucket(8,30),pk:new Bucket(26,90),vo:new Bucket(60,160),votes:new Set(),flags:new Map(),clock:null,downAt:0,own,fx:{},free:0,mute:this.mutes.get(uid)||0,scared:0};
    const h=this.P.get(this.host);if(h&&p.b!==h.b)return this.refuse(sock,'build');
    this.P.set(slot,p);if(!h)this.host=slot;
    this.send(p,{k:'hi',slot,uid,host:this.host,code:this.code,pub:this.pub,lv:this.lv,sd:this.sd,top,tok:p.tok,peers:[...this.P.values()].filter(q=>q!==p).map(q=>this.card(q)),items:[...this.items],own:own?1:0,moon:this.moon?1:0,w:this.w,shut:this.shut?1:0});if(p.mute>now)this.send(p,{k:'mut',m:p.mute>=FOREVER?-1:Math.ceil((p.mute-now)/6e4)});this.all({k:'join',p:this.card(p)},p);this.onChange();return p}
  card(p){return{slot:p.slot,uid:p.uid,n:p.n,c:p.c,top:p.own?DONE:p.top,hp:p.hp,own:p.own?1:0,fx:p.fx,mt:p.mute>Date.now()?1:0}}
  drop(slot,why='',ban=0){const p=this.P.get(slot);if(!p)return;this.P.delete(slot);if(ban){const t=Date.now()+ban*36e5;this.bans.set(p.uid,t);if(p.net)this.bans.set('n'+p.net,Math.min(t,Date.now()+36e5))}if(why){this.send(p,{k:'no',why});this.all({k:'kick',slot,why,n:p.n})}else this.all({k:'leave',slot});try{p.sock.close(4001,why||'bye')}catch{}
    for(const q of this.P.values()){q.votes.delete(p.uid);q.flags.delete(p.uid)}if(this.host===slot){let b=null;for(const q of this.P.values())if(!b||q.at<b.at)b=q;this.host=b?b.slot:-1;if(b)this.all({k:'host',slot:b.slot})}this.onChange()}
  flag(p,why,w){if(p.own)return;const now=Date.now();p.score=Math.max(0,p.score-(now-p.sT)/1000*LIM.decay)+w;p.sT=now;p.why[why]=(p.why[why]||0)+1;if(p.score>=LIM.kick)this.drop(p.slot,'cheating: '+Object.entries(p.why).sort((a,b)=>b[1]-a[1])[0][0],6)}
  async message(p,data){if(!this.P.has(p.slot)||this.P.get(p.slot)!==p)return;
    if(typeof data==='string'){if(data.length>6000)return this.flag(p,'malformed data',4);if(!p.own&&!p.ev.take())return this.flag(p,'message flood',.6);let d;try{d=JSON.parse(data)}catch{return this.flag(p,'malformed data',4)}if(!d||typeof d!=='object')return this.flag(p,'malformed data',4);return this.control(p,d)}
    this.binary(p,data instanceof Uint8Array?data:new Uint8Array(data))}
  begin(n,sd,sp=null){const now=Date.now();this.lv=n;this.sd=sd>>>0;this.sp=sp;this.lvAt=now;this.moon=false;this.w={};this.items.clear();for(const q of this.P.values()){q.hp=0;q.inv=now+6000;q.grace=now+12000;q.last=null;q.pose=null;q.downAt=0}this.all({k:'lv',n,sd:this.sd});this.onChange()}
  // everything the owner panel can do to other people happens here, and only for a connection whose owner pass was checked
  async owner(p,d){const now=Date.now(),t=this.P.get(d.slot|0),on=t&&t!==p&&!t.own;switch(d.c){
    case'kick':if(on){this.bans.set(t.uid,now+6e4);this.drop(t.slot,'removed by the owner')}return;
    case'ban':if(on){await this.reg.ban({uid:t.uid,net:t.net===p.net?'':t.net,n:t.n,hours:d.h|0});this.drop(t.slot,'banned by the owner')}return;
    case'mute':if(on){const m=d.m|0,u=m>0?now+Math.min(m,1440)*6e4:FOREVER;t.mute=u;this.mutes.set(t.uid,u);this.send(t,{k:'mut',m:m>0?m:-1});this.send(p,{k:'mt',slot:t.slot,v:1})}return;
    case'unmute':if(on){t.mute=0;this.mutes.delete(t.uid);this.send(t,{k:'mut',m:0});this.send(p,{k:'mt',slot:t.slot,v:0})}return;
    case'bans':return this.send(p,{k:'bans',l:await this.reg.bans()});
    case'unban':await this.reg.unban(String(d.uid).slice(0,40));return this.send(p,{k:'bans',l:await this.reg.bans()});
    case'lv':{const n=d.n|0;if(n>=-2&&n<=LAST)this.begin(n,d.sd);return}
    case'solve':if(this.lv>=0){const h=this.P.get(this.host);if(h)this.send(h,{k:'tr',c:'solve'})}return;
    case'self':for(const k of SELF)if(k in d)p.fx[k]=within(d[k],FX[k]);return this.all({k:'fx',slot:p.slot,fx:p.fx});
    // looks, voice and protection of somebody else, or of everybody
    case'fx':{const k=String(d.key);if(!Object.hasOwn(FX,k)||k==='hide')return;for(const q of this.aim(d.slot,p)){q.fx[k]=within(d.v,FX[k]);this.all({k:'fx',slot:q.slot,fx:q.fx})}return}
    case'heal':{const l=d.slot===-1?[...this.P.values()]:t?[t]:[];for(const q of l){q.hp=0;q.inv=Math.max(q.inv,now+3000);this.all({k:'hp',slot:q.slot,v:0,m:0})}return}
    case'top':if(t&&!t.own){const n=d.n===-1?Math.min(DONE,t.top+1):Math.min(DONE,Math.max(0,d.n|0));t.top=n;t.tok=await this.signer.make(t.uid,n);this.send(t,{k:'tok',tok:t.tok,top:n});this.stat(p)}return;
    case'host':if(t&&t.slot!==this.host){this.host=t.slot;this.all({k:'host',slot:t.slot});this.onChange()}return;
    case'pub':this.pub=!!d.v;this.all({k:'pub',v:this.pub});return this.onChange();
    case'shut':this.shut=!!d.v;return this.send(p,{k:'shut',v:this.shut?1:0});
    case'each':for(const q of this.aim(-1,p))await this.owner(p,{c:d.a==='kick'?'kick':d.a==='mute'?'mute':'unmute',slot:q.slot,m:0});return;
    case'say':{const x=cleanSay(d.t);if(!x)return;const o={k:'say',t:x,one:t&&t!==p?1:0};if(t&&t!==p)this.send(t,o);else this.all(o);return}
    case'world':{const k=String(d.key);if(!Object.hasOwn(WORLD,k))return;const v=within(d.v,WORLD[k]);if(v)this.w[k]=v;else delete this.w[k];if(k==='grav')this.moon=v===1;for(const q of this.P.values())q.free=Math.max(q.free,now+(k==='grav'||k==='slow'?4000:0));return this.all({k:'w',w:this.w})}
    case'items':this.items.clear();return this.all({k:'items'});
    case'mon':{const h=this.P.get(this.host);if(h&&['call','add','less','away','wake'].includes(d.v))this.send(h,{k:'tr',c:'mon',v:d.v,slot:p.slot});return}
    case'stat':return this.stat(p);
    case'mix':{const l=this.aim(-1,p,true).filter(q=>q.pose);if(l.length<2)return;const at=l.map(q=>[q.pose[4],q.pose[5],q.pose[6]]);l.forEach((q,i)=>{q.free=now+4000;this.all({k:'tr',c:'bring',slot:q.slot,v:at[(i+1)%l.length]})});return}
    case'moon':this.moon=!!d.v;if(this.moon)this.w.grav=1;else delete this.w.grav;return this.all({k:'tr',c:'moon',v:this.moon?1:0});
    case'dark':return this.all({k:'tr',c:'dark'});
    case'tr':{const all=d.slot===-1?[...this.P.values()].filter(q=>q!==p&&!q.own):t?[t]:[];for(const q of all){
      if(d.t==='big'){q.fx.big=q.fx.big?0:1;this.all({k:'fx',slot:q.slot,fx:q.fx});continue}if(q===p)continue;
      if(d.t==='fling'){q.free=now+7000;this.all({k:'tr',c:'fling',slot:q.slot})}else if(d.t==='bring'){if(!p.pose)return;q.free=now+4000;this.all({k:'tr',c:'bring',slot:q.slot,v:[p.pose[4],p.pose[5],p.pose[6]]})}
      else if(d.t==='freeze')this.all({k:'tr',c:'freeze',slot:q.slot});
      // seen by everybody, or felt by one: some of these also change how that player moves, so the movement checks stand back
      else if(d.t==='float'||d.t==='ice'||d.t==='heavy'){q.free=now+13000;this.all({k:'tr',c:d.t,slot:q.slot})}else if(d.t==='spot'||d.t==='confetti')this.all({k:'tr',c:d.t,slot:q.slot});
      else if(d.t==='turn'||d.t==='blind'||d.t==='ghost'||d.t==='steps'||d.t==='whisper'||d.t==='knock')this.send(q,{k:'tr',c:d.t,slot:q.slot});else if(d.t==='scare'){if(now<q.scared)continue;q.scared=now+8000;this.send(q,{k:'tr',c:'scare',slot:q.slot})}else if(d.t==='hunt'){const h=this.P.get(this.host);if(h)this.send(h,{k:'tr',c:'hunt',slot:q.slot})}}return}}}
  aim(slot,p,self=false){if(slot===-1)return[...this.P.values()].filter(q=>self||q!==p&&!q.own);const t=this.P.get(slot|0);return t&&(t===p||!t.own)?[t]:[]}
  stat(p){const now=Date.now();this.send(p,{k:'stat',shut:this.shut?1:0,pub:this.pub?1:0,l:[...this.P.values()].map(q=>({slot:q.slot,top:q.own?DONE:q.top,min:Math.floor((now-q.at)/6e4),warn:+Math.max(0,q.score-(now-q.sT)/1000*LIM.decay).toFixed(1),why:Object.entries(q.why).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(', '),mute:q.mute>=FOREVER?-1:q.mute>now?Math.ceil((q.mute-now)/6e4):0}))})}
  async control(p,d){const isHost=p.slot===this.host,now=Date.now();switch(d.k){
    case'ping':return this.send(p,{k:'pong',t:d.t});
    case'me':p.n=cleanName(d.n);p.c=cleanColor(d.c);this.all({k:'me',slot:p.slot,n:p.n,c:p.c});return this.onChange();
    case'pub':if(isHost){this.pub=!!d.v;this.all({k:'pub',v:this.pub});this.onChange()}return;
    case'own':return p.own?this.owner(p,d):this.flag(p,'fake owner',6);
    case'lv':{ // the host starts a level; everybody present must have unlocked it
      if(!isHost)return this.flag(p,'fake host',4);const n=d.n|0;if(n<-2||n>LAST)return;const sp=Array.isArray(d.sp)&&d.sp.length===3&&d.sp.every(Number.isFinite)?d.sp:null;
      if(n!==-1){const low=Math.min(...[...this.P.values()].map(q=>q.own?DONE:q.top));if((n===-2?DONE:n)>low)return this.send(p,{k:'locked',n,low})}
      return this.begin(n,d.sd,sp)}
    case'sp':if(isHost&&Array.isArray(d.v)&&d.v.length===3&&d.v.every(Number.isFinite))this.sp=d.v;return;
    case'done':{ // the host reports a level finished: everyone in the room earns the next one
      if(!isHost)return this.flag(p,'fake host',4);if(this.lv<0||now-this.lvAt<12000)return;const nx=Math.min(DONE,this.lv+1);for(const q of [...this.P.values()])if(q.top<nx&&q.top===this.lv){q.top=nx;q.tok=await this.signer.make(q.uid,nx);this.send(q,{k:'tok',tok:q.tok,top:nx})}this.lvAt=now;return this.all({k:'done',n:this.lv})}
    case'hit':{ // wounds are kept here, not on the player's own machine
      if(!isHost)return this.flag(p,'fake host',4);const t=this.P.get(d.to|0);if(!t||t.fx.god||now<t.inv||now<t.grace-9000)return;t.inv=now+3000;if(t.hp===0){t.hp=1;this.all({k:'hp',slot:t.slot,v:1,m:d.m|0})}else{t.hp=0;t.inv=now+7000;t.downAt=now;t.grace=now+6500;this.all({k:'hp',slot:t.slot,v:2,m:d.m|0})}return}
    case'it':{const i=d.i|0;if(i<0||i>11||this.items.has(i)||!p.pose)return;this.items.add(i);p.hp=0;this.all({k:'it',i,slot:p.slot});return this.all({k:'hp',slot:p.slot,v:0})}
    case'down':if(now-p.downAt>3000){p.downAt=now;p.hp=0;p.grace=now+6000;p.inv=now+4000}return;
    case'vote':{const t=this.P.get(d.slot|0);if(!t||t===p||t.own)return;t.votes.add(p.uid);if(isHost&&!this.pub||t.votes.size>=2&&t.votes.size>(this.P.size-1)/2)this.drop(t.slot,'voted out',1);return}
    case'flag':{const t=this.P.get(d.slot|0);if(!t||t===p||t.own||t.free>now-3000||t.slot===this.host&&this.P.size<3)return;t.flags.set(p.uid,now);let c=0;for(const x of t.flags.values())if(now-x<60000)c++;if(c>=2&&c>=Math.ceil((this.P.size-1)/2))this.drop(t.slot,'cheating: '+String(d.why||'').replace(/[^a-z \-]/gi,'').slice(0,24),6);return}
    case'e':{if(!d.d||typeof d.d!=='object'||typeof d.d.k!=='string')return this.flag(p,'malformed data',2);const o={k:'e',f:p.slot,d:d.d};if(d.to!=null){const t=this.P.get(d.to|0);if(t)this.send(t,o)}else this.all(o,p);return}
    default:return this.flag(p,'malformed data',1)}}
  // binary frames are lists of [type u8][length u16][payload]; type 1 pose, 2 monsters (host), 3 voice
  binary(p,u){if(u.length>9000||!p.pk.take())return this.flag(p,'packet flood',.4);const dv=new DataView(u.buffer,u.byteOffset,u.byteLength),out=[],vo=[];let o=0;while(o+3<=u.length){const t=u[o],l=dv.getUint16(o+1,true);if(o+3+l>u.length)return this.flag(p,'malformed data',3);const body=u.subarray(o+3,o+3+l);
      if(t===1){if(l!==FIELDS*4)return this.flag(p,'malformed data',3);const f=new Float32Array(FIELDS);new Uint8Array(f.buffer).set(body);if(this.pose(p,f)&&!p.fx.hide)out.push([1,body]);if(!this.P.has(p.slot))return}
      else if(t===2){if(p.slot!==this.host)return this.flag(p,'fake host',3);if(l<=4*(4+12*8))out.push([2,body])}
      else if(t===3){if(l<=700&&p.vo.take()&&!(p.mute>Date.now()))vo.push([3,body])}else return this.flag(p,'malformed data',2);o+=3+l}
    if(!out.length&&!vo.length)return;const A=pack(p.slot,out),B=vo.length?pack(p.slot,[...out,...vo]):A;for(const q of this.P.values()){if(q===p)continue;const hear=vo.length&&(this.lv<0||p.pose&&q.pose&&p.pose[2]===q.pose[2]&&Math.hypot(p.pose[4]-q.pose[4],p.pose[5]-q.pose[5],p.pose[6]-q.pose[6])<26);const m=hear?B:A;if(m.length)this.send(q,m)}}
  pose(p,f){const now=Date.now();for(let i=0;i<FIELDS;i++)if(!Number.isFinite(f[i])||Math.abs(f[i])>1e7){this.flag(p,'malformed data',3);return false}if(f[2]!==this.lv)return false;const h=[f[4],f[5],f[6]];if(p.own||now<p.free){p.last=p.pose=f;p.clock=null;return true}
    const ql=Math.hypot(f[7],f[8],f[9],f[10]);if(ql<.9||ql>1.1){this.flag(p,'malformed data',2);return false}for(const o of [11,18]){const d=Math.hypot(f[o]-h[0],f[o+1]-h[1],f[o+2]-h[2]);if(d>LIM.reach){this.flag(p,'long arms',d>LIM.reach+.6?2:.7);return false}}
    const L=p.last,ok=now<p.grace,atSpawn=!this.sp||Math.hypot(h[0]-this.sp[0],h[1]-this.sp[1],h[2]-this.sp[2])<8;
    const lead=f[1]-now/1000;if(!p.clock||ok)p.clock={from:now,max:lead,prev:null,run:0};else{const k=p.clock;k.max=Math.max(k.max,lead);if(now-k.from>4000){if(k.prev!==null&&k.max-k.prev>.4){if(++k.run>=2)this.flag(p,'speed hack',6)}else k.run=0;k.prev=k.max;k.max=-1e9;k.from=now}}
    if(L){if(f[0]<=L[0])return false;const dt=Math.max(.012,Math.min(1.5,f[1]-L[1])),dx=h[0]-L[4],dy=h[1]-L[5],dz=h[2]-L[6],g=Math.hypot(dx,dz);if(ok){if(g>4.5&&!atSpawn)this.flag(p,'teleport',4)}else{if(g>LIM.tele+LIM.speed*dt){if(!atSpawn){this.flag(p,'teleport',4);p.last=f;return false}}else{if(g>LIM.speed*dt+.38)this.flag(p,'speed',.9);if(dy>LIM.rise*dt+.38)this.flag(p,'super jump',.9)}}}
    if(p.downAt&&now-p.downAt>5500&&this.lv>=0){if(!atSpawn&&now-p.downAt<9000&&L&&!p.back)this.flag(p,'god mode',5);if(atSpawn)p.back=1;if(now-p.downAt>9000){p.downAt=0;p.back=0}}else if(p.downAt&&atSpawn)p.back=1;
    p.last=f;p.pose=f;return true}
}
function pack(slot,a){let n=0;for(const [,b] of a)n+=4+b.length;const u=new Uint8Array(n);let o=0;for(const [t,b] of a){u[o]=t;u[o+1]=slot;u[o+2]=b.length&255;u[o+3]=b.length>>8;u.set(b,o+4);o+=4+b.length}return u}
export class Directory{constructor(){this.m=new Map()}put(i){if(!i.players||!i.pub)this.m.delete(i.code);else this.m.set(i.code,{...i,at:Date.now()})}list(){const t=Date.now();for(const [k,v] of this.m)if(t-v.at>75000)this.m.delete(k);return[...this.m.values()].sort((a,b)=>b.players-a.players).slice(0,40).map(({at,pub,...i})=>i)}}
export const okCode=c=>/^[A-Z0-9]{1,10}$/.test(c);
export const okOrigin=(o,list)=>{if(!o)return false;try{const h=new URL(o);return h.hostname==='localhost'||h.hostname==='127.0.0.1'||String(list||'').split(',').map(s=>s.trim()).filter(Boolean).includes(h.origin)}catch{return false}};
