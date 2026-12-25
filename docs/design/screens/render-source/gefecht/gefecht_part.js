// ---------- Gefecht und Weiden ----------
// Eigener Trupp: Mitte, Blickrichtung (Winkel um y, 0 = +z), Massstab der Figuren
var OWN,FOE;function geo(){const q=(Q.get('own')||'44.6_-63.6').split('_').map(Number),e=(Q.get('foe')||'33.4_-67.0').split('_').map(Number);const a=Math.atan2(e[0]-q[0],e[1]-q[1]);OWN={x:q[0],z:q[1],a:a-Number(Q.get('oa')||.26)};FOE={x:e[0],z:e[1],a:a+PI-Number(Q.get('fa')||.12)}}
// Abstand zur Bodenmarkierung: abgerundetes Rechteck im Truppkoordinatensystem (u quer, v nach vorn)
const MW=3.4,MD=1.6,MR=.9,MV=-.25;
function mark(x,z){if(!OWN)geo();const c=Math.cos(OWN.a),s=Math.sin(OWN.a),dx=x-OWN.x,dz=z-OWN.z,u=dx*c-dz*s,v=dx*s+dz*c-MV;const a=Math.abs(u)-MW+MR,d=Math.abs(v)-MD+MR;return Math.abs(Math.hypot(Math.max(a,0),Math.max(d,0))+Math.min(Math.max(a,d),0)-MR)}
function trample(x,z){if(!OWN)geo();const d=Math.min(Math.hypot(x-OWN.x,z-OWN.z),Math.hypot(x-FOE.x,z-FOE.z)+1,Math.hypot(x-54,z+57.5)+2);return .32+.4*ss(4,13,d)}
function groundLine(){const c=Math.cos(OWN.a),s=Math.sin(OWN.a),pts=[];const cor=[[MW-MR,MD-MR,0],[-MW+MR,MD-MR,PI/2],[-MW+MR,-MD+MR,PI],[MW-MR,-MD+MR,PI*1.5]];const raw=[];for(const[u,v,a0]of cor)for(let i=0;i<=14;i++){const a=a0+i/14*PI/2;raw.push([u+Math.cos(a)*MR,v+Math.sin(a)*MR])}raw.push(raw[0]);
 for(let i=0;i<raw.length-1;i++){const[p,q]=[raw[i],raw[i+1]],l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.round(l/.12));for(let k=0;k<n;k++)pts.push([p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n])}
 const P=[],U=[],I=[],n=pts.length,K=4;let sl=0;for(let i=0;i<=n;i++){const p=pts[i%n],o=pts[(i+n-1)%n],q=pts[(i+1)%n];let tx=q[0]-o[0],ty=q[1]-o[1];const l=Math.hypot(tx,ty)||1;tx/=l;ty/=l;const w=.118;for(let k=0;k<=K;k++){const t=k/K*2-1,u=p[0]+ty*w*t,v=p[1]-tx*w*t+MV;const x=OWN.x+u*c+v*s,z=OWN.z-u*s+v*c;P.push(x,hf(x,z)+.045,z);U.push(sl,k/K)}sl+=.12}
 for(let i=0;i<n;i++)for(let k=0;k<K;k++){const a=i*(K+1)+k;I.push(a,a+K+1,a+1,a+1,a+K+1,a+K+2)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3));g.setIndex(I);
 const m=patch(new THREE.MeshStandardMaterial({color:'#dccba3',roughness:1,envMapIntensity:0,transparent:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,userData:{flat:1}}),`{float e=abs(vMU.y-.5)*2.;float n=n3(vWP*7.);diffuseColor.rgb=mix(diffuseColor.rgb*(.9+.12*n),vec3(.024,.016,.011),smoothstep(.70,.80,e));diffuseColor.a=.97*smoothstep(1.,.9,e);}`,'\nvMU=uv;','\nvarying vec2 vMU;\n');const me=new THREE.Mesh(g,m);me.receiveShadow=true;me.renderOrder=1;G.add(me)}
