import * as L from './lib.mjs';import * as B from './body.mjs';import * as K from './kit.mjs';const{add,sub,mul,norm,mix,rot,U,mesh,app,basis}=L;
export default()=>{const A=norm([1,.13,.10]),Up=norm(sub([0,1,0],mul(A,A[1]))),F=L.cross(A,Up);const O=[-.055,1.525,.125];const at=(a,u,f=0)=>add(O,add(add(mul(A,a),mul(Up,u)),mul(F,f)));
 const bow=at(.765,-.02);const S=B.skeleton({pelvis:{p:[0,.945,0],r:[14,0,-2]},chest:[8,0,6],head:[62,4,-4],shrugL:.0,footR:{p:[-.21,.03],yaw:-12},footL:{p:[.23,.02],yaw:52},
 handL:{p:bow,a:Up,s:norm(add(mul(F,-.8),mul(A,-.55))),r:.016,pole:[0,-.6,-.7]},handR:{p:O,a:Up,s:mul(F,1),r:.006,pole:add(mul(A,-1),[0,-.42,-.25])}});
 const o=.004,col=K.collider(S,o);const P=[];
 const G=K.gownParts(S,col,{hem:1.02,ch:.325,wst:.36,hw:.62,slit:0,slitB:0,nu:32,nv:92,frames:190,blouse:.035,ao:.008},'green','green',{t:.004});P.push(G.parts,K.sleeves(S,'green',.010,{amp:.006}));
 P.push(K.hose(S,'brown',-.004),K.boots(S,'leather',.20),K.hands(S));
 P.push({mat:'ochre',g:mesh(B.coif(S,{cape:.125,o:.016}),[-.45,1.1,-.35],[.45,1.95,.4],.0045)},{mat:'skin',g:B.headMesh(S)});
 const W=S.waist;const b=B.belt(G.g,S,a=>W[1]-.015,{w:.016,tail:.18,buckleA:.2,ex:.004});P.push(b.parts);
 // Koecher an der rechten Huefte mit Pfeilen
 const q=add(b.at(-1.25,.05),[0,-.02,0]),Rq=rot(-20,-16,-10);P.push({mat:'leather',g:mesh(L.cut((x,y,z)=>L.smax(L.scl(L.rc([0,-.42,0],[0,.03,0],.032,.047),[1,1,1.35])(x,y,z),y-.02,.004),L.rc([0,-.38,0],[0,.10,0],.025,.034),.003),[-.08,-.5,-.08],[.08,.08,.08],.004,{xf:{p:q,R:Rq}})});
 const fl=(p,u,z)=>{const R=basis(u,z);return[0,2.09,4.19].map(t=>{const d=app(R,[Math.sin(t),0,Math.cos(t)]);return{mat:'feather',g:L.grid(1,8,(a,v)=>add(add(p,mul(u,-.15*v-.02)),mul(d,.004+a*.014*Math.min(1,v*5)*(1-.4*v))))}})};
 for(let i=0;i<9;i++){const w=i*2.4,r=.006+.0085*Math.sqrt(i)*.9,x=[Math.cos(w)*r,-.3,Math.sin(w)*r*.7],y=[x[0]*1.7,.24+.02*Math.sin(i*5),x[2]*1.7];const a=B.T(q,Rq,x),e=B.T(q,Rq,y);P.push(K.shaft(a,e,.004,.004),fl(e,norm(sub(e,a)),[0,0,1]))}
 // Langbogen im Auszug
 const pts=[];for(let i=-6;i<=6;i++){const t=i/6,u=.80*Math.sin(t*1.40)/Math.sin(1.40);pts.push(at(.780-.36*Math.pow(Math.abs(t),1.9),-.02+u))}P.push({mat:'wood',g:L.tube(pts,t=>{const r=.0055+.0115*Math.sqrt(Math.max(0,1-Math.pow(Math.abs(t*2-1),2.2)));return[r*1.05,r]},{seg:12,n:80,up:F})});
 const s0=at(-.005,0);P.push({mat:'string',g:L.merge([L.tube([pts[0],s0],.0017,{seg:6,n:2,up:[0,0,1]}),L.tube([s0,pts[12]],.0017,{seg:6,n:2,up:[0,0,1]})])});
 const e0=at(-.0,.012,-.02),e1=at(.85,.016,-.022),u=norm(sub(e1,e0));P.push(K.shaft(e0,e1,.0042,.0042),fl(add(e0,mul(u,.20)),u,[0,0,1]),K.spearHead(add(e1,mul(u,-.02)),u,F,{l:.12,w:.010}));
 P.push({mat:'leather',g:mesh(L.isect(B.arm(S,'L',.016),(x,y,z)=>{const v=sub([x,y,z],S.elL),d=norm(sub(S.wrL,S.elL)),t=L.dot(v,d);return Math.max(.07-t,t-.23)},.004),K.LO,K.HI,.004)});return P}
