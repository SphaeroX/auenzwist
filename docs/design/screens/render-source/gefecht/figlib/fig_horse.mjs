import * as L from './lib.mjs';import * as B from './body.mjs';import * as K from './kit.mjs';
const{add,sub,mul,norm,mix,rot,mm,app,U,off,cut,isect,mesh,basis,rc,ell,box,smax,smin,cl,ss,noise,loc,scl,tube,grid,merge,len,dot,cross}=L;
const D=norm([0,-.86,.51]),F=norm([0,.51,.86]),HR=[[1,0,0],D,F],PO=[0,1.965,1.045]; // Kopf: y=laengs zum Maul, z=Stirnseite
const bend=z=>.13*Math.pow(cl((z-.55)/.75),1.6);const warp=p=>[p[0]+bend(p[2]),p[1],p[2]];const hd=(x,t,n)=>warp(add(PO,app(HR,[x,t,n])));
const headL=(()=>{let f=U(.05,ell([0,.05,-.012],[.072,.10,.072]),ell([0,.15,.012],[.088,.115,.052]),ell([-.040,.20,-.062],[.030,.125,.088]),ell([.040,.20,-.062],[.030,.125,.088]),rc([0,.17,.014],[0,.50,.012],.055,.037),rc([0,.24,-.062],[0,.49,-.030],.046,.031),ell([0,.535,-.004],[.047,.062,.050]));
 f=U(.016,f,ell([0,.588,-.002],[.033,.024,.032]),ell([0,.578,-.036],[.029,.030,.021]),ell([-.033,.535,.022],[.016,.030,.019]),ell([.033,.535,.022],[.016,.030,.019]),rc([-.066,.20,-.018],[-.050,.35,-.010],.010,.006),rc([.066,.20,-.018],[.050,.35,-.010],.010,.006));
 for(const s of[-1,1]){f=U(.018,f,ell([s*.079,.130,.018],[.015,.034,.015]));f=cut(f,ell([s*.047,.548,.026],[.009,.016,.010]),.010);f=cut(f,ell([s*.092,.155,.006],[.016,.021,.014]),.012);f=cut(f,rc([s*.030,.592,-.021],[s*.047,.515,-.020],.0018),.007);f=cut(f,ell([s*.062,.40,-.016],[.014,.10,.012]),.03)}
 const ear=s=>{const R=mm(rot(s*38),rot(0,-14,s*8));const e=loc(cut(ell([0,-.075,0],[.024,.082,.015]),ell([0,-.080,.013],[.014,.066,.013]),.006),[s*.044,-.018,-.006],R);return e};return U(.014,f,ear(-1),ear(1))})();
const head0=loc(headL,PO,HR);
const neck=(()=>{const s=1.62,q=(p,r)=>[0,p[0],p[1],r];const c=L.chain([q([1.22,.48],.28),q([1.41,.655],.208),q([1.60,.79],.160),q([1.78,.90],.130),q([1.90,.975],.106)],.08);const crest=L.chain([[0,1.50,.30,.10],[0,1.68,.58,.085],[0,1.87,.79,.070],[0,1.965,.965,.055]],.05);return U(.07,scl(c,[s,1,1]),scl(crest,[1.9,1,1]))})();
const body=(()=>{const f=U(.12,ell([0,1.155,.02],[.285,.335,.62]),ell([0,1.13,.42],[.235,.35,.32]),ell([0,1.245,-.50],[.275,.275,.35]),rc([0,1.42,-.3],[0,1.45,.36],.09,.085),rc([0,1.42,-.70],[0,1.44,-.40],.10,.12));
 const m=[];for(const s of[-1,1])m.push(ell([s*.165,1.17,.49],[.095,.31,.155],rot(0,-18)),ell([s*.10,.98,.63],[.095,.13,.10]),ell([s*.165,1.14,-.56],[.125,.31,.215],rot(0,12)),ell([s*.12,1.20,-.74],[.085,.20,.09]));return U(.07,f,...m)})();
