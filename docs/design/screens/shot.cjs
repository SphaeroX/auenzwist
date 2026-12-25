// Aufnahmen und Messung aller Tafeln in einem Chrome.
// Aufruf: NODE_PATH=<Projekt>/node_modules node shot.cjs [Tafelname ...] [Breite x Höhe ...]
//   node shot.cjs                              alle Tafeln in ihrer Entwurfsgröße, Handy quer zusätzlich 800x300
//   node shot.cjs DeskMap PhoneMap             nur diese Tafeln
//   node shot.cjs DeskMap 1440x900 1280x720    Desk-Tafeln in diesen Größen (Handytafeln unverändert)
// Bild: shots/<Name>[-300|-<Breite>x<Höhe>].png. Messwerte: shots/messung.json, bei Auswahl shots/messung-<erster Name>.json
const path=require('path'),fs=require('fs'),{pathToFileURL}=require('url');
const {chromium}=require('playwright');
const P=path.join(__dirname,'project'),S=path.join(__dirname,'shots');
const args=process.argv.slice(2),sizes=args.filter(a=>/^\d+x\d+$/.test(a)).map(a=>a.split('x').map(Number)),want=args.filter(a=>!/^\d+x\d+$/.test(a));
const files=fs.readdirSync(P).filter(f=>f.endsWith('.dc.html')).map(f=>f.slice(0,-8)),missing=want.filter(n=>!files.includes(n));
if(missing.length){console.error('Tafel fehlt:',missing.join(', '));process.exitCode=1}
// Größe steht in data-props der Tafel. Auftrag: [Name, Breite, Höhe, Bildname, ganze Seite]
const jobs=[];for(const n of want.length?want.filter(n=>files.includes(n)):files){
 const m=/"width":(\d+),"height":(\d+)/.exec(fs.readFileSync(path.join(P,n+'.dc.html'),'utf8'));if(!m){console.error(n+': Entwurfsgröße fehlt');process.exitCode=1;continue}
 const w=+m[1],h=+m[2];
 if(w===800&&h===360)jobs.push([n,800,360,n],[n,800,300,n+'-300']);
 else if(n.startsWith('Desk')&&sizes.length)for(const [x,y] of sizes)jobs.push([n,x,y,x===w&&y===h?n:`${n}-${x}x${y}`]);
 else jobs.push([n,w,Math.min(h,900),n,h>900]);}
