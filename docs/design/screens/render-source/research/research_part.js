// ---- Task_18: Forschung. ?war=wall&wall=r_<moat|ward|drop|hoard|fort|camp>, nur mit scene=troops, nach siege.py. Kacheln b_scribe, b_moat, b_ward, b_fort, b_camp ----
// Rahmen, Maße und Bodenzeichen aus wall_part.js, Männer und Staub aus siege_scene_part.js. Ein Feld ist 4 m
const RES=/^r_/.test(WAL||''),FORTP=[10,20],CAMPP=[4,19];
const resDrop=(u,v)=>{if(!RES)return false;const w=WAL.slice(2);if(w==='moat')return Math.abs(u)>5.6&&u>-26&&u<22.6&&v>2.4&&v<6.6;if(w==='ward')return v>5.2&&v<7.4&&Math.abs(u)<26;if(w==='fort')return Math.abs(u-FORTP[0])<4.4&&Math.abs(v-FORTP[1])<4.4;if(w==='camp')return [[-3.4,-1.6],[0,-3],[3.4,-1.6]].some(([a,c])=>Math.hypot((u-CAMPP[0]-a)*.9,v-CAMPP[1]-c)<2)||Math.hypot(u-CAMPP[0],v-CAMPP[1]-2.4)<1.2;return false};
const resTread=(u,v)=>{const w=RES?WAL.slice(2):'';return w==='camp'?Math.hypot(u-CAMPP[0],v-CAMPP[1])*.8:w==='drop'?Math.hypot(u,v-3)*.8:9};
// Wassergraben: flaches Band mit dunklem Ufer und Schilf
function moat(p,u0,u1,v0=2.7,v1=6.3){const g=(a,c,d,e)=>{const s=sheet(p,a,c,d,e,Math.ceil((c-a)*3),24);return s};
 flat(g(u0-.5,u1+.5,v0-.45,v1+.45),`{vec2 m=vec2(vWU.x*${(u1-u0+1).toFixed(2)},vWU.y*${(v1-v0+.9).toFixed(2)});float n=f3(vWP*1.3),k=n3(vWP*5.);float d=min(min(m.x,${(u1-u0+1).toFixed(2)}-m.x),min(m.y,${(v1-v0+.9).toFixed(2)}-m.y))+(n-.5)*.55;vec3 bank=mix(vec3(.17,.12,.07),vec3(.26,.19,.11),k);
 float r=sin(m.x*2.1+n*7.)*.5+sin(m.x*5.3+m.y*3.+n*9.)*.3+(k-.5);vec3 wat=mix(vec3(.022,.040,.042),vec3(.070,.112,.120),smoothstep(-.4,1.1,r)*.6+vWU.y*.25);wat+=vec3(.07,.09,.09)*smoothstep(.85,1.15,r+n*.35);
 float w=smoothstep(.42,.56,d);diffuseColor.rgb=mix(bank*mix(.55,1.,smoothstep(.56,.2,d)),wat,w);diffuseColor.a=smoothstep(.0,.2,d);}`,4);
 reseed(Math.round(u0*7+900));for(let i=0;i<(u1-u0)*3.2;i++){const s=rnd()<.62?1:0,u=rnd(u0,u1),v=s?v1-.1+rnd(-.35,.25):v0+rnd(-.2,.3),[x,z]=glo(p,u,v),y=hf(x,z);if(n0(u)>.56)continue;const c=['#5d6b34','#6d7a3c','#4d5c30','#8a8450'][i%4];for(let j=0;j<7;j++){const a=rnd(2*PI),h=rnd(.7,1.35),q=rnd(.03,.2);b.add('cloth',beam(V(x+Math.cos(a)*q*.4,y,z+Math.sin(a)*q*.4),V(x+Math.cos(a)*q*1.7,y+h,z+Math.sin(a)*q*1.7),.045,.02),c)}if(i%3===0)b.add('leather',cyl(.045,.045,.26,x,y+1.15,z,7),'#5b3c25')}
 for(let i=0;i<(u1-u0)*1.4;i++){const[x,z]=glo(p,rnd(u0,u1),rnd()<.5?v0-.3+rnd(-.1,.1):v1+.3+rnd(-.1,.1)),s=rnd(.1,.24);b.add('rock',ball(s*1.3,s*.7,s,x,hf(x,z)+.03,z,7),rnd(.75,1))}}
