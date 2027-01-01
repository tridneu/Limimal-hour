#!/usr/bin/env python3
"""Bones for creatures that only had a stick or two inside. Shape, colours and size stay exactly as they were.  python3 tools/beast_rerig.py <folder with the old .bin files>"""
import sys,struct,json,os,numpy as np
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));SRC=sys.argv[1]
def sm(a,b,v):
    t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def load(n):
    b=open(f'{SRC}/{n}.bin','rb').read();l=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+l]);o=4+l;V=h['nv'];P=np.frombuffer(b,np.float32,V*3,o).reshape(-1,3).astype(float);a=o+V*12+V*8;si=np.frombuffer(b,np.uint8,V*4,a).reshape(-1,4);sw=np.frombuffer(b,np.uint8,V*4,a+V*4).reshape(-1,4)/255;C=np.frombuffer(b,np.uint8,V*4,o+V*16).reshape(-1,4)
    return b,h,o,P,C,si,sw,a
def save(n,b,h,o,a,M,bones,ends,rig):
    M[M<.01]=0;M/=M.sum(1,keepdims=True);q=np.argsort(-M,1)[:,:4];w=np.take_along_axis(M,q,1);w/=w.sum(1,keepdims=True);w8=np.floor(w*255).astype(int);w8[:,0]+=255-w8.sum(1);h=dict(h,bones=bones,ends=ends);V=h['nv'];hb=json.dumps(h).encode();hb+=b' '*((4-len(hb)%4)%4)
    open(f'{ROOT}/assets/models/{n}.bin','wb').write(struct.pack('<I',len(hb))+hb+b[o:a]+q.astype(np.uint8).tobytes()+w8.astype(np.uint8).tobytes()+b[a+V*8:]);print(n,len(bones),'bones')
class Sk:
    def __init__(s,P,base=None,names=None):
        s.P=P;s.b=[];s.i={};s.e={};s.M=np.zeros((len(P),80))
        if base is not None:
            for k,x in enumerate(base[0]):s.i[x[0]]=k;s.b.append(x)
            for j in range(4):np.add.at(s.M,(np.arange(len(P)),base[1][:,j]),base[2][:,j])
    def add(s,n,par,p,end=None):
        s.i[n]=len(s.b);s.b.append([n,-1 if par is None else s.i[par],[float(x) for x in p]])
        if end is not None:s.e[n]=[float(x) for x in end]
    def put(s,n,w):
        w=np.clip(np.asarray(w,float),0,1)[:,None];o=np.zeros_like(s.M);o[:,s.i[n]]=1;s.M=s.M*(1-w)+o*w
# ---- Smiler: a trunk, six tendrils, and a grin that can widen and open
b,h,o,P,C,si,sw,a=load('smiler');x,y,z=P.T;K=Sk(P);K.add('body',None,(0,1.0,-.18));K.add('mid','body',(0,1.25,-.15));K.add('head','mid',(0,1.5,-.12),(0,1.95,-.12));K.M[:,0]=1;K.put('mid',sm(1.0,1.35,y));K.put('head',sm(1.36,1.56,y))
low=P[y<.5];T=[]
Q=low[np.argsort(low[:,1])]
for p in Q:
    if all(np.hypot(p[0]-t[0],p[2]-t[2])>.1 for t in T) and len(T)<7:
        near=low[np.hypot(low[:,0]-p[0],low[:,2]-p[2])<.06];T.append((near[:,0].mean(),p[1],near[:,2].mean()))
print('tendrils',np.round(T,2).tolist());top=lambda t:(t[0]*.62,.72,-.17+(t[2]+.17)*.62)
D=[]
for t in T:
    a0=np.array(top(t));a1=np.array(t);s_=np.clip(((P-a0)@(a1-a0))/((a1-a0)@(a1-a0)),0,1)[:,None];D.append(np.linalg.norm(P-(a0+s_*(a1-a0)),axis=1))
D=np.array(D);W=1/(D**4+1e-6);W/=W.sum(0)
for k,t in enumerate(T):
    A,B=np.array(top(t)),np.array(t)
    for j in range(3):K.add(f't{k}{j}','body' if j==0 else f't{k}{j-1}',A+(B-A)*[0,.36,.7][j],B if j==2 else None)
M=K.M*(1-sm(.86,.6,y))[:,None]
for k,t in enumerate(T):
    u=np.clip((top(t)[1]-y)/(top(t)[1]-t[1]),0,1);w=W[k]*sm(.86,.6,y);w1=sm(.22,.46,u);w2=sm(.56,.82,u);M[:,K.i[f't{k}0']]+=w*(1-w1);M[:,K.i[f't{k}1']]+=w*w1*(1-w2);M[:,K.i[f't{k}2']]+=w*w1*w2
