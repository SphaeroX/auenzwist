import * as L from './lib.mjs';
const {add,sub,mul,dot,cross,len,norm,mix,cl,ss,mm,app,rot,rc,ell,box,cyl,smin,smax,U,cut,isect,off,loc,scl,chain,noise,mesh,grid,tube,merge,spline,basis}=L;
const T=(p,R,v)=>add(p,app(R,v));
const ik=(a,b,l1,l2,pole)=>{let d=sub(b,a),D=len(d);if(D>(l1+l2)*.999){b=add(a,mul(norm(d),(l1+l2)*.999));d=sub(b,a);D=len(d)}const u=mul(d,1/D),x=(l1*l1-l2*l2+D*D)/2/D,h=Math.sqrt(Math.max(0,l1*l1-x*x));let q=sub(pole,mul(u,dot(pole,u)));return[add(a,add(mul(u,x),mul(norm(q),h))),b]};
// ---------- Skelett ----------
export function skeleton(P){const S={P};const Rp=rot(...(P.pelvis.r||[0,0,0])),Rc=mm(Rp,rot(...(P.chest||[0,0,0]))),pp=P.pelvis.p;S.Rp=Rp;S.Rc=Rc;S.pel=pp;S.waist=T(pp,Rp,[0,.12,0]);
 S.neck=T(S.waist,Rc,[0,.41,-.012]);S.Rh=mm(Rc,rot(...(P.head||[0,0,0])));S.head=T(T(S.neck,Rc,[0,.075,.012]),S.Rh,[0,.105,.012]);S.chestC=T(S.waist,Rc,[0,.20,0]);
 for(const [k,s]of[['R',-1],['L',1]]){S['sh'+k]=T(S.waist,Rc,[s*.185,.355+(P['shrug'+k]||0),-.008+(P['shz'+k]||0)]);S['hip'+k]=T(pp,Rp,[s*.092,-.03,0]);
  const g=P['hand'+k];let w,kd;const pd=norm(mul(g.s,-1)),a=norm(g.a);kd=s<0?cross(pd,a):cross(a,pd);g.k=kd;w=add(add(g.p,mul(g.s,.030+(g.r||0))),mul(kd,-.078));
  const[e,w2]=ik(S['sh'+k],w,.295,.262,g.pole||[s*.5,-.3,-1]);S['el'+k]=e;S['wr'+k]=w2;if(len(sub(w,w2))>.002)console.log(process.argv[2],'Hand',k,'unerreichbar um',len(sub(w,w2)).toFixed(3));
  const f=P['foot'+k];if(f){const an=[f.p[0],.088+(f.lift||0),f.p[1]];const yw=rot(f.yaw||0,f.pitch||0,f.roll||0);if(f.y!==undefined)an[1]=f.y;const[kn,an2]=ik(S['hip'+k],an,.435,.43,f.pole||add(app(yw,[0,0,1]),[s*.12,0,0]));S['kn'+k]=kn;S['an'+k]=an2;S['Rf'+k]=yw}}
 return S}
// ---------- Koerper ----------
export function torso(S,o=0){const w=S.waist,Rc=S.Rc,p=S.pel,Rp=S.Rp;const c=v=>T(w,Rc,v),q=v=>T(p,Rp,v);
 const f=U(.07,ell(c([0,.20,.0]),[.165,.19,.118],Rc),ell(c([0,.29,.015]),[.172,.10,.108],Rc),rc(c([-.14,.35,-.012]),c([.14,.35,-.012]),.062),ell(c([0,.0,.005]),[.14,.17,.105],mix3(Rp,Rc)),ell(q([0,-.02,-.005]),[.166,.125,.118],Rp),ell(q([-.07,-.06,-.045]),[.085,.095,.09],Rp),ell(q([.07,-.06,-.045]),[.085,.095,.09],Rp));
 const g=U(.05,rc(c([-.10,.375,-.02]),c([0,.44,-.012]),.045,.052),rc(c([.10,.375,-.02]),c([0,.44,-.012]),.045,.052),rc(S.neck,mix(S.neck,S.head,.6),.06,.055));
 return(x,y,z)=>smin(f(x,y,z),g(x,y,z),.05)-o}
