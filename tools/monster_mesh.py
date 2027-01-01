#!/usr/bin/env python3
"""A monster from a finished model: rounds the corners off, fits the game's walking skeleton, spreads the weights and writes the game files.
  python3 tools/monster_mesh.py nightwalker.glb nightwalker 2.3"""
import sys,struct,json,io,os,numpy as np
from PIL import Image
SRC,NAME,TALL=sys.argv[1],sys.argv[2],float(sys.argv[3]);ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
b=open(SRC,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bo=28+n
def acc(i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    return np.frombuffer(b,t,a['count']*c,bo+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
p=j['meshes'][0]['primitives'][0];P=acc(p['attributes']['POSITION']).astype(float);N=acc(p['attributes']['NORMAL']).astype(float);U=acc(p['attributes']['TEXCOORD_0']).astype(float);I=acc(p['indices']).reshape(-1,3).astype(np.int64)
def image(i):
    v=j['bufferViews'][j['images'][j['textures'][i]['source']]['bufferView']];return Image.open(io.BytesIO(b[bo+v.get('byteOffset',0):][:v['byteLength']])).convert('RGB')
unit=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True).clip(1e-9)
def weld(P):
    q,inv=np.unique(np.round(P*20000).astype(int),axis=0,return_inverse=True);return inv.ravel(),len(q)
def smooth(P,I,inv,m): # corner-angle weighted normals of the welded surface
    o=np.zeros((m,3));T=P[I];fn=unit(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]))
    for k in range(3):
        u=unit(T[:,(k+1)%3]-T[:,k]);w=unit(T[:,(k+2)%3]-T[:,k]);np.add.at(o,inv[I[:,k]],fn*np.arccos((u*w).sum(1).clip(-1,1))[:,None])
    return unit(o)[inv]
# ---- one round of curved subdivision: the middle of every edge bulges out to where the surface is heading, so nothing shrinks
for _ in range(1):
    inv,m=weld(P);S=smooth(P,I,inv,m);E={};nP,nU=[*P],[*U];out=[]
    def mid(a,c):
        k=(min(a,c),max(a,c))
        if k not in E:
            q=(P[a]+P[c])/2;pa=q-S[a]*((q-P[a])@S[a]);pc=q-S[c]*((q-P[c])@S[c]);sharp=S[a]@S[c];E[k]=len(nP);nP.append(q+((pa+pc)/2-q)*(.8 if sharp>.2 else .3));nU.append((U[a]+U[c])/2)
        return E[k]
    for t in I:
        x,y,z=mid(t[0],t[1]),mid(t[1],t[2]),mid(t[2],t[0]);out+=[(t[0],x,z),(x,t[1],y),(z,y,t[2]),(x,y,z)]
    P,U,I=np.array(nP),np.array(nU),np.array(out)
_,fi,bi=np.unique(np.round(np.c_[P*20000,U*8192]).astype(np.int64),axis=0,return_index=True,return_inverse=True);P,U,I=P[fi],U[fi],bi.ravel()[I];I=I[(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2])] # the same point with the same picture needs to exist only once
inv,m=weld(P);N=smooth(P,I,inv,m);V=np.zeros((m,3));V[inv]=P;G=inv[I];G=G[(G[:,0]!=G[:,1])&(G[:,1]!=G[:,2])&(G[:,0]!=G[:,2])]
# ---- joints, in the model's own units
CFG=json.load(open(ROOT+f'/tools/{NAME}_joints.json'));J=CFG['joints'];TIP=CFG['tips'];old=json.load(open(ROOT+'/tools/player_skeleton.json'))
NM=[q[0] for q in old];PAR={q[0]:(None if q[1]<0 else NM[q[1]]) for q in old}
pos=lambda k:np.array(J[k] if k in J else [-J[k[:-1]+'L'][0],*J[k[:-1]+'L'][1:]],float)
H={k:pos(k) for k in NM}
def tail(k):
    t=TIP.get(k) or (k.endswith('R') and TIP.get(k[:-1]+'L') and [-TIP[k[:-1]+'L'][0],*TIP[k[:-1]+'L'][1:]])
    return np.array(t,float) if t else H[[c for c in NM if PAR[c]==k][0]]
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True);me=bpy.data.meshes.new('m');me.from_pydata(V.tolist(),[],G.tolist());ob=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(ob);ad=bpy.data.armatures.new('a');ao=bpy.data.objects.new('a',ad);bpy.context.collection.objects.link(ao);bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT')
for k in NM:
    if k=='jaw':continue
    e=ad.edit_bones.new(k);e.head=H[k];e.tail=tail(k)
