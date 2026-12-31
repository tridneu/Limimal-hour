"""Turns CMU motion capture (mocap.cs.cmu.edu, free for all uses) into small seamless clips. CMU points at a cmu-mocap BVH checkout."""
import numpy as np, os, json, struct
CMU=os.environ.get('CMU','/tmp/ext/cmu/data');OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/models/motion.bin');U=.056444
MAP=dict(hips='Hips',thighL='LeftUpLeg',shinL='LeftLeg',footL='LeftFoot',thighR='RightUpLeg',shinR='RightLeg',footR='RightFoot',spine='Spine',chest='Spine1',neck='Neck',head='Head',clavL='LeftShoulder',armL='LeftArm',foreL='LeftForeArm',handL='LeftHand',clavR='RightShoulder',armR='RightArm',foreR='RightForeArm',handR='RightHand')
CH=dict(hips='LowerBack',thighL='LeftLeg',shinL='LeftFoot',footL='LeftToeBase',thighR='RightLeg',shinR='RightFoot',footR='RightToeBase',spine='Spine1',chest='Neck',neck='Neck1',head=None,clavL='LeftArm',armL='LeftForeArm',foreL='LeftHand',handL='LeftHandIndex1',clavR='RightArm',armR='RightForeArm',foreR='RightHand',handR='RightHandIndex1')
def parse(p):
    L=open(p).read().split('\n');J=[];st=[];i=0;off={};par={};chn={};cur=None;tot=0
    while 'MOTION' not in L[i]:
        t=L[i].split()
        if t and t[0] in('ROOT','JOINT'): cur=t[1];J.append(cur);par[cur]=st[-1] if st else None
        elif t and t[0]=='End': cur=None
        elif t and t[0]=='{': st.append(cur or 'END')
        elif t and t[0]=='}': st.pop()
        elif t and t[0]=='OFFSET' and cur: off[cur]=np.array([float(x) for x in t[1:4]])
        elif t and t[0]=='CHANNELS': chn[cur]=(tot,t[2:]);tot+=int(t[1])
        i+=1
    D=np.array([[float(x) for x in l.split()] for l in L[i+3:] if l.strip()]);D=D[1:] # first frame is the T-pose
    G={};P={}
    for j in J:
        s,c=chn[j];R=np.tile(np.eye(3),(len(D),1,1));T=np.tile(off[j],(len(D),1))
        for k,n in enumerate(c):
            v=D[:,s+k]
            if 'position' in n: T[:,'XYZ'.index(n[0])]=v
            else:
                a=np.radians(v);C,S=np.cos(a),np.sin(a);m=np.zeros((len(D),3,3));x='XYZ'.index(n[0]);y,z=(x+1)%3,(x+2)%3;m[:,x,x]=1;m[:,y,y]=C;m[:,z,z]=C;m[:,y,z]=-S;m[:,z,y]=S;R=R@m
        if par[j] is None: G[j]=R;P[j]=T
        else: G[j]=G[par[j]]@R;P[j]=P[par[j]]+np.einsum('nij,j->ni',G[par[j]],off[j])
    return G,P,off
def q_of(R):
    q=np.zeros((len(R),4));t=R[:,0,0]+R[:,1,1]+R[:,2,2]
    q[:,3]=np.sqrt(np.maximum(0,1+t))/2;q[:,0]=np.copysign(np.sqrt(np.maximum(0,1+R[:,0,0]-R[:,1,1]-R[:,2,2]))/2,R[:,2,1]-R[:,1,2]);q[:,1]=np.copysign(np.sqrt(np.maximum(0,1-R[:,0,0]+R[:,1,1]-R[:,2,2]))/2,R[:,0,2]-R[:,2,0]);q[:,2]=np.copysign(np.sqrt(np.maximum(0,1-R[:,0,0]-R[:,1,1]+R[:,2,2]))/2,R[:,1,0]-R[:,0,1])
    for i in range(1,len(q)):
        if q[i]@q[i-1]<0:q[i]*=-1
    return q/np.linalg.norm(q,axis=1,keepdims=True)
