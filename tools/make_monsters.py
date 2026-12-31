import sys, numpy as np, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from sculpt import *
from human import *
R=np.random.default_rng(5); REG={}
def reg(f): REG[f.__name__]=f; return f
L=lambda a,b,t:V(*a)*(1-t)+V(*b)*t
def humanoid(s,H=1.9,g=.5,sh=.2,arm=1.,leg=1.,hunch=0.,head=1.,neck=1.,claw=0.,hand=1.,cloth=None,cc=None,ribs=True,foot=True,bulk=1.,face=None,belly=0.,handless=False):
    """g = gauntness 0..1. Landmarks are proportional to H; hunch pushes the head forward and down."""
    u=H/1.9; hipy=.98*u*leg; b=bulk; t=1-.45*g
    P=V(0,hipy,0);SP=V(0,hipy+.2*u,-.01*u+hunch*.02);CH=V(0,hipy+.42*u-.05*hunch,.03*u+hunch*.13);NK=V(0,hipy+(.6-.1*hunch)*u,(.0+.27*hunch)*u);HD=NK+V(0,.11*u*neck*(1-.6*hunch),(.03+.13*hunch*neck)*u)
    s.bone('hips',None,P);s.bone('spine','hips',SP);s.bone('chest','spine',CH);s.bone('neck','chest',NK);s.bone('head','neck',HD)
    s.k=.035*u; cl=dict(m=1,c=cc) if cloth else {}
    s.on('hips');s.ell(P+V(0,.03*u,0),(.15*u*b*(1-.15*g),.11*u,.1*u*b*t),**cl)
    if g>.4 and not cloth:
        for q in(-1,1): s.cap(P+V(q*.05*u,.03*u,.06*u*t),P+V(q*.135*u,.1*u,.03*u),.018*u)
    s.on('spine');s.ell(L(P,CH,.52),((.125-.045*g)*u*b+belly*.05,.17*u,(.088-.03*g)*u*b+belly*.09),k=.05*u,**cl)
    s.on('chest');s.ell(CH,(.165*u*b*(sh/.2),.2*u,(.118-.012*g)*u*b),rot=(.45*hunch,0,0),k=.05*u,**cl)
    for q in(-1,1):
        s.cap(NK+V(q*.02*u,-.06*u,.03*u),CH+V(q*sh*u*.92,.15*u,.01*u),.022*u,.026*u,k=.03*u,**cl) # clavicle/trap
        s.ell(CH+V(q*.075*u,.06*u,.085*u*b),(.075*u,.055*u,.03*u*(1.2-g)),k=.04*u,**cl)
        s.ell(CH+V(q*.09*u,.05*u,-.085*u),(.06*u,.095*u,.025*u),k=.025*u,**cl) # shoulder blade
    if ribs and g>.35 and not cloth:
        for i in range(7):
            y=.1-i*.043;w=(1-.05*(i-2)**2/3)
            for q in(-1,1):
                pts=[CH+rotm(.45*hunch,0,0)@V(np.sin(a)*q*.158*w*(sh/.2)*b,y-.045*np.sin(a/2)*1.2,np.cos(a)*.118*w)*u for a in np.linspace(.12,2.5,9)]
                s.path(pts,.0085*u*(g+.4),k=.016*u)
    if g>.3 and not cloth:
        for i in range(12): s.on('chest' if i>5 else 'spine').ell(L(P+V(0,.05*u,-.07*u*t),NK+V(0,.0,-.045*u),i/11)+V(0,0,-.012*u-np.sin(i/11*3.14)*.025*u*(1+hunch)),(.013*u,.013*u,.02*u),k=.018*u)
    s.on('neck');s.cap(NK-V(0,.05*u,0),HD+V(0,.02*u,0),(.055-.012*g)*u,.045*u,k=.04*u)
    for q in(-1,1): s.cap(NK+V(q*.02*u,-.04*u,.05*u),HD+V(q*.05*u,.03*u,.0),.011*u,k=.02*u)
    for q,S in((1,'L'),(-1,'R')):
        A=CH+V(q*(sh+.015)*u,.13*u,0);E=A+V(q*.09*u*arm,-.3*u*arm,-.01*u+.05*hunch);W=E+V(q*.045*u*arm,-.275*u*arm,.05*u+.06*hunch)
        s.bone('arm'+S,'chest',A);s.bone('fore'+S,'arm'+S,E);s.bone('hand'+S,'fore'+S,W)
        s.on('arm'+S);s.cap(CH+V(q*sh*.45*u,.13*u,0),A,.05*u*b,.05*u*b*(1.05-.25*g),k=.06*u,**cl);s.ell(A,(.053*u*b*(1.1-.3*g),.056*u,.055*u*b*(1.1-.3*g)),k=.05*u,**cl);s.cap(A,E,.046*u*b*t+.004,.034*u*b*t+.004,**cl);s.ell(L(A,E,.45)+V(0,0,.014*u),(.034*u*t,.09*u*arm,.034*u*t),k=.03*u,**cl)
        s.on('fore'+S);s.ell(E,.032*u*(1-.2*g),k=.02*u,**(cl if cloth=='long' else {}));s.cap(E,W,.036*u*b*t+.003,.022*u,**(cl if cloth=='long' else {}));s.ell(L(E,W,.25),(.036*u*t,.085*u*arm,.04*u*t),k=.03*u,**(cl if cloth=='long' else {}))
        if not handless:
            s.on('hand'+S);hs=u*hand;d=(W-E);d/=np.linalg.norm(d);Pm=W+d*.055*hs;s.ell(Pm,(.022*hs,.05*hs,.038*hs),rot=(-.2,0,q*.12),k=.02*u);s.cap(W-d*.02,Pm,.02*u,.024*hs,k=.02*u)
            for i in range(4):
                o=Pm+d*.038*hs+V(0,0,(.03-.02*i)*hs);l=[.075,.085,.08,.062][i]*hs*(1+claw*1.1);m1=o+d*l*.55+V(-q*.012*hs,0,(.012-.008*i)*hs);e=m1+d*l*.5+V(-q*.03*hs,0,0)
                s.cap(o,m1,.0105*hs,.009*hs,k=.012*u);s.ell(m1,.0105*hs,k=.008*u);s.cap(m1,e,.0088*hs,.006*hs,k=.008*u)
                if claw: s.cone(e-V(0,.002,0),e+(d+V(-q*.35,0,0))*.055*claw*hs,.0062*hs,c='#1b1512')
            o=Pm-d*.01*hs+V(0,0,.036*hs);m1=o+d*.03*hs+V(-q*.012*hs,0,.028*hs);e=m1+d*.035*hs*(1+claw*.6)+V(-q*.012*hs,0,.008*hs);s.cap(o,m1,.013*hs,.0105*hs,k=.014*u);s.cap(m1,e,.0098*hs,.007*hs,k=.008*u)
            if claw: s.cone(e,e+(d+V(-q*.3,0,.2))*.05*claw*hs,.007*hs,c='#1b1512')
        T=P+V(q*.085*u,-.03*u,0);K=T+V(q*.012*u,-.44*u*leg,.025*u);An=V(K[0]+q*.005*u,.075*u,-.025*u)
        s.bone('thigh'+S,'hips',T);s.bone('shin'+S,'thigh'+S,K);s.bone('foot'+S,'shin'+S,An)
        s.on('thigh'+S);s.cap(T,K,.078*u*b*(1-.42*g),.045*u*b*(1-.25*g),k=.04*u,**cl);s.ell(L(T,K,.35)+V(0,0,.02*u),(.055*u*t*b,.14*u,.05*u*t*b),k=.04*u,**cl)
        s.on('shin'+S);s.ell(K+V(0,0,.012*u),.04*u*(1-.15*g),k=.025*u,**cl);s.cap(K,An,.04*u*b*(1-.3*g),.026*u,**cl);s.ell(L(K,An,.28)+V(0,0,-.022*u),(.034*u*t*b,.1*u,.038*u*t*b),k=.03*u,**cl)
        if foot:
            s.on('foot'+S);c=dict(m=1,c='#15110f') if cloth else {};s.cap(An,V(An[0],.03*u,-.035*u),.027*u,.028*u,k=.02*u,**c);s.cap(V(An[0],.032*u,-.035*u),V(An[0]+q*.012*u,.022*u,.12*u),.03*u,.026*u,k=.02*u,**c)
            if not cloth:
                for i in range(5): s.cap(V(An[0]+q*(-.015+i*.013)*u,.018*u,.115*u),V(An[0]+q*(-.018+i*.017)*u,.012*u,(.165-.007*i)*u),.0105*u,.008*u,k=.008*u)
    return dict(u=u,P=P,SP=SP,CH=CH,NK=NK,HD=HD,HC=HD+V(0,.1*u*head,.035*u*head),hr=u*head)
def skull(s,B,cr=(.078,.098,.095),jaw=1.,sock=1.,nose=1.,gaunt=.5,c=None,jd=0.):
    """Anatomical head; returns anchor points for eyes, teeth and so on."""
    s.on('head');r=B['hr'];o=B['HC'];f=lambda x,y,z:o+V(x,y,z)*r
    s.ell(f(0,.025,-.015),V(*cr)*r,k=.03*r,c=c);s.ell(f(0,-.02,.03),(.058*r,.075*r,.062*r),k=.03*r,c=c)
    for q in(-1,1):
        s.cap(f(q*.028,.032,.083),f(q*.066,.025,.052),.0125*r,.011*r,k=.018*r,c=c);s.cap(f(q*.036,-.022,.079),f(q*.07,-.01,.026),.0125*r,.011*r,k=.016*r,c=c)
        s.ell(f(q*.034,.007,.094),(.021*r*sock,.0165*r*sock,.024*r),op=1,k=.012*r,c='#180c0a')
        s.ell(f(q*.06,-.045,.045),(.018*r*gaunt*1.4,.03*r,.022*r),op=1,k=.03*r,c=None)
    if nose: s.cap(f(0,.02,.094),f(0,-.02,.108*nose),.0085*r,.0125*r,k=.014*r,c=c);[s.ell(f(q*.008,-.029,.108),.0045*r,op=1,k=.004*r,c='#180c0a') for q in(-1,1)]
    s.bone('jaw','head',f(0,-.035,.0));s.on('jaw')
    s.cap(f(0,-.088-jd,.068),f(.052,-.045-jd*.3,.005),.019*r*jaw,.014*r,k=.02*r,c=c);s.cap(f(0,-.088-jd,.068),f(-.052,-.045-jd*.3,.005),.019*r*jaw,.014*r,k=.02*r,c=c);s.ell(f(0,-.09-jd,.07),(.024*r,.016*r,.018*r),k=.015*r,c=c)
    s.on('head');return f
def teeth(s,f,r,y0=-.052,y1=-.072,w=.032,z=.088,n=8,ln=.014,c='#cdbb8c',sharp=1,curve=.022):
    for i in range(n):
        a=(i/(n-1)-.5)*2;x=a*w;zz=z-curve*a*a
        s.on('head').cone(f(x,y0,zz),f(x,y0-ln*(.8+.5*R.random()),zz+.004),.0052*r,c=c,n=5,r2=0 if sharp else .0042*r);s.on('jaw').cone(f(x,y1,zz-.003),f(x,y1+ln*(.7+.5*R.random()),zz),.0048*r,c=c,n=5,r2=0 if sharp else .004*r)
def eyes(s,f,r,c='#ffffff',e=0.,x=.034,y=.007,z=.079,rad=.013,pupil='#050505'):
    s.on('head')
    for q in(-1,1):
        s.ball(f(q*x,y,z),rad*r,c,e,7)
        if pupil: s.ball(f(q*x*.98,y,z+rad*.72),(rad*.4*r,rad*.4*r,rad*.4*r),pupil,0,5)
def mouth(s,f,w=.036,h=.014,y=-.062,z=.1,d=.04,k=.008): s.on('head').ell(f(0,y,z),(w*f.r,h*f.r,d*f.r),op=1,k=k,c='#1a0404')
class Fr:
    def __init__(s,fn,r): s.fn=fn;s.r=r
    def __call__(s,*a): return s.fn(*a)

HEAD=lambda Y,W,N,u:Y[:,1]>N['neck'][1]+.05*u
NOHEAD=lambda Y,W,N,u:Y[:,1]<N['neck'][1]+.045*u
def rings(js,w=.004,dark=.25):
    def g(c,Y,N,u,W,nr):
        for a,b in js:
            for S in 'LR':
                p=N[a+S];d=N[b+S]-p if (b+S) in N else np.array([0,1.,0]);d=d/np.linalg.norm(d);t=np.abs((Y-p)@d);m=(t<w*u)*(np.linalg.norm(Y-p,axis=1)<.11*u);c=c*(1-(1-dark)*m[:,None])
        return c
    return g
def wounds(sd,k=.35):
    def g(c,Y,N,u,W,nr): q=n3(Y,8/u,sd);m=np.clip((q-k)*7,0,1)[:,None];e=np.clip(1-np.abs(q-k)*16,0,1)[:,None];return c*(1-m)+hexc('#4a0d0b')*m*(1+.6*n3(Y,60/u,sd+1)[:,None])*(1-e*.4)+0
    return g
