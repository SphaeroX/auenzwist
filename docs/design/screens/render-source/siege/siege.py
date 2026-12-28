# Setzt siege_scene_part.js in main.js ein (Task_14), nach war.py und wall.py: python war.py && python wall.py && python siege.py
t=open('main.js',encoding='utf8').read()
def r(a,b,n=1):
    global t
    assert t.count(a)==n,(a[:80],t.count(a));t=t.replace(a,b)
r("// ---- Task_12: Truppen.",open('siege_scene_part.js',encoding='utf8').read()+"// ---- Task_12: Truppen.")
r("A.flagpole(BG,'binsenfurt',4,2.0","A.flagpole(BG,SOWN,4,2.0")
r("BG.add('sh_binsenfurt',A.shieldGeo(.76,.98))","BG.add('sh_'+SOWN,A.shieldGeo(.76,.98))")
r("if(WAL==='stages')return Math.abs(v)<1.9","if(SIE&&siegeDrop(u,v))return true;if(WAL==='s_douse')return Math.abs(v)<.7&&Math.abs(u)<26;\n if(WAL==='stages')return Math.abs(v)<1.9")
r("if(WAL==='fall')d=Math.min(d,Math.hypot(u-8,v-4)*.7);","if(WAL==='fall')d=Math.min(d,Math.hypot(u-8,v-4)*.7);if(SIE)d=Math.min(d,siegeTread(u,v));")
r("const pathGate=mode=>","if(SIE)return siegeScene();\n const pathGate=mode=>")
r("if(['pale','pgate','gate','wtower'].includes(k))wallTile(k);","if(['pale','pgate','gate','wtower'].includes(k))wallTile(k);if(/^s(ladder|ram|sling|roof|postern)$/.test(k))siegeTile(k);")
open('main.js','w',encoding='utf8',newline='\n').write(t)
