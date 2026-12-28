// ---- Task_13: Mauern. ?war=wall&wall=<Szene>, nur mit scene=troops. Ein Mauerstück ist ein Feld von 4 m ----
// Rahmen WF: u läuft im Bild nach rechts, v zeigt nach außen (zur Kamera vor der Mauer). Feld i reicht von 4i-2 bis 4i+2
const WAL=Q.get('wall'),WF={x:41,z:-66,a:PI},WH=5,WT=2.1;let BG=b,WY=null;
const loc=(p,x,z)=>{const c=Math.cos(p.a),s=Math.sin(p.a),dx=x-p.x,dz=z-p.z;return[dx*c-dz*s,dx*s+dz*c]};
const glo=(p,u,v)=>{const c=Math.cos(p.a),s=Math.sin(p.a);return[p.x+u*c+v*s,p.z-u*s+v*c]};
const sub=(u,v,a=0,p=WF)=>{const[x,z]=glo(p,u,v);return{x,z,a:p.a+a}};
const markY=(x,z)=>WY===null?hf(x,z)+.07:WY;
const HUT={x:18.6,z:-67,a:PI-.25};
// Freie Fläche im Gras: alles, was in der Szene steht
const WLINES={parts:[],calm:1};
const wallDrop=(x,z)=>{const[u,v]=loc(WF,x,z);const front=Math.abs(v)<1.75&&Math.abs(u)<26,left=Math.abs(u+24)<1.75&&v<1&&v>-22,right=Math.abs(u-24)<1.75&&v<1&&v>-22;
 if(WAL==='stages')return Math.abs(v)<1.9&&Math.abs(u)<26||Math.abs(v-13)<1.2&&Math.abs(u)<26;
 if(WAL==='slope')return Math.abs(v)<1.9&&Math.abs(u)<26||Math.abs(v-13)<1.2&&Math.abs(u)<26;
 if(WAL==='pale')return Math.abs(v)<.7&&u<-1&&u>-26||Math.hypot(x-HUT.x,z-HUT.z)<6;
 if(WAL==='free')return left||front&&u<2;
 if(WAL==='fall')return left||right||front||Math.hypot(u-8,(v-1)*.9)<4.6;
 return left||right||front};
