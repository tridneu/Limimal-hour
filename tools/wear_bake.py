"""From a shape given as a distance function to a light game model with its own pictures.
bake(name, sdf, col, tris): marching cubes -> fewer triangles -> unwrapped -> every dot of the picture looks up the exact
surface again, so relief, shading and wear come from the full shape and not from the light one."""
import numpy as np, json, os, xatlas, fast_simplification
from numba import njit
from skimage.measure import marching_cubes
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/wear')
os.makedirs(OUT,exist_ok=True)
# ---- shapes. P: (n,3)
L=lambda v: np.sqrt((v*v).sum(-1))
def rot(P,rx=0,ry=0,rz=0,o=(0,0,0)):
    """the point as seen by something turned that way round o"""
    c,s=np.cos,np.sin;X=np.array([[1,0,0],[0,c(rx),-s(rx)],[0,s(rx),c(rx)]]);Y=np.array([[c(ry),0,s(ry)],[0,1,0],[-s(ry),0,c(ry)]]);Z=np.array([[c(rz),-s(rz),0],[s(rz),c(rz),0],[0,0,1]]);return ((P-np.array(o,np.float32))@(Y@X@Z).astype(np.float32))
def sph(P,c,r): return L(P-np.array(c,np.float32))-r
def ell(P,c,r):
    q=P-np.array(c,np.float32);r=np.array(r,np.float32);k0=L(q/r);k1=L(q/(r*r));return np.where(k0<1e-5,-r.min(),k0*(k0-1)/(k1+1e-9))
def box(P,c,h,r=0):
    q=np.abs(P-np.array(c,np.float32))-np.array(h,np.float32)+r;return L(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
def cap(P,a,b,r,r2=None):
    a=np.array(a,np.float32);b=np.array(b,np.float32);d=b-a;t=np.clip(((P-a)@d)/(d@d+1e-12),0,1);return L(P-a-t[:,None]*d)-(r if r2 is None else r+(r2-r)*t)
def cyl(P,c,r,h,ax=1,e=0):
    q=P-np.array(c,np.float32);k=[i for i in range(3) if i!=ax];a=np.hypot(q[:,k[0]],q[:,k[1]])-r+e;b=np.abs(q[:,ax])-h+e;return np.minimum(np.maximum(a,b),0)+np.hypot(np.maximum(a,0),np.maximum(b,0))-e
def tor(P,c,R,r,ax=1):
    q=P-np.array(c,np.float32);k=[i for i in range(3) if i!=ax];return np.hypot(np.hypot(q[:,k[0]],q[:,k[1]])-R,q[:,ax])-r
def tube(P,pts,r):
    d=np.full(len(P),9.,np.float32);n=len(pts);R=r if callable(r) else (lambda t:r)
    for i in range(n-1): d=np.minimum(d,cap(P,pts[i],pts[i+1],R(i/(n-1)),R((i+1)/(n-1))))
    return d
def lathe(P,prof,c=(0,0,0),th=None):
    """a turned shape: closed outline [(r,y)..] round the y axis; th: only the skin of that thickness along the open line"""
    q=P-np.array(c,np.float32);x=np.hypot(q[:,0],q[:,2]);y=q[:,1];A=np.array(prof,np.float32);n=len(A);d=np.full(len(P),9.,np.float32);s=np.ones(len(P),np.float32);m=n if th is None else n-1
    for i in range(m):
        a=A[i];b=A[(i+1)%n];e=b-a;wx=x-a[0];wy=y-a[1];t=np.clip((wx*e[0]+wy*e[1])/(e@e+1e-12),0,1);d=np.minimum(d,np.hypot(wx-t*e[0],wy-t*e[1]))
        if th is None:
            c1=y>=a[1];c2=y<b[1];c3=e[0]*wy>e[1]*wx;s=np.where((c1&c2&c3)|(~c1&~c2&~c3),-s,s)
    return d-th if th is not None else d*s
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
U=lambda *a: np.minimum.reduce(a)
cut=lambda a,b: np.maximum(a,-b)
# ---- noise
_R=np.random.RandomState(7).rand(64,64,64).astype(np.float32)
def noise(P,f=1,s=0):
    q=P*f+np.array([s*7.3,s*3.1,s*5.7],np.float32);i=np.floor(q).astype(np.int64);t=q-i;t=t*t*(3-2*t);o=0
    for k in range(8):
        d=np.array([k&1,k>>1&1,k>>2]);j=(i+d)&63;w=np.where(d,t,1-t).prod(-1);o=o+w*_R[j[:,0],j[:,1],j[:,2]]
    return o.astype(np.float32)
def fbm(P,f=1,n=4,s=0):
    o=0;a=.5;t=0
    for i in range(n): o=o+a*noise(P,f*2**i,s+i);t+=a;a*=.5
    return o/t
def cells(P,f=1,s=0):
    """distance to the nearest and second nearest of scattered points: cracks, pebbles, pores"""
    q=P*f+s*3.7;i=np.floor(q).astype(np.int64);a=np.full(len(P),9.,np.float32);b=a.copy();w=np.zeros(len(P),np.float32)
    for dx in (-1,0,1):
        for dy in (-1,0,1):
            for dz in (-1,0,1):
                j=i+np.array([dx,dy,dz]);k=j&63;o=np.stack([_R[k[:,0],k[:,1],k[:,2]],_R[(k[:,1]+17)&63,k[:,2],k[:,0]],_R[k[:,2],(k[:,0]+31)&63,k[:,1]]],-1);d=L(j+o-q);n=d<a;b=np.where(n,a,np.minimum(b,d));w=np.where(n,o[:,0],w);a=np.where(n,d,a)
    return a,b,w
ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a+1e-12),0,1))
mix=lambda a,b,t: a+(b-a)*(t[:,None] if np.ndim(t)==1 and (np.ndim(a)==2 or np.ndim(b)==2 or np.size(a)==3) else t)
def hx(h): h=h.lstrip('#');return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)],np.float32)
# ---- mesh
def mesh(f,lo,hi,h):
    lo=np.array(lo,np.float32);hi=np.array(hi,np.float32);B=10;n=np.ceil((hi-lo)/h/B).astype(int)*B+1;F=np.full(n,1.,np.float32);c=(np.stack(np.meshgrid(*[np.arange(0,k-1,B) for k in n],indexing='ij'),-1).reshape(-1,3))
    d=f((lo+(c+B/2)*h).astype(np.float32));near=c[np.abs(d)<B*h*1.25];g=np.stack(np.meshgrid(*[np.arange(B+1)]*3,indexing='ij'),-1).reshape(-1,3)
    far=c[np.abs(d)>=B*h*1.25];
    for (x,y,z),v in zip(far,d[np.abs(d)>=B*h*1.25]): F[x:x+B+1,y:y+B+1,z:z+B+1]=v
    for s in range(0,len(near),400):
        q=(near[s:s+400,None]+g[None]).reshape(-1,3);v=f((lo+q*h).astype(np.float32));F[q[:,0],q[:,1],q[:,2]]=v
    v,t,_,_=marching_cubes(F,0.,spacing=(h,h,h));return v+lo,t[:,::-1].astype(np.int64)
