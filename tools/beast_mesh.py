#!/usr/bin/env python3
"""A monster with a skeleton of its own from a finished model. The skeleton is tools/beasts/<name>.json:
  joints {name:[parent,x,y,z]}, tips {name:[x,y,z]}, tall (m) and how it is turned, all in the model's own units.
  python3 tools/beast_mesh.py prep model.glb clump 30000     slim the model down once, kept in /tmp/beasts
  python3 tools/beast_mesh.py view clump out.png [joints]    front, side and top with a grid, to place joints
  python3 tools/beast_mesh.py build clump                    weights, pictures and the game files"""
import sys,struct,json,io,os,subprocess,tempfile,numpy as np
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None;ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));TMP='/tmp/beasts';os.makedirs(TMP,exist_ok=True)
unit=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True).clip(1e-9)
def prep(src,name,tris):
    b=open(src,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bo=28+n
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
        return np.frombuffer(b,t,a['count']*c,bo+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
    p=j['meshes'][0]['primitives'][0];P=acc(p['attributes']['POSITION']);N=acc(p['attributes']['NORMAL']);U=acc(p['attributes']['TEXCOORD_0']);I=acc(p['indices']).reshape(-1,3).astype(np.uint32)
    def image(i,R):
        v=j['bufferViews'][j['images'][j['textures'][i]['source']]['bufferView']];im=Image.open(io.BytesIO(b[bo+v.get('byteOffset',0):][:v['byteLength']])).convert('RGB');print(im.size);return np.asarray(im.resize((R,R),Image.LANCZOS))
    m=j['materials'][0];R=2048;pics=dict(c=image(0,R))
    if 'normalTexture' in m:pics['n']=image(m['normalTexture']['index'],R);pics['r']=image(m['pbrMetallicRoughness']['metallicRoughnessTexture']['index'],R)
    full=P[::max(1,len(P)//700000)].copy();fn=N[::max(1,len(P)//700000)].copy();fu=U[::max(1,len(P)//700000)].copy()
    if len(I)>tris*1.2:
        D=tempfile.mkdtemp()
        for f,a,t in (('p.f32',P,np.float32),('n.f32',N,np.float32),('u.f32',U,np.float32),('i.u32',I,np.uint32)):np.ascontiguousarray(a).astype(t).tofile(f'{D}/{f}')
        subprocess.run(['node',ROOT+'/tools/reduce.mjs',D,str(tris)],check=True);I=np.fromfile(D+'/j.u32',np.uint32).reshape(-1,3).astype(np.int64);keep,I=np.unique(I,return_inverse=True);I=I.reshape(-1,3);P,N,U=P[keep],N[keep],U[keep]
    np.savez(f'{TMP}/{name}.npz',P=P,N=N,U=U,I=I,full=full,fn=fn,fu=fu,**pics);print(name,len(P),'points',len(I),'triangles')
def view(name,out,cfg=None,S=900):
    d=np.load(f'{TMP}/{name}.npz');P,N,U=d['full'],d['fn'],d['fu'];C=d['c'];rng=np.random.default_rng(1);I=d['I'];Q=d['P']
    T=Q[I];ar=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1);k=rng.choice(len(I),1200000,p=ar/ar.sum());r=rng.random((len(k),2));f=r.sum(1)>1;r[f]=1-r[f];w=np.c_[1-r.sum(1),r][:,:,None]
    P=(T[k]*w).sum(1);N=unit((d['N'][I[k]]*w).sum(1));uv=(U0:=d['U'])[I[k]];uv=(uv*w).sum(1)
    col=C[(uv[:,1]*C.shape[0]).astype(int)%C.shape[0],(uv[:,0]*C.shape[1]).astype(int)%C.shape[1]].astype(float)
    W=Image.new('RGB',(S*3,S),(70,75,82))
    J=json.load(open(cfg)) if cfg else None
    for v,(a,b,z,sa,sz,t) in enumerate([(0,1,2,1,1,'front x/y'),(2,1,0,1,1,'from its left z/y'),(0,2,1,1,1,'top x/z')]):
        x=((P[:,a]*sa+1.05)/2.1*S).astype(int).clip(0,S-1);y=((1.05-P[:,b])/2.1*S).astype(int).clip(0,S-1);o=np.argsort(P[:,z]*sz);im=np.full((S,S,3),(70,75,82),float);sh=(.35+.65*(N[:,z]*sz).clip(0,1))[:,None];im[y[o],x[o]]=(col*sh*1.5+12).clip(0,255)[o];M=Image.fromarray(im.astype(np.uint8));D=ImageDraw.Draw(M)
        for g in range(-10,11):
            q=(g/10+1.05)/2.1*S;c=(120,120,60) if g%5 else (230,230,90);D.line([(q,0),(q,S)],fill=c);D.line([(0,S-q),(S,S-q)],fill=c)
            if g%2==0:D.text((q+1,S-11),f'{g/10:.1f}',fill=(255,255,255));D.text((1,S-q),f'{g/10:.1f}',fill=(255,255,255))
        if J:
            at=lambda p:((p[a]+1.05)/2.1*S,(1.05-p[b])/2.1*S)
            for n,(par,*p) in J['joints'].items():
                e=J['tips'].get(n)
                if par:D.line([at(J['joints'][par][1:]),at(p)],fill=(255,60,60),width=2)
                if e:D.line([at(p),at(e)],fill=(80,200,255),width=2)
                X,Y=at(p);D.ellipse([X-3,Y-3,X+3,Y+3],fill=(60,255,90))
                if v==0 or len(sys.argv)>5:D.text((X+4,Y-5),n,fill=(255,255,255))
        D.text((6,4),t,fill=(255,255,255));W.paste(M,(S*v,0))
    W.save(out)
if __name__=='__main__':
    a=sys.argv
    if a[1]=='prep':prep(a[2],a[3],int(a[4]))
    elif a[1]=='view':view(a[2],a[3],a[4] if len(a)>4 else None)
    else:
        sys.path.insert(0,ROOT+'/tools');import beast_build;beast_build.build(a[2])