// Beine: [Punkte], vorn/hinten
const foreleg=(s,p)=>{const[el,kn,ft,co]=p;const fw=[0,0,1],a=(q,z,y=0)=>add(q,[0,y,z]);return U(.03,rc(el,mix(el,kn,.45),.092,.066),rc(mix(el,kn,.45),add(kn,mul(norm(sub(el,kn)),.05)),.066,.044),ell(kn,[.045,.058,.046]),rc(kn,ft,.036,.030),rc(a(kn,-.022,-.04),a(ft,-.020,.02),.019,.021),ell(ft,[.038,.042,.045]),rc(ft,co,.034,.041))};
const hindleg=(s,p)=>{const[st,hk,ft,co]=p;const bk=norm(sub(hk,mix(st,ft,.5)));return U(.035,rc(st,mix(st,hk,.5),.125,.078),rc(mix(st,hk,.5),hk,.078,.047),ell(hk,[.041,.060,.050]),rc(add(hk,add(mul(bk,.030),[0,.055,0])),add(hk,mul(bk,.018)),.021,.026),rc(hk,ft,.040,.032),rc(add(hk,mul(bk,.02)),add(ft,mul(bk,.018)),.024,.022),ell(ft,[.040,.043,.046]),rc(ft,co,.035,.043))};
const hoof=(co,pitch,yaw=0)=>{const R=rot(yaw,pitch);const f=(x,y,z)=>{const t=cl(-y/.085);const r=.045+.017*t;const zz=z-.055*t;return smax(smax(Math.hypot(x,zz*(zz>0?.93:1.12))-r,-y-.085,.005),y-.012,.006)};return loc(f,co,R)};
const HV=+(process.env.HV||0);let [FLp,FRp,HLp,HRp]=[[[.135,.95,.40],[.140,.505,.435],[.140,.165,.405],[.140,.085,.445]],[[-.135,.96,.42],[-.150,.600,.700],[-.150,.265,.590],[-.150,.180,.545]],[[.165,.98,-.44],[.145,.565,-.735],[.145,.175,-.665],[.145,.085,-.615]],[[-.165,.99,-.52],[-.140,.585,-.925],[-.140,.195,-.945],[-.140,.10,-.900]]];if(HV===1||HV>2){const m=q=>q.map(p=>[-p[0],p[1],p[2]]);[FLp,FRp,HLp,HRp]=[[[.135,.96,.42],[.145,.54,.56],[.145,.20,.66],[.145,.115,.70]],[[-.135,.95,.38],[-.14,.51,.31],[-.14,.17,.16],[-.14,.10,.13]],m(HRp),m(HLp)]}if(HV===2){FRp=[[-.135,.95,.42],[-.14,.51,.50],[-.14,.17,.53],[-.14,.09,.57]];HRp=[[-.165,.98,-.5],[-.145,.57,-.86],[-.145,.18,-.85],[-.145,.09,-.80]]}
const legs=[foreleg(1,FLp),foreleg(-1,FRp),hindleg(1,HLp),hindleg(-1,HRp)];const hoofs=[hoof(FLp[3],0),hoof(FRp[3],HV?8:62),hoof(HLp[3],0),hoof(HRp[3],10)];
const whole0=(x,y,z)=>{let d=smin(body(x,y,z),neck(x,y,z),.10);for(const l of legs)d=smin(d,l(x,y,z),.05);if(z>.6)d=smin(d,head0(x,y,z),.035);if(z>.5){d-=.004*Math.exp(-(((y-1.62)/.2)**2))*Math.sin(z*30+y*18)*0}return d};
const whole=(x,y,z)=>whole0(x-bend(z),y,z);const headW=(x,y,z)=>head0(x-bend(z),y,z);
const coat=(x,y,z)=>{const X=x-bend(z);let c=[.150,.066,.028];c=mix(c,[.235,.115,.052],ss(1.1,.85,y)*ss(.75,.9,y)*.6);c=mul(c,.82+.30*noise(x*5,y*5,z*5));const low=ss(.70,.42,y);c=mix(c,[.018,.013,.011],low);
 const v=sub([X,y,z],PO),t=dot(v,D),n=dot(v,F);if(z>.8&&y>1.25){c=mix(c,[.030,.020,.016],ss(.40,.54,t)*.9);if(n>.0)c=mix(c,[.55,.50,.45],ss(.016,.010,Math.abs(X+.003)+.004*noise(y*40,z*40,1))*ss(.09,.12,t)*ss(.47,.40,t));c=mix(c,[.030,.020,.016],ss(-.06,-.10,t)*.8)}
 if(x>0&&z<-.4&&y<.30)c=mix(c,[.42,.38,.33],ss(.29,.25,y+.02*noise(x*40,z*40,3)));return c};
