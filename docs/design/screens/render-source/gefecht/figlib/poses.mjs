import * as L from './lib.mjs';import * as B from './body.mjs';import * as K from './kit.mjs';
const{len,add,sub,mul,norm,mix,rot,mm,app,U,mesh,basis,ell,isect,rc,cross,dot,cl}=L;const LO=[-1.1,-.05,-1.1],HI=[1.1,2.4,1.1];
// Hand: Punkt p, Schaftachse a, Richtung Knoechel k (vom Unterarm weg)
const H=(q,p,a,k,o={})=>{a=norm(a);k=k||sub(p,[q*.26,1.12,-.02]);k=norm(sub(k,mul(a,dot(a,k))));const s=q<0?cross(k,a):cross(a,k);return{p,a,s,r:.016,pole:[q*.8,-.7,-.5],...o}};
const R=(p,a,k,o)=>H(-1,p,a,k,o),Lh=(p,a,k,o)=>H(1,p,a,k,o);
const F=(x,z,o={})=>({p:[x,z],yaw:x>0?14:-14,...o});
// ---- Beinstellungen ----
const LEGS={
 run:{pelvis:{p:[0,.885,0],r:[6,12,0]},footL:F(.10,.36,{yaw:4,pitch:-6}),footR:F(-.09,-.50,{lift:.17,pitch:52,yaw:-6})},
 run2:{pelvis:{p:[0,.875,0],r:[-6,13,0]},footR:F(-.10,.30,{yaw:-4}),footL:F(.09,-.46,{lift:.26,pitch:66,yaw:6})},
 walk:{pelvis:{p:[0,.925,0],r:[4,4,0]},footL:F(.10,.27,{yaw:8,pitch:-10,lift:.012}),footR:F(-.10,-.31,{lift:.055,pitch:26,yaw:-12})},
 walk2:{pelvis:{p:[0,.925,0],r:[-4,4,0]},footR:F(-.10,.27,{yaw:-8,pitch:-10,lift:.012}),footL:F(.10,-.31,{lift:.055,pitch:26,yaw:12})},
 stand:{pelvis:{p:[.03,.95,0],r:[-5,0,3]},footR:F(-.15,.09,{yaw:-26}),footL:F(.11,-.03,{yaw:14})},
 stand2:{pelvis:{p:[-.03,.95,0],r:[8,0,-3]},footR:F(-.12,-.03,{yaw:-20}),footL:F(.17,.12,{yaw:30})},
 wide:{pelvis:{p:[0,.90,0],r:[-12,3,0]},footR:F(-.20,-.20,{yaw:-46}),footL:F(.16,.24,{yaw:6})},
 lunge:{pelvis:{p:[0,.80,0],r:[-14,14,0]},footL:F(.13,.40,{yaw:4}),footR:F(-.17,-.44,{yaw:-44,lift:.02,pitch:14})},
 crouch:{pelvis:{p:[0,.66,-.08],r:[-10,20,0]},footL:F(.15,.22,{yaw:10}),footR:F(-.17,-.26,{yaw:-34,lift:.05,pitch:26})},
 kneel:{pelvis:{p:[0,.52,-.02],r:[-6,6,0]},footL:F(.13,.30,{yaw:4}),footR:F(-.12,-.40,{lift:.03,pitch:66,yaw:-4,pole:[-.1,-1,.5]})},
 push:{pelvis:{p:[0,.80,-.12],r:[0,30,0]},footL:F(.11,.22,{yaw:4}),footR:F(-.10,-.62,{lift:.10,pitch:40,yaw:-4})},
 push2:{pelvis:{p:[0,.80,-.12],r:[0,30,0]},footR:F(-.11,.22,{yaw:-4}),footL:F(.10,-.62,{lift:.10,pitch:40,yaw:4})},
 climb:{pelvis:{p:[0,.92,.02],r:[0,12,0]},footL:F(.10,.0,{yaw:4,pitch:4}),footR:F(-.11,.09,{lift:.32,yaw:-8,pole:[-.7,0,1]})},
 climb2:{pelvis:{p:[0,.92,.02],r:[0,14,0]},footR:F(-.10,.0,{yaw:-4,pitch:4}),footL:F(.11,.09,{lift:.32,yaw:8,pole:[.7,0,1]})},
 sit:{pelvis:{p:[0,.50,-.1],r:[0,6,0]},footL:F(.15,.40,{yaw:12}),footR:F(-.14,.30,{yaw:-16})},
 bend:{pelvis:{p:[0,.88,-.12],r:[0,44,0]},footL:F(.14,.10,{yaw:12}),footR:F(-.15,-.12,{yaw:-18})}};
