// Static collision world. Everything solid is a signed-distance primitive in a spatial grid, so hands, bodies,
// monsters, line-of-sight and the anti-cheat all test against exactly the same geometry.
const CELL=2, MARGIN=.7;
export const SURF={soft:0,hard:1,metal:2,wood:3,wet:4,snow:5};
export class World{
  constructor(size,yMin=-40,yMax=80){this.size=size;this.n=Math.ceil(size*2/CELL)+2;this.cells=new Array(this.n*this.n);this.p=[];this.floor=null;this.ceil=null;this.waterY=null;this.base=null;this.yMin=yMin;this.yMax=yMax;this.hit={d:MARGIN,nx:0,ny:1,nz:0,s:0};this.stamp=0}
  _cell(x){return Math.max(0,Math.min(this.n-1,Math.floor((x+this.size)/CELL)+1))}
  _add(o,ex,ez){o.id=this.p.length;o.mark=0;this.p.push(o);const a=this._cell(o.x-ex-MARGIN),b=this._cell(o.x+ex+MARGIN),c=this._cell(o.z-ez-MARGIN),d=this._cell(o.z+ez+MARGIN);for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)(this.cells[i*this.n+j]??=[]).push(o);return o}
  box(x,y,z,hx,hy,hz,rot=null,s=1){ // rot: column-major 3x3 (local->world) or null
    let ex=hx,ey=hy,ez=hz;if(rot){ex=Math.abs(rot[0])*hx+Math.abs(rot[3])*hy+Math.abs(rot[6])*hz;ey=Math.abs(rot[1])*hx+Math.abs(rot[4])*hy+Math.abs(rot[7])*hz;ez=Math.abs(rot[2])*hx+Math.abs(rot[5])*hy+Math.abs(rot[8])*hz}
    return this._add({t:0,x,y,z,hx,hy,hz,r:rot,s,ey,ex,ez},ex,ez)}
  cyl(x,y,z,r,hy,s=1){return this._add({t:1,x,y,z,hx:r,hy,hz:r,r:null,s,ex:r,ey:hy,ez:r},r,r)}
  sph(x,y,z,r,s=1,sy=1){return this._add({t:2,x,y,z,hx:r,hy:r*sy,hz:r,r:null,s,ex:r,ey:r*sy,ez:r},r,r)}
  // heightfields: {f:(x,z)=>y, s}
  setFloor(f,s=0){this.floor={f,s}} setCeil(f,s=1){this.ceil={f,s}}
  closest(px,py,pz){const h=this.hit;h.d=MARGIN;h.nx=0;h.ny=1;h.nz=0;h.s=0;const L=this.cells[this._cell(px)*this.n+this._cell(pz)];
    if(L)for(let i=0;i<L.length;i++){const o=L[i],dx=px-o.x,dy=py-o.y,dz=pz-o.z;if(Math.abs(dy)>o.ey+h.d||Math.abs(dx)>o.ex+h.d||Math.abs(dz)>o.ez+h.d)continue;
      if(o.t===0){const r=o.r;let x=dx,y=dy,z=dz;if(r){x=r[0]*dx+r[1]*dy+r[2]*dz;y=r[3]*dx+r[4]*dy+r[5]*dz;z=r[6]*dx+r[7]*dy+r[8]*dz}
        const qx=Math.abs(x)-o.hx,qy=Math.abs(y)-o.hy,qz=Math.abs(z)-o.hz;let d,a=0,b=0,c=0;
        if(qx>0||qy>0||qz>0){const mx=qx>0?qx:0,my=qy>0?qy:0,mz=qz>0?qz:0;d=Math.sqrt(mx*mx+my*my+mz*mz);if(d>=h.d)continue;a=mx/d*(x<0?-1:1);b=my/d*(y<0?-1:1);c=mz/d*(z<0?-1:1)}
        else{if(qx>qy&&qx>qz){d=qx;a=x<0?-1:1}else if(qy>qz){d=qy;b=y<0?-1:1}else{d=qz;c=z<0?-1:1}if(d>=h.d)continue}
        h.d=d;h.s=o.s;if(r){h.nx=r[0]*a+r[3]*b+r[6]*c;h.ny=r[1]*a+r[4]*b+r[7]*c;h.nz=r[2]*a+r[5]*b+r[8]*c}else{h.nx=a;h.ny=b;h.nz=c}
      }else if(o.t===1){const rr=Math.sqrt(dx*dx+dz*dz)||1e-6,qr=rr-o.hx,qy=Math.abs(dy)-o.hy;let d,a=0,b=0;if(qr>0||qy>0){const mr=qr>0?qr:0,my=qy>0?qy:0;d=Math.sqrt(mr*mr+my*my);if(d>=h.d)continue;a=mr/d;b=my/d*(dy<0?-1:1)}else{if(qr>qy){d=qr;a=1}else{d=qy;b=dy<0?-1:1}if(d>=h.d)continue}h.d=d;h.s=o.s;h.nx=dx/rr*a;h.ny=b;h.nz=dz/rr*a}
      else{const k=o.hx/o.hy,y=dy*k,l=Math.sqrt(dx*dx+y*y+dz*dz)||1e-6,d=(l-o.hx)*Math.min(1,1/k);if(d>=h.d)continue;h.d=d;h.s=o.s;let a=dx/l,b=y*k/l,c=dz/l;const m=Math.hypot(a,b,c);h.nx=a/m;h.ny=b/m;h.nz=c/m}}
    if(this.base!=null&&py-this.base<h.d){h.d=py-this.base;h.s=this.baseS||0;h.nx=0;h.ny=1;h.nz=0}
    if(this.floor){const f=this.floor.f,y=f(px,pz),e=.12,gx=(f(px+e,pz)-f(px-e,pz))/(2*e),gz=(f(px,pz+e)-f(px,pz-e))/(2*e),m=1/Math.sqrt(1+gx*gx+gz*gz),d=(py-y)*m;if(d<h.d){h.d=d;h.s=this.floor.s;h.nx=-gx*m;h.ny=m;h.nz=-gz*m}}
    if(this.ceil){const f=this.ceil.f,y=f(px,pz),e=.12,gx=(f(px+e,pz)-f(px-e,pz))/(2*e),gz=(f(px,pz+e)-f(px,pz-e))/(2*e),m=1/Math.sqrt(1+gx*gx+gz*gz),d=(y-py)*m;if(d<h.d){h.d=d;h.s=this.ceil.s;h.nx=gx*m;h.ny=-m;h.nz=gz*m}}
    return h}
  // Sphere cast by conservative advancement. Returns travel distance or -1 when nothing was hit; normal is left in this.hit
  cast(ox,oy,oz,dx,dy,dz,len,r){let t=0;for(let i=0;i<72;i++){const h=this.closest(ox+dx*t,oy+dy*t,oz+dz*t),d=h.d-r;if(d<.0015){if(h.nx*dx+h.ny*dy+h.nz*dz<0||t===0&&d<-.004)return t;t+=.01;if(t>len)return-1;continue}t+=d;if(t>=len)return-1}return-1}
  los(a,b,r=.02){const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=Math.hypot(dx,dy,dz);if(l<.01)return true;return this.cast(a.x,a.y,a.z,dx/l,dy/l,dz/l,l,r)<0}
  floorY(x,y,z,max=30){const t=this.cast(x,y,z,0,-1,0,max,.05);return t<0?null:y-t-.05}
}
