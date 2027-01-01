// Loose things you can pick up and throw: cans and bottles that make a noise where they land, and flares that set webs on fire.
// Where they lie follows from the seed. Whoever throws one says how; from there every machine works out the same flight by itself.
import * as THREE from '../vendor/three.module.js';import {Builder} from './builder.js';import {RNG,clamp} from './util.js';import {FAR} from './nav.js';
const V=THREE.Vector3,Q=THREE.Quaternion,t0=new V(),t1=new V(),q0=new Q();
const build=f=>{const b=new Builder({n:0,p:{},m:[],f:[0,0]},RNG(5),1);b.air=1;b.gy=()=>0;f(b);const g=b.finish();g.traverse(o=>{o.matrixAutoUpdate=true});return g};
const MAKE={
  can:b=>{b.at(0,0,0);b.lathe('steel',[[0,-.055],[.03,-.055],[.033,-.048],[.033,.046],[.027,.055],[0,.053]],{seg:12,nc:1,c:0xb04030});},
  bottle:b=>{b.at(0,0,0);b.lathe('plastic',[[0,-.11],[.034,-.11],[.036,-.1],[.036,.02],[.014,.07],[.013,.115],[0,.115]],{seg:12,nc:1,c:0x5a8a50})},
  flare:b=>{b.at(0,0,0);b.lathe('plastic',[[0,-.11],[.016,-.11],[.016,.08],[.012,.09],[0,.09]],{seg:10,nc:1,c:0xc02818})}};
