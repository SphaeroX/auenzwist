import * as THREE from 'three';import{field}from'./crest.mjs';
const rnd=(i,j,s=0)=>{let n=Math.imul(i+s*57,374761393)^Math.imul(j+s*131,668265263);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295};
const md=(a,n)=>((a%n)+n)%n;
// periodisches Rauschen, P Zellen ueber die Kachel
export const pn=(u,v,P,s=0,Q=P)=>{const x=u*P,y=v*Q,i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const r=(p,q)=>rnd(md(p,P),md(q,Q),s);return(r(i,j)*(1-a)+r(i+1,j)*a)*(1-b)+(r(i,j+1)*(1-a)+r(i+1,j+1)*a)*b};
const wor=(u,v,P,s)=>{const x=u*P,y=v*P,i=Math.floor(x),j=Math.floor(y);let a=9,b=9;for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){const I=md(i+p,P),J=md(j+q,P),d=Math.hypot(i+p+rnd(I,J,s)-x,j+q+rnd(I,J,s+1)-y);if(d<a){b=a;a=d}else if(d<b)b=d}return b-a};
const cl=(x)=>x<0?0:x>1?1:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
// Hoehenfeld -> RG Normale, B Hoehe/Verdeckung, A Variation
function heightTex(n,h,k,va){const H=new Float32Array(n*n),d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++)H[y*n+x]=h(x/n,y/n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const o=(y*n+x)*4,dx=(H[y*n+(x+1)%n]-H[y*n+(x+n-1)%n])*k,dy=(H[((y+1)%n)*n+x]-H[((y+n-1)%n)*n+x])*k,l=1/Math.hypot(dx,dy,1);d[o]=(-dx*l*.5+.5)*255;d[o+1]=(-dy*l*.5+.5)*255;d[o+2]=cl(H[y*n+x])*255;d[o+3]=cl(va?va(x/n,y/n):.5)*255}
 const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}
export function textures(){const T={};
 // Kettengeflecht 4-in-1: 8 Ringe x 12 Reihen
 T.mail=heightTex(1024,(u,v)=>{const X=u*8,Y=v*12;let m=0;const sy=8/12;for(let q=-2;q<=2;q++){const J=Math.floor(Y)+q,odd=md(J,2);for(let p=-1;p<=1;p++){const I=Math.floor(X-odd*.5)+p,cx=I+.5+odd*.5,dx=X-cx,dy=(Y-J-.5)*sy;const r=Math.hypot(dx,dy*1.05),t=(r-.47)/.125;if(Math.abs(t)<1){const jit=(rnd(md(I,8),md(J,12),3)-.5)*.08;const z=.45+jit+(odd?1:-1)*dy*(location.search.includes('s=troops')?.04:.30)+Math.sqrt(1-t*t)*.17;if(z>m)m=z}}}return m},26,(u,v)=>rnd(Math.floor(u*8),Math.floor(v*12),9));
 T.wool=heightTex(512,(u,v)=>{const tw=Math.sin((u*64+v*64)*6.2832)*.5+.5,th=Math.sin(u*128*6.2832)*.5+.5;return .35+.22*tw+.10*th+.25*pn(u,v,96,1)+.15*pn(u,v,24,2)},3.2,(u,v)=>.5*pn(u,v,6,4)+.3*pn(u,v,17,5)+.2*pn(u,v,60,6));
 T.linen=heightTex(512,(u,v)=>{const a=Math.sin(u*80*6.2832),b=Math.sin(v*80*6.2832);return .4+.18*a*Math.sign(b)+.18*b*Math.sign(-a)*.6+.3*pn(u,v,48,7)},2.6,(u,v)=>.5*pn(u,v,7,8)+.3*pn(u,v,19,9)+.2*pn(u,v,64,10));
 T.leather=heightTex(512,(u,v)=>.3+.5*ss(0,.25,wor(u,v,40,11))+.25*pn(u,v,9,12)+.12*pn(u,v,70,2),4,(u,v)=>.6*pn(u,v,5,13)+.4*pn(u,v,22,14));
 T.steel=heightTex(1024,(u,v)=>.5+.34*pn(u,v,7,15)+.12*pn(u,v,23,16)+.02*pn(u,v,8,17,300)+.015*pn(u,v,260,18,12),9,(u,v)=>.45*pn(u,v,5,19)+.3*pn(u,v,18,20)+.25*pn(u,v,75,21));
 T.wood=heightTex(1024,(u,v)=>{const w=u+.02*pn(u,v,3,22)+.012*pn(u,v,9,23);return .3+.35*pn(w,v,90,24,3)+.25*pn(w,v,220,25,6)},7,(u,v)=>{const w=u+.03*pn(u,v,3,22);return .5*pn(w,v,40,26,2)+.5*pn(w,v,150,27,4)});
 T.hair=heightTex(512,(u,v)=>.3+.4*pn(u,v,120,28,12)+.3*pn(u,v,200,29,20),2.2,(u,v)=>.6*pn(u,v,5,30)+.4*pn(u,v,60,31,14));
 T.earth=heightTex(1024,(u,v)=>.5*pn(u,v,12,32)+.25*pn(u,v,40,33)+.18*pn(u,v,110,34)+.12*pn(u,v,300,35),16,(u,v)=>.5*pn(u,v,8,36)+.3*pn(u,v,30,37)+.2*pn(u,v,120,38));
 return T}
// ---------- Heraldik ----------
function wear(c,w,h,n,seed){let s=seed;const r=()=>{s=(s*16807)%2147483647;return s/2147483647};
 for(let i=0;i<n;i++){const x=r()*w,y=r()*h,R=6+r()*w*.10,g=c.createRadialGradient(x,y,0,x,y,R);const a=(.02+r()*.05);g.addColorStop(0,r()<.6?`rgba(40,20,12,${a})`:`rgba(255,225,190,${a*.7})`);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x-R,y-R,2*R,2*R)}
 for(let i=0;i<n*.10;i++){const x=r()*w,y=r()*h,a=r()*6.3,l=6+r()*w*.07;c.strokeStyle=r()<.5?`rgba(60,38,24,${.12+r()*.2})`:`rgba(225,205,175,${.08+r()*.15})`;c.lineWidth=.5+r()*1.0;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+Math.cos(a)*l*.5+r()*3,y+Math.sin(a)*l*.5,x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke()}}
const tx=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t};
export const FIELD={garbenau:'#404b2d',sturmhut:'#74261f',binsenfurt:'#2b4259',quendelstein:'#bdb7a8'};
export function shieldTex(house='sturmhut'){const c=document.createElement('canvas');c.width=1024;c.height=1280;const x=c.getContext('2d');x.fillStyle=FIELD[house];x.fillRect(0,0,1024,1280);x.globalAlpha=.94;field(x,house,1024,1280);x.globalAlpha=1;wear(x,1024,1280,260,77);
 // Farbabplatzer am Rand
 let s=9;const r=()=>{s=(s*16807)%2147483647;return s/2147483647};for(let i=0;i<150;i++){const e=r();let X=r()*1024,Y=r()*1280;if(e<.4)Y=r()*r()*40;x.fillStyle=e<.5?'#6d5238':'#b9a888';x.beginPath();const R=1+r()*4;x.ellipse(X,Y,R,R*(.4+r()*.6),r()*3,0,7);x.globalAlpha=e<.4?.8:.35;x.fill();x.globalAlpha=1}return tx(c)}
export {tx,wear};
