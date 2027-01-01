// Pictures arrive as files the graphics chip cannot use as they are: unpacked, one of 2048 by 2048 takes 22 MB, and a level holds a hundred and more.
// This packs each one again right on the chip, in the form that chip reads natively: a quarter of the memory, and less to fetch for every pixel drawn.
// ASTC 4x4 on headsets, BC7 on computers. What cannot be packed stays as it was.
const VS=`#version 300 es
void main(){gl_Position=vec4(vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.))[gl_VertexID],0.,1.);}`;
const FS=(kind)=>`#version 300 es
precision highp float;precision highp int;precision highp usampler2D;precision highp sampler2D;
uniform sampler2D t;uniform int lod;uniform bool enc;out uvec4 o;
${kind==='astc'?'#define N 7.':'#define N 15.'}
vec4 c[16];
vec3 srgb(vec3 v){return mix(1.055*pow(max(v,1e-6),vec3(1./2.4))-.055,v*12.92,lessThanEqual(v,vec3(.0031308)));}
void put(inout uvec4 r,int at,uint v,int n){int k=at>>5,s=at&31;r[k]|=v<<uint(s);if(s+n>32)r[k+1]|=v>>uint(32-s);}
void main(){
  ivec2 S=textureSize(t,lod),b=ivec2(gl_FragCoord.xy)*4;vec4 m=vec4(0.);
  for(int i=0;i<16;i++){vec4 q=texelFetch(t,min(b+ivec2(i&3,i>>2),S-1),lod);if(enc)q.rgb=srgb(q.rgb);${kind==='astc'?'q.a=1.;':''}c[i]=q;m+=q;}
  m/=16.;
  // the line through colour space these sixteen lie along
  mat4 C=mat4(0.);vec4 lo=vec4(1.),hi=vec4(0.);for(int i=0;i<16;i++){vec4 d=c[i]-m;C+=outerProduct(d,d);lo=min(lo,c[i]);hi=max(hi,c[i]);}
  vec4 a=hi-lo+1e-5;{/* start along the channel that changes most, with the right signs */int k=a.r>=a.g&&a.r>=a.b&&a.r>=a.a?0:a.g>=a.b&&a.g>=a.a?1:a.b>=a.a?2:3;a=C[k]+1e-7;}
  for(int i=0;i<6;i++){a=C*a;float l=max(max(abs(a.r),abs(a.g)),max(abs(a.b),abs(a.a)));if(l<1e-12){a=vec4(.5);break;}a/=l;}
  a/=max(length(a),1e-6);float p0=1e9,p1=-1e9;for(int i=0;i<16;i++){float d=dot(c[i]-m,a);p0=min(p0,d);p1=max(p1,d);}
  vec4 e0=clamp(m+a*p0,0.,1.),e1=clamp(m+a*p1,0.,1.);
  // twice: which step each one takes, then the two ends that suit those steps best
  for(int k=0;k<2;k++){vec4 d=e1-e0;float l=dot(d,d);if(l<1e-9)break;float aa=0.,ab=0.,bb=0.;vec4 x=vec4(0.),y=vec4(0.);
    for(int i=0;i<16;i++){float w=floor(clamp(dot(c[i]-e0,d)/l,0.,1.)*N+.5)/N,u=1.-w;aa+=u*u;ab+=u*w;bb+=w*w;x+=u*c[i];y+=w*c[i];}
    float D=aa*bb-ab*ab;if(abs(D)<1e-5)break;e0=clamp((x*bb-y*ab)/D,0.,1.);e1=clamp((y*aa-x*ab)/D,0.,1.);}
  uvec4 r=uvec4(0u);
${kind==='astc'?`
  uvec3 q0=uvec3(e0.rgb*255.+.5),q1=uvec3(e1.rgb*255.+.5);if(q1.r+q1.g+q1.b<q0.r+q0.g+q0.b){uvec3 s=q0;q0=q1;q1=s;}
  put(r,0,0x53u,11);put(r,13,8u,4);put(r,17,q0.r,8);put(r,25,q1.r,8);put(r,33,q0.g,8);put(r,41,q1.g,8);put(r,49,q0.b,8);put(r,57,q1.b,8);
  vec3 f0=vec3(q0)/255.,d=vec3(q1)/255.-f0;float l=dot(d,d);
  for(int i=0;i<16;i++){uint w=l<1e-9?0u:uint(clamp(dot(c[i].rgb-f0,d)/l,0.,1.)*7.+.5);for(int j=0;j<3;j++)if(((w>>uint(j))&1u)!=0u){int at=127-3*i-j;r[at>>5]|=1u<<uint(at&31);}}
