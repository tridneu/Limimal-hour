"""Everything players can wear, as exact shapes, in the space of the player's head bone (x right of the picture, y up, z where they look).
python3 tools/wear.py [names]   HOOD: the player's hood as points, so that things sit on it   MH: a MakeHuman data folder (CC0), for the face"""
import sys,os
from wear_bake import *
import wear_bake as wb
from scipy.spatial import cKDTree
HOOD=os.environ.get('HOOD','/tmp/w/hood.json')
def _hood():
    J=json.load(open(HOOD));P=np.array(J['P'],np.float32).reshape(-1,3);W=np.array(J['W']);I=np.array(J['I']).reshape(-1,3);I=I[(W[I]>.05).any(1)];a,b,c=P[I[:,0]],P[I[:,1]],P[I[:,2]];n=np.cross(b-a,c-a);A=L(n);N=np.zeros_like(P)
    for k in range(3): np.add.at(N,I[:,k],n)
    N/=np.maximum(L(N),1e-9)[:,None];r=np.random.RandomState(1);f=r.choice(len(I),260000,p=A/A.sum());u=r.rand(len(f),2);m=u.sum(1)>1;u[m]=1-u[m];w=np.stack([1-u.sum(1),u[:,0],u[:,1]],1)[:,:,None].astype(np.float32);return cKDTree((P[I[f]]*w).sum(1)),(P[I[f]]*w).sum(1),(N[I[f]]*w).sum(1)
_h=None
def hood(P,k=6):
    """how far outside the hood a point is (roughly, and smooth)"""
    global _h
    if _h is None:_h=_hood()
    T,Q,N=_h;d,i=T.query(P,k=k,workers=-1);w=1/(d+.002);w/=w.sum(1,keepdims=True);q=((P[:,None]-Q[i])*N[i]).sum(-1);s=(q*w).sum(1);return np.where(d[:,0]<.02,s,np.where(s>0,d[:,0],-d[:,0])).astype(np.float32)
Z=np.zeros_like;X_,Y_,Z_=0,1,2
def wear(A,N,P,f=60,s=0): 
    """where paint rubs off: on the edges"""
    return np.clip(fbm(P,f,3,s)*1.6-.55+(A-.86)*1.2,0,1)
ITEMS={}
def item(**k):
    def d(f): ITEMS[f.__name__]=(f,k);return f
    return d
# ------------------------------------------------------------ common
@item()
def tongue():
    Lg=.215
    def prof(P):
        t=np.clip(-P[:,1]/Lg,0,1);w=.0235+.0065*ss(.1,.75,t);w=w*np.sqrt(np.clip(1-np.clip((t-.78)/.22,0,1)**2,0,1))+1e-4;h=.0078-.0026*t;h=h*np.sqrt(np.clip(1-np.clip((t-.88)/.12,0,1)**2,0,1))+2e-4;return t,w,h
    def f(P):
        t,w,h=prof(P);x,y,z=P.T;g=.0034*np.exp(-(x/.0034)**2)*ss(.02,.12,t)*ss(1,.9,t);z2=z-.0035*(1-(x/w)**2)*ss(0,.3,t);k=np.hypot(x/w,z2/h);d=(k-1)*np.minimum(h,.006)*1.0;d=np.where(z2>0,d+g*.9,d);return np.maximum(np.maximum(d,y-.004),-Lg-y)
    def det(P):
        a,b,c=cells(P*np.array([1,.85,1],np.float32),430);b2=ss(.45,.1,a)*.00042*ss(0,.002,P[:,2]);return b2+.0003*fbm(P,140,3)
    def col(P,N,A):
        t,w,h=prof(P);a,_,_=cells(P*np.array([1,.85,1],np.float32),430);b=ss(.5,.1,a);top=ss(-.2,.5,N[:,2]);c=mix(hx('#f0e6e6'),hx('#ffffff'),fbm(P,55));c=mix(c,hx('#cbb4b6'),ss(.006,0,np.abs(P[:,0]))*.55);c=mix(c,hx('#ffffff'),b*.35*top);c=mix(c,hx('#b89a9c'),(1-top)*.35);c=mix(c,hx('#9a7074'),ss(.25,0,t)*.7);return c,.24+.16*fbm(P,90)-.06*b,1.
    bake('tongue',f,col,1300,(-.04,-.225,-.02),(.04,.012,.024),.00085,512,detail=det,ao=.02,aok=.6)
