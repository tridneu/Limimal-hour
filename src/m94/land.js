// The hills. Everything here follows from the seed: how high the ground is, where a house stands on it, where the paths run. So nobody has to send any of it.
// The land is cut into squares of 32 metres. In the middle of a square the ground is levelled for a house; towards its edges it goes over into the hill.
import {hash,hex} from '../util.js';import {K} from './clay.js';
export const C=32,NG=24,ST=C/NG,NF=8,YARD=3.4;
const col=c=>hex(c),WALLS=[0xf3ecc8,0xf6efd2,0xf2b632,0xeeb03a,0xf0dc8a,0xe9d3a0,0xf7f1de,0xf4c85a],ROOFS=[0x6b5a52,0x7a4038,0x8a8074,0x5a4a44,0x7d5348],hyp=Math.hypot;
export const GRASS=[.21,.33,.1],DIRT=[.58,.47,.31];
export class Land{
  constructor(seed){this.seed=seed;this.sd=hash(seed+'land')|0;this.S=new Map();this.G=new Map();this.sx=this.sz=0}
  v(i,j,k=0){let h=(Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(k,1442695041)+this.sd)|0;h=Math.imul(h^h>>>13,1274126177);h=Math.imul(h^h>>>15,2246822519);return((h^h>>>16)>>>0)/4294967296}
  n(x,z,k){const i=Math.floor(x),j=Math.floor(z);let u=x-i,w=z-j;u=u*u*u*(u*(u*6-15)+10);w=w*w*w*(w*(w*6-15)+10);const a=this.v(i,j,k),b=this.v(i+1,j,k),c=this.v(i,j+1,k),d=this.v(i+1,j+1,k);return a+(b-a)*u+(c-a)*w+(a-b-c+d)*u*w}
  raw(x,z){return 2+13*this.n(x/58,z/58,1)+2.6*this.n(x/27+.5,z/27,2)}
  // what stands on a square
  site(i,j){const key=i*100003+j;let s=this.S.get(key);if(s)return s;if(this.S.size>6000)this.S.clear();const r=k=>this.v(i,j,10+k),home=!i&&!j,X=(i+.5)*C,Z=(j+.5)*C,q=r(0),kind=home?'house':q<.055?'tower':q<.055+this.empty?'empty':'house';
    s={i,j,kind,home,f:home?1:r(1)<.5?1:-1,w:kind==='house'?(!home&&r(2)<.3?10.5:7.5):kind==='tower'?5:8,d:kind==='house'?9:kind==='tower'?5:9};s.px=X+(home?0:(r(3)-.5)*3.6);s.pz=Z+(home?0:(r(4)-.5)*2.6);const tw=kind==='tower';s.hx=s.w/2+(tw?1.5:2.4);s.hz=s.d/2+3.9;if(tw)s.hz=s.d/2+3.6;
    s.b=Math.min(tw?12:7.2,C/2-Math.abs(s.px-X)-s.hx,C/2-Math.abs(s.pz-Z)-s.hz);{let y=0;for(const a of [-1,0,1])for(const b of [-1,0,1])y+=this.raw(s.px+a*(s.hx+2),s.pz+b*(s.hz+2));s.y=y/9+(tw?3.6:.15)}s.door=r(5)<.5?-1.5:1.5;s.x=s.px;s.z=s.pz+s.f*(YARD+s.d/2);
    s.wall=col(home?0xf2b632:WALLS[Math.floor(r(6)*WALLS.length)]);s.roof=col(home?0x8a8074:ROOFS[Math.floor(r(7)*ROOFS.length)]);s.rust=r(8)<.5;s.trees=[];for(let k=0;k<2;k++)if(r(20+k)<.34){const a=r(22+k)*6.283,R=11.5+r(24+k)*3.2,x=X+Math.sin(a)*R,z=Z+Math.cos(a)*R;if(Math.abs(x-s.px)>s.hx+1&&Math.abs(z-s.pz)>s.hz-2||Math.abs(x-s.px)>s.hx+2)s.trees.push([x,z,3.6+r(26+k)*2.6,Math.floor(r(28+k)*4)])}
    this.S.set(key,s);return s}
  at(x,z){return this.site(Math.floor(x/C),Math.floor(z/C))}
  H(x,z){const s=this.at(x,z),r=this.raw(x,z),a=Math.abs(x-s.px)-s.hx,b=Math.abs(z-s.pz)-s.hz,d=a>0?(b>0?hyp(a,b):a):b>0?b:0;if(d>=s.b)return r;const t=1-d/s.b;return r+(s.y-r)*t*t*(3-2*t)}
  // the same ground as it is drawn: that is what hands, feet and furniture touch
  grid(i,j){const key=i*100003+j;let g=this.G.get(key);if(g)return g;if(this.G.size>160){let n=60;for(const k of this.G.keys()){this.G.delete(k);if(!--n)break}}const N=NG+1;g=new Float32Array(N*N);for(let b=0;b<N;b++)for(let a=0;a<N;a++)g[b*N+a]=this.H((i+a/NG)*C,(j+b/NG)*C);
    /* along its edge it is as coarse as it is far away, so that near and far fit together without a gap */const q=NG/NF;for(let a=0;a<N;a++){const m=a%q;if(!m)continue;const p=a-m,o=p+q,t=m/q,L=(u,v,w)=>{g[u]=g[v]+(g[w]-g[v])*t};L(a,p,o);L(NG*N+a,NG*N+p,NG*N+o);L(a*N,p*N,o*N);L(a*N+NG,p*N+NG,o*N+NG)}this.G.set(key,g);return g}
  // height, and the slope in sx, sz
  g(x,z){const i=Math.floor(x/C),j=Math.floor(z/C);let g=this.lg;if(i!==this.li||j!==this.lj||!g){g=this.lg=this.grid(i,j);this.li=i;this.lj=j}let u=(x/C-i)*NG,w=(z/C-j)*NG,a=u|0,b=w|0;if(a>=NG)a=NG-1;if(b>=NG)b=NG-1;u-=a;w-=b;const N=NG+1,k=b*N+a,A=g[k],B=g[k+1],D=g[k+N],E=g[k+N+1];if(u>=w){this.sx=(B-A)/ST;this.sz=(E-B)/ST;return A+(B-A)*u+(E-B)*w}this.sz=(D-A)/ST;this.sx=(E-D)/ST;return A+(D-A)*w+(E-D)*u}
  up(x,z,o){this.g(x,z);return o.set(-this.sx,1,-this.sz).normalize()}
  // paths: from every house to the next ones, through gates on the edges of the squares
  gate(i,j,e){/* e 0: the edge to the right, 1: the edge behind */if(this.v(i,j,40+e)>.6)return null;const t=(.5+(this.v(i,j,42+e)-.5)*.36)*C;return e?[i*C+t,(j+1)*C]:[(i+1)*C,j*C+t]}
  paths(s){if(s.P)return s.P;const {i,j,f}=s,nx=s.x+f*(s.kind==='house'?s.door:0),nz=s.z,L=[];const side=s.hx+1.5,cz=s.pz;const run=(g,dx,dz)=>{if(!g)return;const P=[g,[g[0]+dx*3,g[1]+dz*3]],back=(g[1]-cz)*f<1;if(back){const S=Math.sign(g[0]-s.px||1);if(Math.abs(g[0]-s.px)<side+1)P.push([s.px+S*side,cz-f*(s.hz+.5)]);P.push([s.px+S*side,cz+f*(s.hz-2)])}P.push([nx+(g[0]-nx)*.12,nz+f*1.3],[nx,nz]);L.push(curve(P))};
    run(this.gate(i,j,0),-1,0);run(this.gate(i-1,j,0),1,0);run(this.gate(i,j,1),0,-1);run(this.gate(i,j-1,1),0,1);if(s.kind==='house')L.push([[nx,nz],[nx,nz-f*1.1],[nx,nz-f*2.2],[nx,nz-f*(YARD-.5)]]);return s.P=L}
  off(s,x,z){let d=99;for(const L of this.paths(s))for(let k=1;k<L.length;k++){const [a,b]=L[k-1],[c,e]=L[k],u=c-a,w=e-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*w)/(u*u+w*w||1)));d=Math.min(d,hyp(x-a-u*t,z-b-w*t))}return d}
}
Land.prototype.empty=.14;
function curve(P){const o=[],g=i=>P[Math.max(0,Math.min(P.length-1,i))];for(let i=0;i<P.length-1;i++){const a=g(i-1),b=g(i),c=g(i+1),d=g(i+2),n=Math.max(2,Math.round(hyp(c[0]-b[0],c[1]-b[1])/1.3));for(let k=0;k<n;k++){const t=k/n,f=q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t*t*t);o.push([f(0),f(1)])}}o.push(P.at(-1));return o}
// ---- drawing it
const put=(M,x,y,z,n,c,kind,lit)=>{M.p.push(x,y,z);M.n.push(n[0],n[1],n[2]);M.c.push(c[0],c[1],c[2]);M.k.push(kind,0,lit);M.o.push(x,y,z);return M.p.length/3-1};
const nrm=(land,x,z,e)=>{const a=(land.H(x+e,z)-land.H(x-e,z))/(2*e),b=(land.H(x,z+e)-land.H(x,z-e))/(2*e),l=Math.sqrt(1+a*a+b*b);return[-a/l,1/l,-b/l]};
// the same from the drawn ground: much quicker
const nrg=(land,x,z,e)=>{const a=(land.g(x+e,z)-land.g(x-e,z))/(2*e),b=(land.g(x,z+e)-land.g(x,z-e))/(2*e),l=Math.sqrt(1+a*a+b*b);return[-a/l,1/l,-b/l]};
// a square near by
export function ground(M,land,i,j){const g=land.grid(i,j),N=NG+1,b0=M.p.length/3;for(let b=0;b<N;b++)for(let a=0;a<N;a++)put(M,(i+a/NG)*C,g[b*N+a],(j+b/NG)*C,nrm(land,(i+a/NG)*C,(j+b/NG)*C,.7),GRASS,K.grass,1);for(let b=0;b<NG;b++)for(let a=0;a<NG;a++){const k=b0+b*N+a;M.i.push(k,k+N+1,k+1,k,k+N,k+N+1)}}
// something flat laid over the hills: a convex shape [[x,z],..] is cut along the same triangles the ground is made of
export function drape(M,land,P,c,kind,lit,lift){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const [x,z] of P){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}
  let ar=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length];ar+=p[0]*q[1]-q[0]*p[1]});if(ar<0)P=[...P].reverse();
  for(let b=Math.floor(z0/ST+1e-6);b*ST<z1;b++)for(let a=Math.floor(x0/ST+1e-6);a*ST<x1;a++){const X=a*ST,Z=b*ST;for(const T of [[[X,Z],[X+ST,Z],[X+ST,Z+ST]],[[X,Z],[X+ST,Z+ST],[X,Z+ST]]]){let L=T;for(let k=0;k<P.length&&L.length;k++){const [ax,az]=P[k],[bx,bz]=P[(k+1)%P.length],s=p=>(bx-ax)*(p[1]-az)-(bz-az)*(p[0]-ax),o=[];for(let m=0;m<L.length;m++){const p=L[m],q=L[(m+1)%L.length],u=s(p),w=s(q);if(u>=0)o.push(p);if(u>=0!==w>=0){const t=u/(u-w);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}}L=o}
      if(L.length<3)continue;const cx=(T[0][0]+T[1][0]+T[2][0])/3,cz=(T[0][1]+T[1][1]+T[2][1])/3,y0=land.g(cx,cz),sx=land.sx,sz=land.sz,I=L.map(([x,z])=>put(M,x,y0+sx*(x-cx)+sz*(z-cz)+lift,z,nrg(land,x,z,.7),c,kind,lit));for(let m=1;m<I.length-1;m++)M.i.push(I[0],I[m+1],I[m])}}}
