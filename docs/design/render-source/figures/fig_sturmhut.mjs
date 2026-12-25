import{knight,L,B,K}from'./hk.mjs';const{rot,norm,mul,basis}=L;
// Topfhelm, blankes Schwert an der Schulter, Schild vor dem Leib
export default()=>{const gp=[-.255,1.13,.235];const S=B.skeleton({pelvis:{p:[-.045,.962,0],r:[12,0,-4]},chest:[-6,-3,6],head:[-22,1,-1],footR:{p:[-.09,-.05],yaw:-24},footL:{p:[.16,.17],yaw:26},
 handR:{p:gp,a:norm([-.16,.95,-.28]),s:norm([-.75,-.1,.30]),r:.015,pole:[-.6,-.6,-.7]},handL:{p:[.27,1.10,.235],a:[.1,1,-.05],s:[.85,-.1,.5],r:.016,pole:[.8,-.5,-.6]}});
 return[knight('sturmhut',S,{helm:'great',gown:{hem:1.02},shield:{W:.53,p:[.385,1.075,.315],R:rot(28,-3,-5)}}),B.sword(gp,basis(mul(norm([-.16,.95,-.28]),-1),[.6,.1,1]),{B:.80})]}