def ry(a): c,s=np.cos(a),np.sin(a);z=np.zeros_like(a);o=z+1;return np.stack([np.stack([c,z,s],-1),np.stack([z,o,z],-1),np.stack([-s,z,c],-1)],-2)
def clip(name,f,mode='loop',lo=1.6,hi=4.5,t0=0,t1=1e9,still=False):
    G,P,off=parse(f'{CMU}/{int(f[:-3].split("_")[0]):03d}/{f}.bvh' if len(f.split('_')[0])<3 else f'{CMU}/{f[:3]}/{f}.bvh')
    st=4;G={k:G[v][::st] for k,v in MAP.items()};pos=P['Hips'][::st]*U;feet=np.minimum(P['LeftToeBase'][::st,1],P['RightToeBase'][::st,1])*U;hz=P['RightHand'][::st]*U;leg=(np.linalg.norm(off['LeftLeg'])+np.linalg.norm(off['LeftFoot']))*U;fps=30;n=len(pos);a0=int(t0*fps);b0=min(n-1,int(t1*fps));fl=np.percentile(feet,4)
    fw=G['hips'][:,:,2];yaw=np.unwrap(np.arctan2(fw[:,0],fw[:,2]));K=['hips','thighL','shinL','thighR','shinR','chest','armL','armR','foreL','foreR'];loc=np.stack([(ry(-yaw)@G[k]) for k in K],1).reshape(n,-1)
    if mode=='loop':
        best=(1e9,0,0);v=np.gradient(loc,axis=0)
        for a in range(a0,b0-int(lo*fps),2):
            for b in range(a+int(lo*fps),min(b0,a+int(hi*fps)),1):
                d=pos[b]-pos[a];go=np.hypot(d[0],d[2]);c=np.linalg.norm(loc[a]-loc[b])+2.5*np.linalg.norm(v[a]-v[b])+1.6*abs(yaw[b]-yaw[a])+ (0 if still else 30*max(0,.38-go/((b-a)/fps)))
                if not still:
                    dirn=np.arctan2(d[0],d[2]);c+=.5*abs(np.angle(np.exp(1j*(dirn-yaw[a:b].mean()))))
                c-=.06*(b-a)/fps
                if c<best[0]:best=(c,a,b)
        c,a,b=best
    else: # strike: centre on the fastest hand thrust
        s=np.linalg.norm(np.gradient(hz-pos,axis=0),axis=1);s[:a0]=0;s[b0:]=0;s[:20]=0;s[-26:]=0;m=int(s.argmax());a,b=m-16,m+24;c=0
    m=b-a;d=pos[b]-pos[a];T=m/fps;t=np.arange(m)/m;spd=np.hypot(d[0],d[2])/T
    base=np.arctan2(d[0],d[2]) if (mode=='loop' and not still and spd>.2) else yaw[a:b].mean();dy=(yaw[b]-yaw[a]) if mode=='loop' else 0
    R=ry(-(base+dy*(t-.5)));Q={k:R@G[k][a:b] for k in MAP}
    p=pos[a:b]-pos[a]-d*t[:,None];p=np.einsum('nij,nj->ni',ry(np.full(m,-base)),p);p-=p.mean(0);h=(pos[a:b,1]-fl)
    q=np.stack([q_of(Q[k]) for k in MAP],1);hp=np.stack([p[:,0],h,p[:,2]],1)/leg
    if mode=='loop':
        w=min(8,m//4)
        qe=np.stack([q_of(np.concatenate([Q[k][-1:],(ry(np.array([-(base+dy*.5)]))@G[k][b:b+1])])) for k in MAP],1)[1]
        for i in range(w):
            u=(i+1)/(w+1)*.5
            for (x,y) in((m-w+i,0),): # ease the tail into the head
                r=(i+1)/(w+1);r=r*r*(3-2*r);z=q[y].copy();s=np.sign((q[x]*z).sum(-1,keepdims=True));qq=q[x]*(1-r)+z*s*r;q[x]=qq/np.linalg.norm(qq,axis=-1,keepdims=True);hp[x]=hp[x]*(1-r)+hp[0]*r
    print(f'{name:10s} {f} cost {c:.2f} {T:.2f}s speed {spd:.2f} hip {hp[:,1].mean():.2f}');rest={k:(off[CH[k]]/np.linalg.norm(off[CH[k]])).round(4).tolist() if CH[k] and np.linalg.norm(off[CH[k]])>0 else [0,1,0] for k in MAP}
    return dict(n=name,f=m,s=round(float(spd/leg),4),loop=int(mode=='loop')),np.concatenate([(q*32767).round().astype('<i2').tobytes() and (q*32767).round().astype('<i2').reshape(m,-1),(hp*8192).round().astype('<i2')],1),rest
C=[('idle','111_28','loop',4,7,1,15,True),('wait','77_02','loop',3,6,.5,8,True),('walk','02_01'),('stroll','120_19','loop',1.2,3),('stiff','132_40','loop',1,3),('zombie','104_41','loop',1.2,4),('shamble','104_42','loop',1.2,4),('zombie2','120_22','loop',1.2,4),('stumble','104_13','loop',1.2,4),('drag','91_25','loop',1.2,4),('limp','91_16','loop',1,3),('drunk','91_09','loop',1.4,5),('scared','91_32','loop',1.2,4),('creep','77_30','loop',1.2,5),('stalk','77_34','loop',1.2,5),('sneak','120_10','loop',1.2,4),('ape','120_02','loop',1,4),('gorilla','80_49','loop',1,4),('bear','79_46','loop',1,4,0,10,True),('crawl','111_03','loop',1.2,5),('run','09_01','loop',.55,.9),('search','77_05','loop',2.5,4,0,4.2,True),('strike','02_05','hit'),('grab','56_07','hit'),('spin','05_06','loop',1.2,3,0,99,True),('haul','81_08','loop',1.2,4)]
if __name__=='__main__':
    meta=[];blob=b'';rest=None
    for c in C:
        m,d,r=clip(*c);m['o']=len(blob);blob+=d.astype('<i2').tobytes();meta.append(m);rest=rest or r
    h=json.dumps(dict(joints=list(MAP),rest=rest,fps=30,clips=meta)).encode();h+=b' '*((-len(h)-4)%4);open(OUT,'wb').write(struct.pack('<I',len(h))+h+blob);print(len(blob)//1024,'KB')
