// Trial Mods, Mods and Admins. Every request from a staff panel ends up here, in the one place that keeps the accounts, and is checked again
// every single time: who asks, which rank they hold at this moment, who it is about, how long, why, and how often. A button that is hidden in
// the game is refused here as well. Nothing in this file ever hands out an address, a real name or the secret of an account.
import {sha,cleanName,cleanSay,okUid,until,left,span,FOREVER,Bucket} from './room.js';
export const RANKS=['','Trial Mod','Mod','Admin'],RULES=1;
export const REASONS=['Cheating or hacking','Abusive language','Harassment or hate','Inappropriate name','Ruining the game for others','Spam or shouting','Dodging a ban','Something else'];
export const KINDS=['Cheating','Abuse','Inappropriate name','Annoying others','Other'];
const WEIGHT=[5,4,2,2,1],ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',LONG=18,START=[0,12,6,4];
// how many of each an hour, for Trial Mods, Mods and Admins; the owner can change them in the panel
export const LIMITS={warn:[20,40,60],kick:[8,20,40],mute:[10,25,50],ban:[4,10,25]},GROUP={warn:'warn',kick:'kick',mute:'mute',sban:'ban',ban:'ban'};
// the longest each rank may give, in minutes; 0 is for good, null is not at all
const MOST={mute:[60,43200,0],sban:[1440,0,0],ban:[null,43200,0]};
// what each rank may do at all
const NEED={warn:1,kick:1,mute:1,sban:1,spec:1,suspect:1,note:1,up:1,unmute:2,ban:2,freeze:2,goto:2,back:2,decide:2,unban:3,unsban:3,link:3,close:3,move:3,say:3,clear:3,take:3,give:3,appeal:3};
const PUNISH=['warn','kick','mute','sban','ban'],SAID={warn:'Warned',kick:'Kicked',mute:'Muted',unmute:'Unmuted',sban:'Banned from a lobby',unsban:'Lifted a lobby ban',ban:'Banned from the game',unban:'Unbanned',spec:'Watched',suspect:'Marked as a suspect',note:'Wrote a note',up:'Sent a case to a Mod',decide:'Decided a case',freeze:'Froze',goto:'Went to',back:'Went back',link:'Banned a linked account',close:'Closed a lobby',move:'Moved',say:'Announced',clear:'Cleared objects',take:'Took back',give:'Gave back',appeal:'Answered an appeal',undo:'Undid'};
const id13=()=>String(Date.now()).padStart(15,'0')+Math.random().toString(36).slice(2,6),plain=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
export class Staff{
  constructor(reg){this.r=reg;this.s=reg.s;this.wrong=new Map();this.fake=new Map();this.rep=new Map();this.al=new Map()}
  one(f){return this.r.one(f)}
  rec(uid){return this.s.get('st:'+uid)}
  // the rank that counts right now: a suspended member has none
  async rank(uid){const m=await this.rec(uid);return m&&!m.sus?m.r:0}
  async limits(){const l=await this.s.get('stlim')||{};return Object.fromEntries(Object.keys(LIMITS).map(k=>[k,LIMITS[k].map((v,i)=>l[k]?.[i]??v)]))}
  async warnOwner(what,who='',more='',uid=''){await this.s.put('oa:'+id13(),{at:Date.now(),what,who,more,uid})}
  async list(prefix){return [...await this.s.list(prefix)]}
  // ---- codes. Made here, shown to the owner only
  async make(r,n){const out=[];while(out.length<n){const c=[...crypto.getRandomValues(new Uint8Array(LONG))].map(x=>ABC[x%32]).join('');if(await this.s.get('sc:'+c))continue;await this.s.put('sc:'+c,{r,at:Date.now()+out.length});out.push(c)}return out}
  async first(){if(await this.s.get('scinit'))return;await this.s.put('scinit',1);for(const r of [1,2,3])await this.make(r,START[r])}
  async redeem(uid,code,n,net){const c=plain(code);if(this.r.slow(net)||!this.r.guess.take())return{error:'slow down'};const bad=async()=>{const k=net||uid,w=this.wrong.get(k)||{n:0,t:Date.now()};if(Date.now()-w.t>36e5){w.n=0;w.t=Date.now()}w.n++;this.wrong.set(k,w);if(this.wrong.size>4000)this.wrong.clear();if(w.n===6||w.n===25)await this.warnOwner('Somebody keeps guessing staff codes',(await this.s.get('a:'+uid))?.n||cleanName(n),w.n+' wrong codes within an hour',uid);return{error:'bad'}};if(c.length!==LONG)return bad();
    // one at a time, so that two people who enter it in the same moment cannot both have it
    return this.one(async()=>{const k=await this.s.get('sc:'+c);if(!k)return bad();if(k.rev)return{error:'revoked'};if(k.uid)return{error:'used'};if(await this.r.banned(uid,''))return{error:'banned'};if(await this.r.owns(uid))return{error:'owner'};const m=await this.rec(uid);if(m&&m.r>=k.r)return{error:'had'};const a=await this.r.acct(uid,n);await this.r.put(uid,a);k.uid=uid;k.n=a.n;k.used=Date.now();await this.s.put('sc:'+c,k);await this.setRank(uid,k.r,'code');return{ok:1,rank:k.r}})}
  async setRank(uid,r,how){const m=await this.rec(uid),a=await this.s.get('a:'+uid);if(!r){await this.s.delete('st:'+uid);await this.s.put('sx:'+uid,{n:a?.n,r:m?.r||0,at:Date.now()})}else await this.s.put('st:'+uid,{at:Date.now(),tag:0,read:0,...m,r,sus:0,pause:0});await this.r.tell(uid,{op:'rank',r,tag:m?.tag||0});await this.r.log(r?(m?(r>m.r?'Promoted to ':'Changed to '):'Became ')+RANKS[r]:'Removed from the staff',a?.n||'',how==='code'?'with a code':'')}
  // ---- what stands in the book. Entries are added and never changed; an undo is a new entry and a mark of its own
  async write(me,what,o={}){const e={id:id13(),at:Date.now(),by:me.uid,byn:me.n,rank:me.r,what,...o};await this.s.put('sl:'+e.id,e);return e}
  async log(f=()=>true,n=200){const l=(await this.list('sl:')).map(x=>x[1]).filter(f).sort((a,b)=>b.id<a.id?-1:1).slice(0,n);for(const e of l){const u=await this.s.get('su:'+e.id);if(u)e.undone=u}return l}
  async count(uid,g){const t=Date.now()-36e5;return(await this.list('sl:')).filter(([,e])=>e.by===uid&&e.at>t&&GROUP[e.what]===g).length}
  // how somebody looks to the staff. No address, no secret: a name, and what has happened
  async brief(uid,a,on){a??=await this.s.get('a:'+uid)||{n:'Wanderer'};const b=await this.r.banned(uid,''),now=Date.now();return{uid,n:a.n,seen:a.seen||0,on:on??this.r.where(uid),mute:a.mute>now?left(a.mute)||-1:0,ban:b?left(b)||-1:0,sus:a.sus?1:0,rank:await this.r.owns(uid)?9:await this.rank(uid),warns:a.warns||0}}
  // ---- the door to all of it
  async ask(id,d,net=''){const uid=await sha(id),op=String(d?.op||''),a=await this.s.get('a:'+uid);if(!a&&op!=='code')return{error:'no'};
    if(op==='code')return this.redeem(uid,d.code,d.n,net);if(op==='report')return this.report(uid,a,d);if(op==='appeal')return this.appeal(uid,a,d);if(op==='seen'){await this.s.delete('nt:'+uid);return{ok:1}}
    const m=await this.rec(uid),own=!m&&await this.r.isOwner(uid,d.own);if(!own&&(!m||m.sus)){if(op==='me')return{r:0};const f=(this.fake.get(uid)||0)+1;this.fake.set(uid,f);if(this.fake.size>4000)this.fake.clear();if(f===3||f===30)await this.warnOwner('Fake staff requests',a.n,`asked for "${cleanSay(op)}" without a rank, ${f} times`,uid);return{error:'no'}}
    const me={uid,n:a.n,r:own?4:m.r,m:m||{},own};
    if(op==='me'){const L=await this.limits(),x={};for(const g of Object.keys(LIMITS))x[g]=own?[0,999]:[await this.count(uid,g),L[g][me.r-1]];return{r:me.r,read:own||m.read===RULES?1:0,pause:m?.pause?1:0,tag:m?.tag?1:0,use:x,reasons:REASONS,kinds:KINDS}}
    if(op==='read'){if(own)return{ok:1};m.read=RULES;await this.s.put('st:'+uid,m);return{ok:1}}
    if(!own&&m.read!==RULES)return{error:'read'};if(!own&&m.pause)return{error:'paused'};
    if(op==='tag'){m.tag=d.v?1:0;await this.s.put('st:'+uid,m);await this.r.tell(uid,{op:'rank',r:m.r,tag:m.tag});return{ok:1,tag:m.tag}}
    if(op==='act')return this.one(()=>this.act(me,d));if(op==='undo')return this.one(()=>this.undo(me,String(d.ref||'')));if(op==='case')return this.one(()=>this.case(me,d));if(op==='answer')return me.r<3?{error:'rank'}:this.one(()=>this.answer(me,String(d.uid||''),!!d.yes,cleanSay(d.note)));
    return this.show(me,op,d)}
  async show(me,op,d){const r=me.r,all=this.r.dir?.all()||[];switch(op){
    case'players':{const c=this.r.where(me.uid),R=all.find(x=>x.code===c);if(!R)return{l:[],code:''};const l=[];for(const p of R.l||[])if(p.uid!==me.uid)l.push(await this.brief(p.uid,null,c));return{l,code:c}}
    case'find':{if(r<2)return{error:'rank'};const q=cleanName(d.q||'').toLowerCase(),on=new Map();for(const R of all)for(const p of R.l||[])on.set(p.uid,R.code);const l=[];for(const [k,a] of await this.list('a:')){if(d.q&&!a.n.toLowerCase().includes(q)||k.slice(2)===me.uid)continue;l.push([k.slice(2),a])}l.sort((x,y)=>!!on.get(y[0])-!!on.get(x[0])||(y[1].seen||0)-(x[1].seen||0));const o=[];for(const [u,a] of l.slice(0,60))o.push(await this.brief(u,a,on.get(u)||''));return{l:o,n:l.length}}
    case'page':{const u=String(d.uid);if(!okUid(u)||!await this.s.get('a:'+u))return{error:'bad'};const b=await this.brief(u),notes=await this.s.get('no:'+u)||[],o={...b,notes:notes.slice(-20).reverse()};if(r<2){o.seen=0;return o}o.hist=(await this.log(e=>e.on===u&&PUNISH.concat(['unmute','unban','suspect']).includes(e.what),40)).map(e=>this.line(me,e));o.cases=(await this.list('cs:')).map(x=>x[1]).filter(c=>c.uid===u).slice(-8).map(c=>this.tidy(me,c));o.alerts=(await this.list('ca:')).map(x=>x[1]).filter(c=>c.uid===u).length;if(r>2)o.link=await this.linked(u);return o}
    case'cases':{const l=(await this.list('cs:')).map(x=>x[1]).filter(c=>c.st!=='done'&&(r>1||c.st!=='up'||c.sent===me.uid));l.sort((a,b)=>b.w-a.w||a.at-b.at);return{l:l.slice(0,60).map(c=>this.tidy(me,c)),n:l.length}}
    case'alerts':{if(r<2)return{error:'rank'};const l=(await this.list('ca:')).map(x=>x[1]).sort((a,b)=>b.last-a.last).slice(0,40);for(const c of l)c.rank=await this.rank(c.uid);return{l}}
    case'rooms':{if(r<2)return{error:'rank'};const open=new Set((await this.list('cs:')).map(x=>x[1]).filter(c=>c.st!=='done').map(c=>c.room));return{l:all.filter(x=>x.pub||r>2||open.has(x.code)).map(({code,pub,hard,lv,players,l})=>({code,pub,hard,lv,players,rep:open.has(code)?1:0,l:(l||[]).map(p=>p.n)}))}}
    case'mine':return{l:(await this.log(e=>e.by===me.uid,120)).map(e=>this.line(me,e))};
    case'team':if(r<2)return{error:'rank'};return{l:(await this.log(e=>e.by!==me.uid&&e.rank<r&&(r>2||e.rank===1),200)).map(e=>this.line(me,e))};
    case'appeals':{if(r<3)return{error:'rank'};const l=(await this.list('ap:')).map(x=>x[1]).filter(a=>!a.done).sort((a,b)=>a.at-b.at);for(const a of l)Object.assign(a,{who:await this.brief(a.uid)});return{l:l.slice(0,40)}}
    default:return{error:'bad'}}}
  // one line of the book as the staff see it: admins and the owner see who did it
  line(me,e){return{id:e.id,at:e.at,what:SAID[e.what]||e.what,k:e.what,n:e.n||'',why:e.why!=null?REASONS[e.why]:'',note:e.note||'',m:e.m??null,by:me.r>2||e.by===me.uid?e.byn:RANKS[e.rank],undone:e.undone?1:0,can:!e.undone&&this.may(me,e)?1:0}}
  tidy(me,c){return{id:c.id,uid:c.uid,n:c.n,at:c.at,w:c.w,st:c.st,room:me.r>1||c.room===this.r.where(me.uid)?c.room:'',who:c.byn||'',mine:c.by===me.uid?1:0,rs:c.rs.slice(-6).map(r=>({kind:KINDS[r.kind],n:r.n,note:r.note,at:r.at})),up:c.up||'',upn:c.upn||'',on:this.r.where(c.uid)?1:0}}
  // ---- doing something to somebody
  async act(me,d){const what=String(d.what||''),need=NEED[what],r=me.r;if(!Object.hasOwn(NEED,what)||r<need)return{error:'rank'};const mine=this.r.where(me.uid),note=cleanSay(d.note),t=String(d.uid||'');let m=Math.floor(+d.m||0);
    if(['close','say','clear'].includes(what))return this.lobby(me,what,d,note);
    if(what==='back'){if(!mine)return{error:'apart'};await this.r.push(mine,{op:'back',uid:me.uid});return{ok:1}}
    if(what==='spec'&&!t){if(mine)await this.r.push(mine,{op:'spec',uid:me.uid,to:''});return{ok:1}}
    if(!okUid(t))return{error:'bad'};const a=await this.s.get('a:'+t);if(!a)return{error:'bad'};if(t===me.uid)return{error:'self'};if(await this.r.owns(t))return{error:'above'};const tr=(await this.rec(t))?.r||0;if(tr>=r&&!me.own)return{error:'above'};
    const code=this.r.where(t),open=(await this.list('cs:')).map(x=>x[1]).filter(c=>c.uid===t&&c.st!=='done');
    // a Trial Mod looks after the lobby they are in, and after the cases they have taken
    if(r<2&&what!=='note'&&!(code&&code===mine)&&!open.some(c=>c.by===me.uid||c.sent===me.uid))return{error:'apart'};
    let why=null;if(PUNISH.includes(what)||what==='link'){why=d.why;if(!Number.isInteger(why)||why<0||why>=REASONS.length)return{error:'reason'}}
    if(MOST[what]){const max=MOST[what][Math.min(3,r)-1];if(max===null)return{error:'rank'};if(m<0||max&&(m<1||m>max))return{error:'long',max};m=Math.min(m,525600)}
    const big=(what==='ban'||what==='link')&&!m;if(big&&(cleanSay(d.ev).length<8||d.sure!==true))return{error:'evidence'};
    const g=GROUP[what]||(what==='link'?'ban':'');if(g&&!me.own){const L=(await this.limits())[g][r-1];if(await this.count(me.uid,g)>=L){me.m.pause=Date.now();await this.s.put('st:'+me.uid,me.m);await this.r.tell(me.uid,{op:'rank',r,tag:me.m.tag,pause:1});await this.warnOwner('Went over the hourly limit, tools paused',me.n,`${RANKS[r]}: more than ${L} ${g}s in an hour`,me.uid);return{error:'paused'}}}
    const now=Date.now(),say=`${REASONS[why]||''}`,T=span(m),entry={on:t,n:a.n,why,note,m:MOST[what]||what==='link'?m:undefined,ev:cleanSay(d.ev)||undefined,room:code||undefined};
    switch(what){
      case'warn':a.warns=(a.warns||0)+1;await this.r.put(t,a);await this.notice(t,{k:'warn',t:say+(note?': '+note:'')});break;
      case'kick':if(!code)return{error:'gone'};await this.r.push(code,{op:'kick',uid:t,why:'You were kicked: '+say});break;
      case'mute':entry.was=a.mute||0;a.mute=until(m);a.mwhy=say;await this.r.put(t,a);await this.r.tell(t,{op:'mute',until:a.mute,why:say});break;
      case'unmute':entry.was=a.mute||0;delete a.mute;await this.r.put(t,a);await this.r.tell(t,{op:'mute',until:0});break;
      case'sban':{const c=plain(d.code)||code;if(!c)return{error:'gone'};if(r<2&&c!==mine&&!open.some(x=>x.room===c))return{error:'apart'};entry.room=c;await this.s.put('sb:'+c+':'+t,{until:until(m),n:a.n,at:now,why:say});if(code===c)await this.r.push(code,{op:'out',uid:t,why:`You are banned from this lobby ${T==='for good'?T:'for '+T}: ${say}`,by:{n:me.n,r:me.own?'Owner':RANKS[me.r],why:say,m,game:0}});break}
      case'unsban':for(const [k] of await this.list('sb:'))if(k.endsWith(':'+t))await this.s.delete(k);break;
      case'link':case'ban':entry.was=(await this.s.get('ban:'+t))||null;await this.s.put('ban:'+t,{n:a.n,until:until(m),at:now,net:'',why:say,by:me.r,who:me.n,wr:me.own?'Owner':RANKS[me.r]});await this.s.delete('ap:'+t);await this.r.tell(t,{op:'out',why:`You are banned ${T==='for good'?T:'for '+T}: ${say}`,by:{n:me.n,r:me.own?'Owner':RANKS[me.r],why:say,m,game:1}});break;
      case'unban':entry.was=await this.s.get('ban:'+t)||null;if(!entry.was)return{error:'not'};await this.s.delete('ban:'+t);if(entry.was.net)await this.s.delete('bnet:'+entry.was.net);await this.s.delete('ap:'+t);break;
      case'suspect':entry.was=a.sus||0;if(a.sus)delete a.sus;else a.sus=now;await this.r.put(t,a);entry.off=a.sus?0:1;break;
      case'note':{if(note.length<2)return{error:'text'};const l=await this.s.get('no:'+t)||[];l.push({at:now,t:note,by:me.n,r:me.r});await this.s.put('no:'+t,l.slice(-50));break}
      case'spec':if(!code)return{error:'gone'};if(r<2&&!open.length)return{error:'report'};if(code!==mine)return{error:'apart',code:r>1?code:''};await this.r.push(code,{op:'spec',uid:me.uid,to:t});break;
      case'freeze':if(!code)return{error:'gone'};await this.r.push(code,{op:'freeze',uid:t,v:d.v?1:0,by:me.uid});entry.off=d.v?0:1;break;
      case'goto':if(!code)return{error:'gone'};if(code!==mine)return{error:'apart',code};await this.r.push(code,{op:'goto',uid:me.uid,to:t});break;
      case'move':{const c=plain(d.code);if(!code)return{error:'gone'};if(!/^[A-Z0-9]{1,10}$/.test(c))return{error:'bad'};await this.r.push(code,{op:'move',uid:t,code:c});entry.note=c;break}
      case'take':case'give':{if(!this.r.bank)return{error:'later'};const x=await this.r.bank.fix(t,what,d,note);if(x?.error)return x;entry.note=x.text;entry.was=x.was;break}
      default:return{error:'bad'}}
    const e=await this.write(me,what,entry);if(PUNISH.includes(what))for(const c of open)if(c.by===me.uid||!c.by)await this.finish(c,me,what);return{ok:1,id:e.id,text:(SAID[what]||what)+(entry.m!=null?', '+T:'')+'.'}}
  // ---- whole lobbies, for Admins
  async lobby(me,what,d,note){const c=plain(d.code);if(what==='say'){const t=cleanSay(d.t);if(t.length<2)return{error:'text'};const to=c?[c]:(this.r.dir?.all()||[]).map(x=>x.code);for(const x of to)await this.r.push(x,{op:'say',t}).catch(()=>{});await this.write(me,'say',{n:c||'the whole game',note:t});return{ok:1,text:'Said in '+to.length+' lobb'+(to.length===1?'y':'ies')+'.'}}
    if(!(this.r.dir?.all()||[]).some(x=>x.code===c))return{error:'gone'};if(what==='close'&&d.sure!==true)return{error:'sure'};await this.r.push(c,what==='close'?{op:'close',why:'This lobby was closed by the staff'+(note?': '+note:'.')}:{op:'clear'});await this.write(me,what,{n:c,note});return{ok:1,text:what==='close'?'Closed.':'Cleared.'}}
  // ---- taking something back. Up the ladder only: a Mod undoes Trial Mods, an Admin undoes both, everybody their own, the owner everything
  may(me,e){if(['undo','say','close','goto','back','spec','note','decide','appeal','up','move','clear'].includes(e.what))return false;return me.own||e.by===me.uid||e.rank<me.r&&(me.r>2||e.rank===1&&me.r>1)}
  async undo(me,id){const e=/^\w{10,24}$/.test(id)&&await this.s.get('sl:'+id);if(!e)return{error:'bad'};if(await this.s.get('su:'+id))return{error:'done'};if(!this.may(me,e))return{error:me.r<4&&e.rank>=me.r?'above':'rank'};const a=await this.s.get('a:'+e.on);if(a)switch(e.what){
      case'mute':case'unmute':if(e.was>Date.now())a.mute=e.was;else delete a.mute;await this.r.put(e.on,a);await this.r.tell(e.on,{op:'mute',until:a.mute||0});break;
      case'sban':await this.s.delete('sb:'+e.room+':'+e.on);break;case'ban':case'link':if(e.was)await this.s.put('ban:'+e.on,e.was);else await this.s.delete('ban:'+e.on);break;
      case'unban':if(e.was&&e.was.until>Date.now()){await this.s.put('ban:'+e.on,e.was);await this.r.tell(e.on,{op:'out',why:'Your ban is back in force.'})}break;
      case'warn':a.warns=Math.max(0,(a.warns||0)-1);await this.r.put(e.on,a);break;case'suspect':if(e.was)a.sus=e.was;else delete a.sus;await this.r.put(e.on,a);break;
      case'freeze':await this.r.tell(e.on,{op:'freeze',v:0});break;case'take':case'give':await this.r.bank?.unfix(e.on,e.was);break}
    await this.s.put('su:'+id,{by:me.uid,byn:me.n,at:Date.now()});await this.write(me,'undo',{on:e.on,n:e.n,note:SAID[e.what]+' by '+e.byn});return{ok:1,text:'Undone.'}}
  // ---- reports from players
  async report(uid,a,d){const t=String(d.uid||''),kind=d.kind|0,now=Date.now();if(!okUid(t)||t===uid||kind<0||kind>=KINDS.length)return{error:'bad'};const b=await this.s.get('a:'+t);if(!b)return{error:'bad'};const room=this.r.where(uid)||'';/* only somebody you have really met: in the same lobby now, or within the last quarter of an hour */if(!this.r.dir?.met(uid,t))return{error:'apart'};
    let k=this.rep.get(uid);if(!k){if(this.rep.size>4000)this.rep.clear();this.rep.set(uid,k=new Bucket(1/180,4))}if(!k.take())return{error:'slow down'};
    return this.one(async()=>{const note=cleanSay(d.note),l=(await this.list('cs:')).map(x=>x[1]),c=l.find(c=>c.uid===t&&c.st!=='done');if(l.some(c=>c.uid===t&&c.rs.some(r=>r.by===uid&&now-r.at<864e5)))return{ok:1,had:1};const r={by:uid,n:a.n,kind,note,at:now,room};
      // somebody whose reports keep turning out wrong weighs less
      const w=WEIGHT[kind]*(a.trust===0?.25:1);if(c){c.rs.push(r);c.w+=w;c.n=b.n;c.room=room;await this.s.put('cs:'+c.id,c)}else{const id=id13();await this.s.put('cs:'+id,{id,uid:t,n:b.n,at:now,room,st:'open',w,rs:[r]})}await this.r.toStaff?.({op:'bell'});return{ok:1}})}
  async finish(c,me,how){c.st='done';c.end=Date.now();c.by=me.uid;c.byn=me.n;c.how=how;await this.s.put('cs:'+c.id,c);for(const r of new Set(c.rs.map(r=>r.by)))await this.notice(r,{k:'news',t:`Your report about ${c.n} has been dealt with. Thank you for helping.`})}
  async case(me,d){const c=/^\w{10,24}$/.test(String(d.ref))&&await this.s.get('cs:'+d.ref);if(!c||c.st==='done')return{error:'gone'};const free=!c.by||c.by===me.uid;switch(d.do){
      case'claim':if(c.st==='up'&&me.r<2)return{error:'rank'};if(!free)return{error:'taken',n:c.byn};c.by=me.uid;c.byn=me.n;if(c.st==='open')c.st='claimed';await this.s.put('cs:'+c.id,c);return{ok:1};
      case'drop':if(c.by!==me.uid&&me.r<3)return{error:'taken'};delete c.by;delete c.byn;if(c.st==='claimed')c.st='open';await this.s.put('cs:'+c.id,c);return{ok:1};
      case'up':{if(!free)return{error:'taken'};const t=cleanSay(d.note);if(t.length<3)return{error:'text'};c.st='up';c.up=t;c.upn=me.n;c.sent=me.uid;delete c.by;delete c.byn;await this.s.put('cs:'+c.id,c);await this.write(me,'up',{on:c.uid,n:c.n,note:t});return{ok:1}}
      case'yes':case'no':if(c.st==='up'&&me.r<2)return{error:'rank'};if(!free)return{error:'taken',n:c.byn};await this.write(me,'decide',{on:c.uid,n:c.n,note:(d.do==='yes'?'justified':'nothing wrong')+(d.note?': '+cleanSay(d.note):'')});if(d.do==='no')for(const r of c.rs){const a=await this.s.get('a:'+r.by);if(a){a.wrongs=(a.wrongs||0)+1;if(a.wrongs>4)a.trust=0;await this.r.put(r.by,a)}}await this.finish(c,me,d.do);return{ok:1}
      }return{error:'bad'}}
  // ---- a banned player asks for another look, once for each ban
  async appeal(uid,a,d){const b=await this.s.get('ban:'+uid);if(!b||b.until<Date.now())return{error:'not'};const t=cleanSay(d.t);if(t.length<4)return{error:'text'};return this.one(async()=>{const o=await this.s.get('ap:'+uid);if(o)return{error:'had'};await this.s.put('ap:'+uid,{uid,n:a.n,t,at:Date.now(),why:b.why||'',left:left(b.until)});return{ok:1}})}
  async answer(me,uid,yes,note){const o=await this.s.get('ap:'+uid);if(!o||o.done)return{error:'gone'};if(yes){await this.s.delete('ban:'+uid);await this.s.delete('ap:'+uid)}else{o.done=1;await this.s.put('ap:'+uid,o)}await this.write(me,'appeal',{on:uid,n:o.n,note:(yes?'ban lifted':'ban stays')+(note?': '+note:'')});return{ok:1}}
  // ---- cheat alerts from the lobbies. A lobby only says what it saw; nobody is ever banned by this
  async alert(x){if(!okUid(x?.uid))return;const now=Date.now(),k=x.uid+'|'+x.why,o=this.al.get(k);if(this.al.size>2000)this.al.clear();return this.one(async()=>{if(o&&now-o.t<18e4){const c=await this.s.get('ca:'+o.id);if(c){c.n++;c.last=now;c.conf=Math.min(99,Math.max(c.conf,x.conf)+2);if(x.path?.length)c.path=x.path;o.t=now;await this.s.put('ca:'+o.id,c);return}}const id=id13(),a=await this.s.get('a:'+x.uid);this.al.set(k,{id,t:now});await this.s.put('ca:'+id,{id,uid:x.uid,who:a?.n||cleanName(x.n),why:cleanSay(x.why),lv:x.lv|0,room:x.room,at:now,last:now,n:1,conf:Math.max(1,Math.min(99,x.conf|0)),path:(x.path||[]).slice(-60),done:cleanSay(x.done),lag:x.lag?1:0});const all=(await this.list('ca:')).map(y=>y[0]).sort();for(const y of all.slice(0,-300))await this.s.delete(y)})}
  // accounts that came from the same place as this one; only how many and which, never from where
  async linked(uid){const a=await this.s.get('a:'+uid);if(!a?.nh?.length)return[];const o=[];for(const [k,b] of await this.list('a:')){const u=k.slice(2);if(u===uid||!b.nh?.some(x=>a.nh.includes(x)))continue;o.push({uid:u,n:b.n,ban:await this.r.banned(u,'')?1:0,at:b.seen||0})}return o.slice(0,12)}
  // something a player has to read: now if they are here, otherwise the next time they come
  async notice(uid,m){if(this.r.where(uid)){await this.r.tell(uid,{op:'note',...m});if(m.k!=='warn')return}const l=await this.s.get('nt:'+uid)||[];l.push({...m,at:Date.now()});await this.s.put('nt:'+uid,l.slice(-6))}
  // ---- the owner's side
  async owner(d){const all=async()=>{const o=[];for(const [k,m] of await this.list('st:')){const uid=k.slice(3),a=await this.s.get('a:'+uid),L=(await this.list('sl:')).map(x=>x[1]).filter(e=>e.by===uid);let u=0;for(const e of L)if(await this.s.get('su:'+e.id))u++;o.push({uid,n:a?.n||'?',r:m.r,sus:m.sus?1:0,pause:m.pause?1:0,seen:a?.seen||0,on:this.r.where(uid),acts:L.filter(e=>e.what!=='undo').length,und:u,at:m.at})}return o.sort((a,b)=>b.r-a.r||b.seen-a.seen)};
    switch(d.op){
      case'staff':return{l:await all()};
      case'scodes':{await this.first();const l=[];for(const [k,c] of await this.list('sc:')){const a=c.uid?await this.s.get('a:'+c.uid):null;l.push({c:k.slice(3),r:c.r,at:c.at,s:c.rev?'revoked':c.uid?'used':'unused',n:a?.n||c.n||'',used:c.used||0})}return{l:l.sort((a,b)=>a.r-b.r||b.at-a.at)}}
      case'smake':return this.one(async()=>{await this.first();const r=d.r|0,n=Math.max(1,Math.min(20,d.n|0));if(r<1||r>3)return{error:'bad'};await this.make(r,n);await this.r.log(`Made ${n} ${RANKS[r]} code${n>1?'s':''}`);return{ok:1}});
      case'srev':case'sswap':return this.one(async()=>{const k='sc:'+plain(d.code),c=await this.s.get(k);if(!c)return{error:'bad'};if(!c.rev&&!c.uid){c.rev=Date.now();await this.s.put(k,c)}else if(d.op==='srev')return{error:c.uid?'used':'revoked'};if(d.op==='sswap')await this.make(c.r,1);await this.r.log((d.op==='sswap'?'Replaced a ':'Revoked a ')+RANKS[c.r]+' code');return{ok:1}});
      case'srank':return this.one(async()=>{const r=d.r|0;if(!okUid(d.uid)||r<0||r>3||await this.r.owns(d.uid)||!await this.s.get('a:'+d.uid))return{error:'bad'};await this.setRank(d.uid,r,'owner');return{ok:1}});
      case'ssus':case'sgo':return this.one(async()=>{const m=okUid(d.uid)&&await this.rec(d.uid);if(!m)return{error:'bad'};if(d.op==='sgo')m.pause=0;else m.sus=d.v?Date.now():0;await this.s.put('st:'+d.uid,m);await this.r.tell(d.uid,{op:'rank',r:m.sus?0:m.r,tag:m.tag,pause:m.pause?1:0});await this.r.log(d.op==='sgo'?'Gave the tools back to':m.sus?'Suspended':'Ended the suspension of',(await this.s.get('a:'+d.uid))?.n||'');return{ok:1}});
      case'slog':return{l:(await this.log(()=>true,400)).map(e=>this.line({r:4,own:1},e))};
      case'sundo':return this.one(()=>this.undo({uid:d.me,n:'the owner',r:4,own:1},String(d.ref||'')));
      case'salerts':return{l:(await this.list('oa:')).map(x=>x[1]).sort((a,b)=>b.at-a.at).slice(0,120)};
      case'slims':{if(d.set&&typeof d.set==='object'){const l=await this.limits();for(const k of Object.keys(LIMITS))if(Array.isArray(d.set[k]))l[k]=l[k].map((v,i)=>Number.isInteger(d.set[k][i])?Math.max(0,Math.min(500,d.set[k][i])):v);await this.s.put('stlim',l);await this.r.log('Changed the staff limits')}return{l:await this.limits()}}}return null}
}