const wallTrample=(x,z)=>{const[u,v]=loc(WF,x,z);let d=Math.min(Math.abs(v)*2+Math.max(0,Math.abs(u)-24)*2,14);if(WAL==='gate')d=Math.min(d,Math.hypot(u,v)*.9);if(WAL==='fall')d=Math.min(d,Math.hypot(u-8,v-4)*.7);return .36+.36*ss(3,12,d)};
const flat=(g,body,ord=5)=>{const m=patch(new THREE.MeshStandardMaterial({roughness:1,envMapIntensity:0,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),body,'\nvWU=uv;','\nvarying vec2 vWU;\n');m.userData.flat=1;const me=new THREE.Mesh(g,m);me.receiveShadow=true;me.renderOrder=ord;me.frustumCulled=false;S.add(me);return me};
function band(pts,w,col,alpha,{closed=true,edge=null,ew=.2,ord=6}={}){const P=[],U=[],id=[],n=pts.length;let l=0;const K=6;for(let i=0;i<=(closed?n:n-1);i++){const a=pts[(i-1+n)%n],c=pts[i%n],d=pts[(i+1)%n];const p0=closed||i>0?a:c,p1=closed||i<n-1?d:c;let tx=p1[0]-p0[0],tz=p1[1]-p0[1];const L=Math.hypot(tx,tz)||1;tx/=L;tz/=L;if(i)l+=Math.hypot(c[0]-a[0],c[1]-a[1]);for(let k=0;k<=K;k++){const o=(k/K-.5)*w,x=c[0]-tz*o,z=c[1]+tx*o;P.push(x,markY(x,z),z);U.push(l,k/K)}}
 for(let i=0;i<(closed?n:n-1);i++)for(let k=0;k<K;k++){const a=i*(K+1)+k,q=a+K+1;id.push(a,q,a+1,a+1,q,q+1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(id);g.computeVertexNormals();
 const c=new THREE.Color(col),e=new THREE.Color(edge||col);return flat(g,`{float v=abs(vWU.y-.5)*2.;float n=f3(vWP*vec3(5.,1.,5.));float ink=mix(1.,.74+.5*n,.9);vec3 a=vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)}),d=vec3(${e.r.toFixed(4)},${e.g.toFixed(4)},${e.b.toFixed(4)});diffuseColor.rgb=mix(a,d,smoothstep(${(1-ew-.07).toFixed(2)},${(1-ew+.05).toFixed(2)},v+(n-.5)*.1))*ink;diffuseColor.a=${alpha.toFixed(2)}*smoothstep(1.,.88,v+(n-.5)*.16);}`,ord)}
const sheet=(p,x0,x1,z0,z1,nu=60,nv=30)=>grid(nu,nv,(u,v)=>{const[x,z]=glo(p,x0+(x1-x0)*u,z0+(z1-z0)*v);return[x,markY(x,z)-.03,z,u,v]});
const rectP=(p,x0,x1,z0,z1,st=.35)=>{const o=[];const e=(a,b,c,d)=>{const n=Math.ceil(Math.hypot(c-a,d-b)/st);for(let i=0;i<n;i++)o.push(glo(p,a+(c-a)*i/n,b+(d-b)*i/n))};e(x0,z0,x1,z0);e(x1,z0,x1,z1);e(x1,z1,x0,z1);e(x0,z1,x0,z0);return o};
const chalkBox=(p,x0,x1,z0,z1,w=.4)=>band(rectP(p,x0,x1,z0,z1),w,'#dccba3',.97,{edge:'#2a211b',ew:.2});
// Geplante Felder wie beim Weg, bad: ab diesem Feld gesperrt
function planned(p,n,bad=n,hw=1.92){flat(sheet(p,0,bad*4,-hw,hw),`{float n=f3(vWP*2.);diffuseColor.rgb=vec3(.05,.10,.17);diffuseColor.a=.30+.12*n;}`,5);
 for(let i=1;i<bad;i++)band([glo(p,i*4,-hw),glo(p,i*4,0),glo(p,i*4,hw)],.16,'#2a3a4a',.8,{closed:false});band(rectP(p,0,bad*4,-hw,hw),.42,'#2a3a4a',.96);
 if(bad<n){const hatch=k=>`{vec2 m=vWU*vec2(${((n-bad)*4).toFixed(1)},${(2*hw).toFixed(2)});float q=fract((m.x+m.y)/1.05+(f3(vWP*3.)-.5)*.10);float h=smoothstep(.30,.34,q)*smoothstep(.70,.66,q);diffuseColor.rgb=mix(vec3(.30,.10,.07),vec3(.125,.020,.014),h);diffuseColor.a=mix(.22,.92,h)*${k};}`;
  for(const[dt,k]of[[true,'1.'],[false,'.8']]){const m=flat(sheet(p,bad*4,n*4,-hw,hw),hatch(k),12);m.material.depthTest=dt;m.receiveShadow=dt}
  band(rectP(p,bad*4,n*4,-hw,hw),.5,'#5a1712',.98,{ord:13});const t=band(rectP(p,bad*4,n*4,-hw,hw),.5,'#5a1712',.85,{ord:13});t.material.depthTest=t.receiveShadow=false}}
// Bauvorschau: gezeichneter Bau, halb durchscheinend, dieselbe Zeichenweise wie bei den Gebäuden
function ghost(build){const g=new Bag();BG=g;build();BG=b;
 const COL={plaster:[.88,.78,.60,0],rubble:[.56,.50,.39,1],ashlar:[.70,.63,.49,0],shingle:[.27,.34,.40,2],oak:[.30,.19,.10,0],plank:[.36,.24,.14,0],dark:[.05,.05,.06,0],iron:[.1,.1,.1,0],line:[.030,.050,.085,3]};
 const mk=(c,pre)=>new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:true,colorWrite:!pre,polygonOffset:!pre,polygonOffsetFactor:-1,polygonOffsetUnits:-1,uniforms:{c:{value:V(c[0],c[1],c[2])},k:{value:c[3]},sun:{value:sunDir}},vertexShader:`attribute vec3 color;varying vec3 n,w,t;varying vec2 u;void main(){n=normal;u=uv;t=color;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 n,w,t;varying vec2 u;uniform vec3 c,sun;uniform float k;${NOI}
  float ln(float x,float w_){float f=fract(x);return 1.-smoothstep(0.,w_,min(f,1.-f));}
  void main(){vec3 N=normalize(n);if(dot(N,cameraPosition-w)<0.)N=-N;float d=max(dot(N,sun),0.);float l=.50+.62*d;vec3 a=c;float ink=0.;float wob=(n3(w*1.7)-.5)*.22;
   if(k>.5&&k<1.5){float r=(u.y+wob*.35)/.42;float o=mod(floor(r),2.)*.5;ink=max(ln(r,.075),ln((u.x+wob*.3)/.95+o+.21*floor(r),.035))*.42;}
   if(k<2.5){float sh=1.-smoothstep(.05,.42,d);ink=max(ink,sh*.34*ln((w.x+w.y*1.15+w.z*.6+wob*.3)/.34,.17));}
   a*=(.86+.28*f3(w*.7));vec3 r=mix(mix(a*l,vec3(.10,.19,.30)*(l+.35),.45),vec3(.030,.050,.085),ink);gl_FragColor=vec4(r*1.12,k>2.5?.9:.74);}`});
 const ed=new Bag();for(const m of['ashlar','rubble','plank','oak']){const e=g.m.get(m);if(!e)continue;const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(e.p,3));const s=new THREE.EdgesGeometry(q,38).attributes.position;for(let i=0;i<s.count;i+=2){const a=V(0,0,0).fromBufferAttribute(s,i),c=V(0,0,0).fromBufferAttribute(s,i+1);if(a.distanceTo(c)>.4)ed.add('line',beam(a,c,.045))}}
 if(ed.m.get('line'))g.m.set('line',ed.m.get('line'));for(const pre of[1,0]){const mats={};for(const k of g.m.keys())mats[k]=mk(COL[k]||COL.oak,pre);const o=g.build(mats);o.traverse(m=>{m.castShadow=m.receiveShadow=false;m.renderOrder=pre?10:11});S.add(o)}}