const mix3=(A,B)=>{const y=norm(add(A[1],B[1])),z=norm(add(A[2],B[2]));return basis(y,z)};
export function arm(S,k,o=0,to=1){const a=S['sh'+k],e=S['el'+k],w=S['wr'+k];const f=U(.03,rc(a,mix(a,e,.35),.060,.054),rc(mix(a,e,.35),e,.054,.043),rc(e,mix(e,w,.3),.044,.045),rc(mix(e,w,.3),mix(e,w,to),.045,.031));return off(f,o)}
export function leg(S,k,o=0){const h=S['hip'+k],n=S['kn'+k],a=S['an'+k];const fw=norm(sub(n,mix(h,a,.5))),R=S['Rf'+k],z=app(R,[0,0,1]);const bk=mul(z,-1);
 const cm=add(mix(n,a,.30),mul(bk,.016)),tm=add(mix(h,n,.35),mul(z,.010));
 return off(U(.055,rc(h,tm,.086,.080),rc(tm,add(n,mul(z,-.002)),.080,.050),ell(add(n,mul(z,.010)),[.041,.056,.042]),rc(n,cm,.047,.053),rc(cm,mix(n,a,.74),.053,.036),rc(mix(n,a,.74),a,.037,.034)),o)}
export function foot(S,k,o=0,sole=true){const a=S['an'+k],R=S['Rf'+k],s=k==='R'?-1:1,q=v=>T(a,R,v);const f=U(.035,rc(q([0,.03,-.004]),q([0,-.01,0]),.036,.036),rc(q([0,-.050,-.042]),q([0,-.03,.0]),.030,.037),rc(q([0,-.020,.008]),q([s*.004,-.053,.110]),.037,.027),rc(q([s*.004,-.056,.110]),q([-s*.008,-.068,.198]),.029,.0125),rc(q([s*.015,-.060,.085]),q([s*.010,-.066,.150]),.024,.017));
 const g=(x,y,z)=>f(x,y,z)-o;return loc((x,y,z)=>smax(add0(g,a,R,x,y,z),-(y+.086),.008),a,R)}
const add0=(g,a,R,x,y,z)=>{const p=T(a,R,[x,y,z]);return g(p[0],p[1],p[2])};
// Runzeln quer zum Glied, staerker am Gelenk
export const creases=(a,b,j,amp,rg=.12,fr=1)=>{const u=norm(sub(b,a)),L0=len(sub(b,a));return(x,y,z)=>{const p=[x-a[0],y-a[1],z-a[2]],t=dot(p,u);if(t<-.05||t>L0+.05)return 0;const e=Math.exp(-(((t-j*L0)/rg)**2));const w=noise(x*9+3,y*9,z*9)*2.2+noise(x*21,y*21+7,z*21)*.6;const q=Math.sin(t*78*fr+w*2.2);return amp*e*(q*.6+.4*q*Math.abs(q))*(0.55+.45*noise(x*14,y*14,z*14+9))}};
// ---------- Haende ----------
export function hand(S,k,{r=.017,o=0,mitten=false}={}){const g=S.P['hand'+k],a=norm(g.a),s=norm(g.s),kd=g.k,p=g.p,w=S['wr'+k];r=g.r||r;const at=(x,y,z)=>add(p,add(add(mul(a,x),mul(s,y)),mul(kd,z))); // x laengs Schaft, y Handruecken, z Knoechel
 const R=[a,s,kd];const fs=[],th=.0088+o;const L=[.92,1.04,1,.82];
 for(let i=0;i<4;i++){const x=.030-i*.0205;const q=r+th*.9;const pts=[[0,q+.010,.016]];const mx=(mitten?2.7:3.0)*L[i];for(let t=0;t<=6;t++){const an=.75-mx*t/6*1.0;pts.push([0,Math.sin(an+.55)*q,Math.cos(an+.55)*q])}fs.push(chain(pts.map((v,j)=>[...at(x+(j>3?.002*(1.5-i):0),v[1],v[2]),th*(1-.02*j)]),.004))}
 const palm=U(.02,ell(at(0,r+.015+o*.5,-.012),[.040+o,.0145+o,.046],R),rc(w,at(-.002,r+.02,-.03),.0255+o,.022+o));
 const q=r+th;const thumb=chain([[...at(.012,q+.012,-.035),.014+o],[...at(.032,q*.55,-.036),.0125+o],[...at(.040,-q*.35,-.022),.0112+o],[...at(.036,-q*1.02,.002),.0098+o]],.008);
 return U(mitten?.012:.005,U(.012,palm,U(mitten?.02:.002,...fs)),thumb)}
