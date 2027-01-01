#!/usr/bin/env python3
"""Houses, cars and trees from finished models (slimmed down by beast_mesh.py prep into /tmp/beasts) to the format of the scanned props.
  python3 tools/given_props.py name source length-in-metres front(-x,+z) [picture size]"""
import sys,json,re,os,numpy as np
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));OUT=ROOT+'/assets/props'
def one(name,src,long,front,px=1024,tint=None):
    d=np.load(f'/tmp/beasts/{src}.npz');P,N,U,I=d['P'].astype(float),d['N'].astype(float),d['U'].astype(float),d['I'].reshape(-1,3).astype(int)
    key=np.round(np.c_[P*30000,U*8192,N*12]).astype(np.int64);_,fi,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);P,N,U,I=P[fi],N[fi],U[fi],inv.ravel()[I];I=I[(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2])]
    if front=='-x':
        T=lambda v:np.c_[v[:,2],v[:,1],-v[:,0]];P,N=T(P),T(N)
    lo,hi=P.min(0),P.max(0);k=long/max(hi[0]-lo[0],hi[2]-lo[2]);P=(P-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])*k;lo,hi=P.min(0),P.max(0);N/=np.linalg.norm(N,axis=1,keepdims=True).clip(1e-9)
    U-=np.floor(U.min(0)+1e-4);um=max(1,np.abs(U).max());nv=len(P);assert nv<65536
    b=np.zeros(nv,dtype=[('p','<u2',3),('x','<u2'),('n','i1',3),('y','i1'),('u','<i2',2)]);b['p']=np.round((P-lo)/(hi-lo)*65535);b['n']=np.round(N.clip(-1,1)*127);b['u']=np.round(U/um*32767)
    open(f'{OUT}/{name}.bin','wb').write(b.tobytes()+I.ravel().astype('<u2').tobytes())
    c=Image.fromarray(d['c']).resize((px,px),Image.LANCZOS);c.save(f'{OUT}/{name}_c.webp',quality=84,method=6)
    q=np.asarray(Image.fromarray(d['n']).resize((px,px),Image.LANCZOS)).copy() if 'n' in d else np.full((px,px,3),(128,128,160),np.uint8)
    if 'r' in d:q[...,2]=np.asarray(Image.fromarray(d['r']).resize((px,px),Image.LANCZOS))[...,1].clip(60,255)
    Image.fromarray(q).save(f'{OUT}/{name}_n.webp',quality=78,method=6)
    r=lambda v:[round(float(x),3) for x in v];f=OUT+'/index.js';s=open(f).read();a,e=s.index('{'),s.rindex('}');M=json.loads(s[a:e+1]);M[name]=dict(lo=r(lo),hi=r(hi),v=nv,i=int(I.size),u=round(float(um),3),m='floor');open(f,'w').write(s[:a]+json.dumps(M,separators=(',',':'))+s[e+1:])
    print(name,nv,I.size//3,'size',r(hi-lo))
if __name__=='__main__':a=sys.argv;one(a[1],a[2],float(a[3]),a[4],int(a[5]) if len(a)>5 else 1024)
