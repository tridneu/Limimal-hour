"""The little ape who wants a favour: a small long-armed thing in brown and cream fur, without legs, and not quite right. One eye is bigger than the
other, something grows along its back, and it has more teeth than it needs. It wears the player's own skeleton, so it moves the way a player does.
python3 tools/capuchin.py"""
import json,os,sys,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from sculpt import Sculpt,V,OUT
b=open(OUT+'/avatar.bin','rb').read();n=int.from_bytes(b[:4],'little');A=json.loads(b[4:4+n]);SK=[list(x) for x in A['bones']];P0={x[0]:np.array(x[2],float) for x in SK}
NEW={'hips':(0,1.085,.03),'spine':(0,1.17,.03),'chest':(0,1.285,.035),'neck':(0,1.45,.05),'head':(0,1.53,.08),'jaw':(0,1.545,.11)}
for S,q in(('L',1),('R',-1)):NEW.update({'clav'+S:(q*.03,1.405,.05),'arm'+S:(q*.128,1.395,.02),'fore'+S:(q*.262,1.20,.10),'hand'+S:(q*.300,1.045,.325)})
J={k:V(*v) for k,v in NEW.items()};K=.94
def put(k):
    if k in J:return J[k]
    par=next(x for x in SK if x[0]==k)[1];pn=SK[par][0];J[k]=put(pn)+(P0[k]-P0[pn])*(K if k[0]=='f' else .6);return J[k]
for x in SK:put(x[0])
TIP={k:(J[k]+(np.array(v)-P0[k])*K).tolist() for k,v in A['tips'].items() if k in J and k!='neck'};TIP['neck']=[0,1.52,.07]
DARK='#2a1a11';BROWN='#4a2e1c';WARM='#6b4426';CREAM='#d9c49c';FACE='#85705f';PINK='#6f5147';NAIL='#2a2220';BONE='#cfc19a'
s=Sculpt('ape','fur','skin',h=.0034,tris=52000,rig='avatar',furLen=.03);s.bones=[[x[0],x[1],[round(float(t),5) for t in J[x[0]]]] for x in SK];s.cs=.007
u=lambda v:np.array(v,float)/np.linalg.norm(v)
# ---- the body ends where legs would begin: the fur just closes, a little ragged
s.on('hips').ell((0,1.085,.02),(.098,.085,.082),c=BROWN,k=.05).ell((0,1.03,.02),(.07,.05,.06),c=DARK,k=.05)
for i,(x,z) in enumerate([(-.04,.03),(.03,.05),(.045,-.01),(-.02,-.03),(0,.01)]):s.cap((x,1.03,z),(x*1.2,.965-.012*(i%3),z*1.1),.022,.004,c=DARK,k=.03)
s.on('spine').ell((0,1.17,.025),(.094,.085,.08),c=BROWN,k=.05);s.on('chest').ell((0,1.285,.025),(.118,.105,.092),c=BROWN,k=.05).ell((0,1.36,.03),(.125,.075,.078),c=WARM,k=.05)
# cream bib and shoulders, and a bald patch where it has been scratching
s.ell((0,1.33,.085),(.085,.085,.035),c=CREAM,k=.03);s.on('spine').ell((.035,1.19,.090),(.030,.036,.013),c=PINK,m=1,k=.012)
for j in range(5):s.ell((.02+.012*(j%3),1.17+.012*j,.106),(.006,.006,.005),c=PINK,m=1,k=.006)
for S,q in(('L',1),('R',-1)):
    a,e,h=J['arm'+S],J['fore'+S],J['hand'+S];s.on('clav'+S).cap((q*.03,1.395,.035),a,.062,.058,c=CREAM,k=.04);s.on('arm'+S).ell(a,(.062,.06,.056),c=CREAM,k=.04).cap(a,e,.046,.034,c=WARM,k=.03);s.ell((a*.62+e*.38)+V(q*.01,0,0),(.045,.06,.044),c=BROWN,k=.03)
    s.on('fore'+S).cap(e,h,.036,.0235,c=DARK,k=.02).ell(e*.72+h*.28,(.037,.037,.05),c=DARK,k=.025).ell(e-u(h-e)*.008,(.032,.03,.03),c=BROWN,k=.02)
    # ---- hands: bare, long fingered, with dark nails
    fw=u((J['f3a'+S]+J['f4a'+S])/2-h);ac=u(J['f2a'+S]-J['f5a'+S]);bk=np.cross(fw,ac);bk=u(bk if bk[1]>0 else -bk);s.on('hand'+S);s.cap(h-fw*.02,h+fw*.015,.0235,.022,c=DARK,k=.012)
    for k in range(2,6):s.cap(h+fw*.01+ac*.01*(3.5-k),J[f'f{k}a{S}'],.0175,.0125,c=FACE,m=1,k=.012)
    s.ell(h+fw*.04+bk*.014,(.026,.012,.026),c=DARK,k=.012);s.cap(h+fw*.01,J['f1a'+S],.018,.014,c=FACE,m=1,k=.014)
    for k in range(1,6):
        p=[J[f'f{k}{x}{S}'] for x in 'abc']+[V(*TIP[f'f{k}c{S}'])];R=[.0125,.0112,.0098,.0078] if k<5 else [.0108,.0098,.0086,.007]
        for i,x in enumerate('abc'):s.on(f'f{k}{x}{S}').cap(p[i],p[i+1],R[i],R[i+1],c=FACE,m=1,k=.005).ell(p[i],(R[i]*1.13,)*3,c=PINK,m=1,k=.005)
        d=u(p[3]-p[2]);s.cone(p[3]+bk*.0035-d*.006,p[3]+d*.011+bk*.001,.0058,c=NAIL,n=8,r2=.0035,m=1)