// ---------- Kopf ----------
export function headSDF(){let f=U(.035,ell([0,.035,-.012],[.075,.083,.093]),ell([0,-.03,.022],[.057,.075,.066]),ell([0,-.080,.048],[.038,.034,.038]),ell([0,-.045,.082],[.026,.010,.014]));
 const nose=U(.012,rc([0,.012,.083],[0,-.028,.102],.0075,.0115),ell([0,-.034,.094],[.0155,.009,.013]));const brow=rc([-.034,.020,.071],[.034,.020,.071],.011),ch=U(0,ell([-.036,-.022,.062],[.022,.019,.022]),ell([.036,-.022,.062],[.022,.019,.022]));
 f=U(.018,f,brow,ch);f=U(.010,f,nose);f=cut(f,U(0,ell([-.030,.002,.090],[.017,.0105,.014]),ell([.030,.002,.090],[.017,.0105,.014])),.014);
 f=U(.006,f,ell([-.030,.001,.072],[.0145,.0085,.0125]),ell([.030,.001,.072],[.0145,.0085,.0125]));f=cut(f,rc([-.020,-.058,.089],[.020,-.058,.089],.0018),.005);
 f=U(.008,f,ell([0,-.051,.083],[.021,.0052,.010]),ell([0,-.064,.081],[.018,.006,.010]));
 return U(.012,f,ell([-.076,-.004,-.006],[.009,.028,.017]),ell([.076,-.004,-.006],[.009,.028,.017]))}
// Gesicht: ruhiger Blick, Lider halb geschlossen. beard 0 rasiert, 1 Stoppeln/kurz, 2 voll
const skinCol=({skin=[.40,.235,.155],hair=[.075,.045,.028],beard=1}={})=>(x,y,z)=>{const ax=Math.abs(x),n=noise(x*90,y*90,z*90);const jaw=ss(-.034,-.052,y-.35*Math.max(0,ax-.028))*ss(-.015,.03,z),lip=Math.exp(-((x/.021)**2)-(((y+.0575)/.0062)**2)),mus=Math.exp(-((x/.026)**4)-(((y+.046)/.006)**2))*ss(.05,.07,z);
 const red=Math.exp(-(((ax-.036)/.02)**2)-(((y+.028)/.02)**2))*.10+Math.exp(-((x/.012)**2)-(((y+.030)/.012)**2))*.08;let c=mul([skin[0]+red*.25,skin[1]-red*.18,skin[2]-red*.15],.94+.10*noise(x*40,y*40,z*40));
 const sock=Math.exp(-(((ax-.029)/.018)**2)-(((y-.003)/.011)**2))*ss(.045,.07,z);c=mix(c,mul(skin,.52),sock*.55);c=mix(c,[.27,.125,.09],lip*.7*ss(.05,.07,z));
 c=mix(c,mul(hair,1.25),cl(Math.max(jaw,mus)*[0,.42,.86][beard]*(.85+.25*n))*(1-lip*.8));const bw=Math.exp(-(((ax-.031)/.017)**4)-(((y-.021+.10*Math.max(0,ax-.03))/.0042)**2))*ss(.04,.07,z);c=mix(c,hair,bw*.75);
 if(z>.055){const e=(ax-.0295)/.0135;if(Math.abs(e)<1){const k=1-e*e,up=.0002+.0030*k,lo=-.0034*k;if(y<up&&y>lo){c=[.33,.27,.22];const ir=Math.hypot(ax-.0295,y+.0002);if(ir<.0052)c=[.075,.055,.040]}else if(y>=up&&y<up+.0017)c=mix(c,[.05,.03,.022],.85)}}return c};
