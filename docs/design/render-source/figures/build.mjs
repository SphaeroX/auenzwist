import fs from 'fs';import * as L from './lib.mjs';import * as B from './body.mjs';
const name=process.argv[2];const t0=Date.now();const mod=await import('./fig_'+name+'.mjs');const parts=mod.default().flat(3);
const by=new Map();for(const p of parts){const k=p.mat;(by.get(k)||by.set(k,[]).get(k)).push(p.g)}
const meta=[],bufs=[];let o=0;const put=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);bufs.push(b);const r=[o,a.length];o+=b.length;return r};let tr=0;
for(const[mat,gs]of by){const g=L.merge(gs);tr+=g.I.length/3;const m={mat,P:put(g.P),N:put(g.N),I:put(g.I)};if(g.T)m.T=put(g.T);if(g.C)m.C=put(g.C);meta.push(m)}
fs.writeFileSync(`data/${name}.bin`,Buffer.concat(bufs));fs.writeFileSync(`data/${name}.json`,JSON.stringify(meta));console.log(name,(tr/1e3|0)+'k Dreiecke',((Date.now()-t0)/1e3).toFixed(1)+'s');
