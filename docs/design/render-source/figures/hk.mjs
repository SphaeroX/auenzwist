// Gemeinsamer Aufbau der vier Hausritter
import * as L from './lib.mjs';import * as B from './body.mjs';import * as K from './kit.mjs';
const{add,sub,mul,norm,mix,rot,app,U,mesh,ell}=L;
export function knight(house,S,{helm,face={},coif={},gown={},belt2=true,shield,scab=true,O=.017,tail=.24}={}){const P=[],cr=[...K.wrinkles(S,'R',.0035),...K.wrinkles(S,'L',.0035),...K.legWr(S,'R'),...K.legWr(S,'L')];
 P.push({mat:'mail',g:mesh(K.disp(U(.02,U(.03,B.torso(S,O),B.arm(S,'R',.010),B.arm(S,'L',.010),B.leg(S,'R',.009),B.leg(S,'L',.009)),B.foot(S,'R',.004),B.foot(S,'L',.004)),cr),K.LO,K.HI,.005)});
 P.push({mat:'mail',g:mesh(U(0,B.hand(S,'R',{o:.0022}),B.hand(S,'L',{o:.0022})),K.LO,K.HI,.0025)});
 const gh=helm==='great';let cf=B.coif(S,gh?{face:false,o:.008,cape:.05,y0:-.02}:{cape:.10,o:.015,...coif});if(!gh)cf=L.cut(cf,L.loc((x,y,z)=>(helm==='basin'?.02:.050)-y,S.head,S.Rh));P.push({mat:'mail',g:mesh(cf,[-.45,1.1,-.35],[.45,1.95,.4],.004)});
 if(!gh)P.push({mat:'skin',g:B.headMesh(S,{h:.0016,...face})});P.push({great:B.greatHelm,basin:B.bascinet,kettle:B.kettleHat,nasal:B.nasalHelm}[helm](S));
 const G=K.gownParts(S,K.collider(S,O),{hw:.80,slit:.46,slitB:.36,nu:40,nv:108,ao:.014,frames:220,wind:[.12,0,-.05],...gown},'coat_'+house,'lin_'+house,{t:.003});P.push(G.parts);
 const W=S.waist;P.push(B.belt(G.g,S,a=>W[1]+.004,{w:.015,tail,buckleA:.05,ex:.004}).parts);if(scab){const y2=a=>W[1]-.055-.04*Math.sin(a+.25),b2=B.belt(G.g,S,y2,{w:.018,tail:0,ex:.007,mat:'leatherD'});P.push(b2.parts,B.scabbard(add(b2.at(1.45),[.03,.02,0]),rot(0,20,9)))}
 for(const k of['R','L']){const an=S['an'+k],Rf=S['Rf'+k],q=v=>B.T(an,Rf,v),z=app(Rf,[0,0,1]);P.push({mat:'leather',g:L.tube([q([-.040,-.035,-.03]),q([-.039,-.012,.030]),q([0,.020,.050]),q([.039,-.012,.030]),q([.040,-.035,-.03])],[.006,.002],{box:true,n:40,up:z})},{mat:'brass',g:L.merge([L.tube([q([-.039,-.028,.0]),q([-.036,-.03,-.050]),q([0,-.03,-.080]),q([.036,-.03,-.050]),q([.039,-.028,.0])],.0033,{n:40,seg:8,up:[0,1,0]}),L.tube([q([0,-.03,-.080]),q([0,-.024,-.110])],.0033,{n:4,seg:8})])})}
 const sh=B.shield(shield).parts.map(p=>p.mat==='shield'?{...p,mat:'shield_'+house}:p);P.push(sh);return P}
export{L,B,K};
