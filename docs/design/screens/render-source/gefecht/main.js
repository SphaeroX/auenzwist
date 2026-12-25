import * as THREE from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import * as PP from './people.js';import {capeTex,pennTex,makeTextures,heraldTex,leafTex,fbm,ss,rng,HOUSE} from './tex.js';
import * as B from './build.js';import * as A from './arch.js';import * as F from './figures.js';import * as L from './land.js';
const {V,at,xf,Bag,rnd,reseed,box,block,beam,grid,tube,ball,cyl}=B;const PI=Math.PI;
const Q=new URLSearchParams(location.search),MODE=Q.get('scene')||'world',W=+(Q.get('w')||1600),H=+(Q.get('h')||900),N=+(Q.get('n')||64),SS=+(Q.get('ss')||1.5);const BLD=MODE.startsWith('b_')||MODE==='fig'||MODE==='sheet'||MODE==='parts';const SG=MODE==='siege',RT=Q.get('rt')==='1',GAME=Q.get('g')==='1',MK=/^(dmg\d|fire|wound|six)$/.test(MODE),WIN=MODE==='win',LOSS=MODE==='loss',HB=LOSS?'sturmhut':'binsenfurt',TR=MODE==='troops'||MK,LE=MODE==='letter',NW=TR||LE;A.CFG.sh='binsenfurt';if(NW)L.FIELDS[4].x=9999;L.SIEGE.on=SG;
const T0=performance.now();const log=m=>console.log(((performance.now()-T0)/1000).toFixed(1)+'s '+m);
const R=new THREE.WebGLRenderer({powerPreference:Q.get('pp')||'high-performance',antialias:RT,preserveDrawingBuffer:true,alpha:true});R.setPixelRatio(1);R.setSize(W,H);document.body.appendChild(R.domElement);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.toneMapping=RT?THREE.ACESFilmicToneMapping:THREE.NoToneMapping;R.toneMappingExposure=.79;R.outputColorSpace=RT?THREE.SRGBColorSpace:THREE.LinearSRGBColorSpace;if(RT)THREE.ShaderChunk.colorspace_fragment+='\n{vec3 c_=gl_FragColor.rgb;c_=clamp((c_-.035)*1.05,0.,1.);gl_FragColor.rgb=mix(c_,c_*c_*(3.-2.*c_),.38);}';if(RT)B.THATCH.k=.12;
const S=new THREE.Scene();const FOGC=new THREE.Color(.60,.69,.76);if(!BLD)S.fog=new THREE.FogExp2(FOGC,SG?.0017:.00125);
// ---------- Himmel fuer Spiegelungen ----------
const skyF=`vec3 sky(vec3 d){float h=max(d.y,0.);vec3 c=mix(vec3(.80,.84,.86),vec3(.26,.43,.68),pow(h,.55));vec2 p=d.xz/(d.y+.25)*1.6;float n=0.,a=.5;for(int i=0;i<5;i++){vec2 i2=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define HH(q) fract(sin(dot(q,vec2(12.98,78.23)))*43758.5)
n+=a*mix(mix(HH(i2),HH(i2+vec2(1,0)),f.x),mix(HH(i2+vec2(0,1)),HH(i2+vec2(1,1)),f.x),f.y);p*=2.1;a*=.5;}return mix(c,vec3(1.05,1.03,1.),smoothstep(.45,.75,n)*.75);}`;
const skyM=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 v;${skyF}void main(){vec3 d=normalize(v);vec3 c=d.y<-.02?vec3(.20,.21,.13):sky(d);gl_FragColor=vec4(c,1.);${RT?'\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n':''}}`});
const skyMesh=new THREE.Mesh(new THREE.SphereGeometry(900,40,24),skyM);{const e=new THREE.Scene();e.add(new THREE.Mesh(new THREE.SphereGeometry(50,40,24),skyM));const sun=new THREE.Mesh(new THREE.SphereGeometry(3,16,12),new THREE.MeshBasicMaterial({color:new THREE.Color(40,36,30)}));sun.position.set(-22,27,25);e.add(sun);const pm=new THREE.PMREMGenerator(R);S.environment=pm.fromScene(e,.01,.1,100).texture}
S.environmentIntensity=1;if(!BLD)S.add(skyMesh);
// ---------- Materialien ----------
const T=makeTextures();log('tex');await PP.loadPeople();log('figuren');
const NOI=`float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}float f3(vec3 p){return n3(p)*.5+n3(p*2.1)*.27+n3(p*4.3)*.15+n3(p*8.7)*.08;}`;
if(RT)L.SIEGE.st=1;const NOIR=RT?NOI.replace(/return n3\(p\)\*\.5[^;]*;/,'return n3(p)*.62+n3(p*2.7)*.38;'):NOI;
function patch(m,body,extraV='',extraVd=''){m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;'+(SG?'varying float vMd;':'')+extraVd).replace('#include <begin_vertex>',`#include <begin_vertex>
vec4 wp_=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp_=instanceMatrix*wp_;
#endif
vWP=(modelMatrix*wp_).xyz;`+(SG?`
#ifdef USE_INSTANCING
vMd=smoothstep(.95,.05,transformed.y);
#else
vMd=0.;
#endif
`:'')+extraV);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;'+(SG?'varying float vMd;':'')+NOIR+extraVd).replace('#include <color_fragment>','#include <color_fragment>\n'+body)
 .replace('#include <normal_fragment_begin>',m.userData.flat?THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'):'#include <normal_fragment_begin>')};m.customProgramCacheKey=()=>body+extraV+(m.userData.flat||'');return m}
const wea=k=>RT?`float mm=n3(vWP*vec3(.7,.44,.7));diffuseColor.rgb*=mix(1.,.62+.76*mm,${k});`:`float mm=f3(vWP*vec3(.35,.22,.35));float st=f3(vWP*vec3(1.8,.16,1.8));diffuseColor.rgb*=mix(1.,.62+.76*mm,${k})*mix(1.,.72+.56*st,${k}*.8);${SG?'{float q_=vMd*smoothstep(.25,.62,f3(vWP*6.)+vMd*.35);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.080,.048),q_*.85);}':''}`;
const std=(t,o={},w=.8,env=0)=>patch(new THREE.MeshStandardMaterial({...(t||{}),vertexColors:true,side:THREE.DoubleSide,envMapIntensity:env,roughness:1,...o}),wea(w.toFixed(2)));
const M={rubble:std(T.rubble,{},.9),ashlar:std(T.ashlar,{},.7),plaster:std(T.plaster,{},.75),oak:std(T.oak),plank:std(T.plank),shingle:std(T.shingle,{},.7),tile:std(T.tile,{},.7),thatch:std(T.thatch,{},.6),cobble:std(T.cobble,{},.6),rock:std(T.rock,{},.8),
 mail:std(T.mail,{metalness:.35,color:'#d6dadc'},.2,.75),steel:std(T.steel,{metalness:.9,color:'#d9dcde'},.3,1.15),iron:std(T.steel,{metalness:.5,color:'#6d6f70'},.3,.6),brass:std(T.steel,{metalness:.85,color:'#e0b060'},.2,1),cloth:std(T.cloth,{},.35),gamb:std(T.gamb,{},.3),leather:std(T.leather,{},.2,.25),horse:std(T.leather,{roughness:.8},.25,.35),fur:std(T.leather,{},.2),skin:std(null,{roughness:.6},0,.1),dark:std(null,{color:'#15110d'},0),rope:std(null,{color:'#a08c64'},0),bark:std(T.oak,{color:'#a59c90'}),cut:std(null,{color:'#c9a878'},.2),
 glow:new THREE.MeshBasicMaterial({color:new THREE.Color(5,1.5,.35),side:THREE.DoubleSide})};
for(const h in HOUSE){const t=heraldTex(h,'sh');M['sh_'+h]=patch(new THREE.MeshStandardMaterial({map:t,roughness:.6,side:THREE.DoubleSide,envMapIntensity:.35}),wea('0.20'));M['bn_'+h]=patch(new THREE.MeshStandardMaterial({map:t,roughness:.95,side:THREE.DoubleSide,envMapIntensity:0}),'');const n=T.cloth.normalMap;M['cp_'+h]=patch(new THREE.MeshStandardMaterial({map:heraldTex(h,'cap'),vertexColors:true,roughness:.95,side:THREE.DoubleSide,envMapIntensity:0}),wea('0.20'))}
M.straw=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,side:THREE.DoubleSide,envMapIntensity:0}),wea('0.35'));M.straw.userData.flat=1;M.strawm=std(T.cloth,{color:'#a8905c'},.4);for(const h in HOUSE){M['cr_'+h]=patch(new THREE.MeshStandardMaterial({map:capeTex(h),roughness:.95,side:THREE.DoubleSide,envMapIntensity:0}),wea('0.45'));M['pn_'+h]=patch(new THREE.MeshStandardMaterial({map:pennTex(h),roughness:.95,side:THREE.DoubleSide,envMapIntensity:0}),'')}
const leafM=[0,1].map(k=>{const m=new THREE.MeshStandardMaterial({map:leafTex(k),alphaTest:.42,side:THREE.DoubleSide,vertexColors:true,roughness:.85,envMapIntensity:0});m.userData.flat=1;return patch(m,`diffuseColor.rgb*=.75+.5*n3(vWP*.7);`)});
const leafD=leafM.map(m=>new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:m.map,alphaTest:.42,side:THREE.DoubleSide}));
const grassM=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.95,envMapIntensity:0});grassM.userData.flat=1;patch(grassM,'');
const landM=patch(new THREE.MeshStandardMaterial({...T.ground,vertexColors:true,roughness:1,envMapIntensity:0,normalScale:new THREE.Vector2(.8,.8)}),`{vec3 q=vec3(vWP.x,0.,vWP.z);${RT?'float a=n3(q*3.1),b=n3(q*13.),c=b,d=n3(q*.2);':'float a=n3(q*3.1),b=n3(q*9.7),c=n3(q*27.),d=f3(q*.12);'}vec3 g=diffuseColor.rgb*(.62+.35*a+.28*b+.3*c)*(.8+.4*d);g=mix(g,g*vec3(1.18,1.05,.72),smoothstep(.5,.75,f3(q*.5+7.))*vMask.x);float rk=vMask.y;${RT?'if(rk>.01)':''}{vec3 rp=vWP*vec3(1.1,2.6,1.1);float cr=abs(f3(rp)-.5);vec3 rc=vec3(.36,.32,.25)*(.55+.9*f3(vWP*1.7))*(.45+.55*smoothstep(0.,.045,cr));g=mix(g,rc,rk);}diffuseColor.rgb=g;${SG?`{float md=vMask.w;float hh=mudH(q.xz);vec3 mc=mix(vec3(.070,.049,.030),vec3(.215,.155,.095),clamp(hh*.9+.25+.25*(f3(q*.6)-.5)*2.,0.,1.));mc*=.8+.4*f3(q*7.);float k=md*smoothstep(.18,.5,md+(f3(q*1.3)-.5)*.6);diffuseColor.rgb=mix(diffuseColor.rgb,mc,k);mudK=k;pud=k*smoothstep(.56,.70,f3(vec3(q.x*.3,4.,q.z*.3)))*smoothstep(.55,.25,hh);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.040,.026),pud);}`:''}}`,'\nvMask=mask;','\nvarying vec4 vMask;\n#ifdef USE_MASK\nattribute vec4 mask;\n#endif\n');{const o=landM.onBeforeCompile;landM.onBeforeCompile=s=>{o(s);if(!SG)return;s.fragmentShader=s.fragmentShader.replace('void main() {',`float mudK=0.,pud=0.;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float foot(vec2 p,float s,float o){vec2 c=floor(p/s)+o*17.;vec2 f=fract(p/s)-.5;float r=h2(c);if(r>.72)return 0.;f-=(vec2(h2(c+3.),h2(c+5.))-.5)*.35;float a=1.57+(h2(c+9.)-.5)*1.6;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f*s;float d=length(vec2(f.x/(.048+.016*step(0.,f.y)),f.y/.135));float w=smoothstep(.42,.62,f3(vec3(p*.45,o+5.)));return w*(smoothstep(1.35,.55,d)-.35*smoothstep(.4,0.,abs(d-1.35)));}
float mudH(vec2 p){float h=.55+.9*(f3(vec3(p*1.1,2.))-.5)+.7*(f3(vec3(p*3.7,3.))-.5)+.35*(f3(vec3(p*13.,4.))-.5);h-=.30*foot(p,.44,0.)+.26*foot(p*mat2(.8,.6,-.6,.8)+3.3,.40,1.)+.22*foot(p*mat2(.5,-.866,.866,.5)+7.7,.53,2.);float w=(f3(vec3(p*.35,9.))-.5)*.5;float rz=min(abs(p.y+9.-1.75+w),abs(p.y+9.+1.75+w));float ru=smoothstep(22.,25.,p.x);h-=ru*(.7*smoothstep(.20,.08,rz)-.3*smoothstep(.12,0.,abs(rz-.28)));return h;}\nvoid main() {`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n{vec2 p=vWP.xz;float e=.025;float a=mudH(p),bx=mudH(p+vec2(e,0.)),bz=mudH(p+vec2(0.,e));vec3 g=vec3(bx-a,0.,bz-a)/e*.075*mudK*(1.-pud);normal=normalize(mix(normal,normalize(mat3(viewMatrix)*vec3(0.,1.,0.)),pud)-mat3(viewMatrix)*g);}`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.62,mudK),.12,pud);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{vec3 wn=vec3(0.,1.,0.);vec3 vv=normalize(cameraPosition-vWP);float fr=.03+.97*pow(1.-max(vv.y,0.),5.);totalEmissiveRadiance+=pud*fr*vec3(.55,.62,.68)*.8;}')}}
landM.defines={...(landM.defines||{}),USE_MASK:''};
{const o=landM.onBeforeCompile;landM.onBeforeCompile=s=>{o(s);s.fragmentShader=s.fragmentShader.replace('attribute vec4 mask;','')}}
const cloths=['#7a4a35','#4f5b46','#8a7550','#3f5266','#8c6a3a','#6d5a4a'];
// ---------- Kamera, Licht ----------
let cam,sunDir,center,ext;const SX=54,SZ=-94;const KC={dmg:'49.5_15.5_-125_54.6_5.6_-94_29.5',fire:'50_19_-128_54_4.9_-94_31',wound:'53_12_-114.5_54.3_2.5_-94_28',six:'54_12.5_-119_54.3_2.3_-93_30',win:'63_17_15_30_6.2_-12_39',loss:'16_30_11_-19_8.2_-14_50'};
if(SG){{const k=(Q.get('c')||'33.2_5.6_25.4_19.4_5.1_-4_41').split('_').map(Number);cam=new THREE.PerspectiveCamera(k[6],W/H,.3,1200);cam.position.set(k[0],k[1],k[2]);cam.lookAt(k[3],k[4],k[5])};sunDir=V(.72,.62,.42).normalize();center=V(12,0,-10);ext=105}
else if(!BLD){cam=new THREE.PerspectiveCamera(29.5,W/H,1,1500);cam.position.set(80,88,146);cam.lookAt(23,5.5,2);if(Q.get('c')){const k=Q.get('c').split('_').map(Number);cam.fov=k[6];cam.position.set(k[0],k[1],k[2]);cam.lookAt(k[3],k[4],k[5]);cam.updateProjectionMatrix()}sunDir=V(-.62,.62,.52).normalize();center=V(30,0,-15);ext=150}
if(NW){const k=(Q.get('c')||(TR?'39.3_16.5_-94_39.8_.7_-61.5_31':'62_21_-50_73.5_2.5_-97_31')).split('_').map(Number);cam.fov=k[6];cam.position.set(k[0],k[1],k[2]);cam.lookAt(k[3],k[4],k[5]);cam.updateProjectionMatrix();sunDir=(TR?V(-.80,.60,-.30):V(-.70,.58,.42)).normalize();center=TR?V(38,0,-62):V(76,0,-95);ext=TR?70:95}
if(MK||WIN||LOSS){const k=(Q.get('c')||KC[MODE.replace(/\d/,'')]).split('_').map(Number);cam.fov=k[6];cam.position.set(k[0],k[1],k[2]);cam.lookAt(k[3],k[4],k[5]);cam.updateProjectionMatrix();if(MK){sunDir=V(-.80,.60,-.38).normalize();center=V(SX,0,SZ);ext=34}else if(WIN){sunDir=V(.52,.56,.62).normalize();center=V(5,0,-8);ext=95}else{sunDir=V(.50,.50,.70).normalize();center=V(-15,0,-8);ext=80}}
const G=new THREE.Group();S.add(G);const b=new Bag();let hf=()=>0;let water=null;
// ---------- Welt ----------
function vegetation(land){const s=land.userData.sample;const r=rng(4242);
 const fr=new THREE.Frustum();cam.updateMatrixWorld();cam.updateProjectionMatrix();fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 const list=[];const put=(x,z,k,sc)=>list.push([x,z,k,sc]);const gridH={};const free=(x,z,d)=>{const a=Math.floor(x/4),c=Math.floor(z/4);for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)for(const t of gridH[(a+i)+','+(c+j)]||[])if((t[0]-x)**2+(t[1]-z)**2<d*d)return false;(gridH[a+','+c]||=[]).push([x,z]);return true};
 for(let i=0;i<60000&&list.length<3600;i++){const x=-260+r()*600,z=130-r()*r()*640-(r()<.5?0:20);const c=V(x,6,z);if(!fr.intersectsSphere(new THREE.Sphere(c,14)))continue;const q=L.ring(x,z);if(q<13)continue;const rv=L.river(x,z)[0];if(rv<11)continue;if(L.road(x,z)<4)continue;if(L.field(x,z))continue;if(TR&&x>(MK?18:8)&&x<(MK?92:74)&&z<-46&&z>(MK?-170:-122))continue;if(LE&&x>30&&x<92&&z<-46&&z>-128)continue;if(x>12&&x<66&&z<22&&z>-62)continue;if(L.canal(x,z)<5&&z<50)continue;
  let den=ss(.44,.56,fbm(x*.016+50,z*.016+50,0,3,21));den=Math.max(den,ss(-46,-75,z-Math.abs(x+20)*.0)*ss(60,20,x)*(z<-50?1:0),ss(-74,-90,x));if(z<-150)den=Math.max(den,ss(.36,.46,fbm(x*.012,z*.012,0,3,5)));if(z>14&&x>-58&&x<104)den=0;if(x>78&&x<150&&z>-75&&z<45)den*=.06;if(x>66&&x<108&&z>-8&&z<50)continue;if(x>18&&x<90&&z<-48&&z>-125)den*=.12;if(r()<.3&&z>20)den*=.4;if(z>5&&x>95)den*=.5;
  if(Math.hypot(x-86,z-56)<20)den=0;if(x>40&&x<120&&z>70)den=0;if(r()>den+(z>14&&x>-58&&x<104?0:.006))continue;const far=z<-120;if(!free(x,z,far?4.4:4.6))continue;const mixn=fbm(x*.03+7,z*.03,0,2,31);let k=mixn>.56?2:r()<.55?0:1;if(rv<20&&r()<.75)k=3;put(x,z,k,.75+r()*.5)}
 for(const p of SG?[]:[[-60,43,3,1.0],[-72,36,1,1],[112,62,0,1.1],[120,70,1,1],[-26,80,0,1.0],[-34,84,1,.9],[22,-54,0,1],[30,-56,1,1],[-4,36,1,.55],[30,82,1,.8]])put(...p);
 log('trees '+list.length);const cp=cam.position;const bins={};for(const t of list){const d=Math.hypot(t[0]-cp.x,t[1]-cp.z);const lod=RT||d>(SG?190:230)?1:0;const v=Math.floor(r()*3);(bins[t[2]+'_'+v+'_'+lod]||=[]).push(t)}
 const base=[['#7d8a44','#8f9850'],['#8d9350','#a39c4c'],['#4f6440','#5f7046'],['#93a068','#a3aa74']];const dm=new THREE.Object3D(),col=new THREE.Color();
 for(const k in bins){const[a,v,l]=k.split('_').map(Number);const t=L.tree(a,v+1,l),n=bins[k].length;const leaf=new THREE.InstancedMesh(t.leaf,leafM[a===2?1:0],n),tr=new THREE.InstancedMesh(t.trunk,M.bark,n);leaf.customDepthMaterial=leafD[a===2?1:0];bins[k].forEach((q,i)=>{dm.position.set(q[0],s(q[0],q[1]).h-.1,q[1]);dm.rotation.set(0,r()*6.28,0);const z=q[3];dm.scale.set(z*(.92+.16*r()),z,z*(.92+.16*r()));dm.updateMatrix();leaf.setMatrixAt(i,dm.matrix);tr.setMatrixAt(i,dm.matrix);col.set(base[a][0]).lerp(new THREE.Color(base[a][1]),r()).multiplyScalar(.8+.35*r());leaf.setColorAt(i,col)});for(const m of[leaf,tr]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;G.add(m)}}
 // Gras, Getreide
 const inst=(geo,mat,arr,sh=false)=>{const m=new THREE.InstancedMesh(geo,mat,arr.length);arr.forEach((q,i)=>{dm.position.set(q[0],q[1],q[2]);dm.rotation.set(0,q[0]*9%6.28,0);dm.scale.set(q[3],q[4]??q[3],q[3]);dm.updateMatrix();m.setMatrixAt(i,dm.matrix);m.setColorAt(i,col.setRGB(...q[5]))});m.castShadow=sh;m.receiveShadow=true;m.frustumCulled=false;G.add(m);log('inst '+arr.length);return m};
 const gr=[],wh=[],fl=[],re=[];const Rn=SG?85:TR?62:LE?85:130,ct=SG?V(28,0,4):TR?V(38,0,-62):LE?V(76,0,-100):V(62,0,30);for(let i=0;i<(SG?420000:RT?130000:520000);i++){const x=ct.x+(r()-.5)*2*Rn,z=ct.z+(r()-.5)*2*Rn;const c=V(x,1,z);if(!fr.intersectsSphere(new THREE.Sphere(c,2)))continue;const q=s(x,z);if(r()<q.g*(.35+.9*fbm(x*.35,z*.35,0,3,3))-.12&&q.h>.45){const k=.8+.42*r();if(TR&&!MK&&mark(x,z)<.34)continue;if(MK&&bare(x,z,r))continue;const tm=MK?.36:TR?trample(x,z):LE?.7:1;gr.push([x,q.h,z,.8+.5*r(),tm*.6+.75*r()*r()+.2*fbm(x*.2,z*.2),q.c.map((v,i)=>v*k*(i===2?.85:1))]);if(r()<(NW?0:.02))fl.push([x,q.h,z,1,1.3,r()<.6?[.55,.53,.44]:[.55,.40,.10]])}
  else{const f=L.field(x,z);if(f&&q.g<.6&&L.ring(x,z)>8&&f.f>.08&&f.f<.92&&!(SG&&f.k===2)&&f.type!==2){const y=q.h;if(f.type===0)wh.push([x,y,z,1.0,1.9+.4*r(),[.47+.1*r(),.32+.07*r(),.11]]);else if(f.type===1)wh.push([x,y,z,1,.8,[.14,.20,.05]]);else wh.push([x,y,z,1,1.1,[.33,.28,.10]])}else if(q.h>-.45&&q.h<.35&&r()<.5&&fbm(x*.12,z*.12,0,2,44)>.52&&L.canal(x,z)>3&&Math.abs(L.road(x,z))>1&&L.ring(x,z)>9)re.push([x,Math.max(q.h,-.2),z,1.2,4.6+2*r(),[.17,.21,.07]])}}
 inst(RT?L.tuft(6,.36,.62,.045):L.tuft(11,.34,.42,.026),grassM,gr);inst(RT?L.tuft(7,.42,.6,.055):L.tuft(12,.42,.38,.03),grassM,wh,!RT);if(fl.length)inst(L.tuft(3,.2,.25,.02),grassM,fl);if(re.length)inst(RT?L.tuft(9,.42,.7,.035):L.tuft(12,.42,.42,.026),grassM,re,!RT);
 // Felsen
 const rk=[];for(let i=0;i<5000;i++){const x=-75+r()*105,z=-50+r()*88;const q=L.ring(x,z);if(q<2.6||q>8.5)continue;if(x>8&&z<14&&z>-24&&r()<.85)continue;if(L.canal(x,z)<3||L.road(x,z)<2)continue;if(r()>.38)continue;rk.push([x,z,.3+r()*r()*(x<0?2.0:.9)])}
 for(let i=0;i<260;i++){const t=.25+r()*.5,q=L.rAt(t),o=(r()<.5?-1:1)*(6.6+r()*3.2);const x=q.x-q.tz*o,z=q.z+q.tx*o;if(L.canal(x,z)<2)continue;rk.push([x,z,.12+r()*r()*.55])}
 for(let v=0;v<4;v++){const a=rk.filter((_,i)=>i%4===v);const m=new THREE.InstancedMesh(L.rockGeo(v+1),M.rock,a.length);a.forEach((q,i)=>{dm.position.set(q[0],s(q[0],q[1]).h+q[2]*.12,q[1]);dm.rotation.set(r()*.5,r()*6.28,r()*.4);dm.scale.set(q[2]*(1+.4*r()),q[2]*(.9+.5*r()),q[2]);dm.updateMatrix();m.setMatrixAt(i,dm.matrix);m.setColorAt(i,col.setRGB(1.05,1,.92).multiplyScalar(.85+.3*r()))});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;G.add(m)}}
