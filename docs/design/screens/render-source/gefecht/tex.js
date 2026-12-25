const CREST={};await Promise.all(['garbenau','sturmhut','binsenfurt','quendelstein'].map(async h=>{const d=new DOMParser().parseFromString(await fetch('crests/crest-'+h+'.svg').then(r=>r.text()),'image/svg+xml'),s=d.documentElement;s.querySelectorAll(':scope > path').forEach(p=>p.remove());const g=s.querySelector(':scope > g');g.removeAttribute('clip-path');[...g.children].forEach(c=>{if(c.tagName==='path')c.remove()});s.setAttribute('viewBox','18 16 204 250');s.setAttribute('width','1020');s.setAttribute('height','1250');const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(s));await im.decode();CREST[h]=im}));
import * as THREE from 'three';
export function rng(a){a=(a*2654435761)>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const H=new Float32Array(65536);{const r=rng(77);for(let i=0;i<65536;i++)H[i]=r()}
export const hash=(x,y,s=0)=>H[((x*7919+y*104729+s*31337)^(x*y*13))&65535];
const mod=(a,b)=>((a%b)+b)%b;
export function vn(x,y,p=0,s=0){const xi=Math.floor(x),yi=Math.floor(y);let fx=x-xi,fy=y-yi;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
 let x0=xi,x1=xi+1,y0=yi,y1=yi+1;if(p){x0=mod(x0,p);x1=mod(x1,p);y0=mod(y0,p);y1=mod(y1,p)}
 const a=hash(x0,y0,s),b=hash(x1,y0,s),c=hash(x0,y1,s),d=hash(x1,y1,s);return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy}
export function fbm(x,y,p=0,o=4,s=0){let a=.5,t=0,n=0;for(let i=0;i<o;i++){t+=a*vn(x,y,p,s+i);n+=a;a*=.5;x*=2;y*=2;p*=2}return t/n}
export const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
export const mix=(a,b,t)=>a+(b-a)*t;
const hex=h=>{const c=parseInt(h.slice(1),16);return[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255]};
const mx=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
function set(N,size,bump,fn){ // fn(u,v)->[h,[r,g,b],rough]
 const h=new Float32Array(N*N),alb=new Uint8Array(N*N*4),ro=new Uint8Array(N*N*4),nm=new Uint8Array(N*N*4);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const r=fn((x+.5)/N,(y+.5)/N),i=y*N+x,j=i*4;h[i]=r[0];for(let k=0;k<3;k++)alb[j+k]=Math.max(0,Math.min(255,r[1][k]*255));alb[j+3]=255;ro[j]=0;ro[j+1]=r[2]*255;ro[j+2]=0;ro[j+3]=255}
 const k=bump*N/size;for(let y=0;y<N;y++)for(let x=0;x<N;x++){const j=(y*N+x)*4;const dx=(h[y*N+(x+1)%N]-h[y*N+(x+N-1)%N])*k/2,dy=(h[((y+1)%N)*N+x]-h[((y+N-1)%N)*N+x])*k/2;const l=1/Math.hypot(dx,dy,1);nm[j]=(-dx*l*.5+.5)*255;nm[j+1]=(-dy*l*.5+.5)*255;nm[j+2]=(l*.5+.5)*255;nm[j+3]=255}
 const mk=(d,srgb)=>{const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1/size,1/size);t.anisotropy=16;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
 return{map:mk(alb,true),normalMap:mk(nm),roughnessMap:mk(ro)}}
