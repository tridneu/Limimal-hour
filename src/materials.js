import * as THREE from '../vendor/three.module.js';
const loader=new THREE.TextureLoader(),cache=new Map();
export const texBase=new URL('../assets/tex/',import.meta.url).href;
let aniso=4,lite=false;export const setLite=v=>lite=v;
export const setAniso=a=>aniso=a;
export function tex(name,kind){const k=name+'_'+kind;if(cache.has(k))return cache.get(k).t;const e={};e.p=new Promise(res=>{e.t=loader.load(texBase+k+'.webp',res,undefined,()=>{console.warn('texture missing',k);res()})});const t=e.t;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;t.colorSpace=kind==='c'?THREE.SRGBColorSpace:THREE.NoColorSpace;cache.set(k,e);return t}
export const texReady=n=>Promise.all(n.flatMap(x=>[tex(x,'c'),tex(x,'n')]).map(()=>0).concat([...cache.values()].map(e=>e.p)));
export function dropTextures(keep){for(const [k,e] of cache){if(!keep.has(k.slice(0,-2))){e.t.dispose();cache.delete(k)}}}
const white3=(()=>{const t=new THREE.Data3DTexture(new Uint8Array([90,90,90,255]),1,1,1);t.needsUpdate=true;return t})(),blk=(()=>{const t=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);t.needsUpdate=true;return t})();
// shared by every material: swapped when a level loads
export const G={uVol:{value:white3},uVolD:{value:white3},uVMin:{value:new THREE.Vector3()},uVSize:{value:new THREE.Vector3(1,1,1)},uPower:{value:1},uAmbient:{value:new THREE.Color(0,0,0)},uFogC:{value:new THREE.Color(0,0,0)},uFogD:{value:.05},uFogH:{value:0},uTime:{value:0},
  uFP:{value:Array.from({length:4},()=>new THREE.Vector3())},uFD:{value:Array.from({length:4},()=>new THREE.Vector3(0,0,-1))},uFC:{value:Array.from({length:4},()=>new THREE.Vector3())},
  uCeil:{value:blk},uCeilR:{value:new THREE.Vector4(0,0,1,3)},uSky:{value:new THREE.Color(0,0,0)},uExp:{value:1},uGlitch:{value:0}};
const LIGHT=`
precision highp sampler3D;
uniform sampler3D uVol,uVolD;uniform vec3 uVMin,uVSize,uAmbient,uFogC,uSky;uniform float uPower,uFogD,uFogH,uTime,uExp;
uniform vec3 uFP[4],uFD[4],uFC[4];uniform sampler2D uCeil;uniform vec4 uCeilR;
vec3 vUV(vec3 p){return(p-uVMin)/uVSize;}
vec3 irr(vec3 p){return texture(uVol,vUV(p)).rgb*uPower+uAmbient;}
#ifdef SKIN
float gSk;
#endif
vec3 shade(vec3 P,vec3 N,vec3 Ng,vec3 V,vec3 alb,float ro,float me){
  vec3 q=vUV(P+Ng*.28);vec3 I=texture(uVol,q).rgb*uPower;vec4 dd=texture(uVolD,q);vec3 L=normalize(dd.xyz*2.-1.+vec3(0.,1e-3,0.));float k=dd.a;
  float nl=max(dot(N,L),0.);vec3 E=I*((1.-k)+k*nl*1.75)+uAmbient*(.6+.4*N.y);
  float a=max(ro*ro,.02);vec3 F0=mix(vec3(.04),alb,me);float nv=max(dot(N,V),.001);
#ifdef SKIN
  vec3 wr=clamp((dot(N,L)+vec3(.55,.22,.12))/vec3(1.55,1.22,1.12),0.,1.);E=mix(E,I*((1.-k)*vec3(1.05,.98,.96)+k*wr*1.75)+uAmbient,gSk);E+=I*k*gSk*vec3(.5,.09,.05)*pow(max(dot(-V,L),0.),3.)*.8;
#endif
  vec3 dif=alb*(1.-me)*E;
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
  sp+=env*Fr*(1.-.6*ro);
#endif
  for(int i=0;i<4;i++){vec3 c=uFC[i];if(c.r+c.g+c.b<.001)continue;vec3 l=uFP[i]-P;float d=length(l);l/=d;float s=dot(-l,uFD[i]);float cone=smoothstep(.80,.965,s)*.8+smoothstep(.955,.995,s)*.7+smoothstep(.5,.9,s)*.05;if(cone<=0.)continue;float n2=max(dot(N,l),0.);vec3 e=c*cone*1.3*d/((d+.85)*(1.+.09*d*d))*n2;
#ifdef SKIN
  {float nr=dot(N,l);vec3 w3=clamp((vec3(nr)+vec3(.42,.16,.08))/vec3(1.42,1.16,1.08),0.,1.);e=mix(e,c*cone*1.3*d/((d+.85)*(1.+.09*d*d))*w3,gSk);}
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
attribute vec4 mx;varying vec3 vB,vBN;varying float vM;
#ifdef SHELL
uniform float uK,uLen,uAll;
#endif
#else
attribute vec3 tan3;
#endif
uniform float uTime,uGlitch;
void main(){
  vC=col;vec3 objectNormal=normal;vec3 transformed=position;
#ifdef TRI
  vB=position;vBN=normal;vM=mx.x;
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
#ifdef SWAY
  vec3 o=M[3].xyz;transformed.xz+=vec2(sin(uTime*1.3+o.x*.6+o.z*.4),cos(uTime*1.1+o.z*.7))*.07*position.y*position.y;
#endif
  vec4 w=M*vec4(transformed,1.);vN=normalize(mat3(M)*objectNormal);
#ifndef TRI
  vT=mat3(M)*tt;
#endif
  if(uGlitch>0.)w.xyz+=.12*uGlitch*sin(w.yzx*9.+uTime*37.);
  vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FRAG=`