const n0=u=>fbm(u*.23+51,3.3,0,3,5);
// Zwingermauer: 2,5 m, ohne Krone, mit Deckplatten
function ward(p,L,{ends=[1,1],h=2.5}={}){reseed(77);BG.push(at(p.x,0,p.z,p.a));const g=u=>{const[x,z]=glo(p,u,0);return hf(x,z)};
 for(const s of[1,-1])BG.add('rubble',grid(Math.ceil(L),4,(a,q)=>{const u=s>0?L*a:L*(1-a),y=-.8+(h+.8)*q;return[u,g(u)+y,s*(.52+.2*Math.max(0,1-y/1.6)),u,y]}));
 for(const[u,on]of[[0,ends[0]],[L,ends[1]]])if(on)BG.add('rubble',grid(1,6,(a,q)=>[u,g(u)-.8+(h+.8)*q,.56*(u?1-2*a:2*a-1),a*1.1,q*3.2]),1);
 const n=Math.round(L/1.0);for(let i=0;i<n;i++){const u=(i+.5)*L/n;BG.push(xf(u,g(u)+h,0,rnd(-.012,.012),0,rnd(-.012,.012)));BG.add('ashlar',B.extr(B.poly([[-.66,0],[.66,0],[.62,.13],[0,.32],[-.62,.13]]),L/n-.03).rotateY(PI/2).translate(-L/n/2,0,0),rnd(.92,1.06));BG.pop()}
 for(let u=6;u<L-2;u+=8){BG.push(at(0,g(u),0));A.slit(BG,u,1.35,.62,0,.7);BG.pop()}BG.pop()}
// Hurden: Holzgalerie vor der Brustwehr, Dach aus Schindeln
function hoard(p,L){reseed(83);const y=hf(...glo(p,L/2,0))+WH+.12,z0=WT/2,z1=z0+1.45;BG.push(at(p.x,y,p.z,p.a));
 for(let u=.3;u<=L-.2;u+=(L-.6)/Math.round(L/2)){BG.add('oak',box(.2,.24,2.4,u,.02,z0+.35),1);BG.add('oak',beam(V(u,-.1,z1-.05),V(u,-1.55,z0+.02),.17),.95);BG.add('oak',block(.17,2.25,.17,u,.1,z1-.08),1);BG.add('oak',block(.15,2.75,.15,u,.1,z0-1.0),1);BG.add('oak',beam(V(u,2.08,z1),V(u,2.72,z0-1.1),.12),1)}
 for(const v of[z0+.18,z0+.62,z0+1.2])BG.add('plank',box(L,.08,.36,L/2,.16,v),.95);
 const n=Math.round(L/.34);for(let i=0;i<n;i++){const u=(i+.5)*L/n,gap=i%6===3;BG.add('plank',block(L/n-.02,gap?.95:rnd(1.98,2.08),.08,u,.1,z1),rnd(.82,1.12));if(gap)BG.add('plank',block(L/n-.02,.55,.08,u,1.55,z1),rnd(.82,1.1))}
 for(const q of[.55,1.85])BG.add('oak',box(L,.13,.1,L/2,q,z1+.07),.95);
 B.slab(BG,'shingle',V(-.25,2.2,z1+.4),V(L+.25,2.2,z1+.4),V(L+.25,3.02,z0-1.35),V(-.25,3.02,z0-1.35),.13);BG.pop()}
