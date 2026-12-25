import{knight,L,B,K}from'./hk.mjs';const{rot,norm}=L;
// Beckenhaube, Schild steht am Boden, Hand darauf; andere Hand am Gurt
export default()=>{const S=B.skeleton({pelvis:{p:[.045,.957,0],r:[-10,0,4]},chest:[14,0,-8],head:[4,2,2],footR:{p:[-.175,.13],yaw:-28},footL:{p:[.095,-.05],yaw:20},
 handR:{p:[-.160,1.035,.125],a:[-.2,-.15,1],s:[-.92,.3,.1],r:.02,pole:[-.9,.0,-.5]},handL:{p:[.315,.905,.215],a:[-1,0,.15],s:[0,.97,-.2],r:.012,pole:[.6,-.1,-.8]}});
 const W=.66,RR=W*1.16,H=.26+Math.sqrt(RR*RR-(RR-W/2)**2);
 return[knight('quendelstein',S,{helm:'basin',coif:{o:.016,vent:true},face:{beard:0,hair:[.06,.045,.035],skin:[.36,.215,.145]},gown:{hem:1.12,slit:.50},shield:{W,v0:.26,p:[.33,H-H*.45-.004,.235],R:rot(16,-7,0)}})]}
