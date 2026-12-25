// Misst die Kontraste der neuen Tokens in Chrome: Farbe so, wie der Browser sie auf die Fläche malt.
// Aufruf: NODE_PATH=<Projekt>/node_modules node contrast.cjs
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path');
const ds=f=>pathToFileURL(path.join(__dirname,'../project/assets/ds',f)).href;
const pairs=[['K1 Schrift auf Hover','--parchment-100','--madder-700'],['K2 Schrift auf gedrückt','--parchment-100','--madder-800'],['K3 Rand gegen parchment-100','--madder-900','--parchment-100'],
['K4 Ring auf parchment-100','--focus-color','--parchment-100'],['K4 Ring auf parchment-300','--focus-color','--parchment-300'],['K4 Ring auf woad-100','--focus-color','--woad-100'],
['K5 Streifen gegen madder-600','--focus-gap-color','--madder-600'],['K5 Streifen gegen woad-600','--focus-gap-color','--woad-600'],
['iron-600 auf parchment-100 (Tastenzeichen)','--iron-600','--parchment-100'],['iron-600 auf woad-100','--iron-600','--woad-100'],['edge auf parchment-100 (Rand Tastenzeichen)','--edge','--parchment-100'],
['K6 parchment-100 gegen abgedunkeltes Weiß','--parchment-100','DIM #fff'],['K6 parchment-100 gegen abgedunkeltes parchment-300','--parchment-100','DIM var(--parchment-300)']];
(async()=>{const b=await chromium.launch({channel:'chrome'});try{const p=await b.newPage({viewport:{width:100,height:100}});
await p.goto(ds('tokens.css'));await p.setContent('<body style="margin:0"><div id=u style="width:50px;height:50px"><div id=o style="width:50px;height:50px"></div></div>');
for(const f of ['tokens.css','tokens-new.css'])await p.addStyleTag({content:require('fs').readFileSync(path.join(__dirname,'../project/assets/ds',f),'utf8')});
const px=async v=>{await p.evaluate(v=>{const d=v.startsWith('DIM ');u.style.background=d?v.slice(4):'none';o.style.background=d?'var(--dialog-dim)':`var(${v})`},v);const s=(await p.screenshot({clip:{x:10,y:10,width:1,height:1}})).toString('base64');
 return p.evaluate(async s=>{const i=new Image;i.src='data:image/png;base64,'+s;await i.decode();const c=document.createElement('canvas').getContext('2d');c.drawImage(i,0,0);return [...c.getImageData(0,0,1,1).data].slice(0,3)},s)};
const lum=c=>{const f=c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
for(const [n,x,y] of pairs){const a=await px(x),c=await px(y),l=[lum(a),lum(c)].sort((p,q)=>q-p);console.log(n.padEnd(52),((l[0]+.05)/(l[1]+.05)).toFixed(2),JSON.stringify(a),JSON.stringify(c))}}finally{await b.close()}})();