// Vorwerk: 8 x 8 m, gemeinsame Krone, Turmecken und Fahne. p ist die Mitte
function fort(p,{flag=true}={}){const y=hf(p.x,p.z),w=7.6,H=4.6;reseed(88);BG.push(at(p.x,y,p.z,p.a));BG.add('rubble',block(w,H+1,w,0,-1,0),1);A.quoins(BG,w,w,-.4,H-.2);BG.add('ashlar',block(w+.2,.16,w+.2,0,H-.03,0),.97);BG.add('plank',block(w-1.2,.06,w-1.2,0,H+.13,0),1);
 for(let s=0;s<4;s++){BG.push(at(0,0,0,s*PI/2));A.crenels(BG,w-1.6,H+.12,w/2-.24,{th:.46,mw:1.05,gap:.74,para:.8,mh:.85,slits:false});for(const u of[-1.7,1.7])A.slit(BG,u,2.6,w/2+.04,0,1);BG.pop()}
 for(const a of[-1,1])for(const c of[-1,1]){BG.push(at(a*(w/2-.15),0,c*(w/2-.15)));BG.add('rubble',B.drum(1.18,1.0,-1,H+1.5,30),1);BG.add('ashlar',B.drum(1.12,1.12,H+1.4,H+1.58,30),1);BG.add('ashlar',B.disc(1.12,H+1.58,30),.95);for(let i=0;i<6;i++){const t=i/6*2*PI;BG.push(at(Math.cos(t)*.86,H+1.58,Math.sin(t)*.86,-t+PI/2));BG.add('rubble',block(.5,.55,.3),1);BG.pop()}BG.pop()}
 BG.push(at(0,0,w/2));BG.add('dark',B.extr(B.archPath(0,0,1.25,1.5,.6,THREE.Shape),.06).translate(0,0,.0),1);BG.add('ashlar',B.extr(B.archBand(0,0,1.25,1.5,.6,.3),.12,10).translate(0,0,.02),1.06);for(let i=0;i<4;i++)BG.add('plank',block(.29,1.9+(i===1||i===2?.1:-.06),.06,-.45+i*.3,0,.06),rnd(.8,1));BG.pop();
 if(flag&&BG===b){BG.push(at(0,H,0));A.flagpole(BG,'binsenfurt',5.2,2.1,1.5,1.2);BG.pop()}BG.pop()}
// Zelt: First längs z, Leinen in zwei Bahnen, vorn offen
function tent(x,z,a,{L=3.4,w=2.8,h=2.5,col='#d9cfb4',trim='#27496d'}={}){b.push(at(x,hf(x,z),z,a));const G=(f,c)=>b.add('cloth',grid(10,8,f),c);
 for(const s of[-1,1]){G((u,v)=>{const q=s>0?u:1-u,sag=.10*Math.sin(v*PI)*(1+.4*Math.sin(q*13));return[s*(w/2)*v,h*(1-v)-sag+.03,(q-.5)*L,q*3,v*3]},col);G((u,v)=>{const q=s>0?u:1-u,V0=.84+.16*v;return[s*(w/2)*V0+s*.02,h*(1-V0)+.05,(q-.5)*L,q*3,v]},trim)}
 // Rückwand und zurückgeschlagene Vorderbahnen
 b.add('cloth',B.extr(B.poly([[-w/2,0],[w/2,0],[0,h]]),.04).translate(0,0,-L/2),col);b.add('dark',B.extr(B.poly([[-w/2+.3,0],[w/2-.3,0],[0,h-.35]]),.03).translate(0,0,L/2-.5),1);for(const s of[-1,1])b.add('cloth',B.extr(B.poly([[s*w/2,0],[s*(w/2-.62),0],[0,h-.05],[0,h]]),.05).translate(0,0,L/2-.02),col);
 b.add('oak',cyl(.05,.05,h+.35,0,0,L/2+.02,8),1.1);b.add('oak',cyl(.05,.05,h+.2,0,0,-L/2,8),1.1);b.add('oak',beam(V(0,h,-L/2),V(0,h,L/2),.07),1.1);
 for(const s of[-1,1])for(const q of[-L/2,0,L/2]){b.add('rope',beam(V(s*w*.32,h*.36,q),V(s*(w/2+.85),.05,q*1.12),.025),1);b.add('oak',cyl(.03,.045,.3,s*(w/2+.85),-.04,q*1.12,6),1)}b.pop()}
