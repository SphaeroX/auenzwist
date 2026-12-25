import * as L from './lib.mjs';import * as B from './body.mjs';import * as K from './kit.mjs';import{axe}from'./fig_shieldman.mjs';const{add,sub,mul,norm,mix,rot,U,mesh,basis,smax,cl}=L;
export default()=>{const gR=[-.215,1.20,.27];const aR=norm([-.12,.62,-.78]);const S=B.skeleton({pelvis:{p:[.015,.945,0],r:[-10,0,2]},chest:[2,2,-3],head:[14,4,0],footR:{p:[-.14,.16],yaw:-18},footL:{p:[.14,-.13],yaw:26},
 handR:{p:gR,a:aR,s:norm([-.35,-.65,-.35]),r:.017,pole:[-.6,-1,-.1]},handL:{p:[.40,1.06,.20],a:[0,1,0],s:[.8,0,.5],r:.017,pole:[.6,-.4,-.8]}});
 const P=[];const G=K.gownParts(S,K.collider(S,.006),{hem:1.00,ch:.33,wst:.37,hw:.60,slit:0,slitB:0,nu:32,nv:92,frames:190,blouse:.03,ao:.008},'brown','brown',{t:.004});P.push(G.parts,K.sleeves(S,'brown',.010,{amp:.0065}));
 P.push(K.hose(S,'grey',-.002),K.boots(S,'leatherD',.26),K.hands(S));
 P.push({mat:'blue',g:mesh(B.coif(S,{cape:.115,o:.015,peak:.012}),[-.45,1.1,-.35],[.45,1.95,.4],.0045)},{mat:'skin',g:B.headMesh(S,{beard:2,hair:[.10,.085,.07],skin:[.37,.215,.14],wide:1.03})});
 const W=S.waist;const b=B.belt(G.g,S,a=>W[1]-.015,{w:.018,tail:.16,buckleA:.3,ex:.012});P.push(b.parts);
 // Lederschurz: folgt dem Tuch der Vorderseite
 const X=G.g.X,cols=41,rows=60,yT=W[1]-.01,yB=.62;const H=new Float64Array(cols*rows).fill(-9);const x0=W[0],w2=.20;for(let i=0;i<X.length;i+=3){if(X[i+2]<W[2])continue;const c=Math.round((X[i]-x0+w2)/(2*w2)*(cols-1)),r=Math.round((yT-X[i+1])/(yT-yB)*(rows-1));for(let q=-1;q<2;q++)for(let p=-1;p<2;p++)if(c+p>=0&&c+p<cols&&r+q>=0&&r+q<rows)H[(r+q)*cols+c+p]=Math.max(H[(r+q)*cols+c+p],X[i+2])}
 let A=H.map(v=>v<-1?W[2]+.1:v);for(let it=0;it<14;it++){const q=A.slice();for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const g=(a,b)=>A[cl(a,0,rows-1)*cols+cl(b,0,cols-1)];q[r*cols+c]=Math.max(H[r*cols+c]*(it<10?1:0)-(it<10?.003:0),(g(r-1,c)+g(r+1,c)+g(r,c-1)+g(r,c+1))/4)}A=q}
 const hz=(u,v)=>{const c=u*(cols-1),r=v*(rows-1),i=Math.min(cols-2,c|0),j=Math.min(rows-2,r|0),f=c-i,g=r-j;return(A[j*cols+i]*(1-f)+A[j*cols+i+1]*f)*(1-g)+(A[(j+1)*cols+i]*(1-f)+A[(j+1)*cols+i+1]*f)*g+.006};const f=d=>(u,v)=>{const k=.72+.28*Math.min(1,v*3);const uu=.5+(u-.5)*k;return[x0+(uu*2-1)*w2,yT+(yB-yT)*v+.02*v*Math.pow(Math.abs(u-.5)*2,3),hz(uu,v)+d]};P.push({mat:'leather',g:L.merge([L.grid(40,60,f(.004),{flip:true}),L.grid(40,60,f(0))])});
 // Faellaxt auf der Schulter
 const at=t=>add(gR,mul(aR,t));P.push(K.shaft(at(-.26),at(.60),.0165,.0150));const R=basis(aR,[-.25,-1,-.2]);P.push({mat:'steel',g:mesh(axe(.17,.18,.075),[-.05,-.16,-.06],[.05,.12,.22],.0025,{xf:{p:at(.55),R}})});
 // Spaten: Holzblatt mit Eisenschuh
 const p=[.40,0,.20];P.push(K.shaft([p[0],.24,p[2]],[p[0],1.30,p[2]],.0175,.016),K.shaft([p[0]-.06,1.30,p[2]],[p[0]+.06,1.30,p[2]],.016,.016));const bl=(x,y,z)=>{const w=.092-.03*Math.pow(cl(1-y/.30),3);return smax(smax(Math.abs(x)-w,Math.abs(z)-.011*cl(y/.09)-.002,.004),smax(y-.31-.02*Math.cos(x*20),-y+3.2*x*x,.004),.004)};const iron=(x,y,z)=>{const e=bl(x,y,z)-.0025;return smax(e,-(smax(Math.abs(x)-.066,.085-y,.02)),.002)};P.push({mat:'wood',g:mesh(bl,[-.12,-.02,-.03],[.12,.36,.03],.0035,{xf:{p,R:rot(-22)}})},{mat:'steel',g:mesh(smaxf(iron,(x,y,z)=>y-.20),[-.12,-.02,-.03],[.12,.36,.03],.003,{xf:{p,R:rot(-22)}})});
 // Seilrolle ueber der Schulter
 const rp=[];const c=S.chestC;for(let i=0;i<=5*24;i++){const t=i/24*2*Math.PI,k=i/120;const ph=t;const dx=Math.cos(ph),dy=Math.sin(ph);const pt=add(c,[dx*(.0)+.0,0,0]);rp.push([c[0]+dy*.165+dx*.10*0-.0+(-dy*0),c[1]-.02+dy*.30-.0,c[2]+dx*(.165+.012*(k*5%2))+(k-.5)*.045])}
 return P}
const smaxf=(f,g)=>(x,y,z)=>smax(f(x,y,z),g(x,y,z),.003);
