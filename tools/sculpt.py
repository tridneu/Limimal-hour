"""Tiny SDF sculpting kit: smooth-blended primitives -> marching cubes -> decimated, skinned, vertex-painted mesh."""
import numpy as np, json, os, struct
from numba import njit, prange
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree
import fast_simplification
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/models')
V=lambda *a: np.array(a,float)
def rotm(rx=0,ry=0,rz=0):
    c,s=np.cos,np.sin; X=np.array([[1,0,0],[0,c(rx),-s(rx)],[0,s(rx),c(rx)]]);Y=np.array([[c(ry),0,s(ry)],[0,1,0],[-s(ry),0,c(ry)]]);Z=np.array([[c(rz),-s(rz),0],[s(rz),c(rz),0],[0,0,1]]); return Y@X@Z
def hexc(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
@njit(fastmath=True,cache=True)
def sd(t,P,x,y,z):
    if t==0:
        ax,ay,az=P[0],P[1],P[2]; bx,by,bz=P[3]-ax,P[4]-ay,P[5]-az; px,py,pz=x-ax,y-ay,z-az
        h=(px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz+1e-12); h=min(1.,max(0.,h))
        dx,dy,dz=px-bx*h,py-by*h,pz-bz*h; return (dx*dx+dy*dy+dz*dz)**.5-(P[6]+(P[7]-P[6])*h)
    px,py,pz=x-P[0],y-P[1],z-P[2]
    qx=P[6]*px+P[9]*py+P[12]*pz; qy=P[7]*px+P[10]*py+P[13]*pz; qz=P[8]*px+P[11]*py+P[14]*pz
    if t==1:
        k0=((qx/P[3])**2+(qy/P[4])**2+(qz/P[5])**2)**.5; k1=((qx/P[3]**2)**2+(qy/P[4]**2)**2+(qz/P[5]**2)**2)**.5
        return k0*(k0-1)/(k1+1e-9) if k0>1e-6 else -min(P[3],P[4],P[5])
    r=P[15]; ax,ay,az=abs(qx)-P[3]+r,abs(qy)-P[4]+r,abs(qz)-P[5]+r
    return (max(ax,0)**2+max(ay,0)**2+max(az,0)**2)**.5+min(max(ax,ay,az),0.)-r
@njit(fastmath=True,cache=True)
def carve(F,o,h,t,P,lo,hi,k,op):
    for i in range(lo[0],hi[0]):
        for j in range(lo[1],hi[1]):
            for l in range(lo[2],hi[2]):
                d=sd(t,P,o[0]+i*h,o[1]+j*h,o[2]+l*h); a=F[i,j,l]
                if op==0:
                    q=max(k-abs(a-d),0.)/k; F[i,j,l]=min(a,d)-q*q*k*.25
                else:
                    d=-d; q=max(k-abs(a-d),0.)/k; F[i,j,l]=max(a,d)+q*q*k*.25
@njit(fastmath=True,cache=True)
def evalp(t,P,X):
    r=np.empty(len(X))
    for i in range(len(X)): r[i]=sd(t,P,X[i,0],X[i,1],X[i,2])
    return r
def n3(X,f,seed=0):
    r=np.random.default_rng(seed); o=np.zeros(len(X))
    for a in range(5):
        k=r.normal(0,1,3); k/=np.linalg.norm(k); o+=np.sin(X@k*f*(1+a*.45)+r.random()*6.28+1.7*np.sin(X@np.roll(k,1)*f*.8))
    return o/5
class Sculpt:
    def __init__(s,name,tex='skin',tex2=None,h=.009,tris=14000,tint='#ffffff',**meta):
        s.name=name;s.h=h;s.tris=tris;s.prims=[];s.bones=[];s.hard=[];s.cur=0;s.skins=[];s.meta=dict(tex=tex,tex2=tex2 or tex,**meta);s.disp=[]
        s.col=hexc(tint);s.mat=0;s.k=.03
    def bone(s,name,parent,p): s.bones.append([name,-1 if parent is None else s.bi(parent),list(map(float,p))]); return name
    def bi(s,n): return next(i for i,b in enumerate(s.bones) if b[0]==n)
    def on(s,b): s.cur=s.bi(b); return s
    def add(s,t,P,bb,k,op,c,m,w):
        Q=np.zeros(16);Q[:len(P)]=P; c=s.col if c is None else hexc(c) if isinstance(c,str) else c
        s.prims.append((t,Q,np.array(bb,float),s.k if k is None else k,op,c,s.cur,s.mat if m is None else m,w)); return s
    def cap(s,a,b,r1,r2=None,k=None,c=None,op=0,m=None,w=1): 
        r2=r1 if r2 is None else r2;a=V(*a);b=V(*b); return s.add(0,[*a,*b,r1,r2],[np.minimum(a,b)-max(r1,r2),np.maximum(a,b)+max(r1,r2)],k,op,c,m,w)
    def ell(s,p,r,rot=None,k=None,c=None,op=0,m=None,w=1):
        r=V(*r) if np.ndim(r) else V(r,r,r); p=V(*p);M=np.eye(3) if rot is None else rotm(*rot); return s.add(1,[*p,*r,*M.ravel()],[p-r.max(),p+r.max()],k,op,c,m,w)
    def box(s,p,r,rot=None,rd=.01,k=None,c=None,op=0,m=None,w=1):
        r=V(*r);p=V(*p);M=np.eye(3) if rot is None else rotm(*rot);e=np.linalg.norm(r); return s.add(2,[*p,*r,*M.ravel(),rd],[p-e,p+e],k,op,c,m,w)
    def path(s,pts,r1,r2=None,**kw):
        r2=r1 if r2 is None else r2;n=len(pts)-1
        for i in range(n): s.cap(pts[i],pts[i+1],r1+(r2-r1)*i/n,r1+(r2-r1)*(i+1)/n,**kw)
        return s
    # hard surface bits (teeth, eyes, claws) keep crisp edges
    def cone(s,a,b,r,c='#d8cba6',n=6,e=0,r2=0,m=0):
        a=V(*a);b=V(*b);d=b-a;L=np.linalg.norm(d);d/=L+1e-9;u=np.cross(d,[0,1,0] if abs(d[1])<.9 else [1,0,0]);u/=np.linalg.norm(u);v=np.cross(d,u)
        A=np.arange(n)/n*2*np.pi;ring=np.cos(A)[:,None]*u+np.sin(A)[:,None]*v
        P=np.concatenate([a+ring*r,b+ring*r2,[b+d*r2*.2],[a]]);f=[]
        for i in range(n): j=(i+1)%n;f+=[[i,j,n+i],[j,n+j,n+i],[n+i,n+j,2*n],[j,i,2*n+1]]
        s.hard.append((P,np.array(f),hexc(c),s.cur,e,m)); return s
    def ball(s,p,r,c='#ffffff',e=0,n=10,m=0):
        r=V(*r) if np.ndim(r) else V(r,r,r); P=[];f=[];q=n*2
        for i in range(n+1):
            for j in range(q): t=np.pi*i/n;a=2*np.pi*j/q;P.append([np.sin(t)*np.cos(a),np.cos(t),np.sin(t)*np.sin(a)])
        for i in range(n):
            for j in range(q): a=i*q+j;b=i*q+(j+1)%q;f+=[[a,b,a+q],[b,b+q,a+q]]
        s.hard.append((np.array(P)*r+V(*p),np.array(f),hexc(c),s.cur,e,m)); return s
    def sheet(s,quad,c,e=0,m=0,nu=8,nv=8,fn=None):
        q=[V(*p) for p in quad];P=[];f=[]
        for i in range(nv+1):
            for j in range(nu+1):
                u=j/nu;v=i/nv;p=(q[0]*(1-u)+q[1]*u)*(1-v)+(q[3]*(1-u)+q[2]*u)*v;P.append(p+(fn(u,v) if fn else 0))
        for i in range(nv):
            for j in range(nu): a=i*(nu+1)+j;f+=[[a,a+1,a+nu+1],[a+1,a+nu+2,a+nu+1],[a+1,a,a+nu+1],[a+nu+2,a+1,a+nu+1]]
        s.hard.append((np.array(P),np.array(f),hexc(c),s.cur,e,m)); return s
    def wrinkle(s,amp,f,seed=0,bones=None): s.disp.append((amp,f,seed,bones)); return s
    def skin(s,X,f,bi,bw,col,mat=0,em=0): s.skins.append((np.asarray(X,float),np.asarray(f),bi,bw,col,mat,em)); return s
    def build(s):
        h=s.h; add=[p for p in s.prims if p[4]==0]; VV=[];FF=[];CC=[];BI=[];BW=[];M=[];E=[]
        if add:
            lo=np.min([p[2][0] for p in add],0)-.05;hi=np.max([p[2][1] for p in add],0)+.05;n=np.ceil((hi-lo)/h).astype(int)+1
            if np.prod(n)>4.5e7: h=h*(np.prod(n)/4.5e7)**(1/3);n=np.ceil((hi-lo)/h).astype(int)+1
            F=np.full(n,.25,np.float32)
            for t,P,bb,k,op,*_ in s.prims:
                a=np.clip(((bb[0]-k-3*h-lo)/h).astype(int),0,n);b=np.clip(((bb[1]+k+3*h-lo)/h).astype(int)+1,0,n); carve(F,lo,h,t,P,a,b,max(k,1e-4),op)
            v,f,_,_=marching_cubes(F,0.); X=v*h+lo
            pass
            if len(f)>s.tris: 
                X2,f=fast_simplification.simplify(X.astype(np.float32),f.astype(np.int32),max(0.,1-s.tris/len(f)),agg=4);X=X2.astype(float)
            # weights and paint
            nb=len(s.bones);W=np.zeros((len(X),nb));col=np.zeros((len(X),3));sw=np.zeros(len(X));mm=np.zeros(len(X));bk=np.zeros(len(X))+1e-9
            for t,P,bb,k,op,c,b,m,w in s.prims:
                d=evalp(t,P,X)
                if op==0:
                    q=np.exp(-np.clip(d,0,1)/getattr(s,'cs',.012))*w; sw+=q;col+=q[:,None]*c;mm+=q*m
                    W[:,b]+=np.exp(-np.clip(d,-.02,1)/.028)*w
            sw+=1e-12;col/=sw[:,None];mm/=sw
            bad=sw<1e-9; col[bad]=s.col
            for t,P,bb,k,op,c,b,m,w in s.prims:
                if op==1 and c is not s.col: q=np.exp(-np.abs(evalp(t,P,X))/.008)[:,None];col=col*(1-q)+q*c
            nrm=normals(X,f)
            for amp,fr,seed,bn in s.disp:
                q=1. if bn is None else W[:,[s.bi(b) for b in bn]].sum(1)/(W.sum(1)+1e-9); a=n3(X,fr,seed);X=X-nrm*(amp*(np.abs(a)*2-1)*q)[:,None]; col*=(1-.35*np.clip(np.abs(a)*3-.0,0,1)[:,None]*0+0) if False else 1
            ao=np.ones(len(X))
            for dd,wt in((.02,.35),(.05,.35),(.11,.3)):
                q=map_coordinates(F,((X+nrm*dd-lo)/h).T,order=1,mode='nearest');ao-=wt*np.clip(1-q/dd,0,1)
            col*=(.25+.75*ao)[:,None]
            VV.append(X);FF.append(f);CC.append(col);E.append(np.zeros(len(X)));M.append(mm)
            i=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,i,1)**1.5
            if nb<4: i=np.pad(i,((0,0),(0,4-i.shape[1])));w=np.pad(w,((0,0),(0,4-w.shape[1])))
            BI.append(i);BW.append(w/(w.sum(1,keepdims=True)+1e-12))
        for P,f,c,b,e,m in s.hard:
            VV.append(P);FF.append(f);CC.append(np.tile(c,(len(P),1)));E.append(np.full(len(P),e));M.append(np.full(len(P),m));BI.append(np.tile([b,0,0,0],(len(P),1)));BW.append(np.tile([1.,0,0,0],(len(P),1)))
        for X,f,bi,bw,c,mt,em in s.skins:
            k=len(X);VV.append(X);FF.append(f);CC.append(np.broadcast_to(c,(k,3)));E.append(np.broadcast_to(em,k)*1.);M.append(np.broadcast_to(mt,k)*1.);BI.append(bi);BW.append(bw)
        o=0;F2=[]
        for v,f in zip(VV,FF): F2.append(f+o);o+=len(v)
        X=np.concatenate(VV);F=np.concatenate(F2);N=normals(X,F);C=np.concatenate(CC);e=np.concatenate(E);m=np.concatenate(M);bi=np.concatenate(BI);bw=np.concatenate(BW)
        if getattr(s,'dry',0): return X,F,bi,bw,C,m,e
        bwq=np.round(bw*255).astype(int);bwq[:,0]+=255-bwq.sum(1)
        lo,hi=X.min(0),X.max(0)
        blob=X.astype('<f4').tobytes()+np.clip(np.pad(N,((0,0),(0,1)))*127,-127,127).astype('i1').tobytes()+(np.clip(np.c_[C,e],0,1)*255).astype('u1').tobytes()+bi.astype('u1').tobytes()+np.clip(bwq,0,255).astype('u1').tobytes()+(np.clip(np.c_[m,m*0,m*0,m*0],0,1)*255).astype('u1').tobytes()+F.astype('<u2' if len(X)<65536 else '<u4').tobytes()
        hd=json.dumps(dict(ix=2 if len(X)<65536 else 4,name=s.name,nv=len(X),nf=len(F),bones=s.bones,lo=lo.tolist(),hi=hi.tolist(),**s.meta)).encode();hd+=b' '*((-len(hd)-4)%4)
        open(f'{OUT}/{s.name}.bin','wb').write(struct.pack('<I',len(hd))+hd+blob)
        print(f'{s.name:16s} v{len(X):6d} f{len(F):6d} bones{len(s.bones):3d} h={hi[1]-lo[1]:.2f} {len(blob)//1024}KB',flush=True); return X,F,C*(.4+.6*1),N,e
def normals(X,f):
    fn=np.cross(X[f[:,1]]-X[f[:,0]],X[f[:,2]]-X[f[:,0]]);N=np.zeros_like(X)
    for i in range(3): np.add.at(N,f[:,i],fn)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
