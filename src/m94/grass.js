// Tufts of grass and small flowers around the player. They stand on fixed places, so they do not move when you do; those further out are left away. All of it is one draw call.
import * as THREE from '../../vendor/three.module.js';import {G,GRADE} from '../materials.js';import {U} from './clay.js';import {M94} from '../motion94.js';import {C,within} from './land.js';
const P=6;
export class Grass{
  constructor(scene,st,lite){this.st=st;this.land=st.land;const R=this.R=M94.grass.reach*(lite?.8:1),n=this.each=Math.round(M94.grass.each*(lite?.7:1)),k=Math.ceil(R/P)+1;this.cap=Math.ceil(Math.PI*(R+P)**2/P/P)+6;this.slots=Array(this.cap).fill(null);this.have=new Map();
    const p=[],q=[];
    /* the head of a flower: only some of the tufts have one */for(const v of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){p.push(v[0]*.034,1.05,v[1]*.034);q.push(v[0]>0?2:1,v[1]>0?1:0)}
    for(let i=0;i<7;i++){const a=i*1.047+.3,r=.05+.13*((i*37%10)/10),h=.6+.4*((i*53%10)/10),x=Math.cos(a)*r,z=Math.sin(a)*r,w=.03,dx=-Math.sin(a)*w,dz=Math.cos(a)*w,l=1+.9*((i*71%10)/10);for(const v of [[x-dx,0,z-dz],[x+dx,0,z+dz],[x+Math.cos(a)*.11*l,h,z+Math.sin(a)*.11*l]]){p.push(...v);q.push(0,v[1])}}
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('q',new THREE.Float32BufferAttribute(q,2));this.A=new THREE.InstancedBufferAttribute(new Float32Array(this.cap*n*4),4);this.A.setUsage(THREE.DynamicDrawUsage);g.setAttribute('at',this.A);g.instanceCount=this.cap*n;this.blades=7;
    this.m=new THREE.Mesh(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{uSunC:U.uSunC,uTop:U.uTop,uLow:U.uLow,uSun:U.uSun,uLamps:U.uLamps,uFogC:G.uFogC,uFogD:G.uFogD,uExp:G.uExp,uGrade:G.uGrade,uLift:G.uLift,uTime:G.uTime,uFP:G.uFP,uFD:G.uFD,uFC:G.uFC,uR:{value:R}},vertexShader:`attribute vec4 at;attribute vec2 q;uniform float uTime,uR;uniform vec3 uSunC,uTop,uLow,uSun;uniform vec4 uLamps[4];uniform vec3 uFP[4],uFD[4],uFC[4];varying vec3 vC;varying vec2 vQ;varying float vZ;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){float s=abs(at.w),k=h(at.x*12.9+at.z*78.2),k2=h(at.x*39.3+at.z*11.1),f=step(.9,k2);vec3 p=position;float d=distance(at.xyz,cameraPosition),e=s*smoothstep(uR,uR*.7,d);vQ=vec2(0.);vec3 c=mix(vec3(.12,.19,.05),mix(vec3(.25,.38,.1),vec3(.42,.44,.16),k*k),q.y);
 if(q.x>.5){vQ=vec2(q.x*2.-3.,q.y*2.-1.);e*=f;c=k<.55?vec3(.95,.94,.88):k<.8?vec3(.95,.72,.12):vec3(.93,.5,.14);p.y*=.9;p/=.0001+s;p.y=position.y*1.15;}else if(f>.5)p.xz*=.8;
 float a=k*6.283,co=cos(a),si=sin(a);p.xz=mat2(co,si,-si,co)*p.xz;float w=sin(uTime*1.7+at.x*.55+at.z*.4)*.5+sin(uTime*3.1+at.x*1.7)*.2;p.xz+=vec2(.09,.05)*w*p.y*p.y;
 vec3 P=at.xyz+p*e;float lit=at.w<0.?.4:1.;vec3 N=normalize(vec3(0.,1.,0.)+.35*vec3(p.x,0.,p.z)*4.);float sd=max(0.,dot(N,uSun));vec3 E=mix(uLow,uTop,.85)*lit+uSunC*(sd*.85+.14)*lit*lit;
 for(int i=0;i<4;i++){vec4 L=uLamps[i];if(L.w<=0.)continue;vec3 l=L.xyz-P;float r=length(l);E+=vec3(1.,.66,.3)*L.w*max(0.,.25+.75*l.y/r)/(1.+.16*r*r);}
 for(int i=0;i<4;i++){if(uFC[i].r+uFC[i].g+uFC[i].b<.001)continue;vec3 l=uFP[i]-P;float r=length(l);l/=r;float an=max(0.,2.*(1.-dot(-l,uFD[i])));E+=uFC[i]*(exp(-an*26.)*.5+.55*smoothstep(.24,.03,an)*exp(-an*6.)+.03)*.6/(1.+.075*r*r);}
 vC=c*E;vec4 v=viewMatrix*vec4(P,1.);vZ=-v.z;gl_Position=projectionMatrix*v;}`,fragmentShader:`precision highp float;varying vec3 vC;varying vec2 vQ;varying float vZ;uniform vec3 uFogC;uniform float uFogD,uExp;${GRADE}
void main(){float r=dot(vQ,vQ);if(r>1.)discard;vec3 a=vC;if(r>0.&&r<.14)a*=vec3(1.,.75,.2);a=grade(a*uExp);a=mix(a,uFogC*uExp,clamp(1.-exp(-pow(vZ*uFogD,1.6)),0.,1.));gl_FragColor=vec4(a,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`}));this.m.frustumCulled=false;scene.add(this.m);this.sq=-1}
  // fewer blades for a headset that cannot keep up, more again when it can
  thin(k){const b=Math.max(2,Math.min(7,this.blades+k));if(b!==this.blades){this.blades=b;this.m.geometry.setDrawRange(0,6+3*b)}}
  // at most two patches a picture are planted, the nearest first
  update(h){const st=this.st,R=this.R,x0=Math.floor((h.x-R)/P),x1=Math.floor((h.x+R)/P),z0=Math.floor((h.z-R)/P),z1=Math.floor((h.z+R)/P),gap=(i,j)=>Math.hypot(Math.max(0,Math.abs(h.x-(i+.5)*P)-P/2),Math.max(0,Math.abs(h.z-(j+.5)*P)-P/2));
    for(const [k,o] of this.have)if(gap(o.i,o.j)>R+1){this.slots[o.s]=null;this.have.delete(k)}const L=[];for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const d=gap(i,j);if(d<R&&!this.have.has(i+','+j))L.push([d,i,j])}if(!L.length)return;L.sort((a,b)=>a[0]-b[0]);let n=0;for(const [,i,j] of L){const q=st.R.get(Math.floor((i+.5)*P/C)+','+Math.floor((j+.5)*P/C));if(!q)continue;const s=this.slots.indexOf(null);if(s<0)break;this.slots[s]=1;this.have.set(i+','+j,{i,j,s});this.plant(i,j,s);if(++n>=(this.have.size<20?8:2))break}if(n){this.A.needsUpdate=true}}
  plant(i,j,s){const A=this.A.array,n=this.each,L=this.land;let o=s*n*4;for(let k=0;k<n;k++,o+=4){const u=L.v(i,j,1000+k*3),w=L.v(i,j,1001+k*3),t=L.v(i,j,1002+k*3),x=(i+u)*P,z=(j+w)*P,S=L.at(x,z),l=this.st.at(x,z);A[o]=x;A[o+2]=z;if(l&&Math.abs(x-S.px)<S.w/2+.3&&Math.abs(z-S.pz)<S.d/2+.3&&S.kind==='house'||L.off(S,x,z)<.62){A[o+1]=-99;A[o+3]=0;continue}A[o+1]=L.g(x,z)-.02;const q=this.st.R.get(S.i+','+S.j),dark=q&&q.sh.some(P=>within(P,x,z));A[o+3]=(.2+.22*t*t+.07*u)*(dark?-1:1)}}
  dispose(){this.m.removeFromParent();this.m.geometry.dispose();this.m.material.dispose()}
}
