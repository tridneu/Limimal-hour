"""Surfaces nobody sells a scan of (the yellow wallpaper, hotel damask, arcade carpet...): the game's own patterns printed onto scanned paper, pile and cloth."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scans import *
src=open(here+'/make_textures.py').read().replace('S=1024;','S=2048;').split("if __name__")[0]
P={'__file__':here+'/make_textures.py','__name__':'p'};exec(compile(src,'pat','exec'),P)
cap={}
def fake(name,col,h,rough,strength=1.,ao=1.):cap[name]=(np.clip(col,0,1).astype(np.float32),np.asarray(h,np.float32),np.broadcast_to(rough,h.shape).astype(np.float32),strength)
P['save']=fake
def pat(n):P['T'][n]();return cap[n]
noise,ss,stains,C,mix=P['noise'],P['ss'],P['stains'],P['C'],P['mix'];S=2048;yy,xx=P['yy'],P['xx']
def one(path,repo,res='2K-JPG'):return get(path,repo)
def full(x):return np.asarray(Image.fromarray((np.clip(x,0,1)*255).astype('uint8')).resize((S,S),Image.LANCZOS),np.float32)/255
def opac(a):return full(get(f'{a}/2K-JPG/{a}_2K-JPG_Opacity.jpg',IDX[a])[...,0])
def nrm(h,st=1.):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*S/2/64*st;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*S/2/64*st;n=np.stack([-dx,dy,np.ones_like(h)],-1);return n/np.linalg.norm(n,axis=-1,keepdims=True)
def dec(n):return np.stack([n[...,0]*2-1,n[...,1]*2-1,np.sqrt(np.clip(1-(n[...,0]*2-1)**2-(n[...,1]*2-1)**2,.05,1))],-1)
def enc(*ns):
    x=sum(n[...,0] for n in ns);y=sum(n[...,1] for n in ns);z=np.prod([n[...,2] for n in ns],0);n=np.stack([x,y,z],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return n*.5+.5
def rel(c,a=.8):
    l=lin(c)@np.array([.2126,.7152,.0722]);l=l/gf(l,120,mode='wrap');return (1-a+a*np.clip(l,.2,2.2))[...,None]
def tile(x,k):return full(np.tile(np.asarray(Image.fromarray((np.clip(x,0,1)*255).astype('uint8')).resize((S//k,S//k),Image.LANCZOS),np.float32)/255,(k,k)+(1,)*(x.ndim-2)))
def roll(a,x,y):return np.roll(a,(int(y*S),int(x*S)),(0,1))
def printed(name,ref,base,k,d=.8,amt=1.,rough=None,stain=0,sc=1.,ns=1.):
    col,h,ro,st=pat(name);c,n,r,ao=scan(base);c,n,r,ao=(tile(v,k) for v in(c,n,r,ao));b=dec(n);b[...,:2]*=ns
    out=lin(col)*rel(c,d)*(.45+.55*ao)[...,None];R=r*.5+ro*.5 if rough is None else np.clip(r*rough,.05,1)
    if stain:m=(ss(.55,.8,noise(2.6,1,60,seed=stain))*.7)[...,None];out=out*(1-m*.62);R=np.clip(R-.12*m[...,0],.05,1)
    write(name,out,enc(nrm(gf(h,1.2,mode='wrap'),st*sc*amt),b),R,REF[ref])
W={}
def w(f):W[f.__name__]=f;return f
@w
def wallpaper():
    col,h,ro,st=pat('wallpaper');c,n,r,ao=scan('Wallpaper001C');p=scan('Wallpaper002C');b=dec(n);b[...,:2]*=1.6;c2=lin(col)*rel(c,1.)
    old=ss(.12,.5,1-lin(p[0]).mean(-1)/lin(p[0]).mean(-1).max())
    c2=c2*(1-.45*old[...,None]*np.array([.55,.8,1.15]))
    lk=np.clip(opac('Leaking004')*.9+roll(opac('Leaking002'),.4,0)*.5,0,1);lk=lk*ss(0,.03,yy)*(1-ss(.55,.99,yy));c2=c2*(1-.5*lk[...,None]*np.array([.8,.95,1.1]))
    fib=noise(.6,120,1000,seed=9)*.12+.94;bub=ss(.62,.8,noise(3,2,14,seed=44));hh=h+bub*.35;write('wallpaper',c2*fib[...,None],enc(nrm(gf(hh,1.5,mode='wrap'),.8),b),np.clip(r*.55+.38-.12*old,.2,.95),REF['wallpaper'])
@w
def carpet():
    c,n,r,ao=(tile(v,2) for v in scan('Carpet011'));d=noise(2.4,1,90,seed=60);dk=ss(.5,.78,noise(2.7,1,30,seed=61));wet=ss(.66,.76,noise(2.8,1,20,seed=62));b=mix(C('#94803f'),C('#b89f58'),d);b=lin(b)*rel(c,1.)*(.4+.6*ao)[...,None]
    b=b*(1-.5*dk[...,None]*np.array([.8,.9,1.]))*(1-.35*wet[...,None]);path=ss(.45,.75,noise(3,1,8,ax=1,ay=.25,seed=63));b=b*(1+.12*path[...,None]);N=dec(n);N[...,:2]*=1.25;write('carpet',b,enc(N),np.clip(.95-.45*wet,.2,1),REF['carpet'])
@w
def ceiling():
    c,n,r,ao=scan('OfficeCeiling001');c=lin(c);s1=noise(2.7,1,24,seed=70);ring=np.exp(-((s1-.66)/.012)**2);st=ss(.66,.72,s1);c=c*(1-(st*.22+ring*.42)[...,None]*np.array([.5,.85,1.3]).clip(0,1.3));c=c*(.93+.1*noise(2,2,60,seed=71))[...,None];N=dec(n);N[...,:2]*=1.3;write('ceiling',np.clip(c,0,1),enc(N),r,REF['ceiling'],ao)
@w
def concretewet():
    c,n,r,ao=scan('concrete_floor_worn_001');h=noise(2.8,1,40,seed=80);m=ss(.53,.565,h+.03*noise(1.5,20,200,seed=81));edge=ss(.45,.54,h)
    c=lin(c)*(1-.42*edge-.22*m)[...,None];N=dec(n);N[...,:2]*=(1.3*(1-m)+.03)[...,None];write('concretewet',c,enc(N),r*(1-.5*edge)*(1-m)+.05*m,REF['concretewet'],ao)
@w
def hotelwall():
    col,h,ro,st=pat('hotelwall');c,n,r,ao=(tile(v,2) for v in scan('floral_jacquard'));p=P['damask']();f=noise(.6,100,1000,seed=120)
    b=lin(mix(C('#5a161a'),C('#a06a38'),p*.8))*(.8+.4*f)[...,None]*rel(scan('Wallpaper001C')[0],1.);s=stains(121);lk=opac('Leaking003')*ss(0,.03,yy)*(1-ss(.6,.99,yy));b=b*(1-.45*s-.4*lk)[...,None];N=dec(scan('Wallpaper001C')[1]);write('hotelwall',b,enc(nrm(gf(p,2.,mode='wrap')*.22+f*.03,1.),N),np.clip(.78-.38*p+.1*s,.2,1),REF['hotelwall'])
@w
def hotelcarpet():printed('hotelcarpet','hotelcarpet','Carpet012',2,1.,.3,1.,126)
@w
def neon():printed('neon','neon','Carpet012',2,.9,.3,1.,205)
@w
def curtain():
    col,h,ro,st=pat('curtain');c,n,r,ao=(tile(v,4) for v in scan('Fabric016'));N=dec(n);write('curtain',lin(col)*rel(c,.9),enc(nrm(gf(h,3,mode='wrap'),1.5),N),np.clip(r*.5+.38,.3,1),REF['curtain'])
@w
def scifi():
    col,h,ro,st=pat('scifi');c,n,r,ao=scan('Plastic013B');N=dec(n);d=ss(.55,.85,noise(2.4,1,60,seed=300))*.16;g=1-ss(0,.25,gf(1-h/h.max(),6));lk=opac('Leaking005')*.18
    write('scifi',lin(col)*rel(c,1.)*(1-d-lk*ss(0,.03,yy)*(1-ss(.6,.99,yy)))[...,None],enc(nrm(gf(h,1.,mode='wrap'),1.2),N),np.clip(ro*.55+r*.45+d,.08,1),REF['scifi'])
@w
def straw():
    c,n,r,ao=scan('ThatchedRoof001A');write('straw',lin(c)*np.array([1.25,1.05,.72]),n,r,REF['straw'],ao)
@w
def lava():
    c,n,r,ao=scan('Lava001');e=get('Lava001/2K-JPG/Lava001_2K-JPG_Emission.jpg',IDX['Lava001']);k=lin(c)+(lin(e)*1.4 if e is not None else 0);write('lava',np.clip(k,0,1),n,np.clip(r,.3,1),REF['lava'])
# ---- hides for the monsters: scanned leather pores under painted anatomy
def veins(seed,n=26,w=.004):
    v=np.zeros((S,S))
    for i in range(3):
        a=noise(2.6,2+i*3,30+i*30,seed=seed+i);v=np.maximum(v,(1-ss(w*(1.6-i*.4),w*(4.2-i),np.abs(a-.5)))*(1-.28*i))
    return gf(v,1.2,mode='wrap')
@w
def skin():
    c,n,r,ao=scan('Leather004');n2=tile(scan('Leather001')[1],2);v=veins(500);m=noise(2.4,2,80,seed=503);bl=ss(.58,.8,noise(2.6,2,60,seed=504));sp=ss(.8,.9,noise(1.2,60,400,seed=505))
    b=lin(mix(C('#c9aa98'),C('#e2cdbd'),m));b=b*rel(c,1.);b=b*(1-v[...,None]*np.array([.42,.26,.12])*.8);b=b*(1-bl[...,None]*np.array([.12,.52,.5]));b=b*(1-sp[...,None]*np.array([.2,.45,.5]))
    A,B=dec(n),dec(n2);A[...,:2]*=1.1;B[...,:2]*=.8;write('skin',b,enc(A,B,nrm(gf(v,2.5,mode='wrap')*.22+gf(bl,8)*.1,1.)),np.clip(r*.7+.12-.12*bl,.18,.85),REF['skin'],ao)
@w
def flesh():
    f=noise(1.,40,900,ax=.12,ay=1.6,seed=520);f=P['warp'](f,.05,3,521);b1=P['warp'](noise(1.8,6,60,ax=.25,ay=1.5,seed=522),.06,2,523);sep=1-ss(.0,.035,np.abs(b1-.5));fat=ss(.64,.74,P['warp'](noise(2.,4,120,ax=.4,ay=1.3,seed=524),.04,4,525));v=veins(526,w=.003)
    b=lin(mix(C('#5e1414'),C('#a8392f'),f));b=b*(1-.72*sep[...,None]);b=b*(1-fat[...,None]*.8)+lin(C('#d8b48e'))*(.7+.3*f)[...,None]*fat[...,None]*.8;b=b*(1-v[...,None]*np.array([.55,.7,.4])*.7)
    N=dec(tile(scan('Leather002')[1],2));N[...,:2]*=.6;write('flesh',b,enc(nrm(gf(f*.35+b1*.7-sep*.5+fat*.3,1.4,mode='wrap'),1.),N),np.clip(.24+.25*f+.2*sep-.08*fat,.12,.8),REF['flesh'])
@w
def bone():
    c,n,r,ao=scan('Ivory001B');cr=1-ss(.0,.012,np.abs(P['warp'](noise(2.2,3,60,ax=2.,ay=.5,seed=540),.05,4,541)-.5));pit=ss(.74,.86,noise(1.,60,500,seed=542));d=noise(2.5,1,60,seed=543)
    b=lin(mix(C('#8a7550'),C('#e0d2b0'),d))*rel(c,.8)*(1-.7*np.maximum(cr*ss(.45,.6,d),pit*.7))[...,None];write('bone',b,enc(dec(n),nrm(gf(-cr*.35-pit*.18+d*.4,1.2,mode='wrap'),1.)),np.clip(.4+.35*(1-d)+.2*pit,.2,.95),REF['bone'])
@w
def cloth():
    c,n,r,ao=scan('denim_fabric');L=(c@np.array([.2126,.7152,.0722],np.float32))[...,None];L=L/L.mean();st=ss(.55,.85,noise(2.6,1,60,seed=560));b=lin(np.full((S,S,3),.56,np.float32))*(L**.8)*(.35+.65*ao)[...,None]*(1-.45*st)[...,None];N=dec(n);N[...,:2]*=1.1;write('cloth',b,enc(N,N*0+[0,0,1]),np.clip(r,.55,1),REF['cloth'])
@w
def chitin():
    c,n,r,ao=scan('Leather008');pl=P['noise'](2.2,2,50,seed=580);b=lin(mix(C('#1c1410'),C('#5a3a22'),pl))*rel(c,1.)*(.35+.65*ao)[...,None];N=dec(n);N[...,:2]*=1.3;write('chitin',b,enc(N,nrm(gf(noise(1.6,40,400,seed=581),1.5,mode='wrap')*.12,1.)),np.clip(r*.7+.05,.12,.8),.06)
@w
def fur():
    f=P['warp'](noise(.8,50,1000,ax=2.6,ay=.16,seed=600),.035,5,601);cl=P['warp'](noise(1.8,8,120,ax=1.8,ay=.4,seed=602),.04,3,603);b=lin(mix(C('#231a14'),C('#77604a'),f*.65+cl*.35))*(1-.6*ss(.55,.3,cl))[...,None];write('fur',b,enc(nrm(gf(f*.5+cl*.8,1.1,mode='wrap'),1.)),np.clip(.62+.3*(1-f),.3,1),REF['fur'])
@w
def tar():
    h=noise(2.4,1,24,ax=.7,ay=1.3,seed=620);d=noise(2.,3,60,ax=.35,ay=2.2,seed=623);b=np.full((S,S,3),.012,np.float32)*(.5+h)[...,None];N=dec(scan('Leather026')[1]);N[...,:2]*=.5;write('tar',b,enc(nrm(gf(h,8,mode='wrap')*5+gf(d,5,mode='wrap')*2.4,1.),N),np.clip(.3+.3*ss(.35,.75,noise(2,2,24,seed=621)),.05,.5),REF['tar'])
if __name__=='__main__':
    for k in(sys.argv[1:] or W):
        try:W[k]()
        except Exception as e:
            import traceback;traceback.print_exc();print('FAILED',k,flush=True)
