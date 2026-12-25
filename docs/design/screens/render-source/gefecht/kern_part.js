// ---------- Kern-Screens: Sieg, Niederlage, Darstellung in der Welt ----------
var VOL=null;
function dirt(x0,z0,rx,rz,ry=0,a=1,col='vec3(.30,.225,.135)'){const g=grid(90,24,(u,v)=>{const q=u*2*PI,X=Math.cos(q)*v*rx,Z=Math.sin(q)*v*rz,x=x0+X*Math.cos(ry)+Z*Math.sin(ry),z=z0-X*Math.sin(ry)+Z*Math.cos(ry);return[x,hf(x,z)+.035,z,u,v]});
 const m=patch(new THREE.MeshStandardMaterial({normalMap:T.ground.normalMap,roughness:1,transparent:true,envMapIntensity:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:THREE.DoubleSide}),`{vec3 q=vec3(vWP.x,0.,vWP.z);diffuseColor.rgb=${col}*(.55+.5*f3(q*3.1))*(.75+.5*n3(q*17.));diffuseColor.a=${a.toFixed(2)}*smoothstep(1.,.55,vMU.y+(f3(q*.8)-.5)*1.1);}`,'\nvMU=uv;','\nvarying vec2 vMU;\n');const me=new THREE.Mesh(g,m);g.computeVertexNormals();me.receiveShadow=true;me.renderOrder=1;G.add(me)}
const ST=(u,v)=>[SX+u,SZ+v];
var DMG=+(MODE[3]||0);
function bare(x,z,r){const u=x-SX,v=z-SZ;if(MODE.startsWith('dmg')){return u>-7.2&&u<9.6&&v>-1.6&&v<2.4||(DMG&&u>-6&&u<8&&v>-6.5+(DMG<3?2:0)&&v<0&&r()<.25+.2*DMG)}
 if(MODE==='fire'){for(const[a,c]of FH)if(Math.hypot((u-a)/6.2,(v-c)/4.6)<1&&r()<.9)return true;return false}return false}