function rows(n,seed,jit){const r=rng(seed),a=[0];let t=0;const w=[];for(let i=0;i<n;i++){w.push(1+(r()-.5)*jit)}const s=w.reduce((x,y)=>x+y);for(const q of w){t+=q/s;a.push(t)}a[n]=1;return a}
const find=(a,x)=>{let i=0;while(i<a.length-2&&x>=a[i+1])i++;return i};
function masonry(N,size,nr,nb,seed,c1,c2,mort,edge,rough,warp){const R=rows(nr,seed,.7),B=[];for(let i=0;i<nr;i++)B.push(rows(nb,seed+i+1,1.1));const off=R.map((_,i)=>hash(i,seed));
 return set(N,size,1,(u,v)=>{const wu=mod(u+(fbm(u*8,v*8,8,3,3)-.5)*warp,1),wv=mod(v+(fbm(u*8,v*8,8,3,9)-.5)*warp,1);
  const i=find(R,wv),uu=mod(wu+off[i],1),j=find(B[i],uu);const dy=Math.min(wv-R[i],R[i+1]-wv)*size,dx=Math.min(uu-B[i][j],B[i][j+1]-uu)*size;
  const e=edge;let d=dx<e&&dy<e?e-Math.hypot(e-dx,e-dy):Math.min(dx,dy);const n=fbm(u*32,v*32,32,4,5),n2=fbm(u*10,v*10,10,3,8);
  const s=ss(.006,e,d+(n-.5)*.03);const id=hash(i,j,seed),id2=hash(i,j,seed+5);
  let c=mx(c1,c2,id);c=mul(c,.8+.34*id2);if(id2>.86)c=mx(c,hex('#8d8a84'),.5);if(id2<.1)c=mx(c,hex('#a98a60'),.35);c=mul(c,.78+.44*n);c=mx(c,hex('#75705c'),ss(.58,.8,n2)*.35);
  c=mx(mul(mort,.75+.4*n),c,s);return[(s*(.7+.5*id)+n*.35*s)*.035,c,rough]})}
