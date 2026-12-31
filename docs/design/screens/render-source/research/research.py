# Setzt research_part.js in main.js ein (Task_18), nach war.py, wall.py und siege.py: python war.py && python wall.py && python siege.py && python research.py
t=open('main.js',encoding='utf8').read()
def r(a,b,n=1):
    global t
    assert t.count(a)==n,(a[:80],t.count(a));t=t.replace(a,b)
r("// ---- Task_12: Truppen.",open('research_part.js',encoding='utf8').read()+"// ---- Task_12: Truppen.")
r("if(SIE&&siegeDrop(u,v))return true;","if(SIE&&siegeDrop(u,v)||RES&&resDrop(u,v))return true;")
r("if(SIE)d=Math.min(d,siegeTread(u,v));","if(SIE)d=Math.min(d,siegeTread(u,v));if(RES)d=Math.min(d,resTread(u,v));")
r("if(SIE)return siegeScene();","if(RES)return resScene();if(SIE)return siegeScene();")
r("siegeTile(k);","siegeTile(k);if(/^(scribe|moat|ward|fort|camp)$/.test(k))resTile(k);",1)
open('main.js','w',encoding='utf8',newline='\n').write(t)
