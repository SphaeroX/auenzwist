// ---------- Handybilder: calm, build, selected ----------
const BAG=b,MARKS=[],HM=1.12;const SCR=Q.get('scr')==='1',BAD=Q.get('bad')==='1'||SCR;const MP=BAD?{x:22.5,z:13,a:.546,s:1}:{x:32.0,z:25.4,a:.546,s:1},SP={x:14.2,z:28.2,a:.42,s:.9};
const loc=(p,x,z)=>{const c=Math.cos(p.a),s=Math.sin(p.a),dx=x-p.x,dz=z-p.z,k=p.s||1;return[(dx*c-dz*s)/k,(dx*s+dz*c)/k]};
const glo=(p,u,v)=>{const c=Math.cos(p.a),s=Math.sin(p.a),k=p.s||1;return[p.x+(u*c+v*s)*k,p.z+(-u*s+v*c)*k]};
const FOOT={x0:-6.1,x1:6.1,z0:-4.7,z1:8.0},RINGC={u:0,v:1.4,r:8.7};
const DESK=Q.get('d')==='1';const PHX={barge:DESK?[-17,52]:[-30,52],P:null,wagon:null,
 bare(x,z,m=0){const[u,v]=loc(MP,x,z);const e=(fbm(x*.9,z*.9,0,3,5)-.5);
  const[p,q]=loc(SP,x,z);if((p/7.6)**2+((q+.2)/6.0)**2<1+e*.7+m*.2)return true;if(MODE==='calm')return false;
  if(Math.abs(u)<6.2+m&&v>1&&v<11)return true;
  if(MODE==='build'){const d=Math.max(FOOT.x0-u,u-FOOT.x1,FOOT.z0-v,v-FOOT.z1);return d<.45+m}
  const d=Math.hypot(u-RINGC.u,v-RINGC.v)-RINGC.r;return Math.abs(d)<.5+m||(Math.abs(u)<6.6&&v>-6&&v<8&&e>-.12)},
 drop(x,z){if(DAWN&&x>37&&x<39&&z>13&&z<16)return true;if(x>42&&x<45&&z>17)return true;const[u,v]=loc(MP,x,z);if(Math.hypot(u,v-1.4)<10.2)return true;const[p,q]=loc(SP,x,z);return Math.hypot(p,q)<8},
 wet(x,z){return Math.hypot(x-44.2,z-20.9)<3.4||MODE!=='calm'&&!BAD&&Math.abs(loc(MP,x,z)[0])<6.4&&loc(MP,x,z)[1]<9},
 extra(){site();shore();if(MODE==='build')preview();if(MODE==='selected')chosen()}};
