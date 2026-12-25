import{THREE,Q,setup,accumulate,load}from'./page.mjs';import{land,H}from'./land.mjs';
try{const s=Q.get('s')||'knight',n=+(Q.get('n')||96);const V=(x,y,z)=>new THREE.Vector3(x,y,z);
if(s==='shield'){const{shieldTex}=await import('./tex.mjs');document.body.append(shieldTex().image)}
else if(s==='knight'){const W=900,Hh=1100;const X=setup(W,Hh,V(-.80,.66,.40).normalize());land(X.sc,{area:[2.6,2.6],trample:(x,z)=>Math.exp(-(x*x+z*z)/.5)*.8,blades:150000});const G=await load('hero');G.position.y=H(0,0)+.004;X.sc.add(G);
 const c=new THREE.PerspectiveCamera(+(Q.get('fov')||21.2),W/Hh,.3,900);const t=(Q.get('t')||'.02,.965,0').split(',').map(Number),p=(Q.get('p')||'.75,1.12,6.0').split(',').map(Number);c.position.set(...p);c.lookAt(...t);
 await accumulate(X,c,{n,box:new THREE.Box3(V(-1.0,0,-.8),V(1.0,2.05,.9)),lens:.045,focus:c.position.distanceTo(V(...t))-.1,exposure:1.14})}
else if(s==='houses'){const m=await import('./houses.mjs');await m.default(n)}
else if(s==='troops'){const m=await import('./troops.mjs');await m.default(n)}
window.done=true}catch(e){console.error(e.stack);window.done=true}