function makeWater(){const g=L.waterGeo();const sh={name:'w',uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},sun:{value:sunDir},fogC:{value:FOGC},fogD:{value:S.fog.density}},vertexShader:`uniform mat4 textureMatrix;attribute vec4 aw;varying vec4 vUv,vA;varying vec3 vW;void main(){vA=aw;vUv=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 color;uniform sampler2D tDiffuse;uniform vec3 sun,fogC;uniform float fogD;varying vec4 vUv,vA;varying vec3 vW;${NOIR}${RT?skyF.replace('i<5','i<2'):skyF}float ht(vec2 p){return f3(vec3(p*vec2(.55,1.25),1.))*.7+f3(vec3(p*vec2(1.6,2.6)+4.,3.))*.35;}
 void main(){float d=vA.x+(n3(vW*2.2)-.5)*.16;if(d<-.02)discard;vec2 p=vA.yz;float e=.09;float h=ht(p),hx=ht(p+vec2(e,0.)),hz=ht(p+vec2(0.,e));vec3 n=normalize(vec3(-(hx-h)/e*${LE?.05:.085},1.,-(hz-h)/e*${LE?.05:.085}));vec3 v=normalize(cameraPosition-vW);float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);vec4 u=vUv;u.xy+=n.xz*u.w*vec2(.16,.3);vec3 rf=texture2DProj(tDiffuse,u).rgb;
 vec3 deep=vec3(.036,.070,.066),mid=vec3(.085,.115,.082);vec3 c=mix(mid,deep,smoothstep(.3,1.5,d));c*=.85+.4*f3(vec3(p*vec2(.12,.5),7.));c+=rf*min(1.,fr*2.1+.05);vec3 hv=normalize(sun+v);c+=vec3(1.,.93,.8)*pow(max(dot(n,hv),0.),420.)*2.2;
 float st=smoothstep(.62,.85,f3(vec3(p*vec2(.22,2.4),2.)));c+=vec3(.30,.34,.34)*st*.12;float fo=smoothstep(.16,.02,d)*smoothstep(.35,.7,n3(vW*vec3(5.,1.,5.)));c=mix(c,vec3(.55,.56,.52),fo*.45);
 float al=smoothstep(-.02,.55,d)*.93;al=max(al,fr);float dist=length(cameraPosition-vW);float f=1.-exp(-fogD*fogD*dist*dist);gl_FragColor=vec4(mix(c,fogC,f),al);}`};
 if(RT){sh.fragmentShader=sh.fragmentShader.replace('texture2DProj(tDiffuse,u).rgb','sky(reflect(-v,n))*.55').replace(/uniform sampler2D tDiffuse;/,'').replace(/\}\s*$/,'\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}');sh.uniforms.textureMatrix.value=new THREE.Matrix4();sh.uniforms.color.value=new THREE.Color();delete sh.uniforms.tDiffuse;const w=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:sh.uniforms,vertexShader:sh.vertexShader,fragmentShader:sh.fragmentShader,transparent:true,side:THREE.DoubleSide,depthWrite:false}));w.frustumCulled=false;return w}
 const w=new Reflector(g,{shader:sh,textureWidth:W,textureHeight:H,multisample:0,clipBias:.002});w.material.transparent=true;w.material.side=THREE.DoubleSide;w.material.depthWrite=false;w.frustumCulled=false;
 // Reflector spiegelt um lokale +z: Geometrie so drehen, dass Welt-y oben bleibt
 g.applyMatrix4(new THREE.Matrix4().makeRotationX(PI/2));w.rotation.x=-PI/2;return w}
