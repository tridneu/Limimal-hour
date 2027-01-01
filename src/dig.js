// Maps that are dug out of solid rock: a grid of metre squares, each with a floor and a ceiling of its own. Rooms of any size and height, pits, ramps,
// crawl ways and shafts are cut out of it, and walls stand wherever two heights meet. Every level digs its own map with these tools (src/places.js).
import {rects} from './maps.js';import P from './props2.js';import {tryPiece} from './spawn.js';
const D=[[1,0],[-1,0],[0,1],[0,-1]],W_=.26;
export class Dig{
  // N: squares along a side, all of S metres. turn: 0..7, the whole map turned and mirrored, so that no two games look the same
  constructor(b,N,sets,{S=1,turn=0}={}){this.b=b;this.N=N;this.S=S;this.o=-N*S/2;this.sets=sets;this.q=turn&3;this.m=turn>>2&1;const k=N*N;this.f=new Float32Array(k);this.c=new Float32Array(k);this.id=new Uint8Array(k);this.fl=new Uint8Array(k);this.solid=new Uint8Array(k).fill(1);this.hole=new Uint8Array(k);this.busy=new Uint8Array(k);this.pool=new Uint8Array(k);this.y=0;this.S_=[];this.rooms=[];this.links=[];this.v=null;this.skirt=0}
  // ---- turned and mirrored coordinates. Everything a map asks for goes through these
  p(x,z){if(this.m)x=-x;for(let i=0;i<this.q;i++)[x,z]=[z,-x];return[x,z]}
  inv(x,z){for(let i=0;i<this.q;i++)[x,z]=[-z,x];return[this.m?-x:x,z]}
  a(ry){if(this.m)ry=-ry;return ry+this.q*Math.PI/2}
  R(x,z,w,d){const [a,c]=this.p(x,z),[e,g]=this.p(x+w,z+d);return[Math.min(a,e),Math.min(c,g),Math.abs(e-a),Math.abs(g-c)]}
  x(i){return this.o+(i+.5)*this.S}
  k(x,z){const i=Math.floor((x-this.o)/this.S+1e-6),j=Math.floor((z-this.o)/this.S+1e-6);return i<0||j<0||i>=this.N||j>=this.N?-1:j*this.N+i}
  // everything sits on whole squares, and is rounded before the map is turned: so every turn of it is the same map
  sn(x,z,w,d){const r=v=>Math.floor(v+.501);return[r(x),r(z),Math.max(1,r(w)),Math.max(1,r(d))]}
  each(x,z,w,d,f){[x,z,w,d]=this.sn(x,z,w,d);const [X,Z,w2,d2]=this.R(x,z,w,d),N=this.N,i0=Math.round((X-this.o)/this.S),j0=Math.round((Z-this.o)/this.S),i1=i0+Math.round(w2/this.S),j1=j0+Math.round(d2/this.S);for(let j=Math.max(1,j0);j<Math.min(N-1,j1);j++)for(let i=Math.max(1,i0);i<Math.min(N-1,i1);i++)f(j*N+i,i,j)}
  // ---- digging. x,z: the low corner in metres, w,d: size, y: floor, h: room height, s: which set of surfaces
  room(x,z,w,d,{y=0,h=2.8,s=0,keep=0,name=''}={}){this.each(x,z,w,d,k=>{if(keep&&!this.solid[k])return;this.solid[k]=0;this.f[k]=y;this.c[k]=y+h;this.id[k]=s;this.fl[k]=0;this.hole[k]=0;this.busy[k]=0});const r={x,z,w,d,y,h,s,name,cx:x+w/2,cz:z+d/2};this.rooms.push(r);return r}
  // changes only the floor or only the ceiling of what is already dug
  floor(x,z,w,d,y,s){this.each(x,z,w,d,k=>{if(this.solid[k])return;this.f[k]=y;if(s!=null)this.id[k]=s})}
  // a way through below a raised floor: the floor stays up there as a slab
  under(x,z,w,d,y,top,m,m2){this.floor(x,z,w,d,y);this.box(m,x+w/2,top-.16,z+d/2,w,.32,d,{skip:['-y']});this.box(m2||m,x+w/2,top-.33,z+d/2,w,.02,d,{nc:2,skip:['+y']})}
  ceil(x,z,w,d,y){this.each(x,z,w,d,k=>{if(!this.solid[k])this.c[k]=y})}
  fill(x,z,w,d){this.each(x,z,w,d,k=>{this.solid[k]=1})}
  // no floor at all: y says how far down its walls are drawn
  abyss(x,z,w,d,y=-34){this.each(x,z,w,d,k=>{this.solid[k]=0;this.f[k]=y;this.hole[k]=1;this.fl[k]=2})}
  // a passage along the points given, w wide
  hall(pts,w=2,o={}){for(let i=1;i<pts.length;i++){const [a,c]=pts[i-1],[e,g]=pts[i],h=w/2;this.room(Math.min(a,e)-h,Math.min(c,g)-h,Math.abs(e-a)+w,Math.abs(g-c)+w,{keep:1,...o})}}
  // a slope or stairs from (x,z) on, along +x -x +z -z (d: 0..3), l long and w wide, from y0 to y1. o.steps: stairs
  ramp(x,z,d,l,w,y0,y1,o={}){const [dx,dz]=D[d];let X,Z,W,L;if(l>0&&w>0){[X,Z,W,L]=this.sn(dx<0?x-l:dx?x:x-w/2,dz<0?z-l:dz?z:z-w/2,dx?l:w,dx?w:l);/* the slope itself lies exactly where it was dug */l=dx?W:L;w=dx?L:W;x=dx<0?X+W:dx?X:X+W/2;z=dz<0?Z+L:dz?Z:Z+L/2}else return this;const lo=Math.min(y0,y1),hi=Math.max(y0,y1),h=o.h||2.8;this.each(X,Z,W,L,k=>{this.solid[k]=0;this.f[k]=lo-(o.thin?0:.0);this.c[k]=o.flat?hi+h:hi+h;this.id[k]=o.s||0;this.fl[k]=1;this.busy[k]=1;this.hole[k]=0});this.S_.push({x,z,dx,dz,l,w,y0,y1,...o,h});return this}
  // hideaways: a small room in the middle of the rock, and the only way in is on your belly. n of them, as far apart as they will go
  dens(n,{s=5,c=0xffd098,i=.7}={}){const {N,solid,b}=this,g=b.rng,out=this.den=[],free=(x0,z0,x1,z1)=>{for(let j=z0;j<=z1;j++)for(let a=x0;a<=x1;a++)if(a<1||j<1||a>=N-1||j>=N-1||!solid[j*N+a])return false;return true};
    for(let t=0;t<4000&&out.length<n;t++){const w=g.int(3,4),l=g.int(3,4),x=g.int(2,N-7),z=g.int(2,N-7);if(out.some(o=>Math.hypot(o.i-x,o.j-z)<(t<2500?30:14))||!free(x-1,z-1,x+w,z+l))continue;const [dx,dz]=D[g.int(0,3)],mx=x+(w>>1),mz=z+(l>>1);let a=dx>0?x+w:dx<0?x-1:mx,e=dz>0?z+l:dz<0?z-1:mz,L=0;const C=[];
      for(;L<11;L++,a+=dx,e+=dz){if(a<1||e<1||a>=N-1||e>=N-1){L=99;break}const k=e*N+a;if(!solid[k])break;if(L&&(!solid[k+(dx?N:1)]||!solid[k-(dx?N:1)])){L=99;break}C.push(k)}if(L<3||L>10)continue;const k=e*N+a;if(this.fl[k]||this.hole[k]||this.busy[k]||this.c[k]-this.f[k]<2)continue;
      /* where it comes out there has to be somewhere to stand */const q=k+dx+dz*N;if(solid[q]||this.fl[q]||this.f[q]!==this.f[k])continue;const y=this.f[k],cut=(k,h,v)=>{solid[k]=0;this.f[k]=y;this.c[k]=y+h;this.id[k]=v;this.fl[k]=this.hole[k]=this.busy[k]=0};for(const k of C)cut(k,.95,s);for(let j=z;j<z+l;j++)for(let a=x;a<x+w;a++)cut(j*N+a,2.15,this.id[k]);
      const X=this.o+(x+w/2)*this.S,Z=this.o+(z+l/2)*this.S;out.push({i:x,j:z,x:X,z:Z,y});b.bulb(X,y+1.85,Z,c,i,5,{flicker:g()<.5});b.tube('plastic',[[X,y+2.15,Z],[X,y+1.88,Z]],.01,{nc:1,c:0x111111})}return out}
  // ---- pieces that are put in by hand, in the map's own directions
  at(x,y,z,ry=0){const [a,c]=this.p(x,z);this.b.at(a,y,c,this.a(ry));return this}
  end(){this.b.end()}
  box(m,x,y,z,sx,sy,sz,o={}){const [a,c]=this.p(x,z),t=this.q&1;this.b.box(m,a,y,c,t?sz:sx,sy,t?sx:sz,o);return this}
  // a thin wall inside a room, from one point to another along x or z. gaps: [[from,to,height]] doorways in it, in metres along it
  part(x0,z0,x1,z1,y,h,{m,t=.15,gaps=[],trim,base=0}={}){const s=this.sets[0],M=m||s.w,ax=Math.abs(x1-x0)>Math.abs(z1-z0),a=ax?Math.min(x0,x1):Math.min(z0,z1),e=ax?Math.max(x0,x1):Math.max(z0,z1),B=(u,v,y0,y1)=>{if(v-u<.02||y1-y0<.02)return;const c=(u+v)/2;ax?this.box(M,c,(y0+y1)/2,z0,v-u,y1-y0,t):this.box(M,x0,(y0+y1)/2,c,t,y1-y0,v-u);if(trim&&y0<=y+.01)ax?this.box(trim,c,y+.06,z0,v-u,.12,t+.03,{nc:2}):this.box(trim,x0,y+.06,c,t+.03,.12,v-u,{nc:2})};let u=a;for(const [g0,g1,gh=2.1,gy=0] of gaps.slice().sort((p,q)=>p[0]-q[0])){B(u,a+g0,y+base,y+h);if(gy)B(a+g0,a+g1,y,y+gy);B(a+g0,a+g1,y+gy+gh,y+h);u=a+g1}B(u,e,y+base,y+h)}
  piece(x,y,z,ry,f,o){const [a,c]=this.p(x,z);return tryPiece(this.b,()=>{this.b.at(a,y,c,this.a(ry));f(this.b);this.b.end()},{keep:this.b.keepOut,...o})}
  prop(n,x,y,z,ry=0,o){return this.piece(x,y,z,ry,b=>P[n](b,b.rng),o)}
  // ---- what the level builder wants to know
  home(x,y,z){const k=this.k(x,z);if(k<0||this.solid[k])return false;return y>this.f[k]-(this.fl[k]===1?.6:.1)&&y<this.c[k]+(this.sets[this.id[k]]?.c===null?14:.3)}
  open_(x,z){const k=this.k(x,z);return k>=0&&!this.solid[k]&&this.fl[k]!==2}
  // a passage no wider than two metres: nothing is left standing in the middle of it
  slim(i,j){const {N,solid:S}=this,o=(a,e)=>a<1||e<1||a>=N-1||e>=N-1||S[e*N+a]?1:0;const w=(dx,dz)=>{let n=1;for(const s of [1,-1])for(let u=1;u<3&&!o(i+dx*u*s,j+dz*u*s);u++)n++;return n};return Math.min(w(1,0),w(0,1))<3}
  // does something this deep still leave room to walk past it, against this wall?
  past(s,deep){const k=this.k(s.x-s.a[0]*.5,s.z-s.a[1]*.5);if(k<0)return false;const i=k%this.N,j=k/this.N|0;let n=0;for(;n<4;n++){const a=i-s.a[0]*n,e=j-s.a[1]*n;if(a<1||e<1||a>=this.N-1||e>=this.N-1||this.solid[e*this.N+a])break}return n-deep>=1.3}
  cells(){const r=[],N=this.N;for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const k=j*N+i;if(this.solid[k]||this.fl[k]||this.c[k]-this.f[k]<2||this.slim(i,j))continue;r.push([this.x(i),this.x(j),i,j,this.f[k],this,this.c[k]-this.f[k]])}return r}
  doorways(){return[]}
  wallSpots(){return this.ws||[]}
  // ---- and now as walls, floors and ceilings
  build(){const {b,N,S,f,c,solid,fl,id,sets}=this,ws=this.ws=[],R_=v=>Math.round(v*100)/100;
    // floors and ceilings, as few pieces as possible
    const G=new Map(),C=new Map();for(let k=0;k<N*N;k++){if(solid[k])continue;/* under a slope as well: nobody who crawls in below it may find nothing there */if(fl[k]!==2){const q=R_(f[k])+'|'+id[k];(G.get(q)||G.set(q,new Set()).get(q)).add(k)}const q=R_(c[k])+'|'+id[k];(C.get(q)||C.set(q,new Set()).get(q)).add(k)}
    for(const [q,T] of G){const [y,s]=q.split('|').map(Number),M=sets[s]||sets[0];for(const [i,j,w,h] of rects(N,(i,j)=>T.has(j*N+i)))b.box(M.f,this.o+(i+w/2)*S,y-.2,this.o+(j+h/2)*S,w*S,.4,h*S,{skip:['-y','+x','-x','+z','-z'],c:M.fc})}
    // a pit has a bottom as well, so far down that you only learn about it when you land
    {const B=new Map();for(let k=0;k<N*N;k++)if(!solid[k]&&fl[k]===2){const q=R_(f[k])+'|'+id[k];(B.get(q)||B.set(q,new Set()).get(q)).add(k)}for(const [q,T] of B){const [y,s]=q.split('|').map(Number),M=sets[s]||sets[0];for(const [i,j,w,h] of rects(N,(i,j)=>T.has(j*N+i)))b.box(M.f,this.o+(i+w/2)*S,y-1,this.o+(j+h/2)*S,w*S+.4,2,h*S+.4,{skip:['-y','+x','-x','+z','-z'],c:[.09,.09,.09]})}}
    for(const [q,T] of C){const [y,s]=q.split('|').map(Number),M=sets[s]||sets[0];if(M.c===null)continue;for(const [i,j,w,h] of rects(N,(i,j)=>T.has(j*N+i)))b.box(M.c||M.w,this.o+(i+w/2)*S,y+.15,this.o+(j+h/2)*S,w*S,.3,h*S,{skip:['+y','+x','-x','+z','-z'],c:M.cc})}
    // walls: every edge between two squares, joined up along straight lines
    const face=(d,l,a,e,y0,y1,s,w)=>{const M=sets[s]||sets[0],[dx,dz]=D[d],len=(e-a)*S,mid=this.o+(a+e)/2*S,at=this.o+l*S,cx=dx?at+dx*W_/2:mid,cz=dx?mid:at+dz*W_/2,sk=dx>0?['+x','-z','+z']:dx<0?['-x','-z','+z']:dz>0?['+z','-x','+x']:['-z','-x','+x'],put=(u,v,c_)=>b.box(M.w,cx,(u+v)/2,cz,dx?W_:len,v-u,dx?len:W_,{skip:[...sk,'-y','+y'],c:c_??M.wc});
        // far down in a shaft there is less and less of it to see
        if(y0<-9&&y1>y0+9){let v=y1;for(let n=0;v>y0;n++){const u=Math.max(y0,v-(n?5:6)),q=Math.max(.04,.9-n*.2);put(u,v,[q,q,q]);v=u}}else put(y0,y1);
        if(w&&M.trim){const t=M.trim;b.box(t,cx-dx*(W_/2+.012),y0+.06,cz-dz*(W_/2+.012),dx?.03:len,.12,dx?len:.03,{nc:2,c:M.tc})}if(w&&M.rail&&y1-y0>2)b.box(M.trim||M.w,cx-dx*(W_/2+.014),y0+M.rail,cz-dz*(W_/2+.014),dx?.035:len,.07,dx?len:.035,{nc:2,c:M.tc});if(w&&M.low&&y1-y0>1.6)b.box(M.low[0],cx-dx*(W_/2+.006),y0+M.low[1]/2,cz-dz*(W_/2+.006),dx?.012:len,M.low[1],dx?len:.012,{nc:2,c:M.low[2]})};
    for(let d=0;d<4;d++){const [dx,dz]=D[d];for(let l=0;l<N;l++){let run=null;const flush=e=>{if(!run)return;for(const [y0,y1,w] of run.F)face(d,run.at,run.a,e,y0,y1,run.s,w);if(run.spot){const n=Math.floor((e-run.a)*S/1.5);for(let t=0;t<n;t++){const u=this.o+run.a*S+((e-run.a)*S)*(t+.5)/n,at=this.o+run.at*S;ws.push({x:dx?at:u,y:run.y,z:dx?u:at,ry:Math.atan2(-dx,-dz),a:[dx,dz],pl:this,h:run.h})}}run=null};
        for(let t=0;t<=N;t++){const i=dx?l:t,j=dx?t:l,k=j*N+i;if(t===N||solid[k]){flush(t);continue}const X=i+dx,Z=j+dz,q=X<0||Z<0||X>=N||Z>=N?-1:Z*N+X,F=[];let sp=0;if(q<0||solid[q]){F.push([f[k]-(fl[k]?0:.02),c[k]+.02,1]);sp=!fl[k]&&c[k]-f[k]>2.25}else{if(f[q]>f[k]+.01)F.push([f[k]-.02,f[q]-.003-(fl[q]===1?0:0),0]);if(c[q]<c[k]-.01)F.push([c[q]+.003,c[k]+.02,0])}
          const key=F.map(v=>v.join()).join(';')+'|'+id[k]+'|'+sp;if(!F.length){flush(t);continue}if(run&&run.key!==key)flush(t);run??={a:t,at:l+(d===0||d===2?1:0),F,s:id[k],key,spot:sp,y:f[k],h:c[k]-f[k]}}}}
    // slopes and stairs
    for(const q of this.S_){const M=sets[q.s||0]||sets[0],L=q.l,ri=q.y1-q.y0,ang=Math.atan2(ri,L),H=Math.hypot(L,ri);this.at(q.x,q.y0,q.z,Math.atan2(q.dx,q.dz));if(q.steps){const n=Math.max(1,Math.round(Math.abs(ri)/.19)),e=L/n;for(let i=0;i<n;i++){const h=ri>0?ri*(i+1)/n:ri*i/n;b.box(q.m||M.f,0,h-(q.open?.09:Math.abs(h-Math.min(0,ri))/2+.1),(i+.5)*e,q.w,q.open?.18:Math.abs(h-Math.min(0,ri))+.2,e+.01,{skip:['-y']});b.box(q.nose||'steel',0,h-.018,ri>0?i*e+.012:(i+1)*e-.012,q.w,.036,.03,{nc:2,c:q.noseC??0x8a8a84})}}else b.box(q.m||M.f,0,ri/2-.15/Math.cos(ang),L/2,q.w,.3,H,{rx:-ang,local:1,skip:['-y']});
      // the slope stands on something: closed below, all the way along
      if(!q.steps&&!q.open){const lo=Math.min(0,ri),n=Math.max(1,Math.round(L/.5),Math.ceil(Math.abs(ri)/.2)),e=L/n;for(let i=0;i<n;i++){const t=Math.min(ri*i/n,ri*(i+1)/n)-.03;if(t-lo<.06)continue;b.box(q.side||M.w,0,(t+lo-.04)/2,(i+.5)*e,q.w-.05,t-lo+.04,e+.002,{skip:['-y','+y']})}}if(q.slopeC){const y=q.h;b.box(M.c||M.w,0,ri/2+y+.12/Math.cos(ang),L/2,q.w,.24,H,{rx:-ang,local:1,skip:['+y']})}this.end()}
    // what everybody else has to know
    b.plan=this;b.w.base=null;b.noBase=1;let top=-99,bot=99;for(let k=0;k<N*N;k++)if(!solid[k]){if(c[k]>top)top=c[k];if(fl[k]!==2&&f[k]<bot)bot=f[k]}b.top=top;b.low=Math.max(bot-.3,-14);b.navTop=(x,z)=>{const k=this.k(x,z);return k<0||solid[k]?bot:c[k]-.22};b.navBottom=bot-.4;b.navOk=(x,z)=>this.open_(x,z);b.tile=22;b.storey=6;return this}
  // bare bulbs on a wire
  bulbs(r,{step=5,c=0xffc080,i=.9,R=8,drop=.55,flick=.2,skip=0}={}){const b=this.b,g=b.rng,n=Math.max(1,Math.round(r.w/step)),m=Math.max(1,Math.round(r.d/step));for(let a=0;a<n;a++)for(let e=0;e<m;e++){if(g()<skip)continue;const [X,Z]=this.p(r.x+(a+.5)*r.w/n,r.z+(e+.5)*r.d/m),k=this.k(X,Z);if(k<0||this.solid[k])continue;const y=this.c[k],d=Math.min(drop,(y-this.f[k])*.35);b.box('plastic',X,y-d/2,Z,.015,d,.015,{nc:1,c:0x111111});b.bulb(X,y-d-.05,Z,c,i,R,{flicker:g()<flick,s:.1})}}
  // pipes along the walls of what has been dug, some overhead and some at knee height
  pipes(n,{m=['rust','steel','greenmetal'],r0=.05,r1=.16}={}){const b=this.b,g=b.rng,W=this.ws;for(let i=0;i<n&&W.length;i++){const s=g.pick(W),[dx,dz]=s.a,tx=-dz,tz=dx;let a=0,e=0;for(const q of [1,-1])for(let u=.5;u<16;u+=.5){const k=this.k(s.x-dx*.3+tx*q*u,s.z-dz*.3+tz*q*u),o=this.k(s.x+dx*.3+tx*q*u,s.z+dz*.3+tz*q*u);if(k<0||o<0||this.solid[k]||!this.solid[o]||Math.abs(this.f[k]-s.y)>.01||Math.abs(this.c[k]-s.y-s.h)>.01)break;q>0?a=u:e=u}if(a+e<2)continue;const r=g.range(r0,r1),y=s.y+(g()<.75?Math.min(s.h-.2,3.4)-g()*.45:g.range(.15,.4)),o=r+.05,P=u=>[s.x-dx*o+tx*u,y,s.z-dz*o+tz*u];b.tube(g.pick(m),[P(-e),P(a)],r,{seg:9});for(let u=-e+.6;u<a;u+=2.4)b.box('steel',s.x-dx*o/2+tx*u,y,s.z-dz*o/2+tz*u,Math.abs(dx)*o+.05,.05+r,Math.abs(dz)*o+.05,{nc:2,c:0x5a5650})}}
  // ---- lamps. Square panels set into a ceiling every `step` metres
  panels(r,{step=3.6,size=[1.2,1.2],c=0xfff1c4,i=1.3,R=8.5,dead=.12,flick=.08,skip=0,bare}={}){const b=this.b,g=b.rng,n=Math.max(1,Math.round(r.w/step)),m=Math.max(1,Math.round(r.d/step));for(let a=0;a<n;a++)for(let e=0;e<m;e++){if(g()<skip)continue;const x=r.x+(a+.5)*r.w/n,z=r.z+(e+.5)*r.d/m,[X,Z]=this.p(x,z),k=this.k(X,Z);if(k<0||this.solid[k])continue;const y=this.c[k],t=this.q&1,o=Math.max(...size)/2-.05;if([[o,0],[-o,0],[0,o],[0,-o]].some(([u,v])=>{const q=this.k(X+u,Z+v);return q<0||this.solid[q]||Math.abs(this.c[q]-y)>.02}))continue;b.panel(X,y,Z,t?size[1]:size[0],t?size[0]:size[1],c,i,Math.max(R,(y-this.f[k])*2.1),{dead:g()<dead,flicker:g()<flick,bare})}}
}