const measure=()=>{
 const root=document.querySelector('x-dc > div'),R=root.getBoundingClientRect(),is=root.classList.contains('azs-phone'),desk=root.classList.contains('azs-desk'),o={};
 // Was in einem scrollenden Behälter gerade nicht zu sehen ist, zählt nicht als Fehler, sondern als „scrollt“
 const scroller=e=>{for(let a=e.parentElement;a&&a!==root.parentElement;a=a.parentElement){const s=getComputedStyle(a);if((/auto|scroll/.test(s.overflowY)&&a.scrollHeight>a.clientHeight+1)||(/auto|scroll/.test(s.overflowX)&&a.scrollWidth>a.clientWidth+1))return a}return null};
 const cut=e=>{const a=scroller(e);if(!a)return false;const x=a.getBoundingClientRect(),r=e.getBoundingClientRect();return r.top<x.top-1||r.bottom>x.bottom+1||r.left<x.left-1||r.right>x.right+1};
 const name=e=>(e.getAttribute('aria-label')||e.textContent.trim()||e.className).slice(0,34);
 const vis=e=>{const c=getComputedStyle(e),r=e.getBoundingClientRect();return c.display!=='none'&&c.visibility!=='hidden'&&r.width>0&&r.height>0};
 o.root=[R.width,Math.round(R.height)];o.seite=[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight];
 // Text: jede Textzeile gegen jeden beschneidenden Vorfahren und gegen den nächsten Knopf
 o.text=[];o.klein=[];o.kontrast=[];o.rand=[];let minC=99,minF=99;
 const rgb=s=>{const m=s.match(/[\d.]+/g).map(Number);return s.startsWith('color(')?[m[0]*255,m[1]*255,m[2]*255,m[3]??1]:[m[0],m[1],m[2],m[3]??1]};
 const lum=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 while(w.nextNode()){const t=w.currentNode;if(!t.data.trim())continue;const e=t.parentElement;if(!vis(e))continue;const sc=scroller(e);if(cut(e))continue;
  const g=document.createRange();g.selectNodeContents(t);const rs=[...g.getClientRects()];if(!rs.length)continue;const c=getComputedStyle(e),f=parseFloat(c.fontSize);
  minF=Math.min(minF,f);if(f<14)o.klein.push([name(e),f]);
  for(let a=e;a&&a!==root.parentElement;a=a.parentElement){if(a===sc)break;const s=getComputedStyle(a),btn=a.matches('button,summary,.az-dialog,.azs-zone,.azs-hint,.azs-time,td,th');if(s.overflowX==='visible'&&!btn)continue;const b=a.getBoundingClientRect();
   if(rs.some(r=>r.left<b.left-.5||r.right>b.right+.5||r.top<b.top-2.5||r.bottom>b.bottom+2.5)){o.text.push(name(e)+' ragt aus '+(a.className||a.tagName).toString().slice(0,30));break}}
  if(is&&rs.some(r=>r.left<R.left+23.5||r.right>R.right-23.5))o.rand.push(name(e));
  let a=e,bg=null;while(a&&!bg){const q=rgb(getComputedStyle(a).backgroundColor);if(q[3]===1)bg=q;a=a.parentElement}
  if(bg){const x=lum(rgb(c.color)),y=lum(bg),k=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);minC=Math.min(minC,k);if(k<4.5)o.kontrast.push([name(e),+k.toFixed(2)])}}
 o.minKontrast=+minC.toFixed(2);o.minSchrift=minF;
 const B=[...root.querySelectorAll('button,summary,select')].filter(e=>vis(e)&&!e.closest('[inert]'));
 o.scrollt=B.filter(cut).length;
 const zr=B.filter(b=>!cut(b)).map(b=>({b,r:b.getBoundingClientRect()}));
 o.ziele=B.length;o.zuklein=zr.filter(({r})=>r.width<43.95||r.height<43.95).map(({b,r})=>[name(b),+r.width.toFixed(1),+r.height.toFixed(1)]);
 o.kleinstesZiel=+Math.min(...zr.map(({r})=>Math.min(r.width,r.height)),999).toFixed(1);
 // Teile, die sich überdecken oder über den Schirm ragen
 o.ueberdeckt=[];for(let i=0;i<zr.length;i++)for(let j=i+1;j<zr.length;j++){const a=zr[i].r,b=zr[j].r,x=Math.min(a.right,b.right)-Math.max(a.left,b.left),y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(x>1.5&&y>1.5)o.ueberdeckt.push(name(zr[i].b)+' x '+name(zr[j].b))}
 o.verdeckt=zr.filter(({b,r})=>{if(!is&&!desk)return false;const h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !h||!(b===h||b.contains(h))}).map(({b})=>name(b));
 o.draussen=zr.filter(({r})=>r.left<R.left-.5||r.right>R.right+.5||r.top<R.top-.5||r.bottom>R.bottom+.5).map(({b})=>name(b));
 if(is)o.randZiele=zr.filter(({b,r})=>!b.matches('.az-res-btn')&&(r.left<R.left+23.5||r.right>R.right-23.5)).map(({b})=>name(b));
 // Überlauf in Behältern
 o.ueberlauf=[...root.querySelectorAll('*')].filter(e=>vis(e)&&!e.matches('img,.az-build-art,svg,svg *,.azs-world,.azs-world *')&&(e.scrollWidth>e.clientWidth+1&&e.clientWidth>0)&&getComputedStyle(e).display!=='inline').map(e=>(e.className||e.tagName)+' +'+(e.scrollWidth-e.clientWidth));
 // Freie Spielwelt: Raster 1 px, gezählt wird alles, was nicht von Oberfläche bedeckt ist. Eigene Teile eines Bereichs mit data-ui kennzeichnen
 if(root.querySelector('.azs-world,.azs-stage')){const ui=[...root.querySelectorAll('.az-res-wrap,.azs-top__tools,.azs-time,.az-dialog-tab,.az-message,.az-dialog,.azs-rest .az-btn,.azs-zone,.azs-pick,.azs-sign,.azs-map,.azs-hint,.azs-grip,.azs-dhead,.azs-drest .az-btn,[data-ui]')].filter(vis).map(e=>e.getBoundingClientRect());
  const X=Math.round(R.width),Y=Math.round(R.height),m=new Uint8Array(X*Y);for(const r of ui)for(let y=Math.max(0,Math.floor(r.top-R.top));y<Math.min(Y,r.bottom-R.top);y++)for(let x=Math.max(0,Math.floor(r.left-R.left));x<Math.min(X,r.right-R.left);x++)m[y*X+x]=1;
  o.frei=+(100-m.reduce((a,b)=>a+b,0)/(X*Y)*100).toFixed(1);
  o.leiste=root.querySelector('.azs-dhead,.az-res-wrap')?.getBoundingClientRect().height;const z=root.querySelector('.azs-zone,.azs-pick');o.zone=z?z.getBoundingClientRect().height:0}
 o.schrift=document.fonts.check('700 17px "Alegreya Sans"')&&[...document.fonts].filter(f=>f.status==='loaded').length;
 o.bilder=[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src);return o};
(async()=>{const t0=Date.now(),br=await chromium.launch({channel:'chrome'}),res={};fs.mkdirSync(S,{recursive:true});
 const todo=[...jobs],run=async()=>{for(let j;j=todo.shift();){const [n,w,h,k,full]=j,p=await br.newPage({viewport:{width:w,height:h},deviceScaleFactor:2});
  await p.goto(pathToFileURL(path.join(P,n+'.dc.html')).href,{waitUntil:'load'});
  if(n.startsWith('Desk'))await p.evaluate(([w,h])=>{const r=document.querySelector('x-dc > div');r.style.width=w+'px';r.style.height=h+'px'},[w,h]);
  await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
  res[k]=await p.evaluate(measure);await p.screenshot({path:path.join(S,k+'.png'),fullPage:!!full});await p.close()}};
 try{await Promise.all(Array.from({length:8},run))}
 finally{await br.close()}
 for(const [,,,n] of jobs){const r=res[n],bad=Object.entries(r).filter(([k,v])=>Array.isArray(v)&&v.length&&!['root','seite'].includes(k));
  console.log(`${n}: ${r.root.join('x')} frei ${r.frei??'-'}% Leiste ${r.leiste??'-'} Zone ${r.zone??'-'} Ziele ${r.ziele}${r.scrollt?` (${r.scrollt} nur durch Scrollen)`:''} (min ${r.kleinstesZiel}) Kontrast ${r.minKontrast} Schrift ${r.minSchrift} Fonts ${r.schrift} Seitenüberlauf ${r.seite}`);for(const [k,v] of bad)console.log('   !',k,JSON.stringify(v))}
 fs.writeFileSync(path.join(S,want.length?`messung-${want[0]}.json`:'messung.json'),JSON.stringify(res,null,1));console.log((Date.now()-t0)/1000+' s')})();
