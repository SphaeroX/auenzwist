import * as L from './lib.mjs';import * as B from './body.mjs';import * as K from './kit.mjs';const{add,sub,mul,norm,mix,rot,U,mesh}=L;
export default()=>{const S=B.skeleton({pelvis:{p:[.03,.955,0],r:[-4,0,3]},chest:[8,-1,-5],head:[-14,3,2],footR:{p:[-.15,.09],yaw:-26},footL:{p:[.115,-.03],yaw:16},
 handR:{p:[-.36,1.28,.22],a:[0,1,.0],s:[-.75,0,.45],r:.016,pole:[-.7,-.9,-.3]},handL:{p:[.225,1.03,.115],a:[.2,-.15,1],s:[.92,.3,.1],r:.02,pole:[.9,.0,-.5]}});
 const o=.012,col=K.collider(S,o);const P=[];
 const G=K.gownParts(S,col,{hem:.99,ch:.335,wst:.35,hw:.50,slit:.34,slitB:.3,nu:30,nv:90,bend:4e-6,frames:180,blouse:.01},'linen','linen',{t:.012,disp:K.quilt});P.push(G.parts,K.quiltSleeves(S,'linen',.016));
 P.push(K.hose(S,'blue',.001),K.boots(S,'leather',.13),K.hands(S));
 P.push({mat:'mailF',g:mesh(L.cut(B.coif(S,{cape:.10,o:.012}),L.loc((x,y,z)=>.050-y,S.head,S.Rh)),[-.4,1.2,-.3],[.4,1.9,.35],.0045)},{mat:'skin',g:B.headMesh(S,{beard:1,hair:[.16,.09,.045],skin:[.43,.26,.175]})},B.kettleHat?B.skullCap(S):[]);
 const W=S.waist;const b=B.belt(G.g,S,a=>W[1]-.01-.012*Math.sin(a),{w:.017,tail:.22,buckleA:.1,ex:.010});P.push(b.parts);
 // Dolch und Tasche am Gurt
 const q=b.at(-.75,.02);P.push(B.scabbard(add(q,[0,-.0,0]),rot(-40,6,-8),.24),K.shaft(add(q,[0,.0,0]),add(q,[.008,.10,.0]),.011,.013));
 const p=[-.36,0,.22];P.push(K.shaft([p[0],.0,p[2]],[p[0],2.42,p[2]],.0165,.0135),K.spearHead([p[0],2.40,p[2]],[0,1,0],[.4,0,1],{l:.30,w:.030}));return P}
