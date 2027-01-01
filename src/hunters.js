// What makes every creature of levels 2 to 10 hunt in its own way. Mixed into the Brain (src/ai.js), runs on the host only.
// m.pz is what its body is doing (a small number that goes to every player), m.lift how far above the floor it is.
import * as THREE from '../vendor/three.module.js';import {clamp,lerp} from './util.js';
const V=THREE.Vector3,d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),turn=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b)),t0=new V(),SIGHT_=45;
export const HUNT={
  // two that live on the same level never go for somebody at the same time
  mayAttack(m){for(const o of this.m)if(o!==m&&!o.dis&&(o.busy||o.wind>0||o.type==='mimic'&&o.rage>0))return false;return true},
  ceilAt(x,y,z){const w=this.lv.world,t=w.cast(x,y+.9,z,0,1,0,8,.25);return t<0?null:y+.9+t+.25},
  seenAt(x,y,z,P=this.all,cone=-1){for(const p of P){const dx=x-p.head.x,dy=y-p.head.y,dz=z-p.head.z,l=Math.hypot(dx,dy,dz)||1;if(l>60||(dx*p.dir.x+dy*p.dir.y+dz*p.dir.z)/l<cone)continue;if(this.lv.world.los(p.head,{x,y,z},.05))return p}return null},
  // ---- Level 2, Clump: clings to the ceiling where you have to come past, and lets go when you are underneath
  roost(m,c,lo,hi,T){return this.pick(c,lo,hi,(q,k)=>{const h=this.ceilAt(q.x,q.y,q.z);if(h==null||h-q.y<2.3||h-q.y>6.5||this.seenAt(q.x,h-.4,q.z))return null;const v=T?.v,a=v&&v.lengthSq()>.5?((q.x-c.x)*v.x+(q.z-c.z)*v.z)*.12:0;/* narrow places, where nobody can walk around it */return a+this.R()*2+2*(1-Math.min(1.4,this.lv.nav.c[k]))-(h-q.y)*.1},30)},
  // somewhere on the way they are likely to take next: a stretch of a real path, and its narrowest part
  ahead_(t){const N=this.lv.nav,T=this.track.get(t.id),v=T?.v,a=N.near(t.head.x,t.head.z,t.head.y-.7,8),A=this.lv.placer?.all;if(a<0||!A)return null;let B=null,bs=-1e9;for(let i=0;i<5;i++){const k=A[this.R()*A.length|0],W=N.path(a,k);if(!W||W.length<12)continue;for(let j=9;j<Math.min(W.length-2,34);j+=2){const q=N.pos(W[j],t0),h=this.ceilAt(q.x,q.y,q.z);if(h==null||h-q.y<2.3||h-q.y>6.5||this.seenAt(q.x,h-.4,q.z))continue;const l=d2(q,t.head)||1,f=v&&v.lengthSq()>.4?((q.x-t.head.x)*v.x+(q.z-t.head.z)*v.z)/l/Math.hypot(v.x,v.z):0,s=f*2.5-N.c[W[j]]*2-Math.abs(j-16)*.08+this.R();if(s>bs){bs=s;B=q.clone()}}}return B},
  b_drop(m,P,n,dn,dt){const g=(s,t=0)=>{m.sh=s;m.tt=t};m.sh??='start';m.tt??=0;m.lift??=0;m.hunt=0;if(!P.length&&['chase'].includes(m.sh))g('back',0);
    const up=()=>{if((m.cl=(m.cl||0)-dt)<0){m.cl=.12;m.ce=this.ceilAt(m.p.x,m.p.y,m.p.z)??m.ce??m.p.y+2.6}};
    if(m.sh==='start'){const q=this.roost(m,m.p,0,14);if(q){m.p.copy(q);up();m.ce=this.ceilAt(q.x,q.y,q.z);m.lift=m.ce-q.y;g('hang',8+this.R()*8)}else if((m.tt+=dt)>3)g('back',0);else this.wander(m,dt,[]);return}
    if(m.sh==='hang'){m.pz=1;m.cl=-1;up();m.lift=m.ce-m.p.y;m.sv=m.v=0;m.tt-=dt;
      if(n&&dn<13)this.face(m,n.head.x,n.head.z,dt,.5);
      for(const p of P){/* letting go and falling takes a second: it goes for where they will be */const T=this.track.get(p.id)?.v,x=p.head.x+(T?T.x*1.05:0),z=p.head.z+(T?T.z*1.05:0);if((Math.hypot(x-m.p.x,z-m.p.z)<.85||d2(p.head,m.p)<.8)&&p.head.y<m.ce+.2&&p.head.y>m.p.y-.3&&this.mayAttack(m)){m.tgt=p.id;m.busy=1;return g('let',.62)}}
      // nobody comes: it crawls along the ceiling to where somebody will
      if(n&&dn>17)m.tt-=dt*3;if(m.tt<0&&n){const q=this.ahead_(n)||this.roost(m,n.head,7,17,this.track.get(n.id));m.tt=4;if(q&&!this.seenAt(m.p.x,m.ce-.5,m.p.z)){m.cv=q;g('shift',18)}}return}
    if(m.sh==='shift'){m.pz=1;up();m.lift+=clamp(m.ce-m.p.y-m.lift,-3.5*dt,3.5*dt);m.tt-=dt;const p=P.find(p=>d2(p.head,m.p)<1.2&&Math.abs(p.head.y-1.2-m.p.y)<1.6);if(p&&this.mayAttack(m)){m.tgt=p.id;m.busy=1;return g('let',.62)}if(this.steer(m,m.cv,dn>14?3.4:1.7,dt,1.5,.5)||m.tt<0||m.fail>1){m.fail=0;m.way=null;g("hang",8+this.R()*7)}return}
    if(m.sh==='let'){m.pz=2;m.hunt=1;m.v=m.sv=0;if((m.tt-=dt)<0){m.vy=0;g('fall')}return}
    if(m.sh==='fall'){m.pz=3;m.hunt=1;m.vy+=17*dt;m.lift-=m.vy*dt;if(m.lift<=0){m.lift=0;const p=P.filter(p=>d2(p.head,m.p)<1.3&&Math.abs(p.head.y-1.1-m.p.y)<1.5).sort((a,b)=>d2(a.head,m.p)-d2(b.head,m.p))[0];if(p)m.hitNow=p.id;g('land',.42)}return}
    if(m.sh==='land'){m.pz=4;m.hunt=1;m.v=m.sv=0;if((m.tt-=dt)<0){const t=P.find(p=>p.id===m.tgt)||n;if(t){m.tgt=t.id;m.mem=12;m.sight=1.1;(m.ls??=new V()).copy(t.head);m.st='chase'}m.cool=Math.max(m.cool,.25);g('chase',15*this.rule.search)}return}
    if(m.sh==='chase'){m.pz=0;m.tt-=dt;this.b_hunt(m,P,n,dn,dt);if(m.st==='patrol'||m.st==='look'||m.tt<0&&(dn>5||m.tt<-8))g('back',0);return}
    if(m.sh==='back'){m.pz=0;m.busy=0;m.mem=0;m.hunt=0;if(!m.rv){m.rv=this.roost(m,m.p,1,13)||this.pick(m.p,1,12,q=>{const h=this.ceilAt(q.x,q.y,q.z);return h&&h-q.y>2.3&&h-q.y<6.5?-d2(q,m.p)*.2:null},20);m.tt=9;if(!m.rv)return this.wander(m,dt,[])}m.tt-=dt;if(this.steer(m,m.rv,m.sp[0]*2.2,dt,1.5,.45)||m.tt<0||m.fail>1){m.fail=0;m.rv=null;m.ce=this.ceilAt(m.p.x,m.p.y,m.p.z);if(m.ce==null||m.ce-m.p.y<2.2)return;g('climb',1.15)}return}
    if(m.sh==='climb'){m.pz=5;m.v=m.sv=0;m.tt-=dt;const u=clamp((1.15-m.tt-.38)/.5,0,1);m.lift=(m.ce-m.p.y)*u*u*(3-2*u);if(m.tt<0){m.lift=m.ce-m.p.y;g('hang',20+this.R()*25)}return}},
  // ---- Level 3, Wretch: next to blind. It limps about until something makes a noise, and then it is there
  // 1 heard something: dead still, head round. 2 sniffs the air where the noise was. 3 two swipes at nothing
  b_listen(m,P,n,dn,dt){const g=(s,t=0)=>{m.sh=s;m.tt=t};m.sh??='limp';m.tt??=0;m.hunt=0;m.pz=0;m.may??=p=>p.vel>.55||p.talk>.2||m.sh==='sniff'&&d2(p.head,m.p)<1.15;
    // somebody who moves right beside it is heard as well, however softly
    if(n&&dn<2.2&&n.vel>.7)this.hear(n.head,.5);
    const q=this.loud(m,m.opt.keen||1.3),fresh=q&&q!==m.hq&&(!m.last2||q.p.distanceTo(m.last2)>1.2||m.sh==='limp'||m.sh==='sniff');
    /* for a few seconds after a miss its ears ring: then only something loud gets through */m.ears=(m.ears||0)-dt;if(q&&fresh&&m.sh!=='freeze'&&!(m.ears>0&&q.l<.55)){m.hq=q;const again=m.sh==='run';(m.last2??=new V()).copy(q.p);const t=P.slice().sort((a,b)=>a.head.distanceTo(q.p)-b.head.distanceTo(q.p))[0];m.tgt=t&&t.head.distanceTo(q.p)<3?t.id:null;if(!again)g('freeze',.62)}
    if(m.sh==='freeze'){m.pz=1;m.hunt=1;this.still(m,dt);if((m.tt-=dt)<.35)this.face(m,m.last2.x,m.last2.z,dt,5);if(m.tt<0){if(!this.mayAttack(m)){m.tt=.3;return}m.busy=1;g('run',9)}return}
    if(m.sh==='run'){m.hunt=1;this.lastHunt=this.time;m.tt-=dt;const t=P.find(p=>p.id===m.tgt);if(t&&d2(t.head,m.p)<1.7&&(t.vel>.5||t.talk>.2))m.last2.copy(t.head);if(this.steer(m,m.last2,m.sp[1]*this.ks*(m.sv<1?1:1.08),dt,.25,.5)||m.tt<0||m.fail>1){m.fail=0;m.way=null;g('sniff',2.3)}return}
    if(m.sh==='sniff'){m.pz=2;m.hunt=1;m.busy=0;this.still(m,dt);m.tt-=dt;m.yaw+=Math.sin(this.time*2.1+m.i)*dt*.9;if(m.tt<0){m.act=1.2;m.cool=Math.max(m.cool,1);/* the two blows find whoever is standing there */const t=P.find(p=>d2(p.head,m.p)<1.5&&Math.abs(p.head.y-1.2-m.p.y)<1.3);if(t){this.face(m,t.head.x,t.head.z,1,9)}m.v1=t?t.id:null;g('swipe',1.3)}return}
    if(m.sh==='swipe'){m.pz=3;m.hunt=1;this.still(m,dt);const a=m.tt;m.tt-=dt;for(const at of [.8,.48])if(a>at&&m.tt<=at){const t=P.find(p=>this.gap(m,p)<this.reach(m)&&this.facing(m,p)&&this.clear(m,p));if(t&&m.hitNow==null){m.hitNow=t.id;(m.last2??=new V()).copy(t.head)}}if(m.tt<0){if(m.wasHit){m.busy=1;g('sniff',.9)}else{m.last2=null;m.goal=null;m.ears=4.5;g('limp')}}return}
    m.busy=0;this.wander(m,dt,[])},
  // ---- Level 4, Duller: looks at you round a corner. Every time from a closer one. Stare back for three seconds and it comes
  // 1 peeking (m.pitch: which side its head comes out of, and how far), 2 pulling back, 3 on all fours and running
  // a corner: here it cannot be seen, half a step to the side its head can
  corner(m,t,far){const w=this.lv.world,h=t.head;return this.pick(h,Math.max(2.6,far-2.2),far+2.2,q=>{if(Math.abs(q.y+1.2-h.y)>2||this.seenAt(q.x,q.y+1.5,q.z)||this.seenAt(q.x,q.y+.7,q.z))return null;const a=Math.atan2(h.x-q.x,h.z-q.z),l=d2(q,h);let b=null,bs=-99;/* right behind the wall or the door frame, not somewhere further back */const wl=w.cast(q.x,q.y+1.5,q.z,Math.sin(a),0,Math.cos(a),1.5,.02),by=wl>=0&&wl<1.1?2.2:wl<0?-2:0;for(const s of [1,-1]){const sx=Math.cos(a)*s,sz=-Math.sin(a)*s;/* no arm or knee may stick out while it waits */if(w.los(h,{x:q.x+sx*.3,y:q.y+1.1,z:q.z+sz*.3},.03)||w.los(h,{x:q.x+sx*.2,y:q.y+1.9,z:q.z+sz*.2},.03))continue;for(const e of [.68,.84]){const x=q.x+sx*e,z=q.z+sz*e;if(!w.los({x:q.x,y:q.y+1.95,z:q.z},{x,y:q.y+1.95,z},.1)||!w.los(h,{x,y:q.y+1.95,z},.03))continue;const v=by-Math.abs(l-far)*.7+(e<.7?.4:0)+this.R()*.5;if(v>bs){bs=v;b=s}}}if(b==null)return null;q.s=b;/* how far to the side the edge of the wall is */const sx=Math.cos(a)*b,sz=-Math.sin(a)*b;let lo=.2,hi=.84;for(let i=0;i<5;i++){const e=(lo+hi)/2;if(w.los(h,{x:q.x+sx*e,y:q.y+1.9,z:q.z+sz*e},.03))hi=e;else lo=e}q.e=hi;return bs},46)},
  b_peek(m,P,n,dn,dt){const g=(s,t=0)=>{m.sh=s;m.tt=t};m.sh??='away';m.tt??=0;m.hunt=0;m.pz=0;m.may??=()=>m.sh==='rush';if(!P.length&&m.sh==='rush')g('away');
    const t=P.find(p=>p.id===m.tgt)||n;m.far??=13;if(m.sh!=='rush')m.busy=0;
    const head=()=>({x:m.p.x+Math.cos(m.yaw)*m.side_*.68,y:m.p.y+1.9,z:m.p.z-Math.sin(m.yaw)*m.side_*.68});
    if(m.sh==='away'){m.pitch=0;if(!t)return this.wander(m,dt,[]);if(!m.cv){if((m.tt-=dt)<0){m.tt=.8;const q=dn<40&&(this.corner(m,t,m.far)||this.corner(m,t,m.far+4)||this.corner(m,t,m.far*.65));if(q){m.cv=q;m.side_=q.s;m.edge=q.e;m.ct=14;m.rp=0}}if(!m.cv){/* unseen it comes closer as fast as it likes */if(dn>16&&!this.seenAt(m.p.x,m.p.y+1.4,m.p.z)){this.steer(m,t.head,4.4,dt,1.5,8);return}return this.still(m,dt)}}
      m.ct-=dt;/* it goes there by ways nobody is looking along, and quickly */const ok=this.steer(m,m.cv,this.seenAt(m.p.x,m.p.y+1.4,m.p.z)?2:dn>12?4.6:3.2,dt,1.4,.18,[{x:t.head.x,y:t.head.y-1.2,z:t.head.z,r:5,w:8}]);if(ok){m.cv=null;m.tgt=t.id;/* you have moved on since: then another corner */if(this.seenAt(m.p.x,m.p.y+1.4,m.p.z)||d2(t.head,m.p)>m.far+9)return g('away',.2);m.yaw=Math.atan2(t.head.x-m.p.x,t.head.z-m.p.z);m.pitch=m.side_;m.stare=0;m.bare=0;m.sl=clamp(m.edge-.52,0,.35);m.sl0=0;g('peek',5+this.R()*6)}else if(m.ct<0||m.fail>1||m.jam>1){m.fail=0;m.cv=null}return}
    if(m.sh==='peek'){m.pz=1;this.still(m,dt);m.pitch=m.side_;m.cv=null;/* leans out with a small step to the side */{const u=Math.min(m.sl-m.sl0,dt*.55);if(u>0){m.sl0+=u;this.slip(m,Math.cos(m.yaw)*m.side_*u,-Math.sin(m.yaw)*m.side_*u)}}if(!t)return g('back',.7);m.age=(m.age||0)+dt;const h=head(),d=d2(t.head,m.p);this.face(m,t.head.x,t.head.z,dt,1.2);let eye=null;if(m.tt<99)for(const p of P){const dx=h.x-p.head.x,dy=h.y-p.head.y,dz=h.z-p.head.z,l=Math.hypot(dx,dy,dz);if(l<30&&(dx*p.dir.x+dy*p.dir.y+dz*p.dir.z)/l>.93&&this.lv.world.los(p.head,h,.03))eye=p}
      if(eye){m.stare+=dt;m.bare=0;if(m.stare>3&&this.mayAttack(m)){m.tgt=eye.id;m.busy=1;m.pitch=0;(m.ls??=new V()).copy(eye.head);m.mem=9;m.sight=1.1;m.far=13;this.still(m,dt);m.cool=.3;return g('rush',9*this.rule.search)}}
      else if(m.stare>.15){/* you looked away in time */m.bare+=dt;if(m.bare>.55){m.far=Math.max(3.4,m.far*.68);return g('back',.6)}}
      // whoever stays where they are gets a visitor
      m.tt-=dt;if(m.tt<0){if(m.far<4.5&&d<6&&(m.stay=(m.stay||0)+1)>1&&this.mayAttack(m)){m.stay=0;m.busy=1;m.pitch=0;(m.ls??=new V()).copy(t.head);m.mem=9;m.sight=1.1;m.far=13;return g('rush',7)}m.far=Math.max(3.4,m.far*.74);return g('back',.6)}
      // you came round the corner
      if(d<1.9&&this.sees(m,t,4,-1)&&this.mayAttack(m)){m.busy=1;m.pitch=0;(m.ls??=new V()).copy(t.head);m.mem=8;m.sight=1.1;m.far=13;return g('rush',7)}
      if(d>m.far+12)return g('back',.5);return}
    if(m.sh==='back'){m.pz=2;this.still(m,dt);{const u=Math.min(m.sl0||0,dt*1.1);if(u>0){m.sl0-=u;this.slip(m,-Math.cos(m.yaw)*m.side_*u,Math.sin(m.yaw)*m.side_*u)}}if((m.tt-=dt)<0){m.pitch=0;g('away',.3+this.R()*(this.hard?1.5:3))}return}
    if(m.sh==='rush'){m.pz=3;m.hunt=1;m.tt-=dt;m.tgt??=t?.id;if(!t)return g('away');if(this.sees(m,t,SIGHT_,-1)){m.ls.copy(t.head);m.sight=1.1}else m.sight-=dt;this.lastHunt=this.time;const d=m.p.distanceTo(t.head),r=this.steer(m,m.sight>0?t.head:m.ls,(d<4.5&&m.sight>.9?6.6:5.6)*this.ks*(this.hard?1.12:1),dt,.3,.3);if(m.wasHit)m.tt=Math.max(m.tt,3);if(m.tt<0||m.sight<-3.5||r&&m.sight<0){m.busy=0;m.wasHit=0;m.far=13;m.way=null;g('away',4+this.R()*4)}}},
  // ---- Level 5, the Beast: walks after you. It never runs, and it never stops for long
  // 1 claws along the wall (m.pitch: which side), 2 leans its head round a corner first, 3 the scraping stops and the horns go down, 4 the swing
  b_stalk(m,P,n,dn,dt){const g=(s,t=0)=>{m.sh=s;m.tt=t};m.sh??='walk';m.tt??=0;m.hunt=0;m.pz=0;m.may??=()=>m.sh==='swing';const w=this.lv.world,N=this.lv.nav;
    const t=P.find(p=>p.id===m.tgt&&!(m.lostT>9))||n;if(!t){m.busy=0;return this.wander(m,dt,[])}if(m.tgt!==t.id){m.tgt=t.id;m.lostT=0;(m.ls??=new V()).copy(t.head)}m.ls??=t.head.clone();
    const see=this.sees(m,t,SIGHT_,-.2),d=m.p.distanceTo(t.head),hid=this.hidden(t);
    // it smells roughly where you are, every few seconds. Not if you sit still in a room or a cabinet: then it goes to where it last had you, and past it
    if(see){m.ls.copy(t.head);m.lostT=0;m.sm=4}else{m.lostT=(m.lostT||0)+dt;if((m.sm=(m.sm??0)-dt)<0){m.sm=7;if(!hid&&(t.vel>.4||t.lamp||d>14)){const q=this.pick(t.head,0,Math.min(6,1+d*.2),q=>this.R(),6);if(q){m.ls.copy(q);m.ls.y+=1.3}}}}
    if(m.sh==='swing'){m.pz=4;m.hunt=1;m.tt-=dt;this.lastHunt=this.time;if(m.wasHit)m.tt=Math.max(m.tt,1);if(m.tt<0){m.busy=0;m.wasHit=0;m.cool=Math.max(m.cool,1.8);return g('walk',2.2)}if(see&&d>1.5)this.steer(m,t.head,3.9*this.ks,dt,.25,.3);else{this.still(m,dt);this.face(m,t.head.x,t.head.z,dt,3)}return}
    if(m.sh==='hush'){m.pz=3;m.hunt=1;this.still(m,dt);this.face(m,t.head.x,t.head.z,dt,2.2);if((m.tt-=dt)<0){m.cool=-.01;return g('swing',1.5)}return}
    if(m.sh==='lean'){m.pz=2;this.still(m,dt);m.pitch=m.ls_;if((m.tt-=dt)<0){m.pitch=0;m.lc=5+this.R()*4;g('walk')}return}
    m.tt-=dt;const near=d<4.3&&see&&Math.abs(t.head.y-1.3-m.p.y)<1.2;if(near&&m.tt<0&&this.mayAttack(m)){m.busy=1;m.pitch=0;return g('hush',.95)}
    // round a corner its head comes first
    m.lc=(m.lc??3)-dt;if(m.lc<0&&m.way&&m.wi<m.way.length-1&&d<18&&!see){const a=m.way[m.wi],b=m.way[m.wi+1],l=d2(m.p,a),c=turn(Math.atan2(b.x-a.x,b.z-a.z),Math.atan2(a.x-m.p.x,a.z-m.p.z));if(l<.9&&Math.abs(c)>.8){m.ls_=Math.sign(c);return g('lean',1.7)}}
    // the wall beside it, if there is one: claws along the paper
    if((m.wt=(m.wt||0)-dt)<0){m.wt=.18;const s=m.pitch||1;let f=0;for(const k of [s,-s]){const c=w.cast(m.p.x,m.p.y+1.15,m.p.z,Math.cos(m.yaw)*k,0,-Math.sin(m.yaw)*k,1.25,.02);if(c>=0&&c>.2){f=k;break}}m.sd=f}
    const at=this.steer(m,m.ls,(d>26?2.3:d>13?1.9:1.55)*this.ks*(this.hard?1.18:1),dt,.9,1);if(m.v>.5&&m.sd&&d<30){m.pz=1;m.pitch=m.sd}
    if(at||m.fail>1){m.fail=0;if(!see&&m.lostT>1.5){/* stands there and listens, then tries the next place */this.still(m,dt);if((m.ll=(m.ll||0)+dt)>2.2){m.ll=0;const q=this.pick(m.p,4,12,q=>this.R()-d2(q,t.head)*.03,10);if(q){m.ls.copy(q);m.ls.y+=1.3;m.sm=5}}}}},
};