function campAt(p,own_='binsenfurt'){const T=(u,v,a,o)=>{const q=sub(u,v,a,p);tent(q.x,q.z,q.a,o)};T(-3.7,-1.2,.5);T(0,-3.0,.02,{L:3.9,w:3.2,h:2.9});T(3.7,-1.2,-.5);const[x,z]=glo(p,0,2.0);b.push(at(x,hf(x,z),z));for(let i=0;i<11;i++){const a=i/11*2*PI;b.add('rock',ball(rnd(.15,.2),.13,rnd(.14,.18),Math.cos(a)*.72,.07,Math.sin(a)*.72,8),rnd(.7,.95))}for(let i=0;i<5;i++){const a=i/5*2*PI;b.add('bark',beam(V(Math.cos(a)*.6,.06,Math.sin(a)*.6),V(0,.55,0),.13),.6)}b.add('dark',B.disc(.6,.045),1);
 for(const s of[-1,1]){b.add('oak',beam(V(s*1.15,0,-.35),V(s*1.0,1.75,0),.08),1);b.add('oak',beam(V(s*1.15,0,.35),V(s*1.0,1.75,0),.08),1)}b.add('oak',beam(V(-1.2,1.7,0),V(1.2,1.7,0),.07),1);b.add('iron',beam(V(0,1.7,0),V(0,1.1,0),.025),.8);b.add('iron',ball(.3,.26,.3,0,.98,0,14),.7);b.pop();
 const[q,r]=glo(p,1.9,-4.0);b.push(at(q,hf(q,r),r));if(own_)A.flagpole(b,own_,6.4,2.3,1.7,1.2);b.pop();
 {const[a,c]=glo(p,5.3,1.4);b.push(at(a,hf(a,c),c,.5));A.crate(b,0,0,0,.75);A.crate(b,.85,0,.15,.65,.4);A.sack(b,-.7,0,.35);A.barrel(b,.2,0,.95,.85);b.pop()}}
const scribeHouse=()=>{A.house(b,{L:7.6,W:5.8,h1:2.8,h2:2.4,stone:true,roof:'shingle',rise:3.9,jet:.28,chim:true});
 // Pultfenster im Obergeschoss, darüber Schirmbrett
 for(const x of[-1.9,1.9]){b.push(at(x,3.65,3.3));b.add('oak',box(1.9,.14,.62,0,0,.12),1);b.add('dark',box(1.6,1.05,.12,0,.62,0),1);for(const q of[-.8,0,.8])b.add('oak',box(.1,1.1,.16,q,.62,.05),1);b.add('oak',box(1.85,.1,.16,0,1.18,.05),1);b.add('plank',B.extr(B.poly([[0,0],[.52,-.2],[.52,-.12],[0,.1]]),1.95).rotateY(-PI/2).translate(.97,1.28,.05),1.05);b.push(xf(.38,.16,.25,-.35,0,0));b.add('cloth',box(.5,.03,.36),'#efe6cc');b.pop();b.pop()}
 // Schild mit Federkiel am Ausleger
 b.push(at(3.45,0,3.25));b.add('oak',beam(V(0,3.0,-.1),V(0,3.0,1.6),.11),1);b.add('oak',beam(V(0,2.3,0),V(0,2.95,.9),.08),1);for(const z of[.5,1.3])b.add('iron',beam(V(0,2.95,z),V(0,2.65,z),.03),.8);b.add('plank',box(.09,1.15,1.15,0,2.08,.9),1.15);for(const s of[-1,1]){const X=s*.07;b.add('cloth',grid(12,4,(u,v)=>{const t=u,w=.17*Math.sin(PI*Math.pow(t,.7))*(v-.5)*2;return[X,1.72+t*.8,.72+t*.42+w*s,u,v]}),'#f4ecd6');b.add('dark',beam(V(X,1.55,.63),V(X,2.45,1.08),.035),1)}b.pop()};