@item()
def ear():
    Lg=.205
    def prof(P):
        t=np.clip(-P[:,1]/Lg,0,1);w=(.026+.03*ss(0,.55,t))*np.sqrt(np.clip(1-np.clip((t-.62)/.38,0,1)**2.2,0,1))+1e-4;h=.0085-.002*t;h=h*np.sqrt(np.clip(1-np.clip((t-.8)/.2,0,1)**2,0,1))+6e-4;return t,w,h
    def f(P):
        t,w,h=prof(P);x,y,z=P.T;z=z+.012*np.sin(t*2.2);q=x+.011*(z/w)**2*ss(.05,.6,t)*1.0-.006;k=np.hypot(z/w,q/h);d=(k-1)*np.minimum(h,.007);return np.maximum(smin(d,cap(P,(-.002,.006,0),(.002,-.03,0),.016,.01),.014),y-.02)
    def fur(P): 
        q=P.copy();q[:,1]*=.16;q[:,0]+=.1*q[:,2];return fbm(q,620,2)*.65+fbm(q,260,2,3)*.35
    def side(P):
        t,w,h=prof(P);z=P[:,2]+.012*np.sin(t*2.2);return ss(.0005,-.0025,P[:,0]+.011*(z/w)**2*ss(.05,.6,t)-.006)*ss(.97,.7,np.abs(z)/w)*ss(.1,.25,t)*ss(.97,.86,t)
    def mk(spot):
        def col(P,N,A):
            i=side(P);u=fur(P);c=mix(hx('#8d8a86'),hx('#ffffff'),u);
            if spot: m=ss(.5,.56,fbm(P*np.array([1,.8,1],np.float32),34,2,9));c=mix(mix(hx('#b8aa98'),hx('#fbf4e8'),u),mix(hx('#20140c'),hx('#5a3c24'),u),m)
            p=mix(hx('#b87a78'),hx('#f0c2b8'),fbm(P,46,3)*.6+.4*u);p=mix(p,hx('#9a5558'),ss(.52,.66,fbm(P*np.array([1,.3,1],np.float32),60,3,4))*.4);return mix(c,p,i),.86-.16*i,(0 if spot else 1)*(1-i)
        return col
    bake('ear',f,{'':mk(0),'_spot':mk(1)},1100,(-.03,-.215,-.075),(.03,.026,.075),.001,512,detail=lambda P:.0011*fur(P)*(1-.8*side(P)),ao=.025,aok=.6)
@item()
def eyeback():
    f=lambda P: cut(U(cyl(P,(0,0,.003),.0385,.003,2,.0012),cut(cyl(P,(0,0,.008),.0385,.0075,2,.0015),cyl(P,(0,0,.012),.0345,.012,2,.001)),cyl(P,(0,0,-.006),.012,.006,2,.002)),sph(P,(0,0,.9),.001))
    def col(P,N,A): r=np.hypot(P[:,0],P[:,1]);c=mix(hx('#f6f4ee'),hx('#e6e2d6'),fbm(P,70));c=mix(c,hx('#b9b2a0'),ss(.5,.8,fbm(P,160,3))*.35*ss(.033,.038,r));return c,.3+.15*fbm(P,120),0
    bake('eyeback',f,col,700,(-.042,-.042,-.014),(.042,.042,.018),.0008,256,ao=.012)
@item()
def plcup():
    pr=[(.079,0),(.082,.004),(.081,.012),(.075,.03),(.063,.048),(.045,.06),(.027,.066),(.0235,.072),(.0225,.098),(.0195,.102),(0,.102),(0,.058),(.03,.053),(.05,.042),(.064,.025),(.07,.01),(.0715,0)]
    f=lambda P: np.minimum(np.maximum(lathe(P,pr)-.0012,-P[:,1]-.003),tor(P,(0,.006,0),.0785,.0042))
    def col(P,N,A): s=ss(.5,.72,fbm(P,42,4,2));c=mix(hx('#8e1d14'),hx('#b52f20'),fbm(P,26));c=mix(c,hx('#4e120c'),ss(.3,.05,A)*.8);c=mix(c,hx('#caa79a'),s*.28);c=mix(c,hx('#3a1410'),ss(.63,.7,fbm(P,95,3,5))*.5);return c,.42+.3*s,0
    bake('plcup',f,col,1500,(-.09,-.008,-.09),(.09,.108,.09),.0013,512,detail=lambda P:.0005*fbm(P,120,3)+.0007*ss(.6,.75,fbm(P,38,3,8)),ao=.04)