for k in NM:
    if PAR[k] and k!='jaw':ad.edit_bones[k].parent=ad.edit_bones[PAR[k]]
bpy.ops.object.mode_set(mode='OBJECT');ob.select_set(True);ao.select_set(True);bpy.context.view_layer.objects.active=ao;bpy.ops.object.parent_set(type='ARMATURE_AUTO')
names=[g.name for g in ob.vertex_groups];ix={k:i for i,k in enumerate(names)};M=np.zeros((m,len(names)))
for v in me.vertices:
    for g in v.groups:M[v.index,g.group]=g.weight
print('points without a bone',(M.sum(1)<.01).sum(),'of',m);lost=M.sum(1)<.01
if lost.any():
    from scipy.spatial import cKDTree
    M[lost]=M[~lost][cKDTree(V[~lost]).query(V[lost])[1]]
hy=CFG.get('head');h=V[:,1]>hy[0];M[h]=0;M[h,ix['head']]=1;band=(V[:,1]>hy[1])&~h;t=((V[band,1]-hy[1])/(hy[0]-hy[1]))[:,None]*.6;D=np.zeros_like(M[band]);D[:,ix['head']]=1;M[band]=M[band]/M[band].sum(1,keepdims=True)*(1-t)+D*t
M[M<.02]=0;M/=M.sum(1,keepdims=True)
order=np.argsort(-M,1)[:,:4];w=np.take_along_axis(M,order,1);w/=w.sum(1,keepdims=True);w8=np.floor(w*255).astype(int);w8[:,0]+=255-w8.sum(1);si=np.array([NM.index(k) for k in names])[order]
lo=V[:,1].min();K=TALL/(V[:,1].max()-lo);W=lambda v:(np.asarray(v,float)-[0,lo,0])*K;WP=W(P)
# ---- pictures: colour, and relief with the roughness in the third channel
R=CFG.get('size',1024);C=image(0);Cn=np.asarray(C).astype(float);C.resize((R,R),Image.LANCZOS).save(ROOT+f'/assets/tex/{NAME}_c.webp',quality=90,method=6)
nm=np.asarray(image(2).resize((R,R),Image.LANCZOS)).copy();nm[...,2]=np.asarray(image(1).resize((R,R),Image.LANCZOS))[...,1];Image.fromarray(nm).save(ROOT+f'/assets/tex/{NAME}_n.webp',quality=88,method=6)
L=Cn[(U[:,1]*Cn.shape[0]).astype(int).clip(0,Cn.shape[0]-1),(U[:,0]*Cn.shape[1]).astype(int).clip(0,Cn.shape[1]-1)].mean(1);glow=((P[:,1]>hy[1])*CFG.get('glow',0)*255*(P[:,2]>.05)).astype(np.uint8)
nv=len(P);head=dict(ix=2,uv=1,name=NAME,nv=nv,nf=len(I),lo=WP.min(0).tolist(),hi=WP.max(0).tolist(),tex=NAME,tex2=NAME,rig='biped',bones=[[k,-1 if PAR[k] is None else NM.index(PAR[k]),[round(float(t),5) for t in W(H[k])]] for k in NM],**CFG['motion'])
hb=json.dumps(head).encode();hb+=b' '*((4-len(hb)%4)%4);q=lambda a,t:np.asarray(a).astype(t).tobytes()
n8=np.zeros((nv,4),np.int8);n8[:,:3]=np.round(N*127);c8=np.full((nv,4),255,np.uint8);c8[:,3]=glow;uv=U.copy();uv[:,1]=1-uv[:,1];assert nv<65536
open(ROOT+f'/assets/models/{NAME}.bin','wb').write(struct.pack('<I',len(hb))+hb+q(WP,np.float32)+n8.tobytes()+c8.tobytes()+q(si[inv],np.uint8)+q(w8[inv],np.uint8)+bytes(nv*4)+q(uv,np.float32)+q(I,np.uint16))
print(NAME,nv,'points',len(I),'triangles',WP.min(0).round(2),WP.max(0).round(2))