function marks(){reseed(77);({d:()=>damage(DMG),f:fireScene,w:wounded,s:six})[MODE[0]]()}
const pig=(p,u,v,a,o={})=>{const[x,z]=ST(u,v);const m=at(x,hf(x,z)-.02,z,a,o.k||1.4);PP.put(p,m,{house:'binsenfurt',seed:Math.round(u*31+v*17+900)&1023,...o});return m};
// --- Mauerstueck in vier Zustaenden ---
function stone(x,y,z,s,mat='ashlar'){b.push(xf(x,y,z,rnd(-.7,.7),rnd(6),rnd(-.7,.7)));b.add(mat,box(s*rnd(.8,1.5),s*rnd(.5,.9),s*rnd(.7,1.1)),rnd(.8,1.08));b.pop()}
function damage(D){const TK=1.9,Lw=9.4,HW=5.6,TX=4.6,TR0=2.45,HT=8.6,y0=-.6;const[x,z]=ST(0,0);const nz=(a,c=0,s=4)=>fbm(a*s*.25+31,c*s*.25+17,0,4,9)-.5;
 b.push(at(x,hf(x,z),z,PI+.0));// Aussenseite zeigt zur Kamera
 const X0=-TX-0;// im gedrehten System liegt der Turm links aussen
 const gx=1.7;const prof=[()=>HW,()=>HW,u=>HW-1.55*Math.exp(-(((u-gx)/1.5)**4))-.55*Math.exp(-(((u-4)/.8)**4)),u=>{const d=Math.abs(u-gx);return Math.min(HW,.75+Math.max(0,d-1.25)*2.9+.35*Math.max(0,d-1.25)**2)}][D];
 const top=u=>{const p=prof(u);if(p>=HW-.02)return HW;const h=p+nz(u,2,8)*.8,q=.34;return Math.max(.35,Math.min(HW,Math.round(h/q)*q+nz(Math.floor(u/.5)*3.1,5,16)*.08))};
 const cr=[[],[[-1.2,3.3,.62,.42],[2.6,2.2,.5,.34],[1.2,4.5,.55,.38]],[[-1.5,3.4,.85,.6],[2.9,1.7,.8,.5],[.9,2.0,.95,.6],[-.2,4.4,.7,.5],[3.7,3.4,.6,.45]],[[-1.9,3.2,.8,.6],[4.0,1.9,.7,.5],[-1.2,1.4,.6,.45]]][D];
 const cks=[[],[[1.2,4.5,-.5,-1.9]],[[.9,2.0,.5,-1.7],[-1.5,3.4,-.6,-2.2],[-.2,4.4,-.5,-1.6]],[[-1.9,3.2,-.4,-2.4],[4,1.9,.4,-1.5]]][D];
 const dent=(u,y)=>{let d=0;for(const[a,c,r,h]of cr){const q=Math.hypot(u-a,(y-c)*1.1)/r+nz(u+a,y,12)*.9;d=Math.max(d,h*(1-ss(.35,1,q))*(.75+.6*(nz(u*2,y*2,20)+.5)))}for(const[a,c,du,dy]of cks){const t=(y-c)/dy;if(t>0&&t<1){const cx=a+du*t+nz(y,a,9)*.75;d=Math.max(d,.16*(1-t)*(1-ss(.02,.075*(1.3-t),Math.abs(u-cx))))}}return d};
 const x0=-2.6,x1=x0+Lw-1.2;const nu=170,nv=110;
 for(const s of[1,-1]){b.add('rubble',grid(nu,nv,(p,q)=>{const u=s>0?x0+(x1-x0)*p:x1+(x0-x1)*p;const h=top(u)-(s<0&&D>1?.15:0);const y=y0+(h-y0)*q;const bat=.55*Math.max(0,1-(y-y0)/2.6);return[u,y,s*(TK/2)+(s>0?bat-dent(u,y):-0),u,y]}))}
 b.add('rubble',grid(nu,12,(p,q)=>{const u=x0+(x1-x0)*p;const h=top(u);const e=Math.min(q,1-q);return[u,h+(h<HW?nz(u*2,q*4,14)*.45*ss(0,.2,e)+.16*ss(0,.3,e):0)-(1-q>.99&&D>1?.15:0),TK/2-q*TK,u*.6+h,q*TK]}),.92);
 // glatte Kernsteine an den Bruchkanten
 b.add('rubble',grid(1,30,(p,q)=>[x1,y0+(top(x1)-y0)*q,TK/2-p*TK,p*TK,q*5]),1);b.add('ashlar',box(.24,HW-y0,TK+.1,x1+.05,(HW+y0)/2,0),1);
 // Bruestung und Zinnen, je nach Zustand fehlend
 reseed(5);const mer=8,gp=.62,w=(x1-x0-(mer-1)*gp)/mer;const gone=[[],[3,5],[1,2,3,4,5,6],[1,2,3,4,5,6]][D],half=[[],[4],[0,7],[0,7]][D];
 for(let i=0;i<mer;i++){const u=x0+w/2+i*(w+gp),ok=top(u-w/2)>=HW-.01&&top(u+w/2)>=HW-.01;if(!ok)continue;b.add('ashlar',block(w+gp+.02,.14,TK+.14,u+(i<mer-1?gp/2:0),HW-.02,0),.96);const pg=gone.includes(i)&&D>1;if(!pg)b.add('rubble',block(w+gp,.75,.5,u+(i<mer-1?gp/2:0),HW+.1,TK/2-.27),1);if(gone.includes(i)){for(let k=0;k<5;k++)stone(u+rnd(-.4,.4),HW+(pg?.12:.92),TK/2-.27+rnd(-.15,.15),rnd(.16,.3));continue}const mh=half.includes(i)?.45:.9;b.add('rubble',block(w,mh,.5,u,HW+.85,TK/2-.27),rnd(.95,1.05));if(mh>.6)b.add('ashlar',B.extr(B.poly([[-.34,0],[.34,0],[.34,.06],[0,.2],[-.34,.06]]),w+.1).rotateY(PI/2).translate(u-w/2-.05,HW+.85+mh,TK/2-.27),.98);else for(let k=0;k<3;k++)stone(u+rnd(-.3,.3),HW+.9+mh,TK/2-.27,.24)}
 if(D<3)A.slit(b,-.9,D===2?2.4:2.6,TK/2+.04,0,1.05);
 // Turm
 b.push(at(-TX,0,.15));const tp=a=>{if(D<2)return HT;const q=Math.cos(a-(D===3?.35:1.0));const c=D===3?3.6:1.5;let h=HT-c*ss(-.15,.85,q);if(h<HT-.05){h=Math.round((h+nz(Math.cos(a)*3,Math.sin(a)*3,12)*1.3)/.36)*.36+nz(Math.floor(a*5)*2.7,3,16)*.08}return Math.min(HT,h)};
 const tc=[[],[[1.35,5.4,.62,.4]],[[1.1,3.6,.8,.5],[1.9,5.2,.7,.45]],[[1.9,3.9,.9,.55],[1.2,2.2,.6,.4]]][D];const td=(a,y)=>{let d=0;for(const[p,c,r,h]of tc){const q=Math.hypot((a-p)*TR0,y-c)/r+nz(a*TR0,y,12)*.9;d=Math.max(d,h*(1-ss(.35,1,q)))}if(D>1){const cx=1.45+nz(y,3,8)*.32;if(y>1.1)d=Math.max(d,.17*(1-ss(.008,.03,Math.abs(a-cx)))*ss(1,4,y))}return d};
 b.add('rubble',grid(260,130,(p,q)=>{const a=p*2*PI,h=tp(a),y=y0+(h-y0)*q,r=TR0+.6*Math.max(0,1-(y-y0)/3.2)-td(a,y);return[Math.cos(a)*r,y,Math.sin(a)*r,-a*TR0,y]}));
 if(D<2){b.add('ashlar',B.arc(TR0-.3,TR0+.12,4.7,4.9,0,PI*2,48),.95);for(let i=0;i<22;i++){b.push(at(0,0,0,i/22*PI*2));b.add('ashlar',B.extr(B.poly([[TR0-.1,HT-.7],[TR0+.16,HT-.5],[TR0+.36,HT-.08],[TR0+.36,HT],[TR0-.1,HT]]),.28).translate(0,0,-.14),.98);b.pop()}
  const R=TR0+.36;b.add('ashlar',B.arc(TR0-.6,R+.05,HT,HT+.14,0,PI*2,56),.97);b.add('plank',B.disc(TR0,HT+.1));const n=9;for(let i=0;i<n;i++){const a=i/n*PI*2+.18,W=.6*2*PI/n;const g=D===1&&(i===2||i===3);b.add('rubble',B.arc(R-.48,R,HT+.14,HT+(g?.6:.95),a,a+2*PI/n,4));if(g){for(let k=0;k<4;k++)stone(Math.cos(a+W*rnd())*(R-.25),HT+.66,Math.sin(a+W*rnd())*(R-.25),.24);continue}b.add('rubble',B.arc(R-.48,R,HT+.95,HT+1.8,a,a+W,4),rnd(.95,1.05));b.add('ashlar',B.arc(R-.54,R+.07,HT+1.8,HT+1.93,a-.015,a+W+.015,4),.98)}}
 else{b.add('rubble',grid(160,8,(p,q)=>{const a=-p*2*PI,h=tp(((a%(2*PI))+2*PI)%(2*PI));const r=TR0-q*.85;return[Math.cos(a)*r,h+nz(Math.cos(a)*r*3,Math.sin(a)*r*3,12)*.4*ss(0,.3,q),Math.sin(a)*r,a*TR0*.6+h,q]}),.92);b.add('rubble',grid(80,20,(p,q)=>{const a=-p*2*PI,h=tp(((a%(2*PI))+2*PI)%(2*PI));const y=2.4+(h-2.4)*q;return[Math.cos(a)*(TR0-.85),y,Math.sin(a)*(TR0-.85),a*TR0,y]}),.7);b.add('plank',B.disc(TR0-.8,D===3?3.6:5.8),.7);
  // stehengebliebener Zinnenkranz hinten
  const R=TR0+.36,n=9;for(let i=0;i<n;i++){const a=i/n*PI*2+.18,W=.6*2*PI/n;if(tp(a)<HT-.02||tp((a+W)%(2*PI))<HT-.02)continue;b.add('ashlar',B.arc(TR0-.6,R+.05,HT,HT+.14,a,a+2*PI/n,5),.97);b.add('rubble',B.arc(R-.48,R,HT+.14,HT+.95,a,a+W*1.2,4));if(i%2||D===2)b.add('rubble',B.arc(R-.48,R,HT+.95,HT+1.75,a,a+W,4))}
  for(let i=0;i<5;i++){const a=.4+i*.5;b.add('oak',beam(V(Math.cos(a)*1.2,tp(a)-.7-rnd(.6),Math.sin(a)*1.2),V(Math.cos(a+.3)*(2.3+rnd(.7)),tp(a)-.2+rnd(-.8,.7),Math.sin(a+.3)*(2.3+rnd(.7))),.16),.75)}}
 for(const[a,y]of[[1.62,2.9],[.75,6.4]])if(tp(a)>y+1&&!(D>1&&y<4)){b.push(at(0,0,0,-a+PI/2));A.slit(b,0,y,TR0+.06,0,1.05);b.pop()}
 if(D<2){b.push(at(0,HT,0));A.flagpole(b,'binsenfurt',3.5,2.3,1.7,1.4);b.pop()}b.pop();
 // Schutt am Fuss
 reseed(40+D);const heap=(cx,cz,rx,rz,h,n,s0=.14,s1=.42)=>{if(h>.3)b.add('rubble',grid(60,20,(p,q)=>{const a=-p*2*PI,X=Math.cos(a)*q*rx,Z=Math.sin(a)*q*rz;return[cx+X,h*Math.pow(1-q*q,1.25)*(1+nz(X*2,Z*2,10)*.9)-.12,cz+Z,X,Z]}),.78);for(let i=0;i<n;i++){const a=rnd(2*PI),q=Math.pow(rnd(),.65)*1.15;const s=rnd(s0,s1)*(q>.95?.7:1);stone(cx+Math.cos(a)*q*rx,Math.max(.02,h*Math.pow(Math.max(0,1-q*q),1.25))+s*.18,cz+Math.sin(a)*q*rz,s,rnd()<.45?'rubble':'ashlar')}};
 if(D===1){heap(1.2,1.9,2.2,.7,.05,26,.1,.3);heap(-4.2,3.4,1.2,.5,.05,12,.1,.26)}
 if(D===2){heap(gx,2.1,2.7,1.5,.8,130);heap(-3.6,3.2,2.3,1.3,.7,90)}
 if(D===3){heap(gx,.9,3.0,3.9,1.55,330,.15,.5);heap(-3.5,3.5,2.9,1.9,1.15,170,.15,.46)}
 if(D>1)for(let i=0;i<(D===3?7:3);i++){const u=gx+rnd(-2,2),v=2+rnd(-.4,1.8);b.add('oak',beam(V(u,.3+rnd(.7),v),V(u+rnd(-1.6,1.6),.4+rnd(1.2),v+rnd(-1.2,1.2)),.15),.75)}
 b.pop();dirt(x,z-2.2,9.5,4.6,0,DMG?.95:.6);
 // Massstab: Posten vor der Mauer
 if(D===0){pig('standSpear',-3.4,-2.9,PI+.3);pig('leanSpear',2.0,-2.7,PI-.2)}if(D===1)pig('pike2',-4.6,-3.4,PI-.2)}