K.M=M;teeth=(C[:,3]>60)&(y<1.72);eye=(C[:,3]>60)&(y>=1.72);cur=1.566+.1*(x/.2)**2
K.add('lipU','head',(0,1.6,.07),(0,1.6,.12));K.add('lipD','head',(0,1.54,.07),(0,1.5,.12));K.add('crL','head',(.13,1.61,.04),(.22,1.68,0));K.add('crR','head',(-.13,1.61,.04),(-.22,1.68,0));K.add('eyeL','head',(.1,1.78,.06),(.1,1.78,.1));K.add('eyeR','head',(-.1,1.78,.06),(-.1,1.78,.1))
for n,w in (('lipU',teeth&(y>cur)),('lipD',teeth&(y<=cur)),('eyeL',eye&(x>0)),('eyeR',eye&(x<0))):K.put(n,w)
for n,g in (('crL',1),('crR',-1)):K.put(n,teeth*sm(.06,.2,x*g)*.85)
save('smiler',b,h,o,a,K.M[:,:len(K.b)],K.b,K.e,'beast')
# ---- The Thing: jaw, lure, fins and the four long arms under its chin
b,h,o,P,C,si,sw,a=load('thing7');x,y,z=P.T;K=Sk(P,(h['bones'],si,sw));print([(q[0],np.round(q[2],2).tolist()) for q in h['bones']]);R='seg0'
K.add('head',R,(0,.05,.1),(0,0,2.2));K.put('head',sm(-.5,1.1,z));K.add('jaw','head',(0,-.45,.55),(0,-.8,2));K.put('jaw',sm(-.28,-.5,y+.12*(z-1.6))*sm(.5,1.35,z))
L=[(0,1.05,.95),(0,1.95,1.5),(0,2.12,2.6),(0,1.5,3.2)];on=(y>1.02)&(z>.9)
for j in range(4):K.add(f'lu{j}','head' if j==0 else f'lu{j-1}',L[j],(0,1.45,3.4) if j==3 else None)
for j in range(4):K.put(f'lu{j}',on*(sm(1.05,1.25,y) if j==0 else sm(L[j][2]-.12,L[j][2]+.12,z)))
X=[(-.75,-1.15),(-.28,-.4),(.28,.45),(.72,1.25)];arm=(y<-1.02)&(z>.2)&(z<1.8)
for k,(x0,x1) in enumerate(X):
    at=lambda t,zz,yy:(x0+(x1-x0)*t,yy,zz);J=[at(0,1.0,-1.02),at(.32,.72,-2.2),at(.8,1.32,-3.38)];E=at(1,.8,-4.42)
    for j in range(3):K.add(f'g{k}{j}','jaw' if j==0 else f'g{k}{j-1}',J[j],E if j==2 else None)
ax=np.array([x0+(x1-x0)*np.clip((-1.02-y)/3.4,0,1) for x0,x1 in X]);wh=np.argmin(abs(ax-x),0)
for k in range(4):
    for j,yy in enumerate((-1.05,-2.2,-3.38)):K.put(f'g{k}{j}',arm*(wh==k)*(sm(-1.02,-1.3,y) if j==0 else sm(yy+.12,yy-.12,y)))
for n,g in (('finL',1),('finR',-1)):
    K.add(n,'seg2' if 'seg2' in K.i else R,(1.35*g,-.15,-2.9),(3*g,-.55,-3.5));K.put(n,sm(1.42,1.9,x*g)*(z<-2)*(z>-4.6))
save('thing7',b,h,o,a,K.M[:,:len(K.b)],K.b,K.e,'beast')
# ---- Worm: the ring of teeth opens like a flower
b,h,o,P,C,si,sw,a=load('worm');x,y,z=P.T;K=Sk(P,(h['bones'],si,sw));print([(q[0],np.round(q[2],2).tolist()) for q in h['bones']]);cy=.55;N=6;ang=np.arctan2(y-cy,x)
W=np.array([np.clip(1-abs(np.angle(np.exp(1j*(ang-2*np.pi*k/N))))/(2*np.pi/N),0,1) for k in range(N)]);W/=W.sum(0);rad=np.hypot(x,y-cy);m=sm(.02,.22,z)*sm(.1,.3,rad);old=K.M.copy();K.M=old*(1-m)[:,None]
for k in range(N):
    c,s_=np.cos(2*np.pi*k/N),np.sin(2*np.pi*k/N);K.add(f'p{k}','seg0',(.44*c,cy+.44*s_,.08),(.36*c,cy+.36*s_,.36));K.M[:,K.i[f'p{k}']]+=m*W[k]
save('worm',b,h,o,a,K.M[:,:len(K.b)],K.b,K.e,'beast')
