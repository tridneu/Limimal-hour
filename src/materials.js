import * as THREE from '../vendor/three.module.js';import {Squeeze} from './squeeze.js';import {ALPHA} from './alpha.js';
const loader=new THREE.TextureLoader(),cache=new Map();
export const texBase=new URL('../assets/tex/',import.meta.url).href;const propBase=new URL('../assets/props/',import.meta.url).href,wearBase=new URL('../assets/wear/',import.meta.url).href;
// desktops get the 2K scans of the big surfaces
const HI=new Set('concrete concrete2 boardform spall crumble brick brickred brickpatch plaster plasterpeel plasterruin mould yellowplaster decrepit wallpaper carpet ceiling officecarpet hotelwall hotelcarpet woodfloor parquet planks panel pooltile bluetile checker marble stoneblock sandstone castle cobble rock darkrock dirt leaves grass sand snow asphalt metal rust steel garage hangar scifi neon siding'.split(' '));
let aniso=4,lite=false;export const setLite=v=>lite=v;
export const setAniso=a=>aniso=a;
export function tex(name,kind,prop,ext){const k=(prop==='wear'?'%':prop?'@':'')+name+'_'+kind,src=prop==='wear'?wearBase+name+'_'+kind+'.webp':prop?propBase+name+'_'+kind+(ext?'.'+ext:'.webp'):texBase+(!lite&&HI.has(name)?'hi/':'')+k+'.webp';if(cache.has(k))return cache.get(k).t;const e={};e.p=new Promise(res=>{e.t=loader.load(src,res,undefined,()=>{/* once more before giving up */if(!e.again){e.again=1;setTimeout(()=>loader.load(e.t.userData.src,x=>{e.t.image=x.image;e.t.needsUpdate=true;res()},undefined,()=>{console.warn('texture missing',k);res()}),700)}else res()})});const t=e.t;t.userData.src=src;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ext?Math.max(aniso,16):aniso;t.colorSpace=kind==='c'||kind==='hc'?THREE.SRGBColorSpace:THREE.NoColorSpace;cache.set(k,e);return t}
export const texReady=n=>Promise.all(n.flatMap(x=>[tex(x,'c'),tex(x,'n')]).map(()=>0).concat([...cache.values()].map(e=>e.p)));
// every picture of the level goes to the graphics chip while the loading screen is up, a few at a time
let pack=null;export const packer=()=>pack;
export async function sendTextures(R,tick){pack??=new Squeeze(R);let n=0;for(const [k,e] of [...cache])if(e.t.image&&!e.sent){e.sent=1;R.initTexture(e.t);/* k: a leading @ belongs to the props, % to what people wear */try{pack.pack(e.t,{alpha:ALPHA.has(k)})}catch(x){console.warn('squeeze',k,x.message)}if(++n%6===0)await tick()}return n}
export function dropTextures(keep){for(const [k,e] of cache){/* what people wear stays */if(k[0]!=='%'&&!keep.has(k.replace(/_[a-z]+$/,''))){e.t.dispose();cache.delete(k)}}}
const white3=(()=>{const t=new THREE.Data3DTexture(new Uint8Array([90,90,90,255]),1,1,1);t.needsUpdate=true;return t})(),blk=(()=>{const t=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);t.needsUpdate=true;return t})();
// shared by every material: swapped when a level loads
export const G={uVol:{value:white3},uVolD:{value:white3},uVMin:{value:new THREE.Vector3()},uVSize:{value:new THREE.Vector3(1,1,1)},uPower:{value:1},uAmbient:{value:new THREE.Color(0,0,0)},uFogC:{value:new THREE.Color(0,0,0)},uFogD:{value:.05},uFogH:{value:0},uTime:{value:0},uStir:{value:[0,1,2,3].map(()=>new THREE.Vector4())},
  uFP:{value:Array.from({length:4},()=>new THREE.Vector3())},uFD:{value:Array.from({length:4},()=>new THREE.Vector3(0,0,-1))},uFC:{value:Array.from({length:4},()=>new THREE.Vector3())},
  uCeil:{value:blk},uCeilR:{value:new THREE.Vector4(0,0,1,3)},uSky:{value:new THREE.Color(0,0,0)},uExp:{value:1},uGlitch:{value:0},uPx:{value:900},
  // distance to the nearest solid thing, for soft shading in corners; round shadows under whoever moves; the look of the level
  uSDF:{value:white3},uSMin:{value:new THREE.Vector3()},uSSize:{value:new THREE.Vector3(1,1,1)},uAO:{value:0},uBlob:{value:Array.from({length:4},()=>new THREE.Vector4(0,-99,0,.01))},uGrade:{value:new THREE.Vector4(1,1,1,1)},uLift:{value:new THREE.Vector4(0,0,0,1)}};