export function ribbon(M,land,L,w,lit,lift){for(let k=1;k<L.length;k++){const [a,b]=L[k-1],[c,e]=L[k],at=i=>{const p=L[Math.max(0,i-1)],q=L[Math.min(L.length-1,i+1)],u=q[0]-p[0],v=q[1]-p[1],l=hyp(u,v)||1,W=w*(.9+.25*land.v(Math.round(L[i][0]*9),Math.round(L[i][1]*9),60));return[-v/l*W,u/l*W]},[p,q]=at(k-1),[r,s]=at(k);drape(M,land,[[a+p,b+q],[c+r,e+s],[c-r,e-s],[a-p,b-q]],DIRT,K.road,lit((a+c)/2,(b+e)/2),lift)}}
export const hull=A=>{A=[...A].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),H=L=>{const o=[];for(const p of L){while(o.length>1&&cr(o.at(-2),o.at(-1),p)<=0)o.pop();o.push(p)}o.pop();return o};return[...H(A),...H(A.slice().reverse())]};
export const within=(P,x,z)=>{for(let k=0;k<P.length;k++){const [a,b]=P[k],[c,d]=P[(k+1)%P.length];if((c-a)*(z-b)-(d-b)*(x-a)<0)return false}return true};
// ---- a square far away: coarse ground, and a house of a few dozen triangles
const DARK=[.05,.055,.07],WHITE=[.9,.88,.82];
export function farSquare(M,land,i,j,ball){const s=land.site(i,j),N=NF+1,b0=M.p.length/3,Q=C/NF;for(let b=0;b<N;b++)for(let a=0;a<N;a++){const x=(i+a/NF)*C,z=(j+b/NF)*C;put(M,x,land.H(x,z),z,nrm(land,x,z,1.6),GRASS,K.grass,1)}for(let b=0;b<NF;b++)for(let a=0;a<NF;a++){const k=b0+b*N+a;M.i.push(k,k+N+1,k+1,k,k+N,k+N+1)}
  for(const L of land.paths(s))for(let k=2;k<L.length;k+=2){const [a,b]=L[k-2],[c,e]=L[k],l=hyp(c-a,e-b)||1,u=-(e-b)/l*.75,v=(c-a)/l*.75,y=(x,z)=>Math.max(land.H(x,z),0)+.16,V=[[a+u,b+v],[c+u,e+v],[c-u,e-v],[a-u,b-v]].map(([x,z])=>put(M,x,y(x,z),z,[0,1,0],DIRT,K.road,1));M.i.push(V[0],V[1],V[2],V[0],V[2],V[3])}
  for(const [x,z,h,t] of s.trees){const y=land.H(x,z);M.box(x,y+h*.25,z,.3,h*.5,.3,[.3,.2,.12],K.wood,1,0,0,'23');M.solid(ball,x,y+h*.72,z,1.5,1.35,1.5,TREES[t],K.grass)}
  if(s.kind==='house'){const y=s.y,w=s.w,d=s.d,top=5.1,S=w/2+.45,h=S*.95,a=Math.atan2(h,S),l=hyp(h,S),hh=w/2*Math.tan(a);M.box(s.px,y+top/2,s.pz,w+.1,top,d+.1,s.wall,K.clay,1,0,0,'23');M.box(s.px,y+2.76,s.pz,w+.2,.16,d+.2,WHITE,K.clay,1,0,0,'23');for(const q of [-1,1]){M.box(s.px+q*S/2,y+top+h/2,s.pz,l,.14,d+.9,s.roof,K.clay,1,0,-q*a,q>0?'3':'3');const P=[[s.px-w/2,y+top,s.pz+q*d/2],[s.px+w/2,y+top,s.pz+q*d/2],[s.px,y+top+hh,s.pz+q*d/2]];M.poly(q<0?[P[1],P[0],P[2]]:P,s.wall,K.clay);for(const [x,Y] of [[-.38,1.66],[0,1.66],[.38,1.66],[-.27,4],[.27,4]])for(const [e,c,o] of [[1.25,WHITE,.07],[1,DARK,.09]])M.box(s.px+x*(w-.6),y+Y,s.pz+q*(d/2+o),e,e*1.15,.02,c,K.clay,1,0,0,q>0?'01235':'01234')}}
  else if(s.kind==='tower')tower(M,null,s,land,1)}