@item()
def plstick():
    def f(P): r=.0118+.0006*np.sin(P[:,1]*21);return np.maximum(np.minimum(np.hypot(P[:,0],P[:,2])-r,9),P[:,1]-.345)*1. if 0 else smin(cap(P,(0,0,0),(0,.335,0),.0118),sph(P,(0,.338,0),.0145),.01)
    def grain(P): q=P.copy();q[:,1]*=.07;return fbm(q,330,3)
    def scr(P): a,b,_=cells(P*np.array([1,.25,1],np.float32),120,3);return ss(.06,.0,b-a)*ss(.5,.62,fbm(P,40,2,7))
    def col(P,N,A): g=grain(P);c=mix(hx('#7a4c26'),hx('#c8935a'),g);c=mix(c,hx('#e2bd8c'),scr(P)*.8);c=mix(c,hx('#4a2c16'),ss(.58,.75,fbm(P,30,3,4))*.55);return c,.52+.2*(1-g),0
    bake('plstick',f,col,500,(-.02,-.014,-.02),(.02,.358,.02),.001,512,detail=lambda P:.0005*grain(P)-.0008*scr(P),ao=.01)
@item()
def umband():
    # over the hood from ear to ear: the line is looked up once and smoothed
    an=np.linspace(-1.72,1.72,61);o=np.array((0,.16,-.045));rr=np.linspace(.05,.3,240);Rr=[]
    for a in an: q=(o+rr[:,None]*np.array([np.sin(a),np.cos(a),0])).astype(np.float32);d=hood(q);k=np.where(d<0)[0];Rr.append(rr[k[-1]] if len(k) else .15)
    Rr=np.convolve(np.pad(Rr,6,'edge'),np.ones(13)/13,'valid')+.004
    def arc(P): x,y,z=(P-o.astype(np.float32)).T;a=np.arctan2(x,y);r=np.hypot(x,y);R=np.interp(a,an,Rr);return smax(np.maximum(np.abs(r-R)-.0024,np.abs(z)-.0125),(np.abs(a)-1.66)*.15,.002)
    pr=[(0,0),(.03,0),(.031,.005),(.022,.011),(.0125,.02),(.0105,.045),(.0085,.047),(0,.047)]
    f=lambda P: U(arc(P),lathe(P,pr,(0,.16+Rr[30]-.001,-.045))-.001,*[cyl(P,(s*np.sin(1.62)*(Rr[2]+.001),.16+np.cos(1.62)*Rr[2],-.045),.019,.0045,0,.002) for s in (-1,1)])
    def col(P,N,A): m=ss(.313,.317,P[:,1]);c=mix(hx('#26262a'),hx('#3c3c42'),fbm(P,90));c=mix(c,hx('#8d8d90'),wear(A,N,P,80)*.5);return mix(c,hx('#b9b6ac'),m*.0),.55,0
    bake('umband',f,col,1300,(-.16,.085,-.1),(.16,.365,.01),.0015,256,detail=lambda P:.0003*fbm(P,260,2),ao=.02)
