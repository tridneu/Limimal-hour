# Lighter bodies for the Motion mode, where up to ten creatures run about at once: the same creatures with a fraction of the triangles.
#   NODE_DEPS=<folder with meshoptimizer> python3 tools/m94_bodies.py
import json,struct,subprocess,tempfile,os,numpy as np
A='assets/models/'
for src,dst,n in(('hound','m94_hound',5200),('beast5','m94_beast',6000),('stalker','m94_stalker',9000)):
    b=open(A+src+'.bin','rb').read();L=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+L]);o=4+L;V=h['nv']
    def take(t,c,w):
        global o;a=np.frombuffer(b,t,c*w,o).reshape(c,w);o+=a.nbytes;return a
    P=take('<f4',V,3);parts=[('n','i1',4),('c','u1',4),('si','u1',4),('sw','u1',4),('mx','u1',4)];D={k:take(t,V,w) for k,t,w in parts};U=take('<f4',V,2) if h.get('uv') else None;ix='<u2' if h['ix']==2 else '<u4';I=np.frombuffer(b,ix,h['nf']*3,o).astype(np.uint32)
    d=tempfile.mkdtemp();P.tofile(d+'/p.f32');(D['n'][:,:3]/127).astype('<f4').tofile(d+'/n.f32');(U if U is not None else np.zeros((V,2),'<f4')).astype('<f4').tofile(d+'/u.f32');I.tofile(d+'/i.u32')
    print(subprocess.run(['node','tools/reduce.mjs',d,str(n)],capture_output=True,text=True).stdout.strip());J=np.fromfile(d+'/j.u32','<u4');k,J=np.unique(J,return_inverse=True);J=J.ravel()
    h['nv']=len(k);h['nf']=len(J)//3;h.pop('nl',None);h['ix']=2 if len(k)<65536 else 4;hd=json.dumps(h,separators=(',',':')).encode();hd+=b' '*(-(4+len(hd))%4)
    out=struct.pack('<I',len(hd))+hd+P[k].tobytes()+b''.join(D[q][k].tobytes() for q,_,_ in parts)+(U[k].tobytes() if U is not None else b'')+J.astype('<u2' if h['ix']==2 else '<u4').tobytes();open(A+dst+'.bin','wb').write(out);print(dst,len(out)//1024,'KB',h['nv'],h['nf'])