// --- Brand ---
var FH=[[7.4,1.2],[-7.4,1.4]];
function fireScene(){const HO={L:7.4,W:5.4,h1:2.5,roof:'thatch',rise:3.6,door:true};const V0=[];
 FH.forEach(([u,v],k)=>{const[x,z]=ST(u,v),y=hf(x,z)-.05;reseed(31);const mark0=new Map([...b.m].map(([n,e])=>[n,e.p.length]));const M4=at(x,y,z,PI+(k?.22:-.2));b.push(M4);A.house(b,HO);b.pop();const inv=M4.clone().invert(),p=V(0,0,0);
  // Verkohlen und Durchbrennen; lokale Achsen: x First, y Hoehe, z zur Kamera
  for(const[n,e]of b.m){const s=mark0.get(n)||0;const roof=n==='thatch'||n==='straw';for(let i=s;i<e.p.length;i+=9){p.set((e.p[i]+e.p[i+3]+e.p[i+6])/3,(e.p[i+1]+e.p[i+4]+e.p[i+7])/3,(e.p[i+2]+e.p[i+5]+e.p[i+8])/3).applyMatrix4(inv);const nn=fbm(p.x*.7+40,p.y*.7+p.z*.4+40,0,4,3)-.5;
    let ch=0,hole=0;if(k===0){const d=Math.hypot((p.x-1.0)/2.5,(p.y-5.1)/1.5,(p.z-.9)/1.9)+nn*1.1;ch=roof?1-ss(.75,1.45,d):0;hole=roof&&d<.5&&p.z>-.1}
    else{ch=roof?.55+.45*ss(.0,.2,nn+.22):ss(2.0,3.3,p.y+nn*1.6)*.9;hole=roof&&p.z>.25&&p.y<5.75&&Math.hypot((p.x-.2)/2.1,(p.y-4.5)/1.15)+nn*.7<1}
    if(hole){for(let j=0;j<9;j++)e.p[i+j]=e.p[i+j%3];continue}
    for(let j=0;j<9;j+=3){const c=1-ch*.93;e.c[i+j]=e.c[i+j]*c;e.c[i+j+1]=e.c[i+j+1]*c*(1-.08*ch);e.c[i+j+2]=e.c[i+j+2]*c*(1-.1*ch)}}}
  // Sparren
  b.push(M4);const w=HO.W/2+.1,t0=.45+HO.h1,tt=t0+HO.rise;for(let q=-3.4;q<=3.41;q+=.68){if(k===0&&Math.abs(q-1.2)>1.7)continue;for(const s of[-1,1]){const cut=1;b.add('oak',beam(V(q,t0,s*w),V(q,t0+(tt-t0)*cut,s*w*(1-cut)),.13),k?.16:.3)}}b.add('oak',beam(V(-3.6,tt,0),V(3.6,tt,0),.15),k?.14:.6);
  if(k){b.add('oak',box(7,.1,5,0,3.02,0),.07);for(let i=0;i<2;i++)b.add('oak',beam(V(-1.2+i*1.2,3.0,rnd(-1,1)),V(-1.5+i*1.1+rnd(-1,1),4+rnd(1),rnd(-2,2)),.14),.12);}b.pop();
  V0.push({x,y,z,k,ry:PI+(k?.22:-.2)})});
 volume(V0);
 for(const[q,i,c,y,d]of[[V0[0],90,'#ff8a30',5.6,16]]){const f=V(1.1*(q.k?0:1),y,q.k?3.4:2.6).applyMatrix4(at(q.x,q.y,q.z,q.ry));const l=new THREE.PointLight(c,i*.55,d,1.8);l.position.copy(f);G.add(l)}
 // Brunnen, Kette zum beginnenden Brand
 {const[x,z]=ST(-1.3,-8.6);b.push(at(x,hf(x,z)-.03,z,.3,1.1));A.well(b);b.pop()}
 const A0=[-.0,-8.2],E0=[6.0,-4.4],n=5,dx=E0[0]-A0[0],dz=E0[1]-A0[1];const face=Math.atan2(dx,dz);// Kette laeuft nach +x
 ['passL','passR','passW','passR','passL'].forEach((p,i)=>{const t=(i+.45)/n;const side=Math.atan2(-dz,dx)+PI;pig(p,A0[0]+dx*t,A0[1]+dz*t,side+rnd(-.12,.12),{k:1.4,plain:1,coat:['#6a5238','#5b5a42','#7c5a48','#74603f','#4d5558'][i],hood:p==='passW'?'#b9ad92':undefined,seed:i+3})});
 pig('throwB',6.9,-3.5,.05,{plain:1,coat:'#6d6750',seed:21});pig('runBare',8.6,-6.9,-1.9,{seed:9,plain:1,coat:'#6a4a3a'});pig('call',-3.7,-5.6,-.25,{seed:11});pig('womanStand',-6.2,-7.6,.25,{plain:1,coat:'#5c4437',hood:'#b9ad92',seed:14});pig('leaveW',-8.2,-6.9,2.6,{plain:1,coat:'#56603f',hood:'#8f7c58',seed:15});
 {const[x,z]=ST(9.6,-4.4);b.push(at(x,hf(x,z),z,.4));for(let i=0;i<4;i++)A.barrel(b,i%2*.8,0,Math.floor(i/2)*.8,1.1);b.pop()}
 for(const[u,v]of FH)dirt(SX+u,SZ+v-1.2,6.6,5.2,0,.9);dirt(SX+2.6,SZ-6.4,6.4,2.2,.5,.8)}