// Flaches Band auf dem Boden, folgt Gelaende und Wasserspiegel. v laeuft quer ueber die Breite
const markY=(x,z)=>Math.max(hf(x,z),.05)+.07;
function band(pts,w,col,alpha,{closed=true,edge=null,ew=.2,ord=6}={}){const P=[],U=[],id=[],n=pts.length;let l=0;const K=6;for(let i=0;i<=(closed?n:n-1);i++){const a=pts[(i-1+n)%n],c=pts[i%n],d=pts[(i+1)%n];const p0=closed||i>0?a:c,p1=closed||i<n-1?d:c;let tx=p1[0]-p0[0],tz=p1[1]-p0[1];const L=Math.hypot(tx,tz)||1;tx/=L;tz/=L;if(i)l+=Math.hypot(c[0]-a[0],c[1]-a[1]);for(let k=0;k<=K;k++){const o=(k/K-.5)*w,x=c[0]-tz*o,z=c[1]+tx*o;P.push(x,markY(x,z),z);U.push(l,k/K)}}
 for(let i=0;i<(closed?n:n-1);i++)for(let k=0;k<K;k++){const a=i*(K+1)+k,q=a+K+1;id.push(a,q,a+1,a+1,q,q+1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(id);g.computeVertexNormals();
 const c=new THREE.Color(col),e=new THREE.Color(edge||col);flat(g,`{float v=abs(vWU.y-.5)*2.;float n=f3(vWP*vec3(5.,1.,5.));float ink=mix(1.,.74+.5*n,.9);vec3 a=vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)}),d=vec3(${e.r.toFixed(4)},${e.g.toFixed(4)},${e.b.toFixed(4)});diffuseColor.rgb=mix(a,d,smoothstep(${(1-ew-.07).toFixed(2)},${(1-ew+.05).toFixed(2)},v+(n-.5)*.1))*ink;diffuseColor.a=${alpha.toFixed(2)}*smoothstep(1.,.88,v+(n-.5)*.16);}`,ord)}
function flat(g,body,ord=5){const m=patch(new THREE.MeshStandardMaterial({roughness:1,envMapIntensity:0,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),body,'\nvWU=uv;','\nvarying vec2 vWU;\n');m.userData.flat=1;const me=new THREE.Mesh(g,m);me.receiveShadow=true;me.renderOrder=ord;me.frustumCulled=false;MARKS.push(me);S.add(me);return me}
const sheet=(p,x0,x1,z0,z1,nu=60,nv=60)=>{const g=grid(nu,nv,(u,v)=>{const[x,z]=glo(p,x0+(x1-x0)*u,z0+(z1-z0)*v);return[x,markY(x,z)-.03,z,u,v]});return g};
const rectP=(p,x0,x1,z0,z1,st=.35)=>{const o=[];const e=(a,b,c,d)=>{const n=Math.ceil(Math.hypot(c-a,d-b)/st);for(let i=0;i<n;i++)o.push(glo(p,a+(c-a)*i/n,b+(d-b)*i/n))};e(x0,z0,x1,z0);e(x1,z0,x1,z1);e(x1,z1,x0,z1);e(x0,z1,x0,z0);return o};
function dirt(p,rx,rz,ox=0,oz=0){flat(sheet({...p,s:1},ox-rx,ox+rx,oz-rz,oz+rz),`{vec2 q=(vWU-.5)*2.;float n=f3(vWP*.8),k=f3(vWP*6.);diffuseColor.rgb=mix(vec3(.26,.19,.115),vec3(.36,.28,.18),n)*(.6+.7*k);diffuseColor.a=.93*smoothstep(1.,.62,length(q)+(n-.5)*.75);}`,1)}
// ---- Bauvorschau: gezeichneter Bau, halb durchscheinend ----
function preview(){const y=BAD?hf(MP.x,MP.z)+.05:1.15;if(BAD){flat(sheet(MP,FOOT.x0,FOOT.x1,FOOT.z0,FOOT.z1),`{vec2 m=(vWU-.5)*vec2(${(FOOT.x1-FOOT.x0).toFixed(2)},${(FOOT.z1-FOOT.z0).toFixed(2)});float q=fract((m.x+m.y)/1.15+(f3(vWP*3.)-.5)*.10);float h=smoothstep(.30,.34,q)*smoothstep(.70,.66,q);diffuseColor.rgb=mix(vec3(.30,.10,.07),vec3(.125,.020,.014),h);diffuseColor.a=mix(.22,.92,h);}`,5);band(rectP(MP,FOOT.x0,FOOT.x1,FOOT.z0,FOOT.z1),.56,'#5a1712',.98)}
 else{flat(sheet(MP,FOOT.x0,FOOT.x1,FOOT.z0,FOOT.z1),`{float n=f3(vWP*2.);diffuseColor.rgb=vec3(.05,.10,.17);diffuseColor.a=.24+.12*n;}`,5);band(rectP(MP,FOOT.x0,FOOT.x1,FOOT.z0,FOOT.z1),.46,'#2a3a4a',.96);}
 const g=new Bag();g.push(at(MP.x,y,MP.z,MP.a,MP.s));reseed(12);mill(g,false);g.pop();
 const COL=BAD?{plaster:[.88,.72,.58,0],rubble:[.60,.45,.36,1],ashlar:[.72,.56,.45,0],shingle:[.50,.27,.22,2],oak:[.20,.07,.045,0],plank:[.38,.20,.13,0],dark:[.06,.04,.04,0],iron:[.1,.1,.1,0],line:[.11,.018,.014,3]}:{plaster:[.88,.78,.60,0],rubble:[.56,.50,.39,1],ashlar:[.70,.63,.49,0],shingle:[.27,.34,.40,2],oak:[.165,.10,.055,0],plank:[.36,.24,.14,0],dark:[.05,.05,.06,0],iron:[.1,.1,.1,0],line:[.030,.050,.085,3]};
 const mk=(c,pre)=>new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:true,colorWrite:!pre,polygonOffset:!pre,polygonOffsetFactor:-1,polygonOffsetUnits:-1,uniforms:{c:{value:V(c[0],c[1],c[2])},k:{value:c[3]},sun:{value:sunDir}},vertexShader:`attribute vec3 color;varying vec3 n,w,t;varying vec2 u;void main(){n=normal;u=uv;t=color;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 n,w,t;varying vec2 u;uniform vec3 c,sun;uniform float k;${NOI}
  float ln(float x,float w_){float f=fract(x);return 1.-smoothstep(0.,w_,min(f,1.-f));}
  void main(){vec3 N=normalize(n);if(dot(N,cameraPosition-w)<0.)N=-N;float d=max(dot(N,sun),0.);float l=.50+.62*d;vec3 a=c;float ink=0.;float wob=(n3(w*1.7)-.5)*.22;
   if(k>.5&&k<1.5){float r=(u.y+wob*.35)/.42;float o=mod(floor(r),2.)*.5;ink=max(ln(r,.075),ln((u.x+wob*.3)/.95+o+.21*floor(r),.035))*.42;}
   if(k>1.5&&k<2.5){float r=(u.y+wob*.2)/.40;float o=mod(floor(r),2.)*.5;ink=max(ln(r,.10)*.62,ln((u.x+wob*.2)/.52+o,.05)*.34);}
   if(k<2.5){float sh=1.-smoothstep(.05,.42,d);ink=max(ink,sh*.34*ln((w.x+w.y*1.15+w.z*.6+wob*.3)/.34,.17));}
   a*=(.86+.28*f3(w*.7));vec3 r=mix(a*l,vec3(.030,.050,.085),ink);float al=k>2.5?.9:.68;${BAD?`if(k<2.5){float q=fract((gl_FragCoord.x+gl_FragCoord.y)/${(H*SS/26).toFixed(1)});float hh=smoothstep(.37,.42,q)*smoothstep(.61,.56,q);r=mix(r,vec3(.175,.026,.018),hh*.9);al=mix(al,.95,hh);}`:''}gl_FragColor=vec4(r*1.12,al);}`});
 // feine Tintenlinien an Baukanten
 const ed=new Bag();for(const m of['shingle','rubble','plaster']){const e=g.m.get(m);if(!e)continue;const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(e.p,3));const s=new THREE.EdgesGeometry(q,38).attributes.position;for(let i=0;i<s.count;i+=2){const a=V(0,0,0).fromBufferAttribute(s,i),c=V(0,0,0).fromBufferAttribute(s,i+1);if(a.distanceTo(c)>.25)ed.add('line',beam(a,c,.05))}}
 g.m.set('line',ed.m.get('line'));for(const pre of[1,0]){const mats={};for(const k of g.m.keys())mats[k]=mk(COL[k]||COL.oak,pre);const o=g.build(mats);o.traverse(m=>{m.castShadow=m.receiveShadow=false;m.renderOrder=pre?10:11;});MARKS.push(o);S.add(o)}}
