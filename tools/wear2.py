"""The rest of the things to wear: epic, legendary, earned."""
from wear import *
from wear import _hood
V3=lambda *a:np.array(a,np.float32)
# ------------------------------------------------------------ epic
@item()
def bowlin():
    """what stands in the fishbowl: pebbles, a plant, a small arch, and the rubber ring it all rests on"""
    c=V3(0,.17,.0)
    def peb(P): a,b,w=cells(P*np.array([1,1.25,1],np.float32),62,4);return a,b,w
    def f(P):
        g=np.maximum(P[:,1]-(.052+.012*noise(P*np.array([1,0,1],np.float32),14,2)),sph(P,c,.1905));g=g-.0;ring=smax(np.abs(sph(P,c,.203))-.0085,np.abs(P[:,1]-.012)-.02,.006);ring=np.maximum(ring,-.012-P[:,1]);ring=U(ring,tor(P,(0,-.004,0),.135,.014))
        a=rot(P,0,.5,0,(.075,.05,-.03));ar=smax(smax(np.hypot(a[:,0],a[:,1]-.004)-.05,.03-np.hypot(a[:,0],a[:,1]-.004),.008),np.abs(a[:,2])-.016,.008)+.004*noise(P,60,5);ar=np.maximum(ar,-.01-a[:,1])
        return U(g,ring,ar)
    def leaves(P):
        d=np.full(len(P),9.,np.float32);r=np.random.RandomState(3)
        for i in range(9): a=i*2.4;h=.07+.06*r.rand();o=V3(-.07+.016*np.cos(a),.05,-.045+.016*np.sin(a));pts=[o+V3(np.sin(t*5+i)*.008+np.cos(a)*.03*t,h*t,np.cos(t*4+i)*.006+np.sin(a)*.03*t) for t in np.linspace(0,1,6)];d=np.minimum(d,tube(P,pts,lambda t:.0052*(1-t*.75)))
        return d
    F=lambda P: np.minimum(f(P),leaves(P))
    def col(P,N,A):
        a,b,w=peb(P);pal=np.stack([hx('#8c3fb0'),hx('#3f8fd0'),hx('#e8e0d0'),hx('#3fb8a0'),hx('#d86ab0')]);c=pal[np.clip((w*5).astype(int),0,4)]*(.72+.4*ss(.02,.22,b-a))[:,None];lv=ss(.0008,-.0004,leaves(P));c=mix(c,mix(hx('#1f6a2c'),hx('#62b848'),fbm(P,70)),lv)
        rg=ss(.0012,-.0006,U(smax(np.abs(sph(P,V3(0,.17,0),.203))-.0085,np.abs(P[:,1]-.012)-.02,.006),tor(P,(0,-.004,0),.135,.014)));a2=rot(P,0,.5,0,(.075,.05,-.03));ar=ss(.002,-.001,smax(smax(np.hypot(a2[:,0],a2[:,1]-.004)-.05,.03-np.hypot(a2[:,0],a2[:,1]-.004),.008),np.abs(a2[:,2])-.016,.008)+.004*noise(P,60,5))*(1-lv);c=mix(c,mix(hx('#8d8677'),hx('#c8bfa8'),fbm(P,50)),ar);c=mix(c,mix(hx('#1c1d20'),hx('#34363b'),fbm(P,80)),rg);return c,.5-.1*rg,0
    bake('bowlin',F,col,3000,(-.22,-.022,-.22),(.22,.2,.22),.002,512,detail=lambda P:.0022*ss(.02,.3,(lambda a,b,w:b-a)(*peb(P)))*ss(.0,.01,leaves(P))*ss(.196,.19,np.hypot(P[:,0],P[:,2]))*ss(.03,.04,P[:,1]),ao=.025)
@item()
def fish():
    def f(P):
        b=ell(P,(0,0,0),(.0105,.0165,.028));b=smin(b,cap(P,(0,0,-.02),(0,0,-.034),.007,.003),.008)
        tl=np.maximum(np.abs(P[:,0])-.0011-.0006,np.maximum(np.abs(P[:,1])-(.004+.62*np.clip(-.03-P[:,2],0,.03)),np.maximum(-.043-.72*np.abs(P[:,1])-P[:,2],P[:,2]+.029)));b=smin(b,tl,.004)
        df=np.maximum(np.abs(P[:,0])-.0011,np.maximum(np.abs(P[:,2]+.002)-.014,np.maximum(P[:,1]-(.027+.25*P[:,2]),-P[:,1])));b=smin(b,df,.003)
        for s in (-1,1): q=rot(P,0,s*.6,s*.5,(s*.009,-.004,.008));b=smin(b,np.maximum(np.abs(q[:,1])-.0009,ell(q,(s*.008,0,-.006),(.0105,.01,.008))),.002);b=smin(b,sph(P,(s*.0085,.003,.0165),.0042),.0015)
        return b
    sc=lambda P: cells(np.stack([P[:,1]*1.0,P[:,2],P[:,0]*.2],1),330,2)
    def col(P,N,A):
        y=P[:,1];a,b,w=sc(P);c=mix(hx('#f0a050'),hx('#f25a10'),ss(-.012,.008,y));c=mix(c,hx('#fff0d8'),ss(-.006,-.014,y)*.8);c=mix(c,hx('#ffd090'),ss(.0,.25,a)*.0+ss(.25,.0,b-a)*.25);fin=ss(.0022,.0012,np.abs(P[:,0]))*np.maximum(ss(-.03,-.036,P[:,2]),ss(.0155,.018,y));c=mix(c,hx('#ffb060'),fin*.7*(.5+.5*np.sin((y*900+P[:,2]*200))));e=np.minimum(*[L(P-V3(s*.0118,.0032,.0175)) for s in (-1,1)]);c=mix(c,hx('#fff8e8'),ss(.0044,.004,e));c=mix(c,hx('#080604'),ss(.0027,.0023,e));return c,.28,0
    bake('fish',f,col,700,(-.03,-.03,-.06),(.03,.036,.034),.0007,256,ao=.008)