/* ---- Teile ---- */
const nzz=(a,c=0,s=4)=>fbm(a*s*.25+31,c*s*.25+17,0,4,9)-.5;
const bk=(a,c)=>{const k=rnd(a,c)*1.55;return[k*.92,k*1.02,k*1.08]};
const chip=(x,y,z,s,mat='ashlar')=>{BG.push(xf(x,y,z,rnd(-.7,.7),rnd(6),rnd(-.7,.7)));BG.add(mat,box(s*rnd(.8,1.5),s*rnd(.5,.9),s*rnd(.7,1.1)),rnd(.8,1.08));BG.pop()};
const heap=(cx,cy,cz,rx,rz,h,n,s0=.14,s1=.42)=>{if(h>.3)BG.add('rubble',grid(60,20,(p,q)=>{const a=-p*2*PI,X=Math.cos(a)*q*rx,Z=Math.sin(a)*q*rz;return[cx+X,cy+h*Math.pow(1-q*q,1.25)*(1+nzz(X*2,Z*2,10)*.9)-.12,cz+Z,X,Z]}),.78);for(let i=0;i<n;i++){const a=rnd(2*PI),q=Math.pow(rnd(),.65)*1.15,s=rnd(s0,s1)*(q>.95?.7:1);chip(cx+Math.cos(a)*q*rx,cy+Math.max(.02,h*Math.pow(Math.max(0,1-q*q),1.25))+s*.18,cz+Math.sin(a)*q*rz,s,rnd()<.45?'rubble':'ashlar')}};
// Steinmauer ab p, Länge L. dam: [[u, Stufe 1..3], ...]. Oberkante und Fuß folgen dem Boden, darum keine Stufen am Hang
function stoneRun(p,L,{dam=[],seed=1,ends=[0,0]}={}){const g=u=>{let s=0;for(const d of[-3,-1.5,0,1.5,3]){const[x,z]=glo(p,u+d,0);s+=hf(x,z)}return s/5};
 const cut=u=>{let h=WH;for(const[c,D]of dam){const d=Math.abs(u-c);if(D===2)h=Math.min(h,WH-1.35*Math.exp(-((d/1.45)**4)));if(D===3)h=Math.min(h,.55+Math.max(0,d-1.55)*3.3+.4*Math.max(0,d-1.55)**2)}if(h>=WH-.03)return WH;const q=.34;return Math.max(.3,Math.min(WH,Math.round((h+nzz(u,2,8)*.8)/q)*q))};
 const cr=[];for(const[c,D]of dam){if(D===1)cr.push([c-.9,3.4,.6,.42],[c+.9,2.1,.5,.34],[c+.2,4.3,.45,.36]);if(D===2)cr.push([c-1.1,3.0,.85,.6],[c+1.1,1.7,.8,.5],[c+.1,2.2,.9,.6],[c+1.5,3.3,.6,.45]);if(D===3)cr.push([c-2.4,2.0,.7,.5],[c+2.4,1.7,.7,.5])}
 const cks=[];for(const[c,D]of dam){if(D>0)cks.push([c+.2,4.5,-.5,-2.2]);if(D>1)cks.push([c+1.1,2.6,.5,-1.9],[c-1.1,3.4,-.6,-2.4])}
 const dent=(u,y)=>{let d=0;for(const[a,c,r,h]of cr){const q=Math.hypot(u-a,(y-c)*1.1)/r+nzz(u+a,y,12)*.9;d=Math.max(d,h*(1-ss(.35,1,q))*(.75+.6*(nzz(u*2,y*2,20)+.5)))}for(const[a,c,du,dy]of cks){const t=(y-c)/dy;if(t>0&&t<1){const cx=a+du*t+nzz(y,a,9)*.75;d=Math.max(d,.18*(1-t)*(1-ss(.02,.08*(1.3-t),Math.abs(u-cx))))}}return d};
 const nu=Math.ceil(L*(dam.length?10:1.5)),nv=dam.length?70:6;BG.push(at(p.x,0,p.z,p.a));
 for(const s of[1,-1])BG.add('rubble',grid(nu,nv,(a,q)=>{const u=s>0?L*a:L*(1-a),h=cut(u),y=-1+(h+1)*q,bat=.42*Math.max(0,1-y/2.4);return[u,g(u)+y,s*(WT/2+bat-(dam.length?dent(u,y)*(s>0?1:.5):0)),u,y]}));
 BG.add('rubble',grid(nu,6,(a,q)=>{const u=L*a,h=cut(u),e=Math.min(q,1-q);return[u,g(u)+h+(h<WH?nzz(u*2,q*4,14)*.45*ss(0,.2,e)+.16*ss(0,.3,e):0),WT/2-q*WT,u*.6+h,q*WT]}),.92);
 for(const[u,on]of[[0,ends[0]],[L,ends[1]]])if(on)BG.add('rubble',grid(1,10,(a,q)=>[u,g(u)-1+(WH+1)*q,(WT/2)*(u?1-2*a:2*a-1),a*WT,q*6]),1);
 // Krone: Deckplatten, Laufbohlen, Brustwehr außen, Geländer innen. Zwei Zinnen je Stück
 reseed(seed+5);const whole=(a,c)=>cut(a)>=WH-.01&&cut(c)>=WH-.01&&cut((a+c)/2)>=WH-.01;
 const du=L/Math.round(L/2),q1=du/2;for(let u=0;u<L-.1;u+=du){const y=g(u+q1),k=(g(u+du)-g(u))/du,rz=Math.atan(k);if(!whole(u,u+du)){if(cut(u+q1)>2)for(let i=0;i<4;i++)chip(u+rnd(.2,1.8),y+cut(u+1)+.1,rnd(-.6,.9),rnd(.16,.32));continue}
  BG.push(xf(u+q1,y+WH,0,0,0,rz));BG.push(new THREE.Matrix4().makeScale(q1,1,1));BG.add('ashlar',block(2.01,.14,WT+.16,0,-.03,0),.95);BG.add('plank',block(2.01,.05,WT-.85,0,.11,-.22),rnd(.95,1.08));
  const D=(dam.find(d=>Math.abs(d[0]-u-q1)<2.2)||[0,0])[1],gone=D===1&&rnd()<.5||D===2;
  BG.add('rubble',block(2.02,.8,.46,0,.1,WT/2-.25),1.02);
  if(!gone){BG.add('rubble',block(1.26,.85,.46,0,.9,WT/2-.25),rnd(.95,1.05));BG.add('ashlar',B.extr(B.poly([[-.32,0],[.32,0],[.32,.06],[0,.2],[-.32,.06]]),1.36).rotateY(PI/2).translate(-.68,1.75,WT/2-.25),.98)}else for(let i=0;i<4;i++)chip(rnd(-.8,.8),1.0,WT/2-.25+rnd(-.12,.12),rnd(.16,.3));
  for(const q of[-1,1])BG.add('ashlar',block(.76,.07,.58,q,.9,WT/2-.25),.95);
  if(D<2){BG.add('oak',block(.11,1,.11,-.9,.1,-WT/2+.08),.95);BG.add('oak',box(2.04,.09,.07,0,1.05,-WT/2+.08),1);BG.add('oak',box(2.04,.07,.06,0,.6,-WT/2+.08),.95)}
  BG.pop();BG.pop();if(Math.round(u/du)%4===1&&!D){BG.push(at(0,g(u+q1),0));A.slit(BG,u+q1,2.9,WT/2+.05,0,1.0);BG.pop()}}
 for(const[c,D]of dam){reseed(40+D+seed);const y=g(c);if(D===1)heap(c+.4,y,WT/2+.7,1.7,.6,.05,22,.1,.28);if(D===2){heap(c,y,WT/2+1.1,2.4,1.3,.75,110);heap(c,y,-WT/2-.7,1.5,.7,.35,30)}if(D===3){heap(c,y,.4,2.7,3.5,1.35,260,.15,.5);heap(c-.3,y,-2.2,2.3,1.6,.6,70);for(let i=0;i<6;i++){const u=c+rnd(-1.8,1.8),v=1.8+rnd(-2.8,1.4);BG.add('oak',beam(V(u,y+.5+rnd(.6),v),V(u+rnd(-1.5,1.5),y+.5+rnd(1.1),v+rnd(-1.1,1.1)),.13),.8)}}}
 BG.pop()}
