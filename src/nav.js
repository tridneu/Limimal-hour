// Where things can walk. Half-metre columns, each with up to four floors, so ramps, stairs and the storey above are all one map.
// A node knows its height, how much room there is around it, and which neighbours it connects to.
import * as THREE from '../vendor/three.module.js';import {clamp} from './util.js';
const V=THREE.Vector3,MAXL=4;export const STEP=.46,FAR=65535;
const NA=new V(),NB=new V();
export class Nav{
  // o: {top, bottom, step, wet, ok(x,y,z)}  tall: how much headroom a node needs
  constructor(w,s,o={}){this.r=.5;this.s=s;this.w=w;const n=this.n=Math.ceil(s*2/.5),nn=this.nn=n*n,step=this.step=o.step||STEP,wy=w.waterY??-99,Ls=[],top=o.top??3,bot=o.bottom??-1;
    const layer=()=>{const L={y:new Float32Array(nn).fill(NaN),c:new Float32Array(nn)};Ls.push(L);return L};layer();
    const put=(k,y,c,l,low)=>{const L=Ls[l]||layer();L.y[k]=y;L.c[k]=c;if(low)(L.low??=new Uint8Array(nn))[k]=1};
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=-s+(i+.5)*.5,z=-s+(j+.5)*.5,k=j*n+i;if(o.ok&&!o.ok(x,z))continue;const T=typeof top==='function'?top(x,z):top;let y=Math.min(T,o.ceil?o.ceil(x,z)-.3:T),l=0,guard=0;
      while(y>bot&&l<MAXL&&guard++<60){const h=w.closest(x,y,z);if(h.d<.13){y-=h.ny<-.3?Math.max(.15,.14-h.d):.2;continue}
        const t=w.cast(x,y,z,0,-1,0,y-bot+.5,.12);if(t<0)break;let q=w.hit,ny=q.ny,own=q.o,f=y-t-.12;if(ny<.6){const u=w.cast(x,y,z,0,-1,0,t+.3,.02);if(u>=0&&w.hit.ny>.6){ny=1;own=w.hit.o;f=y-u-.02}}/* the edge of a stair: feel for it with a finger */y=f-.25;if(ny<.6||own?.tag==='prop'&&own.ey>.07||own?.tag==='no')continue;
        if(f<wy-(o.wet?9:.45)||o.at&&!o.at(x,f,z))continue;let c=9;for(const u of [.45,.95,1.5]){const g=w.closest(x,f+u,z),d=g.ny>.6&&g.d>u*.7?.7:g.d;if(d<c)c=d}if(c<.2){/* too low to walk, high enough to crawl: people can get through here, and nothing else */if(w.closest(x,f+.3,z).d<.24||w.closest(x,f+.62,z).d<.13)continue;put(k,f,.21,l++,1);continue}put(k,f,c,l++)}}
    this.L=Ls.length;const N=nn*this.L;this.y=new Float32Array(N);this.c=new Float32Array(N);Ls.forEach((L,l)=>{this.y.set(L.y,l*nn);this.c.set(L.c,l*nn);if(L.low)(this.low??=new Uint8Array(N)).set(L.low,l*nn)});
    // links to +x -x +z -z
    const K=this.link=new Int32Array(N*4).fill(-1),D=[1,-1,n,-n];for(let k=0;k<N;k++){const y=this.y[k];if(y!==y)continue;const q=k%nn,i=q%n,j=q/n|0;for(let d=0;d<4;d++){if(d===0&&i===n-1||d===1&&i===0||d===2&&j===n-1||d===3&&j===0)continue;const m=q+D[d];let b=-1,bd=step;for(let l=0;l<this.L;l++){const e=Math.abs(this.y[m+l*nn]-y);if(e<=bd){bd=e;b=m+l*nn}}K[k*4+d]=b}}
    // something thin, like a board or a panel, can stand between two free spots
    for(let k=0;k<N;k++){if(this.y[k]!==this.y[k]||this.c[k]>.52)continue;for(let d=0;d<4;d++){const b=K[k*4+d];if(b<0)continue;this.pos(k,NA);this.pos(b,NB);const dx=NB.x-NA.x,dz=NB.z-NA.z;for(const h of this.low&&(this.low[k]||this.low[b])?[.45]:[.5,1.15]){const dy=NB.y-NA.y,l=Math.hypot(dx,dy,dz),t=w.cast(NA.x,NA.y+h,NA.z,dx/l,dy/l,dz/l,l,.06);if(t>=0&&t<l-.02){K[k*4+d]=-1;break}}}}
    // a link only counts when it works both ways
    for(let k=0;k<N;k++)for(let d=0;d<4;d++){const b=K[k*4+d];if(b>=0&&K[b*4+(d^1)]!==k)K[k*4+d]=-1}}
  // node under or near a height; without y the lowest one
  idx(x,z,y=null){const i=Math.floor((x+this.s)/.5),j=Math.floor((z+this.s)/.5),n=this.n;if(i<0||j<0||i>=n||j>=n)return-1;const q=j*n+i;if(this.L===1)return q;let b=q,bd=1e9;for(let l=0;l<this.L;l++){const Y=this.y[q+l*this.nn];if(Y!==Y)continue;const e=y==null?Y:Math.abs(Y-y);if(e<bd){bd=e;b=q+l*this.nn}}return b}
  ok(k){return k>=0&&this.y[k]===this.y[k]}
  pos(k,o=new V()){const q=k%this.nn;return o.set(-this.s+((q%this.n)+.5)*.5,this.y[k],-this.s+((q/this.n|0)+.5)*.5)}
  near(x,z,y=null,lim=56,low=false){const s=this.s,k=this.idx(clamp(x,-s+.3,s-.3),clamp(z,-s+.3,s-.3),y),fit=q=>this.ok(q)&&(low||!this.low||!this.low[q])&&(y==null||Math.abs(this.y[q]-y)<1.3);if(fit(k))return k;let far=-1;
    // right against a wall the nearest spot can be on the other side of it: the nearest one that can be seen from here comes first
    if(y!=null){let b=-1,bd=1e9;for(let a=-2;a<=2;a++)for(let c=-2;c<=2;c++){const q=this.idx(x+a*.5,z+c*.5,y);if(!fit(q))continue;this.pos(q,NA);const d=(NA.x-x)**2+(NA.z-z)**2;if(d<bd&&this.w.los(NB.set(x,y+1,z),NA.setY(NA.y+1),.02)){bd=d;b=q}}if(b>=0)return b}
    for(let R=1;R<lim;R++)for(let a=-R;a<=R;a++)for(let c=-R;c<=R;c++){if(Math.max(Math.abs(a),Math.abs(c))!==R)continue;const q=this.idx(x+a*.5,z+c*.5,y);if(q<0)continue;if(fit(q))return q;if(far<0&&this.ok(q)&&(low||!this.low||!this.low[q]))far=q}return far}
  // steps from k0 to everywhere it connects to
  flow(k0,out,walk=false){const N=this.y.length,D=out&&out.length===N?out:new Uint16Array(N);D.fill(FAR);if(!this.ok(k0))return D;const Q=this.Q??=new Int32Array(N),K=this.link;let a=0,b=0;Q[b++]=k0;D[k0]=0;while(a<b){const k=Q[a++],v=D[k]+1;for(let d=0;d<4;d++){const q=K[k*4+d];if(q>=0&&D[q]===FAR&&!(walk&&this.low&&this.low[q])){D[q]=v;Q[b++]=q}}}D.count=b;return D}
  // neighbours including diagonals that do not cut a corner
  diag(k,a,b){const K=this.link,p=K[k*4+a],q=K[k*4+b];if(p<0||q<0)return-1;const u=K[p*4+b];return u>=0&&u===K[q*4+a]?u:-1}
  next(k,D){let b=k,v=D[k];const K=this.link;for(let d=0;d<4;d++){const q=K[k*4+d];if(q>=0&&D[q]<v){v=D[q];b=q}}for(const [e,f] of DG){const q=this.diag(k,e,f);if(q>=0&&D[q]<v){v=D[q];b=q}}return b}
  // shortest comfortable way: keeps off the walls where there is room, and pays extra near places in avoid [{x,y,z,r,w}]
  path(k0,k1,{avoid=null,max=40000,need=.26,low=false}={}){if(!this.ok(k0)||!this.ok(k1))return null;if(k0===k1)return[k0];const N=this.y.length,n=this.n,nn=this.nn;if(!this.G){this.G=new Float32Array(N);this.P=new Int32Array(N);this.M=new Uint32Array(N);this.gen=0}const G=this.G,P=this.P,M=this.M,g=++this.gen,H=[],hs=[],bx=(k1%nn)%n,bz=(k1%nn)/n|0,by=this.y[k1];
    const h=k=>{const q=k%nn,x=Math.abs(q%n-bx),z=Math.abs((q/n|0)-bz);return Math.max(x,z)+.414*Math.min(x,z)+Math.abs(this.y[k]-by)*1.2};
    const push=(k,f)=>{let i=H.length;H.push(k);hs.push(f);while(i){const p=i-1>>1;if(hs[p]<=f)break;H[i]=H[p];hs[i]=hs[p];i=p}H[i]=k;hs[i]=f},pop=()=>{const k=H[0],l=H.pop(),f=hs.pop();if(H.length){let i=0;const m=H.length;for(;;){let c=i*2+1;if(c>=m)break;if(c+1<m&&hs[c+1]<hs[c])c++;if(hs[c]>=f)break;H[i]=H[c];hs[i]=hs[c];i=c}H[i]=l;hs[i]=f}return k};
    const cost=k=>{const c=this.c[k];let v=c<need?2.6:c<.42?.9:c<.6?.25:0;if(avoid){const p=this.pos(k,T0);for(const a of avoid){const d=Math.hypot(p.x-a.x,p.z-a.z);if(d<a.r&&Math.abs(p.y-a.y)<2)v+=a.w*(1-d/a.r)}}return v};
    G[k0]=0;M[k0]=g;P[k0]=-1;push(k0,h(k0));let it=0;const done=this.C??=new Uint32Array(N);while(H.length&&it++<max){const k=pop();if(k===k1){const o=[];for(let q=k;q>=0;q=P[q])o.push(q);return o.reverse()}if(done[k]===g)continue;done[k]=g;const go=(q,l)=>{if(q<0||done[q]===g||!low&&this.low&&this.low[q])return;const f=G[k]+l*(1+cost(q));if(M[q]!==g||f<G[q]){M[q]=g;G[q]=f;P[q]=k;push(q,f+h(q))}};for(let d=0;d<4;d++)go(this.link[k*4+d],1);for(const [a,b] of DG)go(this.diag(k,a,b),1.414)}return null}
  // can a body of radius r walk straight from a to b? both are points on the floor
  line(a,b,r=.3){const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz),n=Math.max(1,Math.ceil(l/.22));let k=this.idx(a.x,a.z,a.y),y=a.y;if(!this.ok(k))return false;for(let i=1;i<=n;i++){const x=a.x+dx*i/n,z=a.z+dz*i/n,q=this.idx(x,z,y);if(!this.ok(q)||Math.abs(this.y[q]-y)>this.step*1.05||i<n&&this.c[q]<r-.06)return false;y=this.y[q];k=q}return Math.abs(y-b.y)<.8}
  // corner points of a path, with the needless ones taken out
  smooth(P,r=.3){const o=[this.pos(P[0])];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+44);const a=o[o.length-1];while(j>i+1&&!this.line(a,this.pos(P[j],T1),r))j-=j-i>12?5:1;o.push(this.pos(P[j]));i=j}return o}
  // floor height that eases between nodes, for feet and bodies
  height(x,z,y){const u=(x+this.s)/.5-.5,v=(z+this.s)/.5-.5,i=Math.floor(u),j=Math.floor(v),p=u-i,q=v-j;let s=0,w=0;for(const [a,b,k] of [[0,0,(1-p)*(1-q)],[1,0,p*(1-q)],[0,1,(1-p)*q],[1,1,p*q]]){const m=this.idx(-this.s+(i+a+.5)*.5,-this.s+(j+b+.5)*.5,y);if(this.ok(m)&&Math.abs(this.y[m]-y)<.9){s+=this.y[m]*k;w+=k}}return w>.05?s/w:null}
}
const DG=[[0,2],[0,3],[1,2],[1,3]],T0=new V(),T1=new V();