# ------------------------------------------------------------ rare
@item(me=1)
def toaster():
    c=np.array((0,.148,0),np.float32)
    def dents(P): return .0055*ss(.62,.78,noise(P,17,3))+.003*ss(.66,.8,noise(P,31,8))
    def f(P):
        q=P-c;b=box(P,c,(.128,.128,.172),.05)+dents(P);b=smax(b,np.abs(q[:,0])-.1215,.02)
        sl=U(*[box(P,(s*.041,.27,-.005),(.0165,.085,.118),.006) for s in (-1,1)]);b=cut(b,sl);rim=U(*[np.maximum(np.abs(box(P,(s*.041,.27,-.005),(.0195,.085,.121),.008))-.0022,np.abs(P[:,1]-.2755)-.003) for s in (-1,1)])
        base=box(P,(0,.022,0),(.131,.014,.176),.03);feet=U(*[cyl(P,(a*.095,.004,d*.135),.016,.008,1,.003) for a in (-1,1) for d in (-1,1)])
        lev=box(P,(.13,.165,.06),(.02,.058,.0055),.003);b=cut(b,lev);kn=U(*[np.minimum(cyl(P,(s*.056,.178,.172),.0235,.011,2,.004),box(P,(s*.056,.178,.185),(.0035,.019,.006),.002)) for s in (-1,1)]);tray=box(P,(0,.085,.18),(.072,.0105,.03),.005);b=cut(b,tray);lip=np.maximum(np.abs(box(P,(0,.085,.18),(.0755,.014,.03),.007))-.0022,np.abs(P[:,2]-.169)-.004)
        return U(b,rim,base,feet,kn,lip,tube(P,[(-.06,.05,-.165),(-.06,.045,-.19),(-.05,.02,-.2)],.0055))
    def part(P):
        q=P;kn=ss(.1695,.1705,P[:,2])*ss(.09,.1,P[:,1]-.02);bk=np.maximum(ss(.0375,.036,P[:,1]),np.maximum(ss(.1725,.1735,P[:,2])*ss(.14,.145,P[:,1]),ss(-.174,-.176,P[:,2])*ss(.07,.06,P[:,1])));ins=U(*[box(P,(s*.041,.27,-.005),(.0155,.084,.117),.006) for s in (-1,1)]);tr=box(P,(0,.085,.18),(.071,.0098,.03),.004);return bk,ss(.0012,-.0005,np.minimum(ins,tr))*ss(.272,.268,P[:,1])
    def crumbs(P): a,b,w=cells(P,150,2);return ss(.4,.26,a)*ss(.72,.8,w)*ss(.255,.262,P[:,1])*ss(.3,.28,P[:,1])
    def col(P,N,A):
        bk,ins=part(P);g=fbm(P,20,4);c=mix(hx('#b6babd'),hx('#d9dcde'),g);sc=ss(.045,0,np.abs(noise(P*np.array([1,7,1],np.float32),60,5)-.5))*ss(.55,.7,fbm(P,18,2,3));c=mix(c,hx('#8c8f90'),sc*.5);ru=ss(.6,.75,fbm(P,34,4,6)+.25*(.9-A));c=mix(c,hx('#7a4a26'),ru*.55);k=1-ru*.75;ro=.16+.22*g*.6+.3*sc+.4*ru
        b2=mix(hx('#141210'),hx('#2c2724'),fbm(P,60));b2=mix(b2,hx('#6a5c4c'),wear(A,N,P,70,2)*.35);c=mix(c,b2,bk);k=k*(1-bk);ro=ro*(1-bk)+bk*.34;c=mix(c,hx('#1c0d06'),ins);k=k*(1-ins);ro=ro*(1-ins)+.9*ins;cr=crumbs(P);c=mix(c,hx('#a9672c'),cr);return c,ro*(1-cr)+.9*cr,k*(1-cr)
    bake('toaster',f,col,3400,(-.16,-.008,-.215),(.16,.292,.205),.0019,1024,detail=lambda P:.0022*crumbs(P)+.0002*fbm(P,190,2),ao=.05,info=dict(me=.92))
@item()
def toast():
    def sh(P): x,y,z=P.T;b=np.maximum(np.abs(z)-.052,np.abs(y+.01)-.05);b=box(np.stack([x*0,y,z],1),(0,-.008,0),(1,.047,.05),.008);b=smin(b,np.hypot(z-.022,y-.034)-.03,.012);b=smin(b,np.hypot(z+.022,y-.034)-.03,.012);return b
    f=lambda P: smax(sh(P),np.abs(P[:,0])-.0082,.006)
    def col(P,N,A): e=ss(-.0045,-.0005,sh(P));p=fbm(P,70,4);c=mix(hx('#f3dcae'),hx('#d8a860'),p);c=mix(c,hx('#9a5a22'),ss(.5,.72,fbm(P,26,3,2))*.7);c=mix(c,hx('#7a4018'),e);a,_,_=cells(P,230);c=mix(c,hx('#b98a4c'),ss(.3,.1,a)*.45*(1-e));return c,.92,1.
    bake('toast',f,col,620,(-.014,-.066,-.064),(.014,.072,.064),.0011,256,detail=lambda P:-.0011*ss(.34,.08,cells(P,230)[0])+.0006*fbm(P,130,3),ao=.012,aok=.5)
