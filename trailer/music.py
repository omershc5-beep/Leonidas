import numpy as np, wave, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SR=48000;D=20.0;N=int(SR*D);t=np.arange(N)/SR
rng=np.random.default_rng(7)
L=np.zeros(N);R=np.zeros(N)
def add(sig,start,gain=1.0,pan=0.0):
    i=int(start*SR);j=min(N,i+len(sig));s=sig[:j-i]*gain
    L[i:j]+=s*np.cos((pan+1)*np.pi/4)*1.41;R[i:j]+=s*np.sin((pan+1)*np.pi/4)*1.41
def lp_noise(n,cut,white=None):
    w=rng.standard_normal(n) if white is None else white
    F=np.fft.rfft(w);f=np.fft.rfftfreq(n,1/SR);F*=1/(1+(f/cut)**4);return np.fft.irfft(F,n)
def saw(freq,dur,bright,det=0.0):
    n=int(dur*SR);tt=np.arange(n)/SR;out=np.zeros(n)
    b=bright if np.ndim(bright) else np.full(n,bright)
    for k in range(1,40):
        if k*freq>12000:break
        out+=np.sin(2*np.pi*k*freq*(1+det)*tt+k)*np.exp(-k/np.maximum(b,.5))/k
    return out
def env(n,a,d,sustain=0):
    e=np.ones(n);ai=max(1,int(a*SR));e[:ai]=np.linspace(0,1,ai);tt=np.arange(n)/SR
    e*=np.where(tt>a,np.exp(-(tt-a)/d),1) if d else 1
    return e
def taiko(dur=1.2,f0=130,f1=48):
    n=int(dur*SR);tt=np.arange(n)/SR;f=f1+(f0-f1)*np.exp(-tt*18);ph=2*np.pi*np.cumsum(f)/SR
    body=np.sin(ph)*np.exp(-tt*4.5);slap=lp_noise(n,1800)*np.exp(-tt*40)*.6
    return body+slap
def kick(): n=int(.5*SR);tt=np.arange(n)/SR;f=45+120*np.exp(-tt*30);return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*8)
def tom(f=95): n=int(.4*SR);tt=np.arange(n)/SR;ff=f*(1+.5*np.exp(-tt*25));return np.sin(2*np.pi*np.cumsum(ff)/SR)*np.exp(-tt*9)+lp_noise(n,2500)*np.exp(-tt*50)*.25
def tick(): n=int(.06*SR);tt=np.arange(n)/SR;return np.sin(2*np.pi*1900*tt)*np.exp(-tt*90)
def bell(f): n=int(2.5*SR);tt=np.arange(n)/SR;return sum(np.sin(2*np.pi*f*m*tt)*np.exp(-tt*(2+m))*a for m,a in [(1,1),(2.76,.4),(5.4,.2)])
A1,E2,A2,C3,E3,F2,G2,A3,C4,E4=55,82.41,110,130.81,164.81,87.31,98,220,261.63,329.63

# 0-9.6s: tension drone, opening slowly, plus a clock tick
dn=int(9.2*SR);tt=np.arange(dn)/SR;br=1+tt*0.95
dr=(saw(A1,9.2,br)+saw(A1,9.2,br,.004)+.7*saw(E2,9.2,br,-.003))*np.minimum(1,tt/1.5)*(0.35+0.65*tt/9.2)
dr[-int(.03*SR):]*=np.linspace(1,0,int(.03*SR))
add(dr,0,.16)
for k in range(int(9.1/.5)):add(tick(),k*.5,.05+k*.004,(-1)**k*.4)
# hits on every cut
for c in [0,2.0,3.8,5.6,6.87,7.6]:add(taiko(),c,.55)
add(taiko(f0=160,f1=60),6.87,.25,.3)
# riser into the black beat
rn=int(2.0*SR);rt=np.arange(rn)/SR
ris=lp_noise(rn,600)*0;ris=np.zeros(rn)
for f in np.linspace(300,4000,24):ris+=np.sin(2*np.pi*(f*(1+rt*1.2))*rt+rng.uniform(0,6))
ris*= (rt/2.0)**2/24;add(ris+lp_noise(rn,3000)*(rt/2)**3*.5,7.2,.5)
# black beat: heartbeat
for h in [9.3,9.62]:add(kick(),h,.75)
# THE REVEAL at 10.0: boom + thunder + brass
bn=int(3*SR);bt=np.arange(bn)/SR
add(np.sin(2*np.pi*np.cumsum(38+30*np.exp(-bt*6))/SR)*np.exp(-bt*1.3),10.0,1.0)
th=np.cumsum(rng.standard_normal(int(2.5*SR)));th-=np.convolve(th,np.ones(2000)/2000,'same');th/=np.abs(th).max()
add(th*np.exp(-np.arange(len(th))/SR*2.2),10.0,.9,-.2)
add(lp_noise(int(1.5*SR),5000)*np.exp(-np.arange(int(1.5*SR))/SR*6),10.0,.5,.2)
hn=int(2.2*SR);ht=np.arange(hn)/SR;hb=2+10*np.exp(-ht*1.5)+ht*0
brass=sum(saw(f,2.2,hb,d) for f,d in [(A2,0),(E3,.003),(A3,-.002),(C4,.002)])*np.minimum(1,ht/.06)*np.exp(-ht*.9)
add(brass,10.12,.2)
add(taiko(1.4,170,45),11.4,.8);add(lp_noise(int(.8*SR),2500)*np.exp(-np.arange(int(.8*SR))/SR*7),11.4,.5) # the kick lands
# 10.0-16.6: driving drums at 140 bpm + chord pad Am F G Am
beat=60/140
for k in range(int((16.6-10.0)/beat*2)):
    tm=10.0+k*beat/2
    if tm>=16.55:break
    if k%2==0:add(kick(),tm,.55)
    if k%4==2:add(taiko(.8,150,70),tm,.35,.2)
    if k%2==1:add(tom(120 if k%4==1 else 95),tm,.22,-.3)
for i,(chord,st) in enumerate([((A2,C3,E3),10.0),((F2,A2,C3),12.4),((G2,98*1.5,E3*.75*2/1.5*1.5/1.5),14.6)]):
    dur=2.4 if i<2 else 2.0;n=int(dur*SR);ct=np.arange(n)/SR
    pad=sum(saw(f,dur,3+2*np.sin(ct*3)**2,d) for f,d in zip(chord,(0,.003,-.003)))*np.minimum(1,ct/.2)*np.minimum(1,(dur-ct)/.15)
    add(pad,st,.09)
for c in [12.4,14.6]:add(taiko(),c,.6)
# 16.6: final hit and a held A chord for the CTA, then a bell when the button lands
add(taiko(1.8,140,40),16.6,.9);add(np.sin(2*np.pi*np.cumsum(36+20*np.exp(-bt*5))/SR)*np.exp(-bt*1.0),16.6,.7)
fn=int(3.4*SR);ft=np.arange(fn)/SR
fin=sum(saw(f,3.4,4,d) for f,d in [(A2,0),(E3,.002),(A3,-.002),(277.18,.001),(E4,0)])*np.minimum(1,ft/.05)*np.exp(-ft*.55)
add(fin,16.6,.13)
add(bell(880),18.17,.18,.3);add(bell(1318.5),18.5,.1,-.3)
# master
mix=np.stack([L,R],1);mix=np.tanh(mix*1.3);mix/=np.abs(mix).max()/0.89
fade=int(.4*SR);mix[-fade:]*=np.linspace(1,0,fade)[:,None]
with wave.open('music.wav','wb') as w:
    w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((mix*32767).astype('<i2').tobytes())
print('ok')