function castle(){const C=L.RING;const out=(a,c)=>{const mx=(a[0]+c[0])/2+22,mz=(a[1]+c[1])/2+5;return[mx,mz]};const wk=[12.2,11.2,10.6,11,11.6,12.6,14,14];
 for(let i=0;i<C.length;i++){const a=C[i],c=C[(i+1)%C.length];const y0=Math.min(L.plate(...a),L.plate(...c))-2.6;
  if(i===1){const mid=L.CX;A.wall(b,a,c,out(a,c),-2,wk[i],{gate:{x:mid-(-16),w:4.8,h:3.4,r:1.9}});b.push(at(mid,0,22.4));A.portcullis(b,4.8,3.9,1.75);b.pop();b.push(at(mid,0,22));for(const s of[-1,1])A.slit(b,s*4.6,6.5,1.25);b.add('sh_'+A.CFG.sh,A.shieldGeo(1.3,1.65).translate(0,7.6,1.42));b.add('ashlar',box(1.8,2.1,.12,0,7.6,1.24),1.1);b.pop();continue}
  if(i===3){A.wall(b,[13,4],[13,-2],[1,0],y0,wk[i]);A.wall(b,[13,-16],[13,-22],[1,0],y0,wk[i]);b.push(at(12.2,0,-9,PI/2));A.gatehouse(b,L.plate(12,-9),SG);b.pop();continue}
  A.wall(b,a,c,out(a,c),y0,wk[i],{roofed:i===0||i===4})}
 const tw=[[0,3.9,17,5.6],[2,4.1,15.2,0],[3,3.3,14.6,0],[4,3.9,16.8,5.8],[6,4.2,19.6,6.2],[7,3.4,17.6,0]];for(const[i,r,t,ro]of tw)A.roundTower(b,C[i][0],C[i][1],r,L.plate(...C[i])-3,t,{roof:ro});
 b.push(at(-32,0,22,-.18));A.squareTower(b,6,6,1,14.6);A.slit(b,0,6,3.02);A.slit(b,0,10.5,3.02);b.pop();b.push(at(-12,0,-36));A.squareTower(b,5.4,5.4,2,16.4);b.pop();
 // Bergfried
 const ky=L.plate(-36,-17);b.push(at(-36,0,-17,.08));A.squareTower(b,9.6,9.6,ky-1.5,ky+26);for(const y of[8,14,20])for(const r of[0,PI/2])b.push(at(0,0,0,r)),A.slit(b,(y%4?1.4:-1.2),ky+y,4.83),b.pop();b.push(at(0,0,0));A.bifora(b,0,ky+22.4,4.85,.85);b.pop();b.push(at(0,0,0,PI/2));A.bifora(b,0,ky+22.4,4.85,.85);b.push(at(-1.6,ky+7,4.8));b.add('ashlar',B.extr(B.archPath(0,0,1.9,2,.7,THREE.Shape),.12),1.08);b.add('plank',B.extr(B.archPath(0,0,1.3,1.8,.55,THREE.Shape),.17),.7);b.pop();
  // Holztreppe zum Hocheingang
  b.push(at(-1.6,ky,4.8));b.add('plank',box(2.6,.12,1.9,0,6.9,.95));for(const x of[-1.1,1.1])b.add('oak',block(.22,6.9,.22,x,0,1.7));for(let i=0;i<22;i++)b.add('plank',box(.32,.07,1.2,1.5+i*.31,6.7-i*.31,.95));for(const z of[.35,1.55])b.add('oak',beam(V(1.2,6.8,z),V(8.2,0,z),.12,.24));b.add('oak',beam(V(1.2,7.8,1.6),V(8.2,1,1.6),.08));for(let i=0;i<5;i++)b.add('oak',beam(V(1.6+i*1.6,6.4-i*1.6,1.6),V(1.6+i*1.6,7.5-i*1.6,1.6),.08));b.pop();b.pop();
  b.push(at(0,ky+26,0));b.add('plaster',block(5.4,2.6,5.4));for(const r of[0,PI/2,PI,-PI/2]){b.push(at(0,0,0,r));A.timberFace(b,5.4,0,2.6,2.7,{posts:4,wins:0});b.pop()}B.hip(b,'shingle',5.6,5.6,2.5,4.6,.7,0);b.push(at(0,6.9,0,WIN?1.3:0));A.flagpole(b,HB,WIN||LOSS?6.9:5.4,WIN||LOSS?6:3.4,WIN||LOSS?5.4:3.0,1);b.pop();b.pop();b.pop();
 // Palas
 b.push(at(-10,L.plate(-10,-24)-.1,-25.5));{const l=21,w=10,h=9;b.add('rubble',block(l,h+2,w,0,-2,0),1.08);A.quoins(b,l,w,-1,h);for(const x of[-7.6,-3.6,.4,4.4,8.2])A.bifora(b,x,5.5,w/2+.02,1.05);for(const x of[-5.6,-1.6,6.3])A.slit(b,x,2,w/2+.02,0,.9);b.add('ashlar',block(l+.2,.22,w+.2,0,4.4,0),1.05);b.add('ashlar',block(l+.4,.25,w+.4,0,h-.2,0),1.05);b.push(at(2.4,0,w/2));b.add('ashlar',B.extr(B.archPath(0,4.4,2,2,.8,THREE.Shape),.0+.12),1.1);b.pop();for(const x of[-10,-5.6,-1.4,3,10])b.add('ashlar',B.extr(B.poly([[0,-1.5],[1.1,-1.5],[.95,4.8],[0,6.4]]),.8).rotateY(-PI/2).translate(x+.4,0,w/2),.98);
  for(const s of[-1,1]){b.push(at(0,0,0,s*PI/2));b.add('rubble',B.extr(B.poly([[-w/2,h],[w/2,h],[w/2,h+.6],[0,h+6.6],[-w/2,h+.6]]),.7).translate(0,0,l/2-.68),1.05);A.bifora(b,0,h+1.8,l/2+.04,.8);b.pop()}B.gable(b,'tile',l-1.2,w,h,5.9,.0,.5,.2);A.chimney(b,-6,h+2,-2.2,5.6,1);A.chimney(b,6.5,h+2,-2.2,5.6,1);
  // Freitreppe
  for(let i=0;i<14;i++)b.add('ashlar',block(.42,4.4-i*.31,1.8,-1.6-i*.42+2,0,w/2+1.5),rnd(.92,1.08));b.add('ashlar',block(2.4,4.4,1.9,3.3,0,w/2+1.5));b.add('oak',box(2.4,.1,.1,3.3,5.4,w/2+2.4));for(const x of[2.2,3.3,4.4])b.add('oak',block(.1,1,.1,x,4.4,w/2+2.4))}b.pop();
 // Kapelle, Stall, Ruestkammer
 b.push(at(-47,L.plate(-47,-1)-.1,-3,PI/2-.25));A.house(b,{L:13,W:6,h1:3.4,stone:false,roof:'shingle',rise:4});b.pop();
 b.push(at(-36,L.plate(-36,12)-.2,11.5,-.42+PI*0));A.house(b,{L:10,W:5.4,h1:3,h2:2.4,roof:'shingle',rise:3.6,chim:true});b.pop();
 b.push(at(5.2,L.plate(5,-26),-20.5,PI/2));A.house(b,{L:7,W:5,h1:3,roof:'shingle',rise:3.2});b.pop();b.push(at(1.6,L.plate(4,14)-.1,9.6,.945));A.house(b,{L:7.5,W:4.8,h1:2.8,roof:'shingle',rise:3,chim:true});b.pop();
 b.push(at(-24,L.plate(-24,2),2));A.well(b);b.pop();
 // Kanal: Kaimauern
 const qw=(x0,z0,x1,z1,w=.9)=>{const X=(x0+x1)/2,Z=(z0+z1)/2,lx=Math.abs(x1-x0)+w,lz=Math.abs(z1-z0)+w;const n=Math.ceil(Math.max(lx,lz)/3);for(let i=0;i<n;i++){const t=(i+.5)/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;const q=L.ring(x,z);const top=q<1?L.plate(x,z)+.12:1.5+.1*Math.max(0,4-q);const a=lx>lz?lx/n:w,c=lx>lz?w:lz/n;b.add('ashlar',block(a,top+2.4,c,x,-2.4,z),.95);b.add('ashlar',block(a+.02,.18,c+.22,x,top,z),1.08)}};
 const cx=L.CX;for(const s of[-1,1]){qw(cx+s*2.95,20.5,cx+s*2.95,-3.6);qw(cx+s*2.95,23.8,cx+s*2.95,43)}qw(cx-6.5,-3.6,cx-6.5,-14.4);qw(cx+4.5,-3.6,cx+4.5,-14.4);qw(cx-6.5,-14.4,cx+4.5,-14.4);qw(cx-6.2,-3.6,cx-3.4,-3.6);qw(cx+3.4,-3.6,cx+4.2,-3.6);{const y=L.plate(cx,8)+.2;b.add('plank',block(7.4,.14,2.4,cx,y,8));for(const z of[6.9,9.1]){b.add('oak',box(7.4,.1,.1,cx,y+1,z));for(let i=0;i<5;i++)b.add('oak',block(.1,1,.1,cx-3.5+i*1.75,y,z))}}
 if(!SG){b.push(at(cx-2,.0,-9.4,.2));A.boat(b,6,1.7,.65);A.barrel(b,.9,.2,0,.8);A.sack(b,-.6,.2,.1);b.pop();b.push(at(cx+.4,0,2,PI/2));A.boat(b,5.4,1.5,.65);b.pop();b.push(at(cx+.6,0,30,PI/2-.1));A.boat(b,6,1.6,.65);sackz();w3('sitMan',.2,0,.0,PI/2,{plain:1});b.pop()}
 // Kranbaum am Becken, Waren
 const cy=L.plate(cx+6,-9)+.1;b.push(at(cx+6,cy,-9));b.add('oak',block(.3,4.2,.3));b.add('oak',beam(V(.6,3.6,0),V(-3.4,4.6,0),.22));b.add('oak',beam(V(0,2.2,0),V(-1.8,4,0),.16));b.add('rope',beam(V(-3.3,4.5,0),V(-3.3,1.8,0),.05));A.sack(b,-3.3,1.1,0);for(let i=0;i<4;i++)A.barrel(b,1+i%2*.8,0,1+Math.floor(i/2)*.8);A.crate(b,1.5,0,-1.4);b.pop();
 // Banner am Torhaus
 const gy=L.plate(12,-9);for(const z of[-3.4,-14.6]){b.push(at(13.4,gy+12.4,z,WIN?1.2:0));A.flagpole(b,HB,WIN?7.6:5.6,WIN?3.6:2.4,WIN?3.4:1.9,z);b.pop()}b.push(at(0,15.2,22));A.flagpole(b,HB,5.5,2.2,1.8,3);b.pop();
 function sackz(){for(let i=0;i<4;i++)A.sack(b,-1.4+i*.45,.25,0)}}
const PS=MODE==='world'||NW||WIN||LOSS?1.22:1;const w3=(p,x,z,y,ry,o={})=>PP.put(p,b.top.clone().multiply(at(x,y,z,ry,PS*rnd(.96,1.03))),{house:HB,seed:Math.abs(Math.round(x*13+z*7))+1,...o});const wk2=(x,z,y,ry,o)=>{b.push(at(x,y,z,ry,PS));F.man(b,o);b.pop()};
function defenders(n){const C=L.RING;const wk=[12.2,11.2,10.6,11,11.6,12.6,14,14];const spots=[];for(const[i,k]of n){const a=C[i],c=C[(i+1)%8];for(let j=0;j<k;j++){const t=(j+.5)/k;const x=a[0]+(c[0]-a[0])*t,z=a[1]+(c[1]-a[1])*t;const ox=x+22,oz=z+5,l=Math.hypot(c[0]-a[0],c[1]-a[1]);let nx=-(c[1]-a[1])/l,nz=(c[0]-a[0])/l;if(nx*ox+nz*oz<0){nx=-nx;nz=-nz}spots.push([x+nx*.1,z+nz*.1,wk[i]+.18,Math.atan2(nx,nz)])}}return spots}
const S1=(q={})=>({kind:'soldier',helm:'kettle',house:'binsenfurt',weapon:'spear',hands:{L:[.24,.98,.08],R:[-.36,1.2,.22]},dir:[-.03,1,.02],...q});
function world(){const land=L.terrain(landM);G.add(land);hf=(x,z)=>land.userData.sample(x,z).h;log('land');water=makeWater();G.add(water);castle();log('castle');vegetation(land);
 // Bruecke
 b.push(at(L.BR.x,0,L.BR.z,Math.atan2(-L.BR.nz,L.BR.nx)));const top=A.stoneBridge(b,26,5.2,1.55,2.0,0);b.pop();
 const ry=Math.atan2(-L.BR.nz,L.BR.nx);
 // Vorburg
 const hs=[[27,-20,.1,{L:9,W:6,h1:2.7,h2:2.3,roof:'shingle',rise:4.2}],[27,3,PI,{L:8,W:5.8,h1:2.7,h2:0,roof:'thatch',rise:4}],[40,-21,-.12,{L:9.5,W:6.4,h1:2.8,h2:2.4,roof:'shingle',rise:4.5,chim:true}],[53,-18,-1.2,{L:8,W:5.8,h1:2.6,roof:'thatch',rise:4}],[42,4,PI+.25,{L:8.6,W:6,h1:2.7,h2:2.2,roof:'shingle',rise:4.1}],[28,-36,.2,{L:8,W:5.6,h1:2.6,roof:'thatch',rise:3.9}],[43,-37,-.2,{L:10,W:6.6,h1:3,roof:'thatch',rise:4.6}],[55,-33,-1.35,{L:7.4,W:5.4,h1:2.6,roof:'thatch',rise:3.8}]];
 if(!SG)hs.forEach(([x,z,r,o],i)=>{if(WIN&&(i===1||i===4))return;reseed(40+i);b.push(at(x,hf(x,z)-.05,z,r));A.house(b,{...o,tint:[1,.94,.9,1.02][i%4]});b.pop()});
 if(!SG){if(NW){A.palisade(b,[[20,-26],[21,-46],[39.4,-49.9]],hf,2.2,.26);A.palisade(b,[[45.6,-48.9],[60,-46],[63,-30]],hf,2.2,.26);for(const[x,z]of[[39.6,-49.9],[45.4,-48.9]])b.add('oak',block(.42,3.6,.42,x,hf(x,z)-.3,z));for(const[x,z,a]of[[38.1,-51.2,.75],[46.9,-50.4,2.2]]){b.push(at(x,hf(x,z)+.15,z,a));for(let i=0;i<10;i++)b.add('plank',block(.27,2.5,.09,-1.35+i*.3,0,0),rnd(.8,1.05));for(const y of[.5,1.9])b.add('oak',box(2.9,.18,.08,0,y,.08));b.add('oak',beam(V(-1.3,.5,.1),V(1.3,1.9,.1),.14));b.pop()}}else A.palisade(b,[[20,-26],[21,-46],[40,-50],[60,-46],[63,-30]],hf,2.2,.26);A.fence(b,[[47,6],[56,1.5],[55,6],[47.5,9.5],[47,6]],hf);A.fence(b,[[33,-28],[36,-30],[35,-42]],hf);
  // Muehle
  const m=L.rAt(L.nearT(30,30));let nx=-m.tz,nz=m.tx;if(nz<0){nx=-nx;nz=-nz}const ang=Math.atan2(nx,nz);const mx=m.x-nx*12.2,mz=m.z-nz*12.2;b.push(at(mx,1.1,mz,ang));mill();b.pop();
  // Lastkahn
  const k=L.rAt(L.nearT(GAME?-34:-2,49));b.push(at(k.x+1,-.32,k.z+.8,Math.atan2(-k.tz,k.tx)));A.barge(b,'garbenau');w3('lead',-5.4,.5,.24,PI/2,{plain:1});w3('hoe',4.6,-.9,.24,-.5,{plain:1});b.push(at(-6.9,.9,0,.4));A.flagpole(b,'garbenau',3.6,1.3,1.1,2);b.pop();b.pop();
  // Steg mit Kahn
  // Reiter auf dem Weg
  reseed(3);const PR=112;const rd=L.ROADS[0].pts;const tr=[['binsenfurt','#dcd6c8','#8f8a80',0,1],['garbenau','#4a2c1a','#191310',0,1],['binsenfurt','#3a2418','#14100d',1,1],['quendelstein','#6b4226','#1d1511',1,1],['garbenau','#2b211b','#100d0b',2,0],['binsenfurt','#7a5233','#2a1c14',2,0]];
  const P=(s,o)=>{let i=0;let acc=0;for(i=rd.length-1;i>0;i--){const a=rd[i],c=rd[i-1],l=Math.hypot(a[0]-c[0],a[1]-c[1]);if(acc+l>s){const t=(s-acc)/l;const dx=(c[0]-a[0])/l,dz=(c[1]-a[1])/l;return[a[0]+dx*l*t+dz*o,a[1]+dz*l*t-dx*o,Math.atan2(dx,dz)]}acc+=l}};
  if(!WIN&&!LOSS)tr.forEach(([h,c,mn,row,cap],i)=>{const[x,z,r]=P(PR-row*5.8,(i%2?1:-1)*1.25);PP.put(i%3===1?'horse1':'horse0',at(x,hf(x,z),z,r,1.4),{house:h,seed:i+1,horse:[[1.9,1.8,1.6],[.7,.6,.5],[.5,.45,.4],[1.3,1.1,.95],[.4,.38,.36],[1.5,1.3,1.1]][i]})});
  if(!WIN&&!LOSS)for(let i=0;i<4;i++){const[x,z,r]=P(PR-17-Math.floor(i/2)*1.7,(i%2?1:-1)*.8);w3(i%2?'shieldSpear':'standSpear',x,z,hf(x,z),r)}
  // Leute
  if(!TR&&!WIN&&!LOSS)village();
  b.push(at(37,hf(37,-12.5),-13,.2));A.stall(b,'#7a4a34');b.pop();b.push(at(33.2,hf(33,-13),-13,-.1));A.stall(b,'#c9b486');b.pop();b.push(at(41,hf(41,-12),-12.4,.4));A.stall(b,'#4c5a62');b.pop();
  
  for(const[x,z,s]of[[60,-26,1],[49,-29,.9],[108,40,1.1],[111,45,1],[120,-2,1.1]])A.haystack(b,x,hf(x,z),z,s);
  // Schafe
  for(let i=0;i<13;i++){const x=22+rnd(0,26),z=66-rnd(0,9)-(x-22)*.22;sheep(x,z,i,1.1,rnd(6))}
  w3('womanStand',50,55,hf(50,55),-1,{plain:1,coat:'#5c4437',hood:'#b9ad92'});
  // Burghof
  if(WIN||LOSS)return;
  for(const[x,z,r,p]of[[-27,-6,.8,'sack'],[-24,-11,2,'basket'],[-3,-12,-1.2,'talk'],[-28,9,1.8,'womanStand'],[0,-3,-2,'sack'],[-20,-20,.3,'carryB'],[-4,3,1,'basket'],[-14,-12,.6,'chop']])w3(p,x,z,hf(x,z),r,{plain:1});
  b.push(at(-28,hf(-28,-4),-3,.9));A.cart(b);b.pop();A.haystack(b,-38.5,hf(-38.5,1),2,.85);for(let i=0;i<5;i++)A.barrel(b,-29+i*.8,hf(-27,14),14.5+i*.2,1);for(let i=0;i<4;i++)A.crate(b,-7+i*.95,hf(-6,-5),-4.6+i%2*.4,.85,i);
  for(const[x,z,r,c]of[[-41,-6,1,[1.4,1.2,1]],[-40,-9,.5,[.5,.45,.4]]])PP.put('horse2',at(x,hf(x,z),z,r,1.15),{horse:c,seed:Math.abs(x)});
  for(let i=0;i<4;i++){const x=1+i*1.5,z=-8.4+i%2*.6;w3(['standSpear','leanSpear','shieldSpear','standK'][i],x,z,hf(x,z),PI/2+rnd(-.4,.4))}
  // Wachen
  for(const[z,p]of[[-6.4,'standSpear'],[-11.6,'leanSpear']])w3(p,18.8,z,hf(18.8,z),PI/2);defenders([[1,3],[2,2],[0,2],[5,3]]).forEach((q,i)=>w3(['standSpear','leanSpear','shieldSpear'][i%3],q[0],q[1],q[2],q[3]+rnd(-.4,.4)));
  w3('pointK',-20,4,L.plate(-20,4)+.05,1);w3('standK',-18.6,4.6,L.plate(-20,4)+.05,-1.6);
 }}
