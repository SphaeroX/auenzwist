// ---- Task_09: Käserei, Brunnen, Festwiese. Kacheln b_dairy, b_well, b_green; Weltbilder ?folk=dairy|well|green|house|plan ----
const FOLK=Q.get('folk'),FD={x:13.2,z:21.6,a:.42,s:.92},FW={x:26.6,z:25.2,a:.30,s:1.15},FG={x:9.0,z:33.6,a:.36,s:.92},FH={x:27,z:3,a:0,s:1};
const cheese=(x,y,z,r=.26,h=.15,c='#b8975a')=>{b.add('leather',cyl(r,r*.98,h,x,y,z,20),c);b.add('leather',cyl(r*.94,r*.94,.012,x,y+h,z,20),'#cdb380')};
const table=(x,z,r,l=2.3,top=true)=>{b.push(at(x,0,z,r));b.add('plank',box(l,.08,.8,0,.78,0),.95);for(const s of[-1,1])b.add('oak',block(.1,.75,.6,s*(l/2-.3),0,0));if(top)for(const q of[-.75,.75]){b.add('plank',box(l-.1,.06,.3,0,.46,q),.9);for(const s of[-1,1])b.add('oak',block(.08,.44,.26,s*(l/2-.3),0,q))}b.pop()};
const churn=(x,z)=>{b.push(at(x,0,z));b.add('plank',B.lathe([[0,0],[.27,0],[.2,.8],[0,.8]],16),1.05);for(const h of[.1,.42,.72])b.add('iron',cyl(.275-h*.085,.27-h*.085,.05,0,h,0,16),.7);b.add('oak',cyl(.025,.025,.65,0,.75,0,7),1.3);b.pop()};
const pail=(x,y,z,milk)=>{b.push(at(x,y,z));b.add('plank',B.lathe([[0,0],[.15,0],[.19,.32],[.165,.32],[.16,.27]],14),1.1);b.add('iron',cyl(.178,.184,.03,0,.2,0,14),.7);if(milk)b.add('leather',B.disc(.165,.275,14),'#e6dcc4');b.pop()};
// Käserei: strohgedeckte Milchkammer, daneben das offene Reifedach mit Käselaiben
function dairyHouse(){b.push(at(-2.0,0,-1.5));A.house(b,{L:5.8,W:4.8,h1:2.5,stone:true,roof:'thatch',rise:3.2,frontWins:1});b.pop();
 b.push(at(3.0,0,-1.3));b.add('rubble',block(4.3,.5,3.9,.1,-.35,0),.95);for(const x of[-1.7,2.0])for(const z of[-1.7,1.75])b.add('oak',block(.2,z>0?2.2:2.9,.2,x,.1,z));b.add('oak',box(4.1,.18,.18,.15,2.25,1.75));for(const x of[-1.7,2.0])b.add('oak',beam(V(x,1.55,1.75),V(x+(x<0?.65:-.65),2.2,1.75),.12));
 B.slab(b,'shingle',V(-2.05,2.25,2.3),V(2.5,2.25,2.3),V(2.5,3.4,-2.1),V(-2.05,3.4,-2.1),.14);b.add('plank',box(3.7,2.5,.1,.15,1.35,-1.75),.75);
 for(const[y,z]of[[.62,.75],[1.32,.35]]){b.add('plank',box(3.5,.07,.72,.15,y,z),1.1);for(const x of[-1.5,1.8])b.add('oak',block(.1,y,.1,x,.1,z));for(let i=0;i<6;i++)cheese(-1.25+i*.56,y+.035,z,.245,.17,['#b8975a','#a5813f','#c2a56c'][(i+(y>1))%3])}
 b.pop()}
function dairy(){dairyHouse();table(1.7,3.0,-.05,2.5,false);for(let i=0;i<3;i++)cheese(.95+i*.62,.82,3.0,.28,.17,'#c2a56c');cheese(1.25,.99,3.0,.26,.16);pail(2.6,.82,3.05,true);churn(-.2,2.5);A.barrel(b,-4.6,0,1.7,.85);A.barrel(b,-3.9,0,2.0,.8);pail(-1.1,0,3.1,true);pail(-1.6,0,2.8);
 A.fence(b,[[-6.2,.6],[-5.6,3.6],[-2.6,4.8]],()=>0)}
