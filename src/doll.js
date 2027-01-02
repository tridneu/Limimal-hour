// What is left of somebody who was caught. A body that falls the way a body falls, that can be taken by an arm and dragged, carried, thrown, and
// pulled apart by two hands that mean it. Only the dead can be taken apart: these bodies exist only once their owner has gone.
import * as THREE from '../vendor/three.module.js';import {clamp} from './util.js';import {loadModel,instance} from './monsters.js';
const V=THREE.Vector3,Q=THREE.Quaternion,a=new V(),b=new V(),c=new V(),d=new V(),q=new Q(),m4=new THREE.Matrix4(),FLIP=new Q(0,1,0,0);
// H hips, N base of the neck, L R shoulders, n neck of the head, T top of the head, F face, l r shoulders of the arms, E elbows, W wrists
const I={H:0,N:1,L:2,R:3,n:4,T:5,F:6,l:7,El:8,Wl:9,r:10,Er:11,Wr:12},RAD=[.15,.08,.085,.085,.07,.105,.09,.05,.05,.045,.05,.05,.045],PART=[0,0,0,0,1,1,1,2,2,2,3,3,3];
export const LIMB=['','head','left arm','right arm'];const JOINT=[null,[I.n,I.N],[I.l,I.L],[I.r,I.R]];
let parts=null;
// the suit cut into four: body, head and two arms. soft: as it was sewn. hard: nothing of one piece hangs on to another
function cut(h){if(parts)return parts;const g=h.geo,B=h.bones.map(x=>x[0]),kid=(i,n)=>{for(let k=i;k>=0;k=h.bones[k][1])if(B[k]===n)return true;return false},of=B.map((_,i)=>kid(i,'head')?1:kid(i,'armL')?2:kid(i,'armR')?3:0),S=g.attributes.skinIndex,W=g.attributes.skinWeight,n=S.count,pv=new Uint8Array(n);for(let i=0;i<n;i++){const s=[0,0,0,0];for(let k=0;k<4;k++)s[of[S.getComponent(i,k)]]+=W.getComponent(i,k);pv[i]=s.indexOf(Math.max(...s))}
  const A=g.index.array,L=[[],[],[],[]];for(let f=0;f<(h.nf?h.nf*3:A.length);f+=3){const [x,y,z]=[pv[A[f]],pv[A[f+1]],pv[A[f+2]]],p=x===y||x===z?x:y===z?y:x;L[p].push(A[f],A[f+1],A[f+2])}const root=[B.indexOf('chest'),B.indexOf('head'),B.indexOf('armL'),B.indexOf('armR')];
  const mk=(p,hard)=>{const o=new THREE.BufferGeometry();for(const k in g.attributes)o.setAttribute(k,g.attributes[k]);if(hard){const s=new Uint8Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<4;k++){const j=S.getComponent(i,k);s[i*4+k]=of[j]===p?j:root[p]}o.setAttribute('skinIndex',new THREE.BufferAttribute(s,4))}o.setIndex(new THREE.BufferAttribute(new A.constructor(L[p]),1));o.boundingSphere=g.boundingSphere;return o};
  return parts={of,root,soft:[0,1,2,3].map(p=>mk(p,0)),hard:[0,1,2,3].map(p=>mk(p,1))}}
