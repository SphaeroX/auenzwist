const fs=require('fs');const d='../../auenzwist-design-system/assets/Ritterkarte/';
const F={garbenau:d+'crest-garbenau.svg',sturmhut:d+'crest-sturmhut.svg',binsenfurt:d+'crest-binsenfurt.svg',quendelstein:d+'crest-quendelstein.svg'};
for(const[k,f]of Object.entries(F)){const s=fs.readFileSync(f,'utf8');const i=s.indexOf('<g stroke-linejoin="round"');let n=0,j=i;for(const m of s.slice(i).matchAll(/<g[ >]|<\/g>/g)){n+=m[0]==='</g>'?-1:1;if(!n){j=i+m.index+4;break}}
fs.writeFileSync(`crest/${k}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280" width="1440" height="1680">${s.slice(i,j).replace(/(stroke="#2A211B" stroke-width=")([\d.]+)/g,(m,a,w)=>a+(w*.62).toFixed(2)).replace(/#C9963A/g,'#B98A3A')}</svg>`);console.log(k,j-i)}
