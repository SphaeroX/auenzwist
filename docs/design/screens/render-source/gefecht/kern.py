exec(open('gefecht.py',encoding='utf8').read())
a=open('arch.orig.js',encoding='utf8').read();assert a.count("'sh_binsenfurt'")==1
open('arch.js','w',encoding='utf8').write(a.replace("'sh_binsenfurt'","'sh_'+CFG.sh").replace("const PI=Math.PI;","const PI=Math.PI;export const CFG={sh:'binsenfurt'};",1))
rep("TR=MODE==='troops',LE=MODE==='letter',NW=TR||LE;","MK=/^(dmg\\d|fire|wound|six)$/.test(MODE),WIN=MODE==='win',LOSS=MODE==='loss',HB=LOSS?'sturmhut':'binsenfurt',TR=MODE==='troops'||MK,LE=MODE==='letter',NW=TR||LE;A.CFG.sh='binsenfurt';")
rep("if(TR)troops();if(LE)letter()","if(MODE==='troops')troops();if(LE)letter();if(MK)marks();if(WIN)win();if(LOSS)loss()")
rep("if(TR&&mark(x,z)<.34)continue;","if(TR&&!MK&&mark(x,z)<.34)continue;if(MK&&bare(x,z,r))continue;")
rep("const tm=TR?trample(x,z)","const tm=MK?.36:TR?trample(x,z)")
rep("const G=new THREE.Group();S.add(G);","""if(MK||WIN||LOSS){const k=(Q.get('c')||KC[MODE.replace(/\\d/,'')]).split('_').map(Number);cam.fov=k[6];cam.position.set(k[0],k[1],k[2]);cam.lookAt(k[3],k[4],k[5]);cam.updateProjectionMatrix();if(MK){sunDir=V(-.80,.60,-.38).normalize();center=V(SX,0,SZ);ext=34}else if(WIN){sunDir=V(.52,.56,.62).normalize();center=V(5,0,-8);ext=95}else{sunDir=V(.50,.50,.70).normalize();center=V(-15,0,-8);ext=80}}
const G=new THREE.Group();S.add(G);""")
rep("let cam,sunDir,center,ext;","let cam,sunDir,center,ext;const SX=54,SZ=-94;const KC={dmg:'49.5_15.5_-125_54.6_5.6_-94_29.5',fire:'50_19_-128_54_4.9_-94_31',wound:'53_12_-114.5_54.3_2.5_-94_28',six:'54_12.5_-119_54.3_2.3_-93_30',win:'63_17_15_30_6.2_-12_39',loss:'16_30_11_-19_8.2_-14_50'};")
# Burg: Banner nach Besitzer, Wappenstein bleibt
i0=t.index("function castle()");i1=t.index("const PS=MODE")
c=t[i0:i1];c=c.replace("'sh_binsenfurt'","'sh_'+A.CFG.sh").replace("A.flagpole(b,'binsenfurt',5.4,3.4,3.0,1)","A.flagpole(b,HB,WIN||LOSS?6.9:5.4,WIN||LOSS?6:3.4,WIN||LOSS?5.4:3.0,1)").replace("A.flagpole(b,'binsenfurt',5.6,2.4,1.9,z)","A.flagpole(b,HB,WIN?7.6:5.6,WIN?3.6:2.4,WIN?3.4:1.9,z)").replace("A.flagpole(b,'binsenfurt'","A.flagpole(b,HB").replace("b.push(at(0,6.9,0));A.flag","b.push(at(0,6.9,0,WIN?1.3:0));A.flag").replace("b.push(at(13.4,gy+12.4,z));","b.push(at(13.4,gy+12.4,z,WIN?1.2:0));")
t=t[:i0]+c+t[i1:]
rep("PS=MODE==='world'||NW?1.22:1","PS=MODE==='world'||NW||WIN||LOSS?1.22:1")
rep("{house:'binsenfurt',seed:Math.abs(Math.round(x*13+z*7))+1,...o}","{house:HB,seed:Math.abs(Math.round(x*13+z*7))+1,...o}")
rep("  tr.forEach(([h,c,mn,row,cap],i)=>{","  if(!WIN&&!LOSS)tr.forEach(([h,c,mn,row,cap],i)=>{")
rep("  for(let i=0;i<4;i++){const[x,z,r]=P(PR-17","  if(!WIN&&!LOSS)for(let i=0;i<4;i++){const[x,z,r]=P(PR-17")
rep("  if(!TR)village();","  if(!TR&&!WIN&&!LOSS)village();")
rep("  for(const[x,z,r,p]of[[-27,-6,.8,'sack']","  if(WIN||LOSS)return;\n  for(const[x,z,r,p]of[[-27,-6,.8,'sack']")
# Sturmhut: Friede, Schwerter in der Scheide
i0=t.index(" [['marchA',-4.6");i1=t.index(" // Bogenschuetzen, nicht gewaehlt")
s=t[i0:i1]
for a_,b_ in(("'marchA',-4.6","'restA',-4.6"),("'marchC',-3.0","'restC',-3.0"),("'marchB',-1.35","'restB',-1.35"),("'runSword',.35","'restD',.35"),("'marchC',2.0","'restA',2.0"),("'marchA',3.5","'restC',3.5"),("'marchB',-4.1","'restB',-4.1"),("'marchA',-.85","'restC',-.85"),("'marchC',2.95","'restA',2.95"),("'marchB',4.4","'restD',4.4"),("'standardW'","'standardK'")):
    assert s.count(a_)==1,a_;s=s.replace(a_,b_)
t=t[:i0]+s+t[i1:]
rep("\nconst fg=(pose,x,z,ry=0","\n"+open('kern_part.js',encoding='utf8').read()+"\nconst fg=(pose,x,z,ry=0")
# Rauch und Flammen: Tiefenbild vor jedem Durchgang, danach Volumen
rep("  R.setRenderTarget(rt);R.setClearColor(BLD?0:FOGC,BLD?0:1);R.clear();R.render(S,cam);","  if(VOL)volPre(i);R.setRenderTarget(rt);R.setClearColor(BLD?0:FOGC,BLD?0:1);R.clear();R.render(S,cam);")
rep("if(TR&&x>8&&x<74&&z<-46&&z>-122)continue;","if(TR&&x>(MK?18:8)&&x<(MK?92:74)&&z<-46&&z>(MK?-170:-122))continue;")
rep("if(!SG)hs.forEach(([x,z,r,o],i)=>{","if(!SG)hs.forEach(([x,z,r,o],i)=>{if(WIN&&(i===1||i===4))return;")
# Licht der Niederlage: bedeckt, kuehl
rep("5.9),dome=","LOSS?2.9:5.9),dome=")
rep("dome.intensity=2.3;","dome.intensity=LOSS?2.75:2.3;")
rep("c.rgb=mix(vec3(l),c.rgb,1.05);","c.rgb=mix(vec3(l),c.rgb,${LOSS?'.80':'1.05'});")
rep("if(MODE==='sheet'){","if(MODE==='sheet'&&Q.get('bro'))brothers();else if(MODE==='sheet'){")
open('main.js','w',encoding='utf8').write(t)
