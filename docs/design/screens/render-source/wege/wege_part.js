// ---- Task_08: Wege ziehen. ?way=frei|gesperrt|weiter|gewaehlt, Felder von 4 m, u läuft vom Anfang zum Ende ----
const WAY=Q.get('way'),WG={x:5.5,z:32.5,a:.395},WH={x:24,z:24.8,a:.853};
const wayBare=(x,z)=>{if(!WAY)return false;const p=WAY==='gesperrt'?null:WG;if(!p||WAY==='frei')return false;const[u,v]=loc(p,x,z);return Math.abs(v)<1.25+.5*(fbm(x*1.3,z*1.3,0,3,8)-.5)&&u>.3&&u<(WAY==='gewaehlt'?40:20)};
const wayDrop=(x,z)=>{if(!WAY)return false;const[u,v]=loc(WAY==='gesperrt'?WH:WG,x,z);return Math.abs(v)<3&&u>-2||WAY!=='gesperrt'&&Math.hypot(x-31.5,z-13)<3.5};
// Erdweg mit Fahrspuren. a: Deckkraft, geplant blass
function lane(p,u0,u1,a=1,ord=2){const l=u1-u0;return flat(sheet(p,u0,u1,-2,2,Math.ceil(l*3),14),`{float c=(vWU.y-.5)*4.,q=vWU.x*${l.toFixed(1)};float n=f3(vWP*.9),k=f3(vWP*7.),s=n3(vWP*11.);float r=smoothstep(.30,.10,abs(abs(c+(n-.5)*.35)-.74));diffuseColor.rgb=mix(vec3(.31,.19,.095),vec3(.44,.305,.165),n)*(.58+.74*k)*(1.-.36*r);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.45,.36),smoothstep(.86,.92,s)*.6);float e=smoothstep(1.72,1.18,abs(c)+(n-.5)*1.15+(k-.5)*.5);float t=smoothstep(-.1,.9,min(q,${l.toFixed(1)}-q)+(n-.5)*1.2);diffuseColor.a=${a.toFixed(2)}*e*t;}`,ord)}
const rim=(p,u0,u1,w,col,al,o)=>band(rectP(p,u0,u1,-1.92,1.92),w,col,al,o);
// Geplant: blaue Fläche, je Feld eine Teilung. bad: ab diesem Feld gesperrt
function plan(p,n,bad=n){lane(p,0,bad*4,.62,3);
 flat(sheet(p,0,bad*4,-1.92,1.92),`{float n=f3(vWP*2.);diffuseColor.rgb=vec3(.05,.10,.17);diffuseColor.a=.24+.12*n;}`,5);
 for(let i=1;i<bad;i++)band([glo(p,i*4,-1.8),glo(p,i*4,0),glo(p,i*4,1.8)],.16,'#2a3a4a',.8,{closed:false});
 rim(p,0,bad*4,.42,'#2a3a4a',.96);if(bad<n){const hatch=k=>`{vec2 m=vWU*vec2(${((n-bad)*4).toFixed(1)},3.84);float q=fract((m.x+m.y)/1.05+(f3(vWP*3.)-.5)*.10);float h=smoothstep(.30,.34,q)*smoothstep(.70,.66,q);diffuseColor.rgb=mix(vec3(.30,.10,.07),vec3(.125,.020,.014),h);diffuseColor.a=mix(.22,.92,h)*${k};}`;
  for(const[dt,k]of[[true,'1.'],[false,'.8']]){const m=flat(sheet(p,bad*4,n*4,-1.92,1.92),hatch(k),7);m.material.depthTest=dt;m.receiveShadow=dt}
  for(let i=bad+1;i<n;i++)band([glo(p,i*4,-1.8),glo(p,i*4,0),glo(p,i*4,1.8)],.2,'#5a1712',.95,{closed:false,ord:8});
  rim(p,bad*4,n*4,.5,'#5a1712',.98,{ord:8});rim(p,bad*4,n*4,.5,'#5a1712',.85,{ord:8});const t=MARKS[MARKS.length-1];t.material.depthTest=t.receiveShadow=false}}
// Im Bau: Pflöcke mit Schnur, die Erde ist erst zum Teil freigelegt
function staked(p,n,k){lane(p,0,k,.95);lane(p,k-.6,n*4,.34,2);reseed(77);for(const s of[-1.75,1.75]){let q=null;for(let i=0;i<=n;i++){const[x,z]=glo(p,i*4,s),y=hf(x,z);b.push(at(x,y-.15,z,rnd(3)));b.add('oak',cyl(.085,.06,1.15,0,0,0,7),1.7);b.pop();const t=V(x,y+.82,z);if(q){const m=q.clone().add(t).multiplyScalar(.5);m.y-=.1;b.add('rope',beam(q,m,.05),1.5);b.add('rope',beam(m,t,.05),1.5)}q=t}}}
function ways(){const P=PHX.P,on=(p,u,v)=>glo(p,u,v),turn=p=>PI/2+p.a;
 if(WAY==='frei')plan(WG,5);
 if(WAY==='gesperrt')plan(WH,7,5);
 if(WAY==='weiter'){staked(WG,5,8.5);plan({...WG,...(([x,z])=>({x,z}))(on(WG,20,0))},5);const[a,c]=on(WG,7.4,.7),[d,e]=on(WG,9.2,-.9);P('hoe',a,c,turn(WG),{coat:'#74603f'});P('hoe',d,e,turn(WG)+PI,{coat:'#5c4437'})}
 if(WAY==='gewaehlt'){lane(WG,0,40);band(rectP(WG,-.35,20.35,-2.25,2.25),.38,'#dccba3',.97,{edge:'#2a211b',ew:.2});const[a,c]=on(WG,6.5,.5),[d,e]=on(WG,12.6,-.3),[g,h]=on(WG,27,.4);P('sack',a,c,turn(WG),{coat:'#6a5238'});P('carryB',d,e,turn(WG)+PI,{coat:'#4d5558'});P('basket',g,h,turn(WG),{coat:'#7c5a48',hood:'#a39878'})}}
// Bild der Kachel „Weg“ (Szene b_way)
function wayTile(){lane({x:-5.6,z:6.6,a:1.02,s:1},0,16.4);PP.put('sack',at(-1.0,0,-.2,PI/2+1.02,1.35),{plain:1,coat:'#6d5a40',seed:4});for(const[x,z,q]of[[3.4,.6,.5],[4.2,1.2,.3],[-4.4,-1.6,.42]]){const g=L.rockGeo(2);g.scale(q*1.3,q,q);b.add('rock',g.translate(x,.05,z),1)}}