const X=[1,0,0],Y=[0,1,0];
// ---- Figuren: Beine, Oberkoerper, Haende, Ausstattung ----
const lad=y=>.10+.28*y;
export const DEF={
 // Sturm
 runSpear:['run',{chest:[-16,8,0],head:[10,-16,0],R:R([-.30,1.06,.12],[.10,.22,1]),L:Lh([.20,1.24,.36],Y,[.1,.2,1])},{o:'soldier',helm:'kettle',spear:-.75,shield:[10,-6,0]}],
 runSword:['run2',{chest:[14,6,0],head:[-10,-14,0],R:R([-.42,1.50,-.02],[-.25,.8,-.55],[-.2,.8,.4],{pole:[-1,-.2,-.5]}),L:Lh([.16,1.26,.38],Y,[.1,.2,1])},{o:'knight',helm:'great',sword:1,shield:[6,-8,0]}],
 runAxe:['run',{chest:[10,6,0],head:[-6,-14,0],R:R([-.36,1.02,-.16],[-.1,.45,.9],[0,-.4,.6]),L:Lh([.32,1.12,.28],Y,[.4,0,1])},{o:'soldier',helm:'skull',axe:1,shield:[40,-4,0]}],
 runBare:['run2',{chest:[-10,8,0],head:[4,-14,0],R:R([-.30,1.20,.30],[.3,1,.3]),L:Lh([.30,1.02,-.24],[.2,.4,1],[0,-1,.2])},{o:'soldier',helm:'kettle',sword:1,back:1}],
 roof:['walk',{chest:[0,10,0],head:[0,10,0],R:R([-.34,1.02,.08],[-.05,.3,1]),L:Lh([.08,1.66,.26],X,[0,1,.35],{pole:[1,-.1,.2]})},{o:'soldier',helm:'kettle',sword:1,shield:[0,-68,0]}],
 roofK:['run',{chest:[0,8,0],head:[0,6,0],R:R([-.36,.98,.02],[-.05,-.35,1],[0,-1,.3]),L:Lh([.10,1.68,.28],X,[0,1,.35],{pole:[1,-.1,.2]})},{o:'knight',helm:'bascinet',sword:1,shield:[8,-60,4]}],
 // Schildwand, Warten
 shieldSpear:['wide',{chest:[4,6,0],head:[14,-8,0],R:R([-.34,1.12,.02],[.02,1,.18]),L:Lh([.16,1.14,.38],Y,[.2,0,1])},{o:'soldier',helm:'kettle',spear:-1.0,shield:[8,-5,2]}],
 crouchShield:['crouch',{chest:[4,6,0],head:[10,-20,0],R:R([-.36,.92,.06],[-.1,.7,.7]),L:Lh([.14,1.0,.36],Y,[.2,0,1])},{o:'soldier',helm:'skull',axe:1,shield:[6,-8,0]}],
 kneelK:['kneel',{chest:[4,6,0],head:[12,-12,0],R:R([-.36,.72,.10],[-.1,.5,.9],[-.2,-1,.4]),L:Lh([.16,.86,.38],Y,[.2,0,1])},{o:'knight',helm:'great',sword:1,shield:[8,-5,0]}],
 standSpear:['stand',{chest:[8,-1,-5],head:[-24,3,2],R:R([-.36,1.26,.22],Y,[-.3,.1,1]),L:Lh([.225,1.03,.115],[.2,-.15,1],[-1,.1,.2],{pole:[.9,0,-.5]})},{o:'soldier',helm:'skull',spear:-1.24}],
 leanSpear:['stand2',{chest:[-8,8,4],head:[18,2,-3],R:R([-.18,1.36,.30],[.05,1,-.08],[.2,.3,1]),L:Lh([-.10,1.18,.31],[.05,1,-.08],[-.5,.2,1])},{o:'soldier',helm:'kettle',spear:-1.35,back:1}],
 standK:['stand2',{chest:[8,-2,4],head:[-22,2,0],R:R([-.30,1.00,.24],[.25,-1,.15],[.1,-.2,1]),L:Lh([.34,1.02,.16],[-.1,.25,1],[-.1,-.6,.4])},{o:'knight',helm:'bascinet',sword:1,shield:[62,-3,4]}],
 pointK:['stand',{chest:[-12,-3,0],head:[-8,-3,0],R:R([-.30,1.52,.52],[-.3,.35,1],[-.1,.15,1],{pole:[-.8,-.8,0]}),L:Lh([.24,1.05,.16],[.3,1,.2],[-.8,-.3,.4])},{o:'knight',helm:'great',sword:1,back:1}],
 talk:['stand2',{chest:[-6,0,0],head:[14,2,0],R:R([-.24,1.18,.36],[.6,.2,.4],[.1,.4,1]),L:Lh([.21,1.00,.12],[.2,-.15,1],[-1,.1,.2])},{o:'knight',helm:'coif'}],
 call:['wide',{chest:[-18,-6,4],head:[10,-10,0],R:R([-.42,1.86,.10],[0,1,.2],[-.2,1,.1],{pole:[-1,0,0]}),L:Lh([.22,1.02,.13],[.2,-.15,1],[-1,.1,.2])},{o:'soldier',helm:'coif'}],
 standard:['stand',{chest:[4,0,0],head:[-14,2,0],R:R([-.17,1.38,.28],Y,[0,.3,1]),L:Lh([-.14,1.02,.27],Y,[-.6,-.1,1])},{o:'soldier',helm:'kettle'}],
 // Schuetzen
 bowHigh:['stand',{pel:[-62,0,0],pelvis:{p:[0,.945,0],r:[-62,0,-3]},footR:{p:[-.03,-.24],yaw:-104},footL:{p:[.03,.24],yaw:-30},chest:[-14,0,-9],head:[70,-12,0],bow:[.0,.42,.9]},{o:'cotte',helm:'hood',bow:1,quiver:1}],
 bowFlat:['stand',{pelvis:{p:[0,.945,0],r:[-66,0,-2]},footR:{p:[-.03,-.24],yaw:-104},footL:{p:[.03,.24],yaw:-30},chest:[-12,0,-3],head:[70,0,0],bow:[.0,.14,.99]},{o:'soldier',helm:'kettle',bow:1,quiver:1}],
 bowNock:['stand2',{chest:[-14,6,0],head:[-6,22,0],R:R([-.05,1.12,.32],[1,.1,.1],[.5,.2,1]),L:Lh([.16,1.08,.42],[-.35,1,.1],[0,0,1])},{o:'cotte',helm:'skull',bowRest:1,quiver:1}],
 bowReach:['walk',{chest:[-26,2,0],head:[14,4,0],R:R([-.24,1.02,.02],[0,1,.2],[-.2,-1,0]),L:Lh([.34,1.02,.24],[0,.8,.6],[.1,-.5,1])},{o:'cotte',helm:'kettle',bowRest:1,quiver:1}],
 xbowSpan:['bend',{pelvis:{p:[0,.80,-.18],r:[0,40,0]},chest:[0,10,0],head:[0,8,0],footL:F(.12,.12,{yaw:8}),R:R([-.10,.62,.26],X,[0,-1,.2]),L:Lh([.10,.62,.26],X,[0,-1,.2])},{o:'soldier',helm:'kettle',xbowSpan:1}],
 xbowAim:['wide',{chest:[-4,6,0],head:[8,4,6],R:R([-.10,1.34,.24],[.0,.3,1],[.2,.2,1]),L:Lh([.06,1.34,.52],[.6,0,.4],[-.2,.3,1])},{o:'soldier',helm:'kettle',xbow:1}],
 // Leitern
 climbA:['climb',{chest:[0,2,0],head:[0,-24,0],R:R([-.17,1.60,lad(1.6)],X,[0,.3,1]),L:Lh([.18,1.28,lad(1.28)],X,[0,.2,1])},{o:'soldier',helm:'kettle',back:1}],
 climbB:['climb2',{chest:[0,2,0],head:[8,-28,0],R:R([-.18,1.28,lad(1.28)],X,[0,.2,1]),L:Lh([.17,1.60,lad(1.6)],X,[0,.3,1])},{o:'knight',helm:'bascinet',back:1}],
 climbC:['climb',{chest:[0,4,0],head:[0,-8,0],R:R([-.18,1.28,lad(1.28)],X,[0,.2,1]),L:Lh([.10,1.70,.30],X,[0,1,.35],{pole:[1,-.1,-.2]})},{o:'knight',helm:'great',shield:[0,-52,0]}],
 climbD:['climb2',{chest:[-6,2,0],head:[-16,20,0],R:R([-.17,1.60,lad(1.6)],X,[0,.3,1]),L:Lh([.18,1.28,lad(1.28)],X,[0,.2,1])},{o:'cotte',helm:'skull',back:1}],
 brace:['lunge',{pelvis:{p:[0,.84,-.06],r:[-6,12,0]},chest:[0,2,0],head:[0,-34,0],R:R([-.28,1.50,.46],[0,1,.28],[0,.3,1]),L:Lh([.28,1.24,.44],[0,1,.28],[0,.1,1])},{o:'soldier',helm:'kettle'}],
 carryA:['walk',{chest:[0,4,-4],head:[0,-4,0],R:R([-.26,1.36,.26],[0,.1,1],[-.2,1,.2],{pole:[-1,-.7,0]}),L:Lh([.24,1.00,.22],[.2,.4,1],[0,-1,.3])},{o:'soldier',helm:'kettle'}],
 carryB:['run',{chest:[0,4,-4],head:[-6,-8,0],R:R([-.26,1.36,.26],[0,.1,1],[-.2,1,.2],{pole:[-1,-.7,0]}),L:Lh([.28,1.04,-.18],[.2,.4,1],[0,-1,.3])},{o:'cotte',helm:'skull'}],
 // Ramme
 pushA:['push',{chest:[0,12,0],head:[0,-30,0],R:R([-.19,1.20,.42],X,[0,.1,1]),L:Lh([.19,1.20,.42],X,[0,.1,1])},{o:'soldier',helm:'kettle'}],
 pushB:['push2',{chest:[8,10,0],head:[-14,-24,0],R:R([-.19,1.20,.42],X,[0,.1,1]),L:Lh([.19,1.20,.42],X,[0,.1,1])},{o:'cotte',helm:'skull'}],
 // Ritter zu Fuss: Schildwall und Anmarsch
 wallA:['wide',{chest:[2,6,0],head:[6,-6,0],R:R([-.27,1.06,.16],[.02,1,.30],[-.1,-.2,1],{pole:[-.6,-1,-.5]}),L:Lh([.07,1.15,.40],Y,[.2,0,1])},{o:'knight',helm:'great',sword:1,shield:[-13,-4,0],sw:.66}],
 wallB:['wide',{chest:[0,5,0],head:[8,-4,0],R:R([-.27,1.10,.14],[.05,1,.22],[-.1,-.2,1],{pole:[-.6,-1,-.5]}),L:Lh([.07,1.15,.40],Y,[.2,0,1])},{o:'knight',helm:'bascinet',sword:1,shield:[-13,-3,0],sw:.66}],
 wallC:['wide',{chest:[4,7,0],head:[2,-6,0],R:R([-.28,1.02,.18],[.0,1,.38],[-.1,-.2,1],{pole:[-.6,-1,-.5]}),L:Lh([.07,1.15,.40],Y,[.2,0,1])},{o:'knight',helm:'great',sword:1,shield:[-13,-5,1],sw:.66}],
 wallD:['wide',{chest:[2,5,0],head:[-4,-4,0],R:R([-.27,1.08,.15],[.04,1,.26],[-.1,-.2,1],{pole:[-.6,-1,-.5]}),L:Lh([.07,1.15,.40],Y,[.2,0,1])},{o:'knight',helm:'bascinet',sword:1,shield:[-13,-4,-1],sw:.66}],
 marchA:['walk',{chest:[0,6,0],head:[4,-6,0],R:R([-.38,.98,.10],[-.12,-.35,1],[-.1,-1,-.2]),L:Lh([.20,1.16,.34],Y,[.3,0,1])},{o:'knight',helm:'great',sword:1,shield:[18,-4,0]}],
 marchB:['walk2',{chest:[-4,5,0],head:[6,-4,0],R:R([-.34,1.30,.18],[-.10,1,-.35],[-.2,.3,1]),L:Lh([.24,1.12,.30],Y,[.4,0,1])},{o:'knight',helm:'bascinet',sword:1,shield:[30,-3,2]}],
 marchC:['walk2',{chest:[6,8,0],head:[-4,-8,0],R:R([-.36,1.10,.16],[-.1,.7,.75],[-.2,-.6,.6]),L:Lh([.16,1.22,.36],Y,[.2,0,1])},{o:'knight',helm:'great',sword:1,shield:[8,-6,-3]}],
 standardK:['stand',{chest:[4,0,0],head:[-12,1,0],R:R([-.17,1.38,.28],Y,[0,.3,1]),L:Lh([-.14,1.02,.27],Y,[-.6,-.1,1])},{o:'knight',helm:'bascinet',back:1}],
 standardW:['walk',{chest:[2,3,0],head:[-8,-2,0],R:R([-.17,1.38,.28],Y,[0,.3,1]),L:Lh([-.14,1.02,.27],Y,[-.6,-.1,1])},{o:'knight',helm:'bascinet',back:1}],
 bowWait:['stand',{chest:[6,0,0],head:[-16,2,0],R:R([-.28,1.00,.16],[.2,-.3,1],[-.4,-.8,.2]),L:Lh([.30,1.10,.26],[.05,1,.05],[.2,0,1])},{o:'cotte',helm:'kettle',bowRest:1,quiver:1}],
 herd:['stand2',{chest:[-6,6,3],head:[14,4,-3],R:R([-.20,1.30,.30],[.04,1,-.10],[.2,.3,1]),L:Lh([-.12,1.12,.32],[.04,1,-.10],[-.5,.2,1])},{o:'cotte',helm:'hood',staff:1}],
 // Frieden: Schwert in der Scheide
 restA:['stand',{chest:[4,0,0],head:[-8,2,0],R:R([-.21,1.00,.13],[-.2,-.15,1],[1,.1,.2],{pole:[-.9,0,-.5]}),L:Lh([.30,1.06,.24],Y,[.3,0,1])},{o:'knight',helm:'great',sheath:1,shield:[26,-2,3]}],
 restB:['stand2',{chest:[-6,0,0],head:[10,0,0],R:R([-.31,.84,.05],[0,-.2,1],[-.1,-1,.1],{pole:[-.6,0,-1]}),L:Lh([.28,1.08,.26],Y,[.3,0,1])},{o:'knight',helm:'bascinet',sheath:1,shield:[20,-2,-2]}],
 restC:['stand',{chest:[-4,1,0],head:[8,4,0],R:R([-.30,.86,.08],[0,-.2,1],[-.1,-1,.1],{pole:[-.6,0,-1]}),L:Lh([.32,1.02,.18],Y,[.4,0,1])},{o:'knight',helm:'great',sheath:1,shield:[40,-3,2]}],
 restD:['stand2',{chest:[6,0,0],head:[-10,0,2],R:R([-.21,1.02,.13],[-.2,-.15,1],[1,.1,.2],{pole:[-.9,0,-.5]}),L:Lh([.26,1.10,.28],Y,[.3,0,1])},{o:'knight',helm:'bascinet',sheath:1,shield:[14,-3,0]}],
 stepA:['walk',{chest:[4,3,0],head:[-4,-2,0],R:R([-.31,.88,.20],[0,.2,1],[-.1,-1,.2],{pole:[-.6,0,-1]}),L:Lh([.26,1.10,.28],Y,[.3,0,1])},{o:'knight',helm:'great',sheath:1,shield:[22,-3,0]}],
 stepB:['walk2',{chest:[-4,3,0],head:[4,-2,0],R:R([-.32,.88,-.14],[0,-.2,1],[-.1,-1,0],{pole:[-.6,0,-1]}),L:Lh([.28,1.08,.26],Y,[.3,0,1])},{o:'knight',helm:'bascinet',sheath:1,shield:[26,-3,2]}],
 stepSpear:['walk',{chest:[4,3,0],head:[-4,-2,0],R:R([-.27,1.22,.24],[-.02,1,-.10],[-.2,.2,1]),L:Lh([.31,.90,-.10],[0,-.2,1],[.1,-1,0],{pole:[.6,0,-1]})},{o:'soldier',helm:'kettle',spear:-1.2,back:1}],
 stepSpear2:['walk2',{chest:[-4,3,0],head:[6,-2,0],R:R([-.27,1.24,.22],[.02,1,-.08],[-.2,.2,1]),L:Lh([.31,.88,.18],[0,.2,1],[.1,-1,.2],{pole:[.6,0,-1]})},{o:'soldier',helm:'skull',spear:-1.22,back:1}],
 // Truppenarten
 pioneer:['stand2',{chest:[-4,0,0],head:[8,0,0],R:R([-.25,1.22,.22],[.06,.80,-.60],[-.1,.5,1],{pole:[-.8,-.8,0]}),L:Lh([.36,1.08,.18],Y,[.3,0,1])},{o:'cotte',helm:'skull',axe3:1,spade:1}],
 pioneer2:['stand',{chest:[4,0,0],head:[-10,2,0],R:R([-.20,1.14,.30],Y,[.2,.1,1]),L:Lh([-.10,1.02,.32],Y,[-.6,-.1,1])},{o:'cotte',helm:'hood',spade2:1}],
 pike:['stand',{chest:[6,0,-2],head:[-12,1,1],R:R([-.32,1.24,.20],Y,[-.3,.1,1]),L:Lh([.225,1.03,.115],[.2,-.15,1],[-1,.1,.2],{pole:[.9,0,-.5]})},{o:'soldier',helm:'kettle',spear:-1.22,spearL:3.5}],
 pike2:['stand2',{chest:[-6,0,2],head:[10,1,-1],R:R([-.30,1.26,.22],Y,[-.3,.1,1]),L:Lh([.32,.86,.05],[0,-.2,1],[.1,-1,0],{pole:[.6,0,-1]})},{o:'soldier',helm:'skull',spear:-1.24,spearL:3.5}],
 squire:['wide',{chest:[2,3,0],head:[8,-2,0],R:R([-.36,.94,.12],[-.05,.35,1],[-.1,-1,.2],{pole:[-.7,0,-1]}),L:Lh([.12,1.10,.38],Y,[.2,0,1])},{o:'soldier',helm:'kettle',axe:1,shield:[4,-3,0],sw:.66}],
 squire2:['stand2',{chest:[-2,2,0],head:[6,-1,0],R:R([-.33,1.08,.22],[.02,1,.12],[-.2,0,1]),L:Lh([.16,1.08,.36],Y,[.2,0,1])},{o:'soldier',helm:'skull',axe:1,shield:[8,-3,0],sw:.66}],
 // Verwundete und Helfer
 hurtWalk:['walk',{pelvis:{p:[.03,.90,0],r:[0,8,-4]},chest:[0,12,-6],head:[-6,20,-6],R:R([-.12,1.12,.20],X,[.3,.2,1],{pole:[-1,-.6,-.2]}),L:Lh([.60,1.42,.13],[.3,-1,.2],[.8,0,.3],{pole:[.2,.2,-1]})},{o:'soldier',helm:'bare',band:'head'}],
 helpWalk:['walk',{chest:[4,2,4],head:[-16,8,4],R:R([-.50,1.12,-.13],[0,.2,1],[-1,0,.1],{pole:[-.4,.1,-1]}),L:Lh([.13,1.36,.21],[.2,-1,.1],[-.6,.2,.6],{pole:[1,-.8,0]})},{o:'soldier',helm:'kettle'}],
 hurtSit:['sit',{pelvis:{p:[0,.52,-.1],r:[0,-4,0]},footL:F(.17,.74,{yaw:10,pitch:-24,lift:.0}),footR:F(-.15,.26,{yaw:-18}),chest:[0,20,0],head:[8,14,4],R:R([-.17,.82,.22],X,[.2,-.2,1]),L:Lh([.24,.76,.24],X,[-.2,-.2,1])},{o:'cotte',helm:'bare',band:'leg'}],
 hurtSit2:['sit',{pelvis:{p:[0,.50,-.1],r:[0,-6,0]},chest:[0,16,0],head:[-10,12,0],R:R([-.17,.80,.22],X,[.2,-.2,1]),L:Lh([.02,1.02,.22],X,[-.8,.1,.6],{pole:[1,-.6,0]})},{o:'soldier',helm:'bare',band:'sling'}],
 tend:['kneel',{pelvis:{p:[0,.52,-.02],r:[0,14,0]},chest:[0,16,0],head:[0,10,0],R:R([-.10,.74,.50],[1,0,.2],[.1,-.4,1]),L:Lh([.12,.72,.50],[1,0,-.2],[-.1,-.4,1])},{o:'cotte',helm:'hood'}],
 cup:['bend',{pelvis:{p:[0,.90,-.06],r:[0,20,0]},chest:[0,10,0],head:[0,6,0],R:R([-.10,1.10,.46],Y,[.1,-.1,1]),L:Lh([.16,1.02,.40],[1,0,0],[-.3,.2,1])},{o:'gown',helm:'veil',cup:1}],
 // Loeschkette
 passL:['wide',{chest:[34,6,0],head:[14,4,0],R:R([.36,1.00,.36],[.3,0,1],[.6,-.5,.4]),L:Lh([.52,1.00,.26],[.3,0,1],[.6,-.6,.3])},{o:'cotte',helm:'bare',bucket:[.45,1.0,.32]}],
 passR:['wide',{chest:[-20,6,0],head:[-14,4,0],R:R([-.44,1.02,.30],[-.3,0,1],[-.6,-.5,.4]),L:Lh([-.22,1.02,.42],[-.3,0,1],[-.6,-.5,.4])},{o:'cotte',helm:'hood'}],
 passW:['wide',{chest:[34,4,0],head:[10,4,0],R:R([.32,1.00,.36],[.3,0,1],[.6,-.5,.4]),L:Lh([.48,1.00,.28],[.3,0,1],[.6,-.6,.3])},{o:'gown',helm:'veil',bucket:[.41,1.0,.33]}],
 throwB:['lunge',{pelvis:{p:[0,.86,.02],r:[-8,8,0]},footR:F(-.17,-.34,{yaw:-40}),footL:F(.13,.34,{yaw:4}),chest:[0,2,0],head:[4,-10,0],R:R([-.16,1.16,.42],[1,0,0],[0,-.3,1]),L:Lh([.15,1.34,.50],[1,0,0],[0,.4,1])},{o:'cotte',helm:'bare',tip:1}],
 // Abzug
 leaveK:['walk',{chest:[0,8,0],head:[0,18,0],R:R([-.31,.86,.12],[0,.2,1],[-.1,-1,.2],{pole:[-.6,0,-1]}),L:Lh([.31,.86,-.08],[0,-.2,1],[.1,-1,0],{pole:[.6,0,-1]})},{o:'knight',helm:'coif',back:1}],
 leaveS:['walk2',{chest:[0,10,0],head:[-6,16,0],R:R([-.31,.86,-.08],[0,-.2,1],[-.1,-1,0],{pole:[-.6,0,-1]}),L:Lh([.31,.86,.12],[0,.2,1],[.1,-1,.2],{pole:[.6,0,-1]})},{o:'soldier',helm:'kettle'}],
 leaveStaff:['walk',{chest:[4,16,0],head:[-4,4,0],R:R([-.24,1.10,.40],[.0,1,-.08],[0,.1,1]),L:Lh([.30,.88,.0],[0,-.2,1],[.1,-1,0],{pole:[.6,0,-1]})},{o:'cotte',helm:'hood',staff:1}],
 leaveW:['walk',{chest:[0,8,0],head:[0,14,0],R:R([-.08,1.16,.27],[1,.3,0],[.6,.1,.8]),L:Lh([.10,1.08,.29],[1,-.3,0],[-.6,.1,.8])},{o:'gown',helm:'veil',bundle:1}],
 // Mauer
 hewDown:['lunge',{pelvis:{p:[0,.92,.02],r:[-10,16,0]},footR:F(-.16,-.28,{yaw:-40}),footL:F(.14,.24),chest:[10,14,0],head:[0,10,0],R:R([-.30,1.74,.10],[-.1,.6,-.7],[-.1,1,.2],{pole:[-1,0,.2]}),L:Lh([.20,1.24,.36],Y,[.1,0,1])},{o:'knight',helm:'bascinet',sword:1,shield:[14,6,0]}],
 stone:['wide',{chest:[0,4,0],head:[0,18,0],R:R([-.17,1.92,.20],Y,[.5,.9,.3],{pole:[-1,-.1,.2]}),L:Lh([.17,1.92,.20],Y,[-.5,.9,.3],{pole:[1,-.1,.2]})},{o:'soldier',helm:'kettle',rock:1}],
 // Arbeit
 sack:['walk',{chest:[0,16,4],head:[0,-6,-8],R:R([-.12,1.62,.02],[1,0,.2],[0,.8,-.4],{pole:[-1,-.1,.4]}),L:Lh([.26,1.02,.24],[.2,.4,1],[0,-1,.3])},{o:'cotte',helm:'bare',sack:1}],
 hoe:['wide',{chest:[-6,22,0],head:[0,14,0],R:R([-.14,1.22,.40],[.12,1,-.62],[0,-.2,1]),L:Lh([.08,.92,.56],[.12,1,-.62],[0,-.4,1])},{o:'cotte',helm:'straw',hoe:1}],
 scythe:['wide',{chest:[-20,14,0],head:[0,14,0],R:R([-.24,1.06,.40],[-.5,.1,1],[.1,-.5,1]),L:Lh([.20,1.18,.40],[.5,.3,1],[-.1,-.2,1])},{o:'cotte',helm:'straw',scythe:1}],
 basket:['walk2',{chest:[0,2,0],head:[0,2,0],R:R([-.20,1.06,.30],[.3,0,1],[.2,-.3,1]),L:Lh([.20,1.06,.30],[-.3,0,1],[-.2,-.3,1])},{o:'gown',helm:'veil',basket:1}],
 womanStand:['stand',{chest:[4,0,0],head:[-20,4,2],R:R([-.10,1.10,.24],[1,.2,0],[.6,.1,.8]),L:Lh([.12,1.06,.24],[1,-.2,0],[-.6,.1,.8])},{o:'gown',helm:'veil'}],
 lead:['walk',{chest:[8,0,0],head:[-8,2,0],R:R([-.40,1.16,-.10],[.1,.3,-1],[-.5,-.4,-.4]),L:Lh([.28,1.0,.18],[.2,.4,1],[0,-1,.3])},{o:'cotte',helm:'hood'}],
 chop:['wide',{chest:[-4,-4,0],head:[0,12,0],R:R([-.10,1.80,.10],[.12,.5,-.8],[0,1,.3],{pole:[-1,.1,.4]}),L:Lh([-.02,1.62,.24],[.12,.5,-.8],[0,1,.3],{pole:[1,.1,.4]})},{o:'cotte',helm:'bare',axe2:1}],
 wash:['kneel',{pelvis:{p:[0,.44,-.08],r:[0,34,0]},footL:F(.12,-.42,{lift:.03,pitch:66,pole:[.1,-1,.5]}),footR:F(-.12,-.40,{lift:.03,pitch:66,pole:[-.1,-1,.5]}),chest:[0,18,0],head:[0,6,0],R:R([-.12,.48,.52],[1,0,.3],[.1,-.7,1]),L:Lh([.12,.46,.54],[1,0,-.3],[-.1,-.7,1])},{o:'gown',helm:'veil'}],
 sitMan:['sit',{chest:[0,14,0],head:[8,4,0],R:R([-.12,.86,.26],X,[.2,-.1,1]),L:Lh([.14,.84,.28],X,[-.2,-.1,1])},{o:'soldier',helm:'bare'}]};
