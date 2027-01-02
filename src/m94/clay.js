// The look of the town: everything seems made by hand, of painted clay and card. One surface for all of it, so a whole street is a handful of draw calls.
import * as THREE from '../../vendor/three.module.js';import {G,GRADE} from '../materials.js';
export const K={clay:0,wood:1,metal:2,cloth:3,siding:4,brick:5,grass:6,road:7,glow:8,paper:9,glass:10,tile:11,plain:12,roof:13};
export const U={uSun:{value:new THREE.Vector3(.42,.72,.55).normalize()},uSunC:{value:new THREE.Color(1.5,1.32,1.02)},uTop:{value:new THREE.Color(.5,.62,.85)},uLow:{value:new THREE.Color(.42,.36,.28)},uIn:{value:new THREE.Color(.34,.27,.2)},uGlow:{value:0},uBoil:{value:0},uLamps:{value:Array.from({length:4},()=>new THREE.Vector4(0,-99,0,0))}};
const vert=(inst,round)=>`
${inst?'attribute vec3 iS;attribute vec4 iC;attribute vec3 iK;':'attribute vec3 col;attribute vec3 mk;attribute vec3 at;'}
varying vec3 vP,vN,vC,vO;varying vec3 vK;varying float vZ;uniform float uTime;
void main(){vec3 p=position,n=normal;
${inst?`vec3 h=iS*.5;${round==='box'?'float r=min(.035,min(h.x,min(h.y,h.z))*.55);vec3 c=sign(p);p=c*(h-r)+n*r;':'p=vec3(p.x*h.x,p.y*h.y,p.z*h.z);n=normalize(n/max(h,vec3(.001)));'}
 vC=iC.rgb;vK=vec3(iK.x,iC.a,iK.y);vO=h.x>=h.y&&h.x>=h.z?p:h.y>=h.z?p.yzx:p.zxy;vO+=iK.z*7.;
 if(iK.x==2.&&iC.a>.05){float w=sin(p.x*9.+iK.z*31.)*sin(p.y*8.+iK.z*17.)*sin(p.z*11.+2.);p-=n*abs(w)*.07*iC.a;}
 vec4 w=instanceMatrix*vec4(p,1.);vN=mat3(instanceMatrix)*n;`:`vC=col;vK=mk;vO=at;vec4 w=modelMatrix*vec4(p,1.);vN=mat3(modelMatrix)*n;`}
 vP=w.xyz;vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;}`;
