// What the skin-stealers know about you. While you play, each player's own game keeps a few seconds of how the people around
// it stand, wave, walk and run, and a few short things they said. A disguised skin-stealer plays those back.
// All of it stays in this device's memory. Nothing here is saved or uploaded, and it is wiped when the person leaves.
import * as THREE from '../vendor/three.module.js';import {clamp,lerp} from './util.js';
const V=THREE.Vector3,Q=THREE.Quaternion,UP=new V(0,1,0),STEP=.08,N=26,PACKET=40,GAP=500,LONG=95,TAIL=8,SHORT=8,SAID=12;
const q=new Q(),q2=new Q(),v=new V(),pick=a=>a[Math.floor(Math.random()*a.length)],mark=u=>{let h=5381;for(const b of u)h=(h*33+b)>>>0;return h};
export class Memory{
  constructor(){this.m=new Map()}
  of(k){let a=this.m.get(k);if(!a)this.m.set(k,a={said:[],open:null,move:[],idle:[],wave:[],buf:[],t:0,age:0});return a}
  forget(k){this.m.delete(k)}
  hush(k){const a=this.m.get(k);if(a){a.said=[];a.open=null}}
  // ---- voice: packets are cut into phrases wherever somebody stops talking
  hear(k,u,now=performance.now()){const a=this.of(k);if(a.open&&now-a.open.at>GAP)this.close(a,true);const o=a.open??={u:[],at:now,peak:0};o.u.push(u);o.at=now;if(o.u.length>=LONG)this.close(a,false)}
  close(a,gap){const o=a.open;a.open=null;if(gap)o.u.length=Math.max(0,o.u.length-TAIL);if(o.u.length<SHORT||o.peak<.07)return;a.said.push(o.u);if(a.said.length>SAID)a.said.shift()}
  loud(k,l){const o=this.m.get(k)?.open;if(o&&l>o.peak)o.peak=l}
  tick(now=performance.now()){for(const a of this.m.values())if(a.open&&now-a.open.at>GAP)this.close(a,true)}
  // everybody heard the same words, so the host names a phrase by the fingerprint of one packet in it, or else by how recent it is
  choose(k,want='any',last=null){const s=this.m.get(k)?.said;if(!s?.length)return null;let i=s.map((_,i)=>i);const f=i.filter(j=>want==='short'?s[j].length<42:want==='long'?s[j].length>=30:true);if(f.length)i=f;if(i.length>1&&last)i=i.filter(j=>s[j]!==last);const j=pick(i);return{j:s.length-1-j,n:s[j].length,h:mark(s[j][3]),u:s[j]}}
  find(k,j,n,h){const s=this.m.get(k)?.said;if(!s?.length)return null;const same=s.find(p=>p.some(u=>mark(u)===h));if(same)return same;let b=null,c=1e9;for(let i=0;i<s.length;i++){const d=Math.abs(s.length-1-i-j)+Math.abs(s[i].length-n)*3;if(d<c){c=d;b=s[i]}}return b}
  // ---- movement: o is a body with head, hq, L, lq, R, rq; h is how high the head is above the floor
  see(k,dt,o,h){const a=this.of(k),B=a.buf;a.t+=dt;a.age+=dt;if(a.t<STEP)return;const e=a.t;a.t=0;const l=B[B.length-1];if(!(h>.25&&h<2.1)||l&&l.p.distanceTo(o.head)>1.1){B.length=0;return}
    B.push({e,p:o.head.clone(),h,hq:o.hq.clone(),L:o.L.clone(),R:o.R.clone(),lq:o.lq.clone(),rq:o.rq.clone(),c:[o.curl[0],o.curl[1]],pt:[o.po[0],o.po[1]]});if(B.length>=N&&this.learn(a,B))B.length=0;else if(B.length>=N)B.splice(0,5)}
  learn(a,B){let T=0,path=0,hand=0,fx=0,fz=0;for(let i=1;i<B.length;i++){const x=B[i],y=B[i-1];T+=x.e;path+=Math.hypot(x.p.x-y.p.x,x.p.z-y.p.z);for(const s of ['L','R'])hand+=v.copy(x[s]).sub(x.p).add(y.p).distanceTo(y[s])}
    for(const f of B){v.set(0,0,-1).applyQuaternion(f.hq);f.lx=v.x;f.lz=v.z;fx+=v.x;fz+=v.z}const A=B[0].p,Z=B[B.length-1].p,dx=Z.x-A.x,dz=Z.z-A.z,net=Math.hypot(dx,dz),sp=net/T;hand/=T*2;let yaw,kind;
    if(sp>.55&&net/path>.82){const ux=dx/net,uz=dz/net;let look=0;for(const f of B)look+=(f.lx*ux+f.lz*uz)/B.length;if(look<.3)return false;for(let i=5;i<B.length;i+=5)if(Math.hypot(B[i].p.x-B[i-5].p.x,B[i].p.z-B[i-5].p.z)<sp*.4*.25)return false;yaw=Math.atan2(ux,uz);kind='move'}
    else if(path/T<.3){yaw=Math.atan2(fx,fz);kind=hand>.45?'wave':'idle';if(kind==='idle'&&a.idle.length>3&&a.age<8)return false}else return false;
    // everything is stored relative to a point that slides along underneath the player
    q.setFromAxisAngle(UP,-yaw-Math.PI);let t=0;const mx=B.reduce((s,f)=>s+f.p.x,0)/B.length,mz=B.reduce((s,f)=>s+f.p.z,0)/B.length;const F=B.map((f,i)=>{if(i)t+=f.e;const k=t/T,ox=kind==='move'?f.p.x-A.x-dx*k:f.p.x-mx,oz=kind==='move'?f.p.z-A.z-dz*k:f.p.z-mz;return{t,o:new V(ox,0,oz).applyQuaternion(q).clampLength(0,.3),h:f.h,H:q.clone().multiply(f.hq),L:f.L.sub(f.p).applyQuaternion(q),R:f.R.sub(f.p).applyQuaternion(q),l:q.clone().multiply(f.lq),r:q.clone().multiply(f.rq),c:f.c,pt:f.pt}});
    const c={F,T,sp:kind==='move'?sp:0,h:F.reduce((s,f)=>s+f.h,0)/F.length},S=a[kind];c.low=c.h<1.05;
    // the way they strike the ground: how far one push carries them, how wide and high the hands go, and whether both land together
    if(kind==='move'&&c.low){let hits=0,both=0,any=0,w=0,up=0;F.forEach((f,i)=>{const d=['L','R'].map(s=>f.h+f[s].y<.15);if(i){const p=F[i-1];['L','R'].forEach((s,j)=>{if(d[j]&&p.h+p[s].y>=.15)hits++})}if(d[0]||d[1])any++;if(d[0]&&d[1])both++;w+=(Math.abs(f.L.x)+Math.abs(f.R.x))/2/F.length;up=Math.max(up,f.h+f.L.y,f.h+f.R.y)});if(hits>1)c.style={len:clamp(sp*T/hits,.45,1.3),w:clamp(w,.18,.42),lift:clamp(up,.12,.4),duo:any&&both/any>.6?1:0}}
if(kind==='idle')a.age=0;S.push(c);
    // keep a spread of speeds, from a stroll to a sprint, and let newer habits replace older ones
    if(kind==='move'){if(S.length>9){let b=0,m=1e9;for(let i=0;i<S.length-1;i++)for(let j=i+1;j<S.length;j++){const d=Math.abs(S[i].sp-S[j].sp);if(d<m){m=d;b=i}}S.splice(b,1)}}else if(S.length>5)S.shift();return true}
  knows(k){const a=this.m.get(k);return a?a.move.length+a.idle.length+a.wave.length+a.said.length:0}
  talks(k){return !!this.m.get(k)?.said.length}
  // how fast this person likes to stroll and to run
  pace(k){const s=(this.m.get(k)?.move||[]).map(c=>c.sp).sort((a,b)=>a-b);return s.length?[s[Math.floor(s.length*.2)],s[Math.floor((s.length-1)*.9)]]:[1.6,3.2]}
  // everything above averaged into one manner of moving
  style(k){const L=(this.m.get(k)?.move||[]).filter(c=>c.style),o={len:.85,w:.27,lift:.2,h:.66,duo:0,own:L.length};if(!L.length)return o;const m=f=>L.reduce((s,c)=>s+f(c),0)/L.length;o.len=m(c=>c.style.len);o.w=m(c=>c.style.w);o.lift=m(c=>c.style.lift);o.h=clamp(m(c=>c.h),.45,.95);o.duo=m(c=>c.style.duo)>.5?1:0;return o}
  clip(k,sp,wave,not){const T=[this.m.get(k),...this.m.values()];for(const a of T){if(!a)continue;let L=sp>.25?a.move:wave&&a.wave.length?a.wave:a.idle.length?a.idle:a.wave;if(!L.length)continue;if(sp>.25)L=[...L].sort((x,y)=>Math.abs(x.sp-sp)-Math.abs(y.sp-sp)).slice(0,3);if(L.length>1)L=L.filter(c=>c!==not);return pick(L)}return null}
}
// ---- moving by hitting the ground. One unit of c is one stroke; each hand strikes every second unit
const mod2=x=>((x%2)+2)%2,ON=.62;
export const beat=(v,len)=>clamp(.5+v/len*.8,1.2,4.2),lag=(run,duo)=>duo?.12:lerp(1,.45,run),hurry=v=>clamp((v-2.1)/1.2,0,1);
// the host moves the body with this: a shove while a palm is down, then a glide that dies away until the next one lands
export const surge=(c,off)=>{let p=0;for(const o of [0,off]){const u=mod2(c-o);if(u<ON)p+=Math.sin(Math.PI*u/ON)}return .7+.76*p};
// everybody draws the hands with this: a palm that has landed stays where it landed until the body has gone past it
export class Gait{
  constructor(o={}){this.o={w:.27,lift:.2,h:.66,duo:0,len:.85,far:.62,palm:.045,...o};this.c=0;this.v=0;this.run=0;this.hop=0;this.side=0;this.H=[0,1].map(i=>({p:new V(),from:new V(),q:new Q(),down:false,s:i?1:-1,k:1,on:0,new:1}));this.last=null;this.onHit=null}
  home(i,at,yaw,f,o){const s=this.H[i].s*this.o.w,S=Math.sin(yaw),C=Math.cos(yaw);return o.set(at.x+S*f-C*s,at.y,at.z+C*f+S*s)}
  land(h,g,hard){h.down=true;h.new=0;h.p.y=(g?.(h.p.x,h.p.z)??h.p.y)+this.o.palm;this.onHit?.(h.p,hard)}
  // at: floor under the body, c: stroke count from the host, g: (x,z) => floor height
  step(dt,at,yaw,speed,c,g){const O=this.o;if(!this.last||this.last.distanceTo(at)>2){this.last=at.clone();for(const [i,h] of this.H.entries()){this.home(i,at,yaw,.2,h.p);h.p.y+=O.palm;h.down=true;h.k=1}}
    this.v=lerp(this.v,speed,1-Math.exp(-dt*7));this.run=lerp(this.run,hurry(this.v),1-Math.exp(-dt*4));const v=this.v,go=v>.3,fr=beat(v,O.len);let d=c-this.c;d-=Math.round(d/64)*64;this.c=Math.abs(d)>1.2?c:this.c+(go?dt*fr:0)+d*Math.min(1,dt*9);const off=lag(this.run,O.duo),reach=clamp(v*ON/fr*.55+.1,.16,O.far*.8);
    let dip=0;this.H.forEach((h,i)=>{const u=mod2(this.c-(i?off:0));h.on+=dt;
      if(go){if(u<ON){if(!h.down&&(h.k>.55||h.new)){this.home(i,at,yaw,reach,h.p);h.k=1;h.on=0;this.land(h,g,clamp(.25+v*.14,.2,1))}else if(h.down&&Math.hypot(h.p.x-at.x,h.p.z-at.z)>O.far+.12)this.lift(h)}else if(h.down)this.lift(h);
        if(!h.down){const e=clamp((u-ON)/(2-ON),0,1);h.k=u<ON?1:e;this.home(i,at,yaw,reach,v2);v2.y=(g?.(v2.x,v2.z)??at.y)+O.palm;const z=h.k*h.k*(3-2*h.k);h.p.lerpVectors(h.from,v2,z);h.p.y+=Math.sin(Math.PI*Math.min(1,h.k))*O.lift*(1+.5*this.run)}}
      else{// standing: hands rest on the floor and shuffle, one at a time, when the body turns or drifts
        this.home(i,at,yaw,.2,v2);v2.y=(g?.(v2.x,v2.z)??at.y)+O.palm;if(h.down){if(Math.hypot(h.p.x-v2.x,h.p.z-v2.z)>.2&&this.H[1-i].down&&h.on>.12){this.lift(h);h.k=0}}else{h.k=Math.min(1,h.k+dt/.24);const z=h.k*h.k*(3-2*h.k);h.p.lerpVectors(h.from,v2,z);h.p.y+=Math.sin(Math.PI*h.k)*O.lift*.6;if(h.k>=1){h.on=0;this.land(h,g,.18)}}}
      // palm flat while it carries weight; the fingers trail as it swings forward
      const t=h.down?-.55*clamp(-((h.p.x-at.x)*Math.sin(yaw)+(h.p.z-at.z)*Math.cos(yaw))/.45,0,1):-.75*Math.sin(Math.PI*h.k)+.25*h.k;h.q.setFromEuler(E.set(t,yaw+Math.PI-h.s*.12,h.s*1.5,'YXZ'));if(h.down)dip+=h.s});
    const w=off>.7?1:2,t=((this.c/w)%1+1)%1;this.hop=lerp(this.hop,go?-Math.cos(2*Math.PI*(t-.06))*lerp(.025,.1,this.run):0,1-Math.exp(-dt*18));this.side=lerp(this.side,go?dip*.035:0,1-Math.exp(-dt*8));this.last.copy(at)}
  lift(h){h.down=false;h.from.copy(h.p);h.k=0}
}
const v2=new V(),E=new THREE.Euler();
const blank=()=>({o:new V(),h:.67,H:new Q(),L:new V(-.3,-.5,-.2),R:new V(.3,-.5,-.2),l:new Q(),r:new Q(),c:[.3,.3],pt:[0,0]});
const mix=(o,a,b,k)=>{o.o.lerpVectors(a.o,b.o,k);o.h=lerp(a.h,b.h,k);o.H.slerpQuaternions(a.H,b.H,k);o.L.lerpVectors(a.L,b.L,k);o.R.lerpVectors(a.R,b.R,k);o.l.slerpQuaternions(a.l,b.l,k);o.r.slerpQuaternions(a.r,b.r,k);for(let i=0;i<2;i++){o.c[i]=lerp(a.c[i],b.c[i],k);o.pt[i]=k<.5?a.pt[i]:b.pt[i]}};
// one performer per skin-stealer. The hands always really hit the floor; what they do when it stands still, how it holds and
// turns its head, its height and its rhythm come from the person it is wearing
export class Actor{
  constructor(mem){this.mem=mem;this.c=null;this.t=0;this.k=1;this.a=blank();this.b=blank();this.out=blank();this.mode='';this.new=1;this.gait=new Gait();this.w=1;this.sc=0}
  // D: body, at: floor point, yaw: way it faces, c: stroke count, look: direction quaternion towards whoever it watches (or null), stare: 0..1, g: floor height
  step(dt,D,key,at,yaw,sp,c,wave,look,stare=0,g=null){const mode=key+(sp>.25?'m':wave?'w':'i');if((this.sc-=dt)<0||key!==this.key){this.sc=1;this.key=key;Object.assign(this.gait.o,this.mem.style(key))}this.t+=dt*(this.c?.sp?clamp(sp/this.c.sp,.45,1.8):1);
    if(!this.c||mode!==this.mode||this.t>this.c.T){const n=this.mem.clip(key,sp,wave,this.c);mix(this.a,this.out,this.out,0);this.k=this.new?1:0;this.new=0;this.c=n;this.t=0;this.mode=mode}
    const o=this.out,G=this.gait;if(this.c){const F=this.c.F;let i=1;while(i<F.length-1&&F[i].t<this.t)i++;const x=F[i-1],y=F[i];mix(this.b,x,y,clamp((this.t-x.t)/Math.max(.001,y.t-x.t),0,1))}else{this.b.H.setFromEuler(E.set(-.03+.03*Math.sin(this.t*.9),.22*Math.sin(this.t*.37),.03*Math.sin(this.t*.6),'YXZ'))}
    this.k=Math.min(1,this.k+dt/.32);const k=this.k;mix(o,this.a,this.b,k*k*(3-2*k));G.step(dt,at,yaw,sp,c,g);
    // free hands only while standing, and only copied from somebody who plays with their arms
    const free=this.c&&this.c.low&&sp<.25?1:0;this.w=lerp(this.w,1-free,1-Math.exp(-dt*(free?3:12)));const w=this.w,h=lerp(o.h,G.o.h,this.c?.low?w:1)+G.hop*w;
    q2.setFromAxisAngle(UP,yaw+Math.PI);D.head.copy(o.o).multiplyScalar(1-w);D.head.x+=G.side*w;D.head.applyQuaternion(q2).add(at);D.head.y=at.y+h;D.hq.copy(q2).multiply(o.H);if(look&&stare>0)D.hq.slerp(look,stare);
    [[D.L,D.lq,o.L,o.l],[D.R,D.rq,o.R,o.r]].forEach(([P,Z,p,z],i)=>{const A=G.H[i];P.copy(p).applyQuaternion(q2).add(D.head);P.y=Math.max(P.y,at.y+.03);P.lerp(A.p,w);Z.copy(q2).multiply(z).slerp(A.q,w)});
    for(let i=0;i<2;i++){D.curl[i]=lerp(o.c[i],G.H[i].down?.03:.3,w);D.po[i]=w<.5?o.pt[i]:0}D.clear=h;return this.c!==null}
}
// a stolen voice, placed where the skin-stealer stands
export class Mouth{
  constructor(snd){this.snd=snd;this.v=null;this.u=null;this.until=0}
  get busy(){return performance.now()<this.until}
  say(u,rate=1){if(!this.snd.on||!u)return;this.v??=this.snd.attachVoice();this.v.rate(rate);this.u=u;this.i=0;this.r=rate;this.t0=performance.now();this.until=this.t0+u.length*PACKET/rate+250}
  tick(pos,occ,mute){if(!this.v)return 0;if(this.u){const t=(performance.now()-this.t0)*this.r;while(this.i<this.u.length&&this.i*PACKET<t+200)this.v.feed(this.u[this.i++]);if(this.i>=this.u.length)this.u=null}this.v.set(pos,occ,mute);return mute?0:this.v.level()}
  hush(){this.u=null;this.until=0}
  stop(){this.v?.stop();this.v=null;this.u=null}
}
// when to speak: it calls out now and then, and answers a moment after you stop talking
export class Chatter{
  constructor(){this.t=3+Math.random()*4;this.ans=0;this.heard=0;this.quiet=0;this.last=null;this.was=true}
  // returns 'short', 'long', 'rage' or null
  think(dt,m,P,busy){let near=1e9,talk=0;for(const p of P){const d=Math.hypot(p.head.x-m.p.x,p.head.z-m.p.z);if(d<near)near=d;if(d<13)talk=Math.max(talk,p.talk||0)}
    if(this.was&&!m.dis){this.was=false;this.t=9;this.ans=0;return'rage'}this.was=!!m.dis;this.t-=dt;if(!m.dis){if(m.hunt&&this.t<0&&near<16&&!busy){this.t=7+Math.random()*6;return'rage'}return null}
    if(talk>.14){this.heard=Math.min(3,this.heard+dt);this.quiet=0;this.ans=0;return null}this.quiet+=dt;if(this.heard>.25&&this.quiet>.3){this.heard=0;if(Math.random()<.8)this.ans=.15+Math.random()*.6}
    if(this.ans>0&&(this.ans-=dt)<=0&&!busy){this.t=Math.max(this.t,6+Math.random()*5);return'short'}if(this.t<0&&near<24&&!busy&&this.quiet>1){this.t=near<9?7+Math.random()*8:9+Math.random()*10;return near>9?'long':'any'}return null}
}