def graft(s,kw,keep,M,o,sc,hb,jb,mat=0):
    """Borrow part of a human body (a face, a hand) for something that is not one."""
    t=Sculpt('tmp','skin','cloth');B=mh(t,**kw);org=B['HD'];R_=np.asarray(M);ni=[b[0] for b in t.bones]
    for X,f,bi,bw,c,mt,em in t.skins:
        k=keep(X,B);f=f[k[f].all(1)]
        if not len(f): continue
        v=np.unique(f);im=np.zeros(len(X),int);im[v]=np.arange(len(v));j=np.array([(ni[q]=='jaw') for q in range(len(ni))]);wj=(bw*j[bi]).sum(1)[v];n=len(v);s.skin((X[v]-org)*sc@R_.T+o,im[f],np.tile([s.bi(hb),s.bi(jb),0,0],(n,1)),np.stack([1-wj,wj,wj*0,wj*0],1),np.asarray(c)[v],mat)
    for P,f,c,b,e,m in t.hard:
        if keep(P,B).all(): s.hard.append(((P-org)*sc@R_.T+o,f,c,s.bi(hb),e,mat))
@reg
def skinstealer():
    s=Sculpt('skinstealer','skin','cloth',tris=5000,rig='biped',gait='creep',chase='scared',idle='wait');B=mh(s,base('male','old','min','min',k=1.3)+[('head/head-scale-vert-incr',.6),('cheek/l-cheek-volume-decr',1),('cheek/r-cheek-volume-decr',1)],2.3,dict(arm=1.15,fore=1.3,f=1.55,neck=1.35),dict(neck=.85),tone='#c9a596',pale=.25,vein=.7,hollow=1,teeth_s=1.7,claw=1,warpfn=jaw_drop(.034),seed=4,wear=.3,iris=None,eye='#e8e4d4',eye_e=.08,paint=lambda c,Y,N,u,W,nr:seams(c,Y,u));N=B['N'];u=B['u']
    for S,q in(('L',1),('R',-1)): # borrowed skin that no longer fits
        for i in range(9): t=i/9;p=N['fore'+S]*(1-t)+N['hand'+S]*t;s.on('fore'+S).ell(p-V(0,.018+.02*np.sin(t*3.14),.008),(.016,.02+.012*np.sin(t*3.14),.03),k=.03,c='#b9988a')
        for i in range(8): t=i/8;p=N['arm'+S]*(1-t)+N['fore'+S]*t;s.on('arm'+S).ell(p-V(0,.02+.026*np.sin(t*3.14),.01),(.017,.022+.016*np.sin(t*3.14),.034),k=.03,c='#b9988a')
    return s
def seams(c,Y,u):
    for sd,f in((3,6),(8,5)): q=np.abs(n3(Y,f/u,sd));m=np.exp(-(q/.016)**2);st=(np.sin(Y[:,1]*420/u+Y[:,0]*300/u)>.2)*np.exp(-(q/.05)**2);k=np.clip(m*.6+st*.35,0,1)[:,None];c=c*(1-k)+hexc('#5a3a34')*k
    z=(n3(Y,4/u,12)>.12)[:,None];return c*np.where(z,[.93,.89,.87],[1,1,1])
@reg
def faceling():
    s=Sculpt('faceling','skin','cloth',rig='biped',gait='stroll',chase='stiff',idle='idle');B=mh(s,base('male','young','average','average'),1.82,blank=1,shirt='#aeb6bd',pants='#2f3238',shoes='#17120f',hair=('#2a1d14',.05,900,.8),tone='#d3b3a2',seed=3,loose=.013);N=B['N'];c=N['chest'];z=B['X'][np.abs(B['X'][:,0])<.02,2].max();s.on('chest');s.path([V(0,N['neck'][1]-.01,.085),c+V(0,.05,.155),c+V(0,-.12,.15),c+V(.005,-.22,.135)],.013,.02,k=.006,c='#5b1c1f',m=1);return s
@reg
def duller():
    s=Sculpt('duller','tar','tar',rig='biped',behaviour='wall',tris=5000,gait='shamble',chase='zombie',idle='wait');B=mh(s,base('male','young','min','min',k=1.35),2.5,dict(arm=1.4,fore=1.65,f=1.8,neck=1.2),blank=1,tone='#3a3840',blotch=.2,dirt=0,hollow=1.2,nail='#111113',claw=1,seed=6);N=B['N']
    for i in range(14): a=R.random()*6.28;y=N['hips'][1]+R.random()*.75;b='chest' if y>N['chest'][1] else 'spine';p=V(np.sin(a)*.1,y,np.cos(a)*.07+.02);s.on(b).cap(p,p-V(0,.1+R.random()*.18,0),.013,.003,k=.03,c='#2b2a30')
    return s
@reg
def wretch():
    s=Sculpt('wretch','skin','cloth',rig='biped',gait='limp',chase='scared',idle='wait');B=mh(s,base('female','old','min','min',k=1.35),1.72,dict(fore=1.15,f=1.35,neck=1.2),tone='#b3a894',pale=.55,vein=1,hollow=1.3,teeth_s=1.35,warpfn=jaw_drop(.03),hair=('#1b1512',.42,170,1.3),iris=None,eye='#dfe3d6',eye_e=.03,dirt=.8,claw=.6,seed=9,pants='#3b3226',wear=1,loose=.018);return s
@reg
def partygoer():
    s=Sculpt('partygoer','skin','cloth',rig='biped',tris=9000,gait='sneak',chase='run',idle='wait');H=lambda Y,W,N,u:NOHEAD(Y,W,N,u)&(W[:,[mb.BN.index('handL'),mb.BN.index('handR')]].sum(1)<.4)&(W[:,[i for i,q in enumerate(mb.BN) if q[0]=='f' and q[1].isdigit()]].sum(1)<.2)
    B=mh(s,base('male','young','average','average'),2.2,dict(arm=1.12,fore=1.2),dict(),tone='#d9a92a',blotch=.35,dirt=.5,only=H,blank=1,eyes_on=False,seed=11,vein=.3);N=B['N'];r=1.42;o=N['head']+V(0,.1,.03);s.k=.02;s.on('neck').cap(N['neck'],N['head'],.075,.065,k=.03,c='#d9a92a');s.on('head').ell(o,V(.088,.11,.094)*r,c='#dcae2e');s.ell(o+V(0,-.05,.02)*r,V(.07,.062,.072)*r,c='#dcae2e')
    for q in(-1,1): s.ell(o+V(q*.034,.03,.092)*r,V(.012,.026,.02)*r,op=1,k=.006,c='#050303');s.ball(o+V(q*.034,.03,.076)*r,.007*r,'#ff3a20',.5,6)
    pts=[o+V(np.sin(a)*.066,-.012-.052*np.cos(a*.9),.1-.05*abs(np.sin(a))**2)*r for a in np.linspace(-1.3,1.3,15)];s.path(pts,.0088*r,op=1,k=.005,c='#180303')
    for i in range(1,14): p=pts[i];s.cone(p+V(0,.008,-.006)*r,p+V(0,-.003,.004)*r,.0042*r,'#e6d9b0',5);s.cone(p+V(.002,-.009,-.006)*r,p+V(.002,.001,.004)*r,.0038*r,'#d8c894',5)
    for q,S in((1,'L'),(-1,'R')):
        s.on('hand'+S);W=N['hand'+S];d=W-N['fore'+S];d/=np.linalg.norm(d);a_=np.cross(d,V(0,0,1));a_/=np.linalg.norm(a_);b_=np.cross(d,a_);s.cap(W-d*.05,W+d*.1,.032,.066,k=.03,c='#cf9d25');s.ell(W+d*.145,(.045,.045,.045),op=1,k=.01,c='#4a0709')
        for l,(rr,n_) in enumerate(((.053,16),(.036,12))):
            for i in range(n_): a=i/n_*6.28;t=a_*np.cos(a)+b_*np.sin(a);p=W+d*(.135-.03*l)+t*rr;s.cone(p,p+d*.024-t*.02,.0065,'#efe3c0',5)
    s.on('head');s.cone(o+V(0,.09,-.01)*r,o+V(.03,.28,-.03)*r,.06*r,'#c21f3a',22);s.ball(o+V(.03,.285,-.03)*r,.02*r,'#f6e36b',.1,8);W=N['handL'];s.bone('balloon','handL',W);s.on('balloon');s.cone(W,W+V(.03,1.05,.02),.0025,'#dddddd',4,r2=.0025);s.ball(W+V(.03,1.25,.02),(.16,.2,.16),'#b5121f',.05,16);return s
@reg
def mannequin():
    s=Sculpt('mannequin','plastic','cloth',rig='biped',still=1,gait='stiff',chase='stiff',idle='wait');mh(s,base('male','young','average','average'),1.84,tone='#ded2c2',blotch=0,dirt=.12,eyes_on=False,blank=.35,lips='#cbbcaa',nail='#ded2c2',seed=5,paint=rings((('arm','fore'),('fore','hand'),('hand','f3a'),('thigh','shin'),('shin','foot'))));return s
@reg
def statue():
    s=Sculpt('statue','rock','rock',tris=16000,rig='biped',still=1,gait='stroll',chase='stiff',idle='wait');B=mh(s,base('female','young','average','average'),2.05,tone='#c2beb2',blotch=.25,dirt=.7,lips='#b0aca0',nail='#c2beb2',eye='#b5b1a6',iris=None,seed=7,hollow=.4,tcol='#bbb7ab',loose=.016,tights=lambda X,W,N,u:(X[:,1]>N['hips'][1]-.04*u)&(X[:,1]<N['chest'][1]+.2*u)&(W[:,[mb.BN.index(q+S) for q in('fore','hand') for S in 'LR']].sum(1)<.3));P=B['P'];N=B['N'];u=B['u'];s.k=.03;C_='#bbb7ab'
    for i in range(30): a=i/30*6.28;q=.014*np.sin(a*9);s.on('hips').cap(P+V(np.sin(a)*(.15+q),.1,np.cos(a)*(.12+q)),V(np.sin(a)*(.3+q*3),.04,np.cos(a)*(.27+q*3)),.018,.03,k=.03,c=C_)
    for i in range(18): t=i/17;s.on('chest').cap(N['clavL']*(1-t)+N['spine']*t+V(.05,0,.12),N['clavR']*(1-t)+N['spine']*t+V(-.05,-.05,.13),.016,.016,k=.02,c=C_)
    e=B['ec']
    for i in range(26): a=i/26*4.4+.95;s.on('head').cap(e+V(np.sin(a)*.08,.07,np.cos(a)*.07-.07),e+V(np.sin(a)*.1,-.13-.03*np.sin(i*3),np.cos(a)*.08-.1),.015,.011,k=.01,c=C_)
    for q in(-1,1):
        w0=N['chest']+V(q*.07,.1,-.11);el=w0+V(q*.42,.42,-.16);tp=el+V(q*.34,.05,-.1);s.on('chest').path([w0,el,tp],.05,.02,k=.03,c=C_)
        for l in range(3):
            for i in range(15):
                t=i/14;r_=w0*(1-t*2)+el*t*2 if t<.5 else el*(2-2*t)+tp*(t*2-1);L_=(.95-.27*l)*(.55+.45*np.sin(t*2.2+.4));leaf(s,r_+V(0,0,.012*l),r_+V(q*(.12+.4*t)*L_,-L_*(1-.35*t),-.03),.1,(0,0,1),'#c4c0b3' if l%2 else '#a9a599')
    return s.wrinkle(.003,60,8)
@reg
def silhouette():
    s=Sculpt('silhouette','tar','tar',rig='biped',dark=1,gait='stroll',chase='scared',idle='wait');B=mh(s,base('male','young','min','min',k=1.2),2.7,dict(arm=1.2,fore=1.3,f=1.6,thigh=1.1,shin=1.15,neck=1.3),dict(),blank=1,tone='#0b0b0d',blotch=0,dirt=0,nail='#060607',seed=8);e=B['ec'];[s.on('head').ball(e+V(q*.032,-.0,.045),V(.0085,.0085,.006)*1.4,'#ffffff',1,7) for q in(-1,1)];return s
@reg
def ghoul():
    s=Sculpt('ghoul','skin','cloth',rig='biped',gait='ape',chase='run',idle='wait');B=mh(s,base('male','old','max','min',k=1.15)+[('head/head-invertedtriangular',.6),('ears/l-ear-scale-vert-incr',1),('ears/r-ear-scale-vert-incr',1)],1.9,dict(arm=1.1,fore=1.22,f=1.35),tone='#8b9782',pale=.3,vein=.8,hollow=1.25,teeth_s=1.9,teeth_c='#b8a470',warpfn=jaw_drop(.026),claw=1.2,eye='#ffd94a',iris='#7a1a08',eye_e=.6,pants='#2e2a24',wear=1,loose=.016,dirt=.7,seed=12,lips='#4a2a26');return s
@reg
def undying():
    s=Sculpt('undying','skin','cloth',rig='biped',gait='zombie',chase='shamble',idle='wait');B=mh(s,base('male','young','average','min',k=1.1),1.8,tone='#a8a184',pale=.35,vein=.9,hollow=1.1,shirt='#5d584c',pants='#2b2f3a',shoes='#151210',hair=('#1d1712',.06,260,1),eye='#cfdadb',iris='#93a5a8',eye_e=.08,dirt=1,wear=1.2,seed=14,warpfn=jaw_drop(.012),teeth_c='#b09a62',lips='#3d1d1a',paint=wounds(21,.3));return s
