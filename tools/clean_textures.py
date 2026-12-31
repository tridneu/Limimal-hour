#!/usr/bin/env python3
# Draws the three surfaces of level 0 (also used in the break room and the office) from nothing: printed wallpaper, loop-pile carpet and
# drop-ceiling tiles. They tile without a seam, stay sharp from ten centimetres away, and have no big stains that would give the repeat away.
import os,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G,map_coordinates
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','tex');N=2048;R=np.random.default_rng(11)
def noise(s,seed=None):
    r=np.random.default_rng(seed) if seed is not None else R;a=G(r.standard_normal((N,N)),s,mode='wrap');return a/a.std()
def fine(s1,s2):a=noise(s1)-noise(s2)*.6;return a/a.std()
def smooth(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def save(name,rgb,h,rough,depth,metres):
    # height in metres -> normal
    px=metres/N;dx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*px);dy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*px);n=np.stack([-dx*depth,dy*depth,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
    nm=np.stack([n[...,0]*.5+.5,n[...,1]*.5+.5,np.clip(rough,0,1)],-1)
    for sub,s in (('hi',N),('',1024)):
        d=os.path.join(OUT,sub);Image.fromarray((np.clip(rgb,0,1)*255+.5).astype('u1')).resize((s,s),Image.LANCZOS).save(f'{d}/{name}_c.webp',quality=88,method=6);Image.fromarray((np.clip(nm,0,1)*255+.5).astype('u1')).resize((s,s),Image.LANCZOS).save(f'{d}/{name}_n.webp',quality=90,method=6)
yy,xx=np.mgrid[0:N,0:N]/N
def col(h):return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
def wallpaper(): # 2.4 m square: four 60 cm drops, a pale ribbon and a small chevron sprig printed on woven paper
    M=2.4;x=xx*M;y=yy*M;w=.6;u=(x%w)/w;stripe=smooth(.0,.012,u%.25)*smooth(.25,.238,u%.25);band=(np.floor(u*4)%2);base=col('bcab55')*(1+.0*band[...,None]);rgb=np.ones((N,N,3))*base
    rgb*=(1+.028*(band*2-1))[...,None]
    # printed motif, one every 15 cm, offset from drop to drop
    cx=((x/.15+.5*np.floor(y/.2))%1-.5)*.15;cy=((y/.2)%1-.5)*.2;v=np.abs(cy+np.abs(cx)*.8-.0);chev=np.zeros((N,N))
    for o in (-.02,0,.02):
        q=np.abs(cy+o-np.abs(cx)*.75);chev=np.maximum(chev,smooth(.0034,.0014,q)*smooth(.036,.03,np.abs(cx)))
    dot=smooth(.0052,.0036,np.hypot(cx,cy-.047));ink=np.clip(chev*.8+dot,0,1)*(1-.45*smooth(-.4,1.6,noise(3)))
    rgb=rgb*(1-.17*ink[...,None]*np.array([.75,.9,1.25]))
    weave=np.sin(xx*N*np.pi/3.2)*.5+np.sin(yy*N*np.pi/4)*.5;fib=fine(1,3)
    rgb*=(1+.012*weave+.02*fib+.007*noise(70)+.005*noise(18))[...,None]
    seam=np.minimum(x%w,w-x%w);line=smooth(.0026,.0,seam);lift=smooth(.02,.0,seam)*smooth(-.2,1.4,noise(60))
    rgb*=(1-.2*line-.05*lift)[...,None];rgb=rgb*(1-np.array([.0,.03,.09])*np.clip(noise(40),0,2)[...,None]*.1)
    h=.00016*weave+.00009*fib+.00028*ink+.0009*lift-.0004*line+.0007*noise(46)*.5;rough=.74+.05*fib*.5-.12*ink+.05*noise(30)*.4
    save('wallpaper',rgb,h,rough,1.0,M)
def carpet(): # 1.2 m square of loop pile, each loop about 5 mm
    M=1.2;n=230;pts=(np.stack(np.meshgrid(np.arange(n),np.arange(n)),-1)+R.uniform(.12,.88,(n,n,2)));s=N/n;gx=xx*n;gy=yy*n;i0=np.floor(gx).astype(int);j0=np.floor(gy).astype(int);best=np.full((N,N),9.);second=np.full((N,N),9.);idx=np.zeros((N,N),int);dirx=np.zeros((N,N));diry=np.zeros((N,N))
    for dj in (-1,0,1):
        for di in (-1,0,1):
            i=i0+di;j=j0+dj;p=pts[j%n,i%n];px=p[...,0]+(i-i%n);py=p[...,1]+(j-j%n);d=np.hypot(gx-px,gy-py);m=d<best;second=np.where(m,best,np.minimum(second,d));idx=np.where(m,(j%n)*n+i%n,idx);dirx=np.where(m,gx-px,dirx);diry=np.where(m,gy-py,diry);best=np.where(m,d,best)
    r1=R.uniform(0,1,n*n)[idx];a=R.uniform(0,np.pi,n*n)[idx];hue=R.uniform(0,1,n*n)[idx];loop=np.clip(1-best*best*1.5,0,1);strand=np.sin((dirx*np.cos(a)+diry*np.sin(a))*17)*.5+.5
    tone=np.where((hue<.62)[...,None],col('958643'),np.where((hue<.9)[...,None],col('776a33'),col('b3a55f')))
    shade=.5+.5*loop**.8;edge=smooth(.0,.22,second-best)
    rgb=tone*(shade*(.74+.26*edge)*(.86+.16*strand)*(.9+.2*r1))[...,None];walk=noise(150)*.5+noise(60)*.3;rgb*=(1+.018*walk+.03*noise(1))[...,None]
    h=(loop**.7*.0034+strand*.0005+r1*.0008)*(.6+.4*edge)+.0004*noise(1);save('carpet',rgb,h,.93-.05*strand,.62,M)
def ceiling(): # 2.4 m square, sixteen 60 cm mineral tiles in a painted metal grid
    M=2.4;x=xx*M;y=yy*M;w=.6;gx=np.minimum(x%w,w-x%w);gy=np.minimum(y%w,w-y%w);g=np.minimum(gx,gy);bar=smooth(.0132,.0118,g);tile=np.floor(x/w)+4*np.floor(y/w);t=R.uniform(-1,1,16)[tile.astype(int)]
    f=fine(1.2,6);pit=smooth(1.75,2.7,fine(1.6,5));worm=smooth(.10,.0,np.abs(noise(7,3))*1)*smooth(.6,1.5,noise(9,4));pit=np.clip(pit+worm*.8,0,1)*(1-bar)
    rgb=np.ones((N,N,3))*col('cfc7a6')*(1+.03*t+.018*f)[...,None];rgb*=(1-.2*pit)[...,None];rgb=rgb*(1-np.array([.01,.035,.10])*np.clip(noise(55)-.7,0,2)[...,None]*.08)
    rgb=rgb*(1-bar[...,None])+col('ded8c0')*(1+.012*noise(12))[...,None]*bar[...,None];lip=smooth(.0118,.0128,g)*smooth(.0175,.0135,g);rgb*=(1-.42*lip)[...,None];screw=0
    h=.0016*bar-.0012*pit+.00022*f-.0012*smooth(.02,.013,g)*(1-bar);save('ceiling',rgb,h,(.9+.04*f)*(1-bar)+.42*bar,.8,M)
def panelpaint(): # 1.2 m of eggshell-painted timber for skirting, door frames and picture rails
    M=1.2;g=noise((1.2,60));br=noise((.8,14));rgb=np.ones((N,N,3))*col('b3a878')*(1+.02*br+.018*noise(90)+.008*fine(1,4))[...,None];chip=smooth(3.6,4.1,noise(9))*smooth(.2,1,noise(30));rgb=rgb*(1-chip[...,None])+col('6e5a3a')*chip[...,None]
    save('panelpaint',rgb,.00006*g+.00009*br-.0004*chip,.46+.03*br+.3*chip,1.0,M)
def suitcloth(): # 30 cm of tightly woven field cloth with a ripstop grid, near white so that it takes any colour
    M=.3;t=2*np.pi;a=np.sin(xx*t*150);b=np.sin(yy*t*150);ov=np.where((np.floor(xx*150)+np.floor(yy*150))%2>0,a*a,b*b);gx=np.abs((xx*30)%1-.5);gy=np.abs((yy*30)%1-.5);rip=np.maximum(smooth(.44,.49,gx),smooth(.44,.49,gy));f=fine(1,3)
    rgb=np.ones((N,N,3))*.66*(1+.05*(ov-.5)+.022*f+.018*noise(120)-.05*rip)[...,None];save('suitcloth',rgb,.00006*ov+.00002*f+.00005*rip,.72+.05*(ov-.5)+.04*noise(60)*.4,.8,M)
def tar(): # wet black, like oil that has almost set: broad slow swells, no crumple
    M=.55;q=noise(95)+.45*noise(42);r=noise((60,16))*.35;f=fine(1,3);rgb=np.ones((N,N,3))*col('101214')*(1+.10*noise(110)+.02*f)[...,None];save('tar',rgb,.0011*q+.0004*r+.000008*f,.24+.035*noise(60)+.01*f,.8,M)
def flesh(): # wet muscle: long soft bundles with a thin pale sheath between some of them
    M=.55;wx=xx+.012*noise(130)+.004*noise(50);b=np.sin(wx*2*np.pi*22+.9*noise((150,60)))*.5+.5;t=np.sin(wx*2*np.pi*88+1.6*noise((90,30)))*.5+.5;sheath=smooth(.16,.0,b)*smooth(-.2,1.2,noise((160,50)));f=fine(1,3)
    rgb=np.ones((N,N,3))*col('6d1d1a')*(.80+.24*b+.07*t+.07*noise(80)+.02*f)[...,None];rgb=rgb*(1-.34*sheath[...,None])+col('b98a78')*.34*sheath[...,None];save('flesh',rgb,.0011*b**.7+.00016*t+.0006*noise(70),.34+.10*sheath+.03*noise(40),.62,M)
def skin(): # pale skin: pores, a fine net of creases and a slow uneven flush, nothing painted on
    M=.55;p1=smooth(1.1,2.6,fine(2.2,5));net=np.minimum(np.abs(noise(9,21)),np.abs(noise(8,22)));cr=smooth(.09,.0,net);fl=noise(130);f=fine(1,3);vein=smooth(.05,.0,np.abs(noise(70,31)))*smooth(.2,1.3,noise(120,32))
    rgb=np.ones((N,N,3))*col('c4a99a')*(1+.018*f)[...,None];rgb=rgb*(1+np.array([.045,-.02,-.03])*fl[...,None]);rgb=rgb*(1-.10*p1-.045*cr)[...,None];rgb=rgb*(1-np.array([.16,.09,.04])*vein[...,None]);save('skin',rgb,-.00010*p1-.00007*cr+.00003*f+.00025*noise(34),.52+.05*fl*.5+.05*p1,.8,M)
if __name__=='__main__':
    import sys
    for n in sys.argv[1:] or ['wallpaper','carpet','ceiling','panelpaint','suitcloth','tar','flesh','skin']:globals()[n]();print(n)
