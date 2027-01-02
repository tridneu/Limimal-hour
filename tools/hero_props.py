#!/usr/bin/env python3
"""Models that were made for this game, close to the way they came: sharp pictures (2048) and as many triangles as a headset can carry.
  python3 tools/hero_props.py name model.glb length-in-metres front(-x,+z) triangles [triangles from further away]
Needs NODE_DEPS=<folder with meshoptimizer>. Writes assets/props/<name>.hbin, <name>_hc / _hn / _hm .jpg or .png and the entry in index.js"""
import sys,struct,json,os,io,subprocess,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));OUT=ROOT+'/assets/props'
def glb(src):
    b=open(src,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bo=28+n
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
        return np.frombuffer(b,t,a['count']*c,bo+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
    def raw(i):
        im=j['images'][j['textures'][i]['source']];v=j['bufferViews'][im['bufferView']];return b[bo+v.get('byteOffset',0):][:v['byteLength']],'png' if 'png' in im.get('mimeType','') else 'jpg'
    p=j['meshes'][0]['primitives'][0];m=j['materials'][0];q=m['pbrMetallicRoughness']
    return acc(p['attributes']['POSITION']),acc(p['attributes']['NORMAL']),acc(p['attributes']['TEXCOORD_0']),acc(p['indices']).ravel().astype(np.uint32),dict(c=raw(q['baseColorTexture']['index']),n=raw(m['normalTexture']['index']),m=raw(q['metallicRoughnessTexture']['index']))
def one(name,src,long,front,tris,mid):
    P,N,U,I,pics=glb(src);P=P.astype(np.float64)
    if front=='-x':T=lambda v:np.c_[v[:,2],v[:,1],-v[:,0]];P,N=T(P),T(N)
    lo,hi=P.min(0),P.max(0);k=long/max(hi[0]-lo[0],hi[2]-lo[2]);P=(P-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])*k
    D='/tmp/hero/'+name;os.makedirs(D,exist_ok=True)
    for f,a,t in (('p.f32',P,np.float32),('n.f32',N,np.float32),('u.f32',U,np.float32),('i.u32',I,np.uint32)):np.ascontiguousarray(a).astype(t).tofile(f'{D}/{f}')
    r=subprocess.run(['node',ROOT+'/tools/hero_props.mjs',D,f'{OUT}/{name}.hbin',str(tris),str(mid)],check=True,capture_output=True,text=True).stdout.strip().split('\n');print('\n'.join(r[:-1]));H=json.loads(r[-1])
    for q,(b,e) in pics.items():
        for x in('jpg','png'):
            if os.path.exists(f'{OUT}/{name}_h{q}.{x}'):os.remove(f'{OUT}/{name}_h{q}.{x}')
        im=Image.open(io.BytesIO(b)).convert('RGB');R=min(im.size[0],1024 if q=='m' else 2048);im=im if im.size[0]==R else im.resize((R,R),Image.LANCZOS);im.save(f'{OUT}/{name}_h{q}.jpg',quality=92,subsampling=0 if q=='n' else 2,optimize=True);H[q]='jpg'
    f=OUT+'/index.js';s=open(f).read();a,e=s.index('{'),s.rindex('}');M=json.loads(s[a:e+1]);M[name]['h']=H;t=json.dumps(M,separators=(',',':'));open(f,'w').write(s[:a]+t+s[e+1:]);open(OUT+'/index.json','w').write(t);print(name,H,os.path.getsize(f'{OUT}/{name}.hbin')//1024,'KB')
if __name__=='__main__':a=sys.argv;one(a[1],a[2],float(a[3]),a[4],int(a[5]),int(a[6]) if len(a)>6 else 60000)
