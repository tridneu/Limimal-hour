// What the skin-stealers know about you. While you play, each player's own game keeps a few seconds of how the people around
// it stand, wave, walk and run, and a few short things they said. A disguised skin-stealer plays those back.
// All of it stays in this device's memory. Nothing here is saved or uploaded, and it is wiped when the person leaves.
import * as THREE from '../vendor/three.module.js';import {clamp,lerp} from './util.js';
const V=THREE.Vector3,Q=THREE.Quaternion,UP=new V(0,1,0),STEP=.04,N=54,PACKET=40,GAP=500,LONG=95,TAIL=8,SHORT=8,SAID=12;
const q=new Q(),q2=new Q(),v=new V(),pick=a=>a[Math.floor(Math.random()*a.length)],mark=u=>{let h=5381;for(const b of u)h=(h*33+b)>>>0;return h};
export class Memory{
  constructor(){this.m=new Map()}
  of(k){let a=this.m.get(k);if(!a)this.m.set(k,a={said:[],made:new Map(),cnt:0,open:null,move:[],idle:[],wave:[],buf:[],t:0,age:0});return a}
  forget(k){this.m.delete(k)}
  hush(k){const a=this.m.get(k);if(a){a.said=[];a.open=null;a.made.clear();a.cnt=0}}
  // ---- voice: packets are cut into phrases wherever somebody stops talking
  hear(k,u,now=performance.now()){const a=this.of(k);if(a.open&&now-a.open.at>GAP)this.close(a,true);const o=a.open??={u:[],at:now,peak:0};o.u.push(u);o.at=now;if(o.u.length>=LONG)this.close(a,false)}
  close(a,gap){const o=a.open;a.open=null;if(gap)o.u.length=Math.max(0,o.u.length-TAIL);if(o.u.length<SHORT||o.peak<.07)return;a.said.push(o.u);a.cnt++;if(a.said.length>SAID)a.said.shift()}
  loud(k,l){const o=this.m.get(k)?.open;if(o&&l>o.peak)o.peak=l}
  tick(now=performance.now()){for(const a of this.m.values())if(a.open&&now-a.open.at>GAP)this.close(a,true)}
  // everybody heard the same words, so the host names a phrase by the fingerprint of one packet in it, or else by how recent it is
  choose(k,want='any',last=null){const s=this.m.get(k)?.said;if(!s?.length)return null;let i=s.map((_,i)=>i);const f=i.filter(j=>want==='short'?s[j].length<42:want==='long'?s[j].length>=30:true);if(f.length)i=f;if(i.length>1&&last)i=i.filter(j=>s[j]!==last);const j=pick(i);return{j:s.length-1-j,n:s[j].length,h:mark(s[j][3]),u:s[j]}}
  find(k,j,n,h){const s=this.m.get(k)?.said;if(!s?.length)return null;const same=s.find(p=>p.some(u=>mark(u)===h));if(same)return same;let b=null,c=1e9;for(let i=0;i<s.length;i++){const d=Math.abs(s.length-1-i-j)+Math.abs(s[i].length-n)*3;if(d<c){c=d;b=s[i]}}return b}
  // ---- movement: o is a body with head, hq, L, lq, R, rq; h is how high the head is above the floor
  see(k,dt,o,h){const a=this.of(k),B=a.buf;a.t+=dt;a.age+=dt;if(a.t<STEP)return;const e=a.t;a.t=0;const l=B[B.length-1];if(!(h>.25&&h<2.1)||l&&l.p.distanceTo(o.head)>1.1){B.length=0;return}
    B.push({e,p:o.head.clone(),h,hq:o.hq.clone(),L:o.L.clone(),R:o.R.clone(),lq:o.lq.clone(),rq:o.rq.clone(),c:[o.curl[0],o.curl[1]],pt:[o.po[0],o.po[1]]});if(B.length>=N&&this.learn(a,B))B.length=0;else if(B.length>=N)B.splice(0,10)}
  learn(a,B){let T=0,path=0,hand=0,fx=0,fz=0;for(let i=1;i<B.length;i++){const x=B[i],y=B[i-1];T+=x.e;path+=Math.hypot(x.p.x-y.p.x,x.p.z-y.p.z);for(const s of ['L','R'])hand+=v.copy(x[s]).sub(x.p).add(y.p).distanceTo(y[s])}
    for(const f of B){v.set(0,0,-1).applyQuaternion(f.hq);f.lx=v.x;f.lz=v.z;fx+=v.x;fz+=v.z}const A=B[0].p,Z=B[B.length-1].p,dx=Z.x-A.x,dz=Z.z-A.z,net=Math.hypot(dx,dz),sp=net/T;hand/=T*2;let yaw,kind;
    if(sp>.55&&net/path>.82){const ux=dx/net,uz=dz/net;let look=0;for(const f of B)look+=(f.lx*ux+f.lz*uz)/B.length;if(look<.3)return false;for(let i=10;i<B.length;i+=10)if(Math.hypot(B[i].p.x-B[i-10].p.x,B[i].p.z-B[i-10].p.z)<sp*.4*.25)return false;yaw=Math.atan2(ux,uz);kind='move'}
    else if(path/T<.3){yaw=Math.atan2(fx,fz);kind=hand>.45?'wave':'idle';if(kind==='idle'&&a.idle.length>3&&a.age<8)return false}else return false;
    // everything is stored relative to a point that slides along underneath the player
    q.setFromAxisAngle(UP,-yaw-Math.PI);let t=0;const mx=B.reduce((s,f)=>s+f.p.x,0)/B.length,mz=B.reduce((s,f)=>s+f.p.z,0)/B.length;const F=B.map((f,i)=>{if(i)t+=f.e;const k=t/T,ox=kind==='move'?f.p.x-A.x-dx*k:f.p.x-mx,oz=kind==='move'?f.p.z-A.z-dz*k:f.p.z-mz;return{t,o:new V(ox,0,oz).applyQuaternion(q).clampLength(0,.3),h:f.h,H:q.clone().multiply(f.hq),L:f.L.sub(f.p).applyQuaternion(q),R:f.R.sub(f.p).applyQuaternion(q),l:q.clone().multiply(f.lq),r:q.clone().multiply(f.rq),c:f.c,pt:f.pt}});
    const c={F,T,sp:kind==='move'?sp:0,h:F.reduce((s,f)=>s+f.h,0)/F.length},S=a[kind];c.low=c.h<1.05;
    if(kind==='move'&&c.low){c.cyc=strokes(F,sp);if(c.cyc.length&&(a.ver=(a.ver||0)+1))a.sty=null}
if(kind==='idle')a.age=0;S.push(c);
    // keep a spread of speeds, from a stroll to a sprint, and let newer habits replace older ones
    if(kind==='move'){if(S.length>9){let b=0,m=1e9;for(let i=0;i<S.length-1;i++)for(let j=i+1;j<S.length;j++){const d=Math.abs(S[i].sp-S[j].sp);if(d<m){m=d;b=i}}S.splice(b,1)}}else if(S.length>5)S.shift();return true}
  knows(k){const a=this.m.get(k);return a?a.move.length+a.idle.length+a.wave.length+a.said.length:0}
  talks(k){return !!this.m.get(k)?.said.length}
  // how fast this person likes to stroll and to run
  pace(k){const s=(this.m.get(k)?.move||[]).map(c=>c.sp).sort((a,b)=>a-b);return s.length?[s[Math.floor(s.length*.2)],s[Math.floor((s.length-1)*.9)]]:[1.6,3.2]}
  // all the strokes this person has been seen to make, summed up as one manner of moving: how the rhythm follows the speed, how the
  // two hands share the work, and every single stroke itself, to be played back later
  style(k){const a=this.m.get(k);if(a?.sty)return a.sty;const C=(a?.move||[]).flatMap(c=>c.cyc||[]).sort((x,y)=>x.sp-y.sp),o={w:.27,lift:.2,h:.66,fit:[.5,.8/.85],offs:[1,.45],ons:[[.62,.62],[.62,.62]],fwd:null,own:C.length,cyc:null};if(C.length<2)return a?a.sty=o:o;
    const n=C.length,m=f=>C.reduce((s,c)=>s+f(c),0)/n;o.cyc=C;o.w=clamp(m(c=>(c.S[0].w+c.S[1].w)/2),.16,.45);o.lift=m(c=>(c.S[0].up+c.S[1].up)/2);o.h=clamp(m(c=>c.h),.4,.95);
    // strokes a second against speed, leaning on the usual rhythm where little has been seen
    let sx=0,sy=0,xx=0,xy=0,W=0;const add=(x,y,w)=>{sx+=x*w;sy+=y*w;xx+=x*x*w;xy+=x*y*w;W+=w};for(const c of C)add(c.sp,2/c.T,1);const q=sy/W/(.5+sx/W*.94);for(const x of [1.2,3.6])add(x,(.5+x*.94)*q,.5);const b=clamp((W*xy-sx*sy)/Math.max(.01,W*xx-sx*sx),0,2.2);o.fit=[(sy-b*sx)/W,b];
    const half=f=>{const L=C.filter(f);return L.length>1?L:C},off=L=>{let x=0,y=0;for(const c of L){x+=Math.cos(c.off*Math.PI);y+=Math.sin(c.off*Math.PI)}return(Math.atan2(y,x)/Math.PI+2)%2},G=[half(c=>c.sp<2.3),half(c=>c.sp>=2.3)];o.offs=G.map(off);if(Math.abs(o.offs[1]-o.offs[0])>1)o.offs[1]+=o.offs[1]<o.offs[0]?2:-2;o.ons=G.map(L=>[0,1].map(i=>clamp(L.reduce((s,c)=>s+c.S[i].on,0)/L.length,.3,1.3)));o.fwd=m(c=>(c.S[0].fwd+c.S[1].fwd)/2);return a.sty=o}
  clip(k,sp,wave,not){const T=[this.m.get(k),...this.m.values()];for(const a of T){if(!a)continue;let L=sp>.25?a.move:wave&&a.wave.length?a.wave:a.idle.length?a.idle:a.wave;if(!L.length)continue;if(sp>.25)L=[...L].sort((x,y)=>Math.abs(x.sp-sp)-Math.abs(y.sp-sp)).slice(0,3);if(L.length>1)L=L.filter(c=>c!==not);return pick(L)}return null}
}
// ---- moving by hitting the ground. One unit of c is one stroke; each hand strikes every second unit
const mod2=x=>((x%2)+2)%2,ON=.62,BOTH=[ON,ON];
export const hurry=v=>clamp((v-2.1)/1.2,0,1);
// strokes a second at this speed, how far behind the second hand is, and how long each palm stays down (a whole round is 2)
export const beat=(v,o)=>o?.fit?clamp(o.fit[0]+o.fit[1]*v,1,4.6):clamp(.5+v/(typeof o==='number'?o:.85)*.8,1.2,4.2);
export const lag=(run,o)=>o?.offs?lerp(o.offs[0],o.offs[1],run):o===1?.12:lerp(1,.45,run),duty=(run,o,i)=>o?.ons?lerp(o.ons[0][i],o.ons[1][i],run):ON;
// the host moves the body with this: a shove while a palm is down, then a glide that dies away until the next one lands
export const surge=(c,off,on=BOTH)=>{let p=0;for(let i=0;i<2;i++){const u=mod2(c-(i?off:0));if(u<on[i])p+=Math.sin(Math.PI*u/on[i]);p-=on[i]*.3183}return 1+.72*p};
export const stroke=(m,v,dt,o)=>{m.vv=lerp(m.vv??v,v,1-Math.exp(-dt*4));const r=hurry(m.vv);m.off=lag(r,o);m.on??=[ON,ON];m.on[0]=duty(r,o,0);m.on[1]=duty(r,o,1);if(v>.1)m.st2=((m.st2||0)+dt*beat(m.vv,o))%64};
export const drive=(m,o,v,dt)=>{const x=v*surge(m.st2||0,m.off??1,m.on);stroke(m,v,dt,o);return x};
// ---- a recording taken apart into single strokes. F is about two seconds of someone moving at sp, seen from a point that
// slides along underneath them: where each palm met the floor and left it, the path the hand took through the air between,
// how it was turned, and what the head did meanwhile
const HN=14,SN=10,sq=new Q();
function at(F,t,f){let i=1;while(i<F.length-1&&F[i].t<t)i++;const a=F[i-1],b=F[i];return f(a,b,clamp((t-a.t)/Math.max(.001,b.t-a.t),0,1))}
function strokes(F,sp){const H=['L','R'].map((s,i)=>{const X=F.map(f=>f.o.x+f[s].x),Y=F.map(f=>f.h+f[s].y),Z=F.map(f=>sp*f.t-f.o.z-f[s].z),lo=Math.min(...Y),lim=Math.max(.45,sp*.42),D=F.map((f,j)=>{if(lo>.3||Y[j]>lo+.085)return false;const a=Math.max(0,j-1),b=Math.min(F.length-1,j+1);return Math.hypot(X[b]-X[a],Z[b]-Z[a])/(F[b].t-F[a].t)<lim});
    const C=[];for(let j=0;j<D.length;j++)if(D[j]){let e=j;while(e<D.length-1&&(D[e+1]||D[e+2]))e++;if(e>j)C.push([j,e]);j=e}return{X,Y,Z,C,q:i?'r':'l',s:i?1:-1,i}});
  const val=(h,t,k)=>at(F,t,(a,b,u)=>lerp(h[k][F.indexOf(a)],h[k][F.indexOf(b)],u)),turnAt=(h,t)=>at(F,t,(a,b,u)=>a[h.q].clone().slerp(b[h.q],u));
  const swing=(h,a,b)=>{const t0=F[a].t,t1=F[b].t;if(t1-t0<.06||t1-t0>1.6)return null;const z0=h.Z[a],z1=h.Z[b],x0=h.X[a],x1=h.X[b],y0=h.Y[a],y1=h.Y[b],o={k:[],x:[],y:[],q:[],up:0};if(z1-z0<.08)return null;for(let i=0;i<SN;i++){const u=i/(SN-1),t=lerp(t0,t1,u);o.k.push(clamp((val(h,t,'Z')-z0)/(z1-z0),-.15,1.25));o.x.push(clamp((val(h,t,'X')-lerp(x0,x1,u))*h.s,-.3,.4));const y=val(h,t,'Y')-lerp(y0,y1,u);o.y.push(y);o.up=Math.max(o.up,y);o.q.push(turnAt(h,t))}return o.up<.02||o.up>.95?null:o};
  const out=[],[A,B]=H;for(let n=0;n<A.C.length-1;n++){const [s0,e0]=A.C[n],s1=A.C[n+1][0];if(!s0)continue;const T=F[s1].t-F[s0].t;if(T<.22||T>2.4)continue;const m=B.C.findIndex(c=>c[0]>=s0-1&&c[0]<s1-1);if(m<0||!B.C[m][0])continue;const [r0,f0]=B.C[m],nx=B.C[m+1],pv=B.C[m-1],sa=swing(A,e0,s1),sb=nx?swing(B,f0,nx[0]):pv?swing(B,pv[1],r0):null;if(!sa||!sb)continue;
    [[A,sa,s0,e0],[B,sb,r0,f0]].forEach(([h,o,a,b])=>{o.on=clamp((F[b].t-F[a].t)/T*2,.2,1.5);o.w=Math.abs(h.X[a]);o.fwd=h.Z[a]-sp*F[a].t;o.sq=turnAt(h,(F[a].t+F[b].t)/2)});
    const c={T,sp,off:((F[r0].t-F[s0].t)/T*2+2)%2,S:[sa,sb],X:[],Y:[],Q:[],h:0,curl:[0,1].map(i=>{let v=0;for(let j=s0;j<s1;j++)v+=F[j].c[i]/(s1-s0);return v})};for(let i=0;i<HN;i++){const t=F[s0].t+T*i/HN;c.X.push(at(F,t,(a,b,u)=>lerp(a.o.x,b.o.x,u)));const y=at(F,t,(a,b,u)=>lerp(a.h,b.h,u));c.Y.push(y);c.h+=y/HN;c.Q.push(at(F,t,(a,b,u)=>a.H.clone().slerp(b.H,u)))}c.next=null;if(out.length)out[out.length-1].next=c;out.push(c)}return out}