@item()
def candle():
    """the cap of wax that has run down over the hood"""
    r=np.random.RandomState(5);D=[(a+r.rand()*.25,.06+.17*r.rand()**1.3,.011+.007*r.rand()) for a in np.linspace(0,6.283,15)[:-1]];D=[(a,l*(.45 if np.cos(a)>.55 else 1),w*1.35) for a,l,w in D]
    def f(P):
        h=hood(P,14);x,z=P[:,0],P[:,2]+.045;a=np.arctan2(x,z);ro=np.hypot(x,z);top=.315;down=np.full(len(P),.045,np.float32)
        for A_,l,w in D: d=np.abs(np.arctan2(np.sin(a-A_),np.cos(a-A_)))*np.maximum(ro,.05);down=np.maximum(down,.05+l*np.exp(-(d/w)**2*1.0))
        y0=top-down;t=.0085+.005*ss(0,.03,P[:,1]-y0)*0+.0045*ss(.02,.0,P[:,1]-y0);d=smax(h-t,-(h+.022),.004);d=smax(d,(y0-P[:,1])*.55,.012);return smin(d,cyl(P,(0,.314,-.045),.056,.012,1,.008),.03)
    def col(P,N,A): c=mix(hx('#e6d8b4'),hx('#f8f0d8'),fbm(P,22));c=mix(c,hx('#c8a86c'),ss(.8,.3,A)*.5);c=mix(c,hx('#6a5a44'),ss(.66,.8,fbm(P,75,3,5))*.35);return c,.33+.12*fbm(P,60),0
    bake('candle',f,col,2600,(-.2,.02,-.24),(.2,.345,.24),.0026,512,detail=lambda P:.0006*fbm(P,45,3),ao=.03)
@item()
def waxpole():
    r=np.random.RandomState(9);D=[(a,.05+.11*r.rand(),.005+.0028*r.rand()) for a in np.linspace(0,6.283,10)[:-1]]
    def f(P):
        b=cyl(P,(0,.1,0),.041,.1,1,.008);b=smax(b,-sph(P,(0,.222,0),.036),.008)+.0012*(noise(P,22)-.5)
        for a,l,w in D: b=smin(b,cap(P,(np.sin(a)*.0405,.193,np.cos(a)*.0405),(np.sin(a)*.0425,.193-l,np.cos(a)*.0425),w*.8,w*1.25),.008)
        return np.minimum(b,tube(P,[(0,.17,0),(0,.2,0),(.002,.21,.001),(.0045,.217,.002)],.0017))
    def col(P,N,A): w=ss(.0026,.0015,np.hypot(P[:,0]-.002,P[:,2]-.001))*ss(.188,.19,P[:,1]);c=mix(hx('#eadcb8'),hx('#fbf4de'),fbm(P,24));c=mix(c,hx('#cfae70'),ss(.8,.3,A)*.45);c=mix(c,hx('#fff2c8'),ss(.15,.2,P[:,1])*.5);c=mix(c,hx('#120c08'),w);return c,.3,0
    bake('waxpole',f,col,1300,(-.06,-.006,-.06),(.06,.224,.06),.0013,512,detail=lambda P:.0005*fbm(P,60,3),ao=.02)