`:`
  // seven bits a channel and one that the four share
  uvec4 q0,q1;uint P0=1u,P1=1u;{float b0=1e9,b1=1e9;for(uint p=0u;p<2u;p++){vec4 f=float(p)*vec4(1.),u=clamp(floor((e0*255.-f)/2.+.5),0.,127.),v=clamp(floor((e1*255.-f)/2.+.5),0.,127.),g=(u*2.+f)/255.-e0,h=(v*2.+f)/255.-e1;g.a*=e0.a>.998?40.:1.;h.a*=e1.a>.998?40.:1.;float x=dot(g,g),y=dot(h,h);if(x<b0){b0=x;q0=uvec4(u);P0=p;}if(y<b1){b1=y;q1=uvec4(v);P1=p;}}}
  vec4 f0=vec4(q0*2u+P0)/255.,d=vec4(q1*2u+P1)/255.-f0;float l=dot(d,d);uint w[16];for(int i=0;i<16;i++)w[i]=l<1e-9?0u:uint(clamp(dot(c[i]-f0,d)/l,0.,1.)*15.+.5);
  if(w[0]>7u){uvec4 s=q0;q0=q1;q1=s;uint z=P0;P0=P1;P1=z;for(int i=0;i<16;i++)w[i]=15u-w[i];}
  put(r,0,64u,7);for(int k=0;k<4;k++){put(r,7+14*k,q0[k],7);put(r,14+14*k,q1[k],7);}put(r,63,P0,1);put(r,64,P1,1);put(r,65,w[0],3);for(int i=1;i<16;i++)put(r,64+4*i,w[i],4);
`}
  o=r;}`;