function volume(H){const c=H.map(q=>new THREE.Vector4(q.x,q.y,q.z,q.ry));const dt=new THREE.WebGLRenderTarget(Math.round(W*SS),Math.round(H_()*SS),{});dt.depthTexture=new THREE.DepthTexture(dt.width,dt.height,THREE.FloatType);
 const g=new THREE.BoxGeometry(44,26,26);g.translate(SX-4,14,SZ+3);
 const m=new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthTest:false,depthWrite:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{dt:{value:dt.depthTexture},res:{value:new THREE.Vector2(dt.width,dt.height)},ipm:{value:new THREE.Matrix4()},jt:{value:0},h0:{value:c[0]},h1_:{value:c[1]},sun:{value:sunDir}},vertexShader:`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D dt;uniform vec2 res;uniform mat4 ipm;uniform float jt;uniform vec4 h0,h1_;uniform vec3 sun;varying vec3 vP;${NOI}
 vec3 loc(vec3 p,vec4 h){vec3 d=p-h.xyz;float c=cos(h.w),s=sin(h.w);return vec3(d.x*c-d.z*s,d.y,d.x*s+d.z*c);}
 float fb(vec3 p){return n3(p)*.5+n3(p*2.03+7.)*.27+n3(p*4.1+3.)*.15+n3(p*8.3)*.08;}
 // Rauchdichte: Fahne steigt auf und treibt nach links ab
 float smoke(vec3 p,out float dk){dk=0.;float s=0.;
  {vec3 l=loc(p,h0);float t=l.y-4.9;if(t>0.){vec2 dr=vec2(1.2+t*.42+t*t*.012,.9-t*.05);float w=1.0+t*.24;float d=length((l.xz-dr)*vec2(1.,1.))/w;float n=fb(vec3(l.x*.55,l.y*.42-1.,l.z*.55)*1.5+11.);s+=smoothstep(1.15,.15,d+(n-.5)*2.3)*smoothstep(0.,.9,t)*exp(-t*.06)*.85;}}
  {vec3 l=loc(p,h1_);float t=l.y-4.3;if(t>0.){vec2 dr=vec2(.2+t*.46+t*t*.010,-.2-t*.06);float w=.9+t*.17;float d=length((l.xz-dr)*vec2(.86,1.15))/w;float n=fb(vec3(l.x*.40,l.y*.32-3.,l.z*.40)*1.35+5.);float q=smoothstep(1.12,.25,d+(n-.5)*2.4)*smoothstep(.1,1.2,t)*exp(-t*.13)*.17;s+=q;}}
  return s;}
 // Flammen: nach oben gezogene Zungen auf der Dachflaeche
 float tongue(vec3 l,float base,float hgt,float rad){float t=(l.y-base)/hgt;if(t<-.25||t>1.25)return 0.;vec3 q=vec3(l.x*1.55,l.y*.62,l.z*1.55);q.xz+=(vec2(n3(q*1.3+3.),n3(q*1.3+17.))-.5)*1.1*max(t,0.);float n=n3(q)*.55+n3(q*2.2+5.)*.30+n3(q*4.6)*.15;return smoothstep(0.,.32,n*rad-.30-max(t,0.)*.42)*smoothstep(-.22,.04,t);}
 float flame(vec3 p){float f=0.;
  {vec3 l=loc(p,h0);float d=length((l.xz-vec2(1.05,.95))/vec2(1.9,1.1));if(d<1.5)f+=tongue(l,4.35,3.2,1.42*smoothstep(1.35,.4,d));}
  return f;}
 vec3 ramp(float x){return mix(mix(vec3(2.6,.30,.03),vec3(6.6,1.55,.13),smoothstep(.0,.5,x)),vec3(10.,4.1,.70),smoothstep(.45,1.1,x));}
 void main(){vec2 uv=gl_FragCoord.xy/res;float z=texture2D(dt,uv).x;vec4 wp=ipm*vec4(uv*2.-1.,z*2.-1.,1.);wp/=wp.w;vec3 ro=cameraPosition,rd=normalize(vP-ro);float tm=min(length(vP-ro),length(wp.xyz-ro));
  vec3 inv=1./rd,a=(vec3(${(SX-26).toFixed(1)},1.,${(SZ-10).toFixed(1)})-ro)*inv,b=(vec3(${(SX+18).toFixed(1)},27.,${(SZ+16).toFixed(1)})-ro)*inv;vec3 mn=min(a,b);float t0=max(max(mn.x,mn.y),max(mn.z,0.));
  float st=.26;float t=t0+st*fract(jt+h1(vec3(gl_FragCoord.xy,1.)));vec3 col=vec3(0.);float T=1.;
  for(int i=0;i<110;i++){if(t>tm||T<.01)break;vec3 p=ro+rd*t;float dk;float s=smoke(p,dk);float f=flame(p);
   if(s>.002){float d2;float sh=smoke(p+sun*.9,d2)*.9+smoke(p+sun*2.4,d2)*1.5;float up=smoke(p+vec3(0.,1.3,0.),d2);vec3 al=mix(vec3(.40,.385,.365),vec3(.135,.12,.11),clamp(dk/max(s,.001),0.,1.));vec3 L=vec3(3.0,2.75,2.35)*exp(-sh*1.25)+vec3(.62,.74,.92)*(.35+.65*exp(-up*1.1));
     vec3 l1=loc(p,h1_);L+=vec3(9.,2.4,.45)*exp(-max(0.,l1.y-4.6)*.62)*dk*1.1;float q=1.-exp(-s*st*2.1);col+=T*q*al*L;T*=1.-q;}
   if(f>.01){float q=1.-exp(-f*st*2.6);col+=T*q*ramp(f)*.44;T*=1.-q*.72;}t+=st;}
  gl_FragColor=vec4(col,1.-T);}`});
 const me=new THREE.Mesh(g,m);me.frustumCulled=false;me.renderOrder=50;G.add(me);VOL={me,m,dt}}
