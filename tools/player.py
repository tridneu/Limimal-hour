#!/usr/bin/env python3
"""The surveyor you play as: a clean field suit, moulded gloves and a round helmet with a wrap-around visor, sculpted on the game's own skeleton.
Each part is modelled at the resolution it is seen at (the gloves finest, since they are always in front of you) and then joined into one mesh."""
import numpy as np,json,struct,sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from sculpt import Sculpt,V,evalp,normals,OUT,sd
HERE=os.path.dirname(os.path.abspath(__file__))
SKEL=json.load(open(HERE+'/player_skeleton.json'));J={b[0]:np.array(b[2]) for b in SKEL}
SUIT='#f1f1ee';SEAM='#b9b9b4';DARK='#34393e';RUB='#474d52';PALM='#5a6167';STEEL='#aab0b4';BRASS='#b08a4a'
def unit(v): return v/np.linalg.norm(v)
def part(h,tris,k=.012,tex='fabric'):
    s=Sculpt('part',tex,'metal',h=h,tris=tris);s.bones=[list(b) for b in SKEL];s.k=k;s.dry=1;s.cs=.0016;return s
def dist(s,p): # the blended surface as built so far
    d=1.
    for t,P,bb,k,op,*_ in s.prims:
        q=float(evalp(t,P,np.array([p],float))[0]);
        if op==0: h=max(k-abs(d-q),0)/max(k,1e-5);d=min(d,q)-h*h*k*.25
    return d
def surf(s,o,d,far=.4): # first point met when coming in from outside along -d towards o
    d=unit(np.array(d,float));o=np.array(o,float);t=far
    for _ in range(90):
        q=dist(s,o+d*t)
        if q<.0004:break
        t-=max(q*.8,.0004)
    return o+d*t
def ring(s,o,ax,r,w,n=40,r2=None,**kw): # a round band
    ax=unit(np.array(ax,float));u=unit(np.cross(ax,[0,0,1] if abs(ax[2])<.9 else [1,0,0]));v=np.cross(ax,u);r2=r2 or r
    s.path([o+u*np.cos(a)*r+v*np.sin(a)*r2 for a in np.linspace(0,2*np.pi,n+1)],w,**kw)
