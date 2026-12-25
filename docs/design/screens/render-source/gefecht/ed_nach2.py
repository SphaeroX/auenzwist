t=open('kern_part.js',encoding='utf8').read()
def rep(a,b,n=1):
    global t
    assert t.count(a)==n,(t.count(a),a[:90]);t=t.replace(a,b)
rep("b.push(at(0,.6,0,-.95));A.flagpole(b,'binsenfurt',7.2,3.1,2.8,1.4)","b.push(at(0,.6,0,.75));A.flagpole(b,'binsenfurt',7.4,3.8,3.3,1.4)")
rep("const m=at(.95,0,.7,-.1,1.02);PP.put('standardK',m,{...o,seed:5});bannerAt(m,'binsenfurt',4.0,1.5,1.35,1.2,-.35)","const m=at(1.1,0,.75,.75,1.02);PP.put('standardK',m,{...o,seed:5});bannerAt(m,'binsenfurt',4.0,1.5,1.35,.5,-.3)")
i=t.index(" for(const[u,v,r]of[[-.25,-1.72,-.12]");j=t.index("\n",i);t=t[:i]+t[j+1:]
rep("for(let i=0;i<2;i++)b.add('oak',beam(V(-1.2+i*1.2","b.add('oak',box(7,.1,5,0,3.02,0),.07);for(let i=0;i<2;i++)b.add('oak',beam(V(-1.2+i*1.2")
open('kern_part.js','w',encoding='utf8').write(t)
k=open('kern.py',encoding='utf8').read();a="win:'62_17_17_31.5_5.6_-12_40'";assert a in k
open('kern.py','w',encoding='utf8').write(k.replace(a,"win:'63_17_15_30_6.2_-12_39'"))
for f in('figlib/addposes.py','figlib/poses.mjs'):
    p=open(f,encoding='utf8').read();a="{o:'knight',helm:'coif',band:'sling'}";assert p.count(a)==1;open(f,'w',encoding='utf8').write(p.replace(a,"{o:'soldier',helm:'bare',band:'sling'}"))