MH=os.environ.get('MH','/tmp/ext/mh/makehuman/data')
@item()
def face2():
    """a face of nobody: an average of six, pale, with eyes that can open and a mouth that can, very rarely, smile"""
    V=[];F=[];g=''
    for l in open(MH+'/3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f' and g=='body': F.append([int(x.split('/')[0])-1 for x in p[1:]])
    V=np.array(V)
    def tg(n,w=1.):
        D=np.zeros_like(V)
        for l in open(f'{MH}/targets/{n}.target'):
            q=l.split()
            if len(q)==4 and q[0][0]!='#': D[int(q[0])]=[float(x)*w for x in q[1:]]
        return D
    for e in ('caucasian','african','asian'):
        for s in ('male','female'): V=V+tg(f'macrodetails/{e}-{s}-young',1/6)
    clo=tg('expression/units/caucasian/eye-left-closure')+tg('expression/units/caucasian/eye-right-closure');smi=tg('expression/units/caucasian/mouth-corner-puller',.85)+tg('expression/units/caucasian/mouth-retraction',.35)+tg('expression/units/caucasian/eyebrows-left-up',.3)+tg('expression/units/caucasian/eyebrows-right-up',.3)
    # only the front of the head, from the hairline to under the chin; what lies inside the mouth goes
    q=V;T=[]
    for f in F: T.append([f[0],f[1],f[2]]);len(f)==4 and T.append([f[0],f[2],f[3]])
    T=np.array(T);hd=V[:,1].max();ey=V[np.unique(np.where(np.abs(clo).sum(1)>.03)[0])];yc=ey[:,1].mean();zc=ey[:,2].max();lip=V[np.unique(np.where(np.abs(smi).sum(1)>.05)[0])]
    c=np.array([0,yc-.32,zc-.55]);d=(V-c)/np.array([.77,1.16,1.25]);inn=(L(d)<1)&(V[:,2]>zc-.95);fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);fn/=np.maximum(L(fn),1e-9)[:,None];T=T[inn[T].all(1)&(fn[:,2]>-.02)]
    # the biggest connected sheet only
    import scipy.sparse as sp;from scipy.sparse.csgraph import connected_components as cc
    G=sp.coo_matrix((np.ones(len(T)*3),(np.r_[T[:,0],T[:,1],T[:,2]],np.r_[T[:,1],T[:,2],T[:,0]])),(len(V),len(V)));_,lb=cc(G,False);big=np.bincount(lb[T[:,0]]).argmax();T=T[lb[T[:,0]]==big]
    u,i=np.unique(T,return_inverse=True);T=i.reshape(-1,3);P=V[u];cl=clo[u];sm=smi[u];S=.088;print('face',len(P),len(T),'eyes at',yc,zc)
    o=np.array([0,yc-.36,zc-.62]);P=(P-o)*S;rim=L((V[u]-c)/np.array([.77,1.16,1.25]));P[:,2]-=.085*np.clip((rim-.72)/.28,0,1)**2;cl=cl*S;sm=sm*S
    # smaller triangles twice, rounded
    def sub(P,T,X):
        E=np.sort(np.r_[T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]],1);e,inv=np.unique(E,axis=0,return_inverse=True);n=len(T);m=len(P)+inv.reshape(3,n).T;A=[np.r_[Q,(Q[e[:,0]]+Q[e[:,1]])/2] for Q in [P]+X];T2=np.r_[np.c_[T[:,0],m[:,0],m[:,2]],np.c_[T[:,1],m[:,1],m[:,0]],np.c_[T[:,2],m[:,2],m[:,1]],np.c_[m[:,0],m[:,1],m[:,2]]];return A[0],T2,A[1:]
    def smooth(P,T,k,n):
        n0=len(P);A=sp.coo_matrix((np.ones(len(T)*6),(np.r_[T[:,0],T[:,1],T[:,2],T[:,1],T[:,2],T[:,0]],np.r_[T[:,1],T[:,2],T[:,0],T[:,0],T[:,1],T[:,2]])),(n0,n0)).tocsr();A.data[:]=1;dg=np.asarray(A.sum(1)).ravel();cnt=sp.coo_matrix((np.ones(len(T)*3),(np.sort(np.c_[np.r_[T[:,0],T[:,1],T[:,2]],np.r_[T[:,1],T[:,2],T[:,0]]],1).T)),(n0,n0)).tocoo();cnt.sum_duplicates();b=np.zeros(n0,bool);e=cnt.data==1;b[cnt.row[e]]=1;b[cnt.col[e]]=1
        for _ in range(n): Q=A@P/dg[:,None];P=np.where(b[:,None],P,P+(Q-P)*k)
        return P
    lowP,lowT,lx=P,T,[cl,sm];hiP,hiT,hX=sub(lowP,lowT,lx);hiP=smooth(hiP,hiT,.35,1);hiP,hiT,hX=sub(hiP,hiT,hX);hiP=smooth(hiP,hiT,.3,2)
    # resting: eyes closed
    lc,ls=lx;P0=(lowP+lc).astype(np.float32);H0=(hiP+hX[0]).astype(np.float32)
    def nrm(P,T): n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);N=np.zeros_like(P);[np.add.at(N,T[:,k],n) for k in range(3)];return N/np.maximum(L(N),1e-12)[:,None]
    n0=nrm(P0,lowT).astype(np.float32);hn=nrm(H0,hiT);tr=cKDTree(H0)
    def f(P): d,i=tr.query(P,k=5,workers=-1);w=1/(d+.0004);w/=w.sum(1,keepdims=True);return (((P[:,None]-H0[i])*hn[i]).sum(-1)*w).sum(1).astype(np.float32)
    ec=[(lowP[np.abs(lc).sum(1)>.0008*1][lambda q:0] if 0 else None)];me=np.abs(lc).sum(1)>.0006;EY=[lowP[me&(lowP[:,0]*s>0)].mean(0) for s in (-1,1)];ms=np.abs(ls).sum(1);Ls=lowP[(ms>.0012)];mo=Ls[Ls[:,1]<EY[0][1]-.03];my=mo[:,1].mean();print('eye centres',EY,'mouth',my)
    pore=lambda P: ss(.3,.05,cells(P,520,2)[0]);line=lambda P: fbm(P*np.array([.5,1,1],np.float32),210,3)
    def col(P,N,A):
        c=mix(hx('#a89d90'),hx('#c6bcae'),fbm(P,34,3));c=mix(c,hx('#c89a90'),ss(.45,.7,fbm(P,26,3,4))*.28);v=ss(.035,0,np.abs(noise(P*np.array([1,.55,1],np.float32),58,7)-.5))*ss(.5,.62,noise(P,24,8));c=mix(c,hx('#8f9ba6'),v*.32)
        for e in EY: q=(P-e.astype(np.float32))/np.array([.03,.019,.05],np.float32);r=L(q);c=mix(c,hx('#a2858c'),ss(1.5,.45,r)*.5);c=mix(c,hx('#5c3c42'),ss(.0016,.0003,np.abs(P[:,1]-(e[1]-.0052-.16*(P[:,0]-e[0])**2/.02*0)))*ss(.0165,.012,np.abs(P[:,0]-e[0]))*ss(.9,.6,r)*.0)
        li=ss(1.25,.8,L((P-V3(0,my+.0005,0))/np.array([.0265,.0105,9],np.float32)));c=mix(c,hx('#b58784'),li*.75);c=mix(c,hx('#6a4448'),ss(.55,.1,A)*.55);c=mix(c,hx('#c8a49c'),ss(1.4,.5,L((P-V3(0,(EY[0][1]+my)/2+.004,.06))/np.array([.018,.02,.05],np.float32)))*.35);return c,.5-.14*li+.1*pore(P),0
    m,t,uv=unwrap(P0,lowT,n0,4,1024);v=P0[m];n=n0[m];big=paint('face2',f,lambda P:f(P)+.00022*pore(P)-.0004*line(P),{'':col},v,n,uv,t,1024,.03,.8,fix=True);off=dict(a=[round(float(x),6) for x in (-lc[m]).ravel()],b=[round(float(x),6) for x in ls[m].ravel()],eye=[[round(float(x),5) for x in e] for e in EY]);write('face2',v,n,uv,t)
    # how every point moves for open eyes and for the smile, as small numbers
    k=max(np.abs(lc).max(),np.abs(ls).max());B=np.round(np.concatenate([-lc[m],ls[m]],1)/k*127).astype(np.int8);open(f'{wb.OUT}/face2m.bin','wb').write(B.tobytes());open(f'{wb.OUT}/face2.js','w').write('export default '+json.dumps(dict(k=round(float(k),6),eye=off['eye'],mouth=round(float(my),5)))+';\n');print('face2:',len(t),'triangles',big//1024,'kB')
# ------------------------------------------------------------ legendary
@item()
def tv():
    c=V3(0,.165,-.005)
    def parts(P):
        body=smax(box(P,c,(.178,.15,.14),.022),-(box(P,(0,.165,.14),(.17,.142,.014),.012)),.002);hump=smin(box(P,(0,.165,-.15),(.13,.11,.05),.03),box(P,(0,.17,-.19),(.06,.055,.02),.015),.02)
        front=box(P,(0,.165,.125),(.1695,.1415,.009),.008);scr=smax(ell(P,(-.032,.168,.13),(.131,.112,.5)),box(P,(-.032,.168,.13),(.122,.102,.09),.045),.01);bez=np.maximum(np.abs(box(P,(-.032,.168,.134),(.126,.106,.5),.045))-.0055,np.abs(P[:,2]-.137)-.0065)
        kn=U(*[U(cyl(P,(.13,y,.146),.0225,.0125,2,.004),box(P,(.13,y,.161),(.0042,.019,.005),.002)) for y in (.245,.187)]);sm=U(*[cyl(P,(.13+a,.149,.139),.0055,.008,2,.002) for a in (-.014,.014)])
        return body,hump,front,scr,bez,kn,sm
    def grill(P): return U(*[box(P,(.13,y,.135),(.023,.0024,.01),.001) for y in np.arange(.062,.132,.0098)])
    def f(P):
        body,hump,front,scr,bez,kn,sm=parts(P);b=U(body,hump,front);b=cut(b,np.maximum(box(P,(-.032,.168,.13),(.1215,.1015,.014),.042),.118-P[:,2]));b=cut(b,grill(P));b=U(b,bez,kn,sm);ft=U(*[cap(P,(a*.12,.02,d),(a*.135,-.014,d+.01*np.sign(d)),.0095,.0068) for a in (-1,1) for d in (-.085,.085)]);an=U(cyl(P,(0,.318,-.03),.034,.008,1,.005),sph(P,(0,.326,-.03),.019));v=U(*[box(P,(x,.165,-.2),(.004,.07,.03),.002) for x in np.arange(-.1,.11,.025)]);return U(b,ft,an)
    def col(P,N,A):
        body,hump,front,scr,bez,kn,sm=parts(P);q=P.copy();q[:,0]*=.05 if 0 else .12;q2=np.stack([P[:,1]+.006*noise(P,11,2)+.004*noise(P,26,3),P[:,2]*.03,P[:,0]*.03],1);g=fbm(q2,150,4);ring=.5+.5*np.sin(g*30+P[:,1]*160);w=mix(hx('#4a2712'),hx('#8a5228'),g*.75+.25*ring);w=mix(w,hx('#b88450'),wear(A,N,P,60)*.55);c=w;k=np.zeros(len(P),np.float32);ro=.34+.22*fbm(P,50)
        d=np.minimum(front,bez)-.0006;m=ss(.0006,-.0004,np.minimum(d,np.maximum(hump,body*0-.0)*0+np.where(P[:,2]<-.148,-.01,9.)));bl=mix(hx('#1a1917'),hx('#33302c'),fbm(P,70));bl=mix(bl,hx('#8a8478'),wear(A,N,P,90,3)*.4);c=mix(c,bl,m);me=ss(.0008,-.0003,np.minimum(np.minimum(kn,sm),np.maximum(np.abs(bez)-.0008,np.abs(P[:,2]-.143)-.0012)));c=mix(c,mix(hx('#b8a070'),hx('#e0cc98'),fbm(P,60)),me);tk=ss(.0012,.0006,np.abs(np.hypot(P[:,0]-.13,P[:,1]-np.where(P[:,1]>.216,.245,.187))-.0265))*ss(.45,.55,.5+.5*np.cos(12*np.arctan2(P[:,0]-.13,P[:,1]-np.where(P[:,1]>.216,.245,.187))))*(1-me)*ss(.132,.1335,P[:,2])*ss(.14,.139,P[:,2]);c=mix(c,hx('#d8d0b8'),tk);du=ss(.3,.9,N[:,1])*ss(.4,.7,fbm(P,30,3,6));c=mix(c,hx('#a89a84'),du*.4);return c,np.where(me>.5,.3,ro)*(1-m*.0)+.25*du,0
    bake('tv',f,col,3800,(-.195,-.026,-.22),(.195,.35,.175),.0021,1024,detail=lambda P:.0004*fbm(np.stack([P[:,1],P[:,2]*.03,P[:,0]*.03],1),300,3)*ss(.13,.12,P[:,2]),ao=.045)
@item(me=1)
def tvrod():
    f=lambda P: U(cap(P,(0,0,0),(0,.085,0),.0034),cap(P,(0,.08,0),(0,.16,0),.0025),cap(P,(0,.155,0),(0,.23,0),.0017),sph(P,(0,.232,0),.0048))
    bake('tvrod',f,lambda P,N,A:(mix(hx('#aeb2b4'),hx('#dfe2e4'),fbm(P,120)),.2,1.),260,(-.008,-.008,-.008),(.008,.242,.008),.0008,64,ao=.004,info=dict(me=.9))
@item(me=1)
def jarlid():
    """lid, wire clasp and the rim the glass stands in"""
    def f(P):
        a=np.arctan2(P[:,0],P[:,2]);r=np.hypot(P[:,0],P[:,2])+.0016*np.cos(a*46)*ss(.282,.286,P[:,1])*ss(.312,.308,P[:,1]);q=np.stack([r,P[:,1]],1);d=np.abs(q-V3(0,.2975).astype(np.float32)[:2] if 0 else q-np.array([0,.2975],np.float32))-np.array([.148,.0165],np.float32)+.005;l=L(np.maximum(d,0))+np.minimum(d.max(1),0)-.005;l=cut(l,cyl(P,(0,.283,0),.141,.012,1,.002));l=smin(l,tor(P,(0,.314,0),.11,.004),.004);rim=U(tor(P,(0,-.004,0),.146,.0115),cut(cyl(P,(0,.006,0),.158,.014,1,.005),cyl(P,(0,.014,0),.149,.016,1,.002)));return U(l,rim,cyl(P,(0,-.011,0),.147,.0035,1,.002))
    def col(P,N,A): r=ss(.52,.72,fbm(P,30,4,2)+.3*(.9-A));c=mix(hx('#a8a69c'),hx('#cfcabc'),fbm(P,40));c=mix(c,mix(hx('#5a2c14'),hx('#a05a28'),fbm(P,90,3,3)),r);return c,.3+.5*r,1-r
    bake('jarlid',f,col,2400,(-.168,-.02,-.168),(.168,.326,.168),.0017,512,detail=lambda P:.0009*ss(.5,.7,fbm(P,110,3,4)),ao=.02,info=dict(me=.75))
# ------------------------------------------------------------ earned
@item()
def mask():
    cz=lambda P: (P-V3(0,.15,.09))/np.array([.122,.152,.15],np.float32)
    def shell(P):
        q=P.copy();b=ell(P,(0,.15,.085),(.124,.152,.158));b=smin(b,ell(P,(0,.145,.232),(.014,.045,.013)),.03);b=smin(b,ell(P,(0,.205,.222),(.07,.016,.02)),.03)
        for s in (-1,1): b=smax(b,-ell(P,(s*.046,.172,.252),(.033,.021,.022)),.02)
        b=smax(b,-ell(P,(0,.085,.252),(.045,.01,.018)),.02);return b
    sh2=shell
    def crack(P):
        q=P+.012*(np.stack([noise(P,30,1),noise(P,30,2),noise(P,30,3)],1)-.5);q=q.copy();q[:,2]*=.3;a,b,w=cells(q,19,6);m=ss(.34,.62,noise(P,13,4)+.25*ss(.0,.1,np.abs(P[:,0]-.05)*0+P[:,0]));return ss(.05,.0,b-a)*m,(b-a)
    def f(P): d=shell(P);h=smax(smax(d,-(d+.0075),.002),.168-P[:,2]-.35*np.abs(P[:,1]-.15),.006);c,_=crack(P);miss=sph(P,(.098,.262,.17),.026)+.01*noise(P,60,4);return smax(h,-miss,.002)+.0016*c
    def col(P,N,A): c,_=crack(P);d=shell(P);c0=mix(hx('#d9d3c6'),hx('#f2eee4'),fbm(P,28,4));c0=mix(c0,hx('#a99c86'),ss(.55,.75,fbm(P,18,4,5))*.45);c0=mix(c0,hx('#8c7c68'),ss(.85,.35,A)*.55);c0=mix(c0,hx('#120d0a'),c);i=ss(-.0045,-.0062,d);c0=mix(c0,hx('#3a322a'),i);return c0,.34+.25*fbm(P,70),(1-c)*(1-i)
    bake('mask',f,col,2800,(-.145,-.02,.03),(.145,.32,.265),.0019,1024,detail=lambda P:-.0016*crack(P)[0]+.0003*fbm(P,160,3),ao=.03)
@item(me=1)
def ghelm():
    def sh(P):
        x,y,z=P.T;b=smin(ell(P,(0,.205,0),(.158,.15,.205)),box(P,(0,.09,.005),(.15,.11,.19),.13),.05);b=smin(b,ell(P,(0,.15,.19),(.022,.15,.035)),.03);return b
    def slits(P): return U(*[box(rot(P,0,0,s*.1,(s*.06,.182,.2)),(0,0,0),(.047,.0085,.09),.006) for s in (-1,1)],*[cap(P,(s*(.03+.021*i),.1-.02*j,.1),(s*(.03+.021*i),.1-.02*j,.3),.0048) for s in (-1,1) for i in range(3) for j in range(3)])
    def crack(P):
        q=P+.016*(np.stack([noise(P,24,1),noise(P,24,2),noise(P,24,3)],1)-.5);a,b,w=cells(q,13,2);m=ss(.42,.6,noise(P,8,6));return ss(.045,.005,b-a)*m
    ridge=lambda P: U(np.maximum(np.abs(P[:,0])-.007,np.abs(sh(P)-.004)-.006),np.maximum(np.abs(P[:,1]-.222-.02*np.abs(P[:,0])/.1)-.0065,np.abs(sh(P)-.003)-.005),np.maximum(np.abs(P[:,1]+.006)-.011,np.abs(sh(P)-.003)-.0055))
    riv=lambda P: U(*[sph(P,(np.sin(a)*.1535,.222,np.cos(a)*.197+.0),.0062) for a in np.linspace(0,6.283,25)[:-1]])
    def f(P): d=sh(P);h=np.maximum(d,-.018-P[:,1]);h=U(h,np.maximum(ridge(P),-.018-P[:,1]),np.maximum(riv(P),np.abs(d)-.012));h=smax(h,-np.maximum(slits(P),-(d+.02)),.002);return h
    def col(P,N,A):
        k=crack(P);sc=ss(.04,0,np.abs(noise(P*np.array([6,1,1],np.float32),40,5)-.5))*ss(.5,.65,fbm(P,14,2,3));c=mix(hx('#a8741c'),hx('#e8b84a'),fbm(P,18,4)*.6+.4*A);c=mix(c,hx('#f6dc90'),wear(A,N,P,40)*.5);c=mix(c,hx('#7c5416'),sc*.45);c=mix(c,hx('#3a2410'),ss(.7,.2,A)*.7);c=mix(c,hx('#ffe08a'),ss(.3,.75,k));i=ss(-.0075,-.011,sh(P))*ss(.0,-.01,-P[:,1]-.01);c=mix(c,hx('#1a1008'),i*(1-k));return c,.24+.28*fbm(P,46)+.2*sc,(1-ss(.2,.6,k))*(1-i)
    bake('ghelm',f,col,3800,(-.19,-.03,-.235),(.19,.38,.25),.0023,768,detail=lambda P:-.0026*crack(P)-.0006*ss(.55,.75,noise(P,70,4)),ao=.03,info=dict(me=.85))
@item()
def lantern():
    def f(P):
        b=U(cyl(P,(0,.01,0),.034,.01,1,.004),cyl(P,(0,.026,0),.022,.008,1,.003),cyl(P,(0,.116,0),.027,.006,1,.003),lathe(P,[(0,.12),(.03,.12),(.031,.124),(.013,.14),(.012,.15),(0,.152)])-.0008);b=U(b,*[cap(P,(np.sin(a)*.03,.018,np.cos(a)*.03),(np.sin(a)*.03,.118,np.cos(a)*.03),.0021) for a in np.linspace(0,6.283,5)[:-1]],tor(P,(0,.066,0),.0305,.0018));arc=[(np.sin(a)*.033,.128+.058*np.cos(a),0) for a in np.linspace(-1.9,1.9,15)];return U(b,tube(P,arc,.0017),cyl(P,(0,.038,0),.009,.007,1,.002))
    def col(P,N,A): r=ss(.5,.7,fbm(P,60,4,2)+.3*(.9-A));c=mix(hx('#3d4a3e'),hx('#566a56'),fbm(P,50));c=mix(c,mix(hx('#5c2f16'),hx('#9a5a2a'),fbm(P,120,3)),r*.8);c=mix(c,hx('#b9b9ae'),wear(A,N,P,90,5)*.4);return c,.42+.35*r,0
    bake('lantern',f,col,2200,(-.045,-.004,-.045),(.045,.194,.045),.001,512,detail=lambda P:.0004*fbm(P,160,3),ao=.015)
@item(me=1)
def crown():
    o=V3(0,.245,-.04);E=np.array([.131,1,.146],np.float32)
    def f(P):
        q=P-o;q=rot(q,-.16);a=np.arctan2(q[:,0]/.131,q[:,2]/.146);r=np.hypot(q[:,0]/.131,q[:,2]/.146);d=np.abs(r-1)*.138-.0042;y=q[:,1];n=8;s=(a/(6.28318/n)+.5)%1-.5;u=s*6.28318/n*.138;big=np.where(np.abs((a/(6.28318/n)+.5)//1)%2<1,1.,0.);hh=.056+.03*big
        # every point of it is a small door
        dr=np.maximum(np.abs(u)-.0235,y-hh);top=np.hypot(u,y-hh)-.0235;door=np.maximum(np.minimum(dr,top),-.004-y);band=np.abs(y-.008)-.0165;out=np.minimum(door,band);kh=np.minimum(np.hypot(u,y-hh+.006)-.0062,np.maximum(np.abs(u)-.003-.12*np.clip(hh-.006-y,0,.03),np.maximum(y-hh+.006,hh-.03-y)));out=np.maximum(out,-kh);e=np.maximum(np.abs(r-1)*.138-.0068,np.minimum(np.abs(y+.006),np.abs(y-.022))-.0032);rv=np.hypot(np.hypot(u,y-.008),(r-1)*.138-.004)-.0055;return U(smax(out,d,.0015),e,rv)
    def col(P,N,A): r=ss(.56,.76,fbm(P,46,4,2)+.3*(.88-A));c=mix(hx('#2a2b2e'),hx('#4c4e54'),fbm(P,34));c=mix(c,hx('#9ea2a8'),wear(A,N,P,80)*.55);c=mix(c,mix(hx('#4a2110'),hx('#8a4620'),fbm(P,110,3,3)),r*.75);return c,.36+.3*r,1-r*.9
    bake('crown',f,col,3600,(-.165,.2,-.215),(.165,.39,.14),.0016,512,detail=lambda P:.0009*ss(.45,.75,noise(P,60,3))+.0004*fbm(P,180,2),ao=.02,info=dict(me=.7))
@item()
def cat():
    """the sitting cat, from its own sculpture, at a twelfth of its size"""
    K=.083;o=V3(0,.302,-.05)
    TP=np.array([[.05,.3,-.8],[.5,.17,-1.05],[.93,.14,-.72],[1.08,.14,-.15],[.98,.14,.4],[.7,.14,.8],[.33,.15,.98]])
    from scipy.interpolate import CubicSpline
    u=np.r_[0,np.cumsum(np.sqrt(L(np.diff(TP,axis=0))))];TP=CubicSpline(u,TP)(np.linspace(0,u[-1],17))
    def tail(P): return tube(P,TP.astype(np.float32),lambda t:.125-.025*t)
    def eyeo(M): a=.24;dx=M[:,0]-.188;dy=M[:,1]-2.035;return ell(np.stack([dx*np.cos(a)+dy*np.sin(a),-dx*np.sin(a)+dy*np.cos(a),M[:,2]],1),(0,0,.72),(.112,.083,.17))
    def g(P):
        M=P.copy();M[:,0]=np.abs(M[:,0]);d=ell(M,(0,.56,-.36),(.6,.6,.62));d=smin(d,ell(M,(0,1.02,.02),(.43,.68,.42)),.3);d=smin(d,ell(M,(0,1.5,.16),(.31,.36,.31)),.22);d=smin(d,ell(M,(.42,.44,-.12),(.27,.43,.47)),.12);d=smin(d,cap(M,(.2,1.02,.24),(.185,.14,.42),.175,.115),.12)
        p=ell(M,(.185,.1,.5),(.145,.115,.19))
        for c,q in (((.105,.085,.64),(.05,.07,.075)),((.185,.09,.67),(.052,.075,.075)),((.265,.085,.64),(.05,.07,.075))): p=smin(p,ell(M,c,q),.035)
        d=smin(d,p,.06);p=ell(M,(.47,.1,.3),(.14,.115,.27))
        for c,q in (((.4,.085,.53),(.048,.065,.07)),((.475,.09,.56),(.05,.07,.07)),((.55,.085,.53),(.048,.065,.07))): p=smin(p,ell(M,c,q),.035)
        d=smin(d,p,.06);d=smin(d,tail(P),.05);h=ell(M,(0,2.,.32),(.455,.385,.4));h=smin(h,ell(M,(.2,1.87,.46),(.2,.17,.2)),.14);h=smin(h,cap(M,(0,2.12,.6),(0,1.94,.75),.09,.07),.12);h=smin(h,ell(M,(.075,1.835,.715),(.105,.085,.11)),.05);h=smin(h,ell(M,(0,1.755,.67),(.085,.06,.09)),.05)
        E=M.copy();E[:,2]=(M[:,2]-.27)*2;e=cap(E,(.27,2.2,0),(.375,2.6,0),.2,.018)*.62;inn=cap(E,(.275,2.2,.17),(.365,2.52,.12),.15,.01)*.62;h=smin(h,np.maximum(-inn,e),.07);h=np.maximum(h,-eyeo(M));h=smin(h,ell(M,(0,1.912,.812),(.055,.036,.04)),.018);d=smin(d,h,.16);d=np.minimum(d,sph(M,(.171,2.035,.576),.14));return np.maximum(d,.008-P[:,1])
    lo=lambda P:(P-o)/K
    f=lambda P: g(lo(P).astype(np.float32))*K
    def white(p):
        m=np.abs(p[:,0]);w=1-ss(.1,.24,L((p-np.stack([np.sign(p[:,0])*.06,m*0+1.82,m*0+.74],1))*np.array([.85,1,.7])));w=np.maximum(w,(1-ss(.16,.36,m+np.where(p[:,1]<1,.06,0)))*ss(.12,.34,p[:,2])*ss(1.86,1.7,p[:,1])*ss(.2,.7,p[:,1]));w=np.maximum(w,ss(.3,.17,p[:,1])*ss(.1,.3,p[:,2])*(1-ss(.62,.68,m)));w=np.maximum(w,(1-ss(0,.05,m-.012-.25*(p[:,1]-1.98)**2))*ss(.45,.6,p[:,2])*(p[:,1]>1.85)*ss(2.2,2.08,p[:,1]));return np.maximum(w,ss(.62,.5,L(p-V3(.2,.15,1.2)))*(p[:,1]<.32)*(p[:,2]>.8))
    def stripes(p,n):
        m=np.abs(p[:,0]);y,z=p[:,1],p[:,2];tl=(y<.36)&(np.hypot(p[:,0],z+.1)>.83);a=np.sin(np.arctan2(z,p[:,0])*11+n*.8);b=mix(np.sin((y*1.1+z*.75)*23+n*1.3)*ss(.2,.3,m),np.sin(m*44+n*1.1+.6),ss(2.12,2.2,y));c=np.sin(y*27+n*1.6);d=np.sin((y*.95-z*.55)*15.5+n*2.6);return ss(.05,.62,np.where(tl,a,np.where(y>1.72,b,np.where((z>.22)&(y<1.05),c,d))))
    fur=lambda P: fbm(P*np.array([1,.3,1],np.float32),620,2)*.6+fbm(P*np.array([1,.4,1],np.float32),260,2,3)*.4
    def mk(cA,cB,cW,st,nose,iris):
        G=lambda c:np.array(c,np.float32)**(1/2.2)
        def col(P,N,A):
            p=lo(P);M=p.copy();M[:,0]=np.abs(M[:,0]);n=noise(p,2.2,1)*2;q=fur(P);c=mix(G(cA),G(cB),stripes(p,n)*.85*st);c=mix(c,G(cW),white(p));c=c*(.72+.5*q)[:,None];ie=ss(.0,-.03,cap(np.stack([M[:,0],M[:,1],(M[:,2]-.27)*2],1),(.275,2.2,.17),(.365,2.52,.12),.16,.02))*(M[:,1]>2.2);c=mix(c,G(nose)*.9,ie*.7);c=mix(c,G(nose),ss(1.25,1,L((p-V3(0,1.912,.812))/np.array([.055,.036,.04],np.float32))));c=mix(c,G(nose)*.35,ss(.012,.004,np.abs(p[:,0]))*ss(.72,.74,p[:,2])*ss(1.79,1.8,p[:,1])*ss(1.885,1.875,p[:,1]));e=sph(M,(.171,2.035,.576),.14);ey=ss(.004,.001,np.abs(e))*(eyeo(M)<.002)*(p[:,2]>.5);r=np.hypot(M[:,0]-.176,M[:,1]-2.035)/.1;ir=mix(G(iris)*1.15,G(iris)*.75,ss(.25,.85,r));ir=mix(ir,V3(.02,.015,.01),ss(1.08,.95,L(np.stack([(M[:,0]-.176)/.032,(M[:,1]-2.035)/.072],1))));ir=mix(ir,V3(.02,.015,.01),ss(.85,1.05,r));c=mix(c,ir,ey);return c,.85-.75*ey,0
        return col
    bake('cat',f,{'':mk([.68,.215,.045],[.3,.07,.014],[.93,.85,.74],1,[.76,.32,.28],[.42,.6,.1]),'_1':mk([.4,.4,.39],[.055,.055,.06],[.9,.89,.86],1,[.6,.25,.23],[.25,.62,.32]),'_2':mk([.03,.027,.032],[.012,.011,.014],[.03,.027,.032],.6,[.05,.04,.045],[.95,.55,.05]),'_3':mk([.86,.67,.44],[.66,.42,.22],[.95,.9,.81],.55,[.8,.4,.36],[.16,.5,.85])},3200,(-.06,.295,-.16),(.106,.535,.045),.0013,512,detail=lambda P:.0012*fur(P)*(1-ss(.006,.002,np.abs(sph(np.abs(lo(P)*V3(1,1,1)*np.where(np.arange(3)==0,1,1)),(.171,2.035,.576),.14)))),ao=.03,aok=.7)