export const HK0=1.04; // Kopfmass: 24,1 cm Kopfhoehe
export const headMesh=(S,o={})=>{const f=headSDF(),k=HK0,c=skinCol(o),w=o.wide||1;return mesh((x,y,z)=>f(x/k/w,y/k,z/k)*k*.97,[-.11,-.14,-.13],[.11,.15,.14],o.h||.0022,{color:(x,y,z)=>c(x/k/w,y/k,z/k),xf:{p:S.head,R:S.Rh}})};
// ---------- Helme (kopfzentriert) ----------
export function greatHelm(S,h=.0022){const HK=.885,hm=(f,lo,hi,h,o)=>mesh((x,y,z)=>f(x/HK,(y-.006)/HK,z/HK)*HK,lo.map(v=>v*HK),hi.map((v,i)=>v*HK+(i===1?.01:0)),h,o);const prof=y=>{const t=cl((y+.19)/.36);const w=y<.045?1.02-.05*ss(-.19,.045,y):.97-.17*Math.pow(cl((y-.045)/.125),1.35);return w};
 const shell=o=>(x,y,z)=>{const w=prof(y),ax=.119*w,az=(z>0?.150:.140)*w,zz=z>0?z-.012*Math.exp(-((x/.03)**2)):z;const q=Math.hypot(x/ax,zz/az),g=Math.hypot(x/ax/ax,zz/az/az)/(q||1);const side=(q-1)/(g||20);const low=-.158-.050*ss(.02,.15,z)*Math.exp(-((x/.075)**2)*.6);const top=y-(.158-.35*(x*x+z*z));return smax(smax(side,top,.014),low-y,.002)-o};
 const ang=(x,z)=>Math.atan2(x,z);const holes=[];for(const s of[-1,1])for(let r=0;r<4;r++)for(let c=0;c<4;c++){if((r===0||r===3)&&(c===0||c===3))continue;const a=s*(.30+c*.115),y=-.055-r*.022;holes.push(cyl([Math.sin(a)*.08,y,Math.cos(a)*.10],[Math.sin(a)*.19,y,Math.cos(a)*.23],.0043))}
 const slits=(x,y,z)=>{const a=Math.abs(ang(x,z));return Math.max(Math.abs(y-.012)-.0058,(.13-a)*.14,(a-1.02)*.14)};
 const outer=shell(0),inner=shell(-.005);let steel=(x,y,z)=>{const a=ang(x,z);let o=0;if(y>.047)o+=.0016;else if(Math.abs(a)<1.50)o+=.0014;return outer(x,y,z)-o};
 const riv=[];const rp=(a,y)=>{let lo=.05,hi=.25;for(let i=0;i<22;i++){const m=(lo+hi)/2;outer(Math.sin(a)*m,y,Math.cos(a)*m)>0?hi=m:lo=m}return[Math.sin(a)*(lo+.0015),y,Math.cos(a)*(lo+.0015)]};
 for(let i=0;i<22;i++){const a=(i+.5)/22*2*Math.PI-Math.PI;if(Math.abs(a)>.15)riv.push(rp(a,.055))}for(const s of[-1,1])for(let i=0;i<5;i++)riv.push(rp(s*1.44,.028-i*.040));
 const RV=U(0,...riv.map(p=>ell(p,[.0044,.0044,.0044])));let st=U(0,steel,RV);const hl=U(0,slits,...holes);st=cut(cut(st,inner,.002),hl,.0016);
 const bandZone=(x,y,z)=>{const a=ang(x,z),aa=Math.abs(a);const fl=.019+.016*ss(.92,1.28,aa);const v=Math.max(Math.abs(x)-(.0135+.012*ss(-.12,-.185,y)),y-.047,-z),h0=Math.max(Math.abs(y-.012)-fl,(aa-1.30)*.13);return Math.min(v,h0)};
 const br=[];for(const y of[-.045,-.095,-.145])br.push(rp(0,y));for(const s of[-1,1])for(const a of[.10,.45,.8,1.16])for(const y of a===.10?[.012]:a>1?[-.008,.032]:[-.0,.0])if(y)br.push(rp(s*a,y));
 let band=isect(shell(.0046),bandZone,.0025);band=cut(band,shell(-.001),.001);band=cut(U(.001,band,...br.map(p=>ell(add(p,mul(norm([p[0],0,p[2]]),.003)),[.0045,.0045,.0045]))),slits,.0015);
 const xf={p:S.head,R:S.Rh},lo=[-.14,-.225,-.17],hi=[.14,.18,.19];return[{mat:'steel',g:hm(st,lo,hi,h,{xf})},{mat:'brass',g:hm(band,lo,hi,h*.85,{xf})},{mat:'dark',g:hm(ell([0,.0,.0],[.092,.13,.115]),lo,hi,.01,{xf})}]}
export function kettleHat(S,h=.003,dy=.016){const rx=.112,rz=.128;const f=(x,y,z)=>{const q=Math.hypot(x/rx,z/rz)||1e-6,r=Math.hypot(x,z),R=r/q;const dome=ell([0,.030,-.005],[rx,.118,rz])(x,y,z)-.006*Math.exp(-((x/.008)**2))*ss(.03,.07,y);const bw=.075;const t=cl((r-R*.97)/bw);const yb=.035-.052*Math.pow(t,1.25);const brim=Math.max(Math.abs(y-yb)*.85-.0022,r-R-bw,R*.9-r);const rim=Math.hypot(r-R-bw,y-.035+.052)-.0042;return smin(smin(Math.max(dome,.03-y),brim,.010),rim,.003)};
 const inn=ell([0,.030,-.005],[rx-.004,.113,rz-.004]);const riv=[];for(let i=0;i<14;i++){const a=(i+.5)/14*6.283;riv.push(ell([Math.sin(a)*rx*1.0,.045,Math.cos(a)*rz*1.0-.004],[.0045,.0045,.0045]))}
 return[{mat:'steel',g:mesh(U(0,cut(f,(x,y,z)=>Math.max(inn(x,y,z),y-.14),.002),...riv),[-.21,-.04,-.23],[.21,.17,.23],h,{xf:{p:T(S.head,S.Rh,[0,dy,0]),R:S.Rh}})}]}
