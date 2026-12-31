"""Dresses, ages, starves and paints an anatomical body (see mhbody.py) and adds it to a Sculpt."""
from sculpt import *
import mhbody as mb
U='macrodetails/';FA=lambda n:mb.FG[n];FIDX=[i for i,q in enumerate(mb.BN) if q[0]=='f' and q[1].isdigit()]
def base(sex='male',age='young',mus='average',wt='average',eth='caucasian',k=1.): return [(f'{U}{eth}-{sex}-{age}',1),(f'{U}universal-{sex}-{age}-{mus}muscle-{wt}weight',k)]
def jaw_drop(d):
    def g(Y,I): u=I['u'];w=I['hw']*np.clip((I['mth'][1]-Y[:,1]+.002*u)/(.03*u),0,1)*np.clip((Y[:,2]-I['N']['head'][2]+.03*u)/(.05*u),0,1);Z=Y.copy();Z[:,1]-=w*d*u;Z[:,2]-=w*d*.18*u;return Z
    return g
def mh(s,mix,H=1.8,stretch={},thick={},tone='#c9a493',pale=0.,blotch=.5,vein=0.,hollow=0.,blank=0.,teeth_c='#cdbf98',teeth_s=1.,eye='#d9d4c4',iris='#4a3a2a',eye_e=0.,eyes_on=True,shirt=None,pants=None,shoes=None,loose=.012,hair=None,nail='#5a4038',lips='#8a4a42',dirt=.3,pose={},wear=.4,claw=0.,seed=1,only=None,warpfn=None,tights=None,paint=None,tcol=None):
    X,N,k=mb.body(mix,H,stretch,thick,pose);u=H/1.8
    for n,p,_ in mb.BONES: s.bone(n,p,N[n])
    bi=np.argsort(-mb.W0,1)[:,:4];bw=np.take_along_axis(mb.W0,bi,1);bw/=bw.sum(1,keepdims=True);W=mb.W0;B=lambda *a:W[:,[mb.BN.index(q) for q in a]].sum(1)
    f=FA('body').copy();n=13380;Y=X[:n].copy();eyeL,eyeR=[X[np.unique(FA(g))].mean(0) for g in('helper-l-eye','helper-r-eye')];ec=(eyeL+eyeR)/2;mth=X[np.unique(FA('helper-upper-teeth'))].mean(0);hw=B('head','jaw')[:n];I=dict(ec=ec,mth=mth,eyeL=eyeL,eyeR=eyeR,hw=hw,N=N,u=u)
    if warpfn: Y=warpfn(Y,I)
    J=mb.SK['joints'];Q=np.zeros(n)
    for S_ in 'LR': i=J[mb.SK['bones']['breast.'+S_]['tail']];Q=np.maximum(Q,np.clip(1.6-np.linalg.norm(X[:n]-X[i].mean(0),axis=1)/(.034*u),0,1))
    Y=mb.smooth(Y,f,Q,90,.9)
    if blank: m=hw*np.clip((Y[:,2]-N['head'][2])/(.05*u),0,1)*np.clip((Y[:,1]-N['jaw'][1]+.07*u)/(.03*u),0,1);Y=mb.smooth(Y,f,m*blank,420,.9);Y[:,2]+=m*blank*.012*u
    nr=mb.normals(Y,f)
    if hollow:
        c=(mb.smooth(Y,f,np.ones(n),30,.6)-Y);cv=(c*nr).sum(1);cv/=np.abs(cv).std()+1e-9;hd=1-W[:n,FIDX].sum(1);Y-=nr*(np.clip(cv,0,3)*hollow*.0022*u*hd)[:,None]
        for e in(eyeL,eyeR): d=np.linalg.norm((Y-e)*[1,1.1,.8],axis=1);Y[:,2]-=np.exp(-(d/(.024*u))**2)*hollow*.007*u*(d>.012*u)
        nr=mb.normals(Y,f)
    tf=FA('helper-tights');tv=np.unique(tf);tN=np.zeros_like(X);tN[tv]=mb.normals(X,tf)[tv];TV=tv[cKDTree(X[tv]).query(Y)[1]];legs=B('thighL','thighR','shinL','shinR','footL','footR','toeL','toeR');arms=B('foreL','foreR','handL','handR');upper=B('armL','armR','foreL','foreR','handL','handR','clavL','clavR','chest','spine','neck');hipy=N['hips'][1]
    def garment(mask,col,off):
        fk=tf[mask[tf].all(1)];vs=np.unique(fk);P=X.copy();fold=n3(X*[1,.45,1],13/u,seed+7)+.5*n3(X*[1,.35,1],31/u,seed+8);P[vs]=X[vs]+tN[vs]*(off*u*(1+.6*np.clip(fold[vs],-.6,1.4)))[:,None];P=mb.smooth(P,fk,np.isin(np.arange(len(P)),vs)*1.,2,.4)
        ed={};nv=list(P[vs]);im={v:i for i,v in enumerate(vs)};wb=[W[v] for v in vs];nf=[]
        def mid(a,b):
            e=(min(a,b),max(a,b))
            if e not in ed: ed[e]=len(nv);nv.append((P[a]+P[b])/2);wb.append((W[a]+W[b])/2)
            return ed[e]
        for a,b,c in fk: x,y,z=mid(a,b),mid(b,c),mid(c,a);A,B_,C=im[a],im[b],im[c];nf+=[[A,x,z],[B_,y,x],[C,z,y],[x,y,z]]
        nv=np.array(nv);nf=np.array(nf);nn=mb.normals(nv,nf);cr=n3(nv*[1,.4,1],26/u,seed+9);cr2=np.abs(n3(nv*[1,.5,1],52/u,seed+10));nv=mb.smooth(nv,nf,np.ones(len(nv))*.5,2,.5)+nn*((cr*.0042-cr2*.0045)*u*(off/.012)**.5)[:,None];wb=np.array(wb);i=np.argsort(-wb,1)[:,:4];w=np.take_along_axis(wb,i,1);w/=w.sum(1,keepdims=True);a=mb.ao(nv,nf,.2*u)
        cc=hexc(col)*(.5+.5*a)[:,None]*(1+.16*cr[:,None])*(1-wear*.55*np.clip(n3(nv,5/u,seed+11)*1.6-.1,0,1))[:,None];s.skin(nv,nf,i,w,np.clip(cc,0,1),1);return mask
    cov=np.zeros(len(X),bool);ist=np.isin(np.arange(len(X)),tv)
    if pants: cov|=garment(ist&((legs>.5)|(X[:,1]<hipy+.1*u))&(X[:,1]>N['footL'][1]-.02*u)&~(arms>.3),pants,loose)
    if shirt: cov|=garment(ist&(upper+B('hips')>.4)&(X[:,1]>hipy-.075*u)&(B('handL','handR')<.5)&(X[:,1]<N['neck'][1]+.045*u),shirt,loose*1.6)
    if tights: cov|=garment(ist&tights(X,W,N,u),tcol or '#333333',loose)
    if shoes: cov|=garment(ist&(B('footL','footR','toeL','toeR')>.35),shoes,.009)
    A=mb.adj(n,f);h2=(cov[TV]&(np.linalg.norm(X[TV]-Y,axis=1)<.06*u))*1.
    if shoes: h2=np.maximum(h2,(B('footL','footR','toeL','toeR')[:n]>.6)*1.)
    for _ in range(4): h2=np.minimum(h2,(A@h2>.98)*1.)
    if only is not None: h2=np.maximum(h2,~only(Y,W[:n],N,u))
    f=f[~(h2>.5)[f].any(1)];a=mb.ao(Y,f if len(f)>100 else FA('body'),.26*u)
    b1=n3(Y,9/u,seed);b2=n3(Y,26/u,seed+1);b3=n3(Y,70/u,seed+2);c=np.tile(hexc(tone),(n,1));g=c.mean(1,keepdims=True);c=c*(1-pale)+g*pale*1.03;c*=1+blotch*(.13*b1+.09*b2+.05*b3)[:,None]
    red=np.clip(b1+.3,0,1)*blotch*.35+.35*sum(np.exp(-(np.linalg.norm(Y-N[j],axis=1)/(.05*u))**2) for j in('foreL','foreR','shinL','shinR','handL','handR'))*(1-pale)*(blotch>.2);c=c*(1-red[:,None]*[.02,.22,.2])
    if vein: v=np.exp(-(np.abs(n3(Y*[1,.6,1],17/u,seed+4))/.018)**2)*vein*.8+.4*vein*np.exp(-(np.abs(n3(Y*[1,.7,1],38/u,seed+5))/.02)**2);c=c*(1-.55*v[:,None]*[.75,.55,.35])
    es=sum(np.exp(-(np.linalg.norm((Y-e)*[1,1.25,.7],axis=1)/(.023*u))**2) for e in(eyeL,eyeR));c*=1-((.35+.4*hollow)*np.clip(es,0,1)*(1-min(1,blank)))[:,None]
    ml=np.exp(-(np.linalg.norm((Y-mth-[0,0,.008*u])*[.62,1.5,.9],axis=1)/(.021*u))**2)*hw*(1-min(1,blank));c=c*(1-ml[:,None]*.75)+hexc(lips)*ml[:,None]*.75
    ins=hw*(Y[:,2]<mth[2]-.004*u)*(np.linalg.norm((Y-mth)*[1,1,.6],axis=1)<.045*u)*(((nr*(Y-mth)).sum(1))<0)*(blank==0);c=c*(1-ins[:,None])+hexc('#3a0d0c')*ins[:,None];tip=np.zeros(n)
    for S in 'LR':
        for q in range(1,6): b=f'f{q}b{S}';d=N[b]-N[f'f{q}a{S}'];d/=np.linalg.norm(d);tip=np.maximum(tip,(W[:n,mb.BN.index(b)]>.5)*np.clip(((Y-N[b])@d-.028*u)/(.012*u),0,1))
    c=c*(1-.7*tip[:,None])+hexc(nail)*.7*tip[:,None];dd=dirt*np.clip(n3(Y,6/u,seed+6)*1.5+.15,0,1)[:,None];c=c*(1-dd*.7)+hexc('#2a2018')*dd*.42
    if hair: hz=(hw>.6)*np.clip((Y[:,1]-ec[1]-.04*u)/(.012*u),0,1);hz=np.maximum(hz,(hw>.6)*np.clip((N['head'][2]-Y[:,2])/(.02*u),0,1)*np.clip((Y[:,1]-ec[1]+.05*u)/(.02*u),0,1))*min(1,hair[2]/500);c=c*(1-hz[:,None])+hexc(hair[0])*.8*hz[:,None]
    if paint: c=paint(c,Y,N,u,W[:n],nr)
    c*=(.35+.65*a)[:,None];vs=np.unique(f);im=np.full(n,-1);im[vs]=np.arange(len(vs));s.skin(Y[vs],im[f],bi[:n][vs],bw[:n][vs],np.clip(c[vs],0,1),0);one=np.array([1.,0,0,0]);showhead=only is None or only(ec[None],W[:1],N,u)[0]
    if not blank and showhead:
        for g,b in(('helper-upper-teeth','head'),('helper-lower-teeth','jaw'),('helper-tongue','jaw')):
            t=FA(g);v=np.unique(t);im=np.zeros(len(X),int);im[v]=np.arange(len(v));P=X[v].copy();cen=P.mean(0);col=teeth_c if 'teeth' in g else '#6a2320'
            if 'teeth' in g: P=(P-cen)*[1,teeth_s,1]+cen;z=(P[:,1]-cen[1])*(1 if 'upper' in g else -1);gum=np.clip(z/(.006*u*teeth_s)+.2,0,1)[:,None];cc=(hexc(col)*(1-gum)+hexc('#5a2522')*gum)*(.75+.25*n3(P,160,3)[:,None])
            else: cc=np.tile(hexc(col),(len(v),1))
            if warpfn: P=warpfn(P,{**I,'hw':np.ones(len(P))})
            s.skin(P,im[t],np.tile([s.bi(b),0,0,0],(len(v),1)),np.tile(one,(len(v),1)),np.clip(cc,0,1),0)
        if eyes_on:
            s.on('head')
            for e in(eyeL,eyeR):
                r=.0128*u;e=e-np.array([0,0,(.004*hollow)*u]);s.ball(e,r,eye,eye_e,9)
                if iris: s.ball(e+[0,0,r*.62],(r*.52,r*.52,r*.45),iris,eye_e,7);s.ball(e+[0,0,r*.86],(r*.25,r*.25,r*.24),'#050404',0,6)
    if claw:
        for S in 'LR':
            for q in range(1,6): b=f'f{q}b{S}';d=N[b]-N[f'f{q}a{S}'];d/=np.linalg.norm(d);t=Y[W[:n,mb.BN.index(b)]>.5];e=t[(t@d).argmax()];s.on(b).cone(e-d*.012*u,e+(d+[0,-.12,.0])*.05*claw*u,.0052*u,'#1c1613',7)
    if hair:
        r=np.random.default_rng(seed+20);cap=Y[(hw>.6)];cap=cap[(cap[:,1]>ec[1]+.045*u)|((cap[:,2]<N['head'][2]+.005*u)&(cap[:,1]>ec[1]-.05*u))];col,L_,cnt,sp=hair;hc=N['head']+np.array([0,.06*u,0])
        for i in range(cnt):
            q=cap[r.integers(len(cap))];o=q-hc;o/=np.linalg.norm(o);l=L_*u*(.6+.6*r.random());w=(.008+.009*r.random())*u;sd=np.cross(o,[0,1,.01]);sd/=np.linalg.norm(sd)+1e-9;p=q.copy();dr=o*.55+[0,0,-.25]+r.normal(0,.12*sp,3);P=[]
            for j in range(6):
                P+=[p-sd*w*(1-j/6.5),p+sd*w*(1-j/6.5)];dr=dr*.72+np.array([0,-.55,0])+r.normal(0,.05*sp,3);dr/=np.linalg.norm(dr);p=p+dr*l/5;out=p-hc;rr=np.hypot(out[0],out[2]);p=p+np.array([out[0],0,out[2]])*max(0,(.088*u-rr)/(rr+1e-6))*(p[1]>N['head'][1]-.02*u)
            F=[];[F.extend([[2*j,2*j+1,2*j+2],[2*j+1,2*j+3,2*j+2]]) for j in range(5)];g=(.55+.75*r.random())*np.linspace(.6,1.15,6).repeat(2);s.skin(np.array(P),np.array(F),np.tile([s.bi('head'),0,0,0],(12,1)),np.tile(one,(12,1)),np.clip(hexc(col)*g[:,None],0,1),1)
    return dict(u=u,P=N['hips'],SP=N['spine'],CH=N['chest'],NK=N['neck'],HD=N['head'],HC=ec+np.array([0,0,-.075*u]),hr=u,N=N,X=X,ec=ec,mth=mth,eyeL=eyeL,eyeR=eyeR)

def leaf(s,a,b,w,nrm,c,m=0,e=0,n=5):
    """thin tapered blade: feathers, petals, ruffles"""
    a=V(*a);b=V(*b);d=b-a;sd=np.cross(d,V(*nrm));sd/=np.linalg.norm(sd)+1e-9;P=[];F=[]
    for i in range(n+1): t=i/n;q=a+d*t+V(*nrm)*.03*np.sin(t*3.1)*np.linalg.norm(d);wd=w*(abs(np.sin(min(1,t*.88+.12)*3.1416))**.5)*.5+.001;P+=[q-sd*wd,q+sd*wd]
    for i in range(n): j=2*i;F+=[[j,j+1,j+2],[j+1,j+3,j+2]]
    s.hard.append((np.array(P),np.array(F),hexc(c),s.cur,e,m));return s