// ---- Gewaehlte Muehle ----
function chosen(){dirt(MP,7.2,5.6,1.6,-3.6);reseed(12);b.push(at(MP.x,SCR?hf(MP.x,MP.z)-.05:1.15,MP.z,MP.a,MP.s));if(SCR)A.house(b,{L:8.6,W:6.4,h1:2.9,h2:2.5,stone:true,roof:'shingle',rise:4.6,jet:.3,chim:true});else{mill(b,false);for(let i=0;i<5;i++)A.sack(b,5.5+i%2*.5,.0,-2.2+Math.floor(i/2)*.55);A.barrel(b,5.6,0,.3,.95)}b.pop();
 const r=[];for(let i=0;i<150;i++){const a=i/150*2*PI;r.push(glo(MP,RINGC.u+Math.cos(a)*(SCR?6.6:RINGC.r),SCR?.3+Math.sin(a)*5.6:RINGC.v+Math.sin(a)*RINGC.r))}band(r,.38,'#dccba3',.97,{edge:'#2a211b',ew:.2});
 const P=PHX.P;if(SCR){const m=glo(MP,1.2,5.6),q=glo(MP,2.6,5.9);P('talk',m[0],m[1],1.7,{plain:1,coat:'#3f4a57'});P('talk',q[0],q[1],-1.6,{coat:'#6a5238'});return}
 const m=glo(MP,7.4,-1.2);P('talk',m[0],m[1],1.5,{plain:1,coat:'#8a7a58',hood:'#b9ad92'});const q=glo(MP,7.2,1.4);P('sack',q[0],q[1],-2.5,{coat:'#6a5238'})}
