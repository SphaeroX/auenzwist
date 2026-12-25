import fs from 'fs';import * as L from './lib.mjs';
const name=process.argv[2],src=process.argv[3]||'poses';const t0=Date.now();
let parts;if(src==='horse')parts=(await import('./fig_horse.mjs')).default();else parts=(await import('./poses.mjs')).make(name);
parts=parts.flat(5);const by=new Map();for(const p of parts){if(!p||!p.g)continue;const k=p.slot||p.mat;(by.get(k)||by.set(k,[]).get(k)).push(p.g)}
const US={coat:1,coatin:1,quilt:1,quiltin:1,mail:1};
const meta=[],bufs=[];let o=0,tr=0;const put=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);bufs.push(b);const r=[o,a.length];o+=b.length;return r};
for(const[mat,gs]of by){const Pp=[],N=[],T=[],C=[],I=[];const hc=gs.some(g=>g.C);for(const g of gs){const m=new Map(),keep=!!g.T;for(let i=0;i<g.I.length;i+=3){let ax=0;if(!keep){const s=[0,0,0];for(let k=0;k<3;k++)for(let c=0;c<3;c++)s[c]+=g.N[g.I[i+k]*3+c];const a=s.map(Math.abs);ax=a[0]>=a[1]&&a[0]>=a[2]?0:a[1]>=a[2]?1:2}
 for(let k=0;k<3;k++){const v=g.I[i+k],y=v*3+ax;let n=m.get(y);if(n===undefined){n=Pp.length/3;m.set(y,n);const x=g.P[v*3],yy=g.P[v*3+1],z=g.P[v*3+2];Pp.push(x,yy,z);N.push(g.N[v*3],g.N[v*3+1],g.N[v*3+2]);keep?T.push(g.T[v*2],g.T[v*2+1]):T.push(ax===0?z:x,ax===1?z:yy);if(hc)g.C?C.push(g.C[v*3],g.C[v*3+1],g.C[v*3+2]):C.push(1,1,1)}I.push(n)}}}
 tr+=I.length/3;const e={slot:mat,P:put(new Float32Array(Pp)),N:put(new Float32Array(N)),T:put(new Float32Array(T)),I:put(new Uint32Array(I))};if(hc)e.C=put(new Float32Array(C));meta.push(e)}
fs.writeFileSync(`../data/${name}.bin`,Buffer.concat(bufs));fs.writeFileSync(`../data/${name}.json`,JSON.stringify(meta));console.log(name,(tr/1e3).toFixed(1)+'k',((Date.now()-t0)/1e3).toFixed(1)+'s',meta.map(m=>m.slot+':'+(m.I[1]/3e3).toFixed(1)).join(' '));
