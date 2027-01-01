# the second half of tools/beast_mesh.py: skeleton, weights, shading and pictures of one monster
import json,struct,os,sys,numpy as np,scipy.sparse as sp
from scipy.spatial import cKDTree
from PIL import Image,ImageFilter
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));TMP='/tmp/beasts'
unit=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True).clip(1e-9)
def s(a,b,v):
    t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def weld(P):
    q,inv=np.unique(np.round(P*20000).astype(int),axis=0,return_inverse=True);return inv.ravel(),len(q)
def smoothn(P,I,inv,m):
    o=np.zeros((m,3));T=P[I];fn=unit(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]))
    for k in range(3):
        u=unit(T[:,(k+1)%3]-T[:,k]);w=unit(T[:,(k+2)%3]-T[:,k]);np.add.at(o,inv[I[:,k]],fn*np.arccos((u*w).sum(1).clip(-1,1))[:,None])
    return unit(o)[inv]
def rounder(P,U,I):
    inv,m=weld(P);S=smoothn(P,I,inv,m);E={};nP,nU=[*P],[*U];out=[]
    def mid(a,c):
        k=(min(a,c),max(a,c))
        if k not in E:
            q=(P[a]+P[c])/2;pa=q-S[a]*((q-P[a])@S[a]);pc=q-S[c]*((q-P[c])@S[c]);sharp=S[a]@S[c];E[k]=len(nP);nP.append(q+((pa+pc)/2-q)*(.8 if sharp>.2 else .3));nU.append((U[a]+U[c])/2)
        return E[k]
    for t in I:
        x,y,z=mid(t[0],t[1]),mid(t[1],t[2]),mid(t[2],t[0]);out+=[(t[0],x,z),(x,t[1],y),(z,y,t[2]),(x,y,z)]
    return np.array(nP),np.array(nU),np.array(out)