# one finger too many
h=J['handR'];d=u(J['f5aR']-h);o=u(J['f5aR']-J['f2aR']);e=J['f5aR']*.45+h*.55+o*.012;s.on('handR').cap(e,e+d*.03+o*.022,.009,.0075,c=FACE,m=1,k=.008).cap(e+d*.03+o*.022,e+d*.055+o*.022,.0075,.0055,c=PINK,m=1,k=.004);s.cone(e+d*.052+o*.022,e+d*.067+o*.021,.005,c=NAIL,n=8,r2=.003,m=1)
# ---- neck and head
s.on('neck').cap((0,1.40,.035),(0,1.52,.06),.07,.066,c=CREAM,k=.05);s.on('head')
s.ell((0,1.605,.068),(.103,.098,.108),c=BROWN,k=.03).ell((0,1.655,.055),(.083,.066,.09),c=DARK,k=.02)        # the dark cap
for q in(1,-1):
    s.ell((q*.074,1.575,.095),(.045,.066,.05),c=CREAM,k=.03).ell((q*.05,1.53,.10),(.045,.04,.05),c=CREAM,k=.03)    # cheeks
    s.ell((q*.108,1.60,.045),(.013,.036,.030),rot=(0,q*.35,0),c=FACE,m=1,k=.010).ell((q*.119,1.60,.052),(.009,.022,.018),rot=(0,q*.35,0),c=PINK,op=1,k=.006)   # ears
    for i in range(5):s.cap((q*.100,1.615+.008*i,.03),(q*(.118+.004*i),1.632+.010*i,.018-.004*i),.006,.001,c=DARK,k=.006)
s.ell((0,1.60,.135),(.068,.058,.045),c=FACE,m=1,k=.016)                                                     # bare face, heart shaped
for q in(1,-1):s.ell((q*.034,1.632,.150),(.034,.022,.022),c=FACE,m=1,k=.016)
s.ell((0,1.642,.166),(.05,.011,.013),c=PINK,m=1,k=.012).ell((.046,1.650,.155),(.022,.010,.012),c=PINK,m=1,k=.010)
s.ell((0,1.552,.172),(.050,.038,.045),c=FACE,m=1,k=.022).ell((0,1.573,.200),(.026,.013,.014),c=PINK,m=1,k=.012)
for q in(1,-1):s.ell((q*.0095,1.5715,.213),(.0042,.006,.006),c='#140a08',op=1,k=.004)
# sockets
s.ell((-.037,1.612,.176),(.021,.018,.018),c='#3a1c16',op=1,k=.008).ell((.040,1.616,.172),(.029,.027,.022),c='#3a1c16',op=1,k=.009)
s.ell((0,1.606,.172),(.0155,.034,.017),c=FACE,m=1,k=.012).ell((-.037,1.594,.168),(.022,.008,.012),c=FACE,m=1,k=.007).ell((.040,1.588,.164),(.028,.009,.012),c=FACE,m=1,k=.007)
# the grin: a slit that goes up further on one side than it should
M=[(-.040,1.545,.188),(-.022,1.537,.208),(0,1.535,.214),(.022,1.538,.209),(.042,1.551,.186),(.055,1.571,.160)]
for i in range(5):s.cap(M[i],M[i+1],.0062,.0066,c='#1a0806',op=1,k=.004)
s.on('jaw').ell((0,1.522,.168),(.041,.020,.036),c=FACE,m=1,k=.014)
for i in range(7):s.cap((-.018+.006*i,1.506,.166),(-.02+.0065*i,1.478-.006*(i%2),.160),.007,.001,c=CREAM,k=.008)
rng=np.random.default_rng(4);M=np.array(M)
def at(t):t=t*5;i=min(4,int(t));return M[i]*(1-t+i)+M[i+1]*(t-i)
for i in range(19):
    t=(i+.5)/19;p=at(t);f=u(p-V(0,1.56,.10));L=.0075+rng.random()*.004+(.006 if i in(4,13) else 0);x=rng.normal(0,.0012,3)
    s.on('head').cone(p-f*.003+V(0,.006,0),p-f*.001+V(0,.006-L,0)+x,.0036,c=BONE,n=6,r2=.0008,m=1)
    if i%4!=1:s.on('jaw').cone(p-f*.005-V(0,.007,0),p-f*.003+V(0,-.007+L*.8,0)-x,.0033,c='#b8a67c',n=6,r2=.0008,m=1)