def torso():
    s=part(.0042,7600,k=.03);c=V(0,1.32,.045)
    s.on('chest').ell(c,(.158,.185,.112),c=SUIT);s.ell(V(0,1.435,.045),(.135,.09,.09),c=SUIT,k=.05)
    s.on('spine').ell(V(0,1.12,.032),(.138,.17,.104),c=SUIT,k=.06)
    s.on('hips').ell(V(0,.985,.028),(.142,.105,.108),c=SUIT,k=.05)
    for q,S in((1,'L'),(-1,'R')):
        a=J['arm'+S];s.on('clav'+S).cap(V(q*.05,1.475,.05),V(q*.165,1.45,.075),.058,.06,c=SUIT,k=.06);s.on('chest').ell(V(q*.078,1.36,.088),(.075,.07,.055),c=SUIT,k=.05)
        s.on('chest').ell(V(q*.08,1.385,.0),(.08,.1,.06),c=SUIT,k=.05)
        s.on('arm'+S).cap(a+V(-q*.02,.0,0),a+(J['fore'+S]-a)*.3,.064,.057,c=SUIT,k=.055)
    body=s.prims[:]
    # neck seal
    s.on('neck');ring(s,V(0,1.535,.062),(0,1,-.12),.088,.017,c=DARK,k=.006);ring(s,V(0,1.558,.066),(0,1,-.12),.083,.0125,c=RUB,k=.004)
    s.on('neck').cap(V(0,1.5,.06),V(0,1.63,.085),.066,.064,c=RUB,k=.004)
    for y in(1.585,1.6,1.615):ring(s,V(0,y,.076),(0,1,-.12),.063,.0052,c=DARK,k=.004)
    # hem of the suit where the body ends
    s.on('hips');ring(s,V(0,.93,.028),(0,1,0),.122,.017,r2=.092,c=DARK,k=.012);s.ell(V(0,.915,.028),(.118,.045,.09),c=DARK,k=.012);ring(s,V(0,.905,.028),(0,1,0),.102,.0045,r2=.076,c=STEEL,m=1,k=.002)
    b=part(.01,10);b.prims=body
    P=lambda x,y:surf(b,(x,y,.03),(0,0,1));PB=lambda x,y:surf(b,(x,y,.03),(0,0,-1))
    # belt: webbing that hugs the waist, a flat steel buckle and two closed pouches
    s.on('hips');B=[surf(b,(0,1.035,.03),(np.sin(a),0,np.cos(a))) for a in np.linspace(0,2*np.pi,49)]
    for dy in(-.0125,-.004,.0045,.013): s.path([p+V(0,dy,0) for p in B],.0068,c=DARK,k=.004)
    f=P(0,1.035);s.box(f+V(0,0,.006),(.03,.021,.006),rd=.005,c=STEEL,m=1,k=.001);s.box(f+V(0,0,.0125),(.021,.012,.002),rd=.0015,c='#6d7276',m=1,k=.001)
    for a in(-1.02,1.02):
        d=V(np.sin(a),0,np.cos(a));p=surf(b,(0,1.015,.03),d);s.box(p+d*.016,(.034,.036,.019),rot=(0,a,0),rd=.009,c=RUB,k=.004);s.box(p+d*.0185+V(0,.017,0),(.036,.0175,.0205),rot=(0,a,0),rd=.008,c=DARK,k=.001);s.ball(p+d*.0395+V(0,.007,0),.0042,STEEL,0,6,1)
    # front: covered zip, piping over the shoulders, two pleated pockets
    s.on('chest');Z=[P(0,y)+V(0,0,.0005) for y in np.linspace(1.5,1.062,24)];s.path(Z,.0052,c=SEAM,k=.006);s.path([p+V(-.0125,0,-.002) for p in Z],.0022,c=SEAM,k=.003);s.path([p+V(.0125,0,-.002) for p in Z],.0022,c=SEAM,k=.003);s.box(P(0,1.492)+V(0,-.012,.007),(.004,.013,.0022),rd=.0018,c=STEEL,m=1,k=.001)
    for q in(-1,1):
        p=P(q*.078,1.345);n=unit(p-c);ry=np.arctan2(n[0],n[2])*.75;rx=-.06;o=V(np.sin(ry),0,np.cos(ry))
        s.box(p+o*.001,(.037,.043,.0085),rot=(rx,ry,0),rd=.007,c=SUIT,k=.004);s.box(p+o*.0045+V(0,.029,0),(.0392,.0165,.0085),rot=(rx,ry,0),rd=.006,c='#dededa',k=.001);s.ball(p+o*.0135+V(0,.019,0),(.0042,.0042,.0026),STEEL,0,7,1)
        # yoke seam from collar to armpit, front and back
        L=lambda pts,n=26:[(np.interp(t,np.linspace(0,1,len(pts)),[a[0] for a in pts]),np.interp(t,np.linspace(0,1,len(pts)),[a[1] for a in pts])) for t in np.linspace(0,1,n)]
        s.path([P(q*x,y)+V(0,0,.0012) for x,y in L(((.05,1.5),(.085,1.462),(.112,1.425),(.128,1.385),(.133,1.34)))],.0034,c=DARK,k=.003)
        s.path([PB(q*x,y)-V(0,0,.0012) for x,y in L(((.05,1.49),(.09,1.45),(.118,1.405),(.13,1.35)))],.0034,c=DARK,k=.003)
    # name plate
    p=P(0,1.225);s.box(p+V(0,0,.0035),(.104,.034,.0045),rd=.004,c=DARK,k=.001);s.plate=(p+V(0,0,.0092)).tolist()
    # low pack with a rolled top and a handle
    p=PB(0,1.27);s.box(p+V(0,-.02,-.026),(.088,.125,.036),rd=.026,c=RUB,k=.01);s.box(p+V(0,-.055,-.058),(.062,.058,.012),rd=.01,c='#383d42',k=.004);s.cap(p+V(-.07,.115,-.03),p+V(.07,.115,-.03),.026,c=DARK,k=.006)
    for q in(-1,1):s.cap(p+V(q*.045,.115,-.03),p+V(q*.045,.1149,-.0301),.029,c=PALM,k=.002);s.path([PB(q*.07,1.4)+V(0,0,-.002),PB(q*.075,1.46),V(q*.075,1.535,.045),P(q*.085,1.47)+V(0,0,.002)],.0085,c=DARK,k=.004)
    return s
def arm(S):
    q=1 if S=='L' else -1;s=part(.0036,2900,k=.03);A,E,H=J['arm'+S],J['fore'+S],J['hand'+S];d=unit(E-A);f=unit(H-E)
    s.on('arm'+S).cap(A+(E-A)*.16,E,.0585,.0495,c=SUIT);s.on('fore'+S).cap(E,E+(H-E)*.8,.0495,.0415,c=SUIT)
    # cloth gathers above and below the elbow
    s.on('arm'+S)
    for t,w,r in((.60,.0085,.0525),(.74,.0095,.052),(.87,.008,.0505)):ring(s,A+(E-A)*t+V(0,0,.004*np.sin(t*40)),d+V(.12*np.sin(t*50),.1,0),r-.004,w,c=SUIT,k=.016)
    s.on('fore'+S)
    for t,w,r in((.12,.009,.0505),(.25,.0085,.049),(.72,.007,.043)):ring(s,E+(H-E)*t,f+V(.12*np.sin(t*70),.1,0),r-.004,w,c=SUIT,k=.016)
    o=unit(-(unit(A-E)+unit(H-E)));s.ell(E+o*.034,(.036,.042,.03),c=DARK,k=.006)   # elbow pad
    return s
