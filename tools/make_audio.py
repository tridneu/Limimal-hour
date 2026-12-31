"""Original score, ambience and creature sounds, all synthesised here. Loops are rendered circularly so they repeat without a seam."""
import numpy as np, subprocess, os, sys
from scipy.signal import butter, sosfilt, fftconvolve, sosfiltfilt
SR=44100; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/audio'); PAD=.1
rng=np.random.default_rng(66)
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo/(SR/2),min(hi/(SR/2),.99)],'band',output='sos'),x)
def lp(x,f,o=2): return sosfilt(butter(o,min(f/(SR/2),.99),output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f/(SR/2),'high',output='sos'),x)
def circ(fn,x,*a): return fn(np.concatenate([x,x]),*a)[len(x):]
def env(n,a,r,c=1.): t=np.arange(n)/SR; d=n/SR; return np.clip(t/a,0,1)**c*np.clip((d-t)/r,0,1)**c
def nt(m): return 440*2**((m-69)/12)
def noise(n): return rng.standard_normal(n)
def pink(n,b=1.):
    f=np.fft.rfft(noise(n));k=np.arange(len(f));k[0]=1;x=np.fft.irfft(f*k**(-b/2)*(k>8),n);return x/np.abs(x).max()
class Song:
    def __init__(s,sec): s.n=int(sec*SR);s.L=np.zeros(s.n);s.R=np.zeros(s.n);s.wl=np.zeros(s.n);s.wr=np.zeros(s.n)
    def put(s,x,t,g=1.,pan=0.,wet=.5):
        i=(int(t*SR)+np.arange(len(x)))%s.n;l=np.cos((pan+1)*np.pi/4)*g;r=np.sin((pan+1)*np.pi/4)*g
        for a,q in((s.L,l*(1-wet)),(s.R,r*(1-wet)),(s.wl,l*wet),(s.wr,r*wet)): np.add.at(a,i,x*q)
    def done(s,rt=4.,dark=3500,wet=1.,wow=0.,cut=None,crackle=0.,low=28):
        m=int(rt*1.4*SR);t=np.arange(m)/SR;o=[]
        for d,w in((s.L,s.wl),(s.R,s.wr)):
            ir=lp(noise(m)*np.exp(-6.9*t/rt),dark,1);ir[:int(.018*SR)]=0;ir/=np.sqrt((ir**2).sum());N=s.n;ir=np.concatenate([ir,np.zeros((-len(ir))%N)]).reshape(-1,N).sum(0)
            o.append(d+wet*np.fft.irfft(np.fft.rfft(w)*np.fft.rfft(ir),N))
        o=np.array(o)
        if wow:
            t=np.arange(s.n)/s.n;off=wow*SR*(np.sin(2*np.pi*round(s.n/SR*.55)*t)+.35*np.sin(2*np.pi*round(s.n/SR*3.1)*t));p=(np.arange(s.n)+off)%s.n;o=np.array([np.interp(p,np.arange(s.n+1),np.append(q,q[0])) for q in o])
        if cut: o=np.array([circ(bp,q,cut[0],cut[1]) for q in o])
        if crackle:
            c=np.zeros(s.n);i=rng.integers(0,s.n,int(s.n/SR*22));c[i]=rng.standard_normal(len(i))*rng.random(len(i))**4;o=o/np.abs(o).max()+crackle*circ(bp,c,900,7000)*3+crackle*.05*circ(bp,noise(s.n),400,6000)
        return np.array([circ(hp,q,low) for q in o])
def write(name,x,loop=True,peak=.8,br='96k',rms=None):
    x=np.atleast_2d(x);x=x/np.abs(x).max()
    if rms: x=np.tanh(x*(rms/np.sqrt((x**2).mean())));x/=max(1,np.abs(x).max())
    x=x*peak
    if loop: k=int(PAD*SR);x=np.concatenate([x[:,-k:],x,x[:,:k]],1)
    p=subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac',str(len(x)),'-i','-','-b:a',br,'-ar',str(SR),f'{OUT}/{name}.mp3'],input=x.T.astype('<f4').tobytes(),check=True);print(name,f'{x.shape[1]/SR:.1f}s rms{np.sqrt((x**2).mean()):.3f}',flush=True)