export function makeTextures(){const T={};
 T.rubble=masonry(1024,4,13,9,11,hex('#bdb094'),hex('#9d9380'),hex('#8f836b'),.05,.93,.022);
 T.ashlar=masonry(1024,4,9,6,31,hex('#cbbf a5'.replace(' ','')),hex('#b3a88e'),hex('#897d66'),.03,.88,.004);
 T.brickfield=null;
 T.plaster=set(512,3,1,(u,v)=>{const n=fbm(u*6,v*6,6,5,2),m=fbm(u*40,v*40,40,3,4);return[(n*.6+m*.25)*.02,mul(mx(hex('#e6dcc4'),hex('#cdbf9f'),ss(.35,.75,n)),.9+.18*m),.95]});
 T.oak=set(512,1,1,(u,v)=>{const w=fbm(u*4,v*2,4,3,6),g=fbm(u*48+w*6,v*3,0,3,1),g0=fbm(mod(u,1)*48,v*4,48,3,1),k=ss(.35,.62,g0);return[(k)*.004,mul(mx(hex('#4f3722'),hex('#80603f'),k),.8+.4*w),.85]});
 T.plank=set(512,1.2,1,(u,v)=>{const i=Math.floor(u*6),f=u*6-i,e=Math.min(f,1-f),g=fbm(u*60,v*4+i*3,0,3,i),s=ss(.0,.06,e);return[(s*.8+g*.3)*.014,mul(mx(hex('#5d452e'),hex('#8b6d4a'),g),(.75+.4*hash(i,3))*(.35+.65*s)),.88]});
 const shing=(c1,c2,nr,nb,sz,round,seed)=>set(1024,sz,1,(u,v)=>{let best=0;const vv=v*nr;const r=Math.floor(vv),f=vv-r;let uu=u*nb+(r%2?.5:0)+ (hash(r,seed)-.5)*.0;const j=Math.floor(uu),fx=uu-j;const id=hash(mod(j,nb),r,seed);
   let ff=f-(id-.5)*.12;const curve=round?Math.pow(Math.abs(fx-.5)*2,2.5)*.3:0;let own=ff-curve;let lvl=own<0?1:own;let e=Math.min(fx,1-fx);const n=fbm(u*64,v*16,0,3,3),n2=fbm(u*5,v*5,5,4,12);
   const gap=ss(.0,.07,e);let c=mx(c1,c2,id);c=mul(c,(.75+.5*n)*(own<0?.55:mix(1.05,.8,ss(0,1,own)))*(.45+.55*gap));c=mx(c,hex('#6a6b4c'),ss(.55,.8,n2)*.4);return[((1-lvl)*.8+gap*.35+n*.2+id*.15)*.035,c,.9]});
 T.shingle=shing(hex('#5f5245'),hex('#8d7f6d'),14,18,3,false,4);
 T.tile=shing(hex('#5f3a2b'),hex('#84583f'),12,14,2.6,true,9);
 T.thatch=set(1024,2.4,1,(u,v)=>{const w=(fbm(u*6,v*3,6,3,4)-.5)*.02,x=mod(u+w,1);const a=fbm(x*160,v*4,160,3,2),b=fbm(x*46,v*2,46,3,7),c=fbm(u*5,v*5,5,3,9);return[(a*.7+b*.8)*.045,mul(mx(hex('#6a583b'),hex('#ab9364'),a*.55+b*.45),.55+.5*a+.25*b+.2*c),.97]});
 T.cobble=set(1024,3,1,(u,v)=>{const n=16,x=u*n,y=v*n,xi=Math.floor(x),yi=Math.floor(y);let d1=9,d2=9,id=0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const cx=mod(xi+a,n),cy=mod(yi+b,n);const px=xi+a+.15+.7*hash(cx,cy,1),py=yi+b+.15+.7*hash(cx,cy,2);const d=Math.hypot(px-x,py-y);if(d<d1){d2=d1;d1=d;id=hash(cx,cy,3)}else if(d<d2)d2=d}
   const s=ss(.02,.25,d2-d1),m=fbm(u*30,v*30,30,3,3);return[s*.03+m*.006,mx(mul(hex('#6f6248'),.7+.5*m),mul(mx(hex('#99907c'),hex('#7e776a'),id),.75+.5*m),s),.92]});
 T.mail=set(512,.24,1,(u,v)=>{const n=7;let h=0;for(let k=0;k<2;k++){const x=u*n+(k?.5:0),y=v*n+(k?.5:0);const fx=x-Math.floor(x)-.5,fy=y-Math.floor(y)-.5;const d=Math.abs(Math.hypot(fx,fy*1.15)-.36);h=Math.max(h,Math.sqrt(Math.max(0,1-(d/.13)**2))*(1+.35*fx*(k?1:-1)))}return[h*.0045,mul(hex('#8f9396'),.44+.70*Math.min(1,h)),.42]});
 T.steel=set(256,.5,1,(u,v)=>{const n=fbm(u*9,v*9,9,4,3);return[n*.002,mul(hex('#a9adb0'),.75+.4*n),.3+.25*n]});
 T.cloth=set(512,.5,1,(u,v)=>{const a=Math.sin(u*Math.PI*2*48),b=Math.sin(v*Math.PI*2*48),n=fbm(u*6,v*6,6,4,2);return[((a*b)*.5)*.0012+n*.008,mul([1,1,1],.8+.12*a*b*.5+.22*n),.95]});
 T.gamb=set(512,.5,1,(u,v)=>{const q=Math.abs(Math.sin(u*Math.PI*8)),n=fbm(u*8,v*8,8,4,2);return[Math.sqrt(q)*.016+n*.006,mul([1,1,1],(.74+.26*Math.sqrt(q))*(.8+.3*n)),.96]});
 T.leather=set(256,.5,1,(u,v)=>{const n=fbm(u*20,v*20,20,4,2);return[n*.004,mul([1,1,1],.7+.5*n),.7]});
 T.ground=set(1024,5,1,(u,v)=>{const n=fbm(u*50,v*50,50,4,2),m=fbm(u*8,v*8,8,4,4);return[(n*.7+m*.6)*.07,mul([1,1,1],.6+.45*n+.32*m),1]});
 T.rock=set(1024,6,1,(u,v)=>{const a=fbm(u*5,v*9,0,5,3),q=Math.abs(fbm(u*6,v*14,0,5,8)-.5)*2;const m=fbm(u*40,v*40,40,3,2);return[(1-ss(0,.10,q))*-.05+a*.3+m*.05,mul(mx(hex('#a2998a'),hex('#7b7466'),a),.72+.4*m+.1*ss(0,.10,q)),.95]});
 return T}