// uGrade: tint and saturation. uLift: colour of the shadows and contrast
export const GRADE=`
uniform vec4 uGrade,uLift;
vec3 grade(vec3 c){float l=dot(c,vec3(.2126,.7152,.0722));c=max(vec3(0.),mix(vec3(l),c,uGrade.w))*uGrade.rgb;c=pow(c/.18+1e-5,vec3(uLift.w))*.18;return c+uLift.rgb*exp(-l*14.);}
`;
const LIGHT=`
precision highp sampler3D;
uniform sampler3D uVol,uVolD;uniform vec3 uVMin,uVSize,uAmbient,uFogC,uSky;uniform float uPower,uFogD,uFogH,uTime,uExp;
uniform vec3 uFP[4],uFD[4],uFC[4];uniform sampler2D uCeil;uniform vec4 uCeilR;
uniform sampler3D uSDF;uniform vec3 uSMin,uSSize;uniform float uAO;uniform vec4 uBlob[4];
${GRADE}
float occl(vec3 P,vec3 N){float a=1.;if(uAO>0.){
#ifdef LITE
  float h=.3;float d=texture(uSDF,(P+N*h-uSMin)/uSSize).r*.7;a-=uAO*1.05*max(0.,(h-d)/h);
#else
  float d1=texture(uSDF,(P+N*.14-uSMin)/uSSize).r*.7,d2=texture(uSDF,(P+N*.42-uSMin)/uSSize).r*.7;a-=uAO*(.55*max(0.,(.14-d1)/.14)+.75*max(0.,(.42-d2)/.42));
#endif
  }for(int i=0;i<4;i++){vec3 v=uBlob[i].xyz-P;float r=uBlob[i].w,d=dot(v,v)+1e-4;if(d>r*r*36.)continue;float l=sqrt(d);a*=1.-clamp(dot(N,v)/l*r*r/d,0.,.82)*smoothstep(r*6.,r*2.5,l);}return clamp(a,.06,1.);}
vec3 vUV(vec3 p){return(p-uVMin)/uVSize;}
vec3 irr(vec3 p){return texture(uVol,vUV(p)).rgb*uPower+uAmbient;}
#ifdef SKIN
float gSk;
#endif
vec3 shade(vec3 P,vec3 N,vec3 Ng,vec3 V,vec3 alb,float ro,float me){
  vec3 q=vUV(P+Ng*.28);vec3 I=texture(uVol,q).rgb*uPower;vec4 dd=texture(uVolD,q);vec3 lv=dd.xyz*2.00787-1.00787;float k=length(lv);vec3 L=k>.004?lv/k:vec3(0.,1.,0.);
  float nl=max(dot(N,L),0.);vec3 E=I*((1.-k)+k*nl*1.75)+uAmbient*(.6+.4*N.y);
  float a=max(ro*ro,.02);vec3 F0=mix(vec3(.04),alb,me);float nv=max(dot(N,V),.001);
#ifdef SKIN
  vec3 wr=clamp((dot(N,L)+vec3(.55,.22,.12))/vec3(1.55,1.22,1.12),0.,1.);E=mix(E,I*((1.-k)*vec3(1.05,.98,.96)+k*wr*1.75)+uAmbient,gSk);E+=I*k*gSk*vec3(.5,.09,.05)*pow(max(dot(-V,L),0.),3.)*.8;
#endif
  float ao=occl(P,Ng);vec3 dif=alb*(1.-me)*E*mix(vec3(ao),vec3(1.),.35*alb*(1.-ao));
  vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);float a2=a*a;float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
  vec3 sp=I*k*nl*F*min(D,40.)*.12/(max(nl*(1.-a)+a,.05)*max(nv*(1.-a)+a,.05));
#ifdef GLOSS
  vec3 Rf=reflect(-V,N);vec3 Fr=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);float g=1.-ro;
  #ifdef LITE
  vec3 env=I*.7
#else
  vec3 env=irr(P+Ng*.3+Rf*mix(.4,2.6,g))*(.55+.45*g)
#endif
  +uSky*max(Rf.y,0.)*g;
  if(Rf.y>.02&&uCeilR.w>0.){vec3 h=P+Rf*((uCeilR.w-P.y)/Rf.y);vec2 u=(h.xz-uCeilR.xy)*uCeilR.z;if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.))))env+=textureLod(uCeil,u,ro*ro*7.+.3*log2(1.+length(h-P))).rgb*uPower*min(1.,dot(I,vec3(1.3))+.1)*g*3.;}
  sp+=env*Fr*(1.-.6*ro)*mix(1.,ao,.8);
#endif
  for(int i=0;i<4;i++){vec3 c=uFC[i];if(c.r+c.g+c.b<.001)continue;vec3 l=uFP[i]-P;float d=length(l);l/=d;float s=dot(-l,uFD[i]);float an=max(0.,2.*(1.-s));float cone=1.15*exp(-an*95.)+1.05*smoothstep(.2,.035,an)*exp(-an*7.)+.05*smoothstep(1.1,.1,an);vec3 fill=c*.09/(1.+.3*d*d);dif+=alb*(1.-me)*fill*ao;if(cone<=.0005||s<0.)continue;float n2=max(dot(N,l),0.);vec3 e=c*cone*1.3*d/((d+.5)*(1.+.075*d*d))*n2;
#ifdef SKIN
  {float nr=dot(N,l);vec3 w3=clamp((vec3(nr)+vec3(.42,.16,.08))/vec3(1.42,1.16,1.08),0.,1.);e=mix(e,c*cone*1.3*d/((d+.5)*(1.+.075*d*d))*w3,gSk);}
#endif
 vec3 h=normalize(l+V);float b=max(dot(N,h),0.);float D2=a2/(3.14159*pow(b*b*(a2-1.)+1.,2.));dif+=alb*(1.-me)*e;sp+=e*F0*min(D2,30.)*1.4;}
  return dif+sp;}
vec3 fogit(vec3 c,vec3 P){float d=length(P-cameraPosition);float h=uFogH>0.?exp(-max(0.,(P.y+cameraPosition.y)*.5)*uFogH):1.;float f=1.-exp(-pow(d*uFogD*h,1.35));return mix(c,uFogC,clamp(f,0.,1.));}
`;
const VERT=`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 col;varying vec4 vC;varying vec3 vP,vN,vT;varying vec2 vUv2;
#ifdef TRI
attribute vec4 mx;varying vec3 vB,vBN;varying float vM,vW;uniform float uBr;
#ifdef SHELL
uniform float uK,uLen,uAll;
#endif
#else
attribute vec3 tan3;
#endif
uniform float uTime,uGlitch;
#ifdef SWAY
uniform vec4 uStir[4];
#endif
#ifdef SPLIT
uniform float uOpen,uFall,uTop,uSide;uniform vec3 uMid,uRt;varying float vCut;
#endif
void main(){
  vC=col;vec3 objectNormal=normal;vec3 transformed=position;
#ifdef TRI
  vB=position;vBN=normal;vM=mx.x;vW=mx.y;
#ifndef SHELL
  transformed+=normal*uBr*(.5+.5*sin(position.y*3.));
#endif
#ifdef SHELL
  {float w=uAll>.5?1.-mx.x:mx.x;transformed+=(normal+vec3(0.,-.55*uK,-.35*uK)+.12*sin(position.zxy*31.+uTime*1.7)*uK)*uLen*uK*w*(.55+.45*sin(position.x*23.+position.y*17.));vM=w;}
#endif
#else
  vec3 tt=tan3;vUv2=uv;
#endif
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  mat4 M=modelMatrix;
#ifdef USE_INSTANCING
  M=modelMatrix*instanceMatrix;
#endif
#ifdef SPIN
  {float a=uTime*2.6,sa=sin(a),ca=cos(a);mat2 q=mat2(ca,-sa,sa,ca);transformed.xz=q*transformed.xz;objectNormal.xz=q*objectNormal.xz;tt.xz=q*tt.xz;}
#endif
#ifdef SWING
  {vec3 o=M[3].xyz;float a=.07*sin(uTime*1.3+o.x*1.7+o.z*2.3),sa=sin(a),ca=cos(a);mat2 q=mat2(ca,-sa,sa,ca);transformed.xy=q*transformed.xy;objectNormal.xy=q*objectNormal.xy;}
#endif
#ifdef LEAF
  transformed+=vec3(sin(uTime*1.1+position.x*.7+position.z*.5),sin(uTime*1.7+position.x*1.9)*.5,cos(uTime*.9+position.z*.8))*.035;
#endif
#ifdef SWAY
  vec3 o=M[3].xyz;transformed.xz+=vec2(sin(uTime*1.3+o.x*.6+o.z*.4),cos(uTime*1.1+o.z*.7))*.07*position.y*position.y;
  // something is going through underneath: what stands there shakes and leans away from it
  if(uStir[0].w>0.)for(int i=0;i<4;i++){vec2 d=o.xz-uStir[i].xz;float k=uStir[i].w*exp(-dot(d,d)*.9)*position.y;transformed.xz+=d*k*.45+vec2(sin(uTime*29.+o.x*9.),cos(uTime*26.+o.z*9.))*k*.13;}
#endif
#if defined(SUIT)&&defined(USE_SKINNING)
  {float l=length(tt);tt=normalize((skinMatrix*vec4(tt,0.)).xyz)*l;}
#endif
  vec4 w=M*vec4(transformed,1.);vN=normalize(mat3(M)*objectNormal);
#ifndef TRI
  vT=mat3(M)*tt;
#endif
#ifdef SPLIT
  // one half of a suit that is being opened: cut along the middle, bent outwards from the top down, and in the end it lies flat on the floor (see shed.js)
  {vec3 q=w.xyz-uMid;float s=dot(q,uRt),h=clamp(q.y/uTop,0.,1.);vCut=(s+.007*sin(q.y*83.)+.011*sin(q.y*31.+q.z*9.)+.004*sin(q.y*211.))*uSide;
   float A=mix(smoothstep(0.,1.,uOpen*1.7-(1.-h)*.7)*(.15+.95*h),1.5,uFall),c=cos(A),d=sin(A),x=s*uSide-.03,y=q.y-.1;
   float X=x*c+y*d+.03+.07*uOpen+.12*uFall,Y=y*c-x*d+.1*(1.-uFall);Y=max(Y,.012+.022*uFall*(1.+sin(s*47.+q.z*13.)*sin(q.y*39.)));
   w.xyz+=uRt*uSide*(X-s*uSide);w.y=uMid.y+Y;
   float nx=dot(vN,uRt)*uSide,ny=vN.y;vN+=uRt*uSide*(nx*c+ny*d-nx);vN.y=ny*c-nx*d;vN=normalize(vN);}
#endif
  if(uGlitch>0.)w.xyz+=.12*uGlitch*sin(w.yzx*9.+uTime*37.);
  vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FRAG=`
