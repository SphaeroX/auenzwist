t=open('poses.orig.mjs',encoding='utf8').read()
def rep(a,b):
    global t
    assert t.count(a)==1,(t.count(a),a[:80]);t=t.replace(a,b)
rep(" // Mauer\n hewDown",""" // Frieden: Schwert in der Scheide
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
 hewDown""")
rep(" if(ot.staff)"," if(ot.sheath){const c=add(bt.at(1.35),[.03,-.01,0]),Rs=rot(0,20,8);P.push(B.sword(add(c,mul(Rs[1],.062)),Rs,{B:.4}))}\n if(ot.staff)")
rep("K.shaft(along(hr,ar,t),along(hr,ar,t+2.3),.0175,.0145),K.spearHead(along(hr,ar,t+2.28)","K.shaft(along(hr,ar,t),along(hr,ar,t+(ot.spearL||2.3)),.0175,.0145),K.spearHead(along(hr,ar,t+(ot.spearL||2.3)-.02)")
rep(" if(ot.shield){const Rs",""" if(ot.axe3)axe(hr.p,ar,-.30,.58,[0,.6,.8]);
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
 if(ot.shield){const Rs""")
rep("const{add,sub,","const{len,add,sub,")
open('poses.mjs','w',encoding='utf8').write(t)
p=open('../people.orig.js',encoding='utf8').read()
a="case'stone':mat='rock'";assert p.count(a)==1
p=p.replace(a,"case'linen':mat='cloth';c=new THREE.Color('#cfc6ae').multiplyScalar(.9+.15*hsh(s,3));break;"+a)
open('../people.js','w',encoding='utf8').write(p)