// Pfeiler schließt Ecke und Ende. sides: Seiten mit Brustwehr (0 vorn, 1 rechts, 2 hinten, 3 links)
function pier(p,sides=[0,1]){const w=WT+.35,y=hf(p.x,p.z);BG.push(at(p.x,y,p.z,p.a));BG.add('rubble',block(w,WH+1,w,0,-1,0),1);A.quoins(BG,w,w,-.4,WH-.1);BG.add('ashlar',block(w+.16,.16,w+.16,0,WH-.03,0),.96);for(const s of sides){BG.push(at(0,0,0,s*PI/2));BG.add('rubble',block(w,.8,.46,0,WH+.12,w/2-.24),1.02);BG.add('rubble',block(w,.95,.46,0,WH+.92,w/2-.24),1);BG.add('ashlar',B.extr(B.poly([[-.32,0],[.32,0],[.32,.06],[0,.2],[-.32,.06]]),w+.1).rotateY(PI/2).translate(-w/2-.05,WH+1.87,w/2-.24),.98);BG.pop()}BG.pop()}
// Treppe an der Innenseite, u0 = Fuß, dir = Richtung bergauf
function stairs(p,u0,dir=1){const n=12,y=hf(...glo(p,u0,-2));BG.push(at(p.x,y,p.z,p.a));for(let i=0;i<n;i++){const h=WH*(i+1)/n;BG.add('rubble',block(.47,h+.6-.12,1.25,u0+dir*i*.45,-.6,-WT/2-.6),rnd(.93,1.03));BG.add('ashlar',block(.5,.13,1.32,u0+dir*i*.45,h-.12,-WT/2-.6),rnd(.95,1.05))}BG.add('oak',beam(V(u0,1.1,-WT/2-1.2),V(u0+dir*n*.45,WH+1.0,-WT/2-1.2),.09),1);for(let i=0;i<=n;i+=3)BG.add('oak',block(.1,1.05,.1,u0+dir*i*.45,WH*Math.min(n,i+1)/n-.05,-WT/2-1.2),1);BG.pop()}
const wtower=(p,{flag=true,h=8,r=2.05}={})=>{const y=hf(p.x,p.z);reseed(9);A.roundTower(BG,p.x,p.z,r,y-.8,y+h,{});if(flag){BG.push(at(p.x,y+h,p.z));A.flagpole(BG,'binsenfurt',4,2.0,1.45,1.4);BG.pop()}};
// Steintor. mode: auto (Flügel halb offen), open, shut
function wgate(p,{mode='shut',crest=true,D=0}={}){const y=hf(p.x,p.z),H=WH+.9,T=3.3;BG.push(at(p.x,y,p.z,p.a));
 BG.add('rubble',B.extr(B.archNotch(-2.3,2.3,-1,H,0,2.7,2.5,1.0),T,12).translate(0,0,-T/2));for(const z of[T/2,-T/2-.12])BG.add('ashlar',B.extr(B.archBand(0,-.6,2.7,2.5,1.0,.42),.12,12).translate(0,0,z),1.07);
 for(const s of[-1,1]){BG.add('rubble',block(.95,H+.2,.8,s*1.95,-.3,T/2+.25),.99);BG.push(at(s*1.95,0,T/2+.25));A.quoins(BG,.95,.8,-.2,H-.2);BG.pop();BG.add('ashlar',block(1.1,.16,.95,s*1.95,H-.1,T/2+.25),1)}
 BG.push(at(0,0,T/2-.5));A.portcullis(BG,2.7,3.0,mode==='shut'?.1:2.35);BG.pop();
 for(const s of[-1,1]){BG.push(at(s*1.33,0,-.55,s*(mode==='shut'?0:mode==='open'?1.45:.85)));BG.add('plank',block(1.32,3.05,.13,-s*.66,0,0),.85);for(const h of[.6,1.6,2.6])BG.add('iron',box(1.25,.11,.17,-s*.66,h,0),.7);BG.pop()}
 BG.add('ashlar',block(4.75,.16,T+.2,0,H-.02,0),.97);BG.add('plank',block(4.4,.05,T-1.1,0,H+.13,-.2),1);A.crenels(BG,4.7,H+.12,T/2-.12,{th:.46,mw:1.0,gap:.72,para:.7,mh:.8,slits:false});BG.push(at(0,0,0,PI));A.crenels(BG,4.7,H+.12,T/2-.25,{th:.36,mw:1.0,gap:.72,para:.55,mh:.01,slits:false});BG.pop();
 if(crest&&BG===b){BG.add('ashlar',box(1.05,1.3,.14,0,4.55,T/2+.06),1.1);BG.push(xf(0,4.56,T/2+.15));BG.add('sh_binsenfurt',A.shieldGeo(.76,.98));BG.pop()}BG.pop()}
