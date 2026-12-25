# Alte Waffenbrueder: gerechnete Figuren als lavierte Federzeichnung auf den gezeichneten Grund setzen.
# Vorher: bash r.sh sheet out/final/bro.jpg 48 1.5 1440 960 2000 "&bro=1" und out/bro-grund.png (panels/world-shot.cjs)
from PIL import Image,ImageFilter
import numpy as np
S=(1032,688)
im=Image.open('out/final/bro.jpg').convert('RGB');a=np.asarray(im).astype(float)/255
bg=np.median(a[:20,:20].reshape(-1,3),0);d=np.abs(a-bg).max(2);m=np.clip((d-.03)/.06,0,1)
m=np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)))/255.
L=a@[.3,.59,.11]
def bl(x,r):return np.asarray(Image.fromarray(np.float32(x)).filter(ImageFilter.GaussianBlur(r)) if 0 else gb(x,r))
def gb(x,r):
    n=int(r*3)+1;k=np.exp(-.5*(np.arange(-n,n+1)/r)**2);k/=k.sum()
    x=np.apply_along_axis(lambda v:np.convolve(np.pad(v,n,'edge'),k,'valid'),0,x);return np.apply_along_axis(lambda v:np.convolve(np.pad(v,n,'edge'),k,'valid'),1,x)
# Federstrich: Differenz zweier Unschaerfen, dazu Umriss
dog=gb(L,2.6)-gb(L,.9);ink=np.clip((dog-.012)/.05,0,1)
gy,gx=np.gradient(gb(m,.8));edge=np.clip(np.hypot(gx,gy)*2.6,0,1)
ink=np.clip(ink*m*.6+edge,0,1)*.88
# Lavierung: Farben gedaempft, Lichter heben, Tiefen begrenzen
g=np.stack([gb(a[...,c],1.6) for c in range(3)],2);l=(g@[.3,.59,.11])[...,None]
w=l+(g-l)*.85;w=.32+.74*np.power(np.clip(w,0,1),.78);w=np.clip(w,0,1)
out=1-(1-w)*m[...,None];INK=np.array([.165,.13,.105]);out=out*(1-ink[...,None])+INK*ink[...,None]
G=Image.open('out/bro-grund.png').convert('RGB').resize(S);G=np.asarray(G).astype(float)/255
f=.93;w0,h0=int(S[0]*f),int(S[1]*f);x0,y0=(S[0]-w0)//2,int(S[1]*.045)
F=Image.fromarray((out*255).astype('uint8')).resize((w0,h0),Image.LANCZOS);A=Image.fromarray((m*255).astype('uint8')).resize((w0,h0),Image.LANCZOS)
B=Image.fromarray((G*255).astype('uint8'));B.paste(F,(x0,y0),A)
B.save('../project/assets/screens/map/bonus-waffenbrueder.jpg',quality=88);print('ok')
