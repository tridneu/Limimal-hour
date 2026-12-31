// Peer-to-peer rooms. GitHub Pages serves the files; players then find each other through public Nostr relays
// (only used for the handshake, and end-to-end encrypted) and everything after that is direct WebRTC.
import {joinRoom} from '../vendor/trystero.js';import {Guard,isBanned,ban,FIELDS} from './anticheat.js';
export const VERSION='1.0.0',MAX=8;
export class Net{
  constructor(cb){this.cb=cb;this.peers=new Map();this.id=null;this.since=0;this.seq=0;this.hostId=null;this.build='dev'}
  get isHost(){return !this.room||this.hostId===this.uid||this.hostId===null}
  async join(code,me,cfg={}){await this.leave();this.me=me;this.since=Date.now();const conf={appId:'backrooms-vr-limimal-hour',password:'lv-'+code,maxUsers:MAX,identity:'local',...(cfg.relays?{relayConfig:{urls:cfg.relays}}:{}),...(cfg.turn?{turnConfig:cfg.turn}:{})};const room=this.room=joinRoom(conf,'room-'+code);this.code=code;const self=await room.getSelf();this.uid=self.userId;this.hostId=this.uid;
    room.onError?.(e=>this.cb.error?.(e));const A=n=>room.makeAction(n);this.aHi=A('hi');this.aP=A('p');this.aM=A('m');this.aE=A('e');
    this.aHi.onMessage((d,c)=>this.hello(d,c));
    this.aP.onMessage((d,c)=>{const p=this.peers.get(c.peerId);if(!p||p.guard.out)return;let f=d;if(d instanceof ArrayBuffer)f=new Float32Array(d);else if(ArrayBuffer.isView(d)&&!(d instanceof Float32Array)){if(d.byteLength%4)return p.guard.flag('malformed data',3);const u=new Uint8Array(d.byteLength);u.set(new Uint8Array(d.buffer,d.byteOffset,d.byteLength));f=new Float32Array(u.buffer)}const lv=this.cb.level();if(lv&&p.guard.pose(f,lv)&&f[2]===lv.n){p.prev=p.pose;p.pose=f;p.at=performance.now()}if(p.guard.out)this.expel(p)});
    this.aM.onMessage((d,c)=>{const p=this.peers.get(c.peerId);if(!p||p.uid!==this.hostId)return;const u=new Uint8Array(d.byteLength);u.set(new Uint8Array(d.buffer||d,d.byteOffset||0,d.byteLength));if(u.byteLength%4)return;this.cb.monsters?.(new Float32Array(u.buffer),p)});
    this.aE.onMessage((d,c)=>{const p=this.peers.get(c.peerId);if(!p||p.guard.out||!p.guard.event())return p?.guard.out&&this.expel(p);if(!d||typeof d!=='object'||typeof d.k!=='string')return p.guard.flag('malformed data',2);if(d.k==='vote')return this.vote(p,d);this.cb.event?.(d,p)});
    room.onPeerJoin(({peerId,userId})=>{if(isBanned(userId)){this.cb.notice?.('A banned player tried to join and is being ignored.');return}if(this.peers.has(peerId))return;const p={id:peerId,uid:userId,name:'Wanderer',color:'#d8b838',since:Infinity,guard:new Guard(userId,'Wanderer'),pose:null,at:0};p.guard.allow(6);this.peers.set(peerId,p);this.greet(peerId);if(this.stream)room.addStream(this.stream,{target:peerId}).catch(()=>{});this.cb.join?.(p)});
    room.onPeerLeave(({peerId})=>{const p=this.peers.get(peerId);if(!p)return;this.peers.delete(peerId);this.elect();this.cb.leave?.(p)});
    room.onPeerStream((s,{peerId})=>{const p=this.peers.get(peerId);if(p&&!p.guard.out){p.voice?.stop();p.stream=s;this.cb.voice?.(p,s)}});
    return this.uid}
  greet(target){const l=this.cb.level();this.aHi?.send({v:VERSION,b:this.build,n:this.me.name,c:this.me.color,s:this.since,l:l?.n??-1,sd:l?.seed??0},target?{target}:undefined).catch(()=>{})}
  hello(d,c){const p=this.peers.get(c.peerId);if(!p||typeof d!=='object'||!d)return;if(d.v!==VERSION||(d.b!==this.build&&this.build!=='dev'&&d.b!=='dev')){this.cb.notice?.(`${p.name} is running a different or modified build and was not let in.`);p.guard.out=true;p.guard.reason='modified build';this.expel(p,false);return}
    p.name=String(d.n||'Wanderer').replace(/[^\p{L}\p{N} _.\-]/gu,'').slice(0,16)||'Wanderer';p.color=/^#[0-9a-f]{6}$/i.test(d.c)?d.c:'#d8b838';p.guard.name=p.name;if(p.since===Infinity&&Number.isFinite(d.s))p.since=Math.max(d.s,Date.now()-864e5);p.lv=d.l|0;p.sd=d.sd>>>0;this.elect();this.cb.hello?.(p)}
  elect(){let b=[this.since,this.uid];for(const p of this.peers.values())if(!p.guard.out&&(p.since<b[0]||p.since===b[0]&&p.uid<b[1]))b=[p.since,p.uid];const was=this.hostId;this.hostId=b[1];if(was!==this.hostId)this.cb.host?.(this.isHost)}
  pose(f){f[0]=++this.seq;if(this.peers.size)this.aP?.send(new Uint8Array(f.buffer.slice(0))).catch(()=>{})}
  monsters(f){if(this.peers.size&&this.isHost)this.aM?.send(new Uint8Array(f.buffer.slice(0))).catch(()=>{})}
  event(d,target){if(this.peers.size)this.aE?.send(d,target?{target}:undefined).catch(()=>{})}
  setStream(s){this.stream=s;if(this.room&&s)this.room.addStream(s).catch(()=>{})}
  vote(p,d){const t=[...this.peers.values()].find(x=>x.uid===d.u);if(!t||t===p)return;t.guard.votes.add(p.uid);const n=this.peers.size;if(t.guard.votes.size>=2&&t.guard.votes.size>(n-1)/2&&!t.guard.out){t.guard.out=true;t.guard.reason='voted out by the room';this.expel(t)}}
  voteOut(p){p.guard.votes.add(this.uid);p.muted=true;this.event({k:'vote',u:p.uid});if(p.guard.votes.size>=2&&p.guard.votes.size>(this.peers.size-1)/2){p.guard.out=true;p.guard.reason='voted out by the room';this.expel(p)}}
  expel(p,persist=true){if(p.expelled)return;p.expelled=true;p.pose=null;p.voice?.stop();p.voice=null;if(persist){ban(p.uid);this.event({k:'vote',u:p.uid})}this.elect();this.cb.expel?.(p)}
  tick(dt){for(const p of this.peers.values())p.guard.tick(dt)}
  async leave(){const r=this.room;this.room=null;this.hostId=null;for(const p of this.peers.values())this.cb.leave?.(p);this.peers.clear();if(r)await r.leave().catch(()=>{})}
}
export {FIELDS};
