"""Wheat and fir branches for level 10: every stalk, husk and needle is a small shape with a height of its own, so that light, shadow in the gaps and the
fine ribs come from that and nothing has an outline. python3 tools/cards.py [wheat|fir]"""
import numpy as np,os,sys
from PIL import Image
from scipy import ndimage as nd
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','tex');S=1024;K=3;W=S*K;R=np.random.default_rng(21)
Z=np.full((W,W),-1e3,np.float32);C=np.zeros((W,W,3),np.float32);X=np.zeros((W,W),np.float32)
NO=sum(nd.zoom(R.random((W//d+2,W//d+2)),d,order=1)[:W,:W]*a for d,a in((96,.5),(24,.3),(6,.2))).astype(np.float32)
def put(x0,x1,y0,y1,f):
    x0,y0=max(0,int(x0)),max(0,int(y0));x1,y1=min(W,int(x1)+1),min(W,int(y1)+1)
    if x1<=x0 or y1<=y0:return
    yy,xx=np.mgrid[y0:y1,x0:x1].astype(np.float32);m,z,c=f(xx+.5,yy+.5);s=(slice(y0,y1),slice(x0,x1));m&=z>Z[s];Z[s][m]=z[m];C[s][m]=c[m];X[s][m]=1
def strip(P,hw,c0,c1,zb,ribs=5,flat=.5,tone=1.,ragged=0):
    """a leaf or a stalk along the points P, hw: half width at each of them"""
    n=len(P);ph=R.random()*6
    for i in range(n-1):
        a,b=P[i],P[i+1];d=b-a;l=np.hypot(*d)+1e-6;e=d/l;w=max(hw[i],hw[i+1])+2
        def f(x,y):
            t=np.clip(((x-a[0])*e[0]+(y-a[1])*e[1])/l,0,1);dx=x-a[0]-d[0]*t;dy=y-a[1]-d[1]*t;u=(dx*e[1]-dy*e[0]);h=np.maximum(hw[i]+(hw[i+1]-hw[i])*t,.35);q=u/h;T=(i+t)/(n-1)
            m=np.hypot(dx,dy)<=h;z=zb+np.sqrt(np.clip(1-q*q,0,1))*h*flat;v=1+.07*np.sin(q*ribs*3.1+ph)-.16*np.exp(-(q/.1)**2)*(ribs>3)
            g=NO[np.clip(y.astype(int),0,W-1),np.clip(x.astype(int),0,W-1)];k=(.78+.44*g)*v*tone;c=(np.array(c0)[None,None]*(1-T[...,None])+np.array(c1)[None,None]*T[...,None])*k[...,None]
            s=np.clip((g-.62)*6,0,1)*.45*(T*.6+.4);c=c*(1-s[...,None])+np.array((104,70,38))*s[...,None]*.9;return m,z,c
        put(min(a[0],b[0])-w,max(a[0],b[0])+w,min(a[1],b[1])-w,max(a[1],b[1])+w,f)
def husk(x,y,a,r1,r2,zb,col):
    """one husk: pointed at the tip, ribbed, with a keel, paler and thinner at its rims"""
    ca,sa=np.cos(a),np.sin(a);ph=R.random()*6;bend=R.uniform(-.12,.12)
    def f(px,py):
        u=((px-x)*ca+(py-y)*sa)/r1;v=(-(px-x)*sa+(py-y)*ca)/r2+bend*u*u;w=np.sqrt(np.clip(1-u*u,0,1))*(1-.28*u)*np.where(u>.55,np.clip(1-(u-.55)*.9,0,1),1);w=np.maximum(w,1e-3);q=v/w;m=(np.abs(u)<1)&(np.abs(q)<1)
        z=zb+np.sqrt(np.clip(1-q*q,0,1))*w*r2*.75+u*r1*.16+.018*r2*np.sin(q*13+ph);g=NO[np.clip(py.astype(int),0,W-1),np.clip(px.astype(int),0,W-1)]
        k=(.84+.3*g)*(1+.05*np.sin(q*13+ph)+.10*np.exp(-((q-.1)/.09)**2))*(.8+.24*np.clip((u+1)/1.1,0,1));c=np.array(col)[None,None]*k[...,None];e=np.clip((np.abs(q)-.72)/.28,0,1)[...,None]*.35;c=c*(1-e)+np.array((222,200,150))*e
        t=np.clip((u-.62)/.38,0,1)[...,None]*.5;c=c*(1-t)+np.array((132,92,48))*t;return m,z,c
    r=max(r1,r2)*1.25;put(x-r,x+r,y-r,y+r,f)
def line(x0,h,lean,curl,n=30):
    t=np.linspace(0,1,n);return np.stack([x0+lean*t*W*.5+curl*t*t*W*.5,W*1.01-h*W*t*(1-.12*abs(curl)*t)],1),t
def wheat():
    for k in range(13):
        P,t=line(W*R.uniform(.16,.84),R.uniform(.28,.6),R.uniform(-.42,.42),R.uniform(-.75,.75));w=R.uniform(.0055,.0098)*W;strip(P,w*(1-t**2.4)*(.7+.3*np.minimum(1,t*4))+.4,(112,88,48),(200,164,98) if R.random()<.7 else (172,158,98),R.uniform(0,30),6,.35,R.uniform(.85,1.05))
    for k in range(11):
        P,t=line(W*(.17+.066*k+R.uniform(-.02,.02)),R.uniform(.60,.80),R.uniform(-.1,.1),R.uniform(-.15,.15));zb=R.uniform(40,160);strip(P,np.full(len(t),W*.0031)*(1-.25*t),(112,88,44),(190,158,94),zb,2,.9)
        for j in (9,18): # the joints of the stalk
            if R.random()<.8: husk(P[j][0],P[j][1],np.arctan2(*(P[j+1]-P[j])[::-1]),W*.0052,W*.0041,zb+4,(128,92,48))
        a=np.arctan2(*(P[-1]-P[-5])[::-1]);L=W*R.uniform(.155,.19);N=12;nod=R.uniform(-.5,.5);hue=np.array((1,R.uniform(.95,1.02),R.uniform(.85,1.05)))*R.uniform(.88,1.06);x,y=P[-4];zz=zb+20
        for i in range(N):
            t=i/(N-1);q=a+nod*t*t*.6;x+=np.cos(q)*L/N;y+=np.sin(q)*L/N;r=W*.0135*(1-.42*t**2)*(.8+.2*min(1,i/2));side=1 if i%2 else -1
            for s,o in((-side,0),(side,4))+(((0,7),) if i%2 or i>N-3 else ()):
                gx=x-np.sin(q)*s*W*.0078*(1-.3*t);gy=y+np.cos(q)*s*W*.0078*(1-.3*t);col=np.array((206,170,104))*hue*R.uniform(.86,1.1);an=q+s*R.uniform(.30,.46)+(0 if s else R.uniform(-.1,.1));z0=zz-i*1.3*K+o*K
                if (i+s)%2==0 or i>N-4: # a bristle, each its own way, down to nothing
                    v=an*.55+q*.45+R.uniform(-.1,.1);l=W*R.uniform(.08,.145);bx=R.uniform(-.16,.16);u=np.linspace(0,1,12);B=np.stack([gx+np.cos(v+bx*u)*(r+l*u),gy+np.sin(v+bx*u)*(r+l*u)],1);strip(B,W*.00105*(1-u*.72),(196,160,98),(226,200,142),z0-6*K,1,1)
                husk(gx,gy,an,r*1.55,r*(.66 if s else .6),z0,col)
def fir():
    def twig(P,w,zb,nl,c,every=1.):
        """a twig with needles to both sides, denser and shorter towards the tip"""
        n=len(P);strip(P,np.linspace(w,w*.35,n),(70,50,34),(96,80,46),zb,1,.8);L=np.cumsum(np.r_[0,np.hypot(*np.diff(P,axis=0).T)])
        for d in np.arange(0,L[-1],W*.0036*every):
            t=d/L[-1];x=np.interp(d,L,P[:,0]);y=np.interp(d,L,P[:,1]);k=min(n-2,int(t*(n-1)));a=np.arctan2(*(P[k+1]-P[k])[::-1])
            for s in(-1,1,0):
                if s==0 and R.random()<.6:continue
                v=a+(s*(.95-.45*t) if s else R.uniform(-.5,.5))+R.normal(0,.13);l=nl*(1-.45*t**2)*R.uniform(.75,1.15);g=R.uniform(.7,1.2)*(.82+.4*t);col=np.array(c)*g
                strip(np.stack([x+np.cos(v)*l*np.array((0,.6,1)),y+np.sin(v)*l*np.array((0,.6,1))+l*.10*np.array((0,.3,1))],1),W*np.array((.0011,.0010,.0004)),col*.72,col*1.15,zb+K*(2 if s else 5)+R.uniform(0,3),1,1)
    def way(x,y,a,l,droop,n=14):
        u=np.linspace(0,1,n);return np.stack([x+np.cos(a)*l*u,y+np.sin(a)*l*u+droop*l*u*u],1)
    M=way(W*.5,W*1.0,-np.pi/2,W*.93,0,24);M[:,0]+=np.sin(np.linspace(0,2.4,24))*W*.012;strip(M,np.linspace(W*.0062,W*.0016,24),(66,48,34),(92,74,44),60,2,.9);N=12
    for i in range(N):
        t=(i+.5)/N;k=t*23;x=np.interp(k,np.arange(24),M[:,0]);y=np.interp(k,np.arange(24),M[:,1]);l=W*(.43*np.sin(np.pi*min(1,.28+t*.72))**.9*(1-.25*t)+.03)
        for s in(-1,1):
            a=-np.pi/2+s*(1.12-.42*t+R.uniform(-.08,.08));ll=l*R.uniform(.72,1.16);P=way(x,y+R.uniform(-1,1)*W*.008,a,ll,.10);zb=R.uniform(0,40);dark=R.uniform(.82,1.1);c=np.array((54,82,44))*dark;twig(P,W*.0022,zb,W*.020,c)
            m=int(2+4*ll/(W*.4))
            for j in range(m):
                u=(j+1)/(m+1.2);p=P[int(u*13)]
                for q in(-1,1):twig(way(p[0],p[1],a+q*R.uniform(.55,.8),ll*.24*(1-.6*u)*R.uniform(.8,1.1),.12,8),W*.0014,zb+R.uniform(-12,14),W*.017,c*R.uniform(.9,1.12),1.15)
    twig(M[19:],W*.0018,70,W*.02,(70,98,52))
for name,draw in(('wheat',wheat),('fir',fir)):
    if len(sys.argv)>1 and name not in sys.argv[1:]:continue
    R=np.random.default_rng({'wheat':21,'fir':4}[name]);Z[:]=-1e3;C[:]=0;X[:]=0;draw()
    A=X.copy();z=np.where(A>0,Z,np.nan);bg=Z.copy();bg[A==0]=-60
    # what lies behind something else, or in the gap between two husks, gets less light
    ao=np.ones_like(Z)
    for s,k in((5,.55),(16,.5),(44,.35)):
        b=nd.gaussian_filter(np.where(A>0,bg,0),s)/(nd.gaussian_filter(A,s)+1e-3);ao*=1-k*np.clip((b-bg)/(s*1.6),0,1)*(A>0)
    yy=np.linspace(0,1,W)[:,None];C*=(ao*(1.08-.36*np.clip((yy-.45)/.55,0,1)**1.4 if name=='wheat' else 1.+0*yy))[...,None]
    n=nd.gaussian_filter(A,60)+1e-4;bl=np.stack([nd.gaussian_filter(C[...,i]*A,60)/n for i in range(3)],-1);C=C*A[...,None]+bl*(1-A[...,None])
    c=Image.fromarray(np.dstack([np.clip(C,0,255),A*255]).astype('uint8'),'RGBA').resize((S,S),Image.LANCZOS);aa=np.asarray(c).copy();aa[...,3]=np.clip(aa[...,3].astype(float)*(1.35 if name=='wheat' else 1.05),0,255);Image.fromarray(aa,'RGBA').save(f'{OUT}/lf_{name}_c.webp',quality=92,method=6)
    H=nd.gaussian_filter(np.where(A>0,bg,np.nan_to_num(nd.gaussian_filter(np.where(A>0,bg,0),12)/(nd.gaussian_filter(A,12)+1e-3))),1.6);gx=(np.roll(H,1,1)-np.roll(H,-1,1))/2;gx=np.asarray(Image.fromarray(np.clip(gx,-3,3).astype(np.float32)).resize((S,S),Image.BOX));N=np.dstack([np.clip(.5+gx*.3,0,1),np.full_like(gx,.5),np.full_like(gx,.72)]);Image.fromarray((N*255).astype('uint8')).save(f'{OUT}/lf_{name}_n.webp',quality=88,method=6)
