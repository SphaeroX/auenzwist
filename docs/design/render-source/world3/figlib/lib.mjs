// ---------- Vektoren ----------
export const V=(x,y,z)=>[x,y,z];
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const len=a=>Math.hypot(a[0],a[1],a[2]), norm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
export const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
export const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x, ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
const D=Math.PI/180;
// Rotationsmatrix als 3 Spaltenvektoren (yaw um y, pitch um x, roll um z), Grad
export const mm=(A,B)=>B.map(c=>app(A,c));
export const app=(M,v)=>[M[0][0]*v[0]+M[1][0]*v[1]+M[2][0]*v[2],M[0][1]*v[0]+M[1][1]*v[1]+M[2][1]*v[2],M[0][2]*v[0]+M[1][2]*v[1]+M[2][2]*v[2]];
export const rot=(yaw=0,pitch=0,roll=0)=>{const cy=Math.cos(yaw*D),sy=Math.sin(yaw*D),cx=Math.cos(pitch*D),sx=Math.sin(pitch*D),cz=Math.cos(roll*D),sz=Math.sin(roll*D);
 const Y=[[cy,0,-sy],[0,1,0],[sy,0,cy]],X=[[1,0,0],[0,cx,sx],[0,-sx,cx]],Z=[[cz,sz,0],[-sz,cz,0],[0,0,1]];return mm(mm(Y,X),Z)};
export const I3=[[1,0,0],[0,1,0],[0,0,1]];
export const basis=(y,zh)=>{y=norm(y);let x=norm(cross(y,zh));return[x,y,cross(x,y)]}; // y-Achse fest, z ungefaehr
// ---------- Rauschen ----------
const h3=(x,y,z)=>{let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295};
export const noise=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let u=x-i,v=y-j,w=z-k;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 const L=(a,b,t)=>a+(b-a)*t;return L(L(L(h3(i,j,k),h3(i+1,j,k),u),L(h3(i,j+1,k),h3(i+1,j+1,k),u),v),L(L(h3(i,j,k+1),h3(i+1,j,k+1),u),L(h3(i,j+1,k+1),h3(i+1,j+1,k+1),u),v),w)*2-1};
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// ---------- SDF ----------
export const rc=(a,b,r1,r2=r1)=>{const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2],l2=bx*bx+by*by+bz*bz,rr=r1-r2,a2=l2-rr*rr,il2=1/l2;
 return(x,y,z)=>{const px=x-a[0],py=y-a[1],pz=z-a[2],Y=px*bx+py*by+pz*bz,Z=Y-l2;const qx=px*l2-bx*Y,qy=py*l2-by*Y,qz=pz*l2-bz*Y;
 const x2=qx*qx+qy*qy+qz*qz,y2=Y*Y*l2,z2=Z*Z*l2,k=Math.sign(rr)*rr*rr*x2;
 if(Math.sign(Z)*a2*z2>k)return Math.sqrt(x2+z2)*il2-r2;if(Math.sign(Y)*a2*y2<k)return Math.sqrt(x2+y2)*il2-r1;return(Math.sqrt(x2*a2*il2)+Y*rr)*il2-r1}};
export const ell=(c,r,R=I3)=>{const[X,Y,Z]=R;return(x,y,z)=>{x-=c[0];y-=c[1];z-=c[2];const a=(x*X[0]+y*X[1]+z*X[2])/r[0],b=(x*Y[0]+y*Y[1]+z*Y[2])/r[1],d=(x*Z[0]+y*Z[1]+z*Z[2])/r[2];
 const k0=Math.sqrt(a*a+b*b+d*d),k1=Math.sqrt(a*a/r[0]/r[0]+b*b/r[1]/r[1]+d*d/r[2]/r[2]);return k0<1e-5?-Math.min(...r):k0*(k0-1)/k1}};