@reg
def beast5():
    s=Sculpt('beast5','skin','cloth',tint='#6f4a58',tris=17000,rig='biped',gait='walk',chase='walk',idle='idle');B=mh(s,base('male','young','min','max',k=.55),2.7,dict(arm=1.08,f=1.15),tone='#7a5262',shirt='#141318',pants='#0f0e12',shoes='#070607',only=NOHEAD,eyes_on=False,loose=.026,seed=15,wear=.04,vein=.6);N=B['N'];o=N['head']+V(0,.12,.05);r=1.5;s.on('neck').cap(N['neck'],N['head'],.1,.09,k=.04);s.on('head');s.ell(o+V(0,.05,-.03)*r,V(.09,.115,.115)*r);s.ell(o+V(0,.13,-.08)*r,V(.07,.1,.1)*r,k=.05);s.ell(o+V(0,-.03,.03)*r,V(.075,.06,.07)*r)
    for q in(-1,1): s.ell(o+V(q*.055,.02,.075)*r,V(.022,.02,.022)*r,op=1,k=.015,c='#16080c');s.ball(o+V(q*.053,.02,.062)*r,.018*r,'#ffbe3d',.7,10);s.ball(o+V(q*.055,.02,.077)*r,V(.012,.0035,.006)*r,'#050202',0,6)
    for i in range(11):
        b='t%d'%i;a=(i/10-.5)*2.6;p0=o+V(np.sin(a)*.055,-.05,.02+np.cos(a)*.06)*r;s.bone(b,'head',p0);ln=.36+.14*np.cos(a*1.3);pts=[p0+V(np.sin(a)*(.02+.1*t*t)+.03*np.sin(t*7+i),-ln*t,.06*np.sin(t*3.2)+.04*np.cos(i+t*5)) for t in np.linspace(0,1,10)];s.bone(b+'e',b,pts[5]);s.on(b).path(pts[:6],.026*r,.016,k=.016);s.on(b+'e').path(pts[5:],.016,.005,k=.012)
        for j in range(2,9): s.on(b if j<5 else b+'e').ell(pts[j]+V(0,0,-.012),.0085,k=.006,c='#c99aa0')
    s.on('chest');c=N['chest'];s.path([V(0,N['neck'][1]-.02,.13),c+V(0,.05,.215),c+V(0,-.16,.24)],.014,.022,k=.006,c='#7c1420',m=1)
    for q in(-1,1): s.path([V(q*.07,N['neck'][1]+.0,.1),c+V(q*.09,.02,.21),c+V(q*.02,-.2,.245)],.022,.012,k=.01,c='#0d0c10',m=1)
    return s.wrinkle(.002,30,14,['head'])
def ske(s,B,c='#dccfb0'):
    pass
@reg
def skeletonqueen():
    s=Sculpt('skeletonqueen','bone','cloth',tint='#e2d6ba',tris=20000,h=.008,rig='biped');u=1.22;B=dict()
    s.bone('hips',None,V(0,1.2,0));s.bone('spine','hips',V(0,1.36,0));s.bone('chest','spine',V(0,1.62,0));s.bone('neck','chest',V(0,1.88,0));s.bone('head','neck',V(0,2.02,.02))
    s.k=.012;s.on('hips');s.ell((0,1.2,0),(.13,.08,.07),k=.02);s.ell((0,1.2,.05),(.05,.045,.05),op=1,k=.02);[s.cap((q*.04,1.17,.03),(q*.15,1.29,-.01),.02,.026) for q in(-1,1)]
    for i in range(16): y=1.24+i*.042;s.on('spine' if i<6 else 'chest');s.ell((0,y,-.03-.02*np.sin(i/15*3)),(.024,.016,.024),k=.006);s.cap((0,y,-.05),(0,y-.015,-.09),.007,k=.005)
    s.on('chest')
    for i in range(9):
        w=.165-.012*abs(i-4);y=1.84-i*.05
        for q in(-1,1): s.path([(np.sin(a)*q*w,y-.05*np.sin(a/2),np.cos(a)*-.125-.01) for a in np.linspace(.1,2.75,10)],.0095,k=.006)
    s.cap((0,1.8,.115),(0,1.52,.12),.016,.012);[s.cap((0,1.86,.08),(q*.23,1.88,-.02),.013) for q in(-1,1)];[s.ell((q*.13,1.76,-.13),(.06,.09,.012)) for q in(-1,1)]
    s.on('neck');[s.ell((0,1.9+i*.028,-.015),(.022,.013,.022),k=.006) for i in range(6)]
    B=dict(HC=V(0,2.15,.05),hr=1.3);f=Fr(skull(s,B,(.074,.088,.095),.8,1.5,0,1.6,c='#e8dcc0'),1.3);s.on('head').ell(f(0,-.024,.102),V(.012,.016,.02)*1.3,op=1,k=.006,c='#120c08');s.on('head').box(f(0,-.066,.08),V(.05,.006,.05)*1.3,op=1,k=.004,c='#120c08');teeth(s,f,1.3,-.054,-.078,.034,.092,12,.011,'#efe4c6',0)
    [s.on('head').ball(f(q*.034,.007,.072),.0095,'#8fe0ff',1,6) for q in(-1,1)]
    s.on('head')
    for i in range(9): # antler-and-branch crown
        a=(i/8-.5)*3.6;b=f(np.sin(a)*.07,.085,np.cos(a)*.06);e=b+V(np.sin(a)*.16,.3+.16*np.cos(a*1.6),np.cos(a)*.03-.03);m=L(b,e,.5)+V(np.sin(a)*.05,0,0);s.path([b,m,e],.015,.005,c='#5a4a37',k=.01);s.cap(m,m+V(np.sin(a)*.1+.03,.1,.03),.008,.003,c='#5a4a37',k=.008);s.cap(L(m,e,.5),L(m,e,.5)+V(-.05,.08,.02),.006,.003,c='#5a4a37',k=.006)
    for q,S in((1,'L'),(-1,'R')):
        A=V(q*.24,1.86,-.02);E=V(q*.33,1.5,0);W=V(q*.37,1.17,.07);s.bone('arm'+S,'chest',A);s.bone('fore'+S,'arm'+S,E);s.bone('hand'+S,'fore'+S,W)
        s.on('arm'+S).ell(A,.03).cap(A,E,.016,.015).ell(E,.024);s.on('fore'+S).cap(E+V(.01,0,0),W+V(.01,0,0),.0105).cap(E-V(.01,0,0),W-V(.01,0,0),.0095);s.on('hand'+S).ell(W-V(0,.03,0),(.02,.03,.025))
        for i in range(5):
            o=W-V(0,.05,-.035+.017*i);p=o
            for j in range(3): n=p+V(-q*.012*j,-.055+.004*j,(1.5-i)*.007);s.cap(p,n,.0065,.005,k=.004);s.ell(p,.0085,k=.004);p=n
            s.cone(p,p+V(-q*.03,-.06,0),.006,'#241a12')
        T=V(q*.1,1.17,0);K=V(q*.11,.62,.02);An=V(q*.11,.08,-.02);s.bone('thigh'+S,'hips',T);s.bone('shin'+S,'thigh'+S,K);s.bone('foot'+S,'shin'+S,An);s.on('thigh'+S).cap(T,K,.021,.02);s.on('shin'+S).ell(K,.034).cap(K,An,.017,.014);s.on('foot'+S).cap(An,(q*.12,.02,.14),.02,.012)
    s.on('hips')
    for i in range(34):
        a=i/34*6.28;q=.02*np.sin(a*11);e=.04+.12*max(0,np.sin(a*5+1));s.cap((np.sin(a)*(.13+q),1.24,np.cos(a)*(.1+q)),(np.sin(a)*(.42+q*3),e,np.cos(a)*(.4+q*3)),.012,.018,k=.022,c='#2c2433' if i%3 else '#46384c',m=1)
    return s.wrinkle(.003,60,15)
@reg
def king():
    s=Sculpt('king','plastic','cloth',tint='#d8b48e',tris=16000,rig='biped',stopmotion=1);B=humanoid(s,1.75,0,.21,.95,.85,.05,1.75,.6,0,1.35,cloth='long',cc='#7a1626',bulk=1.25,belly=1);o=B['HC'];r=B['hr'];s.on('head');s.ell(o,V(.08,.088,.08)*r);s.ell(o+V(0,-.035,.02)*r,V(.075,.05,.066)*r);s.ell(o+V(0,-.005,.088)*r,V(.022,.02,.02)*r,c='#d08a72')
    for q in(-1,1): s.ell(o+V(q*.034,.022,.078)*r,V(.021,.024,.012)*r,op=1,k=.01,c='#3a2018');s.ball(o+V(q*.034,.022,.066)*r,V(.019,.022,.014)*r,'#f3efe2',.08,9);s.ball(o+V(q*.032,.02,.0795)*r,V(.007,.008,.003)*r,'#0a0a0a',0,6);s.cap(o+V(q*.015,.056,.082)*r,o+V(q*.056,.046,.066)*r,.006*r,k=.006,c='#5a3b22')
    s.path([o+V(x,-.036-.012*np.cos(x*30),.09-x*x*7)*r for x in np.linspace(-.045,.045,8)],.007*r,op=1,k=.005,c='#250505');[s.cone(o+V(x,-.036-.012*np.cos(x*30)+.006,.086-x*x*7)*r,o+V(x,-.036-.012*np.cos(x*30)-.007,.088-x*x*7)*r,.0058*r,'#efe6cc',4,r2=.005*r) for x in np.linspace(-.036,.036,8)]
    [s.ell(o+V(np.sin(a)*.055,-.085+.02*np.cos(i*2.1),.03+np.cos(a)*.04)*r,V(.024,.036,.022)*r,c='#b9b2a4',k=.012) for i,a in enumerate(np.linspace(-1.5,1.5,9))]
    s.path([o+V(np.sin(a)*.07,.07,np.cos(a)*.07-.005)*r for a in np.linspace(0,6.28,20)],.011*r,k=.006,c='#c99a2e')
    for i in range(7): a=i/7*6.28;p=o+V(np.sin(a)*.071,.075,np.cos(a)*.071-.005)*r;s.cone(p,p+V(np.sin(a)*.012,.055,np.cos(a)*.012)*r,.017*r,'#d8a93a',4);s.ball(p+V(np.sin(a)*.012,.058,np.cos(a)*.012)*r,.0075*r,['#b01f2e','#2a59b0','#2f8f4b'][i%3],.25,5)
    s.on('hips');[s.cap(B['P']+V(np.sin(a)*.18,.25,np.cos(a)*.16-.02),V(np.sin(a)*.38,.04,np.cos(a)*.36-.06),.03,.035,k=.045,c='#7a1626',m=1) for a in np.linspace(.5,5.78,24)];s.path([V(np.sin(a)*.38,.04,np.cos(a)*.36-.06) for a in np.linspace(.5,5.78,24)],.04,k=.015,c='#e8e2d2',m=1);return s.wrinkle(.005,26,16)
@reg
def sinner():
    s=Sculpt('sinner','skin','cloth',tint='#b5b0ac',tris=16000,rig='biped',glide=1,gait='stroll',chase='creep',idle='wait');B=mh(s,base('female','old','min','min',k=1.1),2.15,dict(f=1.4,fore=1.1),tone='#c4bdb8',pale=.8,vein=.7,hollow=1.3,warpfn=jaw_drop(.04),eye='#0a0808',iris=None,teeth_s=.9,seed=17,paint=tears,only=lambda Y,W,N,u:(Y[:,1]>N['neck'][1])|(W[:,[i for i,q in enumerate(mb.BN) if q[:4]=='hand' or q[:4]=='fore' or (q[0]=='f' and q[1].isdigit())]].sum(1)>.3));N=B['N'];e=B['ec'];P=N['hips'];c=N['chest'];K='#1d1a20'
    for i in range(30): a=i/30*4.5+.89;s.on('head').cap(e+V(np.sin(a)*.045,.15,np.cos(a)*.04-.08),e+V(np.sin(a)*.12,-.12,np.cos(a)*.1-.08),.016,.022,k=.02,c=K,m=1)
    s.ell(e+V(0,.03,-.11),(.105,.135,.105),c=K,k=.02,m=1);s.ell(e+V(0,-.01,.03),(.062,.09,.1),op=1,k=.015,c='#08070a')
    s.path([e+V(np.sin(a)*.095,.005+.125*np.cos(a),.035-.03*abs(np.sin(a))) for a in np.linspace(-2.3,2.3,18)],.02,k=.02,c=K,m=1)
    for i in range(40):
        a=i/40*6.28;q=.016*np.sin(a*9);e0=.02+.16*max(0,np.sin(a*7));s.on('chest').cap(c+V(np.sin(a)*.16,.17,np.cos(a)*.1),P+V(np.sin(a)*(.18+q),.05,np.cos(a)*(.15+q)),.028,.026,k=.035,c=K,m=1);s.on('hips').cap(P+V(np.sin(a)*(.18+q),.05,np.cos(a)*(.15+q)),V(np.sin(a)*(.34+q*2),e0,np.cos(a)*(.34+q*2)),.024,.02,k=.026,c='#17151a',m=1)
    for S in 'LR': s.on('chest').cap(c+V(0,.16,-.01),N['arm'+S],.095,.07,k=.05,c=K,m=1);s.cap(N['neck'],N['arm'+S]*.6+c*.4+V(0,.09,0),.06,.07,k=.05,c=K,m=1)
    for S in 'LR': A,E,W=[N[n+S] for n in('arm','fore','hand')];s.on('arm'+S).cap(A,E,.062,.066,k=.04,c=K,m=1);m=E*.25+W*.75;s.on('fore'+S).cap(E,m,.062,.085,k=.03,c=K,m=1);s.ell(m+(W-E)*.12,(.062,.07,.062),op=1,k=.02,c='#060507')
    return s.wrinkle(.005,24,17)