# instruments
def tt(d): return np.arange(int(d*SR))/SR
def box(m,d=3.,det=0.): t=tt(d);f=nt(m+det);return sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*k) for r,a,k in((1,1,2.),(2.76,.35,4.5),(5.4,.18,8),(8.9,.07,14)))*np.clip(t/.002,0,1)
def piano(m,d=5.,v=.6): t=tt(d);f=nt(m);x=sum((v**(.35*k))/k**1.1*np.sin(2*np.pi*f*k*np.sqrt(1+.0004*k*k)*t+k)*np.exp(-t*(.55+.22*k)*(f/200)**.35) for k in range(1,14) if f*k<9000);return (x+.03*lp(noise(len(t)),1500)*np.exp(-t*40))*np.clip(t/.004,0,1)*np.clip((d-t)/.4,0,1)
def bow(m,d,v=1.,br=1400,gl=0.,vib=.12): t=tt(d);f=nt(m+gl*t/d+vib*np.sin(2*np.pi*4.9*t+rng.random()*6)*np.clip(t/1.5,0,1));p=2*np.pi*np.cumsum(f)/SR;x=sum(np.sin(p*k*(1+.0008*j)+j)/k for j in(-1,0,1) for k in range(1,12));x=lp(x+.12*noise(len(t)),br);return x/3*env(len(t),min(1.8,d*.35),min(2.2,d*.4),1.3)
def choir(m,d,vow=0): t=tt(d);x=sum(np.sin(2*np.pi*np.cumsum(nt(m+.07*j+.13*np.sin(2*np.pi*(4.3+.3*j)*t+j*2)))/SR*k)/k**.7 for j in range(-2,3) for k in range(1,14) if nt(m)*k<5000);F=[(700,1100,2600),(400,800,2500),(320,2100,2900)][vow];x=sum(bp(x,f*.9,f*1.1)*g for f,g in zip(F,(1,.6,.18)))+.15*lp(x,500);return x*env(len(t),d*.35,d*.4)
def organ(m,d,reg=((.5,.6),(1,1),(2,.7),(3,.3),(4,.4),(8,.12))): t=tt(d);return sum(a*np.sin(2*np.pi*nt(m)*r*t+r)+a*.5*np.sin(2*np.pi*nt(m)*r*1.003*t) for r,a in reg)*env(len(t),.09,.25)
def cal(m,d): t=tt(d);x=np.sin(2*np.pi*nt(m)*t+.8*np.sin(2*np.pi*6.2*t))+.4*np.sin(4*np.pi*nt(m)*t)+.12*bp(noise(len(t)),nt(m)*.9,nt(m)*1.2);return x*env(len(t),.02,.06)
def pad(m,d,br=900): t=tt(d);x=sum(np.sign(np.sin(2*np.pi*nt(m+.06*j)*t+j*1.7))*.4+(((nt(m+.09*j)*t+j*.3)%1)*2-1)*.6 for j in range(-2,3));return lp(x,br)*env(len(t),d*.35,d*.4)/3
def ep(m,d): t=tt(d);f=nt(m);return (np.sin(2*np.pi*f*t+1.4*np.exp(-t*2.5)*np.sin(2*np.pi*f*t))+.25*np.sin(2*np.pi*f*14*t)*np.exp(-t*18))*np.exp(-t*1.1)*np.clip(t/.004,0,1)*np.clip((d-t)/.2,0,1)
def drone(m,n,d,am=.3): t=np.arange(n)/SR;D=n/SR;q=lambda f:round(f*D)/D;f=nt(m);return sum(np.sin(2*np.pi*q(f*r)*t+r)*a*(1+am*np.sin(2*np.pi*q(w)*t+r*3)) for r,a,w in((1,1,.05),(1.004,.8,.07),(2.01,.4,.11),(3.02,.2,.13),(4.98,.08,.17),(.5,.7,.03)))
def boom(d=4,f=46): t=tt(d);return np.sin(2*np.pi*(f*t+22*(1-np.exp(-t*9))/9*1))*np.exp(-t*1.5)*np.clip(t/.004,0,1)+.25*lp(noise(len(t)),300)*np.exp(-t*7)
def clang(d=4,f=180): t=tt(d);return sum(np.sin(2*np.pi*f*r*t+r)*np.exp(-t*(.8+r*.35))/(1+.3*r) for r in(1,1.47,2.09,2.56,3.39,4.08,5.2,6.7))*np.clip(t/.002,0,1)
def scrape(d=5): t=tt(d);f=600+500*np.sin(2*np.pi*.23*t)+260*np.sin(2*np.pi*.71*t);p=2*np.pi*np.cumsum(f)/SR;return (np.sin(p)+.6*np.sin(p*1.53+np.sin(p*.5))+.4*np.sin(p*2.41))*(.4+.6*np.abs(lp(noise(len(t)),14)*18).clip(0,1))*env(len(t),1.2,1.8)
M={}
def m(f): M[f.__name__]=f;return f
@m
def lullaby():
    s=Song(72);mel=[76,75,71,72,69,None,68,69,71,72,76,75,None,64,68,71,77,76,72,69,71,None,68,64,65,69,72,71,68,None,64,None,76,79,75,71,72,69,65,None,68,71,69,None,None,64,63,64]
    for i,n in enumerate(mel):
        t=i*1.5+.06*rng.standard_normal();
        if n and not(20<i<26 and i%3==0): s.put(box(n+12,3.5,-.18+.12*np.sin(i*.6)-.25*(i>38)),max(t,0),.5,.3*np.sin(i),.55)
        if i%6==0: s.put(box([57,53,52,56][i//6%4]+12,4,-.2),max(t,0),.3,-.3,.6)
    for i,c in enumerate(((45,52,60),(41,48,57),(40,47,56),(40,46,53))*2):
        for n in c: s.put(pad(n,12,420),i*9,.16,rng.uniform(-.6,.6),.7)
    return s.done(4.5,3200,1,.0016)
@m
def ballroom():
    s=Song(80);bt=.62;ch=[(43,58,62,67),(48,60,63,67),(50,57,60,66),(43,58,62,67),(51,58,63,67),(48,60,63,69),(50,57,60,66),(50,60,66,69)]*2+[(51,58,63,67),(53,57,60,65),(46,58,62,65),(48,60,63,67),(50,57,60,66),(43,58,62,67),(48,57,62,66),(50,60,62,66)]*1;mel=[74,None,70,67,None,None,75,None,72,67,None,None,74,None,69,66,69,72,70,None,None,None,None,None,79,None,75,70,None,None,81,79,75,72,None,None,74,72,69,66,None,69,67,None,None,None,None,None]
    B=80/bt/3
    for b in range(43):
        c=ch[b%24];t=b*bt*3
        if t>78: break
        s.put(bow(c[0],bt*2.4,br=700),t,.5,-.2,.3)
        for k in(1,2):
            for n in c[1:]: s.put(piano(n,.9,.4),t+k*bt+.02*rng.random(),.17,.2,.3)
        for k in range(3):
            n=mel[(b*3+k)%48]
            if n: s.put(bow(n,bt*2.1,br=2600,vib=.35),t+k*bt,.42,.15,.35);s.put(bow(n+ (4 if b%8<4 else 3)-12,bt*2,br=1500,vib=.3),t+k*bt,.2,-.3,.35)
    return s.done(3.2,2200,1.5,.0045,(170,2500),.35)
@m
def dread():
    s=Song(84)
    for n,g in((26,.7),(33,.35),(38.2,.25),(39,.16)): x=drone(n,s.n,84);s.put(x,0,g,0,.3)
    for i in range(9): s.put(scrape(6+3*rng.random()),i*9.3+3*rng.random(),.07,rng.uniform(-.9,.9),.9)
    for i in range(6): s.put(boom(6,38),i*14+2,.55,0,.5)
    for i in range(7): b=50+[0,1,6,1,8,3,1][i];s.put(bow(b,11,br=900,gl=-1),i*12,.35,-.4,.7);s.put(bow(b+1,11,br=900,gl=.6),i*12+.5,.3,.4,.7)
    return s.done(6,2600)
@m
def strings():
    s=Song(80)
    for i in range(10):
        r=[50,49,53,48,51,50,56,49,47,48][i]
        for j,n in enumerate((0,1,6,13,18)): s.put(bow(r+n,10.5,br=1100+300*j,gl=[0,-1,1,0,.5][(i+j)%5],vib=.2),i*8+j*.3,.26,(j-2)*.4,.6)
    for i in range(26): s.put(bow(86+rng.integers(0,9),.35,br=5000)*np.exp(-tt(.35)*6)[:int(.35*SR)],[8,8.3,8.7,24,24.2,24.5,24.8,41,41.2,41.6,42,42.1,55,55.4,55.6,56,68,68.1,68.3,68.5,68.9,69,69.4,70,71,72][i],.2,rng.uniform(-1,1),.75)
    return s.done(5,3800)
@m
def emptypiano():
    s=Song(90);P=[(0,57),(.3,64),(3.8,65),(4.2,72),(8,56),(8.4,64),(12.5,71),(13,69),(18,53),(18.4,60),(21,69),(22.4,68),(27,52),(27.3,59),(31,68),(33,64),(37,45),(37.2,57),(40.5,76),(41.4,77),(45,41),(45.3,56),(49,72),(50.6,71),(54,40),(54.4,58),(58,65),(59.2,64),(63,45),(63.4,52),(66.7,69),(68.4,63),(72,46),(72.4,58),(76,74),(77.2,73),(81,40),(81.4,56),(85,64)]
    for t,n in P: s.put(piano(n,8,.45),t,.6,(n-60)/40,.62)
    for i in range(4): s.put(choir(57-12*(i%2),20,1),i*22,.06,0,.9);s.put(choir(64 if i%2 else 65,18,1),i*22+3,.05,.3,.9)
    s.put(drone(33,s.n,90),0,.08,0,.2);return s.done(7,3000,1.2,.0007)
@m
def ghostchoir():
    s=Song(84);C=[(45,57,60,64),(44,56,59,65),(41,53,60,63),(40,52,58,64),(45,57,61,64),(46,53,58,62),(40,56,59,65)]
    for i,c in enumerate(C):
        for j,n in enumerate(c): s.put(choir(n,15.5,(i+j)%2),i*12+.4*j,.5,(j-1.5)*.5,.75);s.put(choir(n+12,14,2 if j%2 else 0),i*12+1.2,.13,-(j-1.5)*.5,.9)
    for i in range(12): s.put(bp(noise(int(1.6*SR)),1800,5200)*env(int(1.6*SR),.5,.8)*(.5+.5*np.sin(tt(1.6)*40)),i*7+rng.random()*3,.05,rng.uniform(-1,1),.6)
    return s.done(6.5,3200)
@m
def industrial():
    s=Song(64)
    for i in range(16): s.put(boom(3,42),i*4,.7,0,.3);s.put(boom(2,40),i*4+.45,.35,0,.3)
    for i in range(20): s.put(clang(4,[140,96,210,170][i%4]*(1+.03*rng.random())),i*3.2+(1 if i%3 else 2.25),.11,rng.uniform(-.9,.9),.7)
    t=np.arange(s.n)/SR;s.put(circ(lp,np.sign(np.sin(2*np.pi*36.75*t))*(.5+.5*np.sin(2*np.pi*.125*t)),190),0,.35,0,.2);s.put(circ(bp,noise(s.n),300,900)*(np.sin(2*np.pi*.5*t)**8),0,.35,.4,.4)
    for i in range(5): s.put(bow(38+[0,1,-1,6,1][i],13,br=700,gl=.8),i*12.8,.5,0,.5)
    return s.done(3.5,2600)
@m
def neonrink():
    s=Song(76.8);b=.8;C=[(45,57,60,64,67),(41,57,60,65,64),(38,53,57,60,65),(40,56,59,62,65)]
    for bar in range(24):
        c=C[bar//2%4];t=bar*b*4
        if t>=76.8: break
        for n in c[1:]: s.put(pad(n,b*4.2,1300),t,.16,rng.uniform(-.7,.7),.6)
        for k in range(8): s.put(pad(c[0],b*.55,500)*np.exp(-tt(b*.55)*4)[:int(b*.55*SR)],t+k*b/2,.4,0,.15);s.put(ep(c[1+(k*3+bar)%4]+12*(k%3==0)+(0 if k%5 else 12),1.6),t+k*b/2,.13,.6*np.sin(k),.5)
        for k in(0,2): s.put(boom(.5,52)*np.exp(-tt(.5)*6),t+k*b,.6,0,.1)
        for k in(1,3): s.put(bp(noise(int(.3*SR)),900,5000)*np.exp(-tt(.3)*16),t+k*b,.22,0,.6)
    mel=[76,None,72,74,None,71,69,None,None,72,None,69,65,None,64,None]*2
    for i,n in enumerate(mel*2):
        if n and i*b*1.5<74: s.put(ep(n-.3,2.4),i*b*1.5,.3,.1,.6)
    return s.done(3.8,2400,1.2,.004,(70,3000),.08)
@m
def carnival():
    s=Song(67.2);b=.35;mel=[72,71,72,75,74,72,70,None,68,70,72,None,67,None,None,None,72,71,72,77,75,74,72,None,71,72,74,None,68,67,66,None,79,78,79,75,None,72,74,None,75,74,72,71,None,67,68,None,66,67,68,71,None,72,None,None,63,None,66,None,67,None,None,None];r=[48,53,43,48,48,53,55,43,51,48,53,55,43,42,43,48]
    for i in range(192):
        n=mel[i%64];d=-.45*(i>150)*np.sin(i*.4)
        if n: s.put(cal(n+12+d,b*.95),i*b,.35,.2,.45);s.put(cal(n+d-(5 if i%7 else 6),b*.9),i*b,.14,-.3,.45)
        if i%2==0: s.put(cal(r[(i//4)%16]+(0 if i%4==0 else 12),b*.8) if i%4==0 else cal(r[(i//4)%16]+15,b*.5)+cal(r[(i//4)%16]+19,b*.5),i*b,.24,-.1,.35)
    for i in range(4): s.put(bow(39+i%2,17,br=500),i*17,.55,0,.6)
    return s.done(4,2300,1.5,.0055,(130,2800),.12)
@m
def deep():
    s=Song(86);s.put(drone(24,s.n,86,.5),0,.7,0,.2)
    for i in range(11): d=5+3*rng.random();t=tt(d);f=nt(45+rng.integers(0,8)+[3,-5,-9][i%3]*np.sin(np.pi*t/d)**2+.3*np.sin(2*np.pi*3*t));x=np.sin(2*np.pi*np.cumsum(f)/SR);s.put(lp(x+.3*x**3,900)*env(len(t),1.2,2),i*7.8+2*rng.random(),.3,rng.uniform(-.8,.8),.88)
    for i in range(30): t=tt(.14);s.put(np.sin(2*np.pi*(500*t+2600*t*t))*env(len(t),.02,.06),rng.random()*85,.03,rng.uniform(-1,1),.6)
    s.put(circ(lp,pink(s.n,1.6),220),0,.8,0,.4);return s.done(8,1200)
@m
def glasscave():
    s=Song(80)
    for i in range(24): n=[64,65,71,72,76,59,60,68][rng.integers(0,8)]+12*rng.integers(0,2);t=tt(7);x=(np.sin(2*np.pi*nt(n)*t)+.3*np.sin(2*np.pi*nt(n)*2.997*t))*env(len(t),1.4,3)*(1+.3*np.sin(2*np.pi*5*t));s.put(x,i*3.3,.17,rng.uniform(-.9,.9),.8)
    s.put(drone(28,s.n,80),0,.35,0,.3);[s.put(boom(5,50),t,.3,0,.8) for t in(6,29,47,66)];return s.done(8,3800)
@m
def field():
    s=Song(84);mel=[(0,69,3),(3,72,1.5),(4.5,71,4),(10,67,3),(13,64,5),(21,69,2.5),(23.5,74,2),(25.5,72,5),(32,71,3),(35,65,6),(44,64,3),(47,65,2),(49,69,5),(56,68,3),(59,64,6),(68,57,4),(72,58,3),(75,57,7)]
    for t,n,d in mel: s.put(bow(n,d+1,br=1900,vib=.3,gl=-.12),t,.45,.15,.6)
    for i in range(7): s.put(pad([45,41,40,45,38,40,45][i],14,320),i*12,.5,-.2,.6);s.put(pad([52,48,46,51,45,47,52][i],14,380),i*12,.3,.3,.6)
    return s.done(5.5,2500,1,.001)
@m
def cosmic():
    s=Song(88)
    for i in range(11):
        c=[(36,55,62,66),(34,53,61,64),(38,57,60,68),(33,52,59,65)][i%4]
        for j,n in enumerate(c): s.put(pad(n+12*(j>1),14,500+350*j),i*8,.26,(j-1.5)*.6,.8)
    for i in range(30): s.put(box(84+[0,2,6,7,11,13][rng.integers(0,6)],3),rng.random()*86,.05,rng.uniform(-1,1),.9)
    s.put(drone(21,s.n,88,.6),0,.3,0,.2);return s.done(9,4200)
@m
def cathedral():
    s=Song(78);C=[(38,50,57,62,65),(37,49,58,61,64),(36,48,57,60,66),(35,50,56,62,65),(34,46,58,62,65),(33,45,55,61,64)]
    for i in range(12):
        for n in C[i%6]: s.put(organ(n,6.9),i*6.5,.12,rng.uniform(-.5,.5),.65)
    for i,n in enumerate([74,73,72,71,70,69,77,76,72,74,70,69]): s.put(organ(n,3),i*6.5+3.2,.1,.2,.7);s.put(choir(n-12,6,0),i*6.5+1,.4,-.2,.8)
    return s.done(7.5,2600)
@m
def muzak():
    s=Song(76.8);b=.8;C=[(41,57,60,64,67),(46,56,60,62,65),(43,58,62,65,69),(36,55,58,64,68)]
    for bar in range(24):
        c=C[bar%4];t=bar*b*4
        for n in c[1:]: s.put(ep(n,3),t,.2,-.2,.5);s.put(ep(n,1.6),t+b*2.5,.13,.2,.5)
        s.put(ep(c[0],2.5),t,.4,0,.2);s.put(ep(c[0]+7,1.6),t+b*2,.3,0,.2)
        for k in range(8): s.put(hp(noise(int(.05*SR)),5000)*np.exp(-tt(.05)*70),t+k*b/2,.05*(1+(k%2)),.4,.3)
    mel=[72,None,69,None,67,69,None,65,68,None,None,65,62,None,None,None,70,None,69,67,None,65,None,64,67,None,None,None,None,None,64,None]
    for i,n in enumerate(mel*3):
        if n: s.put(cal(n,b*1.4)*.7,i*b,.2,.15,.6)
    return s.done(4.5,1900,1.6,.005,(110,2300),.06)
@m
def chase():
    s=Song(38.4);b=.3
    for i in range(128):
        t=i*b
        if i%4 in(0,3): s.put(boom(.9,55)*np.exp(-tt(.9)*3),t,.9,0,.15)
        s.put(lp(noise(int(.12*SR)),2600)*np.exp(-tt(.12)*34),t,.18*(1+(i%2)),.3*np.sin(i),.3);r=[38,38,39,38,41,38,44,43][i//16];s.put(bow(r,b*.9,br=1600)*1.,t,.6,-.2,.2);s.put(bow(r+12,b*.6,br=2600),t+b/2,.3,.3,.2)
    for i in range(8): [s.put(bow(74+n+i%3,4.6,br=4500,gl=[1,-1][i%2]*1.5),i*4.8,.22,p,.5) for n,p in((0,-.5),(1,.5),(6,0))]
    for i in range(16): s.put(clang(2,240+30*(i%5)),i*2.4+.9,.09,rng.uniform(-.8,.8),.5)
    return s.done(2,3500)
A={}
def a(f): A[f.__name__]=f;return f
def T(d): return np.arange(int(d*SR))/SR
def cyc(d,f): return round(f*d)/d
@a
def hum(): d=16;t=T(d);x=sum(np.sin(2*np.pi*120*k*t+k)*(1/k**1.05) for k in range(1,28))*(.85+.15*np.sin(2*np.pi*cyc(d,.3)*t));z=circ(bp,noise(len(t)),2500,7000);return x*.35+z*.09*(.6+.4*np.sign(np.sin(2*np.pi*120*t)))+.3*circ(lp,pink(len(t)),240)
@a
def vent(): d=20;x=pink(int(d*SR),1.3);t=T(d);return circ(lp,x,520)*(1+.25*np.sin(2*np.pi*cyc(d,.1)*t))+.12*np.sin(2*np.pi*58.*t)
@a
def wind():
    d=26;t=T(d);x=noise(len(t));e=sum(np.sin(2*np.pi*cyc(d,f)*t+p) for f,p in((.08,0),(.13,2),(.21,4)))/3
    return circ(lp,pink(len(t),1.2),400)*(.7+.5*e)*3+circ(bp,x,380,620)*(.35+.4*e).clip(0)*1.2+circ(bp,x,900,1150)*(.1+.5*e).clip(0)**2*.6
@a
def rain(): d=18;x=noise(int(d*SR));c=np.zeros(len(x));i=rng.integers(0,len(x),5200);c[i]=rng.random(5200)**3;return .3*circ(hp,x,900)*.5+circ(bp,c,1200,6500)*9+.6*circ(lp,pink(len(x)),500)
@a
def ocean(): d=28;t=T(d);e=(.5+.5*np.sin(2*np.pi*cyc(d,.11)*t))**2;f=(.5+.5*np.sin(2*np.pi*cyc(d,.07)*t+2))**2;return circ(lp,noise(len(t)),900)*(.25+e)+circ(bp,noise(len(t)),1500,6000)*(e**3*.35+.05)+circ(lp,noise(len(t)),300)*(.4+f)*1.4
def drips(d,n,lo,hi): 
    s=Song(d)
    for i in range(n): f=rng.uniform(lo,hi);t=tt(.16);s.put(np.sin(2*np.pi*(f*t+f*1.6*t*t))*np.exp(-t*32)*np.clip(t/.002,0,1),rng.random()*d,.2+.6*rng.random()**2,rng.uniform(-1,1),.75)
    return s
@a
def drip(): s=drips(24,26,700,1900);s.put(circ(lp,pink(s.n,1.5),260),0,.35,0,.2);return s.done(4,4000).mean(0)
@a
def pool(): s=drips(24,14,500,1100);t=np.arange(s.n)/SR;s.put(circ(bp,noise(s.n),250,900)*(.6+.4*np.sin(2*np.pi*.25*t))*(.6+.4*np.sin(2*np.pi*.375*t+1)),0,.3,0,.5);s.put(circ(lp,pink(s.n),200),0,.3,0,.2);return s.done(5,3000).mean(0)
@a
def machine(): d=16;t=T(d);return circ(lp,np.sign(np.sin(2*np.pi*50*t)),240)*.4+circ(bp,noise(len(t)),200,1500)*(.3+.7*np.abs(np.sin(2*np.pi*3*t))**6)*.7+.2*np.sin(2*np.pi*300*t)*(.6+.4*np.sin(2*np.pi*.5*t))+circ(lp,pink(len(t)),200)
@a
def fire(): d=18;n=int(d*SR);c=np.zeros(n);i=rng.integers(0,n,420);c[i]=rng.standard_normal(420)*rng.random(420)**5*2;t=T(d);return circ(bp,c,700,6000)*5+circ(lp,pink(n,1.2),300)*(1+.3*np.sin(2*np.pi*cyc(d,.4)*t))*1.4
@a
def night():
    d=20;t=T(d);x=circ(lp,pink(len(t),1.2),350)*.5
    for f,r,p,g in((4100,13,0,.05),(3700,11.5,2,.035),(4600,15,4,.03)): x+=np.sin(2*np.pi*f*t)*(np.sin(2*np.pi*cyc(d,r)*t+p)>.1)*(np.sin(2*np.pi*cyc(d,.35+.04*p)*t+p)>-.2)*g
    return circ(lp,x,6000)
@a
def crowd():
    d=24;n=int(d*SR);o=np.zeros(n);t=T(d)
    for i in range(16):
        f0=rng.uniform(90,210);s=circ(bp,(((f0*(1+.06*np.sin(2*np.pi*cyc(d,.4+.1*i)*t+i)))*t)%1)*2-1,rng.uniform(350,600),rng.uniform(900,1500));e=np.clip(circ(lp,noise(n),3.5)*28,0,1);o+=s*e
    return circ(lp,o,850)+.3*circ(lp,pink(n),300)
@a
def city(): d=26;t=T(d);x=circ(lp,pink(len(t),1.4),260)*2;[x.__iadd__(circ(bp,noise(len(t)),180,900)*np.exp(-((t-c)/2.1)**2)*.8) for c in(5,13,20)];return x+.025*np.sin(2*np.pi*cyc(d,440)*t+6*np.sin(2*np.pi*cyc(d,.15)*t))
@a
def creak():
    s=Song(26);t0=np.arange(s.n)/SR;s.put(circ(lp,pink(s.n,1.4),200)*(1+.4*np.sin(2*np.pi*2/26*t0)),0,1,0,.2)
    for i in range(9): d=1+1.8*rng.random();t=tt(d);f=rng.uniform(110,260)*(1+.35*np.sin(np.pi*t/d));p=np.cumsum(f)/SR;x=(np.diff(np.floor(p*(1+.1*np.sin(9*t))),prepend=0)>0)*1.;s.put(bp(x,250,2200)*env(len(t),.3,.5),rng.random()*24,.9,rng.uniform(-.8,.8),.6)
    return s.done(3.5,2600).mean(0)
@a
def electric(): d=14;t=T(d);n=len(t);z=np.zeros(n);[z.__setitem__(slice(int(c*SR),int((c+.35)*SR)),1) for c in rng.random(9)*13];return circ(lp,np.sign(np.sin(2*np.pi*60*t))*.4+.3*(((180*t)%1)*2-1),1600)*.4+circ(bp,noise(n),1800,9000)*z*(np.abs(circ(lp,noise(n),60)*9).clip(0,1))*.5+.3*circ(lp,pink(n),220)
@a
def voidamb(): d=30;n=int(d*SR);t=T(d);return circ(lp,pink(n,1.8),140)*1.5+.2*np.sin(2*np.pi*cyc(d,31)*t)*(1+np.sin(2*np.pi*cyc(d,.07)*t))+.02*circ(bp,noise(n),3000,5000)*(np.sin(2*np.pi*cyc(d,.1)*t)>.9)
X={}
def x(f): X[f.__name__]=f;return f
def thud(f,k,nz,d=.35,b=(200,3000)): t=tt(d);return np.sin(2*np.pi*(f*t+f*.5*(1-np.exp(-t*30))/30))*np.exp(-t*k)+nz*bp(noise(len(t)),*b)*np.exp(-t*k*1.6)
X.update(hit_soft=lambda:thud(75,24,.35,b=(150,1200)),hit_hard=lambda:thud(140,38,.8,b=(400,5000)),hit_metal=lambda:thud(120,30,.3,.9)+.35*clang(.9,310)*np.exp(-tt(.9)*4),hit_wood=lambda:thud(190,34,.4,b=(300,2500)),hit_wet=lambda:thud(90,20,.9,.5,(500,4500)),hit_snow=lambda:bp(noise(int(.3*SR)),700,5000)*np.exp(-tt(.3)*16)*(.4+.6*rng.random(int(.3*SR))))
def at(x,t,d):
    n=int(d*SR);y=np.zeros(n);i=int(t*SR);k=min(len(x),n-i);y[i:i+k]=x[:k];return y
def vox(d,f0,F,rough=.3,br=.3,drive=2.):
    t=tt(d);f=f0(t/d) if callable(f0) else np.full(len(t),f0);p=np.cumsum(f*(1+rough*.25*lp(noise(len(t)),45)*12))/SR;s=((p%1)*2-1)*(1+rough*np.sin(2*np.pi*p/3))+br*noise(len(t));y=sum(bp(s,a*.85,a*1.18)*g for a,g in F);return np.tanh(drive*y/np.abs(y).max())
def verb(x,rt=1.6,w=.35):
    m=int(rt*SR);ir=lp(noise(m)*np.exp(-6.9*np.arange(m)/m),3500);y=fftconvolve(x,ir);y=y/np.abs(y).max()*w;y[:len(x)]+=x/np.abs(x).max();return y*np.clip((len(y)-np.arange(len(y)))/(.15*SR),0,1)
X.update(
 growl=lambda:verb(vox(2.2,lambda u:52+14*np.sin(3*u),((180,1),(420,.9),(900,.5),(1900,.2)),.9,.5)*env(int(2.2*SR),.3,.8),1.2,.25),
 roar=lambda:verb(vox(2.6,lambda u:85+70*np.sin(np.pi*u),((320,1),(700,1),(1300,.6),(2600,.3)),1.,.8,4)*env(int(2.6*SR),.12,1.2),2.4,.5),
 shriek=lambda:verb(vox(1.7,lambda u:640+520*np.sin(np.pi*u**.6)+90*np.sin(60*u),((1100,1),(2300,.9),(3600,.7)),.8,.7,4)*env(int(1.7*SR),.04,.7),2.2,.45),
 moan=lambda:verb(vox(3.2,lambda u:128-38*u+5*np.sin(26*u),((420,1),(900,.6),(2400,.15)),.35,.35,1.5)*env(int(3.2*SR),.8,1.3),3,.6),
 giggle=lambda:verb(np.concatenate([np.pad(vox(.13,lambda u,i=i:410-18*i+120*np.sin(np.pi*u),((750,1),(1500,.7),(2900,.3)),.2,.4,1.5)*env(int(.13*SR),.015,.06),(0,int((.035+.006*i)*SR))) for i in range(9)]),2.2,.5),
 whisper=lambda:verb(sum(at(bp(noise(int(.28*SR)),f,f*1.7)*env(int(.28*SR),.06,.12),i*.19,2.7) for i,f in enumerate((1500,3800,900,2600,4800,1300,2100,5200,1100,3000))),2,.4),
 skitter=lambda:sum(at(thud(900+500*rng.random(),120,1.,.05,(1500,8000))*rng.uniform(.4,1),c,1.55) for c in np.sort(rng.random(34))*1.35),
 wings=lambda:(lambda t:bp(noise(len(t)),120,1400)*np.abs(np.sin(2*np.pi*17*t))**2*env(len(t),.3,.5)+.4*np.sin(2*np.pi*34*t)*env(len(t),.3,.5))(tt(2)),
 buzz=lambda:(lambda t:lp((((185+14*np.sin(2*np.pi*2.3*t))*t)%1)*2-1,2800)*env(len(t),.25,.5)*(.8+.2*np.sin(2*np.pi*27*t)))(tt(2)),
 click=lambda:verb(sum(at(thud(1500,160,1.,.06,(1800,7000)),c,1.7) for c in np.cumsum(.16*.88**np.arange(12))),1.5,.4),
 servo=lambda:(lambda t:lp(np.sign(np.sin(2*np.pi*(120*t+90*t*t))),1700)*env(len(t),.05,.12)*.6+.4*at(clang(.8,260),0,1.1)[:len(t)])(tt(1.1)),
 stone=lambda:(lambda t:bp(noise(len(t)),140,900)*(.3+np.abs(lp(noise(len(t)),18)*9).clip(0,1))*env(len(t),.1,.4))(tt(1.3)),
 radio=lambda:(lambda t:bp(noise(len(t)),600,3600)*(.4+.6*(np.sin(2*np.pi*3.3*t)>0))*.6+.5*np.sin(2*np.pi*(900+500*np.sin(2*np.pi*.8*t))*t)*(np.sin(2*np.pi*1.7*t)>.2))(tt(1.8))*env(int(1.8*SR),.05,.3),
 whale=lambda:verb((lambda t:np.sin(2*np.pi*np.cumsum(62+34*np.sin(np.pi*t/4)**2)/SR)*env(len(t),.9,1.6)+.4*vox(4,lambda u:48+22*np.sin(3*u),((150,1),(330,.7)),.6,.3)*env(len(t),.9,1.6))(tt(4)),4,.8),
 squelch=lambda:(lambda t:bp(noise(len(t)),250,1900)*np.abs(lp(noise(len(t)),26)*14).clip(0,1)*env(len(t),.05,.3))(tt(1.2)),
 heart=lambda:(lambda t:np.sin(2*np.pi*48*t)*np.exp(-((t-.08)/.05)**2)+.7*np.sin(2*np.pi*42*t)*np.exp(-((t-.34)/.055)**2))(tt(.6)),
 jumpscare=lambda:verb((lambda t:np.tanh(3*(vox(1.8,lambda u:820+500*np.sin(9*u),((900,1),(1900,1),(3400,.8)),1.,1.,5)+.8*np.sum([np.sin(2*np.pi*f*t*(1+.02*np.sin(40*t))) for f in(311,466,698,740,1109)],0)/3+boom(1.8,50)*1.5))*env(len(t),.004,1.))(tt(1.8)),2.5,.4),
 stinger=lambda:verb(sum(bow(n,2.6,br=5000,gl=1.5) for n in(62,63,68,74,75,81))*env(int(2.6*SR),.02,2)+2*at(boom(2.4,44),0,2.6),3,.5),
 blackout=lambda:verb(at(clang(1.2,90)*np.exp(-tt(1.2)*3)+thud(60,8,.6,1.2),0,1.7)+(lambda t:np.sin(2*np.pi*(200*t-55*t*t))*env(len(t),.01,.6)*.4)(tt(1.7)),3,.6),
 exit=lambda:verb(sum(at(box(n,2.5),i*.16,3.4) for i,n in enumerate((69,72,76,83,88))),4,.7),
 ui=lambda:box(84,.4)*np.exp(-tt(.4)*9),
 noclip=lambda:verb((lambda t:np.sin(2*np.pi*np.cumsum(900*np.exp(-t*2.6)+40)/SR+3*np.sin(2*np.pi*31*t))*env(len(t),.01,.8)+.4*bp(noise(len(t)),200,3000)*env(len(t),.3,.9)*np.sign(np.sin(2*np.pi*24*t)))(tt(1.9)),2.5,.5))
if __name__=='__main__':
    w=sys.argv[1:]
    for n,f in M.items():
        if not w or n in w: write('m_'+n,f(),rms=.17 if n!='chase' else .24)
    for n,f in A.items():
        if not w or n in w: write('a_'+n,f(),br='64k',rms=.13)
    for n,f in X.items():
        if not w or n in w: write('s_'+n,f(),loop=False,br='80k',peak=.9)