export default()=>{const P=[];const lo=[-.45,-.01,-1.12],hi=[.45,2.16,1.42];
 P.push({mat:'horse',g:mesh((x,y,z)=>whole(x,y,z)-.0012*noise(x*30,y*12,z*30),lo,hi,.0075,{color:coat})});
 P.push({mat:'horse',g:mesh(U(0,...hoofs),[-.3,-.01,-1.1],[.3,.4,.85],.005,{color:(x,y,z)=>mul([.055,.045,.036],.8+.5*noise(x*8,y*120,z*8))})});
 for(const s of[-1,1])P.push({mat:'eye',g:mesh(ell([0,0,0],[.017,.019,.017]),[-.03,-.03,-.03],[.03,.03,.03],.003,{xf:{p:hd(s*.087,.152,.009),R:HR}})});
 // Zaumzeug als Streifen auf dem Kopf
 const zone=(f,o)=>isect(off(headW,o),f,.0015);const hl=(x,y,z)=>{const v=sub([x-bend(z),y,z],PO);return[v[0],dot(v,D),dot(v,F)]};const seg=(t,n,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],q=cl(((t-a[0])*dx+(n-a[1])*dy)/(dx*dx+dy*dy));return Math.hypot(t-a[0]-dx*q,n-a[1]-dy*q)};
 const br=(x,y,z)=>{const[X,t,n]=hl(x,y,z);const a=Math.abs(t-.375+n*.15)-.011,b=seg(t,n,[.0,-.035],[.485,-.030])-.0085,c=Math.max(Math.abs(t-.075+.15*n)-.009,-n-.012),d=seg(t,n,[.02,-.02],[.21,-.16])-.007;return Math.max(Math.min(a,b,c,d),t-.52)};
 P.push({mat:'leatherD',g:mesh(cut(zone(br,.0045),off(headW,-.003),.001),[-.15,1.35,.9],[.32,2.12,1.45],.003)});
 for(const s of[-1,1]){const c=hd(s*.052,.497,-.024);P.push({mat:'steel',g:L.move(tubeRing(.026,.0042),c,rot(80*s))},{mat:'brass',g:mesh(ell([0,0,0],[.012,.012,.006]),[-.02,-.02,-.02],[.02,.02,.02],.002,{xf:{p:hd(s*.079,.075,-.01),R:rot(90*s)}})})}
 if(HV===2){hairs(P);return P}
 // Kollision Pferd -> Schabracke (zweiteilig vernaeht)
 const hb=L.bake((x,y,z)=>whole(x,y,z)-.006,[-.62,.35,-1.25],[.62,2.05,1.2],.018);
 const s1=-1.36,s0=1.06,hem=.95,zs=.36;const top=z=>z<zs?0:.46*Math.pow(ss(zs-.05,s0+.02,z),.75);
 const panel=s=>({nu:120,nv:50,flip:s<0,pat:(u,v)=>{const z=s1+(s0-s1)*u,a=top(z);return[z,a+(hem+.02*Math.sin(z*3)-a)*v]},place:(z,t)=>{const k=.33;const x=t<k?t+.003:k+.0,y=t<k?1.72:1.72-(t-k);const zf=z>.78?.78+(z-.78)*.35:z<-1.0?-1.0+(z+1.0)*.35:z,xx=z>.78?x-(z-.78)*.6:z<-1.0?x+(z+1.0)*.5*Math.min(1,t/.1):x;return[s*Math.max(.004,xx),y,zf]}});
 const pL=panel(1),pR=panel(-1);const iz=Math.round((zs-s1)/(s0-s1)*120);const g=L.drape({panels:[pL,pR],seams:[[pL,t=>[Math.round(iz*t),0],pR,t=>[Math.round(iz*t),0],iz],[pL,t=>[0,Math.round(34*t)],pR,t=>[0,Math.round(34*t)],34],[pL,t=>[120,Math.round(20*t)],pR,t=>[120,Math.round(20*t)],20]],collide:hb,thick:.012,frames:230,bend:1e-4,wind:[.05,0,-.35],sewF:50,fric:.5});
 const cm=L.clothMesh(g,{t:.004,up:2});P.push({mat:'caparison',g:cm.out},{mat:'lining',g:cm.inn});
 // Sattel
 const ho=(x,y,z)=>whole(x,y,z)-.024;const sad=cut(U(.03,ell([0,1.50,-.06],[.20,.085,.30]),isect(ell([0,1.50,-.05],[.30,.20,.27]),(x,y,z)=>1.33-y,.02)),ho,.004);
 const arch=(z0,tilt,w,h)=>{const R=rot(0,tilt);return loc((x,y,z)=>{const q=z+(tilt<0?-1:1)*-.0+ (x*x)*(tilt<0?-1.1:.8);return smax(smax(Math.hypot(x/w,(y+.06)/h)*Math.min(w,h)-Math.min(w,h),Math.abs(q)-.017,.012),-y-.10,.01)},[0,1.57,z0],R)};
 P.push({mat:'leather',g:mesh(off(sad,0),[-.35,1.2,-.45],[.35,1.7,.35],.006)},{mat:'saddle',g:mesh(cut(arch(.20,12,.185,.235),ho,.004),[-.3,1.35,.0],[.3,1.85,.45],.005)},{mat:'saddle',g:mesh(cut(arch(-.335,-16,.225,.27),ho,.004),[-.3,1.3,-.6],[.3,1.9,-.1],.005)});
 // ---------- Reiter ----------
 const lp=[-.395,1.80,.22],la=norm([-.05,1,.52]);
 const S=B.skeleton({pelvis:{p:[0,1.685,-.10],r:[0,-6,0]},chest:[-5,2,0],head:[-20,4,0],footR:{p:[-.395,.33],y:.96,yaw:-12,pitch:-8,pole:[-.5,.1,1]},footL:{p:[.395,.33],y:.96,yaw:12,pitch:-8,pole:[.5,.1,1]},
  handR:HV===3?{p:[-.44,1.93,.30],a:[0,1,0],s:[-.75,.25,.5],r:.030,pole:[-.8,-.6,-.7]}:HV===4?{p:[-.30,1.80,.22],a:[-.2,.3,1],s:[-.1,-1,.3],r:.018,pole:[-.9,-.2,-.6]}:HV===1?{p:[-.42,2.42,.34],a:norm([-.25,1,.35]),s:[-.85,-.25,-.1],r:.016,pole:[-1,-.3,-.4]}:{p:lp,a:la,s:[-.75,.25,.5],r:.019,pole:[-.8,-.6,-.7]},handL:{p:[.085,1.77,.31],a:[-.75,.45,.3],s:[.35,.5,.8],r:.012,pole:[.9,-.5,-.4]}});
 const O=.017,cr=[...K.wrinkles(S,'R',.0035),...K.wrinkles(S,'L',.0035),...K.legWr(S,'R'),...K.legWr(S,'L')];const LO=[-.9,.8,-.6],HI=[.9,2.75,.8];
 P.push({mat:'mail',g:mesh(K.disp(U(.02,U(.03,B.torso(S,O),B.arm(S,'R',.015),B.arm(S,'L',.015),B.leg(S,'R',.009),B.leg(S,'L',.009)),B.foot(S,'R',.004),B.foot(S,'L',.004)),cr),LO,HI,.0055)});
 P.push({mat:'mail',g:mesh(U(.01,B.hand(S,'R',{o:.004,mitten:true}),B.hand(S,'L',{o:.004,mitten:true})),LO,HI,.003)},{mat:'mail',g:mesh(B.coif(S,{face:false,o:.010,cape:.05,y0:-.02}),[-.45,1.9,-.5],[.45,2.75,.4],.0045)},B.greatHelm(S,.0028));
 const col=L.bake((x,y,z)=>Math.min(U(.03,B.torso(S,O),B.leg(S,'R',.012),B.leg(S,'L',.012))(x,y,z),sad(x,y,z),arch(-.335,-16,.225,.27)(x,y,z),arch(.20,12,.185,.235)(x,y,z),hb(x,y,z)-.02),[-.62,.85,-.75],[.62,2.45,.75],.014);
 const G=K.gownParts(S,col,{hem:1.06,hw:.72,slit:.50,slitB:.42,nu:36,nv:100,frames:200,wind:[0,0,-.3],bend:8e-5},'surcoat','lining',{t:.003});P.push(G.parts);
 const W=S.waist;const bb=B.belt(G.g,S,a=>W[1]-.0,{w:.018,tail:.12,buckleA:.1,ex:.005});P.push(bb.parts,B.scabbard(add(bb.at(1.5),[.04,-.02,-.02]),rot(0,52,14)));
 P.push(B.shield({W:.50,v0:.15,p:[.37,1.78,.10],R:rot(78,-4,4)}).parts);
 for(const[k,s]of[['R',-1],['L',1]]){const q=v=>B.T(S['an'+k],S['Rf'+k],v);const a=q([-.055,-.090,.085]),b=q([.055,-.090,.085]),c=q([.045,.005,.085]),d=q([-.045,.005,.085]),e=q([0,.055,.085]);P.push({mat:'steel',g:merge([tube([a,b],[.018,.004],{box:true,n:4,up:[0,0,1]}),tube([a,mix(a,d,.5),d,e,c,mix(c,b,.5),b],.0055,{seg:8,n:50,up:[0,0,1]})])},{mat:'leatherD',g:tube([e,add(mix(e,[s*.31,1.45,.05],.5),[s*.015,0,0]),[s*.29,1.46,.02]],[.014,.003],{box:true,n:20,up:[0,0,1]})})}
 // Zuegel
 for(const s of[-1,1]){const a=hd(s*.056,.497,-.03),b=[.085+s*.012,1.77,.325];P.push({mat:'leatherD',g:tube([a,add(mix(a,b,.3),[s*.085+.02,-.035,0]),add(mix(a,b,.65),[s*.10,-.05,0]),b],[.009,.0022],{n:60,box:true,up:[1,0,0]})})}
 // Lanze mit Vamplate-loser Schaft und Wimpel
 const at=t=>add(lp,mul(la,t));if(HV>2){}else if(HV===1){const a=norm([-.25,1,.35]);P.push(B.sword([-.42,2.42,.34],basis(mul(a,-1),[0,-.3,1])))}else{P.push(K.shaft(at(-.82),at(1.72),.021,.0145,'wood'),K.spearHead(at(1.70),la,[.4,0,1],{l:.24,w:.024}));
 const wd=[-.25,-.30,-.85];const pen=(u,v)=>{const w=.23*(1-.55*u),t=1.64-.23*.5+(v-.5)*w- .11*u*u;const p=at(t),l=.62*u;const wv=.035*Math.sin(u*9+v*.8)*Math.min(1,u*3);const n=norm([-wd[2],0,wd[0]]);return add(add(p,mul(norm(wd),l)),mul(n,wv))};const pg=d=>grid(40,14,pen,{uv:(u,v)=>[u,v],flip:d});P.push({mat:'pennon',g:pg(false)})}
 hairs(P);return P}