def tears(c,Y,N,u,W,nr):
    h=W[:,mb.BN.index('head')]+W[:,mb.BN.index('jaw')];y=Y[:,1]-N['head'][1];m=h*(Y[:,2]>N['head'][2]+.04*u)*np.exp(-((np.abs(Y[:,0])-.034*u-.006*u*np.sin(Y[:,1]*60/u))/(.006*u))**2)*np.clip((.085*u-y)/(.01*u),0,1);return c*(1-.9*np.clip(m,0,1)[:,None])
@reg
def ballerina():
    s=Sculpt('ballerina','plastic','cloth',tris=12000,rig='biped',jerky=1,gait='spin',chase='run',idle='wait');B=mh(s,base('female','young','average','min',k=1.1),1.86,dict(neck=1.25,shin=1.06),tone='#eee3dc',blotch=.05,dirt=.18,eye='#0b0909',iris=None,lips='#8d1420',seed=19,hair=None,paint=lambda c,Y,N,u,W,nr:cracks(rings((('arm','fore'),('fore','hand'),('thigh','shin'),('shin','foot')),.003,.4)(c,Y,N,u,W,nr),Y,u),tcol='#d9a7b2',tights=lambda X,W,N,u:(X[:,1]>N['hips'][1]-.05*u)&(X[:,1]<N['chest'][1]+.13*u)&(W[:,[mb.BN.index(q+S) for q in('arm','fore') for S in 'LR']].sum(1)<.3),shirt=None,pants=None,loose=.007);N=B['N'];P=N['hips'];e=B['ec'];K='#1f1510'
    s.on('head').ell(e+V(0,.075,-.09),(.084,.07,.085),c=K,k=.01,m=1);s.ell(e+V(0,.1,-.185),(.04,.04,.04),c=K,k=.012,m=1)
    s.on('hips')
    for j in range(5):
        for i in range(40): a=i/40*6.28+j*.05;q=np.sin(a*10+j);r_=.46-.035*j;leaf(s,P+V(np.sin(a)*.1,.1-.012*j,np.cos(a)*.085),P+V(np.sin(a)*r_,.085-.032*j+.02*q,np.cos(a)*r_),.085,(0,1,0),['#ecccd4','#dfb6c2','#f3dbe0'][j%3],m=1,n=4)
    return s
def cracks(c,Y,u): q=np.abs(n3(Y,7/u,31));m=np.exp(-(q/.012)**2)*(n3(Y,3/u,32)>.05);return c*(1-.8*m[:,None])
@reg
def nutcracker():
    s=Sculpt('nutcracker','plastic',tint='#a81e26',tris=14000,rig='biped',jerky=1);u=1.;s.bone('hips',None,V(0,1.,0));s.bone('spine','hips',V(0,1.15,0));s.bone('chest','spine',V(0,1.35,0));s.bone('neck','chest',V(0,1.6,0));s.bone('head','neck',V(0,1.68,0));s.bone('jaw','head',V(0,1.7,.03));s.k=.008
    s.on('hips').box((0,1.02,0),(.17,.1,.12),rd=.03,c='#e9e2cf');s.on('chest').box((0,1.33,0),(.21,.23,.14),rd=.05);s.on('spine').box((0,1.12,0),(.2,.025,.14),rd=.01,c='#17130f');s.on('chest');[s.ell((x,1.2+i*.09,.142),.013,c='#e0b23a') for i in range(4) for x in(-.07,.07)];[s.cap((-.07,1.2+i*.09,.142),(.07,1.2+i*.09,.142),.006,c='#e0b23a') for i in range(4)];[s.box((q*.24,1.53,0),(.08,.02,.09),rd=.015,c='#e0b23a') for q in(-1,1)]
    s.on('head').box((0,1.83,0),(.13,.14,.125),rd=.05,c='#e3b58d');s.box((0,2.13,-.0),(.145,.2,.135),rd=.03,c='#16141a');s.box((0,1.95,.03),(.16,.014,.17),rd=.01,c='#0c0b0e');s.ell((0,2.12,.14),(.04,.05,.014),c='#e0b23a');s.cap((0,1.86,.12),(0,1.83,.165),.02,.016,c='#d49a74')
    for q in(-1,1): s.ell((q*.055,1.88,.125),(.03,.034,.02),op=1,c='#2a0f08');s.ball((q*.055,1.88,.112),.027,'#f7f2e4',.12,8);s.ball((q*.055,1.88,.136),.011,'#07070a',0,6);s.cap((q*.02,1.935,.125),(q*.1,1.95,.11),.012,c='#1a1210');s.cap((0,1.785,.14),(q*.1,1.76,.12),.018,.006,c='#efe9dc')
    s.box((0,1.725,.09),(.075,.036,.07),op=1,rd=.003,c='#1b0505');[s.cone((-.056+i*.016,1.758,.125),(-.056+i*.016,1.73,.127),.0085,'#f3ecd6',4,r2=.008) for i in range(8)];s.on('jaw').box((0,1.67,.075),(.068,.035,.06),rd=.012,c='#e3b58d');[s.cone((-.056+i*.016,1.698,.122),(-.056+i*.016,1.722,.124),.0085,'#f3ecd6',4,r2=.008) for i in range(8)];[s.cap((x,1.64,.1),(x*1.1,1.5,.1),.02,.008,c='#efe9dc') for x in(-.05,-.025,0,.025,.05)]
    for q,S in((1,'L'),(-1,'R')):
        A=V(q*.27,1.5,0);E=V(q*.3,1.23,0);W=V(q*.31,.97,.03);s.bone('arm'+S,'chest',A);s.bone('fore'+S,'arm'+S,E);s.bone('hand'+S,'fore'+S,W);s.on('arm'+S).cap(A,E+V(0,.02,0),.058,.05);s.on('fore'+S).cap(E-V(0,.02,0),W+V(0,.04,0),.05,.045);s.cap(W+V(0,.06,0),W+V(0,.045,0),.056,c='#e0b23a');s.on('hand'+S).ell(W-V(0,.03,0),(.045,.06,.05),c='#e3b58d')
        T=V(q*.09,.93,0);K=V(q*.095,.52,0);An=V(q*.095,.1,0);s.bone('thigh'+S,'hips',T);s.bone('shin'+S,'thigh'+S,K);s.bone('foot'+S,'shin'+S,An);s.on('thigh'+S).cap(T,K+V(0,.02,0),.07,.062,c='#e9e2cf');s.on('shin'+S).cap(K-V(0,.02,0),An,.064,.06,c='#141217');s.on('foot'+S).box((q*.095,.045,.04),(.06,.045,.12),rd=.03,c='#141217')
    s.on('handR');W=V(*s.bones[s.bi('handR')][2]);s.cone(W+V(0,-.1,.0),W+V(0,.12,1.05),.016,'#c9ced4',4);return s
@reg
def poolguard():
    s=Sculpt('poolguard','skin','cloth',tris=1500,rig='biped',wet=1,gait='walk',chase='run',idle='idle');B=mh(s,base('male','young','average','max',k=1.),2.05,tone='#a9bcb6',pale=.7,vein=1,hollow=.5,eye='#eef6f2',iris=None,eye_e=.12,hair=('#16181a',.07,900,.5),lips='#4a5a68',dirt=.2,seed=23,blotch=.9,tcol='#a51f1f',tights=lambda X,W,N,u:(X[:,1]<N['hips'][1]+.07*u)&(X[:,1]>N['shinL'][1]+.16*u),pants=None,shirt=None,warpfn=jaw_drop(.012));N=B['N'];c=N['chest'];s.on('chest').path([c+V(np.sin(a)*.12,.16+.05*np.cos(a)-.15*(np.cos(a/2)**2),np.cos(a)*.15+.04) for a in np.linspace(-3,3,17)],.005,k=.004,c='#e6e2cc',m=1);s.ell(c+V(0,.05,.21),(.022,.018,.02),k=.004,c='#d8a620',m=1);return s
@reg
def radiodemon():
    s=Sculpt('radiodemon','metal','panel',tint='#3b342e',tris=9000,rig='biped',gait='walk',chase='stiff',idle='idle');B=mh(s,base('male','young','average','min'),2.1,dict(arm=1.08,fore=1.1,f=1.3),tone='#7a6a5c',shirt='#2b2622',pants='#211d1a',shoes='#0e0c0b',only=NOHEAD,eyes_on=False,loose=.018,seed=25,wear=.5);s.meta['tex']='cloth';N=B['N'];o=N['head']+V(0,.14,.03);s.k=.01;[setattr(s,'skins',[(X,f,bi,bw,c,0,em) for X,f,bi,bw,c,mt,em in s.skins])]
    s.on('head');s.mat=1;s.box(o+V(0,.04,.0),(.21,.155,.125),rd=.035,c='#7a4a28');s.box(o+V(-.045,.05,.13),(.12,.1,.02),rd=.01,op=1,c='#0a0a0a');[s.box(o+V(.125,.07-.028*i,.127),(.045,.005,.012),rd=.002,op=1,c='#120c08') for i in range(5)];s.mat=0
    s.ball(o+V(-.045,.05,.105),(.117,.097,.022),'#ffb35c',.8,12);[s.ball(o+V(-.045+q*.045,.075,.124),(.016,.024,.01),'#140500',0,6) for q in(-1,1)];[s.cone(o+V(-.045+x,.02-.02*np.cos(x*28),.125),o+V(-.045+x,.02-.02*np.cos(x*28)-.026,.125),.008,'#140500',4) for x in np.linspace(-.07,.07,8)]
    [s.ball(o+V(.125,.065-.12*i,.13),.015,'#c9a44a',.05,7) for i in range(2)];[s.cone(o+V(q*.05,.19,-.03),o+V(q*.26,.56,-.06),.005,'#c8ccd0',5,r2=.003) for q in(-1,1)]
    s.on('neck');[s.path([N['neck']+V(.03*np.sin(i),-.03,-.02),N['neck']+V(.08*np.sin(i*2.),.05,-.09),o+V(.05*np.sin(i),-.07,-.1)],.008,k=.006,c='#5a1414') for i in range(6)];s.cap(N['neck']-V(0,.03,0),o-V(0,.1,0),.045,.05,c='#24201c');return s
@reg
def goalbot():
    s=Sculpt('goalbot','metal',tint='#8f989e',tris=14000,rig='biped',mech=1);s.k=.006;s.bone('hips',None,V(0,1.02,0));s.bone('spine','hips',V(0,1.18,0));s.bone('chest','spine',V(0,1.42,0));s.bone('neck','chest',V(0,1.7,.02));s.bone('head','neck',V(0,1.8,.03))
    s.on('hips').box((0,1.02,0),(.15,.07,.1),rd=.02);s.on('spine').cap((0,1.05,0),(0,1.28,0),.05,c='#2a2d30');[s.path([(q*.09,1.05,.04),(q*.13,1.16,.06),(q*.1,1.28,.05)],.012,c='#7c1f16') for q in(-1,1)]
    s.on('chest').box((0,1.46,0),(.24,.19,.15),rd=.05);s.box((0,1.47,.15),(.12,.1,.02),rd=.01,op=1,c='#111315');[s.box((0,1.41+.04*i,.14),(.1,.007,.012),rd=.003,c='#4a4f53') for i in range(4)];s.box((0,1.66,0),(.15,.03,.1),rd=.015,c='#3d4246');s.on('neck').cap((0,1.66,0),(0,1.8,.03),.035,c='#24272a');s.on('head').box((0,1.89,.05),(.12,.085,.14),rd=.04);s.box((0,1.9,.19),(.09,.03,.03),rd=.01,op=1,c='#08090a');s.ball((0,1.9,.172),(.03,.03,.02),'#ff2a12',1,9);[s.ball((q*.06,1.9,.168),(.01,.01,.01),'#ff2a12',.6,5) for q in(-1,1)];s.cone((.09,1.96,-.03),(.13,2.22,-.08),.006,'#b9bfc4',5,r2=.003)
    for q,S in((1,'L'),(-1,'R')):
        A=V(q*.31,1.58,0);E=V(q*.37,1.25,-.03);W=V(q*.39,.93,.06);s.bone('arm'+S,'chest',A);s.bone('fore'+S,'arm'+S,E);s.bone('hand'+S,'fore'+S,W);s.on('arm'+S).ell(A,.085).cap(A,E,.035,c='#2a2d30').box(L(A,E,.5),(.05,.09,.055),rot=(0,0,q*.18),rd=.02);s.on('fore'+S).ell(E,.05,c='#3d4246').box(L(E,W,.5),(.052,.12,.06),rot=(-.27,0,q*.06),rd=.02).cap(E,W,.025,c='#2a2d30');s.on('hand'+S).ell(W,.04,c='#3d4246')
        for a in(0,2.1,4.2): d=V(np.cos(a)*.05,-.03,np.sin(a)*.05);s.path([W+d*.5,W+d*1.3-V(0,.07,0),W+d*.5-V(0,.19,0)],.014,.006,c='#5a6166')
        T=V(q*.13,1.,0);K=V(q*.16,.55,.06);An=V(q*.16,.12,-.05);s.bone('thigh'+S,'hips',T);s.bone('shin'+S,'thigh'+S,K);s.bone('foot'+S,'shin'+S,An);s.on('thigh'+S).ell(T,.065,c='#3d4246').box(L(T,K,.5),(.06,.17,.07),rot=(-.13,0,q*.06),rd=.025).cap(T,K,.03,c='#2a2d30');s.on('shin'+S).ell(K,.055,c='#3d4246').box(L(K,An,.45),(.055,.15,.06),rot=(.25,0,0),rd=.02).cap(K,An,.026,c='#2a2d30');s.on('foot'+S).box((q*.16,.045,.03),(.075,.04,.15),rd=.02)
    return s