export const box=(c,h,r=0,R=I3)=>{const[X,Y,Z]=R;return(x,y,z)=>{x-=c[0];y-=c[1];z-=c[2];const a=Math.abs(x*X[0]+y*X[1]+z*X[2])-h[0]+r,b=Math.abs(x*Y[0]+y*Y[1]+z*Y[2])-h[1]+r,d=Math.abs(x*Z[0]+y*Z[1]+z*Z[2])-h[2]+r;
 return Math.hypot(Math.max(a,0),Math.max(b,0),Math.max(d,0))+Math.min(Math.max(a,b,d),0)-r}};
export const cyl=(a,b,r,rd=0)=>{const u=norm(sub(b,a)),L=len(sub(b,a))/2,m=mix(a,b,.5);return(x,y,z)=>{x-=m[0];y-=m[1];z-=m[2];const t=x*u[0]+y*u[1]+z*u[2],q=Math.sqrt(Math.max(0,x*x+y*y+z*z-t*t))-r+rd,w=Math.abs(t)-L+rd;return Math.hypot(Math.max(q,0),Math.max(w,0))+Math.min(Math.max(q,w),0)-rd}};
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
export const smax=(a,b,k)=>-smin(-a,-b,k);
export const U=(k,...f)=>(x,y,z)=>{let d=f[0](x,y,z);for(let i=1;i<f.length;i++){const e=f[i](x,y,z);d=k>0?smin(d,e,k):Math.min(d,e)}return d};
export const cut=(f,g,k=.004)=>(x,y,z)=>smax(f(x,y,z),-g(x,y,z),k);
export const isect=(f,g,k=.004)=>(x,y,z)=>smax(f(x,y,z),g(x,y,z),k);
export const off=(f,o)=>(x,y,z)=>f(x,y,z)-(typeof o==='function'?o(x,y,z):o);
export const loc=(f,p,R)=>{const[X,Y,Z]=R;return(x,y,z)=>{x-=p[0];y-=p[1];z-=p[2];return f(x*X[0]+y*X[1]+z*X[2],x*Y[0]+y*Y[1]+z*Y[2],x*Z[0]+y*Z[1]+z*Z[2])}};
export const scl=(f,s)=>{const m=Math.min(1,1/Math.max(...s));return(x,y,z)=>f(x*s[0],y*s[1],z*s[2])*m}; // Raum strecken (s>1 = flacher)
export const chain=(pts,k=.03)=>U(k,...pts.slice(1).map((p,i)=>rc(pts[i].slice(0,3),p.slice(0,3),pts[i][3],p[3])));
// ---------- Vernetzen (duenn besetzte Surface Nets, Punkte auf die Flaeche projiziert) ----------
export const RS={k:+(process.env.HK||2.4)};
export function mesh(f,lo,hi,h,{color,xf,slack=1.5}={}){h=Math.max(h*RS.k,Math.min(.0085,h*3));
 const B=8,n=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/h/B)*B),N1=n[0]+1,N2=n[1]+1,key=(i,j,k)=>(k*N2+j)*N1+i;
 const map=new Map(),pos=[],sg=[],cells=[];const diag=h*B*.8660254*slack,val=new Float32Array(9*9*9);
 for(let bk=0;bk<n[2];bk+=B)for(let bj=0;bj<n[1];bj+=B)for(let bi=0;bi<n[0];bi+=B){
  const c=f(lo[0]+(bi+4)*h,lo[1]+(bj+4)*h,lo[2]+(bk+4)*h);if(!(Math.abs(c)<diag))continue;
  let q=0,mn=1e9,mx=-1e9;for(let k=0;k<9;k++)for(let j=0;j<9;j++)for(let i=0;i<9;i++){const v=f(lo[0]+(bi+i)*h,lo[1]+(bj+j)*h,lo[2]+(bk+k)*h);val[q++]=v;if(v<mn)mn=v;if(v>mx)mx=v}
  if(mn>0||mx<0)continue;
  for(let k=0;k<8;k++)for(let j=0;j<8;j++)for(let i=0;i<8;i++){const o=(k*9+j)*9+i;let m=0;for(let t=0;t<8;t++)if(val[o+(t&1)+(t&2?9:0)+(t&4?81:0)]<0)m|=1<<t;if(m===0||m===255)continue;
   let x=0,y=0,z=0,c=0;for(const[a,b]of EDG){if(((m>>a)&1)!==((m>>b)&1)){const va=val[o+(a&1)+(a&2?9:0)+(a&4?81:0)],vb=val[o+(b&1)+(b&2?9:0)+(b&4?81:0)],t=va/(va-vb);x+=(a&1)+((b&1)-(a&1))*t;y+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;z+=(a>>2&1)+((b>>2&1)-(a>>2&1))*t;c++}}
   map.set(key(bi+i,bj+j,bk+k),pos.length/3);pos.push(lo[0]+(bi+i+x/c)*h,lo[1]+(bj+j+y/c)*h,lo[2]+(bk+k+z/c)*h);sg.push(m);cells.push(bi+i,bj+j,bk+k)}}
 const nv=pos.length/3,P=new Float32Array(pos),N=new Float32Array(nv*3),C=color?new Float32Array(nv*3):null,e=h*.4,idx=[];
 for(let v=0;v<nv;v++){let x=P[v*3],y=P[v*3+1],z=P[v*3+2],gx,gy,gz;
  for(let it=0;it<2;it++){gx=(f(x+e,y,z)-f(x-e,y,z))/2/e;gy=(f(x,y+e,z)-f(x,y-e,z))/2/e;gz=(f(x,y,z+e)-f(x,y,z-e))/2/e;const g2=gx*gx+gy*gy+gz*gz||1;if(it===0){let s=f(x,y,z)/Math.max(g2,.05);const L=Math.sqrt(g2)*Math.abs(s);if(L>h*.5)s*=h*.5/L;x-=gx*s;y-=gy*s;z-=gz*s}}
  const g=Math.hypot(gx,gy,gz)||1;P.set([x,y,z],v*3);N.set([gx/g,gy/g,gz/g],v*3);if(C)C.set(color(x,y,z,[gx/g,gy/g,gz/g]),v*3)}
 const quad=(a,b,c,d,fl)=>{if(a===undefined||b===undefined||c===undefined||d===undefined)return;fl?idx.push(a,b,c,a,c,d):idx.push(a,c,b,a,d,c)};
 for(let v=0;v<nv;v++){const m=sg[v],i=cells[v*3],j=cells[v*3+1],k=cells[v*3+2],s=m&1;
  if(s!==(m>>1&1))quad(v,map.get(key(i,j-1,k)),map.get(key(i,j-1,k-1)),map.get(key(i,j,k-1)),!s===false);
  if(s!==(m>>2&1))quad(v,map.get(key(i,j,k-1)),map.get(key(i-1,j,k-1)),map.get(key(i-1,j,k)),!s===false);
  if(s!==(m>>4&1))quad(v,map.get(key(i-1,j,k)),map.get(key(i-1,j-1,k)),map.get(key(i,j-1,k)),!s===false)}
 const g={P,N,C,I:new Uint32Array(idx)};return xf?move(g,xf.p,xf.R):g}
