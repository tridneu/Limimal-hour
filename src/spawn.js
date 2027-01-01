// Nothing is put into a level without being checked first: is it inside the level, on a floor, clear of everything else, and can it be walked to?
import * as THREE from '../vendor/three.module.js';import {FAR} from './nav.js';import MAN from '../assets/props/index.js';
const V=THREE.Vector3,q0=new V();
// ---- furniture and decoration: tried out on the side, then kept or thrown away whole
export function tryPiece(b,f,{keep=null,deep=.05,free=0}={}){const w=b.w,M=b.mark(),st=w.stage=[],S=b.size-.05,tag=w.tag;
  const wrong=o=>{if(o.x-o.ex<-S||o.x+o.ex>S||o.z-o.ez<-S||o.z+o.ez>S)return'out of bounds';if(b.noGo?.some(g=>o.x+o.ex>g[0]&&o.x-o.ex<g[3]&&o.y+o.ey>g[1]&&o.y-o.ey<g[4]&&o.z+o.ez>g[2]&&o.z-o.ez<g[5]))return'stairs';if(keep)for(const [x,z,r,y] of keep)if(Math.max(0,Math.abs(o.x-x)-o.ex)<r&&Math.max(0,Math.abs(o.z-z)-o.ez)<r&&(y==null||o.y-o.ey<y+2&&o.y+o.ey>y+.15))return'doorway';return clash(w,o,deep)||swallowed(w,o)||o.t===3&&buried(w,o)?'overlap':''};
  let bad='',n=0;w.tag='prop';
  // the plain shapes first: a piece that does not fit is thrown away before the exact shape of its parts is worked out
  try{f();for(const o of st)if(o.t!==3&&(bad=wrong(o)))break;if(!bad){n=st.length;b.solidify(M.m.tri)}}finally{w.stage=null;w.tag=tag}
  if(!bad){settle(b,st,M.m.props);for(let i=0;i<st.length;i++)if((i>=n||st[i].t===3)&&(bad=wrong(st[i])))break}
  if(bad){b.undo(M);return false}for(const o of st)w._put(o);return true}
// Scanned things are put where the plan says the shelf or the table is; the real one may be a little lower. Each one is set down on what is
// really under it, pushed back to the wall it hangs on, or up to the ceiling. Things that touch something already are left alone
const sp=new V(),D3=new V(),HIT={d:0,nx:0,ny:0,nz:0,s:0,o:null};
export function settle(b,st,k0){const L=b.props,w=b.w;if(L.length<=k0||b.noSettle)return;const mine=L.slice(k0).filter(q=>MAN[q[0]]).sort((a,c)=>a[1].elements[13]-c[1].elements[13]);
  for(const q of mine){const M=MAN[q[0]],X=q[1],e=X.elements,o=q.o||null,P=[];
    if(o?.G){const T=o.G.T,n=o.G.n*3,t=Math.max(1,Math.floor(n/260)),A=[];for(let i=0;i<n;i+=t)A.push([...sp.set(T[i*3],T[i*3+1],T[i*3+2]).applyMatrix4(X).toArray()]);const k=M.m==='wall'?null:M.m==='hang'?-1:1;if(k){A.sort((a,c)=>(a[1]-c[1])*k);P.push(...A.slice(0,26))}else{D3.set(0,0,1).transformDirection(X);A.sort((a,c)=>a[0]*D3.x+a[2]*D3.z-c[0]*D3.x-c[2]*D3.z);P.push(...A.slice(0,26))}for(let i=0;i<14;i++)P.push(A[Math.floor(A.length*i/14)])}
    else for(const x of [.12,.5,.88])for(const z of [.12,.5,.88])P.push([...sp.set(M.lo[0]+(M.hi[0]-M.lo[0])*x,M.m==='hang'?M.hi[1]:M.lo[1],M.lo[2]+(M.hi[2]-M.lo[2])*z).applyMatrix4(X).toArray()]);
    const near=(x,y,z,lim)=>{const h=HIT;h.d=lim;h.o=null;for(const c of st)if(c!==o)w._try(c,x,y,z,h);const C=w.cells[w._cell(x)*w.n+w._cell(z)];if(C)for(const c of C)if(c!==o)w._try(c,x,y,z,h);if(w.base!=null&&y-w.base<h.d)h.d=y-w.base;if(w.floor){const g=y-w.floor.f(x,z);if(g<h.d)h.d=g}return h.d};
    if(P.slice(0,o?.G?12:9).some(p=>near(...p,.02)<.011))continue;
    D3.set(0,M.m==='hang'?1:-1,0);if(M.m==='wall')D3.set(0,0,-1).transformDirection(X);const far=M.m==='wall'?.34:M.m==='hang'?.3:1.3;let g=far;for(const p of P.slice(0,26)){let t=0;for(let i=0;i<40&&t<g;i++){const d=near(p[0]+D3.x*t,p[1]+D3.y*t,p[2]+D3.z*t,.5);if(d<.003)break;t+=d;}if(t<g)g=t}
    if(g>=far||g<.003)continue;e[12]+=D3.x*g;e[13]+=D3.y*g;e[14]+=D3.z*g;if(o){o.x+=D3.x*g;o.y+=D3.y*g;o.z+=D3.z*g}}}