// Palisade aus angespitzten Stämmen
function paleRun(p,L,{dam=[],seed=3,h=3.05}={}){reseed(seed);const st=.37,n=Math.round(L/st);const D=u=>{for(const[c,k]of dam)if(Math.abs(u-c)<2.05)return[k,u-c];return[0,0]};const Y=u=>hf(...glo(p,u,0));BG.push(at(p.x,0,p.z,p.a));
 for(let i=0;i<n;i++){const u=(i+.5)*L/n,[k,d]=D(u),y=Y(u),r=rnd(.165,.2),lean=rnd(-.02,.02);let H=h*rnd(.94,1.05),tip=true,rx=rnd(-.02,.02);if(k===1&&i%4===1){H*=rnd(.72,.86);tip=false}if(k===2){if(Math.abs(d)<.85&&i%2){H=rnd(.7,1.3);tip=false}else{rx=rnd(-.22,.10);if(i%3===0){H*=.72;tip=false}}}if(k===3&&Math.abs(d)<1.75){H=rnd(.25,.75);tip=false}
  BG.push(xf(u,y-.4,rnd(-.03,.03),rx,rnd(6),lean));BG.add('bark',cyl(r*1.06,r*.96,H+.4-(tip?.5:0),0,0,0,8),bk(1.15,1.6));if(tip)BG.add('cut',new THREE.CylinderGeometry(.012,r*.96,.55,8).translate(0,H+.4-.5+.275,0),rnd(.75,1));else BG.add('cut',new THREE.CylinderGeometry(.03,r*.97,.14,7).rotateZ(.35).translate(0,H+.4+.03,0),rnd(.7,.95));BG.pop()}
 for(let u=0;u<L-.1;u+=2)for(const q of[1.0,2.2]){const k=D(u+1)[0];if(k===3||k===2&&q>2)continue;BG.add('oak',beam(V(u,Y(u)+q,-.27),V(Math.min(u+2.02,L),Y(Math.min(u+2,L))+q,-.27),.16,.13),1.35)}
 for(let u=2;u<L;u+=4)if(D(u)[0]<2)BG.add('oak',beam(V(u,Y(u)+2.1,-.3),V(u,Y(u)-.2,-1.7),.14),1.25);
 for(const[c,k]of dam){const y=Y(c);if(k>1)for(let i=0;i<(k===3?8:3);i++){const a=rnd(-.9,.9)+(k===3?0:PI/2),x=c+rnd(-1.5,1.5),z=rnd(.7,k===3?2.4:1.4),l=rnd(1.2,2.7);BG.push(xf(x,y+.17+(k===3?rnd(.35):0),z,0,a,rnd(-.08,.08)));BG.add('bark',cyl(.17,.16,l,0,-l/2,0,8).rotateZ(PI/2),bk(1.15,1.6));BG.add('cut',new THREE.CylinderGeometry(.01,.16,.45,8).rotateZ(-PI/2).translate(l/2+.2,0,0),.9);BG.pop()}
  for(let i=0;i<k*9;i++){BG.push(xf(c+rnd(-2,2),y+.05,rnd(.3,1.9),rnd(-.2,.2),rnd(6),rnd(-.2,.2)));BG.add('cut',box(rnd(.15,.45),.05,.08),rnd(.7,1));BG.pop()}}
 BG.pop()}
function palegate(p,mode='shut'){const y=hf(p.x,p.z);BG.push(at(p.x,y,p.z,p.a));for(const s of[-1,1]){BG.add('bark',cyl(.27,.24,4.1,s*1.75,-.5,0,10),bk(1.4,1.5));BG.add('cut',new THREE.CylinderGeometry(.02,.24,.5,10).translate(s*1.75,3.85,0),.9);BG.add('oak',beam(V(s*1.75,2.6,-.1),V(s*1.75,-.1,-1.7),.17),1.2)}BG.add('oak',beam(V(-2.1,3.1,0),V(2.1,3.1,0),.26,.24),1.3);
 for(const s of[-1,1]){BG.push(at(s*1.5,0,0,s*(mode==='shut'?0:mode==='open'?1.35:.8)));for(let i=0;i<5;i++)BG.add('plank',block(.29,2.75+.12*(i%2),.1,-s*(.16+i*.295),.08,0),rnd(.85,1.1));for(const h of[.55,2.1])BG.add('oak',box(1.42,.16,.1,-s*.75,h,-.1),1.1);BG.add('oak',beam(V(-s*.1,.6,-.12),V(-s*1.35,2.1,-.12),.13,.09),1.1);BG.pop()}BG.pop()}
