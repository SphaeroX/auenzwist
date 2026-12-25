import * as L from './lib.mjs';import * as B from './body.mjs';import * as K from './kit.mjs';const{add,sub,mul,norm,mix,rot,mm,app,U,mesh,basis,ell,isect}=L;
export default()=>{const gp=[-.235,1.225,.235];const S=B.skeleton({pelvis:{p:[-.03,.955,0],r:[10,0,-3]},chest:[8,-2,4],head:[-24,2,0],footR:{p:[-.12,-.04],yaw:-24},footL:{p:[.16,.13],yaw:28},
 handR:{p:gp,a:norm([-.28,.62,-.72]),s:norm([-.35,-.6,-.4]),r:.015,pole:[-.7,-1,-.1]},handL:{p:[.36,1.00,.16],a:[-.1,.25,1],s:[.98,.1,.05],r:.016,pole:[.6,-.1,-.9]}});
 const O=.017,P=[],cr=[...K.wrinkles(S,'R',.0035),...K.wrinkles(S,'L',.0035),...K.legWr(S,'R'),...K.legWr(S,'L')];
 P.push({mat:'mail',g:mesh(K.disp(U(.02,U(.03,B.torso(S,O),B.arm(S,'R',.015),B.arm(S,'L',.015),B.leg(S,'R',.009),B.leg(S,'L',.009)),B.foot(S,'R',.004),B.foot(S,'L',.004)),cr),K.LO,K.HI,.0055)},K.hands(S,'leather',{o:.003}));
 P.push({mat:'mail',g:mesh(L.cut(B.coif(S,{cape:.12,o:.020,vent:true}),L.loc((x,y,z)=>.02-y,S.head,S.Rh)),[-.45,1.1,-.35],[.45,1.9,.4],.0045)},{mat:'skin',g:B.headMesh(S,{beard:0,wide:.98})},B.bascinet(S));
 const G=K.gownParts(S,K.collider(S,O),{hem:1.03,hw:.80,slit:.40,slitB:.34,nu:38,nv:100,frames:210,wind:[-.3,0,.1]},'surcoat','lining',{t:.003});P.push(G.parts);
 const W=S.waist;P.push(B.belt(G.g,S,a=>W[1]-.05-.03*Math.sin(a+.3),{w:.021,tail:.24,buckleA:.0,ex:.006}).parts);const b2=B.belt(G.g,S,a=>W[1]-.05-.03*Math.sin(a+.3),{w:.01,tail:0});P.push(B.scabbard(add(b2.at(1.35),[.03,-.01,0]),rot(0,20,8)));
 const a=S.P.handR.a;const y=norm(mul(a,-1));P.push(B.sword(gp,basis(y,[-.45,.2,1]),{B:.78}));
 for(const k of['R','L']){const z=app(S['Rf'+k],[0,0,1]);P.push({mat:'steel',g:mesh(L.cut(isect(ell([0,0,.018],[.070,.074,.066]),(x,y,q)=>-q+.018,.006),ell([0,0,.018],[.066,.070,.062]),.002),[-.09,-.09,-.02],[.09,.09,.1],.003,{xf:{p:S['kn'+k],R:basis(sub(S['hip'+k],S['an'+k]),z)}})})}
 P.push(B.shield({W:.50,v0:.15,p:[.475,1.01,.17],R:rot(62,-3,4)}).parts);return P}
