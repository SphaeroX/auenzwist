# Setzt trade_part.js in main.js ein (Task_10), nach folk.py. Aufruf im Arbeitsordner: python wege.py && python folk.py && python trade.py
s=open('main.js',encoding='utf8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
r("// ---- Gewaehlte Muehle ----",open('trade_part.js',encoding='utf8').read()+"// ---- Gewaehlte Muehle ----")
r(" bare(x,z,m=0){"," bare(x,z,m=0){if(tradeBare(x,z))return true;")
r("||folkDrop(x,z))return true;","||folkDrop(x,z)||tradeDrop(x,z))return true;")
r(" wet(x,z){return "," wet(x,z){return tradeWet(x,z)||")
r("extra(){if(FOLK)folk();","extra(){if(TRADE)trade();else if(FOLK)folk();")
r(" // Steg mit Kahn\n const t="," // Steg mit Kahn\n if(TRADE)return;const t=")
r("{mill:3.2,fisher:3.0}[k]","{mill:3.2,fisher:3.0,landing:.4}[k]")
r("folkTile(k);"," folkTile(k);if(['grainField','flaxField','bakery','weaver','forge','market','landing'].includes(k))tradeTile(k,pond);")
open('main.js','w',encoding='utf8').write(s)