// Staub: weiche Scheiben zur Kamera
function dust(list){const g=new THREE.PlaneGeometry(1,1);for(const[x,y,z,r,al,sd]of list){const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},vertexShader:'varying vec2 u;varying vec3 w;void main(){u=uv*2.-1.;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',fragmentShader:'varying vec2 u;varying vec3 w;'+NOI+`void main(){float n=f3(w*.55+${sd.toFixed(1)}),k=f3(w*1.7+${(sd*2).toFixed(1)});float a=smoothstep(1.,.15,length(u)+(n-.5)*1.1)*${al.toFixed(2)}*(.55+.9*k);gl_FragColor=vec4(mix(vec3(.50,.42,.31),vec3(.92,.82,.66),clamp(u.y*.4+.45+(k-.5)*.7,0.,1.)),a);}`}));m.position.set(x,y,z);m.scale.setScalar(r*2);m.quaternion.copy(cam.quaternion);m.renderOrder=40;m.frustumCulled=false;S.add(m)}}
// Mann auf der Krone: Feldmaß wie figure, aber auf fester Höhe über dem Boden
const onTop=(pose,u,v,ry,o={},h=WH+.13)=>{const[x,z]=glo(WF,u,v);PP.put(pose,at(x,hf(x,z)+h,z,WF.a+ry,FS*(o.k||rnd(.97,1.03))),{house:'binsenfurt',seed:Math.round(x*31+z*17)&1023,...o})};
const men=(list,o={},s0=5)=>list.map(([pose,u,v,ry=0,q={}],i)=>{const[x,z]=glo(WF,u,v);const m=at(x,hf(x,z)-.02,z,WF.a+ry,FS*rnd(.97,1.035));PP.put(pose,m,{house:'binsenfurt',seed:s0+i*13,...o,...q});return m});

/* ---- Szenen ---- */
const LF=()=>sub(-24,0,-PI/2),RG=()=>sub(24,0,PI/2);// Seitenzüge nach hinten; ihre Außenseite zeigt nach außen
function sides(o={}){// links und rechts je vier Stück zum Dorf
 stoneRun(sub(-24,-17.2,-PI/2),16,{seed:11,...(o.l||{})});stoneRun(sub(24,-1.2,PI/2),16,{seed:12,...(o.r||{})})}
