t=open('kern_part.js',encoding='utf8').read()
def rep(a,b,n=1):
    global t
    assert t.count(a)==n,(t.count(a),a[:90]);t=t.replace(a,b)
i=t.index(" // Reiter voran, Banner, Ritter zu Fuss");j=t.index(" // Torwache, Leute am Weg");t=t[:i]+t[j:]
i=t.index(" [['womanStand',31.0,-12.8");j=t.index("// ---------- Niederlage",i)
t=t[:i]+""" // Banner auf dem Markt, davor vier Mann Wache
 {const x=37.2,z=-6.6,y=hf(x,z);b.push(at(x,y,z));b.add('ashlar',cyl(.75,.68,.45,0,-.1,0,8),.95);b.add('ashlar',cyl(.5,.46,.3,0,.35,0,8),1.02);b.push(at(0,.6,0,-.95));A.flagpole(b,'binsenfurt',7.2,3.1,2.8,1.4);b.pop();b.pop()}
 [['restA',35.2,-5.6,.75],['restD',39.0,-5.2,.75],['restB',34.6,-8.3,.9],['restC',40.4,-7.6,.6]].forEach(q=>Q0(...q));
 // Haendler und Kaeufer an den Staenden, Karren mit Ware
 const C=['#5c4437','#6a5238','#56603f','#4d5558','#7c7a58','#74603f','#8a5a44','#6d6750'];
 [['talk',33.4,-14.2,.1],['womanStand',36.6,-14.4,.2],['talk',41.6,-13.7,.4],['womanStand',32.6,-10.8,PI+.1],['basket',34.3,-10.6,PI-.3],['talk',37.4,-10.6,PI+.3],['womanStand',40.6,-9.9,PI+.3],['basket',42.6,-10.0,PI+.7],['sack',30.2,-9.6,1.2],['carryB',44.6,-8.2,-1.2],['womanStand',43.0,-3.4,-.9],['talk',42.0,-2.9,1.9],['leaveStaff',31.4,-3.8,.9],['basket',46.2,-4.6,-1.9]].forEach(([p,x,z,a],i)=>Q0(p,x,z,a,{plain:1,coat:C[i%8],hood:/woman|basket/.test(p)?['#b9ad92','#a39878'][i%2]:undefined}));
 {const x=46.6,z=-9.6,m=at(x,hf(x,z)+.02,z,-1.9,K);b.push(m);reseed(3);A.cart(b,true);b.pop()}
 for(let i=0;i<4;i++)A.sack(b,38.6+i*.5,hf(38.6,-11.6),-11.6+i%2*.4);for(let i=0;i<3;i++)A.barrel(b,31+i*.85,hf(31,-12.6),-12.2-i%2*.5,1);A.crate(b,43.9,hf(44,-11.6),-11.6,.7);A.crate(b,44.7,hf(44,-11.6),-11.2,.6)}
"""+t[j:]
rep("P(26,0);const m=at(x,hf(x,z)+.02,z,a,K)","P(13.4,0);const m=at(x,hf(x,z)+.02,z,a,K)")
rep("['leaveS',5,-.7],['leaveK',6.8,.7],['leaveS',9,.9],['leaveS',10.6,-.6],['leaveW',13.4,.5","['leaveS',4.6,-.7],['leaveK',6,.8],['leaveS',18.4,.9],['leaveS',19.4,-.7],['leaveW',25.4,.5")
rep("['leaveStaff',14.8,-.8","['leaveStaff',26.8,-.6");rep("['sack',17,.7","['sack',28.0,.7");rep("['leaveW',18.6,-.6","['leaveW',24,-.7")
rep("['leaveStaff',28.8,.9","['leaveStaff',29.6,-.8");rep("['leaveW',30.6,-.4","['leaveW',31.2,.4")
rep("[['pike',-4.7,2.6,.1],['pike2',-3.3,2.9,-.1],['pike',-1.9,2.5,.05],['restB',-.3,2.8,-.05],['restA',1.3,3.0,.1]]","[['pike',-4.7,2.3,.1],['pike2',-3.3,2.5,-.1],['pike2',-1.9,2.2,.05],['pike',-.5,2.4,-.05],['pike2',-4.1,4.2,-.05],['pike',-2.7,4.4,.08],['pike',-1.3,4.1,-.1],['pike2',.1,4.3,.05]]")
# Brand: k=0 brennt, k=1 ist geloescht. Dach verkohlt, Loch mit stehenden Sparren, duenner Rauch
rep("hole=roof&&(fbm(p.x*.55+9,p.z*.6+p.y*.35+9,0,3,8)>.49)","hole=roof&&p.z>.25&&p.y<5.75&&Math.hypot((p.x-.2)/2.1,(p.y-4.5)/1.15)+nn*.7<1")
rep("const cut=k&&Math.abs(q)<1.9&&s>0?rnd(.45,.8):1;","const cut=1;")
rep("for(let i=0;i<5;i++)b.add('oak',beam(V(-2.5+i*1.2","for(let i=0;i<2;i++)b.add('oak',beam(V(-1.2+i*1.2")
rep("for(const xx of[-2.5,-.9,2.4])b.add('glow',box(.52,.6,.02,xx,.45+1.72,HO.W/2+.005))","")
rep("Math.hypot((p.x-1.2)/1.7,(p.y-5.1)/1.25,(p.z-.9)/1.6)","Math.hypot((p.x-1.0)/2.5,(p.y-5.1)/1.5,(p.z-.9)/1.9)")
rep("[[V0[1],90,'#ff7a22',4.4,34],[V0[0],60,","[[V0[0],90,")
rep("float w=2.3+t*.27;","float w=.9+t*.17;");rep("*smoothstep(.2,2.4,t)*exp(-t*.03)*1.5;s+=q;dk+=q;","*smoothstep(.1,1.2,t)*exp(-t*.13)*.17;s+=q;")
i=t.index("  {vec3 l=loc(p,h1_);float ex=");j=t.index("  return f;}",i);t=t[:i]+t[j:]
rep("if(d<1.5)f+=tongue(l,4.45,2.6,1.34*smoothstep(1.3,.35,d));","if(d<1.5)f+=tongue(l,4.35,3.2,1.42*smoothstep(1.35,.4,d));")
rep("(l.xz-vec2(1.25,.95))/vec2(1.25,.95)","(l.xz-vec2(1.05,.95))/vec2(1.9,1.1)")
rep("float w=.55+t*.20;","float w=1.0+t*.24;");rep("*smoothstep(0.,.9,t)*exp(-t*.10)*.40;","*smoothstep(0.,.9,t)*exp(-t*.06)*.85;")
# Alte Waffenbrueder: acht Spiessknechte ohne Schild, Hauszeichen am Banner
t+="""
function brothers(){const o={house:'binsenfurt'};const Lx=[['pike',-2.45,.25,.35],['pike2',-1.35,.75,-.2],['stepSpear2',-.35,.1,.5],['pike',2.0,.35,-.4],['pike2',2.95,.8,-.15],['leanSpear',-1.9,-1.35,.2],['pike2',.55,-1.1,-.1],['pike',1.5,-1.3,.1],['pike2',-.75,-1.5,.3]];
 Lx.forEach(([p,x,z,a],i)=>PP.put(p,at(x,0,z,a,.97+.05*((i*7)%5)/4),{...o,seed:11+i*13}));const m=at(.95,0,.7,-.1,1.02);PP.put('standardK',m,{...o,seed:5});bannerAt(m,'binsenfurt',4.0,1.5,1.35,1.2,-.35);
 cam=new THREE.PerspectiveCamera(14,W/H,1,200);cam.position.set(-3,3.4,18.6);cam.lookAt(.2,1.95,0);sunDir=V(-.62,.62,.55).normalize();center=V(0,2,0);ext=10}
"""
open('kern_part.js','w',encoding='utf8').write(t)
k=open('kern.py',encoding='utf8').read()
def r2(a,b):
    global k
    assert k.count(a)==1,(k.count(a),a);k=k.replace(a,b)
