# Draws the grass, wheat, reed and flower cards blade by blade (original artwork, no outside sources).
import numpy as np,math,random
from PIL import Image,ImageDraw,ImageFilter
import os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','tex');S=1024;K=2
def lerp(a,b,t):return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
def card(name,fn,seed):
    random.seed(seed);W=S*K;im=Image.new('RGBA',(W,W),(90,96,50,0));h=Image.new('L',(W,W),128);d=ImageDraw.Draw(im);dh=ImageDraw.Draw(h);fn(d,dh,W);a=im.split()[3]
    # bleed colour outwards so that small mip levels keep it
    rgb=im.convert('RGB');base=rgb.copy();arr=np.asarray(rgb).astype(float);al=np.asarray(a).astype(float)/255
    from scipy import ndimage as nd
    n=nd.gaussian_filter(al,30)+1e-4;bl=np.stack([nd.gaussian_filter(arr[...,i]*al,30)/n for i in range(3)],-1);arr=arr*al[...,None]+bl*(1-al[...,None])
    c=Image.fromarray(np.dstack([np.clip(arr,0,255),al*255]).astype('uint8'),'RGBA').resize((S,S),Image.LANCZOS);aa=np.asarray(c).copy();aa[...,3]=np.clip(aa[...,3].astype(float)*1.35,0,255);Image.fromarray(aa,'RGBA').save(f'{OUT}/{name}_c.webp',quality=90,method=6)
    H=np.asarray(h.filter(ImageFilter.GaussianBlur(2)).resize((S,S))).astype(float)/255;gx=np.roll(H,1,1)-np.roll(H,-1,1);N=np.dstack([np.clip(.5+gx*2.2,0,1),np.full_like(H,.5),np.full_like(H,.72)]);Image.fromarray((N*255).astype('uint8')).save(f'{OUT}/{name}_n.webp',quality=88,method=6);print(name)
def blade(d,dh,W,x0,h,w,lean,curl,c0,c1,n=26):
    L=[];R=[];M=[];y0=W*1.0
    for i in range(n+1):
        t=i/n;x=x0+lean*t*W*.5+curl*t*t*W*.5;y=y0-h*W*t*(1-.12*abs(curl)*t);hw=w*W*(1-t**2.2)*(.75+.5*min(1,t*4))/2;L.append((x-hw,y));R.append((x+hw,y));M.append((x,y))
    for i in range(n):
        t=i/n;c=lerp(c0,c1,t**.8);j=random.uniform(.96,1.04);q=lambda k:tuple(int(max(0,min(255,v*k*j))) for v in c)+(255,)
        d.polygon([L[i],M[i],M[i+1],L[i+1]],fill=q(.86));d.polygon([M[i],R[i],R[i+1],M[i+1]],fill=q(1.1));dh.polygon([L[i],M[i],M[i+1],L[i+1]],fill=90);dh.polygon([M[i],R[i],R[i+1],M[i+1]],fill=170)
        d.line([M[i],M[i+1]],fill=q(1.25),width=max(1,int(W*.0012)))
    return M
def grass(d,dh,W):
    for k in range(64):
        g=random.random();b=lerp((38,52,16),(58,60,24),g);t=lerp((118,150,52),(168,160,78),g*g)
        blade(d,dh,W,W*random.uniform(.16,.84),random.uniform(.32,.95)*(1-.25*(k<20)),random.uniform(.010,.021),random.uniform(-.28,.28),random.uniform(-.45,.45),b,t)
