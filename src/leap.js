// Nobody is out of reach. Everything that hunts can jump: over whatever lies in its way, onto whatever you climbed on, down to wherever you dropped.
// And it can get down flat and come after you through the low ways. The first part runs on the host (mixed into the Brain), the second shows it to everybody.
import * as THREE from '../vendor/three.module.js';import {clamp,lerp} from './util.js';
const V=THREE.Vector3,d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),turn=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b)),t0=new V();
// what each kind is doing when it may jump. Those that are not named here only have to be hunting
const WHEN={drop:['chase'],listen:['run'],peek:['rush'],stalk:['walk','swing'],grin:['rush'],beam:['run'],trap:['fight'],trail:['run','creep'],charge:['stalk','vanish'],gaze:['run']};
const NEVER=new Set(['deep','tree','wall','burrow']),STEADY=new Set(['stalk','charge','mimic','trail']); // those that jump only when there is no other way
export const CROUCH=.28,LAND=.24;
export const LEAP={
  // ---- the low ways. Big ones stay outside, and jump in through the opening
  onLow(m){const N=this.lv.nav;if(!N.low)return false;const k=N.idx(m.p.x,m.p.z,m.p.y);return N.ok(k)&&!!N.low[k]},
  pocket(m){if(!this.main||!this.any)return false;const N=this.lv.nav,k=N.idx(m.p.x,m.p.z,m.p.y);return N.ok(k)&&this.main[k]===65535&&this.any[k]!==65535},
  // which places people can get to at all, walking upright (main) and on their bellies as well (any)
  flows(){const N=this.lv.nav,s=this.lv.spawn;if(!this.main){const k=N.near(s.x,s.z,s.y-.8);this.main=N.flow(k,null,true).slice();this.any=N.low?N.flow(k,null).slice():this.main}return this},
  // the spot to walk to for somebody who is where nothing can walk: the nearest one that a way leads to
  spot_(g,y,low){const N=this.lv.nav,F=low?this.flows().any:this.flows().main,b=N.near(g.x,g.z,y,10,low);if(b>=0&&F[b]!==65535)return b;const i0=Math.floor((g.x+N.s)/.5),j0=Math.floor((g.z+N.s)/.5);let B=-1,bd=1e9;for(let r=0;r<16&&r*.5<bd;r++)for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j+=Math.abs(i)===r?1:2*r||1){const X=i0+i,Z=j0+j;if(X<0||Z<0||X>=N.n||Z>=N.n)continue;for(let l=0;l<N.L;l++){const q=Z*N.n+X+l*N.nn;if(!N.ok(q)||F[q]===65535)continue;const e=Math.hypot(i,j)*.5+Math.abs(N.y[q]-y)*1.3;if(e<bd){bd=e;B=q}}}return B>=0?B:b},
  mayLow(m){return!!this.lv.nav.low&&!m.dis&&m.box[0]<1&&(!!m.hunt||!!m.in_||m.type==='stalk'&&m.near_<9)},
  canLeap(m){if(NEVER.has(m.type)||m.dis||m.hide||m.lift>.05||m.wind>0||m.gasp>0||m.rest>0||m.frozen)return false;const w=WHEN[m.type];return w?w.includes(m.sh):!!m.hunt},
  // can a body go through the air from a to b? gives how high it has to go, or null
  arc(a,b,r=.27){const w=this.lv.world,l=d2(a,b),n=Math.max(5,Math.ceil(l/.3)),up=Math.max(0,b.y-a.y);for(const h of [.45,.8,1.25,1.8,2.5]){if(h<up*.3)continue;let ok=true;for(let i=1;i<n&&ok;i++){const u=i/n,x=lerp(a.x,b.x,u),z=lerp(a.z,b.z,u),y=lerp(a.y,b.y,u)+4*h*u*(1-u);if(w.closest(x,y+.62,z).d<r||w.closest(x,y+1.02,z).d<r*.7)ok=false}if(ok)return h}return null},
  // where to come down: a step short of you if there is anything to stand on, otherwise where you are
  foot_(m,p){const w=this.lv.world,f=w.floorY(p.head.x,p.head.y,p.head.z,3.2);if(f==null)return null;const dx=m.p.x-p.head.x,dz=m.p.z-p.head.z,l=Math.hypot(dx,dz)||1,o=[];for(const s of [Math.min(l*.5,m.box[0]+.45),.45,0]){const x=p.head.x+dx/l*s,z=p.head.z+dz/l*s,y=w.floorY(x,f+.5,z,1.3);if(y==null||Math.abs(y-f)>.75||s&&w.closest(x,y+.6,z).d<.2)continue;o.push(new V(x,y,z))}return o},
  leapTo(m,to,h,at=null){const l=d2(m.p,to);m.jmp={s:0,t:m.type==='stalk'?.45:CROUCH,a:m.p.clone(),b:to.clone(),h,T:clamp(.36+l*.062+h*.1+Math.max(0,m.p.y-to.y)*.05,.44,1.05),at};m.way=null;m.sv=m.v=0;m.nj=this.time+(this.hard?3:5)+this.R()*4;m.leaps=(m.leaps||0)+1},
  // one picture of a jump. True while it is at it
  inAir(m,P,dt){const J=m.jmp;if(!J)return false;if(m.hide||m.rest>0){if(J.s===1)m.p.copy(J.b);m.jmp=null;m.lc_=0;return false}J.t-=dt;m.hunt=1;m.v=0;m.want=0;m.esc=null;if(m.an)m.an.t=m.an.u=0;const p=P.find(p=>p.id===J.at);
    if(J.s===0){m.lc_=1;this.face(m,J.b.x,J.b.z,dt,11);if(J.t<=0){/* the last moment it can still choose */if(p){const o=this.foot_(m,p);for(const q of o||[]){if(d2(q,J.b)>2.2)continue;const h=this.arc(m.p,q);if(h!=null){J.b.copy(q);J.h=h;break}}m.act=1.1}J.a.copy(m.p);J.s=1;J.t=J.T}return true}
    if(J.s===1){m.lc_=2;const u=clamp(1-J.t/J.T,0,1);m.p.set(lerp(J.a.x,J.b.x,u),lerp(J.a.y,J.b.y,u)+4*J.h*u*(1-u),lerp(J.a.z,J.b.z,u));m.v=2;if(J.t<=0){m.p.copy(J.b);J.s=2;J.t=LAND;m.v=0;
        /* whoever is still there when it comes down */if(p&&this.mayAttack(m)&&this.gap(m,p)<this.reach(m)*.9&&this.clear(m,p)){m.hitNow=p.id}}return true}
    m.lc_=3;if(p)this.face(m,p.head.x,p.head.z,dt,5);if(J.t<=0){m.jmp=null;m.lc_=0;m.rp=0;m.fail=0;m.cool=Math.min(m.cool,.05);const N=this.lv.nav,k=N.idx(m.p.x,m.p.z,m.p.y);/* up on something nothing can walk on: it stays there for a breath */if(!N.ok(k)||Math.abs(N.y[k]-m.p.y)>.35)m.perch=1.3;return false}return true},
  // on top of a car, a table, a wall: strikes from there, and then it jumps down again, to you if it can
  perched(m,P,dt){if(!(m.perch>0))return false;m.perch-=dt;m.hunt=1;m.sv=m.v=0;m.want=0;if(m.an)m.an.t=m.an.u=0;const p=P.find(p=>p.id===m.tgt)||this.nearest(m,P)[0];if(p)this.face(m,p.head.x,p.head.z,dt,5);if(m.wind>0){m.perch=Math.max(m.perch,.2);return true}if(m.perch<=0||p&&m.perch<.9&&this.gap(m,p)>this.reach(m)){m.perch=0;if(p&&m.p.distanceTo(p.head)<6.5)for(const q of this.foot_(m,p)||[]){const h=this.arc(m.p,q);if(h!=null){this.leapTo(m,q,h,p.id);return true}}const N=this.lv.nav,k=N.near(m.p.x,m.p.z,m.p.y,8);if(k>=0){const q=N.pos(k,new V());this.leapTo(m,q,this.arc(m.p,q)??.5)}}return true},
  // is there a reason to jump now?
  think(m,P,n,dt){if((m.tj=(m.tj||0)-dt)>0)return;m.tj=.2;if(!this.canLeap(m)){m.nr=0;return}const p=P.find(p=>p.id===m.tgt)||n;if(!p||this.hidden(p)&&!m.hunt)return;const d=d2(m.p,p.head);if(d>7.5||Math.abs(p.head.y-m.p.y)>6.5){m.nr=0;return}
    const r=this.reach(m)*.9,near=this.gap(m,p)<r&&this.clear(m,p);if(near&&m.type!=='charge'){m.nr=0;m.vain=0;return}const W=m.way,f=this.lv.world.floorY(p.head.x,p.head.y,p.head.z,3.2)??p.head.y-1.3,last=W&&W[W.length-1];let L=0;if(W)for(let i=Math.max(1,m.wi);i<W.length;i++)L+=i===Math.max(1,m.wi)?W[i].distanceTo(m.p):W[i].distanceTo(W[i-1]);
    const stuck=!W||m.fail>0||d2(last,p.head)>1.1||Math.abs(last.y-f)>.6,long=!stuck&&L>d*1.8+2.4;m.nr=stuck||long?(m.nr||0)+.2:0;
    const sly=m.type==='charge'&&m.nl>4&&d<5.5,must=sly||m.nr>(stuck?.35:.15)&&(m.type==='mimic'||!STEADY.has(m.type)||m.nr>.9),want=!must&&!STEADY.has(m.type)&&d>2.7&&d<5.2&&m.hunt&&this.time>(m.nj||0)&&this.R()<.3&&this.sees(m,p,9,.3);if(!must&&!want||this.time<(m.nj2||0))return;
    /* two of them do not jump at the same one together */if(!this.mayAttack(m)||this.crowded(m,p))return;m.nj2=this.time+.5;
    for(const q of this.foot_(m,p)||[]){if(d2(q,m.p)<.5&&Math.abs(q.y-m.p.y)<.4)continue;const h=this.arc(m.p,q);if(h!=null){m.tgt=p.id;if(must&&(m.vain=(m.vain||0)+1)>2){/* that is not getting it anywhere: round the other way for a while */m.vain=0;m.nj2=this.time+6}else m.nj2=this.time+(must?1.1:2);this.leapTo(m,q,h,p.id);return}}
    /* not all the way: then over whatever is in between, as long as it is closer there */if(must&&d>2){const N=this.lv.nav,dx=(p.head.x-m.p.x)/d,dz=(p.head.z-m.p.z)/d;for(let s=Math.min(d-.6,6);s>1.1;s-=.5){const k=N.near(m.p.x+dx*s,m.p.z+dz*s,f,2);if(k<0||N.c[k]<.3)continue;const q=N.pos(k,new V());if(d2(q,p.head)>d-1||q.distanceTo(p.head)>m.p.distanceTo(p.head)-1||N.line(m.p,q,.25))continue;/* right underneath is no closer */if(Math.abs(q.y-f)>1.2&&Math.abs(q.y-f)>Math.abs(m.p.y-f)-.5)continue;const h=this.arc(m.p,q);if(h!=null){this.leapTo(m,q,h);m.nj2=this.time+1.5;return}}}},
};
// ---- how it looks. code: 1 gathers itself, 2 in the air, 3 comes down; flat: on its belly, under something low
// those that stand on two legs
const UPRIGHT=new Set(['stalker','nightwalker','wretch','duller','beast5','smiler','sentinel']);
// and those that walk with their heads down already
const BENT=new Set(['duller','beast5']);
const ease=(a,b,dt,k)=>lerp(a,b,1-Math.exp(-dt*k));
export function pose(p,dt,code,flat){const J=p.lj??={sq:0,a:0,f:0,y:null,vy:0,on:0},I=p.inner,H=p.height,o=p.o?.scale||1,y=p.root.position.y;if(J.y!=null&&dt>0)J.vy=ease(J.vy,clamp((y-J.y)/dt,-9,9),dt,14);J.y=y;
  if(!code&&!flat&&!J.on)return 0;const want=code===1?-.3:code===2?.13:code===3?-.34:0,tilt=code===1?.42:code===2?clamp(.28-J.vy*.11,-.3,.95):code===3?.5:0;J.sq=ease(J.sq,want,dt,code===3?26:code===2?16:11);J.a=ease(J.a,tilt,dt,code?13:8);J.f=ease(J.f,flat?1:0,dt,5);J.on=Math.abs(J.sq)+Math.abs(J.a)+J.f>.004;
  /* tall ones lie down, the others flatten themselves */const bent=BENT.has(p.h.name),long=UPRIGHT.has(p.h.name),a=J.a*(long?1:.6)+(long?J.f*((bent?.5:1.42)-J.a):0),s=(1+J.sq)*(bent?1-.45*J.f:long?1-.12*J.f:1-.42*J.f),w=1/Math.sqrt(Math.max(.4,1+J.sq)),c=H*.46*(code===2||J.f>.01?1:.35);I.scale.set(o*w,o*s,o*w);I.rotation.x=a;I.position.y=c*(1-Math.cos(a))*(1-J.f)+.24*J.f*(long&&!bent?1:0);I.position.z=-c*Math.sin(a);if(!J.on){I.scale.setScalar(o);I.rotation.x=0;I.position.set(0,0,0)}return code}
