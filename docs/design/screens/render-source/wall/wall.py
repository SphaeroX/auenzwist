# Setzt wall_part.js in main.js ein (Task_13), nach war.py. Aufruf im Arbeitsordner: python war.py && python wall.py
t=open('main.js',encoding='utf8').read()
def r(a,b):
    global t
    assert t.count(a)==1,(a[:80],t.count(a));t=t.replace(a,b)
r("// ---- Task_12: Truppen.",open('wall_part.js',encoding='utf8').read()+"// ---- Task_12: Truppen.")
r("function war(){","function war(){if(WAL)return wallScene();")
r("const warDrop=(x,z)=>","const warDrop=(x,z)=>WAL?wallDrop(x,z):")
r("const warTrample=(x,z)=>{","const warTrample=(x,z)=>{if(WAL)return wallTrample(x,z);")
r(" if(k==='wall'){b.push("," if(['pale','pgate','gate','wtower'].includes(k))wallTile(k);\n if(k==='wall'){b.push(")
r("if(Q.get('war')==='height')L.HILL.on=true;","if(Q.get('war')==='height')L.HILL.on=true;if(Q.get('wall')==='slope')Object.assign(L.HILL,{on:true,x:36,z:-68,r:21,h:4.2});")
open('main.js','w',encoding='utf8',newline='\n').write(t)