const FRAG=glass=>`precision highp float;
varying vec3 vP,vN,vC,vO;varying vec3 vK;varying float vZ;
uniform vec3 uSun,uSunC,uTop,uLow,uIn,uFogC;uniform float uFogD,uExp,uGlow,uBoil,uTime;uniform vec4 uLamps[4];uniform vec3 uFP[4],uFD[4],uFC[4];
${GRADE}
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
// how far to the edge between two flakes: the cracks run there
float crack(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),q=i+g;vec3 o=vec3(h1(q),h1(q+19.7),h1(q+47.3));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP),c=vC;if(dot(N,V)<0.&&${glass?'true':'false'})N=-N;float k=floor(vK.x+.5),dm=vK.y,lit=vK.z,near=1.-smoothstep(5.,13.,vZ);vec3 o=vO;
 float big=ns(o*2.3+3.),sp=0.;c*=.86+.26*big;
 // thumb marks in the clay, and the brush over it. They shift a little a few times a second, as in a film made picture by picture
 if(near>.01){vec3 q=o*26.+uBoil*.13;float e=.35,b0=ns(q);vec3 g=vec3(ns(q+vec3(e,0,0)),ns(q+vec3(0,e,0)),ns(q+vec3(0,0,e)))-b0;float l=sin(length(fract(o.xz*3.1+.5*h1(floor(o.xzy*3.1)))-.5)*88.);N=normalize(N-g*near*.42-(.012*l*near)*vec3(1.,.6,1.));c*=1.+.05*near*(b0-.5)*2.;}
 if(k==1.){float a=ns(vec3(o.x*1.2,o.y*30.,o.z*30.));c*=.8+.34*a;c*=1.-.3*smoothstep(.05,.0,abs(fract(ns(vec3(o.x*.5,o.yz*5.))*4.)-.5))*near;}
 else if(k==2.){sp=.5;c*=.9+.12*ns(o*vec3(3.,14.,14.));}
 else if(k==3.){c*=.9+.16*sin(o.x*220.)*sin(o.y*220.+o.z*220.)*near;}
 else if(k==4.){float y=fract(vP.y/.19);c*=.78+.26*smoothstep(0.,.16,y);N.y-=.35*(1.-smoothstep(.0,.2,y));}
 else if(k==12.){/* boards under thick old paint */float y=fract(vP.y/.17);c*=.9+.1*smoothstep(0.,.14,y);c*=.93+.1*ns(vec3(vP.x*.7,vP.y*.25,vP.z*.7));N.y-=.14*(1.-smoothstep(.0,.16,y));}
 else if(k==13.){/* shingles */vec2 u=vec2(o.y*0.+(abs(vN.x)>abs(vN.z)?vP.z:vP.x),vP.y*1.45);float r=floor(u.y/.2);float sx=u.x/.24+.5*mod(r,2.);c*=.72+.45*h1(vec3(floor(sx),r,5.));c*=.65+.35*smoothstep(0.,.16,fract(u.y/.2));c*=1.-.3*near*smoothstep(.44,.5,abs(fract(sx)-.5));}
 else if(k==5.){vec2 u=vec2(abs(N.x)>.5?vP.z:vP.x,vP.y);float r=floor(u.y/.085);vec2 b=vec2(fract(u.x/.22+.5*mod(r,2.)),fract(u.y/.085));float m=smoothstep(.0,.07,b.x)*smoothstep(1.,.93,b.x)*smoothstep(.0,.16,b.y)*smoothstep(1.,.84,b.y);c=mix(vec3(.5,.46,.4),c*(.75+.5*h1(vec3(floor(u.x/.22+.5*mod(r,2.)),r,3.))),m);}
 else if(k==6.){c*=.78+.4*ns(vec3(vP.x*3.1,7.,vP.z*3.1));c=mix(c,c*vec3(1.28,1.12,.8),smoothstep(.3,.8,ns(vec3(vP.x*.13,1.,vP.z*.13))));c*=.82+.3*ns(vec3(vP.x*.045,3.,vP.z*.045));if(near>0.)c*=1.-.16*near*smoothstep(.5,.2,ns(vec3(vP.x*38.,2.,vP.z*38.)));}
 else if(k==7.){c*=.8+.3*ns(vec3(vP.x*9.,4.,vP.z*9.));c*=1.-.25*smoothstep(.04,.0,abs(ns(vec3(vP.x*.8,9.,vP.z*.8))-.5));}
 else if(k==9.){vec2 u=vec2(abs(N.x)>.5?vP.z:vP.x,vP.y);c*=.93+.1*step(.5,fract(u.x*3.3));vec2 q=fract(u*vec2(3.3,2.6)+vec2(0.,.5*floor(u.x*3.3)))-.5;c=mix(c,c*vec3(1.16,.84,.74),smoothstep(.17,.13,length(q*vec2(1.,1.25)))*.8);}
 else if(k==11.){vec2 u=abs(N.y)>.5?vP.xz:vec2(abs(N.x)>.5?vP.z:vP.x,vP.y);vec2 q=abs(fract(u/.3)-.5);float ch=mod(floor(u.x/.3)+floor(u.y/.3),2.);c*=(abs(N.y)>.5?mix(.62,1.08,ch):1.)*(1.-.4*smoothstep(.46,.49,max(q.x,q.y)));sp=.25;}
 if(dm>.02&&k!=10.){if(k==2.){c*=1.-.45*dm*smoothstep(.35,.7,ns(o*9.));N=normalize(N+dm*1.5*(vec3(ns(o*7.),ns(o*7.+9.),ns(o*7.+18.))-.5));}else{float w=.02+.11*dm,e=crack(o*vec3(2.6,5.5,5.5)+2.);float q=1.-smoothstep(w*.4,w,e);q*=smoothstep(1.-dm*1.25,1.1-dm,ns(o*3.+5.)+.15);c=mix(c,c*.16,q);c=mix(c,vec3(.72,.55,.36),step(.62,ns(o*11.))*max(0.,dm-.45)*.9*(k==1.?1.:.4));}}
 float s=max(0.,dot(N,uSun)),wr=.5+.5*dot(N,uSun);vec3 E=mix(uLow,uTop,.5+.5*N.y)*lit+uSunC*(s*.85+.15*wr*wr)*lit*lit+uIn*(1.-lit)*(.75+.35*N.y+.25*N.x);
 vec3 H=normalize(uSun+V);vec3 S=sp*uSunC*lit*pow(max(0.,dot(N,H)),28.)*.5+sp*.18*uTop*lit*pow(1.-max(0.,dot(N,V)),3.);
 for(int i=0;i<4;i++){vec4 L=uLamps[i];if(L.w<=0.)continue;vec3 l=L.xyz-vP;float d=length(l);E+=vec3(1.,.66,.3)*L.w*max(0.,.25+.75*dot(N,l/d))/(1.+.16*d*d)*mix(.25,1.,lit);}
 for(int i=0;i<4;i++){vec3 f=uFC[i];if(f.r+f.g+f.b<.001)continue;vec3 l=uFP[i]-vP;float d=length(l);l/=d;float an=max(0.,2.*(1.-dot(-l,uFD[i])));E+=f*(exp(-an*26.)*.5+.55*smoothstep(.24,.03,an)*exp(-an*6.)+.03)*max(0.,.15+.85*dot(N,l))*1.1/(1.+.075*d*d);}
 vec3 a=c*E+S;if(k==8.)a=mix(a,vC*(.35+2.4*uGlow),.35+.65*uGlow);
 ${glass?'float fr=pow(1.-abs(dot(N,V)),3.);a=vC*.25*uTop*(lit+.2)+uTop*fr*.9+uSunC*pow(max(0.,dot(N,H)),60.)*lit;float cr=dm>.02?1.-smoothstep(.01,.05,crack(o*vec3(5.,5.,5.))):0.;a+=cr*.5*uTop;float al=.2+.5*fr+.5*cr;':'float al=1.;'}
 a*=uExp;a=grade(a);float fd=1.-exp(-pow(vZ*uFogD,1.6));a=mix(a,uFogC*uExp,clamp(fd,0.,1.));gl_FragColor=vec4(a,al);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const uni=()=>({...U,uFogC:G.uFogC,uFogD:G.uFogD,uExp:G.uExp,uGrade:G.uGrade,uLift:G.uLift,uTime:G.uTime,uFP:G.uFP,uFD:G.uFD,uFC:G.uFC});
export const mat=(inst,round,glass)=>new THREE.ShaderMaterial({uniforms:uni(),vertexShader:vert(inst,round),fragmentShader:FRAG(glass),transparent:!!glass,depthWrite:!glass,side:glass?THREE.DoubleSide:THREE.FrontSide});
// ---- shapes that come in hundreds
// a box with its edges taken off: a corner is a sign, the rounding is a normal
function chamfer(){const P=[],N=[],I=[],v=(c,n)=>{P.push(...c);N.push(...n);return P.length/3-1},Q=(a,b,c,d,n)=>{/* wound so that it faces n */const A=new THREE.Vector3().fromArray(P,a*3).addScaledVector(new THREE.Vector3().fromArray(N,a*3),.4),B=new THREE.Vector3().fromArray(P,b*3).addScaledVector(new THREE.Vector3().fromArray(N,b*3),.4),C=new THREE.Vector3().fromArray(P,c*3).addScaledVector(new THREE.Vector3().fromArray(N,c*3),.4),f=B.sub(A).cross(C.sub(A)).dot(new THREE.Vector3(...n))>0;I.push(...(f?[a,b,c]:[a,c,b]));if(d!=null)I.push(...(f?[a,c,d]:[a,d,c]))};
  const id={};for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])for(let k=0;k<3;k++){const n=[0,0,0];n[k]=[x,y,z][k];id[[x,y,z,k]]=v([x,y,z],n)}const S=[-1,1];
  for(let k=0;k<3;k++)for(const s of S){const u=(k+1)%3,w=(k+2)%3,c=(a,b)=>{const q=[0,0,0];q[k]=s;q[u]=a;q[w]=b;return id[[...q,k]]},n=[0,0,0];n[k]=s;Q(c(-1,-1),c(1,-1),c(1,1),c(-1,1),n)}
  for(let k=0;k<3;k++)for(const a of S)for(const b of S){const u=(k+1)%3,w=(k+2)%3,c=(t,f)=>{const q=[0,0,0];q[k]=t;q[u]=a;q[w]=b;return id[[...q,f]]},n=[0,0,0];n[u]=a;n[w]=b;Q(c(-1,u),c(1,u),c(1,w),c(-1,w),n)}
  for(const x of S)for(const y of S)for(const z of S)Q(id[[x,y,z,0]],id[[x,y,z,1]],id[[x,y,z,2]],null,[x,y,z]);
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);return g}
const shape=g=>{const o=new THREE.InstancedBufferGeometry();o.setAttribute('position',g.attributes.position);o.setAttribute('normal',g.attributes.normal);if(g.index)o.setIndex(g.index);return o};
export class Bits{ // one kind of shape, as many of them as are needed
  constructor(scene,kind,cap,glass){const g=kind==='box'?chamfer():shape(kind==='cyl'?new THREE.CylinderGeometry(1,1,2,12,1):new THREE.IcosahedronGeometry(1,2));this.cap=cap;this.S=new THREE.InstancedBufferAttribute(new Float32Array(cap*3),3);this.C=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);this.K=new THREE.InstancedBufferAttribute(new Float32Array(cap*3),3);g.setAttribute('iS',this.S);g.setAttribute('iC',this.C);g.setAttribute('iK',this.K);for(const a of [this.S,this.C,this.K])a.setUsage(THREE.DynamicDrawUsage);
    this.m=new THREE.InstancedMesh(g,mat(1,kind,glass),cap);this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.m.frustumCulled=false;this.m.count=0;this.m.renderOrder=glass?3:0;this.free=[];this.top=0;scene.add(this.m);this.A=this.m.instanceMatrix.array}
  take(){if(this.free.length)return this.free.pop();if(this.top>=this.cap)return-1;this.m.count=++this.top;return this.top-1}
  give(i){if(i<0)return;this.S.array.fill(0,i*3,i*3+3);this.A.fill(0,i*16,i*16+16);this.free.push(i);this.dirty=1}
  size(i,x,y,z){if(i<0)return;const o=i*3,a=this.S.array;a[o]=x;a[o+1]=y;a[o+2]=z;this.dirty=1}
  look(i,c,dmg,kind,lit,seed){if(i<0)return;const o=i*4,a=this.C.array,k=this.K.array;a[o]=c[0];a[o+1]=c[1];a[o+2]=c[2];a[o+3]=dmg;k[i*3]=kind;k[i*3+1]=lit;k[i*3+2]=seed;this.dirty=1}
  place(i,M){if(i<0)return;M.toArray(this.A,i*16);this.mv=1}
  flush(){if(this.dirty)for(const a of [this.S,this.C,this.K])a.needsUpdate=true;if(this.dirty||this.mv)this.m.instanceMatrix.needsUpdate=true;this.dirty=this.mv=0}
  dispose(){this.m.removeFromParent();this.m.geometry.dispose();this.m.material.dispose();this.m.dispose()}
}
// ---- a house, a street, a tree: all the boxes of it in one shape
const BN=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],BU=[[0,0,-1,0,1,0],[0,0,1,0,1,0],[1,0,0,0,0,-1],[1,0,0,0,0,1],[1,0,0,0,1,0],[-1,0,0,0,1,0]];
export class Mesher{
  constructor(){this.p=[];this.n=[];this.c=[];this.k=[];this.o=[];this.i=[]}
  // rx/rz: tilted about its own middle. skip: which of the six sides nobody will ever see
  box(x,y,z,sx,sy,sz,c,kind=0,lit=1,rx=0,rz=0,skip='',dmg=0,ry=0){const cx=Math.cos(rx),nx=Math.sin(rx),cz=Math.cos(rz),nz=Math.sin(rz),cy=Math.cos(ry),ny=Math.sin(ry),R=(a,b,d)=>{let X=a*cz-b*nz,Y=a*nz+b*cz,Z=d;const y2=Y*cx-Z*nx,z2=Y*nx+Z*cx;return[X*cy+z2*ny,y2,-X*ny+z2*cy]};for(let f=0;f<6;f++){if(skip.includes(f))continue;const n=BN[f],u=BU[f],b=this.p.length/3,N=R(...n);for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const q=[0,1,2].map(a=>(n[a]+u[a]*s+u[a+3]*t)*[sx,sy,sz][a]/2),r=R(...q);this.p.push(x+r[0],y+r[1],z+r[2]);this.n.push(...N);this.c.push(...c);this.k.push(kind,dmg,lit);this.o.push(...(sx>=sy&&sx>=sz?q:sy>=sz?[q[1],q[2],q[0]]:[q[2],q[0],q[1]]).map((v,i)=>v+((x+y*3+z*5)%7)*(i+1)))}this.i.push(b,b+1,b+2,b,b+2,b+3)}}
  poly(P,c,kind=0,lit=1){const b=this.p.length/3,A=new THREE.Vector3(...P[0]),N=new THREE.Vector3(...P[1]).sub(A).cross(new THREE.Vector3(...P[2]).sub(A)).normalize();for(const q of P){this.p.push(...q);this.n.push(N.x,N.y,N.z);this.c.push(...c);this.k.push(kind,0,lit);this.o.push(...q)}for(let i=1;i<P.length-1;i++)this.i.push(b,b+i,b+i+1)}
  solid(g,x,y,z,sx,sy,sz,c,kind=0,lit=1,wob=0){const b=this.p.length/3,P=g.attributes.position,N=g.attributes.normal;for(let i=0;i<P.count;i++){const a=P.getX(i),e=P.getY(i),d=P.getZ(i),w=1+wob*Math.sin(a*5+x)*Math.sin(e*4+z)*Math.sin(d*6+1);this.p.push(x+a*sx*w,y+e*sy*w,z+d*sz*w);const nx=N.getX(i)/sx,ny=N.getY(i)/sy,nz=N.getZ(i)/sz,l=Math.hypot(nx,ny,nz)||1;this.n.push(nx/l,ny/l,nz/l);this.c.push(...c);this.k.push(kind,0,lit);this.o.push(a*sx+x,e*sy,d*sz+z)}if(g.index)for(const q of g.index.array)this.i.push(b+q);else for(let i=0;i<P.count;i++)this.i.push(b+i)}
  make(m){if(!this.i.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('col',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('mk',new THREE.Float32BufferAttribute(this.k,3));g.setAttribute('at',new THREE.Float32BufferAttribute(this.o,3));g.setIndex(this.i);g.computeBoundingSphere();const o=new THREE.Mesh(g,m);o.matrixAutoUpdate=false;return o}
}
export const ball=new THREE.IcosahedronGeometry(1,2),tube=new THREE.CylinderGeometry(1,1,2,10,1),cone=new THREE.ConeGeometry(1,2,9,1);
// ---- the sky: deep blue, with heaps of white cloud and a sun that glows through them
export function sky(){const m=new THREE.Mesh(new THREE.SphereGeometry(180,24,14),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{uA:{value:new THREE.Color()},uB:{value:new THREE.Color()},uS:{value:new THREE.Vector3()},uN:{value:0},uTime:G.uTime,uExp:G.uExp},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`precision highp float;varying vec3 d;uniform vec3 uA,uB,uS;uniform float uN,uTime,uExp;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float heap(vec2 u){float a=n(u*1.25);return a*.5+(1.-abs(2.*n(u*2.9+7.)-1.))*.24+(1.-abs(2.*n(u*6.1+3.)-1.))*.14+n(u*13.3)*.09;}
void main(){vec3 v=normalize(d);float y=max(0.,v.y);vec3 c=mix(uB,uA,1.-exp(-y*3.6));float q=max(0.,dot(v,uS));
 if(uN<.5)c+=vec3(1.,.82,.55)*(pow(q,900.)*9.+pow(q,60.)*.55+pow(q,7.)*.16)*(.35+.65*uB.r);
 else{float a=acos(clamp(dot(v,uS),-1.,1.)),r=smoothstep(.036,.033,a);c=mix(c,vec3(.95,.95,.85)*(.8+.25*n(v.xy*60.)),r);c+=vec3(.16,.2,.3)*exp(-a*7.);vec2 e=vec2(atan(v.x,v.z)*42.,v.y*60.),i=floor(e);float s=h(i);c+=step(.94,s)*smoothstep(.16,.0,length(fract(e)-.5))*vec3(.9,.92,1.)*(s-.9)*9.*step(.06,v.y)*(1.-r);}
 if(v.y>.015){vec2 u=v.xz/(v.y+.13)*.95+vec2(uTime*.0035,uTime*.001);float k=heap(u),f=smoothstep(.015,.12,v.y),a=smoothstep(.555,.66,k)*f;if(a>.0){/* lit from the side the sun is on, grey underneath */float t=heap(u+normalize(uS.xz+1e-4)*.16);float l=clamp(.62+(k-t)*3.2,0.,1.);vec3 w=mix(mix(uB,vec3(.55,.6,.7),.6)*.85,vec3(1.18,1.14,1.06)*mix(vec3(1.),uB*1.25+.1,.45),l);w+=vec3(1.,.8,.5)*pow(q,14.)*.5*(1.-uN);w=mix(w,uB*1.5+.012*l,uN);c=mix(c,w,a*mix(.96,.85,uN));}}
 gl_FragColor=vec4(c*uExp,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`}));m.renderOrder=-5;m.frustumCulled=false;return m}