// Schaf: durchgehender Rumpf mit rauer Wolle aus kurzen Flocken
function sheep(x,z,i,sc,ry){b.push(at(x,hf(x,z),z,ry,sc));const wl=i%7===3?'#8f8570':'#a79f8b',sk=i%3?'#8d8372':'#5a5044',gz=i%4!==0,sd=i*3.7;
 const nk=gz?[[0,.70,.20],[0,.60,.42],[0,.46,.60]]:[[0,.72,.20],[0,.82,.38],[0,.92,.50]];
 const f=(a,v)=>{const t=v*2-1,k=Math.pow(Math.max(0,1-Math.pow(Math.abs(t),3.2)),.5),up=Math.sin(a),n=fbm(Math.cos(a)*2.2+sd+20,up*2.2+20,t*4+20,3,5)-.5;const w=1+n*.42;return V(Math.cos(a)*.235*k*w,.61+up*(up<0?.215:.225)*k*w+.02*Math.cos(t*3.),t*.52)};
 b.add('fur',grid(40,30,(u,v)=>{const p=f(u*2*PI,v);return[p.x,p.y,p.z,u*3,v*3]}),wl);b.add('fur',tube(nk,[.185,.135,.09],14,4),wl);
 const S0=[],base=i%7===3?[.27,.235,.17]:[.42,.385,.30];for(let q=0;q<2600;q++){const a=rnd(2*PI),v=.03+.94*rnd(),p=f(a,v),e=f(a+.05,v).sub(p).normalize(),g=f(a,Math.min(1,v+.03)).sub(p).normalize();const nn=new THREE.Vector3().crossVectors(e,g).normalize();if(nn.dot(V(p.x,p.y-.61,0))<0)nn.negate();const c=rnd(6.28),d=e.clone().multiplyScalar(Math.cos(c)).addScaledVector(g,Math.sin(c)).addScaledVector(nn,.75).addScaledVector(V(0,-1,0),.35).normalize(),s=new THREE.Vector3().crossVectors(d,nn).normalize(),m=.72+.5*rnd();S0.push([p.addScaledVector(nn,-.008),d,s,nn.clone().addScaledVector(e,rnd(-.3,.3)).normalize(),rnd(.018,.034),rnd(.03,.06),base.map(k=>k*m)])}B.strands(b,S0);
 b.add('fur',tube(gz?[[0,.45,.58],[0,.35,.67],[0,.18,.75]]:[[0,.95,.46],[0,.92,.59],[0,.84,.73]],[.075,.08,.042],10,3),sk);for(const s of[-1,1])b.add('fur',ball(.07,.022,.032,s*.11,gz?.42:.95,gz?.60:.51,8),sk);b.add('fur',ball(.045,.11,.045,0,.54,-.51,8),wl);for(const s of[-1,1])for(const q of[-.32,.28])b.add('fur',cyl(.026,.036,.44,s*.11,0,q,7),sk);b.pop()}
function village(){const s=GAME?1.12:1.25;const P=(p,x,z,a,o={})=>PP.put(p,at(x,hf(x,z)-.02,z,a,s*rnd(.95,1.03)),{house:'binsenfurt',plain:1,seed:Math.round(x*13+z*7),...(p==='basket'||p==='womanStand'||p==='wash'?{hood:'#b9ad92'}:{}),...o});
 const wagon=(x,z,a,load,hc,sd)=>{const m=at(x,hf(x,z)+.02,z,a,s);b.push(m);reseed(sd);A.cart(b,load);if(!load){for(let i=0;i<6;i++)A.log(b,-.3+i%3*.3,.76+Math.floor(i/3)*.26,0,2.5,.14,PI/2)}b.pop();const q=V(0,0,3.05).applyMatrix4(m);PP.put('horse2',at(q.x,hf(q.x,q.z),q.z,a,s*.95),{horse:hc,seed:sd});const l=V(.85,0,4.2).applyMatrix4(m);P('lead',l.x,l.z,a,{hood:'#6e5b3c',coat:'#5b5a42'})};
 wagon(35.2,10.6,-.48,true,[1.6,1.5,1.35],3);wagon(52.6,-3.2,-1.72,false,[.8,.72,.66],4);
 [['sack',28.6,17.9,-.7,{coat:'#6a5238'}],['sack',30.6,14.6,2.4,{coat:'#74603f'}],['basket',38.6,13.4,-2.2,{coat:'#8a5a44'}],['womanStand',37.4,15.4,1.9,{coat:'#7c7a58'}],['chop',22.4,8.3,.9,{coat:'#4d5558'}],['scythe',20.6,17.5,.5,{coat:'#a08d68'}],['scythe',17.2,19.6,.6,{coat:'#8a7a58'}],['hoe',50.6,5.6,.6,{coat:'#74603f'}],['hoe',53.4,3.8,-.5,{coat:'#5c4437'}],['wash',42.8,19.0,1.5,{coat:'#74603f'}],['wash',44.6,18.0,-1.0,{coat:'#8a5a44'}],
  ['womanStand',45.4,-1.6,.9,{coat:'#6a4a3c'}],['womanStand',46.5,-.9,-2.0,{coat:'#56603f'}],['talk',19.6,-1.4,.6,{plain:0}],['basket',47.2,-10.8,1.4,{coat:'#74603f'}],['hoe',60.5,-31,1.2,{}],['sack',33.4,-9.6,1.3,{}],['womanStand',36.4,-15,1.5,{}],['standSpear',27.8,-9.2,1.2,{plain:0}],['basket',24.4,-6.6,-1.5,{coat:'#5b5a42'}],['carryB',37.6,-6.2,-1.4,{}],['scythe',92,30,2,{}]].forEach(q=>P(...q));
 // Hackklotz mit Scheiten
 b.push(at(22.9,hf(22.9,9)-.05,9.0,.3,s));b.add('bark',cyl(.3,.27,.5,0,0,0,14));b.add('cut',B.disc(.27,.505,14));for(let i=0;i<14;i++){b.push(xf(rnd(-1.1,1.3),.08,rnd(-.4,1.2),0,rnd(3),0));b.add('cut',box(.5,.14,.15),rnd(.8,1.1));b.pop()}for(let j=0;j<4;j++)for(let i=0;i<9;i++)b.add('cut',cyl(.09,.09,.55,0,-.27,0,7).rotateX(PI/2).translate(-1.9+i*.19,.1+j*.17,-.9),rnd(.7,1.05));b.pop();
 for(let i=0;i<5;i++)A.sack(b,27.0+i*.42,hf(27.5,19.6),19.4+i%2*.4);
 // Waesche am Ufer
 b.push(at(41.4,hf(41.4,17.5),17.4,.5,s));for(const x of[-1.5,1.5])b.add('oak',cyl(.05,.04,1.7,x,0,0,7));b.add('rope',beam(V(-1.5,1.6,0),V(1.5,1.6,0),.02));[['#b9ad92',-.95,.75],['#a89d84',-.1,.6],['#7a5a48',.75,.7]].forEach(([c,x,w])=>b.add('cloth',grid(8,6,(u,v)=>[x+(u-.5)*w,1.6-v*.9,.05*Math.sin(u*9+x*3)*v,u,v]),c));b.pop()}
function mill(){const top=A.house(b,{L:9.5,W:7,h1:3.2,h2:2.6,stone:true,roof:'shingle',rise:4.8,jet:.3});b.add('rubble',block(11,3,2,0,-2.4,3.8),.95);
 b.push(at(1.6,1.2,5.9));A.waterwheel(b,2.75,1.3);b.pop();b.add('rubble',block(6.6,3.4,.6,1.6,-2.4,7.1),.95);b.add('ashlar',block(6.7,.16,.75,1.6,1,7.1),1);b.add('rubble',block(1.2,1.9,.62,1.6,0,7.1),1);
 for(let i=0;i<5;i++)A.sack(b,-2.6+i*.5,.02,4.2);}
const beamV=beam;
M.wat=new THREE.MeshStandardMaterial({color:'#9fb7b8',roughness:.15,transparent:true,opacity:.75,envMapIntensity:.9,side:THREE.DoubleSide});M.wat2=patch(new THREE.MeshStandardMaterial({color:'#434a3a',normalMap:T.ground.normalMap,normalScale:new THREE.Vector2(.25,.25),roughness:.14,envMapIntensity:.85,transparent:true,side:THREE.DoubleSide}),'float wd=length(vWP.xz);diffuseColor.rgb*=.75+.5*f3(vec3(vWP.x*.6,1.,vWP.z*2.2));diffuseColor.a=smoothstep(8.4,6.6,wd+(f3(vWP*1.3)-.5)*2.);');
// ---------- Belagerung ----------
function ram(){// Achse +z zeigt zum Tor
 const Lz=7,wd=3;for(const s of[-1,1]){b.add('oak',box(.28,.3,Lz,s*wd/2,.75,0),.85);for(const z of[-2.8,0,2.8]){b.add('oak',beam(V(s*wd/2,.8,z),V(s*wd/2,2.3,z),.2));b.add('oak',beam(V(s*(wd/2+.35),2.05,z),V(0,3.9,z),.17))}for(const z of[-2.4,2.4]){b.push(xf(s*(wd/2+.3),.52,z,0,PI/2,0));b.add('plank',cyl(.52,.52,.13,0,-.065,0,24).rotateX(PI/2),.8);b.add('iron',new THREE.TorusGeometry(.52,.03,6,28),.8);b.add('oak',cyl(.12,.12,.3,0,-.15,0).rotateX(PI/2),.7);b.pop()}}
 for(const z of[-2.8,0,2.8]){b.add('oak',box(wd+.3,.2,.2,0,.75,z));b.add('oak',box(wd+.6,.18,.18,0,2.3,z))}b.add('oak',box(.22,.22,Lz+.6,0,3.9,0));
 b.push(at(0,0,0,PI/2));B.gable(b,'plank',Lz,wd+.4,2.25,1.72,.45,.3,.09,.9);b.pop();
 // nasse Haeute
 reseed(2);for(let i=0;i<9;i++){const s=i%2?1:-1,z=-3+i*.75;b.add('leather',grid(8,8,(u,v)=>{const x=s*(.12+v*1.75);const w=1+.12*Math.sin(v*7+i);return[x,4.17-Math.abs(x)*1.01+.05+.03*Math.sin(u*6+i),z+(u-.5)*1.25*w+rnd(.0),u,v]}),['#7a5a3e','#5e4431','#8d6d4d'][i%3])}
 b.add('oak',cyl(.27,.25,8.6,0,-4.3,0,16).rotateX(PI/2).translate(0,1.35,.9),.95);b.add('iron',cyl(.31,.2,.7,0,0,0,16).rotateX(PI/2).translate(0,1.35,5.1),.9);for(const z of[-1.8,2])for(const s of[-.25,.25])b.add('rope',beam(V(s*2.2,3.6,z),V(s,1.3,z),.05));for(const z of[-3,-1,1,3,4.6])b.add('iron',new THREE.TorusGeometry(.275,.025,6,20).translate(0,1.35,z),.8);
 for(const z of[-1.7,.1,1.9])b.add('oak',beam(V(-1.45,1.2,z),V(1.45,1.2,z),.09));
 for(const s of[-1,1])for(let i=0;i<3;i++)PP.put((i+(s>0?1:0))%2?'pushA':'pushB',b.top.clone().multiply(at(s*.86,0,-2.12+i*1.8)),{house:'sturmhut',seed:i+s*3+9})}