def build(name):
    d=np.load(f'{TMP}/{name}.npz');C=json.load(open(f'{ROOT}/tools/beasts/{name}.json'));P,N,U,I=d['P'].astype(float),unit(d['N'].astype(float)),d['U'].astype(float),d['I'].astype(np.int64)
    if C.get('smooth'):P,U,I=rounder(P,U,I);N=None
    _,fi,bi=np.unique(np.round(np.c_[P*20000,U*8192]).astype(np.int64),axis=0,return_index=True,return_inverse=True);P,U,I=P[fi],U[fi],bi.ravel()[I];N=N[fi] if N is not None else None
    I=I[(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2])];inv,m=weld(P);N=N if N is not None else smoothn(P,I,inv,m);V=np.zeros((m,3));V[inv]=P;G=inv[I];G=G[(G[:,0]!=G[:,1])&(G[:,1]!=G[:,2])&(G[:,0]!=G[:,2])]
    J=C['joints'];T=C['tips'];NM=list(J);PAR={k:J[k][0] for k in NM};H={k:np.array(J[k][1:],float) for k in NM};own=C.get('own',{})
    def tail(k):
        if k in T:return np.array(T[k],float)
        c=[q for q in NM if PAR[q]==k];return H[c[0]]
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True);me=bpy.data.meshes.new('m');me.from_pydata((V*4).tolist(),[],G.tolist());ob=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(ob);ad=bpy.data.armatures.new('a');ao=bpy.data.objects.new('a',ad);bpy.context.collection.objects.link(ao);bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT')
    for k in NM:
        if k in own and not C.get('heat',{}).get(k):continue
        e=ad.edit_bones.new(k);e.head=H[k]*4;e.tail=tail(k)*4
        for q in C.get('bow',{}).get(k,[]):pass
    bpy.ops.object.mode_set(mode='OBJECT');ob.select_set(True);ao.select_set(True);bpy.context.view_layer.objects.active=ao;bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    gn=[g.name for g in ob.vertex_groups];M=np.zeros((m,len(NM)));ix={k:i for i,k in enumerate(NM)}
    for v in me.vertices:
        for g in v.groups:M[v.index,ix[gn[g.group]]]=g.weight
    lost=M.sum(1)<.02;print(name,'points without a bone',lost.sum(),'of',m)
    if lost.all() or lost.mean()>.3: # no heat through a surface that is not closed: by distance instead
        L=[(ix[k],H[k],tail(k)) for k in NM if k not in own];D=np.stack([np.linalg.norm(V-(a+np.clip(((V-a)@(b-a))/max(1e-9,(b-a)@(b-a)),0,1)[:,None]*(b-a)),axis=1) for _,a,b in L],1);w=1/(D**4+1e-7);M[:]=0
        for j,(i,_,_) in enumerate(L):M[:,i]=w[:,j]
    elif lost.any():M[lost]=M[~lost][cKDTree(V[~lost]).query(V[lost])[1]]
    # limbs that touch in the sculpture, and were cast in one piece there, are cut apart: whatever spans both goes, and neither pulls at the other
    for ga,gb in C.get('apart',[]):
        def dist(g):return np.min([np.linalg.norm(V-(H[k]+np.clip(((V-H[k])@(tail(k)-H[k]))/max(1e-9,(tail(k)-H[k])@(tail(k)-H[k])),0,1)[:,None]*(tail(k)-H[k])),axis=1)/C.get('thick',{}).get(k,1) for k in g],0)
        da,db=dist(ga),dist(gb);ia=[ix[k] for k in ga];ib=[ix[k] for k in gb];wa,wb=M[:,ia].sum(1),M[:,ib].sum(1);side=np.where((wa+wb)>.3,np.where(da<db,1,2),0);M[np.ix_(side==1,ib)]=0;M[np.ix_(side==2,ia)]=0
        z=M.sum(1)<.02;M[np.ix_(z&(side==1),[ia[0]])]=1;M[np.ix_(z&(side==2),[ib[0]])]=1
        sg=side[inv[I]];bad=((sg==1).any(1))&((sg==2).any(1));print('cut apart',bad.sum(),'triangles');I=I[~bad];G=G[~(((side[G]==1).any(1))&((side[G]==2).any(1)))]
    M/=M.sum(1,keepdims=True)
    # give way over a hand's width, not along a crease
    e=np.vstack([G[:,[0,1]],G[:,[1,2]],G[:,[2,0]]]);e=np.vstack([e,e[:,::-1]]);X=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(m,m)).tocsr();X=sp.diags(1/np.asarray(X.sum(1)).ravel().clip(1))@X
    for _ in range(C.get('soften',8)):M=.5*M+.5*(X@M)
    env=dict(x=V[:,0],y=V[:,1],z=V[:,2],s=s,abs=np.abs,maximum=np.maximum,minimum=np.minimum)
    for k,f in C.get('whole',{}).items():
        w=np.broadcast_to(np.asarray(eval(f,env),float),(m,))[:,None];o=np.zeros_like(M);o[:,ix[k]]=1;M=M*(1-w)+o*w
    for k,f in own.items():
        w=np.broadcast_to(np.asarray(eval(f,env),float),(m,))[:,None];o=np.zeros_like(M);o[:,ix[k]]=1;M=M*(1-w)+o*w
    for _ in range(2):M=.6*M+.4*(X@M)
    M=np.nan_to_num(M);M[M<.02]=0;z=M.sum(1)<.02
    if z.any():M[z]=M[~z][cKDTree(V[~z]).query(V[z])[1]]
    M/=M.sum(1,keepdims=True);order=np.argsort(-M,1)[:,:4];w=np.take_along_axis(M,order,1);w/=w.sum(1,keepdims=True);w8=np.floor(w*255).astype(int);w8[:,0]+=255-w8.sum(1)
    lo=V[:,1].min();K=C['tall']/(V[:,1].max()-lo);mid=C.get('middle',[0,0]);W=lambda v:(np.asarray(v,float)-[mid[0],lo,mid[1]])*K;WP=W(P)
    R=C.get('size',1024);col=Image.fromarray(d['c']);cf=np.asarray(col).astype(float);k=C.get('shade',1);col=col.point([min(255,round(i*k)) for i in range(256)]*3);col.resize((R,R),Image.LANCZOS).save(f'{ROOT}/assets/tex/{name}_c.webp',quality=90,method=6)
    if 'n' in d:nm=np.asarray(Image.fromarray(d['n']).resize((R,R),Image.LANCZOS)).copy();nm[...,2]=np.asarray(Image.fromarray(d['r']).resize((R,R),Image.LANCZOS))[...,1]
    else: # no relief came with it: read it from the light and dark of the picture
        g=np.asarray(col.convert('L').resize((R,R),Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))).astype(float)/255;gx=(np.roll(g,-1,1)-np.roll(g,1,1))*C.get('relief',3);gy=(np.roll(g,-1,0)-np.roll(g,1,0))*C.get('relief',3);l=np.sqrt(gx**2+gy**2+1);nm=np.stack([(-gx/l*.5+.5)*255,(gy/l*.5+.5)*255,np.clip(.92-.3*g,0,1)*255],-1).clip(0,255).astype(np.uint8)
    Image.fromarray(nm).save(f'{ROOT}/assets/tex/{name}_n.webp',quality=88,method=6)
    nv=len(P);assert nv<65536,nv
    from mathutils.bvhtree import BVHTree
    bt=BVHTree.FromPolygons(V.tolist(),G.tolist());g=np.arange(32)+.5;z=g/32;a=g*2.399963;ray=np.c_[np.sqrt(1-z*z)*np.cos(a),np.sqrt(1-z*z)*np.sin(a),z];oc=np.zeros(nv)
    for i in range(nv):
        n=N[i];t=unit(np.cross(n,[0,1,0] if abs(n[1])<.9 else [1,0,0]));B=np.cross(n,t);o=P[i]+n*.004;q=0
        for x,y,w_ in ray:
            r=bt.ray_cast(o.tolist(),(t*x+B*y+n*w_).tolist(),.16)
            if r[0] is not None:q+=1-(r[3]/.16)**2
        oc[i]=q/32
    c8=np.full((nv,4),255,np.uint8);c8[:,:3]=(255*(1-.85*np.clip((oc-.15)/.6,0,1)**.9))[:,None].astype(np.uint8);gl=np.zeros(nv)
    if C.get('glow'):gl=np.asarray(eval(C['glow'],dict(env,np=np,red=(lambda q:(q[:,0]-q[:,1:].max(1))/255)(cf[(U[:,1]*cf.shape[0]).astype(int)%cf.shape[0],(U[:,0]*cf.shape[1]).astype(int)%cf.shape[1]]),x=P[:,0],y=P[:,1],z=P[:,2],lum=cf[(U[:,1]*cf.shape[0]).astype(int)%cf.shape[0],(U[:,0]*cf.shape[1]).astype(int)%cf.shape[1]].mean(1)/255)))
    c8[:,3]=(255*gl).astype(np.uint8)
    c8[:,:3]=np.maximum(c8[:,:3],(255*np.clip(gl*2.5,0,1))[:,None].astype(np.uint8)) # what shines is not in its own shadow
    head=dict(ix=2,uv=1,name=name,nv=nv,nf=len(I),lo=WP.min(0).tolist(),hi=WP.max(0).tolist(),tex=name,tex2=name,rig='beast',bones=[[k,-1 if PAR[k] is None else NM.index(PAR[k]),[round(float(t),5) for t in W(H[k])]] for k in NM],ends={k:[round(float(t),5) for t in W(T[k])] for k in T},**C.get('motion',{}))
    hb=json.dumps(head).encode();hb+=b' '*((4-len(hb)%4)%4);q=lambda a,t:np.asarray(a).astype(t).tobytes();n8=np.zeros((nv,4),np.int8);n8[:,:3]=np.round(N*127);uv=U.copy();uv[:,1]=1-uv[:,1]
    open(f'{ROOT}/assets/models/{name}.bin','wb').write(struct.pack('<I',len(hb))+hb+q(WP,np.float32)+n8.tobytes()+c8.tobytes()+q(order[inv],np.uint8)+q(w8[inv],np.uint8)+bytes(nv*4)+q(uv,np.float32)+q(I,np.uint16));print(name,nv,'points',len(I),'triangles',WP.min(0).round(2),WP.max(0).round(2))