const H_=()=>H;
function volPre(k){VOL.me.visible=false;const s=R.shadowMap.autoUpdate;R.setRenderTarget(VOL.dt);R.setClearColor(0,1);R.clear();S.overrideMaterial=null;R.render(S,cam);VOL.me.visible=true;cam.updateMatrixWorld();VOL.m.uniforms.ipm.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).invert();VOL.m.uniforms.jt.value=(k*.61803)%1}
// --- Verwundete ---
function wounded(){const o={house:'binsenfurt'};
 // gestuetzter Mann mit Helfer
 {const m=pig('hurtWalk',-3.0,-2.6,PI-.42,{...o,seed:31,hose:'#5d5747'});const q=V(.47,0,.0).applyMatrix4(m);PP.put('helpWalk',at(q.x,hf(q.x,q.z)-.02,q.z,PI-.42,1.4),{...o,seed:44})}
 // Sitzende auf Stamm und Fass, Helfer kniet
 const seat=(p,u,v,a,s)=>{const m=pig(p,u,v,a,{...o,seed:s});b.push(m);b.push(at(0,0,-.12,.12));A.log(b,0,-.02,0,1.7,.21);b.pop();b.pop();return m};
 const m1=seat('hurtSit',1.1,-1.6,PI-.15,52);{const q=V(.16,0,1.22).applyMatrix4(m1);PP.put('tend',at(q.x,hf(q.x,q.z)-.02,q.z,-.15,1.4),{...o,plain:1,coat:'#7a7358',hood:'#6e5b3c',seed:63})}
 const m2=seat('hurtSit2',4.1,-.5,PI+.25,57);{const q=V(-.72,0,.62).applyMatrix4(m2);PP.put('cup',at(q.x,hf(q.x,q.z)-.02,q.z,PI+.25+PI-.9+.05,1.4),{...o,plain:1,coat:'#56603f',hood:'#b9ad92',seed:66})}
 // uebriger Trupp, geordnet dahinter
 [['pike',-4.7,2.3,.1],['pike2',-3.3,2.5,-.1],['pike2',-1.9,2.2,.05],['pike',-.5,2.4,-.05],['pike2',-4.1,4.2,-.05],['pike',-2.7,4.4,.08],['pike',-1.3,4.1,-.1],['pike2',.1,4.3,.05]].forEach(([p,u,v,d],i)=>pig(p,u,v,PI+d,{...o,seed:71+i*9}));
 const bm=pig('standardK',-6.2,2.0,PI-.05,{...o,seed:5});bannerAt(bm,'binsenfurt',6,2.1,1.95,1.2,PI*0+.2);
 // Gepaeck: Eimer, Schilde, Karren
 {const[x,z]=ST(6.6,2.4);b.push(at(x,hf(x,z),z,PI/2+.5,1.4));A.cart(b,false);for(let i=0;i<3;i++)A.barrel(b,-.25+i%2*.5,.78,-.9+i*.75,.75);A.crate(b,.1,.78,1.0,.6);b.pop()}{const[x,z]=ST(2.75,-2.2);b.push(at(x,hf(x,z),z,.3,1.2));A.barrel(b,0,0,0,.62);b.pop()}
 dirt(SX+1.5,SZ-1.2,6.5,3.2,0,.6)}