function ladder(h){const k=.28;for(const s of[-.27,.27])b.add('oak',tube([V(s,-.25,-.07),V(s*.97,h*.5,h*.5*k),V(s*.93,h+.8,(h+.8)*k)],[.05,.045,.038],7,2),1.15);const n=Math.floor((h+.5)/.32);for(let i=1;i<=n;i++){const y=i*.32;b.add('oak',beam(V(-.33,y-.02,y*k),V(.33,y-.02+rnd(-.01,.01),y*k),.045),rnd(.95,1.25))}}
function siege(){world();const Y=(x,z)=>hf(x,z);const G2=(x,z)=>Math.atan2(15-x,-9-z);
 {const x=22.3,z=-9;b.push(at(x,Y(x,z)+.02,z,-PI/2));ram();b.pop()}
 // Leitern
 const lad=(px,pz,nx,nz,h,men,foot)=>{const l=(h-1.6)*.28+.1;const x=px+nx*l,z=pz+nz*l,y=Y(x,z);const a=Math.atan2(-nx,-nz);b.push(at(x,y,z,a));ladder(h-y);men.forEach(([p,k,o])=>PP.put(p,b.top.clone().multiply(at(rnd(-.03,.03),k*.32,k*.32*.28-.10,0,rnd(.96,1.02))),{house:'sturmhut',...o}));(foot||[]).forEach(([p,dx,dz,r,o])=>{const q=V(dx,0,dz).applyMatrix4(b.top);PP.put(p,at(q.x,Y(q.x,q.z),q.z,a+(r||0),rnd(.96,1.04)),{house:'sturmhut',...o})});b.pop()};
 {const c=[13,4],a=[0,22],dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz),nx=-dz/l,nz=dx/l;const P=(t)=>[a[0]+dx*t+nx*1.3,a[1]+dz*t+nz*1.3];
  let[p,q]=P(.74);lad(p,q,nx,nz,12.2,[['climbC',24],['climbA',17],['climbD',11],['climbB',3]],[['brace',.62,-.55,-.35],['roof',-1.1,-1.3,.2],['roofK',.2,-2.0,.05],['call',1.7,-1.5,-.4],['runBare',-.9,-3.6,.1]]);
  [p,q]=P(.45);lad(p,q,nx,nz,12.2,[['climbB',20],['climbA',12],['climbB',5,{house:'quendelstein'}]],[['brace',-.6,-.55,.3],['roof',1.0,-1.5,-.2],['runSword',.1,-2.9,0],['shieldSpear',-1.6,-2.2,.3]]);}
 lad(14.35,.6,1,0,12.4,[['climbC',21,{house:'quendelstein'}],['climbA',14],['climbB',8],['climbD',1]],[['brace',.62,-.55,-.3],['roofK',-1.0,-1.5,.2],['roof',.9,-2.1,-.1]]);
 reseed(77);
 const T=(p,x,z,o={},d=0)=>{fg(p,x,z,(o.a??G2(x,z))+d+rnd(-.12,.12),{house:'sturmhut',...o})};
 // Hinter der Ramme, Schilde ueber den Koepfen
 [['roof',28.3,-7.3],['roofK',29.0,-9.4],['roof',28.6,-11.3],['runSword',30.4,-8.1],['roof',30.9,-10.4,{house:'quendelstein'}],['roofK',32.6,-9.2,{house:'quendelstein'}],['runAxe',33.0,-11.6],['call',26.4,-5.6,{a:-1.9}],['runBare',34.2,-7.9],['runSpear',35.6,-10.4]].forEach(q=>T(...q));
 [['crouchShield',21.2,-13.4],['kneelK',22.6,-14.9],['shieldSpear',23.9,-13.9],['xbowAim',24.6,-15.6]].forEach(q=>T(...q,-.3));
 const pav0=(x,z,d,k)=>{b.push(at(x,Y(x,z)-.05,z,d));b.push(xf(0,.82,0,-.16,0,rnd(-.04,.04)));b.add('sh_'+(k||'sturmhut'),grid(8,10,(u,v)=>{const q=(u-.5)*1.05;return[q*.965,(.85-v*1.7)*.98,.12-Math.abs(q)**2*.3,u,1-v]}));b.add('plank',grid(8,10,(u,v)=>{const q=(u-.5)*1.05;return[q,.85-v*1.7,.09-Math.abs(q)**2*.3,u,1-v]}));for(let i=0;i<3;i++){const q=V(rnd(-.35,.35),rnd(-.4,.6),.1);b.add('oak',beam(q,q.clone().add(V(rnd(-.1,.1),rnd(.12,.3),.6)),.016),1.4)}b.pop();b.add('oak',beam(V(0,1.4,-.1),V(0,0,-.9),.06));b.pop()};
 const pav=pav0;
 // Zwischen Ramme und Leitern: lockere Schildreihe, Schuetzen
 [['crouchShield',20.2,-3.6],['kneelK',21.0,-2.2],['shieldSpear',22.1,-3.1],['crouchShield',22.4,-.9,{house:'quendelstein'}]].forEach(q=>T(...q,{},.15));
 // Sturmtrupp mit Leiter
 {const X0=[29.4,3.2],d=[-.93,-.37];const a=Math.atan2(d[0],d[1]);['carryB','carryA','carryB','carryA'].forEach((p,i)=>{const x=X0[0]-d[0]*(i*1.55-1.9),z=X0[1]-d[1]*(i*1.55-1.9);PP.put(p,at(x,Y(x,z),z,a+rnd(-.08,.08),rnd(.97,1.03)),{house:'sturmhut',plain:p==='carryB',seed:i+410})});
  const n=[-d[1],d[0]];const L0=t=>V(X0[0]-d[0]*t+.0,Y(X0[0],X0[1])+1.42,X0[1]-d[1]*t);const off=(v,s)=>V(v.x+n[0]*s,v.y,v.z+n[1]*s);const sd=.28;for(const s of[sd-.0,sd+.52])b.add('oak',beam(off(L0(-4.3),s),off(L0(5.2),s),.085),1.15);for(let t=-4;t<5;t+=.34)b.add('oak',beam(off(L0(t),sd-.05),off(L0(t),sd+.57),.045),rnd(.95,1.2))}
 // Vordergrund: Nachruecken
 [['runSpear',26.9,8.6],['runSword',29.0,9.6],['runAxe',25.0,10.0],['runBare',31.0,7.4],['roof',22.9,9.0],['runSword',26.7,11.7,{house:'quendelstein'}],['runAxe',31.9,10.6],['runSpear',23.6,12.0],['runSpear',32.4,9.0,{house:'quendelstein'}],['roofK',20.9,7.6]].forEach(([p,x,z,o])=>T(p,x,z,{a:Math.atan2(15-x,3.5-z)+.12,...o}));
 // links vorn: Armbruster hinter Setztartsche
 pav0(21.6,14.6,-2.55);pav0(23.3,16.2,-2.5,'quendelstein');[['xbowSpan',22.6,15.9,{a:-2.2}],['xbowAim',21.2,16.0,{a:-2.6}],['xbowAim',24.3,17.5,{a:-2.65}],['kneelK',19.7,14.3,{a:-2.5}]].forEach(q=>T(...q));
 // Bogenschuetzen, Armbruster, Setztartschen
 [['bowHigh',33.6,.3],['bowNock',34.6,1.7,{},.6],['bowHigh',33.9,3.3],['bowReach',35.7,3.0,{},.4],['bowHigh',35.2,5.0],['bowFlat',33.2,-1.6],['bowNock',35.4,-1.0,{},-.4]].forEach(([p,x,z,o,d])=>T(p,x,z,{plain:rnd()<.7,...o},d||0));
 [[31.9,-.7],[32.1,2.6],[32.9,5.9,'quendelstein']].forEach(([x,z,k],i)=>pav(x,z,G2(x,z)+rnd(-.12,.12),k));T('xbowSpan',33.9,6.4,{},.5);T('kneelK',33.0,1.6);
 // Anfuehrer, Banner
 const bn=(x,z,h,H,w,fh,s,a=-1.7)=>{T('standard',x,z,{house:h,a});const q=V(-.17,0,.28).applyMatrix4(at(x,0,z,a));b.push(at(q.x,Y(x,z)+.05,q.z));A.flagpole(b,h,H,w,fh,s);b.pop()};
 bn(33.9,7.6,'sturmhut',4.6,1.5,1.45,1,-1.2);bn(38.8,-6.8,'quendelstein',4.9,1.5,1.45,2);bn(29.8,-13.6,'sturmhut',4.8,1.5,1.45,3);
 const hs=(p,x,z,a,h,c)=>PP.put(p,at(x,Y(x,z)-.04,z,a,rnd(.98,1.05)),{house:h,horse:c,seed:Math.round(x*7)});
 hs('horse1',34.4,12.4,-1.72,'sturmhut',[.55,.5,.45]);hs('horse0',32.2,-5.2,-1.4,'quendelstein',[1.9,1.7,1.5]);hs('horse0',40.2,-1.8,-1.75,'sturmhut',[1.1,1,.9]);hs('horse1',42.4,-6.2,-1.6,'quendelstein',[.4,.38,.36]);hs('horse0',44.6,-10.2,-1.5,'sturmhut',[1.5,1.4,1.3]);
 PP.put('horse2',at(25.7,Y(25.7,15.3)-.04,15.3,.95,1.0),{horse:[1.25,1.1,.95],seed:3});PP.put('lead',at(27.13,Y(27.1,15.3),15.28,.95),{plain:1,house:'sturmhut',seed:12});T('sack',25.6,12.9,{a:.7,plain:1});{const h=V(-.40,1.16,-.10).applyMatrix4(at(27.13,Y(27.1,15.3),15.28,.95)),k=V(0,1.52,1.28).applyMatrix4(at(25.7,Y(25.7,15.3)-.04,15.3,.95));const md=h.clone().add(k).multiplyScalar(.5);md.y-=.16;b.add('rope',tube([k,md,h],[.013,.013,.013],6,4),.8);}for(const[x,z,a]of[[28.2,7.0,-2.2],[24.6,7.0,-2.3]]){const m=at(x,Y(x,z),z,a);PP.put('carryA',m,{plain:1,house:'sturmhut',seed:Math.round(x*9)});b.push(m);for(let i=0;i<16;i++){const p=V(-.27+rnd(-.12,.12),1.50+rnd(-.10,.13),.26);b.add('bark',beam(p.clone().add(V(rnd(-.05,.05),rnd(-.05,.05),-.75-rnd(.2))),p.clone().add(V(rnd(-.05,.05),rnd(-.05,.05),.75+rnd(.2))),.03),rnd(.7,1.1))}for(const z of[-.35,.4])b.add('rope',new THREE.TorusGeometry(.16,.014,5,14).translate(-.27,1.52,.26+z));b.pop()}
 [['call',30.6,13.4,{a:.55}],['pointK',28.4,14.4,{a:-2.2}],['talk',29.6,14.9,{a:-1.25,house:'quendelstein'}],['standSpear',23.6,12.9,{a:.6}],['sack',33.4,6.0,{a:.2,plain:1}],['leanSpear',36.2,10.6,{a:-.6}],['standSpear',36.6,-12.4],['leanSpear',38.0,-13.4],['shieldSpear',35.0,-14.6],['runSpear',37.6,-9.7],['standK',34.0,-13.2]].forEach(([p,x,z,o])=>T(p,x,z,o));
 // Verteidiger
 {const gaps=(p0,p1)=>{const l=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]),n=Math.max(2,Math.round((l+.95)/2.3)),w=(l-(n-1)*.95)/n,dx=(p1[0]-p0[0])/l,dz=(p1[1]-p0[1])/l;let nx=-dz,nz=dx;if(nx*((p0[0]+p1[0])/2+22)+nz*((p0[1]+p1[1])/2+5)<0){nx=-nx;nz=-nz}return Array.from({length:n-1},(_,i)=>{const s=w+.475+i*(w+.95);return[p0[0]+dx*s,p0[1]+dz*s,nx,nz]})};const PZ=['xbowAim','stone','hewDown','standSpear','stone','xbowAim','shieldSpear'];let c=0;
  const df=(x,z,nx,nz,y,d=.42)=>{const p=PZ[c++%PZ.length];PP.put(p,at(x+nx*d,y,z+nz*d,Math.atan2(nx,nz)+rnd(-.35,.35),rnd(.97,1.04)),{house:'binsenfurt',seed:c+200})};
  gaps([0,22],[13,4]).forEach((q,i)=>i%5!==4&&df(...q,11.05));gaps([13,4],[13,-2]).forEach(q=>df(...q,11.65));gaps([13,-16],[13,-22]).forEach(q=>df(...q,11.65));
  const gy=L.plate(12,-9);gaps([12.8,-5.5],[12.8,-12.5]).forEach(q=>df(q[0],q[1],1,0,gy+11.05,2.95));
  for(const z of[-3.4,-14.6])for(const a of[.9,.2,-.5])df(13.4,z,Math.cos(a),Math.sin(a),gy+13.05,2.25);for(const a of[1.5,.9,.2])df(13,4,Math.cos(a),Math.sin(a),L.plate(13,4)-3+14.6+.75,2.6)}
 // Pfeile
 reseed(5);const arrow=(p,d,l=.8)=>{d.normalize();const e=p.clone().addScaledVector(d,l);b.add('oak',beam(p,e,.018),1.4);for(const r of[0,PI/2])b.add('cloth',beam(p,p.clone().addScaledVector(d,.13),r?.04:.006,r?.006:.04),'#9c9484')};for(let i=0;i<11;i++){const t=rnd(.2,.8);const x=34-19*t,z=4-6*t+rnd(-4,4),y=3.5+13*t-6*t*t+rnd(-1,1.5);arrow(V(x,y,z),V(-1,.55-.6*t,-.3))}for(let i=0;i<60;i++){const x=rnd(18,37),z=rnd(-15,15);arrow(V(x-.2-rnd(.2),Y(x,z)+.55,z+rnd(-.15,.15)),V(.35,-1,.15),.62)}
 for(let i=0;i<34;i++){const x=rnd(17,25),z=rnd(-17,9);if(L.ring(x,z)<1.5)continue;const g=L.rockGeo(1+i%4),k=rnd(.10,.24);g.scale(k*1.3,k*.8,k);g.rotateY(rnd(6));b.add('rock',g.translate(x,Y(x,z)+.04,z),rnd(.6,.8))}
 // Liegengebliebenes: Schilde, zerbrochene Leiter, Reisigbuendel
 for(const[x,z,r,h]of[[24.6,5.2,.4,'sturmhut'],[27.8,-3.6,2,'quendelstein'],[31.2,5.0,4,'sturmhut']]){b.push(at(x,Y(x,z)+.09,z,r));b.push(xf(0,0,0,-1.42,0,0));b.add('sh_'+h,A.shieldGeo(.56,.72));b.pop();b.pop()}
 b.push(at(19.6,Y(19.6,4.2)+.1,4.2,.7));for(const s of[-.27,.27])b.add('oak',beam(V(-1.9,.0,s),V(1.6,.12,s),.09));for(let x=-1.7;x<1.5;x+=.34)if(rnd()<.8)b.add('oak',beam(V(x,.06,-.33),V(x+rnd(-.1,.1),.06,.33),.045));b.pop();
 for(const[x,z]of[[24.2,18.6],[24.9,18.9]])A.barrel(b,x,Y(x,z)-.03,z,.85);b.push(at(42.5,Y(42.5,1.5),1.5,1.9));A.cart(b,false);b.pop()}