const frontWall=(u0,u1,o={})=>stoneRun(sub(u0,0),u1-u0,o);
function wallScene(){wallScene1();cam.aspect=W/H;cam.updateProjectionMatrix();cam.updateMatrixWorld();const o={};for(const s of(Q.get('pts')||'').split('!').filter(Boolean)){const[u,v,h]=s.split('~').map(Number),[x,z]=glo(WF,u,v),q=V(x,hf(x,z)+h,z).project(cam);o[s]=[Math.round((q.x+1)*1080),Math.round((1-q.y)*675)]}console.log('PTS '+WAL+' '+JSON.stringify(o))}
function wallScene1(){for(const[x,z,r,o]of[[35,-43.6,.1,{L:8.5,W:5.4,h1:2.5,roof:'thatch',rise:3.6}],[52.9,-41.4,-.2,{L:7.6,W:5.2,h1:2.6,roof:'shingle',rise:3.4}]]){reseed(x|0);b.push(at(x,hf(x,z)-.05,z,r+PI));A.house(b,o);b.pop()}reseed(811);
 const pathGate=mode=>wgate(sub(0,0),{mode});
 if(WAL==='stages'){[0,1,2,3].forEach((D,i)=>{const u=-19+i*10;stoneRun(sub(u,0),8,{dam:D?[[4,D]]:[],seed:3+i,ends:[1,1]});paleRun(sub(u,13),8,{dam:D?[[4,D]]:[],seed:7+i})});return}
 if(WAL==='slope'){pier(sub(-18,0),[0,3]);frontWall(-16.8,8.8,{seed:4});wtower(sub(10.5,0));frontWall(12.2,20,{seed:6,ends:[0,1]});stoneRun(sub(-18,-13.2,-PI/2),12,{seed:9});paleRun(sub(-18,13),38,{});return}
 if(WAL==='pale'){paleRun(sub(-26,0),24,{});palegate(sub(-14,0),'auto');reseed(17);b.push(at(HUT.x,hf(HUT.x,HUT.z)-.05,HUT.z,HUT.a));A.house(b,{L:7.6,W:5.4,h1:2.5,roof:'thatch',rise:3.6});b.pop();planned(sub(-2,0),7,5,1.3);ghost(()=>paleRun(sub(-2,0),20,{seed:5}));men([['chop',-18,4.5,.8],['carryA',-9,-4,1.2],['talk',-13,5,2.6]],{plain:1},91);return}
 if(WAL==='free'){wtower(sub(-24,0));stoneRun(sub(-24,-17.2,-PI/2),15.4,{seed:11});frontWall(-22.4,-2.3,{seed:4});wgate(sub(0,0),{mode:'auto'});planned(sub(2,0),5);ghost(()=>{stoneRun(sub(2.4,0),19.6,{seed:6,ends:[0,1]})});for(const u of[-17,-9])onTop('bowWait',u,-.1,.1);men([['stone',6,-5,1.2],['pioneer',11,-6,-2.6],['carryA',1.5,8,2.9]],{plain:1},91);heap(8,0,-9,.1,.1,0,0);b.push(at(0,0,0));const[q,r]=glo(WF,14,-7);heap(q,hf(q,r),r,1.6,1.1,.6,50,.3,.55);b.pop();return}
 if(WAL==='ring'){wtower(sub(-24,0));wtower(sub(24,0));sides();frontWall(-22.4,-6,{seed:4,ends:[0,1]});frontWall(6,22.4,{seed:6,ends:[1,0]});planned(sub(-6,0),3);ghost(()=>stoneRun(sub(-6,0),12,{seed:8}));for(const u of[-15,14])onTop('bowWait',u,-.1,.1);men([['carryA',-2,9,3],['sack',2.4,-6,0]],{plain:1},91);return}
 const D={fall:[[14.2-8,0]],mend:[]};
 const corners=()=>{wtower(sub(-24,0),{});sides()};
 if(WAL==='tower'){pier(sub(24,0),[0,1]);wtower(sub(-24,0));sides();frontWall(-22.4,-2.3,{seed:4});pathGate('auto');frontWall(2.3,22.8,{seed:6});planned(sub(22,0),1,1,2.5);ghost(()=>wtower(sub(24,0),{flag:false,r:2.4}));for(const u of[-14,9])onTop('bowWait',u,-.1,.1);return}
 if(WAL==='setgate'){corners();wtower(sub(24,0));frontWall(-22.4,22.4,{seed:4});planned(sub(-2,0),1,1,2.5);ghost(()=>wgate(sub(0,0),{mode:'shut'}));for(const u of[-14,9])onTop('bowWait',u,-.1,.1);men([['carryA',1,8,.2],['sack',-1.5,11,.1]],{plain:1},91);return}
 if(WAL==='fall'){corners();wtower(sub(24,0));frontWall(-22.4,-2.3,{seed:4});pathGate('shut');frontWall(2.3,22.4,{seed:6,dam:[[5.7,3],[10.4,1]]});
  men([['runSword',5.6,8,PI-.1],['runAxe',8.6,6.6,PI+.1],['runSword',10.6,9.4,PI+.2],['runSpear',7.2,11.2,PI],['runAxe',4,12,PI-.2],['runSword',12.4,12.6,PI+.3],['marchA',9.4,14.4,PI],['marchC',6.4,15.2,PI-.1],['runSpear',11.6,16.4,PI+.1]],{house:'sturmhut'},131);bannerAt(men([['standardW',14.6,14.6,PI]],{house:'sturmhut'},9)[0],'sturmhut',6.3,2.2,2.0,3.1,PI-.2);
  men([['wallB',5.4,-6.5,0],['wallA',6.6,-6.4,0],['wallC',7.8,-6.4,0],['wallD',9,-6.5,0],['wallB',10.2,-6.6,0]],{},21);for(const[p,u]of[['bowHigh',-6],['bowNock',-8.5],['bowReach',-11],['bowHigh',13.5],['bowNock',16]])onTop(p,u,-.15,.12);men([['hurtSit',11.8,-3.6,.6]],{},61);
  const c=glo(WF,8,1.4),y=hf(...c);dust([[c[0],y+1.6,c[1],3.6,.50,1],[c[0]-2.6,y+1.2,c[1]-1.4,3.0,.42,4],[c[0]+2.8,y+1.4,c[1]-.8,3.2,.42,7],[c[0]+.6,y+4.2,c[1]+.8,3.4,.34,11],[c[0]-1.8,y+5.8,c[1]+1.4,3.0,.22,15]]);return}
 const AR=[['bowHigh',-20.6],['bowNock',-19.4],['bowReach',-18.2],['bowHigh',-17],['bowNock',-15.8],['bowHigh',-14.6],['bowReach',-13.4],['bowNock',-12.2],['bowHigh',-11],['bowReach',-9.8]];
 if(WAL==='top'){corners();wtower(sub(24,0));frontWall(-22.4,-2.3,{seed:4});pathGate('shut');frontWall(2.3,22.4,{seed:6});stairs(sub(0,0),-4.4,-1);stairs(sub(0,0),17.8,1);
  WY=null;AR.forEach(([p,u],i)=>onTop(p,u,-.18,.05-(i%3)*.05,{seed:301+i*13}));const y=hf(...glo(WF,-15,0))+WH+.24;WY=y;chalkBox(WF,-21.4,-9.0,-1.0,.62);WY=null;
  men([['restA',7,24,PI],['restC',9,25,PI+.1],['restB',11,24.2,PI],['shieldSpear',13,25.2,PI],['restD',15,24.4,PI+.1],['restA',10,27.6,PI],['restC',12.4,27.4,PI]],{house:'sturmhut'},131);
  const R=34,pts=[];for(let i=0;i<=90;i++){const a=(i/90-.5)*2.5;pts.push(glo(WF,-15.2+Math.sin(a)*R,Math.cos(a)*R))}band(pts,.5,'#dccba3',.97,{closed:false,edge:'#2a211b',ew:.2});return}
 if(WAL==='mend'){corners();wtower(sub(24,0));frontWall(-22.4,-2.3,{seed:4,dam:[[8.4,2]]});pathGate('shut');frontWall(2.3,22.4,{seed:6});stairs(sub(0,0),-4.4,-1);
  // Gerüst an der Innenseite
  {const[x,z]=glo(WF,-26,0);b.push(at(x,hf(...glo(WF,-14,-2)),z,WF.a))};for(const u of[9.2,12,14.8]){b.add('oak',cyl(.09,.08,4.6,u,0,-3.0,8),1.2);b.add('oak',beam(V(u,2.4,-1.1),V(u,2.4,-3.1),.11),1.1)}for(const y of[2.3,4.2])b.add('oak',beam(V(8.8,y,-3),V(15.2,y,-3),.1),1.2);for(let i=0;i<4;i++)b.add('plank',box(6.4,.07,.4,12,2.5,-1.35-i*.44),rnd(.85,1.1));b.add('oak',beam(V(15.6,0,-4.4),V(15,2.6,-3),.08),1.2);b.add('oak',beam(V(16.1,0,-4.4),V(15.5,2.6,-3),.08),1.2);for(let i=1;i<8;i++)b.add('oak',beam(V(15.6-.075*i,i*.325,-4.4+.17*i),V(16.1-.075*i,i*.325,-4.4+.17*i),.05),1.2);b.pop();
  const[q,r]=glo(WF,-20.6,-6);heap(q,hf(q,r),r,1.8,1.2,.7,60,.3,.55);const P0=[['pioneer',7.6,-4.6,.3],['stone',9.6,-5.2,.1],['pioneer2',11.4,-4.4,-.2],['carryA',7,-7,.4],['chop',13.6,-4.9,-.3],['stone',12.2,-7,2.6],['pioneer',9.4,-7.4,.4],['pioneer2',14.8,-7.2,.2]];men(P0.map(([p,u,v,a])=>[p,u-26,v,a,{plain:1,coat:'#2c4666'}]),{},61);for(const[p,u]of[['pioneer',10.6],['pioneer2',13.2]])onTop(p,u-26,-2.0,0,{seed:u*9|0},2.55);chalkBox(WF,-20.4,-9.4,-8.6,-3.6,.28);return}
 // Fertige Anlage: calm, chosen, gate, crew
 wtower(sub(-24,0),{flag:WAL!=='crew'});sides();wtower(sub(24,0));frontWall(-22.4,-2.3,{seed:4});pathGate(WAL==='gate'?Q.get('gm')||'auto':'auto');frontWall(2.3,22.4,{seed:6});stairs(sub(0,0),-4.4,-1);stairs(sub(0,0),17.8,1);
 if(WAL==='gate'){chalkBox(WF,-2.75,2.75,-2.5,2.9,.28);men([['carryA',.2,6.2,PI],['standSpear',-3.8,4.2,.2,{plain:0}],['standSpear',3.9,4.2,-.2,{plain:0}],['sack',-.5,11,PI-.1],['basket',.6,-4.6,PI],['carryB',1.4,14.5,PI+.2]],{plain:1},91);for(const u of[-9,8])onTop('bowWait',u,-.1,.1);return}
 if(WAL==='crew'){const T=sub(-24,0),y=hf(T.x,T.z)+8.15;for(const[p,q,w,r]of[['bowHigh',-1,.9,.1],['bowNock',.9,.95,-.2],['bowReach',1.0,-.8,-.9],['bowHigh',-1.0,-.7,.9]]){const[x,z]=glo(WF,-24+q,w);PP.put(p,at(x,y,z,WF.a+r-.3,FS),{house:'binsenfurt',seed:Math.round(q*40+w*90+300)})}const c=[];for(let i=0;i<=60;i++){const a=i/60*2*PI;c.push(glo(WF,-24+Math.cos(a)*3.7,Math.sin(a)*3.7))}band(c.slice(0,-1),.28,'#dccba3',.97,{edge:'#2a211b',ew:.2});for(const[p,u]of[['bowHigh',-20.4],['bowNock',-18.8],['bowReach',-17.2],['bowHigh',-15.6],['bowNock',-14],['bowReach',-12.4]])onTop(p,u,-.15,.05);return}
 for(const u of[-19,-13,-7,8,14,19])onTop('bowWait',u,-.1,.1*(u%2));men([['carryA',.2,8,PI],['sack',-.5,13,PI-.1],['standSpear',-3.8,4.2,.2,{plain:0}],['standSpear',3.9,4.2,-.2,{plain:0}]],{plain:1},91);
 if(WAL==='chosen')chalkBox(WF,2.5,22.0,-1.95,1.95)}
