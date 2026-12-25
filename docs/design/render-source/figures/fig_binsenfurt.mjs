import{knight,L,B,K}from'./hk.mjs';const{add,rot,norm,mul}=L;
// Nasalhelm, Lanze mit Wimpel, Schild am Riemen zur Seite
export default()=>{const S=B.skeleton({pelvis:{p:[.04,.960,0],r:[8,0,4]},chest:[4,-1,-6],head:[16,1,1],footR:{p:[-.105,.17],yaw:-30},footL:{p:[.09,-.03],yaw:16},
 handR:{p:[-.375,1.26,.21],a:[0,1,0],s:[-.75,0,.45],r:.017,pole:[-.7,-.9,-.3]},handL:{p:[.31,1.03,.15],a:[.1,1,0],s:[.95,-.1,.25],r:.016,pole:[.8,-.4,-.8]}});
 const P=[knight('binsenfurt',S,{helm:'nasal',face:{beard:1,hair:[.21,.125,.06],skin:[.44,.27,.185],wide:.97},gown:{hem:.95,slit:.36},shield:{W:.52,p:[.435,1.02,.17],R:rot(48,-2,3)}})];
 const x=-.375,z=.21,top=2.07;P.push(K.shaft([x,0,z],[x,top,z],.0170,.0135),K.spearHead([x,top-.02,z],[0,1,0],[.4,0,1],{l:.26,w:.026}));
 const pen=(u,v)=>{const w=.22*(1-.62*u);return[x-.012-.56*u,top-.16+(v-.5)*w-.10*u*u,z+.035*Math.sin(u*8+v*.7)*Math.min(1,u*3)]};const g=f=>L.grid(40,14,pen,{uv:(u,v)=>[u,v],flip:f});P.push({mat:'pennonB',g:L.merge([g(false),g(true)])});return P}
