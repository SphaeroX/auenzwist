import * as L from './lib.mjs';import * as B from './body.mjs';
const {add,sub,mul,norm,mix,rot,mm,app,rc,U,off,mesh,noise,ss,basis,isect,ell,cl}=L;
export default function(){
 const swP=[-.335,.968,.225];
 const S=B.skeleton({pelvis:{p:[-.050,.962,0],r:[14,0,-4]},chest:[-16,-3,6.5],head:[-14,2,-1],
  footR:{p:[-.095,-.05],yaw:-20},footL:{p:[.135,.165],yaw:34},
  handR:{p:swP,a:[1,0,.15],s:[0,.95,-.25],r:.018,pole:[-.75,-.25,-.75]},
  handL:{p:[.265,1.045,.225],a:[.10,1,-.05],s:[.85,-.1,.52],r:.016,pole:[.8,-.5,-.6]}});
 const O=.017,tor=B.torso(S,O),aR=B.arm(S,'R',O*.62),aL=B.arm(S,'L',O*.62),lR=B.leg(S,'R',O*.55),lL=B.leg(S,'L',O*.55),fR=B.foot(S,'R',.004),fL=B.foot(S,'L',.004);
 const cr=[B.creases(S.shR,S.elR,1,.0035),B.creases(S.elR,S.wrR,.05,.004),B.creases(S.elR,S.wrR,1,.004,.09,1.2),B.creases(S.shL,S.elL,1,.0035),B.creases(S.elL,S.wrL,.05,.004),B.creases(S.knR,S.anR,1,.005,.10),B.creases(S.knL,S.anL,1,.005,.10),B.creases(S.knR,S.anR,.12,.003,.08),B.creases(S.knL,S.anL,.12,.003,.08)];
 const hR=B.hand(S,'R',{o:.0022}),hL=B.hand(S,'L',{o:.004,mitten:true});
 const body=U(.03,tor,aR,aL,lR,lL);const mail0=(x,y,z)=>{let d=U(.02,body,fR,fL)(x,y,z);let c=0;for(const q of cr)c+=q(x,y,z);return d-c-.002*noise(x*26,y*26,z*26)};
 const lo=[-.75,.0,-.35],hi=[.75,1.62,.45];const parts=[];
 parts.push({mat:'mail',g:mesh(mail0,lo,hi,.005)});
 parts.push({mat:'mail',g:mesh(U(.01,hR,hL),[-.6,.8,-.1],[.45,1.3,.45],.0024)});
 const cf=B.coif(S,{face:false,o:.007,cape:.02,y0:-.02});parts.push({mat:'mail',g:mesh(cf,[-.4,1.2,-.3],[.4,1.85,.35],.0042)});
 parts.push(B.greatHelm(S));
 const base=L.bake(U(.03,tor,lR,lL),[-.42,.0,-.36],[.42,1.65,.40],.012);
 const sh={p:[.375,1.03,.300],R:mm(rot(35,-3,-4),L.I3)};
 const g=B.gown(S,base,{hem:1.17,hw:.80,slit:.52,nu:42,nv:110,ao:.014,wind:[.15,0,-.1],frames:230});
 const cm=L.clothMesh(g,{t:.003});parts.push({mat:'surcoat',g:cm.out},{mat:'lining',g:cm.inn});
 const W=S.waist;const b1=B.belt(g,S,a=>W[1]+.005,{w:.015,tail:.26,buckleA:-.12});parts.push(b1.parts);
 const b2=B.belt(g,S,a=>W[1]-.055-.045*Math.sin(a+.25),{w:.019,tail:0,ex:.007,mat:'leatherD'});parts.push(b2.parts);
 const sc=add(b2.at(1.45),[.03,.03,0]);parts.push(B.scabbard(sc,rot(0,24,9)));
 parts.push(B.sword(add(swP,[0,-.080,0]),rot(10,0,1.5),{B:.80}));
 parts.push(B.shield({W:.55,...sh}).parts);
 // Kniebuckel mit Riemen, Radsporen
 for(const k of['R','L']){const z=app(S['Rf'+k],[0,0,1]);const kn=S['kn'+k],R=basis(norm(sub(S['hip'+k],S['an'+k])),z);
  
  const an=S['an'+k],Rf=S['Rf'+k],q=v=>B.T(an,Rf,v);parts.push({mat:'leather',g:L.tube([q([-.044,-.035,-.03]),q([-.043,-.012,.035]),q([0,.022,.055]),q([.043,-.012,.035]),q([.044,-.035,-.03])],[.007,.002],{box:true,n:40,up:z})},{mat:'brass',g:L.merge([L.tube([q([-.043,-.028,.0]),q([-.040,-.03,-.055]),q([0,-.03,-.088]),q([.040,-.03,-.055]),q([.043,-.028,.0])],.0036,{n:40,seg:8,up:[0,1,0]}),L.tube([q([0,-.03,-.088]),q([0,-.024,-.118])],.0036,{n:4,seg:8}),mesh(ell([0,0,0],[.008,.008,.012]),[-.02,-.02,-.02],[.02,.02,.02],.002,{xf:{p:q([0,-.023,-.125]),R:Rf}})])})}
 return parts}