const EDG=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
export function move(g,p,R=I3){const P=new Float32Array(g.P.length),N=new Float32Array(g.N.length);for(let i=0;i<P.length;i+=3){P.set(add(app(R,[g.P[i],g.P[i+1],g.P[i+2]]),p),i);N.set(app(R,[g.N[i],g.N[i+1],g.N[i+2]]),i)}return{...g,P,N}}
// Rasterflaeche -> Netz. fn(u,v)->[x,y,z]; Normalen aus Ableitung
export function grid(nu,nv,fn,{closeU=false,uv,flip=false}={}){const P=[],N=[],T=[],I=[],W=nu+1;
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv,e=1e-3;P.push(...fn(u,v));const a=sub(fn(closeU?u+e:Math.min(1,u+e),v),fn(closeU?u-e:Math.max(0,u-e),v)),b=sub(fn(u,Math.min(1,v+e)),fn(u,Math.max(0,v-e)));let n=norm(cross(a,b));if(flip)n=mul(n,-1);N.push(...n);T.push(...(uv?uv(u,v):[u,v]))}
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*W+i,b=a+1,c=a+W,d=c+1;flip?I.push(a,c,b,b,c,d):I.push(a,b,c,b,d,c)}
 return{P:new Float32Array(P),N:new Float32Array(N),T:new Float32Array(T),I:new Uint32Array(I)}}
