# Setzt folk_part.js in main.js ein (Task_09), nach wege.py. Aufruf im Arbeitsordner: python wege.py && python folk.py
s=open('main.js',encoding='utf8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
r("// ---- Gewaehlte Muehle ----",open('folk_part.js',encoding='utf8').read()+"// ---- Gewaehlte Muehle ----")
r(" bare(x,z,m=0){"," bare(x,z,m=0){if(folkBare(x,z,m))return true;")
r("if(wayDrop(x,z))return true;","if(wayDrop(x,z)||folkDrop(x,z))return true;")
r("extra(){if(!WAY||","extra(){if(FOLK)folk();else if(!WAY||")
r(" if(k==='way')wayTile();"," if(k==='way')wayTile();if(k==='dairy'||k==='well'||k==='green')folkTile(k);")
open('main.js','w',encoding='utf8').write(s)
