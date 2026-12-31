"""Procedural PBR surfaces. Every image tiles seamlessly and is generated from scratch.
<name>_c.webp = sRGB colour (with AO), <name>_n.webp = normal x, normal y, roughness."""
import numpy as np, sys, os
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates, distance_transform_edt
from scipy.spatial import cKDTree
S=1024; OUT=os.path.join(os.path.dirname(__file__),'../assets/tex')
yy,xx=np.mgrid[0:S,0:S]/S
R=np.random.default_rng(7)
def G(a,s): return gf(a,s,mode='wrap')
def noise(beta=2.,lo=1,hi=512,ax=1.,ay=1.,seed=None):
    r=np.random.default_rng(seed) if seed is not None else R
    f=np.fft.fft2(r.standard_normal((S,S))); k=np.fft.fftfreq(S)*S
    kx,ky=np.meshgrid(k*ax,k*ay); q=np.hypot(kx,ky); q[0,0]=1
    f*=np.where((q>=lo)&(q<=hi),q**(-beta/2),0); a=np.fft.ifft2(f).real
    a/=a.std()+1e-9; return np.clip(a*.22+.5,0,1)
def vor(n,seed=0,k=2,jit=None):
    r=np.random.default_rng(seed)
    if jit is None: p=r.random((n,2))
    else:
        g=int(n**.5); p=(np.stack(np.meshgrid(range(g),range(g)),-1).reshape(-1,2)+.5+jit*(r.random((g*g,2))-.5))/g%1
    d,i=cKDTree(p,boxsize=1).query(np.stack([xx.ravel(),yy.ravel()],1),k=k)
    return d.reshape(S,S,k)*np.sqrt(len(p)),i.reshape(S,S,k)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mix(a,b,t):
    a=np.asarray(a,float);b=np.asarray(b,float); t=np.asarray(t)[...,None]; return a*(1-t)+b*t