export function bascinet(S,h=.0028){const sk=(x,y,z)=>{const zz=z+.012+.10*cl(y)*.35;const e=ell([0,.0,0],[.102,.150,.122]);const pt=rc([0,.06,-.012],[0,.158,-.03],.075,.008);return smin(e(x,y,zz),pt(x,y,z),.05)};
 const open=(x,y,z)=>smax(smax(Math.hypot(x/.064,(y+.065)/.092)*.064-.064,-(z-.015),.01),-1,.01);let f=(x,y,z)=>smax(smax(sk(x,y,z),-.085-y,.004),0-1,.01);const i=off(sk,-.004);let g=cut(cut(f,i,.002),open,.003);
 const rim=isect(off(sk,.0025),(x,y,z)=>Math.abs(open(x,y,z)-.006)-.006,.002);const rv=(x,y,z)=>isect(off(sk,.003),(x,y,z)=>Math.abs(y+.077)-.007,.002)(x,y,z);
 return[{mat:'steel',g:mesh(U(0,cut(U(0,g,rim,cut(rv,open)),i,.001)),[-.12,-.1,-.16],[.12,.19,.15],h,{xf:{p:S.head,R:S.Rh}})}]}
export function skullCap(S,h=.003){const sk=ell([0,.030,-.010],[.1005,.113,.120]);return[{mat:'steel',g:mesh(cut(isect(off(sk,.002),(x,y,z)=>.030+.25*Math.max(0,-z)*-.3-y,.003),off(sk,-.002)),[-.13,-.0,-.15],[.13,.17,.14],h,{xf:{p:S.head,R:S.Rh}})}]}
// Nasalhelm: getriebene Glocke mit Stirnreif und Nasenschiene
export function nasalHelm(S,h=.0024){const sk=(x,y,z)=>smin(ell([0,.028,-.010],[.104,.118,.123])(x,y,z),rc([0,.075,-.012],[0,.168,-.016],.074,.010)(x,y,z),.06);const i=off(sk,-.0035);let f=cut(isect(sk,(x,y,z)=>.026-y,.003),i,.002);
 const band=cut(isect(off(sk,.0028),(x,y,z)=>Math.abs(y-.036)-.0115,.002),i,.001),rib=cut(isect(off(sk,.0024),(x,y,z)=>Math.max(Math.min(Math.abs(x),Math.abs(z+.012))-.0075,.03-y),.002),i,.001);const nas=loc((x,y,z)=>smax(smax(Math.abs(x)-(.0095+.006*ss(.0,-.045,y)),Math.abs(z)-.0021,.002),Math.abs(y)-.046,.004),[0,-.004,.1185],rot(0,3));
 const rv=[];for(let k=0;k<16;k++){const a=(k+.5)/16*6.2832,d=[Math.sin(a),Math.cos(a)];let r=.09;while(sk(d[0]*r,.036,d[1]*r)<.0035&&r<.2)r+=.0005;rv.push(ell([d[0]*r,.036,d[1]*r],[.0040,.0040,.0040]))}
 return[{mat:'steel',g:mesh(U(0,f,band,rib,nas,...rv),[-.13,-.06,-.16],[.13,.19,.14],h,{xf:{p:S.head,R:S.Rh}})}]}
