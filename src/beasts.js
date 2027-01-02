// Creatures that are moved by hand-written performance instead of captured people: everything that hunts on levels 2 to 10.
// Each has five things it does: wait, move, notice you, attack, and settle down again. They melt into each other over a fifth of a second.
// Whatever stands on the floor stands still on it: a foot is pinned to one spot in the world until it is lifted for the next step.
import * as THREE from '../vendor/three.module.js';import {clamp,lerp} from './util.js';import {Rig,bend,aim} from './motion.js';
const V=THREE.Vector3,Q=THREE.Quaternion,E=new THREE.Euler(),S=Math.sin,C=Math.cos,PI=Math.PI,M4=new THREE.Matrix4();
const a=new V(),b=new V(),c=new V(),d=new V(),e=new V(),k0=new V(),k1=new V(),q0=new Q(),q1=new Q(),q2=new Q();
export const WIND=.5,SWING=1.2,NOTICE=1;// seconds: from the first sign of an attack to the blow, the whole attack, and how long noticing you takes
export const turn=(x,y,z,o=new Q())=>o.setFromEuler(E.set(x,y,z,'YXZ'));
const ease=(x,p=0,q=1)=>{const t=clamp((x-p)/(q-p),0,1);return t*t*(3-2*t)},out=(x,p,q)=>{const t=clamp((x-p)/(q-p),0,1);return 1-(1-t)**3},into=(x,p,q)=>{const t=clamp((x-p)/(q-p),0,1);return t*t*t};
const hash=n=>{const x=S(n*127.1+11.7)*43758.5453;return x-Math.floor(x)};
// long stillness, then something sudden: n-th kind of twitch, about every `every` seconds, over in `len`. -1..1, sharp at the start
const jolt=(t,n,every,len)=>{const i=Math.floor(t/every),r=hash(i*3.7+n*17.3),u=(t-i*every-r*(every-len))/len;if(u<0||u>1)return 0;return(hash(i*9.1+n)>.5?1:-1)*ease(u,0,.14)*(1-ease(u,.35,1))*(.55+.45*hash(i+n*5.5))};
// the same, but it goes there, stays for a while and only then comes back
const pose=(t,n,every)=>{const at=i=>hash(i*5.3+n*13.1)*2-1,i=Math.floor(t/every),u=(t/every-i);return lerp(at(i-1),at(i),ease(u,0,.1))};
// a frame from two directions: where it points and which way its inside looks
const frame=(f,n)=>{const z=f.clone().normalize(),y=n.clone().addScaledVector(z,-n.dot(z)).normalize(),x=y.clone().cross(z);return new Q().setFromRotationMatrix(M4.makeBasis(x,y,z))};
export class Beast{
  constructor(h,B,scale=1){const R=this.r=new Rig(h,B),D=this.D=KINDS[h.name](h);this.h=h;this.s=scale;this.T=Math.random()*60;this.ph=Math.random();this.mv=0;this.hu=0;this.an=9;this.at=9;this.ar=9;this.lk=[0,0];this.v=new V();this.was=null;this.drop=0;this.sp=0;this.cd=0;this.low=0;this.tr=0;
    const p=n=>R.p0[R.I[n]],end=n=>new V(...(h.ends[n]||h.bones.find(x=>x[1]===R.I[n])[2]));
    this.legs=(D.legs||[]).map((l,i)=>{const [u,f]=l.b,w=l.b.at(-1),q=l.b.length>3?l.b[2]:null,T=end(w),E0=l.b.length>2?p(w).clone():T.clone(),on=l.b.length>2?l.claw?T.clone():E0.clone().lerp(T,l.sole??.7).setY(0):T.clone().setY(l.y0??0);const o={...l,i,u,f,w:l.b.length>2?w:null,q,l1:p(u).distanceTo(p(f)),l2:p(f).distanceTo(q?p(q):E0),E0,on,tip:T,dq:q?p(q).clone().sub(E0):null,pos:null,from:new V(),to:new V(),k:1,T:.3,cur:new V(),fix:l.yaw??0,lift:0,home:new V(l.home[0],0,l.home[1]),free:0,ft:new V(),last:0};
      if(l.palm){const fd=T.clone().sub(E0).normalize();o.fr=frame(fd,new V(...l.palm)).invert()}return o});
    this.chain=[...new Set((D.legs||[]).flatMap(l=>l.b))]}
  L(n){return this.r.L[this.r.I[n]]}
  set(n,x,y=0,z=0){const i=this.r.I[n];if(i!=null)turn(x,y,z,this.r.L[i])}
  add(n,x,y=0,z=0){const i=this.r.I[n];if(i!=null)this.r.L[i].multiply(turn(x,y,z,q0))}
  // both halves of a free arm turn to where they should point (root space), k: how much
  point(u,f,d1,d2,k=1){const R=this.r,i=R.I[u],j=R.I[f],ch=R.h.bones.findIndex(x=>x[1]===j),od=(ch>=0&&!this.h.ends[f]?R.off[ch]:k0.fromArray(this.h.ends[f]).sub(R.p0[j])).clone().normalize();for(const [z,o,t] of [[i,R.off[j].clone().normalize(),d1],[j,od,d2]]){const w=R.W[z],g=q2.copy(w).clone();a.copy(o).applyQuaternion(g);b.set(...t).normalize();g.premultiply(q0.setFromUnitVectors(a,b));w.slerp(g,k);(this.arms??=new Set()).add(z);R.set[z]=1;R.solve(z+1)}}
  // hair, rags and chains: a line of joints that hangs from its first one, swings late, and lies on the floor where it reaches it
  rope(n,names,o={}){const R=this.r,key=names[0],D=this.ropes??={},sc=this.s,I=names.map(x=>R.I[x]),last=names.at(-1),len=I.map((i,k)=>k<I.length-1?R.off[I[k+1]].length():k0.fromArray(this.h.ends[last]).sub(R.p0[i]).length()),rest=I.map((i,k)=>(k<I.length-1?R.off[I[k+1]].clone():new V().fromArray(this.h.ends[last]).sub(R.p0[i])).normalize());
    const top=this.W(R.P[I[0]],new V()),par=R.W[R.par[I[0]]],toW=v=>v.applyQuaternion(this.QR);let q=D[key];if(!q||q.p[0].distanceTo(top)>2.5*sc){const p=[top.clone()];len.forEach((l,k)=>p.push(p[k].clone().addScaledVector(toW(rest[k].clone().applyQuaternion(par)),l*sc)));q=D[key]={p,o:p.map(v=>v.clone()),t:0}}
    q.t=Math.min(q.t+this.x.dt,.05);const h=1/90,from=q.p[0].clone(),N=Math.floor(q.t/h);for(let z=0;z<N;z++){q.t-=h;q.p[0].lerpVectors(from,top,(z+1)/N);for(let k=1;k<q.p.length;k++){const P=q.p[k],O=q.o[k];d.subVectors(P,O).multiplyScalar(o.damp??.985);O.copy(P);P.add(d);P.y-=(o.g??9)*h*h;if(o.wave){const f=o.wave*h*h*k;P.x+=f*S(this.T*2.3+n*1.9-k*.9);P.z+=f*C(this.T*1.9+n*2.7-k*.9)}const want=toW(a.copy(rest[k-1]).applyQuaternion(par)).multiplyScalar(len[k-1]*sc).add(q.p[k-1]);P.lerp(want,(o.stiff??.02)*(1-(k-1)/q.p.length))}
      for(let j=0;j<3;j++)for(let k=1;k<q.p.length;k++){d.subVectors(q.p[k],q.p[k-1]);const l=d.length()||1e-5;q.p[k].copy(q.p[k-1]).addScaledVector(d,len[k-1]*sc/l);const fl=this.ry+(o.r??.02)-(this.flip>.01?99:0);if(q.p[k].y<fl){q.p[k].y=fl;q.o[k].lerp(q.p[k],.5)}}}
    if(!N)q.p[0].copy(top);for(let k=0;k<I.length;k++){const i=I[k];R.W[i].copy(k?R.W[I[k-1]]:par);a.subVectors(q.p[k+1],q.p[k]);d.copy(a).applyQuaternion(this.QI);aim(R.W[i],rest[k],d.clone());R.set[i]=1}}
  // a long body: every piece turns to where the one before it was pointing a moment ago
  follow(names,len,lim=.5){const Y=this.ys??=names.map(()=>this.yw),v=Math.max(this.sp/this.s,.35);Y[0]=this.yw;const o=[0];for(let i=1;i<names.length;i++){let e=Y[i-1]-Y[i];e=Math.atan2(S(e),C(e));Y[i]+=e*(1-Math.exp(-this.x.dt*v/len));e=Y[i]-Y[i-1];o.push(clamp(Math.atan2(S(e),C(e)),-lim,lim))}return o}
  at3(n,x,y,z,s=1,sy=s){const b=this.r.B[n],o=this.r.off[this.r.I[n]];if(!b)return;b.position.set(o.x+x,o.y+y,o.z+z);b.scale.set(s,sy,s)}
  get st(){return this.at<SWING?'attack':this.an<NOTICE?'notice':this.ar<1?'settle':this.mv>.5?'move':'idle'}
  update(dt,root,yaw,s,ground){const R=this.r,D=this.D,sc=this.s;this.T+=dt;dt=Math.max(dt,1e-4);
    // what is going on
    const sp=s.speed||0;this.sp=lerp(this.sp,sp,1-Math.exp(-dt*12));const tow=(x,y,t)=>x+clamp(y-x,-dt/t,dt/t);this.mv=tow(this.mv,sp>.12?1:0,.2);this.hu=tow(this.hu,s.hunt?1:0,.2);this.an+=dt;this.at+=dt;this.ar+=dt;this.cd-=dt;
    if(s.hunt&&!this.wh){if(this.cd<=0){this.an=0;this.cd=6}}if(!s.hunt&&this.wh)this.ar=0;this.wh=s.hunt;if(s.act&&!this.wa)this.at=0;this.wa=s.act;if(s.hold)this.at=Math.min(this.at,D.scare??.44);
    const lk=s.look||[0,0],kl=1-Math.exp(-dt*(this.an<NOTICE?16:s.hunt?8:3));this.lk[0]=lerp(this.lk[0],clamp(lk[0],-1.3,1.3),kl);this.lk[1]=lerp(this.lk[1],clamp(lk[1],-.7,.7),kl);this.tr=lerp(this.tr,clamp(s.turn||0,-4,4),1-Math.exp(-dt*6));
    if((s.code||0)!==this.code){this.code=s.code||0;this.ct=0}this.ct=(this.ct||0)+dt;this.arg=lerp(this.arg||0,s.arg||0,1-Math.exp(-dt*9));const x=this.x={arg:s.arg||0,ag:this.arg,code:this.code,ct:this.ct,t:this.T,dt,m:ease(this.mv),h:ease(this.hu),sp:this.sp/sc,n:this.an<NOTICE?this.an:9,a:this.at<SWING?this.at:9,r:this.ar<1?this.ar:9,y:this.lk[0],p:this.lk[1],ph:this.ph,near:s.near??9,turn:this.tr};
    // the wave every creature shares: up to the blow, the blow, and back
    x.up=x.a<9?ease(x.a,0,.3)*(1-into(x.a,WIND-.07,WIND+.03)):0;x.hit=x.a<9?into(x.a,WIND-.07,WIND+.03)*(1-ease(x.a,.78,SWING)):0;x.al=x.n<9?out(x.n,0,.12)*(1-ease(x.n,.72,NOTICE)):0;x.calm=x.r<9?ease(x.r,0,.3)*(1-ease(x.r,.4,1)):0;
    this.yw=yaw;this.ry=root.y;if(s.out!=null)this.out=s.out;R.clear();/* upside down on a ceiling, or anything between */const fl=this.flip=D.flip?clamp(D.flip.call(this,x),0,1):0,QR=this.QR??=new Q(),QI=this.QI??=new Q();QR.setFromAxisAngle(d.set(0,1,0),yaw).multiply(q0.setFromAxisAngle(d.set(0,0,1),PI*fl));QI.copy(QR).invert();const firm=fl<.001||fl>.999;if(!firm||fl>.5)ground=null;const W=(p,o)=>o.copy(p).multiplyScalar(sc).applyQuaternion(QR).add(root),I=(p,o)=>o.copy(p).sub(root).applyQuaternion(QI).divideScalar(sc);this.I=I;this.W=W;
    if(this.was){this.v.lerp(d.subVectors(root,this.was).divideScalar(dt).setY(0),1-Math.exp(-dt*14));if(this.v.length()>16||d.length()>40){this.v.set(0,0,0);for(const l of this.legs)l.pos=null}}this.was=(this.was||new V()).copy(root);
    const g=D.gait?D.gait(x):null;if(g){this.g=g;this.ph+=this.sp/sc*dt/g.stride}x.ph=this.ph;
    const i0=0;R.P[i0].copy(R.p0[i0]);D.pose.call(this,x,R);R.P[i0].y-=this.drop;R.solve();D.free?.call(this,x,R);if(this.arms){this.calm(...this.arms);R.solve()}
    // ---- feet
    if(g){const cyc=g.stride/Math.max(.05,this.sp/sc),Ts=clamp((1-g.duty)*cyc,g.min||.11,g.max||.42),moving=this.sp>.12;let up=0;for(const l of this.legs)if(l.k<1)up++;
      for(const l of this.legs){if((!firm||s.air)&&!l.want){l.want=1;s.air?l.ft.set(l.home.x*1.15,(l.l1+l.l2)*(l.home.z>.1?.42:.24),l.home.z*1.1+(l.l1+l.l2)*(l.home.z>.1?.3:-.22)):D.air?.call(this,l,x)||l.ft.set(l.home.x*1.2,.06,l.home.z*1.1)}const hm=k0.copy(l.home);if(D.home)D.home.call(this,l,hm,x);const h=W(hm,k1).clone();if(ground){const y=ground(h.x,h.z);h.y=(y==null||Math.abs(y-root.y)>1.4*sc?root.y:y)}else h.y=root.y;
        if(!l.pos||l.pos.distanceTo(h)>3.2*sc){l.pos=h.clone();l.k=1}
        const u=((this.ph+(g.off?g.off[l.i]:l.off))%1+1)%1,due=moving&&u>=g.duty&&l.u0<g.duty;l.u0=u;const far=l.pos.distanceTo(h)/sc,lim=(g.reach||.5)*(moving?1.25:.35);
        if(l.k>=1&&l.free<.5&&(due||!moving&&far>lim&&!up||moving&&far>lim*1.6||l.over)){l.k=0;l.T=moving?Ts*(l.slow||1):.26+.1*hash(l.i+Math.floor(x.t));l.from.copy(l.pos);l.big=moving?1:.5;up++;l.hop=0}
        if(l.k<1){l.k=Math.min(1,l.k+dt/l.T);l.to.copy(h);if(moving)l.to.addScaledVector(this.v,Math.min(l.T*(1-l.k)+Math.min(g.duty*cyc,g.reach*2*sc/Math.max(.2,this.sp))*.5,.6));if(ground&&l.k<.9){const y=ground(l.to.x,l.to.z);if(y!=null&&Math.abs(y-root.y)<1.4*sc)l.to.y=y}const w=g.slap?l.k**.8:ease(l.k);l.pos.lerpVectors(l.from,l.to,w);l.lift=S(PI*(g.slap?l.k**1.25:l.k))*(l.lh??g.lift)*(l.big||1);if(l.k>=1){l.lift=0;l.pos.copy(l.to);this.onstep?.(l)}}else l.lift=0;
        I(l.pos,l.cur);l.cur.y+=l.lift+(l.tap||0);l.tap=0;const want=l.want||0;l.free+=clamp(want-l.free,-dt/.2,dt/.2);if(want>0&&l.free>=1){l.pos.copy(W(a.copy(l.ft).setY(0),b));l.pos.y=h.y;l.k=1}l.want=0;if(l.free>0){const z=ease(l.free);l.cur.lerp(l.ft,z)}}
      // low enough that every foot which carries weight can be reached
      let need=0;for(const l of this.legs){if(l.free>.3||l.light)continue;const T=this.foot(l,x,true),p=R.P[R.I[l.u]],A=(l.l1+l.l2)*.985,dx=T.x-p.x,dz=T.z-p.z,y=p.y-T.y,fl=Math.sqrt(Math.max(.02,A*A-dx*dx-dz*dz));need=Math.max(need,(y-fl)*(l.k<1?.3:1))}this.drop=lerp(this.drop,clamp(this.drop+need,0,g.sink??.5),1-Math.exp(-dt*12));
      for(const l of this.legs)this.foot(l,x)}
    D.after?.call(this,x,R);R.solve();R.apply();D.late?.call(this,x,this.r.B)}
  calm(...I){const R=this.r,m=45*this.x.dt;for(const i of I){const o=(this.pv??=[])[i];if(o){const g=o.angleTo(R.W[i]);if(g>m)R.W[i].copy(q0.copy(o).slerp(R.W[i],m/g));o.copy(R.W[i])}else this.pv[i]=R.W[i].clone()}}
  // puts one leg where its foot is. look: only says where the last joint but one would have to be
  foot(l,x,look){const R=this.r,c_=l.cur;const fix=l.fix,up=clamp(l.lift/.12,0,1),hip=R.P[R.I[l.u]],back=clamp((hip.z-c_.z)*(this.g.roll??.9),0,.9)*(l.free>.5?0:1);let T,qe=null;
    if(l.w){if(l.fr){const f=b.set(S(l.out||0),-.15-.9*up*(l.hang??.5)-(l.dip||0),C(l.out||0)),n=e.set(0,-1,0);if(l.free>.02){const z=ease(l.free);f.lerp(l.fd||k0.set(0,-1,.2),z);n.lerp(l.fn||k0.set(0,0,-1),z)}qe=frame(f,n).multiply(l.fr)}else qe=turn(Math.max(back*(l.k<1?1.15:.55),up*.35)*(l.heel??1),fix,0);T=d.copy(l.E0).sub(l.on).applyQuaternion(qe).add(c_);if(l.fr)T.copy(c_).add(k0.set(0,l.pad??.05,0)).addScaledVector(a.copy(l.tip).sub(l.E0).applyQuaternion(qe),-(l.grip??.45))}else T=d.copy(c_).setY(c_.y+(l.y0??0));
    let H=T.clone(),qq=null;if(l.q){qq=turn(clamp(((z=>l.knee?Math.max(z,0):z)(hip.z-T.z))*(l.sw??.8)+(l.tilt||0),-.7,1),fix,0,q1).clone();H.add(k0.copy(l.dq).applyQuaternion(qq))}
    if(look)return H;const i=R.I[l.u],j=R.I[l.f],pole=k0.set(...l.pole).clone();if(l.knee){/* always bends in the plane it walks in, never out to the side */const dy=H.y-hip.y,dz=H.z-hip.z,n=Math.hypot(dy,dz)||1;pole.set(l.pole[0],l.knee*dz/n,-l.knee*dy/n)}if(l.free>.01&&l.fp)pole.lerp(k1.set(...l.fp),ease(l.free));l.over=R.P[i].distanceTo(H)>(l.l1+l.l2)*1.01;const base=l.arm?R.W[R.par[i]]:turn(0,fix*.5,0,q2),G=H.clone();bend(R.P[i],G,l.l1,l.l2,pole,c);const K=c.clone();
    R.W[i].copy(base);aim(R.W[i],k0.copy(R.off[j]).normalize().clone(),k1.copy(K).sub(R.P[i]).clone());const ch=l.q?R.I[l.q]:l.w?R.I[l.w]:-1,od=(ch>=0?R.off[ch]:k1.copy(l.tip).sub(R.p0[j])).clone().normalize();R.W[j].copy(l.arm?base:q2);aim(R.W[j],od,k1.copy(G).sub(K).clone());if(!l.knee||l.free>.01&&l.free<.99)this.calm(i,j);else if(this.pv){this.pv[i]?.copy(R.W[i]);this.pv[j]?.copy(R.W[j])}R.set[i]=R.set[j]=1;if(l.q){R.W[R.I[l.q]].copy(qq);R.set[R.I[l.q]]=1}if(l.w){R.W[R.I[l.w]].copy(qe);R.set[R.I[l.w]]=1}}
}
// ---- who does what
const KINDS={
// Level 2. Four arms slap down one after another and drag the rest along
clump(h){const P=[0,-.25,.1];return{
  legs:[{b:['aL','bL','hL'],arm:1,home:[.35,.5],off:0,palm:[-.3,-.6,.5],out:.35,dip:.6,grip:.88,pad:.015,pole:[1,.9,-.5]},{b:['aR','bR','hR'],arm:1,home:[-.35,.46],off:.45,palm:[.3,-.6,.5],out:-.35,dip:.6,grip:.88,pad:.015,pole:[-1,.9,-.5]},
    {b:['mL','nL','gL'],arm:1,home:[.35,.02],off:.7,palm:[-.8,-.1,-.5],out:.7,dip:.6,grip:.88,pad:.015,pole:[1,.9,-.4]},{b:['mR','nR','gR'],arm:1,home:[-.35,.04],off:.2,palm:[.8,-.1,-.5],out:-.7,dip:.6,grip:.88,pad:.015,pole:[-1,.9,-.4]},
    {b:['tL','kL','oL'],home:[.33,-.62],off:.5,light:1,pole:[1,.7,.3],fix:0,lh:.07,toe:1},{b:['tR','kR','oR'],home:[-.33,-.6],off:.95,light:1,pole:[-1,.7,.3],lh:.07,toe:1}],
  gait:x=>({stride:lerp(.62,1.15,clamp(x.sp/4,0,1)),duty:lerp(.55,.24,clamp(x.sp/4,0,1)),reach:.14,lift:.17,slap:1,sink:.13,min:.1}),
  // 1 on the ceiling, 2 letting go, 3 falling, 4 landed, 5 climbing back up
  flip:x=>x.code===1||x.code===2?1:x.code===3?1-ease(x.ct,.04,.34):x.code===5?ease(x.ct,.36,.82):0,
  air(l,x){const g=l.home.x>0?1:-1;l.ft.set(g*(l.arm?.5:.4),x.code===5?.5:-.04,l.home.z*1.15);if(l.arm){l.fd=(l.fd||new V()).set(g*.5,-.3,.8);l.fn=(l.fn||new V()).set(0,-1,0);l.fp=[g,.6,-.5]}return true},
  pose(x,R){const t=x.t,hg=this.flip,br=S(t*(hg>.5?.95:1.5))+.35*S(t*3.1+1)*(1-hg),p=x.ph*2*PI,still=1-x.al,reach=x.code===5?ease(x.ct,0,.3)*(1-ease(x.ct,.42,.7)):0,up=Math.max(x.up,reach*.9),hit=x.hit,cr=1-up,P=R.P[0],sag=x.code===2?ease(x.ct,0,.6):0,land=x.code===4?(1-ease(x.ct,.05,.42)):0;
    // dragged along in heaves, more to one side than the other
    const hv=x.m*(.6*Math.max(0,S(p*2))+.4*S(p)),sw=x.m*S(p+.6);
    P.set(.03*sw,lerp(.315+.012*br*still+.03*hv+.16*sag-.09*land,.72,up)+.03*hit-.03*x.calm,lerp(-.44+.07*hv,-.34,up)+.42*hit);
    this.set('hips',lerp(1.4-.05*hv,.14,up)+.22*hit,.10*sw,.1*sw);this.set('s1',.05+.02*br*still-.06*hit,.07*sw,0);this.set('s2',-.04-.03*br*still+.05*hv-.12*up+.08*hit,-.06*sw,.05*sw);this.set('chest',-.1+.03*br*still-.14*up-.05*hit,.1*sw+x.y*.16*(1-up),-.08*sw);
    const tw=jolt(t,1,5.5,.5)*(1-x.m)*still,look=x.al>0?ease(x.n,.22,.34):1;
    this.set('neck',-.35*hg-.42*cr-.16*up-.1*hit+.04*tw,x.y*.3*look,.1*tw);this.set('head',-.6*hg+.25*land-.6*cr-.25*up-.12*hit-x.p*.5+.05*S(t*1.1)*still,x.y*.42*look+.16*tw+.1*S(t*.43)*(1-x.h)*still,.22*pose(t,2,7)*(1-x.h)+.1*sw);
    const o=.06+.05*br*still+.25*x.h+.2*x.al*ease(x.n,.25,.4)+.85*up+.7*hit+.12*Math.max(0,S(t*9))*x.h*x.m+.8*sag+.5*land+(x.code===3?.9:0);this.set('jaw',.62*o,0,0);this.set('lipL',0,.42*o,0);this.set('lipR',0,-.42*o,0);
    const hv0=this.hv0??hv;this.hv0=hv;for(const [n,g,i] of [['L',1,0],['R',-1,2]])this.set('st'+n,-.75*cr+.08*S(t*1.2+i)*still-.35*up+.5*hit,g*.1*hv,g*(-.22*cr+.3*up));
    this.set('tail',.1*br*still+.42*cr+.1*S(p*2)*x.m,.15*S(t*1.3)*still,0);
    // fingers: mostly still, then one hand at once
    [['fL',3,1],['fR',4,-1],['eL',5,1],['eR',6,-1]].forEach(([n,k,g])=>{const f=jolt(t,k,2.6+k*.35,.32)*(1-x.m)*still*still;this.set(n,.12*S(t*1.1+k)*still+.55*f-.3*up,0,g*(.1+.35*f))})},
  free(x){const up=x.up,hit=x.hit;if(x.code===2)[2,1,3,0,5,4].forEach((i,k)=>{if(x.ct<.02+.105*k)return;const l=this.legs[i],g=l.home.x>0?1:-1;l.want=1;const sw=.05*S((x.ct-.1*k)*13);l.ft.set(g*(l.arm?.3:.24),l.arm?.78:.62,l.home.z*.8+sw);l.fd=(l.fd||new V()).set(g*.1,1,.15);l.fn=(l.fn||new V()).set(0,-.1,1);l.fp=[g*.8,.3,-.6]});this.legs.forEach((l,i)=>{if(!l.arm)return;const g=i%2?-1:1,hi=i<2;if(x.a<.47||x.code===5&&x.ct<.36){l.want=1;const w=S(x.t*17+i*2)*.03;l.ft.set(g*(hi?.62:.66),(hi?1.5:.95)+w,hi?-.02:.12);l.fd=(l.fd||new V()).set(g*.7,.6,.45);l.fn=(l.fn||new V()).set(0,-.2,1);l.fp=[g*.4,-1,-.6]}})},
  after(x){this.rope(0,['cL0','cL1','cL2'],{stiff:.004});this.rope(1,['cR0','cR1','cR2'],{stiff:.004})},
  home(l,o,x){if(l.arm)o.z+=.5*x.hit;if(x.h&&l.arm)o.z+=.04},
}},
// Level 3. Crooked, out of breath, one leg that will not do what it should. Then it runs anyway
wretch(h){return{
  legs:[{b:['tL','kL','oL'],knee:1,home:[.2,0],off:0,pole:[.25,0,1],yaw:-.95,sole:.85,slow:1.35,lh:.05},{b:['tR','kR','oR'],knee:1,home:[-.22,.02],off:.56,pole:[-.2,0,1],yaw:-.12,sole:.85}],
  gait:x=>{const k=clamp((x.sp-.8)/3.5,0,1);return{stride:lerp(.85,2.35,k),duty:lerp(.62,.32,k),reach:lerp(.3,.42,k),lift:lerp(.1,.26,k),sink:.35,min:.2,roll:lerp(.5,1,k)}},
  pose(x,R){const t=x.t,k=clamp((x.sp-.8)/3.5,0,1)*x.m,w=x.m*(1-k),du=this.g.duty,c1=C(2*PI*(x.ph-du/2)),c2=C(4*PI*(x.ph-du/2)),sw=C(2*PI*x.ph),br=S(t*(x.h?3.6:2.1)),still=1-x.al,up=x.up,hit=x.hit,P=R.P[0];
    const s1=x.a<9?into(x.a,WIND-.08,WIND+.02)*(1-ease(x.a,.62,.8)):0,s2=x.a<9?into(x.a,.72,.84)*(1-ease(x.a,.95,SWING)):0;this.s1=s1;this.s2=s2;
    // 1 heard you: stone still, and then its head is round. 2 smells the air. 3 swipes twice at where it thinks you are
    const fz=x.code===1?1:0,snap=fz*out(x.ct,.16,.26),sniff=x.code===2?ease(x.ct,.1,.4):0,hu=sniff*(.5+.5*S(t*9))*(S(t*1.7)>-.2?1:.15);this.sniff=sniff;
    // the bad side drops every time it has to carry it
    P.set(-.04+.05*c1*w+.03*c1*k,1.2+(.03*c2-.05*Math.max(0,c1))*w-.05*c2*k-.05*(1-x.m)+.05*up-.1*hit,-.16-.05*k-.1*up+.16*hit+.06*sniff);
    const tw=(n,e=3.6,l=.34)=>jolt(t,n,e,l)*still*(1-x.m*.6);
    this.set('hips',.1*w+.22*k-.1*up+.16*hit,-.14*sw*x.m,.09*c1*w);this.set('spine',.03*br*still+.06*k-.28*up+.25*hit,.1*sw*x.m+.35*(s2-s1),-.06*c1*w);this.set('chest',.05*br*still-.02+.05*k-.3*up+.2*hit,.1*sw*x.m+x.y*.15+.4*(s2-s1),.05*tw(1));
    // its head hangs. When it hears you it is up, at once
    const hang=(x.code===1?(1-snap):x.code===2?0:1-x.h)*(x.al>0&&!fz?0:1),sn=x.al>0?-.34*x.al+.05*S(x.n*75)*x.al*(x.n<.25?1:0):0;this.set('neck',.2*hang-.1*x.h+sn*.5+.06*br*still-.2*up,x.y*.35*(1-sniff)+.3*snap*Math.sign(x.y||1)*(1-ease(x.ct,.4,.6))+.15*tw(2)+.5*sniff*S(t*.9),.14*tw(3));this.add('neck',-.22*sniff-.05*hu,0,.1*sniff*S(t*1.3));this.set('head',.34*hang-.3*sniff-.1*hu-.12*x.h+sn-x.p*.6-.25*up+.25*hit+.05*S(t*22)*Math.abs(tw(4,5.2,.6)),x.y*.5*(1-sniff)+.45*sniff*S(t*1.15+.5)+.4*tw(5,4.4,.28)+.12*pose(t,6,5)*(1-x.h),.35*tw(7,3.1,.25)+.18*pose(t,8,6)*still+.1*S(t*13)*k);
    this.set('jaw',.06+.06*br*still+.16*x.h+.3*x.al+.5*up+.55*Math.max(s1,s2)+.1*S(t*17)*k,0,0)},
  free(x,R){const k=clamp((x.sp-.8)/3.5,0,1)*x.m,w=x.m*(1-k),sw=C(2*PI*x.ph),t=x.t,br=S(t*2.1-.6);
    for(const [n,g] of [['L',1],['R',-1]]){const f=-g*sw,z=g>0?this.s2:this.s1,u=x.up;
      // hangs and swings; flung forward when it runs; up over its shoulders, then right across
      this.point('a'+n,'b'+n,[g*(.42+.03*br),-1,.1+.3*f*w],[g*(.1+.05*br),-1,.35+.25*f*w],.9*(1-k));
      if(k>.01)this.point('a'+n,'b'+n,[g*.55,-.45+.35*f,.55+.6*f],[g*.05,-.1+.45*f+.1*S(t*19+g),1],k*.92);
      if(x.al>.01)this.point('a'+n,'b'+n,[g*.9,-.7,-.15],[g*.5,-.6,.6],x.al*.75);
      if(u>.01)this.point('a'+n,'b'+n,[g*1,.55,-.45],[g*.5,1,.15],u);const o=g>0?this.s1:0;if(o>.01&&g>0)this.point('aL','bL',[1,.6,-.35],[.5,1,.2],o);
      if(z>.01)this.point('a'+n,'b'+n,[-g*.25,-.15,1],[-g*.8,-.3,.75],z);this.set('f'+n,.1-.45*u+.35*z,0,g*(.05+.2*jolt(t,11+g,3.3,.3)*(1-x.m)))}},
  after(x){this.rope(0,['hairL'],{stiff:.05,g:7});this.rope(1,['hairR'],{stiff:.06,g:7});this.rope(2,['rag','rag2'],{stiff:.03,g:8})}}},
// Level 4. Does not breathe. Takes steps that are too long, without a sound, arms hanging like rods
duller(h){return{
  legs:[{b:['tL','kL','oL'],knee:1,home:[.26,.02],off:0,pole:[.35,0,1],yaw:-.98,sole:.85},{b:['tR','kR','oR'],knee:1,home:[-.26,.02],off:.5,pole:[-.35,0,1],yaw:-.05,sole:.85}],
  gait:x=>{const k=clamp(x.sp/3.2,0,1);return{stride:lerp(1.7,2.7,k),duty:lerp(.64,.52,k),reach:lerp(.45,.66,k),lift:.13,sink:.6,max:.6,min:.25,roll:.7}},
  pose(x,R){const t=x.t,du=this.g.duty,c1=C(2*PI*(x.ph-du/2)),c2=C(4*PI*(x.ph-du/2)),sw=C(2*PI*x.ph),up=x.up,hit=x.hit,P=R.P[0];
    // 1 looks round a corner: first the fingers, then the head, sideways. 2 pulls back. 3 down on all fours
    if(x.code===1){if(x.ct<=x.dt*1.5)this.sd=Math.sign(x.arg||1);this.pk=Math.min(1,(this.pk||0)+x.dt/1.7)}else this.pk=Math.max(0,(this.pk||0)-x.dt/(x.code===3?.18:.5));this.q4=clamp((this.q4||0)+(x.code===3?1:-1)*x.dt/.24,0,1);
    const pk=ease(this.pk,.3,1),g1=this.sd||1,q4=ease(this.q4),gp=q4*Math.min(1,x.sp/2),G1=S(2*PI*x.ph*1+.4),G2=C(2*PI*x.ph+.4),hv=q4*(1-.5*up);this.qq=q4;
    // the head first, the body only follows half a second later
    const body=x.al>0?ease(x.n,.45,.85):1;
    P.set(.05*c1*x.m+.36*pk*g1,lerp(1.62+.018*c2*x.m-.07*x.h*x.m*(1-q4)+.06*x.al-.14*hit-.09*pk,1.16+.07*G1*gp+.25*up-.1*hit,hv),lerp(-.42-.12*up+.3*hit,-.62+.1*G2*gp-.1*up+.5*hit,hv));
    this.set('hips',-.28+.08*x.m+.04*up+.2*hit+hv*(.86+.16*G2*gp),-.12*sw*x.m*(1-q4),.015*c1*x.m-.2*pk*g1);this.set('spine',-.2-.1*x.al-.12*up+.14*hit+hv*(.22-.2*G2*gp),.06*sw*x.m+x.y*.08*body,-.2*pk*g1);this.set('mid',-.12-.06*up+.1*hit+hv*(.12-.14*G2*gp),.06*sw*x.m+x.y*.1*body,-.2*pk*g1);this.set('chest',-.02-.1*up+.1*hit,.04*sw*x.m+x.y*.14*body,-.18*pk*g1);
    const tilt=.5*S(t*.16)*S(t*.057+1)*(1-x.h)*(1-pk);this.set('neck',.2-.12*up-.1*hit-.75*hv,x.y*.32,tilt*.4-.1*pk*g1);this.set('head',.3-x.p*.6-.1*x.h-.1*up-.15*hit-.72*hv-.2*pk,x.y*(.5+.12*(1-body)),tilt+.22*x.al*Math.sign(x.y||1)+(.42*pk+.05*S(t*.7)*pk)*g1);this.set('jaw',-.38*(1-x.h)+.1*x.al+.12*up+.25*hit,0,0)},
  free(x){const t=x.t,sw=C(2*PI*x.ph);for(const [n,g] of [['L',1],['R',-1]]){const f=-g*sw*.06*x.m,u=x.a<9?ease(x.a,0,WIND-.06)*(1-into(x.a,WIND-.06,WIND+.02)):0,z=x.hit;
      this.point('a'+n,'b'+n,[g*.2,-1,.02+f],[g*.07,-1,.14+f],1);if(x.h>.01)this.point('a'+n,'b'+n,[g*.2,-1,.25],[g*.05,-.95,.5],x.h*.8*(1-x.al));
      // long fingers round the edge of the wall, and that arm carries it when it runs
      const pe=ease(this.pk||0,0,.35),hold=g===(this.sd||1)?pe:0;if(hold>.01)this.point('a'+n,'b'+n,[g*.05,-.95,.55],[g*-.55,.3,.9],hold);
      const q4=this.qq||0;if(q4>.01&&u<.99){const w=2*PI*x.ph+(g>0?0:.9),k=Math.min(1,x.sp/2);this.point('a'+n,'b'+n,[g*.22,-1,.12+.75*S(w)*k],[g*.04,-1+.5*Math.max(0,C(w))*k,.2+.7*S(w-.5)*k],q4*(1-z))}
      if(u>.01)this.point('a'+n,'b'+n,[g*.5,.1,.75],[g*.25,.55,.75],u);if(z>.01)this.point('a'+n,'b'+n,[g*.28,-.05,1],[-g*.12,-.12,1],z);
      const tc=hold*(.55+.35*ease(x.ct,.2,.7)+.12*S(t*2.2+g)*(S(t*.8)>.3?1:0));this.set('h'+n,-.35*u+.1*z-.2*hold-.9*q4*(1-u),0,0);this.set('f'+n,-.5*u+tc+.5*q4*(1-u)+.75*ease(x.a<9?x.a:0,WIND,WIND+.1)*z,0,0)}}}},
// Level 5. Takes its time, because it can
beast5(h){return{
  legs:[{b:['tL','kL','qL','oL'],knee:1,home:[.27,.04],off:0,pole:[.3,0,1],yaw:-.1,sole:.5,sw:.45,tilt:.25},{b:['tR','kR','qR','oR'],knee:1,home:[-.27,.04],off:.5,pole:[-.3,0,1],yaw:.45,sole:.5,sw:.45,tilt:.25}],
  gait:x=>{const k=clamp(x.sp/4.2,0,1);return{stride:lerp(1.35,2.3,k),duty:lerp(.64,.46,k),reach:lerp(.38,.5,k),lift:lerp(.14,.24,k),sink:.4,min:.2,max:.55,roll:.4}},
  pose(x,R){const t=x.t,du=this.g.duty,k=clamp(x.sp/4.2,0,1)*x.m,c1=C(2*PI*(x.ph-du/2)),c2=C(4*PI*(x.ph-du/2)),sw=C(2*PI*x.ph),br=S(t*1.05),still=1-x.al,up=x.up,hit=x.hit,P=R.P[0];
    // 1 drags its claws along a wall, 2 looks round a corner with its whole neck, 3 the horns go down and it is quiet
    const tw=(k,v,s)=>clamp((k||0)+(v?1:-1)*x.dt/s,0,1);this.c1=tw(this.c1,x.code===1,.45);this.c2=tw(this.c2,x.code===2,.7);this.c3=tw(this.c3,x.code===3,.55);if(x.code===1||x.code===2)this.sd=Math.sign(x.arg)||this.sd||1;const g1=this.sd||1,w1=ease(this.c1),w2=ease(this.c2),w3=ease(this.c3)*(1-hit);this.w1=w1;this.w3=w3;
    // every step lands with all of its weight
    P.set(.07*c1*x.m+.05*w1*g1+.22*w2*g1,1.22-.1*w3-.03*w2+.035*c2*x.m*(1-k)-.04*c2*k-.035*Math.max(0,-c2)*x.m+.05*x.al+.06*up-.16*hit,-.1-.1*up+.18*hit);
    this.set('hips',.04+.1*k-.06*x.al-.1*up+.2*hit+.12*w3,-.16*sw*x.m,.05*c1*x.m-.03*w1*g1-.17*w2*g1);this.set('spine',-.1-.14*x.al+.02*br*still-.16*up+.34*hit,.1*sw*x.m-.3*up+.45*hit,-.04*c1*x.m-.2*w2*g1);this.add('spine',.26*w3);this.set('chest',-.42+.08*k-.16*x.al+.03*br*still-.18*up+.34*hit,.14*sw*x.m+x.y*.16-.4*up+.4*hit,-.04*c1*x.m-.04*w1*g1-.2*w2*g1);this.add('chest',.3*w3);
    this.set('neck',-.3+.1*x.al-.1*hit,x.y*.35+.3*up-.3*hit,.04*S(t*.37)*still);this.set('head',.34-x.p*.6+.06*S(t*.6)*still-.3*x.al-.45*hit-.2*up+.04*c2*x.m,x.y*.45+.12*pose(t,2,8)*(1-x.h)+.3*up-.3*hit,.16*pose(t,1,9)*(1-x.h)*still-.05*c1*x.m+.1*x.al+.28*w2*g1);this.add('neck',.12*w3,0,-.16*w2*g1);this.add('head',.55*w3,.25*w2*-g1)},
  free(x){const t=x.t,sw=C(2*PI*x.ph),br=S(t*1.05);// taps its claws, three short ones, then nothing for a long time
    const tp=(t%6.5)/6.5*6.5,tap=(1-x.m)*(1-x.al)*(1-x.h)*(tp<1.3?Math.max(0,S(tp/1.3*3*2*PI)):0);
    for(const [n,g] of [['L',1],['R',-1]]){const f=-g*sw,r=g<0;this.point('a'+n,'b'+n,[g*(.34+.02*br),-1,.1+.24*f*x.m],[g*.06,-1,.32+.16*f*x.m+(r?.34*tap:0)],1);
      if(x.al>.01)this.point('a'+n,'b'+n,[g*1,-.32,.05],[g*.75,-.1,.75],x.al);
      // the claws on the wall trail a little behind and catch now and then
      const cw=(this.w1||0)*(g===(this.sd||1)?1:0)*(1-x.up)*(1-x.hit),ct=jolt(t,23,1.9,.3);if(cw>.01){/* as far out as the wall is, bent at the elbow when it is close */const u=clamp((Math.abs(x.ag)-.3)/1.3,.06,.94),v=Math.sqrt(1-u*u);this.point('a'+n,'b'+n,[g*u,-.95*v,-.3*v+.1*ct],[g*u,.75*v,.55*v-.2+.25*ct],cw)}
      if(this.w3>.01)this.point('a'+n,'b'+n,[g*.75,-.75,-.25],[g*.35,-.8,.55],this.w3*(1-x.up));
      if(r){if(x.up>.01)this.point('aR','bR',[-.6,.9,-.35],[-.1,1,-.55],x.up);if(x.hit>.01)this.point('aR','bR',[.1,-.3,1],[.3,-.55,.9],x.hit)}else if(x.up+x.hit>.01)this.point('aL','bL',[.8,-.45,.5],[.35,.1,1],Math.min(1,x.up+x.hit*.6));
      this.set('h'+n,-.3*x.al+(r?-.3*x.up+.2*x.hit-.25*tap:0),0,0);this.set('f'+n,-.35*x.al+.1*S(t*.9+g)*(1-x.al)+(r?-.4*x.up+.5*x.hit+.45*tap:0),0,0)}}}},
// Level 6. Nothing about it moves but the edges. Then it has come closer
smiler(h){const T=[...new Set(h.bones.filter(b=>/^t\d0$/.test(b[0])).map(b=>b[0].slice(0,2)))];return{
  pose(x,R){const t=x.t;let w=(1-x.al)*(1-x.up)*(1-x.hit);const sw=x.code===1?0:w*(1-.5*x.m),k=clamp(x.sp/4,0,1),P=R.P[0];
    // 1 stock still, and the grin goes on widening. 2 comes at you. 3 sways away into the dark
    const to=(k,v,s)=>clamp((k||0)+(v?1:-1)*x.dt/s,0,1);this.g1=x.code===1||x.code===2?Math.min(1,(this.g1||0)+x.dt/2.2):Math.max(0,(this.g1||0)-x.dt/.8);this.g2=to(this.g2,x.code===2,.25);this.g3=to(this.g3,x.code===3,.5);if(x.code===1)w=0;const ru=ease(this.g2),aw=ease(this.g3);
    P.set(.035*S(t*.53)*sw+.16*aw*S(t*1.5),R.p0[0].y+.07+.045*S(t*.9)*w-.16*x.up+.06*x.hit,R.p0[0].z-.5*x.up+.95*x.hit+.02*S(t*.41)*sw);
    this.set('body',.22*k*x.m+.45*ru*(1-x.up)-.2*aw-.22*x.up+.5*x.hit,.05*S(t*.37)*sw,.14*aw*S(t*1.5+.6)+.05*S(t*.61)*sw-.05*x.turn*x.m);this.set('mid',.08*k*x.m-.14*x.up+.1*x.hit+.02*S(t*.9-1)*w,x.y*.2,.03*S(t*.61-.8)*sw);
    // the face is level and dead still whatever the rest does
    this.set('head',-.3*k*x.m-.4*ru*(1-x.up)+.2*aw+.3*x.up-.45*x.hit-x.p*.5,x.y*.6,-.08*S(t*.61-.4)*sw+.16*x.al)},
  after(x){const k=clamp(x.sp/4,0,1);T.forEach((n,i)=>this.rope(i,[n+'0',n+'1',n+'2'],{stiff:.045-.02*k+.12*x.up,g:3+2*x.hit-2.4*(this.g2||0),damp:.965-.05*x.hit,wave:x.code===1?.25:(3.2+4*(this.g2||0))*(1-.8*x.al)*(1-x.hit),r:.03}))},
  late(x,B){const g1=this.g1||0,wide=Math.max(x.al>0&&!g1?ease(x.n,.15,.95):0,g1>0?1.55*g1:x.h)*(1-x.hit*.3),op=Math.max(.35*ease(this.g2||0),.9*ease(x.a<9?x.a:0,.2,WIND-.05)*x.up,1.0*x.hit),sq=1-.2*x.up+.1*x.hit;B.body.scale.set(sq,1-.12*x.up+.06*x.hit,sq);
    for(const [n,g] of [['crL',1],['crR',-1]])this.at3(n,g*.02*wide,.034*wide,-.022*wide,1+.14*wide);this.at3('lipU',0,.012*wide+.075*op,.012*op,1+.1*wide,1+.22*wide+.5*op);this.at3('lipD',0,-.012*wide-.2*op,.015*op,1+.1*wide,1+.22*wide+.5*op);
    const e=1+.35*x.al+.2*x.hit-.12*x.up;this.at3('eyeL',0,0,0,e);this.at3('eyeR',0,0,0,e)}}},
// Level 6. A statue with one eye
sentinel(h){const arm=(n,g,s)=>({});return{
  legs:[{b:['tL','kL','oL'],knee:1,home:[.24,0],off:0,pole:[.2,0,1],yaw:.1,sole:.5},{b:['tR','kR','oR'],knee:1,home:[-.24,0],off:.5,pole:[-.2,0,1],yaw:-.1,sole:.5}],
  gait:x=>{const k=clamp((x.sp-1)/5,0,1);return{stride:lerp(1.25,2.7,k),duty:lerp(.62,.34,k),reach:lerp(.35,.55,k),lift:lerp(.1,.24,k),sink:.35,min:.17,roll:lerp(.5,1,k)}},
  // 1 the eye is open and looks along its beam, 2 it has you, 3 walks, 4 runs
  pose(x,R){const t=x.t,to=(k,v,s)=>clamp((k||0)+(v?1:-1)*x.dt/s,0,1),c=x.code;this.e1=to(this.e1,c>0,.35);this.e2=to(this.e2,c>=2,.5);this.e4=to(this.e4,c===4,.25);const sp=ease(this.e2),run=ease(this.e4)*x.m,k=clamp((x.sp-1)/5,0,1)*x.m,du=this.g.duty,c1=C(2*PI*(x.ph-du/2)),c2=C(4*PI*(x.ph-du/2)),sw=C(2*PI*x.ph),up=x.up,hit=x.hit,P=R.P[0];this.run=run;
    const look=c===1||c===2?clamp(x.ag,-1.25,1.25):x.y,tl=sp*(c===2?ease(x.ct,.1,.3):1);
    P.set(.035*c1*x.m*(1-k),R.p0[0].y-.02+.02*c2*x.m*(1-k)-.05*c2*k-.08*run+.03*up-.12*hit,-.03*run-.14*up+.3*hit);
    this.set('hips',.2*run-.08*up+.2*hit,-.16*sw*x.m,.03*c1*x.m);this.set('spine',.1*run+.05*sp-.14*up+.22*hit,.12*sw*x.m+.12*look*(1-run)-.25*up+.4*hit,0);this.set('chest',.06*run-.03*sp-.16*up+.2*hit,.12*sw*x.m+.16*look*(1-run)-.3*up+.45*hit,0);
    this.set('neck',-.12*run+.06*tl,look*.3+.15*up-.2*hit,.12*tl);this.set('head',-.16*run-x.p*.5*sp+.08*tl,look*.42+.15*up-.25*hit,.38*tl*(1-run*.5))},
  free(x){const t=x.t,sw=C(2*PI*x.ph),run=this.run||0,sp=ease(this.e2||0);for(const [n,g] of [['L',1],['R',-1]]){const f=-g*sw*x.m;this.point('a'+n,'b'+n,[g*(.3+.1*sp),-1,.02+.4*f*(1-run)],[g*(.12+.1*sp),-1,.06+.12*sp+.35*f*(1-run)],1);
      if(run>.01)this.point('a'+n,'b'+n,[g*.38,-.8,-.25+.85*f],[g*.1,-.35+.3*f,.8+.35*f],run);
      if(x.up>.01)this.point('a'+n,'b'+n,g<0?[-.75,.15,-.75]:[.6,-.5,.5],g<0?[-.3,.1,.95]:[.2,.2,.9],x.up);if(x.hit>.01)this.point('a'+n,'b'+n,g<0?[.12,.05,1]:[.7,-.6,-.3],g<0?[.1,-.02,1]:[.5,-.7,.3],x.hit);
      // fingers straight and hard for the stab
      this.set('h'+n,-.1-.25*sp*(1-x.hit)+(g<0?.1*x.hit:0),0,g*.1*sp)}},
  late(x,B){const s=ease(this.e2||0),q=.72+.62*s+.06*s*S(x.t*23);for(const n of ['spL','spR'])B[n].scale.set(.9+.2*s,q,.9+.2*s);for(const n of ['sqL','sqR'])B[n].scale.set(.75+.5*s,.95+.1*s,.95+.1*s);
    /* the eye: shut it is only a dark glass */this.em=.15+(2.2+2.6*s)*ease(this.e1||0)*(1+.12*S(x.t*31)*s)}}},
// Level 7. A dead tree. Look at the others, and then look at it again
treant(h){return{
  // 1 something in it turns to you, 2 its arms come loose, 3 one of them goes across the walkway. x.up / x.hit: the sweep
  pose(x,R){const t=x.t,to=(k,v,s)=>ease(this[k]=clamp((this[k]||0)+(v?1:-1)*x.dt/s,0,1)),c=x.code,wk=this.wk=to('q1',c>0,1.6),ls=this.ls=to('q2',c>=2,.6),st=1-to('q0',c>0,.35),up=x.up,hit=x.hit,P=R.P[0],wi=S(t*.55)+.4*S(t*1.27+1);
    P.copy(R.p0[0]);P.y+=-.1*up;P.z+=.1*up+.1*hit;
    // wind, until it stops all at once
    this.set('hips',0,.1*wk*x.y,.006*wi*st);this.set('spine',.02*wi*st+.1*ls-.12*up+.22*hit,.16*wk*x.y-.3*up+.42*hit,.01*wi*st);this.set('chest',.012*wi*st+.12*ls-.16*up+.25*hit,.2*wk*x.y-.42*up+.62*hit,.016*wi*st+.1*up-.1*hit);
    const hd=c?ease(x.ct+(c>1?9:0),.25,1.5):0;this.set('neck',.1*ls-.1*up,x.y*.5*hd*wk-.1*up,.02*S(t*.6-.5)*st);this.set('head',.16*wk-x.p*.3*hd+.1*ls,x.y*.6*hd*wk,.03*S(t*.62-.9)*st+.22*hd*(1-.5*ls)+.02*S(t*13)*ls);
    for(const [n,g] of [['b1',0],['b2',1.7]])this.set(n,.05*S(t*.7+g)*st+.03*S(t*9+g)*ls-.25*hit+.15*up,0,.06*S(t*.83+g*2)*st+.12*ls);
    [['c',1.1,0,0],['d',0,-1.0,.5],['e',-.3,-1.0,1.1],['f',.2,1.2,1.6]].forEach(([n,a1,b1,o],i)=>{/* rolled up against its chest, and then they are not */const cu=1-ls,w1=S(t*2.6+i*1.4),w2=S(t*3.3+i*2.1);this.set(n+'0',.35*a1*cu+.3*w1*ls-.35*ls,.45*b1*cu+.3*w2*ls,.03*S(t*.7+i)*st);this.set(n+'1',.9*a1*cu+.5*w2*ls-.3*ls,.9*b1*cu+.45*w1*ls,0)})},
  free(x){const t=x.t,ls=this.ls||0,wi=.03*S(t*.55)*(1-(this.q0||0)),up=x.up,hit=x.hit;for(const [n,g] of [['L',1],['R',-1]]){this.point('a'+n,'b'+n,[g*(.5+.1*ls),-1+.25*ls,.05+.35*ls+wi],[g*(.22+.15*ls),-1+.35*ls,.15+.5*ls+wi],1);
      if(g<0){if(up>.01)this.point('aR','bR',[-1,.12,-.35],[-.85,.2,-.75],up);if(hit>.01){/* level, all the way round */const u=x.a<9?into(x.a,.36,.5)*.45+out(x.a,.5,.72)*.55:1,q=lerp(-1.9,1.1,u);this.point('aR','bR',[S(q),-.1,C(q)],[S(q+.25),-.1,C(q+.25)],hit)}}else if(up+hit>.01)this.point('aL','bL',[.9,-.55,.35],[.5,-.3,1],Math.min(1,up+hit)*.8);
      this.set('h'+n,-.2*ls-(g<0?.35*up-.3*hit:0),0,0)}},
  late(x,B){this.em=.12+6.5*(this.wk||0)*(1+.18*S(x.t*5.2)+.25*(this.ls||0)*S(x.t*17))}}},
// Level 10. Antlers, far out over the wheat
stag(h){return{
  legs:[{b:['uL','vL','wL'],arm:1,home:[.25,.72],off:.25,claw:1,knee:-1,pole:[.15,.1,-1],yaw:0},{b:['uR','vR','wR'],arm:1,home:[-.25,.76],off:.75,claw:1,knee:-1,pole:[-.15,.1,-1]},
    {b:['tL','kL','qL','oL'],knee:1,home:[.2,-1.3],off:0,pole:[.1,-.3,1],sole:.6,sw:.2,tilt:.3},{b:['tR','kR','qR','oR'],knee:1,home:[-.2,-1.26],off:.5,pole:[-.1,-.3,1],sole:.6,sw:.2,tilt:.3}],
  gait:x=>{const k=clamp((x.sp-2.4)/5.5,0,1),z=k*k*(3-2*k);return{stride:lerp(1.7,4.6,z),duty:lerp(.64,.27,z),reach:lerp(.4,.7,z),lift:lerp(.17,.42,z),sink:.5,min:.13,max:.5,roll:.5,off:[lerp(.25,.5,z),lerp(.75,.62,z),0,lerp(.5,.1,z)]}},
  // 1 low through the wheat, 2 stares, 3 head down and scrapes, 4 at full gallop, 5 skids, 6 has run into something
  pose(x,R){const t=x.t,to=(k,v,s)=>ease(this[k]=clamp((this[k]||0)+(v?1:-1)*x.dt/s,0,1)),c=x.code,low=to('n1',c===1,.6),sta=to('n2',c===2,.18),paw=this.paw=to('n3',c===3,.45),run=to('n4',c===4,.25),sk=to('n5',c===5,.2),dz=to('n6',c===6,.25),k=clamp((x.sp-2.4)/5.5,0,1)*x.m,g=x.ph*2*PI,fl=C(g-.4),wk=x.m*(1-k),br=S(t*(c===3?4.6:1.3)),P=R.P[0];this.sk=sk;
    P.set(.2+.03*S(g)*wk,1.52+.01*br-.3*low-.1*paw-.26*sk-.2*dz+(.11*S(g-.3)-.05)*k+.014*C(2*g)*wk,-1.18-.16*paw-.3*sk);
    this.set('hips',.03+.16*fl*k-.2*sk+.1*paw+.05*low,-.137-.04*S(g)*wk,.03*S(g)*wk);this.set('spine',.01*br-.2*fl*k+.06*paw,.04*S(g+1)*wk,0);this.set('chest',.01*br-.16*fl*k+.12*paw+.12*low-.12*sk,.04*S(g+1.5)*wk,.04*dz*S(t*5));
    const nd=.05*S(g*2+.5)*wk;this.set('neck',.16*low-.2*sta+.5*paw+.42*run+.12*fl*k-.25*sk+.45*dz+nd,-.14+x.y*.3*(1-run),.1*dz*S(t*3.1));this.set('neck2',.04*low-.18*sta+.4*paw+.3*run-.2*sk+.2*dz,-.16+x.y*.3*(1-run),0);
    // the skull: level while it stalks, straight at you when it stares, horns first when it comes
    this.set('head',-.3*low-.12*sta+.4*paw+.36*run+.3*sk*-1+.05*S(t*.7)*(1-sta)-x.p*.4*sta,-.3+x.y*.42*(1-run)+.06*jolt(t,1,4,.25)*(1-sta),.16*pose(t,2,7)*(1-run)*(1-sta)*(1-paw)+.3*dz*S(t*6.3)-.62*paw-.5*run);this.set('tail',.1*S(t*1.3)-.4*run,.3*S(t*1.1),0)},
  // twice, with the same foot
  free(x){if(x.code===3){const u=(x.ct-.25)/.56,i=Math.floor(u),v=u-i;if(i>=0&&i<2){const l=this.legs[0];l.want=1;const z=v<.35?lerp(.72,1.12,ease(v,0,.35)):lerp(1.12,.3,ease(v,.35,.85)),y=v<.35?.3*S(PI*v/.35)+.02:.02;l.ft.set(.25,y,z);l.fp=[.2,-.1,-1]}}
    if(this.sk>.01)for(const i of [0,1]){const l=this.legs[i];l.want=.01}},
  home(l,o,x){if(l.arm)o.z+=.45*(this.sk||0);else o.z+=.5*(this.sk||0)}}},
// Level 7. Fifteen metres of patience
thing7(h){const N=Array.from({length:9},(_,i)=>'seg'+i);return{
  pose(x,R){/* 1 the light goes out, and nothing moves any more */const cm=this.cm=clamp((this.cm||0)+(x.code===1?1:-1)*x.dt/.45,0,1);const t=x.t,w=(1-x.al*.8)*(1-.9*cm),k=clamp(x.sp/6,0,1),P=R.P[0],ph=(this.w7=(this.w7||0)+(.16+.42*x.sp/4)*x.dt)*2*PI,A=.05+.075*x.m+.04*k,Y=this.follow(N,1.7,.42);
    P.set(0,.18*S(t*.5)*w-3.4*x.up+1.0*x.hit,-1.2*x.up+2.2*x.hit);
    // one wave from head to tail, wider the further back it gets
    N.forEach((n,i)=>{const q=A*(.35+.24*i);if(!i)return this.set(n,.05*S(t*.5+1)*w+.3*x.up-.62*x.hit,-.5*q*S(ph+.9),-.06*x.turn*x.m);this.set(n,.022*S(t*.45-i*.6)*w+(i<4?-.07*x.up+.15*x.hit:-.04*x.hit),q*S(ph-i*.72)+Y[i],.02*S(t*.3-i))});
    const look=x.al>0?ease(x.n,.12,.3):1;this.set('head',-x.p*.3-.12*x.al+.15*x.up-.2*x.hit,x.y*.5*look+.4*A*S(ph+.4),.05*S(t*.4)*w);
    const bite=x.a<9?ease(x.a,.22,WIND-.02)*(1-into(x.a,WIND+.03,WIND+.13))+.5*ease(x.a,WIND+.3,WIND+.45)*(1-ease(x.a,.95,SWING)):0;this.set('jaw',x.a<9?-.12+.95*bite:.1+.13*S(t*.62)*(1-x.h)+.14*x.h+.22*x.al,0,0);
    for(const [n,g] of [['finL',1],['finR',-1]])this.set(n,.18*S(t*.9+g)*w+.2*k,g*.25*k+.5*g*x.up,g*(.22*S(t*1.05)*w+.25*S(ph)*x.m-.45*x.hit));
    const lv=S(t*1.3),fl=x.al*.25*S(t*41);this.set('lu0',.08*S(t*.8)-.25*k*x.m+.6*x.up-.4*x.hit,.12*S(t*.66),.14*lv);this.set('lu1',.1*S(t*.8-.7)-.15*x.m,.1*S(t*.66-.6),.12*S(t*1.3-.6));this.set('lu2',.14*S(t*.8-1.4)+fl,0,.2*S(t*1.3-1.2)+fl);this.set('lu3',.2*S(t*.8-2),0,.25*S(t*1.3-1.8));
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)this.set('g'+i+j,(j?.28:.5)*k*x.m+(.1+.06*j)*S(t*.9-i*1.3-j*.8)*w+(j?-.15:-.5)*x.hit+.3*x.up,0,(.05+.05*j)*S(t*.7-i*.9-j*.7)*w+(i-1.5)*.16*(x.al+x.hit))},
  late(x,B){const f=x.al>0?(S(x.t*47)*S(x.t*29)>-.1?1.35:.12):x.up>.05?1-.9*x.up:1+.08*S(x.t*3.1);B.lu3.scale.setScalar(Math.max(.02,f*(1-Math.max(this.cm||0,x.code===2?1:0))))}}},