def ear(d,dh,W,M,awn=1):
    x,y=M[-1];x1,y1=M[-6];a=math.atan2(y-y1,x-x1);L=W*.17
    for i in range(11):
        t=i/10;px=x1+math.cos(a)*L*t;py=y1+math.sin(a)*L*t
        for s in(-1,1):
            q=a+s*.5;gx=px+math.cos(a+s*1.57)*W*.0085;gy=py+math.sin(a+s*1.57)*W*.0085;r=W*.0125*(1-.35*t);c=random.uniform(.85,1.12);col=tuple(int(v*c) for v in(196,154,82))+(255,)
            P=[(gx+math.cos(q)*r*1.7*math.cos(u)-math.sin(q)*r*.75*math.sin(u),gy+math.sin(q)*r*1.7*math.cos(u)+math.cos(q)*r*.75*math.sin(u)) for u in np.linspace(0,6.28,14)];d.polygon(P,fill=col,outline=(120,86,40,255));dh.polygon(P,fill=128+s*60)
            # a few long bristles, each on its own way, tapering to nothing
            if awn and i in(1,4,7,10):
                v=a+s*random.uniform(.10,.42);l=W*random.uniform(.09,.15);bx=random.uniform(-.12,.12);pt=[(gx+math.cos(v+bx*u)*l*u,gy+math.sin(v+bx*u)*l*u) for u in np.linspace(0,1,9)]
                for u in range(8):d.line([pt[u],pt[u+1]],fill=(212,182,118,255),width=max(2,int(W*.0036*(1-u/9))))
def wheat(d,dh,W):
    for k in range(10):blade(d,dh,W,W*random.uniform(.2,.8),random.uniform(.3,.6),random.uniform(.012,.02),random.uniform(-.4,.4),random.uniform(-.6,.6),(96,74,34),(186,150,84))
    for k in range(11):
        M=blade(d,dh,W,W*(.17+.066*k+random.uniform(-.02,.02)),random.uniform(.62,.82),.0085,random.uniform(-.1,.1),random.uniform(-.14,.14),(112,86,40),(196,160,88));ear(d,dh,W,M)
def reed(d,dh,W):
    for k in range(26):blade(d,dh,W,W*random.uniform(.18,.82),random.uniform(.5,.97),random.uniform(.012,.021),random.uniform(-.16,.16),random.uniform(-.3,.3),(48,52,26),(142,140,74))
    for k in range(4):
        M=blade(d,dh,W,W*random.uniform(.25,.75),random.uniform(.75,.9),.007,random.uniform(-.06,.06),.03,(70,66,34),(130,116,66));x,y=M[-5];w=W*.013;h=W*.1
        d.rounded_rectangle([x-w,y,x+w,y+h],radius=int(w),fill=(92,56,30,255));d.rectangle([x-w*.4,y+h*.05,x-w*.1,y+h*.95],fill=(120,78,44,255));dh.rounded_rectangle([x-w,y,x+w,y+h],radius=int(w),fill=150)
def flower(d,dh,W):
    for k in range(26):blade(d,dh,W,W*random.uniform(.2,.8),random.uniform(.2,.5),random.uniform(.010,.018),random.uniform(-.3,.3),random.uniform(-.4,.4),(40,56,20),(108,142,58))
    for k in range(9):
        M=blade(d,dh,W,W*random.uniform(.2,.8),random.uniform(.5,.86),.0065,random.uniform(-.15,.15),random.uniform(-.2,.2),(52,70,28),(96,128,56));x,y=M[-1];R=W*random.uniform(.038,.058);n=random.choice([6,7,8,11]);sq=random.uniform(.55,.95);r0=random.random()
        for ring,(f,c) in enumerate([(1,(214,62,84)),(.72,(238,104,120))]):
            for i in range(n):
                a=i/n*6.283+r0+ring*.4;px=x+math.cos(a)*R*.55*f;py=y+math.sin(a)*R*.55*f*sq;j=random.uniform(.86,1.12);P=[]
                for u in np.linspace(0,6.283,16):
                    ex=math.cos(u)*R*.56*f;ey=math.sin(u)*R*.3*f;P.append((px+ex*math.cos(a)-ey*math.sin(a),py+(ex*math.sin(a)+ey*math.cos(a))*sq))
                d.polygon(P,fill=tuple(int(min(255,v*j)) for v in c)+(255,),outline=(150,30,54,255));dh.polygon(P,fill=100+int(80*random.random()))
        d.ellipse([x-R*.24,y-R*.24*sq,x+R*.24,y+R*.24*sq],fill=(236,190,70,255))
import sys
for n,f,s in[('lf_grass',grass,4),('lf_wheat',wheat,7),('lf_reed',reed,3),('lf_flower',flower,12)]:
    if len(sys.argv)<2 or n in sys.argv[1:]:card(n,f,s)