// Kettenhaube / Halsbrunne: Kopf eng, faellt auf Schultern. face: Gesichtsausschnitt
export function coif(S,{face=true,vent=false,peak=0,o=.012,cape=.09,h=.0045,y0=.1}={}){const H=S.head,Rh=S.Rh,c=v=>T(S.waist,S.Rc,v);const hd=loc(U(.04,ell([0,.030,-.010],[.081,.092,.100]),ell([0,-.045,.018],[.066,.080,.075])),H,Rh);
 const cp=U(.05,rc(mix(S.neck,H,.55),S.neck,.066,.078),ell(c([0,.375,.0]),[.165+cape*.27,.052+cape*.27,.118+cape*.22],S.Rc),rc(c([0,.33,.05]),c([0,.27,.075]),.07,.05));
 const low=c([0,.385-cape,0]);let f=(x,y,z)=>smin(hd(x,y,z),cp(x,y,z),.05)-o+.009*ss(low[1]+.075,low[1]-.01,y)-.0035*noise(x*22,y*14,z*22)-.0025*Math.sin(Math.atan2(x-S.neck[0],z-S.neck[2])*9+noise(x*8,y*8,z*8)*3)*ss(H[1]-.10,S.neck[1]-.03,y);
 const cutY=(x,y,z)=>{const n=S.Rc[1];return-( (x-low[0])*n[0]+(y-low[1])*n[1]+(z-low[2])*n[2])+.012*noise(x*7,3,z*7)};f=isect(f,cutY,.006);
 if(peak)f=U(.03,f,loc(ell([0,.045,.045],[.078,.052,.062+peak]),H,Rh));
 if(face){const fy=vent?-.012:.012,fh=vent?.044:.066;f=cut(f,loc((x,y,z)=>smax(Math.hypot(x/.047,(y+fy)/fh)*.05-.05,-z+.02,.01),H,Rh),.008)}if(y0<.1)f=isect(f,loc((x,y,z)=>y-y0,H,Rh),.004);return f}
// ---------- Schild, Schwert, Gurt ----------
export function shield({W=.56,p,R,bend=.62,v0=.17}){const RR=W*1.16,cx=RR-W/2,yb=Math.sqrt(RR*RR-cx*cx),H=v0+yb;const hw=y=>y<v0?W/2:Math.max(0,Math.sqrt(Math.max(0,RR*RR-(y-v0)**2))-cx);
 const pt=(x,y,d)=>{const a=x/bend;return[Math.sin(a)*(bend+d),-y+.012*(1-(2*x/W)**2)*ss(.12,0,y)+H*.45,Math.cos(a)*(bend+d)-bend-.0+.012*Math.cos(y/H*3)]};
 const uv=(u,v)=>{const y=v*H*.9985,x=(u*2-1)*hw(y);return[x/W+.5,1-y/H*1.0]};const f=d=>(u,v)=>{const y=v*H*.9985;return pt((u*2-1)*hw(y),y,d)};
 const fr=grid(40,60,f(0),{uv,flip:true}),bk=grid(20,40,f(-.011),{uv});const out=[];for(let i=0;i<=20;i++)out.push(pt(-W/2+W*i/20,0,-.0055));for(let i=1;i<=34;i++){const y=H*Math.pow(i/34,.8);out.push(pt(hw(Math.min(y,H*.9999)),y,-.0055))}for(let i=33;i>=1;i--){const y=H*Math.pow(i/34,.8);out.push(pt(-hw(y),y,-.0055))}
 const rim=tube(out,[.0085,.0085],{seg:8,n:260,closed:false,up:[0,0,1]});const st=[tube([pt(-.02,.25,-.012),pt(-.02,.3,-.06),pt(-.02,.36,-.06),pt(-.02,.41,-.012)],[.014,.003],{box:true,n:20,up:[1,0,0]})];
 const m=g=>L.move(g,p,R);return{H,parts:[{mat:'shield',g:m(fr)},{mat:'leatherD',g:m(bk)},{mat:'leatherD',g:m(rim)},{mat:'leather',g:m(merge(st))}]}}
// Schwert: Ursprung = Griffmitte, Klinge nach -y, Breite in x
export function sword(p,R,{B=.80,grip=.105}={}){const g=grip/2,yg=-g-.008;const w=t=>.0265*(1-.42*t)*(t>.93?Math.sqrt(Math.max(0,1-((t-.93)/.07)**2)):1),th=t=>.0028*(1-.45*t);
 const sec=t=>{const a=w(t),b=th(t),f=Math.max(0,1-ss(.55,.68,t));return[[a,0],[a*.36,b],[a*.22,b*(1-.55*f)],[0,b*(1-.62*f)],[-a*.22,b*(1-.55*f)],[-a*.36,b],[-a,0]]};
 const st=[];for(const s of[1,-1])for(let k=0;k<6;k++)st.push(grid(1,60,(u,t)=>{const q=sec(t),a=q[k],b=q[k+1];return[a[0]+(b[0]-a[0])*u,yg-B*t,s*(a[1]+(b[1]-a[1])*u)]},{flip:s>0}));
 const blade=merge(st);const guard=mesh((x,y,z)=>{const t=Math.abs(x)/.098;return smax(smax(Math.abs(y-yg+.0-.012*t*t*-0.6)-(.0075+.0015*t),Math.abs(z)-(.0075-.001*t),.005),Math.abs(x)-.098,.004)},[-.11,yg-.03,-.02],[.11,yg+.03,.02],.0022);
 const pm=mesh(U(.004,isect(ell([0,g+.026,0],[.027,.027,.030]),(x,y,z)=>Math.abs(z)-.0115,.006),isect(ell([0,g+.026,0],[.016,.016,.03]),(x,y,z)=>Math.abs(z)-.0165,.004),cyl([0,g+.045,0],[0,g+.057,0],.005,.002)),[-.04,g-.01,-.03],[.04,g+.065,.03],.002);
 const gr=mesh((x,y,z)=>{const t=cl((y+g)/2/g);return Math.max(Math.hypot(x/1.25,z)-(.0125-.0025*t)-.0008*Math.sin(y*520+Math.atan2(z,x)),Math.abs(y)-g)*.8},[-.025,-g-.01,-.02],[.025,g+.01,.02],.0022);
 const m=q=>L.move(q,p,R);return[{mat:'blade',g:m(blade)},{mat:'steel',g:m(merge([guard,pm]))},{mat:'leatherD',g:m(gr)}]}
