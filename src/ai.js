// Monster minds. Only the room's host runs this; everyone else receives positions and checks them.
// Each creature has its own kind, walks real paths over every floor, turns with weight, and moves only the way it faces.
import * as THREE from '../vendor/three.module.js';import {clamp,lerp} from './util.js';import {FAR} from './nav.js';import {surge,stroke,REAL} from './mimic.js';import {few,FAR as SIGHT,TOP,SPEED,GRACE,CHANGE,CHASERS,mode} from './rules.js';export {SPEED};import {HUNT} from './hunters.js';
const V=THREE.Vector3,d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),turn=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b)),t0=new V(),t1=new V();
// hitboxes: body radius, height and how far past the body an attack reaches, in metres
const BODY={stalker:[.37,2.5,.8],thing7:[2.9,3,.5],worm:[1,1.2,.6],hound:[.42,1.2,.5],aranea:[.75,1.5,.6],clump:[.6,1.3,.65],smiler:[.35,1.9,.45],duller:[.32,2.4,1.05],beast5:[.4,2.3,1.15],sentinel:[.34,2.2,.95]};
export const bodyOf=n=>BODY[n]||[.3,1.95,.62];
const GASP=new Set(['hunt','blind','wall','ambush','eyes']);
const A_=(P,R)=>P.length?P[R()*P.length|0]:null;
const AGAIN=1.5; // seconds from one blow to the start of the next, for as long as it can reach you
const WIND=.5; // seconds between a creature committing to a strike and the strike landing: the time you have to get away
export class Brain{
  constructor(lv,rnd=Math.random){this.lv=lv;this.R=rnd;this.ks=1;this.kb=1;this.noise=[];this.power=1;this.time=0;this.track=new Map();this.plans=0;this.all=[];this.hard=!!lv.hard;this.rule=mode(lv.hard);this.temper=this.rule.mimicTemper*(this.rule.eager?.[lv.n]??1);this.boldest=-99;const e0=lv.L.e;
    this.m=lv.mons.map((p,i)=>this.born(i,p,p.e||e0));
    this.m.forEach((m,i)=>{if(m.type==='swim'){m.a=i*1.7;m.r=lv.size*(.25+.12*i);m.p.y=(lv.world.waterY??0)-3}})}
  born(i,p,e){const o=e[3]||{},b=bodyOf(e[0]),k=o.scale||1;const sp=(SPEED[e[0]]||[1,4]).map(v=>v*(e[0]==='nightwalker'?this.rule.presence:(this.rule.speed>1&&!o.even?Math.max(1.05,Math.min(this.rule.speed,TOP/v)):o.even?this.rule.even:1)));return{i,e,name:e[0],type:e[2],opt:o,sp,box:[b[0]*k,b[1]*k,b[2]*clamp(k,.8,1.3)],rad:Math.min(.34,b[0]),p:p.clone(),yaw:this.R()*6,v:0,sv:0,hunt:0,act:0,st:'patrol',t:this.R()*4,goal:null,tgt:null,hide:0,frozen:0,un:0,dis:e[2]==='mimic'?1:0,cool:3,rest:9+i*3,way:null,wi:0,rp:0,jam:0,been:[]}}
  has(t){return this.m.some(m=>m.type===t)}
  hear(p,l){this.noise.push({p:p.clone(),l,t:this.time});if(this.noise.length>40)this.noise.shift()}
  // ---- senses
  hidden(p){if(p.vel>.7||p.talk>.15||p.lamp)return false;for(const h of this.lv.hides||[])if(Math.abs(h.x-p.head.x)<h.r&&Math.abs(h.z-p.head.z)<h.r&&p.head.y>h.y-.2&&p.head.y<h.y+2.2)return true;return false}
  sees(m,p,r,fov=m.opt.fov??-.4){r*=m.opt.even?1:this.rule.notice;const q=p.head,d=m.p.distanceTo(q);if(d>r)return false;
    // somebody sitting still and quiet in a cabinet is only found by a creature that saw them go in, or that looks inside
    if(d>1.25&&this.hidden(p)&&!(m.saw===p.id&&this.time-m.sawT<2.2)&&!(m.st==='search'&&d<1.9))return false;
    const dx=q.x-m.p.x,dz=q.z-m.p.z,l=Math.hypot(dx,dz)||1;if(d>3&&(dx*Math.sin(m.yaw)+dz*Math.cos(m.yaw))/l<fov)return false;/* far off it is enough to look a few times a second */const C=d>22?(m.eye??=new Map()).get(p.id):null;if(C&&this.time<C[0]){if(!C[1])return false}else{const ok=this.lv.world.los({x:m.p.x,y:m.p.y+1.35,z:m.p.z},q);if(d>22)(m.eye??=new Map()).set(p.id,[this.time+.2,ok]);if(!ok)return false}m.saw=p.id;m.sawT=this.time;return true}
  watched(m,P,dot=.55,max=32){for(const p of P){const dx=m.p.x-p.head.x,dy=m.p.y+1.1-p.head.y,dz=m.p.z-p.head.z,l=Math.hypot(dx,dy,dz);if(l>max)continue;if((dx*p.dir.x+dy*p.dir.y+dz*p.dir.z)/l>dot&&this.lv.world.los(p.head,{x:m.p.x,y:m.p.y+1.4,z:m.p.z},.05))return p}return null}
  loud(m,k=1){let b=null,s=0;for(const n of this.noise){if(this.time-n.t>2.5||n.only!=null&&n.only!==m.i)continue;const d=n.p.distanceTo(m.p)+Math.max(0,Math.abs(n.p.y-m.p.y)-2)*1.5,v=n.l*26*k*(m.opt.even?1:this.rule.notice)-d;if(v>s){s=v;b=n}}return b}
  lone(p,P){let b=99;for(const q of P)if(q!==p)b=Math.min(b,q.head.distanceTo(p.head));return b}
  nearest(m,P){let b=null,v=1e9;for(const p of P){const d=m.p.distanceTo(p.head);if(d<v){v=d;b=p}}return[b,v]}
  // whoever it can see, and would rather have: close, noisy, and above all alone
  prey(m,P,r){let b=null,v=-1e9;for(const p of P){const d=m.p.distanceTo(p.head);if(d>2.5&&!this.sees(m,p,r*(p.lamp?1.25:.8)))continue;if(d<=2.5&&this.hidden(p)&&!this.sees(m,p,r))continue;const s=-d+clamp((this.lone(p,P)-5)*.8,0,7)+p.talk*3+(p.id===m.tgt?2.5:0);if(s>v){v=s;b=p}}return b}
  // ---- walking
  floor(y){return y-.7}
  plan(m,goal,avoid){const N=this.lv.nav;if(this.plans<=0)return false;this.plans--;const a=N.near(m.p.x,m.p.z,m.p.y,8),b=N.near(goal.x,goal.z,this.floor(goal.y),10);const P=a>=0&&b>=0?N.path(a,b,{avoid}):null;m.end=(m.end||new V()).copy(goal);if(!P){m.way=null;m.fail=(m.fail||0)+1;return false}m.fail=0;m.len_=P.length*.5;m.way=N.smooth(P,m.rad);m.wi=Math.min(1,m.way.length-1);return true}
  // keeps to its path, slows into corners, and never leaves the floor it is on. True once it is there
  steer(m,goal,sp,dt,re=.6,arrive=.45,avoid=null){if(m.type==='mimic'&&m.dis)sp*=surge(m.st2||0,m.off??1,m.on);const N=this.lv.nav;m.rp-=dt;m.want=sp;
    const far=m.end?m.end.distanceTo(goal):99;if(!m.way||far>.7&&m.rp<0||far>4){if(m.rp<0||far>4||!m.way&&m.rp<.0){if(this.plan(m,goal,avoid)||m.fail)m.rp=re*(.8+.5*this.R())+(m.fail?.8:0)}}
    const W=m.way;if(!W){m.sv=Math.max(0,m.sv-dt*6);m.v=m.sv;return false}
    const end=d2(goal,W[W.length-1])<1.2&&Math.abs(this.floor(goal.y)+.7-W[W.length-1].y)<2;
    while(m.wi<W.length-1&&(d2(m.p,W[m.wi])<.3+m.sv*.05||N.line(m.p,W[m.wi+1],m.rad+.04)))m.wi++;
    const last=m.wi>=W.length-1,q=last&&end?goal:W[m.wi],dx=q.x-m.p.x,dz=q.z-m.p.z,l=Math.hypot(dx,dz);
    if(last&&l<arrive){m.sv=Math.max(0,m.sv-dt*9);m.v=m.sv;return true}
    const y=Math.atan2(dx,dz),e=turn(y,m.yaw),rate=(sp>2.2?4.6:2.9)*(m.opt.lumber||1)*(m.opt.quick||this.rule.quick);m.yaw+=clamp(e,-rate*dt,rate*dt);
    let want=sp*clamp(Math.cos(e)*1.15-.1,.08,1);if(!last&&l<1.1){const u=W[m.wi+1],c=Math.abs(turn(Math.atan2(u.x-q.x,u.z-q.z),y));want*=clamp(1.15-c*.45,.4,1)}if(last)want=Math.min(want,Math.max(.5,l*3.2));
    // they give each other room
    for(const o of this.m)if(o!==m&&!o.hide&&d2(o.p,m.p)<m.rad+o.rad+.5&&Math.abs(o.p.y-m.p.y)<1.5&&(o.i<m.i)){const a=turn(Math.atan2(o.p.x-m.p.x,o.p.z-m.p.z),m.yaw);if(Math.abs(a)<1.2)want*=.35}
    m.sv+=clamp(want-m.sv,-10*dt*(m.opt.quick||this.rule.quick),(sp>2.2?7:3.5)*(m.opt.quick||this.rule.quick)*dt);this.slip(m,Math.sin(m.yaw)*m.sv*dt,Math.cos(m.yaw)*m.sv*dt)||(m.sv*=.5);m.v=m.sv;return false}
  // one small move, sliding along whatever is in the way; keeps the feet on the floor
  slip(m,dx,dz){const N=this.lv.nav,y=m.p.y,ok=(x,z)=>{const k=N.idx(x,z,y);return N.ok(k)&&Math.abs(N.y[k]-y)<.8};let x=m.p.x+dx,z=m.p.z+dz;if(!ok(x,z)){if(Math.abs(dx)>1e-5&&ok(x,m.p.z))z=m.p.z;else if(Math.abs(dz)>1e-5&&ok(m.p.x,z))x=m.p.x;else return false}m.p.x=x;m.p.z=z;const h=N.height(x,z,y);if(h!=null)m.p.y+=clamp(h-y,-5*dt_(this),5*dt_(this));return true}
  // Nothing may ever stay stuck. Wants to move but gets nowhere, paces up and down on one spot, or is somewhere it cannot be:
  // first another way round, then a few steps back into the open, then another errand, and at last a quiet change of place.
  free(m,dt){const N=this.lv.nav,p=m.p;
    // off the map, or in the middle of something: back to the last good spot, or the nearest one
    if(!(isFinite(p.x)&&isFinite(p.y)&&isFinite(p.z)&&isFinite(m.yaw))){p.copy(m.safe||this.lv.spawn);m.yaw=isFinite(m.yaw)?m.yaw:0;m.sv=0;m.way=null}
    if(m.type==='burrow')return;
    const k=N.idx(p.x,p.z,p.y);if(N.ok(k)&&Math.abs(N.y[k]-p.y)<1){if((m.sk=(m.sk||0)-dt)<0){m.sk=.5;(m.safe??=new V()).copy(p)}m.lost=0}else if((m.lost=(m.lost||0)+dt)>.15){const q=N.near(p.x,p.z,p.y,12),g=q>=0?N.pos(q,t0):m.safe;if(g){const d=p.distanceTo(g),s=Math.min(1,dt*Math.max(4,2/Math.max(.05,d)));if(m.lost>2)p.copy(g);else p.lerp(g,s);m.way=null}}
    // a closed-off pocket is no place to be either: back to the floor everybody else walks on
    if(!this.main)this.main=N.flow(N.near(this.lv.spawn.x,this.lv.spawn.z,this.lv.spawn.y-.8)).slice();
    if(N.ok(k)&&this.main[k]===FAR){if((m.cut_=(m.cut_||0)+dt)>.5){let b=-1,bd=1e9;const c=k%N.nn,x=c%N.n,z=c/N.n|0;for(let r=1;r<40&&b<0;r++)for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j+=Math.abs(i)===r?1:2*r){const X=x+i,Z=z+j;if(X<0||Z<0||X>=N.n||Z>=N.n)continue;for(let l=0;l<N.L;l++){const q=Z*N.n+X+l*N.nn;if(this.main[q]===FAR||!N.ok(q))continue;const e=Math.hypot(i,j)*.5+Math.abs(N.y[q]-p.y);if(e<bd){bd=e;b=q}}}if(b>=0&&(bd<2.5||!this.watched(m,this.all)||m.cut_>2)){p.copy(N.pos(b,t0));m.way=null;m.cut_=0;m.esc=null}}}else m.cut_=0;
    // stepping clear: walks itself to an open spot, whatever it was up to
    if(m.esc){m.esc.t-=dt;const g=m.esc.p,l=d2(p,g);if(l<.25||m.esc.t<0){m.esc=null;m.way=null;m.rp=0}else{const y=Math.atan2(g.x-p.x,g.z-p.z),e=turn(y,m.yaw);m.yaw+=clamp(e,-5*dt,5*dt);const v=Math.min(1.5,l*3)*clamp(Math.cos(e),.15,1);this.slip(m,Math.sin(m.yaw)*v*dt,Math.cos(m.yaw)*v*dt);m.sv=m.v=v}}
    const want=(m.want||0)>.3;m.want=0;m.wants=want||!!m.esc;const A=m.an??={p:p.clone(),q:p.clone(),t:0,u:0,g:0};
    // going nowhere at all
    if(want||m.esc)A.t+=dt;else A.t=Math.max(0,A.t-dt*2);if(d2(p,A.p)>.35||Math.abs(p.y-A.p.y)>.4){A.p.copy(p);A.t=0;if(!m.esc&&(A.g+=1)>3){m.jam=0}}
    // busy, but always around the same spot, with nobody near to be busy with
    if(want&&!(m.near_<3))A.u+=dt;else A.u=Math.max(0,A.u-dt);if(d2(p,A.q)>1.6||Math.abs(p.y-A.q.y)>1){A.q.copy(p);A.u=0}
    if(A.t<(m.jam?.8:1)&&A.u<7)return;const pace=A.u>=7;A.t=0;A.u=0;A.g=0;m.jam=pace?Math.max(2,m.jam+1):m.jam+1;m.jams=(m.jams||0)+1;m.way=null;m.rp=0;
    if(m.jam>=2){const q=this.open(p,1+.5*m.jam);if(q)m.esc={p:q,t:1.3}}
    if(m.jam>=3){m.goal=null;m.cut=null;m.cv=null;m.side=null;m.lure=0;m.at=null;if(m.spots)m.spots.shift()}
    if(m.jam>=5){if(!this.watched(m,this.all)){this.relocateFree(m,this.all.length?this.all:[{head:this.lv.spawn,dir:t0.set(0,0,1)}]);m.jam=0;m.esc=null}else if(m.jam>=8&&m.safe){const q=N.near(p.x,p.z,p.y,20);if(q>=0)p.copy(N.pos(q,t0));m.jam=3}}}
  open(p,r){const N=this.lv.nav;let b=null,c=.3;for(let i=0;i<24;i++){const a=i*.785,R=r*(.35+.65*(i/24)),k=N.idx(p.x+Math.cos(a)*R,p.z+Math.sin(a)*R,p.y);if(N.ok(k)&&N.c[k]>c&&Math.abs(N.y[k]-p.y)<.6){c=N.c[k];b=N.pos(k,new V())}}return b}
  face(m,x,z,dt,r=3.2){m.yaw+=clamp(turn(Math.atan2(x-m.p.x,z-m.p.z),m.yaw),-r*dt,r*dt)}
  still(m,dt){m.sv=Math.max(0,m.sv-dt*7);if(m.sv>.02)this.slip(m,Math.sin(m.yaw)*m.sv*dt,Math.cos(m.yaw)*m.sv*dt);m.v=m.sv;m.want=0}
  // a place to stand. f(pos,node) gives a mark, higher is better, null never
  pick(c,lo,hi,f,tries=26){const N=this.lv.nav,A=this.lv.placer?.all;let b=null,v=-1e9;for(let i=0;i<tries;i++){let k;if(c){const a=this.R()*6.283,r=lo+this.R()*(hi-lo);k=N.near(c.x+Math.cos(a)*r,c.z+Math.sin(a)*r,this.floor(c.y)+(this.R()<.3&&N.L>1?(this.R()-.5)*7:0),5)}else k=A?A[this.R()*A.length|0]:N.near((this.R()-.5)*2*N.s,(this.R()-.5)*2*N.s);if(!N.ok(k)||this.lv.flow&&this.lv.flow[k]===FAR||N.c[k]<.34)continue;const q=N.pos(k,new V()),s=f?f(q,k):0;if(s==null)continue;if(s>v){v=s;b=q}}return b}
  // ---- what they do
  // goes its rounds: somewhere it has not been for a while, on any floor, drifting towards people when nothing has happened for long
  wander(m,dt,P){m.t-=dt;if(m.pause>0){m.pause-=dt;this.still(m,dt);m.yaw+=Math.sin(this.time*.9+m.i*2)*dt*.55;return}
    if(!m.goal||m.t<0){if(m.goal)m.been.push(m.goal);if(m.been.length>6)m.been.shift();const bored=clamp((this.time-(this.lastHunt||0)-30)/40,0,1),n=P.length&&this.R()<.45+.5*bored?P.reduce((a,b)=>this.lone(a,P)>this.lone(b,P)?a:b):null,near=n?.head,post=m.opt.posts&&!near&&this.lv.posts?.length?this.lv.posts[this.R()*this.lv.posts.length|0]:null;
      m.goal=post?new V(post.x,post.y,post.z):this.pick(near,6+4*(1-bored),22-10*bored,q=>{let s=this.R()*3;for(const b of m.been)s-=Math.max(0,8-b.distanceTo(q));const d=q.distanceTo(m.p);return d<5?null:s-Math.abs(d-16)*.12},12);m.t=34;m.brisk=bored;m.pause=0;if(!m.goal)return this.still(m,dt)}
    if(this.steer(m,m.goal,(m.sp[0]||.8)*this.ks*(1+(m.brisk||0)*.7),dt,2)||m.fail>2){m.been.push(m.goal);m.goal=null;m.fail=0;m.pause=this.R()<.6?1.2+this.R()*3:0}}
  // straight for them
  chase(m,p,dt,k=1){m.hunt=1;this.lastHunt=this.time;if(m.opt.ramp){/* builds up: a moment to react */m.up=Math.min(1,(m.up||0)+dt/m.opt.ramp);k*=.42+.58*m.up}if(m.wind>0)k*=m.type==='mimic'?this.rule.lunge:1.12;if(this.rule.leap&&m.type==='mimic'){/* close enough: one leap, then it has to gather itself */m.lp=(m.lp??0)-dt;if(m.lp<-this.rule.leap&&m.p.distanceTo(p.head)<3.6&&m.sight>.9)m.lp=.75;if(m.lp>0)k*=1.25}this.steer(m,p.head,m.sp[1]*this.ks*k,dt,.35,.2)}
  // somewhere along the way they are running, reached without them seeing it come
  ahead(m,t){const N=this.lv.nav,T=this.track.get(t.id),v=T?.v,s=v?Math.hypot(v.x,v.z):0;if(s<1.2)return null;const ux=v.x/s,uz=v.z/s;if(this.plans<1)return null;const c=this.pick(t.head,6,12,q=>{const dx=q.x-t.head.x,dz=q.z-t.head.z,l=Math.hypot(dx,dz)||1,f=(dx*ux+dz*uz)/l;return f<.35?null:f*3-Math.abs(l-9)*.2-d2(q,m.p)*.12},14);if(!c)return null;this.plans--;const a=N.near(m.p.x,m.p.z,m.p.y,6),b=N.near(c.x,c.z,c.y-.0,4),W=a>=0&&b>=0?N.path(a,b,{avoid:[{x:t.head.x,y:this.floor(t.head.y),z:t.head.z,r:4.5,w:7}]}):null;if(!W)return null;return W.length*.5/(m.sp[1]*this.ks)<d2(c,t.head)/Math.max(1.5,s)+1.4?c:null}
  // a hunt with a bit of thought: the nearest one drives you, the others get in front of you
  press(m,t,P,dt){m.hunt=1;this.lastHunt=this.time;const d=m.p.distanceTo(t.head);let first=true;for(const o of this.m)if(o!==m&&o.hunt&&o.tgt===t.id&&o.p.distanceTo(t.head)<d)first=false;
    m.ct=(m.ct??1.5)-dt;if(m.cut){if(d<4.2||d2(m.p,m.cut)<1.2||m.ct<-7){m.cut=null;m.ct=3+this.R()*3}else{this.steer(m,m.cut,m.sp[1]*this.ks,dt,1.2,.5,[{x:t.head.x,y:this.floor(t.head.y),z:t.head.z,r:4.5,w:7}]);return}}
    else if(m.ct<0&&d>6){m.ct=2.5+this.R()*2;if(this.R()<(m.opt.cut??.35)+(first?0:.5)){const c=this.ahead(m,t);if(c){m.cut=c;m.ct=0;m.rp=0;return this.steer(m,c,m.sp[1]*this.ks,dt,1.2)}}}
    this.chase(m,t,dt)}
  // out of everybody's sight, and not far
  cover(m,P,far=14){return this.pick(m.p,3.5,far,q=>{for(const p of P)if(p.head.distanceTo(q)<5||this.lv.world.los(p.head,{x:q.x,y:q.y+1.3,z:q.z},.05))return null;return-q.distanceTo(m.p)},22)}
  b_hunt(m,P,n,dn,dt){const o=m.opt,t_=m.type==='mimic'?0:o.stalk??.35,s=this.prey(m,P,o.range||SIGHT);if(s&&this.crowded(m,s))return this.flank(m,s,P,dt);m.fl=null;
    if(s){const T=this.track.get(s.id);if(!(m.mem>0))m.st=dn>7.5&&this.R()<t_?'stalk':'chase';if(m.st==='search'||m.st==='trail'||m.st==='patrol'||m.st==='look')m.st='chase';if(m.st==='stalk'&&m.tgt!==s.id)m.pat=7+this.R()*13;m.tgt=s.id;m.mem=(o.memory||10)*(o.even?1:this.rule.search);m.sight=1.1;(m.ls??=new V()).copy(s.head);(m.lv??=new V()).copy(T?T.v:t0.set(0,0,0))}else{m.mem=(m.mem||0)-dt;m.sight=(m.sight||0)-dt}
    const t=P.find(p=>p.id===m.tgt);
    if(t&&m.mem>0&&(m.st==='chase'||m.st==='trail')&&this.crowded(m,t))return this.flank(m,t,P,dt);
    if(t&&m.mem>0){const d=m.p.distanceTo(t.head);
      if(m.st==='stalk'){m.pat=(m.pat??12)-dt;const w=this.watched(m,P,.72,26),alone=this.lone(t,P)>9;
        if(d<4.8||m.pat<0||alone&&d<8.5&&!w){m.st='chase'}
        else if(w&&d<20){m.st='hide';m.cv=this.cover(m,P);m.t=2.5+this.R()*4;if(!m.cv)m.st='chase'}
        else{if(d>11||m.sight<0){this.steer(m,m.sight>0?t.head:m.ls,m.sp[0]*1.7*this.ks,dt,.8);if(m.sight<-5)m.st='trail'}else{this.still(m,dt);this.face(m,t.head.x,t.head.z,dt)}return}}
      if(m.st==='hide'){if(m.cv&&!this.steer(m,m.cv,m.sp[1]*.8*this.ks,dt,1.5)){if(d<3.5)m.st='chase';return}this.still(m,dt);m.t-=dt;if(m.ls)this.face(m,m.ls.x,m.ls.z,dt,2);if(d<4.5)m.st='chase';else if(m.t<0){m.st='stalk';m.cv=null;m.mem=Math.max(m.mem,6)}return}
      if(m.st==='chase'){if(m.sight>0){(m.ls??=new V()).copy(t.head);return this.press(m,t,P,dt)}m.st='trail';m.cut=null;const g=m.ls.clone();if(m.lv)g.addScaledVector(m.lv,1.1);const k=this.lv.nav.near(g.x,g.z,this.floor(g.y),3);m.tr=this.lv.nav.ok(k)?this.lv.nav.pos(k,new V()):m.ls.clone();m.t=7}
      if(m.st==='trail'){m.hunt=1;m.t-=dt;if(!this.steer(m,m.tr||m.ls,m.sp[1]*.85*this.ks,dt,.8,.7)&&m.t>0)return;m.st='search';m.spots=this.around(m);m.t=(o.searchFor||17)*(o.even?1:this.rule.search);m.look=0}
      if(m.st==='search')return this.search(m,dt)}
    else if(m.st==='search'&&m.t>0)return this.search(m,dt);
    if(m.st!=='look')m.st='patrol';const q=this.loud(m,o.keen||1);if(q&&(!m.at||q.p.distanceTo(m.at)>2)){m.at=q.p.clone();m.st='look';m.t=12;m.look=0;m.rp=0}
    if(m.st==='look'){m.t-=dt;if(m.t<0||!m.at){m.st='patrol';m.at=null;m.goal=null}else if(this.steer(m,m.at,m.sp[0]*2*this.ks,dt,1,.9)){m.look+=dt;this.still(m,dt);m.yaw+=Math.sin(m.look*1.6)*dt*1.9;if(m.look>3.2){m.spots=this.around(m,m.at);m.st='search';m.t=9;m.look=0;m.at=null}}return}
    this.wander(m,dt,P)}
  // never more than two after the same player: how many others are already closer on the heels of this one
  crowded(m,p){let n=0;const d=m.p.distanceTo(p.head);if(d<3)return false;for(const o of this.m)if(o!==m&&o.hunt&&!o.dis&&o.tgt===p.id&&(o.p.distanceTo(p.head)<d||!(m.was_===p.id)))n++;if(n<CHASERS){m.was_=p.id;return false}m.was_=null;return true}
  // the third one goes round: in Hard to the way out, otherwise to a corner nearby, and keeps clear of the player so that there is always a way to run
  flank(m,t,P,dt){m.hunt=0;m.st='patrol';m.mem=0;m.tgt=null;if(!m.fl||(m.flt=(m.flt||0)-dt)<0){const E=this.lv.exit,ex=this.rule.cutoff&&E&&this.R()<.6&&d2(E,t.head)>12?E:null;m.fl=this.pick(ex||t.head,ex?2.5:10,ex?7:18,q=>{if(d2(q,t.head)<9)return null;let s=-d2(q,m.p)*.08+this.R();for(const o of this.m)if(o!==m)s-=Math.max(0,6-o.p.distanceTo(q));return s},16);m.flt=9+this.R()*5}if(!m.fl)return this.wander(m,dt,P);if(this.steer(m,m.fl,(m.sp[0]+m.sp[1])*.45,dt,1.2,.6)){this.still(m,dt);this.face(m,t.head.x,t.head.z,dt,1.5)}}
  // the places worth a look: cabinets close by first, then corners in the direction they were running
  around(m,c=m.ls||m.p){const o=[];for(const h of this.lv.hides||[])if(Math.abs(h.y-this.floor(c.y))<1.8&&Math.hypot(h.x-c.x,h.z-c.z)<9&&this.R()<.6)o.push(new V(h.x,h.y,h.z));o.length=Math.min(o.length,2);while(o.length<4){const q=this.pick(c,3.5,9.5,q=>{if(o.some(u=>u.distanceTo(q)<3))return null;const v=m.lv;return this.R()*2+(v&&v.lengthSq()>1?((q.x-c.x)*v.x+(q.z-c.z)*v.z)*.12:0)},9);if(!q)break;o.push(q)}return o}
  search(m,dt){m.t-=dt;m.hunt=m.t>12?1:0;const g=m.spots?.[0];if(!g||m.t<0){m.st='patrol';m.mem=0;m.goal=null;m.spots=null;return this.still(m,dt)}if(this.steer(m,g,m.sp[0]*1.9*this.ks,dt,1.5,1.25)||m.fail>1){m.look=(m.look||0)+dt;this.still(m,dt);this.face(m,g.x,g.z,dt,2);m.yaw+=Math.sin(m.look*3)*dt*1.1;if(m.look>1.3||m.fail>1){m.look=0;m.fail=0;m.spots.shift()}}}
  // The Unknown Presence stands off and watches you. Look at it and it is gone, and later it stands somewhere else. Do not look, and it comes for you
  seen(m,P){for(const p of P){const dx=m.p.x-p.head.x,dy=m.p.y+1.3-p.head.y,dz=m.p.z-p.head.z,l=Math.hypot(dx,dy,dz);if(l>50||(dx*p.dir.x+dy*p.dir.y+dz*p.dir.z)/l<(l<3?.6:.8))continue;for(const y of [1.9,1.1])if(this.lv.world.los(p.head,{x:m.p.x,y:m.p.y+y,z:m.p.z},.05))return p}return null}
  // a place to appear: nobody is looking there, and it can see the one it is after
  stand(m,t,P){const ok=(q,see)=>{for(const p of P){const dx=q.x-p.head.x,dz=q.z-p.head.z,l=Math.hypot(dx,dz);if(l<8)return null;const h=Math.hypot(p.dir.x,p.dir.z)||1,c=(dx*p.dir.x+dz*p.dir.z)/l/h,v=this.lv.world.los(p.head,{x:q.x,y:q.y+1.5,z:q.z},.05);if(v&&c>.25)return null;if(p===t&&see&&!v)return null}return this.R()*3-Math.abs(d2(q,t.head)-15)*.25};return this.pick(t.head,9,26,q=>ok(q,1),30)||this.pick(t.head,12,30,q=>ok(q,0),30)}
  b_gaze(m,P,n,dn,dt){const o=m.opt;
    if(m.gone>0){m.hide=1;m.act=0;m.hunt=0;m.v=m.sv=0;m.gone-=dt;if(m.gone<=0){const t=P.length?P[this.R()*P.length|0]:null,q=t?this.stand(m,t,this.all):null;if(!q){m.gone=.7;return}m.p.copy(q);m.yaw=t?Math.atan2(t.head.x-q.x,t.head.z-q.z):m.yaw;m.way=null;m.goal=null;m.hide=0;m.look_=0;m.tgt=t?.id;m.wait=2.5+this.R()*4}return}
    const w=this.seen(m,this.all);if(w&&!(m.wind>0)){m.look_=(m.look_||0)+dt;if(m.look_>.3){m.gone=(this.hard?2.5:5)+this.R()*(this.hard?3:6);m.hide=1;m.hunt=0;m.mem=0;m.st='patrol';m.cv=null;return}this.still(m,dt);this.face(m,w.head.x,w.head.z,dt,6);return}m.look_=Math.max(0,(m.look_||0)-dt);
    if(!n)return this.wander(m,dt,P);const t=P.find(p=>p.id===m.tgt)||n,s=this.sees(m,t,SIGHT,-1);if(s){(m.ls??=new V()).copy(t.head);m.mem=12;m.sight=1.1}else m.mem=(m.mem||0)-dt;
    // it gives you a few seconds of being watched first
    if(s&&(m.wait=(m.wait??4)-dt)>0){this.still(m,dt);this.face(m,t.head.x,t.head.z,dt,4);return}
    if(m.mem>0&&m.ls){if(s)return this.chase(m,t,dt);m.hunt=1;if(this.steer(m,m.ls,m.sp[1]*.8*this.ks,dt,.8,.8)||m.fail>1){m.mem=0;m.wait=2+this.R()*3;m.fail=0}return}
    if((m.t=(m.t??12)-dt)<0){/* lost you: it turns up somewhere near you again */m.t=14+this.R()*10;if(dn>16&&!w)m.gone=.6;return}this.wander(m,dt,P)}
  // keeps an eye on the ways between the floors and would rather follow than run, until you are on your own
  b_watch(m,P,n,dn,dt){this.b_hunt(m,P,n,dn,dt)}
  // sits still where you are about to come past
  b_ambush(m,P,n,dn,dt){if(m.mem>0||m.st==='search'||m.st==='chase'||m.st==='trail')return this.b_hunt(m,P,n,dn,dt);if(n&&(this.sees(m,n,SIGHT,-1)||dn<11&&n.talk>.4)){m.tgt=n.id;m.mem=9;m.sight=1.5;(m.ls??=new V()).copy(n.head);m.st='chase';m.act=.7;m.cool=Math.max(m.cool,.5);return}
    m.t-=dt;if(m.cv){if(this.steer(m,m.cv,m.sp[0]*1.7*this.ks,dt,2,.6)){m.cv=null;m.t=18+this.R()*12}else if(m.fail>2)m.cv=null;return}if(m.t<0&&n){const T=this.track.get(n.id),v=T?.v||t0.set(0,0,0);m.cv=this.pick(n.head,9,17,q=>this.lv.world.los(n.head,{x:q.x,y:q.y+1,z:q.z})?null:(q.x-n.head.x)*v.x*.1+(q.z-n.head.z)*v.z*.1-d2(q,m.p)*.05,18);m.t=6;return}this.still(m,dt);if(n&&dn<16)this.face(m,n.head.x,n.head.z,dt,1)}
  // one of you, until you are close enough and nobody else is looking
  b_mimic(m,P,n,dn,dt){if(!m.dis){
      // the change itself: it stands where it is, and looks at you
      if(m.turn>0){m.turn-=dt;m.hunt=1;this.still(m,dt);const p=P.find(q=>q.id===m.tgt)||n;if(p)this.face(m,p.head.x,p.head.z,dt,4);m.prowl=this.hard?1:2.2;return}m.rage-=dt;
      // first it gets up on its hind legs and walks at you, looking at you all the time. Then it runs
      if(m.rage>0&&m.prowl>0){const p=P.find(q=>q.id===m.tgt);m.prowl-=dt;if(p&&m.p.distanceTo(p.head)>2.6&&this.sees(m,p,SIGHT,-1)){m.hunt=1;m.mem=10;m.sight=1.1;(m.ls??=new V()).copy(p.head);this.steer(m,p.head,1.9,dt,.4,.3);return}m.prowl=0}if(m.rage>0&&m.rest<=0)return this.b_hunt(m,P,n,dn,dt);
      if(m.spare)return this.b_spare(m,P,n,dn,dt);
      // the game is up: out of sight first, and only then somebody else
      if(m.gone>0){m.hide=1;m.act=0;m.v=m.sv=0;m.gone-=dt;if(m.gone<=0){const t=A_(this.all,this.R),q=t&&(this.pick(t.head,14,34,q=>{for(const p of this.all)if(p.head.distanceTo(q)<11||this.lv.world.los(p.head,{x:q.x,y:q.y+1.4,z:q.z},.05))return null;return this.R()*3-Math.abs(d2(q,t.head)-20)*.1},34));if(!q){m.gone=.5;return}m.p.copy(q);m.way=null;m.goal=null;m.cv=null;m.hide=0;m.dis=1;m.near=0;m.st='patrol';m.un=0;m.back=0;m.lc=14+this.R()*10}return}
      // (it fades away where it stands, and somebody new comes round a corner)
      if((m.back=(m.back||0)+dt)>7){m.gone=2.5;m.back=0;m.hide=1;return}
      const A=this.all;if(!this.watched(m,A,.2,40)&&!A.some(p=>p.head.distanceTo(m.p)<7)){m.un+=dt;if(m.un>1.2){m.dis=1;m.near=0;m.st='patrol';m.cv=null;m.un=0;m.back=0;m.lc=14+this.R()*10;return}}else m.un=0;if(!m.cv||m.fail>1){m.cv=this.cover(m,A,20);m.fail=0;if(!m.cv)return this.wander(m,dt,[])}if(this.steer(m,m.cv,m.sp[1]*.8*this.ks,dt,2)){if(this.watched(m,A))m.cv=null;this.still(m,dt)}return}
    // the friend it has picked: whoever is furthest from the others
    if(!m.pt||this.time>m.pt||!P.some(p=>p.id===m.who)){let b=null,v=-1e9;for(const p of P){const s=clamp(this.lone(p,P),0,14)*1.2-m.p.distanceTo(p.head)*.6-(this.m.some(o=>o!==m&&o.dis&&o.who===p.id)?20:0);if(s>v){v=s;b=p}}m.who=b?.id;m.pt=this.time+12}const f=P.find(p=>p.id===m.who)||n,df=f?m.p.distanceTo(f.head):1e9,crowd=n?P.filter(p=>p.head.distanceTo(m.p)<9).length:0;m.lc=(m.lc??24+m.i*13)-dt*this.temper;
    if(m.spare){m.dis=0;m.act=0;return}
    if(n&&dn<(this.hard?8.5:4.6)&&this.bold(m)&&this.sees(m,n,this.hard?9:7,-1)&&(crowd<(this.hard?3:2)||m.near>30/this.temper)){this.boldest=this.time;m.dis=0;m.act=0;m.turn=CHANGE;m.cool=CHANGE+.5;m.rage=17*this.rule.search;m.st='chase';m.tgt=n.id;m.mem=10;m.sight=2;m.lure=0;(m.ls??=new V()).copy(n.head);return}
    // luring: waits round a corner, out of sight, and calls
    if(m.lure){m.lt-=dt;if(!f||m.lt<0||df>34){m.lure=0;m.call=0;m.lc=38+this.R()*25;m.cv=null}else if(m.cv){m.call=0;if(this.steer(m,m.cv,clamp(m.pace?.[0]||1.6,1.2,2.3),dt,2)||m.fail>1){m.cv=null;m.fail=0}return}else{m.call=1;this.still(m,dt);this.face(m,f.head.x,f.head.z,dt,1.5);if((m.lm-=dt)<0){m.lm=6+this.R()*6;m.cv=this.pick(m.p,1.6,4.5,q=>P.some(p=>this.lv.world.los(p.head,{x:q.x,y:q.y+1,z:q.z},.05))?null:-d2(q,f.head)*.2+this.R()*2,12)}if(df<7&&this.R()<dt*.35)m.wave=1.9;m.wave=Math.max(0,(m.wave||0)-dt);return}}
    if(f&&m.lc<0&&df<26&&!this.watched(m,P,.5,30)){const g=this.pick(f.head,8,16,q=>{for(const p of P)if(this.lv.world.los(p.head,{x:q.x,y:q.y+1.3,z:q.z},.05))return null;const l=this.lv.vol?.lum?.(q.x,q.y+1.2,q.z)??.3;return-d2(q,m.p)*.15-l*2+Math.min(8,...P.filter(p=>p!==f).map(p=>p.head.distanceTo(q)),8)*.3},20);m.lc=8;if(g){m.lure=1;m.cv=g;m.lt=34;m.lm=7+this.R()*5;m.rp=0;return}}
    // nobody can follow a friend up a wall: it gives up for a while and strolls about instead
    if(m.fail>1&&!m.cv){m.off_=5+this.R()*4;m.fail=0;m.way=null;m.goal=null}if((m.off_=(m.off_||0)-dt)>0)return this.wander(m,dt,P);
    if(f&&df<SIGHT){m.near=(m.near||0)+dt;const [w,r]=m.pace||[1.6,3.2],walk=clamp(w,1.1,2.3),run=clamp(r,2.5,this.hard?5.2:4.2),keep=Math.max(3.2,5.6-m.near/(this.hard?12:22));let face=Math.atan2(f.head.x-m.p.x,f.head.z-m.p.z);
      // it keeps up like a friend would: strolls when you stroll, runs when you run, and wanders about a little when you stop
      m.pal=lerp(m.pal||0,f.vel>2.4||df>13?1:0,Math.min(1,dt*2.5));m.fid=(m.fid??4)-dt;if(m.fid<0){m.fid=3+this.R()*6;m.side=null;m.glance=0;const c=this.R();if(c<.35&&df<9)m.side=this.pick(f.head,keep+1,keep+2.6,q=>-d2(q,m.p),8);else if(c<.65)m.glance=(this.R()<.5?-1:1)*(.7+this.R()*.9);else if(c<.85)m.wave=1.9}m.wave=Math.max(0,(m.wave||0)-dt);
      if(df>keep+(m.go?0:m.near>38?.15:1.3)){m.go=1;m.side=null;this.steer(m,f.head,lerp(walk,run,m.pal),dt,.7);return}m.go=0;if(m.side){if(this.steer(m,m.side,walk,dt,2)||d2(m.side,f.head)<3.8)m.side=null;return}
      if(m.fid<2)m.glance=0;face+=m.glance||0;this.still(m,dt);m.yaw+=clamp(turn(face,m.yaw),-dt*3,dt*3);return}this.wander(m,dt,P)}
  // may this one show itself now? Not in the first minute, and never two of them within half a minute of each other. Every one waits its own time
  bold(m){m.nerve??=this.R()*25/this.temper;return this.time>GRACE+m.nerve&&this.time-this.boldest>30/this.temper&&this.m.filter(o=>o!==m&&o.type==='mimic'&&o.rage>0).length<(this.rule.pack?.[this.lv.n]??1)}
  // nobody left to copy, or a player who is all alone: no disguise would fool anyone. It stays in its own shape and out of sight,
  // follows a few rooms behind, calls from round the corner in the voice of the one it follows, and comes when you look the other way
  b_spare(m,P,n,dn,dt){m.call=0;if(!n)return this.wander(m,dt,[]);const w=this.watched(m,P,.35,30);m.seen_=w?(m.seen_||0)+dt:0;m.lc=(m.lc??20+m.i*11)-dt*this.temper;
    if(m.lc<0&&dn<11&&!w&&this.bold(m)&&this.sees(m,n,13,-1)&&!this.crowded(m,n)){this.boldest=this.time;m.rage=14*this.rule.search;m.cool=1.2;m.st='chase';m.tgt=n.id;m.mem=10;m.sight=2;(m.ls??=new V()).copy(n.head);m.lc=45+this.R()*30;return}
    // caught looking: gone again
    if(w&&m.seen_>.25&&(!m.cv||m.cvt!=='flee')){m.cv=this.cover(m,P,22);m.cvt='flee';m.fail=0;m.rp=0}
    if(m.cv){if(this.steer(m,m.cv,m.cvt==='flee'?m.sp[1]*.9:Math.min(2.4,1.2+dn*.06),dt,1.6)||m.fail>1){m.cv=null;m.cvt='';m.fail=0;m.t=6+this.R()*9}return}
    m.t-=dt;this.still(m,dt);if(dn<20)this.face(m,n.head.x,n.head.z,dt,1.6);if(!w&&dn>4&&dn<22)m.call=1;
    if(m.t<0||dn>24||dn<3.5){const c=this.pick(n.head,7,15,q=>{for(const p of P)if(this.lv.world.los(p.head,{x:q.x,y:q.y+1.4,z:q.z},.05))return null;let s=-d2(q,m.p)*.06+this.R()*2;for(const o of this.m)if(o!==m)s-=Math.max(0,7-o.p.distanceTo(q));return s},18);if(c){m.cv=c;m.cvt='near';m.rp=0}m.t=7+this.R()*8}}
  b_eyes(m,P,n,dn,dt){if(n&&m.mem>0&&this.crowded(m,n))return this.flank(m,n,P,dt);if(n)m.tgt=n.id;const s=n&&(dn<3||this.sees(m,n,SIGHT));if(s)m.mem=5;else m.mem=(m.mem||0)-dt;if(n&&m.mem>0){const dx=m.p.x-n.head.x,dz=m.p.z-n.head.z,l=Math.hypot(dx,dz)||1,look=(dx*n.dir.x+dz*n.dir.z)/l;if(look>.86&&dn<9){m.hunt=1;m.stare=(m.stare||0)+dt;m.yaw=Math.atan2(-dx,-dz);if(m.stare>.5&&dn<7){if(this.slip(m,dx/l*1.3*dt,dz/l*1.3*dt))m.v=-1.3}if(m.stare>5){m.mem=0;m.stare=0;m.goal=null}return}m.stare=0;this.press(m,n,P,dt);return}const q=this.loud(m);if(q)this.steer(m,q.p,2.4,dt);else this.wander(m,dt,P)}
  b_blind(m,P,n,dn,dt){const q=this.loud(m,m.opt.keen||1.25)||(n&&this.sees(m,n,SIGHT)?{p:n.head}:null);if(q){m.last2=q.p.clone();m.mem=4}else m.mem=(m.mem||0)-dt;if(m.mem>0&&m.last2){m.hunt=1;this.steer(m,m.last2,(m.sp[1]*this.ks),dt,.25);if(d2(m.p,m.last2)<1.2){m.mem=Math.min(m.mem,1);this.still(m,dt);m.yaw+=Math.sin(this.time*2.2)*dt*1.6}}else this.wander(m,dt,P);if(n&&dn<2&&n.vel>.7)this.hear(n.head,.6)}
  b_dark(m,P,n,dn,dt){const lum=this.lv.vol.lum(m.p.x,m.p.y+1.4,m.p.z)*this.power;let t=null,b=1e9;for(const p of P){const l=this.lv.vol.lum(p.head.x,p.head.y,p.head.z)*this.power,d=m.p.distanceTo(p.head);if(l>.9&&d>2)continue;const aware=p.lamp?SIGHT:p.vel>2?40:p.vel>.8?28:14;if(d<aware&&d<b&&(d<8||this.sees(m,p,SIGHT,-1))){b=d;t=p}}if(lum>1.1&&!t){m.hunt=0}if(t){m.tgt=t.id;if(m.rise>1.1&&this.crowded(m,t))return this.flank(m,t,P,dt);m.rise=Math.min(3,(m.rise||0)+dt);if(m.rise>1.1)this.chase(m,t,dt,lum>.9?.6:1);else{m.yaw=Math.atan2(t.head.x-m.p.x,t.head.z-m.p.z);m.hunt=1}}else{m.rise=Math.max(0,(m.rise||0)-dt*.4);const q=this.loud(m);if(q)this.steer(m,q.p,1.8,dt);else this.wander(m,dt,P)}}
  // walks through partitions as if they were smoke, and comes up through the floor when you change storeys
  b_wall(m,P,n,dn,dt){if(!n)return this.wander(m,dt,P);const N=this.lv.nav,w=this.watched(m,P,.8,9);if(w){m.scare=(m.scare||0)+dt;if(m.scare>.7){m.flee=5;m.scare=0}}else m.scare=Math.max(0,(m.scare||0)-dt*.5);const dx=n.head.x-m.p.x,dz=n.head.z-m.p.z,l=Math.hypot(dx,dz)||1;let s=0,k=1;if(m.flee>0){m.flee-=dt;s=3.4;k=-1}else if(dn<30||this.sees(m,n,SIGHT,-1)||this.loud(m)){const near=dn<(this.hard?20:14);s=near?m.sp[1]*this.ks:2.4*(this.hard?1.4:1);m.hunt=near?1:0}else return this.wander(m,dt,P);m.sv+=clamp(s-m.sv,-8*dt,4*dt);const e=turn(Math.atan2(dx*k,dz*k),m.yaw);m.yaw+=clamp(e,-3.4*dt,3.4*dt);const u=m.sv*clamp(Math.cos(e)+.1,.1,1)*dt;m.p.x+=Math.sin(m.yaw)*u;m.p.z+=Math.cos(m.yaw)*u;m.v=m.sv;m.way=null;const S=this.lv.size-1;m.p.x=clamp(m.p.x,-S,S);m.p.z=clamp(m.p.z,-S,S);const a=N.near(m.p.x,m.p.z,this.floor(n.head.y),5),y=N.ok(a)?N.y[a]:this.floor(n.head.y);m.p.y=lerp(m.p.y,y,Math.min(1,dt*(Math.abs(y-m.p.y)>1.5?1.6:7)))}
  b_lurk(m,P,n,dn,dt){if(m.mem>0){m.mem-=dt;if(n){this.chase(m,n,dt);if(dn>14)m.mem=0}if(m.mem<=0)m.act=0;return}if(n&&dn<4.6&&this.lv.world.los({x:m.p.x,y:m.p.y+.8,z:m.p.z},n.head)){m.mem=8;m.act=.8;m.cool=Math.max(m.cool,.6);return}m.t-=dt;if(m.t<0&&n&&dn>15&&!this.watched(m,P)){m.t=18+this.R()*14;this.relocateFree(m,P)}}
  relocateFree(m,P){const q=this.pick(P.length?P[this.R()*P.length|0].head:null,9,18,q=>this.watched({p:q},P)||P.some(p=>d2(p.head,q)<7&&Math.abs(p.head.y-q.y)<3)?null:this.R(),24);if(!q)return false;m.p.copy(q);m.yaw=this.R()*6;m.way=null;m.goal=null;m.sv=0;return true}
  b_passive(m,P,n,dn,dt){m.mad=(m.mad||0)-dt;if(!n)return this.wander(m,dt,P);if(dn<4&&(n.talk>.55||n.touch===m.i)||dn<.7){if(m.mad<0){m.act=1;m.cool=1.2}m.mad=11}if(m.mad>0){this.chase(m,n,dt);return}if(dn<17){const y=Math.atan2(n.head.x-m.p.x,n.head.z-m.p.z);if(dn>4.2)this.steer(m,n.head,(m.sp[0]*this.ks)*1.6,dt);else if(dn<2.4){if(this.slip(m,-Math.sin(y)*dt,-Math.cos(y)*dt))m.v=-1}m.yaw+=clamp(Math.atan2(Math.sin(y-m.yaw),Math.cos(y-m.yaw)),-dt*2.5,dt*2.5)}else this.wander(m,dt,P)}
  b_swim(m,P,n,dn,dt){const w=this.lv.world.waterY??0,sc=m.opt.small;m.a+=dt*(m.sp[0]*this.ks)/m.r;let t=null,b=1e9;for(const p of P){const inW=p.head.y<w+.55,edge=!sc&&p.head.y<w+2.6;if(!inW&&!edge)continue;const d=m.p.distanceTo(p.head)-(inW?12:0)-(p.lamp?4:0)-p.talk*8;if(d<b){b=d;t=p}}let gx,gy,gz,s=(m.sp[0]*this.ks);if(t&&b<(sc?9:SIGHT)){gx=t.head.x;gz=t.head.z;gy=Math.min(w-(sc?.2:.9),t.head.y-.3);s=(m.sp[1]*this.ks);m.hunt=1;if(t.head.y>w+.55&&!sc){const q=Math.hypot(m.p.x-gx,m.p.z-gz);if(q<7){gy=w-1.6;const a=Math.atan2(m.p.x-gx,m.p.z-gz)+.5;gx+=Math.sin(a)*4.6;gz+=Math.cos(a)*4.6}}}else{gx=Math.cos(m.a)*m.r;gz=Math.sin(m.a)*m.r;gy=w-(sc?1.4:3.2)+Math.sin(this.time*.3+m.i)*(sc?.5:1)}const dx=gx-m.p.x,dy=gy-m.p.y,dz=gz-m.p.z,l=Math.hypot(dx,dz)||1;const y=Math.atan2(dx,dz),e=Math.atan2(Math.sin(y-m.yaw),Math.cos(y-m.yaw));m.yaw+=clamp(e,-dt*1.8,dt*1.8);const v=s*Math.min(1,l/1.2+.1);let X=m.p.x+Math.sin(m.yaw)*v*dt,Z=m.p.z+Math.cos(m.yaw)*v*dt;if(sc){X=m.p.x+dx/l*v*dt;Z=m.p.z+dz/l*v*dt;const h=this.lv.world.closest(X,m.p.y+.2,Z);if(h.d<.6){X+=h.nx*.04;Z+=h.nz*.04;m.a+=dt}}m.p.x=X;m.p.z=Z;m.p.y+=clamp(dy,-dt*2.4,dt*2.4);m.v=v}
  b_burrow(m,P,n,dn,dt){const g=this.lv.gy;if(m.st==='strike'){m.t-=dt;/* its head is the front end: it has to come up two metres for the rest of it to be seen above the wheat, and then bends over you */const up=m.t>1.5?1-(m.t-1.5)/.6:m.t<.5?m.t/.5:1,s=up*up*(3-2*up);m.p.y=g(m.p.x,m.p.z)+lerp(-2.7,2.15,s);m.hunt=1;m.v=1;m.pitch=-1.4+.35*s;if(m.t<0){m.st='wander';m.cool=4;m.pitch=0;m.goal=null}return}let t=null,b=1e9;for(const p of P){if(!p.ground&&p.vel<.4)continue;const d=d2(m.p,p.head)-(p.vel>2?8:0);if(p.vel>.9&&d<b){b=d;t=p}}const deep=-2.7;if(t&&b<SIGHT){m.hunt=1;m.pk=0;if(m.st!=='strike')m.pitch=0;m.mem=3;m.tg=t.head.clone()}else m.mem=(m.mem||0)-dt;if(m.mem>0&&m.tg){const dx=m.tg.x-m.p.x,dz=m.tg.z-m.p.z,l=Math.hypot(dx,dz)||1;m.yaw=Math.atan2(dx,dz);const s=Math.min(l,(m.sp[1]*this.ks)*dt);m.p.x+=dx/l*s;m.p.z+=dz/l*s;m.v=(m.sp[1]*this.ks);m.p.y=lerp(m.p.y,g(m.p.x,m.p.z)-1.05,dt*3);if(l<1.1&&m.cool<0){m.st='strike';m.t=2.1}}else{/* when nobody is about it comes up now and then, sways over the wheat for a while, and goes down again */if(m.pk>0){m.pk-=dt;const u=Math.min((7.5-m.pk)/1.4,m.pk/1.1,1),s=u*u*(3-2*u);m.p.y=g(m.p.x,m.p.z)+lerp(deep,1.75,s);m.pitch=-1.35*Math.min(1,u*3);m.v=0;m.sv=0;if(m.pk<=0){m.pitch=0;m.pkT=16+this.R()*16}return}if((m.pkT=(m.pkT??6+this.R()*8)-dt)<0){m.pk=7.5;return}m.pitch=0;const y=m.p.y;m.p.y=g(m.p.x,m.p.z);this.wander(m,dt,P);m.p.y=lerp(y,g(m.p.x,m.p.z)+deep,dt*2)}}
  // ---- striking
  // distance between the creature's body and a player's body, both treated as upright capsules
  gap(m,p){const r=m.box[0]*this.kb,h=m.box[1]*this.kb,h0=m.type==='swim'?-h*.6:m.type==='burrow'&&m.st==='strike'?-2.2:0,w=Math.max(0,d2(m.p,p.head)-r-.19),lo=p.head.y-.6,hi=p.head.y+.14,a=m.p.y+h0,b=a+h-Math.min(0,m.type==='burrow'?h0:0),v=lo>b?lo-b:hi<a?a-hi:0;return Math.hypot(w,v)}
  reach(m){return m.box[2]*Math.min(1.5,this.kb)}
  facing(m,p){if(m.type==='swim'||m.type==='burrow'||m.type==='lurk')return true;const dx=p.head.x-m.p.x,dz=p.head.z-m.p.z,l=Math.hypot(dx,dz);return l<.5||(dx*Math.sin(m.yaw)+dz*Math.cos(m.yaw))/l>.3}
  clear(m,p){return m.type==='wall'||m.type==='swim'||this.lv.world.los({x:m.p.x,y:Math.max(m.p.y+.6,p.head.y-.5),z:m.p.z},p.head,.01)}
  // on Hard the place itself works against you: when nothing has been after anybody for a while, one of them is drawn to where somebody is
  lead(dt,all){if(!this.rule.lead||this.time<GRACE||(this.ld=(this.ld??6)-dt)>0)return;this.ld=3;if(this.time-(this.lastHunt??-99)<this.rule.lead*(this.rule.near?.[this.lv.n]??1)*few(all.length,this.hard))return;const P=all.filter(p=>!p.safe);if(!P.length)return;const p=P[this.R()*P.length|0];let b=null,v=1e9;for(const m of this.m){if(m.hunt||m.hide||m.type==='mimic'&&(m.dis||m.rage>0)||['swim','burrow'].includes(m.type)||m.led>this.time)continue;const d=m.p.distanceTo(p.head);if(d<v&&d>9){v=d;b=m}}if(!b)return;this.ld=this.rule.lead*.6;b.led=this.time+25;this.noise.push({p:p.head.clone().add({x:(this.R()-.5)*7,y:0,z:(this.R()-.5)*7}),l:9,t:this.time,only:b.i})}
  // P: [{id,head:Vector3,dir:Vector3,vel:number,lamp:bool,talk:0..1,safe:bool,ground:bool}]
  update(dt,all,power=1){this.time+=dt;this.dt=dt;this.lead(dt,all);this.power=power;this.all=all;this.plans=2;const P=all.filter(p=>!p.safe),hits=[];
    for(const p of all){let T=this.track.get(p.id);if(!T)this.track.set(p.id,T={p:p.head.clone(),v:new V()});t1.copy(p.head).sub(T.p).divideScalar(Math.max(dt,.004)).setY(0);if(t1.length()<14)T.v.lerp(t1,1-Math.exp(-dt*3));T.p.copy(p.head)}
    for(const p of P)if(p.talk>.12)this.hear(p.head,Math.min(1,p.talk*1.2));
    const go=m=>this['b_'+m.type]||this.b_hunt;
    for(let u=0;u<this.m.length;u++){const m=this.m[(u+(this.turn_=(this.turn_||0)))%this.m.length];m.cool-=dt;m.act=Math.max(0,m.act-dt);m.v=0;m.hunt=0;if(m.rest>0){m.rest-=dt;m.rested=(m.rested||0)+dt;/* somebody who walks right past wakes it */{const soft=!this.hard&&this.all.length<3;if(m.rested>(this.hard?6:soft?45:11)){const [q,d]=this.nearest(m,P),r=soft?5:13;if(q&&d<r&&this.sees(m,q,r))m.rest=0}}go(m).call(this,m,[],null,1e9,dt);this.free(m,dt);m.pz=m.pz===1&&m.lift>.2?1:0;if(m.type==='peek')m.pitch=0;this.stroke(m,dt);continue}/* the one it hit is down and back at the start: now it leaves everybody alone for a while */if(m.struck!=null){const q=all.find(q=>q.id===m.struck);if(!q||q.safe){m.struck=null;this.done(m);continue}if(this.time-m.struckT>6)m.struck=null}const [n,dn]=this.nearest(m,P);m.near_=dn;/* it has just seen you: it stands dead still for a moment, looking, and then it comes */if(m.gasp>0&&!(m.wind>0)){m.gasp-=dt;m.hunt=1;const q=P.find(q=>q.id===m.tgt)||n;this.still(m,dt);if(q)this.face(m,q.head.x,q.head.z,dt,3);continue}const away=(m.outT=(m.outT||0)-dt)>0&&P.find(p=>p.id===m.out);if(away&&!(m.wind>0))this.flank(m,away,P,dt);else go(m).call(this,m,P,n,dn,dt);if(m.hitNow!=null){const q=P.find(q=>q.id===m.hitNow);m.hitNow=null;if(q)this.landed(m,q,hits)}if(m.type!=='swim'&&m.type!=='wall')this.free(m,dt);
      // skin-stealers move the way players do: every bit of speed comes from a hand hitting the floor
      this.stroke(m,dt);
      if(GASP.has(m.type)){if(m.hunt&&!m.was_h&&dn>3.2&&this.time-(m.gaspT??-99)>9){m.gasp=.6;m.gaspT=this.time}m.was_h=m.hunt}
      // tension comes in waves: nothing hunts for ever, and nothing hits twice without letting you run
      if(!m.hunt)m.up=Math.max(0,(m.up||0)-dt*.6);m.long=m.hunt?(m.long||0)+dt:Math.max(0,(m.long||0)-dt*.5);if(m.long>42&&dn>4){m.long=0;m.rest=8;m.rested=0;m.mem=0;m.goal=null;m.st='patrol';continue}
      if(m.wind>0){m.wind-=dt;if(m.hide){m.wind=0;m.act=0;m.cool=.6}else if(m.wind<=0){const p=P.find(q=>q.id===m.vic);if(p&&this.gap(m,p)<this.reach(m)&&this.facing(m,p)&&this.clear(m,p)){this.landed(m,p,hits)}else m.cool=1.05}}
      else if(n&&m.cool<0&&!m.hide&&!m.dis&&!(m.lift>.2)&&!m.calm&&(m.wasHit||this.mayAttack(m))){const ok=m.type==='passive'?m.mad>0:m.type==='burrow'?m.st==='strike':true;let b=null,g=this.reach(m)*.85;if(ok)for(const p of P){if(m.may&&!m.may(p))continue;const d=this.gap(m,p);if(d<g){g=d;b=p}}if(b&&this.clear(m,b)){m.wind=m.type==='mimic'?this.rule.wind:WIND;m.vic=b.id;m.act=1.1}}}
    // whatever they made of it themselves: the third one behind the same player is sent round
    for(const p of P){let L=null;for(const m of this.m)if(m.hunt&&!m.dis&&m.tgt===p.id&&!['swim','burrow','wall'].includes(m.type))(L??=[]).push(m);if(L&&L.length>CHASERS){L.sort((a,b)=>a.p.distanceToSquared(p.head)-b.p.distanceToSquared(p.head));for(const m of L.slice(CHASERS)){m.out=p.id;m.outT=4;m.hunt=0}}}
    this.turn_++;return hits}
  landed(m,p,hits){/* it does not stop at one: it goes on for as long as it has you in sight. Only when you are really caught does it leave off */m.cool=m.type==='burrow'?4:AGAIN;m.mem=Math.max(m.mem||0,10);m.sight=1.1;m.tgt=p.id;(m.ls??=new V()).copy(p.head);if(m.type==='mimic')m.rage=Math.max(m.rage,9);if(!(m.st==='strike'))m.st='chase';m.struck=p.id;m.struckT=this.time;m.wasHit=1;hits.push({m:m.i,id:p.id})}
  done(m){m.busy=0;m.wasHit=0;m.sh_done=1;m.cool=3.2;m.mem=0;m.goal=null;m.st='patrol';m.act=0;m.wind=0;if(m.type==='mimic')m.rage=0;if(m.type==='gaze'){m.gone=1;m.hide=1}if(m.type!=='burrow')m.rest=(m.opt.rest||26)*this.rule.rest*few(this.all.length,this.hard);m.rested=0;
    /* somebody on their own is not handed from one creature to the next: the others hold off for a moment as well */
    if(this.all.length<3)for(const o of this.m)if(o!==m&&!(o.rage>0)&&o.type!=='burrow'&&!(o.rest>0)){o.rest=(this.hard?14:42)/this.all.length;o.rested=0;o.mem=0;o.goal=null;o.st='patrol'}}
  stroke(m,dt){if(m.type==='mimic'){stroke(m,m.v,dt,m.dis?m.sty:REAL);m.pitch=m.st2||0}}
}
Object.assign(Brain.prototype,HUNT);
const dt_=b=>b.dt||.016;
