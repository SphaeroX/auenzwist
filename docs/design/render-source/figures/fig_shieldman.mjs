import * as L from './lib.mjs';import * as B from './body.mjs';import * as K from './kit.mjs';const{add,sub,mul,norm,mix,rot,mm,U,mesh,basis,rc,smax}=L;
export default()=>{const S=B.skeleton({pelvis:{p:[0,.865,-.02],r:[-24,8,0]},chest:[4,10,0],head:[20,-10,0],footR:{p:[-.20,-.27],yaw:-52},footL:{p:[.14,.27],yaw:8},
 handR:{p:[-.44,1.12,.16],a:norm([.12,.80,.58]),s:[-.95,.05,.12],r:.016,pole:[-.8,-.3,-.9]},handL:{p:[.12,1.14,.40],a:[.1,1,0],s:[.35,0,.94],r:.016,pole:[.9,-.6,-.1]}});
 const O=.016,col=K.collider(S,O),P=[];
 const G0=K.gownParts(S,col,{hem:.99,ch:.335,wst:.35,hw:.44,slit:.30,slitB:.3,nu:26,nv:80,bend:6e-6,frames:170,noCinch:false},'linen','linen',{t:.010,disp:K.quilt});P.push(G0.parts);
 const cd=K.cloud(G0.g.X,.016,[-.5,0,-.55],[.5,1.7,.55]);const col2=K.collider(S,O+.014,[cd,B.leg(S,'R',.03),B.leg(S,'L',.03)]);const G=K.gownParts(S,col2,{hem:.80,ch:.37,wst:.38,hw:.56,slit:.16,slitB:.16,nu:34,nv:84,bend:1e-4,frames:170,wind:[0,0,0],blouse:.03,ao:.02},'mail','mail',{t:.006});P.push(G.parts);
 const cr=[...K.wrinkles(S,'R',.004),...K.wrinkles(S,'L',.004)];P.push({mat:'mail',g:mesh(K.disp(U(.03,B.arm(S,'R',.017,.92),B.arm(S,'L',.017,.92)),cr),K.LO,K.HI,.005)});
 P.push({mat:'mail',g:mesh(L.cut(B.coif(S,{cape:.10,o:.013,vent:true}),L.loc((x,y,z)=>.055-y,S.head,S.Rh)),[-.45,1.0,-.35],[.45,1.9,.45],.0045)},{mat:'skin',g:B.headMesh(S)},B.kettleHat(S));
 P.push(K.hose(S,'brown',.002),K.boots(S,'leather',.22),K.hands(S,'leather',{o:.002}));
 const W=S.waist;P.push(B.belt(G.g,S,a=>W[1]-.01,{w:.018,tail:.2,buckleA:.2,ex:.004}).parts);
 P.push(B.shield({W:.64,v0:.24,p:[.13,1.06,.50],R:rot(4,-6,2)}).parts);
 // Einhandaxt mit Bartblatt
 const a=norm(S.P.handR.a),p=S.P.handR.p,R=basis(a,[-1,0,0]);const at=(x,y,z)=>add(p,add(add(mul(R[0],x),mul(R[1],y)),mul(R[2],z)));P.push(K.shaft(at(0,-.16,0),at(0,.52,0),.0155,.0135),{mat:'steel',g:mesh(axe(.15,.155,.10),[-.05,-.16,-.06],[.05,.12,.2],.0025,{xf:{p:at(0,.47,0),R:mm(R,rot(90*0))}})});return P}
// Axtblatt in y/z-Ebene, Schneide bei +z
export const axe=(len,edge,beard)=>(x,y,z)=>{const t=L.cl(z/len);const top=.022+.030*t*t+.0*t,bot=-(.022+beard*Math.pow(t,1.6)*.9);const ed=z-len+.35*Math.pow(y+beard*.25,2)*4;const th=.0105*(1-t)+.0012+.006*Math.max(0,1-Math.abs(z)/.03);let d=smax(smax(y-top,bot-y,.004),smax(ed,Math.abs(x)-th,.002),.003);d=smax(d,-z-.022,.003);const eye=rc([0,-.028,0],[0,.026,0],.0215)(x,y,z);return L.smin(d,smax(eye,Math.abs(y)-.032,.004),.006)};
