import json,sys,subprocess,numpy as np
from PIL import Image
from scipy.optimize import least_squares
from scipy.ndimage import gaussian_filter
from fit import proj
def lum(f):
    a=np.asarray(Image.open(f).convert('L'),float);return a-gaussian_filter(a,12)
def shift(a,b): # b liegt um d gegen a verschoben
    w=np.hanning(64)[:,None]*np.hanning(64);A=np.fft.fft2((a-a.mean())*w);B=np.fft.fft2((b-b.mean())*w);C=np.conj(A)*B;c=np.real(np.fft.ifft2(C/(np.abs(C)**.7+1e-3)));i=np.unravel_index(c.argmax(),c.shape);s=c.max()/c.std()
    o=[]
    for ax in(0,1):
        g=lambda d:c[tuple((i[k]+(d if k==ax else 0))%64 for k in(0,1))];l,m,r=g(-1),g(0),g(1);v=i[ax]+.5*(l-r)/(l-2*m+r+1e-9);o.append(v-64 if v>32 else v)
    return o[1],o[0],s
n=sys.argv[1];q=np.array([float(v) for v in sys.argv[2].split('_')]);old=lum(f'tmp/{n}.jpg')
for it in range(int(sys.argv[3])):
    subprocess.run(['bash','r.sh',n,f'tmp/r_{n}.jpg','4','1','1600','720','_'.join(f'{v:.4f}' for v in q)+'&pts=1'],capture_output=True)
    new=lum(f'tmp/r_{n}.jpg');P=json.load(open(f'tmp/r_{n}.jpg.json'));X=[];U=[];sc=[]
    for px,py,x,y,z in P:
        if px<32 or py<32 or px>1568 or py>688:continue
        s=(slice(py-32,py+32),slice(px-32,px+32));dx,dy,c=shift(new[s],old[s])
        if c>9:X.append((x,y,z));U.append((px+dx,py+dy))
    X=np.array(X);U=np.array(U);d0=proj(q,X)-U
    def full(p):return np.array([*p[:3],p[3],q[4],p[4],p[5]])
    r=least_squares(lambda p:(proj(full(p),X)-U).ravel(),[*q[:4],q[5],q[6]],loss='cauchy',f_scale=.5,x_scale=[10,10,10,5,5,5]);q=full(r.x);e=np.linalg.norm(proj(q,X)-U,axis=1)
    print(n,it,len(X),'vorher',np.median(np.linalg.norm(d0,axis=1)).round(2),'nachher',np.median(e).round(3),'_'.join(f'{v:.3f}' for v in q),flush=True)
