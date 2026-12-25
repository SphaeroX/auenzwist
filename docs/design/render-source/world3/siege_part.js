function ladder(h){const k=.28;for(const s of[-.27,.27])b.add('oak',tube([V(s,-.25,-.07),V(s*.97,h*.5,h*.5*k),V(s*.93,h+.8,(h+.8)*k)],[.05,.045,.038],7,2),1.15);const n=Math.floor((h+.5)/.32);for(let i=1;i<=n;i++){const y=i*.32;b.add('oak',beam(V(-.33,y-.02,y*k),V(.33,y-.02+rnd(-.01,.01),y*k),.045),rnd(.95,1.25))}}
function siege(){world();const Y=(x,z)=>hf(x,z);const G2=(x,z)=>Math.atan2(15-x,-9-z);
 {const x=23.4,z=-9;b.push(at(x,Y(x,z)+.02,z,-PI/2));ram();b.pop()}
 // Leitern
 const lad=(px,pz,nx,nz,h,men,foot)=>{const l=(h-1.6)*.28+.1;const x=px+nx*l,z=pz+nz*l,y=Y(x,z);const a=Math.atan2(-nx,-nz);b.push(at(x,y,z,a));ladder(h-y);men.forEach(([p,k,o])=>PP.put(p,b.top.clone().multiply(at(rnd(-.03,.03),k*.32,k*.32*.28-.10,0,rnd(.96,1.02))),{house:'sturmhut',...o}));(foot||[]).forEach(([p,dx,dz,r,o])=>{const q=V(dx,0,dz).applyMatrix4(b.top);PP.put(p,at(q.x,Y(q.x,q.z),q.z,a+(r||0),rnd(.96,1.04)),{house:'sturmhut',...o})});b.pop()};
 {const c=[13,4],a=[0,22],dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz),nx=-dz/l,nz=dx/l;const P=(t)=>[a[0]+dx*t+nx*1.3,a[1]+dz*t+nz*1.3];
  let[p,q]=P(.74);lad(p,q,nx,nz,12.2,[['climbC',24],['climbA',17],['climbD',11],['climbB',3]],[['brace',.62,-.55,-.35],['roof',-1.1,-1.3,.2],['roofK',.2,-2.0,.05],['call',1.7,-1.5,-.4],['runBare',-.9,-3.6,.1]]);
  [p,q]=P(.45);lad(p,q,nx,nz,12.2,[['climbB',20],['climbA',12],['climbB',5,{house:'quendelstein'}]],[['brace',-.6,-.55,.3],['roof',1.0,-1.5,-.2],['runSword',.1,-2.9,0],['shieldSpear',-1.6,-2.2,.3]]);}
 lad(14.35,.6,1,0,12.4,[['climbC',21,{house:'quendelstein'}],['climbA',14],['climbB',8],['climbD',1]],[['brace',.62,-.55,-.3],['roofK',-1.0,-1.5,.2],['roof',.9,-2.1,-.1]]);
 reseed(77);
 const T=(p,x,z,o={},d=0)=>{fg(p,x,z,(o.a??G2(x,z))+d+rnd(-.12,.12),{house:'sturmhut',...o})};
 // Hinter der Ramme, Schilde ueber den Koepfen
 [['roof',28.3,-7.3],['roofK',29.0,-9.4],['roof',28.6,-11.3],['runSword',30.4,-8.1],['roof',30.9,-10.4,{house:'quendelstein'}],['runSpear',31.7,-6.6],['roofK',32.6,-9.2,{house:'quendelstein'}],['runAxe',33.0,-11.6],['call',26.4,-5.6,{a:-1.9}],['runBare',34.2,-7.9],['runSpear',35.6,-10.4]].forEach(q=>T(...q));
 [['crouchShield',21.2,-13.4],['kneelK',22.6,-14.9],['shieldSpear',23.9,-13.9],['xbowAim',24.6,-15.6]].forEach(q=>T(...q,-.3));
 // Zwischen Ramme und Leitern: lockere Schildreihe, Schuetzen
 [['crouchShield',20.2,-3.6],['kneelK',21.0,-2.2],['shieldSpear',22.1,-3.1],['crouchShield',22.4,-.9,{house:'quendelstein'}]].forEach(q=>T(...q,{},.15));
 // Sturmtrupp mit Leiter
 {const X0=[29.4,3.2],d=[-.93,-.37];const a=Math.atan2(d[0],d[1]);['carryB','carryA','carryB','carryA'].forEach((p,i)=>{const x=X0[0]-d[0]*(i*1.55-1.9),z=X0[1]-d[1]*(i*1.55-1.9);PP.put(p,at(x,Y(x,z),z,a+rnd(-.08,.08),rnd(.97,1.03)),{house:'sturmhut',plain:p==='carryB',seed:i+410})});
  const n=[-d[1],d[0]];const L0=t=>V(X0[0]-d[0]*t+.0,Y(X0[0],X0[1])+1.42,X0[1]-d[1]*t);const off=(v,s)=>V(v.x+n[0]*s,v.y,v.z+n[1]*s);const sd=.28;for(const s of[sd-.0,sd+.52])b.add('oak',beam(off(L0(-4.3),s),off(L0(5.2),s),.085),1.15);for(let t=-4;t<5;t+=.34)b.add('oak',beam(off(L0(t),sd-.05),off(L0(t),sd+.57),.045),rnd(.95,1.2))}
 // Vordergrund: Nachruecken
 [['runSpear',26.6,8.0],['runSword',28.4,9.3],['runAxe',25.2,10.4],['runBare',30.0,7.6],['runSpear',24.0,12.7],['runSword',27.4,11.8,{house:'quendelstein'}],['runAxe',30.9,10.6],['shieldSpear',22.0,11.0],['runSpear',32.6,8.9,{house:'quendelstein'}]].forEach(([p,x,z,o])=>T(p,x,z,{a:Math.atan2(16-x,5-z),...o}));
 // Bogenschuetzen, Armbruster, Setztartschen
 const pav=(x,z,d,k)=>{b.push(at(x,Y(x,z)-.05,z,d));b.push(xf(0,.82,0,-.16,0,rnd(-.04,.04)));b.add('sh_'+(k||'sturmhut'),grid(8,10,(u,v)=>{const q=(u-.5)*1.05;return[q,.85-v*1.7,.12-Math.abs(q)**2*.3,u,1-v]}));b.add('plank',grid(8,10,(u,v)=>{const q=(u-.5)*1.05;return[q,.85-v*1.7,.09-Math.abs(q)**2*.3,u,1-v]}));for(let i=0;i<3;i++){const q=V(rnd(-.35,.35),rnd(-.4,.6),.1);b.add('oak',beam(q,q.clone().add(V(rnd(-.1,.1),rnd(.12,.3),.6)),.016),1.4)}b.pop();b.add('oak',beam(V(0,1.4,-.1),V(0,0,-.9),.06));b.pop()};
 [['bowHigh',33.6,.3],['bowNock',34.6,1.7,{},.6],['bowHigh',33.9,3.3],['bowReach',35.7,3.0,{},.4],['bowHigh',35.2,5.0],['bowFlat',33.2,-1.6],['bowNock',35.4,-1.0,{},-.4]].forEach(([p,x,z,o,d])=>T(p,x,z,{plain:rnd()<.7,...o},d||0));
 [[31.9,-.7],[32.1,2.6],[32.9,5.9,'quendelstein']].forEach(([x,z,k],i)=>pav(x,z,G2(x,z)+rnd(-.12,.12),k));T('xbowSpan',33.5,6.6,{},.5);T('xbowAim',34.3,7.6);T('kneelK',33.0,1.6);
 // Anfuehrer, Banner
 const bn=(x,z,h,H,w,fh,s,a=-1.7)=>{T('standard',x,z,{house:h,a});const q=V(-.17,0,.28).applyMatrix4(at(x,0,z,a));b.push(at(q.x,Y(x,z)+.05,q.z));A.flagpole(b,h,H,w,fh,s);b.pop()};
 bn(37.4,9.4,'sturmhut',5.2,1.7,1.6,1);bn(38.8,-6.8,'quendelstein',4.9,1.5,1.45,2);bn(29.8,-13.6,'sturmhut',4.8,1.5,1.45,3);
 const hs=(p,x,z,a,h,c)=>PP.put(p,at(x,Y(x,z),z,a,rnd(.98,1.05)),{house:h,horse:c,seed:Math.round(x*7)});
 hs('horse1',35.4,12.2,-1.95,'sturmhut',[.55,.5,.45]);hs('horse0',38.6,13.0,-1.5,'quendelstein',[1.9,1.7,1.5]);hs('horse0',40.2,-1.8,-1.75,'sturmhut',[1.1,1,.9]);hs('horse1',42.4,-6.2,-1.6,'quendelstein',[.4,.38,.36]);hs('horse0',44.6,-10.2,-1.5,'sturmhut',[1.5,1.4,1.3]);
 [['pointK',32.7,13.3,{a:-2.3}],['talk',31.4,14.2,{a:.9,house:'quendelstein'}],['standK',30.6,13.0,{a:-1.2}],['leanSpear',36.9,6.6,{a:-1.4}],['standSpear',39.4,4.2,{a:-1.9}],['leanSpear',40.6,5.0,{a:-2.6}],['sack',40.4,.9,{a:-1.2,plain:1}],['standSpear',36.6,-12.4],['leanSpear',38.0,-13.4],['shieldSpear',35.0,-14.6],['runSpear',37.6,-9.7],['standK',34.0,-13.2]].forEach(([p,x,z,o])=>T(p,x,z,o));
 // Verteidiger
 const D=defenders([[1,8],[2,6],[4,3]]).concat([[13,2.2,11.2,PI/2],[13,-.6,11.2,PI/2],[13,-17.5,11.2,PI/2],[13,-19.5,11.2,PI/2]]);D.forEach((q,i)=>{const p=['xbowAim','hewDown','stone','standSpear','xbowAim','shieldSpear','stone','bowHigh'][(i*5+Math.floor(i/3))%8];PP.put(p,at(q[0]+Math.sin(q[3])*.45+rnd(-.3,.3),q[2],q[1]+Math.cos(q[3])*.45+rnd(-.3,.3),q[3]+rnd(-.35,.35),rnd(.96,1.04)),{house:'binsenfurt',seed:i+200,plain:p==='bowHigh'})});
 const gy=L.plate(12,-9);for(const[x,z,p]of[[15.7,-2.4,'standSpear'],[15.6,-4.4,'xbowAim'],[15.7,-13.6,'bowHigh'],[15.6,-15.4,'standSpear'],[15.5,-7.6,'stone'],[15.5,-10,'xbowAim']])PP.put(p,at(x,gy+(Math.abs(z+9)<3?10.7:12.55),z,PI/2+rnd(-.3,.3)),{house:'binsenfurt',seed:Math.round(z*3)+300});
 // Pfeile
 reseed(5);const arrow=(p,d,l=.8)=>{d.normalize();const e=p.clone().addScaledVector(d,l);b.add('oak',beam(p,e,.018),1.4);for(const r of[0,PI/2])b.add('cloth',beam(p,p.clone().addScaledVector(d,.13),r?.04:.006,r?.006:.04),'#9c9484')};for(let i=0;i<11;i++){const t=rnd(.2,.8);const x=34-19*t,z=4-6*t+rnd(-4,4),y=3.5+13*t-6*t*t+rnd(-1,1.5);arrow(V(x,y,z),V(-1,.55-.6*t,-.3))}for(let i=0;i<60;i++){const x=rnd(18,37),z=rnd(-15,15);arrow(V(x-.2-rnd(.2),Y(x,z)+.55,z+rnd(-.15,.15)),V(.35,-1,.15),.62)}
 for(let i=0;i<34;i++){const x=rnd(17,25),z=rnd(-17,9);if(L.ring(x,z)<1.5)continue;b.add('ashlar',box(rnd(.15,.5),rnd(.12,.32),rnd(.15,.42)).applyMatrix4(xf(x,Y(x,z)+.06,z,rnd(3),rnd(3),0)),rnd(.7,1))}
 // Liegengebliebenes: Schilde, zerbrochene Leiter, Reisigbuendel
 for(const[x,z,r,h]of[[24.6,5.2,.4,'sturmhut'],[27.8,-3.6,2,'quendelstein'],[31.2,5.0,4,'sturmhut']]){b.push(at(x,Y(x,z)+.09,z,r));b.push(xf(0,0,0,-1.42,0,0));b.add('sh_'+h,A.shieldGeo(.56,.72));b.pop();b.pop()}
 b.push(at(19.6,Y(19.6,4.2)+.1,4.2,.7));for(const s of[-.27,.27])b.add('oak',beam(V(-1.9,.0,s),V(1.6,.12,s),.09));for(let x=-1.7;x<1.5;x+=.34)if(rnd()<.8)b.add('oak',beam(V(x,.06,-.33),V(x+rnd(-.1,.1),.06,.33),.045));b.pop();
 for(const[x,z]of[[37.4,2.2],[38.1,2.7],[37.6,3.2]])A.barrel(b,x,Y(x,z)-.03,z,.85);b.push(at(42.5,Y(42.5,1.5),1.5,1.9));A.cart(b,false);b.pop()}
