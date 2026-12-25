import * as L from './lib.mjs';import * as B from './body.mjs';
const {add,sub,mul,norm,mix,rot,mm,app,rc,U,off,mesh,noise,ss,basis,isect,cut,ell,cl,cross,dot,len}=L;
const LO=[-1.0,-.02,-.6],HI=[1.0,2.0,.7];
export const wrinkles=(S,k,amp=.005)=>{const a=S['sh'+k],e=S['el'+k],w=S['wr'+k];return[B.creases(a,e,1,amp),B.creases(e,w,.08,amp),B.creases(e,w,1,amp*.9,.11,1.15),B.creases(a,e,0,amp*.5,.10,.7)]};
export const legWr=(S,k,amp=.0022)=>[B.creases(S['kn'+k],S['an'+k],1,amp,.10),B.creases(S['kn'+k],S['an'+k],.08,amp,.08),B.creases(S['hip'+k],S['kn'+k],1,amp*.7,.09)];
export const disp=(f,cr,n=.0015)=>(x,y,z)=>{const d=f(x,y,z);if(d>.05||d<-.05)return d;let c=0;for(const q of cr)c+=q(x,y,z);return d-c-n*noise(x*24,y*24,z*24)};
export const sleeves=(S,mat,o,{amp=.005,h=.005}={})=>['R','L'].map(k=>({mat,g:mesh(disp(U(.04,B.arm(S,k,o,.97),(x,y,z)=>L.smax(B.torso(S,o-.004)(x,y,z),-(Math.abs((x-S.chestC[0]))-.05)*1,.03)),wrinkles(S,k,amp)),LO,HI,h)}));
// gestepptes Aermelpaar: Laengskanaele
export const quiltSleeves=(S,mat,o)=>['R','L'].map(k=>{const a=S['sh'+k],e=S['el'+k],w=S['wr'+k];const fr=(p,q)=>{const R=basis(sub(q,p),[.3,.1,1]);return R};const R1=fr(a,e),R2=fr(e,w);const f=B.arm(S,k,o,.97),wr=wrinkles(S,k,.004);
 return{mat,g:mesh((x,y,z)=>{const d=f(x,y,z);if(Math.abs(d)>.05)return d;const v1=[x-a[0],y-a[1],z-a[2]],v2=[x-e[0],y-e[1],z-e[2]];const t=ss(-.03,.03,dot(v2,add(R1[1],R2[1]))*.6);const g=(v,R)=>Math.pow(Math.abs(Math.sin(Math.atan2(dot(v,R[0]),dot(v,R[2]))*4.5)),.6);let c=.007*(g(v1,R1)*(1-t)+g(v2,R2)*t)-.004;for(const q of wr)c+=q(x,y,z);return d-c},LO,HI,.0045)}});
export const hose=(S,mat,o=0)=>({mat,g:mesh(disp(U(.03,B.leg(S,'R',o),B.leg(S,'L',o)),[...legWr(S,'R'),...legWr(S,'L')]),LO,[1,1.1,.8],.0055)});
export const boots=(S,mat='leather',top=.17)=>['R','L'].map(k=>{const a=S['an'+k],n=S['kn'+k],u=norm(sub(n,a)),R=S['Rf'+k];const shaft=(x,y,z)=>L.smax(B.leg(S,k,.007)(x,y,z),(x-a[0])*u[0]+(y-a[1])*u[1]+(z-a[2])*u[2]-top,.004);const cuff=(x,y,z)=>L.smax(B.leg(S,k,.011)(x,y,z),Math.abs((x-a[0])*u[0]+(y-a[1])*u[1]+(z-a[2])*u[2]-top+.008)-.010,.004);
 return[{mat,g:mesh(disp(U(.02,B.foot(S,k,.003),shaft),[B.creases(n,a,1,.005,.10,1.3)]),LO,HI,.004)},{mat,g:mesh(cuff,LO,HI,.004)},{mat:'leatherD',g:mesh(L.loc((x,y,z)=>L.smax(sole(S,k)(x,y,z),y+.074,.002),a,R),LO,HI,.004)}]});