def grad(f,P,e=.0006):
    o=np.zeros_like(P)
    for k in range(3): d=np.zeros(3,np.float32);d[k]=e;o[:,k]=f(P+d)-f(P-d)
    return o/np.maximum(L(o),1e-9)[:,None]
def light(v,t,T,keep=None):
    """few triangles where it is flat, more where it bends. NODE_DEPS: a folder with meshoptimizer"""
    import subprocess,tempfile
    if len(t)>T*10: v,t=fast_simplification.simplify(v.astype(np.float32),t.astype(np.int32),target_count=int(T*10),agg=1)
    d=tempfile.mkdtemp();v.astype('<f4').tofile(d+'/v');t.astype('<u4').tofile(d+'/t');src="""import fs from 'fs';import {createRequire} from 'module';const {MeshoptSimplifier:S}=await import(createRequire(process.argv[1]+'/').resolve('meshoptimizer'));await S.ready;const d=process.argv[2],T=+process.argv[3]*3,f=n=>fs.readFileSync(d+n),B=f('/v'),I=f('/t'),V=new Float32Array(B.buffer.slice(B.byteOffset,B.byteOffset+B.length)),X=new Uint32Array(I.buffer.slice(I.byteOffset,I.byteOffset+I.length));let [r]=S.simplify(X,V,3,T,1,['Prune']);if(r.length<T*.5)[r]=S.simplify(X,V,3,T,1);fs.writeFileSync(d+'/o',Buffer.from(Uint32Array.from(r).buffer))"""
    open(d+'/s.mjs','w').write(src);subprocess.run(['node','--input-type=module','-e',src,os.environ.get('NODE_DEPS','/tmp/mo'),d,str(T)],check=True);t=np.fromfile(d+'/o','<u4').astype(np.int64).reshape(-1,3)
    a=v[t];A=L(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]));t=t[A>1e-10];u,i=np.unique(t,return_inverse=True);return v[u],i.reshape(-1,3)
