"""Leaf cards, skies and grime decals from CC0 scans."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scans import *
from scipy.ndimage import label,rotate
import math
rng=np.random.default_rng(5)
def g2(a,k,res='2K-JPG'):return get(f'{a}/{res}/{a}_{res}_{k}.jpg',IDX[a])
def leaves(a,minpx=4000):
    c=g2(a,'Color');o=g2(a,'Opacity')[...,0];lb,n=label(gf(o,1)>.4);out=[]
    for i in range(1,n+1):
        ys,xs=np.where(lb==i)
        if len(ys)<minpx:continue
        y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1;m=(lb[y0:y1,x0:x1]==i)*o[y0:y1,x0:x1];im=np.dstack([c[y0:y1,x0:x1],m])
        # stand each leaf up, stalk down
        yy,xx=np.nonzero(m>.5);p=np.stack([xx,yy],1).astype(float);p-=p.mean(0);w,v=np.linalg.eigh(np.cov(p.T));ax=v[:,1];ang=math.degrees(math.atan2(ax[0],-ax[1]));P=Image.fromarray((np.clip(im,0,1)*255).astype('uint8'),'RGBA').rotate(ang,expand=True,resample=Image.BICUBIC);P=P.crop(P.getchannel('A').getbbox());out.append(P)
    return out
def paste(can,P,x,y,size,ang,br,col=(1,1,1)):
    s=size/max(P.size);Q=P.resize((max(2,int(P.width*s)),max(2,int(P.height*s))),Image.LANCZOS);W=Image.new('RGBA',(Q.width*2,Q.height*2));W.paste(Q,(Q.width//2,0));W=W.rotate(-ang,resample=Image.BICUBIC,expand=True)
    a=np.asarray(W,np.float32);a=np.dstack([np.clip(a[...,k]*br*col[k],0,255) for k in range(3)]+[a[...,3]]);W=Image.fromarray(a.astype('uint8'),'RGBA');can.alpha_composite(W,(int(x-W.width/2)+1024,int(y-W.height/2)+1024))
def cluster(name,src,n,size,spread=.36,col=(1,1,1),twig=(70,52,36),mode='bush',lum=.10):
    S=1024;can=Image.new('RGBA',(S*3,S*3),(0,0,0,0));tw0=Image.new('RGBA',(S,S),(0,0,0,0));LV=[l for a in src for l in leaves(a)];from PIL import ImageDraw;d=ImageDraw.Draw(tw0)
    pts=[]
    if mode=='bush':
        tw=[]
        for i in range(9):
            a=-90+(i-4)*21+rng.uniform(-8,8);l=S*rng.uniform(.3,.46);x0,y0=S/2,S*.97;p=[(x0,y0)]
            for k in range(1,7):t=k/6;aa=math.radians(a+rng.uniform(-9,9));p.append((x0+math.cos(aa)*l*t*1.55,y0+math.sin(aa)*l*t*1.9))
            tw.append(p);d.line(p,fill=twig+(255,),width=6)
        for i in range(n):p=tw[rng.integers(len(tw))];t=rng.uniform(.18,1)*6;k=min(5,int(t));f=t-k;x=p[k][0]*(1-f)+p[k+1][0]*f;y=p[k][1]*(1-f)+p[k+1][1]*f;ang=math.degrees(math.atan2(p[k+1][0]-p[k][0],p[k][1]-p[k+1][1]));pts.append((x+rng.normal(0,S*.035),y+rng.normal(0,S*.03),ang+rng.normal(0,48),i/n))
    elif mode=='fir':
        d.line([(S/2,S*.98),(S/2,S*.05)],fill=twig+(255,),width=14)
        for i in range(n):t=i/n;y=S*(.93-.82*t);sd=1 if i%2 else -1;pts.append((S/2+sd*S*.012,y,sd*(66-26*t)+rng.normal(0,6),.35+.65*rng.random()))
    elif mode=='frond':
        d.line([(S/2,S*.99),(S/2,S*.04)],fill=twig+(255,),width=10)
        for i in range(n):t=i/n;y=S*(.95-.86*t);sd=1 if i%2 else -1;L_=math.sin(min(1,t*1.5+.25)*1.9)*S*.16;pts.append((S/2+sd*S*.004,y+S*.03,sd*(66-30*t)+rng.normal(0,5),.4+.6*rng.random()))
    elif mode=='hang':
        for v in range(9):
            x=S*(.1+.1*v)+rng.normal(0,14);ln=S*rng.uniform(.5,.92);d.line([(x,0),(x+rng.normal(0,14),ln)],fill=twig+(255,),width=5)
            for k in range(n//9):t=rng.random();pts.append((x+rng.normal(0,20),max(size*.8,ln*t),180+rng.normal(0,50),rng.random()))
    pts.sort(key=lambda p:p[3])
    first=1
    for x,y,a,dp in pts:
        sz=size*(.7+.5*rng.random())*S;
        if first:can.alpha_composite(tw0,(S,S));first=0
        paste(can,LV[rng.integers(len(LV))],x,y,sz,a,(.42+.68*dp)*rng.uniform(.88,1.12),col)
    can=can.crop((S,S,2*S,2*S));e=np.minimum(np.minimum(*np.meshgrid(np.r_[0:S//2,S//2:0:-1],np.r_[0:S//2,S//2:0:-1])),40)/40
    a=np.asarray(can,np.float32)/255;a=a.copy();a[...,3]*=np.clip(e*3,0,1) if mode in('bush',) else 1;c=lin(a[...,:3]);al=a[...,3];w=al>.5;L=(c[w]@np.array([.2126,.7152,.0722])).mean();c=c*lum/L
    # bleed colour under the transparent part so edges stay clean in the distance
    b=c*al[...,None];k=al.copy()
    for s in(3,12,50):bb=np.dstack([gf(b[...,i],s) for i in range(3)]);kk=gf(k,s);f=(al<.5)[...,None]*(kk[...,None]>1e-4);c=np.where(f&(c.sum(-1,keepdims=True)<.004),bb/np.maximum(kk,1e-4)[...,None],c)
    im=Image.fromarray((np.dstack([srgb(c),al])*255+.5).astype('uint8'),'RGBA').resize((512,512),Image.LANCZOS);im.save(f'{OUT}/{name}_c.webp',quality=82,method=5,alpha_quality=80)
    h=gf(c.mean(-1),2);dx=np.roll(h,-1,1)-np.roll(h,1,1);dy=np.roll(h,-1,0)-np.roll(h,1,0);n_=np.dstack([np.clip(.5-dx*3,0,1),np.clip(.5+dy*3,0,1),np.full_like(h,.62)]);Image.fromarray((n_*255).astype('uint8')).resize((512,512),Image.LANCZOS).save(f'{OUT}/{name}_n.webp',quality=80,method=5);print(name,len(LV),'coverage',round(float(w.mean()),2),flush=True)
def foliage():
    cluster('lf_broad',['LeafSet014','LeafSet024'],230,.115,lum=.085)
    cluster('lf_oak',['LeafSet016'],190,.13,lum=.075)
    cluster('lf_dead',['LeafSet030','LeafSet012'],110,.095,lum=.09)
    cluster('lf_red',['LeafSet028','LeafSet027'],230,.11,lum=.08)
    cluster('lf_fir',['LeafSet019'],30,.40,mode='fir',lum=.035,twig=(52,38,28))
    cluster('lf_palm',['LeafSet022'],64,.30,mode='frond',lum=.08,twig=(96,110,52))
    cluster('lf_ivy',['LeafSet017','LeafSet029'],300,.085,mode='hang',lum=.07)
SK=dict(overcast='kloofendal_overcast_puresky',mist='kloofendal_misty_morning_puresky',grey='overcast_soil_puresky',storm='kloppenheim_07_puresky',partly='kloofendal_48d_partly_cloudy_puresky',clear='kloofendal_43d_clear_puresky',sunset='belfast_sunset_puresky',pink='qwantani_dusk_2_puresky',fire='industrial_sunset_02_puresky',gold='evening_road_01_puresky',dramatic='rosendal_park_sunset_puresky',winter='snow_field_2_puresky',dawn='qwantani_dawn_puresky')
NS=dict(milky='NightSkyHDRI008',purple='NightSkyHDRI009',moonlit='NightSkyHDRI003',aurora='NightSkyHDRI006',stars='NightSkyHDRI001')
def skies():
    os.makedirs(here+'/../assets/sky',exist_ok=True)
    for k,a in SK.items():
        f=f'{CC}/raw/{a}_2k.hdr'
        if not os.path.exists(f):subprocess.run(['curl','-sfL','-m','120','-o',f,f'https://raw.githubusercontent.com/zuujis-cc0/{IDX[a]}/main/{a}/{a}_2k.hdr'])
        try:import cv2;h=cv2.imread(f,cv2.IMREAD_UNCHANGED)[...,::-1].astype(np.float32)
        except Exception as e:print('FAILED',k,e);continue
        u=h[:560];L=u[:500]@np.array([.2126,.7152,.0722]);m=np.median(L);u=u/m*.26;u=u/(1+u*.30)*1.25;s=np.unravel_index(np.argmax(gf(L,4)),L.shape);Image.fromarray((srgb(np.clip(u,0,1))*255).astype('uint8')).save(f'{here}/../assets/sky/{k}.webp',quality=84,method=5);print(k,h.shape,'sun u,v',round(s[1]/h.shape[1],3),round(s[0]/h.shape[0],3),flush=True)
    for k,a in NS.items():
        c=get(f'{a}/2K/{a}_2K_TONEMAPPED.jpg',IDX[a])
        if c is None:print('FAILED',k);continue
        Image.fromarray((np.clip(c[:560],0,1)*255).astype('uint8')).save(f'{here}/../assets/sky/{k}.webp',quality=86,method=5);print(k,c.shape,round(float(c[:500].mean()),3),flush=True)
def decals():
    n=512;A=np.zeros((n*4,n*4,4),np.float32);yy,xx=np.mgrid[0:n,0:n]/n
    rs=lambda a,m='RGB':np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).resize((n,n),Image.LANCZOS),np.float32)/255
    e=np.clip(np.minimum(np.minimum(xx,1-xx),np.minimum(yy,1-yy))*16,0,1)
    def put(i,c,a):A[(i//4)*n:(i//4)*n+n,(i%4)*n:(i%4)*n+n]=np.dstack([np.broadcast_to(c,(n,n,3)),np.clip(a,0,1)*e])
    def sc(i,a,k=1.,tint=(1,1,1),crop=None):
        c,o=g2(a,'Color'),g2(a,'Opacity')
        if c is None or o is None:print('no',a);return
        o=o[...,0]
        if crop:H,W=o.shape;y0,y1,x0,x1=crop;c=c[int(y0*H):int(y1*H),int(x0*W):int(x1*W)];o=o[int(y0*H):int(y1*H),int(x0*W):int(x1*W)]
        put(i,rs(c)*np.array(tint),rs(o)*k)
    sc(0,'Leaking001',1.2);sc(1,'Leaking003',1.25);sc(2,'Leaking004',1.2);sc(3,'Leaking006',1.2);sc(4,'Leaking007',1.35);sc(5,'Leaking008',1.35)
    def nz(b,lo,hi,seed):
        r=np.random.default_rng(seed);f=np.fft.fft2(r.standard_normal((n,n)));k=np.fft.fftfreq(n)*n;q=np.hypot(*np.meshgrid(k,k));q[0,0]=1;f*=np.where((q>=lo)&(q<=hi),q**(-b/2),0);a=np.fft.ifft2(f).real;return a/a.std()
    # crack network, radiating
    r=np.random.default_rng(8);cr=np.zeros((n*2,n*2));
    def walk(x,y,a,l,w):
        for s in range(int(l)):
            x+=math.cos(a)*1.4;y+=math.sin(a)*1.4;a+=r.normal(0,.12)
            if not(4<x<n*2-4 and 4<y<n*2-4):return
            ww=w*(1-s/l*.8);k=int(ww)+1;cr[int(y)-k:int(y)+k+1,int(x)-k:int(x)+k+1]=np.maximum(cr[int(y)-k:int(y)+k+1,int(x)-k:int(x)+k+1],min(1,ww))
            if r.random()<.012 and w>.7:walk(x,y,a+r.choice([-1,1])*r.uniform(.4,1.1),l*r.uniform(.25,.6),w*.7)
    for i in range(6):walk(n+r.normal(0,60),n+r.normal(0,60),i*1.05+r.normal(0,.3),r.uniform(260,420),2.6)
    c=rs(gf(cr,.9));put(6,np.array([.05,.045,.04]),np.clip(c*1.5,0,1)+gf(c,7)*.7)
    d=np.hypot(xx-.5,yy-.5)+.035*nz(2.4,1,30,3);put(7,np.array([.24,.17,.09]),(np.exp(-((d-.33)/.018)**2)*.75+np.exp(-((d-.25)/.012)**2)*.35+(d<.33)*.22))
    # hands
    hand=np.zeros((n,n))
    def blob(x,y,rx,ry,a,v=1):
        ca,sa=math.cos(a),math.sin(a);u=(xx-x)*ca+(yy-y)*sa;w=-(xx-x)*sa+(yy-y)*ca;global_=np.clip((1-np.hypot(u/rx,w/ry))*7,0,1)*v;np.maximum(hand,global_,out=hand)
    for ox,oy,s,f in((.32,.36,1,1),(.70,.52,.95,-1)):
        blob(ox,oy+.08,.075*s,.085*s,0)
        for k,(fx,l) in enumerate(((-.062,.062),(-.022,.075),(.02,.072),(.06,.055))):blob(ox+f*fx*1.05,oy-.075-l*.35,.0165*s,l*s*.86,f*fx*2.2)
        blob(ox-f*.105,oy+.05,.019,.058,-f*.75)
    grime=np.clip(.75+.35*nz(1.4,6,200,12),0,1);sm=np.zeros((n,n))
    for k in range(90):sm=np.maximum(sm,np.roll(hand,k*2,0)*(1-k/90)**1.6*.75)
    put(8,np.array([.22,.012,.01]),np.maximum(hand,sm*(.4+.5*(nz(1.2,20,200,13)>-.2)))*grime)
    put(9,np.array([.05,.045,.035]),hand*grime*.8)
    sc(10,'Rust001',1.);
    sc(11,'ScatteredLeaves006',1.);sc(12,'CardboardSet001',1.)
    cl=np.zeros((n,n))
    for k in range(4):
        x0=.26+.15*k;c_=x0+.09*np.sin(yy*2.2+.3)+.012*nz(1.8,2,40,20+k)[:,:1];w=.013*np.clip(np.sin(np.clip((yy-.06-.03*k)/.84,0,1)*3.14),0,1)**.6*(1+.4*nz(1.2,8,100,30+k));cl=np.maximum(cl,np.clip((w-np.abs(xx-c_))/.006,0,1))
    put(13,np.array([.035,.028,.025]),cl)
    b=nz(2.6,1,60,41)*.13;d=np.hypot((xx-.5),(yy-.5)*1.15);bl=np.clip((.27+b-d)/.03,0,1)
    for k in range(70):
        a=r.uniform(0,6.28);q=.2+abs(r.normal(0,.12));x,y=.5+math.cos(a)*q,.5+math.sin(a)*q;s=r.uniform(.003,.017);bl=np.maximum(bl,np.clip((s-np.hypot(xx-x,yy-y))/.004,0,1))
    put(14,np.array([.13,.006,.006]),bl*.94)
    sc(15,'GraffitiSet001',.92,crop=(.02,.24,.02,.24))
    for a in range(16):
        s=A[(a//4)*n:(a//4)*n+n,(a%4)*n:(a%4)*n+n];al=s[...,3];b=np.dstack([gf(s[...,k]*al,9) for k in range(3)])/np.maximum(gf(al,9),1e-3)[...,None];s[...,:3]=np.where((al<.02)[...,None],b,s[...,:3])
    Image.fromarray((np.clip(A,0,1)*255+.5).astype('uint8'),'RGBA').save(f'{OUT}/decals_c.webp',quality=84,method=5,alpha_quality=85);print('decals',os.path.getsize(f'{OUT}/decals_c.webp')//1024,'kB')
if __name__=='__main__':
    for f in(sys.argv[1:] or ['foliage','skies','decals']):globals()[f]()
