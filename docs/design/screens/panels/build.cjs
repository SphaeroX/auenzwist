// Erzeugt die Tafeln nach ../project. Aufruf: node build.cjs <Projekt> [Bereich ...]
// Ohne Bereich laufen alle part-*.cjs, mit Bereich nur diese (etwa: node build.cjs <Projekt> phone).
const fs=require('fs'),path=require('path');
const {OUT,DS,save,done}=require('./lib.cjs');
require('./icons.cjs');
const cut=n=>{const t=fs.readFileSync(path.join(DS,n,'preview.html'),'utf8');const a=t.indexOf('/* Baustein */'),b=t.indexOf('/* Vorschau */');if(a<0||b<0)throw n;return t.slice(a,b).trim()};
const css=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const all=fs.readdirSync(__dirname).sort(),want=process.argv.slice(3);
save(path.join(OUT,'assets/ds/screens.css'),
`/* Teil 1: ResourceBar und BuildBar, unverändert aus den Vorschauen des Design-Systems (dort nicht in bundle.css) */
${cut('ResourceBar')}
${cut('BuildBar')}

${[...['screens.src.css','lib-desk.src.css'].filter(f=>all.includes(f)),...all.filter(f=>/^part-.*\.src\.css$/.test(f))].map(css).join('\n')}`);
const parts=want.length?want.map(n=>`part-${n}.cjs`):all.filter(f=>/^part-.*\.cjs$/.test(f));
for(const f of parts){try{require('./'+f)}catch(e){process.exitCode=1;console.error('FEHLER in '+f+':',e&&e.stack||e)}}
console.log('Tafeln geschrieben:',[...done].join(', '));