export const spline=(pts,t)=>{const n=pts.length-1,x=cl(t)*n,i=Math.min(n-1,Math.floor(x)),f=x-i,g=k=>pts[cl(k,0,n)],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);return b.map((_,k)=>.5*(2*b[k]+(c[k]-a[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(3*b[k]-a[k]-3*c[k]+d[k])*f*f*f))};
// Schlauch / Band entlang Punktfolge; r=[breit,dick] oder Funktion(t)
export function tube(pts,r,{seg=10,n=48,up=[0,1,0],box:bx=false,closed=false}={}){n=Math.max(pts.length===2?1:3,Math.round(n/3.5));seg=Math.max(5,Math.round(seg*.6));const rr=typeof r==='function'?t=>{const q=r(t);return Array.isArray(q)?q:[q,q]}:()=>Array.isArray(r)?r:[r,r];const at=t=>closed?spline(pts,((t%1)+1)%1):spline(pts,t);
 const sec=bx?[[-1,-1],[1,-1],[1,1],[-1,1]]:null;
 const fr=t=>{const c=at(t),d=norm(sub(at(closed?t+.004:Math.min(1,t+.004)),at(closed?t-.004:Math.max(0,t-.004))));const x=norm(cross(up,d));return{c,x,y:norm(cross(d,x))}};
 if(!bx)return grid(seg,n,(u,v)=>{const F=fr(v),[a,b]=rr(v),w=-u*2*Math.PI;return add(F.c,add(mul(F.x,Math.cos(w)*b),mul(F.y,Math.sin(w)*a)))},{closeU:true,flip:true});
 return merge(sec.map((s,i)=>{const e=sec[(i+1)%4];return grid(1,n,(u,v)=>{const F=fr(v),[a,b]=rr(v),q=[s[0]+(e[0]-s[0])*u,s[1]+(e[1]-s[1])*u];return add(F.c,add(mul(F.x,q[0]*b),mul(F.y,q[1]*a)))})}))}
export function merge(gs){gs=gs.flat();let v=0,i=0;for(const g of gs){v+=g.P.length;i+=g.I.length}const P=new Float32Array(v),N=new Float32Array(v),I=new Uint32Array(i),hc=gs.some(g=>g.C),C=hc?new Float32Array(v).fill(1):null,ht=gs.some(g=>g.T),T=ht?new Float32Array(v/3*2):null;let a=0,b=0;for(const g of gs){P.set(g.P,a);N.set(g.N,a);if(g.C)C.set(g.C,a);if(g.T)T.set(g.T,a/3*2);for(let k=0;k<g.I.length;k++)I[b+k]=g.I[k]+a/3;a+=g.P.length;b+=g.I.length}return{P,N,I,C,T}}
// ---------- Tuch (XPBD) ----------
export function bake(f,lo,hi,h){const n=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/h)+1),A=new Float32Array(n[0]*n[1]*n[2]);let q=0;for(let k=0;k<n[2];k++)for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++)A[q++]=f(lo[0]+i*h,lo[1]+j*h,lo[2]+k*h);
 const[nx,ny,nz]=n,sx=1,sy=nx,sz=nx*ny;return(x,y,z)=>{x=(x-lo[0])/h;y=(y-lo[1])/h;z=(z-lo[2])/h;if(x<0||y<0||z<0||x>=nx-1||y>=ny-1||z>=nz-1)return 1;const i=x|0,j=y|0,k=z|0,u=x-i,v=y-j,w=z-k,o=k*sz+j*sy+i;
 const a=A[o]+(A[o+sx]-A[o])*u,b=A[o+sy]+(A[o+sy+sx]-A[o+sy])*u,c=A[o+sz]+(A[o+sz+sx]-A[o+sz])*u,d=A[o+sz+sy]+(A[o+sz+sy+sx]-A[o+sz+sy])*u;const e=a+(b-a)*v,g=c+(d-c)*v;return e+(g-e)*w}}