export const TREES=[[.2,.36,.1],[.28,.42,.12],[.16,.32,.13],[.34,.44,.12]];
// a water tower on its hill
export function tower(M,add,s,land,far){const c=s.rust?[.5,.24,.13]:[.84,.87,.88],l=s.rust?[.26,.17,.12]:[.72,.75,.77],y=s.y,T=9.2,X=s.px,Z=s.pz,e=Math.atan2(.75,T);for(const a of [-1,1])for(const b of [-1,1]){M.box(X+a*1.95,y+T/2,Z+b*1.95,.2,T+.1,.2,l,K.metal,1,-b*e,a*e,'23');add?.(X+a*1.95,y+1.5,Z+b*1.95,.3,3.4,.3)}
  for(const [q,r] of far?[[6,1.8]]:[[3,2.05],[6,1.8]])for(const k of [-1,1]){M.box(X,y+q,Z+k*r,r*2,.09,.09,l,K.metal);M.box(X+k*r,y+q,Z,.09,.09,r*2,l,K.metal)}
  const B=(g,Y,sx,sy)=>M.solid(g,X,y+Y,Z,sx,sy,sx,c,K.metal);B(G3.tube,T+1.3,2.1,1.35);B(G3.ball,T+.15,2.08,1);B(G3.cone,T+3.15,2.35,.55);B(G3.tube,T/2,.16,T/2)}
export const G3={};