def hand(S):
    q=1 if S=='L' else -1;s=part(.0021,7000,k=.007);E,H=J['fore'+S],J['hand'+S];f=unit(H-E);K={k:(J[f'f{k}a{S}'],J[f'f{k}b{S}']) for k in range(1,6)}
    ac=unit(K[2][0]-K[5][0]);fw=unit((K[3][0]+K[4][0])/2-H);bk=unit(np.cross(fw,ac));bk=bk if bk[1]>0 else -bk
    s.on('hand'+S)
    for k in range(2,6):s.cap(H+fw*.012+ac*(.012*(3.5-k)),K[k][0]-fw*.004,.0185,.0138 if k<5 else .0125,c=RUB,k=.014)
    s.ell(H+(K[3][0]-H)*.55-bk*.004,(.034,.017,.04),rot=None,c=RUB,k=.02) if False else None
    s.cap(H+fw*.02-bk*.007+ac*.012,K[1][0]-bk*.002,.0205,.0165,c=RUB,k=.018);s.cap(H+fw*.03-bk*.011-ac*.016,H+fw*.062-bk*.01-ac*.02,.0145,.012,c=PALM,k=.014)
    R={1:(.0148,.0135,.0112),2:(.0122,.0112,.0094),3:(.0124,.0114,.0095),4:(.012,.011,.0092),5:(.0108,.0098,.0083)};TL={1:.034,2:.043,3:.047,4:.044,5:.035}
    for k,(a,b) in K.items():
        d=unit(b-a);r0,r1,r2=R[k];e=b+unit(d-bk*(.10 if k>1 else 0))*TL[k];m=(b+e)/2
        s.on(f'f{k}a{S}').cap(a,b,r0,r1,c=RUB,k=.007);s.on(f'f{k}b{S}').cap(b,e,r1,r2,c=RUB,k=.004)
        s.ell(b,(r1*1.07,)*3,c=RUB,k=.006);s.ell(m,(r1*1.0,)*3,c=RUB,k=.006)          # joints read as joints
        s.cap(e-bk*r2*.42-d*.012,e-bk*r2*.42,r2*.72,r2*.72,c=PALM,k=.002)             # grippy tip
        if k>1:s.on('hand'+S).ell(a+bk*(r0*.72),(.0085,.0085,.0085),c=DARK,k=.005)    # knuckle
    s.on('hand'+S);M=H+fw*.055+bk*.0165;s.path([K[k][0]+bk*.0115-fw*.004 for k in(2,3,4,5)],.0062,c=DARK,k=.006)
    # gauntlet: strap at the wrist, sleeve of the glove, rolled edge
    s.on('fore'+S).cap(H-f*.078,H-f*.012,.0455,.0315,c=RUB,k=.012);ring(s,H-f*.081,f,.0445,.0056,c=DARK,k=.003);ring(s,H-f*.067,f,.0445,.0026,c=SUIT,k=.0015)
    s.on('hand'+S);
    for t in(-.006,0,.006):ring(s,H-f*(.012+t),f,.0315,.0042,c=DARK,k=.003)
    s.box(H-f*.012+bk*.0355,(.0105,.0035,.0115),rot=(0,np.arctan2(f[0],f[2]),0),rd=.002,c=STEEL,m=1,k=.001);return s
