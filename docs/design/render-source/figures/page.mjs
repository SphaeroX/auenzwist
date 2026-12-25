import * as THREE from 'three';import{textures,shieldTex,wear,tx,pn}from'./tex.mjs';import{charge}from'./crest.mjs';
const Q=new URLSearchParams(location.search);const lin=h=>new THREE.Color(h);
const prelude=`uniform sampler2D dT;uniform sampler2D aoT;uniform float dS,dK,dA,uAO,uV,dirt,spO;uniform vec2 uRes;varying vec3 vOP;varying vec3 vON;varying vec3 vWP;uniform mat3 normalMatrix;
float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return nz(p)*.5+nz(p*2.1+3.)*.27+nz(p*4.3+7.)*.15+nz(p*9.1)*.08;}
vec4 dV;vec3 dN;void detail(float s){vec3 n=normalize(vON);vec3 w=pow(abs(n),vec3(9.));w/=w.x+w.y+w.z;vec3 p=vOP*dS;vec4 a=texture2D(dT,p.zy),b=texture2D(dT,p.xz),c=texture2D(dT,p.xy);
vec3 ta=vec3(a.xy*2.-1.,0.)*dK,tb=vec3(b.xy*2.-1.,0.)*dK,tc=vec3(c.xy*2.-1.,0.)*dK;dN=normalize(n+vec3(0.,ta.y,ta.x)*w.x+vec3(tb.x,0.,tb.y)*w.y+vec3(tc.x,tc.y,0.)*w.z);dV=a*w.x+b*w.y+c*w.z;}
`;
export const shared={aoT:{value:null},uAO:{value:0},uRes:{value:new THREE.Vector2()}};
export function patch(m,{tex,scale=4,k=1,ao=.6,va=.3,dirt=0,rough=.15,extra='',sp=1}){const u={dT:{value:tex},dS:{value:scale},dK:{value:k},dA:{value:ao},uV:{value:va},dirt:{value:dirt},spO:{value:sp},...shared};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader='varying vec3 vOP;varying vec3 vON;varying vec3 vWP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 oP=vec4(transformed,1.);vec3 oN=objectNormal;\n#ifdef USE_INSTANCING\noP=instanceMatrix*oP;oN=mat3(instanceMatrix)*oN;\n#endif\nvOP=oP.xyz;vON=oN;vWP=(modelMatrix*oP).xyz;');
 let f=s.fragmentShader;f=f.replace('void main() {',prelude+'void main() {').replace('#include <color_fragment>',`#include <color_fragment>
detail(dS);float cav=mix(1.,smoothstep(.0,.75,dV.z),dA);float big=fb(vOP*3.1+5.);diffuseColor.rgb*=mix(1.,.55+.9*dV.w,uV)*mix(1.,.72+.56*big,uV)*cav;
float dm=dirt*smoothstep(.55,.0,vWP.y+(.35*(fb(vOP*9.)-.5)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.095,.06),dm*.8);float rAdd=(dV.w-.5)*${rough.toFixed(3)}+(big-.5)*${rough.toFixed(3)}+dm*.4;
${extra}
if(uAO>.5)diffuseColor.rgb=vec3(1.);`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+rAdd,.06,1.);')
 .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-dm;if(uAO>.5)metalnessFactor=0.;')
 .replace('#include <normal_fragment_maps>','{vec3 q=normalize(normalMatrix*dN);\n#ifdef DOUBLE_SIDED\nq*=faceDirection;\n#endif\nnormal=q;}')
 .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace(/(getDirectionalLightInfo[\s\S]*?)RE_Direct\((.*?)\);/,'$1{vec3 sv=reflectedLight.directSpecular;RE_Direct($2);if(UNROLLED_LOOP_INDEX==1)reflectedLight.directSpecular=sv;}'))
 .replace('#include <lights_fragment_maps>',THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );','')+`
