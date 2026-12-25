import{THREE,Q,M,setup,accumulate,load}from'./page.mjs';import{land,H}from'./land.mjs';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export default async n=>{const list=Q.get('f')?Q.get('f').split(',').map((f,i,a)=>[f,(i-(a.length-1)/2)*1.55,0,+(Q.get('yaw')||0)]):[['pioneer',-3.20,.75,16],['spear',-2.24,.10,20],['horse',-.80,-.75,50],['shieldman',.95,1.05,-6],['foot',1.92,.25,-12],['archer',2.80,.55,-20]];
 window.TR=1;const W=+(Q.get('w')||1600),Hh=+(Q.get('h')||700);const X=setup(W,Hh,V(-.72,.70,.52).normalize());const tr=(x,z)=>{let m=0;for(const l of list)m=Math.max(m,Math.exp(-((x-l[1])**2+(z-l[2])**2)/(l[0]==='horse'?1.1:.35)));return .30+.6*m};
 land(X.sc,{area:[5.2,3.4],cz:.6,trample:tr,blades:260000,seed:4});for(const[f,x,z,y]of list){const G=await load(f);G.rotation.y=y*Math.PI/180;G.position.set(x,H(x,z)+.003,z);X.sc.add(G)}
 const c=new THREE.PerspectiveCamera(+(Q.get('fov')||15.9),W/Hh,.3,900);const t=(Q.get('t')||'0,1.66,0').split(',').map(Number),p=(Q.get('p')||'0,1.75,13.2').split(',').map(Number);c.position.set(...p);c.lookAt(...t);
 await accumulate(X,c,{n,box:new THREE.Box3(V(-4.2,0,-2.2),V(4.2,3.6,2.0)),lens:.05,focus:c.position.distanceTo(V(...t))-.3,exposure:1.06})}