// Level 8. Eight legs, four and four
aranea(h){const A=(n,g,home,off,o={})=>({b:['t'+n,'k'+n],home,off,pole:[g,1.25,0],...o});return{
  legs:[A('LA',1,[.74,.86],0),A('LB',1,[1,.3],.5),A('LC',1,[.9,-.48],0),A('LD',1,[.44,.66],.5,{light:1}),A('RA',-1,[-.72,.84],.5),A('RB',-1,[-.88,.24],0),{b:['tRC','kRC','mRC'],home:[-.98,-.46],off:.5,pole:[-1,1.25,0],claw:1,heel:0},A('RD',-1,[-.38,.68],0,{light:1})],
  gait:x=>{const k=clamp(x.sp/4.5,0,1);return{stride:lerp(.85,1.9,k),duty:lerp(.62,.5,k),reach:lerp(.24,.4,k),lift:lerp(.16,.26,k),sink:.35,min:.09,max:.3}},
  flip:x=>x.code===3?ease(x.ct,.05,.45):x.code===4?1-ease(x.ct,.15,.85):0,
  air(l,x){const z=.16*S(x.t*7+l.i*1.9);l.ft.set(l.home.x*(.92+z*.3),.42+z*.4+(l.i%4===0?.35:0),l.home.z*(.95+z*.2));return true},
  home(l,o,x){const f=1-.44*ease(this.fo||0);o.x*=f;o.z=.1+(o.z-.1)*f},
  pose(x,R){const t=x.t,w=1-x.al,p=x.ph*4*PI,P=R.P[0],wk=x.m;
    // 1 sits folded up, 2 a single leg twitches, 3 along the ceiling, 4 down on its thread
    this.fo=clamp((this.fo||0)+(x.code===1||x.code===2&&x.ct<.4?1:-1)*x.dt/(x.code===1?1.1:.16),0,1);const fo=ease(this.fo);
    P.set(.03+.02*S(t*.7)*w,.98-.44*fo+.022*S(t*1.35)*w+.022*C(p)*wk-.06*x.h*(1-x.up)+.24*x.up-.06*x.hit,.2-.34*x.up+.66*x.hit);
    this.set('body',.03*S(t*.9)*w-.1*x.al-.62*x.up+.16*x.hit,.05*S(p*.5)*wk+.05*jolt(t,2,6,.3)*w,.03*S(p*.5)*wk);this.set('abd',.04*S(t*1.35-.8)*w+.02*C(p-.8)*wk+.34*x.up-.3*x.hit+.12*x.al,.06*S(t*.5)*w-.05*S(p*.5-.7)*wk,0);this.set('abd2',.06*S(t*1.35-1.6)*w+.25*x.up-.3*x.hit+.1*x.al,.08*S(t*.5-.8)*w,0);
    this.set('head',-x.p*.4+.22*x.up-.2*x.hit,x.y*.55+.1*jolt(t,1,4.2,.25)*w*(1-x.h),.14*pose(t,3,5)*w*(1-x.h));
    const op=x.a<9?ease(x.a,.1,.4)*(1-into(x.a,WIND-.02,WIND+.09))+.8*ease(x.a,WIND+.25,WIND+.38)*(1-ease(x.a,.85,SWING)):0;this.set('jaw',-.62+.1*S(t*1.9)*w*.4+.28*x.h+.4*x.al*ease(x.n,.3,.5)+.95*op,0,0);
    this.set('tB',.12*S(t*.8)*w+.25*x.up-.4*x.hit,.1*S(t*.55)*w,.06*S(t*.7));this.set('kB',.1*S(t*.8-.7)*w-.5*x.hit,0,.05*S(t*.9));
    // one leg at a time feels the floor
    if(x.code===2&&x.ct<.4){const l=this.legs[1];l.tap=.24*Math.abs(S(x.ct*38))*(1-x.ct)}
    if(!this.mv&&x.al<=0&&!x.h&&!fo){const i=Math.floor(t/1.7),u=(t/1.7-i)/.3,l=this.legs[Math.floor(hash(i*3.3)*8)];if(u<1&&hash(i*7.7)>.3)l.tap=.13*Math.abs(S(u*2*PI))*(1-u*.4)}},
  free(x){const up=x.a<.5?x.up:0,lift=x.al*ease(x.n,.3,.45);this.legs.forEach((l,i)=>{if(i!==0&&i!==4)return;const g=i?-1:1;if(x.a<.47){l.want=1;l.ft.set(g*.5,1.95+.05*S(x.t*19+i),.75)}else if(x.a<.72){l.want=1;l.ft.set(g*.3,.12,1.55)}else if(lift>.02&&x.n<.82){l.want=1;l.ft.set(g*.52,1.35+.04*S(x.t*11+i),1.12)}l.fp=[g*.8,.4,-.2]})},
  late(x,B){const q=1+.035*S(x.t*1.35)*(1-x.al)+.07*x.up;B.abd.scale.set(q,q,1)}}},