# eyes: one brown and clever, one too big and pale
def eye(p,r,iris,pup,white):
    p=V(*p);d=u(V(p[0]*.35,.02,1));s.ball(p,r,c=white,n=14,m=1)
    def disc(rad,out,c,e=0):
        a=u(np.cross(d,[0,1,0]));v=np.cross(a,d);T=np.linspace(0,2*np.pi,21)[:-1];z=np.sqrt(max(0,r*r-rad*rad));Q=[rad*k/5 for k in range(1,6)];P=np.array([p+d*(r+out)]+[p+d*(np.sqrt(r*r-q*q)+out)+(a*np.cos(t)+v*np.sin(t))*q for q in Q for t in T]);F=np.array([[0,1+(i+1)%20,1+i] for i in range(20)]+[t for k in range(4) for i in range(20) for t in ([1+k*20+i,1+k*20+(i+1)%20,1+k*20+20+i],[1+k*20+(i+1)%20,1+k*20+20+(i+1)%20,1+k*20+20+i])]);n_=np.cross(P[F[0][1]]-P[0],P[F[0][2]]-P[0]);F=F if n_@d>0 else F[:,::-1];from sculpt import hexc;s.hard.append((P,F,hexc(c),s.cur,e,1))
    disc(r*.78,.0007,iris);disc(r*.80,.0004,'#120a06');disc(r*pup,.0012,'#020101')
    g=p+d*r*.93+V(-.3,.45,.0)*r*.8;s.ball(g,r*.11,c='#ffffff',e=.25,n=5,m=1)
s.on('head');eye((-.037,1.612,.158),.0198,'#5a2f0c',.42,'#2a1c14');eye((.040,1.616,.150),.0272,'#8a8350',.17,'#7d6c60')
for a_,b_ in(((-.056,1.626,.160),(-.018,1.627,.176)),((.016,1.640,.172),(.068,1.638,.152))):s.cap(a_,b_,.0052,.0058,c=PINK,m=1,k=.006)
# what grows on it
for x,y,z,r in((.068,1.566,.135,.0105),(.078,1.551,.118,.0075),(.061,1.545,.142,.006),(.082,1.575,.112,.006),(-.03,1.672,.135,.006)):s.ell((x,y,z),(r,r*.9,r),c=PINK,m=1,k=.006)
for i in range(8):
    t=i/7;y=1.42-.30*t;z=-.062+.028*np.sin(t*3.1)*-1-.004;L=.030*(1-.55*t)+.006*(i%2);s.on('chest' if y>1.24 else 'spine').ell((0,y,z+.014),(.014,.016,.014),c=PINK,m=1,k=.012);s.cone((0,y,z+.006),(.004*(-1)**i,y-.006,z-L),.0088,c=BONE,n=8,r2=.0012,m=1)
s.wrinkle(.0011,95,3,['head','jaw','handL','handR']);s.wrinkle(.002,26,7,['chest','spine','hips','armL','armR'])
s.meta.update(plate=[0,1.20,.135],eye=[0,1.612,.175],tips=TIP);s.build()
