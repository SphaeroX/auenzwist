import sys
from PIL import Image
f,o=sys.argv[1:3];i=Image.open(f);ims=[]
for a in sys.argv[3:]:
    x,y,w,h=map(int,a.split(','));c=i.crop((x,y,x+w,y+h));k=min(800/w,600/h);ims.append(c.resize((int(w*k),int(h*k)),3))
W=Image.new('RGB',(1600,600*((len(ims)+1)//2)))
for k,c in enumerate(ims):W.paste(c,(k%2*800,k//2*600))
W.save(o,quality=88)