// Level 9. All four on the floor, nose down. When it has you, it does not take its eyes off you again
hound(h){return{
  legs:[{b:['aL','bL','hL'],arm:1,home:[.2,.82],off:.25,claw:1,knee:-1,pole:[.35,.1,-1],yaw:0,roll:.5},{b:['aR','bR','hR'],arm:1,home:[-.22,.8],off:.75,claw:1,knee:-1,pole:[-.35,.1,-1]},
    {b:['tL','kL','qL','oL'],knee:1,home:[.24,-.28],off:0,pole:[.2,-.3,1],yaw:-.12,sole:.5,sw:.2,tilt:.34,lh:.12},{b:['tR','kR','qR','oR'],knee:1,home:[-.26,-.28],off:.5,pole:[-.2,-.3,1],yaw:.45,sole:.5,sw:.2,tilt:.34,lh:.12}],
  gait:x=>{const k=clamp((x.sp-1.4)/3.2,0,1),z=k*k*(3-2*k);return{stride:lerp(1.15,2.9,z),duty:lerp(.64,.3,z),reach:lerp(.3,.42,z),lift:lerp(.12,.3,z),sink:.3,min:.12,max:.42,roll:.55,off:[lerp(.25,.46,z),lerp(.75,.56,z),0,lerp(.5,.1,z)]}},
  pose(x,R){const t=x.t,w=1-x.al,k=clamp((x.sp-1.4)/3.2,0,1)*x.m,wk=x.m*(1-k),g=x.ph*2*PI,fl=C(g-.5),br=S(t*(x.h?4.4:1.9)),P=R.P[0];
    // 1 nose along the ground, 2 lifts its head and looks for you, 3 howls, 4 creeps, 6 stands in the way
    const to=(k,v,s)=>ease(this[k]=clamp((this[k]||0)+(v?1:-1)*x.dt/s,0,1)),tr=to('k1',x.code===1,.4),hl=to('k3',x.code===3&&x.ct>.25&&x.ct<1.75,.35),cr=to('k4',x.code===4,.35),bl=to('k6',x.code===6,.35),lk=to('k2',x.code===2,.3);this.hl=hl;const sn=(1-x.h)*(1-x.m*.5)*w*(1-lk),nose=Math.max(sn*(.5+.5*S(t*.31)),tr*(.95+.1*S(t*2.3)));
    P.set(-.05+.02*S(g)*wk,.99+.012*br*w+.012*C(g*2)*wk+(.06*S(g-.3)-.03)*k-.06*x.h*(1-k)-.06*x.al-.26*x.up+.16*x.hit-.24*cr*(1-x.up)-.12*bl-.1*hl,-.6-.14*hl-.3*x.up+.95*x.hit);
    this.set('hips',.17-.34*hl+.1*cr+.06*x.h*(1-k)+.14*x.al+.16*x.up-.42*x.hit+.16*fl*k,-.05*S(g)*wk,.05*S(g)*wk);this.set('spine',.02*br*w-.12*hl-.24*fl*k-.16*x.up+.2*x.hit,.05*S(g+1)*wk,0);this.set('chest',.02*br*w+.05-.2*fl*k-.06*x.up+.12*x.hit,.05*S(g+1.6)*wk+x.y*.1,-.03*S(g)*wk);
    this.set('neck',-.1-.5*hl+.12*cr+.14*bl-.16*lk+.24*nose-.1*x.h+.12*fl*k-.14*x.up-.1*x.hit-.1*x.al,x.y*.22+.14*S(t*.43)*sn+.3*S(t*.7)*lk+.16*S(t*1.9)*tr,0);this.set('neck2',-.5*hl+.3*nose-.08*x.h+.12*fl*k-.1*x.al-.1*x.up-.08*x.hit,x.y*.24+.16*S(t*.43-.4)*sn,0);
    this.set('head',.1-.45*hl-.1*cr+.22*nose+.05*S(t*17)*nose*(S(t*.9)>.1?1:0)+.06*fl*k-x.p*.5-.12*x.h-.18*x.hit,.5+x.y*.5+.32*jolt(t,1,3.7,.22)*sn,.1+.3*jolt(t,2,4.9,.26)*sn+.1*pose(t,3,6)*sn);
    const op=x.a<9?ease(x.a,.15,.45)*(1-into(x.a,WIND+.03,WIND+.13))+.5*ease(x.a,WIND+.3,WIND+.42)*(1-ease(x.a,.9,SWING)):0;this.set('jaw',-.34+.62*hl*(1+.04*S(t*31))+.16*bl*(1+.3*S(t*27))+.05*br*w+.22*x.h+.12*k*S(g*2)+.85*op+.1*Math.abs(S(t*23))*x.al,0,0);this.set('tail',.1*S(t*1.1)*w-.3*x.h,.3*S(t*.9)*w,0)},
  free(x){if(x.a>=.47&&x.a<.74)this.legs.forEach((l,i)=>{const g=i%2?-1:1;l.want=1;if(i>1)return l.ft.set(g*.24,.24,-.3);l.ft.set(g*.2,1.0,1.95);l.fp=[g*.5,-.3,-1]})},
  after(x){for(const [l,n,g] of [[0,'fL',1],[1,'fR',-1]]){const L=this.legs[l];this.set(n,.5*clamp(L.lift/.12,0,1)*(L.free>.3?0:1)-.4*L.free,0,0)}}}},
