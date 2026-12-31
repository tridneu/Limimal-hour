// Makes the collision shape of every scanned prop from its own mesh: a small grid of signed distances. node tools/colliders.mjs
import fs from 'node:fs';import MAN from '../assets/props/index.js';import {Q0,QS} from '../src/world.js';
// pieces put together in src/props2.js that are awkward to describe with simple shapes; r always returns the same number so the same variant is measured
const {Builder}=await import('../src/builder.js'),P=(await import('../src/props2.js')).default,MADE={car:P.car};
const dir=new URL('../assets/props/',import.meta.url).pathname,head=[],data=[];let bytes=0;
const scan=(n,M)=>{const b=fs.readFileSync(dir+n+'.bin'),D=new DataView(b.buffer,b.byteOffset),P=new Float64Array(M.v*3);for(let i=0;i<M.v;i++)for(let k=0;k<3;k++)P[i*3+k]=M.lo[k]+(M.hi[k]-M.lo[k])*D.getUint16(i*16+k*2,true)/65535;const T=[];for(let f=0;f<M.i;f+=3)T.push([0,1,2].flatMap(k=>{const i=D.getUint16(M.v*16+(f+k)*2,true)*3;return[P[i],P[i+1],P[i+2]]}));return T};
const made=f=>{const r=Object.assign(()=>.5,{pick:a=>a[0],range:(a,b)=>(a+b)/2,int:(a,b)=>a}),b=new Builder({n:0,p:{},m:[],f:[0,0]},r,8);b.air=1;f(b,r);const T=[];for(const B of b.buf.values())for(let i=0;i<B.i.length;i+=3)T.push([0,1,2].flatMap(k=>B.p.slice(B.i[i+k]*3,B.i[i+k]*3+3)));for(const [n,X] of b.props){const e=X.elements;for(const t of scan(n,MAN[n]))T.push([0,3,6].flatMap(o=>[0,1,2].map(k=>e[k]*t[o]+e[4+k]*t[o+1]+e[8+k]*t[o+2]+e[12+k])))}const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const t of T)for(let i=0;i<9;i++){lo[i%3]=Math.min(lo[i%3],t[i]);hi[i%3]=Math.max(hi[i%3],t[i])}return[T,{lo,hi}]};
const only=process.argv.slice(2),JOBS=[...Object.entries(MAN).filter(([n])=>fs.existsSync(dir+n+'.bin')).map(([n,M])=>[n,()=>[scan(n,M),M]]),...Object.entries(MADE).map(([n,f])=>['#'+n,()=>made(f)])];
// with names given, only those are measured again and the rest is kept
const old=new Map();if(only.length&&fs.existsSync(dir+'colliders.bin')){const b=fs.readFileSync(dir+'colliders.bin'),n=b.readUInt32LE(0),h=JSON.parse(b.subarray(4,4+n));let o=4+n;for(const q of h){const l=q[2][0]*q[2][1]*q[2][2];old.set(q[0],[q,b.subarray(o,o+l)]);o+=l}}
for(const [n,get] of JOBS){if(old.has(n)&&!only.includes(n)){const [q,d]=old.get(n);head.push(q);data.push(d);bytes+=d.length;continue}const [raw,M]=get();
  const T=raw.filter(t=>{const e=[t[3]-t[0],t[4]-t[1],t[5]-t[2]],g=[t[6]-t[0],t[7]-t[1],t[8]-t[2]];return Math.hypot(e[1]*g[2]-e[2]*g[1],e[2]*g[0]-e[0]*g[2],e[0]*g[1]-e[1]*g[0])>1e-10});
  const S=M.hi.map((v,k)=>v-M.lo[k]),vol=S.reduce((a,v)=>a*Math.max(v,.15),1),c=Math.max(.022,Math.min(.09,Math.cbrt(vol/15000))),pad=Math.max(.05,c*1.5),lo=M.lo.map(v=>v-pad),dim=S.map(v=>Math.ceil((v+pad*2)/c)+1),out=new Uint8Array(dim[0]*dim[1]*dim[2]);
  const F=Float64Array.from(T.flat()),N=T.length;
  for(let k=0,o=0;k<dim[2];k++)for(let j=0;j<dim[1];j++)for(let i=0;i<dim[0];i++,o++){const x=lo[0]+i*c,y=lo[1]+j*c,z=lo[2]+k*c;let best=1e9,w=0;
    for(let t=0,q=0;t<N;t++,q+=9){const ax=F[q]-x,ay=F[q+1]-y,az=F[q+2]-z,bx=F[q+3]-x,by=F[q+4]-y,bz=F[q+5]-z,cx=F[q+6]-x,cy=F[q+7]-y,cz=F[q+8]-z;
      const la=Math.sqrt(ax*ax+ay*ay+az*az),lb=Math.sqrt(bx*bx+by*by+bz*bz),lc=Math.sqrt(cx*cx+cy*cy+cz*cz),det=ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx),den=la*lb*lc+(ax*bx+ay*by+az*bz)*lc+(bx*cx+by*cy+bz*cz)*la+(cx*ax+cy*ay+cz*az)*lb;w+=Math.atan2(det,den);
      // nearest point of the triangle to the origin of these shifted corners
      const ex=bx-ax,ey=by-ay,ez=bz-az,fx=cx-ax,fy=cy-ay,fz=cz-az,d1=-(ex*ax+ey*ay+ez*az),d2=-(fx*ax+fy*ay+fz*az);let X,Y,Z;const d3=-(ex*bx+ey*by+ez*bz),d4=-(fx*bx+fy*by+fz*bz),d5=-(ex*cx+ey*cy+ez*cz),d6=-(fx*cx+fy*cy+fz*cz),vc=d1*d4-d3*d2,vb=d5*d2-d1*d6,va=d3*d6-d5*d4;
      if(d1<=0&&d2<=0){X=ax;Y=ay;Z=az}else if(d3>=0&&d4<=d3){X=bx;Y=by;Z=bz}else if(vc<=0&&d1>=0&&d3<=0){const v=d1/(d1-d3);X=ax+ex*v;Y=ay+ey*v;Z=az+ez*v}else if(d6>=0&&d5<=d6){X=cx;Y=cy;Z=cz}else if(vb<=0&&d2>=0&&d6<=0){const v=d2/(d2-d6);X=ax+fx*v;Y=ay+fy*v;Z=az+fz*v}else if(va<=0&&d4-d3>=0&&d5-d6>=0){const v=(d4-d3)/((d4-d3)+(d5-d6));X=bx+(cx-bx)*v;Y=by+(cy-by)*v;Z=bz+(cz-bz)*v}else{const m=1/(va+vb+vc),v=vb*m,u=vc*m;X=ax+ex*v+fx*u;Y=ay+ey*v+fy*u;Z=az+ez*v+fz*u}
      const d=X*X+Y*Y+Z*Z;if(d<best)best=d}
    let d=Math.sqrt(best);if(Math.abs(w)/6.283185>.5)d=-d;d-=.003;out[o]=Math.max(0,Math.min(255,Math.round((d+Q0)/QS)))}
  head.push([n,lo.map(v=>+v.toFixed(4)),dim,+c.toFixed(5)]);data.push(out);bytes+=out.length}
// cells must match the rounded spacing exactly, so the header is what the game reads
const h=Buffer.from(JSON.stringify(head)),l=Buffer.alloc(4);l.writeUInt32LE(h.length);fs.writeFileSync(dir+'colliders.bin',Buffer.concat([l,h,...data]));console.log(head.length,'props',(bytes/1e6).toFixed(2),'MB');