// Schwertscheide mit Ortband
export function scabbard(p,R,B=.80){const f=(x,y,z)=>{const t=cl(-y/B);return smax(smax(Math.hypot(x/(.031*(1-.4*t)),z/.0085)*.0085-.0085,y,.003),-y-B-.0,.01)};const ch=(x,y,z)=>smax(smax(f(x,y,z)-.0018,Math.min(Math.abs(y+B-.05)-.05,Math.abs(y+.02)-.02),.002),-1,.001);const lo=[-.05,-B-.03,-.03],hi=[.05,.03,.03];return[{mat:'leatherD',g:mesh(f,lo,hi,.004,{xf:{p,R}})},{mat:'brass',g:mesh(ch,lo,hi,.0028,{xf:{p,R}})}]}
// Gurt um vorhandenes Tuch. yf(ang)->Hoehe
export function belt(cloth,S,yf,{w=.017,d=.0025,mat='leather',tail=.28,c=S.waist,ex=.003,buckleA=.25}={}){const n=120,r=new Float64Array(n);const X=cloth.X;for(let i=0;i<X.length;i+=3){const x=X[i]-c[0],z=X[i+2]-c[2],a=Math.atan2(x,z),y=yf(a);if(Math.abs(X[i+1]-y)>w+.008)continue;const b=((Math.round(a/6.28318*n)%n)+n)%n,q=Math.hypot(x,z);if(q<.32)for(let k=-1;k<=1;k++){const m=(b+k+n)%n;if(q>r[m])r[m]=q}}
 for(let k=0;k<n;k++)if(!r[k]){let a=1;while(!r[(k-a+n)%n]&&a<n)a++;r[k]=r[(k-a+n)%n]||.17}let s=r;for(let it=0;it<5;it++){const q=s.slice();for(let i=0;i<n;i++)q[i]=Math.max(r[i]-.004,(s[(i+n-1)%n]+s[i]*2+s[(i+1)%n])/4);s=q}
 const at=(a,o=0)=>{const t=((a/6.28318*n)%n+n)%n,i=Math.floor(t),f=t-i,q=s[i]*(1-f)+s[(i+1)%n]*f+ex+o;return[c[0]+Math.sin(a)*q,yf(a>Math.PI?a-6.28318:a),c[2]+Math.cos(a)*q]};
 const g=merge([[-1,-1],[1,-1],[1,1],[-1,1]].map((e,i,A)=>{const f=A[(i+1)%4];return grid(1,240,(u,v)=>{const a=v*6.28318,q=[e[0]+(f[0]-e[0])*u,e[1]+(f[1]-e[1])*u];const p=at(a,q[1]*d);p[1]+=q[0]*w;return p},{flip:true})}));
 const parts=[{mat,g}];if(tail){const p0=at(buckleA,.006),n0=norm([Math.sin(buckleA),0,Math.cos(buckleA)]),R=basis([0,1,0],n0);
  const bk=mesh(U(.001,cut(cyl([0,0,-.003],[0,0,.003],w+.011,.002),cyl([0,0,-.01],[0,0,.01],w+.004)),rc([0,-w-.004,.002],[0,w+.004,.002],.0024)),[-.05,-.05,-.02],[.05,.05,.02],.002,{xf:{p:p0,R}});
  const e=add(p0,[.012,0,0]);const tl=tube([add(e,mul(n0,.004)),add(e,add([.03,-.012,0],mul(n0,.013))),add(e,add([.038,-.07,0],mul(n0,.016))),add(e,add([.036,-tail,0],mul(n0,.020)))],[w*.85,.0018],{box:true,n:40,up:[1,0,0]});
  parts.push({mat:'brass',g:bk},{mat,g:tl})}return{parts,at}}