// Brunnen: gemauerter Ring mit Schindeldach und Winde auf gepflastertem Platz, davor ein Trog
function fountain(){reseed(9);for(let r=0;r<6;r++){const R=1.25+r*.36,n=Math.round(R*2*PI/.44);if(r>4)continue;for(let i=0;i<n;i++){const a=(i+r%2*.5)/n*2*PI+rnd(.05);b.push(at(Math.cos(a)*R,0,Math.sin(a)*R,-a));b.add('ashlar',block(.32,.1+rnd(.03),.40,0,-.04,0),rnd(.72,.98));b.pop()}}
 b.add('ashlar',arcS(.72,1.12,.05,.92),1);b.add('rubble',arcS(.70,1.18,-.1,.3),.9);b.add('ashlar',arcS(.68,1.2,.88,1.02),1.08);b.add('dark',B.disc(.74,.5));
 for(const s of[-1,1]){b.add('oak',block(.18,2.75,.18,s*1.02,0,0),1.1);b.add('oak',beam(V(s*1.02,2.0,0),V(s*.55,2.55,0),.1),1.1);b.add('oak',beam(V(s*1.02,2.2,-.0),V(s*1.02,2.7,.7),.09),1.1);b.add('oak',beam(V(s*1.02,2.2,0),V(s*1.02,2.7,-.7),.09),1.1)}
 b.add('oak',cyl(.12,.12,1.9,0,-.95,0,12).rotateZ(PI/2).translate(0,1.62,0),1.2);b.add('rope',cyl(.15,.15,.5,0,-.25,0,12).rotateZ(PI/2).translate(0,1.62,0),1);b.add('rope',beam(V(0,1.55,.13),V(0,1.06,.13),.03));b.add('oak',beam(V(1.12,1.62,0),V(1.32,1.62,0),.06),1.2);b.add('oak',beam(V(1.32,1.62,0),V(1.32,1.28,.22),.06),1.2);
 pail(0,.98,.13);B.gable(b,'shingle',2.3,1.9,2.62,.95,.28,.3,.1);
 b.push(at(2.35,0,.9,-.5));b.add('ashlar',block(.62,.5,1.7),.95);b.add('ashlar',box(.72,.1,1.8,0,.52,0),1.08);b.add('dark',box(.44,.03,1.44,0,.565,0));b.add('leather',box(.44,.02,1.44,0,.585,0),'#4c5c62');b.pop();pail(-1.5,.06,1.15,true);pail(-1.15,.06,1.5)}
const arcS=(a,c,y0,y1)=>B.arc(a,c,y0,y1,0,2*PI,28);
// Festwiese: Kranzbaum mit Bändern, Tafeln im Freien, Wimpel, Fass und Feuerstelle
const FC=['#2f4a63','#7c2d26','#b39a5e','#cfc2a0'];
function pole(){b.add('oak',cyl(.13,.075,7.6,0,0,0,12),1.35);for(let i=0;i<9;i++){const a=i*1.9,q=rnd(.32,.5);b.push(at(Math.cos(a)*q,0,Math.sin(a)*q,a));b.add('rubble',block(.34,.26,.34),rnd(.9,1.1));b.pop()}
 for(const[y,r,t]of[[6.1,.78,.12],[7.0,.42,.09]]){{const n=Math.round(r*120);for(let i=0;i<n;i++){const a=i/n*2*PI,q=r+rnd(-.09,.09),k=t*rnd(.45,.8);b.add('fur',ball(k,k*.8,k*1.2,Math.cos(a)*q,y+rnd(-.1,.1),Math.sin(a)*q,6),['#4f6130','#5d7a35','#43562b'][i%3])}}for(let i=0;i<4;i++){const a=i*PI/2+.4;b.add('rope',beam(V(Math.cos(a)*r,y,Math.sin(a)*r),V(0,y+.55,0),.025))}}for(let i=0;i<40;i++)b.add('fur',ball(.065,.075,.065,rnd(-.15,.15),7.55+rnd(-.12,.22),rnd(-.15,.15),6),['#4f6130','#5d7a35'][i%2]);
 for(let i=0;i<8;i++){const a=i/8*2*PI+.2,c=Math.cos(a),s=Math.sin(a);b.add('cloth',grid(3,14,(u,v)=>{const r=.8+.95*Math.pow(v,1.6)+.1*Math.sin(v*7+i),w=(u-.5)*.17,g=.12*Math.sin(v*5+i*2);return[c*r-s*(w+g),6.0-v*3.7,s*r+c*(w+g),u,v*4]}),FC[i%4])}}
// Schutzdach aus gestreiftem Tuch über der Tafel, zwei Wappenbanner
const canopy=(x,z,r)=>{b.push(at(x,0,z,r));for(const u of[-1.8,1.8])for(const v of[-1.1,1.1])b.add('oak',cyl(.07,.055,v<0?2.9:2.45,u,0,v,8),1.3);const n=6;for(let i=0;i<n;i++)b.add('cloth',grid(4,8,(u,v)=>[-1.95+(i+u)*3.9/n,2.95-v*.5-.16*Math.sin(v*PI)-(v>.98?.22:0),-1.25+v*2.5,u,v*2.5]),i%2?'#cfc2a0':'#263c52');b.pop()};
function green(){pole();for(const[x,z,r]of[[-4.0,1.3,.35],[-2.2,4.2,.12],[2.9,3.5,-.22]]){table(x,z,r,2.7);b.push(at(x,0,z,r));for(const s of[-.8,.1,.75])b.add('leather',cyl(.06,.07,.17,s,.82,.12,10),'#9a7650');b.add('leather',ball(.24,.11,.15,-.35,.9,-.05,12),'#a8743a');cheese(.4,.82,-.12,.17,.1);b.pop()}
 b.push(at(4.6,0,-.6,.5));for(const s of[-.35,.35])b.add('oak',beam(V(s,.0,-.4),V(s,.42,-.4),.1));A.barrel(b,0,.32,0,1.05,true);for(const s of[-.42,.42])b.add('oak',block(.7,.32,.12,0,0,s),1.1);b.pop();A.barrel(b,5.5,0,.4,.85);
 canopy(-3.0,-2.9,.12);table(-3.0,-2.9,.12,2.7);for(const[x,z,k]of[[.4,-4.4,1],[5.2,-3.2,2]]){b.push(at(x,0,z,-.25));A.flagpole(b,'binsenfurt',4.4,1.5,1.15,k);b.pop()}}