// ---- Baustelle: Speicherhaus im Rohbau ----
function site(){dirt(SP,8.4,6.8,0,-.2);const y=1.34;b.push(at(SP.x,y,SP.z,SP.a,SP.s));reseed(31);const L=7.6,W=5.6,c=.34;
 const seg=(ax,az,bx,bz,hf_)=>{const l=Math.hypot(bx-ax,bz-az),dx=(bx-ax)/l,dz=(bz-az)/l,ry=Math.atan2(-dz,dx);for(let k=0;k<9;k++){let s=k%2?-.35:0;while(s<l){const w=Math.min(rnd(.6,.95),l-Math.max(0,s));const s0=Math.max(0,s),m=s0+w/2;if((k+.5)*c<hf_(m/l)&&w>.15){b.push(at(ax+dx*m,k*c-.1,az+dz*m,ry));b.add('ashlar',block(w-.03,c-.025,.55+rnd(-.03,.03)),rnd(.78,1.04));b.pop()}s=s0+w}}};
 seg(-L/2,-W/2,L/2,-W/2,t=>2.5-.9*t);seg(-L/2,-W/2,-L/2,W/2,t=>2.5);seg(-L/2,W/2,-1.0,W/2,t=>2.5-.8*t);seg(.4,W/2,L/2,W/2,t=>1.1-.5*t);seg(L/2,-W/2,L/2,W/2,t=>1.6-1.1*t);
 const T=1.5;for(const z of[-W/2,W/2])for(const x of z<0?[-3.6,-1.2,1.2]:[-3.6,-1.2]){b.add('oak',beam(V(x,2.1,z),V(x,4.7,z),.24),T);b.add('oak',beam(V(x,3.7,z),V(x+.8,4.6,z),.14),T)}
 b.add('oak',beam(V(-4,4.75,-W/2),V(1.5,4.75,-W/2),.24),T);b.add('oak',beam(V(-4,4.75,W/2),V(-.9,4.75,W/2),.24),T);b.add('oak',beam(V(-4,2.5,-W/2),V(1.5,2.4,-W/2),.22),T);
 for(const x of[-3.6,-2.4,-1.2]){b.add('oak',beam(V(x,4.85,-W/2-.3),V(x,4.85,W/2+.3),.2),T);for(const s of[-1,1])b.add('oak',beam(V(x,4.9,s*(W/2+.2)),V(x,8.0,0),.17),T);b.add('oak',beam(V(x,6.5,-1.45),V(x,6.5,1.45),.13),T)}
 // Geruest vorn und links: Stangen, Riegel, Laufbohlen
 const z0=W/2+.5,z1=W/2+1.7,pl=(x0,x1,z,y_)=>{for(let i=0;i<4;i++)b.add('plank',box(x1-x0,.06,.27,(x0+x1)/2+rnd(-.1,.1),y_,z-.42+i*.29),rnd(1.05,1.35))};
 for(const x of[-4.6,-2.7,-.8])for(const z of[z0,z1])b.add('oak',cyl(.075,.06,z===z1?5.9:5.3,x,-.1,z,7),1.35);for(const y_ of[1.15,3.7]){for(const z of[z0,z1])b.add('oak',beam(V(-4.9,y_-.1,z),V(-.5,y_-.1,z),.09),1.3);for(const x of[-4.6,-2.7,-.8])b.add('oak',beam(V(x,y_-.03,z0-.5),V(x,y_-.03,z1+.2),.08),1.3);pl(-4.9,-.5,(z0+z1)/2,y_+.05)}b.add('oak',beam(V(-4.9,4.8,z1),V(-.5,4.8,z1),.07),1.3);b.add('oak',beam(V(-4.6,.1,z1),V(-2.7,3.6,z1),.07),1.3);
 for(const s of[-.22,.22])b.add('oak',beam(V(.1+s,0,z1+.5),V(-.75+s,4.35,z0+.8),.07),1.4);for(let i=1;i<12;i++){const t=i/12;b.add('oak',beam(V(.1-.85*t-.24,4.35*t,z1+.5-.9*t),V(.1-.85*t+.24,4.35*t,z1+.5-.9*t),.045),1.4)}
 // Dreibein mit Flaschenzug
 {const X=2.4,Z=.2,t=V(X,5.6,Z);for(const[p,q]of[[-1.5,-1.3],[1.7,-1.0],[.1,1.9]])b.add('oak',beam(V(X+p,0,Z+q),t.clone().add(V(-p*.05,.3,-q*.05)),.15),1.35);b.add('rope',tube([V(X,5.5,Z),V(X,4,Z),V(X,2.75,Z)],[.03,.03,.03],6,2));b.add('oak',ball(.16,.2,.1,X,5.2,Z,10));b.add('ashlar',block(.95,.5,.6,X,2.0,Z),1.05);for(const s of[-.3,.3])b.add('rope',beam(V(X,2.8,Z),V(X+s,2.45,Z),.03));b.add('rope',beam(V(X,5.2,Z),V(X+1.6,.4,Z-.9),.025))}
 // Lager: Quader, Bruchstein, Balken
 for(let k=0;k<3;k++)for(let i=0;i<4-k;i++)for(let j=0;j<2;j++)b.add('ashlar',block(.85,.4,.55,4.9+i*.9+k*.45-.2+rnd(-.04,.04),k*.42-.05,2.7+j*.62+rnd(-.04,.04)),rnd(.88,1.1));
 for(let i=0;i<34;i++){const g=L_rock(i),k=rnd(.16,.34),a=rnd(6.28),q=Math.sqrt(rnd())*1.25;g.scale(k*1.2,k,k);g.rotateY(rnd(6));b.add('rock',g.translate(5.8+Math.cos(a)*q,.05+Math.max(0,.5-q*.4),-1.5+Math.sin(a)*q),rnd(.95,1.2))}
 for(let k=0;k<3;k++)for(let i=0;i<5-k;i++)b.add('oak',box(4.6+rnd(-.3,.3),.27,.27,1.3,.12+k*.29,5.6+i*.33+k*.16),rnd(1.5,1.95));
 for(const x of[-5.6,-4.0]){b.add('oak',beam(V(x,0,5.5),V(x,.85,6.2),.11),1.2);b.add('oak',beam(V(x,0,6.2),V(x,.85,5.5),.11),1.2)}b.add('oak',beam(V(-6.5,.85,5.85),V(-3.0,.85,5.85),.27),1.9);
 for(let i=0;i<30;i++){b.push(xf(-4.8+rnd(-1.7,1.7),.05,6.0+rnd(-.9,.9),0,rnd(3),0));b.add('cut',box(rnd(.12,.3),.03,.08),rnd(.9,1.15));b.pop()}
 b.add('plank',block(1.5,.3,1.0,4.4,0,.6));b.add('plaster',box(1.35,.05,.85,4.4,.29,.6),.9);A.barrel(b,5.5,0,.6,.9);
 const F_=(p,x,z,y_,a,o)=>PP.put(p,b.top.clone().multiply(at(x,y_,z,a,HM/SP.s*rnd(.97,1.03))),{house:'binsenfurt',plain:1,seed:Math.round(x*17+z*5+90),...o});
 F_('chop',-4.6,7.0,0,PI,{coat:'#8a7550'});F_('hoe',4.2,1.7,0,PI,{coat:'#74603f'});F_('basket',5.2,7.2,0,2.7,{coat:'#6a5238',hood:'#8a7a58'});F_('lead',-3.7,(z0+z1)/2,3.79,PI+.3,{coat:'#5b5a42',hood:'#6e5b3c'});F_('lead',4.4,-1.0,0,-1.9,{coat:'#4d5558',hood:'#57483c'});F_('sack',3.2,4.5,0,-2.0,{coat:'#74603f'});F_('talk',-.6,6.9,0,-1.9,{plain:0,house:'binsenfurt'});b.pop()}