@njit(cache=True)
def raster(uv,F,W,H):
    I=-np.ones((H,W),np.int32);B=np.zeros((H,W,3),np.float32)
    for f in range(len(F)):
        a,b,c=F[f];x0,y0=uv[a];x1,y1=uv[b];x2,y2=uv[c];d=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2)
        if abs(d)<1e-12: continue
        for y in range(max(0,int(min(y0,y1,y2)-1.5)),min(H,int(max(y0,y1,y2)+2.5))):
            for x in range(max(0,int(min(x0,x1,x2)-1.5)),min(W,int(max(x0,x1,x2)+2.5))):
                px,py=x+.5,y+.5;u=((y1-y2)*(px-x2)+(x2-x1)*(py-y2))/d;v=((y2-y0)*(px-x2)+(x0-x2)*(py-y2))/d;w=1-u-v;m=min(u,v,w)
                if m>-.0001 or (I[y,x]<0 and m>-.35): 
                    if m<0: 
                        u=max(u,0.);v=max(v,0.);w=max(w,0.);s=u+v+w;u/=s;v/=s;w/=s
                    I[y,x]=f;B[y,x,0]=u;B[y,x,1]=v;B[y,x,2]=w
    return I,B
def spread(I,A,n=10):
    """colours run over the edges of each patch, so that no seam shows from far away"""
    M=I>=0;A=A.copy()
    for _ in range(n):
        if M.all(): break
        S=np.zeros_like(A);C=np.zeros(M.shape,np.float32)
        for dy,dx in ((0,1),(0,-1),(1,0),(-1,0),(1,1),(-1,-1),(1,-1),(-1,1)):
            m=np.roll(M,(dy,dx),(0,1));S+=np.roll(A,(dy,dx),(0,1))*m[...,None];C+=m
        k=~M&(C>0);A[k]=S[k]/C[k][:,None];M=M|k
    return A
def occl(f,P,N,r=.05,n=6):
    o=np.zeros(len(P),np.float32);w=1.;t=0
    for i in range(1,n+1): h=r*i/n;o+=w*np.clip((h-f(P+N*h))/h,0,1);t+=w;w*=.82
    return np.clip(1-1.15*o/t,0,1)
def sloppy(v,t):
    """a fifth of the triangles over the same points, for somebody across the room"""
    import subprocess,tempfile
    d=tempfile.mkdtemp();v.astype('<f4').tofile(d+'/v');t.astype('<u4').tofile(d+'/t');src="import fs from 'fs';import {createRequire} from 'module';const {MeshoptSimplifier:S}=await import(createRequire(process.argv[1]+'/').resolve('meshoptimizer'));await S.ready;const d=process.argv[2],f=n=>{const b=fs.readFileSync(d+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)},V=new Float32Array(f('/v')),X=new Uint32Array(f('/t'));const [r]=S.simplifySloppy(X,V,3,null,Math.round(X.length/3*.2)*3,1);fs.writeFileSync(d+'/o',Buffer.from(Uint32Array.from(r).buffer))"
    subprocess.run(['node','--input-type=module','-e',src,os.environ.get('NODE_DEPS','/tmp/mo'),d],check=True);return np.fromfile(d+'/o','<u4').astype(np.int64).reshape(-1,3)
def write(name,v,nrm,uv,t,info={}):
    lo=v.min(0);hi=v.max(0);sz=np.maximum(hi-lo,1e-4);B=bytearray()
    q=np.round((v-lo)/sz*65535).astype('<u2');n8=np.round(np.clip(nrm,-1,1)*127).astype(np.int8);u=np.round(np.clip(uv,-1,1)*32767).astype('<i2');R=np.zeros(len(v),np.dtype([('p','<u2',3),('x','<u2'),('n','i1',3),('y','i1'),('u','<i2',2)]));R['p']=q;R['n']=n8;R['u']=u
    far=sloppy(v,t) if len(t)>240 else t[:0];open(f'{OUT}/{name}.bin','wb').write(R.tobytes()+t.astype('<u2').tobytes()+far.astype('<u2').tobytes());info=dict(info,**({'j':int(far.size)} if far.size else {}));J=f'{OUT}/index.json';M=json.load(open(J)) if os.path.exists(J) else {}
    M[name]=dict(lo=[round(float(x),5) for x in lo],hi=[round(float(x),5) for x in hi],v=len(v),i=int(t.size),u=1,**info);json.dump(M,open(J,'w'),sort_keys=True);open(f'{OUT}/index.js','w').write('// size of every piece that can be worn; written by tools/wear.py\nexport default '+json.dumps(M,sort_keys=True,separators=(',',':'))+';\n')