const basis=(up,side,o)=>{a.copy(up).normalize();b.copy(side).addScaledVector(a,-side.dot(a)).normalize();c.crossVectors(b,a);return o.setFromRotationMatrix(m4.makeBasis(b,a,c))};
export class Doll{
  static async make(o){const h=await loadModel('avatar');return new Doll(h,o)}
  // o: {scene,world,color,name,head,hq,L,R,vel}
  constructor(h,o){Object.assign(this,o);this.h=h;const P=cut(h),p0=this.p0=h.bones.map(x=>new V(...x[2])),ix=n=>h.bones.findIndex(x=>x[0]===n),at=n=>p0[ix(n)];this.of=P.of;this.cut=P;this.fore=h.bones.map((_,i)=>{for(let k=i;k>=0;k=h.bones[k][1]){if(h.bones[k][0]==='foreL'||h.bones[k][0]==='foreR')return 1}return 0});
    const r=this.rest=[at('hips'),at('neck'),at('armL'),at('armR'),at('neck'),at('head').clone().add(a.set(0,.19,.01)),at('head').clone().add(a.set(0,.05,.13)),at('armL'),at('foreL'),at('handL'),at('armR'),at('foreR'),at('handR')].map(v=>v.clone());
    this.T0=basis(c.copy(r[I.N]).sub(r[I.H]).clone(),d.copy(r[I.L]).sub(r[I.R]).clone(),new Q()).invert();this.H0=basis(d.copy(r[I.T]).sub(r[I.n]).clone(),new V().copy(r[I.F]).sub(r[I.n]).cross(d.copy(r[I.T]).sub(r[I.n])).negate().clone(),new Q()).invert();
    // it falls from exactly how it stood
    const hq=new Q().copy(o.hq).multiply(FLIP),f=a.set(0,0,1).applyQuaternion(hq),yaw=Math.atan2(f.x,f.z),ty=new Q().setFromAxisAngle(b.set(0,1,0),yaw),eye=new V(...(h.eye||[0,1.66,.16])),p=r.map(()=>new V()),neck=o.head.clone().sub(a.copy(eye).sub(r[I.n]).applyQuaternion(hq));for(const k of [I.n,I.T,I.F])p[k].copy(r[k]).sub(r[I.n]).applyQuaternion(hq).add(neck);for(const k of [I.H,I.N,I.L,I.R,I.l,I.r])p[k].copy(r[k]).sub(r[I.N]).applyQuaternion(ty).add(neck);
    for(const [s,e,w,t] of [[I.l,I.El,I.Wl,o.L],[I.r,I.Er,I.Wr,o.R]]){const l1=r[s].distanceTo(r[e]),l2=r[e].distanceTo(r[w]);a.copy(t).sub(p[s]);const D=clamp(a.length(),.15,(l1+l2)*.97);a.normalize();p[w].copy(p[s]).addScaledVector(a,D);const x=(l1*l1-l2*l2+D*D)/(2*D),y=Math.sqrt(Math.max(0,l1*l1-x*x));b.set(0,-1,0).addScaledVector(a,a.y).normalize();p[e].copy(p[s]).addScaledVector(a,x).addScaledVector(b,y)}
    this.p=p;const v=o.vel||new V();this.o=p.map((x,i)=>x.clone().addScaledVector(v,-1/120*(i===I.T||i===I.F?1.25:i===I.H?.7:1)));this.hold=new Map();this.torn=[0,0,0,0];this.pull=[0,0,0,0];this.ts=new Q();this.age=0;this.still=0;
    const D=(i,j)=>r[i].distanceTo(r[j]);this.C=[[I.H,I.N],[I.H,I.L],[I.H,I.R],[I.N,I.L],[I.N,I.R],[I.L,I.R],[I.n,I.T],[I.n,I.F],[I.T,I.F],[I.l,I.El],[I.El,I.Wl],[I.r,I.Er],[I.Er,I.Wr]].map(([i,j])=>[i,j,D(i,j),0]);/* and how far things may fold: [from, to, at least, 1, which limb] */this.C.push([I.T,I.H,.6,1,1],[I.T,I.L,.2,1,1],[I.T,I.R,.2,1,1],[I.F,I.H,.42,1,1],[I.Wl,I.l,.2,1,0],[I.Wr,I.r,.2,1,0],[I.El,I.H,.24,1,2],[I.Er,I.H,.24,1,3]);
    // the drawing of it
    const M=instance(h,{tint:o.color,bald:1});this.mat=M.mat;this.B=h.bones.map(()=>{const x=new THREE.Bone();x.matrixAutoUpdate=false;return x});const inv=p0.map(v=>new THREE.Matrix4().makeTranslation(-v.x,-v.y,-v.z));this.sk=new THREE.Skeleton(this.B,inv);this.g=new THREE.Group();this.ms=[0,1,2,3].map(k=>{const m=new THREE.SkinnedMesh(P.soft[k],this.mat);m.bind(this.sk,new THREE.Matrix4());m.frustumCulled=false;this.g.add(m);return m});this.caps=[];this.R=[new Q(),new Q(),new Q(),new Q(),new Q(),new Q()];this.R[0].copy(ty);this.R[1].copy(hq);for(let k=2;k<6;k++)this.R[k].copy(ty);o.scene.add(this.g);this.pose()}
  get mid(){return this.p[I.N]}
  // the nearest piece of it to a hand: [particle, distance]
  near(p){let b_=-1,bd=9;for(let i=0;i<13;i++){const e=this.p[i].distanceTo(p)-RAD[i];if(e<bd){bd=e;b_=i}}for(const [i,j,,t] of this.C)if(!t){a.copy(this.p[j]).sub(this.p[i]);const l=a.lengthSq()||1,u=clamp(b.copy(p).sub(this.p[i]).dot(a)/l,0,1),e=b.copy(this.p[i]).addScaledVector(a,u).distanceTo(p)-.07;if(e<bd){bd=e;b_=u<.5?i:j}}return[b_,bd]}
  grab(key,i){this.hold.set(key,{i,p:this.p[i].clone()});this.still=0}
  drag(key,p){const h=this.hold.get(key);if(h)h.p.copy(p)}
  drop(key,v){const h=this.hold.get(key);if(!h)return;this.hold.delete(key);this.still=0;if(v){const k=PART[h.i],l=Math.min(9,v.length());c.copy(v).setLength(l||1e-6);for(let i=0;i<13;i++)if(this.torn[k]?PART[i]===k:!this.torn[PART[i]]||i===h.i)this.o[i].copy(this.p[i]).addScaledVector(c,-(1/120)*(i===h.i?1:.55))}}
  rip(k){if(this.torn[k])return false;this.torn[k]=1;for(const j of [0,k])this.ms[j].geometry=this.cut.hard[j];const J=JOINT[k];for(const [i,part] of [[J[0],k],[J[1],0]]){const m=new THREE.Mesh(CAP,capMat());m.scale.setScalar(k===1?.062:.058);this.g.add(m);this.caps.push([m,i,part])}this.still=0;return true}
  // gives the number of the piece that has just come off, or 0
  update(dt,far=0){this.age+=dt;if(this.hold.size)this.still=0;if(this.still>1.2)return 0;let off=0;const W=this.world,S=1/120,n=Math.min(5,Math.max(1,Math.round(dt/S))),p=this.p,o=this.o;let mv=0;
    for(let s=0;s<n;s++){for(let i=0;i<13;i++){a.copy(p[i]).sub(o[i]);const l=a.length();if(l>.16)a.multiplyScalar(.16/l);mv=Math.max(mv,l/S);a.multiplyScalar(.997);o[i].copy(p[i]);p[i].add(a);p[i].y-=9.8*S*S}
      for(let it=0;it<5;it++){for(const [i,j,L,t,k] of this.C){if(t&&k&&this.torn[k])continue;a.copy(p[j]).sub(p[i]);const l=a.length()||1e-5;if(t&&l>=L)continue;a.multiplyScalar((l-L)/l*.5*(t?.5:1));p[i].add(a);p[j].sub(a)}
        for(let k=1;k<4;k++)if(!this.torn[k]){const [i,j]=JOINT[k];a.copy(p[j]).sub(p[i]).multiplyScalar(.5);p[i].add(a);p[j].sub(a)}
        for(const h of this.hold.values())p[h.i].copy(h.p);
        if(it===1||it===4)for(let i=0;i<13;i++){const h=W.closest(p[i].x,p[i].y,p[i].z),r=RAD[i];if(h.d<r){const e=Math.min(r-h.d,.12);p[i].x+=h.nx*e;p[i].y+=h.ny*e;p[i].z+=h.nz*e;if(it===4){/* it lies heavily: what touches the floor hardly slides */a.copy(p[i]).sub(o[i]);const v=a.x*h.nx+a.y*h.ny+a.z*h.nz;a.x-=h.nx*v;a.y-=h.ny*v;a.z-=h.nz*v;o[i].addScaledVector(a,.32);if(v<-.018&&(this.bt||0)<this.age){this.bt=this.age+.16;this.onbump?.(p[i],-v/S,h.s)}}}}}}
    // two hands on both sides of a joint, and far enough apart for long enough
    for(let k=1;k<4;k++){if(this.torn[k])continue;let e=0;for(const h of this.hold.values())if(PART[h.i]===k)for(const g of this.hold.values()){if(PART[g.i]===k||this.torn[PART[g.i]])continue;/* how much further apart than it is long */const [x,y]=JOINT[k],r=this.rest,t=k>1&&h.i===x+2?r[x].distanceTo(r[x+1])+r[x+1].distanceTo(r[x+2]):r[x].distanceTo(r[h.i]);e=Math.max(e,h.p.distanceTo(g.p)-t-r[y].distanceTo(r[g.i]))}this.pull[k]=e>.1?this.pull[k]+dt*(e>.25?2.2:1):Math.max(0,this.pull[k]-dt*2);if(this.pull[k]>.28){this.pull[k]=0;off=k}}
    if(!(p[0].y>-90)||!isFinite(p[0].x)){this.dead=1;return 0}this.still=mv<.1?this.still+dt:0;if(far<30)this.pose();return off}
  pose(){const p=this.p,r=this.rest,R=this.R;basis(d.copy(p[I.N]).sub(p[I.H]),new V().copy(p[I.L]).sub(p[I.R]),R[0]).multiply(this.T0);{const up=new V().copy(p[I.T]).sub(p[I.n]),fw=new V().copy(p[I.F]).sub(p[I.n]);basis(up,fw.cross(up).negate(),R[1]).multiply(this.H0)}
    for(const [k,i,j] of [[2,I.l,I.El],[3,I.El,I.Wl],[4,I.r,I.Er],[5,I.Er,I.Wr]]){a.copy(r[j]).sub(r[i]).applyQuaternion(R[k]).normalize();b.copy(p[j]).sub(p[i]).normalize();R[k].premultiply(q.setFromUnitVectors(a,b)).normalize()}
    const S=[[R[0],I.N],[R[1],I.n],[R[2],I.l],[R[4],I.r]],F=[null,null,[R[3],I.El],[R[5],I.Er]],one=c.set(1,1,1);this.B.forEach((x,i)=>{const k=this.of[i],[Qr,o]=this.fore[i]?F[k]:S[k];a.copy(this.p0[i]).sub(r[o]).applyQuaternion(Qr).add(p[o]);x.matrixWorld.compose(a,Qr,one)});for(const [m,i] of this.caps)m.position.copy(p[i]);this.ms[0].parent.updateMatrixWorld(true)}
  dispose(){this.g.removeFromParent();this.mat.dispose()}
}
const CAP=(()=>{const g=new THREE.IcosahedronGeometry(1,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=1+.16*Math.sin(p.getX(i)*9)*Math.sin(p.getY(i)*8+1)+.1*Math.sin(p.getZ(i)*13);p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k)}g.computeVertexNormals();return g})();let cm=null;const capMat=()=>cm??=new THREE.MeshBasicMaterial({color:0x2a0508});
// ---- all of them, and the hands on them
export class Morgue{
  constructor(o){Object.assign(this,o);this.D=new Map();this.held=[null,null];this.m=[0,1].map(()=>({p:new V(),v:new V()}));this.tok=0}
  clear(){this.tok++;for(const d of this.D.values())d.dispose();this.D.clear();this.held=[null,null]}
  // somebody has just been caught. slot: who
  async add(slot,o){const t=this.tok,d=await Doll.make({scene:this.scene,world:this.world(),...o});if(t!==this.tok)return d.dispose();const was=this.D.get(slot);if(was){for(const i of [0,1])if(this.held[i]?.slot===slot)this.held[i]=null;was.dispose()}d.slot=slot;d.onbump=(p,v,s)=>this.snd.play(v>3?'hit_wet':'hit_soft',{pos:p.clone(),vol:clamp(v*.14,.1,.9),rate:.62+Math.random()*.15,ref:2.5});this.D.set(slot,d);this.pools=(this.pools||[]);this.pools.push([1.1,d]);return d}
  // my own hand. True while it is busy here
  hand(i,p,grip,down,dt){const M=this.m[i];a.subVectors(p,M.p).divideScalar(Math.max(dt,.004));if(a.length()<30)M.v.lerp(a,1-Math.exp(-dt*24));M.p.copy(p);const h=this.held[i],key=this.me()+':'+i;
    if(h){if(grip){h.drag(key,p);return true}this.held[i]=null;h.drop(key,M.v);this.send({k:'dd',d:h.slot,h:i,v:M.v.toArray().map(x=>+x.toFixed(2))});return true}
    if(!down)return false;let b_=null,bd=.11,bi=0;for(const d of this.D.values()){if(d.mid.distanceToSquared(p)>4)continue;const [j,e]=d.near(p);if(e<bd){bd=e;b_=d;bi=j}}if(!b_)return false;this.held[i]=b_;b_.grab(key,bi);b_.drag(key,p);this.send({k:'dg',d:b_.slot,h:i,i:bi});this.snd.play('hit_soft',{pos:p.clone(),vol:.35,rate:.8});this.buzz(i);this.gore.dip('p'+this.me()+i,8);return true}
  letgo(){for(const i of [0,1])if(this.held[i]){this.held[i].drop(this.me()+':'+i);this.send({k:'dd',d:this.held[i].slot,h:i,v:[0,0,0]});this.held[i]=null}}
  tear(d,k,tell){if(!this.gore.on||!d.rip(k))return;const p=d.p[JOINT[k][1]].clone(),S=this.snd;S.play('hit_wet',{pos:p,vol:1.3,rate:.7,ref:4});S.play('squelch',{pos:p,vol:1.5,rate:.8,ref:5});S.play('hit_wood',{pos:p,vol:1,rate:.5,ref:4});this.gore.burst(p,null,46,2.8);this.gore.wound(p,null,0);this.noise(p,.5);if(tell){this.send({k:'dr',d:d.slot,l:k});this.buzz(0);this.buzz(1)}}
  event(e,slot,at){const d=this.D.get(e.d|0);if(!d)return;const key=slot+':'+(e.h?1:0);if(e.k==='dg'){const i=e.i|0;if(i<0||i>12||at&&at.distanceTo(d.p[i])>3.5)return;d.grab(key,i)}else if(e.k==='dd'){if(Array.isArray(e.v)&&e.v.length===3&&e.v.every(Number.isFinite))d.drop(key,new V(...e.v).clampLength(0,9))}else if(e.k==='dr'){const k=e.l|0;if(k>0&&k<4&&[...d.hold.keys()].some(x=>x.startsWith(slot+':')))this.tear(d,k,0)}}
  left(slot){for(const d of this.D.values())for(const i of [0,1])d.drop(slot+':'+i)}
  // where(slot,i): somebody else's hand
  update(dt,where,head){for(const d of [...this.D.values()]){for(const [key,h] of d.hold){const [s,i]=key.split(':').map(Number);if(s===this.me())continue;const p=where(s,i);p?h.p.lerp(p,Math.min(1,dt*20)):d.drop(key)}const k=d.update(dt,d.mid.distanceTo(head));d.g.visible=d.mid.distanceTo(head)<45;if(d.dead){d.dispose();this.D.delete(d.slot);continue}
      /* whoever tears it says so to the others. What is torn elsewhere comes by itself */if(k&&[0,1].some(i=>this.held[i]===d))this.tear(d,k,1);
      // what is dragged leaves a trail
      if(d.hold.size&&!d.still){const f=d.p[0],l=d.tr??=f.clone();if(f.distanceTo(l)>.28&&d.age<240){a.subVectors(f,l);this.gore.mark({x:f.x,y:f.y-.1,z:f.z},5,.42,{ry:Math.atan2(a.x,a.z)+Math.PI/2,al:.62});l.copy(f)}}}
    if(this.pools?.length)this.pools=this.pools.filter(q=>{if((q[0]-=dt)>0)return true;if(this.D.get(q[1].slot)===q[1]){this.gore.pool(q[1].mid,1.5,14)}return false})}
}
