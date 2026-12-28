# Setzt war_part.js in main.js ein (Task_12) und hebt für ?war=height einen Hügel an. Arbeitskopie von „gefecht“:
# fertiges main.js als main.gefecht.js, land.js als land.gefecht.js ablegen, dann python war.py
import re
t=open('main.gefecht.js',encoding='utf8',newline='').read().replace('\r\n','\n')
def rep(a,b):
    global t
    assert t.count(a)==1,(a[:80],t.count(a));t=t.replace(a,b)
i=t.index("if(k==='smithy'){")+len("if(k==='smithy'){");j=t.index("A.chimney(b,.3,3.2,-1.5,2.4,.95);",i)+len("A.chimney(b,.3,3.2,-1.5,2.4,.95);")
part=open('war_part.js',encoding='utf8').read().replace('/*SMITHY*/',t[i:j])
rep("const MW=3.4,MD=1.6,","let MW=3.4,MD=1.6;const ")
rep("function mark(x,z){","function mark(x,z){return WAR?warMark(x,z):mark1(x,z)}\nfunction mark1(x,z){")
rep("function trample(x,z){","function trample(x,z){if(WAR)return warTrample(x,z);")
# Linie aus freien Punkten: nutzt denselben Streifen wie die Truppmarkierung
g0=t.index("function groundLine(){");g1=t.index("const FS=1.4;",g0);g=t[g0:g1]
k=g.index(" const P=[],U=[],I=[]");line=g[k:]
line=line.replace("function groundLine","function x")
rl="function ringLine(pp){const c=1,s=0,pts=[],MV=0,OWN={x:0,z:0};for(let i=0;i<pp.length-1;i++){const p=pp[i],q=pp[i+1],l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.round(l/.12));for(let k=0;k<n;k++)pts.push([p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n])}\n"+line
t=t[:g1]+rl+t[g1:]
rep("function troops(){","function troops(){if(WAR)return war();")
rep("function letter(){",part+"\nfunction letter(){")
rep("if(TR&&!MK&&mark(x,z)<.34)continue;","if(TR&&!MK&&(mark(x,z)<.34||WAR&&warDrop(x,z)))continue;")
rep("const S=new THREE.Scene();","const S=new THREE.Scene();if(Q.get('war')==='height')L.HILL.on=true;")
open('main.js','w',encoding='utf8',newline='\n').write(t)
l=open('land.gefecht.js',encoding='utf8',newline='').read().replace('\r\n','\n')
a="h=mix(Math.max(h,1.25),h,ss(1.2,5,c))}\n return h}"
assert l.count(a)==1
l=l.replace(a,a.replace(" return h}"," if(HILL.on)h+=HILL.h*(1-ss(.3,1,Math.hypot((x-HILL.x)/HILL.r,(z-HILL.z)/HILL.r)));\n return h}"))
l=l.replace("export const SIEGE={on:false};","export const SIEGE={on:false};export const HILL={on:false,x:48.6,z:-66.4,r:10.5,h:4.6};")
assert 'HILL={' in l
open('land.js','w',encoding='utf8',newline='\n').write(l)
