# Setzt wege_part.js in main.js der Siedlung ein (Task_08). Aufruf im Arbeitsordner: python wege.py
s=open('main.siedlung.js',encoding='utf8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
r("// ---- Gewaehlte Muehle ----",open('wege_part.js',encoding='utf8').read()+"// ---- Gewaehlte Muehle ----")
r(" bare(x,z,m=0){"," bare(x,z,m=0){if(wayBare(x,z))return true;")
r("((q+.2)/6.0)**2<1+e*.7+m*.2)return true;","((q+.2)/6.0)**2<1+e*.7+m*.2&&(!WAY||WAY==='gesperrt'))return true;")
r("const[p,q]=loc(SP,x,z);return Math.hypot(p,q)<8}","if(wayDrop(x,z))return true;const[p,q]=loc(SP,x,z);return Math.hypot(p,q)<8}")
r("extra(){site();shore();","extra(){if(!WAY||WAY==='gesperrt')site();shore();if(WAY)ways();")
r("PH?wagon(41.2,16.6,-1.32,true,[1.6,1.5,1.35],3)","WAY?wagon(...(WAY==='gesperrt'?[13.5,15.5,-1.95]:[31.4,14.6,2.57]),true,[1.6,1.5,1.35],3):PH?wagon(41.2,16.6,-1.32,true,[1.6,1.5,1.35],3)")
r("P('womanStand',25.4,21.4","if(!WAY)P('womanStand',25.4,21.4")
r(" if(k==='wall'){"," if(k==='way')wayTile();\n if(k==='wall'){")
open('main.js','w',encoding='utf8').write(s)