r2("A.CFG.sh=WIN?'sturmhut':'binsenfurt'","A.CFG.sh='binsenfurt'")
r2("win:'78_38_26_3_11.8_-11_49.5'","win:'62_17_17_31.5_5.6_-12_40'")
r2("open('main.js','w'","rep(\"if(MODE==='sheet'){\",\"if(MODE==='sheet'&&Q.get('bro'))brothers();else if(MODE==='sheet'){\")\nopen('main.js','w'")
open('kern.py','w',encoding='utf8').write(k)
g=open('gefecht_part.js',encoding='utf8').read()
a=".95]],['horse0',82.6";assert g.count("['horse1',78.4")==1
g=g.replace("['horse1',78.4","['horse3',78.4").replace("['horse1',87.0","['horse4',87.0").replace("V(-.45,1.1,.1)","V(-.44,.96,.30)")
open('gefecht_part.js','w',encoding='utf8').write(g)
f=open('figlib/fig_horse.mjs',encoding='utf8').read()
def r3(a,b):
    global f
    assert f.count(a)==1,(f.count(a),a);f=f.replace(a,b)
r3("if(HV===1){const m=q","if(HV===1||HV>2){const m=q")
r3("handR:HV===1?","handR:HV===3?{p:[-.44,1.93,.30],a:[0,1,0],s:[-.75,.25,.5],r:.030,pole:[-.8,-.6,-.7]}:HV===4?{p:[-.30,1.80,.22],a:[-.2,.3,1],s:[-.1,-1,.3],r:.018,pole:[-.9,-.2,-.6]}:HV===1?")
r3("if(HV===1){const a=norm([-.25,1,.35]);","if(HV>2){}else if(HV===1){const a=norm([-.25,1,.35]);")
r3("const wd=[-.25,-.30,-.85]","if(HV<3){const wd=[-.25,-.30,-.85]")if 0 else None
open('figlib/fig_horse.mjs','w',encoding='utf8').write(f)