const L_rock=i=>L.rockGeo(1+i%4);
// ---- Ruhe: Heuernte am freien Ufer, Steg ----
function shore(){const P=PHX.P;if(!BAD){for(const[x,z,k]of[[24.4,18.6,.95],[24.6,13.9,.85]])hay(x,hf(x,z)-.05,z,1.5*k,2.3*k,1.5*k,x);
 b.push(at(22.6,hf(22.6,20.6)+.02,20.8,1.9,HM));A.cart(b,false);hay(0,.8,0,.78,1.0,1.4,4);b.pop();
 P('hoe',22.4,17.2,.6,{coat:'#74603f'});P('womanStand',25.4,21.4,-1.2,{coat:'#7c5a48',hood:'#a39878'});}
 laundry();
 // Steg mit Kahn
 const t=L.nearT(23.5,37),q=L.rAt(t);let nx=q.tz,nz=-q.tx;if(nz>0){nx=-nx;nz=-nz}const a=Math.atan2(-nx,-nz),bx=q.x+nx*8.4,bz=q.z+nz*8.4;b.push(at(bx,0,bz,a));reseed(9);for(let i=0;i<17;i++)b.add('plank',box(1.7+rnd(-.08,.08),.08,.29,0,.98,-1.4+i*.33),rnd(.95,1.25));for(const z of[.2,2.1,3.9])for(const s of[-.75,.75])b.add('oak',cyl(.11,.09,3,s,-1.6,z,8),1.05);b.push(at(2.0,-.10,2.6,PI/2+.08));A.boat(b,5,1.6,.7);A.boatFloor(b,5,1.6,.7,.24);A.sack(b,-.75,.25,.05,1);A.sack(b,-.2,.25,-.1,0);A.barrel(b,.85,.25,0,.7);b.pop();A.barrel(b,-.4,1.02,-.6,.85);A.crate(b,.35,1.02,-.7,.6);PP.put('sack',b.top.clone().multiply(at(0,1.02,2.3,PI,HM)),{plain:1,coat:'#55606a',seed:3});b.pop()}