// everything whose box reaches into the box of o
const NEAR=[];let mark=0;
function around(w,o){NEAR.length=0;mark++;const i1=w._cell(o.x+o.ex),j0=w._cell(o.z-o.ez),j1=w._cell(o.z+o.ez);for(let i=w._cell(o.x-o.ex);i<=i1;i++)for(let j=j0;j<=j1;j++){const C=w.cells[i*w.n+j];if(C)for(const q of C){if(q.mk===mark)continue;q.mk=mark;if(Math.abs(q.x-o.x)<q.ex+o.ex&&Math.abs(q.y-o.y)<q.ey+o.ey&&Math.abs(q.z-o.z)<q.ez+o.ez)NEAR.push(q)}}return NEAR}
// does this shape reach into something that is already there?
const B_={d:0,nx:0,ny:0,nz:0,s:0,o:null};
export function clash(w,o,deep=.05){const n=3,h=B_,Q=around(w,o),low=w.base!=null&&o.y-o.ey-w.base<-deep,F=w.floor?.f,K=w.ceil?.f;if(!Q.length&&!low&&!F&&!K)return false;
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(let k=-n;k<=n;k++){if(Math.abs(i)!==n&&Math.abs(j)!==n&&Math.abs(k)!==n&&(i||j||k)&&(i&1||j&1||k&1))continue;const x=o.x+o.ex*i/n*.96,y=o.y+o.ey*j/n*.96,z=o.z+o.ez*k/n*.96;
    let hit=low&&y-w.base<-deep&&!(w.pit&&w.pit(x,z))||F&&y-F(x,z)<-deep*1.1||K&&K(x,z)-y<-deep*1.1;for(let a=0;a<Q.length&&!hit;a++){const q=Q[a];if(Math.abs(x-q.x)>q.ex-deep||Math.abs(y-q.y)>q.ey-deep||Math.abs(z-q.z)>q.ez-deep)continue;h.d=.3;h.o=null;w._try(q,x,y,z,h);hit=h.d<-deep}if(!hit)continue;
    h.d=.7;h.o=null;w._try(o,x,y,z,h);if(h.d<=.012)return true}return false}
// does it swallow something smaller that was there first?
function swallowed(w,o){if(!o.G?.name)return false;for(const q of around(w,o)){if(q.ex*q.ey*q.ez>o.ex*o.ey*o.ez)continue;let k=0;for(const f of [-.5,0,.5]){B_.d=.2;B_.o=null;w._try(o,q.x,q.y+q.ey*f,q.z,B_);if(B_.d<-.03)k++}if(k)return true}return false}
// how much of the real surface of a built or scanned thing is inside something that is already there: a pipe is thinner than the boxes above can tell
export function buried(w,o,n=36,most=.1){const T=o.G.T,m=o.G.n,c=o.c,k=o.k,r=o.r,lim=Math.ceil(n*most);if(m<4)return false;const Q=around(w,o),F=w.floor&&!/rock|stone|boulder|root|stump|log|branch|moss|fern|grass/.test(o.G.name||o.by||'')?w.floor.f:null;if(!Q.length&&!F)return false;let bad=0;for(let i=0;i<n;i++){const t=Math.floor((i+.5)/n*m)*9,a=i%3*3,x=(T[t+a]-c[0])*k,y=(T[t+a+1]-c[1])*k,z=(T[t+a+2]-c[2])*k,px=o.x+(r?r[0]*x+r[3]*y+r[6]*z:x),py=o.y+(r?r[1]*x+r[4]*y+r[7]*z:y),pz=o.z+(r?r[2]*x+r[5]*y+r[8]*z:z);if(F&&py-F(px,pz)<-.035&&++bad>=lim)return true;
    for(const q of Q){if(Math.abs(px-q.x)>q.ex||Math.abs(py-q.y)>q.ey||Math.abs(pz-q.z)>q.ez)continue;B_.d=.2;B_.o=null;w._try(q,px,py,pz,B_);if(B_.d<-.016){if(++bad>=lim)return true;break}}}return false}
