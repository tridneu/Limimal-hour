// Draws what is solid. Walls and props in green (scanned ones as the very triangles that stop you), creatures in red, your own head, body and hands in blue.
import * as THREE from '../vendor/three.module.js';
const V=THREE.Vector3,a=new V(),b=new V(),RAD=11;
const mat=(c,o=.9)=>new THREE.LineBasicMaterial({color:c,transparent:true,opacity:o,depthTest:true,toneMapped:false});
const ring=(P,n,f)=>{for(let i=0;i<n;i++){P.push(...f(i/n*6.2832),...f((i+1)/n*6.2832))}};
function lines(o,P){const r=o.r,W=(x,y,z)=>r?[o.x+r[0]*x+r[3]*y+r[6]*z,o.y+r[1]*x+r[4]*y+r[7]*z,o.z+r[2]*x+r[5]*y+r[8]*z]:[o.x+x,o.y+y,o.z+z];
  if(o.t===0){const {hx,hy,hz}=o;for(const [u,v] of [[-1,-1],[-1,1],[1,-1],[1,1]]){P.push(...W(-hx,u*hy,v*hz),...W(hx,u*hy,v*hz),...W(u*hx,-hy,v*hz),...W(u*hx,hy,v*hz),...W(u*hx,v*hy,-hz),...W(u*hx,v*hy,hz))}}
  else if(o.t===1){const p=o.pts;for(let i=0;i<p.length;i+=2)if(p[i]>.004)ring(P,14,t=>W(Math.sin(t)*p[i]*o.sx,p[i+1],Math.cos(t)*p[i]));for(let k=0;k<6;k++){const s=Math.sin(k*1.047),c=Math.cos(k*1.047);for(let i=0;i<p.length-2;i+=2)P.push(...W(s*p[i]*o.sx,p[i+1],c*p[i]),...W(s*p[i+2]*o.sx,p[i+3],c*p[i+2]))}}
  else{const f=(u,v)=>{if(!o.f)return 1;const i=Math.round(u/6.2832*16)%16,j=Math.round(v/3.1416*8);return o.f[j*16+(i+16)%16]};for(const v of [.4,.8,1.2,1.57,2,2.4,2.8])ring(P,16,u=>{const k=f(u,v);return W(Math.cos(u)*Math.sin(v)*o.hx*k,Math.cos(v)*o.hy*k,Math.sin(u)*Math.sin(v)*o.hx*k)});for(let q=0;q<4;q++)ring(P,16,t=>{const v=t>3.1416?6.2832-t:t,u=q*.7854+(t>3.1416?3.1416:0),k=f(u,v);return W(Math.cos(u)*Math.sin(v)*o.hx*k,Math.cos(v)*o.hy*k,Math.sin(u)*Math.sin(v)*o.hx*k)})}}
// every edge of a scanned prop's solid shape, once
function wire(o,P){const G=o.G,T=G.T;if(!G.edge){const E=[];for(let i=0;i<G.n;i++)for(let q=0;q<3;q++){const a=i*9+q*3,b=i*9+(q+1)%3*3,d=T[a]-T[b]||T[a+1]-T[b+1]||T[a+2]-T[b+2];if(d<0||G.open[i])E.push(a,b)}G.edge=Uint32Array.from(E)}const r=o.r,k=o.k,c=o.c;for(const i of G.edge){const x=(T[i]-c[0])*k,y=(T[i+1]-c[1])*k,z=(T[i+2]-c[2])*k;if(r)P.push(o.x+r[0]*x+r[3]*y+r[6]*z,o.y+r[1]*x+r[4]*y+r[7]*z,o.z+r[2]*x+r[5]*y+r[8]*z);else P.push(o.x+x,o.y+y,o.z+z)}}
export class ColliderView{
  constructor(scene){this.g=new THREE.Group();this.g.visible=false;scene.add(this.g);const m=(M)=>{const x=new M[0](new THREE.BufferGeometry(),M[1]);x.frustumCulled=false;x.renderOrder=43;this.g.add(x);return x};this.s=m([THREE.LineSegments,mat(0x40ff80,.75)]);this.c=m([THREE.LineSegments,mat(0xff4030)]);this.me=m([THREE.LineSegments,mat(0x50b0ff,.6)]);this.at=new V(1e9,0,0)}
  get on(){return this.g.visible} set on(v){this.g.visible=!!v;this.at.x=1e9}
  // dyn: moving capsules, me: [[x,y,z,r]...]
  update(w,head,dyn,me){if(!this.on)return;const set=(o,P)=>{const n=P.length/3,g=o.geometry,p=g.attributes.position;if(!p||p.count<n){g.setAttribute('position',new THREE.Float32BufferAttribute(P,3))}else{p.array.set(P);p.needsUpdate=true}g.setDrawRange(0,n)};
    if(this.w!==w||this.at.distanceTo(head)>3){this.w=w;this.at.copy(head);const P=[];for(const o of w.p){if(Math.max(0,Math.abs(o.x-head.x)-o.ex)>RAD||Math.max(0,Math.abs(o.z-head.z)-o.ez)>RAD||Math.max(0,Math.abs(o.y-head.y)-o.ey)>5)continue;if(o.t!==3){lines(o,P);continue}wire(o,P)}this.s.geometry.deleteAttribute('position');set(this.s,P)}
    const P=[];for(const o of dyn)capsule(P,o);set(this.c,P);const M=[];for(const [x,y,z,r] of me.slice(1))for(const q of [0,1,2])ring(M,14,t=>{const s=Math.sin(t)*r,c=Math.cos(t)*r;return q===0?[x+s,y+c,z]:q===1?[x+s,y,z+c]:[x,y+s,z+c]});set(this.me,M)}
}
const X=new V(),Y=new V(),D=new V();
function capsule(P,o){a.set(o.ax,o.ay,o.az);b.set(o.bx,o.by,o.bz);D.copy(b).sub(a);if(D.lengthSq()<1e-6)D.set(0,1,0);D.normalize();X.set(Math.abs(D.y)>.9?1:0,Math.abs(D.y)>.9?0:1,0).cross(D).normalize();Y.copy(X).cross(D);const r=o.rad,q=(c,t)=>{const s=Math.sin(t)*r,k=Math.cos(t)*r;return[c.x+X.x*s+Y.x*k,c.y+X.y*s+Y.y*k,c.z+X.z*s+Y.z*k]};ring(P,10,t=>q(a,t));ring(P,10,t=>q(b,t));for(let i=0;i<4;i++)P.push(...q(a,i*1.5708),...q(b,i*1.5708))}