float gA=uAO>.5?1.:texture2D(aoT,gl_FragCoord.xy/uRes).r;irradiance*=mix(.35,1.,gA);radiance*=spO*cav*clamp(pow(gA,.9)*1.15,.04,1.);`)
 .replace('#include <opaque_fragment>','if(uAO>.5)outgoingLight=reflectedLight.directDiffuse;\n#include <opaque_fragment>');
 s.fragmentShader=f};m.customProgramCacheKey=()=>extra+rough;return m}
const T=textures();
const P=(o,d)=>patch(new THREE.MeshPhysicalMaterial(o),d);
const wool=(c,o={})=>P({color:lin(c),roughness:.92,sheen:.55,sheenRoughness:.55,sheenColor:lin(c).lerp(lin('#ffffff'),.12)},{tex:T.wool,scale:7,k:.55,ao:.35,va:.55,rough:.05,sp:.5,...o});
function capTex(){const W=2420,Hh=1060,c=document.createElement('canvas');c.width=W;c.height=Hh;const x=c.getContext('2d');x.fillStyle='#5e211b';x.fillRect(0,0,W,Hh);
 for(const[z,t,s]of[[-.50,.53,3.7]]){charge(x,'sturmhut',(z+1.36)*1000,t*1000,s*118,true)}
 x.fillStyle='#cfc8b6';x.beginPath();for(let i=0;i<=242;i++){const z=-1.36+i/100;x.lineTo(i*10,(.95+.02*Math.sin(z*3)-.075)*1000)}for(let i=242;i>=0;i--){const z=-1.36+i/100;x.lineTo(i*10,(.95+.02*Math.sin(z*3)-.035)*1000)}x.fill();const t=tx(c);t.repeat.set(1/2.42,-1/1.06);t.offset.set(1.36/2.42,1);return t}
function penTex(){const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle='#5e211b';x.fillRect(0,0,512,256);x.fillStyle='#cfc8b6';x.beginPath();x.moveTo(0,0);for(let i=0;i<4;i++){x.lineTo(110,i*64);x.lineTo(190,i*64+32)}x.lineTo(110,256);x.lineTo(0,256);x.fill();return tx(c)}
const PW=(m)=>P({map:m,color:0xffffff,roughness:.92,sheen:.4,sheenRoughness:.55,sheenColor:lin('#8a4438')},{tex:T.wool,scale:7,k:.5,ao:.35,va:.5,rough:.05,sp:.5,dirt:.5});
// Waffenroecke der Haeuser: Tuchkoordinaten in Metern (x -.6...6, y .25..1.65)
function coatTex(h){const m=900,W=1.2*m,H=1.4*m,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');const Y=y=>(1.65-y)*m;const F={garbenau:'#3a442a',sturmhut:'#5e211b',binsenfurt:'#263a50',quendelstein:'#9d9788'}[h];x.fillStyle=F;x.fillRect(0,0,W,H);
 const band=(y,b,col)=>{x.fillStyle=col;x.fillRect(0,Y(y+b),W,b*m)};const HEM={garbenau:.50,sturmhut:.55,binsenfurt:.62,quendelstein:.45}[h];
 if(h==='garbenau'){band(HEM+.030,.022,'#96702c')}if(h==='binsenfurt'){x.strokeStyle='#bfb9a9';x.lineWidth=.020*m;for(const y of[HEM+.045,HEM+.090]){x.beginPath();for(let i=0;i<=W;i+=4)x.lineTo(i,Y(y)+Math.sin(i/m*6.2832/.12)*.010*m);x.stroke()}}if(h==='quendelstein'){band(HEM+.028,.026,'#24221f')}
 x.globalAlpha=.88;charge(x,h,W/2+(h==='sturmhut'?0:0),Y(h==='quendelstein'?1.205:1.245),(h==='binsenfurt'?.22:.205)*m,false,h==='binsenfurt'?.18*m:0);x.globalAlpha=1;wear(x,W,H,160,31);const t=tx(c);t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.repeat.set(1/1.2,1/1.4);t.offset.set(.5,-.25/1.4);return t}
const HM=()=>{const o={};if(Q.get('s')!=='houses')return o;const L0={garbenau:'#2b3a1c',sturmhut:'#521e19',binsenfurt:'#213346',quendelstein:'#8f897b'},SH={garbenau:'#6d7a4a',sturmhut:'#8a4438',binsenfurt:'#4f6d90',quendelstein:'#ddd6c4'};for(const h in L0){o['coat_'+h]=P({map:coatTex(h),color:0xffffff,roughness:.92,sheen:.35,sheenRoughness:.55,sheenColor:lin(SH[h])},{tex:T.wool,scale:7,k:.55,ao:.35,va:.45,rough:.05,sp:.5,dirt:.5});o['lin_'+h]=wool(L0[h],{dirt:.5});o['shield_'+h]=P({map:shieldTex(h),roughness:.52,clearcoat:.12,clearcoatRoughness:.5},{tex:T.leather,scale:3,k:.10,ao:.1,va:.22,rough:.25})}
 const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle='#263a50';x.fillRect(0,0,512,256);x.strokeStyle='#cfc8b6';x.lineWidth=26;for(const y of[88,168]){x.beginPath();for(let i=-10;i<530;i+=6)x.lineTo(i,y+Math.sin(i/22)*11);x.stroke()}o.pennonB=PW(tx(c));return o};
export const M={
 mail:P({color:lin('#b4b7ba'),metalness:1,roughness:.54},{tex:T.mail,scale:Q.get('s')==='troops'?11:Q.get('s')==='houses'?14:20,k:Q.get('s')==='troops'?.85:1.15,ao:Q.get('s')==='troops'?.72:.88,va:.35,rough:.18,dirt:.35}),
 mailF:P({color:lin('#b0b3b6'),metalness:1,roughness:.56},{tex:T.mail,scale:10.5,k:.85,ao:.75,va:.35,rough:.18,dirt:.35}),
 steel:P({color:lin('#a9adb1'),metalness:1,roughness:.33},{tex:T.steel,scale:3.2,k:.10,ao:.1,va:.45,rough:.32}),
 blade:P({color:lin('#c3c7ca'),metalness:1,roughness:.24},{tex:T.steel,scale:5,k:.03,ao:.05,va:.2,rough:.2,sp:1.25}),
 brass:P({color:lin('#8f7a50'),metalness:1,roughness:.36},{tex:T.steel,scale:4,k:.08,ao:.1,va:.5,rough:.3}),
 dark:P({color:lin('#0b0a09'),roughness:1},{tex:T.wool,sp:0}),
 surcoat:wool('#5e211b',{dirt:.6}),lining:wool('#521e19',{dirt:.5}),
 green:wool('#474c32',{dirt:.4}),blue:wool('#3f474e',{dirt:.4}),brown:wool('#574231',{dirt:.5}),ochre:wool('#7d5f38',{dirt:.4}),grey:wool('#77736a',{dirt:.5}),
 linen:P({color:lin('#b8a987'),roughness:.95,sheen:.2,sheenColor:lin('#fff4dd')},{tex:T.linen,scale:7,k:.5,ao:.3,va:.6,rough:.05,dirt:.6,sp:.4}),
 leather:P({color:lin('#54371f'),roughness:.55},{tex:T.leather,scale:9,k:.4,ao:.45,va:.6,rough:.25,dirt:.3}),
 leatherD:P({color:lin('#3b281c'),roughness:.52},{tex:T.leather,scale:9,k:.4,ao:.4,va:.5,rough:.25}),
 wood:P({color:lin('#7a5836'),roughness:.68},{tex:T.wood,scale:2.2,k:.5,ao:.4,va:.6,rough:.2}),
 skin:P({color:lin('#ffffff'),roughness:.58,vertexColors:true},{tex:T.leather,scale:14,k:.10,ao:.1,va:.15,rough:.1}),
 horse:P({color:lin('#ffffff'),roughness:.55,vertexColors:true,sheen:.3,sheenRoughness:.4,sheenColor:lin('#c9a27c')},{tex:T.hair,scale:4,k:.16,ao:.15,va:.25,rough:.12}),
 hair:P({color:lin('#ffffff'),roughness:.5,vertexColors:true,side:THREE.DoubleSide},{tex:T.hair,scale:4,k:.3,ao:.3,va:.3,rough:.1}),
 eye:P({color:lin('#120b08'),roughness:.08,clearcoat:1},{tex:T.steel,k:0,ao:0,va:0}),
 string:P({color:lin('#c9bb99'),roughness:.8},{tex:T.linen,k:.2}),
 feather:P({color:lin('#d8d2c4'),roughness:.8,side:THREE.DoubleSide},{tex:T.hair,k:.2}),
 caparison:PW(capTex()),pennon:PW(penTex()),saddle:P({color:lin('#6b2620'),roughness:.5},{tex:T.leather,scale:9,k:.4,ao:.4,va:.5,rough:.25}),
 ...HM(),shield:P({map:shieldTex(),roughness:.52,clearcoat:.12,clearcoatRoughness:.5},{tex:T.leather,scale:3,k:.10,ao:.1,va:.22,rough:.25}),
};
export{T,P,lin,wool,charge,wear,tx,pn,patch as patchM};
export async function load(name){const[j,b]=await Promise.all([fetch(`data/${name}.json`).then(r=>r.json()),fetch(`data/${name}.bin`).then(r=>r.arrayBuffer())]);const G=new THREE.Group();for(const m of j){const g=new THREE.BufferGeometry();const at=(k,n)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(b,...m[n[0]]),n[1]));at('position',['P',3]);at('normal',['N',3]);if(m.T)at('uv',['T',2]);if(m.C)at('color',['C',3]);g.setIndex(new THREE.BufferAttribute(new Uint32Array(b,...m.I),1));const mt=M[m.mat];if(!mt)throw Error('Material '+m.mat);const o=new THREE.Mesh(g,mt);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;G.add(o)}return G}
// ---------- Himmel ----------
const skyGLSL=`float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float f2(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n2(p);p=p*2.03+vec2(3.1,1.7);a*=.5;}return s;}
vec3 sky(vec3 d,vec3 sun,float gnd){float y=max(d.y,0.);vec3 c=mix(vec3(.80,.84,.85),vec3(.20,.37,.62),pow(y,.52));c=mix(c,vec3(1.,.93,.80),.35*exp(-y*7.));vec2 q=d.xz/(d.y+.16);float cl=smoothstep(.50,.80,f2(q*1.1+4.));float sh=f2(q*1.1+4.12);c=mix(c,mix(vec3(1.04,1.02,.98),vec3(.70,.73,.78),smoothstep(.5,.85,sh)),cl*.75*smoothstep(.02,.22,d.y));float s=max(dot(d,sun),0.);c+=vec3(1.,.85,.62)*(pow(s,24.)*.35+pow(s,300.)*1.5);
if(gnd>.5){float e=.012+.05*n2(vec2(atan(d.x,d.z)*7.,1.))+.02*n2(vec2(atan(d.x,d.z)*31.,2.));float t=smoothstep(e,e-.015,d.y);vec3 g=mix(vec3(.10,.115,.055),vec3(.17,.165,.09),smoothstep(0.,-.6,d.y));c=mix(c,g,t);}return c;}`;
export function setup(W,H,sunDir){const r=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});r.setPixelRatio(1);r.setSize(W,H);document.body.appendChild(r.domElement);r.shadowMap.enabled=true;r.shadowMap.type=THREE.BasicShadowMap;r.toneMapping=THREE.NoToneMapping;shared.uRes.value.set(W,H);
 const sc=new THREE.Scene();const skyM=g=>new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sun:{value:sunDir},g:{value:g},uAO:shared.uAO},vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',fragmentShader:'varying vec3 d;uniform vec3 sun;uniform float g,uAO;'+skyGLSL+'void main(){gl_FragColor=vec4(uAO>.5?vec3(1.):sky(normalize(d),sun,g),1.);}'});
 const es=new THREE.Scene();es.add(new THREE.Mesh(new THREE.SphereGeometry(10,64,32),skyM(1)));const pm=new THREE.PMREMGenerator(r);sc.environment=pm.fromScene(es,0,.1,100).texture;sc.environmentIntensity=1.5;
 const sk=new THREE.Mesh(new THREE.SphereGeometry(10,64,32),skyM(0));sk.frustumCulled=false;sk.renderOrder=-10;sc.add(sk);sc.fog=new THREE.FogExp2(new THREE.Color(.74,.81,.84),Q.get('s')==='troops'?.0034:.0045);
 const sun=new THREE.DirectionalLight(new THREE.Color(1,.90,.74),3.9),sl=new THREE.DirectionalLight(0xffffff,1);for(const l of[sun,sl]){l.castShadow=true;l.shadow.mapSize.set(4096,4096);l.shadow.bias=-.0004;l.shadow.normalBias=.008;sc.add(l,l.target)}
 const hemi=new THREE.HemisphereLight(0x000000,new THREE.Color(.30,.27,.17),1.0);sc.add(hemi);return{r,sc,sun,sl,hemi,sunDir,W,H}}
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
export async function accumulate(X,cam,{n=256,box,lens=.0,focus=6,exposure=1,aoN=64,vig=.18}){const{r,sc,sun,sl,hemi,sunDir,W,H}=X;const o={type:THREE.HalfFloatType,depthBuffer:true},f={type:THREE.FloatType,depthBuffer:false};const A=new THREE.WebGLRenderTarget(W,H,o),S=new THREE.WebGLRenderTarget(W,H,f),Ao=new THREE.WebGLRenderTarget(W,H,f);
 const qs=new THREE.Scene(),qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));q.frustumCulled=false;qs.add(q);const vs='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const addM=new THREE.ShaderMaterial({uniforms:{t:{value:A.texture},w:{value:1}},vertexShader:vs,fragmentShader:'uniform sampler2D t;uniform float w;varying vec2 u;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(12.))*w,1.);}',blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,depthTest:false,depthWrite:false,transparent:true});
 const c0=box.getCenter(new THREE.Vector3()),rad=box.getSize(new THREE.Vector3()).length()/2;for(const l of[sun,sl]){const c=l.shadow.camera;c.left=c.bottom=-rad;c.right=c.top=rad;c.near=.1;c.far=rad*2+30;c.updateProjectionMatrix();l.target.position.copy(c0)}
 const p0=cam.position.clone(),right=new THREE.Vector3(),up=new THREE.Vector3(),fw=new THREE.Vector3();cam.updateMatrixWorld();cam.matrixWorld.extractBasis(right,up,fw);const place=(l,d)=>l.position.copy(c0).addScaledVector(d,rad+15);
 const sT=new THREE.Vector3(0,1,0).cross(sunDir).normalize(),sB=sunDir.clone().cross(sT);const d=new THREE.Vector3();
 const pass=(N,rt,ao)=>{shared.uAO.value=ao?1:0;r.setRenderTarget(rt);r.setClearColor(0,1);r.clear();r.autoClear=true;const si=sun.intensity,hi=hemi.intensity;if(ao){hemi.intensity=0;sun.intensity=0}
  for(let i=0;i<N;i++){const k=i+1;const jx=halton(k,2)-.5,jy=halton(k,3)-.5,lr=lens*Math.sqrt(halton(k,5)),la=halton(k,7)*6.283,dx=lr*Math.cos(la),dy=lr*Math.sin(la);cam.position.copy(p0).addScaledVector(right,dx).addScaledVector(up,dy);cam.updateMatrixWorld();cam.setViewOffset(W,H,jx,jy,W,H);cam.updateProjectionMatrix();cam.projectionMatrix.elements[8]-=cam.projectionMatrix.elements[0]*dx/focus;cam.projectionMatrix.elements[9]-=cam.projectionMatrix.elements[5]*dy/focus;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
   const sr=.016*Math.sqrt(halton(k,11)),sa=halton(k,13)*6.283;d.copy(sunDir).addScaledVector(sT,sr*Math.cos(sa)).addScaledVector(sB,sr*Math.sin(sa)).normalize();place(sun,d);
   const y=(i+.5)/N,ph=i*2.399963+.3,rr=Math.sqrt(1-y*y);d.set(rr*Math.cos(ph),y,rr*Math.sin(ph));place(sl,d);if(ao){sl.color.set(1,1,1);sl.intensity=2*Math.PI/ Math.PI*Math.PI/Math.PI*.5*2}else{const sd=Math.max(d.dot(sunDir),0),g=Math.pow(y,.52);sl.color.setRGB(.86-.42*g+.5*sd**6,.88-.32*g+.42*sd**6,.90-.12*g+.30*sd**6);sl.intensity=2*Math.PI*.95}
   r.setRenderTarget(A);r.render(sc,cam);r.autoClear=false;addM.uniforms.w.value=1/N;q.material=addM;r.setRenderTarget(rt);r.render(qs,qc);r.autoClear=true}sun.intensity=si;hemi.intensity=hi;shared.uAO.value=0};
 const bl=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);bl.needsUpdate=true;shared.aoT.value=bl;pass(aoN,Ao,true);shared.aoT.value=Ao.texture;pass(n,S,false);
 const dbg=Q.get('dbg');q.material=new THREE.ShaderMaterial({uniforms:{t:{value:dbg==='ao'?Ao.texture:S.texture},e:{value:dbg==='ao'?1:exposure},v:{value:vig},px:{value:new THREE.Vector2(1/W,1/H)}},vertexShader:vs,fragmentShader:`uniform sampler2D t;uniform float e,v;uniform vec2 px;varying vec2 u;vec3 fit(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
 void main(){vec3 c=texture2D(t,u).rgb;vec3 bl=(texture2D(t,u+px*vec2(1,0)).rgb+texture2D(t,u-px*vec2(1,0)).rgb+texture2D(t,u+px*vec2(0,1)).rgb+texture2D(t,u-px*vec2(0,1)).rgb)*.25;c=max(vec3(0.),c+(c-bl)*.35);vec2 q=u-.5;c*=e*(1.-v*dot(q,q)*2.);
 c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c/.6;c=fit(c);c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c,1.);}`,depthTest:false});r.setRenderTarget(null);r.render(qs,qc)}
export{THREE,Q,skyGLSL};
