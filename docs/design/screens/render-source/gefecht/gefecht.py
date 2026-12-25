t=open('main.orig.js',encoding='utf8').read()
def rep(a,b,n=1):
    global t
    assert t.count(a)>=1,a[:80]
    t=t.replace(a,b,n)
rep("GAME=Q.get('g')==='1';","GAME=Q.get('g')==='1',TR=MODE==='troops',LE=MODE==='letter',NW=TR||LE;if(NW)L.FIELDS[4].x=9999;")
# Kamera / Licht
rep("const G=new THREE.Group();S.add(G);","""if(NW){const k=(Q.get('c')||(TR?'39.3_16.5_-94_39.8_.7_-61.5_31':'62_21_-50_73.5_2.5_-97_31')).split('_').map(Number);cam.fov=k[6];cam.position.set(k[0],k[1],k[2]);cam.lookAt(k[3],k[4],k[5]);cam.updateProjectionMatrix();sunDir=(TR?V(-.80,.60,-.30):V(-.70,.58,.42)).normalize();center=TR?V(38,0,-62):V(76,0,-95);ext=TR?70:95}
const G=new THREE.Group();S.add(G);""")
# Baeume freihalten
rep("if(L.field(x,z))continue;if(x>12","if(L.field(x,z))continue;if(TR&&x>8&&x<74&&z<-46&&z>-122)continue;if(LE&&x>30&&x<92&&z<-46&&z>-128)continue;if(x>12")
rep("const Rn=SG?85:130,ct=SG?V(28,0,4):V(62,0,30);","const Rn=SG?85:TR?62:LE?85:130,ct=SG?V(28,0,4):TR?V(38,0,-62):LE?V(76,0,-100):V(62,0,30);")
rep("const k=.8+.42*r();gr.push([x,q.h,z,.8+.5*r(),","const k=.8+.42*r();if(TR&&mark(x,z)<.34)continue;const tm=TR?trample(x,z):LE?.7:1;gr.push([x,q.h,z,.8+.5*r(),tm*")
rep("PS=MODE==='world'?1.22:1","PS=MODE==='world'||NW?1.22:1")
# Palisade mit Tor am Weg
rep("A.palisade(b,[[20,-26],[21,-46],[40,-50],[60,-46],[63,-30]],hf,2.2,.26);","if(NW){A.palisade(b,[[20,-26],[21,-46],[39.4,-49.9]],hf,2.2,.26);A.palisade(b,[[45.6,-48.9],[60,-46],[63,-30]],hf,2.2,.26);for(const[x,z]of[[39.6,-49.9],[45.4,-48.9]])b.add('oak',block(.42,3.6,.42,x,hf(x,z)-.3,z));for(const[x,z,a]of[[38.1,-51.2,.75],[46.9,-50.4,2.2]]){b.push(at(x,hf(x,z)+.15,z,a));for(let i=0;i<10;i++)b.add('plank',block(.27,2.5,.09,-1.35+i*.3,0,0),rnd(.8,1.05));for(const y of[.5,1.9])b.add('oak',box(2.9,.18,.08,0,y,.08));b.add('oak',beam(V(-1.3,.5,.1),V(1.3,1.9,.1),.14));b.pop()}}else A.palisade(b,[[20,-26],[21,-46],[40,-50],[60,-46],[63,-30]],hf,2.2,.26);")
rep("  village();\n","  if(!TR)village();\n")
# Schaf als Funktion
i0=t.index("const x=22+rnd(0,26),z=66-rnd(0,9)-(x-22)*.22;b.push(");i1=t.index("b.pop()}",i0)+len("b.pop()")
body=t[i0+len("const x=22+rnd(0,26),z=66-rnd(0,9)-(x-22)*.22;"):i1]
t=t[:i0]+"const x=22+rnd(0,26),z=66-rnd(0,9)-(x-22)*.22;sheep(x,z,i,1.1,rnd(6))"+t[i1:]
body=body.replace("z,rnd(6),1.1)","z,ry,sc)");assert "ry,sc" in body
rep("function village(){","function sheep(x,z,i,sc,ry){"+body+"}\nfunction village(){")
rep("else if(SG)siege();else world();","else if(SG)siege();else{world();if(TR)troops();if(LE)letter()}")
rep("const fg=(pose,x,z,ry=0",open('gefecht_part.js',encoding='utf8').read()+"\nconst fg=(pose,x,z,ry=0")
rep('if(r()<.02)fl.push','if(r()<(NW?0:.02))fl.push')
rep('/e*.085,1.,-(hz-h)/e*.085','/e*${LE?.05:.085},1.,-(hz-h)/e*${LE?.05:.085}')
rep("metalness:.75,color:'#c3c6c8'},.2,1.1)","metalness:.35,color:'#d6dadc'},.2,.75)")
i0=t.index("function sheep(");i1=t.index("b.pop()}",i0)+len("b.pop()}")
t=t[:i0]+open('sheep_part.js',encoding='utf8').read().strip()+t[i1:]
open('main.js','w',encoding='utf8').write(t)