#include <common>
varying vec4 vC;varying vec3 vP,vN,vT;varying vec2 vUv2;
uniform sampler2D tC,tN;uniform float uS,uRo,uMe,uNs,uEm;uniform vec3 uTint;
#ifdef TRI
uniform sampler2D tC2,tN2;uniform float uS2,uFade;varying vec3 vB,vBN;varying float vM;
#endif
${LIGHT}
#ifdef SKIN
uniform vec2 uSk;
#endif
#ifdef SHELL
uniform float uK,uAll;
#endif
void main(){
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 Ng=N;vec3 al;float ro;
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
  float lum=dot(c1,vec3(.33));al=vC.rgb*uTint*mix(vec3(lum),c1,.55)*1.6;ro=n1.b;vec3 dn=vec3(n1.xy*2.-1.,0.)*uNs;vec3 t=normalize(cross(N,vec3(.31,.9,.29)));N=normalize(N+t*dn.x+cross(N,t)*dn.y);
#else
#ifdef WTRI
  vec3 wb=pow(abs(Ng),vec3(6.));wb/=wb.x+wb.y+wb.z;vec3 wq=vP/uS;vec2 u=wq.xz+wq.yy*vec2(.7,.6);vec4 c=texture2D(tC,wq.zy)*wb.x+texture2D(tC,wq.xz)*wb.y+texture2D(tC,wq.xy)*wb.z;vec3 nm=texture2D(tN,wq.zy).rgb*wb.x+texture2D(tN,wq.xz).rgb*wb.y+texture2D(tN,wq.xy).rgb*wb.z;
#else
  vec2 u=vUv2/uS;vec4 c=texture2D(tC,u);vec3 nm=texture2D(tN,u).rgb;
#endif
al=c.rgb*uTint*vC.rgb;
#ifndef LITE
  float mac=dot(texture2D(tC,u*.137+.31).rgb,vec3(.33));float av=dot(textureLod(tC,u,9.).rgb,vec3(.33));al*=clamp(mix(1.,mac/(av+.02),.45),.55,1.35);
#endif
  ro=nm.b;vec3 T=normalize(vT-N*dot(N,vT));vec2 d=(nm.xy*2.-1.)*uNs;vec3 Bt=cross(N,T);N=normalize(N*sqrt(max(1.-dot(d,d),.05))+T*d.x+Bt*d.y);
#endif
  #ifdef SHELL
  al*=.32+1.05*uK;ro=.75;
#endif
  ro=clamp(ro*uRo,.04,1.);vec3 V=normalize(cameraPosition-vP);
  vec3 o=shade(vP,N,Ng,V,al,ro,uMe);
#ifdef TRI
  o=mix(o,vC.rgb*(1.6+uEm),vC.a);
#else
  o+=al*al*vC.a*uEm;
#endif
  o=fogit(o,vP);gl_FragColor=vec4(o*uExp,1.);
#ifdef TRI
  if(uFade<1.&&fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>uFade)discard;
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const scale={wallpaper:2,carpet:1.6,ceiling:1.8,concrete:3,concretewet:4,brick:2.2,rust:2.4,metal:2.4,scifi:2.4,officecarpet:2,plaster:2.8,hotelwall:1.8,hotelcarpet:2.2,woodfloor:2,planks:1.6,panel:3,pooltile:1.6,bluetile:1.6,greentile:1.6,checker:2,marble:2.4,rock:3.5,moon:9,dirt:2.6,grass:1.8,straw:1.8,hedge:1.1,sand:2.4,snow:2.6,ice:4,asphalt:2.6,stoneblock:2.2,cobble:1.8,neon:2.6,ash:2.4,lava:5,facade:12,shingle:2.6,siding:2,curtain:1.9,fabric:.8,plastic:1,bark:.9};
const glossy=new Set(['pooltile','bluetile','greentile','marble','ice','checker','scifi','concretewet','metal','woodfloor','asphalt','panel','plastic','facade']);
export function surface(name,o={}){const m=new THREE.ShaderMaterial({name,vertexShader:VERT,fragmentShader:FRAG,side:o.double?THREE.DoubleSide:THREE.FrontSide,defines:{...(lite?{LITE:1}:{}),...(o.gloss??glossy.has(name)?{GLOSS:1}:{}),...(o.sway?{SWAY:1}:{}),...(o.tri?{WTRI:1}:{})},uniforms:{...G,tC:{value:tex(name,'c')},tN:{value:tex(name,'n')},uS:{value:(o.scale||1)*(scale[name]||2)},uRo:{value:o.rough??(name==='asphalt'?2.1:1)},uMe:{value:o.metal??(name==='metal'?.65:name==='rust'?.25:0)},uNs:{value:o.bump??(name==='asphalt'?.55:1)},uEm:{value:o.em??3},uTint:{value:new THREE.Color(o.tint??0xffffff)}}});return m}
export function creature(o){return new THREE.ShaderMaterial({name:'creature',vertexShader:VERT,fragmentShader:FRAG,side:THREE.DoubleSide,defines:{TRI:1,TWO:1,...(o.gloss||o.skin||o.skin2?{GLOSS:1}:{}),...(o.skin||o.skin2?{SKIN:1}:{}),...(o.shell?{SHELL:1}:{})},uniforms:{...G,tC:{value:tex(o.tex,'c')},tN:{value:tex(o.tex,'n')},tC2:{value:tex(o.tex2||o.tex,'c')},tN2:{value:tex(o.tex2||o.tex,'n')},uS:{value:o.scale||.55},uS2:{value:o.scale2||.7},uFade:{value:1},uRo:{value:o.rough??1},uMe:{value:o.metal??0},uNs:{value:o.bump??.85},uEm:{value:o.em??1.5},uTint:{value:new THREE.Color(o.tint??0xffffff)},uGlitch:{value:0},uSk:{value:new THREE.Vector2(o.skin||0,o.skin2||0)},...(o.shell?{uK:{value:o.k},uLen:{value:o.len},uAll:{value:o.all?1:0}}:{})}})}
export function fur(o){const m=creature({...o,shell:1,bump:.2});if(o.fade)m.uniforms.uFade=o.fade;return m}
// unlit emissive for lamps and signs; follows the level's power
export const glow=()=>new THREE.ShaderMaterial({vertexShader:`attribute vec4 col;varying vec4 vC;varying vec3 vP;void main(){vC=col;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:`#include <common>\nvarying vec4 vC;varying vec3 vP;uniform sampler2D tC;${LIGHT}
void main(){float f=vC.a<.5?mix(1.,step(.35,fract(sin(floor(uTime*13.)+vC.a*917.)*43758.5)),.8):1.;vec3 o=vC.rgb*2.6*f*mix(.015,1.,vC.a>1.5?1.:uPower);gl_FragColor=vec4(fogit(o,vP)*max(uExp,.8),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,uniforms:{...G},side:THREE.DoubleSide});
export const water=o=>new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,defines:{GLOSS:1},vertexShader:`varying vec3 vP;uniform float uTime,uWave;void main(){vec4 w=modelMatrix*vec4(position,1.);w.y+=uWave*(sin(w.x*.35+uTime*.9)+sin(w.z*.27+uTime*.7+w.x*.1)+.5*sin((w.x+w.z)*.8+uTime*1.6));vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:`#include <common>\nvarying vec3 vP;uniform vec3 uCol;uniform float uAl,uRip;${LIGHT}
float wv(vec2 p){float t=uTime;return sin(p.x*2.1+t*1.1+sin(p.y*1.3+t*.6)*1.4)+sin(p.y*2.7-t*.9+sin(p.x*1.7-t*.5)*1.3)+.6*sin((p.x+p.y)*4.3+t*1.7)+.4*sin((p.x*3.-p.y*2.)*3.1-t*2.1);}
void main(){vec2 p=vP.xz;float e=.05,h=wv(p);vec3 N=normalize(vec3(-(wv(p+vec2(e,0.))-h),e*uRip,-(wv(p+vec2(0.,e))-h)));vec3 V=normalize(cameraPosition-vP);bool un=V.y<0.;if(un)N=-N;float nv=max(dot(N,V),0.);float fr=.02+.98*pow(1.-nv,5.);
vec3 I=irr(vP+vec3(0.,.4,0.));vec3 o=shade(vP,N,vec3(0.,un?-1.:1.,0.),V,uCol*.35,.06,0.)+uCol*I*.4;float ca=pow(max(0.,sin(h*1.6)),6.)*.05;o+=I*ca;float al=clamp(mix(uAl,1.,fr)+ca,0.,1.);if(un)al=.75;gl_FragColor=vec4(fogit(o,vP)*uExp,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,uniforms:{...G,uCol:{value:new THREE.Color(o.color??0x2f8f9c)},uAl:{value:o.alpha??.45},uRip:{value:o.ripple??26},uWave:{value:o.wave??0}}});
export const sky=o=>new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,fragmentShader:`#include <common>\nvarying vec3 vD;uniform vec3 uA,uB,uSunD,uSunC,uFogC;uniform float uStars,uCloud,uTime,uExp,uDisc;
float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,45.16)))*43758.5);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(vec3(i,1.)),h(vec3(i+vec2(1.,0.),1.)),f.x),mix(h(vec3(i+vec2(0.,1.),1.)),h(vec3(i+1.,1.)),f.x),f.y);}
float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*n2(p);p=p*2.03+7.;a*=.5;}return r;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(uB,uA,pow(y,.45));float s=max(dot(d,uSunD),0.);c+=uSunC*(smoothstep(uDisc,uDisc+.0006,s)*5.*(.8+.2*fb(d.xy*60.))+pow(s,120.)*.35+pow(s,9.)*.10);
if(uStars>0.&&d.y>0.){vec3 q=d*190.;vec3 i=floor(q);float r=h(i);float st=smoothstep(.55,0.,length(fract(q)-.5))*step(.9965,r);c+=st*uStars*(.6+.4*sin(uTime*2.+r*900.))*vec3(.8+.4*h(i+3.),.9,1.1);}
if(uCloud>0.&&d.y>.01){vec2 u=d.xz/(d.y+.12)*1.1+uTime*.006;float k=smoothstep(.62-uCloud*.4,.95-uCloud*.25,fb(u*1.4));c=mix(c,mix(uB*.55,uB*1.35+uSunC*.08,fb(u*3.+2.)),k*smoothstep(.01,.2,d.y));}
c=mix(uFogC,c,smoothstep(-.02,.22,d.y));gl_FragColor=vec4(c*uExp,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,uniforms:{uA:{value:new THREE.Color(o.top)},uB:{value:new THREE.Color(o.hor)},uSunD:{value:new THREE.Vector3(...o.dir).normalize()},uSunC:{value:new THREE.Color(o.sun??0)},uStars:{value:o.stars??0},uCloud:{value:o.cloud??0},uDisc:{value:o.disc??.9994},uTime:G.uTime,uFogC:G.uFogC,uExp:G.uExp}});