// ---- places for people, creatures, doors and things to pick up
export class Placer{
  constructor(b,nav,start,r){this.b=b;this.w=b.w;this.nav=nav;this.start=start;this.r=r;this.flow=nav.flow(start);this.used=[];this.mx=0;const c=this.all=[];for(let k=0;k<this.flow.length;k++)if(this.flow[k]!==FAR){c.push(k);if(this.flow[k]>this.mx)this.mx=this.flow[k]}this.log=[]}
  // the four questions. rad: room it needs around it, h: how tall it is. Returns '' when the place is good
  why(p,{rad=.3,h=1.6,sep=1.2,wet=false}={}){const S=this.b.size-.4,w=this.w;if(![p.x,p.y,p.z].every(Number.isFinite))return'not a place';if(Math.abs(p.x)>S||Math.abs(p.z)>S)return'out of bounds';if(!wet&&w.waterY!=null&&p.y<w.waterY-.02&&!this.b.L.p.pool&&!this.b.L.p.flood)return'under water';const k=this.nav.near(p.x,p.z,p.y,4);if(k<0||this.flow[k]===FAR)return'cannot be reached';const f=w.floorY(p.x,p.y+.5,p.z,3);if(f==null||Math.abs(f-p.y)>.22)return'not on the floor';if(w.closest(p.x,p.y+.36,p.z).d<Math.min(rad,.2))return'overlap';for(let y=rad+.16;y<=h;y+=.35)if(w.closest(p.x,p.y+y,p.z).d<rad)return'overlap';for(const u of this.used)if(Math.abs(u.y-p.y)<2&&Math.hypot(u.x-p.x,u.z-p.z)<sep+(u.r||0))return'too close to another';return''}
  // n places between two shares of the longest walk; the test gets looser before anything is given up, and never stops checking the four questions
  find(n,o={}){const out=[],{lo=0,hi=1,far=null,fd=0,own=0,score=null}=o,r=this.r,A=this.all;for(let pass=0;pass<4&&out.length<n;pass++){const a=lo*(1-pass*.3)*this.mx,b=Math.min(1,hi+pass*.25)*this.mx,q={...o,sep:(o.sep??1.2)*(1-pass*.24)},F=fd*(1-pass*.3);for(let t=0;t<260&&out.length<n;t++){let k=A[Math.floor(r()*A.length)];if(score){let bs=-1e9;for(let i=0;i<9;i++){const c=A[Math.floor(r()*A.length)],v=score(this.nav.pos(c,q0),this.flow[c]/this.mx);if(v>bs){bs=v;k=c}}}const d=this.flow[k];if(d<a||d>b)continue;const p=this.nav.pos(k,new V());if(far&&p.distanceTo(far)<F)continue;if(o.ok&&!o.ok(p))continue;if(this.why(p,q))continue;out.push(p);this.used.push({x:p.x,y:p.y,z:p.z,r:own})}}
    // safe fallback: next to where the players arrive, still checked
    for(let R=2;out.length<n&&R<40;R++){const d=[...A].filter(k=>this.flow[k]===R*2);for(const k of d){if(out.length>=n)break;const p=this.nav.pos(k,new V());if(this.why(p,{...o,sep:.6}))continue;out.push(p);this.used.push({x:p.x,y:p.y,z:p.z,r:own});this.log.push('fallback')}}return out}
  // a door against a wall: solid wall behind all of it, room in front, and a way to get there
  door(s){const w=this.w,nx=Math.sin(s.ry),nz=Math.cos(s.ry),tx=nz,tz=-nx;for(const u of [-.72,-.36,0,.36,.72])for(const y of [.25,1.1,2.2]){const x=s.x+tx*u,z=s.z+tz*u,Y=s.y+y;if(w.closest(x-nx*.09,Y,z-nz*.09).d>-.02)return'no wall behind it';if(w.closest(x+nx*.2,Y,z+nz*.2).d<.13)return'something in the way'}
    for(const u of [-.45,0,.45])for(const y of [.4,1.1,1.9]){const t=w.cast(s.x+tx*u+nx*1.1,s.y+y,s.z+tz*u+nz*1.1,-nx,0,-nz,1.3,.01);if(t<0||t<1.02)return'something in the way'}
    for(const g of [.5,.9,1.3])for(const y of [.5,1.2])if(w.closest(s.x+nx*g,s.y+y,s.z+nz*g).d<.3)return'no room in front';const f=w.floorY(s.x+nx*.5,s.y+1,s.z+nz*.5,2);if(f==null||Math.abs(f-s.y)>.12)return'not on the floor';const k=this.nav.near(s.x+nx*.8,s.z+nz*.8,s.y,2);if(k<0||this.flow[k]===FAR)return'cannot be reached';s.d=this.flow[k];return''}
}