// ---------- Heraldik ----------
export const HOUSE={garbenau:{field:'#2b4530',metal:'#c1932f'},sturmhut:{field:'#66241e',metal:'#d9d5c8'},binsenfurt:{field:'#2f465c',metal:'#d9d8ce'},quendelstein:{field:'#d2cec1',metal:'#24211f'}};
export function charge(c,h,W,Hh,k=1,cx=.5,cy=.5,bg=true){if(bg){c.fillStyle=HOUSE[h].field;c.fillRect(0,0,W,Hh)}const w=W*k,hh=Hh*k;c.drawImage(CREST[h],W*cx-w/2,Hh*cy-hh/2,w,hh)}
// Schabracke: ein Wappen auf der Kruppe, eines am Hals, heller Saum
export function capeTex(h){const W=1210,H=530,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle=HOUSE[h].field;x.fillRect(0,0,W,H);for(const[z,t,s]of[[-.62,.56,.52]]){x.save();x.translate((z+1.36)*500,t*500);if(h==='sturmhut')x.scale(-1,1);x.drawImage(CREST[h],-s*250*.82,-s*250,s*500*.82,s*500);x.restore()}x.fillStyle=HOUSE[h].metal;x.globalAlpha=.85;x.fillRect(0,(.95-.075)*500,W,20);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;t.repeat.set(1/2.42,-1/1.06);t.offset.set(1.36/2.42,1);return t}
export function pennTex(h){const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle=HOUSE[h].field;x.fillRect(0,0,512,256);x.fillStyle=HOUSE[h].metal;x.beginPath();x.moveTo(0,0);for(let i=0;i<4;i++){x.lineTo(110,i*64);x.lineTo(190,i*64+32)}x.lineTo(110,256);x.lineTo(0,256);x.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
export function heraldTex(h,mode){const c=document.createElement('canvas');if(mode==='cap'){c.width=c.height=512;const g=c.getContext('2d');charge(g,h,512,512)}else{c.width=512;c.height=640;const g=c.getContext('2d');charge(g,h,512,640);g.globalAlpha=.13;for(let i=0;i<900;i++){g.strokeStyle=i%2?'#000':'#fff';g.lineWidth=.8;const x=Math.random()*512,y=Math.random()*640;g.beginPath();g.moveTo(x,y);g.lineTo(x+(Math.random()-.5)*30,y+(Math.random()-.5)*50);g.stroke()}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;if(mode==='cap')t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
export function leafTex(kind){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),r=rng(kind+5);
 if(kind===0){for(let i=0;i<120;i++){const a=r()*6.28,d=Math.sqrt(r())*205,x=256+Math.cos(a)*d,y=256+Math.sin(a)*d,s=26+r()*20,l=150+r()*105;g.save();g.translate(x,y);g.rotate(r()*6.28);g.fillStyle=`rgb(${l*.98},${l},${l*.86})`;g.beginPath();g.moveTo(0,-s);g.bezierCurveTo(s*.75,-s*.4,s*.6,s*.6,0,s);g.bezierCurveTo(-s*.6,s*.6,-s*.75,-s*.4,0,-s);g.fill();g.strokeStyle='rgba(60,60,30,.3)';g.lineWidth=2;g.beginPath();g.moveTo(0,-s);g.lineTo(0,s);g.stroke();g.restore()}}
 else{g.lineWidth=5;for(let b=0;b<9;b++){const y=30+b*54;g.strokeStyle='#77705a';g.beginPath();g.moveTo(256,y-20);g.lineTo(256,y+60);g.stroke();for(const s of[-1,1]){const L=60+b*19;for(let k=0;k<L;k+=5){const x=256+s*k,yy=y+k*.32;const l=140+r()*110;g.strokeStyle=`rgb(${l*.9},${l},${l*.88})`;g.lineWidth=4.5;g.beginPath();g.moveTo(x,yy);g.lineTo(x+s*16,yy+26+r()*10);g.stroke();g.beginPath();g.moveTo(x,yy);g.lineTo(x+s*20,yy-12);g.stroke()}}}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