function hairs(P){
 const R=L.rng(5),hs=[];const strand=(pts,w,c)=>{const n=pts.length-1;const g=tube(pts,t=>{const r=w*Math.pow(1-t,.6)+.0006;return[r,r*.45]},{seg:5,n:12,up:[.3,.2,1]});g.C=new Float32Array(g.P.length);for(let i=0;i<g.C.length;i+=3)g.C.set(c,i);hs.push(g)};
 for(let i=0;i<620;i++){const t=R(),q=L.spline([[0,1.56,.34],[0,1.755,.57],[0,1.93,.78],[0,2.015,.955],[0,2.03,1.02]],t);const s=-1;const l=.20+.13*R()+.05*Math.sin(t*20);const j=[(R()-.5)*.02,(R()-.5)*.012,(R()-.5)*.03];const p0=add(q,j);const pp=[p0];let p=p0.slice();let v=[s*.7,.35,-.05];for(let k=1;k<=5;k++){v=norm(add(v,[s*(k<2?.35:-.05),-.62,-.03+(R()-.5)*.10]));p=add(p,mul(v,l/5));let d=whole0(p[0],p[1],p[2])-.008-.012*R();if(d<0)p=[p[0]+d*1.0,p[1],p[2]];pp.push(p.slice())}const c=.012+.014*R();strand(pp.map(warp),.0045+.003*R(),[c*1.25,c,c*.85])}
 for(let i=0;i<70;i++){const x=(R()-.5)*.05,l=.15+.08*R();const p=[hd(x*.6,-.03,.02)];for(let k=1;k<=4;k++)p.push(hd(x+x*k*.25,-.03+l*k/4,.062+.012*Math.sin(k)-(k>3?.004:0)));const c=.012+.012*R();strand(p,.005,[c*1.2,c,c*.85])}
 for(let i=0;i<420;i++){const a=R()*6.28,r=Math.sqrt(R())*.028,l=.85+.25*R();const p0=[Math.cos(a)*r,1.36+Math.sin(a)*r,-.80];const p=[p0];for(let k=1;k<=6;k++){const f=k/6;p.push([p0[0]*(1+2.0*Math.sin(f*2.6))+.03*Math.sin(f*4+a)*f,1.36-l*f*(.55+.45*f),-.84-.17*Math.sin(Math.min(1,f*1.6)*1.57)+Math.sin(a)*r*(1+2*Math.sin(f*2.6))-.02*f])}const c=.010+.012*R();strand(p,.0055,[c*1.25,c,c*.85])}
 P.push({mat:'hair',g:merge(hs)});return P}
const tubeRing=(R,r)=>grid(24,8,(u,v)=>{const a=u*6.28318,b=v*6.28318;return[Math.cos(a)*(R+r*Math.cos(b)),Math.sin(a)*(R+r*Math.cos(b)),r*Math.sin(b)]},{closeU:true,flip:true});