def head():
    s=part(.0036,5600,k=.03);e=V(0,1.6889647795,.1927);h=e+V(0,.014,-.066);s.on('head');R=V(.121,.136,.139)
    s.ell(h,R,c=SUIT);s.ell(h+V(0,-.078,.018),(.098,.066,.108),c=SUIT,k=.05)
    b=part(.01,10);b.prims=s.prims[:]
    D=lambda az,el:V(np.sin(az)*np.cos(el),np.sin(el),np.cos(az)*np.cos(el));S_=lambda az,el:surf(b,h,D(az,el),.3)
    pw=lambda v,p:np.sign(v)*abs(v)**p;AZ,EU,EL=1.12,.40,.36
    def edge(t,k=1.):c,q=np.cos(t),np.sin(t);return AZ*k*pw(c,.72),-.02+(EU if q>0 else EL)*k*pw(q,.8)
    T=np.linspace(0,2*np.pi,73);O=[S_(*edge(t,1.03)) for t in T]
    s.path([p+unit(p-h)*.001 for p in O],.0088,c=DARK,k=.004);s.path([p+unit(p-h)*.0065 for p in O],.0034,c=STEEL,m=1,k=.0015)
    # the visor lies exactly on the shell, a finger's width proud of it
    P=[h+unit(D(0,-.02))*(np.linalg.norm(S_(0,-.02)-h)+.008)];F=[];nr=14;nt=72
    for i in range(1,nr+1):
        for t in T[:-1]:
            a,l=edge(t,i/nr);p=S_(a,l);P.append(p+unit(p-h)*(.004+.0045*(1-(i/nr)**4)))
    for j in range(nt):F.append([0,1+j,1+(j+1)%nt])
    for i in range(nr-1):
        for j in range(nt):a=1+i*nt+j;b2=1+i*nt+(j+1)%nt;F+=[[a,a+nt,b2],[b2,a+nt,b2+nt]]
    F=np.array(F);P=np.array(P);n=normals(P,F);F=F if (n*(P-h)).sum()>0 else F[:,::-1];s.hard.append((P,F,np.array([.035,.04,.045]),s.cur,0,1))
    # crown ridge, lamp on the brow, ear cups with a strap, one round filter at the chin
    s.path([S_(0,a)-V(0,0,0) for a in np.linspace(.72,3.5,22)],.0062,c=SEAM,k=.01)
    p=S_(0,.66);n=unit(p-h);n=unit(n+V(0,-.45,.35));s.cap(p-n*.004,p+n*.021,.0235,.0225,c=DARK,k=.005);ring(s,p+n*.0215,n,.0195,.0036,c=STEEL,m=1,k=.001)
    u=unit(np.cross(n,[1,0,0]));v=np.cross(n,u);c0=p+n*.0225;Q=[c0+n*.0045]+[c0+(u*np.cos(a)+v*np.sin(a))*.0178 for a in np.linspace(0,2*np.pi,25)[:-1]];Fq=np.array([[0,1+i,1+(i+1)%24] for i in range(24)]);Q=np.array(Q);nn=normals(Q,Fq);Fq=Fq if (nn[0]*n).sum()>0 else Fq[:,::-1];s.hard.append((Q,Fq,np.array([1,.96,.84]),s.cur,1,0))
    for q in(-1,1):
        x=S_(q*np.pi/2,-.06);s.cap(x-V(q*.006,0,0),x+V(q*.011,0,0),.031,.0285,c=DARK,k=.004);ring(s,x+V(q*.0125,0,0),(1,0,0),.0205,.0032,c=STEEL,m=1,k=.001);s.path([S_(q*a,.62-.34*abs(a-.0)**1.2*.55) for a in np.linspace(.2,1.52,12)],.0046,c=DARK,k=.003)
    c=surf(b,h+V(0,-.088,0),(0,-.28,1),.3);n=unit(V(0,-.28,1));s.cap(c-n*.01,c+n*.02,.034,.0325,c=DARK,k=.006);ring(s,c+n*.0205,n,.028,.0042,c=STEEL,m=1,k=.001);[s.path([c+n*.0225+V(x,-y,0)+V(0,0,0),c+n*.0225+V(x,y,0)],.0022,c=PALM,k=.001) for x,y in((-.014,.014),(-.007,.0195),(0,.021),(.007,.0195),(.014,.014))]
    s.eye=(e+V(0,0,.03)).tolist();return s
def build(name='avatar',lod=1.):
    T=torso();Hd=head();parts=[T,arm('L'),arm('R'),hand('L'),hand('R'),Hd]
    o=Sculpt(name,'fabric','metal',rig='avatar');o.bones=[list(b) for b in SKEL];o.meta.update(plate=T.plate,eye=Hd.eye)
    # cloth, rubber and metal are meshed apart from each other, so the line where they meet is a real edge and not a blurred colour
    from sculpt import hexc
    cloth=[hexc(c) for c in(SUIT,SEAM,'#dededa')]
    for p in parts:
        all_,hard=p.prims,p.hard;kind=lambda q:2 if q[7]>0 else 0 if any(np.allclose(q[5],c) for c in cloth) else 1
        G=[[q for q in all_ if kind(q)==i] for i in range(3)];big=max(range(2),key=lambda i:len(G[i]) if G[i] else 0);T0=p.tris
        for i,g in enumerate(G):
            if not g:continue
            only=not G[1-i] if i<2 else 0
            p.prims=g;p.hard=hard if i==2 or (i==1 and not G[2]) else [];p.tris=int(T0*lod*(.95 if only else .62 if i==0 else .6 if i==1 else .22));h0=p.h
            if i==2:p.h=min(h0,.0022)
            X,F,bi,bw,C,m,e=p.build();p.h=h0;o.skin(X,F,bi,bw,C,m,e);print(i,len(X),len(F),flush=True)
    r=o.build();print('total',len(r[1]));return r
if __name__=='__main__':build();build('avatar_far',.2)
