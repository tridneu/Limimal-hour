# Two sounds the smashing needs, made from noise and ringing: glass breaking and wood splitting.   python3 tools/m94_sounds.py
import numpy as np,subprocess
SR=44100;r=np.random.default_rng(4)
def save(n,x):
    x=np.asarray(x);x=x/np.abs(x).max()*.9;subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','112k',f'assets/audio/s_{n}.mp3'],input=x.astype('<f4').tobytes())
def hp(x,f):
    F=np.fft.rfft(x);w=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(F*(w/np.hypot(w,f))**2,len(x))
def bp(x,a,b):
    F=np.fft.rfft(x);w=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(F*(w/np.hypot(w,a))**2/(1+(w/b)**4),len(x))
L=int(1.5*SR);t=np.arange(L)/SR;g=hp(r.normal(size=L),2500)*np.exp(-t*26)*1.1+bp(r.normal(size=L),200,900)*np.exp(-t*40)*.8
for i in range(95):
    a=int((r.random()**2.1)*1.05*SR) if i>14 else int(r.random()*.03*SR);f=r.uniform(2300,9800);d=r.uniform(14,60);n=L-a;q=np.arange(n)/SR;g[a:]+=r.uniform(.05,.32)*np.exp(-q*d)*(np.sin(6.283*f*q)+.5*np.sin(6.283*f*1.53*q))*(1-.75*a/L)
save('glass',g)
L=int(.9*SR);t=np.arange(L)/SR;g=bp(r.normal(size=L),90,420)*np.exp(-t*17)*1.6
for i in range(34):
    a=int((r.random()**1.7)*.5*SR);n=int(r.uniform(.006,.05)*SR);q=np.arange(n)/SR;e=min(n,L-a);g[a:a+e]+=(bp(r.normal(size=n),r.uniform(500,1500),r.uniform(2500,6000))*np.exp(-q*r.uniform(60,220))*r.uniform(.5,1.6))[:e]*(1-.8*a/L)
save('splinter',g)
