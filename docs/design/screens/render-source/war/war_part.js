// ---- Task_12: Truppen. ?war=barracks|form|flee|height|sapper|refill|merge, nur mit scene=troops ----
const WAR=Q.get('war');
// Umrandete Trupps: Mitte, Blickrichtung, halbe Breite und Tiefe. Das Gras spart jede Linie aus
const RINGS={form:[[44.2,-63.2,-1.75,3.5,1.7]],flee:[[43.6,-58.6,.12,4.2,3.6]],height:[[47.2,-67.0,-1.72,3.5,1.7]],sapper:[[43.2,-64.4,0,6.2,2.7]],refill:[[47.6,-64.6,2.75,4.3,1.75]],merge:[[47.6,-63.4,2.95,3.5,1.7],[38.2,-64.4,3.2,3.5,1.7]]}[WAR]||[];
const ringAt=([x,z,a,w,d])=>{OWN={x,z,a};MW=w;MD=d};
const warMark=(x,z)=>{let m=9;for(const r of RINGS){ringAt(r);m=Math.min(m,mark1(x,z))}if(WAR==='barracks')m=Math.abs(Math.hypot(x-WB.x,z-WB.z)-7.4);return m};
const WB={x:41.5,z:-60.5,a:PI+.35};
const warDrop=(x,z)=>(WAR==='barracks'&&Math.hypot(x-WB.x,z-WB.z)<5.6)||(WAR==='refill'&&Math.hypot(x-36.5,z+58)<5.4)||(WAR==='sapper'&&Math.abs(x-43)<5.4&&Math.abs(z+57.5)<3.8);
const warTrample=(x,z)=>{let d=99;for(const r of RINGS)d=Math.min(d,Math.hypot(x-r[0],z-r[1]));if(WAR==='barracks')d=Math.hypot(x-WB.x,z-WB.z)-3;return .34+.4*ss(4,13,d)};
const row=(F0,list,o,s0)=>list.map(([p,u,v,d=0],i)=>figure(p,F0,u,v,d,{house:'binsenfurt',seed:s0+i*11,...o}));
function smithyHouse(){/*SMITHY*/}
const barracksAt=(x,z,a,s=1)=>{reseed(23);b.push(at(x,hf(x,z)-.05,z,a,s));smithyHouse();b.pop()};
function war(){for(const[x,z,r,o]of[[35,-43.6,.1,{L:8.5,W:5.4,h1:2.5,roof:'thatch',rise:3.6}],[52.9,-41.4,-.2,{L:7.6,W:5.2,h1:2.6,roof:'shingle',rise:3.4}]]){reseed(x|0);b.push(at(x,hf(x,z)-.05,z,r+PI));A.house(b,o);b.pop()}reseed(811);
 for(const r of RINGS){ringAt(r);groundLine()}
 const F0=RINGS[0]&&{x:RINGS[0][0],z:RINGS[0][1],a:RINGS[0][2]};
 const wall=F=>{row(F,[['wallB',-2.2,.5],['wallA',-1.32,.5],['wallC',-.44,.5],['wallD',.44,.5],['wallA',1.32,.5],['wallB',2.2,.5],['wallD',.9,-.95]],{k:1},21);bannerAt(figure('standardK',F,-.4,-1.05,0,{house:'binsenfurt',seed:5}),'binsenfurt',6.3,2.2,2.0,1.2,PI-.25)};
 const foe=(F,list,s0)=>row(F,list,{house:'sturmhut'},s0);
 if(WAR==='barracks'){barracksAt(WB.x,WB.z,WB.a);const c=[];for(let i=0;i<=90;i++){const a=i/90*2*PI;c.push([WB.x+Math.cos(a)*7.4,WB.z+Math.sin(a)*7.4])}ringLine(c);
  row({x:52.5,z:-63,a:2.9},[['standSpear',-3.2,.6],['leanSpear',-1.6,.6],['standSpear',0,.6],['standSpear',1.6,.6],['leanSpear',-2.4,-1.2],['standSpear',-.8,-1.2],['standSpear',.8,-1.2]],{},51);
  row({x:33.4,z:-66,a:.9},[['stepSpear',0,0],['carryA',-1.7,1.3],['talk',1.7,.4]],{plain:1},91)}
 if(WAR==='form'){wall(F0);foe({x:33.0,z:-65.4,a:F0.a+PI-.1},[['bowNock',-3.4,.3],['bowHigh',-1.7,.1],['bowHigh',0,.3],['bowReach',1.7,.1],['bowHigh',3.4,.2],['bowNock',-2.5,-1.7],['bowHigh',-.8,-1.6],['bowNock',.9,-1.8],['bowReach',2.6,-1.6],['bowHigh',4.2,-1.5]],131)}
 if(WAR==='flee'){row(F0,[['runSpear',-2.6,1.7,.2],['runBare',-.6,2.4,-.1],['runBare',1.8,1.4,-.15],['runSpear',.3,.1,.1],['runBare',-1.9,-.8,.05],['runBare',2.5,-1.3,-.2],['runBare',.4,-2.3,.12]],{},41);
  const P={x:41.0,z:-69.6,a:.2};foe(P,[['runSword',-4.4,.6,.1],['runAxe',-2.6,1.5,-.05],['runSword',-.7,.8,.08],['runSpear',1.3,1.6,0],['runSword',3.2,.7,-.12],['runAxe',-3.5,-1.4,.05],['runSpear',-1.4,-1.3,0],['runSword',.7,-1.5,.1],['runSword',2.7,-1.4,-.06]],131);bannerAt(figure('standardW',P,-6.0,.2,.05,{house:'sturmhut',seed:9}),'sturmhut',6.3,2.2,2.0,3.1,PI-.2);
  // Weggeworfene Spieße im Gras
  for(const[x,z,r]of[[46.4,-64.6,.6],[41.6,-65.2,2.2]]){b.push(at(x,hf(x,z)+.16,z,r));b.add('oak',beam(V(-1.6,0,0),V(1.6,.03,0),.055),1.3);b.pop()}}
 if(WAR==='height'){wall(F0);foe({x:31.4,z:-70.2,a:F0.a+PI-.12},[['marchA',-4.6,.35,.14],['marchC',-3.0,1.0,-.04],['marchB',-1.35,.7,.08],['runSword',.35,1.3,-.08],['marchC',2.0,.75,-.14],['marchA',3.5,.45,.05],['marchB',-2.1,-1.45,.1],['marchA',1.2,-1.4,0]],131)}
 if(WAR==='sapper'){reseed(31);const X=43,Z=-57.5;b.push(at(X,hf(X,Z)-.05,Z,PI));A.house(b,{L:8.6,W:5.6,h1:2.7,stone:true,roof:'shingle',rise:3.5});
  // Baugerüst vor der beschädigten Wand
  for(const x of[-4.2,-1.4,1.4,4.2]){b.add('oak',cyl(.09,.08,4.6,x,0,4.0,8),1.15);b.add('oak',beam(V(x,2.45,2.7),V(x,2.45,4.15),.11),1.1)}for(const y of[2.35,4.1])b.add('oak',beam(V(-4.6,y,4.0),V(4.6,y,4.0),.1),1.15);b.add('oak',beam(V(-4.2,.2,4.0),V(-1.4,2.35,4.0),.09),1.1);for(let i=0;i<4;i++)b.add('plank',box(9.0,.07,.3,0,2.55,2.95+i*.33),rnd(.85,1.1));b.add('oak',beam(V(3.2,0,5.3),V(2.6,2.6,4.1),.08),1.2);b.add('oak',beam(V(3.7,0,5.3),V(3.1,2.6,4.1),.08),1.2);for(let i=1;i<8;i++)b.add('oak',beam(V(3.2-.075*i,i*.325,5.3-.15*i),V(3.7-.075*i,i*.325,5.3-.15*i),.05),1.2);
  // Loch im Dach: fehlende Schindeln, darunter Sparren und Latten
  const on=(x,t,o)=>V(x,3.2+3.5*t+o*.62,2.85*(1-t)+o*.78);const quad=(x0,x1,t0,t1,o,m,q)=>B.slab(b,m,on(x0,t0,o),on(x1,t0,o),on(x1,t1,o),on(x0,t1,o),.03,q);
  for(const[x0,x1,t0,t1]of[[-3.3,-1.2,.42,.54],[-3.6,-1.0,.53,.66],[-3.1,-1.3,.65,.77],[-2.7,-1.8,.76,.84]])quad(x0,x1,t0,t1,.30,'dark');for(const x of[-3.2,-2.5,-1.8,-1.2])b.add('oak',beam(on(x,.42,.38),on(x,.80,.38),.12),1.25);for(const t of[.5,.6,.7])b.add('oak',beam(on(-3.5,t,.43),on(-1.1,t,.43),.06),1.3);b.pop();
  for(let i=0;i<9;i++)A.log(b,51.2+rnd(-.1,.1),hf(51,-62)+Math.floor(i/4)*.42,-62.6+i%4*.5+Math.floor(i/4)*.22,4.2,.22,.1);
  for(let i=0;i<26;i++){const a=rnd(2*PI),q=Math.sqrt(rnd())*1.2,x=36+Math.cos(a)*q,z=-61.5+Math.sin(a)*q;b.push(xf(x,hf(x,z)+.18+.35*(1-q/1.2)*rnd(),z,rnd(-.5,.5),rnd(6),rnd(-.5,.5)));b.add('ashlar',box(rnd(.4,.7),rnd(.28,.4),rnd(.35,.55)),rnd(.8,1.08));b.pop()}
  row(F0,[['pioneer',-5.0,.9,.2],['chop',-3.1,.7,-.6],['stone',-1.0,1.1,.1],['pioneer2',.9,.7,2.6],['carryA',2.7,1.0,.3],['chop',4.6,.6,.5],['pioneer',-4.0,-1.4,2.7],['carryB',-1.7,-1.2,.3],['pioneer2',.7,-1.5,.2],['pioneer',3.3,-1.3,-.4]],{},61)}
 if(WAR==='refill'){barracksAt(36.5,-58,PI+.35,.95);row(F0,[['standSpear',-3.2,.6],['standSpear',-1.6,.6],['leanSpear',0,.6],['standSpear',1.6,.6],['standSpear',3.2,.6],['leanSpear',-2.4,-1.1],['standSpear',-.8,-1.1]],{},51);bannerAt(figure('standardK',F0,.9,-1.1,0,{house:'binsenfurt',seed:5}),'binsenfurt',6.3,2.2,2.0,1.2,PI-.25);
  row({x:41.2,z:-64,a:1.65},[['stepSpear',0,0]],{},97);row({x:37.2,z:-66.2,a:1.0},[['talk',0,0],['carryA',1.8,.4]],{plain:1},91)}
 if(WAR==='merge'){row(F0,[['standSpear',-2.4,.55],['leanSpear',-.8,.55],['standSpear',.8,.55],['standSpear',2.4,.55],['standSpear',-1.6,-1.0]],{},51);bannerAt(figure('standardK',F0,.2,-1.0,0,{house:'binsenfurt',seed:5}),'binsenfurt',6.3,2.2,2.0,1.2,PI-.25);const F1={x:RINGS[1][0],z:RINGS[1][1],a:RINGS[1][2]};row(F1,[['standSpear',-1.7,.55],['standSpear',0,.55],['leanSpear',1.7,.55],['standSpear',-.9,-1.0]],{},151);bannerAt(figure('standardK',F1,.9,-1.0,0,{house:'binsenfurt',seed:7}),'binsenfurt',6.3,2.2,2.0,2.2,PI-.25)}
}