const sole=(S,k)=>{const f=B.foot(S,k,.007),a=S['an'+k],R=S['Rf'+k];return(x,y,z)=>{const p=B.T(a,R,[x,y,z]);return f(p[0],p[1],p[2])}};
export const hands=(S,mat='skin',o={})=>({mat,g:mesh(U(0,B.hand(S,'R',o),B.hand(S,'L',o)),LO,HI,.0028,mat==='skin'?{color:()=>[0.40,.235,.155]}:{})});
export const collider=(S,o,extra=[],lo=[-.5,.0,-.5],hi=[.5,1.75,.55],h=.012)=>L.bake(U(.03,B.torso(S,o),B.leg(S,'R',.01),B.leg(S,'L',.01),...extra),lo,hi,h);
export const gownParts=(S,col,o,mat,lin,cm={})=>{const g=B.gown(S,col,o);const c=L.clothMesh(g,cm);return{g,parts:[{mat,g:c.out},{mat:lin,g:c.inn}]}};
export const quilt=(px)=>.0055*Math.pow(Math.abs(Math.cos(Math.PI*px/.040)),.55);
export const shaft=(a,b,r1,r2,mat='wood')=>({mat,g:L.tube([a,mix(a,b,.33),mix(a,b,.66),b],t=>{const r=r1+(r2-r1)*t;return[r,r]},{seg:14,n:40,up:Math.abs(norm(sub(b,a))[1])>.9?[0,0,1]:[0,1,0]})});
// Lanzen-/Spiessspitze: Blatt mit Grat und Tuelle; p=Tuellenansatz, u=Richtung
export const spearHead=(p,u,z,{l=.24,w=.026}={})=>{const R=basis(u,z);const f=(x,y,zz)=>{const t=(y-.09)/(l-.09);const W=t<0?.001:w*Math.pow(cl(t/.28),.7)*(t>.28?Math.pow(cl(1-(t-.28)/.72),.85):1);const bl=Math.max((Math.abs(x)/Math.max(W,.002)+Math.abs(zz)/(.0065*(1-.5*cl(t)))-1)*.006,.085-y,y-l);const so=rc([0,0,0],[0,.12,0],.0145,.007)(x,y,zz);return L.smin(bl,Math.max(so,-y),.006)};return{mat:'steel',g:mesh(f,[-.04,-.02,-.03],[.04,l+.02,.03],.0022,{xf:{p,R}})}};
export{LO,HI};

// Kollisionskoerper aus Tuchpunkten (unvorzeichenbehafteter Abstand)
export const cloud=(X,r,lo,hi,h=.012)=>{const n=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/h)+1),A=new Float32Array(n[0]*n[1]*n[2]).fill(1);const w=4;for(let i=0;i<X.length;i+=3){const c=[0,1,2].map(k=>Math.round((X[i+k]-lo[k])/h));for(let c2=-w;c2<=w;c2++)for(let b=-w;b<=w;b++)for(let a=-w;a<=w;a++){const p=c[0]+a,q=c[1]+b,s=c[2]+c2;if(p<0||q<0||s<0||p>=n[0]||q>=n[1]||s>=n[2])continue;const o=(s*n[1]+q)*n[0]+p,d=Math.hypot(lo[0]+p*h-X[i],lo[1]+q*h-X[i+1],lo[2]+s*h-X[i+2])-r;if(d<A[o])A[o]=d}}
 return(x,y,z)=>{const p=Math.round((x-lo[0])/h),q=Math.round((y-lo[1])/h),s=Math.round((z-lo[2])/h);return p<0||q<0||s<0||p>=n[0]||q>=n[1]||s>=n[2]?1:A[(s*n[1]+q)*n[0]+p]}};
