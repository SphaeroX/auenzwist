import{knight,L,B,K}from'./hk.mjs';const{add,rot,norm}=L;
// Eisenhut, Hand auf dem Schwertknauf, Schild tief am Arm
export default()=>{const sw=[-.335,.968,.20];const S=B.skeleton({pelvis:{p:[.045,.960,0],r:[-10,0,4]},chest:[14,-2,-6],head:[10,2,1],footR:{p:[-.17,.14],yaw:-32},footL:{p:[.095,-.04],yaw:20},
 handR:{p:sw,a:[1,0,.1],s:[0,.95,-.25],r:.018,pole:[-.75,-.25,-.7]},handL:{p:[.335,.985,.17],a:[.1,1,0],s:[.9,-.1,.4],r:.016,pole:[.8,-.4,-.7]}});
 return[knight('garbenau',S,{helm:'kettle',face:{beard:2,hair:[.17,.135,.10],skin:[.41,.25,.17],wide:1.03},gown:{hem:1.07},scab:false,shield:{W:.52,p:[.445,.985,.225],R:rot(40,-2,-3)}}),B.sword(add(sw,[0,-.080,0]),rot(-6,0,1),{B:.80})]}
