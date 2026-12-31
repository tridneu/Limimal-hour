// Static collision world. Everything solid is a signed-distance shape in a spatial grid, so hands, bodies, monsters,
// line of sight and the anti-cheat all test against exactly the same geometry. Shapes: 0 box, 1 turned shape (cylinders,
// cones, lamps: a profile spun round its axis), 2 ellipsoid, 3 scanned prop (a small distance grid made from its own mesh), 4 lumpy ball.
const CELL=2, MARGIN=.7;
export const SURF={soft:0,hard:1,metal:2,wood:3,wet:4,snow:5};
// ---- distance grids of the scanned props, see tools/colliders.mjs
let GRID=null,GP=null;
export const gridOf=n=>GRID?.[n]||null;
export function setGrids(buf){const n=new DataView(buf).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)));GRID={};let o=4+n;for(const [k,lo,dim,c] of h){const l=dim[0]*dim[1]*dim[2];GRID[k]={lo,dim,c,hi:lo.map((v,i)=>v+(dim[i]-1)*c),d:new Uint8Array(buf,o,l)};o+=l}}
export const loadGrids=()=>GP??=(GRID?Promise.resolve():fetch(new URL('../assets/props/colliders.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error('colliders');return r.arrayBuffer()}).then(setGrids).catch(e=>{GP=null;throw e}));
export const Q0=.16,QS=.002; // stored byte v means v*QS-Q0 metres
const g3=[0,0,0];
function grid(G,x,y,z){const {lo,dim,c,d}=G,X=dim[0],Y=dim[1];let u=(x-lo[0])/c,v=(y-lo[1])/c,w=(z-lo[2])/c;const a=u<0?0:u>X-1.001?X-1.001:u,b=v<0?0:v>Y-1.001?Y-1.001:v,e=w<0?0:w>dim[2]-1.001?dim[2]-1.001:w,i=a|0,j=b|0,k=e|0,p=a-i,q=b-j,r=e-k,o=i+X*(j+Y*k),s=X*Y;
  const d0=d[o],d1=d[o+1],d2=d[o+X],d3=d[o+X+1],d4=d[o+s],d5=d[o+s+1],d6=d[o+s+X],d7=d[o+s+X+1],m0=d0+(d1-d0)*p,m1=d2+(d3-d2)*p,m2=d4+(d5-d4)*p,m3=d6+(d7-d6)*p,n0=m0+(m1-m0)*q,n1=m2+(m3-m2)*q;
  g3[0]=((d1-d0)*(1-q)+(d3-d2)*q)*(1-r)+((d5-d4)*(1-q)+(d7-d6)*q)*r;g3[1]=(m1-m0)*(1-r)+(m3-m2)*r;g3[2]=n1-n0;const val=(n0+(n1-n0)*r)*QS-Q0,ox=(u-a)*c,oy=(v-b)*c,oz=(w-e)*c;if(ox||oy||oz){const l=Math.hypot(ox,oy,oz);g3[0]=ox+g3[0]*1e-4;g3[1]=oy+g3[1]*1e-4;g3[2]=oz+g3[2]*1e-4;return l+Math.max(0,Math.min(val,.05))}return val}
export class World{
  constructor(size,yMin=-40,yMax=80){this.size=size;this.n=Math.ceil(size*2/CELL)+2;this.cells=new Array(this.n*this.n);this.p=[];this.dyn=[];this.floor=null;this.ceil=null;this.waterY=null;this.base=null;this.yMin=yMin;this.yMax=yMax;this.hit={d:MARGIN,nx:0,ny:1,nz:0,s:0,o:null}}
  _cell(x){return Math.max(0,Math.min(this.n-1,Math.floor((x+this.size)/CELL)+1))}
  _add(o){const r=o.r,[a,b,c]=o.ext;if(r){o.ex=Math.abs(r[0])*a+Math.abs(r[3])*b+Math.abs(r[6])*c;o.ey=Math.abs(r[1])*a+Math.abs(r[4])*b+Math.abs(r[7])*c;o.ez=Math.abs(r[2])*a+Math.abs(r[5])*b+Math.abs(r[8])*c}else{o.ex=a;o.ey=b;o.ez=c}o.tag=this.tag;if(this.stage){this.stage.push(o);return o}return this._put(o)}
  _put(o){o.id=this.p.length;this.p.push(o);const i0=this._cell(o.x-o.ex-MARGIN),i1=this._cell(o.x+o.ex+MARGIN),j0=this._cell(o.z-o.ez-MARGIN),j1=this._cell(o.z+o.ez+MARGIN);for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)(this.cells[i*this.n+j]??=[]).push(o);return o}
  // rot everywhere: column-major 3x3 (local->world) or null
  box(x,y,z,hx,hy,hz,rot=null,s=1){return this._add({t:0,x,y,z,hx,hy,hz,r:rot,s,ext:[hx,hy,hz]})}
  // pts: [r,y, r,y, ...] from the bottom of the axis to the top; sx stretches it sideways
  turn(x,y,z,pts,rot=null,s=1,sx=1){let R=0,a=1e9,b=-1e9;for(let i=0;i<pts.length;i+=2){R=Math.max(R,pts[i]);a=Math.min(a,pts[i+1]);b=Math.max(b,pts[i+1])}const m=(a+b)/2,h=(b-a)/2,P=Float32Array.from(pts,(v,i)=>i&1?v-m:v);if(m){if(rot){x+=rot[3]*m;y+=rot[4]*m;z+=rot[5]*m}else y+=m}return this._add({t:1,x,y,z,hx:R,hy:h,hz:R,pts:P,sx,r:rot,s,ext:[R*sx,h,R]})}
  cyl(x,y,z,r,hy,s=1,r2=r,rot=null){return this.turn(x,y,z,[0,-hy,r,-hy,r2,hy,0,hy],rot,s)}
  sph(x,y,z,r,s=1,sy=1){return this._add({t:2,x,y,z,hx:r,hy:r*sy,hz:r,r:null,s,ext:[r,r*sy,r]})}
  // f: radius factors on a 16 x 9 grid of directions (longitude, latitude)
  lump(x,y,z,r,s,sy,f){let m=1;for(const v of f)m=Math.max(m,v);return this._add({t:4,x,y,z,hx:r,hy:r*sy,hz:r,f,r:null,s,ext:[r*m,r*m*sy,r*m]})}
  prop(name,x,y,z,k,rot,s=1){const G=GRID?.[name];if(!G)return null;const c=G.lo.map((v,i)=>(v+G.hi[i])/2),h=G.lo.map((v,i)=>(G.hi[i]-v)/2*k),o=c.map(v=>v*k),R=rot;if(R){x+=R[0]*o[0]+R[3]*o[1]+R[6]*o[2];y+=R[1]*o[0]+R[4]*o[1]+R[7]*o[2];z+=R[2]*o[0]+R[5]*o[1]+R[8]*o[2]}else{x+=o[0];y+=o[1];z+=o[2]}return this._add({t:3,x,y,z,hx:h[0],hy:h[1],hz:h[2],G,c,k,r:R,s,ext:h})}
  // heightfields: {f:(x,z)=>y, s}
  setFloor(f,s=0){this.floor={f,s}} setCeil(f,s=1){this.ceil={f,s}}
  // distance and direction from a point to one shape; result in L3 (local) and returned
  _d(o,x,y,z,lim){const N=L3;
    if(o.t===0){const qx=Math.abs(x)-o.hx,qy=Math.abs(y)-o.hy,qz=Math.abs(z)-o.hz;if(qx>0||qy>0||qz>0){const mx=qx>0?qx:0,my=qy>0?qy:0,mz=qz>0?qz:0,d=Math.sqrt(mx*mx+my*my+mz*mz);if(d>=lim)return d;N[0]=mx/d*(x<0?-1:1);N[1]=my/d*(y<0?-1:1);N[2]=mz/d*(z<0?-1:1);return d}
      N[0]=N[1]=N[2]=0;if(qx>qy&&qx>qz){N[0]=x<0?-1:1;return qx}if(qy>qz){N[1]=y<0?-1:1;return qy}N[2]=z<0?-1:1;return qz}
    if(o.t===1){const X=x/o.sx,q=Math.sqrt(X*X+z*z)||1e-6,P=o.pts;let b=1e9,br=0,by=0,inside=false;for(let i=0;i<P.length-2;i+=2){const ax=P[i],ay=P[i+1],ex=P[i+2]-ax,ey=P[i+3]-ay,l=ex*ex+ey*ey;if((ay>y)!==(ay+ey>y)&&q<ax+ex*(y-ay)/ey)inside=!inside;if(l<1e-12||ax===0&&P[i+2]===0)continue;let t=((q-ax)*ex+(y-ay)*ey)/l;t=t<0?0:t>1?1:t;const dx=q-ax-ex*t,dy=y-ay-ey*t,d=dx*dx+dy*dy;if(d<b){b=d;br=dx;by=dy}}
      let d=Math.sqrt(b);const k=d>1e-7?(inside?-1:1)/d:0;N[0]=x/q/o.sx*br*k;N[1]=by*k;N[2]=z/q*br*k;return inside?-d:d}
    if(o.t===2){const a=o.hx,b=o.hy,k0=Math.sqrt((x*x+z*z)/(a*a)+y*y/(b*b))||1e-6,k1=Math.sqrt((x*x+z*z)/(a*a*a*a)+y*y/(b*b*b*b))||1e-6;const m=k1;N[0]=x/(a*a)/m;N[1]=y/(b*b)/m;N[2]=z/(a*a)/m;return k0*(k0-1)/k1}
    if(o.t===3){const c=o.c,d=grid(o.G,x/o.k+c[0],y/o.k+c[1],z/o.k+c[2])*o.k,l=Math.sqrt(g3[0]*g3[0]+g3[1]*g3[1]+g3[2]*g3[2])||1;N[0]=g3[0]/l;N[1]=g3[1]/l;N[2]=g3[2]/l;return d}
    {const Y=y*o.hx/o.hy,l=Math.sqrt(x*x+Y*Y+z*z)||1e-6,u=(Math.atan2(z,x)/6.283185+1)%1*16,v=Math.acos(Y/l)/3.14159265*8,i=u|0,j=Math.min(7,v|0),p=u-i,q=v-j,f=o.f,i2=(i+1)%16,R=o.hx*((f[j*16+i]*(1-p)+f[j*16+i2]*p)*(1-q)+(f[j*16+16+i]*(1-p)+f[j*16+16+i2]*p)*q),k=R/o.hx,a=o.hx*k,b=o.hy*k,k0=Math.sqrt((x*x+z*z)/(a*a)+y*y/(b*b))||1e-6,k1=Math.sqrt((x*x+z*z)/(a*a*a*a)+y*y/(b*b*b*b))||1e-6;N[0]=x/(a*a)/k1;N[1]=y/(b*b)/k1;N[2]=z/(a*a)/k1;return k0*(k0-1)/k1*.94}}
  _try(o,px,py,pz,h){const dx=px-o.x,dy=py-o.y,dz=pz-o.z;if(Math.abs(dy)>o.ey+h.d||Math.abs(dx)>o.ex+h.d||Math.abs(dz)>o.ez+h.d)return;const r=o.r,N=L3;let x=dx,y=dy,z=dz;if(r){x=r[0]*dx+r[1]*dy+r[2]*dz;y=r[3]*dx+r[4]*dy+r[5]*dz;z=r[6]*dx+r[7]*dy+r[8]*dz}const d=this._d(o,x,y,z,h.d);if(d>=h.d)return;h.d=d;h.s=o.s;h.o=o;const a=N[0],b=N[1],c=N[2];if(r){h.nx=r[0]*a+r[3]*b+r[6]*c;h.ny=r[1]*a+r[4]*b+r[7]*c;h.nz=r[2]*a+r[5]*b+r[8]*c}else{h.nx=a;h.ny=b;h.nz=c}}
  closest(px,py,pz){const h=this.hit;h.d=MARGIN;h.nx=0;h.ny=1;h.nz=0;h.s=0;h.o=null;const L=this.cells[this._cell(px)*this.n+this._cell(pz)];
    if(L)for(let i=0;i<L.length;i++)this._try(L[i],px,py,pz,h);
    // living things: upright or lying capsules that move, see main.js
    for(let i=0;i<this.dyn.length;i++){const o=this.dyn[i],ex=o.bx-o.ax,ey=o.by-o.ay,ez=o.bz-o.az,l=ex*ex+ey*ey+ez*ez;let t=l>1e-9?((px-o.ax)*ex+(py-o.ay)*ey+(pz-o.az)*ez)/l:0;t=t<0?0:t>1?1:t;const dx=px-o.ax-ex*t,dy=py-o.ay-ey*t,dz=pz-o.az-ez*t,m=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6,d=m-o.rad;if(d<h.d){h.d=d;h.s=0;h.o=o;h.nx=dx/m;h.ny=dy/m;h.nz=dz/m}}
    if(this.base!=null&&py-this.base<h.d&&!(this.pit&&this.pit(px,pz))){h.d=py-this.base;h.s=this.baseS||0;h.nx=0;h.ny=1;h.nz=0;h.o=null}
    if(this.floor){const f=this.floor.f,y=f(px,pz),e=.12,gx=(f(px+e,pz)-f(px-e,pz))/(2*e),gz=(f(px,pz+e)-f(px,pz-e))/(2*e),m=1/Math.sqrt(1+gx*gx+gz*gz),d=(py-y)*m;if(d<h.d){h.d=d;h.s=this.floor.s;h.nx=-gx*m;h.ny=m;h.nz=-gz*m;h.o=null}}
    if(this.ceil){const f=this.ceil.f,y=f(px,pz),e=.12,gx=(f(px+e,pz)-f(px-e,pz))/(2*e),gz=(f(px,pz+e)-f(px,pz-e))/(2*e),m=1/Math.sqrt(1+gx*gx+gz*gz),d=(y-py)*m;if(d<h.d){h.d=d;h.s=this.ceil.s;h.nx=gx*m;h.ny=-m;h.nz=gz*m;h.o=null}}
    return h}
  // Sphere cast by conservative advancement. Returns travel distance or -1 when nothing was hit; normal is left in this.hit
  cast(ox,oy,oz,dx,dy,dz,len,r){let t=0;for(let i=0;i<96;i++){const h=this.closest(ox+dx*t,oy+dy*t,oz+dz*t),d=h.d-r;if(d<.0015){if(h.nx*dx+h.ny*dy+h.nz*dz<0||t===0&&d<-.004)return t;t+=.01;if(t>len)return-1;continue}t+=d;if(t>=len)return-1}return-1}
  los(a,b,r=.02){const D=this.dyn;this.dyn=NONE;try{const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=Math.hypot(dx,dy,dz);if(l<.01)return true;return this.cast(a.x,a.y,a.z,dx/l,dy/l,dz/l,l,r)<0}finally{this.dyn=D}}
  floorY(x,y,z,max=30){const D=this.dyn;this.dyn=NONE;const t=this.cast(x,y,z,0,-1,0,max,.05);this.dyn=D;return t<0?null:y-t-.05}
}
const L3=[0,1,0],NONE=[];