export class Junk{
  constructor(lv,o){Object.assign(this,o);this.lv=lv;this.L=[];this.g=new THREE.Group();this.held=[null,null];this.mem=[{p:new V(),v:new V()},{p:new V(),v:new V()}];const n=lv.n,r=RNG((Math.imul(lv.seed^0x3a71,2654435761)^n)>>>0),N=lv.nav,A=lv.placer?.all;if(n<1||n>10||!A)return;
    const kinds=[];for(let i=0;i<(n===3?30:12);i++)kinds.push(r()<.6?'can':'bottle');if(n===8)for(let i=0;i<14;i++)kinds.push('flare');
    for(const k of kinds)for(let t=0;t<30;t++){const c=A[r()*A.length|0];if(N.c[c]<.4||lv.flow&&lv.flow[c]===FAR)continue;N.pos(c,t0);if(lv.world.waterY!=null&&t0.y<lv.world.waterY+.05)continue;const a=r()*6.283,d=Math.max(0,N.c[c]-.35),x=t0.x+Math.sin(a)*d,z=t0.z+Math.cos(a)*d,y=lv.world.floorY(x,t0.y+.5,z,1);if(y==null||this.L.some(j=>Math.hypot(j.home.x-x,j.home.z-z)<4))continue;
      const R=k==='can'?.034:k==='bottle'?.037:.018,j={i:this.L.length,k,R,home:new V(x,y+R,z),p:new V(x,y+R,z),v:new V(),q:new Q().setFromEuler(new THREE.Euler(Math.PI/2,0,r()*6.283,'YXZ')),w:new V(),on:0,who:-1,fly:0,hits:0,gone:0,fuel:k==='flare'?55:0};j.m=build(MAKE[k]);j.m.position.copy(j.p);j.m.quaternion.copy(j.q);this.g.add(j.m);this.L.push(j);break}
    o.scene.add(this.g)}
  dispose(){this.g.removeFromParent()}
  // ---- hands. True while this hand is busy with something of ours
  hand(i,p,q,grip,down,dt){const M=this.mem[i];t0.subVectors(p,M.p).divideScalar(Math.max(dt,.004));if(t0.length()<30)M.v.lerp(t0,1-Math.exp(-dt*26));M.p.copy(p);const h=this.held[i];
    if(h){if(grip){h.p.set(0,-.02,-.06).applyQuaternion(q).add(p);h.q.copy(q).multiply(q0.setFromAxisAngle(t1.set(1,0,0),-.35));return true}this.held[i]=null;this.throw_(h,M.v.clone().multiplyScalar(1.35));return true}
    if(!down)return false;const b=this.near(p,.17);if(!b)return false;this.held[i]=b;this.take(b,this.me());this.buzz(i);return true}
  near(p,r){let b=null,d=r;for(const j of this.L){if(j.gone>0||j.who>=0||j.fly)continue;const l=j.p.distanceTo(p);if(l<d){d=l;b=j}}return b}
  // on a flat screen: look at it and click, click again to throw it
  click(head,fwd,hit){const h=this.held[1];if(h){t1.set(fwd.z,0,-fwd.x).normalize();h.p.copy(head).addScaledVector(fwd,.42).addScaledVector(t1,-.2).setY(head.y+fwd.y*.42-.2);if(hit){this.held[1]=null;this.throw_(h,fwd.clone().multiplyScalar(9).add(t0.set(0,2,0)))}return false}
    for(const j of this.L){if(j.gone>0||j.who>=0||j.fly)continue;t0.subVectors(j.p,head);const l=t0.length();if(l>2.3)continue;const a=t0.dot(fwd);if(a<0||l*l-a*a>.02)continue;if(hit){this.held[1]=j;this.take(j,this.me())}return true}return false}
  take(j,who,tell=true){j.who=who;j.fly=0;if(j.k==='flare'&&!j.on){j.on=1;this.snd.play('fire',{pos:j.p.clone(),vol:.5})}else this.snd.play('ui',{vol:.2,rate:1.5});if(tell)this.send({k:'jg',i:j.i})}
  throw_(j,v,tell=true){if(v.length()>13)v.setLength(13);j.who=-1;j.v.copy(v);j.w.set(v.z*2.2,1.5,-v.x*2.2);j.fly=1;j.hits=0;j.t=0;if(tell)this.send({k:'jt',i:j.i,p:j.p.toArray().map(x=>+x.toFixed(3)),v:v.toArray().map(x=>+x.toFixed(3))})}
  drop(){for(const i of [0,1])if(this.held[i]){const h=this.held[i];this.held[i]=null;this.throw_(h,new V())}}
  // from somebody else. at: where that player is
  event(d,slot,at){const j=this.L[d.i|0];if(!j)return;if(d.k==='jg'){if(j.who<0&&!(at&&at.distanceTo(j.p)>3.5))this.take(j,slot,false);return}const ok=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);if(!ok(d.p)||!ok(d.v)||j.who!==slot&&j.who>=0)return;t0.fromArray(d.p);if(at&&at.distanceTo(t0)>3)return;j.p.copy(t0);this.throw_(j,new V(...d.v),false)}
  left(slot){for(const j of this.L)if(j.who===slot)this.throw_(j,new V(),false)}
  // ---- hand(slot): where somebody else's nearest hand is
  update(dt,hand){const w=this.lv.world;for(const j of this.L){if(j.gone>0){if((j.gone-=dt)<=0){j.p.copy(j.home);j.fuel=55;j.on=0;j.m.visible=true}else continue}
      if(j.who>=0&&j!==this.held[0]&&j!==this.held[1]){const h=hand(j.who,j.p);if(h)j.p.lerp(h,Math.min(1,dt*18))}
      if(j.fly){j.t+=dt;let T=Math.min(dt,.05);while(T>0){const s=Math.min(T,.008);T-=s;j.v.y-=this.lv.g*1*s;t0.copy(j.v).multiplyScalar(s);const l=t0.length();if(l>1e-5){const c=w.cast(j.p.x,j.p.y,j.p.z,t0.x/l,t0.y/l,t0.z/l,l+j.R,j.R*.5);if(c>=0&&c<l+j.R*.6){const H=w.hit,vn=j.v.x*H.nx+j.v.y*H.ny+j.v.z*H.nz;if(vn<0){const hard=-vn;this.bang(j,hard,H.s);if(j.gone>0)break;j.v.x-=1.42*vn*H.nx;j.v.y-=1.42*vn*H.ny;j.v.z-=1.42*vn*H.nz;j.v.multiplyScalar(.74);j.w.multiplyScalar(.6)}}else j.p.add(t0)}
            const h=w.closest(j.p.x,j.p.y,j.p.z);if(h.d<j.R){j.p.x+=h.nx*(j.R-h.d);j.p.y+=h.ny*(j.R-h.d);j.p.z+=h.nz*(j.R-h.d)}if(w.waterY!=null&&j.p.y<w.waterY&&j.v.y<0){if(!j.wet){j.wet=1;this.bang(j,3,4)}j.v.multiplyScalar(.97);j.v.y+=this.lv.g*.8*s}else j.wet=0}
          const a=j.w.length();if(a>.01)j.q.premultiply(q0.setFromAxisAngle(t1.copy(j.w).divideScalar(a),a*dt));if(j.v.length()<.28&&j.t>.4||j.t>7){j.fly=0;j.v.set(0,0,0);if(!(j.p.y>-60)){j.p.copy(j.home)}}}
      if(j.on){j.fuel-=dt;if(j.fuel<0){j.on=0;j.gone=40;j.m.visible=false;for(const i of [0,1])if(this.held[i]===j)this.held[i]=null;j.who=-1;continue}}
      j.m.position.copy(j.p);j.m.quaternion.copy(j.q)}}
  bang(j,v,s){if(v<.5)return;j.hits++;const pos=j.p.clone();if(j.k==='bottle'&&v>3.2){this.snd.play('glass',{pos,vol:1.1,ref:5});this.noise(pos,1);j.gone=50;j.fly=0;j.m.visible=false;return}this.snd.play(j.k==='flare'?'hit_wood':'hit_metal',{pos,vol:clamp(v*.16,.1,1),rate:1.5+.3*Math.random(),ref:4});if(j.hits<4)this.noise(pos,clamp(v*.17,.1,1)*(j.k==='flare'?.5:1))}
  flames(){return this.L.filter(j=>j.on&&!(j.gone>0))}
}
