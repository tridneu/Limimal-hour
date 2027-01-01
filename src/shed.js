// A mimic gets out of the body it was wearing: the suit splits from the top of the head down, the two halves are bent apart like a shell,
// wet threads stretch between them until they snap, and what was folded up inside climbs out of the middle. The halves stay behind on the floor.
import * as THREE from '../vendor/three.module.js';import {creature} from './materials.js';import {clamp,lerp} from './util.js';
const V=THREE.Vector3,Q=THREE.Quaternion,S=Math.sin,a=new V(),b=new V(),q=new Q(),UP=new V(0,1,0),M=new THREE.Matrix4(),O=new V();
const ease=(u,x,y)=>{const t=clamp((u-x)/(y-x),0,1);return t*t*(3-2*t)};
export const BASE=.1;
let G0=null,M0=null;
export class Shed{
  constructor(D){this.D=D;const m=D.body.mesh,u=this.u={uOpen:{value:0},uFall:{value:0},uMid:{value:new V()},uRt:{value:new V(1,0,0)},uTop:{value:1}};
    this.half=[1,-1].map(s=>{const t=creature({uv:1,tex:D.body.mesh.material.userData.tex||'suit',split:1});Object.assign(t.uniforms,u,{uSide:{value:s},uTint:D.body.mat.uniforms.uTint,uFade:this.fade??={value:1}});const x=new THREE.SkinnedMesh(m.geometry,t);x.bind(m.skeleton,m.bindMatrix);x.frustumCulled=false;x.visible=false;m.parent.add(x);return x});
    G0??=new THREE.CylinderGeometry(1,1,1,5,1,true);M0??=new THREE.MeshBasicMaterial({color:0x1c0202,toneMapped:true});
    this.th=new THREE.InstancedMesh(G0,M0.clone(),15);this.th.frustumCulled=false;this.th.visible=false;this.str=Array.from({length:15},(_,i)=>({h:.12+.85*((i*.618)%1),z:-.11+.22*((i*.377)%1),l:.2+.5*((i*.731)%1),d:.3+.5*((i*.53)%1)}));this.on=0;this.left=0}
  // where the cut edge of one half is: h from the floor (0) to the top of the head (1), z in front of or behind the middle
  edge(s,h,z,o=new V()){const T=this.u.uTop.value,op=this.u.uOpen.value,A=lerp(ease(op*1.7-(1-h)*.7,0,1)*(.15+.95*h),1.5,this.u.uFall.value),y=h*T-BASE,r=this.u.uRt.value;const x=-.03*Math.cos(A)+y*S(A)+.03+.07*op+.12*this.u.uFall.value,Y=Math.max(.015,y*Math.cos(A)+.03*S(A)+BASE*(1-this.u.uFall.value));return o.copy(this.u.uMid.value).addScaledVector(r,s*x).addScaledVector(UP,Y).addScaledVector(a.crossVectors(r,UP),-z)}
  start(ground){const D=this.D,B=D.body.B;D.root.updateMatrixWorld(true);B.chest.getWorldQuaternion(q);const r=this.u.uRt.value.set(1,0,0).applyQuaternion(q).setY(0);if(r.lengthSq()<.01)r.set(1,0,0);r.normalize();B.chest.getWorldPosition(a);B.head.getWorldPosition(b);this.u.uMid.value.set((a.x+b.x)/2,ground,(a.z+b.z)/2);this.u.uTop.value=Math.max(.5,b.y+.2-ground);this.u.uOpen.value=this.u.uFall.value=0;this.fade.value=1;D.body.mesh.visible=false;if(D.far)D.far.visible=false;if(D.tag)D.tag.visible=false;for(const h of this.half)h.visible=true;this.th.visible=true;if(!this.th.parent)D.root.parent?.add(this.th);this.on=1;this.left=8}
  // u: how far along the change is; lum: how light it is here
  pose(u,lum){this.u.uOpen.value=ease(u,.14,.62);this.u.uFall.value=ease(u,.55,.95)**1.4;this.th.material.color.setRGB(.11,.006,.005).multiplyScalar(clamp(lum,.04,1.2));const op=this.u.uOpen.value;
    this.str.forEach((s,i)=>{this.edge(1,s.h,s.z,a);this.edge(-1,clamp(s.h+(s.z*.7),.05,.98),s.z*.6,b);const L=a.distanceTo(b),k=clamp(1-(L-s.l)/.07,0,1);if(op<.02||k<=0){M.makeScale(0,0,0)}else{O.copy(a).add(b).multiplyScalar(.5);O.y-=.03*S(Math.min(1,L/s.l)*3.14);const w=.003+.011*k*(1-.75*Math.min(1,L/s.l))*s.d*2;q.setFromUnitVectors(UP,b.sub(a).normalize());M.compose(O,q,a.set(w,L,w))}this.th.setMatrixAt(i,M)});this.th.instanceMatrix.needsUpdate=true}
  // the empty halves lie there for a while
  rest(dt){if(!this.on)return false;this.left-=dt;this.fade.value=clamp(this.left/1.5,0,1);if(this.left<=0)this.end();return this.on}
  end(){this.on=0;for(const h of this.half)h.visible=false;this.th.visible=false;this.D.body.mesh.visible=true;if(this.D.tag)this.D.tag.visible=true}
  dispose(){this.th.removeFromParent();this.th.dispose();for(const h of this.half){h.removeFromParent();h.material.dispose()}}
}