@reg
def tornadohead():
    s=Sculpt('tornadohead','skin','cloth',tris=17000,rig='biped',gait='walk',chase='run',idle='idle');B=mh(s,base('male','young','average','average'),1.95,tone='#a59a90',shirt='#6a6455',pants='#3a382f',shoes='#1a1612',only=NOHEAD,eyes_on=False,loose=.02,seed=27,wear=1);o=B['N']['neck']+V(0,.02,0);s.bone('funnel','head',o)
    for j in range(8):
        ph=j*.8
        for i in range(26): a0,a1=ph+i*.42,ph+(i+1)*.42;h0,h1=i/26*.85,(i+1)/26*.85;r0,r1=.035+.38*(i/26)**1.5,.035+.38*((i+1)/26)**1.5;s.on('funnel').cap(o+V(np.sin(a0)*r0,h0,np.cos(a0)*r0),o+V(np.sin(a1)*r1,h1,np.cos(a1)*r1),.026,.03,k=.025,c=['#55534f','#77736d','#3d3b39','#686058'][j%4],m=1)
    return s
@reg
def needlelimb():
    s=Sculpt('needlelimb','skin',tint='#b7aeb0',tris=16000,rig='spider');s.bone('body',None,V(0,1.25,0));s.bone('head','body',V(0,1.42,.34));s.on('body').ell((0,1.25,0),(.14,.13,.27),k=.05).ell((0,1.33,.2),(.15,.12,.13),k=.06);[s.path([(np.sin(a)*q*.142,1.25-np.cos(a)*.125,-.18+i*.055) for a in np.linspace(.1,2.6,8)],.009,k=.014) for i in range(7) for q in(-1,1)];[s.ell((0,1.385,-.22+.05*i),(.012,.02,.014),k=.015) for i in range(10)];s.cap((0,1.36,.26),(0,1.44,.38),.05,.045)
    B=dict(HC=V(0,1.5,.43),hr=1.15);f=Fr(skull(s,B,sock=1.5,nose=0,gaunt=1.2,jd=.05),1.15);mouth(s,f,.034,.05,-.085,.09,.06);teeth(s,f,1.15,-.045,-.125,.03,.084,9,.026);eyes(s,f,1.15,'#0a0708',0,pupil=None)
    for i in range(6):
        q=1 if i%2 else -1;z=.2-.2*(i//2);A=V(q*.12,1.3,z);a=(.55-.55*(i//2));E=A+V(q*.5,.52,np.sin(a)*.4);F=V(q*(1.0),.02,z+np.sin(a)*1.1);s.meta.setdefault('tips',[]).append([float(q) for q in F]);s.bone(f'legA{i}','body',A);s.bone(f'legB{i}',f'legA{i}',E);s.on(f'legA{i}').cap(A,E,.038,.022).ell(E,.03,k=.015);s.on(f'legB{i}').cap(E,L(E,F,.5),.024,.014,c='#8d7f82');s.cone(L(E,F,.48),F,.0145,'#2a2022',7)
    return s.wrinkle(.005,40,21)
@reg
def hound():
    s=Sculpt('hound','skin','tar',h=.0065,tint='#8f7f73',tris=22000,rig='quad');s.k=.035;s.bone('hips',None,V(0,.82,-.42));s.bone('spine','hips',V(0,.86,-.1));s.bone('chest','spine',V(0,.9,.2));s.bone('neck','chest',V(0,1.,.42));s.bone('head','neck',V(0,1.12,.6))
    s.on('hips').ell((0,.82,-.4),(.13,.13,.17));s.on('spine').ell((0,.84,-.1),(.095,.115,.26),k=.06);s.on('chest').ell((0,.86,.2),(.15,.2,.24),k=.07);[s.path([(np.sin(a)*q*.15,.88-np.cos(a)*-.17,.02+i*.055-.02*a) for a in np.linspace(.3,2.6,8)],.011,k=.016) for i in range(7) for q in(-1,1)];[s.on('spine' if i<9 else 'chest').ell((0,.945+.06*np.sin(i/15*3)+.02,-.5+i*.062),(.014,.028,.018),k=.02) for i in range(15)]
    s.on('neck').cap((0,.95,.34),(0,1.12,.58),.095,.07,k=.06);f=lambda x,y,z:V(0,1.17,.66)+V(x,y,z)*1.3;s.bone('jaw','head',V(0,1.14,.66));s.k=.03;s.on('head').ell((0,1.17,.62),(.09,.105,.1),c='#7a6a60')
    graft(s,dict(mix=base('male','old','min','min',k=1.2),H=1.8,tone='#a08d80',pale=.4,vein=.6,hollow=1.2,teeth_s=2.3,teeth_c='#bfae7c',warpfn=jaw_drop(.045),eye='#efe6c8',iris=None,eye_e=.25,dirt=.8,seed=33,lips='#3a1a18'),lambda X,B:X[:,1]>np.where(X[:,2]>B['N']['head'][2]+.0,B['N']['neck'][1]-.005,B['N']['neck'][1]+.07),rotm(.12,0,0),V(0,1.1,.62),1.42,'head','jaw')
    for i in range(150): # long wet black hair
        a=R.random()*4.2+1.04;t=R.random();p=L(f(0,.07,-.05),V(0,1.0,.3),t)+V(np.sin(a)*.08,.05*(1-abs(np.sin(a))),0);s.on('head' if t<.3 else 'neck').cap(p,p+V(np.sin(a)*.09,-.16-.24*R.random(),-.09),.0095,.003,k=.007,c='#17130f',m=1)
    for q,S in((1,'L'),(-1,'R')):
        A=V(q*.15,.9,.28);E=V(q*.2,.52,.16);W=V(q*.19,.1,.26);s.bone('arm'+S,'chest',A);s.bone('fore'+S,'arm'+S,E);s.bone('hand'+S,'fore'+S,W);s.on('arm'+S).ell(A,(.07,.13,.09)).cap(A,E,.056,.035);s.on('fore'+S).ell(E,.038).cap(E,W,.036,.024);s.on('hand'+S).ell(W+V(0,-.05,.03),(.045,.03,.055),k=.02)
        for i in range(4): o=W+V((i-1.5)*.022,-.055,.06);m=o+V((i-1.5)*.012,.012,.07);e=m+V((i-1.5)*.006,-.035,.06);s.cap(o,m,.0135,.011,k=.012);s.cap(m,e,.011,.008,k=.008);s.cone(e,e+V(0,-.012,.055),.0075,'#120e0c')
        T=V(q*.12,.82,-.42);K=V(q*.17,.5,-.28);An=V(q*.16,.24,-.56);s.bone('thigh'+S,'hips',T);s.bone('shin'+S,'thigh'+S,K);s.bone('foot'+S,'shin'+S,An);s.on('thigh'+S).ell(L(T,K,.3),(.07,.15,.1)).cap(T,K,.075,.04);s.on('shin'+S).ell(K,.042).cap(K,An,.038,.024);s.on('foot'+S).cap(An,(q*.16,.04,-.46),.025,.03);[s.cap((q*.16+(i-1.5)*.02,.035,-.44),(q*.16+(i-1.5)*.028,.015,-.34),.013,.009,k=.01) for i in range(4)];[s.cone((q*.16+(i-1.5)*.028,.015,-.34),(q*.16+(i-1.5)*.03,.004,-.295),.007,'#120e0c') for i in range(4)]
    return s.wrinkle(.006,36,22).wrinkle(.002,110,23)
@reg
def jantler():
    s=Sculpt('jantler','fur','bone',tint='#7d6652',tris=18000,rig='quad');s.k=.05;s.bone('hips',None,V(0,1.35,-.5));s.bone('spine','hips',V(0,1.36,-.1));s.bone('chest','spine',V(0,1.4,.3));s.bone('neck','chest',V(0,1.55,.5));s.bone('head','neck',V(0,2.02,.78));s.on('hips').ell((0,1.33,-.48),(.17,.2,.24));s.on('spine').ell((0,1.33,-.05),(.15,.19,.36),k=.08);s.on('chest').ell((0,1.36,.3),(.18,.26,.25),k=.08);s.on('neck').cap((0,1.45,.42),(0,2.,.76),.14,.075,k=.08)
    s.on('head');s.mat=1;s.k=.02;c='#e2d5b8';o=V(0,2.08,.86);s.ell(o,(.085,.09,.12),c=c);s.cap(o+V(0,-.02,.08),o+V(0,-.1,.34),.062,.04,c=c);[s.ell(o+V(q*.062,.0,.07),(.03,.034,.045),op=1,c='#0d0906') for q in(-1,1)];[s.ell(o+V(q*.018,-.09,.37),(.014,.02,.04),op=1,c='#0d0906') for q in(-1,1)];s.bone('jaw','head',o+V(0,-.07,.02));s.on('jaw').cap(o+V(0,-.1,.0),o+V(0,-.18,.3),.03,.024,c=c);[s.on('head').cone(o+V(q*.03,-.115-.005*i,.14+.025*i),o+V(q*.03,-.145-.005*i,.145+.025*i),.009,'#cdbb8c',5) for i in range(7) for q in(-1,1)];[s.on('head').ball(o+V(q*.056,0,.07),.013,'#ff5a2a',1,6) for q in(-1,1)]
    s.on('head')
    for q in(-1,1):
        b=o+V(q*.05,.07,-.02);p=[b,b+V(q*.16,.2,-.12),b+V(q*.36,.42,-.1),b+V(q*.45,.72,.06),b+V(q*.38,.98,.2)];s.path(p,.03,.01,c='#8d7a5c',k=.015);[s.path([p[i],p[i]+V(q*.02*j,.14,.16),p[i]+V(-q*.03,.3,.2)],.018,.006,c='#a8946f',k=.012) for i,j in((1,1),(2,-3),(3,-4))];s.path([p[2],p[2]+V(q*.2,.08,-.08),p[2]+V(q*.32,.26,-.08)],.017,.006,c='#a8946f',k=.012)
    s.mat=0;s.k=.03
    for q,S in((1,'L'),(-1,'R')):
        A=V(q*.17,1.35,.36);E=V(q*.18,.8,.32);W=V(q*.18,.16,.36);s.bone('arm'+S,'chest',A);s.bone('fore'+S,'arm'+S,E);s.bone('hand'+S,'fore'+S,W);s.on('arm'+S).ell(A,(.08,.2,.11)).cap(A,E,.07,.04);s.on('fore'+S).ell(E,.045).cap(E,W,.036,.026)
        s.on('hand'+S);[s.path([W+V((i-1.5)*.02,-.04,.02),W+V((i-1.5)*.04,-.09,.1),W+V((i-1.5)*.05,-.15,.17)],.014,.008,k=.012,c='#1d1713') for i in range(4)];s.ell(W-V(0,.04,0),(.045,.05,.045),c='#1d1713')
        T=V(q*.14,1.3,-.5);K=V(q*.18,.85,-.38);An=V(q*.17,.5,-.68);s.bone('thigh'+S,'hips',T);s.bone('shin'+S,'thigh'+S,K);s.bone('foot'+S,'shin'+S,An);s.on('thigh'+S).ell(L(T,K,.35),(.09,.22,.14)).cap(T,K,.09,.045);s.on('shin'+S).cap(K,An,.045,.028);s.on('foot'+S).cap(An,(q*.17,.06,-.6),.027,.03);s.cap((q*.17,.06,-.6),(q*.17,.02,-.54),.04,.035,c='#1d1713')
    [s.on('neck').cap((np.sin(a)*.1,1.5+t*.4,.45+t*.25),(np.sin(a)*.14,1.3+t*.4,.4+t*.25+.06),.022,.006,k=.02,c='#3c2f26') for a in np.linspace(-2.6,2.6,9) for t in(0,.5,1)];return s.wrinkle(.006,40,24)
@reg
def spikebear():
    s=Sculpt('spikebear','fur','bone',tint='#6e665f',tris=18000,rig='quad');s.k=.08;s.bone('hips',None,V(0,1.,-.6));s.bone('spine','hips',V(0,1.1,-.1));s.bone('chest','spine',V(0,1.15,.35));s.bone('neck','chest',V(0,1.2,.65));s.bone('head','neck',V(0,1.22,.85));s.on('hips').ell((0,1.,-.55),(.36,.38,.4));s.on('spine').ell((0,1.05,-.08),(.38,.4,.5));s.on('chest').ell((0,1.1,.36),(.38,.46,.38));s.on('neck').cap((0,1.2,.55),(0,1.22,.85),.27,.2);s.k=.03
    s.on('head').ell((0,1.26,.95),(.19,.18,.2),k=.06);s.cap((0,1.21,1.08),(0,1.17,1.27),.1,.075,k=.04);s.ell((0,1.2,1.34),(.045,.032,.03),c='#0c0a09',k=.01);s.bone('jaw','head',V(0,1.12,1.));s.on('jaw').cap((0,1.05,1.02),(0,1.03,1.22),.065,.05,k=.03);s.on('head').box((0,1.105,1.22),(.075,.018,.12),op=1,rd=.01,k=.01,c='#3a0808')
    [s.cone((x,1.115,1.31-x*x*6),(x,1.055,1.32-x*x*6),.011,'#d9caa0',5) for x in np.linspace(-.066,.066,8)];[s.on('jaw').cone((x,1.08,1.29-x*x*6),(x,1.125,1.3-x*x*6),.009,'#d9caa0',5) for x in np.linspace(-.05,.05,6)];s.on('head');[s.ell((q*.13,1.42,.87),(.06,.07,.03),k=.02) for q in(-1,1)];[s.ball((q*.078,1.3,1.12),.017,'#ff8c2e',.9,6) for q in(-1,1)]
    for i in range(80):
        z=-.85+1.6*R.random();a=R.normal(0,.62);b=V(np.sin(a)*.37,1.08+np.cos(a)*.4,z);s.on('hips' if z<-.35 else 'spine' if z<.15 else 'chest').cone(b-V(np.sin(a)*.05,np.cos(a)*.05,0),b+V(np.sin(a)*.2,np.cos(a)*.24,-.14)*(.7+.7*R.random()),.026,['#3a342e','#5a5046','#241f1a'][i%3],6)
    for q,S in((1,'L'),(-1,'R')):
        A=V(q*.28,1.05,.42);E=V(q*.33,.58,.36);W=V(q*.32,.14,.42);s.bone('arm'+S,'chest',A);s.bone('fore'+S,'arm'+S,E);s.bone('hand'+S,'fore'+S,W);s.on('arm'+S).cap(A,E,.17,.12,k=.07);s.on('fore'+S).cap(E,W,.12,.1,k=.05);s.on('hand'+S).ell(W+V(0,-.06,.05),(.12,.08,.15),k=.04);[s.cone(W+V((i-2)*.045,-.08,.17),W+V((i-2)*.05,-.13,.3),.017,'#1a1613') for i in range(5)]
        T=V(q*.26,.95,-.6);K=V(q*.32,.55,-.48);An=V(q*.3,.15,-.62);s.bone('thigh'+S,'hips',T);s.bone('shin'+S,'thigh'+S,K);s.bone('foot'+S,'shin'+S,An);s.on('thigh'+S).cap(T,K,.2,.13,k=.07);s.on('shin'+S).cap(K,An,.12,.09,k=.05);s.on('foot'+S).ell(An+V(0,-.07,.08),(.11,.075,.17),k=.04);[s.cone(An+V((i-2)*.04,-.09,.22),An+V((i-2)*.045,-.13,.32),.015,'#1a1613') for i in range(5)]
    return s.wrinkle(.012,24,25)
def spider(name,tint,body,tex,legs=8,sc=1.,eye='#ff2a18',hand=False,hair=True):
    s=Sculpt(name,tex,h=.0075*sc,tint=tint,tris=24000,rig='spider');s.k=.04*sc;y=.75*sc;s.bone('body',None,V(0,y,0));s.bone('abdomen','body',V(0,y+.05*sc,-.25*sc));s.bone('head','body',V(0,y,.3*sc));s.on('body').ell((0,y,0),(.2*sc,.14*sc,.26*sc));s.on('abdomen').ell((0,y+.16*sc,-.58*sc),(.34*sc,.3*sc,.44*sc),k=.05*sc);s.on('head').ell((0,y,.3*sc),(.15*sc,.12*sc,.15*sc))
    for i in range(8): q=1 if i%2 else -1;j=i//2;s.on('head').ball((q*(.028+.032*(j%2))*sc,y+(.045+.028*(j//2))*sc,(.435-.02*(j%2)-.02*(j//2))*sc),(.02-.003*j)*sc,eye,.8,6)
    for q in(-1,1): s.on('head').cap((q*.05*sc,y-.04*sc,.4*sc),(q*.055*sc,y-.13*sc,.46*sc),.038*sc,.024*sc,k=.02*sc);s.cone((q*.055*sc,y-.12*sc,.46*sc),(q*.03*sc,y-.25*sc,.43*sc),.02*sc,'#120b0a',7);s.path([(q*.11*sc,y-.02*sc,.36*sc),(q*.19*sc,y+.03*sc,.5*sc),(q*.16*sc,y-.12*sc,.6*sc)],.024*sc,.014*sc,k=.015*sc)
    for i in range(legs):
        q=1 if i%2 else -1;j=i//2;a=(.95-j*(1.9/(legs/2-1)));A=V(q*.17*sc,y,(.17-.11*j)*sc);d=V(q*np.cos(a),0,np.sin(a));E=A+d*.55*sc+V(0,.52*sc,0);M=A+d*1.02*sc+V(0,.02*sc,0);F=A+d*1.28*sc;F[1]=.015;s.meta.setdefault('tips',[]).append([float(q) for q in F]);s.bone(f'legA{i}','body',A);s.bone(f'legB{i}',f'legA{i}',E);s.on(f'legA{i}').cap(A,E,.048*sc,.034*sc).ell(E,.042*sc,k=.02*sc);s.on(f'legB{i}').cap(E,M,.034*sc,.022*sc).ell(M,.026*sc,k=.012*sc).cap(M,F,.02*sc,.008*sc)
        if hand:
            for t in range(4): s.cap(F,F+d*.13*sc+V(-d[2],0,d[0])*(t-1.5)*.06*sc,.012*sc,.007*sc,k=.012*sc)
        if hair:
            for t in range(16): p,qv=(A,E) if t%2 else (E,M);c=L(p,qv,R.random());v=R.normal(0,1,3);v/=np.linalg.norm(v);s.on(f'legA{i}' if t%2 else f'legB{i}').cone(c,c+(v*.6+V(0,.4,0))*.11*sc,.004*sc,'#0b0808',3)
    if hair:
        for t in range(120): v=R.normal(0,1,3);v/=np.linalg.norm(v);v[1]=abs(v[1]);c=V(0,y+.16*sc,-.58*sc)+v*V(.33,.29,.43)*sc;s.on('abdomen').cone(c,c+(v+V(0,0,-.5))*.1*sc,.005*sc,'#0b0808',3)
    return s.wrinkle(.0025*sc,14/sc,26)
@reg
def aranea(): return spider('aranea','#5a4840',0,'chitin',8,1.45,hand=True)
@reg
def moonmite(): return spider('moonmite','#c9c4bb',0,'moon',10,.75,'#9fe6ff',hair=False)
@reg
def centipede():
    s=Sculpt('centipede','tar',tint='#6b3a22',tris=18000,rig='chain');s.k=.03;n=13;prev=None
    for i in range(n):
        z=.0-.3*i;b=f'seg{i}';s.bone(b,prev,V(0,.36,z));prev=b;s.on(b);w=1-.35*(i/n)**2;s.ell((0,.36,z),(.21*w,.13*w,.19),k=.02,c='#7a3f22' if i%2 else '#54281a');s.ell((0,.42,z-.02),(.17*w,.09*w,.16),k=.01,c='#3a1c12')
        for q in(-1,1): A=V(q*.17*w,.33,z);E=A+V(q*.26,.14,.03);F=V(A[0]+q*.42,.01,z-.06);s.cap(A,E,.022,.016,k=.012,c='#b5722e');s.cap(E,F,.015,.005,k=.01,c='#c98a3a')
    s.on('seg0');s.ell((0,.38,.2),(.19,.12,.17),c='#8a2c18');[s.path([(q*.1,.34,.3),(q*.2,.32,.48),(q*.06,.3,.6)],.036,.01,c='#2a0f0a',k=.012) for q in(-1,1)];[s.path([(q*.07,.45,.32),(q*.25,.75,.6),(q*.5,.8,.95)],.012,.004,c='#a5602a',k=.01) for q in(-1,1)];[s.ball((q*(.07+.03*j),.43-.02*j,.33-.02*j),.022,'#ffd23a',.7,6) for q in(-1,1) for j in(0,1)];return s.wrinkle(.004,30,27)
@reg
def worm():
    s=Sculpt('worm','flesh','bone',h=.012,tint='#c79a86',tris=22000,rig='chain',burrow=1);s.k=.06;n=10;prev=None
    for i in range(n):
        z=-.55*i;b=f'seg{i}';s.bone(b,prev,V(0,.55,z));prev=b;s.on(b);w=1-.55*(i/n)**2;[s.ell((0,.55,z+.14-.18*j),(.52*w,.5*w,.14),k=.07,c=None if j%2 else '#8f5a4c') for j in range(3)]
    s.on('seg0');s.ell((0,.55,.42),(.4,.38,.4),op=1,k=.05,c='#3c0808')
    for r_,z,m in((.42,.24,22),(.35,.12,18),(.27,.0,14)):
        for i in range(m): a=i/m*6.28;c,q=np.cos(a),np.sin(a);s.cone((c*r_,.55+q*r_*.96,z),(c*r_*.62,.55+q*r_*.6,z+.13),.032,'#efe4c8',12,m=1)
    return s.wrinkle(.006,9,28)
@reg
def deathmoth():
    s=Sculpt('deathmoth','fur',tint='#8b7b68',tris=12000,rig='moth',fly=1);s.k=.03;s.bone('body',None,V(0,0,0));s.bone('wingL','body',V(.08,.05,.05));s.bone('wingR','body',V(-.08,.05,.05));s.bone('head','body',V(0,.03,.24));s.on('body').ell((0,0,.05),(.12,.12,.17));s.ell((0,-.02,-.28),(.1,.1,.28),k=.05);[s.ell((0,-.02,-.12-.09*i),(.105-.01*i,.105-.01*i,.02),k=.015,c='#3c322a') for i in range(5)];s.on('head').ell((0,.03,.25),(.085,.08,.085));[s.ball((q*.06,.05,.29),(.04,.045,.04),'#d8231a',.45,8) for q in(-1,1)];s.path([(0,-.02,.32),(0,-.1,.38),(0,-.16,.34),(0,-.13,.29)],.012,.005,k=.006,c='#1a1210')
    for q in(-1,1):
        P=[V(q*.03,.1,.29)+V(q*.2*t,.2*t,.28*t-.1*t*t) for t in np.linspace(0,1,7)];s.path(P,.009,.004,k=.005,c='#2c241d');[s.cone(P[i],P[i]+V(q*e*.07,.02,.03),.004,'#2c241d',3) for i in range(1,7) for e in(-1,1)]
        for i in range(3): A=V(q*.08,-.06,.14-.1*i);s.path([A,A+V(q*.17,.0,.05-.05*i),A+V(q*.2,-.24,.07-.07*i)],.014,.005,k=.01,c='#2c241d')
        S='L' if q>0 else 'R';s.on('wing'+S)
        def wing(z0,z1,x1,zt0,zt1,cc):
            s.sheet([(q*.05,.06,z0),(q*x1,.1,zt0),(q*x1*.96,.08,zt1),(q*.05,.05,z1)],cc,0,0,10,10,lambda u,v:V(0,.05*np.sin(u*3.1)-.02*np.sin(v*20)*u,.05*np.sin(u*3)*(v-.5)*3))
        wing(.24,-.04,1.15,.55,-.12,'#6a5a48');wing(-.02,-.24,.85,-.1,-.72,'#54473a')
        s.ball((q*.72,.135,.18),(.13,.012,.13),'#e8d9a8',.05,8);s.ball((q*.72,.142,.18),(.085,.012,.085),'#141010',0,8);s.ball((q*.72,.15,.18),(.035,.01,.035),'#c23a1e',.4,6);[s.cone((q*.06,.07,.2-.06*i),(q*(1.1-.1*i),.12,.5-.32*i),.012,'#2c241d',4,r2=.004) for i in range(4)]
    for t in range(140): v=R.normal(0,1,3);v/=np.linalg.norm(v);c=V(0,0,.05)+v*V(.115,.115,.165);s.on('body').cone(c,c+v*.05+V(0,0,-.03),.006,['#cbb996','#a4906f'][t%2],3)
    return s
@reg
def bloodwasp():
    s=Sculpt('bloodwasp','tar',tint='#7c1c14',tris=12000,rig='moth',fly=1);s.k=.02;s.bone('body',None,V(0,0,0));s.bone('wingL','body',V(.08,.1,.02));s.bone('wingR','body',V(-.08,.1,.02));s.bone('head','body',V(0,.02,.22));s.on('body').ell((0,.02,.03),(.13,.13,.17));s.cap((0,0,-.12),(0,-.02,-.22),.025,k=.02);[s.ell((0,-.05-.045*i,-.3-.085*i),(.13-.016*abs(i-1.5),.13-.016*abs(i-1.5),.07),k=.012,c='#1a0906' if i%2 else '#b0271a') for i in range(5)];s.cone((0,-.26,-.68),(0,-.38,-.92),.022,'#0d0605',7);s.on('head').ell((0,.02,.25),(.1,.1,.075));[s.ball((q*.075,.05,.27),(.045,.07,.05),'#190303',.0,8) for q in(-1,1)];[s.path([(q*.05,-.05,.3),(q*.09,-.12,.36),(q*.015,-.15,.38)],.02,.007,k=.008,c='#0d0605') for q in(-1,1)]
    for q in(-1,1):
        s.on('head').path([(q*.03,.09,.3),(q*.1,.24,.38),(q*.2,.22,.52)],.009,.004,k=.006,c='#0d0605');s.on('body');[s.path([(q*.09,-.07,.12-.1*i),(q*.3,.03,.12-.16*i),(q*.36,-.32,.14-.22*i)],.017,.006,k=.01,c='#3a0d08') for i in range(3)];s.on('wingL' if q>0 else 'wingR');s.sheet([(q*.05,.12,.08),(q*1.,.2,.22),(q*1.02,.18,-.08),(q*.05,.11,-.02)],'#a8623f',.12,0,8,4,lambda u,v:V(0,.03*np.sin(u*3),0));s.sheet([(q*.05,.11,-.02),(q*.7,.16,-.12),(q*.66,.15,-.34),(q*.05,.1,-.1)],'#a8623f',.12,0,8,4)
    return s
@reg
def smiler():
    s=Sculpt('smiler','tar',tint='#020203',tris=5000,h=.014,rig='float',dark=1);s.k=.08;s.bone('body',None,V(0,1.2,0));s.bone('head','body',V(0,1.7,0));s.on('body');[s.cap((.1*np.sin(i*2),1.6,-.1),(.35*np.sin(i*2.4),.3+.3*np.sin(i*5),-.25+.12*np.cos(i*3)),.13,.03) for i in range(9)];s.on('head').ell((0,1.7,-.12),(.24,.27,.17))
    for q in(-1,1): s.ball((q*.105,1.78,.07),(.036,.042,.02),'#ffffff',1,10)
    n=17
    for i in range(n):
        a=(i/(n-1)-.5)*2;x=a*.2;y=1.565+.095*a*a;z=.085-.09*a*a;hh=.036*(1-.5*a*a);s.cone((x,y+hh*1.05,z),(x,y+.003,z+.008),.0145,'#fbfbf4',5,1,r2=.006);s.cone((x,y-hh*1.05,z),(x,y-.003,z+.008),.0135,'#fbfbf4',5,1,r2=.005)
    return s
@reg
def clump():
    s=Sculpt('clump','flesh','skin',tint='#a86d5c',tris=20000,rig='limbs');s.k=.05;s.bone('body',None,V(0,.7,0));s.on('body').ell((0,.7,0),(.34,.32,.34));[s.ell(V(0,.7,0)+R.normal(0,.17,3),.1+.1*R.random(),k=.06) for i in range(14)];s.ell((0,.72,.34),(.14,.11,.14),op=1,k=.03,c='#1d0303')
    for r_,z in((.13,.33),(.1,.27)): [s.cone((np.cos(a)*r_,.72+np.sin(a)*r_*.8,z),(np.cos(a)*r_*.5,.72+np.sin(a)*r_*.4,z+.05),.012,'#dccb9c',5) for a in np.linspace(0,6.28,17)]
    for i in range(14):
        g=(i+.5)/14;ph=np.arccos(1-2*g);th=2.4*i;d=V(np.sin(ph)*np.cos(th),np.cos(ph)*.9,np.sin(ph)*np.sin(th));
        if d[2]>.8: d[2]=.2;d/=np.linalg.norm(d)
        A=V(0,.7,0)+d*.28;E=A+d*.34+V(0,.12,0);W=E+d*.2+V(.1*np.sin(i),-.26+.1*np.cos(i),.05);W[1]=max(.05,W[1]);s.meta.setdefault('tips',[]).append([float(q) for q in W]);s.bone(f'legA{i}','body',A);s.bone(f'legB{i}',f'legA{i}',E);c='#b98a78' if i%2 else '#8f5a4c';s.on(f'legA{i}').cap(A,E,.06,.036,c=c,m=1).ell(E,.04,c=c,m=1);s.on(f'legB{i}').cap(E,W,.035,.022,c=c,m=1);f=W-E;f/=np.linalg.norm(f);v=np.cross(f,[0,1,.2]);v/=np.linalg.norm(v);s.ell(W+f*.03,.034,k=.02,c=c,m=1);[s.path([W+f*.05+v*(t-1.5)*.02,W+f*.11+v*(t-1.5)*.035,W+f*.15+v*(t-1.5)*.03-V(0,.03,0)],.0105,.007,k=.009,c=c,m=1) for t in range(4)]
    return s.wrinkle(.008,28,29)
@reg
def amalgam():
    s=Sculpt('amalgam','flesh',tint='#9a6558',tris=22000,rig='limbs');s.k=.07;s.bone('body',None,V(0,.95,0));s.on('body').ell((0,.75,0),(.5,.5,.42));s.ell((0,1.35,.05),(.36,.45,.3));[s.ell(V(0,1.,0)+R.normal(0,.27,3),.1+.13*R.random()) for i in range(20)]
    s.bone('head','body',V(0,1.6,.2));s.bone('jaw','head',V(0,1.6,.3))
    for (x,y,z,sc,ry) in((0,1.7,.3,1.5,0),(.36,1.3,.26,1.2,.6),(-.36,1.15,.3,1.25,-.5),(.12,.92,.42,1.1,.1),(-.12,1.4,.34,1.,-.2)):
        s.cap((x*.4,y-.25,0),(x,y-.03,z-.08),.17*sc/1.3,.085*sc,k=.1)
        f0=len(s.prims);h0=len(s.hard);B=dict(HC=V(0,0,0),hr=sc);sb=list(s.bones);M=rotm(.05,ry,x*.6);graft(s,dict(mix=base(['male','female'][int(x*10)%2],['old','young'][int(y*10)%2],'average','min'),H=1.8,tone=['#b08a78','#a97e70','#c09a88','#9a7468'][int(abs(x)*10)%4],vein=.7,hollow=1,teeth_s=1.4,warpfn=jaw_drop(.035),eye='#e2dcc8',iris='#1a0505',eye_e=.08,dirt=.6,seed=int(y*30),lips='#5a2420'),lambda X,B:(X[:,1]>B['N']['neck'][1]+.05)&(X[:,2]>B['N']['head'][2]-.03),M,V(x,y,z),sc,'head' if y>1.5 else 'body','jaw');f0=len(s.prims);h0=len(s.hard);o=V(x,y,z);b=s.bi('head') if y>1.5 else 0
        for i in range(f0,len(s.prims)):
            t,P,bb,k,op,c,_,m,w=s.prims[i];P=P.copy()
            if t==0: P[:3]=M@P[:3]+o;P[3:6]=M@P[3:6]+o;e=max(P[6],P[7]);bb=np.array([np.minimum(P[:3],P[3:6])-e,np.maximum(P[:3],P[3:6])+e])
            else: P[:3]=M@P[:3]+o;P[6:15]=(M@P[6:15].reshape(3,3)).ravel();e=P[3:6].max();bb=np.array([P[:3]-e,P[:3]+e])
            s.prims[i]=(t,P,bb,k,op,c,b,m,w)
        for i in range(h0,len(s.hard)): P,F,c,_,e,m=s.hard[i];s.hard[i]=(P@M.T+o,F,c,b,e,m)
    for i in range(9):
        th=i/9*6.28+.3;d=V(np.cos(th),.1,np.sin(th));A=V(0,.6,0)+d*.38;E=A+d*.38+V(0,.18,0);W=A+d*.7;W[1]=.05;s.meta.setdefault('tips',[]).append([float(q) for q in W]);s.bone(f'legA{i}','body',A);s.bone(f'legB{i}',f'legA{i}',E);s.on(f'legA{i}').cap(A,E,.09,.055);s.on(f'legB{i}').cap(E,W,.052,.032);[s.cap(W,W+d*.14+V(-d[2],0,d[0])*(t-1.5)*.07,.02,.01,k=.02) for t in range(4)]
    return s.wrinkle(.012,20,30)
@reg
def thing7():
    s=Sculpt('thing7','tar','bone',tint='#22333a',tris=26000,h=.036,rig='chain',swim=1);s.k=.4;n=9;prev=None;sc=1
    for i in range(n): z=-1.7*i;b=f'seg{i}';s.bone(b,prev,V(0,0,z));prev=b;s.on(b);w=np.interp(i,[0,1,3,6,8],[1.3,1.6,1.5,.75,.3]);s.ell((0,0,z),(w,w*.85,1.35));s.ell((0,w*.8,z-.2),(.1,.5*w,.5),k=.2)
    s.on('seg0');s.ell((0,-.1,1.1),(1.2,1.05,1.3));s.ell((0,-.35,2.1),(1.05,.55,1.3),op=1,k=.15,c='#2a0a10');[s.cone((np.sin(a)*1.02,-.35+np.cos(a)*.52,1.55+.55*np.cos(a*.5)**2),(np.sin(a)*.8,-.35+np.cos(a)*.12,1.75+.5*np.cos(a*.5)**2),.075,'#e8e2cc',12,m=1) for a in np.linspace(0,6.28,34)]
    for q in(-1,1): [s.ball((q*(.98-.12*j),.45+.16*j,.95-.45*j),.13-.03*j,'#d6ff6a',.9,8) for j in range(3)];s.on('seg2');s.ell((q*2.,-.3,-3.2),(1.1,.09,.65),rot=(0,q*.5,-q*.25),k=.3);s.on('seg0')
    s.path([(0,.9,.9),(0,1.9,1.5),(0,2.1,2.6),(0,1.6,3.2)],.06,.03,k=.08);s.ball((0,1.45,3.25),.17,'#b6fff0',1,9);[s.path([(x,-1.,1.),(x*1.3,-2.2,.7),(x*1.5+.2,-3.4,1.3),(x*1.7,-4.4,.8)],.12,.03,k=.15) for x in(-.7,-.25,.25,.7)];return s.wrinkle(.03,1.6,31)
@reg
def jellyfish():
    s=Sculpt('jellyfish','plastic',tint='#7fb8d8',tris=12000,h=.014,rig='jelly',swim=1,glow=1);s.k=.05;s.bone('body',None,V(0,1.6,0));s.on('body').ell((0,1.7,0),(.55,.42,.55));s.ell((0,1.45,0),(.47,.4,.47),op=1,k=.05,c='#3a6f9a');[s.ell((np.sin(a)*.17,1.82,np.cos(a)*.17),(.1,.06,.1),c='#ff9ad0') for a in np.linspace(0,4.7,4)]
    for i in range(10):
        a=i/10*6.28;p=V(np.sin(a)*.4,1.45,np.cos(a)*.4);s.bone(f't{i}','body',p);s.on(f't{i}').path([p+V(.05*np.sin(t*9+i),-1.35*t,.05*np.cos(t*8+i)) for t in np.linspace(0,1,12)],.018,.004,k=.01,c='#9fd6ee')
    [s.ball((np.sin(a)*.53,1.6,np.cos(a)*.53),.022,'#d0fbff',1,5) for a in np.linspace(0,6.28,17)];return s
@reg
def mushroommaw():
    s=Sculpt('mushroommaw','skin','plastic',tint='#d8cfc0',tris=15000,rig='limbs');s.k=.05;s.bone('body',None,V(0,.7,0));s.bone('head','body',V(0,1.2,0));s.on('body').cap((0,.3,0),(0,1.2,0),.27,.2);s.on('head').ell((0,1.42,0),(.72,.34,.72),c='#8f1f1c',m=1,k=.02);s.ell((0,1.18,0),(.7,.17,.7),op=1,k=.04,c='#e0c8b0');s.cap((0,.9,0),(0,1.3,0),.2,.17,k=.03);[s.ell((np.sin(i*2.4)*.13*(1+i%4),1.7-.045*(i%4)**1.6,np.cos(i*2.4)*.13*(1+i%4)),(.06,.03,.06),c='#efe8da',k=.01,m=1) for i in range(16)]
    s.on('body').ell((0,.86,.25),(.17,.2,.2),op=1,k=.03,c='#3a0709');[s.cone((np.sin(a)*.16,.86+np.cos(a)*.19,.2),(np.sin(a)*.07,.86+np.cos(a)*.09,.3),.02,'#e8dcb4',6) for a in np.linspace(0,6.28,19)];[s.on('head').ball((x,1.2+abs(x)*.05,.42-abs(x)*.35),.028,'#fff3b0',.8,6) for x in(-.26,-.12,.12,.26)]
    for i in range(8): th=i/8*6.28+.4;d=V(np.cos(th),0,np.sin(th));A=V(0,.36,0)+d*.2;E=A+d*.3+V(0,.12,0);W=A+d*.55;W[1]=.02;s.meta.setdefault('tips',[]).append([float(q) for q in W]);s.bone(f'legA{i}','body',A);s.bone(f'legB{i}',f'legA{i}',E);s.on(f'legA{i}').cap(A,E,.06,.04);s.on(f'legB{i}').cap(E,W,.04,.014)
    return s.wrinkle(.006,30,32)
@reg
def window():
    s=Sculpt('window','planks','tar',tint='#cfc6b2',tris=9000,rig='window',still=1);s.k=.006;s.bone('body',None,V(0,1.5,0));s.bone('head','body',V(0,1.55,.0));s.on('body');[s.box((x,1.5,0),(.05,.75,.07),rd=.008) for x in(-.55,0,.55)];[s.box((0,y,0),(.6,.05,.07),rd=.008) for y in(.76,1.5,2.24)];s.box((0,.7,.06),(.68,.03,.14),rd=.01);s.hard.append((np.array([[-.55,.78,-.04],[.55,.78,-.04],[.55,2.22,-.04],[-.55,2.22,-.04]]),np.array([[0,1,2],[0,2,3]]),hexc('#07080c'),0,0,1))
    s.on('head');s.ell((0,1.62,-.0),(.15,.2,.05),c='#010102',m=1,k=.05);s.cap((0,1.45,0),(0,1.2,0),.07,.24,c='#010102',m=1,k=.08);[s.ball((q*.055,1.66,.05),(.022,.03,.01),'#ffffff',1,7) for q in(-1,1)]
    for q,S in((1,'L'),(-1,'R')):
        A=V(q*.25,1.25,0);E=V(q*.42,1.05,.02);W=V(q*.33,.86,.06);s.bone('arm'+S,'body',A);s.bone('fore'+S,'arm'+S,E);s.on('arm'+S).cap(A,E,.045,.035,c='#030304',m=1,k=.03);s.on('fore'+S).cap(E,W,.034,.024,c='#030304',m=1,k=.02);[s.path([W+V((i-1.5)*.022,0,.03),W+V((i-1.5)*.035,.02,.12),W+V((i-1.5)*.04,-.05,.17)],.011,.006,c='#030304',m=1,k=.008) for i in range(4)]
    return s
@reg
def door():
    s=Sculpt('door','panel','flesh',tint='#c49a72',tris=12000,rig='window',still=1);s.k=.008;s.bone('body',None,V(0,1.05,0));s.bone('head','body',V(-.42,1.05,0));s.on('body');[s.box((x,1.1,0),(.05,1.1,.09),rd=.01) for x in(-.5,.5)];s.box((0,2.18,0),(.55,.05,.09),rd=.01);s.hard.append((np.array([[-.46,0,-.06],[.46,0,-.06],[.46,2.14,-.06],[-.46,2.14,-.06]]),np.array([[0,1,2],[0,2,3]]),hexc('#2a0505'),0,0,1))
    s.on('head').box((0,1.07,0),(.45,1.06,.035),rd=.01);[s.box((x,y,.04),(.14,h_,.014),rd=.004,op=1,c='#3a1f10') for x in(-.2,.2) for y,h_ in((.5,.32),(1.55,.4))];s.ball((.36,1.03,.07),.035,'#c9a03a',.05,8);s.ell((0,1.08,.06),(.3,.07,.07),op=1,k=.02,c='#4a0808');[s.cone((x,1.15-x*x*.35,.03),(x,1.07-x*x*.1,.05),.02,'#e4d6ac',6) for x in np.linspace(-.27,.27,13)];[s.cone((x,1.01+x*x*.35,.03),(x,1.09+x*x*.1,.05),.02,'#e4d6ac',6) for x in np.linspace(-.25,.25,12)];[s.ball((q*.12,1.62,.03),(.045,.03,.03),'#ffe28a',.7,8) for q in(-1,1)];[s.ball((q*.12,1.62,.055),(.01,.024,.012),'#0a0402',0,5) for q in(-1,1)]
    s.on('body');[s.cone((-.44,.3+.17*i,-.03),(-.3,.3+.17*i,.03),.025,'#e4d6ac',6) for i in range(11)];[s.cone((.44,.3+.17*i,-.03),(.3,.3+.17*i,.03),.025,'#e4d6ac',6) for i in range(11)];return s
# player avatar: a legless hazmat explorer
@reg
def avatar(): # legless explorer: fitted pressure suit, armoured collar, full-face helmet
    s=Sculpt('avatar','fabric','metal',tris=15000,h=.0065,rig='avatar');HD_=lambda Y,W,N,u:W[:,FIDX+[mb.BN.index('handL'),mb.BN.index('handR')]].sum(1)>.35
    B=mh(s,base('male','young','max','average',k=.6),1.8,dict(f=.96),dict(hand=1.04,f=1.12),tone='#8b9198',blotch=0,dirt=.05,nail='#8b9198',only=HD_,eyes_on=False,tights=lambda X,W,N,u:(X[:,1]>N['hips'][1]-.075*u)&(X[:,1]<N['neck'][1]+.05*u)&(W[:,[mb.BN.index('handL'),mb.BN.index('handR')]].sum(1)<.6),tcol='#f2f2f2',wear=.12,loose=.013,seed=41);N=B['N'];s.skins=[(X,f,bi,bw,np.clip(c*1.0,0,1),0,em) for X,f,bi,bw,c,mt,em in s.skins];e=B['ec'];P=N['hips'];c=N['chest'];K='#1b1d20';G='#8e959b';s.k=.012
    s.on('hips').path([P+V(np.sin(a)*.165,-.03,np.cos(a)*.145+.022) for a in np.linspace(0,6.28,26)],.034,c=K,k=.012);s.ell(P+V(0,-.05,.028),(.168,.055,.145),c=K,k=.02);s.path([P+V(np.sin(a)*.188,-.03,np.cos(a)*.17+.022) for a in np.linspace(0,6.28,26)],.009,c=G,k=.004,m=1);s.ell(P-V(0,.09,-.02),(.135,.1,.115),c=K,k=.03);s.path([P+V(np.sin(a)*.112,-.13,np.cos(a)*.09) for a in np.linspace(0,6.28,24)],.008,c=G,k=.004,m=1);s.ell(P-V(0,.185,0),(.05,.02,.045),c=G,k=.01,m=1)
    s.on('neck').path([N['neck']+V(np.sin(a)*.098,.03,np.cos(a)*.092+.012) for a in np.linspace(0,6.28,24)],.024,c=K,k=.01);s.path([N['neck']+V(np.sin(a)*.09,.058,np.cos(a)*.085+.014) for a in np.linspace(0,6.28,24)],.011,c=G,k=.005,m=1)
    h=e+V(0,.012,-.07);s.on('head').ell(h,(.118,.142,.138),c='#f6f6f6',k=.02);s.ell(h+V(0,-.07,.035),(.088,.078,.095),c='#e9e9e9',k=.03);s.path([h+V(np.sin(a)*.099,.012+.066*np.cos(a),.095-.034*np.sin(a)**2) for a in np.linspace(0,6.28,30)],.0085,c=K,k=.005);s.path([h+V(0,.142*np.cos(a),-.138*np.sin(a)) for a in np.linspace(-.5,2.6,14)],.0095,c=K,k=.006)
    s.hard_visor=1;s.ball(h+V(0,.012,.048),(.106,.078,.1),'#07090b',0,24,1)
    for q in(-1,1): s.cap(h+V(q*.034,-.092,.108),h+V(q*.05,-.1,.148),.026,.026,c=G,k=.005,m=1);s.cap(h+V(q*.05,-.1,.148),h+V(q*.052,-.101,.158),.019,c=K,k=.003);s.cap(h+V(q*.112,-.004,-.012),h+V(q*.13,-.004,-.012),.034,.03,c=K,k=.006)
    s.cap(h+V(.1,.075,.02),h+V(.112,.078,.085),.017,.021,c=K,k=.005);s.ball(h+V(.1125,.078,.103),(.016,.016,.007),'#fff2cc',1,8)
    xz=B['X'];f=xz[(np.abs(xz[:,0])<.05)&(np.abs(xz[:,1]-c[1])<.08),2].max()-c[2]+.022;s.on('chest').box(c+V(0,-.01,f-.055),(.112,.135,.05),rd=.045,c='#3a3d41',k=.03);s.box(c+V(0,.045,f),(.105,.075,.018),rot=(-.12,0,0),rd=.014,c='#dcdcdc',k=.008);s.box(c+V(0,-.075,f+.004),(.085,.03,.016),rd=.01,c=K,k=.006)
    for q in(-1,1):
        s.path([c+V(q*.075,.2,.02),c+V(q*.09,.15,f-.03),c+V(q*.095,.06,f),c+V(q*.085,-.08,f+.005),c+V(q*.13,-.2,f-.06)],.0125,c=K,k=.006);s.path([c+V(q*.075,.2,.0),c+V(q*.1,.12,-.13),c+V(q*.08,-.1,-.13)],.0125,c=K,k=.006);S='L' if q>0 else 'R';s.on('arm'+S).ell(N['arm'+S]+V(q*.022,.012,0),(.062,.068,.07),c='#e4e4e4',k=.012);d=N['hand'+S]-N['fore'+S];s.on('fore'+S).cap(N['hand'+S]-d*.24,N['hand'+S]-d*.02,.052,.046,c=K,k=.008);s.ell(N['fore'+S]+V(q*.006,0,-.022),(.05,.055,.04),c=K,k=.012);s.on('chest')
    s.box(c+V(0,.0,-.165),(.105,.15,.045),rd=.03,c=K,k=.01);[s.cap(c+V(q*.055,.12,-.215),c+V(q*.055,-.12,-.215),.036,c=G,k=.005,m=1) for q in(-1,1)];s.path([c+V(.05,.15,-.2),c+V(.1,.24,-.12),h+V(.07,-.1,.02)],.012,c=K,k=.004);s.meta['plate']=(c+V(0,.045,f+.0245)).tolist();s.meta['eye']=(e+V(0,0,.03)).tolist();return s
def preview(name,data,sz=420):
    from PIL import Image
    X,F,C,N,E=data;ims=[]
    for ry in(.45,-2.2):
        M=rotm(0,ry,0);x=X@M.T;n=N@M.T;lo,hi=x.min(0),x.max(0);c=(lo+hi)/2;sc=sz*.92/max(hi-lo)[...] if False else sz*.92/max((hi-lo)[:2]);im=np.zeros((sz,sz,3))+.16;zb=np.full((sz,sz),-1e9)
        raster(im,zb,((x[:,0]-c[0])*sc+sz/2),(sz/2-(x[:,1]-c[1])*sc),x[:,2],F,C,n,E);ims.append(im)
    return Image.fromarray((np.clip(np.concatenate(ims,1),0,1)**(1/1.5)*255).astype('uint8'))
@njit(cache=True)
def raster(im,zb,sx,sy,sz,F,C,N,E):
    H,W=zb.shape
    for t in range(len(F)):
        a,b,c=F[t];x0,x1,x2,y0,y1,y2=sx[a],sx[b],sx[c],sy[a],sy[b],sy[c];A=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(A)<1e-9: continue
        for i in range(max(0,int(min(y0,y1,y2))),min(H,int(max(y0,y1,y2))+2)):
            for j in range(max(0,int(min(x0,x1,x2))),min(W,int(max(x0,x1,x2))+2)):
                u=((x1-j)*(y2-i)-(x2-j)*(y1-i))/A;v=((x2-j)*(y0-i)-(x0-j)*(y2-i))/A;w=1-u-v
                if u<-1e-6 or v<-1e-6 or w<-1e-6: continue
                z=u*sz[a]+v*sz[b]+w*sz[c]
                if z<=zb[i,j]: continue
                zb[i,j]=z;n0=u*N[a,0]+v*N[b,0]+w*N[c,0];n1=u*N[a,1]+v*N[b,1]+w*N[c,1];n2=u*N[a,2]+v*N[b,2]+w*N[c,2]
                l=.12+.95*max(0.,-.55*n0+.6*n1+.58*n2)+.25*max(0.,.8*n0+.1*n1-.2*n2);e=E[a]
                for k in range(3): im[i,j,k]=(u*C[a,k]+v*C[b,k]+w*C[c,k])*(l*(1-e)+e)
if __name__=='__main__':
    from PIL import Image,ImageDraw
    names=sys.argv[1:] or list(REG);W=4;sz=420;sh=Image.new('RGB',(W*sz*2,((len(names)+W-1)//W)*sz))
    for i,n in enumerate(names):
        p=preview(n,REG[n]().build());ImageDraw.Draw(p).text((6,6),n,fill='yellow');sh.paste(p,(i%W*sz*2,i//W*sz))
    sh.resize((sh.width//2 if len(names)>4 else sh.width,sh.height//2 if len(names)>4 else sh.height)).save('/tmp/monsters.png')
