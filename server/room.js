// One lobby. Players only ever talk to this relay, never to each other, so nobody can see anyone else's IP address.
// It is also the referee: it decides who hosts, which level may be played, who is wounded, and who gets removed.
// levels 0 to LAST; having finished them all counts as DONE
import {Staff} from './staff.js';import {Bank} from './bank.js';import {mode,seizes} from '../src/rules.js';import {lootPlan,PAY,WAIT,IDLE,HOLD} from '../src/economy.js';
export const PROTO=3,MAX=8,FIELDS=26,LAST=10,DONE=LAST+1;
// raise this together with the text in src/terms.js, and everybody is asked again
export const TERMS=1;
const LIM={speed:9.3,rise:9.2,fall:36,reach:1.78,kick:10,decay:.35,tele:3.4};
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
// Everything that belongs to an account rather than to a lobby: who owns the game, who may play the beta, who agreed to which terms
// and when, who is banned or muted, and what the owner has done. store: {get,put,delete,list(prefix) -> Map}
// An account is the scrambled form of a secret that only the player's own save holds, so a new name or a new lobby changes nothing.
export const FOREVER=8e15;const ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',LOGS=400;
// beta codes that can be read out loud and remembered: a word and four figures, like MOTH 4821. With 9000 figures to each word, and a limit on tries, nobody guesses one
const WORDS='MOTH LAMP DOOR HALL RAIN DUST FOG BONE CROW WOLF FERN MOON STAR ROOK TIDE WELL GATE KEY BELL CLAY COAL CORD DEEP DUSK ECHO EMBER FANG FROST GHOST GLOW GRIM HAZE HOLLOW HUM IRON IVY LAKE LEAF MAZE MIST MOSS NIGHT OWL PINE PIPE POND RAVEN ROAD ROOT RUST SALT SAND SHADE SHED SILK SMOKE SNOW STAIR STONE STORM THORN TOWER TREE VINE VOID WAVE WAX WIND WIRE WOOD YARN ATTIC BRASS CABIN CANDLE CARPET CEILING CHAIR CLOCK CLOUD CORNER CRYPT DRAIN FENCE FLOOR FOREST HOTEL HOUSE LADDER LANTERN LEVEL METAL MIRROR MUSHROOM OCEAN OFFICE PAPER RIVER SHELF SIGNAL SPIDER TUNNEL VELVET WALL WHEAT WINDOW YELLOW'.split(' ').filter(w=>w.length>2&&w.length<7),rnd=n=>{const m=Math.floor(4294967296/n)*n;for(;;){const x=crypto.getRandomValues(new Uint32Array(1))[0];if(x<m)return x%n}},easy=()=>WORDS[rnd(WORDS.length)]+(1000+rnd(9000));
export const okUid=u=>typeof u==='string'&&/^[\w-]{22}$/.test(u);
const okId=id=>typeof id==='string'&&id.length>=20&&id.length<=80,plain=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');export const until=m=>{m=Math.floor(+m||0);return m>0?Date.now()+Math.min(m,525600)*6e4:FOREVER},left=u=>u>=FOREVER?0:Math.max(1,Math.ceil((u-Date.now())/6e4)),span=m=>!(m>0)?'for good':m<60?m+' min':m<1440?Math.round(m/60)+' h':Math.round(m/1440)+' d';
export class Registry{
  constructor(store,signer,hash,push=async()=>{}){this.s=store;this.g=signer;this.h=[].concat(hash||[]).flatMap(x=>String(x).split(',')).filter(Boolean);this.k='own:'+this.h.map(x=>x.slice(0,6)).join('');this.push=push;this.tries=new Bucket(.5,20);this.guess=new Bucket(8,300);this.net_=new Map();this.q=Promise.resolve();this.dir=null;this.staff=new Staff(this);this.bank=new Bank(this)}
  // one change at a time: two people entering the same code at the same moment are handled one after the other
  one(f){const r=this.q.then(f,f);this.q=r.catch(()=>{});return r}
  slow(net){if(!net)return false;if(this.net_.size>3000)this.net_.clear();let b=this.net_.get(net);if(!b)this.net_.set(net,b=new Bucket(.15,12));return !b.take()}
  // ---- the owner
  async claim(id,code,tok,net=''){if(!okId(id)||!this.h.length)return{error:'no'};const uid=await sha(id);if(tok)return await this.isOwner(uid,tok)?{tok}:{error:'no'};if(!this.tries.take()||this.slow(net))return{error:'slow down'};const c=plain(code);if(c.length<16||c.length>40)return{error:'no'};const f=await sha('owner:'+c);if(!this.h.includes(f))return{error:'no'};
    // one code, one account, once
    return this.one(async()=>{const by=await this.s.get('once:'+f);if(by&&by!==uid)return{error:'used'};const l=await this.s.get(this.k)||[];if(!by)await this.s.put('once:'+f,uid);if(!l.includes(uid)){l.push(uid);await this.s.put(this.k,l)}return{tok:await this.g.make(uid,this.k)}})}
  async isOwner(uid,tok){if(!tok||!this.h.length)return false;const k=this.k,c=await this.g.read(tok,uid);return c?.top===k&&(await this.s.get(k)||[]).includes(uid)}
  async owns(uid){return !!this.h.length&&(await this.s.get(this.k)||[]).includes(uid)}
  // ---- accounts
  async acct(uid,n){const a=await this.s.get('a:'+uid)||{n:'Wanderer',at:Date.now()};if(n!=null)a.n=cleanName(n);a.seen=Date.now();return a}
  put(uid,a){return this.s.put('a:'+uid,a)}
  async net(n){return n?await sha(b64(this.g.raw)+n):''}
  async banned(uid,net){const now=Date.now(),b=await this.s.get('ban:'+uid);if(b){if(b.until>now)return b.until;await this.s.delete('ban:'+uid)}const k='bnet:'+await this.net(net),n=net&&await this.s.get(k);if(n){if(n.until>now)return n.until;await this.s.delete(k)}return 0}
  async here(uid,code){const k='sb:'+code+':'+uid,b=code&&await this.s.get(k);if(!b)return 0;if(b.until>Date.now())return b.until;await this.s.delete(k);return 0}
  // what stands between this account and the game, in the order it is dealt with
  async gate(uid,own){const a=await this.s.get('a:'+uid);return{need:a?.terms?.v!==TERMS?'terms':!own&&!(a?.code&&!a.rev)&&!await this.staff.rank(uid)?'code':'',terms:a?.terms?.v||0,at:a?.terms?.at||0,rev:!!a?.rev,mute:a?.mute>Date.now()?a.mute:0}}
  async account(id,tok,net=''){if(!okId(id))return{error:'no'};const uid=await sha(id),own=await this.isOwner(uid,tok),ban=own?0:await this.banned(uid,net),g=await this.gate(uid,own);return{now:TERMS,need:g.need,terms:g.terms,at:g.at,rev:g.rev,own:own?1:0,ban:ban?{left:left(ban),why:(await this.s.get('ban:'+uid))?.why||'',who:(await this.s.get('ban:'+uid))?.who||'',wr:(await this.s.get('ban:'+uid))?.wr||'',ap:await this.s.get('ap:'+uid)?1:0}:null,mute:g.mute?{left:left(g.mute)}:null,st:own?0:await this.staff.rank(uid),notes:await this.s.get('nt:'+uid)||[]}}
  // all three have to be said: which version, that it was read to the end, and that the voice may be copied
  async agree(id,d){if(!okId(id))return{error:'no'};const uid=await sha(id);return this.one(async()=>{const a=await this.acct(uid,d?.n);
      if(d?.off){delete a.terms;(a.past??=[]).push({off:1,at:Date.now()});a.past=a.past.slice(-12);await this.put(uid,a);await this.tell(uid,{op:'out',why:'You withdrew from the terms.'});return{ok:1,terms:0}}
      if(d?.v!==TERMS||d.read!==true||d.voice!==true)return{error:'You must accept the terms to play'};a.terms={v:TERMS,at:Date.now(),voice:1};(a.past??=[]).push({v:TERMS,at:a.terms.at});a.past=a.past.slice(-12);await this.put(uid,a);return{ok:1,terms:TERMS,at:a.terms.at}})}
  async redeem(id,code,n,net=''){if(!okId(id))return{error:'no'};if(this.slow(net)||!this.guess.take())return{error:'slow down'};const c=plain(code),uid=await sha(id);if(!/^[A-Z0-9]{7,10}$/.test(c))return{error:'bad'};
    return this.one(async()=>{const a=await this.acct(uid,n),k=await this.s.get('c:'+c);if(a.code&&!a.rev)return{ok:1,had:1};if(!k)return{error:'bad'};if(k.rev)return{error:'revoked'};if(k.uid)return{error:'used'};if(await this.banned(uid,''))return{error:'banned'};k.uid=uid;k.n=a.n;k.used=Date.now();await this.s.put('c:'+c,k);a.code=c;a.rev=false;await this.put(uid,a);return{ok:1}})}
  // a lobby asks this before it lets anybody in
  async enter(uid,tok,net,code,n){const own=await this.isOwner(uid,tok);if(!own){const b=await this.banned(uid,net);if(b)return{no:'banned',left:left(b)};const h=await this.here(uid,code);if(h)return{no:'server ban',left:left(h)}}const g=await this.gate(uid,own);if(g.need)return{no:g.need};const a=await this.acct(uid,n),k=(await this.net(net)).slice(0,16);/* which accounts come from the same place: a scrambled mark that cannot be turned back into an address */if(k&&!(a.nh||[]).includes(k))a.nh=[...(a.nh||[]),k].slice(-4);await this.put(uid,a);const m=own?null:await this.staff.rec(uid);return{own,mute:g.mute,mwhy:a.mwhy||'',st:m&&!m.sus?m.r:0,tag:m?.tag?1:0}}
  async progress(id,tok,level,own){if(!okId(id))return{error:'bad'};const uid=await sha(id),o=await this.isOwner(uid,own);if(!o&&await this.banned(uid,''))return{error:'banned'};if((await this.gate(uid,o)).need)return{error:'gate'};return this.g.advance(uid,tok,level)}
  // ---- what only the owner can do. Every call is checked here, and written down
  async log(what,who='',more=''){const at=Date.now(),k='l:'+String(at).padStart(15,'0')+Math.random().toString(36).slice(2,6);await this.s.put(k,{at,what,who,more});if(!(this.ln=((this.ln||0)+1)%25)){const all=[...(await this.s.list('l:')).keys()].sort();for(const x of all.slice(0,-LOGS))await this.s.delete(x)}}
  where(uid){for(const r of this.dir?.all()||[])if(r.l?.some(p=>p.uid===uid))return r.code;return ''}
  async tell(uid,m){const c=this.where(uid);if(c)await this.push(c,{...m,uid}).catch(()=>{})}
  async punish(uid,what,m=0,o={}){if(!okUid(uid)||await this.owns(uid))return false;const now=Date.now(),a=await this.acct(uid),seen=a.seen,N=o.n||a.n,T=span(m);a.seen=(await this.s.get('a:'+uid))?.seen||seen;if(what==='ban'){const net=o.net?await this.net(o.net):'';await this.s.put('ban:'+uid,{n:N,until:until(m),at:now,net,who:o.by||'The owner',wr:'Owner'});if(net)await this.s.put('bnet:'+net,{until:Math.min(until(m),now+864e5)});await this.tell(uid,{op:'out',why:'banned by the owner',by:{n:o.by||'The owner',r:'Owner',why:'',m:Math.max(0,m|0),game:1}});await this.log('Banned from the game',N,T)}
    else if(what==='unban'){const b=await this.s.get('ban:'+uid);await this.s.delete('ban:'+uid);if(b?.net)await this.s.delete('bnet:'+b.net);for(const k of (await this.s.list('sb:')).keys())if(k.endsWith(':'+uid))await this.s.delete(k);await this.log('Unbanned',N)}
    else if(what==='mute'){a.mute=until(m);await this.put(uid,a);await this.tell(uid,{op:'mute',until:a.mute});await this.log('Muted',N,T)}
    else if(what==='unmute'){delete a.mute;await this.put(uid,a);await this.tell(uid,{op:'mute',until:0});await this.log('Unmuted',N)}
    else if(what==='sban'){const c=plain(o.code);if(!c)return false;await this.s.put('sb:'+c+':'+uid,{until:until(m),n:N,at:now});await this.log('Banned from lobby '+c,N,T)}
    else if(what==='revoke'){if(!a.code)return false;a.rev=true;await this.put(uid,a);await this.tell(uid,{op:'out',why:'Your beta access was taken back.'});await this.log('Took back beta access',N)}
    else if(what==='restore'){if(!a.code)return false;a.rev=false;await this.put(uid,a);await this.log('Gave beta access back',N)}else return false;return true}
  async admin(id,tok,d){if(!okId(id))return{error:'no'};const me=await sha(id);if(!await this.isOwner(me,tok))return{error:'no'};const now=Date.now();switch(d?.op){
    case'make':return this.one(async()=>{const n=Math.max(1,Math.min(100,d.n|0)),out=[];while(out.length<n){const c=easy();if(await this.s.get('c:'+c))continue;await this.s.put('c:'+c,{at:now+out.length});out.push(c)}await this.log('Made '+n+' beta code'+(n>1?'s':''));return{made:out}});
    case'codes':{const l=[];for(const [k,c] of await this.s.list('c:')){const a=c.uid?await this.s.get('a:'+c.uid):null;l.push({c:k.slice(2),at:c.at,s:c.rev?'revoked':c.uid?'used':'unused',n:a?.n||c.n||'',uid:c.uid||'',used:c.used||0,out:!!a?.rev})}return{l:l.sort((a,b)=>b.at-a.at).slice(0,1000)}}
    // taking back an unused code kills it; taking back a used one also ends that person's access
    case'revoke':return this.one(async()=>{const k='c:'+plain(d.code),c=await this.s.get(k);if(!c)return{error:'bad'};c.rev=now;await this.s.put(k,c);await this.log('Revoked a beta code',c.n||'',plain(d.code));if(c.uid)await this.punish(c.uid,'revoke');return{ok:1}});
    case'find':{const q=cleanName(d.q||'').toLowerCase(),all=d.q?1:0,l=[],on=new Map();for(const r of this.dir?.all()||[])for(const p of r.l||[])on.set(p.uid,r.code);for(const [k,a] of await this.s.list('a:')){const uid=k.slice(2);if(all&&!a.n.toLowerCase().includes(q))continue;l.push({uid,n:a.n,seen:a.seen||0,on:on.get(uid)||'',a})}l.sort((x,y)=>!!y.on-!!x.on||y.seen-x.seen);const o=[];for(const x of l.slice(0,60)){const b=await this.banned(x.uid,'');o.push({uid:x.uid,n:x.n,seen:x.seen,on:x.on,ban:b?left(b)||-1:0,mute:x.a.mute>now?left(x.a.mute)||-1:0,beta:x.a.code?x.a.rev?2:1:0,terms:x.a.terms?.v||0,tat:x.a.terms?.at||0,own:await this.owns(x.uid)?1:0})}return{l:o,n:l.length}}
    case'do':{const ok=await this.one(async()=>this.punish(d.uid,String(d.what),d.m|0,{code:d.code,by:cleanName((await this.acct(me)).n||'')}));return ok?{ok:1}:{error:'That did not work.'}}
    case'rooms':return{l:(this.dir?.all()||[]).map(({code,pub,lv,host,l,players})=>({code,pub,lv,host,players,l:(l||[]).map(p=>p.n)}))};
    case'bans':return{l:(await this.bans())};
    case'log':return{l:[...(await this.s.list('l:')).values()].sort((a,b)=>b.at-a.at).slice(0,200)};
    default:return await this.staff.owner({...d,me})??await this.bank.owner(d)??{error:'no'}}}
  async ban({uid,net,n,hours}){return this.punish(uid,'ban',(hours|0)*60,{net,n})}
  async unban(uid){return this.punish(uid,'unban')}
  async bans(){const now=Date.now(),o=[];for(const [k,b] of await this.s.list('ban:'))if(b.until>now)o.push({uid:k.slice(4),n:b.n,left:b.until>=FOREVER?0:Math.ceil((b.until-now)/36e5),at:b.at});return o.sort((a,b)=>b.at-a.at).slice(0,40)}
  async alert(x){return this.staff.alert(x)}
  // what a lobby asks the bank
  async settle(uid,id,r){return okUid(uid)?this.one(()=>this.bank.settle(uid,id,r)):null}
  async hold(uid,h){return okUid(uid)?this.one(()=>this.bank.hold(uid,h)):null}
  async unhold(uid,id){return okUid(uid)?this.one(()=>this.bank.unhold(uid,id)):null}
  async looks(uid){return okUid(uid)?this.one(()=>this.bank.looks(uid)):null}
  async shop(id,d){if(!okId(id))return{error:'no'};const uid=await sha(id),own=await this.isOwner(uid,d.own);if(!own){if(await this.banned(uid,''))return{error:'banned'};if((await this.gate(uid,own)).need)return{error:'gate'}}const x=await this.bank.ask(uid,d);if(x?.ok&&['wear','load','random','buy','refund'].includes(d.op))await this.tell(uid,{op:'looks',l:await this.bank.looks(uid)});return x}
  async call(op,a){return['alert','enter','isOwner','ban','unban','bans','punish','log','settle','hold','unhold','looks'].includes(op)?this[op](...a):null}}