// --- Sechs Truppenarten ---
function six(){const o={house:'binsenfurt'};const G6=[['pioneer','pioneer2'],['pike','pike2'],['squire','squire2'],['bowWait','bowReach'],['restD','restA','restC','restB'],['horse0']];
 const X=[8.3,5.35,2.4,-.55,-3.6,-7.75];G6.forEach((g,k)=>{const H=k===5;for(let r=0;r<(H?2:3);r++)for(let c=0;c<2;c++){const p=H?'horse0':g[(r*3+c)%g.length];pig(p,X[k]-(c-.5)*(H?2.1:1.32)+rnd(-.05,.05),r*(H?3.6:1.85)+rnd(-.06,.06)+(H?.3:0),PI-.22+rnd(-.07,.07),{...o,k:1.4*rnd(.98,1.03),seed:200+k*37+r*11+c*5,...(H?{horse:[[1.25,1.1,.95],[.55,.48,.42],[.9,.75,.62],[1.7,1.6,1.4]][r*2+c]}:{})})}})}
function hang(bn){b.push(at(-36,L.plate(-36,-17),-17,.08));b.push(at(0,0,0,PI/2));b.add('oak',box(4.6,.16,.16,-.4,17.7,5.25));for(const s of[-2.2,1.4])b.add('oak',beam(V(s,17.7,4.75),V(s,17.7,5.3),.14));for(const s of[-1.9,-.4,1.1])b.add('rope',beam(V(s,17.75,5.27),V(s,17.35,5.27),.05));b.add(bn,grid(30,30,(u,v)=>[-2.35+u*3.9,17.4-v*4.9,5.22+.10*Math.sin(u*8+1)*(.25+v)+.10*v*Math.sin(v*5),u,1-v]));b.pop();b.pop();}
// ---------- Sieg ----------
function win(){M.tile=M.shingle;hang('bn_binsenfurt');const o={house:'binsenfurt'},K=1.3;reseed(12);const rd=[[7,-9],[13,-9],[20,-9],[27,-8.6],[34,-8.2],[44,-6],[56,-3]];
 const P=(s,u)=>{for(let i=0,a=0;i<rd.length-1;i++){const p=rd[i],q=rd[i+1],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(a+l>s||i===rd.length-2){const t=(s-a)/l,dx=(q[0]-p[0])/l,dz=(q[1]-p[1])/l;return[p[0]+dx*l*t-dz*u,p[1]+dz*l*t+dx*u,Math.atan2(-dx,-dz)]}a+=l}};
 const put=(p,s,u,oo={})=>{const[x,z,a]=P(s,u);const m=at(x,hf(x,z)-.02,z,a+(oo.d||rnd(-.05,.05)),(oo.k||K));PP.put(p,m,{...o,seed:Math.round(s*17+u*31+400)&1023,...oo});return m};
 // Torwache, Leute am Weg
 const Q0=(p,x,z,a,oo={})=>PP.put(p,at(x,hf(x,z)-.02,z,a,K*rnd(.96,1.03)),{...o,seed:Math.round(x*13+z*7+500)&1023,...oo});
 Q0('restA',17.4,-5.6,PI/2+.1);Q0('restD',17.4,-12.4,PI/2-.1);
 // Banner auf dem Markt, davor vier Mann Wache
 {const x=37.2,z=-6.6,y=hf(x,z);b.push(at(x,y,z));b.add('ashlar',cyl(.75,.68,.45,0,-.1,0,8),.95);b.add('ashlar',cyl(.5,.46,.3,0,.35,0,8),1.02);b.push(at(0,.6,0,.75));A.flagpole(b,'binsenfurt',7.4,3.8,3.3,1.4);b.pop();b.pop()}
 [['restA',35.2,-5.6,.75],['restD',39.0,-5.2,.75],['restB',34.6,-8.3,.9],['restC',40.4,-7.6,.6]].forEach(q=>Q0(...q));
 // Haendler und Kaeufer an den Staenden, Karren mit Ware
 const C=['#5c4437','#6a5238','#56603f','#4d5558','#7c7a58','#74603f','#8a5a44','#6d6750'];
 [['talk',33.4,-14.2,.1],['womanStand',36.6,-14.4,.2],['talk',41.6,-13.7,.4],['womanStand',32.6,-10.8,PI+.1],['basket',34.3,-10.6,PI-.3],['talk',37.4,-10.6,PI+.3],['womanStand',40.6,-9.9,PI+.3],['basket',42.6,-10.0,PI+.7],['sack',30.2,-9.6,1.2],['carryB',44.6,-8.2,-1.2],['womanStand',43.0,-3.4,-.9],['talk',42.0,-2.9,1.9],['leaveStaff',31.4,-3.8,.9],['basket',46.2,-4.6,-1.9]].forEach(([p,x,z,a],i)=>Q0(p,x,z,a,{plain:1,coat:C[i%8],hood:/woman|basket/.test(p)?['#b9ad92','#a39878'][i%2]:undefined}));
 {const x=46.6,z=-9.6,m=at(x,hf(x,z)+.02,z,-1.9,K);b.push(m);reseed(3);A.cart(b,true);b.pop()}
 for(let i=0;i<4;i++)A.sack(b,38.6+i*.5,hf(38.6,-11.6),-11.6+i%2*.4);for(let i=0;i<3;i++)A.barrel(b,31+i*.85,hf(31,-12.6),-12.2-i%2*.5,1);A.crate(b,43.9,hf(44,-11.6),-11.6,.7);A.crate(b,44.7,hf(44,-11.6),-11.2,.6)}