export class Squeeze{
  constructor(R){this.R=R;const g=this.g=R.getContext();this.n=0;this.saved=0;const want=/[?&]pack\b/.test(location.search),A=g.getExtension('WEBGL_compressed_texture_astc'),B=!A&&want&&g.getExtension('EXT_texture_compression_bptc');this.kind=A?'astc':B?'bc7':null;/* a computer that draws without a graphics chip gains nothing and would take minutes */const I=g.getExtension('WEBGL_debug_renderer_info');if(this.kind&&/swiftshader|llvmpipe|software/i.test(String(I?g.getParameter(I.UNMASKED_RENDERER_WEBGL):''))&&!/[?&]pack\b/.test(location.search))this.kind=null;if(!this.kind)return;
    this.fmt=A?[A.COMPRESSED_RGBA_ASTC_4x4_KHR,A.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR]:[B.COMPRESSED_RGBA_BPTC_UNORM_EXT,B.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT];this.p=this.prog(this.kind);if(!this.p)this.kind=null}
  prog(kind){const g=this.g,p=g.createProgram();for(const [t,s] of [[g.VERTEX_SHADER,VS],[g.FRAGMENT_SHADER,FS(kind)]]){const h=g.createShader(t);g.shaderSource(h,s);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS)){console.warn('squeeze',g.getShaderInfoLog(h));return null}g.attachShader(p,h)}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))return null;return{p,t:g.getUniformLocation(p,'t'),lod:g.getUniformLocation(p,'lod'),enc:g.getUniformLocation(p,'enc')}}
  // tex: already on the chip. False: left as it was
  pack(tex,{alpha=false,keep=false}={}){if(!this.kind||alpha&&this.kind==='astc')return false;const g=this.g,R=this.R,pr=R.properties.get(tex),src=pr.__webglTexture,im=tex.image,w=im?.width|0,h=im?.height|0;if(!src||pr.sq===src||w<64||h<64||w&3||h&3||tex.isCompressedTexture||tex.isDataTexture)return false;
    const srgb=tex.colorSpace==='srgb',mips=tex.generateMipmaps?Math.floor(Math.log2(Math.max(w,h)))+1:1,F=this.fmt[srgb?1:0];let out=null,ok=true;while(g.getError()!==g.NO_ERROR);
    const fb=this.fb??=g.createFramebuffer(),pb=g.createBuffer(),vao=this.vao??=g.createVertexArray(),bw=w>>2,bh=h>>2,tg=g.createTexture();
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tg);g.texStorage2D(g.TEXTURE_2D,1,g.RGBA32UI,bw,bh);g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tg,0);
    if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)ok=false;
    if(ok){out=g.createTexture();g.bindTexture(g.TEXTURE_2D,out);g.texStorage2D(g.TEXTURE_2D,mips,F,w,h);for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T,g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER]){g.bindTexture(g.TEXTURE_2D,src);const v=g.getTexParameter(g.TEXTURE_2D,k);g.bindTexture(g.TEXTURE_2D,out);g.texParameteri(g.TEXTURE_2D,k,v)}
      const an=R.extensions.get('EXT_texture_filter_anisotropic');if(an&&tex.anisotropy>1)g.texParameterf(g.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(tex.anisotropy,R.capabilities.getMaxAnisotropy()));
      g.bindVertexArray(vao);g.useProgram(this.p.p);g.uniform1i(this.p.t,0);g.uniform1i(this.p.enc,srgb?1:0);for(const k of [g.BLEND,g.DEPTH_TEST,g.CULL_FACE,g.SCISSOR_TEST,g.STENCIL_TEST])g.disable(k);g.colorMask(true,true,true,true);
      g.bindBuffer(g.PIXEL_PACK_BUFFER,pb);g.bufferData(g.PIXEL_PACK_BUFFER,bw*bh*16,g.STREAM_COPY);g.bindBuffer(g.PIXEL_PACK_BUFFER,null);g.pixelStorei(g.PACK_ALIGNMENT,4);g.pixelStorei(g.UNPACK_ALIGNMENT,4);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
      for(let l=0;l<mips;l++){const W=Math.max(1,w>>l),H=Math.max(1,h>>l),x=(W+3)>>2,y=(H+3)>>2;g.bindTexture(g.TEXTURE_2D,src);g.uniform1i(this.p.lod,l);g.viewport(0,0,x,y);g.drawArrays(g.TRIANGLES,0,3);
        g.bindBuffer(g.PIXEL_PACK_BUFFER,pb);g.readPixels(0,0,x,y,g.RGBA_INTEGER,g.UNSIGNED_INT,0);g.bindBuffer(g.PIXEL_PACK_BUFFER,null);
        g.bindTexture(g.TEXTURE_2D,out);g.bindBuffer(g.PIXEL_UNPACK_BUFFER,pb);g.compressedTexSubImage2D(g.TEXTURE_2D,l,0,0,W,H,F,x*y*16,0);g.bindBuffer(g.PIXEL_UNPACK_BUFFER,null)}
      const e=g.getError();if(e!==g.NO_ERROR){ok=false;if(!this.told){this.told=1;console.warn('squeeze: the chip said',e,w,h)}}}
    g.bindFramebuffer(g.FRAMEBUFFER,null);g.deleteTexture(tg);g.deleteBuffer(pb);g.bindVertexArray(null);
    if(ok){g.deleteTexture(src);pr.__webglTexture=out;pr.sq=out;this.n++;this.saved+=w*h*3*(mips>1?4/3:1);if(!keep)this.let_(tex)}else if(out)g.deleteTexture(out);
    R.resetState();return ok}
  // the unpacked picture in ordinary memory is not needed any more; its size still is
  let_(tex){const i=tex.image,w=i.width,h=i.height;i.close?.();tex.source.data={width:w,height:h,packed:1};tex.addEventListener('dispose',()=>{if(tex.source.data?.packed){tex.source.data=null;tex.version=0}})}
}