const folkAt=(p,f,seed)=>{reseed(seed);b.push(at(p.x,hf(p.x,p.z)-.05,p.z,p.a,p.s));f();b.pop()};
const guests=(put)=>{put('talk',-2.0,.4,2.3,{coat:'#3f4a57'});put('womanStand',-1.0,1.3,-1.0,{coat:'#7c3f34',hood:'#b9ad92'});put('talk',1.7,1.1,-2.2,{coat:'#5b5f42'});put('womanStand',2.4,.1,-1.6,{coat:'#47545a',hood:'#aca28b'});put('basket',.5,3.0,.2,{coat:'#6e3b30',hood:'#a39878'})};
// Kachel: gleiche Bausteine, zwei Leute dazu
function folkTile(k){const T=(n,x,z,r,o)=>PP.put(n,at(x,0,z,r),{plain:1,seed:Math.abs(Math.round(x*7+z*3))+2,...o});
 if(k==='dairy'){reseed(23);dairy();T('womanStand',3.7,3.4,-.9,{coat:'#4d5a66',hood:'#c4b99c'});T('carryA',-3.0,3.4,.5,{coat:'#6d5a40'})}
 if(k==='well'){b.push(at(-.4,0,-.4,.25,1.75));fountain();b.pop();PP.put('basket',at(-3.6,0,3.0,.9,1.15),{plain:1,coat:'#6e3b30',hood:'#b9ad92',seed:5});PP.put('talk',at(-4.5,0,1.7,1.3,1.15),{plain:1,coat:'#55606a',seed:8})}
 if(k==='green'){b.push(at(0,0,0,0,1.08));reseed(27);green();b.pop();guests(T)}}
// Weltbild: alle drei stehen auf der Wiese, gewählt trägt eine helle Linie. plan: Brunnen als blaue Vorschau mit Reichweite
const folkBare=(x,z,m=0)=>{if(!FOLK)return false;const e=fbm(x*.9,z*.9,0,3,5)-.5;for(const[p,r,s]of[[FD,5.6,4.4],[FW,2.6,2.6],[FG,2.6,2.2]]){if(p===FW&&FOLK==='plan')continue;const[u,v]=loc(p,x,z);if((u/r)**2+(v/s)**2<1+e*.9+m*.2)return true}return false};
const folkDrop=(x,z)=>FOLK&&(Math.hypot(...loc(FD,x,z))<7.5||Math.hypot(...loc(FG,x,z))<7||Math.hypot(...loc(FW,x,z))<3.6);
const circle=(p,r)=>{const o=[];for(let i=0;i<150;i++){const a=i/150*2*PI;o.push([p.x+Math.cos(a)*r,p.z+Math.sin(a)*r])}return o};
function folk(){const W=p=>(n,x,z,r,o)=>{const[X,Z]=glo(p,x,z);PHX.P(n,X,Z,r+p.a,{plain:1,...o})};
 folkAt(FD,dairy,23);folkAt(FG,green,27);guests(W(FG));W(FD)('womanStand',3.7,3.5,-.9,{coat:'#4d5a66'});W(FD)('carryA',-3.2,3.4,.5,{coat:'#6d5a40'});
 if(FOLK!=='plan'){folkAt(FW,fountain,9);W(FW)('basket',-1.9,2.3,.9,{coat:'#6e3b30'});W(FW)('talk',-2.7,1.2,1.4,{coat:'#55606a'})}
 const pick={dairy:[FD,7.2],well:[FW,3.9],green:[FG,7.2],house:[FH,6.4]}[FOLK];if(pick)band(circle(...pick),.38,'#dccba3',.97,{edge:'#2a211b',ew:.2});
 if(FOLK==='plan'){const p={...FW,s:1};flat(sheet(p,-4,4,-4,4),`{float n=f3(vWP*2.);diffuseColor.rgb=vec3(.05,.10,.17);diffuseColor.a=.24+.12*n;}`,5);band(rectP(p,-4,4,-4,4),.42,'#2a3a4a',.96)}
 if(FOLK==='plan'||FOLK==='well'){band(circle(FW,36),.5,'#dccba3',.9,{edge:'#2a211b',ew:.16})}}