const campHurt=[['hurtSit',2.4,3.0,-1.9],['restB',-2.2,2.6,1.9],['restC',-.9,3.9,2.7]];
function resScene(){const w=WAL.slice(2);const watch=l=>top(l.map(u=>['bowWait',u]));
 if(w==='moat'){ringWall();watch([-18,-9,8,15]);moat(WF,-25.6,-6);planned(sub(6,4.5),4);men([['pioneer',-1.6,9.4,1.9],['carryA',.4,12,PI],['stone',2.2,10.2,-2.2],['pioneer2',4.2,8.6,-1.2]],{plain:1},91);return}
 if(w==='ward'){ringWall();watch([-18,-9,8,15]);ward(sub(-25.6,6.2),21.6);planned(sub(4,6.2),4,4,1.5);ghost(()=>ward(sub(4,6.2),16));men([['carryA',.2,13,PI],['stone',1.6,9.8,-2.2],['pioneer',-1.7,10.6,1.9]],{plain:1},91);return}
 if(w==='drop'){ringWall();chalkBox(WF,-2.75,2.75,-2.5,2.9,.28);top([['bowNock',-6.4],['bowReach',-4.6],['bowHigh',4.8],['bowReach',6.6],['call',2.9]]);
  men([['runBare',-.9,5.6,.2],['hurtSit',1.3,4.7,.5],['roofK',-2.7,6.4,PI-.3],['shieldSpear',2.9,8.4,PI],['roof',.6,9.2,PI],['runSword',-3.6,10.4,PI-.2],['shieldSpear',-1.2,11.4,PI],['stepSpear',4.6,11.6,PI+.2],['call',1.4,13.6,PI]],foe,131);men([['wallB',-1.4,-4.4,0],['wallA',0,-4.3,0],['wallC',1.4,-4.4,0]],{},21);
  const d=spot(0,2.2,.6);dust([[d.x,d.y,d.z,1.5,.34,1],[d.x-1.4,d.y-.1,d.z-.3,1.2,.30,4],[d.x+1.4,d.y-.1,d.z-.3,1.2,.30,7]]);return}
 if(w==='hoard'){ringWall();hoard(sub(-22,0),19.6);chalkBox(WF,-22.3,-2.6,-1.95,1.95);top([['bowHigh',5.2],['bowNock',8.2],['bowWait',-20,.3],['bowWait',-15.4,.3],['bowWait',-10.6,.3],['bowWait',-6,.3]]);
  for(const[u,h]of[[-19.6,2.6],[-10.2,1.5],[-10.9,3.4]]){const q=spot(u,3.1,h);b.push(at(q.x,q.y,q.z,u));b.add('ashlar',box(.62,.46,.5),1);b.pop()}
  {const p=sub(-10.4,5.6,PI);roofG(p,{len:5});crew(p,[['pushA',-.8,-1.1],['pushB',.8,-1.1],['pushB',-.8,.6],['pushA',.8,.6]],foe,1.28)}men([['roof',-18.6,7.2,PI],['roof',-15.4,8.6,PI],['roofK',-6.2,8.4,PI],['shieldSpear',-13.4,11.4,PI],['call',-8.6,12.6,PI]],foe,131);return}
 const line=(u,v,a=PI,l=['standSpear','shieldSpear'],n=12)=>men(Array.from({length:n},(_,i)=>[l[i%l.length],u-2.9+(i%6)*1.16,v+Math.floor(i/6)*1.5,a]),{},211);
 if(w==='fort'){ringWall();watch([-12,9]);const p=sub(...FORTP,PI);pad(p,4,4);ghost(()=>fort(p,{flag:false}));chalkBox(WF,-3.7,3.7,17.6,21.2,.28);line(0,18.6);return}
 if(w==='camp'){ringWall();watch([-12,9]);const p=sub(...CAMPP);const o=CAMPP;const P=[];campAt(p);{const q=[];for(let i=0;i<70;i++){const a=i/70*2*PI;q.push(glo(WF,o[0]+Math.cos(a)*6.9,o[1]-.4+Math.sin(a)*5.7))}band(q,.28,'#dccba3',.97,{edge:'#2a211b',ew:.2})}
  men(campHurt.map(([k,u,v,a])=>[k,o[0]+u,o[1]+v,a]),{},61);men([['standSpear',o[0]-5.6,o[1]+3.6,PI-.3],['restA',o[0]+4.4,o[1]+3.6,-1.6],['shieldSpear',-9.4,18,PI],['shieldSpear',-10.8,18.2,PI],['standSpear',-12.2,18,PI],['standSpear',-9.9,19.8,PI],['shieldSpear',-11.3,20,PI]],{},211);
  const f=spot(o[0],o[1]+2,.12);blaze([[f.x,f.y,f.z,.42,1.0,.18]]);return}
}
// Kachelbilder
function resTile(k){const T=(u,v,a=0)=>({x:u,z:v,a});b.push(at(0,0,0,-.22,1));const h=hf;hf=()=>0;const P0=(x,z,r,p,s,o={})=>PP.put(p,b.top.clone().multiply(at(x,0,z,r,1.3)),{house:'binsenfurt',seed:s,coat:'#2c4666',plain:1,...o});
 if(k==='scribe'){b.push(at(-.4,0,-1.7,0,.76));scribeHouse();b.pop();P0(2.6,3.6,.5,'basket',5,{coat:'#4c4436'});P0(-3.4,3.2,-.3,'womanStand',6,{coat:'#5a3b33'})}
 if(k==='ward'){b.push(at(0,0,0,0,.72));stoneRun(T(-7,-3.4),14,{seed:4,ends:[1,1]});b.pop();b.push(at(0,0,0,0,1));ward(T(-5.6,1.7),11.2);b.pop();P0(1.4,4.2,PI-.2,'carryA',9)}
 if(k==='moat'){b.push(at(0,0,-1.2,0,.72));stoneRun(T(-7,-1.8),14,{seed:4,ends:[1,1]});b.pop();b.add('rock',box(.01,.01,.01));const g=(z0,z1,x,m,c,y)=>b.add(m,grid(40,8,(u,v)=>{const X=(u-.5)*2*x,q=Math.sqrt(Math.max(0,1-(X/(x+.35))**8));return[X,y,z0+(z1-z0)*v+(v-.5)*.12*Math.sin(X*2.1)*q,X,v*3]}),c);g(.1,3.6,5.9,'leather','#6b5136',.05);g(.45,3.25,5.6,'cloth','#2a4248',.085);
  for(let i=0;i<26;i++)b.add('cloth',box(rnd(.5,1.5),.012,.035,rnd(-5,5),.1,rnd(.7,3)),['#43636a','#385158'][i%2]);reseed(5);for(let i=0;i<30;i++){const x=rnd(-5.6,5.6),z=i%3?3.3+rnd(.2):.35;for(let j=0;j<6;j++)b.add('cloth',beam(V(x+rnd(-.1,.1),0,z),V(x+rnd(-.3,.3),rnd(.7,1.3),z+rnd(-.2,.2)),.05,.02),['#5d6b34','#6d7a3c','#8a8450'][j%3])}P0(-1.4,4.6,PI+.2,'pioneer',9)}
 if(k==='fort'){b.push(at(0,0,-.6,.12,.78));const s=BG;fort(T(0,0));BG=s;b.pop();P0(3.4,3.6,-.2,'standSpear',7,{plain:0})}
 if(k==='camp'){b.push(at(0,0,-.2,0,.86));campAt(T(0,0));b.pop();P0(-2.6,3.6,.3,'standSpear',7,{plain:0});P0(1.6,3.5,-2,'restB',9,{plain:0})}
 hf=h;b.pop()}
