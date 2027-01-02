// What comes after dark. Runs on one headset, the one that leads the lobby; the others only see where everything is.
// All of them walk by the same kind of map: how long it takes from every half metre to the nearest player, smashing included. A weak spot is simply the shorter way.
import * as THREE from '../../vendor/three.module.js';import {M94} from '../motion94.js';import {clamp} from '../util.js';
const V=THREE.Vector3,N=112,S=.5,a=new V(),b=new V(),c=new V(),INF=1e9,DX=[1,-1,0,0,1,1,-1,-1],DZ=[0,0,1,-1,1,-1,1,-1];
class Field{ // one for the quick ones, one for the strong ones
  constructor(kind){this.kind=kind;this.a=new Float32Array(N*N);this.b=new Float32Array(N*N).fill(INF);this.h=[];this.busy=false;this.ox=this.oz=0}
}
export class Night{
  constructor(o){Object.assign(this,o);this.time=0;this.ks=1;this.kb=1;this.m=[];this.wait=[];this.t=0;this.free=new Float32Array(N*N);this.obs=new Array(N*N).fill(null);this.low=new Uint8Array(N*N);this.row=0;this.F={fast:new Field('fast'),big:new Field('big')};this.turn=0;this.ready=false;this.cap=M94.alive.most;this.webs=null;this.killed={fast:0,big:0,mimic:0};
    this.slots.forEach((kind,i)=>this.m.push({i,kind,type:kind,p:new V(0,-60,0),yaw:0,v:0,hide:1,hunt:0,act:0,dis:0,lift:0,hp:0,cool:0,wind:0,stag:0,dir:new V(),pitch:0,live:0}))}
  has(){return false}hear(){}born(i){return this.m[i]}
  // ---- a night begins: who comes, and when
  start(n,players){this.n=n;this.wait=[];const r=Math.random,len=M94.night*M94.waves;const p=M94.count;for(const k of ['fast','big'])for(let i=0,c=p[k](n,players);i<c;i++)this.wait.push({kind:k,at:2+Math.pow(i/Math.max(1,c),1.35)*len+r()*5+(k==='big'?8:0)});this.wait.sort((x,y)=>x.at-y.at);this.t=0;this.side=r()*6.28;this.on=1}
  stop(){this.on=0;this.wait=[];for(const m of this.m)if(m.live)this.gone(m)}
  gone(m){m.live=0;m.hide=1;m.hunt=m.act=0;m.v=0;m.p.y=-60;m.th=null}
  alive(){return this.m.reduce((n,m)=>n+(m.live&&m.kind!=='mimic'?1:0),0)}
  // ---- the map under it all
  cell(x,z){const i=Math.floor((x-this.gx)/S),j=Math.floor((z-this.gz)/S);return i<0||j<0||i>=N||j>=N?-1:j*N+i}
  scan(rows){const W=this.world;for(let n=0;n<rows;n++){const j=this.row;for(let i=0;i<N;i++){const k=j*N+i,x=this.gx+(i+.5)*S,z=this.gz+(j+.5)*S;const g=this.floorAt(x,z);let h=W.closest(x,g+.62,z),d=h.d,o=h.o;if(!o&&d<.5)d=.5;const h2=W.closest(x,g+1.45,z);this.low[k]=d<.3&&h2.d>.33?1:0;if(h2.d<d){d=h2.d;o=h2.o}this.free[k]=d;this.obs[k]=d<.34?o?.tag||1:null}this.row=(j+1)%N;if(!this.row)this.scanned=(this.scanned||0)+1}}
  // how long it takes to get through what stands in a cell: seconds
  cost(k,kind){const o=this.obs[k];if(!o)return this.free[k]<.42?.16:0;if(kind==='fast'&&this.low[k])return 1.1;if(o===1)return INF;const K=M94.kinds[kind],hit=K.hit/K.every;let hp=0;if(o.lot){const p=o.lot.P[o.i];if(!p)return INF;hp=o.lot.hp?o.lot.hp[o.i]:p.hp;if(kind==='fast'&&p.k!=='glass')hp*=3;if(p.k==='glass'&&kind==='fast')hp=.4}else if(o.t){const t=o.t;hp=Math.max(0,t.hp[o.i])*1.5;if(t.m.main==='metal')hp*=kind==='fast'?3:1.3;if(t.lock)hp*=1.25}return .5+hp/hit*.45}
  aim(P){/* the middle of the map follows the players who are still in */let x=0,z=0;for(const p of P){x+=p.head.x;z+=p.head.z}x/=P.length;z/=P.length;/* too far apart: whoever is in the base, or the first */if(P.some(p=>Math.hypot(p.head.x-x,p.head.z-z)>22)){const q=P.find(p=>this.base&&Math.hypot(p.head.x-this.base.x,p.head.z-this.base.z)<14)||P[0];x=q.head.x;z=q.head.z}
    if(this.gx==null||Math.hypot(x-this.gx-N*S/2,z-this.gz-N*S/2)>7){this.gx=Math.round(x/S)*S-N*S/2;this.gz=Math.round(z/S)*S-N*S/2;this.row=0;this.scanned=0;this.ready=false;for(const k in this.F)this.F[k].busy=false;this.free.fill(1);this.obs.fill(null);this.low.fill(0)}}
  // the way map, a piece of it every picture
  flow(F,budget){const h=F.h,D=F.a;if(!F.busy){D.fill(INF);h.length=0;F.busy=true;F.ox=this.gx;F.oz=this.gz;for(const p of this.P){const k=this.cell(p.head.x,p.head.z);if(k>=0){D[k]=0;this.push(h,0,k)}}}
    const sp=M94.kinds[F.kind].speed;while(h.length&&budget-->0){const [d,k]=this.pop(h);if(d>D[k])continue;const i=k%N,j=(k/N)|0;for(let q=0;q<8;q++){const x=i+DX[q],z=j+DZ[q];if(x<0||z<0||x>=N||z>=N)continue;const n=z*N+x;if(q>3&&(this.obs[j*N+x]||this.obs[z*N+i]||this.obs[n]))continue;const e=this.cost(n,F.kind);if(e>=INF)continue;const v=d+(q>3?.707:.5)/sp+e;if(v<D[n]-1e-4){D[n]=v;this.push(h,v,n)}}}
    if(!h.length){F.busy=false;const t=F.b;F.b=F.a;F.a=t;F.bx=F.ox;F.bz=F.oz;F.ok=1;return true}return false}
  push(h,d,k){let i=h.length;h.push([d,k]);while(i>0){const p=(i-1)>>1;if(h[p][0]<=h[i][0])break;const t=h[p];h[p]=h[i];h[i]=t;i=p}}
  pop(h){const r=h[0],l=h.pop();if(h.length){h[0]=l;let i=0;for(;;){let m=i;const x=2*i+1;if(x<h.length&&h[x][0]<h[m][0])m=x;if(x+1<h.length&&h[x+1][0]<h[m][0])m=x+1;if(m===i)break;const t=h[m];h[m]=h[i];h[i]=t;i=m}}return r}
  // ---- where one starts: on another side every time, behind something, never in front of anybody's eyes
  place(m){const T=this.P;if(!T.length)return false;for(let k=0;k<30;k++){const t=T[Math.floor(Math.random()*T.length)].head,A=this.side+k*.61+(Math.random()-.5)*.5,r=M94.spawn[0]+Math.random()*(M94.spawn[1]-M94.spawn[0]),x=t.x+Math.sin(A)*r,z=t.z+Math.cos(A)*r;const g=this.floorAt(x,z);if(this.world.closest(x,g+.9,z).d<.5||this.world.closest(x,g+1.7,z).d<.5)continue;let bad=false;for(const p of T){a.set(x,g+1.3,z).sub(p.head);const d=a.length();if(d<20){bad=true;break}if(a.dot(p.dir)/d>.45&&this.world.los(p.head,b.set(x,g+1.3,z),.05)&&k<24){bad=true;break}}if(bad)continue;m.p.set(x,g,z);this.side+=2.2+Math.random()*.9;return true}return false}
  spawn(kind){const m=this.m.find(m=>m.kind===kind&&!m.live);if(!m||!this.place(m))return false;this.rise(m);return true}
  rise(m){const K=M94.kinds[m.kind],u=1+M94.harder.hp*(this.n-1);m.live=1;m.hide=0;m.hunt=1;m.act=0;m.hp=K.hp*u;m.cool=.6;m.wind=0;m.stag=0;m.dir.set(0,0,0);m.stuck=0;m.y0=0}
  // a blow with a hammer
  struck(i,n,dir){const m=this.m[i];if(!m?.live)return 0;m.hp-=n;m.stag=M94.stagger*(m.kind==='big'?.45:1);m.wind=0;m.act=0;if(dir&&m.kind!=='big'){a.copy(dir).setY(0).normalize().multiplyScalar(.7);if(this.world.closest(m.p.x+a.x,m.p.y+.9,m.p.z+a.z).d>.3)m.p.add(a)}if(m.hp<=0){this.killed[m.kind]++;this.onKill(m);this.gone(m);return 2}return 1}
  update(dt,P){this.time+=dt;this.P=P.filter(p=>!this.isOut(p.id));const ev=[];if(!this.on&&!this.m.some(m=>m.live))return ev;if(!this.P.length){for(const m of this.m)if(m.live){m.v=0;m.act=0}return ev}
    this.aim(this.P);this.scan(this.ready?5:14);if(this.scanned>=1)this.ready=true;const F=this.turn?this.F.big:this.F.fast;if(this.ready&&this.flow(F,1100))this.turn^=1;
    if(this.on){this.t+=dt;while(this.wait.length&&this.wait[0].at<this.t&&this.alive()<this.cap){const w=this.wait[0];if(!this.spawn(w.kind)){/* nobody of that kind left: it comes a little later */w.at=this.t+3;this.wait.sort((x,y)=>x.at-y.at);break}this.wait.shift()}}
    const u=1+M94.harder.speed*((this.n||1)-1),q=1+M94.harder.hit*((this.n||1)-1);
    for(const m of this.m){if(!m.live)continue;const K=M94.kinds[m.kind];if((m.stag-=dt)>0){m.v=0;continue}m.cool-=dt;
      // who is nearest
      let T=null,td=1e9;for(const p of this.P){if(p.safe)continue;const d=Math.hypot(p.head.x-m.p.x,p.head.z-m.p.z)+Math.abs(p.head.y-m.p.y-1)*.3;if(d<td){td=d;T=p}}if(!T){m.v=0;continue}m.tgt=T.id;const h=T.head,flat=Math.hypot(h.x-m.p.x,h.z-m.p.z),up=h.y-.9-m.p.y-(flat>1?this.floorAt(h.x,h.z)-this.floorAt(m.p.x,m.p.z):0);
      // a blow on its way
      if(m.wind>0){m.v=0;if((m.wind-=dt)<=0){m.act=0;m.cool=K.every;if(m.at&&m.at.who!=null){const p=this.P.find(p=>p.id===m.at.who);if(p&&!p.safe&&Math.hypot(p.head.x-m.p.x,p.head.z-m.p.z)<K.reach*1.3&&Math.abs(p.head.y-m.p.y-1)<1.5)this.onHit(p.id,m.i)}else if(m.at)this.onBlow(m,m.at,K.hit*q)}continue}
      if(flat<K.reach&&Math.abs(h.y-m.p.y-.9)<(m.kind==='big'?1.5:1.15)&&this.world.los(a.copy(m.p).setY(m.p.y+1),h,.03)){m.v=0;this.face(m,h.x-m.p.x,h.z-m.p.z,dt,9);if(m.cool<=0){m.act=1;m.wind=.42;m.at={who:T.id};m.say=1}continue}
      // which way
      const f=this.F[m.kind==='big'?'big':'fast'];let dx=h.x-m.p.x,dz=h.z-m.p.z,block=null,climb=0;const k=f.ok&&f.bx===this.gx&&f.bz===this.gz?this.cell(m.p.x,m.p.z):-1;
      if(k>=0&&f.b[k]<INF&&flat>.9){let best=f.b[k],bk=-1;const i=k%N,j=(k/N)|0;for(let q=0;q<8;q++){const x=i+DX[q],z=j+DZ[q];if(x<0||z<0||x>=N||z>=N)continue;const n=z*N+x;if(q>3&&(this.obs[j*N+x]||this.obs[z*N+i]))continue;if(f.b[n]<best-1e-5){best=f.b[n];bk=n}}
        if(bk>=0){const X=this.gx+(bk%N+.5)*S,Z=this.gz+((bk/N|0)+.5)*S;dx=X-m.p.x;dz=Z-m.p.z;const o=this.obs[bk];if(o){if(m.kind!=='big'&&this.low[bk])climb=1;else if(o!==1)block={o,X,Z}}}}
      const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
      // a player high up: the quick ones go up the wall, the big ones take the wall away
      if(up>1.1&&flat<3.2&&m.kind!=='big'){m.p.y+=Math.min(up,1.9*dt);m.p.x+=(h.x-m.p.x)/Math.max(.3,flat)*1.4*dt;m.p.z+=(h.z-m.p.z)/Math.max(.3,flat)*1.4*dt;m.v=1.4;this.face(m,h.x-m.p.x,h.z-m.p.z,dt,6);continue}
      if(up>1.1&&flat<4.5&&m.kind==='big'&&!block){const w=this.world.closest(m.p.x+dx*.5,m.p.y+1.1,m.p.z+dz*.5);if(w.d<.5&&w.o?.tag&&(w.o.tag.lot||w.o.tag.t))block={o:w.o.tag,X:m.p.x+dx*.5,Z:m.p.z+dz*.5}}
      if(block&&Math.hypot(block.X-m.p.x,block.Z-m.p.z)<K.wide+.62){m.v=0;this.face(m,block.X-m.p.x,block.Z-m.p.z,dt,9);if(m.cool<=0){m.act=1;m.wind=m.kind==='big'?.55:.3;m.at={o:block.o,x:block.X,z:block.Z,y:m.kind==='big'?1.3:.9,dir:new V(dx,0,dz)}}continue}
      // and on. They keep a little apart
      let sx=dx,sz=dz;for(const o of this.m)if(o!==m&&o.live){const x=m.p.x-o.p.x,z=m.p.z-o.p.z,d=Math.hypot(x,z);if(d<1.1&&d>.01){sx+=x/d*(1.1-d)*1.1;sz+=z/d*(1.1-d)*1.1}}const sl=Math.hypot(sx,sz)||1;m.dir.lerp(a.set(sx/sl,0,sz/sl),1-Math.exp(-dt*9));const sp=K.speed*u*this.ks*(climb?.55:1);let nx=m.p.x+m.dir.x*sp*dt,nz=m.p.z+m.dir.z*sp*dt;
      const W=this.world,g=this.floorAt(nx,nz),y=m.p.y+.75;if(!climb&&!m.over){const r=K.wide*.8;for(let n=0;n<2;n++){const w=W.closest(nx,y,nz);if(w.d<r&&Math.abs(w.ny)<.8){nx+=w.nx*(r-w.d);nz+=w.nz*(r-w.d)}}}
      const went=Math.hypot(nx-m.p.x,nz-m.p.z);m.p.x=nx;m.p.z=nz;m.v=went/dt;
      // over the sill, over the overturned table
      const low=m.kind!=='big'&&this.cell(nx,nz)>=0&&this.low[this.cell(nx,nz)];m.over=climb||low?.35:Math.max(0,(m.over||0)-dt);m.p.y+=((m.over>0?g+1.02:g)-m.p.y)*(1-Math.exp(-dt*(m.over>0?9:20)));this.face(m,m.dir.x,m.dir.z,dt,7);
      // going nowhere: whatever is in front of it gets hit
      m.stuck=went<sp*dt*.25?(m.stuck||0)+dt:0;if(m.stuck>.8){m.stuck=0;const w=W.closest(m.p.x+m.dir.x*.45,m.p.y+.9,m.p.z+m.dir.z*.45);const o=w.d<.5&&w.o?.tag;if(o&&(o.t||o.lot)){m.act=1;m.wind=.4;m.at={o,x:m.p.x+m.dir.x*.5,z:m.p.z+m.dir.z*.5,y:1,dir:m.dir.clone()}}else m.dir.set(Math.random()-.5,0,Math.random()-.5).normalize()}}
    return ev}
  face(m,x,z,dt,k){const w=Math.atan2(x,z),d=Math.atan2(Math.sin(w-m.yaw),Math.cos(w-m.yaw));m.yaw+=d*Math.min(1,dt*k)}
}
