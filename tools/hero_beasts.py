#!/usr/bin/env python3
"""The monsters with the body and the pictures they came with. Skeleton, weights and movements stay those of the lighter model that
tools/beast_mesh.py built: every point of the fine body takes them from the nearest points of it that face the same way.
  NODE_DEPS=<folder with meshoptimizer> python3 tools/hero_beasts.py name model.glb triangles"""
import sys,json,struct,io,os,subprocess,tempfile,numpy as np,scipy.sparse as sp
from scipy.spatial import cKDTree
from PIL import Image
Image.MAX_IMAGE_PIXELS=None;ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,ROOT+'/tools');import hero_props
unit=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True).clip(1e-9)
def old(name):
    b=open(f'{ROOT}/assets/models/{name}.bin','rb').read();n=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+n]);o=4+n;V=h['nv']
    def t(T,c):
        nonlocal o;a=np.frombuffer(b,T,V*c,o).reshape(-1,c);o+=a.nbytes;return a
    return h,t(np.float32,3),t(np.int8,4)[:,:3]/127,t(np.uint8,4),t(np.uint8,4),t(np.uint8,4),t(np.uint8,4),t(np.float32,2)
def main(name,src,tris):
    lite=f'/tmp/hero/{name}.lite.bin';os.makedirs('/tmp/hero',exist_ok=True);now=f'{ROOT}/assets/models/{name}.bin'
    if not os.path.exists(lite):open(lite,'wb').write(open(now,'rb').read())
    else:open(now,'wb').write(open(lite,'rb').read())
    h,Q,QN,QC,QI,QW,_,QU=old(name);C=json.load(open(f'{ROOT}/tools/beasts/{name}.json'));d=np.load(f'/tmp/beasts/{name}.npz');p=d['P'].astype(float);lo,hi=p[:,1].min(),p[:,1].max();K=C['tall']/(hi-lo);mid=C.get('middle',[0,0])
    P,N,U,I,pics=hero_props.glb(src);I=I.reshape(-1,3);best=None
    for q in range(4): # some were turned to face forwards first
        r=np.array([[1,0,0],[0,1,0],[0,0,1]],float) if q==0 else np.round([[np.cos(q*np.pi/2),0,np.sin(q*np.pi/2)],[0,1,0],[-np.sin(q*np.pi/2),0,np.cos(q*np.pi/2)]]);T=(P.astype(float)@r.T-[mid[0],lo,mid[1]])*K;f=np.median(cKDTree(T[::40]).query(Q[::20])[0])
        if best is None or f<best[0]-1e-3:best=(f,r,T)
    P=best[2];N=N@best[1].T
    e=cKDTree(P[::3]).query(Q[::20])[0];print(name,'fits the lighter body to',(np.median(e)*1000).round(1),'mm, worst',(e.max()*1000).round(1))
    D=tempfile.mkdtemp()
    for f,a,t in (('p.f32',P,np.float32),('n.f32',N,np.float32),('u.f32',U,np.float32),('i.u32',I,np.uint32)):np.ascontiguousarray(a).astype(t).tofile(f'{D}/{f}')
    if len(I)>tris:print(subprocess.run(['node',ROOT+'/tools/reduce.mjs',D,str(tris)],check=True,capture_output=True,text=True).stdout.strip());I=np.fromfile(D+'/j.u32',np.uint32).reshape(-1,3)
    keep,I=np.unique(I.astype(np.int64),return_inverse=True);I=I.reshape(-1,3);P,N,U=P[keep],unit(N[keep].astype(float)),U[keep].astype(float)
    # weights
    nb=len(h['bones']);B=np.zeros((len(Q),nb));np.add.at(B,(np.arange(len(Q))[:,None],QI),QW/255.)
    _,inv=np.unique(np.round(P*4000).astype(np.int64),axis=0,return_inverse=True);inv=inv.ravel();m=inv.max()+1;V=np.zeros((m,3));V[inv]=P;VN=np.zeros((m,3));np.add.at(VN,inv,N);VN=unit(VN)
    dd,ii=cKDTree(Q).query(V,k=24);co=(QN[ii]*VN[:,None]).sum(-1);w=1/(dd*(1+2.5*(1-co))+.0015)**3;w[w<w.max(1,keepdims=True)*.02]=0;w/=w.sum(1,keepdims=True);M=np.zeros((m,nb))
    for k in range(24):M+=B[ii[:,k]]*w[:,k:k+1]
    G=inv[I];NM=[b[0] for b in h['bones']];bad=np.zeros(len(I),bool)
    for ga,gb in C.get('apart',[]):
        a=M[:,[NM.index(k) for k in ga]].sum(1)>.55;b=M[:,[NM.index(k) for k in gb]].sum(1)>.55;bad|=a[G].any(1)&b[G].any(1)
    print('cut apart',bad.sum());I=I[~bad];G=G[~bad]
    e=np.vstack([G[:,[0,1]],G[:,[1,2]],G[:,[2,0]]]);e=np.vstack([e,e[:,::-1]]);X=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(m,m)).tocsr();X=sp.diags(1/np.asarray(X.sum(1)).ravel().clip(1))@X;alone=np.asarray(X.sum(1)).ravel()<.5
    for _ in range(10):M=np.where(alone[:,None],M,.5*M+.5*(X@M))
    M[M<.012]=0;M/=M.sum(1,keepdims=True).clip(1e-9);order=np.argsort(-M,1)[:,:4];w4=np.take_along_axis(M,order,1);w4/=w4.sum(1,keepdims=True);w8=np.floor(w4*255).astype(int);w8[:,0]+=255-w8.sum(1)
    c=np.zeros((m,4))
    for k in range(24):c+=QC[ii[:,k]]*w[:,k:k+1]
    # fewer of the same triangles for when it is further away
    for f,a,t in (('p.f32',P,np.float32),('n.f32',N,np.float32),('u.f32',U,np.float32),('i.u32',I,np.uint32)):np.ascontiguousarray(a).astype(t).tofile(f'{D}/{f}')
    subprocess.run(['node',ROOT+'/tools/reduce.mjs',D,str(max(14000,tris//5))],check=True,capture_output=True);I2=np.fromfile(D+'/j.u32',np.uint32).reshape(-1,3)
    # its own pictures, at the size they have
    def im(q):return Image.open(io.BytesIO(pics[q][0])).convert('RGB')
    col=im('c');col=col if col.size[0]<=4096 else col.resize((4096,4096),Image.LANCZOS);k=C.get('shade',1)
    if k!=1:col=col.point([min(255,round(i*k)) for i in range(256)]*3)
    col.save(f'{ROOT}/assets/tex/{name}_c.webp',quality=97,method=6);nm=im('n');nm=nm if nm.size[0]<=2048 else nm.resize((2048,2048),Image.LANCZOS);R=nm.size[0];nm=np.asarray(nm).copy();nm[...,2]=np.asarray(im('m').resize((R,R),Image.LANCZOS))[...,1];Image.fromarray(nm).save(f'{ROOT}/assets/tex/{name}_n.webp',quality=97,method=6)
    nv=len(P);h.update(ix=4,nv=nv,nf=len(I),nl=len(I2),lo=P.min(0).tolist(),hi=P.max(0).tolist());hb=json.dumps(h).encode();hb+=b' '*((4-len(hb)%4)%4);q=lambda a,t:np.asarray(a).astype(t).tobytes();n8=np.zeros((nv,4),np.int8);n8[:,:3]=np.round(N*127);uv=U.copy();uv[:,1]=1-uv[:,1]
    open(now,'wb').write(struct.pack('<I',len(hb))+hb+q(P,np.float32)+n8.tobytes()+q(c.clip(0,255)[inv],np.uint8)+q(order[inv],np.uint8)+q(w8[inv],np.uint8)+bytes(nv*4)+q(uv,np.float32)+q(I,np.uint32)+q(I2,np.uint32));print('further away',len(I2));print(nv,'points',len(I),'triangles',os.path.getsize(now)//1024,'KB, pictures',col.size,R)
main(sys.argv[1],sys.argv[2],int(sys.argv[3]))