// ---------- Niederlage ----------
function loss(){const K=1.3;reseed(23);const own={house:'binsenfurt'};const Q0=(p,x,z,a,o={})=>{const m=at(x,hf(x,z)-.02,z,a,K*rnd(.97,1.03));PP.put(p,m,{...own,seed:Math.round(x*13+z*7+700)&1023,...o});return m};
 // Banner des Siegers am Bergfried, an der Mauer herabhaengend
 hang('bn_sturmhut');
 // Zug zum Tor
 const rd=[[9,-9],[2,-11],[-4,-16.2],[-13,-17.4],[-21,-13],[-27,-7],[-33,-5]];const P=(s,u)=>{for(let i=0,a=0;i<rd.length-1;i++){const p=rd[i],q=rd[i+1],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(a+l>s||i===rd.length-2){const t=(s-a)/l,dx=(q[0]-p[0])/l,dz=(q[1]-p[1])/l;return[p[0]+dx*l*t-dz*u,p[1]+dz*l*t+dx*u,Math.atan2(-dx,-dz)]}a+=l}};
 const put=(p,s,u,o={})=>{const[x,z,a]=P(s,u);return Q0(p,x,z,a+rnd(-.12,.12),o)};
 [['leaveK',3,.6],['leaveS',4.6,-.7],['leaveK',6,.8],['leaveS',18.4,.9],['leaveS',19.4,-.7],['leaveW',25.4,.5,{plain:1,coat:'#5c4437',hood:'#b9ad92'}],['leaveStaff',26.8,-.6,{plain:1,coat:'#4d5558'}],['sack',28.0,.7,{plain:1,coat:'#5f5240'}],['leaveW',24,-.7,{plain:1,coat:'#6b5a49',hood:'#8f7c58'}],['leaveK',21,.7],['leaveS',22.6,-.7],['leaveStaff',29.6,-.8,{plain:1,coat:'#6a5238'}],['leaveW',31.2,.4,{plain:1,coat:'#7c5a48',hood:'#b9ad92'}],['sack',32.6,.8,{plain:1,coat:'#5b5a42'}]].forEach(q=>put(...q));
 {const[x,z,a]=P(13.4,0);const m=at(x,hf(x,z)+.02,z,a,K);b.push(m);A.cart(b,true);b.pop();const q=V(0,0,3.05).applyMatrix4(m);PP.put('horse2',at(q.x,hf(q.x,q.z),q.z,a,K*.95),{horse:[.9,.78,.66],seed:3});const l=V(.85,0,4.2).applyMatrix4(m);Q0('lead',l.x,l.z,a,{plain:1})}
 // Wache des Siegers, ruhig
 const E={house:'sturmhut'};[['restA',-28.8,-13.4,.9],['restD',-27.6,-15.2,.9],['pike',-6.8,-20.0,.2],['pike2',-2.6,-19.0,.1],['pike',3.6,-6.4,-2.4],['restB',-17.4,-20,.2]].forEach(([p,x,z,a])=>Q0(p,x,z,a,E));
 // Haeufchen niedergelegter Schilde
 for(const[x,z,r]of[[-24.8,-14.6,.3],[-24.0,-15.1,1.1],[-24.9,-15.6,2.0]]){b.push(at(x,hf(x,z)+.1,z,r,K));b.push(xf(0,0,0,-1.38,0,0));b.add('sh_binsenfurt',A.shieldGeo(.56,.72));b.pop();b.pop()}}

function brothers(){const o={house:'binsenfurt'};const Lx=[['pike',-2.45,.25,.35],['pike2',-1.35,.75,-.2],['stepSpear2',-.35,.1,.5],['pike',2.0,.35,-.4],['pike2',2.95,.8,-.15],['leanSpear',-1.9,-1.35,.2],['pike2',.55,-1.1,-.1],['pike',1.5,-1.3,.1],['pike2',-.75,-1.5,.3]];
 Lx.forEach(([p,x,z,a],i)=>PP.put(p,at(x,0,z,a,.97+.05*((i*7)%5)/4),{...o,seed:11+i*13}));const m=at(1.1,0,.75,.75,1.02);PP.put('standardK',m,{...o,seed:5});{const q=V(-.17,0,.28).applyMatrix4(m);b.push(at(q.x,.02,q.z,-.3,.36));A.flagpole(b,'binsenfurt',11.4,4.2,3.8,.5);b.pop()};
 cam=new THREE.PerspectiveCamera(14,W/H,1,200);cam.position.set(-3,3.4,18.6);cam.lookAt(.2,1.95,0);sunDir=V(-.62,.62,.55).normalize();center=V(0,2,0);ext=10}
