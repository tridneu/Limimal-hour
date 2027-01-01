#!/usr/bin/env python3
"""The player: turns the hazmat suit model into something that can move. Finds the joints of arms and fingers, gives every point its bones,
brings the arms and hands to human length, and writes the pictures the game uses. Needs numpy, scipy, Pillow and Blender as a module.
  python3 tools/player_mesh.py suit.glb work_folder   then   NODE_DEPS=<folder with meshoptimizer> node tools/player_mesh.mjs work_folder"""
import sys,struct,json,io,os,numpy as np
from PIL import Image,ImageDraw,ImageFilter
SRC,OUT=sys.argv[1:3];HERE=os.path.dirname(os.path.abspath(__file__));os.makedirs(OUT,exist_ok=True)
b=open(SRC,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bo=28+n
def acc(i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    return np.frombuffer(b,t,a['count']*c,bo+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
p=j['meshes'][0]['primitives'][0];P=acc(p['attributes']['POSITION']).astype(float);N=acc(p['attributes']['NORMAL']).astype(float);U=acc(p['attributes']['TEXCOORD_0']).astype(float);I=acc(p['indices']).reshape(-1,3).astype(np.int64)
def image(i):
    v=j['bufferViews'][j['images'][i]['bufferView']];return Image.open(io.BytesIO(b[bo+v.get('byteOffset',0):][:v['byteLength']]))
# ---- joints, in the model's own units: measured from the middle of each finger and sleeve
F={'1':[(.652,-.602,.57),(.589,-.641,.618),(.54,-.699,.658),(.51,-.772,.69)],'2':[(.683,-.66,.685),(.637,-.707,.754),(.595,-.758,.789),(.552,-.81,.817)],'3':[(.705,-.69,.66),(.672,-.76,.726),(.619,-.824,.753),(.562,-.882,.765)],
   '4':[(.732,-.722,.62),(.697,-.8,.674),(.643,-.861,.693),(.585,-.905,.71)],'5':[(.745,-.752,.59),(.721,-.839,.631),(.672,-.886,.652),(.625,-.938,.64)]}
B={'hips':((0,-.68,-.27),(0,-.5,-.27)),'spine':((0,-.5,-.27),(0,-.24,-.27)),'chest':((0,-.24,-.27),(0,.22,-.27)),'neck':((0,.24,-.25),(0,.38,-.2)),'head':((0,.40,-.18),(0,.85,-.15))}
PAR={'hips':None,'spine':'hips','chest':'spine','neck':'chest','head':'neck'}
for S,s in(('L',1),('R',-1)):
    m=lambda q:(q[0]*s,q[1],q[2])
    for k,a,e,pa in(('clav',(.06,.16,-.24),(.27,.17,-.29),'chest'),('arm',(.31,.14,-.31),(.585,-.25,-.07),'clav'+S),('fore',(.585,-.25,-.07),(.69,-.545,.43),'arm'+S),('hand',(.69,-.545,.43),(.70,-.66,.63),'fore'+S)):B[k+S]=(m(a),m(e));PAR[k+S]=pa
    for f,L in F.items():
        for i,c in enumerate('abc'):B[f'f{f}{c}{S}']=(m(L[i]),m(L[i+1]));PAR[f'f{f}{c}{S}']='hand'+S if i==0 else f'f{f}{"abc"[i-1]}{S}'
H={k:np.array(v[0],float) for k,v in B.items()};T={k:np.array(v[1],float) for k,v in B.items()}
# ---- weights: heat spreading from the bones through the welded surface
q,inv=np.unique(np.round(P*20000).astype(int),axis=0,return_inverse=True);inv=inv.ravel();V=np.zeros((len(q),3));V[inv]=P;G=inv[I];G=G[(G[:,0]!=G[:,1])&(G[:,1]!=G[:,2])&(G[:,0]!=G[:,2])]
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True);me=bpy.data.meshes.new('m');me.from_pydata(V.tolist(),[],G.tolist());ob=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(ob);ad=bpy.data.armatures.new('a');ao=bpy.data.objects.new('a',ad);bpy.context.collection.objects.link(ao);bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT')
for k,(h,t) in B.items():
    e=ad.edit_bones.new(k);e.head=h;e.tail=t
for k,v in PAR.items():
    if v:ad.edit_bones[k].parent=ad.edit_bones[v]
bpy.ops.object.mode_set(mode='OBJECT');ob.select_set(True);ao.select_set(True);bpy.context.view_layer.objects.active=ao;bpy.ops.object.parent_set(type='ARMATURE_AUTO')
names=[g.name for g in ob.vertex_groups];ix={k:i for i,k in enumerate(names)};M=np.zeros((len(V),len(names)))
for v in me.vertices:
    for g in v.groups:M[v.index,g.group]=g.weight
M[M<.02]=0;M/=M.sum(1,keepdims=True);x,y,z=V.T;ax=abs(x)
def sm(a,c,t):t=np.clip((t-a)/(c-a),0,1);return t*t*(3-2*t)
def give(w,k):
    global M;w=w[:,None];D=np.zeros_like(M);D[:,ix[k]]=1;M=M*(1-w)+D*w
give((ax<.36)*np.clip((-.46-z)/.05,0,1),'chest') # the tank on the back does not bend
h=sm(.25,.42,y+.35*np.clip(z+.1,0,.2))*(ax<.4);h[(z>0)&(y>.18)&(ax<.33)]=1;h*=~((z<-.46)&(y<.55));give(h,'head') # hood, mask and visor are one piece
# ---- human proportions: shorter sleeves, smaller gloves
S_={}
for k in B:
    d=T[k]-H[k];d/=np.linalg.norm(d);g=k.rstrip('LR') if k[-1] in'LR' else k;S_[k]=np.eye(3)+((.92 if g=='arm' else .82)-1)*np.outer(d,d) if g in('arm','fore') else np.eye(3)*(.82 if g=='hand' or g[0]=='f' and g[1].isdigit() else 1)
NH={}
for k in B:NH[k]=H[k] if PAR[k] is None else NH[PAR[k]]+S_[PAR[k]]@(H[k]-H[PAR[k]])
NT={k:NH[k]+S_[k]@(T[k]-H[k]) for k in B};NV=np.zeros_like(V)
for k in names:
    w=M[:,ix[k]];a=w>0;NV[a]+=w[a,None]*((V[a]-H[k])@S_[k].T+NH[k])
K=.58;W=lambda v:(np.asarray(v)-np.array([0,.62,.05]))*K+np.array([0,1.689,.2227])
# ---- bones in the order the game expects, the legs kept as empty bones
old=json.load(open(HERE+'/player_skeleton.json'));bones=[];at={}
def add(k,pa,pos):at[k]=len(bones);bones.append([k,-1 if pa is None else at[pa],[round(float(t),5) for t in pos]])
for k,pa,pos in old:
    if k in B:add(k,PAR[k],W(NH[k]))
    elif k=='jaw':add(k,'head',W(NH['head'])+np.array([0,.01,.02]))
    else:add(k,old[pa][0],pos)
    if len(k)==4 and k[0]=='f' and k[2]=='b':add(k[:2]+'c'+k[3],k,W(NH[k[:2]+'c'+k[3]]))
tips={k:[round(float(t),5) for t in W(NT[k])] for k in NT if len(k)==4 and k[2]=='c'}
# the four strongest bones of each point
order=np.argsort(-M,1)[:,:4];w4=np.take_along_axis(M,order,1);w4/=w4.sum(1,keepdims=True);w8=np.floor(w4*255).astype(int);w8[:,0]+=255-w8.sum(1);si=np.array([at[k] for k in names])[order]
# ---- the coloured arm band: dark cloth on the sleeve
C=image(j['textures'][0]['source']).convert('RGB');MR=image(j['textures'][1]['source']).convert('RGB');NM=image(j['textures'][2]['source']).convert('RGB');R=C.size[0]
mask=Image.new('L',(R,R));D=ImageDraw.Draw(mask);on=(M[:,ix['armL']]>.35)&(z>-.42)&(x>.36);tri=on[inv[I]].all(1)
for t in I[tri]:D.polygon([(U[i,0]*R,U[i,1]*R) for i in t],fill=255,outline=255)
c=np.asarray(C).astype(float);lum=c@np.array([.3,.59,.11]);sat=(c.max(2)-c.min(2));dark=(lum<92)&(c[...,0]<120);band=Image.fromarray(((np.asarray(mask)>0)&dark).astype('uint8')*255).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.2));print('band texels',(np.asarray(band)>128).sum(),'triangles',tri.sum())
# the edge between sleeve and glove was smeared: everything past the seam is glove, everything before it is sleeve
c=np.asarray(C).astype(float).copy();seam=.915*P[:,2]-.402*P[:,1];near=(abs(P[:,0])>.42)&(seam>.5)&(seam<.70);val=np.full((R,R),np.nan)
for t in I[near[I].all(1)]:
    q=U[t]*R-.5;lo=np.floor(q.min(0)-1).astype(int).clip(0,R-1);hi=np.ceil(q.max(0)+1).astype(int).clip(0,R-1);X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1));d=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(q[1,1]-q[0,1])
    if abs(d)<1e-9:continue
    u=((X-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(Y-q[0,1]))/d;v=((q[1,0]-q[0,0])*(Y-q[0,1])-(X-q[0,0])*(q[1,1]-q[0,1]))/d;e=.9/max(1,abs(d)**.5);k=(u>-e)&(v>-e)&(u+v<1+e);sv=seam[t[0]]*(1-u-v)+seam[t[1]]*u+seam[t[2]]*v;val[Y[k],X[k]]=sv[k]
L=c@np.array([.3,.59,.11]);yel=(c[...,0]-c[...,2]);ok=~np.isnan(val);gl=ok&(val>.593);sl=ok&(val<=.593);black=np.median(c[gl&(yel<20)],0);gold=np.median(c[sl&(yel>90)],0);print('glove',black,'sleeve',gold)
def blend(m,col,amount):
    f=np.nan_to_num(amount)[...,None]*m[...,None];c[:]=c*(1-f)+col*f
Lg=L-np.asarray(Image.fromarray(L.astype('uint8')).filter(ImageFilter.GaussianBlur(9))).astype(float) # keep the weave
blend(gl,black+Lg[...,None]*.35,np.clip((yel-10)/18,0,1));blend(sl,gold*(1+Lg[...,None]/255*.6),np.clip((150-yel)/60,0,1)*(1-np.clip((.5-val)/.02,0,1)))
# the gaps between the pieces of the picture take the colour next to them, so that no seam shows it at a distance
from scipy.ndimage import distance_transform_edt
cov=Image.new('L',(R,R));D=ImageDraw.Draw(cov)
for t in I:D.polygon([(U[i,0]*R,U[i,1]*R) for i in t],fill=255)
free=np.asarray(cov)==0;dd,(iy,ix_)=distance_transform_edt(free,return_indices=True);c=np.where((free&(dd<24))[...,None],c[iy,ix_],c)
C=Image.fromarray(c.clip(0,255).astype('uint8'))
Image.merge('RGBA',(*C.split(),band.point(lambda v:255-v//2))).save(OUT+'/suit_c.webp',quality=90,method=6,exact=True)
mr=np.asarray(MR.resize((R,R)));nm=np.asarray(NM.resize((R,R))).copy();print('rough',np.percentile(mr[...,1],[5,50,95]),'metal',np.percentile(mr[...,2],[5,50,95]));nm[...,2]=mr[...,1]
# the face glass is smooth
g=Image.new('L',(R,R));D=ImageDraw.Draw(g);on=(abs(x)<.16)&(y>.5)&(y<.755)&(z>.03)
for t in I[on[inv[I]].all(1)]:D.polygon([(U[i,0]*R,U[i,1]*R) for i in t],fill=255,outline=255)
g=np.asarray(g.filter(ImageFilter.GaussianBlur(2))).astype(float)[...,None]/255;nm=(nm*(1-g)+np.array([128,128,26])*g).astype('uint8');Image.fromarray(nm).save(OUT+'/suit_n.webp',quality=88,method=6)
hand=np.isin(names,[k for k in names if k[:4]=='hand' or k[0]=='f' and k[1].isdigit()]);arms=M[:,hand].sum(1)
W(NV)[inv].astype(np.float32).tofile(OUT+'/p.f32');N.astype(np.float32).tofile(OUT+'/n.f32');U.astype(np.float32).tofile(OUT+'/u.f32');I.astype(np.uint32).tofile(OUT+'/i.u32');si[inv].astype(np.uint8).tofile(OUT+'/si.u8');w8[inv].astype(np.uint8).tofile(OUT+'/sw.u8');(arms[inv]>.5).astype(np.uint8).tofile(OUT+'/hand.u8')
json.dump({'bones':bones,'tips':tips,'eye':[0,1.689,.2],'plate':[0,1.16,.17]},open(OUT+'/h.json','w'));wv=W(NV);print('size',wv.min(0).round(3),wv.max(0).round(3),len(P),'points',len(I),'triangles')