def C(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
def solid(c): return np.broadcast_to(C(c),(S,S,3)).copy()
def warp(a,amt,f=4,seed=1):
    u=(noise(2.5,1,f*4,seed=seed)-.5)*amt*S; v=(noise(2.5,1,f*4,seed=seed+1)-.5)*amt*S
    return map_coordinates(a,[(yy*S+u),(xx*S+v)],order=1,mode='grid-wrap')
def save(name,col,h,rough,strength=1.,ao=1.):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*S/2/64*strength; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*S/2/64*strength
    n=np.stack([-dx,dy,np.ones_like(h)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
    cav=np.clip(1-ao*(np.clip(G(h,14)-h,0,1)*2.2+np.clip(G(h,4)-h,0,1)*1.6),.15,1)
    col=np.clip(col*cav[...,None],0,1); rough=np.clip(np.broadcast_to(rough,(S,S)),.03,1)
    Image.fromarray((col*255).astype('uint8')).save(f'{OUT}/{name}_c.webp',quality=82,method=4)
    m=np.stack([n[...,0]*.5+.5,n[...,1]*.5+.5,rough],-1)
    Image.fromarray((np.clip(m,0,1)*255).astype('uint8')).save(f'{OUT}/{name}_n.webp',quality=68,method=4)
    print(name,flush=True)
def grid(nx,ny,gap,off=0.,bev=.02):
    y=yy*ny; row=np.floor(y); x=xx*nx+off*(row%2); fx=x%1; fy=y%1
    d=np.minimum(np.minimum(fx,1-fx)/nx,np.minimum(fy,1-fy)/ny)
    id=(np.floor(x)%nx+row*nx).astype(int); return ss(gap,gap+bev,d),id,fx,fy
def perid(id,seed=0): return np.random.default_rng(seed).random(id.max()+1)[id]
def stains(seed,lo=.55,hi=.8): return ss(lo,hi,noise(2.6,1,40,seed=seed))
def scratches(n,seed,ln=.25):
    r=np.random.default_rng(seed); a=np.zeros((S,S))
    for _ in range(n):
        x,y,t,l=r.random(),r.random(),r.random()*6.28,r.random()*ln; m=int(l*S*1.5)+2; s=np.linspace(0,l,m)
        a[((y+np.sin(t)*s)*S).astype(int)%S,((x+np.cos(t)*s)*S).astype(int)%S]=r.random()
    return G(a,.6)*1.6
T={}
def t(f): T[f.__name__]=f; return f

@t
def wallpaper():
    u=xx*8; f=u%1; stripe=ss(.06,.1,f)*(1-ss(.9,.94,f)); y=yy*16; che=np.abs(((y+np.abs(f-.5)*1.4)%1)-.5)
    motif=(1-ss(.05,.09,che))*ss(.18,.24,f)*(1-ss(.76,.82,f)); pin=1-ss(.012,.02,np.abs(f-.05))
    c=mix(C('#c9b46a'),C('#d8c67e'),stripe); c=mix(c,C('#a8904a'),motif*.55); c=mix(c,C('#8f7a3c'),pin*.6)
    st=stains(11,.52,.85)*.6+stains(12,.6,.8)*.4; c=mix(c,C('#8a7034'),st*.55); drip=G(noise(1.5,2,200,ax=.12,ay=6,seed=5),1); c*=(.9+.2*drip)[...,None]
    fib=noise(.4,60,512,seed=3); seam=1-ss(.001,.003,np.minimum(xx,1-xx)); h=.5+motif*.05+fib*.05-seam*.2+st*.04
    save('wallpaper',c*(.93+.14*fib)[...,None],h,.72+.12*fib-.18*st,.8)
@t
def carpet():
    fi=noise(.2,90,512,seed=20); lo=noise(2.4,1,30,seed=21); tuft=vor(26000,3)[0][...,0]
    c=mix(C('#8c7a42'),C('#b39d5c'),np.clip(fi*.8+.1,0,1)); c=mix(c,C('#4d411f'),stains(22,.5,.78)*.62); c*=(.78+.42*lo)[...,None]*(1.06-.2*tuft)[...,None]
    save('carpet',c,fi*.3+(1-tuft)*.16,.96-.35*stains(22,.62,.8),1.3,.55)
@t
def ceiling():
    g,id,_,_=grid(2,2,.006,0,.006); holes=vor(2600,31)[0][...,0]; ps=np.random.default_rng(1).random(2600)[vor(2600,31)[1][...,0]]
    h1=ss(.1+.16*ps,.18+.2*ps,holes); fi=noise(1,20,512,seed=32); wat=stains(33,.62,.72); ring=np.exp(-((noise(2.6,1,40,seed=33)-.64)/.012)**2)
    c=mix(C('#c9c3b0'),C('#ded8c6'),fi); c=mix(c,C('#9c7d42'),wat*.45+ring*.5); c*=(.62+.38*h1)[...,None]; c=mix(C('#a9a598'),c,g)
    save('ceiling',c,h1*.18+g*.5+fi*.05,.93,1.1)
@t
def concrete():
    a=noise(2.2,1,512,seed=40); f=noise(.8,40,512,seed=41); d=vor(700,42)[0][...,0]; pit=1-ss(.03,.1,d); cr=vor(14,43)[0]; e=warp(cr[...,1]-cr[...,0],.05,6,44); crack=(1-ss(.0,.012,e))*ss(.5,.62,noise(2.4,1,16,seed=45))
    st=stains(46); c=mix(C('#6f6d68'),C('#a09d95'),a); c=mix(c,C('#4b463e'),st*.5); c*=(.88+.24*f)[...,None]; c*=(1-.55*crack-.3*pit)[...,None]
    save('concrete',c,a*.25+f*.12-crack*.5-pit*.25,.86-.3*st*a+.08*f,1.3)
@t
def concretewet():
    a=noise(2.4,1,512,seed=50); f=noise(1,30,512,seed=51); pud=ss(.5,.56,noise(3,1,24,seed=52)); c=mix(C('#55534f'),C('#7d7a74'),a)*(.9+.2*f)[...,None]; c*=(1-.45*pud)[...,None]
    save('concretewet',c,(a*.3+f*.12)*(1-pud)+.1*pud,.8*(1-pud)+.05*pud,1.2)
@t
def brick():
    g,id,fx,fy=grid(8,24,.0035,.5,.004); g=np.clip(g-.35*noise(1,30,300,seed=60)*(1-g)*2,0,1); v=perid(id,2); f=noise(1.3,8,512,seed=61); soot=stains(62,.45,.85)
    c=mix(C('#6b3527'),C('#9a5a42'),v); c=mix(c,C('#b98d74'),(f>.7)*.3); c*=(.75+.5*f)[...,None]; c=mix(mix(C('#7d776c'),C('#5c574e'),f),c,g); c=mix(c,C('#26211d'),soot*.5)
    save('brick',c,g*.6+f*.18+v*.08,.88,1.5)
@t
def rust():
    a=noise(2,1,512,seed=70); b=noise(1.2,6,512,seed=71); m=ss(.42,.6,a*.65+b*.35); c=mix(C('#39454a'),C('#5a686c'),b); r=mix(mix(C('#4a2212'),C('#9c4e1f'),b),C('#c4782f'),(b>.68)*.5); c=mix(c,r,m); dr=G(noise(1.2,3,300,ax=.1,ay=7,seed=72),1); c*=(.7+.5*dr)[...,None]
    save('rust',c,m*.25*b+b*.12,.42+.5*m,1.7)
@t
def metal():
    br=noise(.6,20,512,ax=8,ay=.25,seed=80); a=noise(2.3,1,60,seed=81); s=scratches(140,82); g,id,fx,fy=grid(2,1,.003,0,.004); riv=np.zeros((S,S))
    for i in range(2):
        for j in range(8):
            for e in(.03,.47): riv=np.maximum(riv,1-ss(.004,.008,np.hypot(xx-(i*.5+e),yy-(j+.5)/8)))
    c=mix(C('#6b7278'),C('#8d959a'),br*.6+a*.4); c=c+s[...,None]*.2; c*=(.6+.4*g)[...,None]; c=mix(c,C('#5b3a22'),stains(83,.62,.85)*.5)
    save('metal',c,g*.5+riv*.4+br*.03,.32+.3*a+.1*br,1.3)
@t
def scifi():
    g,id,fx,fy=grid(2,2,.004,0,.006); g2=grid(4,8,.0018,0,.002)[0]; v=perid(id,3); f=noise(2,2,400,seed=90); s=scratches(60,91,.1); sel=np.isin(id,[1,2]); p=np.where(sel,g2,1); c=mix(C('#c3c9cd'),C('#dfe4e6'),f*.5+v*.4)*(.7+.3*g*p)[...,None]
    save('scifi',c,g*.6+p*.18,.24+.2*f+s*.2,1.2)
@t
def officecarpet():
    g,id,fx,fy=grid(4,4,.0004,0,.002); fi=noise(.1,120,512,seed=100); s=np.where(id%2==(id//4)%2,xx,yy); rib=np.sin(s*2*np.pi*120)*.5+.5; c=mix(C('#3f474f'),C('#667079'),fi*.6+rib*.25); c=mix(c,C('#2b2c2b'),stains(101,.58,.85)*.5)
    save('officecarpet',c*(.85+.15*g)[...,None],rib*.12+fi*.3+g*.1,.97,1.2)
@t
def plaster():
    a=noise(2.2,1,512,seed=110); f=noise(1,24,512,seed=111); cr=vor(9,112)[0]; e=warp(cr[...,1]-cr[...,0],.08,6,113); crack=(1-ss(0,.01,e))*ss(.5,.6,noise(2.4,1,12,seed=114)); c=mix(C('#b9b4a8'),C('#d6d2c7'),a); c=mix(c,C('#87795c'),stains(115,.6,.9)*.45); c*=(1-.5*crack)[...,None]
    save('plaster',c,f*.16+a*.1-crack*.4,.86,1)
def damask():
    u=(xx*3)%1; v=(yy*2+(np.floor(xx*3)%2)*.5)%1; x=np.abs(u-.5)*2; y=(v-.5)*2; r=np.hypot(x,y*.9); th=np.arctan2(x,y)
    p=1-ss(.02,.05,np.abs(r-.62-.16*np.cos(th*6))); p=np.maximum(p,1-ss(.16,.2,np.hypot(x,y*.6)*(1+.35*np.cos(th*4)))); p=np.maximum(p,(1-ss(.02,.05,np.abs(r-.36-.1*np.cos(th*8))))); return np.maximum(p,1-ss(.03,.05,np.abs(x-1+.25*np.abs(np.sin(y*3.14)))))
@t
def hotelwall():
    p=damask(); f=noise(.6,50,512,seed=120); st=stains(121); c=mix(C('#5a1a1c'),C('#8f5a34'),p*.75)*(.85+.3*f)[...,None]; c=mix(c,C('#1c0d0b'),st*.5); save('hotelwall',c,p*.12+f*.06,.75-.3*p,1)
@t
def hotelcarpet():
    u=(xx*4)%1-.5; v=(yy*4)%1-.5; d=np.abs(u)+np.abs(v); fi=noise(.2,90,512,seed=125); a=1-ss(.02,.04,np.abs(d-.42)); b=1-ss(.13,.16,d); q=1-ss(.02,.04,np.abs(np.hypot(u,v)-.27)); c=mix(C('#4a0f14'),C('#b08a3e'),a); c=mix(c,C('#1c2436'),b); c=mix(c,C('#c2a05a'),q*.7); c*=(.65+.6*fi)[...,None]; c=mix(c,C('#160a08'),stains(126)*.5); save('hotelcarpet',c,fi*.35,.96,1.2)
def woodg(seed,ax=.12): 
    g=noise(1.6,3,512,ax=ax,ay=2.5,seed=seed); r=np.sin((warp(yy*1.,.02,4,seed+1)*60+g*6))*.5+.5; return g*.6+r*.4
@t
def woodfloor():
    n=8; row=np.floor(yy*n); off=np.random.default_rng(1).random(n)[row.astype(int)]; x=(xx*2+off)%2; id=(row*2+np.floor(x)).astype(int); fx=x%1; fy=yy*n%1; d=np.minimum(np.minimum(fx,1-fx)/2,np.minimum(fy,1-fy)/n); g=ss(.0008,.003,d); w=woodg(130); w=np.roll(w,97,0)*(id%2)+w*(1-id%2); v=perid(id,5); s=scratches(120,131,.12)
    c=mix(C('#4e2f1a'),C('#9b6b3f'),w*.7+v*.3)*(.8+.35*v)[...,None]; c*=(.25+.75*g)[...,None]; save('woodfloor',c,g*.4+w*.08-s*.05,.38+.25*w+s*.2,1.1)
@t
def planks():
    n=6; row=np.floor(yy*n); id=row.astype(int); fy=yy*n%1; g=ss(.001,.008,np.minimum(fy,1-fy)/n); w=woodg(140,.08); w=np.where(id%2,np.roll(w,311,1),w); v=perid(id,8); cr=(G(noise(1,4,512,ax=.05,ay=5,seed=141),.7)>.72)*1.; cr=G(cr,1); nail=np.zeros((S,S))
    for i in range(n):
        for x in(.05,.55): nail=np.maximum(nail,1-ss(.003,.006,np.hypot(xx-x,yy-(i+.5)/n)))
    c=mix(C('#3b3026'),C('#80705c'),w*.8+v*.2)*(.75+.4*v)[...,None]; c*=((.2+.8*g)*(1-.5*cr)*(1-.6*nail))[...,None]; c=mix(c,C('#2a2f20'),stains(142,.55,.85)*.35); save('planks',c,g*.5+w*.14-cr*.25,.88,1.5)
@t
def panel():
    g,id,fx,fy=grid(4,2,.002,0,.004); w=np.rot90(woodg(150)); inn=ss(.12,.14,np.minimum(fx,1-fx))*ss(.06,.07,np.minimum(fy,1-fy)); edge=ss(.09,.12,np.minimum(fx,1-fx))*ss(.045,.06,np.minimum(fy,1-fy))-inn; c=mix(C('#2c170d'),C('#6b3f22'),w)*(.5+.5*g)[...,None]*(1-.45*np.clip(edge,0,1))[...,None]; save('panel',c,g*.4+inn*.18-edge*.2+w*.04,.35+.2*w,1.2)
def tiles(name,a,b,grout,n,seed,rough=.09,dirt=.35):
    g,id,_,_=grid(n,n,.0018,0,.003); v=perid(id,seed); f=noise(2.2,1,200,seed=seed); st=stains(seed+1,.5,.85); c=mix(C(a),C(b),v*.6+f*.4); c=mix(C(grout),c,g); c=mix(c,C('#6b6a50'),st*dirt*(1-.6*g)); tilt=(perid(id,seed+3)-.5); h=g*.5+tilt*.015*((xx*n)%1); save(name,c,h,np.where(g>.5,rough+.06*v+.25*st*dirt,.85),1.1)
@t
def pooltile(): tiles('pooltile','#d3dedc','#eef4f2','#9fb0ad',10,160)
@t
def bluetile(): tiles('bluetile','#2f8f9c','#69bcc2','#a9c4c2',16,165)
@t
def greentile(): tiles('greentile','#3f5e4c','#7a9a83','#8b9184',12,170,.14,.8)
@t
def checker():
    g,id,_,_=grid(4,4,.0008,0,.0015); k=(id+id//4)%2; f=noise(2,1,300,seed=175); s=scratches(200,176); c=mix(C('#17181a'),C('#cfcabb'),k*1.)*(.8+.3*f)[...,None]*(.6+.4*g)[...,None]; c=mix(c,C('#5a4a30'),stains(177)*.4); save('checker',c,g*.3,.16+.3*f+s*.3,.8)
@t
def marble():
    a=noise(2.6,1,300,seed=180); v1=np.abs(warp(noise(2.8,1,40,seed=181),.12,5,182)-.5); vein=1-ss(0,.018,v1); v2=1-ss(0,.008,np.abs(warp(noise(2.6,2,60,seed=183),.1,6,184)-.5)); g=grid(1,1,.001,0,.002)[0]; c=mix(C('#c8c4bb'),C('#ece9e2'),a); c=mix(c,C('#6c675f'),vein*.55+v2*.3); save('marble',c*(.7+.3*g)[...,None],g*.3,.1+.1*a,.7)
@t
def rock():
    a=noise(2.4,1,512,seed=190); r=1-np.abs(warp(noise(2.3,2,200,seed=191),.06,5,192)-.5)*3.2; d,i=vor(60,193,3); f=ss(0,.5,d[...,1]-d[...,0]); h=np.clip(a*.5+r*.3+f*.25,0,1.2); b=noise(1,20,512,seed=194); c=mix(C('#3a3733'),C('#827b70'),h*.8); c*=(.8+.4*b)[...,None]; c=mix(c,C('#4c4a38'),stains(195)*.4); save('rock',c,h*.8+b*.1,.86-.3*stains(195,.6,.8),2)
@t
def moon():
    h=noise(2,1,512,seed=200)*.4; r=np.random.default_rng(3)
    for _ in range(90):
        x,y=r.random(2); s=.008+.09*r.random()**4; dx=np.abs(xx-x);dy=np.abs(yy-y); d=np.hypot(np.minimum(dx,1-dx),np.minimum(dy,1-dy))/s; h+=s*5*(np.where(d<1,(d*d-1)*.8,0)+.5*np.exp(-((d-1)/.22)**2))
    b=noise(.8,30,512,seed=201); c=mix(C('#5d5b58'),C('#b2aeaa'),np.clip(h+.3,0,1))*(.85+.3*b)[...,None]; save('moon',c,h+b*.08,.93,2)
@t
def dirt():
    a=noise(2,1,512,seed=210); d,i=vor(900,211); sz=np.random.default_rng(2).random(900)[i[...,0]]; peb=(1-ss(.12*sz+.05,.3*sz+.1,d[...,0]))*(sz>.55); b=noise(.8,30,512,seed=212); c=mix(C('#2f2318'),C('#6d5740'),a*.7+b*.3); c=mix(c,mix(C('#6b655b'),C('#9a9184'),b),peb*.8); save('dirt',c,a*.3+b*.2+peb*.35,.95,1.8)
def blades(n,seed,L=.05):
    r=np.random.default_rng(seed); h=np.zeros((S,S)); k=np.zeros((S,S))
    m=26; s=np.linspace(0,1,m); X,Y,A,l=r.random(n),r.random(n),r.normal(0,1.2,n)+np.pi/2,L*(.4+r.random(n)); z=r.random(n); cv=r.normal(0,1.5,n)
    for j in np.argsort(z):
        t0=A[j]+cv[j]*s; x=((X[j]+np.cumsum(np.cos(t0))*l[j]/m)*S).astype(int)%S; y=((Y[j]+np.cumsum(np.sin(t0))*l[j]/m)*S).astype(int)%S
        for o in(0,1): h[y,(x+o)%S]=z[j]*(.6+.4*s); k[y,(x+o)%S]=z[j]
    return h,k
@t
def grass():
    h,k=blades(26000,220); a=noise(2.2,1,30,seed=221); c=mix(C('#1d2a10'),C('#6f8a3a'),h); c=mix(c,C('#9a9350'),(np.random.default_rng(1).random(4096)[(k*4095).astype(int)]>.86)*.6); c*=(.6+.8*a)[...,None]; save('grass',c,G(h,.6)*.7+a*.1,.9,1.5)
@t
def straw():
    h,k=blades(26000,225,.09); c=mix(C('#4a3a1c'),C('#cdb06a'),h); save('straw',c,G(h,.6)*.7,.92,1.4)
@t
def hedge():
    d,i=vor(2600,230,3); r=np.random.default_rng(4).random((2600,2)); z=r[:,0][i[...,0]]; leaf=1-ss(.15,.62,d[...,0]); vein=1-ss(0,.06,np.abs(d[...,1]-d[...,2])); a=noise(2.2,1,40,seed=231); c=mix(C('#0e1a0b'),mix(C('#24401c'),C('#5c7d38'),z),leaf); c*=(.55+.8*a)[...,None]; save('hedge',c,leaf*(.4+.5*z)+a*.2,.62,2.2)
@t
def sand():
    a=noise(2.4,1,60,seed=240); rp=np.sin((yy*20+np.sin(xx*2*np.pi*2)*.35+(noise(3,1,9,seed=242)-.5)*2.2)*2*np.pi)*.5+.5; b=noise(.1,100,512,seed=241); c=mix(C('#a98a5c'),C('#dcc291'),rp*.4+a*.4+b*.2); save('sand',c*(.88+.24*b)[...,None],rp*.22+b*.08+a*.2,.95,1.4)
@t
def snow():
    a=noise(2.6,1,80,seed=250); b=noise(.6,60,512,seed=251); c=mix(C('#b9c6d6'),C('#f2f6fa'),a*.6+b*.4); save('snow',c,a*.6+b*.08,.55+.35*b,1.4,.5)
@t
def ice():
    a=noise(2.6,1,100,seed=255); d=vor(16,256)[0]; e=warp(d[...,1]-d[...,0],.05,5,257); cr=1-ss(0,.018,e); d2=vor(60,258)[0]; cr2=(1-ss(0,.02,warp(d2[...,1]-d2[...,0],.04,5,259)))*.4; c=mix(C('#4f7d96'),C('#a9d0de'),a); c=mix(c,C('#eaf6fa'),np.clip(cr+cr2,0,1)*.7); save('ice',c,a*.2-cr*.15,.06+.3*np.clip(cr+cr2,0,1),1)
@t
def asphalt():
    d,i=vor(9000,260); z=np.random.default_rng(5).random(9000)[i[...,0]]; st=1-ss(.2,.55,d[...,0]); a=noise(2.2,1,40,seed=261); cr=vor(8,262)[0]; e=warp(cr[...,1]-cr[...,0],.08,6,263); crack=(1-ss(0,.012,e))*ss(.45,.55,noise(2.4,1,10,seed=264)); wet=ss(.56,.64,a); c=mix(C('#141415'),mix(C('#2f3032'),C('#5e5d5a'),z),st)*(.75+.5*a)[...,None]*(1-.7*crack)[...,None]*(1-.35*wet)[...,None]; save('asphalt',c,st*.3-crack*.5,.9-.72*wet,1.4)
@t
def stoneblock():
    g,id,_,_=grid(4,8,.004,.5,.012); v=perid(id,6); a=noise(1.8,2,512,seed=270); c=mix(C('#4f4b44'),C('#8b8579'),v*.5+a*.5)*(.75+.5*a)[...,None]; c=mix(C('#2a2723'),c,g); c=mix(c,C('#38452a'),stains(271,.52,.8)*.45); save('stoneblock',c,g*.7+a*.25+v*.12,.88,1.7)
@t
def cobble():
    d,i=vor(196,280,2,.7); e=d[...,1]-d[...,0]; g=ss(.05,.4,e); v=np.random.default_rng(6).random(196)[i[...,0]]; a=noise(1.4,6,512,seed=281); c=mix(C('#1d1b19'),mix(C('#4b4a49'),C('#837c72'),v),g)*(.75+.5*a)[...,None]; save('cobble',c,g*.9+a*.1,.6+.2*a-.3*stains(282),1.8)
@t
def neon():
    r=np.random.default_rng(9); fi=noise(.2,90,512,seed=290); c=np.zeros((S,S,3))+C('#0d0a1e'); cols=[C(x) for x in('#ff2f8e','#23d5e8','#ffe14a','#7b3cff','#38e07b')]
    for j in range(90):
        x,y=r.random(2); s=.012+.05*r.random(); dx=(xx-x+.5)%1-.5; dy=(yy-y+.5)%1-.5; q=np.hypot(dx,dy); th=np.arctan2(dy,dx); k=j%4
        m=[1-ss(.8,1,q/s),(1-ss(.1,.2,np.abs(q/s-.8))),1-ss(.7,.95,q/s*(1.4+.7*np.cos(5*th))),(1-ss(.12,.2,np.abs(dy/s-np.sin(dx/s*4)*.4)))*(np.abs(dx)<s*2)][k]; c=mix(c,cols[r.integers(5)],m)
    save('neon',c*(.55+.7*fi)[...,None],fi*.35,.96,1.2)
@t
def ash():
    a=noise(1.9,1,512,seed=300); d=vor(400,301)[0]; cr=1-ss(0,.1,warp(d[...,1]-d[...,0],.02,8,302)); c=mix(C('#191716'),C('#6a6561'),a)*(1-.5*cr)[...,None]; save('ash',c,a*.5-cr*.2,.95,1.7)
@t
def lava():
    d=vor(40,305)[0]; e=warp(d[...,1]-d[...,0],.06,6,306); a=noise(1.8,2,512,seed=307); g=1-ss(0,.2,e); c=mix(mix(C('#0e0b0a'),C('#39302c'),a),C('#ff5a12'),g); c=mix(c,C('#ffd36a'),(1-ss(0,.06,e))); save('lava',c,ss(0,.3,e)*.7+a*.2,.85,1.8,.2)
@t
def shingle():
    g,id,fx,fy=grid(10,16,.0015,.5,.002); v=perid(id,7); f=noise(.8,20,512,seed=310); c=mix(C('#24262b'),C('#4c4c50'),v)*(.7+.5*f)[...,None]*(.5+.5*fy)[...,None]; save('shingle',c,fy*.4*g+f*.1,.92,1.5)
@t
def siding():
    fy=yy*8%1; g=ss(0,.05,fy); w=noise(1.4,3,512,ax=.1,ay=2,seed=315); c=mix(C('#a3a49d'),C('#cfcfc7'),w)*(.45+.55*g)[...,None]; c=mix(c,C('#5d5a48'),stains(316)*.45); save('siding',c,(1-fy)*.4+w*.04,.75,1.5)
@t
def curtain():
    f=np.sin(xx*2*np.pi*7+1.2*np.sin(yy*2*np.pi))*.5+.5; w=noise(.3,100,512,seed=320); c=mix(C('#1c0205'),C('#8f0f18'),f**1.4)*(.8+.4*w)[...,None]; save('curtain',c,f*1.4+w*.06,.82,1.5,.6)
@t
def fabric():
    w=(np.sin(xx*2*np.pi*128)*np.sin(yy*2*np.pi*128))*.5+.5; a=noise(2,1,200,seed=325); c=mix(C('#8c8c8c'),C('#c4c4c4'),w*.4+a*.6); c=mix(c,C('#4b463c'),stains(326)*.4); save('fabric',c,w*.2+a*.25,.93,1.1)
@t
def plastic():
    f=noise(.8,40,512,seed=330); s=scratches(160,331,.1); c=mix(C('#c8c8c8'),C('#e6e6e6'),f); save('plastic',c,f*.05,.28+.1*f+.4*s,.6)
@t
def bark():
    a=noise(1.8,3,512,ax=3,ay=.35,seed=340); d=vor(160,341)[0]; r=1-np.abs(warp(noise(1.9,4,200,ax=3,ay=.4,seed=342),.03,5,343)-.5)*3; h=np.clip(r*.7+a*.4,0,1.2); c=mix(C('#17120d'),C('#6d5b47'),h); c=mix(c,C('#4d5a35'),stains(344)*.4); save('bark',c,h,.92,2.2)
@t
def facade():
    u=xx*4;v=yy*4;fx=u%1;fy=v%1;w=ss(.18,.2,fx)*(1-ss(.8,.82,fx))*ss(.2,.22,fy)*(1-ss(.74,.76,fy));mul=(1-ss(.012,.018,np.abs(fx-.5)))*w;sill=ss(.76,.77,fy)*(1-ss(.82,.83,fy))*ss(.14,.16,fx)*(1-ss(.84,.86,fx));a=noise(2,1,400,seed=400);dr=G(noise(1.3,2,200,ax=.15,ay=6,seed=401),1);id=(np.floor(u)+4*np.floor(v)).astype(int);bl=perid(id,4)
    c=mix(C('#77726a'),C('#a39d92'),a)*(.75+.4*dr)[...,None];c=mix(c,mix(C('#0a0d11'),C('#262c33'),bl*.7+.3*fy),w);c=mix(c,C('#55524c'),mul);c=mix(c,C('#b9b3a6'),sill*.7);save('facade',c,(1-w)*.6+sill*.5+mul*.3+a*.06,np.where(w>.5,.1,.86),1.3)
# creature skins
@t
def skin():
    a=noise(2.2,1,200,seed=350); d=vor(2600,351)[0]; p=ss(0,.3,d[...,1]-d[...,0]); v=1-ss(0,.02,np.abs(warp(noise(2.5,2,40,seed=352),.08,5,353)-.5)); w=1-np.abs(noise(2,3,120,ax=.5,ay=3,seed=354)-.5)*3; c=mix(C('#a08a80'),C('#d6c3b8'),a); c=mix(c,C('#6d5a74'),v*.4); c=mix(c,C('#7c3d38'),stains(355)*.4); save('skin',c,p*.05+w*.035+a*.12+v*.05,.44+.18*a,1.1)
@t
def flesh():
    a=noise(2,2,300,ax=2,ay=.4,seed=360); r=1-np.abs(warp(noise(2,3,160,ax=2.4,ay=.4,seed=361),.05,5,362)-.5)*3.2; f=1-ss(0,.03,np.abs(warp(noise(2.4,2,60,seed=363),.08,5,364)-.5)); c=mix(C('#2e0808'),C('#a8443a'),r*.7+a*.3); c=mix(c,C('#d8b89a'),f*.4); save('flesh',c,r*.6+a*.2+f*.15,.24+.2*a,1.8)
@t
def tar():
    a=noise(2.5,1,120,seed=370); r=G(noise(1.8,3,120,ax=2,ay=.4,seed=371),2); c=mix(C('#050506'),C('#1f1d22'),a*.6+r*.4); save('tar',c,a*.5+r*.5,.14+.2*a,1.6,.4)
@t
def fur():
    f=noise(.9,14,512,ax=2.6,ay=.22,seed=375); a=noise(2.2,1,40,seed=376); c=mix(C('#17130f'),C('#75665a'),f*.7+a*.3); save('fur',c,f*.8,.85,2)
@t
def bone():
    a=noise(2.2,1,300,seed=380); d=vor(30,381)[0]; cr=1-ss(0,.02,warp(d[...,1]-d[...,0],.08,6,382)); c=mix(C('#a5967a'),C('#e4dac2'),a); c=mix(c,C('#4a3a26'),cr*.6+stains(383)*.4); save('bone',c,a*.2-cr*.3,.6,1.2)
@t
def cloth():
    w=(np.sin(xx*2*np.pi*150)*.5+np.sin(yy*2*np.pi*150)*.5)*.5+.5; fo=noise(2.4,2,30,ax=2.2,ay=.4,seed=390); c=mix(C('#5a5a5a'),C('#b0b0b0'),w*.3+fo*.7); c=mix(c,C('#231a14'),stains(391)*.6); save('cloth',c,fo*.9+w*.08,.94,1.4)
if __name__=='__main__':
    for n in (sys.argv[1:] or T): T[n]()