def unwrap(v,t,n,pad=4,px=512):
    A=xatlas.Atlas();A.add_mesh(v.astype(np.float32),t.astype(np.uint32),n.astype(np.float32));c=xatlas.ChartOptions();c.max_iterations=2;c.normal_deviation_weight=1.4;o=xatlas.PackOptions();o.padding=pad;o.resolution=px;o.bilinear=True;o.create_image=False;A.generate(c,o);m,f,uv=A[0];uv=uv.astype(np.float32);
    return m,f.astype(np.int64),uv
def paint(name,f,fd,cols,v,n,uv,t,px,ao=.05,aok=.85,fix=True):
    """v,n,uv,t: the light mesh, in the exact frame the game rebuilds"""
    a,b,c=v[t[:,0]],v[t[:,1]],v[t[:,2]];fu=np.stack([uv[:,0],1-uv[:,1]],1);ua,ub,uc=fu[t[:,0]],fu[t[:,1]],fu[t[:,2]];x,y=(ub-ua).T;s,w=(uc-ua).T;d=x*w-s*y;ok=np.abs(d)>1e-12;TT=np.zeros_like(v)
    e=((b-a)*w[:,None]-(c-a)*y[:,None])*np.sign(d)[:,None]
    for k in range(3): np.add.at(TT,t[ok,k],e[ok])
    l=L(TT);TT=np.where(l[:,None]<1e-9,np.array([1,0,0],np.float32),TT/np.maximum(l,1e-9)[:,None]);pix=uv*px
    I,B=raster(pix.astype(np.float32),t,px,px);M=I>=0;T3=t[I[M]];W=B[M][:,:,None];P=(v[T3]*W).sum(1).astype(np.float32);N=(n[T3]*W).sum(1);N/=np.maximum(L(N),1e-9)[:,None];Tg=(TT[T3]*W).sum(1);Tg-=N*(N*Tg).sum(1,keepdims=True);Tg/=np.maximum(L(Tg),1e-9)[:,None];Bt=np.cross(N,Tg)
    if fix:
        for _ in range(7): P=P-N.astype(np.float32)*np.clip(f(P),-.006,.006)[:,None]
    H=grad(fd,P);bad=(H*N).sum(1)<.15;H[bad]=N[bad];nx=(H*Tg).sum(1);ny=(H*Bt).sum(1);G=grad(f,P,.0012);A=occl(f,P,G,ao) if ao else np.ones(len(P),np.float32);big=0
    for i,(sfx,col) in enumerate(cols.items()):
        rgb,ro,k=col(P,G,A);rgb=np.broadcast_to(rgb,(len(P),3))*(1-aok+aok*A)[:,None]**.9;ro=np.broadcast_to(ro,len(P));k=np.broadcast_to(k,len(P));Cc=np.zeros((px,px,4),np.float32);Cc[M]=np.concatenate([rgb,(.5+.5*k)[:,None]],1);Cc=spread(I,Cc,14);im=Image.fromarray((np.clip(Cc,0,1)*255+.5).astype(np.uint8),'RGBA')
        if (np.asarray(im)[...,3]>126).all() and (np.broadcast_to(k,len(P))<.01).all(): im=im.convert('RGB')
        im.save(f'{OUT}/{name}{sfx}_c.webp',quality=86,method=6,alpha_quality=80);big+=os.path.getsize(f'{OUT}/{name}{sfx}_c.webp')
        if not i:
            Cn=np.zeros((px,px,3),np.float32)+.5;Cn[M]=np.stack([.5+.5*nx,.5+.5*ny,ro],1);Cn=spread(I,Cn,14);Image.fromarray((np.clip(Cn,0,1)*255+.5).astype(np.uint8)).save(f'{OUT}/{name}_n.webp',quality=84,method=6);big+=os.path.getsize(f'{OUT}/{name}_n.webp')
    return big
def bake(name,f,cols,tris,lo,hi,h=.0015,px=512,detail=None,ao=.05,aok=.85,info={},smooth=True):
    if not isinstance(cols,dict): cols={'':cols}
    v,t=mesh(f,lo,hi,h);full=len(t);v,t=light(v,t,tris);v=v.astype(np.float32)
    for _ in range(4): v=v-grad(f,v,.001)*np.clip(f(v),-.003,.003)[:,None]
    n=grad(f,v,.0015);fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);t=t[:,::-1].copy() if (fn*n[t].sum(1)).sum()<0 else t;m,t,uv=unwrap(v,t,n,4,px);v=v[m];n=n[m]
    # the same rounding as in the file
    fd=(lambda P: f(P)-detail(P)) if detail else f;big=paint(name,f,fd,cols,v,n,uv,t,px,ao,aok);write(name,v,n,uv,t,info);print(f'{name}: {full} -> {len(t)} triangles, {len(v)} points, {(big+os.path.getsize(f"{OUT}/{name}.bin"))//1024} kB',flush=True);return v,n,uv,t