@item()
def tlever():
    f=lambda P: smin(box(P,(.012,0,0),(.013,.0095,.016),.005),box(P,(-.006,0,0),(.014,.004,.004),.001),.003)
    bake('tlever',f,lambda P,N,A:(mix(hx('#171411'),hx('#332c26'),fbm(P,110)),.35,0),200,(-.025,-.014,-.02),(.03,.014,.02),.0008,128,ao=.008)
PL='#e9b522'
def rubber(P,N,A,c): 
    g=fbm(P,24,4);q=mix(hx(c)*.86,hx(c)*1.08,g);q=mix(q,hx(c)*np.array([.5,.42,.3]),ss(.6,.2,A)*.6);return mix(q,hx('#7a6a48'),ss(.62,.78,fbm(P,60,4,3))*.3)
@item()
def chbody():
    o=(0,.338,-.045)
    def f(P):
        q=P-np.array(o,np.float32);q=q.copy();q[:,1]+=.55*(q[:,0]**2)/.11*.9;b=ell(q,(0,0,0),(.108,.046,.058));b=smin(b,ell(q,(-.095,.006,0),(.034,.026,.03)),.03);b=smin(b,ell(q,(.098,.002,0),(.032,.022,.026)),.035)
        for s in (-1,1): b=smin(b,ell(rot(q,0,0,-.25,(.01,0,0)),(.012,-.008,s*.056),(.05,.022,.011)),.008)
        for i in range(3): b=smin(b,cap(q,(-.105,.014,(i-1)*.006),(-.15,.05-.006*abs(i-1),(i-1)*.02),.011,.005),.01)
        return b
    bump=lambda P: ss(.42,.12,cells(P,105,1)[0])
    def col(P,N,A): c=rubber(P,N,A,PL);c=mix(c,hx('#f4cf58'),bump(P)*.35);m=ss(.0016,.0,np.abs(P[:,2]-o[2]))*ss(.0,-.3,N[:,1])*0;return c,.38+.2*fbm(P,80),0
    bake('chbody',f,col,2000,(-.18,.24,-.13),(.16,.42,.04),.0016,512,detail=lambda P:.0011*bump(P)+.0003*fbm(P,150,2),ao=.035)
@item()
def chneck():
    def f(P):
        b=cap(P,(0,.01,0),(0,-.1,0),.019,.0145);h=(0,-.122,.006);b=smin(b,ell(P,h,(.0235,.027,.027)),.014);b=smin(b,smin(cap(P,(0,-.126,.026),(0,-.136,.058),.0095,.003),cap(P,(0,-.14,.024),(0,-.152,.046),.0075,.0028),.003),.004)
        for i in range(4): b=smin(b,ell(P,(0,-.147+.0155*i-.004*(i==0),-.012-.006*np.sin(i)),(.0052,.0095,.0105)),.004)
        b=smin(b,ell(P,(0,-.088,.026),(.005,.007,.012)),.004)
        for s in (-1,1): b=smin(b,ell(P,(s*.0205,-.118,.014),(.0055,.0085,.0085)),.002)
        return b
    f0=f
    def g(P): return f0(P)
    def col(P,N,A):
        c=rubber(P,N,A,PL);y,z=P[:,1],P[:,2];bk=np.minimum(cap(P,(0,-.126,.026),(0,-.136,.058),.0098,.0033),cap(P,(0,-.14,.024),(0,-.152,.046),.0078,.0031));co=np.minimum(U(*[ell(P,(0,-.147+.0155*i-.004*(i==0),-.012-.006*np.sin(i)),(.0055,.01,.011)) for i in range(4)]),ell(P,(0,-.088,.026),(.0055,.0075,.0125)))
        c=mix(c,hx('#d8641a'),ss(.0006,-.0002,bk));c=mix(c,hx('#b3201a'),ss(.0006,-.0002,co)*ss(.0012,.0022,bk));e=np.minimum(*[L(P-np.array((s*.0235,-.1175,.0165),np.float32)) for s in (-1,1)]);w=np.minimum(*[ell(P,(s*.0205,-.118,.014),(.0061,.0089,.0089)) for s in (-1,1)]);c=mix(c,hx('#f8f6ee'),ss(.0004,-.0002,w));c=mix(c,hx('#0b0a08'),ss(.0052,.0046,e));return c,.34,0
    bake('chneck',g,col,1100,(-.035,-.18,-.04),(.035,.032,.07),.0009,512,detail=lambda P:.0007*ss(.42,.12,cells(P,125,1)[0])*ss(-.095,-.08,P[:,1]),ao=.016)