// ---------- Einzelne Gebaeude ----------
function plot(w=0){const r=8.6;const g=grid(120,60,(u,v)=>{const a=u*2*PI,q=v*r;return[Math.cos(a)*q,-.02+.04*Math.sin(a*3)*v,Math.sin(a)*q,Math.cos(a)*q,Math.sin(a)*q]});const m=patch(new THREE.MeshStandardMaterial({...T.ground,roughness:1,transparent:true,envMapIntensity:0}),`{vec3 q=vec3(vWP.x,0.,vWP.z);float d=length(q.xz);float n=f3(q*.9);vec3 g=mix(vec3(.13,.17,.055),vec3(.23,.235,.085),n3(q*3.));vec3 e=vec3(.30,.225,.135);float k=smoothstep(.42,.6,f3(q*.55+3.)+smoothstep(6.5,2.,d)*.18);diffuseColor.rgb*=mix(g,e,k)*(.7+.6*n3(q*14.));diffuseColor.a=smoothstep(${r.toFixed(1)}-.3,${r.toFixed(1)}-1.5,d+(n-.5)*3.4);}`);const me=new THREE.Mesh(g,m);me.receiveShadow=true;G.add(me);
 const rr=rng(6),arr=[];const dm=new THREE.Object3D();for(let i=0;i<5200;i++){const a=rr()*6.28,q=Math.sqrt(rr())*7.2;const x=Math.cos(a)*q,z=Math.sin(a)*q;if(q<4.6&&rr()<.86)continue;if(w&&z>w)continue;arr.push([x,z])}const im=new THREE.InstancedMesh(L.tuft(9,.26,.3,.026),grassM,arr.length),c=new THREE.Color();arr.forEach(([x,z],i)=>{dm.position.set(x,0,z);dm.scale.setScalar(.6+.6*rr());dm.rotation.y=rr()*6;dm.updateMatrix();im.setMatrixAt(i,dm.matrix);im.setColorAt(i,c.setRGB(.13+.06*rr(),.165+.05*rr(),.045))});im.receiveShadow=true;im.frustumCulled=false;G.add(im)}
function building(k){const ppl=(x,z,r,o)=>wk2(x,z,0,r,{kind:'peasant',helm:'hair',hands:{L:[.28,.95,.2],R:[-.26,1.0,.1]},...o});
 const wz={mill:3.2,fisher:3.0}[k];plot(wz);const pond=(z0)=>{b.add('wat2',grid(40,10,(u,v)=>{const x=(u-.5)*14.6;const zz=z0+v*(5.4*Math.sqrt(Math.max(0,1-(x/7.4)**2))+.2);return[x,.03,zz,x,zz]}));for(let i=0;i<17;i++){const g=L.rockGeo(1+i%4);const s=rnd(.14,.34);g.scale(s,s,s);g.rotateY(i);b.add('rock',g.translate(-7+i*.87,.04,z0+rnd(-.12,.12)),.95)}};reseed(21);
 if(k==='woodcutter'){b.push(at(-.6,0,-1.4));b.add('rubble',block(6.6,.7,4.8,0,-.3,0));for(const s of[-1,1]){for(let i=0;i<9;i++){A.log(b,0,.4+i*.28,s*2.2,6.9,.15);A.log(b,s*3.1,.54+i*.28,0,i>6?4.3:5,.15,PI/2)}b.push(at(0,0,0,s*PI/2));A.gableFace(b,'plank',4.4,2.95,2.5,3.2);b.pop()}b.add('dark',box(1.1,2,.36,-.6,1.4,2.25));b.add('plank',box(1.05,1.95,.1,-.6,1.4,2.42),.85);b.add('oak',box(.14,2.1,.4,-1.2,1.45,2.25));b.add('oak',box(.14,2.1,.4,0,1.45,2.25));b.add('dark',box(.6,.5,.36,1.7,1.9,2.25));b.add('oak',box(.8,.09,.42,1.7,2.2,2.25));b.add('oak',box(.8,.09,.42,1.7,1.6,2.25));B.gable(b,'shingle',6.4,4.4,2.95,2.7,.55,.7,.14);b.pop();
  for(let r=0;r<4;r++)for(let i=0;i<5-r;i++)A.log(b,3.9,r*.42,1.6+i*.48+r*.24-1.6,3,.24,.03);b.push(at(-3.6,0,3.1));A.log(b,0,0,0,.01,.01);b.add('bark',cyl(.38,.34,.55,0,0,0,14));b.add('cut',B.disc(.33,.56,16));b.push(xf(.05,.6,.02,0,.5,-.75));b.add('oak',cyl(.022,.018,.85,0,0,0,8),1.3);b.add('steel',B.extr(B.poly([[.0,.0],[.26,-.1],[.26,.13],[0,.06]]),.035).translate(-.02,.03,-.017),1);b.pop();b.pop();PP.put('chop',at(-4.35,0,2.55,.9),{plain:1,coat:'#5b5f42',seed:2});for(let i=0;i<9;i++){b.push(xf(-2.4+rnd(-.6,.6),.12,3.7+rnd(-.5,.5),0,rnd(3),0));b.add('cut',box(.55,.16,.18),rnd(.85,1.1));b.pop()}
  for(const x of[1.1,2.3]){b.add('oak',beam(V(x,0,3.1),V(x,1.1,3.9),.1));b.add('oak',beam(V(x,0,3.9),V(x,1.1,3.1),.1))}A.log(b,1.7,.72,3.5,2.7,.15);for(let i=0;i<7;i++)for(let j=0;j<4;j++)b.add('cut',cyl(.1,.1,.5,0,-.25,0,7).rotateX(PI/2).translate(-3.1+i*.21-.0,.75+j*.2,1.22),rnd(.75,1.05))}
 if(k==='fisher'){b.push(at(-1,0,-1.9));A.house(b,{L:6.6,W:4.8,h1:2.4,roof:'thatch',rise:3.2,frontWins:1});b.pop();pond(3);for(let i=0;i<14;i++)b.add('plank',box(1.3,.07,.27,1.5,.5,1.6+i*.3),rnd(.8,1.1));for(const z of[2,3.7,5.5])for(const s of[-.6,.6])b.add('oak',cyl(.08,.07,1.4,1.5+s,-.3,z,8));b.push(at(-2.2,.0,4.6,.18));A.boat(b,4.4,1.35,.6);b.add('oak',beam(V(-1.8,.6,.2),V(1.3,.75,-.3),.05));b.pop();
  for(const x of[2.8,4.3,5.8])b.add('oak',cyl(.07,.05,2.3,x,0,-.2,8));b.add('oak',beam(V(2.6,2.15,-.2),V(6,2.15,-.2),.07));for(let i=0;i<=22;i++){b.add('rope',beam(V(2.9+i*.13,2.12,-.18),V(3+i*.122,.55+.18*Math.sin(i*.6),.12),.018))}for(let j=0;j<11;j++)b.add('rope',beam(V(2.88+j*.01,2-j*.135,-.16+j*.027),V(5.75-j*.02,2-j*.135,-.16+j*.027),.015));PP.put('sack',at(1.5,.53,4.0,.25),{plain:1,coat:'#55606a',seed:3});b.push(at(1.5,.53,2.3));A.barrel(b,-.3,0,0,.7);b.pop();for(let i=0;i<2;i++)A.barrel(b,3.2+i*.8,0,1.5,.85)}
 if(k==='mill'){b.push(at(0,0,-1.6,0,.8));A.house(b,{L:8.6,W:6.4,h1:3,h2:2.5,stone:true,roof:'shingle',rise:4.3,jet:.28});b.push(at(1.2,1.75,5));A.waterwheel(b,2.45,1.2);b.pop();b.add('rubble',block(9.4,.75,1.2,0,-.2,3.8));b.add('oak',beam(V(1.2,0,5.95),V(1.2,1.6,5.95),.3));b.pop();pond(1.9);for(let i=0;i<5;i++)A.sack(b,-4.4+i*.45,0,1.2);PP.put('sack',at(-4.9,0,1.55,.9),{plain:1,coat:'#6d5a40',seed:4})}
 if(k==='tavern'){b.push(at(0,0,-1.5,0,.8));A.house(b,{L:8.6,W:6,h1:2.7,h2:2.5,roof:'tile',rise:4.2,chim:true});b.push(at(3.0,0,3.35));b.add('oak',beam(V(0,3.5,-.1),V(0,3.62,1.5),.11));b.add('oak',beam(V(0,2.8,-.05),V(0,3.5,.8),.08));b.add('fur',new THREE.TorusGeometry(.34,.1,10,24).rotateY(PI/2).translate(0,2.98,1.2),'#4f6130');b.add('rope',beam(V(0,3.6,1.2),V(0,3.3,1.2),.03));b.pop();b.pop();
  for(const[x,z,r]of[[-2.6,3.6,.05],[1.4,3.9,-.1]]){b.push(at(x,0,z,r));b.add('plank',box(2.3,.08,.8,0,.78,0),.95);for(const s of[-.85,.85])b.add('oak',block(.1,.75,.6,s,0,0));for(const q of[-.75,.75]){b.add('plank',box(2.2,.06,.3,0,.46,q),.9);for(const s of[-.85,.85])b.add('oak',block(.08,.44,.26,s,0,q))}for(const s of[-.5,.3])b.add('leather',cyl(.06,.07,.17,s,.82,.1,10),'#9a7650');b.pop()}
  for(let i=0;i<3;i++)A.barrel(b,3.7+i*.72,0,2.5+i%2*.3,1);A.barrel(b,4.3,.88,2.6,.9,true);PP.put('basket',at(-.55,0,3.7,.5),{plain:1,coat:'#6e3b30',seed:5});PP.put('womanStand',at(3.1,0,4.7,-.4),{plain:1,coat:'#565b41',seed:6})}
 if(k==='smithy'){b.push(at(-1.5,0,-1.4));A.house(b,{L:6,W:5.4,h1:2.8,stone:true,roof:'shingle',rise:3.4,door:true});b.pop();b.push(at(3.4,0,-.9));for(const x of[-1.7,1.9])for(const z of[-1.9,2.1])b.add('oak',block(.22,z>0?2.4:3.1,.22,x,0,z));b.add('oak',box(4,.2,.2,.1,2.4,2.1));for(const z of[-1.9,2.1])b.add('oak',beam(V(1.9,1.6,z),V(1.1,2.45,z),.13));B.slab(b,'shingle',V(-2,2.35,2.6),V(2.4,2.35,2.6),V(2.4,3.6,-2.3),V(-2,3.6,-2.3),.14);b.add('rubble',block(1.7,.95,1.3,.3,0,-1.2),.95);b.add('ashlar',block(1.8,.1,1.4,.3,.95,-1.2));b.add('glow',ball(.36,.09,.3,.3,1.08,-1.05,10));b.add('rubble',B.extr(B.poly([[-.95,0],[.95,0],[.5,1.4],[-.5,1.4]]),.95).translate(.3,2.0,-1.95),.9);A.chimney(b,.3,3.2,-1.5,2.4,.95);
   b.add('bark',cyl(.32,.3,.6,-.1,0,1.4,14));b.add('iron',box(.62,.17,.24,-.1,.83,1.4),1.1);b.add('iron',box(.26,.2,.16,-.1,.68,1.4));b.add('iron',new THREE.ConeGeometry(.1,.36,10).rotateZ(-PI/2).translate(.38,.86,1.4),1.1);A.barrel(b,1.5,0,1.6,.75);b.add('dark',B.disc(.2,.69).translate(1.5,0,1.6));b.pop();ppl(2.5,1.1,.95,{helm:'hair',coat:'#6b4a33',sleeve:'#c08d6c',beard:1,hands:{L:[.2,1.05,.4],R:[-.35,1.6,.2]},seed:7});b.push(xf(2.33,1.68,1.5,.4,0,.2));b.add('oak',cyl(.018,.018,.4,0,0,0,8));b.add('iron',box(.08,.08,.2,0,.4,0),1.1);b.pop();
  for(let i=0;i<3;i++){b.push(xf(-3.9+i*.75,.45,1.62,-.18));b.add(['sh_binsenfurt','sh_garbenau','sh_quendelstein'][i],A.shieldGeo(.6,.78));b.pop()}for(let i=0;i<4;i++)b.add('steel',beam(V(5.55,0,1.4+i*.12),V(5.3,1.7,1.2+i*.12),.03));A.log(b,-4.2,0,3.3,1.7,.2,.5);A.log(b,-4,0,3.8,1.7,.18,.45)}
 if(k==='wall'){b.push(at(0,0,-.6,-.12,.78));A.wall(b,[-6.2,0],[2.6,0],[0,1],-.4,5.2,{});A.roundTower(b,4,0,2.55,-.4,7.6,{});b.push(at(4,7.6,0));A.flagpole(b,'quendelstein',4,1.9,1.6);b.pop();for(const x of[-4.4,-1])wk2(x,0,5.35,.1,S1({house:'quendelstein',seed:x+9,shield:x<-2}));b.add('ashlar',box(.3,4.9,1.9,-6.25,2.6,0),1);b.pop();reseed(4);for(let i=0;i<9;i++)b.add('ashlar',block(.75,.42,.5,-3.8+(i%4)*.82+(i>3?.4:0)+(i>6?.4:0),i>6?.86:i>3?.43:0,3.7),rnd(.9,1.1));for(const s of[-1,1])0}}
function figs(){plot();const o=[['sturmhut','great'],['binsenfurt','bascinet'],['garbenau','great'],['quendelstein','great']];o.forEach(([h,m],i)=>wk2(-3.6+i*1.15,2.8,0,.15,{kind:'knight',house:h,helm:m,shield:true,weapon:i%2?'spear':'sword',dir:i%2?[0,1,.03]:[-.15,1,.2],hands:{L:[.27,1.1,.3],R:[-.36,1.12,.22]},seed:i+1}));wk2(1.1,2.8,0,.1,S1({}));wk2(2.1,2.8,0,-.6,{kind:'soldier',house:'sturmhut',helm:'kettle',look:.9,hands:{L:[.52,1.86,.45],R:[-.16,1.5,.06]},pole:{L:[0,-1,0],R:[-1,.2,-.6]},weapon:'bow',feet:{L:[.24,.09,.05],R:[-.2,.09,-.05]}});b.push(at(-1.6,0,-1.2,1.05));F.rider(b,{house:'garbenau',horse:{coat:'#4a2c1a',phase:.6,house:'garbenau'}});b.pop();b.push(at(2.6,0,-.6,1.2));F.rider(b,{house:'binsenfurt',helm:'bascinet',horse:{coat:'#7a5233',phase:2}});b.pop()}
// ---------- Baukasten ----------
const PA=.41,PEL=.44;// Azimut und Neigung der gemeinsamen Kamera
function patchGround(cx,cz,rx,rz,wet=0){const r=1;const g=grid(120,40,(u,v)=>{const a=u*2*PI;return[Math.cos(a)*v*rx,-.02,Math.sin(a)*v*rz,Math.cos(a)*v*rx,Math.sin(a)*v*rz]});const m=patch(new THREE.MeshStandardMaterial({...T.ground,roughness:1,transparent:true,envMapIntensity:0}),`{vec3 q=vec3(vWP.x,0.,vWP.z);vec2 l=(vWP.xz-vec2(${cx.toFixed(3)},${cz.toFixed(3)}));float ca=${Math.cos(PA).toFixed(4)},sa=${Math.sin(PA).toFixed(4)};l=vec2(l.x*ca-l.y*sa,l.x*sa+l.y*ca)/vec2(${rx.toFixed(2)},${rz.toFixed(2)});float d=length(l);float n=f3(q*.55);vec3 g=mix(vec3(.13,.17,.055),vec3(.23,.235,.085),n3(q*3.));vec3 e=vec3(.30,.225,.135);float k=smoothstep(.42,.6,f3(q*.55+3.)+smoothstep(.8,.2,d)*.16);diffuseColor.rgb*=mix(g,e,k)*(.7+.6*n3(q*14.));diffuseColor.a=smoothstep(.98,.80,d+(n-.5)*.42);}`);const me=new THREE.Mesh(g,m);me.position.set(cx,0,cz);me.rotation.y=PA;me.receiveShadow=true;G.add(me);
 const rr=rng(Math.round(cx*7+cz)),arr=[],ca=Math.cos(PA),sa=Math.sin(PA);for(let i=0;i<rx*rz*34;i++){const a=rr()*6.28,q=Math.sqrt(rr())*.80;const x=Math.cos(a)*q*rx,z=Math.sin(a)*q*rz;if(wet&&Math.abs(x)<wet)continue;if(q<.55&&rr()<.8)continue;arr.push([cx+x*ca+z*sa,cz-x*sa+z*ca])}const im=new THREE.InstancedMesh(L.tuft(9,.26,.3,.026),grassM,arr.length),c=new THREE.Color(),dm=new THREE.Object3D();arr.forEach(([x,z],i)=>{dm.position.set(x,0,z);dm.scale.setScalar(.6+.6*rr());dm.rotation.y=rr()*6;dm.updateMatrix();im.setMatrixAt(i,dm.matrix);im.setColorAt(i,c.setRGB(.13+.06*rr(),.165+.05*rr(),.045))});im.receiveShadow=true;im.frustumCulled=false;G.add(im)}