// Zwei Waescherinnen: eine kniet am Wasser und reibt Leinen, eine steht und wringt aus
function laundry(){const P=PHX.P;P('washK',43.7,22.15,1.0,{coat:'#6e4334',hood:'#aca28b',linen:'#b0a78f'});P('wringS',45.75,20.15,-.15,{coat:'#47545a',hood:'#aca28b',linen:'#b0a78f'});
 if(DAWN)return;const x=42.6,z=21.0;b.push(at(x,hf(x,z)-.03,z,.4,HM));b.add('strawm',grid(24,8,(u,v)=>{const a=u*2*PI,r=.30+.10*v+.012*Math.sin(v*40);return[Math.cos(a)*r*1.2,v*.34,Math.sin(a)*r,u*6,v*2]}),.95);b.add('cloth',ball(.40,.17,.33,0,.34,0,16),'#a89f88');b.add('cloth',ball(.18,.13,.16,.16,.44,.05,12),'#b0a78f');b.pop()}
// Heuhaufen aus einzelnen Halmlagen, oben gewoelbt, am Fuss ausgefranst
function hay(x,y,z,rx,h,rz,sd){b.push(at(x,y,z));const f=(a,v)=>{const w=1+.09*Math.sin(a*3+sd)+.06*Math.sin(a*7+sd*2+v*4);const k=Math.pow(Math.max(0,1-Math.pow(v,1.9)),.62)*w*(1+.10*Math.sin(v*9+sd));return V(Math.cos(a)*rx*k,h*v+.03*Math.sin(a*5+v*8),Math.sin(a)*rz*k)};
 b.add('straw',grid(40,16,(u,v)=>{const p=f(u*2*PI,v);return[p.x*.97,p.y,p.z*.97,u*8,v*3]}),[.17,.125,.055]);const S0=[];const n=Math.round(9000*rx*h/3.4);for(let i=0;i<n;i++){const a=rnd(2*PI),v=1-Math.pow(rnd(),.8)*.999,p=f(a,v),q=f(a,Math.max(0,v-.06)),t=f(a+.03,v);const d=q.sub(p).normalize(),s=t.sub(p).normalize(),nn=new THREE.Vector3().crossVectors(s,d).normalize();if(nn.dot(V(p.x,.4,p.z))<0)nn.negate();d.addScaledVector(s,rnd(-.7,.7)).addScaledVector(nn,rnd(-.02,.22)).normalize();const m=.62+.62*rnd();S0.push([p.addScaledVector(nn,rnd(.0,.05)),d,s,nn.addScaledVector(s,rnd(-.4,.4)).normalize(),rnd(.02,.045),rnd(.12,.34),[.27*m,.205*m,.088*m]])}B.strands(b,S0);b.pop()}
