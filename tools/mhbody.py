"""Anatomical bodies from the MakeHuman base mesh (assets released CC0). Set MH to a checkout's makehuman/data folder.
Blends morph targets, restretches limbs around the real joints, and hands back skinned geometry for sculpt.py."""
import numpy as np, json, os, re
from numba import njit, prange
from scipy.spatial import cKDTree
MH=os.environ.get('MH','/tmp/ext/mh/makehuman/data'); TD=MH+'/targets/'
def _load():
    V=[];F={};g=None
    for l in open(MH+'/3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v':V.append([float(x) for x in p[1:4]])
        elif p[0]=='g':g=p[1]
        elif p[0]=='f':
            q=[int(x.split('/')[0])-1 for x in p[1:]];f=F.setdefault(g,[]);f.append(q[:3])
            if len(q)==4:f.append([q[0],q[2],q[3]])
    return np.array(V)*.1,{k:np.array(v) for k,v in F.items()}
V0,FG=_load(); SK=json.load(open(MH+'/rigs/default.mhskel')); WT=json.load(open(MH+'/rigs/default_weights.mhw'))['weights']
_t={}
def target(n):
    if n not in _t:
        a=np.array([[float(x) for x in l.split()] for l in open(TD+n+'.target') if l.strip() and l[0]!='#']).reshape(-1,4);_t[n]=(a[:,0].astype(int),a[:,1:]*.1)
    return _t[n]
# reduced skeleton: name -> (parent, MakeHuman bone whose head is the joint)
BONES=[('hips',None,'root'),('spine','hips','spine04'),('chest','spine','spine02'),('neck','chest','neck01'),('head','neck','head'),('jaw','head','jaw')]
for S,s in(('L','L'),('R','R')):
    BONES+=[('clav'+S,'chest','clavicle.'+s),('arm'+S,'clav'+S,'upperarm01.'+s),('fore'+S,'arm'+S,'lowerarm01.'+s),('hand'+S,'fore'+S,'wrist.'+s)]
    for i in range(1,6): BONES+=[(f'f{i}a{S}','hand'+S,f'finger{i}-1.{s}'),(f'f{i}b{S}',f'f{i}a{S}',f'finger{i}-2.{s}')]
    BONES+=[('thigh'+S,'hips','upperleg01.'+s),('shin'+S,'thigh'+S,'lowerleg01.'+s),('foot'+S,'shin'+S,'foot.'+s),('toe'+S,'foot'+S,'toe2-1.'+s)]
BN=[b[0] for b in BONES]
def reduce(n):
    s=n[-1] if n[-2:] in('.L','.R') else '';b=n.split('.')[0]
    if b.startswith('finger'): return f'f{b[6]}{"a" if b[8]=="1" else "b"}{s}'
    if b.startswith('metacarpal') or b=='wrist': return 'hand'+s
    for k,r in(('lowerarm','fore'),('upperarm','arm'),('clavicle','clav'),('shoulder','clav'),('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','toe')):
        if b.startswith(k): return r+s
    if b in('root','pelvis','spine05'): return 'hips'
    if b in('spine04','spine03'): return 'spine'
    if b in('spine02','spine01','breast'): return 'chest'
    if b.startswith('neck'): return 'neck'
    if b=='jaw' or b.startswith('tongue') or b in('oris04','oris05','oris06','oris07','special04'): return 'jaw'
    return 'head'
W0=np.zeros((len(V0),len(BN)))
for n,l in WT.items():
    j=BN.index(reduce(n))
    for i,w in l: W0[int(i),j]+=w
_b=np.arange(13380);_miss=np.where(W0.sum(1)<1e-6)[0];_has=np.where(W0.sum(1)>=1e-6)[0]
W0[_miss]=W0[_has[cKDTree(V0[_has]).query(V0[_miss])[1]]];W0/=W0.sum(1,keepdims=True)
for g,b in(('helper-upper-teeth','head'),('helper-lower-teeth','jaw'),('helper-l-eye','head'),('helper-r-eye','head')):
    i=np.unique(FG[g]);W0[i]=0;W0[i,BN.index(b)]=1
def joints(V):
    J={}
    for n,p,m in BONES: J[n]=V[SK['joints'][SK['bones'][m]['head']]].mean(0)
    return J
TAIL={'head':'head','handL':'finger3-1.L','handR':'finger3-1.R','footL':'toe2-1.L','footR':'toe2-1.R'}
def rot2(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c+1e-9)
def body(mix,H=1.8,stretch={},thick={},pose={}):
    """mix: list of (target,weight). stretch/thick: per-bone length and girth. pose: bone -> 3x3 baked into the bind pose."""
    V=V0.copy()
    for n,w in mix: i,d=target(n);V[i]+=d*w
    J=joints(V);par={n:p for n,p,_ in BONES};ch={}
    for n,p,_ in BONES: ch.setdefault(p,[]).append(n)
    first={'hips':'spine','spine':'chest','chest':'neck','neck':'head','clavL':'armL','clavR':'armR'}
    for S in 'LR': first.update({'arm'+S:'fore'+S,'fore'+S:'hand'+S,'thigh'+S:'shin'+S,'shin'+S:'foot'+S,'hand'+S:'f3a'+S,'foot'+S:'toe'+S,**{f'f{i}a{S}':f'f{i}b{S}' for i in range(1,6)}})
    key=lambda d,n: next((d[k] for k in(n,n[:-1],re.sub(r'\d','',n[:-1])) if k in d),1.)
    N={};M={}
    for n,p,_ in BONES:
        A=M[p][0] if p else np.eye(3);R=A@pose.get(n,np.eye(3))
        if p:
            N[n]=N[p]+M[p][1]@(J[n]-J[p])
        else: N[n]=J[n].copy()
        c=first.get(n);ax=(J[c]-J[n]) if c else (J[n]-J[p] if p else np.array([0,1.,0]));ax=ax/(np.linalg.norm(ax)+1e-9)
        s,t=key(stretch,n),key(thick,n);S=t*np.eye(3)+(s-t)*np.outer(ax,ax);M[n]=(R,R@S)
    X=np.zeros_like(V)
    for j,n in enumerate(BN):
        w=W0[:,j];i=w>0;X[i]+=w[i,None]*(N[n]+(V[i]-J[n])@M[n][1].T)
    k=H/(X[:13380,1].max()-X[:13380,1].min());y0=X[:13380,1].min();off=np.array([-N['hips'][0],-y0,-N['hips'][2]]);X=(X+off)*k;N={n:(p+off)*k for n,p in N.items()}
    return X,N,k
def normals(X,f):
    n=np.cross(X[f[:,1]]-X[f[:,0]],X[f[:,2]]-X[f[:,0]]);N=np.zeros_like(X)
    for i in range(3): np.add.at(N,f[:,i],n)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def adj(n,f):
    from scipy.sparse import coo_matrix
    a=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);a=np.concatenate([a,a[:,::-1]]);A=coo_matrix((np.ones(len(a)),(a[:,0],a[:,1])),shape=(n,n)).tocsr();A.data[:]=1;d=np.asarray(A.sum(1)).ravel();d[d==0]=1
    return A.multiply(1/d[:,None]).tocsr()
