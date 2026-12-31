"""Second pass over the finished creature models: bakes soft shadowing into every fold, darkens creases, dirties hands, feet and hems,
bruises joints and opens wounds. Reads and writes assets/models/<name>.bin; the untouched colours are kept in tools/_mon_src so it can be run again."""
import numpy as np,json,struct,os,sys,shutil,trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
here=os.path.dirname(os.path.abspath(__file__));D=here+'/../assets/models/';SRC=os.environ.get('MON_SRC',here+'/_mon_src')+'/'
def load(p):
    b=open(p,'rb').read();n=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+n]);V=h['nv'];o=4+n;P=np.frombuffer(b,'<f4',V*3,o).reshape(-1,3);o+=V*12;N=np.frombuffer(b,'i1',V*4,o).reshape(-1,4)[:,:3]/127.;o+=V*4;co=o;C=np.frombuffer(b,'u1',V*4,o).reshape(-1,4);o+=V*4;o+=V*8;M=np.frombuffer(b,'u1',V*4,o).reshape(-1,4);mo=o;o+=V*4;F=np.frombuffer(b,'<u2' if h['ix']==2 else '<u4',h['nf']*3,o).reshape(-1,3);return bytearray(b),h,P,N,C,co,M,mo,F
def ao(P,N,F,n=72,far=.55):
    m=trimesh.Trimesh(P,F,process=False);R=RayMeshIntersector(m);g=(1+5**.5)/2;occ=np.zeros(len(P));L=np.linalg.norm(N,axis=1,keepdims=True);N=N/np.maximum(L,1e-5);T=np.cross(N,np.where(np.abs(N[:,1:2])<.9,[[0,1,0]],[[1,0,0]]));T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9;B=np.cross(N,T);size=np.ptp(P,0).max();far=far*min(2,max(.5,size/1.8))
    for i in range(n):
        r=((i+.5)/n)**.5;a=2*np.pi*i/g;d=T*(r*np.cos(a))+B*(r*np.sin(a))+N*(1-r*r)**.5;loc,ray,_=R.intersects_location(P+N*.004*size/1.8,d,multiple_hits=False);t=np.linalg.norm(loc-P[ray],axis=1);occ[ray]+=np.clip(1-t/far,0,1)**.7
    return 1-occ/n
def noise(p,f,seed):
    rs=np.random.RandomState(seed);q=p*f;i=np.floor(q).astype(int);u=q-i;u=u*u*(3-2*u);r=0
    h=lambda a:(np.sin(a[:,0]*127.1+a[:,1]*311.7+a[:,2]*74.7+seed*13.7)*43758.5453)%1
    for x in(0,1):
        for y in(0,1):
            for z in(0,1):r=r+h(i+[x,y,z])*(u[:,0] if x else 1-u[:,0])*(u[:,1] if y else 1-u[:,1])*(u[:,2] if z else 1-u[:,2])
    return r
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
WOUND=dict(skinstealer=0,wretch=0,ghoul=.55,undying=.5,hound=0,needlelimb=.3,clump=.18,amalgam=.4,mushroommaw=.25,sinner=.3,beast5=.0,poolguard=.2)
GRIME=dict(skinstealer=.45,wretch=.6,ghoul=1.2,undying=1.1,hound=.5,needlelimb=.8,sinner=.9,faceling=.6,beast5=.5,poolguard=.7,ballerina=.6,mannequin=.9,partygoer=.8,king=.5,nutcracker=.7,tornadohead=.9,radiodemon=.5,goalbot=.7,jantler=.8,spikebear=.8,clump=.35,amalgam=.6)
CLEAN={'avatar','avatar_far','motion','smiler','jellyfish','door','window'}
def run(n):
    src=SRC+n+'.bin';os.makedirs(SRC,exist_ok=True)
    if not os.path.exists(src):shutil.copy(D+n+'.bin',src)
    b,h,P,N,C,co,M,mo,F=load(src);A=ao(P,N,F);c=(C[:,:3]/255.)**2.2;em=C[:,3]/255.;mx=M[:,0]/255.;H=P[:,1].max();skin='skin' in h['tex'];
    k=.32+.68*ss(.12,.95,A);dark=np.array([1.,.82,.74]) if skin else np.array([1,.95,.9])
    c=c*(k[:,None]**(1/np.array([1,.94,.9])) if skin else k[:,None])
    I={x[0]:np.array(x[2]) for x in h['bones']}
    def near(names,r):
        d=np.full(len(P),9.)
        for q in names:
            if q in I:d=np.minimum(d,np.linalg.norm(P-I[q],axis=1))
        return 1-ss(r*.35,r,d)
    f1=noise(P,7,3)*.6+noise(P,19,4)*.4;f2=noise(P,4,5)*.55+noise(P,11,6)*.3+noise(P,31,7)*.15;f3=noise(P,60,8);bare=1-mx if h['tex2'] in('cloth','fur') else np.ones(len(P))
    g=GRIME.get(n,0)
    if g:
        dirt=np.clip(near(['handL','handR','f3aL','f3aR'],.2)*.8+(1-ss(.0,.16*H,P[:,1]))*1.+.25*ss(.55,.75,f2),0,1)*ss(.25,.65,f1+.2)*g*.75;dirt=np.clip(dirt+(1-ss(.25,.6,A))*.35*g,0,.85);c=c*(1-dirt[:,None])+np.array([.035,.026,.018])*dirt[:,None]
    if skin:
        j=np.clip(near(['foreL','foreR','shinL','shinR','handL','handR','f2aL','f3aL','f4aL','f2aR','f3aR','f4aR'],.085)+.6*near(['neck'],.12),0,1)*bare;c=c*(1-j[:,None]*.2)+c*np.array([1.05,.72,.68])*j[:,None]*.2
        br=ss(.6,.78,noise(P,5,21)*.7+noise(P,15,22)*.3)*bare*.5;c=c*(1-br[:,None]*np.array([.42,.55,.25]))
        lv=ss(.42,.5,noise(P,3.2,41))*0
    w=WOUND.get(n,0);W2=np.zeros(len(P))
    if w:
        q=noise(P,6.5,31)*.62+noise(P,17,32)*.28+noise(P,45,33)*.1;t=.80-.24*w;o=ss(t-.05,t,q)*bare;core=ss(t+.012,t+.055,q)*bare;hd=near(['head'],.13);o*=1-.7*hd;core*=1-.7*hd
        c=c*(1-o[:,None])+np.array([.20,.018,.012])*(.6+.8*f3)[:,None]*o[:,None];c=c*(1-core[:,None])+np.array([.035,.003,.003])*core[:,None];W2=np.clip(o,0,1)
        run_=ss(.62,.8,noise(P*[1,.22,1],26,35))*ss(t-.16,t-.02,noise(P*[1,.55,1]+[0,.03,0],6.5,31)*.62+.19)*bare*.55;c=c*(1-run_[:,None])+np.array([.10,.008,.006])*run_[:,None]
    mm=np.array(M);mm[:,1]=(W2*255).astype('u1');b[mo:mo+mm.nbytes]=mm.tobytes();lum=em<.02;out=np.array(C);out[lum,:3]=(np.clip(c[lum],0,1)**(1/2.2)*255+.5).astype('u1');b[co:co+out.nbytes]=out.tobytes();open(D+n+'.bin','wb').write(b);print(n,'shade %.2f..%.2f'%(A.min(),A.max()),flush=True)
if __name__=='__main__':
    for f in sorted(os.listdir(D)):
        n=f[:-4]
        if f.endswith('.bin') and n not in CLEAN and (len(sys.argv)<2 or n in sys.argv[1:]):run(n)