const samp=(a,u)=>{const x=clamp(u,0,1)*(a.length-1),i=Math.min(a.length-2,x|0);return lerp(a[i],a[i+1],x-i)},sampQ=(a,u,o)=>{const x=clamp(u,0,1)*(a.length-1),i=Math.min(a.length-2,x|0);return o.slerpQuaternions(a[i],a[i+1],x-i)},ring=(a,u)=>{const x=u*a.length,i=x|0;return lerp(a[i%a.length],a[(i+1)%a.length],x-i)},ringQ=(a,u,o)=>{const x=u*a.length,i=x|0;return o.slerpQuaternions(a[i%a.length],a[(i+1)%a.length],x-i)};
// the arm of the suit, shoulder to palm, and where the shoulder sits under the eyes
export const ARM={len:.66,x:.175,y:.235,z:.05};
// everybody draws the hands with this: a palm that has landed stays where it landed until the body has gone past it
// Its path through the air, its turn and its timing are those of a stroke the copied person really made.
export class Gait{
  constructor(o={}){this.o={w:.27,lift:.2,h:.66,far:.62,palm:.045,...o};this.c=0;this.v=0;this.run=0;this.hop=0;this.side=0;this.H=[0,1].map(i=>({p:new V(),from:new V(),q:new Q(),sq:new Q(),hasQ:false,down:false,s:i?1:-1,k:1,on:0,new:1,sw:null}));this.last=null;this.onHit=null;this.world=null;this.cy=null;this.nr=-1;this.rate=0;this.py=null}
  // a stroke of theirs made at about this speed; what followed it then, usually follows it now
  choose(){const C=this.o.cyc;if(!C?.length){this.cy=null;return}const n=this.cy?.next;if(n&&C.includes(n)&&Math.abs(n.sp-this.v)<.9&&Math.random()<.8){this.cy=n;return}let b=C[0],bd=1e9;for(const c of C){const d=Math.abs(c.sp-this.v)+Math.random()*.5+(c===this.cy?.4:0);if(d<bd){bd=d;b=c}}this.cy=b}
  home(i,at,yaw,f,o){const s=this.H[i].s*this.o.w,S=Math.sin(yaw),C=Math.cos(yaw);return this.clear(o.set(at.x+S*f-C*s,at.y,at.z+C*f+S*s))}
  // no palm inside a wall or a crate: it is set down beside it
  clear(p){if(!this.world)return p;for(let n=0;n<2;n++){const c=this.world.closest(p.x,p.y+.14,p.z);if(c.d>=.085||c.ny>.7)break;const l=Math.hypot(c.nx,c.nz);if(l<.2)break;const k=(.09-c.d)/l;p.x+=c.nx*k;p.z+=c.nz*k}return p}
  floor(g,p,at){const y=g?.(p.x,p.z)??at.y;return(Math.abs(y-at.y)>.55?at.y:y)+this.o.palm}
  land(h,g,hard,at){h.down=true;h.new=0;h.p.y=g?this.floor(g,h.p,at||h.p):h.p.y;this.onHit?.(h.p,hard)}
  // at: floor under the body, c: stroke count from the host, g: (x,z) => floor height
  step(dt,at,yaw,speed,c,g){const O=this.o;if(!this.last||this.last.distanceTo(at)>2){this.last=at.clone();this.c=c;this.v=speed;for(const [i,h] of this.H.entries()){this.home(i,at,yaw,.2,h.p);h.p.y=this.floor(g,h.p,at);h.down=true;h.k=1;h.hasQ=false}}
    if(this.py!=null){const r=Math.atan2(Math.sin(yaw-this.py),Math.cos(yaw-this.py))/Math.max(.004,dt);this.rate=lerp(this.rate,clamp(r,-4,4),1-Math.exp(-dt*6))}this.py=yaw;
    this.v=lerp(this.v,speed,1-Math.exp(-dt*7));this.run=lerp(this.run,hurry(this.v),1-Math.exp(-dt*4));const v=this.v,go=v>.3,fr=beat(v,O);let d=c-this.c;d-=Math.round(d/64)*64;this.c=Math.abs(d)>1.2?c:this.c+(go?dt*fr:0)+d*Math.min(1,dt*9);const off=lag(this.run,O);const nr=Math.floor(this.c/2);if(nr!==this.nr||O.cyc&&!this.cy||!O.cyc&&this.cy){this.nr=nr;this.choose()}
    let dip=0;this.H.forEach((h,i)=>{const u=mod2(this.c-(i?off:0)),on=duty(this.run,O,i),far=O.far,reach=clamp(O.fwd!=null?lerp(O.fwd,v*on/fr*.55+.1,.35):v*on/fr*.55+.1,.14,far*.92);h.on+=dt;
      if(go){const fa=Math.hypot(h.p.x-at.x,h.p.z-at.z),back=(h.p.x-at.x)*Math.sin(yaw)+(h.p.z-at.z)*Math.cos(yaw)<0;
        // a palm leaves the floor when its turn is over, or a moment sooner when the body has outrun the arm, and lands on the next beat
        if(h.down){if(u>=on&&2-u>.18&&h.on>.07||fa>Math.hypot(far,O.w)+(back?.03:.16))this.lift(h,i,2-u<.3?4-u:2-u)}
        else if(h.to==null)h.to=this.c+2-u;
        else if(this.c>=h.to-.001||h.to-this.c>2.2){this.home(i,at,yaw,reach,v2);v2.sub(h.p).clampLength(0,.08);h.p.x+=v2.x;h.p.z+=v2.z;h.k=1;h.on=0;this.land(h,g,clamp(.25+v*.14,.2,1),at)}
        if(!h.down){const e=clamp((this.c-h.c0)/Math.max(.2,h.to-h.c0),0,1),w=h.sw;h.k=Math.max(h.k,e);const z=w?samp(w.k,h.k):h.k*h.k*(3-2*h.k);this.home(i,at,yaw,reach,v2);v2.y=this.floor(g,v2,at);const y=lerp(h.from.y,v2.y,h.k);h.p.lerpVectors(h.from,v2,z);h.p.y=y;
          if(w){const x=samp(w.x,h.k)*h.s;h.p.x-=Math.cos(yaw)*x;h.p.z+=Math.sin(yaw)*x;h.p.y+=Math.max(.012+.05*Math.sin(Math.PI*h.k),samp(w.y,h.k))}else h.p.y+=Math.sin(Math.PI*Math.min(1,h.k))*O.lift*(1+.5*this.run);if(h.k<1)this.clear(h.p)}}
      else{// standing: hands rest on the floor and shuffle, one at a time, when the body turns or drifts
        this.home(i,at,yaw,.2,v2);v2.y=this.floor(g,v2,at);if(h.down){if(Math.hypot(h.p.x-v2.x,h.p.z-v2.z)>.2&&this.H[1-i].down&&h.on>.12){this.lift(h,i);h.k=0}}else{h.k=Math.min(1,h.k+dt/.24);const z=h.k*h.k*(3-2*h.k);h.p.lerpVectors(h.from,v2,z);h.p.y+=Math.sin(Math.PI*h.k)*Math.min(.16,O.lift)*.6;if(h.k>=1){h.on=0;this.land(h,g,.18,at)}}}
      // palm flat while it carries weight; the wrist leads and the fingers trail as it swings forward, or however they turn it
      const w=h.sw;if(w&&go&&!h.down){sampQ(w.q,h.k,sq);h.q.copy(q.setFromAxisAngle(UP,yaw+Math.PI)).multiply(sq)}else if(w&&go){h.q.copy(q.setFromAxisAngle(UP,yaw+Math.PI)).multiply(w.sq)}
      else{const t=h.down?-.55*clamp(-((h.p.x-at.x)*Math.sin(yaw)+(h.p.z-at.z)*Math.cos(yaw))/.45,0,1):-.75*Math.sin(Math.PI*h.k)+.25*h.k;h.q.setFromEuler(E.set(t,yaw+Math.PI-h.s*.12,h.s*1.5,'YXZ'))}
      if(h.hasQ)h.sq.slerp(h.q,1-Math.exp(-dt*22));else{h.sq.copy(h.q);h.hasQ=true}h.q.copy(h.sq);if(h.down)dip+=h.s});
    const w=off>.7&&off<1.3?1:2,t=((this.c/w)%1+1)%1;this.hop=lerp(this.hop,go?-Math.cos(2*Math.PI*(t-.06))*lerp(.025,.1,this.run):0,1-Math.exp(-dt*18));this.side=lerp(this.side,go?dip*.035:0,1-Math.exp(-dt*8));this.last.copy(at)}
  lift(h,i,left=null){h.down=false;h.c0=this.c;h.to=left==null?null:this.c+left;h.from.copy(h.p);h.k=0;h.sw=this.cy?.S[i]||null}
}
// four limbs on the floor, for when it stops pretending: slow, it creeps with opposite hand and foot; flat out, it bounds, hands then feet
export const REAL={fit:[.55,.62],offs:[1,.4],ons:[[.85,.85],[.62,.62]]};
export class Bound{
  constructor(world=null){const o={fit:REAL.fit};this.hands=new Gait({w:.3,lift:.26,far:.5,palm:.05,...o,offs:REAL.offs,ons:REAL.ons});this.feet=new Gait({w:.2,lift:.15,far:.62,palm:0,...o,offs:[1,.24],ons:[[.95,.95],[.66,.66]]});this.world=world;this.on=false;this.b=new V()}
  set world(w){this._w=w;this.hands.world=this.feet.world=w} get world(){return this._w}
  rest(){this.on=false}
  step(dt,at,yaw,v,c,g,scale=1){const S=Math.sin(yaw),C=Math.cos(yaw),b=this.b.set(at.x-S*.4*scale,at.y,at.z-C*.4*scale),f=v2f.set(at.x+S*.12*scale,at.y,at.z+C*.12*scale);if(!this.on){this.on=true;this.hands.last=this.feet.last=null}this.hands.step(dt,f,yaw,v,c,g);this.feet.step(dt,b,yaw,v,c-1,g);
    const L=h=>{const x=h.p.x-at.x,z=h.p.z-at.z,o=new V(x*C-z*S,h.p.y-at.y,x*S+z*C);o.down=h.down;return o};return{hop:this.hands.hop*this.hands.run,sway:this.hands.side,paws:this.hands.H.map(L),feet:this.feet.H.map(L),ph:this.hands.c,run:this.hands.run}}
}
const v2f=new V();
const v2=new V(),E=new THREE.Euler();
const blank=()=>({o:new V(),h:.67,H:new Q(),L:new V(-.3,-.5,-.2),R:new V(.3,-.5,-.2),l:new Q(),r:new Q(),c:[.3,.3],pt:[0,0]});
const mix=(o,a,b,k)=>{o.o.lerpVectors(a.o,b.o,k);o.h=lerp(a.h,b.h,k);o.H.slerpQuaternions(a.H,b.H,k);o.L.lerpVectors(a.L,b.L,k);o.R.lerpVectors(a.R,b.R,k);o.l.slerpQuaternions(a.l,b.l,k);o.r.slerpQuaternions(a.r,b.r,k);for(let i=0;i<2;i++){o.c[i]=lerp(a.c[i],b.c[i],k);o.pt[i]=k<.5?a.pt[i]:b.pt[i]}};
// one performer per skin-stealer. The hands always really hit the floor; what they do when it stands still, how it holds and
// turns its head, its height and its rhythm come from the person it is wearing
export class Actor{
  constructor(mem){this.mem=mem;this.c=null;this.t=0;this.k=1;this.a=blank();this.b=blank();this.out=blank();this.mode='';this.new=1;this.gait=new Gait();this.w=1;this.sc=0;this.hx=0;this.hy=.67;this.hQ=new Q();this.hs=0;this.acc=0;this.pv=0;this.bank=0}
  // D: body, at: floor point, yaw: way it faces, c: stroke count, look: direction quaternion towards whoever it watches (or null), stare: 0..1, g: floor height
  step(dt,D,key,at,yaw,sp,c,wave,look,stare=0,g=null){const mode=key+(sp>.25?'m':wave?'w':'i');if((this.sc-=dt)<0||key!==this.key){this.sc=1;this.key=key;Object.assign(this.gait.o,this.mem.style(key));this.fit()}this.t+=dt*(this.c?.sp?clamp(sp/this.c.sp,.45,1.8):1);
    if(!this.c||mode!==this.mode||this.t>this.c.T){const n=this.mem.clip(key,sp,wave,this.c);mix(this.a,this.out,this.out,0);this.k=this.new?1:0;this.new=0;this.c=n;this.t=0;this.mode=mode}
    const o=this.out,G=this.gait;if(this.c){const F=this.c.F;let i=1;while(i<F.length-1&&F[i].t<this.t)i++;const x=F[i-1],y=F[i];mix(this.b,x,y,clamp((this.t-x.t)/Math.max(.001,y.t-x.t),0,1))}else{this.b.H.setFromEuler(E.set(-.03+.03*Math.sin(this.t*.9),.22*Math.sin(this.t*.37),.03*Math.sin(this.t*.6),'YXZ'))}
    this.k=Math.min(1,this.k+dt/.32);const k=this.k;mix(o,this.a,this.b,k*k*(3-2*k));G.step(dt,at,yaw,sp,c,g);
    // free hands only while standing, and only copied from somebody who plays with their arms
    const free=this.c&&this.c.low&&sp<.25?1:0,C=G.cy;this.w=lerp(this.w,1-free,1-Math.exp(-dt*(free?3:12)));const w=this.w,e=1-Math.exp(-dt*(this.hs?20:400));
    // the head does what theirs did during this very stroke
    if(C){const u=((G.c/2)%1+1)%1;this.hx=lerp(this.hx,ring(C.X,u),e);this.hy=lerp(this.hy,Math.min(G.top,ring(C.Y,u)),e);this.hQ.slerp(ringQ(C.Q,u,sq),1-Math.exp(-dt*14));this.hs=1}
    // it leans into its turns and into its sprints, and its eyes get there before its body does
    this.acc=lerp(this.acc,clamp((sp-this.pv)/Math.max(.004,dt),-6,6),1-Math.exp(-dt*3));this.pv=sp;const run=clamp(sp/3,0,1);this.bank=lerp(this.bank,clamp(G.rate*.05*(.4+run),-.16,.16),1-Math.exp(-dt*6));
    const h=C?lerp(o.h,this.hy,w):lerp(o.h,G.o.h,this.c?.low?w:1)+G.hop*w;
    q2.setFromAxisAngle(UP,yaw+Math.PI);D.head.copy(o.o).multiplyScalar(1-w);D.head.x+=(C?this.hx:G.side)*w-this.bank*.35*w;D.head.z-=clamp(this.acc*.012,-.05,.05)*w;D.head.applyQuaternion(q2).add(at);D.head.y=at.y+h;if(C)sq.copy(o.H).slerp(this.hQ,w);else sq.copy(o.H);D.hq.setFromEuler(E.set(0,clamp(G.rate*.22,-.5,.5)*w,this.bank*w,'YXZ'));D.hq.premultiply(q2).multiply(sq);if(look&&stare>0)D.hq.slerp(look,stare);
    [[D.L,D.lq,o.L,o.l],[D.R,D.rq,o.R,o.r]].forEach(([P,Z,p,z],i)=>{const A=G.H[i];P.copy(p).applyQuaternion(q2).add(D.head);P.y=Math.max(P.y,at.y+.03);if(w<.95)G.clear(P);P.lerp(A.p,w);Z.copy(q2).multiply(z).slerp(A.q,w)});
    for(let i=0;i<2;i++){D.curl[i]=lerp(o.c[i],G.H[i].down?.03:.3,w);D.po[i]=w<.5?o.pt[i]:0}D.clear=h;return this.c!==null}
  // what this body can really do: never so tall that the floor is out of reach, and no palm set down further off than an arm is long
  fit(){const o=this.gait.o,x=Math.max(0,o.w-ARM.x),sy=Math.sqrt(ARM.len**2-.1-x*x);this.gait.top=sy+ARM.y+.045;o.h=Math.min(o.h,this.gait.top);o.far=Math.sqrt(Math.max(.06,ARM.len**2-(o.h-ARM.y-.045)**2-x*x))}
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
  constructor(){this.calls=0;this.used=new Map();this.t=3+Math.random()*4;this.ans=0;this.heard=0;this.quiet=0;this.last=null;this.was=true}
  // a made-up line of this kind, the least worn one; none of them more than three times
  pick(made,kind,L){let b=-1,v=1e9;for(const i of made.keys())if(L[i]?.k===kind){const n=(this.used.get(i)||0)+Math.random()*.5;if(n<v&&n<3){v=n;b=i}}if(b>=0)this.used.set(b,(this.used.get(b)||0)+1);return b}
  // returns 'lure', 'short', 'long', 'any', 'rage' or null
  think(dt,m,P,busy){let near=1e9,talk=0;for(const p of P){const d=Math.hypot(p.head.x-m.p.x,p.head.z-m.p.z);if(d<near)near=d;if(d<13)talk=Math.max(talk,p.talk||0)}
    // one that stays hidden has no disguise to drop: it only ever calls
    if(m.spare&&!m.hunt){this.was=false;if(!m.call)return null}else if(!(m.spare&&!m.dis)){if(this.was&&!m.dis){this.was=false;this.t=9;this.ans=0;return'rage'}this.was=!!m.dis}this.t-=dt;if(!m.dis&&!(m.spare&&!m.hunt)){if(m.hunt&&this.t<0&&near<16&&!busy){this.t=7+Math.random()*6;return'rage'}return null}
    // round a corner, out of sight: the call that is meant to bring somebody over. A few times, then it gives up
    if(m.call){if(!this.was2){this.was2=1;this.calls=0;this.t=1+Math.random()*1.5}if(this.t<0&&!busy&&this.calls<4&&near<24&&talk<.14){this.calls++;this.t=6+this.calls*1.5+Math.random()*3;return'lure'}return null}this.was2=0;
    if(talk>.14){this.heard=Math.min(3,this.heard+dt);this.quiet=0;this.ans=0;return null}this.quiet+=dt;if(this.heard>.25&&this.quiet>.3){this.heard=0;if(Math.random()<.8)this.ans=.15+Math.random()*.6}
    if(this.ans>0&&(this.ans-=dt)<=0&&!busy){this.t=Math.max(this.t,6+Math.random()*5);return'short'}if(this.t<0&&near<24&&!busy&&this.quiet>1){this.t=near<9?7+Math.random()*8:9+Math.random()*10;return near>9?'long':'any'}return null}
}