// what the owner may change about how a player looks or sounds, and about the level itself: name -> highest value allowed
const FX={god:1,hide:1,morph:1,big:1,size:3,hat:8,suit:5,pitch:3,glow:1,wee:1,paw:3,prop:6,face:1,badge:1},SELF=['god','hide','morph','size','hat','suit','glow','prop','face','badge'];
const WORLD={grav:2,light:4,wx:10,fog:3,mspd:4,msize:2,slow:1,mus:16,mfree:1,dance:1};
// pranks that only the one they are played on gets to see, and those that go to everybody
const PRANK1=['stalker','hall','doors','butter','mate'],PRANKS=['gate','ducks','down10','lava'],nums=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e5);
export const cleanSay=s=>String(s??'').normalize('NFKC').replace(/[^\p{L}\p{N} .,!?'":;()+=\-]/gu,'').replace(/\s+/g,' ').trim().slice(0,80);
const within=(v,max)=>{v|=0;return v>=0&&v<=max?v:0};
const NOREG={enter:async()=>({own:false,mute:0}),isOwner:async()=>false,ban:async()=>{},unban:async()=>{},bans:async()=>[],punish:async()=>true,log:async()=>{},alert:async()=>{},settle:async()=>null,hold:async()=>{},unhold:async()=>null,looks:async()=>null};
const VLINES=23,DEEDS={lv:'changed the level',solve:'solved the level',fx:'changed a player',heal:'healed',top:'unlocked levels for',host:'changed the host to',pub:'changed who can see it',shut:'opened or closed it',each:'did something to everybody',say:'announced',world:'changed the world',items:'put items back',mon:'used the monsters',mix:'swapped everybody round',moon:'changed gravity',dark:'put the lights out',tr:'played a trick on'};
export class Bucket{constructor(rate,cap){this.r=rate;this.c=this.v=cap;this.t=Date.now()}take(n=1){const t=Date.now();this.v=Math.min(this.c,this.v+(t-this.t)/1000*this.r);this.t=t;if(this.v<n)return false;this.v-=n;return true}}
export class Room{
  constructor({code,signer,reg=NOREG,onChange=()=>{}}){this.reg=reg;this.mk=-1;this.moon=false;this.w={};this.shut=false;this.code=code;this.signer=signer;this.onChange=onChange;this.P=new Map();this.pub=false;this.hard=false;this.lv=-1;this.sd=1;this.sp=null;this.lvAt=Date.now();this.items=new Set();this.bans=new Map();this.host=-1}
  get size(){return this.P.size}
  info(){const h=this.P.get(this.host);return{code:this.code,pub:this.pub,hard:this.hard,players:this.P.size,max:MAX,lv:this.lv,host:h?.n||'',l:[...this.P.values()].map(p=>({uid:p.uid,n:p.n}))}}
  // word from the accounts side about somebody who is in here
  tell(m){for(const p of [...this.P.values()])if(p.uid===m.uid){if(m.op==='out')this.drop(p.slot,String(m.why||'removed by the owner').slice(0,80),0,m.by);else if(m.op==='mute'){p.mute=m.until;this.send(p,{k:'mut',m:m.until?m.until>=FOREVER?-1:left(m.until):0,why:m.why});for(const q of this.P.values())if(q.own||q.st)this.send(q,{k:'mt',slot:p.slot,v:m.until?1:0})}else if(m.op==='looks'){p.look=m.l;this.all({k:'look',slot:p.slot,l:m.l})}else this.staff(p,m)}
    if(m.op==='say')this.all({k:'say',t:cleanSay(m.t),one:0});else if(m.op==='clear'){this.items.clear();this.all({k:'items'})}else if(m.op==='close'){this.shut=true;for(const p of [...this.P.values()])if(!p.own)this.drop(p.slot,String(m.why).slice(0,120))}}
  // what the accounts side has already checked and allowed, done to somebody who is in here. Whoever uses a tool in a match earns nothing in it
  staff(p,m){const now=Date.now(),t=m.to?[...this.P.values()].find(q=>q.uid===m.to):null;switch(m.op){
    case'rank':{const was=p.st;p.st=m.r|0;p.tag=m.tag?1:0;this.send(p,{k:'rank',r:p.st,tag:p.tag,pause:m.pause?1:0});if(!p.st&&p.spec!=null)this.spec(p,null);if(p.st<2&&p.van)this.vanish(p,false);this.all({k:'tag',slot:p.slot,st:p.tag?p.st:0},p);return was}
    case'note':return this.send(p,{k:'note',m:{k:m.k,t:String(m.t).slice(0,200)}});
    case'kick':this.bans.set(p.uid,now+3e5);return this.drop(p.slot,String(m.why).slice(0,120));
    case'freeze':p.ice=m.v&&p.pose?{at:[p.pose[4],p.pose[5],p.pose[6]],until:now+3e5}:null;for(const q of this.P.values())if(q.uid===m.by)q.norew=1;return this.all({k:'tr',c:'hold',slot:p.slot,v:m.v?1:0});
    case'goto':if(!t?.pose)return;p.norew=1;if(p.pose)p.home=[p.pose[4],p.pose[5],p.pose[6]];p.free=now+4000;return this.all({k:'tr',c:'bring',slot:p.slot,v:[t.pose[4],t.pose[5],t.pose[6]]});
    case'back':if(!p.home)return;p.free=now+4000;this.all({k:'tr',c:'bring',slot:p.slot,v:p.home});p.home=null;return;
    case'spec':return this.spec(p,t);
    case'move':return this.send(p,{k:'go',code:m.code})}}
  // watching somebody: the watcher cannot be seen, heard or hurt, and earns nothing
  spec(p,t){p.van=false;p.norew=1;p.spec=t?t.slot:null;p.free=t?FOREVER:Date.now()+5000;p.fx={...p.fx,hide:t?1:0,god:t?1:0};if(t&&p.home==null&&p.pose)p.home=[p.pose[4],p.pose[5],p.pose[6]];this.all({k:'fx',slot:p.slot,fx:p.fx});this.send(p,{k:'spec',slot:t?t.slot:-1})}
  vanish(p,v){if(!!p.van===v)return;p.van=v;p.norew=1;if(v)p.ear=null;p.free=v?FOREVER:Date.now()+6000;p.fx={...p.fx,hide:v?1:0,god:v?1:0};this.all({k:'fx',slot:p.slot,fx:p.fx});this.send(p,{k:'van',v:v?1:0});if(v&&!p.own)this.reg.log('Vanished in lobby '+this.code,p.n)}
  send(p,o){try{p.sock.send(typeof o==='string'?o:o instanceof Uint8Array?o:JSON.stringify(o))}catch{}}
  all(o,but=null){const s=JSON.stringify(o);for(const p of this.P.values())if(p!==but)this.send(p,s)}
  refuse(sock,why,x={}){try{sock.send(JSON.stringify({k:'no',why,...x}));sock.close(4000,why)}catch{}}
  // sock: {send,close}; net: an opaque per-network key used only for bans and connection limits, never sent to anyone
  async open(sock,hello,{pub=false,net='',fresh=false}={}){
    if(hello?.v!==PROTO)return this.refuse(sock,'version');if(typeof hello.id!=='string'||hello.id.length<20||hello.id.length>80)return this.refuse(sock,'bad hello');
    const uid=await sha(hello.id),now=Date.now();for(const [k,t] of this.bans)if(t<now)this.bans.delete(k);const gate=await this.reg.enter(uid,String(hello.own||''),net,this.code,cleanName(hello.n)),own=!!gate?.own;if(!gate||gate.no)return this.refuse(sock,gate?.no||'banned',{left:gate?.left});if(!own&&(this.bans.has(uid)||net&&this.bans.has('n'+net)))return this.refuse(sock,'removed');
    if(this.shut&&this.P.size&&!own)return this.refuse(sock,'shut');if(fresh&&this.P.size)return this.refuse(sock,'taken');if(this.P.size>=MAX+(own?1:0))return this.refuse(sock,'full');if(net&&[...this.P.values()].filter(p=>p.net===net).length>=6)return this.refuse(sock,'too many connections');
    for(const p of [...this.P.values()])if(p.uid===uid)this.drop(p.slot,'joined from another window');
    const c=hello.tok?await this.signer.progress(hello.tok,uid):null,top=c?.top??0,tok=c?hello.tok:await this.signer.make(uid,0,0);if(this.P.size>=MAX+(own?1:0))return this.refuse(sock,'full');/* an empty lobby starts afresh, unless somebody who was just in the middle of its level comes back */if(this.P.size===0&&!(this.lv>=0&&this.M&&!this.M.shut&&this.M.seen.has(uid)&&now-(this.empty||0)<HOLD)){this.shut=false;this.w={};this.pub=!!pub;this.lv=-1;this.items.clear();this.host=-1;this.M=null}if(this.code.startsWith('SOLO')&&this.P.size&&!own&&!gate.st)return this.refuse(sock,'full');if(this.lv>top&&!own)return this.refuse(sock,'locked',{lv:this.lv,top});
    let slot=0;while(this.P.has(slot))slot++;const p={slot,uid,sock,net,n:cleanName(hello.n),c:cleanColor(hello.c),b:String(hello.b||'').slice(0,20),top,tok,at:now,pose:null,hp:0,inv:0,score:0,sT:now,why:{},grace:now+9000,ev:new Bucket(8,30),pk:new Bucket(26,90),vo:new Bucket(60,160),votes:new Set(),flags:new Map(),clock:null,downAt:0,own,fx:{},free:0,tr:[],st:gate.st||0,tag:gate.tag||0,mute:gate.mute||0,vb:new Bucket(.4,5),scared:0};
    const h=this.P.get(this.host);if(h&&p.b!==h.b)return this.refuse(sock,'build');
    this.P.set(slot,p);if(!h)this.host=slot;
    this.send(p,{k:'hi',slot,uid,host:this.host,code:this.code,pub:this.pub,hard:this.hard,lv:this.lv,sd:this.sd,top,tok:p.tok,peers:[...this.P.values()].filter(q=>q!==p).map(q=>this.card(q)),items:[...this.items],own:own?1:0,moon:this.moon?1:0,w:this.w,shut:this.shut?1:0,st:p.st,tag:p.tag});if(p.mute>now)this.send(p,{k:'mut',m:p.mute>=FOREVER?-1:left(p.mute)});this.all({k:'join',p:this.card(p)},p);this.onChange();this.reg.looks?.(uid)?.then?.(l=>{if(l&&this.P.get(slot)===p){p.look=l;this.all({k:'look',slot,l})}}).catch(()=>{});await this.enrol(p);return p}
  card(p){return{slot:p.slot,uid:p.uid,n:p.n,c:p.c,top:p.own?DONE:p.top,hp:p.hp,own:p.own?1:0,fx:p.fx,mt:p.mute>Date.now()?1:0,st:p.tag?p.st:0,l:p.look||null}}
  /* by: {n,r,why,m,game} who banned them: only they are told, the others just see them go */drop(slot,why='',ban=0,by=null){const p=this.P.get(slot);if(!p)return;this.P.delete(slot);if(!this.P.size)this.empty=Date.now();this.away(p);if(ban){const t=Date.now()+ban*36e5;this.bans.set(p.uid,t);if(p.net)this.bans.set('n'+p.net,Math.min(t,Date.now()+36e5))}if(why){this.send(p,{k:'no',why,...(by?{by}:{})});this.all({k:'kick',slot,why,n:p.n,...(by?{ban:1}:{})})}else this.all({k:'leave',slot});try{p.sock.close(4001,why||'bye')}catch{}
    for(const q of this.P.values()){q.votes.delete(p.uid);q.flags.delete(p.uid)}if(this.host===slot){let b=null;for(const q of this.P.values())if(!b||q.at<b.at)b=q;this.host=b?b.slot:-1;if(b)this.all({k:'host',slot:b.slot})}this.onChange()}
  // something that should not be possible. It is taken back where that can be done, and told to the staff with a few seconds of movement.
  // Nobody is banned by this. Only somebody who keeps at it is put out of the lobby, so that the others can go on playing
  flag(p,why,w){if(p.own||p.spec!=null||p.van)return;const now=Date.now();p.score=Math.max(0,p.score-(now-p.sT)/1000*LIM.decay)+w;p.sT=now;p.why[why]=(p.why[why]||0)+1;if(w>=.6)this.tellStaff(p,why,w);if(p.score>=LIM.kick){const y=Object.entries(p.why).sort((a,b)=>b[1]-a[1])[0][0];this.tellStaff(p,y,w,1);this.bans.set(p.uid,now+6e4);this.drop(p.slot,'cheating: '+y)}}
  tellStaff(p,why,w,end=0){const now=Date.now(),o=(p.say??={})[why]??={w:0,t:0,n:0};o.w=o.w*Math.exp(-(now-(o.l||now))/6e4)+w;o.l=now;o.n++;if(!end&&(now-o.t<6000||o.w<2.4))return;o.t=now;const lag=p.gap>.45;this.reg.alert({uid:p.uid,n:p.n,why,lv:this.lv,room:this.code,conf:Math.round(Math.max(end?70:0,100*(1-Math.exp(-o.w/(w>=4?6:7)))*(lag?.55:1))),lag,path:p.tr.slice(-45),done:end?'put out of the lobby':/teleport|speed|jump/.test(why)?'sent back':'refused'})?.catch?.(()=>{})}
  // back to the last place that was fine
  undo(p){const now=Date.now();if(!p.ok||now<(p.un||0))return;p.un=now+900;p.free=now+700;this.all({k:'tr',c:'bring',slot:p.slot,v:p.ok,soft:1})}
  async message(p,data){if(!this.P.has(p.slot)||this.P.get(p.slot)!==p)return;
    if(typeof data==='string'){if(data.length>6000)return this.flag(p,'malformed data',4);if(!p.own&&!p.ev.take())return this.flag(p,'message flood',.6);let d;try{d=JSON.parse(data)}catch{return this.flag(p,'malformed data',4)}if(!d||typeof d!=='object')return this.flag(p,'malformed data',4);return this.control(p,d)}
    this.binary(p,data instanceof Uint8Array?data:new Uint8Array(data))}
  // ---- what is found in a level, and who takes it home. All of it is counted here
  async enrol(p){const M=this.M;if(!M||this.lv<0)return;M.seen.add(p.uid);let w=M.who.get(p.uid);if(!w){const h=await this.reg.unhold?.(p.uid,M.id);M.who.set(p.uid,w={at:Date.now(),carry:h?.v||0,safe:h?.safe||0,caught:h?.caught||0,bags:0,rev:0,path:h?.path||0,dark:0,kinds:h?.kinds||{},n:p.n})}w.gone=0;this.send(p,{k:'purse',v:w.carry,s:w.safe,got:[...M.got],bags:this.bags(),out:[...M.who.values()].filter(x=>x.out).length});if(M.left!=null)this.send(p,{k:'left',n:Math.max(0,M.left)})}
  away(p){const M=this.M,w=M?.who.get(p.uid);if(!w||w.paid||M.shut)return;this.free(p.uid);w.gone=Date.now();if(w.out){/* already through the door: it is theirs */w.paid=1;this.reg.settle?.(p.uid,M.id+':'+p.uid.slice(0,8),{n:M.n,hard:M.hard,esc:true,loot:w.carry,safe:w.safe,bags:0,revives:w.rev,caught:w.caught,mimic:w.mimic,dark:0,kinds:w.kinds})?.catch?.(()=>{});return this.settleIf()}for(const b of M.bags.values())if(b.by===p.uid){b.by=null;if(p.pose)b.p=[p.pose[4],p.pose[5],p.pose[6]];this.all({k:'bag',...this.bagCard(b)})}if(w.carry||w.safe){const h={id:M.id,n:M.n,v:w.carry,safe:w.safe,caught:w.caught,path:w.path,kinds:w.kinds};M.who.delete(p.uid);this.reg.hold?.(p.uid,h)?.catch?.(()=>{})}this.settleIf()}
  bagCard(b){return{id:b.id,slot:[...this.P.values()].find(q=>q.uid===b.uid)?.slot??-1,n:b.n,v:b.v,p:b.p,by:b.by?[...this.P.values()].find(q=>q.uid===b.by)?.slot??-1:-1}}
  bags(){return[...this.M.bags.values()].map(b=>this.bagCard(b))}
  purse(p,w){this.send(p,{k:'purse',v:w.carry,s:w.safe})}
  // somebody was caught: half is kept for the end, the other half lies there in a bag
  spill(p){const M=this.M,w=M?.who.get(p.uid);if(!w)return;this.free(p.uid);w.caught++;for(const b of M.bags.values())if(b.by===p.uid){b.by=null;b.p=p.pose?[p.pose[4],p.pose[5],p.pose[6]]:b.p;this.all({k:'bag',...this.bagCard(b)})}if(M.left!=null){M.left--;this.all({k:'left',n:Math.max(0,M.left)});if(M.left<0){w.lost=Date.now();this.all({k:'lost',slot:p.slot});setTimeout(()=>this.settleIf(M),2500)}}if(w.carry>1){const keep=Math.floor(w.carry*PAY.caughtKeep),v=w.carry-keep;w.safe+=keep;w.carry=0;const b={id:++M.nb,uid:p.uid,n:p.n,v,p:p.pose?[p.pose[4],p.pose[5],p.pose[6]]:this.sp||[0,0,0],by:null};M.bags.set(b.id,b);this.all({k:'bag',...this.bagCard(b)})}this.purse(p,w)}
  // into the hand first: that is where the distance is looked at. What is in somebody's hand is theirs for a minute
  grab(p,d){const M=this.M,w=M?.who.get(p.uid),i=d.i|0,now=Date.now();if(!w||!M.plan[i]||M.got.has(i)||w.out||this.lv<0)return;const h=M.held.get(i);if(h&&h.u!==p.uid&&now-h.at<6e4)return;if([...M.held.values()].filter(x=>x.u===p.uid&&now-x.at<6e4).length>3)return;const at=M.at?.[i];if(p.pose&&at&&Math.hypot(at[0]-p.pose[4],at[1]-p.pose[5],at[2]-p.pose[6])>4.2)return this.flag(p,'picked up from far away',5);M.held.set(i,{u:p.uid,at:now});this.all({k:'grab',i,slot:p.slot},p)}
  letgo(p,d){const M=this.M,i=d.i|0,h=M?.held.get(i);if(!h||h.u!==p.uid)return;M.held.delete(i);const v=Array.isArray(d.p)&&d.p.length===3&&d.p.every(Number.isFinite)?d.p.map(x=>+x.toFixed(2)):null;if(v&&M.at&&(!p.pose||Math.hypot(v[0]-p.pose[4],v[1]-p.pose[5],v[2]-p.pose[6])<4))M.at[i]=v;this.all({k:'let',i,p:M.at?.[i]||null},p)}
  free(u){const M=this.M;if(M)for(const [i,h] of M.held)if(h.u===u){M.held.delete(i);this.all({k:'let',i,p:M.at?.[i]||null})}}
  loot(p,d){const M=this.M,w=M?.who.get(p.uid),i=d.i|0,L=M?.plan[i],now=Date.now();if(!w||!L||M.got.has(i)||w.out||this.lv<0||now-this.lvAt<2500)return;if(!p.own&&now-(w.lg||0)<(L.k==='case'?1500:180))return;const mine=M.held.get(i);if(mine&&mine.u!==p.uid&&now-mine.at<6e4)return;const at=mine?.u===p.uid?null:M.at?.[i],me=p.pose?[p.pose[4],p.pose[5],p.pose[6]]:Array.isArray(d.p)&&d.p.every(Number.isFinite)?d.p:null;if(!me)return;if(at&&Math.hypot(at[0]-me[0],at[1]-me[1],at[2]-me[2])>4.2)return this.flag(p,'picked up from far away',5);w.lg=now;M.got.add(i);M.held.delete(i);const v=L.v*(M.hard?PAY.hard:1);
    // everybody who is there gets all of it, so that nobody has to quarrel
    for(const q of this.P.values()){const x=M.who.get(q.uid);if(!x||x.out||q.spec!=null)continue;x.carry+=v;x.kinds[L.k]=(x.kinds[L.k]||0)+1;this.purse(q,x)}this.all({k:'loot',i,slot:p.slot,v})}
  bag(p,d){const M=this.M,w=M?.who.get(p.uid),b=M?.bags.get(d.id|0);if(!w||!b||b.by||w.out||!p.pose&&this.P.size>1)return;if(p.pose&&Math.hypot(b.p[0]-p.pose[4],b.p[1]-p.pose[5],b.p[2]-p.pose[6])>4.2)return this.flag(p,'picked up from far away',5);if(b.uid===p.uid){/* your own: it simply goes back into the pouch */M.bags.delete(b.id);w.carry+=b.v;this.all({k:'bag',id:b.id,gone:1,slot:p.slot});return this.purse(p,w)}b.by=p.uid;this.all({k:'bag',...this.bagCard(b)})}
  // through the door. The first one out holds it open for a while
  out(p,d={}){const M=this.M,w=M?.who.get(p.uid);if(!w||w.out||w.lost||this.lv<0||!M.open)return;const e=M.exit;if(e&&p.pose&&Math.hypot(e[0]-p.pose[4],e[1]-p.pose[5],e[2]-p.pose[6])>7)return;if(Date.now()-this.lvAt<12000)return;w.out=Date.now();if(!M.first){M.first=Date.now();clearTimeout(M.timer);M.timer=setTimeout(()=>this.close(M),WAIT*1000)}this.all({k:'out',slot:p.slot,left:Math.max(0,WAIT-(Date.now()-M.first)/1000)});this.settleIf()}
  settleIf(X){const M=this.M;if(!M||X&&X!==M||M.shut)return;let n=0;for(const q of this.P.values()){const w=M.who.get(q.uid);if(!w||q.spec!=null)continue;n++;if(!w.out&&!w.lost)return}if(M.first||n)this.close(M)}
  async close(M=this.M){if(!M||M.shut||M!==this.M)return;M.shut=1;clearTimeout(M.timer);const now=Date.now(),T=now-this.lvAt,here=[...this.P.values()].filter(q=>M.who.has(q.uid)&&q.spec==null),team=here.length,full=here.every(q=>M.who.get(q.uid).out);
    // bags that made it out go back to whoever lost them
    const more=new Map();for(const b of M.bags.values()){const c=b.by&&M.who.get(b.by);if(!c?.out)continue;c.bags++;const o=M.who.get(b.uid);if(o)o.safe+=b.v;else more.set(b.uid,(more.get(b.uid)||0)+b.v)}
    for(const q of here)M.who.get(q.uid).paid=1;const any=[...M.who.values()].some(w=>w.out);if(any)await this.pass();for(const q of here){const w=M.who.get(q.uid);/* somebody who only stood about, or who used staff tools, earns nothing */const solo=this.P.size<2;if(q.norew||!q.own&&!solo&&(w.path<IDLE.path&&team>1||now-w.at<T*IDLE.share&&now-w.at<6e4)){this.send(q,{k:'pay',none:q.norew?'staff':'idle'});continue}const o=await this.reg.settle(q.uid,M.id+':'+q.uid.slice(0,8),{n:M.n,hard:M.hard,esc:!!w.out,loot:w.carry,safe:w.safe,bags:w.bags,revives:w.rev,caught:w.caught,full,team,mimic:w.mimic,dark:Math.min(w.dark,(now-w.at)/1000),kinds:w.kinds});if(o)this.send(q,{k:'pay',o})}for(const [u,v] of more)this.reg.settle(u,M.id+':bag:'+u.slice(0,8),{n:M.n,hard:0,esc:false,loot:0,safe:v,bags:0,revives:0,caught:1,kinds:{}})?.catch?.(()=>{});this.lvAt=now;this.all({k:'done',n:this.lv,...(any?{}:{fail:1})})}
  // a finished level opens the next one for everybody who was there
  async pass(){const nx=Math.min(DONE,this.lv+1);for(const q of [...this.P.values()])if(q.top<nx&&q.top===this.lv&&!q.norew){q.top=nx;q.tok=await this.signer.make(q.uid,nx);this.send(q,{k:'tok',tok:q.tok,top:nx})}}
  begin(n,sd,sp=null){const now=Date.now();if(this.M)clearTimeout(this.M.timer);this.lv=n;/* the last bit of the map number is the mode: the server writes it, whatever the host sends */this.sd=((sd&~1)|(this.hard&&n>=0?1:0))>>>0;this.sp=sp;this.lvAt=now;{const hard=this.hard&&n>=0,o=this.M;if(o&&!o.shut)/* left without finishing: what is in the pouches is lost the way it is when somebody is caught */for(const q of this.P.values()){const w=o.who.get(q.uid);if(w&&!w.paid&&(w.carry||w.safe)){w.paid=1;this.reg.settle?.(q.uid,o.id+':'+q.uid.slice(0,8),{n:o.n,hard:o.hard,esc:false,loot:w.carry,safe:w.safe,bags:0,revives:w.rev,caught:w.caught,kinds:w.kinds})?.then?.(x=>x&&this.send(q,{k:'pay',o:x})).catch?.(()=>{})}}this.M=n>=0?{id:this.code+'-'+now.toString(36)+Math.random().toString(36).slice(2,6),n,hard,plan:lootPlan(n,this.sd),got:new Set(),held:new Map(),bags:new Map(),nb:0,who:new Map(),seen:new Set([...this.P.values()].map(q=>q.uid)),at:null,exit:null,open:0,first:0,left:mode(hard).chances?.(Math.max(1,this.P.size),n)??null}:null;if(this.M)for(const q of this.P.values())this.M.who.set(q.uid,{at:now,carry:0,safe:0,caught:0,bags:0,rev:0,path:0,dark:0,kinds:{},n:q.n})}this.moon=false;this.w={};this.items.clear();this.at=null;for(const q of this.P.values()){if(q.spec==null)q.norew=0;q.ok=null;q.air=null;q.hp=0;q.inv=now+6000;q.grace=now+12000;q.last=null;q.pose=null;q.downAt=0}this.all({k:'lv',n,sd:this.sd});if(this.M?.left!=null)this.all({k:'left',n:this.M.left});this.onChange()}
  // everything the owner panel can do to other people happens here, and only for a connection whose owner pass was checked
  async owner(p,d){const now=Date.now(),t=this.P.get(d.slot|0),on=t&&t!==p&&!t.own;const say=DEEDS[d.c];if(say)this.reg.log('In lobby '+this.code+': '+say,d.slot==null?'':t&&t!==p?t.n:d.slot===-1?'everybody':'',d.c==='say'?cleanSay(d.t):d.c==='lv'?'level '+(d.n|0):d.c==='world'||d.c==='fx'?String(d.key).slice(0,8)+' '+(d.v|0):d.c==='tr'?String(d.t).slice(0,12):'');switch(d.c){
    // m: minutes, 0 for good. Lobby bans, game bans and mutes are kept with the account, not here
    case'kick':if(on){const m=Math.max(0,Math.min(1440,d.m|0));this.bans.set(t.uid,now+(m?m*6e4:5e3));this.drop(t.slot,m?'removed by the owner for '+span(m):'removed by the owner');await this.reg.log(m?'Kicked for a while':'Kicked',t.n,m?span(m):'')}return;
    case'sban':if(on){const u=t.uid,sl=t.slot,w='banned from this lobby';await this.reg.punish(u,'sban',d.m|0,{code:this.code,n:t.n});this.drop(sl,w,0,{n:p.n,r:'Owner',why:'',m:Math.max(0,d.m|0),game:0})}return;
    case'ban':if(on){const u=t.uid,sl=t.slot;await this.reg.punish(u,'ban',d.m|0,{net:t.net===p.net?'':t.net,n:t.n,by:p.n});this.drop(sl,'banned by the owner')}return;
    case'mute':if(on){const m=d.m|0;t.mute=until(m);this.send(t,{k:'mut',m:m>0?m:-1});this.send(p,{k:'mt',slot:t.slot,v:1});await this.reg.punish(t.uid,'mute',m,{n:t.n})}return;
    case'unmute':if(on){t.mute=0;this.send(t,{k:'mut',m:0});this.send(p,{k:'mt',slot:t.slot,v:0});await this.reg.punish(t.uid,'unmute',0,{n:t.n})}return;
    case'bans':return this.send(p,{k:'bans',l:await this.reg.bans()});
    case'unban':await this.reg.unban(String(d.uid).slice(0,40));return this.send(p,{k:'bans',l:await this.reg.bans()});
    case'lv':{const n=d.n|0;if(n>=-3&&n<=LAST)this.begin(n,d.sd);return}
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
    // ---- pranks. Nobody is hurt by one: who is in a false ban cannot be touched until it is over
    case'prank':{const T=String(d.t);if(T!=='carry')this.reg.log('In lobby '+this.code+': prank '+T.slice(0,12),t&&t!==p?t.n:'');if(PRANKS.includes(T)){const v=T==='gate'?d.v:null;if(T==='gate'&&!nums(v,4))return;if(T==='lava')for(const q of this.P.values())q.free=Math.max(q.free,now+45e3);return this.all({k:'tr',c:T,slot:p.slot,...(v?{v}:{})})}
      if(T==='monsters'){const on=![...this.P.values()].some(q=>q.fx.morph);for(const q of this.P.values()){q.fx.morph=on?1:0;this.all({k:'fx',slot:q.slot,fx:q.fx})}return}
      if(T==='ear'){const q=t&&t!==p?t:null;p.ear=q&&p.ear!==q.slot?q.slot:null;for(const o of this.P.values())if(o!==p)this.send(o,{k:'tr',c:'ear',slot:p.slot,v:p.ear===o.slot?1:0});return this.send(p,{k:'tr',c:'earon',slot:p.ear??-1})}
      // picking somebody up: where the hand is, several times a second, and at last a soft landing
      if(T==='carry'){if(!on||!nums(d.v,3))return;t.free=now+6000;t.inv=Math.max(t.inv,now+5000);return this.all({k:'tr',c:'carry',slot:t.slot,v:d.v.map(x=>+x.toFixed(2)),end:d.end?1:0})}
      for(const q of this.aim(d.slot,p)){if(q===p)continue;if(T==='fban'){if(now<(q.fban||0))continue;q.fban=now+4e4;q.free=Math.max(q.free,now+35e3);q.inv=Math.max(q.inv,now+35e3);q.fx.god=1;this.all({k:'fx',slot:q.slot,fx:q.fx});setTimeout(()=>{q.fx.god=0;if(this.P.get(q.slot)===q)this.all({k:'fx',slot:q.slot,fx:q.fx})},3e4);this.send(q,{k:'tr',c:'fban',slot:q.slot,v:d.v?1:0,by:p.n})}
        else if(T==='wee'||T==='paw'){const m=FX[T];q.free=Math.max(q.free,now+5000);q.fx[T]=T==='paw'?within(d.v,m):q.fx.wee?0:1;if(T==='wee')q.fx.size=q.fx.wee?1:0;this.all({k:'fx',slot:q.slot,fx:q.fx})}else if(PRANK1.includes(T)){q.free=Math.max(q.free,now+3000);this.send(q,{k:'tr',c:T,slot:q.slot})}}return}
    case'tr':{const all=d.slot===-1?[...this.P.values()].filter(q=>q!==p&&!q.own):t?[t]:[];for(const q of all){
      if(d.t==='big'){q.fx.big=q.fx.big?0:1;this.all({k:'fx',slot:q.slot,fx:q.fx});continue}if(q===p)continue;
      if(d.t==='fling'){q.free=now+7000;this.all({k:'tr',c:'fling',slot:q.slot})}else if(d.t==='bring'){if(!p.pose)return;q.free=now+4000;this.all({k:'tr',c:'bring',slot:q.slot,v:[p.pose[4],p.pose[5],p.pose[6]]})}
      else if(d.t==='freeze')this.all({k:'tr',c:'freeze',slot:q.slot});
      // seen by everybody, or felt by one: some of these also change how that player moves, so the movement checks stand back
      else if(d.t==='float'||d.t==='ice'||d.t==='heavy'){q.free=now+13000;this.all({k:'tr',c:d.t,slot:q.slot})}else if(d.t==='spot'||d.t==='confetti')this.all({k:'tr',c:d.t,slot:q.slot});
      else if(d.t==='turn'||d.t==='blind'||d.t==='ghost'||d.t==='steps'||d.t==='whisper'||d.t==='knock')this.send(q,{k:'tr',c:d.t,slot:q.slot});else if(d.t==='scare'){if(now<q.scared)continue;q.scared=now+8000;this.send(q,{k:'tr',c:'scare',slot:q.slot})}else if(d.t==='hunt'){const h=this.P.get(this.host);if(h)this.send(h,{k:'tr',c:'hunt',slot:q.slot})}}return}}}
  aim(slot,p,self=false){if(slot===-1)return[...this.P.values()].filter(q=>self||q!==p&&!q.own);const t=this.P.get(slot|0);return t&&(t===p||!t.own)?[t]:[]}
  stat(p){const now=Date.now();this.send(p,{k:'stat',shut:this.shut?1:0,pub:this.pub?1:0,l:[...this.P.values()].map(q=>({slot:q.slot,top:q.own?DONE:q.top,min:Math.floor((now-q.at)/6e4),warn:+Math.max(0,q.score-(now-q.sT)/1000*LIM.decay).toFixed(1),why:Object.entries(q.why).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(', '),mute:q.mute>=FOREVER?-1:q.mute>now?Math.ceil((q.mute-now)/6e4):0}))})}
  async control(p,d){const isHost=p.slot===this.host,now=Date.now();if(p.van&&['grab','let','loot','bag','out','it','help'].includes(d.k))return;switch(d.k){
    case'ping':return this.send(p,{k:'pong',t:d.t});
    case'me':p.n=cleanName(d.n);p.c=cleanColor(d.c);this.all({k:'me',slot:p.slot,n:p.n,c:p.c});return this.onChange();
    case'mode':if(!isHost)return this.flag(p,'fake host',4);if(this.lv!==-1)return;this.hard=!!d.h;this.all({k:'mode',h:this.hard});return this.onChange();
    case'pub':if(isHost){this.pub=!!d.v;this.all({k:'pub',v:this.pub});this.onChange()}return;
    case'own':return p.own?this.owner(p,d):this.flag(p,'fake owner',6);
    // Mods and Admins may vanish: nobody sees or hears them, nothing can hurt them, they fly and pass through walls. Meanwhile they can touch nothing and earn nothing
    case'van':{if(!p.own&&!(p.st>=2))return this.flag(p,'fake staff',6);if(p.spec!=null)return;return this.vanish(p,!!d.v)}
    case'lv':{ // the host starts a level; everybody present must have unlocked it
      if(!isHost)return this.flag(p,'fake host',4);const n=d.n|0;if(n<-3||n>LAST)return;const sp=Array.isArray(d.sp)&&d.sp.length===3&&d.sp.every(Number.isFinite)?d.sp:null;
      if(n!==-1&&n!==-3/* Motion is open to everybody */){const low=Math.min(...[...this.P.values()].map(q=>q.own?DONE:q.top));if((n===-2?DONE:n)>low)return this.send(p,{k:'locked',n,low})}
      return this.begin(n,d.sd,sp)}
    case'sp':if(isHost&&Array.isArray(d.v)&&d.v.length===3&&d.v.every(Number.isFinite)){this.sp=d.v;if(this.M&&Array.isArray(d.x)&&d.x.length===3&&d.x.every(Number.isFinite))this.M.exit=d.x}return;
    // where the loot lies on the host's map; the list itself is the server's own
    case'lp':if(isHost&&this.M&&Array.isArray(d.v)&&d.v.length<=60)this.M.at=d.v.map(x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite)?x:null);return;
    case'grab':return this.grab(p,d);case'let':return this.letgo(p,d);case'loot':return this.loot(p,d);case'bag':return this.bag(p,d);case'out':return this.out(p,d);
    // a hand on a hurt teammate's shoulder: they are well again, and that is worth something
    case'help':{const q=this.P.get(d.to|0),w=this.M?.who.get(p.uid);if(!q||q===p||!w||q.hp!==1||p.hp===2||!p.pose||!q.pose||now-(p.lh||0)<4000||Math.hypot(p.pose[4]-q.pose[4],p.pose[5]-q.pose[5],p.pose[6]-q.pose[6])>2.6)return;p.lh=now;q.hp=0;q.inv=Math.max(q.inv,now+1500);w.rev++;this.all({k:'hp',slot:q.slot,v:0,by:p.slot});return}
    case'open':if(isHost&&this.M&&!this.M.open&&now-this.lvAt>8000){if(now-this.lvAt<40000&&!p.own)this.tellStaff(p,'finished a level too fast',now-this.lvAt<22000?8:4,1);this.M.open=1;}return;
    case'hunt':{const t=isHost&&this.P.get(d.slot|0),w=t&&this.M?.who.get(t.uid);if(w)w.mimic=1;return}
    case'st':{const w=this.M?.who.get(p.uid);if(w){if(Number.isFinite(d.dark))w.dark=Math.max(w.dark,Math.min(3600,Math.max(0,d.dark)));if(this.P.size<2&&Number.isFinite(d.path))w.path=Math.max(w.path,Math.min(d.path,(now-w.at)/1000*9))}return}
    case'done':{ // the host reports a level finished: everybody in the lobby goes through the door together
      if(!isHost)return this.flag(p,'fake host',4);if(this.lv<0||now-this.lvAt<12000)return;if(now-this.lvAt<40000&&!p.own)this.tellStaff(p,'finished a level too fast',now-this.lvAt<22000?8:4,1);const M=this.M;if(!M)return;M.open=1;for(const q of this.P.values()){const w=M.who.get(q.uid);if(w&&!w.out)w.out=now}return this.close(M)}
    case'hit':{ // wounds are kept here, not on the player's own machine
      if(!isHost)return this.flag(p,'fake host',4);const t=this.P.get(d.to|0);if(!t||t.fx.god||now<t.inv||now<t.grace-9000||this.M?.shut||this.M?.who.get(t.uid)?.lost||this.M?.who.get(t.uid)?.out)return;t.inv=now+1800;if(t.hp===0&&!seizes(this.hard,this.lv,d.m|0,this.M?.who.size||1)){t.hp=1;this.all({k:'hp',slot:t.slot,v:1,m:d.m|0})}else{t.hp=0;t.inv=now+7000;t.downAt=now;t.grace=now+6500;this.all({k:'hp',slot:t.slot,v:2,m:d.m|0});this.spill(t)}return}
    // where the host's level has put the bottles: nobody picks one up from across the room
    case'ip':if(isHost&&Array.isArray(d.v)&&d.v.length<=12)this.at=d.v.map(x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite)?x:null);return;
    case'it':{const i=d.i|0;if(i<0||i>11||this.items.has(i)||!p.pose&&this.P.size>1)return;{const a=this.at?.[i];if(a&&p.pose&&Math.hypot(a[0]-p.pose[4],a[1]-p.pose[5],a[2]-p.pose[6])>4.5)return this.flag(p,'picked up from far away',5)}this.items.add(i);p.hp=0;this.all({k:'it',i,slot:p.slot});return this.all({k:'hp',slot:p.slot,v:0})}
    case'down':if(now-p.downAt>3000){p.downAt=now;p.hp=0;p.grace=now+6000;p.inv=now+4000}return;
    // which player's device makes the copied voice: the host picks
    case'mk':if(isHost)this.mk=this.P.has(d.slot|0)?d.slot|0:-1;return;
    case'vote':{const t=this.P.get(d.slot|0);if(!t||t===p||t.own)return;t.votes.add(p.uid);if(isHost&&!this.pub||t.votes.size>=2&&t.votes.size>(this.P.size-1)/2)this.drop(t.slot,'voted out',1);return}
    case'flag':{const t=this.P.get(d.slot|0);if(!t||t===p||t.own||t.free>now-3000||t.slot===this.host&&this.P.size<3)return;t.flags.set(p.uid,now);let c=0;for(const x of t.flags.values())if(now-x<60000)c++;if(c>=2&&c>=Math.ceil((this.P.size-1)/2)){const w=String(d.why||'').replace(/[^a-z \-]/gi,'').slice(0,24)||'movement';this.tellStaff(t,w,7,1);this.undo(t);t.flags.clear();t.out=(t.out||0)+1;/* the others' games hide them straight away; who keeps at it has to leave */if(t.out>1)this.drop(t.slot,'cheating: '+w)}return}
    case'e':{if(!d.d||typeof d.d!=='object'||typeof d.d.k!=='string')return this.flag(p,'malformed data',2);const o={k:'e',f:p.slot,d:d.d};if(d.to!=null){const t=this.P.get(d.to|0);if(t)this.send(t,o)}else this.all(o,p);return}
    default:return this.flag(p,'malformed data',1)}}
  // binary frames are lists of [type u8][length u16][payload]; type 1 pose, 2 monsters (host), 3 voice, 4 a copied voice
  // saying one approved line, made by the device the host picked. It is passed on and never kept
  binary(p,u){if(u.length>9000||!p.pk.take())return this.flag(p,'packet flood',.4);const dv=new DataView(u.buffer,u.byteOffset,u.byteLength),out=[],vo=[];let o=0;while(o+3<=u.length){const t=u[o],l=dv.getUint16(o+1,true);if(o+3+l>u.length)return this.flag(p,'malformed data',3);const body=u.subarray(o+3,o+3+l);
      if(t===1){if(l!==FIELDS*4)return this.flag(p,'malformed data',3);const f=new Float32Array(FIELDS);new Uint8Array(f.buffer).set(body);if(this.pose(p,f)&&!p.fx.hide)out.push([1,body]);if(!this.P.has(p.slot))return}
      else if(t===2){if(p.slot!==this.host)return this.flag(p,'fake host',3);if(l<=4*(4+12*8))out.push([2,body])}
      else if(t===3){if(l<=700&&p.vo.take()&&!(p.mute>Date.now()))vo.push([3,body])}
      else if(t===4){const w=this.P.get(body[0]);if(p.slot!==this.host&&p.slot!==this.mk)return this.flag(p,'fake host',3);if(l>60&&l<7000&&body[1]<VLINES&&w&&!(w.mute>Date.now())&&p.vb.take())out.push([4,body])}else return this.flag(p,'malformed data',2);o+=3+l}
    if(!out.length&&!vo.length)return;const A=pack(p.slot,out),B=vo.length?pack(p.slot,[...out,...vo]):A;for(const q of this.P.values()){if(q===p)continue;/* the owner's word in one ear: only that one gets it */const hear=vo.length&&!p.van&&(p.ear!=null?p.ear===q.slot:this.lv<0||p.pose&&q.pose&&p.pose[2]===q.pose[2]&&Math.hypot(p.pose[4]-q.pose[4],p.pose[5]-q.pose[5],p.pose[6]-q.pose[6])<26);const m=hear?B:A;if(m.length)this.send(q,m)}}
  pose(p,f){const now=Date.now();p.gap=p.lastAt?Math.max((now-p.lastAt)/1000,(p.gap||0)*.97):0;p.lastAt=now;for(let i=0;i<FIELDS;i++)if(!Number.isFinite(f[i])||Math.abs(f[i])>1e7){this.flag(p,'malformed data',3);return false}if(f[2]!==this.lv)return false;const h=[f[4],f[5],f[6]];if(p.own||this.lv===-3/* nothing to win there, and the streets are not known here */||now<p.free){p.last=p.pose=f;p.clock=null;return true}
    if(p.ice){if(now>p.ice.until)p.ice=null;else if(Math.hypot(h[0]-p.ice.at[0],h[1]-p.ice.at[1],h[2]-p.ice.at[2])>1.2){p.pose=p.last=f;if(now>(p.iu||0)){p.iu=now+700;this.all({k:'tr',c:'bring',slot:p.slot,v:p.ice.at,soft:1})}return false}}
    const ql=Math.hypot(f[7],f[8],f[9],f[10]);if(ql<.9||ql>1.1){this.flag(p,'malformed data',2);return false}for(const o of [11,18]){const d=Math.hypot(f[o]-h[0],f[o+1]-h[1],f[o+2]-h[2]);if(d>LIM.reach){this.flag(p,'long arms',d>LIM.reach+.6?2:.7);return false}}
    const L=p.last,ok=now<p.grace,atSpawn=!this.sp||Math.hypot(h[0]-this.sp[0],h[1]-this.sp[1],h[2]-this.sp[2])<8;
    const lead=f[1]-now/1000;if(!p.clock||ok)p.clock={from:now,max:lead,prev:null,run:0};else{const k=p.clock;k.max=Math.max(k.max,lead);if(now-k.from>4000){if(k.prev!==null&&k.max-k.prev>.4){if(++k.run>=2)this.flag(p,'speed hack',6)}else k.run=0;k.prev=k.max;k.max=-Infinity;k.from=now}}
    if(L){if(f[0]<=L[0])return false;const dt=Math.max(.012,Math.min(1.5,f[1]-L[1])),dx=h[0]-L[4],dy=h[1]-L[5],dz=h[2]-L[6],g=Math.hypot(dx,dz);if(ok){if(g>4.5&&!atSpawn)this.flag(p,'teleport',4)}else{if(g>LIM.tele+LIM.speed*dt){if(!atSpawn){this.flag(p,'teleport',4);p.last=f;this.undo(p);return false}}else{const a=p.score;if(g>LIM.speed*dt+.38)this.flag(p,'speed',.9);if(dy>LIM.rise*dt+.38)this.flag(p,'super jump',.9);if(p.score>a&&p.score>3)this.undo(p);else if(p.score<=a)p.ok=h;
      /* flying: staying up without coming down and without anything to hold on to cannot be seen from here, but never falling for a long time while moving up and about can */const A=p.air??={y:h[1],t:now,up:0};if(dy>.02)A.up+=dy;if(dy<-.05||g<.02*dt){A.up=Math.max(0,A.up-Math.abs(dy)*2-dt*.5)}if(A.up>16){A.up=6;this.flag(p,'flying',2.6)}}}}
    if(p.downAt&&now-p.downAt>5500&&this.lv>=0){if(!atSpawn&&now-p.downAt<9000&&L&&!p.back)this.flag(p,'god mode',5);if(atSpawn)p.back=1;if(now-p.downAt>9000){p.downAt=0;p.back=0}}else if(p.downAt&&atSpawn)p.back=1;
    {const T=p.tr[p.tr.length-1];if(!T||now-T[0]>190){{const w=this.M?.who.get(p.uid);if(w&&T&&now-T[0]<1500)w.path+=Math.min(4,Math.hypot(h[0]-T[1],h[2]-T[3]))}p.tr.push([now,+h[0].toFixed(2),+h[1].toFixed(2),+h[2].toFixed(2)]);if(p.tr.length>50)p.tr.shift()}}p.last=f;p.pose=f;return true}
}
function pack(slot,a){let n=0;for(const [,b] of a)n+=4+b.length;const u=new Uint8Array(n);let o=0;for(const [t,b] of a){u[o]=t;u[o+1]=slot;u[o+2]=b.length&255;u[o+3]=b.length>>8;u.set(b,o+4);o+=4+b.length}return u}
export class Directory{constructor(){this.m=new Map()}all(){const t=Date.now();for(const [k,v] of this.m)if(t-v.at>100000)this.m.delete(k);return[...this.m.values()].sort((a,b)=>b.players-a.players)}put(i){const t=Date.now(),h=this.h??=new Map();let r=h.get(i.code);if(!r){if(h.size>3000)h.clear();h.set(i.code,r=new Map())}for(const p of i.l||[])r.set(p.uid,t);for(const [u,x] of r)if(t-x>9e5)r.delete(u);if(!i.players)this.m.delete(i.code);else this.m.set(i.code,{...i,at:t})}
  // have these two been in a lobby together lately?
  met(a,b){for(const r of (this.h||new Map()).values())if(r.has(a)&&r.has(b))return true;return false}list(){return this.all().filter(r=>r.pub).slice(0,40).map(({at,pub,l,...i})=>i)}}
export const okCode=c=>/^[A-Z0-9]{1,10}$/.test(c);
export const okOrigin=(o,list)=>{if(!o)return false;try{const h=new URL(o);return h.hostname==='localhost'||h.hostname==='127.0.0.1'||String(list||'').split(',').map(s=>s.trim()).filter(Boolean).includes(h.origin)}catch{return false}};

// the questions a game may ask about its own account, and the owner about everybody
export async function ask(reg,path,d,net=''){if(!d||typeof d!=='object')return{error:'bad'};switch(path){case'/owner':return reg.claim(d.id,d.code,d.tok,net);case'/account':return reg.account(d.id,d.own,net);case'/terms':return reg.agree(d.id,d);case'/redeem':return reg.redeem(d.id,d.code,d.n,net);case'/progress':return reg.progress(d.id,d.tok,d.level,d.own);case'/admin':return reg.admin(d.id,d.own,d);case'/staff':return typeof d.id==='string'&&d.id.length>=20&&d.id.length<=80?reg.staff.ask(d.id,d,net):{error:'no'};case'/bank':return reg.shop(d.id,d)}return null}