// ---------- Waffenrock (4 Bahnen: vorn/hinten, rechts/links) ----------
export function gown(S,collide,{top=null,hem=1.10,ch=.355,wst=.40,hw=.80,sh=.205,nk=.078,slit=.42,slitB=.36,sideSlit=1,nu=26,nv=86,arms=true,ao=.02,cinchY=1.075,blouse=.02,frames=190,wind=[.5,0,.2],bend=5e-5,noCinch=false,neckF=.035,z0=.22,seat=false,over}={}){
 const c=S.waist,y0=T(S.waist,S.Rc,[0,.43,0])[1]+.02;const fz=norm([S.Rc[2][0],0,S.Rc[2][2]]),R=seat?S.Rp:[[fz[2],0,-fz[0]],[0,1,0],fz],lean=py=>{if(seat)return[0,0];const k=Math.max(0,py-c[1])/(S.neck[1]-c[1]);return[(S.neck[0]-c[0])*k,(S.neck[2]-c[2])*k]};const wid=y=>{const d=y0-y;const arm=.27;if(d<arm)return sh+(ch-sh)*Math.pow(cl((d-.07)/(arm-.07)),2.2);const e=y0-cinchY;if(d<e)return ch+(wst-ch)*ss(arm,e,d);return wst+(hw-wst)*Math.pow((d-e)/(hem-e),.85)};
 const P=(sx,fr)=>{const pat=(u,v)=>{const nd=fr>0?neckF:.008;const xs=nk+(sh-nk)*cl((u-.36)/.64);const xt=u<.36?nk*u/.36:xs;const yt=u<.36?y0-nd*(1-(u/.36)**2.4):y0-.045*cl((u-.36)/.64);const w0=v*hem;const yb=y0-hem;const y=yt+(yb-yt)*v;const k=cl(v/.10);const x=(1-k)*xt+k*(u*wid(y));return[sx*x,y]};
  const place=(px,py)=>{const w=wid(py),rh=w/1.5708,f=px/rh,k=ss(.20,.30,y0-py);const z=fr*(z0+(rh*Math.cos(f)-z0)*k);px+=(rh*1.0*Math.sin(f)-px)*k;const le=lean(py);return add([c[0]+le[0],0,c[2]+le[1]],add(app([R[0],[0,1,0],R[2]],[px,0,z]),[0,py,0]))};return{nu,nv,pat,place,flip:sx*fr>0}};
 const FR=P(-1,1),FL=P(1,1),BR=P(-1,-1),BL=P(1,-1),panels=[FR,FL,BR,BL];const js=Math.round(nv*(1-slit/hem)),jsB=Math.round(nv*(1-slitB/hem)),ja=Math.round(nv*.215),jq=Math.round(nv*sideSlit),i0=Math.round(nu*.36);
 const col=(i,a,b)=>t=>[i,Math.round(a+(b-a)*t)];const seams=[[FR,col(0,0,js),FL,col(0,0,js),js],[BR,col(0,0,jsB),BL,col(0,0,jsB),jsB]];for(const[a,b]of[[FR,BR],[FL,BL]]){seams.push([a,col(nu,ja,jq),b,col(nu,ja,jq),jq-ja]);seams.push([a,t=>[Math.round(i0+(nu-i0)*t),0],b,t=>[Math.round(i0+(nu-i0)*t),0],nu-i0])}
 const moving=arms?t=>{const u=ss(.12,.55,t);const Q={...S};const fs=[];for(const[k,s]of[['R',-1],['L',1]]){const sp=S['sh'+k];const d0=norm(app(S.Rc,[s,.12,.0])),dir=(a,b)=>norm(sub(b,a));const m=(q,l,o)=>{const d=norm(add(mul(d0,1-u),mul(q,u)));return add(o,mul(d,l))};Q['el'+k]=m(dir(sp,S['el'+k]),len(sub(sp,S['el'+k])),sp);Q['wr'+k]=m(dir(S['el'+k],S['wr'+k]),len(sub(S['wr'+k],S['el'+k])),Q['el'+k]);fs.push(arm(Q,k,ao))}return(x,y,z)=>Math.min(fs[0](x,y,z),fs[1](x,y,z))}:null;
 return L.drape({panels,seams,collide,moving,frames,wind,bend,cinch:noCinch?null:{at:60,y:()=>cinchY-.02,w:.022,y2:()=>S.waist[1]+(cinchY-1.09)+blouse}})}
export {T};