const FS=1.4;
function figure(p,F0,u,v,d,o={}){const c=Math.cos(F0.a),s=Math.sin(F0.a),x=F0.x+u*c+v*s,z=F0.z-u*s+v*c,m=at(x,hf(x,z)-.02,z,F0.a+d,FS*(o.k||rnd(.97,1.035)));PP.put(p,m,{seed:Math.round(x*31+z*17)&1023,...o});return m}
function bannerAt(m,h,H,w,fh,s,ry){const q=V(-.17,0,.28).applyMatrix4(m);b.push(at(q.x,q.y+.02,q.z,ry));A.flagpole(b,h,H,w,fh,s);b.pop()}
function troops(){if(!OWN)geo();for(const[x,z,r,o]of[[35,-43.6,.1,{L:8.5,W:5.4,h1:2.5,roof:'thatch',rise:3.6}],[52.9,-41.4,-.2,{L:7.6,W:5.2,h1:2.6,roof:'shingle',rise:3.4}]]){reseed(x|0);b.push(at(x,hf(x,z)-.05,z,r+PI));A.house(b,o);b.pop()}reseed(Number(Q.get('sd')||811));groundLine();
 // Schildwall: vorn dicht an dicht, dahinter auf Luecke, Bannertraeger in der Mitte
 const o={house:'binsenfurt'};
 [['wallB',.02,.02],['wallA',.05,-.02],['wallC',0,.03],['wallD',.04,-.02],['wallA',.01,.02],['wallB',-.02,-.03]].forEach(([p,v,d],i)=>figure(p,OWN,(i-2.5)*.89,v+.55,d,{...o,k:1,seed:21+i*7}));
 [['wallD',-2.2,.03],['wallC',-1.3,-.03],['wallB',.72,.02],['wallA',1.62,-.02],['wallD',2.52,.03]].forEach(([p,u,d],i)=>figure(p,OWN,u,-.95,d,{...o,k:1.01,seed:77+i*5}));
 bannerAt(figure('standardK',OWN,-.25,-1.25,.0,{...o,seed:5}),'binsenfurt',6.3,2.2,2.0,1.2,PI-.25);
 // Sturmhut rueckt auf breiter, lockerer Front an
 const e={house:'sturmhut'};
 [['marchA',-4.6,.35,.14],['marchC',-3.0,1.0,-.04],['marchB',-1.35,.7,.08],['runSword',.35,1.3,-.08],['marchC',2.0,.75,-.14],['marchA',3.5,.45,.05],
  ['marchB',-4.1,-1.45,.1],['shieldSpear',-2.5,-1.35,.0],['marchA',-.85,-1.55,.05],['marchC',2.95,-1.4,-.1],['marchB',4.4,-1.2,-.05]].forEach(([p,u,v,d],i)=>figure(p,FOE,u,v,d,{...e,seed:131+i*11}));
 bannerAt(figure('standardW',FOE,1.15,-1.9,-.05,{...e,seed:9}),'sturmhut',6.3,2.2,2.0,3.1,PI-.2);
 // Bogenschuetzen, nicht gewaehlt
 const B0={x:55,z:-58.2,a:OWN.a+.12},bo={house:'binsenfurt'};
 [['bowNock',-3.3,.1,.1],['bowWait',-1.7,.3,-.1],['bowWait',0,0,0],['bowReach',1.7,.25,.1],['bowWait',3.3,.0,.15],['bowReach',-2.4,-1.9,0],['bowNock',-.7,-1.7,.1],['bowWait',1.0,-1.9,-.2]].forEach(([p,u,v,d],i)=>figure(p,B0,u,v,d,{...bo,plain:i%4===2?1:0,seed:301+i*13}));
}
function letter(){reseed(Number(Q.get('sd')||41));const P=(p,x,z,a,o={})=>PP.put(p,at(x,hf(x,z)-.02,z,a,1.3),{house:'binsenfurt',plain:1,seed:Math.round(x*13-z*7),...o});
 const pos=[];for(let i=0;i<900&&pos.length<34;i++){const c=[[67,-82,7,5],[80,-90,6,5],[73,-97,7,4],[60,-92,5,4]][i%4];const a=rnd(6.28),r=Math.sqrt(rnd());const x=c[0]+Math.cos(a)*r*c[2],z=c[1]+Math.sin(a)*r*c[3];if(L.river(x,z)[0]<13||pos.some(q=>Math.hypot(q[0]-x,q[1]-z)<1.7))continue;pos.push([x,z])}
 const main=-.6;pos.forEach(([x,z],i)=>sheep(x,z,i,1.3,main+rnd(-1.5,1.5)+(i%5===0?PI:0)));
 P('herd',65.9,-86.4,2.75,{coat:'#6a5238',hood:'#6e5b3c'});
 A.fence(b,[[46,-62],[53.5,-80],[52.5,-96],[58,-110]],hf);
 // Reiter des Hauses Sturmhut am Waldrand
 const h=(p,x,z,a,c,s)=>{const m=at(x,hf(x,z)-.03,z,a,1.42);PP.put(p,m,{house:'sturmhut',horse:c,seed:s});return m};
 const ra=Number(Q.get('ra')||-1.05);
 [['horse0',74,-108,0,[.55,.48,.42]],['horse3',78.4,-110.6,.08,[1.25,1.1,.95]],['horse0',82.6,-107.4,-.06,[1.8,1.7,1.5]],['horse0',82.4,-113.4,.05,[.8,.68,.58]],['horse4',87.0,-111.4,0,[.45,.4,.37]],['horse0',90.6,-108.8,.04,[1.1,.95,.8]]].forEach(([p,x,z,d,c],i)=>{const m=h(p,x,z,ra+d,c,i+61);if(i===1){const q=V(-.44,.96,.30).applyMatrix4(m);b.push(at(q.x,q.y,q.z,.15));A.flagpole(b,'sturmhut',5.4,2.5,2.3,2.2);b.pop()}});
}