@item()
def chleg():
    def f(P):
        b=cap(P,(0,.008,0),(0,-.05,0),.0135,.0085);b=smin(b,cap(P,(0,-.05,0),(0,-.1,0),.0068,.0066),.006)
        for a in (-.55,0,.55): b=smin(b,cap(P,(0,-.1,0),(np.sin(a)*.042,-.112,np.cos(a)*.042),.0068,.0042),.006)
        return smin(b,cap(P,(0,-.1,0),(0,-.108,-.022),.006,.0038),.005)
    def col(P,N,A): m=ss(-.046,-.053,P[:,1]+.004*(fbm(P,200)-.5));c=mix(rubber(P,N,A,PL),rubber(P,N,A,'#d8701c'),m);return c,.4,0
    bake('chleg',f,col,520,(-.045,-.13,-.04),(.045,.026,.06),.0009,256,detail=lambda P:.0005*np.sin(P[:,1]*620)*ss(-.054,-.06,P[:,1]),ao=.014)
SH=[(.236,.055),(.232,.075),(.131,.352),(.13,.37)]
@item()
def shade():
    def rad(y): return np.interp(y,[p[1] for p in SH],[p[0] for p in SH])
    def f(P):
        x,y,z=P.T;a=np.arctan2(x,z);r=np.hypot(x,z+.0)+.0016*np.cos(a*56);d=np.abs(r-rad(y))*.93-.0019;d=np.maximum(d,np.maximum(.055-y,y-.37));tr=U(tor(P,(0,.06,0),.2355,.0055),tor(P,(0,.082,0),.2305,.0028),tor(P,(0,.366,0),.1305,.0048),tor(P,(0,.35,0),.133,.0025));sp=U(*[cap(P,(0,.352,0),(np.sin(t)*.131,.362,np.cos(t)*.131),.0022) for t in (0,2.094,4.189)]);return U(d,tr,sp,cyl(P,(0,.354,0),.013,.005,1,.002),cap(P,(0,.35,0),(0,.385,0),.004),sph(P,(0,.39,0),.0085))
    def col(P,N,A):
        x,y,z=P.T;a=np.arctan2(x,z);r=np.hypot(x,z);tr=U(tor(P,(0,.06,0),.2355,.006),tor(P,(0,.082,0),.2305,.0032),tor(P,(0,.366,0),.1305,.0052),tor(P,(0,.35,0),.133,.003));w=fbm(np.stack([np.sin(a)*.2,y*.3,np.cos(a)*.2],1),90,3);c=mix(hx('#cdb78a'),hx('#ecdcb4'),w);fl=ss(.35,.28,cells(np.stack([a*.16,y,y*0],1),17,4)[0]);c=mix(c,hx('#a8774e'),fl*.35);st=ss(.5,.75,fbm(P,9,4,5));c=mix(c,hx('#8a6434'),st*.55);c=mix(c,hx('#7c3a24'),ss(.0006,-.0004,tr));m=ss(.1,.08,r)*ss(.34,.345,y);c=mix(c,hx('#b08c40'),m);return c,.85,0
    bake('shade',f,col,3000,(-.25,.04,-.25),(.25,.402,.25),.0021,1024,detail=lambda P:.0005*fbm(P*np.array([1,.3,1],np.float32),300,2),ao=.03,aok=.5)
@item()
def tassel():
    f=lambda P: U(cap(P,(0,.002,0),(0,-.008,0),.0016),sph(P,(0,-.011,0),.0048),cap(P,(0,-.013,0),(0,-.044,0),.0038,.0062))
    def col(P,N,A): a=np.arctan2(P[:,0],P[:,2]);s=.5+.5*np.sin(a*9+noise(P,200)*3);return mix(hx('#5a2616'),hx('#b4623c'),s*.7+.3*noise(P,300)),.8,0
    bake('tassel',f,col,90,(-.009,-.052,-.009),(.009,.005,.009),.0007,64,detail=lambda P:.0009*np.sin(np.arctan2(P[:,0],P[:,2])*9)*ss(-.012,-.016,P[:,1]),ao=.006)
if __name__=='__main__':
    sys.modules['wear']=sys.modules['__main__']
    import wear2
    for n in sys.argv[1:] or list(ITEMS):
        if n in ITEMS: ITEMS[n][0]()
        else: print('no such thing',n)