def smooth(X,f,mask,it=60,lam=.6):
    A=adj(len(X),f);Y=X.copy()
    for _ in range(it): Y=Y+(A@Y-Y)*(mask*lam)[:,None]
    return Y
@njit(parallel=True,fastmath=True,cache=True)
def surfel_ao(P,N,Q,M,Ar,rad):
    o=np.zeros(len(P))
    for i in prange(len(P)):
        s=0.
        for j in range(len(Q)):
            x=Q[j,0]-P[i,0];y=Q[j,1]-P[i,1];z=Q[j,2]-P[i,2];d2=x*x+y*y+z*z
            if d2>rad*rad or d2<1e-8: continue
            d=d2**.5;a=(N[i,0]*x+N[i,1]*y+N[i,2]*z)/d;b=-(M[j,0]*x+M[j,1]*y+M[j,2]*z)/d
            if a>.05: s+=a*abs(b)*Ar[j]/(d2*3.14+Ar[j])*(1-d/rad)
        o[i]=np.exp(-s*1.7)
    return o
def ao(X,f,rad=.3):
    N=normals(X,f);A=np.linalg.norm(np.cross(X[f[:,1]]-X[f[:,0]],X[f[:,2]]-X[f[:,0]]),axis=1)/2;C=X[f].mean(1);M=np.cross(X[f[:,1]]-X[f[:,0]],X[f[:,2]]-X[f[:,0]]);M/=np.linalg.norm(M,axis=1,keepdims=True)+1e-12
    if len(C)>9000: i=np.random.default_rng(0).permutation(len(C))[:9000];r=len(C)/9000;C,M,A=C[i],M[i],A[i]*r
    return surfel_ao(X,N,C,M,A,rad)