#include <common>
varying vec4 vC;varying vec3 vP,vN,vT;varying vec2 vUv2;
uniform sampler2D tC,tN;uniform float uS,uRo,uMe,uNs,uEm;uniform vec3 uTint;
#ifdef WEAR
uniform float uTk;
#endif
#ifdef HERO
uniform sampler2D tM;
#endif

#ifndef TRI
uniform float uFlat;
#endif
#ifdef SUIT
uniform float uFade;
#ifdef SPLIT
varying float vCut;
#endif
#endif
#ifdef TRI
uniform sampler2D tC2,tN2;uniform float uS2,uFade;varying vec3 vB,vBN;varying float vM,vW;uniform float uWet;
float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1.,0.,0.)),f.x),mix(hh(i+vec3(0.,1.,0.)),hh(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(hh(i+vec3(0.,0.,1.)),hh(i+vec3(1.,0.,1.)),f.x),mix(hh(i+vec3(0.,1.,1.)),hh(i+1.),f.x),f.y),f.z);}
#endif
${LIGHT}
#ifdef SKIN
uniform vec2 uSk;
#endif
#ifdef SHELL
uniform float uK,uAll;
#endif
void main(){
  vec3 N=normalize(vN);
#ifndef LEAF
  if(!gl_FrontFacing)N=-N;
#endif
vec3 Ng=N;vec3 al;float ro;
#ifdef SHELL
  if(vM<.2)discard;{vec3 g=vB*vec3(430.);vec3 ci=floor(g);float rn=fract(sin(dot(ci,vec3(12.98,78.23,37.71)))*43758.5);vec3 f=fract(g)-.5;vec3 an=abs(vBN);float r=an.x>an.y&&an.x>an.z?length(f.yz):an.y>an.z?length(f.xz):length(f.xy);if(rn<uK*.92||r>.62*(1.12-uK))discard;}
#endif
#ifdef TRI
  vec3 b=pow(abs(normalize(vBN)),vec3(5.));b/=b.x+b.y+b.z;vec3 q=vB/uS;
  vec3 c1=texture2D(tC,q.zy).rgb*b.x+texture2D(tC,q.xz).rgb*b.y+texture2D(tC,q.xy).rgb*b.z;vec3 n1=texture2D(tN,q.zy).rgb*b.x+texture2D(tN,q.xz).rgb*b.y+texture2D(tN,q.xy).rgb*b.z;
#ifdef TWO
  
#ifndef SHELL
if(vM>.02)
#else
if(false)
#endif
{vec3 p2=vB/uS2;vec3 c2=texture2D(tC2,p2.zy).rgb*b.x+texture2D(tC2,p2.xz).rgb*b.y+texture2D(tC2,p2.xy).rgb*b.z;vec3 n2=texture2D(tN2,p2.zy).rgb*b.x+texture2D(tN2,p2.xz).rgb*b.y+texture2D(tN2,p2.xy).rgb*b.z;float m=clamp(vM,0.,1.);c1=mix(c1,c2,m);n1=mix(n1,n2,m);}
#endif
#ifdef SKIN
  gSk=mix(uSk.x,uSk.y,clamp(vM,0.,1.));
#endif
  float lum=dot(c1,vec3(.33));al=vC.rgb*uTint*mix(vec3(lum),c1,.55)*1.6;ro=n1.b;vec3 dn=vec3(n1.xy*2.-1.,0.)*uNs;
#if !defined(SHELL)
  // living detail: veins that swell and sink, sweat, raw wounds that stay wet
  float nA=n3(vB*13.);
#ifdef SKIN
  if(gSk>.01){float a=abs(n3(vB*vec3(21.,15.,21.)+nA*1.6)-.5),b2=abs(n3(vB*vec3(34.,27.,34.)+7.)-.5);float vein=smoothstep(.055,.0,a)*smoothstep(.35,.62,nA)+.6*smoothstep(.04,.0,b2)*smoothstep(.6,.38,nA);vein*=gSk*(1.-vW)*(.75+.25*sin(uTime*2.4+vB.y*4.));al*=mix(vec3(1.),vec3(.52,.5,.66),vein*.75);dn.x+=(a-.03)*vein*4.;ro=mix(ro,ro*.45,smoothstep(.55,.75,n3(vB*4.3+3.))*gSk*uWet);}
#endif
  if(vW>.01){float g=n3(vB*70.),q=n3(vB*29.);al=mix(al,al*mix(vec3(.55,.35,.35),vec3(1.7,.9,.8),g),vW*.8);ro=mix(ro,.16+.25*g,vW);dn+=vec3(g-.5,q-.5,0.)*1.5*vW;}
  al*=.86+.28*nA;
#endif
vec3 t=normalize(cross(N,vec3(.31,.9,.29)));N=normalize(N+t*dn.x+cross(N,t)*dn.y);
#else
#ifdef WTRI
  vec3 wb=pow(abs(Ng),vec3(6.));wb/=wb.x+wb.y+wb.z;vec3 wq=vP/uS;vec2 u=wq.xz+wq.yy*vec2(.7,.6);vec4 c=texture2D(tC,wq.zy)*wb.x+texture2D(tC,wq.xz)*wb.y+texture2D(tC,wq.xy)*wb.z;vec3 nm=texture2D(tN,wq.zy).rgb*wb.x+texture2D(tN,wq.xz).rgb*wb.y+texture2D(tN,wq.xy).rgb*wb.z;
#else
  vec2 u=vUv2/uS;vec4 c=texture2D(tC,u);vec3 nm=texture2D(tN,u).rgb;
#endif
#ifdef HERO
  /* its own pictures, as they came: shine and metal are in one of their own */vec3 rm=texture2D(tM,u).rgb;nm.b=rm.g;c.a=1.;
#endif
#ifdef SPLIT
  if(vCut<0.)discard;
#endif
#ifdef LEAF
  // a stalk right in front of the eyes is left out instead of filling the view
  if(length(cameraPosition-vP)<.42)discard;
#endif
#ifdef CUT
  {vec2 gx=max(abs(dFdx(u)),abs(dFdy(u)));if(c.a*(1.+.3*max(0.,log2(max(gx.x,gx.y)*512.)))<.42)discard;}
#endif
#ifdef SUIT
#ifdef KIT
  // whatever is yellow cloth in the picture takes the colour the player picked, with its folds and its dirt; the arm band stays pale so that it can be seen
  {float hi=max(c.r,c.g),ye=smoothstep(.16,.36,(min(c.r,c.g)-c.b)/(hi+.02))*smoothstep(.03,.09,hi);al=mix(c.rgb,uTint*hi*1.22,ye);al=mix(al,mix(vec3(.8),uTint,.2)*(.35+1.6*dot(c.rgb,vec3(.333))),clamp((1.-c.a)*2.,0.,1.));}
#else
  al=c.rgb;
#endif
  al*=vC.rgb;
#ifdef SPLIT
  // wet and dark on the inside, and along the edge
  {float e=smoothstep(.002,.016,vCut);if(!gl_FrontFacing){float m=.5+.5*sin(vP.y*61.+3.*sin(vP.x*37.+vP.z*23.));al=mix(vec3(.035,.003,.002),vec3(.13,.012,.009),m);nm.b=.3;nm.xy+=(m-.5)*.25;}else al=mix(vec3(.09,.005,.004),al,e);}
#endif
#else
#ifdef WEAR
  // what can be worn: part of the picture takes the colour that was chosen, or is bare metal
  float wk=clamp((c.a-.5)*2.02,0.,1.);al=mix(c.rgb,c.rgb*uTint,wk*uTk)*vC.rgb;
#else
al=c.rgb*uTint*vC.rgb;
#endif
#endif
#if !defined(NOMAC)
  // the big stains of a scan give its repeat away: they are evened out, and slow variation that never repeats is laid over instead
  {float av=dot(textureLod(tC,u,9.).rgb,vec3(.333)),lo=dot(textureLod(tC,u,5.5).rgb,vec3(.333));al*=mix(1.,clamp((av+.02)/(lo+.02),.5,2.),uFlat);
   vec2 w2=mat2(.86,.51,-.51,.86)*u*.21;float m1=dot(textureLod(tC,w2+.31,3.5).rgb,vec3(.333))/(av+.02);al*=clamp(mix(1.,m1,.1+.3*uFlat),.72,1.25);}
#endif
#if !defined(CUT)&&!defined(SUIT)&&!defined(WEAR)&&!defined(HERO)
  // fibres, grain and pores too small for the scan itself, close to the eye only
  {float near=smoothstep(7.,.6,length(cameraPosition-vP));if(near>0.){vec3 g=texture2D(tN,u*7.3+.17).rgb;nm.xy+=(g.xy-.5)*near*.75;al*=1.+(g.z-.5)*near*.22;}}
#endif
  ro=nm.b;vec3 T=normalize(vT-N*dot(N,vT));vec2 d=(nm.xy*2.-1.)*uNs;vec3 Bt=cross(N,T);
#if defined(SUIT)||defined(HERO)
  if(dot(vT,vT)<.55)Bt=-Bt;
#endif
  N=normalize(N*sqrt(max(1.-dot(d,d),.05))+T*d.x+Bt*d.y);
#endif
  #ifdef SHELL
  al*=.32+1.05*uK;ro=.75;
#endif
  ro=clamp(ro*uRo,.04,1.);vec3 V=normalize(cameraPosition-vP);
#ifdef WEAR
  vec3 o=shade(vP,N,Ng,V,al,ro,uMe*wk)+al*al*al*uEm;
#else
#ifdef HERO
  vec3 o=shade(vP,N,Ng,V,al,ro,rm.b);
#else
  vec3 o=shade(vP,N,Ng,V,al,ro,uMe);
#endif
#endif
#ifdef SUIT
  o*=mix(.06,1.,smoothstep(0.,.3,vC.g)); // no light, and no gleam, deep in a socket or a mouth
#endif
#ifdef TRI
  o=mix(o,vC.rgb*(1.6+uEm),vC.a);
#else
  o+=al*al*vC.a*uEm;
#endif
  o=fogit(o,vP);gl_FragColor=vec4(grade(o*uExp),1.);
#if defined(TRI)||defined(SUIT)
  if(uFade<1.&&fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>uFade)discard;
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const scale={cloth:1,concrete:3,concrete2:3,boardform:2.6,spall:2.6,crumble:2.6,smoothcon:3,hangar:3,garage:3.4,wornfloor:3,crackfloor:2.6,greenpaint:2.6,brick:2,brickred:2.2,brickpatch:2.4,brickpaint:2.4,whitebrick:2,plaster:2.6,plasterclean:2.4,plasterpeel:2.6,plasterruin:2.6,mould:2.8,yellowplaster:2.8,peelpaint:2.6,decrepit:2.6,blueplaster:2.8,siding:2.4,plankwall:2.4,bluewood:2.2,rust:2.4,rust2:2.4,metal:2.4,steel:2.8,tread:1.4,corrugated:2.4,container:2.6,greenmetal:2.6,shutter:2.2,rustgrid:2.4,officecarpet:1.2,checkcarpet:2.4,redcarpet:1.4,woodfloor:2.2,parquet:2,darkfloor:2.2,planks:2.2,rawfloor:2.2,panel:2.6,oldplank:2.2,pooltile:1.8,bluetile:1.7,greentile:1.6,subway:1.7,greensubway:1.7,mosaic:1.6,hextile:1.6,dirtytile:2.2,terrazzo:2,darkterrazzo:2,lino:2,checker:2,marble:2.6,darkmarble:2.6,greenmarble:2.6,stoneblock:2.6,sandstone:2.8,castle:2.8,cobble:2.2,cobblefan:2.4,slab:2.6,rock:3,darkrock:3.2,redrock:3.4,mossrock:3,moon:4,whiterock:3.2,dirt:2.4,mud:2.4,leaves:2.4,autumn:2.4,crackedmud:2.6,gravel:2,grass:1.8,deadgrass:2.2,rockyground:2.8,sand:2.8,wetsand:2.6,snow:2.8,packsnow:2.4,ice:3.4,asphalt:3,oldasphalt:3,ash:2.8,facade:11,facade2:11,shingle:2.4,rooftile:2.4,hedge:1.4,bark:1.2,palebark:1.2,redbark:1.2,fabric:0.6,leather:0.8,plastic:1.4,cardboard:1.2,foil:1.2,thatch:2.2,wallpaper:2.4,carpet:1.2,ceiling:2.4,panelpaint:2.6,concretewet:4,hotelwall:1.8,hotelcarpet:2.2,neon:2.6,curtain:1.9,scifi:2.4,straw:1.8,lava:5};
// how much of a scan's own big stains to take out
const FLAT={wallpaper:0,carpet:0,ceiling:0,officecarpet:.7,garage:.55,boardform:.5,smoothcon:.6,hotelwall:.6,facade:0,facade2:0,siding:.5,checker:0,mosaic:0,hotelcarpet:.2,grass:.6,dirt:.5,asphalt:.6};
const glossy=new Set('pooltile bluetile greentile marble ice checker scifi concretewet metal woodfloor asphalt panel plastic facade facade2 terrazzo darkterrazzo subway greensubway mosaic hextile dirtytile darkmarble greenmarble lino parquet darkfloor steel tread corrugated container greenmetal shutter leather foil whitebrick hangar rust garage'.split(' ')),metal={metal:.22,steel:.75,rust:.3,rust2:.25,tread:.7,foil:.9,corrugated:.25};
export function surface(name,o={}){const m=new THREE.ShaderMaterial({name,vertexShader:VERT,fragmentShader:FRAG,side:o.double||name.startsWith('lf_')?THREE.DoubleSide:THREE.FrontSide,defines:{...(lite?{LITE:1}:{}),...(name.startsWith('lf_')?{CUT:1,LEAF:1,NOMAC:1}:{}),...(o.gloss??glossy.has(name)?{GLOSS:1}:{}),...(o.sway?{SWAY:1}:{}),...(o.tri?{WTRI:1}:{})},uniforms:{...G,tC:{value:tex(name,'c')},tN:{value:tex(name,'n')},uS:{value:(o.scale||1)*(name.startsWith('lf_')?1:scale[name]||2)},uRo:{value:o.rough??1},uMe:{value:o.metal??metal[name]??0},uNs:{value:o.bump??1.15},uEm:{value:o.em??3},uTint:{value:new THREE.Color(o.tint??0xffffff)},uFlat:{value:o.flat??FLAT[name]??.45}}});return m}
export function propMat(name,M,tint,mv){const H=M.h,m=new THREE.ShaderMaterial({name:'prop',vertexShader:VERT,fragmentShader:FRAG,side:THREE.DoubleSide,defines:{NOMAC:1,...(mv==='spin'?{SPIN:1}:mv==='swing'?{SWING:1}:{}),...(M.al?{CUT:1}:{GLOSS:1}),...(H?{HERO:1}:{}),...(lite?{LITE:1}:{})},uniforms:{...G,...(H?{tC:{value:tex(name,'hc',1,H.c)},tN:{value:tex(name,'hn',1,H.n)},tM:{value:tex(name,'hm',1,H.m)}}:{tC:{value:tex(name,'c',1)},tN:{value:tex(name,'n',1)}}),uS:{value:1},uRo:{value:1},uMe:{value:M.me??0},uNs:{value:1},uEm:{value:0},uFlat:{value:0},uTint:{value:new THREE.Color(tint?+tint:0xffffff)}}});return m}
// o: {c: another picture for the same shape, tint, me: how much of it is metal, em: glow, ro}
export const wearMat=(name,o={})=>new THREE.ShaderMaterial({name:'wear',vertexShader:VERT,fragmentShader:FRAG,side:o.one?THREE.FrontSide:THREE.DoubleSide,defines:{WEAR:1,NOMAC:1,GLOSS:1,...(lite?{LITE:1}:{})},uniforms:{...G,tC:{value:tex(o.c||name,'c','wear')},tN:{value:tex(name,'n','wear')},uS:{value:1},uRo:{value:o.ro??1},uMe:{value:o.me??0},uNs:{value:o.ns??1},uEm:{value:o.em??0},uFlat:{value:0},uTk:{value:o.tint!=null?1:0},uTint:{value:new THREE.Color(o.tint??0xffffff)}}});
const worn=o=>new THREE.ShaderMaterial({name:'suit',vertexShader:VERT,fragmentShader:FRAG,side:THREE.DoubleSide,defines:{SUIT:1,NOMAC:1,GLOSS:1,...(o.tex==='suit'?{KIT:1}:{}),...(o.split?{SPLIT:1}:{}),...(lite?{LITE:1}:{})},uniforms:{...G,tC:{value:tex(o.tex,'c')},tN:{value:tex(o.tex,'n')},uS:{value:1},uRo:{value:o.ro||1},uMe:{value:0},uNs:{value:1},uEm:{value:o.em??1.5},uFlat:{value:0},uFade:{value:1},uTint:{value:new THREE.Color(o.tint??0xffffff)},uGlitch:{value:0},uBr:{value:0}}});
export function creature(o){if(o.uv)return worn(o);/* bodies with pictures of their own */return new THREE.ShaderMaterial({name:'creature',vertexShader:VERT,fragmentShader:FRAG,side:THREE.DoubleSide,defines:{TRI:1,TWO:1,...(o.gloss||o.skin||o.skin2?{GLOSS:1}:{}),...(o.skin||o.skin2?{SKIN:1}:{}),...(o.shell?{SHELL:1}:{}),},uniforms:{...G,tC:{value:tex(o.tex,'c')},tN:{value:tex(o.tex,'n')},tC2:{value:tex(o.tex2||o.tex,'c')},tN2:{value:tex(o.tex2||o.tex,'n')},uS:{value:o.scale||.55},uS2:{value:o.scale2||.7},uFade:{value:1},uRo:{value:o.rough??1},uMe:{value:o.metal??0},uNs:{value:o.bump??.85},uEm:{value:o.em??1.5},uTint:{value:new THREE.Color(o.tint??0xffffff)},uGlitch:{value:0},uSk:{value:new THREE.Vector2(o.skin||0,o.skin2||0)},uBr:{value:0},uWet:{value:o.wet??.8},...(o.shell?{uK:{value:o.k},uLen:{value:o.len},uAll:{value:o.all?1:0}}:{})}})}
export function fur(o){const m=creature({...o,shell:1,bump:.2});if(o.fade)m.uniforms.uFade=o.fade;return m}
// grime, cracks, leaks and prints: one transparent sheet laid over the level
export const decalMat=()=>new THREE.ShaderMaterial({name:'decals',transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,defines:lite?{LITE:1}:{},vertexShader:`attribute vec4 col;varying vec4 vC;varying vec3 vP,vN;varying vec2 vU;void main(){vC=col;vU=uv;vN=normal;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,fragmentShader:`#include <common>\nvarying vec4 vC;varying vec3 vP,vN;varying vec2 vU;uniform sampler2D tC;${LIGHT}
void main(){vec4 t=texture2D(tC,vU);float a=t.a*vC.a;if(a<.015)discard;vec3 V=normalize(cameraPosition-vP),N=normalize(vN);vec3 o=fogit(shade(vP,N,N,V,t.rgb*vC.rgb,.72,0.),vP);gl_FragColor=vec4(grade(o*uExp),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,uniforms:{...G,tC:{value:tex('decals','c')}}});
// unlit emissive for lamps and signs; follows the level's power
export const glow=()=>new THREE.ShaderMaterial({vertexShader:`attribute vec4 col;varying vec4 vC;varying vec3 vP;void main(){vC=col;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:`#include <common>\nvarying vec4 vC;varying vec3 vP;uniform sampler2D tC;${LIGHT}
void main(){float f=vC.a<.5?mix(1.,step(.35,fract(sin(floor(uTime*13.)+vC.a*917.)*43758.5)),.8):1.;vec3 o=vC.rgb*4.6*f*mix(.015,1.,vC.a>1.5?1.:uPower);gl_FragColor=vec4(grade(fogit(o,vP)*max(uExp,.8)),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,uniforms:{...G},side:THREE.DoubleSide});
export const water=o=>new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,defines:{GLOSS:1},vertexShader:`varying vec3 vP;uniform float uTime,uWave;void main(){vec4 w=modelMatrix*vec4(position,1.);w.y+=uWave*(sin(w.x*.35+uTime*.9)+sin(w.z*.27+uTime*.7+w.x*.1)+.5*sin((w.x+w.z)*.8+uTime*1.6));vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:`#include <common>\nvarying vec3 vP;uniform vec3 uCol;uniform float uAl,uRip;${LIGHT}
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
float wv(vec2 p){float t=uTime;mat2 m=mat2(.8,.6,-.6,.8);float a=vn(p*.9+vec2(t*.22,t*.13));p=m*p;a+=.55*vn(p*2.1-vec2(t*.31,t*.17));p=m*p;a+=.3*vn(p*4.7+vec2(-t*.5,t*.42));return a*2.2;}
void main(){vec2 p=vP.xz;float e=.06,h=wv(p),dd=length(vP-cameraPosition);vec3 N=normalize(vec3(-(wv(p+vec2(e,0.))-h),e*uRip*.55*(1.+dd*.09),-(wv(p+vec2(0.,e))-h)));vec3 V=normalize(cameraPosition-vP);bool un=V.y<0.;if(un)N=-N;float nv=max(dot(N,V),0.);float fr=.02+.98*pow(1.-nv,5.);
vec3 I=irr(vP+vec3(0.,.4,0.));vec3 o=shade(vP,N,vec3(0.,un?-1.:1.,0.),V,uCol*.35,.06,0.)+uCol*I*.4;float ca=pow(1.-abs(fract(h*.9)*2.-1.),7.)*.12*exp(-dd*.12);o+=I*ca;float al=clamp(mix(uAl,1.,fr)+ca,0.,1.);if(un)al=.75;gl_FragColor=vec4(grade(fogit(o,vP)*uExp),al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,uniforms:{...G,uCol:{value:new THREE.Color(o.color??0x2f8f9c)},uAl:{value:o.alpha??.45},uRip:{value:o.ripple??26},uWave:{value:o.wave??0}}});
const skyBase=new URL('../assets/sky/',import.meta.url).href,skies=new Map(),sunU={overcast:.514,mist:.527,grey:.5,storm:.577,partly:.354,clear:.591,sunset:.564,pink:.6,fire:.559,gold:.613,dramatic:.62,winter:.687,dawn:.601,milky:.5,purple:.5,moonlit:.5,aurora:.5,stars:.5};
export function skyTex(n){if(!skies.has(n)){const e={};e.p=new Promise(r=>{e.t=loader.load(skyBase+n+'.webp',r,undefined,r)});const t=e.t;t.wrapS=THREE.RepeatWrapping;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.colorSpace=THREE.SRGBColorSpace;skies.set(n,e)}return skies.get(n)}
export const sky=o=>new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,fragmentShader:`#include <common>\nvarying vec3 vD;uniform vec3 uA,uB,uSunD,uSunC,uFogC;uniform float uStars,uCloud,uTime,uExp,uDisc,uGain,uGr,uRot;uniform sampler2D uPano;${GRADE}
float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,45.16)))*43758.5);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(vec3(i,1.)),h(vec3(i+vec2(1.,0.),1.)),f.x),mix(h(vec3(i+vec2(0.,1.),1.)),h(vec3(i+1.,1.)),f.x),f.y);}
float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*n2(p);p=p*2.03+7.;a*=.5;}return r;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(uB,uA,pow(y,.45));float s=max(dot(d,uSunD),0.);c+=uSunC*(smoothstep(uDisc,uDisc+.0006,s)*5.*(.8+.2*fb(d.xy*60.))+pow(s,120.)*.35+pow(s,9.)*.10);
if(uGain>0.){float el=acos(clamp(d.y,-1.,1.))/1.7181;vec3 p=texture2D(uPano,vec2(atan(d.z,d.x)*.15915494+.5+uRot+uTime*.00035,1.-min(el,.995))).rgb;float l=dot(p,vec3(.2126,.7152,.0722));vec3 g=mix(uB,uA,pow(y,.45));c=mix(p*uGain,g*clamp(l*3.4,.12,3.2),uGr)+uSunC*(smoothstep(uDisc,uDisc+.0006,s)*3.+pow(s,60.)*.12);}
else{if(uStars>0.&&d.y>0.){vec3 q=d*190.;vec3 i=floor(q);float r=h(i);float st=smoothstep(.55,0.,length(fract(q)-.5))*step(.9965,r);c+=st*uStars*(.6+.4*sin(uTime*2.+r*900.))*vec3(.8+.4*h(i+3.),.9,1.1);}
if(uCloud>0.&&d.y>.01){vec2 u=d.xz/(d.y+.12)*1.1+uTime*.006;float k=smoothstep(.62-uCloud*.4,.95-uCloud*.25,fb(u*1.4));c=mix(c,mix(uB*.55,uB*1.35+uSunC*.08,fb(u*3.+2.)),k*smoothstep(.01,.2,d.y));}}
c=mix(uFogC,c,smoothstep(-.02,.22,d.y));gl_FragColor=vec4(grade(c*uExp),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,uniforms:{uPano:{value:o.p?skyTex(o.p).t:blk},uGain:{value:o.p?o.gain??1:0},uGr:{value:o.gr??.5},uRot:{value:o.p?sunU[o.p]-.5-Math.atan2(o.dir[2],o.dir[0])/6.28318:0},uA:{value:new THREE.Color(o.top)},uB:{value:new THREE.Color(o.hor)},uSunD:{value:new THREE.Vector3(...o.dir).normalize()},uSunC:{value:new THREE.Color(o.sun??0)},uStars:{value:o.stars??0},uCloud:{value:o.cloud??0},uDisc:{value:o.disc??.9994},uTime:G.uTime,uFogC:G.uFogC,uExp:G.uExp,uGrade:G.uGrade,uLift:G.uLift}});