const axeHead=(len,beard)=>(x,y,z)=>{const t=cl(z/len),top=.022+.03*t*t,bot=-(.022+beard*Math.pow(t,1.6)*.9);return L.smax(L.smax(Math.max(y-top,bot-y),Math.max(z-len,-z-.022),.003),Math.abs(x)-(.014*(1-t)+.004),.003)};
export function make(name){const[lg,ps,ot]=DEF[name];const lb=LEGS[lg];const pose={...lb,...ps};const P=[];let bow=null;
 if(ps.bow){const A=norm(ps.bow),Rp=mm(rot(...pose.pelvis.r),rot(...pose.chest));const nk=add(add(add(pose.pelvis.p,[0,.12,0]),app(Rp,[-.05,.50,.17])),mul(A,-.02));const F0=norm(cross([0,1,0],A)),Up=cross(A,F0);const at=(a,u,f=0)=>add(nk,add(add(mul(A,a),mul(Up,u)),mul(F0,f)));bow={A,Up,F0,at,nk};pose.L=H(1,at(.78,-.02),Up,A,{pole:[.2,-1,0]});pose.R=H(-1,nk,Up,mul(A,1),{r:.006,pole:add(mul(A,-1),[0,.25,0])});pose.R.s=norm(cross(A,Up));}
 pose.handR=pose.R;pose.handL=pose.L;B.FEM.on=ot.o==='gown';const S=B.skeleton(pose);const o=ot.o,kn=o==='knight',so=o==='soldier',go=o==='gown';const O=kn?.017:so?.013:.006;const col=K.collider(S,O,[],[-.7,0,-.75],[.7,1.95,.75],.016);const W=S.waist;
 const tag=(q,s)=>[q].flat(5).map(p=>({...p,slot:s}));let G;
 if(kn){const cr=[...K.wrinkles(S,'R',.0035),...K.wrinkles(S,'L',.0035)];P.push({mat:'mail',g:mesh(K.disp(U(.02,U(.03,B.torso(S,O),B.arm(S,'R',.015),B.arm(S,'L',.015),B.leg(S,'R',.009),B.leg(S,'L',.009)),B.foot(S,'R',.004),B.foot(S,'L',.004)),cr),LO,HI,.0052)},tag(K.hands(S,'mail',{o:.003}),'mail'));
  G=K.gownParts(S,col,{hem:1.0,hw:.80,slit:.40,slitB:.36,nu:30,nv:90,wind:[-.25,0,-.15]},'coat','coatin',{t:.004});P.push(G.parts)}
 else if(so){G=K.gownParts(S,col,{hem:.98,ch:.335,wst:.35,hw:.52,slit:.34,slitB:.3,nu:30,nv:90,bend:8e-6,blouse:.01},'quilt','quiltin',{t:.016});P.push(G.parts,K.quiltSleeves(S,'quilt',.016),K.hose(S,'hose',.001),K.boots(S,'leather',.15),K.hands(S))}
 else{G=K.gownParts(S,col,{hem:go?1.36:1.0,ch:.33,wst:.36,hw:go?.86:.62,slit:0,slitB:0,nu:32,nv:92,blouse:.03,ao:.008},'coat','coatin',{t:.005});P.push(G.parts,K.sleeves(S,'coat',.011,{amp:.006}),K.hose(S,'hose',-.004),K.boots(S,'leather',.18),K.hands(S))}
 const bt=B.belt(G.g,S,a=>W[1]-(kn?.05:.012)-.015*Math.sin(a),{w:kn?.021:.017,tail:go?.0:.22,buckleA:.1,ex:.007});P.push(bt.parts);
 if(kn||ot.sword&&!go)P.push(B.scabbard(add(bt.at(1.35),[.03,-.01,0]),rot(0,20,8),.78));if(so&&!ot.sword)P.push(B.scabbard(add(bt.at(-1.0,.02),[0,0,0]),rot(-40,6,-8),.26));
 // Kopf
 const hl=ot.helm;if(hl==='great'){P.push({mat:'mail',g:mesh(B.coif(S,{face:false,o:.010,cape:.05,y0:-.02}),LO,HI,.0045)},B.greatHelm(S,.0022))}
 else{P.push({mat:'skin',g:B.headMesh(S)});const mail=()=>P.push({mat:'mail',g:mesh(B.coif(S,{cape:.11,o:.016}),LO,HI,.0045)});
  if(hl==='bascinet'){mail();P.push(B.bascinet(S))}if(hl==='kettle'){so||kn?mail():P.push({mat:'hood',g:mesh(B.coif(S,{cape:.11,o:.014}),LO,HI,.0045)});P.push(B.kettleHat(S))}if(hl==='skull'){so?mail():P.push({mat:'hood',g:mesh(B.coif(S,{cape:.11,o:.014}),LO,HI,.0045)});P.push(B.skullCap(S))}if(hl==='coif')mail();
  if(hl==='hood'||hl==='veil')P.push({mat:'hood',g:mesh(B.coif(S,{cape:hl==='veil'?.06:.13,o:hl==='veil'?.020:.016}),LO,HI,.0045)});
  if(hl==='bare'||hl==='straw'){P.push({mat:'hair',g:mesh(L.cut(U(.02,ell([0,.034,-.016],[.086,.092,.102]),ell([0,-.03,-.05],[.074,.07,.06])),(x,y,z)=>Math.max(-(z-.045-.25*Math.max(0,y-.05)),y-.075),.01),[-.12,-.12,-.13],[.12,.14,.11],.0035,{xf:{p:S.head,R:S.Rh}})})}
  if(hl==='straw')P.push({mat:'straw',g:mesh((x,y,z)=>{const r=Math.hypot(x,z);const d=ell([0,.04,-.005],[.103,.105,.115])(x,y,z);const br=Math.max(Math.abs(y-.052+.10*Math.max(0,r-.1))-.0065,r-.215);return L.smin(Math.max(d,.045-y),br,.02)},[-.24,-.02,-.24],[.24,.17,.24],.0035,{xf:{p:S.head,R:S.Rh}})})}
 // Waffen und Geraet
 const hr=S.P.handR,hL=S.P.handL,ar=norm(hr.a),al=norm(hL.a);const along=(h,a,t)=>add(h.p,mul(a,t));
 if(ot.sword)P.push(B.sword(hr.p,basis(mul(ar,-1),hr.k),{B:.78}));
 if(ot.spear){const t=ot.spear;P.push(K.shaft(along(hr,ar,t),along(hr,ar,t+(ot.spearL||2.3)),.0175,.0145),K.spearHead(along(hr,ar,t+(ot.spearL||2.3)-.02),ar,[.4,.1,1],{l:.26,w:.030}))}
 if(ot.sheath){const c=add(bt.at(1.35),[.03,-.01,0]),Rs=rot(0,20,8);P.push(B.sword(add(c,mul(Rs[1],.062)),Rs,{B:.4}))}
 if(ot.staff)P.push(K.shaft(along(hr,ar,-1.28),along(hr,ar,.42),.017,.015));
 const axe=(c,a,t0,t1,k)=>{const R1=basis(a,k);P.push(K.shaft(add(c,mul(a,t0)),add(c,mul(a,t1)),.0165,.0145),{mat:'steel',g:mesh(axeHead(.15,.09),[-.05,-.15,-.06],[.05,.1,.2],.003,{xf:{p:add(c,mul(a,t1-.05)),R:R1}})})};
 if(ot.axe)axe(hr.p,ar,-.14,.52,hr.k);if(ot.axe2)axe(hr.p,ar,-.2,.62,[0,.7,.7]);
 if(ot.axe3)axe(hr.p,ar,-.30,.58,[0,.6,.8]);
 const spade=(p,a,g)=>{const k=norm(a),b=add(p,mul(k,-g));P.push(K.shaft(add(b,mul(k,.22)),add(p,mul(k,.22)),.016,.015),{mat:'wood',g:mesh((x,y,z)=>L.smax(Math.max(Math.abs(x)-.085,Math.abs(z)-.011),Math.max(-y+.05,y-.30),.02),[-.12,.0,-.03],[.12,.34,.03],.004,{xf:{p:b,R:basis(k,[0,0,1])}})},{mat:'steel',g:mesh((x,y,z)=>L.smax(Math.max(Math.abs(x)-.092+.12*Math.max(0,.05-y),Math.abs(z)-.015),Math.max(-y,y-.13),.004),[-.12,-.02,-.03],[.12,.16,.03],.004,{xf:{p:b,R:basis(k,[0,0,1])}})})};
 if(ot.spade)spade(hL.p,al,1.06);if(ot.spade2)spade(hr.p,ar,1.12);
 // Eimer aus Dauben, haengt am Buegel; T0 = Buegelmitte, U0 = Eimerachse nach oben
 const pail=(T0,U0,X0)=>{const Rb=basis(U0,norm(cross(X0,U0))),rr=y=>.118+.16*y;const f=(x,y,z)=>{const r=Math.hypot(x,z);return Math.max(Math.max(r-rr(y),-y,y-.25),-Math.max(r-rr(y)+.014,.02-y))};const o=add(T0,mul(norm(U0),-.40));const xf={p:o,R:Rb};P.push({mat:'wood',g:mesh(f,[-.19,-.02,-.19],[.19,.28,.19],.0045,{xf})});for(const y of[.045,.20])P.push({mat:'leatherD',g:mesh((x,yy,z)=>Math.max(Math.abs(yy-y)-.011,Math.abs(Math.hypot(x,z)-rr(yy)-.001)-.003),[-.19,y-.03,-.19],[.19,y+.03,.19],.003,{xf})});const q=(x,y)=>B.T(o,Rb,[x,y,0]);P.push({mat:'leatherD',g:L.tube([q(-.155,.22),q(-.13,.34),q(0,.40),q(.13,.34),q(.155,.22)],.006,{seg:6,n:24,up:Rb[2]})})};
 if(ot.bucket)pail(ot.bucket,Y,X);if(ot.tip)pail([0,1.42,.74],norm([0,.35,.94]),X);
 if(ot.cup)P.push({mat:'wood',g:mesh((x,y,z)=>{const r=Math.hypot(x,z);return Math.max(r-.045,-y,y-.10,-Math.max(r-.037,.012-y))},[-.06,-.02,-.06],[.06,.12,.06],.003,{xf:{p:add(hr.p,[0,-.02,.0]),R:[[1,0,0],[0,1,0],[0,0,1]]}})});
 if(ot.band==='head')P.push({mat:'linen',g:mesh(isect(L.off(ell([0,.034,-.016],[.088,.094,.104]),.004),(x,y,z)=>Math.abs(y-.045+.10*z+.05*x)-.021,.003),[-.12,-.05,-.14],[.12,.14,.12],.003,{xf:{p:S.head,R:S.Rh}})});
 if(ot.band==='leg'){const a=mix(S.knL,S.anL,.12),e=mix(S.knL,S.anL,.62),lg=B.leg(S,'L',.013),u=norm(sub(e,a)),l=L.len(sub(e,a));P.push({mat:'linen',g:mesh((x,y,z)=>{const t=(x-a[0])*u[0]+(y-a[1])*u[1]+(z-a[2])*u[2];return L.smax(lg(x,y,z)-.003*Math.abs(Math.sin(t*70+x*18)),Math.max(-t,t-l),.004)},LO,HI,.004)})}
 if(ot.band==='sling'){const w=S.wrL,e=S.elL,n=S.neck;P.push({mat:'linen',g:mesh(U(.02,rc(add(e,[0,-.015,0]),add(w,[0,-.02,0]),.066,.058)),LO,HI,.005)});for(const[p,z]of[[add(w,[-.02,.02,.0]),.10],[add(e,[-.02,.03,.02]),.10]])P.push({mat:'linen',g:L.tube([p,add(mix(p,n,.6),[0,.02,z]),add(n,[p===w?-.07:.08,.03,.02])],[.03,.006],{box:true,n:20,up:[1,0,0]})})}
 if(ot.bundle)P.push({mat:'sack',g:mesh((x,y,z)=>ell([.02,1.20,.33],[.20,.15,.14])(x,y,z)-.012*L.noise(x*14,y*14,z*14),[-.3,1,.1],[.35,1.42,.55],.006)});
 if(ot.shield){const Rs=rot(...ot.shield);P.push(B.shield({W:ot.sw||(kn?.54:.58),v0:.17,p:add(hL.p,mul(Rs[2],.075)),R:Rs}).parts)}
 if(ot.back){const Rs=mm(S.Rc,rot(180,0,16));P.push(B.shield({W:.52,v0:.15,p:B.T(W,S.Rc,[.02,.16,-.185]),R:Rs}).parts)}
 if(bow){const pts=[];for(let i=-6;i<=6;i++){const t=i/6,u=.80*Math.sin(t*1.4)/Math.sin(1.4);pts.push(bow.at(.80-.36*Math.pow(Math.abs(t),1.9),-.02+u))}P.push({mat:'wood',g:L.tube(pts,t=>.006+.012*Math.sqrt(Math.max(0,1-Math.pow(Math.abs(t*2-1),2.2))),{seg:9,n:50,up:bow.F0})});const s0=bow.at(0,0);for(const e of[pts[0],pts[12]])P.push({mat:'string',g:L.tube([e,s0],.003,{seg:5,n:2,up:bow.F0})});P.push(K.shaft(s0,bow.at(.9,.015),.0055,.0055))}
 if(ot.bowRest){const pts=[];for(let i=-6;i<=6;i++){const t=i/6;pts.push(add(add(hL.p,mul(al,t*.85)),mul(hL.k,-.16*t*t)))}P.push({mat:'wood',g:L.tube(pts,t=>.006+.012*Math.sqrt(Math.max(0,1-Math.pow(Math.abs(t*2-1),2.2))),{seg:9,n:50,up:hL.s})},{mat:'string',g:L.tube([pts[0],pts[12]],.003,{seg:5,n:2,up:hL.s})});if(name==='bowNock')P.push(K.shaft(add(hr.p,[-.05,0,0]),add(hL.p,[.12,.03,.12]),.0055,.0055))}
 if(ot.quiver){const q=add(bt.at(-1.25,.05),[0,-.02,0]),Rq=mm(rot(pose.pelvis.r[0]),rot(-20,-16,-10));P.push({mat:'leather',g:mesh(L.smax?(x,y,z)=>L.smax(rc([0,-.42,0],[0,.03,0],.034,.05)(x,y,z),y-.02,.004):0,[-.08,-.5,-.08],[.08,.08,.08],.004,{xf:{p:q,R:Rq}})});for(let i=0;i<7;i++){const w=i*2.4,r=.012*Math.sqrt(i),x=[Math.cos(w)*r,-.05,Math.sin(w)*r],y=[x[0]*1.8,.22+.02*Math.sin(i*5),x[2]*1.8];const e=B.T(q,Rq,y);P.push(K.shaft(B.T(q,Rq,x),e,.0055,.0055),{mat:'feather',g:L.tube([add(e,mul(Rq[1],-.12)),add(e,mul(Rq[1],-.01))],.011,{seg:5,n:2,up:[0,0,1]})})}}
 const xb=(o0,d,u)=>{const Rb=basis(d,u),q=(x,y,z)=>B.T(o0,Rb,[x,y,z]);P.push({mat:'wood',g:L.tube([q(0,-.5,0),q(0,.32,0)],[.024,.026],{box:true,n:3,up:Rb[2]})},{mat:'steel',g:L.tube([q(-.36,.16,.01),q(-.2,.27,.01),q(0,.31,.01),q(.2,.27,.01),q(.36,.16,.01)],t=>.007+.009*Math.sin(t*3.14),{seg:7,n:30,up:Rb[2]})},{mat:'steel',g:L.tube([q(-.05,.33,0),q(-.05,.44,0),q(.05,.44,0),q(.05,.33,0)],.007,{seg:6,n:16,up:Rb[2]})});for(const s of[-1,1])P.push({mat:'string',g:L.tube([q(s*.36,.16,.012),q(0,ot.xbowSpan?.02:-.02,.03)],.0035,{seg:5,n:2,up:Rb[2]})})};
 if(ot.xbow){const d=norm(sub(add(hL.p,[-.06,0,0]),hr.p));xb(add(hr.p,add(mul(d,.3),[0,.04,0])),d,[0,1,0])}if(ot.xbowSpan)xb([0,.47,.30],[0,-1,.12],[0,.1,-1]);
 if(ot.rock)P.push({mat:'stone',g:mesh((x,y,z)=>ell([0,2.06,.24],[.2,.14,.16])(x,y,z)-.03*L.noise(x*9,y*9,z*9),[-.3,1.8,-.1],[.3,2.4,.6],.006)});
 if(ot.sack)P.push({mat:'sack',g:mesh((x,y,z)=>U(.06,ell([-.10,1.50,-.20],[.20,.17,.24]),ell([-.12,1.42,-.40],[.17,.16,.16]))(x,y,z)-.012*L.noise(x*12,y*12,z*12),[-.5,1.1,-.8],[.3,1.9,.3],.006)});
 if(ot.basket)P.push({mat:'straw',g:mesh((x,y,z)=>{const r=Math.hypot(x,(z-.34)*1.25);const w=.19+.25*(y-1.05);return Math.max(r-w,1.0-y,y-1.16,-(Math.max(r-w+.025,1.04-y)))},[-.3,.95,.05],[.3,1.25,.65],.004)},{mat:'sack',g:mesh(ell([0,1.12,.34],[.17,.07,.13]),[-.2,1,.1],[.2,1.25,.6],.006)});
 if(ot.hoe){const e=along(hr,ar,-1.35);P.push(K.shaft(along(hr,ar,.25),e,.0165,.0165),{mat:'steel',g:L.tube([e,add(e,[-.02,-.10,-.16])],[.055,.006],{box:true,n:3,up:X})})}
 if(ot.scythe){const a=[-.42,1.36,.02],e=[.34,.10,1.05];P.push(K.shaft(a,e,.018,.016),K.shaft([-.20,1.02,.33],hr.p,.013,.013),{mat:'steel',g:L.tube([e,add(e,[-.35,-.02,.12]),add(e,[-.75,-.02,-.06])],t=>[.045*(1-t*.8),.005],{box:true,n:20,up:[0,1,0]})})}
 return P}
