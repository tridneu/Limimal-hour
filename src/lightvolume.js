// Baked light volume: every lamp is ray-tested through the level, bounced a few times, and stored in a 3D texture that
// lights walls, props, players and monsters alike. That gives soft shadowed lighting at a cost a standalone headset can afford.
import * as THREE from '../vendor/three.module.js';
// how far it is to the nearest solid thing, on a fine grid: turned into soft shade in corners and under furniture
export function bakeDistance(world,{min,max},res=.28){const n=[0,1,2].map(k=>Math.ceil((max[k]-min[k])/res)+1),[X,Y,Z]=n,d=new Uint8Array(X*Y*Z).fill(255),at=(i,j,k)=>{const v=world.closest(min[0]+(i+.5)*res,min[1]+(j+.5)*res,min[2]+(k+.5)*res).d;return Math.max(0,Math.min(255,v/.7*255))};
  // look at every third point first: empty space needs no more than that
  const S=3;for(let k=0;k<Z;k+=S)for(let j=0;j<Y;j+=S)for(let i=0;i<X;i+=S){const c=world.closest(min[0]+(Math.min(X-1,i+1)+.5)*res,min[1]+(Math.min(Y-1,j+1)+.5)*res,min[2]+(Math.min(Z-1,k+1)+.5)*res).d;if(c>=.6999&&!world.floor)continue;for(let c2=k;c2<Math.min(Z,k+S);c2++)for(let b=j;b<Math.min(Y,j+S);b++)for(let a=i;a<Math.min(X,i+S);a++)d[a+X*(b+Y*c2)]=at(a,b,c2)}
  const t=new THREE.Data3DTexture(d,X,Y,Z);t.format=THREE.RedFormat;t.type=THREE.UnsignedByteType;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.wrapS=t.wrapT=t.wrapR=THREE.ClampToEdgeWrapping;t.needsUpdate=true;return{tex:t,min,size:n.map(v=>v*res)}}