function waterStrip(w,z0,z1,y,fade0=0){// Wasserstreifen in lokaler z-Richtung, Ende laeuft weich aus
 const g=grid(20,40,(u,v)=>[(u-.5)*w,y,z0+(z1-z0)*v,u,v]);const m=patch(new THREE.MeshStandardMaterial({color:'#3f4a42',normalMap:T.ground.normalMap,normalScale:new THREE.Vector2(.22,.22),roughness:.13,envMapIntensity:.9,transparent:true,side:THREE.DoubleSide}),`{vec2 uu=vWU;float n=f3(vWP*.9)-.5;diffuseColor.rgb*=.7+.6*f3(vec3(vWP.x*.6,1.,vWP.z*2.2));diffuseColor.a=smoothstep(1.,.8,uu.y+n*.25)*${fade0?'smoothstep(0.,.2,uu.y+n*.25)*':''}1.;}`,'\nvWU=uv;','\nvarying vec2 vWU;\n');const me=new THREE.Mesh(g,m);me.applyMatrix4(b.top);me.receiveShadow=true;me.renderOrder=2;G.add(me)}
function parts(){const DX=22.3,DV=24.6,dz=DV/Math.sin(PEL);const ca=Math.cos(PA),sa=Math.sin(PA);
 const cell=(i,rx,rz,f,o={})=>{const c=(i%4-1.5)*DX+(o.dx||0),r=(i<4?-1:0)*dz+(o.dz||0);const x=c*ca+r*sa,z=-c*sa+r*ca;reseed(60+i);patchGround(x,z,rx,rz,o.wet||0);b.push(at(x,0,z,o.ry||0));f();b.pop()};
 // 1 Mauerstueck
 cell(0,9.8,7,()=>{A.wall(b,[-6.4,0],[6.4,0],[0,1],-.4,7.2,{});for(const s of[-1,1])b.add('ashlar',box(.3,7.4,2.3,s*6.5,3.5,0),.98)});
 // 2 Rundturm
 cell(1,6.8,6.4,()=>A.roundTower(b,0,0,3.3,-.4,12.6,{}));
 // 3 Viereckturm
 cell(2,6.8,6.4,()=>{A.squareTower(b,6.2,6.2,-.4,12.4);for(const r of[0,PI/2]){b.push(at(0,0,0,r));A.slit(b,0,5,3.12);A.slit(b,r?1.2:-1.2,9,3.12);b.pop()}});
 // 4 Torhaus
 cell(3,11.4,9,()=>{b.push(at(0,0,0,0,.94));A.gatehouse(b,0,false);b.add('cobble',box(3.6,.12,7,0,.0,6.2),1);b.pop()});
 // 5 Wassertor
 cell(4,10.2,9.6,()=>{A.wall(b,[-7,0],[7,0],[0,1],-2,8.6,{gate:{x:0,w:4.8,h:3.4,r:1.9}});b.push(at(0,0,.4));A.portcullis(b,4.8,3.9,1.9);b.pop();for(const s of[-1,1]){b.add('ashlar',box(.3,9,2.3,s*7.1,4.1,0),.98);A.slit(b,s*4.7,6.2,1.25);for(let i=0;i<4;i++){b.add('ashlar',block(1,1.0,1.62,s*2.95,-.2,2.05+i*1.64),rnd(.92,1.02));b.add('ashlar',block(1.2,.16,1.64,s*2.95,.8,2.05+i*1.64),1.06)}for(const z of[3.2,6.4])b.add('oak',cyl(.13,.12,1.5,s*2.75,.6,z,10),.9)}b.add('sh_binsenfurt',A.shieldGeo(1.2,1.5).translate(0,7.0,1.42));b.add('ashlar',box(1.7,1.95,.12,0,7.0,1.24),1.1);b.add('dark',box(4.8,3.4,.1,0,1.7,-1.6));waterStrip(4.9,-1.5,9.4,.1);b.push(at(.35,.0,4.7,PI/2+.05));A.boat(b,4.4,1.35,.6);A.barrel(b,.7,.2,0,.7);A.sack(b,-.5,.2,.1);b.pop()},{wet:2.6,dz:-2});
 // 6 Bergfried
 cell(5,8.6,8,()=>{A.squareTower(b,8,8,-.4,14.6);for(const y of[4,8.4])for(const r of[0,PI/2])b.push(at(0,0,0,r)),A.slit(b,y>5?1.8:-1.8,y,4.02),b.pop();for(const r of[0,PI/2])b.push(at(0,0,0,r)),A.bifora(b,0,11.2,4.04,.8),b.pop();
  b.push(at(1.1,4.9,4));b.add('ashlar',B.extr(B.archPath(0,0,1.9,2,.7,THREE.Shape),.12),1.08);b.add('plank',B.extr(B.archPath(0,0,1.3,1.8,.55,THREE.Shape),.17),.7);b.pop();b.push(at(1.1,0,4));b.add('plank',box(2.4,.12,1.8,0,4.85,.9));for(const x of[-1,1])b.add('oak',block(.2,4.8,.2,x,0,1.6));for(let i=0;i<15;i++)b.add('plank',box(.32,.07,1.1,-1.35-i*.31,4.62-i*.31,.9));for(const z of[.38,1.42])b.add('oak',beam(V(-1.1,4.8,z),V(-5.9,0,z),.12,.22));b.add('oak',beam(V(-1.1,5.8,1.5),V(-5.9,1,1.5),.08));for(let i=0;i<4;i++)b.add('oak',beam(V(-1.4-i*1.4,4.5-i*1.4,1.5),V(-1.4-i*1.4,5.5-i*1.4,1.5),.08));b.pop();
  b.push(at(0,14.6,0));b.add('plaster',block(4.4,2.4,4.4));for(const r of[0,PI/2,PI,-PI/2]){b.push(at(0,0,0,r));A.timberFace(b,4.4,0,2.4,2.2,{posts:4,wins:0});b.pop()}B.hip(b,'shingle',4.6,4.6,2.3,3.6,.6,0);b.push(at(0,5.7,0));A.flagpole(b,'binsenfurt',2.9,1.9,1.55,1);b.pop();b.pop()},{dz:-1});
 // 7 Palas
 cell(6,11,8.4,()=>{const l=15,w=8,h=6.8;b.add('rubble',block(l,h+.4,w,0,-.4,0),1.04);A.quoins(b,l,w,0,h);for(const x of[-5.4,-1.8,1.8,5.4])A.bifora(b,x,4.2,w/2+.02,.92);for(const x of[-5.4,5.4])A.slit(b,x,1.5,w/2+.02,0,.8);b.add('ashlar',block(l+.2,.2,w+.2,0,3.2,0),1.05);b.add('ashlar',block(l+.4,.22,w+.4,0,h-.2,0),1.05);b.add('ashlar',B.extr(B.archPath(0,0,2,2,.8,THREE.Shape),.12).translate(0,.0,w/2),1.1);b.add('plank',B.extr(B.archPath(0,0,1.4,1.85,.65,THREE.Shape),.17).translate(0,0,w/2),.7);for(const x of[-7.1,-3.6,3.6,7.1])b.add('ashlar',B.extr(B.poly([[0,-.3],[1,-.3],[.85,3.8],[0,5.2]]),.75).rotateY(-PI/2).translate(x+.37,0,w/2),.98);
  for(const s of[-1,1]){b.push(at(0,0,0,s*PI/2));b.add('rubble',B.extr(B.poly([[-w/2,h],[w/2,h],[w/2,h+.5],[0,h+5.3],[-w/2,h+.5]]),.6).translate(0,0,l/2-.58),1.05);A.bifora(b,0,h+1.3,l/2+.04,.7);A.bifora(b,0,4.2,l/2+.02,.92);b.pop()}B.gable(b,'tile',l-1.1,w,h,4.7,.0,.45,.2);A.chimney(b,-3.6,h+1.6,-1.8,4.6,.9)});
 // 8 Bruecke
 cell(7,11.4,9.4,()=>{b.push(at(0,0,0,0,.62));A.stoneBridge(b,24,5.2,2.1,1.9,.2);for(let i=0;i<26;i++){const s=i%2?1:-1,z=-9+Math.floor(i/2)*1.5;if(Math.abs(z)<3)continue;const g=L.rockGeo(1+i%4),k=rnd(.25,.6);g.scale(k,k,k);g.rotateY(i);b.add('rock',g.translate(s*(9.7+rnd(-.4,.4)),.08,z),.95)}waterStrip(19.4,-11.5,11.5,.12,1);b.pop()},{wet:7});
 const d=V(Math.sin(PA)*Math.cos(PEL),Math.sin(PEL),Math.cos(PA)*Math.cos(PEL));const mid=V(-dz/2*sa,0,-dz/2*ca);const hh=(4*DX+3.5)/2*H/W;cam=new THREE.OrthographicCamera(-hh*W/H,hh*W/H,hh,-hh,1,600);const up=V(0,1,0);const vu=V(0,0,0).crossVectors(d,V(0,0,0).crossVectors(up,d)).normalize();const c=mid.clone().addScaledVector(vu,+(Q.get('up')||6.3));cam.position.copy(c).addScaledVector(d,250);cam.lookAt(c);sunDir=V(-.55,.72,.62).normalize();center=mid;ext=72}
// ---------- Gefecht und Weiden ----------
// Eigener Trupp: Mitte, Blickrichtung (Winkel um y, 0 = +z), Massstab der Figuren
var OWN,FOE;function geo(){const q=(Q.get('own')||'44.6_-63.6').split('_').map(Number),e=(Q.get('foe')||'33.4_-67.0').split('_').map(Number);const a=Math.atan2(e[0]-q[0],e[1]-q[1]);OWN={x:q[0],z:q[1],a:a-Number(Q.get('oa')||.26)};FOE={x:e[0],z:e[1],a:a+PI-Number(Q.get('fa')||.12)}}
// Abstand zur Bodenmarkierung: abgerundetes Rechteck im Truppkoordinatensystem (u quer, v nach vorn)
const MW=3.4,MD=1.6,MR=.9,MV=-.25;
function mark(x,z){if(!OWN)geo();const c=Math.cos(OWN.a),s=Math.sin(OWN.a),dx=x-OWN.x,dz=z-OWN.z,u=dx*c-dz*s,v=dx*s+dz*c-MV;const a=Math.abs(u)-MW+MR,d=Math.abs(v)-MD+MR;return Math.abs(Math.hypot(Math.max(a,0),Math.max(d,0))+Math.min(Math.max(a,d),0)-MR)}
function trample(x,z){if(!OWN)geo();const d=Math.min(Math.hypot(x-OWN.x,z-OWN.z),Math.hypot(x-FOE.x,z-FOE.z)+1,Math.hypot(x-54,z+57.5)+2);return .32+.4*ss(4,13,d)}
function groundLine(){const c=Math.cos(OWN.a),s=Math.sin(OWN.a),pts=[];const cor=[[MW-MR,MD-MR,0],[-MW+MR,MD-MR,PI/2],[-MW+MR,-MD+MR,PI],[MW-MR,-MD+MR,PI*1.5]];const raw=[];for(const[u,v,a0]of cor)for(let i=0;i<=14;i++){const a=a0+i/14*PI/2;raw.push([u+Math.cos(a)*MR,v+Math.sin(a)*MR])}raw.push(raw[0]);
 for(let i=0;i<raw.length-1;i++){const[p,q]=[raw[i],raw[i+1]],l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.round(l/.12));for(let k=0;k<n;k++)pts.push([p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n])}
 const P=[],U=[],I=[],n=pts.length,K=4;let sl=0;for(let i=0;i<=n;i++){const p=pts[i%n],o=pts[(i+n-1)%n],q=pts[(i+1)%n];let tx=q[0]-o[0],ty=q[1]-o[1];const l=Math.hypot(tx,ty)||1;tx/=l;ty/=l;const w=.118;for(let k=0;k<=K;k++){const t=k/K*2-1,u=p[0]+ty*w*t,v=p[1]-tx*w*t+MV;const x=OWN.x+u*c+v*s,z=OWN.z-u*s+v*c;P.push(x,hf(x,z)+.045,z);U.push(sl,k/K)}sl+=.12}
 for(let i=0;i<n;i++)for(let k=0;k<K;k++){const a=i*(K+1)+k;I.push(a,a+K+1,a+1,a+1,a+K+1,a+K+2)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3));g.setIndex(I);
 const m=patch(new THREE.MeshStandardMaterial({color:'#dccba3',roughness:1,envMapIntensity:0,transparent:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,userData:{flat:1}}),`{float e=abs(vMU.y-.5)*2.;float n=n3(vWP*7.);diffuseColor.rgb=mix(diffuseColor.rgb*(.9+.12*n),vec3(.024,.016,.011),smoothstep(.70,.80,e));diffuseColor.a=.97*smoothstep(1.,.9,e);}`,'\nvMU=uv;','\nvarying vec2 vMU;\n');const me=new THREE.Mesh(g,m);me.receiveShadow=true;me.renderOrder=1;G.add(me)}