// Kachelbilder b_pale, b_pgate, b_gate, b_wtower: dieselben Teile auf der Kachelscheibe
function wallTile(k){const o={x:0,z:0,a:0},T=(u,v,a=0)=>({x:u,z:v,a});b.push(at(0,0,0,-.22,k==='wtower'?.9:1.02));const h=hf;hf=()=>0;const G=(x,z,r,p,s)=>PP.put(p,b.top.clone().multiply(at(x,0,z,r,1.35)),{house:'binsenfurt',seed:s});
 if(k==='pale'){paleRun(T(-6,.2),12,{});G(-2.4,2.6,.3,'chop',3);for(let i=0;i<5;i++)A.log(b,3.2,(i>2?.34:0),2.4+(i%3)*.42+(i>2?.2:0),3,.18,.06)}
 if(k==='pgate'){paleRun(T(-6,.2),4.2,{});palegate(T(0,.2),'auto');paleRun(T(1.8,.2),4.2,{seed:5});G(2.6,3.0,-.2,'standSpear',7);G(-.3,3.4,PI,'carryA',9)}
 if(k==='gate'){b.push(at(0,0,0,0,.92));stoneRun(T(-6.4,0),4.2,{seed:4,ends:[1,0]});wgate(T(0,0),{mode:'auto'});stoneRun(T(2.2,0),4.2,{seed:6,ends:[0,1]});b.pop();G(3.1,3.2,-.2,'standSpear',7);G(-.2,3.8,PI,'carryA',9)}
 if(k==='wtower'){b.push(at(0,0,0,0,.86));stoneRun(T(-6.8,0),5.1,{seed:4,ends:[1,0]});wtower(T(0,0),{});stoneRun(T(1.7,0),5.1,{seed:6,ends:[0,1]});b.pop();G(3.4,3.0,-.2,'standSpear',7)}
 hf=h;b.pop()}
