import{THREE,Q,setup,accumulate,load}from'./page.mjs';import{land,H}from'./land.mjs';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export default async n=>{const all=[['garbenau',-1.83,.10,12],['sturmhut',-.60,-.08,2],['binsenfurt',.62,.06,-4],['quendelstein',1.77,-.02,-12]];const list=Q.get('f')?all.filter(l=>Q.get('f').split(',').includes(l[0])):all;
 const W=+(Q.get('w')||1600),Hh=+(Q.get('h')||800);const X=setup(W,Hh,V(-.62,.66,.62).normalize());const tr=(x,z)=>{let m=0;for(const l of all)m=Math.max(m,Math.exp(-((x-l[1])**2+(z-l[2])**2)/.35));return .25+.65*m};
 land(X.sc,{area:[3.6,3.0],cz:.4,trample:tr,blades:240000,seed:7});for(const[f,x,z,y]of list){const G=await load(f);G.rotation.y=y*Math.PI/180;G.position.set(x,H(x,z)+.003,z);X.sc.add(G)}
 const c=new THREE.PerspectiveCamera(+(Q.get('fov')||15.2),W/Hh,.3,900);const t=(Q.get('t')||'0,1.18,0').split(',').map(Number),p=(Q.get('p')||'0,1.12,9.6').split(',').map(Number);c.position.set(...p);c.lookAt(...t);
 await accumulate(X,c,{n,box:new THREE.Box3(V(-2.9,0,-1.2),V(2.9,2.8,1.2)),lens:.05,focus:c.position.distanceTo(V(...t))-.2,exposure:1.10})}