/* panels:[{nu,nv,pat(u,v)->[px,py],place(px,py)->[x,y,z]}], seams:[[pA,edge fn(t)->[i,j]],...] */
export function drape({panels,seams,collide,thick=.007,frames=170,sub:S=8,moving,cinch,wind=[0,0,0],bend=2e-6,after,stretch=1e-9,sewF=45,drag=.6,fric=.35}){
 let N=0;for(const p of panels){p.o=N;N+=(p.nu+1)*(p.nv+1)}const X=new Float64Array(N*3),Q=new Float64Array(N*3),PT=new Float64Array(N*2);
 const id=(p,i,j)=>p.o+j*(p.nu+1)+i;const ci=[],cj=[],cr=[],ca=[];
 for(const p of panels){for(let j=0;j<=p.nv;j++)for(let i=0;i<=p.nu;i++){const t=p.pat(i/p.nu,j/p.nv),k=id(p,i,j);PT[k*2]=t[0];PT[k*2+1]=t[1];X.set(p.place(t[0],t[1]),k*3)}
  const c=(a,b,al)=>{const r=Math.hypot(PT[a*2]-PT[b*2],PT[a*2+1]-PT[b*2+1]);if(r>1e-6){ci.push(a);cj.push(b);cr.push(r);ca.push(al)}};
  for(let j=0;j<=p.nv;j++)for(let i=0;i<=p.nu;i++){const k=id(p,i,j);if(i<p.nu)c(k,id(p,i+1,j),stretch);if(j<p.nv)c(k,id(p,i,j+1),stretch);if(i<p.nu&&j<p.nv){c(k,id(p,i+1,j+1),2e-7);c(id(p,i+1,j),id(p,i,j+1),2e-7)}if(i+2<=p.nu)c(k,id(p,i+2,j),bend);if(j+2<=p.nv)c(k,id(p,i,j+2),bend)}}
 const I=Int32Array.from(ci),J=Int32Array.from(cj),R=Float64Array.from(cr),A=Float64Array.from(ca),M=I.length;
 const sw=[];for(const[pa,fa,pb,fb,n]of seams)for(let t=0;t<=n;t++){const a=id(pa,...fa(t/n)),b=id(pb,...fb(t/n));if(a!==b)sw.push([a,b,Math.hypot(X[a*3]-X[b*3],X[a*3+1]-X[b*3+1],X[a*3+2]-X[b*3+2])])}
 const Vv=new Float64Array(N*3),dt=1/60/S,e=.004;
 for(let fr=0;fr<frames;fr++){const mv=moving?moving(cl(fr/frames)):null;const f=mv?(x,y,z)=>Math.min(collide(x,y,z),mv(x,y,z)):collide;const sew=Math.max(0,1-fr/sewF);const late=fr<sewF+5?.93:fr>frames*.75?.985:.998,gr=9.8*cl((fr-sewF*.75)/20);
  for(let s=0;s<S;s++){Q.set(X);const dr=Math.exp(-drag*dt);for(let k=0;k<N;k++){const o=k*3,g=noise(X[o]*2+fr*.03,X[o+1]*2,X[o+2]*2);Vv[o]=Vv[o]*dr+wind[0]*(1+g)*dt;Vv[o+1]=Vv[o+1]*dr-gr*dt;Vv[o+2]=Vv[o+2]*dr+wind[2]*(1+g)*dt;X[o]+=Vv[o]*dt;X[o+1]+=Vv[o+1]*dt;X[o+2]+=Vv[o+2]*dt}
   for(let it=0;it<2;it++){for(let c=0;c<M;c++){const a=I[c]*3,b=J[c]*3,dx=X[a]-X[b],dy=X[a+1]-X[b+1],dz=X[a+2]-X[b+2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-9;const w=(l-R[c])/(2+A[c]/(dt*dt))/l;X[a]-=dx*w;X[a+1]-=dy*w;X[a+2]-=dz*w;X[b]+=dx*w;X[b+1]+=dy*w;X[b+2]+=dz*w}
   for(const q of sw){const a=q[0]*3,b=q[1]*3,dx=X[a]-X[b],dy=X[a+1]-X[b+1],dz=X[a+2]-X[b+2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-9,r=q[2]*sew;if(l>r){const w=.5*(l-r)/l;X[a]-=dx*w;X[a+1]-=dy*w;X[a+2]-=dz*w;X[b]+=dx*w;X[b+1]+=dy*w;X[b+2]+=dz*w}}}
   for(let k=0;k<N;k++){const o=k*3,x=X[o],y=X[o+1],z=X[o+2],d=f(x,y,z)-thick;
    if(d<0){let gx=f(x+e,y,z)-f(x-e,y,z),gy=f(x,y+e,z)-f(x,y-e,z),gz=f(x,y,z+e)-f(x,y,z-e);const l=Math.hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;const m=Math.min(-d,.03);X[o]+=gx*m;X[o+1]+=gy*m;X[o+2]+=gz*m;
     const tx=X[o]-Q[o],ty=X[o+1]-Q[o+1],tz=X[o+2]-Q[o+2],tn=tx*gx+ty*gy+tz*gz;X[o]-=(tx-tn*gx)*fric;X[o+1]-=(ty-tn*gy)*fric;X[o+2]-=(tz-tn*gz)*fric}
    if(X[o+1]<.006)X[o+1]=.006;
    if(cinch&&fr>cinch.at){const py=PT[k*2+1]-cinch.y(PT[k*2]);if(Math.abs(py)<cinch.w){const dd=f(X[o],X[o+1],X[o+2])-thick;if(dd>0){let gx=f(x+e,y,z)-f(x-e,y,z),gz=f(x,y,z+e)-f(x,y,z-e);const l=Math.hypot(gx,gz)||1,m=Math.min(dd*.25,.004);X[o]-=gx/l*m;X[o+2]-=gz/l*m}const Ty=cinch.y2(X[o],X[o+2]);X[o+1]+=(Ty+py-X[o+1])*.08}}}
   for(let k=0;k<N*3;k++)Vv[k]=(X[k]-Q[k])/dt*late}}
 // Naehte schliessen
 for(let r=0;r<3;r++)for(const[a,b]of sw)for(let c=0;c<3;c++){const m=(X[a*3+c]+X[b*3+c])/2;X[a*3+c]=X[b*3+c]=m}
 return{panels,X,PT,sw}}
// Tuch fein ausgeben: 2x feinere Kurven, Dicke, verschweisste Normalen. disp(px,py)->Hoehe
export function clothMesh(c,{t=.0025,up=1,disp,uv}={}){up=1;disp=null;const V3=[],TT=[],II=[],rim=[];const sheets=[];
 for(const p of c.panels){const W=p.nu*up,H=p.nv*up,base=V3.length/3;const g=(A,s,i,j)=>{i=cl(i,0,p.nu);j=cl(j,0,p.nv);const k=(p.o+j*(p.nu+1)+i)*s;return A.subarray(k,k+s)};
  const cr=(a,b,c,d,f)=>.5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f);
  const smp=(A,s,x,y)=>{const i=Math.min(p.nu-1,Math.floor(x)),j=Math.min(p.nv-1,Math.floor(y)),u=x-i,v=y-j,o=[];const rows=[-1,0,1,2].map(dj=>[-1,0,1,2].map(di=>g(A,s,i+di,j+dj)));for(let q=0;q<s;q++)o.push(cr(...rows.map(r=>cr(r[0][q],r[1][q],r[2][q],r[3][q],u)),v));return o};
  for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){V3.push(...smp(c.X,3,i/up,j/up));TT.push(...smp(c.PT,2,i/up,j/up))}
  const s=p.flip?1:-1;for(let j=0;j<H;j++)for(let i=0;i<W;i++){const a=base+j*(W+1)+i,b=a+1,d=a+W+1,e=d+1;s>0?II.push(a,d,b,b,d,e):II.push(a,b,d,b,e,d)}
  const ed=[];for(let i=0;i<W;i++)ed.push([base+i,base+i+1],[base+H*(W+1)+i+1,base+H*(W+1)+i]);for(let j=0;j<H;j++)ed.push([base+(j+1)*(W+1),base+j*(W+1)],[base+j*(W+1)+W,base+(j+1)*(W+1)+W]);for(const x of ed)rim.push(s>0?x:[x[1],x[0]])}
 const n=V3.length/3,nor=()=>{const N=new Float64Array(n*3);for(let i=0;i<II.length;i+=3){const[a,b,d]=[II[i],II[i+1],II[i+2]].map(k=>[V3[k*3],V3[k*3+1],V3[k*3+2]]),m=cross(sub(b,a),sub(d,a));for(let q=0;q<3;q++){const k=II[i+q]*3;N[k]+=m[0];N[k+1]+=m[1];N[k+2]+=m[2]}}
  const mp=new Map();for(let k=0;k<n;k++){const y=Math.round(V3[k*3]*4000)+'_'+Math.round(V3[k*3+1]*4000)+'_'+Math.round(V3[k*3+2]*4000);(mp.get(y)||mp.set(y,[]).get(y)).push(k)}for(const l of mp.values())if(l.length>1){let s=[0,0,0];for(const k of l)s=add(s,[N[k*3],N[k*3+1],N[k*3+2]]);for(const k of l)N.set(s,k*3)}
  for(let k=0;k<n;k++)N.set(norm([N[k*3],N[k*3+1],N[k*3+2]]),k*3);return N};
 let N=nor();if(disp){for(let k=0;k<n;k++){const d=disp(TT[k*2],TT[k*2+1]);V3[k*3]+=N[k*3]*d;V3[k*3+1]+=N[k*3+1]*d;V3[k*3+2]+=N[k*3+2]*d}N=nor()}
 const mk=s=>{const P=new Float32Array(n*3),Nn=new Float32Array(n*3);for(let k=0;k<n*3;k++){P[k]=V3[k]+N[k]*t*.5*s;Nn[k]=N[k]*s}const Ix=new Uint32Array(II.length);for(let i=0;i<II.length;i+=3){Ix[i]=II[i];Ix[i+1]=II[i+(s>0?1:2)];Ix[i+2]=II[i+(s>0?2:1)]}return{P,N:Nn,I:Ix,T:new Float32Array(TT)}};
 const o=mk(1),i=mk(-1);const P=[],Nn=[],T=[],I=[];for(const[a,b]of rim){const pa=o.P.subarray(a*3,a*3+3),pb=o.P.subarray(b*3,b*3+3),qa=i.P.subarray(a*3,a*3+3),qb=i.P.subarray(b*3,b*3+3);const k=P.length/3,m=norm(cross(sub(pb,pa),sub(qa,pa)));P.push(...pa,...pb,...qa,...qb);for(let z=0;z<4;z++){Nn.push(-m[0],-m[1],-m[2]);T.push(TT[a*2],TT[a*2+1])}I.push(k,k+1,k+2,k+1,k+3,k+2,k,k+2,k+1,k+1,k+2,k+3)}
 return{out:merge([o,{P:new Float32Array(P),N:new Float32Array(Nn),T:new Float32Array(T),I:new Uint32Array(I)}]),inn:i}}