const FS=1.4;
function figure(p,F0,u,v,d,o={}){const c=Math.cos(F0.a),s=Math.sin(F0.a),x=F0.x+u*c+v*s,z=F0.z-u*s+v*c,m=at(x,hf(x,z)-.02,z,F0.a+d,FS*(o.k||rnd(.97,1.035)));PP.put(p,m,{seed:Math.round(x*31+z*17)&1023,...o});return m}
function bannerAt(m,h,H,w,fh,s,ry){const q=V(-.17,0,.28).applyMatrix4(m);b.push(at(q.x,q.y+.02,q.z,ry));A.flagpole(b,h,H,w,fh,s);b.pop()}
function troops(){if(!OWN)geo();for(const[x,z,r,o]of[[35,-43.6,.1,{L:8.5,W:5.4,h1:2.5,roof:'thatch',rise:3.6}],[52.9,-41.4,-.2,{L:7.6,W:5.2,h1:2.6,roof:'shingle',rise:3.4}]]){reseed(x|0);b.push(at(x,hf(x,z)-.05,z,r+PI));A.house(b,o);b.pop()}reseed(Number(Q.get('sd')||811));groundLine();
 // Schildwall: vorn dicht an dicht, dahinter auf Luecke, Bannertraeger in der Mitte
 const o={house:'binsenfurt'};
 [['wallB',.02,.02],['wallA',.05,-.02],['wallC',0,.03],['wallD',.04,-.02],['wallA',.01,.02],['wallB',-.02,-.03]].forEach(([p,v,d],i)=>figure(p,OWN,(i-2.5)*.89,v+.55,d,{...o,k:1,seed:21+i*7}));
 [['wallD',-2.2,.03],['wallC',-1.3,-.03],['wallB',.72,.02],['wallA',1.62,-.02],['wallD',2.52,.03]].forEach(([p,u,d],i)=>figure(p,OWN,u,-.95,d,{...o,k:1.01,seed:77+i*5}));
 bannerAt(figure('standardK',OWN,-.25,-1.25,.0,{...o,seed:5}),'binsenfurt',6.3,2.2,2.0,1.2,PI-.25);
 // Sturmhut rueckt auf breiter, lockerer Front an
 const e={house:'sturmhut'};
 [['restA',-4.6,.35,.14],['restC',-3.0,1.0,-.04],['restB',-1.35,.7,.08],['restD',.35,1.3,-.08],['restA',2.0,.75,-.14],['restC',3.5,.45,.05],
  ['restB',-4.1,-1.45,.1],['shieldSpear',-2.5,-1.35,.0],['restC',-.85,-1.55,.05],['restA',2.95,-1.4,-.1],['restD',4.4,-1.2,-.05]].forEach(([p,u,v,d],i)=>figure(p,FOE,u,v,d,{...e,seed:131+i*11}));
 bannerAt(figure('standardK',FOE,1.15,-1.9,-.05,{...e,seed:9}),'sturmhut',6.3,2.2,2.0,3.1,PI-.2);
 // Bogenschuetzen, nicht gewaehlt
 const B0={x:55,z:-58.2,a:OWN.a+.12},bo={house:'binsenfurt'};
 [['bowNock',-3.3,.1,.1],['bowWait',-1.7,.3,-.1],['bowWait',0,0,0],['bowReach',1.7,.25,.1],['bowWait',3.3,.0,.15],['bowReach',-2.4,-1.9,0],['bowNock',-.7,-1.7,.1],['bowWait',1.0,-1.9,-.2]].forEach(([p,u,v,d],i)=>figure(p,B0,u,v,d,{...bo,plain:i%4===2?1:0,seed:301+i*13}));
}
function letter(){reseed(Number(Q.get('sd')||41));const P=(p,x,z,a,o={})=>PP.put(p,at(x,hf(x,z)-.02,z,a,1.3),{house:'binsenfurt',plain:1,seed:Math.round(x*13-z*7),...o});
 const pos=[];for(let i=0;i<900&&pos.length<34;i++){const c=[[67,-82,7,5],[80,-90,6,5],[73,-97,7,4],[60,-92,5,4]][i%4];const a=rnd(6.28),r=Math.sqrt(rnd());const x=c[0]+Math.cos(a)*r*c[2],z=c[1]+Math.sin(a)*r*c[3];if(L.river(x,z)[0]<13||pos.some(q=>Math.hypot(q[0]-x,q[1]-z)<1.7))continue;pos.push([x,z])}
 const main=-.6;pos.forEach(([x,z],i)=>sheep(x,z,i,1.3,main+rnd(-1.5,1.5)+(i%5===0?PI:0)));
 P('herd',65.9,-86.4,2.75,{coat:'#6a5238',hood:'#6e5b3c'});
 A.fence(b,[[46,-62],[53.5,-80],[52.5,-96],[58,-110]],hf);
 // Reiter des Hauses Sturmhut am Waldrand
 const h=(p,x,z,a,c,s)=>{const m=at(x,hf(x,z)-.03,z,a,1.42);PP.put(p,m,{house:'sturmhut',horse:c,seed:s});return m};
 const ra=Number(Q.get('ra')||-1.05);
 [['horse0',74,-108,0,[.55,.48,.42]],['horse3',78.4,-110.6,.08,[1.25,1.1,.95]],['horse0',82.6,-107.4,-.06,[1.8,1.7,1.5]],['horse0',82.4,-113.4,.05,[.8,.68,.58]],['horse4',87.0,-111.4,0,[.45,.4,.37]],['horse0',90.6,-108.8,.04,[1.1,.95,.8]]].forEach(([p,x,z,d,c],i)=>{const m=h(p,x,z,ra+d,c,i+61);if(i===1){const q=V(-.44,.96,.30).applyMatrix4(m);b.push(at(q.x,q.y,q.z,.15));A.flagpole(b,'sturmhut',5.4,2.5,2.3,2.2);b.pop()}});
}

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

const fg=(pose,x,z,ry=0,o={},y=null)=>PP.put(pose,at(x,y??hf(x,z),z,ry,(o.s||1)*(.955+.09*rnd())),o);
if(MODE==='sheet'&&Q.get('bro'))brothers();else if(MODE==='sheet'){const n=(Q.get('p')||'').split('_').filter(Boolean);const cols=+(Q.get('cols')||8),yaw=+(Q.get('yaw')||.5);const rows=Math.ceil(n.length/cols);n.forEach((p,i)=>{const h=['sturmhut','quendelstein','binsenfurt','garbenau'][i%4];fg(p,(i%cols-(cols-1)/2)*1.75,-Math.floor(i/cols)*2.6,yaw,{house:h,s:1},0)});cam=new THREE.PerspectiveCamera(rows>1?12.5:10,W/H,1,200);cam.position.set(0,13,34);cam.lookAt(0,.9,-(rows-1)*1.3);sunDir=V(-.45,.72,.62).normalize();center=V(0,2,0);ext=14}
else if(MODE==='parts')parts();
else if(BLD){if(MODE==='fig'){cam=new THREE.PerspectiveCamera(20,W/H,1,200);cam.position.set(2,6,21);cam.lookAt(-.6,1.2,.5);figs()}else{cam=new THREE.PerspectiveCamera(18,W/H,1,200);const wl=MODE==='b_wall';cam.position.set(17,19.5,39);cam.lookAt(.15,2.6,0);building(MODE.slice(2))}sunDir=V(-.55,.72,.62).normalize();center=V(0,2,0);ext=14}
else if(SG)siege();else{world();if(MODE==='troops')troops();if(LE)letter();if(MK)marks();if(WIN)win();if(LOSS)loss()}
const pt=PP.finish(M,G,{low:RT});if(pt)log('figuren-tris '+pt);const built=b.build(M);S.add(built);log('tris '+built.userData.tri);
if(RT){const F=+(Q.get('f')||300);const sun=new THREE.DirectionalLight(new THREE.Color(1,.90,.75),5.6),hemi=new THREE.HemisphereLight(new THREE.Color(.66,.80,1),new THREE.Color(.42,.38,.27),1.15);S.add(sun,sun.target,hemi);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const e=64;const c=sun.shadow.camera;c.left=c.bottom=-e;c.right=c.top=e;c.near=1;c.far=320;sun.shadow.bias=-.0006;sun.shadow.normalBias=.12;sun.target.position.set(24,0,-4);sun.position.copy(sun.target.position).addScaledVector(sunDir,160);
 if(Q.get('dbg')){const o=[];S.traverse(m=>{if(m.isMesh){const g=m.geometry,n=(g.index?g.index.count:g.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);o.push([Math.round(n/1000),m.name||m.material.type,m.isInstancedMesh?m.count:1,m.castShadow?'S':''])}});o.sort((a,b)=>b[0]-a[0]);log(JSON.stringify(o.slice(0,28)))}
 R.info.autoReset=false;const gl=R.getContext(),px=new Uint8Array(4),di=gl.getExtension('WEBGL_debug_renderer_info'),tq=gl.getExtension('EXT_disjoint_timer_query_webgl2');const med=a=>{a=[...a].sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.95)]].map(v=>+v.toFixed(2)):null};
 const sync=[],cpu=[],gpu=[],pend=[];const poll=()=>{while(pend.length&&gl.getQueryParameter(pend[0],gl.QUERY_RESULT_AVAILABLE)){const q=pend.shift();if(!gl.getParameter(tq.GPU_DISJOINT_EXT))gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q)}};
 for(let i=0;i<20;i++){R.info.reset();R.render(S,cam);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}
 let n=0;const fr=()=>{poll();if(n<F){R.info.reset();const a=performance.now();let q=null;if(tq){q=gl.createQuery();gl.beginQuery(tq.TIME_ELAPSED_EXT,q)}R.render(S,cam);if(q){gl.endQuery(tq.TIME_ELAPSED_EXT);pend.push(q)}const m=performance.now();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);const z=performance.now();cpu.push(m-a);sync.push(z-a);n++;return void setTimeout(fr,0)}
  if(pend.length&&n++<F+400)return void setTimeout(fr,5);const all={calls:R.info.render.calls,tri:R.info.render.triangles};R.shadowMap.autoUpdate=false;R.info.reset();R.render(S,cam);const main={calls:R.info.render.calls,tri:R.info.render.triangles};log('MESSUNG '+JSON.stringify({gpuName:di&&gl.getParameter(di.UNMASKED_RENDERER_WEBGL),size:[gl.drawingBufferWidth,gl.drawingBufferHeight],msaa:gl.getParameter(gl.SAMPLES),frames:F,mitSchatten:all,nurHaupt:main,gpuMs_median_p95:med(gpu),gpuN:gpu.length,cpuMs:med(cpu),gesamtMs:med(sync),programme:R.info.programs.length,texturen:R.info.memory.textures}));window.__done=true};fr();throw null}
if(MODE==='parts')R.clippingPlanes=[new THREE.Plane(V(0,1,0),.03)];
// ---------- Akkumulation ----------
const sun=new THREE.DirectionalLight(new THREE.Color(1,.90,.75),LOSS?2.9:5.9),dome=new THREE.DirectionalLight(0xffffff,1);const amb=new THREE.HemisphereLight(new THREE.Color(.75,.85,1),new THREE.Color(.50,.44,.30),.26);S.add(sun,sun.target,dome,dome.target,amb);
for(const[l,sz]of[[sun,8192],[dome,4096]]){l.castShadow=true;l.shadow.mapSize.set(sz,sz);const c=l.shadow.camera;c.left=c.bottom=-ext;c.right=c.top=ext;c.near=1;c.far=ext*4+60;l.shadow.bias=-.0004;l.shadow.normalBias=ext/sz*2.4;l.shadow.radius=1;l.target.position.copy(center)}
const w2=Math.round(W*SS),h2=Math.round(H*SS);const rt=new THREE.WebGLRenderTarget(w2,h2,{type:THREE.HalfFloatType,samples:4}),acc=new THREE.WebGLRenderTarget(w2,h2,{type:THREE.FloatType,depthBuffer:false});
const qs=new THREE.Scene(),qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));qs.add(quad);const vs=`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const addM=new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:`uniform sampler2D t;varying vec2 u;void main(){gl_FragColor=min(texture2D(t,u),vec4(24.));}`,uniforms:{t:{value:rt.texture}},blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,depthTest:false,depthWrite:false,transparent:true});
const EX=+(Q.get('ex')||(BLD?.72:SG?.63:.79));
const outM=new THREE.ShaderMaterial({vertexShader:vs,uniforms:{t:{value:acc.texture},k:{value:1/N},px:{value:new THREE.Vector2(1/W,1/H)},bg:{value:BLD?1:0},ex:{value:EX}},depthTest:false,fragmentShader:`uniform sampler2D t;uniform float k,bg,ex;uniform vec2 px;varying vec2 u;
vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
vec3 aces(vec3 c){c*=ex/.6;mat3 i=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);mat3 o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);return clamp(o*rrt(i*c),0.,1.);}
vec3 g(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec4 one(vec2 p){vec4 c=texture2D(t,p)*k;float a=bg>.5?clamp(c.a,0.,1.):1.;vec3 q=g(aces(c.rgb/max(a,.001)));return vec4(mix(vec3(248.,241.,224.)/255.,q,a),1.);}
vec4 box(vec2 p){vec4 s=vec4(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=one(p+vec2(i,j)*px*.33);return s/9.;}
void main(){vec4 c=box(u);vec4 n=(box(u+vec2(px.x,0.))+box(u-vec2(px.x,0.))+box(u+vec2(0.,px.y))+box(u-vec2(0.,px.y)))*.25;c.rgb=clamp(c.rgb+(c.rgb-n.rgb)*${BLD?'.35':'.28'},0.,1.);float l=dot(c.rgb,vec3(.3,.59,.11));if(bg<.5){c.rgb=mix(vec3(l),c.rgb,${LOSS?'.80':'1.05'});c.rgb=clamp((c.rgb-.035)*1.05,0.,1.);c.rgb=mix(c.rgb,c.rgb*c.rgb*(3.-2.*c.rgb),.38);}gl_FragColor=vec4(c.rgb,1.);}`});
const hal=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
const t1=V(0,0,0),t2=V(0,0,0);t1.crossVectors(sunDir,V(0,1,0)).normalize();t2.crossVectors(sunDir,t1);
let i=0;R.setRenderTarget(acc);R.setClearColor(0,0);R.clear();R.setRenderTarget(null);R.autoClear=true;
function step(){for(let q=0;q<2&&i<N;q++,i++){const a=hal(i+1,2),c=hal(i+1,3),e=hal(i+1,5),f=hal(i+1,7);const r=Math.sqrt(a)*.011,p=c*2*PI;const sd=sunDir.clone().addScaledVector(t1,Math.cos(p)*r).addScaledVector(t2,Math.sin(p)*r).normalize();sun.position.copy(center).addScaledVector(sd,ext*2+20);
  const y=.06+.94*e,ph=f*2*PI,s=Math.sqrt(1-y*y);const dd=V(Math.cos(ph)*s,y,Math.sin(ph)*s);dome.position.copy(center).addScaledVector(dd,ext*2+20);const toSun=Math.max(0,dd.dot(sunDir));dome.color.setRGB(.62+.5*toSun**4+.18*(1-y),.76+.35*toSun**4+.12*(1-y),1.0);dome.intensity=LOSS?2.75:2.3;
  cam.setViewOffset(W,H,hal(i+1,11)-.5,hal(i+1,13)-.5,W,H);cam.updateProjectionMatrix();if(water)water.visible=true;
  if(VOL)volPre(i);R.setRenderTarget(rt);R.setClearColor(BLD?0:FOGC,BLD?0:1);R.clear();R.render(S,cam);R.autoClear=false;R.setRenderTarget(acc);quad.material=addM;R.render(qs,qc);R.autoClear=true;R.setRenderTarget(null)}
 if(i<N)return void setTimeout(step,0);quad.material=outM;R.setRenderTarget(null);R.render(qs,qc);log('fertig');window.__done=true}
step();