// Level 10. Mostly you only see where it has been
worm(h){const N=Array.from({length:10},(_,i)=>'seg'+i);return{
  pose(x,R){const t=x.t,w=1-x.al*.8,Y=this.follow(N,.55,.35),up=clamp(this.out??1,0,1),P=R.P[0],rise=x.up,hit=x.hit;P.copy(R.p0[0]);P.y+=.25*rise-.5*hit;
    // out of the ground it bends its front end over; curls back before it strikes, and comes down with all of it
    const lean=up*(.55+.12*S(t*.8)*w+.5*x.al+.35*x.h)*(1-rise)*(1-hit)-.75*rise+1.9*hit,sx=.13*S(t*.62)*up*w;
    this.set('seg0',lean-x.p*.4*up,x.y*.6*up,sx);const s=[0,.34,.28,.2,.12,.06];for(let i=1;i<10;i++)this.set('seg'+i,-(s[i]||0)*lean+(.05+.03*up)*S(t*1.7-i*.85)*w*(x.m?1:.8),Y[i]*(1-up)+(.05+.05*x.m)*S(t*1.15-i*.7)*w,i<5?-sx*.25+.05*S(t*.62-i*.5)*up*w:0);
    const op=.1+.07*S(t*1.3)*w+.35*x.h*up+.45*x.al*ease(x.n,.3,.6)+.95*rise+.25*hit;for(let k=0;k<6;k++){const i=R.I['p'+k],th=k*PI/3;if(i!=null)R.L[i].setFromAxisAngle(a.set(-S(th),C(th),0),clamp(op+.06*S(t*3+k*1.9)*x.h,0,1.15))}},
  late(x,B){let o=1;for(let i=0;i<10;i++){const v=1+(.055+.03*x.h)*S(x.t*(x.h?4.2:2.1)-i*.95)+(i<2?.1*x.up:0),b=B['seg'+i];b.scale.set(v/o,v/o,1);o=v}}}},
};
export const beastly=n=>!!KINDS[n];