export function bakeLight(world,B,opt){
  const {min,max}=B,R=opt.res||.5,O=R/2,nx=Math.ceil((max[0]-min[0])/R),ny=Math.max(3,Math.ceil((max[1]-min[1])/R)),nz=Math.ceil((max[2]-min[2])/R),ox=nx*2,oy=ny*2,oz=nz*2;
  const occ=new Uint8Array(ox*oy*oz),oi=(i,j,k)=>i+ox*(j+oy*k);
  for(const o of world.ghost?world.p.concat(world.ghost):world.p){if(o.nolight)continue;const e=.05,a=[o.x-o.ex-e,o.y-o.ey-e,o.z-o.ez-e],b=[o.x+o.ex+e,o.y+o.ey+e,o.z+o.ez+e];const i0=Math.max(0,Math.floor((a[0]-min[0])/O)),i1=Math.min(ox-1,Math.floor((b[0]-min[0])/O)),j0=Math.max(0,Math.floor((a[1]-min[1])/O)),j1=Math.min(oy-1,Math.floor((b[1]-min[1])/O)),k0=Math.max(0,Math.floor((a[2]-min[2])/O)),k1=Math.min(oz-1,Math.floor((b[2]-min[2])/O));
    const thin=Math.min(o.hx,o.hy,o.hz)<.045&&Math.max(o.hx,o.hy,o.hz)<.6;if(thin)continue;if(o.t===2&&!o.ext)o.ext=[o.hx,o.hy,o.hz];
    for(let k=k0;k<=k1;k++)for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){if(occ[oi(i,j,k)])continue;let x=min[0]+(i+.5)*O-o.x,y=min[1]+(j+.5)*O-o.y,z=min[2]+(k+.5)*O-o.z;
      if(o.r){const r=o.r,X=r[0]*x+r[1]*y+r[2]*z,Y=r[3]*x+r[4]*y+r[5]*z,Z=r[6]*x+r[7]*y+r[8]*z;x=X;y=Y;z=Z}if(o.t===0?Math.abs(x)<=o.hx+e&&Math.abs(y)<=o.hy+e&&Math.abs(z)<=o.hz+e:world._d(o,x,y,z,1)<(o.t===1?e*.6:0))occ[oi(i,j,k)]=1}}
  for(const [f,s] of [[world.floor,1],[world.ceil,-1]])if(f)for(let k=0;k<oz;k++)for(let i=0;i<ox;i++){const y=f.f(min[0]+(i+.5)*O,min[2]+(k+.5)*O);for(let j=0;j<oy;j++){const h=min[1]+(j+.5)*O;if(s>0?h<y-.05:h>y+.05)occ[oi(i,j,k)]=1}}
  const N=nx*ny*nz,col=new Float32Array(N*3),dir=new Float32Array(N*3),id=(i,j,k)=>i+nx*(j+ny*k);
  const blocked=(x,y,z)=>{const i=(x-min[0])/O|0,j=(y-min[1])/O|0,k=(z-min[2])/O|0;return i>=0&&j>=0&&k>=0&&i<ox&&j<oy&&k<oz&&occ[oi(i,j,k)]===1};
  const solid=new Uint8Array(N),off=new Float32Array(N*3);for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let c=0,X=0,Y=0,Z=0;for(let q=0;q<8;q++)if(occ[oi(i*2+(q&1),j*2+(q>>1&1),k*2+(q>>2))])c++;else{X+=(q&1)-.5;Y+=(q>>1&1)-.5;Z+=(q>>2)-.5}const q=id(i,j,k);solid[q]=c>5?1:0;
    // a cell cut by a wall or ceiling is measured from the middle of its open part
    if(c&&c<6){off[q*3]=X/(8-c)*O;off[q*3+1]=Y/(8-c)*O;off[q*3+2]=Z/(8-c)*O}}
  for(const L of B.lights){const r=L.r,i0=Math.max(0,Math.floor((L.x-r-min[0])/R)),i1=Math.min(nx-1,Math.floor((L.x+r-min[0])/R)),j0=Math.max(0,Math.floor((L.y-r-min[1])/R)),j1=Math.min(ny-1,Math.floor((L.y+r-min[1])/R)),k0=Math.max(0,Math.floor((L.z-r-min[2])/R)),k1=Math.min(nz-1,Math.floor((L.z+r-min[2])/R));
    for(let k=k0;k<=k1;k++)for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const q=id(i,j,k);if(solid[q])continue;const x=min[0]+(i+.5)*R+off[q*3],y=min[1]+(j+.5)*R+off[q*3+1],z=min[2]+(k+.5)*R+off[q*3+2],dx=L.x-x,dy=L.y-y,dz=L.z-z,d2=dx*dx+dy*dy+dz*dz,d=Math.sqrt(d2);if(d>r)continue;const w=1-d/r;let a=L.i*w*w*(3-2*w)*1.35/(d2*.2+.6);if(L.down)a*=(L.s?.05:.25)+1.1*Math.max(0,dy/(d+.01));
      const s=Math.min(48,Math.ceil(d/O*1.1));let lit=0;const P=L.s?4:1;
      // a glowing panel is seen from its four quarters, so shadows soften with distance the way they do under a real one
      for(let p=0;p<P;p++){const ax=dx+(P>1?((p&1)-.5)*L.s[0]*.8:0),az=dz+(P>1?((p>>1)-.5)*L.s[1]*.8:0);let ok=1;for(let t=1;t<s-1-(d<1?0:1);t++){const f=t/s;if(blocked(x+ax*f,y+dy*f,z+az*f)){ok=0;break}}lit+=ok}if(!lit)continue;a*=lit/P;
      col[q*3]+=a*L.c[0];col[q*3+1]+=a*L.c[1];col[q*3+2]+=a*L.c[2];dir[q*3]+=dx/d*a;dir[q*3+1]+=dy/d*a;dir[q*3+2]+=dz/d*a}}
  if(B.sun){const S=B.sun,l=Math.hypot(...S.d),dx=S.d[0]/l,dy=S.d[1]/l,dz=S.d[2]/l;for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const q=id(i,j,k);if(solid[q])continue;let x=min[0]+(i+.5)*R+off[q*3],y=min[1]+(j+.5)*R+off[q*3+1],z=min[2]+(k+.5)*R+off[q*3+2],lit=1;const st=O*1.25;for(let t=0;t<64;t++){x+=dx*st;y+=dy*st;z+=dz*st;if(y>max[1])break;if(blocked(x,y,z)){lit=0;break}}if(lit)for(let c=0;c<3;c++){col[q*3+c]+=S.c[c]*S.i;dir[q*3+c]+=[dx,dy,dz][c]*S.i}}}
  // ambient floor plus indirect bounce (diffusion through open space)
  const A=opt.ambient||[.02,.02,.02],alb=opt.bounce||[.6,.55,.5];let cur=new Float32Array(N*3),nxt=new Float32Array(N*3);const it=opt.bounces??9;
  for(let s=0;s<it;s++){for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const q=id(i,j,k);if(solid[q])continue;for(let c=0;c<3;c++){let a=0,n=0;const g=(p,ok)=>{n++;if(ok&&!solid[p])a+=cur[p*3+c]+col[p*3+c]*.8;else a+=(cur[q*3+c]+col[q*3+c]*.8)*alb[c]*.82};g(q-1,i>0);g(q+1,i<nx-1);g(q-nx,j>0);g(q+nx,j<ny-1);g(q-nx*ny,k>0);g(q+nx*ny,k<nz-1);nxt[q*3+c]=a/n*.93}}[cur,nxt]=[nxt,cur]}
  const T=new Uint16Array(N*4),D=new Uint8Array(N*4),hf=THREE.DataUtils.toHalfFloat,tmp=new Float32Array(N*3);
  for(let q=0;q<N;q++)for(let c=0;c<3;c++)tmp[q*3+c]=col[q*3+c]+cur[q*3+c]*.7+A[c];
  for(let pass=0;pass<2;pass++)for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const q=id(i,j,k);if(solid[q]!==1)continue;let n=0,a=[0,0,0],g=[0,0,0];for(const [p,ok] of [[q-1,i>0],[q+1,i<nx-1],[q-nx,j>0],[q+nx,j<ny-1],[q-nx*ny,k>0],[q+nx*ny,k<nz-1]])if(ok&&(solid[p]===0||solid[p]===2+(pass^1)&&pass)){n++;for(let c=0;c<3;c++){a[c]+=tmp[p*3+c];g[c]+=dir[p*3+c]}}if(n){solid[q]=2+pass;for(let c=0;c<3;c++){tmp[q*3+c]=a[c]/n;dir[q*3+c]=g[c]/n}}}
  let peak=0;for(let q=0;q<N;q++){const x=dir[q*3],y=dir[q*3+1],z=dir[q*3+2],l=Math.hypot(x,y,z)||1,lum=(tmp[q*3]+tmp[q*3+1]+tmp[q*3+2])/3,k=Math.min(.72,l/(lum+1e-4)*.8);T[q*4]=hf(tmp[q*3]);T[q*4+1]=hf(tmp[q*3+1]);T[q*4+2]=hf(tmp[q*3+2]);T[q*4+3]=hf(1);D[q*4]=x/l*k*127+128;D[q*4+1]=y/l*k*127+128;D[q*4+2]=z/l*k*127+128;D[q*4+3]=k*255;peak=Math.max(peak,lum)}
  const mk=(d,ty)=>{const t=new THREE.Data3DTexture(d,nx,ny,nz);t.format=THREE.RGBAFormat;t.type=ty;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.wrapS=t.wrapT=t.wrapR=THREE.ClampToEdgeWrapping;t.needsUpdate=true;return t};
  return{tex:mk(T,THREE.HalfFloatType),dir:mk(D,THREE.UnsignedByteType),min,size:[nx*R,ny*R,nz*R],lum:(x,y,z)=>{const i=Math.floor((x-min[0])/R),j=Math.floor((y-min[1])/R),k=Math.floor((z-min[2])/R);if(i<0||j<0||k<0||i>=nx||j>=ny||k>=nz)return 0;const q=id(i,j,k)*3;return(tmp[q]+tmp[q+1]+tmp[q+2])/3},peak,dims:[nx,ny,nz]}
}
