# Setzt das Siegbild der Eroberung in main.js ein (Task_17), nach siege.py: python sieg.py
# Bild: node render.cjs take end-castle.jpg 48 1.5 2160 1350 760
# Es ist die Szene "loss" mit vertauschten Häusern: Die Besatzung von Sturmhut zieht ab, Binsenfurt hält den Hof.
t=open('main.js',encoding='utf8').read()
def r(a,b,n=1):
    global t
    assert t.count(a)==n,(a[:80],t.count(a));t=t.replace(a,b)
r("LOSS=MODE==='loss',HB=LOSS?'sturmhut':'binsenfurt'","TAKE=MODE==='take',LOSS=MODE==='loss'||TAKE,HB=LOSS&&!TAKE?'sturmhut':'binsenfurt'")
r("A.CFG.sh='binsenfurt';","A.CFG.sh=TAKE?'sturmhut':'binsenfurt';")
r("const K=1.3;reseed(23);const own={house:'binsenfurt'};","const K=1.3;reseed(23);const own={house:TAKE?'sturmhut':'binsenfurt'};")
r("hang('bn_sturmhut');","hang(TAKE?'bn_binsenfurt':'bn_sturmhut');")
r("const E={house:'sturmhut'};[['restA'","const E={house:TAKE?'binsenfurt':'sturmhut'};[['restA'")
r("b.add('sh_binsenfurt',A.shieldGeo(.56,.72))","b.add(TAKE?'sh_sturmhut':'sh_binsenfurt',A.shieldGeo(.56,.72))")
r("Q.get('c')||KC[MODE.replace(/\\d/,'')]","Q.get('c')||(TAKE?'10_25_11_-36.3_6.5_-2.6_46':KC[MODE.replace(/\\d/,'')])")
r("LOSS?2.9:5.9","LOSS&&!TAKE?2.9:5.9")
r("LOSS?2.75:2.3","LOSS&&!TAKE?2.75:2.3")
r("LOSS?'.80':'1.05'","LOSS&&!TAKE?'.80':'1.05'")
r(" // Haeufchen niedergelegter Schilde"," if(TAKE)takeTroop(E);\n // Haeufchen niedergelegter Schilde")
r("function brothers(){",open('sieg_part.js',encoding='utf8').read()+"function brothers(){")
r("SG?.63:.79","SG?.63:TAKE?.68:.79")
open('main.js','w',encoding='utf8',newline='\n').write(t)
